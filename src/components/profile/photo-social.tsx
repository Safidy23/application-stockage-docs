"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Share2, SmilePlus, ThumbsUp, Trash2, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ForwardDialog } from "@/components/messages/msg-ui";
import { useApp } from "@/components/providers";
import { addProfileComment, deleteProfileComment, reactProfile, shareProfile } from "@/app/(dashboard)/profile-social-actions";

const EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "😡"];
export type PhotoComment = { id: string; user_id: string; label: string; body: string; when: string };

// Publication de la photo de profil : réactions, commentaires et partage, comme sur Facebook.
export function PhotoSocial({ profileId, name, avatar, me, reactions, comments, shares }: {
  profileId: string; name: string; avatar: string | null; me: string;
  reactions: Record<string, string>; comments: PhotoComment[]; shares: number;
}) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [picker, setPicker] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [text, setText] = useState("");
  const [mine, setMine] = useState<string | null>(reactions[me] ?? null);
  const isOwner = profileId === me;

  // Compteurs recalculés avec ma réaction du moment.
  const all = { ...reactions };
  if (mine) all[me] = mine; else delete all[me];
  const counts = new Map<string, number>();
  for (const e of Object.values(all)) counts.set(e, (counts.get(e) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const total = Object.keys(all).length;

  const react = (emoji: string | null) => {
    const before = mine;
    setMine(emoji); setPicker(false);
    start(async () => {
      const r = await reactProfile(profileId, emoji).catch(() => null);
      if (!r?.ok) { setMine(before); toast.error(r?.error === "missing" ? t("pf_missing") : t("actionFailed")); } else router.refresh();
    });
  };
  const comment = (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    start(async () => {
      const r = await addProfileComment(profileId, body).catch(() => null);
      if (r?.ok) { setText(""); router.refresh(); }
      else toast.error(r?.error === "rate" ? t("fb_rate") : r?.error === "missing" ? t("pf_missing") : t("actionFailed"));
    });
  };
  const doShare = (dest: { type: "user" | "group"; id: string }) => {
    setSharing(false);
    start(async () => {
      const r = await shareProfile(profileId, dest).catch(() => null);
      if (r?.ok) { toast.success(t("pf_shared")); router.refresh(); } else toast.error(r?.error === "missing" ? t("pf_missing") : t("actionFailed"));
    });
  };
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(`${location.origin}/people/${profileId}`); toast.success(t("copied")); } catch { toast.error(t("actionFailed")); }
  };
  const btn = "flex h-11 flex-1 items-center justify-center gap-2 rounded-md text-[14px] text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-[0.98]";

  return (
    <article className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex items-center gap-3 px-4 py-3">
        <Avatar src={avatar} label={name} className="h-10 w-10 text-xs" />
        <div className="min-w-0"><p className="truncate font-medium">{name}</p><p className="text-xs text-muted">{t("pf_updated")}</p></div>
      </div>
      <button onClick={() => setZoom(true)} aria-label={t("pf_view")} className="block w-full bg-bg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {avatar && <img src={avatar} alt={name} className="mx-auto aspect-square w-full max-w-sm object-cover" />}
      </button>

      <div className="flex items-center gap-2 px-4 pt-3 text-[13px] text-muted">
        {total > 0 && <span className="flex items-center gap-1"><span className="flex">{top.map(([e]) => <span key={e} className="-mr-1 text-[15px]">{e}</span>)}</span><span className="pl-2">{total}</span></span>}
        <span className="ml-auto">{comments.length} {t("pf_comments")} · {shares} {t("pf_shares")}</span>
      </div>

      <div className="relative mt-2 flex gap-1 border-y border-line px-2 py-1">
        <button disabled={pending} onClick={() => react(mine ? null : "👍")} aria-pressed={Boolean(mine)} className={`${btn} ${mine ? "!text-accent" : ""}`}>
          {mine ? <span className="text-[18px]">{mine}</span> : <ThumbsUp size={17} />}{t("pf_like")}
        </button>
        <button onClick={() => setPicker(!picker)} aria-label={t("mo_react")} title={t("mo_react")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"><SmilePlus size={17} /></button>
        <button onClick={() => document.getElementById("pf-comment")?.focus()} className={btn}><MessageCircle size={17} />{t("pf_comment")}</button>
        <button onClick={() => setSharing(true)} className={btn}><Share2 size={17} />{t("pf_share")}</button>
        {picker && (
          <div className="fade-in absolute bottom-full left-2 z-10 mb-1 flex gap-1 rounded-full border border-line bg-surface px-2 py-1.5 shadow-lg shadow-black/30">
            {EMOJIS.map((e) => <button key={e} onClick={() => react(mine === e ? null : e)} className="flex h-10 w-10 items-center justify-center rounded-full text-[22px] transition-transform hover:scale-125 active:scale-95">{e}</button>)}
          </div>
        )}
      </div>

      <div className="space-y-3 px-4 py-3">
        {comments.length === 0 && <p className="py-2 text-center text-[13px] text-muted">{t("pf_noComments")}</p>}
        {comments.map((c) => (
          <div key={c.id} className="flex gap-2.5">
            <Avatar src={null} label={c.label} className="h-8 w-8 text-[10px]" />
            <div className="min-w-0 flex-1">
              <div className="inline-block max-w-full rounded-2xl bg-surface-2 px-3 py-2">
                <p className="text-[13px] font-medium">{c.label}</p>
                <p className="whitespace-pre-wrap break-words text-[14px]">{c.body}</p>
              </div>
              <p className="mt-0.5 flex items-center gap-3 pl-3 text-[11.5px] text-muted">{c.when}
                {(c.user_id === me || isOwner) && (
                  <button disabled={pending} onClick={() => start(async () => { const r = await deleteProfileComment(c.id).catch(() => null); if (r?.ok) router.refresh(); else toast.error(t("actionFailed")); })}
                    className="flex items-center gap-1 hover:text-danger"><Trash2 size={11} />{t("delete")}</button>
                )}
              </p>
            </div>
          </div>
        ))}
        <form onSubmit={comment} className="flex items-center gap-2 pt-1">
          <input id="pf-comment" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} autoComplete="off" placeholder={t("pf_writeComment")} aria-label={t("pf_writeComment")}
            className="h-10 min-w-0 flex-1 rounded-full border border-line bg-bg px-4 text-[14px] focus:border-accent focus:outline-none" />
          <button disabled={pending || !text.trim()} className="h-10 rounded-full bg-accent px-4 text-[13.5px] font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60">{t("pf_publish")}</button>
        </form>
      </div>

      {zoom && avatar && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 p-4" onClick={() => setZoom(false)}>
          <button aria-label={t("cancel")} className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"><X size={22} /></button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar} alt={name} className="max-h-full max-w-full rounded-lg object-contain" />
        </div>
      )}
      {sharing && (
        <ForwardDialog onPick={doShare} onClose={() => setSharing(false)}
          extra={<button onClick={() => { setSharing(false); void copyLink(); }} className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-md border border-line text-[13.5px] hover:bg-surface-2">{t("copyLink")}</button>} />
      )}
    </article>
  );
}
