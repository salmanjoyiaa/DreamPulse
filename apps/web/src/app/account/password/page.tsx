import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth-frame";
import { PasswordForm } from "@/components/forms/password-form";
import { requireUser } from "@/lib/session";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Set your password" };

export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const { session } = await requireUser("/account/password");
  const forced = !!session.profile?.must_change_password;
  return (
    <AuthFrame
      title={forced ? "Set your own password" : "Change your password"}
      description={forced ? "Your admin gave you a temporary password. Choose one only you know before you continue." : "Choose a new password for your account."}
    >
      <PasswordForm next={safeNext(next, "")} submitLabel={forced ? "Save and continue" : "Save password"} />
    </AuthFrame>
  );
}
