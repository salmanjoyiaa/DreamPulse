"use client";

import { useEffect, useState } from "react";
import { AppShell } from "../../_components/app-shell";
import type { ApprovalItem } from "../../_lib/mock";

export default function ApprovalsPage() {
  const [rows, setRows] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const res = await fetch("/api/approvals");
    const data = (await res.json()) as { items: ApprovalItem[] };
    setRows(data.items);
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
    const prime = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(prime);
  }, []);

  return (
    <AppShell title="Pending approvals" subtitle="Review queue with audited decisions">
      <section className="mt-6 rounded-sm border border-white/15 bg-[color:var(--panel)] p-4">
        {loading ? <div className="h-24 animate-pulse rounded-sm bg-white/10" /> : null}
        <div className="space-y-3">
          {rows.map((row) => (
            <div key={row.id} className="rounded-sm border border-white/10 p-3">
              <p className="text-sm">{row.member}</p>
              <p className="mt-1 text-xs uppercase text-[color:var(--muted)]">{row.type.replace("_", " ")}</p>
              <p className="mt-2 text-sm text-[color:var(--muted)]">{row.detail}</p>
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-[color:var(--muted)]">Status: {row.status}</span>
                {row.status === "open" ? (
                  <>
                    <button onClick={() => decide(row.id, "approved")} className="rounded-sm bg-[color:var(--pulse)] px-3 py-1.5 text-xs text-black">
                      Approve
                    </button>
                    <button onClick={() => decide(row.id, "rejected")} className="rounded-sm border border-white/20 px-3 py-1.5 text-xs">
                      Reject
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
