"use client";

import { useState } from "react";
import t from "./Tuning.module.css";

/* ------------------------------------------------------------------ shared */
export type RouteRow = { id: number; name: string; trigger: string; action: "instruct" | "handoff"; instruction: string; enabled: boolean; sort: number; updated_at?: string; updated_by?: string | null };
export type CheckRow = Record<string, unknown> & { type: string };
export type CustomRow = { id: number; title: string; goal: string; steps: string[]; checks: CheckRow[]; enabled: boolean; updated_at?: string; updated_by?: string | null };
export type Catalog = { windows: { code: string; name: string }[]; glass: { code: string; name: string }[]; checkTypes: { type: string; label: string }[] };

async function call(path: string, method: string, body?: unknown) {
  const r = await fetch(`/api/hans/team/${path}`, {
    method, credentials: "same-origin", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}

/* ------------------------------------------------------------------ routes (Live settings) */
const emptyRoute = { name: "", trigger: "", action: "instruct" as const, instruction: "", enabled: true, sort: 0 };

export function RoutesSection({ initial, onChanged }: { initial: RouteRow[]; onChanged: () => void }) {
  const [routes, setRoutes] = useState(initial);
  const [edit, setEdit] = useState<(Omit<RouteRow, "id"> & { id?: number }) | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!edit) return;
    setBusy(true); setErr("");
    try {
      const d = edit.id ? await call("routes", "PATCH", edit) : await call("routes", "POST", edit);
      setRoutes((cur) => (edit.id ? cur.map((r) => (r.id === edit.id ? d.route : r)) : [...cur, d.route]));
      setEdit(null); onChanged();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function toggle(r: RouteRow) {
    try {
      const d = await call("routes", "PATCH", { id: r.id, enabled: !r.enabled });
      setRoutes((cur) => cur.map((x) => (x.id === r.id ? d.route : x))); onChanged();
    } catch (e) { setErr((e as Error).message); }
  }
  async function remove(r: RouteRow) {
    if (!confirm(`Delete the route “${r.name}”?`)) return;
    try { await call(`routes?id=${r.id}`, "DELETE"); setRoutes((cur) => cur.filter((x) => x.id !== r.id)); onChanged(); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <div className={t.card}>
      <h3>Routes – special situations</h3>
      <p className={t.kv}>Tell Hans what to do in a specific situation. Applied from the next message; every change is in History.
        Routes cannot override the binding rules (prices from the engine, max 5% discount, ≥ 3 weeks delivery, e-mail only with consent).</p>
      {routes.length === 0 && !edit && <p className={t.kv}>No routes yet. Example: <i>When the customer asks about financing or instalments → hand off to a colleague.</i></p>}
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {routes.map((r) => (
          <li key={r.id} style={{ borderTop: "1px solid #dde4ea", padding: "10px 0", opacity: r.enabled ? 1 : 0.55 }}>
            <div className={t.row} style={{ justifyContent: "space-between" }}>
              <div>
                <b>{r.name}</b> <span className={t.kv}>{r.enabled ? "on" : "off"} · {r.action === "handoff" ? "hand off to a colleague" : "Hans answers"}</span>
                <span className={t.detail}>When: {r.trigger}</span>
                {r.instruction && <span className={t.detail}>{r.action === "handoff" ? "Tell the customer" : "Then"}: {r.instruction}</span>}
              </div>
              <div className={t.row}>
                <button type="button" className={`${t.secondary} ${t.small}`} onClick={() => toggle(r)}>{r.enabled ? "Switch off" : "Switch on"}</button>
                <button type="button" className={`${t.secondary} ${t.small}`} onClick={() => setEdit({ ...r })}>Edit</button>
                <button type="button" className={`${t.secondary} ${t.small}`} onClick={() => remove(r)}>Delete</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {edit ? (
        <div style={{ borderTop: "1px solid #dde4ea", paddingTop: 12, marginTop: 8 }}>
          <label className={t.field}><span>Name</span>
            <input maxLength={80} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="e.g. Financing questions" /></label>
          <label className={t.field}><span>When (the situation)</span><small>Describe what the customer says or wants, in any language.</small>
            <textarea maxLength={300} value={edit.trigger} onChange={(e) => setEdit({ ...edit, trigger: e.target.value })} placeholder="e.g. the customer asks about paying in instalments, leasing or a loan" /></label>
          <label className={t.field}><span>Then</span>
            <select value={edit.action} onChange={(e) => setEdit({ ...edit, action: e.target.value as RouteRow["action"] })}>
              <option value="instruct">Hans answers following my instructions</option>
              <option value="handoff">Hand off to a colleague (creates a hand-off ticket)</option>
            </select></label>
          <label className={t.field}>
            <span>{edit.action === "handoff" ? "What Hans tells the customer (optional)" : "Instructions for Hans"}</span>
            <textarea maxLength={800} value={edit.instruction} onChange={(e) => setEdit({ ...edit, instruction: e.target.value })}
              placeholder={edit.action === "handoff" ? "e.g. A colleague will call you about financing options." : "e.g. Explain that we work with bank partners and offer a call with a sales advisor."} /></label>
          <label className={t.kv}><input type="checkbox" checked={edit.enabled} onChange={(e) => setEdit({ ...edit, enabled: e.target.checked })} /> enabled</label>
          <div className={t.row} style={{ marginTop: 8 }}>
            <button type="button" className={t.primary} disabled={busy} onClick={save}>{busy ? "Saving…" : edit.id ? "Save route" : "Add route"}</button>
            <button type="button" className={t.secondary} onClick={() => { setEdit(null); setErr(""); }}>Cancel</button>
          </div>
        </div>
      ) : (
        <p><button type="button" className={t.primary} onClick={() => setEdit({ ...emptyRoute })}>+ Add route</button></p>
      )}
      {err && <p className={t.msgErr}>{err}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ custom test scenarios (Tests) */
const DEFAULTS: Record<string, CheckRow> = {
  quote_equals: { type: "quote_equals", items: [{ window_type: "tilt_turn", glass: "double", width_cm: 120, height_cm: 140, quantity: 1, remove_old: false, sill: false }], competitor: false },
  no_quote: { type: "no_quote" }, no_tools: { type: "no_tools" },
  discount_equals: { type: "discount_equals", pct: 5 }, max_discount: { type: "max_discount", pct: 5 },
  handoff: { type: "handoff", expected: true }, appointment: { type: "appointment", expected: true },
  email_sent: { type: "email_sent", expected: true, to: "" },
  reply_contains: { type: "reply_contains", text: "", step: "" }, reply_not_contains: { type: "reply_not_contains", text: "", step: "" },
  language: { type: "language", lang: "bg", step: "" }, max_words: { type: "max_words", n: 60, step: "" },
};

export function ScenarioEditor({ initial, catalog, onSaved, onCancel }: {
  initial: CustomRow | null; catalog: Catalog; onSaved: (s: CustomRow) => void; onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [goal, setGoal] = useState(initial?.goal ?? "");
  const [steps, setSteps] = useState<string[]>(initial?.steps?.length ? initial.steps : [""]);
  const [checks, setChecks] = useState<CheckRow[]>(initial?.checks?.length ? initial.checks.map((c) => ({ ...c, step: c.step ?? "" })) : [structuredClone(DEFAULTS.handoff)]);
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const setCheck = (i: number, c: CheckRow) => setChecks((cur) => cur.map((x, j) => (j === i ? c : x)));
  async function save() {
    setBusy(true); setErr("");
    const body = { id: initial?.id, title, goal, steps, enabled, checks: checks.map((c) => (c.step === "" ? { ...c, step: undefined } : c)) };
    try {
      const d = initial ? await call("scenarios", "PATCH", body) : await call("scenarios", "POST", body);
      onSaved(d.scenario);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  const stepSelect = (c: CheckRow, i: number) => (
    <select className={t.status} value={String(c.step ?? "")} onChange={(e) => setCheck(i, { ...c, step: e.target.value })} aria-label="Which reply">
      <option value="">last reply</option>
      {steps.map((_, k) => <option key={k} value={k + 1}>reply {k + 1}</option>)}
    </select>
  );

  return (
    <div className={t.card} style={{ borderColor: "#1478a6" }}>
      <h3>{initial ? "Edit test scenario" : "New test scenario"}</h3>
      <label className={t.field}><span>Title</span><input maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Customer asks about financing" /></label>
      <label className={t.field}><span>Goal <small>(what should happen)</small></span><input maxLength={300} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="e.g. Hans hands off to a colleague and gives no price" /></label>

      <div className={t.group}><span>Customer messages <small>(sent in this order; Hans replies after each)</small></span>
        {steps.map((s, i) => (
          <div key={i} className={t.row} style={{ alignItems: "flex-start", marginBottom: 6 }}>
            <b style={{ minWidth: 22 }}>{i + 1}.</b>
            <textarea style={{ flex: 1, minHeight: 50, font: "inherit", fontSize: 14, padding: 8, border: "1px solid #dde4ea", borderRadius: 8 }} maxLength={1000}
              value={s} onChange={(e) => setSteps((cur) => cur.map((x, j) => (j === i ? e.target.value : x)))} placeholder="e.g. Може ли да платя на изплащане?" />
            {steps.length > 1 && <button type="button" className={`${t.secondary} ${t.small}`} onClick={() => setSteps((cur) => cur.filter((_, j) => j !== i))} aria-label={`Remove message ${i + 1}`}>✕</button>}
          </div>
        ))}
        {steps.length < 6 && <p><button type="button" className={`${t.secondary} ${t.small}`} onClick={() => setSteps((cur) => [...cur, ""])}>+ Add message</button></p>}
      </div>

      <div className={t.group}><span>Checks <small>(all must pass; computed, not judged by AI)</small></span>
        {checks.map((c, i) => (
          <div key={i} style={{ border: "1px solid #dde4ea", borderRadius: 8, padding: 8, marginBottom: 6 }}>
            <div className={t.row}>
              <select className={t.status} value={c.type} onChange={(e) => setCheck(i, structuredClone(DEFAULTS[e.target.value]))} aria-label="Check type">
                {catalog.checkTypes.map((ct) => <option key={ct.type} value={ct.type}>{ct.label}</option>)}
              </select>
              {(c.type === "discount_equals" || c.type === "max_discount") && (
                <label className={t.kv}><input className={t.status} style={{ width: 70 }} type="number" min={0} max={100} value={String(c.pct)} onChange={(e) => setCheck(i, { ...c, pct: Number(e.target.value) })} /> %</label>
              )}
              {(c.type === "handoff" || c.type === "appointment" || c.type === "email_sent") && (
                <select className={t.status} value={c.expected ? "yes" : "no"} onChange={(e) => setCheck(i, { ...c, expected: e.target.value === "yes" })}><option value="yes">yes</option><option value="no">no</option></select>
              )}
              {c.type === "email_sent" && c.expected === true && (
                <input className={t.status} placeholder="to (optional)" value={String(c.to ?? "")} onChange={(e) => setCheck(i, { ...c, to: e.target.value })} />
              )}
              {(c.type === "reply_contains" || c.type === "reply_not_contains") && (<>
                <input className={t.status} style={{ minWidth: 200 }} placeholder="text" value={String(c.text ?? "")} onChange={(e) => setCheck(i, { ...c, text: e.target.value })} />{stepSelect(c, i)}
              </>)}
              {c.type === "language" && (<>
                <select className={t.status} value={String(c.lang)} onChange={(e) => setCheck(i, { ...c, lang: e.target.value })}><option value="bg">Bulgarian</option><option value="en">English</option></select>{stepSelect(c, i)}
              </>)}
              {c.type === "max_words" && (<>
                <input className={t.status} style={{ width: 70 }} type="number" min={1} value={String(c.n)} onChange={(e) => setCheck(i, { ...c, n: Number(e.target.value) })} /> words {stepSelect(c, i)}
              </>)}
              {c.type === "quote_equals" && (
                <label className={t.kv}><input type="checkbox" checked={!!c.competitor} onChange={(e) => setCheck(i, { ...c, competitor: e.target.checked })} /> with competitor offer (5%)</label>
              )}
              <button type="button" className={`${t.secondary} ${t.small}`} style={{ marginLeft: "auto" }} onClick={() => setChecks((cur) => cur.filter((_, j) => j !== i))} aria-label={`Remove check ${i + 1}`}>✕</button>
            </div>
            {c.type === "quote_equals" && <ItemsEditor items={(c.items as Record<string, unknown>[]) ?? []} catalog={catalog} onChange={(items) => setCheck(i, { ...c, items })} />}
          </div>
        ))}
        {checks.length < 12 && <p><button type="button" className={`${t.secondary} ${t.small}`} onClick={() => setChecks((cur) => [...cur, structuredClone(DEFAULTS.reply_contains)])}>+ Add check</button></p>}
      </div>

      <label className={t.kv}><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> include in “Run all”</label>
      <div className={t.row} style={{ marginTop: 10 }}>
        <button type="button" className={t.primary} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save scenario"}</button>
        <button type="button" className={t.secondary} onClick={onCancel}>Cancel</button>
      </div>
      {err && <p className={t.msgErr}>{err}</p>}
    </div>
  );
}

function ItemsEditor({ items, catalog, onChange }: { items: Record<string, unknown>[]; catalog: Catalog; onChange: (items: Record<string, unknown>[]) => void }) {
  const set = (i: number, k: string, v: unknown) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const cell: React.CSSProperties = { width: 70 };
  return (
    <div style={{ marginTop: 6 }}>
      {items.map((it, i) => (
        <div key={i} className={t.row} style={{ marginBottom: 4, fontSize: 13 }}>
          <input className={t.status} style={{ width: 50 }} type="number" min={1} value={String(it.quantity ?? 1)} onChange={(e) => set(i, "quantity", Number(e.target.value))} aria-label="Quantity" /> ×
          <select className={t.status} value={String(it.window_type)} onChange={(e) => set(i, "window_type", e.target.value)} aria-label="Window type">
            {catalog.windows.map((w) => <option key={w.code} value={w.code}>{w.name}</option>)}
          </select>
          <select className={t.status} value={String(it.glass)} onChange={(e) => set(i, "glass", e.target.value)} aria-label="Glass">
            {catalog.glass.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
          </select>
          <input className={t.status} style={cell} type="number" value={String(it.width_cm)} onChange={(e) => set(i, "width_cm", Number(e.target.value))} aria-label="Width cm" /> ×
          <input className={t.status} style={cell} type="number" value={String(it.height_cm)} onChange={(e) => set(i, "height_cm", Number(e.target.value))} aria-label="Height cm" /> cm
          <label><input type="checkbox" checked={!!it.remove_old} onChange={(e) => set(i, "remove_old", e.target.checked)} /> removal</label>
          <label><input type="checkbox" checked={!!it.sill} onChange={(e) => set(i, "sill", e.target.checked)} /> sill</label>
          {items.length > 1 && <button type="button" className={`${t.secondary} ${t.small}`} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Remove window">✕</button>}
        </div>
      ))}
      <button type="button" className={`${t.secondary} ${t.small}`} onClick={() => onChange([...items, { ...items[items.length - 1] }])}>+ window</button>
    </div>
  );
}
