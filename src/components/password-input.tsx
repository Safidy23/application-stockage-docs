"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useApp } from "@/components/providers";

// Champ mot de passe avec un œil pour afficher ou masquer la saisie.
export function PasswordInput({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useApp();
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block w-full">
      <input {...props} type={shown ? "text" : "password"} className={`${className} pr-11`} />
      <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown}
        aria-label={shown ? t("pwdHide") : t("pwdShow")} title={shown ? t("pwdHide") : t("pwdShow")}
        className="absolute right-0 top-0 flex h-full w-11 items-center justify-center text-muted transition-colors hover:text-fg">
        {shown ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </span>
  );
}
