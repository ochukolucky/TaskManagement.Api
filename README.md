# Task Management System

A full-stack employee task manager.

- **Backend:** ASP.NET Core 8 Web API, Clean Architecture, EF Core (Code First), SQL Server, JWT access tokens with rotating refresh tokens
- **Frontend:** Next.js 16 (App Router) with strict TypeScript, Tailwind CSS, Axios, TanStack Query, React Hook Form and zod
- **Ops:** Docker Compose starts SQL Server, the API and the website with one command

## Features

- Register, log in, silently refresh and log out, with short-lived access tokens and rotating, hashed refresh tokens
- User-scoped task CRUD. Someone else's task is indistinguishable from a missing one (always 404)
- Optimistic concurrency. A stale edit returns **409**, and the UI explains it and offers to load the latest version
- Search, filter, sort and pagination, all executed in SQL, with a debounced search box in the UI
- Dashboard metrics from a single SQL aggregate query, including overdue tasks
- RFC 9457 **ProblemDetails** for every API error, each carrying a `traceId`
- Local-time date entry that is stored and exchanged as UTC, with no off-by-hours bugs
- Health checks (`/health`, `/health/live`), structured logs (Serilog) and `X-Correlation-ID` propagation

## Quick start (Docker)

Prerequisite: Docker Desktop.

```bash
copy .env.example .env      # use "cp" on macOS/Linux, then edit the two values inside
docker compose up --build
```

| Service | URL |
|---|---|
| Website | http://localhost:3000 |
| API + Swagger | http://localhost:8080/swagger |
| Health | http://localhost:8080/health |
| SQL Server | `localhost,14330` (user `sa`, password from `.env`) |

**Demo account:** `demo@taskmanagement.local` / `Demo@12345`, seeded with 23 tasks so pagination, filters and overdue tags are visible straight away. You can also register a new account.

Stop with `docker compose down`. Add `-v` to also delete the database volume, which resets the data and re-runs the seeder.

> `NEXT_PUBLIC_API_URL` is compiled into the website at build time. The compose file sets it to `http://localhost:8080`, the address the **browser** uses to reach the API.

## Run locally without Docker

Prerequisites: .NET 8 SDK, SQL Server (LocalDB is fine), Node 20.9 or newer.

**Backend**
```bash
cd TaskManagement.Api
dotnet user-secrets init
dotnet user-secrets set "Jwt:SigningKey" "<any random string of 32+ characters>"
dotnet run
```
In Development the app applies migrations and seeds the demo data at startup. `appsettings.example.json` lists every setting. The connection string defaults to LocalDB.

**Frontend**
```bash
cd taskmanagement-web
copy .env.example .env.local   # NEXT_PUBLIC_API_URL must match the API address
npm install
npm run dev
```
The API's CORS policy allows `http://localhost:3000`. Change `Cors:AllowedOrigins` if you use another origin.

## Tests

```bash
dotnet test                                 # from the repo root: backend
cd taskmanagement-web && npm test           # frontend
```

**Backend** (xUnit)
- Unit tests: domain rules and status transitions, overdue calculation, token service, password hasher, auth service (rotation and reuse detection)
- Integration tests use `WebApplicationFactory` against a real SQL Server (LocalDB by default). Each run creates a throwaway database from the real EF migrations and deletes it afterwards. They cover user isolation, SQL paging, filtering and sorting, 409 concurrency conflicts, token rotation and the ProblemDetails shape. To use another server, set `TEST_DB_CONNECTION` to a full connection string containing `Database={db}`.

**Frontend** (Vitest and React Testing Library, 46 tests)
- Validation rules, date and time-zone conversion, and error normalisation (`toApiError`)
- Components: pagination, filters, the login form (empty, invalid, success, wrong password, network down) and the route guards (loading, redirect, authenticated, logout)

## Architecture

```
Api  ──►  Application  ──►  Domain
 │              ▲
 └──► Infrastructure ───┘    (implements the Application abstractions)
```

| Project | Responsibility |
|---|---|
| `TaskManagement.Domain` | Entities and invariants (`TaskItem`, `User`, `RefreshToken`) and the status state machine. No dependencies |
| `TaskManagement.Application` | Use-case services, DTOs, FluentValidation validators and the persistence and security abstractions |
| `TaskManagement.Infrastructure` | EF Core (configurations, migrations, repositories, SQL projections), JWT and password hashing |
| `TaskManagement.Api` | Controllers, authentication pipeline, exception handler, Swagger, health checks |
| `tests` | Backend unit and integration tests |
| `taskmanagement-web` | The Next.js website |

**Frontend layout**
```
taskmanagement-web/
├── app/
│   ├── (public)/     login and register (redirects signed-in users to the dashboard)
│   └── (protected)/  dashboard, tasks, task details, create and edit (redirects signed-out users to /login)
├── api/              Axios clients, including the token-refresh interceptor, and typed API functions
├── components/       Reusable UI: forms, badges, dialog, pagination, filters
├── context/          AuthContext (session state and token lifecycle)
├── hooks/            Data hooks (React Query), debounce
├── lib/              Validation schemas, date helpers, error normalisation, token storage
├── types/            TypeScript types that mirror the API contracts
└── tests/            Vitest tests
```
Next.js route groups (the folders in parentheses) play the role of the "layouts" and "routes" folders in the assessment's suggested structure.

## API summary

| Method | Route | Notes |
|---|---|---|
| POST | `/api/auth/register`, `/login`, `/refresh`, `/logout` | Logout is idempotent and anonymous, so it works with an expired access token |
| GET | `/api/tasks` | `search`, `status`, `priority`, `sortBy`, `sortOrder`, `page`, `pageSize` (max 100) |
| GET | `/api/tasks/summary` | Dashboard counts |
| GET / PUT / DELETE | `/api/tasks/{id}` | PUT requires the `rowVersion` from the last read |
| POST | `/api/tasks` | |

## Requirement map

| Requirement | Where |
|---|---|
| User ID only from verified JWT claims | `CurrentUser` and `ICurrentUser`. No DTO or query string carries a user id |
| Ownership isolation without leaking existence | `ITaskRepository.GetOwnedAsync` filters on `Id` and `UserId`, so both missing and foreign tasks return 404 |
| Refresh-token rotation and revocation | `AuthService`, `RefreshToken`. Only SHA-256 hashes are stored, and reuse of a rotated token revokes the whole family |
| SQL-side search, filter, sort and pagination | `TaskQueries` (`AsNoTracking`, direct projection, deterministic tie-breaker) |
| Optimistic concurrency, 409 | `rowversion` token, `UnitOfWork`, `GlobalExceptionHandler`. UI: `app/(protected)/tasks/[id]/edit/page.tsx` |
| ProblemDetails with `traceId` | `GlobalExceptionHandler` and `AddProblemDetails` |
| Composite indexes matching the query patterns | `TaskItemConfiguration` |
| Refresh interceptor that queues concurrent requests | `taskmanagement-web/api/client.ts` (one shared in-flight refresh promise) |
| Debounced search, filters, sort, pagination | `app/(protected)/tasks/page.tsx`, `hooks/useDebounce.ts` |
| Local-to-UTC date handling | `lib/dates.ts` |

## Architectural decisions and trade-offs

**Auth and tokens.** Access JWTs live 15 minutes. Refresh tokens are 512-bit random values stored only as SHA-256 hashes, rotated on every use, with `ReplacedByTokenHash` recording lineage. Presenting an already-rotated token revokes all of that user's active tokens, because it signals theft.

**Ownership isolation.** Ownership is part of the query (`WHERE Id = @id AND UserId = @user`), so a foreign task is indistinguishable from a missing one and existence never leaks.

**Concurrency.** `TaskItem.RowVersion` is a SQL Server `rowversion`. The client's version is set as the EF `OriginalValue`, which produces `UPDATE ... WHERE RowVersion = @v`. Zero rows affected becomes `DbUpdateConcurrencyException`, which maps to a 409 ProblemDetails.

**Querying.** The read side (`ITaskQueries`) uses `AsNoTracking`, SQL-side filtering, sorting and paging, and one expression-based DTO projection. The dashboard is a single `GROUP BY` query.

**Indexing.** `(UserId, DueDateUtc)` serves the default sort and overdue lookups. `(UserId, Status, DueDateUtc)` serves status filters plus sorting and the dashboard counts. Both lead with `UserId`, so every query is tenant-scoped first. There is a unique index on the normalized email and on the refresh-token hash.

**Domain and validation.** Invariants and the status state machine live in `TaskItem`. FluentValidation checks request shape and the domain enforces invariants, so a rule like "due date not in the past" has one home. Editing an already-overdue task without moving its due date is allowed.

**Errors.** One `IExceptionHandler` maps validation, domain, not-found, conflict and authentication failures to ProblemDetails with camelCase field errors and a `traceId`. Unexpected errors return a generic message and never leak internals.

### Frontend decisions

- **Token storage.** The access token lives only in memory. The refresh token is in `localStorage` so a reload keeps the session, and on startup it is exchanged for a new access token. The trade-off is that `localStorage` is readable by injected script (XSS). The production upgrade is an `HttpOnly; Secure; SameSite` cookie for the refresh token.
- **Single-flight refresh.** When several requests fail with 401 at the same moment, they all await one shared refresh. This matters beyond tidiness, because the API treats a replayed refresh token as theft and revokes the session. A network failure during refresh does not sign the user out.
- **Server state with React Query.** Lists, details and the dashboard are cached per user (the user id is part of every query key, so accounts never see each other's data). Mutations invalidate the `tasks` keys, so lists and dashboard numbers update after create, edit and delete. `keepPreviousData` stops the list from flashing empty between pages.
- **Forms.** React Hook Form with zod schemas that mirror the API rules. If the API still rejects a field, its ProblemDetails `errors` are mapped onto the matching input.
- **Dates and time zones.** The user enters local time (`datetime-local`), and the code converts it to a UTC ISO string for the API and back for display. An untouched due date is sent back unchanged, so editing only a title never alters the stored seconds or trips the "not in the past" rule on an overdue task.
- **Conflict UX.** A 409 shows an amber banner above the form and keeps the user's typing. "Load latest version" refetches the task. The form is keyed by `rowVersion`, so it rebuilds itself with the new values.
- **Route protection.** Two route-group layouts decide what to show. This is a user-experience guard only, because the access token is in browser memory and the server cannot see it. The real enforcement is the API, which returns 401 without a valid token.
- **Accessibility.** Every input has a label, errors use `role="alert"`, loading states use `role="status"`, row actions carry descriptive `aria-label`s, and the delete confirmation uses the native `<dialog>` (focus trapping and Esc).
- **Deployment.** The website builds with Next.js `output: "standalone"` into a small runtime image that runs as a non-root user.

### Known limitations and what I would improve next

- Close the refresh-rotation race: two simultaneous refreshes with the same token (for example in two tabs) can both succeed. A conditional UPDATE or a `rowversion` on the token row would fix it on the server, and a Web Lock or `BroadcastChannel` would fix it in the browser.
- Reloading while the API is unreachable currently signs the user out, because session restore treats every failure as a rejected token. It should clear the session only on an HTTP rejection.
- Rate limiting and lockout on `/api/auth/*`
- Refresh token in an HttpOnly cookie, with CSRF protection
- Argon2id for password hashing, plus email verification
- Migrations applied by a deployment job instead of at startup, and Testcontainers for CI
- Soft delete, an audit trail, and idempotency keys on `POST /api/tasks`
- Within the same priority, tasks come back ordered by id. A secondary sort by due date would be friendlier
- Browser-level end-to-end tests (Playwright)
- The demo credentials on the login page are for review convenience and should be removed in a real deployment