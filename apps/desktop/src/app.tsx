import { useEffect, useState, useSyncExternalStore } from "react";
import { Building2, ShieldCheck } from "lucide-react";
import { NEVER_COLLECTED } from "@dreampulse/config";
import { Button, Field, Input, Logo } from "@dreampulse/ui";
import { configured, WEB_URL } from "./lib/config";
import { acknowledge, boot, chooseCompany, signIn, signOut, tracker } from "./lib/tracker";
import { TrackerView } from "./components/tracker-view";
import { useUpdater } from "./lib/updater";

export function useTracker() {
  return useSyncExternalStore(tracker.subscribe, tracker.get);
}

export function App() {
  const s = useTracker();
  useUpdater();
  useEffect(() => {
    if (configured) void boot();
  }, []);

  if (!configured) return <Centered title="DreamPulse is not configured" body="This build is missing its server settings. Install the official release from your company." />;
  if (s.phase === "boot") return <Centered title="Starting DreamPulse" body={s.notice ?? "Loading your day…"} />;
  if (s.phase === "signed_out") return <SignIn notice={s.notice} />;
  if (s.phase === "admin") return <AdminNotice />;
  if (s.phase === "choose_company") return <ChooseCompany />;
  if (s.phase === "acknowledge") return <Acknowledge />;
  return <TrackerView />;
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid h-full place-items-center overflow-hidden bg-bg px-6">
      <div className="pointer-events-none absolute inset-x-0 -top-40 h-[420px] bg-[radial-gradient(60%_60%_at_50%_0%,rgba(250,100,54,.22),transparent_70%)]" aria-hidden="true" />
      <div className="relative w-full max-w-[400px]">{children}</div>
    </main>
  );
}

function AdminNotice() {
  const s = useTracker();
  return (
    <Frame>
      <div className="text-center">
        <Logo size={40} className="justify-center" />
        <h1 className="mt-8 text-xl font-semibold text-fg">You are an admin</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {s.user ? `${s.user.name.split(" ")[0]}, admins` : "Admins"} manage the company and do not clock in. Open your dashboard in a browser:
        </p>
        <p className="mt-4 rounded-[10px] border border-border bg-surface-2 px-3.5 py-2.5 font-mono text-sm break-all text-fg select-all">{WEB_URL}</p>
        <Button variant="secondary" className="mt-6" onClick={() => void signOut()}>
          Use another account
        </Button>
      </div>
    </Frame>
  );
}

function Centered({ title, body }: { title: string; body: string }) {
  return (
    <Frame>
      <div className="text-center">
        <Logo size={40} className="justify-center" />
        <h1 className="mt-8 text-xl font-semibold text-fg">{title}</h1>
        <p className="mt-2 text-sm text-muted">{body}</p>
      </div>
    </Frame>
  );
}

function SignIn({ notice }: { notice: string | null }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(notice);
  const [pending, setPending] = useState(false);
  return (
    <Frame>
      <Logo size={40} />
      <h1 className="mt-8 text-2xl font-semibold tracking-tight text-fg">Sign in to start tracking</h1>
      <p className="mt-2 text-sm text-muted">Use the details your admin gave you. Nothing is recorded until you clock in.</p>
      <form
        className="mt-8 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setPending(true);
          setError(await signIn(identifier, password));
          setPending(false);
        }}
      >
        {error ? (
          <p role="alert" className="rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <Field label="Email or company / username" htmlFor="identifier" hint="For example dream-stays / daniel.reyes">
          <Input id="identifier" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoFocus />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={pending}>
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-xs text-faint">
        Forgot your password? Reset it at <span className="text-muted">{WEB_URL.replace(/^https?:\/\//, "")}</span>
      </p>
    </Frame>
  );
}

function ChooseCompany() {
  const s = useTracker();
  return (
    <Frame>
      <Logo size={40} />
      <h1 className="mt-8 text-2xl font-semibold tracking-tight text-fg">Which company are you working for?</h1>
      {s.notice ? <p className="mt-3 text-sm text-muted">{s.notice}</p> : null}
      <ul className="mt-6 space-y-2">
        {s.memberships.map((m) => (
          <li key={m.company_id}>
            <button type="button" disabled={s.busy} onClick={() => void chooseCompany(m.company_id)} className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface-2 p-4 text-left transition-colors hover:border-border-strong hover:bg-surface-hover">
              <Building2 className="size-5 text-primary" aria-hidden="true" />
              <span>
                <span className="block font-medium text-fg">{m.company_name}</span>
                <span className="block text-xs text-muted">{m.username ? `${m.company_slug} / ${m.username}` : m.company_slug}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

function Acknowledge() {
  const s = useTracker();
  const p = s.policy!;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const facts = [
    `Clock-in, breaks and project time while you are clocked in.`,
    `A break starts after ${Math.round(p.auto_break_seconds / 60)} minutes without keyboard or mouse input, with a warning at ${Math.round(p.idle_warning_seconds / 60)} minutes.`,
    p.track_apps ? "Names of the applications you use, with time spent." : null,
    p.screenshots_enabled ? `A screen capture every ${p.capture_interval_minutes} minutes while you work${p.work_window_only ? ", only inside your shift" : ""}. Blurred for admins and deleted after ${p.retention_days} days.` : "No screen captures.",
  ].filter(Boolean) as string[];
  return (
    <Frame>
      <ShieldCheck className="size-9 text-primary" aria-hidden="true" />
      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-fg">Before you start</h1>
      <p className="mt-2 text-sm text-muted">
        {s.company?.company_name} uses DreamPulse policy version {p.version}. This is what it records:
      </p>
      <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-fg">
        {facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <p className="mt-5 text-sm font-medium text-fg">Never collected</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
        {NEVER_COLLECTED.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      {error ? <p role="alert" className="mt-4 text-sm text-danger">{error}</p> : null}
      <Button
        size="lg"
        className="mt-7 w-full"
        loading={pending}
        onClick={async () => {
          setPending(true);
          setError(await acknowledge());
          setPending(false);
        }}
      >
        I have read this
      </Button>
    </Frame>
  );
}
