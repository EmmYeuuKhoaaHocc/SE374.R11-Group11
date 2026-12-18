import type { ApiResponse } from "./api-response";

/** Common query parameters for offset/table pagination. */
export interface TablePaginationParams {
  pageNumber: number;
  pageSize: number;
}

/** Common query parameters for cursor pagination. */
export interface CursorPaginationParams {
  pageSize: number;
  cursor: string | null;
}

/** Initial cursor query parameters before the first cursor is returned. */
export type InitialCursorPaginationParams = Omit<
  CursorPaginationParams,
  "cursor"
>;

/** Metadata returned by table/offset pagination endpoints. */
export interface TablePaginationMetadata {
  page: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

/** Metadata returned by cursor pagination endpoints. */
export interface CursorPaginationMetadata {
  pageSize: number;
  nextCursor: string | null;
  hasNextPage: boolean;
}

/** Shared response data shape for all paginated endpoints. */
export interface PaginatedData<T, TMetadata> {
  items: T[];
  metadata: TMetadata;
}

export type TablePaginatedData<T> = PaginatedData<T, TablePaginationMetadata>;

export type CursorPaginatedData<T> = PaginatedData<T, CursorPaginationMetadata>;

/** Legacy page metadata retained for the local Reference Records mock. */
export interface PagePaginatedApiMetadataResponse {
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export type PaginatedMetadata =
  | TablePaginationMetadata
  | CursorPaginationMetadata
  | PagePaginatedApiMetadataResponse;

export type TablePaginatedApiMetadataResponse = TablePaginationMetadata;
export type CursorPaginatedApiMetadataResponse = CursorPaginationMetadata;
export type PaginatedApiMetadataResponse = PaginatedMetadata;

export type PaginatedApiDataResponse<
  T,
  TMetadata extends PaginatedMetadata = PaginatedMetadata,
> = PaginatedData<T, TMetadata>;

export type PagePaginatedResponse<T> = ApiResponse<
  PaginatedData<T, PagePaginatedApiMetadataResponse>
>;
export type TablePaginatedResponse<T> = ApiResponse<TablePaginatedData<T>>;

export type CursorPaginatedResponse<T> = ApiResponse<CursorPaginatedData<T>>;

export type TablePaginatedApiDataResponse<T> = TablePaginatedData<T>;
export type CursorPaginatedApiDataResponse<T> = CursorPaginatedData<T>;

/** Backward-compatible name for feature code that models cursor query params. */
export type CursorParams = CursorPaginationParams;
