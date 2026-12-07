'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Model = require('../../frontend/asset-setup-stats-model');
const TickerChartModel = require('../../frontend/ticker-chart-model');
const OpportunityRadarModel = require('../../frontend/opportunity-radar-model');
const MarketCycleModel = require('../../frontend/market-cycle-model');
const tickerChart = require('./ticker-chart');
const Store = require('./asset-setup-stats-store');

const DEFAULT_JOB_STATE_PATH = path.join(__dirname, '..', 'data', 'asset-setup-stats-job-state.json');
const DEFAULT_COST_ROUNDTRIP_PCT = 0.001; // 0,05% por ponta (corretagem/emolumentos/slippage conservador)
const MAX_HOLD_BARS = 90;

let activeJobState = {
  running: false,
  mode: null,
  startedAt: null,
  finishedAt: null,
  totalTargets: 0,
  processed: 0,
  skippedUpToDate: 0,
  succeeded: 0,
  failed: 0,
  recordsWritten: 0,
  lastProcessedSymbol: null,
  lastError: null
};

function computeSmaSeries(candles, period) {
  const n = candles.length;
  const out = new Array(n).fill(null);
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    const close = Number(candles[i]?.close);
    sum += Number.isFinite(close) ? close : 0;
    if (i >= period) {
      const old = Number(candles[i - period]?.close);
      sum -= Number.isFinite(old) ? old : 0;
    }
    if (i >= period - 1) {
      out[i] = sum / period;
    }
  }
  return out;
}

/**
 * Detecta TODOS os gatilhos oficiais válidos no candle `idx` usando exclusivamente
 * dados fechados até `idx` (zero look-ahead bias).
 * Reutiliza exatamente as funções oficiais de validação do TickerChartModel / Radar.
 */
function detectOfficialSetupsAtIndex(candles, idx) {
  if (idx < 2 || !candles[idx] || !candles[idx - 1] || !candles[idx - 2]) return [];
  const c1 = candles[idx];
  const c2 = candles[idx - 1];
  const c3 = candles[idx - 2];
  const found = [];

  // 1. Inside Bar (regra oficial: stop 0,01 abaixo da mínima do candle-mãe c2, nunca no próprio c1)
  if (Number(c1.high) < Number(c2.high) && Number(c1.low) > Number(c2.low)) {
    const entry = Number((Number(c1.high) + 0.01).toFixed(2));
    const stop = Number((Number(c2.low) - 0.01).toFixed(2));
    if (entry > stop && stop > 0) {
      found.push({
        setupKey: 'INSIDE_BAR',
        setupLabel: 'Inside Bar',
        entryPrice: entry,
        stopLoss: stop
      });
    }
  }

  // 2. 1-2-3 de Compra (reutiliza TickerChartModel.validateOneTwoThreeBuyPattern)
  if (TickerChartModel && typeof TickerChartModel.validateOneTwoThreeBuyPattern === 'function') {
    const s123 = TickerChartModel.validateOneTwoThreeBuyPattern(c1, c2, c3);
    if (s123 && s123.isValid && Number(s123.entryPrice) > Number(s123.stopLoss) && Number(s123.stopLoss) > 0) {
      found.push({
        setupKey: '123_COMPRA',
        setupLabel: '1-2-3 de Compra',
        entryPrice: Number(s123.entryPrice),
        stopLoss: Number(s123.stopLoss)
      });
    }
  }

  // 3. PFR de Compra (reutiliza TickerChartModel.validatePfrBuyPattern)
  if (TickerChartModel && typeof TickerChartModel.validatePfrBuyPattern === 'function') {
    const pfr = TickerChartModel.validatePfrBuyPattern(c1, c2, c3);
    if (pfr && pfr.isValid) {
      const entry = Number((Number(c1.high) + 0.01).toFixed(2));
      const stop = Number((Number(c1.low) - 0.01).toFixed(2));
      if (entry > stop && stop > 0) {
        found.push({
          setupKey: 'PFR_COMPRA',
          setupLabel: 'PFR de Compra',
          entryPrice: entry,
          stopLoss: stop
        });
      }
    }
  }

  return found;
}

/**
 * Simula uma operação oficial (metodologia unificada Healthy Trend Trader):
 *  - Ordem de entrada válida estritamente no pregão seguinte (signalIdx + 1).
 *  - Stop inicial oficial do gatilho (prioridade conservadora se stop e alvo ocorrerem no mesmo pregão).
 *  - Saída parcial de 50% ao atingir +2R (movendo stop do restante para o breakeven).
 *  - Condução dos 50% restantes (runner) pela SMA 7 no gráfico Diário (fechamento < SMA 7 encerra).
 *  - Deduz custo operacional round-trip em unidades de R.
 */
function simulateOfficialTrade(candles, sma7, signalIdx, setup, options = {}) {
  const entryIdx = signalIdx + 1;
  if (entryIdx >= candles.length) return null;

  const entryBar = candles[entryIdx];
  const triggerPrice = Number(setup.entryPrice);
  const initialStop = Number(setup.stopLoss);

  // Validação de disparo estritamente no pregão seguinte (sem entrada atrasada)
  if (Number(entryBar.high) < triggerPrice) {
    return null;
  }

  const executedEntry = Number(entryBar.open) >= triggerPrice
    ? Number(entryBar.open)
    : triggerPrice;
  const riskPerShare = executedEntry - initialStop;
  if (!Number.isFinite(riskPerShare) || riskPerShare <= 0) {
    return null;
  }

  const target2R = executedEntry + (2 * riskPerShare);
  const costPct = Number.isFinite(Number(options.costRoundTripPct))
    ? Number(options.costRoundTripPct)
    : DEFAULT_COST_ROUNDTRIP_PCT;
  const costInR = (executedEntry * costPct) / riskPerShare;

  let currentStop = initialStop;
  let partialTaken = false;
  let partialR = 0;
  let exitPrice = null;
  let exitDate = null;
  let exitReason = null;
  let exitIdx = entryIdx;

  // Avalia stop no próprio pregão de entrada (conservador: se mínima romper stop, encerra em -1R)
  if (Number(entryBar.low) <= currentStop) {
    exitPrice = currentStop;
    exitDate = entryBar.time;
    exitReason = 'STOP_INICIAL_MESMO_PREGAO';
    const rawR = ((exitPrice - executedEntry) / riskPerShare) - costInR;
    return {
      signalDate: candles[signalIdx].time,
      entryDate: entryBar.time,
      exitDate,
      exitIdx,
      entryPrice: executedEntry,
      stopLoss: initialStop,
      exitPrice,
      exitReason,
      resultR: Number(rawR.toFixed(4))
    };
  }

  const maxIdx = Math.min(candles.length - 1, entryIdx + MAX_HOLD_BARS);
  for (let i = entryIdx + 1; i <= maxIdx; i += 1) {
    const bar = candles[i];
    const open = Number(bar.open);
    const high = Number(bar.high);
    const low = Number(bar.low);
    const close = Number(bar.close);

    // 1. Stop atingido (prioridade conservadora antes de alvo/trailing)
    if (low <= currentStop) {
      exitPrice = open <= currentStop ? open : currentStop;
      exitDate = bar.time;
      exitIdx = i;
      exitReason = partialTaken ? 'STOP_BREAKEVEN_RUNNER' : 'STOP_INICIAL';
      break;
    }

    // 2. Saída parcial de 50% em +2R (move stop do runner para breakeven)
    if (!partialTaken && high >= target2R) {
      partialTaken = true;
      partialR = 2.0;
      currentStop = executedEntry;
    }

    // 3. Condução do runner pela SMA 7 (após parcial ou em tendência)
    const sma7Val = sma7[i];
    if (partialTaken && Number.isFinite(sma7Val) && close < sma7Val) {
      exitPrice = close;
      exitDate = bar.time;
      exitIdx = i;
      exitReason = 'CONDUCAO_SMA7';
      break;
    }
  }

  // Operação ainda aberta ao fim da série histórica não entra como encerrada (evita viés de marcação)
  if (exitPrice === null) {
    return null;
  }

  const runnerR = (exitPrice - executedEntry) / riskPerShare;
  const combinedR = partialTaken
    ? (0.5 * partialR) + (0.5 * runnerR) - costInR
    : runnerR - costInR;

  return {
    signalDate: candles[signalIdx].time,
    entryDate: entryBar.time,
    exitDate,
    exitIdx,
    entryPrice: executedEntry,
    stopLoss: initialStop,
    exitPrice,
    exitReason,
    resultR: Number(combinedR.toFixed(4))
  };
}

/**
 * Constrói mapa causal de regime de mercado por data a partir das séries históricas
 * de benchmarks (IBOV, IFIX, BDRX), utilizando market-regimes-cache.json e proxies ETFs
 * oficiais na B3 (BOVA11, XFIX11, IVVB11) — sem look-ahead bias.
 */
function buildBenchmarkRegimeByDateMap(historyMapArg) {
  const out = {};
  const b3Map = historyMapArg instanceof Map
    ? historyMapArg
    : (typeof tickerChart.loadB3History === 'function' ? tickerChart.loadB3History() : new Map());
  const etfProxyByIndex = { IBOV: 'BOVA11', IFIX: 'XFIX11', BDRX: 'IVVB11' };
  const regCachePath = path.join(__dirname, '..', 'data', 'market-regimes-cache.json');
  let regCache = null;
  if (fs.existsSync(regCachePath)) {
    try {
      regCache = JSON.parse(fs.readFileSync(regCachePath, 'utf8'));
    } catch {}
  }

  for (const bench of ['IBOV', 'IFIX', 'BDRX']) {
    const dateMap = new Map();
    let series = [];

    // 1. Tenta série do benchmark em market-regimes-cache.json
    const cachedCandles = regCache?.benchmarks?.[bench]?.candles;
    if (Array.isArray(cachedCandles) && cachedCandles.length >= 30) {
      series = cachedCandles
        .map((c) => ({
          time: String(c.time || c.date || '').slice(0, 10),
          close: Number(c.close ?? c.value)
        }))
        .filter((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.time) && Number.isFinite(c.close) && c.close > 0);
    }

    // 2. Fallback/complemento oficial via ETF proxy na B3 (BOVA11 / XFIX11 / IVVB11)
    const etfSym = etfProxyByIndex[bench];
    const etfCandles = b3Map && etfSym ? b3Map.get(etfSym) : null;
    if (Array.isArray(etfCandles) && etfCandles.length >= 30) {
      const seen = new Set(series.map((s) => s.time));
      for (const c of etfCandles) {
        const iso = String(c.time || c.date || '').slice(0, 10);
        const close = Number(c.close);
        if (/^\d{4}-\d{2}-\d{2}$/.test(iso) && Number.isFinite(close) && close > 0 && !seen.has(iso)) {
          series.push({ time: iso, close });
          seen.add(iso);
        }
      }
    }

    series.sort((a, b) => a.time.localeCompare(b.time));
    const sma7 = computeSmaSeries(series, 7);
    const sma200 = computeSmaSeries(series, 200);
    for (let i = 25; i < series.length; i += 1) {
      const c = series[i].close;
      const s7 = sma7[i];
      const s200 = sma200[i];
      let isPositive = false;
      if (Number.isFinite(s200) && Number.isFinite(s7)) {
        isPositive = c > s200 && s7 >= s200;
      } else if (Number.isFinite(s7)) {
        const s20 = series.slice(i - 19, i + 1).reduce((acc, x) => acc + x.close, 0) / 20;
        isPositive = c > s7 && s7 >= s20;
      }
      dateMap.set(series[i].time, isPositive ? Model.MARKET_REGIMES.POSITIVE : Model.MARKET_REGIMES.DEFENSIVE);
    }

    out[bench] = dateMap;
  }
  return out;
}

function resolveBenchmarkForMarket(market) {
  const m = String(market || 'IBOV').toUpperCase();
  if (m === 'IFIX') return 'IFIX';
  if (m === 'BDRS' || m === 'BDR') return 'BDRX';
  return 'IBOV';
}

/**
 * Executa o backtest causal de um único ativo para os setups oficiais,
 * separando estritamente:
 *  - ALL (geral sem filtro de regime)
 *  - POSITIVE (ciclo de mercado positivo usado pelo Radar)
 *  - DEFENSIVE (ciclo em defesa)
 */
function backtestAssetSetups(rawSymbol, rawCandles, options = {}) {
  const symbol = Model.normalizeSymbol(rawSymbol);
  const market = options.market || OpportunityRadarModel.resolveMarketCategory({ symbol });
  const benchmarkKey = resolveBenchmarkForMarket(market);
  const benchmarkDateMap = options.benchmarkRegimeMap?.[benchmarkKey] || options.benchmarkDateMap || null;
  const ruleVersion = String(options.ruleVersion || Model.RULE_VERSION);
  const calculatedAt = options.calculatedAt || new Date().toISOString();

  const candles = (Array.isArray(rawCandles) ? rawCandles : [])
    .filter((c) => c && c.time && Number(c.open) > 0 && Number(c.high) > 0 && Number(c.low) > 0 && Number(c.close) > 0)
    .slice()
    .sort((a, b) => String(a.time).localeCompare(String(b.time)));

  const lastCandleDate = candles.length ? String(candles[candles.length - 1].time).slice(0, 10) : null;
  const periodStart = candles.length ? String(candles[0].time).slice(0, 10) : null;
  const periodEnd = lastCandleDate;

  const sma7 = computeSmaSeries(candles, 7);
  const sma200 = computeSmaSeries(candles, 200);

  // Agrupamento estritamente separado por setupKey e por regime
  const tradesBySetupAndRegime = {};
  for (const s of Model.OFFICIAL_SETUPS) {
    tradesBySetupAndRegime[s.key] = {
      ALL: [],
      POSITIVE: [],
      DEFENSIVE: []
    };
  }

  // Controle anti-sobreposição por setup: não abre nova posição no mesmo setup enquanto a anterior estiver aberta
  const lastExitIdxBySetup = {};
  const startIdx = Math.min(candles.length, 25);

  for (let i = startIdx; i < candles.length - 1; i += 1) {
    // Regra oficial do Radar: SMA 200 ascendente quando há histórico >= 205 pregões
    if (i >= 205 && Number.isFinite(sma200[i]) && Number.isFinite(sma200[i - 5])) {
      if (sma200[i] <= sma200[i - 5]) continue;
    }

    // Regra oficial de liquidez mínima (>= 500 negócios/dia) quando campo trades estiver presente
    const barTrades = Number(candles[i].trades ?? candles[i].negocios);
    if (options.enforceMinTrades !== false && Number.isFinite(barTrades) && barTrades > 0 && barTrades < 500) {
      continue;
    }

    const detected = detectOfficialSetupsAtIndex(candles, i);
    if (detected.length === 0) continue;

    const signalDate = String(candles[i].time).slice(0, 10);
    const regimeAtSignal = benchmarkDateMap && benchmarkDateMap.has(signalDate)
      ? benchmarkDateMap.get(signalDate)
      : null;

    for (const setup of detected) {
      if (!tradesBySetupAndRegime[setup.setupKey]) continue;
      if (lastExitIdxBySetup[setup.setupKey] !== undefined && i <= lastExitIdxBySetup[setup.setupKey]) {
        continue;
      }

      const trade = simulateOfficialTrade(candles, sma7, i, setup, options);
      if (!trade) continue;

      lastExitIdxBySetup[setup.setupKey] = trade.exitIdx;
      tradesBySetupAndRegime[setup.setupKey].ALL.push(trade);
      if (regimeAtSignal === Model.MARKET_REGIMES.POSITIVE) {
        tradesBySetupAndRegime[setup.setupKey].POSITIVE.push(trade);
      } else if (regimeAtSignal === Model.MARKET_REGIMES.DEFENSIVE) {
        tradesBySetupAndRegime[setup.setupKey].DEFENSIVE.push(trade);
      }
    }
  }

  const records = [];
  for (const s of Model.OFFICIAL_SETUPS) {
    for (const regime of [Model.MARKET_REGIMES.ALL, Model.MARKET_REGIMES.POSITIVE, Model.MARKET_REGIMES.DEFENSIVE]) {
      const list = tradesBySetupAndRegime[s.key][regime];
      const rec = Model.aggregateTradesToStatRecord(list, {
        symbol,
        market,
        setupKey: s.key,
        setupLabel: s.label,
        marketRegime: regime,
        ruleVersion,
        periodStart,
        periodEnd,
        lastCandleDate,
        barsAnalyzed: candles.length,
        calculatedAt,
        diagnostics: {
          benchmarkUsed: benchmarkKey,
          costRoundTripPct: Number.isFinite(Number(options.costRoundTripPct)) ? Number(options.costRoundTripPct) : DEFAULT_COST_ROUNDTRIP_PCT,
          exitMethodology: 'PARCIAL_50_2R_RUNNER_SMA7'
        }
      });
      records.push(rec);
    }
  }

  return {
    symbol,
    market,
    barsAnalyzed: candles.length,
    lastCandleDate,
    records,
    tradesBySetupAndRegime
  };
}

function saveJobCheckpoint(stateObj, checkpointPath = DEFAULT_JOB_STATE_PATH) {
  try {
    const dir = path.dirname(checkpointPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(checkpointPath, JSON.stringify(stateObj, null, 2), 'utf8');
  } catch (err) {
    console.warn('[asset-setup-stats-engine] Falha ao gravar checkpoint:', err.message);
  }
}

function readJobCheckpoint(checkpointPath = DEFAULT_JOB_STATE_PATH) {
  try {
    if (fs.existsSync(checkpointPath)) {
      return JSON.parse(fs.readFileSync(checkpointPath, 'utf8'));
    }
  } catch {}
  return null;
}

/**
 * Executa carga inicial em lotes (retomável) ou atualização incremental
 * somente dos ativos afetados por novos candles diários ou marcados como STALE/ERROR.
 * Cede o event loop entre lotes para nunca bloquear requisições da interface.
 */
async function runBatchUpdate(options = {}) {
  const mode = String(options.mode || 'INCREMENTAL').toUpperCase();
  const batchSize = Math.max(1, Math.min(100, Number(options.batchSize) || 20));
  const storePath = options.storePath || undefined;
  const checkpointPath = options.checkpointPath || DEFAULT_JOB_STATE_PATH;
  const ruleVersion = String(options.ruleVersion || Model.RULE_VERSION);

  const historyMap = options.historyMap instanceof Map
    ? options.historyMap
    : tickerChart.loadB3History();

  const benchmarkRegimeMap = options.benchmarkRegimeMap || buildBenchmarkRegimeByDateMap();
  const existingBySymbol = await Store.getLastCalculatedCandleBySymbol({ storePath, ruleVersion });

  // Filtra universo de candidatos (ativos com histórico mínimo >= 30 pregões e liquidez básica quando em universo completo)
  let candidateSymbols = Array.isArray(options.symbols) && options.symbols.length > 0
    ? options.symbols.map(Model.normalizeSymbol).filter(Boolean)
    : Array.from(historyMap.keys()).filter((sym) => {
        const arr = historyMap.get(sym);
        if (!Array.isArray(arr) || arr.length < 30) return false;
        const lastTrades = Number(arr[arr.length - 1]?.trades ?? arr[arr.length - 1]?.negocios);
        if (Number.isFinite(lastTrades) && lastTrades > 0 && lastTrades < 500) return false;
        return true;
      });

  candidateSymbols = [...new Set(candidateSymbols)].sort();

  // Retomada após falha quando resume=true
  if (options.resume === true) {
    const prev = readJobCheckpoint(checkpointPath);
    if (prev && Array.isArray(prev.remainingSymbols) && prev.remainingSymbols.length > 0) {
      const remSet = new Set(prev.remainingSymbols);
      candidateSymbols = candidateSymbols.filter((s) => remSet.has(s));
    }
  }

  // Filtragem incremental: só recalcula ativos novos, com novo candle diário, ou STALE/ERROR
  const toProcess = [];
  let skippedUpToDate = 0;

  for (const sym of candidateSymbols) {
    const candles = historyMap.get(sym) || [];
    const latestCandleDate = candles.length ? String(candles[candles.length - 1].time).slice(0, 10) : null;
    const prev = existingBySymbol.get(sym);

    if (
      mode === 'INCREMENTAL' &&
      prev &&
      !prev.hasStale &&
      prev.lastCandleDate &&
      latestCandleDate &&
      prev.lastCandleDate >= latestCandleDate
    ) {
      skippedUpToDate += 1;
      continue;
    }
    toProcess.push(sym);
  }

  activeJobState = {
    running: true,
    mode,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    totalTargets: toProcess.length,
    processed: 0,
    skippedUpToDate,
    succeeded: 0,
    failed: 0,
    recordsWritten: 0,
    lastProcessedSymbol: null,
    lastError: null
  };

  for (let start = 0; start < toProcess.length; start += batchSize) {
    const slice = toProcess.slice(start, start + batchSize);
    const batchRecords = [];

    for (const sym of slice) {
      try {
        const candles = historyMap.get(sym) || [];
        const res = backtestAssetSetups(sym, candles, {
          benchmarkRegimeMap,
          ruleVersion,
          costRoundTripPct: options.costRoundTripPct,
          enforceMinTrades: options.enforceMinTrades
        });
        batchRecords.push(...res.records);
        activeJobState.succeeded += 1;
      } catch (err) {
        activeJobState.failed += 1;
        activeJobState.lastError = `${sym}: ${err.message}`;
        batchRecords.push({
          symbol: sym,
          market: OpportunityRadarModel.resolveMarketCategory({ symbol: sym }),
          setupKey: '123_COMPRA',
          setupLabel: '1-2-3 de Compra',
          marketRegime: 'ALL',
          ruleVersion,
          status: Model.STATUSES.ERROR,
          totalTrades: 0,
          winRate: null,
          errorMessage: err.message,
          calculatedAt: new Date().toISOString()
        });
      }
      activeJobState.processed += 1;
      activeJobState.lastProcessedSymbol = sym;
    }

    if (batchRecords.length > 0) {
      const written = await Store.upsertBatch(batchRecords, { storePath });
      activeJobState.recordsWritten += written.length;
    }

    // Grava checkpoint de progresso para permitir retomada em caso de queda
    const remainingSymbols = toProcess.slice(start + slice.length);
    if (options.persistCheckpoint !== false) {
      saveJobCheckpoint({
        ...activeJobState,
        remainingSymbols,
        updatedAt: new Date().toISOString()
      }, checkpointPath);
    }

    // Cede o event loop entre lotes para nunca travar a UI/API
    await new Promise((resolve) => setImmediate(resolve));
  }

  activeJobState.running = false;
  activeJobState.finishedAt = new Date().toISOString();

  if (options.persistCheckpoint !== false) {
    saveJobCheckpoint({
      ...activeJobState,
      remainingSymbols: [],
      updatedAt: activeJobState.finishedAt
    }, checkpointPath);
  }

  return { ...activeJobState };
}

function triggerBackgroundJob(options = {}) {
  if (activeJobState.running) {
    return {
      started: false,
      reason: 'Já existe um processamento de estatísticas em andamento.',
      jobStatus: { ...activeJobState }
    };
  }

  // Dispara de forma assíncrona sem bloquear a resposta HTTP
  setImmediate(() => {
    runBatchUpdate(options).catch((err) => {
      activeJobState.running = false;
      activeJobState.lastError = err.message;
      activeJobState.finishedAt = new Date().toISOString();
      console.error('[asset-setup-stats-engine] Erro no job em background:', err.message);
    });
  });

  return {
    started: true,
    jobStatus: { ...activeJobState, running: true, mode: String(options.mode || 'INCREMENTAL').toUpperCase() }
  };
}

function getJobStatus() {
  return { ...activeJobState };
}

module.exports = {
  DEFAULT_COST_ROUNDTRIP_PCT,
  detectOfficialSetupsAtIndex,
  simulateOfficialTrade,
  buildBenchmarkRegimeByDateMap,
  backtestAssetSetups,
  runBatchUpdate,
  triggerBackgroundJob,
  getJobStatus
};
