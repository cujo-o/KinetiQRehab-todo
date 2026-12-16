# KinetiQRehab-todo

A fast, secure, multi-user to-do list web application built with Next.js, TypeScript, Tailwind CSS, Drizzle ORM, and SQLite / Turso (libSQL).

- **Live App:** https://kinetiqrehab-todo.vercel.app
- **Repository:** https://github.com/cujo-o/KinetiQRehab-todo

## What Was Built

### Core Features
- **Authentication & Sessions:** Email + password signup, login, logout, 30-day HTTP-only server-backed sessions persisting across page refreshes, protected routes (signed-out visitors are redirected to `/login`), and clear inline error messages for wrong credentials, duplicate emails, and empty fields.
- **Lists:** Create, inline rename, delete with confirmation modal, live open item counts per list, and strict server-side ownership isolation.
- **Items:** Add items, inline edit text and due dates, mark done / not done with clear visual distinction (strikethrough, muted styling, animated checkmark), delete items, and live open/done progress tracking.
- **Server Persistence & Isolation:** All data is persisted in SQLite/libSQL on the server and accessible from any browser or device. Every API route and SSR route enforces authentication and per-list authorization to prevent cross-user access (IDOR).

### Stretch Goals Implemented
- **Due Dates & Overdue Highlighting:** Quick date presets (Today, Tomorrow, Next week) + custom date picker; overdue open items are highlighted with red accents and counts.
- **Drag-and-Drop Reordering:** Mouse, touch, and keyboard (`Space` + Arrow keys) reordering persisted to the database via `@dnd-kit`.
- **Filtering & Clear Completed:** Segmented filter (`All`, `Open`, `Done`) with live counts and a one-click **Clear completed** action.
- **Password Reset by Email & OAuth:** Cryptographic single-use 30-minute reset tokens (sent via Resend or SMTP, with local dev link preview when unconfigured) plus full OAuth 2.0 support for **Google** and **GitHub** sign-in.
- **List Sharing:** Invite other registered users by email with `Can edit` or `Can view` permissions, change roles, revoke access, or leave a shared list.
- **Automated Tests & CI:** Vitest unit + DB integration/security tests running on every push via GitHub Actions (`.github/workflows/ci.yml`), plus Playwright E2E tests runnable locally via `pnpm test:e2e`.
- **Accessibility:** Full keyboard navigation, skip-to-content link, focus-trapped modals, ARIA labels, `aria-live` status announcements, `/` shortcut to add a task, and `prefers-reduced-motion` support.
- **Dark Mode:** Light and dark themes honoring system preference initially, persisted in `localStorage` with zero flash on load.

## Tech Stack & Hosting

- **Frontend & Backend:** Next.js (App Router), React, TypeScript, Tailwind CSS v4, Motion (`motion/react`), `@dnd-kit`, Lucide icons
- **Database:** Drizzle ORM + `@libsql/client` (local SQLite file in development; **Turso** `libsql://` in production)
- **Auth & Security:** Node `crypto.scrypt` password hashing with per-user salt, SHA-256 hashed opaque session tokens in `httpOnly` / `SameSite=Lax` cookies, Zod validation, rate limiting, and security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`)
- **Testing & CI:** Vitest, Playwright, GitHub Actions
- **Hosting:** Deployed on **Vercel** with **Turso (libSQL)** (also includes a `Dockerfile` for Render, Railway, or Fly.io)

## Demo Test Accounts

Both demo accounts are **seeded automatically on first launch** (locally and on Vercel + Turso—no manual seed step required). You can sign in immediately with either account:

| Role | Email | Password | Pre-populated Data |
| :--- | :--- | :--- | :--- |
| Primary test account | `demo@kinetiqrehab.app` | `DemoPass123!` | 3 owned lists (`Product Launch`, `Personal`, `Weekend Errands`) with open, done, due-today, and overdue items, plus 1 shared list (`Design Review`, view-only) |
| Collaborator account | `alex@kinetiqrehab.app` | `DemoPass123!` | Owns `Design Review` and has editor access to `Product Launch` |

*(You can also run `pnpm db:seed` manually, or set `DISABLE_AUTO_SEED=true` to disable automatic seeding.)*

## Running Locally

### Prerequisites
- Node.js 20+ (tested on Node 24)
- pnpm (`npm install -g pnpm` or `corepack enable`)

### Steps

```bash
# 1. Install dependencies
pnpm install

# 2. (Optional) Copy environment config — defaults work out of the box with local SQLite
cp .env.example .env.local

# 3. Start the development server (tables and demo accounts initialize automatically)
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with `demo@kinetiqrehab.app` / `DemoPass123!` or create a new account.

### Running Tests & Checks

```bash
pnpm typecheck   # TypeScript strict check
pnpm lint        # ESLint
pnpm test        # Vitest unit + DB integration & security tests
pnpm test:e2e    # Playwright end-to-end browser tests
pnpm build       # Production Next.js build
```

## Deploying to Production (HTTPS)

### Option A: Vercel + Turso (Recommended)
1. Push this repository to GitHub and import it into [Vercel](https://vercel.com).
2. Connect the **Turso** integration from the Vercel Marketplace (which automatically sets `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`), or add `DATABASE_URL` and `DATABASE_AUTH_TOKEN` manually. Both naming conventions are supported.
3. *(Optional)* Add environment variables for extra features:
   - `APP_URL=https://<your-domain>` *(optional on Vercel; falls back to the Vercel host automatically)*
   - `RESEND_API_KEY` + `EMAIL_FROM` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) for live password-reset emails
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` and/or `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` for OAuth sign-in
   - `DISABLE_AUTO_SEED=true` if you prefer starting with no demo accounts
4. Deploy. Database tables and demo accounts initialize automatically on first request.

### Option B: Render / Railway / Fly.io (Docker)
- Deploy directly using the included `Dockerfile`.
- Mount a persistent disk at `/app/data` (with `DATABASE_URL=file:/app/data/app.db`) or connect a Turso database.
- Configure `/api/health` as the HTTP health check endpoint.

## Known Issues & Notes
- **Password reset without an email provider:** When neither `RESEND_API_KEY` nor `SMTP_HOST` is configured, local development logs the reset link to the server console and shows a dev-only preview link. In production (`NODE_ENV=production`), reset links are never returned in API responses—configure Resend or SMTP for live email delivery.
- **OAuth buttons:** "Continue with Google" and "Continue with GitHub" buttons appear automatically when their respective client ID and secret environment variables are configured.
- **Rate limiting:** Uses an in-memory sliding window per server instance; for high-traffic multi-instance production deployments, back rate limiting with Redis or an edge store.
