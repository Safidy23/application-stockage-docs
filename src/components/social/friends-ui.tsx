"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, MessageSquare, UserMinus, UserPlus, X } from "lucide-react";
import { useApp } from "@/components/providers";
import { Avatar } from "@/components/avatar";
import type { Person } from "@/lib/people";
import { removeFriendship, requestFriend, requestFriendById, respondFriend } from "@/app/(dashboard)/social-actions";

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

export type DirectoryPerson = Person & { rel: "none" | "friend" | "outgoing" | "incoming"; friendshipId?: string };

// Toutes les personnes inscrites, visibles sans recherche, avec un simple filtre facultatif.
export function Directory({ people }: { people: DirectoryPerson[] }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const [sent, setSent] = useState<Set<string>>(new Set());
  const shown = people.filter((p) => !q.trim() || (p.label + " " + p.email).toLowerCase().includes(q.trim().toLowerCase()));

  const add = (id: string) => start(async () => {
    const r = await requestFriendById(id).catch(() => null);
    if (r?.ok) { setSent((s) => new Set(s).add(id)); toast.success(r.accepted ? t("fr_accepted") : t("fr_sent")); router.refresh(); }
    else toast.error(r?.error === "already" ? t("fr_already") : r?.error === "pending" ? t("fr_pending") : t("actionFailed"));
  });
  const accept = (fid: string) => start(async () => {
    const r = await respondFriend(fid, true).catch(() => null);
    if (r?.ok) { toast.success(t("fr_accepted")); router.refresh(); } else toast.error(t("actionFailed"));
  });

  return (
    <div>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("fr_filter")} aria-label={t("fr_filter")}
        className="mb-3 h-10 w-full rounded-md border border-line bg-surface px-3 focus:border-accent focus:outline-none" />
      {shown.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line py-10 text-center text-muted">{t("fr_noPeople")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {shown.map((p) => {
            const rel = sent.has(p.id) && p.rel === "none" ? "outgoing" : p.rel;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Avatar src={p.avatar} label={p.label} className="h-10 w-10 text-xs" />
                <div className="min-w-0 flex-1">
                  <Link href={`/people/${p.id}`} className="block truncate font-medium hover:underline">{p.label}</Link>
                  <p className="truncate text-[13px] text-muted">{p.email}</p>
                </div>
                {rel === "friend" && (
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">{t("fr_isFriend")}</span>
                    <Link href={`/messages?with=${p.id}`} className={iconBtn}><MessageSquare size={15} /><span className="hidden sm:inline">{t("fr_message")}</span></Link>
                  </div>
                )}
                {rel === "outgoing" && <span className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">{t("fr_sent")}</span>}
                {rel === "incoming" && p.friendshipId && (
                  <button disabled={pending} onClick={() => accept(p.friendshipId!)} className={`${iconBtn} border-accent text-accent`}><Check size={15} />{t("fr_accept")}</button>
                )}
                {rel === "none" && (
                  <button disabled={pending} onClick={() => add(p.id)}
                    className="flex h-9 items-center gap-1.5 rounded-md bg-accent px-3 text-[13px] font-medium text-on-accent transition-transform hover:bg-accent-soft active:scale-95 disabled:opacity-60"><UserPlus size={15} />{t("fr_addShort")}</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
