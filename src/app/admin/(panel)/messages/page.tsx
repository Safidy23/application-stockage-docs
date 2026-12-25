import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { BroadcastForm } from "@/components/admin/broadcast-form";
import { PeopleList } from "@/components/messages/people-list";
import { Thread } from "@/components/messages/thread";
import { PageHeader } from "@/components/layout/page-header";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import { loadMessaging } from "@/lib/messages";
import { loadDirectory } from "@/lib/social";

export const metadata = { title: "Messages · Administration" };
export const dynamic = "force-dynamic";

// Messagerie de l'administration : discuter avec un utilisateur ou écrire à plusieurs à la fois.
export default async function AdminMessages({ searchParams }: { searchParams: Promise<{ with?: string }> }) {
  const { t, lang } = await getT();
  await requireAdmin();
  const raw = (await searchParams).with;
  const withId = raw && /^[0-9a-f-]{36}$/i.test(raw) ? raw : undefined;
  const d = await loadMessaging(withId);
  if (!d.available) {
    return (<><PageHeader title={t("a_nav_messages")} description={t("am_d")} /><p className="rounded-lg border border-line bg-surface p-4 text-muted">{t("msg_missing")}</p></>);
  }
  const people = await loadDirectory(d.me, true).catch(() => []);
  return (
    <>
      <div className={d.partner ? "hidden lg:block" : ""}><PageHeader title={t("a_nav_messages")} description={t("am_d")} /></div>
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <aside className={`rounded-lg border border-line bg-surface ${d.partner ? "hidden lg:block" : ""}`}>
          <BroadcastForm people={people} />
          <ul className="divide-y divide-line">
            {d.conversations.length === 0 && <li className="px-4 py-8 text-center text-muted">{t("msg_none")}</li>}
            {d.conversations.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/messages?with=${c.id}`}
                  className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 ${c.id === d.partner?.id ? "bg-surface-2" : ""}`}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-xs font-medium uppercase">{c.label.slice(0, 2)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium">{c.label}</span>
                      <span className="shrink-0 text-[11px] text-muted">{formatDate(c.last.created_at, lang)}</span>
                    </span>
                    <span className="block truncate text-[13px] text-muted">{c.last.deleted_at ? `🚫 ${t("mo_deleted")}` : c.last.attach_name ? `📎 ${c.last.attach_name}` : c.last.body.startsWith("enc1:") ? `🔒 ${t("msg_locked")}` : c.last.body}</span>
                  </span>
                  {c.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-medium text-on-accent">{c.unread}</span>}
                </Link>
              </li>
            ))}
          </ul>
          <PeopleList people={people} current={d.partner?.id} basePath="/admin/messages" />
        </aside>
        {d.partner ? (
          <Thread key={d.partner.id} me={d.me} partner={d.partner} initial={d.thread} reactions={d.reactions} basePath="/admin/messages" profileHref={null} />
        ) : (
          <div className="hidden flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line py-24 text-center lg:flex">
            <MessageSquare size={28} className="text-muted" strokeWidth={1.5} /><p className="text-muted">{t("msg_pick")}</p>
          </div>
        )}
      </div>
    </>
  );
}
