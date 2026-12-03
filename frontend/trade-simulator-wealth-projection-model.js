/**
 * HEALTHY TREND TRADER — PROJEÇÃO PATRIMONIAL DO SIMULADOR
 *
 * Camada adicional, pura e 100% isolada sobre a curva patrimonial original da simulação.
 * REGRA INEGOCIÁVEL: nunca altera, recalcula ou contamina trades, sinais,
 * rentabilidade ou a curva original da estratégia.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TradeSimulatorWealthProjectionModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MOVEMENT_TYPES = Object.freeze({
    NONE: 'NONE',
    DEPOSIT: 'DEPOSIT',
    WITHDRAWAL: 'WITHDRAWAL'
  });

  const MOVEMENT_TIMINGS = Object.freeze({
    START_OF_MONTH: 'START_OF_MONTH',
    END_OF_MONTH: 'END_OF_MONTH'
  });

  function round2(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.round(n * 100) / 100;
  }

  function normalizeIsoDate(raw) {
    if (!raw) return null;
    const str = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const d = new Date(str);
    if (!Number.isFinite(d.getTime())) return null;
    return d.toISOString().slice(0, 10);
  }

  function lastDayOfMonth(year, monthIndex0) {
    return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  }

  function formatIso(year, monthIndex0, day) {
    return `${year}-${String(monthIndex0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  function normalizeConfig(rawConfig = {}, fallbackStartDate = null) {
    const rawType = String(rawConfig.movementType || MOVEMENT_TYPES.NONE).trim().toUpperCase();
    const movementType = Object.values(MOVEMENT_TYPES).includes(rawType) ? rawType : MOVEMENT_TYPES.NONE;
    const rawTiming = String(rawConfig.timing || MOVEMENT_TIMINGS.START_OF_MONTH).trim().toUpperCase();
    const timing = Object.values(MOVEMENT_TIMINGS).includes(rawTiming) ? rawTiming : MOVEMENT_TIMINGS.START_OF_MONTH;
    const parsedAmount = Number(rawConfig.monthlyAmount);
    const monthlyAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? round2(parsedAmount) : 0;
    const startDate = normalizeIsoDate(rawConfig.startDate) || normalizeIsoDate(fallbackStartDate) || null;
    return {
      movementType,
      monthlyAmount,
      startDate,
      timing
    };
  }

  function generateMonthlyMovementDates(effectiveStartIso, endIso, timing) {
    if (!effectiveStartIso || !endIso || effectiveStartIso > endIso) return [];
    const [startY, startM] = effectiveStartIso.split('-').map(Number);
    const [endY, endM] = endIso.split('-').map(Number);
    if (!Number.isFinite(startY) || !Number.isFinite(endY)) return [];

    const dates = [];
    let y = startY;
    let m0 = startM - 1;
    const endKey = endY * 12 + (endM - 1);

    while (y * 12 + m0 <= endKey) {
      const day = timing === MOVEMENT_TIMINGS.END_OF_MONTH ? lastDayOfMonth(y, m0) : 1;
      const iso = formatIso(y, m0, day);
      if (iso >= effectiveStartIso && iso <= endIso) {
        dates.push(iso);
      }
      m0 += 1;
      if (m0 >= 12) {
        m0 = 0;
        y += 1;
      }
    }
    return dates;
  }

  /**
   * Calcula a Projeção Patrimonial como camada pura sobre a curva original.
   *
   * @param {Object} params
   * @param {Array<{date:string, equity:number}>} params.originalCurve
   * @param {number} params.initialCapital
   * @param {Object} [params.config]
   */
  function calculateWealthProjection({ originalCurve = [], initialCapital = 0, config = {} } = {}) {
    const baseCapital = Number.isFinite(Number(initialCapital)) && Number(initialCapital) >= 0
      ? round2(Number(initialCapital))
      : 0;

    // Clona e ordena os pontos originais sem jamais mutar o array de entrada
    const cleanOriginal = (Array.isArray(originalCurve) ? originalCurve : [])
      .map((pt, idx) => {
        const iso = normalizeIsoDate(pt?.date || pt?.time || pt?.exitDate);
        const eq = Number(pt?.equity);
        if (!iso || !Number.isFinite(eq)) return null;
        return { date: iso, equity: round2(eq), _idx: idx };
      })
      .filter(Boolean)
      .sort((a, b) => a.date.localeCompare(b.date) || (a._idx - b._idx));

    if (cleanOriginal.length === 0) {
      const cfg = normalizeConfig(config, null);
      return {
        isEmpty: true,
        config: cfg,
        initialCapital: baseCapital,
        totalDeposited: 0,
        totalWithdrawn: 0,
        netCapitalMovement: 0,
        operationalResult: 0,
        originalReturnPct: 0,
        finalOriginalEquity: baseCapital,
        finalProjectedEquity: baseCapital,
        projectedTotalDelta: 0,
        projectedTotalDeltaPct: 0,
        cappedWithdrawalsCount: 0,
        movements: [],
        series: []
      };
    }

    const firstDate = cleanOriginal[0].date;
    const lastDate = cleanOriginal[cleanOriginal.length - 1].date;
    const cfg = normalizeConfig(config, firstDate);

    // Garante ponto inicial de referência no patrimônio inicial (sem alterar os pontos seguintes)
    const opEvents = [];
    let prevOriginalEq = baseCapital;
    for (const pt of cleanOriginal) {
      const deltaOp = round2(pt.equity - prevOriginalEq);
      opEvents.push({
        date: pt.date,
        kind: 'OP',
        order: 1,
        originalEquity: pt.equity,
        deltaOp
      });
      prevOriginalEq = pt.equity;
    }

    const finalOriginalEquity = cleanOriginal[cleanOriginal.length - 1].equity;
    const operationalResult = round2(finalOriginalEquity - baseCapital);
    const originalReturnPct = baseCapital > 0 ? round2((operationalResult / baseCapital) * 100) : 0;

    // Quando movimentação está desativada ou valor <= 0, projeção coincide 100% com a curva original
    if (cfg.movementType === MOVEMENT_TYPES.NONE || cfg.monthlyAmount <= 0) {
      const series = [
        { date: firstDate, originalEquity: baseCapital, projectedEquity: baseCapital, movementDelta: 0, isBaseline: true },
        ...cleanOriginal.map(pt => ({
          date: pt.date,
          originalEquity: pt.equity,
          projectedEquity: pt.equity,
          movementDelta: 0
        }))
      ];
      return {
        isEmpty: false,
        config: cfg,
        initialCapital: baseCapital,
        totalDeposited: 0,
        totalWithdrawn: 0,
        netCapitalMovement: 0,
        operationalResult,
        originalReturnPct,
        finalOriginalEquity,
        finalProjectedEquity: finalOriginalEquity,
        projectedTotalDelta: operationalResult,
        projectedTotalDeltaPct: originalReturnPct,
        cappedWithdrawalsCount: 0,
        movements: [],
        series
      };
    }

    const effectiveStart = cfg.startDate && cfg.startDate > firstDate ? cfg.startDate : firstDate;
    const movementDates = generateMonthlyMovementDates(effectiveStart, lastDate, cfg.timing);
    const movementOrder = cfg.timing === MOVEMENT_TIMINGS.START_OF_MONTH ? 0 : 2;

    const timeline = [
      ...opEvents,
      ...movementDates.map(d => ({
        date: d,
        kind: 'MOVEMENT',
        order: movementOrder
      }))
    ].sort((a, b) => a.date.localeCompare(b.date) || (a.order - b.order));

    let curOriginal = baseCapital;
    let curProjected = baseCapital;
    let totalDeposited = 0;
    let totalWithdrawn = 0;
    let cappedWithdrawalsCount = 0;
    const movements = [];
    const rawSeries = [
      { date: firstDate, originalEquity: baseCapital, projectedEquity: baseCapital, movementDelta: 0, isBaseline: true }
    ];

    for (const ev of timeline) {
      if (ev.kind === 'OP') {
        curOriginal = ev.originalEquity;
        curProjected = round2(Math.max(0, curProjected + ev.deltaOp));
        rawSeries.push({
          date: ev.date,
          originalEquity: curOriginal,
          projectedEquity: curProjected,
          movementDelta: 0
        });
      } else {
        let appliedAmount = 0;
        let capped = false;
        if (cfg.movementType === MOVEMENT_TYPES.DEPOSIT) {
          appliedAmount = cfg.monthlyAmount;
          curProjected = round2(curProjected + appliedAmount);
          totalDeposited = round2(totalDeposited + appliedAmount);
        } else if (cfg.movementType === MOVEMENT_TYPES.WITHDRAWAL) {
          const available = Math.max(0, curProjected);
          appliedAmount = round2(Math.min(cfg.monthlyAmount, available));
          if (appliedAmount < cfg.monthlyAmount) {
            capped = true;
            cappedWithdrawalsCount += 1;
          }
          curProjected = round2(Math.max(0, curProjected - appliedAmount));
          totalWithdrawn = round2(totalWithdrawn + appliedAmount);
        }
        const signedDelta = cfg.movementType === MOVEMENT_TYPES.DEPOSIT ? appliedAmount : -appliedAmount;
        movements.push({
          date: ev.date,
          type: cfg.movementType,
          requestedAmount: cfg.monthlyAmount,
          appliedAmount,
          capped,
          projectedEquityAfter: curProjected
        });
        rawSeries.push({
          date: ev.date,
          originalEquity: curOriginal,
          projectedEquity: curProjected,
          movementDelta: signedDelta
        });
      }
    }

    // Consolida múltiplos eventos no mesmo dia mantendo o estado final do dia para o gráfico
    const seriesByDate = new Map();
    for (const pt of rawSeries) {
      const prev = seriesByDate.get(pt.date);
      seriesByDate.set(pt.date, {
        date: pt.date,
        originalEquity: pt.originalEquity,
        projectedEquity: pt.projectedEquity,
        movementDelta: round2((prev?.movementDelta || 0) + (pt.movementDelta || 0))
      });
    }
    const series = [...seriesByDate.values()];
    const finalProjectedEquity = curProjected;
    const netCapitalMovement = round2(totalDeposited - totalWithdrawn);
    const projectedTotalDelta = round2(finalProjectedEquity - baseCapital);
    const projectedTotalDeltaPct = baseCapital > 0 ? round2((projectedTotalDelta / baseCapital) * 100) : 0;

    return {
      isEmpty: false,
      config: cfg,
      initialCapital: baseCapital,
      totalDeposited,
      totalWithdrawn,
      netCapitalMovement,
      operationalResult,
      originalReturnPct,
      finalOriginalEquity,
      finalProjectedEquity,
      projectedTotalDelta,
      projectedTotalDeltaPct,
      cappedWithdrawalsCount,
      movements,
      series
    };
  }

  return {
    MOVEMENT_TYPES,
    MOVEMENT_TIMINGS,
    normalizeConfig,
    generateMonthlyMovementDates,
    calculateWealthProjection
  };
});
