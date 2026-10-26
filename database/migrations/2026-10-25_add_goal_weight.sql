-- Stores the client's target bodyweight for onboarding and monthly check-ins.
ALTER TABLE users
  ADD COLUMN goal_weight_kg DECIMAL(6,2) NULL AFTER weight_unit;
