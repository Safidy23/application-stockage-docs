"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, KeyRound, LogOut, RefreshCw, Send, Trash2, UserPlus, UserMinus, Users, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { useApp } from "@/components/providers";
import { createClient } from "@/lib/supabase/client";
import type { Person } from "@/lib/people";
import type { GroupMsg } from "@/lib/social";
import { addGroupMember, deleteGroup, leaveGroup, removeGroupMember, sendGroupMessage, setGroupKey } from "@/app/(dashboard)/social-actions";

type Member = Person & { role: string };

export function GroupThread({ me, group, initial, members, addable, joinKey, keysAvailable }: {
  me: string; group: { id: string; name: string; owner_id: string }; initial: GroupMsg[]; members: Member[]; addable: Person[];
  joinKey: string | null; keysAvailable: boolean;
}) {
  const { t, lang, toast } = useApp();
  const router = useRouter();
  const [msgs, setMsgs] = useState<GroupMsg[]>(initial);
  const [text, setText] = useState("");
  const [showMembers, setShowMembers] = useState(false);
  const [q, setQ] = useState("");
  const [key, setKey] = useState<string | null>(joinKey);
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  const isOwner = group.owner_id === me;
  const locale = lang === "en" ? "en-GB" : lang === "mg" ? "fr-MG" : "fr-FR";

  const upsert = useCallback((m: GroupMsg) => setMsgs((cur) =>
    cur.some((x) => x.id === m.id) ? cur : [...cur, m].sort((a, b) => a.created_at.localeCompare(b.created_at))), []);

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase.channel(`group-${group.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "group_messages", filter: `group_id=eq.${group.id}` },
        (p) => upsert(p.new as GroupMsg))
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [group.id, upsert]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs.length]);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    const tmp: GroupMsg = { id: `tmp-${crypto.randomUUID()}`, group_id: group.id, sender_id: me, sender_label: "", body, created_at: new Date().toISOString() };
    setText("");
    setMsgs((c) => [...c, tmp]);
    start(async () => {
      const r = await sendGroupMessage(group.id, body).catch(() => null);
      if (r?.ok) setMsgs((c) => c.some((x) => x.id === r.id) ? c.filter((x) => x.id !== tmp.id) : c.map((x) => x.id === tmp.id ? { ...x, id: r.id } : x));
      else { setMsgs((c) => c.filter((x) => x.id !== tmp.id)); setText(body); toast.error(t("actionFailed")); }
    });
  };

  const act = (fn: () => Promise<{ ok: boolean }>, ok: string, leave = false) => start(async () => {
    const r = await fn().catch(() => null);
    if (r?.ok) { toast.success(ok); if (leave) router.push("/groups"); else router.refresh(); } else toast.error(t("actionFailed"));
  });

  const memberIds = new Set(members.map((m) => m.id));
  const k = q.trim().toLowerCase();
  const candidates = addable.filter((f) => !memberIds.has(f.id) && (!k || (f.label + " " + f.email).toLowerCase().includes(k)));
  const fmtKey = (v: string) => v.match(/.{1,4}/g)?.join("-") ?? v;
  const changeKey = (mode: "generate" | "remove") => start(async () => {
    const r = await setGroupKey(group.id, mode).catch(() => null);
    if (r?.ok) setKey(r.key); else toast.error(r?.error === "missing" ? t("gr_keyMissing") : t("actionFailed"));
  });
  const copyKey = async () => {
    if (!key) return;
    try { await navigator.clipboard.writeText(fmtKey(key)); toast.success(t("gr_copied")); } catch { toast.error(t("actionFailed")); }
  };
  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex h-[calc(100dvh-8.5rem)] min-h-[360px] flex-col rounded-lg border border-line bg-surface lg:h-[calc(100dvh-11rem)]">
      <div className="flex items-center gap-3 border-b border-line px-3 py-3">
        <Link href="/groups" aria-label={t("msg_back")} className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 lg:hidden"><ArrowLeft size={18} /></Link>
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2"><Users size={16} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{group.name}</p>
          <p className="text-xs text-muted">{members.length} {t("gr_members").toLowerCase()}</p>
        </div>
        <button onClick={() => setShowMembers(!showMembers)} aria-pressed={showMembers}
          className="flex h-9 items-center gap-2 rounded-md border border-line px-3 text-[13px] hover:bg-surface-2"><Users size={15} />{t("gr_members")}</button>
      </div>

      {showMembers && (
        <div className="fade-in max-h-[60vh] space-y-3 overflow-y-auto border-b border-line bg-bg p-3">
          <ul className="space-y-1">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-md px-1 py-1">
                <Avatar src={m.avatar} label={m.label} className="h-8 w-8 text-[10px]" />
                <span className="min-w-0 flex-1 truncate">{m.label}{m.id === me ? ` (${t("gr_you")})` : ""}</span>
                {m.role === "owner" && <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{t("gr_owner")}</span>}
                {isOwner && m.id !== me && (
                  <button disabled={pending} aria-label={t("gr_removeMember")} title={t("gr_removeMember")}
                    onClick={() => act(() => removeGroupMember(group.id, m.id), t("fr_removed"))}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-danger hover:bg-surface-2"><UserMinus size={15} /></button>
                )}
              </li>
            ))}
          </ul>
          {isOwner && (
            <div className="space-y-2 rounded-md border border-line p-3">
              <p className="flex items-center gap-2 text-[13px] font-medium"><KeyRound size={14} />{t("gr_key")}</p>
              {!keysAvailable ? <p className="text-[13px] text-muted">{t("gr_keyMissing")}</p> : key ? (
                <>
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-md border border-line bg-surface px-3 py-2 font-mono text-sm tracking-widest">{fmtKey(key)}</code>
                    <button onClick={copyKey} aria-label={t("gr_keyCopy")} title={t("gr_keyCopy")} className="flex h-9 w-9 items-center justify-center rounded-md border border-line hover:bg-surface-2"><Copy size={15} /></button>
                    <button disabled={pending} onClick={() => changeKey("generate")} aria-label={t("gr_keyNew")} title={t("gr_keyNew")} className="flex h-9 w-9 items-center justify-center rounded-md border border-line hover:bg-surface-2"><RefreshCw size={15} /></button>
                    <button disabled={pending} onClick={() => changeKey("remove")} aria-label={t("gr_keyOff")} title={t("gr_keyOff")} className="flex h-9 w-9 items-center justify-center rounded-md border border-line text-danger hover:bg-surface-2"><X size={15} /></button>
                  </div>
                  <p className="text-xs text-muted">{t("gr_keyHint")}</p>
                </>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <button disabled={pending} onClick={() => changeKey("generate")} className="flex h-9 items-center gap-2 rounded-md bg-accent px-3 text-[13px] font-medium text-on-accent hover:bg-accent-soft"><KeyRound size={14} />{t("gr_keyGen")}</button>
                  <p className="min-w-0 flex-1 text-xs text-muted">{t("gr_keyNone")}</p>
                </div>
              )}
            </div>
          )}
          {isOwner && (
            <div>
              <p className="mb-1 text-[13px] text-muted">{t("gr_addMember")}</p>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("fr_filter")} aria-label={t("fr_filter")}
                className="mb-2 h-9 w-full rounded-md border border-line bg-surface px-3 text-[13px] focus:border-accent focus:outline-none" />
              {candidates.length === 0 ? <p className="text-[13px] text-muted">{t("fr_noPeople")}</p> : (
                <ul className="max-h-48 divide-y divide-line overflow-y-auto rounded-md border border-line">
                  {candidates.map((f) => (
                    <li key={f.id}>
                      <button disabled={pending} onClick={() => act(() => addGroupMember(group.id, f.id), t("gr_added"))}
                        className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-2">
                        <Avatar src={f.avatar} label={f.label} className="h-8 w-8 text-[10px]" />
                        <span className="min-w-0 flex-1"><span className="block truncate">{f.label}</span><span className="block truncate text-xs text-muted">{f.email}</span></span>
                        <UserPlus size={15} className="shrink-0 text-muted" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="flex justify-end">
            {isOwner ? (
              <button disabled={pending} onClick={() => { if (confirm(t("gr_confirmDelete"))) act(() => deleteGroup(group.id), t("gr_deleted"), true); }}
                className="flex h-9 items-center gap-2 rounded-md border border-line px-3 text-[13px] text-danger hover:bg-surface-2"><Trash2 size={14} />{t("gr_delete")}</button>
            ) : (
              <button disabled={pending} onClick={() => { if (confirm(t("gr_confirmLeave"))) act(() => leaveGroup(group.id), t("gr_left"), true); }}
                className="flex h-9 items-center gap-2 rounded-md border border-line px-3 text-[13px] text-danger hover:bg-surface-2"><LogOut size={14} />{t("gr_leave")}</button>
            )}
          </div>
        </div>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto px-3 py-4">
        {msgs.length === 0 && <p className="py-10 text-center text-muted">{t("gr_empty")}</p>}
        {msgs.map((m) => {
          const mine = m.sender_id === me;
          return (
            <div key={m.id} className={`fade-in flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 sm:max-w-[70%] ${mine ? "rounded-br-sm bg-accent text-on-accent" : "rounded-bl-sm border border-line bg-surface-2"}`}>
                {!mine && <p className="text-xs font-medium text-accent">{m.sender_label}</p>}
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-0.5 text-right text-[11px] ${mine ? "opacity-75" : "text-muted"}`}>{time(m.created_at)}</p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-2.5">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} placeholder={t("msg_type")}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-md border border-line bg-bg px-3 py-2.5 focus:border-accent focus:outline-none" />
        <button aria-label={t("msg_send")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent transition-transform hover:bg-accent-soft active:scale-95"><Send size={18} /></button>
      </form>
    </div>
  );
}
