import { ensureDb } from "@/db";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET() {
  try {
    await ensureDb();
    return jsonOk({ status: "ok", timestamp: Date.now() });
  } catch (err) {
    console.error("Health check failed:", err);
    return jsonError("Database unavailable.", 503);
  }
}
