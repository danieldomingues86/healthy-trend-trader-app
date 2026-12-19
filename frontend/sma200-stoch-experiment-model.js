(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    let TechConfig = null;
    let LiquidityGate = null;
    try { TechConfig = require('./technical-analysis-config.js'); } catch (_) {}
    try { LiquidityGate = require('./liquidity-gate-model.js'); } catch (_) {}
    module.exports = factory(TechConfig, LiquidityGate);
  } else {
    root.Sma200StochExperimentModel = factory(
      root.TechnicalAnalysisConfig || null,
      root.LiquidityGateModel || null
    );
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (TechnicalAnalysisConfig, LiquidityGateModel) {
  'use strict';

  const EXPERIMENT_ID = 'SMA200_SMA20_STOCH_V1';
  const EXPERIMENT_NAME = 'SMA 200 + SMA 20 + Keltner + Estocástico';
  const EXPERIMENT_VERSION = '1.1.0-keltner';

  const DEFAULT_KELTNER = TechnicalAnalysisConfig && TechnicalAnalysisConfig.KELTNER_CONFIG
    ? TechnicalAnalysisConfig.KELTNER_CONFIG
    : { period: 20, atrPeriod: 20, multiplier: 2.0 };

  const DEFAULT_PARAMETERS = Object.freeze({
    timeframe: 'DAILY',
    direction: 'LONG',
    smaLongPeriod: (TechnicalAnalysisConfig && TechnicalAnalysisConfig.STRUCTURE_SMA_PERIOD) || 200,
    smaLongSlopeLookback: 5,
    smaMidPeriod: (TechnicalAnalysisConfig && TechnicalAnalysisConfig.TRACKING_SMA_PERIOD) || 20,
    keltnerAtrPeriod: DEFAULT_KELTNER.atrPeriod,
    keltnerMultiplier: DEFAULT_KELTNER.multiplier,
    stochPeriod: 8,
    stochSmoothK: 3,
    stochDPeriod: 3,
    stochPullbackMaxK: 65,
    minDailyTrades: 500,
    initialCapital: 500000,
    riskPerTradePct: 1.0,
    maxPositionPct: 20.0,
    targetRMultiple: 2.0
  });

  function toFiniteNumber(value, fallback = null) {
    if (value === null || value === undefined || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function round(value, digits = 4) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    const factor = Math.pow(10, digits);
    return Math.round(n * factor) / factor;
  }

  function normalizeDateKey(rawDate) {
    if (!rawDate) return '';
    return String(rawDate).trim().slice(0, 10);
  }

  function getCandleDateKey(candle) {
    if (!candle) return '';
    return normalizeDateKey(candle.date || candle.time);
  }

  function validateConfig(rawConfig = {}) {
    const tf = String(rawConfig.timeframe || DEFAULT_PARAMETERS.timeframe).trim().toUpperCase();
    if (tf !== 'DAILY' && tf !== 'D1' && tf !== 'DIARIO' && tf !== 'DIÁRIO') {
      throw new Error('Esta estratégia opera exclusivamente no timeframe Diário (DAILY).');
    }
    const dir = String(rawConfig.direction || DEFAULT_PARAMETERS.direction).trim().toUpperCase();
    if (dir !== 'LONG' && dir !== 'BUY' && dir !== 'COMPRA') {
      throw new Error('Esta estratégia avalia exclusivamente operações compradas (LONG).');
    }

    return {
      ...DEFAULT_PARAMETERS,
      ...rawConfig,
      timeframe: 'DAILY',
      direction: 'LONG',
      smaLongPeriod: Math.max(20, Math.round(toFiniteNumber(rawConfig.smaLongPeriod, DEFAULT_PARAMETERS.smaLongPeriod))),
      smaLongSlopeLookback: Math.max(1, Math.round(toFiniteNumber(rawConfig.smaLongSlopeLookback, DEFAULT_PARAMETERS.smaLongSlopeLookback))),
      smaMidPeriod: Math.max(5, Math.round(toFiniteNumber(rawConfig.smaMidPeriod, DEFAULT_PARAMETERS.smaMidPeriod))),
      keltnerAtrPeriod: Math.max(5, Math.round(toFiniteNumber(rawConfig.keltnerAtrPeriod, DEFAULT_PARAMETERS.keltnerAtrPeriod))),
      keltnerMultiplier: Math.max(0.5, toFiniteNumber(rawConfig.keltnerMultiplier, DEFAULT_PARAMETERS.keltnerMultiplier)),
      stochPeriod: Math.max(3, Math.round(toFiniteNumber(rawConfig.stochPeriod, DEFAULT_PARAMETERS.stochPeriod))),
      stochSmoothK: Math.max(1, Math.round(toFiniteNumber(rawConfig.stochSmoothK, DEFAULT_PARAMETERS.stochSmoothK))),
      stochDPeriod: Math.max(1, Math.round(toFiniteNumber(rawConfig.stochDPeriod, DEFAULT_PARAMETERS.stochDPeriod))),
      stochPullbackMaxK: Math.min(90, Math.max(20, toFiniteNumber(rawConfig.stochPullbackMaxK, DEFAULT_PARAMETERS.stochPullbackMaxK))),
      minDailyTrades: Math.max(500, Math.round(toFiniteNumber(rawConfig.minDailyTrades, DEFAULT_PARAMETERS.minDailyTrades))),
      initialCapital: Math.max(1000, toFiniteNumber(rawConfig.initialCapital, DEFAULT_PARAMETERS.initialCapital)),
      riskPerTradePct: Math.min(5, Math.max(0.1, toFiniteNumber(rawConfig.riskPerTradePct, DEFAULT_PARAMETERS.riskPerTradePct))),
      maxPositionPct: Math.min(100, Math.max(2, toFiniteNumber(rawConfig.maxPositionPct, DEFAULT_PARAMETERS.maxPositionPct))),
      targetRMultiple: Math.max(0.5, toFiniteNumber(rawConfig.targetRMultiple, DEFAULT_PARAMETERS.targetRMultiple))
    };
  }

  function calculateSmaSeries(values, period) {
    if (TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.calculateSMA === 'function') {
      return TechnicalAnalysisConfig.calculateSMA(values, period);
    }
    const len = Array.isArray(values) ? values.length : 0;
    const out = new Array(len).fill(null);
    if (period <= 0 || len < period) return out;
    let sum = 0;
    for (let i = 0; i < len; i++) {
      const v = Number(values[i]);
      if (!Number.isFinite(v)) {
        out[i] = null;
        continue;
      }
      sum += v;
      if (i >= period) {
        const old = Number(values[i - period]);
        if (Number.isFinite(old)) sum -= old;
      }
      if (i >= period - 1) {
        out[i] = sum / period;
      }
    }
    return out;
  }

  function calculateSlowStochasticSeries(candles, period = 8, smoothK = 3, smoothD = 3) {
    if (TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.calculateSlowStochastic === 'function') {
      return TechnicalAnalysisConfig.calculateSlowStochastic(candles, period, smoothK, smoothD);
    }
    const len = Array.isArray(candles) ? candles.length : 0;
    const rawK = new Array(len).fill(null);
    for (let i = period - 1; i < len; i++) {
      let hh = -Infinity;
      let ll = Infinity;
      for (let j = i - period + 1; j <= i; j++) {
        const h = Number(candles[j].high);
        const l = Number(candles[j].low);
        if (Number.isFinite(h) && h > hh) hh = h;
        if (Number.isFinite(l) && l < ll) ll = l;
      }
      const close = Number(candles[i].close);
      if (Number.isFinite(hh) && Number.isFinite(ll) && Number.isFinite(close)) {
        const range = hh - ll;
        rawK[i] = range > 0 ? ((close - ll) / range) * 100 : 50;
      }
    }
    const kArray = calculateSmaSeries(rawK, smoothK);
    const dArray = calculateSmaSeries(kArray, smoothD);
    return { kArray, dArray };
  }

  function calculateAtrSeries(candles, period = 20) {
    if (TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.calculateATR === 'function') {
      return TechnicalAnalysisConfig.calculateATR(candles, period);
    }
    const len = Array.isArray(candles) ? candles.length : 0;
    const tr = new Array(len).fill(null);
    for (let i = 0; i < len; i++) {
      const h = Number(candles[i].high);
      const l = Number(candles[i].low);
      if (!Number.isFinite(h) || !Number.isFinite(l)) continue;
      if (i === 0) {
        tr[i] = h - l;
      } else {
        const prevClose = Number(candles[i - 1].close);
        tr[i] = Number.isFinite(prevClose)
          ? Math.max(h - l, Math.abs(h - prevClose), Math.abs(l - prevClose))
          : (h - l);
      }
    }
    return calculateSmaSeries(tr, period);
  }

  /**
   * Canal de Keltner em torno da SMA 20 usando ATR(20).
   */
  function calculateKeltnerSeries(sma20Series, atrSeries, multiplier = 2.0) {
    const len = Array.isArray(sma20Series) ? sma20Series.length : 0;
    const upper = new Array(len).fill(null);
    const lower = new Array(len).fill(null);
    for (let i = 0; i < len; i++) {
      const mid = sma20Series[i];
      const atr = atrSeries[i];
      if (Number.isFinite(mid) && Number.isFinite(atr)) {
        upper[i] = mid + multiplier * atr;
        lower[i] = mid - multiplier * atr;
      }
    }
    return { upper, middle: sma20Series, lower };
  }

  /**
   * Regra fundamental: SMA 200 estritamente ascendente (apenas dados <= i).
   * Lateral ou descendente NÃO habilita compras.
   */
  function isSmaAscendingAt(smaSeries, index, lookback = 5) {
    if (!Array.isArray(smaSeries) || index < lookback) return false;
    const curr = smaSeries[index];
    const prev = smaSeries[index - lookback];
    const prevOne = smaSeries[index - 1];
    if (!Number.isFinite(curr) || !Number.isFinite(prev) || !Number.isFinite(prevOne)) return false;
    return curr > prev && curr > prevOne;
  }

  function checkHistoricalLiquidityAt(candles, index, minDailyTrades = 500) {
    const candle = candles[index];
    if (!candle) return { eligible: false, tradesCount: 0, reason: 'NO_CANDLE' };

    const rawTrades = toFiniteNumber(
      candle.tradesCount ?? candle.trades ?? candle.negocios ?? candle.numTrades ?? candle.totalTrades,
      null
    );

    if (rawTrades === null) {
      return { eligible: false, tradesCount: 0, reason: 'MISSING_TRADES_COUNT' };
    }

    if (LiquidityGateModel && typeof LiquidityGateModel.evaluateDailyLiquidity === 'function') {
      const evalRes = LiquidityGateModel.evaluateDailyLiquidity({ tradesCount: rawTrades, minDailyTrades });
      return {
        eligible: Boolean(evalRes && evalRes.eligible && rawTrades >= minDailyTrades),
        tradesCount: rawTrades,
        reason: rawTrades >= minDailyTrades ? 'OK' : 'BELOW_MIN_TRADES'
      };
    }

    return {
      eligible: rawTrades >= minDailyTrades,
      tradesCount: rawTrades,
      reason: rawTrades >= minDailyTrades ? 'OK' : 'BELOW_MIN_TRADES'
    };
  }

  function classifyRegimeAt(candles, index, sma200Series, sma20Series, atrSeries) {
    const c = candles[index];
    const close = Number(c && c.close);
    const s200 = sma200Series[index];
    const s20 = sma20Series[index];
    const atr = atrSeries[index];
    const atrPct = (Number.isFinite(atr) && Number.isFinite(close) && close > 0) ? (atr / close) * 100 : 1.5;
    const isVolatile = atrPct >= 2.2;

    if (!Number.isFinite(close) || !Number.isFinite(s200)) {
      return isVolatile ? 'Sideways - Volatile' : 'Sideways - Quiet';
    }
    const ascending200 = isSmaAscendingAt(sma200Series, index, 5);
    if (close > s200 && ascending200 && (!Number.isFinite(s20) || s20 >= s200 * 0.995)) {
      return isVolatile ? 'Up - Volatile' : 'Up - Quiet';
    }
    if (close < s200 && !ascending200) {
      return isVolatile ? 'Down - Volatile' : 'Down - Quiet';
    }
    return isVolatile ? 'Sideways - Volatile' : 'Sideways - Quiet';
  }

  /**
   * Detecta padrão 1-2-3 de Compra ou Inside Bar no contexto estrutural:
   * 1. SMA 200 ascendente (obrigatória) e preço acima da SMA 200.
   * 2. Contexto SMA 20 + Canal de Keltner: correção/localização saudável (preço próximo ou acima da banda inferior/SMA 20 e sem sobreextensão acima da banda superior).
   * 3. Estocástico Lento (8): momentum em região de retomada (%K <= stochPullbackMaxK ou virando para cima).
   * 4. Gatilhos: Padrão 1-2-3 de Compra ou Inside Bar de Compra.
   */
  function evaluateEntrySignalAt(candles, index, indicators, config) {
    const { sma200, sma20, keltnerUpper, keltnerLower, stochK, stochD } = indicators;
    if (index < config.smaLongPeriod + config.smaLongSlopeLookback || index < 2) {
      return { triggered: false, reason: 'WARMUP' };
    }

    const c0 = candles[index - 2];
    const c1 = candles[index - 1];
    const c2 = candles[index];
    if (!c0 || !c1 || !c2) return { triggered: false, reason: 'MISSING_BAR' };

    const close = Number(c2.close);
    const high = Number(c2.high);
    const low = Number(c2.low);
    const s200 = sma200[index];
    const s20 = sma20[index];
    const kUpper = keltnerUpper[index];
    const kLower = keltnerLower[index];
    const kNow = stochK[index];
    const kPrev = stochK[index - 1];
    const dNow = stochD[index];

    if (
      !Number.isFinite(close) || !Number.isFinite(high) || !Number.isFinite(low) ||
      !Number.isFinite(s200) || !Number.isFinite(s20) ||
      !Number.isFinite(kUpper) || !Number.isFinite(kLower) ||
      !Number.isFinite(kNow) || !Number.isFinite(kPrev) || !Number.isFinite(dNow)
    ) {
      return { triggered: false, reason: 'INDICATOR_NULL' };
    }

    // 1. Regra fundamental: SMA 200 estritamente ascendente + preço acima da SMA 200
    if (!isSmaAscendingAt(sma200, index, config.smaLongSlopeLookback) || close <= s200) {
      return { triggered: false, reason: 'SMA200_NOT_ASCENDING' };
    }

    // 2. Contexto estrutural (SMA 20 + Canal de Keltner): preço em região de correção/retomada e não esticado acima da banda superior
    const nearOrInsideKeltnerStructure = close <= kUpper * 1.01 && close >= kLower * 0.98;
    const hadPullbackNearSma20 =
      low <= s20 * 1.03 ||
      Number(c1.low) <= sma20[index - 1] * 1.03 ||
      close >= s20 * 0.96;
    if (!nearOrInsideKeltnerStructure || !hadPullbackNearSma20) {
      return { triggered: false, reason: 'KELTNER_SMA20_CONTEXT' };
    }

    // 3. Estocástico Lento (8): momentum favorável à retomada
    const stochContextOk = kNow <= config.stochPullbackMaxK || (kNow > kPrev && kNow >= dNow);
    if (!stochContextOk) {
      return { triggered: false, reason: 'STOCH_CONTEXT' };
    }

    // 4A. Gatilho: Padrão 1-2-3 de Compra (fundo no candle 2 e retomada no candle 3)
    const is123Buy =
      Number(c1.low) < Number(c0.low) &&
      Number(c1.low) < low &&
      close > Number(c1.close);

    // 4B. Gatilho: Inside Bar de Compra
    const isInsideBarBuy =
      high <= Number(c1.high) &&
      low >= Number(c1.low) &&
      close >= Number(c2.open);

    if (!is123Buy && !isInsideBarBuy) {
      return { triggered: false, reason: 'NO_TRIGGER' };
    }

    const triggerName = is123Buy ? '1-2-3 de Compra' : 'Inside Bar';
    const triggerCode = is123Buy ? '123_COMPRA' : 'INSIDE_BAR';
    const entryTriggerPrice = high;
    const stopPrice = is123Buy ? Math.min(Number(c1.low), low) : low;

    return {
      triggered: true,
      triggerName,
      triggerCode,
      entryTriggerPrice,
      stopPrice,
      snapshot: {
        sma200: round(s200, 4),
        sma20: round(s20, 4),
        keltnerUpper: round(kUpper, 4),
        keltnerLower: round(kLower, 4),
        stochK: round(kNow, 2),
        stochD: round(dNow, 2)
      }
    };
  }

  function simulateSymbol(symbol, candles, rawConfig = {}, options = {}) {
    const config = validateConfig(rawConfig);
    const ordered = Array.isArray(candles)
      ? candles
        .filter(c => c && (c.date || c.time) && Number.isFinite(Number(c.close)) && Number.isFinite(Number(c.open)))
        .slice()
        .sort((a, b) => getCandleDateKey(a).localeCompare(getCandleDateKey(b)))
      : [];

    if (ordered.length < config.smaLongPeriod + config.smaLongSlopeLookback + 5) {
      return {
        symbol,
        trades: [],
        liquidityStats: { totalSignalsEvaluated: 0, approvedByLiquidity: 0, rejectedByLiquidity: 0 }
      };
    }

    const closes = ordered.map(c => Number(c.close));
    const sma200 = calculateSmaSeries(closes, config.smaLongPeriod);
    let sma20;
    let atr;
    let keltner;
    if (TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.calculateKeltnerBands === 'function') {
      keltner = TechnicalAnalysisConfig.calculateKeltnerBands(ordered, {
        period: config.smaMidPeriod,
        atrPeriod: config.keltnerAtrPeriod,
        multiplier: config.keltnerMultiplier
      });
      sma20 = keltner.middle;
      atr = keltner.atr;
    } else {
      sma20 = calculateSmaSeries(closes, config.smaMidPeriod);
      atr = calculateAtrSeries(ordered, config.keltnerAtrPeriod);
      keltner = calculateKeltnerSeries(sma20, atr, config.keltnerMultiplier);
    }
    const stoch = calculateSlowStochasticSeries(ordered, config.stochPeriod, config.stochSmoothK, config.stochDPeriod);

    const startDateKey = options.startDate ? normalizeDateKey(options.startDate) : null;
    const endDateKey = options.endDate ? normalizeDateKey(options.endDate) : null;

    const trades = [];
    const liquidityStats = {
      totalSignalsEvaluated: 0,
      approvedByLiquidity: 0,
      rejectedByLiquidity: 0
    };

    const indicators = {
      sma200,
      sma20,
      keltnerUpper: keltner.upper,
      keltnerLower: keltner.lower,
      stochK: stoch.kArray || [],
      stochD: stoch.dArray || []
    };

    let equity = config.initialCapital;
    let i = config.smaLongPeriod + config.smaLongSlopeLookback;

    while (i < ordered.length - 1) {
      const signalBar = ordered[i];
      const signalDate = getCandleDateKey(signalBar);

      if (startDateKey && signalDate < startDateKey) {
        i++;
        continue;
      }
      if (endDateKey && signalDate > endDateKey) {
        break;
      }

      const signal = evaluateEntrySignalAt(ordered, i, indicators, config);
      if (!signal.triggered) {
        i++;
        continue;
      }

      liquidityStats.totalSignalsEvaluated++;
      const liq = checkHistoricalLiquidityAt(ordered, i, config.minDailyTrades);
      if (!liq.eligible) {
        liquidityStats.rejectedByLiquidity++;
        i++;
        continue;
      }
      liquidityStats.approvedByLiquidity++;

      // Rompimento no pregão seguinte (T+1)
      const entryIndex = i + 1;
      const entryBar = ordered[entryIndex];
      const entryDate = getCandleDateKey(entryBar);
      if (endDateKey && entryDate > endDateKey) {
        break;
      }

      const barOpen = Number(entryBar.open);
      const barHigh = Number(entryBar.high);
      const barLow = Number(entryBar.low);

      // Só aciona entrada se o pregão T+1 superar a máxima do candle sinal
      if (!Number.isFinite(barHigh) || barHigh <= signal.entryTriggerPrice) {
        i++;
        continue;
      }

      const entryPrice = barOpen > signal.entryTriggerPrice ? barOpen : signal.entryTriggerPrice;
      const stopPrice = Math.max(0.01, signal.stopPrice);
      const riskPerShare = entryPrice - stopPrice;

      if (!Number.isFinite(riskPerShare) || riskPerShare <= 0) {
        i++;
        continue;
      }

      const targetPrice = entryPrice + config.targetRMultiple * riskPerShare;
      const riskBudget = equity * (config.riskPerTradePct / 100);
      const maxCapitalAlloc = equity * (config.maxPositionPct / 100);
      const qtyByRisk = Math.floor(riskBudget / riskPerShare);
      const qtyByCap = Math.floor(maxCapitalAlloc / entryPrice);
      const quantity = Math.max(1, Math.min(qtyByRisk, qtyByCap));

      const marketRegime = options.benchmarkRegimeByDate && options.benchmarkRegimeByDate[signalDate]
        ? options.benchmarkRegimeByDate[signalDate]
        : classifyRegimeAt(ordered, i, sma200, sma20, atr);

      let maxHigh = barHigh;
      let minLow = barLow;
      let exitPrice = null;
      let exitDate = null;
      let exitReason = 'STOP_LOSS';
      let exitIndex = entryIndex;

      for (let j = entryIndex; j < ordered.length; j++) {
        const bar = ordered[j];
        const barDate = getCandleDateKey(bar);
        const o = Number(bar.open);
        const h = Number(bar.high);
        const l = Number(bar.low);
        const c = Number(bar.close);

        if (Number.isFinite(h) && h > maxHigh) maxHigh = h;
        if (Number.isFinite(l) && l < minLow) minLow = l;

        // Precedência conservadora: stop verificado primeiro no candle
        if (j > entryIndex && Number.isFinite(o) && o <= stopPrice) {
          exitPrice = o;
          exitDate = barDate;
          exitReason = 'STOP_LOSS';
          exitIndex = j;
          break;
        }
        if (Number.isFinite(l) && l <= stopPrice && (j > entryIndex || barOpen <= signal.entryTriggerPrice)) {
          exitPrice = stopPrice;
          exitDate = barDate;
          exitReason = 'STOP_LOSS';
          exitIndex = j;
          break;
        }
        if (Number.isFinite(h) && h >= targetPrice) {
          exitPrice = (j > entryIndex && o >= targetPrice) ? o : targetPrice;
          exitDate = barDate;
          exitReason = 'TARGET_R';
          exitIndex = j;
          break;
        }
        if (endDateKey && barDate >= endDateKey) {
          exitPrice = c;
          exitDate = barDate;
          exitReason = 'END_OF_PERIOD';
          exitIndex = j;
          break;
        }
      }

      if (exitPrice === null) {
        const lastBar = ordered[ordered.length - 1];
        exitPrice = Number(lastBar.close);
        exitDate = getCandleDateKey(lastBar);
        exitReason = 'END_OF_DATA';
        exitIndex = ordered.length - 1;
      }

      const netPnl = (exitPrice - entryPrice) * quantity;
      const returnPct = ((exitPrice - entryPrice) / entryPrice) * 100;
      const rMultiple = (exitPrice - entryPrice) / riskPerShare;
      const maePct = ((minLow - entryPrice) / entryPrice) * 100;
      const mfePct = ((maxHigh - entryPrice) / entryPrice) * 100;
      const maeR = (minLow - entryPrice) / riskPerShare;
      const mfeR = (maxHigh - entryPrice) / riskPerShare;

      equity = Math.max(100, equity + netPnl);

      trades.push({
        id: `${EXPERIMENT_ID}:${symbol}:${entryDate}`,
        experimentId: EXPERIMENT_ID,
        strategyMode: EXPERIMENT_ID,
        timeframe: 'DAILY',
        direction: 'LONG',
        triggerName: signal.triggerName,
        triggerCode: signal.triggerCode,
        symbol,
        signalDate,
        entryDate,
        exitDate,
        holdingSessions: Math.max(1, exitIndex - entryIndex + 1),
        entryPrice: round(entryPrice, 4),
        exitPrice: round(exitPrice, 4),
        stopPrice: round(stopPrice, 4),
        targetPrice: round(targetPrice, 4),
        quantity,
        outcome: netPnl > 0 ? 'WIN' : 'LOSS',
        grossPnl: round(netPnl, 2),
        netPnl: round(netPnl, 2),
        returnPct: round(returnPct, 4),
        rMultiple: round(rMultiple, 4),
        maePct: round(maePct, 4),
        mfePct: round(mfePct, 4),
        maeR: round(maeR, 4),
        mfeR: round(mfeR, 4),
        exitReason,
        marketRegime,
        liquidityTradesOnSignal: liq.tradesCount,
        indicatorsAtSignal: signal.snapshot
      });

      i = exitIndex + 1;
    }

    return { symbol, trades, liquidityStats };
  }

  function computeGroupStats(tradesList) {
    const list = Array.isArray(tradesList) ? tradesList : [];
    const totalTrades = list.length;
    if (totalTrades === 0) {
      return {
        totalTrades: 0,
        wins: 0,
        losses: 0,
        winRate: 0,
        expectancyR: 0,
        expectancyAmount: 0,
        profitFactor: 0,
        avgWinPct: 0,
        avgLossPct: 0,
        avgWinAmount: 0,
        avgLossAmount: 0,
        totalRMultiple: 0,
        avgRMultiple: 0,
        netProfit: 0,
        avgMaePct: 0,
        avgMfePct: 0,
        avgMaeR: 0,
        avgMfeR: 0
      };
    }

    const winners = list.filter(t => t.netPnl > 0);
    const losers = list.filter(t => t.netPnl <= 0);
    const grossProfit = winners.reduce((acc, t) => acc + t.netPnl, 0);
    const grossLossAbs = Math.abs(losers.reduce((acc, t) => acc + t.netPnl, 0));
    const totalR = list.reduce((acc, t) => acc + Number(t.rMultiple || 0), 0);
    const netProfit = list.reduce((acc, t) => acc + Number(t.netPnl || 0), 0);

    return {
      totalTrades,
      wins: winners.length,
      losses: losers.length,
      winRate: round((winners.length / totalTrades) * 100, 2),
      expectancyR: round(totalR / totalTrades, 4),
      expectancyAmount: round(netProfit / totalTrades, 2),
      profitFactor: grossLossAbs > 0 ? round(grossProfit / grossLossAbs, 3) : (grossProfit > 0 ? 99.99 : 0),
      avgWinPct: winners.length > 0 ? round(winners.reduce((acc, t) => acc + Number(t.returnPct || 0), 0) / winners.length, 2) : 0,
      avgLossPct: losers.length > 0 ? round(losers.reduce((acc, t) => acc + Number(t.returnPct || 0), 0) / losers.length, 2) : 0,
      avgWinAmount: winners.length > 0 ? round(grossProfit / winners.length, 2) : 0,
      avgLossAmount: losers.length > 0 ? round(-grossLossAbs / losers.length, 2) : 0,
      totalRMultiple: round(totalR, 2),
      avgRMultiple: round(totalR / totalTrades, 3),
      netProfit: round(netProfit, 2),
      avgMaePct: round(list.reduce((acc, t) => acc + Number(t.maePct || 0), 0) / totalTrades, 2),
      avgMfePct: round(list.reduce((acc, t) => acc + Number(t.mfePct || 0), 0) / totalTrades, 2),
      avgMaeR: round(list.reduce((acc, t) => acc + Number(t.maeR || 0), 0) / totalTrades, 2),
      avgMfeR: round(list.reduce((acc, t) => acc + Number(t.mfeR || 0), 0) / totalTrades, 2)
    };
  }

  function buildEquityAndDrawdown(trades, initialCapital) {
    const ordered = trades.slice().sort((a, b) => a.exitDate.localeCompare(b.exitDate));
    let equity = initialCapital;
    let peak = initialCapital;
    let maxDrawdownPct = 0;
    let maxDrawdownAmount = 0;
    const curve = [{ date: ordered[0]?.signalDate || 'START', equity: round(equity, 2), drawdownPct: 0 }];

    for (const t of ordered) {
      equity += Number(t.netPnl || 0);
      if (equity > peak) peak = equity;
      const ddAmount = peak - equity;
      const ddPct = peak > 0 ? (ddAmount / peak) * 100 : 0;
      if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;
      if (ddAmount > maxDrawdownAmount) maxDrawdownAmount = ddAmount;
      curve.push({ date: t.exitDate, equity: round(equity, 2), drawdownPct: round(ddPct, 2) });
    }

    return {
      finalEquity: round(equity, 2),
      totalReturnPct: round(((equity - initialCapital) / initialCapital) * 100, 2),
      maxDrawdownPct: round(maxDrawdownPct, 2),
      maxDrawdownAmount: round(maxDrawdownAmount, 2),
      equityCurve: curve
    };
  }

  function simulateUniverse(candlesMap, options = {}) {
    const config = validateConfig(options.parameters || options);
    const symbols = Array.isArray(options.symbols) && options.symbols.length > 0
      ? options.symbols
      : (candlesMap instanceof Map ? Array.from(candlesMap.keys()) : Object.keys(candlesMap || {}));

    const allTrades = [];
    const liquidityTotals = {
      totalSignalsEvaluated: 0,
      approvedByLiquidity: 0,
      rejectedByLiquidity: 0,
      minDailyTrades: config.minDailyTrades
    };

    const benchmarkRegimeByDate = {};
    if (Array.isArray(options.benchmarkCandles) && options.benchmarkCandles.length >= 205) {
      const bmOrdered = options.benchmarkCandles
        .filter(c => c && (c.date || c.time) && Number.isFinite(Number(c.close)))
        .slice()
        .sort((a, b) => getCandleDateKey(a).localeCompare(getCandleDateKey(b)));
      const bmCloses = bmOrdered.map(c => Number(c.close));
      const bmSma200 = calculateSmaSeries(bmCloses, 200);
      const bmSma20 = calculateSmaSeries(bmCloses, 20);
      const bmAtr = calculateAtrSeries(bmOrdered, 20);
      for (let i = 0; i < bmOrdered.length; i++) {
        benchmarkRegimeByDate[getCandleDateKey(bmOrdered[i])] = classifyRegimeAt(bmOrdered, i, bmSma200, bmSma20, bmAtr);
      }
    }

    for (const symbol of symbols) {
      const candles = candlesMap instanceof Map ? candlesMap.get(symbol) : (candlesMap ? candlesMap[symbol] : null);
      if (!Array.isArray(candles) || candles.length === 0) continue;
      const res = simulateSymbol(symbol, candles, config, {
        startDate: options.startDate,
        endDate: options.endDate,
        benchmarkRegimeByDate
      });
      if (res.trades.length > 0) allTrades.push(...res.trades);
      liquidityTotals.totalSignalsEvaluated += res.liquidityStats.totalSignalsEvaluated;
      liquidityTotals.approvedByLiquidity += res.liquidityStats.approvedByLiquidity;
      liquidityTotals.rejectedByLiquidity += res.liquidityStats.rejectedByLiquidity;
    }

    allTrades.sort((a, b) => a.entryDate.localeCompare(b.entryDate));

    const overall = computeGroupStats(allTrades);
    const equityStats = buildEquityAndDrawdown(allTrades, config.initialCapital);

    const assetMap = new Map();
    const periodMap = new Map();
    const regimeMap = new Map();
    const triggerMap = new Map();

    for (const t of allTrades) {
      if (!assetMap.has(t.symbol)) assetMap.set(t.symbol, []);
      assetMap.get(t.symbol).push(t);

      const yearKey = String(t.entryDate || '').slice(0, 4) || 'N/A';
      if (!periodMap.has(yearKey)) periodMap.set(yearKey, []);
      periodMap.get(yearKey).push(t);

      const regimeKey = t.marketRegime || 'Não classificado';
      if (!regimeMap.has(regimeKey)) regimeMap.set(regimeKey, []);
      regimeMap.get(regimeKey).push(t);

      const trigKey = t.triggerName || '1-2-3 de Compra';
      if (!triggerMap.has(trigKey)) triggerMap.set(trigKey, []);
      triggerMap.get(trigKey).push(t);
    }

    const byAsset = Array.from(assetMap.entries())
      .map(([symbol, list]) => ({ symbol, ...computeGroupStats(list) }))
      .sort((a, b) => b.totalRMultiple - a.totalRMultiple);

    const byPeriod = Array.from(periodMap.entries())
      .map(([period, list]) => ({ period, ...computeGroupStats(list) }))
      .sort((a, b) => a.period.localeCompare(b.period));

    const byRegime = Array.from(regimeMap.entries())
      .map(([regime, list]) => ({ regime, ...computeGroupStats(list) }))
      .sort((a, b) => b.totalTrades - a.totalTrades);

    const byTrigger = ['1-2-3 de Compra', 'Inside Bar'].map(triggerName => {
      const list = triggerMap.get(triggerName) || [];
      return { triggerName, ...computeGroupStats(list) };
    });

    const assetBreakdown = byAsset.map(a => ({
      symbol: a.symbol,
      sector: (options.metadataMap && options.metadataMap[a.symbol]?.sector) || 'N/A',
      assetClass: (options.metadataMap && options.metadataMap[a.symbol]?.assetClass) || 'STOCK_BR',
      tradesCount: a.totalTrades,
      wins: a.wins,
      losses: a.losses,
      winRatePct: a.winRate,
      netProfit: a.netProfit,
      avgReturnPct: a.totalTrades > 0 ? round(allTrades.filter(t => t.symbol === a.symbol).reduce((s, t) => s + t.returnPct, 0) / a.totalTrades, 2) : 0,
      profitFactor: a.profitFactor,
      totalR: a.totalRMultiple,
      avgMaePct: a.avgMaePct,
      avgMfePct: a.avgMfePct
    }));

    const regimeBreakdown = byRegime.map(r => ({
      regime: r.regime,
      tradesCount: r.totalTrades,
      winRatePct: r.winRate,
      avgReturnPct: r.totalTrades > 0 ? round(allTrades.filter(t => (t.marketRegime || 'Não classificado') === r.regime).reduce((s, t) => s + t.returnPct, 0) / r.totalTrades, 2) : 0,
      profitFactor: r.profitFactor,
      netProfit: r.netProfit
    }));

    const totalCapitalDays = allTrades.reduce((acc, t) => acc + Math.max(1, Number(t.holdingSessions || 1)), 0);
    const avgHoldingSessions = allTrades.length > 0 ? round(totalCapitalDays / allTrades.length, 1) : 0;
    const avgTradeReturnPct = allTrades.length > 0 ? round(allTrades.reduce((a, t) => a + Number(t.returnPct || 0), 0) / allTrades.length, 2) : 0;
    const payoffRatio = Math.abs(overall.avgLossPct) > 0 ? round(Math.abs(overall.avgWinPct) / Math.abs(overall.avgLossPct), 2) : (overall.avgWinPct > 0 ? 99 : 0);
    const expectancyPct = round(((overall.winRate / 100) * overall.avgWinPct) - (((100 - overall.winRate) / 100) * Math.abs(overall.avgLossPct)), 2);

    return {
      experimentId: EXPERIMENT_ID,
      experimentName: EXPERIMENT_NAME,
      experimentVersion: EXPERIMENT_VERSION,
      strategyType: EXPERIMENT_ID,
      isolated: true,
      metadata: {
        experimentName: EXPERIMENT_NAME,
        universe: options.universe || 'IBOV',
        market: options.market || 'B3',
        config
      },
      parameters: config,
      universe: options.universe || 'IBOV',
      market: options.market || 'B3',
      period: {
        startDate: options.startDate || null,
        endDate: options.endDate || null
      },
      metrics: {
        ...overall,
        ...equityStats,
        initialCapital: config.initialCapital,
        winningTrades: overall.wins,
        losingTrades: overall.losses,
        winRatePct: overall.winRate,
        lossRatePct: round(100 - overall.winRate, 2),
        expectancyPct,
        payoffRatio,
        avgTradeReturnPct,
        avgHoldingSessions,
        totalCapitalDays
      },
      liquidityStats: liquidityTotals,
      assetBreakdown,
      regimeBreakdown,
      breakdowns: {
        byTrigger,
        byAsset,
        byPeriod,
        byRegime
      },
      trades: allTrades,
      equityCurve: equityStats.equityCurve
    };
  }

  function compareWithBaseline(experimentResult, baselineResult) {
    const expM = (experimentResult && experimentResult.metrics) || {};
    const baseM = (baselineResult && baselineResult.metrics) || {};
    const num = (v) => toFiniteNumber(v, 0);

    return {
      isolatedComparison: true,
      experiment: {
        id: EXPERIMENT_ID,
        name: EXPERIMENT_NAME,
        totalTrades: num(expM.totalTrades),
        winRate: num(expM.winRate),
        expectancyR: num(expM.expectancyR),
        profitFactor: num(expM.profitFactor),
        avgWinPct: num(expM.avgWinPct),
        avgLossPct: num(expM.avgLossPct),
        totalRMultiple: num(expM.totalRMultiple),
        maxDrawdownPct: num(expM.maxDrawdownPct),
        avgMaePct: num(expM.avgMaePct),
        avgMfePct: num(expM.avgMfePct),
        totalReturnPct: num(expM.totalReturnPct)
      },
      baseline: {
        id: (baselineResult && baselineResult.id) || 'TREND_FOLLOWING_CURRENT',
        name: (baselineResult && baselineResult.name) || 'Trend Following',
        totalTrades: num(baseM.totalTrades),
        winRate: num(baseM.winRate),
        expectancyR: num(baseM.expectancyR),
        profitFactor: num(baseM.profitFactor),
        avgWinPct: num(baseM.avgWinPct),
        avgLossPct: num(baseM.avgLossPct),
        totalRMultiple: num(baseM.totalRMultiple),
        maxDrawdownPct: num(baseM.maxDrawdownPct),
        avgMaePct: num(baseM.avgMaePct),
        avgMfePct: num(baseM.avgMfePct),
        totalReturnPct: num(baseM.totalReturnPct)
      },
      deltas: {
        winRateDiff: round(num(expM.winRate) - num(baseM.winRate), 2),
        expectancyRDiff: round(num(expM.expectancyR) - num(baseM.expectancyR), 3),
        profitFactorDiff: round(num(expM.profitFactor) - num(baseM.profitFactor), 3),
        totalRMultipleDiff: round(num(expM.totalRMultiple) - num(baseM.totalRMultiple), 2),
        maxDrawdownPctDiff: round(num(expM.maxDrawdownPct) - num(baseM.maxDrawdownPct), 2),
        totalReturnPctDiff: round(num(expM.totalReturnPct) - num(baseM.totalReturnPct), 2)
      }
    };
  }

  return {
    EXPERIMENT_ID,
    EXPERIMENT_NAME,
    EXPERIMENT_VERSION,
    DEFAULT_PARAMETERS,
    validateConfig,
    calculateSmaSeries,
    calculateSlowStochasticSeries,
    calculateAtrSeries,
    calculateKeltnerSeries,
    isSmaAscendingAt,
    checkHistoricalLiquidityAt,
    classifyRegimeAt,
    evaluateEntrySignalAt,
    simulateSymbol,
    simulateUniverse,
    compareWithBaseline
  };
}));
