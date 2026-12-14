"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  ScrollText,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { getPublicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";

export interface SidebarNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const MAIN_SIDEBAR_ITEMS: SidebarNavItem[] = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Users", href: "/users", icon: Users },
  { label: "Groups", href: "/groups", icon: Shield },
  { label: "Departments", href: "/departments", icon: Building2 },
  { label: "Roles & Permissions", href: "/roles", icon: KeyRound },
  { label: "Active Directory", href: "/active-directory", icon: Server },
  { label: "Security Policies", href: "/policies", icon: ShieldCheck },
  { label: "Audit Logs", href: "/audit-logs", icon: ScrollText },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const pathname = usePathname();
  const env = getPublicEnv();
  const { user, logout } = useAuth();

  const currentNav =
    MAIN_SIDEBAR_ITEMS.find((item) =>
      item.href === "/"
        ? pathname === "/"
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) ?? MAIN_SIDEBAR_ITEMS[0];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#060b18]">
      <div className="flex min-h-0 flex-1 flex-col">
        <Link
          href="/"
          onClick={() => setMobileNavOpen(false)}
          className="flex items-center gap-3 border-b border-border/80 px-5 py-4 transition-colors hover:bg-secondary/30"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 ring-1 ring-sky-400/35">
            <Building2 className="h-5 w-5 text-sky-400" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-wide text-foreground">
              ORIFTECH
            </p>
            <p className="truncate text-xs text-muted-foreground">
              AD Manager IAM
            </p>
          </div>
        </Link>

        <nav
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
          aria-label="Main Sidebar"
        >
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/75">
            IAM Administration
          </p>
          {MAIN_SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                  isActive
                    ? "bg-sky-500/15 font-medium text-sky-300 ring-1 ring-sky-500/30"
                    : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive ? "text-sky-400" : "text-muted-foreground"
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border/80 p-4">
        <div className="rounded-lg border border-border/80 bg-card/60 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Lock className="h-3.5 w-3.5 text-sky-400" />
            <span>Zero-Secret Frontend</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {env.appEnv === "demo"
              ? "Demo UI preview active. Real AD binds run strictly on FastAPI."
              : "Production profile active. No secrets stored in browser."}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background bg-midnight-grid">
      {/* Desktop Fixed Dark Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border/80 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-72 border-r border-border bg-[#060b18]">
            <div className="absolute right-3 top-3.5 z-20">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Layout */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border/80 bg-[#070d1f]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold tracking-tight text-foreground sm:text-base">
                  {env.appName}
                </span>
                <span className="hidden text-muted-foreground/60 sm:inline">
                  /
                </span>
                <span className="hidden truncate text-sm font-medium text-sky-300 sm:inline">
                  {currentNav.label}
                </span>
              </div>
              <p className="hidden truncate text-xs text-muted-foreground md:block">
                Enterprise Corporate Identity &amp; Active Directory Control Plane
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge
              variant={env.appEnv === "production" ? "success" : "warning"}
              className="uppercase tracking-wider"
            >
              {env.appEnv === "demo" ? "Demo Mode" : "Production"}
            </Badge>
            <Badge variant="outline" className="hidden sm:inline-flex">
              UI v0.2
            </Badge>
            {user && (
              <div className="ml-2 hidden items-center gap-2 sm:flex">
                <div className="text-right">
                  <p className="text-xs font-medium leading-tight text-foreground">
                    {user.display_name}
                  </p>
                  <p className="text-[11px] leading-tight text-muted-foreground">
                    @{user.username}
                    {user.role_name ? ` • ${user.role_name}` : ""}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => void logout()}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
