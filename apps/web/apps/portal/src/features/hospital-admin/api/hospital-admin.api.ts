import { apiClient } from "../../../app/api-client";

export interface HospitalPractitioner {
  id: string;
  cccd: string;
  fullName: string;
  maCchn?: string;
  maChucDanh?: string;
  tenChucDanh?: string;
  phamViHoatDong?: string;
  role: string;
  isActive: boolean;
  bytStatus: string;
}

export interface HospitalAdminDashboard {
  hospitalId: string;
  maCskcb: string;
  name: string;
  address: string;
  isActive: boolean;
  totalDoctors: number;
  activeDoctors: number;
  pendingDoctors: number;
  doctors: HospitalPractitioner[];
}

export interface ActivateHospitalResult {
  hospitalId: string;
  maCskcb: string;
  name: string;
  isActive: boolean;
  activatedDoctorsCount: number;
  totalDoctorsCount: number;
}

export async function getMyHospitalAdminDashboard(): Promise<HospitalAdminDashboard> {
  const response = await apiClient.get<HospitalAdminDashboard>("/api/v1/hospitals/my");
  return response.data;
}

export async function activateMyHospital(): Promise<ActivateHospitalResult> {
  const response = await apiClient.post<ActivateHospitalResult>("/api/v1/hospitals/my/activate");
  return response.data;
}
