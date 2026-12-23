import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/redirect";

// Retour des liens envoyés par e-mail (confirmation d'inscription) : échange le code
// contre une session puis redirige vers l'espace de l'utilisateur ou de l'administrateur.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next") ?? undefined);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data } = await supabase.auth.getUser();
      const isAdmin = data.user?.app_metadata?.role === "admin";
      const dest = isAdmin ? (next.startsWith("/admin") ? next : "/admin") : next.startsWith("/admin") ? "/dashboard" : next;
      return NextResponse.redirect(`${origin}${dest}`);
    }
  }
  return NextResponse.redirect(`${origin}/login`);
}
