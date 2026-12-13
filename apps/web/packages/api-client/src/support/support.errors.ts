import type { AxiosInstance } from "axios";

import { ApiError } from "../api-error";

/**
 * Error codes the gateway returns during View As. Keep in sync with
 * `ApiGateway.Support.SupportConstants.ErrorCodes` and `IAMService.Helper.Constant.SupportConstants.ErrorCodes`
 * (each side asserts the same strings in its tests).
 */
export const SUPPORT_ERROR_CODES = {
  readOnly: "SUPPORT_READ_ONLY",
  sessionEnded: "SUPPORT_SESSION_ENDED",
  auditUnavailable: "SUPPORT_AUDIT_UNAVAILABLE",
  downloadBlocked: "SUPPORT_DOWNLOAD_BLOCKED",
  sessionActive: "SUPPORT_SESSION_ACTIVE",
} as const;

export type SupportErrorCode =
  (typeof SUPPORT_ERROR_CODES)[keyof typeof SUPPORT_ERROR_CODES];

const KNOWN_CODES: readonly string[] = Object.values(SUPPORT_ERROR_CODES);

/** The View As error code carried by an error, if any. */
export function getSupportErrorCode(error: unknown): SupportErrorCode | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.code && KNOWN_CODES.includes(error.code)) {
    return error.code as SupportErrorCode;
  }
  return error.errors.find((e) => KNOWN_CODES.includes(e)) as SupportErrorCode | undefined;
}

export function isSupportError(error: unknown, code: SupportErrorCode): boolean {
  return getSupportErrorCode(error) === code;
}

export interface SupportErrorHandlers {
  /** A write or download was refused because the user is in View As (403 SUPPORT_READ_ONLY / SUPPORT_DOWNLOAD_BLOCKED). */
  onReadOnly?: () => void;
  /** The View As session is over (401 SUPPORT_SESSION_ENDED): the app tells the user and reloads as the officer. */
  onSessionEnded?: () => void;
}

/**
 * Safety net for any button the UI forgot to disable: reports View As refusals to the app (which shows a toast) and
 * lets the original error continue so callers still see the failure. `getHandlers` is read on every error, so the
 * app can register its handlers after the client exists.
 */
export function installSupportErrorInterceptor(client: AxiosInstance, getHandlers: () => SupportErrorHandlers): void {
  client.interceptors.response.use(undefined, (error: unknown) => {
    const code = getSupportErrorCode(error);
    if (code === SUPPORT_ERROR_CODES.readOnly || code === SUPPORT_ERROR_CODES.downloadBlocked) {
      getHandlers().onReadOnly?.();
    } else if (code === SUPPORT_ERROR_CODES.sessionEnded) {
      getHandlers().onSessionEnded?.();
    }
    return Promise.reject(error);
  });
}
