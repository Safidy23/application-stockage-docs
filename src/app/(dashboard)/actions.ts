"use server";

import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";
import { hashCode, isUnlocked } from "@/lib/vault";

async function ctx() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Non authentifié");
  return { supabase, user: data.user };
}

const uuid = /^[0-9a-f-]{36}$/i;
function checkId(id: string) {
  if (!uuid.test(id)) throw new Error("Identifiant invalide");
}

type Client = Awaited<ReturnType<typeof ctx>>["supabase"];
async function nameOf(supabase: Client, id: string) {
  const { data } = await supabase.from("files").select("file_name").eq("id", id).maybeSingle();
  return data?.file_name ?? id;
}

// Toutes les requêtes passent par la session de l'utilisateur : la RLS limite
// chaque action à ses propres fichiers.

export async function setFavorite(id: string, value: boolean) {
  checkId(id);
  const { supabase } = await ctx();
  await supabase.from("files").update({ is_favorite: value, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function trashFile(id: string) {
  checkId(id);
  const { supabase, user } = await ctx();
  const name = await nameOf(supabase, id);
  await supabase.from("files").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  await logActivity(supabase, user, "trash", name);
  revalidatePath("/", "layout");
}

export async function restoreFile(id: string) {
  checkId(id);
  const { supabase, user } = await ctx();
  const name = await nameOf(supabase, id);
  await supabase.from("files").update({ deleted_at: null }).eq("id", id);
  await logActivity(supabase, user, "restore", name);
  revalidatePath("/", "layout");
}

export async function deleteForever(id: string) {
  checkId(id);
  const { supabase, user } = await ctx();
  const { data: file } = await supabase.from("files").select("storage_path,file_name").eq("id", id).single();
  if (!file) return;
  const { error } = await supabase.storage.from("files").remove([file.storage_path]);
  if (error) throw new Error("Suppression impossible");
  await supabase.from("files").delete().eq("id", id);
  await logActivity(supabase, user, "delete", file.file_name);
  revalidatePath("/", "layout");
}

export async function renameFile(id: string, name: string) {
  checkId(id);
  const clean = name.trim().replace(/[\\/]/g, "");
  if (!clean || clean.length > 255) throw new Error("Nom invalide");
  const { supabase, user } = await ctx();
  await supabase.from("files").update({ file_name: clean, updated_at: new Date().toISOString() }).eq("id", id);
  await logActivity(supabase, user, "rename", clean);
  revalidatePath("/", "layout");
}

// ttl plus long pour la lecture audio/vidéo (les requêtes de lecture continue ré-utilisent le lien).
export async function getFileUrl(id: string, download: boolean, stream = false) {
  checkId(id);
  const { supabase, user } = await ctx();
  let { data: file } = (await supabase.from("files").select("storage_path,file_name,is_vault").eq("id", id).single()) as {
    data: { storage_path: string; file_name: string; is_vault?: boolean } | null;
  };
  if (!file) {
    // Colonne is_vault absente (migration 0003 non appliquée) : ancien schéma.
    file = (await supabase.from("files").select("storage_path,file_name").eq("id", id).single()).data;
  }
  if (!file) throw new Error("Fichier introuvable");
  if (file.is_vault && !(await isUnlocked(user.id))) throw new Error("locked");
  const { data, error } = await supabase.storage
    .from("files")
    .createSignedUrl(file.storage_path, stream ? 3600 : 60, download ? { download: file.file_name } : undefined);
  if (error || !data) throw new Error("Lien indisponible");
  return data.signedUrl;
}

export type ShareOptions = {
  minutes: number;            // durée de validité (5 minutes à 365 jours)
  password?: string;          // verrouille le fichier partagé (4 caractères minimum)
  maxDownloads?: number | null; // nombre de téléchargements autorisés (illimité si vide)
  maxViews?: number | null;     // nombre d'ouvertures du lien autorisées (illimité si vide)
};

const intOrNull = (v: unknown) => (v === null || v === undefined || v === "" ? null : Math.floor(Number(v)));

export async function createShare(fileId: string, opts: ShareOptions) {
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) return { ok: false as const, error: "failed" as const };
  const minutes = Math.floor(Number(opts?.minutes));
  if (!Number.isFinite(minutes) || minutes < 5 || minutes > 525_600) return { ok: false as const, error: "duration" as const };
  const maxDownloads = intOrNull(opts.maxDownloads);
  const maxViews = intOrNull(opts.maxViews);
  for (const n of [maxDownloads, maxViews]) if (n !== null && (!Number.isFinite(n) || n < 1 || n > 1000)) return { ok: false as const, error: "limit" as const };
  const pw = String(opts.password ?? "");
  if (pw && (pw.length < 4 || pw.length > 200)) return { ok: false as const, error: "password" as const };

  const { supabase, user } = await ctx();
  const { data: target } = await supabase.from("files").select("is_vault").eq("id", fileId).maybeSingle();
  if (target?.is_vault) return { ok: false as const, error: "vault" as const };
  const token = randomBytes(32).toString("base64url");
  const token_hash = createHash("sha256").update(token).digest("hex");
  const expires_at = new Date(Date.now() + minutes * 60_000).toISOString();
  const extra = pw || maxDownloads !== null || maxViews !== null;
  const row: Record<string, unknown> = { file_id: fileId, token_hash, expires_at };
  if (pw) { const h = hashCode(pw); row.password_hash = h.hash; row.password_salt = h.salt; }
  if (maxDownloads !== null) row.max_downloads = maxDownloads;
  if (maxViews !== null) row.max_views = maxViews;
  const { error } = await supabase.from("share_links").insert(row);
  if (error) return { ok: false as const, error: (extra ? "missing" : "failed") as "missing" | "failed" };
  await logActivity(supabase, user, "share", await nameOf(supabase, fileId));
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  revalidatePath("/shares");
  // Le jeton n'est affiché qu'une fois : seule son empreinte est conservée.
  return { ok: true as const, link: `${proto}://${host}/s/${token}` };
}

export async function revokeShare(id: string) {
  checkId(id);
  const { supabase, user } = await ctx();
  await supabase.from("share_links").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  await logActivity(supabase, user, "unshare", id);
  revalidatePath("/shares");
}

export async function logUserProfile() {
  const { supabase, user } = await ctx();
  await logActivity(supabase, user, "profile");
}
