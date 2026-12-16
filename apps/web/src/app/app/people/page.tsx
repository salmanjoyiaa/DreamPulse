import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { Avatar, Chip, EmptyState, Panel, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { LIVE_TONE, loadMembers } from "@/lib/data/admin";
import { LIVE_LABEL, fmtDate } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { MemberMenu, NewEmployee, PeopleSearch } from "./people-client";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; new?: string }> }) {
  const { session, supabase, company } = await requireArea("app", "/app/people");
  const sp = await searchParams;
  const C = company.company_id;
  const status = sp.status === "deactivated" ? "deactivated" : "active";
  const [all, live, departments, shifts, teams, projects, assignments] = await Promise.all([
    loadMembers(supabase, C, { includeInactive: true }),
    supabase.from("live_status").select("user_id, status").eq("company_id", C),
    supabase.from("departments").select("id, name").eq("company_id", C).order("name"),
    supabase.from("shifts").select("id, name, starts_at, ends_at").eq("company_id", C).order("starts_at"),
    supabase.from("teams").select("id, name").eq("company_id", C).order("name"),
    supabase.from("projects").select("id, name").eq("company_id", C).eq("status", "active").order("name"),
    supabase.from("shift_assignments").select("user_id, shift:shifts(name, starts_at, ends_at)").eq("company_id", C).is("effective_to", null),
  ]);
  const liveOf = new Map((live.data ?? []).map((l) => [l.user_id, l.status]));
  const shiftOf = new Map<string, string>();
  for (const a of assignments.data ?? []) if (a.shift && !shiftOf.has(a.user_id)) shiftOf.set(a.user_id, `${a.shift.name} · ${a.shift.starts_at.slice(0, 5)}–${a.shift.ends_at.slice(0, 5)}`);
  const q = (sp.q ?? "").trim().toLowerCase();
  const rows = all.filter((m) => m.status === status && (!q || m.name.toLowerCase().includes(q) || m.username.includes(q) || (m.department ?? "").toLowerCase().includes(q)));
  const activeCount = all.filter((m) => m.status === "active").length;
  const opts = {
    departments: (departments.data ?? []).map((d) => ({ value: d.id, label: d.name })),
    shifts: (shifts.data ?? []).map((s) => ({ value: s.id, label: `${s.name} · ${s.starts_at.slice(0, 5)}–${s.ends_at.slice(0, 5)}` })),
    teams: (teams.data ?? []).map((t) => ({ value: t.id, label: t.name })),
    projects: (projects.data ?? []).map((p) => ({ value: p.id, label: p.name })),
  };

  return (
    <>
      <PageHeader
        title="People"
        description={`${activeCount} of ${company.seat_limit} seats used · ${company.company_slug}`}
        actions={<NewEmployee companyId={C} companySlug={company.company_slug} seatsLeft={company.seat_limit - activeCount} defaultOpen={sp.new === "1"} options={opts} />}
      />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedLinks
          label="People views"
          active="people"
          items={[
            { value: "people", label: "People", href: "/app/people", count: activeCount },
            { value: "teams", label: "Teams", href: "/app/teams" },
            { value: "departments", label: "Departments", href: "/app/teams?view=departments" },
          ]}
        />
        <div className="flex items-center gap-2">
          <PeopleSearch initial={sp.q ?? ""} />
          <SegmentedLinks
            label="Status"
            active={status}
            items={[
              { value: "active", label: "Active", href: `/app/people?status=active${q ? `&q=${encodeURIComponent(q)}` : ""}` },
              { value: "deactivated", label: "Deactivated", href: `/app/people?status=deactivated${q ? `&q=${encodeURIComponent(q)}` : ""}` },
            ]}
          />
        </div>
      </div>
      <Panel bodyClassName="-mx-5 -mb-5 -mt-5 overflow-x-auto">
        {rows.length === 0 ? (
          <EmptyState icon={<Users />} title={q ? "No one matches that search" : status === "active" ? "No one here yet" : "No deactivated members"} description={status === "active" && !q ? "Add your first employee to start tracking time." : undefined} />
        ) : (
          <table className="w-full min-w-[860px] text-sm">
            <caption className="sr-only">Members of {company.company_name}</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th scope="col" className="px-5 py-3.5 font-normal">Member</th>
                <th scope="col" className="px-3 py-3.5 font-normal">Department</th>
                <th scope="col" className="px-3 py-3.5 font-normal">Role</th>
                <th scope="col" className="px-3 py-3.5 font-normal">Shift</th>
                <th scope="col" className="px-3 py-3.5 font-normal">{status === "active" ? "Now" : "Since"}</th>
                <th scope="col" className="px-5 py-3.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const s = liveOf.get(m.user_id) ?? "not_started";
                return (
                  <tr key={m.user_id} className="border-b border-border/70 last:border-0 hover:bg-white/[.015]">
                    <td className="px-5 py-3.5">
                      <Link href={`/app/people/${m.user_id}`} className="group flex items-center gap-3">
                        <Avatar name={m.name} src={m.avatar} size={36} presence={m.status === "active" && m.role !== "admin" ? LIVE_TONE[s] : null} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-fg group-hover:text-primary">{m.name}</span>
                          <span className="block truncate text-xs text-muted">@{m.username}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-muted">{m.department ?? "—"}</td>
                    <td className="px-3 py-3.5">
                      {m.is_owner ? <Chip tone="primary">Owner</Chip> : m.role === "admin" ? <Chip tone="primary" dot={false}>Admin</Chip> : <span className="text-muted">{m.title ?? "Employee"}</span>}
                    </td>
                    <td className="px-3 py-3.5 text-muted">{m.role === "admin" ? "—" : (shiftOf.get(m.user_id) ?? "—")}</td>
                    <td className="px-3 py-3.5">{m.role === "admin" && m.status === "active" ? <span className="text-muted">Not tracked</span> : m.status === "active" ? <Chip tone={STATUS_TONE[s] ?? "neutral"}>{LIVE_LABEL[s] ?? s}</Chip> : <span className="text-muted">{fmtDate(m.joined_at.slice(0, 10))}</span>}</td>
                    <td className="px-5 py-3.5 text-right">
                      <MemberMenu companyId={C} member={{ user_id: m.user_id, name: m.name, role: m.role, title: m.title, department_id: m.department_id, status: m.status, is_owner: m.is_owner }} isSelf={m.user_id === session.user_id} departments={opts.departments} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}
