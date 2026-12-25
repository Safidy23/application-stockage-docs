import { WifiOff } from "lucide-react";

export const metadata = { title: "Hors ligne · SafeBox" };

export default function Offline() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-6 text-center">
        <WifiOff size={26} className="mx-auto text-muted" strokeWidth={1.75} />
        <h1 className="mt-4 font-medium">Vous êtes hors ligne</h1>
        <p className="mt-1 text-muted">SafeBox a besoin d&apos;une connexion pour accéder à vos fichiers. Reconnectez-vous puis réessayez.</p>
      </div>
    </div>
  );
}
