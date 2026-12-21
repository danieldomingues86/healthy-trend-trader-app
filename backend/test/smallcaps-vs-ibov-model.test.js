const test = require('node:test');
const assert = require('node:assert/strict');
const Model = require('../src/smallcaps-vs-ibov-model');

function makeSyntheticCandles(days = 260, startPrice = 10, drift = 0.002, volume = 5_000_000) {
  const out = [];
  let px = startPrice;
  const d = new Date('2025-01-02T12:00:00Z');
  let i = 0;
  while (out.length < days) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) {
      const wave = Math.sin(i / 6) * 0.02;
      const open = px;
      const close = Math.max(1, open * (1 + drift + wave * 0.35));
      const high = Math.max(open, close) * 1.015;
      const low = Math.min(open, close) * 0.985;
      out.push({
        time: d.toISOString().slice(0, 10),
        open: Number(open.toFixed(2)),
        high: Number(high.toFixed(2)),
        low: Number(low.toFixed(2)),
        close: Number(close.toFixed(2)),
        volume
      });
      px = close;
      i++;
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

test('computeIndicators: calculates SMA 7, SMA 200, Slow Stochastic (8,3,3) and ADTV60', () => {
  const candles = makeSyntheticCandles(240, 10, 0.001, 2_000_000);
  const ind = Model.computeIndicators(candles);
  assert.equal(ind.smaFast[5], null);
  assert.ok(ind.smaFast[6] > 0);
  assert.equal(ind.smaSlow[198], null);
  assert.ok(ind.smaSlow[199] > 0);
  assert.ok(ind.slowK[20] >= 0 && ind.slowK[20] <= 100);
  assert.ok(ind.slowD[20] >= 0 && ind.slowD[20] <= 100);
  assert.ok(ind.adtv60[60] === 2_000_000);
});

test('runComparison: enforces point-in-time separation, Grade A/B/C only, and IS/OOS split', () => {
  const stocks = {
    LARG3: makeSyntheticCandles(280, 20, 0.0018, 80_000_000),
    LIQD4: makeSyntheticCandles(280, 15, 0.0012, 60_000_000),
    SMAL3: makeSyntheticCandles(280, 8, 0.0022, 4_000_000),
    MINI4: makeSyntheticCandles(280, 6, 0.0015, 3_000_000)
  };
  const ibovSeries = stocks.LARG3.map((c) => ({ time: c.time, close: c.close * 6000 }));
  const smllSeries = stocks.SMAL3.map((c) => ({ time: c.time, close: c.close * 250 }));

  const res = Model.runComparison(
    {
      initialCapital: 100000,
      startDate: stocks.LARG3[205].time,
      endDate: stocks.LARG3[stocks.LARG3.length - 1].time,
      ibovLiquidTopN: 2,
      smallCapMinAdtv: 1_000_000,
      smallCapMaxAdtv: 25_000_000
    },
    { stocks, excluded: { nonStockSuffix: 0, insufficientHistory: 0 }, ibovSeries, smllSeries }
  );

  assert.equal(res.dataSummary.totalStocksLoaded, 4);
  assert.ok(res.universes.smallCaps.equityCurve.length > 50);
  assert.ok(res.universes.ibovLiquid.equityCurve.length > 50);
  assert.ok(res.universes.ibovBenchmark.equityCurve.length > 50);

  // Nunca executa Grade D nem Grade A+
  for (const u of [res.universes.smallCaps, res.universes.ibovLiquid]) {
    for (const tr of u.trades) {
      assert.ok(['A', 'B', 'C'].includes(tr.grade), `Grade inválido: ${tr.grade}`);
      assert.ok(tr.exitDate >= tr.entryDate, 'Sem look-ahead temporal');
    }
    assert.deepEqual(Object.keys(u.stats.byGrade).sort(), ['A', 'B', 'C']);
  }

  assert.ok(res.validation.splitDate);
  const csv = Model.toComparisonCsv(res);
  assert.match(csv, /Small Caps/);
  assert.match(csv, /Ibovespa Liquido/);
  assert.match(csv, /Benchmark IBOV/);
});

test('pairedTTest: identifies insufficient sample and computes spread statistics', () => {
  const short = Model.pairedTTest([{ month: '2026-01', returnPct: 2 }], [{ month: '2026-01', returnPct: 1 }]);
  assert.equal(short.significant95, false);

  const a = [
    { month: '2026-01', returnPct: 4.0 },
    { month: '2026-02', returnPct: 3.5 },
    { month: '2026-03', returnPct: 4.2 },
    { month: '2026-04', returnPct: 3.8 }
  ];
  const b = [
    { month: '2026-01', returnPct: 1.0 },
    { month: '2026-02', returnPct: 0.8 },
    { month: '2026-03', returnPct: 1.1 },
    { month: '2026-04', returnPct: 0.9 }
  ];
  const res = Model.pairedTTest(a, b);
  assert.equal(res.n, 4);
  assert.ok(res.meanDiffPct > 2.5);
  assert.equal(res.significant95, true);
});
