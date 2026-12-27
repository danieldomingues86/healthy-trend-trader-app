/**
 * HEALTHY TREND TRADER — MONTHLY REVIEW MODEL (REVISÃO MENSAL)
 *
 * Centraliza toda a lógica de cálculo, amostragem, série acumulada,
 * interpretação contextual, indicadores comportamentais e vínculos com o Diário.
 *
 * Regras preservadas da implementação original (`weekly-review.js`):
 * - População financeira: trades com `status === 'closed'` cuja data de encerramento
 *   (`closed_at || closedAt || último evento 'close'`) pertence ao mês selecionado.
 * - Nunca utiliza data de abertura como substituta para data de encerramento.
 * - Resultado realizado por trade: soma de `(event.price - entry) * sign * event.qty`
 *   para eventos `close` e `peeloff` (sem dedução fictícia de custos/taxas).
 * - Taxa de acerto: `wins / tradeCount * 100`, onde `win` é estritamente `result > 0`.
 *   Operações com resultado zero (`=== 0`) não são contadas como vencedoras nem como perdedoras.
 * - Execução no Diário: média das notas numéricas válidas (`technical.executionScore`, 0–10)
 *   registradas no Diário no período. Ausência (`null`/vazio) não é convertida em zero.
 * - Rare Trades · A: contagem de operações classificadas como Grade `'A'` sobre a amostra
 *   elegível (operações encerradas com classificação de Rubric A/B/C/D).
 * - Pontos de atenção: registros do Diário com `planRespected` em `['no', 'partial']`
 *   ou `emotional.impact` em `['some', 'yes']`. Campos vazios não são negativos.
 * - Aprendizados vinculados: registros do Diário no período cujo `technical.tradeIds`
 *   referencia uma operação encerrada do período.
 */
(function (root, factory) {
  'use strict';
  const setupTriggers = (typeof module === 'object' && module.exports)
    ? (() => { try { return require('./setup-triggers-catalog'); } catch (_) { return null; } })()
    : (typeof window !== 'undefined' ? window.SetupTriggersCatalog : null);
  const tradingRubrics = (typeof module === 'object' && module.exports)
    ? (() => { try { return require('./trading-rubrics'); } catch (_) { return null; } })()
    : (typeof window !== 'undefined' ? window.TradingRubrics : null);

  const api = factory(setupTriggers, tradingRubrics);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.MonthlyReviewModel = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (setupTriggers, tradingRubrics) {
  'use strict';

  const VALID_GRADES = new Set(['A', 'B', 'C', 'D']);

  function finiteNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  /**
   * Converte uma data/timestamp para chave calendário local `YYYY-MM-DD`.
   * Strings puras `YYYY-MM-DD` são preservadas sem deslocamento de fuso horário.
   */
  function dayKey(value) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      const dateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (dateOnly) {
        const y = Number(dateOnly[1]);
        const m = Number(dateOnly[2]);
        const d = Number(dateOnly[3]);
        const check = new Date(y, m - 1, d, 12);
        return check.getFullYear() === y && check.getMonth() === m - 1 && check.getDate() === d
          ? `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`
          : null;
      }
    }
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function dateFromKey(key) {
    if (!key || typeof key !== 'string') return new Date(NaN);
    const match = key.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return new Date(key);
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  }

  function monthKeyFromDate(date) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function buildPeriodRange(anchorDate) {
    const ref = anchorDate instanceof Date && !Number.isNaN(anchorDate.getTime())
      ? anchorDate
      : new Date();
    const year = ref.getFullYear();
    const monthIndex = ref.getMonth();
    const start = new Date(year, monthIndex, 1, 12, 0, 0, 0);
    const end = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0);
    const startKey = dayKey(start);
    const endKey = dayKey(end);
    const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    return { year, monthIndex, start, end, startKey, endKey, monthKey };
  }

  function shiftMonth(anchorDate, deltaMonths) {
    const ref = anchorDate instanceof Date && !Number.isNaN(anchorDate.getTime())
      ? anchorDate
      : new Date();
    return new Date(ref.getFullYear(), ref.getMonth() + deltaMonths, 1, 12, 0, 0, 0);
  }

  /**
   * Retorna o timestamp bruto de encerramento da operação.
   * Nunca recorre à data de abertura/entrada.
   */
  function getClosedTimestamp(trade) {
    if (!trade || typeof trade !== 'object') return null;
    const events = Array.isArray(trade.events) ? trade.events : [];
    const closeEvent = [...events].reverse().find(event => event && event.type === 'close');
    return trade.closed_at || trade.closedAt || closeEvent?.at || null;
  }

  function getClosedDayKey(trade) {
    return dayKey(getClosedTimestamp(trade));
  }

  function getClosedTimeMs(trade) {
    const raw = getClosedTimestamp(trade);
    if (!raw) return Number.POSITIVE_INFINITY;
    if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
      return dateFromKey(raw.trim()).getTime();
    }
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY;
  }

  function getOpenedTimestamp(trade) {
    if (!trade || typeof trade !== 'object') return null;
    const events = Array.isArray(trade.events) ? trade.events : [];
    const entryEvent = events.find(event => event && event.type === 'entry');
    return entryEvent?.at || trade.executed_at || trade.openedAt || trade.created_at || null;
  }

  function getOpenedTimeMs(trade) {
    const raw = getOpenedTimestamp(trade);
    if (!raw) return Number.POSITIVE_INFINITY;
    if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
      return dateFromKey(raw.trim()).getTime();
    }
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY;
  }

  /**
   * Fórmula financeira original preservada integralmente:
   * soma de (event.price - entry) * sign * event.qty para eventos 'close' e 'peeloff'.
   */
  function calculateTradeResult(trade) {
    const events = Array.isArray(trade?.events) ? trade.events : [];
    const entryEvent = events.find(event => event && event.type === 'entry');
    const entry = Number(entryEvent?.price ?? trade?.execution_price ?? trade?.entry_price ?? 0);
    const sign = trade?.direction === 'short' ? -1 : 1;
    return events
      .filter(event => event && (event.type === 'close' || event.type === 'peeloff'))
      .reduce((total, event) => {
        const price = Number(event.price || 0);
        const qty = Number(event.qty || 0);
        return total + ((price - entry) * sign * qty);
      }, 0);
  }

  function normalizeGrade(trade) {
    const raw = trade?.rubric_grade ?? trade?.grade ?? null;
    if (raw === null || raw === undefined || raw === '' || raw === '—') return null;
    const normalized = String(raw).trim().toUpperCase();
    return VALID_GRADES.has(normalized) ? normalized : null;
  }

  function resolveSetupLabel(trade) {
    const raw = trade?.setup_trigger || trade?.setupTrigger || trade?.setup || '';
    if (setupTriggers && typeof setupTriggers.getTriggerLabel === 'function' && raw) {
      const label = setupTriggers.getTriggerLabel(raw);
      if (label) return label;
    }
    return String(trade?.setup || '').trim() || 'Gatilho não informado';
  }

  function resolveStrategyLabel(trade) {
    const raw = String(
      trade?.operational_scenario ||
      trade?.operationalScenario ||
      trade?.strategy_type ||
      trade?.strategyType ||
      trade?.metadata?.strategyType ||
      ''
    ).trim().toUpperCase();
    if (raw === 'CENARIO_01_CONTRACAO_RETOMADA' || raw === 'VOLATILITY_TRADING') {
      return 'Contração e Retomada';
    }
    if (raw === 'CENARIO_02_ROMPIMENTO_EXPANSAO' || raw === 'TREND_FOLLOWING') {
      return 'Rompimento e Expansão';
    }
    return null;
  }

  /**
   * Enriquece uma operação encerrada com campos confirmados do sistema,
   * sem inventar valores ausentes.
   */
  function enrichClosedTrade(trade) {
    const events = Array.isArray(trade?.events) ? trade.events : [];
    const entryEvent = events.find(event => event && event.type === 'entry');
    const entryPrice = finiteNumber(entryEvent?.price ?? trade?.execution_price ?? trade?.entry_price);
    const initialStop = finiteNumber(entryEvent?.stop ?? trade?.stop_price ?? trade?.initialStop);
    const quantity = finiteNumber(entryEvent?.qty ?? trade?.executed_quantity ?? trade?.planned_quantity ?? trade?.initialQty);
    const partialsCount = events.filter(event => event && event.type === 'peeloff').length;
    const result = calculateTradeResult(trade);
    const initialRisk = (entryPrice !== null && entryPrice > 0 && initialStop !== null && initialStop > 0 && quantity !== null && quantity > 0)
      ? Math.abs(entryPrice - initialStop) * quantity
      : null;
    const rMultiple = (initialRisk !== null && initialRisk > 0) ? result / initialRisk : null;
    const capitalAllocated = (entryPrice !== null && entryPrice > 0 && quantity !== null && quantity > 0)
      ? entryPrice * quantity
      : null;
    const returnPct = (capitalAllocated !== null && capitalAllocated > 0)
      ? (result / capitalAllocated) * 100
      : null;
    const openedMs = getOpenedTimeMs(trade);
    const closedMs = getClosedTimeMs(trade);
    const durationDays = (Number.isFinite(openedMs) && Number.isFinite(closedMs) && closedMs >= openedMs)
      ? (closedMs - openedMs) / 86400000
      : null;
    const grade = normalizeGrade(trade);
    const ticker = String(trade?.ticker || trade?.asset || '—').trim().toUpperCase() || '—';
    const closedTimestamp = getClosedTimestamp(trade);
    const closedKey = getClosedDayKey(trade);

    return {
      id: trade?.id,
      raw: trade,
      ticker,
      direction: trade?.direction === 'short' ? 'short' : 'long',
      setupLabel: resolveSetupLabel(trade),
      strategyLabel: resolveStrategyLabel(trade),
      closedTimestamp,
      closedDayKey: closedKey,
      closedTimeMs: closedMs,
      openedTimeMs: openedMs,
      entryPrice,
      initialStop,
      quantity,
      partialsCount,
      result,
      initialRisk,
      rMultiple,
      returnPct,
      durationDays,
      grade,
      isRareEligible: grade !== null,
      isRareTrade: grade === 'A',
      outcome: result > 0 ? 'win' : (result < 0 ? 'loss' : 'breakeven')
    };
  }

  /**
   * Ordenação cronológica determinística por encerramento (com critérios de desempate).
   */
  function compareTradesChronologically(a, b) {
    if (a.closedTimeMs !== b.closedTimeMs) return a.closedTimeMs - b.closedTimeMs;
    if (a.openedTimeMs !== b.openedTimeMs) return a.openedTimeMs - b.openedTimeMs;
    const tickerDiff = String(a.ticker || '').localeCompare(String(b.ticker || ''), 'pt-BR');
    if (tickerDiff !== 0) return tickerDiff;
    return String(a.id || '').localeCompare(String(b.id || ''), 'pt-BR');
  }

  /**
   * Classificação centralizada da amostragem (sem limites estatísticos arbitrários).
   */
  function classifySample(tradeCount) {
    if (!tradeCount || tradeCount <= 0) {
      return {
        status: 'empty',
        label: 'Sem amostra',
        isSufficientForPatterns: false
      };
    }
    if (tradeCount === 1) {
      return {
        status: 'limited',
        label: 'Amostra limitada',
        isSufficientForPatterns: false
      };
    }
    return {
      status: 'available',
      label: 'Dados disponíveis para análise',
      isSufficientForPatterns: true
    };
  }

  function parseExecutionScore(record) {
    const raw = record?.technical?.executionScore;
    if (raw === null || raw === undefined || String(raw).trim() === '') return null;
    const parsed = Number(String(raw).trim().replace(',', '.'));
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 10 ? parsed : null;
  }

  function computeBehavioralSummary(records) {
    const list = Array.isArray(records) ? records : [];
    const scoredValues = list.map(parseExecutionScore).filter(v => v !== null);
    const executionAverage = scoredValues.length
      ? scoredValues.reduce((sum, value) => sum + value, 0) / scoredValues.length
      : null;

    let planYes = 0;
    let planPartial = 0;
    let planNo = 0;
    let emotionalImpactCount = 0;
    let attentionCount = 0;
    let attentionEvaluatedCount = 0;
    let recordsWithBehaviorContext = 0;

    const emotionCounts = new Map();
    let recordsWithEmotions = 0;

    list.forEach(record => {
      const plan = record?.technical?.planRespected ?? null;
      const impact = record?.emotional?.impact ?? null;
      const states = Array.isArray(record?.emotional?.states)
        ? record.emotional.states.map(s => String(s || '').trim()).filter(Boolean)
        : [];
      const hasScore = parseExecutionScore(record) !== null;

      const hasPlan = plan === 'yes' || plan === 'partial' || plan === 'no';
      const hasImpact = impact === 'no' || impact === 'some' || impact === 'yes';

      if (plan === 'yes') planYes += 1;
      else if (plan === 'partial') planPartial += 1;
      else if (plan === 'no') planNo += 1;

      const hasPlanDeviation = plan === 'no' || plan === 'partial';
      const hasEmotionalInterference = impact === 'some' || impact === 'yes';
      if (hasEmotionalInterference) emotionalImpactCount += 1;
      if (hasPlan || hasImpact) attentionEvaluatedCount += 1;
      if (hasPlanDeviation || hasEmotionalInterference) attentionCount += 1;

      if (states.length > 0) {
        recordsWithEmotions += 1;
        states.forEach(emotion => {
          emotionCounts.set(emotion, (emotionCounts.get(emotion) || 0) + 1);
        });
      }

      if (hasPlan || hasImpact || states.length > 0 || hasScore) {
        recordsWithBehaviorContext += 1;
      }
    });

    const planAnsweredCount = planYes + planPartial + planNo;
    const planRespectedPct = planAnsweredCount > 0 ? (planYes / planAnsweredCount) * 100 : null;

    let maxEmotionCount = 0;
    emotionCounts.forEach(count => {
      if (count > maxEmotionCount) maxEmotionCount = count;
    });
    const topEmotions = maxEmotionCount > 0
      ? [...emotionCounts.entries()]
          .filter(([, count]) => count === maxEmotionCount)
          .map(([emotion]) => emotion)
          .sort((a, b) => a.localeCompare(b, 'pt-BR'))
      : [];

    const hasBehavioralData = recordsWithBehaviorContext > 0;

    return {
      recordsCount: list.length,
      recordsWithBehaviorContext,
      hasBehavioralData,
      execution: {
        average: executionAverage,
        scoredCount: scoredValues.length,
        totalRecords: list.length
      },
      attention: {
        count: attentionCount,
        evaluatedCount: attentionEvaluatedCount,
        planDeviationCount: planPartial + planNo,
        emotionalImpactCount
      },
      emotions: {
        top: topEmotions,
        topCount: maxEmotionCount,
        isTie: topEmotions.length > 1,
        recordsWithEmotions,
        totalMentions: [...emotionCounts.values()].reduce((sum, n) => sum + n, 0)
      },
      plan: {
        yes: planYes,
        partial: planPartial,
        no: planNo,
        answeredCount: planAnsweredCount,
        totalRecords: list.length,
        respectedPct: planRespectedPct
      }
    };
  }

  function extractLinkedLearnings(records, enrichedTrades) {
    const tradeById = new Map();
    enrichedTrades.forEach(trade => {
      tradeById.set(String(trade.id), trade);
    });

    const items = [];
    const seen = new Set();

    (Array.isArray(records) ? records : []).forEach(record => {
      const tradeIds = Array.isArray(record?.technical?.tradeIds) ? record.technical.tradeIds : [];
      tradeIds.forEach(id => {
        const trade = tradeById.get(String(id));
        if (!trade) return;

        const lesson = String(record?.shared?.lesson || '').trim();
        const session = String(record?.technical?.session || '').trim();
        const emotionalNote = String(record?.emotional?.note || '').trim();
        const body = lesson || session || emotionalNote;
        if (!body) return;

        const dedupeKey = `${record.id || record.date}::${trade.id}`;
        if (seen.has(dedupeKey)) return;
        seen.add(dedupeKey);

        const sourceType = lesson ? 'Lição do dia' : (session ? 'Observação técnica' : 'Nota emocional');
        const title = String(record?.title || '').trim() || `${trade.ticker} · ${sourceType}`;

        items.push({
          recordId: record.id || null,
          recordDate: record.date || null,
          title,
          body,
          sourceType,
          tradeId: trade.id,
          tradeTicker: trade.ticker,
          tradeResult: trade.result,
          tradeGrade: trade.grade
        });
      });
    });

    items.sort((a, b) => {
      const dateCmp = String(b.recordDate || '').localeCompare(String(a.recordDate || ''));
      if (dateCmp !== 0) return dateCmp;
      return String(a.tradeTicker || '').localeCompare(String(b.tradeTicker || ''), 'pt-BR');
    });

    return items;
  }

  function buildEvolutionSeries(chronologicalTrades) {
    let running = 0;
    let peak = 0;
    let trough = 0;
    const points = chronologicalTrades.map((trade, idx) => {
      running += trade.result;
      if (idx === 0) {
        peak = Math.max(0, running);
        trough = Math.min(0, running);
      } else {
        if (running > peak) peak = running;
        if (running < trough) trough = running;
      }
      return {
        index: idx + 1,
        tradeId: trade.id,
        ticker: trade.ticker,
        setupLabel: trade.setupLabel,
        strategyLabel: trade.strategyLabel,
        direction: trade.direction,
        closedTimestamp: trade.closedTimestamp,
        closedDayKey: trade.closedDayKey,
        individualResult: trade.result,
        cumulativeResult: running,
        grade: trade.grade,
        rMultiple: trade.rMultiple
      };
    });

    return {
      points,
      finalCumulative: points.length ? points[points.length - 1].cumulativeResult : 0,
      peak: points.length ? peak : 0,
      trough: points.length ? trough : 0,
      hasMultiplePoints: points.length >= 2,
      isSinglePoint: points.length === 1
    };
  }

  function formatMoneyPlain(value) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(Number(value) || 0);
  }

  function buildInterpretation({ tradeCount, totalRealized, wins, losses, breakevens, sample, behavior, trades, linkedCount }) {
    if (sample.status === 'empty') {
      const journalNote = behavior.recordsCount > 0
        ? ` Há ${behavior.recordsCount} registro(s) no Diário disponíveis neste período para consulta de contexto.`
        : '';
      return {
        state: 'empty',
        badge: 'Sem amostra',
        tone: 'neutral',
        title: 'Este mês ainda não possui operações encerradas.',
        description: `Assim que houver operações registradas, será possível construir a leitura financeira e operacional do período.${journalNote}`,
        facts: []
      };
    }

    if (sample.status === 'limited') {
      const onlyTrade = trades[0];
      const signed = `${onlyTrade.result > 0 ? '+' : ''}${formatMoneyPlain(onlyTrade.result)}`;
      return {
        state: 'limited',
        badge: 'Amostra limitada · 1 operação',
        tone: 'caution',
        title: 'A amostra ainda é limitada.',
        description: 'Uma operação encerrada não permite avaliar a consistência do seu processo. Continue registrando suas decisões e execuções no Diário antes de tirar conclusões.',
        facts: [
          `Operação registrada: ${onlyTrade.ticker} (${signed}).`,
          behavior.recordsCount > 0
            ? `${behavior.recordsCount} registro(s) no Diário no período.`
            : 'Nenhum registro comportamental vinculado ao mês até o momento.'
        ]
      };
    }

    const distributionParts = [`${wins} ganho(s)`, `${losses} perda(s)`];
    if (breakevens > 0) distributionParts.push(`${breakevens} em zero`);
    const distributionText = distributionParts.join(', ');

    if (!behavior.hasBehavioralData) {
      return {
        state: 'insufficient_behavior',
        badge: 'Contexto operacional pendente',
        tone: 'caution',
        title: 'O resultado financeiro está disponível, mas ainda falta contexto operacional.',
        description: `Foram encerradas ${tradeCount} operações (${distributionText}), com resultado acumulado de ${formatMoneyPlain(totalRealized)}. Os registros do Diário ajudam a compreender as decisões que produziram esse resultado.`,
        facts: [
          linkedCount > 0
            ? `${linkedCount} aprendizado(s) vinculado(s) às operações do mês.`
            : 'Ainda não há registros comportamentais preenchidos no Diário neste mês.'
        ]
      };
    }

    const facts = [];
    if (behavior.plan.answeredCount > 0) {
      facts.push(`Plano respeitado em ${behavior.plan.yes} de ${behavior.plan.answeredCount} registro(s) avaliado(s).`);
    }
    if (behavior.attention.count > 0) {
      facts.push(`O Diário marcou ${behavior.attention.count} registro(s) com ponto de atenção para revisão.`);
    }
    if (linkedCount > 0) {
      facts.push(`${linkedCount} aprendizado(s) vinculado(s) às operações do mês.`);
    }

    if (totalRealized < 0) {
      return {
        state: 'negative',
        badge: 'Revisão de execução e variabilidade',
        tone: 'negative',
        title: 'O resultado do mês foi negativo.',
        description: `Foram encerradas ${tradeCount} operações (${distributionText}). Analise a distribuição das operações e os registros do Diário para identificar se houve desvios de execução ou se o resultado está relacionado à variabilidade natural das operações.`,
        facts
      };
    }

    if (totalRealized > 0) {
      return {
        state: 'positive',
        badge: 'Revisão de processo',
        tone: 'positive',
        title: 'O mês terminou com resultado positivo.',
        description: `Foram encerradas ${tradeCount} operações (${distributionText}). Observe quais operações contribuíram para esse resultado e verifique se a execução respeitou os critérios definidos no seu plano.`,
        facts
      };
    }

    return {
      state: 'neutral',
      badge: 'Resultado em equilíbrio',
      tone: 'neutral',
      title: 'O mês terminou em equilíbrio financeiro.',
      description: `Foram encerradas ${tradeCount} operações (${distributionText}), somando R$ 0,00. Utilize os registros do Diário para revisar a qualidade da execução ao longo do período.`,
      facts
    };
  }

  function findLatestAvailableDateKey(allTrades, allJournalRecords) {
    const tradeDates = (Array.isArray(allTrades) ? allTrades : [])
      .filter(trade => trade && trade.status === 'closed')
      .map(getClosedDayKey)
      .filter(Boolean);
    const journalDates = (Array.isArray(allJournalRecords) ? allJournalRecords : [])
      .map(record => dayKey(record?.date))
      .filter(Boolean);
    const allDates = [...tradeDates, ...journalDates].sort();
    return allDates.length ? allDates[allDates.length - 1] : null;
  }

  function resolveMaxNavigableMonthKey(allTrades, allJournalRecords, now = new Date()) {
    const currentMonthKey = monthKeyFromDate(now);
    const latestKey = findLatestAvailableDateKey(allTrades, allJournalRecords);
    const latestMonthKey = latestKey ? latestKey.slice(0, 7) : null;
    if (latestMonthKey && latestMonthKey > currentMonthKey) {
      return latestMonthKey;
    }
    return currentMonthKey;
  }

  function canNavigateToMonth(targetAnchor, maxMonthKey) {
    const targetKey = monthKeyFromDate(targetAnchor);
    if (!targetKey || !maxMonthKey) return false;
    return targetKey <= maxMonthKey;
  }

  function computeSinglePeriodCore(period, allTrades, allJournalRecords) {
    const closedInPeriod = (Array.isArray(allTrades) ? allTrades : [])
      .filter(trade => {
        if (!trade || trade.status !== 'closed') return false;
        const closedKey = getClosedDayKey(trade);
        return Boolean(closedKey && closedKey >= period.startKey && closedKey <= period.endKey);
      })
      .map(enrichClosedTrade)
      .sort(compareTradesChronologically);

    const recordsInPeriod = (Array.isArray(allJournalRecords) ? allJournalRecords : [])
      .filter(record => {
        const key = dayKey(record?.date);
        return Boolean(key && key >= period.startKey && key <= period.endKey);
      });

    const tradeCount = closedInPeriod.length;
    const totalRealized = closedInPeriod.reduce((sum, item) => sum + item.result, 0);
    const wins = closedInPeriod.filter(item => item.result > 0).length;
    const losses = closedInPeriod.filter(item => item.result < 0).length;
    const breakevens = closedInPeriod.filter(item => item.result === 0).length;
    const winRate = tradeCount > 0 ? (wins / tradeCount) * 100 : null;

    const rareEligibleTrades = closedInPeriod.filter(item => item.isRareEligible);
    const rareEligibleCount = rareEligibleTrades.length;
    const rareCount = rareEligibleTrades.filter(item => item.isRareTrade).length;
    const rarePct = rareEligibleCount > 0 ? (rareCount / rareEligibleCount) * 100 : null;

    const behavior = computeBehavioralSummary(recordsInPeriod);
    const evolution = buildEvolutionSeries(closedInPeriod);
    const linkedLearnings = extractLinkedLearnings(recordsInPeriod, closedInPeriod);
    const sample = classifySample(tradeCount);

    const interpretation = buildInterpretation({
      tradeCount,
      totalRealized,
      wins,
      losses,
      breakevens,
      sample,
      behavior,
      trades: closedInPeriod,
      linkedCount: linkedLearnings.length
    });

    return {
      period,
      sample,
      trades: closedInPeriod,
      records: recordsInPeriod,
      financial: {
        totalRealized,
        tradeCount,
        wins,
        losses,
        breakevens,
        winRate,
        tone: totalRealized > 0 ? 'positive' : (totalRealized < 0 ? 'negative' : 'neutral')
      },
      rareTrades: {
        count: rareCount,
        eligibleCount: rareEligibleCount,
        totalTrades: tradeCount,
        percentage: rarePct,
        hasEligibleSample: rareEligibleCount > 0
      },
      behavior,
      evolution,
      interpretation,
      linkedLearnings,
      availability: {
        closedTrades: tradeCount,
        journalRecords: behavior.recordsCount,
        behavioralRecords: behavior.recordsWithBehaviorContext,
        linkedLearnings: linkedLearnings.length
      }
    };
  }

  /**
   * Constrói o snapshot completo e consistente da Revisão Mensal para o período selecionado.
   */
  function buildMonthlyReview({
    anchorDate = new Date(),
    trades = [],
    journalRecords = [],
    now = new Date()
  } = {}) {
    const period = buildPeriodRange(anchorDate);
    const core = computeSinglePeriodCore(period, trades, journalRecords);

    const prevPeriod = buildPeriodRange(shiftMonth(period.start, -1));
    const prevCore = computeSinglePeriodCore(prevPeriod, trades, journalRecords);

    const hasValidComparison = core.financial.tradeCount > 0 && prevCore.financial.tradeCount > 0;
    const deltaFromPrevious = hasValidComparison
      ? core.financial.totalRealized - prevCore.financial.totalRealized
      : null;

    const maxNavigableMonthKey = resolveMaxNavigableMonthKey(trades, journalRecords, now);
    const nextAnchor = shiftMonth(period.start, 1);
    const canGoNext = canNavigateToMonth(nextAnchor, maxNavigableMonthKey);

    return {
      ...core,
      comparison: {
        hasValidComparison,
        previousMonthKey: prevPeriod.monthKey,
        previousTradeCount: prevCore.financial.tradeCount,
        previousRealized: hasValidComparison ? prevCore.financial.totalRealized : null,
        delta: deltaFromPrevious
      },
      navigation: {
        monthKey: period.monthKey,
        maxNavigableMonthKey,
        canGoPrevious: true,
        canGoNext
      }
    };
  }

  return {
    VALID_GRADES,
    dayKey,
    dateFromKey,
    monthKeyFromDate,
    buildPeriodRange,
    shiftMonth,
    getClosedTimestamp,
    getClosedDayKey,
    getClosedTimeMs,
    calculateTradeResult,
    normalizeGrade,
    enrichClosedTrade,
    compareTradesChronologically,
    classifySample,
    parseExecutionScore,
    computeBehavioralSummary,
    extractLinkedLearnings,
    buildEvolutionSeries,
    buildInterpretation,
    findLatestAvailableDateKey,
    resolveMaxNavigableMonthKey,
    canNavigateToMonth,
    buildMonthlyReview
  };
}));
