# Technical Writeup — Trainer Management System

The current state of the application: runtime, database, API, authentication, frontend, testing and deployment. For a section-by-section explanation of the code, see [CODE_WALKTHROUGH.md](CODE_WALKTHROUGH.md).

## Project overview

- Node.js + Express backend; static HTML/CSS/JS frontend served from `public/` (no framework, no build step).
- MySQL via `mysql2/promise` with a connection pool. There is **no in-memory fallback**: if the database is unreachable, requests fail with an error.
- Three roles: `trainer`, `client`, `admin`.
- Layered structure: `routes/` (URL + access rules) → `controllers/` (validation and business rules) → `models/` (parameterized SQL).

## Important files

| File | Purpose |
|---|---|
| [server.js](server.js) | Builds the Express app: trust-proxy and CORS settings, body parsing, static files, database bootstrap, default admin, routes, 404 and error handler |
| [config/database.js](config/database.js) | Connection settings (`MYSQL_URL` or `DB_*`), pool, and `bootstrapDatabase()`, which creates and upgrades the schema on startup |
| [middleware/auth.js](middleware/auth.js) | `authenticate` (cookie or Bearer token, CSRF guard, reloads the user) and `requireRole(...)` |
| [middleware/errorHandler.js](middleware/errorHandler.js) | Maps errors to safe JSON responses |
| [utils/jwt.js](utils/jwt.js) | Signs and verifies 8-hour tokens |
| [utils/authCookie.js](utils/authCookie.js) | Sets, clears and reads the httpOnly sign-in cookie |
| [utils/rateLimit.js](utils/rateLimit.js) | In-memory limiter for failed sign-ins |
| [utils/password.js](utils/password.js) | bcrypt hashing (cost 10) |
| [utils/validation.js](utils/validation.js) | Shared input rules |
| [utils/trainerCode.js](utils/trainerCode.js) | 6-character trainer join codes |
| [database/schema.sql](database/schema.sql) | All table definitions |
| [database/exerciseLibrary.js](database/exerciseLibrary.js) | Built-in exercises seeded at startup |

## Runtime and environment

<<<<<<< Updated upstream
- Entrypoint: `server.js` (also exported as module for testing). Default port `3002` (override with `PORT`).
- Environment variables used (defaults visible in code):
  - `PORT` — server port (default 3002)
  - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` — MySQL connection (see [config/database.js](config/database.js)).
  - `JWT_SECRET` — JWT signing secret (falls back to `dev-secret`).
  - `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_NAME` — used by server bootstrap to create the admin user if it doesn't exist. No admin is created unless both `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set; there is no built-in default login.
=======
Entrypoint: `server.js` (exports `app`; it only listens when run directly). Default port `3002`.

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3002` | |
| `MYSQL_URL` / `DB_URL` / `DATABASE_URL` | — | `mysql://user:pass@host:port/db`; takes priority over `DB_*` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | `localhost`, `3306`, `root`, empty, `trainer_management` | Railway's `MYSQLHOST`-style variables are also read |
| `JWT_SECRET` | `dev-secret` in development; **a random per-process secret in production** | Set it in production, otherwise every restart signs everyone out |
| `NODE_ENV` | — | `production` makes the cookie `Secure` and changes the defaults above |
| `CORS_ORIGINS` | unset (CORS closed) | Comma-separated list of other sites allowed to call the API |
| `TRUST_PROXY` | `1` in production, off otherwise | Lets `req.ip` come from `X-Forwarded-For` behind a proxy |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_USERNAME`, `ADMIN_NAME` | `admin@example.com`, `ChangeMe123`, `admin`, `System Admin` | The default admin account, created on first start |
| `ADMIN_RESET_PASSWORD` | — | `true` resets the admin password to `ADMIN_PASSWORD` on startup |
>>>>>>> Stashed changes

## Database

`bootstrapDatabase()` runs on every start, in order:

1. `waitForDatabase` — retries `SELECT 1` (15 tries, 2 s apart).
2. `ensureSchema` — runs every `CREATE TABLE` from `schema.sql` as `CREATE TABLE IF NOT EXISTS`.
3. `ensureUserTableSupport`, `ensureTrainingSupport`, `ensureTrainerCodes` — add columns missing from older databases, migrate old data, seed the exercise library, and give trainers join codes.

All steps are idempotent. Docker's MySQL also runs `schema.sql` and `seed.sql` the first time its volume is created.

Tables: `users`, `exercises`, `workout_programs`, `program_workouts`, `workout_program_exercises`, `client_workout_assignments`, `feedback`, `workout_sessions`, `workout_session_exercises`, `workout_session_sets`, `progress_logs`, `personal_records`.

> The unused placeholder tables `workout_program_comments`, `assignment_comments`, `workout_completion_logs` and `subscriptions` were removed from `schema.sql`. Databases created earlier may still contain them; nothing reads or writes them, so they can be dropped by hand.

## Authentication and authorization

- **Sign-in:** `POST /auth/login` or `POST /auth/register` sets an **httpOnly, SameSite=Strict cookie** (`trainerapp_token`, `Secure` in production) holding an 8-hour JWT. The token is **not** in the response body, so page scripts never see it.
- **Requests:** the browser sends the cookie automatically. `authenticate` also accepts `Authorization: Bearer <token>` for API tools.
- **CSRF guard:** with cookie auth, any request that changes data must be `Content-Type: application/json`. A cross-site HTML form can't send that, and SameSite=Strict already stops the cookie being sent from other sites.
- **Every request reloads the user** from the database, so deactivation or deletion takes effect immediately.
- **Roles:** `requireRole(...)` returns 403 for the wrong role. Admin is `role = 'admin'` (the legacy `is_admin` flag is kept in sync).
- **Rate limit:** 10 failed sign-ins per email+IP and 50 per IP per 15 minutes, then 429 with `Retry-After`.
- **Sign-out:** `POST /auth/logout` clears the cookie.
- **Passwords:** bcrypt, minimum 8 characters. Accounts whose password was set by a trainer or admin get `must_change_password`, and the client dashboard prompts them to change it.

## API surface

| Prefix | Access | Endpoints |
|---|---|---|
| `/health` | public | Server is up |
| `/health-check` | public | Database reachable + number of active admins |
| `/auth` | public / signed in | `POST /register`, `POST /login`, `POST /logout`, `GET /trainer-code/:code`, `PUT /preferences`, `PUT /password`, `PUT /username` |
| `/trainer` | trainer | `GET /dashboard`, `POST /code`, `GET /sessions`, client CRUD (`/clients`, `/clients/:id`), `GET /clients/:id/progress`, `GET/POST /assignments/:id/feedback` |
| `/workouts` | trainer | program CRUD, `POST /programs/:id/duplicate`, workout CRUD and duplicate, exercise add/update/remove, `POST /programs/:id/workouts/:workoutId/exercises/reorder`, `POST /programs/:id/assign`, `GET /assignments`, `PUT /programs/:id/sharing`, `GET /shared-programs`, `GET /shared-programs/:id`, `POST /shared-programs/:id/duplicate` |
| `/exercises` | trainer | library CRUD (built-in + own custom) |
| `/client` | client | `GET /dashboard`, `GET /assignments`, `GET/POST /progress`, `GET/POST /prs`, `DELETE /prs/:id`, `GET/POST /sessions`, `POST /trainer`, `GET /stats`, `GET/POST /assignments/:id/feedback` |
| `/admin` | admin | `GET /dashboard`, `GET /analytics`, `GET /analytics/strength`, user CRUD + `PUT /users/:id/password`, programs (view, activate/deactivate, transfer, delete), assignments (view, status/due date, delete), exercises (view, delete), sessions (view, delete) |

Admin logic lives in [controllers/adminController.js](controllers/adminController.js); [routes/admin.js](routes/admin.js) only wires the URLs.

**Personal records** (`GET /client/prs`, and the `lifts` in `GET /trainer/clients/:id/progress`) combine weighted sets from logged workouts (`source: "session"`) with lifts the client entered by hand (`source: "logged"`).

Response shape: `{ "success": true, "message"?: "...", "data": { ... } }`, or `{ "success": false, "message": "..." }` on errors.

## Frontend

- `public/index.html` + `public/js/app.js` — landing page, login and registration (live trainer-code lookup, invite links `/?code=ABC-123`).
- `public/trainer-dashboard.html` + `trainer-dashboard.js` — clients, assignments and feedback, program builder (drag-and-drop reorder, inline exercise search with automatic custom exercises), sharing library, exercise library, activity, client progress.
- `public/client-dashboard.html` + `client-dashboard.js` + `client-game.js` — program → workout → exercise logging (simple or advanced mode, drafts kept in `localStorage`), XP, levels, streaks and badges, feedback, body weight, BMI, "Log a lift" PR form.
- `public/admin.html` + `admin.js` + `admin-charts.js` — analytics charts, user directory, content moderation, workout log.
- Shared: `dashboard-common.js` (`apiRequest`, `escapeHtml`, weight-unit conversion, toasts, session cards) and `progress-tracker.js` (body-weight and PR charts).
- `localStorage` holds only the user's profile (for display and page guards) and per-device drafts. **The sign-in token is never stored there.**

## Tests

`npm test` runs Node's built-in test runner on `tests/`. Most tests mock model functions and call controllers or middleware directly:

- `authController.test.js` — registration rules, login cookie, rate limit, logout
- `authMiddleware.test.js` — cookie and Bearer auth, CSRF guard, deactivated accounts
- `adminController.test.js` — admin self-protection and trainer-deletion rules
- `feedback.test.js`, `progress.test.js`, `progressLog.test.js` — access rules and validation
- `rateLimit.test.js` — limiter window and reset
- `userPersistence.test.js` — real database insert; **skipped automatically** when no database is reachable (run it inside `docker compose`)

## How to run

```bash
npm install
npm run dev        # nodemon, needs MySQL + .env
# or
docker compose up --build
```

If MySQL fails with system-table errors after a version change, reset the volume:

```bash
docker compose down -v
docker compose up --build
```

See [DEPLOYMENT.md](DEPLOYMENT.md) for Railway.

## Known limitations

<<<<<<< Updated upstream
```
PORT=3002
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=trainer_management
JWT_SECRET=replace-with-strong-secret
ADMIN_EMAIL=you@yourdomain.com
ADMIN_USERNAME=admin
ADMIN_PASSWORD=replace-with-strong-password
ADMIN_NAME=System Admin
```

## Database schema (summary)

The app expects a MySQL schema with at least the following tables. `config/database.js` will create/patch the `users` table at startup; other tables must be created via SQL or migrations.

- `users` (core fields)

  - `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY
  - `username` VARCHAR(100) UNIQUE NOT NULL
  - `name` VARCHAR(100) NOT NULL
  - `email` VARCHAR(255) UNIQUE NOT NULL
  - `password` VARCHAR(255) NOT NULL
  - `role` ENUM('trainer','client','admin') NOT NULL
  - `trainer_id` BIGINT UNSIGNED NULL (FK -> users.id)
  - `is_admin` TINYINT(1) DEFAULT 0
  - `is_active` TINYINT(1) DEFAULT 1
  - `created_at`, `updated_at` TIMESTAMP

- `workout_programs` (expected columns)

  - `id`, `trainer_id`, `title`, `description`, `is_active`, `created_at`

- `workout_program_exercises` (many-to-one to `workout_programs` and `exercises`)

- `assignments` (assigns `workout_programs` to clients)

- `progress_logs` (client progress history: `client_id`, `log_date`, `weight_kg`, `body_fat_pct`, `notes`)

Provide SQL migration scripts for these tables in production. Runtime patching is only implemented for `users` currently.

## Authentication flow (concise)

- Register (client or trainer) via `POST /auth/register` with JSON body:

```
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "secret",
  "role": "client",            // or "trainer"
  "trainer_username": "ttrainer" // required for client
}
```

- Login via `POST /auth/login` with JSON body:

```
{ "email": "jane@example.com", "password": "secret" }
```

- Successful login response includes `token`. Use `Authorization: Bearer <token>` for protected endpoints.

## API examples (requests & responses)

- `POST /auth/login` success (200):

```
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": { "id": 1, "username": "jane", "email": "jane@example.com", "role": "client" },
    "token": "eyJ..."
  }
}
```

- `GET /client/dashboard` (requires `Authorization`):

```
{
  "success": true,
  "message": "Client dashboard loaded",
  "data": { "client": { ... }, "assignments": [...], "logs": [...] }
}
```

- `POST /client/progress` (create log) body example:

```
{
  "log_date": "2026-10-04",
  "weight_kg": 72.5,
  "body_fat_pct": 18.2,
  "notes": "Felt strong today"
}
```

Error responses generally follow this shape:

```
{ "success": false, "message": "Description of error" }
```

## Models (concise notes)

- `User` — normalization helpers for username and email; SQL-backed CRUD with in-memory fallback when DB queries fail.
- `WorkoutProgram`, `WorkoutProgramExercise`, `Assignment`, `ProgressLog` — SQL-backed models that expect canonical tables.

## Testing

- Run tests with:

```bash
npm test
```

- Tests are minimal; `server.js` exports the `app` for testing helpers.

## Troubleshooting & common issues

- If MySQL fails with system table errors after upgrading versions, remove Compose volume and re-create:

```bash
docker compose down -v
docker compose up --build
```

- If `mysql2` is not installed the app falls back to in-memory user handling for some operations; install dependencies (`npm install`) to enable DB functionality.

## Security notes

- Replace `JWT_SECRET` before production; current default is `dev-secret` and is insecure.
- Passwords use `bcryptjs` hashing — ensure `bcryptjs` remains in `dependencies`.

## Next steps (recommended)

1. Add SQL migration scripts (DDL) for `workout_programs`, `workout_program_exercises`, `assignments`, `progress_logs`.
2. Implement and complete admin CRUD endpoints referenced by the frontend.
3. Add request validation and stronger error classification.
4. Add OpenAPI spec and/or Postman collection for frontend integration.

---

This writeup now includes setup instructions, env examples, DB schema summary, API examples, and operational notes. Reply with which next deliverable you prefer: `OpenAPI`, `migrations`, or `run tests`.
=======
- The sign-in rate limit is in memory, per process. Several app instances would each keep their own counts.
- Without `JWT_SECRET` in production, every restart signs everyone out (by design; set the variable).
- Schema changes are applied by startup code in `config/database.js` rather than a migration tool.
- Admin endpoints have only partial automated test coverage.
>>>>>>> Stashed changes
