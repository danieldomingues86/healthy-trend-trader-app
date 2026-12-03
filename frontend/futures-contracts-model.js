/**
 * HEALTHY TREND TRADER — FUTURES CONTRACTS MODEL
 *
 * Catálogo centralizado de contratos futuros, classes (Agrícolas, Pecuários, Financeiros),
 * identidade visual temática e cálculo financeiro por contrato.
 * Fonte única para Novo Trade e Inteligência de Futuros.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.FuturesContractsModel = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const COMMODITY_CLASSES = Object.freeze({
    AGRICULTURAL: {
      key: 'AGRICULTURAL',
      label: 'Agrícolas',
      badgeLabel: 'Futuros Agrícolas',
      defaultImage: 'assets/futures/corn.jpg'
    },
    LIVESTOCK: {
      key: 'LIVESTOCK',
      label: 'Pecuários',
      badgeLabel: 'Futuros Pecuários',
      defaultImage: 'assets/futures/cattle.jpg'
    },
    FINANCIAL: {
      key: 'FINANCIAL',
      label: 'Financeiros',
      badgeLabel: 'Futuros Financeiros',
      defaultImage: 'assets/futures/financial.jpg'
    }
  });

  const FUTURES_CONTRACTS = {
    CCM: {
      prefix: 'CCM',
      name: 'Milho',
      fullName: 'Contrato Futuro de Milho',
      commodityClass: 'AGRICULTURAL',
      commodityClassLabel: 'Futuros Agrícolas',
      multiplier: 450,
      unit: 'sacas/contrato',
      quoteUnit: 'R$/saca',
      lotSize: 1,
      tickSize: 0.01,
      tickValue: 4.5,
      imagePath: 'assets/futures/corn.jpg',
      ctaLabel: 'Consultar fundamentos do milho'
    },
    BGI: {
      prefix: 'BGI',
      name: 'Boi Gordo',
      fullName: 'Contrato Futuro de Boi Gordo',
      commodityClass: 'LIVESTOCK',
      commodityClassLabel: 'Futuros Pecuários',
      multiplier: 330,
      unit: 'arrobas/contrato',
      quoteUnit: 'R$/@',
      lotSize: 1,
      tickSize: 0.05,
      tickValue: 16.5,
      imagePath: 'assets/futures/cattle.jpg',
      ctaLabel: 'Consultar fundamentos do boi gordo'
    },
    ICF: {
      prefix: 'ICF',
      name: 'Café Arábica',
      fullName: 'Contrato Futuro de Café Arábica',
      commodityClass: 'AGRICULTURAL',
      commodityClassLabel: 'Futuros Agrícolas',
      multiplier: 100,
      unit: 'sacas/contrato',
      quoteUnit: 'US$/saca',
      lotSize: 1,
      tickSize: 0.05,
      tickValue: 5.0,
      imagePath: 'assets/futures/coffee.jpg',
      ctaLabel: 'Consultar fundamentos do café'
    },
    SJC: {
      prefix: 'SJC',
      name: 'Soja',
      fullName: 'Contrato Futuro de Soja Financeira',
      commodityClass: 'AGRICULTURAL',
      commodityClassLabel: 'Futuros Agrícolas',
      multiplier: 450,
      unit: 'sacas/contrato',
      quoteUnit: 'US$/saca',
      lotSize: 1,
      tickSize: 0.01,
      tickValue: 4.5,
      imagePath: 'assets/futures/corn.jpg',
      ctaLabel: 'Consultar fundamentos da soja'
    },
    WIN: {
      prefix: 'WIN',
      name: 'Mini Índice',
      fullName: 'Mini Contrato Futuro de Ibovespa',
      commodityClass: 'FINANCIAL',
      commodityClassLabel: 'Futuros Financeiros',
      multiplier: 0.2,
      unit: 'R$/ponto',
      quoteUnit: 'pontos',
      lotSize: 1,
      tickSize: 5,
      tickValue: 1.0,
      imagePath: 'assets/futures/financial.jpg',
      ctaLabel: 'Consultar fundamentos do mini índice'
    },
    IND: {
      prefix: 'IND',
      name: 'Índice Cheio',
      fullName: 'Contrato Futuro de Ibovespa Cheio',
      commodityClass: 'FINANCIAL',
      commodityClassLabel: 'Futuros Financeiros',
      multiplier: 1,
      unit: 'R$/ponto',
      quoteUnit: 'pontos',
      lotSize: 1,
      tickSize: 5,
      tickValue: 5.0,
      imagePath: 'assets/futures/financial.jpg',
      ctaLabel: 'Consultar fundamentos do índice cheio'
    },
    WDO: {
      prefix: 'WDO',
      name: 'Mini Dólar',
      fullName: 'Mini Contrato Futuro de Dólar',
      commodityClass: 'FINANCIAL',
      commodityClassLabel: 'Futuros Financeiros',
      multiplier: 10,
      unit: 'US$ 10 mil/contrato',
      quoteUnit: 'R$/US$ 1.000',
      lotSize: 1,
      tickSize: 0.5,
      tickValue: 5.0,
      imagePath: 'assets/futures/financial.jpg',
      ctaLabel: 'Consultar fundamentos do mini dólar'
    },
    DOL: {
      prefix: 'DOL',
      name: 'Dólar Cheio',
      fullName: 'Contrato Futuro de Dólar Comercial',
      commodityClass: 'FINANCIAL',
      commodityClassLabel: 'Futuros Financeiros',
      multiplier: 50,
      unit: 'US$ 50 mil/contrato',
      quoteUnit: 'R$/US$ 1.000',
      lotSize: 1,
      tickSize: 0.5,
      tickValue: 25.0,
      imagePath: 'assets/futures/financial.jpg',
      ctaLabel: 'Consultar fundamentos do dólar cheio'
    },
    BIT: {
      prefix: 'BIT',
      name: 'Bitcoin Futuro',
      fullName: 'Contrato Futuro de Bitcoin',
      commodityClass: 'FINANCIAL',
      commodityClassLabel: 'Futuros Financeiros',
      multiplier: 0.01,
      unit: 'BTC/contrato',
      quoteUnit: 'R$/BTC',
      lotSize: 1,
      tickSize: 10,
      tickValue: 0.1,
      imagePath: 'assets/futures/financial.jpg',
      ctaLabel: 'Consultar fundamentos do bitcoin futuro'
    }
  };

  const CONTRACT_ALIASES = {
    MILHO: 'CCM',
    BOI: 'BGI',
    'BOI GORDO': 'BGI',
    MINIINDICE: 'WIN',
    'MINI INDICE': 'WIN',
    MINIDOLAR: 'WDO',
    'MINI DOLAR': 'WDO',
    DOLAR: 'WDO',
    CAFE: 'ICF',
    SOJA: 'SJC'
  };

  function normalizeText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toUpperCase();
  }

  function isFuturesMarket(market) {
    const norm = normalizeText(market);
    return norm === 'FUTUROS' || norm === 'FUTURES' || norm === 'BMF' || norm.includes('FUTUR');
  }

  function extractContractPrefix(ticker) {
    const clean = normalizeText(ticker);
    if (!clean) return '';
    if (CONTRACT_ALIASES[clean]) return CONTRACT_ALIASES[clean];
    const match = clean.match(/^([A-Z]{3,4})([FGHJKMNQUVXZ]\d{2})?$/);
    if (match && FUTURES_CONTRACTS[match[1]]) {
      return match[1];
    }
    const prefix3 = clean.slice(0, 3);
    if (FUTURES_CONTRACTS[prefix3]) {
      return prefix3;
    }
    return '';
  }

  function isFuturesTicker(ticker) {
    return Boolean(extractContractPrefix(ticker));
  }

  function resolveContractSpec(ticker, customMultiplier = null) {
    const cleanTicker = normalizeText(ticker);
    const prefix = extractContractPrefix(cleanTicker);
    const baseSpec = prefix ? FUTURES_CONTRACTS[prefix] : null;
    const parsedCustom = Number(customMultiplier);
    const hasValidCustom = Number.isFinite(parsedCustom) && parsedCustom > 0;

    if (baseSpec) {
      const effectiveMultiplier = hasValidCustom ? parsedCustom : baseSpec.multiplier;
      const tickSize = Number(baseSpec.tickSize) > 0 ? Number(baseSpec.tickSize) : 0.01;
      const tickValue = Number((effectiveMultiplier * tickSize).toFixed(4));
      return {
        ticker: cleanTicker || baseSpec.prefix,
        prefix: baseSpec.prefix,
        name: baseSpec.name,
        fullName: baseSpec.fullName,
        commodityClass: baseSpec.commodityClass || 'FINANCIAL',
        commodityClassLabel: baseSpec.commodityClassLabel || COMMODITY_CLASSES[baseSpec.commodityClass]?.badgeLabel || 'Futuros',
        multiplier: effectiveMultiplier,
        catalogMultiplier: baseSpec.multiplier,
        unit: baseSpec.unit,
        quoteUnit: baseSpec.quoteUnit,
        lotSize: baseSpec.lotSize || 1,
        tickSize,
        tickValue,
        imagePath: baseSpec.imagePath || COMMODITY_CLASSES[baseSpec.commodityClass]?.defaultImage || 'assets/futures/financial.jpg',
        ctaLabel: baseSpec.ctaLabel || `Consultar fundamentos de ${baseSpec.name.toLowerCase()}`,
        isKnown: true,
        isCustomMultiplier: hasValidCustom && parsedCustom !== baseSpec.multiplier
      };
    }

    const fallbackMult = hasValidCustom ? parsedCustom : 1;
    const fallbackTickSize = 0.01;
    return {
      ticker: cleanTicker || 'FUTURO',
      prefix: cleanTicker.slice(0, 3) || 'FUT',
      name: cleanTicker || 'Contrato Futuro',
      fullName: cleanTicker ? `Contrato Futuro (${cleanTicker})` : 'Contrato Futuro',
      commodityClass: 'FINANCIAL',
      commodityClassLabel: 'Futuros',
      multiplier: fallbackMult,
      catalogMultiplier: null,
      unit: 'por ponto/unidade',
      quoteUnit: 'R$/unidade',
      lotSize: 1,
      tickSize: fallbackTickSize,
      tickValue: Number((fallbackMult * fallbackTickSize).toFixed(4)),
      imagePath: 'assets/futures/financial.jpg',
      ctaLabel: 'Consultar fundamentos do contrato',
      isKnown: false,
      isCustomMultiplier: hasValidCustom
    };
  }

  function registerContractSpec(prefix, spec) {
    const key = normalizeText(prefix);
    const mult = Number(spec?.multiplier);
    if (!key || !Number.isFinite(mult) || mult <= 0) return null;
    const commodityClass = COMMODITY_CLASSES[spec?.commodityClass] ? spec.commodityClass : 'FINANCIAL';
    const tickSize = Number(spec.tickSize) > 0 ? Number(spec.tickSize) : 0.01;
    FUTURES_CONTRACTS[key] = {
      prefix: key,
      name: String(spec.name || key),
      fullName: String(spec.fullName || `Contrato Futuro de ${spec.name || key}`),
      commodityClass,
      commodityClassLabel: String(spec.commodityClassLabel || COMMODITY_CLASSES[commodityClass].badgeLabel),
      multiplier: mult,
      unit: String(spec.unit || 'por unidade'),
      quoteUnit: String(spec.quoteUnit || 'R$/unidade'),
      lotSize: Math.max(1, Math.floor(Number(spec.lotSize) || 1)),
      tickSize,
      tickValue: Number((mult * tickSize).toFixed(4)),
      imagePath: String(spec.imagePath || COMMODITY_CLASSES[commodityClass].defaultImage),
      ctaLabel: String(spec.ctaLabel || `Consultar fundamentos de ${String(spec.name || key).toLowerCase()}`)
    };
    return FUTURES_CONTRACTS[key];
  }

  function listContractsByClass(classKey = null) {
    const all = Object.values(FUTURES_CONTRACTS);
    if (!classKey || classKey === 'ALL') return all;
    const norm = normalizeText(classKey);
    return all.filter(c => c.commodityClass === norm);
  }

  function calculateFuturesRiskMetrics({ entry, stop, atr = 0, quantity = 0, multiplier = 1 } = {}) {
    const entryPrice = Number(entry) || 0;
    const stopPrice = Number(stop) || 0;
    const atrValue = Number(atr) || 0;
    const qty = Math.max(0, Math.floor(Number(quantity) || 0));
    const mult = Number(multiplier) > 0 ? Number(multiplier) : 1;

    const priceDistance = entryPrice > 0 && stopPrice > 0 ? Math.abs(entryPrice - stopPrice) : 0;
    const riskPerContract = priceDistance * mult;
    const notionalPerContract = entryPrice > 0 ? entryPrice * mult : 0;
    const atrPerContract = atrValue > 0 ? atrValue * mult : 0;

    return {
      multiplier: mult,
      priceDistance,
      riskPerContract,
      notionalPerContract,
      atrPerContract,
      quantity: qty,
      totalRisk: riskPerContract * qty,
      totalNotional: notionalPerContract * qty
    };
  }

  return {
    COMMODITY_CLASSES,
    FUTURES_CONTRACTS,
    CONTRACT_ALIASES,
    isFuturesMarket,
    isFuturesTicker,
    extractContractPrefix,
    resolveContractSpec,
    registerContractSpec,
    listContractsByClass,
    calculateFuturesRiskMetrics
  };
});
