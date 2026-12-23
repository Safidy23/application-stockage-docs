import { PageHeader } from "@/components/layout/page-header";
import { ProfileForms } from "@/components/admin/profile-forms";
import { requireAdmin } from "@/lib/admin";
import { getT } from "@/lib/i18n-server";

export const metadata = { title: "Mon profil · Administration" };

export default async function AdminProfile() {
  const { t } = await getT();
  const { user } = await requireAdmin();
  return (
    <>
      <PageHeader title={t("a_nav_profile")} description={t("a_profile_d")} />
      <ProfileForms email={user.email ?? ""} name={(user.user_metadata?.display_name as string | undefined) ?? ""} />
    </>
  );
}
