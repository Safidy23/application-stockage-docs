"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { logActivity } from "@/lib/activity";
import { useApp } from "@/components/providers";

type Mode = "login" | "register" | "forgot";

function message(err: string) {
  if (/invalid login/i.test(err)) return "Adresse e-mail ou mot de passe incorrect.";
  if (/already registered/i.test(err)) return "Un compte existe déjà avec cette adresse.";
  if (/at least/i.test(err)) return "Le mot de passe est trop court (8 caractères minimum).";
  if (/confirm/i.test(err)) return "Confirmez d'abord votre adresse e-mail.";
  if (/banned/i.test(err)) return "Ce compte est suspendu.";
  return "Une erreur est survenue. Réessayez.";
}

// Destination après connexion selon le rôle : administrateur -> /admin, utilisateur -> /dashboard
// (ou la page demandée si elle lui est accessible).
function destination(isAdmin: boolean, next: string) {
  if (isAdmin) return next.startsWith("/admin") ? next : "/admin";
  return next.startsWith("/admin") ? "/dashboard" : next;
}

export function AuthForm({ mode, next, children }: { mode: Mode; next: string; children: React.ReactNode }) {
  const { toast } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState<{ email: string; password: string } | null>(null);

  // Inscription en attente de confirmation : dès que l'adresse est confirmée (même depuis un autre
  // appareil, par exemple le téléphone), cette page ouvre la session et va au tableau de bord.
  useEffect(() => {
    if (!waiting) return;
    const supabase = createClient();
    const started = Date.now();
    let stopped = false;
    const id = setInterval(async () => {
      if (Date.now() - started > 20 * 60 * 1000) return clearInterval(id);
      const { data, error } = await supabase.auth.signInWithPassword(waiting);
      if (stopped || error || !data.user) return;
      stopped = true;
      clearInterval(id);
      await logActivity(supabase, data.user, "register");
      window.location.assign(next.startsWith("/admin") ? "/dashboard" : next);
    }, 8000);
    return () => { stopped = true; clearInterval(id); };
  }, [waiting, next]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    const supabase = createClient();

    if (mode === "login") {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { setError(message(error.message)); toast.error(message(error.message)); }
      else {
        await logActivity(supabase, data.user, "login");
        // Navigation complète (et non router.replace) : évite le cache de redirection du routeur.
        window.location.assign(destination(data.user.app_metadata?.role === "admin", next));
        return;
      }
    } else if (mode === "register") {
      if (password.length < 8) { setError("Le mot de passe doit contenir au moins 8 caractères."); setBusy(false); return; }
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: {
          data: { display_name: String(f.get("name") ?? "").trim() },
          emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (error) { setError(message(error.message)); toast.error(message(error.message)); }
      else if (data.session && data.user) {
        await logActivity(supabase, data.user, "register");
        window.location.assign(next);
        return;
      } else {
        const m = "Compte créé. Ouvrez le lien reçu par e-mail : vous serez connecté automatiquement.";
        setInfo(m);
        toast.success(m);
        setWaiting({ email, password });
      }
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/login` });
      if (error) setError(message(error.message));
      else { const m = "Si un compte existe pour cette adresse, un lien vient d'être envoyé."; setInfo(m); toast.success(m); }
    }
    setBusy(false);
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <fieldset disabled={busy} className="space-y-4">{children}</fieldset>
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
      {info && <p role="status" className="text-[13px] text-accent-soft">{info}</p>}
    </form>
  );
}
