import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/layout/page-header";
import { PhotoSocial, type PhotoComment } from "@/components/profile/photo-social";
import { ProfileFriend } from "@/components/profile/profile-friend";
import { formatDate, formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import { peopleOf } from "@/lib/people";
import { requireUser } from "@/lib/queries";
import { createAdmin } from "@/lib/supabase/server";

export const metadata = { title: "SafeBox" };
export const dynamic = "force-dynamic";

// Profil d'un utilisateur : photo, réactions, commentaires et partage.
export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, lang } = await getT();
  const { user } = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const admin = createAdmin();
  const { data } = await admin.auth.admin.getUserById(id);
  const u = data.user;
  if (!u || u.app_metadata?.role === "admin" || !u.email_confirmed_at) notFound();
  const person = (await peopleOf([id])).get(id);
  if (!person) notFound();

  const hasPhoto = Boolean(person.avatar);
  const [rx, cm0, sh, fr] = await Promise.all([
    admin.from("profile_reactions").select("user_id,emoji").eq("profile_id", id),
    admin.from("profile_comments").select("id,user_id,user_label,body,created_at,parent_id").eq("profile_id", id).order("created_at", { ascending: false }).limit(200),
    admin.from("profile_shares").select("id", { count: "exact", head: true }).eq("profile_id", id),
    id === user.id ? Promise.resolve({ data: null }) : admin.from("friendships").select("id,requester_id,addressee_id,status")
      .or(`and(requester_id.eq.${user.id},addressee_id.eq.${id}),and(requester_id.eq.${id},addressee_id.eq.${user.id})`).maybeSingle(),
  ]);
  const missing = Boolean(rx.error);
  // Colonne parent_id absente (migration 0012 non exécutée) : on relit sans les réponses.
  const cm = cm0.error
    ? await admin.from("profile_comments").select("id,user_id,user_label,body,created_at").eq("profile_id", id).order("created_at", { ascending: false }).limit(200)
    : cm0;
  const rows = ((cm.data ?? []) as { id: string; user_id: string; user_label: string; body: string; created_at: string; parent_id?: string | null }[]).reverse();
  const crx = rows.length ? await admin.from("profile_comment_reactions").select("comment_id,user_id,emoji").in("comment_id", rows.map((c) => c.id)) : { data: [], error: null };
  const cReactions: Record<string, Record<string, string>> = {};
  for (const r of (crx.data ?? []) as { comment_id: string; user_id: string; emoji: string }[]) (cReactions[r.comment_id] ??= {})[r.user_id] = r.emoji;
  const reactions = Object.fromEntries(((rx.data ?? []) as { user_id: string; emoji: string }[]).map((r) => [r.user_id, r.emoji]));
  const comments: PhotoComment[] = rows.map((c) => ({ id: c.id, user_id: c.user_id, label: c.user_label || "?", body: c.body, when: formatDateTime(c.created_at, lang), parent: c.parent_id ?? null, reactions: cReactions[c.id] ?? {} }));
  const f = fr.data as { id: string; requester_id: string; status: string } | null;
  const rel = !f ? "none" : f.status === "accepted" ? "friend" : f.requester_id === user.id ? "outgoing" : "incoming";

  return (
    <>
      <PageHeader title={person.label} description={`${t("pf_since")} ${formatDate(u.created_at, lang)}`} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
        <section className="h-fit rounded-lg border border-line bg-surface p-5 text-center">
          <Avatar src={person.avatar} label={person.label} className="mx-auto h-28 w-28 text-2xl" />
          <h2 className="mt-3 break-words text-lg font-semibold">{person.label}</h2>
          <p className="break-all text-[13px] text-muted">{person.email}</p>
          {id !== user.id && (
            <div className="mt-4 flex flex-col gap-2">
              <Link href={`/messages?with=${id}`} className="flex h-10 items-center justify-center gap-2 rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft"><MessageSquare size={16} />{t("pf_message")}</Link>
              <ProfileFriend id={id} rel={rel} friendshipId={f?.id} />
            </div>
          )}
        </section>
        {missing ? (
          <p className="h-fit rounded-lg border border-line bg-surface p-4 text-muted">{t("pf_missing")}</p>
        ) : hasPhoto ? (
          <PhotoSocial profileId={id} name={person.label} avatar={person.avatar} me={user.id} reactions={reactions} comments={comments} shares={sh.count ?? 0} />
        ) : (
          <p className="h-fit rounded-lg border border-dashed border-line py-16 text-center text-muted">{t("pf_noPhoto")}</p>
        )}
      </div>
    </>
  );
}
