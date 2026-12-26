import { createHash } from "node:crypto";

/** Opens the public demo. It holds no secret, because the demo is the same for everyone. */
export const DEMO_COOKIE = "nexa-demo";

export const DEMO_READ_ONLY = "The demo is read-only. Sign in to add your own files.";

/** Tells visitors apart for the demo's limits, without storing their addresses. */
export function visitorId(headers: Headers) {
  // Vercel sets both itself, so they cannot be forged there. Elsewhere, only the total limit holds.
  const address =
    headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return createHash("sha256")
    .update(`${process.env.AUTH_SECRET ?? ""}:${address}`)
    .digest("hex")
    .slice(0, 32);
}
