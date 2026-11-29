import { ROUTE_LIMITS, validateRoute, type Route } from "@/lib/hans/routes";
import { invalidateSettings } from "@/lib/hans/settings";
import { readJson, teamGuard, teamUser, tjson } from "@/lib/hans/teamapi";

// Hans demo (university project) – routes (situation rules) for the Tuning tab. Password-protected.
export const dynamic = "force-dynamic";

const summary = (r: Partial<Route> | null) =>
  r ? `${r.enabled === false ? "[off] " : ""}${r.name}\nWhen: ${r.trigger}\nThen: ${r.action === "handoff" ? "hand off to a colleague" : "Hans answers"}${r.instruction ? ` – ${r.instruction}` : ""}` : null;

async function log(sb: NonNullable<ReturnType<typeof teamGuard>["sb"]>, by: string, before: Partial<Route> | null, after: Partial<Route> | null, note: string) {
  await sb.from("hans_settings_history").insert({ changed_by: by, field: "route", old_value: summary(before), new_value: summary(after), note });
  invalidateSettings();
}

export async function GET(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const { data, error } = await g.sb.from("hans_routes").select("*").order("sort").order("id");
  if (error) return tjson({ error: error.message }, 500);
  return tjson({ routes: data ?? [] });
}

export async function POST(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const { count } = await g.sb.from("hans_routes").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= ROUTE_LIMITS.count) return tjson({ error: `max ${ROUTE_LIMITS.count} routes` }, 400);
  const { route, errors } = validateRoute(await readJson(req));
  if (!route) return tjson({ error: errors.join("; ") }, 400);
  const by = teamUser(req);
  const { data, error } = await g.sb.from("hans_routes").insert({ ...route, updated_by: by }).select().single();
  if (error) return tjson({ error: error.message }, 500);
  await log(g.sb, by, null, data, "route added");
  return tjson({ route: data });
}

export async function PATCH(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const b = await readJson(req);
  const id = Number(b.id);
  const { data: cur } = await g.sb.from("hans_routes").select("*").eq("id", id).maybeSingle();
  if (!cur) return tjson({ error: "unknown route" }, 404);
  const { route, errors } = validateRoute({ ...cur, ...b });
  if (!route) return tjson({ error: errors.join("; ") }, 400);
  const by = teamUser(req);
  const { data, error } = await g.sb.from("hans_routes").update({ ...route, updated_at: new Date().toISOString(), updated_by: by }).eq("id", id).select().single();
  if (error) return tjson({ error: error.message }, 500);
  await log(g.sb, by, cur, data, b.enabled !== undefined && Object.keys(b).length <= 2 ? (route.enabled ? "route switched on" : "route switched off") : "route edited");
  return tjson({ route: data });
}

export async function DELETE(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const id = Number(new URL(req.url).searchParams.get("id"));
  const { data: cur } = await g.sb.from("hans_routes").select("*").eq("id", id).maybeSingle();
  if (!cur) return tjson({ error: "unknown route" }, 404);
  const { error } = await g.sb.from("hans_routes").delete().eq("id", id);
  if (error) return tjson({ error: error.message }, 500);
  await log(g.sb, teamUser(req), cur, null, "route deleted");
  return tjson({ ok: true });
}
