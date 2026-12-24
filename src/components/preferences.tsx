"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Globe, Moon, Sun } from "lucide-react";
import { LANGS } from "@/lib/i18n";
import { useApp } from "@/components/providers";

// Icône de langue + petit menu maison (pas de <select> natif : sur Android il ouvre une fenêtre système).
function LangMenu() {
  const { lang, setLang, t } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
        title={t("language")} aria-label={t("language")}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:text-fg active:scale-95">
        <Globe size={16} />
      </button>
      {open && (
        <div role="menu" className="fade-in absolute right-0 top-11 z-[90] w-40 overflow-hidden rounded-md border border-line bg-surface py-1 text-[13.5px] shadow-lg shadow-black/30">
          {LANGS.map((l) => (
            <button key={l.code} role="menuitemradio" aria-checked={lang === l.code}
              onClick={() => { setLang(l.code); setOpen(false); }}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left hover:bg-surface-2 active:bg-surface-2">
              <span className={lang === l.code ? "text-fg" : "text-muted"}>{l.label}</span>
              {lang === l.code && <Check size={15} className="text-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Preferences() {
  const { theme, toggleTheme, t } = useApp();
  return (
    <div className="flex items-center gap-1.5">
      <LangMenu />
      <button onClick={toggleTheme} title={theme === "dark" ? t("themeLight") : t("themeDark")}
        aria-label={theme === "dark" ? t("themeLight") : t("themeDark")}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:text-fg active:scale-95">
        {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
      </button>
    </div>
  );
}
