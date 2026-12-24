"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, MessageSquare, UserMinus, UserPlus, X } from "lucide-react";
import { useApp } from "@/components/providers";
import { removeFriendship, requestFriend, respondFriend } from "@/app/(dashboard)/social-actions";

export function AddFriend() {
  const { t, toast } = useApp();
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="rounded-lg border border-line bg-surface p-4" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const email = String(new FormData(form).get("email"));
      setErr(null);
      start(async () => {
        const r = await requestFriend(email).catch(() => null);
        if (r?.ok) { form.reset(); toast.success(r.accepted ? t("fr_accepted") : t("fr_sent")); router.refresh(); return; }
        const e2 = r?.error;
        setErr(e2 === "self" ? t("msg_self") : e2 === "already" ? t("fr_already") : e2 === "pending" ? t("fr_pending")
          : e2 === "missing" ? t("fr_missing") : e2 === "notfound" ? t("msg_notFound") : t("actionFailed"));
      });
    }}>
      <h2 className="mb-3 font-medium">{t("fr_add")}</h2>
      <div className="flex gap-2">
        <input name="email" type="email" required placeholder={t("fr_emailPh")} autoComplete="off"
          className="h-11 min-w-0 flex-1 rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none" />
        <button disabled={pending} className="flex h-11 shrink-0 items-center gap-2 rounded-md bg-accent px-4 font-medium text-on-accent transition-transform hover:bg-accent-soft active:scale-[0.98] disabled:opacity-60">
          <UserPlus size={16} /><span className="hidden sm:inline">{t("fr_send")}</span>
        </button>
      </div>
      {err && <p role="alert" className="mt-2 text-[13px] text-danger">{err}</p>}
    </form>
  );
}

const iconBtn = "flex h-9 items-center justify-center gap-1.5 rounded-md border border-line px-3 text-[13px] transition-colors hover:bg-surface-2 active:scale-95 disabled:opacity-60";

export function RequestButtons({ id }: { id: string }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (accept: boolean) => start(async () => {
    const r = await respondFriend(id, accept).catch(() => null);
    if (r?.ok) { if (accept) toast.success(t("fr_accepted")); router.refresh(); } else toast.error(t("actionFailed"));
  });
  return (
    <div className="flex gap-2">
      <button disabled={pending} onClick={() => go(true)} className={`${iconBtn} border-accent text-accent`}><Check size={15} />{t("fr_accept")}</button>
      <button disabled={pending} onClick={() => go(false)} className={iconBtn}><X size={15} />{t("fr_decline")}</button>
    </div>
  );
}

export function FriendActions({ friendshipId, otherId, cancel = false }: { friendshipId: string; otherId?: string; cancel?: boolean }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      {otherId && <Link href={`/messages?with=${otherId}`} className={iconBtn}><MessageSquare size={15} /><span className="hidden sm:inline">{t("fr_message")}</span></Link>}
      <button disabled={pending} aria-label={cancel ? t("fr_cancel") : t("fr_remove")} title={cancel ? t("fr_cancel") : t("fr_remove")}
        onClick={() => {
          if (!cancel && !confirm(t("fr_confirmRemove"))) return;
          start(async () => {
            const r = await removeFriendship(friendshipId).catch(() => null);
            if (r?.ok) { toast.success(t("fr_removed")); router.refresh(); } else toast.error(t("actionFailed"));
          });
        }} className={`${iconBtn} text-danger`}>
        <UserMinus size={15} />{cancel && <span>{t("fr_cancel")}</span>}
      </button>
    </div>
  );
}
