"use client";

import { UserBell } from "@/components/user-bell";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogOut, Menu, Search, X, ShieldCheck } from "lucide-react";
import { UploadButton } from "@/components/files/uploader";
import { Preferences } from "@/components/preferences";
import { MessageListener } from "@/components/messages/listener";
import { Avatar } from "@/components/avatar";
import { useApp } from "@/components/providers";
import { createClient } from "@/lib/supabase/client";
import { BottomNav } from "./bottom-nav";
import { mainNav, secondaryNav, type NavItem } from "./nav";

function NavLink({ item, onClick }: { item: NavItem; onClick?: () => void }) {
  const pathname = usePathname();
  const { t } = useApp();
  const active = pathname === item.href;
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-[14px] transition-colors lg:py-2 lg:text-[13.5px] ${
        active ? "bg-surface-2 text-fg" : "text-muted hover:bg-surface-2 hover:text-fg"
      }`}
    >
      <Icon size={18} strokeWidth={1.75} className={active ? "text-accent" : ""} />
      {t(item.key)}
    </Link>
  );
}

function Sidebar({ onNavigate, footer }: { onNavigate?: () => void; footer?: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto px-3 py-5">
      <Link href="/dashboard" className="flex items-center gap-2.5 px-3" onClick={onNavigate}>
        <ShieldCheck size={22} className="text-accent" strokeWidth={1.75} />
        <span className="text-[17px] font-semibold tracking-tight">SafeBox</span>
      </Link>
      <nav className="flex flex-col gap-0.5">
        {mainNav.map((i) => <NavLink key={i.href} item={i} onClick={onNavigate} />)}
      </nav>
      <div className="border-t border-line" />
      <nav className="flex flex-col gap-0.5">
        {secondaryNav.map((i) => <NavLink key={i.href} item={i} onClick={onNavigate} />)}
      </nav>
      {footer}
    </div>
  );
}

export function AppShell({ children, email, avatar, userId }: { children: React.ReactNode; email: string; avatar?: string | null; userId: string }) {
  const pathname = usePathname();
  const { t } = useApp();
  const [open, setOpen] = useState(false);

  async function logout() {
    await createClient().auth.signOut();
    window.location.assign("/login");
  }

  const drawerFooter = (
    <div className="mt-auto space-y-3 border-t border-line pt-4 pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center gap-3 px-3">
        <Avatar src={avatar} label={email} />
        <p className="min-w-0 truncate text-[13px]">{email}</p>
      </div>
      <div className="px-3"><Preferences /></div>
      <button onClick={logout}
        className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-[14px] text-muted hover:bg-surface-2 hover:text-fg">
        <LogOut size={18} strokeWidth={1.75} /> {t("logout")}
      </button>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <MessageListener userId={userId} />
      <aside className="sticky top-0 hidden h-screen border-r border-line bg-surface lg:block">
        <Sidebar />
      </aside>

      {open && (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <button aria-label={t("closeMenu")} className="fade-in absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 max-w-[85vw] border-r border-line bg-surface shadow-2xl"
            style={{ animation: "page-in 0.2s ease-out" }}>
            <button aria-label={t("closeMenu")} onClick={() => setOpen(false)}
              className="absolute right-2 top-3 flex h-10 w-10 items-center justify-center rounded text-muted hover:text-fg">
              <X size={20} />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} footer={drawerFooter} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-bg/95 px-3 pt-[env(safe-area-inset-top)] backdrop-blur sm:gap-3 sm:px-8">
          <button aria-label={t("openMenu")} onClick={() => setOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded text-muted hover:text-fg lg:hidden">
            <Menu size={21} />
          </button>
          <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
            <ShieldCheck size={20} className="text-accent" strokeWidth={1.75} />
            <span className="font-semibold tracking-tight">SafeBox</span>
          </Link>
          <form action="/files" role="search" className="relative hidden max-w-xs flex-1 lg:block">
            <span className="sr-only">{t("search")}</span>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input type="search" name="q" placeholder={t("searchFile")}
              className="h-9 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-[13.5px] placeholder:text-muted focus:border-accent focus:outline-none" />
          </form>
          <div className="ml-auto flex items-center gap-2">
            <UserBell />
            <div className="hidden lg:block"><Preferences /></div>
            <div className="hidden lg:block"><UploadButton /></div>
            <Link href="/settings" title={email} aria-label={t("nav_settings")}><Avatar src={avatar} label={email} /></Link>
            <button aria-label={t("logout")} title={t("logout")} onClick={logout}
              className="hidden h-9 w-9 items-center justify-center rounded text-muted hover:text-fg lg:flex">
              <LogOut size={17} />
            </button>
          </div>
        </header>
        <main key={pathname} className="page-in w-full flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:px-8 lg:pb-7 lg:pt-7">
          {children}
        </main>
      </div>

      <BottomNav onMore={() => setOpen(true)} />
    </div>
  );
}
