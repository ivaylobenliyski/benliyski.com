import { readJson, teamGuard, tjson } from "@/lib/hans/teamapi";

// Hans demo (university project) – "flag for tuning" notes on conversations. Password-protected.
export const dynamic = "force-dynamic";
const STATUSES = ["open", "fixed", "wontfix"];

export async function GET(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const chat = new URL(req.url).searchParams.get("chat");
  let q = g.sb.from("hans_flags").select("*").order("created_at", { ascending: false }).limit(200);
  if (chat) q = q.eq("chat_id", chat);
  const { data, error } = await q;
  if (error) return tjson({ error: error.message }, 500);
  return tjson({ flags: data ?? [] });
}

export async function POST(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const b = await readJson(req);
  const chat = String(b.chat_id ?? ""), note = String(b.note ?? "").trim().slice(0, 1000);
  if (!/^[a-f0-9]{6,32}$/.test(chat) || !note) return tjson({ error: "chat_id and note are required" }, 400);
  const turn = Number.isInteger(b.turn) ? Number(b.turn) : null;
  const { data, error } = await g.sb.from("hans_flags").insert({ chat_id: chat, note, turn }).select().single();
  if (error) return tjson({ error: error.message }, 500);
  return tjson({ flag: data });
}

export async function PATCH(req: Request) {
  const g = teamGuard(req);
  if (g.error) return g.error;
  const b = await readJson(req);
  const id = Number(b.id), status = String(b.status ?? "");
  if (!Number.isInteger(id) || !STATUSES.includes(status)) return tjson({ error: "id and a valid status are required" }, 400);
  const { error } = await g.sb.from("hans_flags").update({
    status, resolution: String(b.resolution ?? "").slice(0, 1000) || null, resolved_at: status === "open" ? null : new Date().toISOString(),
  }).eq("id", id);
  if (error) return tjson({ error: error.message }, 500);
  return tjson({ ok: true });
}
