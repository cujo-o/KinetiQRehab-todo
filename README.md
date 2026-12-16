# KinetiQRehab-todo

A fast, secure, multi-user to-do list web application built with Next.js, TypeScript, Tailwind CSS, Drizzle ORM, and SQLite / Turso (libSQL).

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
- **Database:** Drizzle ORM + `@libsql/client` (local SQLite file in development; Turso `libsql://` or persistent volume in production)
- **Auth & Security:** Node `crypto.scrypt` password hashing with per-user salt, SHA-256 hashed opaque session tokens in `httpOnly` / `SameSite=Lax` cookies, Zod validation, rate limiting, and security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`)
- **Testing & CI:** Vitest, Playwright, GitHub Actions
- **Hosting:** Ready for **Vercel + Turso** (recommended) or **Render / Railway / Fly.io** via the included `Dockerfile`

## Demo Test Accounts

Run `pnpm db:seed` (locally or against your production Turso database) to create two ready-to-use judge accounts with open, done, overdue, due-today, and shared lists:

| Role | Email | Password |
| :--- | :--- | :--- |
| Primary test account | `demo@kinetiqrehab.app` | `DemoPass123!` |
| Collaborator account | `alex@kinetiqrehab.app` | `DemoPass123!` |

## Running Locally

### Prerequisites
- Node.js 20+ (tested on Node 24)
- pnpm (`npm install -g pnpm` or `corepack enable`)

### Steps

```bash
# 1. Install dependencies
pnpm install

# 2. Create environment config (defaults work out of the box with local SQLite)
cp .env.example .env.local

# 3. Initialize database tables & seed judge demo accounts
pnpm db:migrate
pnpm db:seed

# 4. Start the development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Running Tests & Checks

```bash
pnpm typecheck   # TypeScript strict check
pnpm lint        # ESLint
pnpm test        # Vitest unit + API/security integration tests
pnpm test:e2e    # Playwright end-to-end browser tests
pnpm build       # Production Next.js build
```

## Deploying to Production (HTTPS)

### Option A: Vercel + Turso (Recommended)
1. Create a free database on [Turso](https://turso.tech) and generate a database URL (`libsql://...`) and auth token.
2. Push this repository to GitHub and import it into [Vercel](https://vercel.com).
3. Add environment variables in Vercel Project Settings (or connect the Turso Vercel Marketplace integration, which sets `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` automatically—both naming conventions are supported):
   - `TURSO_DATABASE_URL` (or `DATABASE_URL`) `= libsql://<your-db>.turso.io`
   - `TURSO_AUTH_TOKEN` (or `DATABASE_AUTH_TOKEN`) `= <your-turso-token>`
   - `APP_URL=https://<your-deployment-domain>` *(optional on Vercel; falls back to request/Vercel host)*
   - *(Optional for live email delivery)* `RESEND_API_KEY` + `EMAIL_FROM` (or `SMTP_*`)
   - *(Optional for OAuth)* `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` and/or `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`
4. Deploy. Tables initialize automatically on first request, and you can seed the judge demo accounts against Turso with:
   ```bash
   DATABASE_URL="libsql://..." DATABASE_AUTH_TOKEN="..." pnpm db:seed
   ```

### Option B: Render / Railway / Fly.io (Docker)
- Deploy directly using the included `Dockerfile`.
- Mount a persistent disk at `/app/data` (with `DATABASE_URL=file:/app/data/app.db`) or point `DATABASE_URL` to Turso.
- Configure `/api/health` as the HTTP health check endpoint.

## Known Notes
- **Password reset without an email provider:** In local development (when neither `RESEND_API_KEY` nor `SMTP_HOST` is set), the reset link is logged to the server console and shown in a dev-only preview box. In production (`NODE_ENV=production`), reset links are never returned in API responses—configure `RESEND_API_KEY` or `SMTP_HOST` for real email delivery.
- **OAuth buttons:** "Continue with Google" and "Continue with GitHub" buttons render automatically when their respective client ID and secret environment variables are configured.
- **Rate limiting:** Uses an in-memory sliding window per server instance; for multi-region high-traffic deployments, back it with Redis or edge rate limiting.
