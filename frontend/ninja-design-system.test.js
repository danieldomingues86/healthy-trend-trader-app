const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const dsCss = fs.readFileSync(path.join(root, 'frontend', 'ninja-design-system.css'), 'utf8');
const faviconModel = require('./favicon-theme-model.js');

test('Existem somente dois temas selecionáveis (black e white) no login e nas configurações', () => {
  const choices = [...html.matchAll(/data-theme-choice="([^"]+)"/g)].map(m => m[1]);
  assert.ok(choices.length >= 4, 'Deve haver seletores no login e nas configurações');
  assert.deepStrictEqual([...new Set(choices)].sort(), ['black', 'white']);
  const pickers = html.match(/<div class="theme-picker[\s\S]*?<\/div>/g) || [];
  assert.ok(pickers.length >= 2, 'Deve haver seletores de tema no login e nas configurações');
  for (const picker of pickers) {
    assert.ok(!picker.includes('Healthy Green'), 'Seletor não deve exibir Healthy Green');
    assert.ok(!picker.includes('Premium Gold'), 'Seletor não deve exibir Premium Gold');
    assert.ok(!picker.includes('Pigeon Light'), 'Seletor não deve exibir Pigeon Light');
    assert.ok(picker.includes('Black Mode'), 'Seletor deve exibir Black Mode');
    assert.ok(picker.includes('White Mode'), 'Seletor deve exibir White Mode');
  }
});

test('Arquivos de tema legados foram removidos do index.html e ninja-design-system.css está carregado', () => {
  assert.ok(html.includes('frontend/ninja-design-system.css'), 'index.html deve carregar ninja-design-system.css');
  for (const legacy of [
    'theme-audit.css',
    'theme-pigeon-light.css',
    'truth-panel-gold.css',
    'habits-gold.css',
    'new-trade-gold.css',
    'weekly-review-gold.css'
  ]) {
    assert.ok(!html.includes(legacy), `index.html não deve mais carregar ${legacy}`);
  }
});

test('ninja-design-system.css centraliza tokens Black Mode (#111111) e White Mode (#FFFFFF) preservando cores funcionais', () => {
  assert.match(dsCss, /body\[data-theme="black"\]/);
  assert.match(dsCss, /body\[data-theme="white"\]/);
  assert.match(dsCss, /--bg:\s*#111111;/);
  assert.match(dsCss, /--bg:\s*#ffffff;/);
  assert.match(dsCss, /--text:\s*#ffffff;/);
  assert.match(dsCss, /--text:\s*#111111;/);
  for (const token of ['--surface:', '--border:', '--muted:', '--hover-surface:', '--focus-ring:', '--disabled-bg:', '--good:', '--warn:', '--bad:']) {
    assert.ok(dsCss.includes(token), `Design system deve definir ${token}`);
  }
});

test('applyTheme() aceita apenas black e white com fallback seguro de legado e persistência', () => {
  assert.match(html, /function applyTheme\(theme\)\{[^}]*\?'white':'black'/);
  assert.match(html, /localStorage\.setItem\('healthy-trend-theme',selected\)/);
});

test('FaviconThemeModel normaliza temas legados para black/white com ícones N-Fold', () => {
  assert.strictEqual(faviconModel.normalizeTheme('black'), 'black');
  assert.strictEqual(faviconModel.normalizeTheme('gold'), 'black');
  assert.strictEqual(faviconModel.normalizeTheme('white'), 'white');
  assert.strictEqual(faviconModel.normalizeTheme('healthy'), 'white');
  assert.strictEqual(faviconModel.normalizeTheme('pigeon'), 'white');
  assert.strictEqual(faviconModel.getFaviconPath('black', false), 'assets/brand/ninja-favicon-dark.svg');
  assert.strictEqual(faviconModel.getFaviconPath('white', false), 'assets/brand/ninja-favicon-light.svg');
});

test('Diário do Merecimento (#deservingdiary): Hero compacto na metade superior e cobertura completa do tema Black', () => {
  assert.ok(
    dsCss.includes('#deservingdiary .dd-hero-banner.yy-banner-surface'),
    'Deve sobrescrever dimensões do Hero de #deservingdiary'
  );
  assert.ok(
    dsCss.includes('aspect-ratio: auto !important;'),
    'Hero compacto deve desativar aspect-ratio 3/1 que alongava demais o banner'
  );
  assert.ok(
    dsCss.includes('object-position: 28% 8% !important;'),
    'Hero deve enquadrar a metade superior da arte'
  );

  const requiredBlackSelectors = [
    '#deservingdiary .dd-hero-calligraphy',
    '#deservingdiary .dd-trade-picker-btn',
    '#deservingdiary .dd-emotion-chip',
    '#deservingdiary .dd-slider-wrap',
    '#deservingdiary .dd-attachment-box',
    '#deservingdiary .dd-attach-btn',
    '#deservingdiary .dd-btn-clean',
    '#deservingdiary .dd-kpi-item',
    '#deservingdiary .dd-chart-box',
    '#deservingdiary .dd-chart-empty-state',
    '#deservingdiary .dd-inspiration-card',
    '#deservingdiary .dd-history-item',
    '#deservingdiary .dd-result-badge',
    '#deservingdiary .dd-modal-dialog'
  ];

  for (const selector of requiredBlackSelectors) {
    assert.ok(
      dsCss.includes(`html[data-theme="black"] body[data-theme="black"] ${selector}`),
      `Tema Black deve cobrir ${selector}`
    );
  }
});

test('Painel da Verdade (#analytics): Reforma visual Black Mode institucional completa e preservação de White Mode', () => {
  const tpCss = fs.readFileSync(path.join(root, 'frontend', 'truth-panel.css'), 'utf8');
  const tpJs = fs.readFileSync(path.join(root, 'frontend', 'truth-panel.js'), 'utf8');

  assert.ok(
    fs.existsSync(path.join(root, 'assets', 'truth-panel-black-hero.jpg')),
    'Arte hero institucional assets/truth-panel-black-hero.jpg deve existir'
  );
  assert.ok(
    dsCss.includes("url('../assets/truth-panel-black-hero.jpg')"),
    'Tema Black deve usar truth-panel-black-hero.jpg no cabeçalho do Painel da Verdade'
  );
  assert.ok(
    dsCss.includes('background-color: #090A0C !important;'),
    'Painel da Verdade em Tema Black deve usar fundo principal obsidian #090A0C'
  );

  // Gráficos sem fundo branco em Black Mode e com gradiente/tooltip interativo
  assert.ok(
    dsCss.includes('html[data-theme="black"] body[data-theme="black"] #analytics .truth-chart-wrap'),
    'Tema Black deve sobrescrever .truth-chart-wrap para eliminar fundo branco'
  );
  assert.ok(
    tpJs.includes('truth-chart-tooltip') && tpJs.includes('bindChartInteractions'),
    'truth-panel.js deve prover crosshair e tooltip interativo nos gráficos'
  );

  // Cobertura completa dos componentes de todas as 5 abas no Tema Black
  const requiredTruthBlackSelectors = [
    '#analytics .truth-hero h1',
    '#analytics .truth-hero-badge',
    '#analytics .truth-tabs-bar',
    '#analytics .truth-tab-btn.active',
    '#analytics .truth-filter-bar',
    '#analytics .truth-btn-secondary',
    '#analytics .truth-btn-export',
    '#analytics .truth-kpi-card',
    '#analytics .truth-chart-wrap',
    '#analytics .truth-chart-tooltip',
    '#analytics .truth-scenario-card',
    '#analytics .truth-scenario-warning',
    '#analytics .truth-scenario-metric-tile',
    '#analytics .truth-hero-metric-card',
    '#analytics .truth-grade-tile',
    '#analytics .truth-mc-tile',
    '#analytics .truth-table tbody tr:hover td'
  ];

  for (const selector of requiredTruthBlackSelectors) {
    assert.ok(
      dsCss.includes(`html[data-theme="black"] body[data-theme="black"] ${selector}`),
      `Tema Black deve cobrir ${selector}`
    );
  }

  // Comparativo por Cenário — Método Ouro lado a lado e responsivo
  assert.ok(
    tpCss.includes('.truth-scenarios-grid') && tpCss.includes('grid-template-columns: repeat(2, minmax(0, 1fr))'),
    'Comparativo por cenário deve exibir 2 painéis lado a lado em desktop/widescreen'
  );

  // White Mode preservado
  assert.ok(
    dsCss.includes('html[data-theme="white"] body[data-theme="white"] #analytics .truth-hero'),
    'White Mode do Painel da Verdade deve permanecer preservado'
  );
});

test('Patrimônio (#dashboard): Redesign institucional Tema Black alinhado ao Painel da Verdade e correção de As Duas Verdades', () => {
  const wdCss = fs.readFileSync(path.join(root, 'frontend', 'wealth-dashboard-v2.css'), 'utf8');
  const wdJs = fs.readFileSync(path.join(root, 'frontend', 'wealth-dashboard-v2.js'), 'utf8');
  const rorJs = fs.readFileSync(path.join(root, 'frontend', 'risk-of-ruin.js'), 'utf8');

  assert.ok(
    fs.existsSync(path.join(root, 'assets', 'wealth-black-hero.jpg')),
    'Arte hero institucional assets/wealth-black-hero.jpg deve existir'
  );
  assert.ok(
    dsCss.includes("url('../assets/wealth-black-hero.jpg')"),
    'Tema Black deve integrar wealth-black-hero.jpg no cabeçalho de Patrimônio'
  );

  // Eliminação definitiva do fundo cinza-claro e círculo decorativo de .truth-panel em #dashboard
  assert.ok(
    wdCss.includes('#dashboard .wealth-panel.truth-panel::before') &&
    wdCss.includes('#dashboard .wealth-panel.truth-panel::after'),
    'wealth-dashboard-v2.css deve desativar pseudo-elementos legados de .truth-panel em #dashboard'
  );
  assert.ok(
    dsCss.includes('html[data-theme="black"] body[data-theme="black"] #dashboard .wealth-panel.truth-panel::before') &&
    dsCss.includes('html[data-theme="black"] body[data-theme="black"] #dashboard .wealth-panel.truth-panel::after'),
    'Tema Black deve desativar explicitamente ::before e ::after de .truth-panel em #dashboard'
  );

  // Cobertura completa de todos os blocos da tela Patrimônio no Tema Black
  const requiredWealthBlackSelectors = [
    '#dashboard header.wealth-top-hero',
    '#dashboard .wealth-nav-tabs .tab-btn.active',
    '#dashboard .wealth-kpi.kpi-real-wealth',
    '#dashboard .ror-wealth-summary-card',
    '#dashboard .ror-wealth-kpi.is-primary',
    '#dashboard .ror-wealth-advisory',
    '#dashboard .wealth-chart-container',
    '#dashboard .wealth-chart-tooltip',
    '#dashboard .wealth-panel.truth-panel',
    '#dashboard .truth-item-card',
    '#dashboard .exposure-panel',
    '#dashboard .exposure-policy-card',
    '#dashboard .btn-policy-link',
    '#dashboard .wealth-form',
    '#dashboard .record-item',
    '#dashboard .goal-card'
  ];

  for (const selector of requiredWealthBlackSelectors) {
    assert.ok(
      dsCss.includes(`html[data-theme="black"] body[data-theme="black"] ${selector}`),
      `Tema Black de Patrimônio deve cobrir ${selector}`
    );
  }

  // Tooltips interativos nos gráficos e painel Monte Carlo estruturado
  assert.ok(
    wdJs.includes('wealth-chart-tooltip'),
    'wealth-dashboard-v2.js deve incluir tooltips interativos nos gráficos patrimoniais'
  );
  assert.ok(
    rorJs.includes('ror-wealth-grid') && rorJs.includes('ror-wealth-advisory'),
    'risk-of-ruin.js deve renderizar grade analítica e barra consultiva no resumo patrimonial'
  );
});

test('Qualidade Estatística (#systemquality): Redesign institucional Tema Black, estados vazios e consistência de tendência', () => {
  const sqnCss = fs.readFileSync(path.join(root, 'frontend', 'system-quality-analytics.css'), 'utf8');
  const sqnView = require('./system-quality-analytics');
  const sqnModel = require('./system-quality-analytics-model');

  // Cobertura completa de seletores institucionais do Tema Black em #systemquality
  const requiredSqnBlackSelectors = [
    '#systemquality .sqn-page-hero',
    '#systemquality .card.sqn-filter-toolbar',
    '#systemquality .sqn-filter-btn.active',
    '#systemquality .card.sqn-kpi-hero',
    '#systemquality .sqn-scale-segment.seg-good',
    '#systemquality .sqn-scale-segment.seg-excep',
    '#systemquality .sqn-scale-marker',
    '#systemquality .sqn-dist-mini-metric',
    '#systemquality .sqn-svg-chart-container',
    '#systemquality .sqn-chart-path-line',
    '#systemquality .sqn-chart-tooltip',
    '#systemquality .sqn-empty-state',
    '#systemquality .sqn-chart-trend-pill.trend-insufficient',
    '#systemquality .sqn-chart-trend-pill.trend-forming',
    '#systemquality .sqn-pedagogical-body code'
  ];

  for (const selector of requiredSqnBlackSelectors) {
    assert.ok(
      dsCss.includes(`html[data-theme="black"] body[data-theme="black"] ${selector}`),
      `Tema Black de Qualidade Estatística deve cobrir ${selector}`
    );
  }

  // Paridade semântica de White Mode preservada
  assert.ok(
    dsCss.includes('html[data-theme="white"] body[data-theme="white"] #systemquality .sqn-scale-segment.seg-good'),
    'White Mode deve restaurar cores semânticas da régua Van Tharp em #systemquality'
  );

  // Layout responsivo 2 colunas em widescreen/ultrawide e estados vazios compactos
  assert.ok(
    sqnCss.includes('#systemquality .sqn-charts-grid') && sqnCss.includes('#systemquality .sqn-empty-state'),
    'system-quality-analytics.css deve definir grade responsiva de gráficos e estados vazios institucionais'
  );

  // Consistência de status com 0 trades: não deve afirmar "Estável" sem amostra elegível
  const emptyReport = sqnModel.calculateSystemQualityAnalytics([]);
  const emptyHtml = sqnView.generateSystemQualityPageHtml(emptyReport, 'all');
  assert.ok(
    emptyHtml.includes('Dados insuficientes') && emptyHtml.includes('trend-insufficient'),
    'Com 0 trades, a interface deve indicar Dados insuficientes em vez de tendência Estável'
  );
  assert.ok(
    !emptyHtml.includes('Tendência do SQN: <strong>Estável</strong>'),
    'Com 0 trades, a interface não deve exibir Tendência do SQN: Estável'
  );
  assert.ok(
    emptyHtml.includes('sqn-empty-state') && emptyHtml.includes('Aguardando dados'),
    'Com 0 trades, histograma e Rolling SQN devem usar o padrão institucional de estado vazio'
  );

  // Com amostra preliminar (5 trades < 11), deve sinalizar histórico em formação
  const smallReport = sqnModel.calculateSystemQualityAnalytics([2.0, -1.0, 1.5, -1.0, 2.2]);
  const smallHtml = sqnView.generateSystemQualityPageHtml(smallReport, 'all');
  assert.ok(
    smallHtml.includes('Histórico em formação') && smallHtml.includes('trend-forming'),
    'Com menos de 11 trades (evolution.length < 10), tendência deve indicar Histórico em formação'
  );
});

test('Anatomia dos Trades (#tradeanatomy): Redesign institucional Tema Black, grade 5x2, DNA comparativo e White Mode', () => {
  const taCss = fs.readFileSync(path.join(root, 'frontend', 'trade-anatomy.css'), 'utf8');
  const taJs = fs.readFileSync(path.join(root, 'frontend', 'trade-anatomy.js'), 'utf8');

  const requiredTaBlackSelectors = [
    '#tradeanatomy .ta-hero',
    '#tradeanatomy .ta-filterbar',
    '#tradeanatomy .ta-summary',
    '#tradeanatomy .ta-trade-card',
    '#tradeanatomy .ta-trade-card.winner .ta-result strong',
    '#tradeanatomy .ta-trade-card.loser .ta-result strong',
    '#tradeanatomy .ta-trigger-card',
    '#tradeanatomy .ta-dna-bar.winner i.ta-dna-track em',
    '#tradeanatomy .ta-dna-bar.loser i.ta-dna-track em',
    '#tradeanatomy .ta-insight-grid article.win',
    '#tradeanatomy .ta-insight-grid article.loss',
    '#tradeanatomy .ta-empty-state',
    '#tradeanatomy .ta-drawer'
  ];

  for (const selector of requiredTaBlackSelectors) {
    assert.ok(
      dsCss.includes(`html[data-theme="black"] body[data-theme="black"] ${selector}`),
      `Tema Black de Anatomia dos Trades deve cobrir ${selector}`
    );
  }

  // Grade 5×2 responsiva substituindo rolagem horizontal nos rankings
  assert.ok(
    taCss.includes('#tradeanatomy .ta-card-rail.has-items') &&
    taCss.includes('grid-template-columns: repeat(5, minmax(0, 1fr))'),
    'Rankings Top 10 devem usar grade 5×2 responsiva sem rolagem horizontal no desktop'
  );

  // Barra de 6 filtros + Atualizar
  assert.ok(
    taCss.includes('grid-template-columns: repeat(6, minmax(120px, 1fr)) auto'),
    'Barra de filtros deve acomodar os 6 seletores + Atualizar alinhados'
  );

  // Paridade semântica do White Mode preservada
  assert.ok(
    dsCss.includes('html[data-theme="white"] body[data-theme="white"] #tradeanatomy .ta-dna-bar.winner i.ta-dna-track em'),
    'White Mode deve restaurar cores semânticas das barras de DNA em #tradeanatomy'
  );

  // Preservação da regra de não injetar SQN em Anatomia dos Trades
  assert.ok(!taJs.includes("summaryMetric('SQN'"), 'trade-anatomy.js não deve injetar métrica SQN');

  // Substituição definitiva do drawer lateral pelo Trade Analysis Workspace (~90vw × 90vh)
  assert.ok(
    taJs.includes('ta-ws-modal') &&
    taJs.includes('data-ta-nav="prev"') &&
    taJs.includes('data-ta-nav="next"') &&
    taJs.includes('data-ta-zoom="in"') &&
    taJs.includes('data-ta-photo-compare') &&
    taJs.includes('Contexto de Mercado') &&
    taJs.includes('Características Técnicas') &&
    taJs.includes('Execução') &&
    taJs.includes('Resultado'),
    'trade-anatomy.js deve implementar o Trade Analysis Workspace com navegação no ranking, zoom, comparação de fotos e 4 grupos contextuais'
  );
  assert.ok(
    taCss.includes('#tradeanatomy .ta-ws-modal') &&
    taCss.includes('width: min(92vw, 2320px)') &&
    taCss.includes('height: min(90vh, 1040px)'),
    'trade-anatomy.css deve dimensionar o Trade Analysis Workspace em ~90% da tela centralizado'
  );
  assert.ok(
    dsCss.includes('html[data-theme="black"] body[data-theme="black"] #tradeanatomy .ta-ws-modal') &&
    dsCss.includes('html[data-theme="white"] body[data-theme="white"] #tradeanatomy .ta-ws-modal'),
    'ninja-design-system.css deve estilizar o Trade Analysis Workspace em Black Mode e White Mode'
  );
});

test('Posições Encerradas (#closedpositions): Reutilização direta do Trade Analysis Workspace compartilhado sem duplicação', () => {
  const cpdJs = fs.readFileSync(path.join(root, 'frontend', 'closed-positions-dashboard.js'), 'utf8');
  const cpdCss = fs.readFileSync(path.join(root, 'frontend', 'closed-positions-dashboard.css'), 'utf8');
  const taJs = fs.readFileSync(path.join(root, 'frontend', 'trade-anatomy.js'), 'utf8');

  // Portal compartilhado montado no body e API compartilhada
  assert.ok(
    taJs.includes('tradeAnalysisWorkspaceHost') &&
    taJs.includes('window.TradeAnalysisWorkspace = sharedWorkspaceApi') &&
    taJs.includes('openFromList: openWorkspaceSession'),
    'trade-anatomy.js deve expor o componente compartilhado TradeAnalysisWorkspace com portal global'
  );

  // Posições Encerradas reutiliza diretamente o workspace compartilhado (sem modal paralelo)
  assert.ok(
    cpdJs.includes('root.TradeAnalysisWorkspace') &&
    cpdJs.includes("itemTerm: 'Operação'") &&
    cpdJs.includes('data-cpd-xray') &&
    cpdJs.includes('data-cpd-journal') &&
    cpdJs.includes('openJournalForTradeReview'),
    'closed-positions-dashboard.js deve abrir o TradeAnalysisWorkspace compartilhado respeitando a listagem atual e preservando Revisar no Diário'
  );

  // Cobertura de estilo do portal compartilhado nos dois temas
  assert.ok(
    dsCss.includes('#tradeAnalysisWorkspaceHost .ta-ws-modal') &&
    cpdCss.includes('.cpd-xray-btn') &&
    cpdCss.includes('.cpd-actions-cell'),
    'Portal compartilhado e botão Raio-X em Posições Encerradas devem ter estilização dedicada para Black e White Mode'
  );
});
