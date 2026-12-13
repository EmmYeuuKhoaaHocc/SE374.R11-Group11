import { useQuery } from "@tanstack/react-query";
import { getCaseDetail, type CaseDetail } from "../api/cases.api";
import { caseKeys } from "./useDoctorCases";

export function useCaseDetail(id: string) {
  return useQuery<CaseDetail, Error>({
    queryKey: caseKeys.detail(id),
    queryFn: () => getCaseDetail(id),
    enabled: Boolean(id),
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchInterval: (query) =>
      query.state.data?.status === "INFERENCE_PENDING" ? 2500 : false,
  });
}

