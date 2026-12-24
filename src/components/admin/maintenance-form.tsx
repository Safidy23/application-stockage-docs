"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Hammer, Wrench, WifiOff } from "lucide-react";
import { useApp } from "@/components/providers";
import { adminSetMaintenance } from "@/app/admin/(panel)/actions";
import type { SiteStatus } from "@/lib/admin";
import type { Key } from "@/lib/i18n";

const OPTIONS: { v: SiteStatus; title: Key; desc: Key; Icon: typeof Wrench; tone: string }[] = [
  { v: "maintenance", title: "st_maintenance", desc: "st_maintenance_d", Icon: Wrench, tone: "text-fg" },
  { v: "progress", title: "st_progress", desc: "st_progress_d", Icon: Hammer, tone: "text-fg" },
  { v: "unavailable", title: "st_unavailable", desc: "st_unavailable_d", Icon: WifiOff, tone: "text-danger" },
];

export function MaintenanceForm({ status: initial, message: initialMsg }: { status: SiteStatus; message: string }) {
  const { t, toast } = useApp();
  const [status, setStatus] = useState<SiteStatus>(initial);
  const [message, setMessage] = useState(initialMsg);
  const [pending, start] = useTransition();

  return (
    <form className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          try { await adminSetMaintenance(status, message); toast.success(t("a_maintSaved")); }
          catch { toast.error(t("actionFailed")); }
        });
      }}>
      <fieldset>
        <legend className="mb-2 text-[13px] text-muted">{t("a_siteStatus")}</legend>
        <div className="grid gap-3 md:grid-cols-3">
          {OPTIONS.map(({ v, title, desc, Icon, tone }) => {
            const on = status === v;
            return (
              <label key={v}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${on ? "border-accent bg-surface-2" : "border-line hover:bg-surface-2"}`}>
                <input type="checkbox" checked={on} onChange={(e) => setStatus(e.target.checked ? v : "online")}
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]" />
                <span className="flex flex-col gap-1">
                  <span className="flex items-center gap-2 font-medium"><Icon size={17} className={on ? tone : "text-muted"} strokeWidth={1.6} />{t(title)}</span>
                  <span className="text-[13px] text-muted">{t(desc)}</span>
                </span>
              </label>
            );
          })}
        </div>
        {status === "online" && (
          <p className="mt-3 flex items-center gap-2 text-[13px] text-muted"><CheckCircle2 size={15} className="text-accent" />{t("st_online")} — {t("st_online_d")}</p>
        )}
      </fieldset>
      <label className="block">
        <span className="mb-1.5 block text-[13px] text-muted">{t("a_maintMsg")}</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={500}
          placeholder={t("maintDefault")}
          className="w-full rounded-md border border-line bg-bg px-3 py-2 focus:border-accent focus:outline-none" />
      </label>
      <p className="text-[13px] text-muted">{t("a_adminsKeep")}</p>
      <button disabled={pending}
        className="h-10 rounded-md bg-accent px-5 font-medium text-on-accent transition-transform hover:bg-accent-soft active:scale-[0.98] disabled:opacity-60">{t("save")}</button>
    </form>
  );
}
