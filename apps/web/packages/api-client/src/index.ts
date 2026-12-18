import axios, { type AxiosInstance } from "axios";

import { normalizeApiError } from "./api-error";

export type ApiLanguage = "en-US" | "vi-VN";

export interface ApiClientOptions {
  baseURL: string;
  timeoutMs?: number;
  withCredentials?: boolean;
  getLanguage?: () => ApiLanguage | undefined;
}

export function createApiClient({
  baseURL,
  timeoutMs = 60000,
  withCredentials = false,
  getLanguage = () => "en-US",
}: ApiClientOptions): AxiosInstance {
  const client = axios.create({
    baseURL,
    timeout: timeoutMs,
    withCredentials,
    headers: {
      Accept: "application/json",
    },
  });

  client.interceptors.request.use((config) => {
    const language = getLanguage();
    if (language) {
      config.headers.set("Accept-Language", language);
    }

    return config;
  });

  // Standardized API error handling
  client.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      return Promise.reject(normalizeApiError(error));
    },
  );

  return client;
}

// Public exports
export { ApiError, normalizeApiError, toApiError } from "./api-error";

export type { ApiErrorKind, ApiErrorOptions } from "./api-error";

export { assertSuccess, unwrap } from "./response";

export type { ApiResponse } from "./types/api-response";

export type {
  CursorPaginationMetadata,
  CursorPaginationParams,
  CursorParams,
  CursorPaginatedApiDataResponse,
  CursorPaginatedApiMetadataResponse,
  CursorPaginatedData,
  CursorPaginatedResponse,
  InitialCursorPaginationParams,
  PagePaginatedApiMetadataResponse,
  PagePaginatedResponse,
  PaginatedData,
  PaginatedApiDataResponse,
  PaginatedApiMetadataResponse,
  TablePaginationMetadata,
  TablePaginationParams,
  TablePaginatedApiDataResponse,
  TablePaginatedApiMetadataResponse,
  TablePaginatedData,
  TablePaginatedResponse,
} from "./types/pagination";

// View As (support sessions)
export * from "./support";
