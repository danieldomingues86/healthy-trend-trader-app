'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const TickerChartModel = require('./ticker-chart-model.js');
const tickerChartService = require('../backend/src/ticker-chart.js');

test('Quick Access Indices: catálogo contém exatamente 4 grupos de mercado e 12 índices oficiais', () => {
  const groups = TickerChartModel.getQuickAccessIndexGroups();
  assert.equal(groups.length, 4, 'Deve possuir 4 grupos de mercados');
  assert.deepEqual(groups.map(g => g.id), ['brasil', 'eua', 'europa', 'asia']);
  assert.deepEqual(groups.map(g => g.label), ['Brasil', 'Estados Unidos', 'Europa', 'Ásia']);

  const expectedByGroup = {
    brasil: ['IBOV', 'IFIX', 'BDRX', 'SMLL'],
    eua: ['NDX', 'SPX', 'DJI', 'RUT'],
    europa: ['DAX', 'FTSE'],
    asia: ['N225', 'HSI']
  };

  for (const group of groups) {
    assert.deepEqual(group.indices.map(i => i.symbol), expectedByGroup[group.id]);
  }
  assert.equal(TickerChartModel.QUICK_ACCESS_INDICES.length, 12);
});

test('Quick Access Indices: resolve aliases de provedores e nomes amigáveis para símbolo canônico', () => {
  assert.equal(TickerChartModel.resolveIndexSymbol('^BVSP'), 'IBOV');
  assert.equal(TickerChartModel.resolveIndexSymbol('ibovespa'), 'IBOV');
  assert.equal(TickerChartModel.resolveIndexSymbol('^NDX'), 'NDX');
  assert.equal(TickerChartModel.resolveIndexSymbol('^GSPC'), 'SPX');
  assert.equal(TickerChartModel.resolveIndexSymbol('FTSE 100'), 'FTSE');
  assert.equal(TickerChartModel.resolveIndexSymbol('^FTSE'), 'FTSE');
  assert.equal(TickerChartModel.resolveIndexSymbol('Nikkei 225'), 'N225');
  assert.equal(TickerChartModel.resolveIndexSymbol('^N225'), 'N225');
  assert.equal(TickerChartModel.resolveIndexSymbol('PETR4'), null);
  assert.equal(TickerChartModel.isQuickAccessIndex('NDX'), true);
  assert.equal(TickerChartModel.isQuickAccessIndex('PETR4'), false);
});

test('Backend ticker-chart: getSearchUniverse inclui todos os 12 índices de acesso rápido', async () => {
  const universe = await tickerChartService.getSearchUniverse();
  const bySymbol = new Map(universe.map(item => [item.symbol, item]));

  for (const idx of TickerChartModel.QUICK_ACCESS_INDICES) {
    const entry = bySymbol.get(idx.symbol);
    assert.ok(entry, `Índice ${idx.symbol} deve constar no universo pesquisável`);
    assert.equal(entry.assetClass, 'Índice');
    assert.equal(entry.score, null, `Índice ${idx.symbol} não deve exibir score RS fictício`);
  }
});

test('Backend ticker-chart: carrega gráfico Diário de índices B3 e internacionais preservando SMA 7, SMA 200 e Estocástico 8 sem métricas fictícias', async () => {
  for (const sym of ['IFIX', 'NDX', 'DAX', 'N225']) {
    const data = await tickerChartService.getTickerChartData(sym);
    assert.equal(data.tickerInfo.symbol, sym);
    assert.equal(data.tickerInfo.isIndex, true);
    assert.equal(data.tickerInfo.unit, 'pts');
    assert.equal(data.tickerInfo.marketCap, null);
    assert.ok(Array.isArray(data.ohlc) && data.ohlc.length >= 200, `${sym} deve retornar histórico diário >= 200 pregões`);
    assert.ok(Array.isArray(data.indicators.sma7) && data.indicators.sma7.length > 0, `${sym} deve calcular SMA 7`);
    assert.ok(Array.isArray(data.indicators.sma200) && data.indicators.sma200.length > 0, `${sym} deve calcular SMA 200`);
    assert.ok(Array.isArray(data.indicators.stochastic.kSeries) && data.indicators.stochastic.kSeries.length > 0, `${sym} deve calcular Estocástico Lento 8`);
    assert.equal(data.fundamentals.notApplicable, true, `${sym} não deve exibir fundamentos corporativos`);
    assert.equal(data.fundamentals.available, false);
    assert.equal(data.liquidity.notApplicable, true, `${sym} não deve calcular liquidez negociável de ação`);
    assert.equal(data.rubric.notApplicable, true, `${sym} não deve receber grade operacional fictícia`);
    assert.equal(data.rubric.finalGrade, 'IDX');
    assert.equal(data.relativeStrength.notApplicable, true);
    assert.equal(data.relativeStrength.score, null);
  }
});

test('Frontend ticker-chart: barra compacta Índices — Acesso Rápido integrada com temas e responsividade', () => {
  const js = fs.readFileSync(path.join(__dirname, 'ticker-chart.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, 'ticker-chart.css'), 'utf8');

  assert.ok(js.includes('Índices — Acesso Rápido'), 'Label da seção deve estar presente em ticker-chart.js');
  assert.ok(js.includes('renderQuickIndicesBar'), 'Função renderQuickIndicesBar deve existir');
  assert.ok(js.includes('setupQuickIndicesEvents'), 'Função setupQuickIndicesEvents deve existir');
  assert.ok(js.includes('data-index-group='), 'Botões de grupo de mercado devem existir');
  assert.ok(js.includes('data-quick-index='), 'Botões de acesso rápido dos índices devem existir');
  assert.ok(js.includes('Visão do Índice'), 'Painel lateral deve adaptar título para índices');
  assert.ok(js.includes('Não aplicável (Índice)'), 'Painel lateral deve tratar métricas indisponíveis para índices');

  assert.ok(css.includes('.ticker-indices-bar'), 'Estilos da barra de índices devem existir');
  assert.ok(css.includes('.ticker-index-pill.is-active'), 'Destaque visual do índice ativo deve existir');
  assert.ok(css.includes('[data-theme="gold"] .ticker-indices-bar'), 'Suporte ao tema Gold deve existir');
});
