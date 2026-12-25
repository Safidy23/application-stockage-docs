import type { User } from "@supabase/supabase-js";

// État des notifications, mémorisé dans le profil de chacun (aucune table nécessaire).
export type NotifState = { seen: string; cleared: string; dismissed: string[]; muted: string[] };

export function readState(user: User): NotifState {
  const m = (user.user_metadata ?? {}) as Record<string, unknown>;
  const str = (v: unknown, d: string) => (typeof v === "string" ? v : d);
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  return {
    seen: str(m.notif_seen_at, "1970-01-01T00:00:00Z"),
    cleared: str(m.notif_cleared_at, "1970-01-01T00:00:00Z"),
    dismissed: arr(m.notif_dismissed),
    muted: arr(m.notif_muted),
  };
}

export type NotifItem = {
  id: string; type: string; at: string; fresh: boolean; code: string;
  who?: string | null; text?: string | null; target?: string | null; href?: string;
};

// Retire ce qui a été supprimé ou coupé par la personne.
export function visible<T extends { id: string; type: string; at: string }>(items: T[], s: NotifState) {
  const gone = new Set(s.dismissed);
  return items.filter((i) => i.at > s.cleared && !gone.has(i.id) && !s.muted.includes(i.type));
}

// Regroupe les actions du journal par type, pour trier les notifications de l'administrateur.
export function adminType(action: string) {
  if (["upload", "trash", "restore", "delete", "rename"].includes(action)) return "files";
  if (["share", "unshare"].includes(action)) return "share";
  if (["login", "register", "profile"].includes(action)) return "account";
  if (action.startsWith("vault.")) return "vault";
  if (action.startsWith("transfer.")) return "exchange";
  if (action === "feedback.send") return "feedback";
  return "other";
}
