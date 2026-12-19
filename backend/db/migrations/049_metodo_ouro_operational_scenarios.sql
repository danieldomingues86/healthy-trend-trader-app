-- Migration 049: Método Ouro — Consolidação dos Dois Cenários Operacionais e Isolamento de Histórico Legado IFR2/FR2
-- Idempotente e 100% aditiva: NÃO apaga trades, resultados, notas ou evidências históricas.
--
-- Novos cenários operacionais oficiais:
--   - CENARIO_01_CONTRACAO_RETOMADA (Volatilidade)
--   - CENARIO_02_ROMPIMENTO_EXPANSAO (Tendência)
--
-- Dados históricos preservados:
--   - Registros com IFR2/FR2 recebem legacy_strategy_tag = 'LEGADO_IFR2' e operational_scenario = NULL
--     (nunca misturados às estatísticas dos dois cenários ativos).
--   - Registros sem classificação compatível recebem legacy_strategy_tag = 'NAO_CLASSIFICADO_LEGADO'.

DO $$
BEGIN
  -- 1. Colunas aditivas em app.trades
  ALTER TABLE app.trades
    ADD COLUMN IF NOT EXISTS operational_scenario text,
    ADD COLUMN IF NOT EXISTS legacy_strategy_tag text;

  -- Ampliar constraint de strategy_type para aceitar os novos IDs sem quebrar registros históricos
  ALTER TABLE app.trades DROP CONSTRAINT IF EXISTS trades_strategy_type_check;
  ALTER TABLE app.trades ADD CONSTRAINT trades_strategy_type_check
    CHECK (strategy_type IN (
      'CENARIO_01_CONTRACAO_RETOMADA',
      'CENARIO_02_ROMPIMENTO_EXPANSAO',
      'TREND_FOLLOWING',
      'VOLATILITY_TRADING',
      'trend_following',
      'volatility_trading'
    ));

  -- Constraint restrita em operational_scenario: apenas os 2 cenários oficiais (ou NULL para legado somente leitura)
  ALTER TABLE app.trades DROP CONSTRAINT IF EXISTS trades_operational_scenario_check;
  ALTER TABLE app.trades ADD CONSTRAINT trades_operational_scenario_check
    CHECK (operational_scenario IS NULL OR operational_scenario IN (
      'CENARIO_01_CONTRACAO_RETOMADA',
      'CENARIO_02_ROMPIMENTO_EXPANSAO'
    ));

  ALTER TABLE app.trades DROP CONSTRAINT IF EXISTS trades_legacy_strategy_tag_check;
  ALTER TABLE app.trades ADD CONSTRAINT trades_legacy_strategy_tag_check
    CHECK (legacy_strategy_tag IS NULL OR legacy_strategy_tag IN (
      'LEGADO_IFR2',
      'NAO_CLASSIFICADO_LEGADO'
    ));

  -- 2. Backfill idempotente em app.trades
  -- 2a. Identificar registros históricos ligados a IFR2/FR2 (sem apagar nenhum dado)
  UPDATE app.trades
    SET legacy_strategy_tag = 'LEGADO_IFR2',
        operational_scenario = NULL
    WHERE legacy_strategy_tag IS NULL
      AND (
        COALESCE(setup_trigger, '') ~* '(ifr\s*2|fr\s*2|volatility_swing_ifr2|rsi\s*\(?2\)?)'
        OR COALESCE(setup, '') ~* '(ifr\s*2|fr\s*2|revers[aã]o\s*[aà]\s*m[eé]dia|mean[\s_-]*reversion)'
        OR COALESCE(entry_setup, '') ~* '(ifr\s*2|fr\s*2|volatility_swing_ifr2)'
        OR COALESCE(rubric_version, '') ~* 'ifr2'
        OR COALESCE(metadata->>'setup', '') ~* '(ifr\s*2|fr\s*2)'
        OR COALESCE(metadata->>'setupTrigger', '') ~* '(ifr\s*2|fr\s*2|volatility_swing_ifr2)'
      );

  -- 2b. Mapear registros históricos de Tendência (não-IFR2) para Cenário 02
  UPDATE app.trades
    SET operational_scenario = 'CENARIO_02_ROMPIMENTO_EXPANSAO'
    WHERE operational_scenario IS NULL
      AND legacy_strategy_tag IS NULL
      AND UPPER(COALESCE(strategy_type, '')) IN ('TREND_FOLLOWING', 'CENARIO_02_ROMPIMENTO_EXPANSAO');

  -- 2c. Mapear registros históricos de Volatilidade (não-IFR2) para Cenário 01
  UPDATE app.trades
    SET operational_scenario = 'CENARIO_01_CONTRACAO_RETOMADA'
    WHERE operational_scenario IS NULL
      AND legacy_strategy_tag IS NULL
      AND UPPER(COALESCE(strategy_type, '')) IN ('VOLATILITY_TRADING', 'CENARIO_01_CONTRACAO_RETOMADA');

  -- 2d. Marcar explicitamente registros sem classificação compatível como legado
  UPDATE app.trades
    SET legacy_strategy_tag = 'NAO_CLASSIFICADO_LEGADO'
    WHERE operational_scenario IS NULL
      AND legacy_strategy_tag IS NULL;

  CREATE INDEX IF NOT EXISTS idx_trades_user_operational_scenario
    ON app.trades (user_id, operational_scenario, created_at DESC);

  CREATE INDEX IF NOT EXISTS idx_trades_legacy_strategy_tag
    ON app.trades (user_id, legacy_strategy_tag)
    WHERE legacy_strategy_tag IS NOT NULL;

  -- 3. Colunas aditivas equivalentes em app.trade_simulations
  ALTER TABLE app.trade_simulations
    ADD COLUMN IF NOT EXISTS operational_scenario text,
    ADD COLUMN IF NOT EXISTS legacy_strategy_tag text;

  ALTER TABLE app.trade_simulations DROP CONSTRAINT IF EXISTS trade_simulations_strategy_type_check;
  ALTER TABLE app.trade_simulations ADD CONSTRAINT trade_simulations_strategy_type_check
    CHECK (strategy_type IN (
      'CENARIO_01_CONTRACAO_RETOMADA',
      'CENARIO_02_ROMPIMENTO_EXPANSAO',
      'TREND_FOLLOWING',
      'VOLATILITY_TRADING',
      'trend_following',
      'volatility_trading'
    ));

  ALTER TABLE app.trade_simulations DROP CONSTRAINT IF EXISTS trade_simulations_operational_scenario_check;
  ALTER TABLE app.trade_simulations ADD CONSTRAINT trade_simulations_operational_scenario_check
    CHECK (operational_scenario IS NULL OR operational_scenario IN (
      'CENARIO_01_CONTRACAO_RETOMADA',
      'CENARIO_02_ROMPIMENTO_EXPANSAO'
    ));

  UPDATE app.trade_simulations
    SET legacy_strategy_tag = 'LEGADO_IFR2',
        operational_scenario = NULL
    WHERE legacy_strategy_tag IS NULL
      AND COALESCE(entry_setup, '') ~* '(ifr\s*2|fr\s*2|volatility_swing_ifr2)';

  UPDATE app.trade_simulations
    SET operational_scenario = 'CENARIO_02_ROMPIMENTO_EXPANSAO'
    WHERE operational_scenario IS NULL
      AND legacy_strategy_tag IS NULL
      AND UPPER(COALESCE(strategy_type, '')) IN ('TREND_FOLLOWING', 'CENARIO_02_ROMPIMENTO_EXPANSAO');

  UPDATE app.trade_simulations
    SET operational_scenario = 'CENARIO_01_CONTRACAO_RETOMADA'
    WHERE operational_scenario IS NULL
      AND legacy_strategy_tag IS NULL
      AND UPPER(COALESCE(strategy_type, '')) IN ('VOLATILITY_TRADING', 'CENARIO_01_CONTRACAO_RETOMADA');

  UPDATE app.trade_simulations
    SET legacy_strategy_tag = 'NAO_CLASSIFICADO_LEGADO'
    WHERE operational_scenario IS NULL
      AND legacy_strategy_tag IS NULL;
END $$;
