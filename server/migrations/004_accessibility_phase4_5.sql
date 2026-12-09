-- Non-destructive additive migration for CODEBREAKERS Phase 4 & Phase 5 accessibility settings.
-- Preserves all existing tables, columns, RLS policies, and student rows.
ALTER TABLE accessibility_preferences
  ADD COLUMN IF NOT EXISTS extended_preferences JSONB NOT NULL DEFAULT '{}'::jsonb;
