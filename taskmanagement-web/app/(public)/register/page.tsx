"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/context/AuthContext";
import { toApiError } from "@/lib/problem";
import { registerSchema, type RegisterFormValues } from "@/lib/validation";

export default function RegisterPage() {
  const router = useRouter();
  const { register: registerUser } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  });

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null);
    try {
      await registerUser({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
      });
    router.replace("/dashboard");
    } catch (e) {
      const error = toApiError(e);

      // If the API rejected specific fields, show each message under its own field.
      let shownOnField = false;
      for (const field of ["fullName", "email", "password"] as const) {
        const messages = error.fieldErrors[field];
        if (messages?.length) {
          setError(field, { message: messages[0] });
          shownOnField = true;
        }
      }

      // Otherwise (e.g. "email already registered" or a network problem) show a general message.
      if (!shownOnField) setServerError(error.detail);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="w-full max-w-sm space-y-4 rounded-lg border border-gray-500 p-6"
      >
        <h1 className="text-2xl font-bold">Create account</h1>

        {serverError && (
          <div role="alert" className="rounded bg-red-900/40 p-3 text-sm text-red-200">
            {serverError}
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="fullName" className="block text-sm font-medium">
            Full name
          </label>
          <input
            id="fullName"
            type="text"
            autoComplete="name"
            className="w-full rounded border border-gray-500 bg-transparent px-3 py-2"
            {...register("fullName")}
          />
          {errors.fullName && <p className="text-sm text-red-400">{errors.fullName.message}</p>}
        </div>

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
            autoComplete="new-password"
            className="w-full rounded border border-gray-500 bg-transparent px-3 py-2"
            {...register("password")}
          />
          {errors.password && <p className="text-sm text-red-400">{errors.password.message}</p>}
          <p className="text-xs text-gray-400">
            At least 8 characters, with an uppercase letter, a lowercase letter and a digit.
          </p>
        </div>

        <div className="space-y-1">
          <label htmlFor="confirmPassword" className="block text-sm font-medium">
            Confirm password
          </label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            className="w-full rounded border border-gray-500 bg-transparent px-3 py-2"
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && (
            <p className="text-sm text-red-400">{errors.confirmPassword.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-60"
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </button>

        <p className="text-center text-sm">
          Already have an account?{" "}
          <Link href="/login" className="text-blue-400 underline">
            Sign in
          </Link>
        </p>
      </form>
    </main>
  );
}