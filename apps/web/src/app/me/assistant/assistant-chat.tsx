"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Lock, Sparkles } from "lucide-react";
import { Button, Panel, PulseMark, cn } from "@dreampulse/ui";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "How many hours did I work this week?",
  "Was I late this month?",
  "How much annual leave do I have left?",
  "Which projects did I log time to today?",
  "What does DreamPulse collect about me?",
];

export function AssistantChat({ companyId, firstName, configured }: { companyId: string; firstName: string; configured: boolean }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Block body on purpose: newer browsers return a Promise from scrollIntoView, which React would treat as a cleanup.
    void end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  const ask = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const next: Msg[] = [...messages, { role: "user", content: q.slice(0, 2000) }];
    setMessages(next);
    setInput("");
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ company: companyId, messages: next.slice(-10) }) });
      const data = (await res.json().catch(() => ({}))) as { answer?: string; error?: string };
      if (!res.ok || !data.answer) throw new Error(data.error ?? "The assistant is unavailable right now.");
      setMessages((m) => [...m, { role: "assistant", content: data.answer! }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setMessages((m) => m.slice(0, -1));
      setInput(q);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel className="flex min-h-[560px] flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <PulseMark size={52} />
            <h2 className="mt-5 text-xl font-semibold text-fg">Hi {firstName}, what would you like to know?</h2>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
              <Lock className="size-3.5" aria-hidden="true" /> Answers use only your own records. Nobody else’s data is shared with it.
            </p>
            {configured ? (
              <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => ask(s)} className="rounded-full border border-border bg-surface-2 px-3.5 py-2 text-sm text-fg transition-colors hover:border-primary/60 hover:text-primary">
                    {s}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-6 text-sm text-accent">The assistant is not set up on this server yet.</p>
            )}
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={cn("flex gap-3", m.role === "user" && "justify-end")}>
              {m.role === "assistant" ? <PulseMark size={30} /> : null}
              <div className={cn("max-w-[75ch] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap", m.role === "user" ? "bg-primary/15 text-fg" : "border border-border bg-surface-2 text-fg")}>
                {m.role === "assistant" ? <Rich text={m.content} /> : m.content}
              </div>
            </div>
          ))
        )}
        {busy ? (
          <div className="flex items-center gap-3 text-sm text-muted" role="status">
            <PulseMark size={30} className="animate-pulse" /> Thinking…
          </div>
        ) : null}
        <div ref={end} />
      </div>
      {error ? <p className="mt-4 text-sm text-danger" role="alert">{error}</p> : null}
      <form
        className="mt-5 flex items-end gap-2 border-t border-border pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(input);
        }}
      >
        <label htmlFor="assistant-input" className="sr-only">Ask about your own data</label>
        <textarea
          id="assistant-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void ask(input);
            }
          }}
          rows={1}
          maxLength={2000}
          disabled={!configured}
          placeholder="Ask about your hours, breaks, leave or projects…"
          className="max-h-40 min-h-11 flex-1 resize-none rounded-xl border border-border bg-surface-2 px-4 py-2.5 text-sm text-fg placeholder:text-faint focus:border-primary/60 focus:outline-none"
        />
        <Button type="submit" size="icon" aria-label="Send" loading={busy} disabled={!configured || !input.trim()}>
          <ArrowUp />
        </Button>
      </form>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-faint">
        <Sparkles className="size-3" aria-hidden="true" /> AI answers can be wrong. Check your timesheet before relying on a number.
      </p>
    </Panel>
  );
}

/** Renders **bold** from the model as <strong>, everything else as plain text (no HTML is ever injected). */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*\n]+\*\*)/g).map((part, i) =>
        part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
      )}
    </>
  );
}
