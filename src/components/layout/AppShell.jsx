"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  BookOpen,
  FileQuestion,
  Landmark,
  Sparkles,
  Search,
  RotateCcw,
  ShieldCheck,
  Settings,
  Sun,
  Moon,
  LogIn,
  LogOut,
  Menu,
  X,
  Flame,
  GraduationCap,
} from "lucide-react";
import { useApp } from "@/components/providers/Providers";
import { Badge, Button } from "@/components/ui/Primitives";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/books", label: "Book Chapters", icon: BookOpen },
  { href: "/book-questions", label: "Book Q&A", icon: FileQuestion },
  { href: "/pyqs", label: "BD Exam PYQs", icon: Landmark },
  { href: "/additional-vocab", label: "Additional Vocab", icon: Sparkles },
  { href: "/search", label: "Search & Filter", icon: Search },
  { href: "/revision", label: "SM-2 Revision", icon: RotateCcw },
  { href: "/audit", label: "Coverage Audit", icon: ShieldCheck },
  { href: "/admin", label: "Admin Studio", icon: Settings, adminHint: true },
];

export function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme, user, authenticated, logout } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const isCompactStudyRoute = pathname.startsWith("/learn/") || pathname === "/revision";

  function handleQuickSearch(e) {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-30">
        <div className="h-14 px-5 flex items-center gap-3 border-b border-slate-200 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm tracking-tight truncate">BD Vocab Master</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              BCS • Govt • Bank Prep
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.adminHint && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                    Admin
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{user?.name || "Demo Candidate"}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {authenticated ? `${user?.role?.toUpperCase()} Account` : "Guest Demo Mode"}
              </p>
            </div>
            {authenticated ? (
              <button
                onClick={logout}
                title="Sign Out"
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <Link
                href="/login"
                className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                title="Sign In"
              >
                <LogIn className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link href="/" className="font-bold text-sm tracking-tight">
              BD Vocab Master
            </Link>
          </div>

          <form onSubmit={handleQuickSearch} className="flex-1 max-w-md hidden sm:flex">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search English word, বাংলা অর্থ, synonym, bank, year..."
                className="w-full pl-9 pr-4 py-1.5 text-sm rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 outline-none transition"
              />
            </div>
          </form>

          <div className="flex items-center gap-2">
            <Link href="/revision" className="hidden md:inline-flex">
              <Badge color="amber" className="py-1 px-3">
                <Flame className="w-3.5 h-3.5" /> Study Hub
              </Badge>
            </Link>
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {theme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
            {!authenticated && (
              <Link href="/login">
                <Button size="sm" variant="primary">
                  <LogIn className="w-3.5 h-3.5" /> Sign In
                </Button>
              </Link>
            )}
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 top-14 z-40 bg-white dark:bg-slate-900 p-4 overflow-y-auto space-y-3">
            <form onSubmit={handleQuickSearch} className="flex gap-2">
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search word, বাংলা, bank..."
                className="flex-1 px-3 py-2 text-sm rounded-xl bg-slate-100 dark:bg-slate-800 outline-none"
              />
              <Button type="submit" size="sm">
                Search
              </Button>
            </form>
            <div className="grid grid-cols-1 gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        <main
          className={`flex-1 max-w-7xl w-full mx-auto ${
            isCompactStudyRoute
              ? "px-4 pt-2.5 pb-24 sm:px-6 sm:pt-3 lg:px-8 lg:pt-3.5 lg:pb-8"
              : "p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10"
          }`}
        >
          {children}
        </main>

        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-20 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-2">
          {[
            { href: "/", label: "Home", icon: LayoutDashboard },
            { href: "/books", label: "Book", icon: BookOpen },
            { href: "/pyqs", label: "PYQs", icon: Landmark },
            { href: "/search", label: "Search", icon: Search },
            { href: "/revision", label: "Revise", icon: RotateCcw },
          ].map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 text-[11px] font-medium px-2 py-1 rounded-lg ${
                  active ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
