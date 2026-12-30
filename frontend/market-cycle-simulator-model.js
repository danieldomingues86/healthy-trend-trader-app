/**
 * Healthy Trend Trader — Market Cycle Simulator Model (Ciclo de Mercado)
 *
 * Módulo puro (Browser + CommonJS) responsável por:
 * 1. Classificação causal de regimes de mercado (Alta / Lateral / Baixa / Dados Insuficientes)
 *    usando exclusivamente SMA 20 + SMA 200 (configuração unificada do método) e confirmação
 *    por histerese (confirmDays), com ZERO look-ahead bias.
 * 2. Agrupamento de períodos contíguos de regime no ano selecionado (início, fim, duração, retorno).
 * 3. Comparação lado a lado entre Simulação A (sem filtro de ciclo) e Simulação B (com filtro de ciclo),
 *    calculando deltas absolutos/percentuais, performance por fase, log de decisões e custo de oportunidade.
 * 4. Geração de insights descritivos e conclusão honesta, baseados exclusivamente em dados reais
 *    (sem afirmar causalidade nem recomendar regras automáticas com amostra anual única).
 */

(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MarketCycleSimulatorModel = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MODEL_VERSION = '1.0.0-cycle-sim';
  const MIN_RELIABLE_TRADES = 30;

  const REGIMES = Object.freeze({
    UP: 'UP',
    SIDEWAYS: 'SIDEWAYS',
    DOWN: 'DOWN',
    INSUFFICIENT_DATA: 'INSUFFICIENT_DATA'
  });

  const FILTER_ACTIONS = Object.freeze({
    ALLOW: 'ALLOW',
    REDUCE: 'REDUCE',
    BLOCK: 'BLOCK'
  });

  const REGIME_META = Object.freeze({
    UP: Object.freeze({
      id: 'UP',
      label: 'Alta (Tendência)',
      shortLabel: 'Alta',
      arrow: '↗',
      color: '#16a34a',
      bgLight: 'rgba(22, 163, 74, 0.16)',
      bgDark: 'rgba(34, 197, 94, 0.18)',
      description: 'Fechamento acima da SMA 20 e da SMA 200, com SMA 20 > SMA 200.'
    }),
    SIDEWAYS: Object.freeze({
      id: 'SIDEWAYS',
      label: 'Lateral (Consolidação)',
      shortLabel: 'Lateral',
      arrow: '↔',
      color: '#d97706',
      bgLight: 'rgba(217, 119, 6, 0.16)',
      bgDark: 'rgba(245, 158, 11, 0.18)',
      description: 'Médias ou preço sem alinhamento direcional completo (transição ou consolidação).'
    }),
    DOWN: Object.freeze({
      id: 'DOWN',
      label: 'Baixa (Correção)',
      shortLabel: 'Baixa',
      arrow: '↘',
      color: '#dc2626',
      bgLight: 'rgba(220, 38, 38, 0.16)',
      bgDark: 'rgba(239, 68, 68, 0.18)',
      description: 'Fechamento abaixo da SMA 20 e da SMA 200, com SMA 20 < SMA 200.'
    }),
    INSUFFICIENT_DATA: Object.freeze({
      id: 'INSUFFICIENT_DATA',
      label: 'Sem Classificação',
      shortLabel: 'Indisponível',
      arrow: '·',
      color: '#64748b',
      bgLight: 'rgba(100, 116, 139, 0.14)',
      bgDark: 'rgba(148, 163, 184, 0.16)',
      description: 'Histórico insuficiente para calcular SMA 200 (mínimo de 200 pregões).'
    })
  });

  const ACTION_META = Object.freeze({
    ALLOW: Object.freeze({ id: 'ALLOW', label: 'Permitir entradas', shortLabel: 'Permitir' }),
    REDUCE: Object.freeze({ id: 'REDUCE', label: 'Reduzir exposição (50%)', shortLabel: 'Reduzir 50%' }),
    BLOCK: Object.freeze({ id: 'BLOCK', label: 'Bloquear novas entradas', shortLabel: 'Bloquear' })
  });

  const REGIME_MODES = Object.freeze({
    SMA20_AND_SMA200: 'SMA20_AND_SMA200',
    SMA20_ONLY: 'SMA20_ONLY',
    SMA200_ONLY: 'SMA200_ONLY'
  });

  const REGIME_MODE_META = Object.freeze({
    SMA20_AND_SMA200: Object.freeze({
      id: 'SMA20_AND_SMA200',
      label: 'SMA 20 + SMA 200 (Combinado)',
      shortLabel: 'SMA 20 + 200',
      description: 'Exige alinhamento completo entre fechamento, SMA 20 e SMA 200.'
    }),
    SMA20_ONLY: Object.freeze({
      id: 'SMA20_ONLY',
      label: 'Somente SMA 20 (Curto/Médio Prazo)',
      shortLabel: 'Somente SMA 20',
      description: 'Classifica pelo preço em relação à SMA 20 e inclinação da própria SMA 20.'
    }),
    SMA200_ONLY: Object.freeze({
      id: 'SMA200_ONLY',
      label: 'Somente SMA 200 (Estrutural)',
      shortLabel: 'Somente SMA 200',
      description: 'Classifica pelo preço em relação à SMA 200 e inclinação da própria SMA 200.'
    })
  });

  const DEFAULT_METHODOLOGY = Object.freeze({
    id: 'SMA20_SMA200_HYSTERESIS',
    regimeMode: 'SMA20_AND_SMA200',
    label: 'SMA 20 + SMA 200 com confirmação causal',
    smaShortPeriod: 20,
    smaLongPeriod: 200,
    confirmDays: 3,
    causalOnly: true,
    lookAheadBias: false
  });

  const DEFAULT_FILTER_POLICY = Object.freeze({
    regimeMode: 'SMA20_AND_SMA200',
    UP: 'ALLOW',
    SIDEWAYS: 'REDUCE',
    DOWN: 'BLOCK',
    INSUFFICIENT_DATA: 'ALLOW',
    reduceFactor: 0.5,
    confirmDays: 3
  });

  const PT_MONTHS_SHORT = Object.freeze([
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
  ]);

  function round2(n) {
    return Number.isFinite(Number(n)) ? Math.round((Number(n) + Number.EPSILON) * 100) / 100 : 0;
  }

  function round4(n) {
    return Number.isFinite(Number(n)) ? Math.round((Number(n) + Number.EPSILON) * 10000) / 10000 : 0;
  }

  function normalizeIsoDate(raw) {
    if (!raw) return null;
    const s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
    if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s.slice(0, 10);
    return null;
  }

  function normalizeAction(value, fallback = FILTER_ACTIONS.ALLOW) {
    const v = String(value || '').toUpperCase().trim();
    if (v === 'ALLOW' || v === 'REDUCE' || v === 'BLOCK') return v;
    return fallback;
  }

  function normalizeConfirmDays(value, fallback = DEFAULT_METHODOLOGY.confirmDays) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(1, Math.min(10, n));
  }

  function normalizeReduceFactor(value, fallback = DEFAULT_FILTER_POLICY.reduceFactor) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0.1, Math.min(1, round2(n)));
  }

  function normalizeRegimeMode(value, fallback = REGIME_MODES.SMA20_AND_SMA200) {
    const v = String(value || '').toUpperCase().trim();
    if (v === 'SMA20_ONLY' || v === 'SMA20') return REGIME_MODES.SMA20_ONLY;
    if (v === 'SMA200_ONLY' || v === 'SMA200') return REGIME_MODES.SMA200_ONLY;
    if (v === 'SMA20_AND_SMA200' || v === 'COMBINED' || v === 'BOTH') return REGIME_MODES.SMA20_AND_SMA200;
    return fallback;
  }

  function normalizeFilterPolicy(raw = {}) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      regimeMode: normalizeRegimeMode(src.regimeMode, DEFAULT_FILTER_POLICY.regimeMode),
      UP: normalizeAction(src.UP, DEFAULT_FILTER_POLICY.UP),
      SIDEWAYS: normalizeAction(src.SIDEWAYS, DEFAULT_FILTER_POLICY.SIDEWAYS),
      DOWN: normalizeAction(src.DOWN, DEFAULT_FILTER_POLICY.DOWN),
      INSUFFICIENT_DATA: normalizeAction(src.INSUFFICIENT_DATA, DEFAULT_FILTER_POLICY.INSUFFICIENT_DATA),
      reduceFactor: normalizeReduceFactor(src.reduceFactor, DEFAULT_FILTER_POLICY.reduceFactor),
      confirmDays: normalizeConfirmDays(src.confirmDays, DEFAULT_FILTER_POLICY.confirmDays)
    };
  }

  /**
   * Calcula SMA simples de forma estritamente causal (somente valores <= i).
   */
  function calculateSmaSeries(values, period) {
    const len = Array.isArray(values) ? values.length : 0;
    const p = Math.max(1, Math.floor(Number(period) || 1));
    const out = new Array(len).fill(null);
    if (len < p) return out;
    let sum = 0;
    for (let i = 0; i < len; i++) {
      const v = Number(values[i]);
      sum += Number.isFinite(v) ? v : 0;
      if (i >= p) {
        const prev = Number(values[i - p]);
        sum -= Number.isFinite(prev) ? prev : 0;
      }
      if (i >= p - 1) {
        out[i] = sum / p;
      }
    }
    return out;
  }

  /**
   * Direção bruta diária conforme regimeMode — 100% causal (sem look-ahead).
   * - SMA20_AND_SMA200: alinhamento preço + SMA 20 + SMA 200
   * - SMA20_ONLY: preço acima/abaixo da SMA 20 + inclinação da própria SMA 20
   * - SMA200_ONLY: preço acima/abaixo da SMA 200 + inclinação da própria SMA 200
   */
  function classifyRawDirection(close, sma20, sma200, options = {}) {
    const mode = normalizeRegimeMode(options.regimeMode, REGIME_MODES.SMA20_AND_SMA200);
    if (!Number.isFinite(close)) return REGIMES.INSUFFICIENT_DATA;

    if (mode === REGIME_MODES.SMA20_ONLY) {
      const prevSma20 = Number(options.prevSma20);
      if (!Number.isFinite(sma20) || !Number.isFinite(prevSma20)) return REGIMES.INSUFFICIENT_DATA;
      if (close > sma20 && sma20 > prevSma20) return REGIMES.UP;
      if (close < sma20 && sma20 < prevSma20) return REGIMES.DOWN;
      return REGIMES.SIDEWAYS;
    }

    if (mode === REGIME_MODES.SMA200_ONLY) {
      const prevSma200 = Number(options.prevSma200);
      if (!Number.isFinite(sma200) || !Number.isFinite(prevSma200)) return REGIMES.INSUFFICIENT_DATA;
      if (close > sma200 && sma200 > prevSma200) return REGIMES.UP;
      if (close < sma200 && sma200 < prevSma200) return REGIMES.DOWN;
      return REGIMES.SIDEWAYS;
    }

    if (!Number.isFinite(sma20) || !Number.isFinite(sma200)) {
      return REGIMES.INSUFFICIENT_DATA;
    }
    if (close > sma20 && close > sma200 && sma20 > sma200) {
      return REGIMES.UP;
    }
    if (close < sma20 && close < sma200 && sma20 < sma200) {
      return REGIMES.DOWN;
    }
    return REGIMES.SIDEWAYS;
  }

  /**
   * Formata rótulo compacto de intervalo de meses em PT-BR (ex: "Jan–Abr", "Jul").
   */
  function formatMonthRange(startDate, endDate) {
    const s = normalizeIsoDate(startDate);
    const e = normalizeIsoDate(endDate);
    if (!s || !e) return '—';
    const sm = Number(s.slice(5, 7)) - 1;
    const em = Number(e.slice(5, 7)) - 1;
    const sLabel = PT_MONTHS_SHORT[sm] || s.slice(5, 7);
    const eLabel = PT_MONTHS_SHORT[em] || e.slice(5, 7);
    return sm === em ? sLabel : `${sLabel}–${eLabel}`;
  }

  /**
   * Calcula duração aproximada em meses calendário para leitura rápida (sem inventar).
   */
  function estimateMonthSpanLabel(tradingDays) {
    const d = Math.max(0, Number(tradingDays) || 0);
    if (d === 0) return '0 pregões';
    const months = d / 21;
    if (months < 0.75) return `${d} pregões`;
    const rounded = Math.max(1, Math.round(months));
    return `${d} pregões (~${rounded} ${rounded === 1 ? 'mês' : 'meses'})`;
  }

  /**
   * Classifica uma série histórica diária de índice/benchmark com causalidade estrita.
   * Qualquer ponto i depende exclusivamente de candles [0..i].
   */
  function classifyBenchmarkSeries(rawRows, options = {}) {
    const smaShortPeriod = Math.max(2, Math.floor(Number(options.smaShortPeriod) || DEFAULT_METHODOLOGY.smaShortPeriod));
    const smaLongPeriod = Math.max(smaShortPeriod + 1, Math.floor(Number(options.smaLongPeriod) || DEFAULT_METHODOLOGY.smaLongPeriod));
    const confirmDays = normalizeConfirmDays(options.confirmDays, DEFAULT_METHODOLOGY.confirmDays);
    const regimeMode = normalizeRegimeMode(options.regimeMode, REGIME_MODES.SMA20_AND_SMA200);

    const byDate = new Map();
    for (const row of (Array.isArray(rawRows) ? rawRows : [])) {
      const iso = normalizeIsoDate(row?.date || row?.time);
      const close = Number(row?.close ?? row?.adjustedClose);
      if (!iso || !Number.isFinite(close) || close <= 0) continue;
      byDate.set(iso, { date: iso, close });
    }

    const ordered = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
    const closes = ordered.map(r => r.close);
    const sma20Series = calculateSmaSeries(closes, smaShortPeriod);
    const sma200Series = calculateSmaSeries(closes, smaLongPeriod);

    let activeRegime = REGIMES.INSUFFICIENT_DATA;
    let candidateRegime = null;
    let candidateCount = 0;

    const fullSeries = ordered.map((row, idx) => {
      const s20 = sma20Series[idx];
      const s200 = sma200Series[idx];
      const prevSma20 = idx > 0 ? sma20Series[idx - 1] : null;
      const prevSma200 = idx > 0 ? sma200Series[idx - 1] : null;
      const rawDirection = classifyRawDirection(row.close, s20, s200, { regimeMode, prevSma20, prevSma200 });
      let transitioned = false;

      if (rawDirection === REGIMES.INSUFFICIENT_DATA) {
        activeRegime = REGIMES.INSUFFICIENT_DATA;
        candidateRegime = null;
        candidateCount = 0;
      } else if (activeRegime === REGIMES.INSUFFICIENT_DATA) {
        // Primeiro pregão com SMA 200 válida assume direção atual imediatamente (sem aguardar futuro)
        activeRegime = rawDirection;
        candidateRegime = null;
        candidateCount = 0;
        transitioned = true;
      } else if (rawDirection === activeRegime) {
        candidateRegime = null;
        candidateCount = 0;
      } else {
        if (candidateRegime === rawDirection) {
          candidateCount += 1;
        } else {
          candidateRegime = rawDirection;
          candidateCount = 1;
        }
        if (candidateCount >= confirmDays) {
          activeRegime = candidateRegime;
          candidateRegime = null;
          candidateCount = 0;
          transitioned = true;
        }
      }

      const prevClose = idx > 0 ? ordered[idx - 1].close : null;
      const dailyReturnPct = Number.isFinite(prevClose) && prevClose > 0
        ? round4(((row.close - prevClose) / prevClose) * 100)
        : 0;

      return {
        date: row.date,
        close: round2(row.close),
        sma20: Number.isFinite(s20) ? round2(s20) : null,
        sma200: Number.isFinite(s200) ? round2(s200) : null,
        dailyReturnPct,
        rawDirection,
        regime: activeRegime,
        pendingRegime: candidateRegime,
        pendingCount: candidateCount,
        transitioned
      };
    });

    const modeMeta = REGIME_MODE_META[regimeMode] || REGIME_MODE_META.SMA20_AND_SMA200;
    const modeRules = regimeMode === REGIME_MODES.SMA20_ONLY
      ? [
          `Alta (Tendência): fechamento > SMA ${smaShortPeriod} e SMA ${smaShortPeriod} ascendente.`,
          `Baixa (Correção): fechamento < SMA ${smaShortPeriod} e SMA ${smaShortPeriod} descendente.`,
          `Lateral (Consolidação): preço divergindo da inclinação ou cruzando a SMA ${smaShortPeriod}.`
        ]
      : regimeMode === REGIME_MODES.SMA200_ONLY
        ? [
            `Alta (Tendência): fechamento > SMA ${smaLongPeriod} e SMA ${smaLongPeriod} ascendente.`,
            `Baixa (Correção): fechamento < SMA ${smaLongPeriod} e SMA ${smaLongPeriod} descendente.`,
            `Lateral (Consolidação): preço divergindo da inclinação ou cruzando a SMA ${smaLongPeriod}.`
          ]
        : [
            `Alta (Tendência): fechamento > SMA ${smaShortPeriod}, fechamento > SMA ${smaLongPeriod} e SMA ${smaShortPeriod} > SMA ${smaLongPeriod}.`,
            `Baixa (Correção): fechamento < SMA ${smaShortPeriod}, fechamento < SMA ${smaLongPeriod} e SMA ${smaShortPeriod} < SMA ${smaLongPeriod}.`,
            `Lateral (Consolidação): demais cenários com SMA ${smaLongPeriod} disponível.`
          ];

    return {
      fullSeries,
      methodology: {
        id: `${regimeMode}_HYSTERESIS`,
        regimeMode,
        label: `${modeMeta.shortLabel} com confirmação causal`,
        smaShortPeriod,
        smaLongPeriod,
        confirmDays,
        causalOnly: true,
        lookAheadBias: false,
        warmupBarsRequired: regimeMode === REGIME_MODES.SMA20_ONLY ? smaShortPeriod + 1 : smaLongPeriod,
        rules: [
          ...modeRules,
          `Confirmação anti-ruído: mudança de regime exige ${confirmDays} ${confirmDays === 1 ? 'pregão consecutivo' : 'pregões consecutivos'} na nova direção (100% causal, sem look-ahead).`
        ]
      }
    };
  }

  /**
   * Agrupa dias consecutivos do mesmo regime em períodos contíguos.
   */
  function buildRegimePeriods(yearSeries, priorClose = null) {
    if (!Array.isArray(yearSeries) || yearSeries.length === 0) return [];
    const periods = [];
    let current = null;

    for (let i = 0; i < yearSeries.length; i++) {
      const point = yearSeries[i];
      if (!current || current.regime !== point.regime) {
        if (current) {
          periods.push(finalizePeriod(current, periods.length + 1));
        }
        const refStartPrice = i === 0
          ? (Number.isFinite(priorClose) && priorClose > 0 ? priorClose : point.close)
          : yearSeries[i - 1].close;
        current = {
          regime: point.regime,
          startDate: point.date,
          endDate: point.date,
          startIndex: i,
          endIndex: i,
          startPrice: refStartPrice,
          endPrice: point.close,
          firstClose: point.close,
          lastClose: point.close,
          highClose: point.close,
          lowClose: point.close,
          durationTradingDays: 1,
          transitionedIn: point.transitioned
        };
      } else {
        current.endDate = point.date;
        current.endIndex = i;
        current.endPrice = point.close;
        current.lastClose = point.close;
        if (point.close > current.highClose) current.highClose = point.close;
        if (point.close < current.lowClose) current.lowClose = point.close;
        current.durationTradingDays += 1;
      }
    }
    if (current) {
      periods.push(finalizePeriod(current, periods.length + 1));
    }
    return periods;
  }

  function finalizePeriod(raw, seq) {
    const meta = REGIME_META[raw.regime] || REGIME_META.INSUFFICIENT_DATA;
    const returnPct = Number.isFinite(raw.startPrice) && raw.startPrice > 0
      ? round2(((raw.endPrice - raw.startPrice) / raw.startPrice) * 100)
      : null;
    return {
      id: `P${seq}:${raw.regime}:${raw.startDate}`,
      seq,
      regime: raw.regime,
      label: meta.label,
      shortLabel: meta.shortLabel,
      arrow: meta.arrow,
      color: meta.color,
      startDate: raw.startDate,
      endDate: raw.endDate,
      startIndex: raw.startIndex,
      endIndex: raw.endIndex,
      durationTradingDays: raw.durationTradingDays,
      durationLabel: estimateMonthSpanLabel(raw.durationTradingDays),
      monthRangeLabel: formatMonthRange(raw.startDate, raw.endDate),
      startPrice: round2(raw.startPrice),
      endPrice: round2(raw.endPrice),
      highClose: round2(raw.highClose),
      lowClose: round2(raw.lowClose),
      returnPct,
      isInsufficient: raw.regime === REGIMES.INSUFFICIENT_DATA
    };
  }

  /**
   * Extrai a análise anual completa de um índice a partir do resultado de classifyBenchmarkSeries.
   */
  function summarizeMarketYear(classified, year) {
    const targetYear = String(year);
    const all = Array.isArray(classified?.fullSeries) ? classified.fullSeries : [];
    const yearSeries = all.filter(r => r.date.startsWith(`${targetYear}-`));
    if (yearSeries.length === 0) {
      return {
        year: Number(year),
        hasData: false,
        totalSessions: 0,
        classifiedSessions: 0,
        insufficientSessions: 0,
        startDate: null,
        endDate: null,
        startClose: null,
        endClose: null,
        yearReturnPct: null,
        series: [],
        periods: [],
        distribution: { UP: 0, SIDEWAYS: 0, DOWN: 0, INSUFFICIENT_DATA: 0 },
        methodology: classified?.methodology || DEFAULT_METHODOLOGY
      };
    }

    const firstYearDate = yearSeries[0].date;
    const priorRows = all.filter(r => r.date < firstYearDate);
    const priorClose = priorRows.length > 0 ? priorRows[priorRows.length - 1].close : null;
    const refStart = Number.isFinite(priorClose) && priorClose > 0 ? priorClose : yearSeries[0].close;
    const endClose = yearSeries[yearSeries.length - 1].close;
    const yearReturnPct = refStart > 0 ? round2(((endClose - refStart) / refStart) * 100) : null;

    const distribution = { UP: 0, SIDEWAYS: 0, DOWN: 0, INSUFFICIENT_DATA: 0 };
    for (const pt of yearSeries) {
      if (Object.prototype.hasOwnProperty.call(distribution, pt.regime)) {
        distribution[pt.regime] += 1;
      }
    }

    const periods = buildRegimePeriods(yearSeries, priorClose);
    const classifiedSessions = yearSeries.length - distribution.INSUFFICIENT_DATA;

    return {
      year: Number(year),
      hasData: true,
      totalSessions: yearSeries.length,
      classifiedSessions,
      insufficientSessions: distribution.INSUFFICIENT_DATA,
      startDate: yearSeries[0].date,
      endDate: yearSeries[yearSeries.length - 1].date,
      startClose: round2(refStart),
      endClose: round2(endClose),
      yearReturnPct,
      minClose: round2(Math.min(...yearSeries.map(p => p.close))),
      maxClose: round2(Math.max(...yearSeries.map(p => p.close))),
      series: yearSeries,
      periods,
      distribution,
      methodology: classified?.methodology || DEFAULT_METHODOLOGY
    };
  }

  /**
   * Constrói um Map<YYYY-MM-DD, regime> a partir da série completa classificada.
   */
  function buildRegimeByDateMap(fullSeries) {
    const map = new Map();
    for (const pt of (Array.isArray(fullSeries) ? fullSeries : [])) {
      if (pt && pt.date && pt.regime) {
        map.set(pt.date, pt.regime);
      }
    }
    return map;
  }

  /**
   * Retorna métricas padronizadas a partir do resultado de simulateUniverse.
   */
  function extractScenarioMetrics(simResult, initialCapitalFallback = 500000) {
    const m = simResult?.metrics || {};
    const trades = Array.isArray(simResult?.trades) ? simResult.trades : [];
    const initialCapital = Number(simResult?.metadata?.config?.initialCapital) || Number(initialCapitalFallback) || 500000;
    const netProfit = round2(m.netProfit ?? trades.reduce((acc, t) => acc + (Number(t.netPnl) || 0), 0));
    const totalReturnPct = Number.isFinite(Number(m.totalReturnPct))
      ? round2(m.totalReturnPct)
      : (initialCapital > 0 ? round2((netProfit / initialCapital) * 100) : 0);
    const expectancyAmount = trades.length > 0
      ? round2(netProfit / trades.length)
      : 0;
    const expectancyR = Number.isFinite(Number(m.expectancyR))
      ? round2(m.expectancyR)
      : (trades.length > 0 ? round2(trades.reduce((acc, t) => acc + (Number(t.rMultiple) || 0), 0) / trades.length) : 0);
    const profitFactor = Number.isFinite(Number(m.profitFactor)) ? round2(m.profitFactor) : (m.profitFactor === null ? null : 0);
    const rawMaxDdPct = Number(m.maxDrawdownPct) || 0;
    const maxDrawdownPct = rawMaxDdPct > 0 ? round2(-Math.abs(rawMaxDdPct)) : round2(rawMaxDdPct);

    return {
      initialCapital: round2(initialCapital),
      finalEquity: round2(m.finalEquity ?? (initialCapital + netProfit)),
      netProfit,
      totalReturnPct,
      totalTrades: Number(m.totalTrades ?? trades.length),
      winningTrades: Number(m.winningTrades ?? trades.filter(t => t.netPnl > 0).length),
      losingTrades: Number(m.losingTrades ?? trades.filter(t => t.netPnl < 0).length),
      winRatePct: round2(m.winRatePct ?? 0),
      profitFactor,
      maxDrawdownPct,
      maxDrawdownAmount: round2(Math.abs(Number(m.maxDrawdownAmount) || 0)),
      expectancyAmount,
      expectancyR,
      exposurePct: round2(m.exposurePct ?? m.timeInMarketPct ?? 0),
      avgAllocationPct: round2(m.avgAllocationPct ?? 0)
    };
  }

  function safeDelta(valB, valA) {
    const a = Number(valA);
    const b = Number(valB);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return { abs: null, pct: null };
    const abs = round2(b - a);
    const pct = Math.abs(a) > 0.0001 ? round2(((b - a) / Math.abs(a)) * 100) : null;
    return { abs, pct };
  }

  /**
   * Calcula estatísticas de um subconjunto de trades agrupados (ex: por regime ou por período).
   */
  function computeTradeSubsetStats(trades, initialCapital) {
    const list = Array.isArray(trades) ? trades : [];
    const count = list.length;
    if (count === 0) {
      return {
        trades: 0,
        winningTrades: 0,
        losingTrades: 0,
        netProfit: 0,
        returnPct: 0,
        winRatePct: null,
        profitFactor: null,
        expectancyAmount: null,
        expectancyR: null,
        maxDrawdownContribPct: 0,
        sampleSufficient: false
      };
    }

    const winners = list.filter(t => Number(t.netPnl) > 0);
    const losers = list.filter(t => Number(t.netPnl) < 0);
    const grossProfit = winners.reduce((acc, t) => acc + Number(t.netPnl), 0);
    const grossLoss = Math.abs(losers.reduce((acc, t) => acc + Number(t.netPnl), 0));
    const netProfit = round2(list.reduce((acc, t) => acc + (Number(t.netPnl) || 0), 0));
    const returnPct = initialCapital > 0 ? round2((netProfit / initialCapital) * 100) : 0;
    const winRatePct = round2((winners.length / count) * 100);
    const profitFactor = grossLoss > 0
      ? round2(grossProfit / grossLoss)
      : (grossProfit > 0 ? null : 0);
    const expectancyAmount = round2(netProfit / count);
    const expectancyR = round2(list.reduce((acc, t) => acc + (Number(t.rMultiple) || 0), 0) / count);

    // Drawdown local aproximado pela sequência cronológica dos trades da fase
    const ordered = list.slice().sort((a, b) => String(a.exitDate || '').localeCompare(String(b.exitDate || '')));
    let equity = initialCapital;
    let peak = initialCapital;
    let maxDdPct = 0;
    for (const t of ordered) {
      equity += Number(t.netPnl) || 0;
      if (equity > peak) peak = equity;
      if (peak > 0) {
        const dd = ((peak - equity) / peak) * 100;
        if (dd > maxDdPct) maxDdPct = dd;
      }
    }

    return {
      trades: count,
      winningTrades: winners.length,
      losingTrades: losers.length,
      netProfit,
      returnPct,
      winRatePct,
      profitFactor,
      expectancyAmount,
      expectancyR,
      grossProfit: round2(grossProfit),
      grossLoss: round2(grossLoss),
      maxDrawdownContribPct: round2(-maxDdPct),
      sampleSufficient: count >= MIN_RELIABLE_TRADES
    };
  }

  /**
   * Quebra de performance pelas 3 fases (Alta, Lateral, Baixa, + Sem Classificação se houver).
   */
  function buildPhaseBreakdown(trades, regimeByDate, initialCapital) {
    const map = regimeByDate instanceof Map
      ? regimeByDate
      : new Map(Object.entries(regimeByDate || {}));

    const buckets = {
      UP: [],
      SIDEWAYS: [],
      DOWN: [],
      INSUFFICIENT_DATA: []
    };

    for (const t of (Array.isArray(trades) ? trades : [])) {
      const refDate = t.signalDate || t.entryDate;
      const reg = t.entryMarketCycleRegime || map.get(refDate) || REGIMES.INSUFFICIENT_DATA;
      if (!buckets[reg]) buckets.INSUFFICIENT_DATA.push(t);
      else buckets[reg].push(t);
    }

    const order = [REGIMES.UP, REGIMES.SIDEWAYS, REGIMES.DOWN];
    if (buckets.INSUFFICIENT_DATA.length > 0) order.push(REGIMES.INSUFFICIENT_DATA);

    return order.map(regimeId => {
      const meta = REGIME_META[regimeId] || REGIME_META.INSUFFICIENT_DATA;
      const stats = computeTradeSubsetStats(buckets[regimeId], initialCapital);
      return {
        regime: regimeId,
        label: meta.label,
        shortLabel: meta.shortLabel,
        arrow: meta.arrow,
        color: meta.color,
        ...stats
      };
    });
  }

  /**
   * Quebra de performance alinhada a cada bloco contíguo de período exibido no gráfico anual.
   */
  function buildPeriodBreakdown(trades, periods, initialCapital) {
    const list = Array.isArray(trades) ? trades : [];
    return (Array.isArray(periods) ? periods : []).map(period => {
      const matched = list.filter(t => {
        const refDate = t.signalDate || t.entryDate;
        return refDate && refDate >= period.startDate && refDate <= period.endDate;
      });
      return {
        periodId: period.id,
        regime: period.regime,
        label: `${period.shortLabel} (${period.monthRangeLabel})`,
        shortLabel: period.shortLabel,
        monthRangeLabel: period.monthRangeLabel,
        startDate: period.startDate,
        endDate: period.endDate,
        durationTradingDays: period.durationTradingDays,
        marketReturnPct: period.returnPct,
        arrow: period.arrow,
        color: period.color,
        ...computeTradeSubsetStats(matched, initialCapital)
      };
    });
  }

  function tradeMatchKey(t) {
    return `${String(t?.symbol || '').toUpperCase()}|${String(t?.signalDate || '')}`;
  }

  function fmtPctSigned(v) {
    if (!Number.isFinite(Number(v))) return '—';
    const n = Number(v);
    return `${n >= 0 ? '+' : ''}${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  }

  function fmtMoney(v) {
    if (!Number.isFinite(Number(v))) return '—';
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v));
  }

  /**
   * Gera insights descritivos e conclusão honesta baseados exclusivamente nos dados reais simulados.
   * Nunca afirma causalidade nem recomenda regras automáticas com amostra anual única.
   */
  function buildDescriptiveInsights({
    metricsA,
    metricsB,
    deltas,
    phaseBreakdownA,
    audit,
    marketId,
    year,
    filterPolicy
  }) {
    const insights = [];
    const totalA = metricsA.totalTrades;
    const totalB = metricsB.totalTrades;

    if (totalA === 0) {
      return {
        insights: [
          {
            kind: 'neutral',
            text: `Nenhuma operação foi ativada em ${marketId} no ano de ${year} com as regras da estratégia selecionada.`
          },
          {
            kind: 'neutral',
            text: 'Sem trades executados na amostra, não é possível comparar impacto de retorno, taxa de acerto ou drawdown entre os cenários.'
          }
        ],
        conclusion: `A amostra de ${marketId} em ${year} não gerou entradas válidas sob os critérios do Método Ouro configurados. Avalie outro ano, universo ou cenário antes de tirar conclusões sobre filtros de ciclo.`
      };
    }

    const activePhases = (phaseBreakdownA || []).filter(p => p.trades > 0 && p.regime !== REGIMES.INSUFFICIENT_DATA);
    if (activePhases.length > 0) {
      const bestPhase = activePhases.slice().sort((a, b) => b.netProfit - a.netProfit)[0];
      const worstPhase = activePhases.slice().sort((a, b) => a.netProfit - b.netProfit)[0];

      insights.push({
        kind: bestPhase.netProfit >= 0 ? 'good' : 'neutral',
        text: `Na estratégia sem filtro, a fase com maior resultado acumulado em ${year} foi ${bestPhase.label}: ${fmtPctSigned(bestPhase.returnPct)} (${fmtMoney(bestPhase.netProfit)}) em ${bestPhase.trades} ${bestPhase.trades === 1 ? 'operação' : 'operações'}.`
      });

      if (worstPhase.regime !== bestPhase.regime) {
        const riskPhase = activePhases.slice().sort((a, b) => a.maxDrawdownContribPct - b.maxDrawdownContribPct)[0];
        insights.push({
          kind: worstPhase.netProfit < 0 ? 'warn' : 'neutral',
          text: `O menor resultado foi registrado em ${worstPhase.label} (${fmtPctSigned(worstPhase.returnPct)}, ${worstPhase.trades} trades), enquanto o maior drawdown local ocorreu em ${riskPhase.label} (${fmtPctSigned(riskPhase.maxDrawdownContribPct)}).`
        });
      }
    }

    if (deltas.totalReturnPct.abs !== null) {
      const retDiff = deltas.totalReturnPct.abs;
      const ddDiff = round2(Math.abs(metricsB.maxDrawdownPct) - Math.abs(metricsA.maxDrawdownPct));
      const ddText = ddDiff < 0
        ? `reduziu o drawdown máximo em ${Math.abs(ddDiff).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} p.p.`
        : (ddDiff > 0
          ? `aumentou o drawdown máximo em ${ddDiff.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} p.p.`
          : 'manteve o drawdown máximo inalterado.');
      insights.push({
        kind: retDiff >= 0 && ddDiff <= 0 ? 'good' : (retDiff < 0 && ddDiff > 0 ? 'warn' : 'neutral'),
        text: `Com o filtro configurado (Alta: ${ACTION_META[filterPolicy.UP].shortLabel}, Lateral: ${ACTION_META[filterPolicy.SIDEWAYS].shortLabel}, Baixa: ${ACTION_META[filterPolicy.DOWN].shortLabel}), o retorno variou ${retDiff >= 0 ? '+' : ''}${retDiff.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} p.p. (${fmtPctSigned(metricsA.totalReturnPct)} → ${fmtPctSigned(metricsB.totalReturnPct)}) e ${ddText}`
      });
    }

    const blockedCount = audit.blockedTradesMatched.length;
    if (audit.blockedSignalsCount > 0 || blockedCount > 0) {
      const oppPnl = audit.opportunityCostNetPnl;
      const oppDesc = blockedCount > 0
        ? (oppPnl > 0
          ? ` Essas operações evitadas somaram ${fmtMoney(oppPnl)} (${fmtPctSigned(audit.opportunityCostReturnPct)}) no cenário sem filtro (custo de oportunidade).`
          : ` Essas operações evitadas somaram ${fmtMoney(oppPnl)} (${fmtPctSigned(audit.opportunityCostReturnPct)}) no cenário sem filtro (perdas evitadas).`)
        : '';
      insights.push({
        kind: oppPnl <= 0 && blockedCount > 0 ? 'good' : 'neutral',
        text: `O filtro bloqueou ${audit.blockedSignalsCount} ${audit.blockedSignalsCount === 1 ? 'sinal' : 'sinais'} de entrada (${blockedCount} ${blockedCount === 1 ? 'trade teria sido executado' : 'trades teriam sido executados'} na base A).${oppDesc}`
      });
    } else if (audit.reducedSignalsCount > 0) {
      insights.push({
        kind: 'neutral',
        text: `Nenhum sinal foi bloqueado; ${audit.reducedSignalsCount} ${audit.reducedSignalsCount === 1 ? 'sinal teve' : 'sinais tiveram'} exposição reduzida conforme a política do filtro.`
      });
    }

    if (totalA < MIN_RELIABLE_TRADES || totalB < MIN_RELIABLE_TRADES) {
      insights.push({
        kind: 'info',
        text: `Amostra reduzida (Sem filtro: ${totalA} trades; Com filtro: ${totalB} trades). Resultados anuais isolados com menos de ${MIN_RELIABLE_TRADES} operações têm alta variância estatística.`
      });
    }

    // Conclusão descritiva, sem afirmação de causalidade nem recomendação automática
    const retDelta = deltas.totalReturnPct.abs || 0;
    const ddImproved = Math.abs(metricsB.maxDrawdownPct) < Math.abs(metricsA.maxDrawdownPct);
    const ddWorsened = Math.abs(metricsB.maxDrawdownPct) > Math.abs(metricsA.maxDrawdownPct);
    let summarySentence = '';
    if (retDelta > 0 && ddImproved) {
      summarySentence = 'Neste recorte histórico específico, o cenário com filtro apresentou retorno superior e drawdown menor do que a estratégia original.';
    } else if (retDelta > 0 && ddWorsened) {
      summarySentence = 'Neste recorte histórico específico, o filtro apresentou retorno superior, porém com drawdown mais elevado.';
    } else if (retDelta < 0 && ddImproved) {
      summarySentence = 'Neste recorte histórico específico, o filtro reduziu o drawdown, com redução no retorno acumulado (trade-off entre proteção e participação).';
    } else if (retDelta < 0 && ddWorsened) {
      summarySentence = 'Neste recorte histórico específico, o cenário sem filtro apresentou desempenho superior tanto em retorno quanto em controle de drawdown.';
    } else {
      summarySentence = 'Neste recorte histórico específico, os dois cenários apresentaram resultados semelhantes.';
    }

    const conclusion = `${summarySentence} Os números referem-se exclusivamente à amostra de ${marketId} em ${year} e não comprovam causalidade nem justificam alterações automáticas na estratégia sem validação em múltiplos anos e regimes.`;

    return { insights, conclusion };
  }

  /**
   * Compara lado a lado a Simulação A (sem filtro) e a Simulação B (com filtro).
   */
  function compareCycleScenarios({
    simA,
    simB,
    regimeByDate,
    periods = [],
    filterPolicy = DEFAULT_FILTER_POLICY,
    decisionLog = [],
    marketId = 'IBOV',
    year = new Date().getFullYear(),
    strategyLabel = 'Método Ouro'
  } = {}) {
    const normalizedPolicy = normalizeFilterPolicy(filterPolicy);
    const initialCapital = Number(simA?.metadata?.config?.initialCapital) || 500000;
    const metricsA = extractScenarioMetrics(simA, initialCapital);
    const metricsB = extractScenarioMetrics(simB, initialCapital);

    const deltas = {
      totalReturnPct: safeDelta(metricsB.totalReturnPct, metricsA.totalReturnPct),
      netProfit: safeDelta(metricsB.netProfit, metricsA.netProfit),
      totalTrades: safeDelta(metricsB.totalTrades, metricsA.totalTrades),
      winRatePct: safeDelta(metricsB.winRatePct, metricsA.winRatePct),
      profitFactor: (metricsA.profitFactor !== null && metricsB.profitFactor !== null)
        ? safeDelta(metricsB.profitFactor, metricsA.profitFactor)
        : { abs: null, pct: null },
      maxDrawdownPct: safeDelta(metricsB.maxDrawdownPct, metricsA.maxDrawdownPct),
      expectancyAmount: safeDelta(metricsB.expectancyAmount, metricsA.expectancyAmount),
      expectancyR: safeDelta(metricsB.expectancyR, metricsA.expectancyR),
      exposurePct: safeDelta(metricsB.exposurePct, metricsA.exposurePct)
    };

    const tradesA = Array.isArray(simA?.trades) ? simA.trades : [];
    const tradesB = Array.isArray(simB?.trades) ? simB.trades : [];
    const keysB = new Set(tradesB.map(tradeMatchKey));
    const logs = Array.isArray(decisionLog) ? decisionLog : [];

    const blockedLogs = logs.filter(l => l.status === 'BLOCKED');
    const reducedLogs = logs.filter(l => l.status === 'REDUCED');
    const acceptedLogs = logs.filter(l => l.status === 'ACCEPTED');
    const blockedKeySet = new Set(blockedLogs.map(l => `${String(l.symbol || '').toUpperCase()}|${String(l.signalDate || '')}`));

    // Trades que ocorreram em A e foram bloqueados em B (custo de oportunidade / perdas evitadas)
    const blockedTradesMatched = tradesA.filter(t => {
      const k = tradeMatchKey(t);
      return blockedKeySet.has(k) || (!keysB.has(k) && normalizedPolicy[t.entryMarketCycleRegime || ''] === 'BLOCK');
    });
    const opportunityCostNetPnl = round2(blockedTradesMatched.reduce((acc, t) => acc + (Number(t.netPnl) || 0), 0));
    const opportunityCostReturnPct = initialCapital > 0 ? round2((opportunityCostNetPnl / initialCapital) * 100) : 0;

    // Enriquecer log de decisões bloqueadas com o desfecho real no cenário A (quando houve trade)
    const tradesAByKey = new Map();
    for (const t of tradesA) tradesAByKey.set(tradeMatchKey(t), t);

    const enrichedDecisions = logs
      .filter(l => l.status === 'BLOCKED' || l.status === 'REDUCED')
      .map(l => {
        const key = `${String(l.symbol || '').toUpperCase()}|${String(l.signalDate || '')}`;
        const baselineTrade = tradesAByKey.get(key) || null;
        return {
          symbol: l.symbol,
          signalDate: l.signalDate,
          regime: l.regime,
          regimeLabel: (REGIME_META[l.regime] || REGIME_META.INSUFFICIENT_DATA).shortLabel,
          status: l.status,
          actionLabel: l.status === 'BLOCKED' ? 'Bloqueada' : `Reduzida (${Math.round((l.exposureFactor || normalizedPolicy.reduceFactor) * 100)}%)`,
          reason: l.reason,
          exposureFactor: l.exposureFactor ?? 1,
          baselineNetPnl: baselineTrade ? round2(baselineTrade.netPnl) : null,
          baselineR: baselineTrade ? round2(baselineTrade.rMultiple) : null,
          hadBaselineTrade: Boolean(baselineTrade)
        };
      });

    const phaseBreakdownA = buildPhaseBreakdown(tradesA, regimeByDate, initialCapital);
    const phaseBreakdownB = buildPhaseBreakdown(tradesB, regimeByDate, initialCapital);
    const periodBreakdownA = buildPeriodBreakdown(tradesA, periods, initialCapital);
    const periodBreakdownB = buildPeriodBreakdown(tradesB, periods, initialCapital);

    const audit = {
      acceptedSignalsCount: acceptedLogs.length,
      reducedSignalsCount: reducedLogs.length,
      blockedSignalsCount: blockedLogs.length,
      blockedTradesMatched,
      blockedTradesCount: blockedTradesMatched.length,
      opportunityCostNetPnl,
      opportunityCostReturnPct,
      decisions: enrichedDecisions.slice(0, 150),
      totalDecisionsLogged: enrichedDecisions.length
    };

    const narrative = buildDescriptiveInsights({
      metricsA,
      metricsB,
      deltas,
      phaseBreakdownA,
      audit,
      marketId,
      year,
      filterPolicy: normalizedPolicy
    });

    return {
      modelVersion: MODEL_VERSION,
      marketId,
      year: Number(year),
      strategyLabel,
      filterPolicy: normalizedPolicy,
      premisesIdentical: true,
      scenarioA: {
        id: 'A_UNFILTERED',
        label: 'Sem Filtro de Ciclo',
        subtitle: 'Estratégia original inalterada (linha de base)',
        metrics: metricsA,
        equityCurve: Array.isArray(simA?.equityCurve) ? simA.equityCurve : [],
        tradesCount: tradesA.length
      },
      scenarioB: {
        id: 'B_FILTERED',
        label: 'Com Filtro de Ciclo',
        subtitle: 'Mesmas regras + política de regime aplicada em D-1',
        metrics: metricsB,
        equityCurve: Array.isArray(simB?.equityCurve) ? simB.equityCurve : [],
        tradesCount: tradesB.length
      },
      deltas,
      phaseBreakdown: {
        unfiltered: phaseBreakdownA,
        filtered: phaseBreakdownB
      },
      periodBreakdown: {
        unfiltered: periodBreakdownA,
        filtered: periodBreakdownB
      },
      audit,
      insights: narrative.insights,
      conclusion: narrative.conclusion
    };
  }

  return {
    MODEL_VERSION,
    MIN_RELIABLE_TRADES,
    REGIMES,
    REGIME_MODES,
    REGIME_MODE_META,
    FILTER_ACTIONS,
    REGIME_META,
    ACTION_META,
    DEFAULT_METHODOLOGY,
    DEFAULT_FILTER_POLICY,
    normalizeIsoDate,
    normalizeRegimeMode,
    normalizeFilterPolicy,
    calculateSmaSeries,
    classifyRawDirection,
    formatMonthRange,
    classifyBenchmarkSeries,
    buildRegimePeriods,
    summarizeMarketYear,
    buildRegimeByDateMap,
    extractScenarioMetrics,
    computeTradeSubsetStats,
    buildPhaseBreakdown,
    buildPeriodBreakdown,
    compareCycleScenarios
  };
});
