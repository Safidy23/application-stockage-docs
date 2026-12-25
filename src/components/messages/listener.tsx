"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/components/providers";
import { createClient } from "@/lib/supabase/client";

// Notification en temps réel d'un nouveau message, où que l'on soit dans l'application.
export function MessageListener({ userId }: { userId: string }) {
  const { t, toast } = useApp();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase.channel(`inbox-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `recipient_id=eq.${userId}` }, (p) => {
        const m = p.new as { sender_id: string; sender_label: string; body: string; attach_name: string | null };
        if (pathname === "/messages") { router.refresh(); return; }
        toast.info(`${t("msg_newFrom")} ${m.sender_label} : ${m.attach_name ? "📎 " + m.attach_name : m.body.startsWith("enc1:") ? "🔒 " + t("msg_locked") : m.body.slice(0, 60)}`);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "friendships", filter: `addressee_id=eq.${userId}` }, () => {
        toast.info(t("fr_newReq"));
        router.refresh();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "friendships", filter: `requester_id=eq.${userId}` }, () => {
        toast.info(t("fr_accepted"));
        router.refresh();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "group_members", filter: `user_id=eq.${userId}` }, () => {
        toast.info(t("gr_addedYou"));
        router.refresh();
      })
      // Les messages de groupe ne sont reçus que par les membres (règle d'accès côté base).
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "group_messages" }, (p) => {
        const m = p.new as { sender_id: string; sender_label: string; body: string };
        if (m.sender_id === userId || pathname === "/groups") return;
        toast.info(`${m.sender_label} : ${m.body.slice(0, 60)}`);
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [userId, pathname, router, t, toast]);

  return null;
}
