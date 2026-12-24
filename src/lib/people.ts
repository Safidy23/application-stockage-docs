import { createAdmin } from "@/lib/supabase/server";

export type Person = { id: string; label: string; email: string; avatar: string | null };

// Nom, e-mail et photo (URL signée d'une heure) de plusieurs utilisateurs, lus côté serveur.
export async function peopleOf(ids: string[]) {
  const admin = createAdmin();
  const map = new Map<string, Person>();
  await Promise.all([...new Set(ids)].slice(0, 80).map(async (id) => {
    const { data } = await admin.auth.admin.getUserById(id);
    const u = data.user;
    if (!u) return;
    let avatar: string | null = null;
    if (u.user_metadata?.avatar_v) {
      avatar = (await admin.storage.from("files").createSignedUrl(`${id}/avatar.jpg`, 3600)).data?.signedUrl ?? null;
    }
    map.set(id, { id, label: ((u.user_metadata?.display_name as string | undefined) || u.email || "?").slice(0, 80), email: u.email ?? "", avatar });
  }));
  return map;
}
