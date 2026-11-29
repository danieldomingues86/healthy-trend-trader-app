'use strict';

const crypto = require('node:crypto');
const database = require('./database');
const model = require('../../frontend/market-reading-model');

const inMemoryStore = new Map();

function invalid(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(val) {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

function normalizeRow(row) {
  if (!row) return null;

  const rawDate = row.reading_date instanceof Date
    ? row.reading_date.toISOString().slice(0, 10)
    : String(row.reading_date || '').slice(0, 10);

  const rawTime = row.reading_time ? String(row.reading_time).slice(0, 5) : '08:00';

  const normalized = model.normalizeReading({
    id: row.id,
    userId: row.user_id,
    title: row.title,
    readingDate: rawDate,
    readingTime: rawTime,
    marketScenario: row.market_scenario,
    volatilityInstability: row.volatility_instability,
    behaviorPosture: row.behavior_posture,
    avoidActions: row.avoid_actions,
    returnConditions: row.return_conditions,
    freeLetter: row.free_letter,
    operationalCommitment: row.operational_commitment,
    operationalCommitmentCustom: row.operational_commitment_custom,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  });

  return normalized;
}

/**
 * Lista todas as leituras de mercado do usuário autenticado.
 */
async function list(userId, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);

  if (database.configured()) {
    const res = await client.query(
      `SELECT * FROM app.market_readings
       WHERE user_id = $1
       ORDER BY reading_date DESC, created_at DESC`,
      [userId]
    );
    return res.rows.map(normalizeRow);
  }

  const userEntries = inMemoryStore.get(userId) || [];
  return userEntries
    .slice()
    .sort((a, b) => (b.readingDate || '').localeCompare(a.readingDate || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))
    .map(normalizeRow);
}

/**
 * Busca uma leitura específica do usuário.
 */
async function get(userId, id, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);
  if (!isUuid(id)) throw invalid('ID inválido.', 400);

  if (database.configured()) {
    const res = await client.query(
      `SELECT * FROM app.market_readings
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    return res.rows[0] ? normalizeRow(res.rows[0]) : null;
  }

  const userEntries = inMemoryStore.get(userId) || [];
  const found = userEntries.find(e => e.id === id);
  return found ? normalizeRow(found) : null;
}

/**
 * Salva uma nova leitura ou atualiza uma existente.
 */
async function save(userId, payload = {}, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);

  const existingId = payload.id && isUuid(payload.id) ? payload.id : null;
  const id = existingId || crypto.randomUUID();
  const now = new Date();

  const readingDate = payload.readingDate || payload.reading_date || now.toISOString().slice(0, 10);
  const readingTime = payload.readingTime || payload.reading_time || now.toTimeString().slice(0, 5);
  const title = String(payload.title || 'Leitura de Mercado').trim() || 'Leitura de Mercado';

  const marketScenario = String(payload.marketScenario ?? payload.market_scenario ?? '').trim();
  const volatilityInstability = String(payload.volatilityInstability ?? payload.volatility_instability ?? '').trim();
  const behaviorPosture = String(payload.behaviorPosture ?? payload.behavior_posture ?? '').trim();
  const avoidActions = String(payload.avoidActions ?? payload.avoid_actions ?? '').trim();
  const returnConditions = String(payload.returnConditions ?? payload.return_conditions ?? '').trim();
  const freeLetter = String(payload.freeLetter ?? payload.free_letter ?? '').trim();

  const rawCommitment = String(payload.operationalCommitment ?? payload.operational_commitment ?? 'OPERATE_NORMALLY').trim().toUpperCase();
  const operationalCommitment = model.COMMITMENTS[rawCommitment] ? rawCommitment : 'OPERATE_NORMALLY';
  const operationalCommitmentCustom = String(payload.operationalCommitmentCustom ?? payload.operational_commitment_custom ?? '').trim();

  if (database.configured()) {
    const query = `
      INSERT INTO app.market_readings (
        id, user_id, reading_date, reading_time, title,
        market_scenario, volatility_instability, behavior_posture,
        avoid_actions, return_conditions, free_letter,
        operational_commitment, operational_commitment_custom,
        created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $14)
      ON CONFLICT (id) DO UPDATE SET
        reading_date = EXCLUDED.reading_date,
        reading_time = EXCLUDED.reading_time,
        title = EXCLUDED.title,
        market_scenario = EXCLUDED.market_scenario,
        volatility_instability = EXCLUDED.volatility_instability,
        behavior_posture = EXCLUDED.behavior_posture,
        avoid_actions = EXCLUDED.avoid_actions,
        return_conditions = EXCLUDED.return_conditions,
        free_letter = EXCLUDED.free_letter,
        operational_commitment = EXCLUDED.operational_commitment,
        operational_commitment_custom = EXCLUDED.operational_commitment_custom,
        updated_at = now()
      RETURNING *;
    `;

    const values = [
      id,
      userId,
      readingDate,
      readingTime,
      title,
      marketScenario,
      volatilityInstability,
      behaviorPosture,
      avoidActions,
      returnConditions,
      freeLetter,
      operationalCommitment,
      operationalCommitmentCustom,
      now.toISOString()
    ];

    const res = await client.query(query, values);
    return normalizeRow(res.rows[0]);
  }

  const row = {
    id,
    user_id: userId,
    reading_date: readingDate,
    reading_time: readingTime,
    title,
    market_scenario: marketScenario,
    volatility_instability: volatilityInstability,
    behavior_posture: behaviorPosture,
    avoid_actions: avoidActions,
    return_conditions: returnConditions,
    free_letter: freeLetter,
    operational_commitment: operationalCommitment,
    operational_commitment_custom: operationalCommitmentCustom,
    created_at: now.toISOString(),
    updated_at: now.toISOString()
  };

  const userEntries = inMemoryStore.get(userId) || [];
  const existingIdx = userEntries.findIndex(e => e.id === id);
  if (existingIdx >= 0) {
    row.created_at = userEntries[existingIdx].created_at;
    userEntries[existingIdx] = row;
  } else {
    userEntries.unshift(row);
  }
  inMemoryStore.set(userId, userEntries);

  return normalizeRow(row);
}

/**
 * Remove uma leitura pelo ID.
 */
async function remove(userId, id, client = database) {
  if (!userId) throw invalid('Usuário não autenticado.', 401);
  if (!isUuid(id)) throw invalid('ID inválido.', 400);

  if (database.configured()) {
    const res = await client.query(
      `DELETE FROM app.market_readings
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, userId]
    );
    return { ok: Boolean(res.rowCount && res.rowCount > 0), id };
  }

  const userEntries = inMemoryStore.get(userId) || [];
  const initialLen = userEntries.length;
  const filtered = userEntries.filter(e => e.id !== id);
  inMemoryStore.set(userId, filtered);
  return { ok: filtered.length < initialLen, id };
}

module.exports = {
  list,
  get,
  save,
  remove,
  _inMemoryStore: inMemoryStore
};
