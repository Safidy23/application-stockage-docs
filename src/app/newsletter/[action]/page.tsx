import Link from "next/link";
import { MailCheck, MailX } from "lucide-react";
import { createAdmin } from "@/lib/supabase/server";

export const metadata = { title: "Newsletter · SafeBox", robots: { index: false } };
export const dynamic = "force-dynamic";

// Confirmation et désabonnement par lien reçu dans l'e-mail.
export default async function NewsletterAction({ params, searchParams }: { params: Promise<{ action: string }>; searchParams: Promise<{ token?: string }> }) {
  const { action } = await params;
  const token = (await searchParams).token ?? "";
  let result: "confirmed" | "unsubscribed" | "invalid" = "invalid";
  if (/^[0-9a-f]{20,64}$/.test(token) && (action === "confirm" || action === "unsubscribe")) {
    const admin = createAdmin();
    const q = action === "confirm"
      ? await admin.from("newsletter_subscribers").update({ confirmed: true }).eq("token", token).select("id")
      : await admin.from("newsletter_subscribers").delete().eq("token", token).select("id");
    if (!q.error && (q.data?.length ?? 0) > 0) result = action === "confirm" ? "confirmed" : "unsubscribed";
  }
  const ok = result !== "invalid";
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-6 text-center">
        {ok ? <MailCheck size={26} className="mx-auto text-accent" strokeWidth={1.75} /> : <MailX size={26} className="mx-auto text-muted" strokeWidth={1.75} />}
        <h1 className="mt-4 font-medium">
          {result === "confirmed" ? "Inscription confirmée" : result === "unsubscribed" ? "Vous êtes désabonné(e)" : "Lien invalide ou déjà utilisé"}
        </h1>
        <p className="mt-1 text-muted">
          {result === "confirmed" ? "Vous recevrez les nouveautés de SafeBox par e-mail."
            : result === "unsubscribed" ? "Vous ne recevrez plus nos annonces. Vous pouvez vous réinscrire à tout moment depuis le bas de page."
            : "Ce lien n'est plus valable."}
        </p>
        <Link href="/" className="mt-5 flex h-10 items-center justify-center rounded-md border border-line hover:bg-surface-2">Retour à SafeBox</Link>
      </div>
    </div>
  );
}
