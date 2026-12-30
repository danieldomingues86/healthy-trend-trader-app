'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Mock browser globals
global.window = global;
window.currentRelativeStrengthMarket = 'b3';
window.currentRelativeStrengthTimeframe = 'daily';
window.relativeStrengthSearchQuery = '';
window.relativeStrengthSelectedGroup = '';
window.relativeStrengthSelectedResilience = '';
window.relativeStrengthPageSize = 20;
window.relativeStrengthCurrentPage = 1;
window.appLanguage = 'pt-BR';

const MarketResilienceModel = require('./market-resilience-model.js');
window.MarketResilienceModel = MarketResilienceModel;
global.MarketResilienceModel = MarketResilienceModel;
const {
  getFilteredAndPagedItems,
  getLeituraInfo,
  renderTableRows,
  renderDrawerTabContent,
  renderResilienceModalMarkup
} = require('./relative-strength-v3.js');
const rsJs = fs.readFileSync(path.join(__dirname, 'relative-strength-v3.js'), 'utf8');
const rsCss = fs.readFileSync(path.join(__dirname, 'relative-strength-resilience-12m.css'), 'utf8');

test('Resiliência 12M: não altera, não substitui e não interfere no score ou classificação RS', () => {
  // Test item: RS 92 (Líder), with weak resilience
  const itemLiderFraco = {
    symbol: 'ANIM3',
    score: 92,
    trendState: 'BULLISH',
    resilience12m: {
      score: 32,
      label: 'Fraca',
      badgeColor: 'red',
      dot: '🔴',
      outperformance: -1.2,
      beatRate: 35.0,
      avgAssetDrop: -2.8,
      avgBenchDrop: -1.6
    }
  };

  const leitura = getLeituraInfo(itemLiderFraco, 'daily');
  assert.equal(leitura.label, 'Líder', 'Ativo com RS 92 DEVE ser classificado estritamente como Líder');
  assert.equal(leitura.tierClass, 'leader', 'Classe do tier deve ser leader');

  // Test item: RS 36 (Abaixo do filtro), with excellent resilience
  const itemFiltroExcelente = {
    symbol: 'VALE3',
    score: 36,
    trendState: 'BEARISH',
    resilience12m: {
      score: 83,
      label: 'Excelente',
      badgeColor: 'green',
      dot: '🟢',
      outperformance: 0.35,
      beatRate: 58.0,
      avgAssetDrop: -0.55,
      avgBenchDrop: -0.90
    }
  };

  const leituraFiltro = getLeituraInfo(itemFiltroExcelente, 'daily');
  assert.equal(leituraFiltro.label, 'Abaixo do filtro', 'Ativo com RS 36 DEVE ser Abaixo do filtro mesmo com Resiliência Excelente');
  assert.equal(leituraFiltro.tierClass, 'laggard');
});

test('Resiliência 12M: filtro por faixa de resiliência preserva RS e ranking original', () => {
  const items = [
    { symbol: 'WEGE3', score: 98, globalRank: 1, sector: 'Indústria', resilience12m: { score: 87, label: 'Excelente' } },
    { symbol: 'PETR4', score: 95, globalRank: 2, sector: 'Petróleo', resilience12m: { score: 99, label: 'Excelente' } },
    { symbol: 'ITUB4', score: 88, globalRank: 3, sector: 'Financeiro', resilience12m: { score: 41, label: 'Moderada' } },
    { symbol: 'ANIM3', score: 85, globalRank: 4, sector: 'Educação', resilience12m: { score: 32, label: 'Fraca' } }
  ];

  global.window = {
    relativeStrengthSearchQuery: '',
    relativeStrengthSelectedGroup: '',
    relativeStrengthSelectedResilience: 'excelente',
    relativeStrengthPageSize: 20,
    relativeStrengthCurrentPage: 1
  };

  const resExcelente = getFilteredAndPagedItems(items);
  assert.equal(resExcelente.filtered.length, 2, 'Deveria filtrar exatamente 2 ativos excelentes');
  assert.equal(resExcelente.filtered[0].symbol, 'WEGE3');
  assert.equal(resExcelente.filtered[0].globalRank, 1, 'Rank global do WEGE3 deve ser preservado como 1');
  assert.equal(resExcelente.filtered[0].score, 98, 'Score RS deve ser rigorosamente preservado');

  // Filtrar por moderada
  global.window.relativeStrengthSelectedResilience = 'moderada';
  const resModerada = getFilteredAndPagedItems(items);
  assert.equal(resModerada.filtered.length, 1);
  assert.equal(resModerada.filtered[0].symbol, 'ITUB4');
  assert.equal(resModerada.filtered[0].globalRank, 3, 'Rank global do ITUB4 deve permanecer 3');

  // Filtrar por todas
  global.window.relativeStrengthSelectedResilience = '';
  const resTodas = getFilteredAndPagedItems(items);
  assert.equal(resTodas.filtered.length, 4, 'Todas deve retornar os 4 ativos intactos');
});

test('Resiliência 12M: renderTableRows gera ícone discreto de resiliência e não coluna permanente de nota', () => {
  const pagedItems = [
    {
      symbol: 'PETR3',
      name: 'PETROBRAS',
      sector: 'Energia e minerais',
      m1: 11.4,
      m3: 22.4,
      score: 100,
      globalRank: 1,
      resilience12m: {
        score: 97,
        label: 'Excelente',
        badgeColor: 'green',
        dot: '🟢',
        outperformance: 1.7,
        beatRate: 78.0
      }
    }
  ];

  global.window = {
    appLanguage: 'pt-BR',
    openTickerAnalysis: () => {},
    openResilienceAnalysis: () => {},
    addToWatchlist: () => {}
  };

  const html = renderTableRows(pagedItems, 'daily', false);
  assert.ok(!html.includes('class="td-resilience"'), 'NÃO deve conter coluna fixa de resiliência com texto/pills');
  assert.ok(html.includes('td-resilience-col'), 'Deveria conter a coluna compacta com ícone');
  assert.ok(html.includes('rs-icon-btn-resilience'), 'Deveria conter o botão discreto com ícone de escudo');
  assert.ok(html.includes('Ver análise de Resiliência.'), 'Deveria conter o tooltip "Ver análise de Resiliência."');
  assert.ok(html.includes('rs-btn-analysis'), 'Deveria manter o botão Ver gráfico');
  assert.ok(html.includes('td-reading'), 'Deveria conter a coluna td-reading');
});

test('Resiliência 12M: tooltips canônicos e explicabilidade', () => {
  assert.ok(MarketResilienceModel.TOOLTIPS.rsReading.includes('Classificação baseada exclusivamente na Força Relativa'));
  assert.ok(MarketResilienceModel.TOOLTIPS.resilience12m.includes('dados EOD / Diário'));
  assert.ok(MarketResilienceModel.TOOLTIPS.explanationBanner.includes('métrica complementar'));
});

test('Modal Analítico de Resiliência: centralizado, sem drawer lateral, sem Score de Resiliência e com 4 indicadores + gráfico + amostra', () => {
  const sampleItem = {
    symbol: 'MGLU3',
    name: 'MAGAZINE LUIZA S.A.',
    sector: 'Retail Trade',
    score: 28,
    m1: -12.4,
    m3: -24.1,
    globalRank: 64,
    resilience12m: {
      score: 11,
      label: 'Fraca',
      badgeColor: 'red',
      outperformance: -1.1,
      beatRate: 35.8,
      avgAssetDrop: -2.0,
      avgBenchDrop: -0.9,
      marketDownDays: 120,
      matchedDays: 120,
      beatCount: 43,
      benchmark: 'IBOV'
    }
  };
  const mockDataset = {
    benchmarkLabel: 'IBOV',
    dateLabel: '12/11/2026',
    sourceLabel: 'B3 (COTAHIST)',
    items: [sampleItem]
  };

  const modalHtml = renderResilienceModalMarkup('MGLU3', 'resilience', { dataset: mockDataset, item: sampleItem });
  assert.ok(modalHtml.includes('class="rs-modal-backdrop open"'), 'Deve usar overlay centralizado de modal');
  assert.ok(modalHtml.includes('class="rs-analysis-modal open"'), 'Deve renderizar modal centralizado .rs-analysis-modal');
  assert.ok(!modalHtml.includes('class="rs-analysis-drawer'), 'Não deve mais renderizar drawer lateral');
  assert.ok(modalHtml.includes('MGLU3') && modalHtml.includes('MAGAZINE LUIZA S.A. · Comércio varejista'));
  assert.ok(modalHtml.includes('data-tab="summary"') && modalHtml.includes('data-tab="rs"') && modalHtml.includes('data-tab="resilience"'));
  assert.ok(!modalHtml.includes('Score de Resiliência'), 'Score geral de Resiliência deve ser removido do modal');
  assert.ok(!modalHtml.includes('rs-drawer-score-card'), 'Card de Score de Resiliência não deve existir');
  assert.ok(modalHtml.includes('Outperformance média') && modalHtml.includes('-1,1 p.p.'));
  assert.ok(modalHtml.includes('Dias em que superou o índice') && modalHtml.includes('35,8%'));
  assert.ok(modalHtml.includes('Queda média do ativo') && modalHtml.includes('-2,0%'));
  assert.ok(modalHtml.includes('Queda média do Ibovespa') && modalHtml.includes('-0,9%'));
  assert.ok(modalHtml.includes('Desempenho Relativo — Dias Negativos do Ibovespa'));
  assert.ok(modalHtml.includes('120 dias negativos'), 'Gráfico deve informar a amostra utilizada');
  assert.ok(modalHtml.includes('Leitura analítica:'), 'Deve apresentar leitura analítica objetiva');

  // CSS: zero slide-in lateral translateX(100%)
  assert.ok(!rsCss.includes('translateX(100%)'), 'CSS não deve mais usar animação de drawer lateral');
  assert.ok(rsCss.includes('backdrop-filter: blur(6px)'));
});

test('Modal Analítico de Resiliência: todos os estados (loading, erro, sem dados, amostra insuficiente, desatualizado)', () => {
  const baseDataset = { benchmarkLabel: 'IBOV', dateLabel: '12/11/2026', sourceLabel: 'B3 (COTAHIST)', items: [] };
  const baseItem = { symbol: 'PETR4', name: 'PETROBRAS', sector: 'Energy Minerals', score: 92 };

  const loadingHtml = renderDrawerTabContent('PETR4', 'resilience', { dataset: baseDataset, item: baseItem, res: null, loading: true });
  assert.ok(loadingHtml.includes('rs-modal-loading-state') && loadingHtml.includes('rs-skeleton-card'));

  const errorHtml = renderDrawerTabContent('PETR4', 'resilience', { dataset: baseDataset, item: baseItem, res: null, error: 'Falha de conexão' });
  assert.ok(errorHtml.includes('is-error') && errorHtml.includes('Tentar novamente'));

  const noDataHtml = renderDrawerTabContent('PETR4', 'resilience', { dataset: baseDataset, item: baseItem, res: null });
  assert.ok(noDataHtml.includes('Não existem dados suficientes para este ativo no período selecionado.'));

  const insufficientHtml = renderDrawerTabContent('PETR4', 'resilience', {
    dataset: baseDataset,
    item: baseItem,
    res: { outperformance: 0.2, beatRate: 50, avgAssetDrop: -0.7, avgBenchDrop: -0.9, matchedDays: 6, marketDownDays: 6, benchmark: 'IBOV' }
  });
  assert.ok(insufficientHtml.includes('Amostra insuficiente para uma análise confiável de Resiliência.'));
  assert.ok(insufficientHtml.includes('6 pregões negativos'));

  const staleModal = renderResilienceModalMarkup('PETR4', 'resilience', { dataset: baseDataset, item: baseItem, res: null, stale: true });
  assert.ok(staleModal.includes('rs-stale-badge') && staleModal.includes('12/11/2026'));
});

test('Tela Principal de Força Relativa: banner amarelo e filtro concorrente removidos, cabeçalho exibe texto Resiliência e clique na linha não abre modal', () => {
  assert.ok(!rsJs.includes('class="rs-context-disclaimer"'), 'Banner amarelo de aviso deve ser removido da tela principal');
  assert.ok(!rsJs.includes('id="rsResilienceSelect"'), 'Filtro independente de classificação por Resiliência deve ser removido da toolbar');
  assert.ok(rsJs.includes('class="rs-header-resilience-label"') && rsJs.includes("text('Resiliência', 'Resilience')"), 'Cabeçalho da coluna deve exibir explicitamente o texto Resiliência');
  assert.ok(!rsJs.includes("e.target.closest('.rs-data-row')"), 'Clicar/selecionar na linha ou no nome do ativo não deve abrir o modal de Resiliência');
});
