"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { useApp } from "@/components/providers";
import { adminSendNewsletter } from "@/app/newsletter-actions";

export function SendForm({ disabled, count }: { disabled: boolean; count: number }) {
  const { t, toast } = useApp();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [pending, start] = useTransition();
  const field = "w-full rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none";
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault();
      if (!confirm(`${t("nl_confirmSend")} (${count})`)) return;
      start(async () => {
        const r = await adminSendNewsletter(subject, body, link).catch(() => null);
        if (r?.ok) { toast.success(`${t("nl_sent")} : ${r.sent}/${r.total}`); setSubject(""); setBody(""); setLink(""); }
        else toast.error(r?.error === "unavailable" ? t("nl_mailOff") : r?.error === "link" ? t("nl_badLink") : r?.error === "missing" ? t("nl_missing") : t("actionFailed"));
      });
    }}>
      <input value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={150} placeholder={t("nl_subject")} aria-label={t("nl_subject")} className={`${field} h-10`} />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} required maxLength={5000} rows={7} placeholder={t("nl_body")} aria-label={t("nl_body")} className={`${field} py-2.5`} />
      <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder={t("nl_link")} aria-label={t("nl_link")} className={`${field} h-10`} />
      <button disabled={disabled || pending || count === 0}
        className="flex h-10 items-center gap-2 rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60"><Send size={15} />{t("nl_send")}</button>
    </form>
  );
}
