'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const LibraryModel = require('./trade-library-model');
const TradeAnatomyModel = require('./trade-anatomy-model');

const ROOT = path.resolve(__dirname, '..');

function sampleTrades() {
  return [
    {
      id: 't-amzo-dual',
      ticker: 'AMZO34',
      market: 'BDR',
      direction: 'long',
      setup: 'Inside Bar',
      setup_trigger: 'INSIDE_BAR',
      strategy_type: 'TREND_FOLLOWING',
      rubric_grade: 'A',
      rubric_score: 92,
      entry_price: 50,
      execution_price: 50,
      stop_price: 48,
      executed_quantity: 1000,
      status: 'closed',
      executed_at: '2026-10-12T15:00:00Z',
      closed_at: '2026-10-25T18:00:00Z',
      metadata: {
        timeframe: 'Diário (1D)',
        visualSnapshots: [
          { id: '11111111-1111-4111-8111-111111111111', attachmentId: '11111111-1111-4111-8111-111111111111', role: 'asset', symbol: 'AMZO34', companyName: 'Amazon', captureDate: '2026-10-12' },
          { id: '22222222-2222-4222-8222-222222222222', attachmentId: '22222222-2222-4222-8222-222222222222', role: 'benchmark', symbol: 'BDRX', benchmarkName: 'BDRX', captureDate: '2026-10-12' }
        ]
      },
      events: [
        { type: 'entry', at: '2026-10-12T15:00:00Z', qty: 1000, price: 50, stop: 48 },
        { type: 'close', at: '2026-10-25T18:00:00Z', qty: 1000, price: 56 }
      ]
    },
    {
      id: 't-petr-incomplete',
      ticker: 'PETR4',
      market: 'Ações',
      direction: 'long',
      setup: 'Breakout',
      setup_trigger: 'BREAKOUT',
      strategy_type: 'TREND_FOLLOWING',
      rubric_grade: 'B',
      rubric_score: 78,
      entry_price: 36,
      execution_price: 36,
      stop_price: 34,
      executed_quantity: 1000,
      status: 'closed',
      executed_at: '2026-10-04T15:00:00Z',
      closed_at: '2026-10-10T18:00:00Z',
      metadata: {
        timeframe: 'Diário (1D)',
        visualSnapshots: [
          { id: '33333333-3333-4333-8333-333333333333', attachmentId: '33333333-3333-4333-8333-333333333333', role: 'asset', symbol: 'PETR4', companyName: 'Petrobras', captureDate: '2026-10-04' }
        ]
      },
      events: [
        { type: 'entry', at: '2026-10-04T15:00:00Z', qty: 1000, price: 36, stop: 34 },
        { type: 'close', at: '2026-10-10T18:00:00Z', qty: 1000, price: 34 }
      ]
    },
    {
      id: 't-btc-no-bench-complete',
      ticker: 'BTC',
      market: 'Cripto',
      direction: 'long',
      setup: '1-2-3 de Compra',
      setup_trigger: '123_COMPRA',
      strategy_type: 'VOLATILITY_TRADING',
      rubric_grade: 'A',
      rubric_score: 88,
      entry_price: 80000,
      execution_price: 80000,
      stop_price: 78000,
      executed_quantity: 1,
      status: 'closed',
      executed_at: '2026-09-15T15:00:00Z',
      closed_at: '2026-09-22T18:00:00Z',
      metadata: {
        visualSnapshots: [
          { id: '44444444-4444-4444-8444-444444444444', attachmentId: '44444444-4444-4444-8444-444444444444', role: 'asset', symbol: 'BTC', companyName: 'Bitcoin', captureDate: '2026-09-15' }
        ]
      },
      events: [
        { type: 'entry', at: '2026-09-15T15:00:00Z', qty: 1, price: 80000, stop: 78000 },
        { type: 'close', at: '2026-09-22T18:00:00Z', qty: 1, price: 88000 }
      ]
    },
    {
      id: 't-wege-legacy-none',
      ticker: 'WEGE3',
      market: 'Ações',
      direction: 'long',
      setup: 'PFR de Compra',
      setup_trigger: 'PFR_COMPRA',
      strategy_type: 'TREND_FOLLOWING',
      rubric_grade: 'C',
      rubric_score: 62,
      entry_price: 40,
      execution_price: 40,
      stop_price: 39,
      executed_quantity: 500,
      status: 'closed',
      executed_at: '2026-08-05T15:00:00Z',
      closed_at: '2026-08-14T18:00:00Z',
      metadata: {},
      events: [
        { type: 'entry', at: '2026-08-05T15:00:00Z', qty: 500, price: 40, stop: 39 },
        { type: 'close', at: '2026-08-14T18:00:00Z', qty: 500, price: 40 }
      ]
    }
  ];
}

test('TradeLibraryModel: calcula métricas reais, cobertura e completude respeitando regra de benchmark', () => {
  const items = LibraryModel.buildLibraryItems({
    trades: sampleTrades(),
    analyzeTrade: TradeAnatomyModel.analyzeTrade
  });

  assert.equal(items.length, 4);

  const amzo = items.find(i => i.id === 't-amzo-dual');
  assert.equal(amzo.visualBadge, 'Ativo + Benchmark');
  assert.equal(amzo.visualStatus, 'complete');
  assert.equal(amzo.primaryPhoto.role, 'asset');
  assert.equal(amzo.marketCategory, 'INTL');

  // BTC (Cripto) não possui benchmark configurado -> 1 foto válida já é registro completo!
  const btc = items.find(i => i.id === 't-btc-no-bench-complete');
  assert.equal(btc.expectsBenchmark, false);
  assert.equal(btc.visualStatus, 'complete');
  assert.equal(btc.visualBadge, '1 registro visual');

  // PETR4 possui IBOV configurado mas só tem 1 foto -> registro incompleto
  const petr = items.find(i => i.id === 't-petr-incomplete');
  assert.equal(petr.expectsBenchmark, true);
  assert.equal(petr.visualStatus, 'incomplete');

  const wege = items.find(i => i.id === 't-wege-legacy-none');
  assert.equal(wege.visualStatus, 'none');
  assert.equal(wege.visualBadge, 'Sem fotografia disponível');
  assert.equal(wege.outcome, 'breakeven');

  const stats = LibraryModel.computeSummaryStats(items);
  assert.equal(stats.totalOperations, 4);
  assert.equal(stats.totalPhotos, 4); // 2 + 1 + 1 + 0
  assert.equal(stats.withPhotosCount, 3);
  assert.equal(stats.coveragePct, 75);
  assert.equal(stats.completeCount, 2);
  assert.equal(stats.incompleteCount, 1);
  assert.equal(stats.withoutPhotosCount, 1);
});

test('TradeLibraryModel: busca, filtros combinados, ordenação financeira vs R e agrupamento por mês', () => {
  const items = LibraryModel.buildLibraryItems({
    trades: sampleTrades(),
    analyzeTrade: TradeAnatomyModel.analyzeTrade
  });

  // Busca por nome da empresa (Amazon -> AMZO34)
  const byName = LibraryModel.filterAndSortItems(items, { query: 'amazon' }, 'recent');
  assert.equal(byName.length, 1);
  assert.equal(byName[0].symbol, 'AMZO34');

  // Filtros combinados: Mercado Brasil + Perdedores
  const brLosses = LibraryModel.filterAndSortItems(items, { market: 'BR', outcome: 'loss' }, 'recent');
  assert.equal(brLosses.length, 1);
  assert.equal(brLosses[0].symbol, 'PETR4');

  // Filtro por tipo de registro visual: com foto do benchmark
  const withBench = LibraryModel.filterAndSortItems(items, { visualType: 'has_benchmark' }, 'recent');
  assert.equal(withBench.length, 1);
  assert.equal(withBench[0].symbol, 'AMZO34');

  // Ordenação: Maiores vencedores (financeiro: BTC +8000 > AMZO34 +6000 > WEGE3 0 > PETR4 -2000)
  const bestMoney = LibraryModel.filterAndSortItems(items, {}, 'best_money');
  assert.deepEqual(bestMoney.map(x => x.symbol), ['BTC', 'AMZO34', 'WEGE3', 'PETR4']);

  // Ordenação: Melhor resultado em R (BTC +4R > AMZO34 +3R > WEGE3 0R > PETR4 -1R)
  const bestR = LibraryModel.filterAndSortItems(items, {}, 'best_r');
  assert.deepEqual(bestR.map(x => x.symbol), ['BTC', 'AMZO34', 'WEGE3', 'PETR4']);

  // Ordenação: Pior resultado em R
  const worstR = LibraryModel.filterAndSortItems(items, {}, 'worst_r');
  assert.equal(worstR[0].symbol, 'PETR4');

  // Ordenação alfabética A-Z
  const alpha = LibraryModel.filterAndSortItems(items, {}, 'asset_asc');
  assert.deepEqual(alpha.map(x => x.symbol), ['AMZO34', 'BTC', 'PETR4', 'WEGE3']);

  // Agrupamento por mês e ano (cronológico decrescente, sem grupos vazios)
  const recentAll = LibraryModel.filterAndSortItems(items, {}, 'recent');
  const groups = LibraryModel.groupItemsByMonth(recentAll);
  assert.deepEqual(groups.map(g => g.key), ['2026-10', '2026-09', '2026-08']);
  assert.equal(groups[0].label, 'OUTUBRO DE 2026');
  assert.equal(groups[0].count, 2);

  // Filtro Com fotografia (has_photo)
  const onlyWithPhoto = LibraryModel.filterAndSortItems(items, { visualType: 'has_photo' }, 'recent');
  assert.equal(onlyWithPhoto.length, 3);
  assert.ok(onlyWithPhoto.every(i => i.photoCount > 0));
});

test('TradeLibraryModel: vincula prints do Diário pela data de fechamento em events e família de futuros sem duplicar', () => {
  const trades = [
    {
      id: 't-jnj-no-closed-at',
      ticker: 'JNJB34',
      market: 'BDR',
      direction: 'long',
      setup: '1-2-3 de Compra',
      entry_price: 40,
      stop_price: 38,
      executed_quantity: 100,
      status: 'closed',
      executed_at: '2026-11-24T15:00:00Z',
      // Sem closed_at no objeto raiz (igual ao retorno real de app.trades)
      metadata: {},
      events: [
        { type: 'entry', at: '2026-11-24T15:00:00Z', qty: 100, price: 40, stop: 38 },
        { type: 'close', at: '2026-11-27T17:00:00Z', qty: 100, price: 37.5 }
      ]
    },
    {
      id: 't-winz-fut',
      ticker: 'WINZ26',
      market: 'Futuros',
      direction: 'long',
      setup: '1-2-3 de Compra',
      entry_price: 130000,
      stop_price: 129000,
      executed_quantity: 1,
      status: 'closed',
      executed_at: '2026-11-19T14:00:00Z',
      metadata: {},
      events: [
        { type: 'entry', at: '2026-11-19T14:00:00Z', qty: 1, price: 130000, stop: 129000 },
        { type: 'close', at: '2026-11-27T17:00:00Z', qty: 1, price: 129000 }
      ]
    }
  ];

  const journalRecords = [
    {
      id: 'rec-2026-11-27',
      date: '2026-11-27',
      evidence: [
        { id: 'aaaa1111-1111-4111-8111-111111111111', name: 'JNJB34_2026-11-27_01.png', type: 'image/png', kind: 'asset' },
        { id: 'bbbb2222-2222-4222-8222-222222222222', name: 'WINFUT_2026-11-27_saida.png', type: 'image/png', kind: 'asset' }
      ]
    }
  ];

  const items = LibraryModel.buildLibraryItems({
    trades,
    journalRecords,
    analyzeTrade: TradeAnatomyModel.analyzeTrade
  });

  // Os 2 prints foram vinculados aos 2 trades sem gerar 2 cards duplicados avulsos
  assert.equal(items.length, 2);
  const jnj = items.find(i => i.id === 't-jnj-no-closed-at');
  const winz = items.find(i => i.id === 't-winz-fut');
  assert.equal(jnj.photoCount, 1);
  assert.equal(jnj.primaryPhoto.attachmentId, 'aaaa1111-1111-4111-8111-111111111111');
  assert.equal(winz.photoCount, 1);
  assert.equal(winz.primaryPhoto.attachmentId, 'bbbb2222-2222-4222-8222-222222222222');
});

test('Biblioteca de Trades: reutiliza TradeAnalysisWorkspace sem lightbox duplicado e implementa lazy loading', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const libJs = fs.readFileSync(path.join(ROOT, 'frontend/trade-library.js'), 'utf8');
  const libCss = fs.readFileSync(path.join(ROOT, 'frontend/trade-library.css'), 'utf8');

  assert.ok(indexHtml.includes('frontend/trade-library-model.js'), 'index.html deve carregar trade-library-model.js');
  assert.ok(libJs.includes('TradeAnalysisWorkspace'), 'Biblioteca deve reutilizar TradeAnalysisWorkspace');
  assert.ok(libJs.includes('openFromList('), 'Biblioteca deve abrir operações via workspace.openFromList respeitando a lista filtrada');
  assert.ok(!libJs.includes('trade-library-lightbox'), 'Biblioteca não deve manter modal lightbox duplicado');
  assert.ok(libJs.includes('IntersectionObserver'), 'Biblioteca deve usar lazy loading sob demanda');
  assert.ok(libJs.includes('createOptimizedThumbnailUrl'), 'Biblioteca deve gerar miniaturas otimizadas preservando arquivos originais');
  assert.ok(libCss.includes('html[data-theme="black"] body[data-theme="black"] #tradelibrary'), 'CSS deve aplicar Design System Black');
  assert.ok(libCss.includes('aspect-ratio: 16 / 9'), 'Miniaturas devem usar proporção 16:9');
  assert.ok(libCss.includes('object-fit: contain'), 'Miniaturas devem preservar proporção sem cortes');
});
