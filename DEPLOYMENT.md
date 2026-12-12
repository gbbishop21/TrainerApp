# Deployment Notes

## Local (Docker)

```bash
docker compose up --build
```

## Railway

1. Add a **MySQL** service to the project.
2. On the **app** service, add these variables:

   | Variable | Value |
   |---|---|
   | `MYSQL_URL` | `${{MySQL.MYSQL_URL}}` (reference to the MySQL service) |
   | `JWT_SECRET` | a long random string |
   | `ADMIN_EMAIL` | the admin login email |
   | `ADMIN_PASSWORD` | the admin login password (8+ characters) |
   | `NODE_ENV` | `production` |

   `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` also work instead of `MYSQL_URL`.
3. Deploy. On startup the app waits for the database, creates any missing tables
   from `database/schema.sql`, and creates the admin account if it doesn't exist.
   Without `ADMIN_EMAIL` and `ADMIN_PASSWORD` no admin is created; there is no default login.
4. Check `https://<your-app>/health-check`. It should report `"database": "connected"`
   and `"admin_accounts": 1`. If not, the response says why.

### Locked out of the admin account?

Set `ADMIN_RESET_PASSWORD=true` (with `ADMIN_EMAIL` / `ADMIN_PASSWORD`), redeploy,
sign in, then **remove** `ADMIN_RESET_PASSWORD` so the password isn't reset on every start.

## Production checklist

- Set a strong `JWT_SECRET` and `ADMIN_PASSWORD`; never use the defaults.
- Serve over HTTPS (Railway does this by default).
- Restrict CORS to trusted origins.
- Use persistent storage for MySQL (Railway's MySQL service is persistent).
