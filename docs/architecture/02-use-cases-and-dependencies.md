# Use Case Specifications & Dependency Map (NeuroScan Platform)

## 1. System Actors

| Actor ID | Actor Name | Responsibilities |
| :--- | :--- | :--- |
| **`MOH_ADMIN`** | Ministry of Health Admin | Platform-level oversight, hospital admin provisioning, AI model version auditing, and manual continual-training triggers. |
| **`HOSPITAL_ADMIN`** | Hospital Administrator | Activates their assigned medical facility (`CSKCB`), syncs and unlocks facility physicians from the BYT registry, and may also act as a clinician/reviewer if holding an active CCHN. |
| **`DOCTOR_USER`** | Clinical Physician | Creates patient cases (via C06 lookup), uploads 4 MRI sequences, reviews 2D/3D AI UQ results, signs diagnoses with CCHN, submits manual/edited `.nii.gz` segmentations (`Submitter`), and performs peer reviews (`Reviewer 1`, `Reviewer 2`). |
| **`VNEID_BYT`** | Mock VNeID + C06 + BYT Service | Provides OIDC + PKCE authentication, citizen demographics lookup by 12-digit CCCD (C06), and practitioner roster/title codes by facility (BYT). |
| **`AI_WORKER`** | GPU Inference Worker (`apps/worker`) | Consumes `inference.request` from RabbitMQ, executes 3D Residual U-Net with 20 MC Dropout passes + Conformal Quantiles, produces `P05/P50/P95` masks, and listens on `model.reload` for atomic hot-reloading. |
| **`AI_TRAINER`** | GPU Continual Trainer (`apps/trainer`) | Consumes `preprocess.request` (`.nii.gz` to `.npy` conversion) and `training.start` (Continual `WiSE-FT` without OPCM + 1:1 Stratified Replay + 74-case Golden Val Regression Gate + Conformal Recalibration). |
| **`SCHEDULER`** | Daily `00:00` Cron Service (`DailyContinualTrainingScheduler`) | Backend background service that checks daily at `00:00` local time and triggers continual training automatically once `>= 50` newly preprocessed `.npy` cases accumulate. |

---

## 2. Use Case Catalog (16 Use Cases)

### Group A — Identity, RBAC & Hospital Governance
- **`UC-01` OIDC VNeID Login with PKCE S256:**
  - *Actors:* `DOCTOR_USER`, `HOSPITAL_ADMIN`, `VNEID_BYT`.
  - *Main Flow:* Portal calls `/api/auth/login` -> Backend generates PKCE `code_verifier`/`code_challenge` (stored in Redis), `state`, and an HttpOnly binding cookie -> redirects to VNeID -> user authenticates -> Backend `/api/auth/exchange-session` exchanges authorization code with `code_verifier`, verifies JWT claims (`cccd`, `ma_cchn`, `ma_cskcb`, `ma_chuc_danh`), checks facility/user activation status, and issues a Redis-backed session cookie.
  - *Exception Flows:* Citizen without CCHN -> `403 NO_CCHN_PERMISSION`; regular doctor signing in before hospital activation -> `403` prompting them to wait for the hospital admin.
- **`UC-02` Hospital Activation & BYT Practitioner Unlocking:**
  - *Actors:* `HOSPITAL_ADMIN`, `VNEID_BYT`.
  - *Main Flow:* Designated admin (listed in `hospital_admins`) signs in -> views `/hospital-admin` dashboard populated from BYT by `ma_cskcb` -> clicks **Activate Hospital** (`POST /api/v1/hospitals/{id}/activate`) -> Backend sets `hospital.is_active = true`, syncs practitioners, derives `title_tier` from `ma_chuc_danh`, and activates eligible doctor accounts (`is_active = true`).
- **`UC-03` Session Validation & Multi-Tenant RBAC Enforcement:**
  - *Actors:* All authenticated users.
  - *Description:* `SessionAuthenticationMiddleware` validates the `NeuroScanSession` cookie against Redis, enforces facility isolation (`hospital_id`), and blocks clinical routes until `hospital.is_active` is `true`.

### Group B — Clinical Cases & Async AI UQ Inference
- **`UC-04` Citizen Lookup (C06) & Clinical Case Creation:**
  - *Actors:* `DOCTOR_USER`, `VNEID_BYT`.
  - *Main Flow:* Physician enters a 12-digit patient CCCD -> Backend queries C06 for demographics (`full_name`, `date_of_birth`, `gender`, `bhyt_code`) -> upserts `patients` and creates a `brain_tumor_cases` record in `DRAFT` status.
- **`UC-05` 4-Sequence MRI Upload (`FLAIR`, `T1`, `T1ce`, `T2`):**
  - *Actors:* `DOCTOR_USER`.
  - *Main Flow:* Physician uploads 4 co-registered NIfTI (`.nii`/`.nii.gz`) files -> Backend computes SHA-256 digest, streams volumes to SeaweedFS (`neuroscan-scans/cases/{caseId}/...`), creates `mri_scans`, transitions case to `INFERENCE_PENDING`, and enqueues an inference job.
- **`UC-06` Asynchronous 3D U-Net MC-Dropout & Conformal UQ Inference:**
  - *Actors:* `AI_WORKER`.
  - *Main Flow:* Backend packages the 4 gzip-compressed MRI sequences and publishes `inference.request` to RabbitMQ (with TTL retry & DLQ) -> Worker snapshots `(model, calibration_factors, model_version)` via `ModelManager`, runs `T=20` batched MC Dropout passes on GPU, computes calibrated `P05/P50/P95` masks and volumetric CDFs, and streams `inference.result.progress` events (forwarded via **SSE** to the browser). Upon completion, Backend saves masks to SeaweedFS (`neuroscan-masks`), records `ai_inferences`, and marks the case `REVIEWED`.
- **`UC-07` 2D MPR, 3D Surgical Mesh & UQ Volumetric CDF Review:**
  - *Actors:* `DOCTOR_USER`.
  - *Main Flow:* Physician inspects MRI sequences, slice orientations, single-modality UQ uncertainty contours (`WT`, `TC`, `ET`), 3D surgical presets (`Full View`, `Tumor Only`, `Surgical Margins`), and 95% CI volumetric CDF charts in `MedicalViewer`.
- **`UC-08` Diagnostic Conclusion & CCHN Digital Sign-Off:**
  - *Actors:* `DOCTOR_USER`.
  - *Main Flow:* On a `REVIEWED` case, physician enters diagnostic conclusions and signs with their `MaCchn` (`POST /api/v1/cases/{id}/finalize`) -> transitions case to `FINALIZED` and locks further scan/conclusion edits.

### Group C — Doctor Segmentation & Dual-Stage Peer Review
- **`UC-09` Doctor Segmentation Creation/Edit (2D Canvas or Upload) & Submission:**
  - *Actors:* `DOCTOR_USER` (`Submitter`).
  - *Main Flow:* On a `REVIEWED`/`FINALIZED` case, physician opens `DoctorSegmentationModal`:
    - *Path 1 (2D Browser Canvas):* NiiVue loads base MRI + AI `P50` seed; physician uses **Mouse (Navigate)** (`DRAG_MODE.crosshair`, drawing disabled) to inspect without altering the mask, adjusts exact **X / Y / Z** slice positions directly via per-axis sliders/inputs, paints or erases with `1·ET`, `2·TC`, `3·ED`, `0·Eraser`, and exports `.nii.gz` via `saveToUint8Array`.
    - *Path 2 (File Upload):* Uploads a `.nii`/`.nii.gz` file from disk (canvas state remains preserved in the background via `forceMount`).
    - Submits via `POST /api/v1/cases/{caseId}/submissions` -> creates `submitted_cases` with status `IS_PENDING`.
- **`UC-10` Title-Tier Reviewer Selection & Load Balancing:**
  - *Actors:* Backend (`ReviewerSelectionService`).
  - *Rules:* Same `hospital_id`, `is_active = true`, non-empty `MaCchn`, excluding submitter (and excluding `Reviewer 1` at stage 2):
    - Submitter `V.08.01.02` / `V.08.01.03`: `Reviewer 1` prefers `V.08.01.02` (tier 2), `Reviewer 2` requires `V.08.01.01` (tier 1).
    - Submitter `V.08.01.01`: `Reviewer 1` and `Reviewer 2` must be two other `V.08.01.01` physicians.
    - Fallback to `V.08.02.xx` (equivalent `title_tier`) when the facility lacks enough `V.08.01.xx` clinicians (e.g., only one `V.08.01.01`).
    - Ranked by **Least-Loaded** (fewest active `PENDING` reviews) -> **Round-Robin** (`last_assigned_at ASC NULLS FIRST`).
- **`UC-11` Sequential 2-Stage Peer Review (`R1 -> R2`):**
  - *Actors:* `DOCTOR_USER` / `HOSPITAL_ADMIN` (`Reviewer 1`, `Reviewer 2`).
  - *Main Flow:* Reviewer opens `/reviews`, clicks **Reload Queue** (no SSE push), inspects the submitted `.nii.gz` overlaid on MRI in `ReviewInspectionModal`:
    - **Reject:** Mandatory non-empty rejection note -> status becomes `REJECTED` immediately.
    - **R1 Accept:** Status becomes `REVIEWER1_ACCEPTED` -> invokes `UC-10` to assign `Reviewer 2`.
    - **R2 Accept:** Status becomes `ACCEPTED`, `PreprocessStatus` becomes `QUEUED`, and triggers `UC-13`.
- **`UC-12` Approved Physician Segmentation Comparison on Viewer:**
  - *Actors:* `DOCTOR_USER`.
  - *Main Flow:* Once a case has an `ACCEPTED` submission, `MedicalViewer` enables switching between **`AI Segmentation (UQ)`** and **`Doctor Accepted Seg`** in 2D and 3D along with author and reviewer metadata.

### Group D — `.npy` Preprocessing, Continual Learning (`WiSE-FT`) & Hot-Reload
- **`UC-13` Normalized `.npy` Preprocessing & FLAIR Fingerprinting:**
  - *Actors:* `AI_TRAINER`, Backend.
  - *Main Flow:* Backend publishes `preprocess.request` -> `AI_TRAINER` downloads 4 MRI + accepted seg from SeaweedFS S3, applies `p95_normalize`, normalizes labels `{0,1,2,3}` (safely handling `{0,1,2,4}` if present), computes `fg_coords`, `class_pixel_counts`, and `flair_fingerprint` (SHA-256[:24]), uploads `_image_3d.npy`, `_seg_3d.npy`, `_meta_3d.json` to `neuroscan-training` -> publishes `preprocess.result.completed` -> Backend marks `PreprocessStatus = PREPROCESSED_NPY`.
- **`UC-14` Daily `00:00` Scheduler & Admin Manual Training Trigger:**
  - *Actors:* `SCHEDULER` (`00:00` daily) or `HOSPITAL_ADMIN`/`MOH_ADMIN` (`/models`).
  - *Main Flow:* Verifies no `TRAINING` run is active and `count(PREPROCESSED_NPY & TrainedModelVersionId IS NULL) >= 50` (or `force = true` for manual admin trigger with `>= 1` case) -> inserts `model_versions` (`TRAINING`) -> publishes `training.start`.
- **`UC-15` Continual `WiSE-FT` Training + 1:1 Stratified Replay + Golden Val Gate:**
  - *Actors:* `AI_TRAINER`.
  - *Main Flow:* Loads immutable 74 Golden Val cases (`val_data`), deduplicates new hospital `.npy` cases by `flair_fingerprint` (blocking Golden Val leakage and pool duplicates), builds **1:1 Stratified Experience Replay** from the cumulative manifest (`294 -> 344 -> ...`), fine-tunes from anchor $\theta_0^{(t)}$ with Dice+CE (no OPCM), sweeps WiSE-FT $\lambda \in \{0.1, 0.2, 0.3, 0.5, 1.0\}$, runs the **Regression Gate** (max Dice drop `<= 0.005` per region and `Mean Cov95 >= 0.88`) + conformal recalibration. If passed -> uploads production weights & `calibration_cache.json` to `neuroscan-models`, updates manifest in `neuroscan-training`, and publishes `training.result.completed`.
- **`UC-16` Model Audit & Atomic Worker Hot-Reload:**
  - *Actors:* Backend, `AI_WORKER`, `HOSPITAL_ADMIN`/`MOH_ADMIN`.
  - *Main Flow:* Backend handles `training.result.completed`: if `gate_passed = true`, activates the new `ModelVersion`, links `TrainedModelVersionId` on trained submissions, and broadcasts `model.reload`. Every running `AI_WORKER` receives `model.reload` via its dedicated queue, downloads new artifacts from SeaweedFS S3, loads the model outside `ModelManager._lock`, and swaps pointers atomically inside `_lock` without interrupting in-flight inference requests.

---

## 3. Use Case Dependency Graph

```mermaid
flowchart TD
    UC01["UC-01: OIDC VNeID Login (PKCE)"] --> UC02["UC-02: Hospital Activation & Doctor Unlock"]
    UC01 --> UC03["UC-03: Session & Multi-Tenant RBAC"]
    UC02 --> UC03
    UC03 --> UC04["UC-04: C06 Lookup & Create Case"]
    UC04 --> UC05["UC-05: Upload 4 MRI Sequences to SeaweedFS"]
    UC05 --> UC06["UC-06: Async 3D UQ Inference (RabbitMQ + SSE)"]
    UC06 --> UC07["UC-07: 2D/3D MedicalViewer & UQ Charts"]
    UC07 --> UC08["UC-08: CCHN Digital Sign-Off & Finalize"]

    UC06 --> UC09["UC-09: Doctor 2D Canvas / Upload & Submit Seg"]
    UC02 --> UC10["UC-10: Title-Tier & Least-Loaded Reviewer Selection"]
    UC09 --> UC10
    UC10 --> UC11["UC-11: Sequential 2-Stage Peer Review (R1 -> R2)"]
    UC11 -->|"R1 Accept"| UC10
    UC11 -->|"R2 Accept"| UC12["UC-12: View Approved Doctor Seg on Viewer"]
    UC11 -->|"R2 Accept"| UC13["UC-13: .npy Preprocessing & FLAIR Fingerprint"]

    UC13 --> UC14["UC-14: 00:00 Scheduler / Admin Training Trigger"]
    UC14 --> UC15["UC-15: Continual WiSE-FT + 1:1 Replay + Golden Val Gate"]
    UC15 -->|"Gate PASS"| UC16["UC-16: Activate ModelVersion & Atomic Hot-Reload"]
    UC16 -.->|"Updates active model for next cases"| UC06
```

### Dependency Matrix (`include / triggers / feeds`)

| Source Use Case | Relationship | Target Use Case | Constraint / Rule |
| :--- | :--- | :--- | :--- |
| `UC-01` | `triggers / precedes` | `UC-02` | If the signed-in user is a `hospital_admins` member and `hospital.is_active = false`, they are routed to `/hospital-admin` to activate the facility first. |
| `UC-04`, `UC-05`, `UC-09`, `UC-11` | `<<include>>` | `UC-03` | All clinical APIs enforce valid Redis session, matching `hospital_id`, and required role/CCHN. |
| `UC-05` | `triggers` | `UC-06` | `inference.request` is enqueued only after all 4 MRI sequences are persisted in SeaweedFS. |
| `UC-09` | `<<include>>` | `UC-10` | Submitting a segmentation requires selecting an eligible `Reviewer 1`; if none exist, backend returns `422` without persisting. |
| `UC-11 (R1 Accept)` | `<<include>>` | `UC-10` | Accepting at stage 1 selects an eligible `Reviewer 2` (`V.08.01.01` or `V.08.02` fallback) before transitioning to `REVIEWER1_ACCEPTED`. |
| `UC-11 (R2 Accept)` | `triggers` | `UC-13` | Only dual-approved (`ACCEPTED`) submissions are queued to `preprocess.request`. |
| `UC-13` | `feeds` | `UC-14` | Daily `00:00` cron requires `>= 50` untrained `PREPROCESSED_NPY` cases; manual admin trigger can force execution with `>= 1` case. |
| `UC-15` | `triggers` | `UC-16` | Only `gate_passed = true` activates a new `ModelVersion` and broadcasts `model.reload`. Gate failure preserves the current production model (`GATE_REJECTED`). |
