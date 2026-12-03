const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { COMMANDMENTS, HIGHLIGHT_OBJECTIVE, renderTraderCommandments } = require('./trader-commandments.js');
const { NavigationSystemModel, MODULES } = require('./navigation-system-model.js');

test('Os Mandamentos do Trader: tela registrada no menu Treinamento (navigation-system-model, sidebar-navigation e index.html)', () => {
  const mod = MODULES.find(m => m.id === 'commandments');
  assert.ok(mod, 'Módulo commandments deve existir em MODULES');
  assert.equal(mod.category, 'training-recovery', 'Deve pertencer à categoria training-recovery (Treinamento)');
  assert.equal(mod.label, 'Os Mandamentos do Trader');

  const nav = new NavigationSystemModel();
  assert.equal(nav.validateIntegrity().isValid, true);

  const sidebarJs = fs.readFileSync(path.join(__dirname, 'sidebar-navigation.js'), 'utf8');
  assert.ok(sidebarJs.includes("id: 'commandments'"), 'sidebar-navigation.js deve registrar commandments');
  assert.ok(sidebarJs.includes("title: 'Os Mandamentos do Trader'"), 'sidebar-navigation.js deve exibir título oficial');

  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('<section class="page" id="commandments"'), 'index.html deve conter section#commandments');
  assert.ok(indexHtml.includes('trader-commandments.css'), 'index.html deve carregar trader-commandments.css');
  assert.ok(indexHtml.includes('trader-commandments.js'), 'index.html deve carregar trader-commandments.js');
  assert.ok(indexHtml.includes('renderTraderCommandments'), 'index.html go() deve chamar renderTraderCommandments');
});

test('Os Mandamentos do Trader: possui exatamente 12 mandamentos na ordem oficial e indicadores corretos', () => {
  assert.equal(COMMANDMENTS.length, 12, 'Deve conter exatamente 12 mandamentos');

  const expectedTitles = [
    ['01', 'TIME FRAME DIÁRIO'],
    ['02', 'ESTRUTURA DA TENDÊNCIA'],
    ['03', 'FORÇA RELATIVA'],
    ['04', 'VOLATILIDADE CONTROLADA'],
    ['05', 'LIQUIDEZ'],
    ['06', 'PRICE ACTION'],
    ['07', 'GATILHO DE ENTRADA'],
    ['08', 'GESTÃO DE RISCO'],
    ['09', 'POSICIONAMENTO E PORTFÓLIO'],
    ['10', 'GESTÃO DA POSIÇÃO'],
    ['11', 'CONTEXTO DE MERCADO'],
    ['12', 'DISCIPLINA E CONSISTÊNCIA']
  ];

  expectedTitles.forEach(([num, title], idx) => {
    assert.equal(COMMANDMENTS[idx].number, num, `Posição ${idx} deve ter número ${num}`);
    assert.equal(COMMANDMENTS[idx].title, title, `Mandamento ${num} deve ter título "${title}"`);
  });

  // Renderização e validação de conteúdo
  const container = { innerHTML: '' };
  renderTraderCommandments(container);
  const html = container.innerHTML;

  assert.ok(html.includes('SMA 7'), 'Deve conter SMA 7');
  assert.ok(html.includes('SMA 200'), 'Deve conter SMA 200');
  assert.ok(html.includes('Estocástico Lento (8)'), 'Deve conter Estocástico Lento (8)');
  assert.ok(!/\bEMA\b/i.test(html), 'Não deve utilizar EMA (apenas SMA 7 e SMA 200)');

  // Pilares visuais destacados: Gráfico Diário e SMA 200 ascendente
  assert.ok(html.includes('cmd-card--pillar'), 'Pilares centrais devem ter destaque visual');
  assert.ok(html.includes('cmd-card-head') && html.includes('cmd-card-body'), 'Cards devem separar cabeçalho Health Green e corpo Pigeon Light');
  assert.ok(html.includes('cmd-sma200-callout'), 'Regra fundamental da SMA 200 subindo deve ter destaque próprio');
  assert.ok(html.includes('SMA 200 precisa estar SUBINDO'), 'Deve destacar exigência de SMA 200 subindo');
  assert.ok(html.includes('SMA 200 Ascendente (Subindo)'), 'Deve exibir chip de SMA 200 ascendente no hero');
  assert.ok(html.includes('500 negócios'), 'Deve exigir 500 negócios de liquidez mínima');
  assert.ok(html.includes('ATR(21)'), 'Deve referenciar ATR(21)');

  // Destaque principal
  assert.equal(HIGHLIGHT_OBJECTIVE.headline, 'O OBJETIVO NÃO É OPERAR MAIS. É OPERAR MELHOR.');
  assert.ok(html.includes('O OBJETIVO NÃO É OPERAR MAIS. É OPERAR MELHOR.'));
  assert.ok(html.includes('Operar ativos líderes, em tendências consistentes, com estrutura sólida, força relativa, volatilidade controlada e risco calculado.'));
});

test('Os Mandamentos do Trader: CSS responsivo e compatível com temas sem dependências externas', () => {
  const css = fs.readFileSync(path.join(__dirname, 'trader-commandments.css'), 'utf8');
  assert.ok(css.includes('repeat(4, minmax(0, 1fr))'), 'Grid desktop 4 colunas');
  assert.ok(css.includes('@media (max-width: 1260px)'), 'Breakpoint tablet/notebook 2 colunas');
  assert.ok(css.includes('@media (max-width: 600px)'), 'Breakpoint mobile 1 coluna');
  assert.ok(css.includes('courage-hero-landscape.jpg'), 'Hero utiliza imagem temática de montanha/horizonte do projeto');
  assert.ok(css.includes('body[data-theme="gold"]'), 'Suporte ao tema Gold');
  assert.ok(css.includes('body[data-theme="pigeon"]'), 'Suporte ao tema Pigeon Light');

  const js = fs.readFileSync(path.join(__dirname, 'trader-commandments.js'), 'utf8');
  assert.ok(!js.includes('fetch('), 'Conteúdo institucional estático não deve depender de fetch externo');
});
