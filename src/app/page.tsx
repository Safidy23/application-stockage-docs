import Link from "next/link";
import { DevFooter } from "@/components/dev-footer";
import { ShieldCheck, Lock, FolderTree, Smartphone } from "lucide-react";
import { Dropzone } from "@/components/landing/dropzone";
import { InstallApp } from "@/components/pwa";
import { Preferences } from "@/components/preferences";
import { getT } from "@/lib/i18n-server";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";

export default async function Home() {
  const { t } = await getT();
  let space: { href: string; label: string } | null = null;
  if (supabaseConfigured) {
    const { data } = await (await createClient()).auth.getUser();
    if (data.user) {
      space = data.user.app_metadata?.role === "admin"
        ? { href: "/admin", label: t("a_title") }
        : { href: "/dashboard", label: t("nav_dashboard") };
    }
  }
  const features = [
    { icon: Lock, title: t("f1t"), text: t("f1d") },
    { icon: FolderTree, title: t("f2t"), text: t("f2d") },
    { icon: Smartphone, title: t("f3t"), text: t("f3d") },
  ];
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <ShieldCheck size={22} className="text-accent" strokeWidth={1.75} />
          <span className="text-[17px] font-semibold tracking-tight">SafeBox</span>
        </Link>
        <nav className="flex items-center gap-2">
          <InstallApp icon />
          <Preferences />
          {space ? (
            <Link href={space.href} className="rounded-md bg-accent px-3.5 py-2 font-medium text-on-accent hover:bg-accent-soft">{space.label}</Link>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-md px-3 py-2 text-muted hover:text-fg sm:block">{t("signIn")}</Link>
              <Link href="/register" className="rounded-md bg-accent px-3.5 py-2 font-medium text-on-accent hover:bg-accent-soft">{t("createAccount")}</Link>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6">
        <section className="mx-auto max-w-2xl py-14 text-center sm:py-20">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("heroTitle")}</h1>
          <p className="mt-4 text-base text-muted">{t("heroText")}</p>
        </section>

        <section className="mx-auto max-w-2xl" aria-label={t("dropHere")}>
          <Dropzone />
        </section>

        <section className="grid gap-4 py-20 sm:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-lg border border-line bg-surface p-5">
              <Icon size={20} strokeWidth={1.6} className="text-accent" />
              <h2 className="mt-3 font-medium">{title}</h2>
              <p className="mt-1.5 text-muted">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <DevFooter className="border-t border-line py-6" />
    </div>
  );
}
