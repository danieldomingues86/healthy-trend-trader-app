const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const repoRoot = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
const sidebarNavJs = fs.readFileSync(path.join(__dirname, 'sidebar-navigation.js'), 'utf8');
const mindsetHubJs = fs.readFileSync(path.join(__dirname, 'mindset-hub.js'), 'utf8');
const mindsetHubCss = fs.readFileSync(path.join(__dirname, 'mindset-hub.css'), 'utf8');
const ninjaThemeCss = fs.readFileSync(path.join(__dirname, 'ninja-theme-complete.css'), 'utf8');
const traderRulesJs = fs.readFileSync(path.join(__dirname, 'trader-rules.js'), 'utf8');
const traderZenJs = fs.readFileSync(path.join(__dirname, 'trader-zen.js'), 'utf8');
const traderProfileJs = fs.readFileSync(path.join(__dirname, 'trader-profile.js'), 'utf8');
const traderWisdomJs = fs.readFileSync(path.join(__dirname, 'trader-wisdom-v3.js'), 'utf8');
const emotionalIntellJs = fs.readFileSync(path.join(__dirname, 'emotional-intelligence.js'), 'utf8');
const MindsetHubGallery = require('./mindset-hub.js');

test('index.html: assets e scripts do módulo Mentalidade integrados corretamente', () => {
  assert.match(indexHtml, /<link rel="stylesheet" href="frontend\/mindset-hub\.css(?:\?v=[^"]+)?" \/>/);
  assert.match(indexHtml, /<script src="frontend\/mindset-hub\.js(?:\?v=[^"]+)?"><\/script>/);
  assert.match(indexHtml, /<script src="frontend\/trader-rules\.js(?:\?v=[^"]+)?"><\/script>/);

  assert.match(indexHtml, /<section class="page" id="mindset" aria-label="Mentalidade"><div id="mindsetHubRoot"><\/div><\/section>/);
  assert.match(indexHtml, /<section class="page" id="traderrules" aria-label="Regras do Trader"><div id="traderRulesRoot"><\/div><\/section>/);

  assert.match(indexHtml, /mindset:\s*['"]Mentalidade['"]/);
  assert.match(indexHtml, /traderrules:\s*['"]Regras do Trader['"]/);

  assert.match(indexHtml, /professionalPages\.add\(['"]mindset['"]\)/);
  assert.match(indexHtml, /professionalPages\.add\(['"]traderrules['"]\)/);
});

test('sidebar-navigation.js: seção MENTALIDADE contém apenas Mentalidade e Rotina Diária fica em Acesso Rápido', () => {
  assert.doesNotMatch(sidebarNavJs, /Rotina & Mentalidade/);
  assert.doesNotMatch(sidebarNavJs, /ROTINA & MENTALIDADE/);
  assert.match(sidebarNavJs, /header:\s*'MENTALIDADE'/);
  assert.match(sidebarNavJs, /groupLabel:\s*'Mentalidade'/);
  assert.match(sidebarNavJs, /id:\s*'mindset'/);
  assert.match(sidebarNavJs, /page:\s*'mindset'/);
  assert.match(sidebarNavJs, /if \(cat\.id === 'mindset'\) return;/);
  assert.match(sidebarNavJs, /const mindsetPages = new Set\(\['mindset', 'zen', 'audiolibrary', 'emotionalintelligence', 'traderrules', 'wisdom', 'traderprofile', 'mentalbiases'\]\)/);
});

test('mindset-hub.js: Hero removido integralmente, 6 cards ampliados e 3 painéis inferiores preservados', () => {
  // Hero "Mente de Trader" removido da renderização HTML
  assert.doesNotMatch(mindsetHubJs, /<header class="mindset-hero/);
  assert.doesNotMatch(mindsetHubJs, /Mente de <em>Trader<\/em>/);

  // 6 cards principais preservados na ordem oficial
  assert.match(mindsetHubJs, /class="mindset-module zen"/);
  assert.match(mindsetHubJs, /class="mindset-module library"/);
  assert.match(mindsetHubJs, /class="mindset-module psychology"/);
  assert.match(mindsetHubJs, /class="mindset-module rules"/);
  assert.match(mindsetHubJs, /class="mindset-module wisdom"/);
  assert.match(mindsetHubJs, /class="mindset-module profile"/);
  assert.match(mindsetHubJs, /class="mindset-module biases"/);
  assert.match(mindsetHubJs, /<article class="mindset-module biases"[^>]*onclick="openMindsetSubmodule\('biases'\)"/);
  assert.match(mindsetHubJs, /Vieses &amp;<\/span> <em class="mindset-title-accent stacked">Armadilhas Mentais<\/em>/);
  assert.match(mindsetHubJs, /Reconheça os padrões psicológicos que distorcem suas decisões\./);
  assert.match(mindsetHubJs, /Aprenda a identificar FOMO, vieses cognitivos, impulsos emocionais e armadilhas que comprometem sua disciplina no mercado\./);
  // Psicologia não duplica mais Emoções/Vieses/Comportamentos
  assert.doesNotMatch(mindsetHubJs, /openMindsetSubmodule\('psychology',\s*'(?:emotions|biases|behaviors)'\)"/);

  // Cards clicáveis por inteiro
  assert.match(mindsetHubJs, /<article class="mindset-module zen"[^>]*onclick="openMindsetSubmodule\('zen'\)"/);
  assert.match(mindsetHubJs, /<article class="mindset-module library"[^>]*onclick="openMindsetSubmodule\('library'\)"/);
  assert.match(mindsetHubJs, /<article class="mindset-module psychology"[^>]*onclick="openMindsetSubmodule\('psychology'\)"/);
  assert.match(mindsetHubJs, /<article class="mindset-module rules"[^>]*onclick="openMindsetSubmodule\('rules'\)"/);
  assert.match(mindsetHubJs, /<article class="mindset-module wisdom"[^>]*onclick="openMindsetSubmodule\('wisdom'\)"/);
  assert.match(mindsetHubJs, /<article class="mindset-module profile"[^>]*onclick="openMindsetSubmodule\('profile'\)"/);

  // Tags de funcionalidades e botão circular indicador de navegação
  assert.match(mindsetHubJs, /<button class="mindset-pill"[^>]*onclick="event\.stopPropagation\(\);\s*openMindsetSubmodule\('zen',\s*'breathing'\)"/);
  assert.match(mindsetHubJs, /<button class="mindset-pill"[^>]*onclick="event\.stopPropagation\(\);\s*openMindsetSubmodule\('library',\s*'scenario'\)"/);
  assert.match(mindsetHubJs, /<button class="mindset-pill"[^>]*onclick="event\.stopPropagation\(\);\s*openMindsetSubmodule\('psychology',\s*'analyzer'\)"/);
  assert.match(mindsetHubJs, /<button class="mindset-pill"[^>]*onclick="event\.stopPropagation\(\);\s*openMindsetSubmodule\('rules',\s*'checklist'\)"/);
  assert.match(mindsetHubJs, /<button class="mindset-pill"[^>]*onclick="event\.stopPropagation\(\);\s*openMindsetSubmodule\('wisdom',\s*'quotes'\)"/);
  assert.match(mindsetHubJs, /<button class="mindset-pill"[^>]*onclick="event\.stopPropagation\(\);\s*openMindsetSubmodule\('profile',\s*'profile'\)"/);
  assert.match(mindsetHubJs, /class="mindset-module-open"/);

  // Três painéis posicionados acima da galeria de cards
  assert.ok(mindsetHubJs.indexOf('class="mindset-bottom-row"') < mindsetHubJs.indexOf('class="mindset-submodules-section"'), 'Os 3 painéis devem ficar acima dos cards');
  assert.match(mindsetHubJs, /Meu Estado Mental/);
  assert.match(mindsetHubJs, /Minha Evolução Mental/);
  assert.match(mindsetHubJs, /Frase do dia/);

  assert.match(mindsetHubJs, /data-state="calm"/);
  assert.match(mindsetHubJs, /data-state="good"/);
  assert.match(mindsetHubJs, /data-state="neutral"/);
  assert.match(mindsetHubJs, /data-state="anxious"/);
  assert.match(mindsetHubJs, /data-state="agitated"/);

  assert.match(mindsetHubJs, /id="mindsetPeriodSelect"/);
  assert.match(mindsetHubJs, /Dias com estado mental estável/);
  assert.match(mindsetHubJs, /Práticas realizadas/);
  assert.match(mindsetHubJs, /Disciplina na execução/);
  assert.match(mindsetHubJs, /Redução da ansiedade antes do trade/);

  assert.match(mindsetHubJs, /id="mindsetQuoteText"/);
  assert.match(mindsetHubJs, /id="mindsetQuoteAuthor"/);
  assert.match(mindsetHubJs, /id="mindsetQuotePage"/);
  assert.match(mindsetHubJs, /nextMindsetQuote\(-1\)/);
  assert.match(mindsetHubJs, /nextMindsetQuote\(1\)/);
});

test('Integridade das 14 imagens oficiais dos cards + 2 imagens da Frase do Dia (Yin Yang White/Black)', () => {
  assert.deepEqual(MindsetHubGallery.CARD_KEYS, ['zen', 'library', 'psychology', 'rules', 'wisdom', 'profile', 'biases']);

  const allPaths = new Set();
  for (const key of [...MindsetHubGallery.CARD_KEYS, 'quote']) {
    const blackRel = MindsetHubGallery.resolveAsset(key, 'black');
    const whiteRel = MindsetHubGallery.resolveAsset(key, 'white');

    assert.ok(blackRel.endsWith(`${key}-black.jpg`), `Asset BLACK inválido para ${key}: ${blackRel}`);
    assert.ok(whiteRel.endsWith(`${key}-white.jpg`), `Asset WHITE inválido para ${key}: ${whiteRel}`);
    assert.notEqual(blackRel, whiteRel, `BLACK e WHITE não podem compartilhar imagem em ${key}`);

    const blackFull = path.join(repoRoot, blackRel);
    const whiteFull = path.join(repoRoot, whiteRel);
    assert.ok(fs.existsSync(blackFull), `Arquivo BLACK ausente em disco: ${blackRel}`);
    assert.ok(fs.existsSync(whiteFull), `Arquivo WHITE ausente em disco: ${whiteRel}`);
    assert.ok(fs.statSync(blackFull).size > 20000, `Arquivo BLACK muito pequeno: ${blackRel}`);
    assert.ok(fs.statSync(whiteFull).size > 20000, `Arquivo WHITE muito pequeno: ${whiteRel}`);

    allPaths.add(blackRel);
    allPaths.add(whiteRel);
  }

  // 7 cards * 2 temas + 1 quote * 2 temas = 16 arquivos únicos
  assert.equal(allPaths.size, 16);
});

test('Alternância WHITE -> BLACK -> WHITE atualiza todas as 6 imagens + Frase do Dia sem mistura de temas', () => {
  const listeners = {};
  const artElements = [];
  let hubThemeAttr = '';
  let currentTheme = 'white';

  function parseArtNodesFromHtml(html) {
    artElements.length = 0;
    const hubMatch = html.match(/class="mindset-hub"[^>]*data-mindset-theme="([^"]+)"/);
    hubThemeAttr = hubMatch ? hubMatch[1] : '';

    const imgRegex = /<img\s+[^>]*data-mindset-art="([^"]+)"[^>]*>/g;
    let m;
    while ((m = imgRegex.exec(html)) !== null) {
      const tag = m[0];
      const key = m[1];
      const srcMatch = tag.match(/\bsrc="([^"]+)"/);
      const themeMatch = tag.match(/\bdata-active-theme="([^"]+)"/);
      const attrs = {
        'data-mindset-art': key,
        src: srcMatch ? srcMatch[1] : '',
        'data-active-theme': themeMatch ? themeMatch[1] : ''
      };
      artElements.push({
        getAttribute(name) {
          return attrs[name] || null;
        },
        setAttribute(name, val) {
          attrs[name] = String(val);
        }
      });
    }
  }

  const rootEl = {
    _html: '',
    set innerHTML(val) {
      this._html = val;
      parseArtNodesFromHtml(val);
    },
    get innerHTML() {
      return this._html;
    }
  };

  const hubNode = {
    setAttribute(name, val) {
      if (name === 'data-mindset-theme') hubThemeAttr = String(val);
    },
    getAttribute(name) {
      return name === 'data-mindset-theme' ? hubThemeAttr : null;
    }
  };

  const sandbox = {
    setTimeout: () => 0,
    localStorage: {
      getItem(k) {
        return k === 'healthy-trend-theme' ? currentTheme : null;
      },
      setItem() {}
    },
    document: {
      readyState: 'complete',
      documentElement: {
        dataset: { get theme() { return currentTheme; } },
        getAttribute(n) { return n === 'data-theme' ? currentTheme : null; }
      },
      body: {
        dataset: { get theme() { return currentTheme; } },
        getAttribute(n) { return n === 'data-theme' ? currentTheme : null; }
      },
      getElementById(id) {
        if (id === 'mindsetHubRoot') return rootEl;
        if (id === 'mindsetEvolutionMetricsContainer') return { innerHTML: '' };
        if (id === 'mindsetQuoteText' || id === 'mindsetQuoteAuthor' || id === 'mindsetQuotePage') return { textContent: '' };
        if (id === 'mindsetPeriodSelect') return { addEventListener() {} };
        return null;
      },
      querySelector(sel) {
        if (sel === '#mindsetHubRoot .mindset-hub') return hubNode;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === '#mindsetHubRoot [data-mindset-art]') return artElements;
        return [];
      },
      addEventListener() {}
    },
    window: null
  };
  sandbox.window = {
    location: { hash: '' },
    document: sandbox.document,
    localStorage: sandbox.localStorage,
    setTimeout: () => 0,
    addEventListener(type, fn) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(fn);
    }
  };

  vm.runInNewContext(mindsetHubJs, sandbox);

  // 1. Abrir em WHITE
  sandbox.window.renderMindsetHub();
  assert.equal(hubThemeAttr, 'white');
  assert.equal(artElements.length, 8, 'Devem existir exatamente 7 artes de cards + 1 arte da Frase do Dia');
  for (const img of artElements) {
    assert.ok(img.getAttribute('src').endsWith('-white.jpg'), `Esperava imagem WHITE, recebeu ${img.getAttribute('src')}`);
    assert.ok(!img.getAttribute('src').includes('-black.jpg'));
  }
  const whiteStructureSnapshot = rootEl.innerHTML
    .replace(/\bsrc="([^"]+)-white\.jpg"/g, 'src="$1-THEME.jpg"')
    .replace(/data-mindset-theme="white"/g, 'data-mindset-theme="THEME"')
    .replace(/data-active-theme="white"/g, 'data-active-theme="THEME"');

  // 2. Alternar para BLACK
  currentTheme = 'black';
  (listeners['healthyTrend:themeChange'] || []).forEach((fn) => fn({ detail: { theme: 'black' } }));
  assert.equal(hubThemeAttr, 'black');
  for (const img of artElements) {
    assert.ok(img.getAttribute('src').endsWith('-black.jpg'), `Esperava imagem BLACK após troca, recebeu ${img.getAttribute('src')}`);
    assert.ok(!img.getAttribute('src').includes('-white.jpg'));
  }

  // Verificar espelhamento estrutural de DOM quando renderizado diretamente em BLACK
  sandbox.window.renderMindsetHub();
  const blackStructureSnapshot = rootEl.innerHTML
    .replace(/\bsrc="([^"]+)-black\.jpg"/g, 'src="$1-THEME.jpg"')
    .replace(/data-mindset-theme="black"/g, 'data-mindset-theme="THEME"')
    .replace(/data-active-theme="black"/g, 'data-active-theme="THEME"');
  assert.equal(whiteStructureSnapshot, blackStructureSnapshot, 'Estrutura DOM de WHITE e BLACK deve ser rigorosamente espelhada');

  // 3. Alternar novamente para WHITE
  currentTheme = 'white';
  (listeners['healthyTrend:themeChange'] || []).forEach((fn) => fn({ detail: { theme: 'white' } }));
  assert.equal(hubThemeAttr, 'white');
  for (const img of artElements) {
    assert.ok(img.getAttribute('src').endsWith('-white.jpg'), `Esperava retorno limpo para WHITE, recebeu ${img.getAttribute('src')}`);
    assert.ok(!img.getAttribute('src').includes('-black.jpg'));
  }
});

test('CSS: estrutura espelhada entre temas e sem conflitos monocromáticos em ninja-theme-complete.css', () => {
  assert.match(mindsetHubCss, /grid-template-columns:\s*repeat\(12,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(mindsetHubCss, /grid-template-columns:\s*repeat\(6,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(mindsetHubCss, /\.mindset-module:nth-child\(7\)\s*\{\s*grid-column:\s*1 \/ -1/);
  assert.match(mindsetHubCss, /\.mindset-card-art\s*\{[^}]*object-fit:\s*cover/s);
  assert.match(mindsetHubCss, /:root\[data-theme="black"\]\s+#mindset/);
  assert.match(mindsetHubCss, /:root\[data-theme="white"\]\s+#mindset/);
  assert.doesNotMatch(ninjaThemeCss, /\.mindset-module\s*\{\s*background:\s*transparent\s*!important/);
});

test('trader-rules.js: checklist interativo de 7 pontos, regras de execução e regras de ouro', () => {
  assert.match(traderRulesJs, /Existe setup\?/);
  assert.match(traderRulesJs, /O contexto está adequado\?/);
  assert.match(traderRulesJs, /Minha entrada está definida\?/);
  assert.match(traderRulesJs, /Meu stop está definido\?/);
  assert.match(traderRulesJs, /O risco está dentro da política\?/);
  assert.match(traderRulesJs, /Estou emocionalmente preparado\?/);
  assert.match(traderRulesJs, /Estou entrando porque existe oportunidade ou porque quero operar\?/);
  assert.match(traderRulesJs, /Antes do trade · Preparação/);
  assert.match(traderRulesJs, /Durante o trade · Condução/);
  assert.match(traderRulesJs, /Depois do trade · Processamento/);
  assert.match(traderRulesJs, /As 7 Regras de Ouro/);
  assert.match(traderRulesJs, /O que NÃO fazer no (?:Healthy Trend Trader|NINJA SWING TRADE)/i);
});

test('submódulos: possuem botão para retornar à Home de Mentalidade', () => {
  assert.match(traderZenJs, /onclick="go\('mindset'\)"/);
  assert.match(traderWisdomJs, /onclick="go\('mindset'\)"/);
  assert.match(emotionalIntellJs, /onclick="go\('mindset'\)"/);
  assert.match(traderProfileJs, /onclick="go\('mindset'\)"/);
  assert.match(traderRulesJs, /onclick="go\('mindset'\)"/);
});
