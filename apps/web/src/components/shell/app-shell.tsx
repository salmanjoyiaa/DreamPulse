"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Bell, Check, CheckCheck, ChevronRight, ChevronsUpDown, Download, FolderKanban, Loader2, LogOut, Menu, PanelLeft, Search, Settings, UserRound, X } from "lucide-react";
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
  PulseMark,
  Tooltip,
  cn,
  type CommandItem,
} from "@dreampulse/ui";
import { signOut, switchCompany } from "@/lib/actions/session";
import { NAV_ICONS } from "./icons";
import type { NavGroup, NavItem } from "./nav";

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
  /** Extra search targets for the command palette, e.g. people and projects. */
  jump?: { id: string; label: string; group: string; href: string; detail?: string }[];
  children: React.ReactNode;
};

const SETTINGS_HREF: Record<ShellProps["area"], string> = { me: "/account", app: "/app/settings", platform: "/platform/settings/general" };
const DOWNLOAD_HREF: Record<ShellProps["area"], string> = { me: "/me/download", app: "/app/download", platform: "/platform/download" };

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Longest matching href wins so /app does not light up on /app/people. */
function activeItem(groups: NavGroup[], pathname: string): (NavItem & { group: string }) | undefined {
  return groups
    .flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })))
    .filter((i) => isActive(pathname, i.href, i.exact))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

// The collapsed sidebar is a per-browser preference, read through an external store so SSR and hydration agree.
const RAIL_KEY = "dp.sidebar";
const railListeners = new Set<() => void>();
function setRail(collapsed: boolean) {
  try {
    localStorage.setItem(RAIL_KEY, collapsed ? "rail" : "full");
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  railListeners.forEach((l) => l());
}
function useRail() {
  return useSyncExternalStore(
    (cb) => {
      railListeners.add(cb);
      return () => railListeners.delete(cb);
    },
    () => {
      try {
        return localStorage.getItem(RAIL_KEY) === "rail";
      } catch {
        return false;
      }
    },
    () => false,
  );
}

function useSignOut() {
  const [pending, start] = useTransition();
  return { signingOut: pending, leave: () => start(async () => void (await signOut())) };
}

function AccountMenuItems({ area, user, onSignOut }: { area: ShellProps["area"]; user: ShellProps["user"]; onSignOut: () => void }) {
  const router = useRouter();
  return (
    <>
      <DropdownMenuLabel className="flex items-center gap-3 px-2.5 py-2.5">
        <Avatar name={user.name} src={user.avatar} size={36} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-fg">{user.name}</span>
          <span className="block truncate text-xs text-muted">{user.role}</span>
        </span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => router.push("/account")}>
        <UserRound /> Account and security
      </DropdownMenuItem>
      {area !== "me" ? (
        <DropdownMenuItem onSelect={() => router.push(SETTINGS_HREF[area])}>
          <Settings /> {area === "app" ? "Company settings" : "Platform settings"}
        </DropdownMenuItem>
      ) : null}
      <DropdownMenuItem onSelect={() => router.push(DOWNLOAD_HREF[area])}>
        <Download /> Desktop app
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem tone="danger" onSelect={onSignOut}>
        <LogOut /> Sign out
      </DropdownMenuItem>
    </>
  );
}

function NavLink({ item, active, rail, onNavigate }: { item: NavItem; active: boolean; rail?: boolean; onNavigate?: () => void }) {
  const Icon = NAV_ICONS[item.icon];
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={rail ? item.label : undefined}
      className={cn(
        "group/nav relative flex h-[34px] items-center gap-2.5 rounded-lg text-[13.5px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary/70",
        rail ? "w-[38px] justify-center" : "px-2.5",
        active
          ? "bg-white/[.075] font-medium text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_0_0_1px_rgb(255_255_255/0.05)]"
          : "text-muted hover:bg-white/[.045] hover:text-fg",
      )}
    >
      <Icon className={cn("size-[17px] shrink-0 transition-colors", active ? "text-primary" : "text-faint group-hover/nav:text-fg")} />
      {rail ? null : <span className="flex-1 truncate">{item.label}</span>}
      {item.count ? (
        rail ? (
          item.countTone === "primary" ? <span className="absolute top-1 right-1 size-1.5 rounded-full bg-primary" aria-hidden="true" /> : null
        ) : (
          <span className={cn("min-w-5 rounded-md px-1.5 py-px text-center text-[11px] font-medium tabular", item.countTone === "primary" ? "bg-primary/18 text-[#ff9a70]" : "bg-white/[.06] text-muted")}>{item.count}</span>
        )
      ) : null}
    </Link>
  );
  return rail ? (
    <Tooltip content={item.label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

function SidebarBody({ area, brandSubline, groups, org, orgs, user, plan, rail, onNavigate }: Omit<ShellProps, "children" | "notifications" | "jump"> & { rail?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const { signingOut, leave } = useSignOut();
  const canSwitch = (orgs?.length ?? 0) > 1 && area !== "platform";
  const activeHref = useMemo(() => activeItem(groups, pathname)?.href, [groups, pathname]);

  const orgCard = (
    <span className={cn("flex w-full items-center gap-2.5 rounded-xl border border-border bg-white/[.03] text-left transition-colors", rail ? "justify-center border-transparent bg-transparent p-0" : "px-2.5 py-2", canSwitch && "hover:bg-white/[.06]")}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-white/[.14] to-white/[.04] text-[11px] font-semibold text-fg ring-1 ring-white/10">{org.initials}</span>
      {rail ? null : (
        <>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium text-fg">{org.name}</span>
            {org.subline ? <span className="block truncate text-xs text-muted">{org.subline}</span> : null}
          </span>
          {pending ? <Loader2 className="size-4 animate-spin text-muted" /> : canSwitch ? <ChevronsUpDown className="size-4 text-muted" aria-hidden="true" /> : null}
        </>
      )}
    </span>
  );

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-16 shrink-0 items-center", rail ? "justify-center" : "px-4")}>
        <Link href={`/${area}`} onClick={onNavigate} className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/70" aria-label={rail ? "DreamPulse home" : undefined}>
          {rail ? <PulseMark size={32} /> : <Logo subline={brandSubline} size={32} />}
        </Link>
      </div>
      <div className={cn(rail ? "px-2" : "px-3")}>
        {canSwitch ? (
          <DropdownMenu>
            <DropdownMenuTrigger className="w-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-primary/70" aria-label="Switch company" disabled={pending}>
              {orgCard}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[228px]">
              <DropdownMenuLabel>Companies</DropdownMenuLabel>
              {orgs!.map((o) => (
                <DropdownMenuItem key={o.id} onSelect={() => start(async () => void (await switchCompany(o.id, area as "me" | "app")))}>
                  <span className="flex-1 truncate">{o.name}</span>
                  {o.id === org.id ? <Check className="text-primary!" /> : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          orgCard
        )}
      </div>
      <nav className={cn("scroll-fade mt-3 min-h-0 flex-1 overflow-y-auto pb-3", rail ? "px-[13px]" : "px-3")} aria-label="Main">
        {groups.map((g, i) => (
          <div key={g.label} className={cn(i > 0 && (rail ? "mt-2 border-t border-border pt-2" : "mt-3.5"))}>
            {rail ? null : <p className="mb-1 px-2.5 text-[11px] font-medium text-faint">{g.label}</p>}
            <ul className="space-y-px">
              {g.items.map((item) => (
                <li key={item.href}>
                  <NavLink item={item} active={item.href === activeHref} rail={rail} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className={cn("shrink-0 border-t border-border", rail ? "flex flex-col items-center gap-1 py-2.5" : "p-3")}>
        {plan && !rail ? (
          <Link href="/app/settings" onClick={onNavigate} className="mb-2 block rounded-lg px-2.5 py-2 transition-colors hover:bg-white/[.045]">
            <span className="flex items-center justify-between text-xs">
              <span className="text-muted">Seats</span>
              <span className="text-fg tabular">
                {plan.used} of {plan.total}
              </span>
            </span>
            <Progress value={plan.used} max={plan.total} className="mt-1.5" height={4} label="Seats used" tone={plan.used >= plan.total ? "amber" : "gradient"} />
          </Link>
        ) : null}
        <div className={cn("flex items-center", rail ? "flex-col gap-1" : "gap-0.5")}>
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn("flex min-w-0 items-center gap-2.5 rounded-lg outline-none transition-colors hover:bg-white/[.045] focus-visible:ring-2 focus-visible:ring-primary/70", rail ? "p-1" : "flex-1 p-1.5 text-left")}
            >
              <Avatar name={user.name} src={user.avatar} size={30} presence="online" />
              {rail ? null : (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] leading-tight font-medium text-fg">{user.name}</span>
                  <span className="block truncate text-xs leading-tight text-muted">{user.role}</span>
                </span>
              )}
              <span className="sr-only">{rail ? `${user.name}, open account options` : ", open account options"}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-60">
              <AccountMenuItems area={area} user={user} onSignOut={leave} />
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip content="Settings" side={rail ? "right" : "top"}>
            <Link href={SETTINGS_HREF[area]} onClick={onNavigate} aria-label="Open settings" className="grid size-8 shrink-0 place-items-center rounded-lg text-faint transition-colors outline-none hover:bg-white/[.06] hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/70">
              <Settings className="size-[17px]" />
            </Link>
          </Tooltip>
          <Tooltip content="Sign out" side={rail ? "right" : "top"}>
            <button type="button" onClick={leave} disabled={signingOut} aria-label="Sign out" className="grid size-8 shrink-0 place-items-center rounded-lg text-faint transition-colors outline-none hover:bg-danger/12 hover:text-danger focus-visible:ring-2 focus-visible:ring-primary/70">
              {signingOut ? <Loader2 className="size-[17px] animate-spin" /> : <LogOut className="size-[17px]" />}
            </button>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

function Breadcrumb({ org, groups }: { org: ShellOrg; groups: NavGroup[] }) {
  const pathname = usePathname();
  const match = activeItem(groups, pathname);
  const deeper = match && pathname !== match.href && !match.exact;
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
      <span className="hidden truncate text-muted sm:inline">{org.name}</span>
      <ChevronRight className="hidden size-3.5 shrink-0 text-faint sm:block" aria-hidden="true" />
      {deeper ? (
        <>
          <Link href={match.href} className="truncate text-muted transition-colors hover:text-fg">
            {match.label}
          </Link>
          <ChevronRight className="size-3.5 shrink-0 text-faint" aria-hidden="true" />
          <span className="truncate font-medium text-fg">Details</span>
        </>
      ) : (
        <span className="truncate font-medium text-fg">{match?.label ?? "Overview"}</span>
      )}
    </nav>
  );
}

function Notifications({ items }: { items: ShellNotification[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className="relative grid size-9 place-items-center rounded-[10px] text-muted transition-colors outline-none hover:bg-white/[.06] hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/70 data-[state=open]:bg-white/[.07] data-[state=open]:text-fg"
        aria-label={`Notifications${items.length ? `, ${items.length} new` : ""}`}
      >
        <Bell className="size-[18px]" />
        {items.length ? <span className="absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#d9461f] px-1 text-[10px] font-semibold text-white ring-2 ring-bg tabular">{items.length}</span> : null}
      </PopoverTrigger>
      <PopoverContent className="w-[340px] max-w-[calc(100vw-2rem)] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-medium">Notifications</span>
          {items.length ? <span className="text-xs text-muted tabular">{items.length} open</span> : null}
        </div>
        {items.length ? (
          <ul className="max-h-80 overflow-y-auto p-1.5">
            {items.map((n) => (
              <li key={n.id}>
                <Link href={n.href} onClick={() => setOpen(false)} className="group flex items-center gap-3 rounded-lg px-2.5 py-2.5 transition-colors hover:bg-white/[.05]">
                  <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] text-fg">{n.title}</span>
                    {n.detail ? <span className="mt-0.5 block text-xs text-muted">{n.detail}</span> : null}
                  </span>
                  <ChevronRight className="size-4 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-2 px-4 py-9 text-center">
            <CheckCheck className="size-5 text-success" aria-hidden="true" />
            <p className="text-sm text-muted">You are all caught up.</p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

const ICON_BTN = "grid size-9 shrink-0 place-items-center rounded-[10px] text-muted transition-colors outline-none hover:bg-white/[.06] hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/70";

export function AppShell(props: ShellProps) {
  const { groups, org, user, notifications = [], envLabel, area, jump, children } = props;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const rail = useRail();
  const { leave } = useSignOut();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const commands: CommandItem[] = useMemo(
    () => [
      ...groups.flatMap((g) =>
        g.items.map((i) => {
          const Icon = NAV_ICONS[i.icon];
          return { id: i.href, label: i.label, group: g.label, icon: <Icon />, onSelect: () => router.push(i.href) };
        }),
      ),
      ...(area === "app"
        ? [
            { id: "new-employee", label: "Add an employee", group: "Actions", icon: <UserRound />, keywords: ["invite", "create", "person"], onSelect: () => router.push("/app/people?new=1") },
          ]
        : []),
      ...(jump ?? []).map((j) => ({ id: j.id, label: j.label, group: j.group, hint: j.detail, icon: j.group === "People" ? <Avatar name={j.label} size={22} /> : <FolderKanban />, onSelect: () => router.push(j.href) })),
      { id: "account", label: "Account and security", group: "Account", icon: <UserRound />, keywords: ["password", "profile", "mfa"], onSelect: () => router.push("/account") },
      { id: "signout", label: "Sign out", group: "Account", icon: <LogOut />, keywords: ["log out", "exit"], onSelect: leave },
    ],
    [groups, router, area, leave, jump],
  );

  return (
    <div className={cn("page-glow min-h-dvh lg:grid lg:transition-[grid-template-columns] lg:duration-200", rail ? "lg:grid-cols-[64px_1fr]" : "lg:grid-cols-[252px_1fr]")}>
      <aside className="glass sticky top-0 hidden h-dvh border-r border-border lg:block" aria-label="Sidebar">
        <SidebarBody {...props} rail={rail} />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button className="absolute inset-0 animate-in bg-black/60 backdrop-blur-sm fade-in-0" aria-label="Close navigation" tabIndex={-1} onClick={() => setMobileOpen(false)} />
          <div className="glass-pop absolute inset-y-0 left-0 w-[284px] animate-in border-y-0 border-l-0 duration-200 slide-in-from-left">
            <button ref={closeRef} className={cn(ICON_BTN, "absolute top-3.5 right-3 z-10")} onClick={() => setMobileOpen(false)} aria-label="Close navigation">
              <X className="size-5" />
            </button>
            <SidebarBody {...props} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col">
        <header className="glass sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border px-3 sm:px-5 lg:px-6">
          <button className={cn(ICON_BTN, "lg:hidden")} onClick={() => setMobileOpen(true)} aria-label="Open navigation">
            <Menu className="size-5" />
          </button>
          <button className={cn(ICON_BTN, "-ml-1.5 hidden lg:grid")} onClick={() => setRail(!rail)} aria-label={rail ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={rail}>
            <PanelLeft className="size-[18px]" />
          </button>
          <Breadcrumb org={org} groups={groups} />
          {envLabel ? (
            <Chip tone="neutral" className="ml-2 hidden md:inline-flex">
              {envLabel}
            </Chip>
          ) : null}
          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            <button
              onClick={() => setPaletteOpen(true)}
              className="mr-1 hidden h-9 w-[240px] items-center gap-2.5 rounded-[10px] border border-border bg-white/[.03] px-3 text-[13px] text-faint transition-colors outline-none hover:border-border-strong hover:bg-white/[.05] hover:text-muted focus-visible:ring-2 focus-visible:ring-primary/70 md:flex"
            >
              <Search className="size-4" aria-hidden="true" />
              <span className="flex-1 text-left">Search or jump to</span>
              <Kbd>Ctrl K</Kbd>
            </button>
            <button onClick={() => setPaletteOpen(true)} className={cn(ICON_BTN, "md:hidden")} aria-label="Search">
              <Search className="size-[18px]" />
            </button>
            <Notifications items={notifications} />
            <DropdownMenu>
              <DropdownMenuTrigger className="rounded-full p-0.5 outline-none transition-shadow hover:ring-2 hover:ring-white/15 focus-visible:ring-2 focus-visible:ring-primary/70" title="Account menu">
                <Avatar name={user.name} src={user.avatar} size={32} />
                <span className="sr-only">{user.name}, account menu</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-60">
                <AccountMenuItems area={area} user={user} onSignOut={leave} />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main id="main" className="relative mx-auto w-full max-w-[1480px] min-w-0 flex-1 px-4 pt-6 pb-16 sm:px-6 lg:px-8">
          <div key={pathname} className="dp-enter">
            {children}
          </div>
        </main>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} items={commands} placeholder={area === "app" ? "Search people, projects and pages" : "Search pages and actions"} />
    </div>
  );
}
