"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { adminNav } from "../../_lib/nav-groups";

type Department = { id: string; name: string };
type EmployeeRow = { department: string | null; isActive?: boolean };

export default function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const headcountByName = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of employees) {
      if (e.isActive === false || !e.department) continue;
      const key = e.department.trim().toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [employees]);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    else setRefreshing(true);
    const [dRes, eRes] = await Promise.all([
      fetch("/api/admin/departments"),
      fetch("/api/admin/employees"),
    ]);
    const dData = await dRes.json();
    const eData = await eRes.json();
    if (!dRes.ok) {
      setError(dData.error || "Unable to load departments");
    } else {
      setDepartments(dData.departments || []);
      setError(null);
    }
    if (eRes.ok) {
      setEmployees(eData.employees || []);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Create failed");
      return;
    }
    setName("");
    await load({ silent: true });
  }

  async function onRename(id: string, next: string) {
    const res = await fetch("/api/admin/departments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, name: next }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    await load({ silent: true });
  }

  async function onDelete(id: string, deptName: string) {
    const count = headcountByName.get(deptName.trim().toLowerCase()) || 0;
    const msg =
      count > 0
        ? `Delete "${deptName}"? ${count} employee profile(s) reference this department name.`
        : `Delete department "${deptName}"?`;
    if (!window.confirm(msg)) return;
    const res = await fetch(`/api/admin/departments?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Delete failed");
      return;
    }
    await load({ silent: true });
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Team / Departments"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("departments")}
      actions={
        <button
          type="button"
          className="btn-ghost text-sm disabled:opacity-50"
          disabled={refreshing}
          onClick={() => void load({ silent: true })}
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6">
        <h1 className="page-title">Departments</h1>
        <p className="page-subtitle">Organize structure used by teams and employee profiles.</p>
      </div>
      <section className="panel max-w-2xl p-5">
        <h2 className="section-title">Directory</h2>
        <form onSubmit={onCreate} className="mt-4 flex gap-2">
          <input
            className="dp-input min-w-0 flex-1"
            placeholder="Department name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <button type="submit" disabled={busy} className="btn-primary disabled:opacity-50">
            Add
          </button>
        </form>
        {loading ? (
          <div className="mt-6 space-y-2">
            <SkeletonBlock className="h-11" />
            <SkeletonBlock className="h-11" />
          </div>
        ) : departments.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No departments yet"
              description="Add a department to organize teams and employee profiles."
            />
          </div>
        ) : (
          <ul className="mt-6 space-y-2">
            {departments.map((d) => {
              const headcount = headcountByName.get(d.name.trim().toLowerCase()) || 0;
              return (
                <li key={d.id} className="flex items-center gap-2 rounded-lg border border-[color:var(--line)] px-3 py-2">
                  <input
                    className="dp-input h-9 flex-1 border-transparent bg-transparent"
                    defaultValue={d.name}
                    onBlur={(e) => {
                      if (e.target.value.trim() && e.target.value.trim() !== d.name) {
                        void onRename(d.id, e.target.value.trim());
                      }
                    }}
                  />
                  <span className="shrink-0 text-xs tabular text-[color:var(--muted)]">
                    {headcount} {headcount === 1 ? "employee" : "employees"}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost text-xs text-red-300"
                    onClick={() => void onDelete(d.id, d.name)}
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </DashboardShell>
  );
}