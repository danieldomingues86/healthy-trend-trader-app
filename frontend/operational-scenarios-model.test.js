'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const OperationalScenariosModel = require('./operational-scenarios-model.js');
const SetupTriggersCatalog = require('./setup-triggers-catalog.js');
const StrategyWorkspaceModel = require('./strategy-workspace-model.js');

const root = path.resolve(__dirname, '..');
const migrationSql = fs.readFileSync(
  path.join(root, 'backend', 'db', 'migrations', '049_metodo_ouro_operational_scenarios.sql'),
  'utf8'
);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const tradesBackend = fs.readFileSync(path.join(root, 'backend', 'src', 'trades.js'), 'utf8');

test('Método Ouro 02/10: expõe exclusivamente os 2 cenários oficiais com rótulos e classificações auxiliares', () => {
  const active = OperationalScenariosModel.getActiveScenarios();
  assert.strictEqual(active.length, 2);
  assert.deepStrictEqual(active.map((s) => s.id), [
    'CENARIO_01_CONTRACAO_RETOMADA',
    'CENARIO_02_ROMPIMENTO_EXPANSAO'
  ]);
  assert.strictEqual(active[0].label, 'Cenário 01 — Contração e Retomada');
  assert.strictEqual(active[0].classification, 'Volatilidade');
  assert.strictEqual(active[1].label, 'Cenário 02 — Rompimento e Expansão');
  assert.strictEqual(active[1].classification, 'Tendência');
});

test('Método Ouro 02/10: novas operações rejeitam categoricamente IFR2/FR2 e valores inválidos', () => {
  for (const bad of [
    { setupTrigger: 'IFR2' },
    { setupTrigger: 'FR2' },
    { setupTrigger: 'VOLATILITY_SWING_IFR2' },
    { setup: 'Volatility Swing — IFR2' },
    { strategyType: 'IFR2' },
    { operationalScenario: 'MEAN_REVERSION' },
    { operationalScenario: 'ESTRATEGIA_INEXISTENTE' }
  ]) {
    const res = OperationalScenariosModel.validateNewOperationInput(bad);
    assert.strictEqual(res.valid, false, `Deve rejeitar payload legado/inválido: ${JSON.stringify(bad)}`);
    assert.ok(res.error);
  }

  const c1 = OperationalScenariosModel.validateNewOperationInput({
    operationalScenario: 'CENARIO_01_CONTRACAO_RETOMADA',
    setupTrigger: '123_COMPRA'
  });
  assert.strictEqual(c1.valid, true);
  assert.strictEqual(c1.scenarioId, 'CENARIO_01_CONTRACAO_RETOMADA');

  const c2 = OperationalScenariosModel.validateNewOperationInput({
    operationalScenario: 'CENARIO_02_ROMPIMENTO_EXPANSAO',
    setupTrigger: 'BREAKOUT'
  });
  assert.strictEqual(c2.valid, true);
  assert.strictEqual(c2.scenarioId, 'CENARIO_02_ROMPIMENTO_EXPANSAO');
});

test('Método Ouro 02/10: catálogo de gatilhos remove IFR2 das opções selecionáveis mantendo leitura histórica', () => {
  const all = SetupTriggersCatalog.getAllTriggers('volatility_trading');
  assert.ok(!all.some((t) => t.id === 'IFR2'), 'getAllTriggers não deve expor IFR2');

  const opts = SetupTriggersCatalog.getTriggerOptions('volatility_trading', 'Long');
  assert.ok(!opts.some((t) => t.value === 'IFR2'), 'getTriggerOptions não deve expor IFR2');

  assert.strictEqual(SetupTriggersCatalog.isValidTrigger('IFR2'), false);
  assert.strictEqual(SetupTriggersCatalog.isValidTrigger('FR2'), false);
  assert.strictEqual(SetupTriggersCatalog.isValidTrigger('VOLATILITY_SWING_IFR2'), false);
  assert.strictEqual(SetupTriggersCatalog.isValidTrigger('123_COMPRA'), true);
  assert.ok(SetupTriggersCatalog.getTriggerLabel('IFR2').includes('Legado'));
});

test('Método Ouro 02/10: histórico legado IFR2/FR2 e registros sem classificação são preservados fora das estatísticas ativas', () => {
  const legacyIfr2 = OperationalScenariosModel.classifyHistoricalRecord({
    id: 't1',
    strategy_type: 'VOLATILITY_TRADING',
    setup_trigger: 'VOLATILITY_SWING_IFR2',
    setup: 'Volatility Swing — IFR2'
  });
  assert.strictEqual(legacyIfr2.isLegacy, true);
  assert.strictEqual(legacyIfr2.legacyTag, 'LEGADO_IFR2');
  assert.strictEqual(legacyIfr2.scenarioId, null);
  assert.strictEqual(legacyIfr2.includeInActiveStats, false);

  const unclassified = OperationalScenariosModel.classifyHistoricalRecord({
    id: 't2',
    strategy_type: 'DESCONHECIDA'
  });
  assert.strictEqual(unclassified.isLegacy, true);
  assert.strictEqual(unclassified.legacyTag, 'NAO_CLASSIFICADO_LEGADO');
  assert.strictEqual(unclassified.includeInActiveStats, false);

  const validTrend = OperationalScenariosModel.classifyHistoricalRecord({
    id: 't3',
    strategy_type: 'TREND_FOLLOWING',
    setup_trigger: '123_COMPRA'
  });
  assert.strictEqual(validTrend.isLegacy, false);
  assert.strictEqual(validTrend.scenarioId, 'CENARIO_02_ROMPIMENTO_EXPANSAO');
  assert.strictEqual(validTrend.includeInActiveStats, true);
});

test('Método Ouro 02/10: migration 049 é idempotente, aditiva e não apaga histórico', () => {
  assert.ok(migrationSql.includes('ADD COLUMN IF NOT EXISTS operational_scenario'));
  assert.ok(migrationSql.includes('ADD COLUMN IF NOT EXISTS legacy_strategy_tag'));
  assert.ok(migrationSql.includes('CENARIO_01_CONTRACAO_RETOMADA'));
  assert.ok(migrationSql.includes('CENARIO_02_ROMPIMENTO_EXPANSAO'));
  assert.ok(migrationSql.includes('LEGADO_IFR2'));
  assert.ok(migrationSql.includes('NAO_CLASSIFICADO_LEGADO'));
  assert.ok(!/\bDELETE\s+FROM\b/i.test(migrationSql), 'Migração nunca deve apagar trades históricos');
  assert.ok(!/\bTRUNCATE\b/i.test(migrationSql), 'Migração nunca deve truncar tabelas');
});

test('Método Ouro 02/10: backend trades.js, workspace e index.html consolidam os 2 cenários sem IFR2 ativo', () => {
  assert.ok(tradesBackend.includes('OperationalScenariosModel.validateNewOperationInput'));
  assert.ok(!tradesBackend.includes("setupTrigger = 'VOLATILITY_SWING_IFR2'"));
  assert.ok(html.includes('frontend/operational-scenarios-model.js'));
  assert.ok(html.includes('CENARIO_01_CONTRACAO_RETOMADA'));
  assert.ok(html.includes('CENARIO_02_ROMPIMENTO_EXPANSAO'));

  const cfg1 = StrategyWorkspaceModel.getStrategyConfig('volatility_trading');
  const cfg2 = StrategyWorkspaceModel.getStrategyConfig('trend_following');
  assert.strictEqual(cfg1.label, 'Cenário 01 — Contração e Retomada');
  assert.strictEqual(cfg1.classification, 'Volatilidade');
  assert.strictEqual(cfg2.label, 'Cenário 02 — Rompimento e Expansão');
  assert.strictEqual(cfg2.classification, 'Tendência');
});

test('Método Ouro 04/10: Novo Trade expõe copy oficial dos dois cenários em OperationalScenariosModel', () => {
  assert.strictEqual(OperationalScenariosModel.NEW_TRADE_SELECTOR_COPY.title, 'Qual cenário você identificou?');
  assert.strictEqual(
    OperationalScenariosModel.NEW_TRADE_SELECTOR_COPY.description,
    'Identifique o comportamento do preço em relação à estrutura das SMAs 20 e 200 e à Banda de Keltner.'
  );

  const sc1 = OperationalScenariosModel.getScenarioById('CENARIO_01_CONTRACAO_RETOMADA');
  assert.strictEqual(sc1.title, 'CENÁRIO 01 — CONTRAÇÃO E RETOMADA');
  assert.strictEqual(sc1.secondaryTag, 'VOLATILIDADE');
  assert.strictEqual(sc1.subtitle, '1-2-3 de Compra');
  assert.strictEqual(sc1.summary, 'Comprar na contração, buscando a retomada.');
  assert.ok(sc1.cardDescription.includes('SMA 20 e SMA 200 alinhadas'));
  assert.ok(sc1.cardDescription.includes('1-2-3 de compra'));

  const sc2 = OperationalScenariosModel.getScenarioById('CENARIO_02_ROMPIMENTO_EXPANSAO');
  assert.strictEqual(sc2.title, 'CENÁRIO 02 — ROMPIMENTO E EXPANSÃO');
  assert.strictEqual(sc2.secondaryTag, 'TENDÊNCIA');
  assert.strictEqual(sc2.subtitle, 'Estouro da Banda');
  assert.strictEqual(sc2.summary, 'Operar a expansão, buscando a continuidade.');
  assert.ok(sc2.cardDescription.includes('rompe a Banda de Keltner'));
});

test('Método Ouro 04/10: Novo Trade remove opções antigas, persiste cenário nas 3 etapas e não altera risco silenciosamente', () => {
  const wsCss = fs.readFileSync(path.join(__dirname, 'strategy-workspace.css'), 'utf8');
  const themeCss = fs.readFileSync(path.join(__dirname, 'ninja-theme-complete.css'), 'utf8');

  // Etapa 1 exibe os dois cenários oficiais e remove rótulos antigos de seleção
  assert.ok(html.includes('id="btnScenario01"'));
  assert.ok(html.includes('id="btnScenario02"'));
  assert.ok(html.includes('id="tradeOperationalScenario"'));
  assert.ok(!html.includes('Volatility Trading (IFR2 · Reversão à Média)'));
  assert.ok(!html.includes('🌿 Trend Following (Tendência)'));

  // Etapas 2 e 3 mantêm o cenário visível
  assert.ok(html.includes('id="tradeRubricScenarioBadge"'));
  assert.ok(html.includes('id="tradeSummaryScenarioBadge"'));
  assert.ok(html.includes('syncNewTradeScenarioIndicators'));

  // Payload persiste operationalScenario sem fallback IFR2 nem risco zerado silencioso
  assert.ok(html.includes('operational_scenario: operationalScenario'));
  assert.ok(!html.includes("rubricVersion: isVol ? 'volatility-ifr2-v1.0' : 'trend-v2.0'"));
  assert.ok(!html.includes("N/D (Saída na SMA7)"));
  assert.ok(!html.includes("R$ 0,00 (Saída na SMA7/D7)"));

  // Responsividade, tooltips (ⓘ) e temas Black/White
  assert.ok(wsCss.includes('.nt-scenario-grid'));
  assert.ok(wsCss.includes('.nt-scenario-tooltip'));
  assert.ok(wsCss.includes('.nt-scenario-info-btn'));
  assert.ok(wsCss.includes('@media (max-width: 560px)'));
  assert.ok(html.includes('id="btnScenarioInfo01"'));
  assert.ok(html.includes('id="tooltipScenario01"'));
  assert.ok(html.includes('toggleScenarioTooltip'));
  assert.ok(themeCss.includes('html[data-theme="black"] body[data-theme="black"] #newtrade .nt-scenario-card'));
  assert.ok(themeCss.includes('html[data-theme="black"] body[data-theme="black"] #newtrade .nt-scenario-tooltip'));
});

test('Método Ouro 05/10: rubricas por cenário separam critérios exclusivos, compartilham comuns e eliminam IFR2/SMA 7', () => {
  const TradingRubrics = require('./trading-rubrics');

  const c1 = TradingRubrics.getRubricCriteriaForStrategy('CENARIO_01_CONTRACAO_RETOMADA');
  const c2 = TradingRubrics.getRubricCriteriaForStrategy('CENARIO_02_ROMPIMENTO_EXPANSAO');
  const cVol = TradingRubrics.getRubricCriteriaForStrategy('VOLATILITY_TRADING');

  const keys1 = c1.map(item => item.key);
  const keys2 = c2.map(item => item.key);

  // Soma exatamente 100 pontos em ambos os cenários
  assert.strictEqual(c1.reduce((s, x) => s + x.weight, 0), 100);
  assert.strictEqual(c2.reduce((s, x) => s + x.weight, 0), 100);

  // Critérios exclusivos não se misturam
  assert.deepStrictEqual(keys1, [
    'structureSma20_200',
    'marketCycle',
    'keltnerContraction',
    'volatility',
    'trigger123Buy',
    'fundamentalScore'
  ]);
  assert.deepStrictEqual(keys2, [
    'structureBreakoutSma20_200',
    'marketCycle',
    'keltnerBreakoutExpansion',
    'volatility',
    'breakoutTriggerContinuity',
    'fundamentalScore'
  ]);

  // Critérios comuns compartilhados sem duplicação
  const shared1 = c1.filter(x => x.shared).map(x => x.key);
  const shared2 = c2.filter(x => x.shared).map(x => x.key);
  assert.deepStrictEqual(shared1, ['marketCycle', 'volatility', 'fundamentalScore']);
  assert.deepStrictEqual(shared2, ['marketCycle', 'volatility', 'fundamentalScore']);

  // Nenhum critério IFR2/FR2 ou SMA 7 permanece ativo (nem mesmo via alias legado VOLATILITY_TRADING)
  const allActiveText = [...c1, ...c2, ...cVol].map(x => `${x.key} ${x.label} ${x.description || ''}`).join(' ');
  assert.ok(!/ifr\s*2|fr\s*2|sma\s*7|meanReversionTrigger|distanceShortMa/i.test(allActiveText));

  // Cálculo rastreável para Cenário 01 (Grade A com todos excelentes + mercado saudável)
  const res1A = TradingRubrics.calculateRubric({
    operationalScenario: 'CENARIO_01_CONTRACAO_RETOMADA',
    marketCycleRegime: 'healthy',
    ratings: {
      structureSma20_200: 'good',
      keltnerContraction: 'good',
      volatility: 'good',
      trigger123Buy: 'good',
      fundamentalScore: 'good'
    }
  });
  assert.strictEqual(res1A.operationalScenario, 'CENARIO_01_CONTRACAO_RETOMADA');
  assert.strictEqual(res1A.rubricVersion, 'metodo-ouro-cenario01-v1');
  assert.strictEqual(res1A.score, 100);
  assert.strictEqual(res1A.grade, 'A');
  assert.strictEqual(res1A.riskBudgetPct, 0.004);
  assert.strictEqual(res1A.blockReason, null);

  // Cálculo rastreável para Cenário 02 (incompleto bloqueia com Grade D e risco 0%)
  const res2Incomplete = TradingRubrics.calculateRubric({
    operationalScenario: 'CENARIO_02_ROMPIMENTO_EXPANSAO',
    marketCycleRegime: 'healthy',
    ratings: {
      structureBreakoutSma20_200: 'good',
      volatility: 'good'
    }
  });
  assert.strictEqual(res2Incomplete.operationalScenario, 'CENARIO_02_ROMPIMENTO_EXPANSAO');
  assert.strictEqual(res2Incomplete.rubricVersion, 'metodo-ouro-cenario02-v1');
  assert.strictEqual(res2Incomplete.complete, false);
  assert.strictEqual(res2Incomplete.grade, 'D');
  assert.strictEqual(res2Incomplete.riskBudgetPct, 0);
  assert.ok(res2Incomplete.blockReason && res2Incomplete.blockReason.includes('checklist'));

  // Cálculo rastreável para Cenário 02 (Grade A completo)
  const res2A = TradingRubrics.calculateRubric({
    operationalScenario: 'CENARIO_02_ROMPIMENTO_EXPANSAO',
    marketCycleRegime: 'healthy',
    ratings: {
      structureBreakoutSma20_200: 'good',
      keltnerBreakoutExpansion: 'good',
      volatility: 'good',
      breakoutTriggerContinuity: 'good',
      fundamentalScore: 'good'
    }
  });
  assert.strictEqual(res2A.score, 100);
  assert.strictEqual(res2A.grade, 'A');
  assert.strictEqual(res2A.riskBudgetPct, 0.004);

  // Sem referências a meanReversionTrigger ou distanceShortMa nos rótulos ativos do Novo Trade
  assert.ok(!html.includes("meanReversionTrigger:'Gatilho de Sobrevenda (IFR 2)'"));
  assert.ok(!html.includes("distanceShortMa:'Afastamento da Média Curta (SMA 7)'"));
});

test('Método Ouro 06/10: Leitura de Mercado, Gráficos e Scanner alinham hierarquia e 3 estágios sem recomendação automática', () => {
  const MarketReadingModel = require('./market-reading-model');
  const OpportunityRadarModel = require('./opportunity-radar-model');
  const tickerChartSrc = fs.readFileSync(path.join(__dirname, 'ticker-chart.js'), 'utf8');
  const radarSrc = fs.readFileSync(path.join(__dirname, 'opportunity-radar.js'), 'utf8');

  // 1. Leitura de Mercado: hierarquia Estrutura -> Tracking -> Oscilação
  assert.strictEqual(MarketReadingModel.HIERARCHY_GUIDE.length, 3);
  assert.strictEqual(MarketReadingModel.HIERARCHY_GUIDE[0].id, 'STRUCTURE');
  assert.strictEqual(MarketReadingModel.HIERARCHY_GUIDE[1].id, 'TRACKING');
  assert.strictEqual(MarketReadingModel.HIERARCHY_GUIDE[2].id, 'OSCILLATION');

  const hContract = MarketReadingModel.evaluateMarketHierarchy({
    structureAlignment: 'BULLISH_ALIGNED',
    aboveSma20: true,
    bandState: 'CONTRACAO_DENTRO_BANDA'
  });
  assert.strictEqual(hContract.associatedScenario, 'CENARIO_01_CONTRACAO_RETOMADA');
  assert.strictEqual(hContract.isConfirmedOpportunity, false);
  assert.strictEqual(hContract.requiresTriggerConfirmation, true);

  const hExpand = MarketReadingModel.evaluateMarketHierarchy({
    structureAlignment: 'BULLISH_ALIGNED',
    aboveSma20: true,
    bandState: 'EXPANSAO_ACIMA_BANDA'
  });
  assert.strictEqual(hExpand.associatedScenario, 'CENARIO_02_ROMPIMENTO_EXPANSAO');
  assert.strictEqual(hExpand.isConfirmedOpportunity, false);

  // 2. Gráficos: padrão SMA 200 + SMA 20 + Keltner, sem SMA 7 ou IFR2 nos templates vigentes
  assert.ok(tickerChartSrc.includes('SMA 200 (Estrutura)'));
  assert.ok(tickerChartSrc.includes('SMA 20 (Tracking · Centro Keltner)'));
  assert.ok(tickerChartSrc.includes('Banda de Keltner (SMA 20 ± 2×ATR)'));
  assert.ok(!tickerChartSrc.includes('SMA 7 (Curta / Rastreio)'));
  assert.ok(!tickerChartSrc.includes('<span>Preço acima da SMA 7</span>'));

  // 3. Scanner / Radar: 2 cenários + 3 estágios + sem recomendação automática + sem IFR2
  const rObs = OpportunityRadarModel.classifyGoldenMethodOpportunity({
    structureContext: { structureAlignment: 'TRANSITION', bandState: 'CONTRACAO_DENTRO_BANDA' }
  });
  assert.strictEqual(rObs.scenarioId, null);
  assert.strictEqual(rObs.stageCode, 'EM_OBSERVACAO');
  assert.strictEqual(rObs.isAutomaticRecommendation, false);

  const rCond = OpportunityRadarModel.classifyGoldenMethodOpportunity({
    structureContext: { structureAlignment: 'BULLISH_ALIGNED', bandState: 'CONTRACAO_DENTRO_BANDA' },
    triggerConfirmed: false
  });
  assert.strictEqual(rCond.scenarioId, 'CENARIO_01_CONTRACAO_RETOMADA');
  assert.strictEqual(rCond.stageCode, 'CONDICAO_IDENTIFICADA');
  assert.strictEqual(rCond.isAutomaticRecommendation, false);

  const rTrig = OpportunityRadarModel.classifyGoldenMethodOpportunity({
    structureContext: { structureAlignment: 'BULLISH_ALIGNED', bandState: 'CONTRACAO_DENTRO_BANDA' },
    triggerCode: '123_COMPRA',
    triggerConfirmed: true
  });
  assert.strictEqual(rTrig.scenarioId, 'CENARIO_01_CONTRACAO_RETOMADA');
  assert.strictEqual(rTrig.stageCode, 'GATILHO_CONFIRMADO');
  assert.strictEqual(rTrig.isAutomaticRecommendation, false);

  // IFR2 nunca confirma gatilho no Radar
  const rIfr2 = OpportunityRadarModel.classifyGoldenMethodOpportunity({
    structureContext: { structureAlignment: 'BULLISH_ALIGNED', bandState: 'CONTRACAO_DENTRO_BANDA' },
    triggerCode: 'IFR2',
    triggerConfirmed: true
  });
  assert.strictEqual(rIfr2.stageCode, 'CONDICAO_IDENTIFICADA');
  assert.strictEqual(rIfr2.triggerCode, null);

  assert.ok(!radarSrc.includes('root.__pendingChartIndicatorIfr2 = true;'));
  assert.ok(!radarSrc.includes('VOLATILITY TRADING — RADAR DE SOBREVENDA'));
  assert.ok(radarSrc.includes('Método Ouro · Dois Cenários'));
});

test('Método Ouro 07/10: Diário de Trader registra cenários, contexto SMA/Keltner, filtra, exporta e preserva legado IFR2', () => {
  const JournalV2Model = require('./journal-v2-model');
  const JournalExportModel = require('./journal-export-model');
  const journalUiSrc = fs.readFileSync(path.join(__dirname, 'journal-v2.js'), 'utf8');

  // 1. Novo trade no Cenário 01 com contexto completo Método Ouro
  const t1 = JournalV2Model.createTrade({
    ticker: 'WEGE3',
    operationalScenario: 'CENARIO_01_CONTRACAO_RETOMADA',
    setupTrigger: '123_COMPRA',
    smaStructureContext: 'Preço > SMA 20 > SMA 200',
    keltnerRelation: 'Contração dentro da Banda (SMA 20)',
    triggerConfirmed: true
  });
  assert.strictEqual(t1.operationalScenario, 'CENARIO_01_CONTRACAO_RETOMADA');
  assert.strictEqual(t1.legacyStrategyTag, null);
  assert.strictEqual(t1.smaStructureContext, 'Preço > SMA 20 > SMA 200');
  assert.strictEqual(t1.keltnerRelation, 'Contração dentro da Banda (SMA 20)');
  assert.strictEqual(t1.triggerConfirmed, true);

  // 2. Novo trade no Cenário 02
  const t2 = JournalV2Model.createTrade({
    ticker: 'PETR4',
    operationalScenario: 'CENARIO_02_ROMPIMENTO_EXPANSAO',
    setupTrigger: 'BREAKOUT',
    smaStructureContext: 'SMA 20 > SMA 200',
    keltnerRelation: 'Rompimento acima da Banda',
    triggerConfirmed: false
  });
  assert.strictEqual(t2.operationalScenario, 'CENARIO_02_ROMPIMENTO_EXPANSAO');
  assert.strictEqual(t2.triggerConfirmed, false);

  // 3. Registro histórico IFR2 preservado como LEGADO_IFR2, nunca convertido para Cenário 01 ou 02
  const legacyIfr2 = { id: 'old-1', ticker: 'VALE3', strategyType: 'VOLATILITY_TRADING', setupTrigger: 'IFR2', setup: 'Volatility Swing — IFR2' };
  const legacyUnclassified = { id: 'old-2', ticker: 'ITUB4', setup: 'Manual' };
  const clsIfr2 = JournalV2Model.classifyTradeScenario(legacyIfr2);
  assert.strictEqual(clsIfr2.isLegacy, true);
  assert.strictEqual(clsIfr2.legacyTag, 'LEGADO_IFR2');
  assert.strictEqual(clsIfr2.scenarioId, null);

  const clsUncl = JournalV2Model.classifyTradeScenario(legacyUnclassified);
  assert.strictEqual(clsUncl.isLegacy, true);
  assert.strictEqual(clsUncl.legacyTag, 'NAO_CLASSIFICADO_LEGADO');

  // 4. Filtros e agrupamentos separam ativos de legado
  const allTrades = [t1, t2, legacyIfr2, legacyUnclassified];
  assert.strictEqual(JournalV2Model.filterTradesByScenario(allTrades, 'CENARIO_01_CONTRACAO_RETOMADA').length, 1);
  assert.strictEqual(JournalV2Model.filterTradesByScenario(allTrades, 'CENARIO_02_ROMPIMENTO_EXPANSAO').length, 1);
  assert.strictEqual(JournalV2Model.filterTradesByScenario(allTrades, 'LEGADO_IFR2').length, 1);
  assert.strictEqual(JournalV2Model.filterTradesByScenario(allTrades, 'NAO_CLASSIFICADO_LEGADO').length, 1);

  const grouped = JournalV2Model.groupTradesByScenario(allTrades);
  assert.strictEqual(grouped.CENARIO_01_CONTRACAO_RETOMADA.length, 1);
  assert.strictEqual(grouped.CENARIO_02_ROMPIMENTO_EXPANSAO.length, 1);
  assert.strictEqual(grouped.LEGADO_IFR2.length, 1);
  assert.strictEqual(grouped.NAO_CLASSIFICADO_LEGADO.length, 1);

  // 5. Exportações Markdown e JSON exibem cenários oficiais, contexto Método Ouro e preservam legado
  const records = [{ date: '2026-12-15', trades: [t1, legacyIfr2] }];
  const md = JournalExportModel.toMarkdown(records, { content: 'all' });
  assert.ok(md.includes('Cenário 01 — Contração e Retomada (Volatilidade)'));
  assert.ok(md.includes('Estrutura SMA 20/200: Preço > SMA 20 > SMA 200'));
  assert.ok(md.includes('Banda de Keltner: Contração dentro da Banda (SMA 20)'));
  assert.ok(md.includes('Confirmação do gatilho: Confirmado'));
  assert.ok(md.includes('Legado · IFR2/FR2 (Histórico)'));

  const jsonParsed = JSON.parse(JournalExportModel.toJson(records, { content: 'all' }));
  assert.strictEqual(jsonParsed.records[0].trades[0].operationalScenario, 'CENARIO_01_CONTRACAO_RETOMADA');
  assert.strictEqual(jsonParsed.records[0].trades[1].legacyStrategyTag, 'LEGADO_IFR2');
  assert.strictEqual(jsonParsed.records[0].trades[1].operationalScenario, null);

  // 6. UI do Diário remove IFR2 da criação de novos trades e inclui campos Método Ouro
  assert.ok(!journalUiSrc.includes("{ id: 'IFR2', name: 'IFR2 (Volatilidade)' }"));
  assert.ok(journalUiSrc.includes('id="jv-modal-scenario"'));
  assert.ok(journalUiSrc.includes('data-trade-field="smaStructureContext"'));
  assert.ok(journalUiSrc.includes('data-trade-field="keltnerRelation"'));
  assert.ok(journalUiSrc.includes('data-trade-set="triggerConfirmed"'));
});

test('Método Ouro 08/10: Painel da Verdade calcula performance independente por cenário, amostra, MAE/MFE e reconcilia legado', () => {
  const TruthPanelModel = require('./truth-panel-model');
  const JournalV2Model = require('./journal-v2-model');
  const truthUiSrc = fs.readFileSync(path.join(__dirname, 'truth-panel.js'), 'utf8');

  const mkClosedTrade = (id, ticker, strategyType, setup, entry, stop, exit, qty, closedAt, extra = {}) => ({
    id,
    ticker,
    status: 'closed',
    direction: 'long',
    strategy_type: strategyType,
    setup,
    entry_price: entry,
    execution_price: entry,
    stop_price: stop,
    executed_quantity: qty,
    executed_at: '2026-10-01T13:00:00Z',
    closed_at: closedAt,
    events: [
      { type: 'entry', at: '2026-10-01T13:00:00Z', price: entry, qty, stop },
      { type: 'close', at: closedAt, price: exit, qty }
    ],
    metadata: { ...extra }
  });

  const sampleTrades = [
    mkClosedTrade('sc1-a', 'WEGE3', 'CENARIO_01_CONTRACAO_RETOMADA', '1-2-3 de Compra', 40, 38, 46, 100, '2026-10-10T18:00:00Z', { maeR: -0.4, mfeR: 3.2 }),
    mkClosedTrade('sc1-b', 'ITUB4', 'CENARIO_01_CONTRACAO_RETOMADA', '1-2-3 de Compra', 30, 29, 29, 100, '2026-10-12T18:00:00Z', { maeR: -1.0, mfeR: 0.3 }),
    mkClosedTrade('sc2-a', 'PETR4', 'CENARIO_02_ROMPIMENTO_EXPANSAO', 'Breakout', 35, 33, 41, 100, '2026-11-05T18:00:00Z', { maeR: -0.2, mfeR: 3.5 }),
    mkClosedTrade('leg-1', 'VALE3', 'VOLATILITY_TRADING', 'IFR2', 60, 58, 63, 100, '2026-09-15T18:00:00Z'),
    mkClosedTrade('leg-2', 'BBAS3', '', 'Antigo', 25, 24, 26, 100, '2026-08-15T18:00:00Z')
  ];

  // 1. Comparativo separa Cenário 01, Cenário 02 e legados sem misturar
  const cmp = TruthPanelModel.calculateScenarioComparison(sampleTrades, 100000);
  const sc1 = cmp.scenarios.CENARIO_01_CONTRACAO_RETOMADA;
  const sc2 = cmp.scenarios.CENARIO_02_ROMPIMENTO_EXPANSAO;
  const legIfr2 = cmp.legacy.LEGADO_IFR2;
  const legUncl = cmp.legacy.NAO_CLASSIFICADO_LEGADO;

  assert.strictEqual(sc1.totalTrades, 2);
  assert.strictEqual(sc1.sampleSize, 2);
  assert.ok(sc1.sampleWarning && sc1.sampleWarning.includes('Amostra reduzida'));
  assert.strictEqual(sc1.winRatePct, 50);
  assert.strictEqual(sc1.avgResult, 250);
  assert.strictEqual(sc1.medianResult, 250);
  assert.strictEqual(sc1.profitFactor, 6);
  assert.strictEqual(sc1.avgMaeR, -0.7);
  assert.strictEqual(sc1.avgMfeR, 1.75);
  assert.strictEqual(sc1.byAsset.length, 2);
  assert.strictEqual(sc1.byPeriod.length, 1);

  assert.strictEqual(sc2.totalTrades, 1);
  assert.strictEqual(sc2.winRatePct, 100);
  assert.strictEqual(sc2.avgMaeR, -0.2);
  assert.strictEqual(sc2.avgMfeR, 3.5);

  assert.strictEqual(legIfr2.totalTrades, 1);
  assert.strictEqual(legUncl.totalTrades, 1);

  // 2. Reconciliação exata com o Diário de Trader (mesma regra de classificação)
  assert.strictEqual(cmp.reconciliation.totalClosedTrades, 5);
  assert.strictEqual(cmp.reconciliation.activeScenariosCount, 3);
  assert.strictEqual(cmp.reconciliation.legacyIfr2Count, 1);
  assert.strictEqual(cmp.reconciliation.legacyUnclassifiedCount, 1);
  assert.strictEqual(cmp.reconciliation.reconciled, true);

  const journalGroups = JournalV2Model.groupTradesByScenario(sampleTrades);
  assert.strictEqual(journalGroups.CENARIO_01_CONTRACAO_RETOMADA.length, sc1.totalTrades);
  assert.strictEqual(journalGroups.CENARIO_02_ROMPIMENTO_EXPANSAO.length, sc2.totalTrades);
  assert.strictEqual(journalGroups.LEGADO_IFR2.length, legIfr2.totalTrades);
  assert.strictEqual(journalGroups.NAO_CLASSIFICADO_LEGADO.length, legUncl.totalTrades);

  // 3. Filtros do Painel da Verdade isolam Cenário 01, Cenário 02, Ativos e Legados
  assert.strictEqual(TruthPanelModel.filterTrades(sampleTrades, { strategy: 'ACTIVE_SCENARIOS' }).length, 3);
  assert.strictEqual(TruthPanelModel.filterTrades(sampleTrades, { strategy: 'CENARIO_01_CONTRACAO_RETOMADA' }).length, 2);
  assert.strictEqual(TruthPanelModel.filterTrades(sampleTrades, { strategy: 'CENARIO_02_ROMPIMENTO_EXPANSAO' }).length, 1);
  assert.strictEqual(TruthPanelModel.filterTrades(sampleTrades, { strategy: 'LEGADO_IFR2' }).length, 1);
  assert.strictEqual(TruthPanelModel.filterTrades(sampleTrades, { strategy: 'NAO_CLASSIFICADO_LEGADO' }).length, 1);

  // 4. UI do Painel da Verdade expõe comparativo e filtro por Cenário Operacional
  assert.ok(truthUiSrc.includes('Comparativo por Cenário — Método Ouro'));
  assert.ok(truthUiSrc.includes('Cenário Operacional'));
  assert.ok(truthUiSrc.includes('CENARIO_01_CONTRACAO_RETOMADA'));
  assert.ok(truthUiSrc.includes('LEGADO_IFR2'));
});

test('Método Ouro 09/10: Treinamento, Manual/Playbooks e Simuladores ensinam os 2 cenários sem IFR2 ativo', () => {
  const TraderTrainingModel = require('./trader-training-model');
  const simSrc = fs.readFileSync(path.join(__dirname, 'trade-simulator.js'), 'utf8');

  // 1. Currículo e catálogo de Prática Deliberada
  const cur = TraderTrainingModel.GOLDEN_METHOD_CURRICULUM;
  assert.strictEqual(cur.hierarchy.length, 3);
  assert.strictEqual(cur.hierarchy[0].indicator, 'SMA 200');
  assert.strictEqual(cur.hierarchy[1].indicator, 'SMA 20');
  assert.strictEqual(cur.hierarchy[2].indicator, 'Banda de Keltner');
  assert.strictEqual(cur.scenarios.length, 2);
  assert.ok(cur.coreRule.includes('não entrada automática'));
  assert.ok(TraderTrainingModel.catalogById('metodo-ouro-cenario01'));
  assert.ok(TraderTrainingModel.catalogById('metodo-ouro-cenario02'));

  // 2. Manual/Playbooks em index.html com 2 exemplos SVG distintos e sem IFR2/Volatility Swing ativo
  assert.ok(html.includes('Hierarquia Técnica: Estrutura → Tracking → Oscilação'));
  assert.ok(html.includes('Os Dois Cenários Operacionais do Método Ouro'));
  assert.ok(html.includes('Exemplo visual Cenário 01: Contração na Banda de Keltner e padrão 1-2-3 de compra'));
  assert.ok(html.includes('Exemplo visual Cenário 02: Rompimento da Banda de Keltner e expansão em tendência'));
  assert.ok(html.includes('A confirmação operacional é diferente da condição de volatilidade'));
  assert.ok(!html.includes('Volatility Swing: Reversão à Média com IFR(2)'));
  assert.ok(!html.includes('⚡ Volatility Swing (IFR2)'));

  // 3. Simulador de Trades apresenta os dois cenários do Método Ouro
  assert.ok(simSrc.includes('Cenário 01 — Contração e Retomada'));
  assert.ok(simSrc.includes('Cenário 02 — Rompimento e Expansão'));
  assert.ok(simSrc.includes('Método Ouro (SMA 200 · SMA 20 · Keltner)'));
});
