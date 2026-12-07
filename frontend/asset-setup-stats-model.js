/**
 * HEALTHY TREND TRADER — MODELO DE ESTATÍSTICAS HISTÓRICAS POR ATIVO, SETUP E REGIME
 *
 * Módulo puro (browser + CommonJS) com definições canônicas de chave composta,
 * níveis de confiança amostral, estados de processamento e agregação matemática
 * sem mistura entre ativos, setups, regimes ou versões de regras.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.AssetSetupStatsModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const RULE_VERSION = 'v1.0-oficial-sma7-sma200-stoch8';

  const MARKET_REGIMES = Object.freeze({
    ALL: 'ALL',
    POSITIVE: 'POSITIVE',
    DEFENSIVE: 'DEFENSIVE'
  });

  const MARKET_REGIME_LABELS = Object.freeze({
    ALL: 'Geral (sem filtro de regime)',
    POSITIVE: 'Ciclo de Mercado Positivo',
    DEFENSIVE: 'Ciclo de Mercado em Defesa'
  });

  const STATUSES = Object.freeze({
    PENDING: 'PENDING',
    CALCULATED: 'CALCULATED',
    STALE: 'STALE',
    ERROR: 'ERROR',
    INSUFFICIENT_SAMPLE: 'INSUFFICIENT_SAMPLE'
  });

  const CONFIDENCE_LEVELS = Object.freeze({
    HIGH: 'HIGH',
    MODERATE: 'MODERATE',
    LOW: 'LOW',
    INSUFFICIENT: 'INSUFFICIENT'
  });

  const CONFIDENCE_THRESHOLDS = Object.freeze({
    HIGH: 30,
    MODERATE: 15,
    LOW: 5
  });

  const OFFICIAL_SETUPS = Object.freeze([
    Object.freeze({ key: '123_COMPRA', label: '1-2-3 de Compra' }),
    Object.freeze({ key: 'INSIDE_BAR', label: 'Inside Bar' }),
    Object.freeze({ key: 'PFR_COMPRA', label: 'PFR de Compra' })
  ]);

  const SETUP_LABEL_BY_KEY = Object.freeze({
    '123_COMPRA': '1-2-3 de Compra',
    INSIDE_BAR: 'Inside Bar',
    PFR_COMPRA: 'PFR de Compra',
    RBI: 'Barra Vermelha Ignorada (RBI)',
    BREAKOUT: 'Breakout'
  });

  function round4(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return Math.round(n * 10000) / 10000;
  }

  function normalizeSymbol(raw) {
    return String(raw || '').trim().toUpperCase().replace(/\.SA$/i, '');
  }

  function normalizeSetupKey(raw) {
    const str = String(raw || '').trim();
    if (!str) return '';
    const upper = str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();

    if (upper === '123_COMPRA' || upper.includes('1-2-3') || upper.includes('123 DE COMPRA') || upper === '123') {
      return '123_COMPRA';
    }
    if (upper === 'INSIDE_BAR' || upper.includes('INSIDE BAR') || upper === 'IB') {
      return 'INSIDE_BAR';
    }
    if (upper === 'PFR_COMPRA' || upper.includes('PFR')) {
      return 'PFR_COMPRA';
    }
    if (upper === 'RBI' || upper.includes('VERMELHA IGNORADA') || upper.includes('RED BAR')) {
      return 'RBI';
    }
    if (upper === 'BREAKOUT' || upper.includes('ROMPIMENTO')) {
      return 'BREAKOUT';
    }
    return upper.replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  }

  function getSetupLabel(setupKey) {
    const key = normalizeSetupKey(setupKey);
    return SETUP_LABEL_BY_KEY[key] || String(setupKey || '—');
  }

  function normalizeMarketRegime(raw) {
    const upper = String(raw || 'ALL').trim().toUpperCase();
    if (upper === 'POSITIVE' || upper === 'HEALTHY' || upper === 'UP' || upper === 'POSITIVO' || upper === 'ALTA') {
      return MARKET_REGIMES.POSITIVE;
    }
    if (upper === 'DEFENSIVE' || upper === 'DOWN' || upper === 'DEFESA' || upper === 'BAIXA' || upper === 'RISK_OFF') {
      return MARKET_REGIMES.DEFENSIVE;
    }
    return MARKET_REGIMES.ALL;
  }

  function buildCompositeKey({ symbol, setupKey, marketRegime = 'ALL', ruleVersion = RULE_VERSION }) {
    const sym = normalizeSymbol(symbol);
    const setup = normalizeSetupKey(setupKey);
    const regime = normalizeMarketRegime(marketRegime);
    const ver = String(ruleVersion || RULE_VERSION).trim();
    return `${sym}|${setup}|${regime}|${ver}`;
  }

  function resolveConfidence(totalTrades) {
    const n = Number(totalTrades) || 0;
    if (n >= CONFIDENCE_THRESHOLDS.HIGH) {
      return {
        level: CONFIDENCE_LEVELS.HIGH,
        label: 'Alta confiança',
        isReliable: true,
        minRecommended: CONFIDENCE_THRESHOLDS.MODERATE
      };
    }
    if (n >= CONFIDENCE_THRESHOLDS.MODERATE) {
      return {
        level: CONFIDENCE_LEVELS.MODERATE,
        label: 'Confiança moderada',
        isReliable: true,
        minRecommended: CONFIDENCE_THRESHOLDS.MODERATE
      };
    }
    if (n >= CONFIDENCE_THRESHOLDS.LOW) {
      return {
        level: CONFIDENCE_LEVELS.LOW,
        label: 'Amostra reduzida',
        isReliable: false,
        minRecommended: CONFIDENCE_THRESHOLDS.MODERATE
      };
    }
    return {
      level: CONFIDENCE_LEVELS.INSUFFICIENT,
      label: 'Amostra insuficiente',
      isReliable: false,
      minRecommended: CONFIDENCE_THRESHOLDS.MODERATE
    };
  }

  /**
   * Agrega uma lista de operações encerradas (com resultR e entryDate/exitDate)
   * em um registro pronto para persistência na tabela app.asset_setup_statistics.
   */
  function aggregateTradesToStatRecord(closedTrades = [], meta = {}) {
    const symbol = normalizeSymbol(meta.symbol);
    const setupKey = normalizeSetupKey(meta.setupKey || meta.setupLabel);
    const setupLabel = meta.setupLabel || getSetupLabel(setupKey);
    const marketRegime = normalizeMarketRegime(meta.marketRegime);
    const ruleVersion = String(meta.ruleVersion || RULE_VERSION).trim();
    const market = String(meta.market || 'IBOV').trim();
    const calculatedAt = meta.calculatedAt || new Date().toISOString();

    const validTrades = (Array.isArray(closedTrades) ? closedTrades : [])
      .filter((t) => t && Number.isFinite(Number(t.resultR)))
      .slice()
      .sort((a, b) => String(a.entryDate || a.signalDate || '').localeCompare(String(b.entryDate || b.signalDate || '')));

    const totalTrades = validTrades.length;
    const confidence = resolveConfidence(totalTrades);

    if (totalTrades === 0) {
      return {
        symbol,
        market,
        setupKey,
        setupLabel,
        marketRegime,
        ruleVersion,
        status: STATUSES.INSUFFICIENT_SAMPLE,
        totalTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
        breakevenTrades: 0,
        winRate: null, // Nunca confundir ausência de trades com 0% de taxa de acerto
        avgWinR: null,
        avgLossR: null,
        expectancyR: null,
        profitFactor: null,
        totalR: 0,
        maxDrawdownR: 0,
        confidenceLevel: confidence.level,
        periodStart: meta.periodStart || null,
        periodEnd: meta.periodEnd || null,
        lastCandleDate: meta.lastCandleDate || null,
        barsAnalyzed: Number(meta.barsAnalyzed) || 0,
        calculatedAt,
        errorMessage: null,
        diagnostics: {
          ...(meta.diagnostics || {}),
          sampleWarning: 'Nenhuma operação encerrada encontrada na janela histórica para esta combinação.'
        }
      };
    }

    let winningTrades = 0;
    let losingTrades = 0;
    let breakevenTrades = 0;
    let grossWinR = 0;
    let grossLossR = 0;
    let totalR = 0;
    let equityR = 0;
    let peakR = 0;
    let maxDrawdownR = 0;

    for (const t of validTrades) {
      const r = Number(t.resultR);
      totalR += r;
      if (r > 0.0001) {
        winningTrades += 1;
        grossWinR += r;
      } else if (r < -0.0001) {
        losingTrades += 1;
        grossLossR += Math.abs(r);
      } else {
        breakevenTrades += 1;
      }
      equityR += r;
      if (equityR > peakR) peakR = equityR;
      const dd = peakR - equityR;
      if (dd > maxDrawdownR) maxDrawdownR = dd;
    }

    const winRate = winningTrades / totalTrades;
    const lossRate = losingTrades / totalTrades;
    const avgWinR = winningTrades > 0 ? grossWinR / winningTrades : 0;
    const avgLossR = losingTrades > 0 ? grossLossR / losingTrades : 0;
    const expectancyR = (winRate * avgWinR) - (lossRate * avgLossR);
    const profitFactor = grossLossR > 0 ? grossWinR / grossLossR : (grossWinR > 0 ? 99.99 : 0);

    const status = confidence.level === CONFIDENCE_LEVELS.INSUFFICIENT
      ? STATUSES.INSUFFICIENT_SAMPLE
      : STATUSES.CALCULATED;

    return {
      symbol,
      market,
      setupKey,
      setupLabel,
      marketRegime,
      ruleVersion,
      status,
      totalTrades,
      winningTrades,
      losingTrades,
      breakevenTrades,
      winRate: round4(winRate),
      avgWinR: round4(avgWinR),
      avgLossR: round4(avgLossR),
      expectancyR: round4(expectancyR),
      profitFactor: round4(profitFactor),
      totalR: round4(totalR),
      maxDrawdownR: round4(maxDrawdownR),
      confidenceLevel: confidence.level,
      periodStart: meta.periodStart || validTrades[0].entryDate || validTrades[0].signalDate || null,
      periodEnd: meta.periodEnd || validTrades[validTrades.length - 1].exitDate || validTrades[validTrades.length - 1].entryDate || null,
      lastCandleDate: meta.lastCandleDate || null,
      barsAnalyzed: Number(meta.barsAnalyzed) || 0,
      calculatedAt,
      errorMessage: null,
      diagnostics: {
        ...(meta.diagnostics || {}),
        isReliableSample: confidence.isReliable,
        confidenceLabel: confidence.label
      }
    };
  }

  function toNumOrNull(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function toIsoDateOnly(v) {
    if (!v) return null;
    if (v instanceof Date) {
      return Number.isFinite(v.getTime()) ? v.toISOString().slice(0, 10) : null;
    }
    const str = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const parsed = new Date(str);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : null;
  }

  function normalizeStatRow(row) {
    if (!row || typeof row !== 'object') return null;
    const totalTrades = Number(row.total_trades ?? row.totalTrades ?? 0) || 0;
    const confidence = resolveConfidence(totalTrades);
    const setupKey = normalizeSetupKey(row.setup_key ?? row.setupKey);
    const marketRegime = normalizeMarketRegime(row.market_regime ?? row.marketRegime);
    const winRate = toNumOrNull(row.win_rate ?? row.winRate);

    return {
      id: row.id || null,
      symbol: normalizeSymbol(row.symbol),
      market: String(row.market || 'IBOV'),
      setupKey,
      setupLabel: row.setup_label || row.setupLabel || getSetupLabel(setupKey),
      marketRegime,
      marketRegimeLabel: MARKET_REGIME_LABELS[marketRegime] || marketRegime,
      ruleVersion: String(row.rule_version || row.ruleVersion || RULE_VERSION),
      status: String(row.status || STATUSES.PENDING),
      totalTrades,
      winningTrades: Number(row.winning_trades ?? row.winningTrades ?? 0) || 0,
      losingTrades: Number(row.losing_trades ?? row.losingTrades ?? 0) || 0,
      breakevenTrades: Number(row.breakeven_trades ?? row.breakevenTrades ?? 0) || 0,
      winRate,
      winRatePct: winRate !== null ? Math.round(winRate * 1000) / 10 : null,
      avgWinR: toNumOrNull(row.avg_win_r ?? row.avgWinR),
      avgLossR: toNumOrNull(row.avg_loss_r ?? row.avgLossR),
      expectancyR: toNumOrNull(row.expectancy_r ?? row.expectancyR),
      profitFactor: toNumOrNull(row.profit_factor ?? row.profitFactor),
      totalR: toNumOrNull(row.total_r ?? row.totalR),
      maxDrawdownR: toNumOrNull(row.max_drawdown_r ?? row.maxDrawdownR),
      confidenceLevel: row.confidence_level || row.confidenceLevel || confidence.level,
      confidenceLabel: confidence.label,
      isReliableSample: confidence.isReliable,
      periodStart: toIsoDateOnly(row.period_start ?? row.periodStart),
      periodEnd: toIsoDateOnly(row.period_end ?? row.periodEnd),
      lastCandleDate: toIsoDateOnly(row.last_candle_date ?? row.lastCandleDate),
      barsAnalyzed: Number(row.bars_analyzed ?? row.barsAnalyzed ?? 0) || 0,
      calculatedAt: row.calculated_at || row.calculatedAt || null,
      errorMessage: row.error_message || row.errorMessage || null,
      diagnostics: (row.diagnostics && typeof row.diagnostics === 'object') ? row.diagnostics : {}
    };
  }

  return {
    RULE_VERSION,
    MARKET_REGIMES,
    MARKET_REGIME_LABELS,
    STATUSES,
    CONFIDENCE_LEVELS,
    CONFIDENCE_THRESHOLDS,
    OFFICIAL_SETUPS,
    normalizeSymbol,
    normalizeSetupKey,
    getSetupLabel,
    normalizeMarketRegime,
    buildCompositeKey,
    resolveConfidence,
    aggregateTradesToStatRecord,
    normalizeStatRow
  };
});
