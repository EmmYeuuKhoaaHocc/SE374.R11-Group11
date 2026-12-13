import type { AxiosInstance } from "axios";

import { assertSuccess, unwrap } from "../response";
import type { ApiResponse } from "../types/api-response";
import type {
  SearchSupportTargetsParams,
  StartSupportSessionRequest,
  SupportAccessLogPage,
  SupportAccessLogParams,
  SupportPersonaSchool,
  SupportSession,
  SupportSessionHistoryPage,
  SupportSessionHistoryParams,
  SupportTarget,
} from "./support.types";

// Paths are relative to the app's gateway base URL (".../api"). IAM is reached through its gateway prefix; the
// gateway treats /support/* and auth/logout as the officer's own requests even while View As is active.
export const SUPPORT_TARGETS_ENDPOINT = "/iam/v1/support/targets";
export const SUPPORT_PERSONA_SCHOOLS_ENDPOINT = "/iam/v1/support/persona-schools";
export const SUPPORT_SESSIONS_ENDPOINT = "/iam/v1/support/sessions";
export const SUPPORT_CURRENT_SESSION_ENDPOINT = "/iam/v1/support/sessions/current";
export const SUPPORT_SESSION_ENDPOINT = "/iam/v1/support/sessions/{id}";
export const SUPPORT_SESSION_EXTEND_ENDPOINT = "/iam/v1/support/sessions/{id}/extend";
export const SUPPORT_ACCESS_LOGS_ENDPOINT = "/logs/v1/admin/support-access-logs";

function endpoint(template: string, id: string) {
  return template.replace("{id}", encodeURIComponent(id));
}

/**
 * View As API, shared by admin-portal and e-service. Each app passes its own Axios client
 * (created with `createApiClient`, `withCredentials: true`).
 *
 * No function returns the support access token: it never reaches the browser (S4).
 */
export function createSupportApi(client: AxiosInstance) {
  return {
    async searchTargets(
      params: SearchSupportTargetsParams,
      signal?: AbortSignal,
    ): Promise<SupportTarget[]> {
      const response = await client.get<ApiResponse<SupportTarget[]>>(SUPPORT_TARGETS_ENDPOINT, {
        params: { type: params.type, search: params.search || undefined },
        signal,
      });
      return unwrap(response.data, response.status);
    },

    /** Schools that have active School users, for the Persona picker. */
    async searchPersonaSchools(search?: string, signal?: AbortSignal): Promise<SupportPersonaSchool[]> {
      const response = await client.get<ApiResponse<SupportPersonaSchool[]>>(
        SUPPORT_PERSONA_SCHOOLS_ENDPOINT,
        { params: { search: search || undefined }, signal },
      );
      return unwrap(response.data, response.status);
    },

    async startSession(request: StartSupportSessionRequest): Promise<SupportSession> {
      const response = await client.post<ApiResponse<SupportSession>>(
        SUPPORT_SESSIONS_ENDPOINT,
        request,
      );
      return unwrap(response.data, response.status);
    },

    /** The officer's active session, or `null` when not in View As (HTTP 204). */
    async getCurrentSession(signal?: AbortSignal): Promise<SupportSession | null> {
      const response = await client.get<ApiResponse<SupportSession> | "">(
        SUPPORT_CURRENT_SESSION_ENDPOINT,
        { signal },
      );
      if (response.status === 204 || !response.data) return null;
      return unwrap(response.data, response.status);
    },

    async extendSession(id: string): Promise<SupportSession> {
      const response = await client.post<ApiResponse<SupportSession>>(
        endpoint(SUPPORT_SESSION_EXTEND_ENDPOINT, id),
      );
      return unwrap(response.data, response.status);
    },

    /** Ends the session. Idempotent: ending an already ended session succeeds. */
    async endSession(id: string): Promise<void> {
      const response = await client.delete<ApiResponse<unknown>>(
        endpoint(SUPPORT_SESSION_ENDPOINT, id),
      );
      if (response.status !== 204) assertSuccess(response.data, response.status);
    },

    async getSessionHistory(
      params: SupportSessionHistoryParams,
      signal?: AbortSignal,
    ): Promise<SupportSessionHistoryPage> {
      const response = await client.get<ApiResponse<SupportSessionHistoryPage>>(
        SUPPORT_SESSIONS_ENDPOINT,
        {
          params: {
            officerId: params.officerId || undefined,
            targetUserId: params.targetUserId || undefined,
            from: params.from || undefined,
            to: params.to || undefined,
            pageNumber: params.pageNumber,
            pageSize: params.pageSize,
          },
          signal,
        },
      );
      return unwrap(response.data, response.status);
    },

    async getSupportAccessLog(
      params: SupportAccessLogParams,
      signal?: AbortSignal,
    ): Promise<SupportAccessLogPage> {
      const response = await client.get<ApiResponse<SupportAccessLogPage>>(
        SUPPORT_ACCESS_LOGS_ENDPOINT,
        {
          params: {
            supportSessionId: params.supportSessionId || undefined,
            actorUserId: params.actorUserId || undefined,
            impersonatedUserId: params.impersonatedUserId || undefined,
            from: params.from || undefined,
            to: params.to || undefined,
            pageNumber: params.pageNumber,
            pageSize: params.pageSize,
          },
          signal,
        },
      );
      return unwrap(response.data, response.status);
    },
  };
}

export type SupportApi = ReturnType<typeof createSupportApi>;
