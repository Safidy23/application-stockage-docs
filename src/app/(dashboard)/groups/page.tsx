import Link from "next/link";
import { Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { GroupCreate } from "@/components/social/group-create";
import { GroupThread } from "@/components/social/group-thread";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import { GroupJoin } from "@/components/social/group-join";
import { loadDirectory, loadGroups } from "@/lib/social";

export const metadata = { title: "SafeBox" };

export default async function GroupsPage({ searchParams }: { searchParams: Promise<{ g?: string }> }) {
  const { t, lang } = await getT();
  const raw = (await searchParams).g;
  const gid = raw && /^[0-9a-f-]{36}$/i.test(raw) ? raw : undefined;
  const d = await loadGroups(gid);

  if (!d.available) {
    return (
      <>
        <PageHeader title={t("nav_groups")} description={t("p_groups_d")} />
        <p className="rounded-lg border border-line bg-surface p-4 text-muted">{t("fr_missing")}</p>
      </>
    );
  }
  const people = await loadDirectory(d.me).catch(() => []);

  return (
    <>
      <div className={d.active ? "hidden lg:block" : ""}><PageHeader title={t("nav_groups")} description={t("p_groups_d")} /></div>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <aside className={`rounded-lg border border-line bg-surface ${d.active ? "hidden lg:block" : ""}`}>
          <GroupCreate friends={people} />
          <GroupJoin />
          <ul className="divide-y divide-line border-t border-line">
            {d.groups.length === 0 && <li className="px-4 py-8 text-center text-muted">{t("gr_none")}</li>}
            {d.groups.map((g) => (
              <li key={g.id}>
                <Link href={`/groups?g=${g.id}`} className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 ${g.id === d.active?.id ? "bg-surface-2" : ""}`}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2"><Users size={17} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium">{g.name}</span>
                      {g.last && <span className="shrink-0 text-[11px] text-muted">{formatDate(g.last.created_at, lang)}</span>}
                    </span>
                    <span className="block truncate text-[13px] text-muted">
                      {g.last ? `${g.last.sender_label}: ${g.last.deleted_at ? t("mo_deleted") : g.last.body}` : `${g.members} ${t("gr_members").toLowerCase()}`}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
        {d.active ? (
          <GroupThread key={d.active.id} me={d.me} group={d.active} initial={d.thread} reactions={d.reactions} members={d.members} addable={people} joinKey={d.joinKey} keysAvailable={d.keysAvailable} />
        ) : (
          <div className="hidden flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line py-24 text-center lg:flex">
            <Users size={28} className="text-muted" strokeWidth={1.5} />
            <p className="text-muted">{t("gr_pick")}</p>
          </div>
        )}
      </div>
    </>
  );
}
