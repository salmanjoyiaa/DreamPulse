"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type Shot = {
  id: string;
  member: string;
  capturedAt: string;
  url: string | null;
};

export default function AdminScreenshotsPage() {
  const [items, setItems] = useState<Shot[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/screenshots");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load screenshots");
        return;
      }
      setItems(data.items || []);
      setError(null);
    })();
  }, []);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Activity / Screenshots"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("screenshots")}
      role="admin"
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <h1 className="mb-4 text-xl font-semibold">Screenshot gallery</h1>
      <p className="mb-6 text-sm text-[color:var(--muted)]">
        Captures expire after 7 days. Only organization admins and managers can browse this gallery.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {items.map((shot) => (
          <article key={shot.id} className="panel overflow-hidden">
            {shot.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shot.url} alt={`Capture by ${shot.member}`} className="aspect-video w-full object-cover" />
            ) : (
              <div className="aspect-video grid place-items-center bg-black/40 text-xs text-[color:var(--muted)]">
                Unavailable
              </div>
            )}
            <div className="p-3 text-xs">
              <div className="font-medium">{shot.member}</div>
              <div className="text-[color:var(--muted)]">{new Date(shot.capturedAt).toLocaleString()}</div>
            </div>
          </article>
        ))}
        {!items.length && !error ? (
          <p className="text-sm text-[color:var(--muted)]">No captures yet. Desktop tracker uploads appear here.</p>
        ) : null}
      </div>
    </DashboardShell>
  );
}
