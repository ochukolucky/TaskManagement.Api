import { describe, expect, it } from "vitest";
import { utcIsoToLocalInput } from "@/lib/dates";
import { createTaskSchema, loginSchema, registerSchema, taskFormSchema } from "@/lib/validation";

type Result = { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } };

// All the error messages for one form field.
function messagesFor(result: Result, field: string): string[] {
  return (result.error?.issues ?? []).filter((issue) => issue.path[0] === field).map((issue) => issue.message);
}

const futureLocal = (days: number) =>
  utcIsoToLocalInput(new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString());

describe("loginSchema", () => {
  it("accepts a valid email and password", () => {
    expect(loginSchema.safeParse({ email: "ada@example.com", password: "x" }).success).toBe(true);
  });

  it("requires both fields", () => {
    const result = loginSchema.safeParse({ email: "", password: "" });

    expect(messagesFor(result, "email")).toContain("Email is required");
    expect(messagesFor(result, "password")).toContain("Password is required");
  });

  it("rejects a malformed email", () => {
    const result = loginSchema.safeParse({ email: "not-an-email", password: "x" });

    expect(messagesFor(result, "email")).toContain("Enter a valid email address");
  });
});

describe("registerSchema", () => {
  const valid = {
    fullName: "Ada Lovelace",
    email: "ada@example.com",
    password: "Passw0rd1",
    confirmPassword: "Passw0rd1",
  };

  it("accepts valid input", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("enforces the same password rules as the API", () => {
    const rules: [string, string][] = [
      ["abcdefgh", "Password must contain an uppercase letter"],
      ["ABCDEFGH", "Password must contain a lowercase letter"],
      ["Abcdefgh", "Password must contain a digit"],
      ["Ab1", "Password must be at least 8 characters"],
    ];

    for (const [password, message] of rules) {
      const result = registerSchema.safeParse({ ...valid, password, confirmPassword: password });
      expect(messagesFor(result, "password")).toContain(message);
    }
  });

  it("requires the two passwords to match", () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: "Passw0rd2" });

    expect(messagesFor(result, "confirmPassword")).toContain("Passwords do not match");
  });

  it("limits the full name to 150 characters", () => {
    const result = registerSchema.safeParse({ ...valid, fullName: "x".repeat(151) });

    expect(messagesFor(result, "fullName")).toContain("Full name cannot exceed 150 characters");
  });
});

describe("taskFormSchema", () => {
  const valid = {
    title: "Write report",
    description: "",
    dueDate: "2026-12-20T17:30",
    priority: "Medium",
    status: "Pending",
  };

  it("accepts valid input", () => {
    expect(taskFormSchema.safeParse(valid).success).toBe(true);
  });

  it("treats a whitespace-only title as empty", () => {
    expect(messagesFor(taskFormSchema.safeParse({ ...valid, title: "   " }), "title")).toContain(
      "Title is required",
    );
  });

  it("limits the title to 200 and the description to 2000 characters", () => {
    expect(messagesFor(taskFormSchema.safeParse({ ...valid, title: "x".repeat(201) }), "title")).toContain(
      "Title cannot exceed 200 characters",
    );
    expect(
      messagesFor(taskFormSchema.safeParse({ ...valid, description: "x".repeat(2001) }), "description"),
    ).toContain("Description cannot exceed 2000 characters");
  });

  it("requires a valid due date and a known priority and status", () => {
    expect(messagesFor(taskFormSchema.safeParse({ ...valid, dueDate: "" }), "dueDate")).toContain(
      "Due date is required",
    );
    expect(messagesFor(taskFormSchema.safeParse({ ...valid, dueDate: "garbage" }), "dueDate")).toContain(
      "Enter a valid date and time",
    );
    expect(taskFormSchema.safeParse({ ...valid, priority: "Urgent" }).success).toBe(false);
    expect(taskFormSchema.safeParse({ ...valid, status: "Done" }).success).toBe(false);
  });
});

describe("createTaskSchema", () => {
  const base = { title: "Write report", description: "", priority: "Medium", status: "Pending" };

  it("rejects a due date in the past", () => {
    const result = createTaskSchema.safeParse({ ...base, dueDate: futureLocal(-1) });

    expect(messagesFor(result, "dueDate")).toContain("Due date cannot be in the past");
  });

  it("accepts a due date in the future", () => {
    expect(createTaskSchema.safeParse({ ...base, dueDate: futureLocal(1) }).success).toBe(true);
  });
});