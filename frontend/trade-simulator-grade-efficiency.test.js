const test = require('node:test');
const assert = require('node:assert/strict');
const TradeSimulatorModel = require('./trade-simulator-model');

function createControlledGradeTrades() {
  const trades = [];

  // Grade A: 10 trades, 8 wins (+2R cada), 2 losses (-1R cada)
  // Total R = 8*2 - 2*1 = +14R. R/trade = 14 / 10 = +1.40R/trade.
  for (let i = 1; i <= 10; i++) {
    const isWin = i <= 8;
    const day = (i * 2);
    trades.push({
      id: `sim-A-${i}`,
      symbol: `WEGE${i % 2 === 0 ? '3' : '4'}`,
      grade: 'A',
      rubricScore: 90,
      rsScore: 95,
      marketCycle: 'healthy',
      signalDate: `2026-01-${String(day).padStart(2, '0')}`,
      entryDate: `2026-01-${String(day).padStart(2, '0')}`,
      exitDate: `2026-01-${String(day + 1).padStart(2, '0')}`,
      durationDays: 1,
      entryPrice: 50.00,
      stopLoss: 48.00, // distance = 2.00
      status: isWin ? 'CLOSED_GAIN' : 'CLOSED_LOSS',
      resultR: isWin ? 2.0 : -1.0,
      shares: 100,
      netResultR: isWin ? 2.0 : -1.0
    });
  }

  // Grade B: 30 trades, 15 wins (+2R cada), 15 losses (-1R cada)
  // Total R = 15*2 - 15*1 = +15R. R/trade = 15 / 30 = +0.50R/trade.
  for (let i = 1; i <= 30; i++) {
    const isWin = i <= 15;
    trades.push({
      id: `sim-B-${i}`,
      symbol: `PETR${i % 2 === 0 ? '4' : '3'}`,
      grade: 'B',
      rubricScore: 78,
      rsScore: 88,
      marketCycle: 'healthy',
      signalDate: `2026-02-${String((i % 27) + 1).padStart(2, '0')}`,
      entryDate: `2026-02-${String((i % 27) + 1).padStart(2, '0')}`,
      exitDate: `2026-02-${String((i % 27) + 2).padStart(2, '0')}`,
      durationDays: 1,
      entryPrice: 40.00,
      stopLoss: 38.50, // distance = 1.50
      status: isWin ? 'CLOSED_GAIN' : 'CLOSED_LOSS',
      resultR: isWin ? 2.0 : -1.0,
      shares: 100,
      netResultR: isWin ? 2.0 : -1.0
    });
  }

  // Grade C: 20 trades, 8 wins (+2R cada), 12 losses (-1R cada)
  // Total R = 8*2 - 12*1 = +4R. R/trade = 4 / 20 = +0.20R/trade.
  for (let i = 1; i <= 20; i++) {
    const isWin = i <= 8;
    trades.push({
      id: `sim-C-${i}`,
      symbol: `ITUB${i % 2 === 0 ? '4' : '3'}`,
      grade: 'C',
      rubricScore: 62,
      rsScore: 82,
      marketCycle: 'healthy',
      signalDate: `2026-03-${String((i % 27) + 1).padStart(2, '0')}`,
      entryDate: `2026-03-${String((i % 27) + 1).padStart(2, '0')}`,
      exitDate: `2026-03-${String((i % 27) + 2).padStart(2, '0')}`,
      durationDays: 1,
      entryPrice: 30.00,
      stopLoss: 29.00, // distance = 1.00
      status: isWin ? 'CLOSED_GAIN' : 'CLOSED_LOSS',
      resultR: isWin ? 2.0 : -1.0,
      shares: 100,
      netResultR: isWin ? 2.0 : -1.0
    });
  }

  return trades;
}

test('Etapa 1 — Eficiência por Grade: calcula R/trade e separa maior eficiência de maior contribuição acumulada', () => {
  const trades = createControlledGradeTrades();
  const report = TradeSimulatorModel.runRubricPortfolioSimulation(trades, {
    officialMode: true,
    rubricMode: true,
    initialCapital: 500000,
    minTradesForEfficiency: 5
  });

  const gb = report.qualityAndSizing.gradeBreakdown;
  assert.ok(gb.A && gb.B && gb.C, 'Deve conter grades A, B e C');

  // Validação matemática de R/trade
  assert.equal(gb.A.count, 10);
  assert.ok(gb.A.rPerTrade > 1.0, `Grade A deve ter R/trade alto (+${gb.A.rPerTrade}R)`);
  assert.equal(gb.B.count, 30);
  assert.ok(gb.B.rPerTrade > 0.4 && gb.B.rPerTrade < 0.6, `Grade B deve ter R/trade moderado (+${gb.B.rPerTrade}R)`);
  assert.equal(gb.C.count, 20);
  assert.ok(gb.C.rPerTrade < gb.B.rPerTrade, `Grade C deve ter R/trade menor que B (+${gb.C.rPerTrade}R)`);

  // Ranking de eficiência
  assert.equal(gb.A.efficiencyRank, 1, 'Grade A deve ser 1º em eficiência');
  assert.equal(gb.B.efficiencyRank, 2, 'Grade B deve ser 2º em eficiência');
  assert.equal(gb.C.efficiencyRank, 3, 'Grade C deve ser 3º em eficiência');

  // Destaque de Maior Eficiência vs Maior Contribuição Acumulada
  assert.equal(report.topEfficiencyGrade, 'A', 'Grade de maior eficiência deve ser A');
  assert.ok(report.topPositiveGrade, 'Grade de maior contribuição acumulada deve existir');

  // Métricas complementares por Grade
  assert.ok(gb.A.winRate >= 75.0, 'Win Rate de A deve refletir 8 vitórias em 10 trades');
  assert.ok(gb.A.profitFactor > 2.0, 'Profit Factor de A deve ser robusto');
  assert.ok(gb.A.payoff > 0, 'Payoff médio deve ser calculado');
  assert.ok(Number.isFinite(gb.A.stdDevR), 'Desvio padrão de R deve ser numérico finito');
  assert.ok(gb.B.ci95Low !== null && gb.B.ci95High !== null, 'Intervalo de confiança 95% deve ser calculado');
});

test('Etapa 2 — Simulação de Alocação de Risco: compara Cenário A uniforme vs Cenário B diferenciado por Grade', () => {
  const trades = createControlledGradeTrades();
  const simResult = TradeSimulatorModel.simulateDynamicRiskAllocation(trades, {
    initialCapital: 500000,
    scenarioRiskA: { A: 0.40, B: 0.20, C: 0.10 },
    scenarioRiskB: { A: 1.00, B: 0.50, C: 0.25 },
    minTradesForEfficiency: 5
  });

  assert.ok(simResult.scenarioA, 'Cenário A deve existir');
  assert.ok(simResult.scenarioB, 'Cenário B deve existir');
  assert.ok(simResult.deltas, 'Deltas comparativos devem existir');

  // Cenário B com risco calibrado em operações de alto edge deve produzir maior patrimônio final
  assert.ok(
    simResult.scenarioB.finalEquity >= simResult.scenarioA.finalEquity,
    'Cenário com maior risco em setups eficientes deve potencializar patrimônio'
  );

  // Governança e segurança
  assert.ok(simResult.governanceNotes && simResult.governanceNotes.length > 0, 'Deve conter notas de governança');
  assert.match(simResult.governanceNotes[0], /hipotéticos/i);
});

test('Etapa 2 — Recálculo Dinâmico: recalcular com diferentes orçamentos de risco altera os cenários e deltas', () => {
  const trades = createControlledGradeTrades();
  const baseResult = TradeSimulatorModel.simulateDynamicRiskAllocation(trades, {
    initialCapital: 500000,
    scenarioRiskA: { A: 0.40, B: 0.20, C: 0.10 },
    scenarioRiskB: { A: 1.00, B: 0.50, C: 0.25 },
    minTradesForEfficiency: 5
  });

  const customResult = TradeSimulatorModel.simulateDynamicRiskAllocation(trades, {
    initialCapital: 500000,
    scenarioRiskA: { A: 0.40, B: 0.20, C: 0.10 },
    scenarioRiskB: { A: 2.00, B: 1.00, C: 0.50 },
    minTradesForEfficiency: 5
  });

  assert.ok(customResult.scenarioB.finalEquity > baseResult.scenarioB.finalEquity, 'Aumento de risco no Cenário B deve refletir no patrimônio final');
  assert.notEqual(customResult.deltas.deltaFinalEquity, baseResult.deltas.deltaFinalEquity, 'Delta de patrimônio deve ser recalculado');
  assert.ok(customResult.scenarioB.maxPortfolioHeatPct > 0, 'Heat do portfólio deve ser computado no recálculo');
});

