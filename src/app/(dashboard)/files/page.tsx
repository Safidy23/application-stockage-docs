import { FilesPage } from "@/components/files/files-page";

export default function Page() {
  return <FilesPage title="nav_files" desc="p_files_d" empty="e_files" filter={(f) => !f.deleted_at} upload />;
}
