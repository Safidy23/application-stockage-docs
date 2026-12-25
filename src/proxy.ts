import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = ["/", "/login", "/register", "/forgot-password", "/maintenance", "/auth/callback"];

// État de maintenance mis en cache quelques secondes pour ne pas ralentir chaque requête.
let cache = { at: 0, on: false };
async function maintenanceOn(url: string, key: string) {
  if (Date.now() - cache.at < 5000) return cache.on;
  let on = false;
  try {
    const res = await fetch(`${url}/rest/v1/site_settings?key=eq.maintenance&select=value`, {
      headers: { apikey: key }, cache: "no-store", signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const rows = (await res.json()) as { value?: { enabled?: boolean } }[];
      on = Boolean(rows[0]?.value?.enabled);
    }
  } catch {
    on = false;
  }
  cache = { at: Date.now(), on };
  return on;
}

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isAdminUser = data.user?.app_metadata?.role === "admin";
  const isAdminArea = path.startsWith("/admin");

  // Si Supabase renvoie le code de confirmation sur la racine (URL de redirection non listée),
  // on le fait traiter par la route de confirmation.
  if ((path === "/" || path === "/login") && request.nextUrl.searchParams.has("code")) {
    const to = request.nextUrl.clone();
    to.pathname = "/auth/callback";
    return NextResponse.redirect(to);
  }

  // Mode maintenance : tout le site est fermé sauf la connexion (pour que l'administrateur
  // puisse se connecter) et l'espace administrateur.
  const maintenanceExempt = isAdminArea || ["/maintenance", "/login", "/auth/callback"].includes(path);
  if (!maintenanceExempt && !isAdminUser && (await maintenanceOn(url, key))) {
    return NextResponse.rewrite(new URL("/maintenance", request.url), { status: 503 });
  }

  // Une seule page de connexion pour tous : l'ancienne adresse renvoie vers /login.
  if (path === "/admin/login") {
    const to = request.nextUrl.clone();
    to.pathname = isAdminUser ? "/admin" : "/login";
    to.search = isAdminUser ? "" : "?next=%2Fadmin";
    return NextResponse.redirect(to);
  }

  const isPublic = PUBLIC.includes(path) || path.startsWith("/s/") || path.startsWith("/newsletter/")
    || path.startsWith("/icons/") || path === "/manifest.webmanifest" || path === "/sw.js" || path === "/offline";

  // Espace administrateur : réservé au rôle admin. Visiteur -> /login, utilisateur ordinaire -> /dashboard.
  if (isAdminArea && !isAdminUser) {
    const to = request.nextUrl.clone();
    to.pathname = data.user ? "/dashboard" : "/login";
    to.search = data.user ? "" : `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(to);
  }
  if (!data.user && !isPublic) {
    const to = request.nextUrl.clone();
    to.pathname = "/login";
    to.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(to);
  }
  if (data.user && (path === "/login" || path === "/register")) {
    const to = request.nextUrl.clone();
    to.pathname = isAdminUser ? "/admin" : "/dashboard";
    to.search = "";
    return NextResponse.redirect(to);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
