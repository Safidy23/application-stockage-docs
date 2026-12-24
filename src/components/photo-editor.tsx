"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { useApp } from "@/components/providers";
import { createClient } from "@/lib/supabase/client";

// Recadre au centre et réduit à 256 px : l'image reste légère (quelques ko).
function toSquareJpeg(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      c.getContext("2d")!.drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 256, 256);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image")); };
    img.src = url;
  });
}

export function PhotoEditor({ userId, label, src, onSaved }: { userId: string; label: string; src: string | null; onSaved: () => Promise<void> }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(src);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) return toast.error(t("a_photoBad"));
    setBusy(true);
    try {
      const blob = await toSquareJpeg(file);
      const supabase = createClient();
      const up = await supabase.storage.from("files").upload(`${userId}/avatar.jpg`, blob, { upsert: true, contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const { error } = await supabase.auth.updateUser({ data: { avatar_v: Date.now() } });
      if (error) throw error;
      setPreview(URL.createObjectURL(blob));
      toast.success(t("a_photoSaved"));
      await onSaved();
      router.refresh();
    } catch { toast.error(t("a_photoBad")); }
    setBusy(false);
  }

  async function remove() {
    setBusy(true);
    try {
      const supabase = createClient();
      await supabase.storage.from("files").remove([`${userId}/avatar.jpg`]);
      const { error } = await supabase.auth.updateUser({ data: { avatar_v: null } });
      if (error) throw error;
      setPreview(null);
      toast.success(t("a_photoRemoved"));
      await onSaved();
      router.refresh();
    } catch { toast.error(t("actionFailed")); }
    setBusy(false);
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <Avatar src={preview} label={label} className="h-24 w-24 text-3xl" />
      <input ref={input} type="file" accept="image/*" onChange={pick} className="sr-only" aria-label={t("a_photo")} />
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => input.current?.click()}
          className="flex h-9 items-center gap-2 rounded-md border border-line px-3 text-[13px] transition-colors hover:bg-surface-2 disabled:opacity-60">
          <Camera size={15} />{preview ? t("a_photoChange") : t("a_photoAdd")}
        </button>
        {preview && (
          <button type="button" disabled={busy} onClick={remove} aria-label={t("a_photoRemove")} title={t("a_photoRemove")}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-line text-danger transition-colors hover:bg-surface-2 disabled:opacity-60"><Trash2 size={15} /></button>
        )}
      </div>
    </div>
  );
}
