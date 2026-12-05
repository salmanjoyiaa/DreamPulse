import { AppShell } from "../../_components/app-shell";

const projects = [
  { name: "Guest messaging", logged: "128h", allocated: "160h", pct: 80 },
  { name: "Check-in operations", logged: "96h", allocated: "120h", pct: 80 },
  { name: "Channel manager sync", logged: "54h", allocated: "80h", pct: 67 },
  { name: "Owner reporting", logged: "41h", allocated: "40h", pct: 100 },
  { name: "Property onboarding", logged: "22h", allocated: "60h", pct: 37 },
];

export default function EmployeeProjectsPage() {
  return (
    <AppShell title="Projects" subtitle="Assigned project workload and allocation">
      <section className="panel mt-6 space-y-3 p-4">
        {projects.map((project) => (
          <article key={project.name} className="rounded-lg border border-[color:var(--line)] p-3 transition hover:border-[color:var(--pulse)]/40">
            <div className="flex items-center justify-between text-sm">
              <p>{project.name}</p>
              <p className="text-[color:var(--muted)]">
                {project.logged} / {project.allocated}
              </p>
            </div>
            <div className="mt-2 h-2 rounded bg-white/10">
              <div className="h-2 rounded bg-[color:var(--pulse)]" style={{ width: `${project.pct}%` }} />
            </div>
          </article>
        ))}
      </section>
    </AppShell>
  );
}
