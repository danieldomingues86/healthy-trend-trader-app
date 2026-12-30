'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Model = require('./market-cycle-simulator-model.js');

function makeSeries(prices, startYear = 2024) {
  const rows = [];
  const d = new Date(Date.UTC(startYear, 0, 2));
  let i = 0;
  while (rows.length < prices.length) {
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) {
      const iso = d.toISOString().slice(0, 10);
      rows.push({ date: iso, close: prices[i++] });
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return rows;
}

test('classifyBenchmarkSeries marks <200 bars strictly as INSUFFICIENT_DATA', () => {
  const prices = Array.from({ length: 120 }, (_, i) => 100 + i * 0.2);
  const res = Model.classifyBenchmarkSeries(makeSeries(prices), { confirmDays: 3 });
  assert.equal(res.fullSeries.length, 120);
  assert.ok(res.fullSeries.every(p => p.regime === 'INSUFFICIENT_DATA'));
  assert.ok(res.fullSeries.every(p => p.sma200 === null));
});

test('classifyBenchmarkSeries is strictly causal (zero look-ahead truncation invariance)', () => {
  const prices = [];
  let p = 100;
  for (let i = 0; i < 420; i++) {
    if (i < 220) p += 0.4;
    else if (i < 300) p -= 0.7;
    else if (i < 340) p += 0.1;
    else p += 0.6;
    prices.push(Number(p.toFixed(2)));
  }
  const fullRows = makeSeries(prices);
  const fullClassified = Model.classifyBenchmarkSeries(fullRows, { confirmDays: 3 });

  for (const cut of [210, 260, 315, 360]) {
    const truncated = Model.classifyBenchmarkSeries(fullRows.slice(0, cut), { confirmDays: 3 });
    for (let i = 0; i < cut; i++) {
      assert.equal(
        truncated.fullSeries[i].regime,
        fullClassified.fullSeries[i].regime,
        `Look-ahead detected at index ${i} with truncation ${cut}`
      );
      assert.equal(truncated.fullSeries[i].sma20, fullClassified.fullSeries[i].sma20);
      assert.equal(truncated.fullSeries[i].sma200, fullClassified.fullSeries[i].sma200);
    }
  }
});

test('hysteresis confirmDays filters short-lived whipsaw noise', () => {
  // Steady uptrend for 230 bars, then a 2-bar dip (should NOT flip with confirmDays=3), then resume
  const prices = Array.from({ length: 230 }, (_, i) => 100 + i * 0.5);
  // 2 sharp dips below SMA 20 & SMA 200 (while SMA 20 is still > SMA 200 => rawDirection = SIDEWAYS)
  prices.push(90, 90);
  // resume uptrend
  prices.push(240, 242, 245);
  const res = Model.classifyBenchmarkSeries(makeSeries(prices), { confirmDays: 3 });
  assert.equal(res.fullSeries[229].regime, 'UP');
  assert.equal(res.fullSeries[230].rawDirection, 'SIDEWAYS');
  assert.equal(res.fullSeries[230].regime, 'UP'); // blocked by confirmDays=3
  assert.equal(res.fullSeries[231].regime, 'UP'); // still only 2 consecutive days

  // Now add 3 consecutive SIDEWAYS days -> must transition on the 3rd
  const pricesFlip = prices.slice(0, 230).concat([90, 90, 90, 89]);
  const resFlip = Model.classifyBenchmarkSeries(makeSeries(pricesFlip), { confirmDays: 3 });
  assert.equal(resFlip.fullSeries[232].regime, 'SIDEWAYS');
});

test('buildRegimePeriods groups contiguous blocks and computes real returns', () => {
  const yearSeries = [
    { date: '2026-01-02', close: 100, regime: 'UP', transitioned: true },
    { date: '2026-01-03', close: 105, regime: 'UP', transitioned: false },
    { date: '2026-02-02', close: 110, regime: 'UP', transitioned: false },
    { date: '2026-03-02', close: 108, regime: 'SIDEWAYS', transitioned: true },
    { date: '2026-03-03', close: 107, regime: 'SIDEWAYS', transitioned: false },
    { date: '2026-04-02', close: 99, regime: 'DOWN', transitioned: true }
  ];
  const periods = Model.buildRegimePeriods(yearSeries, 100);
  assert.equal(periods.length, 3);
  assert.equal(periods[0].regime, 'UP');
  assert.equal(periods[0].monthRangeLabel, 'Jan–Fev');
  assert.equal(periods[0].durationTradingDays, 3);
  assert.equal(periods[0].returnPct, 10);
  assert.equal(periods[1].regime, 'SIDEWAYS');
  assert.equal(periods[2].regime, 'DOWN');
  assert.ok(periods[2].returnPct < 0);
});

test('compareCycleScenarios computes exact deltas, opportunity cost, and descriptive insights without causality', () => {
  const regimeByDate = new Map([
    ['2026-01-10', 'UP'],
    ['2026-02-10', 'SIDEWAYS'],
    ['2026-03-10', 'DOWN']
  ]);
  const simA = {
    metadata: { config: { initialCapital: 100000 } },
    metrics: { netProfit: 8000, totalReturnPct: 8, totalTrades: 3, winningTrades: 2, losingTrades: 1, winRatePct: 66.67, profitFactor: 3, maxDrawdownPct: 4, maxDrawdownAmount: 4000, expectancyR: 0.9, exposurePct: 30 },
    trades: [
      { symbol: 'AAA3', signalDate: '2026-01-10', entryDate: '2026-01-11', exitDate: '2026-01-20', netPnl: 10000, rMultiple: 2, entryMarketCycleRegime: 'UP' },
      { symbol: 'BBB3', signalDate: '2026-02-10', entryDate: '2026-02-11', exitDate: '2026-02-20', netPnl: 2000, rMultiple: 1, entryMarketCycleRegime: 'SIDEWAYS' },
      { symbol: 'CCC3', signalDate: '2026-03-10', entryDate: '2026-03-11', exitDate: '2026-03-20', netPnl: -4000, rMultiple: -1, entryMarketCycleRegime: 'DOWN' }
    ]
  };
  const simB = {
    metadata: { config: { initialCapital: 100000 } },
    metrics: { netProfit: 11000, totalReturnPct: 11, totalTrades: 2, winningTrades: 2, losingTrades: 0, winRatePct: 100, profitFactor: null, maxDrawdownPct: 0, maxDrawdownAmount: 0, expectancyR: 1.5, exposurePct: 20 },
    trades: [
      { symbol: 'AAA3', signalDate: '2026-01-10', entryDate: '2026-01-11', exitDate: '2026-01-20', netPnl: 10000, rMultiple: 2, entryMarketCycleRegime: 'UP' },
      { symbol: 'BBB3', signalDate: '2026-02-10', entryDate: '2026-02-11', exitDate: '2026-02-20', netPnl: 1000, rMultiple: 1, entryMarketCycleRegime: 'SIDEWAYS' }
    ]
  };
  const decisionLog = [
    { status: 'ACCEPTED', symbol: 'AAA3', signalDate: '2026-01-10', regime: 'UP', exposureFactor: 1, reason: 'Permitida' },
    { status: 'REDUCED', symbol: 'BBB3', signalDate: '2026-02-10', regime: 'SIDEWAYS', exposureFactor: 0.5, reason: 'Reduzida 50%' },
    { status: 'BLOCKED', symbol: 'CCC3', signalDate: '2026-03-10', regime: 'DOWN', exposureFactor: 0, reason: 'Bloqueada em baixa' }
  ];

  const comp = Model.compareCycleScenarios({
    simA,
    simB,
    regimeByDate,
    periods: [],
    filterPolicy: Model.DEFAULT_FILTER_POLICY,
    decisionLog,
    marketId: 'IBOV',
    year: 2026
  });

  assert.equal(comp.deltas.totalReturnPct.abs, 3);
  assert.equal(comp.deltas.totalTrades.abs, -1);
  assert.equal(comp.audit.blockedSignalsCount, 1);
  assert.equal(comp.audit.reducedSignalsCount, 1);
  assert.equal(comp.audit.opportunityCostNetPnl, -4000);
  assert.ok(comp.insights.length >= 3);
  assert.ok(comp.insights.some(i => i.text.includes('Amostra reduzida')));
  assert.ok(!/causalidade garantida|compre|venda agora/i.test(comp.conclusion));
});

test('SMA20_ONLY and SMA200_ONLY modes classify causally with correct warmup', () => {
  // 60-bar steady uptrend: SMA 200 unavailable, but SMA 20 MUST classify UP after warmup!
  const up60 = Array.from({ length: 60 }, (_, i) => 100 + i * 1.2);
  const res20 = Model.classifyBenchmarkSeries(makeSeries(up60), { regimeMode: 'SMA20_ONLY', confirmDays: 2 });
  assert.equal(res20.methodology.regimeMode, 'SMA20_ONLY');
  assert.equal(res20.fullSeries[0].regime, 'INSUFFICIENT_DATA');
  assert.equal(res20.fullSeries[59].regime, 'UP');

  // Downtrend after uptrend with 260 bars: SMA200_ONLY detects UP early then turns SIDEWAYS/DOWN causally
  const seq = [];
  for (let i = 0; i < 230; i++) seq.push(100 + i * 0.5);
  for (let i = 0; i < 60; i++) seq.push(215 - i * 1.8);
  const rows = makeSeries(seq);
  const full200 = Model.classifyBenchmarkSeries(rows, { regimeMode: 'SMA200_ONLY', confirmDays: 3 });
  const trunc200 = Model.classifyBenchmarkSeries(rows.slice(0, 250), { regimeMode: 'SMA200_ONLY', confirmDays: 3 });
  assert.equal(full200.methodology.regimeMode, 'SMA200_ONLY');
  assert.equal(full200.fullSeries[220].regime, 'UP');
  assert.equal(full200.fullSeries[289].regime, 'DOWN');
  for (let i = 0; i < 250; i++) {
    assert.equal(trunc200.fullSeries[i].regime, full200.fullSeries[i].regime);
  }
});
