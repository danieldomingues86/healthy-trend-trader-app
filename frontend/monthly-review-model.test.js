const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const M = require('./monthly-review-model.js');

function makeTrade({
  id = 't1',
  ticker = 'WEGE3',
  status = 'closed',
  direction = 'long',
  entry = 50,
  stop = 48,
  qty = 100,
  closePrice = 54,
  peeloffs = [],
  openedAt = '2026-08-05T14:00:00-03:00',
  closedAt = '2026-08-15T16:00:00-03:00',
  grade = 'A',
  setup = 'INSIDE_BAR',
  strategyType = 'CENARIO_02_ROMPIMENTO_EXPANSAO'
} = {}) {
  const peelQty = peeloffs.reduce((sum, p) => sum + p.qty, 0);
  const closeQty = Math.max(0, qty - peelQty);
  const events = [
    { type: 'entry', at: openedAt, price: entry, stop, qty },
    ...peeloffs.map((p, i) => ({ type: 'peeloff', at: p.at || openedAt, price: p.price, qty: p.qty, note: `Parcial ${i + 1}` })),
    ...(status === 'closed' && closedAt !== null
      ? [{ type: 'close', at: closedAt, price: closePrice, qty: closeQty }]
      : [])
  ];
  return {
    id,
    ticker,
    status,
    direction,
    entry_price: entry,
    execution_price: entry,
    stop_price: stop,
    executed_quantity: qty,
    executed_at: openedAt,
    closed_at: status === 'closed' ? closedAt : null,
    rubric_grade: grade,
    setup,
    setup_trigger: setup,
    strategy_type: strategyType,
    events
  };
}

function makeJournal({
  id = 'day-2026-08-15',
  date = '2026-08-15',
  title = '',
  executionScore = null,
  planRespected = null,
  tradeIds = [],
  session = '',
  states = [],
  impact = null,
  emotionalNote = '',
  lesson = ''
} = {}) {
  return {
    id,
    date,
    title,
    technical: { executionScore, planRespected, tradeIds, session },
    emotional: { states, impact, note: emotionalNote },
    shared: { lesson }
  };
}

// ============================================================================
// 18.1 — INTEGRIDADE FINANCEIRA
// ============================================================================
test('18.1 Integridade financeira: positivo, negativo, zero, parcial (peeloff) e short preservam fórmula exata', () => {
  const winLong = makeTrade({ id: 't1', entry: 50, closePrice: 55, qty: 100 }); // +500
  const lossLong = makeTrade({ id: 't2', entry: 50, closePrice: 47, qty: 100 }); // -300
  const zeroLong = makeTrade({ id: 't3', entry: 50, closePrice: 50, qty: 100 }); // 0
  const partialLong = makeTrade({
    id: 't4',
    entry: 20,
    qty: 200,
    peeloffs: [{ price: 24, qty: 100 }], // +400
    closePrice: 22 // +200 -> total +600
  });
  const winShort = makeTrade({ id: 't5', direction: 'short', entry: 40, closePrice: 36, qty: 50 }); // +200

  assert.equal(M.calculateTradeResult(winLong), 500);
  assert.equal(M.calculateTradeResult(lossLong), -300);
  assert.equal(M.calculateTradeResult(zeroLong), 0);
  assert.equal(M.calculateTradeResult(partialLong), 600);
  assert.equal(M.calculateTradeResult(winShort), 200);

  const summary = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 10, 12),
    trades: [winLong, lossLong, zeroLong, partialLong, winShort],
    now: new Date(2026, 7, 25, 12)
  });

  assert.equal(summary.financial.tradeCount, 5);
  assert.equal(summary.financial.totalRealized, 1000);
  assert.equal(summary.financial.tone, 'positive');
});

test('18.1 Integridade financeira: virada de mês usa exclusivamente data de encerramento e ignora posições abertas', () => {
  const closedPrevMonth = makeTrade({
    id: 'prev',
    openedAt: '2026-07-10T10:00:00-03:00',
    closedAt: '2026-07-31T17:55:00-03:00',
    entry: 10,
    closePrice: 12,
    qty: 100
  });
  const openedPrevClosedAug = makeTrade({
    id: 'cross',
    openedAt: '2026-07-20T10:00:00-03:00',
    closedAt: '2026-08-01T10:05:00-03:00',
    entry: 10,
    closePrice: 15,
    qty: 100
  });
  const closedNextMonth = makeTrade({
    id: 'next',
    openedAt: '2026-08-25T10:00:00-03:00',
    closedAt: '2026-09-01T09:05:00-03:00',
    entry: 10,
    closePrice: 20,
    qty: 100
  });
  const openTrade = makeTrade({
    id: 'open1',
    status: 'open',
    openedAt: '2026-08-10T10:00:00-03:00',
    closedAt: null
  });
  const closedWithoutCloseDate = makeTrade({
    id: 'nodate',
    status: 'closed',
    openedAt: '2026-08-10T10:00:00-03:00',
    closedAt: null
  });

  const aug = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 15, 12),
    trades: [closedPrevMonth, openedPrevClosedAug, closedNextMonth, openTrade, closedWithoutCloseDate],
    now: new Date(2026, 8, 5, 12)
  });

  assert.equal(aug.financial.tradeCount, 1);
  assert.equal(aug.trades[0].id, 'cross');
  assert.equal(aug.financial.totalRealized, 500);
  // Comparação válida com mês anterior (Julho teve 1 trade encerrado de +200 -> delta +300)
  assert.equal(aug.comparison.hasValidComparison, true);
  assert.equal(aug.comparison.previousRealized, 200);
  assert.equal(aug.comparison.delta, 300);
});

test('18.1 Integridade financeira: operações com data/hora de encerramento idênticas têm ordenação determinística', () => {
  const sameClose = '2026-08-18T16:30:00-03:00';
  const tB = makeTrade({ id: 'b', ticker: 'VALE3', openedAt: '2026-08-10T10:00:00-03:00', closedAt: sameClose });
  const tA = makeTrade({ id: 'a', ticker: 'ITUB4', openedAt: '2026-08-10T10:00:00-03:00', closedAt: sameClose });
  const tEarlierOpen = makeTrade({ id: 'c', ticker: 'WEGE3', openedAt: '2026-08-02T10:00:00-03:00', closedAt: sameClose });

  const s1 = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [tB, tA, tEarlierOpen],
    now: new Date(2026, 7, 25, 12)
  });
  const s2 = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [tEarlierOpen, tA, tB],
    now: new Date(2026, 7, 25, 12)
  });

  assert.deepEqual(s1.trades.map(t => t.id), ['c', 'a', 'b']);
  assert.deepEqual(s2.trades.map(t => t.id), ['c', 'a', 'b']);
});

// ============================================================================
// 18.2 — TAXA DE ACERTO E BAIXA AMOSTRAGEM
// ============================================================================
test('18.2 Taxa de acerto: todas vencedoras, todas perdedoras, mistas, resultado zero e ausência de operações', () => {
  const empty = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [],
    now: new Date(2026, 7, 20, 12)
  });
  assert.equal(empty.financial.winRate, null);
  assert.equal(empty.financial.totalRealized, 0);
  assert.equal(empty.financial.tone, 'neutral');
  assert.equal(empty.sample.status, 'empty');
  assert.equal(empty.interpretation.state, 'empty');

  const singleLoss = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [makeTrade({ id: 'l1', entry: 50, closePrice: 48, qty: 100 })],
    now: new Date(2026, 7, 20, 12)
  });
  assert.equal(singleLoss.financial.winRate, 0);
  assert.equal(singleLoss.financial.losses, 1);
  assert.equal(singleLoss.sample.status, 'limited');
  assert.equal(singleLoss.interpretation.state, 'limited');

  const allWins = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [
      makeTrade({ id: 'w1', entry: 50, closePrice: 53, qty: 100 }),
      makeTrade({ id: 'w2', entry: 30, closePrice: 32, qty: 100 })
    ],
    now: new Date(2026, 7, 20, 12)
  });
  assert.equal(allWins.financial.winRate, 100);
  assert.equal(allWins.financial.wins, 2);
  assert.equal(allWins.financial.losses, 0);

  // Operação com resultado zero não conta como ganho (preserva regra original) nem como perda
  const withZero = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [
      makeTrade({ id: 'w1', entry: 50, closePrice: 55, qty: 100 }),
      makeTrade({ id: 'z1', entry: 50, closePrice: 50, qty: 100 }),
      makeTrade({ id: 'l1', entry: 50, closePrice: 45, qty: 100 }),
      makeTrade({ id: 'w2', entry: 50, closePrice: 52, qty: 100 })
    ],
    now: new Date(2026, 7, 20, 12)
  });
  assert.equal(withZero.financial.wins, 2);
  assert.equal(withZero.financial.losses, 1);
  assert.equal(withZero.financial.breakevens, 1);
  assert.equal(withZero.financial.winRate, 50); // 2 / 4 * 100
});

// ============================================================================
// 18.3 — RARE TRADES
// ============================================================================
test('18.3 Rare Trades: separa elegíveis de não elegíveis e preserva classificação A', () => {
  const trades = [
    makeTrade({ id: 'a1', grade: 'A' }),
    makeTrade({ id: 'b1', grade: 'B' }),
    makeTrade({ id: 'c1', grade: 'C' }),
    makeTrade({ id: 'd1', grade: 'D' }),
    makeTrade({ id: 'u1', grade: null }),
    makeTrade({ id: 'u2', grade: '' })
  ];
  const summary = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades,
    now: new Date(2026, 7, 20, 12)
  });
  assert.equal(summary.rareTrades.hasEligibleSample, true);
  assert.equal(summary.rareTrades.count, 1);
  assert.equal(summary.rareTrades.eligibleCount, 4);
  assert.equal(summary.rareTrades.totalTrades, 6);
  assert.equal(summary.rareTrades.percentage, 25);

  const noEligible = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [makeTrade({ id: 'u1', grade: null })],
    now: new Date(2026, 7, 20, 12)
  });
  assert.equal(noEligible.rareTrades.hasEligibleSample, false);
  assert.equal(noEligible.rareTrades.eligibleCount, 0);
  assert.equal(noEligible.rareTrades.percentage, null);
});

// ============================================================================
// 18.4 — EVOLUÇÃO FINANCEIRA ACUMULADA
// ============================================================================
test('18.4 Evolução financeira: ordem cronológica, alternância ganhos/perdas e igualdade com KPI final', () => {
  const t3 = makeTrade({ id: 't3', ticker: 'PRIO3', entry: 40, closePrice: 46, qty: 100, closedAt: '2026-08-22T15:00:00-03:00' }); // +600
  const t1 = makeTrade({ id: 't1', ticker: 'WEGE3', entry: 50, closePrice: 53, qty: 100, closedAt: '2026-08-04T15:00:00-03:00' }); // +300
  const t2 = makeTrade({ id: 't2', ticker: 'ITUB4', entry: 35, closePrice: 30, qty: 100, closedAt: '2026-08-12T15:00:00-03:00' }); // -500

  const summary = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [t3, t1, t2], // propositalmente fora de ordem
    now: new Date(2026, 7, 25, 12)
  });

  assert.deepEqual(summary.evolution.points.map(p => p.ticker), ['WEGE3', 'ITUB4', 'PRIO3']);
  assert.deepEqual(summary.evolution.points.map(p => p.individualResult), [300, -500, 600]);
  assert.deepEqual(summary.evolution.points.map(p => p.cumulativeResult), [300, -200, 400]);
  assert.equal(summary.evolution.finalCumulative, summary.financial.totalRealized);
  assert.equal(summary.evolution.peak, 400);
  assert.equal(summary.evolution.trough, -200);
  assert.equal(summary.evolution.hasMultiplePoints, true);
});

test('18.4 Evolução financeira: uma operação marca isSinglePoint sem inventar curva', () => {
  const summary = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [makeTrade({ id: 't1', entry: 50, closePrice: 46, qty: 100 })],
    now: new Date(2026, 7, 25, 12)
  });
  assert.equal(summary.evolution.isSinglePoint, true);
  assert.equal(summary.evolution.points.length, 1);
  assert.equal(summary.evolution.finalCumulative, -400);
  assert.equal(summary.evolution.finalCumulative, summary.financial.totalRealized);
});

// ============================================================================
// 18.5 — COMPORTAMENTO E EXECUÇÃO
// ============================================================================
test('18.5 Comportamento: campos vazios não são convertidos em zero nem em desvio negativo', () => {
  const emptyRecord = makeJournal({
    id: 'day-2026-08-10',
    date: '2026-08-10',
    executionScore: null,
    planRespected: null,
    states: [],
    impact: null
  });
  const summary = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [
      makeTrade({ id: 't1', entry: 50, closePrice: 54, qty: 100 }),
      makeTrade({ id: 't2', entry: 50, closePrice: 52, qty: 100 })
    ],
    journalRecords: [emptyRecord],
    now: new Date(2026, 7, 25, 12)
  });

  // Ausência de executionScore não vira 0
  assert.equal(summary.behavior.execution.average, null);
  assert.equal(summary.behavior.execution.scoredCount, 0);
  // Ausência de planRespected / impact não gera ponto de atenção nem desrespeito ao plano
  assert.equal(summary.behavior.plan.answeredCount, 0);
  assert.equal(summary.behavior.attention.evaluatedCount, 0);
  assert.equal(summary.behavior.attention.count, 0);
  assert.equal(summary.behavior.hasBehavioralData, false);
  // Interpretação detecta Estado E (dados comportamentais insuficientes)
  assert.equal(summary.interpretation.state, 'insufficient_behavior');
});

test('18.5 Comportamento: nota zero real é preservada, empate entre emoções é explícito e atenção/plano são corretos', () => {
  const records = [
    makeJournal({
      id: 'd1',
      date: '2026-08-05',
      executionScore: 0, // zero real!
      planRespected: 'no',
      states: ['Ansioso', 'Calmo'],
      impact: 'yes'
    }),
    makeJournal({
      id: 'd2',
      date: '2026-08-12',
      executionScore: 10,
      planRespected: 'yes',
      states: ['Calmo', 'Disciplinado'],
      impact: 'no'
    }),
    makeJournal({
      id: 'd3',
      date: '2026-08-19',
      executionScore: null, // ausente — não entra na média!
      planRespected: null, // ausente — não entra no denominador do plano!
      states: ['Disciplinado'],
      impact: 'no'
    })
  ];

  const summary = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [
      makeTrade({ id: 't1', entry: 50, closePrice: 45, qty: 100 }),
      makeTrade({ id: 't2', entry: 50, closePrice: 48, qty: 100 })
    ],
    journalRecords: records,
    now: new Date(2026, 7, 25, 12)
  });

  // Média de [0, 10] = 5 (não divide por 3!)
  assert.equal(summary.behavior.execution.scoredCount, 2);
  assert.equal(summary.behavior.execution.average, 5);
  // Empate entre Calmo (2x) e Disciplinado (2x)
  assert.equal(summary.behavior.emotions.isTie, true);
  assert.deepEqual(summary.behavior.emotions.top, ['Calmo', 'Disciplinado']);
  assert.equal(summary.behavior.emotions.topCount, 2);
  // Plano respeitado: 1 yes / 2 respondidos (50%)
  assert.equal(summary.behavior.plan.yes, 1);
  assert.equal(summary.behavior.plan.no, 1);
  assert.equal(summary.behavior.plan.answeredCount, 2);
  assert.equal(summary.behavior.plan.respectedPct, 50);
  // Ponto de atenção: apenas d1
  assert.equal(summary.behavior.attention.count, 1);
  assert.equal(summary.behavior.attention.evaluatedCount, 3);
  // Interpretação negativa contextual sem culpar comportamento automaticamente
  assert.equal(summary.interpretation.state, 'negative');
});

// ============================================================================
// 18.6 — APRENDIZADOS VINCULADOS & NAVEGAÇÃO
// ============================================================================
test('18.6 Aprendizados vinculados: conecta somente trades encerrados do período e preserva recordId', () => {
  const tAug = makeTrade({ id: 'aug-1', ticker: 'WEGE3', closedAt: '2026-08-15T16:00:00-03:00' });
  const tOther = makeTrade({ id: 'jul-1', ticker: 'PETR4', closedAt: '2026-07-15T16:00:00-03:00' });

  const records = [
    makeJournal({
      id: 'rec-1',
      date: '2026-08-15',
      title: 'Paciência na condução',
      tradeIds: ['aug-1', 'jul-1'],
      lesson: 'Manter o trailing pela SMA 7 evitou saída precoce.'
    }),
    makeJournal({
      id: 'rec-2',
      date: '2026-08-16',
      tradeIds: ['aug-1'],
      session: 'Revisão técnica do gatilho.'
    })
  ];

  const summary = M.buildMonthlyReview({
    anchorDate: new Date(2026, 7, 1, 12),
    trades: [tAug, tOther],
    journalRecords: records,
    now: new Date(2026, 7, 25, 12)
  });

  assert.equal(summary.linkedLearnings.length, 2);
  assert.equal(summary.linkedLearnings[0].recordId, 'rec-2');
  assert.equal(summary.linkedLearnings[0].sourceType, 'Observação técnica');
  assert.equal(summary.linkedLearnings[1].recordId, 'rec-1');
  assert.equal(summary.linkedLearnings[1].title, 'Paciência na condução');
  assert.equal(summary.linkedLearnings[1].sourceType, 'Lição do dia');
  assert.equal(summary.linkedLearnings[1].tradeTicker, 'WEGE3');
});

test('Navegação mensal bloqueia períodos futuros indisponíveis', () => {
  const now = new Date(2026, 7, 15, 12); // Agosto 2026
  const current = M.buildMonthlyReview({ anchorDate: now, trades: [], now });
  assert.equal(current.navigation.canGoPrevious, true);
  assert.equal(current.navigation.canGoNext, false);

  const past = M.buildMonthlyReview({ anchorDate: new Date(2026, 6, 15, 12), trades: [], now });
  assert.equal(past.navigation.canGoNext, true);
});

// ============================================================================
// INTEGRAÇÃO DE ARQUIVOS, TEMAS E RESPONSIVIDADE
// ============================================================================
test('Integração index.html e CSS: ordem de scripts, temas Black/White e breakpoints responsivos', () => {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(rootDir, 'frontend', 'weekly-review.css'), 'utf8');
  const dsCss = fs.readFileSync(path.join(rootDir, 'frontend', 'ninja-design-system.css'), 'utf8');

  const modelIdx = html.indexOf('frontend/monthly-review-model.js');
  const viewIdx = html.indexOf('frontend/weekly-review.js');
  assert.ok(modelIdx > 0 && viewIdx > modelIdx, 'monthly-review-model.js deve ser carregado antes de weekly-review.js');
  assert.ok(!html.includes('weekly-review-gold.css'), 'weekly-review-gold.css legado não deve ser carregado');

  assert.ok(css.includes('body[data-theme="black"] .weekly-review-page.mr-page'), 'CSS deve suportar tema Black');
  assert.ok(css.includes('@media (min-width: 1920px)'), 'CSS deve otimizar monitores wide/ultrawide');
  assert.ok(css.includes('@media (max-width: 1120px)'), 'CSS deve ter breakpoint tablet/desktop compacto');
  assert.ok(css.includes('@media (max-width: 640px)'), 'CSS deve ter breakpoint smartphone');
  assert.ok(dsCss.includes('#review'), 'ninja-design-system.css deve cobrir o canvas de #review nos temas Black e White');
});
