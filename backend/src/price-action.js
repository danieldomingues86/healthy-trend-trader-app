'use strict';

const fs = require('node:fs');
const path = require('node:path');
const tickerChart = require('./ticker-chart');
const PriceActionEngineModel = require('../../frontend/price-action-engine-model');

const DEFAULT_SNAPSHOT_STORE_PATH = path.join(__dirname, '..', 'data', 'price-action-snapshots.json');
const MAX_SNAPSHOTS_PER_SYMBOL = 500;

function normalizeSymbol(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\.SA$/i, '');
}

function isValidIsoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

function loadDailyCandlesForSymbol(rawSymbol) {
  const symbol = normalizeSymbol(rawSymbol);
  if (!symbol) {
    return { symbol: '', candles: [], market: null, source: null };
  }

  try {
    const b3Map = tickerChart.loadB3History();
    if (b3Map && b3Map.has(symbol)) {
      const candles = b3Map.get(symbol) || [];
      return {
        symbol,
        candles: Array.isArray(candles) ? candles : [],
        market: 'B3',
        source: 'B3_COTAHIST_DAILY'
      };
    }
  } catch (err) {
    console.warn('[price-action] Falha ao carregar histórico B3:', err.message);
  }

  try {
    const nasdaqMap = tickerChart.loadNasdaqHistory();
    if (nasdaqMap && nasdaqMap.has(symbol)) {
      const raw = nasdaqMap.get(symbol) || [];
      return {
        symbol,
        candles: Array.isArray(raw) ? raw : [],
        market: 'US',
        source: 'NASDAQ_DAILY_CACHE'
      };
    }
  } catch (err) {
    console.warn('[price-action] Falha ao carregar histórico US:', err.message);
  }

  return { symbol, candles: [], market: null, source: null };
}

function readSnapshotStore(storePath = DEFAULT_SNAPSHOT_STORE_PATH) {
  try {
    if (!fs.existsSync(storePath)) {
      return {
        version: PriceActionEngineModel.ENGINE_VERSION,
        updatedAt: null,
        bySymbol: {}
      };
    }
    const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || typeof parsed.bySymbol !== 'object') {
      return {
        version: PriceActionEngineModel.ENGINE_VERSION,
        updatedAt: null,
        bySymbol: {}
      };
    }
    return parsed;
  } catch (err) {
    console.warn('[price-action] Falha ao ler snapshots de auditoria:', err.message);
    return {
      version: PriceActionEngineModel.ENGINE_VERSION,
      updatedAt: null,
      bySymbol: {}
    };
  }
}

function writeSnapshotStore(store, storePath = DEFAULT_SNAPSHOT_STORE_PATH) {
  const dir = path.dirname(storePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${storePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, storePath);
}

function recordAuditSnapshot(snapshot, options = {}) {
  const storePath = options.storePath || DEFAULT_SNAPSHOT_STORE_PATH;
  if (!snapshot || typeof snapshot !== 'object') {
    return { recorded: false, reason: 'Snapshot inválido.' };
  }
  const symbol = normalizeSymbol(snapshot.symbol);
  const date = typeof snapshot.date === 'string' ? snapshot.date.trim() : '';
  if (!symbol || !isValidIsoDate(date)) {
    return { recorded: false, reason: 'Snapshot sem ativo ou data válida (YYYY-MM-DD).' };
  }

  const store = readSnapshotStore(storePath);
  if (!store.bySymbol[symbol] || typeof store.bySymbol[symbol] !== 'object') {
    store.bySymbol[symbol] = {};
  }

  const nowIso = new Date().toISOString();
  const entry = {
    ...snapshot,
    symbol,
    date,
    recordedAt: nowIso
  };
  store.bySymbol[symbol][date] = entry;

  // Retém no máximo MAX_SNAPSHOTS_PER_SYMBOL datas mais recentes por ativo
  const dates = Object.keys(store.bySymbol[symbol]).sort((a, b) => b.localeCompare(a));
  if (dates.length > MAX_SNAPSHOTS_PER_SYMBOL) {
    for (const staleDate of dates.slice(MAX_SNAPSHOTS_PER_SYMBOL)) {
      delete store.bySymbol[symbol][staleDate];
    }
  }

  store.version = PriceActionEngineModel.ENGINE_VERSION;
  store.updatedAt = nowIso;

  try {
    writeSnapshotStore(store, storePath);
    return {
      recorded: true,
      symbol,
      date,
      fingerprint: entry.fingerprint || null,
      recordedAt: nowIso
    };
  } catch (err) {
    console.warn('[price-action] Falha ao gravar snapshot de auditoria:', err.message);
    return { recorded: false, reason: err.message };
  }
}

function getAuditHistory(rawSymbol, options = {}) {
  const symbol = normalizeSymbol(rawSymbol);
  const storePath = options.storePath || DEFAULT_SNAPSHOT_STORE_PATH;
  const limit = Math.max(1, Math.min(500, Number(options.limit) || 60));
  const fromDate = isValidIsoDate(options.fromDate) ? options.fromDate.trim() : null;
  const toDate = isValidIsoDate(options.toDate) ? options.toDate.trim() : null;

  if (!symbol) {
    return { symbol: '', total: 0, snapshots: [] };
  }

  const store = readSnapshotStore(storePath);
  const symbolMap = store.bySymbol && store.bySymbol[symbol];
  if (!symbolMap || typeof symbolMap !== 'object') {
    return { symbol, total: 0, snapshots: [] };
  }

  const all = Object.values(symbolMap)
    .filter((item) => item && typeof item.date === 'string')
    .filter((item) => (!fromDate || item.date >= fromDate) && (!toDate || item.date <= toDate))
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    symbol,
    total: all.length,
    snapshots: all.slice(0, limit)
  };
}

function diagnoseAsset(rawSymbol, options = {}) {
  const symbol = normalizeSymbol(rawSymbol);
  if (!symbol) {
    const err = new Error('Informe o código do ativo (symbol).');
    err.statusCode = 400;
    throw err;
  }

  const targetDate = options.date ? String(options.date).trim() : null;
  if (targetDate && !isValidIsoDate(targetDate)) {
    const err = new Error('Parâmetro date inválido. Use o formato YYYY-MM-DD.');
    err.statusCode = 400;
    throw err;
  }

  const loaded = Array.isArray(options.candles)
    ? { symbol, candles: options.candles, market: options.market || 'CUSTOM', source: 'DIRECT_INPUT' }
    : loadDailyCandlesForSymbol(symbol);

  const diagnosis = PriceActionEngineModel.diagnosePriceAction(loaded.candles, {
    symbol,
    targetDate,
    lookback: options.lookback,
    pivotStrength: options.pivotStrength
  });

  let snapshotReceipt = { recorded: false, reason: 'Persistência desabilitada ou sem data.' };
  const shouldPersist = options.persistSnapshot !== false;
  if (shouldPersist && diagnosis.auditSnapshot && diagnosis.date) {
    snapshotReceipt = recordAuditSnapshot(diagnosis.auditSnapshot, {
      storePath: options.storePath
    });
  }

  return {
    ...diagnosis,
    market: loaded.market,
    dataSource: loaded.source,
    snapshotRecorded: Boolean(snapshotReceipt.recorded),
    snapshotRecordedAt: snapshotReceipt.recordedAt || null
  };
}

module.exports = {
  DEFAULT_SNAPSHOT_STORE_PATH,
  normalizeSymbol,
  loadDailyCandlesForSymbol,
  recordAuditSnapshot,
  getAuditHistory,
  diagnoseAsset
};
