import {
  LayoutDashboard, Files, FileText, Music, Image as ImageIcon, Video,
  Lock, Star, Trash2, History, Settings, Share2, MessageSquare, MessageSquarePlus, Users, UsersRound, type LucideIcon,
} from "lucide-react";
import type { Key } from "@/lib/i18n";

export type NavItem = { href: string; key: Key; icon: LucideIcon };

export const mainNav: NavItem[] = [
  { href: "/dashboard", key: "nav_dashboard", icon: LayoutDashboard },
  { href: "/files", key: "nav_files", icon: Files },
  { href: "/documents", key: "nav_documents", icon: FileText },
  { href: "/music", key: "nav_music", icon: Music },
  { href: "/images", key: "nav_images", icon: ImageIcon },
  { href: "/videos", key: "nav_videos", icon: Video },
  { href: "/messages", key: "nav_messages", icon: MessageSquare },
  { href: "/friends", key: "nav_friends", icon: Users },
  { href: "/groups", key: "nav_groups", icon: UsersRound },
  { href: "/vault", key: "nav_vault", icon: Lock },
];

export const secondaryNav: NavItem[] = [
  { href: "/favorites", key: "nav_favorites", icon: Star },
  { href: "/shares", key: "nav_shares", icon: Share2 },
  { href: "/trash", key: "nav_trash", icon: Trash2 },
  { href: "/activity", key: "nav_activity", icon: History },
  { href: "/feedback", key: "nav_feedback", icon: MessageSquarePlus },
  { href: "/settings", key: "nav_settings", icon: Settings },
];
