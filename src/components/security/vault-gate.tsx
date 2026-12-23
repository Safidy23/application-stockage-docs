"use client";

import { useEffect, useRef, useState } from "react";
import { Lock, LockOpen } from "lucide-react";
import { DemoNotice, PageHeader } from "@/components/layout/page-header";

const IDLE_MS = 5 * 60 * 1000;

// Maquette de l'interface : la vérification réelle (côté serveur, avec limitation
// des tentatives) sera implémentée en Phase 5. Aucun code n'est validé ici.
export function VaultGate() {
  const [unlocked, setUnlocked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!unlocked) return;
    const reset = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setUnlocked(false), IDLE_MS);
    };
    reset();
    const evts = ["mousemove", "keydown", "click"] as const;
    evts.forEach((e) => window.addEventListener(e, reset));
    return () => {
      if (timer.current) clearTimeout(timer.current);
      evts.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [unlocked]);

  if (!unlocked) {
    return (
      <div className="mx-auto mt-12 max-w-sm rounded-lg border border-line bg-surface p-6">
        <Lock size={22} className="text-accent" strokeWidth={1.75} />
        <h1 className="mt-4 text-lg font-semibold">Coffre-fort verrouillé</h1>
        <p className="mt-1 text-muted">Saisissez votre code pour accéder aux éléments sensibles.</p>
        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setUnlocked(true);
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-[13px] text-muted">Code secret</span>
            <input
              type="password"
              autoComplete="off"
              className="h-10 w-full rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none"
            />
          </label>
          <button className="h-10 w-full rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft">
            Déverrouiller
          </button>
        </form>
        <p className="mt-4 text-xs text-muted">Démonstration : le contrôle d&apos;accès réel n&apos;est pas encore actif.</p>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <PageHeader title="Coffre-fort" description="Verrouillage automatique après 5 minutes d&apos;inactivité." />
        <button
          onClick={() => setUnlocked(false)}
          className="flex h-9 items-center gap-2 rounded-md border border-line px-3 text-[13.5px] hover:bg-surface"
        >
          <LockOpen size={15} /> Verrouiller
        </button>
      </div>
      <DemoNotice />
      <p className="rounded-lg border border-dashed border-line py-16 text-center text-muted">Le coffre-fort n&apos;est pas encore actif.</p>
    </>
  );
}
