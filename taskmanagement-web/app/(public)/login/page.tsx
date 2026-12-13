"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/context/AuthContext";
import { toApiError } from "@/lib/problem";
import { loginSchema, type LoginFormValues } from "@/lib/validation";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  // Runs only when the form passed validation.
  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    try {
      await login({ email: values.email.trim(), password: values.password });
     router.replace("/dashboard"); // for now the home page; we will point this at the dashboard later
    } catch (e) {
      const error = toApiError(e);
      setServerError(error.status === 401 ? "Invalid email or password." : error.detail);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="w-full max-w-sm space-y-4 rounded-lg border border-gray-500 p-6"
      >
        <h1 className="text-2xl font-bold">Sign in</h1>

        {serverError && (
          <div role="alert" className="rounded bg-red-900/40 p-3 text-sm text-red-200">
            {serverError}
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="email" className="block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="w-full rounded border border-gray-500 bg-transparent px-3 py-2"
            {...register("email")}
          />
          {errors.email && <p className="text-sm text-red-400">{errors.email.message}</p>}
        </div>

        <div className="space-y-1">
          <label htmlFor="password" className="block text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className="w-full rounded border border-gray-500 bg-transparent px-3 py-2"
            {...register("password")}
          />
          {errors.password && <p className="text-sm text-red-400">{errors.password.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-60"
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>

        <p className="text-center text-sm">
          No account?{" "}
          <Link href="/register" className="text-blue-400 underline">
            Create one
          </Link>
        </p>

        <p className="text-center text-xs text-gray-400">
          Demo: demo@taskmanagement.local / Demo@12345
        </p>
      </form>
    </main>
  );
}