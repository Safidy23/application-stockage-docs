import { PageHeader } from "@/components/layout/page-header";
import { FileButtons } from "@/components/admin/admin-buttons";
import { loadAdminData } from "@/lib/admin";
import { formatDate, formatSize } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import type { Key } from "@/lib/i18n";

export const metadata = { title: "Fichiers · Administration" };

const CATS = ["pdf", "word", "excel", "powerpoint", "image", "video", "audio", "archive", "other"];

export default async function AdminFiles({ searchParams }: { searchParams: Promise<{ q?: string; type?: string }> }) {
  const { t, lang } = await getT();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const type = CATS.includes(sp.type ?? "") ? sp.type! : "";
  const { files: all, emailOf } = await loadAdminData();
  const files = all.filter((f) =>
    (!type || f.category === type) &&
    (!q || f.file_name.toLowerCase().includes(q) || (emailOf.get(f.user_id) ?? "").toLowerCase().includes(q)));

  return (
    <>
      <PageHeader title={t("a_nav_files")} description={`${all.length} ${t("a_files_d")}`} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder={t("a_searchFiles")} aria-label={t("a_searchFiles")}
          className="h-9 w-full max-w-sm rounded-md border border-line bg-surface px-3 focus:border-accent focus:outline-none" />
        <select name="type" defaultValue={type} aria-label={t("type")}
          className="h-9 rounded-md border border-line bg-surface px-2">
          <option value="">{t("all")}</option>
          {CATS.map((c) => <option key={c} value={c}>{t(`cat_${c}` as Key)}</option>)}
        </select>
        <button className="h-9 rounded-md border border-line px-3.5 hover:bg-surface-2">{t("a_filter")}</button>
      </form>
      {files.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line py-16 text-center text-muted">{t("none")}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">{t("name")}</th>
                <th className="px-4 py-3 font-medium">{t("owner")}</th>
                <th className="px-4 py-3 font-medium">{t("type")}</th>
                <th className="px-4 py-3 font-medium">{t("size")}</th>
                <th className="px-4 py-3 font-medium">{t("added")}</th>
                <th className="px-4 py-3 font-medium"><span className="sr-only">{t("actions")}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {files.map((f) => (
                <tr key={f.id}>
                  <td className="max-w-[260px] truncate px-4 py-3">
                    {f.file_name}{f.deleted_at && <span className="ml-2 text-xs text-muted">{t("trashTag")}</span>}
                  </td>
                  <td className="px-4 py-3 text-muted">{emailOf.get(f.user_id) ?? "—"}</td>
                  <td className="px-4 py-3 text-muted">{t(`cat_${f.category}` as Key)}</td>
                  <td className="px-4 py-3 text-muted">{formatSize(Number(f.file_size))}</td>
                  <td className="px-4 py-3 text-muted">{formatDate(f.created_at, lang)}</td>
                  <td className="px-4 py-3"><FileButtons id={f.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
