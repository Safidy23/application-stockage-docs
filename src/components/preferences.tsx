"use client";

import { Moon, Sun } from "lucide-react";
import { LANGS, type Lang } from "@/lib/i18n";
import { useApp } from "@/components/providers";

export function Preferences() {
  const { lang, setLang, theme, toggleTheme, t } = useApp();
  return (
    <div className="flex items-center gap-1.5">
      <label className="sr-only" htmlFor="lang-select">{t("language")}</label>
      <select id="lang-select" value={lang} onChange={(e) => setLang(e.target.value as Lang)}
        className="h-9 rounded-md border border-line bg-surface px-2 text-[13px] text-muted hover:text-fg focus:border-accent focus:outline-none">
        {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
      <button onClick={toggleTheme} title={theme === "dark" ? t("themeLight") : t("themeDark")}
        aria-label={theme === "dark" ? t("themeLight") : t("themeDark")}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-muted hover:text-fg">
        {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
      </button>
    </div>
  );
}
