const test = require('node:test');
const assert = require('node:assert/strict');
const TradeSimulatorModel = require('./trade-simulator-model.js');

test('Trade Simulator — Classificação automática do índice de mercado por tipo de ativo', () => {
  assert.equal(typeof TradeSimulatorModel.classifySimulatorAsset, 'function');

  // Ações B3 -> IBOV
  const petr4 = TradeSimulatorModel.classifySimulatorAsset('PETR4');
  assert.equal(petr4.benchmark, 'IBOV');
  assert.equal(petr4.assetClassShortLabel, 'Ações B3');

  const vale3 = TradeSimulatorModel.classifySimulatorAsset('VALE3');
  assert.equal(vale3.benchmark, 'IBOV');

  // FIIs (final 11 com prefixo de 4 letras ou metadata FII) -> IFIX
  const hglg11 = TradeSimulatorModel.classifySimulatorAsset('HGLG11');
  assert.equal(hglg11.benchmark, 'IFIX');
  assert.equal(hglg11.assetClassShortLabel, 'FIIs');

  const knri11 = TradeSimulatorModel.classifySimulatorAsset('KNRI11', { sector: 'Fundos Imobiliários' });
  assert.equal(knri11.benchmark, 'IFIX');

  // BDRs (finais 31, 32, 33, 34, 35, 39) -> BDRX
  const aapl34 = TradeSimulatorModel.classifySimulatorAsset('AAPL34');
  assert.equal(aapl34.benchmark, 'BDRX');
  assert.equal(aapl34.assetClassShortLabel, 'BDRs');

  const msft34 = TradeSimulatorModel.classifySimulatorAsset('MSFT34');
  assert.equal(msft34.benchmark, 'BDRX');

  // US Stocks / International -> QQQ
  const aapl = TradeSimulatorModel.classifySimulatorAsset('AAPL');
  assert.equal(aapl.benchmark, 'QQQ');
});

test('Trade Simulator — buildBenchmarkIndexSnapshot trata ausência de histórico com status explícito', () => {
  const sim = { symbol: 'PETR4', signalDate: '2026-03-20' };
  const resEmpty = TradeSimulatorModel.buildBenchmarkIndexSnapshot(sim, []);
  assert.equal(resEmpty.available, false);
  assert.equal(resEmpty.reason, 'NO_INDEX_HISTORY');
  assert.match(resEmpty.message, /indisponível para o índice IBOV/i);
});

test('Trade Simulator — buildBenchmarkIndexSnapshot alinha candles 1:1 e calcula Força Relativa (Alpha positivo)', () => {
  const sim = {
    symbol: 'PETR4',
    signalDate: '2026-03-20',
    entryDate: '2026-03-23',
    exitDate: '2026-04-10',
    entryPrice: 38.5,
    executedEntryPrice: 38.5,
    stopLoss: 36.2,
    exitPrice: 42.1,
    status: 'CLOSED_GAIN'
  };

  // Histórico de 60 dias do índice com leve alta
  const rawIndex = [];
  for (let i = 1; i <= 60; i++) {
    const d = new Date(2026, 1, i).toISOString().slice(0, 10);
    rawIndex.push({
      time: d,
      close: 125000 + i * 50 // Sobe de 125.050 a 128.000 (~ +2.3%)
    });
  }

  // Recorte de candles do ativo (30 dias)
  const assetCandles = rawIndex.slice(15, 45).map(c => ({
    time: c.time,
    open: 37,
    high: 43,
    low: 36,
    close: 40
  }));

  const snap = TradeSimulatorModel.buildBenchmarkIndexSnapshot(sim, rawIndex, {
    benchmarkSymbol: 'IBOV',
    assetCandles
  });

  assert.equal(snap.available, true);
  assert.equal(snap.benchmarkSymbol, 'IBOV');
  assert.equal(snap.candles.length, assetCandles.length, 'Candles do índice devem estar perfeitamente alinhados aos do ativo');
  assert.equal(snap.candles[0].time, assetCandles[0].time);
  assert.equal(snap.candles[snap.candles.length - 1].time, assetCandles[assetCandles.length - 1].time);

  // Asset subiu de 38.5 a 42.1 (+9.35%)
  // Índice subiu ~2%
  // Alpha positivo -> Força Relativa
  assert.equal(snap.relativeBadgeClass, 'pos');
  assert.match(snap.relativeLabel, /Força Relativa/i);
  assert.match(snap.relativeLabel, /IBOV/);
});

test('Trade Simulator — buildBenchmarkIndexSnapshot detecta Fraqueza Relativa (Alpha negativo)', () => {
  const sim = {
    symbol: 'PETR4',
    signalDate: '2026-03-20',
    entryDate: '2026-03-23',
    exitDate: '2026-04-10',
    entryPrice: 38.5,
    executedEntryPrice: 38.5,
    stopLoss: 36.2,
    exitPrice: 35.8,
    status: 'CLOSED_LOSS'
  };

  const rawIndex = [];
  for (let i = 1; i <= 60; i++) {
    const d = new Date(2026, 1, i).toISOString().slice(0, 10);
    rawIndex.push({
      time: d,
      close: 120000 + i * 300 // Mercado forte em alta (+15%)
    });
  }

  const assetCandles = rawIndex.slice(15, 45).map(c => ({ time: c.time, close: 36 }));

  const snap = TradeSimulatorModel.buildBenchmarkIndexSnapshot(sim, rawIndex, {
    benchmarkSymbol: 'IBOV',
    assetCandles
  });

  assert.equal(snap.available, true);
  assert.equal(snap.relativeBadgeClass, 'neg');
  assert.match(snap.relativeLabel, /Fraqueza Relativa/i);
});

test('Trade Simulator — buildBenchmarkIndexSnapshot detecta desempenho Em Linha com o Mercado', () => {
  const sim = {
    symbol: 'PETR4',
    signalDate: '2026-03-20',
    entryDate: '2026-03-23',
    exitDate: '2026-04-10',
    entryPrice: 100.0,
    executedEntryPrice: 100.0,
    exitPrice: 102.0, // +2.0%
    status: 'CLOSED_GAIN'
  };

  const rawIndex = [];
  for (let i = 1; i <= 60; i++) {
    const d = new Date(2026, 1, i).toISOString().slice(0, 10);
    rawIndex.push({
      time: d,
      close: 100000 * (1 + (i * 0.001)) // Índice sobe similarmente
    });
  }

  // Janela onde o índice varia quase idêntico
  const assetCandles = rawIndex.slice(10, 30);
  const snap = TradeSimulatorModel.buildBenchmarkIndexSnapshot(sim, rawIndex, {
    benchmarkSymbol: 'IBOV',
    assetCandles
  });

  assert.equal(snap.available, true);
  assert.ok(snap.relativeBadgeClass === 'neutral' || Math.abs(snap.alphaPp) <= 2);
});
