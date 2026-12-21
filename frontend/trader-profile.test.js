const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const repoRoot = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
const tpCss = fs.readFileSync(path.join(__dirname, 'trader-profile.css'), 'utf8');
const tpJs = fs.readFileSync(path.join(__dirname, 'trader-profile.js'), 'utf8');

function createDomSandbox(initialTheme = 'white') {
  let theme = initialTheme;
  const listeners = {};
  const imgs = [];
  let shellTheme = '';
  let formQuestions = [];
  const storageMap = new Map();

  function makeEl(tag) {
    return {
      tagName: tag,
      className: '',
      textContent: '',
      innerHTML: '',
      children: [],
      attrs: {},
      classList: {
        _set: new Set(),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        contains(c) { return this._set.has(c); }
      },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
      addEventListener() {},
      append(...nodes) { this.children.push(...nodes); },
      querySelectorAll() { return []; }
    };
  }

  const questionsListEl = makeEl('div');
  const rootEl = {
    _html: '',
    set innerHTML(val) {
      this._html = val;
      questionsListEl.children = [];
      imgs.length = 0;
      const m = val.match(/class="tp-shell"[^>]*data-tp-theme="([^"]+)"/);
      shellTheme = m ? m[1] : '';
      const imgRe = /<img[^>]*data-tp-art="([^"]+)"[^>]*>/g;
      let match;
      while ((match = imgRe.exec(val)) !== null) {
        const srcMatch = match[0].match(/\bsrc="([^"]+)"/);
        const attrs = { 'data-tp-art': match[1], src: srcMatch ? srcMatch[1] : '' };
        imgs.push({
          getAttribute: (k) => attrs[k] ?? null,
          setAttribute: (k, v) => { attrs[k] = String(v); }
        });
      }
    },
    get innerHTML() { return this._html; },
    querySelector(sel) {
      if (sel === '#traderProfileQuestionsList') return questionsListEl;
      return null;
    }
  };

  const shellNode = {
    setAttribute(k, v) { if (k === 'data-tp-theme') shellTheme = String(v); },
    getAttribute(k) { return k === 'data-tp-theme' ? shellTheme : null; }
  };

  const doc = {
    documentElement: { dataset: {}, getAttribute: (k) => (k === 'data-theme' ? theme : null) },
    body: { dataset: {}, getAttribute: (k) => (k === 'data-theme' ? theme : null) },
    getElementById: (id) => (id === 'traderprofile' ? rootEl : null),
    querySelector: (sel) => (sel === '#traderprofile .tp-shell' ? shellNode : null),
    querySelectorAll: (sel) => (sel === '#traderprofile [data-tp-art]' ? imgs : []),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeValue: t })
  };

  const sandbox = {
    window: null,
    document: doc,
    localStorage: {
      getItem: (k) => (k === 'healthy-trend-theme' ? theme : storageMap.get(k) ?? null),
      setItem: (k, v) => storageMap.set(k, String(v))
    },
    healthyTrendWorkspace: {
      storage: {
        getItem: (k) => storageMap.get(k) ?? null,
        setItem: (k, v) => storageMap.set(k, String(v))
      }
    },
    addEventListener(type, fn) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(fn);
    }
  };
  sandbox.window = sandbox;
  vm.runInNewContext(tpJs, sandbox);

  return {
    sandbox,
    rootEl,
    questionsListEl,
    imgs,
    getShellTheme: () => shellTheme,
    setTheme(next) {
      theme = next;
      (listeners['healthyTrend:themeChange'] || []).forEach((fn) => fn({ detail: { theme: next } }));
    }
  };
}

test('assets Luz/Sombra de Testes de Perfil existem em disco e são separados por tema', () => {
  for (const name of ['hero-white.jpg', 'hero-black.jpg', 'report-empty-white.jpg', 'report-empty-black.jpg']) {
    const full = path.join(repoRoot, 'assets', 'trader-profile', name);
    assert.ok(fs.existsSync(full), `Ausente: ${name}`);
    assert.ok(fs.statSync(full).size > 20000, `Muito pequeno: ${name}`);
  }
});

test('index.html carrega trader-profile.css e trader-profile.js sem estilos verdes legados', () => {
  assert.match(indexHtml, /<link rel="stylesheet" href="frontend\/trader-profile\.css" \/>/);
  assert.match(indexHtml, /<script src="frontend\/trader-profile\.js"><\/script>/);
  assert.doesNotMatch(indexHtml, /\.trader-profile-hero\{[^}]*#06261c/);
});

test('CSS respeita tokens isolados WHITE e BLACK e responsividade', () => {
  assert.match(tpCss, /:root\[data-theme="black"\]\s+#traderprofile/);
  assert.match(tpCss, /:root\[data-theme="white"\]\s+#traderprofile/);
  assert.match(tpCss, /@media\s*\(max-width:\s*1180px\)/);
  assert.match(tpCss, /@media\s*\(max-width:\s*820px\)/);
  assert.match(tpCss, /@media\s*\(max-width:\s*560px\)/);
});

test('preserva perguntas, pontuação, persistência e alternância WHITE <-> BLACK sem mistura de assets', () => {
  const ctx = createDomSandbox('white');
  const { sandbox, rootEl, questionsListEl, imgs } = ctx;

  assert.equal(sandbox.TRADER_PROFILE_STORAGE, 'healthy-trend-trader-profile-v1');
  assert.equal(sandbox.traderProfileTests.risk.questions.length, 6);
  assert.equal(sandbox.traderProfileTests.behavioral.questions.length, 8);

  // Estado inicial em WHITE
  assert.equal(ctx.getShellTheme(), 'white');
  assert.match(rootEl.innerHTML, /Entenda quem toma as <em>decisões\.<\/em>/);
  assert.match(rootEl.innerHTML, /Uso responsável:/);
  assert.match(rootEl.innerHTML, /Seu relatório aparecerá aqui\./);
  assert.match(rootEl.innerHTML, /O que você vai descobrir/);
  assert.equal(questionsListEl.children.length, 6);
  assert.equal(imgs.length, 2);
  imgs.forEach((img) => {
    assert.ok(img.getAttribute('src').endsWith('-white.jpg'), img.getAttribute('src'));
    assert.ok(!img.getAttribute('src').includes('-black.jpg'));
  });

  // Alterna para BLACK
  ctx.setTheme('black');
  assert.equal(ctx.getShellTheme(), 'black');
  imgs.forEach((img) => {
    assert.ok(img.getAttribute('src').endsWith('-black.jpg'), img.getAttribute('src'));
    assert.ok(!img.getAttribute('src').includes('-white.jpg'));
  });

  // Completa os dois testes e verifica relatório + diferenciação Declarado x Real
  sandbox.traderProfileState.results = {
    risk: { answers: { volatility: 4, preservation: 2, pressure: 4, loss: 5, gainRisk: 2, drawdown: 4 } },
    behavioral: { answers: { impulse: 2, patience: 4, discipline: 5, anxiety: 2, checking: 2, lossReaction: 2, gainReaction: 2, fomo: 2 } }
  };
  sandbox.renderTraderProfile();

  assert.match(rootEl.innerHTML, /2 \/ 2/);
  assert.match(rootEl.innerHTML, /Disponível/);
  assert.match(rootEl.innerHTML, /Fonte: Dados Declarados \(Testes\)/);
  assert.match(rootEl.innerHTML, /profile-report-section strengths/);
  assert.match(rootEl.innerHTML, /profile-report-section attention/);
  assert.match(rootEl.innerHTML, /profile-report-section insights/);
});
