import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { PasswordForm } from "@/components/forms/password-form";
import { getSupabase } from "@/lib/session";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?error=expired");
  return (
    <AuthFrame title="Choose a new password" description="You will stay signed in on this device.">
      <PasswordForm />
    </AuthFrame>
  );
}
