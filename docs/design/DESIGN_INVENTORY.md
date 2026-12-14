# Design inventory

Source of truth for look and feel. Every image in `docs/design/references/` maps to a route below. Behaviour comes from `DREAMPULSE_MASTER_PROMPT.md`; where they disagree, the image wins on look and the prompt wins on behaviour.

All screens are dark, warm-black, with a soft orange radial glow at the top of the content area and an "Synthetic demo data" caption at the bottom of admin pages.

## Shared shell components

| Component | Seen in | Notes |
|---|---|---|
| `AppSidebar` | 01–10, 0, 1, 2 | 256px wide, full height. Logo mark + "DreamPulse" + subline ("by Dream Stays" or "Platform"). Org switcher card (initials chip `DS`/`PL` + name + chevron). Grouped nav with small uppercase-ish muted group labels (Overview, People, Time, Work, Admin). Active item: copper-tinted fill, 1px orange-tinted border, orange 3px marker on the far left edge, icon turns orange. Count badges right-aligned (neutral `47`, orange-tinted `3`/`9`). |
| `SidebarFooterPlan` | 03–10 | "Pro plan" + green `Active` chip, "47 of 60 seats used", orange→amber progress bar. |
| `SidebarFooterUser` | 01, 02, 0, 1, 2 | Avatar + name + role; platform variant adds "Production · eu-central". |
| `Topbar` | all app screens | Breadcrumb `Tenant / Page` (current segment bright). Right side: optional date picker (`Today, 5 Dec`), search `Search people, projects, settings` with `⌘K` kbd, bell with orange unread dot, avatar with green presence dot + name + role (`Owner · Admin`, `Super admin`). Variant 0 shows a `Production` env pill. |
| `PageHeader` | all | Large display title (≈36px), muted subline with `·` separators, right-aligned actions (secondary outline buttons, primary orange gradient button with glow). |
| `SegmentedControl` | 04, 05, 06, 07, 08 | Pill group, selected item has darker fill + border. Counts inline ("Flagged 1", "Corrections 3"). |
| `StatCard` | 01, 03, 05, 06, 09, 0, 1 | Label, icon in rounded copper-tinted square (top right), big display numeral, small "/ 47" suffix, delta line (green ▲, amber, or rose), sparkline area chart bottom-right. |
| `Panel` | all | Rounded 16px card, gradient surface, 1px warm border, title + muted subtitle, optional ghost action ("View all", "Open queue"). |
| `StatusChip` | all | Rounded-full, tinted bg + 1px tinted border + leading dot. Variants: Working/Active/Healthy/MFA on/Current (green), On break/Pending/MFA pending/Stale/At risk/retrying/Flagged (amber), Auto-break/Leave/Enrolling (violet), Over budget/Onboarding/late (rose), Not started/Offline/Off/Basic/Mixed (neutral), Enterprise/Team lead (orange). |
| `Avatar` | all | Initials on warm gradient (orange, amber, rose, violet, teal, sand), presence dot. |
| `ProgressBar` | many | 6px track `#2a2521`, orange→amber gradient fill; rose fill when over 100%; segmented variant in Department coverage (03). |
| `Pulse` | 2, 3, 03 roster, 01 infra, 4 hero | ECG-style SVG line. See section "The Pulse". |
| `DataTable` | 01, 02, 03, 04, 05, 06, 10, 1 | Muted small header row, 64–72px rows, hairline separators, trailing `⋯` row menu. |
| `Drawer/SidePanel form` | 02, 04, 09 | Right column form card ("Create company", "New employee", "New project") with 2-col field grid, Cancel + primary submit at bottom. |
| `Toggle` | 04, 09, 10 | Orange on, grey off. |
| `Stepper` | 10 | `–  5:00  +` and `–  7 days  +`. |
| `Ring` | 2, 3, 08 | Circular progress, orange→amber gradient stroke. |
| `Donut` | 01, 03, 06 | Multi-segment, big centre numeral + muted caption. |
| `AreaChart` | 01, 03, 05, 09, 0, 1 | Orange line, copper gradient fill, dashed "scheduled/projected" series, dashed vertical "now" line with ringed dot. |

## Screen → route map

### `DreamPulse-3-desktop-tracker.png` → desktop app main window (`apps/desktop`)
- **Components:** macOS-style titlebar with centered logo, `Tracking is visible · Daniel R.` green pill (top right). Left rail: project search, "Assigned to you" list (running item highlighted with orange left border, "Running" in green, per-project timer; idle projects show `—`), lock footnote "Only projects an admin assigned". Centre: `Working` chip, "Total working time today", giant tabular timer `04:37:12`, project/timer split card, actions `Pause` (primary), `Take a break`, `Clock out` (rose-tinted). "Automatic break · Armed" card with idle progress bar, "Warning at 4 min / Breaks at 5 min · resumes when you return", "Last interaction 12 s ago". Right rail: "Shift goal" ring 76%, `5h 42m of 7h 30m`, key/value list (Logged, Unlogged, Breaks, Clocked in), "Capture on" card with next capture countdown and retention. Status bar: `Synced 8 s ago`, `Heartbeat 60 s`, `Offline queue empty`, date/time, version.
- **Pulse:** the prompt asks for a pulse timeline with hour axis and goal marker; the image does not show it. It goes under the timer, above the automatic break card (fills the empty space in the image).
- **Data:** assigned projects, today's time entries, current session, policy (idle thresholds, capture interval, work window, retention), sync state.
- **States:** signed out (sign-in), not clocked in (Clock in CTA, timers 00:00:00), working, paused, on break (flat pulse, `On break` amber chip, Resume), idle warning (amber bar from 4:00, toast), auto-break (violet chip), offline (amber status bar "Offline · N queued"), capture skipped (private window), update available.

### `DreamPulse-2-employee-dashboard.png` → `/me`
- **Components:** sidebar groups "My work" (Dashboard, Timesheet, Projects, My captures, Leave) and "Privacy" (What is collected, Policy & devices); user footer. Topbar with date picker and search. Greeting `Good afternoon, Daniel` + shift line, `Capture on · visible to you` chip. Hero card: status chip + project, giant timer, Pause/Take a break/Clock out, "Clocked in at 09:02", goal ring with "1h 48m left · on pace for 17:20". 4 stat cards (Logged to projects, Unlogged, Breaks, Interaction coverage "Signal only, not a performance score"). Assigned projects with progress bars + Switch. Today's timeline (work/break/idle bar, hour labels, "now") + Breaks list. Recent captures strip (thumbnails, times, Uploaded/Skipped) + Open gallery. Weekly activity bar chart (today highlighted).
- **Data:** profile, shift assignment, today's entries and breaks, project assignments with logged time, last 6 captures, 7-day totals, policy.
- **States:** loading skeleton; not clocked in; on break; no projects assigned (empty card with "Ask your admin"); no captures (capture off: explains policy); error banner.

### `DreamPulse-4-homepage.png` + `DreamPulse-homepage.html` → `/`
- **Components:** transparent nav (Product, Solutions, Security, Resources; Log in, Get started white pill), hero with pulse line across the top (`.pl` SVG, from the HTML), grid background masked radially, 92px headline "Reliable workforce data for teams that run on trust.", sub, CTAs `Book a demo` (white) + `Watch the 2-minute tour` (outline), product screenshot with orange under-glow fading to bg. Trust strip of tenant names. Three alternating feature rows (Attendance / Projects / Control) with labelled eyebrow (gradient square), two-tone headline (white + muted), copy, underlined link, framed screenshot. Big word list (Attendance … Devices, fading). 4 stats (7 days, 0, 100%, 3). "Privacy by design" three cards. "From the field" 3 article teasers. Final CTA "Time you can trust." Footer 4 columns + legal.
- **Tokens from HTML:** `--bg #090706`, `--t #F8F7F6`, `--g #9D9894`, `--l #2C2724`, `--p #FA6436`, `--a #FAAC36`; display tracking `-0.035em`, weight 500; container 1240px, padding 40px; pill buttons 46px / 38px.
- **States:** static; demo form has idle/submitting/success/error.

### `DreamPulse-01-superadmin-overview.png` → `/platform`
- **Components:** platform sidebar (Platform: Overview, Companies, Revenue, Provisioning 3; Operations: Infrastructure, Storage & usage, Jobs; Security: Audit log, Access reviews, Privacy requests 2; Settings). 5 stat cards (Monthly revenue, Active companies, Seats, Devices online `550/639`, Uptime). MRR area chart with `Live` chip. Revenue by plan donut. Companies top-7 table (plan chip, seats bar `of 260`, MRR, status). Infrastructure list with mini pulses + health chips. Storage by company bars. Security ledger (append-only) with icon rows. Provisioning requests with Approve/Review.
- **States:** loading, partial outage (amber/rose chips), empty provisioning queue.

### `DreamPulse-02-superadmin-companies.png` → `/platform/companies` (create drawer open)
- **Components:** filters `Plan: all`, `Export`. Table: company + owner, plan chip, seats bar `212 / 260`, admin security chip (MFA on/pending), MRR, row menu (suspend, archive, change plan). Create company form: name, code with live "Available", timezone, region, plan cards (Basic $4, Pro $9 selected, Enterprise $15), seats stepper, billing, first admin name/email, MFA toggle, `Send invite link | Temporary password` segmented, "Starts at $810/month" live total, Cancel/Create company.
- **States:** code taken (rose "Taken"), validation errors, submitting, success toast.

### `DreamPulse-0-super-admin-console.png` → `/platform` (earlier variant)
Superseded by 01 for layout. Contributes: tenants table with capture-policy column (`On · approved v3`, `Pending approval`, `Off`), "Security and compliance" counters, "Audit trail" with actor + action + tenant, and sidebar items System health, Jobs & retention, Storage, Plans & usage. These become `/platform/health`, `/platform/jobs`, `/platform/storage`, `/platform/plans` and the overview audit panel.

### `DreamPulse-03-admin-dashboard.png` → `/app`
- **Components:** greeting + "updated 12 seconds ago", Export + Add employee. 5 stat cards (On shift, On-time arrivals, Net hours today, Logged to projects, Pending approvals). Attendance and coverage area chart (clocked in vs scheduled dashed, now marker). Live status donut (Working 27 / On break 5 / Auto-break 2 / Not started 11 / On leave 2). Department coverage segmented bars. Project utilization stacked bar + list (Unassigned in amber). Approvals list with type label and Approve. Live roster table with per-person `<Pulse>` (beats / flat / dotted). Top applications bars.
- **States:** no one clocked in yet (empty roster copy), realtime disconnected (chip turns grey "Reconnecting").

### `DreamPulse-1-admin-dashboard.png` → `/app` (earlier variant)
Superseded by 03. Contributes: `All departments` filter, `Compact` density toggle, Workforce table with Device + Sync columns (`Stale 3m` amber), Live status stacked bar. Workforce table becomes `/app/live`.

### `DreamPulse-04-admin-people-teams.png` → `/app/people` (also `/app/teams`, `/app/departments` via segmented control)
- **Components:** People/Teams/Departments segmented, Import CSV, New employee. Members table (avatar + @username, department, role chip, shift, status chip, menu), filters `Team: all`, `Status: active`. Teams cards (lead, member count, avatar stack, project tags, menu). New employee form: name, username Available, department, role, temporary password with Copy ("Shown once"), sign-in preview `dream-stays / priya.raman`, per-day shift schedule toggles with bar (break shown dashed), daily-goal callout, team and project tag pickers, policy toggles, Cancel/Create employee.
- **States:** empty (invite first employee), seat limit reached, CSV import errors.

### `DreamPulse-05-admin-attendance.png` → `/app/attendance`
- **Components:** Day/Week/Month segmented, Export timesheet. 4 stat cards (On-time, Late, Missing clock-outs, Overtime). Weekly timesheet matrix (under-target cells amber, `late` rose suffix, Leave violet chip, in-progress green dot, week total + bar vs 37h 30m). Exceptions list with Resolve. Hourly coverage area chart.
- **States:** no entries for period, many rows (virtualize > 200).

### `DreamPulse-06-admin-activity.png` → `/app/activity`
- **Components:** Overview/Apps/Websites/Projects segmented, `Team: all`. Stat cards (Tracked time, Top application, Top website, Unclassified). Top applications + Top websites ("Domains only · full URLs are never stored") with Work/Neutral/Mixed chips, %, duration, bars. Time by project donut. Activity by hour heatmap (member × hour). Categories stacked bars. App classification rules + Add rule. By member table with project-mix bar.
- **States:** tracking disabled by policy (explainer), no data.

### `DreamPulse-07-admin-screenshots.png` → `/app/screenshots`
- **Components:** Person/Project filters, All/Flagged/Skipped segmented. Captures grid, blurred by default, "Revealing a capture is logged", Reveal all. Selected tile has orange ring + Flagged chip. Timeline ticks 08:00–18:00. Capture detail: preview, name + chip, key/value (Time, Project, Application, Domain, Policy, Capture slot), Reveal (primary) / Flag / Delete (rose icon), notice "Your view will be logged and shown to Mei Lin Chen in her privacy history."
- **States:** reveal requires reason dialog; skipped (private window) tile; expired; empty day; capture disabled.

### `DreamPulse-08-admin-leave-approvals.png` → `/app/leave` (Approvals tab set: Leave, Corrections, Swaps, Devices)
- **Components:** request cards (avatar, type, Pending chip, date range in display type, conflict note amber, Approve/Decline on the focused card, "Balance after approval"). Team calendar month grid with coloured spans, today highlighted, holiday marker. Leave balances rings (Annual, Sick, Personal). Leave policy (Accrual, Notice, Carry-over, Approval chain, holiday chip). Leave types button.
- **States:** empty queue ("Nothing waiting"), decline with reason dialog.

### `DreamPulse-09-admin-projects.png` → `/app/projects`
- **Components:** Utilization report, New project. Stat cards (Hours logged, Budget burn, Over budget, Unassigned time). All projects table (colour dot, name + owner, team, budget, logged bar with %, trend sparkline, status chip Active/Over budget/At risk). Burn chart with budget dashed line. Contribution by person bars. New project form: name, code, owner, budget hours, due date, team/people tags, Billable and Allow unassigned toggles.
- **States:** no projects, archived.

### `DreamPulse-10-admin-policies-devices.png` → `/app/policies` (+ `/app/devices`)
- **Components:** Version history, Publish v4. Three setting panels: Time and breaks (idle warning 4:00, auto-break stepper 5:00, auto-resume, back-date idle, pause on lock), Screenshots (capture toggle, interval 1/5/10/15 segmented, retention stepper 7 days, blur by default, skip private windows), Apps and privacy ("Never collected: keystrokes, clipboard, mic"; track apps, websites domain only, work window only, require acknowledgement, notify on admin view). Policy versions list (Current chip, date, % acknowledged). Devices table (member, device, OS, app version, heartbeat, status Healthy/Stale/Enrolling/Not started, Revoke/Approve), Enrollment rules.
- **States:** unsaved draft (Publish enabled), pending super-admin approval, revoke confirm dialog.

## Routes without a dedicated image
Built from the shared shell and the closest design: `/app/live` (from 1 Workforce table + Pulse), `/app/shifts`, `/app/departments`, `/app/reports`, `/app/security`, `/app/settings`, `/me/timesheet`, `/me/projects`, `/me/captures`, `/me/leave`, `/me/collected`, `/me/policy`, all `/platform/*` sub-pages, marketing sub-pages (from homepage sections), `/login`, `/forgot-password`, `/demo`, legal, 404, 500.

## The Pulse
One SVG component. Segments: **work** = ECG beats (orange, glow), **break** = flat line (amber), **idle / auto-break** = dotted (violet-grey), **future** = dotted faint (`--dp-line`), **now** = glowing ringed dot. Optional hour axis (`09:02 … 17:30`) and goal marker. Sizes: `hero` (marketing, full-bleed, low opacity), `lg` (tracker, `/me`), `sm` (roster row, 96×20), `xs` (infra health, 80×16). Animation is a slow dash offset on the work path; disabled under `prefers-reduced-motion`.

## Design tokens
Extracted to `packages/ui/src/tokens.css` (CSS variables) and `packages/ui/src/theme.css` (Tailwind v4 `@theme`). Summary:

| Token | Value | Source |
|---|---|---|
| bg | `#0B0907` | images; homepage `#090706` |
| bg-raised (sidebar, topbar) | `#100D0B` | images |
| surface (card top) | `#1C1815` | images |
| surface-2 (card bottom, inputs) | `#141110` | images |
| border | `#2C2724` | homepage `--l` |
| border-strong | `#3D3733` | homepage shot border |
| text | `#F8F7F6` | homepage `--t` |
| text-muted | `#9D9894` | homepage `--g` |
| text-faint | `#6B6561` | captions |
| primary (pulse orange) | `#FA6436` | homepage `--p` |
| accent (amber) | `#FAAC36` | homepage `--a` |
| copper (active nav, icon tiles) | `#3A2218` | images |
| success | `#34D399` | chips |
| warning | `#FACC15`→ use amber `#FAAC36` for text | chips |
| danger (rose) | `#F0517A` | over budget, late, clock out |
| violet (auto-break, leave) | `#A78BFA` | chips |
| radius sm/md/lg/xl/full | 8 / 10 / 12 / 16 / 9999 | buttons 10, inputs 10, cards 16 |
| spacing | 4px base; card padding 24px; page gutter 40px; grid gap 20px | images |
| type scale | 12, 13, 14, 16, 18, 22, 28, 36, 56, 92; timers 96 (dashboard) / 128 (tracker) | images |
| fonts | Familjen Grotesk (UI + display numerals, `tnum`), Geist Mono (IDs, logs, kbd) | prompt |
| glow | `0 10px 30px -8px rgb(250 100 54 / .55)` on primary buttons | images |
| page glow | radial `rgba(250,100,54,.14)` at top of content | images |
