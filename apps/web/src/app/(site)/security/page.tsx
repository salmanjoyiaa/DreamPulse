import type { Metadata } from "next";
import Link from "next/link";
import { Database, Eye, FileLock2, KeyRound, ScrollText, Server, ShieldCheck, Timer } from "lucide-react";
import { Button } from "@dreampulse/ui";
import { PageIntro } from "@/components/marketing/blocks";

export const metadata: Metadata = { title: "Security", description: "How DreamPulse isolates companies, protects captures and keeps an audit trail nobody can edit." };

const ITEMS = [
  { icon: Database, title: "Isolation in the database", body: "Every table has row-level security. A person can only read their own rows; admins read their company; nothing crosses between companies. Automated tests try to break this on every change." },
  { icon: FileLock2, title: "Private capture storage", body: "Screen captures sit in a private bucket. Viewing one creates a link that expires after 60 seconds, and only after the viewer records a reason." },
  { icon: Eye, title: "Opening a capture needs a reason", body: "Captures stay blurred. An admin who opens one gives a reason, and the reason is written to the company’s audit log." },
  { icon: ScrollText, title: "Append-only audit log", body: "Sensitive actions are recorded: policy changes, approvals, exports, capture views, account changes. Database triggers reject any edit or delete." },
  { icon: KeyRound, title: "Strong sign-in", body: "Two-step verification for admins (required per company), rate-limited sign-in with generic errors, and forced password change for temporary passwords." },
  { icon: Timer, title: "Short retention", body: "Captures are deleted after the company’s retention period, seven days at most. An hourly job removes the files and records what it deleted." },
  { icon: ShieldCheck, title: "Policies need approval", body: "Companies cannot switch on screenshots alone. Each policy version is reviewed by DreamPulse and acknowledged by employees." },
  { icon: Server, title: "Hardened web app", body: "Strict content security policy, HSTS, no framing, secure cookies and server-only secrets. Desktop devices must be approved by an admin before they send data." },
];

export default function SecurityPage() {
  return (
    <>
      <PageIntro eyebrow="Security" title="Built so trust can be checked." lead="DreamPulse handles sensitive information about people at work. These are the controls that protect it." />
      <section className="mx-auto grid max-w-[1100px] gap-5 px-5 pb-16 sm:px-8 md:grid-cols-2">
        {ITEMS.map(({ icon: Icon, title, body }) => (
          <div key={title} className="card flex gap-5 p-7">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-primary/30 bg-copper text-primary">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-medium text-fg">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{body}</p>
            </div>
          </div>
        ))}
      </section>
      <section className="mx-auto max-w-[760px] px-5 pb-28 text-center sm:px-8">
        <p className="text-muted">
          Found a vulnerability? <Link href="/demo?topic=security" className="text-primary underline-offset-4 hover:underline">Tell us through the contact form</Link> and choose “Security report”. We reply within two working days and never take action against good-faith research.
        </p>
        <Button asChild variant="secondary" className="mt-6">
          <Link href="/what-we-collect">See exactly what is collected</Link>
        </Button>
      </section>
    </>
  );
}
