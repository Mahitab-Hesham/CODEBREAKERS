-- Non-destructive additive migration for student educational background & programming experience fields.
-- Preserves all existing user accounts, columns, RLS policies, and student progress rows.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS educational_background VARCHAR(64),
  ADD COLUMN IF NOT EXISTS other_background VARCHAR(160),
  ADD COLUMN IF NOT EXISTS programming_experience VARCHAR(64),
  ADD COLUMN IF NOT EXISTS previously_studied_topics JSONB NOT NULL DEFAULT '[]'::jsonb;
