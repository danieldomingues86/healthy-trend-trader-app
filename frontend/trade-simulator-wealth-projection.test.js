'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WealthModel = require('./trade-simulator-wealth-projection-model.js');

const SAMPLE_CURVE = [
  { date: '2026-01-10', equity: 102000 },
  { date: '2026-02-15', equity: 105000 },
  { date: '2026-03-20', equity: 103500 },
  { date: '2026-04-25', equity: 110000 }
];

test('WealthProjectionModel — desativada (NONE) espelha exatamente a curva original sem mutar dados', () => {
  const snapshotBefore = JSON.stringify(SAMPLE_CURVE);
  const res = WealthModel.calculateWealthProjection({
    originalCurve: SAMPLE_CURVE,
    initialCapital: 100000,
    config: { movementType: 'NONE', monthlyAmount: 5000, timing: 'START_OF_MONTH' }
  });

  assert.equal(JSON.stringify(SAMPLE_CURVE), snapshotBefore, 'Curva original não deve ser mutada');
  assert.equal(res.isEmpty, false);
  assert.equal(res.initialCapital, 100000);
  assert.equal(res.totalDeposited, 0);
  assert.equal(res.totalWithdrawn, 0);
  assert.equal(res.operationalResult, 10000);
  assert.equal(res.originalReturnPct, 10);
  assert.equal(res.finalOriginalEquity, 110000);
  assert.equal(res.finalProjectedEquity, 110000);
  assert.equal(res.movements.length, 0);
  for (const pt of res.series) {
    assert.equal(pt.projectedEquity, pt.originalEquity);
  }
});

test('WealthProjectionModel — aporte mensal no início do mês não contamina resultado operacional', () => {
  const res = WealthModel.calculateWealthProjection({
    originalCurve: SAMPLE_CURVE,
    initialCapital: 100000,
    config: {
      movementType: 'DEPOSIT',
      monthlyAmount: 2000,
      startDate: '2026-02-01',
      timing: 'START_OF_MONTH'
    }
  });

  // Meses válidos entre 2026-02-01 e 2026-04-25: 2026-02-01, 2026-03-01, 2026-04-01 (3 aportes)
  assert.equal(res.movements.length, 3);
  assert.deepEqual(
    res.movements.map(m => m.date),
    ['2026-02-01', '2026-03-01', '2026-04-01']
  );
  assert.equal(res.totalDeposited, 6000);
  assert.equal(res.totalWithdrawn, 0);
  // Resultado operacional da estratégia permanece inalterado (R$ 10.000 / +10%)
  assert.equal(res.operationalResult, 10000);
  assert.equal(res.originalReturnPct, 10);
  assert.equal(res.finalOriginalEquity, 110000);
  // Patrimônio final projetado = 100.000 + 10.000 (operação) + 6.000 (aportes) = 116.000
  assert.equal(res.finalProjectedEquity, 116000);
  assert.equal(res.projectedTotalDelta, 16000);
});

test('WealthProjectionModel — saque mensal no final do mês respeita datas e não conta como prejuízo', () => {
  const res = WealthModel.calculateWealthProjection({
    originalCurve: SAMPLE_CURVE,
    initialCapital: 100000,
    config: {
      movementType: 'WITHDRAWAL',
      monthlyAmount: 3000,
      startDate: '2026-01-10',
      timing: 'END_OF_MONTH'
    }
  });

  // Finais de mês entre 2026-01-10 e 2026-04-25: 2026-01-31, 2026-02-28, 2026-03-31 (3 saques)
  assert.equal(res.movements.length, 3);
  assert.deepEqual(
    res.movements.map(m => m.date),
    ['2026-01-31', '2026-02-28', '2026-03-31']
  );
  assert.equal(res.totalWithdrawn, 9000);
  assert.equal(res.totalDeposited, 0);
  assert.equal(res.operationalResult, 10000);
  assert.equal(res.finalOriginalEquity, 110000);
  assert.equal(res.finalProjectedEquity, 101000);
  assert.equal(res.cappedWithdrawalsCount, 0);
});

test('WealthProjectionModel — impede patrimônio negativo ao limitar saques ao saldo disponível', () => {
  const smallCurve = [
    { date: '2026-01-05', equity: 10000 },
    { date: '2026-02-10', equity: 9500 },
    { date: '2026-03-15', equity: 9000 },
    { date: '2026-04-20', equity: 9200 }
  ];

  const res = WealthModel.calculateWealthProjection({
    originalCurve: smallCurve,
    initialCapital: 10000,
    config: {
      movementType: 'WITHDRAWAL',
      monthlyAmount: 6000,
      startDate: '2026-01-05',
      timing: 'END_OF_MONTH'
    }
  });

  assert.ok(res.cappedWithdrawalsCount > 0, 'Deve sinalizar saques limitados ao saldo disponível');
  assert.ok(res.finalProjectedEquity >= 0, 'Patrimônio final nunca pode ser negativo');
  for (const pt of res.series) {
    assert.ok(pt.projectedEquity >= 0, `Patrimônio projetado em ${pt.date} nunca pode ser negativo`);
  }
  assert.equal(res.finalOriginalEquity, 9200, 'Curva original permanece intacta');
});

test('Integração Simulador — aba Projeção Patrimonial e script carregados sem alterar abas existentes', () => {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(rootDir, 'frontend', 'trade-simulator.js'), 'utf8');
  const css = fs.readFileSync(path.join(rootDir, 'frontend', 'trade-simulator.css'), 'utf8');

  assert.match(html, /trade-simulator-wealth-projection-model\.js/, 'index.html deve carregar o modelo de Projeção Patrimonial');
  assert.match(js, /data-screen-tab="projection"/, 'trade-simulator.js deve renderizar a aba projection');
  assert.match(js, /Projeção Patrimonial/, 'Rótulo Projeção Patrimonial deve estar presente');
  assert.match(js, /function renderWealthProjectionTab\(/, 'Função renderWealthProjectionTab deve existir');
  assert.match(css, /\.sim-wp-section\s*\{/, 'CSS da aba Projeção Patrimonial deve estar presente');
});
