import { apiClient } from "../../../app/api-client";

export interface CurrentUser {
  userId: string;
  cccd: string;
  fullName: string;
  role: string;
  hospitalId: string;
  maCskcb?: string;
  hospitalName?: string;
  hospitalIsActive: boolean;
  maCchn?: string;
  maChucDanh?: string;
  tenChucDanh?: string;
  phamViHoatDong?: string;
}

export interface ExchangeSessionResponse {
  sessionId: string;
  userId: string;
  fullName: string;
  role: string;
  maCskcb: string;
  hospitalName: string;
  hospitalIsActive: boolean;
  maCchn?: string;
  maChucDanh?: string;
  tenChucDanh?: string;
  phamViHoatDong?: string;
}

export async function getCurrentUser(): Promise<CurrentUser> {
  const response = await apiClient.get<CurrentUser>("/api/me");
  return response.data;
}

export async function exchangeSession(code: string, state?: string): Promise<ExchangeSessionResponse> {
  const response = await apiClient.post<ExchangeSessionResponse>("/api/v1/auth/exchange-session", {
    code,
    state,
  });
  return response.data;
}

export async function logout(): Promise<void> {
  await apiClient.post("/auth/logout");
}

export function getVneidLoginUrl(): string {
  return "/auth/login";
}
