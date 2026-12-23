import Link from "next/link";
import { FileStack, HardDrive, Share2, Users, TrendingUp, TrendingDown } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { BarChart } from "@/components/admin/bar-chart";
import { bucketByDay, loadAdminData } from "@/lib/admin";
import { QUOTA_BYTES } from "@/lib/files";
import { formatDate, formatSize } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import type { Key } from "@/lib/i18n";

export const metadata = { title: "Administration · SafeBox" };

function Delta({ now, prev, vs }: { now: number; prev: number; vs: string }) {
  const diff = now - prev;
  const pct = prev === 0 ? (now === 0 ? 0 : 100) : Math.round((diff / prev) * 100);
  const Icon = diff >= 0 ? TrendingUp : TrendingDown;
  return (
    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
      <Icon size={13} className={diff >= 0 ? "text-accent" : "text-danger"} />
      {diff >= 0 ? "+" : ""}{pct} % {vs}
    </p>
  );
}

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { t, lang } = await getT();
  const sp = await searchParams;
  const range = [7, 30, 90].includes(Number(sp.range)) ? Number(sp.range) : 30;
  const { users, files, shares, emailOf } = await loadAdminData();
  const regular = users.filter((u) => !u.isAdmin);
  const total = files.reduce((s, f) => s + Number(f.file_size), 0);
  const pct = Math.min(100, (total / QUOTA_BYTES) * 100);

  const byType = new Map<string, number>();
  files.forEach((f) => byType.set(f.category, (byType.get(f.category) ?? 0) + 1));
  const types = [...byType.entries()].sort((a, b) => b[1] - a[1]);
  const maxType = Math.max(1, ...types.map(([, n]) => n));
  const top = [...regular].sort((a, b) => b.bytes - a.bytes).slice(0, 5);
  const recentUsers = [...regular].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);

  const filesNow = bucketByDay(files, (f) => f.created_at, () => 1, range);
  const filesPrev = bucketByDay(files, (f) => f.created_at, () => 1, range, range);
  const usersNow = bucketByDay(regular, (u) => u.created_at, () => 1, range);
  const usersPrev = bucketByDay(regular, (u) => u.created_at, () => 1, range, range);
  const volNow = bucketByDay(files, (f) => f.created_at, (f) => Number(f.file_size), range);
  const volPrev = bucketByDay(files, (f) => f.created_at, (f) => Number(f.file_size), range, range);
  const sum = (b: { value: number }[]) => b.reduce((s, x) => s + x.value, 0);

  const cards = [
    { label: t("a_users"), value: regular.length, icon: Users, href: "/admin/users" },
    { label: t("a_files"), value: files.length, icon: FileStack, href: "/admin/files" },
    { label: t("a_space"), value: formatSize(total), icon: HardDrive, href: "/admin/files" },
    { label: t("a_shares"), value: shares, icon: Share2, href: "/admin/shares" },
  ];
  const charts = [
    { title: t("a_newFiles"), now: filesNow, prev: filesPrev, fmt: (n: number) => String(n) },
    { title: t("a_newUsers"), now: usersNow, prev: usersPrev, fmt: (n: number) => String(n) },
    { title: t("a_volume"), now: volNow, prev: volPrev, fmt: formatSize },
  ];

  return (
    <>
      <PageHeader title={t("a_nav_overview")} description={t("a_overview_d")} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, href }) => (
          <Link key={label} href={href} className="rounded-lg border border-line bg-surface p-5 transition-colors hover:bg-surface-2">
            <div className="flex items-center justify-between">
              <p className="text-muted">{label}</p>
              <Icon size={18} strokeWidth={1.6} className="text-accent" />
            </div>
            <p className="mt-3 text-2xl font-semibold tabular-nums">{value}</p>
          </Link>
        ))}
      </div>

      <section className="mt-4 rounded-lg border border-line bg-surface p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-medium">{t("a_capacity")}</h3>
          <p className="tabular-nums text-muted">{formatSize(total)} / {formatSize(QUOTA_BYTES)} ({pct.toFixed(1)} %)</p>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-line" role="progressbar"
          aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={t("a_capacity")}>
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted">{t("a_capacityNote")}</p>
      </section>

      <div className="mb-3 mt-8 flex items-center justify-between">
        <h3 className="font-medium">{t("a_evolution")}</h3>
        <div className="flex gap-1 rounded-md border border-line p-0.5 text-[13px]">
          {[7, 30, 90].map((r) => (
            <Link key={r} href={`/admin?range=${r}`} aria-current={range === r ? "true" : undefined}
              className={`rounded px-2.5 py-1 ${range === r ? "bg-surface-2 text-fg" : "text-muted hover:text-fg"}`}>
              {t(`a_range${r}` as Key)}
            </Link>
          ))}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {charts.map((c) => (
          <section key={c.title} className="rounded-lg border border-line bg-surface p-5">
            <p className="text-muted">{c.title}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{c.fmt(sum(c.now))}</p>
            <Delta now={sum(c.now)} prev={sum(c.prev)} vs={t("a_vsPrev")} />
            <div className="mt-4"><BarChart data={c.now} format={c.fmt} /></div>
          </section>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-line bg-surface p-5">
          <h3 className="mb-4 font-medium">{t("a_byType")}</h3>
          {types.length === 0 ? <p className="text-muted">{t("noData")}</p> : (
            <ul className="space-y-3">
              {types.map(([c, n]) => (
                <li key={c}>
                  <div className="mb-1 flex justify-between text-[13px]">
                    <span>{t(`cat_${c}` as Key)}</span><span className="tabular-nums text-muted">{n}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-line">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${(n / maxType) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-lg border border-line bg-surface p-5">
          <h3 className="mb-4 font-medium">{t("a_top")}</h3>
          {top.length === 0 ? <p className="text-muted">{t("noData")}</p> : (
            <ul className="divide-y divide-line">
              {top.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="truncate">{u.email}</span>
                  <span className="shrink-0 tabular-nums text-muted">{u.files} · {formatSize(u.bytes)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-lg border border-line bg-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-medium">{t("a_latestFiles")}</h3>
            <Link href="/admin/files" className="text-[13px] text-accent hover:text-accent-soft">{t("seeAll")}</Link>
          </div>
          {files.length === 0 ? <p className="text-muted">{t("noData")}</p> : (
            <ul className="divide-y divide-line">
              {files.slice(0, 5).map((f) => (
                <li key={f.id} className="py-2.5">
                  <p className="truncate">{f.file_name}</p>
                  <p className="text-xs text-muted">{emailOf.get(f.user_id) ?? "—"} · {formatSize(Number(f.file_size))} · {formatDate(f.created_at, lang)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-lg border border-line bg-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-medium">{t("a_latestUsers")}</h3>
            <Link href="/admin/users" className="text-[13px] text-accent hover:text-accent-soft">{t("seeAll")}</Link>
          </div>
          {recentUsers.length === 0 ? <p className="text-muted">{t("noData")}</p> : (
            <ul className="divide-y divide-line">
              {recentUsers.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="truncate">{u.email}</span>
                  <span className="shrink-0 text-xs text-muted">{formatDate(u.created_at, lang)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
