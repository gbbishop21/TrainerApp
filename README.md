# Trainer Management System

This project is being built in phases following the requested architecture.

## Docker workflow

The app now runs with Docker Compose. Start the API and MySQL with:

```bash
docker compose up --build
```

Copy `.env.example` to `.env` before first run if you want to override the defaults.

## Current phase

Phase 3: Express server, database connection configuration, middleware, and app bootstrap.

## Structure

- server.js: Express app bootstrap and startup entrypoint
- app.js: browser-side login/register page script
- config/database.js: MySQL connection setup
- middleware/errorHandler.js: centralized error response handling
- routes/index.js: base routing

## Next step

Phase 4 will add authentication, registration, login, JWT handling, and protected routes.
