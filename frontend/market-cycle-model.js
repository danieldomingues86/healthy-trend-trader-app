/**
 * market-cycle-model.js
 *
 * Módulo centralizado e compartilhado para validação oficial do Ciclo de Mercado e
 * autorização de compras no Healthy Trend Trader.
 *
 * REGRA CENTRAL MANDATÓRIA (P0):
 * COMPRA_PERMITIDA = CICLO_FAVORÁVEL AND PREÇO_ÍNDICE_ACIMA_EMA10 AND PREÇO_ÍNDICE_ACIMA_EMA72 AND GATILHO_VÁLIDO AND DEMAIS_FILTROS_OK
 *
 * Exclusivamente no timeframe Diário.
 */
(function (root, factory) {
  const techConfig = typeof module === 'object' && module.exports
    ? require('./technical-analysis-config')
    : (root && root.TechnicalAnalysisConfig);
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(techConfig);
  } else {
    root.MarketCycleModel = factory(techConfig);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (TechnicalAnalysisConfig) {
  'use strict';

  const Tech = TechnicalAnalysisConfig || (typeof globalThis !== 'undefined' && globalThis.TechnicalAnalysisConfig) || {};

  const MARKET_CYCLE_SMA_FAST = Tech.SHORT_SMA_PERIOD || 20;
  const MARKET_CYCLE_SMA_SLOW = Tech.LONG_SMA_PERIOD || 200;
  const ASSET_STRUCTURE_SMA_FAST = MARKET_CYCLE_SMA_FAST;
  const ASSET_STRUCTURE_SMA_SLOW = MARKET_CYCLE_SMA_SLOW;
  const OFFICIAL_SMA_FAST = MARKET_CYCLE_SMA_FAST;
  const OFFICIAL_SMA_SLOW = MARKET_CYCLE_SMA_SLOW;

  // Aliases retrocompatíveis
  const MARKET_CYCLE_EMA_FAST = MARKET_CYCLE_SMA_FAST;
  const MARKET_CYCLE_EMA_SLOW = MARKET_CYCLE_SMA_SLOW;
  const ASSET_STRUCTURE_EMA_FAST = ASSET_STRUCTURE_SMA_FAST;
  const ASSET_STRUCTURE_EMA_SLOW = ASSET_STRUCTURE_SMA_SLOW;
  const OFFICIAL_EMA_FAST = OFFICIAL_SMA_FAST;
  const OFFICIAL_EMA_SLOW = OFFICIAL_SMA_SLOW;

  // Lista canônica de FIIs conhecidos da B3
  const KNOWN_FII_SYMBOLS = new Set([
    'ALZR11', 'BTLG11', 'CPTS11', 'CVBI11', 'DEVA11', 'GALG11', 'GARE11', 'HABT11',
    'HCTR11', 'HGBS11', 'HGCR11', 'HGLG11', 'HGRE11', 'HGRU11', 'HSML11', 'IRDM11',
    'JGPX11', 'JSRE11', 'KNCA11', 'KNCR11', 'KNIP11', 'KNRI11', 'KNSC11', 'MALL11',
    'MAXR11', 'MFII11', 'MXRF11', 'OUJP11', 'PATL11', 'PLCR11', 'PVBI11', 'QAGR11',
    'RBED11', 'RBRP11', 'RBRR11', 'RBRY11', 'RCRB11', 'RECT11', 'RECR11', 'RNDP11',
    'RZAK11', 'RZTR11', 'SARE11', 'TGAR11', 'TRBL11', 'TRXF11', 'URPR11', 'VGHF11',
    'VGIA11', 'VGIP11', 'VGIR11', 'VILG11', 'VINO11', 'VISC11', 'VRTA11', 'VSHO11',
    'XPCI11', 'XPCM11', 'XPIN11', 'XPLG11', 'XPML11', 'XPPR11', 'HGRF11'
  ]);

  // Ações conhecidas que terminam em 11 (Units de Ações) — NÃO são FIIs
  const STOCK_UNITS_ENDING_IN_11 = new Set([
    'ALUP11', 'BIDI11', 'BPAC11', 'CPLE11', 'ENGI11', 'IGTI11', 'KLBN11', 'MODL11',
    'RANI11', 'SANB11', 'SAPR11', 'SULA11', 'TAEE11', 'TIET11'
  ]);

  const NASDAQ_100_SYMBOLS = new Set([
    'AAPL', 'ABNB', 'ADBE', 'ADI', 'ADP', 'ADSK', 'AEP', 'AMAT', 'AMD', 'AMGN', 'AMZN',
    'ANSS', 'APP', 'ASML', 'AVGO', 'AZN', 'BIIB', 'BKNG', 'BKR', 'CCEP', 'CDNS', 'CDW',
    'CEG', 'CHTR', 'CMCSA', 'COST', 'CPRT', 'CRWD', 'CSCO', 'CSGP', 'CSX', 'CTAS', 'CTSH',
    'DASH', 'DDOG', 'DLTR', 'DXCM', 'EA', 'EXC', 'FANG', 'FAST', 'FTNT', 'GEHC', 'GFS',
    'GILD', 'GOOG', 'GOOGL', 'HON', 'IDXX', 'ILMN', 'INTC', 'INTU', 'ISRG', 'KDP', 'KHC',
    'KLAC', 'LRCX', 'LULU', 'MAR', 'MCHP', 'MDLZ', 'MELI', 'META', 'MNST', 'MRNA', 'MRVL',
    'MSFT', 'MSTR', 'MU', 'NFLX', 'NVDA', 'NXPI', 'ODFL', 'ON', 'ORLY', 'PANW', 'PAYX',
    'PCAR', 'PDD', 'PEP', 'PLTR', 'PYPL', 'QCOM', 'REGN', 'ROP', 'ROST', 'SBUX', 'SNPS',
    'TEAM', 'TMUS', 'TSLA', 'TTD', 'TTWO', 'TXN', 'VRSK', 'VRTX', 'WBD', 'WDAY', 'XEL', 'ZS'
  ]);

  function isFiiSymbol(symbol) {
    const s = String(symbol || '').trim().toUpperCase();
    if (KNOWN_FII_SYMBOLS.has(s)) return true;
    if (STOCK_UNITS_ENDING_IN_11.has(s)) return false;
    return s.endsWith('11') && !s.startsWith('IBOV') && !s.startsWith('IFIX') && !s.startsWith('SMLL');
  }

  function isBdrSymbol(symbol) {
    const s = String(symbol || '').trim().toUpperCase();
    return /(31|32|33|34|35|39)$/.test(s);
  }

  function isNasdaqSymbol(symbol) {
    const s = String(symbol || '').trim().toUpperCase();
    return NASDAQ_100_SYMBOLS.has(s);
  }

  /**
   * Determina o índice de referência correspondente a um ativo.
   */
  function getBenchmarkForAsset(symbol, assetClass = null) {
    const sym = String(symbol || '').trim().toUpperCase();
    const cls = String(assetClass || '').trim().toLowerCase();

    if (cls === 'fii' || cls === 'fiis' || (!cls && isFiiSymbol(sym))) {
      return { symbol: 'IFIX', name: 'Índice de Fundos de Investimentos Imobiliários (IFIX)', assetClass: 'fii' };
    }
    if (cls === 'bdr' || cls === 'bdrs' || (!cls && isBdrSymbol(sym))) {
      return { symbol: 'BDRX', name: 'Índice de BDRs Não Patrocinados (BDRX)', assetClass: 'bdr' };
    }
    if (cls === 'nasdaq' || sym === 'QQQ' || sym === 'NDX' || (!cls && isNasdaqSymbol(sym))) {
      return { symbol: 'QQQ', name: 'Invesco QQQ Trust (QQQ)', assetClass: 'nasdaq' };
    }
    if (cls === 'sp500' || cls === 'us' || sym === 'SPY' || sym === 'SPX' || sym === 'SP500' || sym === 'IVVB11') {
      return { symbol: 'SPY', name: 'S&P 500 (SPY)', assetClass: 'sp500' };
    }
    return { symbol: 'IBOV', name: 'Índice Bovespa (IBOV)', assetClass: 'stock' };
  }

  /**
   * Cálculo determinístico de EMA sem look-ahead.
   */
  function calculateEmaSeries(values, period) {
    if (!Array.isArray(values) || values.length < period) return [];
    const k = 2 / (period + 1);
    const result = new Array(values.length).fill(null);
    let sum = 0;
    for (let i = 0; i < period; i++) sum += Number(values[i]);
    let currentEma = sum / period;
    result[period - 1] = Number(currentEma.toFixed(4));
    for (let i = period; i < values.length; i++) {
      currentEma = Number(values[i]) * k + currentEma * (1 - k);
      result[i] = Number(currentEma.toFixed(4));
    }
    return result;
  }

  /**
   * Calcula o reading oficial do Ciclo de Mercado a partir de candles diários fechados do índice.
   * Configuração oficial unificada: SMA 20 e SMA 200 + Estocástico Lento (8).
   */
  function scoreMarketCycleFromCandles(candles) {
    if (!Array.isArray(candles) || candles.length < 20) return null;
    if (Tech && typeof Tech.scoreMarketCycleFromCandles === 'function') {
      const reading = Tech.scoreMarketCycleFromCandles(candles);
      if (reading) {
        return {
          ...reading,
          ema10: reading.sma20 ?? reading.sma7,
          ema30: reading.sma200,
          ema72: reading.sma200,
          above10: reading.above20 ?? reading.above7,
          above30: reading.above200,
          above72: reading.above200,
          ema10Slope: reading.sma20Slope ?? reading.sma7Slope,
          ema30Slope: reading.sma200Slope,
          ema72Slope: reading.sma200Slope,
          isEarlyRecovery: reading.direction === 'SIDEWAYS',
          isFavorable: reading.isFavorable,
          emaFastPeriod: 20,
          emaSlowPeriod: 200,
          shortSmaPeriod: 20,
          longSmaPeriod: 200
        };
      }
    }

    const closes = candles
      .map(c => Number(c.adjustedClose != null ? c.adjustedClose : c.close))
      .filter(Number.isFinite);

    if (closes.length < 20) return null;

    const price = closes.at(-1);
    const sma7Arr = Tech && typeof Tech.calculateSMA === 'function' ? Tech.calculateSMA(closes, 20) : calculateEmaSeries(closes, 20);
    const sma200Arr = Tech && typeof Tech.calculateSMA === 'function' ? Tech.calculateSMA(closes, Math.min(200, closes.length)) : calculateEmaSeries(closes, Math.min(200, closes.length));

    const sma7 = sma7Arr[sma7Arr.length - 1];
    const sma200 = sma200Arr[sma200Arr.length - 1];

    if (!Number.isFinite(sma7) || !Number.isFinite(sma200) || !Number.isFinite(price)) {
      return null;
    }

    const prevSma7 = sma7Arr.length > 1 ? sma7Arr[sma7Arr.length - 2] : sma7;
    const prevSma200 = sma200Arr.length > 1 ? sma200Arr[sma200Arr.length - 2] : sma200;
    const sma7Slope = sma7 - prevSma7;
    const sma200Slope = sma200 - prevSma200;

    const above7 = price > sma7;
    const above200 = price > sma200;
    const structure = sma7 > sma200;
    const isExpansion = above7 && above200 && structure;
    const isEarlyRecovery = (above7 || above200) && !structure;
    const state = isExpansion ? 'healthy' : 'defensive';

    return {
      state,
      price,
      sma20: sma7,
      sma7,
      sma200,
      ema10: sma7,
      ema30: sma200,
      ema72: sma200,
      above20: above7,
      above7,
      above200,
      above10: above7,
      above30: above200,
      above72: above200,
      structure,
      sma20Slope: sma7Slope,
      sma7Slope,
      sma200Slope,
      ema10Slope: sma7Slope,
      ema30Slope: sma200Slope,
      ema72Slope: sma200Slope,
      isEarlyRecovery,
      isFavorable: isExpansion,
      shortSmaPeriod: 20,
      longSmaPeriod: 200,
      emaFastPeriod: 20,
      emaSlowPeriod: 200
    };
  }

  /**
   * Validação mandatória central de regime de mercado para autorização de compras.
   *
   * Regras obrigatórias:
   * 1. Regime de Mercado favorável (Expansão / Agressivo / Operável / healthy).
   * 2. Preço do índice estritamente acima da SMA 7.
   * 3. Preço do índice estritamente acima da SMA 200.
   * 4. Confirmação simultânea no mesmo candle Diário.
   * 5. Dados ausentes, inválidos ou insuficientes BLOQUEIAM por padrão.
   */
  function validateMarketPermissionForBuy(options = {}) {
    let regime = options.regime != null ? options.regime : (options.state || null);
    let price = Number(options.indexPrice != null ? options.indexPrice : (options.price != null ? options.price : NaN));
    let sma7 = Number(options.indexSma7 != null ? options.indexSma7 : (options.sma7 != null ? options.sma7 : (options.indexEma10 != null ? options.indexEma10 : (options.ema10 != null ? options.ema10 : NaN))));
    let sma200 = Number(options.indexSma200 != null ? options.indexSma200 : (options.sma200 != null ? options.sma200 : (options.indexEma72 != null ? options.indexEma72 : (options.ema72 != null ? options.ema72 : (options.ema30 != null ? options.ema30 : NaN)))));
    const benchmarkSymbol = String(options.benchmarkSymbol || options.benchmark || 'IBOV').trim().toUpperCase();

    // Se candles históricos do índice foram fornecidos, calcula de forma canônica
    if (Array.isArray(options.indexCandles) && options.indexCandles.length >= 7) {
      const reading = scoreMarketCycleFromCandles(options.indexCandles);
      if (reading) {
        regime = reading.state;
        price = reading.price;
        sma7 = reading.sma7;
        sma200 = reading.sma200;
      }
    }

    // REGRA DE SEGURANÇA: Dados ausentes, inválidos ou não finitos BLOQUEIAM por padrão
    if (!Number.isFinite(price) || !Number.isFinite(sma7) || !Number.isFinite(sma200) || !regime) {
      return {
        isPermitted: false,
        isFavorable: false,
        aboveSma7: false,
        aboveSma200: false,
        aboveEma10: false,
        aboveEma72: false,
        regime: regime || 'desconhecido',
        price: Number.isFinite(price) ? price : null,
        sma7: Number.isFinite(sma7) ? sma7 : null,
        sma200: Number.isFinite(sma200) ? sma200 : null,
        ema10: Number.isFinite(sma7) ? sma7 : null,
        ema72: Number.isFinite(sma200) ? sma200 : null,
        benchmarkSymbol,
        reason: 'ENTRADA BLOQUEADA — DADOS DO ÍNDICE DE REFERÊNCIA AUSENTES OU INSUFICIENTES',
        reasons: ['Dados ausentes ou insuficientes do índice de referência para validar o Ciclo de Mercado']
      };
    }

    const sRegime = String(regime).trim().toLowerCase();
    const isFavorable = (
      sRegime === 'healthy' ||
      sRegime === 'positive' ||
      sRegime === 'positivo' ||
      sRegime === 'expansão' ||
      sRegime === 'expansao' ||
      sRegime === 'expansion' ||
      sRegime.includes('agressivo') ||
      sRegime.includes('operável') ||
      sRegime.includes('operavel')
    );
    const isDefensive = (
      sRegime === 'defensive' ||
      sRegime === 'defensivo' ||
      sRegime === 'defesa' ||
      sRegime.includes('desfavor') ||
      sRegime === 'risk-off' ||
      sRegime === 'down'
    );

    const aboveSma7 = price > sma7;
    const aboveSma200 = price > sma200;

    const reasons = [];
    if (!aboveSma7 && !aboveSma200) {
      reasons.push(`Preço do índice ${benchmarkSymbol} (${price}) abaixo da SMA 20 (${sma7.toFixed(2)}) e da SMA 200 (${sma200.toFixed(2)})`);
    } else if (!aboveSma7) {
      reasons.push(`Preço do índice ${benchmarkSymbol} (${price}) abaixo da SMA 20 (${sma7.toFixed(2)})`);
    } else if (!aboveSma200) {
      reasons.push(`Preço do índice ${benchmarkSymbol} (${price}) abaixo da SMA 200 (${sma200.toFixed(2)})`);
    }

    if (!isFavorable || isDefensive) {
      reasons.push(`Ciclo de Mercado do índice ${benchmarkSymbol} em regime Defensivo (${sRegime})`);
    }

    const isPermitted = isFavorable && !isDefensive && aboveSma7 && aboveSma200;

    let reason = null;
    if (!isPermitted) {
      if (!isFavorable || isDefensive) {
        reason = 'ENTRADA BLOQUEADA — CICLO DE MERCADO DEFENSIVO';
      } else if (!aboveSma7 && !aboveSma200) {
        reason = 'ENTRADA BLOQUEADA — ÍNDICE ABAIXO DAS SMAS 20 E 200';
      } else if (!aboveSma7) {
        reason = 'ENTRADA BLOQUEADA — ÍNDICE ABAIXO DA SMA 20';
      } else if (!aboveSma200) {
        reason = 'ENTRADA BLOQUEADA — ÍNDICE ABAIXO DA SMA 200';
      } else {
        reason = 'ENTRADA BLOQUEADA — CICLO DE MERCADO DESFAVORÁVEL';
      }
    }

    return {
      isPermitted,
      isFavorable: isFavorable && !isDefensive,
      aboveSma7,
      aboveSma200,
      aboveEma10: aboveSma7,
      aboveEma72: aboveSma200,
      regime: isPermitted ? 'Expansão' : 'Defensivo',
      price,
      sma7,
      sma200,
      ema10: sma7,
      ema72: sma200,
      benchmarkSymbol,
      reason,
      reasons
    };
  }

  const REGIMES = Object.freeze({
    UP_QUIET: 'UP_QUIET',
    UP_VOLATILE: 'UP_VOLATILE',
    SIDEWAYS_QUIET: 'SIDEWAYS_QUIET',
    SIDEWAYS_VOLATILE: 'SIDEWAYS_VOLATILE',
    DOWN_QUIET: 'DOWN_QUIET',
    DOWN_VOLATILE: 'DOWN_VOLATILE'
  });

  const REGIME_METADATA = Object.freeze({
    UP_QUIET: {
      id: 'UP_QUIET',
      label: 'Up – Quiet',
      title: 'Up – Quiet',
      name: 'Tendência de alta com baixa volatilidade',
      direction: 'UP',
      volatility: 'QUIET',
      color: '#16a34a',
      hex: '#16a34a',
      badgeClass: 'regime-up-quiet',
      description: 'Tendência de alta com baixa volatilidade',
      summary: 'Ambiente ideal para operações direcionais de tendência com menor ruído e paradas estáveis.'
    },
    UP_VOLATILE: {
      id: 'UP_VOLATILE',
      label: 'Up – Volatile',
      title: 'Up – Volatile',
      name: 'Alta + alta volatilidade',
      direction: 'UP',
      volatility: 'VOLATILE',
      color: '#047857',
      hex: '#047857',
      badgeClass: 'regime-up-volatile',
      description: 'Alta + alta volatilidade',
      summary: 'Tendência de alta com oscilações amplas; requer stops ajustados e cautela com violinadas.'
    },
    SIDEWAYS_QUIET: {
      id: 'SIDEWAYS_QUIET',
      label: 'Sideways – Quiet',
      title: 'Sideways – Quiet',
      name: 'Lateral + baixa volatilidade',
      direction: 'SIDEWAYS',
      volatility: 'QUIET',
      color: '#facc15',
      hex: '#facc15',
      badgeClass: 'regime-sideways-quiet',
      description: 'Lateral + baixa volatilidade',
      summary: 'Mercado em consolidação estreita sem direção definida; aguardar rompimentos confirmados.'
    },
    SIDEWAYS_VOLATILE: {
      id: 'SIDEWAYS_VOLATILE',
      label: 'Sideways – Volatile',
      title: 'Sideways – Volatile',
      name: 'Lateral + alta volatilidade',
      direction: 'SIDEWAYS',
      volatility: 'VOLATILE',
      color: '#d97706',
      hex: '#d97706',
      badgeClass: 'regime-sideways-volatile',
      description: 'Lateral + alta volatilidade',
      summary: 'Mercado errático e turbulento sem tendência; alto risco de violinadas e ruído operacional.'
    },
    DOWN_QUIET: {
      id: 'DOWN_QUIET',
      label: 'Down – Quiet',
      title: 'Down – Quiet',
      name: 'Baixa + baixa volatilidade',
      direction: 'DOWN',
      volatility: 'QUIET',
      color: '#f87171',
      hex: '#f87171',
      badgeClass: 'regime-down-quiet',
      description: 'Baixa + baixa volatilidade',
      summary: 'Tendência de baixa ordenada e contínua; preservação mandatória de capital em compras.'
    },
    DOWN_VOLATILE: {
      id: 'DOWN_VOLATILE',
      label: 'Down – Volatile',
      title: 'Down – Volatile',
      name: 'Baixa + alta volatilidade',
      direction: 'DOWN',
      volatility: 'VOLATILE',
      color: '#dc2626',
      hex: '#dc2626',
      badgeClass: 'regime-down-volatile',
      description: 'Baixa + alta volatilidade',
      summary: 'Pânico ou forte correção com amplitude desmedida; capital deve permanecer 100% protegido.'
    }
  });

  const DEFAULT_BENCHMARKS = Object.freeze([
    { id: 'IBOV', name: 'Índice Bovespa (IBOV)', symbol: '^BVSP', market: 'BR', provider: 'b3', is_default: true, active: true },
    { id: 'SP500', name: 'S&P 500 Index', symbol: '^GSPC', market: 'US', provider: 'brapi', is_default: true, active: true },
    { id: 'NASDAQ', name: 'Nasdaq Composite Index', symbol: '^IXIC', market: 'NASDAQ', provider: 'twelve_data', is_default: true, active: true },
    { id: 'IFIX', name: 'Índice de FIIs (IFIX)', symbol: 'IFIX', market: 'BR', provider: 'b3', is_default: false, active: true },
    { id: 'BDRX', name: 'Índice de BDRs Não Patrocinados (BDRX)', symbol: 'BDRX', market: 'BR', provider: 'b3', is_default: false, active: true }
  ]);

  function calculateTrueRange(candle, prevCandle) {
    const high = Number(candle?.high);
    const low = Number(candle?.low);
    const close = Number(candle?.adjustedClose ?? candle?.close);
    const prevClose = prevCandle ? Number(prevCandle?.adjustedClose ?? prevCandle?.close) : null;

    if (Number.isFinite(high) && Number.isFinite(low)) {
      if (Number.isFinite(prevClose)) {
        return Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
      }
      return high - low;
    }

    if (Number.isFinite(close) && Number.isFinite(prevClose)) {
      return Math.abs(close - prevClose);
    }

    return 0;
  }

  function calculateWilderATRSeries(candles, period = 21) {
    if (!Array.isArray(candles) || candles.length <= period) {
      return new Array(candles ? candles.length : 0).fill(null);
    }

    const atrs = new Array(candles.length).fill(null);
    const trs = new Array(candles.length).fill(0);

    for (let i = 0; i < candles.length; i++) {
      trs[i] = calculateTrueRange(candles[i], i > 0 ? candles[i - 1] : null);
    }

    let initialTrSum = 0;
    for (let i = 1; i <= period; i++) {
      initialTrSum += trs[i];
    }
    let currentAtr = initialTrSum / period;
    atrs[period] = currentAtr;

    for (let i = period + 1; i < candles.length; i++) {
      currentAtr = (currentAtr * (period - 1) + trs[i]) / period;
      atrs[i] = currentAtr;
    }

    return atrs;
  }

  function calculateATRPercentageSeries(candles, period = 21) {
    const atrs = calculateWilderATRSeries(candles, period);
    return candles.map((c, i) => {
      const close = Number(c.adjustedClose ?? c.close);
      const atr = atrs[i];
      const atrPct = (atr !== null && Number.isFinite(close) && close > 0) ? (atr / close) * 100 : null;
      return {
        date: c.date,
        close,
        atr,
        atrPct
      };
    });
  }

  function classifyDirection(candlesOrReading) {
    let price, ema10, ema72;

    if (candlesOrReading && typeof candlesOrReading === 'object' && !Array.isArray(candlesOrReading)) {
      price = (candlesOrReading.price !== null && candlesOrReading.price !== undefined && candlesOrReading.price !== '') ? Number(candlesOrReading.price) : NaN;
      ema10 = (candlesOrReading.ema10 != null || candlesOrReading.ema9 != null) ? Number(candlesOrReading.ema10 ?? candlesOrReading.ema9) : NaN;
      ema72 = (candlesOrReading.ema72 != null || candlesOrReading.ema30 != null) ? Number(candlesOrReading.ema72 ?? candlesOrReading.ema30) : NaN;
    } else if (Array.isArray(candlesOrReading)) {
      const candles = candlesOrReading;
      if (candles.length < 30) {
        return { direction: 'INSUFFICIENT_DATA', price: null, ema10: null, ema72: null };
      }
      const reading = scoreMarketCycleFromCandles(candles);
      price = Number(reading?.price);
      ema10 = Number(reading?.ema10 ?? reading?.ema9);
      ema72 = Number(reading?.ema72 ?? reading?.ema30);
    }

    if (!Number.isFinite(price) || !Number.isFinite(ema10) || !Number.isFinite(ema72)) {
      return { direction: 'INSUFFICIENT_DATA', price: null, ema10: null, ema72: null };
    }

    const above10 = price > ema10;
    const above72 = price > ema72;
    const below10 = price < ema10;
    const below72 = price < ema72;
    const structure = ema10 > ema72;

    let direction = 'SIDEWAYS';
    if (above10 && above72 && structure) direction = 'UP';
    else if (below10 && below72 && !structure) direction = 'DOWN';

    return { direction, price, ema10, ema72, structure };
  }

  function calculateVolatility(candles, period = 21, smaPeriod = 252) {
    if (!Array.isArray(candles) || candles.length < period + smaPeriod) {
      return {
        volatility: 'INSUFFICIENT_DATA',
        status: 'INSUFFICIENT_DATA',
        reason: 'Histórico insuficiente para cálculo de volatilidade (requer ' + (period + smaPeriod) + ' candles diários).',
        atr21: null,
        atrPct: null,
        atrPctSma252: null,
        volatilityDeviation: null
      };
    }

    const atrSeries = calculateATRPercentageSeries(candles, period);
    const validPcts = atrSeries.map(s => s.atrPct).filter(v => v !== null && Number.isFinite(v));

    if (validPcts.length < smaPeriod) {
      return {
        volatility: 'INSUFFICIENT_DATA',
        status: 'INSUFFICIENT_DATA',
        reason: 'Valores válidos de ATR% insuficientes (' + validPcts.length + '/' + smaPeriod + ').',
        atr21: null,
        atrPct: null,
        atrPctSma252: null,
        volatilityDeviation: null
      };
    }

    const currentAtr = atrSeries.at(-1)?.atr;
    const currentAtrPct = atrSeries.at(-1)?.atrPct;

    const window252 = validPcts.slice(-smaPeriod);
    const atrPctSma252 = window252.reduce((sum, val) => sum + val, 0) / smaPeriod;

    const volatility = currentAtrPct > atrPctSma252 ? 'VOLATILE' : 'QUIET';
    const volatilityDeviation = atrPctSma252 > 0
      ? ((currentAtrPct - atrPctSma252) / atrPctSma252) * 100
      : 0;

    return {
      volatility,
      status: 'OK',
      atr21: Number(currentAtr.toFixed(2)),
      atrPct: Number(currentAtrPct.toFixed(2)),
      atrPctSma252: Number(atrPctSma252.toFixed(2)),
      volatilityDeviation: Number(volatilityDeviation.toFixed(1))
    };
  }

  function combineRegime(direction, volatility) {
    if (!direction || !volatility || direction === 'INSUFFICIENT_DATA' || volatility === 'INSUFFICIENT_DATA') {
      return 'INSUFFICIENT_DATA';
    }

    const code = direction.toUpperCase() + '_' + volatility.toUpperCase();
    return REGIMES[code] || 'INSUFFICIENT_DATA';
  }

  function derivePeriods(dailyRecords = []) {
    if (!Array.isArray(dailyRecords) || !dailyRecords.length) return [];

    const sorted = [...dailyRecords].sort((a, b) => String(a.reference_date || a.date).localeCompare(String(b.reference_date || b.date)));
    const periods = [];
    let current = null;

    for (const row of sorted) {
      const reg = row.regime;
      const refDate = row.reference_date || row.date;
      const close = Number(row.close_price ?? row.close);

      if (!current || current.regime !== reg) {
        if (current) periods.push(current);
        current = {
          benchmark_id: row.benchmark_id || 'IBOV',
          regime: reg,
          direction: row.direction,
          volatility: row.volatility,
          startDate: refDate,
          endDate: refDate,
          startPrice: close,
          endPrice: close,
          durationTradingDays: 1,
          color: REGIME_METADATA[reg]?.color || '#94a3b8'
        };
      } else {
        current.endDate = refDate;
        current.endPrice = close;
        current.durationTradingDays += 1;
      }
    }

    if (current) periods.push(current);
    return periods;
  }

  function calculateDistribution(dailyRecords = []) {
    const total = dailyRecords.length;
    const counts = {
      UP_QUIET: 0,
      UP_VOLATILE: 0,
      SIDEWAYS_QUIET: 0,
      SIDEWAYS_VOLATILE: 0,
      DOWN_QUIET: 0,
      DOWN_VOLATILE: 0
    };

    for (const r of dailyRecords) {
      if (counts[r.regime] !== undefined) {
        counts[r.regime]++;
      }
    }

    const distribution = {};
    for (const [key, count] of Object.entries(counts)) {
      const pct = total > 0 ? (count / total) * 100 : 0;
      distribution[key] = {
        regime: key,
        meta: REGIME_METADATA[key],
        count,
        percentage: Number(pct.toFixed(1)),
        label: (REGIME_METADATA[key]?.label || key) + ' (' + Math.round(pct) + '% dos pregões)'
      };
    }

    return { totalDays: total, distribution };
  }

  function calculateRegimePerformance(tradesOrSimulations = [], options = {}) {
    const list = Array.isArray(tradesOrSimulations) ? tradesOrSimulations : [];
    const minSampleThreshold = options.minSampleThreshold || 30;

    const completed = list.filter(t => {
      const isGradeD = String(t.grade || t.rubricGrade || '').toUpperCase() === 'D';
      if (isGradeD) return false;
      const r = Number(t.resultR != null ? t.resultR : (t.r_multiple != null ? t.r_multiple : (t.metadata?.resultR ?? NaN)));
      return Number.isFinite(r);
    });

    const regimeOrder = ['UP_QUIET', 'UP_VOLATILE', 'SIDEWAYS_QUIET', 'SIDEWAYS_VOLATILE', 'DOWN_QUIET', 'DOWN_VOLATILE'];
    const groups = {};
    for (const code of regimeOrder) {
      groups[code] = [];
    }

    for (const item of completed) {
      const reg = item.entry_market_regime || item.entryMarketRegime || item.regime;
      if (groups[reg]) {
        groups[reg].push(item);
      }
    }

    const rows = [];
    let bestRegime = null;
    let worstRegime = null;

    for (const code of regimeOrder) {
      const group = groups[code];
      const meta = REGIME_METADATA[code];
      const count = group.length;

      if (count === 0) {
        rows.push({
          regime: code,
          label: meta.label,
          name: meta.name,
          color: meta.color,
          badgeClass: meta.badgeClass,
          trades: 0,
          winRate: 0,
          profitFactor: 0,
          expectancy: 0,
          resultadoR: 0,
          maxDrawdown: 0,
          sampleQuality: 'insufficient',
          sampleMessage: 'Sem trades registrados neste regime'
        });
        continue;
      }

      let wins = 0;
      let losses = 0;
      let sumGainR = 0;
      let sumLossR = 0;
      let totalR = 0;

      let peakR = 0;
      let runningR = 0;
      let maxDd = 0;

      const sortedGroup = [...group].sort((a, b) => {
        const da = String(a.entryDate || a.signalDate || a.executed_at || a.created_at || '');
        const db = String(b.entryDate || b.signalDate || b.executed_at || b.created_at || '');
        return da.localeCompare(db);
      });

      for (const t of sortedGroup) {
        const r = Number(t.resultR != null ? t.resultR : (t.r_multiple != null ? t.r_multiple : t.metadata?.resultR));
        totalR += r;
        runningR += r;
        if (runningR > peakR) peakR = runningR;
        const dd = peakR - runningR;
        if (dd > maxDd) maxDd = dd;

        if (r > 0) {
          wins++;
          sumGainR += r;
        } else if (r < 0) {
          losses++;
          sumLossR += Math.abs(r);
        }
      }

      const winRate = (wins / count) * 100;
      const profitFactor = sumLossR > 0 ? sumGainR / sumLossR : (sumGainR > 0 ? 99.9 : 0);
      const expectancy = totalR / count;
      const maxDrawdownPct = peakR > 0 ? (maxDd / peakR) * 100 : (maxDd > 0 ? maxDd * 10 : 0);

      let sampleQuality = 'adequate';
      let sampleMessage = 'Amostra confiável (>= 30 trades)';
      if (count < 10) {
        sampleQuality = 'insufficient';
        sampleMessage = 'Amostra muito pequena (< 10 trades)';
      } else if (count < 30) {
        sampleQuality = 'limited';
        sampleMessage = 'Amostra limitada (10-29 trades)';
      }

      const row = {
        regime: code,
        label: meta.label,
        name: meta.name,
        color: meta.color,
        badgeClass: meta.badgeClass,
        trades: count,
        winRate: Number(winRate.toFixed(1)),
        profitFactor: Number(profitFactor.toFixed(2)),
        expectancy: Number(expectancy.toFixed(2)),
        resultadoR: Number(totalR.toFixed(1)),
        maxDrawdown: -Number(maxDrawdownPct.toFixed(1)),
        sampleQuality,
        sampleMessage
      };

      rows.push(row);

      if (!bestRegime || row.expectancy > bestRegime.expectancy) {
        bestRegime = row;
      }
      if (!worstRegime || row.expectancy < worstRegime.expectancy) {
        worstRegime = row;
      }
    }

    const overallSampleAdequate = completed.length >= (minSampleThreshold * 2);

    return {
      rows,
      bestRegime,
      worstRegime,
      totalTrades: completed.length,
      sampleQualityStatus: overallSampleAdequate ? 'valid' : 'warning',
      sampleRecommendationText: 'Recomendação: pelo menos ' + minSampleThreshold + ' trades por regime para uma análise mais confiável.'
    };
  }

  /**
   * Pré-calcula as leituras causais do Ciclo de Mercado para toda a série histórica em O(N),
   * garantindo 100% de equivalência matemática com chamadas a scoreMarketCycleFromCandles.
   * Utiliza a configuração oficial unificada: SMA 7 + SMA 200 + Estocástico Lento (8).
   */
  function buildMarketCycleReadingsSeries(candles) {
    if (!Array.isArray(candles) || candles.length < 20) return [];
    const len = candles.length;
    const readings = new Array(len).fill(null);

    for (let i = 19; i < len; i++) {
      readings[i] = scoreMarketCycleFromCandles(candles.slice(0, i + 1));
    }

    return readings;
  }

  /**
   * Texto explicativo canônico exibido na interface do Ciclo de Mercado sobre
   * a metodologia técnica unificada oficial (SMA 20 + SMA 200 + Estocástico Lento 8).
   */
  const METHODOLOGY_DISTINCTION_EXPLANATION = Object.freeze({
    title: 'Metodologia Técnica Unificada: SMA 20 + SMA 200 + Estocástico Lento (8)',
    marketCycleRule: 'Ciclo de Mercado (Diário): SMA 20, SMA 200 e Estocástico Lento (8)',
    assetStructureRule: 'Ciclo dos Ativos / Gráficos (Diário): SMA 20, SMA 200 e Estocástico Lento (8)',
    paragraphs: Object.freeze([
      'Todo o software utiliza uma metodologia técnica unificada e padronizada. Tanto os índices de mercado (IBOV, IFIX, BDRX, S&P 500, Nasdaq-100) quanto os ativos individuais são avaliados pela mesma configuração técnica global.',
      'Configuração oficial: Média Móvel Simples de 20 períodos (SMA 20), Média Móvel Simples de 200 períodos (SMA 200) e Estocástico Lento de 8 períodos.',
      'O alinhamento altista (SMA 20 > SMA 200) com preço acima das médias define os períodos de expansão e tendência favorável, enquanto o Estocástico Lento (8) monitora com precisão os pontos de exaustão, confluência e oportunidade.',
      'Esta padronização elimina divergências entre telas, alinha a leitura do mercado com os ativos e garante rigor estatístico idêntico em gráficos, radar, simulações e gestão de risco.'
    ])
  });

  /**
   * Avalia de forma independente o Ciclo de Mercado (EMA 10 e EMA 30 no Diário)
   * e a Estrutura Individual do Ativo (EMA 10 e EMA 72 no Diário).
   *
   * - O ciclo de mercado contextualiza risco e exposição, mas NÃO bloqueia nem invalida
   *   automaticamente um ativo que já apresenta força e estrutura própria (EMA 10/72 alinhadas e ascendentes).
   * - Em cenários de recuperação após queda, reconhece ativos líderes que antecipam a retomada
   *   e mantém ativos atrasados sem confirmação até que superem sua própria EMA 10/72.
   */
  function evaluateMarketAndAssetContext(options = {}) {
    const indexCandles = Array.isArray(options.indexCandles) ? options.indexCandles : [];
    const assetCandles = Array.isArray(options.assetCandles) ? options.assetCandles : [];
    const rsScore = Number.isFinite(Number(options.rsScore)) ? Number(options.rsScore) : null;

    const marketReading = indexCandles.length >= 30 ? scoreMarketCycleFromCandles(indexCandles) : null;

    let assetReading = null;
    if (assetCandles.length >= ASSET_STRUCTURE_EMA_SLOW) {
      const assetCloses = assetCandles
        .map(c => Number(c.adjustedClose != null ? c.adjustedClose : c.close))
        .filter(Number.isFinite);
      if (assetCloses.length >= ASSET_STRUCTURE_EMA_SLOW) {
        const assetPrice = assetCloses.at(-1);
        const assetEma10Arr = calculateEmaSeries(assetCloses, ASSET_STRUCTURE_EMA_FAST);
        const assetEma72Arr = calculateEmaSeries(assetCloses, ASSET_STRUCTURE_EMA_SLOW);
        const assetEma10 = assetEma10Arr.at(-1);
        const assetEma72 = assetEma72Arr.at(-1);
        const prevAssetEma10 = assetEma10Arr.length > 1 ? assetEma10Arr.at(-2) : assetEma10;
        const prevAssetEma72 = assetEma72Arr.length > 1 ? assetEma72Arr.at(-2) : assetEma72;
        const ema10Slope = assetEma10 - prevAssetEma10;
        const ema72Slope = assetEma72 - prevAssetEma72;
        const priceAboveEma10 = assetPrice > assetEma10;
        const priceAboveEma72 = assetPrice > assetEma72;
        const ema10AboveEma72 = assetEma10 > assetEma72;
        const bothAscending = ema10Slope > 0 && ema72Slope > 0;
        const isConfirmed = priceAboveEma10 && priceAboveEma72 && ema10AboveEma72 && bothAscending;

        assetReading = {
          price: assetPrice,
          ema10: assetEma10,
          ema72: assetEma72,
          emaFastPeriod: ASSET_STRUCTURE_EMA_FAST,
          emaSlowPeriod: ASSET_STRUCTURE_EMA_SLOW,
          priceAboveEma10,
          priceAboveEma72,
          ema10AboveEma72,
          ema10Slope,
          ema72Slope,
          bothAscending,
          isConfirmed,
          rsScore,
          isLeader: rsScore !== null ? rsScore >= 80 : isConfirmed
        };
      }
    }

    const isAssetConfirmed = Boolean(assetReading && assetReading.isConfirmed);
    const isMarketFavorable = Boolean(marketReading && marketReading.isFavorable);
    const isMarketEarlyRecovery = Boolean(marketReading && marketReading.isEarlyRecovery);

    return {
      marketCycle: marketReading ? {
        ...marketReading,
        role: 'context',
        contextLabel: isMarketFavorable
          ? 'Expansão (SMA 20 e SMA 200)'
          : (isMarketEarlyRecovery ? 'Recuperação Inicial (Preço > SMA 20, abaixo da SMA 200)' : 'Defesa / Transição (SMA 20 e SMA 200)')
      } : null,
      assetStructure: assetReading,
      isUnifiedConfig: MARKET_CYCLE_SMA_FAST === 20 && MARKET_CYCLE_SMA_SLOW === 200,
      isIndependentConfig: MARKET_CYCLE_SMA_FAST === 20 && MARKET_CYCLE_SMA_SLOW === 200,
      isAssetConfirmed,
      isBlockedByMarketCycle: false,
      canRecognizeOpportunity: isAssetConfirmed,
      riskGuidance: isMarketFavorable
        ? 'Contexto favorável no índice (SMA 20/200): risco operacional padrão conforme nota da oportunidade.'
        : 'Contexto cauteloso ou em transição no índice (SMA 20/200): dimensionar exposição com disciplina caso o ativo líder já apresente estrutura própria confirmada (SMA 20/200).'
    };
  }

  return {
    REGIMES,
    REGIME_METADATA,
    DEFAULT_BENCHMARKS,
    calculateTrueRange,
    calculateWilderATRSeries,
    calculateATRPercentageSeries,
    classifyDirection,
    calculateVolatility,
    combineRegime,
    derivePeriods,
    calculateDistribution,
    calculateRegimePerformance,
    MARKET_CYCLE_SMA_FAST,
    MARKET_CYCLE_SMA_SLOW,
    ASSET_STRUCTURE_SMA_FAST,
    ASSET_STRUCTURE_SMA_SLOW,
    OFFICIAL_SMA_FAST,
    OFFICIAL_SMA_SLOW,
    MARKET_CYCLE_EMA_FAST,
    MARKET_CYCLE_EMA_SLOW,
    ASSET_STRUCTURE_EMA_FAST,
    ASSET_STRUCTURE_EMA_SLOW,
    OFFICIAL_EMA_FAST,
    OFFICIAL_EMA_SLOW,
    METHODOLOGY_DISTINCTION_EXPLANATION,
    isFiiSymbol,
    isBdrSymbol,
    isNasdaqSymbol,
    getBenchmarkForAsset,
    calculateEmaSeries,
    scoreMarketCycleFromCandles,
    buildMarketCycleReadingsSeries,
    evaluateMarketAndAssetContext,
    validateMarketPermissionForBuy
  };
});
