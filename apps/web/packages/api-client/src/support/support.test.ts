import MockAdapter from "axios-mock-adapter";
import type { AxiosInstance } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ApiError,
  SUPPORT_ERROR_CODES,
  createApiClient,
  createSupportApi,
  getSupportErrorCode,
  installSupportErrorInterceptor,
  isSupportError,
  type ApiResponse,
  type SupportSession,
} from "../index";

function envelope<T>(data: T | null, statusCode = 200): ApiResponse<T> {
  return {
    isSuccess: true,
    statusCode,
    message: "ok",
    data,
    errors: [],
    timestamp: "2026-10-25T00:00:00.000Z",
  };
}

const session: SupportSession = {
  id: "sess-1",
  mode: "ViewAs",
  personaSchoolId: null,
  targetUserId: "user-1",
  targetDisplayName: "Alex Nguyen",
  targetRole: "SCHOOL",
  reason: "Investigating ticket INC-1234",
  ticketRef: "INC-1234",
  startedAtUtc: "2026-10-25T03:00:00Z",
  expiresAtUtc: "2026-10-25T03:30:00Z",
  extendCount: 0,
};

describe("support api", () => {
  let client: AxiosInstance;
  let mock: MockAdapter;

  beforeEach(() => {
    client = createApiClient({ baseURL: "https://api.example.test" });
    mock = new MockAdapter(client);
  });

  afterEach(() => mock.restore());

  // The same literals are asserted in ApiGateway and IAMService (SupportFoundationTests). Change all three together.
  it("uses the error codes the backend asserts", () => {
    expect(SUPPORT_ERROR_CODES).toEqual({
      readOnly: "SUPPORT_READ_ONLY",
      sessionEnded: "SUPPORT_SESSION_ENDED",
      auditUnavailable: "SUPPORT_AUDIT_UNAVAILABLE",
      downloadBlocked: "SUPPORT_DOWNLOAD_BLOCKED",
      sessionActive: "SUPPORT_SESSION_ACTIVE",
    });
  });

  it("searches targets by type and search text", async () => {
    mock.onGet("/iam/v1/support/targets").reply((config) => {
      expect(config.params).toEqual({ type: "SchoolUser", search: "alex" });
      return [200, envelope([{ userId: "user-1", displayName: "Alex", role: "SCHOOL" }])];
    });

    const targets = await createSupportApi(client).searchTargets({ type: "SchoolUser", search: "alex" });

    expect(targets).toHaveLength(1);
    expect(targets[0]?.userId).toBe("user-1");
  });

  it("starts a session with reason and ticket", async () => {
    mock.onPost("/iam/v1/support/sessions").reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual({
        targetUserId: "user-1",
        reason: "Investigating ticket INC-1234",
        ticketRef: "INC-1234",
      });
      return [200, envelope(session)];
    });

    const started = await createSupportApi(client).startSession({
      targetUserId: "user-1",
      reason: "Investigating ticket INC-1234",
      ticketRef: "INC-1234",
    });

    expect(started.id).toBe("sess-1");
    expect(JSON.stringify(started)).not.toMatch(/token/i);
  });

  it("starts a persona session with a role and a school and sends no user id", async () => {
    mock.onPost("/iam/v1/support/sessions").reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual({
        persona: { role: "SCHOOL", schoolId: "school-9" },
        reason: "Investigating ticket INC-1234",
        ticketRef: "INC-1234",
      });
      return [200, envelope({ ...session, mode: "Persona", personaSchoolId: "school-9", targetUserId: "" })];
    });

    const started = await createSupportApi(client).startSession({
      persona: { role: "SCHOOL", schoolId: "school-9" },
      reason: "Investigating ticket INC-1234",
      ticketRef: "INC-1234",
    });

    expect(started.mode).toBe("Persona");
    expect(started.personaSchoolId).toBe("school-9");
    expect(JSON.stringify(started)).not.toMatch(/token/i);
  });

  it("lists persona schools through the support path", async () => {
    mock.onGet("/iam/v1/support/persona-schools", { params: { search: "sch" } }).reply(200, envelope([{ schoolId: "school-9", userCount: 3 }]));

    expect(await createSupportApi(client).searchPersonaSchools("sch")).toEqual([{ schoolId: "school-9", userCount: 3 }]);
  });

  it("returns null for the current session on 204 and the session otherwise", async () => {
    mock.onGet("/iam/v1/support/sessions/current").replyOnce(204);
    const api = createSupportApi(client);
    expect(await api.getCurrentSession()).toBeNull();

    mock.onGet("/iam/v1/support/sessions/current").replyOnce(200, envelope(session));
    expect((await api.getCurrentSession())?.id).toBe("sess-1");
  });

  it("extends and ends a session by encoded id", async () => {
    mock.onPost("/iam/v1/support/sessions/a%2Fb/extend").reply(200, envelope({ ...session, extendCount: 1 }));
    mock.onDelete("/iam/v1/support/sessions/a%2Fb").reply(204);
    const api = createSupportApi(client);

    expect((await api.extendSession("a/b")).extendCount).toBe(1);
    await expect(api.endSession("a/b")).resolves.toBeUndefined();
  });

  it("pages the session history and the access log, dropping empty filters", async () => {
    const page = { items: [], metadata: { pageNumber: 1, pageSize: 20, totalRecords: 0, totalPages: 0, hasPreviousPage: false, hasNextPage: false } };
    mock.onGet("/iam/v1/support/sessions").reply((config) => {
      expect(config.params).toEqual({ officerId: "o1", pageNumber: 1, pageSize: 20 });
      return [200, envelope(page)];
    });
    mock.onGet("/logs/v1/admin/support-access-logs").reply((config) => {
      expect(config.params).toEqual({ supportSessionId: "sess-1", pageNumber: 2, pageSize: 50 });
      return [200, envelope(page)];
    });
    const api = createSupportApi(client);

    await api.getSessionHistory({ officerId: "o1", targetUserId: "", pageNumber: 1, pageSize: 20 });
    await api.getSupportAccessLog({ supportSessionId: "sess-1", pageNumber: 2, pageSize: 50 });
  });

  it("recognises View As error codes from the response body", async () => {
    mock.onPost("/iam/v1/support/sessions").reply(409, { message: "Active", code: "SUPPORT_SESSION_ACTIVE" });

    const error = await createSupportApi(client)
      .startSession({ targetUserId: "u", reason: "reason long enough", ticketRef: "T-1" })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(getSupportErrorCode(error)).toBe("SUPPORT_SESSION_ACTIVE");
    expect(isSupportError(error, SUPPORT_ERROR_CODES.sessionActive)).toBe(true);
    expect(isSupportError(error, SUPPORT_ERROR_CODES.readOnly)).toBe(false);
    expect(getSupportErrorCode(new Error("x"))).toBeUndefined();
  });

  it("reports read-only and download refusals to the app and still rejects", async () => {
    const onReadOnly = vi.fn();
    installSupportErrorInterceptor(client, () => ({ onReadOnly }));
    mock.onPost("/x").replyOnce(403, { message: "Read-only", code: "SUPPORT_READ_ONLY" });
    mock.onGet("/file").replyOnce(403, { message: "Blocked", code: "SUPPORT_DOWNLOAD_BLOCKED" });
    mock.onGet("/other").replyOnce(403, { message: "Forbidden" });
    mock.onGet("/ended").replyOnce(401, { message: "Ended", code: "SUPPORT_SESSION_ENDED" });

    await expect(client.post("/x")).rejects.toBeInstanceOf(ApiError);
    await expect(client.get("/file")).rejects.toBeInstanceOf(ApiError);
    expect(onReadOnly).toHaveBeenCalledTimes(2);

    await expect(client.get("/other")).rejects.toBeInstanceOf(ApiError);
    await expect(client.get("/ended")).rejects.toBeInstanceOf(ApiError);
    expect(onReadOnly).toHaveBeenCalledTimes(2);
  });

  it("reports an ended session once per failing request and still rejects", async () => {
    const onSessionEnded = vi.fn();
    const onReadOnly = vi.fn();
    installSupportErrorInterceptor(client, () => ({ onSessionEnded, onReadOnly }));
    mock.onGet("/ended").reply(401, { message: "Ended", code: "SUPPORT_SESSION_ENDED" });
    mock.onGet("/plain").reply(401, { message: "Unauthorized" });

    await expect(client.get("/ended")).rejects.toBeInstanceOf(ApiError);
    expect(onSessionEnded).toHaveBeenCalledTimes(1);
    expect(onReadOnly).not.toHaveBeenCalled();

    await expect(client.get("/plain")).rejects.toBeInstanceOf(ApiError);
    expect(onSessionEnded).toHaveBeenCalledTimes(1);
  });
});
