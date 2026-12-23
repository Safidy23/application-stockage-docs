import Link from "next/link";
import { AuthCard, AuthField, submitClass } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";
import { getT } from "@/lib/i18n-server";

export const metadata = { title: "SafeBox" };

export default async function ForgotPasswordPage() {
  const { t } = await getT();
  return (
    <AuthCard title={t("forgot")} subtitle={t("email")}
      footer={<Link href="/login" className="text-accent hover:text-accent-soft">{t("loginBtn")}</Link>}>
      <AuthForm mode="forgot" next="/dashboard">
        <AuthField label={t("email")} name="email" type="email" autoComplete="email" />
        <button className={submitClass}>OK</button>
      </AuthForm>
    </AuthCard>
  );
}
