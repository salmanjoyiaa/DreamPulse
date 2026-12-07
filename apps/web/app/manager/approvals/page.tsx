"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { managerNav } from "../../_lib/nav-groups";
import type { ApprovalItem } from "../../_lib/pulse-types";

function memberInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export default function ManagerApprovalsPage() {
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/approvals");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load approvals");
      return;
    }
    setItems(data.items || []);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function decide(id: string, status: "approved" | "rejected") {
    const res = await fetch("/api/approvals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Manager"
      breadcrumb="My team / Approvals"
      planBadge="Manager"
      profile={{ name: "Manager", role: "Manager" }}
      groups={managerNav("approvals")}
      role="manager"
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}

      <div className="mb-6">
        <h1 className="page-title">Pending approvals</h1>
        <p className="page-subtitle">Review and action requests from people you manage.</p>
      </div>

      <section className="panel p-4">
        <div className="section-head mb-4">
          <h2 className="section-title">Queue</h2>
          <span className="text-xs tabular text-[color:var(--muted)]">
            {items.filter((i) => i.status === "open").length} open
          </span>
        </div>

        {items.length ? (
          <ul className="space-y-3">
            {items.map((item) => {
              const initials = memberInitials(item.member);
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[color:var(--line)] bg-black/15 px-4 py-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color:var(--pulse)]/15 text-[11px] font-semibold text-[color:var(--pulse)]">
                      {initials || "?"}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{item.member}</p>
                      <p className="mt-0.5 text-xs uppercase tracking-wide text-[color:var(--muted)]">
                        {String(item.type).replaceAll("_", " ")}
                      </p>
                      <p className="mt-2 text-sm text-[color:var(--muted)]">{item.detail}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {item.status !== "open" ? (
                      <StatusBadge status={item.status} />
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn-primary text-xs"
                          onClick={() => void decide(item.id, "approved")}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn-ghost text-xs"
                          onClick={() => void decide(item.id, "rejected")}
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="No approvals" description="Nothing in your queue right now." />
        )}
      </section>
    </DashboardShell>
  );
}