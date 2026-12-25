import { Bug, CheckCheck, Check, Lightbulb, MessageCircle } from "lucide-react";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { PageHeader } from "@/components/layout/page-header";
import { formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import { requireUser } from "@/lib/queries";

export const metadata = { title: "SafeBox" };

type Row = { id: string; category: string; message: string; status: string; seen_at: string | null; admin_reply: string | null; created_at: string };
const ICON = { idea: Lightbulb, bug: Bug, other: MessageCircle } as const;

export default async function FeedbackPage() {
  const { t, lang } = await getT();
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("feedback")
    .select("id,category,message,status,seen_at,admin_reply,created_at").order("created_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as Row[];
  const STATUS: Record<string, string> = { open: t("fb_s_open"), planned: t("fb_s_planned"), done: t("fb_s_done"), declined: t("fb_s_declined") };

  return (
    <>
      <PageHeader title={t("nav_feedback")} description={t("fb_d")} />
      {error ? (
        <p className="rounded-lg border border-line bg-surface p-4 text-muted">{t("fb_missing")}</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
          <FeedbackForm />
          <section>
            <h3 className="mb-2 font-medium">{t("fb_mine")}</h3>
            {rows.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line py-12 text-center text-muted">{t("fb_none")}</p>
            ) : (
              <ul className="space-y-3">
                {rows.map((r) => {
                  const Icon = ICON[r.category as keyof typeof ICON] ?? MessageCircle;
                  return (
                    <li key={r.id} className="rounded-lg border border-line bg-surface p-4">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                        <Icon size={14} />
                        <span>{t(r.category === "bug" ? "fb_bug" : r.category === "idea" ? "fb_idea" : "fb_other")}</span>
                        <span>· {formatDateTime(r.created_at, lang)}</span>
                        <span className="ml-auto flex items-center gap-1.5">
                          {r.status !== "open" && <span className="rounded-full border border-line px-2 py-0.5 text-fg">{STATUS[r.status]}</span>}
                          {r.seen_at ? (
                            <span className="flex items-center gap-1 text-accent" title={`${t("fb_seen")} · ${formatDateTime(r.seen_at, lang)}`}>
                              <CheckCheck size={15} aria-hidden />{t("fb_seen")}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1" title={t("fb_sent")}><Check size={15} aria-hidden />{t("fb_sent")}</span>
                          )}
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap break-words">{r.message}</p>
                      {r.admin_reply && (
                        <div className="mt-3 rounded-md border border-line bg-bg p-3">
                          <p className="text-xs font-medium text-accent">{t("fb_reply")}</p>
                          <p className="mt-1 whitespace-pre-wrap break-words text-[14px]">{r.admin_reply}</p>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
