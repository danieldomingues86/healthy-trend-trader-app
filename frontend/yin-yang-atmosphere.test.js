'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const yyCss = fs.readFileSync(path.join(root, 'frontend', 'yin-yang-atmosphere.css'), 'utf8');
const settingsJs = fs.readFileSync(path.join(root, 'frontend', 'settings-experience.js'), 'utf8');
const YinYangSceneModel = require('./yin-yang-scene-model.js');

const EXPECTED_ASSETS = [
  '../assets/zen/zen-luz.jpg',
  '../assets/zen/zen-sombra.jpg',
  '../assets/market-reading/market-reading-luz.jpg',
  '../assets/market-reading/market-reading-sombra.jpg',
  '../assets/habits/habits-hero-luz.jpg',
  '../assets/habits/habits-hero-sombra.jpg',
  '../assets/mindset/mindset-hero-luz.jpg',
  '../assets/mindset/mindset-hero-sombra.jpg',
  '../assets/materials/materials-hero-luz.jpg',
  '../assets/materials/materials-hero-sombra.jpg',
  '../assets/mission/mission-hero-luz.jpg',
  '../assets/mission/mission-hero-sombra.jpg',
  '../assets/training/training-hero-luz.jpg',
  '../assets/training/training-hero-sombra.jpg',
  '../assets/deserving-diary/deserving-hero-luz.jpg',
  '../assets/deserving-diary/deserving-hero-sombra.jpg'
];

test('Etapa 02: yin-yang-atmosphere.css usa exclusivamente data-theme black e white', () => {
  const themes = [...yyCss.matchAll(/data-theme="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(themes.length >= 4, 'Deve declarar seletores para black e white');
  assert.deepStrictEqual([...new Set(themes)].sort(), ['black', 'white']);
});

test('Etapa 02: declara exatamente os 16 caminhos definitivos da matriz (8 Luz + 8 Sombra)', () => {
  for (const assetPath of EXPECTED_ASSETS) {
    assert.ok(
      yyCss.includes(`url('${assetPath}')`),
      `Token de asset ausente em yin-yang-atmosphere.css: ${assetPath}`
    );
  }
  const declaredUrls = [...yyCss.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1]);
  assert.strictEqual(new Set(declaredUrls).size, 16, 'Deve declarar exatamente 16 assets únicos');
});

test('Etapa 02: não inicia integração visual das telas das etapas 03, 04 e 05', () => {
  const forbiddenSelectors = [
    '#zen',
    '#marketreading',
    '#habits',
    '#mindset',
    '#materials',
    '#mission',
    '#tradertraining',
    '#deservingdiary'
  ];
  for (const sel of forbiddenSelectors) {
    assert.ok(
      !yyCss.includes(sel),
      `yin-yang-atmosphere.css não deve integrar ${sel} na Etapa 02/07`
    );
  }
});

test('Etapa 02: index.html carrega yin-yang-atmosphere.css e expõe seletor rápido Sol/Lua na topbar', () => {
  assert.ok(html.includes('frontend/yin-yang-atmosphere.css'), 'index.html deve carregar yin-yang-atmosphere.css');
  assert.ok(html.includes('id="topbarThemeToggle"'), 'topbar deve conter botão #topbarThemeToggle');
  assert.ok(html.includes('data-theme-toggle'), 'botão rápido deve usar data-theme-toggle');
  assert.ok(html.includes('onclick="toggleThemeAtmosphere()"'), 'botão rápido deve acionar toggleThemeAtmosphere()');
  assert.match(html, /function toggleThemeAtmosphere\(\)/);
  assert.match(html, /document\.querySelectorAll\('\[data-theme-toggle\]'\)/);
  assert.match(html, /healthyTrend:themeChange/);
  assert.match(html, /localStorage\.setItem\('healthy-trend-theme',selected\)/);
  assert.match(html, /updateThemeFavicon\(selected\)/);
});

test('Etapa 03: seletor rápido e Configurações exibem emblema Yin Yang discreto e ícones Sol/Lua', () => {
  assert.ok(html.includes('yy-theme-toggle-emblem'), 'topbar deve exibir emblema Yin Yang discreto');
  assert.ok(html.includes('yy-icon-sun') && html.includes('yy-icon-moon'), 'topbar deve conter ícones Sol e Lua');
  assert.ok(settingsJs.includes('yy-settings-emblem'), 'Configurações deve exibir emblema Yin Yang discreto');
  assert.ok(settingsJs.includes('yy-choice-icon'), 'Configurações deve exibir ícones Sol/Lua nos botões');
  assert.ok(settingsJs.includes('Luz · White Mode'), 'Configurações deve rotular white como Luz · White Mode');
  assert.ok(settingsJs.includes('Sombra · Black Mode'), 'Configurações deve rotular black como Sombra · Black Mode');
  assert.ok(settingsJs.includes('assets/brand/ninja-symbol-light.svg'), 'deve preservar símbolo Ninja Swing Trade claro');
  assert.ok(settingsJs.includes('assets/brand/ninja-symbol-dark.svg'), 'deve preservar símbolo Ninja Swing Trade escuro');
});

test('Etapa 03: transição global é suave, sem flash no bootstrap e respeita prefers-reduced-motion', () => {
  assert.match(html, /function applyTheme\(theme\)\{/);
  assert.ok(html.includes("yy-theme-transitioning"), 'applyTheme deve aplicar classe temporária yy-theme-transitioning');
  assert.ok(html.includes("document.readyState==='complete'"), 'transição não deve rodar durante bootstrap');
  assert.ok(yyCss.includes('html.yy-theme-transitioning'), 'CSS deve estilizar transição global controlada');
  assert.ok(yyCss.includes('.yy-theme-toggle-emblem'), 'CSS deve animar rotação sutil do emblema Yin Yang');
  assert.ok(yyCss.includes('@media (prefers-reduced-motion: reduce)'), 'CSS deve respeitar prefers-reduced-motion');
  assert.ok(yyCss.includes('html[data-theme="black"] .yy-theme-toggle .yy-icon-sun'), 'CSS deve alternar ícone Sol/Lua por tema');
  assert.ok(yyCss.includes('html[data-theme="white"] .yy-theme-toggle .yy-icon-moon'), 'CSS deve alternar ícone Lua/Sol por tema');
});

test('Etapa 04: YinYangSceneModel registra exatamente 8 cenários e 16 assets únicos com proporções matemáticas exatas', () => {
  const ids = YinYangSceneModel.listSceneIds();
  assert.strictEqual(ids.length, 8, 'Devem existir 8 cenários registrados');
  assert.deepStrictEqual(YinYangSceneModel.getAssetSummary(), {
    lightCount: 8,
    darkCount: 8,
    totalUnique: 16
  });

  const expectedRatioValue = {
    '16 / 9': 16 / 9,
    '21 / 9': 21 / 9,
    '3 / 1': 3 / 1
  };

  for (const id of ids) {
    const cfg = YinYangSceneModel.getSceneConfig(id);
    assert.ok(cfg, `Config ausente para ${id}`);
    const actualRatio = cfg.width / cfg.height;
    const targetRatio = expectedRatioValue[cfg.aspectRatio];
    assert.ok(
      targetRatio && Math.abs(actualRatio - targetRatio) < 0.001,
      `Proporção incorreta em ${id}: ${cfg.width}x${cfg.height} vs ${cfg.aspectRatio}`
    );

    const light = YinYangSceneModel.resolveSceneAsset(id, 'white');
    const dark = YinYangSceneModel.resolveSceneAsset(id, 'black');
    assert.strictEqual(light.atmosphere, 'luz');
    assert.strictEqual(dark.atmosphere, 'sombra');
    assert.notStrictEqual(light.rawSrc, dark.rawSrc, `${id} deve ter assets distintos para Luz e Sombra`);
    assert.strictEqual(light.decoding, 'async');
    assert.ok(light.src.includes('?v='), `${id} deve incluir versão de cache na URL`);
  }
});

test('Etapa 04: resolveSceneAsset normaliza temas legados e aceita overrides sem mutar o registro global', () => {
  assert.strictEqual(YinYangSceneModel.normalizeTheme('luz'), 'white');
  assert.strictEqual(YinYangSceneModel.normalizeTheme('healthy'), 'white');
  assert.strictEqual(YinYangSceneModel.normalizeTheme('sombra'), 'black');
  assert.strictEqual(YinYangSceneModel.normalizeTheme('gold'), 'black');

  const before = YinYangSceneModel.getSceneConfig('habits');
  const vars = YinYangSceneModel.buildResponsiveStyleVars('habits', 'black', {
    focalPoint: '52% 38%',
    focalPointMobile: '50% 35%',
    scale: 1.08
  });

  assert.strictEqual(vars['--yy-scene-position'], '52% 38%');
  assert.strictEqual(vars['--yy-scene-position-mobile'], '50% 35%');
  assert.strictEqual(vars['--yy-scene-scale'], '1.08');
  assert.strictEqual(before.focalPoint, 'center 48%', 'Registro global não deve sofrer mutação');
  assert.strictEqual(before.scale, 1, 'Escala global não deve sofrer mutação');

  const clamped = YinYangSceneModel.resolveSceneAsset('habits', 'white', { scale: 99 });
  assert.strictEqual(clamped.scale, 1.35, 'Escala deve ser limitada para evitar recortes agressivos');
  assert.strictEqual(YinYangSceneModel.resolveSceneAsset('inexistente', 'black'), null);
});

test('Etapa 04: CSS oferece camadas reutilizáveis, fallback elegante, overlay opt-in e responsividade', () => {
  assert.ok(html.includes('frontend/yin-yang-scene-model.js'), 'index.html deve carregar yin-yang-scene-model.js');
  assert.ok(yyCss.includes('.yy-banner-surface'), 'CSS deve suportar superfície de banner');
  assert.ok(yyCss.includes('.yy-scene-media'), 'CSS deve definir camada de mídia dedicada');
  assert.ok(yyCss.includes('object-fit: cover;'), 'Mídia deve preservar proporção sem esticar');
  assert.ok(yyCss.includes('[data-yy-state="fallback"] > .yy-scene-media'), 'Fallback deve ocultar mídia quebrada');
  assert.ok(yyCss.includes('[data-yy-overlay]:not([data-yy-overlay="none"])::after'), 'Overlay deve ser opt-in');
  assert.ok(yyCss.includes('--yy-scene-position-mobile'), 'CSS deve suportar ponto focal específico para mobile');
  assert.ok(yyCss.includes('@media (min-width: 1440px)'), 'CSS deve cobrir widescreen');
  assert.ok(yyCss.includes('@media (min-width: 1920px)'), 'CSS deve cobrir ultrawide');
  assert.ok(yyCss.includes('@media (max-width: 768px)'), 'CSS deve cobrir mobile');
  assert.ok(yyCss.includes('.yy-aspect-16-9') && yyCss.includes('.yy-aspect-21-9') && yyCss.includes('.yy-aspect-3-1'));
});

test('Etapa 06: yin-yang-integration.css aplica tokens compartilhados nas 8 telas sem invadir telas densas', () => {
  const yyIntCss = fs.readFileSync(path.join(root, 'frontend', 'yin-yang-integration.css'), 'utf8');
  assert.ok(html.includes('frontend/yin-yang-integration.css'), 'index.html deve carregar yin-yang-integration.css');

  // Trader Zen, Leitura de Mercado e Hábitos usam --yy-asset-* compartilhados
  assert.ok(yyIntCss.includes('var(--yy-asset-zen)'), 'Trader Zen deve usar --yy-asset-zen');
  assert.ok(yyIntCss.includes('var(--yy-asset-market-reading)'), 'Leitura de Mercado deve usar --yy-asset-market-reading');
  assert.ok(yyIntCss.includes('var(--yy-asset-habits-hero)'), 'Hábitos deve usar --yy-asset-habits-hero no Hero');
  assert.ok(yyIntCss.includes('background-image: none !important;'), 'Hábitos deve remover fundo full-page');

  // Nenhum seletor de tela densa (gráficos, tabelas, calculadoras) recebe imagem de fundo
  const forbiddenDense = ['#charts', '#assetstats', '#newtrade', '#positions', '#tradesimulator', '#riskofruin', '#portfolioheat'];
  for (const sel of forbiddenDense) {
    assert.ok(!yyIntCss.includes(sel), `yin-yang-integration.css não deve decorar tela densa ${sel}`);
  }

  // Os 5 Heroes dinâmicos usam o componente compartilhado [data-yy-scene]
  const hooks = [
    ['mindset-hub.js', 'data-yy-scene="mindset"'],
    ['mission.js', 'data-yy-scene="mission"'],
    ['materials-page-v2.js', 'data-yy-scene="materials"'],
    ['courage-challenge-page.js', 'data-yy-scene="tradertraining"'],
    ['deserving-diary.js', 'data-yy-scene="deservingdiary"']
  ];
  for (const [file, hook] of hooks) {
    const src = fs.readFileSync(path.join(root, 'frontend', file), 'utf8');
    assert.ok(src.includes(hook), `${file} deve conectar via ${hook}`);
  }
});
