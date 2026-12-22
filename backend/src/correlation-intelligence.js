'use strict';

const fs = require('node:fs');
const path = require('node:path');
const CorrelationModel = require('../../frontend/correlation-intelligence-model');
const BdrIntelligenceModel = require('../../frontend/bdr-intelligence-model');
const FuturesContractsModel = require('../../frontend/futures-contracts-model');
const tickerChart = require('./ticker-chart');
const trades = require('./trades');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FUNDAMENTUS_FILE = path.join(DATA_DIR, 'fundamentals-fundamentus.json');
const BDR_FUNDAMENTALS_FILE = path.join(DATA_DIR, 'fundamentals-bdr.json');
const NASDAQ_PRICES_FILE = path.join(DATA_DIR, 'nasdaq-daily-prices.json');

const KNOWN_STOCK_UNITS_11 = new Set([
  'TAEE11', 'KLBN11', 'SAPR11', 'BPAC11', 'SANB11', 'ALUP11', 'ENGI11', 'SULA11', 'TIET11', 'BPAN11', 'IGTI11', 'BRBI11'
]);

const KNOWN_FII_SEGMENTS = Object.freeze({
  HGLG11: 'FII Logística',
  XPLG11: 'FII Logística',
  BTLG11: 'FII Logística',
  VILG11: 'FII Logística',
  LVBI11: 'FII Logística',
  BRCO11: 'FII Logística',
  GGRC11: 'FII Logística',
  XPML11: 'FII Shoppings',
  VISC11: 'FII Shoppings',
  HSML11: 'FII Shoppings',
  MALL11: 'FII Shoppings',
  HGBS11: 'FII Shoppings',
  MXRF11: 'FII Papel / CRI',
  KNCR11: 'FII Papel / CRI',
  KNIP11: 'FII Papel / CRI',
  KNSC11: 'FII Papel / CRI',
  CPTS11: 'FII Papel / CRI',
  IRDM11: 'FII Papel / CRI',
  RECR11: 'FII Papel / CRI',
  HGCR11: 'FII Papel / CRI',
  VGIR11: 'FII Papel / CRI',
  RBRR11: 'FII Papel / CRI',
  HGRE11: 'FII Lajes Corporativas',
  PVBI11: 'FII Lajes Corporativas',
  BRCR11: 'FII Lajes Corporativas',
  JSRE11: 'FII Lajes Corporativas',
  RBRP11: 'FII Lajes Corporativas',
  KNRI11: 'FII Híbrido',
  HGRU11: 'FII Renda Urbana',
  TRXF11: 'FII Renda Urbana',
  ALZR11: 'FII Híbrido',
  BCFF11: 'FII Fundo de Fundos',
  RBRF11: 'FII Fundo de Fundos',
  KFOF11: 'FII Fundo de Fundos',
  VGIA11: 'Fiagro / Agro',
  KNCA11: 'Fiagro / Agro',
  RZAG11: 'Fiagro / Agro',
  SNAG11: 'Fiagro / Agro'
});

let cachedFundamentus = { mtimeMs: 0, data: null };
let cachedBdrFund = { mtimeMs: 0, data: null };
let cachedNasdaq = { mtimeMs: 0, data: null };

function readCachedJson(filePath, holder) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const stat = fs.statSync(filePath);
    if (holder.data && holder.mtimeMs === stat.mtimeMs) return holder.data;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    holder.mtimeMs = stat.mtimeMs;
    holder.data = parsed;
    return parsed;
  } catch {
    return null;
  }
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeSymbol(value) {
  return String(value || '').trim().toUpperCase();
}

function detectAssetClass(symbol, marketHint = '') {
  const sym = normalizeSymbol(symbol);
  const hint = normalizeText(marketHint);

  if (hint.includes('futur') || FuturesContractsModel.isFuturesTicker(sym)) {
    return CorrelationModel.ASSET_CLASSES.FUTURES;
  }
  if (hint.includes('bdr') || BdrIntelligenceModel.isBdrTicker(sym)) {
    return CorrelationModel.ASSET_CLASSES.BDR;
  }
  if (hint.includes('fii') || (/^[A-Z]{4}11$/.test(sym) && !KNOWN_STOCK_UNITS_11.has(sym))) {
    return CorrelationModel.ASSET_CLASSES.FII;
  }
  if (hint.includes('eua') || hint.includes('nasdaq') || hint.includes('nyse') || /^[A-Z]{1,5}$/.test(sym)) {
    return CorrelationModel.ASSET_CLASSES.STOCK_US;
  }
  if (/^[A-Z]{4}(3|4|5|6|11)$/.test(sym) || hint.includes('aco') || hint.includes('b3')) {
    return CorrelationModel.ASSET_CLASSES.STOCK_BR;
  }
  return CorrelationModel.ASSET_CLASSES.OTHER;
}

function deriveBrazilianEconomicFactors(sector, industry) {
  const s = normalizeText(sector);
  const ind = normalizeText(industry);
  const factors = [];

  if (ind.includes('banco') || s.includes('intermediarios financeiros')) {
    factors.push('Setor Bancário Brasileiro');
  }
  if (s.includes('petroleo') || ind.includes('petroleo') || ind.includes('gas')) {
    factors.push('Petróleo & Energia');
  }
  if (s.includes('mineracao') || ind.includes('minerais metalicos') || ind.includes('siderurgia')) {
    factors.push('Commodities Metálicas & Siderurgia');
  }
  if (s.includes('energia eletrica') || ind.includes('energia eletrica')) {
    factors.push('Energia Elétrica & Utilities');
  }
  if (s.includes('comercio') || ind.includes('varejo') || ind.includes('eletrodomesticos')) {
    factors.push('Varejo & Consumo Cíclico BR');
  }
  if (ind.includes('construcao') || ind.includes('incorporacoes')) {
    factors.push('Construção Civil & Imobiliário BR');
  }
  if (ind.includes('papel') || ind.includes('celulose') || ind.includes('madeira')) {
    factors.push('Papel & Celulose (Exportação)');
  }
  if (ind.includes('alimentos') || ind.includes('carnes') || ind.includes('agropecuaria')) {
    factors.push('Agronegócio & Proteínas');
  }
  if (ind.includes('programas') || ind.includes('software') || s.includes('tecnologia')) {
    factors.push('Tecnologia');
  }
  return factors;
}

function deriveUsEconomicFactors(sector, subsector) {
  const s = normalizeText(sector);
  const sub = normalizeText(subsector);
  const factors = [];
  if (s.includes('tecnologia') || s.includes('technology') || sub.includes('software') || sub.includes('internet') || sub.includes('semicondut') || sub.includes('cloud') || sub.includes('ia')) {
    factors.push('Tecnologia EUA');
  }
  if (s.includes('financeir') || s.includes('financial') || sub.includes('banc')) {
    factors.push('Setor Financeiro EUA');
  }
  if (s.includes('saude') || s.includes('health') || sub.includes('farma')) {
    factors.push('Saúde & Farmacêutico EUA');
  }
  if (s.includes('energia') || s.includes('energy') || sub.includes('petroleo')) {
    factors.push('Petróleo & Energia Global');
  }
  if (sub.includes('varejo') || sub.includes('retail') || sub.includes('e-commerce') || sub.includes('ecommerce')) {
    factors.push('Varejo & E-commerce EUA');
  } else if (sub.includes('bebida') || sub.includes('alimento') || sub.includes('beverage') || sub.includes('staples')) {
    factors.push('Consumo Básico EUA');
  }
  return factors;
}

function findBdrCatalogEntry(sym) {
  const norm = normalizeSymbol(sym);
  const direct = BdrIntelligenceModel.getBdrMetadata(norm);
  if (direct) return direct;
  // Permite resolver também pelo ticker americano (ex.: MSFT -> MSFT34, GOOGL -> GOGL34, KO -> COCA34)
  const rawCatalog = BdrIntelligenceModel.BDR_CATALOG;
  const catalog = Array.isArray(rawCatalog)
    ? rawCatalog
    : (rawCatalog && typeof rawCatalog === 'object' ? Object.values(rawCatalog) : []);
  return catalog.find(item => normalizeSymbol(item?.underlyingSymbol || item?.usTicker || item?.originTicker) === norm) || null;
}

function findBdrFundamentalsEntry(sym, usTicker) {
  const bdrFund = readCachedJson(BDR_FUNDAMENTALS_FILE, cachedBdrFund);
  if (!bdrFund || !bdrFund.companies) return { entry: null, updatedAt: bdrFund?.updatedAt || null };
  const list = Array.isArray(bdrFund.companies)
    ? bdrFund.companies
    : Object.values(bdrFund.companies);
  const normSym = normalizeSymbol(sym);
  const normUs = normalizeSymbol(usTicker);
  const entry = list.find(c =>
    normalizeSymbol(c?.ticker || c?.bdrTicker) === normSym ||
    (normUs && normalizeSymbol(c?.usTicker || c?.originTicker) === normUs)
  ) || null;
  return { entry, updatedAt: bdrFund.updatedAt || null };
}

function getNasdaqCandles(usTicker) {
  const norm = normalizeSymbol(usTicker);
  if (!norm) return { candles: [], updatedAt: null };
  const store = readCachedJson(NASDAQ_PRICES_FILE, cachedNasdaq);
  if (!store) return { candles: [], updatedAt: null };
  const seriesMap = store.prices || store.series || store.tickers || store;
  const raw = seriesMap[norm];
  if (!Array.isArray(raw)) return { candles: [], updatedAt: store.updatedAt || null };
  const candles = raw
    .map(c => ({
      date: String(c?.date || c?.time || '').slice(0, 10),
      close: Number(c?.close ?? c?.c)
    }))
    .filter(c => /^\d{4}-\d{2}-\d{2}$/.test(c.date) && Number.isFinite(c.close) && c.close > 0);
  return { candles, updatedAt: store.updatedAt || null };
}

function getB3Candles(symbol) {
  const b3 = tickerChart.loadB3History();
  if (!b3) return [];
  const raw = b3.get(normalizeSymbol(symbol));
  return Array.isArray(raw) ? raw : [];
}

/**
 * Resolve o perfil padronizado de qualquer ativo (Ação BR, BDR, FII, Futuro ou Ação EUA),
 * combinando dados históricos reais e metadados econômicos/de mercado.
 */
function resolveAssetProfile(symbol, options = {}) {
  const sym = normalizeSymbol(symbol);
  const marketHint = options.market || '';
  const assetClass = detectAssetClass(sym, marketHint);

  if (assetClass === CorrelationModel.ASSET_CLASSES.FUTURES) {
    const prefix = FuturesContractsModel.extractContractPrefix(sym) || sym;
    const spec = FuturesContractsModel.resolveContractSpec(sym);
    const cls = spec?.commodityClass || 'FINANCIAL';
    const economicFactors = [];
    const macroFactors = ['Derivativos B3'];

    if (cls === 'LIVESTOCK') {
      economicFactors.push('Pecuária', 'Commodities Agrícolas');
      macroFactors.push('Commodities Agrícolas', 'Exportação Agro');
    } else if (cls === 'AGRICULTURAL' || cls === 'GRAINS' || cls === 'SOFTS') {
      economicFactors.push('Commodities Agrícolas');
      macroFactors.push('Commodities Agrícolas', 'Câmbio USD/BRL');
    } else if (prefix === 'WDO' || prefix === 'DOL') {
      economicFactors.push('Câmbio USD/BRL');
      macroFactors.push('Câmbio USD/BRL', 'Juros Brasil');
    } else if (prefix === 'WIN' || prefix === 'IND') {
      economicFactors.push('Índice Ibovespa');
      macroFactors.push('Mercado Brasileiro', 'Renda Variável BR');
    } else if (prefix === 'DI1') {
      economicFactors.push('Taxa de Juros Brasil');
      macroFactors.push('Juros Brasil', 'Curva DI');
    }

    const candles = getB3Candles(sym);
    const lastDate = candles.length ? String(candles[candles.length - 1].time || candles[candles.length - 1].date || '').slice(0, 10) : null;

    return {
      symbol: sym,
      rootSymbol: prefix,
      underlyingSymbol: prefix,
      name: spec?.name || sym,
      assetClass,
      market: 'Futuros',
      sector: spec?.commodityClassLabel || 'Futuros',
      industry: spec?.name || prefix,
      economicFactors,
      country: 'Brasil',
      originCountry: 'Brasil',
      exchange: 'B3',
      benchmarkIndex: 'B3 Futuros',
      currency: 'BRL',
      originCurrency: spec?.quoteCurrency || 'BRL',
      macroFactors,
      candles,
      dataSource: candles.length ? 'B3 COTAHIST + Catálogo Futuros' : 'Catálogo Futuros B3',
      dataAsOf: lastDate,
      lastUpdatedAt: new Date().toISOString()
    };
  }

  if (assetClass === CorrelationModel.ASSET_CLASSES.BDR || assetClass === CorrelationModel.ASSET_CLASSES.STOCK_US) {
    const bdrMeta = findBdrCatalogEntry(sym);
    const usTicker = assetClass === CorrelationModel.ASSET_CLASSES.STOCK_US
      ? sym
      : normalizeSymbol(bdrMeta?.underlyingSymbol || bdrMeta?.usTicker || bdrMeta?.originTicker || '');
    const { entry: bdrFundEntry, updatedAt: bdrUpdatedAt } = findBdrFundamentalsEntry(sym, usTicker);

    const sector = bdrFundEntry?.sector || bdrMeta?.sector || 'Mercado Internacional';
    const subsector = bdrFundEntry?.subsector || bdrFundEntry?.industry || bdrMeta?.subsector || bdrMeta?.industry || null;
    const originExchange = bdrMeta?.exchange || bdrMeta?.originExchange || bdrFundEntry?.exchange || null;
    const benchmarkIndex = bdrMeta?.benchmarkName || bdrMeta?.benchmarkIndex ||
      (originExchange === 'NASDAQ' ? 'Nasdaq-100' : originExchange === 'NYSE' ? 'S&P 500' : null);
    const rawCountry = bdrMeta?.originCountry || bdrMeta?.country || 'Estados Unidos';
    const originCountry = rawCountry === 'EUA' ? 'Estados Unidos' : rawCountry;

    // Prioriza série B3 para BDRs e Nasdaq para ações US (com fallback cruzado se uma estiver vazia)
    let candles = assetClass === CorrelationModel.ASSET_CLASSES.BDR ? getB3Candles(sym) : [];
    let dataSource = 'B3 COTAHIST';
    let lastUpdatedAt = bdrUpdatedAt;

    if (!candles.length && usTicker) {
      const nq = getNasdaqCandles(usTicker);
      if (nq.candles.length) {
        candles = nq.candles;
        dataSource = 'NASDAQ Daily Cache';
        lastUpdatedAt = nq.updatedAt || bdrUpdatedAt;
      }
    }
    if (!candles.length && bdrMeta?.bdrTicker) {
      const b3Alt = getB3Candles(bdrMeta.bdrTicker);
      if (b3Alt.length) {
        candles = b3Alt;
        dataSource = 'B3 COTAHIST (BDR)';
      }
    }

    const lastDate = candles.length ? String(candles[candles.length - 1].time || candles[candles.length - 1].date || '').slice(0, 10) : null;
    const macroFactors = ['Mercado Americano'];
    if (benchmarkIndex) macroFactors.push(`Índice ${benchmarkIndex}`);
    if (assetClass === CorrelationModel.ASSET_CLASSES.BDR) {
      macroFactors.push('Câmbio USD/BRL');
    }

    return {
      symbol: sym,
      rootSymbol: usTicker || sym,
      underlyingSymbol: usTicker || sym,
      name: bdrMeta?.name || bdrFundEntry?.name || sym,
      assetClass,
      market: assetClass === CorrelationModel.ASSET_CLASSES.BDR ? 'BDR' : 'EUA',
      sector,
      industry: subsector,
      subsector,
      economicFactors: deriveUsEconomicFactors(sector, subsector),
      country: assetClass === CorrelationModel.ASSET_CLASSES.BDR ? 'Brasil' : originCountry,
      originCountry,
      exchange: assetClass === CorrelationModel.ASSET_CLASSES.BDR ? 'B3' : originExchange,
      originExchange,
      benchmarkIndex,
      currency: assetClass === CorrelationModel.ASSET_CLASSES.BDR ? 'BRL' : 'USD',
      originCurrency: 'USD',
      macroFactors,
      candles,
      dataSource: `${dataSource} + Inteligência BDR`,
      dataAsOf: lastDate,
      lastUpdatedAt: lastUpdatedAt || new Date().toISOString()
    };
  }

  if (assetClass === CorrelationModel.ASSET_CLASSES.FII) {
    const candles = getB3Candles(sym);
    const segment = KNOWN_FII_SEGMENTS[sym] || 'FII Geral';
    const lastDate = candles.length ? String(candles[candles.length - 1].time || candles[candles.length - 1].date || '').slice(0, 10) : null;

    return {
      symbol: sym,
      rootSymbol: sym.slice(0, 4),
      underlyingSymbol: sym,
      name: options.name || `${sym} (FII)`,
      assetClass,
      market: 'FII',
      sector: 'Fundos Imobiliários',
      industry: segment,
      segment,
      economicFactors: [segment],
      country: 'Brasil',
      originCountry: 'Brasil',
      exchange: 'B3',
      benchmarkIndex: 'IFIX',
      currency: 'BRL',
      originCurrency: 'BRL',
      macroFactors: ['Mercado Imobiliário BR', 'Juros Brasil (Selic)'],
      candles,
      dataSource: 'B3 COTAHIST + Classificação FII',
      dataAsOf: lastDate,
      lastUpdatedAt: new Date().toISOString()
    };
  }

  // Ações Brasileiras (STOCK_BR) e demais instrumentos B3
  const fundData = readCachedJson(FUNDAMENTUS_FILE, cachedFundamentus);
  const compEntry = fundData?.companies?.[sym] || null;
  const companyName = compEntry?.company?.name || options.name || sym;
  const sector = compEntry?.company?.sector || null;
  const industry = compEntry?.company?.industry || null;
  const candles = getB3Candles(sym);
  const lastDate = candles.length ? String(candles[candles.length - 1].time || candles[candles.length - 1].date || '').slice(0, 10) : null;

  return {
    symbol: sym,
    rootSymbol: sym.slice(0, 4),
    underlyingSymbol: sym.slice(0, 4),
    name: companyName,
    assetClass,
    market: 'Ações',
    sector,
    industry,
    economicFactors: deriveBrazilianEconomicFactors(sector, industry),
    country: 'Brasil',
    originCountry: 'Brasil',
    exchange: 'B3',
    benchmarkIndex: 'IBOV',
    currency: 'BRL',
    originCurrency: 'BRL',
    macroFactors: ['Mercado Brasileiro'],
    candles,
    dataSource: compEntry ? 'B3 COTAHIST + Fundamentus' : 'B3 COTAHIST',
    dataAsOf: lastDate,
    lastUpdatedAt: fundData?.updatedAt || new Date().toISOString()
  };
}

/**
 * Avalia um ativo candidato contra uma lista explícita de posições abertas (reutilizável por qualquer módulo).
 */
function evaluateAgainstPositions(candidateInput, openPositions = [], config = {}, options = {}) {
  const candidateSym = typeof candidateInput === 'string' ? candidateInput : candidateInput?.symbol;
  const candidateMarket = typeof candidateInput === 'object' ? candidateInput?.market : '';
  const candidateProfile = resolveAssetProfile(candidateSym, {
    market: candidateMarket,
    name: typeof candidateInput === 'object' ? candidateInput?.name : undefined
  });

  const openProfiles = (Array.isArray(openPositions) ? openPositions : [])
    .filter(p => p && (p.symbol || p.ticker || p.asset))
    .map(p => {
      const posSym = normalizeSymbol(p.symbol || p.ticker || p.asset);
      const profile = resolveAssetProfile(posSym, {
        market: p.market || p.assetClass || '',
        name: p.name
      });
      return {
        ...profile,
        positionId: p.id || p.positionId || null,
        direction: p.direction || 'long'
      };
    });

  return CorrelationModel.evaluateCandidateAgainstPortfolio(candidateProfile, openProfiles, config, options);
}

/**
 * Avalia um ativo candidato contra as posições abertas reais do usuário autenticado.
 */
async function evaluateForUser(userId, payload = {}) {
  const symbol = normalizeSymbol(payload.symbol || payload.ticker || payload.asset);
  if (!symbol) {
    const err = new Error('Informe o ticker do ativo para avaliar correlação.');
    err.status = 400;
    throw err;
  }

  let openPositions = [];
  if (Array.isArray(payload.openPositions)) {
    openPositions = payload.openPositions;
  } else if (userId) {
    const listFn = typeof trades.listPlans === 'function' ? trades.listPlans : trades.list;
    const allTrades = typeof listFn === 'function' ? await listFn(userId).catch(() => []) : [];
    openPositions = (Array.isArray(allTrades) ? allTrades : [])
      .filter(t => String(t.status || '').toLowerCase() === 'open')
      .map(t => ({
        id: t.id,
        symbol: t.ticker || t.asset || t.symbol,
        market: t.market || t.metadata?.market || '',
        direction: t.direction || 'long'
      }));
  }

  const config = {
    windowDays: payload.windowDays ?? payload.window,
    minAlignedObservations: payload.minAlignedObservations,
    maxStaleDays: payload.maxStaleDays,
    thresholds: payload.thresholds
  };

  return evaluateAgainstPositions(
    { symbol, market: payload.market || '' },
    openPositions,
    config,
    { referenceDate: payload.referenceDate }
  );
}

module.exports = {
  resolveAssetProfile,
  evaluateAgainstPositions,
  evaluateForUser,
  detectAssetClass
};
