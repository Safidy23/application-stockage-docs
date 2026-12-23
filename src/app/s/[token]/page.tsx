import { ShieldCheck } from "lucide-react";
import { formatSize } from "@/lib/format";
import { resolveShare } from "@/lib/share";

export const metadata = { title: "Fichier partagé · SafeBox", robots: { index: false } };

export default async function SharedPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = await resolveShare(token);
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-6 text-center">
        <ShieldCheck size={24} className="mx-auto text-accent" strokeWidth={1.75} />
        {share ? (
          <>
            <h1 className="mt-4 break-words font-medium">{share.file.file_name}</h1>
            <p className="mt-1 text-muted">{formatSize(share.file.file_size)}</p>
            <a href={`/s/${token}/download`}
              className="mt-5 flex h-10 items-center justify-center rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft">
              Télécharger
            </a>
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
