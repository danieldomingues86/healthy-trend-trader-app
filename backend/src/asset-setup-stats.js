'use strict';

const Model = require('../../frontend/asset-setup-stats-model');
const Store = require('./asset-setup-stats-store');
const Engine = require('./asset-setup-stats-engine');
const tickerChart = require('./ticker-chart');

/**
 * Serviço de consulta rápida de estatísticas persistidas por ativo, setup e regime.
 * REGRA INVIOLÁVEL: nenhuma operação de leitura dispara backtests ou cálculos históricos.
 */

const MIN_LISTING_TRADES = 15;

async function listStatistics(filters = {}, options = {}) {
  const requestedMin = Number(filters.minTrades);
  const enforcedMinTrades = Number.isFinite(requestedMin)
    ? Math.max(MIN_LISTING_TRADES, Math.floor(requestedMin))
    : MIN_LISTING_TRADES;
  const effectiveFilters = {
    ...filters,
    minTrades: enforcedMinTrades,
    sortBy: filters.sortBy || 'WIN_RATE_DESC'
  };

  const [pageData, summary] = await Promise.all([
    Store.queryStats(effectiveFilters, options),
    Store.getSummaryMetadata(options)
  ]);

  return {
    ...pageData,
    minTradesEnforced: enforcedMinTrades,
    summary,
    jobStatus: Engine.getJobStatus()
  };
}

async function getAssetStatisticsDetail(rawSymbol, options = {}) {
  const symbol = Model.normalizeSymbol(rawSymbol);
  if (!symbol) {
    const err = new Error('Parâmetro symbol é obrigatório.');
    err.statusCode = 400;
    throw err;
  }

  const ruleVersion = String(options.ruleVersion || Model.RULE_VERSION);
  const res = await Store.queryStats(
    { symbol, marketRegime: 'BOTH', ruleVersion, page: 1, pageSize: 100 },
    options
  );

  const bySetup = {};
  for (const s of Model.OFFICIAL_SETUPS) {
    bySetup[s.key] = {
      setupKey: s.key,
      setupLabel: s.label,
      positive: null,
      all: null,
      defensive: null
    };
  }

  for (const row of res.items) {
    if (!bySetup[row.setupKey]) {
      bySetup[row.setupKey] = {
        setupKey: row.setupKey,
        setupLabel: row.setupLabel,
        positive: null,
        all: null,
        defensive: null
      };
    }
    if (row.marketRegime === Model.MARKET_REGIMES.POSITIVE) bySetup[row.setupKey].positive = row;
    else if (row.marketRegime === Model.MARKET_REGIMES.ALL) bySetup[row.setupKey].all = row;
    else if (row.marketRegime === Model.MARKET_REGIMES.DEFENSIVE) bySetup[row.setupKey].defensive = row;
  }

  return {
    symbol,
    ruleVersion,
    hasData: res.items.length > 0,
    setups: Object.values(bySetup),
    jobStatus: Engine.getJobStatus()
  };
}

async function getAssetSetupTrades(rawSymbol, rawSetupKey, rawMarketRegime, options = {}) {
  const symbol = Model.normalizeSymbol(rawSymbol);
  const setupKey = Model.normalizeSetupKey(rawSetupKey);
  const marketRegime = Model.normalizeMarketRegime(rawMarketRegime || Model.MARKET_REGIMES.POSITIVE);

  if (!symbol) {
    const err = new Error('Parâmetro symbol é obrigatório.');
    err.statusCode = 400;
    throw err;
  }
  if (!setupKey) {
    const err = new Error('Parâmetro setupKey é obrigatório e deve ser um setup oficial.');
    err.statusCode = 400;
    throw err;
  }

  const ruleVersion = String(options.ruleVersion || Model.RULE_VERSION);
  const key = Model.buildCompositeKey({ symbol, setupKey, marketRegime, ruleVersion });
  const batch = await Store.getStatsBatch(
    [{ symbol, setupKey, marketRegime, ruleVersion }],
    { storePath: options.storePath, ruleVersion }
  );
  const persistedStat = batch.get(key) || null;

  const historyMap = options.historyMap instanceof Map
    ? options.historyMap
    : tickerChart.loadB3History();
  const candles = historyMap.get(symbol) || [];

  let trades = [];
  let computedStat = null;
  if (candles.length >= 30) {
    const benchmarkRegimeMap = options.benchmarkRegimeMap || Engine.buildBenchmarkRegimeByDateMap(historyMap);
    const bt = Engine.backtestAssetSetups(symbol, candles, { benchmarkRegimeMap, ruleVersion });
    const rawTrades = bt.tradesBySetupAndRegime?.[setupKey]?.[marketRegime] || [];
    trades = rawTrades
      .slice()
      .sort((a, b) => String(b.entryDate || '').localeCompare(String(a.entryDate || '')))
      .map((t, idx) => {
        const entry = Number(t.entryPrice);
        const exit = Number(t.exitPrice);
        const returnPct = Number.isFinite(entry) && entry > 0 && Number.isFinite(exit)
          ? Number((((exit - entry) / entry) * 100).toFixed(2))
          : null;
        return {
          ...t,
          tradeNumber: rawTrades.length - idx,
          returnPct,
          outcome: Number(t.resultR) > 0 ? 'WIN' : (Number(t.resultR) < 0 ? 'LOSS' : 'BREAKEVEN')
        };
      });
    computedStat = bt.records.find((r) => r.setupKey === setupKey && r.marketRegime === marketRegime) || null;
  }

  return {
    symbol,
    setupKey,
    setupLabel: Model.getSetupLabel(setupKey),
    marketRegime,
    marketRegimeLabel: Model.MARKET_REGIME_LABELS[marketRegime] || marketRegime,
    ruleVersion,
    stat: persistedStat || computedStat,
    totalTrades: trades.length,
    trades
  };
}

/**
 * Lookup em lote otimizado para o Radar de Oportunidades (Stage 4).
 * Prioriza o regime aplicável (ex: POSITIVE) e também anexa a visão geral (ALL) para comparação,
 * sem nunca substituir silenciosamente por outro ativo ou outro setup.
 */
async function lookupForRadarItems(items = [], options = {}) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return new Map();

  const ruleVersion = String(options.ruleVersion || Model.RULE_VERSION);
  const queries = [];
  const seen = new Set();

  for (const item of list) {
    const symbol = Model.normalizeSymbol(item?.symbol);
    const setupKey = Model.normalizeSetupKey(item?.triggerId || item?.triggerName || item?.setupKey);
    if (!symbol || !setupKey) continue;
    for (const regime of [Model.MARKET_REGIMES.POSITIVE, Model.MARKET_REGIMES.ALL]) {
      const k = Model.buildCompositeKey({ symbol, setupKey, marketRegime: regime, ruleVersion });
      if (!seen.has(k)) {
        seen.add(k);
        queries.push({ symbol, setupKey, marketRegime: regime, ruleVersion });
      }
    }
  }

  if (queries.length === 0) return new Map();

  const rawMap = await Store.getStatsBatch(queries, { storePath: options.storePath, ruleVersion });
  const resolved = new Map();

  for (const item of list) {
    const symbol = Model.normalizeSymbol(item?.symbol);
    const setupKey = Model.normalizeSetupKey(item?.triggerId || item?.triggerName || item?.setupKey);
    if (!symbol || !setupKey) continue;

    const itemKey = `${symbol}|${setupKey}`;
    if (resolved.has(itemKey)) continue;

    const posKey = Model.buildCompositeKey({ symbol, setupKey, marketRegime: Model.MARKET_REGIMES.POSITIVE, ruleVersion });
    const allKey = Model.buildCompositeKey({ symbol, setupKey, marketRegime: Model.MARKET_REGIMES.ALL, ruleVersion });
    const positiveStat = rawMap.get(posKey) || null;
    const generalStat = rawMap.get(allKey) || null;

    // Prioriza rigorosamente a estatística condicionada ao mesmo contexto positivo do Radar
    const primary = positiveStat;
    let displayState = 'NO_DATA';
    if (primary) {
      if (primary.status === Model.STATUSES.ERROR) displayState = 'ERROR';
      else if (primary.status === Model.STATUSES.STALE) displayState = 'STALE';
      else if (primary.totalTrades === 0 || primary.status === Model.STATUSES.INSUFFICIENT_SAMPLE || !primary.isReliableSample) {
        displayState = 'INSUFFICIENT_SAMPLE';
      } else {
        displayState = 'READY';
      }
    }

    resolved.set(itemKey, {
      symbol,
      setupKey,
      setupLabel: Model.getSetupLabel(setupKey),
      preferredRegime: Model.MARKET_REGIMES.POSITIVE,
      preferredRegimeLabel: Model.MARKET_REGIME_LABELS.POSITIVE,
      displayState,
      primary,
      general: generalStat,
      ruleVersion
    });
  }

  return resolved;
}

function triggerRefresh(options = {}) {
  return Engine.triggerBackgroundJob(options);
}

function getJobStatus() {
  return Engine.getJobStatus();
}

module.exports = {
  listStatistics,
  getAssetStatisticsDetail,
  getAssetSetupTrades,
  lookupForRadarItems,
  triggerRefresh,
  getJobStatus
};
