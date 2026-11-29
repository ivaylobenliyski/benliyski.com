import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { authorized } from "@/lib/hans/auth";
import { SCENARIOS } from "@/lib/hans/autotest/scenarios";
import { db } from "@/lib/hans/db";
import { OPENING } from "@/lib/hans/generated";
import { getSettings, LIMITS } from "@/lib/hans/settings";
import s from "../../HansDemo.module.css";
import TuningClient from "./TuningClient";

export const metadata: Metadata = { title: "Hans – tuning", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function Tuning({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!authorized((await headers()).get("authorization"))) notFound();
  const sb = db();
  if (!sb) return <div className={s.root}><div className={`${s.wrap} ${s.team}`}>Storage is not configured (SUPABASE_SERVICE_ROLE_KEY).</div></div>;
  const tab = String((await searchParams).tab ?? "settings");
  const [settings, history, flags, runs] = await Promise.all([
    getSettings(true),
    sb.from("hans_settings_history").select("*").order("changed_at", { ascending: false }).limit(50),
    sb.from("hans_flags").select("*").order("created_at", { ascending: false }).limit(200),
    sb.from("hans_test_runs").select("id,created_at,run_by,settings,summary").order("created_at", { ascending: false }).limit(20),
  ]);
  const missing = [history, flags, runs].some((r) => r.error?.code === "42P01" || /does not exist|schema cache/i.test(r.error?.message ?? ""));

  return (
    <div className={s.root}>
      <div className={s.demoBanner}>Sales team view – AluPlast Demo (fictional company, university project)</div>
      <div className={`${s.wrap} ${s.team}`}>
        <p><Link href="/hans/team">← team view</Link> · <Link href="/hans/team/chats">review conversations</Link> · <a href="/hans">demo website</a></p>
        <h1>Tuning Hans</h1>
        {missing && <p className={s.note}><b>Setup needed:</b> run <code>supabase/hans_tuning.sql</code> once in the Supabase SQL editor to enable flags, settings history and saved test runs.</p>}
        <TuningClient
          initialTab={tab}
          settings={settings}
          defaultOpening={OPENING}
          limits={LIMITS}
          history={history.data ?? []}
          flags={flags.data ?? []}
          runs={runs.data ?? []}
          scenarios={SCENARIOS.map(({ id, title, goal, steps }) => ({ id, title, goal, steps }))}
        />
      </div>
    </div>
  );
}
