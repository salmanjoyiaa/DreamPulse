import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { FormNotice } from "@/components/forms/form-error";
import { getSession, homeFor } from "@/lib/session";
import { safeNext } from "@/lib/safe-next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; signed_out?: string; reset?: string; error?: string }> }) {
  const sp = await searchParams;
  const session = await getSession();
  if (session) redirect(safeNext(sp.next, homeFor(session)));
  return (
    <AuthFrame
      title="Sign in to DreamPulse"
      description="Use the email or the company / username your admin gave you."
      footer={
        <>
          New company?{" "}
          <Link href="/demo" className="text-fg underline underline-offset-4 hover:text-primary">
            Book a demo
          </Link>{" "}
          and we set you up.
        </>
      }
    >
      <div className="space-y-4">
        {sp.signed_out ? <FormNotice>You are signed out.</FormNotice> : null}
        {sp.reset ? <FormNotice>Password updated. Sign in with your new password.</FormNotice> : null}
        {sp.error ? <FormNotice>That link is invalid or has expired. Sign in, or request a new link.</FormNotice> : null}
        <LoginForm next={sp.next} />
      </div>
    </AuthFrame>
  );
}
