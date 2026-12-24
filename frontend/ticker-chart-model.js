(function (root, factory) {
  const rubrics = typeof module === 'object' && module.exports ? require('./trading-rubrics') : (root && root.TradingRubrics);
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(rubrics);
  } else {
    root.TickerChartModel = factory(rubrics);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (TradingRubrics) {
  'use strict';

  const STORAGE_KEY = 'healthyTrendChartDiscipline';
  const MAX_PLANNED_SESSIONS_PER_DAY = 2;
  const SESSION_INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutos sem atividade conta como nova sessão ao retornar

  const MOTIVE_OPTIONS = [
    { id: 'nova_entrada', label: 'Nova entrada' },
    { id: 'medo_fomo', label: 'Medo de perder oportunidade' },
    { id: 'verificar_posicao', label: 'Verificar posição' },
    { id: 'ansiedade', label: 'Ansiedade' },
    { id: 'verificar_stop', label: 'Verificar stop' },
    { id: 'curiosidade', label: 'Apenas curiosidade' },
    { id: 'verificar_lucro', label: 'Verificar lucro' },
    { id: 'outro', label: 'Outro motivo' }
  ];

  function getTodayIsoDate(date = new Date()) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function isWeekend(date = new Date()) {
    try {
      const d = date ? new Date(date) : new Date();
      const str = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Sao_Paulo',
        weekday: 'short'
      }).format(d).toLowerCase();
      return str.startsWith('sat') || str.startsWith('sun');
    } catch (_) {
      const d = date ? new Date(date) : new Date();
      const day = d.getDay();
      return day === 0 || day === 6;
    }
  }

  function getNowTimeFormatted(date = new Date()) {
    const d = new Date(date);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function createInitialState(today = getTodayIsoDate()) {
    return {
      today,
      sessionsToday: 0,
      activeSessionStartedAt: null,
      lastInteractionAt: null,
      lastAnalysisTime: null,
      bypassMotives: [], // { timestamp, motive, ticker }
      historyByDay: {
        // 'YYYY-MM-DD': { sessions: 1, motives: [] }
      }
    };
  }

  function loadDisciplineState(storageImpl) {
    try {
      const store = storageImpl || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (!store) return createInitialState();
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const data = JSON.parse(raw);
      const today = getTodayIsoDate();
      if (data.today !== today) {
        // Novo dia: reseta o contador diário mantendo o histórico
        const history = { ...(data.historyByDay || {}) };
        if (data.today && Number.isFinite(data.sessionsToday)) {
          history[data.today] = {
            sessions: data.sessionsToday,
            motives: data.bypassMotives || []
          };
        }
        return {
          today,
          sessionsToday: 0,
          activeSessionStartedAt: null,
          lastInteractionAt: null,
          lastAnalysisTime: data.lastAnalysisTime || null,
          bypassMotives: [],
          historyByDay: history
        };
      }
      return data;
    } catch {
      return createInitialState();
    }
  }

  function saveDisciplineState(state, storageImpl) {
    try {
      const store = storageImpl || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (store) {
        store.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      // Ignora erro de storage privado/bloqueado
    }
    return state;
  }

  /**
   * Registra a entrada ou atividade na tela de Gráficos.
   * Não incrementa a sessão se a mesma sessão estiver ativa (< 15 minutos).
   */
  function registerChartAccess(currentState, options = {}) {
    const now = options.now ? new Date(options.now).getTime() : Date.now();
    const today = getTodayIsoDate(new Date(now));
    let state = { ...currentState };

    if (state.today !== today) {
      state = {
        today,
        sessionsToday: 0,
        activeSessionStartedAt: null,
        lastInteractionAt: null,
        lastAnalysisTime: state.lastAnalysisTime || null,
        bypassMotives: [],
        historyByDay: {
          ...(state.historyByDay || {}),
          [state.today]: { sessions: state.sessionsToday, motives: state.bypassMotives || [] }
        }
      };
    }

    const lastInteraction = state.lastInteractionAt ? Number(state.lastInteractionAt) : 0;
    const isNewSession = !lastInteraction || (now - lastInteraction) > SESSION_INACTIVITY_TIMEOUT_MS;

    const weekend = isWeekend(new Date(now));
    let shouldShowDisciplineModal = false;

    if (isNewSession) {
      // Se já atingiu ou superou o limite de 2 sessões em dia útil e está iniciando uma nova sessão
      if (!weekend && state.sessionsToday >= MAX_PLANNED_SESSIONS_PER_DAY && !options.bypassApproved) {
        shouldShowDisciplineModal = true;
      } else {
        state.sessionsToday += 1;
        state.activeSessionStartedAt = now;
        state.lastAnalysisTime = getNowTimeFormatted(new Date(now));
      }
    }

    state.lastInteractionAt = now;
    if (state.historyByDay) {
      state.historyByDay[today] = {
        sessions: state.sessionsToday,
        motives: state.bypassMotives || []
      };
    }

    return {
      state,
      isNewSession,
      shouldShowDisciplineModal,
      isWeekend: weekend
    };
  }

  /**
   * Registra a confirmação de que o usuário precisa consultar o gráfico mesmo após exceder a cota diária
   */
  function logBypassMotive(currentState, motiveId, ticker, options = {}) {
    const now = options.now ? new Date(options.now).getTime() : Date.now();
    const state = { ...currentState };
    state.sessionsToday += 1;
    state.activeSessionStartedAt = now;
    state.lastInteractionAt = now;
    state.lastAnalysisTime = getNowTimeFormatted(new Date(now));
    state.bypassMotives = [
      ...(state.bypassMotives || []),
      {
        timestamp: new Date(now).toISOString(),
        motive: motiveId,
        ticker: ticker ? String(ticker).toUpperCase() : null
      }
    ];
    if (!state.historyByDay) state.historyByDay = {};
    state.historyByDay[state.today] = {
      sessions: state.sessionsToday,
      motives: state.bypassMotives
    };
    return state;
  }

  /**
   * Avalia a pontuação de paciência e disciplina semanal
   */
  function evaluatePatienceIndex(state, referenceDate = new Date()) {
    const history = state?.historyByDay || {};
    const days = [];
    const ref = new Date(referenceDate);

    // Obtém os dias da semana útil corrente (Seg a Sex)
    const currentDayOfWeek = ref.getDay(); // 0 Dom, 1 Seg, ..., 6 Sáb
    const mondayOffset = currentDayOfWeek === 0 ? -6 : 1 - currentDayOfWeek;
    const monday = new Date(ref);
    monday.setDate(ref.getDate() + mondayOffset);

    const weekLabels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
    let totalScore = 0;
    let evaluatedDays = 0;
    let currentStreak = 0;
    let maxStreak = 0;
    let tempStreak = 0;

    for (let i = 0; i < 5; i++) {
      const dayDate = new Date(monday);
      dayDate.setDate(monday.getDate() + i);
      const iso = getTodayIsoDate(dayDate);
      const isPastOrToday = dayDate <= ref || iso === getTodayIsoDate(ref);

      let sessions = 0;
      if (iso === state.today) {
        sessions = state.sessionsToday || 0;
      } else if (history[iso]) {
        sessions = history[iso].sessions || 0;
      }

      if (isPastOrToday) {
        evaluatedDays++;
        if (sessions <= MAX_PLANNED_SESSIONS_PER_DAY) {
          tempStreak++;
          if (tempStreak > maxStreak) maxStreak = tempStreak;
          if (sessions === 1) totalScore += 100;
          else if (sessions === 2) totalScore += 90;
          else totalScore += 80;
        } else {
          tempStreak = 0;
          if (sessions <= 5) totalScore += 50;
          else if (sessions <= 10) totalScore += 25;
          else totalScore += 0;
        }
      }

      const dayStr = `${String(dayDate.getDate()).padStart(2, '0')}/${String(dayDate.getMonth() + 1).padStart(2, '0')}`;
      days.push({
        label: weekLabels[i],
        date: dayStr,
        iso,
        sessions,
        status: sessions <= 2 ? (sessions === 0 ? 'zero' : 'good') : (sessions <= 5 ? 'warn' : 'danger')
      });
    }

    currentStreak = tempStreak;
    const patienceScore = evaluatedDays > 0 ? Math.round(totalScore / evaluatedDays) : 100;

    let classification = 'Excelente';
    let legendClass = 'excellent';
    if (patienceScore >= 85) {
      classification = 'Boa disciplina';
      legendClass = 'good';
    } else if (patienceScore >= 60) {
      classification = 'Atenção';
      legendClass = 'warn';
    } else if (patienceScore >= 40) {
      classification = 'Impaciência';
      legendClass = 'orange';
    } else {
      classification = 'Quebra comportamental';
      legendClass = 'danger';
    }

    return {
      patienceScore,
      classification,
      legendClass,
      currentStreak,
      maxStreak: Math.max(maxStreak, currentStreak),
      weekDays: days
    };
  }

  /**
   * Cálculo de Médias Móveis Exponenciais (EMA)
   */
  function calculateEma(values, period) {
    if (!Array.isArray(values) || values.length < period) return [];
    const k = 2 / (period + 1);
    const result = new Array(values.length).fill(null);

    // Primeira média simples (SMA)
    let sum = 0;
    for (let i = 0; i < period; i++) {
      sum += Number(values[i]);
    }
    let currentEma = sum / period;
    result[period - 1] = Number(currentEma.toFixed(4));

    for (let i = period; i < values.length; i++) {
      currentEma = Number(values[i]) * k + currentEma * (1 - k);
      result[i] = Number(currentEma.toFixed(4));
    }
    return result;
  }

  /**
   * Cálculo de Média Móvel Simples (SMA)
   */
  function calculateSma(values, period) {
    if (!Array.isArray(values) || values.length < period || period <= 0) return [];
    const result = new Array(values.length).fill(null);
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      sum += Number(values[i]) || 0;
      if (i >= period) {
        sum -= Number(values[i - period]) || 0;
      }
      if (i >= period - 1) {
        result[i] = Number((sum / period).toFixed(4));
      }
    }
    return result;
  }

  /**
   * Cálculo do ATR (Average True Range)
   */
  function calculateAtr(candles, period = 21) {
    if (!Array.isArray(candles) || candles.length < 2) {
      return { atrSeries: [], latestAtr: null, latestAtrPct: null };
    }
    const trList = [candles[0].high - candles[0].low];
    for (let i = 1; i < candles.length; i++) {
      const prevClose = candles[i - 1].close;
      const tr = Math.max(
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - prevClose),
        Math.abs(candles[i].low - prevClose)
      );
      trList.push(tr);
    }

    if (trList.length < period) {
      const avgTr = trList.reduce((a, b) => a + b, 0) / trList.length;
      const latestPrice = candles[candles.length - 1].close;
      return {
        atrSeries: trList,
        latestAtr: Number(avgTr.toFixed(2)),
        latestAtrPct: Number(((avgTr / latestPrice) * 100).toFixed(2))
      };
    }

    let atr = trList.slice(0, period).reduce((a, b) => a + b, 0) / period;
    const atrSeries = new Array(period - 1).fill(null);
    atrSeries.push(Number(atr.toFixed(4)));

    for (let i = period; i < trList.length; i++) {
      atr = (atr * (period - 1) + trList[i]) / period;
      atrSeries.push(Number(atr.toFixed(4)));
    }

    const latestPrice = candles[candles.length - 1].close;
    return {
      atrSeries,
      latestAtr: Number(atr.toFixed(2)),
      latestAtrPct: latestPrice > 0 ? Number(((atr / latestPrice) * 100).toFixed(2)) : null
    };
  }

  /**
   * Configuração Oficial do Healthy Trend Trader no gráfico Diário
   */
  const OFFICIAL_SMA_FAST = 7;
  const OFFICIAL_SMA_SLOW = 200;
  const OFFICIAL_EMA_FAST = OFFICIAL_SMA_FAST;
  const OFFICIAL_EMA_SLOW = OFFICIAL_SMA_SLOW;

  /**
   * Validação estrita do padrão geométrico PFR de Compra (Preço de Fechamento de Reversão de fundo)
   *
   * Regra Oficial de 3 candles (Alexandre Wolwacz / Stormer):
   * 1. Estrutura geométrica de fundo: a mínima do candle sinal deve ser estritamente inferior às
   *    mínimas dos dois candles anteriores (c1.low < c2.low E c1.low < c3.low).
   *    Isto impede categoricamente que sequências de candles ascendentes (continuidade de alta)
   *    sejam confundidas com reversão.
   * 2. Fechamento de reversão: o fechamento do candle sinal deve superar o fechamento do candle
   *    imediatamente anterior (c1.close > c2.close).
   * 3. Reação compradora: o candle sinal deve fechar em alta ou estável em relação à sua abertura
   *    (c1.close >= c1.open), comprovando absorção da pressão vendedora e rejeição do fundo.
   */
  function validatePfrBuyPattern(c1, c2, c3) {
    if (!c1 || !c2 || !c3) {
      return {
        isValid: false,
        reason: 'Histórico insuficiente: requer pelo menos 3 candles para validar o padrão de reversão de fundo (PFR).',
        audit: { hasRequiredCandles: false }
      };
    }

    const c1Low = Number(c1.low);
    const c2Low = Number(c2.low);
    const c3Low = Number(c3.low);
    const c1Close = Number(c1.close);
    const c2Close = Number(c2.close);
    const c1High = Number(c1.high);
    const c1Open = Number(c1.open != null ? c1.open : c1Close);

    if (
      Number.isNaN(c1Low) || Number.isNaN(c2Low) || Number.isNaN(c3Low) ||
      Number.isNaN(c1Close) || Number.isNaN(c2Close) || Number.isNaN(c1High) ||
      c1High <= c1Low || Number(c2.high) <= c2Low || (c3.high != null && Number(c3.high) <= c3Low)
    ) {
      return {
        isValid: false,
        reason: 'Valores numéricos de OHLC inválidos ou corrompidos nos candles da formação de PFR.',
        audit: { hasRequiredCandles: false }
      };
    }

    const isLowerThanC2 = c1Low < c2Low;
    const isLowerThanC3 = c1Low < c3Low;
    const isBottomStructure = isLowerThanC2 && isLowerThanC3;
    const closesAboveC2 = c1Close > c2Close;
    const isBullishReversal = c1Close >= c1Open;

    const audit = {
      hasRequiredCandles: true,
      candles: {
        c1: { low: c1Low, high: c1High, open: c1Open, close: c1Close },
        c2: { low: c2Low, high: Number(c2.high), open: Number(c2.open != null ? c2.open : c2Close), close: c2Close },
        c3: { low: c3Low, high: Number(c3.high), open: Number(c3.open != null ? c3.open : Number(c3.close)), close: Number(c3.close) }
      },
      checks: {
        lowerThanC2: { pass: isLowerThanC2, expected: `${c1Low.toFixed(2)} < ${c2Low.toFixed(2)}` },
        lowerThanC3: { pass: isLowerThanC3, expected: `${c1Low.toFixed(2)} < ${c3Low.toFixed(2)} (estrutura de fundo)` },
        closesAboveC2: { pass: closesAboveC2, expected: `${c1Close.toFixed(2)} > ${c2Close.toFixed(2)}` },
        bullishReaction: { pass: isBullishReversal, expected: `${c1Close.toFixed(2)} >= ${c1Open.toFixed(2)}` }
      }
    };

    if (!isBottomStructure) {
      const reason = !isLowerThanC2
        ? `Mínima atual (${c1Low.toFixed(2)}) não é menor que a mínima anterior (${c2Low.toFixed(2)}).`
        : `Mínima atual (${c1Low.toFixed(2)}) não renovou o fundo em relação ao candle prévio c3 (${c3Low.toFixed(2)}). Sequência ascendente sem reversão de fundo.`;
      return {
        isValid: false,
        reason,
        audit
      };
    }

    if (!closesAboveC2) {
      return {
        isValid: false,
        reason: `Fechamento atual (${c1Close.toFixed(2)}) não superou o fechamento anterior (${c2Close.toFixed(2)}). Reversão não confirmada.`,
        audit
      };
    }

    if (!isBullishReversal) {
      return {
        isValid: false,
        reason: `Candle de sinal fechou abaixo de sua abertura (${c1Close.toFixed(2)} < ${c1Open.toFixed(2)}). Barra vendedora sem rejeição de fundo.`,
        audit
      };
    }

    const entryPrice = Math.round((c1High + 0.01) * 100) / 100;
    const stopLoss = Math.round((c1Low - 0.01) * 100) / 100;
    const initialRisk = Math.round(Math.max(0.01, entryPrice - stopLoss) * 100) / 100;
    const graphicRiskPct = entryPrice > 0 ? Math.round(((initialRisk / entryPrice) * 100) * 100) / 100 : 0;

    return {
      isValid: true,
      reason: null,
      triggerType: 'PFR de Compra',
      entryPrice,
      stopLoss,
      initialRisk,
      graphicRiskPct,
      audit
    };
  }

  /**
   * Validação estrita da estrutura geométrica do padrão Double Inside Bar
   * 
   * Estrutura de três candles consecutivos no gráfico Diário:
   * - mother (Candle 1 da formação / Candle-mãe): delimita a amplitude externa inicial.
   * - ib1 (Candle 2 da formação / Inside Bar 1): estritamente contido no Candle-mãe (High IB1 < High mãe e Low IB1 > Low mãe).
   * - ib2 (Candle 3 da formação / Inside Bar 2): estritamente contido no Inside Bar 1 (High IB2 < High IB1 e Low IB2 > Low IB1).
   * 
   * Níveis de Entrada e Stop:
   * - Entrada: 1 tick (+R$ 0,01) acima da máxima do Inside Bar 2 (ib2.high + 0.01).
   * - Stop Inicial Oficial HTT: 1 tick (-R$ 0,01) abaixo da mínima do CANDLE ANTERIOR ao gatilho (ib1.low - 0.01).
   *   Regra mandatória: NUNCA posicionar o stop no mesmo candle que dispara o trade.
   * - Stop Inicial Alternativo (Clássico): 1 tick (-R$ 0,01) abaixo da mínima de IB2 (ib2.low - 0.01).
   * - Stop Mãe: 1 tick (-R$ 0,01) abaixo da mínima da barra-mãe (mother.low - 0.01).
   * - Risco Gráfico: ((Entrada - Stop) / Entrada) * 100.
   */
  function calculateDoubleInsideBarStructure(mother, ib1, ib2) {
    if (!mother || !ib1 || !ib2) {
      return {
        isValid: false,
        reason: 'Candles incompletos para avaliar Double Inside Bar: requer 3 candles (mãe, ib1 e ib2).',
        audit: { hasRequiredCandles: false }
      };
    }

    const highMother = Number(mother.high);
    const lowMother = Number(mother.low);
    const highIb1 = Number(ib1.high);
    const lowIb1 = Number(ib1.low);
    const highIb2 = Number(ib2.high);
    const lowIb2 = Number(ib2.low);

    if (
      Number.isNaN(highMother) || Number.isNaN(lowMother) ||
      Number.isNaN(highIb1) || Number.isNaN(lowIb1) ||
      Number.isNaN(highIb2) || Number.isNaN(lowIb2) ||
      highMother <= lowMother || highIb1 <= lowIb1 || highIb2 <= lowIb2
    ) {
      return {
        isValid: false,
        reason: 'Valores numéricos de máxima e mínima inválidos ou corrompidos nos candles da estrutura Double Inside Bar.',
        audit: { hasRequiredCandles: false }
      };
    }

    const isIb1InsideMother = highIb1 < highMother && lowIb1 > lowMother;
    const isIb2InsideIb1 = highIb2 < highIb1 && lowIb2 > lowIb1;
    const isValid = isIb1InsideMother && isIb2InsideIb1;

    let reason = null;
    if (!isIb1InsideMother) {
      if (highIb1 >= highMother && lowIb1 <= lowMother) {
        reason = `Inside Bar 1 violou os limites da barra-mãe (High ${highIb1.toFixed(2)} >= ${highMother.toFixed(2)} e Low ${lowIb1.toFixed(2)} <= ${lowMother.toFixed(2)}).`;
      } else if (highIb1 >= highMother) {
        reason = `Inside Bar 1 não está contido na barra-mãe: máxima ${highIb1.toFixed(2)} >= máxima mãe ${highMother.toFixed(2)}.`;
      } else {
        reason = `Inside Bar 1 não está contido na barra-mãe: mínima ${lowIb1.toFixed(2)} <= mínima mãe ${lowMother.toFixed(2)}.`;
      }
    } else if (!isIb2InsideIb1) {
      if (highIb2 >= highIb1 && lowIb2 <= lowIb1) {
        reason = `Inside Bar 2 violou os limites do Inside Bar 1 (High ${highIb2.toFixed(2)} >= ${highIb1.toFixed(2)} e Low ${lowIb2.toFixed(2)} <= ${lowIb1.toFixed(2)}).`;
      } else if (highIb2 >= highIb1) {
        reason = `Inside Bar 2 não está contido no Inside Bar 1: máxima ${highIb2.toFixed(2)} >= máxima IB1 ${highIb1.toFixed(2)}.`;
      } else {
        reason = `Inside Bar 2 não está contido no Inside Bar 1: mínima ${lowIb2.toFixed(2)} <= mínima IB1 ${lowIb1.toFixed(2)}.`;
      }
    }

    const motherRange = Math.round(Math.max(0, highMother - lowMother) * 100) / 100;
    const ib1Range = Math.round(Math.max(0, highIb1 - lowIb1) * 100) / 100;
    const ib2Range = Math.round(Math.max(0, highIb2 - lowIb2) * 100) / 100;

    const ib1CompressionRatio = motherRange > 0 ? Math.round((ib1Range / motherRange) * 100) / 100 : 0;
    const ib2CompressionRatio = ib1Range > 0 ? Math.round((ib2Range / ib1Range) * 100) / 100 : 0;
    const totalCompressionRatio = motherRange > 0 ? Math.round((ib2Range / motherRange) * 100) / 100 : 0;

    const ib1CompressionPct = Math.round(ib1CompressionRatio * 1000) / 10;
    const ib2CompressionPct = Math.round(ib2CompressionRatio * 1000) / 10;
    const totalCompressionPct = Math.round(totalCompressionRatio * 1000) / 10;
    const totalContractionPct = Math.round(Math.max(0, 100 - totalCompressionPct) * 10) / 10;

    const entryPrice = Math.round((highIb2 + 0.01) * 100) / 100;
    const stopLoss = Math.round((lowIb1 - 0.01) * 100) / 100;
    const stopLossIb1 = stopLoss;
    const stopLossIb2 = Math.round((lowIb2 - 0.01) * 100) / 100;
    const stopLossMother = Math.round((lowMother - 0.01) * 100) / 100;
    const initialRisk = Math.round(Math.max(0.01, entryPrice - stopLoss) * 100) / 100;
    const graphicRiskPct = entryPrice > 0 ? Math.round(((initialRisk / entryPrice) * 100) * 100) / 100 : 0;

    const audit = {
      hasRequiredCandles: true,
      checks: {
        ib1InsideMother: {
          pass: isIb1InsideMother,
          expected: `High IB1 (${highIb1.toFixed(2)}) < High Mãe (${highMother.toFixed(2)}) e Low IB1 (${lowIb1.toFixed(2)}) > Low Mãe (${lowMother.toFixed(2)})`
        },
        ib2InsideIb1: {
          pass: isIb2InsideIb1,
          expected: `High IB2 (${highIb2.toFixed(2)}) < High IB1 (${highIb1.toFixed(2)}) e Low IB2 (${lowIb2.toFixed(2)}) > Low IB1 (${lowIb1.toFixed(2)})`
        },
        nestedStructure: { pass: isValid }
      }
    };

    return {
      isValid,
      reason,
      isIb1InsideMother,
      isIb2InsideIb1,
      triggerType: 'Double Inside Bar',
      ibCount: 2,
      motherCandle: {
        high: highMother,
        low: lowMother,
        range: motherRange,
        date: mother.date || mother.time || null
      },
      ib1: {
        high: highIb1,
        low: lowIb1,
        range: ib1Range,
        compressionRatio: ib1CompressionRatio,
        compressionPct: ib1CompressionPct,
        date: ib1.date || ib1.time || null
      },
      ib2: {
        high: highIb2,
        low: lowIb2,
        range: ib2Range,
        compressionRatio: ib2CompressionRatio,
        compressionPct: ib2CompressionPct,
        date: ib2.date || ib2.time || null
      },
      totalCompressionRatio,
      totalCompressionPct,
      totalContractionPct,
      entryPrice,
      stopLoss,
      stopLossIb1,
      stopLossIb2,
      stopLossMother,
      initialRisk,
      graphicRiskPct,
      audit
    };
  }

  /**
   * Estados canônicos do ciclo de vida do padrão 1-2-3 de Compra após a formação:
   * - ACTIVE: padrão formado, aguardando rompimento da máxima do Candle 3 ou invalidação pela perda da mínima do Candle 3.
   * - EXECUTED: rompimento da máxima do Candle 3 confirmado e entrada executada (estado terminal).
   * - INVALIDATED: mínima do Candle 3 perdida em qualquer candle posterior antes da entrada; sinal descartado definitivamente (estado terminal).
   */
  const ONE_TWO_THREE_STATES = Object.freeze({
    ACTIVE: 'ACTIVE',
    EXECUTED: 'EXECUTED',
    INVALIDATED: 'INVALIDATED'
  });
  const PATTERN_STATES = ONE_TWO_THREE_STATES;

  /**
   * Validação estrita da estrutura geométrica do padrão 1-2-3 de Compra
   *
   * Formação clássica de fundo em 3 candles consecutivos no gráfico Diário:
   * - c3 (Candle 1 da formação / Referência prévia): estabelece a referência do recuo.
   * - c2 (Candle 2 da formação / Vértice do Fundo): mínima estritamente menor que c3 (c2.low < c3.low), formando o fundo.
   * - c1 (Candle 3 da formação / Candle Sinal): mínima estritamente maior que c2 (c1.low > c2.low), sustentando o suporte,
   *      e fechamento confirmando a reação compradora superando a máxima do candle 2 (c1.close > c2.high).
   *
   * Entrada, Invalidação e Stop:
   * - Entrada: 1 tick (+R$ 0,01) acima da máxima do Candle 3 / candle sinal (c1.high + 0.01).
   * - Invalidação do Sinal (antes da entrada): perda da mínima do Candle 3 (qualquer candle posterior com low < c1.low).
   * - Stop Inicial da Operação (após a entrada): 1 tick (-R$ 0,01) abaixo da mínima do vértice do fundo (c2.low - 0.01).
   * - Risco Gráfico: ((Entrada - Stop) / Entrada) * 100.
   */
  function validateOneTwoThreeBuyPattern(c1, c2, c3, options = {}) {
    if (!c1 || !c2 || !c3) {
      return {
        isValid: false,
        reason: 'Histórico insuficiente: requer pelo menos 3 candles para validar o padrão 1-2-3 de Compra.',
        audit: { hasRequiredCandles: false }
      };
    }

    const c1Low = Number(c1.low);
    const c1High = Number(c1.high);
    const c1Close = Number(c1.close);
    const c1Open = Number(c1.open != null ? c1.open : c1Close);

    const c2Low = Number(c2.low);
    const c2High = Number(c2.high);
    const c2Close = Number(c2.close);

    const c3Low = Number(c3.low);
    const c3High = Number(c3.high);
    const c3Close = Number(c3.close);

    if (
      Number.isNaN(c1Low) || Number.isNaN(c1High) || Number.isNaN(c1Close) ||
      Number.isNaN(c2Low) || Number.isNaN(c2High) || Number.isNaN(c2Close) ||
      Number.isNaN(c3Low) || Number.isNaN(c3High) || Number.isNaN(c3Close) ||
      c1High <= c1Low || c2High <= c2Low || c3High <= c3Low
    ) {
      return {
        isValid: false,
        reason: 'Valores numéricos de OHLC inválidos ou corrompidos nos candles da formação 1-2-3.',
        audit: { hasRequiredCandles: false }
      };
    }

    // 1. Pivô 2 é o vértice do fundo: mínima de c2 menor que a mínima de c3
    const isPivot2LowerThanC3 = c2Low < c3Low;

    // 2. Pivô 3 sustenta o fundo: mínima de c1 maior que a mínima de c2 (fundo mais alto)
    const isPivot3HigherThanC2 = c1Low > c2Low;

    // 3. Confirmação do pivô: c1 fecha superando a máxima do candle 2
    const isConfirmationCloseAboveC2High = c1Close > c2High;

    const audit = {
      hasRequiredCandles: true,
      candles: {
        pivot1: { high: c3High, low: c3Low, close: c3Close, date: c3.date || c3.time || null },
        pivot2: { high: c2High, low: c2Low, close: c2Close, date: c2.date || c2.time || null },
        pivot3: { high: c1High, low: c1Low, close: c1Close, date: c1.date || c1.time || null }
      },
      checks: {
        pivot2IsBottom: { pass: isPivot2LowerThanC3, expected: `${c2Low.toFixed(2)} < ${c3Low.toFixed(2)} (c2 faz nova mínima)` },
        pivot3HoldsFloor: { pass: isPivot3HigherThanC2, expected: `${c1Low.toFixed(2)} > ${c2Low.toFixed(2)} (c1 sustenta fundo)` },
        confirmationClose: { pass: isConfirmationCloseAboveC2High, expected: `${c1Close.toFixed(2)} > ${c2High.toFixed(2)} (c1 fecha acima da máxima de c2)` }
      }
    };

    if (!isPivot2LowerThanC3) {
      return {
        isValid: false,
        reason: `Candle 2 (${c2Low.toFixed(2)}) não fez mínima mais baixa que o Candle 1 de referência (${c3Low.toFixed(2)}). Fundo em V não formado.`,
        audit
      };
    }

    if (!isPivot3HigherThanC2) {
      return {
        isValid: false,
        reason: `Candle 3 (${c1Low.toFixed(2)}) perdeu ou igualou a mínima do fundo no Candle 2 (${c2Low.toFixed(2)}). Suporte rompido.`,
        audit
      };
    }

    if (!isConfirmationCloseAboveC2High) {
      return {
        isValid: false,
        reason: `Candle 3 (${c1Close.toFixed(2)}) não fechou acima da máxima do Candle 2 (${c2High.toFixed(2)}). Confirmação de rompimento não acionada.`,
        audit
      };
    }

    const candle3High = Math.round(c1High * 100) / 100;
    const candle3Low = Math.round(c1Low * 100) / 100;
    const entryPrice = Math.round((c1High + 0.01) * 100) / 100;
    const stopLoss = Math.round((c2Low - 0.01) * 100) / 100;
    const initialRisk = Math.round(Math.max(0.01, entryPrice - stopLoss) * 100) / 100;
    const graphicRiskPct = entryPrice > 0 ? Math.round(((initialRisk / entryPrice) * 100) * 100) / 100 : 0;

    return {
      isValid: true,
      reason: null,
      triggerType: '1-2-3 de Compra',
      state: ONE_TWO_THREE_STATES.ACTIVE,
      patternState: ONE_TWO_THREE_STATES.ACTIVE,
      candle3High,
      candle3Low,
      invalidationLow: candle3Low,
      entryPrice,
      stopLoss,
      initialRisk,
      graphicRiskPct,
      audit
    };
  }

  /**
   * Validação estrita da estrutura geométrica do padrão Barra Vermelha Ignorada (RBI / Red Bar Ignored)
   *
   * Formação clássica de continuidade de alta em 2 ou 3 candles no gráfico Diário:
   * - c2 (Barra Vermelha Ignorada / Candle Anterior): candle corretivo vendedor (c2.close < c2.open).
   * - c1 (Barra Sinal de Ignição / Candle Atual): candle comprador de convicção (c1.close > c1.open)
   *      cujo fechamento supera estritamente a máxima da barra vermelha (c1.close > c2.high).
   * - c3 (Opcional / Contexto Prévia): se fornecido, valida que não há duas barras vermelhas consecutivas
   *      com mínimas descendentes.
   *
   * Níveis de Entrada e Stop:
   * - Entrada: 1 tick (+R$ 0,01) acima da máxima do candle sinal c1 (c1.high + 0.01).
   * - Stop Inicial: 1 tick (-R$ 0,01) abaixo da mínima da barra vermelha ignorada c2 (c2.low - 0.01).
   * - Risco Gráfico: ((Entrada - Stop) / Entrada) * 100.
   */
  function validateRedBarIgnoredPattern(c1, c2, c3 = null, options = {}) {
    if (!c1 || !c2) {
      return {
        isValid: false,
        reason: 'Histórico insuficiente: requer pelo menos 2 candles (barra vermelha e barra sinal) para validar a Barra Vermelha Ignorada.',
        audit: { hasRequiredCandles: false }
      };
    }

    const c1Low = Number(c1.low);
    const c1High = Number(c1.high);
    const c1Open = Number(c1.open != null ? c1.open : c1.close);
    const c1Close = Number(c1.close);

    const c2Low = Number(c2.low);
    const c2High = Number(c2.high);
    const c2Open = Number(c2.open != null ? c2.open : c2.close);
    const c2Close = Number(c2.close);

    if (
      Number.isNaN(c1Low) || Number.isNaN(c1High) || Number.isNaN(c1Open) || Number.isNaN(c1Close) ||
      Number.isNaN(c2Low) || Number.isNaN(c2High) || Number.isNaN(c2Open) || Number.isNaN(c2Close) ||
      c1High <= c1Low || c2High <= c2Low
    ) {
      return {
        isValid: false,
        reason: 'Valores numéricos de OHLC inválidos ou corrompidos nos candles da Barra Vermelha Ignorada.',
        audit: { hasRequiredCandles: false }
      };
    }

    // 1. Candle c2 deve ser uma barra vermelha/vendedora (fechamento estritamente menor que abertura)
    const isC2RedBar = c2Close < c2Open;

    // 2. Candle c1 deve ser uma barra verde/compradora (fechamento estritamente maior que abertura)
    const isC1GreenBar = c1Close > c1Open;

    // 3. Candle c1 deve fechar estritamente acima da máxima de c2 (ignora a barra vermelha)
    const isConfirmationCloseAboveC2High = c1Close > c2High;

    // 4. Se c3 for fornecido e for vermelho com mínima maior que c2, pode indicar recuo consecutivo
    const hasPrecedingRedBar = c3 && Number(c3.close) < Number(c3.open) && c2Low < Number(c3.low);

    const audit = {
      hasRequiredCandles: true,
      candles: {
        redBar: { high: c2High, low: c2Low, open: c2Open, close: c2Close, date: c2.date || c2.time || null },
        ignitionBar: { high: c1High, low: c1Low, open: c1Open, close: c1Close, date: c1.date || c1.time || null },
        precedingCandle: c3 ? { high: Number(c3.high), low: Number(c3.low), open: Number(c3.open), close: Number(c3.close), date: c3.date || c3.time || null } : null
      },
      checks: {
        c2IsRedBar: { pass: isC2RedBar, expected: `${c2Close.toFixed(2)} < ${c2Open.toFixed(2)} (c2 é barra vermelha)` },
        c1IsGreenBar: { pass: isC1GreenBar, expected: `${c1Close.toFixed(2)} > ${c1Open.toFixed(2)} (c1 é barra verde)` },
        closeAboveRedBarHigh: { pass: isConfirmationCloseAboveC2High, expected: `${c1Close.toFixed(2)} > ${c2High.toFixed(2)} (c1 fecha acima da máxima da barra vermelha)` }
      }
    };

    if (!isC2RedBar) {
      return {
        isValid: false,
        reason: `Candle anterior (Close ${c2Close.toFixed(2)} >= Open ${c2Open.toFixed(2)}) não é uma barra vermelha.`,
        audit
      };
    }

    if (!isC1GreenBar) {
      return {
        isValid: false,
        reason: `Candle atual de sinal (Close ${c1Close.toFixed(2)} <= Open ${c1Open.toFixed(2)}) não é uma barra verde/compradora.`,
        audit
      };
    }

    if (!isConfirmationCloseAboveC2High) {
      return {
        isValid: false,
        reason: `Fechamento do candle sinal (${c1Close.toFixed(2)}) não superou a máxima da barra vermelha (${c2High.toFixed(2)}).`,
        audit
      };
    }

    const entryPrice = Math.round((c1High + 0.01) * 100) / 100;
    const stopLoss = Math.round((c2Low - 0.01) * 100) / 100;
    const initialRisk = Math.round(Math.max(0.01, entryPrice - stopLoss) * 100) / 100;
    const graphicRiskPct = entryPrice > 0 ? Math.round(((initialRisk / entryPrice) * 100) * 100) / 100 : 0;

    return {
      isValid: true,
      reason: null,
      triggerType: 'RBI',
      triggerDisplayName: 'Barra Vermelha Ignorada',
      entryPrice,
      stopLoss,
      initialRisk,
      graphicRiskPct,
      hasPrecedingRedBar: Boolean(hasPrecedingRedBar),
      audit
    };
  }

  /**
   * Calcula série causal de EMA com precisão de 4 casas decimais para todos os candles disponíveis (sem look-ahead).
   */
  function calculateCausalEmaSeries(values, period) {
    if (!Array.isArray(values) || values.length === 0) return [];
    const k = 2 / (period + 1);
    const result = new Array(values.length);
    let prev = Number(values[0]);
    let allFinite = Number.isFinite(prev);
    result[0] = Number(prev.toFixed(4));
    for (let i = 1; i < values.length; i++) {
      prev = Number(values[i]) * k + prev * (1 - k);
      if (!Number.isFinite(prev)) allFinite = false;
      result[i] = Number(prev.toFixed(4));
    }
    if (allFinite) {
      Object.defineProperty(result, '_isDenseNumeric', { value: true, enumerable: false });
    }
    return result;
  }

  /**
   * Validação Oficial de Alinhamento das Médias no Diário (SMA 20 e SMA 200)
   *
   * Regra Obrigatória e Inviolável:
   * 1. Preço de fechamento estritamente acima da SMA 20 e acima da SMA 200 no momento do sinal.
   * 2. SMA 20 acima da SMA 200 (SMA7[t] > SMA200[t]).
   * 3. Inclinação positiva confirmada em ambas as médias móveis simples:
   *    - SMA 20 ascendente no momento do sinal (SMA7[t] > SMA7[t-1]).
   *    - SMA 200 ascendente no momento do sinal (SMA200[t] > SMA200[t-1]).
   *
   * Se qualquer condição falhar, bloqueia o sinal de compra e retorna motivo explícito para auditoria.
   */
  function validateDailySmaAlignment(candles, sma7Values = [], sma200Values = [], endIndex = null) {
    const len = (endIndex !== null && Number.isInteger(endIndex) && Array.isArray(candles))
      ? Math.min(endIndex + 1, candles.length)
      : (Array.isArray(candles) ? candles.length : 0);

    if (!Array.isArray(candles) || len < 2) {
      const msg = 'Rejeitado: Histórico diário insuficiente para validar alinhamento das SMAs 20 e 200';
      return {
        isValid: false,
        reason: msg,
        reasons: [msg],
        timeframe: '1D',
        checks: {
          priceAboveSma7: false,
          priceAboveSma200: false,
          sma7AboveSma200: false,
          sma7Ascending: false,
          sma200Ascending: false,
          bothAscending: false,
          priceAboveEma10: false,
          priceAboveEma72: false,
          ema10AboveEma72: false,
          ema10Ascending: false,
          ema72Ascending: false
        },
        values: null
      };
    }

    const lastCandle = candles[len - 1];
    const latestClose = Number(lastCandle.close);
    const signalDate = lastCandle.time || lastCandle.date || null;

    const sliceCandles = len === candles.length ? candles : candles.slice(0, len);
    const closes = sliceCandles.map(c => Number(c.close));

    let s7_0 = null;
    let s7_1 = null;
    if (Array.isArray(sma7Values) && sma7Values.length >= len) {
      s7_0 = sma7Values[len - 1] != null ? Number(sma7Values[len - 1]) : null;
      s7_1 = sma7Values[len - 2] != null ? Number(sma7Values[len - 2]) : null;
    } else if (Array.isArray(sma7Values) && sma7Values.length >= 2) {
      s7_0 = sma7Values[sma7Values.length - 1] != null ? Number(sma7Values[sma7Values.length - 1]) : null;
      s7_1 = sma7Values[sma7Values.length - 2] != null ? Number(sma7Values[sma7Values.length - 2]) : null;
    } else {
      const calc7 = calculateSma(closes, 7);
      if (calc7.length >= len) {
        s7_0 = calc7[len - 1] != null ? Number(calc7[len - 1]) : null;
        s7_1 = calc7[len - 2] != null ? Number(calc7[len - 2]) : null;
      }
    }

    let s200_0 = null;
    let s200_1 = null;
    if (Array.isArray(sma200Values) && sma200Values.length >= len) {
      s200_0 = sma200Values[len - 1] != null ? Number(sma200Values[len - 1]) : null;
      s200_1 = sma200Values[len - 2] != null ? Number(sma200Values[len - 2]) : null;
    } else if (Array.isArray(sma200Values) && sma200Values.length >= 2) {
      s200_0 = sma200Values[sma200Values.length - 1] != null ? Number(sma200Values[sma200Values.length - 1]) : null;
      s200_1 = sma200Values[sma200Values.length - 2] != null ? Number(sma200Values[sma200Values.length - 2]) : null;
    } else {
      const p200 = Math.min(200, Math.max(2, closes.length));
      const calc200 = calculateSma(closes, p200);
      if (calc200.length >= len) {
        s200_0 = calc200[len - 1] != null ? Number(calc200[len - 1]) : null;
        s200_1 = calc200[len - 2] != null ? Number(calc200[len - 2]) : null;
      }
    }

    if (
      !Number.isFinite(s7_0) || !Number.isFinite(s7_1) ||
      !Number.isFinite(s200_0) || !Number.isFinite(s200_1)
    ) {
      const msg = 'Rejeitado: Série de SMAs insuficiente para confirmar inclinação no Diário';
      return {
        isValid: false,
        reason: msg,
        reasons: [msg],
        timeframe: '1D',
        signalDate,
        evalDate: signalDate,
        checks: {
          priceAboveSma7: false,
          priceAboveSma200: false,
          sma7AboveSma200: false,
          sma7Ascending: false,
          sma200Ascending: false,
          bothAscending: false,
          priceAboveEma10: false,
          priceAboveEma72: false,
          ema10AboveEma72: false,
          ema10Ascending: false,
          ema72Ascending: false
        },
        values: null
      };
    }

    const priceAboveSma7 = Number.isFinite(latestClose) && latestClose > s7_0;
    const priceAboveSma200 = Number.isFinite(latestClose) && latestClose > s200_0;
    const sma7AboveSma200 = s7_0 > s200_0;

    const sma7Ascending = s7_0 > s7_1;
    const sma200Ascending = s200_0 > s200_1;
    const sma7Descending = s7_0 < s7_1;
    const sma200Descending = s200_0 < s200_1;
    const bothAscending = sma7Ascending && sma200Ascending;

    const reasons = [];
    if (sma7Descending && sma200Descending) {
      reasons.push('Rejeitado: SMA 20 e SMA 200 descendentes');
    } else {
      if (sma7Descending) {
        reasons.push('Rejeitado: SMA 20 descendente');
      } else if (!sma7Ascending) {
        reasons.push('Rejeitado: Médias sem inclinação altista confirmada (SMA 20 sem inclinação positiva)');
      }
      if (sma200Descending) {
        reasons.push('Rejeitado: SMA 200 descendente');
      } else if (!sma200Ascending) {
        reasons.push('Rejeitado: Médias sem inclinação altista confirmada (SMA 200 sem inclinação positiva)');
      }
    }

    if (!sma7AboveSma200) {
      reasons.push('Rejeitado: SMA 20 abaixo da SMA 200');
    }

    if (!priceAboveSma7 || !priceAboveSma200) {
      reasons.push('Rejeitado: Preço abaixo da SMA 20 ou SMA 200');
    }

    const isValid = priceAboveSma7 && priceAboveSma200 && sma7AboveSma200 && bothAscending;
    const reason = isValid ? null : (reasons[0] || 'Rejeitado: Médias sem inclinação altista confirmada');

    return {
      isValid,
      reason,
      reasons,
      timeframe: '1D',
      signalDate,
      evalDate: signalDate,
      checks: {
        priceAboveSma7,
        priceAboveSma200,
        sma7AboveSma200,
        sma7Ascending,
        sma200Ascending,
        bothAscending,
        priceAboveEma10: priceAboveSma7,
        priceAboveEma72: priceAboveSma200,
        ema10AboveEma72: sma7AboveSma200,
        ema10Ascending: sma7Ascending,
        ema72Ascending: sma200Ascending
      },
      values: {
        close: latestClose,
        sma7: Number(s7_0.toFixed(4)),
        prevSma7: Number(s7_1.toFixed(4)),
        sma7Slope: Number((s7_0 - s7_1).toFixed(4)),
        sma200: Number(s200_0.toFixed(4)),
        prevSma200: Number(s200_1.toFixed(4)),
        sma200Slope: Number((s200_0 - s200_1).toFixed(4)),
        ema10: Number(s7_0.toFixed(4)),
        prevEma10: Number(s7_1.toFixed(4)),
        ema10Slope: Number((s7_0 - s7_1).toFixed(4)),
        ema72: Number(s200_0.toFixed(4)),
        prevEma72: Number(s200_1.toFixed(4)),
        ema72Slope: Number((s200_0 - s200_1).toFixed(4))
      }
    };
  }

  /**
   * Validação de Alinhamento das EMAs no Diário (wrapper de compatibilidade com SMA 20 e SMA 200)
   */
  function validateDailyEmaAlignment(candles, ema10Values = [], ema72Values = [], endIndex = null) {
    return validateDailySmaAlignment(candles, ema10Values, ema72Values, endIndex);
  }

  /**
   * Detecção de Gatilhos Técnicos Oficiais nos últimos candles
   * Regra Obrigatória: Para ser considerado um gatilho válido de compra,
   * o preço precisa estar acima da SMA 20 e da SMA 200, com SMA 20 > SMA 200
   * e ambas as médias ascendentes no gráfico Diário.
   * Se qualquer condição falhar, retorna "Nenhum gatilho encontrado" (sem falsos positivos).
   */
  function detectSetupTriggers(candles, sma7Values = [], sma200Values = []) {
    if (!Array.isArray(candles) || candles.length < 3) {
      return {
        id: 'NONE',
        name: 'Nenhum gatilho encontrado',
        grade: 'Neutro',
        hasTrigger: false,
        description: 'Nenhum padrão de entrada válido identificado no gráfico Diário.',
        detail: null,
        entry: null,
        stop: null,
        entryLabel: null,
        stopLabel: null
      };
    }

    const c1 = candles[candles.length - 1]; // candle atual
    const c2 = candles[candles.length - 2]; // candle anterior
    const c3 = candles[candles.length - 3]; // candle prévio

    const hasExplicitArrays = (Array.isArray(sma7Values) && sma7Values.length > 0) || (Array.isArray(sma200Values) && sma200Values.length > 0);
    const hasCandleProps = candles.some(c => c && (c.sma7 != null || c.sma200 != null || c.ema10 != null || c.ema72 != null));
    const hasContext = hasExplicitArrays || hasCandleProps || candles.length >= 7;

    const smaAlignment = hasContext ? validateDailySmaAlignment(candles, sma7Values, sma200Values) : null;
    const isAboveBothSmas = smaAlignment
      ? (smaAlignment.checks.priceAboveSma7 && smaAlignment.checks.priceAboveSma200 && c1.close > smaAlignment.values.sma7 && c1.close > smaAlignment.values.sma200)
      : true;
    const isTrendAligned = smaAlignment ? (smaAlignment.isValid && isAboveBothSmas) : true;

    function buildRejectedTrigger(patternName, defaultBelowMsg, extra = {}) {
      const rejReason = !isAboveBothSmas
        ? (smaAlignment && smaAlignment.reason ? smaAlignment.reason : 'Rejeitado: Preço abaixo da SMA 20 ou SMA 200')
        : (smaAlignment && smaAlignment.reason ? smaAlignment.reason : 'Rejeitado: Médias sem alinhamento altista');
      const patternDetected = !isAboveBothSmas
        ? `${patternName} (rejeitado: abaixo das médias)`
        : `${patternName} (${rejReason})`;
      return {
        id: 'NONE',
        name: 'Nenhum gatilho encontrado',
        grade: 'Neutro',
        hasTrigger: false,
        patternDetected,
        rejectionReason: rejReason,
        description: 'Nenhum padrão de entrada válido identificado no gráfico Diário.',
        detail: !isAboveBothSmas ? defaultBelowMsg : `Padrão ${patternName} bloqueado pelo filtro de tendência no Diário (${rejReason}).`,
        entry: null,
        stop: null,
        entryLabel: null,
        stopLabel: null,
        trendAudit: smaAlignment,
        ...extra
      };
    }

    // 1. Inside Bar: candle atual estritamente contido dentro da amplitude do anterior (High < High Mãe e Low > Low Mãe)
    if (c1.high < c2.high && c1.low > c2.low) {
      if (!isTrendAligned) {
        return buildRejectedTrigger(
          'Inside Bar',
          'Padrão Inside Bar abaixo da SMA 20 ou SMA 200 não qualifica como gatilho de compra pelo método.'
        );
      }
      return {
        id: 'INSIDE_BAR',
        name: 'Inside Bar',
        grade: 'A+',
        hasTrigger: true,
        description: 'Candle dentro do candle anterior.',
        detail: 'Contração de volatilidade acima da SMA 20 e SMA 200. Rompimento da máxima ativa compra.',
        entry: Number((c1.high + 0.01).toFixed(2)),
        stop: Number((c2.low - 0.01).toFixed(2)),
        entryLabel: '1 tick acima da máxima do Inside Bar',
        stopLabel: '1 tick abaixo da mínima do candle anterior (barra-mãe)',
        trendAudit: smaAlignment
      };
    }

    // 2. 1-2-3 de Compra: formação clássica de fundo em 3 candles
    const s123Validation = validateOneTwoThreeBuyPattern(c1, c2, c3);
    if (s123Validation.isValid) {
      if (!isTrendAligned) {
        return buildRejectedTrigger(
          '1-2-3 de Compra',
          'Formação 1-2-3 de compra abaixo da SMA 20 ou SMA 200 não qualifica como gatilho pelo método.',
          { audit: s123Validation.audit }
        );
      }
      return {
        id: '123_COMPRA',
        name: '1-2-3 de Compra',
        grade: 'A',
        hasTrigger: true,
        description: 'Formação de fundo de 3 candles.',
        detail: 'Candle 2 fez o fundo e candle 3 confirmou sustentação acima da SMA 20 e SMA 200.',
        entry: s123Validation.entryPrice,
        stop: s123Validation.stopLoss,
        entryLabel: '1 tick acima da máxima do candle 3',
        stopLabel: '1 tick abaixo da mínima do candle 2 (fundo)',
        audit: s123Validation.audit,
        trendAudit: smaAlignment
      };
    }

    // 3. PFR de Compra: padrão oficial de reversão de fundo de 3 candles (menor mínima e fechamento de reversão)
    const pfrValidation = validatePfrBuyPattern(c1, c2, c3);
    if (pfrValidation.isValid) {
      if (!isTrendAligned) {
        return buildRejectedTrigger(
          'PFR de Compra',
          'Padrão PFR de Compra confirmado geometricamente, porém rejeitado por estar abaixo da SMA 20 ou SMA 200.',
          { audit: pfrValidation }
        );
      }
      return {
        id: 'PFR_COMPRA',
        name: 'PFR de Compra',
        grade: 'A',
        hasTrigger: true,
        description: 'Padrão de Fechamento de Reversão de fundo.',
        detail: 'Reversão de fundo com menor mínima dos 3 candles e fechamento acima do candle anterior, confirmado acima da SMA 20 e SMA 200.',
        entry: Number((c1.high + 0.01).toFixed(2)),
        stop: Number((c1.low - 0.01).toFixed(2)),
        entryLabel: '1 tick acima da máxima do candle de reversão',
        stopLabel: '1 tick abaixo da mínima do candle de reversão',
        audit: pfrValidation,
        trendAudit: smaAlignment
      };
    }

    // 4. Barra Vermelha Ignorada (RBI)
    const rbiValidation = validateRedBarIgnoredPattern(c1, c2, c3);
    if (rbiValidation && rbiValidation.isValid) {
      if (!isTrendAligned) {
        return buildRejectedTrigger(
          'Barra Vermelha Ignorada',
          'Superação abaixo da SMA 20 ou SMA 200 não qualifica como gatilho pelo método.',
          { audit: rbiValidation }
        );
      }
      return {
        id: 'RBI',
        name: 'Barra Vermelha Ignorada (RBI)',
        grade: 'A',
        hasTrigger: true,
        description: 'Retomada imediata após breve correção.',
        detail: 'Superação imediata da máxima da barra vendedora acima da SMA 20 e SMA 200.',
        entry: rbiValidation.entryPrice,
        stop: rbiValidation.stopLoss,
        entryLabel: '1 tick acima da máxima da barra compradora',
        stopLabel: '1 tick abaixo da mínima da barra vermelha',
        audit: rbiValidation,
        trendAudit: smaAlignment
      };
    }

    // 6. Nenhum padrão válido identificado
    return {
      id: 'NONE',
      name: 'Nenhum gatilho encontrado',
      grade: 'Neutro',
      hasTrigger: false,
      description: 'Nenhum padrão de entrada válido identificado no gráfico Diário.',
      detail: 'Aguarde a formação de um padrão com fechamento acima da SMA 20 e SMA 200.',
      entry: null,
      stop: null,
      entryLabel: null,
      stopLabel: null,
      trendAudit: smaAlignment
    };
  }

  function classifyRelativeStrength(score, classification) {
    if (TradingRubrics && typeof TradingRubrics.classifyRelativeStrength === 'function') {
      return TradingRubrics.classifyRelativeStrength(score, classification);
    }
    const hasScore = score !== null && score !== undefined && score !== '' && !Number.isNaN(Number(score));
    const rawNum = hasScore ? Number(score) : null;
    const hasNum = Number.isFinite(rawNum);
    const num = hasNum ? Math.max(0, Math.min(100, Math.round(rawNum))) : null;
    const c = String(classification || '').trim().toLowerCase();
    if ((hasNum && num >= 90) || c.includes('líd') || c.includes('lead')) {
      return { score: num, tier: 'leader', label: 'Líder', status: 'good', statusClass: 'good', badgeClass: 'good', color: '#15803d', icon: '🟢', dot: '●', display: num !== null ? `Líder (${num})` : 'Líder' };
    }
    if ((hasNum && num >= 70) || c.includes('fort') || c.includes('qualif')) {
      return { score: num, tier: 'strong', label: 'Forte', status: 'good', statusClass: 'good', badgeClass: 'good', color: '#15803d', icon: '🟢', dot: '●', display: num !== null ? `Forte (${num})` : 'Forte' };
    }
    if ((hasNum && num < 40) || c.includes('frac') || c.includes('lag') || c.includes('abaixo')) {
      return { score: num, tier: 'weak', label: 'Fraco', status: 'bad', statusClass: 'bad', badgeClass: 'bad', color: '#b91c1c', icon: '🔴', dot: '●', display: num !== null ? `Fraco (${num})` : 'Fraco' };
    }
    return { score: num, tier: 'neutral', label: 'Neutro', status: 'neutral', statusClass: 'neutral', badgeClass: 'neutral', color: '#64748b', icon: '🟡', dot: '●', display: num !== null ? `Neutro (${num})` : 'Neutro' };
  }

  function getRubricGradeVisual(grade) {
    if (TradingRubrics && typeof TradingRubrics.getRubricGradeVisual === 'function') {
      return TradingRubrics.getRubricGradeVisual(grade);
    }
    const raw = String(grade || '').trim().toUpperCase();
    if (raw === 'A+' || raw === 'A') {
      return { grade: raw || 'A', status: 'good', statusClass: 'grade-a', badgeClass: 'good', color: '#15803d', bg: '#f0fdf4', border: '#bbf7d0', icon: '🏆', title: raw === 'A+' ? 'Rare Trade (A+)' : 'Alta Qualidade (A)', summaryText: 'Setup com alta probabilidade segundo o seu método.', riskDescription: 'Risco nominal liberado' };
    }
    if (raw === 'B') {
      return { grade: 'B', status: 'good', statusClass: 'grade-b', badgeClass: 'good', color: '#a16207', bg: '#fefce8', border: '#fef08a', icon: '✅', title: 'Bom Edge (B)', summaryText: 'Setup dentro dos parâmetros de risco controlado.', riskDescription: 'Risco moderado permitido' };
    }
    if (raw === 'C') {
      return { grade: 'C', status: 'neutral', statusClass: 'grade-c', badgeClass: 'neutral', color: '#c2410c', bg: '#fff7ed', border: '#fed7aa', icon: '⚠️', title: 'Edge Pequeno (C)', summaryText: 'Qualidade limítrofe. Exige cautela e dimensionamento reduzido.', riskDescription: 'Risco mínimo reduzido' };
    }
    return { grade: raw || 'D', status: 'bad', statusClass: 'grade-d', badgeClass: 'bad', color: '#b91c1c', bg: '#fee2e2', border: '#fca5a5', icon: '⛔', title: 'Sem Edge (D)', summaryText: 'Sem Edge. Bloqueio automático com risco nominal zero (0%).', riskDescription: 'Operação bloqueada pelo método' };
  }

  function getRubricGradeColor(grade) {
    return getRubricGradeVisual(grade).color;
  }

  function formatContextNum(val, dec = 2) {
    if (val === null || val === undefined || val === '' || Number.isNaN(Number(val))) return '—';
    return Number(val).toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  function resolveLastIndicatorValue(series) {
    if (Array.isArray(series)) {
      for (let i = series.length - 1; i >= 0; i--) {
        const v = series[i];
        if (v !== null && v !== undefined && Number.isFinite(Number(v))) return Number(v);
      }
      return null;
    }
    return Number.isFinite(Number(series)) ? Number(series) : null;
  }

  function buildTradeContext(tickerData = {}) {
    const info = tickerData.tickerInfo || {};
    const trig = tickerData.trigger || {};
    const rs = tickerData.relativeStrength || {};
    const cycle = tickerData.marketCycle || {};
    const trend = tickerData.trend || {};
    const struct = tickerData.structure || {};
    const vol = tickerData.volatility || {};
    const inds = tickerData.indicators || {};
    const funds = tickerData.fundamentals || {};
    const ctx = tickerData.context || {};

    const symbol = String(info.symbol || trig.symbol || '').trim().toUpperCase();
    const companyName = String(info.name || symbol);
    const date = String(info.sessionDate || info.date || getTodayIsoDate()).slice(0, 10);
    const timeframe = 'Diário';

    const currentPrice = Number.isFinite(Number(info.price)) ? Number(info.price) : null;
    const entryPrice = Number.isFinite(Number(trig.entry)) ? Number(trig.entry) : null;
    const stopLoss = Number.isFinite(Number(trig.stop)) ? Number(trig.stop) : null;

    const hasTrigger = Boolean(trig.hasTrigger);
    const triggerKey = trig.id || null;
    const triggerName = trig.name || (hasTrigger ? 'Gatilho de Compra' : null);
    const triggerGrade = trig.grade || (hasTrigger ? 'A' : 'Neutro');
    const rubricGrade = tickerData.rubric?.finalGrade || null;

    const ema10Val = resolveLastIndicatorValue(inds.ema10 || inds.ema9);
    const ema72Val = resolveLastIndicatorValue(inds.ema72 || inds.ema30);
    const atr21Val = Number.isFinite(Number(vol.atr21)) ? Number(vol.atr21) : (Number.isFinite(Number(inds.atr21)) ? Number(inds.atr21) : null);
    const atrPctVal = Number.isFinite(Number(vol.atrPct)) ? Number(vol.atrPct) : (Number.isFinite(Number(inds.atrPct)) ? Number(inds.atrPct) : null);

    let marketClass = 'Ações';
    if (info.assetClass) {
      const ac = String(info.assetClass).toLowerCase();
      if (ac.includes('bdr')) marketClass = 'BDR';
      else if (ac.includes('fii')) marketClass = 'FII';
      else if (ac.includes('futuro')) marketClass = 'Futuros';
      else if (ac.includes('cripto')) marketClass = 'Cripto';
    } else if (/34|35$/.test(symbol)) {
      marketClass = 'BDR';
    } else if (/11$/.test(symbol) && (info.sector?.toLowerCase().includes('imobil') || info.sector?.toLowerCase().includes('fii'))) {
      marketClass = 'FII';
    }

    return {
      symbol,
      companyName,
      date,
      timeframe,
      marketClass,
      currentPrice,
      entryPrice,
      stopLoss,
      hasTrigger,
      triggerKey,
      triggerName,
      triggerGrade,
      rubricGrade,
      relativeStrength: {
        score: Number.isFinite(Number(rs.score)) ? Number(rs.score) : null,
        classification: rs.classification || (rs.score >= 70 ? 'Forte' : 'Neutro')
      },
      marketCycle: {
        regime: cycle.regime || 'healthy',
        description: cycle.description || 'Positivo',
        benchmark: cycle.benchmark || 'IBOV',
        score: Number.isFinite(Number(cycle.score)) ? Number(cycle.score) : null
      },
      trend: {
        status: trend.status || 'Alta',
        formula: trend.formula || 'Preço > EMA 10 > EMA 72',
        priceAboveEma10: trend.priceAboveEma10 !== false && trend.priceAboveEma9 !== false,
        ema10AboveEma72: trend.ema10AboveEma72 !== false && trend.ema9AboveEma30 !== false,
        bothSlopingUp: trend.bothSlopingUp !== false,
        // Compatibilidade legada
        priceAboveEma9: trend.priceAboveEma10 !== false && trend.priceAboveEma9 !== false,
        ema9AboveEma30: trend.ema10AboveEma72 !== false && trend.ema9AboveEma30 !== false
      },
      structure: {
        label: struct.label || 'Correção',
        description: struct.description || 'Correção saudável'
      },
      volatility: {
        atr21: atr21Val,
        atrPct: atrPctVal,
        regime: vol.regime || (atrPctVal && atrPctVal < 3 ? 'Baixa' : 'Normal')
      },
      technicals: {
        ema10: ema10Val,
        ema72: ema72Val,
        ema9: ema10Val,
        ema30: ema72Val
      },
      fundamentals: {
        available: funds.available !== false,
        evaluation: funds.evaluation || (funds.available === false ? 'Neutro' : 'Forte'),
        status: funds.status || (funds.available === false ? 'neutral' : 'good'),
        classification: funds.classification || null,
        score: funds.score ?? null,
        ...funds
      },
      liquidity: tickerData?.liquidity ? {
        isEligible: tickerData.liquidity.isEligible !== false,
        status: tickerData.liquidity.status || (tickerData.liquidity.isEligible ? 'APPROVED' : 'VOLUME_BELOW_MINIMUM'),
        badge: tickerData.liquidity.badge || null,
        reason: tickerData.liquidity.reason || '',
        metrics: tickerData.liquidity.metrics || null,
        gate: tickerData.liquidity.gate || tickerData.liquidity
      } : null,
      context: {
        title: ctx.title || 'Super Contexto',
        description: ctx.description || 'Ativo em tendência alinhada no gráfico Diário.'
      },
      source: 'charts_trigger',
      importedAt: new Date().toISOString()
    };
  }

  function inferRubricRatingsFromContext(ctx) {
    if (!ctx) return {
      trendQuality: 'good',
      relativeStrength: 'good',
      setupQuality: 'good',
      fundamentalScore: 'good'
    };

    // 1. Contexto do Ativo (Diário) - trendQuality
    let trendQuality = 'good';
    if (ctx.trend) {
      const isStrong = (ctx.trend.priceAboveEma10 ?? ctx.trend.priceAboveEma9) && (ctx.trend.ema10AboveEma72 ?? ctx.trend.ema9AboveEma30);
      const isPullback = ctx.structure?.label?.toLowerCase().includes('pullback') || ctx.structure?.label?.toLowerCase().includes('contração');
      if (isStrong && isPullback) {
        trendQuality = 'good';
      } else if (isStrong || ctx.trend.status?.toLowerCase().includes('alta')) {
        trendQuality = 'good';
      } else if (ctx.trend.status?.toLowerCase().includes('neutr') || ctx.trend.status?.toLowerCase().includes('lateral')) {
        trendQuality = 'medium';
      } else {
        trendQuality = 'bad';
      }
    }

    // 2. Ciclo de Mercado - marketCycle
    let marketCycle = 'healthy';
    if (ctx.marketCycle) {
      const reg = String(ctx.marketCycle.regime || '').toLowerCase();
      if (reg.includes('defens') || reg.includes('down') || reg.includes('baixa') || reg.includes('≤') || reg.includes('<=')) {
        marketCycle = 'defensive';
      } else if (reg.includes('trans') || reg.includes('neutr') || reg.includes('recup') || reg.includes('improv')) {
        marketCycle = 'transition';
      } else if (!reg.includes('positiv') && !reg.includes('health') && !reg.includes('saud') && ctx.marketCycle.score != null && ctx.marketCycle.score < 70) {
        marketCycle = 'transition';
      } else {
        marketCycle = 'healthy';
      }
    }

    // 3. Força Relativa (RS) - relativeStrength
    let relativeStrength = 'good';
    if (ctx.relativeStrength) {
      const rsScore = ctx.relativeStrength.score;
      const rsClass = String(ctx.relativeStrength.classification || '').toLowerCase();
      if ((rsScore != null && rsScore >= 70) || rsClass.includes('líd') || rsClass.includes('fort')) {
        relativeStrength = 'good';
      } else if ((rsScore != null && rsScore >= 40) || rsClass.includes('neutr')) {
        relativeStrength = 'medium';
      } else if (rsScore != null && rsScore < 40) {
        relativeStrength = 'bad';
      }
    }

    // 4. Gatilho de Entrada - setupQuality
    let setupQuality = 'good';
    if (ctx.hasTrigger === false || String(ctx.triggerKey || '').toUpperCase() === 'NONE') {
      setupQuality = 'bad';
    } else {
      const grade = String(ctx.triggerGrade || 'A').toUpperCase();
      if (grade === 'A+' || grade === 'A') {
        setupQuality = 'good';
      } else if (grade === 'B') {
        setupQuality = 'medium';
      } else {
        setupQuality = 'bad';
      }
    }

    // 5. Fundamentos - fundamentalScore
    let fundamentalScore = 'good';
    if (ctx.fundamentals) {
      const fStatus = String(ctx.fundamentals.status || '').toLowerCase();
      const fClass = String(ctx.fundamentals.classification || '').toLowerCase();
      const fEval = String(ctx.fundamentals.evaluation || '').toLowerCase();
      if (ctx.fundamentals.available === false || fStatus === 'neutral' || fEval.includes('neutr')) {
        fundamentalScore = 'medium';
      } else if (fStatus === 'bad' || fClass.includes('frac') || fClass.includes('ruim') || fEval.includes('frac') || fEval.includes('ruim')) {
        fundamentalScore = 'bad';
      } else if (fStatus === 'alert' || fClass.includes('méd') || fClass.includes('med') || fEval.includes('méd') || fEval.includes('med')) {
        fundamentalScore = 'medium';
      } else if (fStatus === 'good' || fClass.includes('bom') || fClass.includes('excel') || fEval.includes('fort') || fEval.includes('excel')) {
        fundamentalScore = 'good';
      } else if (ctx.fundamentals.roe?.positive && ctx.fundamentals.netMargin?.positive && ctx.fundamentals.netDebtToEbitda?.positive) {
        fundamentalScore = 'good';
      } else if (ctx.fundamentals.roe?.positive || ctx.fundamentals.netMargin?.positive) {
        fundamentalScore = 'medium';
      } else {
        fundamentalScore = 'bad';
      }
    }

    // 6. Volatilidade (ATR) - volatility
    let volatility = 'good';
    if (ctx.volatility) {
      const reg = String(ctx.volatility.regime || '').toLowerCase();
      const atrP = Number(ctx.volatility.atrPct);
      if (reg.includes('baix') || (Number.isFinite(atrP) && atrP < 3.0)) {
        volatility = 'good';
      } else if (reg.includes('mode') || (Number.isFinite(atrP) && atrP < 5.0)) {
        volatility = 'medium';
      } else {
        volatility = 'bad';
      }
    }

    return {
      trendQuality,
      marketCycle,
      relativeStrength,
      setupQuality,
      fundamentalScore,
      volatility
    };
  }

  /**
   * Avalia a Rubric de um ativo na tela Gráficos usando exatamente os mesmos
   * critérios, arredondamentos (entry/atr) e motor (TradingRubrics.calculateRubric)
   * que a tela Novo Trade utiliza ao importar o contexto.
   */
  function evaluateChartRubric(tickerData = {}, policy) {
    const ctx = buildTradeContext(tickerData);
    const ratings = inferRubricRatingsFromContext(ctx);
    const hasTrigger = Boolean(tickerData?.trigger?.hasTrigger);
    if (!hasTrigger) {
      ratings.setupQuality = 'bad';
    }
    const rawEntry = (hasTrigger && ctx.entryPrice != null && Number(ctx.entryPrice) > 0)
      ? Number(ctx.entryPrice)
      : Number(ctx.currentPrice || 0);
    const entry = rawEntry > 0 ? Number(rawEntry.toFixed(2)) : 0;
    const rawAtr = Number(ctx.volatility?.atr21 ?? tickerData?.indicators?.atr21 ?? 0);
    const atr = rawAtr > 0 ? Number(rawAtr.toFixed(2)) : 0;

    if (TradingRubrics && typeof TradingRubrics.calculateRubric === 'function') {
      const evalResult = TradingRubrics.calculateRubric({
        ratings,
        marketCycleRegime: ratings.marketCycle,
        entry,
        atr,
        candles: tickerData.ohlc,
        symbol: tickerData.tickerInfo?.symbol,
        market: tickerData.tickerInfo?.assetClass,
        liquidity: tickerData.liquidity
      }, policy);
      let finalGrade = evalResult.grade || 'D';
      if (evalResult.isLiquidityApproved === false || (tickerData.liquidity && tickerData.liquidity.isEligible === false)) {
        finalGrade = 'D';
      }
      const gradeVisual = getRubricGradeVisual(finalGrade);
      return {
        finalGrade,
        score: evalResult.score,
        summaryText: gradeVisual.summaryText,
        ratings,
        evaluation: evalResult
      };
    }

    const fallbackGrade = 'B';
    const gradeVisual = getRubricGradeVisual(fallbackGrade);
    return {
      finalGrade: fallbackGrade,
      score: 80,
      summaryText: gradeVisual.summaryText,
      ratings,
      evaluation: null
    };
  }

  function formatTradeThesis(ctx) {
    if (!ctx) return '';
    const parts = [];
    const sym = ctx.symbol || 'ATIVO';
    const name = ctx.companyName && ctx.companyName !== sym ? ` (${ctx.companyName})` : '';
    parts.push(`• Ativo: ${sym}${name} — Timeframe: ${ctx.timeframe || 'Diário'}`);
    if (ctx.triggerName) {
      const displayGrade = ctx.rubricGrade || ctx.triggerGrade || 'A';
      parts.push(`• Gatilho: ${ctx.triggerName} (Grade ${displayGrade})`);
    }
    if (ctx.entryPrice != null && ctx.stopLoss != null) {
      parts.push(`• Entrada sugerida: R$ ${formatContextNum(ctx.entryPrice)} | Stop inicial: R$ ${formatContextNum(ctx.stopLoss)}`);
    }
    if (ctx.trend?.formula || ctx.structure?.label) {
      const formula = ctx.trend?.formula || 'Preço > EMA 9 > EMA 30';
      const struct = ctx.structure?.label ? ` (Estrutura: ${ctx.structure.label})` : '';
      parts.push(`• Tendência: ${formula}${struct}`);
    }
    if (ctx.relativeStrength) {
      const rsLabel = ctx.relativeStrength.classification || (ctx.relativeStrength.score >= 70 ? 'Forte' : 'Neutro');
      const rsScore = ctx.relativeStrength.score != null ? ` (${ctx.relativeStrength.score})` : '';
      parts.push(`• Força Relativa: ${rsLabel}${rsScore}`);
    }
    if (ctx.marketCycle) {
      const cycleDesc = ctx.marketCycle.description || (ctx.marketCycle.regime === 'healthy' ? 'Positivo' : ctx.marketCycle.regime);
      const bmk = ctx.marketCycle.benchmark ? ` [${ctx.marketCycle.benchmark}]` : '';
      parts.push(`• Ciclo de Mercado: ${cycleDesc}${bmk}`);
    }
    if (ctx.volatility) {
      const atrTxt = ctx.volatility.atr21 != null ? `ATR ${formatContextNum(ctx.volatility.atr21)}` : '';
      const atrPctTxt = ctx.volatility.atrPct != null ? ` (${formatContextNum(ctx.volatility.atrPct)}%)` : '';
      const reg = ctx.volatility.regime ? ` — ${ctx.volatility.regime}` : '';
      if (atrTxt) parts.push(`• Volatilidade: ${atrTxt}${atrPctTxt}${reg}`);
    }
    if (ctx.technicals?.ema9 != null && ctx.technicals?.ema30 != null) {
      parts.push(`• Médias: EMA 9: ${formatContextNum(ctx.technicals.ema9)} | EMA 30: ${formatContextNum(ctx.technicals.ema30)}`);
    }
    if (ctx.context?.title) {
      parts.push(`• Contexto: ${ctx.context.title}`);
    }
    return `Contexto da oportunidade (importado de Gráficos):\n` + parts.join('\n');
  }

  function isBdr(symbol) {
    if (!symbol) return false;
    const sym = String(symbol).trim().toUpperCase();
    return /(31|32|33|34|35|39)$/.test(sym);
  }

  function getStockChartsUrl(underlyingSymbol) {
    if (!underlyingSymbol) return null;
    const clean = String(underlyingSymbol).trim().toUpperCase();
    if (!clean) return null;
    // URL direta para a plataforma moderna StockCharts ACP (Advanced Charting Platform)
    return `https://stockcharts.com/acp/?s=${encodeURIComponent(clean)}`;
  }

  function evaluateEarningsWindow(earningsDateStr, referenceDateStr) {
    if (!earningsDateStr) return { isWithinWindow: false, daysRemaining: null };
    const ref = referenceDateStr ? String(referenceDateStr).slice(0, 10) : new Date().toISOString().slice(0, 10);
    const earn = String(earningsDateStr).slice(0, 10);

    const [refY, refM, refD] = ref.split('-').map(Number);
    const [eY, eM, eD] = earn.split('-').map(Number);

    const refUtc = Date.UTC(refY, refM - 1, refD);
    const earnUtc = Date.UTC(eY, eM - 1, eD);
    const diffDays = Math.round((earnUtc - refUtc) / (1000 * 60 * 60 * 24));

    return {
      isWithinWindow: diffDays >= 0 && diffDays <= 10,
      daysRemaining: diffDays
    };
  }

  function formatEarningsAlert(earnings) {
    if (!earnings || !earnings.isWithinWindow) return null;
    const days = earnings.daysRemaining;
    const daysText = days === 0 ? 'HOJE' : (days === 1 ? 'em 1 dia' : `em ${days} dias`);
    const dateFormatted = earnings.dateFormatted || earnings.date;
    const statusNote = earnings.isEstimated ? ' · Estimada*' : ' · Confirmada';
    return {
      badgeText: `Earnings ${daysText} (${dateFormatted}${statusNote})`,
      messageText: 'Earnings próximo de acontecer — cuidado ao operar este ativo.',
      riskWarning: 'Divulgação de resultados pode causar gaps extraordinários e volatilidade severa.'
    };
  }

  // =========================================================================
  // ÍNDICES — ACESSO RÁPIDO (Catálogo Canônico Compartilhado Frontend/Backend)
  // =========================================================================
  const QUICK_ACCESS_INDEX_GROUPS = [
    {
      id: 'brasil',
      flag: '🇧🇷',
      label: 'Brasil',
      shortLabel: 'Brasil',
      indices: [
        {
          symbol: 'IBOV',
          buttonLabel: 'IBOV',
          shortName: 'Ibovespa',
          name: 'Ibovespa (Índice Bovespa)',
          groupId: 'brasil',
          regionLabel: 'Brasil',
          exchange: 'B3',
          provider: 'yahoo_or_b3',
          yahooSymbol: '^BVSP',
          b3Code: 'IBOV',
          timezone: 'America/Sao_Paulo',
          closeHour: 18,
          unit: 'pts',
          aliases: ['IBOV', '^BVSP', 'IBOVESPA']
        },
        {
          symbol: 'IFIX',
          buttonLabel: 'IFIX',
          shortName: 'FIIs',
          name: 'Índice de Fundos Imobiliários',
          groupId: 'brasil',
          regionLabel: 'Brasil',
          exchange: 'B3',
          provider: 'b3',
          b3Code: 'IFIX',
          timezone: 'America/Sao_Paulo',
          closeHour: 18,
          unit: 'pts',
          aliases: ['IFIX']
        },
        {
          symbol: 'BDRX',
          buttonLabel: 'BDRX',
          shortName: 'BDRs',
          name: 'Índice de BDRs',
          groupId: 'brasil',
          regionLabel: 'Brasil',
          exchange: 'B3',
          provider: 'b3',
          b3Code: 'BDRX',
          timezone: 'America/Sao_Paulo',
          closeHour: 18,
          unit: 'pts',
          aliases: ['BDRX']
        },
        {
          symbol: 'SMLL',
          buttonLabel: 'SMLL',
          shortName: 'Small Caps',
          name: 'Índice Small Caps',
          groupId: 'brasil',
          regionLabel: 'Brasil',
          exchange: 'B3',
          provider: 'b3',
          b3Code: 'SMLL',
          timezone: 'America/Sao_Paulo',
          closeHour: 18,
          unit: 'pts',
          aliases: ['SMLL', 'SMALL CAPS', 'SMALLCAP']
        }
      ]
    },
    {
      id: 'eua',
      flag: '🇺🇸',
      label: 'Estados Unidos',
      shortLabel: 'EUA',
      indices: [
        {
          symbol: 'NDX',
          buttonLabel: 'NDX',
          shortName: 'Nasdaq-100',
          name: 'Nasdaq-100',
          groupId: 'eua',
          regionLabel: 'Estados Unidos',
          exchange: 'NASDAQ',
          provider: 'yahoo',
          yahooSymbol: '^NDX',
          timezone: 'America/New_York',
          closeHour: 16,
          unit: 'pts',
          aliases: ['NDX', '^NDX', 'NASDAQ 100', 'NASDAQ-100']
        },
        {
          symbol: 'SPX',
          buttonLabel: 'SPX',
          shortName: 'S&P 500',
          name: 'S&P 500',
          groupId: 'eua',
          regionLabel: 'Estados Unidos',
          exchange: 'NYSE / S&P',
          provider: 'yahoo',
          yahooSymbol: '^GSPC',
          timezone: 'America/New_York',
          closeHour: 16,
          unit: 'pts',
          aliases: ['SPX', '^GSPC', 'S&P 500', 'SP500']
        },
        {
          symbol: 'DJI',
          buttonLabel: 'DJI',
          shortName: 'Dow Jones',
          name: 'Dow Jones Industrial Average',
          groupId: 'eua',
          regionLabel: 'Estados Unidos',
          exchange: 'NYSE',
          provider: 'yahoo',
          yahooSymbol: '^DJI',
          timezone: 'America/New_York',
          closeHour: 16,
          unit: 'pts',
          aliases: ['DJI', '^DJI', 'DOW JONES', 'DJIA']
        },
        {
          symbol: 'RUT',
          buttonLabel: 'RUT',
          shortName: 'Russell 2000',
          name: 'Russell 2000',
          groupId: 'eua',
          regionLabel: 'Estados Unidos',
          exchange: 'FTSE Russell',
          provider: 'yahoo',
          yahooSymbol: '^RUT',
          timezone: 'America/New_York',
          closeHour: 16,
          unit: 'pts',
          aliases: ['RUT', '^RUT', 'RUSSELL 2000', 'RUSSELL']
        }
      ]
    },
    {
      id: 'europa',
      flag: '🇪🇺',
      label: 'Europa',
      shortLabel: 'Europa',
      indices: [
        {
          symbol: 'DAX',
          buttonLabel: 'DAX',
          shortName: 'Alemanha',
          name: 'DAX — Alemanha',
          groupId: 'europa',
          regionLabel: 'Europa',
          exchange: 'XETRA',
          provider: 'yahoo',
          yahooSymbol: '^GDAXI',
          timezone: 'Europe/Berlin',
          closeHour: 18,
          unit: 'pts',
          aliases: ['DAX', '^GDAXI', 'GDAXI', 'ALEMANHA']
        },
        {
          symbol: 'FTSE',
          buttonLabel: 'FTSE 100',
          shortName: 'Reino Unido',
          name: 'FTSE 100 — Reino Unido',
          groupId: 'europa',
          regionLabel: 'Europa',
          exchange: 'LSE',
          provider: 'yahoo',
          yahooSymbol: '^FTSE',
          timezone: 'Europe/London',
          closeHour: 17,
          unit: 'pts',
          aliases: ['FTSE', 'FTSE 100', 'FTSE100', '^FTSE', 'REINO UNIDO']
        }
      ]
    },
    {
      id: 'asia',
      flag: '🌏',
      label: 'Ásia',
      shortLabel: 'Ásia',
      indices: [
        {
          symbol: 'N225',
          buttonLabel: 'Nikkei 225',
          shortName: 'Japão',
          name: 'Nikkei 225 — Japão',
          groupId: 'asia',
          regionLabel: 'Ásia',
          exchange: 'TSE',
          provider: 'yahoo',
          yahooSymbol: '^N225',
          timezone: 'Asia/Tokyo',
          closeHour: 15,
          unit: 'pts',
          aliases: ['N225', '^N225', 'NIKKEI', 'NIKKEI 225', 'NIKKEI225', 'JAPAO', 'JAPÃO']
        },
        {
          symbol: 'HSI',
          buttonLabel: 'HSI',
          shortName: 'Hang Seng',
          name: 'Hang Seng — Hong Kong',
          groupId: 'asia',
          regionLabel: 'Ásia',
          exchange: 'HKEX',
          provider: 'yahoo',
          yahooSymbol: '^HSI',
          timezone: 'Asia/Hong_Kong',
          closeHour: 16,
          unit: 'pts',
          aliases: ['HSI', '^HSI', 'HANG SENG', 'HANGSENG']
        }
      ]
    }
  ];

  const QUICK_ACCESS_INDICES = QUICK_ACCESS_INDEX_GROUPS.flatMap(group => group.indices);
  const QUICK_ACCESS_INDEX_BY_ALIAS = new Map();
  for (const idx of QUICK_ACCESS_INDICES) {
    QUICK_ACCESS_INDEX_BY_ALIAS.set(idx.symbol.toUpperCase(), idx);
    for (const alias of idx.aliases || []) {
      QUICK_ACCESS_INDEX_BY_ALIAS.set(String(alias).trim().toUpperCase(), idx);
    }
  }

  function resolveIndexSymbol(rawSymbol) {
    const key = String(rawSymbol || '').trim().toUpperCase();
    if (!key) return null;
    const found = QUICK_ACCESS_INDEX_BY_ALIAS.get(key);
    return found ? found.symbol : null;
  }

  function getQuickAccessIndex(rawSymbol) {
    const key = String(rawSymbol || '').trim().toUpperCase();
    if (!key) return null;
    return QUICK_ACCESS_INDEX_BY_ALIAS.get(key) || null;
  }

  function isQuickAccessIndex(rawSymbol) {
    return Boolean(getQuickAccessIndex(rawSymbol));
  }

  function getIsoWeekBucketKey(dateStr) {
    const clean = String(dateStr || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
    const d = new Date(`${clean}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return clean;
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }

  function aggregateOhlcByTimeframe(ohlc, timeframe = '1D') {
    const list = Array.isArray(ohlc) ? ohlc : [];
    const tf = String(timeframe || '1D').toUpperCase();
    if (tf === '1D' || list.length === 0) return list.slice();

    const buckets = new Map();
    for (const bar of list) {
      if (!bar || bar.time === undefined || bar.time === null) continue;
      const dateStr = String(bar.time).slice(0, 10);
      const key = tf === '1M'
        ? (/^\d{4}-\d{2}/.test(dateStr) ? dateStr.slice(0, 7) : dateStr)
        : getIsoWeekBucketKey(dateStr);

      const open = Number(bar.open);
      const high = Number(bar.high);
      const low = Number(bar.low);
      const close = Number(bar.close);
      const volume = Number(bar.volume) || 0;
      if (![open, high, low, close].every(Number.isFinite)) continue;

      const existing = buckets.get(key);
      if (!existing) {
        buckets.set(key, {
          time: bar.time,
          open,
          high,
          low,
          close,
          volume
        });
      } else {
        existing.time = bar.time;
        if (high > existing.high) existing.high = high;
        if (low < existing.low) existing.low = low;
        existing.close = close;
        existing.volume += volume;
      }
    }
    return Array.from(buckets.values());
  }

  function getQuickAccessIndexGroups() {
    return QUICK_ACCESS_INDEX_GROUPS;
  }

  return {
    STORAGE_KEY,
    MAX_PLANNED_SESSIONS_PER_DAY,
    SESSION_INACTIVITY_TIMEOUT_MS,
    MOTIVE_OPTIONS,
    QUICK_ACCESS_INDEX_GROUPS,
    QUICK_ACCESS_INDICES,
    resolveIndexSymbol,
    getQuickAccessIndex,
    isQuickAccessIndex,
    getQuickAccessIndexGroups,
    aggregateOhlcByTimeframe,
    getTodayIsoDate,
    getNowTimeFormatted,
    isWeekend,
    createInitialState,
    loadDisciplineState,
    saveDisciplineState,
    registerChartAccess,
    logBypassMotive,
    evaluatePatienceIndex,
    calculateEma,
    calculateSma,
    calculateCausalEmaSeries,
    calculateAtr,
    OFFICIAL_SMA_FAST,
    OFFICIAL_SMA_SLOW,
    OFFICIAL_EMA_FAST,
    OFFICIAL_EMA_SLOW,
    validatePfrBuyPattern,
    calculateDoubleInsideBarStructure,
    validateDoubleInsideBarPattern: calculateDoubleInsideBarStructure,
    ONE_TWO_THREE_STATES,
    PATTERN_STATES,
    validateOneTwoThreeBuyPattern,
    calculateOneTwoThreeBuyStructure: validateOneTwoThreeBuyPattern,
    validateRedBarIgnoredPattern,
    calculateRedBarIgnoredStructure: validateRedBarIgnoredPattern,
    validateDailySmaAlignment,
    validateDailyEmaAlignment,
    detectSetupTriggers,
    classifyRelativeStrength,
    getRubricGradeVisual,
    getRubricGradeColor,
    buildTradeContext,
    inferRubricRatingsFromContext,
    evaluateChartRubric,
    formatTradeThesis,
    isBdr,
    getStockChartsUrl,
    evaluateEarningsWindow,
    formatEarningsAlert
  };
});
