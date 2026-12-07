const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
const ciCss = fs.readFileSync(path.join(__dirname, 'capital-intelligence.css'), 'utf8');
const ciJs = fs.readFileSync(path.join(__dirname, 'capital-intelligence.js'), 'utf8');
const { NavigationSystemModel } = require('./navigation-system-model.js');
const CapitalIntelligenceModel = require('./capital-intelligence-model.js');

test('CapitalIntelligenceHub: módulo devidamente registrado no NavigationSystemModel sob Inteligência de Mercado', () => {
  const model = new NavigationSystemModel();
  const tree = model.getNavigationTree();

  const intelCat = tree.categories.find(c => c.id === 'market-intelligence');
  assert.ok(intelCat, 'Categoria market-intelligence deve existir');

  const ciItem = intelCat.items.find(i => i.id === 'capitalintelligence');
  assert.ok(ciItem, 'capitalintelligence deve estar presente em Inteligência de Mercado');
  assert.equal(ciItem.page, 'capitalintelligence');
  assert.equal(ciItem.label, 'Visão Sistêmica');

  const integrity = model.validateIntegrity(tree);
  assert.equal(integrity.isValid, true);
});

test('CapitalIntelligenceHub: index.html contém seção, títulos, estilos e scripts integrados', () => {
  assert.ok(indexHtml.includes('id="capitalintelligence"'), 'Section capitalintelligence obrigatória');
  assert.ok(indexHtml.includes('id="capitalIntelligenceRoot"'), 'Container capitalIntelligenceRoot obrigatório');
  assert.ok(indexHtml.includes("titles.capitalintelligence='Visão Sistêmica'"), 'Título registrado');
  assert.ok(indexHtml.includes('data-page="capitalintelligence"'), 'Botão na sidebar');
  assert.ok(indexHtml.includes('frontend/capital-intelligence.css'), 'Stylesheet link presente');
  assert.ok(indexHtml.includes('frontend/capital-intelligence-model.js'), 'Model script presente');
  assert.ok(indexHtml.includes('frontend/capital-intelligence.js'), 'Controller script presente');
  assert.ok(
    indexHtml.includes("id==='capitalintelligence'") && indexHtml.includes('CapitalIntelligenceHub'),
    'Função go() deve renderizar CapitalIntelligenceHub'
  );
});

test('CapitalIntelligence Art Direction: águia panorâmica integrada ao fundo e ausência total de tigre', () => {
  const eaglePath = path.join(repoRoot, 'assets', 'capital-intelligence', 'eagle-horizon-backdrop.jpg');
  assert.ok(fs.existsSync(eaglePath), 'Artwork da águia deve existir em assets/capital-intelligence/eagle-horizon-backdrop.jpg');
  assert.ok(fs.statSync(eaglePath).size > 20000, 'Artwork da águia deve ser imagem de alta qualidade');

  const manualCoverPath = path.join(repoRoot, 'assets', 'manual-knowledge', 'capitalintelligence.jpg');
  assert.ok(fs.existsSync(manualCoverPath), 'Capa conceitual do manual deve existir');

  assert.ok(ciCss.includes('eagle-horizon-backdrop.jpg'), 'CSS deve integrar a arte da águia ao fundo');
  assert.ok(ciJs.includes('ci-eagle-backdrop'), 'HTML da tela deve incluir camada de fundo da águia');

  // Regra expressa: não usar tigre
  assert.equal(/\btigre\b|\btiger\b/i.test(ciJs), false, 'Controller não deve conter referências a tigre');
  assert.equal(/\btigre\b|\btiger\b/i.test(ciCss.replace(/\/\*[\s\S]*?\*\//g, '')), false, 'Regras CSS não devem referenciar tigre');
});

test('CapitalIntelligence Art Direction: dados diários isolados em faixa secundária compacta no rodapé e alocação clicável abre modal', () => {
  // Faixa secundária de 1 pregão no rodapé
  assert.ok(ciJs.includes('ci-daily-footer-strip'), 'Deve renderizar faixa secundária de rodapé para pregão diário');
  assert.ok(ciJs.includes('Pregão diário (1D · secundário)'), 'Faixa de rodapé deve identificar caráter secundário');
  assert.ok(ciCss.includes('.ci-daily-footer-strip'), 'Estilo dedicado para a faixa secundária de rodapé');

  // Painel resumido clicável de sugestão de alocação -> modal detalhado
  assert.ok(ciJs.includes('ciAllocationSummaryBtn'), 'Painel resumido clicável de sugestão de alocação obrigatório');
  assert.ok(ciJs.includes('openAllocationModal'), 'Clique no painel resumido deve abrir modal de análise detalhada');
  assert.ok(ciJs.includes('ciAllocationModal'), 'Modal de análise detalhada de alocação obrigatório');

  // Paleta premium (esmeralda, dourado, azul, roxo) e responsividade
  assert.ok(ciCss.includes('--ci-emerald'), 'Token esmeralda presente');
  assert.ok(ciCss.includes('--ci-gold'), 'Token dourado presente');
  assert.ok(ciCss.includes('--ci-sapphire'), 'Token azul presente');
  assert.ok(ciCss.includes('--ci-amethyst'), 'Token roxo presente');
  assert.ok(ciCss.includes('@media (max-width: 1380px)'), 'Breakpoint notebook presente');
  assert.ok(ciCss.includes('@media (max-width: 1080px)'), 'Breakpoint tablet/médio presente');
});

test('CapitalIntelligenceHub: modelo entrega resumo macro, eventos, insights e faixa diária de forma consistente', () => {
  const model = new CapitalIntelligenceModel();

  const macro = model.getMacroScenarioSummary();
  assert.equal(macro.length, 3, 'Resumo macro deve conter Brasil, EUA e Ouro/Proteção');

  const insights = model.generateInsights();
  assert.ok(insights.length >= 4);
  insights.forEach(item => {
    assert.ok(item.title && item.diagnostic && item.portfolioImpact);
    assert.ok(model.getNodeById(item.nodeId), `Insight ${item.id} deve apontar para uma esfera válida`);
  });

  const events = model.getUpcomingEvents();
  assert.ok(events.length >= 3);

  const tape = model.getDailyTapeItems();
  assert.ok(tape.length >= 5);
});

test('CapitalIntelligenceHub: isolamento de visibilidade para não vazar sobre Atualização Diária e outras telas', () => {
  // 1. Em capital-intelligence.css, não pode haver '#capitalintelligence {' com display: flex sem .active
  assert.equal(
    /#capitalintelligence\s*\{[^}]*display:\s*flex/i.test(ciCss),
    false,
    'capital-intelligence.css não deve aplicar display: flex ao seletor #capitalintelligence desacompanhado de .active'
  );
  assert.ok(
    ciCss.includes('#capitalintelligence:not(.active)'),
    'capital-intelligence.css deve conter a regra de blindagem #capitalintelligence:not(.active)'
  );

  // 2. Em index.html, a seção só pode ser display: flex quando .active e deve conter o guard :not(.active)
  assert.ok(
    indexHtml.includes('#capitalintelligence:not(.active){display:none!important}'),
    'index.html deve conter a regra de blindagem #capitalintelligence:not(.active)'
  );
  assert.equal(
    /#capitalintelligence\.page\.active,#capitalintelligence\{display:flex/i.test(indexHtml),
    false,
    'index.html não deve conter #capitalintelligence incondicional com display: flex'
  );
});
