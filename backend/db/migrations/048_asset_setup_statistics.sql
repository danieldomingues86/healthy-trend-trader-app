-- 048_asset_setup_statistics.sql
-- Base persistente de estatísticas históricas agregadas por ativo, setup e regime de mercado.
-- Projetada para leitura instantânea pelo Radar de Oportunidades e pela tela Estatísticas dos Ativos,
-- sem execução de backtests durante a abertura de telas.

CREATE TABLE IF NOT EXISTS app.asset_setup_statistics (
  id uuid PRIMARY KEY,
  symbol text NOT NULL,
  market text NOT NULL DEFAULT 'IBOV',
  setup_key text NOT NULL,
  setup_label text NOT NULL,
  market_regime text NOT NULL DEFAULT 'ALL',
  rule_version text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING',
  total_trades integer NOT NULL DEFAULT 0 CHECK (total_trades >= 0),
  winning_trades integer NOT NULL DEFAULT 0 CHECK (winning_trades >= 0),
  losing_trades integer NOT NULL DEFAULT 0 CHECK (losing_trades >= 0),
  breakeven_trades integer NOT NULL DEFAULT 0 CHECK (breakeven_trades >= 0),
  win_rate numeric(7,4),
  avg_win_r numeric(10,4),
  avg_loss_r numeric(10,4),
  expectancy_r numeric(10,4),
  profit_factor numeric(10,4),
  total_r numeric(12,4),
  max_drawdown_r numeric(10,4),
  confidence_level text NOT NULL DEFAULT 'INSUFFICIENT',
  period_start date,
  period_end date,
  last_candle_date date,
  bars_analyzed integer NOT NULL DEFAULT 0 CHECK (bars_analyzed >= 0),
  calculated_at timestamptz,
  error_message text,
  diagnostics jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT asset_setup_statistics_unique_key
    UNIQUE (symbol, setup_key, market_regime, rule_version),
  CONSTRAINT asset_setup_statistics_regime_chk
    CHECK (market_regime IN ('ALL', 'POSITIVE', 'DEFENSIVE')),
  CONSTRAINT asset_setup_statistics_status_chk
    CHECK (status IN ('PENDING', 'CALCULATED', 'STALE', 'ERROR', 'INSUFFICIENT_SAMPLE')),
  CONSTRAINT asset_setup_statistics_confidence_chk
    CHECK (confidence_level IN ('HIGH', 'MODERATE', 'LOW', 'INSUFFICIENT'))
);

CREATE INDEX IF NOT EXISTS asset_setup_statistics_lookup_idx
  ON app.asset_setup_statistics (symbol, setup_key, market_regime, rule_version);

CREATE INDEX IF NOT EXISTS asset_setup_statistics_symbol_regime_idx
  ON app.asset_setup_statistics (symbol, market_regime);

CREATE INDEX IF NOT EXISTS asset_setup_statistics_regime_status_idx
  ON app.asset_setup_statistics (market_regime, status, total_trades DESC);

CREATE INDEX IF NOT EXISTS asset_setup_statistics_stale_idx
  ON app.asset_setup_statistics (status, last_candle_date);
