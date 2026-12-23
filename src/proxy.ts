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

  // Mode maintenance : tout le site est fermé sauf l'administration.
  if (!isAdminArea && path !== "/maintenance" && !isAdminUser && (await maintenanceOn(url, key))) {
    return NextResponse.rewrite(new URL("/maintenance", request.url), { status: 503 });
  }

  if (path === "/admin/login" && isAdminUser) {
    const to = request.nextUrl.clone();
    to.pathname = "/admin";
    to.search = "";
    return NextResponse.redirect(to);
  }

  const isAdminPath = isAdminArea && path !== "/admin/login";
  const isPublic = PUBLIC.includes(path) || path.startsWith("/s/") || path === "/admin/login";

  if (isAdminPath && !isAdminUser) {
    const to = request.nextUrl.clone();
    to.pathname = "/admin/login";
    to.search = "";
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
