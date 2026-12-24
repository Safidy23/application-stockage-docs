import { PageHeader } from "@/components/layout/page-header";
import { MaintenanceForm } from "@/components/admin/maintenance-form";
import { readMaintenance } from "@/lib/admin";
import { formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import type { Key } from "@/lib/i18n";

export const metadata = { title: "Paramètres du site · Administration" };

const LABEL: Record<string, Key> = { online: "st_online", maintenance: "st_maintenance", progress: "st_progress", unavailable: "st_unavailable" };

export default async function AdminSettings() {
  const { t, lang } = await getT();
  const m = await readMaintenance();
  return (
    <>
      <PageHeader title={t("a_nav_settings")} description={t("a_settings_d")} />
      <section className="w-full rounded-lg border border-line bg-surface p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-medium">{t("a_maint")}</h3>
            <p className="mt-1 text-muted">{t("a_maintInfo")}</p>
          </div>
          <div className="text-right text-[13px]">
            <span className={`inline-block rounded-full border px-2.5 py-0.5 ${m.enabled ? "border-danger text-danger" : "border-line text-muted"}`}>
              {t("a_statusNow")} : {t(LABEL[m.status])}
            </span>
            {m.updatedAt && <p className="mt-1 text-muted">{t("a_lastChange")} : {formatDateTime(m.updatedAt, lang)}</p>}
          </div>
        </div>
        {m.available ? (
          <MaintenanceForm status={m.status} message={m.message} />
        ) : (
          <p className="rounded-md border border-line bg-bg p-3 text-[13px] text-muted">{t("a_maintMissing")}</p>
        )}
      </section>
    </>
  );
}
