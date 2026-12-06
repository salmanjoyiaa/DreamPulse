"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";
import { OrgRoleSchema, type OrgRole } from "../../_lib/security";

type EmployeeRow = {
  membershipId: string;
  userId: string;
  email: string | null;
  fullName: string;
  role: string;
  department: string | null;
  isActive: boolean;
  invitePending: boolean;
  liveStatus: string;
  lastPulseAt: string | null;
};

const ROLE_OPTIONS = OrgRoleSchema.options.filter(
  (r) => r !== "owner" && r !== "superadmin",
);

export default function PeoplePage() {
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<OrgRole>("employee");
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");
  const [useInvite, setUseInvite] = useState(true);
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/employees");
    const body = (await res.json()) as { employees?: EmployeeRow[]; message?: string; error?: string };
    if (!res.ok) {
      setError(body.message ?? body.error ?? "Failed to load people");
      setEmployees([]);
      setLoading(false);
      return;
    }
    setEmployees(body.employees ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      const res = await fetch("/api/admin/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          full_name: fullName,
          role,
          department: department || undefined,
          password: useInvite ? undefined : password || undefined,
        }),
      });
      const body = (await res.json()) as {
        error?: string;
        message?: string;
        inviteSent?: boolean;
        pending?: boolean;
      };
      if (!res.ok) {
        setFormError(body.message ?? body.error ?? "Create failed");
        return;
      }
      if (!useInvite && password) {
        setCreatedPassword(password);
      } else {
        setCreatedPassword(null);
      }
      setEmail("");
      setFullName("");
      setPassword("");
      setDepartment("");
      setUseInvite(true);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function onDeactivate(row: EmployeeRow) {
  if (!window.confirm(`Deactivate ${row.fullName}? Membership will be marked inactive.`)) {
      return;
    }
    const deleteAuth = window.confirm(
      "Also delete their Supabase Auth account? (Cancel keeps the auth user.)",
    );

    const res = await fetch(
      `/api/admin/employees?membershipId=${encodeURIComponent(row.membershipId)}&deleteAuth=${deleteAuth ? "true" : "false"}`,
      { method: "DELETE" },
    );
    if (!res.ok) {
      const body = (await res.json()) as { error?: string };
      setError(body.error ?? "Delete failed");
      return;
    }
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Team / People"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("people")}
      role="admin"
    >
      <h1 className="mb-4 text-xl font-semibold">People</h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="rounded-sm border border-white/15 bg-[color:var(--panel)]">
          <div className="border-b border-white/10 p-3 text-xs uppercase tracking-wide text-[color:var(--muted)]">
            <div className="grid grid-cols-6 gap-2">
              <span className="col-span-2">Member</span>
              <span>Role</span>
              <span>Live</span>
              <span>Status</span>
              <span />
            </div>
          </div>
          {loading ? (
            <div className="h-32 animate-pulse bg-white/5" />
          ) : error ? (
            <p className="p-4 text-sm text-[color:var(--red)]">{error}</p>
          ) : employees.length === 0 ? (
            <p className="p-4 text-sm text-[color:var(--muted)]">No members yet.</p>
          ) : (
            employees.map((row) => (
              <div
                key={row.membershipId}
                className="grid grid-cols-6 items-center gap-2 border-b border-white/5 p-3 text-sm hover:bg-white/5"
              >
                <div className="col-span-2">
                  <p className="font-medium">{row.fullName}</p>
                  <p className="text-xs text-[color:var(--muted)]">{row.email ?? "—"}</p>
                </div>
                <span>{row.role}</span>
                <span className="capitalize">{row.liveStatus.replace(/_/g, " ")}</span>
                <span className="text-xs">
                  {!row.isActive ? (
                    <span className="text-[color:var(--amber)]">Inactive</span>
                  ) : row.invitePending ? (
                    <span className="text-[color:var(--amber)]">Invite pending</span>
                  ) : (
                    <span className="text-green-400">Active</span>
                  )}
                </span>
                <button
                  type="button"
                  className="justify-self-end rounded-sm border border-[color:var(--red)]/40 px-2 py-1 text-xs text-[color:var(--red)] hover:bg-[color:var(--red)]/10"
                  disabled={!row.isActive}
                  onClick={() => void onDeactivate(row)}
                >
                  Deactivate
                </button>
              </div>
            ))
          )}
        </section>

        <section className="panel space-y-4 p-5">
          <h2 className="text-sm font-medium">Add employee</h2>
          <p className="text-xs text-[color:var(--muted)]">
            Create with email + password, or send a magic-link invite. First sign-in opens onboarding.
          </p>
          {createdPassword ? (
            <div className="rounded-sm border border-[color:var(--amber)]/40 bg-[color:var(--amber)]/10 p-3 text-xs">
              <p className="font-medium text-[color:var(--amber)]">Temporary password (copy once)</p>
              <code className="mt-1 block break-all">{createdPassword}</code>
              <button
                type="button"
                className="mt-2 underline"
                onClick={() => {
                  void navigator.clipboard.writeText(createdPassword);
                }}
              >
                Copy
              </button>
            </div>
          ) : null}
          <form onSubmit={onCreate} className="space-y-3 text-sm">
            <label className="block">
              <span className="mb-1 block text-[color:var(--muted)]">Full name</span>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-sm border border-white/10 bg-black/30 px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[color:var(--muted)]">Email (login username)</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-sm border border-white/10 bg-black/30 px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[color:var(--muted)]">Role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as OrgRole)}
                className="w-full rounded-sm border border-white/10 bg-black/30 px-3 py-2"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[color:var(--muted)]">Department (optional)</span>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-sm border border-white/10 bg-black/30 px-3 py-2"
              />
            </label>

            <label className="flex items-center gap-2 text-[color:var(--muted)]">
              <input
                type="checkbox"
                checked={useInvite}
                onChange={(e) => setUseInvite(e.target.checked)}
              />
              Send magic-link invite (no password)
            </label>

            {!useInvite ? (
              <label className="block">
                <span className="mb-1 block text-[color:var(--muted)]">Initial password</span>
                <input
                  type="password"
                  minLength={8}
                  required={!useInvite}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-sm border border-white/10 bg-black/30 px-3 py-2"
                />
              </label>
            ) : null}

            {formError ? (
              <p className="text-xs text-[color:var(--red)]">{formError}</p>
            ) : null}

            <button type="submit" disabled={busy} className="btn-primary w-full text-sm">
              {busy ? "Saving…" : useInvite ? "Create & invite" : "Create with password"}
            </button>
          </form>
        </section>
      </div>
    </DashboardShell>
  );
}