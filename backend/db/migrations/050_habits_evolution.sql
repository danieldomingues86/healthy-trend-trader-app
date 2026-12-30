-- Additive evolution for Healthy Trend Trader Habits ("Caminho do Mestre")
-- Preserves 100% of existing habits, check-ins, and ignored days.

ALTER TABLE app.habits
  DROP CONSTRAINT IF EXISTS habits_category_check;

ALTER TABLE app.habits
  ADD CONSTRAINT habits_category_check
  CHECK (category IN (
    'health', 'exercise', 'sleep', 'food', 'study', 'mind',
    'finance', 'fun', 'process', 'relationships', 'personal_dev', 'other'
  ));

ALTER TABLE app.habits
  ADD COLUMN IF NOT EXISTS start_date date;

ALTER TABLE app.habits
  ADD COLUMN IF NOT EXISTS archived_at date;

ALTER TABLE app.habits
  ADD COLUMN IF NOT EXISTS frequency_type text NOT NULL DEFAULT 'daily';

ALTER TABLE app.habits
  DROP CONSTRAINT IF EXISTS habits_frequency_type_check;

ALTER TABLE app.habits
  ADD CONSTRAINT habits_frequency_type_check
  CHECK (frequency_type IN ('daily', 'weekdays', 'custom_days'));

ALTER TABLE app.habits
  ADD COLUMN IF NOT EXISTS frequency_days smallint[];

ALTER TABLE app.habits
  ADD COLUMN IF NOT EXISTS frequency_history jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Backfill start_date safely so no historical check-in becomes "before habit creation"
UPDATE app.habits h
SET start_date = LEAST(
  (h.created_at AT TIME ZONE 'America/Sao_Paulo')::date,
  COALESCE(
    (SELECT MIN(c.checkin_date) FROM app.habit_checkins c WHERE c.user_id = h.user_id AND c.habit_id = h.id),
    (h.created_at AT TIME ZONE 'America/Sao_Paulo')::date
  )
)
WHERE h.start_date IS NULL;

ALTER TABLE app.habits
  ALTER COLUMN start_date SET DEFAULT CURRENT_DATE,
  ALTER COLUMN start_date SET NOT NULL;

-- Backfill frequency_history with the initial daily schedule at start_date
UPDATE app.habits h
SET frequency_history = jsonb_build_array(
  jsonb_build_object(
    'effectiveFrom', h.start_date::text,
    'frequencyType', h.frequency_type,
    'frequencyDays', CASE WHEN h.frequency_days IS NULL THEN NULL ELSE to_jsonb(h.frequency_days) END
  )
)
WHERE h.frequency_history = '[]'::jsonb OR jsonb_array_length(h.frequency_history) = 0;

-- Allow per-cell 'ignored' status in addition to 'done' and 'skipped'
ALTER TABLE app.habit_checkins
  DROP CONSTRAINT IF EXISTS habit_checkins_status_check;

ALTER TABLE app.habit_checkins
  ADD CONSTRAINT habit_checkins_status_check
  CHECK (status IN ('done', 'skipped', 'ignored'));

CREATE INDEX IF NOT EXISTS habits_user_archived_idx
  ON app.habits(user_id, archived_at);
