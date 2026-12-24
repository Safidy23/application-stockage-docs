import Link from "next/link";
import { Search, X } from "lucide-react";
import { FileTable } from "@/components/files/file-table";
import { UploadZone } from "@/components/files/uploader";
import { PageHeader } from "@/components/layout/page-header";
import type { DbFile } from "@/lib/files";
import type { Key } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { loadFiles } from "@/lib/queries";

export function matches(f: DbFile, q?: string) {
  return !q || f.file_name.toLowerCase().includes(q.trim().toLowerCase());
}

export async function FilesPage({ title, desc, empty, filter, trash = false, upload = false, q }: {
  title: Key; desc: Key; empty: Key; filter: (f: DbFile) => boolean; trash?: boolean; upload?: boolean; q?: string;
}) {
  const { t } = await getT();
  // Les fichiers du coffre n'apparaissent jamais dans les listes ordinaires.
  const files = (await loadFiles()).filter((f) => !f.is_vault && filter(f) && matches(f, q));
  return (
    <>
      <PageHeader title={t(title)} description={t(desc)} />
      {upload && <UploadZone />}
      {upload && (
        <form action="/files" role="search" className="relative mb-4 lg:hidden">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" name="q" defaultValue={q} placeholder={t("searchFile")} aria-label={t("search")}
            className="h-11 w-full rounded-md border border-line bg-surface pl-9 pr-3 placeholder:text-muted focus:border-accent focus:outline-none" />
        </form>
      )}
      {q && (
        <p className="mb-3 flex items-center gap-2 text-muted">
          <span>{t("s_results")} « {q} » : {files.length}</span>
          <Link href="/files" className="inline-flex items-center gap-1 text-accent hover:text-accent-soft"><X size={13} />{t("s_clear")}</Link>
        </p>
      )}
      <FileTable files={files} trash={trash} emptyText={q ? t("s_none") : t(empty)} />
    </>
  );
}
