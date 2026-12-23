import { Wrench } from "lucide-react";
import { Preferences } from "@/components/preferences";
import { readMaintenance } from "@/lib/admin";
import { getT } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Maintenance · SafeBox", robots: { index: false } };

export default async function MaintenancePage() {
  const { t } = await getT();
  const m = await readMaintenance();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="absolute right-4 top-4"><Preferences /></div>
      <Wrench size={32} strokeWidth={1.5} className="text-accent" />
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">{t("maintTitle")}</h1>
      <p className="mt-2 max-w-md text-muted">{m.message || t("maintDefault")}</p>
    </div>
  );
}
