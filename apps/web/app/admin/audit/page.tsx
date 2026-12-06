"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type AuditRow = {
  id?: string;
  action?: string;
  actor?: string;
  created_at?: string;
  detail?: string;
};

export default function AdminAuditPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/admin/audit");
      if (res.status === 404) {
        setNote("Audit log API not instrumented yet. Policy and idle settings are under Settings.");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setNote(data.error || "Unable to load audit events");
        return;
      }
      setRows(data.items || data.events || []);
    })();
  }, []);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Security / Audit"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("audit")}
      actions={
        <Link href="/admin/settings" className="btn-ghost text-sm">
          Settings
        </Link>
      }
    >
      <section className="panel p-5">
        <h1 className="text-lg font-semibold">Security & audit</h1>
        {note ? <p className="mt-3 text-sm text-[color:var(--muted)]">{note}</p> : null}
        <ul className="mt-4 space-y-2">
          {rows.map((r, idx) => (
            <li key={r.id || idx} className="rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm">
              <div className="font-medium">{r.action || "event"}</div>
              <div className="text-xs text-[color:var(--muted)]">
                {r.actor || "system"}
                {r.created_at ? ` · ${new Date(r.created_at).toLocaleString()}` : ""}
              </div>
              {r.detail ? <p className="mt-1 text-[color:var(--muted)]">{r.detail}</p> : null}
            </li>
          ))}
        </ul>
      </section>
    </DashboardShell>
  );
}
