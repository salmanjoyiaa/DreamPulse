"use client";

import { FormEvent, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type Department = { id: string; name: string };

export default function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/departments");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load departments");
      return;
    }
    setDepartments(data.departments || []);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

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
    await load();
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
    await load();
  }

  async function onDelete(id: string) {
    const res = await fetch(`/api/admin/departments?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Delete failed");
      return;
    }
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Team / Departments"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("departments")}
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel max-w-2xl p-5">
        <h1 className="text-lg font-semibold">Departments</h1>
        <form onSubmit={onCreate} className="mt-4 flex gap-2">
          <input
            className="h-10 flex-1 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
            placeholder="Department name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <button type="submit" disabled={busy} className="btn-primary disabled:opacity-50">
            Add
          </button>
        </form>
        <ul className="mt-6 space-y-2">
          {departments.map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-lg border border-[color:var(--line)] px-3 py-2">
              <input
                className="h-9 flex-1 rounded-md border border-transparent bg-transparent px-2 text-sm"
                defaultValue={d.name}
                onBlur={(e) => {
                  if (e.target.value.trim() && e.target.value.trim() !== d.name) {
                    void onRename(d.id, e.target.value.trim());
                  }
                }}
              />
              <button type="button" className="btn-ghost text-xs text-red-300" onClick={() => void onDelete(d.id)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>
    </DashboardShell>
  );
}
