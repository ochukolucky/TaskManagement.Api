import axios from "axios";
import type { ProblemDetails } from "@/types/api";

// One predictable shape for every kind of failure, so pages never have to dig through raw errors.
export interface ApiError {
  status: number | null; // null = the server could not be reached at all
  title: string;
  detail: string;
  fieldErrors: Record<string, string[]>; // e.g. { title: ["Title is required."] }
  traceId?: string;
}

export function toApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    // The server answered with an error (400, 401, 404, 409, ...)
    if (error.response) {
      const problem = error.response.data as ProblemDetails | undefined;
      return {
        status: error.response.status,
        title: problem?.title ?? "Request failed",
        detail: problem?.detail ?? "The request could not be completed.",
        fieldErrors: problem?.errors ?? {},
        traceId: problem?.traceId,
      };
    }

    // No answer at all: network down, server stopped, blocked by CORS...
    return {
      status: null,
      title: "Network error",
      detail: "Cannot reach the server. Check your connection and try again.",
      fieldErrors: {},
    };
  }

  // Something else went wrong (a bug, a thrown Error)
  return {
    status: null,
    title: "Unexpected error",
    detail: error instanceof Error ? error.message : "Something went wrong.",
    fieldErrors: {},
  };
}