import type { AxiosInstance } from "axios";

import { unwrap } from "../response";
import type { ApiResponse } from "../types/api-response";

// Live co-browse with recording (function7 phase 10). Paths are relative to the gateway base URL (".../api").
export const SUPPORT_LIVE_ENDPOINT = "/iam/v1/support/live";
export const SUPPORT_LIVE_HUB_PATH = "/v1/support-live/hub";

export type LiveSessionStatus = "Pending" | "Live" | "Declined" | "Ended" | "Expired";

/** The officer's view of a live session. */
export interface LiveSession {
  id: string;
  status: LiveSessionStatus;
  targetUserId: string;
  targetDisplayName: string;
  reason: string;
  ticketRef: string;
  startedAtUtc: string;
  expiresAtUtc: string;
}

/** What the user sees: who asks, why, and that it is recorded. */
export interface MyLiveSession {
  id: string;
  /** Pending (waiting for Allow) or Live (already allowed, sharing). */
  status: "Pending" | "Live";
  officerDisplayName: string;
  ticketRef: string;
  reason: string;
  expiresAtUtc: string;
  retentionDays: number;
}

export interface RequestLiveSession {
  targetUserId: string;
  /** 10-500 characters. */
  reason: string;
  ticketRef: string;
}

/** The masked rrweb events of a finished session (opaque to this package). */
export interface LiveRecording {
  sessionId: string;
  startedAtUtc: string;
  endedAtUtc: string | null;
  truncated: boolean;
  events: unknown[];
}

export function createSupportLiveApi(client: AxiosInstance) {
  const empty = (status: number, data: unknown) => status === 204 || !data;

  return {
    /** Officer: ask a Parent to share their screen. Nothing is shared until the Parent allows. */
    async request(body: RequestLiveSession): Promise<LiveSession> {
      const response = await client.post<ApiResponse<LiveSession>>(SUPPORT_LIVE_ENDPOINT, body);
      return unwrap(response.data, response.status);
    },

    /** Officer: the request that is waiting or running, or null. */
    async getCurrent(signal?: AbortSignal): Promise<LiveSession | null> {
      const response = await client.get<ApiResponse<LiveSession> | "">(`${SUPPORT_LIVE_ENDPOINT}/current`, { signal });
      return empty(response.status, response.data) ? null : unwrap(response.data as ApiResponse<LiveSession>, response.status);
    },

    /** User: a request waiting for an answer (or a session already allowed), or null. */
    async getMine(signal?: AbortSignal): Promise<MyLiveSession | null> {
      const response = await client.get<ApiResponse<MyLiveSession> | "">(`${SUPPORT_LIVE_ENDPOINT}/mine`, { signal });
      return empty(response.status, response.data) ? null : unwrap(response.data as ApiResponse<MyLiveSession>, response.status);
    },

    /** User: allow or decline. Allowing starts the recorded session. */
    async respond(id: string, allow: boolean): Promise<MyLiveSession | null> {
      const response = await client.post<ApiResponse<MyLiveSession> | "">(
        `${SUPPORT_LIVE_ENDPOINT}/${encodeURIComponent(id)}/respond`,
        { allow },
      );
      return empty(response.status, response.data) ? null : unwrap(response.data as ApiResponse<MyLiveSession>, response.status);
    },

    /** Either side: end the session (the officer can also cancel a pending request). Idempotent. */
    async end(id: string): Promise<void> {
      await client.post(`${SUPPORT_LIVE_ENDPOINT}/${encodeURIComponent(id)}/end`);
    },

    /** Officer: the events of a finished session. The server audits every playback. */
    async getRecording(id: string, signal?: AbortSignal): Promise<LiveRecording> {
      const response = await client.get<ApiResponse<LiveRecording>>(
        `${SUPPORT_LIVE_ENDPOINT}/${encodeURIComponent(id)}/recording`,
        { signal },
      );
      return unwrap(response.data, response.status);
    },
  };
}

export type SupportLiveApi = ReturnType<typeof createSupportLiveApi>;
