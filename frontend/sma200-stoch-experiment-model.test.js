const test = require('node:test');
const assert = require('node:assert/strict');
const Model = require('./sma200-stoch-experiment-model.js');

function buildSyntheticDailySeries({
  days = 260,
  startPrice = 20,
  trendSlope = 0.08,
  patternAt = 225,
  tradesCount = 1200
} = {}) {
  const candles = [];
  const startMs = Date.UTC(2025, 0, 2);
  let dayIdx = 0;

  for (let i = 0; i < days; i++) {
    const dt = new Date(startMs + dayIdx * 86400000);
    while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6) {
      dayIdx++;
      dt.setTime(startMs + dayIdx * 86400000);
    }
    const date = dt.toISOString().slice(0, 10);
    let close = startPrice + i * trendSlope;
    let open = close - 0.1;
    let high = Math.max(open, close) + 0.45;
    let low = Math.min(open, close) - 0.45;

    // Cria padrão 1-2-3 de Compra claro no índice patternAt
    if (i === patternAt - 2) {
      low = close - 0.3;
    } else if (i === patternAt - 1) {
      close -= 1.2;
      open = close + 0.2;
      low = close - 0.9; // mínima mais baixa do candle 2
      high = open + 0.3;
    } else if (i === patternAt) {
      close = candles[i - 1].close + 0.9;
      open = candles[i - 1].close + 0.1;
      low = candles[i - 1].low + 0.4; // mínima mais alta que candle 2
      high = close + 0.3;
    } else if (i === patternAt + 1) {
      // Rompe a máxima do candle 3 em T+1 e sobe
      open = candles[i - 1].high + 0.15;
      close = open + 1.8;
      high = close + 0.5;
      low = open - 0.2;
    } else if (i > patternAt + 1) {
      close += (i - patternAt) * 0.6;
      open = close - 0.1;
      high = close + 0.45;
      low = open - 0.3;
    }

    candles.push({
      date,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume: 5000000,
      trades: tradesCount
    });
    dayIdx++;
  }
  return candles;
}

test('validateConfig enforces DAILY timeframe and LONG direction only', () => {
  assert.throws(() => Model.validateConfig({ timeframe: 'WEEKLY' }), /Diário/i);
  assert.throws(() => Model.validateConfig({ direction: 'SHORT' }), /LONG/i);
  const valid = Model.validateConfig({});
  assert.equal(valid.timeframe, 'DAILY');
  assert.equal(valid.direction, 'LONG');
  assert.equal(valid.minDailyTrades, 500);
});

test('rejects signals when SMA 200 is descending (mandatory structural filter)', () => {
  const downtrend = buildSyntheticDailySeries({
    days: 260,
    startPrice: 80,
    trendSlope: -0.12,
    patternAt: 225,
    tradesCount: 1500
  });
  const res = Model.simulateSymbol('DOWN3', downtrend);
  assert.equal(res.trades.length, 0);
});

test('enforces historical liquidity gate (>= 500 trades/day on signal date T) with 1-2-3 / Inside Bar triggers', () => {
  const illiquid = buildSyntheticDailySeries({
    days: 260,
    startPrice: 20,
    trendSlope: 0.09,
    patternAt: 225,
    tradesCount: 350
  });
  const resIlliquid = Model.simulateSymbol('ILLQ3', illiquid);
  assert.equal(resIlliquid.trades.length, 0);

  const liquid = buildSyntheticDailySeries({
    days: 260,
    startPrice: 20,
    trendSlope: 0.09,
    patternAt: 225,
    tradesCount: 1200
  });
  const resLiquid = Model.simulateSymbol('LIQ3', liquid);
  assert.ok(resLiquid.trades.length >= 1, 'Expected at least 1 trade when SMA200 is rising and liquidity >= 500');
  assert.equal(resLiquid.trades[0].experimentId, Model.EXPERIMENT_ID);
  assert.equal(resLiquid.trades[0].timeframe, 'DAILY');
  assert.equal(resLiquid.trades[0].direction, 'LONG');
  assert.ok(['1-2-3 de Compra', 'Inside Bar'].includes(resLiquid.trades[0].triggerName));
  assert.ok(Number.isFinite(resLiquid.trades[0].indicatorsAtSignal.keltnerUpper));
  assert.ok(Number.isFinite(resLiquid.trades[0].indicatorsAtSignal.keltnerLower));
  assert.ok(resLiquid.trades[0].liquidityTradesOnSignal >= 500);
});

test('zero look-ahead bias: modifying future candles after T+1 does not change entry at T+1', () => {
  const candlesA = buildSyntheticDailySeries({ days: 260, patternAt: 225, tradesCount: 1200 });
  const resA = Model.simulateSymbol('PETR4', candlesA);
  assert.ok(resA.trades.length >= 1);
  const firstTradeA = resA.trades[0];

  const candlesB = candlesA.map((c, idx) => {
    if (c.date > firstTradeA.entryDate && idx > 230) {
      return { ...c, close: c.close * 2.5, high: c.high * 2.5, open: c.open * 2.5 };
    }
    return c;
  });
  const resB = Model.simulateSymbol('PETR4', candlesB);
  assert.equal(resB.trades[0].signalDate, firstTradeA.signalDate);
  assert.equal(resB.trades[0].entryDate, firstTradeA.entryDate);
  assert.equal(resB.trades[0].entryPrice, firstTradeA.entryPrice);
});

test('simulateUniverse computes trigger, asset, period and regime breakdowns cleanly', () => {
  const petr = buildSyntheticDailySeries({ days: 270, startPrice: 20, trendSlope: 0.09, patternAt: 225, tradesCount: 1800 });
  const vale = buildSyntheticDailySeries({ days: 270, startPrice: 40, trendSlope: 0.11, patternAt: 230, tradesCount: 2200 });

  const sim = Model.simulateUniverse({ PETR4: petr, VALE3: vale }, {
    universe: 'IBOV',
    market: 'B3',
    initialCapital: 500000
  });

  assert.equal(sim.isolated, true);
  assert.equal(sim.experimentId, Model.EXPERIMENT_ID);
  assert.ok(sim.metrics.totalTrades >= 2);
  assert.ok(Array.isArray(sim.breakdowns.byTrigger));
  assert.ok(sim.breakdowns.byAsset.length >= 1);
  assert.ok(sim.breakdowns.byPeriod.length >= 1);
  assert.ok(sim.breakdowns.byRegime.length >= 1);
});
