import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authKeys } from "../../auth/hooks/useCurrentUser";
import {
  activateMyHospital,
  getMyHospitalAdminDashboard,
  type ActivateHospitalResult,
  type HospitalAdminDashboard,
} from "../api/hospital-admin.api";

export const hospitalAdminKeys = {
  all: ["hospital-admin"] as const,
  myDashboard: () => [...hospitalAdminKeys.all, "my-dashboard"] as const,
};

export function useMyHospitalDashboard() {
  return useQuery<HospitalAdminDashboard, Error>({
    queryKey: hospitalAdminKeys.myDashboard(),
    queryFn: getMyHospitalAdminDashboard,
  });
}

export function useActivateHospital() {
  const queryClient = useQueryClient();

  return useMutation<ActivateHospitalResult, Error, void>({
    mutationFn: activateMyHospital,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: hospitalAdminKeys.all }),
        queryClient.invalidateQueries({ queryKey: authKeys.all }),
      ]);
    },
  });
}
