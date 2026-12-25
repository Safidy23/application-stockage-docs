"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bug, Lightbulb, MessageCircle, Send } from "lucide-react";
import { useApp } from "@/components/providers";
import { submitFeedback } from "@/app/(dashboard)/feedback-actions";

const CATS = [
  { id: "idea", icon: Lightbulb, key: "fb_idea" },
  { id: "bug", icon: Bug, key: "fb_bug" },
  { id: "other", icon: MessageCircle, key: "fb_other" },
] as const;

export function FeedbackForm() {
  const { t, toast } = useApp();
  const router = useRouter();
  const [cat, setCat] = useState<string>("idea");
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  return (
    <form className="space-y-3 rounded-lg border border-line bg-surface p-4 sm:p-5" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await submitFeedback(cat, text).catch(() => null);
        if (r?.ok) { toast.success(t("fb_thanks")); setText(""); router.refresh(); }
        else toast.error(r?.error === "short" ? t("fb_short") : r?.error === "rate" ? t("fb_rate") : r?.error === "missing" ? t("fb_missing") : t("actionFailed"));
      });
    }}>
      <div role="radiogroup" aria-label={t("fb_type")} className="flex flex-wrap gap-2">
        {CATS.map((c) => (
          <button type="button" key={c.id} role="radio" aria-checked={cat === c.id} onClick={() => setCat(c.id)}
            className={`flex h-10 items-center gap-2 rounded-md border px-3 text-[13.5px] transition-colors ${cat === c.id ? "border-accent bg-surface-2 text-fg" : "border-line text-muted hover:bg-surface-2"}`}>
            <c.icon size={15} />{t(c.key)}
          </button>
        ))}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} required minLength={3} maxLength={1500} rows={5}
        placeholder={t("fb_ph")} aria-label={t("fb_ph")}
        className="w-full resize-y rounded-md border border-line bg-bg px-3 py-2.5 focus:border-accent focus:outline-none" />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted">{text.length}/1500</span>
        <button disabled={pending || text.trim().length < 3}
          className="flex h-10 items-center gap-2 rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60"><Send size={15} />{t("fb_send")}</button>
      </div>
    </form>
  );
}
