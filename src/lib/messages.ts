import { createAdmin } from "@/lib/supabase/server";
import { requireUser } from "@/lib/queries";

export type Msg = {
  id: string; sender_id: string; recipient_id: string; sender_label: string; body: string;
  transfer_id: string | null; attach_name: string | null; attach_size: number | null; attach_category: string | null;
  created_at: string; read_at: string | null;
  reply_to: string | null; edited_at: string | null; deleted_at: string | null; forwarded: boolean;
};
export type Reactions = Record<string, Record<string, string>>; // message -> (utilisateur -> emoji)
export type Conversation = { id: string; label: string; last: Msg; unread: number };

const COLS_OLD = "id,sender_id,recipient_id,sender_label,body,transfer_id,attach_name,attach_size,attach_category,created_at,read_at";
const COLS = COLS_OLD + ",reply_to,edited_at,deleted_at,forwarded";
const DEFAULTS = { reply_to: null, edited_at: null, deleted_at: null, forwarded: false };

// Réactions d'une liste de messages (table message_reactions ou group_message_reactions).
export async function loadReactions(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], table: string, ids: string[]): Promise<Reactions> {
  if (ids.length === 0) return {};
  const { data, error } = await supabase.from(table).select("message_id,user_id,emoji").in("message_id", ids);
  if (error) return {};
  const out: Reactions = {};
  for (const r of (data ?? []) as { message_id: string; user_id: string; emoji: string }[]) (out[r.message_id] ??= {})[r.user_id] = r.emoji;
  return out;
}

async function labelsOf(ids: string[]) {
  const admin = createAdmin();
  const map = new Map<string, string>();
  await Promise.all(ids.map(async (id) => {
    const { data } = await admin.auth.admin.getUserById(id);
    const u = data.user;
    map.set(id, u?.app_metadata?.role === "admin" ? "Administration"
      : ((u?.user_metadata?.display_name as string | undefined) || u?.email || "?").slice(0, 80));
  }));
  return map;
}

export async function loadMessaging(withId?: string) {
  const { supabase, user } = await requireUser();
  let res = await supabase.from("messages").select(COLS).order("created_at", { ascending: false }).limit(500);
  if (res.error) res = (await supabase.from("messages").select(COLS_OLD).order("created_at", { ascending: false }).limit(500)) as typeof res; // migration 0010 absente
  if (res.error) return { available: false as const };
  const all = ((res.data ?? []) as unknown as Partial<Msg>[]).map((m) => ({ ...DEFAULTS, ...m })) as Msg[];

  const byPartner = new Map<string, Msg[]>();
  for (const m of all) {
    const p = m.sender_id === user.id ? m.recipient_id : m.sender_id;
    byPartner.set(p, [...(byPartner.get(p) ?? []), m]);
  }
  const ids = new Set(byPartner.keys());
  if (withId) ids.add(withId);
  const labels = await labelsOf([...ids].slice(0, 40));

  const conversations: Conversation[] = [...byPartner.entries()].map(([id, ms]) => ({
    id, label: labels.get(id) ?? "?", last: ms[0],
    unread: ms.filter((m) => m.recipient_id === user.id && !m.read_at).length,
  }));
  const thread = withId ? (byPartner.get(withId) ?? []).slice(0, 200).reverse() : [];
  const reactions = await loadReactions(supabase, "message_reactions", thread.map((m) => m.id));
  return {
    available: true as const, me: user.id, conversations,
    partner: withId ? { id: withId, label: labels.get(withId) ?? "?" } : null, thread, reactions,
  };
}
