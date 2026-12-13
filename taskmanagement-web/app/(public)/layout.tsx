"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

// Wraps the login and register pages: logged-in users are sent to the dashboard instead.
export default function PublicLayout({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/dashboard");
    }
  }, [status, router]);

  // While checking the session (or about to redirect), don't flash the form.
  if (status !== "unauthenticated") {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p role="status" className="text-gray-400">
          Loading...
        </p>
      </main>
    );
  }

  return <>{children}</>;
}