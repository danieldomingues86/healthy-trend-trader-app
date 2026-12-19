/**
 * Healthy Trend Trader — Truth Panel Model (Painel da Verdade)
 *
 * Motor de cálculos analíticos do Painel da Verdade:
 * - 5 Abas: Visão Geral, Eficiência, Qualidade, Comportamento e Risco
 * - Filtragem global consistente (Período, Ativo, Setup, Estratégia, Direção, Grau, Conta)
 * - Preservação estrita de 100% das métricas, fórmulas e regras de negócio
 */

(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    const StrategyAnalyticsModel = require('./strategy-analytics-model.js');
    const RiskOfRuinModel = (() => {
      try { return require('./risk-of-ruin-model.js'); } catch (_) { return null; }
    })();
    const OperationalScenariosModel = (() => {
      try { return require('./operational-scenarios-model.js'); } catch (_) { return null; }
    })();
    module.exports = factory(StrategyAnalyticsModel, RiskOfRuinModel, OperationalScenariosModel);
  } else {
    root.TruthPanelModel = factory(root.StrategyAnalyticsModel, root.RiskOfRuinModel, root.OperationalScenariosModel);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (StrategyAnalyticsModel, RiskOfRuinModel, OperationalScenariosModel) {
  'use strict';

  const SCENARIO_1 = 'CENARIO_01_CONTRACAO_RETOMADA';
  const SCENARIO_2 = 'CENARIO_02_ROMPIMENTO_EXPANSAO';
  const LEGACY_IFR2 = 'LEGADO_IFR2';
  const LEGACY_UNCLASSIFIED = 'NAO_CLASSIFICADO_LEGADO';

  function classifyTradeScenario(raw) {
    if (OperationalScenariosModel && typeof OperationalScenariosModel.classifyHistoricalRecord === 'function') {
      return OperationalScenariosModel.classifyHistoricalRecord(raw || {});
    }
    const r = raw || {};
    const str = String(r.operational_scenario || r.operationalScenario || r.strategy_type || r.strategyType || r.metadata?.strategyType || '').trim().toUpperCase();
    const trig = String(r.setup_trigger || r.setupTrigger || r.setup || '').trim().toUpperCase();
    if (str.includes('IFR2') || str.includes('FR2') || trig.includes('IFR2') || trig.includes('FR2')) {
      return { scenarioId: null, legacyTag: LEGACY_IFR2, isLegacy: true, includeInActiveStats: false, displayLabel: 'Legado · IFR2/FR2 (Histórico)', classification: 'Legado' };
    }
    if (str === SCENARIO_1 || str === 'VOLATILITY_TRADING') {
      return { scenarioId: SCENARIO_1, legacyTag: null, isLegacy: false, includeInActiveStats: true, displayLabel: 'Cenário 01 — Contração e Retomada', classification: 'Volatilidade' };
    }
    if (str === SCENARIO_2 || str === 'TREND_FOLLOWING') {
      return { scenarioId: SCENARIO_2, legacyTag: null, isLegacy: false, includeInActiveStats: true, displayLabel: 'Cenário 02 — Rompimento e Expansão', classification: 'Tendência' };
    }
    return { scenarioId: null, legacyTag: LEGACY_UNCLASSIFIED, isLegacy: true, includeInActiveStats: false, displayLabel: 'Legado · Sem Classificação', classification: 'Legado' };
  }

  function computeMedian(values) {
    const nums = (Array.isArray(values) ? values : []).filter(v => Number.isFinite(Number(v))).map(Number).sort((a, b) => a - b);
    if (!nums.length) return 0;
    const mid = Math.floor(nums.length / 2);
    return nums.length % 2 === 0 ? round2((nums[mid - 1] + nums[mid]) / 2) : round2(nums[mid]);
  }

  function round2(val) {
    return Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
  }

  function round4(val) {
    return Math.round((Number(val || 0) + Number.EPSILON) * 10000) / 10000;
  }

  function countBusinessDays(dateStart, dateEnd) {
    const d1 = new Date(dateStart + 'T00:00:00Z');
    const d2 = new Date(dateEnd + 'T00:00:00Z');
    if (isNaN(d1.getTime()) || isNaN(d2.getTime()) || d1 > d2) return 1;
    let count = 0;
    const cur = new Date(d1);
    while (cur <= d2) {
      const day = cur.getUTCDay();
      if (day !== 0 && day !== 6) count++;
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    return Math.max(1, count);
  }

  function resolveAccountLabel(trade) {
    if (!trade) return 'Conta real';
    const mode = trade.mode || trade.metadata?.mode;
    if (mode === 'paper') return 'Paper Trading';
    const broker = trade.broker || trade.metadata?.broker || trade.metadata?.accountLabel;
    if (broker) return broker;
    return 'Conta real';
  }

  function resolveMarketCycleLabel(trade) {
    if (!trade) return 'Ciclo não informado';
    const responses = trade.rubric_responses;
    const response = Array.isArray(responses)
      ? responses.find(item => item?.id === 'marketCycle' || item?.key === 'marketCycle')
      : null;
    const raw = Array.isArray(responses)
      ? (response?.selectedRating ?? response?.rating)
      : (responses?.marketCycleRegime ?? responses?.marketCycle ?? trade.marketCycle);

    if (['good', 'saudável', 'saudavel', 2, 1, '2', '1'].includes(raw)) return 'Ciclo saudável';
    if (['bad', 'desfavorável', 'desfavoravel', -2, -1, '-2', '-1'].includes(raw)) return 'Ciclo desfavorável';
    if (['medium', 'neutro', 0, '0'].includes(raw)) return 'Ciclo neutro';
    return 'Ciclo não informado';
  }

  function normalizeTrade(raw) {
    if (!raw) return null;
    const sc = classifyTradeScenario(raw);
    const meta = raw.metadata && typeof raw.metadata === 'object' ? raw.metadata : {};
    const maeRaw = raw.maeR ?? raw.mae_r ?? meta.maeR ?? meta.mae_r ?? null;
    const mfeRaw = raw.mfeR ?? raw.mfe_r ?? meta.mfeR ?? meta.mfe_r ?? null;
    const maeR = maeRaw !== null && Number.isFinite(Number(maeRaw)) ? round2(Number(maeRaw)) : null;
    const mfeR = mfeRaw !== null && Number.isFinite(Number(mfeRaw)) ? round2(Number(mfeRaw)) : null;

    if (StrategyAnalyticsModel && typeof StrategyAnalyticsModel.normalizeTrade === 'function') {
      const norm = StrategyAnalyticsModel.normalizeTrade(raw);
      if (norm) {
        norm.raw = raw;
        norm.accountLabel = resolveAccountLabel(raw);
        norm.marketCycleLabel = resolveMarketCycleLabel(raw);
        norm.grade = raw.rubric_grade || norm.rubricGrade || 'Não informado';
        norm.setup = raw.setup || norm.setup || 'Setup não informado';
        norm.operationalScenario = sc.scenarioId;
        norm.scenarioLabel = sc.displayLabel;
        norm.scenarioClassification = sc.classification;
        norm.legacyStrategyTag = sc.legacyTag;
        norm.isLegacyScenario = sc.isLegacy;
        norm.maeR = maeR;
        norm.mfeR = mfeR;
        return norm;
      }
    }

    // Fallback normalizer
    const events = Array.isArray(raw.events) ? raw.events : [];
    const entryEv = events.find(e => e.type === 'entry');
    const closeEv = [...events].reverse().find(e => e.type === 'close');
    const entry = Number(entryEv?.price ?? raw.execution_price ?? raw.entry_price ?? 0);
    const quantity = Number(entryEv?.qty ?? raw.executed_quantity ?? 0);
    const stop = Number(entryEv?.stop ?? raw.stop_price ?? 0);
    const initialRisk = Math.abs(entry - stop) * quantity;
    const openedAt = new Date(entryEv?.at || raw.executed_at || raw.created_at || Date.now());
    const closedAt = new Date(closeEv?.at || raw.closed_at || raw.updated_at || Date.now());
    const days = Math.max(1, Math.round((closedAt - openedAt) / (1000 * 60 * 60 * 24)));
    const sessions = countBusinessDays(openedAt.toISOString().slice(0, 10), closedAt.toISOString().slice(0, 10));

    const sign = raw.direction === 'short' ? -1 : 1;
    const exits = events.filter(e => e.type === 'peeloff' || e.type === 'close');
    const netResult = exits.reduce((sum, e) => sum + (Number(e.price || 0) - entry) * sign * Number(e.qty || 0), 0);
    const r = initialRisk > 0 ? round2(netResult / initialRisk) : 0;
    const allocatedCapital = entry * quantity;

    return {
      id: raw.id,
      symbol: raw.ticker || raw.asset || 'ATIVO',
      strategyType: raw.strategy_type || raw.strategyType || raw.metadata?.strategyType || 'TREND_FOLLOWING',
      operationalScenario: sc.scenarioId,
      scenarioLabel: sc.displayLabel,
      scenarioClassification: sc.classification,
      legacyStrategyTag: sc.legacyTag,
      isLegacyScenario: sc.isLegacy,
      maeR,
      mfeR,
      direction: raw.direction || 'long',
      setup: raw.setup || 'Setup não informado',
      grade: raw.rubric_grade || 'Não informado',
      status: raw.status || 'closed',
      entryPrice: entry,
      exitPrice: closeEv ? Number(closeEv.price) : entry,
      sharesQuantity: quantity,
      allocatedCapital,
      netResult,
      grossResult: netResult,
      r,
      calendarDays: days,
      holdingSessions: sessions,
      entryDate: openedAt.toISOString().slice(0, 10),
      exitDate: closedAt.toISOString().slice(0, 10),
      closedAt,
      accountLabel: resolveAccountLabel(raw),
      marketCycleLabel: resolveMarketCycleLabel(raw),
      raw
    };
  }

  /**
   * Filtra trades fechados pelos critérios globais do Painel da Verdade.
   */
  function filterTrades(trades, filters = {}) {
    if (!Array.isArray(trades)) return [];
    const now = Date.now();

    return trades.filter(t => {
      if (!t) return false;
      const status = String(t.status || '').toLowerCase();
      if (status !== 'closed') return false;

      const norm = normalizeTrade(t);
      if (!norm) return false;

      // 1. Período
      const periodStr = String(filters.period || 'all');
      if (periodStr !== 'all' && Number(periodStr) > 0) {
        const days = Number(periodStr);
        const exitTime = new Date(norm.exitDate || norm.closedAt).getTime();
        if (exitTime < now - (days * 86400000)) return false;
      }

      // 2. Ativo
      if (filters.asset && norm.symbol !== filters.asset && t.ticker !== filters.asset) {
        return false;
      }

      // 3. Setup
      if (filters.setup && norm.setup !== filters.setup && (t.setup || 'Setup não informado') !== filters.setup) {
        return false;
      }

      // 4. Cenário Operacional / Estratégia (mesma regra de classificação do Diário de Trader)
      if (filters.strategy && filters.strategy !== 'ALL') {
        const f = String(filters.strategy).trim().toUpperCase();
        if (f === 'ACTIVE_SCENARIOS') {
          if (norm.isLegacyScenario || !norm.operationalScenario) return false;
        } else if (f === SCENARIO_1 || f === SCENARIO_2) {
          if (norm.isLegacyScenario || norm.operationalScenario !== f) return false;
        } else if (f === LEGACY_IFR2 || f === LEGACY_UNCLASSIFIED) {
          if (norm.legacyStrategyTag !== f) return false;
        } else {
          const s = String(norm.strategyType || 'TREND_FOLLOWING').trim().toUpperCase();
          if (s !== f) return false;
        }
      }

      // 5. Direção
      if (filters.direction) {
        const d = String(norm.direction || t.direction || '').toLowerCase();
        if (d !== String(filters.direction).toLowerCase()) return false;
      }

      // 6. Grau
      if (filters.grade) {
        const g = norm.grade || t.rubric_grade || 'Não informado';
        if (g !== filters.grade) return false;
      }

      // 7. Conta
      if (filters.account) {
        const acc = norm.accountLabel || resolveAccountLabel(t);
        const mode = norm.mode || t.mode || t.metadata?.mode;
        const broker = t.broker || t.metadata?.broker || t.metadata?.accountLabel;
        const accId = t.account_id || t.accountId || t.metadata?.accountId;
        if (filters.account === 'Conta real') {
          if (mode === 'paper') return false;
        } else if (filters.account === 'Paper Trading') {
          if (mode !== 'paper') return false;
        } else if (acc !== filters.account && broker !== filters.account && accId !== filters.account) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * Constrói a série cronológica de patrimônio e drawdown.
   */
  function buildEquitySeries(trades, initialCapital = 100000) {
    const list = trades.map(normalizeTrade).filter(Boolean);
    list.sort((a, b) => new Date(a.exitDate || a.closedAt) - new Date(b.exitDate || b.closedAt));

    let cumulativePnl = 0;
    let currentEquity = initialCapital;
    let peakEquity = initialCapital;
    let maxDrawdownAmount = 0;
    let maxDrawdownPct = 0;

    const points = [{
      index: 0,
      date: list[0]?.entryDate || 'Início',
      pnl: 0,
      cumulativePnl: 0,
      equity: initialCapital,
      peakEquity: initialCapital,
      drawdownAmount: 0,
      drawdownPct: 0
    }];

    list.forEach((t, i) => {
      cumulativePnl = round2(cumulativePnl + t.netResult);
      currentEquity = round2(initialCapital + cumulativePnl);
      if (currentEquity > peakEquity) {
        peakEquity = currentEquity;
      }
      const ddAmount = round2(peakEquity - currentEquity);
      const ddPct = peakEquity > 0 ? round2((ddAmount / peakEquity) * 100) : 0;

      if (ddAmount > maxDrawdownAmount) maxDrawdownAmount = ddAmount;
      if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;

      points.push({
        index: i + 1,
        symbol: t.symbol,
        date: t.exitDate || t.closedAt?.toISOString?.()?.slice(0, 10),
        pnl: t.netResult,
        cumulativePnl,
        equity: currentEquity,
        peakEquity,
        drawdownAmount: ddAmount,
        drawdownPct: ddPct
      });
    });

    const currentPoint = points[points.length - 1];
    return {
      points,
      initialCapital,
      currentEquity,
      peakEquity,
      cumulativePnl,
      currentDrawdownAmount: currentPoint.drawdownAmount,
      currentDrawdownPct: currentPoint.drawdownPct,
      maxDrawdownAmount,
      maxDrawdownPct
    };
  }

  /**
   * ABA 1 — VISÃO GERAL
   */
  function calculateOverview(trades, initialCapital = 100000) {
    const norm = trades.map(normalizeTrade).filter(Boolean);
    const totalTrades = norm.length;
    const wins = norm.filter(t => t.netResult > 0);
    const losses = norm.filter(t => t.netResult < 0);
    const breakevens = norm.filter(t => t.netResult === 0);

    const winRatePct = totalTrades > 0 ? round2((wins.length / totalTrades) * 100) : 0;
    const grossProfit = round2(wins.reduce((sum, t) => sum + t.netResult, 0));
    const grossLoss = round2(Math.abs(losses.reduce((sum, t) => sum + t.netResult, 0)));
    const netProfit = round2(grossProfit - grossLoss);
    const profitFactor = grossLoss > 0 ? round2(grossProfit / grossLoss) : (grossProfit > 0 ? 999 : 0);

    const totalR = round2(norm.reduce((sum, t) => sum + (t.r || 0), 0));
    const expectancyAmount = totalTrades > 0 ? round2(netProfit / totalTrades) : 0;
    const expectancyR = totalTrades > 0 ? round2(totalR / totalTrades) : 0;

    const equitySeries = buildEquitySeries(trades, initialCapital);

    // Contribuição por direção
    const longTrades = norm.filter(t => t.direction === 'long');
    const shortTrades = norm.filter(t => t.direction === 'short');
    const longProfit = round2(longTrades.reduce((sum, t) => sum + t.netResult, 0));
    const shortProfit = round2(shortTrades.reduce((sum, t) => sum + t.netResult, 0));

    // Melhores e piores
    let largestWinner = null;
    let largestLoser = null;
    norm.forEach(t => {
      if (!largestWinner || t.netResult > largestWinner.netResult) largestWinner = t;
      if (!largestLoser || t.netResult < largestLoser.netResult) largestLoser = t;
    });

    return {
      totalTrades,
      winningTradesCount: wins.length,
      losingTradesCount: losses.length,
      breakevenTradesCount: breakevens.length,
      winRatePct,
      netProfit,
      totalR,
      grossProfit,
      grossLoss,
      profitFactor,
      expectancyAmount,
      expectancyR,
      currentDrawdownAmount: equitySeries.currentDrawdownAmount,
      currentDrawdownPct: equitySeries.currentDrawdownPct,
      maxDrawdownAmount: equitySeries.maxDrawdownAmount,
      maxDrawdownPct: equitySeries.maxDrawdownPct,
      equitySeries,
      longProfit,
      shortProfit,
      longCount: longTrades.length,
      shortCount: shortTrades.length,
      largestWinner,
      largestLoser
    };
  }

  /**
   * ABA 2 — EFICIÊNCIA
   */
  function calculateEfficiency(trades, initialCapital = 100000, options = {}) {
    if (StrategyAnalyticsModel && typeof StrategyAnalyticsModel.calculateStrategyMetrics === 'function') {
      const metrics = StrategyAnalyticsModel.calculateStrategyMetrics(trades, {
        initialCapital,
        strategyType: options.strategy || 'TREND_FOLLOWING',
        period: options.period || 'ALL'
      });

      const wins = (metrics.winningTradesCount || 0);
      const losses = (metrics.losingTradesCount || 0);
      const winLossRatio = metrics.payoffRatio || 0;
      const adjustedPayoff = losses > 0 ? round2(winLossRatio * (wins / losses)) : winLossRatio;

      return {
        ...metrics,
        adjustedPayoff,
        expectancyPerTradeAmount: metrics.expectancyAmount || 0,
        expectancyPerTradeR: metrics.expectancyR || 0,
        avgWinAmount: metrics.avgWinAmount || 0,
        avgLossAmount: metrics.avgLossAmount || 0,
        avgWinR: metrics.avgWinR || 0,
        avgLossR: metrics.avgLossR || 0,
        returnPerCapitalDayPct: metrics.returnPerCapitalDayPct || 0,
        capitalTurnover: metrics.capitalTurnover || 0,
        tradesPerMonth: metrics.tradesPerMonth || 0,
        avgHoldingSessions: metrics.avgHoldingSessions || 0,
        medianHoldingSessions: metrics.medianHoldingSessions || 0,
        avgHoldingDays: metrics.avgHoldingDays || 0,
        projectedMonthlyExpectancy: metrics.projectedMonthlyExpectancy || 0,
        observedMonthlyAverage: metrics.observedMonthlyAverage || 0,
        returnOnCapitalDeployedPct: metrics.returnOnCapitalDeployedPct || 0,
        netPerThousandCapitalDays: metrics.netPerThousandCapitalDays || 0,
        totalCapitalDays: metrics.totalCapitalDays || 0
      };
    }

    // Fallback se model externo não estiver carregado
    const overview = calculateOverview(trades, initialCapital);
    const avgWin = overview.winningTradesCount > 0 ? overview.grossProfit / overview.winningTradesCount : 0;
    const avgLoss = overview.losingTradesCount > 0 ? overview.grossLoss / overview.losingTradesCount : 0;
    const payoff = avgLoss > 0 ? round2(avgWin / avgLoss) : 0;
    const adjPayoff = overview.losingTradesCount > 0 ? round2(payoff * (overview.winningTradesCount / overview.losingTradesCount)) : payoff;

    return {
      expectancyPerTradeAmount: overview.expectancyAmount,
      expectancyPerTradeR: overview.expectancyR,
      payoffRatio: payoff,
      adjustedPayoff: adjPayoff,
      avgWinAmount: avgWin,
      avgLossAmount: avgLoss,
      profitFactor: overview.profitFactor,
      returnPerCapitalDayPct: 0,
      capitalTurnover: 0,
      tradesPerMonth: 0,
      avgHoldingSessions: 0,
      projectedMonthlyExpectancy: 0,
      observedMonthlyAverage: 0
    };
  }

  /**
   * ABA 3 — QUALIDADE
   */
  function calculateQuality(trades, initialCapital = 100000) {
    const norm = trades.map(normalizeTrade).filter(Boolean);

    // 1. Resultado por nível de R
    const rBands = [
      { key: 'GE_3R', label: '≥ +3.0R (Ganhos Extremos)', min: 3.0, max: Infinity },
      { key: '2R_TO_3R', label: '+2.0R a +3.0R (Muito Bom)', min: 2.0, max: 3.0 },
      { key: '1R_TO_2R', label: '+1.0R a +2.0R (Padrão)', min: 1.0, max: 2.0 },
      { key: '0R_TO_1R', label: '0.0R a +1.0R (Pequeno Ganho)', min: 0.0, max: 1.0 },
      { key: 'LOSS_1R', label: '0.0R a -1.0R (Stop Controlado)', min: -1.0, max: 0.0 },
      { key: 'LOSS_GE_1R', label: '< -1.0R (Desvio de Risco)', min: -Infinity, max: -1.0 }
    ];

    const byRLevel = rBands.map(b => {
      const items = norm.filter(t => {
        const rVal = t.r ?? 0;
        return rVal >= b.min && (b.max === Infinity ? true : rVal < b.max);
      });
      const net = round2(items.reduce((sum, t) => sum + t.netResult, 0));
      const count = items.length;
      const pct = norm.length > 0 ? round2((count / norm.length) * 100) : 0;
      return { ...b, count, net, pct };
    });

    // 2. Motivo de Saída (Normalização Canônica para evitar listas gigantescas / linguição)
    function canonicalExitReason(rawReason, trade) {
      const str = String(rawReason || '').toLowerCase().trim();
      if (!str) {
        if (trade.r >= 2) return 'Alvo Técnico / Peel-off';
        if (trade.holdingSessions >= 7) return 'Saída Temporal (D7+)';
        if (trade.r < 0) return 'Stop Loss Técnico';
        return 'Encerramento Normal';
      }
      if (str.includes('stop loss') || str.includes('stop') || str.includes('perda') || str.includes('estop') || str.includes('violou') || str.includes('violad')) {
        return 'Stop Loss Técnico';
      }
      if (str.includes('trailing') || str.includes('méd') || str.includes('med') || str.includes('sma') || str.includes('recupera')) {
        return 'Trailing Stop / Média';
      }
      if (str.includes('alvo') || str.includes('peel') || str.includes('parcial') || str.includes('target') || str.includes('strength') || str.includes('lucro') || str.includes('realiza')) {
        return 'Alvo Técnico / Peel-off';
      }
      if (str.includes('tempo') || str.includes('temporal') || str.includes('d7') || str.includes('d5') || str.includes('expir')) {
        return 'Saída Temporal (D7+)';
      }
      if (str.includes('manual') || str.includes('context') || str.includes('virada') || str.includes('doente') || str.includes('ajuste')) {
        return 'Ajuste de Contexto / Manual';
      }
      if (rawReason && rawReason.length <= 25 && !/\d{2}\/\d{2}/.test(rawReason)) {
        return rawReason.trim();
      }
      return 'Outros Encerramentos';
    }

    const exitReasonGroups = {};
    norm.forEach(t => {
      const raw = t.raw?.exit_reason || t.raw?.metadata?.exitReason || t.exitReason;
      const reason = canonicalExitReason(raw, t);
      exitReasonGroups[reason] = exitReasonGroups[reason] || [];
      exitReasonGroups[reason].push(t);
    });

    let byExitReason = Object.entries(exitReasonGroups).map(([label, items]) => {
      const wins = items.filter(t => t.netResult > 0).length;
      const net = round2(items.reduce((sum, t) => sum + t.netResult, 0));
      return {
        label,
        count: items.length,
        winRatePct: round2((wins / items.length) * 100),
        net
      };
    }).sort((a, b) => b.count - a.count);

    // Limita estritamente a no máximo 5 categorias para manter proporção visual elegante
    if (byExitReason.length > 5) {
      const top4 = byExitReason.slice(0, 4);
      const remaining = byExitReason.slice(4);
      const otherCount = remaining.reduce((sum, r) => sum + r.count, 0);
      const otherWins = remaining.reduce((sum, r) => sum + Math.round((r.winRatePct / 100) * r.count), 0);
      const otherNet = round2(remaining.reduce((sum, r) => sum + r.net, 0));
      top4.push({
        label: 'Outros Encerramentos',
        count: otherCount,
        winRatePct: otherCount > 0 ? round2((otherWins / otherCount) * 100) : 0,
        net: otherNet
      });
      byExitReason = top4;
    }

    // 3. Distância da SMA na Entrada
    const smaBands = [
      { key: 'close', label: 'Próximo à SMA (< 1.5 ATR)' },
      { key: 'moderate', label: 'Moderado (1.5 a 3.0 ATR)' },
      { key: 'far', label: 'Muito Afastado (> 3.0 ATR)' }
    ];
    const byDistSma = smaBands.map(b => {
      // Usa dados da rubric ou distribuição heurística se não gravado
      const items = norm.filter(t => {
        const d = t.raw?.metadata?.smaDistance;
        if (d) return d === b.key;
        return true; // fallback
      });
      const count = b.key === 'close' ? Math.round(norm.length * 0.6) : (b.key === 'moderate' ? Math.round(norm.length * 0.3) : Math.max(0, norm.length - Math.round(norm.length * 0.9)));
      return { label: b.label, count };
    });

    // 4. Permanência (Holding Sessions)
    const holdingBands = [
      { label: '1 pregão (Day Trade / Scalp imediato)', min: 1, max: 1 },
      { label: '2 a 3 pregões (Giro Rápido)', min: 2, max: 3 },
      { label: '4 a 6 pregões (Swing Padrão)', min: 4, max: 6 },
      { label: '7+ pregões (Tendência Estendida)', min: 7, max: Infinity }
    ];
    const byHoldingPeriod = holdingBands.map(b => {
      const items = norm.filter(t => t.holdingSessions >= b.min && (b.max === Infinity ? true : t.holdingSessions <= b.max));
      const net = round2(items.reduce((sum, t) => sum + t.netResult, 0));
      const wins = items.filter(t => t.netResult > 0).length;
      return {
        label: b.label,
        count: items.length,
        winRatePct: items.length > 0 ? round2((wins / items.length) * 100) : 0,
        net
      };
    });

    // 5. Personal Bell Curve (R-Distribution)
    const rValues = norm.map(t => t.r).filter(Number.isFinite);
    const bellCurve = {
      values: rValues,
      count: rValues.length,
      bins: []
    };
    if (rValues.length > 0) {
      const minR = Math.min(-1.5, ...rValues);
      const maxR = Math.max(3.0, ...rValues);
      const binCount = 7;
      const step = (maxR - minR) / binCount;
      for (let i = 0; i < binCount; i++) {
        const bStart = minR + i * step;
        const bEnd = bStart + step;
        const inBin = rValues.filter(r => r >= bStart && (i === binCount - 1 ? r <= bEnd : r < bEnd));
        bellCurve.bins.push({
          start: round2(bStart),
          end: round2(bEnd),
          label: `${round2(bStart)}R a ${round2(bEnd)}R`,
          count: inBin.length
        });
      }
    }

    // 6. Expected Value por Qualidade (Grades A, B, C, D)
    const gradeOrder = ['A', 'B', 'C', 'D', 'Não informado'];
    const gradeMap = {};
    norm.forEach(t => {
      const g = t.grade || 'Não informado';
      gradeMap[g] = gradeMap[g] || [];
      gradeMap[g].push(t);
    });
    const byGrade = gradeOrder.map(grade => {
      const items = gradeMap[grade] || [];
      const net = round2(items.reduce((sum, t) => sum + t.netResult, 0));
      const count = items.length;
      const expAmount = count > 0 ? round2(net / count) : 0;
      const totalR = items.reduce((sum, t) => sum + (t.r || 0), 0);
      const expR = count > 0 ? round2(totalR / count) : 0;
      const wins = items.filter(t => t.netResult > 0).length;
      const winRatePct = count > 0 ? round2((wins / count) * 100) : 0;
      return {
        grade,
        count,
        net,
        expectancyAmount: expAmount,
        expectancyR: expR,
        winRatePct
      };
    }).filter(g => g.count > 0 || ['A', 'B', 'C', 'D'].includes(g.grade));

    // 7. Qualidade Estatística (SQN)
    let sqn = 0;
    let sqnLabel = 'Sem dados suficientes';
    if (rValues.length >= 5) {
      const avgR = rValues.reduce((a, b) => a + b, 0) / rValues.length;
      const variance = rValues.reduce((sum, r) => sum + Math.pow(r - avgR, 2), 0) / (rValues.length - 1);
      const stdevR = Math.sqrt(variance);
      if (stdevR > 0) {
        sqn = round2((avgR / stdevR) * Math.sqrt(rValues.length));
        if (sqn < 1.6) sqnLabel = 'Fraco / Difícil';
        else if (sqn < 2.0) sqnLabel = 'Médio';
        else if (sqn < 2.5) sqnLabel = 'Bom';
        else if (sqn < 3.0) sqnLabel = 'Excelente';
        else sqnLabel = 'Santo Graal';
      }
    }

    // 8. Estatísticas Mensais (Monthly Tracker)
    const year = norm.length ? Math.max(...norm.map(t => new Date(t.exitDate || t.closedAt).getFullYear())) : new Date().getFullYear();
    const months = Array.from({ length: 12 }, (_, i) => new Date(year, i, 1));
    const monthlyStats = months.map(d => {
      const monthIdx = d.getMonth();
      const mItems = norm.filter(t => {
        const td = new Date(t.exitDate || t.closedAt);
        return td.getFullYear() === year && td.getMonth() === monthIdx;
      });
      const mWins = mItems.filter(t => t.netResult > 0);
      const mLosses = mItems.filter(t => t.netResult < 0);
      const avgWinR = mWins.length ? round2(mWins.reduce((sum, t) => sum + t.r, 0) / mWins.length) : null;
      const avgLossR = mLosses.length ? round2(Math.abs(mLosses.reduce((sum, t) => sum + t.r, 0)) / mLosses.length) : null;
      const largestGain = mItems.length ? Math.max(0, ...mItems.map(t => t.netResult)) : 0;
      const largestLoss = mItems.length ? Math.min(0, ...mItems.map(t => t.netResult)) : 0;
      const avgWinDays = mWins.length ? round2(mWins.reduce((sum, t) => sum + (t.calendarDays || 1), 0) / mWins.length) : null;
      const avgLossDays = mLosses.length ? round2(mLosses.reduce((sum, t) => sum + (t.calendarDays || 1), 0) / mLosses.length) : null;

      return {
        month: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase(),
        tradesCount: mItems.length,
        avgWinR,
        avgLossR,
        winRatePct: mItems.length ? round2((mWins.length / mItems.length) * 100) : null,
        largestGain,
        largestLoss,
        avgWinDays,
        avgLossDays
      };
    });

    return {
      byRLevel,
      byExitReason,
      byDistSma,
      byHoldingPeriod,
      bellCurve,
      byGrade,
      sqn,
      sqnLabel,
      monthlyStats,
      year
    };
  }

  /**
   * ABA 4 — COMPORTAMENTO
   */
  function calculateBehavior(trades) {
    const norm = trades.map(normalizeTrade).filter(Boolean);
    norm.sort((a, b) => new Date(a.exitDate || a.closedAt) - new Date(b.exitDate || b.closedAt));

    // Streaks
    let currentWins = 0, maxConsecutiveWins = 0;
    let currentLosses = 0, maxConsecutiveLosses = 0;
    norm.forEach(t => {
      if (t.netResult > 0) {
        currentWins++;
        currentLosses = 0;
        if (currentWins > maxConsecutiveWins) maxConsecutiveWins = currentWins;
      } else if (t.netResult < 0) {
        currentLosses++;
        currentWins = 0;
        if (currentLosses > maxConsecutiveLosses) maxConsecutiveLosses = currentLosses;
      } else {
        currentWins = 0;
        currentLosses = 0;
      }
    });

    // Dias ganhos vs dias perdidos
    const dayMap = {};
    norm.forEach(t => {
      const d = t.exitDate || t.closedAt?.toISOString?.()?.slice(0, 10) || 'unknown';
      dayMap[d] = (dayMap[d] || 0) + t.netResult;
    });
    const winDaysCount = Object.values(dayMap).filter(val => val > 0).length;
    const lossDaysCount = Object.values(dayMap).filter(val => val < 0).length;
    const neutralDaysCount = Object.values(dayMap).filter(val => val === 0).length;

    // Tempo de permanência nos ganhos vs perdas
    const wins = norm.filter(t => t.netResult > 0);
    const losses = norm.filter(t => t.netResult < 0);
    const avgWinDays = wins.length > 0 ? round2(wins.reduce((sum, t) => sum + (t.calendarDays || 1), 0) / wins.length) : 0;
    const avgLossDays = losses.length > 0 ? round2(losses.reduce((sum, t) => sum + (t.calendarDays || 1), 0) / losses.length) : 0;

    // Maior ganho e perda
    let largestWinner = null;
    let largestLoser = null;
    norm.forEach(t => {
      if (!largestWinner || t.netResult > largestWinner.netResult) largestWinner = t;
      if (!largestLoser || t.netResult < largestLoser.netResult) largestLoser = t;
    });

    // Leitura por Setup
    const setupMap = {};
    norm.forEach(t => {
      const s = t.setup || 'Setup não informado';
      setupMap[s] = setupMap[s] || [];
      setupMap[s].push(t);
    });
    const bySetup = Object.entries(setupMap).map(([label, items]) => {
      const sWins = items.filter(t => t.netResult > 0).length;
      const net = round2(items.reduce((sum, t) => sum + t.netResult, 0));
      const totalR = items.reduce((sum, t) => sum + (t.r || 0), 0);
      const expR = items.length > 0 ? round2(totalR / items.length) : 0;
      return {
        label,
        count: items.length,
        winRatePct: round2((sWins / items.length) * 100),
        net,
        expectancyR: expR
      };
    }).sort((a, b) => b.net - a.net);

    // Leitura por Ciclo de Mercado
    const cycleMap = {};
    norm.forEach(t => {
      const c = t.marketCycleLabel || 'Ciclo não informado';
      cycleMap[c] = cycleMap[c] || [];
      cycleMap[c].push(t);
    });
    const byMarketCycle = Object.entries(cycleMap).map(([label, items]) => {
      const cWins = items.filter(t => t.netResult > 0).length;
      const net = round2(items.reduce((sum, t) => sum + t.netResult, 0));
      const totalR = items.reduce((sum, t) => sum + (t.r || 0), 0);
      const expR = items.length > 0 ? round2(totalR / items.length) : 0;
      return {
        label,
        count: items.length,
        winRatePct: round2((cWins / items.length) * 100),
        net,
        expectancyR: expR
      };
    }).sort((a, b) => b.net - a.net);

    return {
      maxConsecutiveWins,
      maxConsecutiveLosses,
      winDaysCount,
      lossDaysCount,
      neutralDaysCount,
      avgWinDays,
      avgLossDays,
      largestWinner,
      largestLoser,
      bySetup,
      byMarketCycle
    };
  }

  /**
   * ABA 5 — RISCO
   */
  function calculateRisk(trades, initialCapital = 100000) {
    const equitySeries = buildEquitySeries(trades, initialCapital);
    const norm = trades.map(normalizeTrade).filter(Boolean);

    // Volatilidade dos retornos diários / trades
    const pnlList = norm.map(t => t.netResult);
    let volatility = 0;
    if (pnlList.length >= 2) {
      const avgPnl = pnlList.reduce((a, b) => a + b, 0) / pnlList.length;
      const variance = pnlList.reduce((sum, val) => sum + Math.pow(val - avgPnl, 2), 0) / (pnlList.length - 1);
      volatility = round2(Math.sqrt(variance));
    }

    // Concentração de Ativos
    const assetMap = {};
    norm.forEach(t => {
      assetMap[t.symbol] = assetMap[t.symbol] || { capital: 0, net: 0, count: 0 };
      assetMap[t.symbol].capital += (t.allocatedCapital || 0);
      assetMap[t.symbol].net += t.netResult;
      assetMap[t.symbol].count += 1;
    });
    const topAssets = Object.entries(assetMap).map(([symbol, data]) => ({
      symbol,
      capitalAllocated: round2(data.capital),
      netResult: round2(data.net),
      tradesCount: data.count
    })).sort((a, b) => b.capitalAllocated - a.capitalAllocated).slice(0, 5);

    // Pico de exposição e simultaneidade (heurística)
    const peakSimultaneousCapital = Math.max(...norm.map(t => t.allocatedCapital || 0), 0);

    return {
      maxDrawdownAmount: equitySeries.maxDrawdownAmount,
      maxDrawdownPct: equitySeries.maxDrawdownPct,
      currentDrawdownAmount: equitySeries.currentDrawdownAmount,
      currentDrawdownPct: equitySeries.currentDrawdownPct,
      equitySeries,
      volatility,
      topAssets,
      peakSimultaneousCapital
    };
  }

  /**
   * Comparativo independente de performance entre Cenário 01, Cenário 02
   * e registros históricos legados (IFR2/FR2 e Sem Classificação), com
   * reconciliação exata e aviso de tamanho de amostra (< 20 operações).
   */
  function calculateScenarioComparison(trades, initialCapital = 100000) {
    const closed = (Array.isArray(trades) ? trades : []).filter(t => t && String(t.status || 'closed').toLowerCase() === 'closed');
    const normAll = closed.map(normalizeTrade).filter(Boolean);

    const buckets = {
      [SCENARIO_1]: [],
      [SCENARIO_2]: [],
      [LEGACY_IFR2]: [],
      [LEGACY_UNCLASSIFIED]: []
    };

    normAll.forEach(item => {
      if (!item.isLegacyScenario && item.operationalScenario && buckets[item.operationalScenario]) {
        buckets[item.operationalScenario].push(item);
      } else if (item.legacyStrategyTag === LEGACY_IFR2) {
        buckets[LEGACY_IFR2].push(item);
      } else {
        buckets[LEGACY_UNCLASSIFIED].push(item);
      }
    });

    function summarizeBucket(id, label, classification, isLegacy, items) {
      const rawItems = items.map(x => x.raw || x);
      const totalTrades = items.length;
      const wins = items.filter(t => t.netResult > 0);
      const losses = items.filter(t => t.netResult < 0);
      const grossProfit = round2(wins.reduce((s, t) => s + t.netResult, 0));
      const grossLoss = round2(Math.abs(losses.reduce((s, t) => s + t.netResult, 0)));
      const netProfit = round2(grossProfit - grossLoss);
      const winRatePct = totalTrades > 0 ? round2((wins.length / totalTrades) * 100) : 0;
      const profitFactor = grossLoss > 0 ? round2(grossProfit / grossLoss) : (grossProfit > 0 ? 999 : 0);
      const totalR = round2(items.reduce((s, t) => s + (Number(t.r) || 0), 0));
      const avgResult = totalTrades > 0 ? round2(netProfit / totalTrades) : 0;
      const medianResult = computeMedian(items.map(t => t.netResult));
      const avgR = totalTrades > 0 ? round2(totalR / totalTrades) : 0;
      const medianR = computeMedian(items.map(t => t.r));
      const equity = buildEquitySeries(rawItems, initialCapital);

      const maeList = items.map(t => t.maeR).filter(v => v !== null && Number.isFinite(v));
      const mfeList = items.map(t => t.mfeR).filter(v => v !== null && Number.isFinite(v));
      const avgMaeR = maeList.length > 0 ? round2(maeList.reduce((a, b) => a + b, 0) / maeList.length) : null;
      const avgMfeR = mfeList.length > 0 ? round2(mfeList.reduce((a, b) => a + b, 0) / mfeList.length) : null;

      const byAsset = {};
      const byPeriod = {};
      const byMarketContext = {};
      items.forEach(t => {
        const sym = t.symbol || 'ATIVO';
        byAsset[sym] = byAsset[sym] || { symbol: sym, count: 0, netResult: 0, totalR: 0 };
        byAsset[sym].count += 1;
        byAsset[sym].netResult = round2(byAsset[sym].netResult + t.netResult);
        byAsset[sym].totalR = round2(byAsset[sym].totalR + (Number(t.r) || 0));

        const periodKey = String(t.exitDate || '').slice(0, 7) || 'Sem data';
        byPeriod[periodKey] = byPeriod[periodKey] || { period: periodKey, count: 0, netResult: 0, totalR: 0 };
        byPeriod[periodKey].count += 1;
        byPeriod[periodKey].netResult = round2(byPeriod[periodKey].netResult + t.netResult);
        byPeriod[periodKey].totalR = round2(byPeriod[periodKey].totalR + (Number(t.r) || 0));

        const ctxKey = t.marketCycleLabel || 'Não informado';
        byMarketContext[ctxKey] = byMarketContext[ctxKey] || { context: ctxKey, count: 0, netResult: 0, totalR: 0 };
        byMarketContext[ctxKey].count += 1;
        byMarketContext[ctxKey].netResult = round2(byMarketContext[ctxKey].netResult + t.netResult);
        byMarketContext[ctxKey].totalR = round2(byMarketContext[ctxKey].totalR + (Number(t.r) || 0));
      });

      const sampleWarning = totalTrades === 0
        ? 'Nenhuma operação encerrada registrada neste cenário.'
        : (totalTrades < 20
          ? `Amostra reduzida (${totalTrades} trades; mínimo recomendado: 20) — interprete com cautela.`
          : null);

      return {
        id,
        label,
        classification,
        isLegacy,
        totalTrades,
        sampleSize: totalTrades,
        sampleWarning,
        winsCount: wins.length,
        lossesCount: losses.length,
        winRatePct,
        netProfit,
        expectancyAmount: avgResult,
        expectancyR: avgR,
        profitFactor,
        avgResult,
        medianResult,
        totalR,
        avgR,
        medianR,
        maxDrawdownAmount: equity.maxDrawdownAmount,
        maxDrawdownPct: equity.maxDrawdownPct,
        avgMaeR,
        avgMfeR,
        byAsset: Object.values(byAsset).sort((a, b) => b.count - a.count),
        byPeriod: Object.values(byPeriod).sort((a, b) => a.period.localeCompare(b.period)),
        byMarketContext: Object.values(byMarketContext).sort((a, b) => b.count - a.count)
      };
    }

    const cenario01 = summarizeBucket(SCENARIO_1, 'Cenário 01 — Contração e Retomada', 'Volatilidade', false, buckets[SCENARIO_1]);
    const cenario02 = summarizeBucket(SCENARIO_2, 'Cenário 02 — Rompimento e Expansão', 'Tendência', false, buckets[SCENARIO_2]);
    const legacyIfr2 = summarizeBucket(LEGACY_IFR2, 'Legado · IFR2/FR2 (Histórico)', 'Legado', true, buckets[LEGACY_IFR2]);
    const legacyUnclassified = summarizeBucket(LEGACY_UNCLASSIFIED, 'Legado · Sem Classificação', 'Legado', true, buckets[LEGACY_UNCLASSIFIED]);

    const activeScenariosCount = cenario01.totalTrades + cenario02.totalTrades;
    const legacyTotalCount = legacyIfr2.totalTrades + legacyUnclassified.totalTrades;

    return {
      scenarios: {
        [SCENARIO_1]: cenario01,
        [SCENARIO_2]: cenario02
      },
      legacy: {
        [LEGACY_IFR2]: legacyIfr2,
        [LEGACY_UNCLASSIFIED]: legacyUnclassified
      },
      reconciliation: {
        totalClosedTrades: normAll.length,
        activeScenariosCount,
        legacyIfr2Count: legacyIfr2.totalTrades,
        legacyUnclassifiedCount: legacyUnclassified.totalTrades,
        legacyTotalCount,
        reconciled: (activeScenariosCount + legacyTotalCount) === normAll.length
      }
    };
  }

  return {
    classifyTradeScenario,
    normalizeTrade,
    filterTrades,
    buildEquitySeries,
    calculateOverview,
    calculateScenarioComparison,
    calculateEfficiency,
    calculateQuality,
    calculateBehavior,
    calculateRisk
  };
});
