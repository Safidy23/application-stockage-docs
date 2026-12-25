import Link from "next/link";
import { AdminFeedbackCard, type AdminFeedback } from "@/components/feedback/admin-feedback-card";
import { PageHeader } from "@/components/layout/page-header";
import { requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n-server";

export const metadata = { title: "Avis · Administration" };

type Row = Omit<AdminFeedback, "when" | "seenWhen">;

export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { t, lang } = await getT();
  const { admin } = await requireAdmin();
  const filter = (await searchParams).f ?? "all";
  const { data, error } = await admin.from("feedback")
    .select("id,user_email,category,message,status,seen_at,admin_reply,created_at").order("created_at", { ascending: false }).limit(500);
  if (error) {
    return (<><PageHeader title={t("a_nav_feedback")} description={t("fb_adminD")} /><p className="rounded-lg border border-line bg-surface p-4 text-muted">{t("fb_missing")}</p></>);
  }
  const all = (data ?? []) as Row[];
  const tabs = [
    { id: "all", label: t("fb_all"), n: all.length },
    { id: "new", label: t("fb_new"), n: all.filter((r) => !r.seen_at).length },
    { id: "idea", label: t("fb_idea"), n: all.filter((r) => r.category === "idea").length },
    { id: "bug", label: t("fb_bug"), n: all.filter((r) => r.category === "bug").length },
    { id: "other", label: t("fb_other"), n: all.filter((r) => r.category === "other").length },
  ];
  const rows = all.filter((r) => filter === "new" ? !r.seen_at : ["idea", "bug", "other"].includes(filter) ? r.category === filter : true);
  const cards: AdminFeedback[] = rows.map((r) => ({
    ...r, when: formatDateTime(r.created_at, lang), seenWhen: r.seen_at ? formatDateTime(r.seen_at, lang) : null,
  }));

  return (
    <>
      <PageHeader title={t("a_nav_feedback")} description={t("fb_adminD")} />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label={t("a_nav_feedback")}>
        {tabs.map((x) => (
          <Link key={x.id} href={x.id === "all" ? "/admin/feedback" : `/admin/feedback?f=${x.id}`}
            className={`flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] transition-colors ${filter === x.id ? "border-accent bg-surface-2 text-fg" : "border-line text-muted hover:bg-surface-2"}`}>
            {x.label}<span className="text-xs text-muted">{x.n}</span>
          </Link>
        ))}
      </nav>
      {cards.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line py-16 text-center text-muted">{t("fb_adminNone")}</p>
      ) : (
        <ul className="space-y-3">{cards.map((f) => <AdminFeedbackCard key={f.id} f={f} />)}</ul>
      )}
    </>
  );
}
