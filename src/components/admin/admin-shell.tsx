"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity, FileStack, LayoutDashboard, LogOut, Mail, Menu, MessageSquare, MessageSquareText, Settings, Share2, ShieldCheck, UserCircle, Users, X,
  ExternalLink, type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/avatar";
import { useApp } from "@/components/providers";
import { NotificationBell } from "@/components/admin/notification-bell";
import { Preferences } from "@/components/preferences";
import type { Key } from "@/lib/i18n";

const nav: { href: string; key: Key; icon: LucideIcon }[] = [
  { href: "/admin", key: "a_nav_overview", icon: LayoutDashboard },
  { href: "/admin/users", key: "a_nav_users", icon: Users },
  { href: "/admin/files", key: "a_nav_files", icon: FileStack },
  { href: "/admin/shares", key: "a_nav_shares", icon: Share2 },
  { href: "/admin/activity", key: "a_nav_activity", icon: Activity },
  { href: "/admin/messages", key: "a_nav_messages", icon: MessageSquare },
  { href: "/admin/feedback", key: "a_nav_feedback", icon: MessageSquareText },
  { href: "/admin/newsletter", key: "a_nav_news", icon: Mail },
  { href: "/admin/settings", key: "a_nav_settings", icon: Settings },
  { href: "/admin/profile", key: "a_nav_profile", icon: UserCircle },
];

const isActive = (pathname: string, href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));

function Sidebar({ email, avatar, onNavigate, onLogout }: { email: string; avatar?: string | null; onNavigate?: () => void; onLogout: () => void }) {
  const pathname = usePathname();
  const { t } = useApp();
  return (
    <div className="flex h-full flex-col px-3 py-5">
      <Link href="/admin" onClick={onNavigate} className="px-3">
        <span className="flex items-center gap-2.5">
          <ShieldCheck size={22} className="text-accent" strokeWidth={1.75} />
          <span className="text-[17px] font-semibold tracking-tight">SafeBox</span>
        </span>
        <span className="mt-1 block pl-[34px] text-[11px] uppercase tracking-[0.14em] text-muted">{t("a_title")}</span>
      </Link>

      <nav className="mt-8 flex flex-col gap-0.5" aria-label={t("a_title")}>
        {nav.map(({ href, key, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-[13.5px] transition-colors ${
                active ? "bg-surface-2 text-fg" : "text-muted hover:bg-surface-2 hover:text-fg"}`}>
              <Icon size={17} strokeWidth={1.75} className={active ? "text-accent" : ""} />
              {t(key)}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-line pt-4">
        <div className="flex items-center gap-3 px-3">
          <Avatar src={avatar} label={email} className="h-8 w-8 text-xs" />
          <div className="min-w-0">
            <p className="truncate text-[13px]">{email}</p>
            <p className="text-xs text-muted">{t("a_role")}</p>
          </div>
        </div>
        <button onClick={onLogout}
          className="mt-3 flex w-full items-center gap-3 rounded-md px-3 py-2 text-[13.5px] text-muted hover:bg-surface-2 hover:text-fg">
          <LogOut size={17} strokeWidth={1.75} /> {t("logout")}
        </button>
      </div>
    </div>
  );
}

export function AdminShell({ email, name, avatar, children }: { email: string; name: string; avatar?: string | null; children: React.ReactNode }) {
  const pathname = usePathname();
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const current = nav.find((n) => isActive(pathname, n.href));

  async function logout() {
    await createClient().auth.signOut();
    window.location.assign("/login");
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-line bg-surface lg:block">
        <Sidebar email={email} avatar={avatar} onLogout={logout} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label={t("closeMenu")} className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 border-r border-line bg-surface">
            <button aria-label={t("closeMenu")} onClick={() => setOpen(false)}
              className="absolute right-3 top-4 rounded p-1 text-muted hover:text-fg"><X size={18} /></button>
            <Sidebar email={email} avatar={avatar} onNavigate={() => setOpen(false)} onLogout={logout} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-bg/95 px-4 backdrop-blur sm:px-6">
          <button aria-label={t("openMenu")} onClick={() => setOpen(true)} className="rounded p-1.5 text-muted hover:text-fg lg:hidden">
            <Menu size={20} />
          </button>
          <h2 className="font-medium">{current ? t(current.key) : t("a_title")}</h2>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/" target="_blank" rel="noopener" title={t("viewSite")} aria-label={t("viewSite")}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-muted hover:text-fg">
              <ExternalLink size={16} />
            </Link>
            <NotificationBell />
            <Preferences />
            <Link href="/admin/profile" title={`${t("profile")} · ${name}`} aria-label={t("profile")}
              className="rounded-full hover:ring-1 hover:ring-accent">
              <Avatar src={avatar} label={name || email} />
            </Link>
          </div>
        </header>
        <main className="w-full flex-1 px-4 py-7 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
