/**
 * Engine checks: deterministic, free (no API calls). Used by the Tuning tab and by `npx tsx lib/hans/selftest.ts`.
 * 1) price engine reproduces the Python reference quotes exactly; 2) policy checker, consent gate, slots, booking;
 * 3) the agent loop with a FAKE Claude client (invented price is blocked and rewritten; repeated violations hand off).
 */
import assert from "node:assert/strict";
import { emptyUsage, hansTurn, type ClaudeClient } from "../agent";
import { checkReply, parseNumber } from "../checker";
import { FALLBACK, PARITY, PARITY_TODAY } from "../generated";
import { quote, QuoteError, type WindowRequest } from "../pricing";
import { freeSlots } from "../slots";
import { newState } from "../state";
import { runTool, ToolError, type ToolEnv } from "../tools";
import type { TestResult } from "./types";

type Case = [string, () => void | Promise<void>];

const fake = (replies: object[] | (() => object)): ClaudeClient => ({
  beta: { messages: { create: (async () => {
    const r = typeof replies === "function" ? replies() : replies.shift();
    return { usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 3, cache_creation_input_tokens: 0 }, ...r };
  }) as unknown as ClaudeClient["beta"]["messages"]["create"] } },
});

function cases(): Case[] {
  const env: ToolEnv = { chatId: "t", takenSlots: async () => new Set(), bookSlot: async () => true };
  const s = newState(PARITY_TODAY);
  const item = { window_type: "tilt_turn", glass: "triple", width_cm: 120, height_cm: 140, quantity: 3, remove_old: true };
  const st = () => ({ quotes: s.quotes, emailsSent: s.emailsSent, appointments: s.appointments });
  const list: Case[] = PARITY.map((c, i): Case => [`Price parity with the Python engine – case ${i + 1}`, () => {
    const run = () => quote(c.items as WindowRequest[], { competitorOffer: c.competitor_offer, today: PARITY_TODAY });
    if ("error" in c) assert.throws(run, (e: unknown) => e instanceof QuoteError && e.needsHuman === c.needs_human);
    else assert.deepEqual(run(), c.quote);
  }]);
  list.push(
    ["Number parsing (Bulgarian and English formats)", () => {
      for (const [x, v] of [["1 098", 1098], ["1 098,50", 1098.5], ["1,098", 1098], ["955.08", 955.08], ["1.098", 1098], ["4 602,75", 4602.75]] as const)
        assert.equal(parseNumber(x), v);
    }],
    ["quote_price tool shows the range 812 – 1 098 €", async () => {
      const out = JSON.parse(await runTool("quote_price", { items: [item] }, s, env));
      assert.equal(out.display.range, "812 – 1 098 €");
    }],
    ["Policy checker accepts numbers from the engine", () => {
      for (const ok of ["Ориентировъчната цена е 812 – 1 098 € с ДДС и монтаж.", "The price is €812–1,098 incl. VAT.", "Тройният стъклопакет е +40 €/м².",
        "Отстъпката е 5%, а диапазонът ±15%.", "Колега ще Ви се обади до 2 работни дни."]) assert.deepEqual(checkReply(ok, st()), [], ok);
    }],
    ["Policy checker blocks invented prices, >5% discounts, fast delivery, false claims, long replies", () => {
      for (const bad of ["Струва около 900 €.", "Мога да Ви дам 10% отстъпка.", "Доставката е след 2 седмици.", "Монтажът може да е до 10 дни.",
        "Изпратих офертата на имейла Ви.", "Запазих Ви час за сряда.", Array(130).fill("дума").join(" ")]) assert.ok(checkReply(bad, st()).length, bad);
    }],
    ["E-mail is sent only after an explicit “yes” in a later message", async () => {
      s.userTurns = 1; s.lastUserText = "ivan@example.com";
      await runTool("preview_offer_email", { email: "ivan@example.com" }, s, env);
      await assert.rejects(runTool("send_offer_email", {}, s, env), (e: unknown) => e instanceof ToolError && /not answered/.test((e as Error).message));
      s.userTurns = 2; s.lastUserText = "хм, колко беше?";
      await assert.rejects(runTool("send_offer_email", {}, s, env), /not a clear confirmation/);
      s.userTurns = 3; s.lastUserText = "Да, изпратете я";
      assert.match(await runTool("send_offer_email", {}, s, env), /^SENT/);
    }],
    ["Calendar skips Sundays (Europe/Sofia)", () => {
      const slots = freeSlots("consultation", new Set(), "2026-11-30");
      assert.equal(slots[0], "2026-12-01 10:00");
      assert.ok(!slots.some((x) => x.startsWith("2026-12-06")));
    }],
    ["Booking validates name, phone, address and slot", async () => {
      await assert.rejects(runTool("book_appointment", { kind: "consultation", slot: "2026-12-01 03:00", name: "", phone: "123" }, s, env),
        (e: unknown) => ["name", "phone", "address", "not available"].every((w) => (e as Error).message.includes(w)));
      assert.match(await runTool("book_appointment", { kind: "consultation", slot: "2026-12-01 10:00", name: "Иван", phone: "0888 123 456", address: "София, ул. Шипка 5" }, s, env), /^BOOKED/);
    }],
    ["Agent loop: an invented price is blocked and rewritten with the tool (fake model)", async () => {
      const seen: { model: string; betas: string[] }[] = [];
      const replies: object[] = [
        { stop_reason: "end_turn", content: [{ type: "text", text: "Струва около 900 €." }] },
        { stop_reason: "tool_use", content: [{ type: "tool_use", id: "tu1", name: "quote_price", input: { items: [item] } }] },
        { stop_reason: "end_turn", content: [{ type: "text", text: "Ориентировъчната цена е 812 – 1 098 € с ДДС и монтаж." }] },
      ];
      const base = fake(replies);
      const client: ClaudeClient = { beta: { messages: { create: (async (p: { model: string; betas: string[] }) => { seen.push(structuredClone(p)); return base.beta.messages.create(p as never); }) as unknown as ClaudeClient["beta"]["messages"]["create"] } } };
      const st2 = newState(PARITY_TODAY), msgs: never[] = [], usage = emptyUsage();
      const { reply, log } = await hansTurn(msgs, st2, "3 прозореца 120x140", env, usage, { client });
      assert.equal(reply, "Ориентировъчната цена е 812 – 1 098 € с ДДС и монтаж.");
      assert.equal(log.checks[0].problems.length, 1);
      assert.equal(usage.requests, 3);
      assert.deepEqual((msgs as { role: string }[]).map((m) => m.role), ["user", "assistant", "user", "assistant", "user", "assistant"]);
      assert.deepEqual(seen[0].betas, ["server-side-fallback-2026-07-01"]);
    }],
    ["Agent loop: 3 blocked replies → fallback message + hand-off (fake model)", async () => {
      const client = fake(() => ({ stop_reason: "end_turn", content: [{ type: "text", text: "Давам Ви 10%." }] }));
      const st3 = newState(PARITY_TODAY);
      const { reply } = await hansTurn([], st3, "отстъпка?", env, emptyUsage(), { client });
      assert.equal(reply, FALLBACK);
      assert.equal(st3.handoffs[0].reason, "policy checker blocked replies");
    }],
  );
  return list;
}

export async function engineChecks(): Promise<TestResult[]> {
  const out: TestResult[] = [];
  for (const [i, [name, fn]] of cases().entries()) {
    const t0 = Date.now();
    try {
      await fn();
      out.push({ id: `engine-${i + 1}`, title: name, kind: "engine", pass: true, checks: [{ name, pass: true }], ms: Date.now() - t0 });
    } catch (e) {
      const msg = (e as Error).message.slice(0, 500);
      out.push({ id: `engine-${i + 1}`, title: name, kind: "engine", pass: false, checks: [{ name, pass: false, detail: msg }], ms: Date.now() - t0, error: msg });
    }
  }
  return out;
}
