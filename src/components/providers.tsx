"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { tr, type Key, type Lang } from "@/lib/i18n";

type Theme = "dark" | "light";
type Toast = { id: number; kind: "success" | "error" | "info"; text: string };

type Ctx = {
  lang: Lang; t: (k: Key) => string; setLang: (l: Lang) => void;
  theme: Theme; toggleTheme: () => void;
  toast: { success: (m: string) => void; error: (m: string) => void; info: (m: string) => void };
};
const C = createContext<Ctx | null>(null);

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

export function Providers({ lang: initialLang, theme: initialTheme, children }:
  { lang: Lang; theme: Theme; children: React.ReactNode }) {
  const router = useRouter();
  const [lang, setLangState] = useState(initialLang);
  const [theme, setTheme] = useState(initialTheme);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setCookie("lang", l);
    setLangState(l);
    router.refresh();
  }, [router]);

  const toggleTheme = useCallback(() => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setCookie("theme", next);
    document.documentElement.dataset.theme = next;
    setTheme(next);
  }, [theme]);

  const push = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((c) => [...c.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((c) => c.filter((x) => x.id !== id)), 4500);
  }, []);

  const value = useMemo<Ctx>(() => ({
    lang, setLang, theme, toggleTheme, t: (k) => tr(lang, k),
    toast: { success: (m) => push("success", m), error: (m) => push("error", m), info: (m) => push("info", m) },
  }), [lang, setLang, theme, toggleTheme, push]);

  const icon = { success: CheckCircle2, error: XCircle, info: Info };
  const color = { success: "text-accent", error: "text-danger", info: "text-muted" };

  return (
    <C.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,360px)] flex-col gap-2">
        {toasts.map((x) => {
          const Icon = icon[x.kind];
          return (
            <div key={x.id} role={x.kind === "error" ? "alert" : "status"}
              className="pointer-events-auto flex items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-[13.5px] shadow-lg shadow-black/30">
              <Icon size={17} className={`mt-0.5 shrink-0 ${color[x.kind]}`} />
              <span className="flex-1">{x.text}</span>
              <button aria-label="Fermer" onClick={() => setToasts((c) => c.filter((t) => t.id !== x.id))}
                className="text-muted hover:text-fg"><X size={14} /></button>
            </div>
          );
        })}
      </div>
    </C.Provider>
  );
}

export function useApp() {
  const v = useContext(C);
  if (!v) throw new Error("Providers manquant");
  return v;
}
