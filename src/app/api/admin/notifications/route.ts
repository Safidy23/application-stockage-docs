import { NextResponse } from "next/server";
import { adminType, readState, visible, type NotifItem } from "@/lib/notifications";
import { createAdmin, createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Notifications de l'administrateur : actions récentes des utilisateurs et messages non lus.
export async function GET() {
  const { data } = await (await createClient()).auth.getUser();
  const me = data.user;
  if (!me || me.app_metadata?.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const state = readState(me);
  const admin = createAdmin();
  const [logs, msgs] = await Promise.all([
    admin.from("activity_logs").select("id,actor_email,action,target,created_at").not("action", "like", "admin.%")
      .gt("created_at", state.cleared).order("created_at", { ascending: false }).limit(150),
    admin.from("messages").select("id", { count: "exact", head: true }).eq("recipient_id", me.id).is("read_at", null),
  ]);
  const all: NotifItem[] = (logs.data ?? []).map((r) => ({
    id: String(r.id), type: adminType(r.action), at: r.created_at, fresh: r.created_at > state.seen,
    code: r.action, who: r.actor_email, target: r.target,
  }));
  return NextResponse.json({
    muted: state.muted, items: visible(all, state).slice(0, 60),
    extra: msgs.error || !msgs.count ? null : { count: msgs.count, href: "/admin/messages" },
  }, { headers: { "Cache-Control": "no-store" } });
}
