/**
 * HEALTHY TREND TRADER — INTEGRAÇÃO PRICE ACTION × TRADING RUBRIC & ESTATÍSTICAS
 *
 * Implementa as 3 fases de evolução controlada:
 *  - Fase 1 (Ativa por padrão): Registro independente da fotografia de Price Action
 *    na data da avaliação/entrada, sem alterar nota, grade ou Risk Budget da Rubric.
 *  - Fase 2 (Controlada — DESATIVADA por padrão até validação de amostra e aprovação):
 *    Simulação e regras configuráveis de influência na nota/grade, evitando dupla
 *    contagem com critérios já presentes na Rubric e preservando todos os bloqueios.
 *  - Fase 3 (Estatísticas): Métricas por classificação, dimensão (tendência/estrutura,
 *    organização, regularidade, pullback) e comparação de contexto favorável vs. desfavorável,
 *    usando exclusivamente a fotografia histórica registrada na data da operação.
 */
(function (root, factory) {
  const paEngine = typeof module === 'object' && module.exports
    ? require('./price-action-engine-model')
    : root?.PriceActionEngineModel;
  const api = factory(paEngine);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PriceActionRubricModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (PriceActionEngineModel) {
  'use strict';

  const VALID_GRADES = Object.freeze(['A', 'B', 'C', 'D']);

  /**
   * Configuração explícita da Fase 2 — Integração Controlada.
   * Por regra metodológica, inicia DESATIVADA (enabled: false) até validação de amostra suficiente.
   */
  const DEFAULT_CONTROLLED_CONFIG = Object.freeze({
    enabled: false,
    phase: 'PHASE_1_OBSERVATION',
    minSampleTradesForActivation: 30,
    // Apenas dimensões que não duplicam Tendência/Ciclo/RS já pontuados na Trading Rubric
    eligibleDimensions: Object.freeze({
      organization: 0.35,
      regularity: 0.35,
      pullbackQuality: 0.30
    }),
    excludedToAvoidDoubleCounting: Object.freeze([
      'structure (já coberta parcialmente por Tendência/SMA 200 e Estrutura na Rubric)',
      'phase (já relacionada ao timing/contexto de expansão/contração na Rubric)'
    ]),
    neutralAnchorScore: 65,
    maxBonusPoints: 8,
    maxPenaltyPoints: 10,
    gradeThresholds: Object.freeze({
      A: 85,
      B: 70,
      C: 50
    })
  });

  function round2(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.round(n * 100) / 100;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  /**
   * FASE 1 — Constrói fotografia imutável de Price Action para persistir na avaliação/entrada.
   * Nunca recalcula com dados futuros após gravada.
   */
  function buildImmutableSnapshot(diagnosis, options = {}) {
    if (!diagnosis || typeof diagnosis !== 'object') return null;

    const status = diagnosis.status === 'OK' && Number.isFinite(Number(diagnosis.score))
      ? 'OK'
      : 'INSUFFICIENT_DATA';

    const dimScores = diagnosis.auditSnapshot?.dimensionScores || (diagnosis.dimensions ? {
      structure: diagnosis.dimensions.structure?.score ?? null,
      organization: diagnosis.dimensions.organization?.score ?? null,
      regularity: diagnosis.dimensions.regularity?.score ?? null,
      pullbackQuality: diagnosis.dimensions.pullbackQuality?.score ?? null,
      phase: diagnosis.dimensions.phase?.score ?? null
    } : null);

    return {
      version: PriceActionEngineModel?.ENGINE_VERSION || '1.1.0',
      phaseMode: 'PHASE_1_OBSERVATION',
      immutable: true,
      symbol: diagnosis.symbol || options.symbol || null,
      date: diagnosis.date || options.operationDate || null,
      timeframe: '1D',
      status,
      score: status === 'OK' ? Math.round(Number(diagnosis.score)) : null,
      classification: diagnosis.classification || 'Dados Insuficientes',
      classificationKey: diagnosis.classificationMeta?.key || (status === 'OK' ? 'REGULAR' : 'DADOS_INSUFICIENTES'),
      tone: diagnosis.classificationMeta?.tone || 'insufficient',
      phase: diagnosis.phase || 'INDETERMINADA',
      phaseLabel: diagnosis.phaseLabel || 'Indeterminada',
      confidenceLevel: diagnosis.confidence?.level || 'NONE',
      confidenceScore: Number.isFinite(Number(diagnosis.confidence?.score)) ? Number(diagnosis.confidence.score) : 0,
      dimensionScores: dimScores,
      evidences: {
        positive: Array.isArray(diagnosis.evidences?.positive) ? diagnosis.evidences.positive.slice(0, 6) : [],
        negative: Array.isArray(diagnosis.evidences?.negative) ? diagnosis.evidences.negative.slice(0, 6) : []
      },
      naturalSummary: String(diagnosis.naturalSummary || ''),
      mainAttentionPoint: String(diagnosis.mainAttentionPoint || ''),
      fingerprint: diagnosis.auditSnapshot?.fingerprint || null,
      capturedAt: options.capturedAt || new Date().toISOString()
    };
  }

  function resolveGradeFromScore(score, thresholds = DEFAULT_CONTROLLED_CONFIG.gradeThresholds) {
    const s = Number(score);
    if (!Number.isFinite(s) || s < Number(thresholds.C ?? 50)) return 'D';
    if (s >= Number(thresholds.A ?? 85)) return 'A';
    if (s >= Number(thresholds.B ?? 70)) return 'B';
    return 'C';
  }

  /**
   * FASE 2 — Simulação / Integração Controlada na Trading Rubric.
   *
   * Regras invioláveis:
   *  1. Desativada por padrão (config.enabled !== true => zero efeito operacional).
   *  2. Nunca autoriza operação se houver bloqueio obrigatório (Grade D / liquidez / ciclo / hard gate).
   *  3. Usa apenas dimensões não redundantes (organização, regularidade e qualidade de pullback)
   *     para evitar dupla contagem com critérios de tendência já presentes na Rubric.
   *  4. Produz exclusivamente Grades válidos do método: A, B, C ou D (nunca A+).
   */
  function simulateControlledIntegration(rubricEval, priceActionInput, customConfig = {}) {
    const cfg = {
      ...DEFAULT_CONTROLLED_CONFIG,
      ...(customConfig || {}),
      eligibleDimensions: {
        ...DEFAULT_CONTROLLED_CONFIG.eligibleDimensions,
        ...(customConfig?.eligibleDimensions || {})
      },
      gradeThresholds: {
        ...DEFAULT_CONTROLLED_CONFIG.gradeThresholds,
        ...(customConfig?.gradeThresholds || {})
      }
    };

    const baseScore = Number.isFinite(Number(rubricEval?.score)) ? Number(rubricEval.score) : 0;
    const rawGrade = String(rubricEval?.grade || rubricEval?.finalGrade || 'D').trim().toUpperCase();
    const baseGrade = VALID_GRADES.includes(rawGrade) ? rawGrade : 'D';
    const baseRiskBudget = Number.isFinite(Number(rubricEval?.riskBudgetPct)) ? Number(rubricEval.riskBudgetPct) : null;

    const hasHardGateFailure = Boolean(
      baseGrade === 'D' ||
      rubricEval?.blocked === true ||
      rubricEval?.liquidityBlocked === true ||
      rubricEval?.marketCycleBlocked === true ||
      rubricEval?.hardGateFailed === true
    );

    const before = {
      score: baseScore,
      grade: baseGrade,
      riskBudgetPct: baseRiskBudget
    };

    // 1. Fase 1 (padrão): desativada operacionalmente
    if (cfg.enabled !== true) {
      return {
        applied: false,
        mode: 'PHASE_1_OBSERVATION',
        reason: 'Integração controlada na nota operacional está desativada (Fase 1: registro e exibição independentes).',
        blockedByHardGate: hasHardGateFailure,
        doubleCountingGuard: cfg.excludedToAvoidDoubleCounting,
        deltaScore: 0,
        gradeChanged: false,
        before,
        after: { ...before }
      };
    }

    // 2. Hard Gate inviolável: Price Action positivo NUNCA desbloqueia operação reprovada
    if (hasHardGateFailure) {
      return {
        applied: false,
        mode: 'PHASE_2_CONTROLLED',
        reason: 'Bloqueio obrigatório ativo (Grade D / liquidez / ciclo). Price Action positivo nunca compensa falha de requisito obrigatório.',
        blockedByHardGate: true,
        doubleCountingGuard: cfg.excludedToAvoidDoubleCounting,
        deltaScore: 0,
        gradeChanged: false,
        before,
        after: {
          score: baseScore,
          grade: 'D',
          riskBudgetPct: 0
        }
      };
    }

    const pa = priceActionInput?.dimensionScores
      ? priceActionInput
      : buildImmutableSnapshot(priceActionInput);

    if (!pa || pa.status !== 'OK' || !pa.dimensionScores) {
      return {
        applied: false,
        mode: 'PHASE_2_CONTROLLED',
        reason: 'Dados insuficientes de Price Action: mantida a nota original da Trading Rubric sem penalidade artificial.',
        blockedByHardGate: false,
        doubleCountingGuard: cfg.excludedToAvoidDoubleCounting,
        deltaScore: 0,
        gradeChanged: false,
        before,
        after: { ...before }
      };
    }

    // 3. Pontuação deduplicada (apenas dimensões não sobrepostas com a Rubric)
    const dims = pa.dimensionScores;
    const weights = cfg.eligibleDimensions;
    let weightSum = 0;
    let weightedSum = 0;
    for (const [k, w] of Object.entries(weights)) {
      const val = Number(dims[k]);
      const wt = Number(w);
      if (Number.isFinite(val) && Number.isFinite(wt) && wt > 0) {
        weightedSum += val * wt;
        weightSum += wt;
      }
    }
    const deduplicatedScore = weightSum > 0 ? weightedSum / weightSum : pa.score;
    const anchor = Number(cfg.neutralAnchorScore ?? 65);
    const diff = deduplicatedScore - anchor;

    let rawDelta = 0;
    if (diff >= 0) {
      rawDelta = (diff / Math.max(1, 100 - anchor)) * Number(cfg.maxBonusPoints ?? 8);
    } else {
      rawDelta = (diff / Math.max(1, anchor)) * Number(cfg.maxPenaltyPoints ?? 10);
    }

    const deltaScore = Math.round(clamp(rawDelta, -Number(cfg.maxPenaltyPoints ?? 10), Number(cfg.maxBonusPoints ?? 8)));
    const adjustedScore = clamp(Math.round(baseScore + deltaScore), 0, 100);
    const adjustedGrade = resolveGradeFromScore(adjustedScore, cfg.gradeThresholds);

    return {
      applied: true,
      mode: 'PHASE_2_CONTROLLED',
      reason: deltaScore > 0
        ? `Bônus controlado de +${deltaScore} pts pelas dimensões exclusivas de Price Action (escore deduplicado ${Math.round(deduplicatedScore)}/100).`
        : deltaScore < 0
          ? `Ajuste conservador de ${deltaScore} pts por fragilidade nas dimensões exclusivas de Price Action (escore deduplicado ${Math.round(deduplicatedScore)}/100).`
          : 'Price Action em zona neutra: sem alteração na pontuação da Rubric.',
      blockedByHardGate: false,
      doubleCountingGuard: cfg.excludedToAvoidDoubleCounting,
      deduplicatedPriceActionScore: round2(deduplicatedScore),
      deltaScore,
      gradeChanged: adjustedGrade !== baseGrade,
      before,
      after: {
        score: adjustedScore,
        grade: adjustedGrade,
        riskBudgetPct: adjustedGrade === 'D' ? 0 : baseRiskBudget
      }
    };
  }

  // =========================================================================
  // FASE 3 — ESTATÍSTICAS POR CLASSIFICAÇÃO, DIMENSÃO E CONTEXTO
  // =========================================================================

  function extractTradeDate(trade) {
    const raw = trade?.entryDate || trade?.metadata?.entryDate || trade?.entry_date || trade?.openedAt || trade?.createdAt || trade?.created_at || null;
    if (!raw) return null;
    const str = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const d = new Date(str);
    return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : null;
  }

  function extractTradeRMultiple(trade) {
    const candidates = [
      trade?.rMultiple,
      trade?.r_multiple,
      trade?.realizedR,
      trade?.metadata?.rMultiple,
      trade?.metadata?.realizedR
    ];
    for (const c of candidates) {
      if (c !== null && c !== undefined && Number.isFinite(Number(c))) {
        return Number(c);
      }
    }
    // Fallback determinístico quando há resultado financeiro e risco inicial
    const pnl = Number(trade?.realizedPnl ?? trade?.pnl ?? trade?.netResult);
    const initialRisk = Number(trade?.initialRiskAmount ?? trade?.riskAmount ?? trade?.metadata?.initialRiskAmount);
    if (Number.isFinite(pnl) && Number.isFinite(initialRisk) && initialRisk > 0) {
      return pnl / initialRisk;
    }
    return null;
  }

  function extractHistoricalSnapshot(trade) {
    const snap = trade?.priceActionSnapshot
      || trade?.metadata?.priceActionSnapshot
      || trade?.rubricBreakdown?.priceActionSnapshot
      || null;
    return snap && typeof snap === 'object' ? snap : null;
  }

  function resolveContextBucket(trade) {
    if (typeof trade?.contextFavorable === 'boolean') {
      return trade.contextFavorable ? 'FAVORAVEL' : 'DESFAVORAVEL';
    }
    const rawCycle = String(
      trade?.metadata?.marketCycleUsed
      || trade?.metadata?.marketCycleSuggested
      || trade?.marketCycle
      || trade?.market_cycle
      || ''
    ).trim().toLowerCase();
    if (!rawCycle) return 'NAO_INFORMADO';
    if (['healthy', 'alta', 'up', 'saudavel', 'saudável', 'expansion', 'expansao', 'expansão', 'favoravel', 'favorável'].some((k) => rawCycle.includes(k))) {
      return 'FAVORAVEL';
    }
    return 'DESFAVORAVEL';
  }

  function aggregateGroupStats(label, rows) {
    const sorted = rows.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    const count = sorted.length;
    if (count === 0) {
      return {
        label,
        tradeCount: 0,
        wins: 0,
        losses: 0,
        breakeven: 0,
        winRatePct: null,
        expectancyR: null,
        avgRMultiple: null,
        maxDrawdownR: null,
        totalR: 0,
        samplePeriod: { from: null, to: null }
      };
    }

    let wins = 0;
    let losses = 0;
    let breakeven = 0;
    let totalR = 0;
    let sumWinR = 0;
    let sumLossR = 0;

    // Drawdown máximo em R na curva acumulada cronológica
    let equityR = 0;
    let peakR = 0;
    let maxDrawdownR = 0;

    const dates = [];
    for (const r of sorted) {
      if (r.date) dates.push(r.date);
      const val = r.rMultiple;
      totalR += val;
      if (val > 0.0001) {
        wins += 1;
        sumWinR += val;
      } else if (val < -0.0001) {
        losses += 1;
        sumLossR += Math.abs(val);
      } else {
        breakeven += 1;
      }
      equityR += val;
      if (equityR > peakR) peakR = equityR;
      const dd = peakR - equityR;
      if (dd > maxDrawdownR) maxDrawdownR = dd;
    }

    const winRate = wins / count;
    const lossRate = losses / count;
    const avgWinR = wins > 0 ? sumWinR / wins : 0;
    const avgLossR = losses > 0 ? sumLossR / losses : 0;
    const expectancyR = (winRate * avgWinR) - (lossRate * avgLossR);

    return {
      label,
      tradeCount: count,
      wins,
      losses,
      breakeven,
      winRatePct: round2(winRate * 100),
      expectancyR: round2(expectancyR),
      avgRMultiple: round2(totalR / count),
      maxDrawdownR: round2(maxDrawdownR),
      totalR: round2(totalR),
      samplePeriod: {
        from: dates.length ? dates[0] : null,
        to: dates.length ? dates[dates.length - 1] : null
      }
    };
  }

  function bucketDimensionScore(score) {
    const s = Number(score);
    if (!Number.isFinite(s)) return 'Dados Insuficientes';
    if (s >= 75) return 'Alta (≥75)';
    if (s >= 60) return 'Moderada (60–74)';
    return 'Baixa (<60)';
  }

  /**
   * FASE 3 — Calcula estatísticas consolidadas usando exclusivamente a fotografia
   * histórica de Price Action registrada na data da operação (zero look-ahead).
   */
  function computePriceActionTradeStats(trades = [], options = {}) {
    const minSampleRequired = Number(options.minSampleTradesForActivation || DEFAULT_CONTROLLED_CONFIG.minSampleTradesForActivation);
    const list = Array.isArray(trades) ? trades : [];

    // Considera trades fechados ou que já possuem R-Multiple apurado
    const evaluatedRows = [];
    for (const trade of list) {
      if (!trade || typeof trade !== 'object') continue;
      const status = String(trade.status || '').toLowerCase();
      if (status && ['open', 'aberta', 'pending', 'pendente', 'cancelled', 'cancelada'].includes(status)) {
        continue;
      }
      const rMultiple = extractTradeRMultiple(trade);
      if (!Number.isFinite(rMultiple)) continue;
      const snapshot = extractHistoricalSnapshot(trade);
      evaluatedRows.push({
        date: extractTradeDate(trade),
        rMultiple,
        snapshot,
        contextBucket: resolveContextBucket(trade)
      });
    }

    // 1. Por classificação de Price Action
    const classOrder = ['Excelente', 'Forte', 'Regular', 'Fraco', 'Deteriorando', 'Dados Insuficientes', 'Sem Fotografia Histórica'];
    const classMap = new Map(classOrder.map((k) => [k, []]));
    for (const row of evaluatedRows) {
      const key = !row.snapshot
        ? 'Sem Fotografia Histórica'
        : (classMap.has(row.snapshot.classification) ? row.snapshot.classification : 'Dados Insuficientes');
      classMap.get(key).push(row);
    }
    const byClassification = classOrder.map((label) => aggregateGroupStats(label, classMap.get(label)));

    // 2. Por dimensão (Tendência/Estrutura, Organização, Regularidade, Pullback)
    const dimKeys = [
      { key: 'structure', label: 'Qualidade de Tendência / Estrutura' },
      { key: 'organization', label: 'Organização dos Movimentos' },
      { key: 'regularity', label: 'Regularidade dos Candles' },
      { key: 'pullbackQuality', label: 'Qualidade dos Pullbacks / Contrações' }
    ];
    const bucketOrder = ['Alta (≥75)', 'Moderada (60–74)', 'Baixa (<60)'];
    const byDimensionQuality = {};
    for (const dim of dimKeys) {
      const buckets = new Map(bucketOrder.map((b) => [b, []]));
      for (const row of evaluatedRows) {
        const score = row.snapshot?.dimensionScores?.[dim.key];
        if (score === null || score === undefined || !Number.isFinite(Number(score))) continue;
        const b = bucketDimensionScore(score);
        if (buckets.has(b)) buckets.get(b).push(row);
      }
      byDimensionQuality[dim.key] = {
        label: dim.label,
        groups: bucketOrder.map((b) => aggregateGroupStats(b, buckets.get(b)))
      };
    }

    // 3. Comparação entre contexto favorável e desfavorável
    const contextGroups = [
      { key: 'FAVORAVEL', label: 'Contexto Favorável' },
      { key: 'DESFAVORAVEL', label: 'Contexto Desfavorável' },
      { key: 'NAO_INFORMADO', label: 'Contexto Não Informado' }
    ];
    const byContextComparison = contextGroups.map((cg) => {
      const rowsInCtx = evaluatedRows.filter((r) => r.contextBucket === cg.key);
      const paStrong = rowsInCtx.filter((r) => r.snapshot && ['Excelente', 'Forte'].includes(r.snapshot.classification));
      const paOther = rowsInCtx.filter((r) => r.snapshot && ['Regular', 'Fraco', 'Deteriorando'].includes(r.snapshot.classification));
      return {
        context: cg.key,
        ...aggregateGroupStats(cg.label, rowsInCtx),
        withStrongPriceAction: aggregateGroupStats(`${cg.label} + PA Excelente/Forte`, paStrong),
        withRegularOrWeakPriceAction: aggregateGroupStats(`${cg.label} + PA Regular/Fraco/Deteriorando`, paOther)
      };
    });

    const withSnapshotCount = evaluatedRows.filter((r) => Boolean(r.snapshot && r.snapshot.status === 'OK')).length;

    return {
      totalEvaluatedTrades: evaluatedRows.length,
      tradesWithHistoricalSnapshot: withSnapshotCount,
      byClassification,
      byDimensionQuality,
      byContextComparison,
      readinessForPhase2: {
        enabled: false,
        closedTradesTotal: evaluatedRows.length,
        tradesWithHistoricalSnapshot: withSnapshotCount,
        minSampleRequired,
        isSampleSufficient: withSnapshotCount >= minSampleRequired,
        statusLabel: withSnapshotCount >= minSampleRequired
          ? 'Amostra mínima atingida — pronto para revisão e aprovação da Fase 2.'
          : `Coletando amostra histórica (${withSnapshotCount}/${minSampleRequired} trades com fotografia de Price Action).`
      },
      controlledIntegrationConfig: DEFAULT_CONTROLLED_CONFIG
    };
  }

  return {
    VALID_GRADES,
    DEFAULT_CONTROLLED_CONFIG,
    buildImmutableSnapshot,
    simulateControlledIntegration,
    computePriceActionTradeStats
  };
});
