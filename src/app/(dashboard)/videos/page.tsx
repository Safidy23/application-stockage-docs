import { FilesPage } from "@/components/files/files-page";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <FilesPage title="nav_videos" desc="p_videos_d" empty="e_videos" filter={(f) => !f.deleted_at && f.category === "video"} q={q} />;
}
