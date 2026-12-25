"use client";

import { useState, useTransition } from "react";
import { Mail } from "lucide-react";
import { useApp } from "@/components/providers";
import { subscribeNewsletter } from "@/app/newsletter-actions";

// Inscription à la newsletter, affichée dans le pied de page.
export function NewsletterForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const { t } = useApp();
  const [email, setEmail] = useState(defaultEmail);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="w-full max-w-md" onSubmit={(e) => {
      e.preventDefault();
      setMsg(null);
      start(async () => {
        const r = await subscribeNewsletter(email).catch(() => null);
        if (r?.ok) setMsg({ ok: true, text: r.status === "pending" ? t("nl_pending") : r.status === "already" ? t("nl_already") : t("nl_done") });
        else setMsg({ ok: false, text: r?.error === "bad" ? t("nl_bad") : r?.error === "unavailable" ? t("nl_unavailable") : t("actionFailed") });
      });
    }}>
      <p className="mb-2 flex items-center justify-center gap-2 text-[13px] font-medium text-fg"><Mail size={14} />{t("nl_title")}</p>
      <div className="flex gap-2">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("nl_ph")} aria-label={t("nl_ph")} autoComplete="email"
          className="h-10 min-w-0 flex-1 rounded-md border border-line bg-surface px-3 text-[13px] text-fg focus:border-accent focus:outline-none" />
        <button disabled={pending} className="h-10 shrink-0 rounded-md bg-accent px-4 text-[13px] font-medium text-on-accent transition-transform hover:bg-accent-soft active:scale-95 disabled:opacity-60">{t("nl_btn")}</button>
      </div>
      <p className="mt-1.5 text-center text-[11px]">{t("nl_hint")}</p>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-1.5 text-center text-[13px] ${msg.ok ? "text-accent" : "text-danger"}`}>{msg.text}</p>}
    </form>
  );
}
