import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth-frame";
import { requireUser, homeFor } from "@/lib/session";
import { safeNext } from "@/lib/safe-next";
import { MfaClient } from "./mfa-client";

export const metadata: Metadata = { title: "Two-step verification" };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const { session } = await requireUser("/account/mfa");
  return (
    <AuthFrame
      title={session.hasMfa ? "Confirm it’s you" : "Turn on two-step verification"}
      description={session.hasMfa ? "Admin areas need a fresh code from your authenticator app." : "Your company requires a second step for admin access. It takes a minute."}
    >
      <MfaClient next={safeNext(next, homeFor(session))} />
    </AuthFrame>
  );
}
