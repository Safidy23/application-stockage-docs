import { NextResponse } from "next/server";
import { readState, visible, type NotifItem } from "@/lib/notifications";
import { peopleOf } from "@/lib/people";
import { createAdmin, createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Notifications de l'utilisateur : messages non lus, demandes d'amis, groupes rejoints, suites données à ses avis.
export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const me = data.user;
  if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const state = readState(me);
  const admin = createAdmin();
  const items: NotifItem[] = [];
  const since = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

  // Messages non lus, regroupés par expéditeur.
  const msgs = await admin.from("messages").select("id,sender_id,sender_label,body,attach_name,created_at")
    .eq("recipient_id", me.id).is("read_at", null).order("created_at", { ascending: false }).limit(200);
  const bySender = new Map<string, NonNullable<typeof msgs.data>>();
  for (const m of msgs.data ?? []) bySender.set(m.sender_id, [...(bySender.get(m.sender_id) ?? []), m]);
  for (const [sid, ms] of bySender) {
    const last = ms[0];
    items.push({
      id: `msg:${sid}:${last.id}`, type: "messages", at: last.created_at, fresh: last.created_at > state.seen, code: "msg", who: last.sender_label,
      text: last.attach_name ? `📎 ${last.attach_name}` : last.body.startsWith("enc1:") ? "🔒" : last.body.slice(0, 80),
      target: String(ms.length), href: `/messages?with=${sid}`,
    });
  }

  // Demandes d'amis reçues.
  const fr = await admin.from("friendships").select("id,requester_id,created_at").eq("addressee_id", me.id).eq("status", "pending").limit(50);
  if (!fr.error && fr.data?.length) {
    const people = await peopleOf(fr.data.map((r) => r.requester_id));
    for (const r of fr.data) {
      items.push({ id: `fr:${r.id}`, type: "friends", at: r.created_at, fresh: r.created_at > state.seen, code: "friend",
        who: people.get(r.requester_id)?.label ?? "?", href: "/friends" });
    }
  }

  // Groupes rejoints (ou auxquels on a été ajouté) récemment.
  const gm = await admin.from("group_members").select("group_id,joined_at,role,groups(name)").eq("user_id", me.id).eq("role", "member")
    .gt("joined_at", since(14)).limit(30);
  for (const g of (gm.data ?? []) as unknown as { group_id: string; joined_at: string; groups: { name: string } | null }[]) {
    items.push({ id: `gr:${g.group_id}`, type: "groups", at: g.joined_at, fresh: g.joined_at > state.seen, code: "group",
      target: g.groups?.name ?? "", href: `/groups?g=${g.group_id}` });
  }

  // Avis : vu par l'administrateur, ou réponse reçue.
  const fb = await admin.from("feedback").select("id,message,seen_at,admin_reply").eq("user_id", me.id).not("seen_at", "is", null)
    .gt("seen_at", since(30)).order("seen_at", { ascending: false }).limit(20);
  for (const f of fb.data ?? []) {
    items.push({ id: `fb:${f.id}:${f.admin_reply ? "r" : "s"}`, type: "feedback", at: f.seen_at as string, fresh: (f.seen_at as string) > state.seen,
      code: f.admin_reply ? "fb_reply" : "fb_seen", target: f.message.slice(0, 60), href: "/feedback" });
  }

  items.sort((a, b) => b.at.localeCompare(a.at));
  return NextResponse.json({ muted: state.muted, items: visible(items, state).slice(0, 60), extra: null }, { headers: { "Cache-Control": "no-store" } });
}
