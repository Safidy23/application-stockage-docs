"use client";

import { NotificationCenter } from "@/components/notification-center";
import { useApp } from "@/components/providers";
import { labelKey } from "@/lib/activity-labels";
import type { NotifItem } from "@/lib/notifications";

export function AdminBell() {
  const { t } = useApp();
  const types = [
    { id: "files", label: t("nt_files") }, { id: "share", label: t("nt_share") }, { id: "account", label: t("nt_account") },
    { id: "vault", label: t("nt_vault") }, { id: "exchange", label: t("nt_exchange") }, { id: "feedback", label: t("nt_feedback") }, { id: "other", label: t("nt_other") },
  ];
  const describe = (i: NotifItem) => ({ title: `${i.who ?? "?"} · ${labelKey[i.code] ? t(labelKey[i.code]) : i.code}`, sub: i.target ?? undefined });
  return <NotificationCenter endpoint="/api/admin/notifications" types={types} describe={describe} extraLabel={t("an_unreadMsgs")} toastNew />;
}
