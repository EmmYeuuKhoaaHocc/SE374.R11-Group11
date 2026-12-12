# System Sequence Diagrams

> These diagrams reflect the exact protocols (`OIDC/PKCE`, `REST BFF`, `SSE`, `SeaweedFS Filer/S3`, `RabbitMQ Topic + TTL Retry/DLQ`) implemented across the NeuroScan platform.

---

## SD-1: OIDC VNeID Login (PKCE S256) & Hospital Activation (`UC-01`, `UC-02`)

```mermaid
sequenceDiagram
    autonumber
    actor User as Doctor / Hospital Admin
    participant Web as Web Portal (React)
    participant API as Backend API (.NET)
    participant Redis as Redis Session Vault
    participant VNeID as Mock VNeID + BYT
    participant DB as PostgreSQL

    User->>Web: Click "Sign in with VNeID"
    Web->>API: GET /api/auth/login
    API->>API: Generate state, bindingToken, code_verifier & code_challenge (S256)
    API->>Redis: Store code_verifier & state (TTL 10m)
    API-->>User: 302 Redirect to Mock VNeID (/oauth/authorize + code_challenge)
    User->>VNeID: Select practitioner identity & confirm
    VNeID-->>Web: 302 Redirect /auth/callback?code=...&state=...
    Web->>API: POST /api/auth/exchange-session (code, state + HttpOnly cookie)
    API->>Redis: Consume code_verifier by state
    API->>VNeID: POST /oauth/token (code, code_verifier, client_secret)
    VNeID-->>API: id_token JWT (cccd, ma_cchn, ma_cskcb, ma_chuc_danh)
    API->>DB: Query Hospital, User, and hospital_admins
    alt Hospital Admin & Hospital not yet active
        API->>DB: Provision Hospital (is_active=false) & Admin User (is_active=true)
        API->>Redis: Save Session
        API-->>Web: Return session (hospitalIsActive=false) -> route to /hospital-admin
        User->>Web: Review BYT practitioner roster & click "Activate Hospital"
        Web->>API: POST /api/v1/hospitals/{id}/activate
        API->>VNeID: GET /api/byt/practitioners/{maCskcb}
        VNeID-->>API: Practitioners with ma_chuc_danh & status
        API->>DB: Set hospital.is_active=true, sync Users + title_tier, set is_active=true
        API-->>Web: 200 OK (All eligible facility doctors unlocked)
    else Regular Doctor while Hospital is inactive
        API-->>Web: 403 PermissionDeniedException ("Wait for Hospital Admin activation")
    else Hospital & Doctor are active
        API->>Redis: Save Session
        API-->>Web: 200 OK -> enter Clinical Dashboard /
    end
```

---

## SD-2: Case Creation, 4-MRI Upload & Async AI UQ Inference (`UC-04`..`UC-08`)

```mermaid
sequenceDiagram
    autonumber
    actor Doc as Clinical Physician
    participant Web as Web Portal + NiiVue
    participant API as Backend API (.NET)
    participant C06 as Mock C06 / BYT
    participant S3 as SeaweedFS (Filer / S3)
    participant RMQ as RabbitMQ (neuroscan.inference)
    participant Worker as AI Worker (GPU T4)
    participant DB as PostgreSQL

    Doc->>Web: Enter 12-digit patient CCCD & Create Case
    Web->>API: POST /api/v1/cases
    API->>C06: Query citizen demographics by CCCD
    C06-->>API: Full name, DOB, gender, BHYT code
    API->>DB: Upsert Patient + Create BrainTumorCase (DRAFT)
    API-->>Web: 201 Created (caseId)

    Doc->>Web: Upload 4 NIfTI sequences (FLAIR, T1, T1ce, T2)
    Web->>API: POST /api/v1/cases/{id}/scans (multipart)
    API->>S3: PUT 4 MRI files into buckets/neuroscan-scans/...
    API->>DB: Save MriScan (SHA-256), set Case -> INFERENCE_PENDING
    API-->>Web: 200 OK
    Web->>API: GET /api/v1/cases/{id}/events (SSE Subscribe)
    API->>RMQ: Publish "inference.request" (4 gzipped base64 MRIs + num_passes=20)

    RMQ->>Worker: Consume from neuroscan.inference.requests
    Worker->>Worker: Snapshot (model, calibration, version) from ModelManager
    loop T=20 MC Dropout Passes (batch=5) & GPU Quantiles
        Worker->>RMQ: Publish "inference.result.progress"
        RMQ->>API: Consume progress -> Push SSE "inference_processing"
        API-->>Web: Live SSE progress update
    end
    Worker->>RMQ: Publish "inference.result.completed" (P05/P50/P95 masks + UQ metrics + model_version)
    RMQ->>API: Consume result (transient failure -> .retry 5s -> max 3 -> .dlq)
    API->>S3: Save p05.nii.gz, p50.nii.gz, p95.nii.gz into neuroscan-masks
    API->>DB: Save AiInference & set Case -> REVIEWED
    API-->>Web: SSE "completed" -> Invalidate query & render NiiVue 2D/3D

    Doc->>Web: Inspect 2D MPR + 3D Mesh + UQ CDF, enter conclusion & sign CCHN
    Web->>API: POST /api/v1/cases/{id}/finalize
    API->>DB: Save DoctorSignatureCchn, SignedAt, Status=FINALIZED
```

---

## SD-3: Doctor Segmentation Submission & 2-Stage Peer Review (`UC-09`..`UC-12`)

```mermaid
sequenceDiagram
    autonumber
    actor Sub as Submitter Physician
    actor R1 as Reviewer 1 (Tier II / I)
    actor R2 as Reviewer 2 (Tier I)
    participant Web as Web Portal (Canvas + /reviews)
    participant API as Backend API (.NET)
    participant Sel as ReviewerSelectionService
    participant S3 as SeaweedFS
    participant DB as PostgreSQL
    participant RMQ as RabbitMQ

    Sub->>Web: Open "Submit Doctor Seg" on a REVIEWED/FINALIZED case
    Web->>Web: Load MRI + AI P50 seed in NiiVue (or switch to Upload .nii/.nii.gz)
    Sub->>Web: Navigate with Mouse tool & X/Y/Z sliders, paint ET/TC/ED/Eraser -> Submit
    Web->>API: POST /api/v1/cases/{caseId}/submissions (multipart segFile + note)
    API->>Sel: SelectReviewer1Async(hospitalId, submitterId, titleTier)
    Sel->>DB: Filter same hospital, active, CCHN, tier rule -> Least-Loaded -> Round-Robin
    Sel-->>API: Assigned Reviewer 1
    API->>S3: Store file at buckets/neuroscan-masks/cases/{caseId}/submissions/{subId}.nii.gz
    API->>DB: Save SubmittedCase (IS_PENDING, R1=PENDING) + update R1.last_assigned_at
    API-->>Web: 201 Created

    R1->>Web: Open /reviews & click "Reload Queue" -> Inspect overlay in NiiVue
    alt Reviewer 1 Rejects
        R1->>Web: Enter mandatory rejection note & click Reject
        Web->>API: POST /api/v1/submissions/{id}/review (REJECT, note)
        API->>DB: Set Status=REJECTED (workflow ends)
    else Reviewer 1 Accepts
        R1->>Web: Click Accept
        Web->>API: POST /api/v1/submissions/{id}/review (ACCEPT)
        API->>Sel: SelectReviewer2Async(hospitalId, submitterId, r1Id)
        Sel-->>API: Assigned Reviewer 2 (V.08.01.01 or V.08.02 fallback)
        API->>DB: Set Status=REVIEWER1_ACCEPTED, R2=PENDING, update R2.last_assigned_at
    end

    R2->>Web: Open /reviews -> Inspect overlay in NiiVue -> Click Accept
    Web->>API: POST /api/v1/submissions/{id}/review (ACCEPT)
    API->>DB: Set Status=ACCEPTED, PreprocessStatus=QUEUED
    API->>RMQ: Publish "preprocess.request" (S3 keys for 4 MRIs + approved seg)
    Note over Web,API: CaseDetailPage MedicalViewer now shows "Doctor Accepted Seg" tab
```

---

## SD-4 & SD-5: `.npy` Preprocessing, Daily `00:00` Continual Training & Atomic Hot-Reload (`UC-13`..`UC-16`)

```mermaid
sequenceDiagram
    autonumber
    participant API as Backend + 00:00 Scheduler
    participant RMQ as RabbitMQ (neuroscan.inference)
    participant Trainer as AI Trainer (apps/trainer)
    participant S3 as SeaweedFS S3 (port 8333)
    participant DB as PostgreSQL
    participant Worker as AI Worker(s) (ModelManager)

    Note over RMQ,Trainer: PHASE 1: .NPY PREPROCESSING (UC-13)
    RMQ->>Trainer: Consume "preprocess.request"
    Trainer->>S3: Download 4 MRIs + approved doctor seg (.nii.gz)
    Trainer->>Trainer: p95_normalize, normalize labels {0..3}, compute fg_coords & flair_fingerprint
    Trainer->>S3: Upload _image_3d.npy, _seg_3d.npy, _meta_3d.json to neuroscan-training
    Trainer->>RMQ: Publish "preprocess.result.completed"
    RMQ->>API: Consume -> Update SubmittedCase (PREPROCESSED_NPY, flair_fingerprint)

    Note over API,Trainer: PHASE 2: CONTINUAL WiSE-FT TRAINING AT 00:00 OR ADMIN TRIGGER (UC-14, UC-15)
    API->>DB: Check count(ACCEPTED & PREPROCESSED_NPY & Untrained) >= 50
    API->>DB: Insert ModelVersion (v1.0.x, TRAINING)
    API->>RMQ: Publish "training.start" (base_version, base_weights_s3_key, new .npy cases)
    RMQ->>Trainer: Consume "training.start"
    Trainer->>S3: Load immutable 74 Golden Val (val_data), manifest & anchor theta_0
    Trainer->>Trainer: Deduplicate by flair_fingerprint (prevent Golden Val leakage & duplicates)
    Trainer->>S3: Sample 1:1 Stratified Experience Replay from train_data_v1 / neuroscan-training
    Trainer->>Trainer: Fine-tune Dice+CE (15 epochs, No OPCM) -> Sweep WiSE-FT lambda in {0.1..1.0}
    Trainer->>Trainer: Evaluate Golden Val Dice & K-Fold Conformal Calibration (Regression Gate)
    alt Regression Gate PASS (No region Dice drop > 0.005 & Mean_Cov95 >= 0.88)
        Trainer->>S3: Upload new .pth + calibration_cache.json to neuroscan-models/v1.0.x/
        Trainer->>S3: Upload updated training_pool_manifest.json (294 -> 344 -> ...)
        Trainer->>RMQ: Publish "training.result.completed" (gate_passed=true, metrics, used_ids)
    else Regression Gate FAIL
        Trainer->>RMQ: Publish "training.result.completed" (gate_passed=false, gate_reason)
    end

    Note over API,Worker: PHASE 3: ZERO-DOWNTIME ATOMIC HOT-RELOAD (UC-16)
    RMQ->>API: Consume "training.result.completed"
    alt gate_passed == true
        API->>DB: Activate new ModelVersion (deactivate old) & set TrainedModelVersionId
        API->>RMQ: Publish "model.reload" (version, weights_s3_key, calibration_s3_key)
        RMQ->>Worker: All Workers receive via per-worker queue neuroscan.worker.reload.*
        Worker->>S3: Download new .pth & calibration_cache.json to weights/hot_reload/{version}/
        Worker->>Worker: Load model on CPU->GPU outside _lock -> Atomic pointer swap inside _lock
        Note right of Worker: In-flight cases finish cleanly on old snapshot; new cases use v1.0.x immediately
    else gate_passed == false
        API->>DB: Record Status=GATE_REJECTED (keep existing production model active)
    end
```
