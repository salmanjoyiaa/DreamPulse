import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Chip, Panel, StatCard } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { fmtDateTime } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";
import { AddSuperAdmin, RemoveSuperAdmin } from "./super-admins";

export const metadata: Metadata = { title: "Access reviews" };

export default async function AccessPage() {
  const { session, supabase } = await requirePlatform("/platform/access");
  const db = adminClient();
  const [{ data: admins }, { data: superRows }] = await Promise.all([supabase.rpc("platform_admins_list"), db.from("platform_admins").select("user_id, created_at")]);
  const { data: superProfiles } = await db.from("profiles").select("id, full_name, email").in("id", (superRows ?? []).map((s) => s.user_id));
  const supers = (superRows ?? []).map((s) => ({ ...s, profile: (superProfiles ?? []).find((p) => p.id === s.user_id) }));
  const list = admins ?? [];
  const stale = list.filter((a) => !a.last_sign_in_at || Date.parse(a.last_sign_in_at) < Date.now() - 90 * 86400_000);
  const noMfa = list.filter((a) => !a.mfa);
  return (
    <>
      <PageHeader title="Access reviews" description="Who can see company data. Review admins without two-step verification and accounts unused for 90 days." />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 sm:grid-cols-3 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="Company admins" value={list.length} note={`${new Set(list.map((a) => a.company_id)).size} companies`} />
        <StatCard label="Without two-step" value={noMfa.length} tone={noMfa.length ? "warn" : "up"} note="Enforced where the company requires it" />
        <StatCard label="Unused 90 days" value={stale.length} tone={stale.length ? "warn" : "muted"} note="Consider removing admin rights" />
      </div>
      <Panel title="Platform super admins" className="mt-5" action={<AddSuperAdmin />}>
        <ul className="divide-y divide-border">
          {(supers ?? []).map((s) => (
            <li key={s.user_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 text-sm">
              <span className="flex min-w-0 items-center gap-3">
                <Avatar name={s.profile?.full_name ?? "?"} size={30} />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-fg">{s.profile?.full_name}</span>
                  <span className="block truncate text-xs text-muted">{s.profile?.email}</span>
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="text-xs text-faint">since {fmtDateTime(s.created_at, "UTC")}</span>
                <RemoveSuperAdmin user={s.user_id} name={s.profile?.full_name ?? "this person"} self={s.user_id === session.user_id} />
              </span>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Company admins" className="mt-5" bodyClassName="-mx-5 -mb-5 overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="px-5 py-3 font-normal">Admin</th>
              <th scope="col" className="px-3 py-3 font-normal">Company</th>
              <th scope="col" className="px-3 py-3 font-normal">Two-step</th>
              <th scope="col" className="px-5 py-3 font-normal">Last sign-in</th>
            </tr>
          </thead>
          <tbody>
            {[...list].sort((a, b) => Number(a.mfa) - Number(b.mfa) || (a.last_sign_in_at ?? "").localeCompare(b.last_sign_in_at ?? "")).map((a) => (
              <tr key={`${a.company_id}-${a.user_id}`} className="border-b border-border/70 last:border-0">
                <td className="px-5 py-2.5">
                  <span className="block text-fg">
                    {a.full_name} {a.is_owner ? <span className="text-xs text-muted">· owner</span> : null}
                  </span>
                  <span className="block text-xs text-muted">{a.email}</span>
                </td>
                <td className="px-3 py-2.5">
                  <Link href={`/platform/companies/${a.company_id}`} className="text-muted hover:text-primary">
                    {a.company_name}
                  </Link>
                </td>
                <td className="px-3 py-2.5">
                  <Chip tone={a.mfa ? "success" : "warning"}>{a.mfa ? "On" : "Off"}</Chip>
                </td>
                <td className="px-5 py-2.5 text-muted">{a.last_sign_in_at ? fmtDateTime(a.last_sign_in_at, "UTC") : <span className="text-accent">Never</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
