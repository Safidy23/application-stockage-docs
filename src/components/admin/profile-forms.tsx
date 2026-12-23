"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers";
import { adminLogProfile } from "@/app/admin/(panel)/actions";

const input = "h-10 w-full rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none disabled:opacity-60";
const primary = "h-9 rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60";

export function ProfileForms({ email, name }: { email: string; name: string }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const display_name = String(new FormData(e.currentTarget).get("name") ?? "").trim().slice(0, 80);
    const { error } = await createClient().auth.updateUser({ data: { display_name } });
    if (error) toast.error(t("errorGeneric"));
    else { toast.success(t("a_profileSaved")); await adminLogProfile(); router.refresh(); }
    setBusy(false);
  }

  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const current = String(f.get("current")), next = String(f.get("next")), confirm = String(f.get("confirm"));
    if (next.length < 8) return toast.error(t("a_pwdShort"));
    if (next !== confirm) return toast.error(t("a_pwdMismatch"));
    setBusy(true);
    const supabase = createClient();
    const check = await supabase.auth.signInWithPassword({ email, password: current });
    if (check.error) { toast.error(t("a_pwdWrong")); setBusy(false); return; }
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) toast.error(t("errorGeneric"));
    else { toast.success(t("a_pwdChanged")); form.reset(); await adminLogProfile(); }
    setBusy(false);
  }

  return (
    <div className="max-w-xl space-y-6">
      <form onSubmit={saveProfile} className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <label className="block">
          <span className="mb-1.5 block text-[13px] text-muted">{t("email")}</span>
          <input value={email} readOnly disabled className={input} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] text-muted">{t("a_displayName")}</span>
          <input name="name" defaultValue={name} maxLength={80} className={input} />
        </label>
        <button disabled={busy} className={primary}>{t("save")}</button>
      </form>

      <form onSubmit={changePassword} className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <h3 className="font-medium">{t("a_changePwd")}</h3>
        <label className="block"><span className="mb-1.5 block text-[13px] text-muted">{t("a_currentPwd")}</span>
          <input name="current" type="password" autoComplete="current-password" required className={input} /></label>
        <label className="block"><span className="mb-1.5 block text-[13px] text-muted">{t("a_newPwd")}</span>
          <input name="next" type="password" autoComplete="new-password" required minLength={8} className={input} /></label>
        <label className="block"><span className="mb-1.5 block text-[13px] text-muted">{t("a_confirmPwd")}</span>
          <input name="confirm" type="password" autoComplete="new-password" required className={input} /></label>
        <button disabled={busy} className={primary}>{t("save")}</button>
      </form>
    </div>
  );
}
