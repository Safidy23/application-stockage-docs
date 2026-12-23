import type { SupabaseClient } from "@supabase/supabase-js";

// Journal d'activité : ne doit jamais faire échouer l'action principale.
// Ne jamais y mettre de secrets (mots de passe, jetons, clés).
export async function logActivity(
  client: SupabaseClient,
  actor: { id: string; email?: string | null },
  action: string,
  target?: string | null,
) {
  try {
    await client.from("activity_logs").insert({
      actor_id: actor.id,
      actor_email: actor.email ?? null,
      action,
      target: target ? target.slice(0, 300) : null,
    });
  } catch {
    // table absente ou erreur réseau : on ignore
  }
}
