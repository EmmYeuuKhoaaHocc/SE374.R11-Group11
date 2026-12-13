/** Who an officer can search in the Support Console. */
export type SupportTargetType = "SchoolUser" | "Parent";

/** Roles of a View As target. MOE HQ users are never targets. */
export type SupportTargetRole = "SCHOOL" | "PARENT";

export type SupportSessionStatus = "Active" | "Ended" | "Expired" | "Revoked" | "Pending" | "Live" | "Declined";

export type SupportSessionEndedBy = "Officer" | "Logout" | "Expiry" | "FlagOff" | "User";

/** A School user or Parent the officer may view as. NRIC and email are already masked by the server. */
export interface SupportTarget {
  userId: string;
  displayName: string;
  role: SupportTargetRole;
  maskedNric: string | null;
  maskedEmail: string | null;
  schoolName: string | null;
}

export interface SearchSupportTargetsParams {
  type: SupportTargetType;
  search?: string;
}

/** View As ("ViewAs") shows a real user; Persona ("Persona") shows a School role at a school, no real user. */
export type SupportSessionMode = "ViewAs" | "Persona" | "Live";

/** Persona mode is for School user roles only (never Parents). */
export interface SupportPersona {
  role: "SCHOOL";
  schoolId: string;
}

/** A school an officer can open a persona session for. */
export interface SupportPersonaSchool {
  schoolId: string;
  /** Active School users at this school. */
  userCount: number;
}

/** Exactly one of `targetUserId` (View As) and `persona` (Persona mode). */
export interface StartSupportSessionRequest {
  targetUserId?: string;
  persona?: SupportPersona;
  /** 10-500 characters. */
  reason: string;
  /** Required. */
  ticketRef: string;
}

/**
 * The officer's active View As session. The support access token is never returned by any API (S4);
 * the gateway holds it.
 */
export interface SupportSession {
  id: string;
  mode: SupportSessionMode;
  /** Persona mode only. */
  personaSchoolId: string | null;
  /** Empty in Persona mode: there is no real user. */
  targetUserId: string;
  targetDisplayName: string;
  targetRole: SupportTargetRole;
  reason: string;
  ticketRef: string;
  startedAtUtc: string;
  expiresAtUtc: string;
  extendCount: number;
}

export interface SupportSessionHistoryParams {
  officerId?: string;
  targetUserId?: string;
  /** ISO date-time. */
  from?: string;
  /** ISO date-time. */
  to?: string;
  pageNumber: number;
  pageSize: number;
}

export interface SupportSessionHistoryItem {
  id: string;
  mode: SupportSessionMode;
  personaSchoolId: string | null;
  officerUserId: string;
  officerDisplayName: string;
  /** Empty in Persona mode. */
  targetUserId: string;
  targetDisplayName: string;
  targetRole: SupportTargetRole;
  reason: string;
  ticketRef: string;
  startedAtUtc: string;
  extendCount: number;
  endedAtUtc: string | null;
  status: SupportSessionStatus;
  endedBy: SupportSessionEndedBy | null;
}

/** Paging metadata exactly as IAMService and LogService return it. */
export interface SupportPageMetadata {
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface SupportPage<T> {
  items: T[];
  metadata: SupportPageMetadata;
}

export type SupportSessionHistoryPage = SupportPage<SupportSessionHistoryItem>;

export type SupportAccessEventType = "SUPPORT_REQUEST" | "SUPPORT_WRITE_BLOCKED";

export interface SupportAccessLogParams {
  supportSessionId?: string;
  actorUserId?: string;
  impersonatedUserId?: string;
  from?: string;
  to?: string;
  pageNumber: number;
  pageSize: number;
}

/** One request made during a View As session (or one blocked write). */
export interface SupportAccessLogItem {
  id: string;
  eventType: SupportAccessEventType;
  method: string;
  /** Normalized gateway path without prefix and version. */
  route: string;
  path: string;
  actorUserId: string;
  impersonatedUserId: string;
  supportSessionId: string;
  statusCode: number | null;
  traceId: string | null;
  occurredAt: string;
}

export type SupportAccessLogPage = SupportPage<SupportAccessLogItem>;
