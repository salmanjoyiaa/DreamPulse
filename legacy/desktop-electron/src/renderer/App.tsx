import { FormEvent, useEffect, useMemo, useState } from "react";

type Pulse = {
  timer?: string;
  status?: string;
  project?: string | null;
  projects?: Array<{ id: string; name: string } | string>;
  metrics?: {
    goal?: string;
    logged?: string;
    unlogged?: string;
    breaks?: string;
    left?: string;
  };
  sync?: { online?: boolean; lastSyncAgoSec?: number | null; queueLength?: number };
  capture?: { enabled?: boolean; nextInSec?: number | null; blockedReason?: string | null };
  idleWarning?: boolean;
  user?: { email?: string };
  version?: string;
  statusMessage?: string;
};

declare global {
  interface Window {
    dreampulse: {
      getAuthStatus: () => Promise<{ authenticated: boolean; user?: { email?: string } }>;
      signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string; user?: { email?: string } }>;
      signOut: () => Promise<unknown>;
      samplePulse: () => Promise<Pulse | null>;
      act: (payload: Record<string, unknown>) => Promise<Pulse | null>;
      onUpdate: (cb: (p: Pulse) => void) => () => void;
      onAuthChanged: (cb: (p: { authenticated: boolean; user?: { email?: string } }) => void) => () => void;
    };
  }
}

const METRIC_TIPS: Record<string, string> = {
  Goal: "Your planned shift length for today.",
  Logged: "Time counted while a project is selected.",
  Unlogged: "Time while clocked in with no project selected (Unassigned).",
  Breaks: "Manual and auto-idle breaks. Auto-breaks resume when you return; manual breaks need Resume.",
  Left: "Time remaining to hit today's goal.",
};

function PulseMark({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#FF6934" />
          <stop offset="1" stopColor="#FFAD52" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#g)" />
      <path
        d="M10 34h9l5-14 8 28 5.5-16 2.5 4H54"
        fill="none"
        stroke="#fff"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Tip({ text }: { text: string }) {
  return (
    <span className="tip" data-tip={text} aria-label={text}>
      ?
    </span>
  );
}

function statusTone(status?: string) {
  if (status === "manual_break" || status === "auto_break") return "break";
  if (status === "clocked_out") return "offline";
  return "working";
}

function statusLabel(status?: string, project?: string | null) {
  if (status === "manual_break") return "On break";
  if (status === "auto_break") return "Auto-break";
  if (status === "clocked_out") return "Clocked out";
  return project ? `Working · ${project}` : "Working · Unassigned";
}

export function App() {
  const [authed, setAuthed] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    const offAuth = window.dreampulse.onAuthChanged((payload) => {
      setAuthed(Boolean(payload?.authenticated));
      setUserEmail(payload?.user?.email || "");
      if (payload?.authenticated) {
        void window.dreampulse.samplePulse().then(setPulse);
      }
    });
    const offUpdate = window.dreampulse.onUpdate(setPulse);
    void window.dreampulse.getAuthStatus().then((s) => {
      setAuthed(Boolean(s?.authenticated));
      setUserEmail(s?.user?.email || "");
      if (s?.authenticated) void window.dreampulse.samplePulse().then(setPulse);
    });
    return () => {
      offAuth();
      offUpdate();
    };
  }, []);

  useEffect(() => {
    if (!authed) return;
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() !== "b") return;
      const status = pulse?.status;
      if (status === "clocked_out") return;
      const action = status === "manual_break" || status === "auto_break" ? "resume" : "break";
      void window.dreampulse.act({ action }).then(setPulse);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [authed, pulse?.status]);

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const result = await window.dreampulse.signIn(email, password);
    setBusy(false);
    if (!result?.ok) {
      setError(result?.error || "Sign-in failed");
      return;
    }
    setAuthed(true);
    setUserEmail(result.user?.email || email);
    setPulse(await window.dreampulse.samplePulse());
  }

  const onBreak = useMemo(
    () => pulse?.status === "manual_break" || pulse?.status === "auto_break",
    [pulse?.status],
  );
  const clockedOut = pulse?.status === "clocked_out";
  const activeProject = pulse?.project ?? null;
  const parts = String(pulse?.timer || "00:00:00").split(":");

  if (!authed) {
    return (
      <div className="login">
        <form className="card" onSubmit={onLogin}>
          <div style={{ display: "grid", placeItems: "center", gap: 12, marginBottom: 20 }}>
            <PulseMark />
            <div style={{ letterSpacing: "0.28em", textTransform: "uppercase", fontSize: 12, color: "rgba(255,255,255,.55)" }}>
              Pulse
            </div>
          </div>
          <h1 style={{ margin: "0 0 6px", fontSize: 22, fontFamily: "var(--font-display)" }}>Welcome back</h1>
          <p style={{ margin: "0 0 18px", color: "var(--muted)", fontSize: 13 }}>
            Sign in with your work email. Tracking starts automatically. Credentials stay on this device.
          </p>
          <label style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase" }}>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
          <label style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase" }}>Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
          <div className="error">{error}</div>
          <button className="primary" style={{ width: "100%" }} disabled={busy} type="submit">
            {busy ? "Signing in…" : "Sign in & start tracker"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gridTemplateRows: "1fr auto", height: "100%" }}>
      <div className="app">
        <aside className="sidebar">
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 16 }}>
            <PulseMark size={28} />
            <span style={{ fontSize: 12, letterSpacing: "0.18em", textTransform: "uppercase", color: "rgba(255,255,255,.5)" }}>
              Tracker
            </span>
          </div>
          <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 12 }}>{userEmail}</div>
          <h2 style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase" }}>Your projects</h2>
          <p style={{ fontSize: 11, color: "var(--muted)", marginTop: 0, marginBottom: 10 }}>
            Click to select. Double-click the active project to clear it (unlogged time).
          </p>
          {(pulse?.projects || []).map((p) => {
            const name = typeof p === "string" ? p : p.name;
            const active = name === activeProject;
            return (
              <button
                key={typeof p === "string" ? p : p.id}
                type="button"
                disabled={clockedOut}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  marginBottom: 6,
                  background: active ? "rgba(255,105,52,.12)" : "transparent",
                  borderColor: active ? "rgba(255,105,52,.35)" : "transparent",
                }}
                onClick={() => void window.dreampulse.act({ project: name }).then(setPulse)}
                onDoubleClick={(e) => {
                  e.preventDefault();
                  if (!active) return;
                  void window.dreampulse.act({ project: null }).then(setPulse);
                }}
              >
                {name}
              </button>
            );
          })}
          {(pulse?.projects || []).length === 0 ? (
            <p style={{ fontSize: 12, color: "var(--muted)" }}>No assigned projects yet.</p>
          ) : null}
          <button
            type="button"
            className="unassigned-row"
            disabled={clockedOut}
            style={{
              background: !activeProject ? "rgba(255,105,52,.12)" : "transparent",
              borderColor: !activeProject ? "rgba(255,105,52,.35)" : "transparent",
            }}
            onClick={() => void window.dreampulse.act({ project: null }).then(setPulse)}
          >
            Unassigned · {pulse?.metrics?.unlogged || "0h 00m"}
          </button>
          <p style={{ fontSize: 11, color: "var(--muted)", marginTop: 12 }}>
            Only projects an admin assigned to you appear here.
          </p>
          <button type="button" style={{ marginTop: 16, width: "100%" }} onClick={() => void window.dreampulse.signOut().then(() => setAuthed(false))}>
            Sign out
          </button>
        </aside>
        <section className="main">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div />
            <PulseMark size={36} />
            <div className={`status-pill ${statusTone(pulse?.status)}`}>
              {statusLabel(pulse?.status, activeProject)}
            </div>
          </div>
          <p style={{ color: "var(--muted)", marginTop: 16 }}>
            {onBreak ? "On break" : clockedOut ? "Clocked out" : "Worked today"}
          </p>
          <div className="timer">
            {parts[0]}:{parts[1]}
            <span style={{ fontSize: 48, color: "#6b7280" }}>:{parts[2] || "00"}</span>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
            {clockedOut ? (
              <button className="primary" type="button" onClick={() => void window.dreampulse.act({ action: "clock_in" }).then(setPulse)}>
                Clock in
              </button>
            ) : (
              <>
                <button
                  className={onBreak ? "primary" : undefined}
                  type="button"
                  style={onBreak ? undefined : { borderColor: "rgba(248,113,113,.55)", color: "var(--red)" }}
                  onClick={() =>
                    void window.dreampulse.act({ action: onBreak ? "resume" : "break" }).then(setPulse)
                  }
                >
                  {onBreak ? "Resume (B)" : "Take a break (B)"}
                </button>
                <button type="button" onClick={() => void window.dreampulse.act({ action: "clock_out" }).then(setPulse)}>
                  Clock out
                </button>
              </>
            )}
          </div>
          {pulse?.idleWarning ? (
            <p style={{ marginTop: 12, color: "var(--amber)", fontSize: 13 }}>
              Idle warning — auto-break arms soon if you stay away.
            </p>
          ) : null}
          <div className="metrics">
            {(["Goal", "Logged", "Unlogged", "Breaks", "Left"] as const).map((label) => {
              const key = label.toLowerCase() as "goal" | "logged" | "unlogged" | "breaks" | "left";
              return (
                <div key={label}>
                  <span>
                    {label}
                    <Tip text={METRIC_TIPS[label]} />
                  </span>
                  <b style={label === "Unlogged" ? { color: "var(--pulse)" } : undefined}>
                    {pulse?.metrics?.[key] || "0h 00m"}
                  </b>
                </div>
              );
            })}
          </div>
          <p style={{ marginTop: 16, fontSize: 12, color: "var(--muted)" }}>
            {pulse?.capture?.enabled
              ? `Capture on · next in ${pulse.capture.nextInSec ?? "—"}s`
              : pulse?.capture?.blockedReason || "Capture off"}
          </p>
        </section>
      </div>
      <div className="footer">
        <span>{pulse?.sync?.online ? "Synced" : "Offline"} · queue {pulse?.sync?.queueLength ?? 0}</span>
        <span>{pulse?.statusMessage || "Ready"}</span>
        <span>v{pulse?.version || "1.0.0"}</span>
      </div>
    </div>
  );
}
