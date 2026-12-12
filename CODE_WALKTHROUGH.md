# TrainerApp — Code Walkthrough

A section-by-section guide to how this app work. Each section says **what the code does**, **why it's written that way**
**Contents**

1. [The big picture](#1-the-big-picture)
2. [Folder map](#2-folder-map)
3. [Startup: server.js](#3-startup-serverjs)
4. [Database connection and self-setup: config/database.js](#4-database-connection-and-self-setup-configdatabasejs)
5. [The database schema](#5-the-database-schema-databaseschemasql)
6. [Security layer: middleware and utils](#6-security-layer-middleware-and-utils)
7. [Routes: the API map](#7-routes-the-api-map)
8. [Controllers: request logic](#8-controllers-request-logic)
9. [Models: SQL queries](#9-models-sql-queries)
10. [Frontend: shared helpers](#10-frontend-shared-helpers)
11. [Frontend: home page and login](#11-frontend-home-page-and-login)
12. [Frontend: trainer dashboard](#12-frontend-trainer-dashboard)
13. [Frontend: client dashboard and gamification](#13-frontend-client-dashboard-and-gamification)
14. [Frontend: progress tracker charts](#14-frontend-progress-tracker-charts)
15. [Frontend: admin panel](#15-frontend-admin-panel)
16. [Tests](#16-tests)
17. [Running and deploying](#17-running-and-deploying)
18. [End-to-end flows to demo](#18-end-to-end-flows-to-demo)
19. [Questions you might be asked](#19-questions-you-might-be-asked)
20. [Recent fixes and remaining limitations](#20-recent-fixes-and-remaining-limitations)

---

## 1. The big picture

TrainerApp is a fitness platform with **three roles**:

| Role | What they do |
|---|---|
| **Trainer** | Creates client logins, builds workout programs, assigns them to clients, reads client feedback, watches progress |
| **Client** | Joins a trainer with a 6-character code, logs workouts, earns XP and badges, tracks body weight and personal records |
| **Admin** | Manages all user accounts, views platform analytics, can deactivate, transfer or delete content |

**Tech stack**

- **Backend:** Node.js + Express (web server and API)
- **Database:** MySQL, via the `mysql2` library
- **Auth:** JSON Web Tokens (`jsonwebtoken`) in an **httpOnly cookie** + password hashing (`bcryptjs`)
- **Frontend:** plain HTML, CSS and JavaScript. No React or build step; the server sends the files in `public/` as they are.
- **Deployment:** Docker Compose locally, Railway in production

### What each piece actually is and does

#### Backend: Node.js + Express
- **Node.js** is a program that runs JavaScript **outside the browser**, on a server. Normally JavaScript only runs inside web pages; Node lets the same language power the server too. `npm start` runs `node server.js`, which starts this app.
- **Express** is a small library for Node that makes building a web server easy. Without it you'd handle raw network requests by hand. With it you write rules like "when someone sends `POST /auth/login`, run the `login` function".
- **What it does here:** it's the "brain" in the middle. It receives every request from the browser, checks who's asking, applies the rules (validation, permissions), talks to the database, and sends back a reply.
- **"Web server and API"** means it does two jobs:
  1. **Web server:** hands the browser the page files (HTML, CSS, JS) from `public/`.
  2. **API** (Application Programming Interface): a set of URLs that return **data**, not pages, as JSON. For example, `GET /client/dashboard` returns the client's programs and history. The dashboards' JavaScript calls these URLs to load and save data.

#### Database: MySQL via `mysql2`
- **MySQL** is a **relational database**: a program that stores data permanently in **tables** (like spreadsheets) with rows and columns, e.g. a `users` table and a `workout_sessions` table. Tables link to each other with ids (a session row holds the `client_id` of who did it). You read and write the data using the **SQL** language (`SELECT`, `INSERT`, `UPDATE`, `DELETE`).
- **What it does here:** it's the app's memory. Every account, program, logged workout, weigh-in and message lives here, so nothing is lost when the server restarts.
- **`mysql2`** is the Node library (a "driver") that lets the JavaScript code connect to MySQL and send it SQL queries. It also provides:
  - **Connection pooling:** keeps a few connections open and reuses them, which is faster than reconnecting for every request.
  - **`?` placeholders:** safely insert values into queries, which prevents SQL injection attacks.

#### Auth: JWT in an httpOnly cookie + bcryptjs
"Auth" covers two questions: **who are you?** (authentication) and **what are you allowed to do?** (authorization).
- **JSON Web Token (JWT)** is a small, **digitally signed** piece of text that says "this is user 37, role client". It expires after 8 hours.
  - The server signs it with a secret key (`JWT_SECRET`), so if anyone edits it, the signature no longer matches and the server rejects it.
  - It works like a **wristband at an event**: you show your ID once at the door (log in), then you just show the wristband each time instead of logging in again.
- **`jsonwebtoken`** is the library that creates (`sign`) and checks (`verify`) these tokens.
- **Cookie** = a small piece of data the browser stores and **automatically sends back** to the same website with every request. That's how the token travels with each request without the page code having to attach it.
- **httpOnly** means the cookie is **invisible to JavaScript** on the page. Even if an attacker managed to inject a script into the page (an XSS attack), it couldn't read and steal the token. The cookie is also `SameSite=Strict`, so the browser won't send it on requests that start on other websites.
- **Password hashing with `bcryptjs`:**
  - A **hash** is a one-way scramble: `"DemoClient!2026"` → `$2a$10$Xk...`. You can't turn the hash back into the password.
  - The database stores **only the hash**. At login, the typed password is hashed the same way and the two hashes are compared.
  - bcrypt is deliberately **slow** and adds a random **salt** (so identical passwords get different hashes). That makes guessing passwords from a leaked database very hard.
  - `bcryptjs` is the JavaScript library that does this.

#### Frontend: plain HTML, CSS and JavaScript
The **frontend** is everything that runs **in the user's browser**: what they see and click.
- **HTML** = the **structure and content** of a page: headings, forms, buttons, tables (e.g. `client-dashboard.html`).
- **CSS** = the **look**: colours, fonts, layout, spacing, phone vs desktop sizing (files in `public/css/`).
- **JavaScript** = the **behaviour**: what happens when you click. It calls the API, then updates the page with the results without reloading it (files in `public/js/`).
- **"No React or build step"** means:
  - **React** is a popular library for building interfaces; this app doesn't use it or any other framework.
  - A **build step** is a tool that converts code into something else before it reaches the browser (common with React or TypeScript). This app has none.
  - The files the browser receives are **exactly the files in the folder**. That keeps it simple, with nothing extra to install or compile, but more of the page-updating logic is written by hand.

#### Deployment: Docker Compose locally, Railway in production
**Deployment** = getting the app running somewhere people can use it.
- **Docker** packages an app and everything it needs (Node, its libraries, settings) into a **container**: a lightweight, isolated mini-computer that runs the same way on any machine. It solves the "works on my machine" problem.
- **Docker Compose** starts **several containers together** from one file ([docker-compose.yml](docker-compose.yml)). Here it starts two:
  - `app`: the Node server
  - `db`: MySQL, filled from `schema.sql` and `seed.sql`

  One command, `docker compose up --build`, gives you the whole system on your laptop. "Locally" means on your own computer, for development and testing.
- **Railway** is a **cloud hosting service**: it runs the app on its servers so it's reachable on the internet at a public HTTPS address. "Production" means the real, live version that users actually visit.
  - It builds the app from the project's [Dockerfile](Dockerfile).
  - It provides a managed MySQL database.
  - It passes settings like `MYSQL_URL` and `JWT_SECRET` to the app as environment variables.

### How a request flows through the app

This is the most important idea to explain. Every API call follows the same path:

```
Browser (public/js/*.js)
   │  fetch("/client/dashboard")  — the browser attaches the sign-in cookie itself
   ▼
server.js            → global middleware (proxy/CORS settings, JSON body parsing, static files)
   ▼
routes/index.js      → picks the sub-router by URL prefix (/client, /trainer, ...)
   ▼
routes/client.js     → matches the exact path + HTTP method
   ▼
middleware/auth.js   → authenticate (valid cookie? CSRF-safe?) → requireRole("client")
   ▼
controllers/clientController.js  → validates input, decides what to do
   ▼
models/*.js          → runs parameterized SQL queries
   ▼
config/database.js   → connection pool → MySQL
   ▼
JSON response { success: true, data: {...} } back up the chain to the browser
```

If anything throws along the way, it ends up in [middleware/errorHandler.js](middleware/errorHandler.js), which turns it into a safe JSON error.

This is the **MVC-style layered architecture**: Routes → Controllers → Models. Each layer has one job:
- **Routes** say *which URL goes where* and *who is allowed*.
- **Controllers** handle *validation and business rules*.
- **Models** only *talk to the database*.

All areas of the app, including the admin panel, follow this pattern.

---

## 2. Folder map

```
TrainerApp/
├── server.js               Entry point: builds the Express app and starts it
├── config/database.js      MySQL pool + automatic table creation on startup
├── middleware/
│   ├── auth.js             Sign-in check (cookie or Bearer), CSRF guard, role check
│   └── errorHandler.js     Turns errors into safe JSON responses
├── utils/
│   ├── jwt.js              Create/verify login tokens
│   ├── authCookie.js       Set/clear/read the httpOnly sign-in cookie
│   ├── rateLimit.js        Limits failed sign-in attempts
│   ├── password.js         Hash/compare passwords (bcrypt)
│   ├── trainerCode.js      Generates "ABC-123" style join codes
│   └── validation.js       Shared input rules (email, password, weights, dates)
├── routes/                 URL → controller wiring, one file per area
├── controllers/            Request handling logic, one file per area (incl. adminController.js)
├── models/                 SQL queries, one file per table/concept
├── database/
│   ├── schema.sql          All table definitions
│   ├── seed.sql            Sample data for local Docker
│   ├── exerciseLibrary.js  ~75 built-in exercises loaded at startup
│   └── migrations/         Manual SQL patches for old databases
├── public/                 Everything the browser downloads
│   ├── index.html          Marketing home page + login/register
│   ├── trainer-dashboard.html, client-dashboard.html, admin.html
│   ├── css/                Stylesheets
│   └── js/                 Frontend logic (one script per page + shared ones)
├── tests/                  Automated tests (Node's built-in test runner)
├── Dockerfile, docker-compose.yml
└── package.json            Dependencies and npm scripts
```

---

## 3. Startup: server.js

[server.js](server.js) is the file Node runs (`npm start` → `node server.js`). It builds the Express app, connects the database, and starts listening.

### Imports and setup — [lines 1–14](server.js#L1-L14)
- `require("dotenv").config()` reads the `.env` file into `process.env`, so secrets like `JWT_SECRET` and database passwords stay out of the code.
- `const app = express()` creates the web server object.
- `PORT` defaults to **3002** unless the environment sets one.

### Proxy and CORS settings — [lines 16–31](server.js#L16-L31)
- **`trust proxy`:** on Railway, requests arrive through a proxy, so the visitor's real IP is in the `X-Forwarded-For` header. Trusting one proxy hop in production lets `req.ip` be the real visitor, which the login rate limit needs. `TRUST_PROXY` can override this.
- **CORS is closed by default.** The dashboards are served by this same server, so the browser needs no cross-origin permission. Other sites are only allowed if they're listed in `CORS_ORIGINS`.

### Body parsing and static files — [lines 32–34](server.js#L32-L34)
Middleware are functions that run on **every** request before it reaches a route:
- `express.json()` — parses JSON request bodies into `req.body`.
- `express.urlencoded()` — parses HTML form submissions.
- `express.static("public")` — serves the HTML/CSS/JS files. When the browser asks for `/client-dashboard.html`, Express sends `public/client-dashboard.html`.

### Default admin account — [lines 35–73](server.js#L35-L73)
`initializeDefaultAdmin()` makes sure an admin login always exists:
1. Reads `ADMIN_EMAIL` / `ADMIN_PASSWORD` from the environment (with defaults and a warning if missing).
2. If no user has that email → **creates** the admin with a hashed password.
3. If it exists but the stored password isn't a real bcrypt hash (the regex on [line 63](server.js#L63) checks the `$2a$10$...` format), or `ADMIN_RESET_PASSWORD=true` → **resets** the password. This fixes the fake hash in `seed.sql`.
4. If someone demoted or deactivated that account → **restores** it.

**Why:** you can never get permanently locked out of the admin panel.

### JWT secret warning — [lines 75–77](server.js#L75-L77)
In production without `JWT_SECRET`, the app warns that it's using a random per-run secret (see [utils/jwt.js](utils/jwt.js)).

### Database bootstrap — [lines 79–90](server.js#L79-L90)
`bootstrapDatabase()` → `initializeDefaultAdmin()` run as a promise chain. Tables are created first, then the admin. If the database is down, it logs a clear error instead of crashing. `app.locals.ready` stores the promise so tests can wait for it.

### Routes, 404 and errors — [lines 92–99](server.js#L92-L99)
- `app.use("/", routes)` hands every request to [routes/index.js](routes/index.js).
- If nothing matched → a JSON 404 `"Route not found: GET /whatever"`.
- `app.use(errorHandler)` **must be last**. Express recognises it as an error handler because it takes 4 arguments.

### Listen — [lines 101–108](server.js#L101-L108)
`require.main === module` means "only start the server if this file was run directly". When a **test** imports `server.js`, it gets the `app` without opening a port. `"0.0.0.0"` makes it reachable inside Docker/Railway.

---

## 4. Database connection and self-setup: config/database.js

[config/database.js](config/database.js) does two jobs: **connecting** to MySQL and **building/upgrading the schema automatically** on every startup.

### Reading connection settings — [lines 12–41](config/database.js#L12-L41)
`readDbSettings()` supports two styles:
- A single URL like `mysql://user:pass@host:3306/dbname` (`MYSQL_URL`, which Railway provides) — parsed with `new URL()`.
- Separate variables `DB_HOST`, `DB_PORT`, `DB_USER`, … (local / Docker).

`dbConfig` adds pool settings: `connectionLimit: 10` means up to 10 simultaneous connections.

### The connection pool — [lines 43–69](config/database.js#L43-L69)
- `connect()` creates the pool **once** (lazily, on first use) and reuses it.
- `query(sql, params)` is the function **every model uses**. The `?` placeholders in SQL are filled from `params` by the driver, which escapes them. That is what protects the app from **SQL injection**.
- `close()` shuts the pool down (used by tests).

> **Explain a pool simply:** opening a database connection is slow. A pool keeps a few connections open and lends them out to requests, like a library lending books.

### Self-healing schema — [lines 71–453](config/database.js#L71-L453)
Hosted databases (Railway) never run `schema.sql` automatically, so the app builds and upgrades its own tables. Each function is **idempotent**: running it twice is safe.

| Function | Lines | What it does |
|---|---|---|
| `ensureUserTableSupport` | [71–161](config/database.js#L71-L161) | Creates `users` if missing; adds `is_admin`, `is_active`, `username` columns to old databases; back-fills usernames as `user-<id>` |
| `columnExists` | [163–170](config/database.js#L163-L170) | Asks MySQL's `INFORMATION_SCHEMA` whether a column exists |
| `ensureTrainingSupport` | [172–401](config/database.js#L172-L401) | Creates `feedback`, `program_workouts`, `workout_sessions`, `workout_session_sets`, `workout_session_exercises`; adds newer columns (`weight_unit`, `goal_weight_kg`, `is_shared`, `copied_from_*`); **migrates old data** (moves exercises without a workout into a default "Workout A" — [lines 245–258](config/database.js#L245-L258)); **seeds the built-in exercise library** ([lines 376–397](config/database.js#L376-L397)) |
| `ensureSchema` | [407–428](config/database.js#L407-L428) | Reads `database/schema.sql`, splits it into statements, keeps only `CREATE TABLE`s and rewrites them to `CREATE TABLE IF NOT EXISTS` |
| `ensureTrainerCodes` | [430–453](config/database.js#L430-L453) | Adds `must_change_password` and `trainer_code` columns; gives every trainer without a code a new one |
| `waitForDatabase` | [457–472](config/database.js#L457-L472) | Retries `SELECT 1` up to 15 times, 2 seconds apart, because on Railway the database may start after the app |
| `bootstrapDatabase` | [476–482](config/database.js#L476-L482) | Runs all of the above **in order**: wait → tables → columns → data |

**Talking point:** this is a hand-written alternative to a migration tool (like Knex or Flyway). It checks the live database and only applies what's missing.

---

## 5. The database schema: database/schema.sql

[database/schema.sql](database/schema.sql) defines every table, 12 in total. Here is how they relate:

```
users ──┬── (trainer_id → users.id)        a client belongs to a trainer
        │
        ├── workout_programs (trainer_id)   a trainer owns programs
        │      └── program_workouts         "Day 1", "Day 2", ...
        │             └── workout_program_exercises ──→ exercises
        │                   (sets, reps, target weight, rest, notes)
        │
        ├── client_workout_assignments      program X given to client Y
        │      ├── feedback                 chat messages about that assignment
        │      └── workout_sessions         one logged workout
        │             ├── workout_session_exercises   which exercises were done (+ note)
        │             └── workout_session_sets        weight × reps per set
        │
        ├── progress_logs                   body-weight check-ins
        └── personal_records                lifts the client logged by hand
```

### Key tables

- **`users`** — [lines 7–33](database/schema.sql#L7-L33). One table for all three roles (`role` ENUM). `trainer_id` points back at `users` itself (a **self-referencing foreign key**). `trainer_code` is UNIQUE so two trainers can't share a code. `password` stores a bcrypt hash, never the real password.
- **`exercises`** — [lines 35–52](database/schema.sql#L35-L52). `created_by = NULL` means a built-in library exercise; otherwise it's a trainer's custom exercise.
- **`workout_programs`** — [lines 54–79](database/schema.sql#L54-L79). `is_shared` puts it in the shared library. `copied_from_program_id` / `copied_from_trainer_id` remember where a copy came from.
- **`program_workouts`** / **`workout_program_exercises`** — [lines 82–128](database/schema.sql#L82-L128). A program has workouts, and each workout has exercises with targets. `UNIQUE (workout_program_id, order_index)` keeps the exercise order unambiguous.
- **`client_workout_assignments`** — [lines 130–157](database/schema.sql#L130-L157). The link between a client and a program. `status` is `assigned → in_progress → completed / paused`.
- **`workout_sessions`** + children — [lines 181–248](database/schema.sql#L181-L248). What the client actually did. Exercise names and targets are **copied** into the session rows so history stays correct even if the trainer edits or deletes the program later.
- **`progress_logs`**, **`personal_records`** — [lines 250–285](database/schema.sql#L250-L285).

### Foreign key rules worth mentioning
- `ON DELETE CASCADE` — deleting a program automatically deletes its workouts, exercises, assignments and logged sessions.
- `ON DELETE SET NULL` — deleting a trainer leaves their clients in place but unlinked (`trainer_id` becomes NULL).

Every table uses `InnoDB` (supports transactions and foreign keys) and `utf8mb4` (supports emoji and all languages).

[database/seed.sql](database/seed.sql) inserts demo users, a "Beginner Strength" program, assignments, progress logs, two logged sessions (with their exercises in `workout_session_exercises`) and feedback for local Docker runs.

---

## 6. Security layer: middleware and utils

### middleware/auth.js — who are you, and are you allowed?
- **`getEffectiveRole`** — [lines 7–11](middleware/auth.js#L7-L11): treats a user as admin if `role === "admin"` **or** the older `is_admin` flag is set.
- **`readToken`** — [lines 13–25](middleware/auth.js#L13-L25): takes the token from the **httpOnly sign-in cookie**. API tools such as Postman can still send `Authorization: Bearer <token>`.
- **CSRF guard (`isCrossSiteFormRisk`)** — [lines 27–32](middleware/auth.js#L27-L32): because browsers send cookies automatically, another website could try to submit a hidden form to this server (*cross-site request forgery*). Plain HTML forms can't send `Content-Type: application/json`, so any cookie-authenticated request that changes data **must be JSON**, otherwise it gets 403. The cookie's `SameSite=Strict` setting is a second layer: browsers don't send it on requests that start on other sites.
- **`authenticate`** — [lines 34–75](middleware/auth.js#L34-L75):
  1. Reads the token and applies the CSRF guard.
  2. `verifyToken()` checks the signature and expiry. A tampered or expired token throws, which gives a 401.
  3. **Re-loads the user from the database** with the id inside the token. A deleted or deactivated account is rejected immediately, even if its token hasn't expired yet.
  4. Attaches the user to `req.user` so controllers know who's calling.
- **`requireRole(...roles)`** — [lines 77–94](middleware/auth.js#L77-L94): a function that *returns* a middleware. `requireRole("trainer")` returns **403 Forbidden** if the user's role isn't in the list.

> **401 vs 403:** 401 = "I don't know who you are" (no or bad token). 403 = "I know who you are, but you're not allowed."

### middleware/errorHandler.js — [whole file](middleware/errorHandler.js)
- MySQL duplicate key (`ER_DUP_ENTRY`) → **409 Conflict** "That record already exists".
- Value too long (`ER_DATA_TOO_LONG`) → **400**.
- Errors with a `statusCode` under 500 keep their message. Anything else gets a generic message, so **SQL details and stack traces never reach the browser**.

### utils/jwt.js — [whole file](utils/jwt.js)
`signToken({ id, role })` creates a token valid for **8 hours**. The secret comes from `JWT_SECRET`. Without it, development uses a fixed `"dev-secret"`, but **production generates a random secret** for each run ([lines 6–19](utils/jwt.js#L6-L19)), so tokens can never be forged with a known default.

### utils/authCookie.js — [whole file](utils/authCookie.js)
Sets and clears the `trainerapp_token` cookie with:
- `httpOnly` — page JavaScript can't read it, so even an XSS bug can't steal the token.
- `sameSite: "strict"` — not sent on requests that start on other sites.
- `secure` in production — only sent over HTTPS.
- `maxAge` of 8 hours, matching the token.

`readCookie` parses the raw `Cookie` header, so no extra library (cookie-parser) is needed.

### utils/rateLimit.js — [whole file](utils/rateLimit.js)
`createAttemptLimiter({ max, windowMs })` counts **failed** attempts per key in memory. Each key gets a 15-minute window that starts at its first failure. Once the count reaches `max`, `retryAfter(key)` says how many seconds remain. Expired entries are pruned so memory can't grow without limit.

### utils/password.js — [whole file](utils/password.js)
`hashPassword` uses bcrypt with **cost factor 10** (2¹⁰ rounds, which makes brute-forcing slow). `comparePassword` checks a typed password against the stored hash. Bcrypt adds a random **salt**, so two users with the same password get different hashes.

### utils/trainerCode.js — [whole file](utils/trainerCode.js)
- Alphabet with **no look-alike characters** (no 0/O, 1/I/L) — [line 5](utils/trainerCode.js#L5).
- `crypto.randomBytes` gives secure randomness (unlike `Math.random`).
- Stored as `ABC123`, shown as `ABC-123`; `normalizeTrainerCode` accepts `abc-123`, `ABC 123`, etc.

### utils/validation.js — [whole file](utils/validation.js)
Shared rules used by registration, trainer-created clients and admin forms, so the same rules apply everywhere. Each `check*` function returns an error message or `null`:
- Password ≥ 8 chars (`MIN_PASSWORD_LENGTH`, also used by the admin controller), username 3–30 of `[a-z0-9._-]`, email pattern.
- Weights 0–1000 kg, body fat 0–100 %, dates not in the future (with one day of slack for time zones).
- `generateTemporaryPassword()` makes readable passwords like `Kp7m-Qx3w-Rt9z` for trainer-created accounts.

---

## 7. Routes: the API map

[routes/index.js](routes/index.js) mounts one sub-router per URL prefix. Each route file lists `METHOD path → middleware → controller function`.

| Prefix | File | Who | Main endpoints |
|---|---|---|---|
| `/health`, `/health-check` | [index.js](routes/index.js#L13-L20), [health.js](routes/health.js) | Anyone | Server is up / database is reachable |
| `/auth` | [auth.js](routes/auth.js) | Public + signed-in | `POST /register`, `POST /login`, `POST /logout`, `GET /trainer-code/:code`, `PUT /preferences`, `/password`, `/username` |
| `/trainer` | [trainer.js](routes/trainer.js) | Trainer | dashboard, client CRUD, regenerate code, sessions, client progress, feedback |
| `/workouts` | [workouts.js](routes/workouts.js) | Trainer | program/workout/exercise CRUD, reorder, duplicate, assign, sharing, shared library |
| `/exercises` | [exercises.js](routes/exercises.js) | Trainer | exercise library CRUD |
| `/client` | [client.js](routes/client.js) | Client | dashboard, progress, PRs (list/add/delete), log session, join trainer, stats, feedback |
| `/admin` | [admin.js](routes/admin.js) | Admin | analytics, user CRUD, program/assignment/exercise/session management |

Details worth pointing out:
- [routes/auth.js lines 20–30](routes/auth.js#L20-L30): a `GET` to `/auth/login` returns a helpful message, because an http→https redirect silently turns a POST into a GET.
- [routes/admin.js](routes/admin.js) is now **pure wiring**, like the other route files:
  - `router.use(authenticate, requireRole("admin"))` protects **every** admin route in one line.
  - `handle()` wraps each controller function so thrown errors reach the error middleware. Express 4 doesn't catch errors from async functions by itself.

---

## 8. Controllers: request logic

Every controller function has the same shape:

```js
async function something(req, res, next) {
  try {
    // 1. read + validate req.body / req.params
    // 2. call model functions
    // 3. res.json({ success: true, data: ... })
  } catch (error) {
    next(error);   // → errorHandler
  }
}
```

### controllers/authController.js
- **Sign-in limits** — [lines 22–39](controllers/authController.js#L22-L39): two limiters. One allows **10 failures per email + IP**, which stops someone guessing one account's password. The other allows **50 failures per IP**, which stops one machine trying many accounts. After that, the response is **429 Too Many Requests** with a `Retry-After` header.
- **`lookupTrainerCode`** — [lines 40–60](controllers/authController.js#L40-L60): public endpoint. While a client types a code at sign-up, it returns the trainer's name so they know they're joining the right person.
- **`register`** — [lines 62–167](controllers/authController.js#L62-L167):
  - Converts every input with `String(...)` first, so unexpected JSON types (objects, arrays) can't crash bcrypt or MySQL.
  - Only `client` or `trainer` can self-register. **Nobody can sign up as admin.**
  - Trainers need a username. Clients need a trainer code (or, for older clients, a trainer username).
  - Checks the email and username aren't taken, looks up the trainer, hashes the password, creates the user, and **sets the sign-in cookie** so they're signed in straight away.
- **`login`** — [lines 169–228](controllers/authController.js#L169-L228): checks the rate limit first, then normalises the email, finds the user and compares the password. Failures are counted; a success resets the account's count. It refuses deactivated accounts and sets the cookie. The **token is not in the response body**, only the profile. A wrong email and a wrong password both return **"Invalid credentials"**, so attackers can't find out which emails exist.
- **`logout`** — [lines 230–234](controllers/authController.js#L230-L234): clears the cookie.
- **`updatePreferences`**, **`changePassword`**, **`changeUsername`** — [lines 236–309](controllers/authController.js#L236-L309): account settings. Changing your password requires the current one and rejects reusing it.

### controllers/trainerController.js
- **`dashboard`** — [lines 16–56](controllers/trainerController.js#L16-L56): loads clients, programs and assignments **in parallel** with `Promise.all`, which is faster than one after another. Also makes sure the trainer has a join code.
- **`createClient`** — [lines 58–123](controllers/trainerController.js#L58-L123): the trainer makes a login for a client. If the password is left blank, one is generated. The plain password is returned **once** so the trainer can pass it on, and `mustChangePassword: true` makes the client pick their own at first sign-in.
- **`regenerateCode`**, **`listClients`**, **`getClient`**, **`updateClient`**, **`deleteClient`**, **`listSessions`** — [lines 125–224](controllers/trainerController.js#L125-L224): standard CRUD. Every query is **scoped to `req.user.id`**, so a trainer can only see and change their own clients.

### controllers/workoutController.js (the largest)
- **`findOwnedProgram`** — [lines 18–29](controllers/workoutController.js#L18-L29): a helper almost every handler uses. It loads the program **only if this trainer owns it**, otherwise it sends a 404. This one function enforces ownership for the whole program builder.
- Program CRUD — [lines 31–152](controllers/workoutController.js#L31-L152).
- **`duplicateProgram`** — [lines 154–176](controllers/workoutController.js#L154-L176): copies a program with all its workouts and exercises.
- Workout CRUD + duplicate — [lines 178–297](controllers/workoutController.js#L178-L297).
- **`addExerciseToProgram`** / **`updateProgramExercise`** — [lines 299–424](controllers/workoutController.js#L299-L424): validates numbers (`parseOptionalNumber` returns `null` for blank and `NaN` for invalid), checks the workout belongs to the program, and checks the exercise is a library or own custom one.
- **`reorderProgramExercises`** — [lines 426–447](controllers/workoutController.js#L426-L447): receives the new order from drag-and-drop.
- **`assignProgram`** — [lines 470–530](controllers/workoutController.js#L470-L530): refuses deactivated programs, confirms the client belongs to this trainer, and won't create a duplicate assignment.
- **Sharing** — [lines 532–617](controllers/workoutController.js#L532-L617): `isCopyOfOthersProgram` blocks re-sharing someone else's work. Only the original creator can share it.

### controllers/clientController.js
- **`dashboard`** — [lines 28–62](controllers/clientController.js#L28-L62): one call returns everything the client page needs (profile, trainer, assignments with their workouts and exercises nested inside, sessions, stats, body logs).
- **`createProgress`** — [lines 84–118](controllers/clientController.js#L84-L118): saves a body-weight entry and optionally updates the goal weight.
- **`createSession`** — [lines 153–273](controllers/clientController.js#L153-L273): **logging a workout.** The most security-sensitive handler, because the client controls the input:
  1. The assignment must belong to **this** client.
  2. The workout must belong to **that assignment's** program.
  3. Every logged exercise must belong to **that workout** (looked up through a `Map` — [lines 191–195](controllers/clientController.js#L191-L195)).
  4. The same exercise can't be logged twice; blank sets are skipped.
  5. Names and targets are taken from the **database**, not the request, so a client can't fake their targets.
- `exercisesFromBody` — [lines 139–151](controllers/clientController.js#L139-L151): backward compatibility with an older request format.
- **`joinTrainer`** — [lines 284–308](controllers/clientController.js#L284-L308): switch trainers using a code.

### controllers/feedbackController.js — [whole file](controllers/feedbackController.js)
A neat **reuse pattern**: `getFeedback` and `postFeedback` are written once and take a `findAssignment` function. Clients pass `clientAssignment` and trainers pass `trainerAssignment` ([lines 61–66](controllers/feedbackController.js#L61-L66)). Same logic, different permission check. Opening a thread marks the *other person's* messages as read.

### controllers/progressController.js — [whole file](controllers/progressController.js)
- **`liftsForClient`** — [lines 6–18](controllers/progressController.js#L6-L18): builds the PR data from **two sources**, loaded in parallel:
  - every weighted set from logged workouts (`source: "session"`)
  - every lift the client entered by hand (`source: "logged"`)

  They're merged and sorted by date. The tracker labels the hand-entered ones "logged" and lets the client delete them.
- `createPersonalRecord` / `deletePersonalRecord` validate and save or remove a hand-entered lift. Deleting is scoped to the signed-in client.
- `trainerClientProgress` lets a trainer see one of **their own** clients' charts, including the hand-entered lifts.

### controllers/adminController.js — [whole file](controllers/adminController.js)
All admin logic (it used to be written inside the route file):
- **Helpers** — [lines 21–59](controllers/adminController.js#L21-L59): `publicUser` strips the password hash and other private fields before sending a user to the browser; `resolveTrainerId` only links clients to real trainers.
- **Analytics** — [lines 61–97](controllers/adminController.js#L61-L97): runs seven analytics queries in parallel.
- **Users** — [lines 99–267](controllers/adminController.js#L99-L267), including the **safety rules**:
  - you can't change your own role or deactivate yourself ([line 192](controllers/adminController.js#L192))
  - a trainer can't lose the trainer role while they have clients ([line 196](controllers/adminController.js#L196))
  - a user can't be their own trainer ([line 217](controllers/adminController.js#L217))
  - you can't delete yourself, or a trainer who still has clients ([lines 259–262](controllers/adminController.js#L259-L262))
- **Programs, assignments, exercises, sessions** — [lines 269–418](controllers/adminController.js#L269-L418): view, change status, transfer, delete.

### controllers/healthController.js — [whole file](controllers/healthController.js)
`GET /health-check` runs `SELECT 1` and counts admins. It's useful right after deploying. It shows the host and database name but **never credentials**, and on Railway it gives a hint about which variable to set.

---

## 9. Models: SQL queries

Models are thin wrappers around SQL. Every query uses `?` placeholders, and nothing typed by a user is ever pasted into the SQL string.

**Common pattern — dynamic UPDATE** (used in User, Client, Program, Exercise, Assignment):
```js
const fields = []; const values = [];
if (updates.name) { fields.push("name = ?"); values.push(updates.name); }
...
query(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`, [...values, id]);
```
Only the column names (written by the developer) go into the string. The values still go through `?`.

**Common pattern — "ForTrainer" functions** add `AND trainer_id = ?` to every WHERE clause, so **the database itself enforces ownership**. Example: [Client.js line 42](models/Client.js#L42).

### Highlights per model

- **[User.js](models/User.js)**
  - `normalizeUsername` — [lines 11–18](models/User.js#L11-L18): lowercases and replaces invalid characters.
  - `createUser` — [lines 38–105](models/User.js#L38-L105): checks for duplicates; if no username was chosen, generates one from the email and adds `-2`, `-3`, … until it's free. Trainers get a code right after they're created.
  - `assignTrainerCode` — [lines 137–148](models/User.js#L137-L148): tries up to 10 random codes and relies on the UNIQUE index to detect collisions.
  - `listUsersWithStats` — [lines 170–193](models/User.js#L170-L193): admin directory using **correlated subqueries** for client count, session count and last session.
  - The comment at [lines 7–9](models/User.js#L7-L9) explains a past bug fix: database errors are no longer swallowed, so "DB down" no longer shows up as "Invalid credentials".
- **[WorkoutSession.js](models/WorkoutSession.js)**
  - `createSession` — [lines 10–79](models/WorkoutSession.js#L10-L79): uses a **transaction** (`beginTransaction` → `commit`, or `rollback` on error). The session, its exercises, its sets and the status change to `in_progress` are saved **all together or not at all**. `connection.release()` in `finally` always returns the connection to the pool.
  - `attachSets` — [lines 81–109](models/WorkoutSession.js#L81-L109): fetches sets for **all** sessions in 2 queries (`WHERE session_id IN (?)`) instead of one query per session. That avoids the "N+1 query" problem.
  - `statsForClient` — [lines 184–235](models/WorkoutSession.js#L184-L235): six aggregate queries in parallel that feed the XP/badge system.
- **[ProgramShare.js](models/ProgramShare.js)**
  - `duplicateProgram` — [lines 49–117](models/ProgramShare.js#L49-L117): a transaction that copies program → workouts → exercises. `workoutIdMap` maps old workout ids to new ones so each copied exercise lands in the right copied workout.
  - `LIBRARY_COLUMNS` — [lines 15–20](models/ProgramShare.js#L15-L20): includes `copied_program_id`, so the UI can show "Open my duplicate" instead of copying twice.
- **[WorkoutProgramExercise.js](models/WorkoutProgramExercise.js)**
  - `reorderExercises` — [lines 109–140](models/WorkoutProgramExercise.js#L109-L140): validates that the new order contains exactly the workout's exercises. Because `order_index` must be unique, it first **shifts all indexes up out of the way** ([lines 127–131](models/WorkoutProgramExercise.js#L127-L131)), then writes the final values, so two rows never hold the same index at once.
- **[PersonalRecord.js](models/PersonalRecord.js)** — `listSessionLiftsForClient` (weighted workout sets) and `listForClient` (hand-entered lifts) feed the PR tracker; `create` / `deleteForClient` manage the hand-entered ones.
- **[ProgramWorkout.js](models/ProgramWorkout.js)** — `listWorkoutsWithExercises` ([lines 47–59](models/ProgramWorkout.js#L47-L59)) gets workouts and exercises in two queries and nests them in JavaScript.
- **[Assignment.js](models/Assignment.js)** — lists for trainer/client/admin with JOINs for names. The trainer list includes an `unread_feedback_count` subquery for the notification badge.
- **[Analytics.js](models/Analytics.js)** — admin charts. `weeklyTrend` ([lines 51–83](models/Analytics.js#L51-L83)) groups sessions by Monday-start week, then **fills in empty weeks with zero** so the chart doesn't skip gaps. "Volume" = Σ weight × reps.
- **[Exercise.js](models/Exercise.js)**, **[Feedback.js](models/Feedback.js)**, **[ProgressLog.js](models/ProgressLog.js)**, **[Client.js](models/Client.js)**, **[WorkoutProgram.js](models/WorkoutProgram.js)** — simple CRUD on their tables. Every exported function is used somewhere.

---

## 10. Frontend: shared helpers

The frontend uses no framework. Each HTML page loads plain `<script>` files **in order**. Later scripts can use functions from earlier ones because they all share the global scope:

```
trainer-dashboard.html: dashboard-common.js → progress-tracker.js → trainer-dashboard.js
client-dashboard.html:  dashboard-common.js → progress-tracker.js → client-game.js → client-dashboard.js
admin.html:             dashboard-common.js → admin-charts.js → admin.js
```

### public/js/dashboard-common.js
- **`escapeHtml`** — [lines 3–10](public/js/dashboard-common.js#L3-L10): **the main defence against XSS.** The UI is built with template strings and `innerHTML`, so any text that came from a user (names, notes, messages) goes through this first. Then `<script>` typed into a note shows as text instead of running.
- **Weight units** — [lines 19–95](public/js/dashboard-common.js#L19-L95): weights are **always stored in kg**. `toDisplayWeight` / `fromDisplayWeight` convert only when showing or reading values. `mountUnitToggle` updates the screen immediately and saves the choice to the server; if saving fails, it **rolls back** (an *optimistic update*).
- **`todayIso`** — [lines 104–108](public/js/dashboard-common.js#L104-L108): today's date in the user's **local** time zone (plain `toISOString()` would give the wrong day late at night).
- **`apiRequest`** — [lines 110–131](public/js/dashboard-common.js#L110-L131): the single function every dashboard uses to call the API.
  - It handles **no token**: the browser attaches the httpOnly cookie itself (`credentials: "same-origin"`).
  - Every request is sent as JSON, which satisfies the server's CSRF guard.
  - It **signs you out automatically on a 401**, and throws on errors so callers can just `try/catch`.
- **`signOut`** — [lines 133–147](public/js/dashboard-common.js#L133-L147): calls `POST /auth/logout` so the server clears the cookie, removes the stored profile, and returns to the home page.
- **`showToast`** — [lines 149–163](public/js/dashboard-common.js#L149-L163): the small pop-up message. `role="status"` makes screen readers announce it.
- **`renderSessionCards`** — [lines 170–241](public/js/dashboard-common.js#L170-L241): draws a logged workout as a table with coloured chips. Green means the set beat its target weight, red means it was under.

---

## 11. Frontend: home page and login

[public/index.html](public/index.html) is the landing page (hero, services, exercise showcase) with the login/register forms at [lines 744–870](public/index.html#L744-L870). Its logic is [public/js/app.js](public/js/app.js).

- **`setMode` / `updateRegisterFields`** — [lines 13–48](public/js/app.js#L13-L48): switches between the Login and Register forms. Shows the *username* field for trainers and the *trainer code* field for clients, and toggles `required` to match.
- **Login submit** — [lines 70–108](public/js/app.js#L70-L108): `POST /auth/login`. The server sets the cookie, and the page stores only the **user profile** in `localStorage` (to show the name and pick the right dashboard), then **redirects by role** (admin → `/admin.html`, trainer → trainer dashboard, client → client dashboard).
- **Register submit** — [lines 110–153](public/js/app.js#L110-L153): same idea with `POST /auth/register`.
- **Live trainer-code lookup** — [lines 155–194](public/js/app.js#L155-L194):
  - **Debounce:** waits 300 ms after the last keystroke before calling the server ([lines 191–194](public/js/app.js#L191-L194)).
  - **Sequence counter** (`lookupSeq`): if two requests overlap, only the latest answer is shown. This prevents a slow old response from overwriting a newer one (a *race condition*).
- **Invite links** — [lines 199–208](public/js/app.js#L199-L208): `/?code=ABC-123` opens registration with the code already filled in.

Each dashboard page starts with a **guard** that sends you back to `/` if the stored profile isn't the right role. Example: [trainer-dashboard.js lines 1–6](public/js/trainer-dashboard.js#L1-L6). This is only for convenience. The **server** checks the cookie on every request, so editing `localStorage` gets you nothing.

---

## 12. Frontend: trainer dashboard

[public/js/trainer-dashboard.js](public/js/trainer-dashboard.js) — the trainer's workspace, organised in tabs.

### Pattern: state → render
A single `state` object ([lines 10–24](public/js/trainer-dashboard.js#L10-L24)) holds all loaded data. `render*()` functions rebuild parts of the page from `state`. After any change, the code reloads data and re-renders. This is the same idea React uses, done by hand.

### Pattern: event delegation
Instead of attaching a listener to every button, the code puts **one listener on a container** and checks which button was clicked via `data-*` attributes. Example: [lines 345–376](public/js/trainer-dashboard.js#L345-L376) handle delete/assign/rename/duplicate/select for every program card. This still works after `innerHTML` replaces the buttons.

### Sections
| Section | Lines | What it does |
|---|---|---|
| Helpers | [26–49](public/js/trainer-dashboard.js#L26-L49) | `onSubmit` wraps a form: disables the button, calls the API, shows a toast, re-enables |
| Tabs | [51–71](public/js/trainer-dashboard.js#L51-L71) | Shows one panel, stores the tab in the URL `#hash` so a refresh keeps it |
| Summary + client table | [75–172](public/js/trainer-dashboard.js#L75-L172) | Clickable metric tiles (Active / Completed / Outstanding / Unread feedback) filter the client list |
| Assignments + feedback chat | [174–343](public/js/trainer-dashboard.js#L174-L343) | Lists assignments with unread badges; opens a `<dialog>` chat thread |
| Program cards | [196–279](public/js/trainer-dashboard.js#L196-L279), [345–522](public/js/trainer-dashboard.js#L345-L522) | List, filter by client, delete (with confirm), rename, duplicate, assign |
| `loadDashboard` | [524–546](public/js/trainer-dashboard.js#L524-L546) | Fetches dashboard + sessions in parallel, then re-renders everything |
| Client logins & trainer code | [581–680](public/js/trainer-dashboard.js#L581-L680) | Create a client login and show the credentials **once** with a copy button; copy code/invite link; regenerate code |
| **Program builder** | [682–1013](public/js/trainer-dashboard.js#L682-L1013) | See below |
| Sharing | [1015–1157](public/js/trainer-dashboard.js#L1015-L1157) | Share switch (disabled for copies); browse, preview and copy other trainers' shared programs |
| Exercise library | [1176–1298](public/js/trainer-dashboard.js#L1176-L1298) | Search and filter by category; create or delete custom exercises |
| Activity + startup | [1300–1332](public/js/trainer-dashboard.js#L1300-L1332) | Logged sessions feed; first load runs three requests in parallel |

### The program builder in detail
- `renderWorkoutBlock` — [lines 735–785](public/js/trainer-dashboard.js#L735-L785): each workout is a card with an **editable table**. Every exercise row is `draggable="true"`.
- `findOrCreateExercise` — [lines 814–841](public/js/trainer-dashboard.js#L814-L841): the trainer can type **any** exercise name. If it isn't in the library, it's saved as a custom exercise automatically. A `<datalist>` gives autocomplete suggestions.
- **Drag-and-drop reorder** — [lines 911–949](public/js/trainer-dashboard.js#L911-L949): `dragover` moves the row in the page as you drag; `drop` sends the new order of ids to `/exercises/reorder`. If the server rejects it, the program reloads to undo the change.
- `createProgramFromDashboard` — [lines 964–989](public/js/trainer-dashboard.js#L964-L989): creates the program, adds a "Day 1" workout, and optionally assigns it to the selected client in one go.

---

## 13. Frontend: client dashboard and gamification

### public/js/client-game.js — the game rules
Everything is **calculated from logged history**, so nothing extra is stored and the rules can be changed freely.

- **XP** — [lines 5–10](public/js/client-game.js#L5-L10): 50 per workout, 10 per exercise, 2 per logged set, 5 per note.
- **Levels** — [lines 34–53](public/js/client-game.js#L34-L53): XP needed = `50 × level × (level − 1)` → 0, 100, 300, 600, 1000… Each level needs more XP than the last. Titles go Rookie → Legend.
- **Week streak** — [lines 67–82](public/js/client-game.js#L67-L82): counts consecutive Monday–Sunday weeks with a workout. If you haven't trained *yet* this week, the streak still counts from last week until this week ends.
- **Badges** — [lines 99–122](public/js/client-game.js#L99-L122): each badge is data: `{ icon, name, desc, progress: (stats) => [current, goal] }`. Adding a badge means adding one line.

### public/js/client-dashboard.js — a 3-step flow
**Step 1 pick a program → Step 2 pick a workout → Step 3 log exercises → Finish.**

| Section | Lines | What it does |
|---|---|---|
| State + local drafts | [11–66](public/js/client-dashboard.js#L11-L66) | The in-progress workout is saved to `localStorage` as you go, so a refresh or closed tab doesn't lose it. Wrapped in `try/catch` for private browsing |
| Lookups / PB detection | [68–111](public/js/client-dashboard.js#L68-L111) | `isPersonalBest` compares today's top set to the best previous lift (workout sets **and** hand-logged lifts) |
| Player card | [113–146](public/js/client-dashboard.js#L113-L146) | Avatar, level, XP bar, streak, trophies |
| Step 1: programs | [148–241](public/js/client-dashboard.js#L148-L241) | Program tiles with a % progress ring; feedback chat with the trainer |
| Step 2: workouts | [243–293](public/js/client-dashboard.js#L243-L293) | `recommendedWorkoutId` marks the least-recently-done workout as **"Up next"** |
| Step 3: session board | [295–373](public/js/client-dashboard.js#L295-L373) | Exercise cards; **Simple** mode (tap done + note) vs **Advanced** mode (weight × reps per set) |
| Exercise dialog | [375–523](public/js/client-dashboard.js#L375-L523) | `<dialog>` to log one exercise; "Fill in targets" button; XP toast on completion |
| **Finish workout** | [525–595](public/js/client-dashboard.js#L525-L595) | Takes a **before** snapshot of level and badges → `POST /client/sessions` → reloads → compares **after** to detect level-ups and new badges → celebration screen |
| Celebration | [597–665](public/js/client-dashboard.js#L597-L665) | Confetti (skipped when the user prefers reduced motion), PRs, unlocked trophies |
| Progress, Log a lift, BMI | [695–824](public/js/client-dashboard.js#L695-L824) | Body-weight chart and goal weight. **"Log a lift" form** ([line 712](public/js/client-dashboard.js#L712)) saves a lift done outside a workout, and the tracker's Delete button removes it. Exercise suggestions come from the client's programs. A BMI calculator runs in the browser only |
| Trainer link | [853–933](public/js/client-dashboard.js#L853-L933) | Join or switch trainer with live code lookup |
| `loadDashboard` | [937–973](public/js/client-dashboard.js#L937-L973) | Loads dashboard + PRs, then renders every section |
| Account & prompts | [975–1217](public/js/client-dashboard.js#L975-L1217) | Change username/password; **forces a password change** prompt when `must_change_password` is set; a monthly body-weight check-in prompt |

**Accessibility touches to mention:** `aria-label`s, `role="progressbar"`, keyboard support on cards, `prefers-reduced-motion` respected, `<dialog>` for focus handling.

---

## 14. Frontend: progress tracker charts

[public/js/progress-tracker.js](public/js/progress-tracker.js) is **one reusable component** used by both the client (editable) and the trainer (`readOnly: true`, [trainer-dashboard.js line 558](public/js/trainer-dashboard.js#L558)).

- **PR logic** — [lines 1–74](public/js/progress-tracker.js#L1-L74):
  - Workout PRs are tracked against the numeric rep target prescribed for each exercise; a set is not counted as a separate PR for every rep count.
  - `prMilestones` builds the PR-over-time line (one point each time the record improved).
  - `estimatedOneRepMax` uses the **Epley formula**: `weight × (1 + reps / 30)`.
- **`renderLineChart`** — [lines 76–240](public/js/progress-tracker.js#L76-L240): a hand-written **SVG chart** (no chart library). It sizes itself to the container, picks round axis steps (`niceStep`), and supports hover, tap and **arrow keys** to read values.
- **`mountProgressTracker`** — [lines 242–463](public/js/progress-tracker.js#L242-L463): returns `{ update(data), render() }`. The page passes in data and the component draws itself. Like the dashboards, it uses event delegation for its buttons.
  - Hand-logged lifts get a "logged" tag and a "Manually logged lifts" list.
  - Each item in that list has a Delete button. The client dashboard handles it through the `onDeleteRecord` option; the read-only trainer view doesn't show the button.

---

## 15. Frontend: admin panel

[public/js/admin.js](public/js/admin.js) + [public/js/admin-charts.js](public/js/admin-charts.js).

- **Tabs with lazy loading** — [admin.js lines 64–87](public/js/admin.js#L64-L87): `tabLoaders` maps each tab to its load function, so data is only fetched when you open that tab.
- **Analytics** — [lines 89–262](public/js/admin.js#L89-L262): stat tiles, weekly sessions/volume, top workouts and exercises, trainer and client activity, strength trend for a chosen exercise. The period selector switches between 7, 30, 90 and 365 days.
- **Users** — [lines 264–545](public/js/admin.js#L264-L545): search and filter, create/edit form, user detail view (a client's trainer, assignments and sessions; a trainer's clients and programs), reset password, deactivate, delete.
- **Programs, assignments, exercises, workout log** — [lines 547–761](public/js/admin.js#L547-L761). Admins **moderate** this content (activate/deactivate, transfer to another trainer, delete) but don't author it.
- **One global click router** — [lines 763–816](public/js/admin.js#L763-L816): a single `document` listener reads `data-action` and calls the matching function from an `actions` object. This is event delegation applied to the whole page.

**admin-charts.js** — reusable SVG bar, horizontal-bar and line charts with a shared tooltip. A `ResizeObserver` ([lines 4–18](public/js/admin-charts.js#L4-L18)) redraws charts when their container changes size.

The server-side safety rules the admin UI relies on are in [controllers/adminController.js](controllers/adminController.js) (see section 8).

---

## 16. Tests

Run with `npm test` (Node's built-in `node:test` runner, no extra library). **Current result: 40 pass, 1 skipped** (the database test, when no database is running).

| File | What it checks |
|---|---|
| [authController.test.js](tests/authController.test.js) | Registration rules; login sets an httpOnly cookie with no token in the body; 10 failed logins → 429; logout clears the cookie |
| [authMiddleware.test.js](tests/authMiddleware.test.js) | Cookie and Bearer sign-in; no token → 401; form-encoded change with cookie → 403 (CSRF guard); body-less JSON DELETE allowed; deactivated account rejected |
| [adminController.test.js](tests/adminController.test.js) | Admins can't delete, demote or deactivate themselves; a trainer with clients can't be deleted; password length enforced |
| [feedback.test.js](tests/feedback.test.js) | A client can't post to another client's assignment; trainer access rules |
| [progress.test.js](tests/progress.test.js) | A trainer can't see another trainer's client; PR validation; hand-logged lifts merged with workout sets |
| [progressLog.test.js](tests/progressLog.test.js) | Rejects missing, invalid or future dates and negative weights |
| [rateLimit.test.js](tests/rateLimit.test.js) | Limiter blocks at the maximum, unblocks when the window ends, and resets |
| [userPersistence.test.js](tests/userPersistence.test.js) | Duplicate users are rejected. Needs a real database; **skipped automatically** when none is reachable |

**Technique:** most tests **mock** the model functions (e.g. `User.findByEmail = async () => null`) and pass fake `req`/`res` objects into controllers and middleware. That tests the logic without a database. `afterEach` puts the real functions back.

---

## 17. Running and deploying

- **Local with Docker:** `docker compose up --build` ([docker-compose.yml](docker-compose.yml)) starts two containers:
  - `db`: MySQL 8.4 that runs `schema.sql` then `seed.sql` on first start, with a healthcheck.
  - `app`: Node with `nodemon` (auto-restart on file changes). It waits for the database to be healthy before starting. Your code folder is mounted into the container.
- **Without Docker:** `npm install` then `npm run dev`. Needs a MySQL instance and a `.env` file.
- **Railway (production):** see [DEPLOYMENT.md](DEPLOYMENT.md).
  - Set `MYSQL_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `NODE_ENV=production`.
  - `CORS_ORIGINS` and `TRUST_PROXY` are optional; the defaults suit Railway.
  - The app creates its own tables on startup (section 4). Check `/health-check` afterwards.
  - The sign-in cookie is `Secure` in production, so the site must be used over HTTPS (Railway provides it).
- [Dockerfile](Dockerfile): Node 20 Alpine, `npm install`, exposes port 3002.

---

## 18. End-to-end flows to demo

**A. Trainer onboards a client**
1. Trainer signs up → `register` gives them a username and a trainer code.
2. Trainer copies the invite link `/?code=ABC-123` (trainer-dashboard.js).
3. Client opens the link → the code is pre-filled and the trainer's name appears (app.js lookup).
4. Client registers → `register` sets `trainer_id` and the sign-in cookie → the client lands on their dashboard.

**B. Trainer builds and assigns a program**
1. "+ New program" → `POST /workouts/programs` + a "Day 1" workout.
2. Type an exercise → `findOrCreateExercise` → `POST /workouts/programs/:id/exercises`.
3. Drag rows to reorder → `POST .../exercises/reorder`.
4. "Assign" → `POST /workouts/programs/:id/assign` (ownership checked, no duplicate assignments).

**C. Client logs a workout**
1. Pick a program → pick the "Up next" workout → tap exercises and log them (the draft is saved locally).
2. "Finish workout" → `POST /client/sessions` → `createSession` validates every id → `WorkoutSession.createSession` saves in **one transaction** and moves the assignment to `in_progress`.
3. The dashboard reloads → XP, level and badges are recalculated → celebration screen.

**D. Client logs a PR outside a workout**
1. In Progress, fill in "Log a lift" (e.g. Back Squat, 140 kg × 1) → `POST /client/prs`.
2. The PR chart and rep-max table update, and the lift appears under "Manually logged lifts" with a Delete button.
3. The trainer sees it too in their Progress tab for that client.

**E. Feedback loop**
Client opens Feedback on a program → sends a message → the trainer sees an unread badge → opening the thread marks it read → the trainer replies.

---

## 19. Questions you might be asked

**How are passwords stored?** As bcrypt hashes with a random salt and cost factor 10. The real password is never stored. Even trainer-generated passwords are shown once and then only kept as a hash.

**How does login work?** The server signs a JWT containing the user id and role (valid 8 hours) and puts it in an **httpOnly, SameSite=Strict cookie**. The browser sends it automatically; page JavaScript can't read it. The server checks the signature **and** re-loads the user on every request, so deactivating an account takes effect immediately.

**Why a cookie instead of localStorage?** Anything in `localStorage` can be read by any script on the page, so one XSS bug could steal the token. An httpOnly cookie can't be read by scripts at all.

**Doesn't a cookie make CSRF possible?** It would, so there are two defences:
- **SameSite=Strict:** the browser doesn't send the cookie on requests that start on other sites.
- **JSON-only changes:** the server rejects cookie-authenticated changes that aren't JSON. A cross-site HTML form can't send JSON.

**What stops password guessing?** After 10 failed attempts for one email from one address (or 50 from one address overall) in 15 minutes, login returns 429 until the window passes.

**How do you stop a trainer from seeing another trainer's data?** Every trainer query includes `AND trainer_id = ?` with the logged-in trainer's id, and `findOwnedProgram` guards the program builder. If something isn't theirs, it returns 404.

**How do you prevent SQL injection?** Every query uses parameterized `?` placeholders through `mysql2`.

**How do you prevent XSS?** All user-provided text goes through `escapeHtml` before it's inserted into the page. And even if that failed somewhere, the httpOnly cookie means the sign-in token can't be stolen.

**What happens if saving a workout fails halfway?** It's a database transaction, so everything rolls back and nothing partial is saved.

**Why no React?** The app is small enough that plain JS with a "state → render" pattern works. There's no build step and the pages load fast.

**Why does the app create its own tables?** Hosted MySQL (Railway) doesn't run init scripts, so `bootstrapDatabase` builds or upgrades the schema safely on every start.

---

## 20. Recent fixes and remaining limitations

### Fixed

| Issue | Fix |
|---|---|
| A second `app.js` in the project root was dead code | Deleted; the live script is `public/js/app.js` |
| Hand-entered PRs were saved but never shown, and there was no form to enter them | `liftsForClient` merges them in; added the "Log a lift" form and wired up Delete |
| Four unused tables (`workout_program_comments`, `assignment_comments`, `workout_completion_logs`, `subscriptions`) | Removed from `schema.sql`. The seed's completion logs became `workout_session_exercises` rows, so the demo history still shows exercises |
| Unused helpers (`createPlanWithExercises`, `listUsers`, `countUnreadForTrainer`, `updateExerciseByAdmin`) | Removed |
| `technical_writeup.md` was out of date | Rewritten to match the code |
| Token stored in `localStorage` | Moved to an httpOnly, SameSite=Strict cookie, plus a CSRF guard and a logout endpoint |
| CORS open to every site | Closed by default; opt in with `CORS_ORIGINS` |
| JWT secret fell back to `"dev-secret"` | Production uses a random secret if none is set; `dev-secret` is development-only |
| No login rate limit | 10 failures per email+IP, 50 per IP, per 15 minutes → 429 |
| Admin logic written inside the route file | Moved to `controllers/adminController.js` |
| Light tests; the database test failed without a database | 17 new tests; the database test skips itself when there's no database |

### Remaining limitations (good "next steps" for the presentation)

- **Rate-limit counts live in memory**, so they reset on restart and aren't shared between multiple servers. A shared store like Redis would fix both.
- **No `JWT_SECRET` in production = everyone is signed out on each restart.** It's secure, but set the variable.
- **Old databases** may still contain the four removed tables. Nothing uses them, so they can be dropped by hand.
- **Schema changes** are applied by startup code rather than a migration tool such as Knex or Flyway.
- **Browser behaviour** is checked by hand and through the API, not by automated browser tests.
