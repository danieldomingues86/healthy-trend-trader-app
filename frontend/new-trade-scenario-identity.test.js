const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, 'new-trade-scenario-identity.css'), 'utf8');
const OperationalScenariosModel = require('./operational-scenarios-model');

test('Novo Trade — Identidade Visual Dinâmica: escopo estrito SOMENTE na Etapa 1 (#tradeDataStage), preservando Etapas 2 e 3 intactas', () => {
  const posNinjaTheme = html.indexOf('frontend/ninja-theme-complete.css');
  const posDesignSys = html.indexOf('frontend/ninja-design-system.css');
  const posScenarioCss = html.indexOf('frontend/new-trade-scenario-identity.css');

  assert.ok(posScenarioCss > posNinjaTheme, 'new-trade-scenario-identity.css deve carregar após ninja-theme-complete.css');
  assert.ok(posScenarioCss > posDesignSys, 'new-trade-scenario-identity.css deve carregar após ninja-design-system.css');
  assert.ok(html.includes('<section class="page" id="newtrade" data-scenario="2">'));

  // Tokens Azul para data-scenario="1" e Verde para data-scenario="2" na Etapa 1 (White + Black)
  assert.ok(css.includes('#newtrade[data-scenario="1"] #tradeDataStage'));
  assert.ok(css.includes('#newtrade[data-scenario="2"] #tradeDataStage'));
  assert.ok(css.includes('--nt-sc-accent: #0284c7;'));
  assert.ok(css.includes('--nt-sc-accent: #38bdf8;'));
  assert.ok(css.includes('--nt-sc-accent: #059669;'));
  assert.ok(css.includes('--nt-sc-accent: #34d399;'));

  // Cobertura da Etapa 1: fundo, cards de cenário, inputs, selects e textarea
  assert.ok(css.includes('#tradeDataStage:not(.is-blacklist-blocked)'));
  assert.ok(css.includes('#tradeDataStage:not(.is-blacklist-blocked) #workbenchData .field select'));
  assert.ok(css.includes('#tradeDataStage:not(.is-blacklist-blocked) #workbenchData .field input'));
  assert.ok(css.includes('#tradeDataStage:not(.is-blacklist-blocked) #workbenchData .field textarea'));
  assert.ok(css.includes('#tradeDataStage .nt-scenario-card:not(.is-active)'));
  assert.ok(
    html.includes("formGrid.insertAdjacentElement('afterend',section)"),
    'Componente de imagem (trade-screenshot-section) deve ficar abaixo de todos os campos (.form-grid)'
  );

  // Garante que cabeçalho superior, Etapa 2 e Etapa 3 NÃO possuem nenhum seletor CSS neste arquivo
  const cssWithoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!cssWithoutComments.includes('#tradeRubricStage'), 'Etapa 2 não deve ser estilizada pelo CSS de cenário');
  assert.ok(!cssWithoutComments.includes('#tradeSizerStage'), 'Etapa 3 não deve ser estilizada pelo CSS de cenário');
  assert.ok(!cssWithoutComments.includes('.trade-workbench-head'), 'Cabeçalho superior não deve ser estilizado pelo CSS de cenário');
  assert.ok(!cssWithoutComments.includes('.rubric-criterion'), 'Checklist da Etapa 2 não deve ser estilizado pelo CSS de cenário');
  assert.ok(!cssWithoutComments.includes('.layer-prism'), 'Cards da Etapa 3 não devem ser estilizados pelo CSS de cenário');
});

test('Novo Trade — Identidade Visual Dinâmica: troca Cenário 1 <-> Cenário 2 atualiza data-scenario e Etapa 1 sem estado residual', () => {
  const startIdx = html.indexOf('function resolveScenarioMeta(raw){');
  const endIdx = html.indexOf('window.populateTradeSetupOptions=function');
  assert.ok(startIdx > 0 && endIdx > startIdx);
  const snippet = html.slice(startIdx, endIdx);

  const elements = {
    newtrade: { dataset: { scenario: '2' }, classList: makeClassList() },
    tradeOperationalScenario: { value: 'CENARIO_02_ROMPIMENTO_EXPANSAO' },
    tradeStrategyType: { value: 'CENARIO_02_ROMPIMENTO_EXPANSAO' },
    tradeActiveStrategyBadge: { className: '', textContent: '' },
    tradeRubricScenarioBadge: { className: '', innerHTML: '' },
    tradeSummaryScenarioBadge: { className: '', innerHTML: '' },
    tradeDataStage: { classList: makeClassList(['is-volatility-mode']) }
  };
  const rubricEyebrow = { textContent: '' };

  const ctx = {
    window: {},
    osc: OperationalScenariosModel,
    SC1_ID: 'CENARIO_01_CONTRACAO_RETOMADA',
    SC2_ID: 'CENARIO_02_ROMPIMENTO_EXPANSAO',
    sc1Meta: OperationalScenariosModel.getScenarioById('CENARIO_01_CONTRACAO_RETOMADA'),
    sc2Meta: OperationalScenariosModel.getScenarioById('CENARIO_02_ROMPIMENTO_EXPANSAO'),
    document: {
      getElementById: (id) => elements[id] || null,
      querySelector: (sel) => (sel.includes('.rubric-head .eyebrow') ? rubricEyebrow : null)
    }
  };
  vm.runInNewContext(snippet, ctx);

  ctx.window.syncNewTradeScenarioIndicators('CENARIO_01_CONTRACAO_RETOMADA');
  assert.strictEqual(elements.newtrade.dataset.scenario, '1');
  assert.strictEqual(elements.tradeDataStage.classList.contains('is-scenario-01'), true);
  assert.strictEqual(elements.tradeDataStage.classList.contains('is-scenario-02'), false);
  assert.strictEqual(elements.tradeDataStage.classList.contains('is-volatility-mode'), false);

  ctx.window.syncNewTradeScenarioIndicators('CENARIO_02_ROMPIMENTO_EXPANSAO');
  assert.strictEqual(elements.newtrade.dataset.scenario, '2');
  assert.strictEqual(elements.tradeDataStage.classList.contains('is-scenario-02'), true);
  assert.strictEqual(elements.tradeDataStage.classList.contains('is-scenario-01'), false);
});

function makeClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    toggle: (c, force) => {
      const shouldAdd = force === undefined ? !set.has(c) : Boolean(force);
      if (shouldAdd) set.add(c);
      else set.delete(c);
      return shouldAdd;
    },
    contains: (c) => set.has(c)
  };
}
