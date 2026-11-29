import { toScenario, type CustomScenario } from "@/lib/hans/autotest/custom";
import { engineChecks } from "@/lib/hans/autotest/engine";
import { runScenario, SCENARIOS } from "@/lib/hans/autotest/scenarios";
import type { TestResult } from "@/lib/hans/autotest/types";
import { getSettings } from "@/lib/hans/settings";
import { readJson, teamGuard, teamUser, tjson } from "@/lib/hans/teamapi";

// Hans demo (university project) – auto tester for the Tuning tab. Password-protected.
// One live scenario per request (each makes real Claude calls), so no request runs too long.
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const runId = new URL(req.url).searchParams.get("run");
  if (runId) { // download one saved run (audit)
    const { data: run } = await g.sb.from("hans_test_runs").select("*").eq("id", Number(runId)).maybeSingle();
    if (!run) return tjson({ error: "not found" }, 404);
    return new Response(JSON.stringify(run, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="hans-test-run-${run.id}.json"`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
  }
  const { data } = await g.sb.from("hans_test_runs").select("id,created_at,run_by,settings,summary").order("created_at", { ascending: false }).limit(100);
  return tjson({ scenarios: SCENARIOS.map(({ id, title, goal, steps }) => ({ id, title, goal, steps })), runs: data ?? [] });
}

export async function POST(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const b = await readJson(req);
  if (b.action === "engine") return tjson({ results: await engineChecks() });
  if (b.action === "scenario") {
    let sc = SCENARIOS.find((x) => x.id === b.id);
    const m = /^custom-(\d+)$/.exec(String(b.id ?? ""));
    if (!sc && m) {
      const { data } = await g.sb.from("hans_test_scenarios").select("*").eq("id", Number(m[1])).maybeSingle();
      if (data) sc = toScenario(data as CustomScenario & { id: number });
    }
    if (!sc) return tjson({ error: "unknown scenario" }, 404);
    return tjson({ result: await runScenario(sc, await getSettings(true)) });
  }
  if (b.action === "save") {
    const results = (Array.isArray(b.results) ? b.results : []) as TestResult[];
    if (!results.length) return tjson({ error: "no results" }, 400);
    const summary = {
      passed: results.filter((r) => r.pass).length, failed: results.filter((r) => !r.pass).length, total: results.length,
      usd: Number(results.reduce((a, r) => a + (r.usd ?? 0), 0).toFixed(4)), kinds: [...new Set(results.map((r) => r.kind))],
    };
    const { data, error } = await g.sb.from("hans_test_runs").insert({ run_by: teamUser(req), settings: await getSettings(true), summary, results }).select("id").single();
    if (error) return tjson({ error: error.message }, 500);
    return tjson({ id: data.id, summary });
  }
  if (b.action === "load") {
    const { data } = await g.sb.from("hans_test_runs").select("*").eq("id", Number(b.id)).maybeSingle();
    return data ? tjson({ run: data }) : tjson({ error: "not found" }, 404);
  }
  return tjson({ error: "unknown action" }, 400);
}
