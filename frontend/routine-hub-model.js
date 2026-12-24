/**
 * HEALTHY TREND TRADER — CENTRAL DE ROTINA LIVRE (MODELO PURO)
 *
 * Camada de orquestração e acompanhamento informativo (Modo Livre) sobre os
 * seis módulos recorrentes existentes. NÃO duplica dados de negócio nem impõe
 * obrigatoriedade ou bloqueio de navegação.
 *
 * Separação estrita:
 * - NOT_VISITED  ("Não consultado"): não aberta no dia.
 * - CONSULTED    ("Consultado"): aberta/visualizada, sem alteração salva.
 * - UPDATED      ("Atualizado"): ação efetiva salva no módulo.
 * - PENDING      ("Pendente"): apenas visual/informativo quando aplicável.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RoutineHubModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'healthy-trend-routine-hub-v1';
  const MAX_HISTORY_DAYS = 90;

  const ROUTINE_STATUS = Object.freeze({
    NOT_VISITED: 'NOT_VISITED',
    CONSULTED: 'CONSULTED',
    UPDATED: 'UPDATED',
    PENDING: 'PENDING'
  });

  const STATUS_LABELS = Object.freeze({
    NOT_VISITED: 'Não consultado',
    CONSULTED: 'Consultado',
    UPDATED: 'Atualizado',
    PENDING: 'Pendente'
  });

  const ROUTINE_ACTIVITIES = Object.freeze([
    Object.freeze({
      id: 'dailyupdate',
      page: 'dailyupdate',
      step: 1,
      shortLabel: 'Atualização',
      label: 'Atualização Diária',
      desc: 'Atualizar patrimônio, saldos e posições.'
    }),
    Object.freeze({
      id: 'dailyroutine',
      page: 'dailyroutine',
      step: 2,
      shortLabel: 'Rotina',
      label: 'Rotina Diária',
      desc: 'Executar verificações operacionais.'
    }),
    Object.freeze({
      id: 'marketreading',
      page: 'marketreading',
      step: 3,
      shortLabel: 'Leitura',
      label: 'Leitura de Mercado',
      desc: 'Registrar cenário, tendências e observações.'
    }),
    Object.freeze({
      id: 'watchlist',
      page: 'watchlist',
      step: 4,
      shortLabel: 'Watchlist',
      label: 'Watchlist',
      desc: 'Revisar ativos e oportunidades.'
    }),
    Object.freeze({
      id: 'journal',
      page: 'journal',
      step: 5,
      shortLabel: 'Diário',
      label: 'Diário do Trader',
      desc: 'Registrar operações, decisões e aprendizado.'
    }),
    Object.freeze({
      id: 'habits',
      page: 'habits',
      step: 6,
      shortLabel: 'Hábitos',
      label: 'Hábitos',
      desc: 'Atualizar disciplina, rotina e bem-estar.'
    })
  ]);

  const ACTIVITY_IDS = Object.freeze(ROUTINE_ACTIVITIES.map(a => a.id));
  const ACTIVITY_BY_ID = Object.freeze(
    ROUTINE_ACTIVITIES.reduce((acc, item) => {
      acc[item.id] = item;
      return acc;
    }, {})
  );

  function getDayKey(dateInput) {
    const d = dateInput instanceof Date
      ? dateInput
      : (dateInput ? new Date(dateInput) : new Date());
    if (Number.isNaN(d.getTime())) {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function isRoutineActivity(activityId) {
    return Boolean(activityId && Object.prototype.hasOwnProperty.call(ACTIVITY_BY_ID, activityId));
  }

  function createEmptyEntry() {
    return {
      status: ROUTINE_STATUS.NOT_VISITED,
      consultedAt: null,
      updatedAt: null,
      skippedAt: null,
      visits: 0
    };
  }

  function createEmptyDayRecord(dayKey) {
    const entries = {};
    for (const id of ACTIVITY_IDS) {
      entries[id] = createEmptyEntry();
    }
    return {
      dayKey: dayKey || getDayKey(),
      entries,
      lastActivityId: null,
      updatedAt: null
    };
  }

  function normalizeEntry(raw) {
    const base = createEmptyEntry();
    if (!raw || typeof raw !== 'object') return base;
    const validStatuses = new Set(Object.values(ROUTINE_STATUS));
    base.status = validStatuses.has(raw.status) ? raw.status : ROUTINE_STATUS.NOT_VISITED;
    base.consultedAt = raw.consultedAt ? String(raw.consultedAt) : null;
    base.updatedAt = raw.updatedAt ? String(raw.updatedAt) : null;
    base.skippedAt = raw.skippedAt ? String(raw.skippedAt) : null;
    base.visits = Number.isFinite(Number(raw.visits)) && Number(raw.visits) > 0
      ? Math.floor(Number(raw.visits))
      : 0;
    return base;
  }

  function normalizeDayRecord(raw, dayKey) {
    const base = createEmptyDayRecord(dayKey || raw?.dayKey || getDayKey());
    if (!raw || typeof raw !== 'object') return base;
    const rawEntries = raw.entries && typeof raw.entries === 'object' ? raw.entries : {};
    for (const id of ACTIVITY_IDS) {
      base.entries[id] = normalizeEntry(rawEntries[id]);
    }
    base.lastActivityId = isRoutineActivity(raw.lastActivityId) ? raw.lastActivityId : null;
    base.updatedAt = raw.updatedAt ? String(raw.updatedAt) : null;
    return base;
  }

  function normalizeState(raw, currentDayKey) {
    const today = currentDayKey || getDayKey();
    const historyByDay = {};
    if (raw && typeof raw === 'object' && raw.historyByDay && typeof raw.historyByDay === 'object') {
      const keys = Object.keys(raw.historyByDay)
        .filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k))
        .sort()
        .slice(-MAX_HISTORY_DAYS);
      for (const k of keys) {
        historyByDay[k] = normalizeDayRecord(raw.historyByDay[k], k);
      }
    }
    if (!historyByDay[today]) {
      historyByDay[today] = createEmptyDayRecord(today);
    }
    return {
      version: 1,
      activeDayKey: today,
      sessionFlowActive: Boolean(raw?.sessionFlowActive),
      historyByDay
    };
  }

  function cloneState(state, dayKey) {
    const norm = normalizeState(state, dayKey || state?.activeDayKey || getDayKey());
    return {
      version: 1,
      activeDayKey: norm.activeDayKey,
      sessionFlowActive: norm.sessionFlowActive,
      historyByDay: Object.keys(norm.historyByDay).reduce((acc, k) => {
        const rec = norm.historyByDay[k];
        acc[k] = {
          dayKey: rec.dayKey,
          lastActivityId: rec.lastActivityId,
          updatedAt: rec.updatedAt,
          entries: ACTIVITY_IDS.reduce((eAcc, id) => {
            eAcc[id] = { ...rec.entries[id] };
            return eAcc;
          }, {})
        };
        return acc;
      }, {})
    };
  }

  function ensureDay(nextState, dayKey) {
    const key = dayKey || nextState.activeDayKey || getDayKey();
    if (!nextState.historyByDay[key]) {
      nextState.historyByDay[key] = createEmptyDayRecord(key);
    }
    nextState.activeDayKey = key;
    return nextState.historyByDay[key];
  }

  /**
   * Registra apenas consulta/visualização.
   * REGRA FUNDAMENTAL: nunca promove automaticamente para UPDATED e nunca duplica registros.
   */
  function markConsulted(state, activityId, dayKey, timestamp) {
    if (!isRoutineActivity(activityId)) return normalizeState(state, dayKey);
    const next = cloneState(state, dayKey);
    const day = ensureDay(next, dayKey);
    const entry = day.entries[activityId];
    const ts = timestamp || new Date().toISOString();

    if (entry.status === ROUTINE_STATUS.NOT_VISITED || entry.status === ROUTINE_STATUS.PENDING) {
      entry.status = ROUTINE_STATUS.CONSULTED;
    }
    if (!entry.consultedAt) entry.consultedAt = ts;
    entry.visits = (entry.visits || 0) + 1;
    day.lastActivityId = activityId;
    day.updatedAt = ts;
    next.sessionFlowActive = true;
    return next;
  }

  /**
   * Registra ação efetiva e salva no módulo correspondente.
   * Idempotente: múltiplas atualizações no mesmo dia preservam um único registro.
   */
  function markUpdated(state, activityId, dayKey, timestamp) {
    if (!isRoutineActivity(activityId)) return normalizeState(state, dayKey);
    const next = cloneState(state, dayKey);
    const day = ensureDay(next, dayKey);
    const entry = day.entries[activityId];
    const ts = timestamp || new Date().toISOString();

    entry.status = ROUTINE_STATUS.UPDATED;
    if (!entry.consultedAt) entry.consultedAt = ts;
    entry.updatedAt = ts;
    entry.skippedAt = null;
    day.lastActivityId = activityId;
    day.updatedAt = ts;
    return next;
  }

  /**
   * Avança/pula livremente sem exigir preenchimento, sem gerar erro e sem marcar como UPDATED.
   */
  function markSkipped(state, activityId, dayKey, timestamp) {
    if (!isRoutineActivity(activityId)) return normalizeState(state, dayKey);
    const next = cloneState(state, dayKey);
    const day = ensureDay(next, dayKey);
    const entry = day.entries[activityId];
    const ts = timestamp || new Date().toISOString();

    if (entry.status !== ROUTINE_STATUS.UPDATED) {
      entry.skippedAt = ts;
      if (entry.status === ROUTINE_STATUS.NOT_VISITED) {
        entry.status = ROUTINE_STATUS.NOT_VISITED;
      }
    }
    day.lastActivityId = activityId;
    day.updatedAt = ts;
    next.sessionFlowActive = true;
    return next;
  }

  /**
   * Define ou limpa estado informativo de pendência opcional (nunca sobrescreve UPDATED).
   */
  function setOptionalPending(state, activityId, isPending, dayKey) {
    if (!isRoutineActivity(activityId)) return normalizeState(state, dayKey);
    const next = cloneState(state, dayKey);
    const day = ensureDay(next, dayKey);
    const entry = day.entries[activityId];
    if (entry.status === ROUTINE_STATUS.UPDATED) return next;
    if (isPending && entry.status === ROUTINE_STATUS.NOT_VISITED) {
      entry.status = ROUTINE_STATUS.PENDING;
    } else if (!isPending && entry.status === ROUTINE_STATUS.PENDING) {
      entry.status = ROUTINE_STATUS.NOT_VISITED;
    }
    return next;
  }

  function getDayRecord(state, dayKey) {
    const key = dayKey || state?.activeDayKey || getDayKey();
    const norm = normalizeState(state, key);
    return norm.historyByDay[key];
  }

  /**
   * Calcula progresso puramente informativo separando CONSULTED de UPDATED.
   */
  function computeProgress(dayRecord) {
    const rec = normalizeDayRecord(dayRecord);
    let updatedCount = 0;
    let consultedCount = 0;
    let notVisitedCount = 0;
    let pendingCount = 0;

    for (const id of ACTIVITY_IDS) {
      const st = rec.entries[id].status;
      if (st === ROUTINE_STATUS.UPDATED) updatedCount++;
      else if (st === ROUTINE_STATUS.CONSULTED) consultedCount++;
      else if (st === ROUTINE_STATUS.PENDING) pendingCount++;
      else notVisitedCount++;
    }

    const totalCount = ACTIVITY_IDS.length;
    const percent = totalCount > 0 ? Math.round((updatedCount / totalCount) * 100) : 0;

    return {
      updatedCount,
      consultedCount,
      pendingCount,
      notVisitedCount,
      totalCount,
      percent,
      isInformational: true,
      blocksNavigation: false
    };
  }

  /**
   * Retorna vizinhos da sequência sugerida para Anterior / Pular / Próxima.
   */
  function getNeighbors(activityId) {
    const idx = ROUTINE_ACTIVITIES.findIndex(a => a.id === activityId);
    if (idx < 0) return null;
    return {
      index: idx,
      step: idx + 1,
      total: ROUTINE_ACTIVITIES.length,
      current: ROUTINE_ACTIVITIES[idx],
      prev: idx > 0 ? ROUTINE_ACTIVITIES[idx - 1] : null,
      next: idx < ROUTINE_ACTIVITIES.length - 1 ? ROUTINE_ACTIVITIES[idx + 1] : null
    };
  }

  function getStatusLabel(status) {
    return STATUS_LABELS[status] || STATUS_LABELS.NOT_VISITED;
  }

  return {
    STORAGE_KEY,
    ROUTINE_STATUS,
    STATUS_LABELS,
    ROUTINE_ACTIVITIES,
    ACTIVITY_IDS,
    ACTIVITY_BY_ID,
    getDayKey,
    isRoutineActivity,
    createEmptyDayRecord,
    normalizeState,
    markConsulted,
    markUpdated,
    markSkipped,
    setOptionalPending,
    getDayRecord,
    computeProgress,
    getNeighbors,
    getStatusLabel
  };
});
