"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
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

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/screenshots");
      const data = await res.json();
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
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel p-5">
        <h1 className="text-lg font-semibold">Team screenshots</h1>
        <p className="mt-1 text-sm text-[color:var(--muted)]">Scoped to people you manage · 7-day retention</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((shot) => (
            <article key={shot.id} className="overflow-hidden rounded-lg border border-[color:var(--line)]">
              {shot.url || shot.signedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={shot.signedUrl || shot.url}
                  alt=""
                  className="aspect-video w-full object-cover bg-black/40"
                />
              ) : (
                <div className="grid aspect-video place-items-center bg-black/40 text-xs text-[color:var(--muted)]">
                  Capture
                </div>
              )}
              <div className="px-3 py-2 text-xs text-[color:var(--muted)]">
                <div>{shot.memberName || "Member"}</div>
                <div>{new Date(shot.capturedAt || shot.created_at || Date.now()).toLocaleString()}</div>
              </div>
            </article>
          ))}
        </div>
        {items.length === 0 ? (
          <p className="mt-6 text-sm text-[color:var(--muted)]">No screenshots in scope.</p>
        ) : null}
      </section>
    </DashboardShell>
  );
}
