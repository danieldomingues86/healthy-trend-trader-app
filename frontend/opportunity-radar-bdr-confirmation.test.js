'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RadarModel = require('./opportunity-radar-model.js');
const radarBackend = require('../backend/src/opportunity-radar.js');

test('BDR Confirmação Internacional — 1. BDRX em alta + S&P 500 e Nasdaq-100 em baixa resulta em DESFAVORÁVEL com alerta oficial', () => {
  const res = RadarModel.evaluateBdrInternationalConfirmation({
    bdrx: { state: 'healthy', score: 78, dataAsOf: '2026-12-02', available: true },
    sp500: { state: 'defensive', score: 34, dataAsOf: '2026-12-02', available: true },
    nasdaq: { state: 'defensive', score: 29, dataAsOf: '2026-12-02', available: true },
    referenceDate: '2026-12-03'
  });

  assert.equal(res.status, 'BLOCKED_INTERNATIONAL_DOWN');
  assert.equal(res.allowNewBuys, false);
  assert.equal(res.effectiveState, 'defensive');
  assert.equal(res.label, 'DESFAVORÁVEL PARA NOVAS COMPRAS DE BDRs');
  assert.equal(res.alertTitle, 'RADAR DE OPORTUNIDADES — ATENÇÃO AO MERCADO INTERNACIONAL');
  assert.match(res.alertMessage, /BDRX em alta, mas o mercado internacional está em baixa/i);
  assert.match(res.alertMessage, /BDR é um espelho do mercado de origem/i);
  // Classificação geral do BDRX permanece preservada como positiva/complementar
  assert.equal(res.bdrx.state, 'healthy');
  assert.equal(res.bdrx.role, 'COMPLEMENTARY');
  assert.equal(res.internationalIndices.length, 2);
  assert.match(res.preserveOpenPositionsNote, /posições já abertas/i);
});

test('BDR Confirmação Internacional — 2. Concordância plena (S&P 500 + Nasdaq-100 + BDRX favoráveis) libera compras', () => {
  const res = RadarModel.evaluateBdrInternationalConfirmation({
    bdrx: { state: 'healthy', score: 80, dataAsOf: '2026-12-02', available: true },
    sp500: { state: 'healthy', score: 82, dataAsOf: '2026-12-02', available: true },
    nasdaq: { state: 'healthy', score: 85, dataAsOf: '2026-12-02', available: true },
    referenceDate: '2026-12-03'
  });

  assert.equal(res.status, 'CONFIRMED');
  assert.equal(res.allowNewBuys, true);
  assert.equal(res.effectiveState, 'healthy');
});

test('BDR Confirmação Internacional — 3. Mercado fechado não é confundido com ciclo de baixa', () => {
  const res = RadarModel.evaluateBdrInternationalConfirmation({
    bdrx: { state: 'healthy', score: 80, dataAsOf: '2026-12-02', available: true },
    sp500: { state: 'healthy', score: 82, dataAsOf: '2026-12-02', available: true },
    nasdaq: { state: 'healthy', score: 85, dataAsOf: '2026-12-02', available: true },
    referenceDate: '2026-12-03',
    isMarketClosed: true
  });

  assert.equal(res.isMarketClosed, true);
  assert.equal(res.status, 'CONFIRMED');
  assert.equal(res.allowNewBuys, true);
  assert.equal(res.effectiveState, 'healthy');
});

test('BDR Confirmação Internacional — 4. Divergência (internacionais positivos + BDRX fraco ou EUA divergentes) não presume confirmação automática', () => {
  const resWeakBdrx = RadarModel.evaluateBdrInternationalConfirmation({
    bdrx: { state: 'defensive', score: 35, dataAsOf: '2026-12-02', available: true },
    sp500: { state: 'healthy', score: 80, dataAsOf: '2026-12-02', available: true },
    nasdaq: { state: 'healthy', score: 84, dataAsOf: '2026-12-02', available: true },
    referenceDate: '2026-12-03'
  });
  assert.equal(resWeakBdrx.status, 'DIVERGENCE_EVALUATE');
  assert.equal(resWeakBdrx.allowNewBuys, false);
  assert.match(resWeakBdrx.alertMessage, /BDRX permanece fraco/i);

  const resSplitUs = RadarModel.evaluateBdrInternationalConfirmation({
    bdrx: { state: 'healthy', score: 75, dataAsOf: '2026-12-02', available: true },
    sp500: { state: 'healthy', score: 78, dataAsOf: '2026-12-02', available: true },
    nasdaq: { state: 'defensive', score: 38, dataAsOf: '2026-12-02', available: true },
    referenceDate: '2026-12-03'
  });
  assert.equal(resSplitUs.status, 'DIVERGENCE_EVALUATE');
  assert.equal(resSplitUs.allowNewBuys, false);
});

test('BDR Confirmação Internacional — 5. Dados internacionais ausentes ou desatualizados exibem CONFIRMAÇÃO INTERNACIONAL INDISPONÍVEL', () => {
  const resMissing = RadarModel.evaluateBdrInternationalConfirmation({
    bdrx: { state: 'healthy', score: 80, dataAsOf: '2026-12-02', available: true },
    sp500: { state: 'unavailable', available: false },
    nasdaq: { state: 'healthy', score: 82, dataAsOf: '2026-12-02', available: true },
    referenceDate: '2026-12-03'
  });
  assert.equal(resMissing.status, 'UNAVAILABLE');
  assert.equal(resMissing.allowNewBuys, false);
  assert.equal(resMissing.label, 'CONFIRMAÇÃO INTERNACIONAL INDISPONÍVEL');
  assert.equal(resMissing.hasUnavailableData, true);

  const resStale = RadarModel.evaluateBdrInternationalConfirmation({
    bdrx: { state: 'healthy', score: 80, dataAsOf: '2026-12-02', available: true },
    sp500: { state: 'healthy', score: 82, dataAsOf: '2026-10-15', available: true },
    nasdaq: { state: 'healthy', score: 85, dataAsOf: '2026-10-15', available: true },
    referenceDate: '2026-12-03',
    maxStaleDays: 7
  });
  assert.equal(resStale.status, 'UNAVAILABLE');
  assert.equal(resStale.allowNewBuys, false);
  assert.equal(resStale.label, 'CONFIRMAÇÃO INTERNACIONAL INDISPONÍVEL');
  assert.equal(resStale.hasStaleData, true);
});

test('BDR Confirmação Internacional — 6. Seleção de benchmarks e integração real com backend/UI sem alterar IBOV', async () => {
  const nasdaqSel = RadarModel.selectRelevantInternationalBenchmarksForBdr({ originExchange: 'NASDAQ' });
  assert.equal(nasdaqSel.primary, 'nasdaq');
  assert.deepEqual(nasdaqSel.relevantIds, ['nasdaq', 'sp500']);

  const nyseSel = RadarModel.selectRelevantInternationalBenchmarksForBdr({ originExchange: 'NYSE' });
  assert.equal(nyseSel.primary, 'sp500');

  const mcPath = path.resolve(__dirname, '..', 'backend', 'data', 'market-cache.json');
  if (fs.existsSync(mcPath)) {
    const cache = JSON.parse(fs.readFileSync(mcPath, 'utf8'));
    const payload = await radarBackend.getOpportunityRadarData(cache, { strategy: 'TREND_FOLLOWING' });
    assert.ok(payload.bdrInternationalConfirmation, 'Backend Radar deve retornar bdrInternationalConfirmation');
    assert.equal(payload.marketCycles.IBOV.name, 'Ações B3 (IBOV)', 'Regra das ações brasileiras (IBOV) deve permanecer intacta');
    assert.equal(payload.bdrInternationalConfirmation.internationalIndices.length, 2);
  }

  const uiJs = fs.readFileSync(path.join(__dirname, 'opportunity-radar.js'), 'utf8');
  const uiCss = fs.readFileSync(path.join(__dirname, 'opportunity-radar.css'), 'utf8');
  assert.match(uiJs, /renderIntegratedBdrInternationalPanel/);
  assert.equal(uiJs.includes('radarBdrInternationalAlertContainer'), false, 'Banner superior duplicado deve ser removido');
  assert.match(uiCss, /\.radar-defense-panel\.has-intl-panel/);
  assert.match(uiCss, /\.radar-defense-intl-card/);
});
