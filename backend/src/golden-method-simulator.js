'use strict';

/**
 * Healthy Trend Trader — Backend Golden Method Simulator Service (Método Ouro)
 *
 * Fonte autoritativa de execução no servidor para o Simulador de Trades sob o Framework Método Ouro:
 * - Carrega dados históricos reais (B3 COTAHIST / Nasdaq) via infraestrutura compartilhada
 * - Consolida FrameworkConfig + ScenarioConfig + PositionManagementConfig -> SimulationConfig
 * - Executa Cenário 01 (Contração e Retomada), Cenário 02 (Rompimento e Expansão) e Comparação
 * - Versiona cada execução com snapshot imutável do framework e engine (sem misturar legado IFR2)
 */

const crypto = require('node:crypto');
const GoldenMethodModel = require('../../frontend/golden-method-simulator-model.js');
const volatilitySimulator = require('./volatility-simulator');

const inMemoryRuns = new Map();

function invalid(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function runSimulation({
  userId = 'demo-user',
  name = null,
  scenarioId = GoldenMethodModel.SCENARIO_IDS.CONTRACAO_RETOMADA,
  positionPolicy = null,
  positionManagement = null,
  framework = null,
  universe = 'IBOV',
  market = 'B3',
  assetClasses = null,
  symbols = null,
  period = '730',
  startDate = null,
  endDate = null,
  initialCapital = 500000,
  riskPerTradePct = 1.0,
  maxPositionPct = 20.0,
  maxConcurrentPositions = 6,
  extremeEventProtectionEnabled = true,
  costsPerTrade = 0,
  slippagePct = 0.05,
  triggers = 'ALL',
  targetVolume = 'MAX',
  maxTradesCap = null
} = {}) {
  if (startDate && endDate && String(startDate).slice(0, 10) > String(endDate).slice(0, 10)) {
    throw invalid('A Data Inicial não pode ser maior que a Data Final.', 400);
  }

  const { candlesMap, metadataMap, universeSymbols } = volatilitySimulator.loadUniverseCandles(
    universe,
    market,
    { assetClasses, symbols }
  );

  if (!candlesMap || (candlesMap instanceof Map ? candlesMap.size === 0 : Object.keys(candlesMap).length === 0)) {
    throw invalid('Dados históricos diários indisponíveis para o universo solicitado.', 503);
  }

  const result = GoldenMethodModel.simulateUniverse(candlesMap, {
    symbols: universeSymbols,
    metadataMap,
    scenarioId,
    positionPolicy,
    positionManagement,
    framework,
    universe,
    market,
    period,
    startDate,
    endDate,
    initialCapital,
    riskPerTradePct,
    maxPositionPct,
    maxConcurrentPositions,
    extremeEventProtectionEnabled,
    costsPerTrade,
    slippagePct,
    triggers,
    targetVolume,
    maxTradesCap
  });

  const runId = crypto.randomUUID();
  const record = {
    id: runId,
    runId,
    userId,
    name: name || `${result.metadata.scenario.name} · Método Ouro v${result.metadata.framework.version} (${universe})`,
    createdAt: result.executedAt,
    ...result
  };

  inMemoryRuns.set(runId, record);
  return record;
}

async function compareScenarios({
  userId = 'demo-user',
  positionPolicy = null,
  positionManagement = null,
  framework = null,
  universe = 'IBOV',
  market = 'B3',
  assetClasses = null,
  symbols = null,
  period = '730',
  startDate = null,
  endDate = null,
  initialCapital = 500000,
  riskPerTradePct = 1.0,
  maxPositionPct = 20.0,
  maxConcurrentPositions = 6,
  extremeEventProtectionEnabled = true,
  costsPerTrade = 0,
  slippagePct = 0.05
} = {}) {
  if (startDate && endDate && String(startDate).slice(0, 10) > String(endDate).slice(0, 10)) {
    throw invalid('A Data Inicial não pode ser maior que a Data Final.', 400);
  }

  const { candlesMap, metadataMap, universeSymbols } = volatilitySimulator.loadUniverseCandles(
    universe,
    market,
    { assetClasses, symbols }
  );

  if (!candlesMap || (candlesMap instanceof Map ? candlesMap.size === 0 : Object.keys(candlesMap).length === 0)) {
    throw invalid('Dados históricos diários indisponíveis para comparação.', 503);
  }

  const cmp = GoldenMethodModel.compareScenarios(candlesMap, {
    symbols: universeSymbols,
    metadataMap,
    positionPolicy,
    positionManagement,
    framework,
    universe,
    market,
    period,
    startDate,
    endDate,
    initialCapital,
    riskPerTradePct,
    maxPositionPct,
    maxConcurrentPositions,
    extremeEventProtectionEnabled,
    costsPerTrade,
    slippagePct
  });

  const runId = crypto.randomUUID();
  return {
    id: runId,
    runId,
    userId,
    createdAt: new Date().toISOString(),
    ...cmp
  };
}

function listHistory(userId) {
  const items = [];
  for (const rec of inMemoryRuns.values()) {
    if (!userId || rec.userId === userId) {
      items.push({
        id: rec.id,
        runId: rec.runId || rec.id,
        name: rec.name,
        methodology: rec.methodology,
        simulatorVersion: rec.simulatorVersion,
        frameworkVersion: rec.metadata?.framework?.version || 1,
        framework: rec.metadata?.framework,
        scenario: rec.metadata?.scenario,
        positionManagement: rec.metadata?.positionManagement,
        period: rec.metadata?.period,
        universe: rec.metadata?.universe,
        metrics: rec.metrics,
        createdAt: rec.createdAt
      });
    }
  }
  return items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

module.exports = {
  runSimulation,
  compareScenarios,
  listHistory
};
