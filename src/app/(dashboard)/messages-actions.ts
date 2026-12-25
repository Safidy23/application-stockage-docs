"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { categoryOf } from "@/lib/files";
import { createAdmin, createClient } from "@/lib/supabase/server";
import { decrypt, encrypt, isCodeWrapped, newKey, unwrapKey, unwrapKeyWithCode, wrapKey, wrapKeyWithCode } from "@/lib/transfer-crypto";

const MAX_TRANSFER_BYTES = 20 * 1024 * 1024;
const uuid = /^[0-9a-f-]{36}$/i;

async function ctx() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Non authentifié");
  const u = data.user;
  const label = u.app_metadata?.role === "admin" ? "Administration"
    : ((u.user_metadata?.display_name as string | undefined) || u.email || "").slice(0, 80);
  return { supabase, user: u, label, admin: createAdmin() };
}

export type Sent = { id: string; created_at: string };

async function recipientExists(admin: ReturnType<typeof createAdmin>, id: string, self: string) {
  if (!uuid.test(id) || id === self) return false;
  const { data } = await admin.from("profiles").select("id").eq("id", id).maybeSingle();
  return Boolean(data);
}

// Recherche d'un destinataire par e-mail exact (pas d'annuaire public).
export async function findUser(email: string) {
  const { user, admin } = await ctx();
  const e = String(email ?? "").trim().toLowerCase();
  if (!e.includes("@") || e.length > 200) return { ok: false as const, error: "notfound" as const };
  const { data, error } = await admin.from("profiles").select("id,email").ilike("email", e.replace(/[%_]/g, "\\$&")).limit(1).maybeSingle();
  if (error) return { ok: false as const, error: "missing" as const };
  if (!data) return { ok: false as const, error: "notfound" as const };
  if (data.id === user.id) return { ok: false as const, error: "self" as const };
  return { ok: true as const, id: data.id as string };
}

export async function sendMessage(recipientId: string, body: string, replyTo?: string) {
  const { user, label, admin } = await ctx();
  const raw = String(body ?? "").trim();
  const locked = raw.startsWith("enc1:");
  if (locked && !/^enc1:[A-Za-z0-9+/]+=*$/.test(raw)) return { ok: false as const, error: "failed" as const };
  const text = locked ? raw : raw.slice(0, 2000);
  if (!text || text.length > 2000) return { ok: false as const, error: "empty" as const };
  if (!(await recipientExists(admin, recipientId, user.id))) return { ok: false as const, error: "notfound" as const };
  const { data, error } = await admin.from("messages")
    .insert({ sender_id: user.id, recipient_id: recipientId, sender_label: label, body: text, ...(replyTo && uuid.test(replyTo) ? { reply_to: replyTo } : {}) })
    .select("id,created_at").single();
  if (error) { console.error("sendMessage", error.message); return { ok: false as const, error: "failed" as const }; }
  return { ok: true as const, message: data as Sent };
}

export async function markRead(partnerId: string) {
  const { user, admin } = await ctx();
  if (!uuid.test(partnerId)) return;
  await admin.from("messages").update({ read_at: new Date().toISOString() })
    .eq("recipient_id", user.id).eq("sender_id", partnerId).is("read_at", null);
}

export type PickFile = { id: string; name: string; size: number; big?: boolean };

export async function listMyFiles(): Promise<PickFile[]> {
  const { supabase } = await ctx();
  let res = await supabase.from("files").select("id,file_name,file_size,is_vault").is("deleted_at", null)
    .order("created_at", { ascending: false }).limit(300);
  if (res.error) {
    res = (await supabase.from("files").select("id,file_name,file_size").is("deleted_at", null)
      .order("created_at", { ascending: false }).limit(300)) as typeof res;
  }
  return ((res.data ?? []) as { id: string; file_name: string; file_size: number; is_vault?: boolean }[])
    .filter((f) => !f.is_vault).map((f) => ({ id: f.id, name: f.file_name, size: f.file_size, big: f.file_size > MAX_TRANSFER_BYTES }));
}

// Transfert : copie chiffrée du document, remise au destinataire sous forme de message.
export async function sendFile(recipientId: string, fileId: string, note: string, code = "") {
  const { supabase, user, label, admin } = await ctx();
  if (!uuid.test(fileId)) return { ok: false as const, error: "failed" as const };
  const pw = String(code ?? "");
  if (pw && (pw.length < 4 || pw.length > 200)) return { ok: false as const, error: "failed" as const };
  if (!(await recipientExists(admin, recipientId, user.id))) return { ok: false as const, error: "notfound" as const };

  const { data: file } = await supabase.from("files")
    .select("file_name,file_size,category,storage_path").eq("id", fileId).is("deleted_at", null).maybeSingle();
  if (!file) return { ok: false as const, error: "failed" as const };
  const { data: vaultRow } = await supabase.from("files").select("is_vault").eq("id", fileId).maybeSingle();
  if ((vaultRow as { is_vault?: boolean } | null)?.is_vault) return { ok: false as const, error: "vault" as const };
  if (file.file_size > MAX_TRANSFER_BYTES) return { ok: false as const, error: "toobig" as const };

  const dl = await supabase.storage.from("files").download(file.storage_path);
  if (dl.error || !dl.data) return { ok: false as const, error: "failed" as const };
  const plain = Buffer.from(await dl.data.arrayBuffer());

  const key = newKey();
  const id = randomUUID();
  const path = `${recipientId}/${id}.enc`;
  const up = await admin.storage.from("transfers").upload(path, encrypt(plain, key), { contentType: "application/octet-stream" });
  if (up.error) return { ok: false as const, error: "failed" as const };

  const ins = await admin.from("transfers").insert({
    id, sender_id: user.id, recipient_id: recipientId, file_name: file.file_name, file_size: file.file_size,
    category: file.category, storage_path: path, wrapped_key: pw ? wrapKeyWithCode(key, pw) : wrapKey(key),
  });
  const msg = ins.error ? null : await admin.from("messages").insert({
    sender_id: user.id, recipient_id: recipientId, sender_label: label, body: String(note ?? "").trim().slice(0, 2000),
    transfer_id: id, attach_name: file.file_name, attach_size: file.file_size, attach_category: (pw ? "pw:" : "") + file.category,
  }).select("id,created_at").single();
  if (!msg || msg.error) {
    await admin.storage.from("transfers").remove([path]);
    if (!ins.error) await admin.from("transfers").delete().eq("id", id);
    return { ok: false as const, error: "failed" as const };
  }
  // Envoi en double (double clic, nouvelle tentative) : on ne garde que le premier message identique.
  const since = new Date(Date.now() - 20_000).toISOString();
  const { data: dups } = await admin.from("messages").select("id,created_at,transfer_id")
    .eq("sender_id", user.id).eq("recipient_id", recipientId).eq("attach_name", file.file_name)
    .eq("attach_size", file.file_size).gte("created_at", since).order("id", { ascending: true });
  const first = dups?.[0];
  if (first && first.id !== (msg.data as Sent).id) {
    await admin.from("messages").delete().eq("id", (msg.data as Sent).id);
    await admin.from("transfers").delete().eq("id", id);
    await admin.storage.from("transfers").remove([path]);
    return { ok: true as const, message: { id: first.id, created_at: first.created_at } as Sent, transferId: first.transfer_id as string, name: file.file_name, size: file.file_size, category: file.category as string };
  }
  await logActivity(supabase, user, "transfer.send", file.file_name);
  return { ok: true as const, message: msg.data as Sent, transferId: id, name: file.file_name, size: file.file_size, category: file.category as string };
}

// Le destinataire range le document reçu (déchiffré) dans ses propres fichiers.
export async function saveTransfer(transferId: string, code = "") {
  const { supabase, user, admin } = await ctx();
  if (!uuid.test(transferId)) return { ok: false as const, error: "failed" as const };
  const { data: tr } = await admin.from("transfers").select("*").eq("id", transferId).eq("recipient_id", user.id).maybeSingle();
  if (!tr) return { ok: false as const, error: "failed" as const };
  const key = isCodeWrapped(tr.wrapped_key) ? unwrapKeyWithCode(tr.wrapped_key, String(code ?? "")) : unwrapKey(tr.wrapped_key);
  if (!key) return { ok: false as const, error: "code" as const };
  const dl = await admin.storage.from("transfers").download(tr.storage_path);
  if (dl.error || !dl.data) return { ok: false as const, error: "failed" as const };
  const plain = decrypt(Buffer.from(await dl.data.arrayBuffer()), key);

  const ext = (tr.file_name.split(".").pop() ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 10);
  const fid = randomUUID();
  const path = `${user.id}/${fid}${ext ? "." + ext : ""}`;
  const up = await supabase.storage.from("files").upload(path, plain, { contentType: "application/octet-stream" });
  if (up.error) return { ok: false as const, error: "failed" as const };
  const { error } = await supabase.from("files").insert({
    id: fid, file_name: tr.file_name, file_type: null, category: categoryOf(tr.file_name, ""),
    file_size: tr.file_size, storage_path: path,
  });
  if (error) { await supabase.storage.from("files").remove([path]); return { ok: false as const, error: "failed" as const }; }
  await logActivity(supabase, user, "transfer.save", tr.file_name);
  revalidatePath("/files");
  return { ok: true as const };
}
