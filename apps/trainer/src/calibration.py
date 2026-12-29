import json
import logging
from pathlib import Path
from typing import Any, Dict, List

import numpy as np
from sklearn.model_selection import KFold
import torch
import torch.nn as nn

from .config import settings
from .model import enable_mc_dropout

logger = logging.getLogger("neuroscan.trainer.calibration")

PERCENTILES_LEVELS = np.linspace(0.01, 0.99, 99)
_IDX_025 = int(np.argmin(np.abs(PERCENTILES_LEVELS - 0.025)))
_IDX_500 = int(np.argmin(np.abs(PERCENTILES_LEVELS - 0.500)))
_IDX_975 = int(np.argmin(np.abs(PERCENTILES_LEVELS - 0.975)))
MODALITY_CONFIG = {
    "WT": (0.25, 1.0),
    "TC": (0.25, 0.8),
    "ET": (0.30, 0.6),
}
VOXEL_VOLUME_CM3 = 1.0 / 1000.0


@torch.no_grad()
def compute_single_case_mc_cdfs_streaming(
    model: nn.Module,
    meta: Dict[str, Any],
    device: torch.device,
    patch_size: tuple[int, int, int] = (128, 128, 128),
    overlap: float = 0.5,
    num_passes: int = 20,
    batch_t: int = 2,
) -> Dict[str, np.ndarray]:
    enable_mc_dropout(model)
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

    is_cuda = device.type == "cuda"
    storage_dtype = torch.float16 if is_cuda else torch.float32
    wt_runs = torch.empty((num_passes, D, H, W), dtype=storage_dtype, device=device)
    tc_runs = torch.empty((num_passes, D, H, W), dtype=storage_dtype, device=device)
    et_runs = torch.empty((num_passes, D, H, W), dtype=storage_dtype, device=device)

    image_tensor = torch.from_numpy(np.ascontiguousarray(image, dtype=np.float32)).to(device)
    count_accum = torch.zeros((D, H, W), dtype=torch.float32, device=device)
    for sd in steps_d:
        for sh in steps_h:
            for sw in steps_w:
                count_accum[sd:sd + pD, sh:sh + pH, sw:sw + pW] += 1.0
    count_inv = (1.0 / count_accum.clamp(min=1.0)).unsqueeze(0).unsqueeze(0)
    del count_accum

    for t_start in range(0, num_passes, batch_t):
        cur_b = min(batch_t, num_passes - t_start)
        prob_accum = torch.zeros((cur_b, 4, D, H, W), dtype=torch.float32, device=device)

        for sd in steps_d:
            for sh in steps_h:
                for sw in steps_w:
                    patch = image_tensor[:, sd:sd + pD, sh:sh + pH, sw:sw + pW]
                    x = patch.unsqueeze(0).expand(cur_b, -1, -1, -1, -1).contiguous()
                    with torch.autocast(device_type="cuda", dtype=torch.float16, enabled=is_cuda):
                        logits = model(x)
                    probs = torch.softmax(logits.float(), dim=1)
                    prob_accum[:, :, sd:sd + pD, sh:sh + pH, sw:sw + pW].add_(probs)

        averaged = prob_accum * count_inv
        p_et = averaged[:, 1]
        p_tc = p_et + averaged[:, 2]
        p_wt = p_tc + averaged[:, 3]

        end_t = t_start + cur_b
        wt_runs[t_start:end_t].copy_(p_wt.to(storage_dtype))
        tc_runs[t_start:end_t].copy_(p_tc.to(storage_dtype))
        et_runs[t_start:end_t].copy_(p_et.to(storage_dtype))
        del prob_accum, averaged, p_et, p_tc, p_wt

    del image_tensor, count_inv

    q_levels = torch.linspace(0.01, 0.99, 99, device=device)
    cdfs: Dict[str, np.ndarray] = {}
    for mod_name, runs_tensor in [("WT", wt_runs), ("TC", tc_runs), ("ET", et_runs)]:
        t_float = runs_tensor.float()
        valid_mask = t_float.max(dim=0).values > 0.01
        if not valid_mask.any():
            cdfs[mod_name] = np.zeros(99, dtype=np.float64)
        else:
            valid_voxels = t_float[:, valid_mask]
            # Chunk voxels if huge to stay safe under CUDA quantile limit
            n_valid = valid_voxels.shape[1]
            vol_accum = torch.zeros(99, dtype=torch.float64, device=device)
            for start in range(0, n_valid, 250000):
                chunk = valid_voxels[:, start:min(start + 250000, n_valid)]
                q_voxels = torch.quantile(chunk, q_levels, dim=0)
                vol_accum.add_(q_voxels.sum(dim=1, dtype=torch.float64))
                del chunk, q_voxels
            vol_cdf = (vol_accum * VOXEL_VOLUME_CM3).cpu().numpy().astype(np.float64)
            cdfs[mod_name] = np.maximum.accumulate(vol_cdf)
            del valid_voxels, vol_accum
        del t_float, valid_mask

    del wt_runs, tc_runs, et_runs
    if is_cuda:
        torch.cuda.empty_cache()
    return cdfs


def compute_conformal_scores(cdfs_vols: np.ndarray, gt_vols: np.ndarray, modality: str) -> np.ndarray:
    """Compute modality-normalized conformal residuals matching calibration_brats_3dunet.ipynb."""
    rel_factor, abs_floor = MODALITY_CONFIG.get(modality, (0.25, 0.8))
    scores = []
    for cdf_vol, gt_vol in zip(cdfs_vols, gt_vols):
        mono = np.maximum.accumulate(cdf_vol)
        v_low = mono[_IDX_025]
        v_med = mono[_IDX_500]
        v_high = mono[_IDX_975]
        raw_half = max((v_high - v_low) / 2.0, 0.0)
        baseline_half = max(raw_half, rel_factor * v_med + abs_floor)
        scores.append(abs(gt_vol - v_med) / baseline_half)
    return np.array(scores, dtype=np.float64)


def fit_conformal_scale(scores_train: np.ndarray, target_coverage: float = 0.95) -> float:
    """Fit conformal scale factor using calibration_brats_3dunet.ipynb bounds & quantile cap."""
    n = len(scores_train)
    if n == 0:
        return 1.05
    q_val = min(1.0, float(np.ceil((n + 1) * target_coverage) / n))
    scale = float(np.quantile(scores_train, min(q_val, 0.95)))
    return float(np.clip(scale, 1.05, 3.50))


def evaluate_conformal_coverage(cdfs_vols: np.ndarray, gt_vols: np.ndarray, scale_factor: float, modality: str) -> float:
    """Evaluate empirical 95% CI coverage on volumetric CDFs."""
    n = len(gt_vols)
    if n == 0:
        return 1.0
    rel_factor, abs_floor = MODALITY_CONFIG.get(modality, (0.25, 0.8))
    covered = 0
    for cdf_vol, gt_vol in zip(cdfs_vols, gt_vols):
        mono = np.maximum.accumulate(cdf_vol)
        v_low = mono[_IDX_025]
        v_med = mono[_IDX_500]
        v_high = mono[_IDX_975]
        raw_half = max((v_high - v_low) / 2.0, 0.0)
        baseline_half = max(raw_half, rel_factor * v_med + abs_floor)
        lo = max(0.0, v_med - scale_factor * baseline_half)
        hi = v_med + scale_factor * baseline_half
        if lo <= gt_vol <= hi:
            covered += 1
    return float(covered / n)


def run_full_calibration_on_golden_val(
    model: nn.Module,
    val_metas: List[Dict[str, Any]],
    device: torch.device,
    dataset_label: str,
    save_json_path: Path,
) -> Dict[str, Any]:
    all_cdfs: Dict[str, List[np.ndarray]] = {"WT": [], "TC": [], "ET": []}
    all_gts: Dict[str, List[float]] = {"WT": [], "TC": [], "ET": []}

    for idx, meta in enumerate(val_metas):
        cdfs = compute_single_case_mc_cdfs_streaming(
            model=model,
            meta=meta,
            device=device,
            patch_size=settings.PATCH_SIZE,
            overlap=0.5,
            num_passes=settings.MC_DROPOUT_PASSES,
            batch_t=settings.CALIB_BATCH_T,
        )
        gt = np.load(meta["seg_path"], mmap_mode="r")
        all_gts["WT"].append(float(np.sum(gt > 0) * VOXEL_VOLUME_CM3))
        all_gts["TC"].append(float(np.sum(np.isin(gt, [1, 2])) * VOXEL_VOLUME_CM3))
        all_gts["ET"].append(float(np.sum(gt == 1) * VOXEL_VOLUME_CM3))

        for m in ("WT", "TC", "ET"):
            all_cdfs[m].append(cdfs[m])

        if (idx + 1) % 15 == 0:
            logger.info("Calibration progress (%s): %d/%d Golden Val cases", dataset_label, idx + 1, len(val_metas))

    factors: Dict[str, float] = {}
    coverage_summary: Dict[str, Dict[str, float]] = {}
    folds_details: Dict[str, List[Dict[str, Any]]] = {"WT": [], "TC": [], "ET": []}

    n_splits = min(3, max(2, len(val_metas)))
    for mod in ("WT", "TC", "ET"):
        cdfs_arr = np.asarray(all_cdfs[mod], dtype=np.float64)
        gts_arr = np.asarray(all_gts[mod], dtype=np.float64)

        scores_full = compute_conformal_scores(cdfs_arr, gts_arr, mod)
        a_full = fit_conformal_scale(scores_full, target_coverage=0.95)
        factors[f"a_{mod.lower()}"] = round(a_full, 4)

        cv_covs = []
        if len(val_metas) >= 3:
            kf = KFold(n_splits=n_splits, shuffle=True, random_state=settings.SEED)
            for fold_idx, (tr_idx, te_idx) in enumerate(kf.split(cdfs_arr), start=1):
                sc_tr = compute_conformal_scores(cdfs_arr[tr_idx], gts_arr[tr_idx], mod)
                a_cv = fit_conformal_scale(sc_tr, target_coverage=0.95)
                cov_cv = evaluate_conformal_coverage(cdfs_arr[te_idx], gts_arr[te_idx], a_cv, mod)
                cv_covs.append(cov_cv)
                folds_details[mod].append({
                    "fold": fold_idx,
                    "train_cases": int(len(tr_idx)),
                    "val_cases": int(len(te_idx)),
                    "slope": round(float(a_cv), 4),
                    "coverage_95": round(float(cov_cv), 4),
                })
        else:
            cov_single = evaluate_conformal_coverage(cdfs_arr, gts_arr, a_full, mod)
            cv_covs.append(cov_single)
            folds_details[mod].append({
                "fold": 1,
                "train_cases": int(len(val_metas)),
                "val_cases": int(len(val_metas)),
                "slope": round(float(a_full), 4),
                "coverage_95": round(float(cov_single), 4),
            })

        coverage_summary[mod] = {
            "cv_mean_coverage_95": round(float(np.mean(cv_covs)), 4),
            "full_coverage_95": round(evaluate_conformal_coverage(cdfs_arr, gts_arr, a_full, mod), 4),
        }

    payload = {
        "dataset_label": dataset_label,
        "num_calibration_cases": len(val_metas),
        "calibration_factors": factors,
        "validation_details": {
            "dataset": dataset_label,
            "total_cases": int(len(val_metas)),
            "mc_dropout_passes": int(settings.MC_DROPOUT_PASSES),
            "method": "Conformal Volumetric Quantile Scaling (3-Fold CV, calibration_brats_3dunet parity)",
            "coverage_summary": coverage_summary,
            "folds": folds_details,
        },
    }
    save_json_path.parent.mkdir(parents=True, exist_ok=True)
    save_json_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload
