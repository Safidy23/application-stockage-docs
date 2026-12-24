import Link from "next/link";
import { AuthCard, AuthField, submitClass } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";
import { getT } from "@/lib/i18n-server";
import { safeNext, withNext } from "@/lib/redirect";

export const metadata = { title: "SafeBox" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; notice?: string }> }) {
  const { t } = await getT();
  const sp = await searchParams;
  const next = safeNext(sp.next);
  return (
    <AuthCard title={t("loginTitle")} subtitle={t("loginSub")}
      footer={<>{t("noAccount")} <Link href={withNext("/register", next)} className="text-accent hover:text-accent-soft">{t("createAccount")}</Link></>}>
      {sp.notice === "confirm" && <p role="status" className="mb-4 rounded-md border border-line bg-surface-2 px-3 py-2 text-[13px] text-muted">{t("notice_confirm")}</p>}
      <AuthForm mode="login" next={next}>
        <AuthField label={t("email")} name="email" type="email" autoComplete="email" />
        <AuthField label={t("password")} name="password" type="password" autoComplete="current-password" />
        <Link href="/forgot-password" className="block text-[13px] text-muted hover:text-fg">{t("forgot")}</Link>
        <button className={submitClass}>{t("loginBtn")}</button>
      </AuthForm>
    </AuthCard>
  );
}
