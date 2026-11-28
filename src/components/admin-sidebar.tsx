"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Home, BookOpen, LogOut, FileText, Megaphone, MessageSquare, BellRing, IndianRupee, ExternalLink, CalendarClock, ShieldCheck, Users, MoreHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminSummary } from "@/lib/admin-summary";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./ui/sheet";

type Badge = "todos" | "waiting" | "reqs";
type NavItem = { href: string; label: string; icon: React.ElementType; badge?: Badge };

const groups: { title: string; links: NavItem[] }[] = [
  { title: "", links: [{ href: "/admin/dashboard", label: "Today", icon: Home, badge: "todos" }] },
  {
    title: "Students",
    links: [
      { href: "/admin/payments", label: "Payments", icon: IndianRupee },
      { href: "/admin/waitlist", label: "Waitlist", icon: BellRing, badge: "waiting" },
      { href: "/admin/personal", label: "1:1 requests", icon: CalendarClock, badge: "reqs" },
      { href: "/admin/privacy", label: "Data requests", icon: ShieldCheck },
    ],
  },
  {
    title: "Website",
    links: [
      { href: "/admin/courses", label: "Courses & batches", icon: BookOpen },
      { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
      { href: "/admin/blog", label: "Wisdom articles", icon: FileText },
      { href: "/admin/testimonies", label: "Student reviews", icon: MessageSquare },
    ],
  },
];

function useBadges(): Record<Badge, number> {
  const s = useAdminSummary();
  return { todos: s.todos.length, waiting: s.waiting.length, reqs: s.newReqs };
}

function useSignOut() {
  const router = useRouter();
  return async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" });
    } catch (err) {
      console.error("Logout request failed:", err);
    } finally {
      router.push("/");
    }
  };
}

function Brand() {
  return (
    <div className="adm-brand">
      <span className="adm-om" aria-hidden>ॐ</span>
      <div><b>Mantra Academy</b><small>Admin</small></div>
    </div>
  );
}

function NavList({ onPick }: { onPick?: () => void }) {
  const pathname = usePathname();
  const signOut = useSignOut();
  const badges = useBadges();
  return (
    <div className="adm-nav">
      <nav aria-label="Admin">
        {groups.map((g) => (
          <div key={g.title || "top"} className="adm-group">
            {g.title && <div className="adm-gt">{g.title}</div>}
            {g.links.map(({ href, label, icon: Icon, badge }) => {
              const n = badge ? badges[badge] : 0;
              const on = pathname.startsWith(href);
              return (
                <Link key={href} href={href} onClick={onPick} className={cn("adm-link", on && "on")} aria-current={on ? "page" : undefined}>
                  <Icon className="h-[18px] w-[18px]" aria-hidden />{label}
                  {n > 0 && <span className="adm-badge" aria-label={`${n} need attention`}>{n}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="adm-nav-foot">
        <a className="adm-link" href="/" target="_blank" rel="noopener noreferrer"><ExternalLink className="h-[18px] w-[18px]" aria-hidden />View website</a>
        <button type="button" className="adm-link out" onClick={signOut}><LogOut className="h-[18px] w-[18px]" aria-hidden />Sign out</button>
      </div>
    </div>
  );
}

/** Desktop: fixed left sidebar. */
export function AdminSidebar() {
  return (
    <aside className="adm-side hidden md:flex">
      <Brand />
      <NavList />
    </aside>
  );
}

const TABS: { href: string; label: string; icon: React.ElementType; match: string[] }[] = [
  { href: "/admin/dashboard", label: "Today", icon: Home, match: ["/admin/dashboard"] },
  { href: "/admin/payments", label: "Students", icon: Users, match: ["/admin/payments", "/admin/waitlist", "/admin/personal", "/admin/privacy"] },
  { href: "/admin/courses", label: "Courses", icon: BookOpen, match: ["/admin/courses"] },
];

/** Phone: top bar with the page name, and a tab bar at the bottom. */
export function AdminTopbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const badges = useBadges();
  const current = groups.flatMap((g) => g.links).find((l) => pathname.startsWith(l.href));
  const inTabs = TABS.some((t) => t.match.some((m) => pathname.startsWith(m)));
  return (
    <>
      <div className="adm-top md:hidden">
        <span className="adm-om" aria-hidden>ॐ</span>
        <span className="adm-top-title">{current?.label || "Admin"}</span>
        <a className="adm-top-site" href="/" target="_blank" rel="noopener noreferrer" aria-label="View website"><ExternalLink className="h-5 w-5" /></a>
      </div>
      <nav className="adm-tabs md:hidden" aria-label="Admin sections">
        {TABS.map(({ href, label, icon: Icon, match }) => {
          const on = match.some((m) => pathname.startsWith(m));
          const n = label === "Today" ? badges.todos : label === "Students" ? badges.waiting + badges.reqs : 0;
          return (
            <Link key={href} href={href} className={cn("adm-tab", on && "on")} aria-current={on ? "page" : undefined}>
              <span className="ic"><Icon className="h-[22px] w-[22px]" aria-hidden />{n > 0 && <span className="adm-badge">{n}</span>}</span>{label}
            </Link>
          );
        })}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button type="button" className={cn("adm-tab", !inTabs && "on")} aria-label="Open admin menu">
              <span className="ic"><MoreHorizontal className="h-[22px] w-[22px]" aria-hidden /></span>More
            </button>
          </SheetTrigger>
          <SheetContent side="left" className="adm-sheet w-[82vw] max-w-xs p-0">
            <SheetTitle className="sr-only">Admin menu</SheetTitle>
            <Brand />
            <NavList onPick={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </nav>
    </>
  );
}
