/**
 * Healthy Trend Trader — Technical Analysis Unified Configuration Model
 *
 * FONTE ÚNICA DA METODOLOGIA TÉCNICA GLOBAL:
 * 1. Média Móvel Curta / Tracking: SMA 20 (Média Móvel Simples de 20 períodos).
 * 2. Média Móvel Estrutural: SMA 200 (Média Móvel Simples de 200 períodos).
 * 3. Oscilador Oficial: Estocástico Lento (8 períodos, suavização SMA 3 de %K e SMA 3 de %D).
 *
 * REGRA MANDATÓRIA:
 * Utilizar estritamente SMA (Média Móvel Simples), NUNCA EMA.
 * Sem configurações divergentes entre módulos, índices, ativos ou estratégias.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TechnicalAnalysisConfig = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TIMEFRAME = 'Diário';

  const SHORT_SMA_PERIOD = 20;
  const TRACKING_SMA_PERIOD = 20;
  const LONG_SMA_PERIOD = 200;
  const STRUCTURE_SMA_PERIOD = LONG_SMA_PERIOD;

  const KELTNER_PERIOD = TRACKING_SMA_PERIOD;
  const KELTNER_ATR_PERIOD = 20;
  const KELTNER_MULTIPLIER = 2.0;

  const STOCHASTIC_PERIOD = 8;
  const STOCHASTIC_SMOOTH_K = 3;
  const STOCHASTIC_SMOOTH_D = 3;
  const STOCHASTIC_OVERSOLD_THRESHOLD = 20;
  const STOCHASTIC_OVERBOUGHT_THRESHOLD = 80;

  const MOVING_AVERAGES = Object.freeze({
    short: Object.freeze({
      type: 'SMA',
      period: SHORT_SMA_PERIOD,
      label: 'SMA 20',
      shortLabel: 'Média 20',
      fullName: 'Média Móvel Simples de 20 períodos',
      color: '#10b981', // Verde / Emerald
      lineWidth: 2
    }),
    tracking: Object.freeze({
      type: 'SMA',
      period: TRACKING_SMA_PERIOD,
      role: 'Tracking',
      label: 'SMA 20',
      shortLabel: 'Média 20',
      fullName: 'Média Móvel Simples de 20 períodos (Tracking / Linha Central Keltner)',
      color: '#16a34a',
      lineWidth: 2
    }),
    long: Object.freeze({
      type: 'SMA',
      period: LONG_SMA_PERIOD,
      role: 'Estrutura',
      label: 'SMA 200',
      shortLabel: 'Média 200',
      fullName: 'Média Móvel Simples de 200 períodos',
      color: '#ef4444', // Laranja / Vermelho estrutural
      lineWidth: 2
    })
  });

  const KELTNER_CONFIG = Object.freeze({
    id: 'KELTNER_BANDS',
    name: 'Banda de Keltner',
    role: 'Oscilação',
    centerLineType: 'SMA',
    period: KELTNER_PERIOD,
    atrPeriod: KELTNER_ATR_PERIOD,
    multiplier: KELTNER_MULTIPLIER,
    volatilityMethod: 'ATR_SMA',
    formula: 'Linha Central = SMA(close, 20); Banda Superior = SMA(close, 20) + (2.0 × ATR_SMA(20)); Banda Inferior = SMA(close, 20) - (2.0 × ATR_SMA(20))',
    configurableParams: Object.freeze(['period', 'atrPeriod', 'multiplier']),
    nonConfigurableParams: Object.freeze(['centerLineType', 'volatilityMethod']),
    upperLabel: 'Keltner +',
    middleLabel: 'SMA 20 (Centro Keltner)',
    lowerLabel: 'Keltner -',
    color: 'rgba(100, 116, 139, 0.72)',
    generatesAutomaticEntry: false
  });

  const GOLDEN_METHOD_HIERARCHY = Object.freeze({
    structure: Object.freeze({
      id: 'SMA_200',
      role: 'Estrutura',
      type: 'SMA',
      period: STRUCTURE_SMA_PERIOD,
      label: 'SMA 200',
      description: 'Referência estrutural; informa robustez e direção predominante do mercado.'
    }),
    tracking: Object.freeze({
      id: 'SMA_20',
      role: 'Tracking',
      type: 'SMA',
      period: TRACKING_SMA_PERIOD,
      label: 'SMA 20',
      description: 'Média de tracking; acompanha dinamicamente o movimento do preço dentro da estrutura.'
    }),
    oscillation: Object.freeze({
      id: 'KELTNER_BANDS',
      role: 'Oscilação',
      centerLineType: KELTNER_CONFIG.centerLineType,
      period: KELTNER_CONFIG.period,
      atrPeriod: KELTNER_CONFIG.atrPeriod,
      multiplier: KELTNER_CONFIG.multiplier,
      volatilityMethod: KELTNER_CONFIG.volatilityMethod,
      label: 'Banda de Keltner (SMA 20 ± 2×ATR 20)',
      description: 'Envelope de expansão e contração calculado ao redor da SMA 20. Evidencia expansão/contração; não gera entrada automática isoladamente.'
    })
  });

  const OSCILLATOR = Object.freeze({
    type: 'SLOW_STOCHASTIC',
    name: 'Estocástico Lento',
    period: STOCHASTIC_PERIOD,
    smoothK: STOCHASTIC_SMOOTH_K,
    smoothD: STOCHASTIC_SMOOTH_D,
    oversoldLevel: STOCHASTIC_OVERSOLD_THRESHOLD,
    overboughtLevel: STOCHASTIC_OVERBOUGHT_THRESHOLD,
    label: `Estocástico Lento (${STOCHASTIC_PERIOD})`,
    shortLabel: 'Estocástico Lento (8)',
    kColor: '#38bdf8', // Azul celeste / Sky
    dColor: '#fbbf24', // Dourado / Âmbar
    oversoldColor: '#10b981',
    overboughtColor: '#ef4444'
  });

  function round2(num) {
    if (!Number.isFinite(num)) return null;
    return Number(Math.round(num + 'e2') + 'e-2');
  }

  function round4(num) {
    if (!Number.isFinite(num)) return null;
    return Number(Math.round(num + 'e4') + 'e-4');
  }

  /**
   * Cálculo canônico de Média Móvel Simples (SMA).
   * Retorna array com o mesmo comprimento da entrada. Índices < period - 1 recebem null.
   */
  function calculateSMA(values, period) {
    const p = Math.floor(Number(period));
    if (!Array.isArray(values) || !p || p < 1) return [];
    const result = new Array(values.length).fill(null);
    if (values.length < p) return result;

    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      const item = values[i];
      const v = typeof item === 'object' && item !== null
        ? Number(item.adjustedClose != null ? item.adjustedClose : item.close)
        : Number(item);

      if (!Number.isFinite(v)) {
        sum = 0;
        continue;
      }
      sum += v;
      if (i >= p) {
        const oldItem = values[i - p];
        const oldVal = typeof oldItem === 'object' && oldItem !== null
          ? Number(oldItem.adjustedClose != null ? oldItem.adjustedClose : oldItem.close)
          : Number(oldItem);
        sum -= oldVal;
      }
      if (i >= p - 1) {
        result[i] = round4(sum / p);
      }
    }
    return result;
  }

  /**
   * Cálculo canônico do Estocástico Lento (Slow Stochastic).
   * Parâmetros oficiais: %K base = 8 períodos, suavização Slow %K = SMA 3, linha de sinal %D = SMA 3.
   *
   * @param {Array<Object>} candles - Array de candles com high, low e close.
   * @param {number} [period=8] - Período do %K rápido (padrão 8).
   * @param {number} [smoothK=3] - Suavização para obter o %K Lento (padrão SMA 3).
   * @param {number} [smoothD=3] - Suavização para obter a linha de sinal %D (padrão SMA 3).
   * @returns {Object} { kArray, dArray, currentK, currentD, isOversold, isOverbought, state, statusLabel }
   */
  function calculateSlowStochastic(candles, period = STOCHASTIC_PERIOD, smoothK = STOCHASTIC_SMOOTH_K, smoothD = STOCHASTIC_SMOOTH_D) {
    if (!Array.isArray(candles) || candles.length === 0) {
      return {
        kArray: [],
        dArray: [],
        k: [],
        d: [],
        fastKArray: [],
        currentK: null,
        currentD: null,
        isOversold: false,
        isOverbought: false,
        state: 'NEUTRAL',
        statusLabel: 'Sem dados'
      };
    }

    const len = candles.length;
    const fastKArray = new Array(len).fill(null);

    // Passo 1: Calcular Fast %K sobre a janela de `period` candles
    for (let i = period - 1; i < len; i++) {
      let lowestLow = Infinity;
      let highestHigh = -Infinity;

      for (let j = i - period + 1; j <= i; j++) {
        const c = candles[j];
        if (!c) continue;
        const h = Number(c.high);
        const l = Number(c.low);
        if (Number.isFinite(h) && h > highestHigh) highestHigh = h;
        if (Number.isFinite(l) && l < lowestLow) lowestLow = l;
      }

      const currClose = Number(candles[i]?.adjustedClose != null ? candles[i].adjustedClose : candles[i]?.close);

      if (Number.isFinite(currClose) && Number.isFinite(lowestLow) && Number.isFinite(highestHigh)) {
        if (highestHigh === lowestLow) {
          fastKArray[i] = 50;
        } else {
          const val = ((currClose - lowestLow) / (highestHigh - lowestLow)) * 100;
          fastKArray[i] = Math.max(0, Math.min(100, val));
        }
      }
    }

    // Passo 2: Slow %K = SMA de `smoothK` períodos sobre Fast %K
    const slowKArray = new Array(len).fill(null);
    for (let i = 0; i < len; i++) {
      let validCount = 0;
      let sum = 0;
      for (let j = i - smoothK + 1; j <= i; j++) {
        if (j >= 0 && fastKArray[j] !== null && Number.isFinite(fastKArray[j])) {
          sum += fastKArray[j];
          validCount++;
        }
      }
      if (validCount === smoothK) {
        slowKArray[i] = round2(sum / smoothK);
      }
    }

    // Passo 3: Slow %D = SMA de `smoothD` períodos sobre Slow %K
    const slowDArray = new Array(len).fill(null);
    for (let i = 0; i < len; i++) {
      let validCount = 0;
      let sum = 0;
      for (let j = i - smoothD + 1; j <= i; j++) {
        if (j >= 0 && slowKArray[j] !== null && Number.isFinite(slowKArray[j])) {
          sum += slowKArray[j];
          validCount++;
        }
      }
      if (validCount === smoothD) {
        slowDArray[i] = round2(sum / smoothD);
      }
    }

    const currentK = slowKArray.at(-1);
    const currentD = slowDArray.at(-1);

    const isOversold = Number.isFinite(currentK) && currentK <= STOCHASTIC_OVERSOLD_THRESHOLD;
    const isOverbought = Number.isFinite(currentK) && currentK >= STOCHASTIC_OVERSOLD_THRESHOLD && currentK >= STOCHASTIC_OVERBOUGHT_THRESHOLD;

    let state = 'NEUTRAL';
    let statusLabel = 'Neutro';
    if (isOversold) {
      state = 'OVERSOLD';
      statusLabel = 'Sobrevendido (Exaustão Vendedora)';
    } else if (isOverbought) {
      state = 'OVERBOUGHT';
      statusLabel = 'Sobrecomprado (Exaustão Compradora)';
    }

    return {
      kArray: slowKArray,
      dArray: slowDArray,
      k: slowKArray,
      d: slowDArray,
      fastKArray,
      currentK,
      currentD,
      isOversold,
      isOverbought,
      state,
      statusLabel,
      period,
      smoothK,
      smoothD,
      oversoldLevel: STOCHASTIC_OVERSOLD_THRESHOLD,
      overboughtLevel: STOCHASTIC_OVERBOUGHT_THRESHOLD
    };
  }

  /**
   * Classifica a Direção Técnica oficial com SMA 20 e SMA 200 no timeframe Diário.
   *
   * @param {Object} params
   * @param {number} params.price - Preço de fechamento atual
   * @param {number} [params.sma20] - Valor da SMA 20
   * @param {number} [params.sma7] - Alias retrocompatível para SMA 20
   * @param {number} params.sma200 - Valor da SMA 200
   * @returns {Object} { direction, price, sma20, sma7, sma200, structure, formula }
   */
  function classifyDirection({ price, sma20, sma7, sma200 } = {}) {
    const p = Number(price);
    const s20 = Number(sma20 ?? sma7);
    const s200 = Number(sma200);

    if (!Number.isFinite(p) || !Number.isFinite(s20) || !Number.isFinite(s200)) {
      return {
        direction: 'INSUFFICIENT_DATA',
        price: Number.isFinite(p) ? p : null,
        sma20: Number.isFinite(s20) ? s20 : null,
        sma7: Number.isFinite(s20) ? s20 : null,
        sma200: Number.isFinite(s200) ? s200 : null,
        structure: false,
        formula: 'Dados insuficientes'
      };
    }

    const above20 = p > s20;
    const above200 = p > s200;
    const below20 = p < s20;
    const below200 = p < s200;
    const structure = s20 > s200;

    let direction = 'SIDEWAYS';
    if (above20 && above200 && structure) {
      direction = 'UP';
    } else if (below20 && below200 && !structure) {
      direction = 'DOWN';
    }

    const formula = structure ? 'Média 20 > Média 200' : 'Média 20 ≤ Média 200';

    return {
      direction,
      price: round2(p),
      sma20: round2(s20),
      sma7: round2(s20),
      sma200: round2(s200),
      above20,
      above7: above20,
      above200,
      below20,
      below7: below20,
      below200,
      structure,
      formula
    };
  }

  /**
   * Classifica a Estrutura do Ativo unificada para SMA 20, SMA 200 e Volatilidade.
   */
  function classifyStructure({ price, sma20, sma7, sma200, volatility = 'QUIET' } = {}) {
    const dirRes = classifyDirection({ price, sma20: sma20 ?? sma7, sma200 });
    const dir = dirRes.direction;
    const vol = String(volatility || 'QUIET').toUpperCase();

    let regimeCode = 'INSUFFICIENT_DATA';
    let label = 'Dados insuficientes';
    let description = 'Histórico insuficiente para classificar o regime de estrutura do ativo.';
    let status = 'neutral';

    if (dir === 'UP') {
      if (vol === 'QUIET') {
        regimeCode = 'UP_QUIET';
        label = 'Alta com baixa volatilidade (Up & Quiet)';
        description = 'Tendência de alta com baixa volatilidade no gráfico Diário (Preço > SMA 20 e SMA 200, oscilações controladas).';
        status = 'good';
      } else if (vol === 'VOLATILE') {
        regimeCode = 'UP_VOLATILE';
        label = 'Alta com alta volatilidade (Up & Volatile)';
        description = 'Tendência de alta com oscilações amplas no gráfico Diário (Preço > SMA 20 e SMA 200, volatilidade expandida).';
        status = 'alert';
      } else {
        regimeCode = 'UP_QUIET';
        label = 'Alta (Up)';
        description = 'Tendência de alta no gráfico Diário (Preço > SMA 20 e SMA 200).';
        status = 'good';
      }
    } else if (dir === 'DOWN') {
      if (vol === 'QUIET') {
        regimeCode = 'DOWN_QUIET';
        label = 'Baixa com baixa volatilidade (Down & Quiet)';
        description = 'Tendência de baixa ordenada e contínua no gráfico Diário (Preço < SMA 20 e SMA 200).';
        status = 'bad';
      } else if (vol === 'VOLATILE') {
        regimeCode = 'DOWN_VOLATILE';
        label = 'Baixa com alta volatilidade (Down & Volatile)';
        description = 'Tendência de baixa com forte volatilidade no gráfico Diário (Preço < SMA 20 e SMA 200, amplitude elevada).';
        status = 'bad';
      } else {
        regimeCode = 'DOWN_QUIET';
        label = 'Baixa (Down)';
        description = 'Tendência de baixa no gráfico Diário (Preço < SMA 20 e SMA 200).';
        status = 'bad';
      }
    } else if (dir === 'SIDEWAYS') {
      regimeCode = vol === 'VOLATILE' ? 'SIDEWAYS_VOLATILE' : (vol === 'QUIET' ? 'SIDEWAYS_QUIET' : 'SIDEWAYS');
      label = 'Mercado lateral (Sideways)';
      description = 'Mercado em consolidação ou transição no gráfico Diário (Preço oscilando entre ou cortando as médias SMA 20 e SMA 200).';
      status = 'neutral';
    }

    return {
      regimeCode,
      label,
      description,
      status,
      direction: dir,
      formula: dirRes.formula,
      condition: dirRes.formula,
      price: dirRes.price,
      sma20: dirRes.sma20,
      sma7: dirRes.sma20,
      sma200: dirRes.sma200,
      structure: dirRes.structure
    };
  }

  /**
   * Avalia o Ciclo de Mercado oficial a partir de candles diários.
   * Regra oficial unificada: SMA 20 e SMA 200 + Estocástico Lento (8).
   */
  function scoreMarketCycleFromCandles(candles) {
    if (!Array.isArray(candles) || candles.length < SHORT_SMA_PERIOD) return null;

    const closes = candles
      .map(c => Number(c.adjustedClose != null ? c.adjustedClose : c.close))
      .filter(Number.isFinite);

    if (closes.length < SHORT_SMA_PERIOD) return null;

    const price = closes.at(-1);
    const sma20Arr = calculateSMA(closes, SHORT_SMA_PERIOD);
    const sma200Arr = calculateSMA(closes, Math.min(LONG_SMA_PERIOD, closes.length));

    const sma20 = sma20Arr.at(-1);
    // Se histórico < 200 candles, usa SMA disponível do histórico
    const sma200 = closes.length >= LONG_SMA_PERIOD
      ? sma200Arr.at(-1)
      : calculateSMA(closes, Math.max(20, Math.min(50, closes.length))).at(-1);

    if (!Number.isFinite(sma20) || !Number.isFinite(sma200) || !Number.isFinite(price)) {
      return null;
    }

    const prevSma20 = sma20Arr.length > 1 ? sma20Arr[sma20Arr.length - 2] : sma20;
    const prevSma200 = sma200Arr.length > 1 ? sma200Arr[sma200Arr.length - 2] : sma200;
    const sma20Slope = round4(sma20 - (prevSma20 ?? sma20));
    const sma200Slope = round4(sma200 - (prevSma200 ?? sma200));

    const dirRes = classifyDirection({ price, sma20, sma200 });
    const stochRes = calculateSlowStochastic(candles, STOCHASTIC_PERIOD, STOCHASTIC_SMOOTH_K, STOCHASTIC_SMOOTH_D);

    const isExpansion = dirRes.direction === 'UP';
    const state = isExpansion ? 'healthy' : 'defensive';
    const status = isExpansion ? 'good' : (dirRes.direction === 'SIDEWAYS' ? 'neutral' : 'bad');

    // Score de 0 a 100 baseado na confluência de SMA 20, SMA 200 e Estocástico
    let score = 50;
    if (state === 'healthy') {
      score = 75;
      if (dirRes.structure) score += 5;
      if (sma20Slope > 0) score += 5;
      if (sma200Slope > 0) score += 5;
      if (stochRes.currentK > 20 && stochRes.currentK < 80) score += 5;
      score = Math.min(95, score);
    } else {
      score = 25;
      if (dirRes.above20) score += 7;
      if (dirRes.above200) score += 8;
      if (sma20Slope > 0) score += 4;
      if (stochRes.isOversold) score += 5; // Sobrevenda oferece potencial de repique
      score = Math.max(10, Math.min(48, score));
    }

    return {
      state,
      score,
      status,
      price: round2(price),
      sma20: round2(sma20),
      sma7: round2(sma20),
      sma200: round2(sma200),
      above20: dirRes.above20,
      above7: dirRes.above20,
      above200: dirRes.above200,
      structure: dirRes.structure,
      sma20Slope,
      sma7Slope: sma20Slope,
      sma200Slope,
      direction: dirRes.direction,
      formula: dirRes.formula,
      stochastic: stochRes,
      isFavorable: isExpansion,
      isPositive: isExpansion,
      shortSmaPeriod: SHORT_SMA_PERIOD,
      longSmaPeriod: LONG_SMA_PERIOD,
      stochasticPeriod: STOCHASTIC_PERIOD
    };
  }

  /**
   * Normaliza e valida parâmetros da Banda de Keltner do Método Ouro.
   * Linha central é sempre SMA (padrão SMA 20) e volatilidade é sempre ATR_SMA.
   */
  function resolveKeltnerParams(options) {
    const opts = options && typeof options === 'object' ? options : {};
    const rawPeriod = Number(opts.period);
    const rawAtrPeriod = Number(opts.atrPeriod);
    const rawMultiplier = Number(opts.multiplier);

    const period = Number.isFinite(rawPeriod) && rawPeriod >= 2 ? Math.floor(rawPeriod) : KELTNER_CONFIG.period;
    const atrPeriod = Number.isFinite(rawAtrPeriod) && rawAtrPeriod >= 2 ? Math.floor(rawAtrPeriod) : KELTNER_CONFIG.atrPeriod;
    const multiplier = Number.isFinite(rawMultiplier) && rawMultiplier > 0 ? rawMultiplier : KELTNER_CONFIG.multiplier;

    return {
      centerLineType: KELTNER_CONFIG.centerLineType,
      volatilityMethod: KELTNER_CONFIG.volatilityMethod,
      period,
      atrPeriod,
      multiplier
    };
  }

  /**
   * Cálculo canônico de True Range (TR) a partir de candles OHLC.
   * TR[0] = high - low
   * TR[i] = max(high - low, |high - prevClose|, |low - prevClose|)
   */
  function calculateTrueRange(candles) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const tr = new Array(candles.length).fill(null);

    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      if (!c || typeof c !== 'object') continue;
      const h = Number(c.high);
      const l = Number(c.low);
      if (!Number.isFinite(h) || !Number.isFinite(l)) continue;

      if (i === 0) {
        tr[i] = round4(Math.max(0, h - l));
      } else {
        const prev = candles[i - 1];
        const prevClose = prev
          ? Number(prev.adjustedClose != null ? prev.adjustedClose : prev.close)
          : NaN;
        if (Number.isFinite(prevClose)) {
          tr[i] = round4(Math.max(h - l, Math.abs(h - prevClose), Math.abs(l - prevClose)));
        } else {
          tr[i] = round4(Math.max(0, h - l));
        }
      }
    }
    return tr;
  }

  /**
   * Cálculo canônico de ATR baseado em Média Móvel Simples do True Range (ATR_SMA).
   */
  function calculateATR(candles, period) {
    const p = Number.isFinite(Number(period)) && Number(period) >= 1
      ? Math.floor(Number(period))
      : KELTNER_CONFIG.atrPeriod;
    const tr = calculateTrueRange(candles);
    return calculateSMA(tr, p);
  }

  /**
   * Cálculo canônico da Banda de Keltner (Método Ouro).
   * - Linha central: SMA(close, period) — padrão SMA 20 (estritamente SMA, nunca EMA).
   * - Banda superior: middle + multiplier * ATR_SMA(atrPeriod).
   * - Banda inferior: middle - multiplier * ATR_SMA(atrPeriod).
   */
  function calculateKeltnerBands(candles, options) {
    const params = resolveKeltnerParams(options);
    const len = Array.isArray(candles) ? candles.length : 0;
    if (len === 0) {
      return { upper: [], middle: [], lower: [], atr: [], bandwidth: [], params };
    }

    const middle = calculateSMA(candles, params.period);
    const atr = calculateATR(candles, params.atrPeriod);
    const upper = new Array(len).fill(null);
    const lower = new Array(len).fill(null);
    const bandwidth = new Array(len).fill(null);

    for (let i = 0; i < len; i++) {
      const mid = middle[i];
      const atrVal = atr[i];
      if (Number.isFinite(mid) && Number.isFinite(atrVal)) {
        const up = round4(mid + params.multiplier * atrVal);
        const dn = round4(mid - params.multiplier * atrVal);
        upper[i] = up;
        lower[i] = dn;
        bandwidth[i] = mid !== 0 ? round4(((up - dn) / Math.abs(mid)) * 100) : null;
      }
    }

    return {
      upper,
      middle,
      lower,
      atr,
      bandwidth,
      params
    };
  }

  /**
   * Contextualiza a hierarquia Método Ouro (SMA 200 + SMA 20 + Banda de Keltner)
   * no último candle válido (ou índice informado).
   *
   * REGRA IMPORTANTE:
   * O toque ou rompimento de uma banda, isoladamente, NÃO gera entrada automática.
   * O Keltner evidencia expansão/contração; o gatilho depende do cenário e confirmação operacional.
   */
  function evaluateStructureAndBandContext(candles, options) {
    const opts = options && typeof options === 'object' ? options : {};
    const structurePeriod = Number.isFinite(Number(opts.structurePeriod)) && Number(opts.structurePeriod) >= 2
      ? Math.floor(Number(opts.structurePeriod))
      : STRUCTURE_SMA_PERIOD;
    const trackingPeriod = Number.isFinite(Number(opts.trackingPeriod)) && Number(opts.trackingPeriod) >= 2
      ? Math.floor(Number(opts.trackingPeriod))
      : TRACKING_SMA_PERIOD;
    const slopeLookback = Number.isFinite(Number(opts.slopeLookback)) && Number(opts.slopeLookback) >= 1
      ? Math.floor(Number(opts.slopeLookback))
      : 5;

    const keltner = calculateKeltnerBands(candles, {
      period: trackingPeriod,
      atrPeriod: opts.atrPeriod != null ? opts.atrPeriod : KELTNER_CONFIG.atrPeriod,
      multiplier: opts.multiplier != null ? opts.multiplier : KELTNER_CONFIG.multiplier
    });

    const len = Array.isArray(candles) ? candles.length : 0;
    const idx = Number.isInteger(opts.index) && opts.index >= 0 && opts.index < len
      ? opts.index
      : len - 1;

    const baseNote = 'Toque ou rompimento da Banda de Keltner evidencia expansão/contração e não gera sinal automático de entrada.';

    if (len === 0 || idx < 0) {
      return {
        index: -1,
        price: null,
        sma200: null,
        sma20: null,
        keltnerUpper: null,
        keltnerMiddle: null,
        keltnerLower: null,
        atr: null,
        bandwidthPct: null,
        sma200Slope: null,
        sma20Slope: null,
        aboveSma200: false,
        aboveSma20: false,
        sma20AboveSma200: false,
        structureAlignment: 'INSUFFICIENT_DATA',
        bandState: 'INDETERMINADO',
        isContractingInsideBand: false,
        isExpandingOutsideBand: false,
        isAutomaticEntrySignal: false,
        requiresOperationalConfirmation: true,
        note: baseNote,
        params: Object.assign({ structurePeriod, trackingPeriod, slopeLookback }, keltner.params)
      };
    }

    const sma200Series = calculateSMA(candles, structurePeriod);
    const candle = candles[idx];
    const price = Number(candle && (candle.adjustedClose != null ? candle.adjustedClose : candle.close));
    const sma200 = sma200Series[idx];
    const sma20 = keltner.middle[idx];
    const kUpper = keltner.upper[idx];
    const kLower = keltner.lower[idx];
    const atr = keltner.atr[idx];
    const bandwidthPct = keltner.bandwidth[idx];

    const prevIdx = Math.max(0, idx - slopeLookback);
    const prevSma200 = sma200Series[prevIdx];
    const prevSma20 = keltner.middle[prevIdx];
    const sma200Slope = Number.isFinite(sma200) && Number.isFinite(prevSma200)
      ? round4(sma200 - prevSma200)
      : null;
    const sma20Slope = Number.isFinite(sma20) && Number.isFinite(prevSma20)
      ? round4(sma20 - prevSma20)
      : null;

    const hasPrice = Number.isFinite(price);
    const hasStructure = hasPrice && Number.isFinite(sma200) && Number.isFinite(sma20);
    const aboveSma200 = hasPrice && Number.isFinite(sma200) ? price > sma200 : false;
    const aboveSma20 = hasPrice && Number.isFinite(sma20) ? price > sma20 : false;
    const sma20AboveSma200 = Number.isFinite(sma20) && Number.isFinite(sma200) ? sma20 > sma200 : false;

    let structureAlignment = 'INSUFFICIENT_DATA';
    if (hasStructure) {
      if (price > sma200 && sma20 > sma200 && (sma200Slope === null || sma200Slope >= 0)) {
        structureAlignment = 'BULLISH_ALIGNED';
      } else if (price < sma200 && sma20 < sma200 && (sma200Slope === null || sma200Slope <= 0)) {
        structureAlignment = 'BEARISH_ALIGNED';
      } else {
        structureAlignment = 'TRANSITION';
      }
    }

    let bandState = 'INDETERMINADO';
    if (hasPrice && Number.isFinite(kUpper) && Number.isFinite(kLower)) {
      if (price > kUpper) {
        bandState = 'EXPANSAO_ACIMA_BANDA';
      } else if (price < kLower) {
        bandState = 'EXPANSAO_ABAIXO_BANDA';
      } else {
        bandState = 'CONTRACAO_DENTRO_BANDA';
      }
    }

    return {
      index: idx,
      price: hasPrice ? round4(price) : null,
      sma200: Number.isFinite(sma200) ? round4(sma200) : null,
      sma20: Number.isFinite(sma20) ? round4(sma20) : null,
      keltnerUpper: Number.isFinite(kUpper) ? round4(kUpper) : null,
      keltnerMiddle: Number.isFinite(sma20) ? round4(sma20) : null,
      keltnerLower: Number.isFinite(kLower) ? round4(kLower) : null,
      atr: Number.isFinite(atr) ? round4(atr) : null,
      bandwidthPct: Number.isFinite(bandwidthPct) ? round4(bandwidthPct) : null,
      sma200Slope,
      sma20Slope,
      aboveSma200,
      aboveSma20,
      sma20AboveSma200,
      structureAlignment,
      bandState,
      isContractingInsideBand: bandState === 'CONTRACAO_DENTRO_BANDA',
      isExpandingOutsideBand: bandState === 'EXPANSAO_ACIMA_BANDA' || bandState === 'EXPANSAO_ABAIXO_BANDA',
      isAutomaticEntrySignal: false,
      requiresOperationalConfirmation: true,
      note: baseNote,
      params: Object.assign({ structurePeriod, trackingPeriod, slopeLookback }, keltner.params)
    };
  }

  return Object.freeze({
    TIMEFRAME,
    SHORT_SMA_PERIOD,
    TRACKING_SMA_PERIOD,
    LONG_SMA_PERIOD,
    STRUCTURE_SMA_PERIOD,
    KELTNER_PERIOD,
    KELTNER_ATR_PERIOD,
    KELTNER_MULTIPLIER,
    STOCHASTIC_PERIOD,
    STOCHASTIC_SMOOTH_K,
    STOCHASTIC_SMOOTH_D,
    STOCHASTIC_OVERSOLD_THRESHOLD,
    STOCHASTIC_OVERBOUGHT_THRESHOLD,
    MOVING_AVERAGES,
    KELTNER_CONFIG,
    GOLDEN_METHOD_HIERARCHY,
    OSCILLATOR,
    calculateSMA,
    calculateTrueRange,
    calculateATR,
    calculateKeltnerBands,
    resolveKeltnerParams,
    evaluateStructureAndBandContext,
    calculateSlowStochastic,
    classifyDirection,
    classifyStructure,
    scoreMarketCycleFromCandles,
    round2,
    round4
  });
});
