import { FilesPage } from "@/components/files/files-page";

export default function Page() {
  return <FilesPage title="nav_trash" desc="p_trash_d" empty="e_trash" filter={(f) => Boolean(f.deleted_at)} trash />;
}
