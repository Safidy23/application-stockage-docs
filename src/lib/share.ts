import { createHash } from "node:crypto";
import { createAdmin } from "@/lib/supabase/server";

// Résout un jeton de partage valide (non révoqué, non expiré). Serveur uniquement.
export async function resolveShare(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const admin = createAdmin();
  const { data } = await admin
    .from("share_links")
    .select("expires_at,revoked_at,files(file_name,file_size,storage_path,deleted_at)")
    .eq("token_hash", hash)
    .maybeSingle();
  const file = (data?.files as unknown) as { file_name: string; file_size: number; storage_path: string; deleted_at: string | null } | null;
  if (!data || !file || data.revoked_at || file.deleted_at) return null;
  if (new Date(data.expires_at).getTime() < Date.now()) return null;
  return { admin, file };
}
