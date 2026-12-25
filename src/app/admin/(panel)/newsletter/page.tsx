import { PageHeader } from "@/components/layout/page-header";
import { SendForm } from "@/components/newsletter/send-form";
import { requireAdmin } from "@/lib/admin";
import { getT } from "@/lib/i18n-server";
import { mailConfigured } from "@/lib/mailer";

export const metadata = { title: "Newsletter · Administration" };
export const maxDuration = 60; // l'envoi se fait par groupes de 10 e-mails

export default async function AdminNewsletter() {
  const { t } = await getT();
  const { admin } = await requireAdmin();
  const [ok, pending] = await Promise.all([
    admin.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("confirmed", true),
    admin.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("confirmed", false),
  ]);
  const available = !ok.error;
  const mail = mailConfigured();
  return (
    <>
      <PageHeader title={t("a_nav_news")} description={t("nl_adminD")} />
      {!available ? (
        <p className="rounded-lg border border-line bg-surface p-4 text-muted">{t("nl_missing")}</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <div className="space-y-3">
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="text-[13px] text-muted">{t("nl_confirmed")}</p>
              <p className="mt-1 text-2xl font-semibold">{ok.count ?? 0}</p>
              <p className="mt-3 text-[13px] text-muted">{t("nl_waiting")}</p>
              <p className="mt-1 text-lg">{pending.count ?? 0}</p>
            </div>
            <p className={`rounded-lg border p-3 text-[13px] ${mail ? "border-line text-muted" : "border-danger text-danger"}`}>{mail ? t("nl_mailOn") : t("nl_mailOff")}</p>
          </div>
          <section className="rounded-lg border border-line bg-surface p-5">
            <h3 className="mb-3 font-medium">{t("nl_compose")}</h3>
            <SendForm disabled={!mail} count={ok.count ?? 0} />
          </section>
        </div>
      )}
    </>
  );
}
