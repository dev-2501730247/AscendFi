# AscendFi

**Track. Manage. Ascend.**

AscendFi is a full-stack personal finance and expense management application for
tracking income and expenses, setting monthly category budgets, understanding
spending patterns and receiving budget alerts in real time. It uses INR (₹) as
its currency and stores monetary values as integer paise.

**Live demo:** [https://ascendfi.onrender.com](https://ascendfi.onrender.com)

## Overview

AscendFi combines a React single-page application with an Express/MongoDB API in
a single deployment. Users can record transactions, create category budgets,
review dashboards and analytics, export transactions as CSV and choose from four
themes. Administrators have a separate view for platform-level statistics and a
non-sensitive user directory.

The project was built as a university full-stack web development capstone. It
emphasises practical financial workflows, server-side validation, account
isolation, secure session handling and a calm, responsive fintech interface.

## Features

### Accounts and access

- Email/password registration and login with bcrypt password hashing.
- HTTP-only cookie sessions backed by 30-day JWTs.
- GitHub OAuth sign-in using a verified email, preferring the primary verified
  address.
- User and admin roles with protected API routes and client route guards.
- GitHub OAuth state validation and an explicit refusal to auto-link an existing
  password account with the same email.
- Sign-out and current-profile endpoints.

### Transactions

- Create, read, update and delete income and expense transactions.
- Category suggestions, optional descriptions and ISO dates.
- Filtering by type, exact category and inclusive date range.
- Sorting by date, amount, category, type or creation time.
- Pagination with configurable page sizes.
- CSV export using the active filters and sort order.
- CSV formula-injection protection and RFC-style quote escaping.

### Budgets and alerts

- One monthly budget per user, category, month and year.
- Budget progress showing spent, remaining, utilization percentage and whether
  the limit is exceeded.
- Notification thresholds at 80%, exactly 100% and above 100%.
- Deduplicated budget alerts with re-arming when spending or budget limits
  change.
- Real-time in-app alerts over Socket.IO, delivered only to the authenticated
  budget owner.
- Budget email notifications when the limit or over-budget threshold is crossed.
- Brevo transactional email delivery over HTTPS using native `fetch`, with SMTP
  via Nodemailer retained as an alternative.
- Production Brevo delivery has been manually verified for alerts from both
  existing budgets and newly created budgets.

### Dashboard, analytics and reporting

- Financial summary for this month, last month, this year or all time.
- Income, expense and net-balance summary cards.
- Monthly cash-flow chart and recent transactions.
- Monthly budget overview and quick transaction entry.
- Analytics date-range presets and custom ranges.
- Income/expense trends, category breakdown, category percentages and savings
  rate.
- Monthly budget-utilization API and recent-transactions API.
- Transaction CSV download from the transactions screen.

### Administration

- Admin-only platform statistics: users, transactions, budgets, aggregate
  income, aggregate expenses and net balance.
- Paginated, role-filterable user directory containing only safe account fields.
- No per-user financial records are exposed through the admin API.

### Interface and accessibility

- Responsive layout with a collapsible desktop sidebar and mobile navigation.
- Four persisted UI themes:
  - **Botanical Dark** (default)
  - **Warm Linen**
  - **Midnight**
  - **Ocean Mist**
- Loading skeletons, empty states, error states and toast notifications.
- Skip link, labelled form controls, keyboard-accessible dialogs, ARIA live
  regions and reduced-motion CSS support.
- INR formatting throughout the client; rupee inputs are converted to integer
  paise before API requests.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 6, React Router 7, Axios, Recharts, Lucide React, Socket.IO client |
| Styling | Hand-written CSS with theme tokens; no CSS framework |
| Backend | Node.js, Express 5, CommonJS modules |
| Database | MongoDB with Mongoose 9 |
| Authentication | JWT (`jsonwebtoken`), bcryptjs, Passport, `passport-github2` |
| Security | Helmet, CORS allowlist, Origin/Referer CSRF checks, `express-rate-limit`, HTTP-only cookies |
| Real time | Node.js `EventEmitter` and Socket.IO |
| Email | Brevo HTTPS API through native `fetch`; Nodemailer SMTP fallback |
| Testing | Jest 30, Supertest, Socket.IO client, isolated MongoDB test database |
| Deployment | Render web service and MongoDB Atlas |

Node.js **20.19 or newer** is required by the installed backend dependencies
(Mongoose 9 and Nodemailer 10).

## System Architecture

AscendFi is a modular monolith. Express serves the API, Socket.IO and, in
production, the compiled React application from the same origin.

```text
Browser
  │
  ├── HTTPS: React SPA + /api requests + HTTP-only JWT cookie
  │
  ▼
Express 5 application
  ├── Helmet, CORS allowlist, CSRF origin checks, rate limiting
  ├── Routes → Controllers → Services / Mongoose models
  ├── Passport GitHub OAuth
  ├── EventEmitter budget events
  │     ├── Socket.IO → per-user rooms (in-app alerts)
  │     └── Email notifier → Brevo HTTPS API or Nodemailer SMTP
  └── MongoDB Atlas or local MongoDB
```

- In development, Vite serves the client on port `5173` and proxies `/api` and
  `/socket.io` to Express on port `5000`.
- In production, `server/server.js` serves `client/dist`, handles SPA fallback
  routes and exposes API 404 responses under `/api`.
- Authentication uses a signed JWT in the `jwt` cookie. Socket.IO connections
  authenticate with the same cookie and join a private `user:<id>` room.
- Budget changes and transaction writes recalculate budget utilization and
  deduplicated thresholds. Alert events are emitted through an `EventEmitter`;
  Socket.IO forwards them to the owner, while the email listener sends a message
  only when the limit/over threshold is newly crossed.
- The `budgetalerts` collection stores only threshold-deduplication metadata for
  alerts, not alert messages or financial values.

Detailed endpoint and schema documentation:

- [API documentation](docs/API.md)
- [Database documentation](docs/DATABASE.md)
- [Deployment guide](DEPLOYMENT.md)

## Project Directory Structure

```text
AscendFi/
├── README.md
├── DEPLOYMENT.md
├── package.json                 # Render build/start scripts
├── docs/
│   ├── API.md
│   ├── DATABASE.md
│   └── screenshots/              # README gallery captures
├── design/                      # UI reference images, not app screenshots
│   ├── dashboard-reference.png
│   └── theme-reference.png
├── client/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── api/                 # Axios API modules
│       ├── components/          # Layout, charts, modals, guards, UI primitives
│       ├── context/             # Auth and toast providers
│       ├── hooks/               # Budget notifications, document title, motion
│       ├── pages/               # Dashboard, transactions, budgets, analytics, settings, admin, auth
│       ├── styles/              # Tokens, layout, components and page CSS
│       ├── theme/               # Four theme definitions and persistence
│       ├── utils/               # Formatting, categories and constants
│       ├── App.jsx
│       └── main.jsx
└── server/
    ├── .env.example
    ├── config/                  # Database, environment validation, Passport
    ├── controllers/
    ├── middleware/              # Auth, validation, CSRF, rate limiting
    ├── models/                  # User, Transaction, Budget, BudgetAlert
    ├── routes/
    ├── services/                # Budget metrics, alerts, events, email
    ├── tests/                   # Jest/Supertest/Socket.IO suites
    ├── utils/                   # Auth, CSV and finance helpers
    ├── server.js
    └── socket.js
```

## Local Installation and Setup

### Prerequisites

- Node.js 20.19 or newer
- npm
- A local MongoDB server or MongoDB Atlas connection string
- Optional: a GitHub OAuth app
- Optional: Brevo API credentials or an SMTP account for budget emails

### 1. Clone the repository

```bash
git clone https://github.com/dev-2501730247/AscendFi.git
cd AscendFi
```

### 2. Install dependencies

```bash
npm ci --prefix server
npm ci --prefix client
```

### 3. Configure the backend environment

```bash
cp server/.env.example server/.env
```

Set at minimum a strong `JWT_SECRET` of 32 or more characters. The example
`MONGODB_URI` points to a local database named `ascendfi`. Do not commit
`server/.env`.

### 4. Run the application

Terminal 1 — backend:

```bash
cd server
npm run dev
```

Terminal 2 — frontend:

```bash
cd client
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies API and
Socket.IO traffic to [http://localhost:5000](http://localhost:5000). The health
endpoint is `GET http://localhost:5000/api/health`.

### 5. Optional: create an admin account

Registration always creates a `user`. There is no public endpoint for changing
roles. For local evaluation, register normally and promote the account directly
in MongoDB:

```bash
mongosh "mongodb://localhost:27017/ascendfi" \
  --eval 'db.users.updateOne({ email: "admin@example.com" }, { $set: { role: "admin" } })'
```

Use a locally created test account and database only. Never run this against
production records without authorisation.

## Environment Variables

Use placeholders and secret-management facilities for real credentials. The
tracked template is [`server/.env.example`](server/.env.example).

### Core server

| Variable | Example | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test` or `production`. Production enables static client serving and stricter cookie checks. |
| `PORT` | `5000` | Express port. Render supplies this dynamically in production. |
| `MONGODB_URI` | `mongodb://localhost:27017/ascendfi` | MongoDB connection string. Required in production. |
| `JWT_SECRET` | `<at-least-32-random-characters>` | HS256 signing secret. Startup validation rejects short secrets. |
| `FRONTEND_URL` | `http://localhost:5173` | Frontend origin used for CORS, CSRF checks, OAuth redirects and redirects after login. Required in production. |
| `ALLOWED_ORIGINS` | `https://<custom-domain>` | Optional comma-separated additional trusted origins. |
| `COOKIE_SAME_SITE` | `lax` | `strict`, `lax` or `none`. `none` requires a secure cookie. |
| `COOKIE_SECURE` | `false` | Set `true` in production. Defaults to `true` when `NODE_ENV=production`. |
| `TRUST_PROXY` | `1` | Express trust-proxy setting. Accepts `true`, `false` or a hop count; defaults to `1` in production for Render. |

### GitHub OAuth

GitHub OAuth is optional. Configure the client ID and secret together, or leave
both blank to disable OAuth. The callback URL must exactly match the GitHub OAuth
application configuration.

| Variable | Example | Purpose |
| --- | --- | --- |
| `GITHUB_CLIENT_ID` | `<github-oauth-client-id>` | GitHub OAuth app client ID. |
| `GITHUB_CLIENT_SECRET` | `<github-oauth-client-secret>` | GitHub OAuth app client secret. |
| `GITHUB_CALLBACK_URL` | `http://localhost:5000/api/auth/github/callback` | OAuth callback. Required in production when OAuth is enabled. |

### Email

Budget email is optional. In-app Socket.IO alerts still work when email is not
configured. Set `EMAIL_PROVIDER=brevo` to use the Brevo HTTPS API; otherwise the
server uses SMTP.

| Variable | Example | Purpose |
| --- | --- | --- |
| `EMAIL_PROVIDER` | `brevo` | `brevo` selects the Brevo API. Unset or `smtp` selects Nodemailer SMTP. |
| `BREVO_API_KEY` | `<restricted-transactional-api-key>` | Required for Brevo. Use a restricted transactional email key. |
| `BREVO_SENDER_EMAIL` | `<verified-sender@example.com>` | Required for Brevo. Must match a verified sender in Brevo. |
| `BREVO_SENDER_NAME` | `AscendFi` | Optional Brevo sender display name; defaults to `AscendFi`. |
| `SMTP_HOST` | `smtp.<provider>.com` | SMTP host. Leave blank to disable SMTP email. |
| `SMTP_PORT` | `587` | SMTP port; defaults to `587`. |
| `SMTP_SECURE` | `false` | Set `true` only when required by the SMTP provider. |
| `SMTP_USER` | `<smtp-username>` | SMTP username; must be supplied together with the password. |
| `SMTP_PASS` | `<smtp-password>` | SMTP password. |
| `SMTP_FROM` | `AscendFi <no-reply@example.com>` | SMTP sender. Falls back to `SMTP_USER` when omitted. |

Brevo requests use a 10-second timeout. Missing configuration, timeouts and
provider failures disable or skip delivery without exposing credentials,
recipients, financial values or raw provider responses in logs.

### Production recommendations

Use `NODE_ENV=production`, `COOKIE_SECURE=true`, a valid `FRONTEND_URL` and
`TRUST_PROXY=1` on Render. Store secrets in Render environment variables, not in
the repository. See [DEPLOYMENT.md](DEPLOYMENT.md).

## Testing

The backend test suite uses an isolated local MongoDB database named
`ascendfi_test` at `127.0.0.1:27017`. Test helpers refuse to run destructive
operations unless `NODE_ENV=test` and the database name is exactly
`ascendfi_test`.

Ensure MongoDB is running locally, then:

```bash
cd server
npm test
```

Verified result:

```text
Test Suites: 13 passed, 13 total
Tests:       89 passed, 89 total
```

| Suite | Focus |
| --- | --- |
| `auth.test.js` | Registration, login, logout, profile consistency, password limits, CSRF, role checks |
| `oauthRoute.test.js` | OAuth start redirect and callback state rejection |
| `oauthState.test.js` | State cookie creation and timing-safe comparison |
| `githubOAuthStrategy.test.js` | Scope configuration, verified email retrieval, new/linked/unlinked account handling |
| `rateLimit.test.js` | Authentication rate-limit response |
| `transactions.test.js` | Transaction CRUD, validation, filters, sorting, pagination and user isolation |
| `budgets.test.js` | Budget CRUD, metrics, uniqueness and user isolation |
| `budgetNotifications.test.js` | 80/100/101 thresholds, deduplication, re-arming and edge cases |
| `analyticsAdmin.test.js` | Analytics queries, admin authorization, safe user fields and aggregates |
| `csvExport.test.js` | Filtered export, INR values, CSV escaping and formula-injection protection |
| `socketNotifications.test.js` | Socket authentication, allowed origins and private alert delivery |
| `email.test.js` | SMTP configuration, formatting and budget email listener behaviour |
| `brevoEmail.test.js` | Mocked Brevo success, missing configuration, provider errors and timeout |

Automated tests do **not** send real email or contact GitHub. Brevo and SMTP
delivery are mocked. Production Brevo delivery has been manually verified for
alerts generated by both existing and newly created budgets.

Frontend verification is currently a production build rather than an automated
test suite:

```bash
cd client
npm run build
```

## Deployment

The public deployment is:
[https://ascendfi.onrender.com](https://ascendfi.onrender.com)

AscendFi deploys as one Render web service backed by MongoDB Atlas:

- Root directory: repository root
- Build command: `npm run build`
- Start command: `npm start`
- Health check: `/api/health`
- Express serves the compiled React app from `client/dist`, the API and
  Socket.IO under the same public origin.

The root build installs backend and frontend dependencies and builds the React
client. The root start command runs the Express server from `server/`.

Production requires at minimum:

```env
NODE_ENV=production
MONGODB_URI=<mongodb-atlas-connection-string>
JWT_SECRET=<at-least-32-random-characters>
FRONTEND_URL=https://ascendfi.onrender.com
COOKIE_SECURE=true
TRUST_PROXY=1
```

Configure GitHub OAuth and Brevo/SMTP credentials if those features are enabled.
See [DEPLOYMENT.md](DEPLOYMENT.md) for the full Render and Atlas checklist.

## Security Features

- Passwords are hashed with bcryptjs (cost factor 10) and never returned by API
  responses. Validation errors omit submitted values.
- Passwords require at least 8 characters and at most 72 UTF-8 bytes.
- JWTs are signed with HS256, expire after 30 days and are stored in an
  HTTP-only, SameSite-configurable cookie. Production cookies are secure.
- Authorization roles are reloaded from MongoDB on each protected request; the
  role claim in the JWT is not trusted by itself.
- Authenticated finance queries include the current user's ID, so another user's
  records return `404` rather than leaking existence.
- GitHub OAuth uses a random 64-character state value stored in an HTTP-only
  cookie for 10 minutes and compared with `crypto.timingSafeEqual`.
- GitHub sign-in requires a verified email and never automatically links to an
  existing password account.
- CORS uses an explicit origin allowlist with credentials enabled.
- Unsafe HTTP methods require an `Origin` or `Referer` matching an allowed
  origin.
- Helmet sets security headers; authentication endpoints are limited to five
  attempts per 15-minute window per rate-limit key.
- Socket.IO connections require a valid JWT cookie and reject requests whose
  supplied origin is not allowed; events are emitted only to the authenticated
  user's private room.
- Startup environment validation checks JWT length, URL validity, cookie
  consistency and OAuth credential pairing.
- Morgan skips the GitHub callback path, and OAuth/email diagnostics avoid raw
  provider responses, tokens, API keys, recipients and financial values.
- Monetary values are stored and compared as integer paise to avoid floating
  point drift.
- CSV exports prefix formula-leading cell values and escape quotes to reduce
  spreadsheet injection risk.
- Secrets are read from environment variables; `.env` files are ignored by Git.

## Screenshots

Captures from the deployed application are stored under `docs/screenshots/`.
The images in `design/` are design references and are not part of this gallery.

> **Privacy review required before publication.** These captures use a live
> account walkthrough. `Settings.png` exposes the account holder's full name and
> email address, and `email-alerts.png` includes the recipient name plus a
> partially redacted sender address. The authenticated screens also display
> transaction, budget and analytics values. Replace this data with a demo account
> or redact it before publishing the screenshots.

### Dashboard

The financial overview combines a period selector, summary cards, cash-flow
chart, monthly budget progress and recent transactions.

<img src="docs/screenshots/Dashboard.png" alt="AscendFi dashboard with financial summary cards, cash-flow chart, budgets and recent transactions" width="100%" />

### Transactions

Transaction history with type, category and date filters, sortable columns,
row-count controls and CSV export.

<img src="docs/screenshots/Transactions.png" alt="AscendFi transaction history with filters and CSV export button" width="100%" />

### Budgets

Monthly category budgets showing the limit, spending, remaining balance,
utilization and over-budget status.

<img src="docs/screenshots/Budgets.png" alt="AscendFi monthly budgets with spending progress and over-budget indicators" width="100%" />

### Analytics

Date-range analysis with income, expenses, net balance, savings rate, cash-flow
trends and expense category distribution.

<img src="docs/screenshots/Analytics.png" alt="AscendFi analytics with date range, summary cards, trend chart and category breakdown" width="100%" />

### Real-time budget alert

An in-app Socket.IO notification appears when spending reaches a budget limit;
the transaction confirmation toast is shown at the same time.

<img src="docs/screenshots/budget-alert.png" alt="AscendFi real-time budget limit alert and transaction confirmation toasts" width="100%" />

### Email budget notification

The transactional budget email summarizes the category, month, budget limit,
amount spent and utilization percentage.

<img src="docs/screenshots/email-alerts.png" alt="AscendFi budget limit email with spending summary" width="100%" />

### Sign in

Email and password sign-in with a GitHub OAuth alternative.

<img src="docs/screenshots/login.png" alt="AscendFi sign-in page with email, password and GitHub OAuth options" width="100%" />

### Create account

Registration with password requirements and a GitHub OAuth alternative.

<img src="docs/screenshots/Register.png" alt="AscendFi account registration page with password guidance and GitHub OAuth option" width="100%" />

### Settings and themes

Profile details, member and session information, sign-out and the four
selectable themes: Botanical Dark, Warm Linen, Midnight and Ocean Mist.

<img src="docs/screenshots/Settings.png" alt="AscendFi settings page showing profile, four themes and sign-out" width="100%" />

### Responsive mobile dashboard

The dashboard adapts to a narrow viewport with stacked summary cards and a
scrollable cash-flow section.

<img src="docs/screenshots/mobile.png" alt="AscendFi dashboard at mobile width with stacked financial summary cards" width="100%" />

## Known Limitations

- The deployment targets one Render instance. Socket.IO uses the default
  in-memory adapter and rate limiting uses in-memory storage, so multi-instance
  scaling would require a shared adapter and store.
- JWTs are stateless and cannot be revoked server-side before expiry. Logout
  clears the cookie, but the token remains valid until it expires or the signing
  secret changes.
- There is no password reset, email verification, profile editing or account
  deletion flow.
- GitHub OAuth does not link to an existing password account. A user with that
  email must continue using password login; no authenticated linking UI exists.
- There is no public API or UI for managing roles. Admin accounts must be
  promoted directly in MongoDB.
- Budget email delivery has no retry queue or persisted delivery history, and
  the Brevo timeout is fixed at 10 seconds. Socket.IO alerts remain in-app only.
- Email notifications are sent on newly crossed limit/over thresholds, not at
  the 80% warning threshold, and users cannot configure email preferences.
- Budget categories are free-form strings and filters use exact category
  matching. There is no category management, rename cascade or recurring
  transaction support.
- CSV export returns all transactions matching the current filters without
  pagination; only CSV is supported, not PDF or Excel.
- The application supports INR only and does not include multi-currency
  conversion.
- There is no automated frontend test suite or generated OpenAPI specification.
  API and database documentation are maintained manually.
- Mongoose creates indexes automatically; there is no migration framework or
  seed-data script.

## Documentation

- [API reference](docs/API.md)
- [Database and schema reference](docs/DATABASE.md)
- [Deployment guide](DEPLOYMENT.md)

---

AscendFi — Track. Manage. Ascend.
