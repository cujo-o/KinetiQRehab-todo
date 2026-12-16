import { z } from "zod";
import { parseIsoDate } from "./dates";

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required.")
  .email("Enter a valid email address.")
  .max(254, "Email is too long.")
  .transform((v) => v.toLowerCase());

export const passwordSchema = z
  .string()
  .min(1, "Password is required.")
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be at most 128 characters.");

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z
    .string()
    .trim()
    .max(80, "Name must be at most 80 characters.")
    .optional(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required.")
    .email("Enter a valid email address.")
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password is required."),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, "Reset token is missing."),
  password: passwordSchema,
});

export const createListSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "List name is required.")
    .max(100, "List name must be 100 characters or fewer."),
});

export const updateListSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "List name is required.")
    .max(100, "List name must be 100 characters or fewer."),
});

export const dueDateSchema = z
  .string()
  .trim()
  .refine((val) => parseIsoDate(val) !== null, {
    message: "Due date must be a valid YYYY-MM-DD date.",
  })
  .nullable()
  .optional();

export const createItemSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Task text cannot be empty.")
    .max(500, "Task must be 500 characters or fewer."),
  dueDate: dueDateSchema,
});

export const updateItemSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1, "Task text cannot be empty.")
      .max(500, "Task must be 500 characters or fewer.")
      .optional(),
    completed: z.boolean().optional(),
    dueDate: dueDateSchema,
  })
  .refine(
    (data) =>
      data.text !== undefined ||
      data.completed !== undefined ||
      data.dueDate !== undefined,
    { message: "At least one field must be provided." }
  );

export const reorderItemsSchema = z.object({
  orderedIds: z
    .array(z.string().min(1))
    .min(1, "At least one item ID is required.")
    .max(2000),
});

export const shareListSchema = z.object({
  email: emailSchema,
  role: z.enum(["editor", "viewer"]).default("editor"),
});

export const updateShareSchema = z.object({
  role: z.enum(["editor", "viewer"]),
});
