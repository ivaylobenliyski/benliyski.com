"use client";

import Link from "next/link";
import { useState } from "react";
import type { LatestResult } from "@/lib/hans/autotest/log";
import type { TestResult } from "@/lib/hans/autotest/types";
import type { HansSettings } from "@/lib/hans/settings";
import { RoutesSection, ScenarioEditor, type Catalog, type CustomRow, type RouteRow } from "./Editors";
import t from "./Tuning.module.css";

type HistoryRow = { id: number; changed_at: string; changed_by: string | null; field: string; old_value: string | null; new_value: string | null; note: string | null };
type Flag = { id: number; chat_id: string; turn: number | null; note: string; status: string; resolution: string | null; created_at: string; resolved_at: string | null };
type RunRow = { id: number; created_at: string; run_by: string | null; settings: Partial<HansSettings>; summary: { passed?: number; failed?: number; total?: number; usd?: number; kinds?: string[] } };
type ScenarioInfo = { id: string; title: string; goal: string; steps: string[] };

const TABS = [["settings", "Live settings"], ["flags", "Flags"], ["tests", "Tests"], ["history", "History"]] as const;
const FIELD_LABEL: Record<string, string> = { effort: "Effort", extra_instructions: "Extra instructions", opening: "Opening message", route: "Route" };
const when = (iso: string | null | undefined) => { const d = iso ? new Date(iso) : null; return d && !isNaN(+d) ? d.toLocaleString("sv-SE", { timeZone: "Europe/Sofia" }).slice(0, 16) : "–"; };
const EST_PER_SCENARIO = 0.15; // rough USD per live scenario at effort low (see cost-analysis)

async function api(path: string, method: string, body?: unknown) {
  const r = await fetch(`/api/hans/team/${path}`, {
    method, credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
  return data;
}

export default function TuningClient(props: {
  initialTab: string; settings: HansSettings; defaultOpening: string; limits: { extra: number; opening: number; note: number };
  history: HistoryRow[]; flags: Flag[]; runs: RunRow[]; scenarios: ScenarioInfo[];
  routes: RouteRow[]; customs: CustomRow[]; catalog: Catalog; latest: LatestResult[];
}) {
  const [tab, setTab] = useState<string>(TABS.some(([k]) => k === props.initialTab) ? props.initialTab : "settings");
  const [settings, setSettings] = useState(props.settings);
  const [history, setHistory] = useState(props.history);
  const [runs, setRuns] = useState(props.runs);
  const [results, setResults] = useState<TestResult[]>(props.latest.map((l) => l.result));
  const [shownRun, setShownRun] = useState<string>(props.latest.length ? "Latest saved result of each test" : "");
  const [meta, setMeta] = useState<Record<string, string>>(
    Object.fromEntries(props.latest.map((l) => [l.result.id, `last run #${l.run_id} · ${when(l.at)}`])));
  const viewRun = async (id: number) => {
    const d = await api("tests", "POST", { action: "load", id });
    setResults(d.run.results); setShownRun(`Saved run #${id} · ${when(d.run.created_at)}`);
    setMeta(Object.fromEntries((d.run.results as TestResult[]).map((r) => [r.id, `run #${id} · ${when(d.run.created_at)}`])));
    go("tests");
  };

  const go = (k: string) => {
    setTab(k);
    const u = new URL(location.href); u.searchParams.set("tab", k); window.history.replaceState(null, "", u);
  };

  async function reloadSettings() {
    const d = await api("settings", "GET");
    setSettings(d.settings); setHistory(d.history);
  }
  async function reloadRuns() {
    const d = await api("tests", "GET");
    setRuns(d.runs);
  }

  return (
    <>
      <nav className={t.tabs} aria-label="Tuning sections">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" className={`${t.tab} ${tab === k ? t.tabOn : ""}`} aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}>{label}</button>
        ))}
      </nav>
      {tab === "settings" && (<>
        <SettingsTab settings={settings} defaultOpening={props.defaultOpening} limits={props.limits} onSaved={reloadSettings} goTests={() => go("tests")} />
        <RoutesSection initial={props.routes} onChanged={() => { reloadSettings().catch(() => {}); }} />
      </>)}
      {tab === "flags" && <FlagsTab initial={props.flags} />}
      {tab === "tests" && (
        <TestsTab scenarios={props.scenarios} customsInitial={props.customs} catalog={props.catalog} results={results} setResults={setResults}
          shownRun={shownRun} setShownRun={setShownRun} settings={settings} onSaved={reloadRuns}
          meta={meta} setMeta={setMeta} runs={runs} onView={viewRun} />
      )}
      {tab === "history" && (
        <HistoryTab history={history} runs={runs} settings={settings} onRestored={reloadSettings}
          onView={viewRun} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ live settings */
function SettingsTab({ settings, defaultOpening, limits, onSaved, goTests }: {
  settings: HansSettings; defaultOpening: string; limits: { extra: number; opening: number; note: number }; onSaved: () => Promise<void>; goTests: () => void;
}) {
  const [effort, setEffort] = useState(settings.effort);
  const [extra, setExtra] = useState(settings.extra_instructions);
  const [opening, setOpening] = useState(settings.opening ?? defaultOpening);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setBusy(true); setMsg(null);
    try {
      const d = await api("settings", "POST", { effort, extra_instructions: extra, opening: opening.trim() === defaultOpening.trim() ? null : opening, note });
      setMsg({ ok: true, text: d.changed.length ? `Saved: ${d.changed.map((f: string) => FIELD_LABEL[f] ?? f).join(", ")}. Hans uses it from the next message (within ~15 s).` : "Nothing changed." });
      setNote("");
      await onSaved();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally { setBusy(false); }
  }

  return (
    <div className={t.card}>
      <h3>Live settings</h3>
      <p className={t.kv}>These change how Hans talks, immediately, without a code change. They cannot loosen the business rules: prices, the 5% discount rule,
        the 3-week delivery minimum and e-mail consent are enforced in code and by the policy checker, whatever you write here.
        {settings.updated_at && <> Last change: {when(settings.updated_at)}{settings.updated_by ? ` by ${settings.updated_by}` : ""}.</>}</p>

      <label className={t.field}>
        <span>Effort</span>
        <small>How carefully the model thinks before answering. <b>low</b> = fastest and cheapest (default) · <b>medium</b> = more careful, slower · <b>high</b> = slowest, most expensive.</small>
        <select value={effort} onChange={(e) => setEffort(e.target.value as HansSettings["effort"])}>
          <option value="low">low</option><option value="medium">medium</option><option value="high">high</option>
        </select>
      </label>

      <label className={t.field}>
        <span>Extra instructions for Hans</span>
        <small>Added after Hans&apos;s main instructions, e.g. &quot;Always mention that the measurement visit is free.&quot; or &quot;Recommend triple glazing for houses in the mountains.&quot; ({extra.length}/{limits.extra})</small>
        <textarea maxLength={limits.extra} value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="(none)" />
      </label>

      <label className={t.field}>
        <span>Opening message</span>
        <small>The first message of every new chat. It must say that Hans is an AI (&quot;AI&quot; or &quot;изкуствен интелект&quot;) – EU AI Act Art. 50. ({opening.length}/{limits.opening})</small>
        <textarea maxLength={limits.opening} value={opening} onChange={(e) => setOpening(e.target.value)} />
      </label>
      <p><button type="button" className={`${t.secondary} ${t.small}`} onClick={() => setOpening(defaultOpening)}>Reset opening to default</button></p>

      <label className={t.field}>
        <span>Why are you changing this? <small>(saved in the history)</small></span>
        <input maxLength={limits.note} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. customers did not know the visit is free" />
      </label>

      <div className={t.row}>
        <button type="button" className={t.primary} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save settings"}</button>
        <button type="button" className={t.secondary} onClick={goTests}>Run tests →</button>
      </div>
      {msg && <p className={msg.ok ? t.msgOk : t.msgErr} role="status">{msg.text}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ flags */
function FlagsTab({ initial }: { initial: Flag[] }) {
  const [flags, setFlags] = useState(initial);
  const [show, setShow] = useState<"open" | "all">("open");
  const [err, setErr] = useState("");
  const list = flags.filter((f) => show === "all" || f.status === "open");

  async function update(f: Flag, status: string, resolution: string) {
    setErr("");
    try {
      await api("flags", "PATCH", { id: f.id, status, resolution });
      setFlags((cur) => cur.map((x) => (x.id === f.id ? { ...x, status, resolution, resolved_at: status === "open" ? null : new Date().toISOString() } : x)));
    } catch (e) { setErr((e as Error).message); }
  }

  return (
    <div className={t.card}>
      <h3>Flagged conversations</h3>
      <p className={t.kv}>Flag a bad answer with the <b>🚩 Flag for tuning</b> box on any <Link href="/hans/team/chats">conversation</Link>. Fix it here with the live settings,
        or – for new rules, knowledge or tools – hand the flag to the tuning chat; then mark it fixed.</p>
      <div className={t.row}>
        <label className={t.kv}>Show <select className={t.status} value={show} onChange={(e) => setShow(e.target.value as "open" | "all")}><option value="open">open</option><option value="all">all</option></select></label>
        <span className={t.kv}>{flags.filter((f) => f.status === "open").length} open · {flags.length} total</span>
      </div>
      {err && <p className={t.msgErr}>{err}</p>}
      {list.length === 0 ? <p className={t.kv}>No {show === "open" ? "open " : ""}flags.</p> : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead><tr><th style={th}>Flagged</th><th style={th}>Chat</th><th style={th}>Note</th><th style={th}>Status</th><th style={th}>Resolution</th></tr></thead>
            <tbody>{list.map((f) => <FlagRow key={f.id} f={f} onSave={update} />)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
const th: React.CSSProperties = { textAlign: "left", borderBottom: "1px solid #dde4ea", padding: 6, background: "#eef5f9" };
const td: React.CSSProperties = { borderBottom: "1px solid #dde4ea", padding: 6, verticalAlign: "top" };

function FlagRow({ f, onSave }: { f: Flag; onSave: (f: Flag, status: string, resolution: string) => Promise<void> }) {
  const [status, setStatus] = useState(f.status);
  const [res, setRes] = useState(f.resolution ?? "");
  const dirty = status !== f.status || res !== (f.resolution ?? "");
  return (
    <tr>
      <td style={td}>{when(f.created_at)}</td>
      <td style={td}><Link href={`/hans/team/chats/${f.chat_id}`}>{f.chat_id}</Link>{f.turn ? ` · msg ${f.turn}` : ""}</td>
      <td style={{ ...td, whiteSpace: "pre-wrap" }}>{f.note}</td>
      <td style={td}><select className={t.status} value={status} onChange={(e) => setStatus(e.target.value)}><option value="open">open</option><option value="fixed">fixed</option><option value="wontfix">won&apos;t fix</option></select></td>
      <td style={td}>
        <input className={t.status} style={{ width: "100%" }} value={res} onChange={(e) => setRes(e.target.value)} placeholder="what was changed" />
        {dirty && <button type="button" className={`${t.primary} ${t.small}`} style={{ marginTop: 4 }} onClick={() => onSave(f, status, res)}>Save</button>}
      </td>
    </tr>
  );
}

/* ------------------------------------------------------------------ tests */
function TestsTab({ scenarios: builtIn, customsInitial, catalog, results, setResults, shownRun, setShownRun, settings, onSaved, meta, setMeta, runs, onView }: {
  scenarios: ScenarioInfo[]; customsInitial: CustomRow[]; catalog: Catalog; results: TestResult[]; setResults: React.Dispatch<React.SetStateAction<TestResult[]>>;
  shownRun: string; setShownRun: (s: string) => void; settings: HansSettings; onSaved: () => Promise<void>;
  meta: Record<string, string>; setMeta: React.Dispatch<React.SetStateAction<Record<string, string>>>; runs: RunRow[]; onView: (id: number) => Promise<void>;
}) {
  const [running, setRunning] = useState<string>("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [customs, setCustoms] = useState(customsInitial);
  const [editing, setEditing] = useState<CustomRow | "new" | null>(null);
  const scenarios: (ScenarioInfo & { custom?: CustomRow })[] = [
    ...builtIn,
    ...customs.map((c) => ({ id: `custom-${c.id}`, title: c.title, goal: c.goal || "Custom scenario", steps: c.steps, custom: c })),
  ];
  const runnable = scenarios.filter((s) => !s.custom || s.custom.enabled);

  async function removeCustom(c: CustomRow) {
    if (!confirm(`Delete the test scenario “${c.title}”?`)) return;
    try { await api(`scenarios?id=${c.id}`, "DELETE"); setCustoms((cur) => cur.filter((x) => x.id !== c.id)); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }

  const upsert = (r: TestResult) => { setResults((cur) => [...cur.filter((x) => x.id !== r.id), r]); setMeta((m) => ({ ...m, [r.id]: "just now (this session)" })); };

  async function save(list: TestResult[]) {
    try {
      const d = await api("tests", "POST", { action: "save", results: list });
      setMsg({ ok: true, text: `Saved as run #${d.id}: ${d.summary.passed}/${d.summary.total} passed · $${d.summary.usd.toFixed(3)}` });
      await onSaved();
    } catch (e) { setMsg({ ok: false, text: `Could not save the run: ${(e as Error).message}` }); }
  }

  async function runEngine() {
    setRunning("engine"); setMsg(null); setShownRun("This session");
    try {
      const d = await api("tests", "POST", { action: "engine" });
      setResults((cur) => [...cur.filter((x) => x.kind !== "engine"), ...d.results]);
      setMeta((m) => ({ ...m, ...Object.fromEntries((d.results as TestResult[]).map((r) => [r.id, "just now (this session)"])) }));
      await save(d.results);
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setRunning("");
  }

  async function runLive(ids: string[]) {
    const cost = (ids.length * EST_PER_SCENARIO).toFixed(2);
    if (!confirm(`Run ${ids.length} live test conversation${ids.length > 1 ? "s" : ""} with the real Hans?\n\nThis calls the Claude API (about $${cost} in total, charged to the site's API key) and takes ~${Math.ceil(ids.length * 0.4)} min. Nothing is saved to the customer chats or the calendar.`)) return;
    setMsg(null); setShownRun("This session");
    const done: TestResult[] = [];
    for (const [i, id] of ids.entries()) {
      setRunning(`${i + 1}/${ids.length}: ${scenarios.find((s) => s.id === id)?.title ?? id}`);
      try {
        const d = await api("tests", "POST", { action: "scenario", id });
        done.push(d.result); upsert(d.result);
      } catch (e) {
        const r: TestResult = { id, title: scenarios.find((s) => s.id === id)?.title ?? id, kind: "live", pass: false, checks: [{ name: "Request", pass: false, detail: (e as Error).message }], ms: 0, error: (e as Error).message };
        done.push(r); upsert(r);
      }
    }
    setRunning("");
    if (done.length) await save(done);
  }

  const live = results.filter((r) => r.kind === "live"), engine = results.filter((r) => r.kind === "engine");
  const cost = results.reduce((a, r) => a + (r.usd ?? 0), 0);

  return (
    <>
      <div className={t.card}>
        <h3>Run tests</h3>
        <p className={t.kv}>Current settings: effort <b>{settings.effort}</b> · extra instructions <b>{settings.extra_instructions ? `${settings.extra_instructions.length} chars` : "none"}</b> · opening <b>{settings.opening ? "custom" : "default"}</b>.
          · routes <b>{settings.routes?.length ?? 0} on</b>. Change a setting, run the tests, and compare with an earlier run in History.</p>
        <div className={t.row}>
          <button type="button" className={t.secondary} disabled={!!running} onClick={runEngine}>Engine checks (free, ~2 s)</button>
          <button type="button" className={t.primary} disabled={!!running} onClick={() => runLive(runnable.map((s) => s.id))}>
            Run all {runnable.length} live scenarios (~${(runnable.length * EST_PER_SCENARIO).toFixed(2)})
          </button>
          <button type="button" className={t.secondary} disabled={!!editing} onClick={() => setEditing("new")}>+ New test scenario</button>
        </div>
        {running && <p className={t.pending} role="status">Running {running === "engine" ? "engine checks" : running}…</p>}
        {msg && <p className={msg.ok ? t.msgOk : t.msgErr} role="status">{msg.text}</p>}
      </div>

      {editing && (
        <ScenarioEditor key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} catalog={catalog}
          onCancel={() => setEditing(null)}
          onSaved={(sc) => { setCustoms((cur) => (cur.some((x) => x.id === sc.id) ? cur.map((x) => (x.id === sc.id ? sc : x)) : [...cur, sc])); setEditing(null); setMsg({ ok: true, text: `Saved “${sc.title}”. Click Run next to it to try it.` }); }} />
      )}

      {results.length > 0 && (
        <div className={t.summary}>
          <span>{shownRun || "Results"}</span>
          {engine.length > 0 && <span>Engine: <b className={engine.every((r) => r.pass) ? t.pass : t.fail}>{engine.filter((r) => r.pass).length}/{engine.length}</b></span>}
          {live.length > 0 && <span>Live: <b className={live.every((r) => r.pass) ? t.pass : t.fail}>{live.filter((r) => r.pass).length}/{live.length}</b></span>}
          {cost > 0 && <span>API cost: ${cost.toFixed(3)}</span>}
        </div>
      )}

      <div className={t.card}>
        <h3>Live scenarios</h3>
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {scenarios.map((sc) => {
            const r = results.find((x) => x.id === sc.id);
            return (
              <li key={sc.id} style={{ borderTop: "1px solid #dde4ea", padding: "10px 0" }}>
                <div className={t.row} style={{ justifyContent: "space-between" }}>
                  <div>
                    <b>{sc.title}</b>{" "}
                    {sc.custom && <span className={t.kv}>[custom{sc.custom.enabled ? "" : ", not in Run all"}]</span>}{" "}
                    {r ? <span className={r.pass ? t.pass : t.fail}>{r.pass ? "✓ pass" : "✗ fail"}</span> : <span className={t.pending}>not run</span>}
                    <span className={t.detail}>Expected: {sc.goal}{r ? ` · ${(r.ms / 1000).toFixed(1)} s · $${(r.usd ?? 0).toFixed(3)}` : ""}{meta[sc.id] ? ` · ${meta[sc.id]}` : ""}</span>
                  </div>
                  <div className={t.row}>
                    {sc.custom && <button type="button" className={`${t.secondary} ${t.small}`} disabled={!!running || !!editing} onClick={() => setEditing(sc.custom!)}>Edit</button>}
                    {sc.custom && <button type="button" className={`${t.secondary} ${t.small}`} disabled={!!running} onClick={() => removeCustom(sc.custom!)}>Delete</button>}
                    <button type="button" className={`${t.secondary} ${t.small}`} disabled={!!running} onClick={() => runLive([sc.id])}>Run</button>
                  </div>
                </div>
                {r && <ResultDetail r={r} />}
              </li>
            );
          })}
        </ul>
      </div>

      {engine.length > 0 && (
        <div className={t.card}>
          <h3>Engine checks</h3>
          <ul className={t.checks}>
            {engine.map((r) => <li key={r.id}><span className={r.pass ? t.pass : t.fail}>{r.pass ? "✓" : "✗"}</span> {r.title}{r.error && <span className={t.detail}>{r.error}</span>}</li>)}
          </ul>
        </div>
      )}

      <TestLog runs={runs} onView={onView} />
    </>
  );
}

function ResultDetail({ r }: { r: TestResult }) {
  return (
    <>
      <ul className={t.checks}>
        {r.checks.map((c, i) => (
          <li key={i}><span className={c.pass ? t.pass : t.fail}>{c.pass ? "✓" : "✗"}</span> {c.name}{!c.pass && c.detail && <span className={t.detail}>{c.detail}</span>}</li>
        ))}
      </ul>
      {r.transcript && (
        <details className={t.transcript}>
          <summary>Conversation ({r.transcript.length - 1} messages)</summary>
          {r.transcript.map((m, i) => <p key={i}><b>{m.role === "hans" ? "Ханс" : "Клиент"}:</b> {m.text}</p>)}
        </details>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ history */
function HistoryTab({ history, runs, settings, onRestored, onView }: {
  history: HistoryRow[]; runs: RunRow[]; settings: HansSettings; onRestored: () => Promise<void>; onView: (id: number) => Promise<void>;
}) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function restore(h: HistoryRow) {
    if (!confirm(`Restore "${FIELD_LABEL[h.field] ?? h.field}" to its value before ${when(h.changed_at)}?`)) return;
    const next = { effort: settings.effort, extra_instructions: settings.extra_instructions, opening: settings.opening, [h.field]: h.old_value ?? (h.field === "extra_instructions" ? "" : null) };
    try {
      await api("settings", "POST", { ...next, note: `restored value from ${when(h.changed_at)}` });
      setMsg({ ok: true, text: "Restored." });
      await onRestored();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }

  const short = (v: string | null) => (v == null || v === "" ? "(empty / default)" : v);
  return (
    <>
      <div className={t.card}>
        <h3>Settings changes</h3>
        {msg && <p className={msg.ok ? t.msgOk : t.msgErr}>{msg.text}</p>}
        {history.length === 0 ? <p className={t.kv}>No changes yet.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead><tr><th style={th}>When</th><th style={th}>Who</th><th style={th}>Setting</th><th style={th}>Before</th><th style={th}>After</th><th style={th}>Why</th><th style={th}></th></tr></thead>
              <tbody>{history.map((h) => (
                <tr key={h.id}>
                  <td style={td}>{when(h.changed_at)}</td><td style={td}>{h.changed_by ?? "–"}</td><td style={td}>{FIELD_LABEL[h.field] ?? h.field}</td>
                  <td style={td}><div className={t.diff}>{short(h.old_value)}</div></td><td style={td}><div className={t.diff}>{short(h.new_value)}</div></td>
                  <td style={td}>{h.note || "–"}</td>
                  <td style={td}>{h.field === "route" ? <span className={t.kv}>edit in Routes</span> : <button type="button" className={`${t.secondary} ${t.small}`} onClick={() => restore(h)}>Undo</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      <TestLog runs={runs} onView={onView} />
    </>
  );
}

/* ------------------------------------------------------------------ test log (Tests + History) */
function TestLog({ runs, onView }: { runs: RunRow[]; onView: (id: number) => Promise<void> }) {
  return (
      <div className={t.card}>
        <h3>Test log</h3>
        <p className={t.kv}>Every run is saved with who ran it, when, the settings used, each check and the full conversations. View loads a run above; JSON downloads it for the audit trail.</p>
        {runs.length === 0 ? <p className={t.kv}>No saved runs yet.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead><tr><th style={th}>#</th><th style={th}>When</th><th style={th}>Who</th><th style={th}>Type</th><th style={th}>Passed</th><th style={th}>Cost</th><th style={th}>Settings used</th><th style={th}></th></tr></thead>
              <tbody>{runs.map((r) => (
                <tr key={r.id}>
                  <td style={td}>{r.id}</td><td style={td}>{when(r.created_at)}</td><td style={td}>{r.run_by ?? "–"}</td>
                  <td style={td}>{(r.summary.kinds ?? []).join(" + ")}</td>
                  <td style={td}><span className={r.summary.failed ? t.fail : t.pass}>{r.summary.passed}/{r.summary.total}</span></td>
                  <td style={td}>${(r.summary.usd ?? 0).toFixed(3)}</td>
                  <td style={td}>effort {r.settings.effort ?? "?"} · extra {r.settings.extra_instructions ? `${r.settings.extra_instructions.length} chars` : "none"} · opening {r.settings.opening ? "custom" : "default"}</td>
                  <td style={td}><div className={t.row}><button type="button" className={`${t.secondary} ${t.small}`} onClick={() => onView(r.id)}>View</button><a className={t.kv} href={`/api/hans/team/tests?run=${r.id}`} download>JSON</a></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
  );
}
