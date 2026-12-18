# QHRT Web App

Self-paced educational web app for **Living with Deliberate Intention** (Foundations of Mind-Body Wellness). Members work through modules at their own pace: lessons, check-ins, guided reflection, and short practices. The program is educational. It is not medical, psychological, or other healthcare, and it is not emergency care.

This file is how to run and navigate the repo. Product intent lives in [QHRT.md](QHRT.md). Component naming lives in [components/README.md](components/README.md).

## Stack

| Layer | What we use |
| --- | --- |
| Runtime | Node.js 22 (`.nvmrc`; `engines.node` is `>=22`) |
| App | [Next.js 16](https://nextjs.org) App Router, [React 19](https://react.dev), [TypeScript](https://www.typescriptlang.org/) 5 |
| UI | [HeroUI 3](https://www.heroui.com), [Tailwind CSS 4](https://tailwindcss.com), [Hugeicons](https://hugeicons.com), [next-themes](https://github.com/pacocoursey/next-themes) |
| Auth and data | [Supabase](https://supabase.com) (Postgres, Auth, Row-Level Security) |
| Payments | Helcim when configured; Stripe only if Helcim is not |
| Email | [Resend](https://resend.com) (welcome, receipts, certificates, reminders) |
| Voice | ElevenLabs for module listen-along; browser speech if unset |
| Rate limits | [Upstash Redis](https://upstash.com) when configured; in-memory fallback locally |

Route protection lives in `proxy.ts`. This repo does not use `middleware.ts`.

## Prerequisites

- Node.js 22 and npm
- A Supabase project
- The SQL files in `supabase/` applied in filename order (see [Database](#database))

## Local setup

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local` (see [Environment](#environment)), apply the database migrations, then:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`next.config.ts` can list `allowedDevOrigins` so another device on the same network can load dev assets. Add that device’s host if the browser refuses `/_next` files.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run lint:fix` | ESLint with fixes |
| `npm run format` | Prettier write |
| `npm run format:check` | Prettier check |

## Environment

Copy names and comments from `.env.example`. Never commit `.env.local`. Never prefix a secret with `NEXT_PUBLIC_`.

### Required

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase anon / publishable key (browser and user-scoped server calls) |
| `SUPABASE_SECRET_KEY` | Service-role key. Server only. Used by admin and privileged API routes. |

### App URLs

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_ORIGIN` | Canonical app origin. Used for CSRF checks and auth redirects. If unset, the request origin is used. |
| `NEXT_PUBLIC_SITE_ORIGIN` | Marketing origin. Set **with** `NEXT_PUBLIC_APP_ORIGIN` (different hosts) to split the public site and the signed-in app. |
| `AUTH_COOKIE_DOMAIN` | Optional parent domain for the shared login cookie when the two hosts do not already share one. |

Example split: `https://example.com` (marketing) and `https://app.example.com` (app). With either origin unset, every page is served from the host that received the request.

### Supabase Auth URLs

In the Supabase dashboard → **Authentication** → **URL Configuration**:

- **Site URL:** `NEXT_PUBLIC_APP_ORIGIN`, or `http://localhost:3000` locally.
- **Redirect URLs:** `{origin}/reset-password` and `{origin}/auth/callback` for each environment.

Forgot-password mail uses `redirectTo` = `{origin}/reset-password`. Google sign-in uses `{origin}/auth/callback`.

Google itself is configured in Supabase → **Authentication** → **Providers** → **Google**. The Google Cloud authorized redirect URI is `{NEXT_PUBLIC_SUPABASE_URL}/auth/v1/callback`.

### Optional services

| Variable | Purpose |
| --- | --- |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Distributed rate limits. Unset = in-memory limiter (one process; fine locally). |
| `GEO_ACCESS_CODE` | Server-only passphrase that lets the team open the site from Canada. Required in production. |
| `GEO_FORCE_COUNTRY` | Set to `CA` to preview `/unavailable` locally. Leave unset in normal development. |
| `HELCIM_API_TOKEN`, `HELCIM_WEBHOOK_VERIFIER`, `HELCIM_CURRENCY` | Preferred checkout. Webhook URL is `/api/billing/webhook` (https, and the path must not contain the word Helcim). |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Used only when Helcim is not configured. |
| `BILLING_DEMO` | `1` forces the in-app demo checkout even if a processor key is set. |
| `BILLING_SIGNING_SECRET` | Optional signing secret for entitlements when billing tables are missing. |
| `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO` | Member email. Without a key, sends are recorded in `email_log` as skipped. `EMAIL_FROM` must use a domain verified in Resend. |
| `CRON_SECRET` | Bearer token Vercel sends to `GET /api/cron/reminders`. Schedule is in `vercel.json` (`0 15 * * *`). |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Server-only listen-along voice. Without a key, slides use the browser’s speech. |

## Database

Apply every file in `supabase/` whose name does **not** end in `.down.sql`, in filename order, in the [Supabase SQL editor](https://supabase.com/dashboard/project/_/sql) or via the Supabase CLI. `.down.sql` files undo a migration. They are not part of a new database.

Two files share the `016` prefix. Filename order runs `016_readiness_checks.sql` before `016_us_disclaimers.sql`. Run both.

What the sequence covers, in order:

| Files | What they add |
| --- | --- |
| `000`–`008` | Roles, progress, condition library, conversation framework, sleep seed, therapeutic-engine schema, body-composition seed, mood, diary |
| `009`–`019` | Assessments, learning modules, avatars, lesson completions, testimonials, FAQ questions, readiness, presentations |
| `020`–`024` | Access rules, pathway scoring, reflection library, billing, Helcim |
| `025`–`032` | Completion records, certificates, achievement badges |
| `033`–`035` | Admin tiers, private admin notes, payment rows |
| `036`–`047` | Legacy support tables, announcements, app settings, moderation, pricing, notifications, email log, content publishing, module podcast |

New schema changes get the next number, with a matching `.down.sql` when the change is reversible. Do not edit a migration that has already been applied to a shared database; add a new file.

## How the app is split

### Public site

`/`, `/about`, `/right-for-me`, `/faq`, `/testimonials`, `/pricing`, `/contact`, `/terms`, `/privacy`.

Wording on these pages comes from code defaults in `lib/siteContentSchema.ts`, overridden by the `site_content` row in `app_settings`. Owners edit text (not layout, icons, or images) at **Site content**. Save publishes. The preview pane shows unsaved wording only inside that admin’s framed preview.

### Member app

Signed-in members. Admins are sent to `/dashboard` instead.

| Area | Routes |
| --- | --- |
| Home | `/home` |
| Onboarding | `/onboarding`, `/starting-out` |
| Lessons | `/lessons`, `/modules/[slug]`, `/modules/[slug]/[position]`, themes, certificate |
| Check-ins | `/assessments`, `/assessments/[slug]` |
| Reflection | `/reflection` |
| Practices | `/practice`, `/pause`, `/breathe`, `/wind-down` and its exercises |
| Listen | `/listen` |
| Profile | `/profile`, certificates |
| Packages | `/packages`, `/packages/confirm` |
| Settings | `/settings` (account, appearance, notifications, billing, data, help) |
| Help | Floating button FAQ on member pages. Topics and links only; there is no open-text chat and no in-app inbox. |

Foundation stays open with an account. Other modules open when a package that includes them is unlocked. Offers live in `lib/billing/catalog.ts` (`included`, per-module, and the full `program` bundle). Checkout is Helcim, Stripe, or the demo processor.

`/diary` and `/journal` are retired. `proxy.ts` redirects those pages to `/home` and returns 404 for their APIs. Do not link to them.

### Admin

Requires `user_roles.role = 'admin'`.

| Tier | Who | What they can open |
| --- | --- | --- |
| `0` owner | Full admin | Everything below, plus Users, Admins, Activity, Broadcasts, Offers, Site content, Platform |
| `1` content | Content admin | Dashboard, Content, Insights, Your activity, Announcements, Moderation. Owner-only paths redirect to `/content`. |

| Area | Route |
| --- | --- |
| Dashboard | `/dashboard`, `/dashboard/needs-a-look` |
| Content | `/content` (modules, lessons, assessments, workbooks, reflection themes) |
| Users | `/users`, `/users/[userId]` (profile, billing, intake, logs, private note) |
| Admins | `/admins` |
| Activity | `/activity` (owner audit log), `/your-activity` |
| Insights | `/analytics` |
| Announcements | `/announcements` |
| Broadcasts | `/broadcasts` (notification bell, not an inbox thread) |
| Moderation | `/moderation` |
| Offers | `/offers` |
| Site content | `/site-content` |
| Platform | `/platform` (maintenance, signups, feature switches) |

Platform feature switches can turn off breathe, wind-down, reflection, and practice. Maintenance mode sends members to `/maintenance`.

### Auth

`/login`, `/signup`, `/reset-password`. Old `/auth/login` and `/auth/signup` redirect to these. Authenticated members leave login/signup for `/home` (or stay on reset-password). Authenticated admins go to `/dashboard`.

## Access control

1. `proxy.ts` checks the session cookie and `user_roles` before serving admin, member, and settings pages.
2. API routes check the user again (`requireUser`, `readAdmin`, `requireOwner` in `lib/adminAccess.ts` and `lib/adminAuth.ts`). The proxy does not authorize API calls.
3. Mutating admin requests must pass the CSRF origin check in `lib/csrf.ts`.
4. Postgres Row-Level Security applies to the anon key. The service-role client bypasses RLS and must stay on the server.
5. Login, signup, and sensitive admin actions are rate-limited in `lib/rateLimiter.ts`.
6. `lib/apiError.ts` returns a generic message to the client and logs the real error on the server.
7. Security headers are set in `next.config.ts`. `X-Frame-Options` is `SAMEORIGIN` so the site-content preview can frame the public pages. Other sites still cannot frame the app.

Requests whose country is Canada are sent to `/unavailable` until `GEO_ACCESS_CODE` is entered. That gate is off in local development unless `GEO_FORCE_COUNTRY=CA`.

## Repository map

```
app/
  (admin)/          Admin pages
  (auth)/           Login, signup, reset password
  (user)/           Member pages
  api/              Route handlers (auth, billing, modules, admin, cron)
  page.tsx          Public landing pages (about, pricing, faq, …)
components/         UI. See components/README.md
hooks/              Client hooks (session, settings, nav)
lib/                Server and shared logic (modules, billing, email, content, auth)
proxy.ts            Request gate: geo, host split, retired journal, roles
supabase/           Numbered SQL migrations and their .down.sql counterparts
public/             Static images
```

Content for lessons is stored in Supabase and edited in admin, not hardcoded into page components. Public marketing copy defaults live in `lib/siteContentSchema.ts` and `lib/program.ts`.

## Further reading

- [QHRT.md](QHRT.md) — what the product is for
- [components/README.md](components/README.md) — component folders and file names
- [Next.js docs](https://nextjs.org/docs)
- [Supabase docs](https://supabase.com/docs)
