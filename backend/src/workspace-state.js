const database = require('./database');
const MAX_STATE_BYTES = 900_000;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_USERS = 100;

// Cache em memória por usuário para evitar egress repetitivo (~900 KB/leitura) no Supabase
const stateCache = new Map();

function getCached(userId) {
  const entry = stateCache.get(userId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    stateCache.delete(userId);
    return null;
  }
  return entry.state;
}

function setCached(userId, stateObj) {
  if (stateCache.size >= MAX_CACHE_USERS && !stateCache.has(userId)) {
    const oldestKey = stateCache.keys().next().value;
    if (oldestKey !== undefined) stateCache.delete(oldestKey);
  }
  stateCache.set(userId, { state: stateObj, expiresAt: Date.now() + CACHE_TTL_MS });
}

function clearCache(userId) {
  if (userId) stateCache.delete(userId);
  else stateCache.clear();
}

function invalid(message) { const error = new Error(message); error.status = 400; return error; }
function key(value) {
  const normalized = String(value || '').trim();
  if (!/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(normalized)) throw invalid('Chave de estado inválida.');
  return normalized;
}
function value(input) {
  const serialized = typeof input === 'string' ? input : JSON.stringify(input ?? null);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_STATE_BYTES) throw invalid('O estado informado excede o limite de armazenamento.');
  return serialized;
}
async function get(userId) {
  const cached = getCached(userId);
  if (cached) return cached;
  const result = await database.query('SELECT state FROM app.workspace_state WHERE user_id = $1', [userId]);
  const stateObj = result.rows[0]?.state || {};
  setCached(userId, stateObj);
  return stateObj;
}
async function save(userId, stateKey, input) {
  const normalizedKey = key(stateKey);
  const serialized = value(input);
  // Sem RETURNING state: evita trafegar ~900 KB de egress do Supabase a cada gravação de chave
  await database.query(
    `INSERT INTO app.workspace_state (user_id, state) VALUES ($1, jsonb_build_object($2::text, $3::jsonb))
     ON CONFLICT (user_id) DO UPDATE SET state = app.workspace_state.state || jsonb_build_object($2::text, $3::jsonb)`,
    [userId, normalizedKey, JSON.stringify(serialized)]
  );
  const cached = getCached(userId);
  if (cached) {
    const updated = { ...cached, [normalizedKey]: serialized };
    setCached(userId, updated);
    return updated;
  }
  return { [normalizedKey]: serialized };
}
async function remove(userId, stateKey) {
  const normalizedKey = key(stateKey);
  // Sem RETURNING state: evita egress desnecessário
  await database.query(
    `UPDATE app.workspace_state SET state = state - $2 WHERE user_id = $1`,
    [userId, normalizedKey]
  );
  const cached = getCached(userId);
  if (cached) {
    const updated = { ...cached };
    delete updated[normalizedKey];
    setCached(userId, updated);
    return updated;
  }
  return {};
}

module.exports = { get, save, remove, clearCache, key, value, MAX_STATE_BYTES };
