"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import {
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Palette,
  ScrollText,
  Settings,
  Users,
} from "lucide-react";
import { adminApiFetch } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";
import { getToken, logoutAndRedirectToLogin } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { LoadingIndicator } from "@/components/loading-indicator";
import { DownloadQueuePanel } from "@/components/download-queue-panel";
import { Button } from "@/components/ui/button";

const links = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/organizers", label: "Organizers", icon: Users },
  { href: "/admin/events", label: "Events", icon: CalendarDays },
  { href: "/admin/plans", label: "Plans", icon: CreditCard },
  { href: "/admin/themes", label: "Themes", icon: Palette },
  { href: "/admin/logs", label: "System logs", icon: ScrollText },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

type AdminSession = {
  admin: {
    id: string;
    email: string;
    name: string | null;
  };
};

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [email, setEmail] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const guard = async () => {
      if (!getToken()) {
        logoutAndRedirectToLogin();
        return;
      }

      try {
        const session = await adminApiFetch<AdminSession>("/admin/session");
        if (cancelled) return;
        setEmail(session.admin.email);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) {
          setDenied(true);
          return;
        }
        if (err instanceof ApiError && err.status === 401) return;
        setSessionError(
          "Could not verify admin access. Check that the API is running, then refresh."
        );
      }
    };

    void guard();
    return () => {
      cancelled = true;
    };
  }, []);

  if (sessionError) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4 text-sm text-muted-foreground">
        {sessionError}
      </div>
    );
  }

  if (denied) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-3 px-6">
        <h1 className="font-heading text-2xl text-foreground">Admin access required</h1>
        <p className="text-sm text-muted-foreground">
          This account is not on the admin allowlist. Add its email to{" "}
          <span className="font-medium text-foreground">ADMIN_EMAILS</span> on the
          API, then sign in again.
        </p>
        <Button variant="outline" onClick={() => logoutAndRedirectToLogin()}>
          Sign out
        </Button>
      </div>
    );
  }

  if (!email) {
    return (
      <LoadingIndicator label="Checking admin access…" className="min-h-dvh px-4" />
    );
  }

  return (
    <div className="min-h-dvh bg-muted/40">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col border-r bg-background md:flex">
        <div className="px-4 py-5">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Superadmin
          </p>
          <p className="mt-1 truncate text-sm font-medium">{email}</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          {links.map((link) => (
            <NavItem key={link.href} {...link} active={isActive(pathname, link.href)} />
          ))}
        </nav>
        <div className="p-3">
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={() => logoutAndRedirectToLogin()}
          >
            <LogOut />
            Sign out
          </Button>
        </div>
      </aside>

      <div className="md:pl-56">
        <nav className="flex gap-1 overflow-x-auto border-b bg-background px-3 py-2 md:hidden">
          {links.map((link) => (
            <NavItem
              key={link.href}
              {...link}
              compact
              active={isActive(pathname, link.href)}
            />
          ))}
        </nav>
        <main className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
          {children}
        </main>
      </div>
      <DownloadQueuePanel />
    </div>
  );
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
  compact = false,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  active: boolean;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
        active && "bg-muted font-medium text-foreground",
        compact && "shrink-0"
      )}
    >
      <Icon className="size-4" />
      {label}
    </Link>
  );
}
