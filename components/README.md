# Components layout

UI for the App Router pages in `app/`. Route files stay thin and render a component from here.

## Folders

| Folder | Purpose |
| --- | --- |
| `admin/` | Admin shell, content editors, users, platform, site content |
| `auth/` | Login, signup, reset password, onboarding |
| `billing/` | Pricing, packages, checkout, receipts |
| `geo/` | Canada access gate |
| `home/` | Member home |
| `journal/` | Retired journal UI. Not linked; `/diary` and `/journal` redirect away |
| `layout/` | Page shells, public layout, footer, errors |
| `marketing/` | Landing sections and CTAs |
| `nav/` | Navbar, menus, notification bell |
| `readiness/` | Older readiness UI. `/readiness` redirects to signup |
| `reflection/` | Guided reflection |
| `session/` | Shared session chrome and recap |
| `settings/` | Settings form and account dialogs |
| `sleep/` | Sleep-specific pieces |
| `slides/` | Lesson slide canvas |
| `ui/` | Shared primitives (card, modal, logo, fields) |
| `user/` | Member screens (`*Page.tsx`) |

## Naming

1. **Files** are `PascalCase.tsx` and match the main export (`HomePage.tsx` exports `HomePage`).
2. **Route screens** live in `user/*Page.tsx` and are rendered by `app/(user)/…/page.tsx`.
3. **Imports** use the `@/` alias, for example `@/components/user/ProfilePage` and `@/components/ui/AppCard`.
