"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { adminNav } from "../../_lib/nav-groups";
import { OrgRoleSchema, type OrgRole } from "../../_lib/security";

type EmployeeRow = {
  membershipId: string;
  userId: string;
  email: string | null;
  fullName: string;
  role: string;
  department: string | null;
  title: string | null;
  isActive: boolean;
  invitePending: boolean;
  liveStatus: string;
  lastPulseAt: string | null;
};

const ROLE_OPTIONS = OrgRoleSchema.options.filter(
  (r) => r !== "owner" && r !== "superadmin",
);

type RoleFilter = "all" | OrgRole;
type LiveFilter = "all" | "working" | "on_break" | "auto_break" | "on_leave" | "offline";
type AccountFilter = "all" | "active" | "invite_pending" | "inactive";

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border px-2.5 py-1 text-xs transition-colors duration-150 ${
        active
          ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/10 text-[color:var(--text)]"
          : "border-[color:var(--line)] text-[color:var(--muted)] hover:border-[color:var(--muted)]"
      }`}
    >
      {children}
    </button>
  );
}

function accountStatus(row: EmployeeRow) {
  if (!row.isActive) return "inactive";
  if (row.invitePending) return "invite_pending";
  return "active";
}

export default function PeoplePage() {
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [liveFilter, setLiveFilter] = useState<LiveFilter>("all");
  const [accountFilter, setAccountFilter] = useState<AccountFilter>("all");

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<OrgRole>("employee");
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");
  const [useInvite, setUseInvite] = useState(true);
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [profile, setProfile] = useState({ name: "Org admin", role: "Admin" });
  const [workspace, setWorkspace] = useState("Organization");
  const [seats, setSeats] = useState<{ used: number; limit: number; planLabel?: string } | null>(null);

  const [editRow, setEditRow] = useState<EmployeeRow | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editRole, setEditRole] = useState<OrgRole>("employee");
  const [editDepartment, setEditDepartment] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    else setRefreshing(true);
    setError(null);
    const [meRes, res] = await Promise.all([fetch("/api/me"), fetch("/api/admin/employees")]);
    if (meRes.ok) {
      const me = await meRes.json();
      setProfile({
        name: me.profile?.full_name || me.user?.email || "Org admin",
        role: `${me.role || "admin"}`,
      });
      setWorkspace(me.organization?.name || "Organization");
      if (me.organization?.employeeLimit) {
        setSeats({
          used: me.organization.activeSeatCount || 0,
          limit: me.organization.employeeLimit,
          planLabel: `${me.organization.planTier || "basic"} plan`,
        });
      }
    }
    const body = (await res.json()) as { employees?: EmployeeRow[]; message?: string; error?: string };
    if (!res.ok) {
      setError(body.message ?? body.error ?? "Failed to load people");
      setEmployees([]);
    } else {
      setEmployees(body.employees ?? []);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((row) => {
      if (roleFilter !== "all" && row.role !== roleFilter) return false;
      if (liveFilter !== "all" && row.liveStatus !== liveFilter) return false;
      if (accountFilter !== "all" && accountStatus(row) !== accountFilter) return false;
      if (!q) return true;
      const hay = `${row.fullName} ${row.email ?? ""} ${row.department ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [employees, search, roleFilter, liveFilter, accountFilter]);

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
        inviteExpiresAt?: string | null;
      };
      if (!res.ok) {
        setFormError(body.message ?? body.error ?? "Create failed");
        return;
      }
      if (!useInvite && password) {
        setCreatedPassword(password);
        setInviteNotice(null);
      } else {
        setCreatedPassword(null);
        const until = body.inviteExpiresAt
          ? new Date(body.inviteExpiresAt).toLocaleString()
          : "24 hours from now";
        setInviteNotice(
          body.inviteSent
            ? `Invite email sent. Link expires ${until}. Employee sets photo, name, and password on first open.`
            : `Employee created as pending. Invite expires ${until}.`,
        );
      }
      setEmail("");
      setFullName("");
      setPassword("");
      setDepartment("");
      setUseInvite(true);
      await load({ silent: true });
    } finally {
      setBusy(false);
    }
  }

  function openEdit(row: EmployeeRow) {
    setEditRow(row);
    setEditFullName(row.fullName);
    setEditRole(row.role as OrgRole);
    setEditDepartment(row.department || "");
    setEditTitle(row.title || "");
    setEditActive(row.isActive);
    setEditError(null);
  }

  async function onSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editRow) return;
    setBusy(true);
    setEditError(null);
    try {
      const res = await fetch("/api/admin/employees", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          membershipId: editRow.membershipId,
          full_name: editFullName,
          role: editRole,
          department: editDepartment || null,
          title: editTitle || null,
          is_active: editActive,
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setEditError(body.error ?? "Update failed");
        return;
      }
      setEditRow(null);
      await load({ silent: true });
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
    await load({ silent: true });
  }

  const activeCount = employees.filter((e) => e.isActive).length;

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace={workspace}
      breadcrumb={`${workspace} / People`}
      planBadge={seats?.planLabel || "Admin"}
      seats={seats}
      profile={profile}
      groups={adminNav("people", { people: String(activeCount || "") })}
      role={profile.role}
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
      <div className="mb-6">
        <h1 className="page-title">People</h1>
        <p className="page-subtitle">
          Manage roster, invites, and live status. Invites expire in 24 hours.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="panel overflow-hidden">
          <div className="space-y-3 border-b border-[color:var(--line)] px-5 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="section-title">Directory</h2>
              <span className="text-xs tabular text-[color:var(--muted)]">
                {filtered.length} shown · {employees.length} total
              </span>
            </div>
            <input
              className="dp-input"
              placeholder="Search name, email, department…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="flex flex-wrap gap-1.5">
              <FilterChip active={roleFilter === "all"} onClick={() => setRoleFilter("all")}>
                All roles
              </FilterChip>
              {ROLE_OPTIONS.map((r) => (
                <FilterChip key={r} active={roleFilter === r} onClick={() => setRoleFilter(r)}>
                  {r}
                </FilterChip>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <FilterChip active={liveFilter === "all"} onClick={() => setLiveFilter("all")}>
                Any live
              </FilterChip>
              {(
                [
                  ["working", "Working"],
                  ["on_break", "On break"],
                  ["auto_break", "Auto break"],
                  ["on_leave", "On leave"],
                  ["offline", "Offline"],
                ] as const
              ).map(([value, label]) => (
                <FilterChip key={value} active={liveFilter === value} onClick={() => setLiveFilter(value)}>
                  {label}
                </FilterChip>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <FilterChip active={accountFilter === "all"} onClick={() => setAccountFilter("all")}>
                Any account
              </FilterChip>
              <FilterChip active={accountFilter === "active"} onClick={() => setAccountFilter("active")}>
                Active
              </FilterChip>
              <FilterChip
                active={accountFilter === "invite_pending"}
                onClick={() => setAccountFilter("invite_pending")}
              >
                Invite pending
              </FilterChip>
              <FilterChip active={accountFilter === "inactive"} onClick={() => setAccountFilter("inactive")}>
                Inactive
              </FilterChip>
            </div>
          </div>
          {loading ? (
            <div className="space-y-2 p-5">
              <SkeletonBlock className="h-10" />
              <SkeletonBlock className="h-10" />
              <SkeletonBlock className="h-10" />
            </div>
          ) : error ? (
            <p className="p-5 text-sm text-[color:var(--red)]">{error}</p>
          ) : employees.length === 0 ? (
            <EmptyState
              title="No members yet"
              description="Invite your first employee using the form on the right."
            />
          ) : filtered.length === 0 ? (
            <EmptyState title="No matches" description="Try clearing search or filters." />
          ) : (
            <div className="overflow-x-auto">
              <table className="dp-table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Live</th>
                    <th>Last pulse</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.membershipId}>
                      <td>
                        <p className="font-medium">{row.fullName}</p>
                        <p className="text-xs text-[color:var(--muted)]">{row.email ?? "—"}</p>
                      </td>
                      <td className="capitalize text-[color:var(--muted)]">{row.role}</td>
                      <td className="text-[color:var(--muted)]">{row.department || "—"}</td>
                      <td>
                        <StatusBadge status={row.liveStatus} />
                      </td>
                      <td className="text-xs text-[color:var(--muted)]">
                        {row.lastPulseAt ? new Date(row.lastPulseAt).toLocaleString() : "—"}
                      </td>
                      <td>
                        {!row.isActive ? (
                          <StatusBadge status="inactive" label="Inactive" />
                        ) : row.invitePending ? (
                          <StatusBadge status="invite_pending" label="Invite pending" />
                        ) : (
                          <StatusBadge status="active" label="Active" />
                        )}
                      </td>
                      <td className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            className="btn-ghost text-xs"
                            onClick={() => openEdit(row)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="cursor-pointer rounded-lg border border-[color:var(--red)]/35 px-2.5 py-1 text-xs text-[color:var(--red)] transition-colors duration-150 hover:bg-[color:var(--red)]/10 disabled:opacity-40"
                            disabled={!row.isActive}
                            onClick={() => void onDeactivate(row)}
                          >
                            Deactivate
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel h-fit space-y-4 p-5">
          <div>
            <h2 className="section-title">Add employee</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[color:var(--muted)]">
              Create with a temporary password, or send a one-time invite. Invites open onboarding for photo, name, and
              password.
            </p>
          </div>

          {createdPassword ? (
            <div className="rounded-xl border border-[color:var(--amber)]/40 bg-[color:var(--amber)]/10 p-3 text-xs">
              <p className="font-medium text-[color:var(--amber)]">Temporary password (copy once)</p>
              <code className="mt-1 block break-all">{createdPassword}</code>
              <button
                type="button"
                className="mt-2 cursor-pointer underline"
                onClick={() => {
                  void navigator.clipboard.writeText(createdPassword);
                }}
              >
                Copy
              </button>
            </div>
          ) : null}
          {inviteNotice ? (
            <div className="rounded-xl border border-[color:var(--green)]/35 bg-[color:var(--green)]/10 p-3 text-xs text-[color:var(--green)]">
              {inviteNotice}
            </div>
          ) : null}

          <form onSubmit={onCreate} className="space-y-3.5 text-sm">
            <label className="block">
              <span className="mb-1.5 block text-xs text-[color:var(--muted)]">Full name</span>
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="dp-input" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs text-[color:var(--muted)]">Work email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="dp-input"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs text-[color:var(--muted)]">Role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as OrgRole)}
                className="dp-input"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs text-[color:var(--muted)]">Department (optional)</span>
              <input value={department} onChange={(e) => setDepartment(e.target.value)} className="dp-input" />
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[color:var(--line)] bg-black/20 px-3 py-2.5 text-xs text-[color:var(--muted)]">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={useInvite}
                onChange={(e) => setUseInvite(e.target.checked)}
              />
              <span>Send invite email (24h · employee sets password on onboarding)</span>
            </label>

            {!useInvite ? (
              <label className="block">
                <span className="mb-1.5 block text-xs text-[color:var(--muted)]">Initial password</span>
                <input
                  type="password"
                  minLength={8}
                  required={!useInvite}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="dp-input"
                />
              </label>
            ) : null}

            {formError ? <p className="text-xs text-[color:var(--red)]">{formError}</p> : null}

            <button type="submit" disabled={busy} className="btn-primary w-full text-sm disabled:opacity-50">
              {busy ? "Saving…" : useInvite ? "Create & invite" : "Create with password"}
            </button>
          </form>
        </section>
      </div>

      {editRow ? (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 cursor-pointer bg-black/60 backdrop-blur-sm"
            aria-label="Close edit panel"
            onClick={() => setEditRow(null)}
          />
          <aside className="relative flex h-full w-[min(100%,400px)] flex-col border-l border-[color:var(--line)] bg-[color:var(--dp-bg-secondary,#151310)] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[color:var(--line)] px-5 py-4">
                <h2 className="section-title">Edit member</h2>
                <button type="button" className="btn-ghost text-xs" onClick={() => setEditRow(null)}>
                  Close
                </button>
              </div>
              <form onSubmit={onSaveEdit} className="flex flex-1 flex-col gap-3 overflow-y-auto p-5 text-sm">
                <p className="text-xs text-[color:var(--muted)]">{editRow.email ?? editRow.membershipId}</p>
                <label className="block">
                  <span className="mb-1.5 block text-xs text-[color:var(--muted)]">Full name</span>
                  <input
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="dp-input"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs text-[color:var(--muted)]">Role</span>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as OrgRole)}
                    className="dp-input"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs text-[color:var(--muted)]">Department</span>
                  <input
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                    className="dp-input"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs text-[color:var(--muted)]">Title</span>
                  <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="dp-input" />
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[color:var(--line)] px-3 py-2.5 text-xs">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                  />
                  <span>Active membership (uncheck to deactivate without deleting auth)</span>
                </label>
                {editError ? <p className="text-xs text-[color:var(--red)]">{editError}</p> : null}
                <button type="submit" disabled={busy} className="btn-primary mt-auto disabled:opacity-50">
                  {busy ? "Saving…" : "Save changes"}
                </button>
              </form>
          </aside>
        </div>
      ) : null}
    </DashboardShell>
  );
}