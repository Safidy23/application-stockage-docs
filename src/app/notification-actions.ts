"use server";

import { readState } from "@/lib/notifications";
import { createAdmin, createClient } from "@/lib/supabase/server";

async function me() {
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) throw new Error("Non authentifié");
  return data.user;
}

async function patch(fn: (m: Record<string, unknown>, s: ReturnType<typeof readState>) => Record<string, unknown>) {
  const user = await me();
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  await createAdmin().auth.admin.updateUserById(user.id, { user_metadata: { ...meta, ...fn(meta, readState(user)) } });
  return { ok: true as const };
}

export async function notifMarkRead() {
  return patch(() => ({ notif_seen_at: new Date().toISOString() }));
}

// Supprime tout ce qui existe jusqu'à maintenant.
export async function notifClearAll() {
  return patch(() => {
    const now = new Date().toISOString();
    return { notif_seen_at: now, notif_cleared_at: now, notif_dismissed: [] };
  });
}

export async function notifDismiss(ids: string[]) {
  const clean = (ids ?? []).filter((i) => typeof i === "string" && i.length < 120).slice(0, 100);
  return patch((_m, s) => ({ notif_dismissed: [...s.dismissed, ...clean].slice(-300) }));
}

export async function notifSetMuted(types: string[]) {
  const clean = (types ?? []).filter((i) => typeof i === "string" && /^[a-z]{2,20}$/.test(i)).slice(0, 20);
  return patch(() => ({ notif_muted: clean }));
}
