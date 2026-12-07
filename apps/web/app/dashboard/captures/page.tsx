"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState } from "../../_components/empty-state";
import { employeeNav } from "../../_lib/nav-groups";

type Shot = {
  id: string;
  capturedAt?: string;
  created_at?: string;
  url?: string;
  signedUrl?: string;
};

export default function EmployeeCapturesPage() {
  const [items, setItems] = useState<Shot[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/screenshots?mine=1");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load captures");
        return;
      }
      setItems(data.items || data.screenshots || []);
    })();
  }, []);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="My work"
      breadcrumb="My work / My captures"
      profile={{ name: "Employee", role: "Employee" }}
      groups={employeeNav("captures")}
      role="employee"
    >
      <div className="mb-6">
        <h1 className="page-title">My captures</h1>
        <p className="page-subtitle">
          Screenshots expire after 7 days. Only you and your org admins can see these.
        </p>
      </div>
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      {items.length === 0 && !error ? (
        <section className="panel overflow-hidden">
          <EmptyState title="No captures yet" description="Desktop tracker uploads appear here when policy allows." />
        </section>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((shot) => (
            <article key={shot.id} className="panel overflow-hidden">
              {shot.url || shot.signedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={shot.signedUrl || shot.url}
                  alt="Screenshot capture"
                  className="aspect-video w-full object-cover bg-black/40"
                />
              ) : (
                <div className="grid aspect-video place-items-center bg-black/40 text-xs text-[color:var(--muted)]">
                  Capture
                </div>
              )}
              <p className="px-3 py-2 text-xs text-[color:var(--muted)]">
                {new Date(shot.capturedAt || shot.created_at || Date.now()).toLocaleString()}
              </p>
            </article>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}