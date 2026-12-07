'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const Model = require('../../frontend/asset-setup-stats-model');
const Store = require('../src/asset-setup-stats-store');
const Engine = require('../src/asset-setup-stats-engine');

function buildSyntheticSeriesWithKnownInsideBar() {
  const candles = [];
  let price = 20;
  const d = new Date('2025-01-02T12:00:00Z');
  const nextDate = () => {
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
    const iso = d.toISOString().slice(0, 10);
    d.setUTCDate(d.getUTCDate() + 1);
    return iso;
  };

  // 30 pregões de aquecimento em leve alta
  for (let i = 0; i < 30; i += 1) {
    const open = Number(price.toFixed(2));
    const close = Number((price + 0.15).toFixed(2));
    candles.push({
      time: nextDate(),
      open,
      high: Number((close + 0.1).toFixed(2)),
      low: Number((open - 0.1).toFixed(2)),
      close,
      trades: 1500
    });
    price = close;
  }

  // Barra-mãe (idx 30)
  candles.push({
    time: nextDate(),
    open: 24.5,
    high: 26.0,
    low: 24.0,
    close: 25.6,
    trades: 2000
  });

  // Inside Bar (idx 31): high < 26.0, low > 24.0 => entry = 25.51, stop = 23.99 (risk = 1.52, +2R = 28.55)
  candles.push({
    time: nextDate(),
    open: 25.0,
    high: 25.5,
    low: 24.6,
    close: 25.2,
    trades: 1800
  });

  // Pregão seguinte (idx 32): rompe 25.51 => entra em 25.51
  candles.push({
    time: nextDate(),
    open: 25.3,
    high: 26.2,
    low: 25.1,
    close: 26.1,
    trades: 2500
  });

  // Impulso forte até +2R (28.55+) => parcial 50% em +2R
  for (let i = 0; i < 4; i += 1) {
    const base = 26.2 + i * 0.8;
    candles.push({
      time: nextDate(),
      open: Number(base.toFixed(2)),
      high: Number((base + 1.0).toFixed(2)),
      low: Number((base - 0.1).toFixed(2)),
      close: Number((base + 0.7).toFixed(2)),
      trades: 2200
    });
  }

  // Fechamento abaixo da SMA 7 => encerra o runner (50% restante)
  candles.push({
    time: nextDate(),
    open: 28.0,
    high: 28.1,
    low: 26.0,
    close: 26.2,
    trades: 2100
  });

  return candles;
}

test('Stage 2: motor executa backtest oficial (Inside Bar + parcial 50% em 2R + runner SMA 7) e separa regimes ALL vs POSITIVE', () => {
  const candles = buildSyntheticSeriesWithKnownInsideBar();
  const benchMap = new Map();
  candles.forEach((c) => benchMap.set(c.time, Model.MARKET_REGIMES.POSITIVE));

  const res = Engine.backtestAssetSetups('TEST3', candles, {
    benchmarkDateMap: benchMap,
    market: 'IBOV'
  });

  const ibAll = res.records.find((r) => r.setupKey === 'INSIDE_BAR' && r.marketRegime === 'ALL');
  const ibPos = res.records.find((r) => r.setupKey === 'INSIDE_BAR' && r.marketRegime === 'POSITIVE');
  const ibDef = res.records.find((r) => r.setupKey === 'INSIDE_BAR' && r.marketRegime === 'DEFENSIVE');

  assert.ok(ibAll && ibPos && ibDef);
  assert.equal(ibAll.totalTrades, 1);
  assert.equal(ibAll.winningTrades, 1);
  assert.equal(ibPos.totalTrades, 1);
  assert.equal(ibDef.totalTrades, 0);
  assert.equal(ibDef.winRate, null);
  assert.ok(ibAll.totalR > 1.0, `Esperado resultado > +1R após parcial 2R + runner, veio ${ibAll.totalR}`);
});

test('Stage 2: zero look-ahead bias na detecção de gatilhos oficiais', () => {
  const candles = buildSyntheticSeriesWithKnownInsideBar();
  const idx = 31; // Inside Bar
  const withoutFuture = Engine.detectOfficialSetupsAtIndex(candles.slice(0, idx + 1), idx);
  const withFuture = Engine.detectOfficialSetupsAtIndex(candles, idx);
  assert.deepEqual(withFuture, withoutFuture);
  assert.equal(withFuture.some((s) => s.setupKey === 'INSIDE_BAR'), true);
});

test('Stage 2: atualização incremental processa somente ativos novos ou com novo candle diário', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'htt-stats-s2-'));
  const storePath = path.join(tmpDir, 'stats.json');
  const checkpointPath = path.join(tmpDir, 'checkpoint.json');

  try {
    const c1 = buildSyntheticSeriesWithKnownInsideBar();
    const c2 = buildSyntheticSeriesWithKnownInsideBar();
    const historyMap = new Map([
      ['PETR4', c1],
      ['WEGE3', c2]
    ]);
    const benchMap = { IBOV: new Map(c1.map((c) => [c.time, 'POSITIVE'])), IFIX: new Map(), BDRX: new Map() };

    // 1. Carga inicial (2 ativos)
    const run1 = await Engine.runBatchUpdate({
      mode: 'INCREMENTAL',
      batchSize: 1,
      historyMap,
      benchmarkRegimeMap: benchMap,
      storePath,
      checkpointPath
    });
    assert.equal(run1.processed, 2);
    assert.equal(run1.skippedUpToDate, 0);
    assert.equal(run1.succeeded, 2);

    // 2. Segunda rodada incremental sem novos candles => 0 processados, 2 pulados
    const run2 = await Engine.runBatchUpdate({
      mode: 'INCREMENTAL',
      batchSize: 1,
      historyMap,
      benchmarkRegimeMap: benchMap,
      storePath,
      checkpointPath
    });
    assert.equal(run2.processed, 0);
    assert.equal(run2.skippedUpToDate, 2);

    // 3. Novo candle diário apenas em PETR4 => recalcula somente PETR4 (1 processado, 1 pulado)
    historyMap.set('PETR4', c1.concat([{
      time: '2025-03-10',
      open: 26.2,
      high: 26.8,
      low: 26.0,
      close: 26.6,
      trades: 2300
    }]));
    const run3 = await Engine.runBatchUpdate({
      mode: 'INCREMENTAL',
      batchSize: 2,
      historyMap,
      benchmarkRegimeMap: benchMap,
      storePath,
      checkpointPath
    });
    assert.equal(run3.processed, 1);
    assert.equal(run3.skippedUpToDate, 1);
    assert.equal(run3.lastProcessedSymbol, 'PETR4');
  } finally {
    Store.invalidateLocalCache(storePath);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
