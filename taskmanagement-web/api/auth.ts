import { authClient } from "@/api/client";
import type { AuthResponse, LoginRequest, RegisterRequest } from "@/types/api";

export const authApi = {
  register: async (body: RegisterRequest) =>
    (await authClient.post<AuthResponse>("/auth/register", body)).data,

  login: async (body: LoginRequest) =>
    (await authClient.post<AuthResponse>("/auth/login", body)).data,

  logout: async (refreshToken: string) => {
    await authClient.post("/auth/logout", { refreshToken });
  },
};