import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { API_URL } from "@/lib/config";
import { tokenStore } from "@/lib/tokenStore";
import type { AuthResponse } from "@/types/api";

// ---------- helpers (same as before) ----------

function newCorrelationId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  );
}

function addCorrelationId(config: InternalAxiosRequestConfig) {
  config.headers.set("X-Correlation-ID", newCorrelationId());
  return config;
}

// ---------- the two clients ----------

// Plain client for login / register / logout. No token, no refresh logic.
export const authClient = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 15_000,
});
authClient.interceptors.request.use(addCorrelationId);

// Client for everything that needs the user to be logged in.
export const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 15_000,
});

api.interceptors.request.use((config) => {
  addCorrelationId(config);

  const token = tokenStore.getAccessToken();
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }

  return config;
});

// ---------- automatic refresh ----------

// PART 1: a "marker" so we never retry the same request twice.
type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

// PART 2: what to do when the session is really over.
// The login/auth code (a later step) registers a function here that sends the user to /login.
let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

// PART 3: the single shared refresh.
// While a refresh is running, this holds its Promise (like a shared Task in C#).
let refreshInFlight: Promise<string> | null = null;

export function refreshAccessToken(): Promise<string> {
  refreshInFlight ??= (async () => {
    const refreshToken = tokenStore.getRefreshToken();
    if (!refreshToken) {
      throw new Error("No refresh token available.");
    }

    const { data } = await authClient.post<AuthResponse>("/auth/refresh", { refreshToken });

    // The server rotated the tokens: the old refresh token is dead, so store the new pair.
    tokenStore.setSession(data);
    return data.accessToken;
  })().finally(() => {
    refreshInFlight = null; // done: the next expiry can start a new refresh
  });

  return refreshInFlight;
}

// PART 4: runs on every response from `api`. Successes pass straight through; failures land here.
api.interceptors.response.use(
  (response) => response,

  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;

    // Only react to a FIRST 401 on a request we are able to replay.
    if (error.response?.status !== 401 || !original || original._retry) {
      return Promise.reject(error);
    }
    original._retry = true;

    try {
      const token = await refreshAccessToken(); // everyone who gets a 401 waits on the same refresh
      original.headers.set("Authorization", `Bearer ${token}`);
      return api(original); // replay the original request with the new token
    } catch (refreshError) {
      // The server could not be reached while refreshing: do NOT log the user out for a network blip.
      if (axios.isAxiosError(refreshError) && !refreshError.response) {
        return Promise.reject(error);
      }

      // The refresh token was rejected, expired or missing: the session is really over.
      tokenStore.clear();
      onSessionExpired?.();
      return Promise.reject(refreshError);
    }
  },
);