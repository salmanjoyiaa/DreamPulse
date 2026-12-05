"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { managerNav } from "../../_lib/nav-groups";
import type { ApprovalItem } from "../../_lib/pulse-types";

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
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <h1 className="mb-4 text-xl font-semibold">Approvals</h1>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="panel flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="font-medium">{item.member}</p>
              <p className="text-sm text-[color:var(--muted)]">
                {item.type} · {item.detail}
              </p>
            </div>
            {item.status === "open" ? (
              <div className="flex gap-2">
                <button type="button" className="btn-primary text-xs" onClick={() => void decide(item.id, "approved")}>
                  Approve
                </button>
                <button type="button" className="btn-ghost text-xs" onClick={() => void decide(item.id, "rejected")}>
                  Reject
                </button>
              </div>
            ) : (
              <span className="text-xs capitalize text-[color:var(--muted)]">{item.status}</span>
            )}
          </li>
        ))}
        {!items.length ? <p className="text-sm text-[color:var(--muted)]">No approvals.</p> : null}
      </ul>
    </DashboardShell>
  );
}
