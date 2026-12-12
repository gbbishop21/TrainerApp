# Demo Accounts

These accounts let you try the application as a trainer, a client, and the
administrator. They contain made-up test data only. **They are for local demos;
never use these passwords on a live server.**

> **These logins are for the local version of the application only** (running on your own computer at http://localhost:3002). They do not exist on the live (deployed) web application and will not work there.

## Option 1 – Fresh install (sample data from `database/seed.sql`)

Start the app with `docker compose up --build` (or see the README), then open
http://localhost:3002 and select **Sign in**.

| Role | Email | Password | What to try |
|---|---|---|---|
| Trainer | `alex@example.com` | `Demo1234` | Clients tab, Programs tab (Beginner Strength), Client progress |
| Client | `morgan@example.com` | `Demo1234` | Assigned program, workout history, bodyweight progress |
| Admin | `admin@example.com` | `ChangeMe123` | Admin Control Center: analytics, users, programs |

Other sample clients of Alex Trainer: `jamie@example.com`, `taylor@example.com`,
`riley@example.com` (password `Demo1234`).

## Option 2 – Full test database (matches the user manual screenshots)

Load `database/trainer_management_full_dump.sql` from the deliverables zip:

```bash
mysql -h 127.0.0.1 -P 3307 -u root -p < trainer_management_full_dump.sql
```

| Role | Email | Password | What to try |
|---|---|---|---|
| Trainer | `maya@demo.example.com` | `Demo1234` | Maya Joseph: 3 clients, 8-Week Strength Foundations program, feedback thread |
| Client | `andre@demo.example.com` | `Demo1234` | Andre Charles: logged workouts, personal records, bodyweight chart, feedback |
| Admin | `admin@example.com` | `ChangeMe123` | Platform analytics and user management |

Also available with password `Demo1234`: `kayla@demo.example.com`,
`ryan@demo.example.com` (clients of Maya Joseph), `trainer.demo@demo.example.com`,
`client.demo@demo.example.com`, and `admin.demo@demo.example.com`.

## Notes

- The admin account is created when the server starts. Its password comes from
  the `ADMIN_PASSWORD` environment variable; if that is not set, it is
  `ChangeMe123`. If you set `ADMIN_PASSWORD`, use that value instead.
- A trainer can also create new client logins from the **Clients** tab, and a
  new client can register with the trainer's code shown on the trainer dashboard.
