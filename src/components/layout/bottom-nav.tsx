"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Files, LayoutDashboard, MoreHorizontal, Star, type LucideIcon } from "lucide-react";
import { UploadNavButton } from "@/components/files/uploader";
import { useApp } from "@/components/providers";
import type { Key } from "@/lib/i18n";

const left: { href: string; key: Key; icon: LucideIcon }[] = [
  { href: "/dashboard", key: "nav_dashboard", icon: LayoutDashboard },
  { href: "/files", key: "nav_files", icon: Files },
];
const right: { href: string; key: Key; icon: LucideIcon }[] = [
  { href: "/favorites", key: "nav_favorites", icon: Star },
];

// Barre de navigation fixe en bas, réservée aux écrans étroits.
export function BottomNav({ onMore }: { onMore: () => void }) {
  const pathname = usePathname();
  const { t } = useApp();

  const tab = (href: string, key: Key, Icon: LucideIcon) => {
    const active = pathname === href;
    return (
      <Link key={href} href={href} aria-current={active ? "page" : undefined}
        className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-[11px] transition-colors active:scale-95 ${active ? "text-accent" : "text-muted"}`}>
        <Icon size={22} strokeWidth={active ? 2.1 : 1.7} />
        <span className="max-w-full truncate px-1">{key === "nav_dashboard" ? t("nav_dashboard").split(" ")[0] : t(key)}</span>
      </Link>
    );
  };

  return (
    <nav aria-label="Navigation mobile"
      className="fixed inset-x-0 bottom-0 z-40 flex items-end border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {left.map((i) => tab(i.href, i.key, i.icon))}
      <UploadNavButton />
      {right.map((i) => tab(i.href, i.key, i.icon))}
      <button onClick={onMore} aria-label={t("more")}
        className="flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-[11px] text-muted transition-colors active:scale-95">
        <MoreHorizontal size={22} strokeWidth={1.7} />
        <span>{t("more")}</span>
      </button>
    </nav>
  );
}
