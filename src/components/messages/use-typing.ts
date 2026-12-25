"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

// Indicateur « est en train d'écrire » : simple signal temps réel (Supabase Broadcast), rien n'est enregistré.
export function useTyping(channelName: string, me: string, label: string) {
  const [typers, setTypers] = useState<Record<string, { label: string; until: number }>>({});
  const chRef = useRef<RealtimeChannel | null>(null);
  const last = useRef(0);

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase.channel(channelName, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const p = payload as { user: string; label: string; on: boolean };
        if (!p || p.user === me) return;
        setTypers((c) => {
          const n = { ...c };
          if (p.on) n[p.user] = { label: p.label, until: Date.now() + 4500 }; else delete n[p.user];
          return n;
        });
      })
      .subscribe();
    chRef.current = ch;
    // Le signal s'éteint tout seul si l'autre arrête d'écrire sans rien envoyer.
    const iv = setInterval(() => setTypers((c) => {
      const now = Date.now();
      const keep = Object.entries(c).filter(([, v]) => v.until > now);
      return keep.length === Object.keys(c).length ? c : Object.fromEntries(keep);
    }), 1000);
    return () => { clearInterval(iv); chRef.current = null; void supabase.removeChannel(ch); };
  }, [channelName, me]);

  const notify = useCallback((on: boolean) => {
    const now = Date.now();
    if (on && now - last.current < 2500) return; // au plus un signal toutes les 2,5 s
    last.current = on ? now : 0;
    void chRef.current?.send({ type: "broadcast", event: "typing", payload: { user: me, label, on } });
  }, [me, label]);

  return { typers: Object.values(typers).map((v) => v.label), notify };
}
