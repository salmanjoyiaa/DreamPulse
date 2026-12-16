import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { myAvatar } from "@/lib/avatars";
import { safeNext } from "@/lib/safe-next";
import { getSession, getSupabase, homeFor } from "@/lib/session";
import { WelcomeForm } from "./welcome-form";

export const metadata: Metadata = { title: "Welcome", robots: { index: false } };

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login?next=/welcome");
  const { next } = await searchParams;
  const target = safeNext(next, homeFor(session));
  const company = session.memberships[0];
  const isAdmin = session.is_super_admin || session.memberships.some((m) => m.role === "admin");
  return (
    <AuthFrame
      title={`Welcome${session.full_name ? `, ${session.full_name.split(" ")[0]}` : ""}`}
      description={company ? `Set up your profile for ${company.company_name}. It takes a minute and you only do it once.` : "Set up your profile. You only do this once."}
    >
      <WelcomeForm
        userId={session.user_id}
        initialName={session.profile?.full_name ?? session.full_name}
        initialPhone={session.profile?.phone ?? ""}
        initialBirthday={session.profile?.date_of_birth ?? ""}
        photo={await myAvatar(await getSupabase(), session.profile?.avatar_path)}
        next={target}
        isAdmin={isAdmin}
      />
    </AuthFrame>
  );
}
