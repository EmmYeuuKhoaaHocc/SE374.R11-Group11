import { ApiError } from "./api-error";
import type { ApiResponse } from "./types/api-response";

/**
 * Unwrap a successful JSON envelope at the feature API boundary.
 *
 * The Axios client intentionally returns transport responses unchanged. This
 * helper keeps envelope validation and the endpoint HTTP status in one place.
 * Endpoints that legitimately return 204/null should not call this helper.
 */
export function unwrap<T>(body: ApiResponse<T>, httpStatus: number): T {
  assertSuccess(body, httpStatus);

  if (body.data === null) {
    throw new ApiError("Invalid API response", {
      kind: "http",
      status: httpStatus,
      retryable: httpStatus >= 500,
      errors: body.errors,
    });
  }

  return body.data;
}

/** Validate an enveloped response whose successful data is intentionally null. */
export function assertSuccess(body: ApiResponse<unknown>, httpStatus: number): void {
  if (!body?.isSuccess) {
    throw new ApiError(body?.message || "Invalid API response", {
      kind: "http",
      status: httpStatus,
      retryable: httpStatus >= 500,
      errors: body?.errors ?? [],
    });
  }
}
