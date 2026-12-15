import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getCaseSubmissions,
  getModelPipelineOverview,
  getMySubmissions,
  getPendingReviews,
  reviewSubmission,
  submitDoctorSegmentation,
  triggerContinualTraining,
} from "../api/submissions.api";
import { caseKeys } from "../../cases/hooks/useDoctorCases";

export const submissionKeys = {
  all: ["submissions"] as const,
  mine: () => [...submissionKeys.all, "mine"] as const,
  pendingReviews: (includeCompleted: boolean) =>
    [...submissionKeys.all, "pending-reviews", { includeCompleted }] as const,
  byCase: (caseId: string) => [...submissionKeys.all, "by-case", caseId] as const,
  models: () => ["ai-models", "overview"] as const,
};

export function useMySubmissions() {
  return useQuery({
    queryKey: submissionKeys.mine(),
    queryFn: getMySubmissions,
  });
}

export function usePendingReviews(includeCompleted = false) {
  return useQuery({
    queryKey: submissionKeys.pendingReviews(includeCompleted),
    queryFn: () => getPendingReviews(includeCompleted),
  });
}

export function useCaseSubmissions(caseId: string) {
  return useQuery({
    queryKey: submissionKeys.byCase(caseId),
    queryFn: () => getCaseSubmissions(caseId),
    enabled: !!caseId,
  });
}

export function useSubmitDoctorSegmentation(caseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, note }: { file: File; note?: string }) =>
      submitDoctorSegmentation(caseId, file, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: submissionKeys.mine() });
      queryClient.invalidateQueries({ queryKey: submissionKeys.byCase(caseId) });
      queryClient.invalidateQueries({ queryKey: caseKeys.detail(caseId) });
    },
  });
}

export function useReviewSubmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      submissionId,
      decision,
      note,
    }: {
      submissionId: string;
      decision: "ACCEPT" | "REJECT";
      note?: string;
    }) => reviewSubmission(submissionId, decision, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: submissionKeys.all });
      queryClient.invalidateQueries({ queryKey: caseKeys.all });
    },
  });
}

export function useModelPipelineOverview() {
  return useQuery({
    queryKey: submissionKeys.models(),
    queryFn: getModelPipelineOverview,
  });
}

export function useTriggerContinualTraining() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (force: boolean) => triggerContinualTraining(force),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: submissionKeys.models() });
    },
  });
}
