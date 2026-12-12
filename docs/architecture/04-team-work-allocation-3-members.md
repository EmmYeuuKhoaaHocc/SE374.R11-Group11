# 3-Member Team Work Allocation (Rebalanced Vertical Slices)

> **Why Rebalanced:** `Auth` (`apps/mock-vneid`, `AuthEndpoints`, `features/auth`) is **already implemented and tested** in `BrainRape`. Assigning Member 1 only Auth + Hospital Admin would leave Member 1 underloaded and disconnected from the core clinical and AI workflows.
> This rebalanced **Vertical Slice** plan gives **every member substantial, equal-weight backend + frontend/AI ownership** across the unported/active domain workflows so all 3 engineers deeply understand the end-to-end clinical and MLOps business logic.

---

## 1. Rebalanced Ownership Across the 3 Team Members

### Member 1 — Track 1: Hospital Governance, Patient Case Lifecycle, SeaweedFS & CCHN Finalization
- **Use Cases Owned:** `UC-01` (PKCE maintenance/parity), `UC-02` (Hospital Activation & BYT Practitioner Sync), `UC-03` (RBAC), `UC-04` (C06 Citizen Lookup & Case Creation), `UC-05` (4-MRI Upload & SHA-256), `UC-08` (Diagnostic Conclusion & CCHN Digital Sign-Off).
- **Why this balances workload & business understanding:** Instead of stopping at Auth, Member 1 owns the **entire clinical dossier lifecycle** (from hospital onboarding & BYT title-tier provisioning -> patient C06 verification -> 4-sequence MRI ingestion into SeaweedFS -> final legal CCHN sign-off), plus the baseline `apps/web` Vitest i18n setup fix.
- **Concrete Deliverables in `BrainRape`:**
  1. **Backend (`apps/backend`):** Port `HospitalEndpoints`, `GetMyHospitalAdminDashboard`, `ActivateHospitalCommand`, `HospitalPractitionerSyncHelper`, `User.TitleTier` mapping (`V.08.01.xx`–`V.08.03.07`), plus `Patient`, `BrainTumorCase`, `MriScan`, `CaseEndpoints` (Create Case + C06 lookup, Upload 4 MRIs, BFF file streaming `/files/{fileType}`, `FinalizeCase`), and `SeaweedFsStorageService`.
  2. **Frontend (`apps/web`):** Port `features/hospital-admin` (`HospitalAdminPage`), `DashboardPage`, `CreateCaseDialog`, `UploadScansDialog`, `FinalizeCaseDialog`, and fix `apps/web` Vitest i18n setup so existing Auth + new tests pass cleanly.
  3. **Infra & Data Seeding (`docker-compose.yml`):** Verify `seaweedfs-init` 6 buckets and seed baseline `train_data_v1` (294 cases) + `val_data` (74 Golden Val cases) + `neuroscan-models/v1.0.0/`.

### Member 2 — Track 2: Async AI Inference Pipeline, 2D/3D NiiVue Medical Viewer & Atomic Worker Hot-Reload
- **Use Cases Owned:** `UC-06` (RabbitMQ Inference Pipeline + SSE Progress), `UC-07` (2D/3D NiiVue Viewer & UQ CDF Charts), `UC-12` (`AI Segmentation (UQ)` vs. `Doctor Accepted Seg` comparison mode), `UC-16` (Model Audit UI & Zero-Downtime Worker Hot-Reload).
- **Concrete Deliverables in `BrainRape`:**
  1. **AI Inference Worker (`apps/worker`):** Fix the blocking `from .manager import ModelManager, enable_mc_dropout` import in `apps/worker/src/inference.py`, verify GPU batched MC Dropout (`batch_t=5`) + `torch.quantile`, verify `model.reload` consumer + `s3_client.py` + `colab_runner.ipynb`, and ensure `model_version` is returned in `inference.result.completed`.
  2. **Backend (`apps/backend`):** Port `AiInference`, `CaseEventBroadcaster` (SSE), `RabbitMqInferencePipelineService` (inference publish/consume, TTL Retry + DLQ, and `model.reload` broadcast), plus `ModelEndpoints` (`GET /api/v1/models`, `POST /api/v1/models/trigger-training`).
  3. **Frontend (`apps/web`):** Port `CaseDetailPage` (clean layout without requeue button), `MedicalViewer.tsx` (2D MPR, UQ contours `WT`/`TC`/`ET`, 3D Surgical Mesh presets, and `Doctor Accepted Seg` toggle), `UQVolumeCdfChart.tsx`, and `ModelsAuditPage.tsx`.

### Member 3 — Track 3: Doctor Segmentation Canvas, Dual-Stage Peer Review Engine & Continual Learning (`WiSE-FT`)
- **Use Cases Owned:** `UC-09` (Browser 2D Drawing + `.nii.gz` Upload), `UC-10` (Title-Tier + Least-Loaded + Round-Robin Reviewer Selection), `UC-11` (Sequential `R1 -> R2` Peer Review), `UC-13` (`.npy` Preprocessing + FLAIR Fingerprint), `UC-14` (`00:00` Cron Scheduler), `UC-15` (Continual `WiSE-FT` Training + 1:1 Stratified Replay + Golden Val Regression Gate).
- **Concrete Deliverables in `BrainRape`:**
  1. **Backend (`apps/backend`):** Port `SubmittedCase`, `ModelVersion`, `ReviewerSelectionService` (including `V.08.01.xx` rules, `V.08.02.xx` fallback, Least-Loaded & Round-Robin via `last_assigned_at`), `SubmitDoctorSegmentationCommand`, `ReviewSubmittedCaseCommand`, `SubmissionEndpoints`, `DailyContinualTrainingScheduler` (`00:00` cron), and RabbitMQ handlers for `preprocess.*` and `training.*`.
  2. **Continual Trainer (`apps/trainer`):** Relocate `HospitalCore/src/trainer/` to `BrainRape/apps/trainer/` (removing `.pyc` files), verify Task 1 (`preprocess.request` -> `.npy` + `flair_fingerprint` handling `{0,1,2,3}` and `{0,1,2,4}` labels) and Task 2 (`training.start` -> Golden Val deduplication, 1:1 Stratified Replay, `WiSE-FT` sweep without OPCM, Regression Gate, Conformal Recalibration) on Colab T4 via `trainer/colab_runner.ipynb`.
  3. **Frontend (`apps/web`):** Port `features/submissions`: `DoctorSegmentationModal` (safe `Mouse` navigation mode, preserved drawing across Upload tab switches, `DRAG_MODE.crosshair` brushes `ET`/`TC`/`ED`/`Eraser`, direct X/Y/Z slice sliders/inputs), `ReviewInspectionModal`, `SubmissionsAndReviewsPage` (`/reviews`), and `SubmissionsAndReviewsPage.test.tsx`.

---

## 2. Balanced Workload & Sprint Schedule

| Sprint | Member 1 (Governance, Cases & Storage) | Member 2 (Inference, 2D/3D Viewer & Hot-Reload) | Member 3 (Canvas, Peer Review & Continual Trainer) | Sync Gate |
| :--- | :--- | :--- | :--- | :--- |
| **Sprint 0: Baseline & Contracts** | Fix `apps/web` Vitest i18n setup; verify `docker-compose` + SeaweedFS 6 buckets + seed `train_data_v1` / `val_data`. | **Fix `from .manager`** in `apps/worker/src/inference.py`; align `CaseDetailDto` & RabbitMQ `inference.*` / `model.reload` contracts. | Move `trainer` -> `BrainRape/apps/trainer/`; align EF schema (`submitted_cases`, `model_versions`, `users.title_tier`) & `preprocess.*` / `training.*` schemas. | **Sync Gate 0:** All 3 review OpenAPI + RabbitMQ contracts and boot local Docker stack cleanly. |
| **Sprint 1: Core Clinical Flow** | Port `HospitalEndpoints`, `CaseEndpoints`, `SeaweedFsStorageService`, `HospitalAdminPage`, `DashboardPage`, `UploadScansDialog`. | Port `RabbitMqInferencePipelineService` (inference + SSE), `MedicalViewer` (2D/3D + UQ CDF), `CaseDetailPage`, and verify Worker T4 inference. | Port `SubmittedCase`, `ModelVersion`, `ReviewerSelectionService`, `SubmissionEndpoints`, `ModelEndpoints`, and unified EF migrations. | **Sync Gate 1:** E2E demo: VNeID PKCE Login -> Activate Hospital -> C06 Case -> Upload 4 MRIs -> Colab Worker returns masks via SSE -> Finalize CCHN. |
| **Sprint 2: Peer Review & Continual Learning** | Port `FinalizeCaseDialog` + CCHN enforcement tests; update `HospitalCore.Infrastructure.Tests` mocks for Auth/Hospital/Case. | Connect `model_version` into `AiInference`, add `Doctor Accepted Seg` mode in `MedicalViewer`, port `ModelsAuditPage` & test Worker hot-reload. | Port `DoctorSegmentationModal`, `ReviewInspectionModal`, `/reviews`; verify `apps/trainer` Task 1 (`.npy`) + Task 2 (`WiSE-FT` + Gate) on Colab T4. | **Sync Gate 2:** E2E demo: Draw/Submit mask -> R1 Accept -> R2 Accept -> `.npy` created -> Force Train -> Gate PASS -> Worker hot-reloads to `v1.0.1`. |
| **Sprint 3: Cross-QA & Release** | QA Member 2's Viewer + Worker flow & verify PHI masking (`data-phi`). | QA Member 3's Peer Review 2-stage flow + 2D Canvas brush/slice UX. | QA Member 1's VNeID PKCE + Hospital Activation + C06/MRI Upload flow. | **Release Gate:** Full `dotnet test`, `vitest run`, `vite build`, `mock-vneid test`, and Colab Worker/Trainer E2E smoke test pass on `BrainRape/main`. |

---

## 3. Mechanisms to Guarantee Full-System Business Understanding

1. **Mandatory Cross-Review Matrix (Before Any PR Merge):**
   - **Member 1's PRs** (Governance/Cases/Storage) are reviewed and manually tested by **Member 3**.
   - **Member 2's PRs** (Inference/Viewer/Hot-Reload) are reviewed and manually tested by **Member 1**.
   - **Member 3's PRs** (Peer Review/Canvas/Trainer) are reviewed and manually tested by **Member 2**.
2. **Shared Integration Touchpoints (Pair-Programming Checkpoints):**
   - **`CaseDetailPage` & `MedicalViewer`:** Member 2 owns the core 2D/3D viewer; Member 3 pairs for 1 session to wire `Submit Doctor Seg` and the `Doctor Accepted Seg` tab cleanly.
   - **`RabbitMqInferencePipelineService` & `ModelManager`:** Member 2 and Member 3 share the same `neuroscan.inference` topic exchange, Retry/DLQ topology, and `ModelManager.get_active_artifacts()` snapshot contract.
3. **Executable E2E Handoff Scripts:**
   - Every track concludes with a short reproducible E2E test script (citing exact `mock-vneid` practitioner CCCDs for `V.08.01.01`, `V.08.01.02`, `V.08.01.03`, and `V.08.02.xx`) so all 3 team members can execute and demonstrate the entire platform independently.
