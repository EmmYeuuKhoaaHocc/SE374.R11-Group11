# NeuroScan API Response Contract

## Status

The following is the current **OWNER-CONFIRMED** NeuroScan JSON envelope. It is
the frontend contract for standard JSON endpoints; explicitly documented
legacy/non-envelope or no-content endpoints remain exceptions:

```typescript
export interface ApiResponse<T> {
  isSuccess: boolean;
  statusCode: number;
  message: string;
  data: T | null;
  errors: string[];
  timestamp: string;
}
```

It is implemented once in `packages/api-client/src/types/api-response.ts` and
exported from `@neuroscan/api-client`. Applications must not duplicate it.

## Compatibility audit

| Question | Finding | Status |
| --- | --- | --- |
| Do all standard JSON responses use `ApiResponse<T>`? | The current frontend rule is to use `ApiResponse<T>` for NeuroScan JSON endpoints; explicitly documented legacy/non-envelope endpoints remain exceptions. | **APPROVED CURRENT RULE; endpoint coverage still requires Backend confirmation** |
| Can successful responses contain `data: null`? | The target type permits it. Official endpoint policy is not established. | **TEAM-STATED type; UNKNOWN behavior** |
| Can `isSuccess: false` use HTTP 2xx? | No official NeuroScan contract establishes this. | **UNKNOWN** |
| Do non-2xx responses preserve the same envelope? | No official NeuroScan error contract was available to verify this. | **UNKNOWN** |
| How are validation errors represented? | The target includes `errors: string[]`, but field-level representation is not defined by an official contract. | **TEAM-STATED type; UNKNOWN behavior** |
| Are timestamps ISO 8601 UTC strings? | The target includes `timestamp`, but its required format is not confirmed by the official Backend. | **UNKNOWN** |
| Are 204 responses enveloped? | No official endpoint inventory establishes the no-content convention. | **UNKNOWN** |
| Are downloads/streams/redirects exceptions? | No official endpoint inventory was available. | **UNKNOWN** |
| Is the envelope status authoritative? | The existing frontend requirement is to preserve the HTTP status as the transport source of truth; `statusCode` is application metadata. | **PROPOSED rule** |

## Current endpoint shapes that G7.1 must account for

No official NeuroScan authentication endpoint response shapes are confirmed. The following are planning placeholders only and must not be treated as NeuroScan contracts:

```typescript
type RegisterResponse = { userId: string; email: string };

type LoginResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresAtUtc: string;
  user: { id: string; email: string };
};

type MeResponse = { id: string; email: string };
```

The official Backend team must provide the actual login, callback, session, logout, and error response schemas before frontend adapters are implemented.

## Pagination contract status

The following are **TEAM-STATED target structures** supplied by the NeuroScan project specification. They represent the intended legacy metadata-based structure, but are not verified against live NeuroScan endpoints. UI-level props such as `page`, `pageSize`, `totalPages`, and `totalItems` belong to presentation components and are not evidence of an API metadata contract.

| Proposed type | Intended role | Status |
| --- | --- | --- |
| `PagePaginatedApiMetadataResponse` | Metadata for a page-number/page-size response. | **TEAM-STATED**, not live-endpoint verified. |
| `CursorPaginatedApiMetadataResponse` | Metadata for a cursor-based response. | **TEAM-STATED**, not live-endpoint verified. |
| `PaginatedApiMetadataResponse` | Union of page and cursor metadata. | **TEAM-STATED**, not live-endpoint verified. |
| `PaginatedApiDataResponse<T, TMetadata>` | Generic response data paired with explicit pagination metadata. | **TEAM-STATED**, not live-endpoint verified. |
| `PagePaginatedResponse<T>` | `ApiResponse` specialized for page metadata. | **TEAM-STATED**, not live-endpoint verified. |
| `CursorPaginatedResponse<T>` | `ApiResponse` specialized for cursor metadata. | **TEAM-STATED**, not live-endpoint verified. |

The exact supplied structures are implemented in `packages/api-client/src/types/pagination.ts` and exported publicly. They remain target contracts pending live endpoint confirmation; no additional fields or endpoints were invented.

```typescript
export interface PagePaginatedApiMetadataResponse {
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface CursorPaginatedApiMetadataResponse {
  pageSize: number;
  nextCursor: string | null;
  hasNextPage: boolean;
}

export type PaginatedApiMetadataResponse =
  | PagePaginatedApiMetadataResponse
  | CursorPaginatedApiMetadataResponse;

export interface PaginatedApiDataResponse<T, TMetadata extends PaginatedApiMetadataResponse = PaginatedApiMetadataResponse> {
  items: T[];
  metadata: TMetadata;
}

export type PagePaginatedResponse<T> = ApiResponse<
  PaginatedApiDataResponse<T, PagePaginatedApiMetadataResponse>
>;

export type CursorPaginatedResponse<T> = ApiResponse<
  PaginatedApiDataResponse<T, CursorPaginatedApiMetadataResponse>
>;
```

Required confirmation before adding pagination types:

- exact field names, types, optionality, and nesting for all six reference types;
- whether metadata is inside `data`, alongside `data`, or represented by a separate envelope;
- page indexing convention, page size naming, total-count semantics, and total-page calculation;
- cursor encoding, next/previous cursor names, end-of-results signaling, and cursor expiry;
- whether `PaginatedApiMetadataResponse` is a true common subset or a discriminated union;
- whether the Backend will standardize one response shape or permit endpoint-specific variants.

Page-based and cursor-based metadata must remain separate at usage sites. Callers must not access ambiguous metadata fields that are absent from the selected mode. A normalized frontend `PageResult<T>` may be introduced later by an adapter if needed, but it must not be treated as the official Backend DTO.

Pagination metadata types are exported from the API-client contract layer, but cursor-based DataTable pagination was not implemented. These types are not coupled to the UI `DataTable` component.

## Message and error ownership

The G7 specification states that the official Backend owns user-facing messages. That is **TEAM-STATED** and should be confirmed with the official Backend team for direct display suitability.

**PROPOSED frontend rules:**

1. Preserve a usable server `message` and `errors` list on `ApiError` when a response contains them.
2. Keep `ApiError.kind`, HTTP status, retry classification, cancellation behavior, and public constructor compatibility.
3. Treat HTTP status as transport truth for transport failures. At a feature API boundary, call the shared `unwrap(response.data, response.status)` helper for enveloped JSON responses; it validates `isSuccess` and non-null `data`.
4. Use server messages in the feature/UI context that owns the action; do not toast every response in a shared interceptor.
5. Use safe fallback text only for network, timeout, cancellation, malformed-response, or missing-message cases.
6. Never display raw exception details, stack traces, or internal diagnostics.
7. Avoid replacing a meaningful server message with a hardcoded status-to-business-message map.

## G7.1 implementation boundary

G7.1 provides the shared type, error normalization, and feature-boundary
`unwrap` helper. The global Axios client must not unwrap responses because
transport concerns remain shared; endpoint services must use `ApiResponse<T>`
and `unwrap` before returning data to hooks/pages. A typed adapter should
support the approved target and any explicitly documented legacy exceptions.

The following still require confirmation for endpoint-specific exceptions:

- Is the envelope required for auth, RBAC, and all future JSON endpoints?
- Are errors always an envelope, always ProblemDetails, or a documented combination?
- Are `errors` plain strings, field-keyed objects, or both?
- Is `timestamp` required and UTC ISO 8601 for every enveloped response?
- Is HTTP 204 the required no-content convention?
- Are HTTP 2xx responses with `isSuccess: false` legal?
