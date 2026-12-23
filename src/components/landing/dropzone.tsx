"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { UploadCloud, X, File as FileIcon } from "lucide-react";
import { formatSize } from "@/lib/format";
import { MAX_FILE_BYTES } from "@/lib/files";
import { useApp } from "@/components/providers";

type Item = { file: File; error?: string };

export function Dropzone() {
  const { t } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);

  function add(list: FileList | null) {
    if (!list) return;
    const next = Array.from(list).map<Item>((file) => ({
      file,
      error: file.size > MAX_FILE_BYTES ? "> 50 Mo" : undefined,
    }));
    setItems((cur) => [...cur, ...next]);
  }

  return (
    <div className="w-full">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className={`flex flex-col items-center rounded-xl border border-dashed px-6 py-12 text-center transition-colors ${
          over ? "border-accent bg-surface-2" : "border-line bg-surface"
        }`}
      >
        <UploadCloud size={32} strokeWidth={1.5} className="text-accent" />
        <p className="mt-4 font-medium">{t("dropHere")}</p>
        <p className="mt-1 text-muted">{t("dropTypes")}</p>
        <button type="button" onClick={() => input.current?.click()}
          className="mt-5 h-10 rounded-md border border-line bg-bg px-4 hover:border-accent">
          {t("browseFiles")}
        </button>
        <input ref={input} type="file" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <p className="mt-3 text-xs text-muted">{t("maxSize")}</p>
      </div>

      {items.length > 0 && (
        <div className="mt-4 rounded-lg border border-line bg-surface">
          <ul className="divide-y divide-line">
            {items.map((it, idx) => (
              <li key={idx} className="flex items-center gap-3 px-4 py-2.5">
                <FileIcon size={16} className="shrink-0 text-muted" />
                <span className="truncate">{it.file.name}</span>
                <span className="ml-auto shrink-0 text-xs text-muted">{formatSize(it.file.size)}</span>
                {it.error && <span className="shrink-0 text-xs text-danger">{it.error}</span>}
                <button aria-label={t("cancel")} onClick={() => setItems((c) => c.filter((_, i) => i !== idx))}
                  className="shrink-0 rounded p-1 text-muted hover:text-fg"><X size={15} /></button>
              </li>
            ))}
          </ul>
          <div className="flex flex-col items-start justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center">
            <p className="text-muted">{t("loginToSave")}</p>
            <div className="flex gap-2">
              <Link href="/login" className="flex h-9 items-center rounded-md border border-line px-3.5 hover:bg-surface-2">{t("signIn")}</Link>
              <Link href="/register" className="flex h-9 items-center rounded-md bg-accent px-3.5 font-medium text-on-accent hover:bg-accent-soft">{t("createAccount")}</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
