"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bug, CheckCheck, Eye, Lightbulb, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers";
import { adminDeleteFeedback, adminUpdateFeedback } from "@/app/admin/(panel)/feedback-actions";

export type AdminFeedback = {
  id: string; user_email: string; category: string; message: string; status: string;
  seen_at: string | null; admin_reply: string | null; created_at: string; when: string; seenWhen: string | null;
};
const ICON = { idea: Lightbulb, bug: Bug, other: MessageCircle } as const;

export function AdminFeedbackCard({ f }: { f: AdminFeedback }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [reply, setReply] = useState(""); // la zone de saisie reste vide : la réponse envoyée s'affiche au-dessus
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const Icon = ICON[f.category as keyof typeof ICON] ?? MessageCircle;
  const run = (fn: () => Promise<{ ok: boolean }>, ok?: string) => start(async () => {
    const r = await fn().catch(() => null);
    if (r?.ok) { if (ok) toast.success(ok); router.refresh(); } else toast.error(t("actionFailed"));
  });
  const btn = "flex h-9 items-center gap-1.5 rounded-md border border-line px-3 text-[13px] hover:bg-surface-2 disabled:opacity-60";
  return (
    <li className={`rounded-lg border bg-surface p-4 ${f.seen_at ? "border-line" : "border-accent"}`}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Icon size={14} />
        <span>{t(f.category === "bug" ? "fb_bug" : f.category === "idea" ? "fb_idea" : "fb_other")}</span>
        <span className="truncate text-fg">· {f.user_email || "—"}</span>
        <span>· {f.when}</span>
        <span className="ml-auto">
          {f.seen_at ? <span className="flex items-center gap-1 text-accent"><CheckCheck size={15} />{t("fb_seen")} · {f.seenWhen}</span>
            : <span className="rounded-full bg-accent px-2 py-0.5 font-medium text-on-accent">{t("fb_new")}</span>}
        </span>
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words">{f.message}</p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select value={f.status} disabled={pending} aria-label={t("status")}
          onChange={(e) => run(() => adminUpdateFeedback(f.id, { status: e.target.value }))}
          className="h-9 rounded-md border border-line bg-bg px-2.5 text-[13px]">
          <option value="open">{t("fb_s_open")}</option><option value="planned">{t("fb_s_planned")}</option>
          <option value="done">{t("fb_s_done")}</option><option value="declined">{t("fb_s_declined")}</option>
        </select>
        {!f.seen_at && <button disabled={pending} className={btn} onClick={() => run(() => adminUpdateFeedback(f.id, { seen: true }))}><Eye size={14} />{t("fb_markSeen")}</button>}
        <button disabled={pending} className={`${btn} ml-auto text-danger`}
          onClick={() => run(() => adminDeleteFeedback(f.id))}><Trash2 size={14} />{t("delete")}</button>
      </div>

      {f.admin_reply && !editing && (
        <div className="mt-3 rounded-md border border-line bg-bg p-3">
          <div className="flex items-center gap-2">
            <p className="flex items-center gap-1.5 text-xs font-medium text-accent"><CheckCheck size={14} />{t("fb_yourReply")}</p>
            <button disabled={pending} onClick={() => { setReply(f.admin_reply ?? ""); setEditing(true); }}
              className="ml-auto flex h-8 items-center gap-1.5 rounded-md px-2 text-xs text-muted hover:bg-surface-2 hover:text-fg"><Pencil size={13} />{t("fb_edit")}</button>
          </div>
          <p className="mt-1 whitespace-pre-wrap break-words text-[14px]">{f.admin_reply}</p>
        </div>
      )}

      {(!f.admin_reply || editing) && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} maxLength={1000} rows={2} placeholder={t("fb_replyPh")} aria-label={t("fb_replyPh")}
            className="min-h-11 flex-1 resize-y rounded-md border border-line bg-bg px-3 py-2 text-[14px] focus:border-accent focus:outline-none" />
          <div className="flex gap-2 sm:self-start">
            {editing && <button type="button" disabled={pending} onClick={() => { setEditing(false); setReply(""); }}
              className="h-11 rounded-md border border-line px-4 hover:bg-surface-2">{t("cancel")}</button>}
            <button disabled={pending || !reply.trim() || reply.trim() === (f.admin_reply ?? "")}
              onClick={() => start(async () => {
                const r = await adminUpdateFeedback(f.id, { reply }).catch(() => null);
                if (r?.ok) { toast.success(t("fb_replied")); setReply(""); setEditing(false); router.refresh(); } else toast.error(t("actionFailed"));
              })}
              className="h-11 rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60">{t("fb_replyBtn")}</button>
          </div>
        </div>
      )}
    </li>
  );
}
