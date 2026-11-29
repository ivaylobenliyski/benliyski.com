# Hans – AI offer assistant demo (university project)

Live prototype of **Hans**, the AI offer assistant of **AluPlast Demo**, a *fictional* PVC-window company
(university case study). Source of truth, docs and evals: `ivaylobenliyski/University` →
`projects/aluplast_demo/`.

**URL:** `https://benliyski.com/hans` – behind the browser's login prompt (HTTP Basic Auth, `proxy.ts`), with the
user name and password from `HANS_USER` / `HANS_PASSWORD`. If either is unset, nobody gets in. The pages are
`noindex`, send no Referer, are not in the sitemap or nav, and Google Analytics is switched off on them.
Sales-team view: `/hans/team` (leads, appointments, e-mailed offers, hand-offs, feedback, token cost).

## Setup (once)
1. **Supabase:** run `supabase/hans_demo.sql` in the SQL editor (3 tables, RLS on, no public policies).
2. **Vercel environment variables** (Production + Preview):
   | Variable | Value |
   |---|---|
   | `HANS_USER` / `HANS_PASSWORD` | the login for `/hans` |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project settings → API → service_role key (server-only, never `NEXT_PUBLIC_`) |
   | `ANTHROPIC_API_KEY` | already set for the Telegram bot |
   | `HANS_MODEL` *(optional)* | default `claude-opus-5-5` |
   | `HANS_DAILY_CHATS` *(optional)* | max new conversations per 24 h, default 100 |
3. Redeploy, open `/hans`.

## How it works
- `generated.ts` – price list, rules, Hans's system prompt + knowledge base, fixed texts and parity cases,
  **generated** from the University repo: `python projects/aluplast_demo/export_web.py <path>/lib/hans/generated.ts`.
- `pricing.ts` – deterministic price engine (integer cents); must match the Python reference exactly.
- `tools.ts` – quote, e-mail preview/send (consent gate), slots, booking, contact, hand-off.
- `checker.ts` – policy checker run on every reply (prices only from the engine, max 5%, ≥3 weeks delivery,
  no false "sent/booked" claims, short replies). Blocked drafts are rewritten; after 3 failures → hand-off.
- `agent.ts` – Claude tool loop (Opus 5.5, effort `low`, prompt caching, server-side refusal fallback).
  History is append-only.
- Offer e-mails are **not really sent** – they appear in the team view (demo outbox).

## Test
```bash
npx tsx lib/hans/selftest.ts   # parity with the Python engine + checker, consent gate, agent loop (no API calls)
```

## Conversation viewer (sales team)

- `/hans/team/chats`: every stored conversation, 50 per page. Filters: words (all must appear in the transcript, the chat id or the contact), outcome, 👍/👎 feedback, date range (Sofia time), checker blocks, tool failures, hand-offs.
- `/hans/team/chats/<id>`: transcript per turn, with that turn's tool calls (input/output), blocked drafts plus checker problems and the corrected reply, tokens and cost, feedback, contact, quotes/e-mails/appointments/hand-offs and the raw model history.
- `/api/hans/team/export?format=json|csv&<same filters>` or `?id=<chat>`: JSON gives full chat records; CSV gives one row per customer turn. Exports include contact data (fictional in the demo; retention is 2 years, see `supabase/hans_demo.sql`).
- Everything is behind the Basic Auth in `proxy.ts`, re-checked in each page/route, `noindex` and `no-store`. Shared logic lives in `lib/hans/review.ts`.

## Tuning tab (`/hans/team/tuning`)
Run `supabase/hans_tuning.sql` once (after `hans_demo.sql`). Four parts:
- **Live settings** (`hans_settings`): effort (low/medium/high), extra instructions (max 2,000 chars) and the opening
  message (must disclose that Hans is an AI). Applied from the next message (cached ~15 s). The extra instructions go in a
  second system block after the cached main prompt; they cannot loosen the rules, which are enforced in code + the checker.
- **Flags** (`hans_flags`): "🚩 Flag for tuning" box on every conversation page; open/fixed/won't-fix list in the tab.
- **Tests**: *Engine checks* (free, same as `npx tsx lib/hans/selftest.ts`) and 11 *live scenarios* with the real model
  (`lib/hans/autotest/scenarios.ts`, ~$0.15 each), run in memory – nothing is written to the chats or the calendar. Expected
  prices come from the price engine. Every run is saved (`hans_test_runs`).
- **History** (`hans_settings_history`, `hans_test_runs`): every settings change with before/after, who and why, with
  one-click Undo; past test runs with the settings they used.

**Routes** (Live settings, table `hans_routes`, SQL `supabase/hans_routes_tests.sql`): situation rules – name, *when*, and
either "Hans answers following these instructions" or "hand off to a colleague". Enabled routes are added to the live-notes
system block from the next message; every add/edit/switch/delete is logged in History.

**Custom test scenarios** (Tests → "+ New test scenario", table `hans_test_scenarios`): title, goal, 1–6 customer messages
and deterministic checks (quote = engine price for given windows, no quote, discount = / ≤ X%, hand-off, e-mail sent, appointment,
reply contains / does not contain, language, max words, no tools). They run next to the built-in scenarios and in "Run all".

New rules, knowledge or tools still go through the University repo (`agents/hans/agent.md`, `knowledge/`) and `export_web.py`.
