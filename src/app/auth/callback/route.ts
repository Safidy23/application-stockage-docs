import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/redirect";

// Retour des liens envoyés par e-mail (confirmation d'inscription) : ouvre la session puis
// redirige directement vers l'espace de l'utilisateur ou de l'administrateur, sans repasser par /login.
//  - `token_hash` + `type` : fonctionne même si le lien est ouvert sur un autre appareil (ex. le téléphone) ;
//  - `code` (PKCE) : fonctionne dans le navigateur où l'inscription a été faite.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next") ?? undefined);

  const supabase = await createClient();
  let ok = false;
  if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;

  if (ok) {
    const { data } = await supabase.auth.getUser();
    const isAdmin = data.user?.app_metadata?.role === "admin";
    const recovery = type === "recovery";
    const dest = recovery ? "/settings"
      : isAdmin ? (next.startsWith("/admin") ? next : "/admin")
      : next.startsWith("/admin") ? "/dashboard" : next;
    return NextResponse.redirect(`${origin}${dest}`);
  }
  // Lien expiré, déjà utilisé, ou ouvert sur un autre appareil : on invite à se connecter.
  return NextResponse.redirect(`${origin}/login?notice=confirm`);
}
