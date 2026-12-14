import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <AuthFrame
      title="Reset your password"
      description="We email you a one-time link. Signed in with a company username? Ask your admin to reset it."
      footer={
        <Link href="/login" className="text-fg underline underline-offset-4 hover:text-primary">
          Back to sign in
        </Link>
      }
    >
      <ForgotForm />
    </AuthFrame>
  );
}
