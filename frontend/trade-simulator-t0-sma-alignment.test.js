/**
 * Testes de aceite — Bloqueio de trades com médias SMA 7 / SMA 200 desalinhadas em T0 (sem look-ahead)
 * Execução: node --test frontend/trade-simulator-t0-sma-alignment.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const model = require('./trade-simulator-model.js');
const TickerChartModel = require('./ticker-chart-model.js');
const tickerChart = require('../backend/src/ticker-chart.js');
const tradeSimulatorBackend = require('../backend/src/trade-simulator.js');

function generateTradingDates(startIso, count) {
  const out = [];
  const d = new Date(`${startIso}T12:00:00Z`);
  while (out.length < count) {
    const iso = d.toISOString().slice(0, 10);
    if (model.isTradingDay(iso)) out.push(iso);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

/**
 * Constrói uma série de 225 pregões com gatilho 1-2-3 de Compra em T0 (índice 205),
 * onde SMA 7 < SMA 200 em T0 (mesmo com preço subindo no dia), mas um rali forte
 * em T+1..T+19 faz a SMA 7 cruzar acima da SMA 200 nos candles seguintes (armadilha de look-ahead).
 */
function buildSma7BelowSma200ThenCrossesLaterSeries() {
  const dates = generateTradingDates('2025-06-02', 225);
  const candles = [];

  // 0..175: preços mais altos (30 -> 31) para manter a SMA 200 elevada (~29-30)
  for (let i = 0; i < 176; i++) {
    const base = 30.0 + (i / 176) * 1.0;
    candles.push({
      time: dates[i],
      date: dates[i],
      open: model.round2(base - 0.1),
      high: model.round2(base + 0.3),
      low: model.round2(base - 0.3),
      close: model.round2(base),
      volume: 30000000,
      trades: 3000
    });
  }

  // 176..202: queda controlada para derrubar a SMA 7 bem abaixo da SMA 200 (~24 vs ~29)
  for (let i = 176; i < 203; i++) {
    const step = i - 176;
    const base = 29.0 - step * 0.22;
    candles.push({
      time: dates[i],
      date: dates[i],
      open: model.round2(base + 0.1),
      high: model.round2(base + 0.3),
      low: model.round2(base - 0.3),
      close: model.round2(base),
      volume: 30000000,
      trades: 3000
    });
  }

  // 203 (candle 1), 204 (candle 2 - vértice), 205 (T0 - candle 3 com padrão 1-2-3 de Compra válido)
  // Close em T0 (25.50) > SMA 7 (~23.85), porém SMA 7 (~23.85) < SMA 200 (~29.40)!
  candles.push({ time: dates[203], date: dates[203], open: 23.60, high: 24.00, low: 23.20, close: 23.50, volume: 32000000, trades: 3200 });
  candles.push({ time: dates[204], date: dates[204], open: 23.40, high: 23.80, low: 22.80, close: 23.30, volume: 34000000, trades: 3400 });
  candles.push({ time: dates[205], date: dates[205], open: 23.50, high: 25.60, low: 23.10, close: 25.50, volume: 36000000, trades: 3600 });

  // 206..224 (T+1..T+19): forte alta que faz SMA 7 cruzar acima da SMA 200 DEPOIS de T0
  for (let i = 206; i < 225; i++) {
    const step = i - 205;
    const base = 26.5 + step * 1.15;
    candles.push({
      time: dates[i],
      date: dates[i],
      open: model.round2(base - 0.2),
      high: model.round2(base + 0.5),
      low: model.round2(base - 0.4),
      close: model.round2(base + 0.3),
      volume: 40000000,
      trades: 4000
    });
  }

  return { candles, dates, t0Idx: 205, t0Date: dates[205] };
}

/**
 * Constrói uma série de 225 pregões em tendência de alta consolidada em T0 (índice 205),
 * onde Close(T0) > SMA7(T0) > SMA200(T0), ambas SMAs ascendentes, com padrão 1-2-3 de Compra em T0.
 */
function buildAlignedAtT0Series() {
  const dates = generateTradingDates('2025-06-02', 225);
  const candles = [];

  for (let i = 0; i < 203; i++) {
    const base = 18.0 + i * 0.08;
    candles.push({
      time: dates[i],
      date: dates[i],
      open: model.round2(base - 0.1),
      high: model.round2(base + 0.35),
      low: model.round2(base - 0.25),
      close: model.round2(base + 0.15),
      volume: 35000000,
      trades: 3500
    });
  }

  // 203, 204, 205 (T0): padrão 1-2-3 de Compra com Close > SMA 7 > SMA 200 e ambas ascendentes
  candles.push({ time: dates[203], date: dates[203], open: 34.40, high: 34.80, low: 34.00, close: 34.50, volume: 36000000, trades: 3600 });
  candles.push({ time: dates[204], date: dates[204], open: 34.30, high: 34.60, low: 33.70, close: 34.10, volume: 36000000, trades: 3600 });
  candles.push({ time: dates[205], date: dates[205], open: 34.20, high: 35.10, low: 33.90, close: 35.00, volume: 40000000, trades: 4000 });

  for (let i = 206; i < 225; i++) {
    const step = i - 205;
    const base = 35.2 + step * 0.35;
    candles.push({
      time: dates[i],
      date: dates[i],
      open: model.round2(base - 0.1),
      high: model.round2(base + 0.5),
      low: model.round2(base - 0.2),
      close: model.round2(base + 0.3),
      volume: 38000000,
      trades: 3800
    });
  }

  return { candles, dates, t0Idx: 205, t0Date: dates[205] };
}

test('T0 SMA Alignment — 1. SMA 7 abaixo da SMA 200 em T0 é bloqueada mesmo quando cruza para cima nos candles seguintes (zero look-ahead)', () => {
  const { candles, t0Idx, t0Date } = buildSma7BelowSma200ThenCrossesLaterSeries();

  // Confirma que o padrão geométrico 1-2-3 existe em T0 e que o cruzamento ocorre DEPOIS de T0
  const geom123 = model.validateOneTwoThreeBuyPattern(candles[t0Idx], candles[t0Idx - 1], candles[t0Idx - 2]);
  assert.equal(geom123.isValid, true, 'Padrão geométrico 1-2-3 deve existir em T0');

  const closes = candles.map(c => c.close);
  const sma7Full = model.calculateSmaSeriesRaw(closes, 7);
  const sma200Full = model.calculateSmaSeriesRaw(closes, 200);
  assert.ok(sma7Full[t0Idx] < sma200Full[t0Idx], 'Em T0, SMA 7 deve estar abaixo da SMA 200');
  assert.ok(sma7Full[candles.length - 1] > sma200Full[candles.length - 1], 'Nos candles posteriores, SMA 7 cruza acima da SMA 200');

  // 1) Validação comum (TradeSimulatorModel e TickerChartModel) rejeita em T0
  const simCheck = model.validateDailySmaAlignment(candles, sma7Full, sma200Full, t0Idx);
  const chartCheck = TickerChartModel.validateDailySmaAlignment(candles, sma7Full, sma200Full, t0Idx);
  assert.equal(simCheck.isValid, false);
  assert.equal(simCheck.checks.sma7AboveSma200, false);
  assert.equal(simCheck.evalDate, t0Date);
  assert.equal(chartCheck.isValid, false);
  assert.equal(chartCheck.checks.sma7AboveSma200, false);

  // 2) Detector não gera sinal em T0
  assert.equal(model.detectSetupTrigger(candles, { endIndex: t0Idx, sma7Values: sma7Full, sma200Values: sma200Full }), null);

  // 3) Geração de amostra histórica NÃO pode gerar trade em T0 (mesmo com mercado positivo e RS >= 80)
  const benchPermMap = new Map();
  candles.forEach(c => benchPermMap.set(`IBOV:${c.time}`, { isPermitted: true, isFavorable: true, benchmarkSymbol: 'IBOV', evalDate: c.time }));
  const gen = model.generateHistoricalSimulations({
    candlesMap: new Map([['TEST3', candles]]),
    symbols: ['TEST3'],
    startDate: t0Date,
    endDate: t0Date,
    scenario: '2R',
    simulationMode: 'OFFICIAL',
    benchmarkCycleByDate: benchPermMap,
    rsBySymbolAndDate: { [`TEST3:${t0Date}`]: 92 }
  });
  assert.equal(gen.simulations.length, 0, 'Trade com SMA 7 < SMA 200 em T0 nunca deve entrar na amostra');
  assert.ok(gen.meta.blockedBreakdown.blockedByTrendAlignment >= 1, 'Deve contabilizar bloqueio por alinhamento de tendência');

  // 4) Auditoria integral rejeita trade forjado em T0
  const forgedSim = {
    id: 'forged-t0-misaligned',
    symbol: 'TEST3',
    triggerName: '1-2-3 de Compra',
    grade: 'B',
    signalDate: t0Date,
    entryPrice: geom123.entryPrice,
    stopLoss: geom123.stopLoss,
    status: model.STATUS.CLOSED_GAIN,
    entryDate: candles[t0Idx + 1].time,
    executedEntryPrice: geom123.entryPrice,
    exitDate: candles[t0Idx + 3].time,
    exitPrice: model.round2(geom123.entryPrice + 2 * geom123.initialRisk),
    resultR: 2.0,
    rsScore: 92,
    marketCycle: 'Positivo',
    marketPermission: { isPermitted: true, benchmarkSymbol: 'IBOV', evalDate: t0Date },
    simulationMode: 'OFFICIAL'
  };
  const audit = model.performIntegralTradeAudit(forgedSim, candles);
  assert.equal(audit.approved, false);
  assert.ok(audit.violatedRules.includes('TREND_MISALIGNMENT'), 'Auditoria deve rejeitar por TREND_MISALIGNMENT em T0');
});

test('T0 SMA Alignment — 2. Fechamento igual ou abaixo da SMA 7 em T0 é bloqueado mesmo com SMA 7 > SMA 200', () => {
  const { candles, t0Idx } = buildAlignedAtT0Series();
  const closes = candles.slice(0, t0Idx + 1).map(c => c.close);
  const sma7AtT0 = model.calculateSmaSeriesRaw(closes, 7)[t0Idx];
  const sma200AtT0 = model.calculateSmaSeriesRaw(closes, 200)[t0Idx];

  // Caso A: Close < SMA 7 em T0
  const belowCandles = candles.slice(0, t0Idx + 1).map((c, i) => (
    i === t0Idx ? { ...c, close: model.round2(sma7AtT0 - 0.25) } : c
  ));
  const checkBelow = model.validateDailySmaAlignment(belowCandles);
  assert.equal(checkBelow.isValid, false);
  assert.equal(checkBelow.checks.priceAboveSma7, false);

  // Caso B: Close === SMA 7 (estritamente acima é obrigatório)
  const equalSma7 = model.calculateSmaSeriesRaw(closes, 7);
  const equalSma200 = model.calculateSmaSeriesRaw(closes, 200);
  const equalCandles = candles.slice(0, t0Idx + 1).map((c, i) => (
    i === t0Idx ? { ...c, close: equalSma7[t0Idx] } : c
  ));
  const checkEqualSim = model.validateDailySmaAlignment(equalCandles, equalSma7, equalSma200, t0Idx);
  const checkEqualChart = TickerChartModel.validateDailySmaAlignment(equalCandles, equalSma7, equalSma200, t0Idx);
  assert.ok(equalSma7[t0Idx] > sma200AtT0);
  assert.equal(checkEqualSim.isValid, false, 'Fechamento exatamente igual à SMA 7 não satisfaz Close > SMA 7');
  assert.equal(checkEqualSim.checks.priceAboveSma7, false);
  assert.equal(checkEqualChart.isValid, false, 'TickerChartModel também deve exigir Close > SMA 7 estrito');
  assert.equal(checkEqualChart.checks.priceAboveSma7, false);
});

test('T0 SMA Alignment — 3. Alinhamento já existente em T0 mantém geração válida da entrada e Visão do Ativo coerente', () => {
  const { candles, t0Idx, t0Date } = buildAlignedAtT0Series();

  const benchPermMap = new Map();
  candles.forEach(c => benchPermMap.set(`IBOV:${c.time}`, { isPermitted: true, isFavorable: true, benchmarkSymbol: 'IBOV', evalDate: c.time }));

  const gen = model.generateHistoricalSimulations({
    candlesMap: new Map([['ALIGN3', candles]]),
    symbols: ['ALIGN3'],
    startDate: t0Date,
    endDate: t0Date,
    scenario: '2R',
    simulationMode: 'OFFICIAL',
    benchmarkCycleByDate: benchPermMap,
    rsBySymbolAndDate: { [`ALIGN3:${t0Date}`]: 91 }
  });

  assert.equal(gen.simulations.length, 1, 'Entrada com alinhamento válido em T0 deve ser gerada');
  const trade = gen.simulations[0];
  assert.equal(trade.signalDate, t0Date);
  assert.equal(trade.trendAlignment.isValid, true);
  assert.equal(trade.trendAlignment.checks.priceAboveSma7, true);
  assert.equal(trade.trendAlignment.checks.sma7AboveSma200, true);
  assert.equal(trade.trendAlignment.evalDate, t0Date);
  assert.equal(trade.visionAtivo.trend.status, 'good');
  assert.equal(trade.visionAtivo.trend.formula, 'Preço > SMA 7 > SMA 200');
  assert.equal(trade.visionAtivo.trend.evalDate, t0Date);
});

test('T0 SMA Alignment — 4. Visão do Ativo reflete estritamente T0 e nunca exibe tendência válida quando T0 está desalinhado', () => {
  const { candles, t0Idx, t0Date } = buildSma7BelowSma200ThenCrossesLaterSeries();

  // Simulação com visionAtivo pré-existente otimista ('good') mas candles com T0 desalinhado e futuro alinhado
  const simWithStaleVision = {
    id: 'sim-stale-vision',
    symbol: 'TEST3',
    triggerName: '1-2-3 de Compra',
    grade: 'B',
    signalDate: t0Date,
    entryPrice: 25.61,
    stopLoss: 22.79,
    status: model.STATUS.CLOSED_GAIN,
    rsScore: 92,
    marketCycle: 'Positivo',
    marketPermission: { isPermitted: true, benchmarkSymbol: 'IBOV', evalDate: t0Date },
    candles, // inclui candles futuros em que SMA 7 > SMA 200!
    visionAtivo: {
      grade: 'B',
      relativeStrength: { score: 92, classification: 'Líder', status: 'good', text: 'Líder (92)' },
      marketCycle: { regime: 'Positivo', status: 'good' },
      trend: { formula: 'Preço > SMA 7 > SMA 200', status: 'good' },
      context: { title: 'Super Contexto', status: 'good' },
      trigger: { name: '1-2-3 de Compra', grade: 'B', display: '1-2-3 de Compra (B)', status: 'good' }
    }
  };

  const vision = model.getTradeVisionAtivo(simWithStaleVision);
  assert.equal(vision.trend.status, 'bad', 'Visão do Ativo deve refletir desalinhamento em T0, ignorando alinhamento futuro');
  assert.equal(vision.trend.isValid, false);
  assert.match(vision.trend.formula, /SMA 7 ≤ SMA 200/);
  assert.notEqual(vision.context.title, 'Super Contexto', 'Contexto não pode ser Super Contexto quando tendência em T0 falhou');
  assert.equal(vision.context.status, 'bad');
});

test('T0 SMA Alignment — 5. Caso BBAS3 em 08/04/2026: paridade exata entre validação T0, snapshot zoom 1M e renderização SMA 7 / SMA 200', (t) => {
  const b3 = tickerChart.loadB3History();
  const bbas = b3 && b3.get('BBAS3');
  if (!bbas || !bbas.some(c => c.time === '2026-04-08')) {
    return t.skip('Histórico real de BBAS3 em 2026-04-08 indisponível');
  }

  const t0Idx = bbas.findIndex(c => c.time === '2026-04-08');
  const causalSlice = bbas.slice(0, t0Idx + 1);
  const alignmentT0 = model.validateDailySmaAlignment(causalSlice);

  // Confirma valores causais reais de SMA 7 e SMA 200 em 08/04/2026 (200 pregões reais até 08/04/2026)
  assert.equal(alignmentT0.signalDate, '2026-04-08');
  assert.equal(alignmentT0.values.close, 24.49);
  assert.ok(alignmentT0.values.close > alignmentT0.values.sma7, 'Close > SMA 7 real em 08/04/2026');
  assert.ok(alignmentT0.values.sma7 > alignmentT0.values.sma200, 'SMA 7 > SMA 200 real em 08/04/2026');
  assert.equal(alignmentT0.isValid, true);

  // Snapshot e zoom 1M devem carregar sma7 e sma200 (antes allCandles só tinha ema10=23.59 < ema72=23.84!)
  const sim = {
    id: 'sim-bbas3-20260408',
    symbol: 'BBAS3',
    triggerName: '1-2-3 de Compra',
    grade: 'C',
    signalDate: '2026-04-08',
    entryPrice: 24.81,
    stopLoss: 23.02,
    status: model.STATUS.CLOSED_LOSS,
    entryDate: '2026-04-09',
    executedEntryPrice: 24.81,
    exitDate: '2026-04-28',
    exitPrice: 23.02,
    resultR: -1.0
  };

  const snap = model.buildSimulationSnapshot(sim, bbas);
  assert.equal(snap.available, true);
  assert.ok(snap.trendAlignmentAtSignal, 'Snapshot deve expor trendAlignmentAtSignal avaliado em T0');
  assert.equal(snap.trendAlignmentAtSignal.isValid, alignmentT0.isValid);
  assert.equal(snap.trendAlignmentAtSignal.values.sma7, alignmentT0.values.sma7);
  assert.equal(snap.trendAlignmentAtSignal.values.sma200, alignmentT0.values.sma200);

  for (const zoom of ['1M', '3M', '6M', '1A', '2A']) {
    const zoomed = model.sliceSnapshotByZoom(snap, zoom);
    const sigCandle = zoomed.candles[zoomed.signalIndex];
    assert.equal(sigCandle.time, '2026-04-08');
    assert.ok(Number.isFinite(sigCandle.sma7), `Zoom ${zoom} deve preservar sma7 em T0`);
    assert.ok(Number.isFinite(sigCandle.sma200), `Zoom ${zoom} deve preservar sma200 em T0`);
    assert.ok(sigCandle.close > sigCandle.sma7 && sigCandle.sma7 > sigCandle.sma200, `Zoom ${zoom}: Close > SMA 7 > SMA 200 em T0`);
  }

  // Garante que o renderizador SVG do Trade by Trade plota c.sma7 e c.sma200 (não ema10/ema72 fixos)
  const uiCode = fs.readFileSync(path.join(__dirname, 'trade-simulator.js'), 'utf8');
  assert.ok(uiCode.includes('const vShort = c.sma7 != null ? c.sma7'), 'Gráfico do snapshot deve plotar c.sma7 como linha azul');
  assert.ok(uiCode.includes('const vLong = c.sma200 != null ? c.sma200'), 'Gráfico do snapshot deve plotar c.sma200 como linha laranja');
});

test('T0 SMA Alignment — 6. Amostra final real (B3) contém exclusivamente trades com Close > SMA 7 > SMA 200 em T0', (t) => {
  const b3 = tickerChart.loadB3History();
  if (!b3 || b3.size === 0) return t.skip('Histórico B3 indisponível');

  const cycleMap = tradeSimulatorBackend.getPrecomputedBenchmarkCycleMap();
  const sampleSymbols = ['BBAS3', 'PETR4', 'VALE3', 'ITUB4', 'WEGE3', 'PRIO3', 'BPAC11', 'EMBR3', 'GGBR4', 'SUZB3', 'RENT3', 'EQTL3', 'RADL3', 'SBSP3', 'B3SA3']
    .filter(s => b3.has(s));

  const res = model.generateHistoricalSimulations({
    candlesMap: b3,
    symbols: sampleSymbols,
    period: '365',
    targetVolume: 150,
    scenario: '2R',
    simulationMode: 'OFFICIAL',
    benchmarkCycleByDate: cycleMap
  });

  assert.ok(res.simulations.length > 0, 'Deve gerar amostra histórica de trades válidos');

  for (const sim of res.simulations) {
    const hist = b3.get(sim.symbol);
    assert.ok(hist, `Histórico deve existir para ${sim.symbol}`);
    const t0Idx = hist.findIndex(c => c.time === sim.signalDate);
    assert.ok(t0Idx + 1 >= 200, `${sim.symbol} ${sim.signalDate}: exige mínimo de 200 pregões até T0 (encontrado: ${t0Idx + 1})`);

    // Validação independente estritamente causal (somente candles <= T0)
    const causalCloses = hist.slice(0, t0Idx + 1).map(c => Number(c.close));
    const closeT0 = causalCloses[t0Idx];
    const sma7T0 = causalCloses.slice(t0Idx - 6, t0Idx + 1).reduce((a, b) => a + b, 0) / 7;
    const sma200T0 = causalCloses.slice(causalCloses.length - 200).reduce((a, b) => a + b, 0) / 200;

    assert.ok(closeT0 > sma7T0, `${sim.symbol} ${sim.signalDate}: Close (${closeT0}) deve estar acima da SMA 7 (${sma7T0.toFixed(4)}) em T0`);
    assert.ok(sma7T0 > sma200T0, `${sim.symbol} ${sim.signalDate}: SMA 7 (${sma7T0.toFixed(4)}) deve estar acima da SMA 200 (${sma200T0.toFixed(4)}) em T0`);
    assert.equal(sim.trendAlignment.isValid, true);
    assert.equal(sim.visionAtivo.trend.status, 'good');
    assert.equal(sim.visionAtivo.trend.formula, 'Preço > SMA 7 > SMA 200');
  }
});

test('T0 SMA Alignment — 7. Trava de 200 pregões bloqueia trades antes de completar 200 candles históricos até T0', () => {
  const { candles } = buildAlignedAtT0Series();
  // Recorta apenas 150 pregões (< 200 mínimos para SMA 200 real)
  const shortSeries = candles.slice(0, 150);
  const lastDate = shortSeries[shortSeries.length - 1].time;
  const benchPermMap = new Map();
  shortSeries.forEach(c => benchPermMap.set(`IBOV:${c.time}`, { isPermitted: true, isFavorable: true, benchmarkSymbol: 'IBOV', evalDate: c.time }));

  const genShort = model.generateHistoricalSimulations({
    candlesMap: new Map([['SHORT3', shortSeries]]),
    symbols: ['SHORT3'],
    startDate: shortSeries[30].time,
    endDate: lastDate,
    scenario: '2R',
    simulationMode: 'OFFICIAL',
    benchmarkCycleByDate: benchPermMap,
    rsBySymbolAndDate: { SHORT3: 95 }
  });
  assert.equal(genShort.simulations.length, 0, 'Ativo com < 200 pregões nunca deve gerar trade na massa');

  assert.ok(genShort.meta.excludedAssets.some(a => a.symbol === 'SHORT3'), 'Ativo com < 200 pregões deve aparecer em excludedAssets');

  // Em ativo com 225 pregões totais, datas anteriores ao 200º pregão (índices 0..198) são bloqueadas por blockedByInsufficientHistory200
  const benchFull = new Map();
  candles.forEach(c => benchFull.set(`IBOV:${c.time}`, { isPermitted: true, isFavorable: true, benchmarkSymbol: 'IBOV', evalDate: c.time }));
  const genEarlyWindow = model.generateHistoricalSimulations({
    candlesMap: new Map([['EARLY3', candles]]),
    symbols: ['EARLY3'],
    startDate: candles[20].time,
    endDate: candles[220].time,
    scenario: '2R',
    simulationMode: 'OFFICIAL',
    benchmarkCycleByDate: benchFull,
    rsBySymbolAndDate: { EARLY3: 95 }
  });
  assert.ok(genEarlyWindow.meta.blockedBreakdown.blockedByInsufficientHistory200 > 0, 'Deve contabilizar blockedByInsufficientHistory200');
  for (const s of genEarlyWindow.simulations) {
    assert.ok(s.signalDate >= candles[199].time, `Nenhum trade pode ocorrer antes do 200º pregão (${candles[199].time}), recebido: ${s.signalDate}`);
  }
});
