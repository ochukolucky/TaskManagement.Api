import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { describe, expect, it } from "vitest";
import { toApiError } from "@/lib/problem";

// Builds the error Axios throws when the server answers with an error status.
function httpError(status: number, data: unknown) {
  return new AxiosError("Request failed", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: {} as InternalAxiosRequestConfig,
    data,
  });
}

describe("toApiError", () => {
  it("reads a ProblemDetails response, including field errors and the trace id", () => {
    const error = toApiError(
      httpError(400, {
        title: "Validation failed",
        detail: "One or more validation errors occurred.",
        errors: { dueDateUtc: ["Due date cannot be moved into the past."] },
        traceId: "trace-123",
      }),
    );

    expect(error.status).toBe(400);
    expect(error.title).toBe("Validation failed");
    expect(error.fieldErrors.dueDateUtc).toEqual(["Due date cannot be moved into the past."]);
    expect(error.traceId).toBe("trace-123");
  });

  it("keeps the status for a 409 conflict", () => {
    const error = toApiError(httpError(409, { title: "Concurrency conflict", detail: "Reload and retry." }));

    expect(error.status).toBe(409);
    expect(error.detail).toBe("Reload and retry.");
  });

  it("falls back to generic text when the body is not ProblemDetails", () => {
    const error = toApiError(httpError(500, "<html>boom</html>"));

    expect(error.status).toBe(500);
    expect(error.detail).toBe("The request could not be completed.");
    expect(error.fieldErrors).toEqual({});
  });

  it("describes a network failure (no response) with a null status", () => {
    const error = toApiError(new AxiosError("Network Error"));

    expect(error.status).toBeNull();
    expect(error.title).toBe("Network error");
    expect(error.detail).toContain("Cannot reach the server");
  });

  it("handles errors that are not from Axios", () => {
    const error = toApiError(new Error("boom"));

    expect(error.status).toBeNull();
    expect(error.detail).toBe("boom");
  });
});