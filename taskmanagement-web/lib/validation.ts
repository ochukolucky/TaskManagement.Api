import { z } from "zod";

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