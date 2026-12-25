"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Settings2, Trash2, X } from "lucide-react";
import { useApp } from "@/components/providers";
import { notifClearAll, notifDismiss, notifMarkRead, notifSetMuted } from "@/app/notification-actions";
import type { NotifItem } from "@/lib/notifications";

export type NotifType = { id: string; label: string };
type Data = { muted: string[]; items: NotifItem[]; extra: { count: number; href: string } | null };

const ago = (iso: string, lang: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  const f = new Intl.RelativeTimeFormat(lang === "mg" ? "fr" : lang, { numeric: "auto" });
  if (s < 3600) return f.format(-Math.max(1, Math.round(s / 60)), "minute");
  if (s < 86400) return f.format(-Math.round(s / 3600), "hour");
  return f.format(-Math.round(s / 86400), "day");
};

// Cloche de notifications (administrateur et utilisateur) : tri par type, suppression, types désactivables.
export function NotificationCenter({ endpoint, types, describe, extraLabel, toastNew = false, interval = 20_000 }: {
  endpoint: string; types: NotifType[]; describe: (i: NotifItem) => { title: string; sub?: string };
  extraLabel?: string; toastNew?: boolean; interval?: number;
}) {
  const { t, lang, toast } = useApp();
  const [data, setData] = useState<Data | null>(null);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("all");
  const [settings, setSettings] = useState(false);
  const [busy, setBusy] = useState(false);
  const known = useRef<string | null>(null);
  const knownExtra = useRef<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const descRef = useRef(describe);
  useEffect(() => { descRef.current = describe; });

  const load = useCallback(async () => {
    const r = await fetch(endpoint, { cache: "no-store" }).catch(() => null);
    if (!r?.ok) return;
    const d = (await r.json()) as Data;
    setData(d);
    if (toastNew) {
      if (known.current !== null) {
        const fresh = d.items.filter((i) => i.at > known.current!);
        for (const i of fresh.slice(0, 3)) { const x = descRef.current(i); toast.info(`${x.title}${x.sub ? " · " + x.sub : ""}`); }
        if (fresh.length > 3) toast.info(`+${fresh.length - 3}`);
      }
      if (knownExtra.current !== null && (d.extra?.count ?? 0) > knownExtra.current) toast.info(t("an_newMsg"));
      known.current = d.items[0]?.at ?? known.current ?? "";
      knownExtra.current = d.extra?.count ?? 0;
    }
  }, [endpoint, toastNew, toast, t]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(load, interval);
    const vis = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearTimeout(first); clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, [load, interval]);

  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [open]);

  const run = async (fn: () => Promise<unknown>) => { setBusy(true); await fn().catch(() => toast.error(t("actionFailed"))); await load(); setBusy(false); };
  const items = data?.items ?? [];
  const shown = filter === "all" ? items : items.filter((i) => i.type === filter);
  const fresh = items.filter((i) => i.fresh).length;
  const total = fresh + (data?.extra?.count ?? 0);
  const muted = new Set(data?.muted ?? []);
  const toggleType = (id: string) => {
    const next = new Set(muted);
    if (next.has(id)) next.delete(id); else next.add(id);
    if (filter === id) setFilter("all");
    void run(() => notifSetMuted([...next]));
  };
  const counts = (id: string) => items.filter((i) => i.type === id).length;

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} aria-label={t("an_title")} title={t("an_title")} aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:text-fg active:scale-95">
        <Bell size={16} />
        {total > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-on-accent">{total > 99 ? "99+" : total}</span>}
      </button>
      {open && (
        <div className="fade-in fixed inset-x-3 top-16 z-[90] flex max-h-[80dvh] flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-lg shadow-black/30 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[400px]">
          <div className="flex items-center gap-1 border-b border-line px-3 py-2.5">
            <p className="pl-1 font-medium">{t("an_title")}</p>
            <button onClick={() => run(notifMarkRead)} disabled={busy || fresh === 0} title={t("an_markRead")} aria-label={t("an_markRead")}
              className="ml-auto flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-40"><CheckCheck size={16} /></button>
            <button onClick={() => { if (items.length) void run(notifClearAll); }} disabled={busy || items.length === 0} title={t("nt_clearAll")} aria-label={t("nt_clearAll")}
              className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-danger disabled:opacity-40"><Trash2 size={16} /></button>
            <button onClick={() => setSettings(!settings)} aria-pressed={settings} title={t("nt_settings")} aria-label={t("nt_settings")}
              className={`flex h-9 w-9 items-center justify-center rounded-md hover:bg-surface-2 hover:text-fg ${settings ? "bg-surface-2 text-fg" : "text-muted"}`}><Settings2 size={16} /></button>
          </div>

          {settings ? (
            <div className="space-y-1 border-b border-line bg-bg p-3">
              <p className="text-[13px] font-medium">{t("nt_settings")}</p>
              <p className="pb-1 text-xs text-muted">{t("nt_settingsHint")}</p>
              {types.map((ty) => (
                <label key={ty.id} className="flex cursor-pointer items-center gap-3 rounded-md px-1 py-1.5 hover:bg-surface-2">
                  <input type="checkbox" checked={!muted.has(ty.id)} disabled={busy} onChange={() => toggleType(ty.id)} className="h-4 w-4 accent-[var(--accent)]" />
                  <span className="text-[13.5px]">{ty.label}</span>
                </label>
              ))}
            </div>
          ) : (
            <div className="flex gap-1.5 overflow-x-auto border-b border-line px-3 py-2">
              {[{ id: "all", label: t("an_filterAll") }, ...types.filter((ty) => !muted.has(ty.id))].map((ty) => {
                const n = ty.id === "all" ? items.length : counts(ty.id);
                if (ty.id !== "all" && n === 0) return null;
                return (
                  <button key={ty.id} onClick={() => setFilter(ty.id)} aria-pressed={filter === ty.id}
                    className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] transition-colors ${filter === ty.id ? "border-accent bg-surface-2 text-fg" : "border-line text-muted hover:bg-surface-2"}`}>
                    {ty.label}<span className="text-[11px] opacity-70">{n}</span>
                  </button>
                );
              })}
            </div>
          )}

          {data?.extra && (
            <Link href={data.extra.href} onClick={() => setOpen(false)} className="block border-b border-line bg-surface-2 px-4 py-3 text-[13.5px] hover:bg-bg">
              {data.extra.count} {extraLabel}
            </Link>
          )}
          <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
            {shown.length === 0 && <li className="px-4 py-8 text-center text-muted">{t("an_none")}</li>}
            {shown.map((i) => {
              const d = describe(i);
              const body = (
                <>
                  <p className="truncate text-[13.5px]">{d.title}</p>
                  {d.sub && <p className="truncate text-xs text-muted">{d.sub}</p>}
                  <p className="text-xs text-muted">{ago(i.at, lang)} · {types.find((x) => x.id === i.type)?.label}</p>
                </>
              );
              return (
                <li key={i.id} className="flex items-start gap-2 pl-4 pr-2">
                  <span aria-hidden className={`mt-4 h-2 w-2 shrink-0 rounded-full ${i.fresh ? "bg-accent" : "bg-transparent"}`} />
                  {i.href ? (
                    <Link href={i.href} onClick={() => setOpen(false)} className="min-w-0 flex-1 py-2.5 hover:opacity-80">{body}</Link>
                  ) : <div className="min-w-0 flex-1 py-2.5">{body}</div>}
                  <button disabled={busy} onClick={() => run(() => notifDismiss([i.id]))} title={t("delete")} aria-label={t("delete")}
                    className="mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-danger"><X size={15} /></button>
                </li>
              );
            })}
          </ul>
          {extraLabel && <Link href="/admin/activity" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-3 text-center text-[13px] text-accent hover:bg-surface-2">{t("an_all")}</Link>}
        </div>
      )}
    </div>
  );
}
