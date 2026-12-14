import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import { Button, Chip, Logo, Panel } from "@dreampulse/ui";
import { requireUser, homeFor } from "@/lib/session";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Account and security" };

export default async function AccountPage() {
  const { session } = await requireUser("/account");
  const back = homeFor(session);
  return (
    <div className="page-glow min-h-dvh px-4 py-10 sm:px-8">
      <main id="main" className="mx-auto max-w-2xl">
        <div className="mb-10 flex items-center justify-between">
          <Logo size={34} />
          <Link href={back} className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg">
            <ArrowLeft className="size-4" /> Back
          </Link>
        </div>
        <h1 className="display text-4xl text-fg">Account and security</h1>
        <p className="mt-2 text-sm text-muted">{session.email}</p>
        <div className="mt-8 space-y-5">
          <Panel title="Profile" subtitle="Your name is shown to your admins and on leave calendars.">
            <ProfileForm name={session.full_name} timezone={session.profile?.timezone ?? ""} />
          </Panel>
          <Panel title="Password" action={<KeyRound className="size-4 text-muted" />}>
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-muted">Change the password you use to sign in on the web and the desktop app.</p>
              <Button asChild variant="secondary">
                <Link href="/account/password?next=/account">Change</Link>
              </Button>
            </div>
          </Panel>
          <Panel title="Two-step verification" action={<ShieldCheck className="size-4 text-muted" />}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {session.hasMfa ? <Chip tone="success">On</Chip> : <Chip tone="neutral">Off</Chip>}
                <p className="text-sm text-muted">{session.hasMfa ? "Authenticator app codes are required for admin areas." : "Add an authenticator app for a second sign-in step."}</p>
              </div>
              {!session.hasMfa ? (
                <Button asChild variant="secondary">
                  <Link href="/account/mfa?next=/account">Set up</Link>
                </Button>
              ) : null}
            </div>
          </Panel>
        </div>
      </main>
    </div>
  );
}
