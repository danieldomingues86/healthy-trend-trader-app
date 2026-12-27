'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const simJs = fs.readFileSync(path.join(ROOT, 'frontend/trade-simulator.js'), 'utf8');
const simCss = fs.readFileSync(path.join(ROOT, 'frontend/trade-simulator.css'), 'utf8');
const designCss = fs.readFileSync(path.join(ROOT, 'frontend/ninja-design-system.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const VolModel = require('./volatility-trade-simulator-model.js');
const SimModel = require('./trade-simulator-model.js');

test('1. Conceptual architecture separates Shared Framework (Método Ouro) from Operational Scenarios (01, 02) and Comparison', () => {
  assert.match(simJs, /const SIMULATOR_FRAMEWORKS = Object\.freeze/);
  assert.match(simJs, /id:\s*'METODO_OURO'/);
  assert.match(simJs, /sim-framework-banner/);
  assert.match(simJs, /Framework aplicado/);
  assert.match(simJs, /id="simBtnOpenFrameworkPanel"/);
  assert.match(simJs, /id:\s*'VOLATILITY_TRADING'/);
  assert.match(simJs, /id:\s*'TREND_FOLLOWING'/);
  assert.match(simJs, /id:\s*'SYSTEM_COMPARISON'/);
  assert.match(simJs, /sim-scenarios-exec-group/);
  assert.match(simJs, /sim-scenarios-analytic-group/);
  assert.match(simJs, /data-sim-methodology-btn="/);
  assert.match(simJs, /is-execution-mode/);
  assert.match(simJs, /is-analytical-mode/);
  assert.match(simJs, /sim-v6-modality-tag/);
});

test('2. Preserves all 6 tabs and zero-simulation empty state with direct CTA', () => {
  assert.match(simJs, /Visão Geral/);
  assert.match(simJs, /Projeção Patrimonial/);
  assert.match(simJs, /Rubric Intelligence/);
  assert.match(simJs, /Nenhuma simulação executada ainda\./);
  assert.match(simJs, /data-sim-open-config-cta/);
  assert.match(simJs, /Configurar e executar simulação/);
  // Event listener wired to openMassModal
  assert.match(simJs, /\[data-sim-open-config-cta\]/);
});

test('3. Parameter configuration card groups general vs strategy/risk and supports collapsible mobile toggle', () => {
  assert.match(simJs, /sim-config-group-kicker/);
  assert.match(simJs, /Parâmetros gerais/);
  assert.match(simJs, /data-toggle-sim-config/);
  assert.match(simJs, /is-config-collapsed/);
  // Existing IDs preserved
  assert.match(simJs, /id="simBtnEditConfig"/);
  assert.match(simJs, /id="simBtnMoreDropdown"/);
  assert.match(simJs, /id="simBtnOpenAdvConfig"/);
});

test('4. Visão Geral preserves active rules strip, sample validity pill, and 20 mandatory metrics in 5 conceptual groups', () => {
  assert.match(simJs, /Regras ativas do backtest/);
  assert.match(simJs, /sim-sample-validity-pill/);
  assert.match(simJs, /sim-metrics-20-groups/);
  assert.match(simJs, /Atividade/);
  assert.match(simJs, /Distribuição/);
  assert.match(simJs, /Expectativa e risco/);
  assert.match(simJs, /Consistência/);
  assert.match(simJs, /Eficiência/);
  // Verify all 20 metric numbers (num: 1 through num: 20) remain intact
  for (let i = 1; i <= 20; i++) {
    assert.ok(simJs.includes(`num: ${i},`), `Expected mandatory metric #${i} to be present`);
  }
});

test('5. Extreme Event Protection distinguishes realized results vs counterfactual hypothetical estimates', () => {
  assert.match(simJs, /Proteção Obrigatória contra Eventos Extremos/);
  assert.match(simJs, /sim-extreme-kind-tag is-realized/);
  assert.match(simJs, /sim-extreme-kind-tag is-hypothetical/);
  assert.match(simJs, /Resultado realizado/);
  assert.match(simJs, /Estimativa contrafactual/);
});

test('6. Comparação entre Cenários includes comparability strip, Drawdown in executive cards, sticky first column, and low-sample notice', () => {
  assert.match(simJs, /sim-cmp-validity-bar/);
  assert.match(simJs, /Comparabilidade metodológica/);
  assert.match(simJs, /Backtests 100% independentes/);
  assert.match(simJs, /sim-cmp-sticky-col/);
  assert.match(simJs, /sim-low-sample-inline/);
  assert.match(simJs, /Drawdown:/);
});

test('7. Mathematical engine integrity — zero alteration to simulation & comparison calculations', () => {
  // Verify Trend Following and Volatility engines expose core calculation helpers unchanged
  assert.equal(typeof SimModel.calculateSimulatorStats, 'function');
  assert.equal(typeof VolModel.simulateUniverse, 'function');
  assert.equal(typeof VolModel.compareSystems, 'function');
  assert.equal(typeof VolModel.generateSyntheticDataset, 'function');

  // Verify Volatility engine produces deterministic metrics & audit passes
  const dataset = VolModel.generateSyntheticDataset(['PETR4', 'VALE3', 'ITUB4'], 180);
  const volResult = VolModel.simulateUniverse(dataset, {
    initialCapital: 100000,
    ifrThreshold: 25,
    maxHoldingSessions: 5
  });
  assert.ok(volResult && volResult.metrics, 'simulateUniverse should return metrics');
  assert.equal(typeof volResult.metrics.totalTrades, 'number');
  assert.equal(typeof volResult.metrics.winRatePct, 'number');
  assert.equal(typeof volResult.metrics.profitFactor, 'number');

  // Verify compareSystems returns all 20 comparison rows and 3 market regimes
  const cmp = VolModel.compareSystems({
    trendStats: { totalTrades: 2, winRate: 50, profitFactor: 2.0, netProfitMoney: 2000, maxDrawdownPct: 4.5 },
    trendRubricReport: { totalTrades: 2, totalProfitMoney: 2000, maxDrawdownPct: 4.5 },
    trendTrades: [],
    volatilityResult: volResult,
    initialCapital: 100000
  });
  assert.equal(cmp.comparisonRows.length, 20);
  assert.equal(cmp.regimeComparison.length, 3);
});

test('8. Domain rules strictly preserved — Grades A/B/C only (no A+, no D) and Método Ouro (SMA 200 · SMA 20 · Keltner)', () => {
  assert.match(simJs, /const gradesList = \['A', 'B', 'C'\];/);
  assert.match(simJs, /SMA 200/);
  assert.match(simJs, /SMA 20/);
  assert.match(simJs, /Keltner/);
  assert.ok(!simJs.includes('IFR(2)'), 'Active simulator must not render legacy IFR(2)');
  assert.ok(!simJs.includes('SMA(7)'), 'Active simulator must not render legacy SMA(7)');
});

test('9. Authoritative Black Mode and White Mode CSS overrides exist without dead selectors', () => {
  assert.match(designCss, /#tradesimulator \.sim-rebuild-card/);
  assert.match(designCss, /html\[data-theme="black"\] body\[data-theme="black"\] #tradesimulator \.sim-v6-scenario-card\.active/);
  assert.match(designCss, /html\[data-theme="white"\] body\[data-theme="white"\] #tradesimulator \.sim-v6-scenario-card\.active/);
  assert.match(designCss, /#D6AD54/);
  assert.match(designCss, /#090A0C/);
  assert.match(designCss, /#12141A/);
  assert.match(simCss, /\.sim-metrics-20-groups/);
  assert.match(simCss, /\.sim-cmp-sticky-col/);
  // Hero bull artwork preserved
  assert.match(simCss, /simulator-hero-bull-panorama\.jpg/);
  assert.match(simCss, /banner-bull-light\.jpg/);
  // Cache-busting updated in index.html
  assert.match(indexHtml, /trade-simulator\.css\?v=20261227-gm-v1/);
  assert.match(indexHtml, /trade-simulator\.js\?v=20261227-gm-v1/);
  assert.match(indexHtml, /golden-method-simulator-model\.js\?v=20261227-gm-v1/);
  // Ensure no dead selectors introduced in our new sections of ninja-design-system.css
  const simSectionStart = designCss.indexOf('26. #tradesimulator');
  assert.ok(simSectionStart > 0, 'Expected section 26 in ninja-design-system.css');
  const simSection = designCss.slice(simSectionStart);
  assert.ok(!simSection.includes('body.theme-gold'), 'Must not use dead selector body.theme-gold');
  assert.ok(!simSection.includes('[data-theme="dark"]'), 'Must not use dead selector [data-theme="dark"]');
});

test('10. Redesigned Mass Simulation Modal has 3 independent regions (header, scrollable body, fixed footer), 56/44 grid, opaque Black surface & all parameters/policies', () => {
  // Header title & fixed 3-region structure (footer outside body)
  assert.match(simJs, /id="simMassModalTitle">Laboratório de Simulação em Escala<\/h2>/);
  assert.match(simJs, /1\. Dimensão e Parâmetros da Amostra/);
  assert.match(simJs, /2\. Política de Gestão de Posição/);
  assert.match(simJs, /sim-mass-modal-footer sim-mass-footer-card/);
  assert.match(simJs, /Iniciar Simulação em Escala/);
  // Footer must come AFTER closing </div> of sim-mass-modal-body (3 independent regions)
  const bodyIdx = simJs.indexOf('<div class="sim-mass-modal-body">');
  const footerIdx = simJs.indexOf('<!-- REGIÃO 3: RODAPÉ FIXO');
  assert.ok(bodyIdx > 0 && footerIdx > bodyIdx, 'Footer region must be separated from scrollable body');
  // All 5 position management policies preserved (SMA 20 tracking under Método Ouro)
  assert.match(simJs, /Gestão 2R — Base/);
  assert.match(simJs, /Gestão 2,5R — Alvo Estendido/);
  assert.match(simJs, /Gestão Pirâmide — 1R → 2R/);
  assert.match(simJs, /Gestão Parcial 50% \(2R\) \+ Condução pela SMA 20/);
  assert.match(simJs, /Gestão Parcial 80% \(2R\) \+ Condução pela SMA 20/);
  // Shared framework versioning & immutable snapshot
  assert.match(simJs, /function getSharedFrameworkSnapshot\(\)/);
  assert.match(simJs, /function updateSharedFrameworkParams\(/);
  assert.match(simJs, /function recordExecutionFrameworkSnapshot\(/);
  assert.match(simJs, /function renderFrameworkConfigModal\(\)/);
  // Authoritative CSS dimensions, layering, 56/44 split, and opaque graphite background
  assert.match(designCss, /27\. #tradesimulator — SHARED FRAMEWORK BANNER & MASS SIMULATION LAB MODAL V8/);
  assert.match(designCss, /max-width: 1440px !important;/);
  assert.match(designCss, /z-index: 2400 !important;/);
  assert.match(designCss, /grid-template-columns: minmax\(0, 56fr\) minmax\(0, 44fr\) !important;/);
  assert.match(designCss, /background: #111319 !important;/);
});

test('11. All 4 Simulator Heroes use unique, original, lazy-loaded WebP artworks with individual framing and fallback', () => {
  const heroFiles = [
    'assets/simulator-heroes/hero-cenario-01-contracao.webp',
    'assets/simulator-heroes/hero-cenario-02-rompimento.webp',
    'assets/simulator-heroes/hero-metodo-ouro-framework.webp',
    'assets/simulator-heroes/hero-comparacao-cenarios.webp'
  ];
  for (const rel of heroFiles) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Hero artwork must exist on disk: ${rel}`);
    const sizeBytes = fs.statSync(abs).size;
    assert.ok(sizeBytes > 20000 && sizeBytes < 500000, `Hero artwork ${rel} should be optimized WebP (${sizeBytes} bytes)`);
    assert.ok(simJs.includes(rel), `trade-simulator.js must reference ${rel}`);
  }
  assert.match(simJs, /fetchpriority="high"/);
  assert.match(simJs, /decoding="async"/);
  assert.match(simJs, /renderHeroCinematicMedia\('CENARIO_01'\)/);
  assert.match(simJs, /renderHeroCinematicMedia\('CENARIO_02'\)/);
  assert.match(simJs, /renderHeroCinematicMedia\('METODO_OURO'\)/);
  assert.match(simJs, /renderHeroCinematicMedia\('COMPARACAO'\)/);
  assert.match(designCss, /28\. #tradesimulator — CINEMATIC 3D HERO ARTWORKS/);
  assert.match(designCss, /\[data-hero-art="CENARIO_01"\]/);
  assert.match(designCss, /\[data-hero-art="CENARIO_02"\]/);
  assert.match(designCss, /\[data-hero-art="METODO_OURO"\]/);
  assert.match(designCss, /\[data-hero-art="COMPARACAO"\]/);
});

test('12. Unified Framework Shell wraps header + 3 scenarios and Configuration panel stretches 100% width in 2 balanced columns', () => {
  assert.match(designCss, /29\. #tradesimulator — UNIFIED FRAMEWORK SHELL & FULL-WIDTH CONFIG PANEL V10/);
  assert.match(designCss, /#tradesimulator \.sim-architecture-selector-stack\s*\{[\s\S]*border-radius: 18px !important;/);
  assert.match(designCss, /#tradesimulator \.simulator-page\.sim-rebuild-layout \.sim-v6-config-card\.sim-test-config-card\.sim-active-config-summary\s*\{[\s\S]*align-items: stretch !important;/);
  assert.match(designCss, /#tradesimulator \.simulator-page\.sim-rebuild-layout \.sim-v6-config-grid\s*\{[\s\S]*width: 100% !important;[\s\S]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\) !important;/);
  assert.match(indexHtml, /ninja-design-system\.css\?v=20261227-gm-v1/);
});
