"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Bell, Check, ChevronsUpDown, LogOut, Menu, Search, UserRound, X } from "lucide-react";
import {
  Avatar,
  Chip,
  CommandPalette,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Kbd,
  Logo,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Progress,
  cn,
  type CommandItem,
} from "@dreampulse/ui";
import { signOut, switchCompany } from "@/lib/actions/session";
import { NAV_ICONS } from "./icons";
import type { NavGroup } from "./nav";

export type ShellOrg = { id: string; name: string; initials: string; subline?: string };
export type ShellNotification = { id: string; title: string; detail?: string; href: string };

export type ShellProps = {
  area: "me" | "app" | "platform";
  brandSubline: string;
  groups: NavGroup[];
  org: ShellOrg;
  orgs?: ShellOrg[];
  user: { name: string; role: string; avatar?: string | null };
  plan?: { name: string; status: string; used: number; total: number };
  envLabel?: string;
  notifications?: ShellNotification[];
  children: React.ReactNode;
};

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarBody({ area, brandSubline, groups, org, orgs, user, plan, envLabel, onNavigate }: Omit<ShellProps, "children" | "notifications"> & { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const canSwitch = (orgs?.length ?? 0) > 1 && area !== "platform";
  const activeHref = useMemo(() => {
    // Longest matching href wins so /app does not light up on /app/people.
    const all = groups.flatMap((g) => g.items);
    return all.filter((i) => isActive(pathname, i.href, i.exact)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  }, [groups, pathname]);

  const orgCard = (
    <div className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-left">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[image:var(--dp-gradient-button)] text-xs font-bold text-white">{org.initials}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-fg">{org.name}</span>
        {org.subline ? <span className="block truncate text-xs text-muted">{org.subline}</span> : null}
      </span>
      {canSwitch ? <ChevronsUpDown className="size-4 text-muted" aria-hidden="true" /> : null}
    </div>
  );

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6 pb-5">
        <Link href={`/${area}`} onClick={onNavigate}>
          <Logo subline={brandSubline} size={36} />
        </Link>
      </div>
      <div className="px-4">
        {canSwitch ? (
          <DropdownMenu>
            <DropdownMenuTrigger className="w-full rounded-xl" aria-label="Switch company" disabled={pending}>
              {orgCard}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[220px]">
              <DropdownMenuLabel>Companies</DropdownMenuLabel>
              {orgs!.map((o) => (
                <DropdownMenuItem key={o.id} onSelect={() => start(async () => void (await switchCompany(o.id, area as "me" | "app")))}>
                  <span className="flex-1 truncate">{o.name}</span>
                  {o.id === org.id ? <Check className="size-4 text-primary" /> : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          orgCard
        )}
      </div>
      <nav className="mt-4 flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
        {groups.map((g) => (
          <div key={g.label} className="mb-4">
            <p className="mb-1.5 px-3 text-[11px] font-medium tracking-wide text-faint uppercase">{g.label}</p>
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                const active = item.href === activeHref;
                return (
                  <li key={item.href} className="relative">
                    {active ? <span className="absolute top-1.5 bottom-1.5 -left-3 w-[3px] rounded-r-full bg-primary" aria-hidden="true" /> : null}
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-9 items-center gap-3 rounded-[10px] border px-3 text-sm transition-colors",
                        active
                          ? "border-primary/25 bg-copper/70 font-medium text-fg"
                          : "border-transparent text-muted hover:bg-surface-hover hover:text-fg",
                      )}
                    >
                      <Icon className={cn("size-[18px] shrink-0", active ? "text-primary" : "text-muted")} />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.count ? (
                        <span
                          className={cn(
                            "min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px] font-medium tabular",
                            item.countTone === "primary" ? "bg-primary/15 text-[#ff8a5c]" : "bg-white/[.06] text-muted",
                          )}
                        >
                          {item.count}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-border p-4">
        {plan ? (
          <div className="rounded-xl border border-border bg-surface-2 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-fg">{plan.name}</span>
              <Chip tone={plan.status === "active" ? "success" : "warning"}>{plan.status === "active" ? "Active" : plan.status}</Chip>
            </div>
            <p className="mt-2 text-xs text-muted tabular">
              {plan.used} of {plan.total} seats used
            </p>
            <Progress value={plan.used} max={plan.total} className="mt-2" label="Seats used" />
          </div>
        ) : (
          <div className="flex items-center gap-3 px-1">
            <Avatar name={user.name} src={user.avatar} size={34} presence="online" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg">{user.name}</p>
              <p className="truncate text-xs text-muted">{envLabel ?? user.role}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Breadcrumb({ org, groups }: { org: ShellOrg; groups: NavGroup[] }) {
  const pathname = usePathname();
  const all = groups.flatMap((g) => g.items);
  const match = all.filter((i) => isActive(pathname, i.href, i.exact)).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
      <span className="truncate text-muted">{org.name}</span>
      <span className="text-faint" aria-hidden="true">
        /
      </span>
      <span className="truncate font-medium text-fg">{match?.label ?? "Overview"}</span>
    </nav>
  );
}

export function AppShell(props: ShellProps) {
  const { groups, org, user, notifications = [], envLabel, area, children } = props;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const router = useRouter();

  const commands: CommandItem[] = useMemo(
    () => [
      ...groups.flatMap((g) =>
        g.items.map((i) => ({
          id: i.href,
          label: i.label,
          group: g.label,
          hint: i.href,
          onSelect: () => router.push(i.href),
        })),
      ),
      { id: "account", label: "Account and security", group: "Account", onSelect: () => router.push("/account") },
      { id: "signout", label: "Sign out", group: "Account", onSelect: () => void signOut() },
    ],
    [groups, router],
  );

  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="sticky top-0 hidden h-dvh border-r border-border bg-bg-raised lg:block" aria-label="Sidebar">
        <SidebarBody {...props} />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button className="absolute inset-0 bg-black/60" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[280px] border-r border-border bg-bg-raised shadow-2xl">
            <button className="absolute top-5 right-4 rounded-lg p-1.5 text-muted hover:text-fg" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
              <X className="size-5" />
            </button>
            <SidebarBody {...props} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur-md sm:px-6 lg:px-10">
          <button className="-ml-1 rounded-lg p-2 text-muted hover:text-fg lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
            <Menu className="size-5" />
          </button>
          <Breadcrumb org={org} groups={groups} />
          {envLabel && area === "platform" ? (
            <Chip tone="success" className="ml-2 hidden sm:inline-flex">
              {envLabel}
            </Chip>
          ) : null}
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setPaletteOpen(true)}
              className="hidden h-10 w-[300px] items-center gap-2.5 rounded-[10px] border border-border bg-surface-2 px-3 text-sm text-faint transition-colors hover:border-border-strong md:flex"
            >
              <Search className="size-4" aria-hidden="true" />
              <span className="flex-1 text-left">Search pages and actions</span>
              <Kbd>⌘K</Kbd>
            </button>
            <button onClick={() => setPaletteOpen(true)} className="rounded-lg p-2 text-muted hover:text-fg md:hidden" aria-label="Search">
              <Search className="size-5" />
            </button>
            <Popover>
              <PopoverTrigger className="relative rounded-[10px] border border-border bg-surface-2 p-2.5 text-muted hover:text-fg" aria-label={`Notifications${notifications.length ? `, ${notifications.length} new` : ""}`}>
                <Bell className="size-[18px]" />
                {notifications.length ? <span className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-surface-2" /> : null}
              </PopoverTrigger>
              <PopoverContent className="w-80 p-0">
                <div className="border-b border-border px-4 py-3 text-sm font-medium">Notifications</div>
                {notifications.length ? (
                  <ul className="max-h-80 overflow-y-auto py-1">
                    {notifications.map((n) => (
                      <li key={n.id}>
                        <Link href={n.href} className="block px-4 py-2.5 hover:bg-surface-hover">
                          <p className="text-sm text-fg">{n.title}</p>
                          {n.detail ? <p className="mt-0.5 text-xs text-muted">{n.detail}</p> : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-6 text-center text-sm text-muted">You are all caught up.</p>
                )}
              </PopoverContent>
            </Popover>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-[10px] py-1 pr-1 pl-1 hover:bg-surface-hover sm:pr-2" title="Account menu">
                <Avatar name={user.name} src={user.avatar} size={34} presence="online" />
                <span className="sr-only sm:hidden">{user.name}, account menu</span>
                <span className="hidden text-left sm:block">
                  <span className="block text-sm leading-tight font-medium text-fg">{user.name}</span>
                  <span className="block text-xs leading-tight text-muted">{user.role}</span>
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56">
                <DropdownMenuLabel>{user.name}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => router.push("/account")}>
                  <UserRound className="size-4" /> Account and security
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOut className="size-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main id="main" className="page-glow relative min-w-0 flex-1 px-4 pt-8 pb-16 sm:px-6 lg:px-10">
          {children}
        </main>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} items={commands} />
    </div>
  );
}

