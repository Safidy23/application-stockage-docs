"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useApp } from "@/components/providers";
import { labelKey } from "@/lib/activity-labels";
import { adminMarkNotificationsRead } from "@/app/admin/(panel)/messages-actions";

type Item = { id: string; who: string | null; action: string; target: string | null; at: string };
type Data = { seenAt: string; unread: number; messages: number; items: Item[] };

const ago = (iso: string, lang: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  const f = new Intl.RelativeTimeFormat(lang === "mg" ? "fr" : lang, { numeric: "auto" });
  if (s < 3600) return f.format(-Math.max(1, Math.round(s / 60)), "minute");
  if (s < 86400) return f.format(-Math.round(s / 3600), "hour");
  return f.format(-Math.round(s / 86400), "day");
};

// Cloche de l'administrateur : chaque action d'un utilisateur et chaque nouveau message apparaît ici.
export function NotificationBell() {
  const { t, lang, toast } = useApp();
  const [data, setData] = useState<Data | null>(null);
  const [open, setOpen] = useState(false);
  const known = useRef<string | null>(null); // dernier élément déjà signalé par une alerte
  const knownMsgs = useRef<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const label = useCallback((a: string) => (labelKey[a] ? t(labelKey[a]) : a), [t]);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/notifications", { cache: "no-store" }).catch(() => null);
    if (!r?.ok) return;
    const d = (await r.json()) as Data;
    setData(d);
    if (known.current !== null) {
      const fresh = d.items.filter((i) => i.at > known.current!);
      for (const i of fresh.slice(0, 3)) toast.info(`${i.who ?? "?"} · ${label(i.action)}`);
      if (fresh.length > 3) toast.info(`+${fresh.length - 3}`);
    }
    if (knownMsgs.current !== null && d.messages > knownMsgs.current) toast.info(t("an_newMsg"));
    known.current = d.items[0]?.at ?? known.current ?? "";
    knownMsgs.current = d.messages;
  }, [label, t, toast]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(load, 20_000);
    const vis = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearTimeout(first); clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [open]);

  const total = (data?.unread ?? 0) + (data?.messages ?? 0);
  const markRead = async () => { await adminMarkNotificationsRead().catch(() => null); await load(); };

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} aria-label={t("an_title")} title={t("an_title")} aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:text-fg active:scale-95">
        <Bell size={16} />
        {total > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-on-accent">{total > 99 ? "99+" : total}</span>}
      </button>
      {open && (
        <div className="fade-in fixed inset-x-3 top-16 z-[90] overflow-hidden rounded-lg border border-line bg-surface shadow-lg shadow-black/30 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[380px]">
          <div className="flex items-center gap-2 border-b border-line px-4 py-3">
            <p className="font-medium">{t("an_title")}</p>
            <button onClick={markRead} disabled={!data?.unread} className="ml-auto flex h-8 items-center gap-1.5 rounded-md px-2 text-xs text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-50"><CheckCheck size={14} />{t("an_markRead")}</button>
          </div>
          {(data?.messages ?? 0) > 0 && (
            <Link href="/admin/messages" onClick={() => setOpen(false)} className="block border-b border-line bg-surface-2 px-4 py-3 text-[13.5px] hover:bg-bg">
              {data!.messages} {t("an_unreadMsgs")}
            </Link>
          )}
          <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
            {!data || data.items.length === 0 ? <li className="px-4 py-8 text-center text-muted">{t("an_none")}</li> : data.items.map((i) => {
              const isNew = i.at > data.seenAt;
              return (
                <li key={i.id} className="flex gap-3 px-4 py-3">
                  <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${isNew ? "bg-accent" : "bg-transparent"}`} />
                  <div className="min-w-0 flex-1 text-[13.5px]">
                    <p className="truncate"><span className="font-medium">{i.who ?? "?"}</span> · {label(i.action)}</p>
                    {i.target && <p className="truncate text-xs text-muted">{i.target}</p>}
                    <p className="text-xs text-muted">{ago(i.at, lang)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <Link href="/admin/activity" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-3 text-center text-[13px] text-accent hover:bg-surface-2">{t("an_all")}</Link>
        </div>
      )}
    </div>
  );
}
