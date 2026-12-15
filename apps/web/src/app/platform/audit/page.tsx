import type { Metadata } from "next";
import Link from "next/link";
import { Button, Panel, cn } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { actionLabel, fmtDateTime } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Audit log" };
const PAGE = 50;
const FILTERS: Record<string, { label: string; like: string[] }> = {
  all: { label: "Everything", like: [] },
  platform: { label: "Platform", like: ["company.", "policy.approve", "policy.reject", "seed.", "job.", "retention."] },
  captures: { label: "Capture views", like: ["capture.view"] },
  security: { label: "Security", like: ["member.", "auth.", "device."] },
  exports: { label: "Exports", like: ["report.export"] },
};

export default async function PlatformAudit({ searchParams }: { searchParams: Promise<{ f?: string; page?: string; q?: string }> }) {
  await requirePlatform("/platform/audit");
  const sp = await searchParams;
  const f = FILTERS[sp.f ?? ""] ? sp.f! : "all";
  const page = Math.max(0, Number(sp.page ?? 0) | 0);
  const db = adminClient();
  let q = db.from("audit_log").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
  if (FILTERS[f]!.like.length) q = q.or(FILTERS[f]!.like.map((p) => `action.like.${p}*`).join(","));
  const [{ data, count }, { data: companies }] = await Promise.all([q, db.from("companies").select("id, name")]);
  const nameOf = new Map((companies ?? []).map((c) => [c.id, c.name]));
  const pages = Math.ceil((count ?? 0) / PAGE);
  const href = (o: { f?: string; page?: number }) => {
    const p = new URLSearchParams();
    if ((o.f ?? f) !== "all") p.set("f", o.f ?? f);
    if (o.page) p.set("page", String(o.page));
    return `/platform/audit${p.size ? `?${p}` : ""}`;
  };
  return (
    <>
      <PageHeader title="Audit log" description="Every company, append-only. Database triggers reject edits and deletes." />
      <div className="mb-5 flex flex-wrap gap-2">
        {Object.entries(FILTERS).map(([k, v]) => (
          <Link key={k} href={href({ f: k, page: 0 })} className={cn("rounded-full border px-3 py-1.5 text-xs", k === f ? "border-primary/40 bg-copper text-fg" : "border-border text-muted hover:text-fg")}>
            {v.label}
          </Link>
        ))}
      </div>
      <Panel bodyClassName="-m-5 overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <caption className="sr-only">Audit log</caption>
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="px-5 py-3 font-normal">When (UTC)</th>
              <th scope="col" className="px-3 py-3 font-normal">Company</th>
              <th scope="col" className="px-3 py-3 font-normal">Who</th>
              <th scope="col" className="px-3 py-3 font-normal">Action</th>
              <th scope="col" className="px-5 py-3 font-normal">Reason</th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((a) => (
              <tr key={a.id} className="border-b border-border/70 align-top last:border-0">
                <td className="px-5 py-2.5 whitespace-nowrap text-muted tabular">{fmtDateTime(a.created_at, "UTC")}</td>
                <td className="px-3 py-2.5 text-muted">{a.company_id ? (nameOf.get(a.company_id) ?? "Deleted company") : "Platform"}</td>
                <td className="px-3 py-2.5 text-fg">{a.actor_label}</td>
                <td className="px-3 py-2.5">
                  <span title={a.action} className="text-muted">{actionLabel(a.action)}</span>
                </td>
                <td className="max-w-[340px] px-5 py-2.5 text-muted">{a.reason ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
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
                <Link href={href({ page: page - 1 })}>Newer</Link>
              </Button>
            )}
            {page + 1 >= pages ? (
              <Button variant="secondary" size="sm" disabled>Older</Button>
            ) : (
              <Button asChild variant="secondary" size="sm">
                <Link href={href({ page: page + 1 })}>Older</Link>
              </Button>
            )}
          </span>
        </nav>
      ) : null}
    </>
  );
}
