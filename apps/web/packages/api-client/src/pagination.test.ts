import { describe, expectTypeOf, it } from "vitest";

import type {
  CursorPaginationParams,
  CursorPaginatedApiMetadataResponse,
  CursorPaginatedResponse,
  InitialCursorPaginationParams,
  PagePaginatedApiMetadataResponse,
  PagePaginatedResponse,
  TablePaginationParams,
  PaginatedApiDataResponse,
} from "./index";

describe("pagination contracts", () => {
  it("keeps page and cursor metadata explicit", () => {
    const pageMetadata = {
      pageNumber: 1,
      pageSize: 25,
      totalRecords: 100,
      totalPages: 4,
      hasPreviousPage: false,
      hasNextPage: true,
    } satisfies PagePaginatedApiMetadataResponse;

    const cursorMetadata = {
      pageSize: 25,
      nextCursor: "next-page-token",
      hasNextPage: true,
    } satisfies CursorPaginatedApiMetadataResponse;

    expectTypeOf(pageMetadata).toMatchTypeOf<PagePaginatedApiMetadataResponse>();
    expectTypeOf(cursorMetadata).toMatchTypeOf<CursorPaginatedApiMetadataResponse>();
    expectTypeOf<PagePaginatedApiMetadataResponse>().not.toMatchTypeOf<CursorPaginatedApiMetadataResponse>();
    expectTypeOf<CursorPaginatedApiMetadataResponse>().not.toMatchTypeOf<PagePaginatedApiMetadataResponse>();
  });

  it("binds each response alias to its matching metadata", () => {
    const pageResponse = null as unknown as PagePaginatedResponse<{ id: string }>;
    const cursorResponse = null as unknown as CursorPaginatedResponse<{ id: string }>;
    void cursorResponse;

    type PageData = NonNullable<PagePaginatedResponse<{ id: string }>["data"]>;
    type CursorData = NonNullable<CursorPaginatedResponse<{ id: string }>["data"]>;

    expectTypeOf<PageData>().toMatchTypeOf<
      PaginatedApiDataResponse<{ id: string }, PagePaginatedApiMetadataResponse>
    >();
    expectTypeOf<CursorData>().toMatchTypeOf<
      PaginatedApiDataResponse<{ id: string }, CursorPaginatedApiMetadataResponse>
    >();

    // @ts-expect-error Page responses must not be interchangeable with cursor responses.
    const invalidCursorResponse: CursorPaginatedResponse<{ id: string }> = pageResponse;
    void invalidCursorResponse;
  });

  it("supports explicit metadata selection for generic data responses", () => {
    const response = {
      items: [{ id: "item-1" }],
      metadata: {
        pageNumber: 1,
        pageSize: 10,
        totalRecords: 1,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      },
    } satisfies PaginatedApiDataResponse<
      { id: string },
      PagePaginatedApiMetadataResponse
    >;

    expectTypeOf(response.items).toMatchTypeOf<Array<{ id: string }>>();
  });

  it("models reusable table and cursor request parameters", () => {
    const tableParams = { pageNumber: 1, pageSize: 25 } satisfies TablePaginationParams;
    const cursorParams = { pageSize: 25, cursor: null } satisfies CursorPaginationParams;
    const initialCursorParams = { pageSize: 25 } satisfies InitialCursorPaginationParams;

    expectTypeOf(tableParams).toMatchTypeOf<TablePaginationParams>();
    expectTypeOf(cursorParams).toMatchTypeOf<CursorPaginationParams>();
    expectTypeOf(initialCursorParams).toMatchTypeOf<InitialCursorPaginationParams>();
  });
});
