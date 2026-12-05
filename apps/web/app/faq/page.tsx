import Link from "next/link";
import { MarketingNav } from "../_components/marketing-nav";

const faqs = [
  {
    q: "What is DreamPulse?",
    a: "An attendance and workforce time service for any organization — clock-in/out, breaks, shifts, project time, leave and reports.",
  },
  {
    q: "How do companies get started?",
    a: "Contact us for pricing. A DreamPulse platform administrator creates your organization, assigns a plan, and issues your org admin email and password. There is no public self-serve signup.",
  },
  {
    q: "How does pricing work?",
    a: "Plans are Basic, Pro and Enterprise. We quote based on team size and modules. Submit Contact for pricing on the pricing page — requests appear in our platform inbox.",
  },
  {
    q: "How do employees join?",
    a: "Your admin creates accounts with an email and temporary password, or sends an invite link. First login opens onboarding for photo, name, password and gender.",
  },
  {
    q: "Which desktops are supported?",
    a: "Windows, macOS and Linux installers are published through authenticated downloads from the employee dashboard after onboarding.",
  },
  {
    q: "What happens on break or idle?",
    a: "Employees can take a manual break and resume when ready. After five minutes of idle input the tracker auto-breaks and resumes when activity returns. Time without a selected project counts as unlogged.",
  },
  {
    q: "Is this payroll software?",
    a: "No. DreamPulse provides attendance and workforce reports only — not salary calculation.",
  },
];

export default function FaqPage() {
  return (
    <div className="noise min-h-screen">
      <MarketingNav />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="display text-4xl">FAQ</h1>
        <div className="mt-10 space-y-8">
          {faqs.map((f) => (
            <div key={f.q}>
              <h2 className="text-lg font-semibold">{f.q}</h2>
              <p className="mt-2 text-[color:var(--muted)]">{f.a}</p>
            </div>
          ))}
        </div>
        <p className="mt-12 text-sm text-[color:var(--muted)]">
          Ready to roll out?{" "}
          <Link href="/pricing#contact" className="text-[color:var(--pulse)]">
            Contact for pricing
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
