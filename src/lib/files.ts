export type Category = "pdf" | "word" | "excel" | "powerpoint" | "image" | "video" | "audio" | "archive" | "other";

export const categoryLabels: Record<Category, string> = {
  pdf: "PDF", word: "Word", excel: "Excel", powerpoint: "PowerPoint",
  image: "Image", video: "Vidéo", audio: "Audio", archive: "Archive", other: "Autre",
};

export type DbFile = {
  id: string;
  file_name: string;
  file_type: string | null;
  category: Category;
  file_size: number;
  storage_path: string;
  is_favorite: boolean;
  is_vault?: boolean;
  created_at: string;
  deleted_at: string | null;
};

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const QUOTA_BYTES = 1_000_000_000; // 1 Go : limite de l'offre gratuite Supabase

export function categoryOf(name: string, mime: string): Category {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (ext === "pdf") return "pdf";
  if (["doc", "docx", "odt", "rtf"].includes(ext)) return "word";
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) return "excel";
  if (["ppt", "pptx", "odp"].includes(ext)) return "powerpoint";
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return "archive";
  return "other";
}
