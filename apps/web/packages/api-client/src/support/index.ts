export { createSupportApi } from "./support.api";
export type { SupportApi } from "./support.api";
export {
  SUPPORT_ACCESS_LOGS_ENDPOINT,
  SUPPORT_CURRENT_SESSION_ENDPOINT,
  SUPPORT_PERSONA_SCHOOLS_ENDPOINT,
  SUPPORT_SESSIONS_ENDPOINT,
  SUPPORT_SESSION_ENDPOINT,
  SUPPORT_SESSION_EXTEND_ENDPOINT,
  SUPPORT_TARGETS_ENDPOINT,
} from "./support.api";
export { SUPPORT_ERROR_CODES, getSupportErrorCode, installSupportErrorInterceptor, isSupportError } from "./support.errors";
export type { SupportErrorCode, SupportErrorHandlers } from "./support.errors";
export type * from "./support.types";
export { consumeSessionEndedNotice, reloadAfterSessionEnded } from "./session-ended";
export type { KeyValueStorage } from "./session-ended";
export { SUPPORT_LIVE_ENDPOINT, SUPPORT_LIVE_HUB_PATH, createSupportLiveApi } from "./live.api";
export type {
  LiveRecording,
  LiveSession,
  LiveSessionStatus,
  MyLiveSession,
  RequestLiveSession,
  SupportLiveApi,
} from "./live.api";
