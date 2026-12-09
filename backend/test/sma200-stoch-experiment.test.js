const test = require('node:test');
const assert = require('node:assert/strict');
const experimentService = require('../src/sma200-stoch-experiment');

test('runExperiment executes isolated SMA200+SMA20+Stoch simulation on B3 IBOV', async () => {
  const res = await experimentService.runExperiment({
    userId: 'test-user-exp',
    universe: 'IBOV',
    market: 'B3',
    period: '730',
    initialCapital: 100000
  });

  assert.equal(res.isolated, true);
  assert.equal(res.experimentId, 'SMA200_SMA20_STOCH_V1');
  assert.equal(res.parameters.timeframe, 'DAILY');
  assert.equal(res.parameters.direction, 'LONG');
  assert.equal(res.parameters.minDailyTrades, 500);
  assert.ok(res.metrics && Number.isFinite(res.metrics.totalTrades));
  assert.ok(Array.isArray(res.trades));
  assert.ok(res.breakdowns && Array.isArray(res.breakdowns.byAsset));
  assert.ok(res.breakdowns && Array.isArray(res.breakdowns.byPeriod));
  assert.ok(res.breakdowns && Array.isArray(res.breakdowns.byRegime));

  const history = experimentService.listHistory('test-user-exp');
  assert.ok(history.some(h => h.id === res.id));
});

test('compareWithCurrentSimulator keeps experiment and baseline isolated', async () => {
  const out = await experimentService.compareWithCurrentSimulator({
    userId: 'test-user-exp',
    experimentOptions: {
      universe: 'IBOV',
      market: 'B3',
      period: '365',
      initialCapital: 100000
    },
    baselineMetrics: {
      totalTrades: 12,
      winRate: 58.33,
      expectancyR: 0.45,
      profitFactor: 1.75,
      avgWinPct: 7.5,
      avgLossPct: -3.2,
      totalRMultiple: 5.4,
      maxDrawdownPct: 4.1,
      avgMaePct: -1.8,
      avgMfePct: 5.9,
      totalReturnPct: 14.2
    }
  });

  assert.ok(out.experimentResult);
  assert.ok(out.comparison);
  assert.equal(out.comparison.isolatedComparison, true);
  assert.equal(out.comparison.baseline.totalTrades, 12);
});
