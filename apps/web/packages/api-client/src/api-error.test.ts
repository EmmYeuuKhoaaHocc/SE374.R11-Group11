import {
  AxiosError,
  AxiosHeaders,
  CanceledError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

import { describe, expect, it } from "vitest";

import { ApiError, normalizeApiError } from "./api-error";

// Creates a simulated Axios HTTP error
function createHttpError(status: number, data: unknown = {}): AxiosError {
  const config: InternalAxiosRequestConfig = {
    headers: new AxiosHeaders(),
  };

  const response: AxiosResponse = {
    data,
    status,
    statusText: "Test Error",
    headers: new AxiosHeaders(),
    config,
  };

  return new AxiosError(
    `Request failed with status ${status}`,
    "ERR_BAD_RESPONSE",
    config,
    undefined,
    response,
  );
}

describe("normalizeApiError", () => {
  // TEST 1: HTTP 401
  it("should normalize HTTP 401", () => {
    const result = normalizeApiError(createHttpError(401));

    expect(result).toBeInstanceOf(ApiError);
    expect(result).toMatchObject({
      kind: "http",
      status: 401,
      retryable: false,
      message: "Authentication is required.",
    });
  });

  it("uses the response message for client errors", () => {
    const result = normalizeApiError(createHttpError(401, {
      data: null,
      errors: [],
      isSuccess: false,
      message: "Invalid email or password",
      statusCode: 401,
      timestamp: "2026-10-13T06:39:26.2031577Z",
    }));

    expect(result.message).toBe("Invalid email or password");
  });

  // TEST 2: HTTP 403
  it("should normalize HTTP 403", () => {
    const result = normalizeApiError(createHttpError(403));

    expect(result).toMatchObject({
      kind: "http",
      status: 403,
      retryable: false,
      message: "You do not have permission to perform this action.",
    });
  });

  // TEST 3: HTTP 404
  it("should normalize HTTP 404", () => {
    const result = normalizeApiError(createHttpError(404));

    expect(result).toMatchObject({
      kind: "http",
      status: 404,
      retryable: false,
      message: "The requested resource was not found.",
    });
  });

  // TEST 4: HTTP 500
  it("should mark HTTP 500 as retryable", () => {
    const result = normalizeApiError(createHttpError(500));

    expect(result).toMatchObject({
      kind: "http",
      status: 500,
      retryable: true,
      message: "A server error occurred. Please try again later.",
    });
  });

  it("uses response errors for server errors", () => {
    const result = normalizeApiError(createHttpError(500, {
      data: null,
      errors: ["Database connection failed.", "Request id: abc-123"],
      isSuccess: false,
      message: "An error occurred.",
      statusCode: 500,
      timestamp: "2026-10-13T06:39:26.2031577Z",
    }));

    expect(result.message).toBe("Database connection failed. Request id: abc-123");
  });

  // TEST 5: Network failure
  it("should normalize network errors", () => {
    const error = new AxiosError("Network Error", "ERR_NETWORK");

    const result = normalizeApiError(error);

    expect(result).toMatchObject({
      kind: "network",
      retryable: true,
      message: "Unable to connect to the server.",
    });

    expect(result.status).toBeUndefined();
  });

  // TEST 6: Timeout
  it("should normalize timeout errors", () => {
    const error = new AxiosError("Timeout exceeded", "ECONNABORTED");

    const result = normalizeApiError(error);

    expect(result).toMatchObject({
      kind: "timeout",
      retryable: true,
      message: "Request timed out.",
    });

    expect(result.status).toBeUndefined();
  });

  // TEST 7: Cancellation
  it("should normalize cancelled requests", () => {
    const error = new CanceledError("Cancelled");

    const result = normalizeApiError(error);

    expect(result).toMatchObject({
      kind: "cancelled",
      retryable: false,
      message: "Request cancelled.",
    });
  });

  // TEST 8: Unexpected error
  it("should normalize unknown errors", () => {
    const error = new Error("Unexpected failure");

    const result = normalizeApiError(error);

    expect(result).toMatchObject({
      kind: "unknown",
      retryable: false,
      message: "An unexpected error occurred.",
    });
  });

  // TEST 9: Already normalized
  it("should return an existing ApiError unchanged", () => {
    const original = new ApiError("Custom error", {
      kind: "http",
      status: 422,
      retryable: false,
    });

    const result = normalizeApiError(original);

    expect(result).toBe(original);
  });
});
