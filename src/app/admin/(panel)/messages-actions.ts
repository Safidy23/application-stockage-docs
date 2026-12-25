"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/admin";

const uuid = /^[0-9a-f-]{36}$/i;

// Message de l'administration à un ou plusieurs utilisateurs : il arrive dans leur messagerie, en temps réel.
export async function adminBroadcast(ids: string[], body: string) {
  const { admin, user } = await requireAdmin();
  const text = String(body ?? "").trim();
  if (!text || text.length > 2000) return { ok: false as const, error: "empty" as const };
  const wanted = [...new Set((ids ?? []).filter((i) => uuid.test(i) && i !== user.id))].slice(0, 500);
  if (wanted.length === 0) return { ok: false as const, error: "none" as const };

  const { data: found, error } = await admin.from("profiles").select("id").in("id", wanted);
  if (error) return { ok: false as const, error: "missing" as const };
  const recipients = (found ?? []).map((p) => p.id as string);
  if (recipients.length === 0) return { ok: false as const, error: "none" as const };

  for (let i = 0; i < recipients.length; i += 100) {
    const { error: e } = await admin.from("messages").insert(
      recipients.slice(i, i + 100).map((r) => ({ sender_id: user.id, recipient_id: r, sender_label: "Administration", body: text })),
    );
    if (e) return { ok: false as const, error: "failed" as const };
  }
  await logActivity(admin, user, "admin.broadcast", `${recipients.length} destinataire(s)`);
  revalidatePath("/admin/messages");
  return { ok: true as const, sent: recipients.length };
}

// Marque toutes les notifications comme lues (mémorise l'heure dans le profil de l'administrateur).
export async function adminMarkNotificationsRead() {
  const { admin, user } = await requireAdmin();
  const { data } = await admin.auth.admin.getUserById(user.id);
  await admin.auth.admin.updateUserById(user.id, { user_metadata: { ...(data.user?.user_metadata ?? {}), notif_seen_at: new Date().toISOString() } });
  return { ok: true as const };
}
