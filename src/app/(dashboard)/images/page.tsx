import { ImageGallery } from "@/components/media/image-gallery";
import { FileTable } from "@/components/files/file-table";
import { matches } from "@/components/files/files-page";
import { PageHeader } from "@/components/layout/page-header";
import { getT } from "@/lib/i18n-server";
import { loadFiles, requireUser } from "@/lib/queries";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { t } = await getT();
  const { supabase } = await requireUser();
  const files = (await loadFiles()).filter((f) => !f.deleted_at && !f.is_vault && f.category === "image" && matches(f, q));
  // Miniatures : URLs signées d'une heure, générées côté serveur pour les seuls fichiers de l'utilisateur.
  const signed = files.length ? (await supabase.storage.from("files").createSignedUrls(files.map((f) => f.storage_path), 3600)).data ?? [] : [];
  const items = files.map((f, i) => ({ id: f.id, name: f.file_name, url: signed[i]?.signedUrl ?? null }));
  return (
    <>
      <PageHeader title={t("nav_images")} description={t("p_images_d")} />
      <ImageGallery items={items} />
      <FileTable files={files} emptyText={t("e_images")} />
    </>
  );
}
