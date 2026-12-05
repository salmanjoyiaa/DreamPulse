import Link from "next/link";
import { MarketingNav } from "../_components/marketing-nav";

export default function SecurityPage() {
  return (
    <div className="noise min-h-screen">
      <MarketingNav />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="display text-4xl">Security</h1>
        <div className="mt-8 space-y-6 text-[color:var(--muted)]">
          <p>
            <strong className="text-[color:var(--ink)]">Tenant isolation.</strong> Organization data is separated with
            PostgreSQL Row Level Security. Membership and roles gate attendance, reports and admin actions.
          </p>
          <p>
            <strong className="text-[color:var(--ink)]">Authentication.</strong> Email and password only. Incomplete
            onboarding blocks dashboards and desktop tracking. Privileged credentials stay server-side.
          </p>
          <p>
            <strong className="text-[color:var(--ink)]">Desktop installers.</strong> Employees download Windows, macOS and
            Linux builds from an authenticated download page after login.
          </p>
          <p>
            <strong className="text-[color:var(--ink)]">What we never collect.</strong> The desktop app does not record typed
            characters, passwords or clipboard contents. Activity signals are aggregate. Screenshots use private storage,
            short-lived URLs and 7-day retention.
          </p>
          <p>
            Platform superadmin actions are limited and auditable. Contact{" "}
            <Link href="/pricing#contact" className="text-[color:var(--pulse)]">
              pricing
            </Link>{" "}
            for enterprise security discussions.
          </p>
        </div>
      </main>
    </div>
  );
}
