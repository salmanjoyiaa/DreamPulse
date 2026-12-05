import Link from "next/link";
import type { ReactNode } from "react";

type NavItem = { href: string; label: string; badge?: string };
type NavGroup = { title: string; items: NavItem[] };

export function DashboardShell({
  brand,
  workspace,
  groups,
  profile,
  breadcrumb,
  actions,
  children,
}: {
  brand: string;
  workspace: string;
  groups: NavGroup[];
  profile: { name: string; role: string };
  breadcrumb: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen grid-cols-[240px_1fr] bg-[color:var(--bg)] text-[color:var(--ink)]">
      <aside className="border-r border-[color:var(--line)] bg-[#101010] px-4 py-5">
        <div className="mb-5 flex items-center gap-2">
          <span className="pulse-dot" />
          <div>
            <p className="text-sm font-semibold tracking-tight">{brand}</p>
            <p className="text-xs text-[color:var(--muted)]">{workspace}</p>
          </div>
        </div>
        <div className="mb-5 rounded-lg border border-[color:var(--line)] bg-[#151515] px-3 py-2 text-sm">{workspace}</div>
        <nav className="space-y-5">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-2 px-2 text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted)]">{group.title}</p>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <Link
                    key={`${group.title}-${item.label}-${item.href}`}
                    href={item.href}
                    className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm text-[#cfcfcf] transition hover:bg-white/5 hover:text-white"
                  >
                    <span>{item.label}</span>
                    {item.badge ? (
                      <span className="rounded-full bg-[color:var(--pulse)]/20 px-1.5 text-[11px] text-[color:var(--pulse)]">{item.badge}</span>
                    ) : null}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-8 border-t border-[color:var(--line)] pt-4">
          <p className="text-sm font-medium">{profile.name}</p>
          <p className="text-xs text-[color:var(--muted)]">{profile.role}</p>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-[color:var(--line)] px-6 py-3">
          <p className="text-sm text-[color:var(--muted)]">{breadcrumb}</p>
          <div className="flex items-center gap-3">
            <div className="rounded-md border border-[color:var(--line)] px-3 py-1.5 text-sm text-[color:var(--muted)]">Today, 5 Dec</div>
            <div className="rounded-md border border-[color:var(--line)] px-3 py-1.5 text-sm text-[color:var(--muted)]">Search · Ctrl+K</div>
            {actions}
          </div>
        </header>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
