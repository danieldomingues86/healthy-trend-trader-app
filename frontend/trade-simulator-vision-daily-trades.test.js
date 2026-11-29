const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const TradeSimulatorModel = require('./trade-simulator-model.js');
const LiquidityGateModel = require('./liquidity-gate-model.js');

test('Visão do Ativo — 1. Ativo com >= 15 negócios/dia é APROVADO (verde)', () => {
  const sim = { symbol: 'WEGE3', signalDate: '2026-09-01' };
  const dt = TradeSimulatorModel.resolveDailyTradesForVision(sim, 'WEGE3', '2026-09-01');

  assert.equal(dt.isEligible, true, 'Deveria ser elegível');
  assert.equal(dt.status, 'good', 'Status deve ser good (verde)');
  assert.ok(dt.averageDailyTrades >= 15, 'Média deve ser >= 15');
  assert.ok(dt.text.startsWith('Aprovado'), 'Texto deve começar com Aprovado');
  assert.equal(dt.minDailyTrades, 15, 'Mínimo permitido deve ser 15');
});

test('Visão do Ativo — 2. Ativo com < 15 negócios/dia é BLOQUEADO (vermelho)', () => {
  const sim = { symbol: 'BGAR39', signalDate: '2026-09-01' };
  const dt = TradeSimulatorModel.resolveDailyTradesForVision(sim, 'BGAR39', '2026-09-01');

  assert.equal(dt.isEligible, false, 'Não deve ser elegível');
  assert.equal(dt.status, 'bad', 'Status deve ser bad (vermelho)');
  assert.ok(dt.averageDailyTrades < 15, 'Média deve ser < 15');
  assert.ok(dt.text.startsWith('Bloqueado'), 'Texto deve começar com Bloqueado');
  assert.equal(dt.minDailyTrades, 15, 'Mínimo permitido deve ser 15');
});

test('Visão do Ativo — 3. Teste de fronteira: exatamente 15 negócios/dia é Aprovado, 14 é Bloqueado', () => {
  const candles15 = [];
  for (let i = 1; i <= 21; i++) {
    const d = i < 10 ? '0' + i : '' + i;
    candles15.push({ time: `2026-08-${d}`, trades: 15 });
  }
  const res15 = TradeSimulatorModel.resolveDailyTradesForVision({ candles: candles15 }, 'TEST3', '2026-08-21');
  assert.equal(res15.isEligible, true);
  assert.equal(res15.status, 'good');
  assert.equal(res15.averageDailyTrades, 15);
  assert.equal(res15.text, 'Aprovado (15 neg/dia)');

  const candles14 = [];
  for (let i = 1; i <= 21; i++) {
    const d = i < 10 ? '0' + i : '' + i;
    candles14.push({ time: `2026-08-${d}`, trades: 14 });
  }
  const res14 = TradeSimulatorModel.resolveDailyTradesForVision({ candles: candles14 }, 'TEST3', '2026-08-21');
  assert.equal(res14.isEligible, false);
  assert.equal(res14.status, 'bad');
  assert.equal(res14.averageDailyTrades, 14);
  assert.equal(res14.text, 'Bloqueado (14 neg/dia)');
});

test('Visão do Ativo — 4. Integridade causal (Zero Look-Ahead): calcula exclusivamente com candles até T0', () => {
  const candles = [];
  // 21 pregões até T0 (01/09/2026) com 50 negócios/dia
  for (let i = 1; i <= 21; i++) {
    const d = i < 10 ? '0' + i : '' + i;
    candles.push({ time: `2026-08-${d}`, trades: 50 });
  }
  // Pregões futuros após T0 com colapso de liquidez (1 negócio/dia)
  for (let i = 2; i <= 10; i++) {
    const d = i < 10 ? '0' + i : '' + i;
    candles.push({ time: `2026-09-${d}`, trades: 1 });
  }

  const sim = { symbol: 'TEST3', signalDate: '2026-08-21', candles };
  const res = TradeSimulatorModel.resolveDailyTradesForVision(sim, 'TEST3', '2026-08-21');

  // Não pode considerar os candles de setembro!
  assert.equal(res.averageDailyTrades, 50, 'Deve usar exclusivamente os 21 pregões causais até a data do sinal');
  assert.equal(res.isEligible, true);
  assert.equal(res.status, 'good');
});

test('Visão do Ativo — 5. Ativo com < 15 negócios/dia rebaixa para Grade D na Visão do Ativo', () => {
  const candlesIlliquid = [];
  for (let i = 1; i <= 21; i++) {
    const d = i < 10 ? '0' + i : '' + i;
    candlesIlliquid.push({ time: `2026-08-${d}`, trades: 5 });
  }

  const sim = {
    symbol: 'ILLIQ3',
    signalDate: '2026-08-21',
    grade: 'A',
    candles: candlesIlliquid
  };

  const vision = TradeSimulatorModel.getTradeVisionAtivo(sim);
  assert.equal(vision.grade, 'D', 'Operação não deve ser plenamente aprovada, caindo para Grade D');
  assert.equal(vision.gradeBoxClass, 'grade-d');
  assert.equal(vision.dailyTrades.isEligible, false);
  assert.equal(vision.dailyTrades.status, 'bad');
});

test('Visão do Ativo — 6. Auditoria integral rejeita operação com < 15 negócios/dia', () => {
  const candlesIlliquid = [];
  for (let i = 1; i <= 25; i++) {
    const d = i < 10 ? '0' + i : '' + i;
    candlesIlliquid.push({
      time: `2026-08-${d}`,
      open: 10,
      high: 11,
      low: 9.5,
      close: 10.5,
      volume: 100000,
      trades: 6
    });
  }

  const sim = {
    id: 'test-audit-dt',
    symbol: 'LOWTRD3',
    signalDate: '2026-08-21',
    entryDate: '2026-08-22',
    entryPrice: 10.6,
    stopLoss: 9.4,
    status: 'CLOSED_GAIN',
    exitDate: '2026-08-25',
    exitPrice: 11.8,
    resultR: 1.0,
    candles: candlesIlliquid
  };

  const audit = TradeSimulatorModel.performIntegralTradeAudit(sim, { history: candlesIlliquid });
  const dtError = audit.errors.find(e => e.code === 'INSUFFICIENT_DAILY_TRADES');
  assert.ok(dtError, 'Auditoria deve registrar erro INSUFFICIENT_DAILY_TRADES');
  assert.equal(audit.isValid, false, 'Trade com menos de 15 neg/dia não é válido');
});

test('Visão do Ativo — 7. Snapshot modal verifica DAILY_TRADES e gera check com ok/fail', () => {
  const candlesPass = [];
  for (let i = 1; i <= 25; i++) {
    const d = i < 10 ? '0' + i : '' + i;
    candlesPass.push({
      time: `2026-08-${d}`,
      open: 10,
      high: 11,
      low: 9.5,
      close: 10.5,
      volume: 100000,
      trades: 1200
    });
  }

  const simPass = {
    id: 'test-snap-pass',
    symbol: 'PETR4',
    signalDate: '2026-08-21',
    entryDate: '2026-08-22',
    entryPrice: 10.6,
    stopLoss: 9.4,
    status: 'CLOSED_GAIN',
    exitDate: '2026-08-25',
    exitPrice: 11.8,
    resultR: 1.0
  };

  const snapPass = TradeSimulatorModel.buildSimulationSnapshot(simPass, candlesPass);
  assert.ok(snapPass.available, 'Snapshot deve estar disponível');
  const checkPass = snapPass.verification.checks.find(c => c.id === 'DAILY_TRADES');
  assert.ok(checkPass, 'Check DAILY_TRADES deve existir');
  assert.equal(checkPass.level, 'ok', 'Check deve ser ok');

  const candlesFail = [];
  for (let i = 1; i <= 25; i++) {
    const d = i < 10 ? '0' + i : '' + i;
    candlesFail.push({
      time: `2026-08-${d}`,
      open: 10,
      high: 11,
      low: 9.5,
      close: 10.5,
      volume: 100000,
      trades: 7
    });
  }

  const simFail = {
    id: 'test-snap-fail',
    symbol: 'BGAR39',
    signalDate: '2026-08-21',
    entryDate: '2026-08-22',
    entryPrice: 10.6,
    stopLoss: 9.4,
    status: 'CLOSED_GAIN',
    exitDate: '2026-08-25',
    exitPrice: 11.8,
    resultR: 1.0
  };

  const snapFail = TradeSimulatorModel.buildSimulationSnapshot(simFail, candlesFail);
  assert.ok(snapFail.available, 'Snapshot deve estar disponível');
  const checkFail = snapFail.verification.checks.find(c => c.id === 'DAILY_TRADES');
  assert.ok(checkFail, 'Check DAILY_TRADES deve existir');
  assert.equal(checkFail.level, 'fail', 'Check deve ser fail');
});

test('Visão do Ativo — 8. Apresentação visual: Negócios por dia posicionado imediatamente abaixo de Liquidez', () => {
  const simContent = fs.readFileSync(path.join(__dirname, 'trade-simulator.js'), 'utf8');

  // Verifica que a linha de "Negócios por dia" está posicionada imediatamente abaixo de Liquidez no HTML
  const liqIdx = simContent.indexOf('Liquidez');
  const dailyTradesIdx = simContent.indexOf('Negócios por dia');

  assert.ok(liqIdx > 0, 'Liquidez deve existir no arquivo');
  assert.ok(dailyTradesIdx > 0, 'Negócios por dia deve existir no arquivo');
  assert.ok(dailyTradesIdx > liqIdx, 'Negócios por dia deve vir depois de Liquidez');

  // Verifica o trecho exato de markup
  assert.ok(simContent.includes('${SNAPSHOT_ICONS.dailyTrades}</span> Negócios por dia'), 'Ícone e label devem estar presentes');
  assert.ok(simContent.includes('vision-status ${dtStatus}'), 'Classe de status dinâmica deve estar presente');
});
