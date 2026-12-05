import Image from "next/image";
import Link from "next/link";
import { ThemeToggle } from "./_components/theme-toggle";

export default function Home() {
  return (
    <div className="noise">
      <nav className="absolute inset-x-0 top-0 z-10 flex h-[76px] items-center gap-10 px-10">
        <Link href="/" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <Logo />
          DreamPulse
        </Link>
        <a className="text-[14.5px] text-[color:var(--nav-muted)]">Product</a>
        <a className="text-[14.5px] text-[color:var(--nav-muted)]">Solutions</a>
        <a className="text-[14.5px] text-[color:var(--nav-muted)]">Security</a>
        <a className="text-[14.5px] text-[color:var(--nav-muted)]">Resources</a>
        <div className="ml-auto flex items-center gap-4 md:gap-6">
          <ThemeToggle />
          <Link href="/login" className="text-[14.5px] text-[color:var(--nav-muted)]">
            Log in
          </Link>
          <Link href="/login" className="btn !h-[38px] !px-[18px] !text-sm">
            Get started
          </Link>
        </div>
      </nav>

      <header className="relative overflow-hidden px-6 pb-0 pt-[190px] text-center [background:radial-gradient(900px_520px_at_50%_0,rgba(250,100,54,.26),transparent_70%),radial-gradient(600px_300px_at_85%_18%,rgba(250,172,54,.1),transparent)]">
        <svg className="pointer-events-none absolute left-0 top-[58px] h-[120px] w-full opacity-70" viewBox="0 0 1440 120" preserveAspectRatio="none">
          <defs>
            <linearGradient id="pg">
              <stop offset="0" stopColor="#FF5A36" stopOpacity="0" />
              <stop offset=".5" stopColor="#FF7A4D" />
              <stop offset="1" stopColor="#FFB347" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 70H430l22-8 18 8h40l20-52 30 98 28-84 22 38h30l14-6h60l18-10 20 10H1440" fill="none" stroke="url(#pg)" strokeWidth="2.2" strokeLinejoin="round">
            <animate attributeName="stroke-dasharray" from="0 2400" to="2400 0" dur="1.6s" fill="freeze" />
          </path>
        </svg>
        <h1 className="display relative mx-auto max-w-[1080px] text-[56px] leading-[1.01] md:text-[92px]">
          Reliable workforce data for teams that run on trust.
        </h1>
        <p className="relative mx-auto mt-[30px] mb-[38px] max-w-[640px] text-[18px] text-[color:var(--muted)] md:text-[21px]">
          DreamPulse brings attendance, project time and approvals into one transparent system. People see what is tracked. Humans stay in the loop.
        </p>
        <div className="relative flex flex-wrap justify-center gap-3.5">
          <a className="btn">Book a demo</a>
          <a className="btn outline">Watch the 2-minute tour</a>
        </div>
        <div className="shot mx-auto max-w-[1180px]">
          <Image src="/reference/platform-overview.jpg" alt="DreamPulse platform overview" width={1600} height={900} className="block h-[420px] w-full object-cover object-top md:h-[640px]" priority />
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-6 md:px-10">
        <section className="grid items-center gap-10 border-t border-[color:var(--line)] py-[90px] md:grid-cols-[1fr_1.25fr] md:gap-[72px] md:py-[110px]">
          <div>
            <Label>Attendance</Label>
            <h2 className="display text-[40px] leading-[1.05] md:text-[56px]">
              Clock in once. <span className="text-[color:var(--muted)]">Know the whole day.</span>
            </h2>
            <p className="mt-6 max-w-[460px] text-lg text-[color:var(--muted)]">
              A desktop tracker for Windows, macOS and Linux. Breaks start automatically after five idle minutes and end when work resumes. Everything syncs, even offline.
            </p>
            <a className="link-underline mt-4 inline-block pb-0.5 font-medium">Explore attendance</a>
          </div>
          <div className="frame">
            <Image src="/reference/desktop-tracker.jpg" alt="Desktop tracker" width={1400} height={800} className="block h-auto w-full" />
          </div>
        </section>

        <section className="grid items-center gap-10 border-t border-[color:var(--line)] py-[90px] md:grid-cols-[1.25fr_1fr] md:gap-[72px] md:py-[110px]">
          <div className="frame order-2 max-h-[540px] md:order-1">
            <Image src="/reference/employee-overview.jpg" alt="Employee dashboard" width={1400} height={800} className="block h-auto w-full" />
          </div>
          <div className="order-1 md:order-2">
            <Label>Projects</Label>
            <h2 className="display text-[40px] leading-[1.05] md:text-[56px]">
              Every hour lands on a project. <span className="text-[color:var(--muted)]">Nothing disappears.</span>
            </h2>
            <p className="mt-6 max-w-[460px] text-lg text-[color:var(--muted)]">
              Track logged and unlogged work without fake precision or hidden scoring. Managers review. People can correct.
            </p>
            <a className="link-underline mt-4 inline-block pb-0.5 font-medium">Explore project time</a>
          </div>
        </section>

        <section className="grid items-center gap-10 border-t border-[color:var(--line)] py-[90px] md:grid-cols-[1fr_1.25fr] md:gap-[72px] md:py-[110px]">
          <div>
            <Label>Control</Label>
            <h2 className="display text-[40px] leading-[1.05] md:text-[56px]">
              Many companies. <span className="text-[color:var(--muted)]">One accountable console.</span>
            </h2>
            <p className="mt-6 max-w-[460px] text-lg text-[color:var(--muted)]">
              Provision tenants, approve capture policies and review an append-only audit trail. Every sensitive action leaves a record.
            </p>
            <a className="link-underline mt-4 inline-block pb-0.5 font-medium">Explore administration</a>
          </div>
          <div className="frame max-h-[540px]">
            <Image src="/reference/admin-overview.jpg" alt="Admin overview" width={1400} height={800} className="block h-auto w-full" />
          </div>
        </section>

        <section className="grid items-center gap-10 border-t border-[color:var(--line)] py-[110px] md:grid-cols-[.8fr_1.2fr] md:gap-[60px] md:py-[130px]">
          <h2 className="display text-[36px] md:text-[44px]">Everything your workforce does, in one place.</h2>
          <ul className="word-list display space-y-1 text-[48px] leading-[1.04] md:text-[92px]">
            <li>Attendance</li>
            <li className="opacity-80">Shifts</li>
            <li className="opacity-60">Projects</li>
            <li className="opacity-45">Approvals</li>
            <li className="opacity-35">Leave</li>
            <li className="opacity-25">Reports</li>
            <li className="opacity-15">Devices</li>
          </ul>
        </section>

        <section className="grid border-t border-[color:var(--line)] md:grid-cols-4">
          {[
            ["7 days", "Maximum screenshot retention, then deleted"],
            ["0", "Keystrokes, clipboard or browsing history collected"],
            ["100%", "Of tracking visible to the person being tracked"],
            ["3", "Desktop platforms: Windows, macOS, Linux"],
          ].map(([metric, label], i) => (
            <div key={metric} className={`py-14 ${i < 3 ? "md:mr-[30px] md:border-r md:border-[color:var(--line)] md:pr-[30px]" : ""}`}>
              <b className="display mb-4 block text-[64px] leading-none md:text-[84px]">{metric}</b>
              <span className="block max-w-[230px] text-base text-[color:var(--muted)]">{label}</span>
            </div>
          ))}
        </section>

        <section className="max-w-[900px] pb-14 pt-[110px] md:pt-[130px]">
          <Label>Privacy by design</Label>
          <h2 className="display text-[40px] leading-[1.05] md:text-[56px]">
            We built the guardrails first. <span className="text-[color:var(--muted)]">Then the dashboards.</span>
          </h2>
        </section>
        <section className="grid gap-5 md:grid-cols-3">
          <Card title="Transparent by default" body="A visible tracking indicator, a clear list of what is collected, and a policy employees acknowledge before anything starts." />
          <Card title="Humans stay in the loop" body="Interaction is a signal, not a score. No automatic discipline, no leaderboards. Managers review, people can correct." />
          <Card title="Privacy by defaults" body="No keylogging, no clipboard capture, no browsing history. Screenshots expire in 7 days." />
        </section>

        <section className="pt-[110px] md:pt-[140px]">
          <h2 className="display text-[40px] md:text-[56px]">
            From the field. <span className="text-[color:var(--muted)]">The latest from DreamPulse.</span>
          </h2>
        </section>
        <section className="grid gap-5 pb-[110px] pt-8 md:grid-cols-3 md:pb-[130px]">
          {[
            ["Product", "Introducing automatic breaks that resume when you do"],
            ["Privacy", "What DreamPulse collects, and what it never will"],
            ["Operations", "Department-specific shifts without spreadsheet chaos"],
          ].map(([tag, title]) => (
            <article key={title} className="border-t border-[color:var(--article-border)] pt-[22px] transition hover:border-[color:var(--pulse)]">
              <small className="text-[color:var(--muted)]">{tag}</small>
              <h4 className="display mt-3 text-2xl leading-[1.2]">{title}</h4>
            </article>
          ))}
        </section>
      </main>

      <section className="relative overflow-hidden border-t border-[color:var(--line)] px-6 py-[120px] text-center [background:radial-gradient(800px_380px_at_50%_100%,rgba(250,100,54,.35),transparent_70%)] md:py-[170px]">
        <h2 className="display text-[64px] leading-none md:text-[104px]">Time you can trust.</h2>
        <p className="mx-auto mt-6 mb-9 max-w-[520px] text-xl text-[color:var(--muted)]">Book a demo and see how DreamPulse brings clarity to your workforce.</p>
        <a className="btn">Book a demo</a>
      </section>

      <footer className="mx-auto grid max-w-[1240px] gap-8 border-t border-[color:var(--line)] px-6 py-[70px] md:grid-cols-[1.6fr_repeat(4,1fr)] md:px-10">
        <div>
          <div className="flex items-center gap-2.5 text-lg font-semibold">
            <Logo />
            DreamPulse
          </div>
          <p className="mt-4 max-w-[270px] text-[color:var(--muted)]">Reliable workforce data for teams that run on trust.</p>
        </div>
        <FooterCol title="Product" links={["Attendance", "Project time", "Desktop tracker"]} />
        <FooterCol title="Solutions" links={["Hospitality", "Property operations", "Support teams"]} />
        <FooterCol title="Company" links={["About", "Security", "Privacy"]} />
        <FooterCol title="Resources" links={["Blog", "Documentation", "Contact"]} />
      </footer>
      <div className="mx-auto flex max-w-[1240px] justify-between px-6 pb-10 text-[13px] text-[color:var(--footer-fine)] md:px-10">
        <span>© 2026 DreamPulse</span>
        <span>Synthetic demo visuals · privacy-first by design</span>
      </div>
    </div>
  );
}

function Label({ children }: { children: string }) {
  return (
    <div className="marketing-label mb-[22px] flex items-center gap-2.5 text-[15px] text-[color:var(--muted)]">
      <i />
      {children}
    </div>
  );
}

function Card({ title, body }: { title: string; body: string }) {
  return (
    <article className="marketing-card flex min-h-[330px] flex-col rounded-[18px] p-[34px] transition hover:border-[color:var(--pulse)]/50">
      <div className="marketing-card-icon mb-auto grid h-[46px] w-[46px] place-items-center rounded-xl text-xl">◆</div>
      <h3 className="display mb-3.5 mt-[60px] min-h-16 text-[28px] leading-[1.15]">{title}</h3>
      <p className="text-base text-[color:var(--muted)]">{body}</p>
    </article>
  );
}

function FooterCol({ title, links }: { title: string; links: string[] }) {
  return (
    <div>
      <h5 className="mb-4 text-sm font-medium text-[color:var(--ink)]">{title}</h5>
      {links.map((link) => (
        <a key={link} className="mb-2.5 block text-sm text-[color:var(--muted)] hover:text-[color:var(--ink)]">
          {link}
        </a>
      ))}
    </div>
  );
}

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="mg" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#FA6436" />
          <stop offset="1" stopColor="#FAAC36" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#mg)" />
      <path d="M5.5 17h5l2.6-7.5 4.2 14 2.8-8.5 1.2 2H26.5" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}