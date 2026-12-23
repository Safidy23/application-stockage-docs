"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers";
import { Preferences } from "@/components/preferences";

export function AdminLoginForm() {
  const router = useRouter();
  const { t } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(f.get("email")).trim(), password: String(f.get("password")),
    });
    if (error || !data.user) { setError(t("a_loginBad")); setBusy(false); return; }
    if (data.user.app_metadata?.role !== "admin") {
      await supabase.auth.signOut();
      setError(t("a_loginDenied"));
      setBusy(false);
      return;
    }
    router.replace("/admin");
    router.refresh();
  }

  const input = "h-10 w-full rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none";
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="absolute right-4 top-4"><Preferences /></div>
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center justify-center gap-2.5">
          <ShieldCheck size={24} className="text-accent" strokeWidth={1.75} />
          <span className="text-lg font-semibold tracking-tight">SafeBox · {t("a_title")}</span>
        </div>
        <form onSubmit={onSubmit} className="space-y-4 rounded-lg border border-line bg-surface p-6">
          <h1 className="text-lg font-semibold">{t("a_loginTitle")}</h1>
          <fieldset disabled={busy} className="space-y-4">
            <label className="block"><span className="mb-1.5 block text-[13px] text-muted">{t("a_loginId")}</span>
              <input name="email" type="email" autoComplete="username" required className={input} /></label>
            <label className="block"><span className="mb-1.5 block text-[13px] text-muted">{t("password")}</span>
              <input name="password" type="password" autoComplete="current-password" required className={input} /></label>
            {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
            <button className="h-10 w-full rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft">{t("loginBtn")}</button>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
