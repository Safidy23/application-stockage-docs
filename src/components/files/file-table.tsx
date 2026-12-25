"use client";

import { useState, useTransition } from "react";
import {
  FileText, FileSpreadsheet, Presentation, Image as ImageIcon, Video, Music, Archive, File as FileIcon,
  MoreHorizontal, Star, Inbox, Download, Eye, Share2, Trash2, RotateCcw, Pencil, X, Copy, Lock, LockOpen, type LucideIcon,
} from "lucide-react";
import { type Category, type DbFile } from "@/lib/files";
import { formatDate, formatSize } from "@/lib/format";
import type { Key } from "@/lib/i18n";
import { PasswordInput } from "@/components/password-input";
import { useApp } from "@/components/providers";
import {
  createShare, deleteForever, getFileUrl, renameFile, restoreFile, setFavorite, trashFile,
} from "@/app/(dashboard)/actions";
import { setFileInVault } from "@/app/(dashboard)/vault-actions";

const icons: Record<Category, LucideIcon> = {
  pdf: FileText, word: FileText, excel: FileSpreadsheet, powerpoint: Presentation,
  image: ImageIcon, video: Video, audio: Music, archive: Archive, other: FileIcon,
};
const previewable: Category[] = ["pdf", "image", "audio", "video"];

const UNITS = { m: 1, h: 60, d: 1440 } as const;

function ShareDialog({ file, onClose }: { file: DbFile; onClose: () => void }) {
  const { t, toast } = useApp();
  const [preset, setPreset] = useState("10080"); // minutes, ou "custom"
  const [amount, setAmount] = useState("3");
  const [unit, setUnit] = useState<keyof typeof UNITS>("d");
  const [lock, setLock] = useState(false);
  const [pw, setPw] = useState("");
  const [maxDl, setMaxDl] = useState("");
  const [maxViews, setMaxViews] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const field = "h-10 w-full rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none";

  const minutes = preset === "custom" ? Math.floor(Number(amount) * UNITS[unit]) : Number(preset);
  const create = () => {
    if (!Number.isFinite(minutes) || minutes < 5 || minutes > 525_600) { toast.error(t("sh_badDuration")); return; }
    if (lock && pw.length < 4) { toast.error(t("msg_codeShort")); return; }
    start(async () => {
      const r = await createShare(file.id, {
        minutes, password: lock ? pw : "", maxDownloads: maxDl ? Number(maxDl) : null, maxViews: maxViews ? Number(maxViews) : null,
      }).catch(() => null);
      if (r?.ok) { setLink(r.link); toast.success(t("tShareCreated")); }
      else toast.error(r?.error === "missing" ? t("sh_missing") : r?.error === "limit" ? t("sh_badLimit") : r?.error === "duration" ? t("sh_badDuration") : t("actionFailed"));
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button aria-label={t("cancel")} className="fade-in absolute inset-0 bg-black/60" onClick={onClose} />
      <div role="dialog" aria-modal className="sheet-in relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-line bg-surface p-5 sm:rounded-lg">
        <button aria-label={t("cancel")} onClick={onClose} className="absolute right-3 top-3 text-muted hover:text-fg"><X size={18} /></button>
        <h2 className="pr-6 font-medium">{t("shareTitle")} « {file.file_name} »</h2>
        <p className="mt-1 text-muted">{t("shareInfo")}</p>
        {!link ? (
          <div className="mt-4 space-y-4">
            <div>
              <span className="mb-1.5 block text-[13px] text-muted">{t("validity")}</span>
              <select value={preset} onChange={(e) => setPreset(e.target.value)} className={field}>
                <option value="60">{t("sh_1h")}</option><option value="1440">{t("h24")}</option><option value="10080">{t("d7")}</option>
                <option value="43200">{t("d30")}</option><option value="custom">{t("sh_custom")}</option>
              </select>
              {preset === "custom" && (
                <div className="mt-2 flex gap-2">
                  <input type="number" inputMode="numeric" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} aria-label={t("sh_custom")} className={field} />
                  <select value={unit} onChange={(e) => setUnit(e.target.value as keyof typeof UNITS)} className={`${field} w-36`}>
                    <option value="m">{t("sh_min")}</option><option value="h">{t("sh_hours")}</option><option value="d">{t("sh_days")}</option>
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-[13px] text-muted">{t("sh_maxDl")}</span>
                <input type="number" inputMode="numeric" min={1} max={1000} value={maxDl} onChange={(e) => setMaxDl(e.target.value)} placeholder={t("sh_unlimited")} className={field} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[13px] text-muted">{t("sh_maxViews")}</span>
                <input type="number" inputMode="numeric" min={1} max={1000} value={maxViews} onChange={(e) => setMaxViews(e.target.value)} placeholder={t("sh_unlimited")} className={field} />
              </label>
            </div>

            <div>
              <label className="flex cursor-pointer items-center gap-2.5">
                <input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
                <Lock size={15} className="text-muted" /><span>{t("sh_lock")}</span>
              </label>
              {lock && (
                <div className="fade-in mt-2">
                  <PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" placeholder={t("msg_codePh")} aria-label={t("msg_codePh")} className={field} />
                  <p className="mt-1.5 text-xs text-muted">{t("sh_lockHint")}</p>
                </div>
              )}
            </div>

            <button disabled={pending} onClick={create}
              className="h-10 w-full rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60">
              {t("createLink")}
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            <input readOnly value={link} onFocus={(e) => e.currentTarget.select()}
              className="h-10 w-full rounded-md border border-line bg-bg px-3 text-[13px]" />
            <button onClick={async () => { await navigator.clipboard.writeText(link); toast.success(t("copied")); }}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-md border border-line hover:bg-surface-2">
              <Copy size={15} />{t("copyLink")}
            </button>
            {lock && <p className="flex items-start gap-2 text-xs text-muted"><Lock size={13} className="mt-0.5 shrink-0" />{t("sh_lockSent")}</p>}
            <p className="text-xs text-muted">{t("linkOnce")}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Menu({ file, trash, vault, isFav, onFav, onHide }: {
  file: DbFile; trash: boolean; vault: boolean; isFav: boolean;
  onFav: (id: string, v: boolean) => void; onHide: (id: string, h: boolean) => void;
}) {
  const { t, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [share, setShare] = useState(false);
  const [, start] = useTransition();

  const view = (download: boolean) => start(async () => {
    try { window.open(await getFileUrl(file.id, download), "_blank", "noopener"); }
    catch { toast.error(t("actionFailed")); }
  });
  const item = "flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] transition-colors hover:bg-surface-2 active:bg-surface-2 sm:gap-2.5 sm:px-3 sm:py-2 sm:text-[13.5px]";
  // Mise à jour optimiste : la ligne disparaît tout de suite et revient si le serveur refuse.
  const hideRun = (fn: () => Promise<unknown>, ok: Key) => {
    setOpen(false);
    onHide(file.id, true);
    start(async () => {
      try {
        const r = (await fn()) as { ok?: boolean; error?: string } | undefined;
        if (r && r.ok === false) {
          onHide(file.id, false);
          toast.error(r.error === "no-vault" ? t("v_needPin") : r.error === "locked" ? t("v_locked2") : t("actionFailed"));
          return;
        }
        toast.success(t(ok));
      } catch { onHide(file.id, false); toast.error(t("actionFailed")); }
    });
  };
  const run = (fn: () => Promise<unknown>, ok: Key) => {
    setOpen(false);
    start(async () => { try { await fn(); toast.success(t(ok)); } catch { toast.error(t("actionFailed")); } });
  };
  const toggleFav = () => {
    setOpen(false);
    const next = !isFav;
    onFav(file.id, next);
    start(async () => {
      try { await setFavorite(file.id, next); toast.success(t("tFav")); }
      catch { onFav(file.id, !next); toast.error(t("actionFailed")); }
    });
  };

  return (
    <div className="relative">
      <button aria-label={`${t("actions")} : ${file.file_name}`} aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex h-10 w-10 items-center justify-center rounded-md text-muted hover:bg-line hover:text-fg sm:h-8 sm:w-8"><MoreHorizontal size={18} /></button>
      {open && (
        <>
          <button aria-label={t("closeMenu")} className="fade-in fixed inset-0 z-[60] bg-black/50 sm:bg-transparent" onClick={() => setOpen(false)} />
          <div className="sheet-in fixed inset-x-0 bottom-0 z-[70] overflow-hidden rounded-t-2xl border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:mt-1 sm:w-56 sm:animate-none sm:rounded-md sm:border sm:pb-0 sm:shadow-lg sm:shadow-black/30">
            <p className="truncate border-b border-line px-4 py-3 text-[13px] text-muted sm:hidden">{file.file_name}</p>
            {trash ? (
              <>
                <button className={item} onClick={() => hideRun(() => restoreFile(file.id), "tRestore")}><RotateCcw size={15} />{t("mRestore")}</button>
                <button className={`${item} text-danger`}
                  onClick={() => { if (confirm(t("confirmForever"))) hideRun(() => deleteForever(file.id), "tDeleted"); }}>
                  <Trash2 size={15} />{t("mDeleteForever")}</button>
              </>
            ) : (
              <>
                {previewable.includes(file.category) && (
                  <button className={item} onClick={() => { setOpen(false); view(false); }}><Eye size={15} />{t("mOpen")}</button>
                )}
                <button className={item} onClick={() => { setOpen(false); view(true); }}><Download size={15} />{t("mDownload")}</button>
                {!vault && <button className={item} onClick={() => { setOpen(false); setShare(true); }}><Share2 size={15} />{t("mShare")}</button>}
                {!vault && <button className={item} onClick={toggleFav}>
                  <Star size={15} className={isFav ? "fill-accent text-accent" : ""} />{isFav ? t("mUnfav") : t("mFav")}</button>}
                <button className={item} onClick={() => { const n = prompt(t("newName"), file.file_name); if (n) run(() => renameFile(file.id, n), "tRenamed"); }}>
                  <Pencil size={15} />{t("mRename")}</button>
                {vault ? (
                  <button className={item} onClick={() => hideRun(() => setFileInVault(file.id, false), "v_removed")}><LockOpen size={15} />{t("v_fromVault")}</button>
                ) : (
                  <button className={item} onClick={() => hideRun(() => setFileInVault(file.id, true), "v_moved")}><Lock size={15} />{t("v_toVault")}</button>
                )}
                <button className={`${item} text-danger`} onClick={() => hideRun(() => trashFile(file.id), "tTrash")}><Trash2 size={15} />{t("mTrash")}</button>
              </>
            )}
          </div>
        </>
      )}
      {share && <ShareDialog file={file} onClose={() => setShare(false)} />}
    </div>
  );
}

export function FileTable({ files, trash = false, vault = false, emptyText }: { files: DbFile[]; trash?: boolean; vault?: boolean; emptyText?: string }) {
  const { t, lang } = useApp();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [favs, setFavs] = useState<Record<string, boolean>>({});
  const onHide = (id: string, h: boolean) => setHidden((s) => { const n = new Set(s); if (h) n.add(id); else n.delete(id); return n; });
  const onFav = (id: string, v: boolean) => setFavs((m) => ({ ...m, [id]: v }));
  const rows = files.filter((f) => !hidden.has(f.id));
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line py-16 text-center">
        <Inbox size={28} className="text-muted" strokeWidth={1.5} />
        <p className="text-muted">{emptyText ?? t("emptyDefault")}</p>
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-line bg-surface">
      <table className="w-full text-left text-[13.5px]">
        <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
          <tr>
            <th className="px-4 py-3 font-medium">{t("name")}</th>
            <th className="hidden px-4 py-3 font-medium sm:table-cell">{t("type")}</th>
            <th className="hidden px-4 py-3 font-medium md:table-cell">{t("size")}</th>
            <th className="hidden px-4 py-3 font-medium md:table-cell">{t("added")}</th>
            <th className="w-10 px-2 py-3"><span className="sr-only">{t("actions")}</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((f) => {
            const Icon = icons[f.category] ?? FileIcon;
            const isFav = favs[f.id] ?? f.is_favorite;
            return (
              <tr key={f.id} className="fade-in transition-colors hover:bg-surface-2">
                <td className="max-w-0 px-3 py-3 sm:px-4">
                  <div className="flex items-center gap-3">
                    <Icon size={18} strokeWidth={1.6} className="shrink-0 text-muted" />
                    <div className="min-w-0">
                      <span className="block truncate">{f.file_name}</span>
                      <span className="block truncate text-xs text-muted sm:hidden">{t(`cat_${f.category}` as Key)} · {formatSize(f.file_size)} · {formatDate(f.created_at, lang)}</span>
                    </div>
                    {isFav && !vault && <Star size={13} className="shrink-0 fill-accent text-accent" />}
                  </div>
                </td>
                <td className="hidden px-4 py-3 text-muted sm:table-cell">{t(`cat_${f.category}` as Key)}</td>
                <td className="hidden px-4 py-3 text-muted md:table-cell">{formatSize(f.file_size)}</td>
                <td className="hidden px-4 py-3 text-muted md:table-cell">{formatDate(f.created_at, lang)}</td>
                <td className="px-1 py-2 sm:px-2 sm:py-3"><Menu file={f} trash={trash} vault={vault} isFav={isFav} onFav={onFav} onHide={onHide} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
