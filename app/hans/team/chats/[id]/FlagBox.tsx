"use client";

import Link from "next/link";
import { useState } from "react";
import t from "../../tuning/Tuning.module.css";

type Flag = { id: number; note: string; status: string; turn: number | null; created_at: string };

/** "Flag for tuning" on a conversation: the note shows up in Tuning → Flags. */
export default function FlagBox({ chatId, turns, initial }: { chatId: string; turns: number; initial: Flag[] }) {
  const [flags, setFlags] = useState(initial);
  const [note, setNote] = useState("");
  const [turn, setTurn] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function add() {
    if (!note.trim()) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/hans/team/flags", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, note, turn: turn ? Number(turn) : undefined }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      setFlags((cur) => [d.flag, ...cur]); setNote(""); setTurn("");
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  return (
    <div className={t.flagBox}>
      <b>🚩 Flag for tuning</b>{" "}
      <span className={t.kv}>What did Hans get wrong? The note appears in <Link href="/hans/team/tuning?tab=flags">Tuning → Flags</Link>.</span>
      <textarea value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="e.g. he quoted only the cheapest option and did not wait for my choice" />
      <div className={t.row}>
        <label className={t.kv}>About message{" "}
          <select className={t.status} value={turn} onChange={(e) => setTurn(e.target.value)}>
            <option value="">(whole chat)</option>
            {Array.from({ length: turns }, (_, i) => <option key={i} value={i + 1}>#{i + 1}</option>)}
          </select>
        </label>
        <button type="button" className={t.primary} disabled={busy || !note.trim()} onClick={add}>{busy ? "Saving…" : "Flag"}</button>
      </div>
      {err && <p className={t.msgErr}>{err}</p>}
      {flags.length > 0 && (
        <ul className={t.checks}>
          {flags.map((f) => <li key={f.id}><b>{f.status}</b>{f.turn ? ` · msg #${f.turn}` : ""}: {f.note}</li>)}
        </ul>
      )}
    </div>
  );
}
