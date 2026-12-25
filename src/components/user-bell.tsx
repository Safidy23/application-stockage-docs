"use client";

import { NotificationCenter } from "@/components/notification-center";
import { useApp } from "@/components/providers";
import type { NotifItem } from "@/lib/notifications";

export function UserBell() {
  const { t } = useApp();
  const types = [
    { id: "messages", label: t("nav_messages") }, { id: "friends", label: t("nav_friends") },
    { id: "groups", label: t("nav_groups") }, { id: "profile", label: t("nt_profile") }, { id: "feedback", label: t("nt_feedback") },
  ];
  const describe = (i: NotifItem) => {
    switch (i.code) {
      case "msg": return { title: `${i.who ?? "?"} · ${Number(i.target) > 1 ? `${i.target} ${t("nt_newMsgs")}` : t("nt_newMsg")}`, sub: i.text ?? undefined };
      case "friend": return { title: `${i.who ?? "?"} ${t("nt_friendReq")}` };
      case "p_react": return { title: `${i.who ?? "?"} ${t("nt_pReact")} ${i.text ?? ""}` };
      case "p_comment": return { title: `${i.who ?? "?"} ${t("nt_pComment")}`, sub: i.text ?? undefined };
      case "group": return { title: t("nt_groupAdded"), sub: i.target ?? undefined };
      case "fb_reply": return { title: t("nt_fbReply"), sub: i.target ?? undefined };
      default: return { title: t("nt_fbSeen"), sub: i.target ?? undefined };
    }
  };
  return <NotificationCenter endpoint="/api/notifications" types={types} describe={describe} interval={30_000} />;
}
