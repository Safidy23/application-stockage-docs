"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/admin";

const uuid = /^[0-9a-f-]{36}$/i;
const check = (id: string) => { if (!uuid.test(id)) throw new Error("Identifiant invalide"); };
const refresh = () => revalidatePath("/admin", "layout");

export async function adminFileUrl(id: string) {
  check(id);
  const { admin } = await requireAdmin();
  const { data: f } = await admin.from("files").select("storage_path,file_name").eq("id", id).single();
  if (!f) throw new Error("Introuvable");
  const { data, error } = await admin.storage.from("files").createSignedUrl(f.storage_path, 60, { download: f.file_name });
  if (error || !data) throw new Error("Lien indisponible");
  return data.signedUrl;
}

export async function adminDeleteFile(id: string) {
  check(id);
  const { admin, user } = await requireAdmin();
  const { data: f } = await admin.from("files").select("storage_path,file_name").eq("id", id).single();
  if (!f) return;
  const { error } = await admin.storage.from("files").remove([f.storage_path]);
  if (error) throw new Error("Suppression impossible");
  await admin.from("files").delete().eq("id", id);
  await logActivity(admin, user, "admin.delete_file", f.file_name);
  refresh();
}

export async function adminSetSuspended(userId: string, suspended: boolean) {
  check(userId);
  const { admin, user } = await requireAdmin();
  if (userId === user.id) throw new Error("Action impossible sur votre propre compte");
  const { data: target } = await admin.auth.admin.getUserById(userId);
  if (target.user?.app_metadata?.role === "admin") throw new Error("Impossible sur un administrateur");
  await admin.auth.admin.updateUserById(userId, { ban_duration: suspended ? "876000h" : "none" });
  await logActivity(admin, user, suspended ? "admin.suspend" : "admin.reactivate", target.user?.email);
  refresh();
}

export async function adminDeleteUser(userId: string) {
  check(userId);
  const { admin, user } = await requireAdmin();
  if (userId === user.id) throw new Error("Action impossible sur votre propre compte");
  const { data: target } = await admin.auth.admin.getUserById(userId);
  if (target.user?.app_metadata?.role === "admin") throw new Error("Impossible de supprimer un administrateur");
  const { data: files } = await admin.from("files").select("storage_path").eq("user_id", userId);
  const paths = (files ?? []).map((f) => f.storage_path);
  for (let i = 0; i < paths.length; i += 100) {
    await admin.storage.from("files").remove(paths.slice(i, i + 100));
  }
  const { error } = await admin.auth.admin.deleteUser(userId); // supprime aussi les lignes liées (cascade)
  if (error) throw new Error("Suppression impossible");
  await logActivity(admin, user, "admin.delete_user", target.user?.email);
  refresh();
}

export async function adminRevokeShare(id: string) {
  check(id);
  const { admin, user } = await requireAdmin();
  await admin.from("share_links").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  await logActivity(admin, user, "admin.revoke_share", id);
  refresh();
}

export async function adminSetMaintenance(status: string, message: string) {
  const { admin, user } = await requireAdmin();
  const allowed = ["online", "maintenance", "progress", "unavailable"];
  if (!allowed.includes(status)) throw new Error("État invalide");
  const clean = message.trim().slice(0, 500);
  const { error } = await admin.from("site_settings").upsert({
    key: "maintenance", value: { enabled: status !== "online", status, message: clean }, updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Enregistrement impossible");
  await logActivity(admin, user, "admin.maintenance", status);
  refresh();
}

export async function adminLogProfile() {
  const { admin, user } = await requireAdmin();
  await logActivity(admin, user, "admin.profile");
}
