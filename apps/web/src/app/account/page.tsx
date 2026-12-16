import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button, Chip, Logo, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { myAvatar } from "@/lib/avatars";
import { homeFor, requireUser } from "@/lib/session";
import { ProfileForm } from "./profile-form";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { title: "Account and security" };

function Row({ title, detail, children }: { title: React.ReactNode; detail: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div>
        <div className="flex items-center gap-2.5 text-[13.5px] font-medium text-fg">{title}</div>
        <p className="mt-0.5 text-[13px] text-muted">{detail}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default async function AccountPage() {
  const { session, supabase } = await requireUser("/account");
  const back = homeFor(session);
  return (
    <div className="page-glow min-h-dvh">
      <header className="glass sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border px-4 sm:px-6">
        <Link href={back} className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/70" aria-label="DreamPulse home">
          <Logo size={30} />
        </Link>
        <Button asChild variant="ghost" size="sm">
          <Link href={back}>
            <ArrowLeft /> Back to dashboard
          </Link>
        </Button>
      </header>
      <main id="main" className="dp-enter mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-6">
        <PageHeader title="Account and security" description={session.email} />
        <div className="space-y-4">
          <Panel title="Profile" subtitle="Your name and photo are shown to your admins and teammates.">
            <ProfileForm
              userId={session.user_id}
              name={session.profile?.full_name ?? session.full_name}
              phone={session.profile?.phone ?? ""}
              birthday={session.profile?.date_of_birth ?? ""}
              timezone={session.profile?.timezone ?? ""}
              photo={await myAvatar(supabase, session.profile?.avatar_path)}
              zones={Intl.supportedValuesOf("timeZone")}
            />
          </Panel>
          <Panel title="Security" bodyClassName="divide-y divide-border">
            <Row title="Password" detail="Used on the web and in the desktop app.">
              <Button asChild variant="secondary">
                <Link href="/account/password?next=/account">Change password</Link>
              </Button>
            </Row>
            <Row
              title={
                <>
                  Two-step verification <Chip tone={session.hasMfa ? "success" : "neutral"}>{session.hasMfa ? "On" : "Off"}</Chip>
                </>
              }
              detail={session.hasMfa ? "You are asked for an authenticator app code in admin areas." : "Add an authenticator app as a second sign-in step."}
            >
              {session.hasMfa ? null : (
                <Button asChild variant="secondary">
                  <Link href="/account/mfa?next=/account">Set up</Link>
                </Button>
              )}
            </Row>
            <Row title="Sign out" detail="Ends this session in this browser. The desktop app stays signed in.">
              <SignOutButton />
            </Row>
          </Panel>
        </div>
      </main>
    </div>
  );
}
