import { useEffect, useState, useSyncExternalStore } from "react";
import { Building2, LogOut, Play, RefreshCw, ShieldCheck } from "lucide-react";
import { NEVER_COLLECTED } from "@dreampulse/config";
import { Avatar, Button, Field, Input, Logo } from "@dreampulse/ui";
import { configured, WEB_URL } from "./lib/config";
import { acknowledge, boot, chooseCompany, clockInTo, reloadOrganizations, signIn, signOut, tracker } from "./lib/tracker";
import { APP_VERSION } from "./lib/native";
import { LivePulse } from "./components/live-pulse";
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
  if (s.phase === "locked") return <Locked />;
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

/** Home: shown after sign-in and after every clock-out. One click clocks in; no password again. */
function Locked() {
  const s = useTracker();
  const [company, setCompany] = useState(s.company?.company_id ?? s.memberships[0]?.company_id ?? "");
  const [pending, setPending] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = s.user?.name ?? s.remembered?.name ?? "";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const orgs = s.memberships;
  return (
    <main className="page-glow relative flex h-full flex-col overflow-hidden bg-bg">
      <div className="pointer-events-none absolute inset-x-0 -top-40 h-[440px] bg-[radial-gradient(60%_60%_at_50%_0%,rgba(250,100,54,.22),transparent_70%)]" aria-hidden="true" />
      <header className="relative flex h-14 shrink-0 items-center justify-between px-5">
        <Logo size={26} />
        <button type="button" onClick={() => void signOut()} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-white/5 hover:text-fg">
          <LogOut className="size-4" aria-hidden="true" /> Logout
        </button>
      </header>
      <div className="relative grid flex-1 place-items-center overflow-y-auto px-5 py-4">
        <section className="dp-fade-up card w-full max-w-[440px] p-6 sm:p-8">
          <div className="text-center">
            <div className="flex justify-center">
              <Avatar name={name || "?"} size={56} />
            </div>
            <h1 className="mt-4 text-[26px] leading-tight font-semibold tracking-tight text-fg">
              {greeting},{" "}
              <span className="bg-[linear-gradient(90deg,#FA6436,#FAAC36)] bg-clip-text text-transparent">{name}</span>
            </h1>
            <p className="mt-2 text-sm text-muted">Ready to make today productive?</p>
          </div>
          <LivePulse status="clocked_out" height={30} className="mt-5" />
          <div className="mt-5 flex items-center justify-between">
            <label htmlFor="home-org" className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              Select organization
            </label>
            <button
              type="button"
              aria-label="Reload organizations"
              disabled={reloading}
              onClick={async () => {
                setReloading(true);
                await reloadOrganizations();
                setReloading(false);
              }}
              className="grid size-7 place-items-center rounded-md text-primary hover:bg-white/5"
            >
              <RefreshCw className={reloading ? "size-4 animate-spin" : "size-4"} />
            </button>
          </div>
          <div className="relative mt-2">
            <select
              id="home-org"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="h-12 w-full appearance-none rounded-[12px] border border-border-strong bg-white/[.04] pr-10 pl-4 text-[15px] text-fg outline-none transition-colors hover:border-white/20 focus-visible:border-primary/70"
            >
              {orgs.map((m) => (
                <option key={m.company_id} value={m.company_id} className="bg-[#17171a]">
                  {m.company_name}
                </option>
              ))}
            </select>
            <Building2 className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          </div>
          {error ? <p role="alert" className="mt-4 text-sm text-danger">{error}</p> : null}
          <Button
            size="lg"
            className="mt-5 h-13 w-full text-[16px]"
            loading={pending || s.busy}
            disabled={!company}
            onClick={async () => {
              setPending(true);
              setError(await clockInTo(company));
              setPending(false);
            }}
          >
            <Play /> Clock In
          </Button>
          <p className="mt-4 text-center text-xs text-muted">
            Tracking and screen captures start when you clock in. Your dashboard: <span className="text-fg">{WEB_URL.replace(/^https?:\/\//, "")}</span>
          </p>
        </section>
      </div>
      <footer className="relative flex h-10 shrink-0 items-center justify-between px-5 text-xs text-faint">
        <span>© {new Date().getFullYear()} DreamPulse</span>
        <span>version {APP_VERSION}</span>
      </footer>
    </main>
  );
}

function SignIn({ notice }: { notice: string | null }) {
  const remembered = useTracker().remembered;
  const [identifier, setIdentifier] = useState(remembered?.identifier ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(notice);
  const [pending, setPending] = useState(false);
  return (
    <Frame>
      <Logo size={40} />
      <h1 className="mt-8 text-2xl font-semibold tracking-tight text-fg">{remembered?.name ? `Welcome back, ${remembered.name.split(" ")[0]}` : "Sign in to start tracking"}</h1>
      <p className="mt-2 text-sm text-muted">{remembered ? "Enter your password to continue. You stay signed in on this computer after that." : "Use the details your admin gave you. Nothing is recorded until you clock in."}</p>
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
          <Input id="identifier" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoFocus={!remembered} />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus={!!remembered} />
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
  const p = s.policy;
  const [agree, setAgree] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const facts = [
    "When you clock in and out, take breaks, and which project you work on.",
    "Whether you are active or idle while clocked in (yes or no per minute, never what you type).",
    p?.track_apps !== false ? "The apps you use and for how long." : null,
    p?.track_websites ? "The website domains you visit, never full addresses." : null,
    p?.screenshots_enabled
      ? `Screenshots of your screen from clock-in to clock-out, every ${p.capture_interval_minutes} minutes, breaks included, kept for ${p.retention_days} days.`
      : "Screenshots of your screen while you work, if your company turns them on.",
  ].filter(Boolean) as string[];
  return (
    <Frame>
      <ShieldCheck className="size-9 text-primary" aria-hidden="true" />
      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-fg">Before you start</h1>
      <p className="mt-2 text-sm text-muted">
        {s.company?.company_name} uses DreamPulse to track work time. While you are clocked in, this is shared with them:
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
      <p className="mt-5 text-sm text-muted">Nothing is recorded while you are clocked out. You can see everything recorded about you, screenshots included, in your DreamPulse dashboard.</p>
      <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 text-sm text-fg">
        <input type="checkbox" className="mt-0.5 size-4 accent-[#FA6436]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>I understand and agree that this information is shared with {s.company?.company_name} while I am clocked in.</span>
      </label>
      {error ? <p role="alert" className="mt-4 text-sm text-danger">{error}</p> : null}
      <Button
        size="lg"
        className="mt-6 w-full"
        disabled={!agree}
        loading={pending}
        onClick={async () => {
          setPending(true);
          setError(await acknowledge());
          setPending(false);
        }}
      >
        Agree and start
      </Button>
    </Frame>
  );
}
