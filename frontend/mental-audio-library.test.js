const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Trader Zen assets exist: contemplative hero and 8 distinct scenario artworks', () => {
  const dir = path.join(ROOT, 'assets', 'trader-zen');
  const expected = [
    'hero-master.jpg',
    'card-premarket.jpg',
    'card-badmarket.jpg',
    'card-goodmarket.jpg',
    'card-anxiety.jpg',
    'card-frustration.jpg',
    'card-fear.jpg',
    'card-winner.jpg',
    'card-waiting.jpg'
  ];
  for (const file of expected) {
    const full = path.join(dir, file);
    assert.ok(fs.existsSync(full), `${file} must exist`);
    assert.ok(fs.statSync(full).size > 3000, `${file} must be a valid JPEG`);
  }
});

test('mental-audio-library preserves all 8 scenarios + 11 BOOST affirmations and renders new layout', () => {
  const root = { innerHTML: '' };
  global.window = {
    addEventListener() {},
    document: { getElementById: (id) => (id === 'mentalAudioLibraryRoot' ? root : null) },
    speechSynthesis: { cancel() {}, speak() {} }
  };
  global.document = global.window.document;
  global.localStorage = { getItem: () => null, setItem() {} };

  delete require.cache[require.resolve('./mental-audio-library.js')];
  const mod = require('./mental-audio-library.js');

  assert.equal(mod.mentalAudioLibrary.filter((x) => x.kind === 'scenario').length, 8);
  assert.equal(mod.mentalAudioLibrary.filter((x) => x.kind === 'boost').length, 11);

  mod.renderMentalAudioLibrary();
  const html = root.innerHTML;
  assert.match(html, /assets\/trader-zen\/hero-master\.jpg/);
  assert.match(html, /Trader Zen/);
  assert.match(html, /O apoio certo para o seu equilíbrio mental\./);
  assert.match(html, /id="mentalStudioPlayer"/);
  assert.match(html, /Ouvir Agora/);
  assert.match(html, /Ideias por Estado Mental/);
  assert.match(html, /Afirmações Rápidas \(BOOST\)/);
  assert.match(html, /Favoritos/);
  assert.match(html, /Últimos Áudios Ouvidos/);
  assert.match(html, /id="tzProgressFill"/);
  assert.equal((html.match(/<article class="tz-audio-card\b/g) || []).length, 8);

  // Mood filter works
  mod.selectMentalMood('fear');
  assert.equal((root.innerHTML.match(/<article class="tz-audio-card\b/g) || []).length, 1);
  assert.match(root.innerHTML, /Medo de entrar ou hesitação/);

  // BOOST tab works
  mod.selectMentalAudioTab('boost');
  assert.equal((root.innerHTML.match(/<article class="tz-audio-card\b/g) || []).length, 11);

  // Favorites toggle works
  mod.toggleMentalAudioFavorite('premarket');
  mod.selectMentalAudioTab('favorites');
  assert.equal((root.innerHTML.match(/<article class="tz-audio-card\b/g) || []).length, 1);
});

test('mental-audio-library.css defines WHITE and BLACK themes, removes beach bg, uses full width and responsive breakpoints', () => {
  const css = fs.readFileSync(path.join(ROOT, 'frontend', 'mental-audio-library.css'), 'utf8');
  assert.match(css, /#audiolibrary\s*\{/);
  assert.match(css, /html\[data-theme="black"\]\s*#audiolibrary/);
  assert.match(css, /body\[data-theme="black"\]\s*#audiolibrary/);
  assert.match(css, /body:has\(#zen\.active #audiolibrary:not\(\[hidden\]\)\)/);
  assert.match(css, /background-image:\s*none\s*!important/);
  assert.match(css, /max-width:\s*none;/);
  assert.match(css, /#audiolibrary > \.zen-library-back/);
  assert.match(css, /@media\s*\(max-width:\s*1200px\)/);
  assert.match(css, /@media\s*\(max-width:\s*1020px\)/);
  assert.match(css, /@media\s*\(max-width:\s*600px\)/);
});

test('mental-audio-library.css defines distinct light WHITE cards without altering dark BLACK cards', () => {
  const css = fs.readFileSync(path.join(ROOT, 'frontend', 'mental-audio-library.css'), 'utf8');
  assert.match(css, /html\[data-theme="white"\] #audiolibrary \.tz-audio-card/);
  assert.match(css, /color:\s*#171614;/);
  assert.match(css, /color:\s*#9a6a12;/);
  assert.match(css, /filter:\s*brightness\(1\.06\)/);
  assert.match(css, /background:\s*#121317;/);
});

test('index.html loads mental-audio-library CSS and JS', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /href="frontend\/mental-audio-library\.css(\?[^"]*)?"/);
  assert.match(html, /src="frontend\/mental-audio-library\.js(\?[^"]*)?"/);
});
