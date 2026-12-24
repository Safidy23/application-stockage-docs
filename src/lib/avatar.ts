import type { User } from "@supabase/supabase-js";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

// Photo de profil : fichier privé `<id>/avatar.jpg` dans le bucket, servi par URL signée d'une heure.
export async function avatarUrl(supabase: Client, user: User): Promise<string | null> {
  if (!user.user_metadata?.avatar_v) return null;
  const { data } = await supabase.storage.from("files").createSignedUrl(`${user.id}/avatar.jpg`, 3600);
  return data?.signedUrl ?? null;
}
