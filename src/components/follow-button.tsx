"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useApp } from "@/components/providers";
import { toggleFollow } from "@/app/(dashboard)/social-actions";

export function FollowButton({ initialFollowing, initialCount, loggedIn }: { initialFollowing: boolean; initialCount: number; loggedIn: boolean }) {
  const { t, toast } = useApp();
  const [following, setFollowing] = useState(initialFollowing);
  const [count, setCount] = useState(initialCount);
  const [pending, start] = useTransition();

  const label = following ? t("foot_following") : t("foot_follow");
  const body = (
    <>
      <Heart size={14} className={`transition-transform ${following ? "scale-110 fill-danger text-danger" : ""}`} />
      <span>{label}</span>
      <span className="tabular-nums text-muted">· {count} {t("foot_followers")}</span>
    </>
  );
  const cls = "inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 transition-colors hover:bg-surface-2 hover:text-fg active:scale-95";

  if (!loggedIn) return <Link href="/login" title={t("foot_login")} className={cls}>{body}</Link>;
  return (
    <button disabled={pending} aria-pressed={following} title={label} className={cls}
      onClick={() => {
        const next = !following;
        setFollowing(next);
        setCount((c) => Math.max(0, c + (next ? 1 : -1)));
        start(async () => {
          const r = await toggleFollow(next).catch(() => ({ ok: false }));
          if (r.ok) { if (next) toast.success(t("foot_thanks")); }
          else { setFollowing(!next); setCount((c) => Math.max(0, c + (next ? -1 : 1))); toast.error(t("actionFailed")); }
        });
      }}>
      {body}
    </button>
  );
}
