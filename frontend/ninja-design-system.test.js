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
