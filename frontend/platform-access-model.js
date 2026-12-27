(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PlatformAccessModel = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TIMEZONE = 'America/Sao_Paulo';

  const DEFAULT_PREFERENCES = Object.freeze({
    targetAppName: 'Profit Trader · Nelógica',
    targetExecutable: 'Profit.exe',
    countOpenings: true,
    trackDuration: true,
    monitorEnabled: true,
    trackMinimize: true,
    trackMaximize: true,
    trackWindowEvents: true
  });

  const MONITORED_EVENTS = Object.freeze([
    Object.freeze({
      key: 'countOpenings',
      title: 'Aberturas do Profit Trader',
      description: 'Registra cada início real do aplicativo.'
    }),
    Object.freeze({
      key: 'trackDuration',
      title: 'Duração de uso',
      description: 'Registra início, fim e tempo de cada sessão.'
    }),
    Object.freeze({
      key: 'trackMinimize',
      title: 'Minimizar e restaurar',
      description: 'Registra as alterações entre janela minimizada e visível.'
    }),
    Object.freeze({
      key: 'trackMaximize',
      title: 'Maximizar e restaurar tamanho',
      description: 'Registra mudanças no estado de exibição da janela.'
    })
  ]);

  const HELP_STEPS = Object.freeze([
    'Abrir o Gerenciador de Tarefas do Windows (Ctrl + Shift + Esc).',
    'Acessar a aba Detalhes.',
    'Localizar o executável do Profit Trader (ou XP Trader).',
    'Copiar o valor exato da coluna Nome — por exemplo, profitchart.exe.',
    'Informar o nome no campo Executável no Windows e ativar o monitor local.'
  ]);

  const MONITOR_STATES = Object.freeze({
    ACTIVE: 'active',
    WAITING_APP: 'waiting_app',
    INACTIVE: 'inactive',
    NO_COMMUNICATION: 'no_communication',
    ERROR: 'error'
  });

  function toValidDate(value) {
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : value;
    }
    if (value === null || value === undefined || value === '') return null;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function getDayKey(value) {
    const date = toValidDate(value);
    if (!date) return '';
    return new Intl.DateTimeFormat('sv-SE', { timeZone: TIMEZONE }).format(date);
  }

  function shiftDayKey(dayKey, offsetDays) {
    const parts = String(dayKey || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
    const utcNoon = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
    utcNoon.setUTCDate(utcNoon.getUTCDate() + Number(offsetDays || 0));
    return getDayKey(utcNoon);
  }

  function dayKeyToNoonDate(dayKey) {
    const parts = String(dayKey || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 15, 0, 0));
  }

  function formatNumberBR(value, decimals = 1) {
    const num = Number(value);
    const safeNum = Number.isFinite(num) ? num : 0;
    return new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(safeNum);
  }

  function formatIntegerBR(value) {
    const num = Number(value);
    const safeNum = Number.isFinite(num) ? Math.round(num) : 0;
    return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(safeNum);
  }

  /**
   * Preserves the exact original accessDuration(seconds) formatting used in the KPIs:
   * hours ? `${hours}h ${String(minutes).padStart(2, '0')}min` : `${minutes}min`
   */
  function formatDuration(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    return hours ? `${hours}h ${String(minutes).padStart(2, '0')}min` : `${minutes}min`;
  }

  /**
   * Preserves sub-minute precision for tooltips and session details without inventing values.
   */
  function formatDurationPrecise(seconds) {
    const total = Math.max(0, Math.round(Number(seconds) || 0));
    if (total === 0) return '0min';
    if (total < 60) return `${total}s`;
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remSec = total % 60;
    if (hours > 0) {
      return `${hours}h ${String(minutes).padStart(2, '0')}min`;
    }
    return remSec > 0 && minutes < 10 ? `${minutes}min ${String(remSec).padStart(2, '0')}s` : `${minutes}min`;
  }

  function formatAxisDuration(seconds) {
    const total = Math.max(0, Math.round(Number(seconds) || 0));
    if (total === 0) return '0';
    if (total < 60) return `${total}s`;
    const hours = total / 3600;
    if (total >= 3600) {
      const wholeHours = Math.floor(total / 3600);
      const mins = Math.round((total % 3600) / 60);
      if (mins === 0) return `${wholeHours}h`;
      if (mins === 30) return `${wholeHours}h30`;
      return `${formatNumberBR(hours, 1)}h`;
    }
    return `${Math.round(total / 60)}min`;
  }

  function formatTimeBR(value) {
    const date = toValidDate(value);
    if (!date) return '—';
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIMEZONE,
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  function formatDateShortBR(value) {
    const date = toValidDate(value);
    if (!date) return '—';
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIMEZONE,
      day: '2-digit',
      month: '2-digit'
    }).format(date);
  }

  function formatDateFullBR(dayKeyOrDate) {
    const date = typeof dayKeyOrDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dayKeyOrDate)
      ? dayKeyToNoonDate(dayKeyOrDate)
      : toValidDate(dayKeyOrDate);
    if (!date) return '—';
    const raw = new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIMEZONE,
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    }).format(date);
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  function formatWeekdayShortBR(dayKey) {
    const date = dayKeyToNoonDate(dayKey);
    if (!date) return '';
    const raw = new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIMEZONE,
      weekday: 'short'
    }).format(date).replace(/\.$/, '');
    return raw.charAt(0).toUpperCase() + raw.slice(1, 3);
  }

  function formatDayMonthShortBR(dayKey) {
    const date = dayKeyToNoonDate(dayKey);
    if (!date) return '';
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIMEZONE,
      day: '2-digit',
      month: '2-digit'
    }).format(date);
  }

  function formatLastAccess(value) {
    const date = toValidDate(value);
    if (!date) {
      return {
        hasValue: false,
        dateLabel: '—',
        timeLabel: '',
        combined: '—'
      };
    }
    const dateLabel = new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIMEZONE,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(date);
    const shortDateLabel = formatDateShortBR(date);
    const timeLabel = formatTimeBR(date);
    const combined = new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit'
    }).format(date);
    return {
      hasValue: true,
      dateLabel,
      shortDateLabel,
      timeLabel,
      combined
    };
  }

  function normalizePreferences(value) {
    const src = value && typeof value === 'object' ? value : {};
    return {
      targetAppName: String(src.targetAppName || DEFAULT_PREFERENCES.targetAppName).trim().slice(0, 80) || DEFAULT_PREFERENCES.targetAppName,
      targetExecutable: String(src.targetExecutable || DEFAULT_PREFERENCES.targetExecutable).trim().slice(0, 160) || DEFAULT_PREFERENCES.targetExecutable,
      countOpenings: src.countOpenings !== false,
      trackDuration: src.trackDuration !== false,
      monitorEnabled: src.monitorEnabled !== false,
      trackMinimize: src.trackMinimize !== false,
      trackMaximize: src.trackMaximize !== false,
      trackWindowEvents: src.trackWindowEvents !== false
    };
  }

  /**
   * Mirrors backend/src/profit-monitor.js executableBase validation without modifying backend rules.
   */
  function validateExecutableName(value) {
    const raw = String(value || '').trim();
    if (!raw) {
      return { valid: false, error: 'Informe o nome do executável no Windows (ex: profitchart.exe).' };
    }
    if (raw.length > 160) {
      return { valid: false, error: 'O nome do executável excede o limite de 160 caracteres.' };
    }
    const base = raw.split(/[\\/]/).pop().replace(/\.exe$/i, '');
    if (!base || !/^[a-z0-9 ._-]+$/i.test(base)) {
      return { valid: false, error: 'Executável inválido. Utilize apenas letras, números, espaços, ponto, hífen ou sublinhado.' };
    }
    return { valid: true, normalized: raw, baseName: base };
  }

  /**
   * Computes the 4 main KPIs preserving the EXACT original formulas and units:
   * - openingsToday: count of sessions whose São Paulo day key equals today
   * - durationTodaySeconds: sum of durationSeconds of today's sessions
   * - lastAccess: most recent session (sessions[0], preserving backend DESC order)
   * - dailyAverage: sessions.length / Math.min(7, distinctActiveDaysCount) (exact original formula!)
   */
  function computeSummaryMetrics(sessionsInput, nowInput) {
    const sessions = Array.isArray(sessionsInput) ? sessionsInput : [];
    const now = toValidDate(nowInput) || new Date();
    const todayKey = getDayKey(now);

    const todaySessions = [];
    let todayDurationSeconds = 0;
    const byDay = new Map();

    for (let i = 0; i < sessions.length; i += 1) {
      const session = sessions[i];
      if (!session || !session.openedAt) continue;
      const key = getDayKey(session.openedAt);
      if (!key) continue;
      const duration = Math.max(0, Number(session.durationSeconds) || 0);

      if (key === todayKey) {
        todaySessions.push(session);
        todayDurationSeconds += duration;
      }

      const existing = byDay.get(key) || { dayKey: key, openedAt: session.openedAt, count: 0, durationSeconds: 0 };
      existing.count += 1;
      existing.durationSeconds += duration;
      byDay.set(key, existing);
    }

    const activeDaysSlice = [...byDay.values()].slice(0, 7);
    const dailyAverage = activeDaysSlice.length ? sessions.length / activeDaysSlice.length : 0;
    const lastSession = sessions[0] || null;
    const lastAccess = formatLastAccess(lastSession?.openedAt || null);

    return {
      todayKey,
      totalSessionsPeriod: sessions.length,
      openingsToday: todaySessions.length,
      openingsTodayFormatted: formatIntegerBR(todaySessions.length),
      durationTodaySeconds: todayDurationSeconds,
      durationTodayFormatted: formatDuration(todayDurationSeconds),
      durationTodayPrecise: formatDurationPrecise(todayDurationSeconds),
      lastAccess,
      dailyAverage,
      dailyAverageFormatted: formatNumberBR(dailyAverage, 1),
      activeDaysInFormula: activeDaysSlice.length
    };
  }

  function computeNiceScaleMax(maxSeconds) {
    const raw = Math.max(0, Number(maxSeconds) || 0);
    if (raw <= 0) {
      return { maxSeconds: 3600, ticks: [0, 900, 1800, 2700, 3600] };
    }
    const candidates = [
      60, 120, 300, 600, 900, 1200, 1800, 2400, 3600,
      5400, 7200, 10800, 14400, 18000, 21600, 28800, 36000, 43200, 57600, 72000, 86400
    ];
    let niceMax = candidates.find((step) => step >= raw);
    if (!niceMax) {
      const hourStep = Math.ceil(raw / 3600 / 4) * 4 * 3600;
      niceMax = hourStep;
    }
    const step = niceMax / 4;
    return {
      maxSeconds: niceMax,
      ticks: [0, step, step * 2, step * 3, niceMax]
    };
  }

  /**
   * Builds the chronological 7-day usage dataset ending today (America/Sao_Paulo).
   * Never fabricates data: days with no sessions have openings=0, durationSeconds=0, sessions=[].
   */
  function buildWeeklyUsageSeries(sessionsInput, nowInput) {
    const sessions = Array.isArray(sessionsInput) ? sessionsInput : [];
    const now = toValidDate(nowInput) || new Date();
    const todayKey = getDayKey(now);

    const dayBuckets = new Map();
    const orderedKeys = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const key = shiftDayKey(todayKey, offset);
      orderedKeys.push(key);
      dayBuckets.set(key, {
        dayKey: key,
        axisDay: formatDayMonthShortBR(key),
        axisWeekday: formatWeekdayShortBR(key),
        fullDateLabel: formatDateFullBR(key),
        isToday: offset === 0,
        openings: 0,
        durationSeconds: 0,
        sessions: []
      });
    }

    for (let i = 0; i < sessions.length; i += 1) {
      const session = sessions[i];
      if (!session || !session.openedAt) continue;
      const key = getDayKey(session.openedAt);
      const bucket = dayBuckets.get(key);
      if (!bucket) continue;
      const duration = Math.max(0, Number(session.durationSeconds) || 0);
      bucket.openings += 1;
      bucket.durationSeconds += duration;
      bucket.sessions.push({
        sessionId: session.sessionId || `session-${i}`,
        openedAt: session.openedAt,
        closedAt: session.closedAt || null,
        lastSeenAt: session.lastSeenAt || null,
        appVersion: session.appVersion || null,
        durationSeconds: duration,
        durationFormatted: formatDurationPrecise(duration),
        openedTimeLabel: formatTimeBR(session.openedAt),
        closedTimeLabel: session.closedAt ? formatTimeBR(session.closedAt) : null,
        isOngoing: !session.closedAt
      });
    }

    let maxDurationSeconds = 0;
    let totalWeekDurationSeconds = 0;
    let totalWeekOpenings = 0;
    let activeDaysCount = 0;

    const days = orderedKeys.map((key) => {
      const bucket = dayBuckets.get(key);
      if (bucket.durationSeconds > maxDurationSeconds) {
        maxDurationSeconds = bucket.durationSeconds;
      }
      totalWeekDurationSeconds += bucket.durationSeconds;
      totalWeekOpenings += bucket.openings;
      if (bucket.openings > 0) activeDaysCount += 1;

      // Sort day's sessions newest first for quick reading
      bucket.sessions.sort((a, b) => {
        const ta = toValidDate(a.openedAt)?.getTime() || 0;
        const tb = toValidDate(b.openedAt)?.getTime() || 0;
        return tb - ta;
      });

      return {
        ...bucket,
        durationFormatted: formatDuration(bucket.durationSeconds),
        durationPrecise: formatDurationPrecise(bucket.durationSeconds)
      };
    });

    const scale = computeNiceScaleMax(maxDurationSeconds);
    const hasWeekActivity = totalWeekOpenings > 0;

    // Default selected day: today if active, otherwise most recent active day in the 7-day window, otherwise today
    let defaultSelectedDayKey = todayKey;
    if (hasWeekActivity) {
      const todayBucket = days[days.length - 1];
      if (todayBucket && todayBucket.openings > 0) {
        defaultSelectedDayKey = todayBucket.dayKey;
      } else {
        for (let i = days.length - 1; i >= 0; i -= 1) {
          if (days[i].openings > 0) {
            defaultSelectedDayKey = days[i].dayKey;
            break;
          }
        }
      }
    }

    return {
      todayKey,
      days,
      maxDurationSeconds,
      scaleMaxSeconds: scale.maxSeconds,
      yTicks: scale.ticks.map((sec) => ({
        seconds: sec,
        label: formatAxisDuration(sec)
      })),
      totalWeekDurationSeconds,
      totalWeekDurationFormatted: formatDuration(totalWeekDurationSeconds),
      totalWeekDurationPrecise: formatDurationPrecise(totalWeekDurationSeconds),
      totalWeekOpenings,
      activeDaysCount,
      hasWeekActivity,
      hasAnySessions: sessions.length > 0,
      defaultSelectedDayKey
    };
  }

  function formatWindowStateLabel(windowState) {
    if (!windowState) return null;
    const map = {
      normal: 'Janela visível (normal)',
      minimized: 'Janela minimizada',
      maximized: 'Janela maximizada'
    };
    return map[String(windowState).toLowerCase()] || String(windowState);
  }

  /**
   * Resolves the exact operational state of the Windows local monitor from real backend status.
   * Never conflates monitor active with Profit Trader actually running.
   */
  function resolveMonitorState(input) {
    const { monitor, communicationError, lastCommunicationAt, targetExecutable } = input || {};
    const lastCommFormatted = lastCommunicationAt ? formatLastAccess(lastCommunicationAt) : null;

    if (communicationError) {
      const errorMessage = typeof communicationError === 'string'
        ? communicationError
        : (communicationError.message || 'Falha de comunicação com o servidor local.');
      return {
        code: MONITOR_STATES.NO_COMMUNICATION,
        badge: 'SEM COMUNICAÇÃO',
        tone: 'error',
        isMonitorEnabled: Boolean(monitor?.active),
        isProfitRunning: false,
        headline: 'Não foi possível estabelecer comunicação com o monitor local.',
        description: 'Verifique se o serviço local do Healthy Trend Trader está em execução neste computador e tente atualizar o status.',
        errorMessage,
        lastCommunicationLabel: lastCommFormatted?.hasValue
          ? `${lastCommFormatted.dateLabel} às ${lastCommFormatted.timeLabel}`
          : null,
        windowStateLabel: null,
        executable: monitor?.executable || targetExecutable || null,
        canToggle: true,
        actionLabel: monitor?.active ? 'Desativar monitor local' : 'Ativar monitor local'
      };
    }

    if (monitor && monitor.error) {
      return {
        code: MONITOR_STATES.ERROR,
        badge: 'ERRO',
        tone: 'error',
        isMonitorEnabled: Boolean(monitor.active),
        isProfitRunning: Boolean(monitor.profitRunning),
        headline: 'Ocorreu uma falha identificada no monitor local.',
        description: String(monitor.error),
        errorMessage: String(monitor.error),
        lastCommunicationLabel: lastCommFormatted?.hasValue
          ? `${lastCommFormatted.dateLabel} às ${lastCommFormatted.timeLabel}`
          : null,
        windowStateLabel: formatWindowStateLabel(monitor.windowState),
        executable: monitor.executable || targetExecutable || null,
        canToggle: true,
        actionLabel: monitor.active ? 'Desativar monitor local' : 'Ativar monitor local'
      };
    }

    if (monitor && monitor.active && monitor.profitRunning) {
      return {
        code: MONITOR_STATES.ACTIVE,
        badge: 'ATIVO',
        tone: 'good',
        isMonitorEnabled: true,
        isProfitRunning: true,
        headline: 'Profit Trader detectado e em monitoramento.',
        description: 'O monitor local está ativo e registrando a sessão atual do aplicativo configurado.',
        errorMessage: null,
        lastCommunicationLabel: lastCommFormatted?.hasValue
          ? `${lastCommFormatted.dateLabel} às ${lastCommFormatted.timeLabel}`
          : null,
        windowStateLabel: formatWindowStateLabel(monitor.windowState),
        executable: monitor.executable || targetExecutable || null,
        canToggle: true,
        actionLabel: 'Desativar monitor local'
      };
    }

    if (monitor && monitor.active && !monitor.profitRunning) {
      return {
        code: MONITOR_STATES.WAITING_APP,
        badge: 'AGUARDANDO APLICATIVO',
        tone: 'gold',
        isMonitorEnabled: true,
        isProfitRunning: false,
        headline: 'Aguardando abertura do Profit Trader.',
        description: 'Monitor ativo — aguardando o Profit Trader iniciar neste computador para registrar sessões.',
        errorMessage: null,
        lastCommunicationLabel: lastCommFormatted?.hasValue
          ? `${lastCommFormatted.dateLabel} às ${lastCommFormatted.timeLabel}`
          : null,
        windowStateLabel: null,
        executable: monitor.executable || targetExecutable || null,
        canToggle: true,
        actionLabel: 'Desativar monitor local'
      };
    }

    return {
      code: MONITOR_STATES.INACTIVE,
      badge: 'INATIVO',
      tone: 'muted',
      isMonitorEnabled: false,
      isProfitRunning: false,
      headline: 'Monitor local desativado.',
      description: 'Ative o monitor local para observar o executável configurado e registrar o histórico automaticamente.',
      errorMessage: null,
      lastCommunicationLabel: lastCommFormatted?.hasValue
        ? `${lastCommFormatted.dateLabel} às ${lastCommFormatted.timeLabel}`
        : null,
      windowStateLabel: null,
      executable: targetExecutable || null,
      canToggle: true,
      actionLabel: 'Ativar monitor local'
    };
  }

  return {
    TIMEZONE,
    DEFAULT_PREFERENCES,
    MONITORED_EVENTS,
    HELP_STEPS,
    MONITOR_STATES,
    getDayKey,
    shiftDayKey,
    formatNumberBR,
    formatIntegerBR,
    formatDuration,
    formatDurationPrecise,
    formatAxisDuration,
    formatTimeBR,
    formatDateShortBR,
    formatDateFullBR,
    formatLastAccess,
    normalizePreferences,
    validateExecutableName,
    computeSummaryMetrics,
    computeNiceScaleMax,
    buildWeeklyUsageSeries,
    resolveMonitorState
  };
});
