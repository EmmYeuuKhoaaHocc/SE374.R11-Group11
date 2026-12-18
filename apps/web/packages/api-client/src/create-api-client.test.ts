import MockAdapter from "axios-mock-adapter";
import type { AxiosInstance } from "axios";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ApiError, createApiClient, type ApiLanguage } from "./index";

describe("createApiClient - Response Interceptor", () => {
  let client: AxiosInstance;
  let mock: MockAdapter;

  beforeEach(() => {
    // Create an isolated Axios instance for each test
    client = createApiClient({
      baseURL: "https://api.example.test",
      timeoutMs: 5000,
    });

    // Attach a mock adapter to this instance
    mock = new MockAdapter(client);
  });

  afterEach(() => {
    // Restore the Axios adapter after each test
    mock.restore();
  });

  // TEST 1: HTTP 200
  it("should return successful responses unchanged", async () => {
    mock.onGet("/health").reply(200, {
      success: true,
    });

    const response = await client.get("/health");

    expect(response.status).toBe(200);
    expect(response.data).toEqual({
      success: true,
    });
  });

  it("sends the default Accept-Language header", async () => {
    mock.onGet("/localized").reply(200, { success: true });

    await client.get("/localized");

    expect(mock.history.get[0].headers?.["Accept-Language"]).toBe("en-US");
  });

  it("gets the current language for every request", async () => {
    let language: ApiLanguage = "en-US";
    const localizedClient = createApiClient({
      baseURL: "https://api.example.test",
      getLanguage: () => language,
    });
    const localizedMock = new MockAdapter(localizedClient);
    localizedMock.onGet("/localized").reply(200, { success: true });

    await localizedClient.get("/localized");
    language = "vi-VN";
    await localizedClient.get("/localized");

    expect(localizedMock.history.get.map((request) => request.headers?.["Accept-Language"])).toEqual([
      "en-US",
      "vi-VN",
    ]);
    localizedMock.restore();
  });

  // TEST 2: HTTP 204
  it("should accept HTTP 204 responses", async () => {
    mock.onDelete("/items/1").reply(204);

    const response = await client.delete("/items/1");

    expect(response.status).toBe(204);
  });

  // TEST 3: HTTP 401
  it("should normalize HTTP 401 into ApiError", async () => {
    mock.onGet("/protected").reply(401, {
      data: null,
      errors: [],
      isSuccess: false,
      message: "Invalid email or password",
      statusCode: 401,
      timestamp: "2026-10-13T06:39:26.2031577Z",
    });

    const error = await client.get("/protected").then(
      () => null,
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(ApiError);

    expect(error).toMatchObject({
      kind: "http",
      status: 401,
      retryable: false,
      message: "Invalid email or password",
    });
  });

  // TEST 4: HTTP 403
  it("should normalize HTTP 403 without logging out", async () => {
    mock.onGet("/admin-only").reply(403);

    await expect(client.get("/admin-only")).rejects.toMatchObject({
      kind: "http",
      status: 403,
      retryable: false,
      message: "You do not have permission to perform this action.",
    });
  });

  // TEST 5: HTTP 500
  it("should normalize HTTP 500", async () => {
    mock.onGet("/server-error").reply(500, {
      data: null,
      errors: ["Database connection failed."],
      isSuccess: false,
      message: "A server error occurred.",
      statusCode: 500,
      timestamp: "2026-10-13T06:39:26.2031577Z",
    });

    await expect(client.get("/server-error")).rejects.toMatchObject({
      kind: "http",
      status: 500,
      retryable: true,
      message: "Database connection failed.",
    });
  });

  // TEST 6: Network failure
  it("should normalize network failures", async () => {
    mock.onGet("/offline").networkError();

    await expect(client.get("/offline")).rejects.toMatchObject({
      kind: "network",
      retryable: true,
      message: "Unable to connect to the server.",
    });
  });

  // TEST 7: Timeout
  it("should normalize request timeouts", async () => {
    mock.onGet("/slow").timeout();

    await expect(client.get("/slow")).rejects.toMatchObject({
      kind: "timeout",
      retryable: true,
      message: "Request timed out.",
    });
  });

  // TEST 8: Request cancellation
  it("should normalize cancelled requests", async () => {
    const controller = new AbortController();

    controller.abort();

    await expect(
      client.get("/cancel", {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({
      kind: "cancelled",
      retryable: false,
      message: "Request cancelled.",
    });
  });

  // TEST 9: No automatic refresh or retry
  it("should not automatically retry HTTP 401", async () => {
    let requestCount = 0;

    mock.onGet("/session-expired").reply(() => {
      requestCount++;

      return [
        401,
        {
          message: "Session expired",
        },
      ];
    });

    await expect(client.get("/session-expired")).rejects.toMatchObject({
      kind: "http",
      status: 401,
    });

    expect(requestCount).toBe(1);
  });
});
