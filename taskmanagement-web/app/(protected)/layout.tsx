"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { NavBar } from "@/components/NavBar";

// Wraps every page inside the (protected) folder.
export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  // While we are still checking (or about to redirect), show nothing private.
  if (status !== "authenticated") {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p role="status" className="text-gray-400">
          Loading...
        </p>
      </main>
    );
  }

    return (
    <>
      <NavBar />
      {children}
    </>
  );
}