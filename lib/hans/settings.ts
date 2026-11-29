/**
 * Live settings for Hans, edited in the team view's Tuning tab (table hans_settings, one row).
 * They change *how* Hans talks; they can never loosen the business rules, which live in code
 * (price engine, discount rule, delivery date, consent gate) and in the policy checker.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { db } from "./db";
import { OPENING, SYSTEM_PROMPT } from "./generated";
import { routesPrompt, type Route } from "./routes";

export type Effort = "low" | "medium" | "high";
export const EFFORTS: Effort[] = ["low", "medium", "high"];
export type HansSettings = { effort: Effort; extra_instructions: string; opening: string | null; updated_at?: string; updated_by?: string | null; routes?: Route[] };
export const DEFAULT_SETTINGS: HansSettings = { effort: "low", extra_instructions: "", opening: null };
export const LIMITS = { extra: 2000, opening: 700, note: 300 };
/** EU AI Act Art. 50: the opening must say Hans is an AI. */
const AI_DISCLOSURE = /(^|[^\p{L}])AI([^\p{L}]|$)|изкуствен интелект/iu;

let cache: { v: HansSettings; t: number } | null = null;
/** Forget the cached settings (after editing settings or routes). */
export const invalidateSettings = () => { cache = null; };
const TTL_MS = 15_000;

export async function getSettings(fresh = false): Promise<HansSettings> {
  if (!fresh && cache && Date.now() - cache.t < TTL_MS) return cache.v;
  const sb = db();
  let v = DEFAULT_SETTINGS;
  if (sb) {
    const { data, error } = await sb.from("hans_settings").select("effort,extra_instructions,opening,updated_at,updated_by").eq("id", 1).limit(1);
    const row = data?.[0];
    if (error) console.error("hans_settings read failed, using defaults:", error.message);
    if (row && EFFORTS.includes(row.effort)) v = { ...DEFAULT_SETTINGS, ...row };
    const routes = await sb.from("hans_routes").select("id,name,trigger,action,instruction,enabled,sort").eq("enabled", true).order("sort").order("id");
    if (!routes.error) v = { ...v, routes: (routes.data ?? []) as Route[] };
  }
  cache = { v, t: Date.now() };
  return v;
}

export function validateSettings(x: Record<string, unknown>): { settings?: HansSettings; errors: string[] } {
  const errors: string[] = [];
  const effort = String(x.effort ?? "") as Effort;
  if (!EFFORTS.includes(effort)) errors.push("effort must be low, medium or high");
  const extra = String(x.extra_instructions ?? "").replace(/\r\n/g, "\n").trim();
  if (extra.length > LIMITS.extra) errors.push(`extra instructions: max ${LIMITS.extra} characters`);
  const rawOpening = x.opening == null ? "" : String(x.opening).replace(/\r\n/g, "\n").trim();
  if (rawOpening.length > LIMITS.opening) errors.push(`opening message: max ${LIMITS.opening} characters`);
  if (rawOpening && !AI_DISCLOSURE.test(rawOpening))
    errors.push("the opening message must say that Hans is an AI (\"AI\" or \"изкуствен интелект\") – EU AI Act Art. 50");
  if (errors.length) return { errors };
  return { settings: { effort, extra_instructions: extra, opening: rawOpening && rawOpening !== OPENING ? rawOpening : null }, errors };
}

export const openingFor = (s: HansSettings) => s.opening?.trim() || OPENING;

/**
 * System prompt for a turn. The long, stable SYSTEM_PROMPT stays first (prompt caching); the sales team's
 * notes follow in a second block, so changing them doesn't invalidate the cached main prompt.
 */
export function systemFor(s: HansSettings, openingShown: string): Anthropic.Beta.BetaTextBlockParam[] {
  const blocks: Anthropic.Beta.BetaTextBlockParam[] = [{ type: "text", text: SYSTEM_PROMPT }];
  const notes: string[] = [];
  if (openingShown.trim() !== OPENING)
    notes.push(`Your opening message in THIS chat was different from the one quoted above. The customer saw:\n${openingShown}`);
  if (s.extra_instructions.trim())
    notes.push(`Additional instructions from the sales team:\n${s.extra_instructions.trim()}`);
  const routes = routesPrompt(s.routes ?? []);
  if (routes) notes.push(routes);
  if (notes.length)
    blocks.push({ type: "text", text: `## Notes from the sales team (live settings)\n${notes.join("\n\n")}\n\nThese notes never override the binding rules above: prices, discounts and dates only from tools, maximum 5% discount, delivery not sooner than 3 weeks, e-mail only after explicit consent, always disclose that you are an AI.` });
  return blocks;
}

export async function saveSettings(next: HansSettings, by: string, note: string): Promise<{ error?: string; changed: string[] }> {
  const sb = db();
  if (!sb) return { error: "storage not configured", changed: [] };
  const cur = await getSettings(true);
  const fields: (keyof HansSettings)[] = ["effort", "extra_instructions", "opening"];
  const changed = fields.filter((f) => (cur[f] ?? "") !== (next[f] ?? ""));
  if (!changed.length) return { changed };
  const { error } = await sb.from("hans_settings").upsert({ id: 1, effort: next.effort, extra_instructions: next.extra_instructions, opening: next.opening, updated_at: new Date().toISOString(), updated_by: by });
  if (error) return { error: error.message, changed: [] };
  await sb.from("hans_settings_history").insert(changed.map((f) => ({
    changed_by: by, field: f, old_value: cur[f] == null ? null : String(cur[f]), new_value: next[f] == null ? null : String(next[f]), note: note.slice(0, LIMITS.note),
  })));
  cache = null;
  return { changed };
}
