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
  const { data } = await supabase
    .from("share_links")
    .select("id,expires_at,revoked_at,created_at,files(file_name)")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as {
    id: string; expires_at: string; revoked_at: string | null; created_at: string; files: { file_name: string } | null;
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
            return (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <span className="truncate">{r.files?.file_name ?? t("deletedFile")}</span>
                <span className="ml-auto shrink-0 text-xs text-muted">{state}</span>
                {!r.revoked_at && !expired && <RevokeButton id={r.id} />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
