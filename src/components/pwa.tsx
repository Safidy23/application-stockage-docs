"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { useApp } from "@/components/providers";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global { interface Window { __bip?: InstallEvent } }

// Enregistre le service worker (production uniquement).
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}

// Fenêtre d'aide à l'installation : s'ouvre au centre (ou en bas sur mobile), jamais coupée par l'écran.
function InstallHelp({ ios, canInstall, onInstall, onClose }: { ios: boolean; canInstall: boolean; onInstall: () => void; onClose: () => void }) {
  const { t } = useApp();
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button aria-label={t("cancel")} className="fade-in absolute inset-0 bg-black/60" onClick={onClose} />
      <div role="dialog" aria-modal className="sheet-in relative w-full max-w-sm rounded-t-2xl border border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-left sm:rounded-lg sm:pb-5">
        <button aria-label={t("cancel")} onClick={onClose} className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"><X size={18} /></button>
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-on-accent"><Download size={20} /></span>
        <h2 className="mt-3 pr-8 text-base font-semibold">{t("pwa_install")}</h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted">
          {ios ? <>{t("pwa_ios1")} <Share size={15} className="mx-0.5 inline text-fg" /> {t("pwa_ios2")}</> : canInstall ? t("pwa_ready") : t("pwa_manual")}
        </p>
        <button onClick={canInstall ? onInstall : onClose} className="mt-5 h-11 w-full rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft active:scale-[0.98]">{canInstall ? t("pwa_install") : "OK"}</button>
      </div>
    </div>
  );
}

// Bouton « Installer l'application » : invite du navigateur si disponible, sinon explication claire.
export function InstallApp({ icon = false }: { icon?: boolean }) {
  const { t } = useApp();
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hint, setHint] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    const init = setTimeout(() => { setInstalled(standalone); setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone); }, 0);
    const onPrompt = (e: Event) => { e.preventDefault(); window.__bip = e as InstallEvent; setEvt(e as InstallEvent); };
    const onReady = () => setEvt(window.__bip ?? null);
    if (window.__bip) setTimeout(onReady, 0); // l'invite est arrivée avant l'affichage du bouton
    const onInstalled = () => { setInstalled(true); setEvt(null); window.__bip = undefined; };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("bip-ready", onReady);
    window.addEventListener("appinstalled", onInstalled);
    return () => { clearTimeout(init); window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("bip-ready", onReady); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (installed) return null;
  const install = async () => {
    const e = evt ?? window.__bip;
    if (!e) return;
    setHint(false);
    await e.prompt();
    await e.userChoice.catch(() => null);
    window.__bip = undefined;
    setEvt(null);
  };
  const click = () => { if (evt) void install(); else setHint(true); };
  return (
    <>
      {icon ? (
        <button onClick={click} aria-label={t("pwa_install")} title={t("pwa_install")}
          className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:text-fg active:scale-95"><Download size={16} /></button>
      ) : (
        <button onClick={click}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-line px-4 text-[13px] font-medium text-fg transition-colors hover:bg-surface-2 active:scale-95">
          <Download size={15} />{t("pwa_install")}
        </button>
      )}
      {hint && <InstallHelp ios={ios} canInstall={Boolean(evt)} onInstall={install} onClose={() => setHint(false)} />}
    </>
  );
}
