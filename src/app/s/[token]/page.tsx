import { ShieldCheck } from "lucide-react";
import { ShareGate } from "@/components/share/share-gate";
import { formatSize } from "@/lib/format";
import { bump, resolveShare } from "@/lib/share";

export const metadata = { title: "Fichier partagé · SafeBox", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SharedPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const { token } = await params;
  const { e } = await searchParams;
  const share = await resolveShare(token);

  // Chaque ouverture de la page compte (sauf le retour après un mauvais mot de passe).
  let blocked = share?.blocked ?? null;
  if (share && !blocked && !e && share.share.max_views !== null) {
    if (!(await bump(share.admin, share.share, "view_count"))) blocked = "views";
  } else if (share && !blocked && !e) {
    await bump(share.admin, share.share, "view_count");
  }
  const left = share && share.share.max_downloads !== null ? Math.max(0, share.share.max_downloads - share.share.download_count) : null;

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-6 text-center">
        <ShieldCheck size={24} className="mx-auto text-accent" strokeWidth={1.75} />
        {share && !blocked ? (
          <>
            <h1 className="mt-4 break-words font-medium">{share.file.file_name}</h1>
            <p className="mt-1 text-muted">{formatSize(share.file.file_size)}</p>
            {left !== null && <p className="mt-1 text-xs text-muted">{left} téléchargement{left > 1 ? "s" : ""} restant{left > 1 ? "s" : ""}</p>}
            <ShareGate token={token} locked={share.share.locked} error={e} />
          </>
        ) : share && blocked ? (
          <>
            <h1 className="mt-4 font-medium">Limite atteinte</h1>
            <p className="mt-1 text-muted">Ce lien a atteint son nombre maximal {blocked === "downloads" ? "de téléchargements" : "d'ouvertures"}. Demandez un nouveau lien à la personne qui vous l&apos;a envoyé.</p>
          </>
        ) : (
          <>
            <h1 className="mt-4 font-medium">Lien invalide ou expiré</h1>
            <p className="mt-1 text-muted">Demandez un nouveau lien à la personne qui vous l&apos;a envoyé.</p>
          </>
        )}
      </div>
    </div>
  );
}
