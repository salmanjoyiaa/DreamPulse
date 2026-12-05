# Browser UX checklist results

Date: 2026-12-05

## Local servers
- Marketing: http://localhost:3001
- Web: http://localhost:3000

## Route results

| Route | Visual parity notes | Interaction | Result |
|---|---|---|---|
| `/` marketing | Hero, CTAs, product shot, feature sections, word list, stats, privacy cards, footer match benchmark composition | Nav + CTAs render | Pass |
| `/platform` | Sidebar, KPI sparklines, area chart, tenants, provisioning, storage, security, system health | Nav links, loading bar, live pulse | Pass (duplicate key fixed) |
| `/admin` | Sidebar, KPI row, coverage chart, live status, department/utilization/approvals, workforce table, live pulses | Export + Review links | Pass |
| `/dashboard` | Sidebar, greeting, timer, goal ring, stats, projects, timeline, captures, weekly bars | Pause -> On break | Pass |
| `/dashboard/timesheet` | Day rows with worked/logged/breaks/status | Loads | Pass |
| `/dashboard/projects` | Utilization bars with hover | Loads | Pass (progress % fixed) |
| `/admin/approvals` | Queue cards Approve/Reject | Approve removes open actions | Pass |
| `/admin/people` | People/device table | Loads | Pass |
| `/admin/settings` | Policy cards | Loads | Pass |
| `/chat` | Ask form + assistant reply | `verified hours today` answered with 212h 40m | Pass |

## Desktop tracker
- Local Electron shell updated to screenshot layout (projects sidebar, timer, pulse, idle segments, metrics strip, status bar)
- Manual launch: `npm --prefix apps/desktop start`

## Fixes during browser pass
1. Sidebar React duplicate keys in `dashboard-shell.tsx`
2. Marketing word-list opacity utility classes normalized
3. Projects progress bars switched to explicit percentages
4. AppShell header background class hydration-safe rewrite
