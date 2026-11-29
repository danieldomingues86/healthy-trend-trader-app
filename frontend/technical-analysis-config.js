/**
 * Healthy Trend Trader — Technical Analysis Unified Configuration Model
 *
 * FONTE ÚNICA DA METODOLOGIA TÉCNICA GLOBAL:
 * 1. Média Móvel Curta: SMA 7 (Média Móvel Simples de 7 períodos).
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

  const SHORT_SMA_PERIOD = 7;
  const LONG_SMA_PERIOD = 200;

  const STOCHASTIC_PERIOD = 8;
  const STOCHASTIC_SMOOTH_K = 3;
  const STOCHASTIC_SMOOTH_D = 3;
  const STOCHASTIC_OVERSOLD_THRESHOLD = 20;
  const STOCHASTIC_OVERBOUGHT_THRESHOLD = 80;

  const MOVING_AVERAGES = Object.freeze({
    short: Object.freeze({
      type: 'SMA',
      period: SHORT_SMA_PERIOD,
      label: 'SMA 7',
      shortLabel: 'Média 7',
      fullName: 'Média Móvel Simples de 7 períodos',
      color: '#10b981', // Verde / Emerald
      lineWidth: 2
    }),
    long: Object.freeze({
      type: 'SMA',
      period: LONG_SMA_PERIOD,
      label: 'SMA 200',
      shortLabel: 'Média 200',
      fullName: 'Média Móvel Simples de 200 períodos',
      color: '#ef4444', // Laranja / Vermelho estrutural
      lineWidth: 2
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
   * Classifica a Direção Técnica oficial com SMA 7 e SMA 200 no timeframe Diário.
   *
   * @param {Object} params
   * @param {number} params.price - Preço de fechamento atual
   * @param {number} params.sma7 - Valor da SMA 7
   * @param {number} params.sma200 - Valor da SMA 200
   * @returns {Object} { direction, price, sma7, sma200, structure, formula }
   */
  function classifyDirection({ price, sma7, sma200 } = {}) {
    const p = Number(price);
    const s7 = Number(sma7);
    const s200 = Number(sma200);

    if (!Number.isFinite(p) || !Number.isFinite(s7) || !Number.isFinite(s200)) {
      return {
        direction: 'INSUFFICIENT_DATA',
        price: Number.isFinite(p) ? p : null,
        sma7: Number.isFinite(s7) ? s7 : null,
        sma200: Number.isFinite(s200) ? s200 : null,
        structure: false,
        formula: 'Dados insuficientes'
      };
    }

    const above7 = p > s7;
    const above200 = p > s200;
    const below7 = p < s7;
    const below200 = p < s200;
    const structure = s7 > s200;

    let direction = 'SIDEWAYS';
    if (above7 && above200 && structure) {
      direction = 'UP';
    } else if (below7 && below200 && !structure) {
      direction = 'DOWN';
    }

    const formula = structure ? 'Média 7 > Média 200' : 'Média 7 ≤ Média 200';

    return {
      direction,
      price: round2(p),
      sma7: round2(s7),
      sma200: round2(s200),
      above7,
      above200,
      below7,
      below200,
      structure,
      formula
    };
  }

  /**
   * Classifica a Estrutura do Ativo unificada para SMA 7, SMA 200 e Volatilidade.
   */
  function classifyStructure({ price, sma7, sma200, volatility = 'QUIET' } = {}) {
    const dirRes = classifyDirection({ price, sma7, sma200 });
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
        description = 'Tendência de alta com baixa volatilidade no gráfico Diário (Preço > SMA 7 e SMA 200, oscilações controladas).';
        status = 'good';
      } else if (vol === 'VOLATILE') {
        regimeCode = 'UP_VOLATILE';
        label = 'Alta com alta volatilidade (Up & Volatile)';
        description = 'Tendência de alta com oscilações amplas no gráfico Diário (Preço > SMA 7 e SMA 200, volatilidade expandida).';
        status = 'alert';
      } else {
        regimeCode = 'UP_QUIET';
        label = 'Alta (Up)';
        description = 'Tendência de alta no gráfico Diário (Preço > SMA 7 e SMA 200).';
        status = 'good';
      }
    } else if (dir === 'DOWN') {
      if (vol === 'QUIET') {
        regimeCode = 'DOWN_QUIET';
        label = 'Baixa com baixa volatilidade (Down & Quiet)';
        description = 'Tendência de baixa ordenada e contínua no gráfico Diário (Preço < SMA 7 e SMA 200).';
        status = 'bad';
      } else if (vol === 'VOLATILE') {
        regimeCode = 'DOWN_VOLATILE';
        label = 'Baixa com alta volatilidade (Down & Volatile)';
        description = 'Tendência de baixa com forte volatilidade no gráfico Diário (Preço < SMA 7 e SMA 200, amplitude elevada).';
        status = 'bad';
      } else {
        regimeCode = 'DOWN_QUIET';
        label = 'Baixa (Down)';
        description = 'Tendência de baixa no gráfico Diário (Preço < SMA 7 e SMA 200).';
        status = 'bad';
      }
    } else if (dir === 'SIDEWAYS') {
      regimeCode = vol === 'VOLATILE' ? 'SIDEWAYS_VOLATILE' : (vol === 'QUIET' ? 'SIDEWAYS_QUIET' : 'SIDEWAYS');
      label = 'Mercado lateral (Sideways)';
      description = 'Mercado em consolidação ou transição no gráfico Diário (Preço oscilando entre ou cortando as médias SMA 7 e SMA 200).';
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
      sma7: dirRes.sma7,
      sma200: dirRes.sma200,
      structure: dirRes.structure
    };
  }

  /**
   * Avalia o Ciclo de Mercado oficial a partir de candles diários.
   * Regra oficial unificada: SMA 7 e SMA 200 + Estocástico Lento (8).
   */
  function scoreMarketCycleFromCandles(candles) {
    if (!Array.isArray(candles) || candles.length < SHORT_SMA_PERIOD) return null;

    const closes = candles
      .map(c => Number(c.adjustedClose != null ? c.adjustedClose : c.close))
      .filter(Number.isFinite);

    if (closes.length < SHORT_SMA_PERIOD) return null;

    const price = closes.at(-1);
    const sma7Arr = calculateSMA(closes, SHORT_SMA_PERIOD);
    const sma200Arr = calculateSMA(closes, Math.min(LONG_SMA_PERIOD, closes.length));

    const sma7 = sma7Arr.at(-1);
    // Se histórico < 200 candles, usa SMA disponível do histórico
    const sma200 = closes.length >= LONG_SMA_PERIOD
      ? sma200Arr.at(-1)
      : calculateSMA(closes, Math.max(20, Math.min(50, closes.length))).at(-1);

    if (!Number.isFinite(sma7) || !Number.isFinite(sma200) || !Number.isFinite(price)) {
      return null;
    }

    const prevSma7 = sma7Arr.length > 1 ? sma7Arr[sma7Arr.length - 2] : sma7;
    const prevSma200 = sma200Arr.length > 1 ? sma200Arr[sma200Arr.length - 2] : sma200;
    const sma7Slope = round4(sma7 - (prevSma7 ?? sma7));
    const sma200Slope = round4(sma200 - (prevSma200 ?? sma200));

    const dirRes = classifyDirection({ price, sma7, sma200 });
    const stochRes = calculateSlowStochastic(candles, STOCHASTIC_PERIOD, STOCHASTIC_SMOOTH_K, STOCHASTIC_SMOOTH_D);

    const isExpansion = dirRes.direction === 'UP';
    const state = isExpansion ? 'healthy' : 'defensive';
    const status = isExpansion ? 'good' : (dirRes.direction === 'SIDEWAYS' ? 'neutral' : 'bad');

    // Score de 0 a 100 baseado na confluência de SMA 7, SMA 200 e Estocástico
    let score = 50;
    if (state === 'healthy') {
      score = 75;
      if (dirRes.structure) score += 5;
      if (sma7Slope > 0) score += 5;
      if (sma200Slope > 0) score += 5;
      if (stochRes.currentK > 20 && stochRes.currentK < 80) score += 5;
      score = Math.min(95, score);
    } else {
      score = 25;
      if (dirRes.above7) score += 7;
      if (dirRes.above200) score += 8;
      if (sma7Slope > 0) score += 4;
      if (stochRes.isOversold) score += 5; // Sobrevenda oferece potencial de repique
      score = Math.max(10, Math.min(48, score));
    }

    return {
      state,
      score,
      status,
      price: round2(price),
      sma7: round2(sma7),
      sma200: round2(sma200),
      above7: dirRes.above7,
      above200: dirRes.above200,
      structure: dirRes.structure,
      sma7Slope,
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

  return Object.freeze({
    TIMEFRAME,
    SHORT_SMA_PERIOD,
    LONG_SMA_PERIOD,
    STOCHASTIC_PERIOD,
    STOCHASTIC_SMOOTH_K,
    STOCHASTIC_SMOOTH_D,
    STOCHASTIC_OVERSOLD_THRESHOLD,
    STOCHASTIC_OVERBOUGHT_THRESHOLD,
    MOVING_AVERAGES,
    OSCILLATOR,
    calculateSMA,
    calculateSlowStochastic,
    classifyDirection,
    classifyStructure,
    scoreMarketCycleFromCandles,
    round2,
    round4
  });
});
