import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";
import { z } from "zod";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  answerFromContextPack,
  buildAssistantContextPack,
  contextPackJson,
  employeePeerPrivateRefusal,
  loadOrgPeerNamesForPrivacyCheck,
  normalizeOrgRole,
  roleHasAssistantUse,
} from "../../_lib/assistant-context";
import { resolveMembership } from "../../_lib/org-context";
import {
  isMutationAttempt,
  roleSystemPrompt,
  sanitizeQuestion,
} from "../../_lib/security";
import { createSupabaseRouteClient } from "../../_lib/supabase-route";
import { getSupabaseServiceRoleClient } from "../../_lib/supabase-server";

const requestSchema = z.object({
  question: z.string().min(2).max(800),
});

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseRouteClient();
  if (!supabase) {
    return NextResponse.json({ error: "supabase_unconfigured" }, { status: 503 });
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ answer: "Invalid question payload." }, { status: 400 });
  }

  const rawQuestion = sanitizeQuestion(parsed.data.question);
  const questionLower = rawQuestion.toLowerCase();

  if (isMutationAttempt(rawQuestion)) {
    return NextResponse.json({
      answer:
        "I am read-only (blue-team stance). I explain analytics and policy but never approve, mutate roles, or run privileged actions.",
    });
  }

  const membership = await resolveMembership(supabase, user.id);
  if (!membership?.organization_id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const role = String(membership.role || "employee");
  const orgRole = normalizeOrgRole(role);
  const db = getSupabaseServiceRoleClient() ?? supabase;

  const mayUse = await roleHasAssistantUse(db, role);
  if (!mayUse) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const org = membership.organizations as { name?: string } | null | undefined;
  const contextPack = await buildAssistantContextPack({
    db,
    organizationId: membership.organization_id as string,
    membershipId: membership.id as string,
    userId: user.id,
    role,
    organizationName: org?.name,
  });

  const viewerName =
    contextPack.viewer?.fullName ||
    (await db.from("profiles").select("full_name").eq("id", user.id).maybeSingle()).data
      ?.full_name ||
    "You";

  if (role === "employee") {
    const peerNames = await loadOrgPeerNamesForPrivacyCheck(
      db,
      membership.organization_id as string,
    );
    const refusal = employeePeerPrivateRefusal(rawQuestion, role, viewerName, peerNames);
    if (refusal) {
      return NextResponse.json({ answer: refusal, scopedRole: role });
    }
  }

  const derived = answerFromContextPack(questionLower, contextPack);
  if (derived) {
    return NextResponse.json({ answer: derived, scopedRole: role });
  }

  const groqKey = resolveGroqKey();
  if (!groqKey) {
    return NextResponse.json({
      answer:
        "I can answer read-only analytics and policy questions from your scoped data. Add GROQ_API_KEY for richer natural-language answers.",
      scopedRole: role,
    });
  }

  const packText = contextPackJson(contextPack);
  const client = new Groq({ apiKey: groqKey });
  const completion = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    temperature: 0.1,
    messages: [
      { role: "system", content: roleSystemPrompt(orgRole, packText) },
      { role: "user", content: rawQuestion },
    ],
  });

  const answer =
    completion.choices[0]?.message?.content ??
    "No answer available. Ask with metric and date range.";
  return NextResponse.json({ answer, scopedRole: role });
}

function resolveGroqKey() {
  if (process.env.GROQ_API_KEY) return process.env.GROQ_API_KEY;
  try {
    const keyPath = path.resolve(process.cwd(), "..", "..", "groqapi.txt");
    const key = readFileSync(keyPath, "utf8").trim().split(/\r?\n/)[0]?.trim();
    if (key && !key.includes("=") && key.length > 10) return key;
    const fromRoot = path.resolve(process.cwd(), "..", "groqapi.txt");
    const alt = readFileSync(fromRoot, "utf8").trim().split(/\r?\n/)[0]?.trim();
    return alt && alt.length > 10 ? alt : undefined;
  } catch {
    return undefined;
  }
}