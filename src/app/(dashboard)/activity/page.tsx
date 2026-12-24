import { PageHeader } from "@/components/layout/page-header";
import { labelKey } from "@/lib/activity-labels";
import { formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import { requireUser } from "@/lib/queries";

export const metadata = { title: "SafeBox" };

export default async function ActivityPage() {
  const { t, lang } = await getT();
  const { supabase } = await requireUser();
  const { data } = await supabase.from("activity_logs").select("id,action,target,created_at")
    .order("created_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as { id: string; action: string; target: string | null; created_at: string }[];
  return (
    <>
      <PageHeader title={t("nav_activity")} description={t("p_activity_d")} />
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line py-16 text-center text-muted">{t("e_activity")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
              <span className="min-w-0">
                <span className="font-medium">{labelKey[r.action] ? t(labelKey[r.action]) : r.action}</span>
                {r.target && <span className="text-muted"> · {r.target}</span>}
              </span>
              <span className="text-xs text-muted">{formatDateTime(r.created_at, lang)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
