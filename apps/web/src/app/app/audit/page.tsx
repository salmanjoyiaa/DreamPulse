import type { Metadata } from "next";
import Link from "next/link";
import { ScrollText } from "lucide-react";
import { Button, EmptyState, Panel, cn } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { loadMembers } from "@/lib/data/admin";
import { actionLabel, fmtDateTime, title } from "@/lib/labels";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Audit log" };
const PAGE = 50;
const GROUPS: Record<string, { label: string; prefix: string[] }> = {
  all: { label: "Everything", prefix: [] },
  capture: { label: "Captures", prefix: ["capture."] },
  people: { label: "People", prefix: ["member.", "team.", "department."] },
  requests: { label: "Requests", prefix: ["leave.", "correction.", "swap.", "privacy."] },
  policy: { label: "Policy", prefix: ["policy."] },
  devices: { label: "Devices", prefix: ["device."] },
  time: { label: "Time", prefix: ["time.", "entry."] },
};

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ group?: string; page?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/audit");
  const sp = await searchParams;
  const group = GROUPS[sp.group ?? ""] ? sp.group! : "all";
  const page = Math.max(0, Number(sp.page ?? 0) | 0);
  let q = supabase
    .from("audit_log")
    .select("id, created_at, actor_label, action, target_type, reason, subject_user_id", { count: "exact" })
    .eq("company_id", company.company_id)
    .order("created_at", { ascending: false })
    .range(page * PAGE, page * PAGE + PAGE - 1);
  const prefixes = GROUPS[group]!.prefix;
  if (prefixes.length) q = q.or(prefixes.map((p) => `action.like.${p}*`).join(","));
  const [{ data, count }, members] = await Promise.all([q, loadMembers(supabase, company.company_id, { includeInactive: true })]);
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  const pages = Math.ceil((count ?? 0) / PAGE);
  const link = (o: { group?: string; page?: number }) => {
    const p = new URLSearchParams();
    const g = o.group ?? group;
    if (g !== "all") p.set("group", g);
    if (o.page) p.set("page", String(o.page));
    return `/app/audit${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Audit log" description="Every sensitive action, who did it and why. Entries cannot be edited or deleted." />
      <div className="mb-5 flex flex-wrap gap-2">
        {Object.entries(GROUPS).map(([k, g]) => (
          <Link key={k} href={link({ group: k, page: 0 })} className={cn("rounded-full border px-3 py-1.5 text-xs", k === group ? "border-primary/40 bg-copper text-fg" : "border-border text-muted hover:text-fg")}>
            {g.label}
          </Link>
        ))}
      </div>
      <Panel bodyClassName="-m-5 overflow-x-auto">
        {(data ?? []).length === 0 ? (
          <EmptyState icon={<ScrollText />} title="Nothing recorded" />
        ) : (
          <table className="w-full min-w-[820px] text-sm">
            <caption className="sr-only">Audit log entries</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th scope="col" className="px-5 py-3.5 font-normal">When</th>
                <th scope="col" className="px-3 py-3.5 font-normal">Who</th>
                <th scope="col" className="px-3 py-3.5 font-normal">Action</th>
                <th scope="col" className="px-3 py-3.5 font-normal">About</th>
                <th scope="col" className="px-5 py-3.5 font-normal">Reason</th>
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((a) => (
                <tr key={a.id} className="border-b border-border/70 align-top last:border-0">
                  <td className="px-5 py-3 whitespace-nowrap text-muted tabular">{fmtDateTime(a.created_at, company.timezone)}</td>
                  <td className="px-3 py-3 text-fg">{a.actor_label}</td>
                  <td className="px-3 py-3">
                    <span title={a.action} className={cn("text-[13.5px]", a.action.startsWith("capture.view") ? "text-accent" : "text-muted")}>{actionLabel(a.action)}</span>
                  </td>
                  <td className="px-3 py-3 text-muted">{(a.subject_user_id && nameOf.get(a.subject_user_id)) ?? (a.target_type ? title(a.target_type) : "—")}</td>
                  <td className="max-w-[360px] px-5 py-3 text-muted">{a.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      {pages > 1 ? (
        <nav className="mt-5 flex items-center justify-between text-sm" aria-label="Pages">
          <span className="text-muted">
            Page {page + 1} of {pages} · {count?.toLocaleString()} entries
          </span>
          <span className="flex gap-2">
            {page === 0 ? (
              <Button variant="secondary" size="sm" disabled>Newer</Button>
            ) : (
              <Button asChild variant="secondary" size="sm">
                <Link href={link({ page: page - 1 })}>Newer</Link>
              </Button>
            )}
            {page + 1 >= pages ? (
              <Button variant="secondary" size="sm" disabled>Older</Button>
            ) : (
              <Button asChild variant="secondary" size="sm">
                <Link href={link({ page: page + 1 })}>Older</Link>
              </Button>
            )}
          </span>
        </nav>
      ) : null}
    </>
  );
}
