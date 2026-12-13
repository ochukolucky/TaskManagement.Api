import type { AuthResponse, UserResponse } from "@/types/api";

const REFRESH_KEY = "tm.refreshToken";
const USER_KEY = "tm.user";

// The access token lives only in this variable (in memory).
// It is never written to disk, and it disappears when the page is reloaded.
let accessToken: string | null = null;

// Read a value from the browser's localStorage, safely.
function read(key: string): string | null {
  if (typeof window === "undefined") return null; // running on the server: no browser storage
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // storage blocked (e.g. private mode)
  }
}

// Write (or remove, when value is null) a value in localStorage, safely.
function write(key: string, value: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // storage unavailable: the session just won't survive a reload
  }
}

export const tokenStore = {
  getAccessToken: () => accessToken,

  setAccessToken: (token: string | null) => {
    accessToken = token;
  },

  getRefreshToken: () => read(REFRESH_KEY),

  getUser(): UserResponse | null {
    const raw = read(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserResponse;
    } catch {
      return null;
    }
  },

  // Called after login, register or a successful refresh.
  setSession(auth: AuthResponse) {
    accessToken = auth.accessToken;
    write(REFRESH_KEY, auth.refreshToken);
    write(USER_KEY, JSON.stringify(auth.user));
  },

  // Called on logout, or when the session is really over.
  clear() {
    accessToken = null;
    write(REFRESH_KEY, null);
    write(USER_KEY, null);
  },
};