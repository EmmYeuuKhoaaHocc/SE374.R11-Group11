import { apiClient } from "../../../app/api-client";

export interface CaseSummary {
  id: string;
  caseNumber: string;
  status: string;
  patientName?: string;
  patientCccd?: string;
  createdAt: string;
}

export interface CaseListResponse {
  items: CaseSummary[];
  page: number;
  pageSize: number;
}

export interface PatientDetail {
  id: string;
  cccd: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  bhytCode?: string;
}

export interface UQVolumeMetric {
  median: number;
  ci_95: [number, number];
  percentiles: number[];
  volumes_cm3: number[];
}

export interface UQMetrics {
  volumes_cm3?: {
    WT?: UQVolumeMetric;
    TC?: UQVolumeMetric;
    ET?: UQVolumeMetric;
  };
  calibration_factors?: {
    a_wt?: number;
    a_tc?: number;
    a_et?: number;
  };
}

export interface InferenceDetail {
  id: string;
  taskId: string;
  status: string;
  p05MaskPath: string;
  p50MaskPath: string;
  p95MaskPath: string;
  metricsJson: string;
  executionDurationMs: number;
  createdAt: string;
}

export interface ScanDetail {
  id: string;
  flairPath: string;
  t1Path: string;
  t1cePath: string;
  t2Path: string;
  checksum: string;
  inference?: InferenceDetail;
}

export interface AcceptedSubmissionSummary {
  id: string;
  submitterName: string;
  submitterTitleCode?: string | null;
  reviewer1Name?: string | null;
  reviewer2Name?: string | null;
  preprocessStatus: string;
  createdAt: string;
  approvedAt?: string | null;
}

export interface CaseDetail {
  id: string;
  caseNumber: string;
  status: string;
  clinicalNotes?: string;
  diagnosticConclusion?: string;
  doctorSignatureCchn?: string;
  signedAt?: string;
  patient?: PatientDetail;
  scan?: ScanDetail;
  acceptedSubmission?: AcceptedSubmissionSummary | null;
  createdAt: string;
}

export interface CreateCaseRequest {
  patientCccd: string;
  clinicalNotes?: string;
  caseNumber?: string;
}

export interface CreateCaseResponse {
  caseId: string;
  caseNumber: string;
  patientName: string;
  patientCccd: string;
}

export interface ScanUploadResult {
  scanId: string;
  status: string;
  checksumSha256: string;
  flairPath: string;
  t1Path: string;
  t1cePath: string;
  t2Path: string;
}

export async function getDoctorCases(page = 1, pageSize = 20): Promise<CaseListResponse> {
  const response = await apiClient.get<CaseListResponse>("/api/v1/cases", {
    params: { page, pageSize },
  });
  return response.data;
}

export async function getCaseDetail(id: string): Promise<CaseDetail> {
  const response = await apiClient.get<CaseDetail>(`/api/v1/cases/${id}`);
  return response.data;
}

export async function createCase(payload: CreateCaseRequest): Promise<CreateCaseResponse> {
  const response = await apiClient.post<CreateCaseResponse>("/api/v1/cases", payload);
  return response.data;
}

export async function uploadScans(
  caseId: string,
  files: { flair: File; t1: File; t1ce: File; t2: File }
): Promise<ScanUploadResult> {
  const formData = new FormData();
  formData.append("flair", files.flair, files.flair.name);
  formData.append("t1", files.t1, files.t1.name);
  formData.append("t1ce", files.t1ce, files.t1ce.name);
  formData.append("t2", files.t2, files.t2.name);

  const response = await apiClient.post<ScanUploadResult>(`/api/v1/cases/${caseId}/scans`, formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return response.data;
}

export async function triggerCaseInference(caseId: string): Promise<{ caseId: string; status: string }> {
  const response = await apiClient.post<{ caseId: string; status: string }>(`/api/v1/cases/${caseId}/inference`);
  return response.data;
}

export async function finalizeCase(
  caseId: string,
  diagnosticConclusion: string
): Promise<{ success: boolean }> {
  const response = await apiClient.post<{ success: boolean }>(`/api/v1/cases/${caseId}/finalize`, {
    diagnosticConclusion,
  });
  return response.data;
}

export function getCaseFileUrl(
  caseId: string,
  fileType: "flair" | "t1" | "t1ce" | "t2" | "p05" | "p50" | "p95"
): string {
  return `/api/v1/cases/${caseId}/files/${fileType}.nii.gz`;
}

export interface CaseLiveEvent {
  type: string;
  data: any;
}

export function subscribeCaseEvents(
  caseId: string,
  onEvent: (evt: CaseLiveEvent) => void
): () => void {
  const eventSource = new EventSource(`/api/v1/cases/${caseId}/events`);

  const eventTypes = [
    "ping",
    "inference_queued",
    "inference_started",
    "inference_processing",
    "saving_masks",
    "completed",
  ];

  eventTypes.forEach((type) => {
    eventSource.addEventListener(type, (event: MessageEvent) => {
      try {
        const data = event.data ? JSON.parse(event.data) : null;
        onEvent({ type, data });
      } catch {
        onEvent({ type, data: event.data });
      }

      if (type === "completed") {
        eventSource.close();
      }
    });
  });

  eventSource.addEventListener("error", (event: Event) => {
    const msgEvent = event as MessageEvent;
    if (msgEvent.data && typeof msgEvent.data === "string" && msgEvent.data.trim().length > 0) {
      try {
        const data = JSON.parse(msgEvent.data);
        onEvent({ type: "error", data });
      } catch {
        onEvent({ type: "error", data: { message: msgEvent.data } });
      }
      eventSource.close();
    } else {
      if (eventSource.readyState === EventSource.CLOSED) {
        eventSource.close();
      }
    }
  });

  return () => {
    eventSource.close();
  };
}
