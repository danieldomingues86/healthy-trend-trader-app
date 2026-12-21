const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const repoRoot = path.join(__dirname, '..');
const Model = require('./mental-biases-model.js');
const History = require('./browser-history-navigation-model.js');
const indexHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
const eiJs = fs.readFileSync(path.join(__dirname, 'emotional-intelligence.js'), 'utf8');
const uiJs = fs.readFileSync(path.join(__dirname, 'mental-biases.js'), 'utf8');
const navModelJs = fs.readFileSync(path.join(__dirname, 'navigation-system-model.js'), 'utf8');
const sidebarJs = fs.readFileSync(path.join(__dirname, 'sidebar-navigation.js'), 'utf8');
const mindsetHubJs = fs.readFileSync(path.join(__dirname, 'mindset-hub.js'), 'utf8');

test('acervo: 19 conteúdos migrados (6 vieses, 6 emoções, 7 armadilhas) em 4 categorias não vazias', () => {
  assert.equal(Model.ITEMS.length, 19);
  const c = Model.getCounts({});
  assert.deepEqual(c.byKind, { bias: 6, emotion: 6, trap: 7 });
  assert.deepEqual(c.byCategory, { 'fear-anxiety': 5, 'impulsivity-reaction': 8, 'judgment-biases': 4, 'outcome-traps': 2 });
  assert.equal(new Set(Model.ITEMS.map((i) => i.id)).size, 19);
  assert.equal(new Set(Model.ITEMS.map((i) => i.legacyId)).size, 19);
  for (const item of Model.ITEMS) {
    assert.ok(item.explanation && item.prevention.length > 0, item.id);
  }
});

test('domínio: nenhuma menção a Grade A+ nem a EMAs/MM20 descontinuadas', () => {
  const blob = JSON.stringify(Model.ITEMS);
  assert.doesNotMatch(blob, /A\+/);
  assert.doesNotMatch(blob, /MM20|MM50|EMA/);
});

test('lacunas documentadas ficam separadas do acervo (sem conteúdo inventado)', () => {
  assert.equal(Model.DOCUMENTED_GAPS.length, 7);
  const names = Model.ITEMS.map((i) => Model.normalizeText(i.name));
  for (const gap of Model.DOCUMENTED_GAPS) {
    assert.ok(!names.includes(Model.normalizeText(gap.term)));
  }
});

test('busca PT/EN insensível a acentos', () => {
  const ids = (q) => Model.filterItems({ query: q }).map((i) => i.id);
  assert.ok(ids('FOMO').includes('bias-fomo'));
  assert.ok(ids('fear of missing out').includes('bias-fomo'));
  assert.ok(ids('medo de ficar de fora').includes('bias-fomo'));
  assert.ok(ids('vinganca').includes('bias-revenge-trading'));
  assert.ok(ids('revenge').includes('bias-revenge-trading'));
  assert.ok(ids('loss aversion').includes('bias-loss-aversion'));
  assert.ok(ids('recência').includes('bias-recency-bias'));
  assert.equal(ids('xyz-inexistente').length, 0);
});

test('deep links legados resolvem para o filtro correto', () => {
  assert.equal(Model.resolveInitialFilter('biases').kind, 'bias');
  assert.equal(Model.resolveInitialFilter('emotions').kind, 'emotion');
  assert.equal(Model.resolveInitialFilter('behaviors').kind, 'trap');
  assert.equal(Model.resolveInitialFilter('fear-anxiety').category, 'fear-anxiety');
  assert.equal(Model.resolveInitialFilter('fomo').focusItemId, 'bias-fomo');
  assert.equal(History.canonicalPageId('vieses'), 'mentalbiases');
  assert.equal(History.canonicalPageId('biases'), 'mentalbiases');
  assert.equal(History.parseHash('#mentalbiases').pageId, 'mentalbiases');
});

test('favoritos e revisados persistem e descartam ids inválidos', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  let s = Model.loadUserState(storage);
  s.favorites = Model.toggleListEntry(s.favorites, 'bias-fomo');
  s.studied = Model.toggleListEntry(s.studied, 'emotion-medo');
  s.studied = Model.toggleListEntry(s.studied, 'inexistente');
  Model.saveUserState(storage, s);
  const r = Model.loadUserState(storage);
  assert.deepEqual(r.favorites, ['bias-fomo']);
  assert.deepEqual(r.studied, ['emotion-medo']);
  assert.ok(store.has(Model.STORAGE_KEY));
});

test('migração sem duplicação: Psicologia do Trader não contém mais os guias antigos', () => {
  assert.doesNotMatch(eiJs, /emotionsList|biasesList|behaviorsList/);
  assert.doesNotMatch(eiJs, /renderEmotionsGuide|renderBiasesGuide|renderBehaviorsGuide/);
  assert.match(eiJs, /MIGRATED_PSYCHOLOGY_TABS = \['emotions', 'biases', 'behaviors'\]/);
  assert.match(eiJs, /window\.openMentalBiases\(tab\)/);
  assert.match(eiJs, /go\('mentalbiases'\)/);
  // Funcionalidades preservadas
  assert.match(eiJs, /healthyTrendSelfCommitment/);
  assert.match(eiJs, /renderHabitsGuide|renderMindsetSuccessGuide/);
  assert.match(mindsetHubJs, /moduleId === 'psychology' && \(param === 'biases' \|\| param === 'emotions' \|\| param === 'behaviors'\)/);
});

test('integração: página, rotas, menu, breadcrumbs e planos registrados', () => {
  assert.match(indexHtml, /<section class="page" id="mentalbiases"[^>]*><div id="mentalBiasesRoot"><\/div><\/section>/);
  assert.match(indexHtml, /frontend\/mental-biases\.css/);
  assert.match(indexHtml, /<script src="frontend\/mental-biases-model\.js(\?[^"]*)?"><\/script>\s*<script src="frontend\/mental-biases\.js(\?[^"]*)?"><\/script>/);
  assert.match(indexHtml, /mentalbiases:'Vieses & Armadilhas Mentais'/);
  assert.match(indexHtml, /professionalPages\.add\('mentalbiases'\)/);
  assert.match(navModelJs, /id: 'mentalbiases'/);
  assert.match(sidebarJs, /mindsetSubPages = new Set\(\[[^\]]*'mentalbiases'/);
});

test('UI: renderiza 19 cards em WHITE e BLACK com Velho Sábio, Em Destaque, catálogo visual e banner final', () => {
  let theme = 'white';
  const root = { innerHTML: '', addEventListener() {}, querySelector: () => null };
  const doc = {
    documentElement: { getAttribute: (n) => (n === 'data-theme' ? theme : null), dataset: {} },
    body: { getAttribute: () => null, dataset: {} },
    getElementById: (id) => (id === 'mentalBiasesRoot' ? root : null),
    querySelector: () => null
  };
  const win = { MentalBiasesModel: Model, addEventListener() {}, document: doc };
  const sandbox = { window: win, document: doc, localStorage: { getItem: () => null, setItem() {} } };
  vm.runInNewContext(uiJs, sandbox);
  win.renderMentalBiases('all');
  const white = root.innerHTML;
  assert.equal((white.match(/data-mb-item="/g) || []).length, 19);
  assert.match(white, /src="assets\/mental-biases\/hero-sage\.jpg"/);
  assert.match(white, /src="assets\/mental-biases\/banner-brain\.jpg"/);
  assert.match(white, /src="assets\/mental-biases\/banner-chart\.jpg"/);
  assert.match(white, /Vieses &amp; <em>Armadilhas Mentais<\/em>/);
  assert.match(white, /Em Destaque/);
  assert.match(white, /Todos os Vieses e Armadilhas/);
  assert.match(white, /Consciência é <em>Vantagem Competitiva<\/em>/);
  assert.match(white, /Reconheça/);
  assert.match(white, /Entenda/);
  assert.match(white, /Aplique/);
  assert.match(white, /Evolua sua/);
  assert.equal((white.match(/class="mb-featured-card"/g) || []).length, 3);
  assert.match(white, /data-mb-theme="white"/);

  theme = 'black';
  win.renderMentalBiases();
  const black = root.innerHTML;
  assert.match(black, /data-mb-theme="black"/);
  assert.equal((black.match(/data-mb-item="/g) || []).length, 19);
  assert.equal(white.replace(/"white"/g, '"T"'), black.replace(/"black"/g, '"T"'));

  // Deep link abre o modal de detalhamento com conteúdo preservado
  win.renderMentalBiases('fomo');
  assert.match(root.innerHTML, /role="dialog"/);
  assert.match(root.innerHTML, /Nunca comprar após 3 candles de alta/);
});

test('assets: artes Luz/Sombra e capa do manual existem', () => {
  for (const rel of ['assets/mindset/cards/biases-black.jpg', 'assets/mindset/cards/biases-white.jpg', 'assets/manual-knowledge/mentalbiases.jpg']) {
    assert.ok(fs.statSync(path.join(repoRoot, rel)).size > 20000, rel);
  }
});
