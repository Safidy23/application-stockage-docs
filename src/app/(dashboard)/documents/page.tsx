import { FilesPage } from "@/components/files/files-page";

export default function Page() {
  return <FilesPage title="nav_documents" desc="p_documents_d" empty="e_documents" filter={(f) => !f.deleted_at && ["pdf","word","excel","powerpoint"].includes(f.category)} />;
}
