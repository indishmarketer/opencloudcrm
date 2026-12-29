"use client";

import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Compass,
  Cpu,
  Globe,
  GraduationCap,
  HardDrive,
  LogIn,
  Mail,
  MessageCircle,
  PenTool,
  PlusCircle,
  Scale,
  Server,
  Star,
  Terminal,
  UserPlus,
  Wrench,
} from "lucide-react";

/** Maps a navigation link href/label to a clean Lucide icon for the desktop mega-menu. */
export default function NavItemIcon({ href, label }: { href: string; label: string }) {
  const path = href.toLowerCase();
  const title = label.toLowerCase();
  const cls = "h-4 w-4";

  if (path.startsWith("/login")) return <LogIn className={cls} aria-hidden="true" />;
  if (path.startsWith("/signup")) return <UserPlus className={cls} aria-hidden="true" />;
  if (path.startsWith("/tools/submit")) return <PlusCircle className={cls} aria-hidden="true" />;
  if (path.startsWith("/tools")) return <Wrench className={cls} aria-hidden="true" />;
  if (path.startsWith("/servers/vps")) return <Server className={cls} aria-hidden="true" />;
  if (path.startsWith("/servers/gpu")) return <Cpu className={cls} aria-hidden="true" />;
  if (path.startsWith("/servers/providers")) return <Globe className={cls} aria-hidden="true" />;
  if (path.startsWith("/servers/methodology")) return <Scale className={cls} aria-hidden="true" />;
  if (path.startsWith("/servers")) return <HardDrive className={cls} aria-hidden="true" />;
  if (path.startsWith("/guides")) return <Terminal className={cls} aria-hidden="true" />;
  if (path.startsWith("/courses")) return <GraduationCap className={cls} aria-hidden="true" />;
  if (path.startsWith("/blog")) return <BookOpen className={cls} aria-hidden="true" />;
  if (path.startsWith("/newsletter")) return <Mail className={cls} aria-hidden="true" />;
  if (path.startsWith("/book")) return <Calendar className={cls} aria-hidden="true" />;
  if (path.startsWith("/apply-to-write")) return <PenTool className={cls} aria-hidden="true" />;
  if (path.startsWith("/about")) return <Compass className={cls} aria-hidden="true" />;
  if (path.startsWith("/reviews")) return <Star className={cls} aria-hidden="true" />;
  if (path.startsWith("/contact")) return <MessageCircle className={cls} aria-hidden="true" />;
  if (title.includes("server")) return <Server className={cls} aria-hidden="true" />;

  return <ArrowUpRight className={cls} aria-hidden="true" />;
}
