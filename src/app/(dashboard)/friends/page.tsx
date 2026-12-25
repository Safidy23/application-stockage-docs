import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/layout/page-header";
import { AddFriend, Directory, FriendActions, RequestButtons, type DirectoryPerson } from "@/components/social/friends-ui";
import { getT } from "@/lib/i18n-server";
import { requireUser } from "@/lib/queries";
import { loadDirectory, loadFriends, type FriendRow } from "@/lib/social";

export const metadata = { title: "SafeBox" };

function Row({ r, children }: { r: FriendRow; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <Avatar src={r.person.avatar} label={r.person.label} className="h-10 w-10 text-xs" />
      <div className="min-w-0 flex-1">
        <Link href={`/people/${r.person.id}`} className="block truncate font-medium hover:underline">{r.person.label}</Link>
        <p className="truncate text-[13px] text-muted">{r.person.email}</p>
      </div>
      {children}
    </li>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 font-medium">{title}<span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">{count}</span></h2>
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">{children}</ul>
    </section>
  );
}

export default async function FriendsPage() {
  const { t } = await getT();
  const d = await loadFriends();
  let people: DirectoryPerson[] = [];
  if (d.available) {
    const { user } = await requireUser();
    const rel = new Map<string, Pick<DirectoryPerson, "rel" | "friendshipId">>();
    d.friends.forEach((r) => rel.set(r.person.id, { rel: "friend", friendshipId: r.friendshipId }));
    d.outgoing.forEach((r) => rel.set(r.person.id, { rel: "outgoing", friendshipId: r.friendshipId }));
    d.incoming.forEach((r) => rel.set(r.person.id, { rel: "incoming", friendshipId: r.friendshipId }));
    people = (await loadDirectory(user.id).catch(() => [])).map((p) => ({ ...p, ...(rel.get(p.id) ?? { rel: "none" as const }) }));
  }
  return (
    <>
      <PageHeader title={t("nav_friends")} description={t("p_friends_d")} />
      {!d.available ? (
        <p className="rounded-lg border border-line bg-surface p-4 text-muted">{t("fr_missing")}</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <section>
              <h2 className="mb-2 flex items-center gap-2 font-medium">{t("fr_list")}<span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">{d.friends.length}</span></h2>
              {d.friends.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line py-12 text-center text-muted">{t("fr_none")}</p>
              ) : (
                <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
                  {d.friends.map((r) => <Row key={r.friendshipId} r={r}><FriendActions friendshipId={r.friendshipId} otherId={r.person.id} /></Row>)}
                </ul>
              )}
            </section>
            <section>
              <h2 className="mb-2 flex items-center gap-2 font-medium">{t("fr_directory")}<span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">{people.length}</span></h2>
              <Directory people={people} />
            </section>
          </div>
          <div className="space-y-6">
            <AddFriend />
            {d.incoming.length > 0 && (
              <Section title={t("fr_requests")} count={d.incoming.length}>
                {d.incoming.map((r) => <Row key={r.friendshipId} r={r}><RequestButtons id={r.friendshipId} /></Row>)}
              </Section>
            )}
            {d.outgoing.length > 0 && (
              <Section title={t("fr_outgoing")} count={d.outgoing.length}>
                {d.outgoing.map((r) => <Row key={r.friendshipId} r={r}><FriendActions friendshipId={r.friendshipId} cancel /></Row>)}
              </Section>
            )}
          </div>
        </div>
      )}
    </>
  );
}
