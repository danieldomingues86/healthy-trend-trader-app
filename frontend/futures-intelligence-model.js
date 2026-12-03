/**
 * HEALTHY TREND TRADER — FUTURES INTELLIGENCE MODEL (SHARED ENGINE)
 *
 * Motor único e compartilhado de Inteligência Fundamentalista para Futuros.
 * Consumido tanto pela tela independente "Inteligência de Futuros" quanto pelo "Novo Trade".
 *
 * Princípios invioláveis:
 * 1. Separação estrita: Rubric Técnico ≠ Fundamentos ≠ Gestão de Risco.
 * 2. Dado ausente não é zero: repondera critérios disponíveis e expõe Cobertura dos Dados (%).
 * 3. Nunca fabrica notas, notícias ou conclusões quando não há dados suficientes.
 * 4. Dados desatualizados são sinalizados explicitamente (nunca exibidos como atuais).
 * 5. Modificador de risco fundamentalista é parametrizável em política própria — sem inventar percentuais.
 * 6. Histórico de avaliações é append-only (preserva avaliações anteriores).
 */
(function (root, factory) {
  let contractsModel = (root && root.FuturesContractsModel) || null;
  if (!contractsModel && typeof require === 'function') {
    try {
      contractsModel = require('./futures-contracts-model');
    } catch {}
  }
  const api = factory(contractsModel);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.FuturesIntelligenceModel = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (FuturesContractsModel) {
  'use strict';

  const STORAGE_KEY_DATA = 'healthy-futures-intelligence-data-v1';
  const STORAGE_KEY_HISTORY = 'healthy-futures-intelligence-history-v1';
  const STORAGE_KEY_POLICY = 'healthy-futures-fundamental-risk-policy-v1';
  const STORAGE_KEY_NEWTRADE_DRAFT = 'healthy-futures-newtrade-return-state-v1';

  const DEFAULT_MAX_STALE_HOURS = 72;

  // Critérios específicos por classe de contrato (extensível sem reescrever o Novo Trade)
  const CLASS_CRITERIA = {
    AGRICULTURAL: [
      { key: 'cropCycle', label: 'Safra / Entressafra', weight: 20, desc: 'Andamento do plantio, colheita, área plantada e produtividade.' },
      { key: 'weather', label: 'Clima e Lavoura', weight: 20, desc: 'Regime de chuvas, temperatura e condições fitossanitárias nas regiões produtoras.' },
      { key: 'stocks', label: 'Estoques', weight: 15, desc: 'Estoques finais domésticos e globais (CONAB / USDA).' },
      { key: 'supplyDemand', label: 'Oferta e Demanda', weight: 20, desc: 'Balanço entre produção, consumo interno e demanda industrial.' },
      { key: 'exports', label: 'Exportações', weight: 15, desc: 'Ritmo de embarques, paridade de exportação e demanda externa.' },
      { key: 'seasonality', label: 'Sazonalidade', weight: 10, desc: 'Padrão sazonal histórico de oferta e formação de preços.' }
    ],
    LIVESTOCK: [
      { key: 'supply', label: 'Oferta e Escala de Abate', weight: 25, desc: 'Disponibilidade de animais terminados, confinamento e escalas de abate.' },
      { key: 'demand', label: 'Demanda Interna e Externa', weight: 25, desc: 'Consumo doméstico de carne bovina e apetite do mercado internacional.' },
      { key: 'feedCost', label: 'Custo de Alimentação', weight: 15, desc: 'Relação de troca, preço do milho/farelo e condição das pastagens.' },
      { key: 'exports', label: 'Exportações', weight: 20, desc: 'Volume embarcado (SECEX), China e habilitações sanitárias.' },
      { key: 'seasonality', label: 'Ciclo Pecuário e Sazonalidade', weight: 15, desc: 'Fase do ciclo pecuário (retenção de fêmeas vs descarte) e período de seca/águas.' }
    ],
    FINANCIAL: [
      { key: 'monetaryPolicy', label: 'Juros e Política Monetária', weight: 25, desc: 'Curva de juros (DI/Treasuries), decisões do Copom/Fed e guidance.' },
      { key: 'inflation', label: 'Inflação', weight: 20, desc: 'IPCA, núcleos de inflação, CPI/PCE e expectativas de mercado (Focus).' },
      { key: 'fxFlow', label: 'Câmbio e Fluxo', weight: 20, desc: 'Diferencial de juros, fluxo estrangeiro, balança comercial e risco fiscal.' },
      { key: 'macroActivity', label: 'Indicadores Macroeconômicos', weight: 20, desc: 'PIB, emprego (Payroll/Caged), atividade industrial e fiscal.' },
      { key: 'globalRisk', label: 'Cenário Internacional', weight: 15, desc: 'Apetite global a risco (DXY, VIX, geopolítica e bolsas globais).' }
    ]
  };

  const FACTOR_RATINGS = Object.freeze({
    FAVORAVEL: { key: 'FAVORAVEL', label: 'Favorável', score: 100, tone: 'good' },
    MODERADO: { key: 'MODERADO', label: 'Moderado', score: 65, tone: 'neutral' },
    NEUTRO: { key: 'NEUTRO', label: 'Neutro', score: 50, tone: 'neutral' },
    ATENCAO: { key: 'ATENCAO', label: 'Atenção', score: 35, tone: 'warn' },
    DESFAVORAVEL: { key: 'DESFAVORAVEL', label: 'Desfavorável', score: 10, tone: 'bad' }
  });

  const RECORD_TYPES = Object.freeze({
    OFFICIAL_DATA: { key: 'OFFICIAL_DATA', label: 'Dado Oficial' },
    NEWS: { key: 'NEWS', label: 'Notícia' },
    INTERPRETATION: { key: 'INTERPRETATION', label: 'Interpretação' }
  });

  /**
   * Política configurável de classificação fundamentalista e modificador de risco.
   * IMPORTANTE: Os percentuais/multiplicadores de redução ou bloqueio NÃO são inventados;
   * iniciam como null (modo neutro/observacional) até definição explícita pelo produto/usuário.
   */
  const DEFAULT_FUNDAMENTAL_RISK_POLICY = Object.freeze({
    version: 'futures-fundamental-policy-v1',
    isConfiguredByProduct: false,
    neverInvalidatesTechnicalRubric: true,
    tiers: [
      { key: 'EXCELENTE', label: 'Excelente', minScore: 85, maxScore: 100, tone: 'good', riskModifier: null, blockNewTrades: false },
      { key: 'BOA', label: 'Boa', minScore: 70, maxScore: 84.99, tone: 'good', riskModifier: null, blockNewTrades: false },
      { key: 'MODERADA', label: 'Moderada', minScore: 50, maxScore: 69.99, tone: 'warn', riskModifier: null, blockNewTrades: false },
      { key: 'RUIM', label: 'Ruim', minScore: 30, maxScore: 49.99, tone: 'bad', riskModifier: null, blockNewTrades: false },
      { key: 'CRITICA', label: 'Crítica', minScore: 0, maxScore: 29.99, tone: 'bad', riskModifier: null, blockNewTrades: false }
    ]
  });

  // In-memory store (fallback quando não há localStorage/backend)
  const memoryStore = {
    datasets: {},
    history: {},
    policy: null,
    pendingNewTradeState: null
  };

  function getStorage() {
    try {
      if (typeof window !== 'undefined' && window.healthyTrendWorkspace?.storage) {
        return window.healthyTrendWorkspace.storage;
      }
      if (typeof localStorage !== 'undefined') return localStorage;
    } catch (_) {}
    return null;
  }

  function registerCommodityClass(classKey, criteriaList) {
    const key = String(classKey || '').trim().toUpperCase();
    if (!key || !Array.isArray(criteriaList) || criteriaList.length === 0) return false;
    CLASS_CRITERIA[key] = criteriaList.map(c => ({
      key: String(c.key),
      label: String(c.label || c.key),
      weight: Number(c.weight) || 0,
      desc: String(c.desc || '')
    }));
    return true;
  }

  function getCriteriaForClass(commodityClass) {
    const key = String(commodityClass || 'FINANCIAL').trim().toUpperCase();
    return CLASS_CRITERIA[key] || CLASS_CRITERIA.FINANCIAL;
  }

  function normalizeRiskPolicy(rawPolicy) {
    const base = DEFAULT_FUNDAMENTAL_RISK_POLICY;
    if (!rawPolicy || typeof rawPolicy !== 'object') {
      return {
        ...base,
        tiers: base.tiers.map(t => ({ ...t }))
      };
    }
    const tiers = base.tiers.map(baseTier => {
      const saved = Array.isArray(rawPolicy.tiers)
        ? rawPolicy.tiers.find(t => t && t.key === baseTier.key)
        : null;
      const rawMod = saved?.riskModifier;
      const parsedMod = rawMod === null || rawMod === undefined || rawMod === '' ? null : Number(rawMod);
      return {
        ...baseTier,
        minScore: Number.isFinite(Number(saved?.minScore)) ? Number(saved.minScore) : baseTier.minScore,
        maxScore: Number.isFinite(Number(saved?.maxScore)) ? Number(saved.maxScore) : baseTier.maxScore,
        riskModifier: Number.isFinite(parsedMod) && parsedMod >= 0 ? parsedMod : null,
        blockNewTrades: saved?.blockNewTrades === true
      };
    });
    const hasAnyConfigured = tiers.some(t => t.riskModifier !== null || t.blockNewTrades === true);
    return {
      version: String(rawPolicy.version || base.version),
      isConfiguredByProduct: Boolean(rawPolicy.isConfiguredByProduct || hasAnyConfigured),
      neverInvalidatesTechnicalRubric: true,
      tiers
    };
  }

  function getFundamentalRiskPolicy() {
    if (memoryStore.policy) return normalizeRiskPolicy(memoryStore.policy);
    const storage = getStorage();
    if (storage) {
      try {
        const raw = storage.getItem(STORAGE_KEY_POLICY);
        if (raw) {
          memoryStore.policy = normalizeRiskPolicy(JSON.parse(raw));
          return memoryStore.policy;
        }
      } catch (_) {}
    }
    return normalizeRiskPolicy(null);
  }

  function saveFundamentalRiskPolicy(policy) {
    const normalized = normalizeRiskPolicy(policy);
    memoryStore.policy = normalized;
    const storage = getStorage();
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY_POLICY, JSON.stringify(normalized));
      } catch (_) {}
    }
    return normalized;
  }

  function classifyScore(score, policy) {
    if (!Number.isFinite(Number(score))) return null;
    const p = normalizeRiskPolicy(policy);
    const s = Number(score);
    for (const tier of p.tiers) {
      if (s >= tier.minScore && s <= tier.maxScore) return tier;
    }
    return p.tiers[p.tiers.length - 1];
  }

  /**
   * Avalia o modificador de gestão de risco a partir da avaliação fundamentalista e da política.
   * Nunca altera a nota técnica do Rubric.
   */
  function evaluateRiskModifier(evaluation, policy = null) {
    const activePolicy = normalizeRiskPolicy(policy || getFundamentalRiskPolicy());
    if (!evaluation || evaluation.status === 'UNAVAILABLE' || evaluation.score === null) {
      return {
        applied: false,
        mode: 'OBSERVATIONAL_NO_DATA',
        riskModifier: 1,
        blockNewTrades: false,
        tier: null,
        explanation: 'Sem dados fundamentalistas suficientes: gestão de risco permanece neutra (1,00×) sem alterar a nota técnica.'
      };
    }

    if (evaluation.isStale) {
      return {
        applied: false,
        mode: 'OBSERVATIONAL_STALE',
        riskModifier: 1,
        blockNewTrades: false,
        tier: evaluation.classification,
        explanation: 'Análise fundamentalista desatualizada: modificador de risco mantido neutro (1,00×) até atualização dos dados.'
      };
    }

    const tier = classifyScore(evaluation.score, activePolicy);
    if (!tier) {
      return {
        applied: false,
        mode: 'NEUTRAL_UNTIL_CONFIGURED',
        riskModifier: 1,
        blockNewTrades: false,
        tier: null,
        explanation: 'Classificação indisponível; risco mantido neutro (1,00×).'
      };
    }

    if (tier.blockNewTrades) {
      return {
        applied: true,
        mode: 'POLICY_BLOCK',
        riskModifier: 0,
        blockNewTrades: true,
        tier,
        explanation: `Política fundamentalista configurada bloqueia novas entradas no cenário ${tier.label} (nota ${evaluation.score}/100), sem invalidar a nota técnica do setup.`
      };
    }

    if (tier.riskModifier === null) {
      return {
        applied: false,
        mode: 'NEUTRAL_UNTIL_CONFIGURED',
        riskModifier: 1,
        blockNewTrades: false,
        tier,
        explanation: `Cenário ${tier.label} (${evaluation.score}/100). Modificador de risco ainda não parametrizado na política (efeito atual: 1,00× neutro).`
      };
    }

    return {
      applied: true,
      mode: 'POLICY_MODIFIER',
      riskModifier: tier.riskModifier,
      blockNewTrades: false,
      tier,
      explanation: `Cenário ${tier.label} (${evaluation.score}/100) aplica modificador configurável de ${tier.riskModifier.toFixed(2).replace('.', ',')}× sobre o orçamento de risco, preservando a nota técnica.`
    };
  }

  /**
   * Motor único de avaliação fundamentalista de um contrato futuro.
   * Regras:
   * - Dado ausente NÃO é zero (repondera pesos dos critérios com dados válidos e informa dataCoveragePct).
   * - Notícias só recebem classificação de impacto quando há evidência suficiente (hasSufficientEvidence === true).
   * - Sinaliza claramente dados ausentes, parciais ou desatualizados.
   */
  function evaluateContractFundamentals({
    ticker,
    contractPrefix,
    observations = [],
    news = [],
    history = [],
    updatedAt = null,
    now = new Date(),
    maxStaleHours = DEFAULT_MAX_STALE_HOURS,
    policy = null
  } = {}) {
    const spec = FuturesContractsModel
      ? FuturesContractsModel.resolveContractSpec(ticker || contractPrefix || 'CCM')
      : { prefix: String(contractPrefix || 'CCM').toUpperCase(), name: String(contractPrefix || 'CCM'), commodityClass: 'AGRICULTURAL', multiplier: 1 };

    const criteria = getCriteriaForClass(spec.commodityClass);
    const totalPossibleWeight = criteria.reduce((sum, c) => sum + Number(c.weight || 0), 0) || 100;

    const obsByKey = new Map();
    if (Array.isArray(observations)) {
      for (const obs of observations) {
        if (obs && obs.key) obsByKey.set(String(obs.key), obs);
      }
    }

    const availableCriteria = [];
    const missingCriteria = [];

    for (const c of criteria) {
      const obs = obsByKey.get(c.key);
      const ratingDef = obs?.rating ? FACTOR_RATINGS[String(obs.rating).toUpperCase()] : null;
      const numericScore = Number.isFinite(Number(obs?.score))
        ? Math.max(0, Math.min(100, Number(obs.score)))
        : (ratingDef ? ratingDef.score : null);

      if (numericScore !== null) {
        availableCriteria.push({
          key: c.key,
          label: c.label,
          desc: c.desc,
          originalWeight: c.weight,
          rawScore: numericScore,
          rating: ratingDef ? ratingDef.key : (numericScore >= 75 ? 'FAVORAVEL' : numericScore >= 55 ? 'MODERADO' : numericScore >= 40 ? 'ATENCAO' : 'DESFAVORAVEL'),
          ratingLabel: ratingDef ? ratingDef.label : (numericScore >= 75 ? 'Favorável' : numericScore >= 55 ? 'Moderado' : numericScore >= 40 ? 'Atenção' : 'Desfavorável'),
          tone: ratingDef ? ratingDef.tone : (numericScore >= 75 ? 'good' : numericScore >= 55 ? 'neutral' : numericScore >= 40 ? 'warn' : 'bad'),
          summary: String(obs?.summary || '').trim(),
          source: String(obs?.source || 'Fonte não informada').trim(),
          publishedAt: obs?.publishedAt || obs?.updatedAt || updatedAt || null,
          recordType: RECORD_TYPES[obs?.recordType]?.key || 'OFFICIAL_DATA',
          recordTypeLabel: RECORD_TYPES[obs?.recordType]?.label || 'Dado Oficial',
          confidence: obs?.confidence || 'MEDIA'
        });
      } else {
        missingCriteria.push({
          key: c.key,
          label: c.label,
          desc: c.desc,
          originalWeight: c.weight,
          status: 'MISSING'
        });
      }
    }

    const coveredWeight = availableCriteria.reduce((sum, item) => sum + item.originalWeight, 0);
    const dataCoveragePct = Math.round((coveredWeight / totalPossibleWeight) * 100);

    // Reponderação proporcional dos critérios disponíveis (dado ausente nunca vira zero)
    const factors = availableCriteria.map(item => {
      const effectiveWeight = coveredWeight > 0 ? (item.originalWeight / coveredWeight) * 100 : 0;
      const contribution = (item.rawScore * effectiveWeight) / 100;
      return {
        ...item,
        effectiveWeight: Number(effectiveWeight.toFixed(2)),
        contribution: Number(contribution.toFixed(2))
      };
    });

    const hasSufficientData = availableCriteria.length > 0 && coveredWeight > 0;
    const score = hasSufficientData
      ? Number(factors.reduce((sum, item) => sum + item.contribution, 0).toFixed(1))
      : null;

    // Determinar timestamp mais recente e freshness
    const timestamps = [
      updatedAt,
      ...availableCriteria.map(f => f.publishedAt)
    ].filter(Boolean).map(ts => new Date(ts)).filter(d => Number.isFinite(d.getTime()));

    const latestDateObj = timestamps.length > 0
      ? new Date(Math.max(...timestamps.map(d => d.getTime())))
      : null;
    const latestUpdatedAt = latestDateObj ? latestDateObj.toISOString() : null;
    const nowDate = now instanceof Date ? now : new Date(now);
    const ageHours = latestDateObj ? (nowDate.getTime() - latestDateObj.getTime()) / (1000 * 60 * 60) : Infinity;
    const isStale = !latestDateObj || ageHours > maxStaleHours;

    const classification = hasSufficientData ? classifyScore(score, policy) : null;

    let status = 'OK';
    let statusMessage = '';
    if (!hasSufficientData) {
      status = 'UNAVAILABLE';
      statusMessage = 'Análise fundamentalista indisponível: não há dados suficientes registrados para este contrato.';
    } else if (isStale) {
      status = 'STALE';
      statusMessage = `Dados desatualizados (última atualização há ${Math.round(ageHours)}h). Não trate esta leitura como atual até revisar as fontes.`;
    } else if (dataCoveragePct < 100) {
      status = 'PARTIAL';
      statusMessage = `Cobertura parcial (${dataCoveragePct}%): critérios sem dados não foram zerados e os pesos disponíveis foram reponderados.`;
    } else {
      statusMessage = `Análise atualizada com 100% de cobertura dos critérios da classe ${spec.commodityClassLabel}.`;
    }

    // Normalizar notícias diferenciando dado oficial, notícia e interpretação, e impacto somente com evidência suficiente
    const normalizedNews = (Array.isArray(news) ? news : []).map((n, idx) => {
      const hasEvidence = Boolean(n.hasSufficientEvidence === true || n.evidenceLevel === 'CONFIRMED');
      const rawImpact = String(n.impact || '').toUpperCase();
      const validImpact = ['FAVORAVEL', 'NEUTRO', 'DESFAVORAVEL'].includes(rawImpact) ? rawImpact : null;
      return {
        id: n.id || `news-${spec.prefix}-${idx}`,
        title: String(n.title || '').trim(),
        summary: String(n.summary || '').trim(),
        source: String(n.source || 'Fonte não informada').trim(),
        publishedAt: n.publishedAt || null,
        recordType: RECORD_TYPES[n.recordType]?.key || 'NEWS',
        recordTypeLabel: RECORD_TYPES[n.recordType]?.label || 'Notícia',
        hasSufficientEvidence: hasEvidence,
        impact: hasEvidence && validImpact ? validImpact : 'SEM_EVIDENCIA',
        impactLabel: hasEvidence && validImpact
          ? ({ FAVORAVEL: 'Favorável', NEUTRO: 'Neutro', DESFAVORAVEL: 'Desfavorável' })[validImpact]
          : 'Sem evidência suficiente'
      };
    });

    const favorableFactors = factors.filter(f => f.tone === 'good');
    const attentionFactors = factors.filter(f => f.tone === 'warn' || f.tone === 'bad');

    const evaluation = {
      contractPrefix: spec.prefix,
      contractSpec: spec,
      commodityClass: spec.commodityClass,
      commodityClassLabel: spec.commodityClassLabel,
      status,
      statusMessage,
      isAvailable: hasSufficientData,
      isStale,
      ageHours: Number.isFinite(ageHours) ? Number(ageHours.toFixed(1)) : null,
      updatedAt: latestUpdatedAt,
      dataCoveragePct,
      coveredCriteriaCount: availableCriteria.length,
      totalCriteriaCount: criteria.length,
      score,
      classification,
      factors,
      missingCriteria,
      favorableFactors,
      attentionFactors,
      news: normalizedNews,
      history: Array.isArray(history) ? [...history] : [],
      auditTrail: {
        formula: 'Soma ponderada renormalizada sobre critérios com dados válidos (dado ausente não é zero).',
        totalPossibleWeight,
        coveredWeight,
        dataCoveragePct,
        sources: [...new Set(factors.map(f => f.source).filter(Boolean))],
        evaluatedAt: nowDate.toISOString()
      }
    };

    evaluation.riskModifier = evaluateRiskModifier(evaluation, policy);
    return evaluation;
  }

  // ── Persistência local de leituras e histórico append-only ────────────────

  function loadAllDatasets() {
    const storage = getStorage();
    if (storage) {
      try {
        const raw = storage.getItem(STORAGE_KEY_DATA);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            memoryStore.datasets = { ...memoryStore.datasets, ...parsed };
          }
        }
      } catch (_) {}
    }
    return memoryStore.datasets;
  }

  function saveContractDataset(prefix, dataset) {
    const key = String(prefix || '').trim().toUpperCase();
    if (!key || !dataset) return null;
    loadAllDatasets();
    memoryStore.datasets[key] = {
      ...dataset,
      contractPrefix: key,
      updatedAt: dataset.updatedAt || new Date().toISOString()
    };
    const storage = getStorage();
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY_DATA, JSON.stringify(memoryStore.datasets));
      } catch (_) {}
    }
    return memoryStore.datasets[key];
  }

  function getContractDataset(prefix) {
    const key = String(prefix || '').trim().toUpperCase();
    loadAllDatasets();
    return memoryStore.datasets[key] || null;
  }

  function loadAllHistory() {
    const storage = getStorage();
    if (storage) {
      try {
        const raw = storage.getItem(STORAGE_KEY_HISTORY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            memoryStore.history = { ...memoryStore.history, ...parsed };
          }
        }
      } catch (_) {}
    }
    return memoryStore.history;
  }

  function getEvaluationHistory(prefix) {
    const key = String(prefix || '').trim().toUpperCase();
    loadAllHistory();
    return Array.isArray(memoryStore.history[key]) ? [...memoryStore.history[key]] : [];
  }

  /**
   * Append-only: registra uma nova avaliação no histórico sem sobrescrever registros anteriores.
   */
  function recordEvaluationHistory(prefix, evaluation, changeReason = '') {
    const key = String(prefix || '').trim().toUpperCase();
    if (!key || !evaluation || evaluation.score === null) return null;
    loadAllHistory();
    const list = Array.isArray(memoryStore.history[key]) ? [...memoryStore.history[key]] : [];
    const prev = list.at(-1) || null;
    const delta = prev && Number.isFinite(Number(prev.score))
      ? Number((evaluation.score - Number(prev.score)).toFixed(1))
      : null;

    const entry = {
      id: `eval-${key}-${Date.now()}-${list.length + 1}`,
      contractPrefix: key,
      evaluatedAt: evaluation.updatedAt || new Date().toISOString(),
      score: evaluation.score,
      classification: evaluation.classification?.label || null,
      classificationKey: evaluation.classification?.key || null,
      dataCoveragePct: evaluation.dataCoveragePct,
      deltaFromPrevious: delta,
      changeReason: String(changeReason || (prev ? 'Atualização de fatores fundamentalistas' : 'Avaliação inicial registrada')).trim(),
      sources: evaluation.auditTrail?.sources || []
    };

    list.push(entry);
    memoryStore.history[key] = list;
    const storage = getStorage();
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(memoryStore.history));
      } catch (_) {}
    }
    return entry;
  }

  // ── Bridge de estado Novo Trade ↔ Inteligência de Futuros ─────────────────

  function savePendingNewTradeReturnState(state) {
    if (!state || typeof state !== 'object') return;
    memoryStore.pendingNewTradeState = { ...state, savedAt: new Date().toISOString() };
    const storage = getStorage();
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY_NEWTRADE_DRAFT, JSON.stringify(memoryStore.pendingNewTradeState));
      } catch (_) {}
    }
  }

  function peekPendingNewTradeReturnState() {
    if (memoryStore.pendingNewTradeState) return memoryStore.pendingNewTradeState;
    const storage = getStorage();
    if (storage) {
      try {
        const raw = storage.getItem(STORAGE_KEY_NEWTRADE_DRAFT);
        if (raw) {
          memoryStore.pendingNewTradeState = JSON.parse(raw);
          return memoryStore.pendingNewTradeState;
        }
      } catch (_) {}
    }
    return null;
  }

  function clearPendingNewTradeReturnState() {
    memoryStore.pendingNewTradeState = null;
    const storage = getStorage();
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY_NEWTRADE_DRAFT);
      } catch (_) {}
    }
  }

  function resetMemoryStoreForTests() {
    memoryStore.datasets = {};
    memoryStore.history = {};
    memoryStore.policy = null;
    memoryStore.pendingNewTradeState = null;
  }

  return {
    CLASS_CRITERIA,
    FACTOR_RATINGS,
    RECORD_TYPES,
    DEFAULT_FUNDAMENTAL_RISK_POLICY,
    DEFAULT_MAX_STALE_HOURS,
    registerCommodityClass,
    getCriteriaForClass,
    normalizeRiskPolicy,
    getFundamentalRiskPolicy,
    saveFundamentalRiskPolicy,
    classifyScore,
    evaluateRiskModifier,
    evaluateContractFundamentals,
    saveContractDataset,
    getContractDataset,
    getEvaluationHistory,
    recordEvaluationHistory,
    savePendingNewTradeReturnState,
    peekPendingNewTradeReturnState,
    clearPendingNewTradeReturnState,
    resetMemoryStoreForTests
  };
});
