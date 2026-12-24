"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { createAdmin, createClient } from "@/lib/supabase/server";
import {
  clearUnlocked, hashCode, isUnlocked, LOCK_MINUTES, MAX_ATTEMPTS, MIN_CODE_LENGTH, setUnlocked, verifyCode,
} from "@/lib/vault";

async function ctx() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Non authentifié");
  return { supabase, user: data.user, admin: createAdmin() };
}

const uuid = /^[0-9a-f-]{36}$/i;

export type VaultState = { hasCode: boolean; unlocked: boolean; retryInMinutes: number };

async function loadSettings(userId: string) {
  const { admin } = await ctx();
  const { data } = await admin.from("vault_settings")
    .select("pin_hash,salt,failed_attempts,locked_until").eq("user_id", userId).maybeSingle();
  return data;
}

export async function getVaultState(): Promise<VaultState> {
  const { user } = await ctx();
  const s = await loadSettings(user.id);
  const wait = s?.locked_until ? Math.ceil((new Date(s.locked_until).getTime() - Date.now()) / 60000) : 0;
  return { hasCode: Boolean(s), unlocked: await isUnlocked(user.id), retryInMinutes: Math.max(0, wait) };
}

export async function setupVault(code: string) {
  const { user, admin, supabase } = await ctx();
  if (typeof code !== "string" || code.length < MIN_CODE_LENGTH || code.length > 100) return { ok: false as const, error: "short" as const };
  if (await loadSettings(user.id)) return { ok: false as const, error: "exists" as const };
  const { hash, salt } = hashCode(code);
  const { error } = await admin.from("vault_settings").insert({ user_id: user.id, pin_hash: hash, salt });
  if (error) return { ok: false as const, error: "failed" as const };
  await setUnlocked(user.id);
  await logActivity(supabase, user, "vault.setup");
  revalidatePath("/vault");
  return { ok: true as const };
}

export async function unlockVault(code: string) {
  const { user, admin, supabase } = await ctx();
  const s = await loadSettings(user.id);
  if (!s) return { ok: false as const, error: "nocode" as const };

  if (s.locked_until && new Date(s.locked_until).getTime() > Date.now()) {
    const minutes = Math.ceil((new Date(s.locked_until).getTime() - Date.now()) / 60000);
    return { ok: false as const, error: "locked" as const, minutes };
  }
  if (typeof code === "string" && code.length <= 100 && verifyCode(code, s.salt, s.pin_hash)) {
    await admin.from("vault_settings").update({ failed_attempts: 0, locked_until: null }).eq("user_id", user.id);
    await setUnlocked(user.id);
    await logActivity(supabase, user, "vault.unlock");
    revalidatePath("/vault");
    return { ok: true as const };
  }
  const attempts = s.failed_attempts + 1;
  const lock = attempts >= MAX_ATTEMPTS;
  await admin.from("vault_settings").update({
    failed_attempts: lock ? 0 : attempts,
    locked_until: lock ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : null,
  }).eq("user_id", user.id);
  await logActivity(supabase, user, "vault.fail"); // jamais le code saisi
  return { ok: false as const, error: lock ? ("locked" as const) : ("wrong" as const), minutes: LOCK_MINUTES, left: MAX_ATTEMPTS - attempts };
}

export async function lockVault() {
  await clearUnlocked();
  revalidatePath("/vault");
}

export async function changeVaultCode(oldCode: string, newCode: string) {
  const { user, admin } = await ctx();
  if (!(await isUnlocked(user.id))) return { ok: false as const, error: "locked" as const };
  const s = await loadSettings(user.id);
  if (!s || !verifyCode(oldCode, s.salt, s.pin_hash)) return { ok: false as const, error: "wrong" as const };
  if (typeof newCode !== "string" || newCode.length < MIN_CODE_LENGTH || newCode.length > 100) return { ok: false as const, error: "short" as const };
  const { hash, salt } = hashCode(newCode);
  await admin.from("vault_settings").update({ pin_hash: hash, salt, updated_at: new Date().toISOString() }).eq("user_id", user.id);
  return { ok: true as const };
}

// Placer un fichier dans le coffre exige que le coffre existe ; l'en retirer exige qu'il soit déverrouillé.
export async function setFileInVault(fileId: string, value: boolean) {
  if (!uuid.test(fileId)) throw new Error("Identifiant invalide");
  const { user, supabase } = await ctx();
  if (value) {
    if (!(await loadSettings(user.id))) return { ok: false as const, error: "no-vault" as const };
  } else if (!(await isUnlocked(user.id))) {
    return { ok: false as const, error: "locked" as const };
  }
  const { data: file } = await supabase.from("files").select("file_name").eq("id", fileId).maybeSingle();
  await supabase.from("files").update({ is_vault: value, updated_at: new Date().toISOString() }).eq("id", fileId);
  // Un fichier mis au coffre ne doit plus être partagé : on révoque ses liens actifs.
  if (value) await supabase.from("share_links").update({ revoked_at: new Date().toISOString() }).eq("file_id", fileId).is("revoked_at", null);
  await logActivity(supabase, user, value ? "vault.in" : "vault.out", file?.file_name);
  revalidatePath("/", "layout");
  return { ok: true as const };
}
