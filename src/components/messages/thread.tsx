"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Check, CheckCheck, Download, FileText, Lock, Paperclip, Save, Send, X } from "lucide-react";
import { useApp } from "@/components/providers";
import { createClient } from "@/lib/supabase/client";
import { formatSize } from "@/lib/format";
import type { Msg } from "@/lib/messages";
import { listMyFiles, markRead, saveTransfer, sendFile, sendMessage, type PickFile } from "@/app/(dashboard)/messages-actions";

const time = (iso: string, locale: string) => new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });

function Picker({ onPick, onClose }: { onPick: (f: PickFile) => void; onClose: () => void }) {
  const { t } = useApp();
  const [files, setFiles] = useState<PickFile[] | null>(null);
  useEffect(() => { listMyFiles().then(setFiles).catch(() => setFiles([])); }, []);
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4">
      <button aria-label={t("cancel")} className="fade-in absolute inset-0 bg-black/60" onClick={onClose} />
      <div role="dialog" aria-modal className="sheet-in relative flex max-h-[80vh] w-full max-w-md flex-col rounded-t-2xl border border-line bg-surface sm:rounded-lg">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-medium">{t("msg_chooseFile")}</h2>
          <button aria-label={t("cancel")} onClick={onClose} className="text-muted hover:text-fg"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto pb-[env(safe-area-inset-bottom)]">
          {files === null ? <p className="p-4 text-muted">…</p>
            : files.length === 0 ? <p className="p-4 text-muted">{t("msg_noFiles")}</p>
            : files.map((f) => (
              <button key={f.id} onClick={() => onPick(f)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2">
                <FileText size={17} className="shrink-0 text-muted" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="shrink-0 text-xs text-muted">{formatSize(f.size)}</span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}

export function Thread({ me, partner, initial }: { me: string; partner: { id: string; label: string }; initial: Msg[] }) {
  const { t, lang, toast } = useApp();
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [text, setText] = useState("");
  const [picking, setPicking] = useState(false);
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
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [me, partner.id, upsert]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs.length]);

  const optimistic = (over: Partial<Msg>): Msg => ({
    id: `tmp-${crypto.randomUUID()}`, sender_id: me, recipient_id: partner.id, sender_label: "", body: "",
    transfer_id: null, attach_name: null, attach_size: null, attach_category: null,
    created_at: new Date().toISOString(), read_at: null, ...over,
  });

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    const tmp = optimistic({ body });
    setText("");
    setMsgs((c) => [...c, tmp]);
    start(async () => {
      const r = await sendMessage(partner.id, body).catch(() => null);
      if (r?.ok) setMsgs((c) => c.some((x) => x.id === r.message.id) ? c.filter((x) => x.id !== tmp.id) : c.map((x) => x.id === tmp.id ? { ...x, id: r.message.id } : x));
      else { setMsgs((c) => c.filter((x) => x.id !== tmp.id)); setText(body); toast.error(r?.error === "notfound" ? t("msg_notFound") : t("actionFailed")); }
    });
  };

  const sendAttachment = (f: PickFile) => {
    setPicking(false);
    const tmp = optimistic({ attach_name: f.name, attach_size: f.size, transfer_id: "pending" });
    setMsgs((c) => [...c, tmp]);
    start(async () => {
      const r = await sendFile(partner.id, f.id, "").catch(() => null);
      if (r?.ok) {
        setMsgs((c) => {
          const real = c.find((x) => x.id === r.message.id);
          const rest = c.filter((x) => x.id !== tmp.id);
          return real ? rest : c.map((x) => x.id === tmp.id ? { ...x, id: r.message.id, transfer_id: r.transferId } : x);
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

  return (
    <div className="flex h-[calc(100dvh-8.5rem)] min-h-[360px] flex-col rounded-lg border border-line bg-surface lg:h-[calc(100dvh-11rem)]">
      <div className="flex items-center gap-3 border-b border-line px-3 py-3">
        <Link href="/messages" aria-label={t("msg_back")} className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 lg:hidden"><ArrowLeft size={18} /></Link>
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2 text-xs font-medium uppercase">{partner.label.slice(0, 2)}</span>
        <p className="min-w-0 flex-1 truncate font-medium">{partner.label}</p>
        <span className="flex items-center gap-1 text-xs text-muted" title={t("msg_encNote")}><Lock size={12} />{t("msg_encrypted")}</span>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-3 py-4">
        {msgs.length === 0 && <p className="py-10 text-center text-muted">{t("msg_startThread")}</p>}
        {msgs.map((m) => {
          const mine = m.sender_id === me;
          return (
            <div key={m.id} className={`fade-in flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 sm:max-w-[70%] ${mine ? "rounded-br-sm bg-accent text-on-accent" : "rounded-bl-sm border border-line bg-surface-2"}`}>
                {m.attach_name && (
                  <div className={`mb-1 rounded-lg border p-2.5 ${mine ? "border-white/25" : "border-line bg-bg"}`}>
                    <p className="flex items-center gap-2 break-all text-[13.5px] font-medium"><FileText size={15} className="shrink-0" />{m.attach_name}</p>
                    <p className={`mt-0.5 flex items-center gap-1 text-xs ${mine ? "opacity-80" : "text-muted"}`}>
                      <Lock size={11} />{t("msg_encrypted")} · {formatSize(m.attach_size ?? 0)}
                    </p>
                    {m.transfer_id && m.transfer_id !== "pending" && (
                      <div className="mt-2 flex gap-2">
                        <a href={`/api/transfers/${m.transfer_id}`} className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs ${mine ? "border-white/40" : "border-line hover:bg-surface-2"}`}><Download size={13} />{t("msg_download")}</a>
                        {!mine && <button onClick={() => save(m.transfer_id!)} className="flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs hover:bg-surface-2"><Save size={13} />{t("msg_save")}</button>}
                      </div>
                    )}
                  </div>
                )}
                {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                <p className={`mt-0.5 flex items-center justify-end gap-1 text-[11px] ${mine ? "opacity-75" : "text-muted"}`}>
                  {time(m.created_at, locale)}
                  {mine && (m.read_at ? <CheckCheck size={13} aria-label={t("msg_read")} /> : <Check size={13} />)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-2.5">
        <button type="button" onClick={() => setPicking(true)} aria-label={t("msg_attach")} title={t("msg_attach")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95"><Paperclip size={19} /></button>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} placeholder={t("msg_type")}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-md border border-line bg-bg px-3 py-2.5 focus:border-accent focus:outline-none" />
        <button disabled={pending && !text.trim()} aria-label={t("msg_send")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent transition-transform hover:bg-accent-soft active:scale-95 disabled:opacity-60"><Send size={18} /></button>
      </form>
      {picking && <Picker onPick={sendAttachment} onClose={() => setPicking(false)} />}
    </div>
  );
}
