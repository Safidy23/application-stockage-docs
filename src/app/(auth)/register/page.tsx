import Link from "next/link";
import { AuthCard, AuthField, submitClass } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";
import { getT } from "@/lib/i18n-server";
import { safeNext, withNext } from "@/lib/redirect";

export const metadata = { title: "SafeBox" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { t } = await getT();
  const next = safeNext((await searchParams).next);
  return (
    <AuthCard title={t("registerTitle")} subtitle={t("registerSub")}
      footer={<>{t("haveAccount")} <Link href={withNext("/login", next)} className="text-accent hover:text-accent-soft">{t("loginBtn")}</Link></>}>
      <AuthForm mode="register" next={next}>
        <AuthField label={t("fullName")} name="name" autoComplete="name" />
        <AuthField label={t("email")} name="email" type="email" autoComplete="email" />
        <AuthField label={t("password")} name="password" type="password" autoComplete="new-password" />
        <button className={submitClass}>{t("registerBtn")}</button>
      </AuthForm>
    </AuthCard>
  );
}
