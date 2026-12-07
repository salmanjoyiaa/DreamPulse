"use client";

import { useEffect, useState } from "react";
import { AppShell } from "../_components/app-shell";

type Message = { role: "user" | "assistant"; text: string };

function roleLabel(role: string | null | undefined): string {
  if (!role) return "Member";
  return role.replace(/_/g, " ");
}

export default function ChatPage() {
  const [question, setQuestion] = useState("");
  const [scopedRole, setScopedRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/me");
      if (!res.ok) return;
      const data = (await res.json()) as { role?: string | null };
      setScopedRole(data.role ?? null);
    })();
  }, []);

  async function ask() {
    if (!question.trim()) return;
    setLoading(true);
    const userMessage = { role: "user" as const, text: question };
    setMessages((prev) => [...prev, userMessage]);
    setQuestion("");

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: userMessage.text }),
    });
    const data = (await res.json()) as { answer?: string; error?: string; scopedRole?: string };
    if (data.scopedRole) setScopedRole(data.scopedRole);
    const answer =
      res.status === 401
        ? "Sign in to use Ask DreamPulse."
        : data.answer || data.error || "No answer available.";
    setMessages((prev) => [...prev, { role: "assistant", text: answer }]);
    setLoading(false);
  }

  return (
    <AppShell title="Ask DreamPulse" subtitle="Read-only analytics · role-scoped · OWASP-hardened">
      <div className="panel mt-6 p-4">
        <p className="mb-4 text-xs text-[color:var(--muted)]">
          Scoped as{" "}
          <span className="rounded-md border border-[color:var(--line)] px-2 py-0.5 uppercase tracking-wide text-[color:var(--pulse)]">
            {roleLabel(scopedRole)}
          </span>
          . Answers use live org data for your permission level only.
        </p>
        <div className="space-y-3">
          {messages.map((m, i) => (
            <div key={`${m.role}-${i}`} className="rounded-lg border border-[color:var(--line)] p-3">
              <p className="text-xs uppercase text-[color:var(--muted)]">{m.role}</p>
              <p className="mt-1 text-sm leading-6">{m.text}</p>
            </div>
          ))}
          {loading ? <div className="loading-bar" /> : null}
          {loading ? <div className="h-14 animate-pulse rounded-lg bg-white/10" /> : null}
        </div>
        <div className="mt-4 flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !loading) void ask();
            }}
            placeholder="How many verified hours were recorded today?"
            className="flex-1 rounded-lg border border-[color:var(--line)] bg-black/20 p-3 text-sm outline-none focus:border-[color:var(--pulse)]"
          />
          <button onClick={ask} disabled={loading} className="btn-primary disabled:opacity-50">
            Ask
          </button>
        </div>
      </div>
    </AppShell>
  );
}