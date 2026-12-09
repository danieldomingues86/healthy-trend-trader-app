const crypto = require('node:crypto');
const Sma200StochExperimentModel = require('../../frontend/sma200-stoch-experiment-model.js');
const volatilitySimulator = require('./volatility-simulator');
const tradeSimulator = require('./trade-simulator');

const inMemoryExperimentRuns = new Map();

function invalid(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function resolvePeriodDates(period, startDate, endDate) {
  if (startDate || endDate) {
    return {
      startDate: startDate ? String(startDate).slice(0, 10) : null,
      endDate: endDate ? String(endDate).slice(0, 10) : null
    };
  }
  const p = String(period || '365').trim().toUpperCase();
  if (p === 'ALL' || p === 'MAX') {
    return { startDate: null, endDate: null };
  }
  const days = Number(p);
  if (!Number.isFinite(days) || days <= 0) {
    return { startDate: null, endDate: null };
  }
  const end = new Date();
  const start = new Date(end.getTime() - Math.round(days * 1.45) * 86400000);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10)
  };
}

function resolveBenchmarkCandles(candlesMap, market) {
  const m = String(market || 'B3').toUpperCase();
  const candidates = m === 'US' ? ['QQQ', 'SPY', '^IXIC'] : ['IBOV', '^BVSP', 'BOVA11'];
  for (const sym of candidates) {
    const arr = candlesMap instanceof Map ? candlesMap.get(sym) : (candlesMap ? candlesMap[sym] : null);
    if (Array.isArray(arr) && arr.length >= 205) return arr;
  }
  return null;
}

/**
 * Executa o experimento isolado SMA 200 + SMA 20 + Estocástico Lento (8) no timeframe Diário.
 */
async function runExperiment({
  userId = 'demo-user',
  name = null,
  universe = 'IBOV',
  market = 'B3',
  assetClasses = null,
  symbols = null,
  period = '365',
  startDate = null,
  endDate = null,
  initialCapital = 100000,
  parameters = {}
} = {}) {
  const dates = resolvePeriodDates(period, startDate, endDate);
  if (dates.startDate && dates.endDate && dates.startDate > dates.endDate) {
    throw invalid('A Data Inicial não pode ser maior que a Data Final.', 400);
  }

  let validatedParams;
  try {
    validatedParams = Sma200StochExperimentModel.validateConfig({
      ...parameters,
      initialCapital
    });
  } catch (err) {
    throw invalid(err.message, 400);
  }

  const { candlesMap, metadataMap, universeSymbols } = volatilitySimulator.loadUniverseCandles(
    universe,
    market,
    { assetClasses, symbols }
  );

  if (!candlesMap || (candlesMap instanceof Map ? candlesMap.size === 0 : Object.keys(candlesMap).length === 0)) {
    throw invalid('Dados históricos diários indisponíveis para o universo solicitado.', 503);
  }

  const benchmarkCandles = resolveBenchmarkCandles(candlesMap, market);
  const result = Sma200StochExperimentModel.simulateUniverse(candlesMap, {
    symbols: universeSymbols,
    metadataMap,
    universe,
    market,
    startDate: dates.startDate,
    endDate: dates.endDate,
    benchmarkCandles,
    parameters: validatedParams
  });

  const runId = crypto.randomUUID();
  const record = {
    id: runId,
    userId,
    name: name || `${Sma200StochExperimentModel.EXPERIMENT_NAME} (${universe})`,
    createdAt: new Date().toISOString(),
    ...result
  };

  inMemoryExperimentRuns.set(runId, record);
  return record;
}

function listHistory(userId) {
  const items = [];
  for (const rec of inMemoryExperimentRuns.values()) {
    if (!userId || rec.userId === userId) {
      items.push({
        id: rec.id,
        name: rec.name,
        experimentId: rec.experimentId,
        universe: rec.universe,
        market: rec.market,
        period: rec.period,
        metrics: rec.metrics,
        liquidityStats: rec.liquidityStats,
        createdAt: rec.createdAt
      });
    }
  }
  return items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function getRun(userId, runId) {
  const rec = inMemoryExperimentRuns.get(runId);
  if (!rec || (userId && rec.userId !== userId)) {
    throw invalid('Execução do experimento não encontrada.', 404);
  }
  return rec;
}

function aggregateCurrentSimulatorBaseline(trendSims, initialCapital = 100000) {
  const list = Array.isArray(trendSims) ? trendSims : [];
  const closed = list.filter(s => s && (s.status === 'CLOSED' || s.closedAt || Number.isFinite(Number(s.rMultiple))));
  if (closed.length === 0) {
    return {
      id: 'TREND_FOLLOWING_CURRENT',
      name: 'Simulador Atual (Trend Following)',
      metrics: {
        totalTrades: 0,
        winRate: 0,
        expectancyR: 0,
        profitFactor: 0,
        avgWinPct: 0,
        avgLossPct: 0,
        totalRMultiple: 0,
        maxDrawdownPct: 0,
        avgMaePct: 0,
        avgMfePct: 0,
        totalReturnPct: 0
      }
    };
  }

  const wins = closed.filter(s => Number(s.rMultiple || s.pnl || 0) > 0);
  const losses = closed.filter(s => Number(s.rMultiple || s.pnl || 0) <= 0);
  const totalR = closed.reduce((acc, s) => acc + Number(s.rMultiple || 0), 0);
  const grossWin = wins.reduce((acc, s) => acc + Math.max(0, Number(s.pnl || s.rMultiple || 0)), 0);
  const grossLoss = Math.abs(losses.reduce((acc, s) => acc + Math.min(0, Number(s.pnl || s.rMultiple || 0)), 0));
  const netPnl = closed.reduce((acc, s) => acc + Number(s.pnl || 0), 0);

  return {
    id: 'TREND_FOLLOWING_CURRENT',
    name: 'Simulador Atual (Trend Following)',
    metrics: {
      totalTrades: closed.length,
      winRate: Number(((wins.length / closed.length) * 100).toFixed(2)),
      expectancyR: Number((totalR / closed.length).toFixed(3)),
      profitFactor: grossLoss > 0 ? Number((grossWin / grossLoss).toFixed(3)) : (grossWin > 0 ? 99.99 : 0),
      avgWinPct: wins.length > 0 ? Number((wins.reduce((a, s) => a + Number(s.returnPct || 0), 0) / wins.length).toFixed(2)) : 0,
      avgLossPct: losses.length > 0 ? Number((losses.reduce((a, s) => a + Number(s.returnPct || 0), 0) / losses.length).toFixed(2)) : 0,
      totalRMultiple: Number(totalR.toFixed(2)),
      maxDrawdownPct: 0,
      avgMaePct: 0,
      avgMfePct: 0,
      totalReturnPct: initialCapital > 0 ? Number(((netPnl / initialCapital) * 100).toFixed(2)) : 0
    }
  };
}

/**
 * Compara o experimento isolado com o simulador atual sem misturar resultados.
 */
async function compareWithCurrentSimulator({
  userId = 'demo-user',
  runId = null,
  experimentOptions = {},
  baselineMetrics = null
} = {}) {
  const experimentResult = runId
    ? getRun(userId, runId)
    : await runExperiment({ userId, ...experimentOptions });

  let baseline = null;
  if (baselineMetrics && typeof baselineMetrics === 'object') {
    baseline = {
      id: baselineMetrics.id || 'TREND_FOLLOWING_CURRENT',
      name: baselineMetrics.name || 'Simulador Atual (Trend Following)',
      metrics: baselineMetrics.metrics || baselineMetrics
    };
  } else {
    let existingTrend = [];
    try {
      const listed = await tradeSimulator.list(userId);
      existingTrend = Array.isArray(listed) ? listed : (listed && Array.isArray(listed.simulations) ? listed.simulations : []);
    } catch (_) {}
    baseline = aggregateCurrentSimulatorBaseline(existingTrend, experimentResult.parameters?.initialCapital || 100000);
  }

  return {
    experimentResult,
    comparison: Sma200StochExperimentModel.compareWithBaseline(experimentResult, baseline)
  };
}

module.exports = {
  runExperiment,
  listHistory,
  getRun,
  compareWithCurrentSimulator,
  aggregateCurrentSimulatorBaseline
};
