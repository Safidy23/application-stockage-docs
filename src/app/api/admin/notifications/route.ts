import { NextResponse } from "next/server";
import { createAdmin, createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Notifications de l'administrateur : actions récentes des utilisateurs et messages non lus.
export async function GET() {
  const { data } = await (await createClient()).auth.getUser();
  const me = data.user;
  if (!me || me.app_metadata?.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const seenAt = (me.user_metadata?.notif_seen_at as string | undefined) ?? "1970-01-01T00:00:00Z";
  const admin = createAdmin();
  const [logs, fresh, msgs] = await Promise.all([
    admin.from("activity_logs").select("id,actor_email,action,target,created_at").not("action", "like", "admin.%")
      .order("created_at", { ascending: false }).limit(20),
    admin.from("activity_logs").select("id", { count: "exact", head: true }).not("action", "like", "admin.%").gt("created_at", seenAt),
    admin.from("messages").select("id", { count: "exact", head: true }).eq("recipient_id", me.id).is("read_at", null),
  ]);
  return NextResponse.json({
    seenAt, unread: fresh.count ?? 0, messages: msgs.error ? 0 : (msgs.count ?? 0),
    items: (logs.data ?? []).map((r) => ({ id: r.id, who: r.actor_email, action: r.action, target: r.target, at: r.created_at })),
  }, { headers: { "Cache-Control": "no-store" } });
}
