import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "./auth/service";
import { DomainError } from "./lists/service";

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function jsonError(
  error: string,
  status = 400,
  extra?: { code?: string; fieldErrors?: Record<string, string> }
): NextResponse {
  return NextResponse.json(
    {
      error,
      ...(extra?.code ? { code: extra.code } : {}),
      ...(extra?.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}),
    },
    { status }
  );
}

export function formatZodErrors(err: ZodError): {
  message: string;
  fieldErrors: Record<string, string>;
} {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  const firstMessage = err.issues[0]?.message || "Please check your input.";
  return { message: firstMessage, fieldErrors };
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof ZodError) {
    const { message, fieldErrors } = formatZodErrors(err);
    return jsonError(message, 400, { code: "VALIDATION_ERROR", fieldErrors });
  }
  if (err instanceof AuthError) {
    return jsonError(err.message, err.status, {
      code: err.code,
      fieldErrors: err.fieldErrors,
    });
  }
  if (err instanceof DomainError) {
    return jsonError(err.message, err.status, { code: err.code });
  }

  console.error("Unhandled API error:", err);
  return jsonError("Something went wrong. Please try again.", 500, {
    code: "INTERNAL_ERROR",
  });
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new DomainError("Invalid JSON request body.", 400, "INVALID_JSON");
  }
}
