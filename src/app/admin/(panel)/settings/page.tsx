import { PageHeader } from "@/components/layout/page-header";
import { MaintenanceForm } from "@/components/admin/maintenance-form";
import { readMaintenance } from "@/lib/admin";
import { getT } from "@/lib/i18n-server";

export const metadata = { title: "Paramètres du site · Administration" };

export default async function AdminSettings() {
  const { t } = await getT();
  const m = await readMaintenance();
  return (
    <>
      <PageHeader title={t("a_nav_settings")} description={t("a_settings_d")} />
      <section className="max-w-xl rounded-lg border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-medium">{t("a_maint")}</h3>
          <span className={`rounded-full border px-2.5 py-0.5 text-xs ${m.enabled ? "border-danger text-danger" : "border-line text-muted"}`}>
            {t("a_maintState")} {m.enabled ? t("a_inMaint") : t("a_online")}
          </span>
        </div>
        <p className="mt-1 text-muted">{t("a_maintInfo")}</p>
        {m.available ? (
          <MaintenanceForm enabled={m.enabled} message={m.message} />
        ) : (
          <p className="mt-4 rounded-md border border-line bg-bg p-3 text-[13px] text-muted">{t("a_maintMissing")}</p>
        )}
      </section>
    </>
  );
}
