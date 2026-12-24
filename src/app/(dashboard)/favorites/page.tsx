import { FilesPage } from "@/components/files/files-page";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <FilesPage title="nav_favorites" desc="p_favorites_d" empty="e_favorites" filter={(f) => !f.deleted_at && f.is_favorite} q={q} />;
}
