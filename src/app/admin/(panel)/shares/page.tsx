import { PageHeader } from "@/components/layout/page-header";
import { RevokeShareButton } from "@/components/admin/admin-buttons";
import { loadAdminData, requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n-server";

export const metadata = { title: "Partages · Administration" };

const isExpired = (iso: string) => new Date(iso).getTime() < Date.now();

export default async function AdminShares() {
  const { t, lang } = await getT();
  const { admin } = await requireAdmin();
  const { emailOf } = await loadAdminData();
  const { data } = await admin
    .from("share_links")
    .select("id,user_id,expires_at,revoked_at,created_at,files(file_name)")
    .order("created_at", { ascending: false })
    .limit(500);
  const rows = (data ?? []) as unknown as {
    id: string; user_id: string; expires_at: string; revoked_at: string | null; created_at: string; files: { file_name: string } | null;
  }[];

  return (
    <>
      <PageHeader title={t("a_nav_shares")} description={t("a_shares_d")} />
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line py-16 text-center text-muted">{t("e_shares")}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">{t("name")}</th>
                <th className="px-4 py-3 font-medium">{t("owner")}</th>
                <th className="px-4 py-3 font-medium">{t("status")}</th>
                <th className="px-4 py-3 font-medium"><span className="sr-only">{t("actions")}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => {
                const expired = isExpired(r.expires_at);
                const state = r.revoked_at ? t("revoked") : expired ? t("expired") : `${t("expiresOn")} ${formatDate(r.expires_at, lang)}`;
                return (
                  <tr key={r.id}>
                    <td className="max-w-[260px] truncate px-4 py-3">{r.files?.file_name ?? t("deletedFile")}</td>
                    <td className="px-4 py-3 text-muted">{emailOf.get(r.user_id) ?? "—"}</td>
                    <td className="px-4 py-3 text-muted">{state}</td>
                    <td className="px-4 py-3">{!r.revoked_at && !expired && <RevokeShareButton id={r.id} />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
