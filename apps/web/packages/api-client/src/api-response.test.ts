import { describe, expect, expectTypeOf, it } from "vitest";

import { ApiError, assertSuccess, unwrap, type ApiResponse } from "./index";

describe("ApiResponse contract", () => {
  it("accepts a typed successful payload", () => {
    const response = {
      isSuccess: true,
      statusCode: 200,
      message: "Request completed.",
      data: { id: "user-1" },
      errors: [],
      timestamp: "2026-10-11T00:00:00.000Z",
    } satisfies ApiResponse<{ id: string }>;

    expectTypeOf(response).toMatchTypeOf<ApiResponse<{ id: string }>>();
  });

  it("accepts a successful response with null data", () => {
    const response = {
      isSuccess: true,
      statusCode: 204,
      message: "Request completed.",
      data: null,
      errors: [],
      timestamp: "2026-10-11T00:00:00.000Z",
    } satisfies ApiResponse<unknown>;

    expectTypeOf(response.data).toEqualTypeOf<null>();
  });

  it("keeps validation details as string errors", () => {
    const response = {
      isSuccess: false,
      statusCode: 422,
      message: "Please review the submitted information.",
      data: null,
      errors: ["Email is required."],
      timestamp: "2026-10-11T00:00:00.000Z",
    } satisfies ApiResponse<null>;

    expectTypeOf(response.errors).toEqualTypeOf<string[]>();
  });

  it("unwraps successful data at the feature API boundary", () => {
    const response: ApiResponse<{ id: string }> = {
      isSuccess: true,
      statusCode: 200,
      message: "Loaded.",
      data: { id: "user-1" },
      errors: [],
      timestamp: "2026-10-11T00:00:00.000Z",
    };

    expect(unwrap(response, 200)).toEqual({ id: "user-1" });
  });

  it("throws ApiError when an envelope has no successful data", () => {
    const response: ApiResponse<null> = {
      isSuccess: false,
      statusCode: 401,
      message: "Invalid email or password",
      data: null,
      errors: [],
      timestamp: "2026-10-11T00:00:00.000Z",
    };

    expect(() => unwrap(response, 401)).toThrowError(ApiError);
    expect(() => assertSuccess(response, 401)).toThrow("Invalid email or password");
  });
});
