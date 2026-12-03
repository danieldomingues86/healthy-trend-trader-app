const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const database = require('./database');
const model = require('../../frontend/trade-simulator-model');
let MarketCycleModel = null;
try {
  MarketCycleModel = require('../../frontend/market-cycle-model');
} catch {
  // Opcional para ambientes de teste isolados
}
let LiquidityGateModel = null;
try {
  LiquidityGateModel = require('../../frontend/liquidity-gate-model');
} catch {
  // Opcional para ambientes de teste isolados
}
const { parseYearMatrix } = require('./b3-index-history');
let tickerChart = null;
try {
  tickerChart = require('./ticker-chart');
} catch {
  // Opcional para ambientes de teste isolados
}

let _cachedBenchmarkCycleMap = null;

function isoFromCompact(value) {
  const s = String(value);
  return /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : s.slice(0, 10);
}

function loadIndexSeries(symbol = 'IBOV', cacheDirectory = path.join(__dirname, '..', 'data', 'b3-index-history-cache')) {
  const rows = [];
  if (!fs.existsSync(cacheDirectory)) return rows;
  for (const file of fs.readdirSync(cacheDirectory)) {
    const m = file.match(new RegExp(`^b3-index-${symbol}-(\\d{4})\\.json$`));
    if (!m) continue;
    try {
      const payload = JSON.parse(fs.readFileSync(path.join(cacheDirectory, file), 'utf8'));
      for (const item of parseYearMatrix(Number(m[1]), payload)) {
        rows.push({ date: isoFromCompact(item.date), close: item.close });
      }
    } catch {
      // Ignora arquivo corrompido
    }
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  return rows;
}

function loadBenchmarkCandles(benchmarkSymbol) {
  const sym = String(benchmarkSymbol || 'IBOV').toUpperCase().trim();
  if (sym === 'QQQ' || sym === 'SP500' || sym === 'SPY') {
    if (tickerChart && typeof tickerChart.loadNasdaqHistory === 'function') {
      try {
        const nasdaq = tickerChart.loadNasdaqHistory();
        const target = sym === 'SP500' ? 'SPY' : sym;
        if (nasdaq && nasdaq.has(target)) {
          return nasdaq.get(target);
        }
      } catch (_) {}
    }
  }

  try {
    const rawSeries = loadIndexSeries(sym);
    if (Array.isArray(rawSeries) && rawSeries.length > 0) {
      return rawSeries.map((r, i) => {
        const prevC = i > 0 ? rawSeries[i - 1].close : r.close;
        const open = prevC;
        const close = r.close;
        const spread = Math.abs(close - open);
        const shadow = Math.max(close * 0.0018, spread * 0.3);
        const iso = String(r.date || r.time).slice(0, 10);
        return {
          time: iso,
          date: iso,
          open: Number(open.toFixed(2)),
          high: Number((Math.max(open, close) + shadow).toFixed(2)),
          low: Number((Math.min(open, close) - shadow).toFixed(2)),
          close: Number(close.toFixed(2)),
          volume: 0
        };
      });
    }
  } catch (_) {}

  try {
    const regCachePath = path.join(__dirname, '..', 'data', 'market-regimes-cache.json');
    if (fs.existsSync(regCachePath)) {
      const reg = JSON.parse(fs.readFileSync(regCachePath, 'utf8'));
      if (reg && reg.benchmarks && reg.benchmarks[sym] && Array.isArray(reg.benchmarks[sym].candles)) {
        return reg.benchmarks[sym].candles.map(c => ({
          time: String(c.time || c.date).slice(0, 10),
          date: String(c.time || c.date).slice(0, 10),
          open: Number(c.open || c.close),
          high: Number(c.high || c.close),
          low: Number(c.low || c.close),
          close: Number(c.close),
          volume: Number(c.volume || 0)
        }));
      }
    }
  } catch (_) {}

  return [];
}

function getPrecomputedBenchmarkCycleMap() {
  if (_cachedBenchmarkCycleMap) return _cachedBenchmarkCycleMap;
  const map = new Map();
  if (!MarketCycleModel) return map;

  const b3 = (tickerChart && typeof tickerChart.loadB3History === 'function') ? tickerChart.loadB3History() : null;
  const etfProxyByIndex = { IBOV: 'BOVA11', SMLL: 'SMAL11', IFIX: 'XFIX11', BDRX: 'IVVB11' };
  for (const bSym of ['IBOV', 'SMLL', 'IFIX', 'BDRX']) {
    try {
      const series = loadIndexSeries(bSym);
      const seenDates = new Set(series.map(c => c.date));
      const etfSym = etfProxyByIndex[bSym];
      const etfSeries = (b3 && etfSym && b3.get(etfSym)) ? b3.get(etfSym) : null;
      if (Array.isArray(etfSeries) && etfSeries.length >= 30) {
        const normalizedEtf = etfSeries.map(c => ({
          date: String(c.time || c.date || '').slice(0, 10),
          time: String(c.time || c.date || '').slice(0, 10),
          open: Number(c.open || c.close),
          high: Number(c.high || c.close),
          low: Number(c.low || c.close),
          close: Number(c.close),
          volume: Number(c.volume || 0)
        }));
        const etfReadings = typeof MarketCycleModel.buildMarketCycleReadingsSeries === 'function'
          ? MarketCycleModel.buildMarketCycleReadingsSeries(normalizedEtf)
          : null;
        for (let i = 29; i < normalizedEtf.length; i++) {
          const d = normalizedEtf[i].date;
          if (d && !seenDates.has(d)) {
            const reading = etfReadings ? etfReadings[i] : MarketCycleModel.scoreMarketCycleFromCandles(normalizedEtf.slice(0, i + 1));
            const perm = MarketCycleModel.validateMarketPermissionForBuy({ ...reading, benchmarkSymbol: bSym });
            map.set(`${bSym}:${d}`, perm);
          }
        }
      }
      const seriesReadings = typeof MarketCycleModel.buildMarketCycleReadingsSeries === 'function'
        ? MarketCycleModel.buildMarketCycleReadingsSeries(series)
        : null;
      for (let i = 29; i < series.length; i++) {
        const reading = seriesReadings ? seriesReadings[i] : MarketCycleModel.scoreMarketCycleFromCandles(series.slice(0, i + 1));
        const perm = MarketCycleModel.validateMarketPermissionForBuy({ ...reading, benchmarkSymbol: bSym });
        map.set(`${bSym}:${series[i].date}`, perm);
      }
    } catch {
      // Ignora erro de índice específico
    }
  }

  if (tickerChart) {
    try {
      const nasdaq = typeof tickerChart.loadNasdaqHistory === 'function' ? tickerChart.loadNasdaqHistory() : null;
      if (nasdaq && nasdaq.has('QQQ')) {
        const qqq = nasdaq.get('QQQ');
        const qqqReadings = typeof MarketCycleModel.buildMarketCycleReadingsSeries === 'function'
          ? MarketCycleModel.buildMarketCycleReadingsSeries(qqq)
          : null;
        for (let i = 29; i < qqq.length; i++) {
          const d = qqq[i].time || qqq[i].date;
          const reading = qqqReadings ? qqqReadings[i] : MarketCycleModel.scoreMarketCycleFromCandles(qqq.slice(0, i + 1));
          const perm = MarketCycleModel.validateMarketPermissionForBuy({ ...reading, benchmarkSymbol: 'QQQ' });
          map.set(`QQQ:${d}`, perm);
        }
      }
    } catch {
      // Ignora se Nasdaq não estiver carregado
    }
  }

  _cachedBenchmarkCycleMap = map;
  return map;
}

function invalid(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function toIsoDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

function mapSimulation(row) {
  if (!row) return null;
  const mapped = {
    id: row.id,
    userId: row.user_id,
    symbol: row.symbol,
    companyName: row.company_name || '',
    triggerName: row.trigger_name,
    grade: row.grade || '',
    sector: row.sector || '',
    signalDate: toIsoDate(row.signal_date),
    entryPrice: Number(row.entry_price),
    stopLoss: Number(row.stop_loss),
    status: row.status,
    marketCycle: row.market_cycle || 'Positivo',
    marketPermission: row.market_permission
      ? (typeof row.market_permission === 'string' ? JSON.parse(row.market_permission) : row.market_permission)
      : null,
    rsScore: row.rs_score != null ? Number(row.rs_score) : (row.rsScore != null ? Number(row.rsScore) : undefined),
    simulationMode: row.simulation_mode || row.simulationMode || 'OFFICIAL',
    ruleVersion: row.rule_version || row.ruleVersion || undefined,
    executedEntryPrice: row.executed_entry_price != null ? Number(row.executed_entry_price) : null,
    entryDate: toIsoDate(row.entry_date),
    currentStop: row.current_stop != null ? Number(row.current_stop) : null,
    currentPrice: row.current_price != null ? Number(row.current_price) : null,
    exitPrice: row.exit_price != null ? Number(row.exit_price) : null,
    exitDate: toIsoDate(row.exit_date),
    exitReason: row.exit_reason || null,
    resultR: row.result_r != null ? Number(row.result_r) : null,
    mfeR: row.mfe_r != null ? Number(row.mfe_r) : null,
    maeR: row.mae_r != null ? Number(row.mae_r) : null,
    entryMarketDirection: row.entry_market_direction || null,
    entryMarketVolatility: row.entry_market_volatility || null,
    entryMarketRegime: row.entry_market_regime || null,
    entryMarketBenchmark: row.entry_market_benchmark || null,
    entryRegimeReferenceDate: toIsoDate(row.entry_regime_reference_date) || null,
    timeline: Array.isArray(row.timeline) ? row.timeline : (typeof row.timeline === 'string' ? JSON.parse(row.timeline || '[]') : []),
    managementScenario: row.management_scenario || '2R',
    scaleIn: row.scale_in ? (typeof row.scale_in === 'string' ? JSON.parse(row.scale_in) : row.scale_in) : null,
    notes: row.notes || '',
    createdAt: row.created_at ? (row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at)) : null,
    updatedAt: row.updated_at ? (row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at)) : null,
    structure: row.structure ? (typeof row.structure === 'string' ? JSON.parse(row.structure) : row.structure) : null,
    ttt1R: row.ttt_1r != null ? Number(row.ttt_1r) : (row.ttt1R != null ? Number(row.ttt1R) : null),
    ttt2R: row.ttt_2r != null ? Number(row.ttt_2r) : (row.ttt2R != null ? Number(row.ttt2R) : null),
    ttt3R: row.ttt_3r != null ? Number(row.ttt_3r) : (row.ttt3R != null ? Number(row.ttt3R) : null),
    expansionAfterBreakout: row.expansion_after_breakout
      ? (typeof row.expansion_after_breakout === 'string' ? JSON.parse(row.expansion_after_breakout) : row.expansion_after_breakout)
      : (row.expansionAfterBreakout || null)
  };
  mapped.durationDays = row.duration_days != null
    ? Number(row.duration_days)
    : (typeof model.calculateTradeDurationDays === 'function' ? model.calculateTradeDurationDays(mapped) : null);
  mapped.visionAtivo = (typeof model.getTradeVisionAtivo === 'function')
    ? model.getTradeVisionAtivo(mapped)
    : null;
  return typeof model.sanitizeAndNormalizeSimulation === 'function'
    ? model.sanitizeAndNormalizeSimulation(mapped)
    : mapped;
}

/**
 * Retorna as simulações do usuário. Caso não haja registros no banco,
 * retorna a lista padrão de simulações idênticas ao design aprovado.
 */
async function list(userId, client = database, options = {}) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);

  const isResearchMode = options && options.environment === 'RESEARCH';

  const result = await client.query(
    `SELECT * FROM app.trade_simulations
     WHERE user_id = $1 AND trigger_name != 'Pullback'
     ORDER BY signal_date DESC, created_at DESC`,
    [userId]
  );

  let simulations;
  if (!result.rows || result.rows.length === 0) {
    // Retorna as simulações de referência calibradas sem Pullback
    simulations = model.getDefaultSeedSimulations('2R');
  } else {
    simulations = result.rows.map(mapSimulation).filter(s => s && s.triggerName !== 'Pullback');
    const benchmarkCycleMap = getPrecomputedBenchmarkCycleMap();
    if (tickerChart && (typeof model.validateDailySmaAlignment === 'function' || typeof model.validateDailyEmaAlignment === 'function')) {
      try {
        const seedKeys = new Set(
          (model.getDefaultSeedSimulations('2R') || []).map(s => `${String(s.symbol).toUpperCase()}:${String(s.signalDate).slice(0, 10)}`)
        );
        const b3 = typeof tickerChart.loadB3History === 'function' ? tickerChart.loadB3History() : null;
        const nasdaq = typeof tickerChart.loadNasdaqHistory === 'function' ? tickerChart.loadNasdaqHistory() : null;
        simulations = simulations.filter(s => {
          const sym = String(s.symbol || '').toUpperCase().trim();
          const sDate = String(s.signalDate || '').slice(0, 10);
          if (seedKeys.has(`${sym}:${sDate}`)) return true;

          // REGRA MANDATÓRIA (P0) MODO OFICIAL: Ciclo de Mercado Defensivo BLOQUEIA entradas de compra
          if (!isResearchMode && MarketCycleModel) {
            const benchInfo = MarketCycleModel.getBenchmarkForAsset(sym, s.sector);
            const perm = benchmarkCycleMap.get(`${benchInfo.symbol}:${sDate}`);
            if (perm) {
              if (!perm.isPermitted) return false;
              s.marketPermission = perm;
            } else if (sDate && sDate < '2026-07-01') {
              return false;
            }
          }

          // REGRA MANDATÓRIA MODO OFICIAL: Grade D possui risco zero (bloqueio automático) e RS >= 80
          if (!isResearchMode && (s.simulationMode === 'OFFICIAL' || !s.simulationMode)) {
            if (s.grade === 'D') {
              return false;
            }
            if (s.rsScore == null || Number(s.rsScore) < 80) {
              return false;
            }
          }

          const hist = (b3 && b3.get(sym)) || (nasdaq && nasdaq.get(sym)) || null;
          if (!hist || !sDate) return true;
          const idx = hist.findIndex(c => c.time === sDate);
          if (idx < 2) return true;
          const validator = model.validateDailySmaAlignment || model.validateDailyEmaAlignment;
          const alignment = validator(hist.slice(0, idx + 1));
          if (alignment && alignment.isValid) {
            s.trendAlignment = alignment;
            if (typeof model.getTradeVisionAtivo === 'function') {
              s.visionAtivo = model.getTradeVisionAtivo(s);
            }
            return true;
          }
          if (isResearchMode) {
            s.trendAlignment = alignment;
            if (typeof model.getTradeVisionAtivo === 'function') {
              s.visionAtivo = model.getTradeVisionAtivo(s);
            }
            return true;
          }
          return false;
        });
      } catch {
        // Mantém lista mapeada se histórico diário não estiver acessível no ambiente
      }
    } else if (MarketCycleModel) {
      simulations = simulations.filter(s => {
        const sym = String(s.symbol || '').toUpperCase().trim();
        const sDate = String(s.signalDate || '').slice(0, 10);

        if (!isResearchMode && (s.simulationMode === 'OFFICIAL' || !s.simulationMode)) {
          if (s.grade === 'D') {
            return false;
          }
          if (s.rsScore == null || Number(s.rsScore) < 80) {
            return false;
          }
        }

        const benchInfo = MarketCycleModel.getBenchmarkForAsset(sym, s.sector);
        const perm = benchmarkCycleMap.get(`${benchInfo.symbol}:${sDate}`);
        if (perm) return perm.isPermitted;
        return !(sDate && sDate < '2026-07-01');
      });
    }
  }

  if (options && options.strictHistoricalAudit && tickerChart && typeof model.auditAndSanitizeSimulationsBatch === 'function') {
    try {
      const b3 = typeof tickerChart.loadB3History === 'function' ? tickerChart.loadB3History() : null;
      const nasdaq = typeof tickerChart.loadNasdaqHistory === 'function' ? tickerChart.loadNasdaqHistory() : null;
      const combinedMap = new Map();
      if (b3 instanceof Map) {
        for (const [k, v] of b3.entries()) combinedMap.set(k, v);
      }
      if (nasdaq instanceof Map) {
        for (const [k, v] of nasdaq.entries()) {
          if (!combinedMap.has(k)) combinedMap.set(k, v);
        }
      }
      if (combinedMap.size > 0) {
        const sanitized = model.auditAndSanitizeSimulationsBatch(simulations, {
          candlesMap: combinedMap,
          simulationMode: isResearchMode ? 'RESEARCH' : 'OFFICIAL'
        });
        const rejectedTrades = sanitized.rejectedTrades || [];
        if (sanitized.approvedTrades.length === 0 && simulations.length > 0) {
          const fresh = await generateMass(userId, {
            period: 120,
            universe: 'IBOV',
            triggers: 'ALL',
            grades: isResearchMode ? 'ALL' : ['A', 'B', 'C'],
            targetVolume: 100,
            scenario: '2R',
            simulationMode: isResearchMode ? 'RESEARCH' : 'OFFICIAL'
          }, client);
          if (fresh && Array.isArray(fresh.simulations) && fresh.simulations.length > 0) {
            return {
              ...fresh,
              rejectedTrades,
              auditReport: {
                ...(fresh.auditReport || {}),
                rejectedTrades,
                rejectedTradesCount: rejectedTrades.length
              }
            };
          }
        }
        simulations = sanitized.approvedTrades;
        return {
          simulations,
          rejectedTrades,
          stats: sanitized.stats,
          comparison: model.compareManagementScenarios(simulations),
          hypothesisComparison: (typeof model.compareInsideBarTriggers === 'function')
            ? model.compareInsideBarTriggers(simulations)
            : null,
          auditReport: sanitized.auditReport
        };
      }
    } catch {
      // Mantém retorno padrão se cache de candles não estiver carregado
    }
  }

  const stats = model.calculateSimulatorStats(simulations);
  const comparison = model.compareManagementScenarios(simulations);
  const hypothesisComparison = (typeof model.compareInsideBarTriggers === 'function')
    ? model.compareInsideBarTriggers(simulations)
    : null;
  const auditReport = (typeof model.auditSimulationsBatch === 'function')
    ? model.auditSimulationsBatch(simulations)
    : null;
  return {
    simulations,
    stats,
    comparison,
    hypothesisComparison,
    auditReport
  };
}

/**
 * Cria uma nova simulação virtual.
 * REGRA INVIOLÁVEL: Clicar em Simular Trade NÃO executa a entrada.
 * O status inicial é SEMPRE 'WAITING_ENTRY'.
 */
async function create(userId, payload = {}, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);

  const symbol = String(payload.symbol || '').trim().toUpperCase();
  if (!symbol) throw invalid('Ativo é obrigatório.');

  const triggerName = String(payload.triggerName || '').trim();
  if (!triggerName) throw invalid('Nome do gatilho é obrigatório.');

  const entryPrice = Number(payload.entryPrice);
  if (!entryPrice || Number.isNaN(entryPrice) || entryPrice <= 0) {
    throw invalid('Preço de entrada inválido.');
  }

  const stopLoss = Number(payload.stopLoss);
  if (!stopLoss || Number.isNaN(stopLoss) || stopLoss <= 0) {
    throw invalid('Stop loss inválido.');
  }

  const rawSignalDate = toIsoDate(payload.signalDate) || new Date().toISOString().slice(0, 10);
  const signalDate = typeof model.snapToTradingDay === 'function'
    ? model.snapToTradingDay(rawSignalDate, -1)
    : rawSignalDate;
  const companyName = String(payload.companyName || '').trim();
  const grade = typeof model.normalizeSimulatorGrade === 'function'
    ? model.normalizeSimulatorGrade(payload.grade || 'A')
    : String(payload.grade || 'A').trim();
  const sector = String(payload.sector || '').trim();
  const notes = String(payload.notes || '').trim();

  const simulationMode = payload.simulationMode === 'RESEARCH' ? 'RESEARCH' : 'OFFICIAL';
  if (simulationMode === 'OFFICIAL' && grade === 'D') {
    throw invalid('ENTRADA BLOQUEADA — SETUP GRADE D NÃO É PERMITIDO NO MODO OFICIAL (ORÇAMENTO DE RISCO ZERO)', 422);
  }

  const hasExplicitRs = Object.prototype.hasOwnProperty.call(payload, 'rsScore') || payload.rsUnavailable === true;
  if (simulationMode === 'OFFICIAL' && hasExplicitRs) {
    if (payload.rsUnavailable === true || payload.rsScore === null || payload.rsScore === 'N/D' || payload.rsScore === '') {
      throw invalid('ENTRADA BLOQUEADA — FORÇA RELATIVA (RS) HISTÓRICA INDISPONÍVEL NA DATA DO SINAL', 422);
    }
    const numericRs = Number(payload.rsScore);
    if (!Number.isFinite(numericRs) || numericRs < 80) {
      throw invalid(`ENTRADA BLOQUEADA — FORÇA RELATIVA ABAIXO DO MÍNIMO OFICIAL (RS ${payload.rsScore} < 80)`, 422);
    }
  }

  let marketCycle = 'Positivo';
  let marketPermission = null;

  // REGRA MANDATÓRIA (P0): Ciclo de Mercado Defensivo BLOQUEIA entradas de compra
  if (MarketCycleModel) {
    const benchInfo = MarketCycleModel.getBenchmarkForAsset(symbol, sector);
    const benchmarkCycleMap = getPrecomputedBenchmarkCycleMap();
    const perm = benchmarkCycleMap.get(`${benchInfo.symbol}:${signalDate}`);
    if (perm && !perm.isPermitted) {
      throw invalid(`ENTRADA BLOQUEADA — ${perm.reason || 'CICLO DE MERCADO DEFENSIVO'}`, 422);
    } else if (!perm && signalDate && signalDate < '2026-07-01') {
      throw invalid('ENTRADA BLOQUEADA — CICLO DE MERCADO DEFENSIVO', 422);
    }
    if (perm) {
      marketPermission = perm;
      marketCycle = perm.isPermitted ? 'Positivo' : (perm.isUndetermined ? 'Indeterminado' : 'Defensivo');
    }
  }

  // REGRA MANDATÓRIA (P0): Liquidity Gate — avaliado após Market Permission
  if (simulationMode === 'OFFICIAL' && LiquidityGateModel) {
    let candles = null;
    if (tickerChart) {
      const b3 = typeof tickerChart.loadB3History === 'function' ? tickerChart.loadB3History() : null;
      const nasdaq = typeof tickerChart.loadNasdaqHistory === 'function' ? tickerChart.loadNasdaqHistory() : null;
      candles = (b3 && b3.get(symbol)) || (nasdaq && nasdaq.get(symbol)) || null;
    }
    if (candles && Array.isArray(candles)) {
      const liqEval = LiquidityGateModel.evaluateLiquidity({
        candles,
        targetDate: signalDate,
        symbol
      });
      if (!liqEval.isEligible) {
        throw invalid(`ENTRADA BLOQUEADA — LIQUIDEZ INSUFICIENTE: ${liqEval.reason}`, 422);
      }
    }
  }

  const id = crypto.randomUUID();
  const initialStatus = model.STATUS.WAITING_ENTRY;

  const timeline = [
    {
      type: 'SIGNAL_IDENTIFIED',
      date: signalDate,
      label: 'Gatilho identificado',
      desc: `${triggerName}${grade ? ' (' + grade + ')' : ''} em ${symbol}`
    },
    {
      type: 'SIMULATION_ADDED',
      date: signalDate,
      label: 'Simulação adicionada',
      desc: 'Registrado no Simulador de Trades'
    },
    {
      type: 'WAITING_ENTRY',
      date: signalDate,
      label: 'Aguardando entrada',
      desc: `Entrada planejada: R$ ${entryPrice.toFixed(2).replace('.', ',')} | Stop: R$ ${stopLoss.toFixed(2).replace('.', ',')}`
    }
  ];

  const rsVal = payload.rsScore != null && Number.isFinite(Number(payload.rsScore))
    ? Math.round(Number(payload.rsScore))
    : (model.OFFICIAL_SEED_RS_BY_SYMBOL[symbol] || 84);
  const simMode = payload.simulationMode || 'OFFICIAL';
  const ruleVer = payload.ruleVersion || 'v5.0-oficial (2026-10)';

  await client.query(
    `INSERT INTO app.trade_simulations (
      id, user_id, symbol, company_name, trigger_name, grade, sector,
      signal_date, entry_price, stop_loss, status,
      timeline, notes, market_cycle, market_permission,
      rs_score, simulation_mode, rule_version
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7,
      $8, $9, $10, $11,
      $12, $13, $14, $15,
      $16, $17, $18
    )`,
    [
      id, userId, symbol, companyName, triggerName, grade, sector,
      signalDate, entryPrice, stopLoss, initialStatus,
      JSON.stringify(timeline), notes,
      marketCycle, marketPermission ? JSON.stringify(marketPermission) : null,
      rsVal, simMode, ruleVer
    ]
  );

  const inserted = await client.query(
    `SELECT * FROM app.trade_simulations WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return mapSimulation(inserted.rows[0]);
}

/**
 * Atualiza campos de uma simulação (anotações, stop manual, etc.)
 */
async function update(userId, id, payload = {}, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);
  if (!id) throw invalid('ID da simulação é obrigatório.');

  const existing = await client.query(
    `SELECT * FROM app.trade_simulations WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  if (!existing.rows.length) {
    throw invalid('Simulação não encontrada.', 404);
  }

  const updates = [];
  const values = [id, userId];
  let pIdx = 3;

  if (payload.notes !== undefined) {
    updates.push(`notes = $${pIdx++}`);
    values.push(String(payload.notes || ''));
  }
  if (payload.currentStop !== undefined) {
    updates.push(`current_stop = $${pIdx++}`);
    values.push(payload.currentStop != null ? Number(payload.currentStop) : null);
  }
  if (payload.status !== undefined) {
    updates.push(`status = $${pIdx++}`);
    values.push(String(payload.status));
  }

  if (updates.length > 0) {
    await client.query(
      `UPDATE app.trade_simulations
       SET ${updates.join(', ')}
       WHERE id = $1 AND user_id = $2`,
      values
    );
  }

  const res = await client.query(
    `SELECT * FROM app.trade_simulations WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return mapSimulation(res.rows[0]);
}

/**
 * Remove uma simulação virtual.
 */
async function remove(userId, id, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);
  if (!id) throw invalid('ID da simulação é obrigatório.');

  const res = await client.query(
    `DELETE FROM app.trade_simulations WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, userId]
  );
  return { deleted: res.rows.length > 0 };
}

/**
 * Reseta as simulações para a base padrão calibrada no cenário selecionado ('2R', '2.5R' ou 'PYRAMID_1R_2R'),
 * ou delega para generateMass caso opções de massa/volume sejam informadas.
 */
async function reset(userId, options = {}, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);

  let opts = options;
  let dbClient = client;
  if (options && typeof options.query === 'function') {
    dbClient = options;
    opts = {};
  }

  if (opts && typeof opts === 'object' && (opts.mode === 'mass' || opts.universe || opts.targetVolume)) {
    return generateMass(userId, opts, dbClient);
  }

  const scenario = (typeof opts === 'string' ? opts : opts?.scenario) || '2R';

  await dbClient.query(`DELETE FROM app.trade_simulations WHERE user_id = $1`, [userId]);

  const seeds = model.generateSeedSimulationsForScenario(scenario);
  for (const s of seeds) {
    const id = crypto.randomUUID();
    const cycleInfo = model.resolveSimulationMarketCycle ? model.resolveSimulationMarketCycle(s) : { classification: 'Positivo' };
    const mCycle = s.marketCycle || cycleInfo.classification || 'Positivo';
    const mPerm = s.marketPermission ? JSON.stringify(s.marketPermission) : (cycleInfo.isVerified ? JSON.stringify({
      isPermitted: cycleInfo.isPermitted,
      benchmarkSymbol: cycleInfo.benchmarkSymbol,
      evalDate: cycleInfo.evalDate,
      price: cycleInfo.price,
      sma7: cycleInfo.sma7 || cycleInfo.ema10,
      sma200: cycleInfo.sma200 || cycleInfo.ema72,
      ema10: cycleInfo.ema10,
      ema72: cycleInfo.ema72
    }) : null);

    const rsVal = s.rsScore != null && Number.isFinite(Number(s.rsScore))
      ? Math.round(Number(s.rsScore))
      : (model.OFFICIAL_SEED_RS_BY_SYMBOL[String(s.symbol).toUpperCase()] || 84);
    const simMode = s.simulationMode || 'OFFICIAL';
    const ruleVer = s.ruleVersion || 'v5.0-oficial (2026-10)';

    await dbClient.query(
      `INSERT INTO app.trade_simulations (
        id, user_id, symbol, company_name, trigger_name, grade, sector,
        signal_date, entry_price, stop_loss, status,
        executed_entry_price, entry_date, current_stop, current_price,
        exit_price, exit_date, exit_reason, result_r, mfe_r, mae_r,
        timeline, notes, management_scenario, scale_in,
        market_cycle, market_permission,
        rs_score, simulation_mode, rule_version
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11,
        $12, $13, $14, $15,
        $16, $17, $18, $19, $20, $21,
        $22, $23, $24, $25,
        $26, $27,
        $28, $29, $30
      )`,
      [
        id, userId, s.symbol, s.companyName || '', s.triggerName, s.grade || '', s.sector || '',
        s.signalDate, s.entryPrice, s.stopLoss, s.status,
        s.executedEntryPrice, s.entryDate, s.currentStop, s.currentPrice,
        s.exitPrice, s.exitDate, s.exitReason, s.resultR, s.mfeR, s.maeR,
        JSON.stringify(s.timeline || []), s.notes || '',
        scenario, s.scaleIn ? JSON.stringify(s.scaleIn) : null,
        mCycle, mPerm,
        rsVal, simMode, ruleVer
      ]
    );
  }

  return list(userId, dbClient);
}

/**
 * Gera massa histórica de simulações em escala com base em candles reais e regras oficiais.
 */
async function generateMass(userId, payload = {}, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);

  let opts = payload;
  let dbClient = client;
  if (payload && typeof payload.query === 'function') {
    dbClient = payload;
    opts = {};
  }

  const universe = String(opts.universe || 'IBOV').toUpperCase().trim();
  const scenario = opts.scenario || '2R';
  const targetVolume = opts.targetVolume || 100;
  const period = opts.period || '12m';
  const startDate = opts.startDate ? toIsoDate(opts.startDate) : null;
  const endDate = opts.endDate ? toIsoDate(opts.endDate) : null;
  const triggers = opts.triggers || 'ALL';
  const grades = opts.grades || 'ALL';
  const assetClasses = opts.assetClasses || null;

  if (startDate && endDate && startDate > endDate) {
    throw invalid('A Data Inicial não pode ser maior que a Data Final.', 400);
  }

  let candlesMap = opts.candlesMap || null;
  let metadataMap = opts.metadataMap || {};
  let universeSymbols = Array.isArray(opts.symbols) && opts.symbols.length > 0 ? opts.symbols : null;

  if (!candlesMap) {
    const normalizedClasses = Array.isArray(assetClasses)
      ? assetClasses.map(c => String(c || '').toUpperCase().trim()).filter(Boolean)
      : (typeof assetClasses === 'string' && assetClasses.trim() ? assetClasses.split(',').map(c => c.trim().toUpperCase()) : []);
    const hasMultiOrCustomClasses = normalizedClasses.length > 0 && !normalizedClasses.includes('ALL');
    const isAllClasses = normalizedClasses.includes('ALL') || universe === 'ALL' || universe === 'MULTI';
    const needsUs = universe === 'NASDAQ' || universe === 'STOCK_US' || isAllClasses ||
      normalizedClasses.includes('STOCK_US') || normalizedClasses.includes('ETF_INTL') ||
      (Array.isArray(universeSymbols) && universeSymbols.some(s => /^[A-Z]{1,5}$/.test(String(s || '').toUpperCase().trim()) && !['IBOV', 'IFIX', 'SMLL', 'BDRX'].includes(String(s || '').toUpperCase().trim())));
    const needsB3 = universe !== 'NASDAQ' || isAllClasses || hasMultiOrCustomClasses ||
      (Array.isArray(universeSymbols) && universeSymbols.some(s => /\d/.test(String(s || '')) || ['IBOV', 'IFIX', 'SMLL', 'BDRX'].includes(String(s || '').toUpperCase().trim())));

    const combinedMap = new Map();
    const b3StocksByClass = { stock_ibov: [], stock_all: [], fii: [], bdr: [] };
    let nasdaqSymbols = [];

    if (needsB3 && tickerChart && typeof tickerChart.loadB3History === 'function') {
      const b3Map = tickerChart.loadB3History();
      if (b3Map instanceof Map) {
        for (const [k, v] of b3Map.entries()) combinedMap.set(k, v);
      }
      const marketCacheFile = path.join(__dirname, '..', 'data', 'market-cache.json');
      if (fs.existsSync(marketCacheFile)) {
        try {
          const raw = JSON.parse(fs.readFileSync(marketCacheFile, 'utf8'));
          if (Array.isArray(raw.relativeStrength)) {
            raw.relativeStrength.forEach(item => {
              if (item.symbol) {
                metadataMap[item.symbol] = {
                  name: item.name || item.symbol,
                  sector: item.sector || 'Geral',
                  assetClass: 'STOCK_BR'
                };
                b3StocksByClass.stock_all.push(item.symbol);
                if (item.assetClass === 'stock_ibov') {
                  b3StocksByClass.stock_ibov.push(item.symbol);
                }
              }
            });
          }
          const fiiItems = raw.relativeStrengthByClass?.fii?.items || [];
          fiiItems.forEach(item => {
            if (item.symbol) {
              metadataMap[item.symbol] = {
                name: item.name || item.symbol,
                sector: item.sector || 'Fundos Imobiliários',
                assetClass: 'FII'
              };
              b3StocksByClass.fii.push(item.symbol);
            }
          });
          const bdrItems = raw.relativeStrengthByClass?.bdr?.items || [];
          bdrItems.forEach(item => {
            if (item.symbol) {
              metadataMap[item.symbol] = {
                name: item.name || item.symbol,
                sector: item.sector || 'BDRs',
                assetClass: 'BDR'
              };
              b3StocksByClass.bdr.push(item.symbol);
            }
          });
        } catch (err) {}
      }
    }

    if (needsUs && tickerChart && typeof tickerChart.loadNasdaqHistory === 'function') {
      const usMap = tickerChart.loadNasdaqHistory();
      if (usMap instanceof Map) {
        for (const [k, v] of usMap.entries()) {
          if (!combinedMap.has(k)) combinedMap.set(k, v);
        }
      }
      const nasdaqCacheFile = path.join(__dirname, '..', 'data', 'nasdaq-market-cache.json');
      if (fs.existsSync(nasdaqCacheFile)) {
        try {
          const raw = JSON.parse(fs.readFileSync(nasdaqCacheFile, 'utf8'));
          if (Array.isArray(raw.ranking)) {
            raw.ranking.forEach(item => {
              if (item.symbol) {
                const isUsEtf = ['QQQ', 'SPY', 'IWM', 'DIA', 'VTI', 'VOO', 'EWZ'].includes(String(item.symbol).toUpperCase());
                metadataMap[item.symbol] = {
                  name: item.name || item.companyName || item.symbol,
                  sector: item.sector || 'Tecnologia / EUA',
                  assetClass: isUsEtf ? 'ETF_INTL' : 'STOCK_US',
                  market: 'US'
                };
              }
            });
            nasdaqSymbols = raw.ranking.map(r => r.symbol);
          }
        } catch (err) {}
      }
    }

    candlesMap = combinedMap;

    // Enriquece metadataMap com catálogo multiclasse de referência
    if (typeof model.getAvailableSimulatorAssetsCatalog === 'function') {
      const refCatalog = model.getAvailableSimulatorAssetsCatalog();
      for (const item of refCatalog.assets) {
        if (!metadataMap[item.symbol]) {
          metadataMap[item.symbol] = {
            name: item.name,
            sector: item.sector,
            assetClass: item.assetClass,
            market: item.market
          };
        }
      }
    }

    if (!universeSymbols || universeSymbols.length === 0) {
      if (hasMultiOrCustomClasses || isAllClasses) {
        const classesToLoad = isAllClasses
          ? (model.SIMULATOR_ASSET_CLASS_ORDER || ['STOCK_BR', 'FII', 'BDR', 'ETF_BR', 'ETF_INTL', 'STOCK_US', 'OTHER'])
          : normalizedClasses;
        const refCatalog = typeof model.getAvailableSimulatorAssetsCatalog === 'function'
          ? model.getAvailableSimulatorAssetsCatalog()
          : { byClass: {} };
        const resolvedSet = new Set();

        for (const cls of classesToLoad) {
          if (cls === 'STOCK_BR') {
            const pool = universe === 'IBOV' && b3StocksByClass.stock_ibov.length > 0
              ? b3StocksByClass.stock_ibov
              : (b3StocksByClass.stock_all.length > 0 ? b3StocksByClass.stock_all : (refCatalog.byClass?.STOCK_BR?.assets || []).map(a => a.symbol));
            pool.forEach(s => resolvedSet.add(s));
          } else if (cls === 'FII') {
            const pool = b3StocksByClass.fii.length > 0
              ? b3StocksByClass.fii
              : (refCatalog.byClass?.FII?.assets || []).map(a => a.symbol);
            pool.forEach(s => resolvedSet.add(s));
          } else if (cls === 'BDR') {
            const pool = b3StocksByClass.bdr.length > 0
              ? b3StocksByClass.bdr
              : (refCatalog.byClass?.BDR?.assets || []).map(a => a.symbol);
            pool.forEach(s => resolvedSet.add(s));
          } else if (cls === 'STOCK_US') {
            const pool = nasdaqSymbols.length > 0
              ? nasdaqSymbols.filter(s => s !== 'QQQ')
              : (refCatalog.byClass?.STOCK_US?.assets || []).map(a => a.symbol);
            pool.forEach(s => resolvedSet.add(s));
          } else {
            const classAssets = (refCatalog.byClass?.[cls]?.assets || []).map(a => a.symbol);
            classAssets.forEach(s => resolvedSet.add(s));
          }
        }
        universeSymbols = Array.from(resolvedSet);
      } else if (universe === 'NASDAQ') {
        universeSymbols = nasdaqSymbols;
      } else if (universe === 'IBOV') {
        universeSymbols = b3StocksByClass.stock_ibov;
      } else if (universe === 'LIQUID_B3' || universe === 'LIQUID') {
        universeSymbols = b3StocksByClass.stock_all;
      }
    }
  }

  if (!candlesMap || (candlesMap instanceof Map ? candlesMap.size === 0 : Object.keys(candlesMap).length === 0)) {
    const res = await reset(userId, { scenario }, dbClient);
    return {
      ...res,
      meta: {
        totalSignals: res.simulations.length,
        executedCount: res.stats ? res.stats.executedEntriesCount : res.simulations.length,
        targetVolume,
        targetReached: true,
        period: {
          period: period || '120',
          minDate: startDate || null,
          maxDate: endDate || null
        },
        scenario,
        universe,
        triggers,
        grades
      }
    };
  }

  const benchmarkCycleByDate = getPrecomputedBenchmarkCycleMap();
  const benchmarkCandlesMap = new Map();
  if (tickerChart && typeof tickerChart.loadB3History === 'function') {
    const b3 = tickerChart.loadB3History();
    if (b3 && b3.get('IBOV')) benchmarkCandlesMap.set('IBOV', b3.get('IBOV'));
    if (b3 && b3.get('BOVA11')) benchmarkCandlesMap.set('BOVA11', b3.get('BOVA11'));
  }
  if (tickerChart && typeof tickerChart.loadNasdaqHistory === 'function') {
    const nasdaq = tickerChart.loadNasdaqHistory();
    if (nasdaq && nasdaq.get('SPY')) benchmarkCandlesMap.set('SPY', nasdaq.get('SPY'));
  }

  const simMode = opts.simulationMode || (opts.environment === 'RESEARCH' ? 'RESEARCH' : 'OFFICIAL');
  const isResearchMode = simMode === 'RESEARCH';

  let massGrades = grades;
  if (!isResearchMode) {
    if (massGrades === 'ALL' || !massGrades || massGrades === 'D') {
      massGrades = ['A', 'B', 'C'];
    } else if (Array.isArray(massGrades)) {
      massGrades = massGrades.filter(g => g !== 'D');
      if (massGrades.length === 0) massGrades = ['A', 'B', 'C'];
    }
  }

  let massTriggers = triggers;
  if (Array.isArray(massTriggers) && massTriggers.length === 0) {
    massTriggers = 'ALL';
  }

  const generated = model.generateHistoricalSimulations({
    candlesMap,
    metadataMap,
    symbols: universeSymbols,
    assetClasses,
    targetVolume,
    period,
    startDate,
    endDate,
    triggers: massTriggers,
    grades: massGrades,
    scenario,
    universe,
    simulationMode: simMode,
    benchmarkCycleByDate,
    benchmarkCandlesMap
  });

  const sims = generated.simulations || [];

  await dbClient.query(`DELETE FROM app.trade_simulations WHERE user_id = $1`, [userId]);

  const batchSize = 50;
  for (let i = 0; i < sims.length; i += batchSize) {
    const batch = sims.slice(i, i + batchSize);
    const valueClauses = [];
    const values = [];
    let pIdx = 1;

    for (const s of batch) {
      const id = crypto.randomUUID();
      s.id = id;
      const cycleInfo = model.resolveSimulationMarketCycle ? model.resolveSimulationMarketCycle(s) : { classification: 'Positivo' };
      const mCycle = s.marketCycle || cycleInfo.classification || 'Positivo';
      const mPerm = s.marketPermission ? JSON.stringify(s.marketPermission) : (cycleInfo.isVerified ? JSON.stringify({
        isPermitted: cycleInfo.isPermitted,
        benchmarkSymbol: cycleInfo.benchmarkSymbol,
        evalDate: cycleInfo.evalDate,
        price: cycleInfo.price,
        sma7: cycleInfo.sma7 || cycleInfo.ema10,
        sma200: cycleInfo.sma200 || cycleInfo.ema72,
        ema10: cycleInfo.ema10,
        ema72: cycleInfo.ema72
      }) : null);
      const rsVal = s.rsScore != null && Number.isFinite(Number(s.rsScore))
        ? Math.round(Number(s.rsScore))
        : (model.OFFICIAL_SEED_RS_BY_SYMBOL[String(s.symbol).toUpperCase()] || null);
      const simMode = s.simulationMode || 'OFFICIAL';
      const ruleVer = s.ruleVersion || 'v5.0-oficial (2026-10)';

      valueClauses.push(
        `($${pIdx}, $${pIdx + 1}, $${pIdx + 2}, $${pIdx + 3}, $${pIdx + 4}, $${pIdx + 5}, $${pIdx + 6},
          $${pIdx + 7}, $${pIdx + 8}, $${pIdx + 9}, $${pIdx + 10},
          $${pIdx + 11}, $${pIdx + 12}, $${pIdx + 13}, $${pIdx + 14},
          $${pIdx + 15}, $${pIdx + 16}, $${pIdx + 17}, $${pIdx + 18}, $${pIdx + 19}, $${pIdx + 20},
          $${pIdx + 21}, $${pIdx + 22}, $${pIdx + 23}, $${pIdx + 24},
          $${pIdx + 25}, $${pIdx + 26},
          $${pIdx + 27}, $${pIdx + 28}, $${pIdx + 29})`
      );
      values.push(
        id, userId, s.symbol, s.companyName || '', s.triggerName, s.grade || '', s.sector || '',
        s.signalDate, s.entryPrice, s.stopLoss, s.status,
        s.executedEntryPrice, s.entryDate, s.currentStop, s.currentPrice,
        s.exitPrice, s.exitDate, s.exitReason, s.resultR, s.mfeR, s.maeR,
        JSON.stringify(s.timeline || []), s.notes || '',
        scenario, s.scaleIn ? JSON.stringify(s.scaleIn) : null,
        mCycle, mPerm,
        rsVal, simMode, ruleVer
      );
      pIdx += 30;
    }

    if (valueClauses.length > 0) {
      await dbClient.query(
        `INSERT INTO app.trade_simulations (
          id, user_id, symbol, company_name, trigger_name, grade, sector,
          signal_date, entry_price, stop_loss, status,
          executed_entry_price, entry_date, current_stop, current_price,
          exit_price, exit_date, exit_reason, result_r, mfe_r, mae_r,
          timeline, notes, management_scenario, scale_in,
          market_cycle, market_permission,
          rs_score, simulation_mode, rule_version
        ) VALUES ${valueClauses.join(', ')}`,
        values
      );
    }
  }

  const comparison = model.compareManagementScenarios(sims);
  const hypothesisComparison = (typeof model.compareInsideBarTriggers === 'function')
    ? model.compareInsideBarTriggers(sims)
    : null;

  return {
    simulations: sims,
    stats: generated.stats,
    comparison,
    hypothesisComparison,
    auditReport: generated.auditReport,
    meta: generated.meta
  };
}

/**
 * Retorna a comparação consolidada entre os 3 cenários de gestão de risco
 */
async function compare(userId, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);
  const data = await list(userId, client);
  return {
    comparison: model.compareManagementScenarios(data.simulations)
  };
}

/**
 * Reavalia simulações ativas contra o histórico diário de candles.
 */
async function evaluate(userId, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);

  const activeResult = await client.query(
    `SELECT * FROM app.trade_simulations
     WHERE user_id = $1 AND status IN ('WAITING_ENTRY', 'IN_OPERATION')`,
    [userId]
  );

  let updatedCount = 0;
  if (!activeResult.rows.length || !tickerChart) {
    return { updatedCount: 0 };
  }

  for (const row of activeResult.rows) {
    const sim = mapSimulation(row);
    try {
      const tickerData = await tickerChart.getTickerData(sim.symbol);
      const candles = tickerData && Array.isArray(tickerData.ohlc) ? tickerData.ohlc : [];
      if (!candles.length) continue;

      const evaluated = model.evaluateSimulationOnCandles(sim, candles);
      if (evaluated.status !== sim.status || evaluated.resultR !== sim.resultR || evaluated.currentPrice !== sim.currentPrice) {
        await client.query(
          `UPDATE app.trade_simulations
           SET status = $3,
               executed_entry_price = $4,
               entry_date = $5,
               current_stop = $6,
               current_price = $7,
               exit_price = $8,
               exit_date = $9,
               exit_reason = $10,
               result_r = $11,
               mfe_r = $12,
               mae_r = $13,
               timeline = $14
           WHERE id = $1 AND user_id = $2`,
          [
            sim.id, userId, evaluated.status,
            evaluated.executedEntryPrice, evaluated.entryDate,
            evaluated.currentStop, evaluated.currentPrice,
            evaluated.exitPrice, evaluated.exitDate,
            evaluated.exitReason, evaluated.resultR,
            evaluated.mfeR, evaluated.maeR,
            JSON.stringify(evaluated.timeline || [])
          ]
        );
        updatedCount++;
      }
    } catch {
      // Ignora erro individual para não abortar o lote
    }
  }

  return { updatedCount };
}

/**
 * Remove todas as simulações do usuário para limpar a massa de teste.
 */
async function clearAll(userId, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);
  await dbClientQuery(client, `DELETE FROM app.trade_simulations WHERE user_id = $1`, [userId]);
  return {
    deleted: true,
    simulations: [],
    stats: model.calculateSimulatorStats([])
  };
}

async function dbClientQuery(client, sql, params) {
  return client.query(sql, params);
}

/**
 * Retorna a comparação estatística da hipótese do Double Inside Bar vs Inside Bar simples
 */
async function compareHypothesis(userId, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);
  const data = await list(userId, client);
  return {
    hypothesisComparison: model.compareInsideBarTriggers(data.simulations)
  };
}

/**
 * Snapshot fiel do trade: reconstrói o gráfico a partir do histórico diário REAL do ativo (mesma fonte
 * usada pela geração em massa: COTAHIST/B3 ajustado ou Nasdaq). Nunca sintetiza candles; sem dados,
 * devolve snapshot indisponível com motivo explícito. Aceita o registro da simulação enviado pelo cliente
 * (inclui sementes e simulações locais) e confere todos os níveis contra o histórico.
 */
async function buildSnapshot(userId, payload = {}, options = {}) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);
  const raw = payload && payload.simulation;
  if (!raw || typeof raw !== 'object' || !raw.symbol) throw invalid('Simulação inválida para snapshot.');

  const symbol = String(raw.symbol).toUpperCase().trim();
  const simulation = {
    id: raw.id ? String(raw.id) : null,
    symbol,
    triggerName: raw.triggerName,
    signalDate: raw.signalDate ? String(raw.signalDate).slice(0, 10) : null,
    entryPrice: Number(raw.entryPrice),
    stopLoss: Number(raw.stopLoss),
    status: raw.status,
    executedEntryPrice: raw.executedEntryPrice != null ? Number(raw.executedEntryPrice) : null,
    entryDate: raw.entryDate ? String(raw.entryDate).slice(0, 10) : null,
    exitPrice: raw.exitPrice != null ? Number(raw.exitPrice) : null,
    exitDate: raw.exitDate ? String(raw.exitDate).slice(0, 10) : null,
    exitReason: raw.exitReason || null,
    currentStop: raw.currentStop != null ? Number(raw.currentStop) : null,
    scaleIn: raw.scaleIn && typeof raw.scaleIn === 'object' ? raw.scaleIn : null,
    partialExit: raw.partialExit && typeof raw.partialExit === 'object' ? raw.partialExit : null
  };

  let history = null;
  let source = null;
  if (options.histories instanceof Map) {
    history = options.histories.get(symbol) || null;
    source = options.source || 'Histórico diário injetado';
  } else if (tickerChart) {
    try {
      const b3 = typeof tickerChart.loadB3History === 'function' ? tickerChart.loadB3History() : null;
      if (b3 && b3.get(symbol)) {
        history = b3.get(symbol);
        source = 'B3 (COTAHIST, ajustado a eventos corporativos)';
      } else {
        const nasdaq = typeof tickerChart.loadNasdaqHistory === 'function' ? tickerChart.loadNasdaqHistory() : null;
        if (nasdaq && nasdaq.get(symbol)) {
          history = nasdaq.get(symbol);
          source = 'Nasdaq (Twelve Data)';
        }
      }
    } catch {
      history = null;
    }
  }

  const assetSnapshot = model.buildSimulationSnapshot(simulation, history || [], { source });

  // Resolve o benchmark automático por tipo de ativo
  const assetClassification = model.classifySimulatorAsset ? model.classifySimulatorAsset(symbol, raw) : null;
  let benchmarkSymbol = 'IBOV';
  let benchmarkName = 'Índice Bovespa (IBOV)';
  let benchmarkClass = 'Ações B3';

  if (assetClassification) {
    if (assetClassification.assetClass === 'FII' || (symbol.endsWith('11') && !symbol.startsWith('BOVA') && !symbol.startsWith('SMAL') && !symbol.startsWith('XFIX') && !symbol.startsWith('IVVB'))) {
      benchmarkSymbol = 'IFIX';
      benchmarkName = 'Índice de Fundos Imobiliários (IFIX)';
      benchmarkClass = 'FIIs';
    } else if (assetClassification.assetClass === 'BDR' || /(31|32|33|34|35|39)$/.test(symbol)) {
      benchmarkSymbol = 'BDRX';
      benchmarkName = 'Índice de BDRs Não Patrocinados (BDRX)';
      benchmarkClass = 'BDRs';
    } else if (assetClassification.assetClass === 'STOCK_US' || assetClassification.market === 'US') {
      benchmarkSymbol = 'QQQ';
      benchmarkName = 'Nasdaq-100 (QQQ)';
      benchmarkClass = 'EUA (Nasdaq)';
    } else {
      benchmarkSymbol = 'IBOV';
      benchmarkName = 'Índice Bovespa (IBOV)';
      benchmarkClass = 'Ações B3';
    }
  } else {
    if (symbol.endsWith('11') && !symbol.startsWith('BOVA') && !symbol.startsWith('SMAL') && !symbol.startsWith('XFIX') && !symbol.startsWith('IVVB')) {
      benchmarkSymbol = 'IFIX';
      benchmarkName = 'Índice de Fundos Imobiliários (IFIX)';
      benchmarkClass = 'FIIs';
    } else if (/(31|32|33|34|35|39)$/.test(symbol)) {
      benchmarkSymbol = 'BDRX';
      benchmarkName = 'Índice de BDRs Não Patrocinados (BDRX)';
      benchmarkClass = 'BDRs';
    } else if (/^[A-Z]{1,5}$/.test(symbol) && !['PETR4', 'VALE3', 'ITUB4', 'MULT3', 'BBAS3'].includes(symbol)) {
      benchmarkSymbol = 'QQQ';
      benchmarkName = 'Nasdaq-100 (QQQ)';
      benchmarkClass = 'EUA (Nasdaq)';
    } else {
      benchmarkSymbol = 'IBOV';
      benchmarkName = 'Índice Bovespa (IBOV)';
      benchmarkClass = 'Ações B3';
    }
  }

  const indexCandles = loadBenchmarkCandles(benchmarkSymbol);
  const indexSnapshot = model.buildBenchmarkIndexSnapshot
    ? model.buildBenchmarkIndexSnapshot(simulation, indexCandles, {
        benchmarkSymbol,
        benchmarkName,
        benchmarkClass,
        assetCandles: (assetSnapshot && assetSnapshot.available) ? assetSnapshot.candles : []
      })
    : null;

  return {
    snapshot: assetSnapshot,
    indexSnapshot,
    benchmark: {
      symbol: benchmarkSymbol,
      name: benchmarkName,
      assetClass: benchmarkClass
    }
  };
}

/**
 * Purga simulações salvas no banco cujas entradas foram geradas em regimes de mercado defensivos.
 */
async function purgeDefensiveSimulations(userId = null, client = database) {
  const query = userId
    ? 'SELECT id, symbol, sector, signal_date FROM app.trade_simulations WHERE user_id = $1'
    : 'SELECT id, symbol, sector, signal_date FROM app.trade_simulations';
  const params = userId ? [userId] : [];
  const res = await client.query(query, params);
  const rows = res.rows || [];
  const cycleMap = getPrecomputedBenchmarkCycleMap();

  const idsToDelete = [];
  for (const row of rows) {
    const sym = String(row.symbol || '').toUpperCase().trim();
    const sDate = toIsoDate(row.signal_date);
    const sector = row.sector || '';
    if (MarketCycleModel) {
      const benchInfo = MarketCycleModel.getBenchmarkForAsset(sym, sector);
      const perm = cycleMap.get(`${benchInfo.symbol}:${sDate}`);
      if (perm) {
        if (!perm.isPermitted) {
          idsToDelete.push(row.id);
        }
      } else if (sDate && sDate < '2026-07-01') {
        idsToDelete.push(row.id);
      }
    }
  }

  if (idsToDelete.length > 0) {
    const batchSize = 100;
    for (let i = 0; i < idsToDelete.length; i += batchSize) {
      const batch = idsToDelete.slice(i, i + batchSize);
      const placeholders = batch.map((_, idx) => '$' + (idx + 1)).join(', ');
      await client.query(`DELETE FROM app.trade_simulations WHERE id IN (${placeholders})`, batch);
    }
  }

  return { purgedCount: idsToDelete.length };
}

module.exports = {
  list,
  create,
  update,
  remove,
  reset,
  generateMass,
  clearAll,
  evaluate,
  buildSnapshot,
  compare,
  compareHypothesis,
  mapSimulation,
  getPrecomputedBenchmarkCycleMap,
  purgeDefensiveSimulations
};
