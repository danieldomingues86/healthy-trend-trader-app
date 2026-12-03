'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PriceActionEngineModel = require('./price-action-engine-model');
const priceActionService = require('../backend/src/price-action');

function addBusinessDays(startIso, count) {
  const dates = [];
  const d = new Date(`${startIso}T12:00:00Z`);
  while (dates.length < count) {
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      dates.push(d.toISOString().slice(0, 10));
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dates;
}

/**
 * Gera uma série diária limpa de tendência de alta com pernas de avanço e pullbacks controlados.
 */
function buildHealthyUptrendSeries(options = {}) {
  const endWithPullback = Boolean(options.endWithPullback);
  // 4 ciclos de impulso (+12%) + contração (-4%) => HH/HL claros e ordenados
  const pattern = [
    // base inicial
    ...Array(10).fill(0.002),
    // impulso 1
    0.012, 0.014, 0.011, 0.015, 0.013, 0.012, 0.010, 0.011,
    // pullback 1 (estreito, raso)
    -0.006, -0.005, -0.004, -0.003,
    // impulso 2
    0.013, 0.015, 0.012, 0.014, 0.016, 0.011, 0.013, 0.012,
    // pullback 2
    -0.005, -0.006, -0.004, -0.002,
    // impulso 3
    0.014, 0.015, 0.012, 0.013, 0.015, 0.011, 0.014, 0.012,
    // pullback 3
    -0.005, -0.004, -0.004, -0.002,
    // impulso 4
    0.013, 0.014, 0.012, 0.015, 0.013, 0.012, 0.011, 0.013,
    ...(endWithPullback ? [-0.004, -0.004, -0.003, -0.002] : [0.012, 0.013, 0.011])
  ];

  const dates = addBusinessDays('2026-01-02', pattern.length);
  const candles = [];
  let price = 20.0;

  for (let i = 0; i < pattern.length; i += 1) {
    const ret = pattern[i];
    const open = price;
    const close = Number((open * (1 + ret)).toFixed(4));
    const spread = Math.abs(close - open);
    const wick = Math.max(open * 0.002, spread * 0.18);
    const high = Number((Math.max(open, close) + wick).toFixed(4));
    const low = Number((Math.min(open, close) - wick).toFixed(4));
    candles.push({
      time: dates[i],
      open,
      high,
      low,
      close,
      volume: ret >= 0 ? 1500000 : 850000
    });
    price = close;
  }
  return candles;
}

/**
 * Gera uma série diária deteriorando (LH/LL, queda acelerada, perda de fundos).
 */
function buildDeterioratingDowntrendSeries() {
  const pattern = [
    ...Array(8).fill(0.001),
    // queda 1
    -0.014, -0.016, -0.012, -0.015, -0.013, -0.014,
    // repique fraco 1
    0.006, 0.005, 0.004,
    // queda 2
    -0.015, -0.018, -0.014, -0.016, -0.015, -0.013,
    // repique fraco 2
    0.005, 0.006, 0.004,
    // queda 3
    -0.017, -0.019, -0.015, -0.014, -0.016, -0.018,
    // repique fraco 3
    0.005, 0.004, 0.003,
    // queda 4 acelerando abaixo do último fundo
    -0.018, -0.021, -0.019, -0.022, -0.017, -0.020
  ];

  const dates = addBusinessDays('2026-01-02', pattern.length);
  const candles = [];
  let price = 50.0;

  for (let i = 0; i < pattern.length; i += 1) {
    const ret = pattern[i];
    const open = price;
    const close = Number((open * (1 + ret)).toFixed(4));
    const spread = Math.abs(close - open);
    const wick = Math.max(open * 0.004, spread * 0.35);
    const high = Number((Math.max(open, close) + wick).toFixed(4));
    const low = Number((Math.min(open, close) - wick).toFixed(4));
    candles.push({
      time: dates[i],
      open,
      high,
      low,
      close,
      volume: 1200000
    });
    price = close;
  }
  return candles;
}

/**
 * Gera série errática com forte sobreposição de candles e pavios longos (serrote/whipsaw).
 */
function buildErraticWhipsawSeries() {
  const count = 65;
  const dates = addBusinessDays('2026-01-02', count);
  const candles = [];
  let price = 30.0;

  for (let i = 0; i < count; i += 1) {
    const sign = i % 2 === 0 ? 1 : -1;
    const move = sign * (0.006 + (i % 5) * 0.003);
    const open = price;
    const close = Number((open * (1 + move)).toFixed(4));
    // Pavios gigantes que sobrepõem os candles vizinhos
    const high = Number((Math.max(open, close) + open * 0.032).toFixed(4));
    const low = Number((Math.min(open, close) - open * 0.032).toFixed(4));
    candles.push({
      time: dates[i],
      open,
      high,
      low,
      close,
      volume: 900000
    });
    price = close;
  }
  return candles;
}

test('determinismo e reprodutibilidade: mesma série gera resultado e fingerprint idênticos', () => {
  const candles = buildHealthyUptrendSeries();
  const run1 = PriceActionEngineModel.diagnosePriceAction(candles, { symbol: 'WEGE3' });
  const run2 = PriceActionEngineModel.diagnosePriceAction(candles, { symbol: 'WEGE3' });

  assert.equal(run1.status, 'OK');
  assert.equal(run1.timeframe, '1D');
  assert.equal(run1.score, run2.score);
  assert.equal(run1.classification, run2.classification);
  assert.equal(run1.phase, run2.phase);
  assert.deepEqual(run1.evidences, run2.evidences);
  const { evaluatedAt: _t1, ...snap1 } = run1.auditSnapshot;
  const { evaluatedAt: _t2, ...snap2 } = run2.auditSnapshot;
  assert.deepEqual(snap1, snap2);
  assert.ok(typeof run1.auditSnapshot.fingerprint === 'string' && run1.auditSnapshot.fingerprint.length > 0);
});

test('zero look-ahead bias: candles futuros após targetDate não alteram nota, pivôs, fase nem evidências', () => {
  const baseCandles = buildHealthyUptrendSeries();
  const cutoffDate = baseCandles[baseCandles.length - 1].time;

  // Anexa 25 candles futuros de crash violento (-5% ao dia)
  const futureDates = addBusinessDays('2026-07-01', 25);
  let p = baseCandles[baseCandles.length - 1].close;
  const futureCrash = futureDates.map((date) => {
    const open = p;
    const close = Number((open * 0.95).toFixed(4));
    p = close;
    return {
      time: date,
      open,
      high: Number((open * 1.01).toFixed(4)),
      low: Number((close * 0.99).toFixed(4)),
      close,
      volume: 3000000
    };
  });

  const withoutFuture = PriceActionEngineModel.diagnosePriceAction(baseCandles, {
    symbol: 'TEST3',
    targetDate: cutoffDate
  });
  const withFuture = PriceActionEngineModel.diagnosePriceAction(baseCandles.concat(futureCrash), {
    symbol: 'TEST3',
    targetDate: cutoffDate
  });

  assert.equal(withoutFuture.date, cutoffDate);
  assert.equal(withFuture.date, cutoffDate);
  assert.equal(withFuture.score, withoutFuture.score);
  assert.equal(withFuture.classification, withoutFuture.classification);
  assert.equal(withFuture.phase, withoutFuture.phase);
  assert.deepEqual(withFuture.pivots, withoutFuture.pivots);
  assert.deepEqual(withFuture.evidences, withoutFuture.evidences);
  assert.equal(withFuture.auditSnapshot.fingerprint, withoutFuture.auditSnapshot.fingerprint);
});

test('tendência de alta saudável e organizada classifica como Excelente ou Forte com evidências positivas', () => {
  const candles = buildHealthyUptrendSeries({ endWithPullback: false });
  const diag = PriceActionEngineModel.diagnosePriceAction(candles, { symbol: 'UPTR3' });

  assert.equal(diag.status, 'OK');
  assert.ok(diag.score >= 70, `Esperado score >= 70 para tendência saudável, veio ${diag.score}`);
  assert.ok(['Excelente', 'Forte'].includes(diag.classification), `Classificação inesperada: ${diag.classification}`);
  assert.ok(String(diag.dimensions.structure.pattern).startsWith('ASCENDING'));
  assert.ok(diag.dimensions.structure.score >= 70);
  assert.ok(diag.evidences.positive.length >= 2, 'Deve explicar a nota com evidências positivas');
  assert.ok(['EXPANSAO', 'CONTRACAO'].includes(diag.phase));
});

test('tendência deteriorando com fundos descendentes classifica como Fraco ou Deteriorando em fase DETERIORACAO', () => {
  const candles = buildDeterioratingDowntrendSeries();
  const diag = PriceActionEngineModel.diagnosePriceAction(candles, { symbol: 'DOWN3' });

  assert.equal(diag.status, 'OK');
  assert.ok(diag.score < 50, `Esperado score < 50 para série deteriorando, veio ${diag.score}`);
  assert.ok(['Fraco', 'Deteriorando'].includes(diag.classification), `Classificação inesperada: ${diag.classification}`);
  assert.equal(diag.phase, 'DETERIORACAO');
  assert.ok(diag.evidences.negative.length >= 2, 'Deve explicar a nota com evidências negativas');
});

test('comportamento errático com alta sobreposição e pavios longos penaliza dimensão de regularidade', () => {
  const candles = buildErraticWhipsawSeries();
  const diag = PriceActionEngineModel.diagnosePriceAction(candles, { symbol: 'ERRT3' });

  assert.equal(diag.status, 'OK');
  assert.ok(
    diag.dimensions.regularity.score <= 55,
    `Regularidade deveria ser penalizada em série errática, veio ${diag.dimensions.regularity.score}`
  );
  assert.ok(diag.dimensions.regularity.avgOverlapPct >= 65);
  assert.equal(diag.dimensions.regularity.behaviorLabel, 'Errático');
  assert.ok(diag.evidences.negative.length >= 1);
});

test('dados insuficientes (< 25 pregões) não inventam pivôs nem classificação qualitativa', () => {
  const shortSeries = buildHealthyUptrendSeries().slice(0, 12);
  const diag = PriceActionEngineModel.diagnosePriceAction(shortSeries, { symbol: 'NEW3' });

  assert.equal(diag.status, 'INSUFFICIENT_DATA');
  assert.equal(diag.score, null);
  assert.equal(diag.classification, 'Dados Insuficientes');
  assert.equal(diag.confidence.level, 'NONE');
  assert.deepEqual(diag.pivots, []);
  assert.equal(diag.phase, 'INDETERMINADA');
});

test('serviço backend grava e recupera fotografia de auditoria por ativo e data sem duplicação', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'htt-pa-test-'));
  const storePath = path.join(tmpDir, 'price-action-snapshots.json');

  try {
    const candles = buildHealthyUptrendSeries();
    const d1 = candles[candles.length - 10].time;
    const d2 = candles[candles.length - 1].time;

    const r1 = priceActionService.diagnoseAsset('WEGE3', {
      candles,
      date: d1,
      storePath
    });
    const r2 = priceActionService.diagnoseAsset('WEGE3', {
      candles,
      date: d2,
      storePath
    });
    // Repetição na mesma data deve atualizar sem duplicar
    const r2Repeat = priceActionService.diagnoseAsset('WEGE3', {
      candles,
      date: d2,
      storePath
    });

    assert.equal(r1.snapshotRecorded, true);
    assert.equal(r2.snapshotRecorded, true);
    assert.equal(r2Repeat.auditSnapshot.fingerprint, r2.auditSnapshot.fingerprint);

    const history = priceActionService.getAuditHistory('WEGE3', { storePath });
    assert.equal(history.symbol, 'WEGE3');
    assert.equal(history.total, 2);
    assert.equal(history.snapshots[0].date, d2);
    assert.equal(history.snapshots[1].date, d1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('diagnóstico em ativo real da B3 (quando cache local existe) produz saída íntegra e explicável', () => {
  const loaded = priceActionService.loadDailyCandlesForSymbol('WEGE3');
  if (!loaded.candles || loaded.candles.length < 30) {
    // Ambiente sem cache COTAHIST local: pula sem falhar
    return;
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'htt-pa-b3-'));
  const storePath = path.join(tmpDir, 'snapshots.json');
  try {
    const diag = priceActionService.diagnoseAsset('WEGE3', { storePath });
    assert.equal(diag.status, 'OK');
    assert.equal(diag.timeframe, '1D');
    assert.equal(diag.market, 'B3');
    assert.ok(diag.score >= 0 && diag.score <= 100);
    assert.ok(['Excelente', 'Forte', 'Regular', 'Fraco', 'Deteriorando'].includes(diag.classification));
    assert.ok(diag.evidences.positive.length + diag.evidences.negative.length >= 2);
    assert.equal(diag.snapshotRecorded, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('faixas centralizadas e configuráveis: 90-100 Excelente, 75-89 Forte, 60-74 Regular, 40-59 Fraco, 0-39 Deteriorando', () => {
  assert.equal(PriceActionEngineModel.classifyScore(95), 'Excelente');
  assert.equal(PriceActionEngineModel.classifyScore(90), 'Excelente');
  assert.equal(PriceActionEngineModel.classifyScore(86), 'Forte');
  assert.equal(PriceActionEngineModel.classifyScore(75), 'Forte');
  assert.equal(PriceActionEngineModel.classifyScore(74), 'Regular');
  assert.equal(PriceActionEngineModel.classifyScore(60), 'Regular');
  assert.equal(PriceActionEngineModel.classifyScore(59), 'Fraco');
  assert.equal(PriceActionEngineModel.classifyScore(40), 'Fraco');
  assert.equal(PriceActionEngineModel.classifyScore(39), 'Deteriorando');
  assert.equal(PriceActionEngineModel.classifyScore(0), 'Deteriorando');
  assert.equal(PriceActionEngineModel.classifyScore(null), 'Dados Insuficientes');

  // Permite calibração futura via customBands sem alterar código da UI
  const customBands = [
    { key: 'EXCELENTE', label: 'Excelente', min: 80, max: 100, rangeLabel: '80–100', tone: 'good', meaning: 'Custom' },
    { key: 'DETERIORANDO', label: 'Deteriorando', min: 0, max: 79, rangeLabel: '0–79', tone: 'bad', meaning: 'Custom' }
  ];
  assert.equal(PriceActionEngineModel.classifyScore(82, customBands), 'Excelente');
});

test('diagnóstico retorna linguagem natural, breakdown das 5 dimensões e evidências visuais para o gráfico Diário', () => {
  const candles = buildHealthyUptrendSeries();
  const diag = PriceActionEngineModel.diagnosePriceAction(candles, { symbol: 'WEGE3' });

  assert.equal(diag.diagnosticType, 'CALCULATED');
  assert.ok(typeof diag.naturalSummary === 'string' && diag.naturalSummary.includes('Price Action'));
  assert.ok(typeof diag.mainAttentionPoint === 'string' && diag.mainAttentionPoint.length > 0);
  assert.equal(diag.dimensionBreakdown.length, 5);
  const weightSum = diag.dimensionBreakdown.reduce((acc, d) => acc + d.weightPct, 0);
  assert.equal(weightSum, 100);
  assert.ok(Array.isArray(diag.chartEvidences.pivotMarkers) && diag.chartEvidences.pivotMarkers.length > 0);
  assert.ok(diag.chartEvidences.supportLevel && diag.chartEvidences.resistanceLevel);
});

test('UI de Análise de Price Action renderiza widget de nota, barra proporcional, 5 dimensões e estado de dados insuficientes', () => {
  // Carrega o renderizador no contexto global simulado
  globalThis.PriceActionEngineModel = PriceActionEngineModel;
  require('./ticker-chart-price-action');
  const ui = globalThis.TickerChartPriceAction;
  assert.ok(ui && typeof ui.renderHeroQualityWidget === 'function');

  const candles = buildHealthyUptrendSeries();
  const diag = PriceActionEngineModel.diagnosePriceAction(candles, { symbol: 'WEGE3' });
  const switcherHtml = ui.renderViewSwitcher('price-action', diag);
  const heroHtml = ui.renderHeroQualityWidget(diag, { symbol: 'WEGE3' }, { showOverlay: true });
  const detailsHtml = ui.renderPriceActionDetailsSection(diag);

  assert.match(switcherHtml, /Contexto de Mercado/);
  assert.match(switcherHtml, /Análise de Price Action/);
  assert.match(heroHtml, new RegExp(`width: ${diag.score}%`));
  assert.match(heroHtml, /Diagnóstico Calculado/);
  assert.match(heroHtml, /WEGE3/);
  assert.doesNotMatch(heroHtml, /AXIA3/);
  assert.match(detailsHtml, /Estrutura de Topos e Fundos/);
  assert.match(detailsHtml, /Organização dos Movimentos/);
  assert.match(detailsHtml, /Regularidade dos Candles/);
  assert.match(detailsHtml, /Qualidade dos Pullbacks/);
  assert.match(detailsHtml, /Fase Atual do Preço/);
  assert.match(detailsHtml, /Fatores que melhoraram a avaliação/);
  assert.match(detailsHtml, /Fatores que reduziram a avaliação/);
  assert.match(detailsHtml, /Principal ponto de atenção/);

  // Estado de dados insuficientes nunca exibe nota fictícia
  const shortDiag = PriceActionEngineModel.diagnosePriceAction(candles.slice(0, 10), { symbol: 'NEW3' });
  const shortHeroHtml = ui.renderHeroQualityWidget(shortDiag, { symbol: 'NEW3' });
  assert.match(shortHeroHtml, /Dados Insuficientes/);
  assert.match(shortHeroHtml, /width: 0%/);
});

test('Radar de Oportunidades: filtra e ordena por Price Action sem ocultar ativos fracos por padrão e preservando >= 500 negócios/dia', () => {
  const OpportunityRadarModel = require('./opportunity-radar-model');
  const mockItems = [
    {
      symbol: 'WEGE3',
      status: 'Pronto para entrada',
      market: 'IBOV',
      grade: 'A',
      rsScore: 88,
      tradesCount: 1500,
      liquidity: { isEligible: true },
      priceAction: { status: 'OK', score: 86, classification: 'Forte', classificationKey: 'FORTE', tone: 'good' }
    },
    {
      symbol: 'PETR4',
      status: 'Pronto para entrada',
      market: 'IBOV',
      grade: 'B',
      rsScore: 95,
      tradesCount: 4200,
      liquidity: { isEligible: true },
      priceAction: { status: 'OK', score: 45, classification: 'Fraco', classificationKey: 'FRACO', tone: 'warn' }
    },
    {
      symbol: 'ITUB4',
      status: 'Pronto para entrada',
      market: 'IBOV',
      grade: 'A',
      rsScore: 80,
      tradesCount: 3100,
      liquidity: { isEligible: true },
      priceAction: { status: 'INSUFFICIENT_DATA', score: null, classification: 'Dados Insuficientes', classificationKey: 'DADOS_INSUFICIENTES', tone: 'insufficient', insufficientData: true }
    },
    {
      symbol: 'ILLIQ3',
      status: 'Pronto para entrada',
      market: 'IBOV',
      grade: 'A',
      rsScore: 99,
      tradesCount: 120, // abaixo do mínimo obrigatório de 500 negócios/dia
      liquidity: { isEligible: true },
      priceAction: { status: 'OK', score: 96, classification: 'Excelente', classificationKey: 'EXCELENTE', tone: 'good' }
    }
  ];

  // 1. Por padrão (ALL), nunca oculta Price Action Fraco nem Dados Insuficientes, mas mantém exclusão de < 500 negócios
  const defaultRes = OpportunityRadarModel.filterOpportunities(mockItems, { market: 'IBOV', priceAction: 'ALL', sortBy: 'DEFAULT' });
  assert.deepEqual(defaultRes.map((i) => i.symbol), ['WEGE3', 'PETR4', 'ITUB4']);

  // 2. Ordenação por nota de Price Action (DESC) coloca maior nota primeiro e Dados Insuficientes por último
  const sortedDesc = OpportunityRadarModel.filterOpportunities(mockItems, { market: 'IBOV', priceAction: 'ALL', sortBy: 'PRICE_ACTION_DESC' });
  assert.deepEqual(sortedDesc.map((i) => i.symbol), ['WEGE3', 'PETR4', 'ITUB4']);

  // 3. Ordenação por nota de Price Action (ASC) coloca menor nota válida primeiro e Dados Insuficientes por último
  const sortedAsc = OpportunityRadarModel.filterOpportunities(mockItems, { market: 'IBOV', priceAction: 'ALL', sortBy: 'PRICE_ACTION_ASC' });
  assert.deepEqual(sortedAsc.map((i) => i.symbol), ['PETR4', 'WEGE3', 'ITUB4']);

  // 4. Filtro por classificação específica
  const onlyForte = OpportunityRadarModel.filterOpportunities(mockItems, { market: 'IBOV', priceAction: 'FORTE' });
  assert.deepEqual(onlyForte.map((i) => i.symbol), ['WEGE3']);

  const onlyInsuf = OpportunityRadarModel.filterOpportunities(mockItems, { market: 'IBOV', priceAction: 'DADOS_INSUFICIENTES' });
  assert.deepEqual(onlyInsuf.map((i) => i.symbol), ['ITUB4']);
});

test('Trading Rubric Fase 1 (registro independente) e Fase 2 (integração controlada com bloqueio soberano)', () => {
  const PriceActionRubricModel = require('./price-action-rubric-model');
  const candles = buildHealthyUptrendSeries();
  const diag = PriceActionEngineModel.diagnosePriceAction(candles, { symbol: 'WEGE3' });
  const snap = PriceActionRubricModel.buildImmutableSnapshot(diag, { symbol: 'WEGE3', operationDate: '2026-03-23' });

  assert.equal(snap.immutable, true);
  assert.equal(snap.phaseMode, 'PHASE_1_OBSERVATION');
  assert.equal(snap.symbol, 'WEGE3');
  assert.equal(snap.score, diag.score);

  // Fase 1 (padrão): enabled = false => zero alteração na nota, grade ou Risk Budget
  const phase1 = PriceActionRubricModel.simulateControlledIntegration(
    { score: 78, grade: 'B', riskBudgetPct: 0.75 },
    snap
  );
  assert.equal(phase1.applied, false);
  assert.equal(phase1.after.score, 78);
  assert.equal(phase1.after.grade, 'B');
  assert.equal(phase1.after.riskBudgetPct, 0.75);

  // Fase 2 (ativação controlada): bônus limitado e deduplicado, grade estritamente em A/B/C/D
  const phase2 = PriceActionRubricModel.simulateControlledIntegration(
    { score: 80, grade: 'B', riskBudgetPct: 0.75 },
    snap,
    { enabled: true }
  );
  assert.equal(phase2.applied, true);
  assert.ok(phase2.deltaScore > 0 && phase2.deltaScore <= 8);
  assert.ok(['A', 'B', 'C', 'D'].includes(phase2.after.grade));

  // Hard Gate soberano: Price Action Excelente NUNCA autoriza operação bloqueada por liquidez / Grade D
  const blocked = PriceActionRubricModel.simulateControlledIntegration(
    { score: 45, grade: 'D', riskBudgetPct: 0, liquidityBlocked: true },
    snap,
    { enabled: true }
  );
  assert.equal(blocked.applied, false);
  assert.equal(blocked.blockedByHardGate, true);
  assert.equal(blocked.after.grade, 'D');
  assert.equal(blocked.after.riskBudgetPct, 0);
});

test('Trading Rubric Fase 3: estatísticas por classificação, dimensão e contexto usam exclusivamente a fotografia histórica', () => {
  const PriceActionRubricModel = require('./price-action-rubric-model');
  const trades = [
    {
      status: 'closed',
      entryDate: '2026-01-10',
      rMultiple: 2.5,
      metadata: {
        marketCycleUsed: 'healthy',
        priceActionSnapshot: {
          status: 'OK',
          score: 88,
          classification: 'Forte',
          dimensionScores: { structure: 90, organization: 85, regularity: 88, pullbackQuality: 82, phase: 86 }
        }
      }
    },
    {
      status: 'closed',
      entryDate: '2026-01-20',
      rMultiple: -1.0,
      metadata: {
        marketCycleUsed: 'healthy',
        priceActionSnapshot: {
          status: 'OK',
          score: 82,
          classification: 'Forte',
          dimensionScores: { structure: 80, organization: 80, regularity: 82, pullbackQuality: 78, phase: 80 }
        }
      }
    },
    {
      status: 'closed',
      entryDate: '2026-02-05',
      rMultiple: -1.0,
      metadata: {
        marketCycleUsed: 'defensive',
        priceActionSnapshot: {
          status: 'OK',
          score: 44,
          classification: 'Fraco',
          dimensionScores: { structure: 40, organization: 45, regularity: 42, pullbackQuality: 48, phase: 40 }
        }
      }
    },
    {
      status: 'closed',
      entryDate: '2026-02-15',
      rMultiple: 1.5,
      metadata: { marketCycleUsed: 'healthy' } // sem fotografia histórica
    }
  ];

  const stats = PriceActionRubricModel.computePriceActionTradeStats(trades);
  assert.equal(stats.totalEvaluatedTrades, 4);
  assert.equal(stats.tradesWithHistoricalSnapshot, 3);

  const forte = stats.byClassification.find((g) => g.label === 'Forte');
  assert.equal(forte.tradeCount, 2);
  assert.equal(forte.winRatePct, 50);
  assert.equal(forte.expectancyR, 0.75);
  assert.equal(forte.maxDrawdownR, 1);
  assert.deepEqual(forte.samplePeriod, { from: '2026-01-10', to: '2026-01-20' });

  const fraco = stats.byClassification.find((g) => g.label === 'Fraco');
  assert.equal(fraco.tradeCount, 1);
  assert.equal(fraco.winRatePct, 0);
  assert.equal(fraco.expectancyR, -1);

  const semFoto = stats.byClassification.find((g) => g.label === 'Sem Fotografia Histórica');
  assert.equal(semFoto.tradeCount, 1);

  assert.equal(stats.byDimensionQuality.structure.groups[0].tradeCount, 2); // Alta (>=75)
  assert.equal(stats.byDimensionQuality.pullbackQuality.groups[0].tradeCount, 2);
  const favCtx = stats.byContextComparison.find((c) => c.context === 'FAVORAVEL');
  const desfavCtx = stats.byContextComparison.find((c) => c.context === 'DESFAVORAVEL');
  assert.equal(favCtx.tradeCount, 3);
  assert.equal(desfavCtx.tradeCount, 1);
  assert.equal(stats.readinessForPhase2.enabled, false);
  assert.equal(stats.readinessForPhase2.isSampleSufficient, false);
});

test('painel independente de Price Action na Trading Rubric e persistência em trades.js', () => {
  require('./price-action-rubric-panel');
  const panel = globalThis.PriceActionRubricPanel;
  const diag = PriceActionEngineModel.diagnosePriceAction(buildHealthyUptrendSeries(), { symbol: 'WEGE3' });
  const html = panel.buildPanelHtml(diag);
  assert.match(html, /Sem impacto na Grade \/ Risk Budget/);
  assert.match(html, /WEGE3/);
  assert.match(html, /FASE 1/);

  const tradesService = require('../backend/src/trades');
  const plan = tradesService.normalizePlan({
    asset: 'WEGE3',
    market: 'Ações B3',
    direction: 'long',
    entry: 50,
    stop: 47,
    suggestedQty: 100,
    executedQty: 100,
    riskPct: 0.01,
    grade: 'A',
    rubricScore: 90,
    entryDate: '2026-03-23',
    priceActionSnapshot: diag
  });
  assert.equal(plan.rubricGrade, 'A');
  assert.equal(plan.rubricScore, 90);
  assert.equal(plan.metadata.priceActionSnapshot.immutable, true);
  assert.equal(plan.metadata.priceActionSnapshot.score, diag.score);
});

test('integração: server.js expõe endpoints de price action e index.html carrega motor e visão de Gráficos', () => {
  const serverSrc = fs.readFileSync(path.join(__dirname, '..', 'backend', 'src', 'server.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const tcSrc = fs.readFileSync(path.join(__dirname, 'ticker-chart.js'), 'utf8');

  assert.match(serverSrc, /\/api\/price-action\/diagnose/);
  assert.match(serverSrc, /\/api\/price-action\/history/);
  assert.match(serverSrc, /\/api\/price-action\/rubric-stats/);
  assert.match(htmlSrc, /frontend\/price-action-engine-model\.js/);
  assert.match(htmlSrc, /frontend\/price-action-rubric-model\.js/);
  assert.match(htmlSrc, /frontend\/price-action-rubric-panel\.js/);
  assert.match(htmlSrc, /frontend\/ticker-chart-price-action\.js/);
  assert.match(htmlSrc, /frontend\/ticker-chart-price-action\.css/);
  assert.match(tcSrc, /TickerChartPriceAction/);
  assert.match(tcSrc, /applyPriceActionChartOverlays/);
});
