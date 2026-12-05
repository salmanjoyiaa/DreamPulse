"use client";

import { useState } from "react";
import { AppShell } from "../_components/app-shell";

type Message = { role: "user" | "assistant"; text: string };
type Role = "superadmin" | "admin" | "manager" | "employee";

const roles: { id: Role; label: string }[] = [
  { id: "superadmin", label: "Superadmin" },
  { id: "admin", label: "Admin" },
  { id: "manager", label: "Manager" },
  { id: "employee", label: "Employee" },
];

export default function ChatPage() {
  const [question, setQuestion] = useState("");
  const [role, setRole] = useState<Role>("admin");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

  async function ask() {
    if (!question.trim()) return;
    setLoading(true);
    const userMessage = { role: "user" as const, text: question };
    setMessages((prev) => [...prev, userMessage]);
    setQuestion("");

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: userMessage.text, role }),
    });
    const data = (await res.json()) as { answer: string };
    setMessages((prev) => [...prev, { role: "assistant", text: data.answer }]);
    setLoading(false);
  }

  return (
    <AppShell title="Ask DreamPulse" subtitle="Read-only analytics · role-scoped · OWASP-hardened">
      <div className="panel mt-6 p-4">
        <div className="mb-4 flex flex-wrap gap-2">
          {roles.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRole(r.id)}
              className={`rounded-md border px-3 py-1.5 text-xs transition ${
                role === r.id
                  ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/15 text-white"
                  : "border-[color:var(--line)] text-[color:var(--muted)] hover:border-white/25"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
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
