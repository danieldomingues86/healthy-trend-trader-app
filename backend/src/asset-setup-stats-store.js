'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const database = require('./database');
const Model = require('../../frontend/asset-setup-stats-model');

const DEFAULT_STORE_PATH = path.join(__dirname, '..', 'data', 'asset-setup-statistics.json');
const MIGRATION_048_PATH = path.join(__dirname, '..', 'db', 'migrations', '048_asset_setup_statistics.sql');

// Cache em memória do store JSON local para leituras sub-milissegundo no Radar
const localStoreCache = new Map();
let dbTableEnsured = false;

async function ensureDbTableReady() {
  if (dbTableEnsured) return;
  try {
    if (fs.existsSync(MIGRATION_048_PATH)) {
      const sql = fs.readFileSync(MIGRATION_048_PATH, 'utf8').replace(/^\uFEFF/, '');
      await database.query(sql);
    }
    dbTableEnsured = true;
  } catch (err) {
    console.warn('[asset-setup-stats-store] Não foi possível garantir tabela no Postgres:', err.message);
  }
}

async function dbQuerySafe(sql, params) {
  try {
    return await database.query(sql, params);
  } catch (err) {
    if (err && (err.code === '42P01' || String(err.message || '').includes('asset_setup_statistics'))) {
      await ensureDbTableReady();
      return await database.query(sql, params);
    }
    throw err;
  }
}

function invalidateLocalCache(storePath) {
  if (storePath) {
    localStoreCache.delete(storePath);
  } else {
    localStoreCache.clear();
  }
}

function readLocalStore(storePath = DEFAULT_STORE_PATH) {
  const cached = localStoreCache.get(storePath);
  if (cached) return cached;
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      if (parsed && typeof parsed === 'object' && parsed.records && typeof parsed.records === 'object') {
        localStoreCache.set(storePath, parsed);
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[asset-setup-stats-store] Falha ao ler store local:', err.message);
  }
  const empty = {
    version: Model.RULE_VERSION,
    updatedAt: null,
    records: {}
  };
  localStoreCache.set(storePath, empty);
  return empty;
}

function writeLocalStore(store, storePath = DEFAULT_STORE_PATH) {
  const dir = path.dirname(storePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${storePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, storePath);
  localStoreCache.set(storePath, store);
}

function shouldUseDatabase(options = {}) {
  if (options.forceLocal === true || options.storePath) return false;
  return typeof database.configured === 'function' && database.configured();
}

function prepareRecord(input) {
  const symbol = Model.normalizeSymbol(input?.symbol);
  const setupKey = Model.normalizeSetupKey(input?.setupKey || input?.setup_key || input?.setupLabel);
  const marketRegime = Model.normalizeMarketRegime(input?.marketRegime || input?.market_regime);
  const ruleVersion = String(input?.ruleVersion || input?.rule_version || Model.RULE_VERSION).trim();

  if (!symbol || !setupKey) {
    throw new Error('Registro estatístico inválido: symbol e setupKey são obrigatórios.');
  }

  const normalized = Model.normalizeStatRow({
    ...input,
    symbol,
    setupKey,
    setupLabel: input?.setupLabel || input?.setup_label || Model.getSetupLabel(setupKey),
    marketRegime,
    ruleVersion
  });
  normalized.id = normalized.id || crypto.randomUUID();
  return normalized;
}

async function upsertStat(input, options = {}) {
  const rec = prepareRecord(input);

  if (shouldUseDatabase(options)) {
    const sql = `
      INSERT INTO app.asset_setup_statistics (
        id, symbol, market, setup_key, setup_label, market_regime, rule_version, status,
        total_trades, winning_trades, losing_trades, breakeven_trades,
        win_rate, avg_win_r, avg_loss_r, expectancy_r, profit_factor, total_r, max_drawdown_r,
        confidence_level, period_start, period_end, last_candle_date, bars_analyzed,
        calculated_at, error_message, diagnostics, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11, $12,
        $13, $14, $15, $16, $17, $18, $19,
        $20, $21, $22, $23, $24,
        $25, $26, $27::jsonb, now()
      )
      ON CONFLICT (symbol, setup_key, market_regime, rule_version)
      DO UPDATE SET
        market = EXCLUDED.market,
        setup_label = EXCLUDED.setup_label,
        status = EXCLUDED.status,
        total_trades = EXCLUDED.total_trades,
        winning_trades = EXCLUDED.winning_trades,
        losing_trades = EXCLUDED.losing_trades,
        breakeven_trades = EXCLUDED.breakeven_trades,
        win_rate = EXCLUDED.win_rate,
        avg_win_r = EXCLUDED.avg_win_r,
        avg_loss_r = EXCLUDED.avg_loss_r,
        expectancy_r = EXCLUDED.expectancy_r,
        profit_factor = EXCLUDED.profit_factor,
        total_r = EXCLUDED.total_r,
        max_drawdown_r = EXCLUDED.max_drawdown_r,
        confidence_level = EXCLUDED.confidence_level,
        period_start = EXCLUDED.period_start,
        period_end = EXCLUDED.period_end,
        last_candle_date = EXCLUDED.last_candle_date,
        bars_analyzed = EXCLUDED.bars_analyzed,
        calculated_at = EXCLUDED.calculated_at,
        error_message = EXCLUDED.error_message,
        diagnostics = EXCLUDED.diagnostics,
        updated_at = now()
      RETURNING *
    `;
    const params = [
      rec.id, rec.symbol, rec.market, rec.setupKey, rec.setupLabel, rec.marketRegime, rec.ruleVersion, rec.status,
      rec.totalTrades, rec.winningTrades, rec.losingTrades, rec.breakevenTrades,
      rec.winRate, rec.avgWinR, rec.avgLossR, rec.expectancyR, rec.profitFactor, rec.totalR, rec.maxDrawdownR,
      rec.confidenceLevel, rec.periodStart, rec.periodEnd, rec.lastCandleDate, rec.barsAnalyzed,
      rec.calculatedAt, rec.errorMessage, JSON.stringify(rec.diagnostics || {})
    ];
    const res = await dbQuerySafe(sql, params);
    return Model.normalizeStatRow(res.rows[0]);
  }

  const storePath = options.storePath || DEFAULT_STORE_PATH;
  const store = readLocalStore(storePath);
  const key = Model.buildCompositeKey(rec);
  const existing = store.records[key];
  const nowIso = new Date().toISOString();
  const saved = {
    ...rec,
    id: existing?.id || rec.id,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso
  };
  store.records[key] = saved;
  store.version = Model.RULE_VERSION;
  store.updatedAt = nowIso;
  writeLocalStore(store, storePath);
  return Model.normalizeStatRow(saved);
}

async function upsertBatch(records = [], options = {}) {
  const list = Array.isArray(records) ? records : [];
  if (list.length === 0) return [];

  if (shouldUseDatabase(options)) {
    const out = [];
    for (const item of list) {
      out.push(await upsertStat(item, options));
    }
    return out;
  }

  const storePath = options.storePath || DEFAULT_STORE_PATH;
  const store = readLocalStore(storePath);
  const nowIso = new Date().toISOString();
  const savedList = [];

  for (const item of list) {
    const rec = prepareRecord(item);
    const key = Model.buildCompositeKey(rec);
    const existing = store.records[key];
    const saved = {
      ...rec,
      id: existing?.id || rec.id,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso
    };
    store.records[key] = saved;
    savedList.push(Model.normalizeStatRow(saved));
  }

  store.version = Model.RULE_VERSION;
  store.updatedAt = nowIso;
  writeLocalStore(store, storePath);
  return savedList;
}

async function getStat({ symbol, setupKey, marketRegime = 'ALL', ruleVersion = Model.RULE_VERSION }, options = {}) {
  const sym = Model.normalizeSymbol(symbol);
  const setup = Model.normalizeSetupKey(setupKey);
  const regime = Model.normalizeMarketRegime(marketRegime);
  const ver = String(ruleVersion || Model.RULE_VERSION).trim();
  if (!sym || !setup) return null;

  if (shouldUseDatabase(options)) {
    const res = await dbQuerySafe(
      `SELECT * FROM app.asset_setup_statistics
       WHERE symbol = $1 AND setup_key = $2 AND market_regime = $3 AND rule_version = $4
       LIMIT 1`,
      [sym, setup, regime, ver]
    );
    return res.rows[0] ? Model.normalizeStatRow(res.rows[0]) : null;
  }

  const store = readLocalStore(options.storePath || DEFAULT_STORE_PATH);
  const key = Model.buildCompositeKey({ symbol: sym, setupKey: setup, marketRegime: regime, ruleVersion: ver });
  return store.records[key] ? Model.normalizeStatRow(store.records[key]) : null;
}

/**
 * Busca em lote (1 única consulta) para o Radar de Oportunidades evitar N+1 queries.
 * Retorna Map<compositeKey, statRecord>.
 */
async function getStatsBatch(queries = [], options = {}) {
  const result = new Map();
  const list = Array.isArray(queries) ? queries : [];
  if (list.length === 0) return result;

  const symbols = [...new Set(list.map((q) => Model.normalizeSymbol(q?.symbol)).filter(Boolean))];
  const ver = String(options.ruleVersion || Model.RULE_VERSION).trim();
  if (symbols.length === 0) return result;

  if (shouldUseDatabase(options)) {
    const res = await dbQuerySafe(
      `SELECT * FROM app.asset_setup_statistics
       WHERE symbol = ANY($1::text[]) AND rule_version = $2`,
      [symbols, ver]
    );
    for (const row of res.rows) {
      const norm = Model.normalizeStatRow(row);
      result.set(Model.buildCompositeKey(norm), norm);
    }
    return result;
  }

  const store = readLocalStore(options.storePath || DEFAULT_STORE_PATH);
  for (const q of list) {
    const key = Model.buildCompositeKey({
      symbol: q.symbol,
      setupKey: q.setupKey,
      marketRegime: q.marketRegime || 'ALL',
      ruleVersion: q.ruleVersion || ver
    });
    if (store.records[key]) {
      result.set(key, Model.normalizeStatRow(store.records[key]));
    }
  }
  return result;
}

async function queryStats(filters = {}, options = {}) {
  const symbolFilter = filters.symbol ? Model.normalizeSymbol(filters.symbol) : null;
  const marketFilter = filters.market && String(filters.market).toUpperCase() !== 'ALL'
    ? String(filters.market).trim().toUpperCase()
    : null;
  const setupFilter = filters.setupKey && String(filters.setupKey).toUpperCase() !== 'ALL'
    ? Model.normalizeSetupKey(filters.setupKey)
    : null;
  const regimeFilter = filters.marketRegime && String(filters.marketRegime).toUpperCase() !== 'BOTH'
    ? Model.normalizeMarketRegime(filters.marketRegime)
    : null;
  const statusFilter = filters.status && String(filters.status).toUpperCase() !== 'ALL'
    ? String(filters.status).trim().toUpperCase()
    : null;
  const minTrades = Number.isFinite(Number(filters.minTrades)) ? Number(filters.minTrades) : 0;
  const search = String(filters.search || '').trim().toUpperCase();
  const ruleVersion = String(filters.ruleVersion || Model.RULE_VERSION).trim();
  const sortBy = String(filters.sortBy || 'EXPECTANCY_DESC').trim().toUpperCase();
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = Math.max(1, Math.min(200, Number(filters.pageSize) || 25));

  let rows = [];
  if (shouldUseDatabase(options)) {
    const clauses = ['rule_version = $1'];
    const params = [ruleVersion];
    if (symbolFilter) {
      params.push(symbolFilter);
      clauses.push(`symbol = $${params.length}`);
    }
    if (marketFilter) {
      params.push(marketFilter);
      clauses.push(`UPPER(market) = $${params.length}`);
    }
    if (setupFilter) {
      params.push(setupFilter);
      clauses.push(`setup_key = $${params.length}`);
    }
    if (regimeFilter) {
      params.push(regimeFilter);
      clauses.push(`market_regime = $${params.length}`);
    }
    if (statusFilter) {
      params.push(statusFilter);
      clauses.push(`status = $${params.length}`);
    }
    if (minTrades > 0) {
      params.push(minTrades);
      clauses.push(`total_trades >= $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      clauses.push(`(UPPER(symbol) LIKE $${params.length} OR UPPER(setup_label) LIKE $${params.length})`);
    }
    const res = await dbQuerySafe(
      `SELECT * FROM app.asset_setup_statistics WHERE ${clauses.join(' AND ')}`,
      params
    );
    rows = res.rows.map((r) => Model.normalizeStatRow(r));
  } else {
    const store = readLocalStore(options.storePath || DEFAULT_STORE_PATH);
    rows = Object.values(store.records || {})
      .map((r) => Model.normalizeStatRow(r))
      .filter(Boolean)
      .filter((r) => r.ruleVersion === ruleVersion)
      .filter((r) => (!symbolFilter || r.symbol === symbolFilter))
      .filter((r) => (!marketFilter || String(r.market || '').toUpperCase() === marketFilter))
      .filter((r) => (!setupFilter || r.setupKey === setupFilter))
      .filter((r) => (!regimeFilter || r.marketRegime === regimeFilter))
      .filter((r) => (!statusFilter || r.status === statusFilter))
      .filter((r) => r.totalTrades >= minTrades)
      .filter((r) => (!search || r.symbol.includes(search) || String(r.setupLabel || '').toUpperCase().includes(search)));
  }

  const SORT_EXTRACTORS = {
    SYMBOL: { type: 'text', get: (r) => String(r.symbol || '') },
    SETUP: { type: 'text', get: (r) => String(r.setupLabel || r.setupKey || '') },
    REGIME: { type: 'text', get: (r) => String(r.marketRegime || '') },
    WIN_RATE: { type: 'num', get: (r) => r.winRate },
    TRADES: { type: 'num', get: (r) => r.totalTrades },
    AVG_WIN: { type: 'num', get: (r) => r.avgWinR },
    AVG_LOSS: { type: 'num', get: (r) => r.avgLossR },
    EXPECTANCY: { type: 'num', get: (r) => r.expectancyR },
    PROFIT_FACTOR: { type: 'num', get: (r) => r.profitFactor },
    CONFIDENCE: { type: 'num', get: (r) => r.totalTrades }
  };

  const sortMatch = sortBy.match(/^([A-Z_]+)_(ASC|DESC)$/);
  const sortField = sortMatch && SORT_EXTRACTORS[sortMatch[1]] ? sortMatch[1] : 'EXPECTANCY';
  const sortDir = sortMatch && sortMatch[2] === 'ASC' ? 1 : -1;
  const extractor = SORT_EXTRACTORS[sortField];

  rows.sort((a, b) => {
    let cmp = 0;
    if (extractor.type === 'text') {
      cmp = extractor.get(a).localeCompare(extractor.get(b)) * sortDir;
    } else {
      const av = extractor.get(a);
      const bv = extractor.get(b);
      const aValid = av !== null && av !== undefined && Number.isFinite(Number(av));
      const bValid = bv !== null && bv !== undefined && Number.isFinite(Number(bv));
      if (!aValid && !bValid) cmp = 0;
      else if (!aValid) cmp = 1;
      else if (!bValid) cmp = -1;
      else cmp = (Number(av) - Number(bv)) * sortDir;
    }
    return cmp || (b.totalTrades - a.totalTrades) || a.symbol.localeCompare(b.symbol) || a.setupKey.localeCompare(b.setupKey);
  });

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const items = rows.slice(start, start + pageSize);

  return {
    items,
    total,
    page: safePage,
    pageSize,
    totalPages,
    ruleVersion
  };
}

async function markStaleForSymbols(symbols = [], options = {}) {
  const normalized = [...new Set((Array.isArray(symbols) ? symbols : []).map(Model.normalizeSymbol).filter(Boolean))];
  if (normalized.length === 0) return 0;

  if (shouldUseDatabase(options)) {
    const res = await dbQuerySafe(
      `UPDATE app.asset_setup_statistics
       SET status = 'STALE', updated_at = now()
       WHERE symbol = ANY($1::text[]) AND status IN ('CALCULATED', 'INSUFFICIENT_SAMPLE')`,
      [normalized]
    );
    return res.rowCount || 0;
  }

  const storePath = options.storePath || DEFAULT_STORE_PATH;
  const store = readLocalStore(storePath);
  const symSet = new Set(normalized);
  let count = 0;
  const nowIso = new Date().toISOString();
  for (const rec of Object.values(store.records || {})) {
    if (symSet.has(Model.normalizeSymbol(rec.symbol)) && (rec.status === 'CALCULATED' || rec.status === 'INSUFFICIENT_SAMPLE')) {
      rec.status = 'STALE';
      rec.updatedAt = nowIso;
      count += 1;
    }
  }
  if (count > 0) {
    store.updatedAt = nowIso;
    writeLocalStore(store, storePath);
  }
  return count;
}

async function getLastCalculatedCandleBySymbol(options = {}) {
  const map = new Map();
  const ruleVersion = String(options.ruleVersion || Model.RULE_VERSION).trim();

  if (shouldUseDatabase(options)) {
    const res = await dbQuerySafe(
      `SELECT symbol, MAX(last_candle_date) AS max_candle_date, COUNT(*) FILTER (WHERE status = 'STALE') AS stale_count
       FROM app.asset_setup_statistics
       WHERE rule_version = $1
       GROUP BY symbol`,
      [ruleVersion]
    );
    for (const row of res.rows) {
      map.set(Model.normalizeSymbol(row.symbol), {
        lastCandleDate: row.max_candle_date ? String(row.max_candle_date).slice(0, 10) : null,
        hasStale: Number(row.stale_count || 0) > 0
      });
    }
    return map;
  }

  const store = readLocalStore(options.storePath || DEFAULT_STORE_PATH);
  for (const rec of Object.values(store.records || {})) {
    if (String(rec.ruleVersion || '') !== ruleVersion) continue;
    const sym = Model.normalizeSymbol(rec.symbol);
    const prev = map.get(sym) || { lastCandleDate: null, hasStale: false };
    const cDate = rec.lastCandleDate ? String(rec.lastCandleDate).slice(0, 10) : null;
    if (cDate && (!prev.lastCandleDate || cDate > prev.lastCandleDate)) {
      prev.lastCandleDate = cDate;
    }
    if (rec.status === 'STALE' || rec.status === 'ERROR' || rec.status === 'PENDING') {
      prev.hasStale = true;
    }
    map.set(sym, prev);
  }
  return map;
}

async function getSummaryMetadata(options = {}) {
  const ruleVersion = String(options.ruleVersion || Model.RULE_VERSION).trim();
  const all = await queryStats({ ruleVersion, page: 1, pageSize: 200000 }, options);
  const symbols = new Set();
  let calculated = 0;
  let insufficient = 0;
  let stale = 0;
  let errors = 0;
  let lastCalculatedAt = null;

  for (const r of all.items) {
    symbols.add(r.symbol);
    if (r.status === 'CALCULATED') calculated += 1;
    else if (r.status === 'INSUFFICIENT_SAMPLE') insufficient += 1;
    else if (r.status === 'STALE') stale += 1;
    else if (r.status === 'ERROR') errors += 1;
    if (r.calculatedAt && (!lastCalculatedAt || r.calculatedAt > lastCalculatedAt)) {
      lastCalculatedAt = r.calculatedAt;
    }
  }

  return {
    ruleVersion,
    totalRecords: all.total,
    uniqueSymbols: symbols.size,
    calculated,
    insufficient,
    stale,
    errors,
    lastCalculatedAt
  };
}

module.exports = {
  DEFAULT_STORE_PATH,
  invalidateLocalCache,
  upsertStat,
  upsertBatch,
  getStat,
  getStatsBatch,
  queryStats,
  markStaleForSymbols,
  getLastCalculatedCandleBySymbol,
  getSummaryMetadata
};
