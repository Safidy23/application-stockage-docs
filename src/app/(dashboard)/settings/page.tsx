import { logUserProfile } from "@/app/(dashboard)/actions";
import { ProfileForms } from "@/components/admin/profile-forms";
import { PageHeader } from "@/components/layout/page-header";
import { QUOTA_BYTES } from "@/lib/files";
import { formatDate, formatSize } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import { avatarUrl } from "@/lib/avatar";
import { loadFiles, requireUser } from "@/lib/queries";

export const metadata = { title: "SafeBox" };

export default async function SettingsPage() {
  const { t, lang } = await getT();
  const { user, supabase } = await requireUser();
  const avatar = await avatarUrl(supabase, user);
  const used = (await loadFiles()).filter((f) => !f.deleted_at).reduce((s, f) => s + f.file_size, 0);
  const pct = Math.min(100, (used / QUOTA_BYTES) * 100);
  return (
    <>
      <PageHeader title={t("nav_settings")} description={t("p_settings_d")} />
      <div className="mb-6 w-full rounded-lg border border-line bg-surface p-5 sm:p-6">
        <div className="flex items-baseline justify-between">
          <p className="text-muted">{t("usedSpace")}</p>
          <p className="tabular-nums text-muted">{formatSize(used)} / {formatSize(QUOTA_BYTES)}</p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-line" role="progressbar"
          aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={t("usedSpace")}>
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ProfileForms email={user.email ?? ""} name={(user.user_metadata?.display_name as string | undefined) ?? ""} onSaved={logUserProfile} userId={user.id} avatar={avatar} wide role={t("a_roleUser")} since={user.created_at ? formatDate(user.created_at, lang) : undefined} />
    </>
  );
}
