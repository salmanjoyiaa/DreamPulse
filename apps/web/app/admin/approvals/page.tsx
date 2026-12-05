"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";
import type { ApprovalItem } from "../../_lib/pulse-types";

export default function ApprovalsPage() {
  const [rows, setRows] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/approvals");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load approvals");
      setLoading(false);
      return;
    }
    setRows(data.items || []);
    setError(null);
    setLoading(false);
  }

  async function decide(id: string, status: "approved" | "rejected") {
    await fetch("/api/approvals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await load();
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Workforce / Approvals"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("approvals")}
      role="admin"
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <h1 className="mb-4 text-xl font-semibold">Pending approvals</h1>
      <section className="panel p-4">
        {loading ? <div className="h-24 animate-pulse rounded-sm bg-white/10" /> : null}
        <div className="space-y-3">
          {rows.map((row) => (
            <div key={row.id} className="rounded-lg border border-[color:var(--line)] p-3">
              <p className="text-sm font-medium">{row.member}</p>
              <p className="mt-1 text-xs uppercase text-[color:var(--muted)]">{String(row.type).replace("_", " ")}</p>
              <p className="mt-2 text-sm text-[color:var(--muted)]">{row.detail}</p>
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-[color:var(--muted)]">Status: {row.status}</span>
                {row.status === "open" ? (
                  <>
                    <button onClick={() => decide(row.id, "approved")} className="btn-primary text-xs">
                      Approve
                    </button>
                    <button onClick={() => decide(row.id, "rejected")} className="btn-ghost text-xs">
                      Reject
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
          {!loading && !rows.length ? (
            <p className="text-sm text-[color:var(--muted)]">No approvals in the queue.</p>
          ) : null}
        </div>
      </section>
    </DashboardShell>
  );
}
