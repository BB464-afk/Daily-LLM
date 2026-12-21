"use client";

import {
  Bookmark,
  ChevronDown,
  FlaskConical,
  LogOut,
  Newspaper,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { AuthorizedUser } from "@/lib/auth";
import type { DataSourceMode } from "@/lib/types";
import { BrandMark } from "./BrandMark";
import { PreferencesProvider, usePreferences } from "./PreferencesProvider";
import { ThemeToggle } from "./ThemeToggle";

interface AppShellProps {
  user: AuthorizedUser;
  dataMode: DataSourceMode;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/today", label: "Today", icon: Sparkles },
  { href: "/news", label: "All news", icon: Newspaper },
  { href: "/saved", label: "Saved", icon: Bookmark },
] as const;

function UserMenu({ user }: { user: AuthorizedUser }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  async function handleAdminRefresh() {
    setRefreshing(true);
    setRefreshNote(null);
    try {
      const res = await fetch("/api/admin/refresh", { method: "POST" });
      if (!res.ok) {
        setRefreshNote("Could not refresh right now.");
        return;
      }
      const data = (await res.json()) as { newsCount?: number; mode?: string };
      setRefreshNote(
        `Refreshed (${data.newsCount ?? 0} published items, ${data.mode ?? "unknown"}).`,
      );
      router.refresh();
    } catch {
      setRefreshNote("Network error while refreshing.");
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const initials = (user.name || user.email)
    .split(/[\s.@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-hairline bg-surface px-1.5 pr-2 text-sm text-ink transition-colors hover-surface"
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.image}
            alt=""
            width={24}
            height={24}
            className="h-6 w-6 rounded-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--hb-navy-deep)] text-[0.68rem] font-semibold text-white"
          >
            {initials || "HB"}
          </span>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 text-ink-muted transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-72 rounded-lg border border-hairline bg-surface p-3.5 shadow-[var(--shadow-card)]"
        >
          <div className="border-b border-hairline pb-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-medium text-ink">{user.name}</p>
              {user.role === "admin" && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--hb-navy-deep)] px-2 py-0.5 text-[0.68rem] font-medium text-white">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Admin
                </span>
              )}
            </div>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
            {user.isDemo && (
              <span className="mt-2 inline-flex items-center gap-1 rounded bg-[var(--demo-bg)] px-2 py-0.5 text-[0.7rem] font-medium text-[var(--demo-ink)]">
                Local Demo Data
              </span>
            )}
          </div>

          {user.role === "admin" && (
            <div className="border-b border-hairline py-3">
              <p className="mb-2 text-[0.72rem] font-medium uppercase tracking-wider text-ink-muted">
                Admin controls
              </p>
              <button
                type="button"
                onClick={handleAdminRefresh}
                disabled={refreshing}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-hairline bg-subtle px-3 py-1.5 text-xs font-medium text-ink transition-colors hover-surface disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>
                  {refreshing ? "Refreshing cache…" : "Refresh sheet cache"}
                </span>
              </button>
              {refreshNote && (
                <p className="mt-1.5 text-[0.7rem] text-accent-blue">
                  {refreshNote}
                </p>
              )}
            </div>
          )}

          <div className="border-b border-hairline py-3">
            <p className="mb-2 text-[0.72rem] font-medium uppercase tracking-wider text-ink-muted">
              Appearance
            </p>
            <ThemeToggle variant="segmented" />
          </div>

          <p className="py-2.5 text-[0.72rem] leading-relaxed text-ink-muted">
            Bookmarks and reading progress are stored only on this browser for
            your account and do not sync across devices.
          </p>

          <button
            type="button"
            role="menuitem"
            onClick={() => signOut({ callbackUrl: "/sign-in" })}
            className="mt-1 flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm font-medium text-accent-brand transition-colors hover-surface"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
}

function AppShellInner({ user, dataMode, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { savedIds, hydrated } = usePreferences();

  // Global keyboard shortcut: press "/" outside inputs to jump to repository search
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (pathname === "/news") {
        const searchInput = document.getElementById("hb-news-search");
        if (searchInput) {
          event.preventDefault();
          searchInput.focus();
        }
        return;
      }
      event.preventDefault();
      router.push("/news?focus=1");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pathname, router]);

  const isNavActive = (href: string) => {
    if (href === "/today") return pathname === "/today" || pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex min-h-svh flex-col bg-canvas">
      {/* Explicit Local Development Demo Banner */}
      {dataMode === "demo" && (
        <div
          role="status"
          className="hb-demo-banner px-4 py-1.5 text-center text-xs font-medium"
        >
          <span className="inline-flex items-center gap-1.5">
            <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              <strong>Local development demo mode:</strong> Showing fictional
              sample records. Never treated as verified live news.
            </span>
          </span>
        </div>
      )}

      {/* Compact single-row editorial masthead */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-header backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-6 lg:gap-8">
            <BrandMark size="compact" />

            {/* Desktop primary navigation — strictly 3 items */}
            <nav aria-label="Primary" className="hidden md:block">
              <ul className="flex items-center gap-1">
                {NAV_ITEMS.map(({ href, label }) => {
                  const active = isNavActive(href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        className={`relative inline-flex h-15 items-center gap-1.5 px-3 text-sm font-medium transition-colors ${
                          active
                            ? "text-ink"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        <span>{label}</span>
                        {href === "/saved" && hydrated && savedIds.length > 0 && (
                          <span className="rounded-full bg-subtle px-1.5 py-0.5 text-[0.7rem] font-medium tabular-nums text-ink-secondary">
                            {savedIds.length}
                          </span>
                        )}
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-t-sm bg-[var(--hb-crimson)]"
                          />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/news?focus=1"
              aria-label="Search all news"
              className="inline-flex h-9 items-center gap-2 rounded-md border border-transparent px-2.5 text-sm text-ink-secondary transition-colors hover-surface hover:text-ink sm:border-hairline sm:bg-surface sm:px-3"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline text-ink-muted">Search</span>
              <kbd className="hidden lg:inline rounded border border-hairline bg-subtle px-1.5 py-0.5 text-[0.68rem] font-sans text-ink-muted">
                /
              </kbd>
            </Link>

            <ThemeToggle variant="compact" />
            <UserMenu user={user} />
          </div>
        </div>
      </header>

      {/* Main content area */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 pb-20 md:pb-10 focus:outline-none"
      >
        {children}
      </main>

      {/* Subtle editorial footer */}
      <footer className="hidden border-t border-hairline bg-canvas md:block">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-6 py-4 text-xs text-ink-muted lg:px-8">
          <p>
            <span className="font-editorial font-bold text-ink-secondary">
              HB Pulse
            </span>{" "}
            · Stay informed. Think ahead. · Internal publication for Hidden
            Brains
          </p>
          <p>Times shown in IST (Asia/Kolkata)</p>
        </div>
      </footer>

      {/* Mobile bottom tab navigation — strictly 3 primary items */}
      <nav
        aria-label="Mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-header backdrop-blur-md md:hidden"
      >
        <ul className="grid grid-cols-3">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isNavActive(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[0.72rem] font-medium transition-colors ${
                    active ? "text-ink" : "text-ink-muted"
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-6 top-0 h-[2px] rounded-b-sm bg-[var(--hb-crimson)]"
                    />
                  )}
                  <span className="relative">
                    <Icon className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
                    {href === "/saved" && hydrated && savedIds.length > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute -right-2 -top-1 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--hb-crimson)] px-1 text-[0.6rem] font-bold leading-none text-white"
                      >
                        {savedIds.length}
                      </span>
                    )}
                  </span>
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export function AppShell(props: AppShellProps) {
  return (
    <PreferencesProvider userEmail={props.user.email}>
      <AppShellInner {...props} />
    </PreferencesProvider>
  );
}
