const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const FuturesContractsModel = require('./futures-contracts-model.js');
const TradingRubrics = require('./trading-rubrics.js');
const tradesBackend = require('../backend/src/trades.js');

test('FuturesContractsModel: resolve multiplicadores oficiais de Milho (450) e Boi (330) e permite extensão', () => {
  const milho1 = FuturesContractsModel.resolveContractSpec('CCMF26');
  assert.equal(milho1.prefix, 'CCM');
  assert.equal(milho1.multiplier, 450);
  assert.equal(milho1.isKnown, true);

  const milho2 = FuturesContractsModel.resolveContractSpec('MILHO');
  assert.equal(milho2.multiplier, 450);

  const boi1 = FuturesContractsModel.resolveContractSpec('BGIZ26');
  assert.equal(boi1.prefix, 'BGI');
  assert.equal(boi1.multiplier, 330);
  assert.equal(boi1.isKnown, true);

  const boi2 = FuturesContractsModel.resolveContractSpec('BOI');
  assert.equal(boi2.multiplier, 330);

  // Extensibilidade sem espalhar valores fixos
  FuturesContractsModel.registerContractSpec('TST', {
    name: 'Contrato Teste',
    multiplier: 250,
    unit: 'unidades/contrato'
  });
  const custom = FuturesContractsModel.resolveContractSpec('TSTF27');
  assert.equal(custom.multiplier, 250);
  assert.equal(custom.isKnown, true);
  delete FuturesContractsModel.FUTURES_CONTRACTS.TST;
});

test('TradingRubrics (Futuros): etapa 2 remove Ciclo de Mercado, Força Relativa e Fundamentos', () => {
  const futuresKeys = TradingRubrics.FUTURES_CRITERIA.map(c => c.key);
  assert.equal(futuresKeys.includes('marketCycle'), false, 'Não deve exigir Ciclo de Mercado');
  assert.equal(futuresKeys.includes('relativeStrength'), false, 'Não deve exigir Força Relativa');
  assert.equal(futuresKeys.includes('fundamentalScore'), false, 'Não deve exigir Fundamentos');
  assert.deepEqual(futuresKeys, ['trendQuality', 'volatility', 'setupQuality']);

  const res = TradingRubrics.calculateRubric({
    market: 'Futuros',
    isFutures: true,
    entry: 70,
    atr: 1.0,
    marketCycleRegime: 'defensive', // mesmo se contexto de ações estiver defensivo, Futuros é isento
    ratings: {
      trendQuality: 'good',
      setupQuality: 'good'
    }
  });

  assert.equal(res.isFutures, true);
  assert.equal(res.complete, true);
  assert.equal(res.score, 100);
  assert.equal(res.grade, 'A');
  assert.equal(res.marketFactor, 1);
  assert.equal(res.isBuyPermitted, true);
  assert.ok(res.riskPct > 0);

  // Fluxo de ações permanece inalterado
  const stockRes = TradingRubrics.calculateRubric({
    market: 'Ações',
    entry: 50,
    atr: 0.8,
    marketCycleRegime: 'defensive',
    ratings: {
      trendQuality: 'good',
      relativeStrength: 'good',
      fundamentalScore: 'good',
      setupQuality: 'good'
    }
  });
  assert.equal(Boolean(stockRes.isFutures), false);
  assert.equal(stockRes.contributions.length, 6, 'Ações preserva todos os 6 critérios da metodologia');
  assert.equal(stockRes.grade, 'B', 'Ações continua aplicando trava de Ciclo de Mercado defensivo');
});

test('Position Sizing (Futuros): aplica multiplicador uma única vez para Milho (450) e Boi (330) e preserva Ações', () => {
  // 1. Milho (CCM = 450): stop de 2 pontos -> risco por contrato = 2 * 450 = R$ 900
  const milhoSizing = TradingRubrics.calculatePositionSizing({
    equity: 200000,
    entry: 70,
    stop: 68,
    atr: 1.5,
    riskBudgetPct: 0.01, // R$ 2.000
    volatilityPct: 0.015, // R$ 3.000 / (1.5 * 450 = 675) = 4 contratos
    capitalPct: 0.5, // R$ 100.000 / (70 * 450 = 31.500) = 3 contratos
    lot: 1,
    contractMultiplier: 450
  });
  assert.equal(milhoSizing.contractMultiplier, 450);
  assert.equal(milhoSizing.riskPerContract, 900);
  assert.equal(milhoSizing.notionalPerContract, 31500);
  assert.equal(milhoSizing.quantity, 2); // floor(2000 / 900) = 2 contratos
  assert.equal(milhoSizing.initialRisk, 1800);
  assert.equal(milhoSizing.notionalCapital, 63000);

  // Alteração de stop no Milho (stop mais largo = 4 pontos -> risco/contrato = 1.800)
  const milhoWideStop = TradingRubrics.calculatePositionSizing({
    equity: 200000,
    entry: 70,
    stop: 66,
    atr: 1.5,
    riskBudgetPct: 0.01, // R$ 2.000
    volatilityPct: 0.015,
    capitalPct: 0.5,
    lot: 1,
    contractMultiplier: 450
  });
  assert.equal(milhoWideStop.riskPerContract, 1800);
  assert.equal(milhoWideStop.quantity, 1);
  assert.equal(milhoWideStop.initialRisk, 1800);

  // 2. Boi Gordo (BGI = 330): stop de 5 pontos -> risco por contrato = 5 * 330 = R$ 1.650
  const boiSizing = TradingRubrics.calculatePositionSizing({
    equity: 300000,
    entry: 310,
    stop: 305,
    atr: 3.0,
    riskBudgetPct: 0.01, // R$ 3.000
    volatilityPct: 0.01, // R$ 3.000 / (3 * 330 = 990) = 3 contratos
    capitalPct: 0.8, // R$ 240.000 / (310 * 330 = 102.300) = 2 contratos
    lot: 1,
    contractMultiplier: 330
  });
  assert.equal(boiSizing.contractMultiplier, 330);
  assert.equal(boiSizing.riskPerContract, 1650);
  assert.equal(boiSizing.notionalPerContract, 102300);
  assert.equal(boiSizing.quantity, 1); // floor(3000 / 1650) = 1 contrato
  assert.equal(boiSizing.initialRisk, 1650);
  assert.equal(boiSizing.notionalCapital, 102300);

  // 3. Fluxo de Ações permanece inalterado (lot = 100, mult = 1)
  const stockSizing = TradingRubrics.calculatePositionSizing({
    equity: 100000,
    entry: 50,
    stop: 48,
    atr: 1.5,
    riskBudgetPct: 0.01, // R$ 1.000 / 2 = 500 ações
    volatilityPct: 0.01,
    capitalPct: 0.5,
    lot: 100
  });
  assert.equal(stockSizing.contractMultiplier, 1);
  assert.equal(stockSizing.quantity, 500);
  assert.equal(stockSizing.initialRisk, 1000);
});

test('Backend trades.js: normaliza multiplicador de Futuros, valida Grade A simplificada e considera multiplicador no risco', () => {
  const plan = tradesBackend.normalizePlan({
    asset: 'CCMF26',
    market: 'Futuros',
    direction: 'long',
    setupTrigger: 'INSIDE_BAR',
    entry: 70,
    stop: 68,
    atr: 1.2,
    riskPct: 0.004,
    suggestedQty: 2,
    positionSizeFinal: 2,
    executedQty: 2,
    rubricScore: 100,
    grade: 'A',
    rubricResponses: {
      ratings: { trendQuality: 'good', setupQuality: 'good' },
      entry: 70,
      atr: 1.2
    }
  });

  assert.equal(plan.metadata.isFutures, true);
  assert.equal(plan.metadata.assetClass, 'FUTURES');
  assert.equal(plan.metadata.contractMultiplier, 450);

  // Não deve falhar validateRareTrade para Grade A de Futuros
  assert.doesNotThrow(() => tradesBackend.validateRareTrade(plan));

  // validateMissionRisk deve multiplicar por 450: 2 contratos * 2 pts * 450 = R$ 1.800 (1,8% de R$ 100.000)
  assert.throws(
    () => tradesBackend.validateMissionRisk(plan, { id: 'm1', status: 'ACTIVE', riskPct: 0.01 }, 100000),
    /excede o limite/
  );
  assert.doesNotThrow(
    () => tradesBackend.validateMissionRisk(plan, { id: 'm1', status: 'ACTIVE', riskPct: 0.02 }, 100000)
  );
});

test('Novo Trade HTML/CSS: integra fluxo de Futuros e card de multiplicador sem quebrar layout', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('futures-contracts-model.js'), 'index.html deve carregar futures-contracts-model.js');
  assert.ok(indexHtml.includes('syncFuturesContractField'), 'index.html deve atualizar campo de contrato futuro');
  assert.ok(indexHtml.includes('getCurrentFuturesContext'), 'index.html deve resolver contexto de futuros');
  assert.ok(indexHtml.includes('futures-visual-identity-panel') && indexHtml.includes('data-futures-flow="active"'), 'Etapa 2 deve exibir painel contextual de identidade visual e fluxo simplificado para Futuros');

  const css = fs.readFileSync(path.join(__dirname, 'trade-workbench-v2.css'), 'utf8');
  assert.ok(css.includes('.futures-spec-card'), 'CSS deve estilizar card de multiplicador');
  assert.ok(css.includes('.futures-visual-identity-panel'), 'CSS deve estilizar painel visual contextual de Futuros');
});
