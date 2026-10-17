USE trainer_management;

INSERT INTO users (username, name, email, password, role, trainer_id, is_admin, is_active) VALUES
  ('admin', 'System Admin', 'admin@example.com', '$2a$10$dummyhashforseed', 'admin', NULL, 1, 1),
  ('alextrainer', 'Alex Trainer', 'alex@example.com', '$2a$10$dummyhashforseed', 'trainer', NULL, 0, 1),
  ('jamieclient', 'Jamie Client', 'jamie@example.com', '$2a$10$dummyhashforseed', 'client', 2, 0, 1);

INSERT INTO exercises (name, description, category, equipment, difficulty, created_by) VALUES
  ('Squat', 'Barbell squat', 'Lower Body', 'Barbell', 'intermediate', 2),
  ('Push Up', 'Bodyweight chest press', 'Upper Body', 'Bodyweight', 'beginner', 2);

INSERT INTO workout_programs (trainer_id, title, description, is_active) VALUES
  (2, 'Beginner Strength', 'Simple full-body plan for new clients', 1);

INSERT INTO program_workouts (workout_program_id, name, order_index) VALUES
  (1, 'Workout A', 1);

INSERT INTO workout_program_exercises (workout_program_id, workout_id, exercise_id, order_index, sets, reps, notes) VALUES
  (1, 1, 1, 1, 3, '10', 'Focus on form'),
  (1, 1, 2, 2, 3, '12', 'Controlled tempo');

INSERT INTO client_workout_assignments (client_id, workout_program_id, assigned_by, due_date, status, notes) VALUES
  (3, 1, 2, '2026-08-15', 'assigned', 'Start with 3 sessions per week');

INSERT INTO progress_logs (client_id, log_date, weight_kg, body_fat_pct, notes) VALUES
  (3, '2026-07-30', 68.50, 22.10, 'Energy improved after first week');
