'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const GM = require('./golden-method-simulator-model.js');
const simJsPath = path.join(__dirname, 'trade-simulator.js');
const gmModelPath = path.join(__dirname, 'golden-method-simulator-model.js');
const simJs = fs.readFileSync(simJsPath, 'utf8');
const gmModelSrc = fs.readFileSync(gmModelPath, 'utf8');

function buildSyntheticGoldenMethodCandles(symbol = 'PETR4', totalDays = 340, seed = 1) {
  const candles = [];
  let p = 30 + seed * 3;
  let curMs = Date.UTC(2025, 3, 1);

  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(curMs);
    while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6) {
      curMs += 86400000;
      dt.setTime(curMs);
    }
    const dateStr = dt.toISOString().slice(0, 10);
    curMs += 86400000;

    const cycleLen = 28;
    const pos = (i - 210 + seed * 5) % cycleLen;
    const cycleNum = Math.floor((i - 210 + seed * 5) / cycleLen);
    const prevClose = p;
    let open = prevClose;
    let high = prevClose * 1.008;
    let low = prevClose * 0.992;
    let close = prevClose * 1.002;

    if (i < 210) {
      const drift = 0.0022 + Math.sin(i * 0.19 + seed) * 0.0025;
      open = prevClose * (1 + ((i + seed) % 3 === 0 ? 0.001 : -0.001));
      close = Math.max(2, prevClose * (1 + drift));
      high = Math.max(open, close) * 1.0065;
      low = Math.min(open, close) * 0.9935;
    } else if (pos === 0 || pos === 1 || pos === 2) {
      const pull = -0.011 - pos * 0.002;
      open = prevClose * 0.999;
      close = Math.max(2, prevClose * (1 + pull));
      high = Math.max(open, close) * 1.004;
      low = Math.min(open, close) * 0.992;
    } else if (pos === 3) {
      open = prevClose * 0.997;
      close = Math.max(2, prevClose * 0.992);
      high = prevClose * 1.001;
      low = close * 0.988;
    } else if (pos === 4) {
      open = prevClose * 1.001;
      close = prevClose * 1.011;
      high = close * 1.003;
      low = prevClose * 0.998;
    } else if (pos === 5) {
      const isStop = (cycleNum + seed) % 3 === 0;
      if (isStop) {
        open = prevClose * 1.005;
        high = prevClose * 1.016;
        low = prevClose * 0.985;
        close = prevClose * 0.990;
      } else {
        open = prevClose * 1.004;
        close = prevClose * 1.022;
        high = close * 1.008;
        low = open * 0.997;
      }
    } else if (pos >= 6 && pos <= 10) {
      const isStop = (cycleNum + seed) % 3 === 0;
      const step = isStop ? -0.005 : 0.012;
      open = prevClose * (1 + (step > 0 ? 0.002 : -0.002));
      close = Math.max(2, prevClose * (1 + step));
      high = Math.max(open, close) * 1.009;
      low = Math.min(open, close) * 0.992;
    } else if (pos >= 11 && pos <= 15) {
      const drift = pos % 2 === 0 ? 0.0018 : -0.0012;
      open = prevClose;
      close = Math.max(2, prevClose * (1 + drift));
      high = Math.max(open, close) * 1.0035;
      low = Math.min(open, close) * 0.9965;
    } else if (pos === 16) {
      open = prevClose * 1.004;
      close = prevClose * 1.044;
      high = close * 1.008;
      low = open * 0.996;
    } else if (pos === 17) {
      const mother = candles[candles.length - 1];
      open = mother.close * 0.997;
      close = mother.close * 1.002;
      high = Math.min(mother.high * 0.9985, Math.max(open, close) * 1.003);
      low = Math.max(mother.low * 1.005, Math.min(open, close) * 0.995);
    } else if (pos === 18) {
      const isFail = (cycleNum + seed) % 3 === 1;
      if (isFail) {
        open = prevClose * 1.003;
        high = prevClose * 1.012;
        low = prevClose * 0.972;
        close = prevClose * 0.978;
      } else {
        open = prevClose * 1.004;
        close = prevClose * 1.028;
        high = close * 1.010;
        low = open * 0.997;
      }
    } else if (pos >= 19 && pos <= 23) {
      const isFail = (cycleNum + seed) % 3 === 1;
      const step = isFail ? -0.003 : 0.013;
      open = prevClose * 1.001;
      close = Math.max(2, prevClose * (1 + step));
      high = Math.max(open, close) * 1.009;
      low = Math.min(open, close) * 0.992;
    } else {
      open = prevClose * 0.999;
      close = Math.max(2, prevClose * 0.995);
      high = Math.max(open, close) * 1.004;
      low = Math.min(open, close) * 0.994;
    }

    p = Number(close.toFixed(2));
    candles.push({
      time: dateStr,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: p,
      volume: 6500000 + seed * 400000,
      trades: 1200 + seed * 50,
      name: `${symbol} SA`,
      sector: 'Blue Chips'
    });
  }
  return candles;
}

function buildUniverseMap(count = 5) {
  const symbols = ['PETR4', 'VALE3', 'ITUB4', 'WEGE3', 'PRIO3', 'BBAS3', 'RENT3'].slice(0, count);
  const map = new Map();
  symbols.forEach((sym, idx) => {
    map.set(sym, buildSyntheticGoldenMethodCandles(sym, 340, idx + 1));
  });
  return map;
}

test('1. Indicators — SMA 200, SMA 20, Keltner (SMA 20 ± 2x ATR 20), and Slow Stochastic (8,3,3) calculate accurately with safe warmup', () => {
  const candles = buildSyntheticGoldenMethodCandles('PETR4', 250, 1);
  const closes = candles.map(c => c.close);
  const sma20 = GM.calculateSma(closes, 20);
  const sma200 = GM.calculateSma(closes, 200);
  const keltner = GM.calculateKeltner(candles, 20, 20, 2.0);
  const stoch = GM.calculateSlowStochastic(candles, 8, 3, 3);

  assert.equal(sma20[18], null, 'SMA 20 must be null during warmup');
  assert.ok(Number.isFinite(sma20[19]), 'SMA 20 must be finite at index 19');
  assert.equal(sma200[198], null, 'SMA 200 must be null during warmup');
  assert.ok(Number.isFinite(sma200[199]), 'SMA 200 must be finite at index 199');
  assert.ok(keltner.upper[220] > keltner.middle[220] && keltner.middle[220] > keltner.lower[220], 'Keltner upper > middle > lower');
  assert.ok(Math.abs(keltner.middle[220] - sma20[220]) < 1e-6, 'Keltner middle must equal SMA 20');
  assert.ok(stoch.k[220] >= 0 && stoch.k[220] <= 100, 'Stochastic %K must be within [0, 100]');
  assert.ok(GM.isSmaAscending(sma200, 220, 5), 'SMA 200 should be ascending on uptrend dataset');
});

test('2. Cenário 01 (Contração e Retomada) operates EXCLUSIVELY 1-2-3 de Compra near SMA 20 or Lower Keltner Band (ZERO Inside Bar)', () => {
  const map = buildUniverseMap(5);
  const res = GM.simulateUniverse(map, {
    scenarioId: GM.SCENARIO_IDS.CONTRACAO_RETOMADA,
    period: 'ALL',
    initialCapital: 500000,
    positionManagement: { policyId: '2R', riskPerTradePct: 1.0, maxConcurrentPositions: 6 }
  });

  assert.equal(res.methodology, 'METODO_OURO');
  assert.equal(res.engineVersion, '2.0.0-metodo-ouro');
  assert.equal(res.metadata.scenario.id, 'CENARIO_01_CONTRACAO_RETOMADA');
  assert.deepEqual(res.metadata.scenario.supportedTriggers, ['1-2-3 de Compra']);
  assert.ok(res.trades.length > 0, 'Cenário 01 must execute real 1-2-3 de Compra trades');

  for (const t of res.trades) {
    assert.ok(t.indicatorsAtSignal.sma200 > 0, 'Trade must record SMA 200 at signal');
    assert.ok(t.indicatorsAtSignal.sma20 > t.indicatorsAtSignal.sma200, 'SMA 20 must be above SMA 200');
    assert.ok(t.indicatorsAtSignal.keltnerUpper > t.indicatorsAtSignal.keltnerLower, 'Trade must record Keltner band');
    assert.ok(t.indicatorsAtSignal.close <= t.indicatorsAtSignal.keltnerUpper, 'Cenário 01 must be inside Keltner band');
    assert.ok(['MEDIA_20', 'BANDA_INFERIOR'].includes(t.indicatorsAtSignal.supportZone), 'Cenário 01 must occur near SMA 20 or Lower Keltner Band');
    assert.ok(t.stopPrice > 0 && t.stopPrice < t.entryPrice, 'Trade must have authentic technical stop below entry');
    assert.equal(t.triggerName, '1-2-3 de Compra', 'Cenário 01 must operate EXCLUSIVELY 1-2-3 de Compra (never Inside Bar)');
    assert.equal(t.triggerCode, '123_COMPRA');
    assert.ok(!['SMA7_RECOVERY', 'TIME_EXIT'].includes(t.exitReason), `Discontinued exit reason found: ${t.exitReason}`);
    assert.ok(t.entryDate > t.signalDate, 'Entry must occur strictly after signal date (no look-ahead)');
  }
});

test('3. Cenário 02 (Rompimento e Expansão) operates Inside Bar outside Upper Keltner Band via extensible trigger registry', () => {
  const map = buildUniverseMap(5);
  const res = GM.simulateUniverse(map, {
    scenarioId: GM.SCENARIO_IDS.ROMPIMENTO_EXPANSAO,
    period: 'ALL',
    initialCapital: 500000,
    positionManagement: { policyId: '2R', riskPerTradePct: 1.0, maxConcurrentPositions: 6 }
  });

  assert.equal(res.methodology, 'METODO_OURO');
  assert.equal(res.metadata.scenario.id, 'CENARIO_02_ROMPIMENTO_EXPANSAO');
  assert.ok(Array.isArray(GM.SCENARIO_02_TRIGGER_DETECTORS) && GM.SCENARIO_02_TRIGGER_DETECTORS.length >= 1, 'Scenario 02 trigger registry must be extensible');
  assert.ok(res.trades.length > 0, 'Cenário 02 must execute real Inside Bar outside Keltner trades');

  for (const t of res.trades) {
    assert.equal(t.triggerCode, 'INSIDE_BAR_OUTSIDE_BAND');
    assert.equal(t.triggerName, 'Inside Bar');
    assert.ok(t.indicatorsAtSignal.close > t.indicatorsAtSignal.keltnerUpper, 'Cenário 02 Inside Bar must close outside Upper Keltner Band');
    assert.ok(t.indicatorsAtSignal.sma20 > t.indicatorsAtSignal.sma200, 'Structure must be bullish aligned');
    assert.ok(t.stopPrice > 0 && t.stopPrice < t.entryPrice, 'Inside Bar trade must have technical stop');
    assert.ok(t.entryDate > t.signalDate, 'Entry must occur strictly after signal date');
  }
});

test('4. All 5 Position Management Policies (2R, 2.5R, Pyramid, Partial 50% SMA 20, Partial 80% SMA 20) execute properly', () => {
  const map = buildUniverseMap(5);
  const policies = ['2R', '2.5R', 'PYRAMID_1R_2R', 'PARTIAL_50_2R_SMA20', 'PARTIAL_80_2R_SMA20'];

  for (const policyId of policies) {
    const res = GM.simulateUniverse(map, {
      scenarioId: GM.SCENARIO_IDS.CONTRACAO_RETOMADA,
      period: 'ALL',
      initialCapital: 500000,
      positionManagement: { policyId, riskPerTradePct: 1.0, maxConcurrentPositions: 6 }
    });
    assert.equal(res.metadata.positionManagement.id, policyId);
    assert.ok(res.trades.length > 0, `Policy ${policyId} must execute trades`);
    assert.ok(Array.isArray(res.exitBreakdownTable) && res.exitBreakdownTable.length >= 2);
    // Ensure exit breakdown has ZERO SMA7 / 7D legacy rows
    for (const row of res.exitBreakdownTable) {
      assert.notEqual(row.code, 'SMA7');
      assert.notEqual(row.code, '7D');
    }
    if (policyId.includes('SMA20')) {
      assert.ok(
        res.exitBreakdownTable.some(r => r.code === 'SMA20'),
        `Policy ${policyId} must include SMA20 conduction mechanism in exit breakdown`
      );
    }
  }

  // Legacy alias normalization
  assert.equal(GM.normalizePolicyId('PARTIAL_50_2R_EMA9'), 'PARTIAL_50_2R_SMA20');
  assert.equal(GM.normalizePolicyId('PARTIAL_80_2R_EMA9'), 'PARTIAL_80_2R_SMA20');
});

test('5. Chronological integrity & zero look-ahead bias — truncating future bars does not alter past signals or entries', () => {
  const fullCandles = buildSyntheticGoldenMethodCandles('PETR4', 340, 1);
  const truncatedCandles = fullCandles.slice(0, 260);
  const cutoffDate = truncatedCandles[truncatedCandles.length - 1].time;

  const fullRes = GM.simulateUniverse(new Map([['PETR4', fullCandles]]), {
    scenarioId: GM.SCENARIO_IDS.CONTRACAO_RETOMADA,
    period: 'ALL',
    initialCapital: 500000
  });
  const truncRes = GM.simulateUniverse(new Map([['PETR4', truncatedCandles]]), {
    scenarioId: GM.SCENARIO_IDS.CONTRACAO_RETOMADA,
    period: 'ALL',
    initialCapital: 500000
  });

  const fullBeforeCutoff = fullRes.trades.filter(t => t.exitDate < cutoffDate);
  const truncBeforeCutoff = truncRes.trades.filter(t => t.exitDate < cutoffDate);

  assert.equal(fullBeforeCutoff.length, truncBeforeCutoff.length, 'Past completed trades must be identical regardless of future candles');
  for (let i = 0; i < fullBeforeCutoff.length; i++) {
    assert.equal(fullBeforeCutoff[i].signalDate, truncBeforeCutoff[i].signalDate);
    assert.equal(fullBeforeCutoff[i].entryDate, truncBeforeCutoff[i].entryDate);
    assert.equal(fullBeforeCutoff[i].entryPrice, truncBeforeCutoff[i].entryPrice);
    assert.equal(fullBeforeCutoff[i].exitDate, truncBeforeCutoff[i].exitDate);
    assert.equal(fullBeforeCutoff[i].exitPrice, truncBeforeCutoff[i].exitPrice);
  }
});

test('6. Framework parameters are genuinely consumed by the engine (changing Keltner multiplier changes signals)', () => {
  const map = buildUniverseMap(4);
  const tight = GM.simulateUniverse(map, {
    scenarioId: GM.SCENARIO_IDS.ROMPIMENTO_EXPANSAO,
    framework: { version: 2, params: { keltnerMultiplier: 1.0 } },
    period: 'ALL',
    initialCapital: 500000
  });
  const wide = GM.simulateUniverse(map, {
    scenarioId: GM.SCENARIO_IDS.ROMPIMENTO_EXPANSAO,
    framework: { version: 3, params: { keltnerMultiplier: 4.0 } },
    period: 'ALL',
    initialCapital: 500000
  });

  assert.equal(tight.metadata.framework.version, 2);
  assert.equal(wide.metadata.framework.version, 3);
  assert.ok(tight.trades.length > wide.trades.length, 'Tighter Keltner band (1.0x) must produce more breakouts than ultra-wide (4.0x)');
});

test('7. Scenario Comparison compares Cenário 01 vs Cenário 02 independently under identical Método Ouro framework', () => {
  const map = buildUniverseMap(5);
  const cmp = GM.compareScenarios(map, {
    framework: { version: 4, params: { smaLongPeriod: 200, smaMidPeriod: 20, keltnerMultiplier: 2.0 } },
    positionManagement: { policyId: '2R', riskPerTradePct: 1.0 },
    period: 'ALL',
    initialCapital: 500000
  });

  assert.equal(cmp.methodology, 'METODO_OURO');
  assert.equal(cmp.framework.version, 4);
  assert.equal(cmp.comparisonRows.length, 20, 'Must produce all 20 statistical metrics comparison rows');
  assert.equal(cmp.regimeComparison.length, 3, 'Must produce 3 market regime comparisons');
  assert.equal(cmp.cenario01.metadata.scenario.id, 'CENARIO_01_CONTRACAO_RETOMADA');
  assert.equal(cmp.cenario02.metadata.scenario.id, 'CENARIO_02_ROMPIMENTO_EXPANSAO');
  assert.ok(cmp.cenario01.trades.length > 0 && cmp.cenario02.trades.length > 0);
  // Ensure zero trade ID overlap between scenarios
  const c1Ids = new Set(cmp.cenario01.trades.map(t => t.id));
  for (const t2 of cmp.cenario02.trades) {
    assert.ok(!c1Ids.has(t2.id), 'Trades must never mix between Cenário 01 and Cenário 02');
  }
});

test('8. Migration audit — ZERO legacy IFR(2), SMA(7), Recuperação da SMA(7), or 7-session time exit in active engine or simulator UI', () => {
  // Active engine source (excluding top comment block)
  const engineCode = gmModelSrc.slice(gmModelSrc.indexOf('(function (root, factory)'));
  assert.ok(!/IFR\(2\)|RSI\(2\)|SMA\(7\)|SMA7_RECOVERY|TIME_EXIT/i.test(engineCode), 'GoldenMethodSimulatorModel must contain zero IFR(2)/SMA(7)/TIME_EXIT logic');

  // Active simulator UI source
  assert.ok(!simJs.includes('IFR(2)'), 'trade-simulator.js must not display IFR(2)');
  assert.ok(!simJs.includes('SMA(7)'), 'trade-simulator.js must not display SMA(7)');
  assert.ok(!simJs.includes('Recuperação da SMA(7)'), 'trade-simulator.js must not display Recuperação da SMA(7)');
  assert.ok(!simJs.includes('Limite Temporal (7 Pregões)'), 'trade-simulator.js must not display Limite Temporal (7 Pregões)');
  assert.ok(!simJs.includes('VolatilityTradingEngine'), 'trade-simulator.js must not display VolatilityTradingEngine');
  assert.ok(!simJs.includes('Sem Stop Técnico'), 'trade-simulator.js must not display Sem Stop Técnico');
  assert.match(simJs, /\/api\/trade-simulator\/golden-method\/run/, 'Frontend must call Golden Method run endpoint');
  assert.match(simJs, /\/api\/trade-simulator\/golden-method\/compare/, 'Frontend must call Golden Method compare endpoint');
});
