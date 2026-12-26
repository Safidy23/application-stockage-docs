"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createAdmin, createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f-]{36}$/i;
const EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "😡"];

async function ctx() {
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) throw new Error("Non authentifié");
  const u = data.user;
  const label = ((u.user_metadata?.display_name as string | undefined) || u.email || "").slice(0, 80);
  return { user: u, label, admin: createAdmin() };
}

// Le profil doit exister, être confirmé, ne pas être administrateur, et avoir une photo.
async function target(admin: ReturnType<typeof createAdmin>, id: string) {
  if (!uuid.test(id)) return null;
  const { data } = await admin.auth.admin.getUserById(id);
  const u = data.user;
  if (!u || u.app_metadata?.role === "admin" || !u.email_confirmed_at) return null;
  return u;
}

export async function reactProfile(profileId: string, emoji: string | null) {
  const { user, admin } = await ctx();
  if (!(await target(admin, profileId))) return { ok: false as const, error: "failed" as const };
  if (emoji === null) {
    await admin.from("profile_reactions").delete().eq("profile_id", profileId).eq("user_id", user.id);
  } else {
    if (!EMOJIS.includes(emoji)) return { ok: false as const, error: "failed" as const };
    const { error } = await admin.from("profile_reactions").upsert({ profile_id: profileId, user_id: user.id, emoji }, { onConflict: "profile_id,user_id" });
    if (error) return { ok: false as const, error: "missing" as const };
  }
  revalidatePath(`/people/${profileId}`);
  return { ok: true as const };
}

export async function addProfileComment(profileId: string, body: string, parentId?: string | null) {
  const { user, label, admin } = await ctx();
  const text = String(body ?? "").trim().slice(0, 500);
  if (!text) return { ok: false as const, error: "empty" as const };
  if (!(await target(admin, profileId))) return { ok: false as const, error: "failed" as const };
  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count, error: e0 } = await admin.from("profile_comments").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if (e0) return { ok: false as const, error: "missing" as const };
  if ((count ?? 0) >= 30) return { ok: false as const, error: "rate" as const };
  const row: Record<string, unknown> = { profile_id: profileId, user_id: user.id, user_label: label, body: text };
  if (parentId) {
    if (!uuid.test(parentId)) return { ok: false as const, error: "failed" as const };
    const { data: par, error: pe } = await admin.from("profile_comments").select("id,profile_id,parent_id").eq("id", parentId).maybeSingle();
    if (pe) return { ok: false as const, error: "missing" as const };
    if (!par || par.profile_id !== profileId) return { ok: false as const, error: "failed" as const };
    // Un seul niveau de réponses : répondre à une réponse rattache à son commentaire d'origine.
    row.parent_id = par.parent_id ?? par.id;
  }
  const { error } = await admin.from("profile_comments").insert(row);
  if (error) return { ok: false as const, error: "failed" as const };
  revalidatePath(`/people/${profileId}`);
  return { ok: true as const };
}

// Supprimer un commentaire : son auteur, ou le propriétaire du profil.
export async function deleteProfileComment(commentId: string) {
  const { user, admin } = await ctx();
  if (!uuid.test(commentId)) return { ok: false as const };
  const { data: c } = await admin.from("profile_comments").select("id,user_id,profile_id").eq("id", commentId).maybeSingle();
  if (!c || (c.user_id !== user.id && c.profile_id !== user.id)) return { ok: false as const };
  await admin.from("profile_comments").delete().eq("id", commentId);
  revalidatePath(`/people/${c.profile_id}`);
  return { ok: true as const };
}

export async function reactComment(commentId: string, emoji: string | null) {
  const { user, admin } = await ctx();
  if (!uuid.test(commentId)) return { ok: false as const, error: "failed" as const };
  const { data: c } = await admin.from("profile_comments").select("id,profile_id").eq("id", commentId).maybeSingle();
  if (!c) return { ok: false as const, error: "failed" as const };
  if (emoji === null) {
    await admin.from("profile_comment_reactions").delete().eq("comment_id", commentId).eq("user_id", user.id);
  } else {
    if (!EMOJIS.includes(emoji)) return { ok: false as const, error: "failed" as const };
    const { error } = await admin.from("profile_comment_reactions").upsert({ comment_id: commentId, user_id: user.id, emoji }, { onConflict: "comment_id,user_id" });
    if (error) return { ok: false as const, error: "missing" as const };
  }
  revalidatePath(`/people/${c.profile_id}`);
  return { ok: true as const };
}

// Partager : envoie le lien de la photo de profil dans une conversation ou un groupe.
export async function shareProfile(profileId: string, dest: { type: "user" | "group"; id: string }): Promise<{ ok: true } | { ok: false; error: "failed" | "missing" }> {
  const { user, label, admin } = await ctx();
  const owner = await target(admin, profileId);
  if (!owner || !uuid.test(dest?.id ?? "")) return { ok: false, error: "failed" };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const name = ((owner.user_metadata?.display_name as string | undefined) || owner.email || "").slice(0, 60);
  const body = `📷 ${name}\n${proto}://${host}/people/${profileId}`;
  const rec = await admin.from("profile_shares").insert({ profile_id: profileId, user_id: user.id });
  if (rec.error) return { ok: false, error: "missing" };

  if (dest.type === "group") {
    const { data: m } = await admin.from("group_members").select("user_id").eq("group_id", dest.id).eq("user_id", user.id).maybeSingle();
    if (!m) return { ok: false, error: "failed" };
    const { error } = await admin.from("group_messages").insert({ group_id: dest.id, sender_id: user.id, sender_label: label, body });
    if (error) return { ok: false, error: "failed" };
  } else {
    if (dest.id === user.id) return { ok: false, error: "failed" };
    const { data: p } = await admin.from("profiles").select("id").eq("id", dest.id).maybeSingle();
    if (!p) return { ok: false, error: "failed" };
    const { error } = await admin.from("messages").insert({ sender_id: user.id, recipient_id: dest.id, sender_label: label, body });
    if (error) return { ok: false, error: "failed" };
  }
  revalidatePath(`/people/${profileId}`);
  return { ok: true as const };
}
