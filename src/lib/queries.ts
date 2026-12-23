import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { DbFile } from "@/lib/files";

export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, user: data.user };
}

const COLS = "id,file_name,file_type,category,file_size,storage_path,is_favorite,created_at,deleted_at";

export async function loadFiles(): Promise<DbFile[]> {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("files").select(COLS).order("created_at", { ascending: false }).limit(1000);
  return (data ?? []) as DbFile[];
}
