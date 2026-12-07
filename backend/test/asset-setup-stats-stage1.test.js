'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const Model = require('../../frontend/asset-setup-stats-model');
const Store = require('../src/asset-setup-stats-store');

test('Stage 1: migration 048 define tabela, chave única composta e índices obrigatórios', () => {
  const sql = fs.readFileSync(
    path.join(__dirname, '..', 'db', 'migrations', '048_asset_setup_statistics.sql'),
    'utf8'
  );
  assert.match(sql, /CREATE TABLE IF NOT EXISTS app\.asset_setup_statistics/);
  assert.match(sql, /UNIQUE \(symbol, setup_key, market_regime, rule_version\)/);
  assert.match(sql, /asset_setup_statistics_lookup_idx/);
  assert.match(sql, /asset_setup_statistics_regime_status_idx/);
  assert.match(sql, /asset_setup_statistics_stale_idx/);
});

test('Stage 1: agregação estatística diferencia amostra vazia/insuficiente de taxa de acerto 0%', () => {
  const emptyRec = Model.aggregateTradesToStatRecord([], {
    symbol: 'PETR4',
    setupKey: '123_COMPRA',
    marketRegime: 'POSITIVE'
  });
  assert.equal(emptyRec.totalTrades, 0);
  assert.equal(emptyRec.winRate, null);
  assert.equal(emptyRec.status, 'INSUFFICIENT_SAMPLE');
  assert.equal(emptyRec.confidenceLevel, 'INSUFFICIENT');

  const sampleTrades = [
    { entryDate: '2025-01-10', exitDate: '2025-01-18', resultR: 2.0 },
    { entryDate: '2025-02-04', exitDate: '2025-02-12', resultR: -1.0 },
    { entryDate: '2025-03-01', exitDate: '2025-03-10', resultR: 1.5 },
    { entryDate: '2025-04-02', exitDate: '2025-04-09', resultR: 1.0 },
    { entryDate: '2025-05-05', exitDate: '2025-05-14', resultR: -1.0 }
  ];
  const smallRec = Model.aggregateTradesToStatRecord(sampleTrades, {
    symbol: 'PETR4',
    setupKey: '1-2-3 de Compra',
    marketRegime: 'POSITIVE',
    lastCandleDate: '2026-12-02',
    barsAnalyzed: 450
  });
  assert.equal(smallRec.setupKey, '123_COMPRA');
  assert.equal(smallRec.totalTrades, 5);
  assert.equal(smallRec.winningTrades, 3);
  assert.equal(smallRec.losingTrades, 2);
  assert.equal(smallRec.winRate, 0.6);
  assert.equal(smallRec.expectancyR, 0.5);
  assert.equal(smallRec.profitFactor, 2.25);
  assert.equal(smallRec.confidenceLevel, 'LOW');
  assert.equal(smallRec.status, 'CALCULATED');
});

test('Stage 1: persistência, atualização sem duplicidade e separação estrita por ativo, setup, regime e versão', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'htt-stats-s1-'));
  const storePath = path.join(tmpDir, 'asset-setup-statistics.json');

  try {
    const base = Model.aggregateTradesToStatRecord(
      Array.from({ length: 20 }, (_, i) => ({
        entryDate: `2025-01-${String((i % 20) + 1).padStart(2, '0')}`,
        exitDate: `2025-01-${String((i % 20) + 2).padStart(2, '0')}`,
        resultR: i % 3 === 0 ? -1.0 : 1.5
      })),
      { symbol: 'PETR4', setupKey: '123_COMPRA', marketRegime: 'POSITIVE', lastCandleDate: '2026-12-01' }
    );

    const first = await Store.upsertStat(base, { storePath });
    assert.ok(first.id);
    assert.equal(first.totalTrades, 20);

    // Atualiza mesma chave composta => deve manter o mesmo id sem duplicar
    const updated = await Store.upsertStat({ ...base, totalTrades: 22, winningTrades: 15, lastCandleDate: '2026-12-02' }, { storePath });
    assert.equal(updated.id, first.id);
    assert.equal(updated.totalTrades, 22);

    // Grava regime ALL para o mesmo ativo/setup => deve ser registro separado
    await Store.upsertStat({ ...base, marketRegime: 'ALL', totalTrades: 35, winningTrades: 21 }, { storePath });

    // Grava setup INSIDE_BAR para o mesmo ativo => registro separado
    await Store.upsertStat({ ...base, setupKey: 'INSIDE_BAR', totalTrades: 18, winningTrades: 11 }, { storePath });

    const queriedAll = await Store.queryStats({ symbol: 'PETR4', marketRegime: 'BOTH' }, { storePath });
    assert.equal(queriedAll.total, 3);

    const posOnly = await Store.getStat({ symbol: 'PETR4', setupKey: '123_COMPRA', marketRegime: 'POSITIVE' }, { storePath });
    const allOnly = await Store.getStat({ symbol: 'PETR4', setupKey: '123_COMPRA', marketRegime: 'ALL' }, { storePath });
    assert.equal(posOnly.totalTrades, 22);
    assert.equal(allOnly.totalTrades, 35);

    // Marcação de stale funciona por ativo
    const staleCount = await Store.markStaleForSymbols(['PETR4'], { storePath });
    assert.equal(staleCount, 3);
    const afterStale = await Store.getStat({ symbol: 'PETR4', setupKey: '123_COMPRA', marketRegime: 'POSITIVE' }, { storePath });
    assert.equal(afterStale.status, 'STALE');
  } finally {
    Store.invalidateLocalCache(storePath);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
