import { avatarUrl } from "@/lib/avatar";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireAdmin();
  const name = (user.user_metadata?.display_name as string | undefined) ?? "";
  return <AdminShell email={user.email ?? "admin"} name={name} avatar={await avatarUrl(await createClient(), user)}>{children}</AdminShell>;
}
