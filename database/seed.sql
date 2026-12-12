USE trainer_management;

INSERT INTO users (username, name, email, password, role, trainer_id, is_admin, is_active) VALUES
  ('admin', 'System Admin', 'admin@example.com', '$2a$10$dummyhashforseed', 'admin', NULL, 1, 1),
  ('alextrainer', 'Alex Trainer', 'alex@example.com', '$2a$10$vNjzQDma072ekm7D66UD8uSNS0CRy9zARLu4GAh1sL1ju98aFPMQu', 'trainer', NULL, 0, 1),
  ('jamieclient', 'Jamie Client', 'jamie@example.com', '$2a$10$vNjzQDma072ekm7D66UD8uSNS0CRy9zARLu4GAh1sL1ju98aFPMQu', 'client', 2, 0, 1),
  ('morganclient', 'Morgan Lee', 'morgan@example.com', '$2a$10$vNjzQDma072ekm7D66UD8uSNS0CRy9zARLu4GAh1sL1ju98aFPMQu', 'client', 2, 0, 1),
  ('taylorclient', 'Taylor Brooks', 'taylor@example.com', '$2a$10$vNjzQDma072ekm7D66UD8uSNS0CRy9zARLu4GAh1sL1ju98aFPMQu', 'client', 2, 0, 1),
  ('rileyclient', 'Riley Patel', 'riley@example.com', '$2a$10$vNjzQDma072ekm7D66UD8uSNS0CRy9zARLu4GAh1sL1ju98aFPMQu', 'client', 2, 0, 1);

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
  (3, 1, 2, '2026-08-15', 'assigned', 'Start with 3 sessions per week'),
  (4, 1, 2, '2026-08-22', 'in_progress', 'Prioritize consistent form and two strength sessions per week'),
  (5, 1, 2, '2026-08-29', 'assigned', 'Begin with light weights and add load gradually'),
  (6, 1, 2, '2026-08-20', 'completed', 'Completed the introductory strength cycle');

INSERT INTO progress_logs (client_id, log_date, weight_kg, body_fat_pct, notes) VALUES
  (3, '2026-07-30', 68.50, 22.10, 'Energy improved after first week'),
  (3, '2026-08-06', 68.10, 21.90, 'Completed all three planned sessions'),
  (4, '2026-08-01', 82.40, 25.60, 'Baseline assessment'),
  (4, '2026-08-08', 81.70, 25.10, 'Improved squat depth and recovery'),
  (5, '2026-08-03', 61.20, 28.40, 'Baseline assessment'),
  (6, '2026-07-25', 74.80, 20.30, 'Baseline assessment'),
  (6, '2026-08-08', 73.90, 19.80, 'Finished the introductory cycle');

INSERT INTO progress_logs (client_id, log_date, weight_kg, body_fat_pct, notes) VALUES
  (4, '2026-08-15', 81.30, 24.90, 'Recovery and energy are trending up'),
  (4, '2026-08-29', 80.90, 24.40, 'Consistent training and meal plan'),
  (4, '2026-09-12', 80.60, 24.00, 'Waist measurement is down while strength is improving'),
  (4, '2026-09-26', 80.40, 23.70, 'Maintained weight through a busy week'),
  (4, '2026-10-10', 80.10, 23.30, 'Feeling leaner and stronger'),
  (4, '2026-10-24', 79.80, 22.90, 'October check-in: steady progress');

INSERT INTO workout_sessions (client_id, assignment_id, workout_id, workout_name, session_date, notes) VALUES
  (4, 2, 1, 'Workout A', '2026-08-04', 'Completed all planned exercises with steady pace'),
  (4, 2, 1, 'Workout A', '2026-08-11', 'Felt stronger on squats and finished without modifications');

INSERT INTO workout_session_exercises
  (session_id, program_exercise_id, exercise_name, target_sets, target_reps, note)
VALUES
  (1, 1, 'Squat', 3, '10', 'Completed 3 sets of 10 squats'),
  (1, 2, 'Push Up', 3, '12', 'Completed 3 sets of 12 push ups'),
  (2, 1, 'Squat', 3, '10', 'Completed 3 sets of 10 squats with improved depth'),
  (2, 2, 'Push Up', 3, '12', 'Completed 3 sets of 12 push ups');

INSERT INTO feedback (assignment_id, author_id, message, is_read, created_at) VALUES
  (2, 4, 'The workouts are going well. I completed both sessions this week and am feeling more confident with my squat form.', 0, '2026-08-11 18:35:00'),
  (2, 4, 'Could we review the weight targets before my next session? The current pace feels manageable.', 0, '2026-08-11 18:37:00');
