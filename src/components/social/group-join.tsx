"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { useApp } from "@/components/providers";
import { joinGroup } from "@/app/(dashboard)/social-actions";

// Rejoindre un groupe en saisissant simplement sa clé d'invitation.
export function GroupJoin() {
  const { t, toast } = useApp();
  const router = useRouter();
  const [key, setKey] = useState("");
  const [pending, start] = useTransition();
  return (
    <form className="px-3 pb-3" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await joinGroup(key).catch(() => null);
        if (r?.ok) { toast.success(r.already ? t("gr_keyAlready") : t("gr_joined")); setKey(""); router.push(`/groups?g=${r.id}`); router.refresh(); }
        else toast.error(r?.error === "full" ? t("gr_keyFull") : r?.error === "missing" ? t("gr_keyMissing") : t("gr_keyBad"));
      });
    }}>
      <div className="flex gap-2">
        <input value={key} onChange={(e) => setKey(e.target.value.toUpperCase())} required maxLength={20} autoComplete="off" spellCheck={false}
          placeholder={t("gr_keyPh")} aria-label={t("gr_keyPh")}
          className="h-10 min-w-0 flex-1 rounded-md border border-line bg-bg px-3 font-mono text-[13px] tracking-wider placeholder:font-sans placeholder:tracking-normal focus:border-accent focus:outline-none" />
        <button disabled={pending || key.trim().length < 6} aria-label={t("gr_joinBtn")} title={t("gr_joinBtn")}
          className="flex h-10 shrink-0 items-center gap-2 rounded-md border border-line px-3 text-[13px] hover:bg-surface-2 disabled:opacity-50"><KeyRound size={15} />{t("gr_joinBtn")}</button>
      </div>
    </form>
  );
}
