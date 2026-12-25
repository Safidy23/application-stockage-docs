"use client";

import { useEffect, useState } from "react";
import { CornerUpLeft, Forward, MoreHorizontal, Pencil, Copy, Trash2, Users, X, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { useApp } from "@/components/providers";
import { forwardTargets, type ForwardTargets } from "@/app/(dashboard)/message-ops-actions";

export const EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "😡"];

export type SheetAction = { key: string; label: string; icon: LucideIcon; run: () => void; danger?: boolean };

// Petit bouton « ⋯ » à côté d'un message (toujours visible au toucher, au survol sur ordinateur).
export function MenuButton({ onClick }: { onClick: () => void }) {
  const { t } = useApp();
  return (
    <button type="button" onClick={onClick} aria-label={t("mo_menu")} title={t("mo_menu")}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted opacity-60 transition-opacity hover:bg-surface-2 hover:text-fg focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
      <MoreHorizontal size={16} />
    </button>
  );
}

// Fenêtre d'actions : barre d'émojis puis liste (répondre, transférer, copier, modifier, supprimer).
export function MessageSheet({ myEmoji, getActions, onReact, onClose }: {
  myEmoji?: string; getActions: () => SheetAction[]; onReact: (e: string) => void; onClose: () => void;
}) {
  const { t } = useApp();
  const actions = getActions();
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button aria-label={t("cancel")} className="fade-in absolute inset-0 bg-black/60" onClick={onClose} />
      <div role="dialog" aria-modal className="sheet-in relative w-full max-w-xs rounded-t-2xl border border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:rounded-lg">
        <div className="flex items-center justify-between gap-1 border-b border-line px-3 py-3" role="group" aria-label={t("mo_react")}>
          {EMOJIS.map((e) => (
            <button key={e} onClick={() => { onReact(e); onClose(); }} aria-pressed={myEmoji === e}
              className={`flex h-11 w-11 items-center justify-center rounded-full text-[24px] transition-transform hover:scale-110 active:scale-95 ${myEmoji === e ? "bg-surface-2 ring-1 ring-accent" : "hover:bg-surface-2"}`}>{e}</button>
          ))}
        </div>
        <ul className="py-1">
          {actions.map((a) => (
            <li key={a.key}>
              <button onClick={() => { onClose(); a.run(); }}
                className={`flex h-12 w-full items-center gap-3 px-5 text-left text-[14.5px] hover:bg-surface-2 ${a.danger ? "text-danger" : ""}`}>
                <a.icon size={17} className={a.danger ? "" : "text-muted"} />{a.label}
              </button>
            </li>
          ))}
        </ul>
        <button onClick={onClose} className="h-12 w-full border-t border-line text-[14px] text-muted hover:bg-surface-2 sm:hidden">{t("cancel")}</button>
      </div>
    </div>
  );
}

// Réactions affichées sous le message ; un clic ajoute, change ou retire la sienne.
export function ReactionChips({ map, me, mine, onToggle }: { map?: Record<string, string>; me: string; mine: boolean; onToggle: (emoji: string) => void }) {
  const entries = Object.entries(map ?? {});
  if (entries.length === 0) return null;
  const counts = new Map<string, number>();
  for (const [, e] of entries) counts.set(e, (counts.get(e) ?? 0) + 1);
  const my = map?.[me];
  return (
    <div className={`-mt-1 flex flex-wrap gap-1 ${mine ? "justify-end" : "justify-start"}`}>
      {[...counts.entries()].map(([e, n]) => (
        <button key={e} onClick={() => onToggle(e)} aria-pressed={my === e}
          className={`flex h-6 items-center gap-1 rounded-full border px-2 text-[12px] ${my === e ? "border-accent bg-surface-2" : "border-line bg-surface"}`}>
          <span>{e}</span>{n > 1 && <span className="text-muted">{n}</span>}
        </button>
      ))}
    </div>
  );
}

// Citation du message auquel on répond.
export function ReplyQuote({ label, text, mine }: { label: string; text: string; mine: boolean }) {
  return (
    <div className={`mb-1.5 rounded-md border-l-[3px] px-2.5 py-1 text-[12.5px] ${mine ? "border-white/60 bg-black/15" : "border-accent bg-bg"}`}>
      <p className="truncate font-medium">{label}</p>
      <p className={`truncate ${mine ? "opacity-85" : "text-muted"}`}>{text}</p>
    </div>
  );
}

// Bandeau au-dessus de la zone de saisie : « Réponse à … » ou « Modification du message ».
export function ComposerBar({ kind, label, text, onClose }: { kind: "reply" | "edit"; label: string; text: string; onClose: () => void }) {
  const { t } = useApp();
  return (
    <div className="fade-in flex items-center gap-2 border-t border-line bg-surface-2 px-3 py-2">
      {kind === "reply" ? <CornerUpLeft size={16} className="shrink-0 text-accent" /> : <Pencil size={16} className="shrink-0 text-accent" />}
      <div className="min-w-0 flex-1 text-[13px]">
        <p className="truncate font-medium">{kind === "reply" ? `${t("mo_replyingTo")} ${label}` : t("mo_editing")}</p>
        <p className="truncate text-muted">{text}</p>
      </div>
      <button type="button" onClick={onClose} aria-label={t("cancel")} title={t("cancel")} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted hover:bg-bg hover:text-fg"><X size={16} /></button>
    </div>
  );
}

// Choix du destinataire d'un transfert : groupes puis personnes inscrites.
export function ForwardDialog({ onPick, onClose, fileNote, extra }: { onPick: (t: { type: "user" | "group"; id: string }) => void; onClose: () => void; fileNote?: boolean; extra?: React.ReactNode }) {
  const { t } = useApp();
  const [data, setData] = useState<ForwardTargets | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => { forwardTargets().then(setData).catch(() => setData({ people: [], groups: [] })); }, []);
  const k = q.trim().toLowerCase();
  const groups = fileNote ? [] : (data?.groups ?? []).filter((g) => !k || g.name.toLowerCase().includes(k));
  const people = (data?.people ?? []).filter((p) => !k || (p.label + " " + p.email).toLowerCase().includes(k));
  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button aria-label={t("cancel")} className="fade-in absolute inset-0 bg-black/60" onClick={onClose} />
      <div role="dialog" aria-modal className="sheet-in relative flex max-h-[80dvh] w-full max-w-md flex-col rounded-t-2xl border border-line bg-surface sm:rounded-lg">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-medium">{t("mo_forwardTo")}</h2>
          <button aria-label={t("cancel")} onClick={onClose} className="text-muted hover:text-fg"><X size={18} /></button>
        </div>
        <div className="border-b border-line p-2.5">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("fr_filter")} aria-label={t("fr_filter")} autoFocus
            className="h-10 w-full rounded-md border border-line bg-bg px-3 text-[13.5px] focus:border-accent focus:outline-none" />
          {fileNote && <p className="mt-2 text-xs text-muted">{t("mo_fileGroup")}</p>}
          {extra}
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto pb-[env(safe-area-inset-bottom)]">
          {!data && <li className="p-4 text-muted">…</li>}
          {groups.map((g) => (
            <li key={g.id}>
              <button onClick={() => onPick({ type: "group", id: g.id })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-2"><Users size={17} /></span>
                <span className="min-w-0 flex-1 truncate font-medium">{g.name}</span>
              </button>
            </li>
          ))}
          {people.map((p) => (
            <li key={p.id}>
              <button onClick={() => onPick({ type: "user", id: p.id })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                <Avatar src={p.avatar} label={p.label} className="h-10 w-10 text-xs" />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.label}</span><span className="block truncate text-[13px] text-muted">{p.email}</span></span>
              </button>
            </li>
          ))}
          {data && groups.length + people.length === 0 && <li className="px-4 py-8 text-center text-muted">{t("fr_noPeople")}</li>}
        </ul>
      </div>
    </div>
  );
}

// Trois points qui rebondissent : quelqu'un est en train d'écrire.
export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden>
      {[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-current" style={{ animationDelay: `${i * 150}ms` }} />)}
    </span>
  );
}

// Rend les adresses web cliquables dans un message.
export function Linkify({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
        /^https?:\/\//.test(part)
          ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2">{part}</a>
          : <span key={i}>{part}</span>)}
    </>
  );
}

export { CornerUpLeft as ReplyIcon, Forward as ForwardIcon, Pencil as EditIcon, Copy as CopyIcon, Trash2 as DeleteIcon };
