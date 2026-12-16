import type { Metadata } from "next";
import { Check, FileText, Mail } from "lucide-react";
import { PLAN_FEATURES, PLANS } from "@dreampulse/config";
import { Button, cn } from "@dreampulse/ui";
import { PageIntro } from "@/components/marketing/blocks";
import { publicSettings } from "@/lib/public-settings";
import { QuoteForm } from "@/components/marketing/quote-form";

export const metadata: Metadata = { title: "Pricing", description: "Three plans, priced per seat for your team. Contact us for a quote." };

// Picks up a changed contact email within five minutes (and at once after saving in Platform → Settings).
export const revalidate = 300;

const FEATURES: Record<keyof typeof PLANS, string[]> = {
  basic: ["attendance", "breaks", "leave", "basic_reports"],
  pro: ["shifts", "projects", "screenshots", "activity", "approvals", "advanced_reports"],
  enterprise: ["payroll", "audit_export", "sso", "api"],
};
const FAQ = [
  { q: "What counts as a seat?", a: "One seat per active person in your company, admins included. Deactivating someone frees their seat right away." },
  { q: "How much does it cost?", a: "Each plan is priced per employee per month, with discounts for annual billing and larger teams. Request a quotation above with your expected team size and we reply within one working day." },
  { q: "Is there a contract?", a: "Monthly or annual, invoiced. Change seats or plan at any time by contacting us; changes apply from the next invoice." },
  { q: "Can we turn screenshots off?", a: "Yes. Screenshots are off by default. Your admin switches them on or off in one place, and employees see every screenshot of their own screen in their dashboard." },
  { q: "Where is our data stored?", a: "In the region you choose when we set up your company: EU (Frankfurt), US East or Asia Pacific (Singapore). Screen captures are kept for 30 days at most, or less if your company chooses." },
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
                  <a href={`#quote`} data-plan={id}>
                    <FileText /> Request a quote
                  </a>
                </Button>
                <a href={contactHref(PLANS[id].name)} className="mt-3 flex items-center justify-center gap-1.5 text-sm text-muted hover:text-primary">
                  <Mail className="size-3.5" aria-hidden="true" /> Or email sales
                </a>
              </div>
            </div>
          );
        })}
      </section>
      <section id="quote" className="mx-auto mt-16 max-w-[1100px] scroll-mt-24 px-5 sm:px-8">
        <div className="card grid overflow-hidden lg:grid-cols-[0.85fr_1.15fr]">
          <div className="relative flex flex-col justify-between gap-10 border-b border-border bg-[radial-gradient(ellipse_at_0%_0%,rgba(250,100,54,.18),transparent_60%)] p-8 lg:border-r lg:border-b-0 sm:p-10">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] text-primary uppercase">Request a quotation</p>
              <h2 className="display mt-3 text-3xl leading-tight text-fg sm:text-4xl">Priced per employee. Quoted for your team.</h2>
              <p className="mt-4 text-muted">{note || "Tell us how many people you’ll track and how you’d like to pay. A person on our team replies within one working day with a written quote."}</p>
            </div>
            <ul className="space-y-3 text-sm text-fg">
              {["Volume pricing from 50 employees", "Two months free on annual billing", "Guided setup, admin accounts created for you", "No card needed to get a quote"].map((x) => (
                <li key={x} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> {x}
                </li>
              ))}
            </ul>
            {email ? (
              <p className="text-sm text-muted">
                Prefer email? <a className="text-fg underline decoration-border-strong underline-offset-4 hover:decoration-primary" href={`mailto:${email}`}>{email}</a>
              </p>
            ) : null}
          </div>
          <QuoteForm />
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
