/** Saved test runs (hans_test_runs): the latest stored result per test, for the Tests tab after a reload. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TestResult } from "./types";

export type LatestResult = { result: TestResult; run_id: number; at: string };

export async function loadLatest(sb: SupabaseClient, runs = 40): Promise<LatestResult[]> {
  const { data } = await sb.from("hans_test_runs").select("id,created_at,results").order("created_at", { ascending: false }).limit(runs);
  const seen = new Map<string, LatestResult>();
  for (const run of (data ?? []) as { id: number; created_at: string; results: TestResult[] }[])
    for (const r of run.results ?? []) if (r?.id && !seen.has(r.id)) seen.set(r.id, { result: r, run_id: run.id, at: run.created_at });
  return [...seen.values()];
}
