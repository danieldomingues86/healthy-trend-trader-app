const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const FuturesContractsModel = require('./futures-contracts-model.js');
const FuturesIntelligenceModel = require('./futures-intelligence-model.js');
const TradingRubrics = require('./trading-rubrics.js');
const { NavigationSystemModel, MODULES } = require('./navigation-system-model.js');
const backendFuturesIntel = require('../backend/src/futures-intelligence.js');

test('Identidade visual por contrato: resolve imagem temática, classe, multiplicador e valor do tick sem hardcode', () => {
  const milho = FuturesContractsModel.resolveContractSpec('CCMF26');
  assert.equal(milho.commodityClass, 'AGRICULTURAL');
  assert.equal(milho.multiplier, 450);
  assert.equal(milho.tickValue, 4.5);
  assert.equal(milho.imagePath, 'assets/futures/corn.jpg');
  assert.equal(milho.ctaLabel, 'Consultar fundamentos do milho');

  const boi = FuturesContractsModel.resolveContractSpec('BGIZ26');
  assert.equal(boi.commodityClass, 'LIVESTOCK');
  assert.equal(boi.multiplier, 330);
  assert.equal(boi.tickValue, 16.5);
  assert.equal(boi.imagePath, 'assets/futures/cattle.jpg');
  assert.equal(boi.ctaLabel, 'Consultar fundamentos do boi gordo');

  const cafe = FuturesContractsModel.resolveContractSpec('ICFH26');
  assert.equal(cafe.commodityClass, 'AGRICULTURAL');
  assert.equal(cafe.imagePath, 'assets/futures/coffee.jpg');

  const dolar = FuturesContractsModel.resolveContractSpec('WDOF27');
  assert.equal(dolar.commodityClass, 'FINANCIAL');
  assert.equal(dolar.imagePath, 'assets/futures/dollar.jpg');

  // Verifica existência física das imagens temáticas geradas
  for (const img of ['corn.jpg', 'cattle.jpg', 'coffee.jpg', 'soy.jpg', 'dollar.jpg', 'bitcoin.jpg', 'financial.jpg']) {
    const fullPath = path.join(__dirname, '..', 'assets', 'futures', img);
    assert.ok(fs.existsSync(fullPath), `Imagem temática deve existir: assets/futures/${img}`);
    assert.ok(fs.statSync(fullPath).size > 1000, `Imagem assets/futures/${img} não pode estar vazia`);
  }
});

test('Navegação: Inteligência de Futuros registrada em Inteligência de Mercado e integrada ao index.html', () => {
  const mod = MODULES.find(m => m.id === 'futuresintelligence');
  assert.ok(mod, 'Módulo futuresintelligence deve existir em MODULES');
  assert.equal(mod.category, 'market-intelligence', 'Deve pertencer a Inteligência de Mercado');
  assert.equal(mod.label, 'Inteligência de Futuros');

  const nav = new NavigationSystemModel();
  assert.equal(nav.validateIntegrity().isValid, true);

  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('id="futuresintelligence"'), 'index.html deve conter section#futuresintelligence');
  assert.ok(indexHtml.includes('futures-intelligence-model.js'), 'index.html deve carregar motor compartilhado');
  assert.ok(indexHtml.includes('futures-intelligence.js'), 'index.html deve carregar tela independente');
  assert.ok(indexHtml.includes('openFuturesIntelligenceFromNewTrade'), 'Novo Trade deve abrir Inteligência de Futuros preservando estado');
  assert.ok(indexHtml.includes('restoreNewTradeFromFuturesReturn'), 'Retorno ao Novo Trade deve restaurar estado completo');
});

test('Critérios por classe: Agrícolas, Pecuários e Financeiros possuem critérios distintos e extensíveis', () => {
  const agri = FuturesIntelligenceModel.getCriteriaForClass('AGRICULTURAL').map(c => c.key);
  const live = FuturesIntelligenceModel.getCriteriaForClass('LIVESTOCK').map(c => c.key);
  const fin = FuturesIntelligenceModel.getCriteriaForClass('FINANCIAL').map(c => c.key);

  assert.ok(agri.includes('cropCycle') && agri.includes('weather') && agri.includes('stocks'));
  assert.ok(live.includes('supply') && live.includes('feedCost') && live.includes('exports'));
  assert.ok(fin.includes('monetaryPolicy') && fin.includes('inflation') && fin.includes('fxFlow'));
  assert.notDeepEqual(agri, live);
  assert.notDeepEqual(agri, fin);

  // Extensibilidade sem alterar Novo Trade
  const added = FuturesIntelligenceModel.registerCommodityClass('ENERGY', [
    { key: 'opecSupply', label: 'Oferta OPEP+', weight: 50 },
    { key: 'inventories', label: 'Estoques EIA', weight: 50 }
  ]);
  assert.equal(added, true);
  assert.equal(FuturesIntelligenceModel.getCriteriaForClass('ENERGY').length, 2);
  delete FuturesIntelligenceModel.CLASS_CRITERIA.ENERGY;
});

test('Motor de avaliação: dado ausente não é zero, dados desatualizados são sinalizados e notícias exigem evidência', () => {
  const now = new Date('2026-12-02T12:00:00Z');

  // 1. Sem dados -> indisponível (não fabrica nota)
  const emptyEval = FuturesIntelligenceModel.evaluateContractFundamentals({
    contractPrefix: 'CCM',
    observations: [],
    now
  });
  assert.equal(emptyEval.status, 'UNAVAILABLE');
  assert.equal(emptyEval.score, null);
  assert.equal(emptyEval.dataCoveragePct, 0);
  assert.equal(emptyEval.riskModifier.riskModifier, 1);

  // 2. Cobertura parcial -> repondera sem zerar ausentes
  const partialEval = FuturesIntelligenceModel.evaluateContractFundamentals({
    contractPrefix: 'CCM',
    updatedAt: '2026-12-02T10:00:00Z',
    now,
    observations: [
      { key: 'cropCycle', rating: 'FAVORAVEL', source: 'CONAB', recordType: 'OFFICIAL_DATA', publishedAt: '2026-12-02T09:00:00Z' },
      { key: 'weather', rating: 'ATENCAO', source: 'INMET', recordType: 'OFFICIAL_DATA', publishedAt: '2026-12-02T09:30:00Z' }
    ],
    news: [
      { title: 'Relatório oficial revisa safra', summary: 'Dados confirmados.', source: 'CONAB', publishedAt: '2026-12-02T08:00:00Z', recordType: 'OFFICIAL_DATA', hasSufficientEvidence: true, impact: 'FAVORAVEL' },
      { title: 'Rumor isolado de mercado', summary: 'Sem confirmação.', source: 'Portal', publishedAt: '2026-12-02T08:30:00Z', recordType: 'NEWS', hasSufficientEvidence: false, impact: 'DESFAVORAVEL' }
    ]
  });

  assert.equal(partialEval.status, 'PARTIAL');
  assert.equal(partialEval.dataCoveragePct, 40); // 20% + 20%
  assert.equal(partialEval.score, 67.5); // média ponderada igual (100 + 35) / 2 = 67.5 (não zerou os 60% ausentes!)
  assert.equal(partialEval.news[0].impact, 'FAVORAVEL');
  assert.equal(partialEval.news[1].impact, 'SEM_EVIDENCIA');

  // 3. Dados desatualizados (> 72h) -> sinalizados explicitamente e risco neutro
  const staleEval = FuturesIntelligenceModel.evaluateContractFundamentals({
    contractPrefix: 'BGI',
    updatedAt: '2026-11-20T10:00:00Z',
    now,
    observations: [
      { key: 'supply', rating: 'FAVORAVEL', source: 'CEPEA', publishedAt: '2026-11-20T10:00:00Z' }
    ]
  });
  assert.equal(staleEval.isStale, true);
  assert.equal(staleEval.status, 'STALE');
  assert.equal(staleEval.riskModifier.mode, 'OBSERVATIONAL_STALE');
  assert.equal(staleEval.riskModifier.riskModifier, 1);
});

test('Política fundamentalista de risco: neutra por padrão, parametrizável e independente do Rubric técnico', () => {
  FuturesIntelligenceModel.resetMemoryStoreForTests();
  const defaultPolicy = FuturesIntelligenceModel.getFundamentalRiskPolicy();
  assert.equal(defaultPolicy.isConfiguredByProduct, false);
  assert.equal(defaultPolicy.neverInvalidatesTechnicalRubric, true);
  assert.ok(defaultPolicy.tiers.every(t => t.riskModifier === null), 'Não deve inventar percentuais padrão');

  const evalObj = FuturesIntelligenceModel.evaluateContractFundamentals({
    contractPrefix: 'BGI',
    updatedAt: '2026-12-02T11:00:00Z',
    now: new Date('2026-12-02T12:00:00Z'),
    observations: [
      { key: 'supply', rating: 'DESFAVORAVEL', source: 'CEPEA', publishedAt: '2026-12-02T11:00:00Z' }
    ]
  });

  // Sem parametrização -> neutro (1.0x)
  assert.equal(evalObj.riskModifier.riskModifier, 1);
  assert.equal(evalObj.riskModifier.mode, 'NEUTRAL_UNTIL_CONFIGURED');

  // Com parametrização explícita -> aplica modificador sem alterar o Rubric técnico
  const customPolicy = FuturesIntelligenceModel.saveFundamentalRiskPolicy({
    isConfiguredByProduct: true,
    tiers: [{ key: 'CRITICA', riskModifier: 0.5, blockNewTrades: false }]
  });
  const mod = FuturesIntelligenceModel.evaluateRiskModifier(evalObj, customPolicy);
  assert.equal(mod.applied, true);
  assert.equal(mod.riskModifier, 0.5);

  // Rubric técnico continua independente (Grade A mantido)
  const techRubric = TradingRubrics.calculateRubric({
    market: 'Futuros',
    isFutures: true,
    entry: 310,
    atr: 3,
    ratings: { trendQuality: 'good', setupQuality: 'good' }
  });
  assert.equal(techRubric.grade, 'A');
  assert.equal(techRubric.score, 100);
});

test('Histórico append-only e preservação de estado Novo Trade ↔ Inteligência de Futuros', async () => {
  FuturesIntelligenceModel.resetMemoryStoreForTests();
  const tmpFile = path.join(os.tmpdir(), `futures-intel-test-${Date.now()}.json`);

  const first = await backendFuturesIntel.recordContractUpdate('CCMF26', {
    observations: [{ key: 'cropCycle', rating: 'MODERADO', source: 'CONAB', publishedAt: '2026-12-01T12:00:00Z' }],
    changeReason: 'Leitura inicial CONAB',
    updatedAt: '2026-12-01T12:00:00Z'
  }, { cachePath: tmpFile, now: new Date('2026-12-01T13:00:00Z') });

  const second = await backendFuturesIntel.recordContractUpdate('CCMF26', {
    observations: [{ key: 'cropCycle', rating: 'FAVORAVEL', source: 'CONAB', publishedAt: '2026-12-02T12:00:00Z' }],
    changeReason: 'Revisão positiva de safra',
    updatedAt: '2026-12-02T12:00:00Z'
  }, { cachePath: tmpFile, now: new Date('2026-12-02T13:00:00Z') });

  assert.equal(second.history.length, 2, 'Histórico deve preservar avaliação anterior (append-only)');
  assert.equal(second.history[0].score, first.evaluation.score);
  assert.equal(second.history[1].deltaFromPrevious, 35);
  assert.equal(second.history[1].changeReason, 'Revisão positiva de safra');

  // Round-trip de estado do Novo Trade
  const draft = { market: 'Futuros', asset: 'CCMF26', direction: 'Long / Compra', entry: '70', stop: '68', contractMultiplier: '450', executedQty: '2' };
  FuturesIntelligenceModel.savePendingNewTradeReturnState(draft);
  const restored = FuturesIntelligenceModel.peekPendingNewTradeReturnState();
  assert.equal(restored.asset, 'CCMF26');
  assert.equal(restored.contractMultiplier, '450');
  assert.equal(restored.executedQty, '2');
  FuturesIntelligenceModel.clearPendingNewTradeReturnState();
  assert.equal(FuturesIntelligenceModel.peekPendingNewTradeReturnState(), null);

  fs.rmSync(tmpFile, { force: true });
});
