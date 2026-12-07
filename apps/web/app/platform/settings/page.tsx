"use client";

import { FormEvent, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { StatusBadge } from "../../_components/status-badge";
import { platformNav } from "../_lib/nav";

export default function PlatformSettingsPage() {
  const [email, setEmail] = useState("");
  const [fallback, setFallback] = useState("");
  const [hasResend, setHasResend] = useState(false);
  const [newCount, setNewCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [settingsRes, requestsRes] = await Promise.all([
      fetch("/api/platform/settings"),
      fetch("/api/platform/contact-requests?status=new"),
    ]);
    const settings = await settingsRes.json();
    const requests = await requestsRes.json();
    if (!settingsRes.ok) {
      setError(settings.error || "Unable to load settings");
      return;
    }
    setEmail(settings.contactNotifyEmail || "");
    setFallback(settings.fallbackNotifyTo || "");
    setHasResend(Boolean(settings.hasResend));
    setNewCount(requests.newCount || 0);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/platform/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactNotifyEmail: email }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(typeof data.error === "string" ? data.error : "Save failed");
      return;
    }
    setMessage("Contact notify email saved.");
    setError(null);
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Platform console"
      breadcrumb="Platform / Settings"
      planBadge="Superadmin"
      profile={{ name: "Platform admin", role: "Super admin" }}
      groups={platformNav("settings", newCount)}
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      {message ? <p className="mb-4 text-sm text-[color:var(--green)]">{message}</p> : null}

      <div className="mb-6">
        <h1 className="page-title">Platform settings</h1>
        <p className="page-subtitle">Contact-for-pricing notifications and delivery configuration.</p>
      </div>

      <section className="panel max-w-xl p-5">
        <h2 className="section-title">Contact for pricing</h2>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Pricing requests from the public site are stored in Contact inbox. When Resend is configured, a copy is
          emailed to this address.
        </p>
        <form onSubmit={onSave} className="mt-5 space-y-3">
          <label className="block text-xs uppercase tracking-wide text-[color:var(--muted)]" htmlFor="notify-email">
            Notify email
          </label>
          <input
            id="notify-email"
            type="email"
            className="dp-input w-full"
            placeholder="sales@yourdomain.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2 text-xs text-[color:var(--muted)]">
            <span>Fallback env CONTACT_NOTIFY_TO: {fallback || "not set"}</span>
            <span>·</span>
            <span>Resend</span>
            <StatusBadge status={hasResend ? "active" : "inactive"} label={hasResend ? "configured" : "not configured"} />
          </div>
          <button type="submit" disabled={busy} className="btn-primary disabled:opacity-50">
            {busy ? "Saving…" : "Save"}
          </button>
        </form>
      </section>
    </DashboardShell>
  );
}