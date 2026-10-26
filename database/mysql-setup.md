# MySQL setup with Docker Compose

1. Copy `.env.example` to `.env` if you want to customize the defaults.
2. Start the stack with:

```bash
docker compose up --build
```

3. MySQL starts automatically with the schema and seed data from `database/schema.sql` and `database/seed.sql`.
4. The app connects to the database service named `db` inside Compose.

If you need to reset the database, remove the Compose volumes and start again:

```bash
docker compose down -v
docker compose up --build
```

Use this if MySQL reports missing system tables or a version-upgrade error when
starting the container.
