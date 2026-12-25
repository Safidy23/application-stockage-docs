"use client";

import { useEffect, useState } from "react";
import { Download, Share } from "lucide-react";
import { useApp } from "@/components/providers";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Enregistre le service worker (production uniquement).
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}

// Bouton « Installer l'application » : Android/ordinateur via l'invite du navigateur, iPhone via une explication.
export function InstallApp() {
  const { t } = useApp();
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hint, setHint] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    const init = setTimeout(() => { setInstalled(standalone); setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone); }, 0);
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setEvt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { clearTimeout(init); window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (installed || (!evt && !ios)) return null;
  return (
    <span className="relative">
      <button onClick={async () => { if (evt) { await evt.prompt(); await evt.userChoice.catch(() => null); setEvt(null); } else setHint(!hint); }}
        className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-fg transition-colors hover:bg-surface-2">
        <Download size={13} />{t("pwa_install")}
      </button>
      {hint && (
        <span role="status" className="absolute bottom-full left-1/2 z-10 mb-2 w-60 -translate-x-1/2 rounded-md border border-line bg-surface p-3 text-center text-[12px] text-fg shadow-lg">
          {t("pwa_ios1")} <Share size={12} className="mx-0.5 inline" /> {t("pwa_ios2")}
        </span>
      )}
    </span>
  );
}
