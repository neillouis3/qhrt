# Handover — Living with Deliberate Intention (QHRT)

**Date:** 18 December 2026  
**Outgoing:** Neil Louise Castillon (`neillouis3`)  
**Product (public name):** Living with Deliberate Intention  
**Program title:** Foundations of Mind-Body Wellness — a self-directed educational program  
**Internal / repo name:** QHRT (`qhrt-web-app`)

This is the single handover brief. Deeper runbooks:

| Doc | Use for |
| --- | --- |
| [README.md](README.md) | Install, env vars, migrations, route map |
| [QHRT.md](QHRT.md) | Product intent and scope |
| [components/README.md](components/README.md) | UI folder layout |
| [AGENTS.md](AGENTS.md) | Next.js 16 agent rules (`proxy.ts`, not old middleware habits) |

---

## 1. What the product is

Self-paced **educational** wellness web app. Members work through modules (lessons, check-ins, guided reflection, short practices). It is **not** medical care, therapy, or a crisis service. US crisis: **911** / **988**.

Foundation stays open with an account. Other modules unlock via packages (Helcim preferred; Stripe fallback; demo mode available).

Owners edit **public page wording** (text only) in Admin → Site content. Help for members is a **button FAQ**, not an open-text chatbot. There is **no in-app inbox / member↔team messaging** in the intended product (see §3 — may still be local-only).

---

## 2. Repositories

| Remote | URL | Role |
| --- | --- | --- |
| `origin` | https://github.com/neillouis3/qhrt | Personal |
| `nmbwc` | https://github.com/Natural-Mind-Body-Wellness-Centre/QHRT | Organisation |
| `prod` | Natural-Mind-Body-Wellness-Centre/QHRT-prod | Prod mirror — confirm ownership before push |

Default branch: **`main`**.

Latest pushed docs commit: `df2f2e5` — *Document the current app setup, routes, and environment in the README.*

---

## 3. CRITICAL — GitHub vs this machine

As of handover, **~100 local files differ from `origin/main`**. Do not assume production or a fresh clone matches the laptop.

| Work | On GitHub `main`? | Notes |
| --- | --- | --- |
| README / components README | **Yes** | Pushed |
| Rebrand, Site content admin, live preview, phone overflow | **Yes** | In rebrand commit |
| Button FAQ Help (no free-text chat) | **No — local** | Must commit or redo |
| Remove inbox + support messaging | **No — local** | Admin Messages, Ask-a-person, support APIs deleted locally |
| **Clerk auth migration** | **No — local** | `@clerk/nextjs`, `/sign-in`, `/sign-up`, `048`/`049` SQL, webhooks, user map |
| Auth art layout restored around Clerk | **No — local** | `AuthArtShell` + clerk appearance |
| Avatar API fixed for Clerk (service role) | **No — local** | Broken grey circle avatar was this bug |

**First action for the next engineer:**  
`git status` / diff against `origin/main` → decide: **finish and ship** the Clerk + messaging branch, or **reset** to `origin/main` and treat Clerk as not started.

---

## 4. Stack

| Layer | Choice |
| --- | --- |
| Runtime | Node.js **22** (`.nvmrc`) |
| App | Next.js **16** App Router, React 19, TypeScript 5 |
| UI | HeroUI 3, Tailwind 4, Hugeicons, next-themes |
| Database | Supabase Postgres + RLS |
| Auth (shipped / documented historically) | Supabase Auth |
| Auth (**current local WIP**) | **Clerk** → maps to app UUID in Postgres (`clerk_user_map`, `externalId`) |
| Payments | Helcim → else Stripe → else `BILLING_DEMO=1` |
| Email | Resend |
| Voice | ElevenLabs optional; else browser speech |
| Rate limits | Upstash Redis optional; else in-memory |
| Request gate | **`proxy.ts`** (no `middleware.ts`) |
| Cron | `GET /api/cron/reminders` via `vercel.json` (`0 15 * * *`) |

---

## 5. Run locally

```bash
npm install
cp .env.example .env.local   # fill secrets — §7
# Apply supabase/*.sql in filename order (skip *.down.sql), including 048/049 if using Clerk
npm run dev
```

- App: http://localhost:3000  
- LAN (if configured): see terminal Network URL  

Clerk local webhooks (if developing auth): forward to `/api/webhooks/clerk` with the Clerk CLI listen command.

---

## 6. Who can do what

### Members (`user_roles.role = user`)

Home, lessons/modules, assessments, reflection, practices, listen, profile, packages, settings. Floating Help = topic buttons.

### Admins (`role = admin`)

| Tier | `admin_tier` | Access |
| --- | --- | --- |
| Owner | `0` | Users, Admins, Activity, Broadcasts, Offers, Site content, Platform + content tools |
| Content | `1` | Dashboard, Content, Insights, Your activity, Announcements, Moderation; owner paths redirect to `/content` |

API checks: `lib/adminAccess.ts`, `lib/adminAuth.ts`. Pages also gated in `proxy.ts`.

### Demo accounts (rotate or delete after handover)

| Email | Demo password | Role |
| --- | --- | --- |
| `adminqhrt@gmail.com` | `adminqhrt2026` | Owner admin |
| `userqhrt@gmail.com` | `userqhrt2026` | Member, packages unlocked, seeded progress |

---

## 7. Accounts, APIs, keys (names only — no secrets in this file)

Secrets live in the host env panel and each vendor dashboard. Never commit `.env.local`.

### Vendor accounts to transfer

| Service | Purpose |
| --- | --- |
| GitHub | Source (`origin` + `nmbwc`) |
| Supabase | Database, service role; legacy Auth if Clerk not finished |
| Clerk | Sign-in / sign-up (local WIP) |
| Google Cloud | OAuth client if Google sign-in enabled |
| Helcim | Preferred checkout + webhook |
| Stripe | Fallback checkout + webhook |
| Resend | Email; verify `EMAIL_FROM` domain |
| Upstash | Rate limits |
| ElevenLabs | Module listen-along |
| Vercel (or host) | Deploy + cron Bearer |
| DNS / sending domain | Production origins + Resend |

### Environment variables

**Required**

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server only)

**URLs**

- `NEXT_PUBLIC_APP_ORIGIN`
- `NEXT_PUBLIC_SITE_ORIGIN` (optional marketing/app split)
- `AUTH_COOKIE_DOMAIN` (optional)

**Clerk (required if Clerk WIP ships)**

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL` (`/sign-in`)
- `NEXT_PUBLIC_CLERK_SIGN_UP_URL` (`/sign-up`)
- `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` / `…SIGN_UP…` → `/home`
- `CLERK_WEBHOOK_SIGNING_SECRET`

**Optional / production**

- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- `GEO_ACCESS_CODE` (Canada gate — required in prod), `GEO_FORCE_COUNTRY` (dev only)
- `HELCIM_API_TOKEN`, `HELCIM_WEBHOOK_VERIFIER`, `HELCIM_CURRENCY`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `BILLING_DEMO`, `BILLING_SIGNING_SECRET`
- `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`
- `CRON_SECRET`
- `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`

Canonical comments: `.env.example`.

### Webhooks the host must expose

| Path | Purpose |
| --- | --- |
| `/api/billing/webhook` | Helcim/Stripe — https; path must not contain “Helcim” |
| `/api/cron/reminders` | Bearer `CRON_SECRET` |
| `/api/webhooks/clerk` | Clerk user sync (if Clerk ships) |
| `/sign-in`, `/sign-up` | Clerk-hosted UI inside our art layout |

---

## 8. Architecture cheat sheet

1. **`proxy.ts`** — geo (Canada → `/unavailable`), host split, retired journal, admin vs member page redirects. Does **not** authorize APIs.
2. **APIs** re-check auth (`requireUser` / `readAdmin` / `requireOwner`). After Clerk, `user.id` is the **app Postgres UUID**, not the Clerk id.
3. **Service role** (`SUPABASE_SECRET_KEY`) bypasses RLS — server only. Avatar and many admin paths must use this after Clerk (no Supabase session cookie).
4. **Site content** — defaults in `lib/siteContentSchema.ts` / `lib/program.ts`; overrides in `app_settings.site_content`. Preview = draft cookie + iframe only.
5. **Billing catalog** — `lib/billing/catalog.ts`.
6. **Modules** — `lib/modules.ts`; content edited in Admin → Content.
7. **Migrations** — numbered `supabase/NNN_*.sql` (+ `.down.sql`). Apply in filename order. Clerk WIP: `048_clerk_auth_anchor.sql`, `049_clerk_user_map.sql`.
8. **Retired** — journal/diary (`JOURNAL_RETIRED`). Do not re-enable without product sign-off.
9. **UI** — HeroUI + existing patterns; see `components/README.md`.

---

## 9. Product decisions — do not silently reverse

- Public name: **Living with Deliberate Intention**
- Help: **button FAQ**, not open chat
- No member inbox / support thread product (Broadcasts → notification bell OK)
- Site content: **text only** (no layout/icon/image editors)
- Journal retired
- Canada geo gate stays in production
- Auth chrome: **split layout with rotating art** (`AuthArtShell` + `public/auth/*`) — not a bare Clerk card on white

---

## 10. Known issues / gotchas

- **Uncommitted Clerk + messaging work** — largest risk; sync or discard explicitly.
- **Avatar broken circle** — was Clerk + avatar API still using Supabase user client; fixed locally to `supabaseServer` after `requireUser`. Profile falls back to initials on image error.
- **Org Dependabot** — GitHub reported dependency advisories on `Natural-Mind-Body-Wellness-Centre/QHRT`.
- Next.js 16 differs from “classic” Next — read package docs before changing caching/routing.
- Git author may need `GIT_AUTHOR_*` env on this Windows guest image if `user.name` / `user.email` are unset (do not rewrite shared git config without agreement).

---

## 11. First-week checklist for the incoming owner

1. Get access: GitHub org, Supabase, host, Helcim/Stripe, Resend, Clerk, Upstash, ElevenLabs, DNS, Canada access code.
2. Clone `nmbwc` (or `origin`); put production env in a password manager.
3. Reconcile **local uncommitted** work vs `origin/main` (Clerk + messaging).
4. Apply missing SQL (`048`/`049` if shipping Clerk).
5. Confirm Auth URLs, billing webhook, cron secret, Resend domain, `GEO_ACCESS_CODE`.
6. Walk admin + member demos; **rotate demo passwords**.
7. Skim `proxy.ts`, `lib/appUser.ts`, `lib/adminAccess.ts`, `lib/modules.ts`, `lib/billing/catalog.ts`, `lib/siteContentSchema.ts`.
8. Run `npm run build` and fix anything that fails before next release.

---

## 12. Ownership blanks (fill at transfer)

| Area | Owner | Where credentials live |
| --- | --- | --- |
| GitHub org | | |
| Production host | | |
| Supabase project | | |
| Clerk application | | |
| Helcim / Stripe | | |
| Resend + domain | | |
| Domain DNS | | |
| Canada access code | | |

---

## 13. One-line pitch

Private, self-paced educational program for noticing mind, body, and everyday habits — modules you can put down and pick up; not a clinic and not a crisis line.
