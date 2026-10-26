-- Adds manually logged personal records for the progress tracker.
-- Run once against an existing database: mysql trainer_management < this file

USE trainer_management;

CREATE TABLE IF NOT EXISTS personal_records (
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
