"use client";

import { useState, useTransition } from "react";
import {
  FileText, FileSpreadsheet, Presentation, Image as ImageIcon, Video, Music, Archive, File as FileIcon,
  MoreHorizontal, Star, Inbox, Download, Eye, Share2, Trash2, RotateCcw, Pencil, X, Copy, Lock, LockOpen, type LucideIcon,
} from "lucide-react";
import { type Category, type DbFile } from "@/lib/files";
import { formatDate, formatSize } from "@/lib/format";
import type { Key } from "@/lib/i18n";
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

function ShareDialog({ file, onClose }: { file: DbFile; onClose: () => void }) {
  const { t, toast } = useApp();
  const [days, setDays] = useState(7);
  const [link, setLink] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button aria-label={t("cancel")} className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div role="dialog" aria-modal className="relative w-full max-w-md rounded-lg border border-line bg-surface p-5">
        <button aria-label={t("cancel")} onClick={onClose} className="absolute right-3 top-3 text-muted hover:text-fg"><X size={18} /></button>
        <h2 className="pr-6 font-medium">{t("shareTitle")} « {file.file_name} »</h2>
        <p className="mt-1 text-muted">{t("shareInfo")}</p>
        {!link ? (
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-[13px] text-muted">{t("validity")}</span>
              <select value={days} onChange={(e) => setDays(Number(e.target.value))}
                className="h-10 w-full rounded-md border border-line bg-bg px-3">
                <option value={1}>{t("h24")}</option><option value={7}>{t("d7")}</option><option value={30}>{t("d30")}</option>
              </select>
            </label>
            <button disabled={pending}
              onClick={() => start(async () => {
                try { setLink(await createShare(file.id, days)); toast.success(t("tShareCreated")); }
                catch { toast.error(t("actionFailed")); }
              })}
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
