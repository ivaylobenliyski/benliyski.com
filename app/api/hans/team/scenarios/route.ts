import { CUSTOM_LIMITS, validateCustom } from "@/lib/hans/autotest/custom";
import { readJson, teamGuard, teamUser, tjson } from "@/lib/hans/teamapi";

// Hans demo (university project) – custom test scenarios for the Tuning tab. Password-protected.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const { data, error } = await g.sb.from("hans_test_scenarios").select("*").order("id");
  if (error) return tjson({ error: error.message }, 500);
  return tjson({ scenarios: data ?? [] });
}

export async function POST(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const { count } = await g.sb.from("hans_test_scenarios").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= CUSTOM_LIMITS.count) return tjson({ error: `max ${CUSTOM_LIMITS.count} custom scenarios` }, 400);
  const { scenario, errors } = validateCustom(await readJson(req));
  if (!scenario) return tjson({ error: errors.join("\n") }, 400);
  const { data, error } = await g.sb.from("hans_test_scenarios").insert({ ...scenario, updated_by: teamUser(req) }).select().single();
  if (error) return tjson({ error: error.message }, 500);
  return tjson({ scenario: data });
}

export async function PATCH(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const b = await readJson(req);
  const id = Number(b.id);
  const { data: cur } = await g.sb.from("hans_test_scenarios").select("*").eq("id", id).maybeSingle();
  if (!cur) return tjson({ error: "unknown scenario" }, 404);
  const { scenario, errors } = validateCustom({ ...cur, ...b });
  if (!scenario) return tjson({ error: errors.join("\n") }, 400);
  const { data, error } = await g.sb.from("hans_test_scenarios").update({ ...scenario, updated_at: new Date().toISOString(), updated_by: teamUser(req) }).eq("id", id).select().single();
  if (error) return tjson({ error: error.message }, 500);
  return tjson({ scenario: data });
}

export async function DELETE(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const id = Number(new URL(req.url).searchParams.get("id"));
  const { error } = await g.sb.from("hans_test_scenarios").delete().eq("id", id);
  if (error) return tjson({ error: error.message }, 500);
  return tjson({ ok: true });
}
