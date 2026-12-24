"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useApp } from "@/components/providers";

type Item = { id: string; name: string; url: string | null };

export function ImageGallery({ items }: { items: Item[] }) {
  const { t } = useApp();
  const [open, setOpen] = useState<Item | null>(null);
  const shown = items.filter((i) => i.url);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (shown.length === 0) return null;
  return (
    <>
      <ul className="mb-6 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {shown.map((i) => (
          <li key={i.id}>
            <button onClick={() => setOpen(i)} aria-label={i.name}
              className="block aspect-square w-full overflow-hidden rounded-md border border-line bg-surface-2 transition-transform active:scale-[0.97]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.url!} alt={i.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3">
          <button aria-label={t("cancel")} className="fade-in absolute inset-0 bg-black/85" onClick={() => setOpen(null)} />
          <button aria-label={t("cancel")} onClick={() => setOpen(null)}
            className="absolute right-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white"><X size={20} /></button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={open.url!} alt={open.name} className="page-in relative max-h-full max-w-full rounded-md object-contain" />
        </div>
      )}
    </>
  );
}
