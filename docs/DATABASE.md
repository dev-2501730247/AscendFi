# AscendFi Database Schema

AscendFi uses MongoDB with Mongoose. This document describes the collections,
fields, constraints, indexes and relationships defined in `server/models` and the
data rules implemented by the API services.

- **Database:** MongoDB
- **ODM:** Mongoose
- **Connection variable:** `MONGO_URI`
- **Currency storage:** integer paise for all monetary amounts
- **Authentication:** JWT cookie; users and password hashes are stored in MongoDB
- **Timezone convention:** UTC for timestamps and month/year aggregation

## Contents

- [Collections overview](#collections-overview)
- [Relationships](#relationships)
- [Users](#users)
- [Transactions](#transactions)
- [Budgets](#budgets)
- [Budget alerts](#budget-alerts)
- [Data lifecycle and derived values](#data-lifecycle-and-derived-values)
- [Indexes](#indexes)
- [Schema and API validation boundaries](#schema-and-api-validation-boundaries)
- [Migration and seeding status](#migration-and-seeding-status)

## Collections overview

Mongoose derives the collection names from the model names:

| Model | MongoDB collection | Purpose |
| --- | --- | --- |
| `User` | `users` | Account identity, role and authentication data |
| `Transaction` | `transactions` | User income and expense records |
| `Budget` | `budgets` | Monthly category spending limits |
| `BudgetAlert` | `budgetalerts` | Threshold-deduplication records for budget alerts |

Every document uses MongoDB's default `_id` ObjectId. Mongoose also adds a
`__v` version key to stored documents; it is not exposed as a finance API field.

## Relationships

```mermaid
erDiagram
    USER ||--o{ TRANSACTION : owns
    USER ||--o{ BUDGET : owns
    USER ||--o{ BUDGET_ALERT : receives
    BUDGET ||--o{ BUDGET_ALERT : tracks

    USER {
        ObjectId _id PK
        string name
        string email UK
        string password
        string role
        string githubId UK
    }

    TRANSACTION {
        ObjectId _id PK
        ObjectId userId FK
        string type
        number amount
        string category
        string description
        date date
    }

    BUDGET {
        ObjectId _id PK
        ObjectId userId FK
        string category
        number limit
        number month
        number year
    }

    BUDGET_ALERT {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId budgetId FK
        number threshold
    }
```

MongoDB does not enforce foreign keys. Referential rules are enforced by
application queries and services:

- Requests and aggregations always filter finance records by the authenticated
  `userId`.
- Records belonging to another user are treated as not found.
- Deleting a budget explicitly removes its `BudgetAlert` records but does not
  delete transactions.
- There is no user-deletion API and no database cascade configuration.
- `BudgetAlert.userId` is stored for owner-scoped queries; `BudgetAlert.budgetId`
  is the direct relationship to its budget.

## Users

**Collection:** `users`

**Mongoose schema:** `server/models/User.js`

| Field | Type | Required | Schema/app rules |
| --- | --- | --- | --- |
| `_id` | ObjectId | Automatic | Primary key |
| `name` | String | Yes | Trimmed; maximum 100 characters in schema and registration validation |
| `email` | String | Yes | Unique; lowercased and trimmed by Mongoose; valid email format in registration/login validation |
| `password` | String | No | Excluded from queries by default (`select: false`); stored as bcrypt hash, never plaintext |
| `role` | String | No | Enum `user` or `admin`; defaults to `user` |
| `githubId` | String | No | GitHub account identifier; unique when present; omitted for password-only accounts |
| `createdAt` | Date | Automatic | Mongoose timestamp |
| `updatedAt` | Date | Automatic | Mongoose timestamp |

### User data rules

- Registration always stores role `user`; clients cannot assign an admin role
  through registration.
- Password hashing uses bcrypt with a cost factor of 10 before the document is
  created.
- Password hashing is performed by the application, not by a Mongoose pre-save
  hook. Code that writes a user outside the API must hash the password itself.
- GitHub OAuth users can have no `password` value. Password login for such a user
  returns `401`.
- An account is linked to GitHub by persisting `githubId`. The OAuth flow does not
  automatically attach a GitHub identity to an existing password account with the
  same email.
- `email` uniqueness is enforced by a unique index. Values are normalized by the
  application and schema; there is no case-insensitive collation declared on the
  index.
- API user responses expose `id`, `name`, `email`, `role` and `createdAt`, never
  `password` or `githubId`.

### Example document

```json
{
  "_id": "64f0c2a1b3d4e5f60718293a",
  "name": "Ada Example",
  "email": "ada@example.com",
  "password": "$2b$10$...bcrypt-hash...",
  "role": "user",
  "createdAt": "2026-12-06T09:30:00.000Z",
  "updatedAt": "2026-12-06T09:30:00.000Z",
  "__v": 0
}
```

GitHub-only account:

```json
{
  "_id": "64f0c2a1b3d4e5f60718293b",
  "name": "Ada GitHub",
  "email": "ada@example.com",
  "role": "user",
  "githubId": "12345678",
  "createdAt": "2026-12-06T09:31:00.000Z",
  "updatedAt": "2026-12-06T09:31:00.000Z",
  "__v": 0
}
```

## Transactions

**Collection:** `transactions`

**Mongoose schema:** `server/models/Transaction.js`

| Field | Type | Required | Schema/app rules |
| --- | --- | --- | --- |
| `_id` | ObjectId | Automatic | Primary key |
| `userId` | ObjectId | Yes | References `User`; indexed; always set from the authenticated user |
| `type` | String | Yes | Enum `income` or `expense` |
| `amount` | Number | Yes | Integer paise; integer validator; minimum `1` |
| `category` | String | Yes | Trimmed; safe activity categories use up to 50 characters in API validation; schema has no explicit maximum |
| `description` | String | No | Trimmed; defaults to `''`; API maximum 500 characters; schema has no explicit maximum |
| `date` | Date | No | Defaults to the current time; indexed; date-only input is normalized to UTC midnight |
| `createdAt` | Date | Automatic | Mongoose timestamp |
| `updatedAt` | Date | Automatic | Mongoose timestamp |

### Transaction data rules

- Income and expenses are stored in the same collection and differentiated by
  `type`.
- Amounts are integer paise; the model rejects non-integers and values below `1`.
- The API also rejects decimal values, numeric strings, `NaN`, `Infinity` and
  values outside JavaScript's safe-integer range.
- The API accepts ISO 8601 dates. Date-only values are stored at
  `00:00:00.000Z`. Invalid dates are rejected before a write.
- `userId` from a request body is ignored; ownership always comes from the JWT
  subject after the user is reloaded from the database.
- Creating, updating or deleting a transaction triggers budget evaluation. An
  update evaluates both the previous and new document state.
- Transactions are not duplicated into budget or analytics collections; spending
  is derived from this collection at query time.

### Example document

```json
{
  "_id": "65a1b2c3d4e5f60718293a41",
  "userId": "64f0c2a1b3d4e5f60718293a",
  "type": "expense",
  "amount": 125000,
  "category": "Food & groceries",
  "description": "Weekly shop",
  "date": "2026-03-15T00:00:00.000Z",
  "createdAt": "2026-12-06T09:35:00.000Z",
  "updatedAt": "2026-12-06T09:35:00.000Z",
  "__v": 0
}
```

`125000` paise is displayed as ₹1,250.00.

## Budgets

**Collection:** `budgets`

**Mongoose schema:** `server/models/Budget.js`

| Field | Type | Required | Schema/app rules |
| --- | --- | --- | --- |
| `_id` | ObjectId | Automatic | Primary key |
| `userId` | ObjectId | Yes | References `User`; indexed; always set from the authenticated user |
| `category` | String | Yes | Trimmed; API maximum 50 characters; schema has no explicit maximum |
| `limit` | Number | Yes | Integer paise; integer validator; minimum `1` |
| `month` | Number | Yes | Integer `1`–`12` in schema and API |
| `year` | Number | Yes | Schema minimum `2000`; API restricts to `2000`–`2100` |
| `createdAt` | Date | Automatic | Mongoose timestamp |
| `updatedAt` | Date | Automatic | Mongoose timestamp |

### Budget data rules

- A user can have at most one budget for the same category, month and year.
  This is enforced by both a unique compound index and application checks.
- Duplicate creation or an update that would collide returns `409`.
- Budgets are category-specific. `actualSpending` for a budget is the sum of
  `expense` transactions where the user, category, month and year match exactly.
- Budget metrics are derived and are **not stored**:
  - `actualSpending`
  - `remaining = limit - actualSpending`
  - `percentageUtilization = round((actualSpending / limit) * 100, 2)`
  - `isExceeded = actualSpending > limit`
- `remaining` can be negative and `percentageUtilization` can exceed 100.
- Month/year grouping uses UTC transaction dates.
- Changing a budget's category, month or year resets its existing
  deduplication alerts before re-evaluation. Limit-only changes re-evaluate the
  applicable thresholds.
- Creating a budget evaluates existing spending, so an alert or email can be
  triggered immediately if spending already meets a threshold.
- Deleting a budget removes associated `BudgetAlert` records. Transactions remain.

### Example document

```json
{
  "_id": "65b2c3d4e5f60718293a4152",
  "userId": "64f0c2a1b3d4e5f60718293a",
  "category": "Food & groceries",
  "limit": 100000,
  "month": 3,
  "year": 2026,
  "createdAt": "2026-12-06T09:40:00.000Z",
  "updatedAt": "2026-12-06T09:40:00.000Z",
  "__v": 0
}
```

## Budget alerts

**Collection:** `budgetalerts`

**Mongoose schema:** `server/models/BudgetAlert.js`

| Field | Type | Required | Schema rules |
| --- | --- | --- | --- |
| `_id` | ObjectId | Automatic | Primary key |
| `userId` | ObjectId | Yes | References `User`; indexed |
| `budgetId` | ObjectId | Yes | References `Budget`; indexed |
| `threshold` | Number | Yes | Enum `80`, `100` or `101` |
| `createdAt` | Date | Automatic | Mongoose timestamp |
| `updatedAt` | Date | Automatic | Mongoose timestamp |

### Threshold semantics

| Threshold | Severity | Meaning | Email eligible |
| --- | --- | --- | --- |
| `80` | `warning` | Spending reached at least 80% of the limit but is below the limit | No |
| `100` | `limit` | Spending equals the limit | Yes, when newly crossed |
| `101` | `over` | Spending is greater than the limit | Yes, when newly crossed |

`percentageUtilization` is rounded for display and alert messages. Threshold
eligibility uses exact stored paise values.

### Alert data rules

- `BudgetAlert` records are deduplication/state markers, not a complete alert
  history. They store no message, delivery status or read state.
- The unique compound index on `{ budgetId, threshold }` ensures a given
  threshold is recorded once per budget.
- If spending drops below a threshold, higher alert records are removed, allowing
  a later crossing to generate a new real-time event.
- If spending drops below 80%, all alert records for that budget are removed.
- A budget alert record must exist before an alert event is emitted or an email
  is sent; creation failure (including duplicate-key) suppresses the event.
- Emails are sent only when the new threshold is `100` or `101` and the previous
  highest threshold was below `100`. The email itself is not stored in MongoDB.
- `BudgetAlert` records are removed when their budget is deleted or changes
  category/month/year. They are not removed by transaction deletion; instead,
  spending re-evaluation removes no-longer-reached thresholds.

### Example document

```json
{
  "_id": "65c3d4e5f60718293a415263",
  "userId": "64f0c2a1b3d4e5f60718293a",
  "budgetId": "65b2c3d4e5f60718293a4152",
  "threshold": 80,
  "createdAt": "2026-12-06T09:41:00.000Z",
  "updatedAt": "2026-12-06T09:41:00.000Z",
  "__v": 0
}
```

## Data lifecycle and derived values

### Ownership and access

- All finance documents carry `userId`.
- Every transaction, budget and analytics query includes the authenticated user's
  ID.
- No database-level row security exists; access control is enforced in Express
  middleware and controller queries.
- Admin aggregate statistics count all users and sum all transactions, but the
  admin API never returns another user's individual financial records.

### Derived analytics

The analytics endpoints calculate values directly from `transactions`:

- Income and expense totals and net balance.
- Transactions grouped by UTC year/month.
- Expense totals grouped by category.
- Recent transactions.
- Monthly budget utilization, derived from `transactions` plus `budgets`.

No summary, report or analytics collection is persisted.

### Deletion behavior

| Action | User | Transaction | Budget | BudgetAlert |
| --- | --- | --- | --- | --- |
| Delete transaction | Unchanged | Document removed | Unchanged | Re-evaluated; stale thresholds removed |
| Delete budget | Unchanged | Unchanged | Document removed | Explicitly deleted |
| Delete user | No API | No cascade | No cascade | No cascade |

Budget alerts contain direct `userId` and `budgetId` references; application code
removes them when their budget is deleted.

## Indexes

| Collection | Index | Options | Purpose |
| --- | --- | --- | --- |
| `users` | `{ email: 1 }` | Unique | Enforce one account per normalized email |
| `users` | `{ githubId: 1 }` | Unique, sparse | Enforce one account per GitHub identity; allow many users without GitHub |
| `transactions` | `{ userId: 1 }` | — | User-scoped queries |
| `transactions` | `{ date: 1 }` | — | Date filtering |
| `transactions` | `{ userId: 1, date: -1 }` | — | User transaction history sorted by newest date |
| `budgets` | `{ userId: 1 }` | — | User-scoped queries |
| `budgets` | `{ userId: 1, category: 1, month: 1, year: 1 }` | Unique | One budget per user/category/month/year |
| `budgetalerts` | `{ userId: 1 }` | — | User-scoped alert queries |
| `budgetalerts` | `{ budgetId: 1 }` | — | Alert cleanup and threshold lookup |
| `budgetalerts` | `{ budgetId: 1, threshold: 1 }` | Unique | Deduplicate each threshold per budget |

Mongoose creates schema indexes with `autoIndex` defaulting to enabled. A
deployment that disables automatic index creation must build these indexes
separately before relying on uniqueness. The application also performs explicit
duplicate checks for budgets and handles duplicate-key errors.

## Schema and API validation boundaries

The schema is intentionally permissive in a few places, while the API is stricter:

| Field | Schema | API |
| --- | --- | --- |
| `User.name` | Required, trimmed, max 100 | Required, max 100 |
| `User.email` | Required, unique, lowercased, trimmed | Required, valid email |
| `User.password` | Optional, select false, no length rule | 8–72 UTF-8 bytes on registration |
| `Transaction.category` | Required, trimmed | Required, max 50 |
| `Transaction.description` | Optional, trimmed, default `''` | Optional, max 500 |
| `Budget.category` | Required, trimmed | Required, max 50 |
| `Budget.year` | Required, minimum 2000, no maximum | `2000`–`2100` |
| `Budget.month` | Required, `1`–`12` | `1`–`12` |

Writes should go through the API to retain these validation and ownership rules.
Direct database writes can bypass API-only limits.

## Migration and seeding status

- The project does not include a migration framework.
- The project does not include a seed script or committed sample data.
- Schema changes are applied directly through Mongoose model definitions.
- New environments start with empty collections.
- Admins are not created by an API endpoint; an existing user's `role` can be
  changed directly in MongoDB when administrative access is required.
- Tests use an isolated test database helper and do not write to the development
  or production database.
