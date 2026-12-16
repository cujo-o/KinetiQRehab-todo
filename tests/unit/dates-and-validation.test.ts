import { describe, expect, it } from "vitest";
import {
  addDaysIso,
  formatDueDateLabel,
  getDueDateState,
  parseIsoDate,
} from "@/lib/dates";
import {
  createItemSchema,
  createListSchema,
  loginSchema,
  signupSchema,
} from "@/lib/validation";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";

describe("Date helpers", () => {
  it("parses valid YYYY-MM-DD dates and rejects invalid calendar dates", () => {
    expect(parseIsoDate("2026-12-16")).not.toBeNull();
    expect(parseIsoDate("2026-02-30")).toBeNull();
    expect(parseIsoDate("12/16/2026")).toBeNull();
    expect(parseIsoDate("")).toBeNull();
  });

  it("classifies overdue, today, tomorrow, and upcoming states accurately", () => {
    const today = "2026-12-16";
    expect(getDueDateState("2026-12-14", false, today)).toBe("overdue");
    // Completed items are not overdue
    expect(getDueDateState("2026-12-14", true, today)).toBe("upcoming");
    expect(getDueDateState("2026-12-16", false, today)).toBe("today");
    expect(getDueDateState("2026-12-17", false, today)).toBe("tomorrow");
    expect(getDueDateState("2026-12-25", false, today)).toBe("upcoming");
    expect(getDueDateState(null, false, today)).toBe("none");
  });

  it("formats due date labels clearly", () => {
    const today = "2026-12-16";
    expect(formatDueDateLabel("2026-12-16", false, today)).toBe("Today");
    expect(formatDueDateLabel("2026-12-17", false, today)).toBe("Tomorrow");
    expect(formatDueDateLabel("2026-12-14", false, today)).toContain("Overdue");
    expect(formatDueDateLabel("2026-12-14", true, today)).not.toContain(
      "Overdue"
    );
  });

  it("computes relative dates cleanly", () => {
    const base = new Date(2026, 11, 16);
    expect(addDaysIso(1, base)).toBe("2026-12-17");
    expect(addDaysIso(-2, base)).toBe("2026-12-14");
  });
});

describe("Password hashing", () => {
  it("hashes passwords with random per-user salt and never stores plain text", async () => {
    const raw = "SuperSecret123!";
    const hashA = await hashPassword(raw);
    const hashB = await hashPassword(raw);

    expect(hashA).not.toContain(raw);
    expect(hashA).not.toBe(hashB);
    expect(await verifyPassword(raw, hashA)).toBe(true);
    expect(await verifyPassword(raw, hashB)).toBe(true);
    expect(await verifyPassword("WrongPass123!", hashA)).toBe(false);
    expect(await verifyPassword(raw, null)).toBe(false);
  });
});

describe("Input validation schemas", () => {
  it("normalizes email and enforces password length on signup", () => {
    const ok = signupSchema.parse({
      email: "  USER@Example.COM ",
      password: "Password123",
      name: "  Sam  ",
    });
    expect(ok.email).toBe("user@example.com");
    expect(ok.name).toBe("Sam");

    expect(() =>
      signupSchema.parse({ email: "bad-email", password: "Password123" })
    ).toThrow();
    expect(() =>
      signupSchema.parse({ email: "a@b.com", password: "short" })
    ).toThrow();
  });

  it("rejects empty credentials and blank list/item titles", () => {
    expect(() => loginSchema.parse({ email: "", password: "" })).toThrow();
    expect(() => createListSchema.parse({ name: "   " })).toThrow();
    expect(() => createItemSchema.parse({ text: "   " })).toThrow();
    expect(() =>
      createItemSchema.parse({ text: "Valid", dueDate: "2026-99-99" })
    ).toThrow();
  });
});
