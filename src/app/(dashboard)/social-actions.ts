"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createAdmin, createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f-]{36}$/i;
type Admin = ReturnType<typeof createAdmin>;

async function ctx() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Non authentifié");
  const u = data.user;
  const label = ((u.user_metadata?.display_name as string | undefined) || u.email || "").slice(0, 80);
  return { supabase, user: u, label, admin: createAdmin() };
}

async function friendshipOf(admin: Admin, a: string, b: string) {
  const { data } = await admin.from("friendships").select("id,requester_id,addressee_id,status")
    .or(`and(requester_id.eq.${a},addressee_id.eq.${b}),and(requester_id.eq.${b},addressee_id.eq.${a})`).maybeSingle();
  return data as { id: string; requester_id: string; addressee_id: string; status: string } | null;
}
const areFriends = async (admin: Admin, a: string, b: string) => (await friendshipOf(admin, a, b))?.status === "accepted";

// ---- Amis -----------------------------------------------------------------

export async function requestFriend(email: string) {
  const { user, admin } = await ctx();
  const e = String(email ?? "").trim().toLowerCase();
  if (!e.includes("@") || e.length > 200) return { ok: false as const, error: "notfound" as const };
  const { data: p, error } = await admin.from("profiles").select("id").ilike("email", e.replace(/[%_]/g, "\\$&")).limit(1).maybeSingle();
  if (error) return { ok: false as const, error: "missing" as const };
  if (!p) return { ok: false as const, error: "notfound" as const };
  return sendRequest(admin, user.id, p.id);
}

// Même demande, depuis la liste des personnes inscrites.
export async function requestFriendById(targetId: string) {
  const { user, admin } = await ctx();
  if (!uuid.test(targetId)) return { ok: false as const, error: "notfound" as const };
  const { data } = await admin.auth.admin.getUserById(targetId);
  if (!data.user || data.user.app_metadata?.role === "admin") return { ok: false as const, error: "notfound" as const };
  return sendRequest(admin, user.id, targetId);
}

async function sendRequest(admin: Admin, me: string, target: string) {
  const user = { id: me };
  const p = { id: target };
  if (p.id === user.id) return { ok: false as const, error: "self" as const };

  const existing = await friendshipOf(admin, user.id, p.id);
  if (existing?.status === "accepted") return { ok: false as const, error: "already" as const };
  if (existing) {
    // Il m'avait déjà invité : l'invitation croisée vaut acceptation.
    if (existing.addressee_id === user.id) {
      await admin.from("friendships").update({ status: "accepted" }).eq("id", existing.id);
      revalidatePath("/friends");
      return { ok: true as const, accepted: true as const };
    }
    return { ok: false as const, error: "pending" as const };
  }
  const ins = await admin.from("friendships").insert({ requester_id: user.id, addressee_id: p.id });
  if (ins.error) return { ok: false as const, error: "failed" as const };
  revalidatePath("/friends");
  return { ok: true as const, accepted: false as const };
}

export async function respondFriend(friendshipId: string, accept: boolean) {
  const { user, admin } = await ctx();
  if (!uuid.test(friendshipId)) return { ok: false as const };
  const q = accept
    ? admin.from("friendships").update({ status: "accepted" })
    : admin.from("friendships").delete();
  const { error } = await q.eq("id", friendshipId).eq("addressee_id", user.id).eq("status", "pending");
  revalidatePath("/friends");
  return { ok: !error };
}

// Retire un ami, ou annule une demande envoyée.
export async function removeFriendship(friendshipId: string) {
  const { user, admin } = await ctx();
  if (!uuid.test(friendshipId)) return { ok: false as const };
  const { error } = await admin.from("friendships").delete().eq("id", friendshipId)
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
  revalidatePath("/friends");
  return { ok: !error };
}

// ---- Groupes ---------------------------------------------------------------

export async function createGroup(name: string, memberIds: string[]) {
  const { user, admin } = await ctx();
  const n = String(name ?? "").trim().slice(0, 60);
  if (!n) return { ok: false as const, error: "name" as const };
  const ids = [...new Set((memberIds ?? []).filter((i) => uuid.test(i) && i !== user.id))].slice(0, 49);
  for (const id of ids) if (!(await registered(admin, id))) return { ok: false as const, error: "notfound" as const };

  const { data: g, error } = await admin.from("groups").insert({ name: n, owner_id: user.id }).select("id").single();
  if (error || !g) return { ok: false as const, error: "failed" as const };
  const { error: e2 } = await admin.from("group_members").insert([
    { group_id: g.id, user_id: user.id, role: "owner" },
    ...ids.map((id) => ({ group_id: g.id, user_id: id, role: "member" })),
  ]);
  if (e2) { await admin.from("groups").delete().eq("id", g.id); return { ok: false as const, error: "failed" as const }; }
  revalidatePath("/groups");
  return { ok: true as const, id: g.id as string };
}

// Toute personne inscrite peut être ajoutée à un groupe (pas seulement les amis).
async function registered(admin: Admin, id: string) {
  const { data } = await admin.from("profiles").select("id").eq("id", id).maybeSingle();
  return Boolean(data);
}

async function ownerOf(admin: Admin, groupId: string, userId: string) {
  if (!uuid.test(groupId)) return false;
  const { data } = await admin.from("groups").select("owner_id").eq("id", groupId).maybeSingle();
  return data?.owner_id === userId;
}

export async function addGroupMember(groupId: string, userId: string) {
  const { user, admin } = await ctx();
  if (!uuid.test(userId) || !(await ownerOf(admin, groupId, user.id))) return { ok: false as const };
  if (!(await registered(admin, userId))) return { ok: false as const };
  const { count } = await admin.from("group_members").select("user_id", { count: "exact", head: true }).eq("group_id", groupId);
  if ((count ?? 0) >= 50) return { ok: false as const };
  const { error } = await admin.from("group_members").insert({ group_id: groupId, user_id: userId, role: "member" });
  revalidatePath("/groups");
  return { ok: !error };
}

export async function removeGroupMember(groupId: string, userId: string) {
  const { user, admin } = await ctx();
  if (!uuid.test(userId) || userId === user.id || !(await ownerOf(admin, groupId, user.id))) return { ok: false as const };
  const { error } = await admin.from("group_members").delete().eq("group_id", groupId).eq("user_id", userId);
  revalidatePath("/groups");
  return { ok: !error };
}

export async function leaveGroup(groupId: string) {
  const { user, admin } = await ctx();
  if (!uuid.test(groupId) || (await ownerOf(admin, groupId, user.id))) return { ok: false as const };
  const { error } = await admin.from("group_members").delete().eq("group_id", groupId).eq("user_id", user.id);
  revalidatePath("/groups");
  return { ok: !error };
}

export async function deleteGroup(groupId: string) {
  const { user, admin } = await ctx();
  if (!(await ownerOf(admin, groupId, user.id))) return { ok: false as const };
  const { error } = await admin.from("groups").delete().eq("id", groupId);
  revalidatePath("/groups");
  return { ok: !error };
}

export async function sendGroupMessage(groupId: string, body: string) {
  const { user, label, admin } = await ctx();
  const text = String(body ?? "").trim().slice(0, 2000);
  if (!text || !uuid.test(groupId)) return { ok: false as const };
  const { data: m } = await admin.from("group_members").select("user_id").eq("group_id", groupId).eq("user_id", user.id).maybeSingle();
  if (!m) return { ok: false as const };
  const { data, error } = await admin.from("group_messages")
    .insert({ group_id: groupId, sender_id: user.id, sender_label: label, body: text }).select("id,created_at").single();
  if (error) return { ok: false as const };
  return { ok: true as const, id: data.id as string };
}

// ---- Abonnement au développeur (cœur du pied de page) ------------------------

export async function toggleFollow(follow: boolean) {
  const { supabase, user } = await ctx();
  const res = follow
    ? await supabase.from("dev_follows").upsert({ user_id: user.id })
    : await supabase.from("dev_follows").delete().eq("user_id", user.id);
  return { ok: !res.error };
}

// ---- Clé d'invitation ------------------------------------------------------
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O/1/I pour éviter les confusions
const newKey = () => Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const normKey = (k: string) => String(k ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

// Le propriétaire génère (ou renouvelle) la clé, ou la désactive.
export async function setGroupKey(groupId: string, mode: "generate" | "remove") {
  const { user, admin } = await ctx();
  if (!(await ownerOf(admin, groupId, user.id))) return { ok: false as const, error: "failed" as const };
  const key = mode === "generate" ? newKey() : null;
  const { error } = await admin.from("groups").update({ join_key: key }).eq("id", groupId);
  if (error) return { ok: false as const, error: "missing" as const };
  revalidatePath("/groups");
  return { ok: true as const, key };
}

// Rejoindre un groupe avec sa clé.
export async function joinGroup(rawKey: string) {
  const { user, admin } = await ctx();
  const key = normKey(rawKey);
  if (key.length !== 12) return { ok: false as const, error: "bad" as const };
  const { data: g, error } = await admin.from("groups").select("id").eq("join_key", key).maybeSingle();
  if (error) return { ok: false as const, error: "missing" as const };
  if (!g) return { ok: false as const, error: "bad" as const };
  const { data: m } = await admin.from("group_members").select("user_id").eq("group_id", g.id).eq("user_id", user.id).maybeSingle();
  if (m) return { ok: true as const, id: g.id as string, already: true as const };
  const { count } = await admin.from("group_members").select("user_id", { count: "exact", head: true }).eq("group_id", g.id);
  if ((count ?? 0) >= 50) return { ok: false as const, error: "full" as const };
  const { error: e2 } = await admin.from("group_members").insert({ group_id: g.id, user_id: user.id, role: "member" });
  if (e2) return { ok: false as const, error: "bad" as const };
  revalidatePath("/groups");
  return { ok: true as const, id: g.id as string, already: false as const };
}
