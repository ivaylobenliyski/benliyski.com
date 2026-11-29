/** Shared helpers for the password-protected team API routes (/api/hans/team/*). */
import { authorized } from "./auth";
import { db } from "./db";

export const TEAM_HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
export const tjson = (body: unknown, status = 200) => Response.json(body, { status, headers: TEAM_HEADERS });

/** Who is logged in (the Basic Auth user), for the change history. */
export function teamUser(req: Request): string {
  try {
    const h = req.headers.get("authorization") ?? "";
    return Buffer.from(h.slice(6), "base64").toString("utf8").split(":")[0] || "team";
  } catch {
    return "team";
  }
}

export function teamGuard(req: Request) {
  if (!authorized(req.headers.get("authorization"))) return { error: tjson({ error: "unauthorized" }, 401) } as const;
  const sb = db();
  if (!sb) return { error: tjson({ error: "storage not configured (SUPABASE_SERVICE_ROLE_KEY)" }, 503) } as const;
  return { sb } as const;
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const t = await req.text();
    return t.length > 200_000 ? {} : JSON.parse(t || "{}");
  } catch {
    return {};
  }
}
