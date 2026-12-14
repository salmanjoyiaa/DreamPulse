import type { Metadata } from "next";
import { FolderKanban } from "lucide-react";
import { dayBounds, hm, localDate, startOfWeek } from "@dreampulse/core";
import { Chip, EmptyState, Panel, Progress, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { assignedProjects, secondsOf } from "@/lib/data/me";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Projects" };

export default async function MyProjectsPage() {
  const { session, supabase, company } = await requireArea("me", "/me/projects");
  const tz = company.timezone;
  const now = Date.now();
  const weekStart = dayBounds(startOfWeek(localDate(now, tz)), tz).start.getTime();
  const projects = await assignedProjects(supabase, company, session.user_id);
  const { data: entries } = await supabase
    .from("time_entries")
    .select("project_id, started_at, ended_at")
    .eq("company_id", company.company_id)
    .eq("user_id", session.user_id)
    .eq("kind", "work")
    .gte("started_at", new Date(now - 60 * 86_400_000).toISOString());
  const week = new Map<string, number>();
  const total = new Map<string, number>();
  for (const e of entries ?? []) {
    const key = e.project_id ?? "none";
    total.set(key, (total.get(key) ?? 0) + secondsOf(e, 0, Infinity, now));
    week.set(key, (week.get(key) ?? 0) + secondsOf(e, weekStart, Infinity, now));
  }
  return (
    <>
      <PageHeader title="Projects" description="Only projects an admin assigned to you or your team" />
      {projects.length === 0 ? (
        <Panel>
          <EmptyState icon={<FolderKanban />} title="No projects assigned" description="Your time is recorded as unassigned. Ask your admin to assign the projects you work on." />
        </Panel>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <Panel key={p.id} title={<span className="flex items-center gap-2.5"><span className="size-2.5 rounded-full" style={{ background: p.color }} aria-hidden="true" />{p.name}</span>} subtitle={p.code} action={<Chip tone={STATUS_TONE[p.status] ?? "neutral"}>{p.status[0]!.toUpperCase() + p.status.slice(1)}</Chip>}>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-muted">This week</dt>
                  <dd className="display mt-1 text-2xl text-fg tabular">{hm(week.get(p.id) ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Last 60 days</dt>
                  <dd className="display mt-1 text-2xl text-fg tabular">{hm(total.get(p.id) ?? 0)}</dd>
                </div>
              </dl>
              {p.budget_hours ? (
                <div className="mt-5">
                  <div className="mb-1.5 flex justify-between text-xs text-muted">
                    <span>Your share of the {p.budget_hours}h budget</span>
                    <span className="tabular">{Math.round(((total.get(p.id) ?? 0) / 3600 / p.budget_hours) * 100)}%</span>
                  </div>
                  <Progress value={(total.get(p.id) ?? 0) / 3600} max={p.budget_hours} label={`${p.name} budget share`} />
                </div>
              ) : null}
            </Panel>
          ))}
          {(week.get("none") ?? 0) > 0 ? (
            <Panel title="Unassigned time" subtitle="Work tracked without a project">
              <p className="display text-2xl text-accent tabular">{hm(week.get("none") ?? 0)}</p>
              <p className="mt-2 text-sm text-muted">This week. Use a time correction to move it to a project.</p>
            </Panel>
          ) : null}
        </div>
      )}
    </>
  );
}
