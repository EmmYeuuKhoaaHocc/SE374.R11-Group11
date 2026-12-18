import axios from "axios";

export type ApiErrorKind =
  | "http"
  | "network"
  | "timeout"
  | "cancelled"
  | "unknown";

export interface ApiErrorOptions {
  kind: ApiErrorKind;
  status?: number;
  retryable?: boolean;
  errors?: readonly string[];
  code?: string;
}

export class ApiError extends Error {
  override name = "ApiError";

  readonly kind: ApiErrorKind;
  readonly status: number | undefined;
  readonly retryable: boolean;
  readonly errors: string[];
  readonly code: string | undefined;

  constructor(message: string, options: ApiErrorOptions) {
    super(message);

    this.kind = options.kind;
    this.status = options.status;
    this.retryable = options.retryable ?? false;
    this.errors = [...(options.errors ?? [])];
    this.code = options.code;
  }
}

function getHttpErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "Invalid request.";

    case 401:
      return "Authentication is required.";

    case 403:
      return "You do not have permission to perform this action.";

    case 404:
      return "The requested resource was not found.";

    case 409:
      return "The request conflicts with the current resource state.";

    case 422:
      return "Please review the submitted information.";

    case 429:
      return "Too many requests. Please try again later.";

    default:
      if (status >= 500) {
        return "A server error occurred. Please try again later.";
      }

      return "The request could not be completed.";
  }
}

interface ApiErrorResponsePayload {
  message?: unknown;
  errors?: unknown;
  code?: unknown;
}

function getResponseErrorDetails(status: number, data: unknown): {
  message: string;
  errors: string[];
  code: string | undefined;
} {
  const payload = isApiErrorResponsePayload(data) ? data : undefined;
  const errors = Array.isArray(payload?.errors)
    ? payload.errors.filter(
      (error): error is string => typeof error === "string" && error.trim().length > 0,
    )
    : [];

  const message = status >= 500 && errors.length > 0
    ? errors.join(" ")
    : typeof payload?.message === "string" && payload.message.trim()
      ? payload.message
      : getHttpErrorMessage(status);

  return {
    message,
    errors,
    code: typeof payload?.code === "string" ? payload.code : undefined,
  };
}

function isApiErrorResponsePayload(data: unknown): data is ApiErrorResponsePayload {
  return typeof data === "object" && data !== null;
}

export function normalizeApiError(error: unknown): ApiError {
  // Already normalized
  if (error instanceof ApiError) {
    return error;
  }

  // Request cancellation
  if (axios.isCancel(error)) {
    return new ApiError("Request cancelled.", {
      kind: "cancelled",
      retryable: false,
    });
  }

  // Axios errors
  if (axios.isAxiosError(error)) {
    // Request timeout
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return new ApiError("Request timed out.", {
        kind: "timeout",
        retryable: true,
      });
    }

    // Server returned an HTTP response
    const status = error.response?.status;

    if (status !== undefined) {
      const details = getResponseErrorDetails(status, error.response?.data);

      return new ApiError(details.message, {
        kind: "http",
        status,
        retryable: status >= 500,
        errors: details.errors,
        code: details.code,
      });
    }

    // Request failed without an HTTP response
    return new ApiError("Unable to connect to the server.", {
      kind: "network",
      retryable: true,
    });
  }

  // Non-Axios unexpected errors
  return new ApiError("An unexpected error occurred.", {
    kind: "unknown",
    retryable: false,
  });
}

/** Backward-compatible name for callers that prefer the adapter terminology. */
export const toApiError = normalizeApiError;
