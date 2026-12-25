import { createHash } from "node:crypto";
import { createAdmin } from "@/lib/supabase/server";

export type ShareState = {
  id: string; expires_at: string; locked: boolean; salt: string | null; hash: string | null;
  max_downloads: number | null; max_views: number | null; download_count: number; view_count: number;
  failed_attempts: number; locked_until: string | null; extended: boolean;
};
type FileRow = { file_name: string; file_size: number; storage_path: string; deleted_at: string | null };
type Raw = Partial<ShareState> & {
  id: string; expires_at: string; revoked_at: string | null; password_hash?: string | null; password_salt?: string | null;
  files: FileRow | null;
};

const FILES = "files(file_name,file_size,storage_path,deleted_at)";
const EXT = `id,expires_at,revoked_at,password_hash,password_salt,max_downloads,max_views,download_count,view_count,failed_attempts,locked_until,${FILES}`;

// Résout un jeton de partage valide (non révoqué, non expiré). Serveur uniquement.
// « blocked » indique qu'une limite (ouvertures ou téléchargements) est atteinte.
export async function resolveShare(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const admin = createAdmin();
  let extended = true;
  let res = await admin.from("share_links").select(EXT).eq("token_hash", hash).maybeSingle();
  if (res.error) { // migration 0007 pas encore exécutée : on reste compatible
    extended = false;
    res = await admin.from("share_links").select(`id,expires_at,revoked_at,${FILES}`).eq("token_hash", hash).maybeSingle() as typeof res;
  }
  const row = (res.data as unknown) as Raw | null;
  const file = row?.files ?? null;
  if (!row || !file || row.revoked_at || file.deleted_at) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  const share: ShareState = {
    id: row.id, expires_at: row.expires_at, extended,
    locked: Boolean(row.password_hash), salt: row.password_salt ?? null, hash: row.password_hash ?? null,
    max_downloads: row.max_downloads ?? null, max_views: row.max_views ?? null,
    download_count: row.download_count ?? 0, view_count: row.view_count ?? 0,
    failed_attempts: row.failed_attempts ?? 0, locked_until: row.locked_until ?? null,
  };
  const blocked: "views" | "downloads" | null =
    share.max_downloads !== null && share.download_count >= share.max_downloads ? "downloads"
    : share.max_views !== null && share.view_count >= share.max_views ? "views" : null;
  return { admin, file, share, blocked };
}

// Incrément « optimiste » : n'aboutit que si personne d'autre n'a modifié le compteur entre-temps.
export async function bump(admin: ReturnType<typeof createAdmin>, share: ShareState, col: "download_count" | "view_count") {
  if (!share.extended) return true;
  const { data } = await admin.from("share_links").update({ [col]: share[col] + 1 })
    .eq("id", share.id).eq(col, share[col]).select("id");
  return (data?.length ?? 0) > 0;
}
