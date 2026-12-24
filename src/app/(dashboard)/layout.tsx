import { DevFooter } from "@/components/dev-footer";
import { AppShell } from "@/components/layout/app-shell";
import { avatarUrl } from "@/lib/avatar";
import { requireUser } from "@/lib/queries";
import { supabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigured) {
    return (
      <main className="mx-auto max-w-xl px-6 py-20">
        <h1 className="text-xl font-semibold">Configuration requise</h1>
        <p className="mt-2 text-muted">
          Renseignez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY (voir .env.example), puis relancez l&apos;application.
        </p>
      </main>
    );
  }
  const { user, supabase } = await requireUser();
  return <AppShell email={user.email ?? "??"} avatar={await avatarUrl(supabase, user)} userId={user.id}>
      {children}
      <DevFooter className="mt-12 border-t border-line pt-6" />
    </AppShell>;
}
