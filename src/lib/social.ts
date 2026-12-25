import { loadReactions, type Reactions } from "@/lib/messages";
import { peopleOf, type Person } from "@/lib/people";
import { requireUser } from "@/lib/queries";
import { createAdmin } from "@/lib/supabase/server";

export type FriendRow = { friendshipId: string; person: Person };

export async function loadFriends() {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("friendships")
    .select("id,requester_id,addressee_id,status").order("created_at", { ascending: false });
  if (error) return { available: false as const };
  const rows = (data ?? []) as { id: string; requester_id: string; addressee_id: string; status: string }[];
  const other = (r: (typeof rows)[number]) => (r.requester_id === user.id ? r.addressee_id : r.requester_id);
  const people = await peopleOf(rows.map(other));
  const pick = (f: (r: (typeof rows)[number]) => boolean): FriendRow[] =>
    rows.filter(f).flatMap((r) => { const p = people.get(other(r)); return p ? [{ friendshipId: r.id, person: p }] : []; });
  return {
    available: true as const,
    friends: pick((r) => r.status === "accepted"),
    incoming: pick((r) => r.status === "pending" && r.addressee_id === user.id),
    outgoing: pick((r) => r.status === "pending" && r.requester_id === user.id),
  };
}

export type GroupMsg = {
  id: string; group_id: string; sender_id: string; sender_label: string; body: string; created_at: string;
  reply_to: string | null; edited_at: string | null; deleted_at: string | null; forwarded: boolean;
};
const GM_OLD = "id,group_id,sender_id,sender_label,body,created_at";
const GM_NEW = GM_OLD + ",reply_to,edited_at,deleted_at,forwarded";
const GM_DEFAULTS = { reply_to: null, edited_at: null, deleted_at: null, forwarded: false };
// Lit les messages avec les nouvelles colonnes, ou avec les anciennes si la migration 0010 n'est pas exécutée.
async function gmSelect(run: (cols: string) => PromiseLike<{ data: unknown; error: unknown }>) {
  let r = await run(GM_NEW);
  if (r.error) r = await run(GM_OLD);
  return ((r.data ?? []) as Partial<GroupMsg>[]).map((m) => ({ ...GM_DEFAULTS, ...m })) as GroupMsg[];
}
export type GroupInfo = { id: string; name: string; owner_id: string; members: number; last: GroupMsg | null };

export async function loadGroups(gid?: string) {
  const { supabase, user } = await requireUser();
  const mine = await supabase.from("group_members").select("group_id").eq("user_id", user.id);
  if (mine.error) return { available: false as const };
  const ids = ((mine.data ?? []) as { group_id: string }[]).map((m) => m.group_id);
  if (ids.length === 0) return { available: true as const, me: user.id, groups: [] as GroupInfo[], active: null, thread: [] as GroupMsg[], members: [] as (Person & { role: string })[], joinKey: null as string | null, keysAvailable: true, reactions: {} as Reactions };

  const [{ data: gs }, { data: ms }, messages] = await Promise.all([
    supabase.from("groups").select("id,name,owner_id").in("id", ids),
    createAdmin().from("group_members").select("group_id,user_id,role").in("group_id", ids),
    gmSelect((cols) => supabase.from("group_messages").select(cols).in("group_id", ids).order("created_at", { ascending: false }).limit(300)),
  ]);
  const members = (ms ?? []) as { group_id: string; user_id: string; role: string }[];
  const groups: GroupInfo[] = ((gs ?? []) as { id: string; name: string; owner_id: string }[]).map((g) => ({
    ...g, members: members.filter((m) => m.group_id === g.id).length, last: messages.find((m) => m.group_id === g.id) ?? null,
  })).sort((a, b) => (b.last?.created_at ?? "").localeCompare(a.last?.created_at ?? ""));

  const active = gid ? groups.find((g) => g.id === gid) ?? null : null;
  let thread: GroupMsg[] = [];
  let reactions: Reactions = {};
  let people: (Person & { role: string })[] = [];
  if (active) {
    thread = (await gmSelect((cols) => supabase.from("group_messages").select(cols).eq("group_id", active.id).order("created_at", { ascending: false }).limit(200))).reverse();
    reactions = await loadReactions(supabase, "group_message_reactions", thread.map((m) => m.id));
    const gm = members.filter((m) => m.group_id === active.id);
    const map = await peopleOf(gm.map((m) => m.user_id));
    people = gm.flatMap((m) => { const p = map.get(m.user_id); return p ? [{ ...p, role: m.role }] : []; });
  }
  // La clé d'invitation n'est lue que pour le propriétaire du groupe affiché.
  let joinKey: string | null = null;
  let keysAvailable = true;
  if (active && active.owner_id === user.id) {
    const k = await createAdmin().from("groups").select("join_key").eq("id", active.id).maybeSingle();
    if (k.error) keysAvailable = false; else joinKey = (k.data as { join_key: string | null } | null)?.join_key ?? null;
  }
  return { available: true as const, me: user.id, groups, active, thread, members: people, joinKey, keysAvailable, reactions };
}

// Annuaire des personnes inscrites (hors administrateurs, comptes suspendus ou non confirmés).
// « everyone » (administration) : inclut aussi les comptes non confirmés ou suspendus.
export async function loadDirectory(me: string, everyone = false): Promise<Person[]> {
  const admin = createAdmin();
  const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: everyone ? 500 : 200 });
  const now = Date.now();
  const users = (data?.users ?? []).filter((u) =>
    u.id !== me && u.email && u.app_metadata?.role !== "admin"
    && (everyone || (u.email_confirmed_at && !(u.banned_until && new Date(u.banned_until).getTime() > now))));
  const withPhoto = users.filter((u) => u.user_metadata?.avatar_v);
  const signed = withPhoto.length
    ? (await admin.storage.from("files").createSignedUrls(withPhoto.map((u) => `${u.id}/avatar.jpg`), 3600)).data ?? []
    : [];
  const photo = new Map(withPhoto.map((u, i) => [u.id, signed[i]?.signedUrl ?? null]));
  return users.map((u) => ({
    id: u.id, email: u.email ?? "", avatar: photo.get(u.id) ?? null,
    label: ((u.user_metadata?.display_name as string | undefined) || u.email || "?").slice(0, 80),
  })).sort((a, b) => a.label.localeCompare(b.label));
}
