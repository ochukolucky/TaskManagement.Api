# Task Management System

A full-stack employee task manager: an **ASP.NET Core 8 Web API** (Clean Architecture, EF Core, SQL Server,
JWT with refresh-token rotation) and a **NextJS + TypeScript** frontend.

## Features
- Register, login, refresh and logout, with short-lived access tokens and rotating, hashed refresh tokens
- User-scoped task CRUD with optimistic concurrency (stale edits return **409**)
- Server-side search, filter, sort and pagination, all executed in SQL
- Dashboard metrics computed in a single SQL aggregate query (including overdue tasks)
- Consistent RFC 9457 **ProblemDetails** errors, each carrying a `traceId`
- Health checks (`/health`, `/health/live`), structured logging (Serilog) and `X-Correlation-ID` propagation
- Docker Compose for one-command startup of SQL Server and the API

## Architecture

```
Api  ───►  Application  ───►  Domain
 │              ▲
 └──► Infrastructure ───┘      (implements the Application abstractions)
```

| Project | Responsibility |
|---|---|
| `TaskManagement.Domain` | Entities and invariants (`TaskItem`, `User`, `RefreshToken`), the status state machine. No dependencies. |
| `TaskManagement.Application` | Use-case services, DTOs, FluentValidation validators, persistence and security abstractions. |
| `TaskManagement.Infrastructure` | EF Core (configurations, migrations, repositories, SQL query projections), JWT and password hashing. |
| `TaskManagement.Api` | Controllers, authentication pipeline, exception handler, Swagger, health checks. |
| `tests` | Unit tests and `WebApplicationFactory` integration tests. |

## Prerequisites
- .NET 8 SDK
- SQL Server (LocalDB, or Docker)
- Docker Desktop (optional, for Compose)
- Node 20+ (frontend) _(TODO)_

## Run locally (without Docker)
1. Set the JWT signing key (kept out of source control):
   ```bash
   cd TaskManagement.Api
   dotnet user-secrets init
   dotnet user-secrets set "Jwt:SigningKey" "<any random string of 32+ characters>"
   ```
2. Check the connection string in `TaskManagement.Api/appsettings.json`. It defaults to LocalDB. See
   `appsettings.example.json` for every available setting.
3. Run the API:
   ```bash
   dotnet run --project TaskManagement.Api
   ```
   In Development the app applies EF migrations and seeds a demo user:
   `demo@taskmanagement.local` / `Demo@12345`.
4. Open Swagger at `https://localhost:<port>/swagger` (the port is printed in the console).
5. Frontend: _(TODO)_

## Run with Docker Compose
```bash
copy .env.example .env      # use cp on macOS/Linux, then edit the two values
docker compose up --build
```
- API: http://localhost:8080 (Swagger at `/swagger`, health at `/health`)
- SQL Server is exposed on `localhost,14330` (user `sa`, password from `.env`)
- Stop with `docker compose down` (add `-v` to also delete the database volume)

## Tests
```bash
dotnet test
```
- **Unit tests**: domain rules, overdue calculation, status transitions, token service, password hasher,
  and the auth service (rotation and reuse detection).
- **Integration tests** run the real API in memory against a real SQL Server database (LocalDB by default).
  Each run creates a throwaway database from the EF migrations and deletes it afterwards. They cover user
  isolation, SQL-side filtering and paging, 409 concurrency conflicts, token rotation and ProblemDetails shape.
  Set `TEST_DB_CONNECTION` (a full connection string containing `Database={db}`) to use another SQL Server.

## API summary
| Method | Route | Notes |
|---|---|---|
| POST | `/api/auth/register`, `/login`, `/refresh`, `/logout` | logout is idempotent and anonymous |
| GET | `/api/tasks` | `search`, `status`, `priority`, `sortBy`, `sortOrder`, `page`, `pageSize` |
| GET | `/api/tasks/summary` | dashboard counts |
| GET / PUT / DELETE | `/api/tasks/{id}` | PUT requires the `rowVersion` from the last read |
| POST | `/api/tasks` | |

## Architectural decisions and trade-offs

**Auth and tokens.** Access JWTs live 15 minutes. Refresh tokens are 512-bit random values stored only as
SHA-256 hashes, rotated on every use, with `ReplacedByTokenHash` recording lineage. Presenting an
already-rotated token revokes all of that user's active tokens, because it signals theft. The acting user comes
only from the verified `sub` claim, never from a request body or query string. Tokens are returned in the
response body to keep Axios interceptors simple. For production I would move the refresh token into an
`HttpOnly; Secure; SameSite` cookie to remove XSS exposure.

**Ownership isolation.** Ownership is part of the query (`WHERE Id = @id AND UserId = @user`). Someone else's
task is indistinguishable from a missing one, so both return 404 and existence never leaks.

**Concurrency.** `TaskItem.RowVersion` is a SQL Server `rowversion`. The client's version is applied as the EF
`OriginalValue`, producing `UPDATE ... WHERE RowVersion = @v`. Zero rows affected becomes a
`DbUpdateConcurrencyException`, which is mapped to a 409 ProblemDetails.

**Querying.** The read side (`ITaskQueries`) uses `AsNoTracking`, SQL-side filtering, sorting and paging, and a
single expression-based DTO projection. The dashboard is one `GROUP BY` query. A deterministic `ThenBy(Id)`
tiebreaker keeps page boundaries stable.

**Indexing.** `(UserId, DueDateUtc)` serves the default sort and overdue lookups. `(UserId, Status, DueDateUtc)`
serves status filters plus sorting and the dashboard counts. Both lead with `UserId`, so every query is tenant-scoped
first. There is a unique index on normalized `Email` and on the refresh-token hash.

**Domain and validation.** Invariants and the status state machine live in `TaskItem`, not in controllers.
FluentValidation checks request shape and the domain enforces invariants (for example "due date not in the past"
has a single home). Editing an already-overdue task without moving its due date is allowed.

**Errors.** One `IExceptionHandler` maps validation, domain, not-found, conflict and authentication failures to
ProblemDetails with camelCase field errors and a `traceId`. Unexpected errors return a generic message and never
leak internals.

**Operations.** Serilog structured logs carry an `X-Correlation-ID` (client-supplied values are length- and
character-restricted, as a log-injection guard). `/health` verifies SQL connectivity.
Migrations and seeding run at startup in Development only.

### What I would improve next
- Close the refresh-rotation race, where two simultaneous refreshes with the same token could both succeed
  (conditional UPDATE, or a RowVersion on the token row)
- Rate limiting and lockout on `/api/auth/*`
- Refresh token in an HttpOnly cookie, with CSRF protection
- Argon2id for password hashing, plus email verification
- Testcontainers in CI, and migrations applied by a deployment job rather than at startup
- Soft delete and an audit trail, and idempotency keys on `POST /api/tasks`

## Frontend
_(TODO: setup, structure and decisions)_
