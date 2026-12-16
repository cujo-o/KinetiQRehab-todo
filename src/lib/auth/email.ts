import nodemailer from "nodemailer";

export interface ResetEmailPayload {
  to: string;
  name: string;
  resetUrl: string;
}

export interface EmailSendResult {
  delivery: "resend" | "smtp" | "console";
}

// Dev/test helper only — never returned to clients in production.
const lastDevResetLinks = new Map<string, string>();

export function getLastDevResetLink(email: string): string | undefined {
  return lastDevResetLinks.get(email.toLowerCase());
}

export function clearDevResetLinks(): void {
  lastDevResetLinks.clear();
}

function buildResetHtml(name: string, resetUrl: string): string {
  const safeName = name.replace(/[<>&"']/g, "");
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; color: #18181b;">
      <p style="font-size: 14px; font-weight: 600; letter-spacing: -0.01em; margin: 0 0 24px;">KinetiQRehab-todo</p>
      <h1 style="font-size: 20px; font-weight: 600; margin: 0 0 12px; letter-spacing: -0.02em;">Reset your password</h1>
      <p style="font-size: 14px; line-height: 1.6; color: #52525b; margin: 0 0 24px;">
        Hi ${safeName || "there"}, we received a request to reset your KinetiQRehab-todo password. Click the button below to choose a new password. This link expires in 30 minutes.
      </p>
      <a href="${resetUrl}" style="display: inline-block; background: #18181b; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 500; padding: 10px 18px; border-radius: 8px;">
        Reset password
      </a>
      <p style="font-size: 12px; line-height: 1.6; color: #71717a; margin: 24px 0 0;">
        If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  `.trim();
}

export async function sendPasswordResetEmail(
  payload: ResetEmailPayload
): Promise<EmailSendResult> {
  const { to, name, resetUrl } = payload;
  const from =
    process.env.EMAIL_FROM?.trim() ||
    "KinetiQRehab-todo <no-reply@kinetiqrehab.local>";
  const subject = "Reset your KinetiQRehab-todo password";
  const text = `Hi ${name || "there"},\n\nReset your KinetiQRehab-todo password using this link (expires in 30 minutes):\n${resetUrl}\n\nIf you didn't request this, you can ignore this email.`;
  const html = buildResetHtml(name, resetUrl);

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Resend API error (${res.status}): ${body}`);
    }
    return { delivery: "resend" };
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  if (smtpHost) {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS || "",
          }
        : undefined,
    });
    await transporter.sendMail({ from, to, subject, text, html });
    return { delivery: "smtp" };
  }

  // Local / preview fallback when no email provider is configured
  lastDevResetLinks.set(to.toLowerCase(), resetUrl);
  if (process.env.NODE_ENV !== "test") {
    console.info(`\n[KinetiQRehab-todo Password Reset] To: ${to}\nReset URL: ${resetUrl}\n`);
  }
  return { delivery: "console" };
}
