import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireArea } from "@/lib/session";
import { AssistantChat } from "./assistant-chat";

export const metadata: Metadata = { title: "Assistant" };

export default async function AssistantPage() {
  const { session, company } = await requireArea("me", "/me/assistant");
  return (
    <>
      <PageHeader title="Assistant" description="Ask about your own hours, breaks, projects, leave and what DreamPulse collects. It only knows your data." />
      <AssistantChat companyId={company.company_id} firstName={session.full_name.split(" ")[0] ?? ""} configured={!!process.env.GROQ_API_KEY} />
    </>
  );
}
