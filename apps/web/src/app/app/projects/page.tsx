import type { Metadata } from "next";
import { FolderKanban } from "lucide-react";
import { dayBounds, hm, localDate, startOfWeek } from "@dreampulse/core";
import { AvatarStack, Chip, EmptyState, Panel, Progress, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { loadMembers } from "@/lib/data/admin";
import { fmtDate, title } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { ProjectEditor } from "./projects-client";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/projects");
  const C = company.company_id;
  const status = (await searchParams).status === "archived" ? "archived" : "open";
  const today = localDate(Date.now(), company.timezone);
  const weekStart = dayBounds(startOfWeek(today), company.timezone).start;
  const monthStart = dayBounds(`${today.slice(0, 7)}-01`, company.timezone).start;
  const now = new Date();
  const [members, projects, assignments, teams, total, week, teamMembers, month] = await Promise.all([
    loadMembers(supabase, C),
    supabase.from("projects").select("*").eq("company_id", C).order("name"),
    supabase.from("project_assignments").select("project_id, user_id, team_id").eq("company_id", C),
    supabase.from("teams").select("id, name").eq("company_id", C).order("name"),
    supabase.rpc("project_hours", { p_company: C, p_from: "2000-01-01T00:00:00Z", p_to: now.toISOString() }),
    supabase.rpc("project_hours", { p_company: C, p_from: weekStart.toISOString(), p_to: now.toISOString() }),
    supabase.from("team_members").select("team_id, user_id").eq("company_id", C),
    supabase.rpc("project_hours", { p_company: C, p_from: monthStart.toISOString(), p_to: now.toISOString() }),
  ]);
  const monthOf = new Map((month.data ?? []).map((r) => [r.project_id, r]));
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  const totalOf = new Map((total.data ?? []).map((r) => [r.project_id, r]));
  const weekOf = new Map((week.data ?? []).map((r) => [r.project_id, r]));
  const teamName = new Map((teams.data ?? []).map((t) => [t.id, t.name]));
  const all = projects.data ?? [];
  const shown = all.filter((p) => (status === "archived" ? p.status === "archived" : p.status !== "archived"));
  const peopleOf = (id: string, team: string | null) => {
    const s = new Set<string>();
    for (const a of assignments.data ?? []) if (a.project_id === id && a.user_id) s.add(a.user_id);
    if (team) for (const tm of teamMembers.data ?? []) if (tm.team_id === team) s.add(tm.user_id);
    return [...s];
  };
  const memberOptions = members.map((m) => ({ value: m.user_id, label: m.name }));
  const teamOptions = (teams.data ?? []).map((t) => ({ value: t.id, label: t.name }));

  return (
    <>
      <PageHeader title="Projects" description="Where time goes. People pick a project when they start work; hours roll up here." actions={<ProjectEditor companyId={C} members={memberOptions} teams={teamOptions} />} />
      <SegmentedLinks
        label="Project status"
        active={status}
        className="mb-5"
        items={[
          { value: "open", label: "Active", href: "/app/projects", count: all.filter((p) => p.status !== "archived").length },
          { value: "archived", label: "Archived", href: "/app/projects?status=archived", count: all.filter((p) => p.status === "archived").length },
        ]}
      />
      {shown.length === 0 ? (
        <Panel>
          <EmptyState icon={<FolderKanban />} title={status === "archived" ? "Nothing archived" : "No projects yet"} description={status === "archived" ? undefined : "Create a project so people can log time against it."} />
        </Panel>
      ) : (
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {shown.map((p) => {
            const t = Number(totalOf.get(p.id)?.seconds ?? 0);
            const w = Number(weekOf.get(p.id)?.seconds ?? 0);
            const people = peopleOf(p.id, p.team_id);
            const mo = Number(monthOf.get(p.id)?.seconds ?? 0);
            const budget = p.budget_hours ? p.budget_hours * 3600 : 0;
            const pct = budget ? Math.round((mo / budget) * 100) : 0;
            const overdue = p.due_on && p.due_on < today && p.status === "active";
            return (
              <li key={p.id} className="card flex min-w-0 flex-col p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl font-mono text-xs font-semibold text-bg" style={{ background: p.color }}>
                      {p.code}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-fg">{p.name}</p>
                      <p className="truncate text-xs text-muted">
                        {p.owner_user_id ? `Owner ${nameOf.get(p.owner_user_id) ?? "—"}` : "No owner"}
                        {p.team_id ? ` · ${teamName.get(p.team_id)}` : ""}
                      </p>
                    </div>
                  </div>
                  <ProjectEditor
                    companyId={C}
                    members={memberOptions}
                    teams={teamOptions}
                    project={{
                      id: p.id, name: p.name, code: p.code, color: p.color, owner: p.owner_user_id, team: p.team_id, budget_hours: p.budget_hours, due_on: p.due_on, billable: p.billable,
                      allow_unassigned: p.allow_unassigned, status: p.status as "active" | "paused" | "archived",
                      people: (assignments.data ?? []).filter((a) => a.project_id === p.id && a.user_id).map((a) => a.user_id!),
                    }}
                  />
                </div>
                <div className="mt-5 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted">This week</p>
                    <p className="display mt-1 text-2xl text-fg">{hm(w, { short: true })}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">All time</p>
                    <p className="display mt-1 text-2xl text-fg">{Math.round(t / 3600).toLocaleString()}h</p>
                  </div>
                </div>
                {budget ? (
                  <div className="mt-4">
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="text-muted">
                        {Math.round(mo / 3600).toLocaleString()}h of {p.budget_hours?.toLocaleString()}h this month
                      </span>
                      <span className={pct > 100 ? "text-danger" : pct > 85 ? "text-accent" : "text-fg"}>{pct}%</span>
                    </div>
                    <Progress value={mo} max={budget} tone={pct > 100 ? "danger" : pct > 85 ? "amber" : "gradient"} label={`${p.name} budget used`} />
                  </div>
                ) : null}
                <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                  <AvatarStack names={people.map((u) => nameOf.get(u) ?? "?")} max={5} size={26} />
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {p.billable ? <Chip tone="success" dot={false}>Billable</Chip> : null}
                    {overdue ? <Chip tone="danger">Due {fmtDate(p.due_on!, { day: "numeric", month: "short" })}</Chip> : p.due_on ? <Chip tone="neutral" dot={false}>Due {fmtDate(p.due_on, { day: "numeric", month: "short" })}</Chip> : null}
                    {p.status !== "active" ? <Chip tone={STATUS_TONE[p.status] ?? "neutral"}>{title(p.status)}</Chip> : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
