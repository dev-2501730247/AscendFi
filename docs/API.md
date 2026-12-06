# AscendFi API Reference

This document describes the API implemented in `server/routes`, `server/controllers`,
`server/middleware` and `server/services`.

- **Local base URL:** `http://localhost:5000/api`
- **Production base URL:** `https://ascendfi.onrender.com/api`
- **Content type:** `application/json` except CSV export and OAuth redirects
- **Authentication:** HTTP-only `jwt` cookie; there is no Bearer-token API
- **Currency:** INR (₹); monetary request and response values are integer paise

## Contents

- [Conventions](#conventions)
- [Authentication and request security](#authentication-and-request-security)
- [Endpoint summary](#endpoint-summary)
- [Health](#health)
- [Authentication](#authentication)
- [Transactions](#transactions)
- [Budgets](#budgets)
- [Analytics](#analytics)
- [Administration](#administration)
- [Validation and error responses](#validation-and-error-responses)

## Conventions

### Amounts

All transaction amounts and budget limits are **integer paise**. For example:

| Displayed value | Stored/API value |
| --- | --- |
| ₹1.00 | `100` |
| ₹1,250.50 | `125050` |
| ₹5,000.00 | `500000` |

Amounts must be positive safe integers. Decimal JSON numbers and numeric strings
are rejected by request validation. The browser converts rupee input to paise
before calling the API.

### Dates and months

- Request dates use ISO 8601. A date-only value such as `2026-03-15` is stored as
  `2026-03-15T00:00:00.000Z`.
- An `endDate` supplied as a date-only value includes the entire UTC day.
- Analytics and budget month/year calculations use UTC.
- Budgets use numeric `month` (`1`–`12`) and `year` (`2000`–`2100` in request
  validation).

### Identifiers

`id` path parameters and `userId` relationships are 24-character MongoDB
ObjectId strings. Invalid IDs return `400`; valid but missing or inaccessible IDs
return `404`.

### Response formats

Finance and admin success responses use:

```json
{
  "status": "success",
  "data": {}
}
```

Pagination adds:

```json
{
  "status": "success",
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "pages": 0
  }
}
```

Authentication responses (`register`, `login`, `me`) return the user object
directly rather than wrapping it in `status`/`data`.

### Pagination

- `page` defaults to `1` and must be a positive integer.
- `limit` defaults to `20`; validated transaction, budget and admin lists accept
  `1`–`100`.
- Results are page-based and return total matching records.
- The recent-transactions endpoint and CSV export do not use standard list
  pagination.

### User isolation

All transaction, budget, analytics and user-facing queries are scoped to the
authenticated user. Requesting another user's transaction or budget returns
`404`, not `403`, so record existence is not disclosed.

## Authentication and request security

### JWT cookie

Successful registration, login and GitHub OAuth completion set a cookie named
`jwt`:

- Signed with HS256.
- Expires after 30 days.
- `HttpOnly`.
- `SameSite` from `COOKIE_SAME_SITE` (default `lax`).
- `Secure` when configured or when `NODE_ENV=production`.
- `Path=/`.

Protected endpoints require this cookie. The server reloads the user's current
role from MongoDB on each protected request; a role claim inside an old token is
not trusted by itself.

### CSRF and CORS

- Unsafe methods (`POST`, `PUT`, `PATCH`, `DELETE`) require an `Origin` or
  `Referer` header matching `FRONTEND_URL` or an entry in `ALLOWED_ORIGINS`.
- A missing or untrusted source returns `403`.
- CORS credentials are enabled only for configured origins.
- The check applies even to endpoints that do not require authentication, such
  as login, registration and logout.

Example header for local requests:

```http
Origin: http://localhost:5173
```

### Rate limiting

`POST /api/auth/register` and `POST /api/auth/login` are limited to five attempts
per 15-minute window per rate-limit key. Exceeding the limit returns `429`.

### Roles

- `user`: access to the authenticated finance API.
- `admin`: all user access plus `/api/admin/*`.

There is no public endpoint for changing a user's role. Registration always
creates `user`.

### GitHub OAuth

The OAuth routes use Passport with the `user:email` scope. A verified GitHub email
is required. Existing GitHub-linked users are returned. A GitHub email matching an
unlinked password account is rejected; the API does not automatically link
accounts.

The OAuth state value is a random 64-character hex string stored in the
`oauth_state` HTTP-only cookie for 10 minutes and compared with
`crypto.timingSafeEqual`.

## Endpoint summary

| Method | Path | Authentication | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API health check |
| `POST` | `/api/auth/register` | Public, rate-limited | Register with email/password |
| `POST` | `/api/auth/login` | Public, rate-limited | Login with email/password |
| `POST` | `/api/auth/logout` | Public cookie clear | Clear the authentication cookie |
| `GET` | `/api/auth/me` | User | Current profile |
| `GET` | `/api/auth/github` | Public, OAuth configured | Start GitHub OAuth |
| `GET` | `/api/auth/github/callback` | Public, OAuth state | Finish GitHub OAuth |
| `POST` | `/api/transactions` | User | Create a transaction |
| `GET` | `/api/transactions` | User | List/filter transactions |
| `GET` | `/api/transactions/export` | User | Export filtered transactions as CSV |
| `GET` | `/api/transactions/:id` | User | Get one owned transaction |
| `PUT` | `/api/transactions/:id` | User | Update an owned transaction |
| `PATCH` | `/api/transactions/:id` | User | Update an owned transaction |
| `DELETE` | `/api/transactions/:id` | User | Delete an owned transaction |
| `POST` | `/api/budgets` | User | Create a monthly category budget |
| `GET` | `/api/budgets` | User | List/filter budgets |
| `GET` | `/api/budgets/:id` | User | Get one owned budget with metrics |
| `PUT` | `/api/budgets/:id` | User | Update an owned budget |
| `PATCH` | `/api/budgets/:id` | User | Update an owned budget |
| `DELETE` | `/api/budgets/:id` | User | Delete an owned budget |
| `GET` | `/api/analytics/summary` | User | Income/expense summary |
| `GET` | `/api/analytics/trends` | User | Monthly income/expense trends |
| `GET` | `/api/analytics/categories` | User | Expense category breakdown |
| `GET` | `/api/analytics/budgets` | User | Monthly budget utilization |
| `GET` | `/api/analytics/recent` | User | Recent transactions |
| `GET` | `/api/admin/users` | Admin | Paginated safe user directory |
| `GET` | `/api/admin/stats` | Admin | Aggregate platform statistics |

The JSON examples below are illustrative. IDs, timestamps and tokens are
placeholders.

## Health

### `GET /api/health`

No authentication.

**Response `200`**

```json
{
  "status": "success",
  "message": "AscendFi API is up and running",
  "timestamp": "2026-12-06T09:30:00.000Z",
  "environment": "production"
}
```

## Authentication

### `POST /api/auth/register`

Public. Rate-limited. Cookies are not required, but the request must pass the
origin check.

**Request**

```http
POST /api/auth/register
Origin: http://localhost:5173
Content-Type: application/json
```

```json
{
  "name": "Ada Example",
  "email": "ada@example.com",
  "password": "correct-horse-42"
}
```

Validation:

- `name`: non-empty string, maximum 100 characters.
- `email`: valid email, trimmed and lowercased.
- `password`: at least 8 Unicode characters and no more than 72 UTF-8 bytes.
- A supplied `role` is ignored; new users are always `user`.

**Response `201`**

```http
Set-Cookie: jwt=<http-only-jwt>; Path=/; HttpOnly; SameSite=Lax
```

```json
{
  "id": "64f0c2a1b3d4e5f60718293a",
  "name": "Ada Example",
  "email": "ada@example.com",
  "role": "user",
  "createdAt": "2026-12-06T09:30:00.000Z"
}
```

**Errors**

- `400` duplicate email: `{"status":"error","message":"User already exists"}`
- `400` validation failure (see [errors](#validation-and-error-responses)).
- `403` missing or untrusted origin.
- `429` rate limit exceeded.

### `POST /api/auth/login`

Public. Rate-limited.

**Request**

```http
POST /api/auth/login
Origin: http://localhost:5173
Content-Type: application/json
```

```json
{
  "email": "ada@example.com",
  "password": "correct-horse-42"
}
```

**Response `200`**

Sets the `jwt` cookie and returns the same user shape as registration:

```json
{
  "id": "64f0c2a1b3d4e5f60718293a",
  "name": "Ada Example",
  "email": "ada@example.com",
  "role": "user",
  "createdAt": "2026-12-06T09:30:00.000Z"
}
```

**Errors**

- `401` invalid credentials, including OAuth-only accounts that have no password.
- `400` validation failure.
- `403` missing or untrusted origin.
- `429` rate limit exceeded.

### `POST /api/auth/logout`

Clears the authentication cookie. No valid JWT is required, but the origin check
still applies.

**Request**

```http
POST /api/auth/logout
Origin: http://localhost:5173
```

**Response `200`**

```json
{
  "status": "success",
  "message": "Logged out"
}
```

The response clears the `jwt` cookie.

### `GET /api/auth/me`

Requires the `jwt` cookie.

**Response `200`**

```json
{
  "id": "64f0c2a1b3d4e5f60718293a",
  "name": "Ada Example",
  "email": "ada@example.com",
  "role": "user",
  "createdAt": "2026-12-06T09:30:00.000Z"
}
```

**Errors**

- `401` missing, invalid or expired token.
- `401` user no longer exists.

### `GET /api/auth/github`

Starts GitHub OAuth. Requires `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` on the
server.

**Response**

- `302` redirect to GitHub with the `user:email` scope.
- Sets an HTTP-only `oauth_state` cookie with a 10-minute lifetime.
- `503` `{"status":"error","message":"GitHub OAuth is not configured"}` when
  credentials are absent.

### `GET /api/auth/github/callback`

Handles the GitHub callback.

**Success**

- Validates `state` against the `oauth_state` cookie.
- Requires a verified GitHub email.
- Creates a new OAuth-only user or returns an existing GitHub-linked user.
- Sets the `jwt` cookie.
- Redirects `302` to `<FRONTEND_URL>/dashboard`.

**Failure behavior**

| Condition | Result |
| --- | --- |
| Missing, mismatched or malformed state | `403` JSON `{"status":"error","message":"Invalid or missing OAuth state"}` and clears the state cookie |
| GitHub/profile failure or unlinked existing email | `302` to `<FRONTEND_URL>/login?error=oauth_failed` |
| OAuth not configured | `503` |
| Existing email already belongs to an unlinked password account | OAuth failure redirect; no automatic linking |

## Transactions

All transaction endpoints require authentication and enforce ownership.

### `POST /api/transactions`

**Request**

```http
POST /api/transactions
Origin: http://localhost:5173
Cookie: jwt=<http-only-jwt>
Content-Type: application/json
```

```json
{
  "type": "expense",
  "amount": 125000,
  "category": "Food & groceries",
  "description": "Weekly shop",
  "date": "2026-03-15"
}
```

Fields:

| Field | Required | Rules |
| --- | --- | --- |
| `type` | Yes | `income` or `expense` |
| `amount` | Yes | Positive safe integer in paise |
| `category` | Yes | Non-empty string, maximum 50 characters |
| `description` | No | String, maximum 500 characters; defaults to empty |
| `date` | No | ISO 8601; defaults to the server's current time |
| `userId` | Ignored | The authenticated user's ID is always used |

**Response `201`**

```json
{
  "status": "success",
  "data": {
    "_id": "65a1b2c3d4e5f60718293a41",
    "userId": "64f0c2a1b3d4e5f60718293a",
    "type": "expense",
    "amount": 125000,
    "category": "Food & groceries",
    "description": "Weekly shop",
    "date": "2026-03-15T00:00:00.000Z",
    "createdAt": "2026-12-06T09:35:00.000Z",
    "updatedAt": "2026-12-06T09:35:00.000Z"
  }
}
```

Creating a transaction triggers a safety-wrapped budget evaluation. This may emit
Socket.IO budget alerts and, at a newly crossed limit/over threshold, send an email
if email is configured.

**Errors**

- `400` invalid input.
- `401` not authenticated.
- `403` untrusted origin.

### `GET /api/transactions`

Returns the current user's transactions.

**Query parameters**

| Parameter | Rules |
| --- | --- |
| `type` | `income` or `expense` |
| `category` | Exact category string, 1–50 characters |
| `startDate` | ISO 8601 date |
| `endDate` | ISO 8601 date; date-only values include the full UTC day |
| `sortBy` | `date`, `amount`, `createdAt`, `category` or `type`; default `date` |
| `sortOrder` | `asc` or `desc`; default `desc` |
| `page` | Positive integer; default `1` |
| `limit` | `1`–`100`; default `20` |

**Request**

```http
GET /api/transactions?type=expense&category=Food%20%26%20groceries&startDate=2026-03-01&endDate=2026-03-31&sortBy=amount&sortOrder=asc&page=1&limit=10
Cookie: jwt=<http-only-jwt>
```

**Response `200`**

```json
{
  "status": "success",
  "data": [
    {
      "_id": "65a1b2c3d4e5f60718293a41",
      "userId": "64f0c2a1b3d4e5f60718293a",
      "type": "expense",
      "amount": 125000,
      "category": "Food & groceries",
      "description": "Weekly shop",
      "date": "2026-03-15T00:00:00.000Z",
      "createdAt": "2026-12-06T09:35:00.000Z",
      "updatedAt": "2026-12-06T09:35:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "pages": 1
  }
}
```

**Errors**

- `400` invalid date range, sort field, type or pagination.
- `401` not authenticated.

### `GET /api/transactions/export`

Exports **all** matching transactions, not only the current page. Accepts the
same filters and sorting as the transaction list. Authentication is required.

**Request**

```http
GET /api/transactions/export?type=expense&startDate=2026-03-01&endDate=2026-03-31&sortBy=date&sortOrder=desc
Cookie: jwt=<http-only-jwt>
```

**Response `200`**

```http
Content-Type: text/csv; charset=utf-8
Content-Disposition: attachment; filename="ascendfi-transactions-2026-12-06.csv"
```

```csv
"Date","Description","Category","Type","Amount (INR)"
"2026-03-15","Weekly shop","Food & groceries","expense","1250.00"
```

CSV details:

- CRLF row separators.
- All fields are quoted; embedded quotes are doubled.
- Dates are exported as `YYYY-MM-DD`.
- Amounts are converted from paise to two-decimal INR values.
- Values whose first non-whitespace character is `=`, `+`, `-` or `@` are
  prefixed with an apostrophe. Whitespace includes spaces, tabs and line breaks.
- Only the authenticated user's records are exported.

**Errors**

- `400` invalid filters.
- `401` not authenticated.

### `GET /api/transactions/:id`

Returns one transaction owned by the current user.

**Response `200`**

```json
{
  "status": "success",
  "data": {
    "_id": "65a1b2c3d4e5f60718293a41",
    "userId": "64f0c2a1b3d4e5f60718293a",
    "type": "expense",
    "amount": 125000,
    "category": "Food & groceries",
    "description": "Weekly shop",
    "date": "2026-03-15T00:00:00.000Z",
    "createdAt": "2026-12-06T09:35:00.000Z",
    "updatedAt": "2026-12-06T09:35:00.000Z"
  }
}
```

**Errors**

- `400` malformed ID.
- `404` not found or not owned by the current user.
- `401` not authenticated.

### `PUT /api/transactions/:id` and `PATCH /api/transactions/:id`

Both methods use the same partial-update validation and semantics.

**Request**

```http
PATCH /api/transactions/65a1b2c3d4e5f60718293a41
Origin: http://localhost:5173
Cookie: jwt=<http-only-jwt>
Content-Type: application/json
```

```json
{
  "amount": 130000,
  "description": "Weekly shop, corrected"
}
```

- Accepts any subset of `type`, `amount`, `category`, `description` and `date`.
- An empty update returns `400`.
- `userId` is ignored.
- Both the previous and updated transaction states are used to recalculate budget
  alerts, so editing can re-arm or trigger threshold notifications.

**Response `200`**

```json
{
  "status": "success",
  "data": {
    "_id": "65a1b2c3d4e5f60718293a41",
    "userId": "64f0c2a1b3d4e5f60718293a",
    "type": "expense",
    "amount": 130000,
    "category": "Food & groceries",
    "description": "Weekly shop, corrected",
    "date": "2026-03-15T00:00:00.000Z",
    "createdAt": "2026-12-06T09:35:00.000Z",
    "updatedAt": "2026-12-06T10:05:00.000Z"
  }
}
```

**Errors**

- `400` invalid input, invalid date, empty update or malformed ID.
- `404` not found or not owned.
- `401` not authenticated.

### `DELETE /api/transactions/:id`

**Response `200`**

```json
{
  "status": "success",
  "message": "Transaction deleted"
}
```

Deleting a transaction triggers budget recalculation.

**Errors**

- `400` malformed ID.
- `404` not found or not owned.
- `401` not authenticated.

## Budgets

All budget endpoints require authentication and enforce ownership. A user may
have at most one budget for a given category, month and year.

### `POST /api/budgets`

**Request**

```http
POST /api/budgets
Origin: http://localhost:5173
Cookie: jwt=<http-only-jwt>
Content-Type: application/json
```

```json
{
  "category": "Food & groceries",
  "limit": 100000,
  "month": 3,
  "year": 2026
}
```

Fields:

| Field | Required | Rules |
| --- | --- | --- |
| `category` | Yes | Non-empty string, maximum 50 characters |
| `limit` | Yes | Positive safe integer in paise |
| `month` | Yes | Integer `1`–`12` |
| `year` | Yes | Integer `2000`–`2100` |
| `userId` | Ignored | The authenticated user's ID is used |

**Response `201`**

```json
{
  "status": "success",
  "data": {
    "_id": "65b2c3d4e5f60718293a4152",
    "userId": "64f0c2a1b3d4e5f60718293a",
    "category": "Food & groceries",
    "limit": 100000,
    "month": 3,
    "year": 2026,
    "createdAt": "2026-12-06T09:40:00.000Z",
    "updatedAt": "2026-12-06T09:40:00.000Z",
    "actualSpending": 0,
    "remaining": 100000,
    "percentageUtilization": 0,
    "isExceeded": false
  }
}
```

Creating a budget evaluates existing spending for the same user, category, month
and year. This can immediately generate budget alerts or a budget-limit email if
spending is already at or above the limit.

**Errors**

- `400` validation failure.
- `409` duplicate budget for the same category, month and year.
- `401` not authenticated.
- `403` untrusted origin.

### `GET /api/budgets`

**Query parameters**

| Parameter | Rules |
| --- | --- |
| `category` | Exact category string, 1–50 characters |
| `month` | `1`–`12`; requires `year` |
| `year` | `2000`–`2100` |
| `page` | Positive integer; default `1` |
| `limit` | `1`–`100`; default `20` |

**Request**

```http
GET /api/budgets?month=3&year=2026&page=1&limit=20
Cookie: jwt=<http-only-jwt>
```

**Response `200`**

Each returned budget includes computed spending metrics:

```json
{
  "status": "success",
  "data": [
    {
      "_id": "65b2c3d4e5f60718293a4152",
      "userId": "64f0c2a1b3d4e5f60718293a",
      "category": "Food & groceries",
      "limit": 100000,
      "month": 3,
      "year": 2026,
      "createdAt": "2026-12-06T09:40:00.000Z",
      "updatedAt": "2026-12-06T09:40:00.000Z",
      "actualSpending": 85000,
      "remaining": 15000,
      "percentageUtilization": 85,
      "isExceeded": false
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "pages": 1
  }
}
```

`actualSpending` sums only `expense` transactions for the exact category and
month/year. `remaining` can be negative. `percentageUtilization` is rounded to two
decimal places.

**Errors**

- `400` invalid filter or `month` without `year`.
- `401` not authenticated.

### `GET /api/budgets/:id`

Returns one owned budget with the same computed metrics as the list response.

**Errors**

- `400` malformed ID.
- `404` not found or not owned.
- `401` not authenticated.

### `PUT /api/budgets/:id` and `PATCH /api/budgets/:id`

Both methods use the same partial-update validation and semantics.

**Request**

```http
PATCH /api/budgets/65b2c3d4e5f60718293a4152
Origin: http://localhost:5173
Cookie: jwt=<http-only-jwt>
Content-Type: application/json
```

```json
{
  "limit": 120000
}
```

- Accepts any subset of `category`, `limit`, `month` and `year`.
- An empty update returns `400`.
- Changing category, month or year clears existing alert records for the budget
  before recalculation. Limit-only changes recalculate the applicable thresholds.
- Uniqueness is enforced after applying the proposed changes.

**Response `200`**

Returns the updated budget with recalculated metrics, in the same shape as the
single-budget response.

**Errors**

- `400` invalid input, empty update or malformed ID.
- `404` not found or not owned.
- `409` the updated category/month/year combination already exists.
- `401` not authenticated.

### `DELETE /api/budgets/:id`

**Response `200`**

```json
{
  "status": "success",
  "message": "Budget deleted"
}
```

Associated alert-deduplication records are removed. The budget document itself is
deleted; transactions are not deleted.

**Errors**

- `400` malformed ID.
- `404` not found or not owned.
- `401` not authenticated.

## Analytics

All analytics endpoints require authentication and operate only on the current
user's transactions and budgets. Monetary values are integer paise.

### Date filtering semantics

Shared query parameters:

| Parameter | Rules |
| --- | --- |
| `startDate` | ISO 8601 date; lower bound inclusive |
| `endDate` | ISO 8601 date; upper bound inclusive, with date-only values covering the full UTC day |
| `month` | `1`–`12` |
| `year` | `2000`–`2100` |

- If `startDate` and/or `endDate` are supplied, they define the range and take
  precedence over month/year.
- `month` without `year` uses the current UTC year.
- `month` plus `year` selects that whole UTC month.
- `year` alone selects that whole UTC year.
- On `/summary`, `/trends` and `/categories`, no date parameters means:
  - `/summary`: all recorded transactions.
  - `/categories`: all recorded expense transactions.
  - `/trends`: the current UTC year.

### `GET /api/analytics/summary`

**Request**

```http
GET /api/analytics/summary?month=3&year=2026
Cookie: jwt=<http-only-jwt>
```

**Response `200`**

```json
{
  "status": "success",
  "data": {
    "totalIncome": 500000,
    "totalExpenses": 150000,
    "netBalance": 350000,
    "transactionCount": 3,
    "startDate": "2026-03-01T00:00:00.000Z",
    "endDate": "2026-03-31T23:59:59.999Z"
  }
}
```

When no date range is applied, `startDate` and `endDate` are `null`.

**Errors**

- `400` invalid date or range.
- `401` not authenticated.

### `GET /api/analytics/trends`

**Request**

```http
GET /api/analytics/trends?year=2026
Cookie: jwt=<http-only-jwt>
```

**Response `200`**

```json
{
  "status": "success",
  "data": {
    "trends": [
      {
        "year": 2026,
        "month": 1,
        "income": 500000,
        "expenses": 150000,
        "netBalance": 350000
      },
      {
        "year": 2026,
        "month": 2,
        "income": 600000,
        "expenses": 240000,
        "netBalance": 360000
      }
    ],
    "startDate": "2026-01-01T00:00:00.000Z",
    "endDate": "2026-12-31T23:59:59.999Z"
  }
}
```

Trends are ordered chronologically by year and month. Months with no transactions
are omitted.

**Errors**

- `400` invalid date or range.
- `401` not authenticated.

### `GET /api/analytics/categories`

Returns expense totals grouped by category.

**Request**

```http
GET /api/analytics/categories?startDate=2026-01-01&endDate=2026-12-31
Cookie: jwt=<http-only-jwt>
```

**Response `200`**

```json
{
  "status": "success",
  "data": {
    "totalExpenses": 490000,
    "categories": [
      {
        "category": "Food",
        "total": 330000,
        "transactionCount": 3,
        "percentage": 67.35
      },
      {
        "category": "Housing",
        "total": 70000,
        "transactionCount": 1,
        "percentage": 14.29
      }
    ],
    "startDate": "2026-01-01T00:00:00.000Z",
    "endDate": "2026-12-31T23:59:59.999Z"
  }
}
```

Categories are sorted by total descending, then category name ascending.
Percentages are rounded to two decimal places.

**Errors**

- `400` invalid date or range.
- `401` not authenticated.

### `GET /api/analytics/budgets`

Returns all budgets for the requested month with utilization metrics and totals.
A missing `month` defaults to the current UTC month and a missing `year` defaults
to the current UTC year.

**Request**

```http
GET /api/analytics/budgets?month=3&year=2026
Cookie: jwt=<http-only-jwt>
```

**Response `200`**

```json
{
  "status": "success",
  "data": {
    "month": 3,
    "year": 2026,
    "startDate": "2026-03-01T00:00:00.000Z",
    "endDate": "2026-03-31T23:59:59.999Z",
    "budgets": [
      {
        "category": "Food",
        "limit": 100000,
        "actualSpending": 85000,
        "remaining": 15000,
        "percentageUtilization": 85,
        "isExceeded": false
      }
    ],
    "totals": {
      "totalBudget": 100000,
      "totalSpent": 85000,
      "totalRemaining": 15000,
      "overallPercentage": 85
    }
  }
}
```

**Errors**

- `400` invalid month/year.
- `401` not authenticated.

### `GET /api/analytics/recent`

Returns the most recent transactions for the current user, ordered by date
descending and then creation time descending.

**Query parameters**

| Parameter | Rules |
| --- | --- |
| `limit` | `1`–`20`; default `5` |

**Request**

```http
GET /api/analytics/recent?limit=5
Cookie: jwt=<http-only-jwt>
```

**Response `200`**

```json
{
  "status": "success",
  "data": [
    {
      "_id": "65a1b2c3d4e5f60718293a41",
      "userId": "64f0c2a1b3d4e5f60718293a",
      "type": "expense",
      "amount": 125000,
      "category": "Food & groceries",
      "description": "Weekly shop",
      "date": "2026-03-15T00:00:00.000Z",
      "createdAt": "2026-12-06T09:35:00.000Z",
      "updatedAt": "2026-12-06T09:35:00.000Z"
    }
  ]
}
```

**Errors**

- `400` limit outside `1`–`20`.
- `401` not authenticated.

## Administration

All `/api/admin/*` endpoints require authentication and the current database role
`admin`. Regular users receive `403`; unauthenticated requests receive `401`.

### `GET /api/admin/users`

Returns a paginated user directory with non-sensitive fields only.

**Query parameters**

| Parameter | Rules |
| --- | --- |
| `role` | `user` or `admin` |
| `page` | Positive integer; default `1` |
| `limit` | `1`–`100`; default `20` |

**Request**

```http
GET /api/admin/users?role=user&page=1&limit=10
Cookie: jwt=<http-only-jwt>
```

**Response `200`**

```json
{
  "status": "success",
  "data": [
    {
      "id": "64f0c2a1b3d4e5f60718293a",
      "name": "Ada Example",
      "email": "ada@example.com",
      "role": "user",
      "createdAt": "2026-12-06T09:30:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "pages": 1
  }
}
```

Password hashes, GitHub IDs and financial records are not returned.

**Errors**

- `400` invalid role or pagination.
- `401` not authenticated.
- `403` not an admin.

### `GET /api/admin/stats`

Returns aggregate platform statistics across all users. The response does not
contain per-user financial records.

**Request**

```http
GET /api/admin/stats
Cookie: jwt=<http-only-jwt>
```

**Response `200`**

```json
{
  "status": "success",
  "data": {
    "totalUsers": 24,
    "totalTransactions": 312,
    "totalBudgets": 41,
    "totalIncome": 8500000,
    "totalExpenses": 5200000,
    "netBalance": 3300000,
    "generatedAt": "2026-12-06T09:45:00.000Z"
  }
}
```

**Errors**

- `401` not authenticated.
- `403` not an admin.

## Validation and error responses

### Validation errors

Request validation returns `400` with a compact list of field paths and messages.
Submitted values are not echoed.

```json
{
  "status": "error",
  "errors": [
    {
      "path": "amount",
      "msg": "Amount must be a positive integer in paise"
    },
    {
      "path": "date",
      "msg": "Invalid transaction date"
    }
  ]
}
```

### Handler errors

Business-rule and authorization errors use:

```json
{
  "status": "error",
  "message": "Readable error message"
}
```

Examples:

| Status | Example message | Cause |
| --- | --- | --- |
| `400` | `Year is required when filtering by month` | Invalid query or body |
| `401` | `Not authorized, no token` / `Not authorized, token failed` | Missing, invalid or expired JWT |
| `401` | `Invalid credentials` | Failed password login or password login for OAuth-only account |
| `403` | `Request origin is not allowed` | Missing or untrusted Origin/Referer on unsafe method |
| `403` | `User role not authorized` | Authenticated non-admin calling admin API |
| `403` | `Invalid or missing OAuth state` | OAuth callback state failure |
| `404` | `Transaction not found` / `Budget not found` | Missing record or record owned by another user |
| `404` | `API route not found` | Unknown `/api/*` route |
| `409` | `A budget already exists for this category, month and year` | Duplicate budget scope |
| `429` | `Too many authentication attempts, please try again after 15 minutes` | Auth rate limit |
| `503` | `GitHub OAuth is not configured` | OAuth route without credentials |

### Server errors

Unexpected errors return `500` with `{"status":"error","message":"Internal Server
Error"}` in production. In non-production environments, the global handler may
return the error message. Clients should treat all `5xx` responses as retryable
failures without assuming the operation succeeded.

### Origin example

```http
POST /api/transactions
Content-Type: application/json
```

Missing `Origin`/`Referer`:

```json
{
  "status": "error",
  "message": "Request origin is not allowed"
}
```

Include `Origin: http://localhost:5173` locally or the configured production
origin.
