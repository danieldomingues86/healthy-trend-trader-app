'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const gmService = require('../src/golden-method-simulator.js');

test('Golden Method backend service exports runSimulation, compareScenarios, and listHistory', () => {
  assert.equal(typeof gmService.runSimulation, 'function');
  assert.equal(typeof gmService.compareScenarios, 'function');
  assert.equal(typeof gmService.listHistory, 'function');
});

test('Golden Method backend runSimulation rejects inverted custom dates cleanly', async () => {
  await assert.rejects(
    async () => gmService.runSimulation({ startDate: '2026-10-01', endDate: '2026-01-01' }),
    /data inicial/i
  );
});

test('Golden Method backend runSimulation executes Cenário 01 & Cenário 02 with versioned metadata and history isolation', async () => {
  const r1 = await gmService.runSimulation({
    scenarioId: 'CENARIO_01_CONTRACAO_RETOMADA',
    universe: 'IBOV',
    market: 'B3',
    symbols: ['PETR4', 'VALE3', 'ITUB4', 'WEGE3', 'BBAS3'],
    period: '365',
    initialCapital: 500000,
    framework: { version: 2, params: { smaLongPeriod: 200, smaMidPeriod: 20, keltnerMultiplier: 2.0 } },
    positionManagement: { policyId: '2R', riskPerTradePct: 1.0 }
  });

  assert.equal(r1.methodology, 'METODO_OURO');
  assert.equal(r1.metadata.framework.version, 2);
  assert.equal(r1.metadata.scenario.id, 'CENARIO_01_CONTRACAO_RETOMADA');
  assert.ok(r1.runId, 'Must assign unique runId');
  assert.ok(r1.metrics && typeof r1.metrics.totalTrades === 'number');
  assert.ok(Array.isArray(r1.exitBreakdownTable));
  for (const row of r1.exitBreakdownTable) {
    assert.notEqual(row.code, 'SMA7');
    assert.notEqual(row.code, '7D');
  }

  const cmp = await gmService.compareScenarios({
    universe: 'IBOV',
    market: 'B3',
    symbols: ['PETR4', 'VALE3', 'ITUB4', 'WEGE3', 'BBAS3'],
    period: '365',
    initialCapital: 500000,
    framework: { version: 2, params: { smaLongPeriod: 200, smaMidPeriod: 20, keltnerMultiplier: 2.0 } },
    positionManagement: { policyId: 'PARTIAL_50_2R_SMA20', riskPerTradePct: 1.0 }
  });

  assert.equal(cmp.methodology, 'METODO_OURO');
  assert.equal(cmp.comparisonRows.length, 20);
  assert.equal(cmp.cenario01.metadata.scenario.id, 'CENARIO_01_CONTRACAO_RETOMADA');
  assert.equal(cmp.cenario02.metadata.scenario.id, 'CENARIO_02_ROMPIMENTO_EXPANSAO');

  const hist = gmService.listHistory();
  assert.ok(Array.isArray(hist) && hist.length >= 1, 'History should record executed runs');
  assert.equal(hist[0].frameworkVersion, 2);
});

test('Golden Method backend IBOV universe with assetClasses=null excludes BDRs (e.g. AAPL34) and returns chartCandles', async () => {
  const res = await gmService.runSimulation({
    scenarioId: 'CENARIO_01_CONTRACAO_RETOMADA',
    universe: 'IBOV',
    assetClasses: null,
    market: 'B3',
    period: '365',
    initialCapital: 500000,
    positionManagement: { policyId: '2R', riskPerTradePct: 1.0 }
  });
  for (const t of res.trades || []) {
    assert.ok(!/(34|35|39)$/.test(String(t.symbol || '')), `IBOV universe must not include BDR ticker ${t.symbol}`);
    assert.ok(Array.isArray(t.chartCandles) && t.chartCandles.length > 0, `Backend trade ${t.id} must preserve chartCandles`);
  }
});
