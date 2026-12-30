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

test('9. Closed trades include authentic chartCandles (OHLC + SMA 20 + SMA 200 + Keltner) for trade audit chart modal', () => {
  const map = buildUniverseMap(3);
  const res = GM.simulateUniverse(map, {
    scenarioId: GM.SCENARIO_IDS.CONTRACAO_RETOMADA,
    period: 'ALL',
    initialCapital: 500000,
    positionManagement: { policyId: '2R', riskPerTradePct: 1.0, maxConcurrentPositions: 6 }
  });
  assert.ok(res.trades.length > 0, 'Expected at least 1 closed trade');
  for (const t of res.trades) {
    assert.ok(Array.isArray(t.chartCandles) && t.chartCandles.length >= 10, `Trade ${t.id} must include chartCandles slice`);
    const times = new Set(t.chartCandles.map(c => c.time));
    assert.ok(times.has(t.signalDate), 'chartCandles must include signalDate');
    assert.ok(times.has(t.entryDate), 'chartCandles must include entryDate');
    assert.ok(times.has(t.exitDate), 'chartCandles must include exitDate');
    const sigBar = t.chartCandles.find(c => c.time === t.signalDate);
    assert.ok(Number.isFinite(sigBar.sma20) && Number.isFinite(sigBar.sma200), 'Signal candle must include SMA 20 & SMA 200');
    assert.ok(Number.isFinite(sigBar.keltnerUpper) && Number.isFinite(sigBar.keltnerLower), 'Signal candle must include Keltner bands');
  }
});

test('10. Trade audit modal renders candlestick chart + PT-BR exit labels, and Mass Lab modal removes redundant trigger selector', () => {
  // Chart renderer & PT-BR exit translator present
  assert.match(simJs, /function renderGoldenMethodTradeChartSvg\(/);
  assert.match(simJs, /function formatGoldenMethodExitReason\(/);
  assert.match(simJs, /sim-gm-chart-card/);
  assert.match(simJs, /data-vol-audit-nav-id="/);
  assert.match(simJs, /Stop Técnico/);

  // Mass modal must NOT render redundant Gatilho Operacional selector card
  const massModalStart = simJs.indexOf('function renderMassModal()');
  const massModalEnd = simJs.indexOf('function renderFrameworkConfigModal()');
  assert.ok(massModalStart > 0 && massModalEnd > massModalStart);
  const massModalCode = simJs.slice(massModalStart, massModalEnd);
  assert.ok(!massModalCode.includes('Gatilho Operacional'), 'Mass modal must not show redundant Gatilho Operacional selector');
  assert.ok(!massModalCode.includes('data-mass-trigger='), 'Mass modal must not render selectable trigger chips');
  assert.ok(!massModalCode.includes('PFR de Compra'), 'Mass modal must not list inapplicable triggers like PFR de Compra');
  assert.match(massModalCode, /sim-mass-auto-trigger-pill/, 'Mass modal must display read-only automatic trigger pill');

  // IBOV universe isolation (must not forward multiclass BDR array for standard universes)
  assert.match(simJs, /const isStandardUniverse = \['IBOV', 'LIQUID_B3', 'ALL_B3', 'NASDAQ'\]\.includes\(String\(universe\)\.toUpperCase\(\)\);/);
  assert.match(simJs, /assetClasses: customOpts\.assetClasses !== undefined \? customOpts\.assetClasses : \(isStandardUniverse \? null : \(massCfg\.assetClasses \|\| null\)\)/);
});

// Helper para criar fixture controlada de indicadores estruturais em D-1
function buildStructuralFixture(length = 220, {
  sma20AtIdx = 35.0,
  sma200AtIdx = 30.0,
  sma200Prev = 29.5,
  sma200Prev1 = 29.9,
  closeAtIdx = 34.8
} = {}) {
  const idx = length - 1;
  const candles = [];
  let ms = Date.UTC(2025, 0, 2);
  for (let i = 0; i < length; i++) {
    const dt = new Date(ms);
    ms += 86400000;
    const isSignal = i === idx;
    const isPrev = i === idx - 1;
    const isPrev2 = i === idx - 2;
    const c = isSignal ? closeAtIdx : (isPrev ? closeAtIdx - 0.5 : (isPrev2 ? closeAtIdx + 0.2 : 34.0));
    const l = isPrev ? c - 0.8 : c - 0.3;
    const h = c + 0.5;
    candles.push({
      time: dt.toISOString().slice(0, 10),
      open: c - 0.1,
      high: h,
      low: l,
      close: c,
      trades: 1500
    });
  }
  const sma20 = new Array(length).fill(34.5);
  const sma200 = new Array(length).fill(29.0);
  const keltnerUpper = new Array(length).fill(37.5);
  const keltnerLower = new Array(length).fill(31.5);
  const stochK = new Array(length).fill(35);
  const stochD = new Array(length).fill(30);

  sma20[idx] = sma20AtIdx;
  if (idx - 5 >= 0) sma200[idx - 5] = sma200Prev;
  if (idx - 1 >= 0) sma200[idx - 1] = sma200Prev1;
  sma200[idx] = sma200AtIdx;

  return {
    candles,
    idx,
    indicators: { sma20, sma200, keltnerUpper, keltnerLower, stochK, stochD },
    simConfig: GM.buildSimulationConfig({ scenarioId: GM.SCENARIO_IDS.CONTRACAO_RETOMADA })
  };
}

test('11. Validação Estrutural — 1) SMA 20 > SMA 200 e SMA 200 ascendente: estrutura APROVADA e sinal permitido', () => {
  const f = buildStructuralFixture(220, { sma20AtIdx: 35.0, sma200AtIdx: 30.0, sma200Prev: 29.4, sma200Prev1: 29.9, closeAtIdx: 34.8 });
  const sv = GM.validateGoldenMethodStructureAt(f.candles, f.idx, f.indicators, f.simConfig.framework.params);
  assert.equal(sv.approved, true);
  assert.equal(sv.sma20AboveSma200, true);
  assert.equal(sv.sma200Ascending, true);
  assert.equal(sv.sma20PositionLabel, 'Acima da SMA 200');
  assert.equal(sv.sma200SlopeLabel, 'Ascendente');
  assert.equal(sv.blockedReasons.length, 0);

  const sig = GM.evaluateScenarioSignalAt(f.candles, f.idx, f.indicators, f.simConfig);
  assert.ok(sig !== null, 'Sinal 1-2-3 válido com estrutura aprovada deve ser gerado');
  assert.equal(sig.structuralValidation.approved, true);
});

test('12. Validação Estrutural — 2) SMA 20 abaixo da SMA 200: compra BLOQUEADA com motivo registrado', () => {
  const f = buildStructuralFixture(220, { sma20AtIdx: 29.2, sma200AtIdx: 30.0, sma200Prev: 29.4, sma200Prev1: 29.9, closeAtIdx: 30.8 });
  const sv = GM.validateGoldenMethodStructureAt(f.candles, f.idx, f.indicators, f.simConfig.framework.params);
  assert.equal(sv.approved, false);
  assert.equal(sv.sma20AboveSma200, false);
  assert.equal(sv.sma20PositionLabel, 'Abaixo da SMA 200');
  assert.ok(sv.blockedReasons.some(r => r.code === 'SMA20_BELOW_SMA200'));

  const sigC1 = GM.evaluateScenarioSignalAt(f.candles, f.idx, f.indicators, f.simConfig);
  const sigC2 = GM.evaluateScenarioSignalAt(f.candles, f.idx, f.indicators, GM.buildSimulationConfig({ scenarioId: GM.SCENARIO_IDS.ROMPIMENTO_EXPANSAO }));
  assert.equal(sigC1, null, 'Cenário 01 deve bloquear compra quando SMA 20 < SMA 200');
  assert.equal(sigC2, null, 'Cenário 02 deve bloquear compra quando SMA 20 < SMA 200');
});

test('13. Validação Estrutural — 3) SMA 20 > SMA 200 e SMA 200 descendente: compra BLOQUEADA', () => {
  const f = buildStructuralFixture(220, { sma20AtIdx: 35.0, sma200AtIdx: 30.0, sma200Prev: 30.8, sma200Prev1: 30.2, closeAtIdx: 34.8 });
  const sv = GM.validateGoldenMethodStructureAt(f.candles, f.idx, f.indicators, f.simConfig.framework.params);
  assert.equal(sv.approved, false);
  assert.equal(sv.sma20AboveSma200, true);
  assert.equal(sv.sma200Ascending, false);
  assert.equal(sv.sma200SlopeLabel, 'Descendente');
  assert.ok(sv.blockedReasons.some(r => r.code === 'SMA200_NOT_ASCENDING'));

  const sig = GM.evaluateScenarioSignalAt(f.candles, f.idx, f.indicators, f.simConfig);
  assert.equal(sig, null, 'Compra deve ser bloqueada quando SMA 200 está descendente');
});

test('14. Validação Estrutural — 4) SMA 20 igual à SMA 200: compra BLOQUEADA (regra estrita >)', () => {
  const f = buildStructuralFixture(220, { sma20AtIdx: 30.0, sma200AtIdx: 30.0, sma200Prev: 29.4, sma200Prev1: 29.9, closeAtIdx: 31.5 });
  const sv = GM.validateGoldenMethodStructureAt(f.candles, f.idx, f.indicators, f.simConfig.framework.params);
  assert.equal(sv.approved, false);
  assert.equal(sv.sma20AboveSma200, false);
  assert.equal(sv.sma20PositionLabel, 'Igual à SMA 200');
  assert.ok(sv.blockedReasons.some(r => r.code === 'SMA20_EQUAL_SMA200'));

  const sig = GM.evaluateScenarioSignalAt(f.candles, f.idx, f.indicators, f.simConfig);
  assert.equal(sig, null, 'Igualdade exata SMA 20 === SMA 200 deve bloquear compra');
});

test('15. Validação Estrutural — 5) SMA 200 indisponível (null/NaN): compra BLOQUEADA', () => {
  const f = buildStructuralFixture(220, { sma20AtIdx: 35.0, sma200AtIdx: null, sma200Prev: 29.4, sma200Prev1: 29.9, closeAtIdx: 34.8 });
  const sv = GM.validateGoldenMethodStructureAt(f.candles, f.idx, f.indicators, f.simConfig.framework.params);
  assert.equal(sv.approved, false);
  assert.equal(sv.hasValidIndicators, false);
  assert.ok(sv.blockedReasons.some(r => r.code === 'INDICATOR_UNAVAILABLE'));

  const sig = GM.evaluateScenarioSignalAt(f.candles, f.idx, f.indicators, f.simConfig);
  assert.equal(sig, null, 'SMA 200 indisponível deve bloquear compra');
});

test('16. Validação Estrutural — 6) Histórico insuficiente (< 200 períodos + lookback): compra BLOQUEADA', () => {
  const f = buildStructuralFixture(150, { sma20AtIdx: 35.0, sma200AtIdx: 30.0, sma200Prev: 29.4, sma200Prev1: 29.9, closeAtIdx: 34.8 });
  const sv = GM.validateGoldenMethodStructureAt(f.candles, f.idx, f.indicators, f.simConfig.framework.params);
  assert.equal(sv.approved, false);
  assert.equal(sv.hasSufficientHistory, false);
  assert.ok(sv.blockedReasons.some(r => r.code === 'INSUFFICIENT_HISTORY'));

  const sig = GM.evaluateScenarioSignalAt(f.candles, f.idx, f.indicators, f.simConfig);
  assert.equal(sig, null, 'Histórico insuficiente para SMA 200 deve bloquear compra');
});

test('17. Validação Estrutural — 7) Entrada em T+1 validada exclusivamente com dados de D-1 (ZERO look-ahead)', () => {
  const f = buildStructuralFixture(220, { sma20AtIdx: 35.0, sma200AtIdx: 30.0, sma200Prev: 29.4, sma200Prev1: 29.9, closeAtIdx: 34.8 });
  // Acrescenta candle futuro T+1 com colapso severo nas médias — NÃO pode alterar validação de D-1
  const d1Idx = f.idx;
  const sigBeforeFuture = GM.evaluateScenarioSignalAt(f.candles, d1Idx, f.indicators, f.simConfig);
  assert.ok(sigBeforeFuture !== null);

  f.candles.push({ time: '2025-12-31', open: 35.0, high: 36.0, low: 10.0, close: 10.0, trades: 2000 });
  f.indicators.sma20.push(15.0);
  f.indicators.sma200.push(40.0);
  f.indicators.keltnerUpper.push(20.0);
  f.indicators.keltnerLower.push(10.0);
  f.indicators.stochK.push(5);
  f.indicators.stochD.push(5);

  const sigWithFuture = GM.evaluateScenarioSignalAt(f.candles, d1Idx, f.indicators, f.simConfig);
  assert.ok(sigWithFuture !== null);
  assert.equal(sigWithFuture.structuralValidation.sma20, sigBeforeFuture.structuralValidation.sma20);
  assert.equal(sigWithFuture.structuralValidation.sma200, sigBeforeFuture.structuralValidation.sma200);
  assert.equal(sigWithFuture.structuralValidation.signalDate, f.candles[d1Idx].time);
});

test('18. Regressão Cenário 01 & Cenário 02 + Gráfico SMA 200 visível + Tabela de Validação Estrutural na Auditoria', () => {
  const map = buildUniverseMap(5);
  for (const scenarioId of [GM.SCENARIO_IDS.CONTRACAO_RETOMADA, GM.SCENARIO_IDS.ROMPIMENTO_EXPANSAO]) {
    const res = GM.simulateUniverse(map, { scenarioId, period: 'ALL', initialCapital: 500000 });
    assert.ok(res.trades.length > 0, `Esperado trades reais em ${scenarioId}`);
    assert.ok(res.metadata.structuralAudit, 'Resultado deve registrar telemetria structuralAudit');
    for (const t of res.trades) {
      assert.ok(t.structuralValidation && t.structuralValidation.approved === true, `Trade ${t.id} deve ter structuralValidation aprovada`);
      assert.ok(t.structuralValidation.sma20 > t.structuralValidation.sma200, `Trade ${t.id} exige SMA 20 > SMA 200`);
      assert.equal(t.structuralValidation.sma200Ascending, true, `Trade ${t.id} exige SMA 200 ascendente`);
      const sigBar = t.chartCandles.find(c => c.time === t.signalDate);
      assert.ok(sigBar, `chartCandles deve conter candle D-1 de ${t.id}`);
      assert.equal(sigBar.sma200, t.structuralValidation.sma200, 'SMA 200 do gráfico deve ser idêntica à do motor em D-1');
      assert.equal(sigBar.sma20, t.structuralValidation.sma20, 'SMA 20 do gráfico deve ser idêntica à do motor em D-1');
    }
  }

  // Gráfico inclui obrigatoriamente c.sma200 na escala vertical e renderiza seção VALIDAÇÃO ESTRUTURAL — MÉTODO OURO
  assert.match(simJs, /if \(Number\.isFinite\(c\.sma200\) && c\.sma200 > 0\)/);
  assert.match(simJs, /class="sim-gm-sma200-path"/);
  assert.match(simJs, /rightBadge\(lastSma200Bar\.sma200, 'S200'/);
  assert.match(simJs, /VALIDAÇÃO ESTRUTURAL — MÉTODO OURO/);
  assert.match(simJs, /sim-gm-structural-table/);
  assert.match(simJs, /vState\.selectedVolTradeId = trades\[currentIndex \+ 1\]\.id/);
  assert.match(simJs, /vState\.selectedVolTradeId = trades\[currentIndex - 1\]\.id/);
});
