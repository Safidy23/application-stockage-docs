import { redirect } from "next/navigation";
import { createAdmin, createClient } from "@/lib/supabase/server";

// Le rôle est stocké dans app_metadata : seul le serveur (clé secrète) peut le modifier.
// Un utilisateur ne peut pas se l'attribuer lui-même.
export async function requireAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=%2Fadmin");
  if (data.user.app_metadata?.role !== "admin") redirect("/dashboard");
  return { user: data.user, admin: createAdmin() };
}

export type AdminUserRow = {
  id: string; email: string; created_at: string; last_sign_in_at: string | null;
  banned: boolean; isAdmin: boolean; files: number; bytes: number;
};

export type AdminFileRow = {
  id: string; user_id: string; file_name: string; category: string;
  file_size: number; created_at: string; deleted_at: string | null;
};

export async function loadAdminData() {
  const { admin } = await requireAdmin();
  const [{ data: usersRes }, { data: files }, { count: shares }] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 500 }),
    admin.from("files")
      .select("id,user_id,file_name,category,file_size,created_at,deleted_at")
      .order("created_at", { ascending: false }).limit(2000),
    admin.from("share_links").select("id", { count: "exact", head: true }),
  ]);
  const list = (files ?? []) as AdminFileRow[];
  const users: AdminUserRow[] = (usersRes?.users ?? []).map((u) => {
    const mine = list.filter((f) => f.user_id === u.id);
    return {
      id: u.id, email: u.email ?? "(sans e-mail)", created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at ?? null,
      banned: Boolean(u.banned_until && new Date(u.banned_until).getTime() > Date.now()),
      isAdmin: u.app_metadata?.role === "admin",
      files: mine.length, bytes: mine.reduce((s, f) => s + Number(f.file_size), 0),
    };
  });
  const emailOf = new Map(users.map((u) => [u.id, u.email]));
  return { users, files: list, emailOf, shares: shares ?? 0 };
}

export type SiteStatus = "online" | "maintenance" | "progress" | "unavailable";
export const STATUSES: SiteStatus[] = ["online", "maintenance", "progress", "unavailable"];
export type Maintenance = { enabled: boolean; status: SiteStatus; message: string; available: boolean; updatedAt: string | null };

export async function readMaintenance(): Promise<Maintenance> {
  const none: Maintenance = { enabled: false, status: "online", message: "", available: false, updatedAt: null };
  try {
    const admin = createAdmin();
    const { data, error } = await admin.from("site_settings").select("value,updated_at").eq("key", "maintenance").maybeSingle();
    if (error) return none;
    const v = (data?.value ?? {}) as { enabled?: boolean; status?: string; message?: string };
    // Compatibilité : l'ancien format n'avait que "enabled".
    const status: SiteStatus = STATUSES.includes(v.status as SiteStatus) ? (v.status as SiteStatus) : v.enabled ? "maintenance" : "online";
    return { enabled: status !== "online", status, message: v.message ?? "", available: true, updatedAt: data?.updated_at ?? null };
  } catch {
    return none;
  }
}

// Regroupe des éléments par jour sur les N derniers jours (offsetDays : décalage vers le passé).
export function bucketByDay<T>(items: T[], getDate: (i: T) => string, getValue: (i: T) => number, days: number, offsetDays = 0) {
  const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  end.setDate(end.getDate() - offsetDays);
  const buckets: { label: string; value: number }[] = [];
  const index = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(d.getDate() - i);
    index.set(dayKey(d), buckets.length);
    buckets.push({ label: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, value: 0 });
  }
  for (const it of items) {
    const i = index.get(dayKey(new Date(getDate(it))));
    if (i !== undefined) buckets[i].value += getValue(it);
  }
  return buckets;
}
