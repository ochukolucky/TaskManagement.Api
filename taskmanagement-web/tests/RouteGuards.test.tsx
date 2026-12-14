import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProtectedLayout from "@/app/(protected)/layout";
import PublicLayout from "@/app/(public)/layout";

// A fake auth state that each test can change before rendering.
const mocks = vi.hoisted(() => ({
  auth: {
    status: "loading" as "loading" | "authenticated" | "unauthenticated",
    user: { id: "1", fullName: "Ada Lovelace", email: "ada@example.com" },
    logout: vi.fn(),
  },
  replace: vi.fn(),
}));

vi.mock("@/context/AuthContext", () => ({ useAuth: () => mocks.auth }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace }) }));

beforeEach(() => {
  mocks.auth.status = "loading";
  mocks.auth.logout.mockReset();
  mocks.replace.mockReset();
});

describe("ProtectedLayout (private pages)", () => {
  it("shows a loading message and hides the page while the session is being checked", () => {
    render(
      <ProtectedLayout>
        <p>Secret page</p>
      </ProtectedLayout>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(screen.queryByText("Secret page")).not.toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("sends a logged-out visitor to /login without ever showing the page", async () => {
    mocks.auth.status = "unauthenticated";
    render(
      <ProtectedLayout>
        <p>Secret page</p>
      </ProtectedLayout>,
    );

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login"));
    expect(screen.queryByText("Secret page")).not.toBeInTheDocument();
  });

  it("shows the page and the navigation bar to a logged-in user", () => {
    mocks.auth.status = "authenticated";
    render(
      <ProtectedLayout>
        <p>Secret page</p>
      </ProtectedLayout>,
    );

    expect(screen.getByText("Secret page")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("logs out when the Log out button is clicked", async () => {
    const user = userEvent.setup();
    mocks.auth.status = "authenticated";
    render(
      <ProtectedLayout>
        <p>Secret page</p>
      </ProtectedLayout>,
    );

    await user.click(screen.getByRole("button", { name: "Log out" }));

    expect(mocks.auth.logout).toHaveBeenCalledTimes(1);
  });
});

describe("PublicLayout (login and register pages)", () => {
  it("shows the page to a logged-out visitor", () => {
    mocks.auth.status = "unauthenticated";
    render(
      <PublicLayout>
        <p>Login form</p>
      </PublicLayout>,
    );

    expect(screen.getByText("Login form")).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("hides the page while the session is being checked", () => {
    render(
      <PublicLayout>
        <p>Login form</p>
      </PublicLayout>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(screen.queryByText("Login form")).not.toBeInTheDocument();
  });

  it("sends a logged-in user to the dashboard instead of showing the form", async () => {
    mocks.auth.status = "authenticated";
    render(
      <PublicLayout>
        <p>Login form</p>
      </PublicLayout>,
    );

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
    expect(screen.queryByText("Login form")).not.toBeInTheDocument();
  });
});