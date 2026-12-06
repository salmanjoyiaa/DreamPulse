"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CommandPalette } from "./command-palette";
import { PulseLogo } from "./pulse-logo";

type NavItem = { href: string; label: string; badge?: string; active?: boolean };
type NavGroup = { title: string; items: NavItem[] };

export function DashboardShell({
  brand,
  workspace,
  groups,
  profile,
  breadcrumb,
  actions,
  children,
  planBadge,
  role,
  seats,
}: {
  brand: string;
  workspace: string;
  groups: NavGroup[];
  profile: { name: string; role: string };
  breadcrumb: string;
  actions?: ReactNode;
  children: ReactNode;
  planBadge?: string;
  role?: string | null;
  seats?: { used: number; limit: number; planLabel?: string } | null;
}) {
  const seatPct =
    seats && seats.limit > 0 ? Math.min(100, Math.round((seats.used / seats.limit) * 100)) : 0;

  return (
    <div className="grid min-h-screen grid-cols-[var(--dp-sidebar-width,248px)_1fr] bg-[color:var(--bg)] text-[color:var(--ink)]">
      <aside className="flex flex-col border-r border-[color:var(--line)] bg-[color:var(--dp-bg-secondary,#151310)] px-4 py-5">
        <div className="mb-5 flex items-center gap-2.5">
          <PulseLogo size={28} />
          <div>
            <p className="text-sm font-semibold tracking-tight">{brand}</p>
            <p className="text-xs text-[color:var(--muted)]">{workspace}</p>
          </div>
        </div>
        {planBadge && !seats ? (
          <div className="mb-5 rounded-lg border border-[color:var(--line)] bg-[color:var(--surface,#211e1a)] px-3 py-2 text-xs uppercase tracking-wider text-[color:var(--pulse)]">
            {planBadge}
          </div>
        ) : null}
        <nav className="flex-1 space-y-5 overflow-y-auto">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-2 px-2 text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted)]">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <Link
                    key={`${group.title}-${item.label}-${item.href}`}
                    href={item.href}
                    className={`flex items-center justify-between rounded-md px-2 py-1.5 text-sm transition ${
                      item.active
                        ? "border border-[color:var(--pulse)]/35 bg-[color:var(--pulse)]/10 text-white"
                        : "text-[#cfcfcf] hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.badge ? (
                      <span className="rounded-full bg-[color:var(--pulse)]/20 px-1.5 text-[11px] text-[color:var(--pulse)]">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
        {seats ? (
          <div className="mb-3 rounded-lg border border-[color:var(--line)] bg-[color:var(--surface,#211e1a)] px-3 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="capitalize text-[color:var(--pulse)]">
                {seats.planLabel || planBadge || "Plan"}
              </span>
              <span className="text-[color:var(--green)]">Active</span>
            </div>
            <p className="mt-2 text-xs text-[color:var(--muted)]">
              {seats.used} of {seats.limit} seats used
            </p>
            <div className="mt-2 h-1.5 rounded bg-white/10">
              <div className="h-1.5 rounded bg-[color:var(--pulse)]" style={{ width: `${seatPct}%` }} />
            </div>
          </div>
        ) : null}
        <div className="border-t border-[color:var(--line)] pt-4">
          <p className="text-sm font-medium">{profile.name}</p>
          <p className="text-xs text-[color:var(--muted)]">{profile.role}</p>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-[color:var(--line)] px-6 py-3">
          <p className="text-sm text-[color:var(--muted)]">{breadcrumb}</p>
          <div className="flex items-center gap-3">
            <CommandPalette role={role || profile.role} />
            {actions}
          </div>
        </header>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
