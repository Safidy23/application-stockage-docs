import { ExternalLink } from "lucide-react";
import { InstallApp } from "@/components/pwa";
import { NewsletterForm } from "@/components/newsletter/newsletter-form";
import { FollowButton } from "@/components/follow-button";
import { getT } from "@/lib/i18n-server";
import { DEVELOPER } from "@/lib/site";
import { createAdmin, createClient, supabaseConfigured } from "@/lib/supabase/server";

// Pied de page : informations du développeur, lien vers le portfolio et cœur d'abonnement.
export async function DevFooter({ className = "" }: { className?: string }) {
  const { t } = await getT();
  let count = 0;
  let following = false;
  let loggedIn = false;
  let email = "";
  if (supabaseConfigured) {
    try {
      const { data } = await (await createClient()).auth.getUser();
      loggedIn = Boolean(data.user);
      email = data.user?.email ?? "";
      const { count: c } = await createAdmin().from("dev_follows").select("user_id", { count: "exact", head: true });
      count = c ?? 0;
      if (data.user) {
        const { data: row } = await (await createClient()).from("dev_follows").select("user_id").eq("user_id", data.user.id).maybeSingle();
        following = Boolean(row);
      }
    } catch { /* table absente : le cœur reste affiché sans compteur */ }
  }
  return (
    <footer className={`flex flex-col items-center gap-5 text-xs text-muted ${className}`}>
      <NewsletterForm defaultEmail={email} />
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
      <span>© 2026 SafeBox · {t("foot_by")} <strong className="font-medium text-fg">{DEVELOPER.name}</strong></span>
      {DEVELOPER.portfolio && (
        <a href={DEVELOPER.portfolio} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-accent transition-colors hover:text-accent-soft">
          {t("foot_portfolio")}<ExternalLink size={12} />
        </a>
      )}
      <FollowButton initialFollowing={following} initialCount={count} loggedIn={loggedIn} />
      <InstallApp />
      </div>
    </footer>
  );
}
