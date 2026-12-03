/**
 * HEALTHY TREND TRADER — BACKEND FUTURES INTELLIGENCE SERVICE
 *
 * Camada de persistência e API para a Inteligência Fundamentalista de Futuros.
 * Compartilha 100% do catálogo (FuturesContractsModel) e motor de avaliação (FuturesIntelligenceModel).
 * Nunca fabrica notas, notícias ou conclusões quando não há dados registrados.
 */
const fs = require('node:fs/promises');
const path = require('node:path');
const FuturesContractsModel = require('../../frontend/futures-contracts-model');
const FuturesIntelligenceModel = require('../../frontend/futures-intelligence-model');

const CACHE_FILE_PATH = path.join(__dirname, '..', 'data', 'futures-intelligence-cache.json');

async function readStore(filePath = CACHE_FILE_PATH) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      datasets: parsed.datasets && typeof parsed.datasets === 'object' ? parsed.datasets : {},
      history: parsed.history && typeof parsed.history === 'object' ? parsed.history : {},
      policy: parsed.policy || null,
      updatedAt: parsed.updatedAt || null
    };
  } catch {
    return {
      datasets: {},
      history: {},
      policy: null,
      updatedAt: null
    };
  }
}

async function writeStore(store, filePath = CACHE_FILE_PATH) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const payload = {
    datasets: store.datasets || {},
    history: store.history || {},
    policy: store.policy || null,
    updatedAt: new Date().toISOString()
  };
  await fs.writeFile(filePath, JSON.stringify(payload, null, 2), 'utf8');
  return payload;
}

async function getContractAnalysis(contractInput, options = {}) {
  const filePath = options.cachePath || CACHE_FILE_PATH;
  const spec = FuturesContractsModel.resolveContractSpec(contractInput || 'CCM');
  const store = await readStore(filePath);
  const dataset = store.datasets[spec.prefix] || null;
  const history = Array.isArray(store.history[spec.prefix]) ? store.history[spec.prefix] : [];
  const policy = FuturesIntelligenceModel.normalizeRiskPolicy(store.policy);

  const evaluation = FuturesIntelligenceModel.evaluateContractFundamentals({
    ticker: spec.ticker,
    contractPrefix: spec.prefix,
    observations: dataset?.observations || [],
    news: dataset?.news || [],
    history,
    updatedAt: dataset?.updatedAt || null,
    now: options.now || new Date(),
    maxStaleHours: options.maxStaleHours || FuturesIntelligenceModel.DEFAULT_MAX_STALE_HOURS,
    policy
  });

  return {
    contractSpec: spec,
    evaluation,
    dataset,
    history,
    policy
  };
}

async function listContractsSummary(options = {}) {
  const filePath = options.cachePath || CACHE_FILE_PATH;
  const store = await readStore(filePath);
  const policy = FuturesIntelligenceModel.normalizeRiskPolicy(store.policy);
  const contracts = Object.values(FuturesContractsModel.FUTURES_CONTRACTS);

  const items = contracts.map(spec => {
    const dataset = store.datasets[spec.prefix] || null;
    const history = Array.isArray(store.history[spec.prefix]) ? store.history[spec.prefix] : [];
    const evaluation = FuturesIntelligenceModel.evaluateContractFundamentals({
      contractPrefix: spec.prefix,
      observations: dataset?.observations || [],
      news: dataset?.news || [],
      history,
      updatedAt: dataset?.updatedAt || null,
      now: options.now || new Date(),
      maxStaleHours: options.maxStaleHours || FuturesIntelligenceModel.DEFAULT_MAX_STALE_HOURS,
      policy
    });
    return {
      contractSpec: FuturesContractsModel.resolveContractSpec(spec.prefix),
      status: evaluation.status,
      isAvailable: evaluation.isAvailable,
      isStale: evaluation.isStale,
      score: evaluation.score,
      classification: evaluation.classification,
      dataCoveragePct: evaluation.dataCoveragePct,
      updatedAt: evaluation.updatedAt
    };
  });

  return { items, policy };
}

async function recordContractUpdate(contractInput, payload = {}, options = {}) {
  const filePath = options.cachePath || CACHE_FILE_PATH;
  const spec = FuturesContractsModel.resolveContractSpec(contractInput || payload.contractPrefix || 'CCM');
  const store = await readStore(filePath);
  const nowIso = (options.now instanceof Date ? options.now : new Date()).toISOString();

  const existingDataset = store.datasets[spec.prefix] || { observations: [], news: [] };
  const observations = Array.isArray(payload.observations) ? payload.observations : existingDataset.observations;
  const news = Array.isArray(payload.news) ? payload.news : existingDataset.news;

  const updatedDataset = {
    contractPrefix: spec.prefix,
    observations,
    news,
    updatedAt: payload.updatedAt || nowIso
  };
  store.datasets[spec.prefix] = updatedDataset;

  const policy = FuturesIntelligenceModel.normalizeRiskPolicy(store.policy);
  const existingHistory = Array.isArray(store.history[spec.prefix]) ? [...store.history[spec.prefix]] : [];

  const evaluation = FuturesIntelligenceModel.evaluateContractFundamentals({
    contractPrefix: spec.prefix,
    observations: updatedDataset.observations,
    news: updatedDataset.news,
    history: existingHistory,
    updatedAt: updatedDataset.updatedAt,
    now: options.now || new Date(),
    policy
  });

  // Append-only history: nunca sobrescreve avaliações anteriores
  if (evaluation.score !== null) {
    const prev = existingHistory.at(-1) || null;
    const delta = prev && Number.isFinite(Number(prev.score))
      ? Number((evaluation.score - Number(prev.score)).toFixed(1))
      : null;
    existingHistory.push({
      id: `eval-${spec.prefix}-${Date.now()}-${existingHistory.length + 1}`,
      contractPrefix: spec.prefix,
      evaluatedAt: updatedDataset.updatedAt,
      score: evaluation.score,
      classification: evaluation.classification?.label || null,
      classificationKey: evaluation.classification?.key || null,
      dataCoveragePct: evaluation.dataCoveragePct,
      deltaFromPrevious: delta,
      changeReason: String(payload.changeReason || (prev ? 'Atualização de dados fundamentalistas' : 'Avaliação inicial registrada')).trim(),
      sources: evaluation.auditTrail?.sources || []
    });
    store.history[spec.prefix] = existingHistory;
    evaluation.history = existingHistory;
  }

  await writeStore(store, filePath);

  return {
    contractSpec: spec,
    evaluation,
    dataset: updatedDataset,
    history: existingHistory,
    policy
  };
}

async function savePolicy(rawPolicy, options = {}) {
  const filePath = options.cachePath || CACHE_FILE_PATH;
  const store = await readStore(filePath);
  const normalized = FuturesIntelligenceModel.normalizeRiskPolicy(rawPolicy);
  store.policy = normalized;
  await writeStore(store, filePath);
  return normalized;
}

module.exports = {
  CACHE_FILE_PATH,
  readStore,
  writeStore,
  getContractAnalysis,
  listContractsSummary,
  recordContractUpdate,
  savePolicy
};
