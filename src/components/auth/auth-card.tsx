import Link from "next/link";
import { PasswordInput } from "@/components/password-input";
import { ShieldCheck } from "lucide-react";
import { Preferences } from "@/components/preferences";

export function AuthCard({ title, subtitle, children, footer }: {
  title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="absolute right-4 top-4"><Preferences /></div>
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2.5">
          <ShieldCheck size={24} className="text-accent" strokeWidth={1.75} />
          <span className="text-lg font-semibold tracking-tight">SafeBox</span>
        </Link>
        <div className="rounded-lg border border-line bg-surface p-6">
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="mt-1 text-muted">{subtitle}</p>
          <div className="mt-5">{children}</div>
        </div>
        <p className="mt-5 text-center text-muted">{footer}</p>
      </div>
    </div>
  );
}

const field = "h-10 w-full rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none";

export function AuthField({ label, type = "text", name, autoComplete }: {
  label: string; type?: string; name: string; autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] text-muted">{label}</span>
      {type === "password"
        ? <PasswordInput name={name} autoComplete={autoComplete} required className={field} />
        : <input name={name} type={type} autoComplete={autoComplete} required className={field} />}
    </label>
  );
}

export const submitClass = "h-10 w-full rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft";
