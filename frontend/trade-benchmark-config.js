/**
 * Ninja Swing Trade — Configuração Centralizada de Benchmarks por Ativo e Mercado
 *
 * Fonte única de verdade para associar ativos operados aos seus índices ou
 * benchmarks de referência (ex.: Ações B3 → IBOV, BDRs → BDRX, FIIs → IFIX,
 * Nasdaq/US → NASDAQ/SP500, Futuros de Índice → IBOV, e reconhecimento explícito
 * quando não há benchmark configurado).
 *
 * Permite sobrescritas por ativo/mercado sem espalhar regras fixas pelo frontend.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TradeBenchmarkConfig = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const BENCHMARKS = Object.freeze({
    IBOV: Object.freeze({
      id: 'IBOV',
      symbol: 'IBOV',
      chartTicker: 'IBOV',
      name: 'Ibovespa',
      fullName: 'Índice Bovespa (IBOV)',
      market: 'BR',
      exchange: 'B3'
    }),
    IFIX: Object.freeze({
      id: 'IFIX',
      symbol: 'IFIX',
      chartTicker: 'IFIX',
      name: 'IFIX',
      fullName: 'Índice de Fundos Imobiliários (IFIX)',
      market: 'BR',
      exchange: 'B3'
    }),
    BDRX: Object.freeze({
      id: 'BDRX',
      symbol: 'BDRX',
      chartTicker: 'BDRX',
      name: 'BDRX',
      fullName: 'Índice de BDRs Não Patrocinados (BDRX)',
      market: 'BR',
      exchange: 'B3'
    }),
    SMLL: Object.freeze({
      id: 'SMLL',
      symbol: 'SMLL',
      chartTicker: 'SMLL',
      name: 'Small Caps (SMLL)',
      fullName: 'Índice Small Cap B3 (SMLL)',
      market: 'BR',
      exchange: 'B3'
    }),
    SP500: Object.freeze({
      id: 'SP500',
      symbol: 'SP500',
      chartTicker: 'SPX',
      name: 'S&P 500',
      fullName: 'S&P 500 Index (SPX)',
      market: 'US',
      exchange: 'NYSE / NASDAQ'
    }),
    NASDAQ: Object.freeze({
      id: 'NASDAQ',
      symbol: 'NASDAQ',
      chartTicker: 'NDX',
      name: 'Nasdaq-100',
      fullName: 'Nasdaq-100 Index (NDX)',
      market: 'US',
      exchange: 'NASDAQ'
    })
  });

  // Unidades B3 terminadas em 11 que são ações (não FIIs)
  const B3_STOCK_UNITS = new Set([
    'TAEE11', 'KLBN11', 'SAPR11', 'BPAC11', 'SANB11',
    'ALUP11', 'ENGI11', 'SULA11', 'TIET11', 'BPAN11',
    'IGTI11', 'RNEW11', 'ALPA11'
  ]);

  // Famílias de contratos futuros com benchmark de índice explícito
  const FUTURES_FAMILY_BENCHMARKS = Object.freeze({
    WIN: 'IBOV',
    IND: 'IBOV',
    WSP: 'SP500',
    ISP: 'SP500'
  });

  // Mapeamento padrão por mercado (extensível via overrides)
  const DEFAULT_MARKET_BENCHMARKS = Object.freeze({
    ACOES: 'IBOV',
    'AÇÕES': 'IBOV',
    B3: 'IBOV',
    BR: 'IBOV',
    IBOV: 'IBOV',
    STOCK_IBOV: 'IBOV',
    STOCK_B3: 'IBOV',
    STOCK_OTHER: 'IBOV',
    SMALLCAPS: 'SMLL',
    SMLL: 'SMLL',
    BDR: 'BDRX',
    BDRS: 'BDRX',
    BDRX: 'BDRX',
    FII: 'IFIX',
    FIIS: 'IFIX',
    IFIX: 'IFIX',
    NASDAQ: 'NASDAQ',
    US_TECH: 'NASDAQ',
    EUA: 'SP500',
    US: 'SP500',
    USA: 'SP500',
    NYSE: 'SP500',
    SP500: 'SP500',
    FUTUROS: null, // resolvido por família do contrato; demais contratos ficam sem benchmark
    FUT: null,
    CRIPTO: null,
    CRYPTO: null
  });

  // Referências explícitas por ativo (sobrescrevem o padrão do mercado quando aplicável)
  // Ex.: ativos internacionais listados diretamente podem apontar para NASDAQ ou SP500,
  // e o usuário/produto pode customizar qualquer ticker via setOverrides/registerAssetOverride.
  const DEFAULT_ASSET_BENCHMARKS = Object.freeze({
    AMZO34: 'BDRX',
    AAPL34: 'BDRX',
    MSFT34: 'BDRX',
    NVDC34: 'BDRX',
    GOGL34: 'BDRX',
    M1TA34: 'BDRX',
    TSLA34: 'BDRX',
    NFLX34: 'BDRX',
    AVGO34: 'BDRX',
    A1MD34: 'BDRX',
    AMZN: 'NASDAQ',
    AAPL: 'NASDAQ',
    MSFT: 'NASDAQ',
    NVDA: 'NASDAQ',
    GOOGL: 'NASDAQ',
    GOOG: 'NASDAQ',
    META: 'NASDAQ',
    TSLA: 'NASDAQ',
    NFLX: 'NASDAQ',
    AVGO: 'NASDAQ',
    AMD: 'NASDAQ',
    QQQ: 'NASDAQ',
    SPY: 'SP500',
    BRK: 'SP500',
    JPM: 'SP500',
    WMT: 'SP500',
    JNJ: 'SP500',
    DIS: 'SP500',
    KO: 'SP500',
    NKE: 'SP500',
    XOM: 'SP500',
    CVX: 'SP500'
  });

  const runtimeAssetOverrides = new Map();
  const runtimeMarketOverrides = new Map();

  function stripAccents(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toUpperCase();
  }

  function normalizeSymbol(symbol) {
    return String(symbol || '').trim().toUpperCase();
  }

  function normalizeBenchmarkId(benchmarkId) {
    if (benchmarkId === null || benchmarkId === undefined || benchmarkId === '') return null;
    const key = stripAccents(benchmarkId);
    if (key === 'NONE' || key === 'NULL' || key === 'SEM_BENCHMARK') return null;
    if (key === '^BVSP' || key === 'IBOVESPA') return 'IBOV';
    if (key === 'SPX' || key === '^GSPC' || key === 'S&P 500' || key === 'S&P500') return 'SP500';
    if (key === 'NDX' || key === '^NDX' || key === 'NASDAQ 100' || key === 'NASDAQ-100') return 'NASDAQ';
    return BENCHMARKS[key] ? key : null;
  }

  function extractFuturesFamily(symbol) {
    const sym = normalizeSymbol(symbol);
    const match = sym.match(/^([A-Z0-9]{2,8}?)(?:FUT|[FGHJKMNQUVXZ]\d{1,2})$/);
    return match ? match[1] : sym;
  }

  function getBenchmarkDefinition(benchmarkId) {
    const id = normalizeBenchmarkId(benchmarkId);
    return id ? (BENCHMARKS[id] || null) : null;
  }

  function registerAssetOverride(symbol, benchmarkId) {
    const sym = normalizeSymbol(symbol);
    if (!sym) return;
    if (benchmarkId === null) {
      runtimeAssetOverrides.set(sym, null);
      return;
    }
    const norm = normalizeBenchmarkId(benchmarkId);
    if (norm) runtimeAssetOverrides.set(sym, norm);
  }

  function registerMarketOverride(market, benchmarkId) {
    const mkt = stripAccents(market);
    if (!mkt) return;
    if (benchmarkId === null) {
      runtimeMarketOverrides.set(mkt, null);
      return;
    }
    const norm = normalizeBenchmarkId(benchmarkId);
    if (norm) runtimeMarketOverrides.set(mkt, norm);
  }

  function clearOverrides() {
    runtimeAssetOverrides.clear();
    runtimeMarketOverrides.clear();
  }

  function buildResult(benchmarkId, context) {
    const def = getBenchmarkDefinition(benchmarkId);
    if (!def) {
      return {
        configured: false,
        benchmarkId: null,
        chartTicker: null,
        benchmarkName: null,
        benchmarkFullName: null,
        benchmarkMarket: null,
        exchange: null,
        source: context.source || 'unconfigured',
        reason: context.reason || 'Benchmark não configurado para este ativo ou mercado.'
      };
    }
    return {
      configured: true,
      benchmarkId: def.id,
      chartTicker: def.chartTicker,
      benchmarkName: def.name,
      benchmarkFullName: def.fullName,
      benchmarkMarket: def.market,
      exchange: def.exchange,
      source: context.source || 'market_default',
      reason: context.reason || null
    };
  }

  /**
   * Resolve o benchmark configurado para um ativo considerando:
   * 1. Configuração customizada passada na chamada ou sobrescrita em runtime (por ativo)
   * 2. Sobrescrita por mercado em runtime ou customConfig
   * 3. Regras explícitas do mercado selecionado (BDR, FII, Futuros, Cripto, EUA, Nasdaq, Ações)
   * 4. Padrão do ativo (ex.: sufixo BDR 31-35/39, FII 11 exceto Units, tabela de ativos internacionais)
   * 5. Reconhecimento explícito de "não configurado" quando o mercado/contrato não possui benchmark
   */
  function resolveBenchmark({ symbol, market, assetClass, customConfig } = {}) {
    const sym = normalizeSymbol(symbol);
    const mktKey = stripAccents(market);
    const clsKey = stripAccents(assetClass);

    if (!sym) {
      return buildResult(null, {
        source: 'missing_symbol',
        reason: 'Selecione um ativo para identificar o benchmark.'
      });
    }

    // Não usar o próprio índice como benchmark dele mesmo
    if (BENCHMARKS[sym] || sym === 'SPX' || sym === 'NDX' || sym === '^BVSP') {
      return buildResult(null, {
        source: 'self_index',
        reason: `${sym} já é um índice de referência.`
      });
    }

    // 1. Custom config por ativo (passado na chamada)
    const customAssets = customConfig && customConfig.assets && typeof customConfig.assets === 'object'
      ? customConfig.assets
      : null;
    if (customAssets && Object.prototype.hasOwnProperty.call(customAssets, sym)) {
      const target = customAssets[sym];
      return buildResult(target, {
        source: 'custom_asset_config',
        reason: target ? null : `Benchmark explicitamente desativado para ${sym}.`
      });
    }

    // 2. Runtime override por ativo
    if (runtimeAssetOverrides.has(sym)) {
      const target = runtimeAssetOverrides.get(sym);
      return buildResult(target, {
        source: 'runtime_asset_override',
        reason: target ? null : `Benchmark explicitamente desativado para ${sym}.`
      });
    }

    // 3. Custom config / runtime override por mercado
    const customMarkets = customConfig && customConfig.markets && typeof customConfig.markets === 'object'
      ? customConfig.markets
      : null;
    if (mktKey && customMarkets) {
      const matchedKey = Object.keys(customMarkets).find(k => stripAccents(k) === mktKey);
      if (matchedKey) {
        const target = customMarkets[matchedKey];
        return buildResult(target, {
          source: 'custom_market_config',
          reason: target ? null : `Benchmark não configurado para o mercado ${market}.`
        });
      }
    }
    if (mktKey && runtimeMarketOverrides.has(mktKey)) {
      const target = runtimeMarketOverrides.get(mktKey);
      return buildResult(target, {
        source: 'runtime_market_override',
        reason: target ? null : `Benchmark não configurado para o mercado ${market}.`
      });
    }

    // 4. Mercado explicitamente selecionado: Futuros e Cripto
    if (mktKey === 'CRIPTO' || mktKey === 'CRYPTO' || clsKey === 'CRIPTO' || clsKey === 'CRYPTO') {
      return buildResult(null, {
        source: 'market_no_benchmark',
        reason: 'Benchmark não configurado para o mercado de Cripto.'
      });
    }

    if (mktKey === 'FUTUROS' || mktKey === 'FUT' || clsKey === 'FUTURES' || clsKey === 'FUTUROS') {
      const family = extractFuturesFamily(sym);
      const futBench = FUTURES_FAMILY_BENCHMARKS[family] || null;
      return buildResult(futBench, {
        source: futBench ? 'futures_family_config' : 'futures_no_benchmark',
        reason: futBench ? null : `Benchmark não configurado para o contrato futuro ${sym}.`
      });
    }

    // 5. BDR explícito por mercado, classe ou sufixo B3 (31, 32, 33, 34, 35, 39)
    if (
      mktKey === 'BDR' || mktKey === 'BDRS' || mktKey === 'BDRX' ||
      clsKey === 'BDR' || clsKey === 'BDRS' ||
      /^[A-Z0-9]{4}(31|32|33|34|35|39)$/.test(sym)
    ) {
      return buildResult('BDRX', { source: 'bdr_market_config' });
    }

    // 6. FII explícito por mercado, classe ou sufixo 11 (excluindo Units de ações B3)
    if (
      mktKey === 'FII' || mktKey === 'FIIS' || mktKey === 'IFIX' ||
      clsKey === 'FII' || clsKey === 'FIIS' ||
      (/^[A-Z]{4}11$/.test(sym) && !B3_STOCK_UNITS.has(sym))
    ) {
      return buildResult('IFIX', { source: 'fii_market_config' });
    }

    // 7. Ativos listados diretamente na tabela centralizada (ex.: AMZN, AAPL, MSFT, NVDA, SPY)
    if (Object.prototype.hasOwnProperty.call(DEFAULT_ASSET_BENCHMARKS, sym)) {
      return buildResult(DEFAULT_ASSET_BENCHMARKS[sym], { source: 'asset_default_config' });
    }

    // 8. Mercado explícito no mapeamento padrão (Ações, Nasdaq, EUA/US, Small Caps)
    if (mktKey && Object.prototype.hasOwnProperty.call(DEFAULT_MARKET_BENCHMARKS, mktKey)) {
      return buildResult(DEFAULT_MARKET_BENCHMARKS[mktKey], { source: 'market_default_config' });
    }
    if (clsKey && Object.prototype.hasOwnProperty.call(DEFAULT_MARKET_BENCHMARKS, clsKey)) {
      return buildResult(DEFAULT_MARKET_BENCHMARKS[clsKey], { source: 'asset_class_default_config' });
    }

    // 9. Heurística segura por ticker: ação brasileira B3 (4 letras + 3/4/5/6/11 unit)
    if (/^[A-Z]{4}(3|4|5|6|11)$/.test(sym)) {
      return buildResult('IBOV', { source: 'b3_stock_pattern' });
    }

    // 10. Ação internacional sem override explícito (1-5 letras puras, ex.: ticker US)
    if (/^[A-Z]{1,5}$/.test(sym) && !['BTC', 'ETH', 'SOL', 'XRP', 'ADA', 'BNB', 'DOGE', 'AVAX', 'DOT', 'LINK'].includes(sym)) {
      return buildResult('SP500', { source: 'us_equity_default' });
    }

    return buildResult(null, {
      source: 'unconfigured',
      reason: `Benchmark não configurado para ${sym}.`
    });
  }

  function listBenchmarks() {
    return Object.values(BENCHMARKS);
  }

  return {
    BENCHMARKS,
    DEFAULT_MARKET_BENCHMARKS,
    DEFAULT_ASSET_BENCHMARKS,
    FUTURES_FAMILY_BENCHMARKS,
    B3_STOCK_UNITS,
    normalizeSymbol,
    normalizeBenchmarkId,
    getBenchmarkDefinition,
    resolveBenchmark,
    registerAssetOverride,
    registerMarketOverride,
    clearOverrides,
    listBenchmarks
  };
});
