"use client";

import { useState, useTransition } from "react";
import { useApp } from "@/components/providers";
import { adminSetMaintenance } from "@/app/admin/(panel)/actions";

export function MaintenanceForm({ enabled: initial, message: initialMsg }: { enabled: boolean; message: string }) {
  const { t, toast } = useApp();
  const [enabled, setEnabled] = useState(initial);
  const [message, setMessage] = useState(initialMsg);
  const [pending, start] = useTransition();

  return (
    <form className="mt-5 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          try { await adminSetMaintenance(enabled, message); toast.success(enabled ? t("a_maintOn") : t("a_maintOff")); }
          catch { toast.error(t("actionFailed")); }
        });
      }}>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
        <span>{t("a_maintEnabled")}</span>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[13px] text-muted">{t("a_maintMsg")}</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={500}
          placeholder={t("maintDefault")}
          className="w-full rounded-md border border-line bg-bg px-3 py-2 focus:border-accent focus:outline-none" />
      </label>
      <button disabled={pending}
        className="h-9 rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60">{t("save")}</button>
    </form>
  );
}
