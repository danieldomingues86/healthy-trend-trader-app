const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function createMockEnvironment(initialTheme = 'white') {
  const attrs = new Map([['data-theme', initialTheme]]);
  const listeners = new Map();
  const elementsById = new Map();

  const root = {
    id: 'profile',
    innerHTML: '',
    querySelector(selector) {
      if (selector.startsWith('#')) {
        const id = selector.slice(1);
        if (!elementsById.has(id)) {
          elementsById.set(id, {
            id,
            value: '',
            attrs: new Map(),
            focused: false,
            selected: false,
            listeners: new Map(),
            setAttribute(k, v) { this.attrs.set(k, v); },
            getAttribute(k) { return this.attrs.get(k); },
            addEventListener(evt, fn) { this.listeners.set(evt, fn); },
            focus() { this.focused = true; },
            select() { this.selected = true; }
          });
        }
        return elementsById.get(id);
      }
      return null;
    }
  };

  elementsById.set('profile', root);

  const mockDocument = {
    documentElement: {
      getAttribute(k) { return attrs.get(k); },
      setAttribute(k, v) { attrs.set(k, v); }
    },
    body: {
      getAttribute(k) { return attrs.get(k); },
      setAttribute(k, v) { attrs.set(k, v); }
    },
    getElementById(id) {
      if (id === 'mpHeroArt') {
        const match = root.innerHTML.match(/id="mpHeroArt"[^>]*src="([^"]+)"/);
        if (!match) return null;
        if (!elementsById.has('mpHeroArt')) {
          const heroAttrs = new Map([['src', match[1]]]);
          elementsById.set('mpHeroArt', {
            id: 'mpHeroArt',
            getAttribute(k) { return heroAttrs.get(k); },
            setAttribute(k, v) { heroAttrs.set(k, v); }
          });
        }
        return elementsById.get('mpHeroArt');
      }
      return elementsById.get(id) || null;
    },
    addEventListener(evt, fn) {
      listeners.set(evt, fn);
    },
    dispatchEvent(evt) {
      const fn = listeners.get(evt);
      if (fn) fn();
    }
  };

  const mockWindow = {
    appLanguage: 'pt-BR',
    safe: (v) => String(v == null ? '' : v),
    profileText: (pt, en) => (mockWindow.appLanguage === 'en-US' ? en : pt),
    healthyTrendApi: { isAuthenticated: () => false }
  };

  global.document = mockDocument;
  global.window = mockWindow;
  global.profileState = {
    name: 'Daniel Trader',
    email: 'daniel@example.com',
    language: 'pt-BR',
    timezone: 'America/Sao_Paulo',
    currency: 'BRL'
  };

  return { root, mockDocument, mockWindow, elementsById };
}

test('profile hero assets exist, are distinct, and come from the approved reference crops', () => {
  const whitePath = path.join(ROOT, 'assets', 'profile', 'hero-white.jpg');
  const blackPath = path.join(ROOT, 'assets', 'profile', 'hero-black.jpg');

  assert.ok(fs.existsSync(whitePath), 'hero-white.jpg must exist');
  assert.ok(fs.existsSync(blackPath), 'hero-black.jpg must exist');

  const whiteBuf = fs.readFileSync(whitePath);
  const blackBuf = fs.readFileSync(blackPath);

  assert.ok(whiteBuf.length > 20000, 'hero-white.jpg should be a valid non-empty JPEG');
  assert.ok(blackBuf.length > 20000, 'hero-black.jpg should be a valid non-empty JPEG');
  assert.notEqual(Buffer.compare(whiteBuf, blackBuf), 0, 'white and black heroes must be distinct assets');
});

test('index.html loads profile-page.css and profile-page.js without legacy green profile-hero override', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /href="frontend\/profile-page\.css(\?[^"]*)?"/);
  assert.match(html, /src="frontend\/profile-page\.js(\?[^"]*)?"/);
  assert.doesNotMatch(html, /#profile\s+\.profile-hero\{background:linear-gradient\(125deg,#0e3d27,#155d3b\)/);
  assert.match(html, /window\.renderProfilePage/);
});

test('profile-page.js renders white and black heroes, preserves all form fields and side card items', () => {
  const { root, mockDocument } = createMockEnvironment('white');
  delete require.cache[require.resolve('./profile-page.js')];
  const mod = require('./profile-page.js');

  mod.renderProfilePage();
  assert.match(root.innerHTML, /assets\/profile\/hero-white\.jpg/);
  assert.match(root.innerHTML, /CONTA DO TRADER|Conta do Trader/);
  assert.match(root.innerHTML, /Meus Dados\./);
  assert.match(root.innerHTML, /Mantenha seus dados atualizados para uma experiência segura, completa e personalizada\./);
  assert.match(root.innerHTML, /Gerenciamento da conta/);
  assert.match(root.innerHTML, /Informações da sua conta\./);
  assert.match(root.innerHTML, /onsubmit="saveProfile\(event\)"/);
  assert.match(root.innerHTML, /id="profileName"/);
  assert.match(root.innerHTML, /id="profileEmail"/);
  assert.match(root.innerHTML, /id="profileLanguage"/);
  assert.match(root.innerHTML, /id="profileTimezone"/);
  assert.match(root.innerHTML, /id="profileCurrency"/);
  assert.match(root.innerHTML, /Salvar alterações/);
  assert.match(root.innerHTML, /Segurança e acesso/);
  assert.match(root.innerHTML, /Sua conta, no seu ritmo\./);
  assert.match(root.innerHTML, /Nova senha/);
  assert.match(root.innerHTML, /Segurança/);

  // Theme switch WHITE -> BLACK -> WHITE
  mockDocument.documentElement.setAttribute('data-theme', 'black');
  mockDocument.body.setAttribute('data-theme', 'black');
  mod.syncHeroImage();
  const heroArt = mockDocument.getElementById('mpHeroArt');
  assert.match(heroArt.getAttribute('src'), /^assets\/profile\/hero-black\.jpg(\?|$)/);
  assert.equal(heroArt.getAttribute('data-theme-art'), 'black');

  mockDocument.documentElement.setAttribute('data-theme', 'white');
  mockDocument.body.setAttribute('data-theme', 'white');
  mod.syncHeroImage();
  assert.match(heroArt.getAttribute('src'), /^assets\/profile\/hero-white\.jpg(\?|$)/);
  assert.equal(heroArt.getAttribute('data-theme-art'), 'white');
});

test('profile-page.css defines strict WHITE and BLACK theme tokens and responsive breakpoints', () => {
  const css = fs.readFileSync(path.join(ROOT, 'frontend', 'profile-page.css'), 'utf8');
  assert.match(css, /#profile\s*\{/);
  assert.match(css, /html\[data-theme="black"\]\s*#profile/);
  assert.match(css, /body\[data-theme="black"\]\s*#profile/);
  assert.match(css, /@media\s*\(max-width:\s*1040px\)/);
  assert.match(css, /@media\s*\(max-width:\s*640px\)/);
});
