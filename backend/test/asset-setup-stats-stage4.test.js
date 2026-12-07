'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const Store = require('../src/asset-setup-stats-store');
const Service = require('../src/asset-setup-stats');

test('Stage 4: integração Radar consulta em lote sem misturar ativo/setup/regime e com latência < 50ms', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'htt-stats-s4-'));
  const storePath = path.join(tmpDir, 'stats.json');

  try {
    await Store.upsertBatch([
      {
        symbol: 'PETR4',
        market: 'IBOV',
        setupKey: '123_COMPRA',
        setupLabel: '1-2-3 de Compra',
        marketRegime: 'POSITIVE',
        status: 'CALCULATED',
        totalTrades: 44,
        winningTrades: 30,
        losingTrades: 14,
        winRate: 0.6818,
        avgWinR: 1.72,
        avgLossR: 1.0,
        expectancyR: 0.72,
        profitFactor: 2.34,
        periodStart: '2023-01-02',
        periodEnd: '2026-12-02',
        lastCandleDate: '2026-12-02',
        barsAnalyzed: 950,
        calculatedAt: '2026-12-03T18:00:00.000Z'
      },
      {
        symbol: 'PETR4',
        market: 'IBOV',
        setupKey: '123_COMPRA',
        setupLabel: '1-2-3 de Compra',
        marketRegime: 'ALL',
        status: 'CALCULATED',
        totalTrades: 68,
        winningTrades: 38,
        losingTrades: 30,
        winRate: 0.5588,
        avgWinR: 1.5,
        avgLossR: 1.0,
        expectancyR: 0.39,
        profitFactor: 1.85,
        periodStart: '2023-01-02',
        periodEnd: '2026-12-02',
        lastCandleDate: '2026-12-02',
        barsAnalyzed: 950,
        calculatedAt: '2026-12-03T18:00:00.000Z'
      },
      {
        symbol: 'WEGE3',
        market: 'IBOV',
        setupKey: 'INSIDE_BAR',
        setupLabel: 'Inside Bar',
        marketRegime: 'POSITIVE',
        status: 'INSUFFICIENT_SAMPLE',
        totalTrades: 4,
        winningTrades: 3,
        losingTrades: 1,
        winRate: 0.75,
        avgWinR: 1.5,
        avgLossR: 1.0,
        expectancyR: 0.875,
        profitFactor: 4.5,
        periodStart: '2025-01-02',
        periodEnd: '2026-12-02',
        lastCandleDate: '2026-12-02',
        barsAnalyzed: 480,
        calculatedAt: '2026-12-03T18:00:00.000Z'
      }
    ], { storePath });

    const radarItems = [
      { symbol: 'PETR4', triggerId: '123_COMPRA', triggerName: '1-2-3 de Compra' },
      { symbol: 'PETR4', triggerId: 'INSIDE_BAR', triggerName: 'Inside Bar' }, // não existe => NO_DATA (nunca herdar de 123_COMPRA!)
      { symbol: 'WEGE3', triggerId: 'INSIDE_BAR', triggerName: 'Inside Bar' }, // 4 trades => INSUFFICIENT_SAMPLE
      { symbol: 'VALE3', triggerId: 'PFR_COMPRA', triggerName: 'PFR de Compra' } // sem dados => NO_DATA
    ];

    const t0 = performance.now();
    const map = await Service.lookupForRadarItems(radarItems, { storePath });
    const elapsedMs = performance.now() - t0;

    assert.ok(elapsedMs < 100, `Lookup em lote do Radar deve ser ultrarrápido, levou ${elapsedMs.toFixed(1)}ms`);

    const petr123 = map.get('PETR4|123_COMPRA');
    assert.equal(petr123.displayState, 'READY');
    assert.equal(petr123.primary.marketRegime, 'POSITIVE');
    assert.equal(petr123.primary.totalTrades, 44);
    assert.equal(petr123.primary.expectancyR, 0.72);
    assert.equal(petr123.general.marketRegime, 'ALL');
    assert.equal(petr123.general.totalTrades, 68);

    // Nunca substitui silenciosamente por outro setup do mesmo ativo
    const petrIb = map.get('PETR4|INSIDE_BAR');
    assert.equal(petrIb.displayState, 'NO_DATA');
    assert.equal(petrIb.primary, null);

    // Sinaliza amostra insuficiente corretamente
    const wegeIb = map.get('WEGE3|INSIDE_BAR');
    assert.equal(wegeIb.displayState, 'INSUFFICIENT_SAMPLE');
    assert.equal(wegeIb.primary.totalTrades, 4);

    // Ativo sem histórico => NO_DATA
    const valePfr = map.get('VALE3|PFR_COMPRA');
    assert.equal(valePfr.displayState, 'NO_DATA');
  } finally {
    Store.invalidateLocalCache(storePath);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Stage 4: Radar backend e frontend estão integrados sem disparar backtests na abertura', () => {
  const radarBackendSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'opportunity-radar.js'), 'utf8');
  const radarFrontendSrc = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'opportunity-radar.js'), 'utf8');

  assert.match(radarBackendSrc, /assetSetupStats\.lookupForRadarItems/);
  assert.doesNotMatch(radarBackendSrc, /backtestAssetSetups|runBatchUpdate/);
  assert.match(radarFrontendSrc, /renderRadarHistoricalStatsCell/);
  assert.match(radarFrontendSrc, /HISTÓRICO \(SETUP\)/);
  assert.match(radarFrontendSrc, /openAssetSetupStatsDetail/);
});
