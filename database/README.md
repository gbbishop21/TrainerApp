# Phase 2: Database design

## What we are building

This phase introduces the data model for the trainer/client platform. The design is intentionally normalized so trainer and client records can share the same authentication table while still preserving clear ownership and role-based access.

## Why these tables exist

- users: one authentication table for both trainers and clients, which keeps login and authorization simple and future-proof.
- exercises: a reusable exercise library that trainers can build and reuse across workout programs.
- workout_programs: template-based workout plans created by trainers.
- workout_program_exercises: a join table that keeps each workout program flexible without duplicating exercise data.
- client_workout_assignments: links clients to specific workout plans so a trainer can manage assignments without mixing client and trainer data.
- progress_logs: stores client progress history separately so it can grow independently from workout templates.

## Relationships

- One trainer can manage many clients through the users.trainer_id relationship.
- One trainer can create many workout programs.
- Each workout program can contain many exercises through workout_program_exercises.
- Each client can receive many assignments, and each assignment references one workout program.
- Each client can have many progress logs.

## ERD

```mermaid
erDiagram
    users ||--o{ users : manages
    users ||--o{ workout_programs : creates
    users ||--o{ client_workout_assignments : receives
    users ||--o{ progress_logs : records
    workout_programs ||--o{ workout_program_exercises : contains
    exercises ||--o{ workout_program_exercises : appears_in
    workout_programs ||--o{ client_workout_assignments : assigned_to
```

## How to test

1. Create a MySQL database.
2. Run the SQL in schema.sql.
3. Verify the tables exist and the foreign keys are present.
4. Insert a trainer user and a client user to confirm the trainer relationship works.
