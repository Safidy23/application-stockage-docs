"use client";

import { Download, Lock } from "lucide-react";
import { PasswordInput } from "@/components/password-input";

// Formulaire de téléchargement d'un lien partagé ; demande le mot de passe si le lien est verrouillé.
export function ShareGate({ token, locked, error }: { token: string; locked: boolean; error?: string }) {
  return (
    <form method="post" action={`/s/${token}/download`} className="mt-5 space-y-3 text-left">
      {locked && (
        <>
          <p className="flex items-center gap-2 text-[13px] text-muted"><Lock size={14} />Ce fichier est verrouillé. Saisissez le mot de passe pour continuer.</p>
          <PasswordInput name="password" required autoComplete="off" autoFocus placeholder="Mot de passe du fichier" aria-label="Mot de passe du fichier"
            className="h-10 w-full rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none" />
          {error === "bad" && <p role="alert" className="text-[13px] text-danger">Mot de passe incorrect.</p>}
          {error === "wait" && <p role="alert" className="text-[13px] text-danger">Trop d&apos;essais. Réessayez dans quelques minutes.</p>}
        </>
      )}
      <button className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft">
        <Download size={16} />Télécharger
      </button>
    </form>
  );
}
