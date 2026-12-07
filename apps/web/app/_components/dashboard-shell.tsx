"use client";

import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { CommandPalette } from "./command-palette";
import { PulseLogo } from "./pulse-logo";

type NavItem = { href: string; label: string; badge?: string; active?: boolean };
type NavGroup = { title: string; items: NavItem[] };

function SidebarBody({
  brand,
  workspace,
  groups,
  profile,
  planBadge,
  seats,
  seatPct,
  initials,
  onNavigate,
}: {
  brand: string;
  workspace: string;
  groups: NavGroup[];
  profile: { name: string; role: string };
  planBadge?: string;
  seats?: { used: number; limit: number; planLabel?: string } | null;
  seatPct: number;
  initials: string;
  onNavigate?: () => void;
}) {
  return (
    <>
      <div className="mb-6 flex items-center gap-3 px-1.5">
        <PulseLogo size={30} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight">{brand}</p>
          <p className="truncate text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted)]">
            {workspace}
          </p>
        </div>
      </div>

      {planBadge && !seats ? (
        <div className="mb-4 rounded-xl border border-[color:var(--line)] bg-[color:var(--surface,#211e1a)] px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-[color:var(--pulse)]">
          {planBadge}
        </div>
      ) : null}

      <nav className="shell-nav-scroll flex-1 space-y-5 overflow-y-auto pr-1">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[color:var(--muted)]">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <Link
                  key={`${group.title}-${item.label}-${item.href}`}
                  href={item.href}
                  onClick={onNavigate}
                  className={`group flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition-colors duration-200 ${
                    item.active
                      ? "bg-[color:var(--pulse)]/12 text-white shadow-[inset_2px_0_0_0_var(--pulse)]"
                      : "text-[color:var(--nav-muted)] hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span className="rounded-full bg-[color:var(--pulse)]/20 px-1.5 py-0.5 text-[10px] font-medium tabular text-[color:var(--pulse)]">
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
        <div className="mb-3 rounded-xl border border-[color:var(--line)] bg-[color:var(--surface,#211e1a)] px-3.5 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="capitalize text-[color:var(--pulse)]">
              {seats.planLabel || planBadge || "Plan"}
            </span>
            <span className="live-badge !px-2 !py-0.5 !text-[10px]">
              <span className="pulse-dot !h-1.5 !w-1.5" />
              Active
            </span>
          </div>
          <p className="mt-2.5 text-xs text-[color:var(--muted)]">
            <span className="tabular text-[color:var(--ink)]">{seats.used}</span> of {seats.limit} seats used
          </p>
          <div className="meter mt-2.5">
            <span style={{ width: `${seatPct}%` }} />
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border border-[color:var(--line)] bg-black/20 px-3 py-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-[color:var(--pulse)]/15 text-xs font-semibold text-[color:var(--pulse)]">
            {initials || "DP"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{profile.name}</p>
            <p className="truncate text-[11px] capitalize text-[color:var(--muted)]">{profile.role}</p>
          </div>
        </div>
      </div>
    </>
  );
}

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
  const [navOpen, setNavOpen] = useState(false);
  const titleId = useId();
  const seatPct =
    seats && seats.limit > 0 ? Math.min(100, Math.round((seats.used / seats.limit) * 100)) : 0;
  const initials = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    function onMq() {
      if (mq.matches) setNavOpen(false);
    }
    mq.addEventListener("change", onMq);
    return () => mq.removeEventListener("change", onMq);
  }, []);

  useEffect(() => {
    if (!navOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setNavOpen(false);
    }
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [navOpen]);

  const sidebarProps = {
    brand,
    workspace,
    groups,
    profile,
    planBadge,
    seats,
    seatPct,
    initials,
  };

  return (
    <div className="shell-layout">
      <aside className="shell-aside-desktop sticky top-0 h-screen flex-col border-r border-[color:var(--line)] bg-[color:var(--dp-bg-secondary,#151310)] px-3.5 py-5">
        <SidebarBody {...sidebarProps} />
      </aside>

      {navOpen ? (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-labelledby={titleId}>
          <button
            type="button"
            className="absolute inset-0 cursor-pointer bg-black/60 backdrop-blur-sm"
            aria-label="Close navigation"
            onClick={() => setNavOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(100%,280px)] flex-col border-r border-[color:var(--line)] bg-[color:var(--dp-bg-secondary,#151310)] px-3.5 py-5 shadow-2xl">
            <div className="mb-2 flex items-center justify-between px-1">
              <p id={titleId} className="text-xs uppercase tracking-[0.14em] text-[color:var(--muted)]">
                Menu
              </p>
              <button
                type="button"
                className="btn-ghost h-8 px-2.5 text-xs"
                onClick={() => setNavOpen(false)}
              >
                Close
              </button>
            </div>
            <SidebarBody {...sidebarProps} onNavigate={() => setNavOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="shell-main-wash min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[color:var(--line)]/80 bg-[color:var(--bg)]/75 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              className="shell-menu-btn btn-ghost h-9 px-2.5"
              aria-label="Open navigation"
              aria-expanded={navOpen}
              onClick={() => setNavOpen(true)}
            >
              <span className="flex flex-col gap-1" aria-hidden>
                <span className="block h-0.5 w-4 bg-current" />
                <span className="block h-0.5 w-4 bg-current" />
                <span className="block h-0.5 w-4 bg-current" />
              </span>
            </button>
            <p className="truncate text-sm text-[color:var(--muted)]">{breadcrumb}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <CommandPalette role={role || profile.role} />
            {actions}
          </div>
        </header>
        <div className="px-4 py-5 sm:px-6 sm:py-6">{children}</div>
      </div>
    </div>
  );
}
