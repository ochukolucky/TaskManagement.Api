"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";

export function NavBar() {
  const { user, logout } = useAuth();

  return (
    <header className="border-b border-gray-700">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="text-lg font-bold">
            Task Management
          </Link>
          <Link href="/dashboard" className="text-sm hover:underline">
            Dashboard
          </Link>
          <Link href="/tasks" className="text-sm hover:underline">
            Tasks
          </Link>
        </div>

        <div className="flex items-center gap-4 text-sm">
          <span className="max-w-40 truncate">{user?.fullName}</span>
          <button
            onClick={logout}
            className="rounded bg-red-600 px-3 py-1 text-white hover:bg-red-700"
          >
            Log out
          </button>
        </div>
      </nav>
    </header>
  );
}