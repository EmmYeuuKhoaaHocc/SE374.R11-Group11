import { useQuery } from "@tanstack/react-query";
import { getDoctorCases, type CaseListResponse } from "../api/cases.api";

export const caseKeys = {
  all: ["cases"] as const,
  lists: () => [...caseKeys.all, "list"] as const,
  list: (params: { page: number; pageSize: number }) => [...caseKeys.lists(), params] as const,
  details: () => [...caseKeys.all, "detail"] as const,
  detail: (id: string) => [...caseKeys.details(), id] as const,
};

export function useDoctorCases(page = 1, pageSize = 20) {
  return useQuery<CaseListResponse, Error>({
    queryKey: caseKeys.list({ page, pageSize }),
    queryFn: () => getDoctorCases(page, pageSize),
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
}

