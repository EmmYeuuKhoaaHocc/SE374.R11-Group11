import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createCase, type CreateCaseRequest } from "../api/cases.api";
import { caseKeys } from "./useDoctorCases";

export function useCreateCase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCaseRequest) => createCase(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: caseKeys.lists() });
    },
  });
}

