"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, LockOpen, ShieldCheck } from "lucide-react";
import { useApp } from "@/components/providers";
import { PasswordInput } from "@/components/password-input";
import { changeVaultCode, lockVault, setupVault, unlockVault, type VaultState } from "@/app/(dashboard)/vault-actions";

const IDLE_MS = 5 * 60 * 1000;
const input = "h-11 w-full rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none disabled:opacity-60";
const primary = "h-11 w-full rounded-md bg-accent font-medium text-on-accent transition-transform hover:bg-accent-soft active:scale-[0.98] disabled:opacity-60";

function Card({ children, icon }: { children: React.ReactNode; icon: React.ReactNode }) {
  return (
    <div className="page-in mx-auto w-full max-w-sm rounded-lg border border-line bg-surface p-6">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface-2 text-accent">{icon}</div>
      {children}
    </div>
  );
}

export function VaultGate({ state, unavailable, children }: { state: VaultState | null; unavailable: boolean; children: React.ReactNode }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [showChange, setShowChange] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlocked = state?.unlocked ?? false;

  const lock = () => start(async () => { await lockVault(); router.refresh(); });

  // Verrouillage automatique après 5 minutes sans activité.
  useEffect(() => {
    if (!unlocked) return;
    const reset = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => { await lockVault(); router.refresh(); }, IDLE_MS);
    };
    const events = ["pointerdown", "keydown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => { events.forEach((e) => window.removeEventListener(e, reset)); if (timer.current) clearTimeout(timer.current); };
  }, [unlocked, router]);

  if (unavailable || !state) {
    return <p className="rounded-lg border border-line bg-surface p-4 text-muted">{t("a_maintMissing")}</p>;
  }

  if (!state.hasCode) {
    return (
      <Card icon={<ShieldCheck size={20} />}>
        <h2 className="font-medium">{t("v_setupTitle")}</h2>
        <p className="mt-1 text-muted">{t("v_setupSub")}</p>
        <form className="mt-4 space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const a = String(f.get("code")), b = String(f.get("confirm"));
          if (a.length < 6) return setMsg(t("v_shortCode"));
          if (a !== b) return setMsg(t("a_pwdMismatch"));
          start(async () => {
            const r = await setupVault(a);
            if (r.ok) { toast.success(t("v_created")); setMsg(null); router.refresh(); } else setMsg(t("actionFailed"));
          });
        }}>
          <PasswordInput name="code" autoComplete="new-password" placeholder={t("v_code")} required className={input} />
          <PasswordInput name="confirm" autoComplete="new-password" placeholder={t("v_confirm")} required className={input} />
          {msg && <p role="alert" className="text-danger">{msg}</p>}
          <button disabled={pending} className={primary}>{t("v_create")}</button>
        </form>
        <p className="mt-3 text-xs text-muted">{t("v_note")}</p>
      </Card>
    );
  }

  if (!unlocked) {
    const waiting = state.retryInMinutes > 0;
    return (
      <Card icon={<Lock size={20} />}>
        <h2 className="font-medium">{t("v_locked")}</h2>
        <p className="mt-1 text-muted">{t("v_lockedSub")}</p>
        <form className="mt-4 space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const code = String(new FormData(form).get("code"));
          start(async () => {
            const r = await unlockVault(code);
            if (r.ok) { toast.success(t("v_unlocked")); setMsg(null); router.refresh(); return; }
            form.reset();
            if (r.error === "locked") setMsg(`${t("v_tooMany")} ${r.minutes ?? 5} ${t("v_minutes")}.`);
            else setMsg(t("v_wrong"));
          });
        }}>
          <PasswordInput name="code" autoComplete="current-password" placeholder={t("v_code")} required
            disabled={waiting} className={input} />
          {waiting && <p role="alert" className="text-danger">{t("v_tooMany")} {state.retryInMinutes} {t("v_minutes")}.</p>}
          {msg && !waiting && <p role="alert" className="text-danger">{msg}</p>}
          <button disabled={pending || waiting} className={primary}>{t("v_unlock")}</button>
        </form>
        <p className="mt-3 text-xs text-muted">{t("v_note")}</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-2 text-muted"><LockOpen size={16} className="text-accent" />{t("v_unlocked")} · {t("v_autolock")}</span>
        <div className="ml-auto flex gap-2">
          <button onClick={() => setShowChange(!showChange)}
            className="h-9 rounded-md border border-line px-3 transition-colors hover:bg-surface-2">{t("v_changeCode")}</button>
          <button onClick={lock} disabled={pending}
            className="flex h-9 items-center gap-2 rounded-md bg-accent px-3 font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60"><Lock size={15} />{t("v_lock")}</button>
        </div>
      </div>
      {showChange && (
        <form className="fade-in grid max-w-xl gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          const next = String(f.get("next"));
          if (next.length < 6) return toast.error(t("v_shortCode"));
          start(async () => {
            const r = await changeVaultCode(String(f.get("old")), next);
            if (r.ok) { toast.success(t("v_codeChanged")); form.reset(); setShowChange(false); }
            else toast.error(r.error === "wrong" ? t("v_wrong") : r.error === "short" ? t("v_shortCode") : t("actionFailed"));
          });
        }}>
          <PasswordInput name="old" autoComplete="current-password" placeholder={t("a_currentPwd")} required className={input} />
          <PasswordInput name="next" autoComplete="new-password" placeholder={t("a_newPwd")} required className={input} />
          <button disabled={pending} className="h-11 rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60">{t("save")}</button>
        </form>
      )}
      {children}
    </div>
  );
}
