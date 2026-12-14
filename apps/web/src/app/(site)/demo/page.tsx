import type { Metadata } from "next";
import { CalendarCheck, Clock, ShieldCheck } from "lucide-react";
import { PageIntro } from "@/components/marketing/blocks";
import { DemoForm } from "./demo-form";

export const metadata: Metadata = { title: "Book a demo", description: "See DreamPulse with your own team’s shape of day." };

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ topic?: string; plan?: string }> }) {
  const sp = await searchParams;
  const topic = sp.topic === "security" ? "security" : sp.plan ? "pricing" : "demo";
  return (
    <>
      <PageIntro eyebrow="Contact" title={topic === "security" ? "Report a security issue." : "Book a demo."} lead={topic === "security" ? "Describe what you found. Do not include personal data of other people." : "Thirty minutes with someone who has run hospitality operations. We set up a workspace with your shifts and projects."} />
      <section className="mx-auto grid max-w-[1000px] gap-10 px-5 pb-28 sm:px-8 lg:grid-cols-[1fr_1.2fr]">
        <ul className="space-y-7">
          {[
            { icon: CalendarCheck, t: "A real walkthrough", d: "Attendance, projects, approvals and the employee view, with your questions." },
            { icon: ShieldCheck, t: "Privacy questions welcome", d: "Bring your works council or HR. We show exactly what is collected and how to turn things off." },
            { icon: Clock, t: "Reply within a working day", d: "We confirm a time by email. No sales sequence." },
          ].map(({ icon: Icon, t, d }) => (
            <li key={t} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-primary/30 bg-copper text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-medium text-fg">{t}</p>
                <p className="mt-1 text-sm text-muted">{d}</p>
              </div>
            </li>
          ))}
        </ul>
        <DemoForm topic={topic} plan={sp.plan} />
      </section>
    </>
  );
}
