"use client";

import { useTransition } from "react";
import { useApp } from "@/components/providers";
import {
  adminDeleteFile, adminDeleteUser, adminFileUrl, adminRevokeShare, adminSetSuspended,
} from "@/app/admin/(panel)/actions";

const btn = "rounded-md border border-line px-2.5 py-1 text-[13px] hover:bg-surface-2 disabled:opacity-60";

function useRun() {
  const { toast, t } = useApp();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<unknown>, ok?: string) =>
    start(async () => {
      try { await fn(); if (ok) toast.success(ok); } catch { toast.error(t("actionFailed")); }
    });
  return { pending, run, t };
}

export function FileButtons({ id }: { id: string }) {
  const { pending, run, t } = useRun();
  return (
    <div className="flex gap-2">
      <button className={btn} disabled={pending}
        onClick={() => run(async () => { window.open(await adminFileUrl(id), "_blank", "noopener"); })}>{t("download")}</button>
      <button className={`${btn} text-danger`} disabled={pending}
        onClick={() => { if (confirm(t("a_confirmDelFile"))) run(() => adminDeleteFile(id), t("a_fileDeleted")); }}>{t("delete")}</button>
    </div>
  );
}

export function UserButtons({ id, banned, isAdmin, self }: { id: string; banned: boolean; isAdmin: boolean; self: boolean }) {
  const { pending, run, t } = useRun();
  if (isAdmin || self) return <span className="text-xs text-muted">{t("a_role")}</span>;
  return (
    <div className="flex gap-2">
      <button className={btn} disabled={pending}
        onClick={() => run(() => adminSetSuspended(id, !banned), banned ? t("a_userReactivated") : t("a_userSuspended"))}>
        {banned ? t("a_reactivate") : t("a_suspend")}
      </button>
      <button className={`${btn} text-danger`} disabled={pending}
        onClick={() => { if (confirm(t("a_confirmDelUser"))) run(() => adminDeleteUser(id), t("a_userDeleted")); }}>
        {t("delete")}
      </button>
    </div>
  );
}

export function RevokeShareButton({ id }: { id: string }) {
  const { pending, run, t } = useRun();
  return <button className={btn} disabled={pending} onClick={() => run(() => adminRevokeShare(id), t("tRevoked"))}>{t("revoke")}</button>;
}
