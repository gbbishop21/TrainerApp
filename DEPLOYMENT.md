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
   | `NODE_ENV` | `production` (also marks the sign-in cookie `Secure`, so it is only sent over HTTPS) |
   | `CORS_ORIGINS` | optional: comma-separated list of *other* sites allowed to call the API. Leave unset; the dashboards are served by the app itself |
   | `TRUST_PROXY` | optional: proxy hops in front of the app. Defaults to `1` in production (correct for Railway) so the login rate limit sees real visitor IPs |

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

- Set a strong `JWT_SECRET` and `ADMIN_PASSWORD`; never use the defaults. Without
  `JWT_SECRET`, production uses a random secret per run, which is secure but signs
  everyone out on every restart or redeploy.
- Serve over HTTPS (Railway does this by default). The sign-in cookie is `Secure`
  in production, so sign-in only works over HTTPS.
- CORS is closed by default; only add trusted sites to `CORS_ORIGINS`.
- Failed sign-ins are rate-limited in memory (10 per account and address, 50 per
  address, per 15 minutes). With more than one app instance, move this to a shared
  store such as Redis.
- Use persistent storage for MySQL (Railway's MySQL service is persistent).
