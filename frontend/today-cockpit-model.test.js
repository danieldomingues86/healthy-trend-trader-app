const test = require('node:test');
const assert = require('node:assert/strict');
const {
  marketDataState,
  buildNextAction,
  summarizeScans,
  buildHeaderContext,
  buildKpiSeries,
  normalizeChecklistProgress
} = require('./today-cockpit-model');

test('classifica dados recentes da BRAPI como live e cache antigo como real', () => {
  const now = Date.parse('2026-09-08T15:00:00.000Z');
  assert.equal(marketDataState({ source: 'brapi', updatedAt: '2026-09-08T14:30:00.000Z', now }).kind, 'live');
  assert.equal(marketDataState({ source: 'brapi', updatedAt: '2026-09-08T12:00:00.000Z', now }).kind, 'cached');
});

test('nunca apresenta demonstração ou ausência como live', () => {
  assert.equal(marketDataState({ source: 'demo-seed', updatedAt: new Date().toISOString() }).kind, 'demo');
  assert.equal(marketDataState({}).kind, 'unavailable');
});

test('prioriza risco e posição aberta antes de novas oportunidades', () => {
  assert.equal(buildNextAction({ heat: 3, heatLimit: 3, healthyMarket: true, opportunityCount: 8 }).kind, 'risk');
  assert.equal(buildNextAction({ heat: 1, heatLimit: 3, positions: [{ id: '1', asset: 'WEGE3', mode: 'real', riskPct: .4 }], healthyMarket: true, opportunityCount: 8 }).kind, 'position');
});

test('conta ativos únicos encontrados pelos scans disponíveis', () => {
  const summary = summarizeScans({ cards: [
    { available: true, results: [{ symbol: 'WEGE3' }, { symbol: 'PETR4' }] },
    { available: true, results: [{ symbol: 'WEGE3' }] },
    { available: false, results: [] }
  ] });
  assert.deepEqual(summary, { available: 2, unavailable: 1, matches: 2 });
});

test('gera contexto dinâmico do cabeçalho com estado real do mercado e posições', () => {
  const openEmpty = buildHeaderContext({ marketOpen: true, openPositionsCount: 0 });
  assert.match(openEmpty.marketLine, /em andamento/i);
  assert.match(openEmpty.exposureLine, /Sem exposição/i);

  const closedOne = buildHeaderContext({ marketOpen: false, openPositionsCount: 1 });
  assert.match(closedOne.marketLine, /encerrado/i);
  assert.match(closedOne.exposureLine, /1 posição/i);

  const closedMany = buildHeaderContext({ marketOpen: false, openPositionsCount: 3 });
  assert.match(closedMany.exposureLine, /3 posições/i);
});

test('constrói séries reais de KPIs sem dados fictícios', () => {
  const empty = buildKpiSeries([], 100000, 100000);
  assert.equal(empty.equityCurve.length, 0);
  assert.equal(empty.monthlyTrades.length, 0);
  assert.equal(empty.cumulativeR.length, 0);
  assert.equal(empty.bestTrade, null);

  const trades = [
    { ticker: 'PETR4', company: 'Petrobras', entry_date: '2026-10-01', exit_date: '2026-10-10', pnl: 1500, risk_amount: 1000 },
    { ticker: 'VALE3', company: 'Vale', entry_date: '2026-10-15', exit_date: '2026-10-20', pnl: -500, risk_amount: 1000 },
    { ticker: 'WEGE3', company: 'WEG', entry_date: '2026-11-02', exit_date: '2026-11-12', pnl: 3000, risk_amount: 1000 }
  ];
  const series = buildKpiSeries(trades, 100000, 104000);
  assert.equal(series.closedCount, 3);
  assert.equal(series.equityCurve.length, 4);
  assert.equal(series.equityCurve[3].value, 104000);
  assert.equal(series.monthlyTrades.length, 2);
  assert.equal(series.monthlyTrades[0].count, 2);
  assert.equal(series.monthlyTrades[0].wins, 1);
  assert.equal(series.monthlyTrades[0].losses, 1);
  assert.equal(series.monthlyTrades[1].count, 1);
  assert.equal(series.cumulativeR[2].cumR, 4);
  assert.equal(series.bestTrade.ticker, 'WEGE3');
  assert.equal(series.bestTrade.r, 3);
  assert.equal(series.bestTrade.days, 10);
});

test('normaliza progresso do Daily Checklist corretamente', () => {
  assert.deepEqual(normalizeChecklistProgress([]), { total: 0, done: 0, pct: 0 });
  assert.deepEqual(
    normalizeChecklistProgress([{ completed: true }, { completed: true }, { completed: false }, { completed: false }]),
    { total: 4, done: 2, pct: 50 }
  );
});
