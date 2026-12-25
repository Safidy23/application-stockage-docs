import { Lock } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { RevokeButton } from "@/components/files/revoke-button";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import { requireUser } from "@/lib/queries";

export const metadata = { title: "SafeBox" };

const isExpired = (iso: string) => new Date(iso).getTime() < Date.now();

export default async function SharesPage() {
  const { t, lang } = await getT();
  const { supabase } = await requireUser();
  let res = await supabase.from("share_links")
    .select("id,expires_at,revoked_at,created_at,password_hash,max_downloads,max_views,download_count,view_count,files(file_name)")
    .order("created_at", { ascending: false });
  if (res.error) { // migration 0007 pas encore exécutée
    res = (await supabase.from("share_links").select("id,expires_at,revoked_at,created_at,files(file_name)")
      .order("created_at", { ascending: false })) as typeof res;
  }
  const rows = (res.data ?? []) as unknown as {
    id: string; expires_at: string; revoked_at: string | null; created_at: string; files: { file_name: string } | null;
    password_hash?: string | null; max_downloads?: number | null; max_views?: number | null; download_count?: number; view_count?: number;
  }[];

  return (
    <>
      <PageHeader title={t("nav_shares")} description={t("p_shares_d")} />
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line py-16 text-center text-muted">{t("e_shares")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {rows.map((r) => {
            const expired = isExpired(r.expires_at);
            const state = r.revoked_at ? t("revoked") : expired ? t("expired") : `${t("expiresOn")} ${formatDate(r.expires_at, lang)}`;
            const stats = [
              `${r.download_count ?? 0}${r.max_downloads ? "/" + r.max_downloads : ""} ${t("sh_dl")}`,
              `${r.view_count ?? 0}${r.max_views ? "/" + r.max_views : ""} ${t("sh_views")}`,
            ].join(" · ");
            return (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="truncate">{r.files?.file_name ?? t("deletedFile")}</span>
                    {r.password_hash && <Lock size={13} className="shrink-0 text-muted" aria-label={t("sh_locked")} />}</span>
                  <span className="block text-xs text-muted">{stats}</span>
                </span>
                <span className="shrink-0 text-right text-xs text-muted">{state}</span>
                {!r.revoked_at && !expired && <RevokeButton id={r.id} />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
