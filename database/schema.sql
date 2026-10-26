CREATE DATABASE IF NOT EXISTS trainer_management
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE trainer_management;

CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(100) NOT NULL,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('trainer', 'client', 'admin') NOT NULL,
  trainer_id BIGINT UNSIGNED NULL,
  trainer_code VARCHAR(12) NULL,
  is_admin TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  weight_unit ENUM('kg', 'lb') NOT NULL DEFAULT 'kg',
  goal_weight_kg DECIMAL(6,2) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_trainer_code (trainer_code),
  KEY idx_users_role (role),
  KEY idx_users_trainer_id (trainer_id),
  CONSTRAINT fk_users_trainer
    FOREIGN KEY (trainer_id) REFERENCES users(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE exercises (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  category VARCHAR(100) NULL,
  equipment VARCHAR(100) NULL,
  difficulty ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'beginner',
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_exercises_category (category),
  KEY idx_exercises_difficulty (difficulty),
  CONSTRAINT fk_exercises_created_by
    FOREIGN KEY (created_by) REFERENCES users(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE workout_programs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  trainer_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  is_shared TINYINT(1) NOT NULL DEFAULT 0,
  copied_from_program_id BIGINT UNSIGNED NULL,
  copied_from_trainer_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_workout_programs_trainer (trainer_id),
  CONSTRAINT fk_workout_programs_trainer
    FOREIGN KEY (trainer_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_workout_programs_copied_program
    FOREIGN KEY (copied_from_program_id) REFERENCES workout_programs(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT fk_workout_programs_copied_trainer
    FOREIGN KEY (copied_from_trainer_id) REFERENCES users(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE program_workouts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  workout_program_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(150) NOT NULL,
  order_index INT UNSIGNED NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_program_workouts_program (workout_program_id),
  CONSTRAINT fk_program_workouts_program
    FOREIGN KEY (workout_program_id) REFERENCES workout_programs(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE workout_program_exercises (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  workout_program_id BIGINT UNSIGNED NOT NULL,
  workout_id BIGINT UNSIGNED NULL,
  exercise_id BIGINT UNSIGNED NOT NULL,
  order_index INT UNSIGNED NOT NULL DEFAULT 1,
  sets INT UNSIGNED NOT NULL DEFAULT 3,
  reps VARCHAR(50) NOT NULL DEFAULT '10',
  target_weight_kg DECIMAL(6,2) NULL,
  duration_minutes INT UNSIGNED NULL,
  rest_seconds INT UNSIGNED NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_workout_program_order (workout_program_id, order_index),
  KEY idx_workout_program_exercises_program (workout_program_id),
  KEY idx_workout_program_exercises_exercise (exercise_id),
  KEY idx_workout_program_exercises_workout (workout_id),
  CONSTRAINT fk_program_exercises_program
    FOREIGN KEY (workout_program_id) REFERENCES workout_programs(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_program_exercises_workout
    FOREIGN KEY (workout_id) REFERENCES program_workouts(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_program_exercises_exercise
    FOREIGN KEY (exercise_id) REFERENCES exercises(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE client_workout_assignments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  client_id BIGINT UNSIGNED NOT NULL,
  workout_program_id BIGINT UNSIGNED NOT NULL,
  assigned_by BIGINT UNSIGNED NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  due_date DATE NULL,
  status ENUM('assigned', 'in_progress', 'completed', 'paused') NOT NULL DEFAULT 'assigned',
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_client_assignments_client (client_id),
  KEY idx_client_assignments_program (workout_program_id),
  KEY idx_client_assignments_assigned_by (assigned_by),
  CONSTRAINT fk_client_assignments_client
    FOREIGN KEY (client_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_client_assignments_program
    FOREIGN KEY (workout_program_id) REFERENCES workout_programs(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_client_assignments_assigned_by
    FOREIGN KEY (assigned_by) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE feedback (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  assignment_id BIGINT UNSIGNED NOT NULL,
  author_id BIGINT UNSIGNED NOT NULL,
  reply_to_id BIGINT UNSIGNED NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_feedback_assignment (assignment_id),
  KEY idx_feedback_author (author_id),
  CONSTRAINT fk_feedback_assignment
    FOREIGN KEY (assignment_id) REFERENCES client_workout_assignments(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_feedback_author
    FOREIGN KEY (author_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_feedback_reply_to
    FOREIGN KEY (reply_to_id) REFERENCES feedback(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE workout_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  client_id BIGINT UNSIGNED NOT NULL,
  assignment_id BIGINT UNSIGNED NOT NULL,
  workout_id BIGINT UNSIGNED NULL,
  workout_name VARCHAR(150) NOT NULL,
  session_date DATE NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_workout_sessions_client (client_id),
  KEY idx_workout_sessions_assignment (assignment_id),
  CONSTRAINT fk_workout_sessions_client
    FOREIGN KEY (client_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_workout_sessions_assignment
    FOREIGN KEY (assignment_id) REFERENCES client_workout_assignments(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_workout_sessions_workout
    FOREIGN KEY (workout_id) REFERENCES program_workouts(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE workout_session_exercises (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_id BIGINT UNSIGNED NOT NULL,
  program_exercise_id BIGINT UNSIGNED NULL,
  exercise_name VARCHAR(150) NOT NULL,
  target_sets INT UNSIGNED NULL,
  target_reps VARCHAR(50) NULL,
  target_weight_kg DECIMAL(6,2) NULL,
  note TEXT NULL,
  PRIMARY KEY (id),
  KEY idx_session_exercises_session (session_id),
  CONSTRAINT fk_session_exercises_session
    FOREIGN KEY (session_id) REFERENCES workout_sessions(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_session_exercises_program_exercise
    FOREIGN KEY (program_exercise_id) REFERENCES workout_program_exercises(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE workout_session_sets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_id BIGINT UNSIGNED NOT NULL,
  program_exercise_id BIGINT UNSIGNED NULL,
  exercise_name VARCHAR(150) NOT NULL,
  set_number INT UNSIGNED NOT NULL,
  target_reps VARCHAR(50) NULL,
  target_weight_kg DECIMAL(6,2) NULL,
  reps INT UNSIGNED NULL,
  weight_kg DECIMAL(6,2) NULL,
  PRIMARY KEY (id),
  KEY idx_session_sets_session (session_id),
  CONSTRAINT fk_session_sets_session
    FOREIGN KEY (session_id) REFERENCES workout_sessions(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_session_sets_program_exercise
    FOREIGN KEY (program_exercise_id) REFERENCES workout_program_exercises(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE progress_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  client_id BIGINT UNSIGNED NOT NULL,
  log_date DATE NOT NULL,
  weight_kg DECIMAL(5,2) NULL,
  body_fat_pct DECIMAL(5,2) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_progress_logs_client (client_id),
  KEY idx_progress_logs_date (log_date),
  CONSTRAINT fk_progress_logs_client
    FOREIGN KEY (client_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lifts a client records by hand (e.g. a max-out day). PRs are also derived
-- from logged workout sets, so this table only holds the extra entries.
CREATE TABLE personal_records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  client_id BIGINT UNSIGNED NOT NULL,
  exercise_name VARCHAR(150) NOT NULL,
  reps INT UNSIGNED NOT NULL,
  weight_kg DECIMAL(6,2) NOT NULL,
  record_date DATE NOT NULL,
  notes VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_personal_records_client (client_id, record_date),
  CONSTRAINT fk_personal_records_client
    FOREIGN KEY (client_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE workout_program_comments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  workout_program_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_program_comments_program (workout_program_id),
  KEY idx_program_comments_user (user_id),
  CONSTRAINT fk_program_comments_program
    FOREIGN KEY (workout_program_id) REFERENCES workout_programs(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_program_comments_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE assignment_comments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  assignment_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_assignment_comments_assignment (assignment_id),
  KEY idx_assignment_comments_user (user_id),
  CONSTRAINT fk_assignment_comments_assignment
    FOREIGN KEY (assignment_id) REFERENCES client_workout_assignments(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_assignment_comments_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE workout_completion_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  assignment_id BIGINT UNSIGNED NOT NULL,
  workout_program_exercise_id BIGINT UNSIGNED NULL,
  completed_by BIGINT UNSIGNED NOT NULL,
  status ENUM('completed', 'skipped', 'partial') NOT NULL DEFAULT 'completed',
  completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_completion_logs_assignment (assignment_id),
  KEY idx_completion_logs_exercise (workout_program_exercise_id),
  KEY idx_completion_logs_completed_by (completed_by),
  CONSTRAINT fk_completion_logs_assignment
    FOREIGN KEY (assignment_id) REFERENCES client_workout_assignments(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_completion_logs_exercise
    FOREIGN KEY (workout_program_exercise_id) REFERENCES workout_program_exercises(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT fk_completion_logs_completed_by
    FOREIGN KEY (completed_by) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE subscriptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  plan_name VARCHAR(120) NOT NULL,
  status ENUM('trial', 'active', 'past_due', 'canceled') NOT NULL DEFAULT 'trial',
  starts_at DATE NULL,
  ends_at DATE NULL,
  stripe_customer_id VARCHAR(255) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_subscriptions_user (user_id),
  KEY idx_subscriptions_status (status),
  CONSTRAINT fk_subscriptions_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
