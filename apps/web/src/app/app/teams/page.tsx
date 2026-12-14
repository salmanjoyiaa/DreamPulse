import type { Metadata } from "next";
import { UsersRound } from "lucide-react";
import { AvatarStack, EmptyState, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { loadMembers } from "@/lib/data/admin";
import { requireArea } from "@/lib/session";
import { DepartmentActions, NewDepartment, TeamEditor } from "./teams-client";

export const metadata: Metadata = { title: "Teams" };

export default async function TeamsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/teams");
  const view = (await searchParams).view === "departments" ? "departments" : "teams";
  const C = company.company_id;
  const [members, teams, teamMembers, departments, projects] = await Promise.all([
    loadMembers(supabase, C),
    supabase.from("teams").select("*").eq("company_id", C).order("name"),
    supabase.from("team_members").select("team_id, user_id").eq("company_id", C),
    supabase.from("departments").select("*").eq("company_id", C).order("name"),
    supabase.from("projects").select("id, name, code, color, team_id").eq("company_id", C).neq("status", "archived"),
  ]);
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  const memberOptions = members.map((m) => ({ value: m.user_id, label: m.name }));
  const byTeam = new Map<string, string[]>();
  for (const tm of teamMembers.data ?? []) byTeam.set(tm.team_id, [...(byTeam.get(tm.team_id) ?? []), tm.user_id]);

  return (
    <>
      <PageHeader
        title={view === "teams" ? "Teams" : "Departments"}
        description={view === "teams" ? "Groups for coverage, projects and shift swaps" : "Where people sit in the organisation"}
        actions={view === "teams" ? <TeamEditor companyId={C} members={memberOptions} /> : <NewDepartment companyId={C} />}
      />
      <div className="mb-5">
        <SegmentedLinks
          label="People views"
          active={view}
          items={[
            { value: "people", label: "People", href: "/app/people", count: members.length },
            { value: "teams", label: "Teams", href: "/app/teams", count: teams.data?.length },
            { value: "departments", label: "Departments", href: "/app/teams?view=departments", count: departments.data?.length },
          ]}
        />
      </div>
      {view === "teams" ? (
        (teams.data ?? []).length === 0 ? (
          <Panel>
            <EmptyState icon={<UsersRound />} title="No teams yet" description="Create teams to assign projects to groups and to plan coverage." />
          </Panel>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {(teams.data ?? []).map((t) => {
              const ids = byTeam.get(t.id) ?? [];
              const tags = (projects.data ?? []).filter((p) => p.team_id === t.id);
              return (
                <Panel key={t.id} title={t.name} subtitle={t.description ?? undefined} action={<TeamEditor companyId={C} members={memberOptions} team={{ id: t.id, name: t.name, description: t.description ?? "", lead: t.lead_user_id, members: ids }} />}>
                  <p className="text-sm text-muted">
                    Lead <span className="text-fg">{t.lead_user_id ? (nameOf.get(t.lead_user_id) ?? "—") : "—"}</span> · {ids.length} member{ids.length === 1 ? "" : "s"}
                  </p>
                  <div className="mt-4">
                    <AvatarStack names={ids.map((i) => nameOf.get(i) ?? "?")} max={6} />
                  </div>
                  {tags.length ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {tags.map((p) => (
                        <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted">
                          <span className="size-1.5 rounded-full" style={{ background: p.color }} aria-hidden="true" />
                          {p.name}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </Panel>
              );
            })}
          </div>
        )
      ) : (
        <Panel bodyClassName="-m-6">
          <ul className="divide-y divide-border">
            {(departments.data ?? []).map((dp) => {
              const count = members.filter((m) => m.department_id === dp.id).length;
              return (
                <li key={dp.id} className="flex items-center justify-between px-6 py-4">
                  <div>
                    <p className="text-sm font-medium text-fg">{dp.name}</p>
                    <p className="text-xs text-muted">{count} member{count === 1 ? "" : "s"}</p>
                  </div>
                  <DepartmentActions companyId={C} department={{ id: dp.id, name: dp.name }} />
                </li>
              );
            })}
            {(departments.data ?? []).length === 0 ? <li className="px-6 py-10 text-center text-sm text-muted">No departments yet.</li> : null}
          </ul>
        </Panel>
      )}
    </>
  );
}
