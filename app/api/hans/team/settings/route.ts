import { getSettings, LIMITS, saveSettings, validateSettings } from "@/lib/hans/settings";
import { readJson, teamGuard, teamUser, tjson } from "@/lib/hans/teamapi";

// Hans demo (university project) – live settings for the Tuning tab. Password-protected (proxy.ts + check below).
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const { data: history } = await g.sb.from("hans_settings_history").select("*").order("changed_at", { ascending: false }).limit(50);
  return tjson({ settings: await getSettings(true), history: history ?? [] });
}

export async function POST(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const b = await readJson(req);
  const { settings, errors } = validateSettings(b);
  if (!settings) return tjson({ error: errors.join("; ") }, 400);
  const { error, changed } = await saveSettings(settings, teamUser(req), String(b.note ?? "").slice(0, LIMITS.note));
  if (error) return tjson({ error }, 500);
  return tjson({ ok: true, changed, settings: await getSettings(true) });
}
