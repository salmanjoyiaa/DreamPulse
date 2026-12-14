import type { Metadata } from "next";
import Link from "next/link";
import { Check, Mail } from "lucide-react";
import { PLAN_FEATURES, PLANS } from "@dreampulse/config";
import { Button, cn } from "@dreampulse/ui";
import { PageIntro } from "@/components/marketing/blocks";
import { publicSettings } from "@/lib/public-settings";

export const metadata: Metadata = { title: "Pricing", description: "Three plans, priced per seat for your team. Contact us for a quote." };

// Picks up a changed contact email within five minutes (and at once after saving in Platform → Settings).
export const revalidate = 300;

const FEATURES: Record<keyof typeof PLANS, string[]> = {
  basic: ["attendance", "breaks", "leave", "basic_reports"],
  pro: ["shifts", "projects", "screenshots", "activity", "approvals", "advanced_reports"],
  enterprise: ["audit_export", "sso", "api"],
};
const FAQ = [
  { q: "What counts as a seat?", a: "One seat per active person in your company, admins included. Deactivating someone frees their seat right away." },
  { q: "How much does it cost?", a: "Each plan is priced per active seat, with discounts for annual billing and larger teams. Contact us with your team size and we will send a quote the same working day." },
  { q: "Is there a contract?", a: "Monthly or annual, invoiced. Change seats or plan at any time by contacting us; changes apply from the next invoice." },
  { q: "Can we turn screenshots off?", a: "Yes. Screenshots are off by default on every plan. Turning them on needs a new policy version that DreamPulse reviews, and every employee sees the change." },
  { q: "Where is our data stored?", a: "In the region you choose when we set up your company: EU (Frankfurt), US East or Asia Pacific (Singapore). Screen captures are kept for seven days at most." },
];

export default async function PricingPage() {
  const { contact_email: email, sales_note: note } = await publicSettings();
  const contactHref = (plan: string) =>
    email ? `mailto:${email}?subject=${encodeURIComponent(`DreamPulse ${plan} pricing`)}` : `/demo?plan=${plan.toLowerCase()}`;
  return (
    <>
      <PageIntro eyebrow="Pricing" title="Plans for every team." lead="Priced per seat for the people you track. Every plan includes the desktop app for Windows, macOS and Linux, and the same privacy guarantees. Contact us for a quote." />
      <section className="mx-auto grid max-w-[1100px] gap-5 px-5 sm:px-8 lg:grid-cols-3">
        {(["basic", "pro", "enterprise"] as const).map((id, i) => {
          const featured = id === "pro";
          return (
            <div key={id} className={cn("card relative flex flex-col p-8", featured && "border-primary/50 bg-[linear-gradient(180deg,rgba(250,100,54,.12),transparent_40%)]")}>
              {featured ? <span className="absolute top-6 right-6 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-bg">Most teams</span> : null}
              <h2 className="display text-2xl text-fg">{PLANS[id].name}</h2>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="display text-3xl text-fg">Contact us</span>
                <span className="text-sm text-muted">for pricing</span>
              </p>
              <p className="mt-2 text-sm text-muted">{i === 0 ? "Attendance for any team" : i === 1 ? "Everything in Basic, plus" : "Everything in Pro, plus"}</p>
              <ul className="mt-6 space-y-3 text-sm">
                {FEATURES[id].map((f) => (
                  <li key={f} className="flex gap-2.5 text-fg">
                    <Check className={cn("mt-0.5 size-4 shrink-0", PLAN_FEATURES[f]?.roadmap ? "text-faint" : "text-success")} aria-hidden="true" />
                    <span>
                      {PLAN_FEATURES[f]?.label}
                      {PLAN_FEATURES[f]?.roadmap ? <span className="ml-1.5 text-xs text-muted">On the roadmap</span> : null}
                    </span>
                  </li>
                ))}
                {id === "enterprise" ? (
                  <li className="flex gap-2.5 text-fg">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> Guided onboarding and a named contact
                  </li>
                ) : null}
              </ul>
              <div className="mt-auto pt-8">
                <Button asChild className="w-full" variant={featured ? "primary" : "secondary"} size="lg">
                  <a href={contactHref(PLANS[id].name)}>
                    <Mail /> Contact us for pricing
                  </a>
                </Button>
                <Link href={`/demo?plan=${id}`} className="mt-3 block text-center text-sm text-muted hover:text-primary">
                  Or book a demo
                </Link>
              </div>
            </div>
          );
        })}
      </section>
      <section className="mx-auto mt-10 max-w-[1100px] px-5 sm:px-8">
        <div className="card flex flex-col items-start justify-between gap-4 p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-medium text-fg">Talk to sales</h2>
            <p className="mt-1 text-sm text-muted">{note || "Tell us your team size and the plan you are looking at. We reply within one working day."}</p>
          </div>
          {email ? (
            <Button asChild size="lg">
              <a href={`mailto:${email}`}>
                <Mail /> {email}
              </a>
            </Button>
          ) : (
            <Button asChild size="lg">
              <Link href="/demo">Contact us</Link>
            </Button>
          )}
        </div>
      </section>
      <section className="mx-auto max-w-[760px] px-5 py-24 sm:px-8">
        <h2 className="display text-3xl text-fg">Questions</h2>
        <dl className="mt-8 divide-y divide-border border-y border-border">
          {FAQ.map((f) => (
            <div key={f.q} className="py-6">
              <dt className="font-medium text-fg">{f.q}</dt>
              <dd className="mt-2 text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
