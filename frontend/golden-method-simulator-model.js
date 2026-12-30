/**
 * Healthy Trend Trader — Golden Method Simulator Engine (Método Ouro)
 *
 * Motor oficial unificado (Frontend + Backend) derivado integralmente do Framework Método Ouro:
 * - NÍVEL 1 (FrameworkConfig): Método Ouro — SMA 200 (Estrutura), SMA 20 (Tracking),
 *   Banda de Keltner (SMA 20 ± k × ATR_SMA 20), Estocástico Lento (8, 3, 3) e Liquidez mínima.
 * - NÍVEL 2 (ScenarioConfig):
 *   - CENARIO_01_CONTRACAO_RETOMADA ("Cenário 01 — Contração e Retomada"):
 *     Estrutura altista (SMA 200 ascendente, Close > SMA 200, SMA 20 > SMA 200),
 *     preço em contração dentro da Banda de Keltner próximo à SMA 20 ou à Banda Inferior,
 *     gatilho EXCLUSIVO 1-2-3 de Compra e entrada no rompimento da máxima em T+1.
 *   - CENARIO_02_ROMPIMENTO_EXPANSAO ("Cenário 02 — Rompimento e Expansão"):
 *     Estrutura altista (SMA 200 ascendente, Close > SMA 200, SMA 20 > SMA 200),
 *     preço expandido fora da Banda Superior de Keltner (estouro da banda),
 *     gatilho oficial Inside Bar fora da banda (com registro extensível para novos gatilhos explosivos),
 *     e entrada confirmada no rompimento da máxima do gatilho em T+1.
 * - NÍVEL 3 (PositionManagementConfig):
 *   - 2R (Base)
 *   - 2.5R (Alvo Estendido)
 *   - PYRAMID_1R_2R (Pirâmide 1R → 2R)
 *   - PARTIAL_50_2R_SMA20 (Parcial 50% em +2R + breakeven + condução pela SMA 20)
 *   - PARTIAL_80_2R_SMA20 (Parcial 80% em +2R + breakeven + condução pela SMA 20)
 * - Proteção independente contra Eventos Extremos (saída preventiva na véspera, separada das saídas operacionais).
 *
 * ZERO uso de IFR(2), RSI(2), SMA(7), Recuperação da SMA(7) ou Limite Temporal de 7 pregões.
 * Execução estritamente cronológica candle a candle, sem look-ahead bias, com resolução conservadora de ambiguidades.
 */

(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    let TechConfig = null;
    let ScenariosModel = null;
    let SimModel = null;
    let SqnModel = null;
    try { TechConfig = require('./technical-analysis-config.js'); } catch (_) {}
    try { ScenariosModel = require('./operational-scenarios-model.js'); } catch (_) {}
    try { SimModel = require('./trade-simulator-model.js'); } catch (_) {}
    try { SqnModel = require('./system-quality-analytics-model.js'); } catch (_) {}
    module.exports = factory(TechConfig, ScenariosModel, SimModel, SqnModel);
  } else {
    root.GoldenMethodSimulatorModel = factory(
      root.TechnicalAnalysisConfig || null,
      root.OperationalScenariosModel || null,
      root.TradeSimulatorModel || null,
      root.SystemQualityAnalyticsModel || null
    );
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (TechConfig, ScenariosModel, SimModel, SqnModel) {
  'use strict';

  const ENGINE_VERSION = '2.0.0-metodo-ouro';
  const METHODOLOGY_ID = 'METODO_OURO';
  const MIN_SAMPLE_SIZE = 30;

  const SCENARIO_IDS = Object.freeze({
    CONTRACAO_RETOMADA: 'CENARIO_01_CONTRACAO_RETOMADA',
    ROMPIMENTO_EXPANSAO: 'CENARIO_02_ROMPIMENTO_EXPANSAO'
  });

  const EXIT_MECHANISMS = Object.freeze({
    TARGET_REACHED: 'TARGET_REACHED',
    SMA20_CONDUCTION: 'SMA20_CONDUCTION',
    TECHNICAL_STOP: 'TECHNICAL_STOP',
    BREAKEVEN_STOP: 'BREAKEVEN_STOP',
    EXTREME_EVENT_EXIT: 'EXTREME_EVENT_EXIT',
    END_OF_PERIOD: 'END_OF_PERIOD'
  });

  const POSITION_POLICIES = Object.freeze({
    '2R': Object.freeze({
      id: '2R',
      label: 'Gestão 2R — Base',
      shortLabel: 'Alvo +2R / Stop 1R',
      description: 'Risco inicial de 1R com stop técnico e saída total em +2R.',
      targetR: 2.0,
      partialPct: 0,
      pyramid: false,
      conductionMa: null
    }),
    '2.5R': Object.freeze({
      id: '2.5R',
      label: 'Gestão 2,5R — Alvo Estendido',
      shortLabel: 'Alvo +2,5R / Stop 1R',
      description: 'Risco inicial de 1R com stop técnico e saída total em +2,5R.',
      targetR: 2.5,
      partialPct: 0,
      pyramid: false,
      conductionMa: null
    }),
    PYRAMID_1R_2R: Object.freeze({
      id: 'PYRAMID_1R_2R',
      label: 'Gestão Pirâmide — 1R → 2R',
      shortLabel: 'Pirâmide +1R → +2R',
      description: 'Risco inicial de 1R; em +1R adiciona +1R e encerra posição completa em +2R.',
      targetR: 2.0,
      partialPct: 0,
      pyramid: true,
      pyramidAddAtR: 1.0,
      conductionMa: null
    }),
    PARTIAL_50_2R_SMA20: Object.freeze({
      id: 'PARTIAL_50_2R_SMA20',
      label: 'Gestão Parcial 50% (2R) + Condução pela SMA 20',
      shortLabel: 'Parcial 50% (+2R) + SMA 20',
      description: 'Realiza 50% em +2R com stop no breakeven e conduz os outros 50% pela SMA 20 (tracking do Método Ouro).',
      targetR: 2.0,
      partialPct: 0.5,
      pyramid: false,
      conductionMa: 'SMA_20'
    }),
    PARTIAL_80_2R_SMA20: Object.freeze({
      id: 'PARTIAL_80_2R_SMA20',
      label: 'Gestão Parcial 80% (2R) + Condução pela SMA 20',
      shortLabel: 'Parcial 80% (+2R) + SMA 20',
      description: 'Realiza 80% em +2R com stop no breakeven e conduz os outros 20% pela SMA 20 (tracking do Método Ouro).',
      targetR: 2.0,
      partialPct: 0.8,
      pyramid: false,
      conductionMa: 'SMA_20'
    })
  });

  const DEFAULT_FRAMEWORK_PARAMS = Object.freeze({
    smaLongPeriod: (TechConfig && TechConfig.STRUCTURE_SMA_PERIOD) || 200,
    smaLongSlopeLookback: 5,
    smaMidPeriod: (TechConfig && TechConfig.TRACKING_SMA_PERIOD) || 20,
    keltnerAtrPeriod: (TechConfig && TechConfig.KELTNER_ATR_PERIOD) || 20,
    keltnerMultiplier: (TechConfig && TechConfig.KELTNER_MULTIPLIER) || 2.0,
    stochPeriod: (TechConfig && TechConfig.STOCHASTIC_PERIOD) || 8,
    stochSmoothK: (TechConfig && TechConfig.STOCHASTIC_SMOOTH_K) || 3,
    stochDPeriod: (TechConfig && TechConfig.STOCHASTIC_SMOOTH_D) || 3,
    stochPullbackMaxK: 65,
    minDailyTrades: 500
  });

  function round2(v) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  }

  function round4(v) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.round(n * 10000) / 10000 : 0;
  }

  function toIsoDate(raw) {
    if (!raw) return '';
    return String(raw).trim().slice(0, 10);
  }

  function getCandleDate(c) {
    return toIsoDate(c && (c.date || c.time));
  }

  function normalizeScenarioId(raw) {
    if (ScenariosModel && typeof ScenariosModel.normalizeActiveScenario === 'function') {
      const norm = ScenariosModel.normalizeActiveScenario(raw);
      if (norm) return norm;
    }
    const u = String(raw || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (u === SCENARIO_IDS.CONTRACAO_RETOMADA || u === 'CENARIO_01' || u === 'VOLATILITY_TRADING') {
      return SCENARIO_IDS.CONTRACAO_RETOMADA;
    }
    return SCENARIO_IDS.ROMPIMENTO_EXPANSAO;
  }

  function normalizePolicyId(raw) {
    const u = String(raw || '2R').trim().toUpperCase();
    if (u === '2.5R' || u === '2,5R') return '2.5R';
    if (u === 'PYRAMID_1R_2R') return 'PYRAMID_1R_2R';
    if (u === 'PARTIAL_50_2R_SMA20' || u === 'PARTIAL_50_2R_EMA9' || u === 'PARTIAL_50_2R_EMA10') {
      return 'PARTIAL_50_2R_SMA20';
    }
    if (u === 'PARTIAL_80_2R_SMA20' || u === 'PARTIAL_80_2R_EMA9' || u === 'PARTIAL_80_2R_EMA10') {
      return 'PARTIAL_80_2R_SMA20';
    }
    return '2R';
  }

  /**
   * NÍVEL 1 — FrameworkConfig (Fonte única do Método Ouro)
   */
  function buildFrameworkConfig(raw = {}) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const p = src.params && typeof src.params === 'object' ? src.params : src;
    const smaLongPeriod = Math.max(20, Math.round(Number(p.smaLongPeriod || DEFAULT_FRAMEWORK_PARAMS.smaLongPeriod)));
    const smaLongSlopeLookback = Math.max(1, Math.round(Number(p.smaLongSlopeLookback || DEFAULT_FRAMEWORK_PARAMS.smaLongSlopeLookback)));
    const smaMidPeriod = Math.max(5, Math.round(Number(p.smaMidPeriod || DEFAULT_FRAMEWORK_PARAMS.smaMidPeriod)));
    const keltnerAtrPeriod = Math.max(5, Math.round(Number(p.keltnerAtrPeriod || DEFAULT_FRAMEWORK_PARAMS.keltnerAtrPeriod)));
    const keltnerMultiplier = Math.max(0.5, Number(p.keltnerMultiplier || DEFAULT_FRAMEWORK_PARAMS.keltnerMultiplier));
    const stochPeriod = Math.max(3, Math.round(Number(p.stochPeriod || DEFAULT_FRAMEWORK_PARAMS.stochPeriod)));
    const stochSmoothK = Math.max(1, Math.round(Number(p.stochSmoothK || DEFAULT_FRAMEWORK_PARAMS.stochSmoothK)));
    const stochDPeriod = Math.max(1, Math.round(Number(p.stochDPeriod || DEFAULT_FRAMEWORK_PARAMS.stochDPeriod)));
    const stochPullbackMaxK = Math.min(95, Math.max(20, Number(p.stochPullbackMaxK || DEFAULT_FRAMEWORK_PARAMS.stochPullbackMaxK)));
    const minDailyTrades = Math.max(0, Math.round(Number(p.minDailyTrades != null ? p.minDailyTrades : DEFAULT_FRAMEWORK_PARAMS.minDailyTrades)));

    return Object.freeze({
      id: METHODOLOGY_ID,
      name: 'Método Ouro',
      version: Math.max(1, Number(src.version || 1)),
      updatedAt: src.updatedAt || null,
      signature: `SMA ${smaLongPeriod} · SMA ${smaMidPeriod} · Keltner (${keltnerAtrPeriod}, ${keltnerMultiplier}x)`,
      indicators: Object.freeze(['SMA_200', 'SMA_20', 'KELTNER_BANDS', 'SLOW_STOCHASTIC_8']),
      params: Object.freeze({
        smaLongPeriod,
        smaLongSlopeLookback,
        smaMidPeriod,
        keltnerAtrPeriod,
        keltnerMultiplier,
        stochPeriod,
        stochSmoothK,
        stochDPeriod,
        stochPullbackMaxK,
        minDailyTrades
      })
    });
  }

  /**
   * Registro extensível de gatilhos do Cenário 02 (Rompimento e Expansão — Trades Explosivos fora da Banda).
   * Novos gatilhos explosivos podem ser registrados aqui sem alterar o núcleo do simulador.
   */
  const SCENARIO_02_TRIGGER_DETECTORS = Object.freeze([
    Object.freeze({
      code: 'INSIDE_BAR_OUTSIDE_BAND',
      name: 'Inside Bar',
      displayName: 'Inside Bar (Fora da Banda)',
      detect({ c1, c2, kUpper, prevKUpper }) {
        const motherHigh = Number(c1.high);
        const motherLow = Number(c1.low);
        const motherClose = Number(c1.close);
        const high = Number(c2.high);
        const low = Number(c2.low);
        const close = Number(c2.close);

        // Preço já estourou acima da Banda Superior de Keltner e forma Inside Bar fora da banda
        const motherOutsideBand = Number.isFinite(prevKUpper) ? motherClose > prevKUpper : motherHigh > kUpper;
        const barOutsideBand = close > kUpper;
        const isInsideBar =
          high <= motherHigh &&
          low >= motherLow &&
          (high < motherHigh || low > motherLow);

        if (!barOutsideBand || !motherOutsideBand || !isInsideBar) {
          return null;
        }
        return {
          triggerName: 'Inside Bar',
          triggerCode: 'INSIDE_BAR_OUTSIDE_BAND',
          entryTriggerPrice: high,
          stopPrice: Math.max(0.01, low)
        };
      }
    })
  ]);

  /**
   * NÍVEL 2 — ScenarioConfig (Condições específicas derivadas do Framework)
   */
  function buildScenarioConfig(scenarioId, raw = {}) {
    const id = normalizeScenarioId(scenarioId || raw.scenarioId);
    const triggers = Array.isArray(raw.triggers) && raw.triggers.length > 0 ? raw.triggers.slice() : 'ALL';

    if (id === SCENARIO_IDS.CONTRACAO_RETOMADA) {
      return Object.freeze({
        id,
        code: '01',
        name: 'Cenário 01 — Contração e Retomada',
        shortName: 'Contração e Retomada',
        supportedTriggers: Object.freeze(['1-2-3 de Compra']),
        entryConditionLabel: 'Contração na Banda de Keltner (SMA 20 / Banda Inferior) + 1-2-3 de Compra (Rompimento T+1)',
        stopRuleLabel: 'Stop técnico na mínima do fundo do padrão 1-2-3 de Compra',
        triggers
      });
    }

    return Object.freeze({
      id: SCENARIO_IDS.ROMPIMENTO_EXPANSAO,
      code: '02',
      name: 'Cenário 02 — Rompimento e Expansão',
      shortName: 'Rompimento e Expansão',
      supportedTriggers: Object.freeze(SCENARIO_02_TRIGGER_DETECTORS.map(d => d.name)),
      entryConditionLabel: 'Preço fora da Banda Superior de Keltner + Inside Bar fora da banda (Rompimento T+1)',
      stopRuleLabel: 'Stop técnico na mínima do Inside Bar (fora da banda)',
      triggers
    });
  }

  /**
   * NÍVEL 3 — PositionManagementConfig (Independente do gatilho)
   */
  function buildPositionManagementConfig(policyIdOrObj, raw = {}) {
    const src = (policyIdOrObj && typeof policyIdOrObj === 'object')
      ? { ...raw, ...policyIdOrObj }
      : { ...raw };
    const rawPolicyId = (typeof policyIdOrObj === 'string' && policyIdOrObj)
      ? policyIdOrObj
      : (src.policyId || src.id || src.positionPolicy || src.managementPolicy || src.managementScenario || src.scenario || '2R');
    const id = normalizePolicyId(rawPolicyId);
    const base = POSITION_POLICIES[id] || POSITION_POLICIES['2R'];
    return Object.freeze({
      ...base,
      riskPerTradePct: Math.min(5, Math.max(0.1, Number(src.riskPerTradePct || 1.0))),
      maxPositionPct: Math.min(100, Math.max(2, Number(src.maxPositionPct || 20.0))),
      maxConcurrentPositions: Math.max(1, Math.round(Number(src.maxConcurrentPositions || 6))),
      extremeEventProtectionEnabled: src.extremeEventProtectionEnabled !== false
    });
  }

  /**
   * SimulationConfig consolidada e auditável
   */
  function buildSimulationConfig(raw = {}) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const framework = buildFrameworkConfig(src.framework || src.frameworkSnapshot || src.parameters || src);
    const scenario = buildScenarioConfig(src.scenarioId || src.scenario || src.operationalScenario, src);
    const pmSource = (src.positionManagement && typeof src.positionManagement === 'object')
      ? { ...src, ...src.positionManagement }
      : src;
    const positionManagement = buildPositionManagementConfig(
      pmSource.policyId || pmSource.positionPolicy || pmSource.managementPolicy || pmSource.managementScenario || '2R',
      pmSource
    );

    const rawCap = src.maxTradesCap != null ? src.maxTradesCap : src.targetVolume;
    const maxTradesCap = (rawCap && rawCap !== 'MAX' && Number.isFinite(Number(rawCap)) && Number(rawCap) > 0)
      ? Math.max(1, Number(rawCap))
      : null;

    return Object.freeze({
      engineVersion: ENGINE_VERSION,
      methodology: METHODOLOGY_ID,
      framework,
      scenario,
      positionManagement,
      timeframe: 'DAILY',
      direction: 'LONG',
      universe: String(src.universe || 'IBOV').toUpperCase(),
      market: String(src.market || 'B3').toUpperCase(),
      period: String(src.period || '730'),
      startDate: src.startDate ? toIsoDate(src.startDate) : null,
      endDate: src.endDate ? toIsoDate(src.endDate) : null,
      initialCapital: Math.max(1000, Number(src.initialCapital || 500000)),
      costsPerTrade: Math.max(0, Number(src.costsPerTrade || 0)),
      slippagePct: Math.max(0, Number(src.slippagePct ?? 0.05)),
      maxTradesCap
    });
  }

  // --- Indicadores Canônicos (delegando a TechnicalAnalysisConfig quando disponível) ---
  function calculateSma(values, period) {
    if (TechConfig && typeof TechConfig.calculateSMA === 'function') {
      return TechConfig.calculateSMA(values, period);
    }
    const len = Array.isArray(values) ? values.length : 0;
    const out = new Array(len).fill(null);
    if (period <= 0 || len < period) return out;
    let sum = 0;
    for (let i = 0; i < len; i++) {
      const v = Number(typeof values[i] === 'object' ? values[i].close : values[i]);
      if (!Number.isFinite(v)) { sum = 0; continue; }
      sum += v;
      if (i >= period) {
        const old = Number(typeof values[i - period] === 'object' ? values[i - period].close : values[i - period]);
        if (Number.isFinite(old)) sum -= old;
      }
      if (i >= period - 1) out[i] = round4(sum / period);
    }
    return out;
  }

  function calculateKeltner(candles, period = 20, atrPeriod = 20, multiplier = 2.0) {
    if (TechConfig && typeof TechConfig.calculateKeltnerBands === 'function') {
      return TechConfig.calculateKeltnerBands(candles, { period, atrPeriod, multiplier });
    }
    const len = candles.length;
    const middle = calculateSma(candles, period);
    const tr = new Array(len).fill(null);
    for (let i = 0; i < len; i++) {
      const h = Number(candles[i].high);
      const l = Number(candles[i].low);
      if (!Number.isFinite(h) || !Number.isFinite(l)) continue;
      const pc = i > 0 ? Number(candles[i - 1].close) : NaN;
      tr[i] = Number.isFinite(pc) ? Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)) : (h - l);
    }
    const atr = calculateSma(tr, atrPeriod);
    const upper = new Array(len).fill(null);
    const lower = new Array(len).fill(null);
    for (let i = 0; i < len; i++) {
      if (Number.isFinite(middle[i]) && Number.isFinite(atr[i])) {
        upper[i] = round4(middle[i] + multiplier * atr[i]);
        lower[i] = round4(middle[i] - multiplier * atr[i]);
      }
    }
    return { upper, middle, lower, atr };
  }

  function calculateSlowStochastic(candles, period = 8, smoothK = 3, smoothD = 3) {
    if (TechConfig && typeof TechConfig.calculateSlowStochastic === 'function') {
      return TechConfig.calculateSlowStochastic(candles, period, smoothK, smoothD);
    }
    const len = candles.length;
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
      const c = Number(candles[i].close);
      if (Number.isFinite(c) && Number.isFinite(hh) && Number.isFinite(ll)) {
        rawK[i] = hh > ll ? ((c - ll) / (hh - ll)) * 100 : 50;
      }
    }
    const kArray = calculateSma(rawK, smoothK);
    const dArray = calculateSma(kArray, smoothD);
    return { kArray, dArray };
  }

  const STRUCTURAL_BLOCK_REASONS = Object.freeze({
    INSUFFICIENT_HISTORY: 'Histórico insuficiente para calcular SMA 200',
    INDICATOR_UNAVAILABLE: 'Indicador indisponível ou inválido',
    SMA20_BELOW_SMA200: 'SMA 20 abaixo da SMA 200',
    SMA20_EQUAL_SMA200: 'SMA 20 igual à SMA 200 (exige SMA 20 > SMA 200)',
    SMA200_NOT_ASCENDING: 'SMA 200 sem inclinação positiva',
    CLOSE_NOT_ABOVE_SMA200: 'Fechamento não está acima da SMA 200'
  });

  function isSmaAscending(series, idx, lookback = 5) {
    if (!Array.isArray(series) || idx < lookback) return false;
    const curr = series[idx];
    const prev = series[idx - lookback];
    const prev1 = series[idx - 1];
    if (!Number.isFinite(curr) || !Number.isFinite(prev) || !Number.isFinite(prev1)) return false;
    return curr > prev && curr >= prev1;
  }

  /**
   * Validação Estrutural Compartilhada do Framework Método Ouro (D-1 fechado, ZERO look-ahead).
   * Fonte única de verdade para Cenário 01 e Cenário 02:
   * - Condição 1: SMA 20 > SMA 200 (estritamente superior; igualdade é bloqueada)
   * - Condição 2: SMA 200 com inclinação estritamente positiva (ascendente)
   * - Integridade: histórico suficiente (>= período SMA 200 + lookback) e indicadores válidos
   */
  function validateGoldenMethodStructureAt(candles, idx, indicators, frameworkParams = DEFAULT_FRAMEWORK_PARAMS) {
    const fw = frameworkParams || DEFAULT_FRAMEWORK_PARAMS;
    const smaLongPeriod = Math.max(20, Math.round(Number(fw.smaLongPeriod || 200)));
    const slopeLookback = Math.max(1, Math.round(Number(fw.smaLongSlopeLookback || 5)));
    const minRequiredIndex = (smaLongPeriod - 1) + slopeLookback;
    const signalDate = (Array.isArray(candles) && candles[idx]) ? getCandleDate(candles[idx]) : '';

    const sma20Series = indicators && Array.isArray(indicators.sma20) ? indicators.sma20 : null;
    const sma200Series = indicators && Array.isArray(indicators.sma200) ? indicators.sma200 : null;
    const c2 = Array.isArray(candles) ? candles[idx] : null;
    const close = c2 ? Number(c2.close) : NaN;
    const rawSma20 = sma20Series ? sma20Series[idx] : null;
    const rawSma200 = sma200Series ? sma200Series[idx] : null;
    const rawSma200Prev = (sma200Series && idx >= slopeLookback) ? sma200Series[idx - slopeLookback] : null;
    const rawSma200Prev1 = (sma200Series && idx >= 1) ? sma200Series[idx - 1] : null;

    const sma20 = (rawSma20 !== null && rawSma20 !== undefined && Number.isFinite(Number(rawSma20)) && Number(rawSma20) > 0) ? Number(rawSma20) : null;
    const sma200 = (rawSma200 !== null && rawSma200 !== undefined && Number.isFinite(Number(rawSma200)) && Number(rawSma200) > 0) ? Number(rawSma200) : null;
    const sma200Prev = (rawSma200Prev !== null && rawSma200Prev !== undefined && Number.isFinite(Number(rawSma200Prev)) && Number(rawSma200Prev) > 0) ? Number(rawSma200Prev) : null;
    const sma200Prev1 = (rawSma200Prev1 !== null && rawSma200Prev1 !== undefined && Number.isFinite(Number(rawSma200Prev1)) && Number(rawSma200Prev1) > 0) ? Number(rawSma200Prev1) : null;

    const blockedReasons = [];
    const hasSufficientHistory = Array.isArray(candles) && candles.length > minRequiredIndex && idx >= minRequiredIndex;
    if (!hasSufficientHistory) {
      blockedReasons.push({
        code: 'INSUFFICIENT_HISTORY',
        label: STRUCTURAL_BLOCK_REASONS.INSUFFICIENT_HISTORY
      });
    }

    const hasValidIndicators = sma20 !== null && sma200 !== null && sma200Prev !== null && sma200Prev1 !== null && Number.isFinite(close) && close > 0;
    if (!hasValidIndicators) {
      blockedReasons.push({
        code: 'INDICATOR_UNAVAILABLE',
        label: STRUCTURAL_BLOCK_REASONS.INDICATOR_UNAVAILABLE
      });
    }

    let sma20AboveSma200 = false;
    let sma20PositionLabel = 'Indisponível';
    if (sma20 !== null && sma200 !== null) {
      if (sma20 > sma200) {
        sma20AboveSma200 = true;
        sma20PositionLabel = 'Acima da SMA 200';
      } else if (sma20 === sma200) {
        sma20AboveSma200 = false;
        sma20PositionLabel = 'Igual à SMA 200';
        blockedReasons.push({
          code: 'SMA20_EQUAL_SMA200',
          label: STRUCTURAL_BLOCK_REASONS.SMA20_EQUAL_SMA200
        });
      } else {
        sma20AboveSma200 = false;
        sma20PositionLabel = 'Abaixo da SMA 200';
        blockedReasons.push({
          code: 'SMA20_BELOW_SMA200',
          label: STRUCTURAL_BLOCK_REASONS.SMA20_BELOW_SMA200
        });
      }
    }

    let sma200Ascending = false;
    let sma200SlopeLabel = 'Indisponível';
    if (sma200 !== null && sma200Prev !== null && sma200Prev1 !== null) {
      sma200Ascending = sma200 > sma200Prev && sma200 >= sma200Prev1;
      if (sma200Ascending) {
        sma200SlopeLabel = 'Ascendente';
      } else if (sma200 < sma200Prev || sma200 < sma200Prev1) {
        sma200SlopeLabel = 'Descendente';
        blockedReasons.push({
          code: 'SMA200_NOT_ASCENDING',
          label: STRUCTURAL_BLOCK_REASONS.SMA200_NOT_ASCENDING
        });
      } else {
        sma200SlopeLabel = 'Estável (sem inclinação positiva)';
        blockedReasons.push({
          code: 'SMA200_NOT_ASCENDING',
          label: STRUCTURAL_BLOCK_REASONS.SMA200_NOT_ASCENDING
        });
      }
    }

    const closeAboveSma200 = Number.isFinite(close) && sma200 !== null ? close > sma200 : false;
    if (hasValidIndicators && !closeAboveSma200) {
      blockedReasons.push({
        code: 'CLOSE_NOT_ABOVE_SMA200',
        label: STRUCTURAL_BLOCK_REASONS.CLOSE_NOT_ABOVE_SMA200
      });
    }

    const approved = hasSufficientHistory && hasValidIndicators && sma20AboveSma200 && sma200Ascending && closeAboveSma200;

    return {
      approved,
      signalDate,
      signalBarIndex: idx,
      smaLongPeriod,
      smaLongSlopeLookback: slopeLookback,
      hasSufficientHistory,
      hasValidIndicators,
      sma20: sma20 !== null ? round4(sma20) : null,
      sma200: sma200 !== null ? round4(sma200) : null,
      sma200Prev: sma200Prev !== null ? round4(sma200Prev) : null,
      sma200SlopeDelta: (sma200 !== null && sma200Prev !== null) ? round4(sma200 - sma200Prev) : null,
      sma20AboveSma200,
      sma200Ascending,
      closeAboveSma200,
      sma20PositionLabel,
      sma200SlopeLabel,
      blockedReasons,
      primaryBlockReason: blockedReasons.length > 0 ? blockedReasons[0].label : null
    };
  }

  function resolveExtremeEventCutoffSet(allTradingDates) {
    const map = new Map();
    const calendar = (SimModel && typeof SimModel.getExtremeEventsCalendar === 'function')
      ? SimModel.getExtremeEventsCalendar()
      : [];
    if (!Array.isArray(calendar) || calendar.length === 0 || !Array.isArray(allTradingDates) || allTradingDates.length === 0) {
      return map;
    }
    const sortedDates = Array.from(new Set(allTradingDates)).sort();
    for (const ev of calendar) {
      const evDate = toIsoDate(ev.date || ev.eventDate);
      if (!evDate) continue;
      // Pregão imediatamente anterior ao evento
      let cutoff = null;
      for (let i = sortedDates.length - 1; i >= 0; i--) {
        if (sortedDates[i] < evDate) {
          cutoff = sortedDates[i];
          break;
        }
      }
      if (cutoff) {
        map.set(cutoff, ev);
      }
    }
    return map;
  }

  function classifyMarketRegimeAt(candles, idx, sma200, sma20) {
    const close = Number(candles[idx]?.close);
    const s200 = sma200[idx];
    const s20 = sma20[idx];
    if (!Number.isFinite(close) || !Number.isFinite(s200)) return 'SIDEWAYS';
    const asc = isSmaAscending(sma200, idx, 5);
    if (close > s200 && asc && (!Number.isFinite(s20) || s20 >= s200)) return 'BULL';
    if (close < s200) return 'CORRECTION';
    return 'SIDEWAYS';
  }

  /**
   * Avalia sinal de entrada no candle fechado `idx` (ZERO look-ahead).
   * Derivado exclusivamente do Framework Método Ouro + ScenarioConfig selecionado.
   * Quando `auditHook` é fornecido, registra bloqueios estruturais sem gerar sinal.
   */
  function evaluateScenarioSignalAt(candles, idx, indicators, simConfig, auditHook = null) {
    const fw = simConfig.framework.params;
    const sc = simConfig.scenario;
    const minIdx = Math.max(fw.smaLongPeriod - 1 + fw.smaLongSlopeLookback, fw.smaMidPeriod + fw.keltnerAtrPeriod, 5);

    // 1. Filtro estrutural obrigatório compartilhado do Framework Método Ouro (D-1 fechado):
    // SMA 20 > SMA 200 (estrito), SMA 200 ascendente, Close > SMA 200 e histórico/indicadores válidos.
    const structural = validateGoldenMethodStructureAt(candles, idx, indicators, fw);
    if (!structural.approved) {
      if (typeof auditHook === 'function') {
        auditHook({ blocked: true, structural });
      }
      return null;
    }

    if (idx < minIdx || idx < 2) return null;

    const c0 = candles[idx - 2];
    const c1 = candles[idx - 1];
    const c2 = candles[idx];
    if (!c0 || !c1 || !c2) return null;

    const open = Number(c2.open);
    const high = Number(c2.high);
    const low = Number(c2.low);
    const close = Number(c2.close);
    const s200 = structural.sma200;
    const s20 = structural.sma20;
    const kUpper = indicators.keltnerUpper[idx];
    const kLower = indicators.keltnerLower[idx];
    const kNow = indicators.stochK[idx];
    const kPrev = indicators.stochK[idx - 1];
    const dNow = indicators.stochD[idx];

    if (
      !Number.isFinite(open) || !Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(close) ||
      !Number.isFinite(s200) || !Number.isFinite(s20) || !Number.isFinite(kUpper) || !Number.isFinite(kLower)
    ) {
      return null;
    }

    // 2. Liquidez histórica na data do sinal (quando o dataset fornece contagem de negócios)
    if (fw.minDailyTrades > 0) {
      const rawTrades = c2.tradesCount ?? c2.trades ?? c2.negocios ?? c2.numTrades;
      if (rawTrades != null && Number.isFinite(Number(rawTrades)) && Number(rawTrades) < fw.minDailyTrades) {
        return null;
      }
    }

    const allowedTriggers = Array.isArray(sc.triggers)
      ? sc.triggers.map(t => String(t).toLowerCase())
      : null;
    const isTriggerAllowed = (name) => !allowedTriggers || allowedTriggers.includes(String(name).toLowerCase());

    // === CENÁRIO 01 — CONTRAÇÃO E RETOMADA ===
    // Regra exclusiva: SOMENTE 1-2-3 de Compra em contração dentro da Banda de Keltner,
    // próximo à SMA 20 ou à Banda Inferior de Keltner (ZERO Inside Bar neste cenário).
    if (sc.id === SCENARIO_IDS.CONTRACAO_RETOMADA) {
      // Preço em contração dentro da Banda de Keltner
      const insideKeltner = close <= kUpper && close >= kLower * 0.985;
      if (!insideKeltner) return null;

      // Localização obrigatória próxima à SMA 20 ou à Banda Inferior de Keltner
      const prevSma20 = Number.isFinite(indicators.sma20[idx - 1]) ? indicators.sma20[idx - 1] : s20;
      const prevKLower = Number.isFinite(indicators.keltnerLower[idx - 1]) ? indicators.keltnerLower[idx - 1] : kLower;
      const patternLow = Math.min(Number(c1.low), low);
      const nearLowerBand = patternLow <= kLower * 1.03 || Number(c1.low) <= prevKLower * 1.03;
      const nearSma20 =
        (low <= s20 * 1.025 && low >= kLower * 0.985) ||
        (Number(c1.low) <= prevSma20 * 1.025 && Number(c1.low) >= prevKLower * 0.985);
      if (!nearLowerBand && !nearSma20) return null;

      // Momentum favorável pelo Estocástico Lento (8,3,3) quando disponível
      if (Number.isFinite(kNow) && Number.isFinite(kPrev) && Number.isFinite(dNow)) {
        const stochOk = kNow <= fw.stochPullbackMaxK || (kNow > kPrev && kNow >= dNow);
        if (!stochOk) return null;
      }

      // Gatilho EXCLUSIVO do Cenário 01: 1-2-3 de Compra
      const is123Buy =
        Number(c1.low) < Number(c0.low) &&
        Number(c1.low) < low &&
        close > Number(c1.close);

      if (!is123Buy || !isTriggerAllowed('1-2-3 de Compra')) {
        return null;
      }

      const stopPrice = Math.min(Number(c1.low), low);
      if (typeof auditHook === 'function') {
        auditHook({ blocked: false, structural });
      }
      return {
        scenarioId: SCENARIO_IDS.CONTRACAO_RETOMADA,
        triggerName: '1-2-3 de Compra',
        triggerCode: '123_COMPRA',
        entryTriggerPrice: high,
        stopPrice: Math.max(0.01, stopPrice),
        structuralValidation: structural,
        indicatorsAtSignal: {
          close: round4(close),
          sma200: round4(s200),
          sma20: round4(s20),
          keltnerUpper: round4(kUpper),
          keltnerLower: round4(kLower),
          stochK: Number.isFinite(kNow) ? round2(kNow) : null,
          stochD: Number.isFinite(dNow) ? round2(dNow) : null,
          bandState: 'CONTRACAO_DENTRO_BANDA',
          supportZone: nearLowerBand ? 'BANDA_INFERIOR' : 'MEDIA_20'
        }
      };
    }

    // === CENÁRIO 02 — ROMPIMENTO E EXPANSÃO (TRADES EXPLOSIVOS FORA DA BANDA) ===
    // Preço já estourou a Banda Superior de Keltner; opera Inside Bar fora da banda
    // (arquitetura extensível via SCENARIO_02_TRIGGER_DETECTORS para futuros gatilhos explosivos).
    const prevKUpper = indicators.keltnerUpper[idx - 1];
    const detectorCtx = { candles, idx, c0, c1, c2, open, high, low, close, s200, s20, kUpper, kLower, prevKUpper, indicators };

    let matchedTrigger = null;
    for (const detector of SCENARIO_02_TRIGGER_DETECTORS) {
      if (!isTriggerAllowed(detector.name) && !isTriggerAllowed(detector.displayName)) continue;
      const hit = detector.detect(detectorCtx);
      if (hit) {
        matchedTrigger = hit;
        break;
      }
    }
    if (!matchedTrigger) return null;

    if (typeof auditHook === 'function') {
      auditHook({ blocked: false, structural });
    }
    return {
      scenarioId: SCENARIO_IDS.ROMPIMENTO_EXPANSAO,
      triggerName: matchedTrigger.triggerName,
      triggerCode: matchedTrigger.triggerCode,
      entryTriggerPrice: matchedTrigger.entryTriggerPrice,
      stopPrice: Math.max(0.01, matchedTrigger.stopPrice),
      structuralValidation: structural,
      indicatorsAtSignal: {
        close: round4(close),
        sma200: round4(s200),
        sma20: round4(s20),
        keltnerUpper: round4(kUpper),
        keltnerLower: round4(kLower),
        stochK: Number.isFinite(kNow) ? round2(kNow) : null,
        stochD: Number.isFinite(dNow) ? round2(dNow) : null,
        bandState: 'EXPANSAO_ACIMA_BANDA'
      }
    };
  }

  /**
   * Simula uma carteira completa cronologicamente usando o Framework Método Ouro.
   */
  function simulateUniverse(candlesMap, rawConfig = {}) {
    const simConfig = buildSimulationConfig(rawConfig);
    const fw = simConfig.framework.params;
    const pm = simConfig.positionManagement;
    const sc = simConfig.scenario;

    const entries = candlesMap instanceof Map
      ? Array.from(candlesMap.entries())
      : Object.entries(candlesMap || {});
    const requestedSymbols = Array.isArray(rawConfig.symbols) && rawConfig.symbols.length > 0
      ? new Set(rawConfig.symbols.map(s => String(s).toUpperCase().trim()))
      : null;
    const metadataMap = rawConfig.metadataMap || {};

    // Pré-processamento de candles e indicadores por ativo
    const preparedBySymbol = new Map();
    const allDatesSet = new Set();

    for (const [rawSym, rawCandles] of entries) {
      const sym = String(rawSym || '').toUpperCase().trim();
      if (!sym) continue;
      if (requestedSymbols && !requestedSymbols.has(sym)) continue;
      if (!Array.isArray(rawCandles) || rawCandles.length < fw.smaLongPeriod + fw.smaLongSlopeLookback + 5) continue;

      const ordered = rawCandles
        .filter(c => c && getCandleDate(c) && Number.isFinite(Number(c.open)) && Number.isFinite(Number(c.close)) && Number.isFinite(Number(c.high)) && Number.isFinite(Number(c.low)))
        .slice()
        .sort((a, b) => getCandleDate(a).localeCompare(getCandleDate(b)));
      if (ordered.length < fw.smaLongPeriod + fw.smaLongSlopeLookback + 5) continue;

      const closes = ordered.map(c => Number(c.close));
      const sma200 = calculateSma(closes, fw.smaLongPeriod);
      const keltner = calculateKeltner(ordered, fw.smaMidPeriod, fw.keltnerAtrPeriod, fw.keltnerMultiplier);
      const stoch = calculateSlowStochastic(ordered, fw.stochPeriod, fw.stochSmoothK, fw.stochDPeriod);
      const dateIndex = new Map();
      ordered.forEach((c, idx) => {
        const d = getCandleDate(c);
        dateIndex.set(d, idx);
        allDatesSet.add(d);
      });

      preparedBySymbol.set(sym, {
        symbol: sym,
        candles: ordered,
        dateIndex,
        indicators: {
          sma200,
          sma20: keltner.middle,
          keltnerUpper: keltner.upper,
          keltnerLower: keltner.lower,
          atr: keltner.atr,
          stochK: stoch.kArray || [],
          stochD: stoch.dArray || []
        }
      });
    }

    const allDates = Array.from(allDatesSet).sort();
    // Resolve janela do período histórico
    let windowStart = simConfig.startDate;
    let windowEnd = simConfig.endDate;
    if (!windowStart && !windowEnd && allDates.length > 0 && simConfig.period !== 'ALL' && simConfig.period !== 'MAX') {
      const days = Number(simConfig.period);
      if (Number.isFinite(days) && days > 0) {
        const approxBars = Math.max(20, Math.round(days * 0.7));
        const startIdx = Math.max(0, allDates.length - approxBars);
        windowStart = allDates[startIdx];
        windowEnd = allDates[allDates.length - 1];
      }
    }
    if (!windowStart && allDates.length > 0) windowStart = allDates[0];
    if (!windowEnd && allDates.length > 0) windowEnd = allDates[allDates.length - 1];

    const activeDates = allDates.filter(d => (!windowStart || d >= windowStart) && (!windowEnd || d <= windowEnd));
    const extremeCutoffMap = pm.extremeEventProtectionEnabled
      ? resolveExtremeEventCutoffSet(allDates)
      : new Map();

    // Execução cronológica dia a dia (portfólio com controle de concorrência)
    let equity = simConfig.initialCapital;
    let peakEquity = equity;
    let maxDrawdownAmount = 0;
    let maxDrawdownPct = 0;

    const openPositions = new Map(); // symbol -> pos
    const pendingEntries = new Map(); // symbol -> signal (gerado em D0 para execução em D1)
    const closedTrades = [];
    const equityCurve = [];
    const structuralAudit = {
      approvedSignals: 0,
      blockedByStructure: 0,
      blockedBreakdown: {
        INSUFFICIENT_HISTORY: 0,
        INDICATOR_UNAVAILABLE: 0,
        SMA20_BELOW_SMA200: 0,
        SMA20_EQUAL_SMA200: 0,
        SMA200_NOT_ASCENDING: 0,
        CLOSE_NOT_ABOVE_SMA200: 0
      }
    };
    let daysWithExposure = 0;
    let totalAllocatedRatioSum = 0;
    let tradeSeq = 0;

    const slippageFactor = simConfig.slippagePct / 100;

    // Filtro opcional de Ciclo de Mercado (estritamente no-op quando omitido)
    const cycleFilter = rawConfig.marketCycleFilter && typeof rawConfig.marketCycleFilter === 'object'
      ? rawConfig.marketCycleFilter
      : null;
    const cycleRegimeLookup = cycleFilter?.regimeByDate
      ? (cycleFilter.regimeByDate instanceof Map
        ? (d) => cycleFilter.regimeByDate.get(d) || 'INSUFFICIENT_DATA'
        : (d) => cycleFilter.regimeByDate[d] || 'INSUFFICIENT_DATA')
      : null;
    const cycleApplyPolicy = Boolean(cycleFilter && cycleFilter.applyPolicy === true && cycleRegimeLookup);
    const cyclePolicy = cycleFilter?.policy || {};
    const cycleReduceFactor = Number.isFinite(Number(cyclePolicy.reduceFactor))
      ? Math.max(0.1, Math.min(1, Number(cyclePolicy.reduceFactor)))
      : 0.5;
    const cycleOnDecision = typeof cycleFilter?.onDecision === 'function' ? cycleFilter.onDecision : null;

    for (let dIdx = 0; dIdx < activeDates.length; dIdx++) {
      const today = activeDates[dIdx];
      const extremeEventToday = extremeCutoffMap.get(today) || null;
      const isLastDay = dIdx === activeDates.length - 1;

      // 1. Ativar sinais pendentes gerados no fechamento de D-1 (somente se não houver evento extremo hoje)
      if (!extremeEventToday && (!simConfig.maxTradesCap || (closedTrades.length + openPositions.size) < simConfig.maxTradesCap)) {
        for (const [sym, sig] of pendingEntries.entries()) {
          if (openPositions.has(sym)) continue;
          if (openPositions.size >= pm.maxConcurrentPositions) break;
          if (simConfig.maxTradesCap && (closedTrades.length + openPositions.size) >= simConfig.maxTradesCap) break;

          const asset = preparedBySymbol.get(sym);
          if (!asset) continue;
          const barIdx = asset.dateIndex.get(today);
          if (barIdx == null) continue;
          const bar = asset.candles[barIdx];
          const barOpen = Number(bar.open);
          const barHigh = Number(bar.high);
          const barLow = Number(bar.low);

          // Só ativa se romper a máxima do candle sinal
          if (!Number.isFinite(barHigh) || barHigh <= sig.entryTriggerPrice) continue;

          const rawEntry = barOpen > sig.entryTriggerPrice ? barOpen : sig.entryTriggerPrice;
          const entryPrice = round4(rawEntry * (1 + slippageFactor));
          const stopPrice = Math.max(0.01, sig.stopPrice);
          const riskPerShare = entryPrice - stopPrice;
          if (!Number.isFinite(riskPerShare) || riskPerShare <= 0) continue;

          const exposureFactor = Number.isFinite(Number(sig.exposureFactor)) ? Math.max(0.1, Math.min(1, Number(sig.exposureFactor))) : 1;
          const riskBudget = equity * (pm.riskPerTradePct / 100) * exposureFactor;
          const maxAlloc = equity * (pm.maxPositionPct / 100) * exposureFactor;
          const qtyByRisk = Math.floor(riskBudget / riskPerShare);
          const qtyByCap = Math.floor(maxAlloc / entryPrice);
          const quantity = Math.max(1, Math.min(qtyByRisk, qtyByCap));
          const initialRiskCash = quantity * riskPerShare;
          const allocatedCapital = quantity * entryPrice;

          openPositions.set(sym, {
            id: `GM:${sc.code}:${sym}:${today}:${++tradeSeq}`,
            symbol: sym,
            companyName: (metadataMap[sym] && metadataMap[sym].name) || sym,
            sector: (metadataMap[sym] && metadataMap[sym].sector) || 'B3',
            signalDate: sig.signalDate,
            signalBarIndex: sig.signalBarIndex != null ? sig.signalBarIndex : Math.max(0, barIdx - 1),
            entryDate: today,
            entryBarIndex: barIdx,
            triggerName: sig.triggerName,
            triggerCode: sig.triggerCode,
            scenarioId: sc.id,
            scenarioName: sc.name,
            structuralValidation: sig.structuralValidation || null,
            indicatorsAtSignal: sig.indicatorsAtSignal,
            marketRegime: sig.marketRegime,
            entryMarketCycleRegime: sig.entryMarketCycleRegime || null,
            cycleExposureFactor: exposureFactor,
            entryPrice,
            stopPrice,
            currentStop: stopPrice,
            riskPerShare,
            targetPrice: round4(entryPrice + pm.targetR * riskPerShare),
            initialQuantity: quantity,
            remainingQuantity: quantity,
            initialRiskCash,
            allocatedCapital,
            partialTaken: false,
            partialPnl: 0,
            partialExitPrice: null,
            partialExitDate: null,
            pyramided: false,
            pyramidQuantity: 0,
            pyramidEntryPrice: null,
            pendingSma20ExitNextOpen: false,
            maxHigh: barHigh,
            minLow: barLow,
            holdingSessions: 1
          });
        }
      }
      pendingEntries.clear();

      // 2. Gerenciar posições abertas no pregão de hoje (candle a candle, conservador)
      for (const [sym, pos] of Array.from(openPositions.entries())) {
        const asset = preparedBySymbol.get(sym);
        if (!asset) continue;
        const barIdx = asset.dateIndex.get(today);
        if (barIdx == null) continue;
        const bar = asset.candles[barIdx];
        const o = Number(bar.open);
        const h = Number(bar.high);
        const l = Number(bar.low);
        const c = Number(bar.close);
        const sma20Now = asset.indicators.sma20[barIdx];
        const isEntryDay = today === pos.entryDate;

        if (!isEntryDay) pos.holdingSessions += 1;
        if (Number.isFinite(h) && h > pos.maxHigh) pos.maxHigh = h;
        if (Number.isFinite(l) && l < pos.minLow) pos.minLow = l;

        let closedNow = false;
        let exitPrice = null;
        let exitReason = null;
        let avoidedLossAmount = 0;

        // 2A. Se o fechamento de D-1 perdeu a SMA 20 na condução do runner, encerra na abertura de hoje (T+1)
        if (!isEntryDay && pos.pendingSma20ExitNextOpen) {
          exitPrice = round4(o * (1 - slippageFactor));
          exitReason = EXIT_MECHANISMS.SMA20_CONDUCTION;
          closedNow = true;
        }

        // 2B. Precedência conservadora: verifica STOP primeiro
        if (!closedNow) {
          const hitGapStop = !isEntryDay && o <= pos.currentStop;
          const hitIntradayStop = l <= pos.currentStop && (!isEntryDay || o <= pos.entryPrice);
          if (hitGapStop || hitIntradayStop) {
            const rawExit = hitGapStop ? o : pos.currentStop;
            exitPrice = round4(rawExit * (1 - slippageFactor));
            exitReason = pos.partialTaken ? EXIT_MECHANISMS.BREAKEVEN_STOP : EXIT_MECHANISMS.TECHNICAL_STOP;
            closedNow = true;
          }
        }

        // 2C. Piramidagem em +1R (somente política PYRAMID_1R_2R)
        if (!closedNow && pm.pyramid && !pos.pyramided) {
          const pyrLevel = pos.entryPrice + (pm.pyramidAddAtR || 1.0) * pos.riskPerShare;
          if (h >= pyrLevel) {
            const pyrPrice = (!isEntryDay && o > pyrLevel) ? o : pyrLevel;
            pos.pyramided = true;
            pos.pyramidQuantity = pos.initialQuantity;
            pos.pyramidEntryPrice = round4(pyrPrice * (1 + slippageFactor));
            pos.pyramidEntryDate = today;
            pos.remainingQuantity += pos.pyramidQuantity;
          }
        }

        // 2D. Alvo / Realização Parcial
        if (!closedNow && h >= pos.targetPrice) {
          const rawTargetFill = (!isEntryDay && o >= pos.targetPrice) ? o : pos.targetPrice;
          const fillPrice = round4(rawTargetFill * (1 - slippageFactor));

          if (pm.partialPct > 0 && !pos.partialTaken) {
            const partialQty = Math.max(1, Math.round(pos.remainingQuantity * pm.partialPct));
            const runnerQty = Math.max(0, pos.remainingQuantity - partialQty);
            pos.partialTaken = true;
            pos.partialExitPrice = fillPrice;
            pos.partialExitDate = today;
            pos.partialPnl += (fillPrice - pos.entryPrice) * partialQty;
            pos.remainingQuantity = runnerQty;
            pos.currentStop = pos.entryPrice; // Move stop para breakeven após parcial
            if (runnerQty === 0) {
              exitPrice = fillPrice;
              exitReason = EXIT_MECHANISMS.TARGET_REACHED;
              closedNow = true;
            }
          } else {
            exitPrice = fillPrice;
            exitReason = EXIT_MECHANISMS.TARGET_REACHED;
            closedNow = true;
          }
        }

        // 2E. Proteção Independente contra Eventos Extremos (saída preventiva na véspera)
        if (!closedNow && extremeEventToday) {
          exitPrice = round4(c * (1 - slippageFactor));
          exitReason = EXIT_MECHANISMS.EXTREME_EVENT_EXIT;
          closedNow = true;
          // Estimativa contrafactual do pregão do evento (comparação com fechamento do próximo pregão)
          const nextBar = asset.candles[barIdx + 1];
          if (nextBar && Number.isFinite(Number(nextBar.close))) {
            const nextClose = Number(nextBar.close);
            avoidedLossAmount = round2((exitPrice - nextClose) * pos.remainingQuantity);
          }
        }

        // 2F. Condução do runner pela SMA 20 (regra baseada em fechamento → executa na abertura do próximo pregão)
        if (!closedNow && pos.partialTaken && pm.conductionMa === 'SMA_20' && Number.isFinite(sma20Now)) {
          if (c < sma20Now) {
            pos.pendingSma20ExitNextOpen = true;
          }
        }

        // 2G. Fim do período histórico do backtest
        if (!closedNow && isLastDay) {
          exitPrice = round4(c * (1 - slippageFactor));
          exitReason = EXIT_MECHANISMS.END_OF_PERIOD;
          closedNow = true;
        }

        if (closedNow) {
          let remainingPnl = 0;
          if (pos.pyramided && pos.pyramidQuantity > 0) {
            const baseQty = Math.max(0, pos.remainingQuantity - pos.pyramidQuantity);
            remainingPnl = ((exitPrice - pos.entryPrice) * baseQty) + ((exitPrice - pos.pyramidEntryPrice) * pos.pyramidQuantity);
          } else {
            remainingPnl = (exitPrice - pos.entryPrice) * pos.remainingQuantity;
          }
          const grossPnl = round2(pos.partialPnl + remainingPnl);
          const totalCosts = round2(simConfig.costsPerTrade * 2);
          const netPnl = round2(grossPnl - totalCosts);
          const rMultiple = pos.initialRiskCash > 0 ? round2(netPnl / pos.initialRiskCash) : 0;
          const returnPct = pos.allocatedCapital > 0 ? round2((netPnl / pos.allocatedCapital) * 100) : 0;
          const maePct = pos.entryPrice > 0 ? round2(((pos.minLow - pos.entryPrice) / pos.entryPrice) * 100) : 0;
          const mfePct = pos.entryPrice > 0 ? round2(((pos.maxHigh - pos.entryPrice) / pos.entryPrice) * 100) : 0;
          const maeR = pos.riskPerShare > 0 ? round2((pos.minLow - pos.entryPrice) / pos.riskPerShare) : 0;
          const mfeR = pos.riskPerShare > 0 ? round2((pos.maxHigh - pos.entryPrice) / pos.riskPerShare) : 0;

          equity = round2(Math.max(100, equity + netPnl));

          const chartStartIdx = Math.max(0, (pos.signalBarIndex != null ? pos.signalBarIndex : pos.entryBarIndex) - 26);
          const chartEndIdx = Math.min(asset.candles.length - 1, barIdx + 8);
          const chartCandles = [];
          for (let ci = chartStartIdx; ci <= chartEndIdx; ci++) {
            const cc = asset.candles[ci];
            if (!cc) continue;
            chartCandles.push({
              time: getCandleDate(cc),
              open: round4(Number(cc.open)),
              high: round4(Number(cc.high)),
              low: round4(Number(cc.low)),
              close: round4(Number(cc.close)),
              sma200: Number.isFinite(asset.indicators.sma200[ci]) ? round4(asset.indicators.sma200[ci]) : null,
              sma20: Number.isFinite(asset.indicators.sma20[ci]) ? round4(asset.indicators.sma20[ci]) : null,
              keltnerUpper: Number.isFinite(asset.indicators.keltnerUpper[ci]) ? round4(asset.indicators.keltnerUpper[ci]) : null,
              keltnerLower: Number.isFinite(asset.indicators.keltnerLower[ci]) ? round4(asset.indicators.keltnerLower[ci]) : null
            });
          }

          closedTrades.push({
            id: pos.id,
            symbol: pos.symbol,
            companyName: pos.companyName,
            sector: pos.sector,
            methodology: METHODOLOGY_ID,
            frameworkId: simConfig.framework.id,
            frameworkVersion: simConfig.framework.version,
            scenarioId: pos.scenarioId,
            scenarioName: pos.scenarioName,
            positionPolicy: pm.id,
            triggerName: pos.triggerName,
            triggerCode: pos.triggerCode,
            signalDate: pos.signalDate,
            entryDate: pos.entryDate,
            exitDate: today,
            holdingSessions: pos.holdingSessions,
            entryPrice: pos.entryPrice,
            executedEntryPrice: pos.entryPrice,
            exitPrice,
            executedExitPrice: exitPrice,
            stopPrice: pos.stopPrice,
            targetPrice: pos.targetPrice,
            quantity: pos.initialQuantity,
            sharesQuantity: pos.initialQuantity,
            allocatedCapital: round2(pos.allocatedCapital),
            initialRiskCash: round2(pos.initialRiskCash),
            grossPnl,
            netPnl,
            returnPct,
            rMultiple,
            resultR: rMultiple,
            maePct,
            mfePct,
            maeR,
            mfeR,
            exitReason,
            partialTaken: pos.partialTaken,
            partialExitDate: pos.partialExitDate || null,
            partialExitPrice: pos.partialExitPrice || null,
            pyramided: pos.pyramided,
            pyramidEntryDate: pos.pyramidEntryDate || null,
            pyramidEntryPrice: pos.pyramidEntryPrice || null,
            marketRegime: pos.marketRegime,
            entryMarketCycleRegime: pos.entryMarketCycleRegime || null,
            cycleExposureFactor: pos.cycleExposureFactor ?? 1,
            structuralValidation: pos.structuralValidation || null,
            indicatorsAtSignal: pos.indicatorsAtSignal,
            chartCandles,
            avoidedLossAmount,
            avoidedLossR: pos.initialRiskCash > 0 ? round2(avoidedLossAmount / pos.initialRiskCash) : 0,
            extremeEvent: extremeEventToday ? {
              name: extremeEventToday.name || extremeEventToday.title || 'Evento Extremo',
              date: toIsoDate(extremeEventToday.date || extremeEventToday.eventDate)
            } : null
          });

          openPositions.delete(sym);
        }
      }

      // 3. Registrar curva diária, exposição e drawdown
      if (openPositions.size > 0) {
        daysWithExposure += 1;
        let allocToday = 0;
        for (const p of openPositions.values()) allocToday += p.allocatedCapital;
        totalAllocatedRatioSum += equity > 0 ? Math.min(100, (allocToday / equity) * 100) : 0;
      }
      if (equity > peakEquity) peakEquity = equity;
      const ddAmt = Math.max(0, peakEquity - equity);
      const ddPct = peakEquity > 0 ? (ddAmt / peakEquity) * 100 : 0;
      if (ddAmt > maxDrawdownAmount) maxDrawdownAmount = ddAmt;
      if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;

      equityCurve.push({
        date: today,
        equity: round2(equity),
        drawdownPct: round2(ddPct),
        openPositions: openPositions.size
      });

      // 4. Avaliar novos sinais no fechamento de hoje para execução no pregão seguinte (T+1)
      if (!isLastDay && !extremeEventToday && (!simConfig.maxTradesCap || (closedTrades.length + openPositions.size) < simConfig.maxTradesCap)) {
        for (const [sym, asset] of preparedBySymbol.entries()) {
          if (openPositions.has(sym)) continue;
          const barIdx = asset.dateIndex.get(today);
          if (barIdx == null) continue;
          const sig = evaluateScenarioSignalAt(asset.candles, barIdx, asset.indicators, simConfig, (ev) => {
            if (ev && ev.blocked && ev.structural) {
              structuralAudit.blockedByStructure += 1;
              for (const reason of (ev.structural.blockedReasons || [])) {
                if (Object.prototype.hasOwnProperty.call(structuralAudit.blockedBreakdown, reason.code)) {
                  structuralAudit.blockedBreakdown[reason.code] += 1;
                }
              }
            } else if (ev && !ev.blocked) {
              structuralAudit.approvedSignals += 1;
            }
          });
          if (sig) {
            const entryMarketCycleRegime = cycleRegimeLookup ? cycleRegimeLookup(today) : null;
            let exposureFactor = 1;
            if (cycleApplyPolicy && entryMarketCycleRegime) {
              const regimeAction = String(cyclePolicy[entryMarketCycleRegime] || 'ALLOW').toUpperCase();
              const regimeNames = {
                UP: 'Alta (Tendência)',
                SIDEWAYS: 'Lateral (Consolidação)',
                DOWN: 'Baixa (Correção)',
                INSUFFICIENT_DATA: 'Sem Classificação'
              };
              const rLabel = regimeNames[entryMarketCycleRegime] || entryMarketCycleRegime;
              if (regimeAction === 'BLOCK') {
                if (cycleOnDecision) {
                  cycleOnDecision({
                    status: 'BLOCKED',
                    symbol: sym,
                    signalDate: today,
                    regime: entryMarketCycleRegime,
                    exposureFactor: 0,
                    reason: `Nova entrada bloqueada pela política no regime ${rLabel}.`
                  });
                }
                continue;
              }
              if (regimeAction === 'REDUCE') {
                exposureFactor = cycleReduceFactor;
                if (cycleOnDecision) {
                  cycleOnDecision({
                    status: 'REDUCED',
                    symbol: sym,
                    signalDate: today,
                    regime: entryMarketCycleRegime,
                    exposureFactor,
                    reason: `Exposição reduzida para ${Math.round(exposureFactor * 100)}% no regime ${rLabel}.`
                  });
                }
              } else if (cycleOnDecision) {
                cycleOnDecision({
                  status: 'ACCEPTED',
                  symbol: sym,
                  signalDate: today,
                  regime: entryMarketCycleRegime,
                  exposureFactor: 1,
                  reason: `Entrada permitida integralmente no regime ${rLabel}.`
                });
              }
            }
            pendingEntries.set(sym, {
              ...sig,
              signalDate: today,
              signalBarIndex: barIdx,
              marketRegime: classifyMarketRegimeAt(asset.candles, barIdx, asset.indicators.sma200, asset.indicators.sma20),
              entryMarketCycleRegime,
              exposureFactor
            });
          }
        }
      }
    }

    const metrics = computeMetrics(closedTrades, {
      initialCapital: simConfig.initialCapital,
      finalEquity: equity,
      maxDrawdownAmount,
      maxDrawdownPct,
      totalSessions: activeDates.length,
      daysWithExposure,
      totalAllocatedRatioSum
    });

    const exitBreakdownTable = buildExitBreakdownTable(closedTrades, metrics.netProfit, pm);
    const regimeBreakdown = buildRegimeBreakdown(closedTrades);

    return {
      methodology: METHODOLOGY_ID,
      engineVersion: ENGINE_VERSION,
      simulatorVersion: ENGINE_VERSION,
      executedAt: new Date().toISOString(),
      metadata: {
        methodology: METHODOLOGY_ID,
        engineVersion: ENGINE_VERSION,
        framework: simConfig.framework,
        scenario: simConfig.scenario,
        positionManagement: simConfig.positionManagement,
        config: simConfig,
        structuralAudit,
        period: {
          label: simConfig.period,
          startDate: windowStart,
          endDate: windowEnd,
          tradingSessions: activeDates.length
        },
        universe: simConfig.universe,
        market: simConfig.market,
        symbolsEvaluated: preparedBySymbol.size
      },
      metrics,
      exitBreakdownTable,
      regimeBreakdown,
      trades: closedTrades,
      equityCurve
    };
  }

  function computeMetrics(trades, ctx) {
    const totalTrades = trades.length;
    const winners = trades.filter(t => t.netPnl > 0);
    const losers = trades.filter(t => t.netPnl < 0);
    const winningTrades = winners.length;
    const losingTrades = losers.length;

    const totalGrossProfit = round2(winners.reduce((a, t) => a + t.netPnl, 0));
    const totalGrossLoss = round2(Math.abs(losers.reduce((a, t) => a + t.netPnl, 0)));
    const netProfit = round2(trades.reduce((a, t) => a + t.netPnl, 0));
    const winRatePct = totalTrades > 0 ? round2((winningTrades / totalTrades) * 100) : 0;
    const lossRatePct = totalTrades > 0 ? round2((losingTrades / totalTrades) * 100) : 0;

    const avgWinAmount = winningTrades > 0 ? round2(totalGrossProfit / winningTrades) : 0;
    const avgLossAmount = losingTrades > 0 ? round2(totalGrossLoss / losingTrades) : 0;
    const avgWinPct = winningTrades > 0 ? round2(winners.reduce((a, t) => a + t.returnPct, 0) / winningTrades) : 0;
    const avgLossPct = losingTrades > 0 ? round2(losers.reduce((a, t) => a + t.returnPct, 0) / losingTrades) : 0;
    const payoffRatio = avgLossAmount > 0 ? round2(avgWinAmount / avgLossAmount) : (avgWinAmount > 0 ? 99.99 : 0);
    const profitFactor = totalGrossLoss > 0 ? round2(totalGrossProfit / totalGrossLoss) : (totalGrossProfit > 0 ? 99.99 : 0);

    const expectancyAmount = totalTrades > 0 ? round2(netProfit / totalTrades) : 0;
    const expectancyPct = totalTrades > 0 ? round2(trades.reduce((a, t) => a + t.returnPct, 0) / totalTrades) : 0;
    const rValues = trades.map(t => Number(t.rMultiple || 0));
    const totalR = round2(rValues.reduce((a, r) => a + r, 0));
    const expectancyR = totalTrades > 0 ? round4(totalR / totalTrades) : 0;

    // SQN (Van Tharp): sqrt(min(N, 100)) * mean(R) / stdev(R)
    let sqnValue = null;
    let sqnStdDev = null;
    if (totalTrades >= 2) {
      const meanR = totalR / totalTrades;
      const variance = rValues.reduce((acc, r) => acc + Math.pow(r - meanR, 2), 0) / (totalTrades - 1);
      const sd = Math.sqrt(variance);
      sqnStdDev = round4(sd);
      if (sd > 0) {
        sqnValue = round2((Math.sqrt(Math.min(totalTrades, 100)) * meanR) / sd);
      }
    }
    const sqnClassification = classifySqn(sqnValue, totalTrades);

    let maxConsecutiveWins = 0;
    let maxConsecutiveLosses = 0;
    let curW = 0;
    let curL = 0;
    for (const t of trades) {
      if (t.netPnl > 0) { curW++; curL = 0; if (curW > maxConsecutiveWins) maxConsecutiveWins = curW; }
      else if (t.netPnl < 0) { curL++; curW = 0; if (curL > maxConsecutiveLosses) maxConsecutiveLosses = curL; }
      else { curW = 0; curL = 0; }
    }

    const totalHolding = trades.reduce((a, t) => a + (t.holdingSessions || 1), 0);
    const avgHoldingSessions = totalTrades > 0 ? round2(totalHolding / totalTrades) : 0;
    const avgMaePct = totalTrades > 0 ? round2(trades.reduce((a, t) => a + t.maePct, 0) / totalTrades) : 0;
    const maxMaePct = totalTrades > 0 ? round2(Math.min(...trades.map(t => t.maePct))) : 0;
    const avgMfePct = totalTrades > 0 ? round2(trades.reduce((a, t) => a + t.mfePct, 0) / totalTrades) : 0;
    const maxMfePct = totalTrades > 0 ? round2(Math.max(...trades.map(t => t.mfePct))) : 0;

    const months = Math.max(1, (ctx.totalSessions || 21) / 21);
    const tradesPerMonth = round2(totalTrades / months);
    const exposurePct = ctx.totalSessions > 0 ? round2((ctx.daysWithExposure / ctx.totalSessions) * 100) : 0;
    const avgCapitalAllocatedPct = ctx.daysWithExposure > 0 ? round2(ctx.totalAllocatedRatioSum / ctx.daysWithExposure) : 0;
    const totalReturnPct = ctx.initialCapital > 0 ? round2((netProfit / ctx.initialCapital) * 100) : 0;
    const returnPerCapitalDayPct = totalHolding > 0 ? round4(totalReturnPct / totalHolding) : 0;

    // Proteção contra Eventos Extremos (mecanismo independente)
    const extremeTrades = trades.filter(t => t.exitReason === EXIT_MECHANISMS.EXTREME_EVENT_EXIT);
    const extremeFinancialResult = round2(extremeTrades.reduce((a, t) => a + t.netPnl, 0));
    const extremeAvoidedFinancial = round2(extremeTrades.reduce((a, t) => a + (t.avoidedLossAmount || 0), 0));
    const extremeTotalR = round2(extremeTrades.reduce((a, t) => a + (t.rMultiple || 0), 0));
    const extremeAvoidedR = round2(extremeTrades.reduce((a, t) => a + (t.avoidedLossR || 0), 0));

    return {
      totalTrades,
      openTradesCount: 0,
      winningTrades,
      losingTrades,
      winRatePct,
      lossRatePct,
      totalGrossProfit,
      totalGrossLoss,
      netProfit,
      totalReturnPct,
      avgWinAmount,
      avgLossAmount,
      avgWinPct,
      avgLossPct,
      payoffRatio,
      winLossRatioAmount: payoffRatio,
      profitFactor,
      expectancyAmount,
      expectancyPct,
      expectancyR,
      totalR,
      sqn: sqnValue,
      sqnFormatted: sqnValue !== null ? sqnValue.toFixed(2).replace('.', ',') : 'Indisponível',
      sqnAnalytics: {
        sqn: sqnValue,
        sqnFormatted: sqnValue !== null ? sqnValue.toFixed(2).replace('.', ',') : 'Indisponível',
        expectancy: expectancyR,
        expectancyFormatted: `${expectancyR >= 0 ? '+' : ''}${expectancyR.toFixed(2).replace('.', ',')}R`,
        standardDeviation: sqnStdDev,
        standardDeviationFormatted: sqnStdDev !== null ? sqnStdDev.toFixed(2).replace('.', ',') : 'Indisponível',
        sampleSize: totalTrades,
        classification: sqnClassification,
        significance: {
          note: totalTrades < MIN_SAMPLE_SIZE
            ? `Amostra reduzida (${totalTrades} trades). Interprete o SQN com cautela estatística.`
            : `Calculado sobre ${totalTrades} trades usando o risco técnico real (1R) definido pelo stop de cada operação no Método Ouro.`
        }
      },
      maxDrawdownAmount: round2(ctx.maxDrawdownAmount),
      maxDrawdownPct: round2(ctx.maxDrawdownPct),
      avgHoldingSessions,
      totalCapitalDays: totalHolding,
      maxConsecutiveLosses,
      maxConsecutiveWins,
      avgMaePct,
      maxMaePct,
      avgMfePct,
      maxMfePct,
      tradesPerMonth,
      exposurePct,
      avgCapitalAllocatedPct,
      returnPerCapitalDayPct,
      sampleSizeAlert: totalTrades < MIN_SAMPLE_SIZE,
      extremeEventStats: {
        count: extremeTrades.length,
        totalR: extremeTotalR,
        totalRFormatted: `${extremeTotalR >= 0 ? '+' : ''}${extremeTotalR.toFixed(2).replace('.', ',')}R`,
        avoidedImpactR: extremeAvoidedR,
        avoidedImpactRFormatted: `${extremeAvoidedR >= 0 ? '+' : ''}${extremeAvoidedR.toFixed(2).replace('.', ',')}R`,
        strategyImpactR: extremeAvoidedR,
        strategyImpactRFormatted: `${extremeAvoidedR >= 0 ? '+' : ''}${extremeAvoidedR.toFixed(2).replace('.', ',')}R`,
        financialResult: extremeFinancialResult,
        avoidedFinancial: extremeAvoidedFinancial,
        trades: extremeTrades
      }
    };
  }

  function classifySqn(sqn, n) {
    if (sqn === null || n < 2) {
      return { key: 'UNCLASSIFIED', label: 'Amostra insuficiente', badgeClass: 'sqn-badge-unclassified' };
    }
    if (sqn >= 5.0) return { key: 'SUPERB', label: 'Excepcional (≥ 5,0)', badgeClass: 'sqn-badge-superb' };
    if (sqn >= 3.0) return { key: 'EXCELLENT', label: 'Excelente (3,0 – 4,99)', badgeClass: 'sqn-badge-excellent' };
    if (sqn >= 2.5) return { key: 'GOOD', label: 'Bom (2,5 – 2,99)', badgeClass: 'sqn-badge-good' };
    if (sqn >= 1.6) return { key: 'AVERAGE', label: 'Mediano (1,6 – 2,49)', badgeClass: 'sqn-badge-average' };
    return { key: 'POOR', label: 'Abaixo da Média (< 1,6)', badgeClass: 'sqn-badge-poor' };
  }

  /**
   * Atribuição financeira por Mecanismo Real de Encerramento do Método Ouro.
   * Derivada exclusivamente dos eventos reais de alvo, condução SMA 20, stop técnico e proteção de eventos extremos.
   */
  function buildExitBreakdownTable(trades, totalNetProfit, pm) {
    const defs = [
      {
        key: EXIT_MECHANISMS.TARGET_REACHED,
        code: 'ALVO',
        label: `Alvo de Gestão (${pm.shortLabel})`,
        desc: 'Encerramento no alvo financeiro definido pela política de gestão de posição.'
      },
      {
        key: EXIT_MECHANISMS.SMA20_CONDUCTION,
        code: 'SMA20',
        label: 'Condução pela SMA 20',
        desc: 'Encerramento do runner após fechamento abaixo da SMA 20 (tracking do Método Ouro), executado na abertura T+1.',
        onlyWhenRelevant: true
      },
      {
        key: EXIT_MECHANISMS.TECHNICAL_STOP,
        code: 'STOP',
        label: 'Stop Técnico de Proteção',
        desc: 'Encerramento por violação do stop técnico estrutural do padrão (precedência conservadora OHLC).'
      },
      {
        key: EXIT_MECHANISMS.BREAKEVEN_STOP,
        code: 'B/E',
        label: 'Stop no Breakeven (Pós-Parcial)',
        desc: 'Encerramento do lote remanescente no ponto de entrada após realização parcial.',
        onlyWhenRelevant: true
      },
      {
        key: EXIT_MECHANISMS.EXTREME_EVENT_EXIT,
        code: 'PROT',
        label: 'Saída Preventiva (Evento Extremo)',
        desc: 'Mecanismo independente de proteção: encerramento na véspera de evento extremo monitorado.'
      },
      {
        key: EXIT_MECHANISMS.END_OF_PERIOD,
        code: 'FIM',
        label: 'Encerramento no Fim do Período',
        desc: 'Posição ainda aberta no último pregão da janela histórica avaliada.',
        onlyWhenRelevant: true
      }
    ];

    const denom = Math.abs(totalNetProfit) > 0.01 ? Math.abs(totalNetProfit) : null;

    return defs
      .map(def => {
        const subset = trades.filter(t => t.exitReason === def.key);
        if (def.onlyWhenRelevant && subset.length === 0 && !(def.key === EXIT_MECHANISMS.SMA20_CONDUCTION && pm.conductionMa === 'SMA_20')) {
          return null;
        }
        const count = subset.length;
        const wins = subset.filter(t => t.netPnl > 0).length;
        const netPnL = round2(subset.reduce((a, t) => a + t.netPnl, 0));
        const totalR = round2(subset.reduce((a, t) => a + (t.rMultiple || 0), 0));
        const avgHoldingSessions = count > 0 ? round2(subset.reduce((a, t) => a + t.holdingSessions, 0) / count) : 0;
        const avgReturnPct = count > 0 ? round2(subset.reduce((a, t) => a + t.returnPct, 0) / count) : 0;
        const winRate = count > 0 ? round2((wins / count) * 100) : 0;
        const contribPct = denom ? round2((netPnL / denom) * 100) : 0;
        return {
          key: def.key,
          code: def.code,
          label: def.label,
          desc: def.desc,
          count,
          winRate,
          avgHoldingSessions,
          avgReturnPct,
          totalR,
          netPnL,
          contribPct
        };
      })
      .filter(Boolean);
  }

  function buildRegimeBreakdown(trades) {
    const regimes = [
      { id: 'BULL', label: 'Bull Market (SMA 200 Ascendente)' },
      { id: 'SIDEWAYS', label: 'Sideways Market (Lateral / Transição)' },
      { id: 'CORRECTION', label: 'Correction (Abaixo da SMA 200)' }
    ];
    return regimes.map(r => {
      const list = trades.filter(t => t.marketRegime === r.id);
      const count = list.length;
      const wins = list.filter(t => t.netPnl > 0).length;
      const netProfit = round2(list.reduce((a, t) => a + t.netPnl, 0));
      const grossWin = list.filter(t => t.netPnl > 0).reduce((a, t) => a + t.netPnl, 0);
      const grossLoss = Math.abs(list.filter(t => t.netPnl < 0).reduce((a, t) => a + t.netPnl, 0));
      return {
        regime: r.id,
        label: r.label,
        tradesCount: count,
        winRatePct: count > 0 ? round2((wins / count) * 100) : 0,
        avgReturnPct: count > 0 ? round2(list.reduce((a, t) => a + t.returnPct, 0) / count) : 0,
        profitFactor: grossLoss > 0 ? round2(grossWin / grossLoss) : (grossWin > 0 ? 99.99 : 0),
        netProfit
      };
    });
  }

  /**
   * Compara Cenário 01 (Contração e Retomada) vs Cenário 02 (Rompimento e Expansão)
   * de forma 100% independente sob a MESMA versão do Framework Método Ouro, período, universo, capital e gestão.
   */
  function compareScenarios(candlesMap, rawConfig = {}) {
    const shared = { ...rawConfig };
    const c1 = simulateUniverse(candlesMap, { ...shared, scenarioId: SCENARIO_IDS.CONTRACAO_RETOMADA });
    const c2 = simulateUniverse(candlesMap, { ...shared, scenarioId: SCENARIO_IDS.ROMPIMENTO_EXPANSAO });

    const fmtMoney = (v) => `${v >= 0 ? '+ ' : '- '}R$ ${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const fmtPct = (v, signed = false) => `${signed && v >= 0 ? '+' : ''}${Number(v || 0).toFixed(2).replace('.', ',')}%`;
    const m1 = c1.metrics;
    const m2 = c2.metrics;

    const comparisonRows = [
      { label: 'Total de Trades', c1Value: String(m1.totalTrades), c2Value: String(m2.totalTrades) },
      { label: 'Winners (Vencedores)', c1Value: String(m1.winningTrades), c2Value: String(m2.winningTrades) },
      { label: 'Losers (Perdedores)', c1Value: String(m1.losingTrades), c2Value: String(m2.losingTrades) },
      { label: 'Win Rate (%)', c1Value: m1.totalTrades ? fmtPct(m1.winRatePct) : '—', c2Value: m2.totalTrades ? fmtPct(m2.winRatePct) : '—' },
      { label: 'Ganho Médio', c1Value: m1.winningTrades ? fmtMoney(m1.avgWinAmount) : '—', c2Value: m2.winningTrades ? fmtMoney(m2.avgWinAmount) : '—' },
      { label: 'Perda Média', c1Value: m1.losingTrades ? fmtMoney(-m1.avgLossAmount) : '—', c2Value: m2.losingTrades ? fmtMoney(-m2.avgLossAmount) : '—' },
      { label: 'Razão Ganho/Perda (Payoff)', c1Value: m1.totalTrades ? `${m1.payoffRatio.toFixed(2).replace('.', ',')}x` : '—', c2Value: m2.totalTrades ? `${m2.payoffRatio.toFixed(2).replace('.', ',')}x` : '—' },
      { label: 'Profit Factor', c1Value: m1.totalTrades ? m1.profitFactor.toFixed(2).replace('.', ',') : '—', c2Value: m2.totalTrades ? m2.profitFactor.toFixed(2).replace('.', ',') : '—' },
      { label: 'Expectativa por Trade', c1Value: m1.totalTrades ? `${fmtMoney(m1.expectancyAmount)} (${m1.expectancyR >= 0 ? '+' : ''}${m1.expectancyR.toFixed(2)}R)` : '—', c2Value: m2.totalTrades ? `${fmtMoney(m2.expectancyAmount)} (${m2.expectancyR >= 0 ? '+' : ''}${m2.expectancyR.toFixed(2)}R)` : '—' },
      { label: 'SQN (System Quality Number)', c1Value: m1.sqnFormatted, c2Value: m2.sqnFormatted },
      { label: 'Drawdown Máximo', c1Value: m1.totalTrades ? `-${fmtPct(m1.maxDrawdownPct)}` : '—', c2Value: m2.totalTrades ? `-${fmtPct(m2.maxDrawdownPct)}` : '—' },
      { label: 'Retorno Total (%)', c1Value: m1.totalTrades ? fmtPct(m1.totalReturnPct, true) : '—', c2Value: m2.totalTrades ? fmtPct(m2.totalReturnPct, true) : '—' },
      { label: 'Tempo Médio em Operação', c1Value: m1.totalTrades ? `${m1.avgHoldingSessions.toFixed(1).replace('.', ',')} pregões` : '—', c2Value: m2.totalTrades ? `${m2.avgHoldingSessions.toFixed(1).replace('.', ',')} pregões` : '—' },
      { label: 'Máx. Perdas Consecutivas', c1Value: String(m1.maxConsecutiveLosses), c2Value: String(m2.maxConsecutiveLosses) },
      { label: 'Máx. Ganhos Consecutivos', c1Value: String(m1.maxConsecutiveWins), c2Value: String(m2.maxConsecutiveWins) },
      { label: 'MAE Médio (%)', c1Value: m1.totalTrades ? fmtPct(m1.avgMaePct) : '—', c2Value: m2.totalTrades ? fmtPct(m2.avgMaePct) : '—' },
      { label: 'MFE Médio (%)', c1Value: m1.totalTrades ? fmtPct(m1.avgMfePct, true) : '—', c2Value: m2.totalTrades ? fmtPct(m2.avgMfePct, true) : '—' },
      { label: 'Frequência (Trades/Mês)', c1Value: m1.totalTrades ? `${m1.tradesPerMonth.toFixed(1).replace('.', ',')} / mês` : '—', c2Value: m2.totalTrades ? `${m2.tradesPerMonth.toFixed(1).replace('.', ',')} / mês` : '—' },
      { label: 'Exposição no Tempo (%)', c1Value: m1.totalTrades ? fmtPct(m1.exposurePct) : '—', c2Value: m2.totalTrades ? fmtPct(m2.exposurePct) : '—' },
      { label: 'Retorno por Capital-Dia', c1Value: m1.totalTrades ? `${m1.returnPerCapitalDayPct.toFixed(4).replace('.', ',')}%` : '—', c2Value: m2.totalTrades ? `${m2.returnPerCapitalDayPct.toFixed(4).replace('.', ',')}%` : '—' }
    ];

    const regimeComparison = ['BULL', 'SIDEWAYS', 'CORRECTION'].map((rid, idx) => {
      const r1 = c1.regimeBreakdown[idx] || { label: rid, tradesCount: 0, winRatePct: 0, netProfit: 0 };
      const r2 = c2.regimeBreakdown[idx] || { label: rid, tradesCount: 0, winRatePct: 0, netProfit: 0 };
      return {
        regime: rid,
        label: r1.label,
        cenario01: { tradesCount: r1.tradesCount, winRatePct: r1.winRatePct, netProfit: r1.netProfit },
        cenario02: { tradesCount: r2.tradesCount, winRatePct: r2.winRatePct, netProfit: r2.netProfit }
      };
    });

    return {
      methodology: METHODOLOGY_ID,
      engineVersion: ENGINE_VERSION,
      framework: c1.metadata.framework,
      positionManagement: c1.metadata.positionManagement,
      period: c1.metadata.period,
      universe: c1.metadata.universe,
      initialCapital: c1.metadata.config.initialCapital,
      cenario01: c1,
      cenario02: c2,
      comparisonRows,
      regimeComparison
    };
  }

  return Object.freeze({
    ENGINE_VERSION,
    METHODOLOGY_ID,
    MIN_SAMPLE_SIZE,
    SCENARIO_IDS,
    SCENARIO_02_TRIGGER_DETECTORS,
    STRUCTURAL_BLOCK_REASONS,
    EXIT_MECHANISMS,
    POSITION_POLICIES,
    DEFAULT_FRAMEWORK_PARAMS,
    normalizeScenarioId,
    normalizePolicyId,
    buildFrameworkConfig,
    buildScenarioConfig,
    buildPositionManagementConfig,
    buildSimulationConfig,
    calculateSma,
    calculateKeltner,
    calculateSlowStochastic,
    isSmaAscending,
    validateGoldenMethodStructureAt,
    evaluateScenarioSignalAt,
    simulateUniverse,
    compareScenarios
  });
});
