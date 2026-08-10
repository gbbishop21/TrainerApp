# Deployment Notes

## Docker-first deployment

For local development and repeatable environments, run the app with Docker Compose:

```bash
docker compose up --build
```

## Environment variables

Set the following values before deploying:

- PORT
- JWT_SECRET
- DB_HOST
- DB_PORT
- DB_USER
- DB_PASSWORD
- DB_NAME

## Production checklist

- Replace the development JWT secret with a strong secret.
- Enable HTTPS in your hosting provider.
- Add proper logging and monitoring.
- Restrict CORS to trusted origins.
- Use managed database storage or persistent Docker volumes for MySQL.
- Override the Compose defaults before production.

## Suggested start command

```bash
docker compose up --build
```
