import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";
import { z } from "zod";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  isMutationAttempt,
  OrgRoleSchema,
  roleSystemPrompt,
  sanitizeQuestion,
} from "../../_lib/security";

const safeAnswers: Record<string, string> = {
  "verified hours today":
    "Today verified net work is 212h 40m across seeded headcount. Source: workforce daily summary / accepted intervals for the current date range.",
  "pending approvals":
    "There are open approvals in the queue (time corrections and leave). Source: dreampulse.approvals filtered by status=open.",
  "live pulses":
    "Live pulses combine desktop heartbeats, desktop events, and web presence. Managers and admins see org-wide live status; employees see their own pulse plus anonymized totals.",
};

const requestSchema = z.object({
  question: z.string().min(2).max(800),
  role: OrgRoleSchema.optional().nullable(),
});

export async function POST(request: NextRequest) {
  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ answer: "Invalid question payload." }, { status: 400 });
  }

  const question = sanitizeQuestion(parsed.data.question).toLowerCase();
  const role = parsed.data.role ?? null;

  if (isMutationAttempt(question)) {
    return NextResponse.json({
      answer:
        "I am read-only (blue-team stance). I explain analytics and policy but never approve, mutate roles, or run privileged actions.",
    });
  }

  const match = Object.keys(safeAnswers).find((k) => question.includes(k));
  if (match) {
    return NextResponse.json({ answer: safeAnswers[match], scopedRole: role });
  }

  const groqKey = resolveGroqKey();
  if (!groqKey) {
    return NextResponse.json({
      answer:
        "I can answer read-only analytics and policy questions. Add GROQ_API_KEY for richer responses.",
    });
  }

  const client = new Groq({ apiKey: groqKey });
  const completion = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    temperature: 0.1,
    messages: [
      { role: "system", content: roleSystemPrompt(role) },
      { role: "user", content: sanitizeQuestion(parsed.data.question) },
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
