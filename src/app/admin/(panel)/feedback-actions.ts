"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/admin";

const uuid = /^[0-9a-f-]{36}$/i;
const STATUSES = ["open", "planned", "done", "declined"];

// L'administrateur marque un avis comme vu, change son état et/ou répond à l'utilisateur.
export async function adminUpdateFeedback(id: string, patch: { seen?: boolean; status?: string; reply?: string }) {
  if (!uuid.test(id)) return { ok: false as const };
  const { admin, user } = await requireAdmin();
  const upd: Record<string, unknown> = {};
  if (patch.status !== undefined) {
    if (!STATUSES.includes(patch.status)) return { ok: false as const };
    upd.status = patch.status;
    upd.seen_at = new Date().toISOString(); // changer l'état implique de l'avoir vu
  }
  if (patch.reply !== undefined) {
    const r = String(patch.reply).trim().slice(0, 1000);
    upd.admin_reply = r || null;
    if (r) upd.seen_at = new Date().toISOString();
  }
  if (patch.seen !== undefined) upd.seen_at = patch.seen ? new Date().toISOString() : null;
  if (Object.keys(upd).length === 0) return { ok: false as const };
  const { error } = await admin.from("feedback").update(upd).eq("id", id);
  if (error) return { ok: false as const };
  await logActivity(admin, user, "admin.feedback", id);
  revalidatePath("/admin/feedback");
  return { ok: true as const };
}

export async function adminDeleteFeedback(id: string) {
  if (!uuid.test(id)) return { ok: false as const };
  const { admin, user } = await requireAdmin();
  const { error } = await admin.from("feedback").delete().eq("id", id);
  if (error) return { ok: false as const };
  await logActivity(admin, user, "admin.feedback_delete", id);
  revalidatePath("/admin/feedback");
  return { ok: true as const };
}
