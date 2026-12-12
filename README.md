# Trainer Management System

This project is being built as a multi-role fitness platform with three distinct
experiences:

- Client dashboard for viewing assigned programs, workout progress, and growth data.
- Trainer dashboard for managing assigned clients, building programs, and tracking completion.
- Admin control center for global user, program, exercise, and assignment management.

## Demo accounts

To try the app as a trainer, client, or administrator, see
[DEMO_ACCOUNTS.md](DEMO_ACCOUNTS.md).

> **These logins are for the local version of the application only** (running on your own computer at http://localhost:3002). They do not exist on the live (deployed) web application and will not work there.

Quick start after `docker compose up --build`:

| Role | Email | Password |
|---|---|---|
| Trainer | `alex@example.com` | `Demo1234` |
| Client | `morgan@example.com` | `Demo1234` |
| Admin | `admin@example.com` | `ChangeMe123` |

## Docker workflow

The app runs with Docker Compose. Start the API and MySQL with:

```bash
docker compose up --build
```

Copy `.env.example` to `.env` before first run if you want to override the defaults.

If MySQL fails to start with a message about system tables, remove the Compose
volume and start again:

```bash
docker compose down -v
docker compose up --build
```

This resets the local database container state. It is usually required after a
MySQL major-version change or if a previous run left the volume in a bad state.

## Product plan

### 1. Client view

The client view should answer three questions immediately: what I need to do, how I am progressing, and what my trainer wants me to see next.

Required sections:

- Active workout programs with status, due dates, and completion state.
- Exercise lists for each assigned program.
- Progress history with weight, body fat, notes, and trend summaries.
- Trainer feedback and any comments attached to workouts or programs.
- Growth signals such as recent activity, streaks, and next recommended actions.

API contract:

- `GET /client/dashboard` returns the complete client summary.
- `GET /client/assignments` returns the client-visible assignments.
- `GET /client/progress` returns progress history.
- `POST /client/progress` creates a new progress entry.
- Future: comment and workout-completion endpoints when client feedback is added.

### 2. Trainer view

The trainer view should act as the operating workspace for assigned clients.

Required sections:

- Client list filtered to the logged-in trainer.
- Client detail drawer or page with assigned programs, progress, and notes.
- Workout program builder with title, notes, status, and exercise attachment.
- Assignment panel for scheduling a program to a client.
- Completion and engagement tracking for each client.
- Comment or feedback history for workouts and programs.

API contract:

- `GET /trainer/dashboard`
- `GET /trainer/clients`
- `POST /trainer/clients`
- `GET /trainer/clients/:id`
- `PUT /trainer/clients/:id`
- `DELETE /trainer/clients/:id`
- `GET /workouts/programs`
- `POST /workouts/programs`
- `GET /workouts/programs/:id`
- `PUT /workouts/programs/:id`
- `DELETE /workouts/programs/:id`
- `POST /workouts/programs/:id/exercises`
- `POST /workouts/programs/:id/assign`
- `GET /workouts/assignments`

### 3. Admin control center

The admin panel should be the master panel for the full system.

Required sections:

- User management across all roles.
- Global workout program management.
- Full exercise library management.
- Assignment oversight and re-assignment.
- Progress and history monitoring.
- Future subscription and billing management.

API contract:

- `GET /admin/dashboard`
- `GET /admin/users`
- `POST /admin/users`
- `GET /admin/users/:id`
- `PUT /admin/users/:id`
- `PUT /admin/users/:id/password`
- `GET /admin/programs`
- `POST /admin/programs`
- `PUT /admin/programs/:id`
- `DELETE /admin/programs/:id`
- `GET /admin/assignments`
- `POST /admin/assignments`
- `PUT /admin/assignments/:id`
- `DELETE /admin/assignments/:id`
- `GET /admin/exercises`
- `POST /admin/exercises`
- `PUT /admin/exercises/:id`
- `DELETE /admin/exercises/:id`

## Button wiring checklist

The current frontend already contains several buttons and form handlers that need matching backend behavior.

- Admin user form: create, edit, and password reset should keep calling the admin user endpoints.
- Admin workout plan form: create and update should use the program endpoints.
- Admin assignment edit form: needs a real `PUT /admin/assignments/:id` endpoint so edits persist.
- Admin exercise builder: should continue using exercise create and program exercise attach endpoints.
- Trainer dashboard actions: should load client detail, create/update clients, and manage program assignment.
- Client dashboard actions: should display assignments and progress, and submit progress updates.

## Delivery order

1. Finish the missing admin CRUD endpoints that the current UI expects.
2. Build the client dashboard rendering and client progress workflow.
3. Expand the trainer dashboard into a real client/program management workspace.
4. Normalize all dashboard API response shapes so the frontend can render them consistently.
5. Add automated tests for role access, assignments, progress logging, and admin edits.

## Structure

- `server.js`: Express app bootstrap and startup entrypoint.
- `public/js/app.js`: browser-side login/register page script.
- `config/database.js`: MySQL connection setup.
- `middleware/errorHandler.js`: centralized error response handling.
- `routes/index.js`: base routing.

## Current status

The backend already has the core authentication, trainer, client, workout, and admin route skeletons. The next implementation pass should focus on filling the missing CRUD coverage and wiring the existing buttons to the proper APIs.
