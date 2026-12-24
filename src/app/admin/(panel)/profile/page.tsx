import { PageHeader } from "@/components/layout/page-header";
import { adminLogProfile } from "@/app/admin/(panel)/actions";
import { ProfileForms } from "@/components/admin/profile-forms";
import { avatarUrl } from "@/lib/avatar";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n-server";

export const metadata = { title: "Mon profil · Administration" };

export default async function AdminProfile() {
  const { t, lang } = await getT();
  const { user } = await requireAdmin();
  const avatar = await avatarUrl(await createClient(), user);
  return (
    <>
      <PageHeader title={t("a_nav_profile")} description={t("a_profile_d")} />
      <ProfileForms email={user.email ?? ""} name={(user.user_metadata?.display_name as string | undefined) ?? ""} onSaved={adminLogProfile} userId={user.id} avatar={avatar} wide role={t("a_roleAdmin")} since={user.created_at ? formatDate(user.created_at, lang) : undefined} />
    </>
  );
}
