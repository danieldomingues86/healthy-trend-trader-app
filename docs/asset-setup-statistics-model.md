# Modelo de Estatísticas Históricas por Ativo e Setup

## Objetivo
Persistir estatísticas históricas pré-calculadas para cada combinação de **ativo (`symbol`) + setup oficial (`setup_key`) + contexto/regime de mercado (`market_regime`) + versão das regras (`rule_version`)**, permitindo leitura instantânea no **Radar de Oportunidades** e na tela **Estatísticas dos Ativos** sem executar backtests durante o carregamento de telas.

## Tabela PostgreSQL
- Migration: `backend/db/migrations/048_asset_setup_statistics.sql`
- Tabela: `app.asset_setup_statistics`
- Fallback local offline/testes: `backend/data/asset-setup-statistics.json` (mesma chave única e contrato de upsert).

## Chave Única Composta (Unicidade)
```sql
UNIQUE (symbol, setup_key, market_regime, rule_version)
```
Garante que:
1. Atualizações incrementais atualizam o registro existente via `ON CONFLICT DO UPDATE` sem duplicar dados.
2. Estatísticas de ativos, setups, regimes ou versões de regras diferentes nunca se misturam.

## Dimensões Estatísticas

| Dimensão | Valores Canônicos | Descrição |
|---|---|---|
| `symbol` | `PETR4`, `WEGE3`, `HGLG11`, `NVDC34`... | Ticker normalizado em maiúsculas (sem `.SA`). |
| `setup_key` | `123_COMPRA`, `INSIDE_BAR`, `PFR_COMPRA` | Gatilhos oficiais do Healthy Trend Trader no gráfico Diário (`1D`). |
| `market_regime` | `ALL`, `POSITIVE`, `DEFENSIVE` | `ALL` = visão geral sem filtro de regime; `POSITIVE` = ciclo de mercado positivo (o mesmo gate usado pelo Radar); `DEFENSIVE` = ciclo em defesa. |
| `rule_version` | `v1.0-oficial-sma7-sma200-stoch8` | Versão da metodologia (SMA 7, SMA 200, Estocástico Lento 8, entrada na máxima +0,01 válida por 1 pregão, stop oficial do gatilho, saída parcial 50% + condução pela SMA 7). |

## Métricas Armazenadas
- **Amostra:** `total_trades`, `winning_trades`, `losing_trades`, `breakeven_trades`, `confidence_level` (`HIGH` ≥ 30, `MODERATE` 15–29, `LOW` 5–14, `INSUFFICIENT` < 5).
- **Performance:** `win_rate` (`NULL` quando `total_trades = 0`, nunca confundido com 0%), `avg_win_r`, `avg_loss_r`, `expectancy_r`, `profit_factor`, `total_r`, `max_drawdown_r`.
- **Rastreabilidade & Ciclo de Vida:** `status` (`PENDING`, `CALCULATED`, `STALE`, `ERROR`, `INSUFFICIENT_SAMPLE`), `period_start`, `period_end`, `last_candle_date`, `bars_analyzed`, `calculated_at`, `error_message`, `diagnostics` (JSONB).

## Índices de Consulta
- `(symbol, setup_key, market_regime, rule_version)` — lookup direto por combinação (usado pelo Radar).
- `(symbol, market_regime)` — consulta rápida de todos os setups de um ativo.
- `(market_regime, status, total_trades DESC)` — listagem e ordenação paginada na tela Estatísticas dos Ativos.
- `(status, last_candle_date)` — identificação de ativos desatualizados para atualização incremental.
