import { PageHeader } from "@/components/layout/page-header";
import { UserButtons } from "@/components/admin/admin-buttons";
import { loadAdminData, requireAdmin } from "@/lib/admin";
import { formatDate, formatSize } from "@/lib/format";
import { getT } from "@/lib/i18n-server";

export const metadata = { title: "Utilisateurs · Administration" };

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { t, lang } = await getT();
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const { user } = await requireAdmin();
  const { users: all } = await loadAdminData();
  const users = q ? all.filter((u) => u.email.toLowerCase().includes(q)) : all;

  return (
    <>
      <PageHeader title={t("a_nav_users")} description={`${all.length} ${t("a_users_d")}`} />
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder={t("a_searchUsers")} aria-label={t("a_searchUsers")}
          className="h-9 w-full max-w-md rounded-md border border-line bg-surface px-3 focus:border-accent focus:outline-none" />
        <button className="h-9 rounded-md border border-line px-3.5 hover:bg-surface-2">{t("search")}</button>
      </form>
      {users.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line py-16 text-center text-muted">{t("none")}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">{t("email")}</th>
                <th className="px-4 py-3 font-medium">{t("a_joined")}</th>
                <th className="px-4 py-3 font-medium">{t("a_lastLogin")}</th>
                <th className="px-4 py-3 font-medium">{t("a_files")}</th>
                <th className="px-4 py-3 font-medium">{t("status")}</th>
                <th className="px-4 py-3 font-medium"><span className="sr-only">{t("actions")}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">{u.email}</td>
                  <td className="px-4 py-3 text-muted">{formatDate(u.created_at, lang)}</td>
                  <td className="px-4 py-3 text-muted">{u.last_sign_in_at ? formatDate(u.last_sign_in_at, lang) : "—"}</td>
                  <td className="px-4 py-3 text-muted">{u.files} · {formatSize(u.bytes)}</td>
                  <td className="px-4 py-3 text-muted">{u.banned ? t("suspended") : t("active")}</td>
                  <td className="px-4 py-3"><UserButtons id={u.id} banned={u.banned} isAdmin={u.isAdmin} self={u.id === user.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
