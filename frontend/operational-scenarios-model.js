/**
 * NINJA SWING TRADE — OPERATIONAL SCENARIOS MODEL (MÉTODO OURO 02/10)
 *
 * Fonte única dos dois cenários operacionais vigentes do Método Ouro:
 * - CENARIO_01_CONTRACAO_RETOMADA ("Cenário 01 — Contração e Retomada" · Volatilidade)
 * - CENARIO_02_ROMPIMENTO_EXPANSAO ("Cenário 02 — Rompimento e Expansão" · Tendência)
 *
 * Regras obrigatórias:
 * - IFR2/FR2 NÃO é mais estratégia/gatilho ativo e é rejeitado em novas operações.
 * - Registros históricos com IFR2/FR2 são preservados como legado somente leitura
 *   (LEGADO_IFR2) e nunca misturados às estatísticas dos dois cenários atuais.
 * - Registros históricos sem classificação ou incompatíveis recebem NAO_CLASSIFICADO_LEGADO.
 */

(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OperationalScenariosModel = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SCENARIO_IDS = Object.freeze({
    CONTRACAO_RETOMADA: 'CENARIO_01_CONTRACAO_RETOMADA',
    ROMPIMENTO_EXPANSAO: 'CENARIO_02_ROMPIMENTO_EXPANSAO'
  });

  const LEGACY_TAGS = Object.freeze({
    IFR2: 'LEGADO_IFR2',
    UNCLASSIFIED: 'NAO_CLASSIFICADO_LEGADO'
  });

  const NEW_TRADE_SELECTOR_COPY = Object.freeze({
    title: 'Qual cenário você identificou?',
    description: 'Identifique o comportamento do preço em relação à estrutura das SMAs 20 e 200 e à Banda de Keltner.'
  });

  const SCENARIO_CATALOG = Object.freeze({
    [SCENARIO_IDS.CONTRACAO_RETOMADA]: Object.freeze({
      id: SCENARIO_IDS.CONTRACAO_RETOMADA,
      code: '01',
      title: 'CENÁRIO 01 — CONTRAÇÃO E RETOMADA',
      compactName: 'Contração e Retomada',
      secondaryTag: 'VOLATILIDADE',
      subtitle: '1-2-3 de Compra',
      label: 'Cenário 01 — Contração e Retomada',
      shortLabel: 'Cenário 01 · Contração e Retomada',
      classification: 'Volatilidade',
      legacyWorkspaceKey: 'volatility_trading',
      recommendedTrigger: '123_COMPRA',
      summary: 'Comprar na contração, buscando a retomada.',
      compactAction: 'Comprar na retomada.',
      compactDescription: 'Em estrutura de alta (SMA 20 acima da SMA 200), o preço recua até uma região de suporte, como a Banda Inferior de Keltner ou a SMA 200, buscando retomada do movimento.',
      cardDescription: 'A estrutura está favorável, com as SMA 20 e SMA 200 alinhadas. O preço contrai dentro da Banda de Keltner. Identifique o padrão 1-2-3 de compra e aguarde o gatilho para buscar a retomada do movimento.',
      description: 'Estrutura favorável das SMA 20 e SMA 200; preço contrai dentro da Banda de Keltner centrada na SMA 20; buscar gatilho 1-2-3 de compra para operar a retomada.'
    }),
    [SCENARIO_IDS.ROMPIMENTO_EXPANSAO]: Object.freeze({
      id: SCENARIO_IDS.ROMPIMENTO_EXPANSAO,
      code: '02',
      title: 'CENÁRIO 02 — ROMPIMENTO E EXPANSÃO',
      compactName: 'Rompimento e Expansão',
      secondaryTag: 'TENDÊNCIA',
      subtitle: 'Estouro da Banda',
      label: 'Cenário 02 — Rompimento e Expansão',
      shortLabel: 'Cenário 02 · Rompimento e Expansão',
      classification: 'Tendência',
      legacyWorkspaceKey: 'trend_following',
      recommendedTrigger: 'BREAKOUT',
      summary: 'Operar a expansão, buscando a continuidade.',
      compactAction: 'Operar a expansão.',
      compactDescription: 'O preço rompe a Banda de Keltner, demonstrando expansão da volatilidade e força do movimento, com possibilidade de continuidade da tendência.',
      cardDescription: 'O preço rompe a Banda de Keltner, demonstrando expansão do movimento. Avalie a força do rompimento e a estrutura predominante para buscar uma possível continuidade.',
      description: 'Preço rompe a Banda de Keltner indicando expansão; avaliar entrada na direção da estrutura predominante (SMA 200 / SMA 20) para buscar continuidade.'
    })
  });

  const ACTIVE_SCENARIO_LIST = Object.freeze([
    SCENARIO_CATALOG[SCENARIO_IDS.CONTRACAO_RETOMADA],
    SCENARIO_CATALOG[SCENARIO_IDS.ROMPIMENTO_EXPANSAO]
  ]);

  const IFR2_PATTERNS = [
    /\bifr\s*2\b/i,
    /\bfr\s*2\b/i,
    /ifr2/i,
    /volatility_swing_ifr2/i,
    /volatility-ifr2/i,
    /\brsi\s*\(?2\)?\b/i,
    /revers[aã]o\s*[aà]\s*m[eé]dia/i,
    /mean[\s_-]*reversion/i
  ];

  function cleanText(val) {
    return String(val == null ? '' : val).trim();
  }

  function isLegacyIfr2Value(raw) {
    const str = cleanText(raw);
    if (!str) return false;
    return IFR2_PATTERNS.some((rx) => rx.test(str));
  }

  function isLegacyIfr2Record(record) {
    if (!record || typeof record !== 'object') return false;
    const meta = record.metadata && typeof record.metadata === 'object' ? record.metadata : {};
    const fields = [
      record.legacy_strategy_tag,
      record.legacyStrategyTag,
      record.strategy_type,
      record.strategyType,
      record.operational_scenario,
      record.operationalScenario,
      record.setup_trigger,
      record.setupTrigger,
      record.entry_setup,
      record.entrySetup,
      record.setup,
      record.rubric_version,
      record.rubricVersion,
      meta.legacyStrategyTag,
      meta.setup,
      meta.setupTrigger,
      meta.strategyType,
      meta.gradingVersion
    ];
    return fields.some((value) => isLegacyIfr2Value(value));
  }

  /**
   * Normaliza um identificador de cenário para um dos 2 IDs oficiais do Método Ouro.
   * Rejeita explicitamente qualquer referência a IFR2/FR2 (retorna null).
   */
  function normalizeActiveScenario(raw) {
    const text = cleanText(raw);
    if (!text) return null;
    if (isLegacyIfr2Value(text)) return null;

    const upper = text.toUpperCase().replace(/[\s-]+/g, '_');

    if (
      upper === SCENARIO_IDS.CONTRACAO_RETOMADA ||
      upper === 'CENARIO_01' ||
      upper === 'CENARIO1' ||
      upper === 'CONTRACAO_RETOMADA' ||
      upper === 'VOLATILIDADE' ||
      upper === 'VOLATILITY_TRADING' ||
      upper === 'VOLATILITY'
    ) {
      return SCENARIO_IDS.CONTRACAO_RETOMADA;
    }

    if (
      upper === SCENARIO_IDS.ROMPIMENTO_EXPANSAO ||
      upper === 'CENARIO_02' ||
      upper === 'CENARIO2' ||
      upper === 'ROMPIMENTO_EXPANSAO' ||
      upper === 'TENDENCIA' ||
      upper === 'TREND_FOLLOWING' ||
      upper === 'TREND'
    ) {
      return SCENARIO_IDS.ROMPIMENTO_EXPANSAO;
    }

    return null;
  }

  function getScenarioById(id) {
    const normalized = normalizeActiveScenario(id);
    return normalized ? SCENARIO_CATALOG[normalized] : null;
  }

  function getActiveScenarios() {
    return ACTIVE_SCENARIO_LIST.slice();
  }

  /**
   * Valida payload de NOVA operação.
   * Rejeita categoricamente IFR2/FR2 e exige um dos 2 cenários oficiais.
   */
  function validateNewOperationInput(payload) {
    const src = payload && typeof payload === 'object' ? payload : {};
    const triggerFields = [src.setupTrigger, src.setup_trigger, src.setup, src.entrySetup, src.entry_setup];
    const strategyFields = [src.operationalScenario, src.operational_scenario, src.strategyType, src.strategy_type, src.strategyId];

    if (triggerFields.some(isLegacyIfr2Value) || strategyFields.some(isLegacyIfr2Value)) {
      return {
        valid: false,
        scenarioId: null,
        error: 'IFR2/FR2 foi descontinuado no Método Ouro e não pode ser selecionado em novas operações. Escolha Cenário 01 — Contração e Retomada ou Cenário 02 — Rompimento e Expansão.'
      };
    }

    const rawScenario = src.operationalScenario || src.operational_scenario || src.strategyType || src.strategy_type || src.strategyId;
    if (!rawScenario) {
      return {
        valid: true,
        scenarioId: SCENARIO_IDS.ROMPIMENTO_EXPANSAO,
        error: null
      };
    }

    const normalized = normalizeActiveScenario(rawScenario);
    if (!normalized) {
      return {
        valid: false,
        scenarioId: null,
        error: `Cenário operacional inválido: "${rawScenario}". Utilize CENARIO_01_CONTRACAO_RETOMADA ou CENARIO_02_ROMPIMENTO_EXPANSAO.`
      };
    }

    return {
      valid: true,
      scenarioId: normalized,
      error: null
    };
  }

  /**
   * Classifica um registro histórico preservando dados antigos sem misturar legado
   * (IFR2/FR2 ou registros sem classificação) às estatísticas dos 2 cenários atuais.
   */
  function classifyHistoricalRecord(record) {
    if (!record || typeof record !== 'object') {
      return {
        scenarioId: null,
        legacyTag: LEGACY_TAGS.UNCLASSIFIED,
        isLegacy: true,
        includeInActiveStats: false,
        displayLabel: 'Legado · Sem Classificação',
        classification: 'Legado'
      };
    }

    if (isLegacyIfr2Record(record)) {
      return {
        scenarioId: null,
        legacyTag: LEGACY_TAGS.IFR2,
        isLegacy: true,
        includeInActiveStats: false,
        displayLabel: 'Legado · IFR2/FR2 (Histórico)',
        classification: 'Legado'
      };
    }

    const rawScenario = record.operational_scenario || record.operationalScenario || record.strategy_type || record.strategyType;
    const scenarioId = normalizeActiveScenario(rawScenario);
    if (scenarioId) {
      const meta = SCENARIO_CATALOG[scenarioId];
      return {
        scenarioId,
        legacyTag: null,
        isLegacy: false,
        includeInActiveStats: true,
        displayLabel: meta.label,
        classification: meta.classification
      };
    }

    return {
      scenarioId: null,
      legacyTag: LEGACY_TAGS.UNCLASSIFIED,
      isLegacy: true,
      includeInActiveStats: false,
      displayLabel: 'Legado · Sem Classificação',
      classification: 'Legado'
    };
  }

  return {
    SCENARIO_IDS,
    LEGACY_TAGS,
    NEW_TRADE_SELECTOR_COPY,
    SCENARIO_CATALOG,
    getActiveScenarios,
    getScenarioById,
    isLegacyIfr2Value,
    isLegacyIfr2Record,
    normalizeActiveScenario,
    validateNewOperationInput,
    classifyHistoricalRecord
  };
});
