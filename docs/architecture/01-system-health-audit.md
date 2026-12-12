# System Health & Integration Audit (`BrainRape` vs. Reference Repositories)

> **Audit Context:** `BrainRape` is the root monorepo for the NeuroScan platform. The two sibling repositories (`HospitalCore` and `neuroscan-frontend`) currently hold newer feature implementations used as reference sources to be synced into `BrainRape`.
> This report records **verified build, test, and structural inspection results** (no application source files were modified during this audit).

---

## 1. Current Status of Modules Inside `BrainRape`

| Module in `BrainRape` | Verified Build / Test Status | Business Feature Completeness | Identified Gaps & Runtime Issues |
| :--- | :--- | :--- | :--- |
| **`apps/mock-vneid`** | `npm test`: **4/4 Passed** (OIDC keys, PKCE S256, HTML login form, HTTP `/oauth/*`) | Complete (`fb506a9`) | Includes PKCE challenge/verifier validation, `citizens.json`, `medical_practitioners.json`, title codes `ma_chuc_danh` (`V.08.01.xx` .. `V.08.03.07`), and BYT practitioner roster routes. |
| **`apps/backend`** | `dotnet build` & `dotnet test`: **30/30 Passed** (`15 Application` + `15 Infrastructure`) | **Out of sync (Auth only)** | Currently only contains `AuthEndpoints.cs` + `hospitals` & `users` tables (from PR #1 on Nov 17). **Missing:** `HospitalEndpoints`, `CaseEndpoints`, `SubmissionEndpoints`, `ModelEndpoints`, SeaweedFS storage, RabbitMQ inference/training pipelines, `DailyContinualTrainingScheduler`, and tables (`patients`, `brain_tumor_cases`, `mri_scans`, `ai_inferences`, `submitted_cases`, `model_versions`) — all of which currently live in `HospitalCore`. |
| **`apps/web`** | `tsc -b`: **Pass** · `vite build`: **Pass** (924ms) · `vitest run`: **1/6 Passed (5 Failed)** | **Out of sync (Auth only)** | Currently only contains `features/auth` (`LoginPage`, `AuthCallbackPage`, `RoleGuard`). Vitest fails due to missing i18n `import.meta.glob` registration in the test environment and stale assertions. **Missing:** `features/cases` (`DashboardPage`, `CaseDetailPage`, `MedicalViewer`, `UQVolumeCdfChart`), `features/hospital-admin`, and `features/submissions` (`DoctorSegmentationModal`, `SubmissionsAndReviewsPage`, `ReviewInspectionModal`, `ModelsAuditPage`) — all of which currently live in `neuroscan-frontend`. |
| **`apps/worker`** | `py_compile`: **Pass** · Runtime import: **Broken `manager` import** | Has hot-reload (`89f1c84`) | **Blocking runtime bug:** Commit `89f1c84` moved `manager.py` into `apps/worker/src/manager.py` (removing root `apps/worker/manager.py`), but line 14 of `apps/worker/src/inference.py` still reads `from manager import ModelManager, enable_mc_dropout` -> starting `python main.py` will raise `ModuleNotFoundError: No module named 'manager'`. Also note default `MODEL_WEIGHTS_PATH` points to `weights/unet3d_final_fp32.pth`, whereas the WiSE-FT checkpoint sits in `artifacts/unet3d_best_wise_ft.pth`. |
| **`apps/trainer`** *(Continual Learning Worker)* | Not present in `BrainRape/apps/` | **Misplaced in reference repo** | The entire `trainer` service (handling `preprocess.request` and `training.start` without OPCM) currently resides at `HospitalCore/src/trainer/` (commit `f74e92a`). Its `training.py` resolves `Path(__file__).resolve().parents[2] / "worker"`, which is designed specifically for living at `BrainRape/apps/trainer/`. |
| **`docker-compose.yml`** | Configured & aligned | Complete (`89f1c84`) | Declares `postgres`, `redis`, `seaweedfs` (`9333`/`8888`/`8333`), `seaweedfs-init` (creates all 6 buckets: `neuroscan-scans`, `neuroscan-masks`, `train_data_v1`, `val_data`, `neuroscan-training`, `neuroscan-models`), `vneid-mock`, `ai-worker`, and `rabbitmq` (`5672`/`15672`, `max_message_size = 536870912`). |

---

## 2. Verification Summary of Reference Repositories

- **`HospitalCore` (Backend Reference):**
  - `HospitalCore.Api.csproj` builds cleanly (**0 warnings, 0 errors**) with full support for:
    - OIDC PKCE Auth + Hospital Admin onboarding + Title tiers (`V.08.01.01`..`V.08.03.07`)
    - Case management + 4-sequence MRI upload to SeaweedFS + RabbitMQ inference + SSE live progress
    - `SubmittedCase` + `ReviewerSelectionService` (2-stage peer review, Least-Loaded + Round-Robin)
    - `ModelVersion` + `DailyContinualTrainingScheduler` (`00:00` cron when `>= 50` new `.npy` cases) + manual admin trigger + `model.reload` broadcast
    - EF Core migration `20261119165800_AddPeerReviewSubmissionsAndModelVersions` applied cleanly on PostgreSQL dev container.
  - *Note:* `tests/HospitalCore.Infrastructure.Tests` in `HospitalCore` has stale test fakes (`FakeVneidAuthClient`, `FakeHospitalRepository`, etc.) that need updating to match the newer interfaces when porting to `BrainRape/apps/backend`.
- **`neuroscan-frontend` (Frontend Reference):**
  - `npm run typecheck -w portal` (`tsc -b`), `npm run test -w portal` (`vitest run`: **5/5 Passed**), and `npm run build -w portal` (`vite build`) all **Pass**.
  - Includes `CaseDetailPage` (with requeue button removed), `MedicalViewer` (`AI Segmentation (UQ)` vs. `Doctor Accepted Seg` toggle), `DoctorSegmentationModal` (safe `Mouse (Navigate)` mode, preserved drawing across tab switches, `DRAG_MODE.crosshair` fix for `ET`/`TC`/`ED`/`Eraser` brushes, direct X/Y/Z per-axis slice controls), `SubmissionsAndReviewsPage`, `ReviewInspectionModal`, and `ModelsAuditPage`.

---

## 3. Sprint 0 Stabilization Checklist for `BrainRape`

1. **Fix AI Worker Import Bug (`BrainRape/apps/worker`):**
   - Change `from manager import ModelManager, enable_mc_dropout` to `from .manager import ModelManager, enable_mc_dropout` in `apps/worker/src/inference.py` (line 14).
   - Seed baseline `v1.0.0` weights and `calibration_cache.json` into `s3://neuroscan-models/v1.0.0/`.
2. **Relocate `trainer` into `BrainRape/apps/trainer`:**
   - Move `HospitalCore/src/trainer/` to `BrainRape/apps/trainer/` (excluding `__pycache__/*.pyc` files).
3. **Sync `.NET Backend` Features into `BrainRape/apps/backend`:**
   - Port Hospital Admin, Cases, Scans, SeaweedFS storage, RabbitMQ pipeline (with Retry/DLQ), Submissions & `ReviewerSelectionService`, `ModelVersion`, and `DailyContinualTrainingScheduler` from `HospitalCore`, regenerate unified EF migrations, and update `HospitalCore.Infrastructure.Tests` fakes.
4. **Sync `Portal UI` Features into `BrainRape/apps/web`:**
   - Port `cases`, `hospital-admin`, `submissions`, `@niivue/niivue`, and i18n Vitest setup from `neuroscan-frontend` into `BrainRape/apps/web`.
5. **Initialize SeaweedFS Datasets:**
   - Run `docker compose up -d seaweedfs-init` and upload the 294 base training volumes into `train_data_v1` and the 74 immutable Golden Validation volumes into `val_data`.
