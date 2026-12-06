# AscendFi Deployment

AscendFi deploys as one Render web service. Express serves the API, Socket.IO,
and the compiled React application from `client/dist` under the same origin.

## Render Service

- Environment: Node
- Root Directory: repository root
- Build Command: `npm run build`
- Start Command: `npm start`
- Health Check Path: `/api/health`

The build command installs backend dependencies, installs frontend dependencies
including Vite, and builds the React application. The start command runs the
Express server from `server/`.

## Production Environment Variables

Use placeholders only. Never commit a real `.env` file or production secrets.

### Required

| Variable | Example | Notes |
| --- | --- | --- |
| `NODE_ENV` | `production` | Enables production behavior and static frontend serving. |
| `MONGODB_URI` | `mongodb+srv://<username>:<password>@<cluster-host>/<database>?retryWrites=true&w=majority` | MongoDB Atlas connection string. |
| `JWT_SECRET` | `<at-least-32-random-characters>` | Must be at least 32 characters. |
| `FRONTEND_URL` | `https://<service-name>.onrender.com` | Exact public origin used for CORS, CSRF checks and OAuth/UI redirects. |
| `COOKIE_SECURE` | `true` | Required in production. |
| `COOKIE_SAME_SITE` | `lax` | Use `lax` for the same-origin deployment. |
| `TRUST_PROXY` | `1` | Render terminates TLS in front of the service. |

`PORT` is assigned dynamically by Render. Do not hardcode it.

### Optional

| Variable | Example | Notes |
| --- | --- | --- |
| `ALLOWED_ORIGINS` | `https://<custom-domain>` | Comma-separated additional trusted origins, such as a custom domain. |
| `GITHUB_CLIENT_ID` | `<github-oauth-client-id>` | Leave unset to disable GitHub OAuth. |
| `GITHUB_CLIENT_SECRET` | `<github-oauth-client-secret>` | Must be configured with the client ID. |
| `GITHUB_CALLBACK_URL` | `https://<service-name>.onrender.com/api/auth/github/callback` | Required when GitHub OAuth is enabled. |
| `EMAIL_PROVIDER` | `brevo` | `brevo` uses the Brevo HTTPS API. Unset or `smtp` uses Nodemailer SMTP. Budget emails are optional; in-app alerts work without either provider. |
| `BREVO_API_KEY` | `<restricted-transactional-api-key>` | Required when `EMAIL_PROVIDER=brevo`. Use a restricted transactional email key. |
| `BREVO_SENDER_EMAIL` | `<verified-sender@example.com>` | Required when `EMAIL_PROVIDER=brevo`; must match a verified Brevo sender. |
| `BREVO_SENDER_NAME` | `AscendFi` | Optional Brevo sender name; defaults to `AscendFi`. |
| `SMTP_HOST` | `smtp.<provider>.com` | SMTP alternative when not using Brevo. Leave blank to disable SMTP email. |
| `SMTP_PORT` | `587` | SMTP port. |
| `SMTP_SECURE` | `false` | Use `true` only when required by the provider. |
| `SMTP_USER` | `<smtp-username>` | Must be provided with the password. |
| `SMTP_PASS` | `<smtp-password>` | Must be provided with the username. |
| `SMTP_FROM` | `AscendFi <no-reply@example.com>` | Sender address for budget emails. Falls back to `SMTP_USER` when omitted. |

Brevo requests use a 10-second timeout. Missing provider configuration, timeouts
and provider errors skip email delivery; they do not disable in-app Socket.IO
alerts. Do not log or commit API keys, recipients or financial details.

## Atlas Checklist

- Add the Render service's allowed network access in MongoDB Atlas.
- Use a dedicated database user with only the permissions AscendFi needs.
- Do not point automated tests at Atlas. Backend tests use `ascendfi_test` locally.

## Local Development

Local development remains unchanged:

```bash
cd server
npm run dev
```

```bash
cd client
npm run dev
```

Vite serves the frontend on port `5173` and proxies `/api` and `/socket.io` to
the Express server on port `5000`.

## Verification

After deployment, verify:

- `/api/health` returns a JSON success response.
- `/` loads the compiled React application.
- A direct request to a client route such as `/dashboard` returns the React app.
- An unknown `/api/*` route returns the JSON API 404 response.
- Sign-in cookies are `Secure` and `SameSite=Lax`.
- Socket.IO budget notifications connect under the deployed origin.
- If email is configured, a test budget crossing at or above its limit produces a
  budget email from the verified sender. Production Brevo delivery has been
  manually verified for alerts from both existing and newly created budgets.
