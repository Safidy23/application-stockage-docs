"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Megaphone, Send } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { useApp } from "@/components/providers";
import type { Person } from "@/lib/people";
import { adminBroadcast } from "@/app/admin/(panel)/messages-actions";

// Message groupé : choisir un ou plusieurs utilisateurs (ou tous) puis envoyer le même message.
export function BroadcastForm({ people }: { people: Person[] }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const k = q.trim().toLowerCase();
  const shown = people.filter((p) => !k || (p.label + " " + p.email).toLowerCase().includes(k));
  const toggle = (id: string, on: boolean) => setPicked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });

  return (
    <div className="border-b border-line p-3">
      {!open ? (
        <button onClick={() => setOpen(true)} className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft active:scale-[0.98]"><Megaphone size={16} />{t("bc_open")}</button>
      ) : (
        <form className="fade-in space-y-3" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await adminBroadcast([...picked], text).catch(() => null);
            if (r?.ok) { toast.success(`${t("bc_sent")} : ${r.sent}`); setText(""); setPicked(new Set()); setOpen(false); router.refresh(); }
            else toast.error(r?.error === "none" ? t("bc_pickSome") : r?.error === "missing" ? t("msg_missing") : t("actionFailed"));
          });
        }}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("fr_filter")} aria-label={t("fr_filter")}
            className="h-9 w-full rounded-md border border-line bg-bg px-3 text-[13px] focus:border-accent focus:outline-none" />
          <div className="flex items-center gap-2 text-[13px]">
            <button type="button" onClick={() => setPicked(new Set([...picked, ...shown.map((p) => p.id)]))} className="rounded-md border border-line px-2.5 py-1 hover:bg-surface-2">{t("bc_all")}</button>
            <button type="button" onClick={() => setPicked(new Set())} className="rounded-md border border-line px-2.5 py-1 hover:bg-surface-2">{t("bc_none")}</button>
            <span className="ml-auto text-muted">{picked.size} {t("bc_selected")}</span>
          </div>
          <ul className="max-h-52 divide-y divide-line overflow-y-auto rounded-md border border-line">
            {shown.length === 0 && <li className="px-3 py-4 text-center text-[13px] text-muted">{t("fr_noPeople")}</li>}
            {shown.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-surface-2">
                  <input type="checkbox" checked={picked.has(p.id)} onChange={(e) => toggle(p.id, e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
                  <Avatar src={p.avatar} label={p.label} className="h-7 w-7 text-[10px]" />
                  <span className="min-w-0"><span className="block truncate text-[13.5px]">{p.label}</span><span className="block truncate text-xs text-muted">{p.email}</span></span>
                </label>
              </li>
            ))}
          </ul>
          <textarea value={text} onChange={(e) => setText(e.target.value)} required maxLength={2000} rows={4} placeholder={t("bc_ph")} aria-label={t("bc_ph")}
            className="w-full resize-y rounded-md border border-line bg-bg px-3 py-2.5 focus:border-accent focus:outline-none" />
          <div className="flex gap-2">
            <button type="button" onClick={() => setOpen(false)} className="h-10 flex-1 rounded-md border border-line hover:bg-surface-2">{t("cancel")}</button>
            <button disabled={pending || picked.size === 0 || !text.trim()} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60"><Send size={15} />{t("bc_send")}{picked.size > 0 ? ` (${picked.size})` : ""}</button>
          </div>
        </form>
      )}
    </div>
  );
}
