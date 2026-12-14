export type Block = { h?: string; p?: string; list?: string[] };
export type Post = { slug: string; title: string; category: string; date: string; summary: string; body: Block[] };

export const POSTS: Post[] = [
  {
    slug: "automatic-breaks",
    title: "Introducing automatic breaks that resume when you do",
    category: "Product",
    date: "2026-11-24",
    summary: "Step away and DreamPulse notices. Come back and it picks up where you left off, without a single click.",
    body: [
      { p: "Most time trackers handle a forgotten break in one of two ways: they keep counting, or they quietly stop and leave a gap someone has to explain later. Neither is fair to the person being tracked." },
      { h: "How it works", p: "When there is no keyboard or mouse input for four minutes, the desktop app shows a quiet notice: you look away, so nothing happens yet. After five minutes without input, an automatic break starts. The moment you touch the keyboard again, the break ends and work resumes on the same project." },
      { list: ["The thresholds are set in the company’s capture policy, and every employee can read them on their “What is collected” page.", "By default the idle wait before a break is not counted as break time. Companies can choose to back-date it instead; that choice is visible too.", "Locking the screen pauses tracking immediately."] },
      { h: "What it is not", p: "Automatic breaks are a record of time away, not a judgement. They never trigger a warning to a manager, and they do not feed any score. If a break was really a phone call with a guest, the employee can request a correction with a reason, and an admin approves it." },
    ],
  },
  {
    slug: "what-we-collect",
    title: "What DreamPulse collects, and what it never will",
    category: "Privacy",
    date: "2026-11-10",
    summary: "A plain list, written for the people being tracked.",
    body: [
      { p: "Workforce tools earn trust when the person being measured can see exactly what is measured. So we publish the list, and every employee sees the same list inside the product, tied to the policy version their company runs." },
      { h: "Collected", list: ["When you clock in and out, take breaks and pause.", "Which project your time goes to.", "Whether you are active: no input for a few minutes shows a warning, then starts a break.", "If your company turns them on and DreamPulse approves it: screen captures at a fixed interval, only while you are clocked in, blurred for admins and deleted after at most seven days.", "Names of the applications you use and website domains (example.com), with time spent."] },
      { h: "Never collected", list: ["Keystrokes or anything you type.", "Clipboard contents.", "Microphone or camera.", "Full web addresses, page titles or browsing history.", "Anything outside your work window, or while you are on a break.", "Private and incognito windows, password managers and banking apps."] },
      { h: "You can always see it", p: "You can see your own timeline and captures, request deletion of any capture, and see every time an admin opened one of yours, with the reason they gave." },
    ],
  },
  {
    slug: "department-shifts",
    title: "Department-specific shifts without spreadsheet chaos",
    category: "Operations",
    date: "2026-10-28",
    summary: "Front desk at seven, reservations at ten, housekeeping on weekends: one schedule, no spreadsheet.",
    body: [
      { p: "Hospitality teams rarely work one shape of day. The front desk opens early, reservations follows guest time zones, maintenance covers evenings and housekeeping peaks at the weekend." },
      { h: "Shifts that set expectations", p: "Each shift has start and end times, an unpaid break and the days it runs. Assigning a person to a shift sets their daily goal and the time after which a start counts as late. People on the night shift are not marked late at nine in the morning." },
      { h: "Swaps go through approval", p: "Employees can ask a colleague to swap a day. The request goes to an admin, who sees both people’s schedules before approving. Nobody edits the schedule directly." },
      { h: "Coverage at a glance", p: "The attendance view compares people clocked in against people scheduled, every thirty minutes, so gaps show up before guests notice them." },
    ],
  },
];

export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug);
