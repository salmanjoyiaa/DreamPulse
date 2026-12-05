import Link from "next/link";
import { ContactForm } from "../_components/contact-form";
import { MarketingNav } from "../_components/marketing-nav";

const tiers = [
  {
    id: "basic",
    name: "Basic",
    blurb: "Attendance, breaks, shifts and standard reports for growing teams.",
    features: ["Employee management", "Clock-in / clock-out", "Breaks", "Basic shifts", "Attendance reports"],
  },
  {
    id: "pro",
    name: "Pro",
    blurb: "Project time, activity signals and approval workflows for operational control.",
    features: ["Everything in Basic", "Projects & timers", "Activity signals", "Approvals", "Advanced reports"],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    blurb: "Advanced permissions, audit and multi-company deployments.",
    features: ["Everything in Pro", "Advanced permissions", "Audit controls", "Integrations", "Custom limits"],
  },
];

export default function PricingPage() {
  return (
    <div className="noise min-h-screen">
      <MarketingNav />
      <main className="mx-auto max-w-5xl px-6 py-16">
      <div className="mb-8 flex justify-end">
        <Link href="/login" className="text-sm text-[color:var(--muted)] hover:text-[color:var(--ink)]">
          Already provisioned? Log in
        </Link>
      </div>
      <h1 className="display text-4xl md:text-5xl">Plans for attendance that fits your organization.</h1>
      <p className="mt-4 max-w-2xl text-[color:var(--muted)]">
        DreamPulse is sold as a provisioned attendance service — no self-serve checkout. Contact us for pricing and we
        configure your organization, plan and admin credentials.
      </p>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {tiers.map((t) => (
          <section key={t.name} className="rounded-xl border border-[color:var(--line)] bg-[color:var(--panel)] p-6">
            <h2 className="text-xl font-semibold text-[color:var(--pulse)]">{t.name}</h2>
            <p className="mt-3 text-sm text-[color:var(--muted)]">{t.blurb}</p>
            <ul className="mt-6 space-y-2 text-sm">
              {t.features.map((f) => (
                <li key={f}>· {f}</li>
              ))}
            </ul>
            <Link
              href={`#contact`}
              className="btn-ghost mt-6 inline-flex text-sm"
            >
              Contact for {t.name}
            </Link>
          </section>
        ))}
      </div>

      <section id="contact" className="panel mt-16 scroll-mt-24 p-6 md:p-8">
        <h2 className="display text-3xl">Contact for pricing</h2>
        <p className="mt-3 max-w-2xl text-sm text-[color:var(--muted)]">
          Tell us your company size and attendance needs. Requests land in the DreamPulse platform inbox and we reply with
          a quote and provisioning plan.
        </p>
        <div className="mt-6">
          <ContactForm source="pricing" />
        </div>
      </section>
      </main>
    </div>
  );
}
