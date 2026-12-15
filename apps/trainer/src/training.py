import gc
import json
import logging
import os
import random
import shutil
import time
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from scipy import ndimage
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader, Dataset

from .calibration import run_full_calibration_on_golden_val
from .config import settings
from .model import ResidualUNet3D
from .preprocess import materialize_bucket_npy_case
from .s3_store import TrainerS3Store

logger = logging.getLogger("neuroscan.trainer.training")

SAVED_POSTPROCESS = {"second_lcc_min_voxels": 500, "et_min_voxels": 50}
MANIFEST_S3_KEY = "manifests/training_pool_manifest.json"


def _group_s3_case_keys(keys: List[str]) -> Dict[str, Dict[str, str]]:
    """Group S3 object keys in a bucket by logical case ID."""
    grouped: Dict[str, Dict[str, str]] = defaultdict(dict)
    for k in keys:
        name = Path(k).name
        if not name.endswith(".npy") and not name.endswith("_meta_3d.json"):
            continue
        if name.endswith("_image_3d.npy"):
            cid = name[: -len("_image_3d.npy")]
            grouped[cid]["image"] = k
        elif name.endswith("_seg_3d.npy"):
            cid = name[: -len("_seg_3d.npy")]
            grouped[cid]["seg"] = k
        elif name.endswith("_meta_3d.json"):
            cid = name[: -len("_meta_3d.json")]
            grouped[cid]["meta"] = k
        elif name.endswith(".npy"):
            cid = name[: -len(".npy")]
            grouped[cid]["combined"] = k
    return {
        cid: desc
        for cid, desc in sorted(grouped.items())
        if ("image" in desc and "seg" in desc) or ("combined" in desc)
    }


def _clear_memory(device: torch.device) -> None:
    gc.collect()
    if device.type == "cuda":
        torch.cuda.empty_cache()


class FastBraTS3DPatchDataset(Dataset):
    """Reads 3D .npy volumes via numpy mmap_mode='r' with near-zero host RAM."""

    def __init__(
        self,
        metas: List[Dict[str, Any]],
        patch_size: tuple[int, int, int] = (128, 128, 128),
        samples_per_volume: int = 4,
        fg_prob: float = 0.67,
        augment: bool = True,
    ):
        self.metas = metas
        self.patch_size = patch_size
        self.samples_per_volume = samples_per_volume
        self.fg_prob = fg_prob
        self.augment = augment
        self.total_samples = len(metas) * samples_per_volume

    def __len__(self) -> int:
        return self.total_samples

    def _crop_patch(self, img: np.ndarray, seg: np.ndarray, fg_coords: List[List[int]]):
        D, H, W = seg.shape
        pD, pH, pW = self.patch_size

        if random.random() < self.fg_prob and len(fg_coords) > 0:
            cD, cH, cW = fg_coords[random.randint(0, len(fg_coords) - 1)]
            sD = max(0, min(int(cD) - pD // 2, D - pD))
            sH = max(0, min(int(cH) - pH // 2, H - pH))
            sW = max(0, min(int(cW) - pW // 2, W - pW))
        else:
            sD = random.randint(0, max(0, D - pD))
            sH = random.randint(0, max(0, H - pH))
            sW = random.randint(0, max(0, W - pW))

        patch_img = img[:, sD:sD + pD, sH:sH + pH, sW:sW + pW]
        patch_seg = seg[sD:sD + pD, sH:sH + pH, sW:sW + pW]
        return patch_img, patch_seg

    def _augment(self, x: torch.Tensor, y: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor]:
        for dim in (1, 2, 3):
            if random.random() < 0.5:
                x = torch.flip(x, dims=[dim])
                y = torch.flip(y, dims=[dim - 1])
        if random.random() < 0.5:
            scale = random.uniform(0.9, 1.1)
            shift = random.uniform(-0.05, 0.05)
            x = torch.where(x != 0, x * scale + shift, x)
        return x, y

    def __getitem__(self, idx: int):
        meta_idx = idx // self.samples_per_volume
        m = self.metas[meta_idx]
        img = np.load(m["image_path"], mmap_mode="r")
        seg = np.load(m["seg_path"], mmap_mode="r")
        patch_img, patch_seg = self._crop_patch(img, seg, m.get("fg_coords", []))
        x = torch.from_numpy(np.asarray(patch_img, dtype=np.float32).copy())
        y = torch.from_numpy(np.asarray(patch_seg, dtype=np.int64).copy())
        if self.augment:
            x, y = self._augment(x, y)
        return x, y


def compute_class_weights(metas: List[Dict[str, Any]]) -> torch.Tensor:
    counts = np.zeros(4, dtype=np.float64)
    for m in metas:
        counts += np.asarray(m.get("class_pixel_counts", [1, 1, 1, 1]), dtype=np.float64)
    counts = np.maximum(counts, 1.0)
    freq = counts / counts.sum()
    weights = 1.0 / np.sqrt(freq + 1e-12)
    weights /= weights.mean()
    return torch.tensor(weights, dtype=torch.float32)


def dice_ce_loss_3d(
    logits: torch.Tensor,
    target: torch.Tensor,
    class_weights: Optional[torch.Tensor] = None,
    smooth: float = 1e-5,
) -> torch.Tensor:
    ce = F.cross_entropy(logits, target.long(), weight=class_weights)
    num_classes = logits.shape[1]
    probs = torch.softmax(logits, dim=1)
    target_one_hot = F.one_hot(target.long(), num_classes=num_classes).permute(0, 4, 1, 2, 3).to(dtype=probs.dtype)

    dims = (0, 2, 3, 4)
    intersection = (probs * target_one_hot).sum(dim=dims)
    denominator = probs.sum(dim=dims) + target_one_hot.sum(dim=dims)
    dice_per_class = (2.0 * intersection + smooth) / (denominator + smooth)
    return (1.0 - dice_per_class.mean()) + ce


def postprocess_volume_3d(
    pred: np.ndarray,
    second_lcc_min_voxels: int = 500,
    et_min_voxels: int = 50,
) -> np.ndarray:
    pred = pred.copy()
    tumor = pred > 0
    labeled, n = ndimage.label(tumor)
    if n > 0:
        sizes = ndimage.sum(tumor, labeled, index=np.arange(1, n + 1))
        order = np.argsort(sizes)[::-1]
        keep_ids = [int(order[0] + 1)]
        if len(order) >= 2 and sizes[order[1]] >= second_lcc_min_voxels:
            keep_ids.append(int(order[1] + 1))
        keep_mask = np.isin(labeled, keep_ids)
        pred[~keep_mask] = 0

    et_count = int((pred == 1).sum())
    if 0 < et_count < et_min_voxels:
        pred[pred == 1] = 2
    return pred


@torch.no_grad()
def predict_case_3d_sliding_window(
    model: nn.Module,
    meta: Dict[str, Any],
    device: torch.device,
    patch_size: tuple[int, int, int] = (128, 128, 128),
    overlap: float = 0.5,
) -> np.ndarray:
    model.eval()
    image = np.load(meta["image_path"], mmap_mode="r")
    _, D, H, W = image.shape
    pD, pH, pW = patch_size

    step_d = max(1, int(pD * (1 - overlap)))
    step_h = max(1, int(pH * (1 - overlap)))
    step_w = max(1, int(pW * (1 - overlap)))

    steps_d = list(range(0, max(1, D - pD + 1), step_d))
    if steps_d[-1] + pD < D:
        steps_d.append(D - pD)
    steps_h = list(range(0, max(1, H - pH + 1), step_h))
    if steps_h[-1] + pH < H:
        steps_h.append(H - pH)
    steps_w = list(range(0, max(1, W - pW + 1), step_w))
    if steps_w[-1] + pW < W:
        steps_w.append(W - pW)

    prob_accum = np.zeros((4, D, H, W), dtype=np.float32)
    count_accum = np.zeros((D, H, W), dtype=np.float32)
    is_cuda = device.type == "cuda"

    for sd in steps_d:
        for sh in steps_h:
            for sw in steps_w:
                sub_vol = image[:, sd:sd + pD, sh:sh + pH, sw:sw + pW]
                x = torch.from_numpy(np.asarray(sub_vol, dtype=np.float32)).unsqueeze(0).to(device)
                with torch.autocast(device_type="cuda", dtype=torch.float16, enabled=is_cuda and settings.USE_AMP):
                    logits = model(x)
                    probs = torch.softmax(logits.float(), dim=1).squeeze(0).cpu().numpy()
                prob_accum[:, sd:sd + pD, sh:sh + pH, sw:sw + pW] += probs
                count_accum[sd:sd + pD, sh:sh + pH, sw:sw + pW] += 1.0

    prob_accum /= np.maximum(count_accum, 1.0)
    return prob_accum.argmax(axis=0).astype(np.uint8)


def dice_binary(pred: np.ndarray, gt: np.ndarray) -> float:
    pred_b = pred.astype(bool)
    gt_b = gt.astype(bool)
    denom = pred_b.sum() + gt_b.sum()
    if denom == 0:
        return 1.0
    return float(2.0 * np.logical_and(pred_b, gt_b).sum() / denom)


def brats_metrics(pred: np.ndarray, gt: np.ndarray) -> Dict[str, float]:
    wt = dice_binary(pred > 0, gt > 0)
    tc = dice_binary(np.isin(pred, [1, 2]), np.isin(gt, [1, 2]))
    et = dice_binary(pred == 1, gt == 1)
    return {"WT": wt, "TC": tc, "ET": et, "Mean": (wt + tc + et) / 3.0}


def evaluate_golden_val_dice(
    model: nn.Module,
    metas: List[Dict[str, Any]],
    device: torch.device,
    apply_pp: bool = True,
) -> Dict[str, float]:
    rows = []
    lcc_min = SAVED_POSTPROCESS["second_lcc_min_voxels"]
    et_min = SAVED_POSTPROCESS["et_min_voxels"]

    for idx, m in enumerate(metas):
        pred = predict_case_3d_sliding_window(model, m, device=device, patch_size=settings.PATCH_SIZE, overlap=0.5)
        if apply_pp:
            pred = postprocess_volume_3d(pred, second_lcc_min_voxels=lcc_min, et_min_voxels=et_min)
        gt = np.load(m["seg_path"], mmap_mode="r")
        rows.append(brats_metrics(pred, gt))
        if (idx + 1) % 20 == 0:
            _clear_memory(device)

    _clear_memory(device)
    if not rows:
        return {"WT": 0.0, "TC": 0.0, "ET": 0.0, "Mean": 0.0}
    return {k: float(np.mean([r[k] for r in rows])) for k in ("WT", "TC", "ET", "Mean")}


def sample_stratified_replay(pool_records: List[Dict[str, Any]], target_count: int, seed: int) -> List[Dict[str, Any]]:
    """
    1:1 Experience Replay sampler stratified by ET presence and tumor volume bucket
    so sampled historical cases reflect diverse lesion sizes without bias.
    """
    if target_count <= 0 or not pool_records:
        return []
    if len(pool_records) <= target_count:
        return list(pool_records)

    rng = random.Random(seed)
    strata: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for rec in pool_records:
        counts = rec.get("class_pixel_counts")
        if counts and len(counts) >= 4:
            et_cnt = int(counts[1])
            wt_cnt = int(counts[1] + counts[2] + counts[3])
            has_et = "et" if et_cnt > 50 else "no_et"
            size_bin = "large" if wt_cnt > 80000 else ("med" if wt_cnt > 20000 else "small")
            strata[f"{has_et}_{size_bin}"].append(rec)
        else:
            strata[rec.get("source", "base")].append(rec)

    selected: List[Dict[str, Any]] = []
    buckets = list(strata.values())
    for b in buckets:
        rng.shuffle(b)

    # Round-robin stratified draw
    idx_map = [0] * len(buckets)
    while len(selected) < target_count:
        progressed = False
        for bi, b in enumerate(buckets):
            if idx_map[bi] < len(b):
                selected.append(b[idx_map[bi]])
                idx_map[bi] += 1
                progressed = True
                if len(selected) >= target_count:
                    break
        if not progressed:
            break
    return selected


def _resolve_initial_base_weights(
    s3: TrainerS3Store,
    bucket: str,
    key: str,
    calib_key: str,
    local_weights_dest: Path,
) -> Path:
    if s3.object_exists(bucket, key):
        return s3.download_file(bucket, key, local_weights_dest)

    # Seed baseline weights from repository worker/weights if not yet uploaded to S3 neuroscan-models
    repo_worker_dir = Path(__file__).resolve().parents[2] / "worker"
    local_weight_fallback = repo_worker_dir / "weights" / "unet3d_final_fp32.pth"
    local_calib_fallback = repo_worker_dir / "src" / "calibration_cache.json"
    if not local_weight_fallback.exists():
        raise FileNotFoundError(
            f"Base weights s3://{bucket}/{key} not found and local fallback {local_weight_fallback} does not exist."
        )
    s3.upload_file(local_weight_fallback, bucket, key)
    if local_calib_fallback.exists() and not s3.object_exists(bucket, calib_key):
        s3.upload_file(local_calib_fallback, bucket, calib_key)
    shutil.copyfile(local_weight_fallback, local_weights_dest)
    return local_weights_dest


def run_continual_training_job(payload: Dict[str, Any], s3: TrainerS3Store, work_dir: Path) -> Dict[str, Any]:
    """
    Task 2: Continual Learning Pipeline (No OPCM):
    1. Load immutable Golden Validation (val_data bucket).
    2. Deduplicate new hospital cases against Golden Val & historical pool manifest.
    3. Build 1:1 Experience Replay Buffer from cumulative pool manifest (294 -> 344 -> ...).
    4. Fine-tune from anchor theta_0^(t) with Dice+CE.
    5. Sweep WiSE-FT lambdas, evaluate Golden Val Dice & Calibration (Regression Gate).
    6. Publish new weights + calibration_cache.json + updated manifest to S3 if gate passed.
    """
    model_version_id = str(payload["model_version_id"])
    new_version = str(payload["new_version"])
    base_version = str(payload.get("base_version", "v1.0.0"))
    base_bucket = str(payload.get("base_weights_s3_bucket", "neuroscan-models"))
    base_weights_key = str(payload["base_weights_s3_key"])
    base_calib_key = str(payload.get("base_calibration_s3_key", "v1.0.0/calibration_cache.json"))
    output_models_bucket = str(payload.get("output_models_bucket", "neuroscan-models"))
    output_training_bucket = str(payload.get("output_training_bucket", "neuroscan-training"))
    train_bucket = str(payload.get("train_data_bucket", "train_data_v1"))
    val_bucket = str(payload.get("val_data_bucket", "val_data"))
    raw_new_cases = list(payload.get("new_cases", []))

    random.seed(settings.SEED)
    np.random.seed(settings.SEED)
    torch.manual_seed(settings.SEED)

    device = torch.device("cuda" if settings.DEVICE.lower() == "cuda" and torch.cuda.is_available() else "cpu")
    logger.info("Starting continual training job %s (%s -> %s) on %s", model_version_id, base_version, new_version, device)

    run_dir = work_dir / "training_runs" / new_version
    run_dir.mkdir(parents=True, exist_ok=True)
    val_cache_dir = work_dir / "golden_val_cache"
    train_cache_dir = work_dir / "train_pool_cache"

    # 1. Materialize immutable Golden Validation
    val_keys = s3.list_keys(val_bucket)
    val_grouped = _group_s3_case_keys(val_keys)
    if not val_grouped:
        raise RuntimeError(f"Golden Validation bucket '{val_bucket}' is empty or missing valid .npy volumes.")

    val_metas_golden: List[Dict[str, Any]] = []
    golden_fps = set()
    for cid, desc in val_grouped.items():
        meta = materialize_bucket_npy_case(s3, val_bucket, cid, desc, val_cache_dir)
        val_metas_golden.append(meta)
        if meta.get("flair_fingerprint"):
            golden_fps.add(meta["flair_fingerprint"])
    logger.info("Loaded %d immutable Golden Validation cases from s3://%s", len(val_metas_golden), val_bucket)

    # 2. Load or bootstrap cumulative training pool manifest
    manifest_bucket = output_training_bucket
    if s3.object_exists(manifest_bucket, MANIFEST_S3_KEY):
        manifest = s3.download_json(manifest_bucket, MANIFEST_S3_KEY)
    else:
        base_keys = s3.list_keys(train_bucket)
        base_grouped = _group_s3_case_keys(base_keys)
        manifest = {
            "version": 1,
            "pool": [
                {
                    "cid": cid,
                    "bucket": train_bucket,
                    "s3_desc": desc,
                    "source": "train_data_v1",
                    "flair_fingerprint": "",
                }
                for cid, desc in base_grouped.items()
            ],
            "known_fingerprints": [],
            "history": [],
        }

    known_fps = set(manifest.get("known_fingerprints", []))
    pool_records = list(manifest.get("pool", []))

    # 3. Download & deduplicate new hospital .npy cases against Golden Val + history
    new_hospital_metas: List[Dict[str, Any]] = []
    new_pool_entries: List[Dict[str, Any]] = []
    used_submission_ids: List[str] = []

    for item in raw_new_cases:
        sub_id = str(item["submission_id"])
        img_key = str(item["npy_image_s3_key"])
        seg_key = str(item["npy_seg_s3_key"])
        meta_key = str(item["npy_meta_s3_key"])
        cid = f"hosp_{item['case_id']}_{sub_id[:8]}"

        desc = {"image": img_key, "seg": seg_key, "meta": meta_key}
        meta = materialize_bucket_npy_case(s3, output_training_bucket, cid, desc, train_cache_dir)
        fp = meta.get("flair_fingerprint") or item.get("flair_fingerprint") or ""

        if fp and fp in golden_fps:
            logger.warning("Skipping submission %s (fp=%s): matches Golden Validation case (anti-leakage).", sub_id, fp)
            continue
        if fp and fp in known_fps:
            logger.warning("Skipping duplicate submission %s (fp=%s): already in training pool.", sub_id, fp)
            continue

        new_hospital_metas.append(meta)
        used_submission_ids.append(sub_id)
        if fp:
            known_fps.add(fp)
        new_pool_entries.append({
            "cid": cid,
            "bucket": output_training_bucket,
            "s3_desc": desc,
            "source": f"hospital_{item.get('hospital_id', '')}",
            "submission_id": sub_id,
            "flair_fingerprint": fp,
            "class_pixel_counts": meta.get("class_pixel_counts"),
        })

    if not new_hospital_metas:
        raise RuntimeError("No unique non-leaking new hospital cases remain after Golden Val & pool deduplication.")

    # 4. 1:1 Experience Replay sampling
    replay_target = min(len(new_hospital_metas), len(pool_records))
    sampled_replay_entries = sample_stratified_replay(pool_records, replay_target, settings.SEED)
    replay_metas: List[Dict[str, Any]] = []
    for entry in sampled_replay_entries:
        meta = materialize_bucket_npy_case(
            s3,
            entry["bucket"],
            entry["cid"],
            entry["s3_desc"],
            train_cache_dir,
        )
        replay_metas.append(meta)

    merged_train_metas = new_hospital_metas + replay_metas
    logger.info(
        "Training set built: %d new hospital cases + %d 1:1 stratified replay cases = %d total (cumulative pool size %d)",
        len(new_hospital_metas),
        len(replay_metas),
        len(merged_train_metas),
        len(pool_records) + len(new_pool_entries),
    )

    # 5. Load baseline theta_0^(t) and evaluate baseline on Golden Val
    base_weights_local = _resolve_initial_base_weights(
        s3, base_bucket, base_weights_key, base_calib_key, run_dir / "base_weights.pth"
    )
    model = ResidualUNet3D(
        in_channels=4,
        num_classes=4,
        features=(16, 32, 64, 128),
        bottleneck=256,
        dropout=0.2,
    ).to(device)

    ckpt = torch.load(str(base_weights_local), map_location="cpu", weights_only=False)
    raw_sd = ckpt["model_state_dict"] if isinstance(ckpt, dict) and "model_state_dict" in ckpt else ckpt
    theta_0 = {k: v.detach().cpu().clone() for k, v in raw_sd.items()}
    del ckpt

    model.load_state_dict(theta_0)
    baseline_val_metrics = evaluate_golden_val_dice(model, val_metas_golden, device=device, apply_pp=True)
    logger.info(
        "[Baseline %s] WT=%.4f TC=%.4f ET=%.4f Mean=%.4f",
        base_version,
        baseline_val_metrics["WT"],
        baseline_val_metrics["TC"],
        baseline_val_metrics["ET"],
        baseline_val_metrics["Mean"],
    )

    # 6. Fine-tune on merged_train_metas (no OPCM)
    class_weights = compute_class_weights(merged_train_metas).to(device)
    train_ds = FastBraTS3DPatchDataset(
        merged_train_metas,
        patch_size=settings.PATCH_SIZE,
        samples_per_volume=settings.SAMPLES_PER_VOLUME,
        fg_prob=0.67,
        augment=True,
    )
    train_loader = DataLoader(
        train_ds,
        batch_size=settings.BATCH_SIZE,
        shuffle=True,
        num_workers=min(2, os.cpu_count() or 1),
        pin_memory=False,
        drop_last=len(train_ds) >= settings.BATCH_SIZE,
    )

    optimizer = torch.optim.AdamW(model.parameters(), lr=settings.FT_LR, weight_decay=1e-5)
    scaler = torch.amp.GradScaler("cuda", enabled=(settings.USE_AMP and device.type == "cuda"))

    ft_weights_path = run_dir / "unet3d_finetuned_fp32.pth"
    best_ft_mean = -1.0

    for epoch in range(1, settings.FT_EPOCHS + 1):
        model.train()
        loss_sum = 0.0
        steps = 0
        t0 = time.time()
        for x, y in train_loader:
            x = x.to(device, non_blocking=True)
            y = y.to(device, non_blocking=True)
            optimizer.zero_grad(set_to_none=True)
            with torch.autocast(device_type="cuda", dtype=torch.float16, enabled=(settings.USE_AMP and device.type == "cuda")):
                logits = model(x)
                loss = dice_ce_loss_3d(logits, y, class_weights=class_weights)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
            loss_sum += float(loss.detach().item())
            steps += 1

        mean_loss = loss_sum / max(steps, 1)
        _clear_memory(device)
        if epoch % settings.VAL_EVERY == 0 or epoch == settings.FT_EPOCHS:
            val_m = evaluate_golden_val_dice(model, val_metas_golden, device=device, apply_pp=True)
            logger.info(
                "FT Epoch %02d/%d | loss=%.4f (%.1fs) | GoldenVal WT=%.4f TC=%.4f ET=%.4f Mean=%.4f",
                epoch,
                settings.FT_EPOCHS,
                mean_loss,
                time.time() - t0,
                val_m["WT"],
                val_m["TC"],
                val_m["ET"],
                val_m["Mean"],
            )
            if val_m["Mean"] > best_ft_mean:
                best_ft_mean = val_m["Mean"]
                torch.save({"model_state_dict": model.state_dict()}, str(ft_weights_path))
        else:
            logger.info("FT Epoch %02d/%d | loss=%.4f (%.1fs)", epoch, settings.FT_EPOCHS, mean_loss, time.time() - t0)

    del optimizer, scaler, train_loader, train_ds
    _clear_memory(device)

    ft_ckpt = torch.load(str(ft_weights_path), map_location="cpu", weights_only=False)
    theta_ft = {k: v.detach().cpu().clone() for k, v in ft_ckpt["model_state_dict"].items()}
    del ft_ckpt

    # 7. Sweep WiSE-FT lambdas & evaluate Regression Gate + Golden Val Conformal Calibration
    sweep_results = []
    for lam in settings.WISE_FT_LAMBDAS:
        with torch.no_grad():
            theta_merged = {
                k: ((1.0 - lam) * theta_0[k].float() + lam * theta_ft[k].float()).to(theta_0[k].dtype)
                for k in theta_0.keys()
            }
        model.load_state_dict(theta_merged)
        del theta_merged
        _clear_memory(device)

        dice_res = evaluate_golden_val_dice(model, val_metas_golden, device=device, apply_pp=True)
        lam_calib_path = run_dir / f"calibration_lam_{str(lam).replace('.', '_')}.json"
        calib_res = run_full_calibration_on_golden_val(
            model=model,
            val_metas=val_metas_golden,
            device=device,
            dataset_label=f"{new_version}_wise_ft_lam_{lam}",
            save_json_path=lam_calib_path,
        )

        factors = calib_res["calibration_factors"]
        cov_sum = calib_res["validation_details"]["coverage_summary"]
        mean_cv_cov = float(np.mean([
            cov_sum["WT"]["cv_mean_coverage_95"],
            cov_sum["TC"]["cv_mean_coverage_95"],
            cov_sum["ET"]["cv_mean_coverage_95"],
        ]))

        gate_pass = (
            dice_res["WT"] >= baseline_val_metrics["WT"] - settings.GATE_DICE_DROP_TOLERANCE and
            dice_res["TC"] >= baseline_val_metrics["TC"] - settings.GATE_DICE_DROP_TOLERANCE and
            dice_res["ET"] >= baseline_val_metrics["ET"] - settings.GATE_DICE_DROP_TOLERANCE and
            mean_cv_cov >= settings.GATE_MIN_CV_COVERAGE
        )

        sweep_results.append({
            "lambda": lam,
            "WT": dice_res["WT"],
            "TC": dice_res["TC"],
            "ET": dice_res["ET"],
            "Mean_Dice": dice_res["Mean"],
            "factors": factors,
            "cov_sum": cov_sum,
            "Mean_Cov95": mean_cv_cov,
            "gate_pass": gate_pass,
            "calib_path": str(lam_calib_path),
        })
        logger.info(
            "WiSE-FT lam=%.1f | Dice WT=%.4f TC=%.4f ET=%.4f (Mean=%.4f) | Cov95=%.3f | Gate=%s",
            lam,
            dice_res["WT"],
            dice_res["TC"],
            dice_res["ET"],
            dice_res["Mean"],
            mean_cv_cov,
            "PASS" if gate_pass else "FAIL",
        )

    passed = [r for r in sweep_results if r["gate_pass"]]
    best = max(passed, key=lambda r: (r["Mean_Dice"], r["Mean_Cov95"])) if passed else max(
        sweep_results, key=lambda r: r["Mean_Dice"]
    )
    gate_passed = len(passed) > 0

    best_lam = float(best["lambda"])
    cov_sum = best["cov_sum"]

    weights_s3_key = f"{new_version}/unet3d_production_wise_ft.pth"
    calib_s3_key = f"{new_version}/calibration_cache.json"
    manifest_s3_key = MANIFEST_S3_KEY

    if gate_passed:
        with torch.no_grad():
            prod_state_dict = {
                k: ((1.0 - best_lam) * theta_0[k].float() + best_lam * theta_ft[k].float()).to(theta_0[k].dtype)
                for k in theta_0.keys()
            }

        prod_weights_local = run_dir / "unet3d_production_wise_ft.pth"
        torch.save({
            "model_state_dict": prod_state_dict,
            "architecture": "3D Residual U-Net",
            "base_features": (16, 32, 64, 128),
            "bottleneck": 256,
            "merging_method": "WiSE-FT",
            "wise_ft_lambda": best_lam,
            "golden_val_metrics": {
                "WT": best["WT"],
                "TC": best["TC"],
                "ET": best["ET"],
                "Mean": best["Mean_Dice"],
            },
            "postprocess": SAVED_POSTPROCESS,
            "class_order": ["BG", "ET", "NC", "OE"],
        }, str(prod_weights_local))

        s3.upload_file(prod_weights_local, output_models_bucket, weights_s3_key)
        s3.upload_file(Path(best["calib_path"]), output_models_bucket, calib_s3_key)

        # Persist cumulative replay manifest (294 -> 344 -> 394 -> ...)
        manifest["pool"].extend(new_pool_entries)
        manifest["known_fingerprints"] = sorted(known_fps)
        manifest.setdefault("history", []).append({
            "model_version": new_version,
            "base_version": base_version,
            "wise_ft_lambda": best_lam,
            "new_cases": len(new_hospital_metas),
            "replay_cases": len(replay_metas),
            "golden_val_dice": {
                "WT": round(best["WT"], 4),
                "TC": round(best["TC"], 4),
                "ET": round(best["ET"], 4),
                "Mean": round(best["Mean_Dice"], 4),
            },
        })
        manifest_s3_key = s3.upload_json(manifest, output_training_bucket, MANIFEST_S3_KEY)
        gate_reason = (
            f"Passed Golden Validation Gate (lambda={best_lam}, Mean Dice {best['Mean_Dice']:.4f} vs baseline {baseline_val_metrics['Mean']:.4f})"
        )
    else:
        gate_reason = (
            f"Rejected by Regression Gate: best lambda={best_lam} Dice=({best['WT']:.4f}/{best['TC']:.4f}/{best['ET']:.4f}) "
            f"vs baseline=({baseline_val_metrics['WT']:.4f}/{baseline_val_metrics['TC']:.4f}/{baseline_val_metrics['ET']:.4f}), "
            f"Cov95={best['Mean_Cov95']:.3f}."
        )

    _clear_memory(device)

    return {
        "model_version_id": model_version_id,
        "new_version": new_version,
        "base_version": base_version,
        "gate_passed": gate_passed,
        "gate_reason": gate_reason,
        "weights_s3_key": weights_s3_key,
        "calibration_s3_key": calib_s3_key,
        "manifest_s3_key": manifest_s3_key,
        "dice_wt": round(best["WT"], 4),
        "dice_tc": round(best["TC"], 4),
        "dice_et": round(best["ET"], 4),
        "dice_mean": round(best["Mean_Dice"], 4),
        "coverage_wt": cov_sum["WT"]["cv_mean_coverage_95"],
        "coverage_tc": cov_sum["TC"]["cv_mean_coverage_95"],
        "coverage_et": cov_sum["ET"]["cv_mean_coverage_95"],
        "wise_ft_lambda": best_lam,
        "new_cases_count": len(new_hospital_metas),
        "replay_cases_count": len(replay_metas),
        "used_submission_ids": used_submission_ids,
        "calibration_factors": best["factors"],
    }
