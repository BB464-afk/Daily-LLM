# HB Pulse

> **Stay informed. Think ahead.**  
> Internal AI intelligence publication for Hidden Brains employees.

HB Pulse transforms daily research on AI, LLMs, agents, coding tools, automation, and enterprise technology into a calm, readable digital publication—helping technical and non-technical teams understand what changed, why it matters, see concrete examples, and prepare for client discussions.

---

## Brand Identity

Design tokens were verified directly against `https://www.hiddenbrains.com/`:

- **Deep Navy (`theme-color`):** `#042940`
- **Logo Navy:** `#283577`
- **Editorial Accent Crimson:** `#FC3441` (WCAG-AA text variant `#C21F2B` light / `#FF7B84` dark)
- **Intelligence Blue:** `#1287C4` / `#0086C3` (signature **Example** callout & links)
- **Typography:** `Inria Serif` (editorial headings) + `Roboto` (body & UI)
- **Logos:** Unmodified official SVGs in `public/brand/hb-logo-dark.svg` and `public/brand/hb-logo-white.svg`

Both polished light and dark themes follow the user's system preference by default and support manual override via the header toggle or account menu.

---

## Navigation & Core Screens

HB Pulse intentionally limits navigation to three primary views:

1. **Today (`/today`)** — *The Daily Brief*: desktop split-pane layout (sticky headline list + comfortable article reading pane) and mobile vertical feed with focused article view. Displays the current IST date, actual latest published edition date (never misrepresenting older editions as today's news), reporting window, executive summary, reading time, subtle scroll progress indicator, and keyboard navigation (`J` / `K`).
2. **All news (`/news`)** — Searchable historical repository across headlines, providers, products/models, summaries, detailed analysis, practical examples, business relevance, client applications, categories, and tags—with match snippets showing *why* an article matched, optional filters, relevance/newest sorting, and shareable `/news/[newsId]` permalinks. Press `/` anywhere to jump straight to search.
3. **Saved (`/saved`)** — Bookmarked announcements stored locally in the browser, namespaced by authenticated user identity.

---

## Local Setup

### Prerequisites

- Node.js 20+ (tested on Node 24)
- npm 10+

### Quick start (with Local Demo Mode)

```bash
npm install
cp .env.example .env.local
```

To preview HB Pulse locally with clearly labelled **fictional** sample editions before connecting Google OAuth or Google Sheets, set this in `.env.local`:

```env
HB_PULSE_DEMO_MODE=true
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=any-local-dev-secret-string-at-least-32-chars
```

Then start the development server:

```bash
npm run dev
```

Open `http://localhost:3000` and click **Enter Local Demo (Fictional Data)**.

> **Important:** Demo mode is **hard-disabled** whenever `NODE_ENV=production`. It can never bypass authentication or appear on a production deployment.

---

## Google Cloud & Google Sheets API Setup

HB Pulse reads from the existing spreadsheet as its single source of truth:

- **Spreadsheet:** `AI Espresso — Master News Repository`
- **Spreadsheet ID:** `1bvHURlozhr66t3SuyVrF99ZGSNcEu0lhrNSdaN8dJT8`
- **Tabs read:** `News`, `Editions`, `Sources` (mapped by header names, never hardcoded column positions)

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Enable the **Google Sheets API** under **APIs & Services → Library**.
3. Go to **IAM & Admin → Service Accounts** and create a service account (e.g., `hb-pulse-reader`).
4. Do **not** grant project-wide IAM roles.
5. Open the service account → **Keys → Add Key → Create new key (JSON)**.
6. Copy `client_email` to `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `private_key` to `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` (keep `\n` escaped inside double quotes).
7. **Grant Viewer-only access** on the existing Google Sheet:
   - Open `AI Espresso — Master News Repository` → **Share**.
   - Add the service account `client_email` with role **Viewer**.
   - Leave the spreadsheet **private** (do **not** publish to the web or share with "Anyone with the link").

---

## Sign-In & Admin Access

HB Pulse uses **email ID sign-in** (no Google OAuth required):

- **Readers:** Enter an email ID on `/sign-in`. When `ALLOW_ANY_EMAIL_SIGNIN=true`, any valid email ID can sign in as a `reader`. Set `ALLOW_ANY_EMAIL_SIGNIN=false` to restrict access strictly to `APPROVED_EMAILS`.
- **Admin:** The email specified in `ADMIN_EMAIL` **always** requires verifying the password against the salted `scrypt` hash stored in `ADMIN_PASSWORD_HASH`. Admin sessions receive an **Admin** badge in the account menu and access to the **Refresh sheet cache** button (`POST /api/admin/refresh`).

Generate a new salted hash anytime with:

```bash
node -e "const c=require('crypto');const s=c.randomBytes(16).toString('hex');const h=c.scryptSync(process.argv[1],s,64).toString('hex');console.log('scrypt:'+s+':'+h)" "YOUR_STRONG_PASSWORD"
```

> **Security note:** Email-only sign-in without email verification (OAuth, OTP, or magic link) does not verify email ownership. For sensitive internal deployments, consider restricting access via `APPROVED_EMAILS`, network/VPN controls, or SSO, and rotate any admin password before going live.

---

## Daily Publishing Workflow

No deployments, code changes, or admin portal are needed for daily editions:

1. Research and verify AI announcements.
2. Add rows to `News`, supporting links to `Sources`, and the edition row to `Editions` in the existing spreadsheet.
3. Mark eligible news rows as `Verification status = Verified` and `Publication status = Published`, and mark the edition as `Publication status = Published`.
4. HB Pulse automatically picks up the changes once the server cache refreshes (default **5 minutes**, configurable via `SHEETS_CACHE_TTL_SECONDS`).
5. Share the permanent HB Pulse URL in the morning Microsoft Teams message.

Draft, pending, disputed, archived, retracted, and orphan records are strictly excluded from readers.

---

## Environment Variables

See [`.env.example`](.env.example) for the complete placeholder-only template:

| Variable | Purpose |
| --- | --- |
| `NEXTAUTH_URL` | Permanent application URL |
| `NEXTAUTH_SECRET` | Random 32+ byte secret for HttpOnly session cookie signing |
| `GOOGLE_OAUTH_CLIENT_ID` | Google OAuth 2.0 Web Client ID |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Google OAuth 2.0 Web Client Secret |
| `APPROVED_EMAILS` | Comma-separated explicit allowlist of approved email addresses |
| `GOOGLE_SHEETS_SPREADSHEET_ID` | Existing spreadsheet ID (`1bvHURlozhr66t3SuyVrF99ZGSNcEu0lhrNSdaN8dJT8`) |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Read-only service account email |
| `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | Service account private key (server-only) |
| `SHEETS_CACHE_TTL_SECONDS` | Cache lifetime in seconds (default `300`) |
| `HB_PULSE_DEMO_MODE` | Local-dev-only demo flag (ignored in production) |

---

## Deployment (Vercel & Hosting Eligibility)

1. Push the repository to a private Git repository (ensure `.env.local` and any JSON key files are excluded via `.gitignore`).
2. Import the project into Vercel (or any Node.js/Next.js-compatible host such as Render, Railway, Azure App Service, or a company VM).
3. Configure all production environment variables (set `HB_PULSE_DEMO_MODE=false` or omit it).
4. Add the production OAuth redirect URI in Google Cloud Console.
5. Verify `/api/health` returns `authConfigured: true` and `sheetsConfigured: true`.

> **Hosting plan note:** Vercel's **Hobby** tier has **non-commercial usage restrictions**. Before deploying HB Pulse for internal Hidden Brains business use on Vercel, confirm plan eligibility with your IT/legal team (e.g., Vercel Pro or another approved company hosting provider). The application uses standard Next.js APIs and remains portable to any Node.js host.

---

## Security & Privacy Considerations

- Server-side authentication and explicit `APPROVED_EMAILS` checks run on every protected page and API endpoint.
- Google OAuth tokens are never stored in browser `localStorage` or session cookies.
- Service account credentials stay strictly server-side with `spreadsheets.readonly` scope.
- All protected pages and API endpoints send `Cache-Control: private, no-store` and `Vary: Cookie` to prevent shared CDN caching.
- External URLs from spreadsheet cells are sanitized to `http:` / `https:` only.
- The minimal service worker (`public/sw.js`) caches **only** public static brand assets (`/brand/*`, `/icons/*`). Private news pages and API responses are never cached for offline access.
- CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and production HSTS headers are configured in `next.config.ts`.

---

## Known Limitations

- **Device-specific preferences:** Saved News IDs, read status, and theme preferences live in browser `localStorage` (namespaced by user email) and do not synchronize across devices or browsers.
- **No offline article cache:** Intentional security decision to avoid exposing private internal briefings on shared devices.
- **In-memory cache per instance:** On serverless platforms, each warm instance caches spreadsheet reads for `SHEETS_CACHE_TTL_SECONDS` (default 5 minutes). Cold starts trigger one batched `values:batchGet` request.
- **Copy for client:** Reuses the stored `Client application` text from the spreadsheet directly—no AI API is called.

---

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
