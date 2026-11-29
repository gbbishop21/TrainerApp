# Technical Writeup — Trainer Management System

This document describes the current state of the application (backend-focused), covering runtime, database, API surface, models, authentication, deployment, and known gaps.

## Project overview

- Node.js + Express backend with lightweight frontend assets served from `/public`.
- Role-based system with three primary roles: `trainer`, `client`, and `admin`.
- Uses MySQL via `mysql2` when available; code contains in-memory fallbacks for some user operations when DB is unavailable.

## Important files

- [server.js](server.js) — app bootstrap, static files, DB init, default admin bootstrap, and router mounting.
- [config/database.js](config/database.js) — MySQL connection pool, DB config defaults, `ensureUserTableSupport()` helper that creates/patches `users` table.
- [routes/index.js](routes/index.js) — top-level route mounting and `/health` quick-check.
- [middleware/auth.js](middleware/auth.js) — JWT verification and role requirement helpers.
- [utils/jwt.js](utils/jwt.js) — `signToken()` / `verifyToken()` using `process.env.JWT_SECRET` or `dev-secret`.
- [utils/password.js](utils/password.js) — password hashing and comparison (bcryptjs present in dependencies).
- Models: [models/User.js](models/User.js), [models/WorkoutProgram.js](models/WorkoutProgram.js), plus other model files under `models/` used by controllers.
- Controllers: `controllers/` contains auth, trainer, client, health, and other controllers that implement route logic.

## Runtime & environment

- Entrypoint: `server.js` (also exported as module for testing). Default port `3002` (override with `PORT`).
- Environment variables used (defaults visible in code):
  - `PORT` — server port (default 3002)
  - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` — MySQL connection (see [config/database.js](config/database.js)).
  - `JWT_SECRET` — JWT signing secret (falls back to `dev-secret`).
  - `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_NAME` — used by server bootstrap to create the admin user if it doesn't exist. No admin is created unless both `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set; there is no built-in default login.

## Database

- Primary DB: MySQL (via `mysql2/promise`) using a connection pool.
- Default DB config (from `config/database.js`):
  - host: `localhost`
  - port: `3306`
  - user: `root`
  - database: `trainer_management`
  - connectionLimit: 10

- `ensureUserTableSupport()` will create a `users` table if missing and will add columns/indexes (`is_admin`, `is_active`, `username` and a unique username index) as needed. The created `users` table schema includes fields:
  - `id`, `username`, `name`, `email`, `password`, `role` (enum: `trainer|client|admin`), `trainer_id`, `is_admin`, `is_active`, timestamps and appropriate keys/foreign key to `users(id)` for `trainer_id`.

- Other DB tables referenced in models/controllers (expected, not all code shown here):
  - `workout_programs`
  - `workout_program_exercises`
  - `assignments`
  - `progress_logs`

Note: Several model modules expect these tables and perform SQL queries (see `models/WorkoutProgram.js`, `models/Assignment.js`, `models/ProgressLog.js`, etc.).

## Models and data access patterns

- `models/User.js` — full CRUD for users, normalizes usernames, transactional-like checks for duplicate emails/usernames, and falls back to an in-memory `memoryUsers` array if DB queries fail.
- `models/WorkoutProgram.js` — program listing and admin/trainer-scoped create/update/delete; helper `createPlanWithExercises()` attaches exercises and optionally assigns program to a client.
- Many models call `query()` from `config/database.js` and expect SQL tables to exist. Where DB query fails, some models provide safe in-memory behavior for local development.

## Authentication & authorization

- Authentication: JWT bearer tokens. `utils/jwt.js` signs tokens with `JWT_SECRET` and sets `expiresIn: '8h'`.
- Passwords: hashed using `bcryptjs` through `utils/password.js`.
- Middleware `authenticate` extracts `Authorization: Bearer <token>`, verifies the token, loads user record via `User.findById()`, and attaches `req.user` with an effective role.
- `requireRole(...)` middleware enforces role-based access for routes (e.g., `requireRole('trainer')`).

## API surface (routes -> controllers)

Core mounted routes (see [routes/index.js](routes/index.js)):

- Public/unauthenticated
  - `GET /health` — lightweight status JSON (in router root).
  - `GET /health-check` — hits DB `SELECT 1` via `controllers/healthController.health`.

- Auth
  - `POST /auth/register` — `controllers/authController.register` (clients/trainers only; trainer registration requires `username` and client registration requires `trainer_username`).
  - `POST /auth/login` — `controllers/authController.login` (returns JWT and user data).

- Protected (requires JWT)
  - `GET /protected/dashboard` — demo protected endpoint requiring `trainer` or `client`.

- Trainer routes (`/trainer`) — protected, trainer-only
  - `GET /trainer/dashboard` — trainer dashboard summary.
  - CRUD for clients: `POST /trainer/clients`, `GET /trainer/clients`, `GET /trainer/clients/:id`, `PUT /trainer/clients/:id`, `DELETE /trainer/clients/:id`.

- Client routes (`/client`) — protected, client-only
  - `GET /client/dashboard` — client dashboard summary with assignments and progress.
  - `GET /client/assignments` — list assigned programs.
  - `GET /client/progress` — list progress logs.
  - `POST /client/progress` — create a progress log.

- Workouts (`/workouts`) and exercises (`/exercises`) — controllers and models exist (e.g., `WorkoutProgram`, `WorkoutProgramExercise`) with endpoints for listing/creating programs, attaching exercises, assigning entire programs to clients, and duplicating programs or individual workouts. `POST /workouts/programs/:id/duplicate` creates an independent editable program, `POST /workouts/programs/:id/workouts/:workoutId/duplicate` duplicates a workout into the current or another program owned by the trainer, and `POST /workouts/programs/:id/assign` assigns the entire program to a selected client. Newly duplicated programs are refreshed into the trainer's program list automatically.
- The trainer program dashboard can create a program with an initial `Day 1` workout, keeps workout tools hidden until a program is selected, and allows individual workouts to be collapsed while editing.
- Exercises are added directly inside each workout card, and a `+ Add another workout/day` action appears at the bottom of the selected program.
- Each workout uses a predictive exercise search field backed by the trainer's exercise library. If the entered name is not already present, it is automatically saved as a custom trainer exercise before being added to the workout.
- The program list no longer has a top-level Create Program button; a New program card remains available in the list. Existing exercises can be changed and their targets edited directly in the workout table, and exercises can be dragged to reorder them within a workout.
- Program assignments now support trainer-client feedback threads. Clients and trainers can read oldest-first conversations and send messages; trainer access is restricted to clients linked to that trainer, unread client messages are badged on assignment rows, and opening a thread marks messages from the other participant as read.

- Admin (`/admin`) — admin routes are mounted but some CRUD endpoints are incomplete or only partially implemented; the frontend expects a broader admin API surface (see README `Product plan` and `API contract`).

## Frontend / Static assets

- `public/` contains minimal client-side pages: `index.html`, `client-dashboard.html`, `trainer-dashboard.html`, `admin.html` and static JS under `public/js`.
- The server serves static assets using `express.static(path.join(__dirname, 'public'))`.

## Docker & development

- `docker-compose.yml` and `Dockerfile` are present. README documents Docker usage (copy `.env.example` to `.env`, then `docker compose up --build`).
- `package.json` scripts include `start`, `dev` (nodemon), `test`, and docker helpers like `docker:build`, `docker:up`, `docker:down`, `docker:logs`.

## Tests

- `tests/` contains `userPersistence.test.js` (light test coverage currently). The repo exports `app` from `server.js` to allow running tests against the Express app.

## Known gaps and recommendations

- Admin endpoints: the UI expects full CRUD for users, programs, assignments, and exercises. Several admin routes are referenced in README but may be unimplemented or partially implemented — prioritize completing admin controllers and corresponding models.
- Consistent response shapes: normalize API responses (success/data/message) across controllers for easier frontend integration.
- DB migrations: currently `ensureUserTableSupport()` patches the `users` table at runtime. Consider formalizing migrations (e.g., `knex`, `migrate` scripts, or SQL migration files) for other tables.
- Input validation: controllers perform basic presence checks but would benefit from centralized request validation (e.g., `Joi` or `express-validator`).
- Error handling: `middleware/errorHandler.js` centralizes errors; ensure it returns secure messages in production.
- Secrets: `JWT_SECRET` defaults to `dev-secret`; ensure strong secrets in production and documented `.env.example` values.

## Where to look next

- To inspect DB schema creation for `users`: [config/database.js](config/database.js#L1-L200)
- Authentication flows: [controllers/authController.js](controllers/authController.js#L1-L200) and [utils/jwt.js](utils/jwt.js#L1-L200)
- Trainer features: [controllers/trainerController.js](controllers/trainerController.js#L1-L300)
- Client features: [controllers/clientController.js](controllers/clientController.js#L1-L300)

---

This writeup was generated from the current source files. Let me know if you want: a compact API reference (OpenAPI/Swagger), automated DB migration scripts, or to run the test suite and fix failing tests.
## How to run (local)

- Install dependencies:

```bash
npm install
```

- Run in development with `nodemon`:

```bash
npm run dev
```

- Start normally:

```bash
npm start
```

## Docker

- Build and run services (API + MySQL):

```bash
docker compose up --build
```

- Reset DB volume if MySQL system tables error occurs:

```bash
docker compose down -v
docker compose up --build
```

## Environment variables (.env example)

- Minimal `.env` values used by code:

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
