import { z } from "zod";
import { isInThePast, isValidLocalInput } from "@/lib/dates";

// Rules for the login form. These run in the browser before anything is sent to the API.
export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .regex(/^\s*\S+@\S+\.\S+\s*$/, "Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

// The TypeScript type of the form's values, derived from the rules above.
export type LoginFormValues = z.infer<typeof loginSchema>;

// Rules for the register form. They mirror the API's own rules, so most mistakes are caught before sending.
export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1, "Full name is required")
      .max(150, "Full name cannot exceed 150 characters"),
    email: z
      .string()
      .min(1, "Email is required")
      .regex(/^\s*\S+@\S+\.\S+\s*$/, "Enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password cannot exceed 128 characters")
      .regex(/[A-Z]/, "Password must contain an uppercase letter")
      .regex(/[a-z]/, "Password must contain a lowercase letter")
      .regex(/[0-9]/, "Password must contain a digit"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"], // show the message under the confirm field
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

// Rules for the task form (create and edit).
export const taskFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title cannot exceed 200 characters"),
  description: z.string().max(2000, "Description cannot exceed 2000 characters"),
  dueDate: z
    .string()
    .min(1, "Due date is required")
    .refine(isValidLocalInput, "Enter a valid date and time"),
  priority: z.enum(["Low", "Medium", "High"]),
    status: z.enum(["Pending", "InProgress", "Completed"]),
});

export type TaskFormValues = z.infer<typeof taskFormSchema>;

// When creating, the due date must not be in the past (the API enforces this too).
export const createTaskSchema = taskFormSchema.refine((values) => !isInThePast(values.dueDate), {
  message: "Due date cannot be in the past",
  path: ["dueDate"],
});