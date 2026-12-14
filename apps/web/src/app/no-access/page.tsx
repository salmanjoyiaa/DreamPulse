import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth-frame";
import { Button } from "@dreampulse/ui";
import { signOut } from "@/lib/actions/session";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "No workspace" };

export default async function NoAccessPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { session } = await requireUser("/no-access");
  const suspended = (await searchParams).reason === "suspended" || session.memberships.some((m) => m.company_status === "suspended");
  return (
    <AuthFrame
      title={suspended ? "Your company’s workspace is paused" : "No active workspace"}
      description={
        suspended
          ? `You are signed in as ${session.email}. Your company’s DreamPulse workspace is suspended, so time tracking is off and the dashboard is closed. Nothing has been deleted. Your company’s owner can contact DreamPulse support to restore it.`
          : `You are signed in as ${session.email}, but this account is not an active member of any company. Ask your admin to check your account.`
      }
    >
      <form action={signOut}>
        <Button type="submit" variant="secondary" size="lg" className="w-full">
          Sign out
        </Button>
      </form>
    </AuthFrame>
  );
}
