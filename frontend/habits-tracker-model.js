((globalScope) => {
  const PRIMARY_CATEGORIES = Object.freeze([
    'health',
    'mind',
    'finance',
    'relationships',
    'personal_dev',
    'other'
  ]);

  const CATEGORIES = Object.freeze({
    health: { pt: 'Saúde', en: 'Health', icon: 'heart-pulse' },
    mind: { pt: 'Mental', en: 'Mental', icon: 'brain' },
    finance: { pt: 'Finanças', en: 'Finance', icon: 'wallet' },
    relationships: { pt: 'Relacionamentos', en: 'Relationships', icon: 'users' },
    personal_dev: { pt: 'Desenvolvimento pessoal', en: 'Personal development', icon: 'sparkles' },
    other: { pt: 'Outros', en: 'Other', icon: 'circle-dot' },
    // Categorias legadas preservadas integralmente
    exercise: { pt: 'Exercício', en: 'Exercise', icon: 'activity' },
    sleep: { pt: 'Sono', en: 'Sleep', icon: 'moon' },
    food: { pt: 'Alimentação', en: 'Nutrition', icon: 'utensils' },
    study: { pt: 'Estudos', en: 'Study', icon: 'book' },
    fun: { pt: 'Diversão', en: 'Fun', icon: 'smile' },
    process: { pt: 'Processo', en: 'Process', icon: 'compass' }
  });

  const WEEKDAYS_LIST = Object.freeze([1, 2, 3, 4, 5]);
  const WEEKDAY_LABELS_PT = Object.freeze(['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']);
  const WEEKDAY_LABELS_EN = Object.freeze(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  const VALID_FREQUENCIES = new Set(['daily', 'weekdays', 'custom_days']);
  const VALID_STATUSES = new Set(['done', 'skipped', 'ignored', '']);

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function localDateKey(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function isValidDateKey(value) {
    const str = String(value || '').trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    const [y, m, d] = str.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function normalizeDateKey(value) {
    if (!value) return null;
    if (value instanceof Date) return localDateKey(value);
    const slice = String(value).trim().slice(0, 10);
    return isValidDateKey(slice) ? slice : null;
  }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function dateKeyForDay(year, monthIndex, day) {
    return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
  }

  function dayOfWeekForDateKey(dateKey) {
    const [y, m, d] = dateKey.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0).getDay();
  }

  function normalizeFrequencyDays(days, frequencyType) {
    if (frequencyType === 'daily') return null;
    if (frequencyType === 'weekdays') return [...WEEKDAYS_LIST];
    if (!Array.isArray(days)) return [...WEEKDAYS_LIST];
    const clean = [...new Set(
      days
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
    )].sort((a, b) => a - b);
    return clean.length > 0 ? clean : [...WEEKDAYS_LIST];
  }

  function normalizeFrequencyConfig(frequencyType, frequencyDays) {
    const rawType = String(frequencyType || 'daily').trim().toLowerCase();
    const type = VALID_FREQUENCIES.has(rawType) ? rawType : 'daily';
    return {
      frequencyType: type,
      frequencyDays: normalizeFrequencyDays(frequencyDays, type)
    };
  }

  function normalizeFrequencyHistory(habit) {
    const startDate = normalizeDateKey(habit?.startDate || habit?.start_date || habit?.createdAt || habit?.created_at) || '1970-01-01';
    const current = normalizeFrequencyConfig(
      habit?.frequencyType || habit?.frequency_type || 'daily',
      habit?.frequencyDays ?? habit?.frequency_days
    );
    const rawHistory = Array.isArray(habit?.frequencyHistory)
      ? habit.frequencyHistory
      : Array.isArray(habit?.frequency_history)
        ? habit.frequency_history
        : [];
    const cleaned = rawHistory
      .map((entry) => {
        const effectiveFrom = normalizeDateKey(entry?.effectiveFrom || entry?.effective_from);
        if (!effectiveFrom) return null;
        const cfg = normalizeFrequencyConfig(
          entry?.frequencyType || entry?.frequency_type || 'daily',
          entry?.frequencyDays ?? entry?.frequency_days
        );
        return {
          effectiveFrom,
          frequencyType: cfg.frequencyType,
          frequencyDays: cfg.frequencyDays
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));

    if (!cleaned.length) {
      return [{ effectiveFrom: startDate, ...current }];
    }
    return cleaned;
  }

  function effectiveFrequencyForDate(habit, dateKey) {
    const history = normalizeFrequencyHistory(habit);
    let chosen = history[0];
    for (const entry of history) {
      if (entry.effectiveFrom <= dateKey) chosen = entry;
      else break;
    }
    return chosen;
  }

  function isScheduledOnDate(habit, dateKey) {
    const freq = effectiveFrequencyForDate(habit, dateKey);
    if (!freq || freq.frequencyType === 'daily') return true;
    const dow = dayOfWeekForDateKey(dateKey);
    const allowed = Array.isArray(freq.frequencyDays) ? freq.frequencyDays : WEEKDAYS_LIST;
    return allowed.includes(dow);
  }

  function appendFrequencyHistory(existingHistory, effectiveFrom, nextType, nextDays) {
    const dateKey = normalizeDateKey(effectiveFrom) || localDateKey(new Date());
    const cfg = normalizeFrequencyConfig(nextType, nextDays);
    const base = Array.isArray(existingHistory)
      ? existingHistory
        .map((entry) => {
          const eff = normalizeDateKey(entry?.effectiveFrom || entry?.effective_from);
          if (!eff) return null;
          const c = normalizeFrequencyConfig(entry?.frequencyType || entry?.frequency_type, entry?.frequencyDays ?? entry?.frequency_days);
          return { effectiveFrom: eff, ...c };
        })
        .filter(Boolean)
      : [];
    const filtered = base.filter((entry) => entry.effectiveFrom !== dateKey);
    filtered.push({ effectiveFrom: dateKey, ...cfg });
    filtered.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
    return filtered;
  }

  function formatFrequencyLabel(habit, lang) {
    const freq = normalizeFrequencyConfig(
      habit?.frequencyType || habit?.frequency_type || 'daily',
      habit?.frequencyDays ?? habit?.frequency_days
    );
    const isEn = lang === 'en-US';
    if (freq.frequencyType === 'daily') return isEn ? 'Every day' : 'Todos os dias';
    if (freq.frequencyType === 'weekdays') return isEn ? 'Mon–Fri' : 'Seg a Sex';
    const labels = isEn ? WEEKDAY_LABELS_EN : WEEKDAY_LABELS_PT;
    return (freq.frequencyDays || []).map((d) => labels[d]).join(', ');
  }

  function normalizeHabit(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const startDate = normalizeDateKey(raw.startDate || raw.start_date || raw.createdAt || raw.created_at) || '1970-01-01';
    const archivedAt = normalizeDateKey(raw.archivedAt || raw.archived_at);
    const freq = normalizeFrequencyConfig(raw.frequencyType || raw.frequency_type, raw.frequencyDays ?? raw.frequency_days);
    return {
      id: String(raw.id),
      name: String(raw.name || ''),
      category: String(raw.category || 'other'),
      startDate,
      archivedAt,
      frequencyType: freq.frequencyType,
      frequencyDays: freq.frequencyDays,
      frequencyHistory: normalizeFrequencyHistory({ ...raw, startDate, ...freq })
    };
  }

  function getRecordStatus(records, habitId, dateKey) {
    if (!records || typeof records !== 'object') return '';
    const raw = records[`${dateKey}:${habitId}`];
    if (raw === 'done' || raw === 'skipped' || raw === 'ignored') return raw;
    return '';
  }

  function hasRecordsInMonth(records, habitId, year, monthIndex) {
    if (!records || typeof records !== 'object') return false;
    const prefix = `${year}-${pad2(monthIndex + 1)}-`;
    const suffix = `:${habitId}`;
    for (const key of Object.keys(records)) {
      if (key.startsWith(prefix) && key.endsWith(suffix)) return true;
    }
    return false;
  }

  function isHabitActiveInMonth(habit, year, monthIndex) {
    const h = normalizeHabit(habit);
    if (!h) return false;
    const firstDay = dateKeyForDay(year, monthIndex, 1);
    const lastDay = dateKeyForDay(year, monthIndex, daysInMonth(year, monthIndex));
    if (h.startDate > lastDay) return false;
    if (h.archivedAt && h.archivedAt <= firstDay) return false;
    return true;
  }

  function isHabitVisibleInMonth(habit, year, monthIndex, records) {
    const h = normalizeHabit(habit);
    if (!h) return false;
    if (isHabitActiveInMonth(h, year, monthIndex)) return true;
    return hasRecordsInMonth(records, h.id, year, monthIndex);
  }

  function evaluateCell(habit, dateKey, context) {
    const h = normalizeHabit(habit);
    const todayKey = context?.todayKey || localDateKey(new Date());
    const records = context?.records || {};
    const ignoredDays = context?.ignoredDays || {};
    const rawStatus = getRecordStatus(records, h.id, dateKey);
    const isFuture = dateKey > todayKey;
    const isBeforeStart = dateKey < h.startDate;
    const isArchived = Boolean(h.archivedAt && dateKey >= h.archivedAt);
    const isOffSchedule = !isBeforeStart && !isArchived && !isScheduledOnDate(h, dateKey);
    const isGlobalIgnored = Boolean(ignoredDays[dateKey]);
    const isCellIgnored = rawStatus === 'ignored';
    const isIgnored = isGlobalIgnored || isCellIgnored;

    const scheduledOpportunity = !isFuture && !isBeforeStart && !isArchived && !isOffSchedule;
    const eligible = scheduledOpportunity && !isIgnored;

    let displayState = 'unrecorded';
    if (isIgnored) displayState = 'ignored';
    else if (rawStatus === 'done') displayState = 'done';
    else if (rawStatus === 'skipped') displayState = 'skipped';
    else if (isFuture) displayState = 'future';
    else if (isBeforeStart || isArchived || isOffSchedule) displayState = 'unavailable';

    return {
      dateKey,
      rawStatus,
      displayState,
      isFuture,
      isBeforeStart,
      isArchived,
      isOffSchedule,
      isGlobalIgnored,
      isCellIgnored,
      isIgnored,
      scheduledOpportunity,
      eligible
    };
  }

  /**
   * Computes monthly metrics according to the official formula:
   * Consistência (%) = C / (C + N + S) × 100
   * - C: eligible opportunities marked 'done'
   * - N: eligible opportunities marked 'skipped'
   * - S: eligible opportunities with no record ('')
   * - I: scheduled opportunities explicitly ignored (global or per-cell) -> excluded from denominator
   * - Future dates, dates before start_date, dates >= archived_at, and off-schedule days are excluded.
   */
  function computeMonthMetrics(state, year, monthIndex, todayKey) {
    const safeToday = normalizeDateKey(todayKey) || localDateKey(new Date());
    const safeState = state && typeof state === 'object' ? state : {};
    const records = safeState.records && typeof safeState.records === 'object' ? safeState.records : {};
    const ignoredDays = safeState.ignoredDays && typeof safeState.ignoredDays === 'object' ? safeState.ignoredDays : {};
    const allHabits = (Array.isArray(safeState.habits) ? safeState.habits : [])
      .map(normalizeHabit)
      .filter(Boolean);

    const totalDays = daysInMonth(year, monthIndex);
    const context = { todayKey: safeToday, records, ignoredDays };

    let completed = 0; // C
    let missed = 0; // N
    let unrecorded = 0; // S
    let ignored = 0; // I
    let completedCheckinsTotal = 0; // all 'done' in this month with date <= todayKey
    let activeHabitsCount = 0;
    const visibleHabits = [];
    const perHabit = {};

    for (const habit of allHabits) {
      const activeInMonth = isHabitActiveInMonth(habit, year, monthIndex);
      const visible = activeInMonth || hasRecordsInMonth(records, habit.id, year, monthIndex);
      if (!visible) continue;
      visibleHabits.push(habit);
      if (activeInMonth) activeHabitsCount += 1;

      const hStats = { C: 0, N: 0, S: 0, I: 0, completedCheckins: 0 };
      for (let day = 1; day <= totalDays; day += 1) {
        const key = dateKeyForDay(year, monthIndex, day);
        const cell = evaluateCell(habit, key, context);
        if (!cell.isFuture && !cell.isIgnored && cell.rawStatus === 'done') {
          completedCheckinsTotal += 1;
          hStats.completedCheckins += 1;
        }
        if (cell.scheduledOpportunity) {
          if (cell.isIgnored) {
            ignored += 1;
            hStats.I += 1;
          } else if (cell.rawStatus === 'done') {
            completed += 1;
            hStats.C += 1;
          } else if (cell.rawStatus === 'skipped') {
            missed += 1;
            hStats.N += 1;
          } else {
            unrecorded += 1;
            hStats.S += 1;
          }
        }
      }
      const hDenom = hStats.C + hStats.N + hStats.S;
      hStats.eligibleTotal = hDenom;
      hStats.consistencyRate = hDenom > 0 ? (hStats.C / hDenom) * 100 : null;
      perHabit[habit.id] = hStats;
    }

    const eligibleTotal = completed + missed + unrecorded;
    const consistencyRate = eligibleTotal > 0 ? (completed / eligibleTotal) * 100 : null;
    const consistencyDisplayPct = consistencyRate !== null ? Math.round(consistencyRate) : null;

    return {
      year,
      monthIndex,
      daysInMonth: totalDays,
      todayKey: safeToday,
      completed,
      missed,
      unrecorded,
      ignored,
      eligibleTotal,
      hasScheduledOpportunities: eligibleTotal + ignored > 0,
      consistencyRate,
      consistencyDisplayPct,
      completedCheckinsTotal,
      activeHabitsCount,
      visibleHabits,
      perHabit
    };
  }

  function getHabitHistorySummary(habit, records, ignoredDays, todayKey) {
    const h = normalizeHabit(habit);
    if (!h) return { totalDone: 0, totalSkipped: 0, totalIgnored: 0, consistencyPct: null, lastDoneDate: null };
    const safeToday = normalizeDateKey(todayKey) || localDateKey(new Date());
    const safeRecords = records && typeof records === 'object' ? records : {};
    const safeIgnored = ignoredDays && typeof ignoredDays === 'object' ? ignoredDays : {};
    const suffix = `:${h.id}`;
    let totalDone = 0;
    let totalSkipped = 0;
    let totalIgnored = 0;
    let lastDoneDate = null;

    for (const [key, status] of Object.entries(safeRecords)) {
      if (!key.endsWith(suffix)) continue;
      const d = key.slice(0, 10);
      if (d > safeToday) continue;
      if (safeIgnored[d] || status === 'ignored') {
        totalIgnored += 1;
      } else if (status === 'done') {
        totalDone += 1;
        if (!lastDoneDate || d > lastDoneDate) lastDoneDate = d;
      } else if (status === 'skipped') {
        totalSkipped += 1;
      }
    }

    const denom = totalDone + totalSkipped;
    return {
      totalDone,
      totalSkipped,
      totalIgnored,
      consistencyPct: denom > 0 ? Math.round((totalDone / denom) * 100) : null,
      lastDoneDate
    };
  }

  const api = {
    PRIMARY_CATEGORIES,
    CATEGORIES,
    WEEKDAYS_LIST,
    WEEKDAY_LABELS_PT,
    WEEKDAY_LABELS_EN,
    VALID_STATUSES,
    localDateKey,
    isValidDateKey,
    normalizeDateKey,
    daysInMonth,
    dateKeyForDay,
    dayOfWeekForDateKey,
    normalizeFrequencyConfig,
    normalizeFrequencyHistory,
    effectiveFrequencyForDate,
    isScheduledOnDate,
    appendFrequencyHistory,
    formatFrequencyLabel,
    normalizeHabit,
    getRecordStatus,
    isHabitActiveInMonth,
    isHabitVisibleInMonth,
    evaluateCell,
    computeMonthMetrics,
    getHabitHistorySummary
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (globalScope) {
    globalScope.HabitsTrackerModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
