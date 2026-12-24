import { MusicPlayer } from "@/components/media/music-player";
import { FileTable } from "@/components/files/file-table";
import { matches } from "@/components/files/files-page";
import { PageHeader } from "@/components/layout/page-header";
import { getT } from "@/lib/i18n-server";
import { loadFiles } from "@/lib/queries";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { t } = await getT();
  const files = (await loadFiles()).filter((f) => !f.deleted_at && !f.is_vault && f.category === "audio" && matches(f, q));
  return (
    <>
      <PageHeader title={t("nav_music")} description={t("p_music_d")} />
      <MusicPlayer tracks={files.map((f) => ({ id: f.id, name: f.file_name }))} />
      <FileTable files={files} emptyText={t("e_music")} />
    </>
  );
}
