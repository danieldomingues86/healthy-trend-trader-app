'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const service = require('../src/market-cycle-simulator');

test('getOverview loads real IBOV, IFIX, and BDRX caches with full SMA 200 warmup for 2026', async () => {
  const overview = await service.getOverview({ year: 2026, confirmDays: 3 });
  assert.equal(overview.selectedYear, 2026);
  assert.ok(overview.availableYears.includes(2026));
  assert.ok(overview.availableYears.includes(2025));
  assert.equal(overview.strategyCoverage.status, 'FULL');

  const ids = overview.markets.map(m => m.id);
  assert.ok(ids.includes('IBOV'));
  assert.ok(ids.includes('IFIX'));
  assert.ok(ids.includes('BDRX'));

  for (const m of overview.markets) {
    assert.equal(m.hasData, true, `${m.id} should have real 2026 data`);
    assert.ok(m.totalSessions >= 200, `${m.id} should have >=200 sessions in 2026`);
    assert.equal(m.insufficientSessions, 0, `${m.id} should have 0 INSUFFICIENT_DATA in 2026 thanks to 2024+2025 warmup`);
    assert.ok(m.periods.length >= 1);
    assert.equal(typeof m.yearReturnPct, 'number');
  }
});

test('getOverview honestly reports INSUFFICIENT_DATA for 2024 warmup period', async () => {
  const overview = await service.getOverview({ year: 2024 });
  assert.equal(overview.selectedYear, 2024);
  assert.equal(overview.strategyCoverage.status, 'UNAVAILABLE');
  const ibov = overview.markets.find(m => m.id === 'IBOV');
  assert.ok(ibov.insufficientSessions >= 190);
});

test('getOverview rejects unavailable year with HTTP 400', async () => {
  await assert.rejects(
    () => service.getOverview({ year: 1999 }),
    (err) => err.status === 400
  );
});

test('runComparison executes real Sim A (unfiltered) vs Sim B (filtered) on IBOV 2026', async () => {
  const res = await service.runComparison({
    year: 2026,
    marketId: 'IBOV',
    scenarioId: 'CENARIO_01_CONTRACAO_RETOMADA',
    positionPolicy: '2R',
    filterPolicy: { UP: 'ALLOW', SIDEWAYS: 'REDUCE', DOWN: 'BLOCK', reduceFactor: 0.5, confirmDays: 3 }
  });

  assert.equal(res.selectedYear, 2026);
  assert.equal(res.results.length, 1);
  const item = res.results[0];
  assert.equal(item.market.id, 'IBOV');
  assert.equal(item.comparison.premisesIdentical, true);
  assert.ok(item.premises.symbolsEvaluated > 50);
  assert.ok(item.premises.tradingSessions > 200);
  assert.equal(typeof item.comparison.scenarioA.metrics.totalReturnPct, 'number');
  assert.equal(typeof item.comparison.scenarioB.metrics.totalReturnPct, 'number');
  assert.ok(Array.isArray(item.comparison.phaseBreakdown.unfiltered));
  assert.ok(Array.isArray(item.comparison.insights));
  assert.ok(item.comparison.conclusion.length > 20);
  // Zero look-ahead / identical universe verification
  assert.equal(item.comparison.scenarioA.metrics.initialCapital, item.comparison.scenarioB.metrics.initialCapital);
});

test('runComparison supports SMA20_ONLY mode with real IBOV 2026 data', async () => {
  const overview20 = await service.getOverview({ year: 2026, regimeMode: 'SMA20_ONLY', confirmDays: 3 });
  assert.equal(overview20.regimeMode, 'SMA20_ONLY');
  assert.equal(overview20.methodology.regimeMode, 'SMA20_ONLY');

  const res = await service.runComparison({
    year: 2026,
    marketId: 'IBOV',
    scenarioId: 'CENARIO_01_CONTRACAO_RETOMADA',
    positionPolicy: '2R',
    filterPolicy: {
      regimeMode: 'SMA20_ONLY',
      UP: 'ALLOW',
      SIDEWAYS: 'REDUCE',
      DOWN: 'BLOCK',
      reduceFactor: 0.5,
      confirmDays: 3
    }
  });
  const comp = res.results[0].comparison;
  assert.equal(comp.filterPolicy.regimeMode, 'SMA20_ONLY');
  assert.equal(typeof comp.scenarioB.metrics.totalReturnPct, 'number');
  assert.ok(comp.audit.blockedSignalsCount + comp.audit.reducedSignalsCount + comp.audit.acceptedSignalsCount > 0);
});
