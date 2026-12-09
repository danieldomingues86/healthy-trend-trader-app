const test = require('node:test');
const assert = require('node:assert/strict');
const TickerChartModel = require('./ticker-chart-model.js');

const SAMPLE_DAILY = [
  { time: '2026-11-02', open: 10, high: 12, low: 9, close: 11, volume: 100 },
  { time: '2026-11-03', open: 11, high: 14, low: 10, close: 13, volume: 200 },
  { time: '2026-11-06', open: 13, high: 15, low: 12, close: 14, volume: 150 },
  { time: '2026-11-09', open: 14, high: 16, low: 13, close: 15, volume: 120 },
  { time: '2026-11-10', open: 15, high: 17, low: 11, close: 12, volume: 180 },
  { time: '2026-12-01', open: 12, high: 19, low: 11, close: 18, volume: 300 }
];

test('aggregateOhlcByTimeframe keeps daily bars unchanged for 1D', () => {
  const daily = TickerChartModel.aggregateOhlcByTimeframe(SAMPLE_DAILY, '1D');
  assert.equal(daily.length, SAMPLE_DAILY.length);
  assert.deepEqual(daily, SAMPLE_DAILY);
});

test('aggregateOhlcByTimeframe aggregates ISO weeks accurately for 1W', () => {
  const weekly = TickerChartModel.aggregateOhlcByTimeframe(SAMPLE_DAILY, '1W');
  assert.equal(weekly.length, 3);
  assert.deepEqual(weekly[0], {
    time: '2026-11-06',
    open: 10,
    high: 15,
    low: 9,
    close: 14,
    volume: 450
  });
  assert.deepEqual(weekly[1], {
    time: '2026-11-10',
    open: 14,
    high: 17,
    low: 11,
    close: 12,
    volume: 300
  });
  assert.deepEqual(weekly[2], {
    time: '2026-12-01',
    open: 12,
    high: 19,
    low: 11,
    close: 18,
    volume: 300
  });
});

test('aggregateOhlcByTimeframe aggregates calendar months accurately for 1M', () => {
  const monthly = TickerChartModel.aggregateOhlcByTimeframe(SAMPLE_DAILY, '1M');
  assert.equal(monthly.length, 2);
  assert.deepEqual(monthly[0], {
    time: '2026-11-10',
    open: 10,
    high: 17,
    low: 9,
    close: 12,
    volume: 750
  });
  assert.deepEqual(monthly[1], {
    time: '2026-12-01',
    open: 12,
    high: 19,
    low: 11,
    close: 18,
    volume: 300
  });
});
