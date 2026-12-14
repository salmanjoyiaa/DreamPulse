import type { Metadata } from "next";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { NEVER_COLLECTED } from "@dreampulse/config";
import { Button } from "@dreampulse/ui";
import { PageIntro } from "@/components/marketing/blocks";

export const metadata: Metadata = { title: "What we collect", description: "Exactly what DreamPulse records while you work, and what it never does." };

const COLLECTED = [
  { t: "Time", d: "When you clock in and out, take breaks and pause, and which project your time goes to." },
  { t: "Activity signal", d: "Whether there was keyboard or mouse input in each minute, not what it was. No input for a few minutes shows a warning, then starts a break." },
  { t: "Apps and website domains", d: "Names of the applications you use and the domain of the website (example.com), with time spent. Only if your company’s policy turns these on." },
  { t: "Screen captures", d: "Only if your company turns them on and DreamPulse approves the policy. Taken at a fixed interval while you are clocked in, blurred for admins, deleted after at most seven days." },
  { t: "Device", d: "The computer’s name, operating system and app version, so your admin can approve it." },
];

export default function WhatWeCollect() {
  return (
    <>
      <PageIntro eyebrow="Transparency" title="What DreamPulse collects." lead="This is the same list every employee sees inside the product, with the settings of their company’s active policy." />
      <section className="mx-auto grid max-w-[1100px] gap-5 px-5 sm:px-8 lg:grid-cols-2">
        <div className="card p-8">
          <h2 className="text-xl font-medium text-fg">Collected while you are clocked in</h2>
          <ul className="mt-6 space-y-5">
            {COLLECTED.map((c) => (
              <li key={c.t} className="flex gap-3">
                <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                <div>
                  <p className="font-medium text-fg">{c.t}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{c.d}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-8">
          <h2 className="text-xl font-medium text-fg">Never collected</h2>
          <ul className="mt-6 space-y-4">
            {NEVER_COLLECTED.map((n) => (
              <li key={n} className="flex gap-3 text-fg">
                <X className="mt-1 size-4 shrink-0 text-danger" aria-hidden="true" />
                {n}
              </li>
            ))}
          </ul>
          <h2 className="mt-10 text-xl font-medium text-fg">Your rights</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted">
            <li>See your own timeline, activity and every capture of you.</li>
            <li>Ask for any capture to be deleted, or for an export or deletion of your data.</li>
            <li>See each time an admin viewed one of your captures, and the reason they gave.</li>
            <li>Request a correction when your time is wrong. Nobody edits your time silently.</li>
          </ul>
        </div>
      </section>
      <section className="mx-auto max-w-[760px] px-5 py-24 text-center sm:px-8">
        <p className="text-muted">Interaction is a signal, never a score. DreamPulse does not rank people, and it never disciplines anyone automatically.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/demo">Book a demo</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/security">Security</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
