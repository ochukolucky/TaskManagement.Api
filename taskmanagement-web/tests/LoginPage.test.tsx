import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "@/app/(public)/login/page";

// Fakes for the things the page talks to. vi.hoisted makes them available to vi.mock below.
const mocks = vi.hoisted(() => ({ login: vi.fn(), replace: vi.fn() }));

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ login: mocks.login }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace }) }));

// The error Axios throws when the server answers with an error status.
function httpError(status: number, data: unknown) {
  return new AxiosError("Request failed", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: {} as InternalAxiosRequestConfig,
    data,
  });
}

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginPage", () => {
  beforeEach(() => {
    mocks.login.mockReset();
    mocks.replace.mockReset();
  });

  it("shows required messages and does not call the API for an empty form", async () => {
    render(<LoginPage />);

    await fillAndSubmit("", "");

    expect(await screen.findByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it("rejects a malformed email address", async () => {
    render(<LoginPage />);

    await fillAndSubmit("not-an-email", "Passw0rd1");

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it("signs in with the typed credentials and goes to the dashboard", async () => {
    mocks.login.mockResolvedValueOnce(undefined);
    render(<LoginPage />);

    await fillAndSubmit("ada@example.com", "Passw0rd1");

    await waitFor(() =>
      expect(mocks.login).toHaveBeenCalledWith({ email: "ada@example.com", password: "Passw0rd1" }),
    );
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard");
  });

  it("shows a friendly message when the credentials are wrong", async () => {
    mocks.login.mockRejectedValueOnce(httpError(401, { title: "Authentication failed" }));
    render(<LoginPage />);

    await fillAndSubmit("ada@example.com", "WrongPassw0rd");

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("explains that the server cannot be reached when there is no network", async () => {
    mocks.login.mockRejectedValueOnce(new AxiosError("Network Error"));
    render(<LoginPage />);

    await fillAndSubmit("ada@example.com", "Passw0rd1");

    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server");
    expect(mocks.replace).not.toHaveBeenCalled();
  });
});