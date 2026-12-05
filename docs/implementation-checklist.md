# DreamPulse implementation checklist

## Phase 0 — Foundations
- [x] `design-references/` with canonical JPGs
- [x] Cursor brand + security rules
- [x] `packages/` scaffold (ui, types, validation, tracking-core, entitlements, config)
- [x] Supabase migrations folder + baseline + identity migration
- [x] This checklist

## Phase 1 — Design system + shells
- [x] Design tokens in CSS / packages/ui
- [x] Admin / employee / platform shells (PulseLogo, sidebar width)
- [x] Marketing nav + pricing / security / faq

## Phase 2 — Multi-tenant identity
- [x] Profile: gender, avatar, onboarding_complete
- [x] Org resolution via membership (no hard-coded org for admin APIs)
- [x] Plan entitlements table (no billing)
- [x] Platform tenants API + onboarding API

## Phase 3 — Org admin
- [x] People create password/invite with org-scoped membership
- [x] Live board components retained; dashboard shell updated
- [x] Teams table migration

## Phase 4 — Platform superadmin
- [x] Create org + plan + admin credentials UI/API
- [x] Tenant list from DB
- [x] aisha.khan seeded as platform admin

## Phase 5 — Employee + onboarding
- [x] `/onboarding` gate + middleware redirect
- [x] Download branded installer (Win/Mac/Linux links)

## Phase 6 — Electron
- [x] React/Vite/TS renderer (`src/renderer` → `dist-renderer`)
- [x] Remember session via existing secure storage auth
- [x] Offline queue module + GitHub Actions Win/Mac/Linux

## Phase 7 — Reports + realtime
- [x] Attendance reports API
- [x] Existing pulse realtime RPCs retained

## Phase 8 — QA
- [x] Vitest tracking-core + entitlements
- [x] Playwright smoke specs
- [x] Security docs

## Phase 9 — Prod prep
- [x] Cloudflare R2 migration doc (deferred)
- [x] Architecture + security docs
- [x] GitHub Actions CI + desktop-release
