const database = require('./database');
const model = require('../../frontend/habits-tracker-model');

const CATEGORIES = new Set([
  'health', 'exercise', 'sleep', 'food', 'study', 'mind',
  'finance', 'fun', 'process', 'relationships', 'personal_dev', 'other'
]);

const CATEGORY_ALIASES = {
  'saude': 'health',
  'saúde': 'health',
  'exercicio': 'exercise',
  'exercício': 'exercise',
  'sono': 'sleep',
  'alimentacao': 'food',
  'alimentação': 'food',
  'estudo': 'study',
  'estudos': 'study',
  'mental': 'mind',
  'financas': 'finance',
  'finanças': 'finance',
  'diversao': 'fun',
  'diversão': 'fun',
  'processo': 'process',
  'relacionamentos': 'relationships',
  'relacionamento': 'relationships',
  'desenvolvimento pessoal': 'personal_dev',
  'desenvolvimento': 'personal_dev',
  'pessoal': 'personal_dev',
  'outros': 'other',
  'outro': 'other'
};

function invalid(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function habitId(value) {
  const v = String(value || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(v)) throw invalid('Hábito inválido.');
  return v;
}

function date(value) {
  const v = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || !model.isValidDateKey(v)) throw invalid('Data inválida.');
  return v;
}

function todaySaoPauloKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function formatHabitRow(row) {
  if (!row) return null;
  const startDate = row.start_date
    ? String(row.start_date instanceof Date ? model.localDateKey(row.start_date) : row.start_date).slice(0, 10)
    : model.localDateKey(row.created_at ? new Date(row.created_at) : new Date());
  const archivedAt = row.archived_at
    ? String(row.archived_at instanceof Date ? model.localDateKey(row.archived_at) : row.archived_at).slice(0, 10)
    : null;
  const freq = model.normalizeFrequencyConfig(row.frequency_type, row.frequency_days);
  const frequencyHistory = model.normalizeFrequencyHistory({
    startDate,
    frequencyType: freq.frequencyType,
    frequencyDays: freq.frequencyDays,
    frequency_history: row.frequency_history
  });
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    created_at: row.created_at,
    start_date: startDate,
    archived_at: archivedAt,
    frequency_type: freq.frequencyType,
    frequency_days: freq.frequencyDays,
    frequency_history: frequencyHistory
  };
}

function details(input) {
  const id = habitId(input?.id);
  const name = (String(input?.name || '').trim().slice(0, 48) || id.replace(/[-_]+/g, ' '));
  const supplied = String(input?.category || '').trim().toLowerCase();
  const category = CATEGORIES.has(supplied) ? supplied : CATEGORY_ALIASES[supplied] || 'other';
  const freq = model.normalizeFrequencyConfig(
    input?.frequencyType ?? input?.frequency_type ?? 'daily',
    input?.frequencyDays ?? input?.frequency_days
  );
  const result = {
    id,
    name,
    category,
    frequencyType: freq.frequencyType,
    frequencyDays: freq.frequencyDays
  };
  if (input?.startDate !== undefined || input?.start_date !== undefined) {
    const rawStart = input.startDate ?? input.start_date;
    if (rawStart) result.startDate = date(rawStart);
  }
  if (input?.effectiveFrom !== undefined || input?.effective_from !== undefined) {
    const rawEff = input.effectiveFrom ?? input.effective_from;
    if (rawEff) result.effectiveFrom = date(rawEff);
  }
  return result;
}

const SELECT_HABIT_COLUMNS = `
  id, name, category, created_at, start_date, archived_at,
  frequency_type, frequency_days, frequency_history
`;

async function list(userId) {
  const [habits, checkins, ignoredDays] = await Promise.all([
    database.query(`SELECT ${SELECT_HABIT_COLUMNS} FROM app.habits WHERE user_id = $1 ORDER BY created_at, id`, [userId]),
    database.query('SELECT habit_id, checkin_date, status FROM app.habit_checkins WHERE user_id = $1', [userId]),
    database.query('SELECT ignored_date FROM app.habit_ignored_days WHERE user_id = $1', [userId])
  ]);
  return {
    habits: habits.rows.map(formatHabitRow),
    checkins: checkins.rows.map((row) => ({
      habit_id: row.habit_id,
      checkin_date: row.checkin_date instanceof Date ? model.localDateKey(row.checkin_date) : String(row.checkin_date).slice(0, 10),
      status: row.status
    })),
    ignoredDays: ignoredDays.rows.map((row) => ({
      ignored_date: row.ignored_date instanceof Date ? model.localDateKey(row.ignored_date) : String(row.ignored_date).slice(0, 10)
    }))
  };
}

async function save(userId, input) {
  const h = details(input);
  const todayKey = todaySaoPauloKey();
  const effectiveFrom = h.effectiveFrom || todayKey;
  const existingRes = await database.query(
    `SELECT ${SELECT_HABIT_COLUMNS} FROM app.habits WHERE user_id = $1 AND id = $2`,
    [userId, h.id]
  );
  const existing = existingRes.rows[0] ? formatHabitRow(existingRes.rows[0]) : null;

  if (!existing) {
    const startDate = h.startDate || todayKey;
    const history = [{
      effectiveFrom: startDate,
      frequencyType: h.frequencyType,
      frequencyDays: h.frequencyDays
    }];
    const inserted = await database.query(
      `INSERT INTO app.habits (user_id, id, name, category, start_date, frequency_type, frequency_days, frequency_history)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
       RETURNING ${SELECT_HABIT_COLUMNS}`,
      [userId, h.id, h.name, h.category, startDate, h.frequencyType, h.frequencyDays, JSON.stringify(history)]
    );
    return formatHabitRow(inserted.rows[0]);
  }

  const startDate = existing.start_date;
  const prevFreq = model.normalizeFrequencyConfig(existing.frequency_type, existing.frequency_days);
  const freqChanged = prevFreq.frequencyType !== h.frequencyType
    || JSON.stringify(prevFreq.frequencyDays) !== JSON.stringify(h.frequencyDays);
  const nextHistory = freqChanged
    ? model.appendFrequencyHistory(existing.frequency_history, effectiveFrom, h.frequencyType, h.frequencyDays)
    : existing.frequency_history;

  const updated = await database.query(
    `UPDATE app.habits
     SET name = $3,
         category = $4,
         frequency_type = $5,
         frequency_days = $6,
         frequency_history = $7::jsonb
     WHERE user_id = $1 AND id = $2
     RETURNING ${SELECT_HABIT_COLUMNS}`,
    [userId, h.id, h.name, h.category, h.frequencyType, h.frequencyDays, JSON.stringify(nextHistory)]
  );
  return formatHabitRow(updated.rows[0]);
}

async function archive(userId, value, input) {
  const id = habitId(value);
  const isArchived = Boolean(input?.archived);
  const effectiveDate = isArchived ? (input?.date ? date(input.date) : todaySaoPauloKey()) : null;
  const r = await database.query(
    `UPDATE app.habits
     SET archived_at = $3
     WHERE user_id = $1 AND id = $2
     RETURNING ${SELECT_HABIT_COLUMNS}`,
    [userId, id, effectiveDate]
  );
  if (!r.rows[0]) {
    const error = new Error('Hábito não encontrado.');
    error.status = 404;
    throw error;
  }
  return formatHabitRow(r.rows[0]);
}

async function remove(userId, value) {
  const id = habitId(value);
  await database.query('DELETE FROM app.habits WHERE user_id = $1 AND id = $2', [userId, id]);
  return { id };
}

async function checkin(userId, habit, input) {
  const id = habitId(habit);
  const day = date(input?.date);
  const status = String(input?.status || '');
  if (!['done', 'skipped', 'ignored', ''].includes(status)) throw invalid('Status de hábito inválido.');
  if (!status) {
    await database.query(
      'DELETE FROM app.habit_checkins WHERE user_id = $1 AND habit_id = $2 AND checkin_date = $3',
      [userId, id, day]
    );
    return { habit_id: id, checkin_date: day, status: null };
  }
  const existing = await database.query('SELECT 1 FROM app.habits WHERE user_id = $1 AND id = $2', [userId, id]);
  if (!existing.rows[0]) {
    await save(userId, { id, name: input?.name, category: input?.category, startDate: day });
  }
  const r = await database.query(
    `INSERT INTO app.habit_checkins (user_id, habit_id, checkin_date, status)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, habit_id, checkin_date)
     DO UPDATE SET status = EXCLUDED.status, updated_at = now()
     RETURNING habit_id, checkin_date, status`,
    [userId, id, day, status]
  );
  const row = r.rows[0];
  return {
    habit_id: row.habit_id,
    checkin_date: row.checkin_date instanceof Date ? model.localDateKey(row.checkin_date) : String(row.checkin_date).slice(0, 10),
    status: row.status
  };
}

async function ignoredDay(userId, input) {
  const day = date(input?.date);
  if (input?.ignored) {
    await database.query(
      'INSERT INTO app.habit_ignored_days (user_id, ignored_date) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, day]
    );
  } else {
    await database.query(
      'DELETE FROM app.habit_ignored_days WHERE user_id = $1 AND ignored_date = $2',
      [userId, day]
    );
  }
  return { date: day, ignored: Boolean(input?.ignored) };
}

async function migrate(userId, state) {
  const current = await database.query('SELECT COUNT(*)::int AS count FROM app.habits WHERE user_id = $1', [userId]);
  if (current.rows[0].count) return list(userId);
  const source = state && typeof state === 'object' ? state : {};
  const todayKey = todaySaoPauloKey();
  const habitRows = Array.isArray(source.habits) ? source.habits.map(details) : [];
  await database.transaction(async ({ query }) => {
    for (const item of habitRows) {
      const startDate = item.startDate || todayKey;
      const history = [{ effectiveFrom: startDate, frequencyType: item.frequencyType, frequencyDays: item.frequencyDays }];
      await query(
        `INSERT INTO app.habits (user_id, id, name, category, start_date, frequency_type, frequency_days, frequency_history)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
        [userId, item.id, item.name, item.category, startDate, item.frequencyType, item.frequencyDays, JSON.stringify(history)]
      );
    }
    const known = new Set(habitRows.map((item) => item.id));
    for (const [key, status] of Object.entries(source.records || {})) {
      const match = String(key).match(/^(\d{4}-\d{2}-\d{2}):([a-z0-9][a-z0-9_-]{0,79})$/i);
      if (!match || !known.has(match[2]) || !['done', 'skipped', 'ignored'].includes(status)) continue;
      await query(
        'INSERT INTO app.habit_checkins (user_id, habit_id, checkin_date, status) VALUES ($1, $2, $3, $4)',
        [userId, match[2], date(match[1]), status]
      );
    }
    for (const [day, ignored] of Object.entries(source.ignoredDays || {})) {
      if (ignored) {
        await query(
          'INSERT INTO app.habit_ignored_days (user_id, ignored_date) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [userId, date(day)]
        );
      }
    }
  });
  return list(userId);
}

module.exports = {
  CATEGORIES,
  habitId,
  date,
  details,
  formatHabitRow,
  list,
  save,
  archive,
  remove,
  checkin,
  ignoredDay,
  migrate
};
