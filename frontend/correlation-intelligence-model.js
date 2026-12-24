/**
 * HEALTHY TREND TRADER — INTELIGÊNCIA DE CORRELAÇÃO (MODELO PURO)
 *
 * Módulo centralizado e reutilizável para avaliação de correlação e exposição
 * compartilhada entre um ativo candidato e as posições abertas em carteira.
 *
 * Combina três dimensões independentes (nunca confundindo correlação estatística
 * com semelhança econômica ou de mercado):
 *  A. Correlação estatística sobre retornos diários (Pearson) em janela configurável
 *  B. Exposição econômica (setor, indústria, segmento, fatores econômicos)
 *  C. Exposição de mercado (país, bolsa, índice, moeda, fatores macroeconômicos)
 *
 * REGRA DE GOVERNANÇA:
 *  - Alerta estritamente preventivo/educativo: não bloqueia trades nem altera a Rubric.
 *  - Não fabrica correlação quando há histórico insuficiente ou dados ausentes.
 *  - Não apresenta correlação como causalidade nem garantia de movimentos futuros.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CorrelationIntelligenceModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const LEVELS = Object.freeze({
    HIGH: 'HIGH',
    MODERATE: 'MODERATE',
    LOW: 'LOW',
    UNAVAILABLE: 'UNAVAILABLE'
  });

  const ASSET_CLASSES = Object.freeze({
    STOCK_BR: 'STOCK_BR',
    BDR: 'BDR',
    FII: 'FII',
    FUTURES: 'FUTURES',
    STOCK_US: 'STOCK_US',
    OTHER: 'OTHER'
  });

  const DEFAULT_CONFIG = Object.freeze({
    windowDays: 60,
    minAlignedObservations: 30,
    maxStaleDays: 12,
    thresholds: Object.freeze({
      statisticalHigh: 0.70,
      statisticalModerate: 0.45
    })
  });

  const DISCLAIMER_TEXT = 'A correlação histórica e a exposição comum indicam risco compartilhado, mas não representam causalidade nem garantia de movimentos futuros semelhantes.';

  function round4(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return Math.round(n * 10000) / 10000;
  }

  function round2(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return Math.round(n * 100) / 100;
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

  function normalizeIsoDate(raw) {
    if (!raw) return null;
    const str = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const d = new Date(str);
    if (!Number.isFinite(d.getTime())) return null;
    return d.toISOString().slice(0, 10);
  }

  function normalizeConfig(rawConfig = {}) {
    const rawWin = Number(rawConfig.windowDays ?? rawConfig.window ?? DEFAULT_CONFIG.windowDays);
    const windowDays = Number.isFinite(rawWin) && rawWin >= 15 && rawWin <= 500
      ? Math.floor(rawWin)
      : DEFAULT_CONFIG.windowDays;

    const rawMinObs = Number(rawConfig.minAlignedObservations ?? DEFAULT_CONFIG.minAlignedObservations);
    const minAlignedObservations = Number.isFinite(rawMinObs) && rawMinObs >= 10
      ? Math.min(windowDays, Math.floor(rawMinObs))
      : Math.min(windowDays, DEFAULT_CONFIG.minAlignedObservations);

    const rawStale = Number(rawConfig.maxStaleDays ?? DEFAULT_CONFIG.maxStaleDays);
    const maxStaleDays = Number.isFinite(rawStale) && rawStale >= 1 ? Math.floor(rawStale) : DEFAULT_CONFIG.maxStaleDays;

    const rawTh = rawConfig.thresholds || {};
    const statHigh = Number(rawTh.statisticalHigh);
    const statMod = Number(rawTh.statisticalModerate);
    const statisticalHigh = Number.isFinite(statHigh) && statHigh > 0 && statHigh <= 1
      ? statHigh
      : DEFAULT_CONFIG.thresholds.statisticalHigh;
    const statisticalModerate = Number.isFinite(statMod) && statMod > 0 && statMod < statisticalHigh
      ? statMod
      : Math.min(DEFAULT_CONFIG.thresholds.statisticalModerate, Math.max(0.1, statisticalHigh - 0.1));

    return {
      windowDays,
      minAlignedObservations,
      maxStaleDays,
      thresholds: {
        statisticalHigh,
        statisticalModerate
      }
    };
  }

  /**
   * Calcula retornos percentuais diários a partir de candles/preços ordenados por data.
   * Estritamente sobre retornos (r_t = (P_t - P_{t-1}) / P_{t-1}), nunca preços absolutos.
   */
  function computeDailyReturnsMap(candles = []) {
    const clean = (Array.isArray(candles) ? candles : [])
      .map(c => {
        const date = normalizeIsoDate(c?.date || c?.time);
        const close = Number(c?.close);
        if (!date || !Number.isFinite(close) || close <= 0) return null;
        return { date, close };
      })
      .filter(Boolean)
      .sort((a, b) => a.date.localeCompare(b.date));

    // Deduplica mesma data mantendo o último fechamento válido
    const dedup = [];
    for (const item of clean) {
      if (dedup.length > 0 && dedup[dedup.length - 1].date === item.date) {
        dedup[dedup.length - 1] = item;
      } else {
        dedup.push(item);
      }
    }

    const returnsByDate = new Map();
    for (let i = 1; i < dedup.length; i++) {
      const prev = dedup[i - 1].close;
      const cur = dedup[i].close;
      if (prev > 0 && cur > 0) {
        returnsByDate.set(dedup[i].date, (cur - prev) / prev);
      }
    }

    return {
      returnsByDate,
      firstDate: dedup.length ? dedup[0].date : null,
      lastDate: dedup.length ? dedup[dedup.length - 1].date : null,
      priceCount: dedup.length
    };
  }

  function daysBetweenIso(isoA, isoB) {
    if (!isoA || !isoB) return null;
    const tA = Date.parse(`${isoA}T12:00:00Z`);
    const tB = Date.parse(`${isoB}T12:00:00Z`);
    if (!Number.isFinite(tA) || !Number.isFinite(tB)) return null;
    return Math.round(Math.abs(tB - tA) / (24 * 60 * 60 * 1000));
  }

  /**
   * Dimensão A — Correlação estatística de Pearson sobre retornos diários alinhados por data.
   */
  function evaluateStatisticalCorrelation(candlesA, candlesB, config = {}, options = {}) {
    const cfg = normalizeConfig(config);
    const refDate = normalizeIsoDate(options.referenceDate) || new Date().toISOString().slice(0, 10);

    const retA = computeDailyReturnsMap(candlesA);
    const retB = computeDailyReturnsMap(candlesB);

    if (retA.priceCount < 2 || retB.priceCount < 2) {
      return {
        status: 'UNAVAILABLE',
        level: LEVELS.UNAVAILABLE,
        coefficient: null,
        direction: null,
        windowDays: cfg.windowDays,
        alignedObservations: 0,
        periodStart: null,
        periodEnd: null,
        isStale: false,
        staleDays: null,
        reason: 'Histórico de preços indisponível para um ou ambos os ativos.'
      };
    }

    // Interseção de datas com retornos válidos em ambos os ativos
    const commonDates = [];
    for (const d of retA.returnsByDate.keys()) {
      if (retB.returnsByDate.has(d)) commonDates.push(d);
    }
    commonDates.sort();

    // Aplica janela histórica configurável (últimos N retornos comuns)
    const windowDates = commonDates.slice(-cfg.windowDays);
    const n = windowDates.length;
    const periodStart = n > 0 ? windowDates[0] : null;
    const periodEnd = n > 0 ? windowDates[n - 1] : null;
    const staleDays = periodEnd ? daysBetweenIso(periodEnd, refDate) : null;
    const isStale = staleDays != null && staleDays > cfg.maxStaleDays;

    if (n < cfg.minAlignedObservations) {
      return {
        status: 'UNAVAILABLE',
        level: LEVELS.UNAVAILABLE,
        coefficient: null,
        direction: null,
        windowDays: cfg.windowDays,
        alignedObservations: n,
        periodStart,
        periodEnd,
        isStale,
        staleDays,
        reason: `Histórico comum insuficiente (${n} pregões alinhados; mínimo exigido: ${cfg.minAlignedObservations}).`
      };
    }

    let sumX = 0;
    let sumY = 0;
    const xs = new Array(n);
    const ys = new Array(n);
    for (let i = 0; i < n; i++) {
      const x = retA.returnsByDate.get(windowDates[i]);
      const y = retB.returnsByDate.get(windowDates[i]);
      xs[i] = x;
      ys[i] = y;
      sumX += x;
      sumY += y;
    }

    const meanX = sumX / n;
    const meanY = sumY / n;

    let cov = 0;
    let varX = 0;
    let varY = 0;
    for (let i = 0; i < n; i++) {
      const dx = xs[i] - meanX;
      const dy = ys[i] - meanY;
      cov += dx * dy;
      varX += dx * dx;
      varY += dy * dy;
    }

    if (varX <= 1e-12 || varY <= 1e-12) {
      return {
        status: 'UNAVAILABLE',
        level: LEVELS.UNAVAILABLE,
        coefficient: null,
        direction: null,
        windowDays: cfg.windowDays,
        alignedObservations: n,
        periodStart,
        periodEnd,
        isStale,
        staleDays,
        reason: 'Série de retornos sem variância suficiente para cálculo estatístico confiável.'
      };
    }

    const rawR = cov / Math.sqrt(varX * varY);
    const clampedR = Math.max(-1, Math.min(1, rawR));
    const coefficient = round4(clampedR);
    const absR = Math.abs(coefficient);

    // Somente correlação positiva relevante aumenta concentração de risco na mesma direção;
    // correlação negativa relevante é reportada com direção 'INVERSE' sem gerar falso alarme de concentração alta.
    const direction = coefficient >= 0.05 ? 'POSITIVE' : coefficient <= -0.05 ? 'INVERSE' : 'NEUTRAL';
    let level = LEVELS.LOW;
    if (direction === 'POSITIVE') {
      if (coefficient >= cfg.thresholds.statisticalHigh) level = LEVELS.HIGH;
      else if (coefficient >= cfg.thresholds.statisticalModerate) level = LEVELS.MODERATE;
    } else if (direction === 'INVERSE' && absR >= cfg.thresholds.statisticalHigh) {
      level = LEVELS.LOW; // Proteção/hedge natural, não concentração positiva
    }

    return {
      status: 'AVAILABLE',
      level,
      coefficient,
      direction,
      windowDays: cfg.windowDays,
      alignedObservations: n,
      periodStart,
      periodEnd,
      isStale,
      staleDays,
      reason: null
    };
  }

  function intersectNormalized(listA = [], listB = []) {
    const mapA = new Map();
    for (const item of (Array.isArray(listA) ? listA : [])) {
      const norm = normalizeText(item);
      if (norm) mapA.set(norm, String(item).trim());
    }
    const shared = [];
    for (const item of (Array.isArray(listB) ? listB : [])) {
      const norm = normalizeText(item);
      if (norm && mapA.has(norm)) {
        shared.push(mapA.get(norm));
        mapA.delete(norm);
      }
    }
    return shared;
  }

  /**
   * Dimensão B — Exposição econômica (setor, indústria, segmento, fatores econômicos).
   */
  function evaluateEconomicExposure(profileA = {}, profileB = {}) {
    const sectorA = normalizeText(profileA.sector);
    const sectorB = normalizeText(profileB.sector);
    const industryA = normalizeText(profileA.industry || profileA.subsector || profileA.segment);
    const industryB = normalizeText(profileB.industry || profileB.subsector || profileB.segment);

    const sameSector = Boolean(sectorA && sectorB && sectorA === sectorB && sectorA !== 'outros' && sectorA !== 'nao classificado');
    const sameIndustry = Boolean(industryA && industryB && industryA === industryB && industryA !== 'outros' && industryA !== 'nao classificado');
    const sharedFactors = intersectNormalized(profileA.economicFactors, profileB.economicFactors);

    // Verifica mesmo emissor / ativo subjacente (ex.: ITUB4 & ITUB3, ou MSFT & MSFT34)
    const rootA = normalizeSymbol(profileA.underlyingSymbol || profileA.rootSymbol || '');
    const rootB = normalizeSymbol(profileB.underlyingSymbol || profileB.rootSymbol || '');
    const sameIssuer = Boolean(rootA && rootB && rootA === rootB);

    let level = LEVELS.LOW;
    let summary = 'Sem exposição econômica setorial relevante em comum.';

    if (sameIssuer) {
      level = LEVELS.HIGH;
      summary = `Mesmo emissor/ativo subjacente (${rootA}).`;
    } else if (sameIndustry || (sameSector && sharedFactors.length > 0)) {
      level = LEVELS.HIGH;
      const label = profileA.industry || profileA.subsector || profileA.segment || profileA.sector;
      summary = `Mesma exposição econômica em ${label}${profileA.sector && label !== profileA.sector ? ` (${profileA.sector})` : ''}.`;
    } else if (sameSector) {
      level = LEVELS.MODERATE;
      summary = `Mesmo setor econômico (${profileA.sector}).`;
    } else if (sharedFactors.length > 0) {
      level = LEVELS.MODERATE;
      summary = `Fator econômico compartilhado: ${sharedFactors.join(', ')}.`;
    }

    return {
      level,
      sameIssuer,
      sameSector,
      sameIndustry,
      sharedSector: sameSector ? (profileA.sector || profileB.sector) : null,
      sharedIndustry: sameIndustry ? (profileA.industry || profileA.subsector || profileA.segment) : null,
      sharedFactors,
      summary
    };
  }

  /**
   * Dimensão C — Exposição de mercado (país, bolsa, índice, moeda e fatores macro).
   */
  function evaluateMarketExposure(profileA = {}, profileB = {}) {
    const countryA = normalizeText(profileA.originCountry || profileA.country);
    const countryB = normalizeText(profileB.originCountry || profileB.country);
    const sameCountry = Boolean(countryA && countryB && countryA === countryB);

    const benchA = normalizeText(profileA.benchmarkIndex);
    const benchB = normalizeText(profileB.benchmarkIndex);
    const sameBenchmark = Boolean(benchA && benchB && benchA === benchB);

    const currA = normalizeSymbol(profileA.originCurrency || profileA.currency);
    const currB = normalizeSymbol(profileB.originCurrency || profileB.currency);
    const sameCurrency = Boolean(currA && currB && currA === currB);

    const sharedMacro = intersectNormalized(profileA.macroFactors, profileB.macroFactors);

    // Exposição internacional / FX / commodities / classe específica tem peso maior do que apenas "ambos listados na B3"
    // ou tags base genéricas compartilhadas por todos os BDRs/ações americanas.
    const BASE_MARKET_FACTORS = new Set([
      'mercado brasileiro',
      'bolsa b3',
      'moeda brl',
      'mercado americano',
      'cambio usd/brl'
    ]);
    const isSpecificMacroFactor = (f) => {
      const nf = normalizeText(f);
      return Boolean(nf) && !BASE_MARKET_FACTORS.has(nf) && !nf.startsWith('indice ');
    };
    const hasSpecificMacro = sharedMacro.some(isSpecificMacroFactor);

    let level = LEVELS.LOW;
    const parts = [];

    if (sameCountry) parts.push(profileA.originCountry || profileA.country);
    if (sameBenchmark) parts.push(`índice ${profileA.benchmarkIndex}`);
    if (hasSpecificMacro) parts.push(sharedMacro.filter(isSpecificMacroFactor).join(', '));

    if (hasSpecificMacro && (sameCountry || sameBenchmark)) {
      level = LEVELS.HIGH;
    } else if (hasSpecificMacro || (sameCountry && sameBenchmark && countryA !== 'brasil')) {
      level = LEVELS.MODERATE;
    } else if (sameCountry && sameBenchmark) {
      // Dois ativos genéricos do mercado brasileiro (IBOV) sem fator macro específico: exposição de mercado base (LOW isoladamente)
      level = LEVELS.LOW;
    }

    const summary = parts.length > 0
      ? `Exposição de mercado comum: ${parts.join(' · ')}.`
      : 'Sem exposição de mercado relevante em comum.';

    return {
      level,
      sameCountry,
      sameBenchmark,
      sameCurrency,
      sharedCountry: sameCountry ? (profileA.originCountry || profileA.country) : null,
      sharedBenchmark: sameBenchmark ? (profileA.benchmarkIndex || profileB.benchmarkIndex) : null,
      sharedCurrency: sameCurrency ? currA : null,
      sharedMacroFactors: sharedMacro,
      summary
    };
  }

  function levelRank(level) {
    if (level === LEVELS.HIGH) return 3;
    if (level === LEVELS.MODERATE) return 2;
    if (level === LEVELS.LOW) return 1;
    return 0;
  }

  /**
   * Avalia um par (ativo candidato vs. 1 posição aberta).
   */
  function evaluatePair(candidateProfile, openPositionProfile, config = {}, options = {}) {
    const cfg = normalizeConfig(config);
    const statistical = evaluateStatisticalCorrelation(
      candidateProfile?.candles || [],
      openPositionProfile?.candles || [],
      cfg,
      options
    );
    const economic = evaluateEconomicExposure(candidateProfile, openPositionProfile);
    const market = evaluateMarketExposure(candidateProfile, openPositionProfile);

    const triggeredDimensions = [];
    if (statistical.level === LEVELS.HIGH || statistical.level === LEVELS.MODERATE) {
      triggeredDimensions.push('statistical');
    }
    if (economic.level === LEVELS.HIGH || economic.level === LEVELS.MODERATE) {
      triggeredDimensions.push('economic');
    }
    if (market.level === LEVELS.HIGH || market.level === LEVELS.MODERATE) {
      triggeredDimensions.push('market');
    }

    let overallLevel = LEVELS.LOW;
    const statConfirmedLow = statistical.status === 'AVAILABLE' && statistical.level === LEVELS.LOW;
    if (
      economic.sameIssuer ||
      statistical.level === LEVELS.HIGH ||
      (economic.level === LEVELS.HIGH && !statConfirmedLow && (market.level === LEVELS.HIGH || market.sameCountry)) ||
      (economic.level === LEVELS.HIGH && statistical.level === LEVELS.MODERATE) ||
      (economic.sameIndustry && (market.sameCountry || market.sameBenchmark))
    ) {
      overallLevel = LEVELS.HIGH;
    } else if (
      statistical.level === LEVELS.MODERATE ||
      economic.level === LEVELS.HIGH ||
      (economic.level === LEVELS.MODERATE && (!statConfirmedLow || market.sameBenchmark || market.level === LEVELS.HIGH)) ||
      market.level === LEVELS.HIGH ||
      (market.level === LEVELS.MODERATE && !statConfirmedLow)
    ) {
      overallLevel = LEVELS.MODERATE;
    }

    // Justificativa clara separando explicitamente qual dimensão motivou o alerta
    const reasons = [];
    if (economic.level !== LEVELS.LOW) reasons.push(economic.summary);
    if (market.level !== LEVELS.LOW) reasons.push(market.summary);
    if (statistical.status === 'AVAILABLE' && statistical.level !== LEVELS.LOW) {
      reasons.push(
        `Correlação estatística ${statistical.level === LEVELS.HIGH ? 'alta' : 'moderada'} de ${statistical.coefficient.toFixed(2).replace('.', ',')} nos retornos diários (${statistical.alignedObservations} pregões).`
      );
    } else if (statistical.status === 'UNAVAILABLE') {
      reasons.push(`Avaliação estatística indisponível (${statistical.reason})`);
    }

    return {
      positionId: openPositionProfile?.positionId || null,
      symbol: normalizeSymbol(openPositionProfile?.symbol),
      name: openPositionProfile?.name || normalizeSymbol(openPositionProfile?.symbol),
      assetClass: openPositionProfile?.assetClass || ASSET_CLASSES.OTHER,
      direction: openPositionProfile?.direction || 'long',
      level: overallLevel,
      triggeredDimensions,
      dimensions: {
        statistical,
        economic,
        market
      },
      justification: reasons.join(' '),
      dataSource: openPositionProfile?.dataSource || null,
      dataAsOf: statistical.periodEnd || openPositionProfile?.dataAsOf || null
    };
  }

  /**
   * Avalia o ativo candidato contra TODAS as posições abertas na carteira do usuário.
   */
  function evaluateCandidateAgainstPortfolio(candidateProfile, openPositionProfiles = [], config = {}, options = {}) {
    const cfg = normalizeConfig(config);
    const evaluatedAt = options.evaluatedAt || new Date().toISOString();
    const candidateSym = normalizeSymbol(candidateProfile?.symbol);

    const pairs = [];
    for (const pos of (Array.isArray(openPositionProfiles) ? openPositionProfiles : [])) {
      if (!pos || !pos.symbol) continue;
      // Permite avaliar mesmo ticker (reentrada/aumento de posição) marcando sameIssuer
      const pair = evaluatePair(candidateProfile, pos, cfg, options);
      pairs.push(pair);
    }

    // Ordena por severidade descendente, depois por |coeficiente| descendente
    pairs.sort((a, b) => {
      const rDiff = levelRank(b.level) - levelRank(a.level);
      if (rDiff !== 0) return rDiff;
      const cA = Math.abs(Number(a.dimensions?.statistical?.coefficient || 0));
      const cB = Math.abs(Number(b.dimensions?.statistical?.coefficient || 0));
      return cB - cA;
    });

    const relatedPositions = pairs.filter(p => p.level === LEVELS.HIGH || p.level === LEVELS.MODERATE);
    const overallLevel = relatedPositions.length > 0 ? relatedPositions[0].level : LEVELS.LOW;

    const top = relatedPositions[0] || null;
    let headline = null;
    let message = null;

    if (top) {
      headline = overallLevel === LEVELS.HIGH
        ? 'Exposição correlacionada identificada'
        : 'Exposição moderada identificada';

      const topLabel = top.name && top.name !== top.symbol ? `${top.symbol} — ${top.name}` : top.symbol;
      const extraCount = relatedPositions.length - 1;
      const extraText = extraCount > 0 ? ` (e mais ${extraCount} ${extraCount === 1 ? 'posição relacionada' : 'posições relacionadas'})` : '';
      const exposureDesc = top.dimensions.economic.level !== LEVELS.LOW
        ? top.dimensions.economic.summary.replace(/\.$/, '')
        : top.dimensions.market.level !== LEVELS.LOW
          ? top.dimensions.market.summary.replace(/\.$/, '')
          : `correlação estatística de ${Number(top.dimensions.statistical.coefficient || 0).toFixed(2).replace('.', ',')} nos retornos diários`;

      message = `Você já possui uma posição aberta em ${topLabel}${extraText}. O ativo selecionado ${candidateSym} apresenta ${exposureDesc.charAt(0).toLowerCase() + exposureDesc.slice(1)}. Abrir esta posição pode aumentar a concentração de risco da carteira.`;
    }

    const anyStale = relatedPositions.some(p => p.dimensions?.statistical?.isStale) ||
      pairs.some(p => p.dimensions?.statistical?.isStale);
    const anyUnavailableStat = relatedPositions.some(p => p.dimensions?.statistical?.status === 'UNAVAILABLE');
    const latestDataAsOf = pairs
      .map(p => p.dataAsOf)
      .filter(Boolean)
      .sort()
      .pop() || candidateProfile?.dataAsOf || null;

    return {
      candidate: {
        symbol: candidateSym,
        name: candidateProfile?.name || candidateSym,
        assetClass: candidateProfile?.assetClass || ASSET_CLASSES.OTHER,
        market: candidateProfile?.market || null,
        sector: candidateProfile?.sector || null,
        industry: candidateProfile?.industry || candidateProfile?.subsector || candidateProfile?.segment || null,
        originCountry: candidateProfile?.originCountry || candidateProfile?.country || null,
        benchmarkIndex: candidateProfile?.benchmarkIndex || null
      },
      overallLevel,
      shouldAlert: overallLevel === LEVELS.HIGH || overallLevel === LEVELS.MODERATE,
      blocking: false, // Governança: preventivo e educativo nesta versão
      rubricImpact: 'NONE', // Governança: nunca altera a Rubric técnica
      headline,
      message,
      disclaimer: DISCLAIMER_TEXT,
      totalOpenPositionsEvaluated: pairs.length,
      relatedPositions,
      allEvaluations: pairs,
      config: cfg,
      dataQuality: {
        hasStaleData: anyStale,
        hasUnavailableStatistics: anyUnavailableStat,
        dataAsOf: latestDataAsOf,
        lastUpdatedAt: candidateProfile?.lastUpdatedAt || evaluatedAt,
        sources: Array.from(new Set([
          candidateProfile?.dataSource,
          ...pairs.map(p => p.dataSource)
        ].filter(Boolean)))
      },
      evaluatedAt,
      auditRecord: {
        candidateSymbol: candidateSym,
        overallLevel,
        relatedSymbols: relatedPositions.map(p => p.symbol),
        triggeredDimensions: Array.from(new Set(relatedPositions.flatMap(p => p.triggeredDimensions))),
        windowDays: cfg.windowDays,
        dataAsOf: latestDataAsOf,
        evaluatedAt
      },
      futureRiskIntegration: {
        combinedExposureReady: true,
        positionSizingAdjustmentApplied: false
      }
    };
  }

  return {
    LEVELS,
    ASSET_CLASSES,
    DEFAULT_CONFIG,
    DISCLAIMER_TEXT,
    normalizeConfig,
    computeDailyReturnsMap,
    evaluateStatisticalCorrelation,
    evaluateEconomicExposure,
    evaluateMarketExposure,
    evaluatePair,
    evaluateCandidateAgainstPortfolio
  };
});
