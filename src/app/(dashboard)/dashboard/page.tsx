import Link from "next/link";
import { FileTable } from "@/components/files/file-table";
import { UploadZone } from "@/components/files/uploader";
import { PageHeader } from "@/components/layout/page-header";
import { QUOTA_BYTES, type Category } from "@/lib/files";
import { formatSize } from "@/lib/format";
import type { Key } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { loadFiles } from "@/lib/queries";

export const metadata = { title: "SafeBox" };

export default async function DashboardPage() {
  const { t } = await getT();
  const all = (await loadFiles()).filter((f) => !f.deleted_at);
  const files = all.filter((f) => !f.is_vault);
  const used = all.reduce((s, f) => s + f.file_size, 0);
  const pct = Math.min(100, (used / QUOTA_BYTES) * 100);
  const byType = new Map<Category, number>();
  files.forEach((f) => byType.set(f.category, (byType.get(f.category) ?? 0) + 1));

  return (
    <>
      <PageHeader title={t("nav_dashboard")} description={t("p_dashboard_d")} />
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-surface p-5">
          <p className="text-muted">{t("filesCount")}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{files.length}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-5 sm:col-span-2">
          <div className="flex items-baseline justify-between">
            <p className="text-muted">{t("usedSpace")}</p>
            <p className="tabular-nums text-muted">{formatSize(used)} / {formatSize(QUOTA_BYTES)}</p>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-line" role="progressbar"
            aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={t("usedSpace")}>
            <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
      <UploadZone />
      <div className="grid gap-8 lg:grid-cols-[1fr_260px]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-medium">{t("latest")}</h2>
            <Link href="/files" className="text-accent hover:text-accent-soft">{t("seeAll")}</Link>
          </div>
          <FileTable files={files.slice(0, 5)} emptyText={t("e_files")} />
        </section>
        <section>
          <h2 className="mb-3 font-medium">{t("byType")}</h2>
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {byType.size === 0 && <li className="px-4 py-2.5 text-muted">{t("noData")}</li>}
            {[...byType.entries()].map(([c, n]) => (
              <li key={c} className="flex justify-between px-4 py-2.5">
                <span>{t(`cat_${c}` as Key)}</span><span className="tabular-nums text-muted">{n}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
