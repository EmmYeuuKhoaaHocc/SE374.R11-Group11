import { apiClient } from "../../../app/api-client";

export interface SubmittedCaseItem {
  id: string;
  caseId: string;
  caseNumber: string;
  patientName: string;
  submitterId: string;
  submitterName: string;
  submitterTitleCode?: string | null;
  submitterNote?: string | null;
  segFilePath: string;
  status: "IS_PENDING" | "REVIEWER1_ACCEPTED" | "ACCEPTED" | "REJECTED" | string;
  reviewer1Id?: string | null;
  reviewer1Name?: string | null;
  reviewer1TitleCode?: string | null;
  reviewer1Status: string;
  reviewer1Note?: string | null;
  reviewer1ReviewedAt?: string | null;
  reviewer2Id?: string | null;
  reviewer2Name?: string | null;
  reviewer2TitleCode?: string | null;
  reviewer2Status: string;
  reviewer2Note?: string | null;
  reviewer2ReviewedAt?: string | null;
  preprocessStatus: "NONE" | "QUEUED" | "PREPROCESSED_NPY" | "FAILED" | string;
  preprocessError?: string | null;
  flairFingerprint?: string | null;
  trainedModelVersionId?: string | null;
  assignedStageForViewer?: "REVIEWER_1" | "REVIEWER_2" | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubmitSegmentationResult {
  submissionId: string;
  caseId: string;
  status: string;
  reviewer1Id: string;
  reviewer1Name: string;
  reviewer1TitleCode?: string | null;
  createdAt: string;
}

export interface ModelVersionItem {
  id: string;
  version: string;
  baseVersion?: string | null;
  weightsS3Key: string;
  calibrationS3Key: string;
  manifestS3Key?: string | null;
  status: "TRAINING" | "ACTIVE" | "GATE_REJECTED" | "FAILED" | string;
  isActive: boolean;
  diceWt?: number | null;
  diceTc?: number | null;
  diceEt?: number | null;
  diceMean?: number | null;
  coverageWt?: number | null;
  coverageTc?: number | null;
  coverageEt?: number | null;
  wiseFtLambda?: number | null;
  newCasesCount: number;
  replayCasesCount: number;
  notes?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  activatedAt?: string | null;
}

export interface ModelPipelineOverview {
  activeVersion?: string | null;
  readyForTrainingCount: number;
  minimumBatchThreshold: number;
  trainingInProgress: boolean;
  versions: ModelVersionItem[];
}

export async function submitDoctorSegmentation(
  caseId: string,
  file: File,
  note?: string,
): Promise<SubmitSegmentationResult> {
  const form = new FormData();
  form.append("segFile", file);
  if (note && note.trim()) {
    form.append("note", note.trim());
  }
  const res = await apiClient.post<SubmitSegmentationResult>(
    `/api/v1/cases/${caseId}/submissions`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return res.data;
}

export async function getCaseSubmissions(caseId: string): Promise<SubmittedCaseItem[]> {
  const res = await apiClient.get<{ items: SubmittedCaseItem[] }>(`/api/v1/cases/${caseId}/submissions`);
  return res.data.items ?? [];
}

export async function getMySubmissions(): Promise<SubmittedCaseItem[]> {
  const res = await apiClient.get<{ items: SubmittedCaseItem[] }>("/api/v1/submissions/mine");
  return res.data.items ?? [];
}

export async function getPendingReviews(includeCompleted = false): Promise<SubmittedCaseItem[]> {
  const res = await apiClient.get<{ items: SubmittedCaseItem[] }>("/api/v1/submissions/pending-reviews", {
    params: { includeCompleted },
  });
  return res.data.items ?? [];
}

export async function reviewSubmission(
  submissionId: string,
  decision: "ACCEPT" | "REJECT",
  note?: string,
) {
  const res = await apiClient.post(`/api/v1/submissions/${submissionId}/review`, {
    decision,
    note: note?.trim() || undefined,
  });
  return res.data;
}

export function getSubmissionFileUrl(submissionId: string): string {
  const baseUrl = apiClient.defaults.baseURL || "";
  return `${baseUrl}/api/v1/submissions/${submissionId}/file`;
}

export async function getModelPipelineOverview(): Promise<ModelPipelineOverview> {
  const res = await apiClient.get<ModelPipelineOverview>("/api/v1/models");
  return res.data;
}

export async function triggerContinualTraining(force = false) {
  const res = await apiClient.post("/api/v1/models/trigger-training", { force });
  return res.data;
}
