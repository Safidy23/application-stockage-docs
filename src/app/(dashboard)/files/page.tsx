import { FilesPage } from "@/components/files/files-page";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <FilesPage title="nav_files" desc="p_files_d" empty="e_files" filter={(f) => !f.deleted_at} upload q={q} />;
}
