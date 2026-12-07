"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { managerNav } from "../../_lib/nav-groups";

type Shot = {
  id: string;
  memberName?: string;
  capturedAt?: string;
  created_at?: string;
  url?: string;
  signedUrl?: string;
};

export default function ManagerScreenshotsPage() {
  const [items, setItems] = useState<Shot[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/screenshots");
      const data = await res.json();
      setLoading(false);
      if (!res.ok) {
        setError(data.error || "Unable to load screenshots");
        return;
      }
      setItems(data.items || data.screenshots || []);
    })();
  }, []);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Team"
      breadcrumb="Manager / Screenshots"
      planBadge="Manager"
      profile={{ name: "Manager", role: "Manager" }}
      groups={managerNav("screenshots")}
      role="manager"
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}

      <div className="mb-6">
        <h1 className="page-title">Team screenshots</h1>
        <p className="page-subtitle">Scoped to people you manage · 7-day retention</p>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonBlock className="aspect-video" />
          <SkeletonBlock className="aspect-video" />
          <SkeletonBlock className="aspect-video" />
        </div>
      ) : items.length ? (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {items.map((shot) => (
            <article key={shot.id} className="panel overflow-hidden">
              {shot.url || shot.signedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={shot.signedUrl || shot.url}
                  alt={shot.memberName ? `Capture by ${shot.memberName}` : "Screenshot capture"}
                  className="aspect-video w-full object-cover"
                />
              ) : (
                <div className="grid aspect-video place-items-center bg-black/40 text-xs text-[color:var(--muted)]">
                  Unavailable
                </div>
              )}
              <div className="p-3 text-xs">
                <div className="font-medium">{shot.memberName || "Member"}</div>
                <div className="text-[color:var(--muted)]">
                  {new Date(shot.capturedAt || shot.created_at || Date.now()).toLocaleString()}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        !error ? (
          <section className="panel p-5">
            <EmptyState title="No screenshots in scope" description="Desktop tracker uploads appear here when available." />
          </section>
        ) : null
      )}
    </DashboardShell>
  );
}