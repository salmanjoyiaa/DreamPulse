"use client";

import { FormEvent, useState } from "react";

const fieldClass =
  "h-11 w-full rounded-[10px] border border-[color:var(--line)] bg-black/30 px-3 text-[color:var(--ink)] outline-none focus:border-[color:var(--pulse)]/50";

export function ContactForm({
  source = "pricing",
  defaultPlan = "",
}: {
  source?: string;
  defaultPlan?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [planInterest, setPlanInterest] = useState(defaultPlan);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const payload = {
      fullName: String(form.get("fullName") || ""),
      email: String(form.get("email") || ""),
      company: String(form.get("company") || ""),
      phone: String(form.get("phone") || ""),
      teamSize: String(form.get("teamSize") || ""),
      planInterest: String(form.get("planInterest") || planInterest || ""),
      message: String(form.get("message") || ""),
      source,
      pagePath: typeof window !== "undefined" ? window.location.pathname : "/pricing",
      website: String(form.get("website") || ""),
    };
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Could not send your request. Please try again.");
      return;
    }
    setDone(true);
    e.currentTarget.reset();
  }

  if (done) {
    return (
      <div className="rounded-xl border border-[color:var(--green)]/35 bg-[color:var(--green)]/10 p-6 text-sm">
        Thanks — we received your request. A DreamPulse specialist will follow up with pricing and provisioning next steps.
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="relative grid gap-3 md:grid-cols-2">
      <input name="fullName" required placeholder="Full name" className={fieldClass} />
      <input name="email" type="email" required placeholder="Work email" className={fieldClass} />
      <input name="company" placeholder="Company" className={fieldClass} />
      <input name="phone" placeholder="Phone (optional)" className={fieldClass} />
      <input name="teamSize" placeholder="Team size (e.g. 25)" className={fieldClass} />
      <select
        name="planInterest"
        className={fieldClass}
        value={planInterest}
        onChange={(e) => setPlanInterest(e.target.value)}
      >
        <option value="">Plan interest</option>
        <option value="basic">Basic</option>
        <option value="pro">Pro</option>
        <option value="enterprise">Enterprise</option>
      </select>
      <textarea
        name="message"
        required
        rows={4}
        placeholder="Tell us about your attendance needs"
        className={`${fieldClass} min-h-[120px] py-3 md:col-span-2`}
      />
      <input
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="pointer-events-none absolute h-0 w-0 opacity-0"
      />
      {error ? <p className="text-sm text-red-300 md:col-span-2">{error}</p> : null}
      <button type="submit" disabled={busy} className="btn-primary md:col-span-2 disabled:opacity-50">
        {busy ? "Sending…" : "Contact for pricing"}
      </button>
    </form>
  );
}
