const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  PILLARS,
  COMMANDMENTS,
  HIGHLIGHT_OBJECTIVE,
  toggleCommandmentStudied,
  loadStudiedSet,
  getProgressStats,
  renderCommandmentModalHtml,
  renderTraderCommandments
} = require('./trader-commandments.js');
const { NavigationSystemModel, MODULES } = require('./navigation-system-model.js');

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

test('Os Mandamentos do Trader: tela registrada no menu Treinamento (navigation-system-model, sidebar-navigation e index.html)', () => {
  const mod = MODULES.find(m => m.id === 'commandments');
  assert.ok(mod);
  assert.equal(mod.category, 'training-recovery');
  assert.equal(mod.label, 'Os Mandamentos do Trader');

  const nav = new NavigationSystemModel();
  assert.equal(nav.validateIntegrity().isValid, true);

  const sidebarJs = fs.readFileSync(path.join(__dirname, 'sidebar-navigation.js'), 'utf8');
  assert.ok(sidebarJs.includes("id: 'commandments'"));

  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('<section class="page" id="commandments"'));
  assert.ok(indexHtml.includes('trader-commandments.css'));
  assert.ok(indexHtml.includes('trader-commandments.js'));
  assert.ok(indexHtml.includes('renderTraderCommandments'));
});

test('Os Mandamentos do Trader: 4 pilares fotográficos e 12 mandamentos simplificados na visão principal', () => {
  assert.equal(PILLARS.length, 4);
  PILLARS.forEach((p) => {
    assert.ok(p.image && p.image.startsWith('assets/commandments/pillar-'), `Pilar ${p.number} deve ter imagem própria`);
  });

  assert.equal(COMMANDMENTS.length, 12);
  const container = { innerHTML: '' };
  renderTraderCommandments(container, { activePillarId: 'all', studiedSet: new Set(['01', '02']) });
  const html = container.innerHTML;

  // Hero enxuto sem as 3 etiquetas técnicas
  assert.ok(!html.includes('cmd-hero-pillars'), 'Etiquetas técnicas devem ser removidas do Hero');
  assert.ok(html.includes('02 / 12'), 'Evolução compacta exibindo mandamentos estudados / 12');
  assert.ok(html.includes('LEITURA DE MERCADO'));
  assert.ok(html.includes('EXECUÇÃO'));
  assert.ok(html.includes('PROTEÇÃO'));
  assert.ok(html.includes('MENTALIDADE'));
  assert.ok(html.includes('pillar-01-reading.jpg'));
  assert.ok(html.includes('pillar-02-execution.jpg'));
  assert.ok(html.includes('pillar-03-protection.jpg'));
  assert.ok(html.includes('pillar-04-mindset.jpg'));
  assert.ok(html.includes('cmd-visual-card'));
  assert.ok(html.includes(HIGHLIGHT_OBJECTIVE.headline));
});

test('Os Mandamentos do Trader: modal detalhado exibe arte do pilar, conteúdo completo e navegação', () => {
  const modal02 = renderCommandmentModalHtml('02', new Set(['02']));
  assert.ok(modal02.includes('pillar-01-reading.jpg'));
  assert.ok(modal02.includes('ESTRUTURA DA TENDÊNCIA'));
  assert.ok(modal02.includes('SMA 7'));
  assert.ok(modal02.includes('SMA 200'));
  assert.ok(modal02.includes('SMA 200 precisa estar SUBINDO'));
  assert.ok(modal02.includes('Estocástico Lento (8)'));
  assert.ok(!/\bEMA\b/i.test(modal02), 'Não deve utilizar EMA');
  assert.ok(modal02.includes('02 / 12'));

  const modal05 = renderCommandmentModalHtml('05', new Set());
  assert.ok(modal05.includes('500 negócios'));
  assert.ok(modal05.includes('pillar-02-execution.jpg'));

  const modal10 = renderCommandmentModalHtml('10', new Set());
  assert.ok(modal10.includes('ATR(21)'));
  assert.ok(modal10.includes('pillar-03-protection.jpg'));
});

test('Os Mandamentos do Trader: acompanhamento de estudo persiste, alterna e nunca marca automaticamente', () => {
  const store = createMemoryStorage();
  assert.equal(loadStudiedSet(store).size, 0);

  ['01', '02', '05', '07', '08', '09', '11', '12'].forEach(n => toggleCommandmentStudied(n, store));
  const stats = getProgressStats(loadStudiedSet(store));
  assert.equal(stats.studiedLabel, '08');
  assert.equal(stats.totalLabel, '12');

  toggleCommandmentStudied('05', store);
  assert.equal(getProgressStats(loadStudiedSet(store)).studiedCount, 7);
});

test('Os Mandamentos do Trader: CSS usa imagens cinematográficas Black/White sem fetch externo', () => {
  const css = fs.readFileSync(path.join(__dirname, 'trader-commandments.css'), 'utf8');
  assert.ok(css.includes('commandments-hero-wide-black.jpg'));
  assert.ok(css.includes('commandments-hero-wide-white.jpg'));
  assert.ok(css.includes('data-theme="black"'));
  assert.ok(css.includes('data-theme="white"'));

  const js = fs.readFileSync(path.join(__dirname, 'trader-commandments.js'), 'utf8');
  assert.ok(!js.includes('fetch('));
});
