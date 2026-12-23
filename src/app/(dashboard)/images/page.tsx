import { FilesPage } from "@/components/files/files-page";

export default function Page() {
  return <FilesPage title="nav_images" desc="p_images_d" empty="e_images" filter={(f) => !f.deleted_at && f.category === "image"} />;
}
