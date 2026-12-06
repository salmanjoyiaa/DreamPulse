"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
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
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel p-5">
        <h1 className="text-lg font-semibold">My captures</h1>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          Screenshots expire after 7 days. Only you and your org admins can see these.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((shot) => (
            <article key={shot.id} className="overflow-hidden rounded-lg border border-[color:var(--line)]">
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
        {items.length === 0 ? (
          <p className="mt-6 text-sm text-[color:var(--muted)]">No captures yet for your account.</p>
        ) : null}
      </section>
    </DashboardShell>
  );
}
