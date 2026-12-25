"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Check, CheckCheck, Download, Eye, FileText, Lock, LockOpen, Paperclip, Save, Send, X } from "lucide-react";
import { useApp } from "@/components/providers";
import { isLocked, lockText, unlockText, MAX_LOCKED_CHARS } from "@/lib/lock";
import { PasswordInput } from "@/components/password-input";
import { createClient } from "@/lib/supabase/client";
import { formatSize } from "@/lib/format";
import type { Msg, Reactions } from "@/lib/messages";
import { useTyping } from "@/components/messages/use-typing";
import { Linkify, TypingDots, ComposerBar, CopyIcon, DeleteIcon, EditIcon, ForwardDialog, ForwardIcon, MenuButton, MessageSheet, ReactionChips, ReplyIcon, ReplyQuote, type SheetAction } from "@/components/messages/msg-ui";
import { deleteMessage, editMessage, forwardMessage, reactMessage } from "@/app/(dashboard)/message-ops-actions";
import { listMyFiles, markRead, saveTransfer, sendFile, sendMessage, type PickFile } from "@/app/(dashboard)/messages-actions";

const time = (iso: string, locale: string) => new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });

function Picker({ onPick, onClose }: { onPick: (f: PickFile) => void; onClose: () => void }) {
  const { t } = useApp();
  const [files, setFiles] = useState<PickFile[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => { listMyFiles().then(setFiles).catch(() => setFiles([])); }, []);
  const shown = (files ?? []).filter((f) => !q.trim() || f.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4">
      <button aria-label={t("cancel")} className="fade-in absolute inset-0 bg-black/60" onClick={onClose} />
      <div role="dialog" aria-modal className="sheet-in relative flex max-h-[80vh] w-full max-w-md flex-col rounded-t-2xl border border-line bg-surface sm:rounded-lg">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-medium">{t("msg_chooseFile")}</h2>
          <button aria-label={t("cancel")} onClick={onClose} className="text-muted hover:text-fg"><X size={18} /></button>
        </div>
        {files && files.length > 6 && (
          <div className="border-b border-line p-2.5">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("fr_filter")} aria-label={t("fr_filter")}
              className="h-9 w-full rounded-md border border-line bg-bg px-3 text-[13px] focus:border-accent focus:outline-none" />
          </div>
        )}
        <div className="overflow-y-auto pb-[env(safe-area-inset-bottom)]">
          {files === null ? <p className="p-4 text-muted">…</p>
            : files.length === 0 ? <p className="p-4 text-muted">{t("msg_noFiles")}</p>
            : shown.map((f) => (
              <button key={f.id} disabled={f.big} onClick={() => onPick(f)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent">
                <FileText size={17} className="shrink-0 text-muted" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="shrink-0 text-xs text-muted">{f.big ? t("msg_tooBig") : formatSize(f.size)}</span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}

const MIME: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", txt: "text/plain",
};

// Document verrouillé : aucune action (voir, télécharger, enregistrer) sans saisir d'abord le code.
function LockedAttach({ id, mine, name, save }: { id: string; mine: boolean; name: string; save: (id: string, code: string) => Promise<boolean> }) {
  const { t, toast } = useApp();
  const [action, setAction] = useState<"view" | "download" | "save" | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  const mime = MIME[ext];

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!action || !code) return;
    if (action === "save") {
      setBusy(true);
      const ok = await save(id, code);
      setBusy(false);
      if (ok) { setCode(""); setAction(null); }
      return;
    }
    // La fenêtre d'aperçu doit s'ouvrir pendant le clic, avant l'attente du serveur.
    const win = action === "view" && mime ? window.open("", "_blank") : null;
    setBusy(true);
    const r = await fetch(`/api/transfers/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) }).catch(() => null);
    setBusy(false);
    if (!r || !r.ok) { win?.close(); toast.error(r?.status === 403 ? t("msg_wrongCode") : t("actionFailed")); return; }
    const buf = await r.arrayBuffer();
    if (action === "view" && mime && win) {
      win.location.href = URL.createObjectURL(new Blob([buf], { type: mime }));
    } else {
      const url = URL.createObjectURL(new Blob([buf]));
      const a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
    setCode(""); setAction(null);
  };

  const btn = (on: boolean) => `flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors ${mine ? (on ? "border-white bg-white/20" : "border-white/40 hover:bg-white/10") : (on ? "border-accent bg-surface-2" : "border-line hover:bg-surface-2")}`;
  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-2">
        {mime && <button onClick={() => setAction("view")} className={btn(action === "view")}><Eye size={13} />{t("msg_view")}</button>}
        <button onClick={() => setAction("download")} className={btn(action === "download")}><Download size={13} />{t("msg_download")}</button>
        {!mine && <button onClick={() => setAction("save")} className={btn(action === "save")}><Save size={13} />{t("msg_save")}</button>}
      </div>
      {action && (
        <form onSubmit={run} className="fade-in space-y-1.5">
          <p className="text-xs opacity-80">{t("msg_codeFirst")}</p>
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1"><PasswordInput value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoFocus placeholder={t("msg_dlLocked")} aria-label={t("msg_dlLocked")}
              className="h-9 w-full rounded-md border border-line bg-bg px-2.5 text-[13px] text-fg focus:border-accent focus:outline-none" /></span>
            <button disabled={busy || !code} aria-label={t("msg_unlock")} title={t("msg_unlock")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-fg text-bg disabled:opacity-50"><LockOpen size={16} /></button>
          </div>
        </form>
      )}
    </div>
  );
}

function LockedBody({ body, mine, plain }: { body: string; mine: boolean; plain?: string }) {
  const { t } = useApp();
  const [shown, setShown] = useState<string | null>(plain ?? null);
  const [asking, setAsking] = useState(false);
  const [code, setCode] = useState("");
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const open = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await unlockText(body, code);
    setBusy(false);
    if (r === null) { setErr(true); return; }
    setShown(r); setAsking(false); setCode(""); setErr(false);
  };
  if (shown !== null) {
    return (
      <div>
        <p className="whitespace-pre-wrap break-words">{shown}</p>
        <button onClick={() => setShown(null)} className="mt-1 flex items-center gap-1 text-[11px] opacity-75 hover:opacity-100"><Lock size={11} />{t("msg_hide")}</button>
      </div>
    );
  }
  return (
    <div>
      <p className="flex items-center gap-2 font-medium"><Lock size={15} />{t("msg_locked")}</p>
      <p aria-hidden className={`mt-1 select-none text-sm tracking-widest ${mine ? "opacity-70" : "text-muted"}`}>••••••••••</p>
      {asking ? (
        <form onSubmit={open} className="mt-2 flex gap-2">
          <span className="min-w-0 flex-1"><PasswordInput autoFocus value={code} onChange={(e) => { setCode(e.target.value); setErr(false); }} autoComplete="off"
            placeholder={t("msg_codePh")} aria-label={t("msg_codePh")}
            className="h-9 w-full rounded-md border border-line bg-bg px-2.5 text-[13px] text-fg focus:border-accent focus:outline-none" /></span>
          <button disabled={busy || !code} className="h-9 rounded-md bg-fg px-3 text-xs font-medium text-bg disabled:opacity-50">{t("msg_unlock")}</button>
        </form>
      ) : (
        <button onClick={() => setAsking(true)} className={`mt-2 rounded-md border px-2.5 py-1 text-xs ${mine ? "border-white/40" : "border-line hover:bg-surface-2"}`}>{t("msg_unlock")}</button>
      )}
      {err && <p role="alert" className="mt-1 text-xs text-danger">{t("msg_wrongCode")}</p>}
    </div>
  );
}

export function Thread({ me, partner, initial, reactions = {}, basePath = "/messages", profileHref }: { me: string; partner: { id: string; label: string }; initial: Msg[]; reactions?: Reactions; basePath?: string; profileHref?: string | null }) {
  const { t, lang, toast } = useApp();
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [text, setText] = useState("");
  const [picking, setPicking] = useState(false);
  const sendingFile = useRef(false);
  const [staged, setStaged] = useState<PickFile | null>(null);
  const [fileCode, setFileCode] = useState("");
  const [locking, setLocking] = useState(false);
  const [code, setCode] = useState("");
  const [plains, setPlains] = useState<Record<string, string>>({});
  const [reacts, setReacts] = useState<Reactions>(reactions);
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const [editing, setEditing] = useState<Msg | null>(null);
  const [sheet, setSheet] = useState<Msg | null>(null);
  const [forwarding, setForwarding] = useState<Msg | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typing = useTyping(`typing-${[me, partner.id].sort().join("-")}`, me, "");
  const partnerTyping = typing.typers.length > 0;
  const profile = profileHref === undefined ? `/people/${partner.id}` : profileHref;
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  const locale = lang === "en" ? "en-GB" : lang === "mg" ? "fr-MG" : "fr-FR";

  const upsert = useCallback((m: Msg) => setMsgs((cur) => {
    const i = cur.findIndex((x) => x.id === m.id);
    if (i >= 0) { const n = [...cur]; n[i] = { ...n[i], ...m }; return n; }
    return [...cur, m].sort((a, b) => a.created_at.localeCompare(b.created_at));
  }), []);

  // Temps réel : les nouveaux messages et les accusés de lecture arrivent sans recharger la page.
  useEffect(() => {
    void markRead(partner.id);
    const supabase = createClient();
    const inThread = (m: Msg) =>
      (m.sender_id === partner.id && m.recipient_id === me) || (m.sender_id === me && m.recipient_id === partner.id);
    const ch = supabase.channel(`thread-${partner.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (p) => {
        const m = p.new as Msg;
        if (!inThread(m)) return;
        upsert(m);
        if (m.sender_id === partner.id) void markRead(partner.id);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, (p) => {
        const m = p.new as Msg;
        if (inThread(m)) upsert(m);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (p) => {
        const id = (p.old as { id?: string }).id;
        if (id) setMsgs((cur) => cur.filter((x) => x.id !== id));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, (p) => {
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
  }, [me, partner.id, upsert]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs.length, partnerTyping]);

  const optimistic = (over: Partial<Msg>): Msg => ({
    id: `tmp-${crypto.randomUUID()}`, sender_id: me, recipient_id: partner.id, sender_label: "", body: "",
    transfer_id: null, attach_name: null, attach_size: null, attach_category: null,
    created_at: new Date().toISOString(), read_at: null, reply_to: null, edited_at: null, deleted_at: null, forwarded: false, ...over,
  });

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const plain = text.trim();
    if (!plain) return;
    typing.notify(false);
    if (editing) {
      const target = editing;
      setText(""); setEditing(null);
      const before = target.body;
      setMsgs((c) => c.map((x) => x.id === target.id ? { ...x, body: plain, edited_at: new Date().toISOString() } : x));
      start(async () => {
        const r = await editMessage("dm", target.id, plain).catch(() => null);
        if (!r?.ok) { setMsgs((c) => c.map((x) => x.id === target.id ? { ...x, body: before, edited_at: target.edited_at } : x)); toast.error(r?.error === "missing" ? t("mo_missing") : t("actionFailed")); }
      });
      return;
    }
    if (locking && code.length < 4) { toast.error(t("msg_codeShort")); return; }
    const quoted = replyTo;
    setText(""); setReplyTo(null);
    start(async () => {
      const body = locking ? await lockText(plain, code) : plain;
      if (body.length > 2000) { setText(plain); setReplyTo(quoted); toast.error(t("msg_tooLong")); return; }
      const tmp = optimistic({ body, reply_to: quoted?.id ?? null });
      setMsgs((c) => [...c, tmp]);
      const r = await sendMessage(partner.id, body, quoted?.id).catch(() => null);
      if (r?.ok && locking) setPlains((p) => ({ ...p, [r.message.id]: plain }));
      if (r?.ok) setMsgs((c) => c.some((x) => x.id === r.message.id) ? c.filter((x) => x.id !== tmp.id) : c.map((x) => x.id === tmp.id ? { ...x, id: r.message.id } : x));
      else { setMsgs((c) => c.filter((x) => x.id !== tmp.id)); setText(plain); setReplyTo(quoted); toast.error(r?.error === "notfound" ? t("msg_notFound") : t("actionFailed")); }
    });
  };

  const sendAttachment = (f: PickFile, pw: string) => {
    if (pw && pw.length < 4) { toast.error(t("msg_codeShort")); return; }
    if (sendingFile.current) return; // évite le double envoi (double clic ou double appui)
    sendingFile.current = true;
    setStaged(null); setFileCode("");
    const tmp = optimistic({ attach_name: f.name, attach_size: f.size, transfer_id: "pending", attach_category: pw ? "pw:" : null });
    setMsgs((c) => [...c, tmp]);
    start(async () => {
      const r = await sendFile(partner.id, f.id, "", pw).catch(() => null);
      sendingFile.current = false;
      if (r?.ok) {
        setMsgs((c) => {
          const real = c.find((x) => x.id === r.message.id);
          const rest = c.filter((x) => x.id !== tmp.id);
          return real ? rest : c.map((x) => x.id === tmp.id ? { ...x, id: r.message.id, transfer_id: r.transferId, attach_category: (pw ? "pw:" : "") + r.category } : x);
        });
        toast.success(t("msg_sentFile"));
      } else {
        setMsgs((c) => c.filter((x) => x.id !== tmp.id));
        toast.error(r?.error === "toobig" ? t("msg_tooBig") : r?.error === "vault" ? t("v_locked2") : t("actionFailed"));
      }
    });
  };

  const save = (id: string) => start(async () => {
    const r = await saveTransfer(id).catch(() => null);
    if (r?.ok) toast.success(t("msg_saved")); else toast.error(t("actionFailed"));
  });
  const saveLocked = async (id: string, code: string) => {
    const r = await saveTransfer(id, code).catch(() => null);
    if (r?.ok) { toast.success(t("msg_saved")); return true; }
    toast.error(r && "error" in r && r.error === "code" ? t("msg_wrongCode") : t("actionFailed"));
    return false;
  };

  const byId = new Map(msgs.map((m) => [m.id, m]));
  const who = (m: Msg) => (m.sender_id === me ? t("mo_you") : partner.label);
  const snippet = (m: Msg) => m.deleted_at ? t("mo_deleted") : m.attach_name ? `📎 ${m.attach_name}` : isLocked(m.body) ? `🔒 ${t("msg_locked")}` : m.body.slice(0, 90);

  const react = (m: Msg, emoji: string) => {
    const cur = reacts[m.id]?.[me];
    const next = cur === emoji ? null : emoji;
    const apply = (e: string | null) => setReacts((c) => {
      const mm = { ...(c[m.id] ?? {}) };
      if (e === null) delete mm[me]; else mm[me] = e;
      return { ...c, [m.id]: mm };
    });
    apply(next);
    void reactMessage("dm", m.id, next).then((r) => { if (!r.ok) { apply(cur ?? null); toast.error(r.error === "missing" ? t("mo_missing") : t("actionFailed")); } }).catch(() => apply(cur ?? null));
  };
  const copyMsg = async (m: Msg) => {
    const txt = isLocked(m.body) ? plains[m.id] : m.body;
    if (!txt) { toast.error(t("mo_cantCopy")); return; }
    try { await navigator.clipboard.writeText(txt); toast.success(t("mo_copied")); } catch { toast.error(t("actionFailed")); }
  };
  const remove = (m: Msg) => {
    setMsgs((c) => c.map((x) => x.id === m.id ? { ...x, body: "", deleted_at: new Date().toISOString(), attach_name: null, transfer_id: null } : x));
    if (replyTo?.id === m.id) setReplyTo(null);
    void deleteMessage("dm", m.id).then((r) => { if (!r.ok) { setMsgs((c) => c.map((x) => x.id === m.id ? m : x)); toast.error(t("actionFailed")); } }).catch(() => setMsgs((c) => c.map((x) => x.id === m.id ? m : x)));
  };
  const forward = (m: Msg, target: { type: "user" | "group"; id: string }) => {
    setForwarding(null);
    start(async () => {
      const r = await forwardMessage("dm", m.id, target).catch(() => null);
      if (r?.ok) toast.success(t("mo_forwardOk")); else toast.error(r?.error === "file-group" ? t("mo_fileGroup") : t("actionFailed"));
    });
  };
  const actionsFor = (m: Msg): SheetAction[] => {
    const mine = m.sender_id === me;
    const plain = !isLocked(m.body) && !m.attach_name;
    const list: SheetAction[] = [
      { key: "reply", label: t("mo_reply"), icon: ReplyIcon, run: () => { setEditing(null); setReplyTo(m); inputRef.current?.focus(); } },
      { key: "forward", label: t("mo_forward"), icon: ForwardIcon, run: () => setForwarding(m) },
    ];
    if (m.body) list.push({ key: "copy", label: t("mo_copy"), icon: CopyIcon, run: () => void copyMsg(m) });
    if (mine && plain && m.body) list.push({ key: "edit", label: t("mo_edit"), icon: EditIcon, run: () => { setReplyTo(null); setEditing(m); setText(m.body); inputRef.current?.focus(); } });
    if (mine) list.push({ key: "delete", label: t("mo_delete"), icon: DeleteIcon, danger: true, run: () => remove(m) });
    return list;
  };

  return (
    <div className="flex h-[calc(100dvh-8.5rem)] min-h-[360px] flex-col rounded-lg border border-line bg-surface lg:h-[calc(100dvh-11rem)]">
      <div className="flex items-center gap-3 border-b border-line px-3 py-3">
        <Link href={basePath} aria-label={t("msg_back")} className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 lg:hidden"><ArrowLeft size={18} /></Link>
        {profile ? (
          <Link href={profile} className="flex min-w-0 flex-1 items-center gap-3" title={t("pf_openProfile")}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-xs font-medium uppercase">{partner.label.slice(0, 2)}</span>
            <span className="min-w-0"><span className="block truncate font-medium">{partner.label}</span>
              {partnerTyping && <span className="flex items-center gap-1.5 text-xs text-accent"><TypingDots />{t("tp_typing")}</span>}</span>
          </Link>
        ) : (
          <>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-xs font-medium uppercase">{partner.label.slice(0, 2)}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{partner.label}</span>
              {partnerTyping && <span className="flex items-center gap-1.5 text-xs text-accent"><TypingDots />{t("tp_typing")}</span>}</span>
          </>
        )}
        <span className="flex items-center gap-1 text-xs text-muted" title={t("msg_encNote")}><Lock size={12} />{t("msg_encrypted")}</span>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-3 py-4">
        {msgs.length === 0 && <p className="py-10 text-center text-muted">{t("msg_startThread")}</p>}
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
                      {m.forwarded && <p className={`mb-0.5 flex items-center gap-1 text-[11.5px] italic ${mine ? "opacity-80" : "text-muted"}`}><ForwardIcon size={12} />{t("mo_forwarded")}</p>}
                      {m.reply_to && <ReplyQuote mine={mine} label={quoted ? who(quoted) : t("mo_reply")} text={quoted ? snippet(quoted) : "…"} />}
                      {m.attach_name && (
                        <div className={`mb-1 rounded-lg border p-2.5 ${mine ? "border-white/25" : "border-line bg-bg"}`}>
                          <p className="flex items-center gap-2 break-all text-[13.5px] font-medium">{m.attach_category?.startsWith("pw:") ? <Lock size={15} className="shrink-0" /> : <FileText size={15} className="shrink-0" />}{m.attach_name}</p>
                          <p className={`mt-0.5 flex items-center gap-1 text-xs ${mine ? "opacity-80" : "text-muted"}`}>
                            <Lock size={11} />{m.attach_category?.startsWith("pw:") ? t("msg_fileLocked") : t("msg_encrypted")} · {formatSize(m.attach_size ?? 0)}
                          </p>
                          {m.transfer_id && m.transfer_id !== "pending" && m.attach_category?.startsWith("pw:") && (
                            <LockedAttach id={m.transfer_id} mine={mine} name={m.attach_name} save={saveLocked} />
                          )}
                          {m.transfer_id && m.transfer_id !== "pending" && !m.attach_category?.startsWith("pw:") && (
                            <div className="mt-2 flex gap-2">
                              <a href={`/api/transfers/${m.transfer_id}`} className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs ${mine ? "border-white/40" : "border-line hover:bg-surface-2"}`}><Download size={13} />{t("msg_download")}</a>
                              {!mine && <button onClick={() => save(m.transfer_id!)} className="flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs hover:bg-surface-2"><Save size={13} />{t("msg_save")}</button>}
                            </div>
                          )}
                        </div>
                      )}
                      {m.body && (isLocked(m.body) ? <LockedBody body={m.body} mine={mine} plain={plains[m.id]} /> : <p className="whitespace-pre-wrap break-words"><Linkify text={m.body} /></p>)}
                      <p className={`mt-0.5 flex items-center justify-end gap-1 text-[11px] ${mine ? "opacity-75" : "text-muted"}`}>
                        {m.edited_at && <span>{t("mo_edited")} ·</span>}
                        {time(m.created_at, locale)}
                        {mine && (m.read_at ? <CheckCheck size={13} aria-label={t("msg_read")} /> : <Check size={13} />)}
                      </p>
                    </>
                  )}
                </div>
                {!m.deleted_at && !tmp && <MenuButton onClick={() => setSheet(m)} />}
              </div>
              {!m.deleted_at && <ReactionChips map={reacts[m.id]} me={me} mine={mine} onToggle={(e) => react(m, e)} />}
            </div>
          );
        })}
        {partnerTyping && (
          <div className="fade-in flex justify-start" aria-live="polite">
            <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-line bg-surface-2 px-3.5 py-2.5 text-muted"><TypingDots /><span className="sr-only">{partner.label} {t("tp_typing")}</span></div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {replyTo && <ComposerBar kind="reply" label={who(replyTo)} text={snippet(replyTo)} onClose={() => setReplyTo(null)} />}
      {editing && <ComposerBar kind="edit" label="" text={snippet(editing)} onClose={() => { setEditing(null); setText(""); }} />}
      {staged && (
        <div className="fade-in space-y-2 border-t border-line bg-surface-2 px-3 py-2.5">
          <p className="flex items-center gap-2 text-[13px] font-medium"><FileText size={15} className="shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate">{staged.name}</span>
            <span className="shrink-0 text-xs font-normal text-muted">{formatSize(staged.size)}</span>
            <button type="button" onClick={() => setStaged(null)} aria-label={t("cancel")} title={t("cancel")} className="shrink-0 text-muted hover:text-fg"><X size={16} /></button></p>
          <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); sendAttachment(staged, fileCode); }}>
            <span className="min-w-0 flex-1"><PasswordInput value={fileCode} onChange={(e) => setFileCode(e.target.value)} autoComplete="off" autoFocus placeholder={t("msg_codePh")} aria-label={t("msg_codePh")}
              className="h-10 w-full rounded-md border border-line bg-bg px-3 text-[13px] focus:border-accent focus:outline-none" /></span>
            <button type="submit" disabled={!fileCode} aria-label={t("msg_lockSend")} title={t("msg_lockSend")}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent transition-transform hover:bg-accent-soft active:scale-95 disabled:opacity-50"><Lock size={17} /></button>
            <button type="button" onClick={() => sendAttachment(staged, "")} aria-label={t("msg_sendPlain")} title={t("msg_sendPlain")}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line text-muted transition-colors hover:bg-bg hover:text-fg active:scale-95"><Send size={17} /></button>
          </form>
        </div>
      )}
      {locking && (
        <div className="flex items-center gap-2 border-t border-line bg-surface-2 px-3 py-2">
          <Lock size={14} className="shrink-0 text-muted" />
          <span className="min-w-0 flex-1"><PasswordInput value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" placeholder={t("msg_codePh")} aria-label={t("msg_codePh")}
            className="h-9 w-full rounded-md border border-line bg-bg px-2.5 text-[13px] focus:border-accent focus:outline-none" /></span>
        </div>
      )}
      <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-2.5">
        <button type="button" onClick={() => setPicking(true)} aria-label={t("msg_attach")} title={t("msg_attach")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95"><Paperclip size={19} /></button>
        <button type="button" onClick={() => setLocking((v) => !v)} aria-pressed={locking} aria-label={t("msg_lock")} title={locking ? t("msg_lockHint") : t("msg_lock")}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition-colors active:scale-95 ${locking ? "bg-accent text-on-accent" : "text-muted hover:bg-surface-2 hover:text-fg"}`}><Lock size={19} /></button>
        <textarea ref={inputRef} value={text} onChange={(e) => { setText(e.target.value); typing.notify(e.target.value.trim().length > 0); }} rows={1} maxLength={locking ? MAX_LOCKED_CHARS : 2000} placeholder={t("msg_type")}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-md border border-line bg-bg px-3 py-2.5 focus:border-accent focus:outline-none" />
        <button disabled={pending && !text.trim()} aria-label={t("msg_send")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent transition-transform hover:bg-accent-soft active:scale-95 disabled:opacity-60"><Send size={18} /></button>
      </form>
      {sheet && <MessageSheet myEmoji={reacts[sheet.id]?.[me]} getActions={() => actionsFor(sheet)} onReact={(e) => react(sheet, e)} onClose={() => setSheet(null)} />}
      {forwarding && <ForwardDialog fileNote={Boolean(forwarding.attach_name)} onPick={(tg) => forward(forwarding, tg)} onClose={() => setForwarding(null)} />}
      {picking && <Picker onPick={(f) => { setPicking(false); setStaged(f); setFileCode(""); }} onClose={() => setPicking(false)} />}
    </div>
  );
}
