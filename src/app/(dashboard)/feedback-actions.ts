"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { createClient } from "@/lib/supabase/server";

const CATS = ["idea", "bug", "other"];

export async function submitFeedback(category: string, message: string) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const, error: "failed" as const };
  const text = String(message ?? "").trim();
  if (text.length < 3) return { ok: false as const, error: "short" as const };
  if (text.length > 1500 || !CATS.includes(category)) return { ok: false as const, error: "failed" as const };

  // Limite anti-abus : 5 avis par heure.
  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count, error: e0 } = await supabase.from("feedback").select("id", { count: "exact", head: true }).gte("created_at", since);
  if (e0) return { ok: false as const, error: "missing" as const };
  if ((count ?? 0) >= 5) return { ok: false as const, error: "rate" as const };

  const { error } = await supabase.from("feedback").insert({
    user_id: data.user.id, user_email: (data.user.email ?? "").slice(0, 200), category, message: text,
  });
  if (error) return { ok: false as const, error: "failed" as const };
  await logActivity(supabase, data.user, "feedback.send", text.slice(0, 80));
  revalidatePath("/feedback");
  return { ok: true as const };
}
