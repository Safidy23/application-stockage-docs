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
        toast.info(`${t("msg_newFrom")} ${m.sender_label} : ${m.attach_name ? "📎 " + m.attach_name : m.body.slice(0, 60)}`);
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [userId, pathname, router, t, toast]);

  return null;
}
