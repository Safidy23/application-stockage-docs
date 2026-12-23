"use client";

import { useTransition } from "react";
import { useApp } from "@/components/providers";
import { revokeShare } from "@/app/(dashboard)/actions";

export function RevokeButton({ id }: { id: string }) {
  const { t, toast } = useApp();
  const [pending, start] = useTransition();
  return (
    <button disabled={pending}
      onClick={() => start(async () => { try { await revokeShare(id); toast.success(t("tRevoked")); } catch { toast.error(t("actionFailed")); } })}
      className="shrink-0 rounded-md border border-line px-2.5 py-1 text-[13px] hover:bg-surface-2 disabled:opacity-60">
      {t("revoke")}
    </button>
  );
}
