import hashlib
import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import nibabel as nib
import numpy as np

from .config import settings
from .s3_store import TrainerS3Store

logger = logging.getLogger("neuroscan.trainer.preprocess")


def compute_array_fingerprint(arr: np.ndarray) -> str:
    """
    Compute content fingerprint from non-zero voxel statistics + volume shape
    so duplicate BraTS / hospital scans are detected regardless of filename.
    """
    arr_f = np.asarray(arr, dtype=np.float32)
    nz = arr_f[arr_f != 0]
    if nz.size == 0:
        sig = f"{arr_f.shape}_0"
    else:
        p10, p50, p90, p95 = np.percentile(nz, [10.0, 50.0, 90.0, 95.0])
        sig = (
            f"{arr_f.shape}_{nz.size}_"
            f"{p10:.3f}_{p50:.3f}_{p90:.3f}_{p95:.3f}_"
            f"{float(nz.mean()):.3f}_{float(nz.std()):.3f}"
        )
    return hashlib.sha256(sig.encode("utf-8")).hexdigest()[:24]


def p95_normalize(vol: np.ndarray) -> np.ndarray:
    vol = np.asarray(vol, dtype=np.float32)
    nz = vol[vol != 0]
    if nz.size == 0:
        return np.zeros_like(vol, dtype=np.float32)
    p95 = float(np.percentile(nz, 95.0))
    out = np.zeros_like(vol, dtype=np.float32)
    if p95 > 0:
        mask = vol != 0
        out[mask] = vol[mask] / p95
    return out


def normalize_seg_labels(seg: np.ndarray) -> np.ndarray:
    """
    Normalize segmentation labels to ResidualUNet3D convention:
    0: BG | 1: ET | 2: NCR/TC | 3: ED.
    Supports both raw BraTS {0,1,2,4} and UI/Worker {0,1,2,3} masks.
    """
    arr = np.rint(np.asarray(seg, dtype=np.float32)).astype(np.int32)
    uniq = set(np.unique(arr).tolist())
    if 4 in uniq and 3 not in uniq:
        out = np.zeros(arr.shape, dtype=np.uint8)
        out[arr == 4] = 1
        out[arr == 1] = 2
        out[arr == 2] = 3
        return out
    arr = np.clip(arr, 0, 3)
    return arr.astype(np.uint8)


def pad_to_min_shape(
    image: np.ndarray,
    target: np.ndarray,
    min_shape: Tuple[int, int, int] = (128, 128, 128),
) -> Tuple[np.ndarray, np.ndarray]:
    _, D, H, W = image.shape
    pD = max(0, min_shape[0] - D)
    pH = max(0, min_shape[1] - H)
    pW = max(0, min_shape[2] - W)
    if pD > 0 or pH > 0 or pW > 0:
        image = np.pad(image, ((0, 0), (0, pD), (0, pH), (0, pW)), mode="constant", constant_values=0)
        target = np.pad(target, ((0, pD), (0, pH), (0, pW)), mode="constant", constant_values=0)
    return image, target


def build_meta_and_save_npy(
    cid: str,
    image: np.ndarray,
    target: np.ndarray,
    out_dir: Path,
    extra: Optional[Dict[str, Any]] = None,
) -> Tuple[Path, Path, Path, Dict[str, Any]]:
    out_dir.mkdir(parents=True, exist_ok=True)
    image, target = pad_to_min_shape(image, target, settings.PATCH_SIZE)

    image_path = out_dir / f"{cid}_image_3d.npy"
    seg_path = out_dir / f"{cid}_seg_3d.npy"
    meta_path = out_dir / f"{cid}_meta_3d.json"

    np.save(image_path, image.astype(np.float16))
    np.save(seg_path, target.astype(np.uint8))

    flat_fg = np.flatnonzero(target.ravel())
    if flat_fg.size > 2500:
        step = max(1, flat_fg.size // 2500)
        flat_fg = flat_fg[::step]
    if flat_fg.size > 0:
        coords_tuple = np.unravel_index(flat_fg, target.shape)
        fg_indices = np.stack(coords_tuple, axis=1).astype(np.int16).tolist()
    else:
        fg_indices = []

    counts = np.bincount(target.ravel(), minlength=4).astype(np.int64).tolist()
    flair_fp = compute_array_fingerprint(image[0])

    meta: Dict[str, Any] = {
        "case_id": cid,
        "image_path": str(image_path),
        "seg_path": str(seg_path),
        "shape": list(target.shape),
        "fg_coords": fg_indices,
        "class_pixel_counts": counts,
        "flair_fingerprint": flair_fp,
    }
    if extra:
        meta.update(extra)

    meta_path.write_text(json.dumps(meta), encoding="utf-8")
    return image_path, seg_path, meta_path, meta


def _load_nii_3d(path: Path) -> np.ndarray:
    arr = np.asanyarray(nib.load(str(path)).get_fdata(dtype=np.float32), dtype=np.float32)
    if arr.ndim > 3:
        arr = np.squeeze(arr)
        if arr.ndim > 3:
            arr = arr[..., 0]
    return arr


def process_submission_nifti_job(payload: Dict[str, Any], s3: TrainerS3Store, work_dir: Path) -> Dict[str, Any]:
    """
    Task 1: Download 4 MRI sequences + accepted doctor .nii/.nii.gz from SeaweedFS S3,
    preprocess into .npy + meta + FLAIR fingerprint, and upload to neuroscan-training bucket.
    """
    submission_id = str(payload["submission_id"])
    case_id = str(payload["case_id"])
    output_bucket = str(payload.get("output_s3_bucket", "neuroscan-training"))
    output_prefix = str(payload.get("output_prefix", f"hospital_npy/{submission_id}")).strip("/")

    job_dir = work_dir / "preprocess_jobs" / submission_id
    job_dir.mkdir(parents=True, exist_ok=True)

    flair_local = s3.download_file(payload["flair_s3_bucket"], payload["flair_s3_key"], job_dir / "flair.nii.gz")
    t1_local = s3.download_file(payload["t1_s3_bucket"], payload["t1_s3_key"], job_dir / "t1.nii.gz")
    t1ce_local = s3.download_file(payload["t1ce_s3_bucket"], payload["t1ce_s3_key"], job_dir / "t1ce.nii.gz")
    t2_local = s3.download_file(payload["t2_s3_bucket"], payload["t2_s3_key"], job_dir / "t2.nii.gz")
    seg_ext = ".nii.gz" if str(payload["seg_s3_key"]).lower().endswith(".nii.gz") else ".nii"
    seg_local = s3.download_file(payload["seg_s3_bucket"], payload["seg_s3_key"], job_dir / f"seg{seg_ext}")

    flair = p95_normalize(_load_nii_3d(flair_local))
    t1 = p95_normalize(_load_nii_3d(t1_local))
    t1ce = p95_normalize(_load_nii_3d(t1ce_local))
    t2 = p95_normalize(_load_nii_3d(t2_local))
    seg = normalize_seg_labels(_load_nii_3d(seg_local))

    if not (flair.shape == t1.shape == t1ce.shape == t2.shape == seg.shape):
        raise ValueError(
            f"Volume dimensions mismatch: FLAIR={flair.shape}, T1={t1.shape}, T1ce={t1ce.shape}, T2={t2.shape}, Seg={seg.shape}"
        )

    image = np.stack([flair, t1, t1ce, t2], axis=0).transpose(0, 3, 1, 2)
    target = seg.transpose(2, 0, 1)

    cid = f"hosp_{case_id}_{submission_id[:8]}"
    out_dir = job_dir / "npy"
    img_path, seg_path, meta_path, meta = build_meta_and_save_npy(
        cid=cid,
        image=image,
        target=target,
        out_dir=out_dir,
        extra={
            "submission_id": submission_id,
            "clinical_case_id": case_id,
            "case_number": payload.get("case_number", ""),
            "hospital_id": payload.get("hospital_id", ""),
            "source": "hospital_peer_reviewed",
        },
    )

    img_s3_key = s3.upload_file(img_path, output_bucket, f"{output_prefix}/{img_path.name}")
    seg_s3_key = s3.upload_file(seg_path, output_bucket, f"{output_prefix}/{seg_path.name}")
    meta_s3_key = s3.upload_file(meta_path, output_bucket, f"{output_prefix}/{meta_path.name}")

    logger.info(
        "Preprocessed submission=%s case=%s fp=%s -> s3://%s/%s",
        submission_id,
        case_id,
        meta["flair_fingerprint"],
        output_bucket,
        output_prefix,
    )

    return {
        "submission_id": submission_id,
        "case_id": case_id,
        "npy_image_s3_key": img_s3_key,
        "npy_seg_s3_key": seg_s3_key,
        "npy_meta_s3_key": meta_s3_key,
        "flair_fingerprint": meta["flair_fingerprint"],
    }


def materialize_bucket_npy_case(
    s3: TrainerS3Store,
    bucket: str,
    cid: str,
    s3_keys_group: Dict[str, str],
    cache_dir: Path,
) -> Dict[str, Any]:
    """
    Download & standardize any .npy case format from train_data_v1 or val_data into
    uniform mmap-ready ({cid}_image_3d.npy, {cid}_seg_3d.npy, {cid}_meta_3d.json).
    Supports:
    - Split files (_image_3d.npy + _seg_3d.npy + optional _meta_3d.json)
    - Combined pickled dict .npy ({'image': [4,D,H,W], 'mask'/'seg': [D,H,W]})
    - Combined array .npy ([5,D,H,W])
    """
    cache_dir.mkdir(parents=True, exist_ok=True)
    meta_local = cache_dir / f"{cid}_meta_3d.json"
    img_local = cache_dir / f"{cid}_image_3d.npy"
    seg_local = cache_dir / f"{cid}_seg_3d.npy"

    if meta_local.exists() and img_local.exists() and seg_local.exists():
        meta = json.loads(meta_local.read_text(encoding="utf-8"))
        meta["image_path"] = str(img_local)
        meta["seg_path"] = str(seg_local)
        return meta

    if "image" in s3_keys_group and "seg" in s3_keys_group:
        s3.download_file(bucket, s3_keys_group["image"], img_local)
        s3.download_file(bucket, s3_keys_group["seg"], seg_local)
        if "meta" in s3_keys_group:
            s3.download_file(bucket, s3_keys_group["meta"], meta_local)
            meta = json.loads(meta_local.read_text(encoding="utf-8"))
            meta["image_path"] = str(img_local)
            meta["seg_path"] = str(seg_local)
            if not meta.get("flair_fingerprint"):
                img_mmap = np.load(img_local, mmap_mode="r")
                meta["flair_fingerprint"] = compute_array_fingerprint(img_mmap[0])
                meta_local.write_text(json.dumps(meta), encoding="utf-8")
            return meta

        image = np.load(img_local)
        seg = normalize_seg_labels(np.load(seg_local))
        _, _, _, meta = build_meta_and_save_npy(cid, image, seg, cache_dir, extra={"s3_bucket": bucket})
        return meta

    if "combined" in s3_keys_group:
        raw_local = cache_dir / f"_raw_{cid}.npy"
        s3.download_file(bucket, s3_keys_group["combined"], raw_local)
        data = np.load(raw_local, allow_pickle=True)
        if isinstance(data, np.ndarray) and data.dtype == object and data.shape == ():
            item = data.item()
            image = np.asarray(item["image"], dtype=np.float32)
            seg_raw = item.get("mask") if "mask" in item else item["seg"]
            seg = normalize_seg_labels(seg_raw)
        elif isinstance(data, dict):
            image = np.asarray(data["image"], dtype=np.float32)
            seg_raw = data.get("mask") if "mask" in data else data["seg"]
            seg = normalize_seg_labels(seg_raw)
        elif isinstance(data, np.ndarray) and data.shape[0] == 5:
            image = data[:4].astype(np.float32)
            seg = normalize_seg_labels(data[4])
        else:
            raise ValueError(f"Unsupported .npy format in s3://{bucket}/{s3_keys_group['combined']}: shape={getattr(data, 'shape', type(data))}")

        raw_local.unlink(missing_ok=True)
        _, _, _, meta = build_meta_and_save_npy(
            cid,
            image,
            seg,
            cache_dir,
            extra={"s3_bucket": bucket, "s3_key": s3_keys_group["combined"]},
        )
        return meta

    raise ValueError(f"Incomplete S3 case descriptor for {cid}: {s3_keys_group}")
