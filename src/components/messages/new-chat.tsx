"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { useApp } from "@/components/providers";
import { findUser } from "@/app/(dashboard)/messages-actions";

export function NewChat() {
  const { t } = useApp();
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="p-3" onSubmit={(e) => {
      e.preventDefault();
      const email = String(new FormData(e.currentTarget).get("email"));
      setErr(null);
      start(async () => {
        const r = await findUser(email).catch(() => null);
        if (r?.ok) router.push(`/messages?with=${r.id}`);
        else setErr(r?.error === "self" ? t("msg_self") : r?.error === "missing" ? t("msg_missing") : t("msg_notFound"));
      });
    }}>
      <div className="flex gap-2">
        <input name="email" type="email" required placeholder={t("msg_new")} autoComplete="off"
          className="h-10 min-w-0 flex-1 rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none" />
        <button disabled={pending} aria-label={t("msg_find")} title={t("msg_find")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent hover:bg-accent-soft disabled:opacity-60"><UserPlus size={17} /></button>
      </div>
      {err && <p role="alert" className="mt-2 text-[13px] text-danger">{err}</p>}
    </form>
  );
}
