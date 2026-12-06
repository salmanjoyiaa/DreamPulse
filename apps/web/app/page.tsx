import Image from "next/image";
import Link from "next/link";
import { MarketingNav } from "./_components/marketing-nav";

export default function Home() {
  return (
    <div className="noise">
      <MarketingNav absolute />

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
        <p className="display relative mb-4 text-[48px] leading-none tracking-tight text-[color:var(--pulse)] md:text-[72px]">
          DreamPulse
        </p>
        <h1 className="display relative mx-auto max-w-[1080px] text-[36px] leading-[1.08] md:text-[56px]">
          Clock-in, breaks, and project time your whole team can trust.
        </h1>
        <p className="relative mx-auto mt-[30px] mb-[38px] max-w-[640px] text-[18px] text-[color:var(--muted)] md:text-[21px]">
          Workforce attendance for companies of any size — desktop tracking, shifts, unlogged time, and manager reports without micromanagement theater.
        </p>
        <div className="relative flex flex-wrap justify-center gap-3.5">
          <Link href="/pricing#contact" className="btn">
            Contact for pricing
          </Link>
          <Link href="/login" className="btn outline">
            Log in
          </Link>
        </div>
        <div className="shot mx-auto max-w-[1180px]">
          <Image
            src="/reference/desktop-tracker.jpg"
            alt="DreamPulse desktop attendance tracker"
            width={1600}
            height={900}
            className="block h-[420px] w-full object-cover object-top md:h-[640px]"
            priority
          />
        </div>
      </header>

      <main id="product" className="mx-auto max-w-[1240px] px-6 md:px-10">
        <section className="grid items-center gap-10 border-t border-[color:var(--line)] py-[90px] md:grid-cols-[1fr_1.25fr] md:gap-[72px] md:py-[110px]">
          <div>
            <Label>Attendance</Label>
            <h2 className="display text-[40px] leading-[1.05] md:text-[56px]">
              Clock in once. <span className="text-[color:var(--muted)]">Know the whole day.</span>
            </h2>
            <p className="mt-6 max-w-[460px] text-lg text-[color:var(--muted)]">
              A desktop tracker for Windows, macOS and Linux. Take a break when you need it. Idle time auto-breaks and resumes when people return. Work syncs even offline.
            </p>
            <Link href="/pricing#contact" className="link-underline mt-4 inline-block pb-0.5 font-medium">
              Talk to us about rollout
            </Link>
          </div>
          <div className="frame">
            <Image src="/reference/employee-overview.jpg" alt="Employee attendance dashboard" width={1400} height={800} className="block h-auto w-full" />
          </div>
        </section>

        <section className="grid items-center gap-10 border-t border-[color:var(--line)] py-[90px] md:grid-cols-[1.25fr_1fr] md:gap-[72px] md:py-[110px]">
          <div className="frame order-2 max-h-[540px] md:order-1">
            <Image src="/reference/admin-overview.jpg" alt="Organization admin overview" width={1400} height={800} className="block h-auto w-full" />
          </div>
          <div className="order-1 md:order-2">
            <Label>Projects</Label>
            <h2 className="display text-[40px] leading-[1.05] md:text-[56px]">
              Every hour lands on a project. <span className="text-[color:var(--muted)]">Or stays honestly unlogged.</span>
            </h2>
            <p className="mt-6 max-w-[460px] text-lg text-[color:var(--muted)]">
              Select a project to log time. Clear it and the clock keeps running as unassigned. Managers see coverage without inventing precision that is not there.
            </p>
            <Link href="/faq" className="link-underline mt-4 inline-block pb-0.5 font-medium">
              How tracking works
            </Link>
          </div>
        </section>

        <section className="grid items-center gap-10 border-t border-[color:var(--line)] py-[90px] md:grid-cols-[1fr_1.25fr] md:gap-[72px] md:py-[110px]">
          <div>
            <Label>Organizations</Label>
            <h2 className="display text-[40px] leading-[1.05] md:text-[56px]">
              Built for any company. <span className="text-[color:var(--muted)]">Provisioned for yours.</span>
            </h2>
            <p className="mt-6 max-w-[460px] text-lg text-[color:var(--muted)]">
              Hospitality, operations, support, professional services — DreamPulse is multi-tenant attendance. We assign your plan and admin access. No public self-serve checkout.
            </p>
            <Link href="/pricing" className="link-underline mt-4 inline-block pb-0.5 font-medium">
              See plans
            </Link>
          </div>
          <div className="frame max-h-[540px]">
            <Image src="/reference/platform-overview.jpg" alt="Platform console" width={1400} height={800} className="block h-auto w-full" />
          </div>
        </section>

        <section className="grid items-center gap-10 border-t border-[color:var(--line)] py-[110px] md:grid-cols-[.8fr_1.2fr] md:gap-[60px] md:py-[130px]">
          <h2 className="display text-[36px] md:text-[44px]">Everything attendance needs, in one place.</h2>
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
            ["Offline", "Desktop queue keeps working without a connection"],
            ["3", "Installers: Windows, macOS, Linux"],
            ["Any org", "Multi-tenant plans provisioned by DreamPulse"],
            ["0", "Hidden fees or self-serve billing surprises"],
          ].map(([metric, label], i) => (
            <div key={metric} className={`py-14 ${i < 3 ? "md:mr-[30px] md:border-r md:border-[color:var(--line)] md:pr-[30px]" : ""}`}>
              <b className="display mb-4 block text-[64px] leading-none md:text-[84px]">{metric}</b>
              <span className="block max-w-[230px] text-base text-[color:var(--muted)]">{label}</span>
            </div>
          ))}
        </section>

        <section className="max-w-[900px] pb-14 pt-[110px] md:pt-[130px]">
          <Label>How we operate</Label>
          <h2 className="display text-[40px] leading-[1.05] md:text-[56px]">
            Clear attendance. <span className="text-[color:var(--muted)]">Accountable access.</span>
          </h2>
        </section>
        <section className="grid gap-5 md:grid-cols-3">
          <Card title="Attendance first" body="Clock-in, breaks, shifts and reports for teams that need a reliable day — not another vanity dashboard." />
          <Card title="Humans stay in the loop" body="Managers review. People can correct. Idle auto-breaks resume when work returns. No leaderboards." />
          <Card title="Tenant isolation" body="Organizations are separated with Row Level Security. Installers are delivered from authenticated employee downloads." />
        </section>

        <section className="pt-[110px] md:pt-[140px]">
          <h2 className="display text-[40px] md:text-[56px]">
            Built for operations. <span className="text-[color:var(--muted)]">Useful on day one.</span>
          </h2>
        </section>
        <section className="grid gap-5 pb-[110px] pt-8 md:grid-cols-3 md:pb-[130px]">
          {[
            ["Product", "Breaks that resume when people return to the desk"],
            ["Attendance", "Logged project time and honest unassigned time"],
            ["Rollout", "Plans for hospitality, ops, support and beyond"],
          ].map(([tag, title]) => (
            <article key={title} className="border-t border-[color:var(--article-border)] pt-[22px] transition hover:border-[color:var(--pulse)]">
              <small className="text-[color:var(--muted)]">{tag}</small>
              <h4 className="display mt-3 text-2xl leading-[1.2]">{title}</h4>
            </article>
          ))}
        </section>
      </main>

      <section className="relative overflow-hidden border-t border-[color:var(--line)] px-6 py-[120px] text-center [background:radial-gradient(800px_380px_at_50%_100%,rgba(250,100,54,.35),transparent_70%)] md:py-[170px]">
        <h2 className="display text-[64px] leading-none md:text-[104px]">Attendance you can trust.</h2>
        <p className="mx-auto mt-6 mb-9 max-w-[520px] text-xl text-[color:var(--muted)]">
          Tell us about your organization. We provision access and quote the right plan.
        </p>
        <Link href="/pricing#contact" className="btn">
          Contact for pricing
        </Link>
      </section>

      <footer className="mx-auto grid max-w-[1240px] gap-8 border-t border-[color:var(--line)] px-6 py-[70px] md:grid-cols-[1.6fr_repeat(4,1fr)] md:px-10">
        <div>
          <div className="flex items-center gap-2.5 text-lg font-semibold">
            <Logo />
            DreamPulse
          </div>
          <p className="mt-4 max-w-[270px] text-[color:var(--muted)]">
            Attendance and workforce time tracking for any organization.
          </p>
        </div>
        <FooterCol
          title="Product"
          links={[
            { label: "Attendance", href: "/#product" },
            { label: "Pricing", href: "/pricing" },
            { label: "FAQ", href: "/faq" },
          ]}
        />
        <FooterCol
          title="Solutions"
          links={[
            { label: "Any organization", href: "/pricing#contact" },
            { label: "Operations teams", href: "/pricing#contact" },
            { label: "Support & hospitality", href: "/pricing#contact" },
          ]}
        />
        <FooterCol
          title="Company"
          links={[
            { label: "Security", href: "/security" },
            { label: "Log in", href: "/login" },
          ]}
        />
        <FooterCol
          title="Resources"
          links={[
            { label: "Contact for pricing", href: "/pricing#contact" },
            { label: "FAQ", href: "/faq" },
          ]}
        />
      </footer>
      <div className="mx-auto flex max-w-[1240px] justify-between px-6 pb-10 text-[13px] text-[color:var(--footer-fine)] md:px-10">
        <span>© 2026 DreamPulse</span>
        <span>Product visuals · attendance for any organization</span>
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

function FooterCol({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <h5 className="mb-4 text-sm font-medium text-[color:var(--ink)]">{title}</h5>
      {links.map((link) => (
        <Link key={link.label} href={link.href} className="mb-2.5 block text-sm text-[color:var(--muted)] hover:text-[color:var(--ink)]">
          {link.label}
        </Link>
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
