"use server";

import { randomUUID } from "node:crypto";
import { createAdmin, createClient } from "@/lib/supabase/server";
import { loadDirectory } from "@/lib/social";
import type { Person } from "@/lib/people";

const uuid = /^[0-9a-f-]{36}$/i;
const EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "😡"];
type Kind = "dm" | "group";
type Admin = ReturnType<typeof createAdmin>;

async function ctx() {
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) throw new Error("Non authentifié");
  const u = data.user;
  const label = u.app_metadata?.role === "admin" ? "Administration"
    : ((u.user_metadata?.display_name as string | undefined) || u.email || "").slice(0, 80);
  return { user: u, label, admin: createAdmin(), isAdmin: u.app_metadata?.role === "admin" };
}

const TABLE = { dm: "messages", group: "group_messages" } as const;
const REACT = { dm: "message_reactions", group: "group_message_reactions" } as const;

type Row = {
  id: string; sender_id: string; body: string; deleted_at: string | null;
  recipient_id?: string; group_id?: string; transfer_id?: string | null;
  attach_name?: string | null; attach_size?: number | null; attach_category?: string | null; forwarded?: boolean;
};

// Charge un message et vérifie que la personne a le droit d'y toucher (participant ou membre du groupe).
async function access(admin: Admin, kind: Kind, id: string, me: string) {
  if (!uuid.test(id)) return null;
  const { data } = await admin.from(TABLE[kind]).select("*").eq("id", id).maybeSingle();
  const m = data as Row | null;
  if (!m) return null;
  if (kind === "dm") return m.sender_id === me || m.recipient_id === me ? m : null;
  const { data: mem } = await admin.from("group_members").select("user_id").eq("group_id", m.group_id!).eq("user_id", me).maybeSingle();
  return mem ? m : null;
}

// Modifier : seulement ses propres messages texte (ni verrouillés par code, ni documents).
export async function editMessage(kind: Kind, id: string, body: string) {
  const { user, admin } = await ctx();
  const text = String(body ?? "").trim().slice(0, 2000);
  if (!text) return { ok: false as const, error: "empty" as const };
  const m = await access(admin, kind, id, user.id);
  if (!m || m.sender_id !== user.id || m.deleted_at || m.body.startsWith("enc1:") || m.attach_name) return { ok: false as const, error: "failed" as const };
  const { error } = await admin.from(TABLE[kind]).update({ body: text, edited_at: new Date().toISOString() }).eq("id", id);
  return error ? { ok: false as const, error: (/column|schema/i.test(error.message) ? "missing" : "failed") as "missing" | "failed" } : { ok: true as const };
}

// Supprimer : le message disparaît pour tout le monde (il reste « Message supprimé »). Le document joint est effacé.
export async function deleteMessage(kind: Kind, id: string) {
  const { user, admin } = await ctx();
  const m = await access(admin, kind, id, user.id);
  if (!m || m.deleted_at) return { ok: false as const, error: "failed" as const };
  if (m.sender_id !== user.id) {
    // Dans un groupe, son propriétaire peut aussi supprimer les messages des autres.
    const { data: g } = kind === "group" ? await admin.from("groups").select("owner_id").eq("id", m.group_id!).maybeSingle() : { data: null };
    if (g?.owner_id !== user.id) return { ok: false as const, error: "failed" as const };
  }
  if (kind === "dm" && m.transfer_id) {
    const { data: tr } = await admin.from("transfers").select("storage_path").eq("id", m.transfer_id).maybeSingle();
    if (tr) await admin.storage.from("transfers").remove([tr.storage_path]);
    await admin.from("transfers").delete().eq("id", m.transfer_id);
  }
  const upd: Record<string, unknown> = { body: "", deleted_at: new Date().toISOString() };
  if (kind === "dm") Object.assign(upd, { transfer_id: null, attach_name: null, attach_size: null, attach_category: null });
  const { error } = await admin.from(TABLE[kind]).update(upd).eq("id", id);
  if (error) return { ok: false as const, error: (/column|schema/i.test(error.message) ? "missing" : "failed") as "missing" | "failed" };
  await admin.from(REACT[kind]).delete().eq("message_id", id);
  return { ok: true as const };
}

// Réagir : une seule réaction par personne ; renvoyer la même la retire ; emoji = null la retire.
export async function reactMessage(kind: Kind, id: string, emoji: string | null) {
  const { user, admin } = await ctx();
  const m = await access(admin, kind, id, user.id);
  if (!m || m.deleted_at) return { ok: false as const, error: "failed" as const };
  if (emoji === null) {
    await admin.from(REACT[kind]).delete().eq("message_id", id).eq("user_id", user.id);
    return { ok: true as const };
  }
  if (!EMOJIS.includes(emoji)) return { ok: false as const, error: "failed" as const };
  const { error } = await admin.from(REACT[kind]).upsert({ message_id: id, user_id: user.id, emoji }, { onConflict: "message_id,user_id" });
  return error ? { ok: false as const, error: "missing" as const } : { ok: true as const };
}

export type ForwardTargets = { people: Person[]; groups: { id: string; name: string }[] };

export async function forwardTargets(): Promise<ForwardTargets> {
  const { user, admin, isAdmin } = await ctx();
  const [people, mem] = await Promise.all([
    loadDirectory(user.id, isAdmin).catch(() => [] as Person[]),
    admin.from("group_members").select("group_id,groups(name)").eq("user_id", user.id),
  ]);
  const groups = ((mem.data ?? []) as unknown as { group_id: string; groups: { name: string } | null }[])
    .map((g) => ({ id: g.group_id, name: g.groups?.name ?? "?" })).sort((a, b) => a.name.localeCompare(b.name));
  return { people, groups };
}

// Transférer un message vers une personne ou un groupe (les documents : vers une personne seulement).
export async function forwardMessage(kind: Kind, id: string, target: { type: "user" | "group"; id: string }) {
  const { user, label, admin } = await ctx();
  const src = await access(admin, kind, id, user.id);
  if (!src || src.deleted_at || !uuid.test(target?.id ?? "")) return { ok: false as const, error: "failed" as const };
  const hasFile = Boolean(src.attach_name);

  if (target.type === "group") {
    if (hasFile) return { ok: false as const, error: "file-group" as const };
    const { data: mem } = await admin.from("group_members").select("user_id").eq("group_id", target.id).eq("user_id", user.id).maybeSingle();
    if (!mem) return { ok: false as const, error: "failed" as const };
    const { error } = await admin.from("group_messages").insert({ group_id: target.id, sender_id: user.id, sender_label: label, body: src.body, forwarded: true });
    return error ? { ok: false as const, error: "failed" as const } : { ok: true as const };
  }

  if (target.id === user.id) return { ok: false as const, error: "failed" as const };
  const { data: prof } = await admin.from("profiles").select("id").eq("id", target.id).maybeSingle();
  if (!prof) return { ok: false as const, error: "failed" as const };
  const row: Record<string, unknown> = { sender_id: user.id, recipient_id: target.id, sender_label: label, body: src.body, forwarded: true };

  if (hasFile) {
    // Le document chiffré est copié pour le nouveau destinataire (même clé, donc même code éventuel).
    const { data: tr } = await admin.from("transfers").select("*").eq("id", src.transfer_id ?? "").maybeSingle();
    if (!tr || (tr.sender_id !== user.id && tr.recipient_id !== user.id)) return { ok: false as const, error: "failed" as const };
    const dl = await admin.storage.from("transfers").download(tr.storage_path);
    if (dl.error || !dl.data) return { ok: false as const, error: "failed" as const };
    const nid = randomUUID();
    const path = `${target.id}/${nid}.enc`;
    const up = await admin.storage.from("transfers").upload(path, Buffer.from(await dl.data.arrayBuffer()), { contentType: "application/octet-stream" });
    if (up.error) return { ok: false as const, error: "failed" as const };
    const ins = await admin.from("transfers").insert({
      id: nid, sender_id: user.id, recipient_id: target.id, file_name: tr.file_name, file_size: tr.file_size,
      category: tr.category, storage_path: path, wrapped_key: tr.wrapped_key,
    });
    if (ins.error) { await admin.storage.from("transfers").remove([path]); return { ok: false as const, error: "failed" as const }; }
    Object.assign(row, { transfer_id: nid, attach_name: src.attach_name, attach_size: src.attach_size, attach_category: src.attach_category });
  }
  const { error } = await admin.from("messages").insert(row);
  return error ? { ok: false as const, error: "failed" as const } : { ok: true as const };
}
