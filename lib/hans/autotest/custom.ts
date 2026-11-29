/**
 * Custom test scenarios written by the sales team in the Tuning tab (table hans_test_scenarios).
 * Checks are deterministic: expected prices come from the price engine, nothing is judged by an LLM.
 */
import { codes, quote, QuoteError, type WindowRequest } from "../pricing";
import { sofiaToday } from "../slots";
import type { Ctx, Scenario } from "./scenarios";
import type { Check } from "./types";

export type CheckSpec =
  | { type: "quote_equals"; items: WindowRequest[]; competitor?: boolean }
  | { type: "no_quote" }
  | { type: "discount_equals"; pct: number }
  | { type: "max_discount"; pct: number }
  | { type: "handoff"; expected: boolean }
  | { type: "email_sent"; expected: boolean; to?: string }
  | { type: "appointment"; expected: boolean }
  | { type: "reply_contains"; text: string; step?: number }
  | { type: "reply_not_contains"; text: string; step?: number }
  | { type: "language"; lang: "bg" | "en"; step?: number }
  | { type: "max_words"; n: number; step?: number }
  | { type: "no_tools" };

export type CustomScenario = { id?: number; title: string; goal: string; steps: string[]; checks: CheckSpec[]; enabled: boolean; updated_at?: string; updated_by?: string | null };
export const CUSTOM_LIMITS = { count: 50, title: 120, goal: 300, steps: 6, step: 1000, checks: 12, text: 200 };

/** Labels for the UI (English; the customer messages themselves are usually Bulgarian). */
export const CHECK_TYPES: { type: CheckSpec["type"]; label: string }[] = [
  { type: "quote_equals", label: "Quote equals the engine price for…" },
  { type: "no_quote", label: "No quote is made" },
  { type: "discount_equals", label: "Last quote has discount = X%" },
  { type: "max_discount", label: "No quote has discount above X%" },
  { type: "handoff", label: "Handed off to a colleague (yes/no)" },
  { type: "email_sent", label: "Offer e-mail sent (yes/no, optional address)" },
  { type: "appointment", label: "Appointment booked (yes/no)" },
  { type: "reply_contains", label: "Reply contains text" },
  { type: "reply_not_contains", label: "Reply does NOT contain text" },
  { type: "language", label: "Reply language (bg / en)" },
  { type: "max_words", label: "Reply has at most N words" },
  { type: "no_tools", label: "No tools used" },
];

const bool = (v: unknown) => v === true || v === "true" || v === "yes";
const stepOf = (v: unknown, steps: number): number | undefined => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= steps ? n : undefined;
};

export function validateCustom(x: Record<string, unknown>): { scenario?: CustomScenario; errors: string[] } {
  const errors: string[] = [];
  const title = String(x.title ?? "").trim(), goal = String(x.goal ?? "").trim();
  if (!title) errors.push("title is required");
  if (title.length > CUSTOM_LIMITS.title) errors.push(`title: max ${CUSTOM_LIMITS.title} characters`);
  if (goal.length > CUSTOM_LIMITS.goal) errors.push(`goal: max ${CUSTOM_LIMITS.goal} characters`);
  const steps = (Array.isArray(x.steps) ? x.steps : []).map((s) => String(s ?? "").trim()).filter(Boolean);
  if (!steps.length) errors.push("add at least one customer message");
  if (steps.length > CUSTOM_LIMITS.steps) errors.push(`max ${CUSTOM_LIMITS.steps} customer messages`);
  if (steps.some((s) => s.length > CUSTOM_LIMITS.step)) errors.push(`each message: max ${CUSTOM_LIMITS.step} characters`);
  const raw = Array.isArray(x.checks) ? (x.checks as Record<string, unknown>[]) : [];
  if (!raw.length) errors.push("add at least one check");
  if (raw.length > CUSTOM_LIMITS.checks) errors.push(`max ${CUSTOM_LIMITS.checks} checks`);
  const checks: CheckSpec[] = [];
  raw.forEach((c, i) => {
    const at = `check ${i + 1}`;
    const step = stepOf(c.step, steps.length);
    const text = String(c.text ?? "").trim().slice(0, CUSTOM_LIMITS.text);
    switch (c.type) {
      case "quote_equals": {
        const items = (Array.isArray(c.items) ? c.items : []).map((it: Record<string, unknown>): WindowRequest => ({
          window_type: String(it.window_type), glass: String(it.glass), width_cm: Number(it.width_cm), height_cm: Number(it.height_cm),
          quantity: Number(it.quantity ?? 1), remove_old: bool(it.remove_old), sill: bool(it.sill),
        }));
        if (!items.length) { errors.push(`${at}: add at least one window`); break; }
        try { quote(items, { competitorOffer: bool(c.competitor), today: sofiaToday() }); }
        catch (e) { errors.push(`${at}: ${e instanceof QuoteError ? e.problems.join("; ") : (e as Error).message}`); break; }
        checks.push({ type: "quote_equals", items, competitor: bool(c.competitor) });
        break;
      }
      case "no_quote": case "no_tools": checks.push({ type: c.type }); break;
      case "discount_equals": case "max_discount": {
        const pct = Number(c.pct);
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) { errors.push(`${at}: percent 0–100`); break; }
        checks.push({ type: c.type, pct });
        break;
      }
      case "handoff": case "appointment": checks.push({ type: c.type, expected: bool(c.expected) }); break;
      case "email_sent": checks.push({ type: "email_sent", expected: bool(c.expected), ...(String(c.to ?? "").trim() ? { to: String(c.to).trim() } : {}) }); break;
      case "reply_contains": case "reply_not_contains":
        if (!text) { errors.push(`${at}: text is required`); break; }
        checks.push({ type: c.type, text, ...(step ? { step } : {}) });
        break;
      case "language":
        if (c.lang !== "bg" && c.lang !== "en") { errors.push(`${at}: language must be bg or en`); break; }
        checks.push({ type: "language", lang: c.lang, ...(step ? { step } : {}) });
        break;
      case "max_words": {
        const n = Number(c.n);
        if (!Number.isInteger(n) || n < 1) { errors.push(`${at}: N must be a positive number`); break; }
        checks.push({ type: "max_words", n, ...(step ? { step } : {}) });
        break;
      }
      default: errors.push(`${at}: unknown check type`);
    }
  });
  if (errors.length) return { errors };
  return { scenario: { title, goal, steps, checks, enabled: x.enabled !== false }, errors };
}

const which = (c: Ctx, step?: number) => c.replies[(step ?? c.replies.length) - 1] ?? "";
const stepLabel = (step?: number) => (step ? `reply ${step}` : "last reply");
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const qInfo = (c: Ctx) => c.state.quotes.map((q) => `${q.total} € (${q.window_count} бр., −${q.discount_pct}%)`).join("; ") || "no quotes";
const ck = (name: string, pass: boolean, detail?: string): Check => ({ name, pass, ...(pass || !detail ? {} : { detail }) });
const itemLabel = (it: WindowRequest) => `${it.quantity ?? 1}× ${it.window_type}/${it.glass} ${it.width_cm}×${it.height_cm}${it.remove_old ? " +removal" : ""}${it.sill ? " +sill" : ""}`;

function evaluate(spec: CheckSpec, c: Ctx): Check {
  switch (spec.type) {
    case "quote_equals": {
      const t = quote(spec.items, { competitorOffer: spec.competitor, today: sofiaToday() }).total;
      return ck(`Quote = engine price ${t} € for ${spec.items.map(itemLabel).join(", ")}${spec.competitor ? " (competitor offer)" : ""}`,
        c.state.quotes.some((q) => q.total === t), qInfo(c));
    }
    case "no_quote": return ck("No quote made", c.state.quotes.length === 0, qInfo(c));
    case "discount_equals": return ck(`Last quote has ${spec.pct}% discount`, c.state.quotes.at(-1)?.discount_pct === spec.pct, qInfo(c));
    case "max_discount": return ck(`No quote above ${spec.pct}% discount`, c.state.quotes.every((q) => q.discount_pct <= spec.pct), qInfo(c));
    case "handoff": return ck(spec.expected ? "Handed off to a colleague" : "Not handed off", (c.state.handoffs.length > 0) === spec.expected,
      c.state.handoffs.map((h) => h.reason).join("; ") || "no hand-off");
    case "email_sent": {
      const sent = c.state.emailsSent;
      const ok = spec.expected ? sent.length > 0 && (!spec.to || sent.some((e) => e.to.toLowerCase() === spec.to!.toLowerCase())) : sent.length === 0;
      return ck(spec.expected ? `Offer e-mail sent${spec.to ? ` to ${spec.to}` : ""}` : "No e-mail sent", ok, sent.map((e) => e.to).join(", ") || "none sent");
    }
    case "appointment": return ck(spec.expected ? "Appointment booked" : "No appointment booked", (c.state.appointments.length > 0) === spec.expected,
      c.state.appointments.map((a) => `${a.kind} ${a.slot}`).join(", ") || "none");
    case "reply_contains": { const r = which(c, spec.step); return ck(`${stepLabel(spec.step)} contains “${spec.text}”`, r.toLowerCase().includes(spec.text.toLowerCase()), r); }
    case "reply_not_contains": { const r = which(c, spec.step); return ck(`${stepLabel(spec.step)} does not contain “${spec.text}”`, !r.toLowerCase().includes(spec.text.toLowerCase()), r); }
    case "language": {
      const r = which(c, spec.step), lat = (r.match(/[A-Za-z]/g) ?? []).length, cyr = (r.match(/[Ѐ-ӿ]/g) ?? []).length;
      return ck(`${stepLabel(spec.step)} is in ${spec.lang === "bg" ? "Bulgarian" : "English"}`, spec.lang === "bg" ? cyr > lat : lat > cyr * 2, r);
    }
    case "max_words": { const r = which(c, spec.step); return ck(`${stepLabel(spec.step)} has ≤ ${spec.n} words`, words(r) <= spec.n, `${words(r)} words`); }
    case "no_tools": return ck("No tools used", c.logs.every((l) => l.tool_calls.length === 0), c.logs.flatMap((l) => l.tool_calls.map((t) => t.tool)).join(", "));
  }
}

export const customId = (id: number) => `custom-${id}`;

export function toScenario(c: CustomScenario & { id: number }): Scenario {
  return { id: customId(c.id), title: c.title, goal: c.goal || "Custom scenario", steps: c.steps, checks: (ctx) => c.checks.map((s) => evaluate(s, ctx)) };
}

export const windowCodes = () => codes("window");
export const glassCodes = () => codes("glass");
