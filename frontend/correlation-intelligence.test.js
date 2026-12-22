'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CorrelationModel = require('./correlation-intelligence-model.js');
const correlationService = require('../backend/src/correlation-intelligence.js');

function buildSyntheticSeries(startPrice, dailyReturns, startDateIso = '2026-07-01') {
  const candles = [];
  let price = startPrice;
  const d = new Date(`${startDateIso}T12:00:00Z`);
  candles.push({ date: d.toISOString().slice(0, 10), close: Number(price.toFixed(4)) });
  for (const r of dailyReturns) {
    d.setUTCDate(d.getUTCDate() + 1);
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
    price = price * (1 + r);
    candles.push({ date: d.toISOString().slice(0, 10), close: Number(price.toFixed(4)) });
  }
  return candles;
}

test('CorrelationModel — calcula Pearson estritamente sobre retornos diários e respeita janela e limites configuráveis', () => {
  // 80 retornos diários sintéticos
  const baseReturns = Array.from({ length: 80 }, (_, i) => ((i % 5) - 2) * 0.008 + (i % 3 === 0 ? 0.004 : -0.002));
  const correlatedReturns = baseReturns.map((r, i) => r * 0.95 + (i % 2 === 0 ? 0.0005 : -0.0005));
  const inverseReturns = baseReturns.map(r => -r * 0.9);

  // Preços absolutos em escalas muito diferentes (R$ 10 vs R$ 250) para provar uso de retornos
  const cA = buildSyntheticSeries(10, baseReturns);
  const cB = buildSyntheticSeries(250, correlatedReturns);
  const cInv = buildSyntheticSeries(100, inverseReturns);

  const highRes = CorrelationModel.evaluateStatisticalCorrelation(cA, cB, { windowDays: 60 }, { referenceDate: cA[cA.length - 1].date });
  assert.equal(highRes.status, 'AVAILABLE');
  assert.equal(highRes.level, CorrelationModel.LEVELS.HIGH);
  assert.equal(highRes.alignedObservations, 60);
  assert.ok(highRes.coefficient > 0.95);
  assert.equal(highRes.isStale, false);

  // Janela configurável (90 pregões — 80 disponíveis) e threshold mais alto (0.999) rebaixa para MODERATE
  const customThreshold = CorrelationModel.evaluateStatisticalCorrelation(
    cA,
    cB,
    { windowDays: 90, thresholds: { statisticalHigh: 0.9999, statisticalModerate: 0.50 } },
    { referenceDate: cA[cA.length - 1].date }
  );
  assert.equal(customThreshold.alignedObservations, 80);
  assert.equal(customThreshold.level, CorrelationModel.LEVELS.MODERATE);

  // Correlação negativa forte não dispara alerta de concentração positiva alta
  const invRes = CorrelationModel.evaluateStatisticalCorrelation(cA, cInv, { windowDays: 60 }, { referenceDate: cA[cA.length - 1].date });
  assert.equal(invRes.status, 'AVAILABLE');
  assert.equal(invRes.direction, 'INVERSE');
  assert.equal(invRes.level, CorrelationModel.LEVELS.LOW);
});

test('CorrelationModel — histórico insuficiente nunca fabrica alta correlação e sinaliza indisponibilidade e defasagem', () => {
  const shortReturns = [0.01, -0.005, 0.012, 0.008, -0.004, 0.009, 0.003, -0.002, 0.007, 0.005];
  const cA = buildSyntheticSeries(20, shortReturns, '2026-01-02');
  const cB = buildSyntheticSeries(30, shortReturns, '2026-01-02');

  const res = CorrelationModel.evaluateStatisticalCorrelation(
    cA,
    cB,
    { windowDays: 60, minAlignedObservations: 30, maxStaleDays: 10 },
    { referenceDate: '2026-12-03' }
  );

  assert.equal(res.status, 'UNAVAILABLE');
  assert.equal(res.level, CorrelationModel.LEVELS.UNAVAILABLE);
  assert.equal(res.coefficient, null);
  assert.equal(res.isStale, true);
  assert.match(res.reason, /Histórico comum insuficiente/);
});

test('CorrelationService — Ações BR (ITUB4 aberto + BBDC4 selecionado) identifica exposição bancária brasileira e correlação real', () => {
  const result = correlationService.evaluateAgainstPositions(
    { symbol: 'BBDC4', market: 'Ações' },
    [{ id: 'pos-itub', symbol: 'ITUB4', market: 'Ações', direction: 'long' }],
    { windowDays: 60 }
  );

  assert.equal(result.candidate.symbol, 'BBDC4');
  assert.equal(result.overallLevel, CorrelationModel.LEVELS.HIGH);
  assert.equal(result.shouldAlert, true);
  assert.equal(result.blocking, false, 'Nunca deve bloquear automaticamente o trade');
  assert.equal(result.rubricImpact, 'NONE', 'Nunca deve alterar a Rubric técnica');
  assert.equal(result.relatedPositions.length, 1);

  const rel = result.relatedPositions[0];
  assert.equal(rel.symbol, 'ITUB4');
  assert.ok(rel.triggeredDimensions.includes('economic'), 'Deve identificar dimensão econômica (Bancos)');
  assert.equal(rel.dimensions.economic.level, CorrelationModel.LEVELS.HIGH);
  assert.match(result.message, /ITUB4/);
  assert.match(result.message, /BBDC4/);
  assert.ok(result.auditRecord && result.auditRecord.candidateSymbol === 'BBDC4');
  assert.equal(result.futureRiskIntegration.combinedExposureReady, true);
});

test('CorrelationService — EUA / BDRs (MSFT aberto + GOOGL selecionado, e MSFT34 + GOGL34) identifica Tecnologia e mercado americano', () => {
  const resUs = correlationService.evaluateAgainstPositions(
    { symbol: 'GOOGL', market: 'EUA' },
    [{ id: 'pos-msft', symbol: 'MSFT', market: 'EUA', direction: 'long' }],
    { windowDays: 60 }
  );

  assert.equal(resUs.shouldAlert, true);
  assert.ok([CorrelationModel.LEVELS.HIGH, CorrelationModel.LEVELS.MODERATE].includes(resUs.overallLevel));
  const relUs = resUs.relatedPositions[0];
  assert.equal(relUs.symbol, 'MSFT');
  assert.ok(relUs.triggeredDimensions.includes('market'), 'Deve identificar exposição ao mercado americano');

  const resBdr = correlationService.evaluateAgainstPositions(
    { symbol: 'GOGL34', market: 'BDR' },
    [{ id: 'pos-msft34', symbol: 'MSFT34', market: 'BDR', direction: 'long' }],
    { windowDays: 60 }
  );
  assert.equal(resBdr.shouldAlert, true);
  assert.equal(resBdr.candidate.assetClass, CorrelationModel.ASSET_CLASSES.BDR);
  assert.equal(resBdr.candidate.originCountry, 'Estados Unidos');
  assert.ok(resBdr.relatedPositions[0].dimensions.market.sharedMacroFactors.includes('Câmbio USD/BRL'));
});

test('CorrelationService — FIIs e Futuros respeitam atributos específicos de cada classe sem gerar falso alarme cruzado', () => {
  // Dois FIIs do mesmo segmento (Logística)
  const resFii = correlationService.evaluateAgainstPositions(
    { symbol: 'XPLG11', market: 'FII' },
    [{ id: 'pos-hglg', symbol: 'HGLG11', market: 'FII', direction: 'long' }],
    { windowDays: 60 }
  );
  assert.equal(resFii.shouldAlert, true);
  assert.equal(resFii.candidate.assetClass, CorrelationModel.ASSET_CLASSES.FII);
  assert.equal(resFii.relatedPositions[0].dimensions.economic.sharedIndustry, 'FII Logística');

  // Dois futuros agrícolas (CCM Milho + ICF Café -> Commodities Agrícolas)
  const resFut = correlationService.evaluateAgainstPositions(
    { symbol: 'ICF', market: 'Futuros' },
    [{ id: 'pos-ccm', symbol: 'CCM', market: 'Futuros', direction: 'long' }],
    { windowDays: 60 }
  );
  assert.equal(resFut.shouldAlert, true);
  assert.equal(resFut.candidate.assetClass, CorrelationModel.ASSET_CLASSES.FUTURES);
  assert.ok(resFut.relatedPositions[0].dimensions.economic.sharedFactors.includes('Commodities Agrícolas'));
});

test('CorrelationService — BDRs de índices/negócios distintos (COCA34 vs AMZO34) não geram falso alerta de alta/moderada correlação', () => {
  const res = correlationService.evaluateAgainstPositions(
    { symbol: 'COCA34', market: 'BDR' },
    [{ id: 'pos-amzo34', symbol: 'AMZO34', market: 'BDR', direction: 'long' }],
    { windowDays: 60 }
  );
  assert.equal(res.candidate.benchmarkIndex, 'S&P 500');
  assert.equal(res.allEvaluations[0].dimensions.market.level, CorrelationModel.LEVELS.LOW);
  assert.equal(res.allEvaluations[0].dimensions.statistical.status, 'AVAILABLE');
  assert.equal(res.overallLevel, CorrelationModel.LEVELS.LOW);
  assert.equal(res.shouldAlert, false);
});

test('Integração Frontend/Backend — rotas, scripts, CSS e integração Novo Trade Passo 1 presentes', () => {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const server = fs.readFileSync(path.join(rootDir, 'backend', 'src', 'server.js'), 'utf8');
  const css = fs.readFileSync(path.join(rootDir, 'frontend', 'correlation-intelligence.css'), 'utf8');
  const uiJs = fs.readFileSync(path.join(rootDir, 'frontend', 'correlation-intelligence.js'), 'utf8');

  assert.match(server, /\/api\/correlation\/evaluate/, 'server.js deve expor /api/correlation/evaluate');
  assert.match(html, /correlation-intelligence\.css/, 'index.html deve carregar correlation-intelligence.css');
  assert.match(html, /correlation-intelligence-model\.js/, 'index.html deve carregar correlation-intelligence-model.js');
  assert.match(html, /correlation-intelligence\.js/, 'index.html deve carregar correlation-intelligence.js');
  assert.match(uiJs, /correlationAlertModalOverlay/, 'Frontend deve exibir modal artístico de alerta no Novo Trade');
  assert.match(css, /\.corr-modal--high/, 'CSS deve diferenciar modal vermelho (alta correlação)');
  assert.match(css, /\.corr-modal--moderate/, 'CSS deve diferenciar modal amarelo (correlação moderada)');
});
