"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/api/auth";
import { refreshAccessToken, setSessionExpiredHandler } from "@/api/client";
import { tokenStore } from "@/lib/tokenStore";
import type { LoginRequest, RegisterRequest, UserResponse } from "@/types/api";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  user: UserResponse | null;
  status: AuthStatus;
  login: (body: LoginRequest) => Promise<void>;
  register: (body: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// On a fresh page load the access token is gone (memory only).
// If a refresh token is stored, quietly trade it for a new session.
async function tryRestoreSession(): Promise<UserResponse | null> {
  if (!tokenStore.getRefreshToken()) return null;
  try {
    await refreshAccessToken();
    return tokenStore.getUser();
  } catch {
    tokenStore.clear();
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserResponse | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  // 1) When the app first loads, try to restore the previous session.
  useEffect(() => {
    let cancelled = false;

    tryRestoreSession().then((restoredUser) => {
      if (cancelled) return;
      setUser(restoredUser);
      setStatus(restoredUser ? "authenticated" : "unauthenticated");
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // 2) If the API client discovers the session is really over (refresh token rejected),
  //    clear the screen state and send the user to the login page.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      setStatus("unauthenticated");
      router.replace("/login");
    });
    return () => setSessionExpiredHandler(null);
  }, [router]);

  const login = useCallback(async (body: LoginRequest) => {
    const auth = await authApi.login(body);
    tokenStore.setSession(auth);
    setUser(auth.user);
    setStatus("authenticated");
  }, []);

  const register = useCallback(async (body: RegisterRequest) => {
    const auth = await authApi.register(body);
    tokenStore.setSession(auth);
    setUser(auth.user);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStore.getRefreshToken();
    try {
      if (refreshToken) await authApi.logout(refreshToken);
    } catch {
      // Even if the server is unreachable, we still log out locally.
    }
    tokenStore.clear();
    setUser(null);
    setStatus("unauthenticated");
    router.replace("/login");
  }, [router]);

  const value = useMemo(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// The one-liner every page uses: const { user, login } = useAuth();
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return context;
}