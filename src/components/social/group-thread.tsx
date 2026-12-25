"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, KeyRound, LogOut, RefreshCw, Send, Trash2, UserPlus, UserMinus, Users, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { useApp } from "@/components/providers";
import { createClient } from "@/lib/supabase/client";
import type { Person } from "@/lib/people";
import type { Reactions } from "@/lib/messages";
import type { GroupMsg } from "@/lib/social";
import { useTyping } from "@/components/messages/use-typing";
import { Linkify, TypingDots, ComposerBar, CopyIcon, DeleteIcon, EditIcon, ForwardDialog, ForwardIcon, MenuButton, MessageSheet, ReactionChips, ReplyIcon, ReplyQuote, type SheetAction } from "@/components/messages/msg-ui";
import { deleteMessage, editMessage, forwardMessage, reactMessage } from "@/app/(dashboard)/message-ops-actions";
import { addGroupMember, deleteGroup, leaveGroup, removeGroupMember, sendGroupMessage, setGroupKey } from "@/app/(dashboard)/social-actions";

type Member = Person & { role: string };

export function GroupThread({ me, group, initial, reactions = {}, members, addable, joinKey, keysAvailable }: {
  me: string; reactions?: Reactions; group: { id: string; name: string; owner_id: string }; initial: GroupMsg[]; members: Member[]; addable: Person[];
  joinKey: string | null; keysAvailable: boolean;
}) {
  const { t, lang, toast } = useApp();
  const router = useRouter();
  const [msgs, setMsgs] = useState<GroupMsg[]>(initial);
  const [text, setText] = useState("");
  const [showMembers, setShowMembers] = useState(false);
  const [reacts, setReacts] = useState<Reactions>(reactions);
  const [replyTo, setReplyTo] = useState<GroupMsg | null>(null);
  const [editing, setEditing] = useState<GroupMsg | null>(null);
  const [sheet, setSheet] = useState<GroupMsg | null>(null);
  const [forwarding, setForwarding] = useState<GroupMsg | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const myName = members.find((m) => m.id === me)?.label ?? "";
  const typing = useTyping(`gtyping-${group.id}`, me, myName);
  const [q, setQ] = useState("");
  const [key, setKey] = useState<string | null>(joinKey);
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  const isOwner = group.owner_id === me;
  const locale = lang === "en" ? "en-GB" : lang === "mg" ? "fr-MG" : "fr-FR";

  const upsert = useCallback((m: GroupMsg) => setMsgs((cur) =>
    cur.some((x) => x.id === m.id) ? cur.map((x) => x.id === m.id ? { ...x, ...m } : x) : [...cur, m].sort((a, b) => a.created_at.localeCompare(b.created_at))), []);

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase.channel(`group-${group.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "group_messages", filter: `group_id=eq.${group.id}` },
        (p) => upsert(p.new as GroupMsg))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "group_messages", filter: `group_id=eq.${group.id}` },
        (p) => upsert(p.new as GroupMsg))
      .on("postgres_changes", { event: "*", schema: "public", table: "group_message_reactions" }, (p) => {
        if (p.eventType === "DELETE") {
          const o = p.old as { message_id?: string; user_id?: string };
          if (o.message_id && o.user_id) setReacts((c) => { const n = { ...c, [o.message_id!]: { ...(c[o.message_id!] ?? {}) } }; delete n[o.message_id!][o.user_id!]; return n; });
        } else {
          const r = p.new as { message_id: string; user_id: string; emoji: string };
          setReacts((c) => ({ ...c, [r.message_id]: { ...(c[r.message_id] ?? {}), [r.user_id]: r.emoji } }));
        }
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [group.id, upsert]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs.length, typing.typers.length]);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    typing.notify(false);
    if (editing) {
      const target = editing;
      setText(""); setEditing(null);
      setMsgs((c) => c.map((x) => x.id === target.id ? { ...x, body, edited_at: new Date().toISOString() } : x));
      start(async () => {
        const r = await editMessage("group", target.id, body).catch(() => null);
        if (!r?.ok) { setMsgs((c) => c.map((x) => x.id === target.id ? target : x)); toast.error(r?.error === "missing" ? t("mo_missing") : t("actionFailed")); }
      });
      return;
    }
    const quoted = replyTo;
    const tmp: GroupMsg = { id: `tmp-${crypto.randomUUID()}`, group_id: group.id, sender_id: me, sender_label: "", body, created_at: new Date().toISOString(), reply_to: quoted?.id ?? null, edited_at: null, deleted_at: null, forwarded: false };
    setText(""); setReplyTo(null);
    setMsgs((c) => [...c, tmp]);
    start(async () => {
      const r = await sendGroupMessage(group.id, body, quoted?.id).catch(() => null);
      if (r?.ok) setMsgs((c) => c.some((x) => x.id === r.id) ? c.filter((x) => x.id !== tmp.id) : c.map((x) => x.id === tmp.id ? { ...x, id: r.id } : x));
      else { setMsgs((c) => c.filter((x) => x.id !== tmp.id)); setText(body); setReplyTo(quoted); toast.error(t("actionFailed")); }
    });
  };

  const act = (fn: () => Promise<{ ok: boolean }>, ok: string, leave = false) => start(async () => {
    const r = await fn().catch(() => null);
    if (r?.ok) { toast.success(ok); if (leave) router.push("/groups"); else router.refresh(); } else toast.error(t("actionFailed"));
  });

  const byId = new Map(msgs.map((m) => [m.id, m]));
  const who = (m: GroupMsg) => (m.sender_id === me ? t("mo_you") : m.sender_label || members.find((x) => x.id === m.sender_id)?.label || "?");
  const snippet = (m: GroupMsg) => (m.deleted_at ? t("mo_deleted") : m.body.slice(0, 90));
  const react = (m: GroupMsg, emoji: string) => {
    const cur = reacts[m.id]?.[me];
    const next = cur === emoji ? null : emoji;
    const apply = (e: string | null) => setReacts((c) => {
      const mm = { ...(c[m.id] ?? {}) };
      if (e === null) delete mm[me]; else mm[me] = e;
      return { ...c, [m.id]: mm };
    });
    apply(next);
    void reactMessage("group", m.id, next).then((r) => { if (!r.ok) { apply(cur ?? null); toast.error(r.error === "missing" ? t("mo_missing") : t("actionFailed")); } }).catch(() => apply(cur ?? null));
  };
  const copyMsg = async (m: GroupMsg) => { try { await navigator.clipboard.writeText(m.body); toast.success(t("mo_copied")); } catch { toast.error(t("actionFailed")); } };
  const remove = (m: GroupMsg) => {
    setMsgs((c) => c.map((x) => x.id === m.id ? { ...x, body: "", deleted_at: new Date().toISOString() } : x));
    if (replyTo?.id === m.id) setReplyTo(null);
    void deleteMessage("group", m.id).then((r) => { if (!r.ok) { setMsgs((c) => c.map((x) => x.id === m.id ? m : x)); toast.error(t("actionFailed")); } }).catch(() => setMsgs((c) => c.map((x) => x.id === m.id ? m : x)));
  };
  const forward = (m: GroupMsg, target: { type: "user" | "group"; id: string }) => {
    setForwarding(null);
    start(async () => {
      const r = await forwardMessage("group", m.id, target).catch(() => null);
      if (r?.ok) toast.success(t("mo_forwardOk")); else toast.error(t("actionFailed"));
    });
  };
  const actionsFor = (m: GroupMsg): SheetAction[] => {
    const mine = m.sender_id === me;
    const list: SheetAction[] = [
      { key: "reply", label: t("mo_reply"), icon: ReplyIcon, run: () => { setEditing(null); setReplyTo(m); inputRef.current?.focus(); } },
      { key: "forward", label: t("mo_forward"), icon: ForwardIcon, run: () => setForwarding(m) },
      { key: "copy", label: t("mo_copy"), icon: CopyIcon, run: () => void copyMsg(m) },
    ];
    if (mine) list.push({ key: "edit", label: t("mo_edit"), icon: EditIcon, run: () => { setReplyTo(null); setEditing(m); setText(m.body); inputRef.current?.focus(); } });
    if (mine || isOwner) list.push({ key: "delete", label: t("mo_delete"), icon: DeleteIcon, danger: true, run: () => remove(m) });
    return list;
  };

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
                {m.id === me ? <span className="min-w-0 flex-1 truncate">{m.label} ({t("gr_you")})</span> : <Link href={`/people/${m.id}`} className="min-w-0 flex-1 truncate hover:underline">{m.label}</Link>}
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
          const quoted = m.reply_to ? byId.get(m.reply_to) : undefined;
          const tmp = m.id.startsWith("tmp-");
          return (
            <div key={m.id} className={`fade-in flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
              <div className={`group flex w-full items-end gap-1 ${mine ? "flex-row-reverse" : ""}`}>
                <div className={`min-w-0 max-w-[82%] rounded-2xl px-3.5 py-2 sm:max-w-[70%] ${m.deleted_at ? "rounded-bl-sm border border-dashed border-line text-muted" : mine ? "rounded-br-sm bg-accent text-on-accent" : "rounded-bl-sm border border-line bg-surface-2"}`}>
                  {m.deleted_at ? <p className="italic">🚫 {t("mo_deleted")}</p> : (
                    <>
                      {!mine && <p className="text-xs font-medium text-accent">{m.sender_label}</p>}
                      {m.forwarded && <p className={`mb-0.5 flex items-center gap-1 text-[11.5px] italic ${mine ? "opacity-80" : "text-muted"}`}><ForwardIcon size={12} />{t("mo_forwarded")}</p>}
                      {m.reply_to && <ReplyQuote mine={mine} label={quoted ? who(quoted) : t("mo_reply")} text={quoted ? snippet(quoted) : "…"} />}
                      <p className="whitespace-pre-wrap break-words"><Linkify text={m.body} /></p>
                      <p className={`mt-0.5 text-right text-[11px] ${mine ? "opacity-75" : "text-muted"}`}>{m.edited_at && <span>{t("mo_edited")} · </span>}{time(m.created_at)}</p>
                    </>
                  )}
                </div>
                {!m.deleted_at && !tmp && <MenuButton onClick={() => setSheet(m)} />}
              </div>
              {!m.deleted_at && <ReactionChips map={reacts[m.id]} me={me} mine={mine} onToggle={(e) => react(m, e)} />}
            </div>
          );
        })}
        {typing.typers.length > 0 && (
          <div className="fade-in flex items-center gap-2 text-[12.5px] text-muted" aria-live="polite">
            <span className="flex items-center rounded-2xl rounded-bl-sm border border-line bg-surface-2 px-3 py-2.5"><TypingDots /></span>
            <span>{typing.typers.slice(0, 2).join(", ")}{typing.typers.length > 2 ? ` +${typing.typers.length - 2}` : ""} {typing.typers.length > 1 ? t("tp_typingMany") : t("tp_typing")}</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {replyTo && <ComposerBar kind="reply" label={who(replyTo)} text={snippet(replyTo)} onClose={() => setReplyTo(null)} />}
      {editing && <ComposerBar kind="edit" label="" text={snippet(editing)} onClose={() => { setEditing(null); setText(""); }} />}
      <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-2.5">
        <textarea ref={inputRef} value={text} onChange={(e) => { setText(e.target.value); typing.notify(e.target.value.trim().length > 0); }} rows={1} maxLength={2000} placeholder={t("msg_type")}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-md border border-line bg-bg px-3 py-2.5 focus:border-accent focus:outline-none" />
        <button aria-label={t("msg_send")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent transition-transform hover:bg-accent-soft active:scale-95"><Send size={18} /></button>
      </form>
      {sheet && <MessageSheet myEmoji={reacts[sheet.id]?.[me]} getActions={() => actionsFor(sheet)} onReact={(e) => react(sheet, e)} onClose={() => setSheet(null)} />}
      {forwarding && <ForwardDialog onPick={(tg) => forward(forwarding, tg)} onClose={() => setForwarding(null)} />}
    </div>
  );
}
