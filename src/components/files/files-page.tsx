import { FileTable } from "@/components/files/file-table";
import { UploadZone } from "@/components/files/uploader";
import { PageHeader } from "@/components/layout/page-header";
import type { DbFile } from "@/lib/files";
import type { Key } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { loadFiles } from "@/lib/queries";

export async function FilesPage({ title, desc, empty, filter, trash = false, upload = false }: {
  title: Key; desc: Key; empty: Key; filter: (f: DbFile) => boolean; trash?: boolean; upload?: boolean;
}) {
  const { t } = await getT();
  const files = (await loadFiles()).filter(filter);
  return (
    <>
      <PageHeader title={t(title)} description={t(desc)} />
      {upload && <UploadZone />}
      <FileTable files={files} trash={trash} emptyText={t(empty)} />
    </>
  );
}
