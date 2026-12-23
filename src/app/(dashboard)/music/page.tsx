import { FilesPage } from "@/components/files/files-page";

export default function Page() {
  return <FilesPage title="nav_music" desc="p_music_d" empty="e_music" filter={(f) => !f.deleted_at && f.category === "audio"} />;
}
