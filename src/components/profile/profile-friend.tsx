"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, UserPlus } from "lucide-react";
import { useApp } from "@/components/providers";
import { requestFriendById, respondFriend } from "@/app/(dashboard)/social-actions";

// Bouton d'amitié du profil : ajouter, demande envoyée, accepter, ou déjà ami.
export function ProfileFriend({ id, rel, friendshipId }: { id: string; rel: "none" | "friend" | "outgoing" | "incoming"; friendshipId?: string }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [pending, start] = useTransition();
  const base = "flex h-10 items-center justify-center gap-2 rounded-md border border-line hover:bg-surface-2 disabled:opacity-60";
  if (rel === "friend") return <span className={`${base} text-muted`}><Check size={16} />{t("fr_isFriend")}</span>;
  if (rel === "outgoing") return <span className={`${base} text-muted`}>{t("fr_sent")}</span>;
  return (
    <button disabled={pending} className={base} onClick={() => start(async () => {
      const r = rel === "incoming" && friendshipId ? await respondFriend(friendshipId, true).catch(() => null) : await requestFriendById(id).catch(() => null);
      if (r?.ok) { toast.success(rel === "incoming" ? t("fr_accepted") : t("fr_sent")); router.refresh(); } else toast.error(t("actionFailed"));
    })}><UserPlus size={16} />{rel === "incoming" ? t("fr_accept") : t("fr_addShort")}</button>
  );
}
