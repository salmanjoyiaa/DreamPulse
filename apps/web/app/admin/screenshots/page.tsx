"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { adminNav } from "../../_lib/nav-groups";

type Shot = {
  id: string;
  membershipId?: string;
  member: string;
  capturedAt: string;
  expiresAt?: string;
  url: string | null;
  signedUrl?: string | null;
};

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border px-2.5 py-1 text-xs transition-colors duration-150 ${
        active
          ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/10 text-[color:var(--text)]"
          : "border-[color:var(--line)] text-[color:var(--muted)] hover:border-[color:var(--muted)]"
      }`}
    >
      {children}
    </button>
  );
}

export default function AdminScreenshotsPage() {
  const [items, setItems] = useState<Shot[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [memberFilter, setMemberFilter] = useState<string>("all");

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    else setRefreshing(true);
    const res = await fetch("/api/screenshots");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load screenshots");
      setItems([]);
    } else {
      setItems(data.items || []);
      setError(null);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const members = useMemo(() => {
    const map = new Map<string, string>();
    for (const shot of items) {
      const id = shot.membershipId || shot.member;
      map.set(id, shot.member);
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [items]);

  const visible = useMemo(() => {
    if (memberFilter === "all") return items;
    return items.filter((s) => (s.membershipId || s.member) === memberFilter);
  }, [items, memberFilter]);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Activity / Screenshots"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("screenshots")}
      role="admin"
      actions={
        <button
          type="button"
          className="btn-ghost text-sm disabled:opacity-50"
          disabled={refreshing}
          onClick={() => void load({ silent: true })}
        >
          {refreshing ? "Refreshing…" : "Refresh URLs"}
        </button>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6">
        <h1 className="page-title">Screenshot gallery</h1>
        <p className="page-subtitle">
          Captures expire after 7 days. Refresh re-signs image URLs (15 min). Only admins and managers can browse.
        </p>
      </div>

      {!loading && members.length > 1 ? (
        <div className="mb-4 flex flex-wrap gap-1.5">
          <FilterChip active={memberFilter === "all"} onClick={() => setMemberFilter("all")}>
            All members
          </FilterChip>
          {members.map(([id, name]) => (
            <FilterChip key={id} active={memberFilter === id} onClick={() => setMemberFilter(id)}>
              {name}
            </FilterChip>
          ))}
        </div>
      ) : null}

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          <SkeletonBlock className="aspect-video" />
          <SkeletonBlock className="aspect-video" />
          <SkeletonBlock className="aspect-video" />
          <SkeletonBlock className="aspect-video" />
        </div>
      ) : visible.length ? (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((shot) => {
            const src = shot.signedUrl || shot.url;
            return (
              <article key={shot.id} className="panel overflow-hidden">
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt={`Capture by ${shot.member}`} className="aspect-video w-full object-cover" />
                ) : (
                  <div className="grid aspect-video place-items-center bg-black/40 text-xs text-[color:var(--muted)]">
                    Unavailable
                  </div>
                )}
                <div className="p-3 text-xs">
                  <div className="font-medium">{shot.member}</div>
                  <div className="text-[color:var(--muted)]">
                    Captured {new Date(shot.capturedAt).toLocaleString()}
                  </div>
                  {shot.expiresAt ? (
                    <div className="mt-0.5 text-[color:var(--muted)]">
                      Expires {new Date(shot.expiresAt).toLocaleString()}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        !error ? (
          <section className="panel p-5">
            <EmptyState
              title="No captures yet"
              description="Enable screenshot capture in org policy; desktop tracker uploads appear here."
              actionHref="/admin/policies"
              actionLabel="Open policies"
            />
          </section>
        ) : null
      )}
    </DashboardShell>
  );
}