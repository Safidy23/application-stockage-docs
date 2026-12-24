import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import { labelKey } from "@/lib/activity-labels";

export const metadata = { title: "Journal d'activité · Administration" };

export default async function AdminActivity({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const { t, lang } = await getT();
  const scope = (await searchParams).scope === "admin" ? "admin" : "all";
  const { admin } = await requireAdmin();
  let query = admin.from("activity_logs").select("id,actor_email,action,target,created_at")
    .order("created_at", { ascending: false }).limit(300);
  if (scope === "admin") query = query.like("action", "admin.%");
  const { data, error } = await query;
  const rows = (data ?? []) as { id: string; actor_email: string | null; action: string; target: string | null; created_at: string }[];

  return (
    <>
      <PageHeader title={t("a_nav_activity")} description={t("a_activity_d")} />
      <div className="mb-4 flex gap-1 self-start rounded-md border border-line p-0.5 text-[13px] w-fit">
        {[["all", t("all")], ["admin", t("a_role")]].map(([k, l]) => (
          <Link key={k} href={`/admin/activity?scope=${k}`} aria-current={scope === k ? "true" : undefined}
            className={`rounded px-3 py-1 ${scope === k ? "bg-surface-2 text-fg" : "text-muted hover:text-fg"}`}>{l}</Link>
        ))}
      </div>
      {error ? (
        <p className="rounded-lg border border-line bg-surface p-4 text-muted">{t("a_maintMissing")}</p>
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line py-16 text-center text-muted">{t("a_noLogs")}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">{t("date")}</th>
                <th className="px-4 py-3 font-medium">{t("a_actor")}</th>
                <th className="px-4 py-3 font-medium">{t("a_action")}</th>
                <th className="px-4 py-3 font-medium">{t("a_target")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(r.created_at, lang)}</td>
                  <td className="px-4 py-3">{r.actor_email ?? "—"}</td>
                  <td className="px-4 py-3">{labelKey[r.action] ? t(labelKey[r.action]) : r.action}</td>
                  <td className="max-w-[280px] truncate px-4 py-3 text-muted">{r.target ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
