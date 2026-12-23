"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, UploadCloud, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { categoryOf, MAX_FILE_BYTES } from "@/lib/files";
import { logActivity } from "@/lib/activity";
import { useApp } from "@/components/providers";

type Status = { id: string; name: string; state: "envoi" | "ok" | "erreur"; msg?: string };

function useUpload() {
  const router = useRouter();
  const { t, toast } = useApp();
  const [items, setItems] = useState<Status[]>([]);

  async function upload(list: FileList | File[]) {
    // Copie immédiate : le champ fichier est vidé juste après la sélection.
    const files = Array.from(list);
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) { toast.error(t("errorGeneric")); return; }
    const user = data.user;
    const set = (id: string, patch: Partial<Status>) =>
      setItems((c) => c.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    let okCount = 0;

    for (const file of files) {
      const id = crypto.randomUUID();
      setItems((c) => [...c, { id, name: file.name, state: "envoi" }]);
      if (file.size === 0) { set(id, { state: "erreur", msg: "0 o" }); continue; }
      if (file.size > MAX_FILE_BYTES) { set(id, { state: "erreur", msg: "> 50 Mo" }); toast.error(`${file.name} : > 50 Mo`); continue; }

      const ext = (file.name.split(".").pop() ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 10);
      const path = `${user.id}/${id}${ext ? "." + ext : ""}`;
      const { error: upErr } = await supabase.storage.from("files").upload(path, file, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });
      if (upErr) { set(id, { state: "erreur", msg: upErr.message }); toast.error(`${file.name} : ${upErr.message}`); continue; }

      const { error: dbErr } = await supabase.from("files").insert({
        id,
        file_name: file.name.slice(0, 255),
        file_type: file.type || null,
        category: categoryOf(file.name, file.type),
        file_size: file.size,
        storage_path: path,
      });
      if (dbErr) {
        await supabase.storage.from("files").remove([path]); // pas de fichier orphelin
        set(id, { state: "erreur", msg: dbErr.message });
        toast.error(`${file.name} : ${dbErr.message}`);
        continue;
      }
      okCount++;
      set(id, { state: "ok" });
      void logActivity(supabase, user, "upload", file.name);
    }
    if (okCount > 0) toast.success(`${t("tUploaded")}${okCount > 1 ? ` (${okCount})` : ""}`);
    router.refresh();
  }
  return { items, upload, clear: (id: string) => setItems((c) => c.filter((i) => i.id !== id)) };
}

function StatusList({ items, clear }: { items: Status[]; clear: (id: string) => void }) {
  const { t } = useApp();
  if (!items.length) return null;
  return (
    <ul className="divide-y divide-line rounded-lg border border-line bg-surface text-[13px]">
      {items.map((i) => (
        <li key={i.id} className="flex items-center gap-3 px-3 py-2">
          <span className="truncate">{i.name}</span>
          <span className={`ml-auto max-w-[45%] shrink-0 truncate ${i.state === "erreur" ? "text-danger" : i.state === "ok" ? "text-accent-soft" : "text-muted"}`}>
            {i.state === "envoi" ? t("sending") : i.state === "ok" ? t("done") : i.msg}
          </span>
          {i.state !== "envoi" && (
            <button aria-label={t("cancel")} onClick={() => clear(i.id)} className="text-muted hover:text-fg"><X size={14} /></button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function UploadButton() {
  const input = useRef<HTMLInputElement>(null);
  const { t } = useApp();
  const { items, upload, clear } = useUpload();
  return (
    <div className="relative">
      <button onClick={() => input.current?.click()}
        className="flex h-9 items-center gap-2 rounded-md bg-accent px-3.5 text-[13.5px] font-medium text-on-accent hover:bg-accent-soft">
        <Upload size={16} strokeWidth={2} /><span className="hidden sm:inline">{t("import")}</span>
      </button>
      <input ref={input} type="file" multiple hidden
        onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />
      {items.length > 0 && (
        <div className="absolute right-0 top-11 z-50 w-72 shadow-lg shadow-black/30 sm:w-80">
          <StatusList items={items} clear={clear} />
        </div>
      )}
    </div>
  );
}

export function UploadNavButton() {
  const input = useRef<HTMLInputElement>(null);
  const { t } = useApp();
  const { items, upload, clear } = useUpload();
  return (
    <div className="relative flex flex-1 justify-center">
      <button onClick={() => input.current?.click()} aria-label={t("import")}
        className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg shadow-black/30 transition-transform active:scale-95">
        <Upload size={24} strokeWidth={2} />
      </button>
      <input ref={input} type="file" multiple hidden
        onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />
      {items.length > 0 && (
        <div className="fade-in absolute bottom-[4.5rem] left-1/2 z-50 w-[min(92vw,22rem)] -translate-x-1/2 shadow-lg shadow-black/30">
          <StatusList items={items} clear={clear} />
        </div>
      )}
    </div>
  );
}

export function UploadZone() {
  const input = useRef<HTMLInputElement>(null);
  const { t } = useApp();
  const [over, setOver] = useState(false);
  const { items, upload, clear } = useUpload();
  return (
    <div className="mb-6 space-y-3">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}
        className={`flex flex-col items-center rounded-lg border border-dashed px-6 py-8 text-center ${over ? "border-accent bg-surface-2" : "border-line bg-surface"}`}
      >
        <UploadCloud size={26} strokeWidth={1.5} className="text-accent" />
        <p className="mt-3">{t("uploadHere")}{" "}
          <button className="text-accent hover:text-accent-soft" onClick={() => input.current?.click()}>{t("browse")}</button>
        </p>
        <p className="mt-1 text-xs text-muted">{t("uploadHint")}</p>
        <input ref={input} type="file" multiple hidden
          onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />
      </div>
      <StatusList items={items} clear={clear} />
    </div>
  );
}
