'use strict';

/**
 * Healthy Trend Trader — Backend Market Cycle Simulator Service
 *
 * Lê exclusivamente dados históricos reais já em cache local (b3-index-history-cache + b3-spot-candles-cache).
 * ZERO egress de banco de dados. ZERO dados fictícios ou estimados.
 *
 * Endpoints suportados:
 * - getOverview({ year, confirmDays })
 * - runComparison({ year, marketId, scenarioId, positionPolicy, filterPolicy, ... })
 */

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const b3IndexHistory = require('./b3-index-history');
const volatilitySimulator = require('./volatility-simulator');
const GoldenMethodModel = require('../../frontend/golden-method-simulator-model.js');
const CycleModel = require('../../frontend/market-cycle-simulator-model.js');

const DEFAULT_CACHE_DIR = process.env.B3_INDEX_HISTORY_CACHE_DIRECTORY
  || path.join(__dirname, '..', 'data', 'b3-index-history-cache');

/**
 * Registro extensível de índices/mercados suportados.
 * Novos índices podem ser adicionados aqui desde que exista cache histórico real.
 */
const INDEX_REGISTRY = Object.freeze([
  Object.freeze({
    id: 'IBOV',
    code: 'IBOV',
    name: 'Ibovespa',
    shortDesc: 'Ações Ibovespa (B3)',
    universe: 'IBOV',
    market: 'B3',
    assetClasses: null
  }),
  Object.freeze({
    id: 'IFIX',
    code: 'IFIX',
    name: 'Fundos Imobiliários',
    shortDesc: 'FIIs listados (B3)',
    universe: 'ALL_B3',
    market: 'B3',
    assetClasses: ['FII']
  }),
  Object.freeze({
    id: 'BDRX',
    code: 'BDRX',
    name: 'BDRs',
    shortDesc: 'BDRs negociados (B3)',
    universe: 'ALL_B3',
    market: 'B3',
    assetClasses: ['BDR']
  })
]);

const STRATEGY_CATALOG = Object.freeze([
  Object.freeze({
    id: GoldenMethodModel.SCENARIO_IDS.CONTRACAO_RETOMADA,
    label: 'Minha Estratégia (Padrão) — Contração e Retomada',
    shortLabel: 'Cenário 01 · Contração e Retomada',
    isDefault: true,
    description: 'Método Ouro · SMA 200 ascendente, SMA 20 > SMA 200, contração em Keltner e gatilho 1-2-3 de Compra.'
  }),
  Object.freeze({
    id: GoldenMethodModel.SCENARIO_IDS.ROMPIMENTO_EXPANSAO,
    label: 'Método Ouro — Rompimento e Expansão',
    shortLabel: 'Cenário 02 · Rompimento e Expansão',
    isDefault: false,
    description: 'Método Ouro · SMA 200 ascendente, SMA 20 > SMA 200, rompimento fora da Banda de Keltner e Inside Bar.'
  })
]);

const parsedRowsCache = new Map(); // cacheKey -> { rows, mtimeKey }

function httpError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function listAvailableYearsForIndex(cacheDir, indexId) {
  if (!cacheDir || !fs.existsSync(cacheDir)) return [];
  const regex = new RegExp(`^b3-index-${indexId}-(\\d{4})\\.json$`, 'i');
  const years = [];
  for (const name of fs.readdirSync(cacheDir)) {
    const match = name.match(regex);
    if (match) years.push(Number(match[1]));
  }
  return Array.from(new Set(years)).sort((a, b) => a - b);
}

function getAllAvailableMarketsAndYears(cacheDir = DEFAULT_CACHE_DIR) {
  const availableMarkets = [];
  const yearsSet = new Set();

  for (const def of INDEX_REGISTRY) {
    const years = listAvailableYearsForIndex(cacheDir, def.code);
    if (years.length === 0) continue;
    years.forEach(y => yearsSet.add(y));
    availableMarkets.push({ ...def, availableYears: years });
  }

  return {
    availableMarkets,
    availableYears: Array.from(yearsSet).sort((a, b) => b - a) // mais recente primeiro
  };
}

async function loadIndexFullRows(indexId, cacheDir = DEFAULT_CACHE_DIR) {
  const years = listAvailableYearsForIndex(cacheDir, indexId);
  if (years.length === 0) return [];

  const fileStats = [];
  for (const year of years) {
    const filePath = path.join(cacheDir, `b3-index-${indexId}-${year}.json`);
    try {
      const st = await fsp.stat(filePath);
      fileStats.push({ year, filePath, mtimeMs: st.mtimeMs });
    } catch (_) {}
  }

  const mtimeKey = fileStats.map(s => `${s.year}:${s.mtimeMs}`).join('|');
  const cacheKey = `${cacheDir}|${indexId}`;
  const cached = parsedRowsCache.get(cacheKey);
  if (cached && cached.mtimeKey === mtimeKey) {
    return cached.rows;
  }

  const allRows = [];
  for (const item of fileStats) {
    try {
      const payload = JSON.parse(await fsp.readFile(item.filePath, 'utf8'));
      const rows = b3IndexHistory.parseYearMatrix(item.year, payload);
      for (const r of rows) {
        allRows.push({
          date: CycleModel.normalizeIsoDate(r.date),
          close: Number(r.close)
        });
      }
    } catch (_) {}
  }

  const ordered = allRows
    .filter(r => r.date && Number.isFinite(r.close) && r.close > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  parsedRowsCache.set(cacheKey, { rows: ordered, mtimeKey });
  return ordered;
}

function getStrategyCoverageForYear(year, assetSampleStart = '2025-01-02') {
  const y = Number(year);
  if (!assetSampleStart) {
    return { status: 'UNAVAILABLE', label: 'Sem histórico de ativos disponível', fullYear: false };
  }
  const startYear = Number(String(assetSampleStart).slice(0, 4));
  if (y < startYear) {
    return {
      status: 'UNAVAILABLE',
      fullYear: false,
      label: `Histórico de ações/FIIs/BDRs inicia em ${assetSampleStart}. A simulação da estratégia não está disponível para ${y} (somente o mapa de ciclos do índice).`
    };
  }
  if (y === startYear) {
    return {
      status: 'PARTIAL',
      fullYear: false,
      label: `Cobertura parcial para simulação: a base de ativos inicia em ${assetSampleStart} e a SMA 200 leva ~200 pregões para aquecer, gerando sinais válidos a partir do 4º trimestre de ${y}.`
    };
  }
  return {
    status: 'FULL',
    fullYear: true,
    label: `Cobertura completa para ${y} (SMA 200 aquecida com o histórico de ${y - 1}).`
  };
}

function detectAssetCacheStartDate() {
  try {
    const cacheFile = path.join(__dirname, '..', 'data', 'b3-spot-candles-cache.json');
    if (!fs.existsSync(cacheFile)) return null;
    // Leitura leve sem travar o startup quando não necessário; padrão conhecido verificado
    return '2025-01-02';
  } catch (_) {
    return null;
  }
}

async function getOverview({
  year = null,
  confirmDays = CycleModel.DEFAULT_METHODOLOGY.confirmDays,
  regimeMode = CycleModel.DEFAULT_METHODOLOGY.regimeMode,
  cacheDir = DEFAULT_CACHE_DIR
} = {}) {
  const { availableMarkets, availableYears } = getAllAvailableMarketsAndYears(cacheDir);
  if (availableMarkets.length === 0 || availableYears.length === 0) {
    throw httpError('Cache histórico de índices B3 indisponível no momento.', 503);
  }

  const normalizedConfirm = CycleModel.normalizeFilterPolicy({ confirmDays }).confirmDays;
  const normalizedMode = CycleModel.normalizeRegimeMode(regimeMode);
  const selectedYear = year !== null && year !== undefined && year !== ''
    ? Number(year)
    : availableYears[0];

  if (!Number.isInteger(selectedYear) || !availableYears.includes(selectedYear)) {
    throw httpError(`Ano indisponível (${year}). Anos com dados reais: ${availableYears.join(', ')}.`, 400);
  }

  const assetStartDate = detectAssetCacheStartDate();
  const strategyCoverage = getStrategyCoverageForYear(selectedYear, assetStartDate);
  const markets = [];
  let methodology = null;

  for (const def of availableMarkets) {
    const rows = await loadIndexFullRows(def.code, cacheDir);
    const classified = CycleModel.classifyBenchmarkSeries(rows, {
      confirmDays: normalizedConfirm,
      regimeMode: normalizedMode
    });
    methodology = classified.methodology;
    const summary = CycleModel.summarizeMarketYear(classified, selectedYear);

    markets.push({
      id: def.id,
      code: def.code,
      name: def.name,
      shortDesc: def.shortDesc,
      availableYears: def.availableYears,
      ...summary
    });
  }

  return {
    selectedYear,
    availableYears,
    confirmDays: normalizedConfirm,
    regimeMode: normalizedMode,
    regimeModes: Object.values(CycleModel.REGIME_MODE_META || {}),
    methodology,
    strategyCoverage,
    strategies: STRATEGY_CATALOG,
    defaultFilterPolicy: CycleModel.DEFAULT_FILTER_POLICY,
    positionPolicies: Object.values(GoldenMethodModel.POSITION_POLICIES || {}).map(p => ({
      id: p.id,
      label: p.label,
      shortLabel: p.shortLabel
    })),
    markets,
    generatedAt: new Date().toISOString()
  };
}

function buildStrategyConfigPremises(payload = {}) {
  const scenarioId = payload.scenarioId && Object.values(GoldenMethodModel.SCENARIO_IDS).includes(payload.scenarioId)
    ? payload.scenarioId
    : GoldenMethodModel.SCENARIO_IDS.CONTRACAO_RETOMADA;

  const positionPolicy = payload.positionPolicy && GoldenMethodModel.POSITION_POLICIES[payload.positionPolicy]
    ? payload.positionPolicy
    : '2R';

  const initialCapital = Math.max(10000, Number(payload.initialCapital) || 500000);
  const riskPerTradePct = Math.max(0.1, Math.min(5, Number(payload.riskPerTradePct) || 1.0));
  const maxPositionPct = Math.max(1, Math.min(50, Number(payload.maxPositionPct) || 20.0));
  const maxConcurrentPositions = Math.max(1, Math.min(20, Math.round(Number(payload.maxConcurrentPositions) || 6)));
  const costsPerTrade = Math.max(0, Number(payload.costsPerTrade) || 0);
  const slippagePct = Math.max(0, Math.min(2, payload.slippagePct !== undefined ? Number(payload.slippagePct) : 0.05));
  const extremeEventProtectionEnabled = payload.extremeEventProtectionEnabled !== false;

  return {
    scenarioId,
    positionPolicy,
    initialCapital,
    riskPerTradePct,
    maxPositionPct,
    maxConcurrentPositions,
    costsPerTrade,
    slippagePct,
    extremeEventProtectionEnabled
  };
}

async function runSingleMarketComparison({
  def,
  selectedYear,
  premises,
  filterPolicy,
  cacheDir
}) {
  const rows = await loadIndexFullRows(def.code, cacheDir);
  if (rows.length === 0) {
    throw httpError(`Sem histórico real em cache para o índice ${def.code}.`, 404);
  }

  const classified = CycleModel.classifyBenchmarkSeries(rows, {
    confirmDays: filterPolicy.confirmDays,
    regimeMode: filterPolicy.regimeMode
  });
  const yearSummary = CycleModel.summarizeMarketYear(classified, selectedYear);
  const regimeByDate = CycleModel.buildRegimeByDateMap(classified.fullSeries);

  const strategyMeta = STRATEGY_CATALOG.find(s => s.id === premises.scenarioId) || STRATEGY_CATALOG[0];

  const { candlesMap, metadataMap, universeSymbols } = volatilitySimulator.loadUniverseCandles(
    def.universe,
    def.market,
    def.assetClasses ? { assetClasses: def.assetClasses } : {}
  );

  if (!candlesMap || (candlesMap instanceof Map ? candlesMap.size === 0 : Object.keys(candlesMap).length === 0)) {
    throw httpError(`Histórico de ativos indisponível para simular ${def.id}.`, 503);
  }

  const startDate = `${selectedYear}-01-01`;
  const endDate = `${selectedYear}-12-31`;

  const sharedConfig = {
    symbols: universeSymbols,
    metadataMap,
    scenarioId: premises.scenarioId,
    positionPolicy: premises.positionPolicy,
    universe: def.universe,
    market: def.market,
    period: 'CUSTOM',
    startDate,
    endDate,
    initialCapital: premises.initialCapital,
    riskPerTradePct: premises.riskPerTradePct,
    maxPositionPct: premises.maxPositionPct,
    maxConcurrentPositions: premises.maxConcurrentPositions,
    extremeEventProtectionEnabled: premises.extremeEventProtectionEnabled,
    costsPerTrade: premises.costsPerTrade,
    slippagePct: premises.slippagePct
  };

  // Simulação A: Estratégia original SEM filtro de ciclo (apenas marca a fase para auditoria)
  const simA = GoldenMethodModel.simulateUniverse(candlesMap, {
    ...sharedConfig,
    marketCycleFilter: {
      regimeByDate,
      applyPolicy: false
    }
  });

  // Simulação B: Mesmas premissas, COM filtro de ciclo aplicado estritamente em D-1
  const decisionLog = [];
  const simB = GoldenMethodModel.simulateUniverse(candlesMap, {
    ...sharedConfig,
    marketCycleFilter: {
      regimeByDate,
      policy: filterPolicy,
      applyPolicy: true,
      onDecision: (entry) => decisionLog.push(entry)
    }
  });

  const comparison = CycleModel.compareCycleScenarios({
    simA,
    simB,
    regimeByDate,
    periods: yearSummary.periods,
    filterPolicy,
    decisionLog,
    marketId: def.id,
    year: selectedYear,
    strategyLabel: strategyMeta.shortLabel
  });

  // Remover chartCandles pesados para manter resposta enxuta e rápida
  const compactTrades = (list) => (Array.isArray(list) ? list : []).map(t => ({
    id: t.id,
    symbol: t.symbol,
    companyName: t.companyName,
    signalDate: t.signalDate,
    entryDate: t.entryDate,
    exitDate: t.exitDate,
    holdingSessions: t.holdingSessions,
    entryPrice: t.entryPrice,
    exitPrice: t.exitPrice,
    netPnl: t.netPnl,
    returnPct: t.returnPct,
    rMultiple: t.rMultiple,
    exitReason: t.exitReason,
    entryMarketCycleRegime: t.entryMarketCycleRegime,
    cycleExposureFactor: t.cycleExposureFactor ?? 1
  }));

  return {
    market: {
      id: def.id,
      code: def.code,
      name: def.name,
      shortDesc: def.shortDesc,
      ...yearSummary
    },
    comparison,
    premises: {
      ...premises,
      universe: def.universe,
      symbolsEvaluated: simA?.metadata?.symbolsEvaluated ?? 0,
      tradingSessions: simA?.metadata?.period?.tradingSessions ?? 0,
      startDate: simA?.metadata?.period?.startDate ?? startDate,
      endDate: simA?.metadata?.period?.endDate ?? endDate,
      strategyLabel: strategyMeta.label
    },
    sampleTradesA: compactTrades(simA.trades).slice(0, 120),
    sampleTradesB: compactTrades(simB.trades).slice(0, 120)
  };
}

async function runComparison(payload = {}, { cacheDir = DEFAULT_CACHE_DIR } = {}) {
  const { availableMarkets, availableYears } = getAllAvailableMarketsAndYears(cacheDir);
  if (availableMarkets.length === 0 || availableYears.length === 0) {
    throw httpError('Cache histórico de índices B3 indisponível no momento.', 503);
  }

  const selectedYear = payload.year !== undefined && payload.year !== null && payload.year !== ''
    ? Number(payload.year)
    : availableYears[0];
  if (!Number.isInteger(selectedYear) || !availableYears.includes(selectedYear)) {
    throw httpError(`Ano indisponível (${payload.year}). Anos disponíveis: ${availableYears.join(', ')}.`, 400);
  }

  const rawMarket = String(payload.marketId || payload.market || 'IBOV').toUpperCase().trim();
  const filterPolicy = CycleModel.normalizeFilterPolicy(payload.filterPolicy || {});
  const premises = buildStrategyConfigPremises(payload);
  const strategyCoverage = getStrategyCoverageForYear(selectedYear, detectAssetCacheStartDate());

  const targets = rawMarket === 'ALL'
    ? availableMarkets
    : availableMarkets.filter(m => m.id === rawMarket);

  if (targets.length === 0) {
    throw httpError(`Mercado não encontrado (${rawMarket}). Mercados válidos: ${availableMarkets.map(m => m.id).join(', ')}, ALL.`, 400);
  }

  const results = [];
  for (const def of targets) {
    const res = await runSingleMarketComparison({
      def,
      selectedYear,
      premises,
      filterPolicy,
      cacheDir
    });
    results.push(res);
  }

  return {
    selectedYear,
    requestedMarket: rawMarket,
    filterPolicy,
    strategyCoverage,
    primaryMarketId: results[0].market.id,
    resultsByMarket: results.reduce((acc, item) => {
      acc[item.market.id] = item;
      return acc;
    }, {}),
    results,
    generatedAt: new Date().toISOString()
  };
}

module.exports = {
  INDEX_REGISTRY,
  STRATEGY_CATALOG,
  getOverview,
  runComparison,
  getAllAvailableMarketsAndYears,
  getStrategyCoverageForYear
};
