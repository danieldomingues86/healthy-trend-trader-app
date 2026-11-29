-- 047_market_readings.sql
-- Minha Leitura de Mercado: carta pessoal e compromisso operacional do trader

CREATE TABLE IF NOT EXISTS app.market_readings (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app.app_users(id) ON DELETE CASCADE,
  reading_date date NOT NULL DEFAULT CURRENT_DATE,
  reading_time time NOT NULL DEFAULT CURRENT_TIME,
  title text NOT NULL DEFAULT 'Leitura de Mercado',
  market_scenario text NOT NULL DEFAULT '',
  volatility_instability text NOT NULL DEFAULT '',
  behavior_posture text NOT NULL DEFAULT '',
  avoid_actions text NOT NULL DEFAULT '',
  return_conditions text NOT NULL DEFAULT '',
  free_letter text NOT NULL DEFAULT '',
  operational_commitment text NOT NULL DEFAULT 'OPERATE_NORMALLY',
  operational_commitment_custom text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS market_readings_user_date_idx
  ON app.market_readings(user_id, reading_date DESC, created_at DESC);
