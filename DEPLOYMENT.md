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
| `FRONTEND_URL` | `https://<service-name>.onrender.com` | Exact public origin used for CORS, CSRF, OAuth, and cookies. |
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
| `SMTP_HOST` | `smtp.<provider>.com` | Leave blank to disable budget emails. |
| `SMTP_PORT` | `587` | SMTP port. |
| `SMTP_SECURE` | `false` | Use `true` only when required by the provider. |
| `SMTP_USER` | `<smtp-username>` | Must be provided with the password. |
| `SMTP_PASS` | `<smtp-password>` | Must be provided with the username. |
| `SMTP_FROM` | `AscendFi <no-reply@example.com>` | Sender address for budget emails. |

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
