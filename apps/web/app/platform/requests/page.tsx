"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { StatusBadge } from "../../_components/status-badge";
import { platformNav } from "../_lib/nav";

type ContactRequest = {
  id: string;
  created_at: string;
  status: string;
  full_name: string;
  email: string;
  company: string | null;
  phone: string | null;
  team_size: string | null;
  plan_interest: string | null;
  message: string;
  source: string;
  notified_at: string | null;
  notes: string | null;
  honeypot_hit?: boolean;
};

export default function PlatformRequestsPage() {
  const [requests, setRequests] = useState<ContactRequest[]>([]);
  const [newCount, setNewCount] = useState(0);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ContactRequest | null>(null);

  async function load(status = filter) {
    const res = await fetch(`/api/platform/contact-requests?status=${status}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load requests");
      return;
    }
    setRequests(data.requests || []);
    setNewCount(data.newCount || 0);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, [filter]);

  async function updateStatus(id: string, status: string) {
    const res = await fetch("/api/platform/contact-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Update failed");
      return;
    }
    if (selected?.id === id && data.request) {
      setSelected(data.request);
    }
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Platform console"
      breadcrumb="Platform / Contact inbox"
      planBadge="Superadmin"
      profile={{ name: "Platform admin", role: "Super admin" }}
      groups={platformNav("requests", newCount)}
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Pricing & contact requests</h1>
          <p className="page-subtitle">
            Inbound leads from the marketing site
            {newCount > 0 ? ` · ${newCount} new` : ""}.
          </p>
        </div>
        <select
          className="dp-input h-9 w-auto py-0"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">All</option>
          <option value="new">New</option>
          <option value="read">Read</option>
          <option value="replied">Replied</option>
          <option value="spam">Spam</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Name</th>
                  <th>Company</th>
                  <th>Plan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr
                    key={r.id}
                    className="cursor-pointer"
                    onClick={() => {
                      setSelected(r);
                      if (r.status === "new") void updateStatus(r.id, "read");
                    }}
                  >
                    <td className="text-xs text-[color:var(--muted)]">
                      {new Date(r.created_at).toLocaleString()}
                    </td>
                    <td>
                      <div className="font-medium">{r.full_name}</div>
                      <div className="text-xs text-[color:var(--muted)]">{r.email}</div>
                    </td>
                    <td>{r.company || "—"}</td>
                    <td className="capitalize">{r.plan_interest || "—"}</td>
                    <td>
                      <StatusBadge
                        status={r.status === "new" ? "pending" : r.status === "replied" ? "approved" : r.status}
                        label={r.status}
                      />
                    </td>
                  </tr>
                ))}
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[color:var(--muted)]">
                      No requests in this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel p-5">
          {selected ? (
            <div className="space-y-3 text-sm">
              <div className="section-head">
                <h2 className="section-title">{selected.full_name}</h2>
                <StatusBadge
                  status={
                    selected.status === "new"
                      ? "pending"
                      : selected.status === "replied"
                        ? "approved"
                        : selected.status
                  }
                  label={selected.status}
                />
              </div>
              <p className="text-[color:var(--muted)]">
                {selected.email}
                {selected.phone ? ` · ${selected.phone}` : ""}
              </p>
              <p>
                <span className="text-[color:var(--muted)]">Company:</span> {selected.company || "—"}
              </p>
              <p>
                <span className="text-[color:var(--muted)]">Team size:</span> {selected.team_size || "—"}
              </p>
              <p>
                <span className="text-[color:var(--muted)]">Plan interest:</span>{" "}
                <span className="capitalize">{selected.plan_interest || "—"}</span>
              </p>
              <p className="whitespace-pre-wrap rounded-lg border border-[color:var(--line)] bg-black/20 p-3">
                {selected.message}
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                {(["read", "replied", "spam", "archived"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    className="btn-ghost text-xs capitalize"
                    onClick={() => void updateStatus(selected.id, status)}
                  >
                    Mark {status}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-[color:var(--muted)]">Select a request to review.</p>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}