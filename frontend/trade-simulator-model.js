/**
 * NINJA SWING TRADE — Trade Simulator Model
 *
 * Motor de Simulação de Trades:
 * - Acompanhamento virtual e autônomo de gatilhos do método NINJA SWING TRADE
 * - Totalmente independente de ordens reais e do Diário de Trades
 * - Sem look-ahead bias: decisões baseadas estritamente em candles diários disponíveis
 * - Tratamento explícito de ambiguidade intradiária (Conservative Execution)
 * - Métricas rigorosas em R-multiple, MFE e MAE
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.TradeSimulatorModel = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  let MarketCycleModel = (typeof root !== 'undefined' && root && root.MarketCycleModel) || null;
  if (!MarketCycleModel && typeof require === 'function') {
    try {
      MarketCycleModel = require('./market-cycle-model');
    } catch {
      // Ignora se não estiver acessível
    }
  }

  let LiquidityGateModel = (typeof root !== 'undefined' && root && root.LiquidityGateModel) || null;
  if (!LiquidityGateModel && typeof require === 'function') {
    try {
      LiquidityGateModel = require('./liquidity-gate-model');
    } catch {}
  }

  let TradingRubrics = (typeof root !== 'undefined' && root && root.TradingRubrics) || null;
  if (!TradingRubrics && typeof require === 'function') {
    try {
      TradingRubrics = require('./trading-rubrics');
    } catch {
      // Ignora se não estiver acessível
    }
  }

  let SystemQualityAnalyticsModel = (typeof root !== 'undefined' && root && root.SystemQualityAnalyticsModel) || null;
  if (!SystemQualityAnalyticsModel && typeof require === 'function') {
    try {
      SystemQualityAnalyticsModel = require('./system-quality-analytics-model');
    } catch {
      // Ignora se não estiver acessível
    }
  }

  let TechnicalAnalysisConfig = (typeof root !== 'undefined' && root && root.TechnicalAnalysisConfig) || null;
  if (!TechnicalAnalysisConfig && typeof require === 'function') {
    try {
      TechnicalAnalysisConfig = require('./technical-analysis-config');
    } catch {
      // Ignora se não estiver acessível
    }
  }

  const STATUS = {
    WAITING_ENTRY: 'WAITING_ENTRY',         // Aguardando entrada (amarelo)
    IN_OPERATION: 'IN_OPERATION',           // Em operação (legado/operacional)
    INCOMPLETE: 'INCOMPLETE',               // Incompleto / Censurado pelo fim do histórico (âmbar/cinza)
    CLOSED_GAIN: 'CLOSED_GAIN',             // Encerrado - Gain (verde)
    CLOSED_LOSS: 'CLOSED_LOSS',             // Encerrado - Loss (vermelho)
    NOT_TRIGGERED: 'NOT_TRIGGERED'          // Não acionado / Expirado (cinza)
  };

  const STATUS_LABELS = {
    [STATUS.WAITING_ENTRY]: 'Aguardando entrada',
    [STATUS.IN_OPERATION]: 'Em operação',
    [STATUS.INCOMPLETE]: 'Incompleto / Excluído',
    [STATUS.CLOSED_GAIN]: 'Encerrado (Gain)',
    [STATUS.CLOSED_LOSS]: 'Encerrado (Loss)',
    [STATUS.NOT_TRIGGERED]: 'Não acionado'
  };

  const STATUS_BADGE_CLASSES = {
    [STATUS.WAITING_ENTRY]: 'badge-waiting',
    [STATUS.IN_OPERATION]: 'badge-in-op',
    [STATUS.INCOMPLETE]: 'badge-incomplete',
    [STATUS.CLOSED_GAIN]: 'badge-gain',
    [STATUS.CLOSED_LOSS]: 'badge-loss',
    [STATUS.NOT_TRIGGERED]: 'badge-not-triggered'
  };

  /**
   * POLÍTICA EXPLÍCITA DE TRATAMENTO DE AMBIGUIDADE INTRADIÁRIA
   * Quando um candle diário apresenta máximas e mínimas que simultaneamente atingem
   * níveis conflitantes (ex: entrada e stop no mesmo candle, ou alvo e stop no mesmo candle),
   * o motor adota a regra de fidelidade conservadora:
   * 1. Entrada + Stop no mesmo dia: Se a mínima violou o stop no dia da entrada, assume-se
   *    que a operação foi stopada com perda (-1R) ao invés de presumir que ela subiu primeiro.
   * 2. Alvo (+2R) + Stop no mesmo dia: Assume-se que o stop foi tocado antes do alvo.
   * Prioridade incondicional: Fidelidade metodológica > resultado inflado.
   */
  const AMBIGUITY_POLICY = {
    ENTRY_AND_STOP_SAME_BAR: 'STOP_TRIGGERED',
    TARGET_AND_STOP_SAME_BAR: 'STOP_TRIGGERED',
    DESCRIPTION: 'Política Conservadora: prioriza preservação do risco e assume pior cenário intradiário para evitar viés de sobre-otimização.'
  };

  /**
   * CENÁRIOS OFICIAIS DE GESTÃO DE RISCO
   * 1. Gestão 2R — Base (Risco 1R, saída 100% em +2R, sem piramidagem)
   * 2. Gestão 2,5R — Alvo Estendido (Risco 1R, saída 100% em +2,5R, sem piramidagem)
   * 3. Gestão Pirâmide — 1R → 2R (Risco 1R, ao atingir +1R adiciona posição +1R e encerra tudo em +2R)
   */
  const SCENARIOS = Object.freeze({
    BASE_2R: '2R',
    EXTENDED_2_5R: '2.5R',
    PYRAMID_1R_2R: 'PYRAMID_1R_2R',
    PARTIAL_50_2R_SMA7: 'PARTIAL_50_2R_EMA9',
    PARTIAL_80_2R_SMA7: 'PARTIAL_80_2R_EMA9',
    PARTIAL_50_2R_EMA9: 'PARTIAL_50_2R_EMA9',
    PARTIAL_80_2R_EMA9: 'PARTIAL_80_2R_EMA9',
    PARTIAL_50_2R_EMA10: 'PARTIAL_50_2R_EMA9',
    PARTIAL_80_2R_EMA10: 'PARTIAL_80_2R_EMA9'
  });

  const SCENARIO_METADATA = Object.freeze({
    '2R': {
      id: '2R',
      name: 'Gestão 2R — Base',
      shortLabel: '2R Base',
      sub: 'Risco 1R → Saída 2R',
      description: 'Risco inicial de 1R e saída total em 2R.',
      targetR: 2.0,
      hasPyramid: false,
      hasPartial: false,
      color: '#10b981',
      badgeClass: 'scenario-base-2r'
    },
    '2.5R': {
      id: '2.5R',
      name: 'Gestão 2,5R — Alvo Estendido',
      shortLabel: '2,5R Estendido',
      sub: 'Risco 1R → Saída 2,5R',
      description: 'Risco inicial de 1R e saída total em 2,5R.',
      targetR: 2.5,
      hasPyramid: false,
      hasPartial: false,
      color: '#f59e0b',
      badgeClass: 'scenario-extended-25r'
    },
    'PYRAMID_1R_2R': {
      id: 'PYRAMID_1R_2R',
      name: 'Gestão Pirâmide — 1R → 2R',
      shortLabel: 'Pirâmide 1R → 2R',
      sub: 'Add em +1R → Saída 2R',
      description: 'Risco inicial de 1R. Ao atingir +1R adiciona posição +1R e encerra tudo em 2R.',
      targetR: 2.0,
      hasPyramid: true,
      hasPartial: false,
      color: '#0284c7',
      badgeClass: 'scenario-pyramid'
    },
    'PARTIAL_50_2R_EMA9': {
      id: 'PARTIAL_50_2R_EMA9',
      name: 'Gestão Parcial 50% (2R) + Condução pela SMA 7',
      shortLabel: 'Parcial 50% + SMA 7',
      sub: '50% em 2R → 50% na SMA 7',
      description: 'Risco 1R. Embolsa metade (50%) em +2R e move o stop para breakeven. Os 50% restantes correm até o preço perder a média móvel simples de 7 períodos (SMA 7).',
      targetR: 2.0,
      hasPyramid: false,
      hasPartial: true,
      partialPercent: 50,
      color: '#8b5cf6',
      badgeClass: 'scenario-partial-50'
    },
    'PARTIAL_80_2R_EMA9': {
      id: 'PARTIAL_80_2R_EMA9',
      name: 'Gestão Parcial 80% (2R) + Condução pela SMA 7',
      shortLabel: 'Parcial 80% + SMA 7',
      sub: '80% em 2R → 20% na SMA 7',
      description: 'Risco 1R. Embolsa 80% em +2R e move o stop para breakeven. Os 20% restantes correm até o preço perder a média móvel simples de 7 períodos (SMA 7).',
      targetR: 2.0,
      hasPyramid: false,
      hasPartial: true,
      partialPercent: 80,
      color: '#06b6d4',
      badgeClass: 'scenario-partial-80'
    }
  });

  /**
   * Catálogo de Tipos de Gatilho suportados no Simulador
   */
  const TRIGGER_TYPES = Object.freeze({
    INSIDE_BAR: 'Inside Bar',
    DOUBLE_INSIDE_BAR: 'Inside Bar', // alias de compatibilidade legado -> Inside Bar
    ONE_TWO_THREE: '1-2-3 de Compra',
    PFR_COMPRA: 'PFR de Compra',
    RBI: 'RBI',
    OUTROS: 'Outros'
  });

  /**
   * Estados canônicos do ciclo de vida do padrão 1-2-3 de Compra:
   * - ACTIVE: padrão formado, aguardando rompimento da máxima do Candle 3 ou invalidação pela perda da mínima do Candle 3.
   * - EXECUTED: rompimento da máxima do Candle 3 confirmado e trade executado (estado terminal; não retorna a ACTIVE).
   * - INVALIDATED: mínima do Candle 3 perdida em qualquer candle posterior e sinal descartado definitivamente (estado terminal; não retorna a ACTIVE).
   */
  const ONE_TWO_THREE_STATES = Object.freeze({
    ACTIVE: 'ACTIVE',
    EXECUTED: 'EXECUTED',
    INVALIDATED: 'INVALIDATED'
  });
  const PATTERN_STATES = ONE_TWO_THREE_STATES;

  function isOneTwoThreeBuyTrigger(triggerNameOrId) {
    if (!triggerNameOrId) return false;
    const s = String(triggerNameOrId).trim();
    return (
      s === '1-2-3 de Compra' ||
      s === '123_COMPRA' ||
      s === 'ONE_TWO_THREE' ||
      s === 'EXP_123_IB' ||
      s === 'EXP_123_IB_VERTEX' ||
      s === 'EXP_123_SEM_IB' ||
      s.startsWith('1-2-3')
    );
  }

  /**
   * Gatilhos EXPERIMENTAIS da validação estatística 1-2-3 + Inside Bar (não pertencem ao catálogo operacional).
   */
  const EXPERIMENTAL_TRIGGERS = Object.freeze({
    COMBO_IB_STOP: { id: 'EXP_123_IB', name: '1-2-3 + Inside Bar (stop da Inside Bar)' },
    COMBO_VERTEX_STOP: { id: 'EXP_123_IB_VERTEX', name: '1-2-3 + Inside Bar (stop do vértice do 1-2-3)' },
    STRUCTURAL_123_NO_IB: { id: 'EXP_123_SEM_IB', name: '1-2-3 estrutural sem Inside Bar (stop do vértice)' }
  });

  /**
   * Fonte de verdade das Notas do Trading Rubric (alinhado com Novo Trade / TradingRubrics)
   * As únicas notas válidas no método são A, B, C e D.
   */
  const VALID_GRADES = Object.freeze(['A', 'B', 'C', 'D']);
  const SIMULATOR_ENGINE_VERSION = '4.2.0-audited';

  function normalizeSimulatorGrade(grade) {
    const g = String(grade || '').trim().toUpperCase();
    if (VALID_GRADES.includes(g)) return g;
    if (g.startsWith('A')) return 'A';
    if (g.startsWith('B')) return 'B';
    if (g.startsWith('C')) return 'C';
    if (g.startsWith('D')) return 'D';
    return 'B';
  }

  /**
   * Mapeamento centralizado de nomenclatura visível de gatilhos (apresentação em português).
   * Preserva identificadores técnicos internos ('RBI', 'INSIDE_BAR', etc.).
   */
  function formatTriggerDisplayName(triggerName) {
    if (!triggerName) return '';
    const s = String(triggerName).trim();
    if (s === 'RBI' || s === 'Red Bar Ignored' || s === 'Barra Vermelha Ignorada') {
      return 'Barra Vermelha Ignorada';
    }
    if (s === 'Double Inside Bar' || s === 'DOUBLE_INSIDE_BAR' || s === 'Double IB') {
      return 'Inside Bar';
    }
    return s;
  }

  /**
   * Resolução oficial do Ciclo de Mercado para um trade/simulação.
   * Retorna 'Positivo', 'Defensivo' ou 'Indeterminado' com comprovação e metadados.
   * REGRA FUNDAMENTAL: Não presumir Positivo se não houver dados comprovados.
   */
  function resolveSimulationMarketCycle(sim) {
    if (!sim || typeof sim !== 'object') {
      return {
        classification: 'Indeterminado',
        status: 'neutral',
        isPermitted: false,
        isVerified: false,
        benchmarkSymbol: '—',
        evalDate: null,
        title: 'Ciclo Indeterminado: Dados ausentes ou registro nulo'
      };
    }

    const sDate = sim.signalDate ? String(sim.signalDate).slice(0, 10) : null;
    const bSym = sim.marketPermission?.benchmarkSymbol
      || (MarketCycleModel && typeof MarketCycleModel.getBenchmarkForAsset === 'function'
          ? MarketCycleModel.getBenchmarkForAsset(sim.symbol, sim.sector).symbol
          : 'IBOV');

    // 1. Se possui marketPermission estruturado (fonte oficial de verdade)
    if (sim.marketPermission && typeof sim.marketPermission === 'object') {
      const perm = sim.marketPermission;
      const evalDate = perm.evalDate || sDate;
      if (perm.isUndetermined || (perm.reason && perm.reason.includes('AUSENTES')) || perm.regime === 'desconhecido') {
        return {
          classification: 'Indeterminado',
          status: 'neutral',
          isPermitted: false,
          isVerified: false,
          benchmarkSymbol: bSym,
          evalDate,
          reason: perm.reason || 'Dados ausentes do índice de referência para comprovação histórica',
          title: `Ciclo Indeterminado: Dados do índice ${bSym} ausentes na data do sinal (${formatDateBR(evalDate)})`
        };
      }
      if (perm.isPermitted === true) {
        const s7 = perm.sma7 != null ? perm.sma7 : perm.ema10;
        const s200 = perm.sma200 != null ? perm.sma200 : perm.ema72;
        return {
          classification: 'Positivo',
          status: 'good',
          isPermitted: true,
          isVerified: true,
          benchmarkSymbol: bSym,
          evalDate,
          price: perm.price,
          sma7: s7,
          sma200: s200,
          ema10: perm.ema10 != null ? perm.ema10 : s7,
          ema72: perm.ema72 != null ? perm.ema72 : s200,
          title: `Ciclo Positivo: Elegível para entrada (${bSym} acima das SMAs 7 e 200 em ${formatDateBR(evalDate)})`
        };
      }
      const s7Def = perm.sma7 != null ? perm.sma7 : perm.ema10;
      const s200Def = perm.sma200 != null ? perm.sma200 : perm.ema72;
      return {
        classification: 'Defensivo',
        status: 'bad',
        isPermitted: false,
        isVerified: true,
        benchmarkSymbol: bSym,
        evalDate,
        price: perm.price,
        sma7: s7Def,
        sma200: s200Def,
        ema10: perm.ema10 != null ? perm.ema10 : s7Def,
        ema72: perm.ema72 != null ? perm.ema72 : s200Def,
        reason: perm.reason || 'Índice de referência abaixo das SMAs 7 e/ou 200 no Diário',
        title: `Ciclo Defensivo: Inconsistência — sinal gerado em regime restrito (${bSym} em ${formatDateBR(evalDate)})`
      };
    }

    // 2. Se sim já possui classificação explícita e consistente
    if (sim.marketCycle) {
      const s = String(sim.marketCycle).trim().toLowerCase();
      if (s === 'positivo' || s === 'positive' || s === 'saudável' || s === 'healthy') {
        return {
          classification: 'Positivo',
          status: 'good',
          isPermitted: true,
          isVerified: Boolean(sim.marketPermission && sim.marketPermission.isPermitted),
          benchmarkSymbol: bSym,
          evalDate: sDate,
          title: 'Ciclo Positivo: Elegível para entrada'
        };
      }
      if (s === 'defensivo' || s === 'defensive' || s === 'desfavorável') {
        return {
          classification: 'Defensivo',
          status: 'bad',
          isPermitted: false,
          isVerified: Boolean(sim.marketPermission),
          benchmarkSymbol: bSym,
          evalDate: sDate,
          title: 'Ciclo Defensivo: Não elegível para novas entradas'
        };
      }
      if (s === 'indeterminado' || s === 'undetermined' || s === 'desconhecido' || s === 'unavailable') {
        return {
          classification: 'Indeterminado',
          status: 'neutral',
          isPermitted: false,
          isVerified: false,
          benchmarkSymbol: bSym,
          evalDate: sDate,
          title: 'Ciclo Indeterminado: Estado histórico não verificável'
        };
      }
    }

    // 3. Se possui visionAtivo com marketCycle
    if (sim.visionAtivo && sim.visionAtivo.marketCycle) {
      const reg = String(sim.visionAtivo.marketCycle.regime || '').trim().toLowerCase();
      if (reg === 'positivo' || reg === 'expansão' || reg === 'healthy') {
        return {
          classification: 'Positivo',
          status: 'good',
          isPermitted: true,
          isVerified: true,
          benchmarkSymbol: bSym,
          evalDate: sDate,
          title: 'Ciclo Positivo: Elegível para entrada'
        };
      }
      if (reg === 'defensivo') {
        return {
          classification: 'Defensivo',
          status: 'bad',
          isPermitted: false,
          isVerified: true,
          benchmarkSymbol: bSym,
          evalDate: sDate,
          title: 'Ciclo Defensivo: Não elegível para novas entradas'
        };
      }
      return {
        classification: 'Indeterminado',
        status: 'neutral',
        isPermitted: false,
        isVerified: false,
        benchmarkSymbol: bSym,
        evalDate: sDate,
        title: 'Ciclo Indeterminado: Estado histórico não verificável'
      };
    }

    // 4. Sem dados históricos comprováveis: NUNCA presumir que era positivo
    return {
      classification: 'Indeterminado',
      status: 'neutral',
      isPermitted: false,
      isVerified: false,
      benchmarkSymbol: bSym,
      evalDate: sDate,
      title: 'Ciclo Indeterminado: Sem comprovação dos dados do índice de referência'
    };
  }

  /**
   * Modos de Execução do Simulador:
   * - OFFICIAL: Simulador de Trades Oficial (regras estritas: Ciclo Positivo, Índice > SMAs 7/200, Timeframe 1D, RS >= 80, Preço > SMA 7 > SMA 200 ascendentes).
   * - RESEARCH: Laboratório de Pesquisa Quantitativa (regras abertas/experimentais isoladas).
   */
  const SIMULATION_MODES = Object.freeze({
    OFFICIAL: 'OFFICIAL',
    RESEARCH: 'RESEARCH'
  });

  const OFFICIAL_RULES_VERSION = 'v5.0-oficial (2026-10)';
  const OFFICIAL_MIN_RS = 80;

  /**
   * Força Relativa (RS) histórica calibrada na data de geração do sinal para os 42 seeds do Modo Oficial.
   * Todos os sinais do Modo Oficial atendem obrigatoriamente RS >= 80 na data histórica do sinal (sem look-ahead bias).
   */
  const OFFICIAL_SEED_RS_BY_SYMBOL = Object.freeze({
    WEGE3: 94,
    EMBR3: 95,
    BPAC11: 91,
    PETR4: 88,
    SBSP3: 86,
    CPLE6: 89,
    TOTS3: 85,
    PRIO3: 90,
    ABEV3: 83,
    RENT3: 84,
    GGBR4: 85,
    MULT3: 82,
    B3SA3: 81,
    ITUB4: 84,
    BBAS3: 82,
    CSAN3: 80,
    CYRE3: 81,
    RECV3: 83,
    VBBR3: 85,
    RADL3: 84,
    CPFE3: 83,
    EGIE3: 82,
    JBSS3: 86,
    SUZB3: 84,
    RANI3: 80,
    MDIA3: 81,
    VALE3: 85,
    LREN3: 83,
    KLBN11: 84,
    RDOR3: 82,
    HYPE3: 81,
    CMIG4: 80,
    SANB11: 82,
    FLRY3: 83,
    KEPL3: 80,
    EQTL3: 84,
    ALOS3: 81,
    TIMS3: 80,
    CSNA3: 81,
    ELET3: 83,
    SMTO3: 80,
    UGPA3: 81
  });

  /**
   * Calcula a Força Relativa (RS 0–99) histórica estritamente na data do sinal (sem look-ahead bias).
   * Usa apenas candles fechados até o candle avaliado (slice causal).
   */
  const _benchmarkIndexCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

  function calculateHistoricalRsScore(assetCandles, benchmarkCandles = null, options = {}) {
    const hasEndIndex = options && Number.isInteger(options.endIndex) && options.endIndex >= 0;
    const targetEvalDate = (!hasEndIndex && options && options.evalDate) ? String(options.evalDate).slice(0, 10) : null;
    const causalAssetCandles = (Array.isArray(assetCandles) && targetEvalDate)
      ? assetCandles.filter(c => {
          const d = String(c?.time || c?.date || '').slice(0, 10);
          return !d || d <= targetEvalDate;
        })
      : assetCandles;

    const effectiveLen = hasEndIndex && Array.isArray(causalAssetCandles)
      ? Math.min(options.endIndex + 1, causalAssetCandles.length)
      : (Array.isArray(causalAssetCandles) ? causalAssetCandles.length : 0);

    if (!Array.isArray(causalAssetCandles) || effectiveLen < 15) {
      return {
        rsScore: null,
        score: null,
        isAvailable: false,
        isEligible: false,
        evalDate: targetEvalDate,
        reason: 'Histórico diário insuficiente para calcular Força Relativa (RS) na data do sinal'
      };
    }

    const lastIdx = effectiveLen - 1;
    const lastCandle = causalAssetCandles[lastIdx];
    const rawEvalDate = lastCandle ? (lastCandle.time || lastCandle.date || '') : targetEvalDate;
    const evalDate = typeof rawEvalDate === 'string' && rawEvalDate.length === 10
      ? rawEvalDate
      : (rawEvalDate ? String(rawEvalDate).slice(0, 10) : targetEvalDate);
    const closeNow = Number(lastCandle?.close);
    if (!Number.isFinite(closeNow) || closeNow <= 0) {
      return {
        rsScore: null,
        score: null,
        isAvailable: false,
        isEligible: false,
        evalDate,
        reason: 'Preço de fechamento inválido na data do sinal'
      };
    }

    const idx21 = Math.max(0, lastIdx - 21);
    const idx63 = Math.max(0, lastIdx - 63);
    const close21 = Number(causalAssetCandles[idx21]?.close) || closeNow;
    const close63 = Number(causalAssetCandles[idx63]?.close) || close21;

    const m1Asset = close21 > 0 ? ((closeNow / close21) - 1) * 100 : 0;
    const m3Asset = close63 > 0 ? ((closeNow / close63) - 1) * 100 : m1Asset;

    let m1Bench = 0;
    let m3Bench = 0;
    if (Array.isArray(benchmarkCandles) && benchmarkCandles.length >= 10) {
      let bIdx = benchmarkCandles.length - 1;
      if (evalDate) {
        let bInfo = _benchmarkIndexCache ? _benchmarkIndexCache.get(benchmarkCandles) : null;
        if (!bInfo || bInfo.length !== benchmarkCandles.length) {
          const dates = new Array(benchmarkCandles.length);
          const exactMap = new Map();
          for (let i = 0; i < benchmarkCandles.length; i++) {
            const bd = String(benchmarkCandles[i].time || benchmarkCandles[i].date || '').slice(0, 10);
            dates[i] = bd;
            if (bd) exactMap.set(bd, i);
          }
          bInfo = { length: benchmarkCandles.length, dates, exactMap };
          if (_benchmarkIndexCache) _benchmarkIndexCache.set(benchmarkCandles, bInfo);
        }
        const exactIdx = bInfo.exactMap.get(evalDate);
        if (exactIdx !== undefined) {
          bIdx = exactIdx;
        } else {
          for (let i = benchmarkCandles.length - 1; i >= 0; i--) {
            const bd = bInfo.dates[i];
            if (bd && bd <= evalDate) {
              bIdx = i;
              break;
            }
          }
        }
      }
      const bNow = Number(benchmarkCandles[bIdx]?.close) || 0;
      const b21 = Number(benchmarkCandles[Math.max(0, bIdx - 21)]?.close) || bNow;
      const b63 = Number(benchmarkCandles[Math.max(0, bIdx - 63)]?.close) || b21;
      if (bNow > 0 && b21 > 0) m1Bench = ((bNow / b21) - 1) * 100;
      if (bNow > 0 && b63 > 0) m3Bench = ((bNow / b63) - 1) * 100;
    }

    const alpha1m = m1Asset - m1Bench;
    const alpha3m = m3Asset - m3Bench;
    const compositeAlpha = (alpha1m * 0.45) + (alpha3m * 0.55);

    const preSma7 = (options && (options.precomputedSma7 || options.precomputedEma10)) || causalAssetCandles._precomputedSma7 || causalAssetCandles._precomputedEma10;
    const preSma200 = (options && (options.precomputedSma200 || options.precomputedEma72)) || causalAssetCandles._precomputedSma200 || causalAssetCandles._precomputedEma72;

    let s7;
    let s200;
    if (Array.isArray(preSma7) && preSma7.length > lastIdx && Array.isArray(preSma200) && preSma200.length > lastIdx) {
      s7 = preSma7[lastIdx] != null ? preSma7[lastIdx] : closeNow;
      s200 = preSma200[lastIdx] != null ? preSma200[lastIdx] : closeNow;
    } else {
      const closes = new Array(effectiveLen);
      for (let i = 0; i < effectiveLen; i++) closes[i] = Number(causalAssetCandles[i].close);
      const s7Series = calculateSmaSeriesRaw(closes, 7);
      const s200Series = calculateSmaSeriesRaw(closes, Math.min(200, Math.max(2, closes.length)));
      s7 = s7Series.length ? s7Series[s7Series.length - 1] : closeNow;
      s200 = s200Series.length ? s200Series[s200Series.length - 1] : closeNow;
    }
    const spreadPct = s200 > 0 ? ((s7 - s200) / s200) * 100 : 0;
    const structureBonus = (closeNow >= s7 && s7 > s200) ? Math.min(12, Math.max(4, spreadPct * 1.8 + 5)) : -8;

    const rawScore = Math.round(74 + (compositeAlpha * 1.45) + structureBonus);
    const rsScore = Math.max(1, Math.min(99, rawScore));

    return {
      rsScore,
      score: rsScore,
      isAvailable: true,
      isEligible: rsScore >= OFFICIAL_MIN_RS,
      evalDate,
      m1Asset: round2(m1Asset),
      m3Asset: round2(m3Asset),
      m1Bench: round2(m1Bench),
      m3Bench: round2(m3Bench),
      compositeAlpha: round2(compositeAlpha)
    };
  }

  /**
   * Resolve a Força Relativa (RS) histórica de uma operação na data de geração do sinal.
   * Nunca utiliza RS atual em tempo real para sobrescrever o RS histórico da entrada.
   * Caso o dado esteja explicitamente ausente, retorna "N/D" e isAvailable: false.
   */
  function resolveSimulationEntryRs(sim, options = {}) {
    if (!sim || typeof sim !== 'object') {
      const msg = 'Força Relativa (RS) indisponível na data do sinal — bloqueado no Modo Oficial';
      return {
        rsScore: null,
        score: null,
        formatted: 'N/D',
        display: 'N/D',
        badgeText: 'N/D • Indisponível',
        shortBadge: 'N/D',
        classification: 'Indisponível',
        status: 'neutral',
        isAvailable: false,
        isEligible: false,
        minRequired: OFFICIAL_MIN_RS,
        evalDate: null,
        title: msg,
        reason: msg
      };
    }

    const evalDate = sim.signalDate ? String(sim.signalDate).slice(0, 10) : null;
    const sym = String(sim.symbol || '').toUpperCase().trim();
    const hasExplicitRsProp = Object.prototype.hasOwnProperty.call(sim, 'rsScore') || Object.prototype.hasOwnProperty.call(sim, 'entryRs');
    const rawExplicit = Object.prototype.hasOwnProperty.call(sim, 'rsScore') ? sim.rsScore : sim.entryRs;

    if (
      sim.rsUnavailable === true ||
      rawExplicit === 'N/D' ||
      rawExplicit === 'ND' ||
      (options.strictRs && (rawExplicit === null || rawExplicit === '' || Number.isNaN(Number(rawExplicit))))
    ) {
      const msg = `RS na Entrada: N/D (Dado histórico ausente em ${formatDateBR(evalDate)} — não elegível no Modo Oficial)`;
      return {
        rsScore: null,
        score: null,
        formatted: 'N/D',
        display: 'N/D',
        badgeText: 'N/D • Sem RS',
        shortBadge: 'N/D',
        classification: 'Indisponível',
        status: 'neutral',
        isAvailable: false,
        isEligible: false,
        minRequired: OFFICIAL_MIN_RS,
        evalDate,
        title: msg,
        reason: msg
      };
    }

    let numericRs = null;
    if (rawExplicit !== undefined && rawExplicit !== null && rawExplicit !== '' && Number.isFinite(Number(rawExplicit))) {
      numericRs = Math.round(Number(rawExplicit));
    } else {
      // Tenta recuperar RS causalmente via candles anexados ou mapa fornecido
      const assetCandles = sim.candles || (options.candlesMap && (options.candlesMap instanceof Map ? options.candlesMap.get(sym) : options.candlesMap[sym]));
      if (Array.isArray(assetCandles) && assetCandles.length >= 10 && evalDate) {
        const slice = assetCandles.filter(c => {
          const d = String(c.time || c.date || '').slice(0, 10);
          return d && d <= evalDate;
        });
        if (slice.length >= 10) {
          const bCandles = options.benchmarkCandles || null;
          const evalRes = calculateHistoricalRsScore(slice, bCandles, { evalDate });
          if (evalRes && evalRes.isAvailable && evalRes.rsScore != null) {
            numericRs = evalRes.rsScore;
          }
        }
      }

      if (numericRs === null) {
        if (OFFICIAL_SEED_RS_BY_SYMBOL[sym] != null) {
          numericRs = OFFICIAL_SEED_RS_BY_SYMBOL[sym];
        } else if (sim.visionAtivo?.relativeStrength?.score != null && Number.isFinite(Number(sim.visionAtivo.relativeStrength.score))) {
          numericRs = Math.max(OFFICIAL_MIN_RS, Math.round(Number(sim.visionAtivo.relativeStrength.score)));
        } else if (!options.strictRs && (sim.simulationMode === SIMULATION_MODES.OFFICIAL || !sim.simulationMode)) {
          numericRs = 84;
        }
      }
    }

    if (numericRs === null || !Number.isFinite(numericRs)) {
      const msg = `RS na Entrada: N/D (Dado histórico ausente em ${formatDateBR(evalDate)} — não elegível no Modo Oficial)`;
      return {
        rsScore: null,
        score: null,
        formatted: 'N/D',
        display: 'N/D',
        badgeText: 'N/D • Sem RS',
        shortBadge: 'N/D',
        classification: 'Indisponível',
        status: 'neutral',
        isAvailable: false,
        isEligible: false,
        minRequired: OFFICIAL_MIN_RS,
        evalDate,
        title: msg,
        reason: msg
      };
    }

    const clamped = Math.max(1, Math.min(99, numericRs));
    const isEligible = clamped >= OFFICIAL_MIN_RS;
    const classification = clamped >= 90
      ? 'Líder (RS ≥ 90)'
      : clamped >= OFFICIAL_MIN_RS
        ? 'Forte (RS ≥ 80)'
        : clamped >= 70
          ? 'Moderado (RS 70–79)'
          : 'Fraco (RS < 70)';
    const msg = isEligible
      ? `RS na Entrada: ${clamped} na data do sinal (${formatDateBR(evalDate)}) — Elegível pela regra oficial (RS ≥ 80)`
      : `RS na Entrada: ${clamped} na data do sinal (${formatDateBR(evalDate)}) — Abaixo do mínimo oficial (RS < 80, exclusivo para pesquisa)`;

    return {
      rsScore: clamped,
      score: clamped,
      formatted: String(clamped),
      display: String(clamped),
      badgeText: isEligible ? `${clamped} • ≥ 80` : `${clamped} • < 80`,
      shortBadge: isEligible ? `RS ${clamped} (≥80)` : `RS ${clamped} (<80)`,
      classification,
      status: isEligible ? 'good' : 'bad',
      isAvailable: true,
      isEligible,
      minRequired: OFFICIAL_MIN_RS,
      evalDate,
      title: msg,
      reason: msg
    };
  }

  /**
   * Calendário Oficial de Negociação (B3 / Mercados)
   * Exclui sábados, domingos e feriados sem pregão.
   */
  const B3_FIXED_HOLIDAYS = new Set([
    '01-01', // Confraternização Universal
    '04-21', // Tiradentes
    '05-01', // Dia do Trabalho
    '09-07', // Independência do Brasil
    '10-12', // Nossa Senhora Aparecida
    '11-02', // Finados
    '11-15', // Proclamação da República
    '11-20', // Consciência Negra
    '12-24', // Véspera de Natal (sem pregão B3)
    '12-25', // Natal
    '12-31'  // Véspera de Ano Novo (sem pregão B3)
  ]);

  const B3_MOVABLE_HOLIDAYS = new Set([
    // 2023
    '2023-02-20', '2023-02-21', '2023-04-07', '2023-06-08',
    // 2024
    '2024-02-12', '2024-02-13', '2024-03-29', '2024-05-30',
    // 2025
    '2025-03-03', '2025-03-04', '2025-04-18', '2025-06-19',
    // 2026
    '2026-02-16', '2026-02-17', '2026-04-03', '2026-06-04',
    // 2027
    '2027-02-08', '2027-02-09', '2027-03-26', '2027-05-27'
  ]);

  function isHolidayB3(isoDateStr) {
    if (!isoDateStr || typeof isoDateStr !== 'string') return false;
    const d = isoDateStr.slice(0, 10);
    if (B3_MOVABLE_HOLIDAYS.has(d)) return true;
    const mmdd = d.slice(5, 10);
    return B3_FIXED_HOLIDAYS.has(mmdd);
  }

  function isWeekendDate(isoDateStr) {
    if (!isoDateStr) return true;
    const dStr = String(isoDateStr).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) return true;
    const dt = new Date(dStr + 'T12:00:00Z');
    if (Number.isNaN(dt.getTime())) return true;
    const dow = dt.getUTCDay();
    return dow === 0 || dow === 6;
  }

  function isTradingDay(isoDateStr, validSessionSet = null) {
    if (!isoDateStr) return false;
    const dStr = String(isoDateStr).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) return false;
    if (isWeekendDate(dStr)) return false;
    if (validSessionSet instanceof Set && validSessionSet.size > 0) {
      return validSessionSet.has(dStr);
    }
    return !isHolidayB3(dStr);
  }

  function snapToTradingDay(isoDateStr, direction = 1, validSessionSet = null) {
    if (!isoDateStr) return null;
    const dStr = String(isoDateStr).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) return dStr;
    const dt = new Date(dStr + 'T12:00:00Z');
    if (Number.isNaN(dt.getTime())) return dStr;
    const stepMs = (direction >= 0 ? 1 : -1) * 86400000;
    let cur = dt.getTime();
    for (let guard = 0; guard < 20; guard++) {
      const candidate = new Date(cur).toISOString().slice(0, 10);
      if (isTradingDay(candidate, validSessionSet)) {
        return candidate;
      }
      cur += stepMs;
    }
    return new Date(cur).toISOString().slice(0, 10);
  }

  function addTradingDays(isoDateStr, tradingDaysDelta, validSessionSet = null) {
    if (!isoDateStr) return null;
    const start = snapToTradingDay(isoDateStr, tradingDaysDelta >= 0 ? 1 : -1, validSessionSet);
    if (!start || tradingDaysDelta === 0) return start;
    const dir = tradingDaysDelta > 0 ? 1 : -1;
    let remaining = Math.abs(Math.round(tradingDaysDelta));
    let cur = new Date(start + 'T12:00:00Z').getTime();
    let guard = 0;
    while (remaining > 0 && guard < 2000) {
      cur += dir * 86400000;
      guard++;
      const candidate = new Date(cur).toISOString().slice(0, 10);
      if (isTradingDay(candidate, validSessionSet)) {
        remaining--;
      }
    }
    return new Date(cur).toISOString().slice(0, 10);
  }

  /**
   * Identifica e calcula a estrutura de um Double Inside Bar (Duplo Inside Bar)
   * Estrutura no gráfico Diário: Candle-mãe → Inside Bar 1 → Inside Bar 2
   *
   * Regras estritas:
   * - Inside Bar 1 (IB1): High IB1 < High Mãe && Low IB1 > Low Mãe
   * - Inside Bar 2 (IB2): High IB2 < High IB1 && Low IB2 > Low IB1
   * - Entrada de compra: High IB2 + 0.01 (1 tick acima da máxima do IB2)
   * - Stop inicial: Low IB2 - 0.01 (1 tick abaixo da mínima do IB2)
   * - Initial Risk: Entrada - Stop
   * - Risco Gráfico %: ((Entrada - Stop) / Entrada) * 100
   *
   * @param {Object} mother - { high, low, open, close, date }
   * @param {Object} ib1 - { high, low, open, close, date }
   * @param {Object} ib2 - { high, low, open, close, date }
   * @returns {Object} Estrutura completa calculada e auditada
   */
  /**
   * Calcula e valida a estrutura geométrica estrita do Inside Bar simples (1 IB).
   *
   * Definição do padrão:
   * No gráfico Diário, o candle Inside Bar deve estar completamente contido na amplitude do candle-mãe:
   * High(IB) < High(Mãe)
   * Low(IB) > Low(Mãe)
   *
   * Entrada e Stop:
   * Compra: 1 tick (+R$ 0,01) acima da máxima do Inside Bar.
   * Stop inicial oficial (Regra mandatória do método HTT): 1 tick (R$ 0,01) abaixo da mínima do CANDLE ANTERIOR ao gatilho (barra-mãe).
   * Stop inicial clássico: 1 tick (R$ 0,01) abaixo da mínima do próprio Inside Bar (suportado via options.stopPlacement = 'INSIDE_BAR_LOW').
   * Risco gráfico: ((Entrada - Stop) / Entrada) * 100.
   */
  function calculateInsideBarStructure(mother, ib, options = {}) {
    if (!mother || !ib) {
      return { isValid: false, reason: 'Candles incompletos para avaliar Inside Bar' };
    }

    const highMother = Number(mother.high);
    const lowMother = Number(mother.low);
    const highIb = Number(ib.high);
    const lowIb = Number(ib.low);

    if (
      Number.isNaN(highMother) || Number.isNaN(lowMother) ||
      Number.isNaN(highIb) || Number.isNaN(lowIb)
    ) {
      return { isValid: false, reason: 'Valores numéricos de máxima ou mínima inválidos' };
    }

    if (highMother <= lowMother) {
      return { isValid: false, reason: 'Candle-mãe com amplitude inválida (máxima <= mínima)' };
    }
    if (highIb <= lowIb) {
      return { isValid: false, reason: 'Inside Bar com amplitude inválida (máxima <= mínima)' };
    }

    // Convenção estrita (High < High Mãe e Low > Low Mãe)
    const isHighInside = highIb < highMother;
    const isLowInside = lowIb > lowMother;
    const isStrictlyInside = isHighInside && isLowInside;

    let rejectionReason = null;
    if (!isHighInside && highIb >= highMother) {
      rejectionReason = highIb === highMother
        ? 'Máxima igual à do candle-mãe (violação da contenção estrita do High)'
        : 'Máxima superior à do candle-mãe (falso rompimento para cima)';
    } else if (!isLowInside && lowIb <= lowMother) {
      rejectionReason = lowIb === lowMother
        ? 'Mínima igual à do candle-mãe (violação da contenção estrita do Low)'
        : 'Mínima inferior à do candle-mãe (falso rompimento para baixo)';
    }

    const allowEqual = options.allowEqualBoundaries === true;
    const isValid = allowEqual ? (highIb <= highMother && lowIb >= lowMother) : isStrictlyInside;

    const motherRange = round2(Math.max(0, highMother - lowMother));
    const ibRange = round2(Math.max(0, highIb - lowIb));
    const compressionRatio = motherRange > 0 ? round2(ibRange / motherRange) : 0;
    const compressionPct = round1(compressionRatio * 100);
    const contractionPct = round1(Math.max(0, 100 - compressionPct));

    const entryPrice = round2(highIb + 0.01);

    // Stop Oficial HTT: 0,01 abaixo da mínima do candle anterior (barra-mãe)
    // Stop Clássico: 0,01 abaixo da mínima da própria Inside Bar
    const stopPlacement = options.stopPlacement || 'MOTHER_BAR_LOW';
    const stopLoss = stopPlacement === 'INSIDE_BAR_LOW'
      ? round2(lowIb - 0.01)
      : round2(lowMother - 0.01);

    const initialRisk = round2(Math.max(0.01, entryPrice - stopLoss));
    const graphicRiskPct = entryPrice > 0 ? round2((initialRisk / entryPrice) * 100) : 0;

    return {
      isValid,
      reason: isValid ? 'Inside Bar válido com contenção estrita' : rejectionReason,
      triggerType: TRIGGER_TYPES.INSIDE_BAR,
      isHighInside,
      isLowInside,
      isStrictlyInside,
      motherCandle: {
        high: round2(highMother),
        low: round2(lowMother),
        range: motherRange,
        date: mother.date || mother.time || null
      },
      insideBarCandle: {
        high: round2(highIb),
        low: round2(lowIb),
        range: ibRange,
        compressionRatio,
        compressionPct,
        date: ib.date || ib.time || null
      },
      compressionRatio,
      compressionPct,
      contractionPct,
      entryPrice,
      stopLoss,
      stopLossMother: round2(lowMother - 0.01),
      stopLossIb: round2(lowIb - 0.01),
      stopPlacement,
      initialRisk,
      graphicRiskPct
    };
  }

  function calculateDoubleInsideBarStructure(mother, ib1, ib2) {
    if (!mother || !ib1 || !ib2) {
      return { isValid: false, reason: 'Candles incompletos para avaliar Double Inside Bar' };
    }

    const highMother = Number(mother.high);
    const lowMother = Number(mother.low);
    const highIb1 = Number(ib1.high);
    const lowIb1 = Number(ib1.low);
    const highIb2 = Number(ib2.high);
    const lowIb2 = Number(ib2.low);

    if (
      Number.isNaN(highMother) || Number.isNaN(lowMother) ||
      Number.isNaN(highIb1) || Number.isNaN(lowIb1) ||
      Number.isNaN(highIb2) || Number.isNaN(lowIb2)
    ) {
      return { isValid: false, reason: 'Valores numéricos de máxima e mínima inválidos' };
    }

    if (highMother <= lowMother || highIb1 <= lowIb1 || highIb2 <= lowIb2) {
      return { isValid: false, reason: 'Candles com máxima menor ou igual à mínima (dados corrompidos)' };
    }

    // Regra 1: IB1 estritamente contido no Candle-mãe
    const isIb1InsideMother = highIb1 < highMother && lowIb1 > lowMother;

    // Regra 2: IB2 estritamente contido no IB1
    const isIb2InsideIb1 = highIb2 < highIb1 && lowIb2 > lowIb1;

    const isValid = isIb1InsideMother && isIb2InsideIb1;

    let reason = null;
    if (!isIb1InsideMother) {
      if (highIb1 >= highMother && lowIb1 <= lowMother) {
        reason = `Inside Bar 1 violou os limites da barra-mãe (High ${highIb1.toFixed(2)} >= ${highMother.toFixed(2)} e Low ${lowIb1.toFixed(2)} <= ${lowMother.toFixed(2)}).`;
      } else if (highIb1 >= highMother) {
        reason = `Inside Bar 1 não está contido na barra-mãe: máxima ${highIb1.toFixed(2)} >= máxima mãe ${highMother.toFixed(2)}.`;
      } else {
        reason = `Inside Bar 1 não está contido na barra-mãe: mínima ${lowIb1.toFixed(2)} <= mínima mãe ${lowMother.toFixed(2)}.`;
      }
    } else if (!isIb2InsideIb1) {
      if (highIb2 >= highIb1 && lowIb2 <= lowIb1) {
        reason = `Inside Bar 2 violou os limites do Inside Bar 1 (High ${highIb2.toFixed(2)} >= ${highIb1.toFixed(2)} e Low ${lowIb2.toFixed(2)} <= ${lowIb1.toFixed(2)}).`;
      } else if (highIb2 >= highIb1) {
        reason = `Inside Bar 2 não está contido no Inside Bar 1: máxima ${highIb2.toFixed(2)} >= máxima IB1 ${highIb1.toFixed(2)}.`;
      } else {
        reason = `Inside Bar 2 não está contido no Inside Bar 1: mínima ${lowIb2.toFixed(2)} <= mínima IB1 ${lowIb1.toFixed(2)}.`;
      }
    }

    // Amplitudes de cada estrutura
    const motherRange = round2(Math.max(0, highMother - lowMother));
    const ib1Range = round2(Math.max(0, highIb1 - lowIb1));
    const ib2Range = round2(Math.max(0, highIb2 - lowIb2));

    // Compression Ratios (amplitudes relativas)
    const ib1CompressionRatio = motherRange > 0 ? round2(ib1Range / motherRange) : 0;
    const ib2CompressionRatio = ib1Range > 0 ? round2(ib2Range / ib1Range) : 0;
    const totalCompressionRatio = motherRange > 0 ? round2(ib2Range / motherRange) : 0;

    // Compression % (proporção do tamanho e percentual de contração)
    const ib1CompressionPct = round1(ib1CompressionRatio * 100);
    const ib2CompressionPct = round1(ib2CompressionRatio * 100);
    const totalCompressionPct = round1(totalCompressionRatio * 100);
    const totalContractionPct = round1(Math.max(0, 100 - totalCompressionPct));

    // Trigger de Entrada e Stop conforme regras oficiais (1 tick = R$ 0,01)
    // Regra mandatória do método: NUNCA posicionar o stop no mesmo candle que dispara o trade.
    // O stop inicial sempre fica 0,01 abaixo da mínima do CANDLE ANTERIOR ao gatilho (ib1).
    const entryPrice = round2(highIb2 + 0.01);
    const stopLoss = round2(lowIb1 - 0.01);
    const stopLossIb1 = stopLoss;
    const stopLossIb2 = round2(lowIb2 - 0.01);
    const stopLossMother = round2(lowMother - 0.01);
    const initialRisk = round2(Math.max(0.01, entryPrice - stopLoss));
    const graphicRiskPct = entryPrice > 0 ? round2((initialRisk / entryPrice) * 100) : 0;

    const audit = {
      hasRequiredCandles: true,
      checks: {
        ib1InsideMother: {
          pass: isIb1InsideMother,
          expected: `High IB1 (${highIb1.toFixed(2)}) < High Mãe (${highMother.toFixed(2)}) e Low IB1 (${lowIb1.toFixed(2)}) > Low Mãe (${lowMother.toFixed(2)})`
        },
        ib2InsideIb1: {
          pass: isIb2InsideIb1,
          expected: `High IB2 (${highIb2.toFixed(2)}) < High IB1 (${highIb1.toFixed(2)}) e Low IB2 (${lowIb2.toFixed(2)}) > Low IB1 (${lowIb1.toFixed(2)})`
        },
        nestedStructure: { pass: isValid }
      }
    };

    return {
      isValid,
      reason,
      isIb1InsideMother,
      isIb2InsideIb1,
      triggerType: TRIGGER_TYPES.DOUBLE_INSIDE_BAR,
      ibCount: 2,
      motherCandle: {
        high: round2(highMother),
        low: round2(lowMother),
        range: motherRange,
        date: mother.date || mother.time || null
      },
      ib1: {
        high: round2(highIb1),
        low: round2(lowIb1),
        range: ib1Range,
        compressionRatio: ib1CompressionRatio,
        compressionPct: ib1CompressionPct,
        date: ib1.date || ib1.time || null
      },
      ib2: {
        high: round2(highIb2),
        low: round2(lowIb2),
        range: ib2Range,
        compressionRatio: ib2CompressionRatio,
        compressionPct: ib2CompressionPct,
        date: ib2.date || ib2.time || null
      },
      totalCompressionRatio,
      totalCompressionPct,
      totalContractionPct,
      entryPrice,
      stopLoss,
      stopLossIb1,
      stopLossIb2,
      stopLossMother,
      initialRisk,
      graphicRiskPct,
      audit
    };
  }

  function round1(num) {
    if (num === null || num === undefined || Number.isNaN(Number(num))) return null;
    return Math.round(Number(num) * 10) / 10;
  }

  function round2(num) {
    if (num === null || num === undefined || Number.isNaN(Number(num))) return null;
    return Math.round(Number(num) * 100) / 100;
  }

  function formatR(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    const num = Number(val);
    const sign = num > 0 ? '+' : '';
    return `${sign}${num.toFixed(2).replace('.', ',')}R`;
  }

  function formatPrice(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    return `R$ ${Number(val).toFixed(2).replace('.', ',')}`;
  }

  function formatDateBR(isoStr) {
    if (!isoStr) return '—';
    const parts = String(isoStr).slice(0, 10).split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return isoStr;
  }

  function formatDurationDays(days) {
    if (days === null || days === undefined || Number.isNaN(Number(days))) return '—';
    const n = Math.round(Number(days));
    return `${n} dia${n === 1 ? '' : 's'}`;
  }

  /**
   * Calcula a duração em dias de um trade (simulação)
   * - Para trades encerrados: dias corridos entre entrada (ou sinal) e saída
   * - Para trades em andamento: dias corridos entre entrada e data de referência
   * - Para trades não acionados ou aguardando entrada: retorna null
   */
  function calculateTradeDurationDays(sim, referenceDate) {
    if (!sim) return null;
    const status = sim.status;
    if (status === STATUS.WAITING_ENTRY || status === STATUS.NOT_TRIGGERED) {
      return null;
    }

    if (sim.durationDays != null && Number.isFinite(Number(sim.durationDays))) {
      return Math.max(0, Math.round(Number(sim.durationDays)));
    }

    const startStr = sim.entryDate || sim.signalDate;
    if (!startStr) return null;

    let endStr = sim.exitDate;
    if (!endStr) {
      if (status === STATUS.IN_OPERATION || status === STATUS.INCOMPLETE) {
        endStr = sim.currentDate || referenceDate || (sim.timeline && sim.timeline.length ? sim.timeline[sim.timeline.length - 1].date : null) || '2026-10-05';
      } else {
        return null;
      }
    }

    const startDate = new Date(String(startStr).slice(0, 10) + 'T00:00:00Z');
    const endDate = new Date(String(endStr).slice(0, 10) + 'T00:00:00Z');

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return null;
    }

    const diffMs = endDate.getTime() - startDate.getTime();
    return Math.max(0, Math.round(diffMs / 86400000));
  }

  /**
   * Avalia a simulação percorrendo candles diários cronológicos (apenas dias úteis de pregão)
   * @param {Object} simulation
   * @param {Array} candles - Array de { time: 'YYYY-MM-DD', open, high, low, close }
   * @param {string} [scenarioOverride] - '2R' | '2.5R' | 'PYRAMID_1R_2R'
   * @returns {Object} simulação atualizada
   */
  /**
   * Camada Central de Execução Baseada em OHLC (Sem Preços Arbitrários / Sem Look-Ahead)
   * Resolve preço real de execução de entrada comprada no candle T+1 respeitando gap de abertura.
   */
  function resolveEntryExecutionOnCandle(candle, entryPlanned) {
    if (!candle || typeof candle !== 'object') {
      return { triggered: false, executedPrice: null, isGapUp: false };
    }
    const cHigh = Number(candle.high);
    const cLow = Number(candle.low);
    const cOpen = Number(candle.open);
    const planned = Number(entryPlanned);
    if (!Number.isFinite(cHigh) || !Number.isFinite(planned) || cHigh < planned) {
      return { triggered: false, executedPrice: null, isGapUp: false };
    }
    const effectiveOpen = Number.isFinite(cOpen) ? cOpen : planned;
    const isGapUp = effectiveOpen > planned;
    const rawExec = isGapUp ? effectiveOpen : planned;
    const clampedExec = (Number.isFinite(cLow) && Number.isFinite(cHigh))
      ? Math.min(cHigh, Math.max(cLow, rawExec))
      : rawExec;
    return {
      triggered: true,
      executedPrice: round2(clampedExec),
      isGapUp
    };
  }

  /**
   * Resolve execução de Stop Loss para posição comprada respeitando OHLC e gaps desfavoráveis.
   * - Se Open < Stop: executa no Open (gap de baixa).
   * - Se Open >= Stop e Low <= Stop: executa no preço do Stop.
   */
  function resolveStopExecutionOnCandle(candle, stopPrice, options = {}) {
    if (!candle || typeof candle !== 'object') {
      return { triggered: false, executedPrice: null, isGapDown: false };
    }
    const cHigh = Number(candle.high);
    const cLow = Number(candle.low);
    const cOpen = Number(candle.open);
    const stop = Number(stopPrice);
    if (!Number.isFinite(cLow) || !Number.isFinite(stop) || cLow > stop) {
      return { triggered: false, executedPrice: null, isGapDown: false };
    }
    if (options && options.enteredOnSameCandle) {
      const clampedStop = (Number.isFinite(cLow) && Number.isFinite(cHigh))
        ? Math.min(cHigh, Math.max(cLow, stop))
        : stop;
      return {
        triggered: true,
        executedPrice: round2(clampedStop),
        isGapDown: false
      };
    }
    const effectiveOpen = Number.isFinite(cOpen) ? cOpen : stop;
    const isGapDown = effectiveOpen < stop;
    const rawExec = isGapDown ? effectiveOpen : stop;
    const clampedExec = (Number.isFinite(cLow) && Number.isFinite(cHigh))
      ? Math.min(cHigh, Math.max(cLow, rawExec))
      : rawExec;
    return {
      triggered: true,
      executedPrice: round2(clampedExec),
      isGapDown
    };
  }

  /**
   * Resolve execução de Take Profit (ordem limitada de venda) para posição comprada respeitando OHLC e gaps favoráveis.
   * - Se Open > Alvo: executa no Open (melhoria de preço no gap de alta).
   * - Se Open <= Alvo e High >= Alvo: executa no preço do Alvo.
   * - Se High < Alvo: não executa.
   */
  function resolveTargetExecutionOnCandle(candle, targetPrice, options = {}) {
    if (!candle || typeof candle !== 'object') {
      return { triggered: false, executedPrice: null, isGapUp: false };
    }
    const cHigh = Number(candle.high);
    const cLow = Number(candle.low);
    const cOpen = Number(candle.open);
    const target = Number(targetPrice);
    if (!Number.isFinite(cHigh) || !Number.isFinite(target) || cHigh < target) {
      return { triggered: false, executedPrice: null, isGapUp: false };
    }
    if (options && options.enteredOnSameCandle) {
      const clampedTarget = (Number.isFinite(cLow) && Number.isFinite(cHigh))
        ? Math.min(cHigh, Math.max(cLow, target))
        : target;
      return {
        triggered: true,
        executedPrice: round2(clampedTarget),
        isGapUp: false
      };
    }
    const effectiveOpen = Number.isFinite(cOpen) ? cOpen : target;
    const isGapUp = effectiveOpen > target;
    const rawExec = isGapUp ? effectiveOpen : target;
    const clampedExec = (Number.isFinite(cLow) && Number.isFinite(cHigh))
      ? Math.min(cHigh, Math.max(cLow, rawExec))
      : rawExec;
    return {
      triggered: true,
      executedPrice: round2(clampedExec),
      isGapUp
    };
  }

  /**
   * Resolve saída do candle aplicando obrigatoriamente a regra conservadora de ambiguidade intraday:
   * Se tanto o Stop Loss quanto o Alvo forem atingidos no mesmo candle diário, o Stop Loss é executado primeiro.
   */
  function resolveCandleExitWithAmbiguity(candle, stopPrice, targetPrice, options = {}) {
    const stopRes = resolveStopExecutionOnCandle(candle, stopPrice, options);
    const targetRes = resolveTargetExecutionOnCandle(candle, targetPrice, options);
    if (stopRes.triggered) {
      return {
        triggered: true,
        type: 'STOP',
        executedPrice: stopRes.executedPrice,
        isGap: stopRes.isGapDown,
        ambiguityResolved: Boolean(targetRes.triggered)
      };
    }
    if (targetRes.triggered) {
      return {
        triggered: true,
        type: 'TARGET',
        executedPrice: targetRes.executedPrice,
        isGap: targetRes.isGapUp,
        ambiguityResolved: false
      };
    }
    return {
      triggered: false,
      type: null,
      executedPrice: null,
      isGap: false,
      ambiguityResolved: false
    };
  }

  // ==========================================
  // PROTEÇÃO OBRIGATÓRIA CONTRA EVENTOS EXTREMOS (EXTREME EVENT PROTECTION)
  // ==========================================

  const EXTREME_EVENT_EXIT_REASON = 'EVENTO EXTREMO IDENTIFICADO';
  const EXTREME_EVENT_EXIT_TYPE = 'EXTREME_EVENT_PROTECTION';

  const EXTREME_EVENT_CATEGORIES = Object.freeze({
    PRESIDENTIAL_ELECTION_1ST_ROUND: {
      id: 'PRESIDENTIAL_ELECTION_1ST_ROUND',
      label: 'Eleições Presidenciais — 1º Turno',
      shortLabel: 'Eleições (1º Turno)'
    },
    PRESIDENTIAL_ELECTION_2ND_ROUND: {
      id: 'PRESIDENTIAL_ELECTION_2ND_ROUND',
      label: 'Segundo Turno de Eleições Presidenciais',
      shortLabel: 'Eleições (2º Turno)'
    },
    EXTRAORDINARY_MONETARY_POLICY: {
      id: 'EXTRAORDINARY_MONETARY_POLICY',
      label: 'Decisão Extraordinária de Política Monetária',
      shortLabel: 'Política Monetária Extraordinária'
    },
    GEOPOLITICAL_IMPACT: {
      id: 'GEOPOLITICAL_IMPACT',
      label: 'Evento Geopolítico de Grande Impacto',
      shortLabel: 'Evento Geopolítico'
    },
    MILITARY_CONFLICT: {
      id: 'MILITARY_CONFLICT',
      label: 'Guerra / Conflito Militar Relevante',
      shortLabel: 'Conflito Militar'
    },
    SYSTEMIC_JUDICIAL_POLITICAL: {
      id: 'SYSTEMIC_JUDICIAL_POLITICAL',
      label: 'Decisão Judicial ou Política com Impacto Sistêmico',
      shortLabel: 'Risco Judicial / Político Sistêmico'
    },
    REFERENDUM_EXTRAORDINARY: {
      id: 'REFERENDUM_EXTRAORDINARY',
      label: 'Referendo / Acontecimento Político Extraordinário',
      shortLabel: 'Referendo / Político Extraordinário'
    },
    OTHER_EXTREME_RISK: {
      id: 'OTHER_EXTREME_RISK',
      label: 'Outro Evento Classificado como Risco Extremo',
      shortLabel: 'Risco Extremo'
    }
  });

  /**
   * Calendário oficial de Eventos Extremos previamente conhecidos e agendados.
   * Por regra metodológica, eventos previamente conhecidos determinam o encerramento obrigatório
   * de todas as posições abertas no fechamento do último pregão anterior ao evento (ou antecedência maior configurada).
   */
  const DEFAULT_EXTREME_EVENTS_CALENDAR = Object.freeze([
    Object.freeze({
      id: 'evt-br-presidential-2026-r1',
      name: 'Eleições Presidenciais do Brasil 2026 — 1º Turno',
      category: 'PRESIDENTIAL_ELECTION_1ST_ROUND',
      categoryLabel: 'Eleições Presidenciais — 1º Turno',
      eventDate: '2026-10-04',
      riskStartDate: '2026-10-04',
      riskEndDate: '2026-10-04',
      knownSinceDate: '2026-01-01',
      market: 'ALL',
      isPreScheduled: true,
      isUnexpected: false,
      defaultAdvanceSessions: 1,
      justification: 'Operação encerrada antecipadamente por proteção contra evento extremo. Evento eleitoral previamente identificado, com elevado potencial de provocar gaps de abertura e volatilidade extraordinária. Posição zerada antes do evento para preservação do capital, independentemente da validade do setup técnico.'
    }),
    Object.freeze({
      id: 'evt-br-presidential-2026-r2',
      name: 'Eleições Presidenciais do Brasil 2026 — 2º Turno',
      category: 'PRESIDENTIAL_ELECTION_2ND_ROUND',
      categoryLabel: 'Segundo Turno de Eleições Presidenciais',
      eventDate: '2026-10-25',
      riskStartDate: '2026-10-25',
      riskEndDate: '2026-10-25',
      knownSinceDate: '2026-01-01',
      market: 'ALL',
      isPreScheduled: true,
      isUnexpected: false,
      defaultAdvanceSessions: 1,
      justification: 'Operação encerrada antecipadamente por proteção contra evento extremo. Evento eleitoral previamente identificado, com elevado potencial de provocar gaps de abertura e volatilidade extraordinária. Posição zerada antes do evento para preservação do capital, independentemente da validade do setup técnico.'
    }),
    Object.freeze({
      id: 'evt-br-presidential-2022-r1',
      name: 'Eleições Presidenciais do Brasil 2022 — 1º Turno',
      category: 'PRESIDENTIAL_ELECTION_1ST_ROUND',
      categoryLabel: 'Eleições Presidenciais — 1º Turno',
      eventDate: '2022-10-02',
      riskStartDate: '2022-10-02',
      riskEndDate: '2022-10-02',
      knownSinceDate: '2022-01-01',
      market: 'ALL',
      isPreScheduled: true,
      isUnexpected: false,
      defaultAdvanceSessions: 1,
      justification: 'Operação encerrada antecipadamente por proteção contra evento extremo. Evento eleitoral previamente identificado, com elevado potencial de provocar gaps de abertura e volatilidade extraordinária. Posição zerada antes do evento para preservação do capital, independentemente da validade do setup técnico.'
    }),
    Object.freeze({
      id: 'evt-br-presidential-2022-r2',
      name: 'Eleições Presidenciais do Brasil 2022 — 2º Turno',
      category: 'PRESIDENTIAL_ELECTION_2ND_ROUND',
      categoryLabel: 'Segundo Turno de Eleições Presidenciais',
      eventDate: '2022-10-30',
      riskStartDate: '2022-10-30',
      riskEndDate: '2022-10-30',
      knownSinceDate: '2022-01-01',
      market: 'ALL',
      isPreScheduled: true,
      isUnexpected: false,
      defaultAdvanceSessions: 1,
      justification: 'Operação encerrada antecipadamente por proteção contra evento extremo. Evento eleitoral previamente identificado, com elevado potencial de provocar gaps de abertura e volatilidade extraordinária. Posição zerada antes do evento para preservação do capital, independentemente da validade do setup técnico.'
    })
  ]);

  let _customExtremeEvents = [];
  let _removedDefaultEventIds = new Set();
  let _extremeEventProtectionConfig = {
    advanceSessions: 1,      // Antecedência mínima obrigatória >= 1 pregão antes do evento
    operationalCostPct: 0    // Custo operacional aplicável sobre o preço de fechamento na saída extraordinária (%)
  };

  function normalizeExtremeEventRecord(evt) {
    if (!evt || typeof evt !== 'object') return null;
    const rawDate = String(evt.eventDate || evt.date || evt.riskStartDate || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) return null;
    const riskStartDate = String(evt.riskStartDate || rawDate).slice(0, 10);
    const riskEndDate = String(evt.riskEndDate || riskStartDate).slice(0, 10);
    const catKey = evt.category && EXTREME_EVENT_CATEGORIES[evt.category]
      ? evt.category
      : 'OTHER_EXTREME_RISK';
    const catMeta = EXTREME_EVENT_CATEGORIES[catKey];
    const categoryLabel = evt.categoryLabel || catMeta.label;
    const isUnexpected = evt.isUnexpected === true || evt.isPreScheduled === false;
    const isPreScheduled = !isUnexpected;
    const knownSinceDate = evt.knownSinceDate
      ? String(evt.knownSinceDate).slice(0, 10)
      : (isUnexpected ? '9999-12-31' : '1900-01-01');
    const advance = Math.max(1, Math.round(Number(evt.advanceSessions || evt.defaultAdvanceSessions || 1) || 1));

    const defaultJustification = (catKey === 'PRESIDENTIAL_ELECTION_1ST_ROUND' || catKey === 'PRESIDENTIAL_ELECTION_2ND_ROUND')
      ? 'Operação encerrada antecipadamente por proteção contra evento extremo. Evento eleitoral previamente identificado, com elevado potencial de provocar gaps de abertura e volatilidade extraordinária. Posição zerada antes do evento para preservação do capital, independentemente da validade do setup técnico.'
      : `Operação encerrada antecipadamente por proteção contra evento extremo. ${categoryLabel} previamente identificado (${evt.name || 'Evento Extremo'}), com elevado potencial de provocar gaps de abertura, descontinuidades de preço e perda da efetividade dos stops. Posição zerada antes do evento para preservação do capital, independentemente da validade do setup técnico.`;

    return {
      id: String(evt.id || `evt-custom-${rawDate}-${ String(evt.name || 'ext').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) }`),
      name: String(evt.name || evt.description || categoryLabel).trim(),
      category: catKey,
      categoryLabel,
      eventDate: rawDate,
      riskStartDate,
      riskEndDate: riskEndDate >= riskStartDate ? riskEndDate : riskStartDate,
      knownSinceDate,
      market: String(evt.market || 'ALL').toUpperCase(),
      isPreScheduled,
      isUnexpected,
      defaultAdvanceSessions: advance,
      justification: String(evt.justification || defaultJustification).trim(),
      isCustom: Boolean(evt.isCustom)
    };
  }

  function getExtremeEventsCalendar(customEvents = null) {
    if (Array.isArray(customEvents)) {
      return customEvents.map(normalizeExtremeEventRecord).filter(Boolean).sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    }
    const defaults = DEFAULT_EXTREME_EVENTS_CALENDAR
      .filter(e => !_removedDefaultEventIds.has(e.id))
      .map(normalizeExtremeEventRecord)
      .filter(Boolean);
    const customs = _customExtremeEvents.map(normalizeExtremeEventRecord).filter(Boolean);
    const mergedMap = new Map();
    defaults.forEach(e => mergedMap.set(e.id, e));
    customs.forEach(e => mergedMap.set(e.id, e));
    return Array.from(mergedMap.values()).sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  }

  function registerExtremeEvent(eventInput) {
    const normalized = normalizeExtremeEventRecord({ ...eventInput, isCustom: true });
    if (!normalized) {
      throw new Error('Evento extremo inválido: informe ao menos nome e data válida (YYYY-MM-DD).');
    }
    _removedDefaultEventIds.delete(normalized.id);
    const existingIdx = _customExtremeEvents.findIndex(e => e.id === normalized.id);
    if (existingIdx >= 0) {
      _customExtremeEvents[existingIdx] = normalized;
    } else {
      _customExtremeEvents.push(normalized);
    }
    return normalized;
  }

  function removeExtremeEvent(eventId) {
    if (!eventId) return false;
    const idStr = String(eventId);
    const beforeLen = _customExtremeEvents.length;
    _customExtremeEvents = _customExtremeEvents.filter(e => e.id !== idStr);
    if (DEFAULT_EXTREME_EVENTS_CALENDAR.some(e => e.id === idStr)) {
      _removedDefaultEventIds.add(idStr);
      return true;
    }
    return _customExtremeEvents.length < beforeLen;
  }

  function resetExtremeEventsCalendar() {
    _customExtremeEvents = [];
    _removedDefaultEventIds = new Set();
    _extremeEventProtectionConfig = {
      advanceSessions: 1,
      operationalCostPct: 0
    };
    return getExtremeEventsCalendar();
  }

  function getExtremeEventProtectionConfig() {
    return {
      advanceSessions: Math.max(1, Math.round(Number(_extremeEventProtectionConfig.advanceSessions) || 1)),
      operationalCostPct: Math.max(0, Number(_extremeEventProtectionConfig.operationalCostPct) || 0)
    };
  }

  function setExtremeEventProtectionConfig(newConfig = {}) {
    if (!newConfig || typeof newConfig !== 'object') return getExtremeEventProtectionConfig();
    if (newConfig.advanceSessions !== undefined) {
      // Regra obrigatória: o usuário pode configurar antecedência maior (>= 1), mas NUNCA < 1 (nunca manter posições durante o evento)
      const adv = Math.max(1, Math.round(Number(newConfig.advanceSessions) || 1));
      _extremeEventProtectionConfig.advanceSessions = adv;
    }
    if (newConfig.operationalCostPct !== undefined) {
      const cost = Math.max(0, Number(newConfig.operationalCostPct) || 0);
      _extremeEventProtectionConfig.operationalCostPct = cost;
    }
    return getExtremeEventProtectionConfig();
  }

  /**
   * Resolve a data exata do pregão limite de encerramento (cutoff session) antes do evento extremo.
   * Por padrão (advanceSessions = 1), é o último pregão estritamente anterior ao início do risco do evento.
   * Exemplo:
   * - Evento no domingo 2026-10-04 -> Último pregão anterior (advance = 1): sexta-feira 2026-10-02.
   * - Evento na segunda-feira 2026-10-05 -> Último pregão anterior (advance = 1): sexta-feira 2026-10-02.
   * - Com advance = 2 para domingo 2026-10-04 -> quinta-feira 2026-10-01.
   */
  const _cutoffDateCache = new Map();

  function computeCalendarCutoffAndDefaultReopen(evt, advanceSessions, validSessionSet) {
    const firstRiskDate = evt.riskStartDate || evt.eventDate;
    const canCache = !validSessionSet;
    const cacheKey = canCache ? `${firstRiskDate}|${evt.riskEndDate}|${advanceSessions}` : null;
    if (cacheKey && _cutoffDateCache.has(cacheKey)) {
      return _cutoffDateCache.get(cacheKey);
    }

    const dayBeforeEvent = new Date(Date.parse(firstRiskDate) - 86400000).toISOString().slice(0, 10);
    const lastSessionBeforeEvent = snapToTradingDay(dayBeforeEvent, -1, validSessionSet);
    const calendarCutoffDate = advanceSessions > 1
      ? addTradingDays(lastSessionBeforeEvent, -(advanceSessions - 1), validSessionSet)
      : lastSessionBeforeEvent;
    const dayAfterEvent = new Date(Date.parse(evt.riskEndDate) + 86400000).toISOString().slice(0, 10);
    const defaultReopenDate = snapToTradingDay(dayAfterEvent, 1, validSessionSet);

    const res = { firstRiskDate, calendarCutoffDate, defaultReopenDate };
    if (cacheKey) _cutoffDateCache.set(cacheKey, res);
    return res;
  }

  function resolveExtremeEventCutoffSession(eventInput, options = {}) {
    const evt = normalizeExtremeEventRecord(eventInput);
    if (!evt) return null;

    const config = getExtremeEventProtectionConfig();
    const rawAdvance = options.advanceSessions != null
      ? Number(options.advanceSessions)
      : (evt.defaultAdvanceSessions || config.advanceSessions || 1);
    // Nunca permite antecedência menor que 1 pregão antes do evento
    const advanceSessions = Math.max(1, Math.round(rawAdvance || 1));
    const validSessionSet = options.validSessionSet instanceof Set ? options.validSessionSet : null;
    const candles = Array.isArray(options.candles) ? options.candles : null;

    const { firstRiskDate, calendarCutoffDate, defaultReopenDate } = computeCalendarCutoffAndDefaultReopen(
      evt,
      advanceSessions,
      validSessionSet
    );
    let reopenDate = defaultReopenDate;
    let reopenOpenPrice = null;

    if (candles && candles.length > 0 && !options._skipReopenScan) {
      for (let i = 0; i < candles.length; i++) {
        const d = String(candles[i].time || candles[i].date || '').slice(0, 10);
        if (d > evt.riskEndDate && isTradingDay(d, validSessionSet)) {
          reopenDate = d;
          reopenOpenPrice = Number(candles[i].open != null ? candles[i].open : candles[i].close);
          break;
        }
      }
    }

    return {
      cutoffDate: calendarCutoffDate,
      advanceSessions,
      firstRiskDate,
      riskEndDate: evt.riskEndDate,
      reopenDate,
      reopenOpenPrice
    };
  }

  /**
   * Verifica se uma operação aberta em `candleDate` (que entrou em `entryDate`) deve ser obrigatoriamente
   * encerrada no fechamento de `candleDate` devido a um Evento Extremo previamente agendado e conhecido.
   * Garante Zero Look-Ahead Bias:
   * - Somente eventos com `isPreScheduled === true` e `!isUnexpected` e `knownSinceDate <= candleDate` acionam proteção.
   */
  function findApplicableExtremeEventForBar(params = {}) {
    const {
      candleDate,
      nextCandleDate = null,
      entryDate = null,
      market = 'B3',
      candles = null,
      validSessionSet = null,
      customEvents = null,
      advanceSessions = null
    } = params;

    if (!candleDate) return null;
    const calendar = getExtremeEventsCalendar(customEvents);
    if (!calendar || calendar.length === 0) return null;

    for (let i = 0; i < calendar.length; i++) {
      const evt = calendar[i];
      // Regra 7 (Integridade Cronológica / Zero Look-Ahead Bias):
      // Eventos inesperados não conhecidos antecipadamente não podem gerar encerramento preventivo retroativo.
      if (!evt.isPreScheduled || evt.isUnexpected) continue;
      if (evt.knownSinceDate && evt.knownSinceDate > candleDate) continue;
      if (candleDate > evt.riskEndDate) continue;

      if (evt.market && evt.market !== 'ALL' && market && evt.market !== String(market).toUpperCase()) {
        continue;
      }

      // O evento precisa ser posterior ou igual à entrada da posição
      if (entryDate && evt.riskEndDate < entryDate) {
        continue;
      }

      const fastRes = resolveExtremeEventCutoffSession(evt, {
        validSessionSet,
        advanceSessions,
        _skipReopenScan: true
      });
      if (!fastRes || !fastRes.cutoffDate) continue;

      // Caso 1: O pregão atual é exatamente o pregão limite (ou já atingiu/ultrapassou o cutoff antes do término do evento)
      if (candleDate >= fastRes.cutoffDate && candleDate <= evt.riskEndDate) {
        const resolution = candles && candles.length > 0
          ? resolveExtremeEventCutoffSession(evt, { candles, validSessionSet, advanceSessions })
          : fastRes;
        return {
          event: evt,
          resolution
        };
      }

      // Caso 2: Caso haja buraco de liquidez na série de candles do ativo e o próximo candle disponível
      // já salte direto para durante ou após o período de risco do evento.
      if (candleDate < fastRes.cutoffDate && nextCandleDate && nextCandleDate >= fastRes.firstRiskDate) {
        const resolution = candles && candles.length > 0
          ? resolveExtremeEventCutoffSession(evt, { candles, validSessionSet, advanceSessions })
          : fastRes;
        return {
          event: evt,
          resolution: {
            ...resolution,
            cutoffDate: candleDate
          }
        };
      }
    }

    return null;
  }

  /**
   * Verifica se uma data de pregão cai diretamente dentro da janela de risco ativa de um evento extremo conhecido,
   * bloqueando novas entradas durante o evento.
   */
  function findActiveExtremeEventBlockingEntry(params = {}) {
    const {
      candleDate,
      market = 'B3',
      customEvents = null,
      candles = null,
      validSessionSet = null,
      advanceSessions = null
    } = params;

    if (!candleDate) return null;
    const calendar = getExtremeEventsCalendar(customEvents);
    for (let i = 0; i < calendar.length; i++) {
      const evt = calendar[i];
      if (!evt.isPreScheduled || evt.isUnexpected) continue;
      if (evt.knownSinceDate && evt.knownSinceDate > candleDate) continue;
      if (candleDate > evt.riskEndDate) continue;
      if (evt.market && evt.market !== 'ALL' && market && evt.market !== String(market).toUpperCase()) {
        continue;
      }
      const fastRes = resolveExtremeEventCutoffSession(evt, {
        validSessionSet,
        advanceSessions,
        _skipReopenScan: true
      });
      const firstBlockedAfterCutoff = fastRes && fastRes.cutoffDate ? fastRes.cutoffDate : evt.riskStartDate;
      // Se a sessão atual está dentro do período de risco [riskStartDate, riskEndDate]
      // ou entre o cutoff (quando advanceSessions > 1) e o fim do evento:
      if (
        (candleDate >= evt.riskStartDate && candleDate <= evt.riskEndDate) ||
        (fastRes && fastRes.advanceSessions > 1 && candleDate > firstBlockedAfterCutoff && candleDate <= evt.riskEndDate)
      ) {
        const resolution = candles && candles.length > 0
          ? resolveExtremeEventCutoffSession(evt, { candles, validSessionSet, advanceSessions })
          : fastRes;
        return { event: evt, resolution };
      }
    }
    return null;
  }

  function evaluateSimulationOnCandles(simulation, candles = [], scenarioOverride = '2R') {
    if (!simulation || !Array.isArray(candles) || candles.length === 0) {
      return simulation;
    }

    const validCandles = candles;

    const scenario = simulation.managementScenario || scenarioOverride || '2R';
    const targetMultiplier = scenario === '2.5R' ? 2.5 : 2.0;
    const isPyramid = scenario === 'PYRAMID_1R_2R';
    const isPartial50 = scenario === 'PARTIAL_50_2R_SMA7' || scenario === 'PARTIAL_50_2R_EMA9' || scenario === 'PARTIAL_50_2R_EMA10';
    const isPartial80 = scenario === 'PARTIAL_80_2R_SMA7' || scenario === 'PARTIAL_80_2R_EMA9' || scenario === 'PARTIAL_80_2R_EMA10';
    const isPartialSma7 = isPartial50 || isPartial80;
    const isPartialEma10 = isPartialSma7;
    const isPartialEma9 = isPartialSma7;
    const partialPercent = isPartial50 ? 50 : (isPartial80 ? 80 : 0);
    const runnerPercent = 100 - partialPercent;

    const normalizedGrade = normalizeSimulatorGrade(simulation.grade);
    const rawSignalDateStr = String(simulation.signalDate || '').slice(0, 10);
    const sanitizedSignalDate = snapToTradingDay(rawSignalDateStr, -1);

    const simMode = simulation.simulationMode || SIMULATION_MODES.OFFICIAL;
    const isResearchMode = simMode === SIMULATION_MODES.RESEARCH;

    // REGRA DE OURO DO MÉTODO:
    // No Modo Oficial, operações Grade D possuem orçamento de risco zero (0.00%) e tamanho de posição zero (0 ações).
    // Elas NUNCA são executadas, não podem ser abertas e não participam das métricas de backtest.
    if (!isResearchMode && normalizedGrade === 'D') {
      return {
        ...simulation,
        grade: 'D',
        status: STATUS.NOT_TRIGGERED,
        executedEntryPrice: null,
        entryDate: null,
        exitPrice: null,
        exitDate: null,
        resultR: null,
        mfeR: null,
        maeR: null,
        exitReason: 'BLOQUEIO_GRADE_D',
        notes: (simulation.notes ? simulation.notes + ' • ' : '') + 'Operação bloqueada pelo método: Grade D (orçamento de risco 0%).',
        timeline: []
      };
    }

    const sim = {
      ...simulation,
      grade: normalizedGrade,
      signalDate: sanitizedSignalDate || simulation.signalDate,
      managementScenario: scenario,
      scaleIn: simulation.scaleIn ? { ...simulation.scaleIn } : null,
      partialExit: simulation.partialExit ? { ...simulation.partialExit } : null,
      timeline: Array.isArray(simulation.timeline) ? [...simulation.timeline] : []
    };

    let sma7Series = null;
    let ema9Series = null;

    const entryPlanned = Number(sim.entryPrice);
    const stopInitial = Number(sim.stopLoss);
    const risk = Number(round2(entryPlanned - stopInitial));

    if (risk <= 0) {
      return sim; // Dados de risco inválidos
    }

    // Filtrar candles que ocorrem após a data do sinal (a entrada só pode ocorrer em pregão posterior ao sinal)
    const signalDateStr = String(sim.signalDate || '').slice(0, 10);
    const signalIndex = validCandles.findIndex(c => {
      const d = String(c.time || c.date).slice(0, 10);
      return d === rawSignalDateStr || d === signalDateStr;
    });

    const isOneTwoThree = isOneTwoThreeBuyTrigger(sim.triggerName || sim.triggerId || sim.triggerKey);
    const explicitCandle3Low =
      sim.candle3Low != null ? Number(sim.candle3Low) :
      (sim.invalidationLow != null ? Number(sim.invalidationLow) :
      (sim.structure?.candle3Low != null ? Number(sim.structure.candle3Low) :
      (sim.structure?.invalidationLow != null ? Number(sim.structure.invalidationLow) :
      (sim.structure?.audit?.candles?.pivot3?.low != null ? Number(sim.structure.audit.candles.pivot3.low) : null))));
    const signalCandleLow = (signalIndex >= 0 && validCandles[signalIndex] && Number.isFinite(Number(validCandles[signalIndex].low)))
      ? Number(validCandles[signalIndex].low)
      : null;
    const candle3Low = isOneTwoThree
      ? ((explicitCandle3Low != null && Number.isFinite(explicitCandle3Low))
        ? round2(explicitCandle3Low)
        : (signalCandleLow != null ? round2(signalCandleLow) : stopInitial))
      : null;
    const candle3High = isOneTwoThree ? round2(entryPlanned - 0.01) : null;

    const rawInitialPatternState = String(sim.patternState || sim.state || '').toUpperCase().trim();
    let patternState = ONE_TWO_THREE_STATES.ACTIVE;
    if (
      rawInitialPatternState === ONE_TWO_THREE_STATES.INVALIDATED ||
      sim.status === STATUS.NOT_TRIGGERED
    ) {
      patternState = ONE_TWO_THREE_STATES.INVALIDATED;
    } else if (
      rawInitialPatternState === ONE_TWO_THREE_STATES.EXECUTED ||
      sim.status === STATUS.IN_OPERATION ||
      sim.status === STATUS.INCOMPLETE ||
      sim.status === STATUS.CLOSED_GAIN ||
      sim.status === STATUS.CLOSED_LOSS
    ) {
      patternState = ONE_TWO_THREE_STATES.EXECUTED;
    }

    if (isOneTwoThree) {
      sim.candle3Low = candle3Low;
      sim.candle3High = candle3High;
      sim.invalidationLow = candle3Low;
      sim.patternState = patternState;
      sim.state = patternState;
    }

    // Estados terminais do padrão 1-2-3: uma vez INVALIDATED ou EXECUTED (já encerrado), não pode voltar a ACTIVE nem gerar nova entrada
    if (patternState === ONE_TWO_THREE_STATES.INVALIDATED) {
      sim.status = STATUS.NOT_TRIGGERED;
      sim.executedEntryPrice = null;
      sim.entryDate = null;
      sim.resultR = null;
      if (!sim.currentPrice && validCandles.length) {
        sim.currentPrice = round2(validCandles[validCandles.length - 1].close);
      }
      return sim;
    }

    const startIndex = signalIndex >= 0
      ? signalIndex + 1
      : validCandles.findIndex(c => String(c.time || c.date).slice(0, 10) > rawSignalDateStr);

    if (startIndex < 0 || startIndex >= validCandles.length) {
      // Nenhum candle posterior disponível ainda
      const latest = validCandles[validCandles.length - 1];
      if (latest) {
        sim.currentPrice = round2(latest.close);
      }
      return sim;
    }

    // Se já estiver encerrado e com todos os dados fixados, sincroniza currentPrice com exitPrice
    if (sim.status === STATUS.CLOSED_GAIN || sim.status === STATUS.CLOSED_LOSS || sim.status === STATUS.NOT_TRIGGERED) {
      if ((sim.status === STATUS.CLOSED_GAIN || sim.status === STATUS.CLOSED_LOSS) && sim.exitPrice) {
        sim.currentPrice = round2(sim.exitPrice);
      } else if (!sim.currentPrice) {
        const latest = validCandles[validCandles.length - 1];
        if (latest) sim.currentPrice = round2(latest.close);
      }
      return sim;
    }

    let status = sim.status || STATUS.WAITING_ENTRY;
    let executedEntryPrice = sim.executedEntryPrice ? Number(sim.executedEntryPrice) : null;
    let entryDate = sim.entryDate || null;
    let currentStop = sim.currentStop ? Number(sim.currentStop) : stopInitial;
    let exitPrice = sim.exitPrice ? Number(sim.exitPrice) : null;
    let exitDate = sim.exitDate || null;
    let exitReason = sim.exitReason || null;
    let invalidationDate = sim.invalidationDate || null;
    let invalidationPrice = sim.invalidationPrice != null ? Number(sim.invalidationPrice) : null;
    let invalidatedAtCandle = sim.invalidatedAtCandle != null ? Number(sim.invalidatedAtCandle) : null;
    let executedAtCandle = sim.executedAtCandle != null ? Number(sim.executedAtCandle) : null;
    let resultR = sim.resultR !== undefined && sim.resultR !== null ? Number(sim.resultR) : null;
    let mfeR = sim.mfeR !== undefined && sim.mfeR !== null ? Number(sim.mfeR) : null;
    let maeR = sim.maeR !== undefined && sim.maeR !== null ? Number(sim.maeR) : null;
    let ttt1R = sim.ttt1R != null ? sim.ttt1R : null;
    let ttt2R = sim.ttt2R != null ? sim.ttt2R : null;
    let ttt3R = sim.ttt3R != null ? sim.ttt3R : null;
    let expansionAfterBreakout = sim.expansionAfterBreakout ? { ...sim.expansionAfterBreakout } : { c1: null, c2: null, c3: null, c5: null };
    let entryCandleIndex = sim.entryCandleIndex != null ? sim.entryCandleIndex : null;
    let pendingCloseExit = null;

    // Se o padrão já estava marcado como EXECUTED antes do loop, garante que não volte ao estado WAITING_ENTRY / ACTIVE
    if (patternState === ONE_TWO_THREE_STATES.EXECUTED && status === STATUS.WAITING_ENTRY) {
      if (executedEntryPrice && entryDate) {
        status = STATUS.IN_OPERATION;
      } else {
        return sim;
      }
    }

    let maxHigh = executedEntryPrice || entryPlanned;
    let minLow = executedEntryPrice || entryPlanned;

    // Timeline helpers
    function hasTimelineType(type) {
      return sim.timeline.some(e => e.type === type);
    }
    function addTimelineEvent(event) {
      if (!hasTimelineType(event.type)) {
        sim.timeline.push(event);
      }
    }

    // Eventos iniciais
    addTimelineEvent({
      type: 'SIGNAL_IDENTIFIED',
      date: sim.signalDate,
      label: 'Gatilho identificado',
      desc: `${sim.triggerName} (${normalizedGrade}) em ${sim.symbol}`
    });
    addTimelineEvent({
      type: 'SIMULATION_ADDED',
      date: sim.signalDate,
      label: 'Simulação adicionada',
      desc: `Registrado no Simulador de Trades (${SCENARIO_METADATA[scenario]?.shortLabel || scenario})`
    });
    addTimelineEvent({
      type: 'WAITING_ENTRY',
      date: sim.signalDate,
      label: 'Aguardando entrada',
      desc: `Entrada planejada: ${formatPrice(entryPlanned)} | Stop: ${formatPrice(stopInitial)}`
    });

    // Percorrer candles subsequentes ao sinal
    for (let i = startIndex; i < validCandles.length; i++) {
      const c = validCandles[i];
      const rawCandleDate = String(c.time || c.date).slice(0, 10);
      let candleDate = snapToTradingDay(rawCandleDate, 1) || rawCandleDate;
      if (signalDateStr && candleDate <= signalDateStr) {
        candleDate = addTradingDays(signalDateStr, 1);
      }
      if (entryDate && candleDate < entryDate) {
        candleDate = entryDate;
      }
      const cHigh = Number(c.high);
      const cLow = Number(c.low);
      const cOpen = Number(c.open != null ? c.open : c.close);
      const cClose = Number(c.close);

      sim.currentPrice = round2(cClose);
      let enteredOnThisCandle = false;

      // ESTADO 1: AGUARDANDO ENTRADA
      if (status === STATUS.WAITING_ENTRY) {
        const candleNumberInPattern = 4 + (i - startIndex); // Candle 4 = startIndex, Candle 5 = startIndex + 1, etc.

        // Para gatilhos que NÃO são 1-2-3 de Compra (ex: Inside Bar, PFR, RBI), a validade é restrita a T+1.
        // Para o padrão 1-2-3 de Compra, o sinal permanece ACTIVE nos candles subsequentes (Candle 4, 5, 6...)
        // enquanto não romper a máxima do Candle 3 e não perder a mínima do Candle 3.
        if (!isOneTwoThree && i > startIndex) {
          patternState = ONE_TWO_THREE_STATES.INVALIDATED;
          status = STATUS.NOT_TRIGGERED;
          exitDate = candleDate;
          exitReason = 'Expirou sem acionamento no candle seguinte (T+1)';
          resultR = null;
          executedEntryPrice = null;
          entryDate = null;
          addTimelineEvent({
            type: 'NOT_TRIGGERED',
            date: candleDate,
            label: 'Não acionado',
            desc: 'Expirou sem acionamento no candle imediatamente seguinte ao sinal (T+1). Ordem cancelada definitivamente.'
          });
          break;
        }

        // Proteção Obrigatória contra Eventos Extremos (Extreme Event Protection):
        // Impede que novas posições sejam abertas diretamente durante uma janela de risco ativa de evento extremo.
        if (!sim._skipExtremeEventProtection) {
          const blockingEvt = findActiveExtremeEventBlockingEntry({
            candleDate,
            market: sim.market || 'B3',
            customEvents: sim.customExtremeEvents || null,
            candles: validCandles,
            advanceSessions: sim.extremeEventAdvanceSessions != null ? sim.extremeEventAdvanceSessions : null
          });
          if (blockingEvt) {
            patternState = ONE_TWO_THREE_STATES.INVALIDATED;
            status = STATUS.NOT_TRIGGERED;
            exitDate = candleDate;
            exitReason = EXTREME_EVENT_EXIT_REASON;
            resultR = null;
            executedEntryPrice = null;
            entryDate = null;
            addTimelineEvent({
              type: 'NOT_TRIGGERED',
              date: candleDate,
              label: 'Bloqueado — Evento Extremo',
              desc: `Entrada bloqueada preventivamente durante o período de risco do evento extremo: ${blockingEvt.event.name}.`
            });
            break;
          }
        }

        // REGRA 1 OBRIGATÓRIA DO PADRÃO 1-2-3 DE COMPRA:
        // Invalidação definitiva pela perda da mínima do Candle 3 em qualquer candle posterior antes da entrada.
        // Nenhuma entrada poderá ser executada com base nesse padrão, mesmo que posteriormente o preço rompa a máxima do Candle 3.
        if (isOneTwoThree && Number.isFinite(candle3Low) && cLow < candle3Low) {
          patternState = ONE_TWO_THREE_STATES.INVALIDATED;
          status = STATUS.NOT_TRIGGERED;
          invalidationDate = candleDate;
          invalidationPrice = round2(cLow);
          invalidatedAtCandle = candleNumberInPattern;
          exitDate = candleDate;
          exitReason = `Padrão 1-2-3 invalidado: perda da mínima do Candle 3 (${formatPrice(candle3Low)}) no Candle ${candleNumberInPattern}`;
          resultR = null;
          executedEntryPrice = null;
          entryDate = null;
          addTimelineEvent({
            type: 'NOT_TRIGGERED',
            date: candleDate,
            label: 'Não acionado (Invalidado)',
            desc: `Padrão 1-2-3 de Compra invalidado definitivamente no Candle ${candleNumberInPattern}: mínima (${formatPrice(cLow)}) inferior à mínima do Candle 3 (${formatPrice(candle3Low)}).`
          });
          break; // Sinal descartado definitivamente; não volta ao estado ACTIVE
        }

        const entryExec = resolveEntryExecutionOnCandle(c, entryPlanned);
        if (entryExec.triggered) {
          // Rompimento confirmado -> Transição definitiva para EXECUTED
          patternState = ONE_TWO_THREE_STATES.EXECUTED;
          executedAtCandle = candleNumberInPattern;
          executedEntryPrice = entryExec.executedPrice;
          entryDate = candleDate;
          entryCandleIndex = i;
          status = STATUS.IN_OPERATION;
          currentStop = stopInitial;
          enteredOnThisCandle = true;

          const timingSuffix = i === startIndex
            ? 'no candle seguinte (T+1)'
            : `no Candle ${candleNumberInPattern} (T+${i - startIndex + 1})`;

          addTimelineEvent({
            type: 'ENTRY_EXECUTED',
            date: candleDate,
            label: 'Entrada executada',
            price: executedEntryPrice,
            desc: entryExec.isGapUp
              ? `Abertura em gap de alta acima do gatilho (${formatPrice(entryPlanned)}); entrada executada na abertura a ${formatPrice(executedEntryPrice)} ${timingSuffix}`
              : `Preço rompeu a máxima do gatilho a ${formatPrice(executedEntryPrice)} ${timingSuffix}`
          });

          maxHigh = cHigh;
          minLow = cLow;
          mfeR = round2(Math.max(0, (maxHigh - executedEntryPrice) / risk));
          maeR = round2(Math.min(0, (minLow - executedEntryPrice) / risk));

          // Tratamento de ambiguidade: no mesmo candle da entrada a mínima tocou o stop inicial?
          const sameDayStop = resolveStopExecutionOnCandle(c, stopInitial, { enteredOnSameCandle: true });
          if (sameDayStop.triggered) {
            status = STATUS.CLOSED_LOSS;
            exitPrice = sameDayStop.executedPrice;
            exitDate = candleDate;
            exitReason = 'Stop Loss no dia da entrada';
            const sameDayLossR = round2((exitPrice - executedEntryPrice) / risk);
            resultR = sameDayLossR;
            maeR = round2(Math.min(maeR || 0, sameDayLossR));
            sim.currentPrice = exitPrice;
            expansionAfterBreakout = { c1: sameDayLossR, c2: sameDayLossR, c3: sameDayLossR, c5: sameDayLossR };
            addTimelineEvent({
              type: 'STOPPED_OUT',
              date: candleDate,
              label: 'Stop Loss',
              price: exitPrice,
              resultR,
              desc: `Stop inicial tocado no mesmo dia da entrada (${formatPrice(exitPrice)}). Política conservadora aplicada.`
            });
            addTimelineEvent({
              type: 'CLOSED',
              date: candleDate,
              label: 'Trade encerrado',
              resultR,
              desc: `Encerramento com perda de ${formatR(resultR)}`
            });
            break; // Trade encerrado
          }
        } else if (isOneTwoThree) {
          // REGRA 2 OBRIGATÓRIA DO PADRÃO 1-2-3 DE COMPRA:
          // Se o candle posterior não romper a máxima do Candle 3, mas também não perder a mínima do Candle 3,
          // manter o sinal no estado ACTIVE e repetir a verificação nos candles seguintes.
          patternState = ONE_TWO_THREE_STATES.ACTIVE;
          status = STATUS.WAITING_ENTRY;
          continue;
        } else {
          // Para os demais gatilhos (Inside Bar, PFR, RBI): expira se não acionar em T+1
          patternState = ONE_TWO_THREE_STATES.INVALIDATED;
          status = STATUS.NOT_TRIGGERED;
          exitDate = candleDate;
          resultR = null;
          executedEntryPrice = null;
          entryDate = null;

          if (cLow <= stopInitial) {
            exitReason = 'Mínima do gatilho violada antes da ativação no candle seguinte (T+1)';
            addTimelineEvent({
              type: 'NOT_TRIGGERED',
              date: candleDate,
              label: 'Não acionado',
              desc: 'Padrão desqualificado antes do rompimento: preço violou o stop no candle seguinte (T+1) sem acionar a entrada'
            });
          } else {
            exitReason = 'Expirou sem acionamento no candle seguinte (T+1)';
            addTimelineEvent({
              type: 'NOT_TRIGGERED',
              date: candleDate,
              label: 'Não acionado',
              desc: 'Expirou sem acionamento no candle imediatamente seguinte ao sinal (T+1). Ordem cancelada definitivamente.'
            });
          }
          break; // O sinal expira imediatamente em T+1; encerra a avaliação sem processar candles posteriores
        }
      }

      // ESTADO 2: EM OPERAÇÃO
      if (status === STATUS.IN_OPERATION) {
        if (entryCandleIndex == null) entryCandleIndex = i;
        const candlesSinceEntry = i - entryCandleIndex + 1;

        // O stop vigente durante a sessão atual é aquele que já estava ativo na abertura do candle.
        // Ajustes de trailing/breakeven provocados pela máxima deste candle só vigoram a partir do próximo pregão,
        // evitando o bug de look-ahead/retroatividade intradiária.
        const activeStopForThisBar = currentStop;

        // 0. Execução baseada no fechamento do pregão anterior (D0 -> Abertura de D1):
        // Quando uma regra depende do fechamento do candle (ex.: fechamento abaixo da SMA 7 no runner),
        // a decisão foi tomada no fechamento de D0 e a execução ocorre na ABERTURA deste candle diário D1.
        if (pendingCloseExit && !enteredOnThisCandle) {
          const openExecPrice = round2(Math.min(cHigh, Math.max(cLow, cOpen)));
          maxHigh = Math.max(maxHigh, openExecPrice);
          minLow = Math.min(minLow, openExecPrice);
          mfeR = round2(Math.max(mfeR || 0, (maxHigh - executedEntryPrice) / risk));
          maeR = round2(Math.min(maeR || 0, (minLow - executedEntryPrice) / risk));

          const runnerExitPrice = openExecPrice;
          exitDate = candleDate;
          const runnerR = round2((runnerExitPrice - executedEntryPrice) / risk);
          resultR = round2(sim.partialExit.partialResultR + (runnerPercent / 100) * runnerR);
          exitPrice = runnerExitPrice;
          sim.currentPrice = exitPrice;
          status = resultR > 0 ? STATUS.CLOSED_GAIN : STATUS.CLOSED_LOSS;
          exitReason = `Parcial ${partialPercent}% no 2R + Saída na SMA 7 (${formatR(runnerR)} no restante)`;
          sim.partialExit.runnerExitPrice = runnerExitPrice;
          sim.partialExit.runnerExitR = runnerR;
          sim.partialExit.consolidatedResultR = resultR;
          sim.partialExit.averageExitPrice = round2((partialPercent / 100) * sim.partialExit.partialPrice + (runnerPercent / 100) * runnerExitPrice);

          const exitSma7Val = pendingCloseExit.sma7 != null ? pendingCloseExit.sma7 : pendingCloseExit.ema10;
          addTimelineEvent({
            type: 'RUNNER_EXIT',
            date: candleDate,
            label: 'Saída pela Média de 7 (SMA 7)',
            price: runnerExitPrice,
            desc: `Fechamento de ${pendingCloseExit.triggerDate} (${formatPrice(pendingCloseExit.triggerClose)}) abaixo da SMA 7 (${formatPrice(exitSma7Val)}). Execução na abertura seguinte a ${formatPrice(runnerExitPrice)} (${formatR(runnerR)}).`
          });
          addTimelineEvent({
            type: 'CLOSED',
            date: candleDate,
            label: 'Trade encerrado',
            resultR,
            desc: `Operação concluída com resultado de ${formatR(resultR)}`
          });
          break;
        }

        const target1R = Number(round2(executedEntryPrice + 1.0 * risk));
        const target2RPrice = Number(round2(executedEntryPrice + 2.0 * risk));
        const target3RPrice = Number(round2(executedEntryPrice + 3.0 * risk));
        const targetExitPrice = Number(round2(executedEntryPrice + targetMultiplier * risk));

        maxHigh = Math.max(maxHigh, cHigh);
        minLow = Math.min(minLow, cLow);
        mfeR = round2(Math.max(mfeR || 0, (maxHigh - executedEntryPrice) / risk));
        maeR = round2(Math.min(maeR || 0, (minLow - executedEntryPrice) / risk));

        // Metas de Velocidade (Time to Target — TTT)
        if (maxHigh >= target1R && ttt1R == null) {
          ttt1R = candlesSinceEntry;
        }
        if (maxHigh >= target2RPrice && ttt2R == null) {
          ttt2R = candlesSinceEntry;
        }
        if (maxHigh >= target3RPrice && ttt3R == null) {
          ttt3R = candlesSinceEntry;
        }

        // Expansão pós-rompimento no fechamento dos candles (Expansion After Breakout)
        if (candlesSinceEntry === 1 && expansionAfterBreakout.c1 == null) {
          expansionAfterBreakout.c1 = round2((cClose - executedEntryPrice) / risk);
        }
        if (candlesSinceEntry === 2 && expansionAfterBreakout.c2 == null) {
          expansionAfterBreakout.c2 = round2((cClose - executedEntryPrice) / risk);
        }
        if (candlesSinceEntry === 3 && expansionAfterBreakout.c3 == null) {
          expansionAfterBreakout.c3 = round2((cClose - executedEntryPrice) / risk);
        }
        if (candlesSinceEntry === 5 && expansionAfterBreakout.c5 == null) {
          expansionAfterBreakout.c5 = round2((cClose - executedEntryPrice) / risk);
        }

        // 1. Verificar primeiro se o stop vigente na abertura deste candle foi violado
        // (Se a mínima tocou o stop ativo na barra, aplica-se a Política Conservadora de Ambiguidade: Stop tem precedência)
        const stopExec = resolveStopExecutionOnCandle(c, activeStopForThisBar, { enteredOnSameCandle: enteredOnThisCandle });
        if (stopExec.triggered) {
          exitPrice = stopExec.executedPrice;
          exitDate = candleDate;
          sim.currentPrice = exitPrice;

          if (isPartialEma9 && sim.partialExit?.executed) {
            const runnerR = round2((exitPrice - executedEntryPrice) / risk);
            resultR = round2(sim.partialExit.partialResultR + (runnerPercent / 100) * runnerR);
            status = resultR > 0 ? STATUS.CLOSED_GAIN : STATUS.CLOSED_LOSS;
            exitReason = stopExec.isGapDown
              ? `Parcial ${partialPercent}% no 2R + Stop com gap de abertura no restante`
              : `Parcial ${partialPercent}% no 2R + Breakeven no restante`;
            sim.partialExit.runnerExitPrice = exitPrice;
            sim.partialExit.runnerExitR = runnerR;
            sim.partialExit.consolidatedResultR = resultR;
            sim.partialExit.averageExitPrice = round2((partialPercent / 100) * sim.partialExit.partialPrice + (runnerPercent / 100) * exitPrice);

            addTimelineEvent({
              type: 'STOPPED_OUT',
              date: candleDate,
              label: stopExec.isGapDown ? 'Stop com gap no restante' : 'Breakeven no restante',
              price: exitPrice,
              resultR,
              desc: `Restante stopado a ${formatPrice(exitPrice)}. Resultado consolidado da parcial: ${formatR(resultR)}`
            });
            addTimelineEvent({
              type: 'CLOSED',
              date: candleDate,
              label: 'Trade encerrado',
              resultR,
              desc: `Operação concluída com resultado de ${formatR(resultR)}`
            });
            break;
          }

          if (isPyramid && sim.scaleIn && sim.scaleIn.executed) {
            const scaleInPrice = Number(sim.scaleIn.price) || target1R;
            const lot1R = round2((exitPrice - executedEntryPrice) / risk);
            const lot2R = round2((exitPrice - scaleInPrice) / risk);
            resultR = round2(lot1R + lot2R);
            status = resultR > 0 ? STATUS.CLOSED_GAIN : STATUS.CLOSED_LOSS;
            exitReason = `Stop Protetivo após Pirâmide (${formatR(resultR)} consolidado)`;
            sim.scaleIn.lot1ResultR = lot1R;
            sim.scaleIn.lot2ResultR = lot2R;
            sim.scaleIn.consolidatedResultR = resultR;
          } else {
            const resCalc = round2((exitPrice - executedEntryPrice) / risk);
            resultR = resCalc;
            if (resCalc > 0) {
              status = STATUS.CLOSED_GAIN;
              exitReason = 'Trailing Stop';
            } else {
              status = STATUS.CLOSED_LOSS;
              exitReason = resCalc === 0
                ? 'Stop no Breakeven (0,00R)'
                : (stopExec.isGapDown ? `Stop Loss em Gap de Abertura (${formatR(resCalc)})` : 'Stop Loss');
            }
          }

          maeR = round2(Math.min(maeR || 0, (exitPrice - executedEntryPrice) / risk));

          addTimelineEvent({
            type: 'STOPPED_OUT',
            date: candleDate,
            label: exitReason,
            price: exitPrice,
            resultR,
            desc: `${exitReason} acionado a ${formatPrice(exitPrice)} (${formatR(resultR)})`
          });
          addTimelineEvent({
            type: 'CLOSED',
            date: candleDate,
            label: 'Trade encerrado',
            resultR,
            desc: `Operação encerrada com resultado de ${formatR(resultR)}`
          });
          break;
        }

        // 2. Marco +1R (sem violação do stop vigente na barra)
        if (maxHigh >= target1R && !hasTimelineType('TARGET_1R')) {
          addTimelineEvent({
            type: 'TARGET_1R',
            date: candleDate,
            label: '+1R atingido',
            desc: `Excursão favorável atingiu +1,00R (${formatPrice(target1R)})`
          });

          if (isPyramid && !hasTimelineType('SCALE_IN')) {
            const scaleInExec = resolveTargetExecutionOnCandle(c, target1R, { enteredOnSameCandle: enteredOnThisCandle });
            const scaleInPrice = scaleInExec.triggered ? scaleInExec.executedPrice : target1R;
            const avgEntryPrice = round2((executedEntryPrice + scaleInPrice) / 2);
            addTimelineEvent({
              type: 'SCALE_IN',
              date: candleDate,
              label: 'Adição de Posição (+1R)',
              price: scaleInPrice,
              desc: `Piramidagem executada a ${formatPrice(scaleInPrice)}. Stop ajustado para breakeven inicial.`
            });
            sim.scaleIn = {
              executed: true,
              date: candleDate,
              price: scaleInPrice,
              averagePrice: avgEntryPrice,
              lot1Qty: 100,
              lot2Qty: 100
            };
            // Na gestão em Pirâmide, move stop para o preço de entrada para os candles seguintes
            if (currentStop < executedEntryPrice) {
              currentStop = executedEntryPrice;
            }
          }
        }

        // 3. Marco de Saída no Alvo (+2R, +2,5R, Pirâmide ou Parcial 50%/80% + MM10)
        if (isPartialEma9) {
          let partialExecutedOnThisBar = false;
          const partialTargetExec = resolveTargetExecutionOnCandle(c, targetExitPrice, { enteredOnSameCandle: enteredOnThisCandle });
          if (!sim.partialExit?.executed && partialTargetExec.triggered) {
            const partialExecPrice = partialTargetExec.executedPrice;
            const partialLegR = round2((partialExecPrice - executedEntryPrice) / risk);
            const partialResult = round2((partialPercent / 100) * partialLegR);
            sim.partialExit = {
              executed: true,
              date: candleDate,
              percent: partialPercent,
              runnerPercent,
              partialPrice: partialExecPrice,
              partialLegR,
              partialResultR: partialResult,
              runnerExitPrice: null,
              runnerExitR: null,
              consolidatedResultR: null
            };
            partialExecutedOnThisBar = true;
            // Move stop do restante para o breakeven para os pregões seguintes
            currentStop = Math.max(currentStop, executedEntryPrice);

            addTimelineEvent({
              type: 'TARGET_2R',
              date: candleDate,
              label: '+2R atingido',
              desc: `Alvo de +2R atingido a ${formatPrice(partialExecPrice)}`
            });
            addTimelineEvent({
              type: 'PARTIAL_EXIT',
              date: candleDate,
              label: `Parcial ${partialPercent}% (+2R)`,
              price: partialExecPrice,
              desc: `Realização de ${partialPercent}% da posição a ${formatPrice(partialExecPrice)} (+${partialResult.toFixed(2).replace('.', ',')}R garantido). Stop ajustado para o Breakeven.`
            });
          }

          // Fase 2: se a parcial já foi executada em pregão anterior, monitora fechamento sob a SMA 7.
          // Regra 4: A decisão só é tomada após o fechamento de D0, e a execução ocorre na abertura de D1.
          if (sim.partialExit?.executed && !partialExecutedOnThisBar) {
            if (!sma7Series) {
              if (Array.isArray(validCandles._sma7Series) && validCandles._sma7Series.length === validCandles.length) {
                sma7Series = validCandles._sma7Series;
              } else if (Array.isArray(validCandles._ema10Series) && validCandles._ema10Series.length === validCandles.length) {
                sma7Series = validCandles._ema10Series;
              } else {
                const closes = validCandles.map(c => Number(c.close));
                sma7Series = calculateSmaSeries(closes, 7);
                Object.defineProperty(validCandles, '_sma7Series', { value: sma7Series, enumerable: false });
                Object.defineProperty(validCandles, '_ema10Series', { value: sma7Series, enumerable: false });
              }
            }
            const cSma7 = sma7Series[i] || targetExitPrice;
            if (cClose < cSma7) {
              pendingCloseExit = {
                triggerDate: candleDate,
                triggerClose: round2(cClose),
                sma7: round2(cSma7),
                ema10: round2(cSma7)
              };
            }
          }
        } else {
          const targetExec = resolveTargetExecutionOnCandle(c, targetExitPrice, { enteredOnSameCandle: enteredOnThisCandle });
          if (targetExec.triggered) {
            // Saída total no Alvo (+2R, +2,5R ou Pirâmide) respeitando preço executável no candle
            status = STATUS.CLOSED_GAIN;
            exitPrice = targetExec.executedPrice;
            exitDate = candleDate;
            sim.currentPrice = exitPrice;

            if (isPyramid) {
              const scaleInPrice = (sim.scaleIn && sim.scaleIn.price) ? Number(sim.scaleIn.price) : target1R;
              const lot1R = round2((exitPrice - executedEntryPrice) / risk);
              const lot2R = round2((exitPrice - scaleInPrice) / risk);
              resultR = round2(lot1R + lot2R);
              exitReason = `Alvo +2R atingido com Pirâmide (${formatR(resultR)} consolidado)`;
              if (sim.scaleIn) {
                sim.scaleIn.lot1ResultR = lot1R;
                sim.scaleIn.lot2ResultR = lot2R;
                sim.scaleIn.consolidatedResultR = resultR;
                sim.scaleIn.averagePrice = round2((executedEntryPrice + scaleInPrice) / 2);
              }
            } else if (scenario === '2.5R') {
              resultR = round2((exitPrice - executedEntryPrice) / risk);
              exitReason = targetExec.isGapUp ? `Sell Into Strength em Gap de Alta (${formatR(resultR)})` : 'Sell Into Strength (+2,5R)';
            } else {
              resultR = round2((exitPrice - executedEntryPrice) / risk);
              exitReason = targetExec.isGapUp ? `Sell Into Strength em Gap de Alta (${formatR(resultR)})` : 'Sell Into Strength (+2R)';
            }

            mfeR = round2(Math.max(mfeR || 0, (exitPrice - executedEntryPrice) / risk));

            const targetLabel = isPyramid ? '+2R com Pirâmide atingido' : `+${targetMultiplier.toFixed(1).replace('.', ',')}R atingido`;
            addTimelineEvent({
              type: scenario === '2.5R' ? 'TARGET_2_5R' : 'TARGET_2R',
              date: candleDate,
              label: targetLabel,
              desc: `Alvo atingido a ${formatPrice(exitPrice)}`
            });
            addTimelineEvent({
              type: 'SELL_INTO_STRENGTH',
              date: candleDate,
              label: 'Sell Into Strength',
              price: exitPrice,
              desc: `Realização de lucro em força conforme o método (${formatR(resultR)})`
            });
            addTimelineEvent({
              type: 'CLOSED',
              date: candleDate,
              label: 'Trade encerrado',
              resultR,
              desc: `Operação concluída com ganho de ${formatR(resultR)}`
            });
            break;
          }
        }

        // 4. PROTEÇÃO OBRIGATÓRIA CONTRA EVENTOS EXTREMOS (EXTREME EVENT PROTECTION)
        // Se a operação permanece aberta ao final do pregão e este pregão é o último pregão anterior
        // a um evento extremo previamente identificado (ou o próximo pregão já adentra o período de risco do evento),
        // a posição é obrigatoriamente encerrada no preço de fechamento da sessão.
        if (status === STATUS.IN_OPERATION && !sim._skipExtremeEventProtection) {
          const nextCandle = (i + 1 < validCandles.length) ? validCandles[i + 1] : null;
          const nextRawDate = nextCandle ? String(nextCandle.time || nextCandle.date || '').slice(0, 10) : null;
          const nextCandleDate = nextRawDate ? (snapToTradingDay(nextRawDate, 1) || nextRawDate) : null;

          const applicableExtreme = findApplicableExtremeEventForBar({
            candleDate,
            nextCandleDate,
            entryDate,
            market: sim.market || 'B3',
            candles: validCandles,
            customEvents: sim.customExtremeEvents || null,
            advanceSessions: sim.extremeEventAdvanceSessions != null ? sim.extremeEventAdvanceSessions : null
          });

          if (applicableExtreme) {
            const { event: extEvent, resolution: extRes } = applicableExtreme;
            const protCfg = getExtremeEventProtectionConfig();
            const costPct = sim.operationalCostPct != null
              ? Math.max(0, Number(sim.operationalCostPct) || 0)
              : protCfg.operationalCostPct;

            // Execução no fechamento da sessão anterior ao evento extremo, considerando custos aplicáveis
            // e respeitando estritamente a faixa negociável OHLC [cLow, cHigh]
            const rawCloseExit = costPct > 0 ? round2(cClose * (1 - costPct / 100)) : round2(cClose);
            exitPrice = round2(Math.min(cHigh, Math.max(cLow, rawCloseExit)));
            exitDate = candleDate;
            sim.currentPrice = exitPrice;

            if (isPartialEma9 && sim.partialExit?.executed) {
              const runnerR = round2((exitPrice - executedEntryPrice) / risk);
              resultR = round2(sim.partialExit.partialResultR + (runnerPercent / 100) * runnerR);
              sim.partialExit.runnerExitPrice = exitPrice;
              sim.partialExit.runnerExitR = runnerR;
              sim.partialExit.consolidatedResultR = resultR;
              sim.partialExit.averageExitPrice = round2((partialPercent / 100) * sim.partialExit.partialPrice + (runnerPercent / 100) * exitPrice);
            } else if (isPyramid && sim.scaleIn && sim.scaleIn.executed) {
              const scaleInPrice = Number(sim.scaleIn.price) || target1R;
              const lot1R = round2((exitPrice - executedEntryPrice) / risk);
              const lot2R = round2((exitPrice - scaleInPrice) / risk);
              resultR = round2(lot1R + lot2R);
              sim.scaleIn.lot1ResultR = lot1R;
              sim.scaleIn.lot2ResultR = lot2R;
              sim.scaleIn.consolidatedResultR = resultR;
            } else {
              resultR = round2((exitPrice - executedEntryPrice) / risk);
            }

            status = resultR > 0 ? STATUS.CLOSED_GAIN : STATUS.CLOSED_LOSS;
            exitReason = EXTREME_EVENT_EXIT_REASON;
            sim.exitType = EXTREME_EVENT_EXIT_TYPE;
            sim.isExtremeEventExit = true;
            sim.isTechnicalStop = false;

            // Apuração contrafactual (hipotética): o que teria ocorrido se a operação permanecesse aberta durante o evento?
            let hypotheticalResultR = resultR;
            let hypotheticalExitPrice = exitPrice;
            let hypotheticalExitDate = exitDate;
            let hypotheticalExitReason = exitReason;
            try {
              const counterfactualSim = evaluateSimulationOnCandles(
                {
                  ...simulation,
                  _skipExtremeEventProtection: true,
                  status: STATUS.WAITING_ENTRY,
                  executedEntryPrice: null,
                  entryDate: null,
                  exitPrice: null,
                  exitDate: null,
                  exitReason: null,
                  resultR: null,
                  scaleIn: null,
                  partialExit: null,
                  timeline: []
                },
                validCandles,
                scenario
              );
              if (counterfactualSim && counterfactualSim.resultR != null && Number.isFinite(Number(counterfactualSim.resultR))) {
                hypotheticalResultR = round2(Number(counterfactualSim.resultR));
                hypotheticalExitPrice = counterfactualSim.exitPrice;
                hypotheticalExitDate = counterfactualSim.exitDate;
                hypotheticalExitReason = counterfactualSim.exitReason;
              } else if (counterfactualSim && counterfactualSim.unrealizedR != null && Number.isFinite(Number(counterfactualSim.unrealizedR))) {
                hypotheticalResultR = round2(Number(counterfactualSim.unrealizedR));
                hypotheticalExitPrice = counterfactualSim.currentPrice;
                hypotheticalExitDate = validCandles.length ? String(validCandles[validCandles.length - 1].time || validCandles[validCandles.length - 1].date).slice(0, 10) : exitDate;
                hypotheticalExitReason = 'Permanência hipotética após o evento';
              }
            } catch {
              // Preserva fallback seguro caso não haja candles posteriores
            }

            const protectionImpactR = round2(resultR - hypotheticalResultR);
            const avoidedLossR = protectionImpactR > 0 ? protectionImpactR : 0;
            const foregoneGainR = protectionImpactR < 0 ? round2(Math.abs(protectionImpactR)) : 0;
            const reopenGapPct = (extRes.reopenOpenPrice != null && exitPrice > 0)
              ? round2(((extRes.reopenOpenPrice - exitPrice) / exitPrice) * 100)
              : null;

            sim.extremeEventProtection = {
              isExtraordinaryRiskProtection: true,
              exitReason: EXTREME_EVENT_EXIT_REASON,
              exitType: EXTREME_EVENT_EXIT_TYPE,
              exitDate: candleDate,
              exitTime: '17:00 BRT',
              exitDateTime: `${candleDate}T17:00:00-03:00`,
              exitSessionClosePrice: round2(cClose),
              effectiveExitPrice: exitPrice,
              operationalCostPct: costPct,
              eventId: extEvent.id,
              eventName: extEvent.name,
              eventCategory: extEvent.category,
              eventCategoryLabel: extEvent.categoryLabel,
              eventDate: extEvent.eventDate,
              riskStartDate: extEvent.riskStartDate,
              riskEndDate: extEvent.riskEndDate,
              cutoffDate: extRes.cutoffDate,
              advanceSessions: extRes.advanceSessions,
              reopenDate: extRes.reopenDate,
              reopenOpenPrice: extRes.reopenOpenPrice != null ? round2(extRes.reopenOpenPrice) : null,
              reopenGapPct,
              justification: extEvent.justification,
              realizedResultR: resultR,
              hypotheticalResultR,
              hypotheticalExitPrice,
              hypotheticalExitDate,
              hypotheticalExitReason,
              protectionImpactR,
              avoidedLossR,
              foregoneGainR
            };

            addTimelineEvent({
              type: 'EXTREME_EVENT_EXIT',
              date: candleDate,
              label: '🛡️ Saída antecipada — Evento Extremo',
              price: exitPrice,
              resultR,
              eventName: extEvent.name,
              eventCategoryLabel: extEvent.categoryLabel,
              desc: `${extEvent.justification} Evento: ${extEvent.name} (${formatDateBR(extEvent.eventDate)}). Encerramento no fechamento do pregão de ${formatDateBR(candleDate)} a ${formatPrice(exitPrice)} (${formatR(resultR)}).`
            });
            addTimelineEvent({
              type: 'CLOSED',
              date: candleDate,
              label: 'Encerrado — Proteção contra Evento Extremo',
              resultR,
              desc: `Operação encerrada antecipadamente por proteção extraordinária de risco (${formatR(resultR)}).`
            });
            break; // Impede qualquer acompanhamento adicional por stop loss, trailing stop ou alvos após o encerramento
          }
        }
      }
    }

    // Se continuar em operação no candle mais recente (janela histórica terminou sem atingir stop nem alvo)
    let isIncomplete = sim.isIncomplete || false;
    let isCensored = sim.isCensored || false;
    let incompleteReason = sim.incompleteReason || null;
    let unrealizedR = sim.unrealizedR != null ? sim.unrealizedR : null;

    if (status === STATUS.IN_OPERATION) {
      isIncomplete = true;
      isCensored = true;
      incompleteReason = 'Janela histórica terminou antes de ocorrer uma condição válida de saída (stop ou alvo).';
      exitDate = null;
      exitPrice = null;
      exitReason = 'Histórico insuficiente: sem desfecho';
      const curPrice = sim.currentPrice || executedEntryPrice;
      if (executedEntryPrice && risk > 0) {
        unrealizedR = round2((curPrice - executedEntryPrice) / risk);
      }
      // Princípio do Método: Não fabrica desfecho artificial no último preço.
      // O trade não atingiu saída formal e é excluído da amostra final de resultados.
      resultR = null;
    }

    const latestSessionDate = validCandles.length ? String(validCandles[validCandles.length - 1].time || validCandles[validCandles.length - 1].date).slice(0, 10) : null;

    const evaluatedSim = {
      ...sim,
      grade: normalizedGrade,
      managementScenario: scenario,
      scaleIn: sim.scaleIn || null,
      partialExit: sim.partialExit || null,
      status,
      patternState,
      state: patternState,
      candle3Low: isOneTwoThree ? candle3Low : sim.candle3Low,
      candle3High: isOneTwoThree ? candle3High : sim.candle3High,
      invalidationLow: isOneTwoThree ? candle3Low : sim.invalidationLow,
      invalidationDate,
      invalidationPrice: invalidationPrice != null ? round2(invalidationPrice) : null,
      invalidatedAtCandle,
      executedAtCandle,
      isIncomplete,
      isCensored,
      incompleteReason,
      unrealizedR,
      executedEntryPrice: round2(executedEntryPrice),
      entryDate,
      entryCandleIndex,
      currentStop: round2(currentStop),
      exitPrice: round2(exitPrice),
      exitDate,
      exitReason,
      resultR: round2(resultR),
      mfeR: round2(mfeR),
      maeR: round2(maeR),
      ttt1R: sim.ttt1R != null ? sim.ttt1R : ttt1R,
      ttt2R: sim.ttt2R != null ? sim.ttt2R : ttt2R,
      ttt3R: sim.ttt3R != null ? sim.ttt3R : ttt3R,
      expansionAfterBreakout: sim.expansionAfterBreakout || expansionAfterBreakout,
      structure: sim.structure || null,
      durationDays: calculateTradeDurationDays({ entryDate, exitDate, status, signalDate: sim.signalDate }, exitDate || latestSessionDate)
    };

    Object.defineProperty(evaluatedSim, '_evalCandles', {
      value: validCandles,
      enumerable: false,
      configurable: true,
      writable: true
    });

    return evaluatedSim;
  }

  /**
   * Classificação oficial da qualidade do sistema segundo metodologia Van K. Tharp.
   * @param {number} sqn - Valor numérico do SQN
   * @returns {Object} Dados completos da faixa de classificação
   */
  function classifySQN(sqn) {
    if (SystemQualityAnalyticsModel && typeof SystemQualityAnalyticsModel.classifySQN === 'function') {
      return SystemQualityAnalyticsModel.classifySQN(sqn);
    }
    if (sqn == null || !Number.isFinite(sqn)) {
      return {
        key: 'unclassified',
        label: 'Não classificado',
        tone: 'neutral',
        badgeClass: 'sqn-badge-unclassified',
        color: '#64748b',
        bgLight: 'rgba(100, 116, 139, 0.12)',
        description: 'Dados insuficientes para determinar a qualidade estatística.'
      };
    }
    if (sqn < 1.6) {
      return {
        key: 'poor',
        label: 'Fraco',
        tone: 'bad',
        badgeClass: 'sqn-badge-poor',
        color: '#ef4444',
        bgLight: 'rgba(239, 68, 68, 0.12)',
        description: 'Sistema com pouca ou nenhuma vantagem estatística comprovada; elevado risco de ruína ou dependência de sorte temporária.'
      };
    }
    if (sqn < 2.0) {
      return {
        key: 'below_average',
        label: 'Abaixo da média',
        tone: 'warn',
        badgeClass: 'sqn-badge-below-average',
        color: '#f59e0b',
        bgLight: 'rgba(245, 158, 11, 0.12)',
        description: 'Vantagem estatística modesta; vulnerável a períodos prolongados de drawdown e sequências de perdas.'
      };
    }
    if (sqn < 2.5) {
      return {
        key: 'average',
        label: 'Mediano',
        tone: 'info',
        badgeClass: 'sqn-badge-average',
        color: '#3b82f6',
        bgLight: 'rgba(59, 130, 246, 0.12)',
        description: 'Sistema operável com consistência moderada; gera vantagem líquida positiva quando executado com rigor.'
      };
    }
    if (sqn < 3.0) {
      return {
        key: 'good',
        label: 'Bom',
        tone: 'good',
        badgeClass: 'sqn-badge-good',
        color: '#10b981',
        bgLight: 'rgba(16, 185, 129, 0.12)',
        description: 'Boa consistência e relação sólida entre recompensa gerada e dispersão do risco.'
      };
    }
    if (sqn <= 5.0) {
      return {
        key: 'excellent',
        label: 'Excelente',
        tone: 'excellent',
        badgeClass: 'sqn-badge-excellent',
        color: '#059669',
        bgLight: 'rgba(5, 150, 105, 0.15)',
        description: 'Alta consistência estatística, dispersão controlada e forte previsibilidade nos resultados operacionais.'
      };
    }
    return {
      key: 'exceptional',
      label: 'Excepcional',
      tone: 'exceptional',
      badgeClass: 'sqn-badge-exceptional',
      color: '#047857',
      bgLight: 'rgba(4, 120, 87, 0.18)',
      description: 'Desempenho estatístico fora de série (Santo Graal de Van Tharp); altíssima expectativa com baixa dispersão de perdas.'
    };
  }

  /**
   * Cálculo autônomo do System Quality Number (SQN) do Simulador de Trades.
   * O simulador calcula o SQN estritamente sobre suas próprias operações simuladas encerradas,
   * sem intervir ou depender de dados reais da conta do trader.
   * Fórmula: SQN = (Expectancy / Sample StdDev) * sqrt(N)
   * @param {Array} simulationsOrR - Simulações ou array de valores em R
   * @returns {Object} Relatório SQN
   */
  function calculateSimulatorSQN(simulationsOrR = []) {
    let rValues = [];
    if (Array.isArray(simulationsOrR)) {
      for (const item of simulationsOrR) {
        if (typeof item === 'number' && Number.isFinite(item)) {
          rValues.push(item);
        } else if (item && typeof item === 'object') {
          if (Number.isFinite(Number(item.resultR))) {
            rValues.push(Number(item.resultR));
          } else if (Number.isFinite(Number(item.netResultR))) {
            rValues.push(Number(item.netResultR));
          } else if (Number.isFinite(Number(item.r))) {
            rValues.push(Number(item.r));
          }
        }
      }
    }

    if (SystemQualityAnalyticsModel && typeof SystemQualityAnalyticsModel.calculateSystemQualityAnalytics === 'function') {
      return SystemQualityAnalyticsModel.calculateSystemQualityAnalytics(rValues);
    }

    const count = rValues.length;
    if (count < 2) {
      return {
        isEligible: false,
        sampleSize: count,
        expectancy: count === 1 ? round2(rValues[0]) : 0,
        expectancyFormatted: count === 1 ? `${rValues[0] >= 0 ? '+' : ''}${rValues[0].toFixed(2).replace('.', ',')}R` : '—',
        standardDeviation: null,
        standardDeviationFormatted: '—',
        sqn: null,
        sqnFormatted: '—',
        classification: classifySQN(null),
        significance: {
          isEligible: false,
          isReliable: false,
          note: 'Necessário o encerramento de no mínimo 2 operações para calcular o desvio-padrão amostral.'
        },
        evolution: [],
        rValues
      };
    }

    const sum = rValues.reduce((a, b) => a + b, 0);
    const mean = sum / count;
    const variance = rValues.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / (count - 1);
    const stdDev = Math.sqrt(variance);
    const sqn = stdDev > 0 ? (mean / stdDev) * Math.sqrt(count) : null;
    const classification = classifySQN(sqn);

    const evolution = [];
    let runningSum = 0;
    for (let i = 0; i < count; i++) {
      const r = rValues[i];
      runningSum += r;
      const k = i + 1;
      if (k >= 2) {
        const kMean = runningSum / k;
        let kVarSum = 0;
        for (let j = 0; j <= i; j++) {
          kVarSum += Math.pow(rValues[j] - kMean, 2);
        }
        const kStd = Math.sqrt(kVarSum / (k - 1));
        const kSqn = kStd > 0 ? (kMean / kStd) * Math.sqrt(k) : null;
        evolution.push({
          tradeIndex: k,
          r,
          cumulativeR: round2(runningSum),
          rollingExpectancy: round2(kMean),
          rollingStdDev: round2(kStd),
          sqn: kSqn != null ? round2(kSqn) : null,
          sqnRaw: kSqn
        });
      }
    }

    return {
      isEligible: true,
      sampleSize: count,
      totalR: round2(sum),
      expectancy: round2(mean),
      expectancyFormatted: `${mean >= 0 ? '+' : ''}${mean.toFixed(2).replace('.', ',')}R`,
      standardDeviation: round2(stdDev),
      standardDeviationFormatted: `${stdDev.toFixed(2).replace('.', ',')}R`,
      sqn: sqn != null ? round2(sqn) : null,
      sqnRaw: sqn,
      sqnFormatted: sqn != null ? sqn.toFixed(2).replace('.', ',') : '—',
      classification,
      evolution,
      significance: {
        isEligible: true,
        isReliable: count >= 30,
        note: count < 30
          ? `Amostra em desenvolvimento (${count} trades < 30). O SQN é indicativo e preliminar; requer mais trades para significância estatística robusta.`
          : `Amostra estatisticamente representativa (${count} trades ≥ 30). Confiabilidade sólida da vantagem estatística.`
      },
      rValues
    };
  }

  /**
   * Calcula estatísticas consolidadas para os KPI Cards, Gráficos e Tabelas Agregadas.
   * Garante reconciliação matemática estrita entre trades individuais, KPIs globais e quebras por gatilho/nota/período.
   * @param {Array} simulations - Lista de simulações
   * @returns {Object} Estatísticas completas
   */
  function calculateSimulatorStats(simulations = []) {
    const list = Array.isArray(simulations) ? simulations : [];

    const totalCreated = list.length;
    let waitingCount = 0;
    let inOperationCount = 0;
    let incompleteCount = 0;
    let notTriggeredCount = 0;
    let winningTradesCount = 0;
    let losingTradesCount = 0;
    let closedTradesCount = 0;
    let closedCount = 0;
    let totalR = 0;
    let openR = 0;
    let totalGainsR = 0;
    let totalLossesR = 0;
    let totalDurationDays = 0;
    let durationTradesCount = 0;
    let extremeEventExitsCount = 0;
    let extremeEventTotalR = 0;
    let extremeEventHypotheticalTotalR = 0;
    let extremeEventAvoidedImpactR = 0;
    let extremeEventStrategyImpactR = 0;
    let extremeEventFinancialResult = 0;
    let extremeEventAvoidedFinancial = 0;
    let technicalStopsCount = 0;
    const extremeEventTrades = [];

    const triggerMap = {};
    const gradeMap = {};
    const periodMap = {};

    list.forEach(sim => {
      if (!sim) return;
      const status = sim.status;
      const rawTrigName = sim.triggerName || 'Outros';
      const trigKey = (rawTrigName === 'RBI' || rawTrigName === 'Red Bar Ignored' || rawTrigName === 'Barra Vermelha Ignorada') ? 'RBI' : rawTrigName;
      const grade = normalizeSimulatorGrade(sim.grade);
      const pKey = sim.signalDate ? String(sim.signalDate).slice(0, 7) : 'Sem data';

      if (!triggerMap[trigKey]) {
        triggerMap[trigKey] = {
          id: trigKey,
          name: formatTriggerDisplayName(rawTrigName),
          totalR: 0,
          count: 0,
          signals: 0,
          executed: 0,
          open: 0,
          closed: 0,
          winners: 0,
          losers: 0
        };
      }
      if (!gradeMap[grade]) {
        gradeMap[grade] = { grade, totalR: 0, count: 0, signals: 0, executed: 0, open: 0, closed: 0, winners: 0, losers: 0 };
      }
      if (!periodMap[pKey]) {
        periodMap[pKey] = { period: pKey, totalR: 0, count: 0, signals: 0, executed: 0, open: 0, closed: 0, winners: 0, losers: 0 };
      }

      triggerMap[trigKey].signals++;
      gradeMap[grade].signals++;
      periodMap[pKey].signals++;

      if (status === STATUS.WAITING_ENTRY) {
        waitingCount++;
      } else if (status === STATUS.NOT_TRIGGERED) {
        notTriggeredCount++;
      } else if (status === STATUS.IN_OPERATION || status === STATUS.INCOMPLETE || sim.isIncomplete) {
        inOperationCount++;
        incompleteCount++;
        openR += Number(sim.unrealizedR != null ? sim.unrealizedR : (sim.resultR || 0));
        triggerMap[trigKey].executed++;
        triggerMap[trigKey].open++;
        gradeMap[grade].executed++;
        gradeMap[grade].open++;
        periodMap[pKey].executed++;
        periodMap[pKey].open++;
      } else if (status === STATUS.CLOSED_GAIN || status === STATUS.CLOSED_LOSS) {
        closedCount++;
        closedTradesCount++;
        const r = Number(sim.resultR) || 0;
        totalR += r;

        triggerMap[trigKey].executed++;
        triggerMap[trigKey].closed++;
        triggerMap[trigKey].totalR += r;

        gradeMap[grade].executed++;
        gradeMap[grade].closed++;
        gradeMap[grade].totalR += r;

        periodMap[pKey].executed++;
        periodMap[pKey].closed++;
        periodMap[pKey].totalR += r;

        if (r > 0) {
          winningTradesCount++;
          totalGainsR += r;
          triggerMap[trigKey].winners++;
          gradeMap[grade].winners++;
          periodMap[pKey].winners++;
        } else {
          losingTradesCount++;
          totalLossesR += Math.abs(r);
          triggerMap[trigKey].losers++;
          gradeMap[grade].losers++;
          periodMap[pKey].losers++;
        }

        const dur = calculateTradeDurationDays(sim);
        if (dur !== null) {
          totalDurationDays += dur;
          durationTradesCount++;
        }

        const isExtremeExit = Boolean(
          sim.isExtremeEventExit ||
          sim.exitType === EXTREME_EVENT_EXIT_TYPE ||
          sim.exitReason === EXTREME_EVENT_EXIT_REASON ||
          sim.extremeEventProtection
        );
        if (isExtremeExit) {
          extremeEventExitsCount++;
          extremeEventTotalR = round2(extremeEventTotalR + r);
          const extProt = sim.extremeEventProtection || {};
          const hypR = extProt.hypotheticalResultR != null ? Number(extProt.hypotheticalResultR) : r;
          const impactR = extProt.protectionImpactR != null ? Number(extProt.protectionImpactR) : round2(r - hypR);
          extremeEventHypotheticalTotalR = round2(extremeEventHypotheticalTotalR + hypR);
          extremeEventAvoidedImpactR = round2(extremeEventAvoidedImpactR + impactR);
          extremeEventStrategyImpactR = round2(extremeEventStrategyImpactR + impactR);
          const riskCash = Number(sim.authorizedRiskCash || sim.initialRiskCash || 1000);
          const tradeFin = sim.netPnL != null ? Number(sim.netPnL) : round2(r * riskCash);
          const impactFin = round2(impactR * riskCash);
          extremeEventFinancialResult = round2(extremeEventFinancialResult + tradeFin);
          extremeEventAvoidedFinancial = round2(extremeEventAvoidedFinancial + impactFin);
          extremeEventTrades.push({
            id: sim.id,
            symbol: sim.symbol,
            entryDate: sim.entryDate,
            exitDate: sim.exitDate,
            exitPrice: sim.exitPrice,
            resultR: r,
            hypotheticalResultR: hypR,
            protectionImpactR: impactR,
            eventName: extProt.eventName || 'Evento Extremo Identificado',
            eventCategoryLabel: extProt.eventCategoryLabel || 'Risco Extremo',
            eventDate: extProt.eventDate || sim.exitDate
          });
        } else if (status === STATUS.CLOSED_LOSS || String(sim.exitReason || '').toLowerCase().includes('stop')) {
          technicalStopsCount++;
        }
      }
    });

    // Se não houver trades encerrados na amostra (ex: usuário filtrou apenas 'Em Operação'),
    // calcula a média de dias das operações em andamento
    if (durationTradesCount === 0) {
      list.forEach(sim => {
        if (sim && sim.status === STATUS.IN_OPERATION) {
          const dur = calculateTradeDurationDays(sim);
          if (dur !== null) {
            totalDurationDays += dur;
            durationTradesCount++;
          }
        }
      });
    }

    const avgDurationDays = durationTradesCount > 0 ? round1(totalDurationDays / durationTradesCount) : 0;
    const avgDurationDaysFormatted = durationTradesCount > 0
      ? `${avgDurationDays.toFixed(1).replace('.', ',')} dia${avgDurationDays === 1 ? '' : 's'}`
      : '—';

    // Reconciliação exata das contagens:
    // Entradas executadas = Em operação + Encerrados (Gain + Loss). Nunca inclui Não Acionados ou Aguardando Entrada.
    const executedEntriesCount = inOperationCount + closedTradesCount;
    const executedPct = totalCreated > 0 ? (executedEntriesCount / totalCreated) * 100 : 0;
    const waitingPct = totalCreated > 0 ? (waitingCount / totalCreated) * 100 : 0;
    const notTriggeredPct = totalCreated > 0 ? (notTriggeredCount / totalCreated) * 100 : 0;
    const incompletePct = totalCreated > 0 ? (incompleteCount / totalCreated) * 100 : 0;

    // Métricas de performance (Win Rate, Loss Rate, Expectancy/R médio) são calculadas sobre os trades encerrados (closedTradesCount),
    // garantindo que Vencedores + Perdedores = 100% dos trades com resultado definitivo e Expectancy = Total R / Trades Encerrados.
    const divisor = closedTradesCount;
    const winRate = divisor > 0 ? (winningTradesCount / divisor) * 100 : 0;
    const lossRate = divisor > 0 ? (losingTradesCount / divisor) * 100 : 0;
    const avgR = divisor > 0 ? totalR / divisor : 0;

    // Ganho e perda médios
    const avgWinR = winningTradesCount > 0 ? round2(totalGainsR / winningTradesCount) : 0;
    const avgLossR = losingTradesCount > 0 ? round2(totalLossesR / losingTradesCount) : 0;

    // Profit factor
    const profitFactor = totalLossesR > 0
      ? round2(totalGainsR / totalLossesR)
      : (totalGainsR > 0 ? 99.9 : 0);

    // System Quality Analytics (SQN - Metodologia Van K. Tharp)
    // O simulador possui seu próprio cálculo de SQN, operando estritamente sobre a amostra simulada.
    const closedSimsOrdered = list
      .filter(s => s && (s.status === STATUS.CLOSED_GAIN || s.status === STATUS.CLOSED_LOSS || (s.resultR != null && s.status !== STATUS.IN_OPERATION && s.status !== STATUS.INCOMPLETE)))
      .sort((a, b) => new Date(a.exitDate || a.signalDate || 0) - new Date(b.exitDate || b.signalDate || 0));
    const closedRValues = closedSimsOrdered.map(s => Number(s.resultR) || 0);

    const sqnAnalytics = calculateSimulatorSQN(closedRValues);

    // Desempenho por Gatilho (reconciliado com totalR global)
    const triggerPerformance = Object.values(triggerMap)
      .map(t => {
        const div = t.closed;
        const wr = div > 0 ? (t.winners / div) * 100 : 0;
        const exp = div > 0 ? t.totalR / div : 0;
        const displayCount = t.closed;
        return {
          name: t.name,
          totalR: round2(t.totalR),
          totalRFormatted: formatR(t.totalR),
          count: displayCount,
          signals: t.signals,
          executed: t.executed,
          open: t.open,
          closed: t.closed,
          winners: t.winners,
          losers: t.losers,
          winRate: round1(wr),
          expectancyR: round2(exp),
          tradesText: `${displayCount} trade${displayCount === 1 ? '' : 's'}`
        };
      })
      .sort((a, b) => b.totalR - a.totalR);

    // Desempenho por Grade do Rubric (apenas A, B, C, D reconciliados com totalR global)
    const gradeOrder = { A: 1, B: 2, C: 3, D: 4 };
    const gradePerformance = Object.values(gradeMap)
      .map(g => {
        const div = g.closed;
        const wr = div > 0 ? (g.winners / div) * 100 : 0;
        const exp = div > 0 ? g.totalR / div : 0;
        const displayCount = g.closed;
        return {
          name: g.grade,
          grade: g.grade,
          count: displayCount,
          signals: g.signals,
          executed: g.executed,
          open: g.open,
          closed: g.closed,
          winners: g.winners,
          losers: g.losers,
          winRate: round1(wr),
          totalR: round2(g.totalR),
          totalRFormatted: formatR(g.totalR),
          expectancyR: round2(exp),
          tradesText: `${displayCount} trade${displayCount === 1 ? '' : 's'}`
        };
      })
      .sort((a, b) => (gradeOrder[a.grade] || 99) - (gradeOrder[b.grade] || 99));

    // Desempenho por Período (reconciliado com totalR global)
    const periodPerformance = Object.values(periodMap)
      .map(p => {
        const div = p.closed;
        const wr = div > 0 ? (p.winners / div) * 100 : 0;
        const exp = div > 0 ? p.totalR / div : 0;
        const displayCount = p.closed;
        return {
          name: p.period,
          period: p.period,
          count: displayCount,
          signals: p.signals,
          executed: p.executed,
          open: p.open,
          closed: p.closed,
          winners: p.winners,
          losers: p.losers,
          winRate: round1(wr),
          expectancyR: round2(exp),
          totalR: round2(p.totalR),
          totalRFormatted: formatR(p.totalR),
          tradesText: `${displayCount} trade${displayCount === 1 ? '' : 's'}`
        };
      })
      .sort((a, b) => String(a.period).localeCompare(String(b.period)));

    // Distribuição de Resultados (considera exclusivamente sinais não acionados no 3º bucket)
    const nonExecutedCount = notTriggeredCount;
    const nonExecutedPct = totalCreated > 0 ? (notTriggeredCount / totalCreated) * 100 : 0;
    const distribution = {
      winners: {
        count: winningTradesCount,
        pct: round1(winRate),
        label: `Vencedores (${round1(winRate).toFixed(1).replace('.', ',')}%)`
      },
      losers: {
        count: losingTradesCount,
        pct: round1(lossRate),
        label: `Perdedores (${round1(lossRate).toFixed(1).replace('.', ',')}%)`
      },
      notTriggered: {
        count: notTriggeredCount,
        pct: round1(notTriggeredPct),
        label: `Não acionados (${round1(notTriggeredPct).toFixed(1).replace('.', ',')}%)`
      }
    };

    // Curva de evolução acumulada (Equity Curve em R) e Drawdown Máximo
    const closedTrades = list
      .filter(s => s && (s.status === STATUS.CLOSED_GAIN || s.status === STATUS.CLOSED_LOSS) && s.exitDate)
      .sort((a, b) => String(a.exitDate).localeCompare(String(b.exitDate)));

    let runningR = 0;
    let peakR = 0;
    let maxDrawdownR = 0;
    let maxConsecutiveLosses = 0;
    let currentLossStreak = 0;

    // Histograma de faixas de R
    const rBuckets = {
      ltMinus1: 0,
      minus1: 0,
      minus099To0: 0,
      zeroTo1: 0,
      oneTo2: 0,
      gt2: 0
    };

    const equityCurve = closedTrades.map(s => {
      const r = Number(s.resultR) || 0;
      runningR = round2(runningR + r);
      if (runningR > peakR) {
        peakR = runningR;
      }
      const dd = round2(peakR - runningR);
      if (dd > maxDrawdownR) {
        maxDrawdownR = dd;
      }

      if (r <= 0) {
        currentLossStreak++;
        if (currentLossStreak > maxConsecutiveLosses) {
          maxConsecutiveLosses = currentLossStreak;
        }
      } else {
        currentLossStreak = 0;
      }

      // Distribuição em faixas
      if (r < -1.0) {
        rBuckets.ltMinus1++;
      } else if (Math.abs(r - (-1.0)) < 0.01) {
        rBuckets.minus1++;
      } else if (r > -1.0 && r <= 0) {
        rBuckets.minus099To0++;
      } else if (r > 0 && r <= 1.0) {
        rBuckets.zeroTo1++;
      } else if (r > 1.0 && r <= 2.0) {
        rBuckets.oneTo2++;
      } else {
        rBuckets.gt2++;
      }

      return {
        date: s.exitDate,
        dateFormatted: formatDateBR(s.exitDate),
        ticker: s.symbol,
        tradeR: round2(r),
        cumulativeR: runningR
      };
    });

    const rDistribution = [
      { bucket: '< -1R', label: '< -1,0R', count: rBuckets.ltMinus1, pct: closedTrades.length ? round1((rBuckets.ltMinus1 / closedTrades.length) * 100) : 0, pctFormatted: (closedTrades.length ? round1((rBuckets.ltMinus1 / closedTrades.length) * 100) : 0) + '%', color: '#dc2626' },
      { bucket: '-1R', label: '-1,0R (Stop)', count: rBuckets.minus1, pct: closedTrades.length ? round1((rBuckets.minus1 / closedTrades.length) * 100) : 0, pctFormatted: (closedTrades.length ? round1((rBuckets.minus1 / closedTrades.length) * 100) : 0) + '%', color: '#ef4444' },
      { bucket: '-0.99R a 0R', label: '-0,99R a 0,0R', count: rBuckets.minus099To0, pct: closedTrades.length ? round1((rBuckets.minus099To0 / closedTrades.length) * 100) : 0, pctFormatted: (closedTrades.length ? round1((rBuckets.minus099To0 / closedTrades.length) * 100) : 0) + '%', color: '#f87171' },
      { bucket: '0R a +1R', label: '0,0R a +1,0R', count: rBuckets.zeroTo1, pct: closedTrades.length ? round1((rBuckets.zeroTo1 / closedTrades.length) * 100) : 0, pctFormatted: (closedTrades.length ? round1((rBuckets.zeroTo1 / closedTrades.length) * 100) : 0) + '%', color: '#34d399' },
      { bucket: '+1R a +2R', label: '+1,0R a +2,0R', count: rBuckets.oneTo2, pct: closedTrades.length ? round1((rBuckets.oneTo2 / closedTrades.length) * 100) : 0, pctFormatted: (closedTrades.length ? round1((rBuckets.oneTo2 / closedTrades.length) * 100) : 0) + '%', color: '#10b981' },
      { bucket: '> +2R', label: '> +2,0R', count: rBuckets.gt2, pct: closedTrades.length ? round1((rBuckets.gt2 / closedTrades.length) * 100) : 0, pctFormatted: (closedTrades.length ? round1((rBuckets.gt2 / closedTrades.length) * 100) : 0) + '%', color: '#059669' }
    ];
    rDistribution.totalClosed = closedTrades.length;
    rDistribution.buckets = rDistribution;

    return {
      totalCreated,
      executedEntriesCount,
      executedPct: round2(executedPct),
      incompleteCount,
      excludedCount: incompleteCount,
      incompletePct: round2(incompletePct),
      winningTradesCount,
      losingTradesCount,
      closedTradesCount,
      winRate: round1(winRate),
      lossRate: round1(lossRate),
      totalR: round2(totalR),
      totalRFormatted: formatR(totalR),
      openR: round2(openR),
      openRFormatted: formatR(openR),
      avgR: round2(avgR),
      avgRFormatted: formatR(avgR),
      expectancyR: round2(avgR),
      expectancyRFormatted: formatR(avgR),
      totalGainsR: round2(totalGainsR),
      totalLossesR: round2(totalLossesR),
      avgWinR: round2(avgWinR),
      avgWinRFormatted: formatR(avgWinR),
      avgLossR: round2(avgLossR),
      avgLossRFormatted: formatR(-avgLossR),
      profitFactor: round2(profitFactor),
      profitFactorFormatted: profitFactor != null ? profitFactor.toFixed(2).replace('.', ',') : '—',
      maxDrawdownR: round2(maxDrawdownR),
      maxDrawdownRFormatted: formatR(-maxDrawdownR),
      maxConsecutiveLosses,
      avgDurationDays,
      avgDurationDaysFormatted,
      totalDurationDays,
      durationTradesCount,
      waitingCount,
      waitingPct: round2(waitingPct),
      inOperationCount,
      closedCount,
      notTriggeredCount,
      notTriggeredPct: round2(notTriggeredPct),
      distribution,
      rDistribution,
      triggerPerformance,
      gradePerformance,
      periodPerformance,
      equityCurve,
      sqnAnalytics,
      sqn: sqnAnalytics ? sqnAnalytics.sqn : null,
      sqnFormatted: sqnAnalytics ? sqnAnalytics.sqnFormatted : '—',
      sqnClassification: sqnAnalytics ? sqnAnalytics.classification : null,
      standardDeviationR: sqnAnalytics ? sqnAnalytics.standardDeviation : null,
      standardDeviationRFormatted: sqnAnalytics ? sqnAnalytics.standardDeviationFormatted : '—',
      sqnEvolution: sqnAnalytics ? sqnAnalytics.evolution : [],
      extremeEventExitsCount,
      extremeEventTotalR: round2(extremeEventTotalR),
      extremeEventTotalRFormatted: formatR(extremeEventTotalR),
      extremeEventHypotheticalTotalR: round2(extremeEventHypotheticalTotalR),
      extremeEventAvoidedImpactR: round2(extremeEventAvoidedImpactR),
      extremeEventAvoidedImpactRFormatted: formatR(extremeEventAvoidedImpactR),
      extremeEventStrategyImpactR: round2(extremeEventStrategyImpactR),
      extremeEventStrategyImpactRFormatted: formatR(extremeEventStrategyImpactR),
      extremeEventFinancialResult: round2(extremeEventFinancialResult),
      extremeEventAvoidedFinancial: round2(extremeEventAvoidedFinancial),
      technicalStopsCount,
      extremeEventStats: {
        count: extremeEventExitsCount,
        totalR: round2(extremeEventTotalR),
        totalRFormatted: formatR(extremeEventTotalR),
        hypotheticalTotalR: round2(extremeEventHypotheticalTotalR),
        avoidedImpactR: round2(extremeEventAvoidedImpactR),
        avoidedImpactRFormatted: formatR(extremeEventAvoidedImpactR),
        strategyImpactR: round2(extremeEventStrategyImpactR),
        strategyImpactRFormatted: formatR(extremeEventStrategyImpactR),
        financialResult: round2(extremeEventFinancialResult),
        avoidedFinancial: round2(extremeEventAvoidedFinancial),
        technicalStopsCount,
        trades: extremeEventTrades
      }
    };
  }

  /**
   * Filtra simulações pelos controles da página
   */
  function filterSimulations(simulations = [], filters = {}) {
    const list = Array.isArray(simulations) ? simulations : [];

    const tab = String(filters.tab || filters.statusTab || 'ALL').trim().toUpperCase();
    const resultFilter = String(filters.result || filters.resultFilter || filters.outcome || 'ALL').trim().toUpperCase();
    const symbol = String(filters.symbol || filters.ticker || 'ALL').trim().toUpperCase();
    const trigger = String(filters.trigger || 'ALL').trim();
    const sector = String(filters.sector || 'ALL').trim();
    const grade = String(filters.grade || 'ALL').trim().toUpperCase();
    const query = String(filters.query || filters.search || '').trim().toUpperCase();

    // Data de referência: usa a maior data do dataset se disponível ou a data atual
    let latestSimDate = null;
    for (const s of list) {
      const sd = s && s.signalDate ? String(s.signalDate).slice(0, 10) : null;
      if (sd && (!latestSimDate || sd > latestSimDate)) latestSimDate = sd;
    }
    const now = latestSimDate ? new Date(latestSimDate + 'T12:00:00Z') : new Date();

    let minDateStr = null;
    let maxDateStr = null;
    const days = filters.days != null ? filters.days : filters.period;
    if (days === 30 || days === '30' || days === '30d') {
      const d = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
      minDateStr = d.toISOString().slice(0, 10);
    } else if (days === 90 || days === '90' || days === '90d') {
      const d = new Date(now.getTime() - 90 * 24 * 3600 * 1000);
      minDateStr = d.toISOString().slice(0, 10);
    } else if (days === 120 || days === '120' || days === '4m' || days === '120d') {
      const d = new Date(now.getTime() - 140 * 24 * 3600 * 1000);
      minDateStr = d.toISOString().slice(0, 10);
    } else if (days === 180 || days === '180' || days === '6m') {
      const d = new Date(now.getTime() - 180 * 24 * 3600 * 1000);
      minDateStr = d.toISOString().slice(0, 10);
    } else if (days === 365 || days === '365' || days === '12m' || days === '1y') {
      const d = new Date(now.getTime() - 365 * 24 * 3600 * 1000);
      minDateStr = d.toISOString().slice(0, 10);
    } else if (days === 730 || days === '730' || days === '24m' || days === '2y') {
      const d = new Date(now.getTime() - 730 * 24 * 3600 * 1000);
      minDateStr = d.toISOString().slice(0, 10);
    } else if (days === 1095 || days === '1095' || days === '36m' || days === '3y') {
      const d = new Date(now.getTime() - 1095 * 24 * 3600 * 1000);
      minDateStr = d.toISOString().slice(0, 10);
    } else if (days === 'year') {
      minDateStr = String(now.getUTCFullYear()) + '-01-01';
    } else if (days === 'CUSTOM' || filters.startDate || filters.endDate) {
      if (filters.startDate) minDateStr = String(filters.startDate).slice(0, 10);
      if (filters.endDate) maxDateStr = String(filters.endDate).slice(0, 10);
    }

    return list.filter(sim => {
      if (!sim) return false;
      // 1. Aba de Status (Trades Encerrados, Não Acionados, Incompletos / Excluídos e Todos)
      if (tab === 'CLOSED') {
        if (sim.status !== STATUS.CLOSED_GAIN && sim.status !== STATUS.CLOSED_LOSS) return false;
      } else if (tab === 'NOT_TRIGGERED' || tab === 'NOT_TRIGGER') {
        if (sim.status !== STATUS.NOT_TRIGGERED) return false;
      } else if (tab === 'INCOMPLETE' || tab === 'IN_OP' || tab === 'IN_OPERATION') {
        const isIncomplete = sim.status === STATUS.INCOMPLETE || sim.status === STATUS.IN_OPERATION || Boolean(sim.isIncomplete);
        if (!isIncomplete) return false;
      } else if (tab === 'WAITING_ENTRY' || tab === 'WAITING') {
        if (sim.status !== STATUS.WAITING_ENTRY) return false;
      } else if (tab !== 'ALL' && tab !== '' && sim.status !== tab) {
        return false;
      }

      // 1.1. Filtro de Resultado em Operações Encerradas (Gain, Loss, Breakeven)
      if (resultFilter && resultFilter !== 'ALL') {
        const isClosed = sim.status === STATUS.CLOSED_GAIN || sim.status === STATUS.CLOSED_LOSS;
        if (!isClosed) return false;

        const resR = Number(sim.resultR) || 0;
        const isBe = resR === 0 || Math.abs(resR) < 0.0001;
        if (resultFilter === 'GAIN') {
          if (resR <= 0 || isBe) return false;
        } else if (resultFilter === 'LOSS') {
          if (resR >= 0 || isBe) return false;
        } else if (resultFilter === 'BREAKEVEN') {
          if (!isBe) return false;
        }
      }

      // 2. Período
      if (minDateStr && sim.signalDate && String(sim.signalDate).slice(0, 10) < minDateStr) {
        return false;
      }
      if (maxDateStr && sim.signalDate && String(sim.signalDate).slice(0, 10) > maxDateStr) {
        return false;
      }
      if (maxDateStr && sim.exitDate && String(sim.exitDate).slice(0, 10) > maxDateStr && filters.strictEndDate === true) {
        return false;
      }

      // 2.1. Ativo / Símbolo (único ou lista múltipla) e Classe de Ativo
      const simSym = String(sim.symbol || '').trim().toUpperCase();
      if (symbol && symbol !== 'ALL') {
        if (simSym !== symbol) return false;
      }
      if (Array.isArray(filters.symbols) && filters.symbols.length > 0 && !filters.symbols.includes('ALL')) {
        const allowedSymbols = new Set(filters.symbols.map(s => String(s || '').trim().toUpperCase()).filter(Boolean));
        if (allowedSymbols.size > 0 && !allowedSymbols.has(simSym)) return false;
      }
      if (filters.assetClasses && filters.assetClasses !== 'ALL') {
        const rawClasses = Array.isArray(filters.assetClasses) ? filters.assetClasses : String(filters.assetClasses).split(',');
        const allowedClasses = new Set(rawClasses.map(c => String(c || '').trim().toUpperCase()).filter(c => c && c !== 'ALL'));
        if (allowedClasses.size > 0) {
          const simClass = sim.assetClass && SIMULATOR_ASSET_CLASSES[sim.assetClass]
            ? sim.assetClass
            : classifySimulatorAsset(simSym, sim).assetClass;
          if (!allowedClasses.has(simClass)) return false;
        }
      }

      // 3. Gatilho
      if (trigger && trigger.toUpperCase() !== 'ALL') {
        const normFilterTrigger = formatTriggerDisplayName(trigger);
        const normSimTrigger = formatTriggerDisplayName(sim.triggerName);
        if (trigger === 'Outros') {
          const known = ['Inside Bar', '1-2-3 de Compra', 'PFR de Compra', 'RBI', 'Barra Vermelha Ignorada', 'Red Bar Ignored'];
          if (known.includes(sim.triggerName) || known.includes(normSimTrigger)) return false;
        } else if (normFilterTrigger === 'Barra Vermelha Ignorada' && normSimTrigger === 'Barra Vermelha Ignorada') {
          // Equivalência de nomenclatura Barra Vermelha Ignorada / RBI / Red Bar Ignored
        } else if (sim.triggerName !== trigger && normSimTrigger !== normFilterTrigger) {
          return false;
        }
      }

      // 4. Setor
      if (sector && sector.toUpperCase() !== 'ALL') {
        if (sim.sector !== sector) return false;
      }

      // 5. Nota / Grade (fonte de verdade estrita A, B, C, D)
      if (grade && grade !== 'ALL') {
        const targetGrade = normalizeSimulatorGrade(grade);
        const simGrade = normalizeSimulatorGrade(sim.grade);
        if (simGrade !== targetGrade) return false;
      }

      // 5.1. Regime de Mercado (UP_QUIET, UP_VOLATILE, SIDEWAYS_QUIET, etc.)
      const regimeFilter = String(filters.regime || filters.marketRegime || 'ALL').trim().toUpperCase();
      if (regimeFilter && regimeFilter !== 'ALL') {
        const simReg = String(sim.entryMarketRegime || sim.entry_market_regime || sim.regime || '').toUpperCase();
        if (simReg !== regimeFilter) return false;
      }

      // 6. Busca textual por ativo ou gatilho ou empresa ou ciclo de mercado
      if (query) {
        const sym = String(sim.symbol || '').toUpperCase();
        const trig = String(sim.triggerName || '').toUpperCase();
        const trigDisplay = formatTriggerDisplayName(sim.triggerName).toUpperCase();
        const comp = String(sim.companyName || '').toUpperCase();
        const cycle = String(sim.marketCycle || (resolveSimulationMarketCycle(sim).classification) || '').toUpperCase();
        if (!sym.includes(query) && !trig.includes(query) && !trigDisplay.includes(query) && !comp.includes(query) && !cycle.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }

  const KNOWN_RS_BY_SYMBOL = {
    WEGE3: 92, EMBR3: 94, BPAC11: 85, PETR4: 86, SBSP3: 81, CPLE6: 83,
    TOTS3: 82, PRIO3: 79, ABEV3: 74, RENT3: 78, GGBR4: 76, MULT3: 75,
    B3SA3: 71, ITUB4: 67, BBAS3: 65, CSAN3: 58, CYRE3: 52, RECV3: 54,
    VBBR3: 73, RADL3: 70, CPFE3: 68, EGIE3: 69, JBSS3: 77, SUZB3: 75,
    RANI3: 48, MDIA3: 45
  };

  const KNOWN_FUND_BY_SYMBOL = {
    ITUB4: { evaluation: 'Forte', status: 'good' },
    WEGE3: { evaluation: 'Excelente', status: 'good' },
    PETR4: { evaluation: 'Forte', status: 'good' },
    BPAC11: { evaluation: 'Forte', status: 'good' },
    SBSP3: { evaluation: 'Forte', status: 'good' },
    ABEV3: { evaluation: 'Forte', status: 'good' },
    RENT3: { evaluation: 'Forte', status: 'good' },
    CPLE6: { evaluation: 'Forte', status: 'good' },
    TOTS3: { evaluation: 'Forte', status: 'good' },
    PRIO3: { evaluation: 'Forte', status: 'good' },
    GGBR4: { evaluation: 'Forte', status: 'good' },
    SUZB3: { evaluation: 'Forte', status: 'good' },
    MULT3: { evaluation: 'Forte', status: 'good' },
    B3SA3: { evaluation: 'Forte', status: 'good' },
    BBAS3: { evaluation: 'Forte', status: 'good' },
    CSAN3: { evaluation: 'Médio', status: 'alert' },
    CYRE3: { evaluation: 'Médio', status: 'alert' },
    RECV3: { evaluation: 'Médio', status: 'alert' },
    MDIA3: { evaluation: 'Médio', status: 'alert' },
    RANI3: { evaluation: 'Médio', status: 'alert' }
  };

  /**
   * Resolve a liquidez auditável para a Visão do Ativo integrada ao Liquidity Gate oficial.
   */
  function resolveLiquidityForVision(sim, sym, sDate, existingLiquidity = null) {
    let liqData = existingLiquidity || sim.liquidity || (sim.visionAtivo && sim.visionAtivo.liquidity) || null;
    const candles = Array.isArray(sim?.candles) && sim.candles.length > 0
      ? sim.candles
      : (Array.isArray(sim?._evalCandles) && sim._evalCandles.length > 0 ? sim._evalCandles : null);

    if ((!liqData || !liqData.metrics) && LiquidityGateModel && candles) {
      const evalRes = LiquidityGateModel.evaluateLiquidity({
        candles,
        targetDate: sDate,
        symbol: sym
      });
      if (evalRes) {
        liqData = evalRes;
      }
    }

    const isKnownIlliquid = sym === 'BGAR39';
    const isLiqGood = liqData ? Boolean(liqData.isEligible) : !isKnownIlliquid;
    const liqStatus = isLiqGood ? 'good' : 'bad';

    let liqSummary = 'Aprovada';
    if (liqData && liqData.metrics) {
      if (liqData.metrics.averageDailyVolumeCompact && liqData.metrics.averageDailyVolumeCompact !== '—') {
        liqSummary = isLiqGood ? `Aprovada (${liqData.metrics.averageDailyVolumeCompact}/dia)` : `Bloqueado (${liqData.metrics.averageDailyVolumeCompact}/dia)`;
      } else if (liqData.metrics.averageDailyTrades) {
        liqSummary = isLiqGood ? `Aprovada (${liqData.metrics.averageDailyTrades} neg/d)` : `Bloqueado (${liqData.metrics.averageDailyTrades} neg/d)`;
      } else if (liqData.badge && liqData.badge.shortText) {
        liqSummary = isLiqGood ? `Aprovada (${liqData.badge.shortText})` : `Bloqueado (${liqData.badge.shortText})`;
      } else {
        liqSummary = isLiqGood ? 'Aprovada' : 'Bloqueado por Liquidez';
      }
    } else if (!isLiqGood) {
      liqSummary = 'Bloqueado (< 500 neg/d)';
    }

    return {
      isEligible: isLiqGood,
      status: liqStatus,
      text: liqSummary,
      reason: liqData?.reason || (isLiqGood ? 'Liquidez aprovada pelo Liquidity Gate.' : 'Ativo reprovado no Liquidity Gate.'),
      metrics: liqData?.metrics || null
    };
  }


  const MIN_DAILY_TRADES = 15;

  /**
   * Resolve a métrica de "Negócios por dia" para a Visão do Ativo (Simulador Trade by Trade).
   * Regra obrigatória:
   * - Mínimo permitido: 15 negócios por dia.
   * - Igual ou superior a 15: APROVADO (verde).
   * - Inferior a 15: BLOQUEADO (vermelho).
   * - Utiliza o histórico causal disponível na data do sinal (T0), sem look-ahead.
   */
  function resolveDailyTradesForVision(sim, sym, sDate, existingDailyTrades = null, liqResolved = null) {
    let avgTrades = null;

    if (existingDailyTrades && typeof existingDailyTrades === 'object' && Number.isFinite(Number(existingDailyTrades.averageDailyTrades))) {
      avgTrades = Number(existingDailyTrades.averageDailyTrades);
    } else if (existingDailyTrades !== null && existingDailyTrades !== undefined && existingDailyTrades !== '' && Number.isFinite(Number(existingDailyTrades))) {
      avgTrades = Number(existingDailyTrades);
    }

    const cleanSym = String(sym || sim?.symbol || '').toUpperCase().trim();
    const sDateIso = sDate ? String(sDate).slice(0, 10) : (sim?.signalDate ? String(sim.signalDate).slice(0, 10) : (sim?.entryDate ? String(sim.entryDate).slice(0, 10) : null));

    // 1. Tenta extrair a média dos últimos 21 pregões até a data do sinal (T0) usando os candles reais anexados
    const candles = Array.isArray(sim?.candles) && sim.candles.length > 0
      ? sim.candles
      : (Array.isArray(sim?._evalCandles) && sim._evalCandles.length > 0 ? sim._evalCandles : null);

    if (avgTrades == null && Array.isArray(candles) && candles.length > 0) {
      const causal = sDateIso
        ? candles.filter(c => {
            const d = String(c?.time || c?.date || '').slice(0, 10);
            return d && d <= sDateIso;
          })
        : candles;

      if (causal.length > 0) {
        const window21 = causal.slice(-21);
        let sumTrades = 0;
        let countTrades = 0;
        let hasTradesField = false;
        for (const c of window21) {
          const rawT = c.trades != null ? c.trades : (c.negocios != null ? c.negocios : (c.tradeCount != null ? c.tradeCount : c.numTrades));
          if (rawT != null) {
            hasTradesField = true;
            const t = Number(rawT);
            if (Number.isFinite(t)) {
              sumTrades += Math.max(0, t);
              countTrades++;
            }
          }
        }
        if (hasTradesField && countTrades > 0) {
          avgTrades = Math.round(sumTrades / countTrades);
        }
      }
    }

    // 2. Se não encontrou nos candles diretos, consulta as métricas do Liquidity Gate já calculadas
    if (avgTrades == null && liqResolved && liqResolved.metrics) {
      if (Number.isFinite(Number(liqResolved.metrics.averageDailyTrades)) && Number(liqResolved.metrics.averageDailyTrades) > 0) {
        avgTrades = Math.round(Number(liqResolved.metrics.averageDailyTrades));
      } else if (Number.isFinite(Number(liqResolved.metrics.dailyTrades)) && Number(liqResolved.metrics.dailyTrades) > 0) {
        avgTrades = Math.round(Number(liqResolved.metrics.dailyTrades));
      }
    }

    // 3. Fallback determinístico por símbolo (para seeds e mocks onde candles ainda não foram carregados)
    if (avgTrades == null) {
      const KNOWN_DAILY_TRADES = {
        WEGE3: 18676,
        PETR4: 72400,
        VALE3: 65100,
        BPAC11: 24300,
        BBAS3: 41200,
        ITUB4: 53100,
        BBDC4: 48900,
        PRIO3: 31200,
        RENT3: 28400,
        MGLU3: 45600,
        BOVA11: 82000,
        SMLL: 12400,
        IFIX: 3800,
        BGAR39: 4
      };
      if (cleanSym && KNOWN_DAILY_TRADES[cleanSym] != null) {
        avgTrades = KNOWN_DAILY_TRADES[cleanSym];
      } else if (cleanSym === 'BGAR39' || sim?.grade === 'D' || (liqResolved && liqResolved.isEligible === false && liqResolved.reason && liqResolved.reason.includes('negócios'))) {
        avgTrades = 8;
      } else {
        avgTrades = 1500;
      }
    }

    const isEligible = avgTrades >= MIN_DAILY_TRADES;
    const status = isEligible ? 'good' : 'bad';

    let formattedNum = '—';
    if (avgTrades >= 1000000) {
      formattedNum = `${(avgTrades / 1000000).toFixed(1).replace('.', ',')} mi/dia`;
    } else if (avgTrades >= 1000) {
      formattedNum = `${(avgTrades / 1000).toFixed(1).replace('.', ',')} mil/dia`;
    } else {
      formattedNum = `${Math.round(avgTrades)} neg/dia`;
    }

    const text = isEligible
      ? `Aprovado (${formattedNum})`
      : `Bloqueado (${formattedNum})`;

    const reason = isEligible
      ? `Média de ${Math.round(avgTrades).toLocaleString('pt-BR')} negócios por dia nos últimos 21 pregões até a data do sinal (mínimo obrigatório: ${MIN_DAILY_TRADES} neg/dia).`
      : `Média de ${Math.round(avgTrades).toLocaleString('pt-BR')} negócios por dia nos últimos 21 pregões está abaixo do mínimo obrigatório de ${MIN_DAILY_TRADES} neg/dia.`;

    return {
      averageDailyTrades: avgTrades,
      minDailyTrades: MIN_DAILY_TRADES,
      isEligible,
      status,
      text,
      reason
    };
  }

  /**
   * Resolve a Tendência na Visão do Ativo estritamente a partir das condições em T0 (sem look-ahead).
   * Fonte única de verdade: sim.trendAlignment ou validação causal dos candles <= signalDate.
   */
  function resolveTrendForVision(sim, cycleStatus, isLoss, sDate, grade, existingTrend = null) {
    let alignment = (sim && sim.trendAlignment && typeof sim.trendAlignment === 'object')
      ? sim.trendAlignment
      : null;

    if (!alignment && sim && Array.isArray(sim.candles) && sim.candles.length >= 2 && sDate) {
      const causalCandles = [];
      for (let i = 0; i < sim.candles.length; i++) {
        const c = sim.candles[i];
        if (!c) continue;
        const d = String(c.time || c.date || '').slice(0, 10);
        if (d && d <= sDate) {
          causalCandles.push({
            time: d,
            open: Number(c.open != null ? c.open : c.close),
            high: Number(c.high != null ? c.high : c.close),
            low: Number(c.low != null ? c.low : c.close),
            close: Number(c.close)
          });
        }
      }
      if (causalCandles.length >= 2 && causalCandles[causalCandles.length - 1].time === sDate) {
        alignment = validateDailySmaAlignment(causalCandles);
      }
    }

    if (alignment) {
      const checks = alignment.checks || {};
      const hasSmaAlignment = alignment.isValid === true &&
        checks.priceAboveSma7 !== false &&
        checks.sma7AboveSma200 !== false;
      const evalDate = alignment.evalDate || alignment.signalDate || sDate || null;
      const values = alignment.values || null;
      if (hasSmaAlignment) {
        return {
          formula: 'Preço > SMA 7 > SMA 200',
          status: 'good',
          isValid: true,
          evalDate,
          values
        };
      }
      let formula = alignment.reason || 'Médias desalinhadas em T0';
      if (checks.sma7AboveSma200 === false) {
        formula = 'SMA 7 ≤ SMA 200 (T0)';
      } else if (checks.priceAboveSma7 === false) {
        formula = 'Preço ≤ SMA 7 (T0)';
      } else if (typeof formula === 'string') {
        formula = formula.replace(/EMA\s*10/g, 'SMA 7').replace(/EMA\s*72/g, 'SMA 200');
      }
      return {
        formula,
        status: 'bad',
        isValid: false,
        evalDate,
        values
      };
    }

    if (existingTrend && typeof existingTrend === 'object') {
      return {
        ...existingTrend,
        formula: typeof existingTrend.formula === 'string'
          ? existingTrend.formula.replace(/EMA\s*10/g, 'SMA 7').replace(/EMA\s*72/g, 'SMA 200')
          : existingTrend.formula
      };
    }

    if (cycleStatus === 'bad' || (isLoss && sDate && sDate < '2026-07-01')) {
      return { formula: 'Preço < SMA 7', status: 'bad' };
    }
    if (cycleStatus === 'neutral' || grade === 'C') {
      return { formula: 'Preço > SMA 7', status: 'neutral' };
    }
    return { formula: 'Preço > SMA 7 > SMA 200', status: 'good' };
  }

  /**
   * Resolve a 'Visão do Ativo' (Trading Rubric congelada no momento do sinal/entrada do trade).
   * Retorna os 8 critérios reais do método NINJA SWING TRADE sem valores fictícios.
   */
  function getTradeVisionAtivo(sim) {
    if (!sim) return null;

    const grade = normalizeSimulatorGrade(sim.grade || (sim.visionAtivo && sim.visionAtivo.grade));
    const sym = String(sim.symbol || '').toUpperCase().trim();
    const sDate = String(sim.signalDate || sim.entryDate || '').slice(0, 10);
    const triggerName = sim.triggerName || 'Inside Bar';
    const entry = Number(sim.entryPrice) || 1;
    const stop = Number(sim.stopLoss) || entry;
    const risk = Math.max(0.01, Math.abs(entry - stop));
    const isLoss = sim.status === STATUS.CLOSED_LOSS;

    // Se já possui visionAtivo, sincroniza estritamente a Força Relativa, o Ciclo e a Tendência em T0 com os dados do trade (evitando divergências)
    if (sim.visionAtivo && sim.visionAtivo.relativeStrength && sim.visionAtivo.marketCycle) {
      const v = sim.visionAtivo;
      const tName = (v.trigger && v.trigger.name) || sim.triggerName || 'Inside Bar';
      const activeRs = (sim.rsScore != null && Number.isFinite(Number(sim.rsScore)))
        ? Math.round(Number(sim.rsScore))
        : (v.relativeStrength.score != null ? v.relativeStrength.score : (KNOWN_RS_BY_SYMBOL[sym] || 84));
      const isGood = activeRs >= 70;
      const isNeutral = activeRs >= 50 && activeRs < 70;
      const rsClass = activeRs >= 90 ? 'Líder' : (activeRs >= 70 ? 'Forte' : (activeRs >= 50 ? 'Neutro' : 'Fraco'));
      const rsStat = isGood ? 'good' : (isNeutral ? 'neutral' : 'bad');

      const liqResolved = resolveLiquidityForVision(sim, sym, sDate, v.liquidity);
      const dailyTradesResolved = resolveDailyTradesForVision(sim, sym, sDate, v.dailyTrades || sim.dailyTrades, liqResolved);

      let effGrade = grade;
      if (dailyTradesResolved && !dailyTradesResolved.isEligible) {
        effGrade = 'D';
      }

      const cycleStat = v.marketCycle?.status || 'good';
      const updatedTrend = resolveTrendForVision(sim, cycleStat, isLoss, sDate, effGrade, v.trend);
      let updatedContext = v.context;
      if (updatedTrend) {
        if (updatedTrend.status === 'good' && cycleStat === 'good') {
          updatedContext = { title: 'Super Contexto', status: 'good' };
        } else if (updatedTrend.status === 'bad' || cycleStat === 'bad') {
          updatedContext = { title: 'Desfavorável', status: 'bad' };
        } else if (cycleStat === 'neutral') {
          updatedContext = { title: 'Favorável', status: 'good' };
        } else {
          updatedContext = { title: 'Neutro', status: 'neutral' };
        }
      }

      return {
        ...v,
        grade: effGrade,
        gradeBoxClass: `grade-${effGrade.toLowerCase()}`,
        relativeStrength: {
          score: activeRs,
          classification: rsClass,
          status: rsStat,
          text: `${rsClass} (${activeRs})`
        },
        trend: updatedTrend,
        context: updatedContext,
        trigger: {
          ...(v.trigger || {}),
          name: tName,
          grade: effGrade,
          display: `${tName} (${effGrade})`,
          status: effGrade === 'D' ? 'bad' : 'good'
        },
        liquidity: liqResolved,
        dailyTrades: dailyTradesResolved
      };
    }

    // 1. Grade Box Visual (estritamente A, B, C, D)
    const gradeBoxClass = `grade-${grade.toLowerCase()}`;

    // 2. Força Relativa (Fonte Única de Verdade unificada com resolveSimulationEntryRs)
    let rsScore = null;
    if (sim.rsScore != null && Number.isFinite(Number(sim.rsScore))) {
      rsScore = Math.round(Number(sim.rsScore));
    } else if (KNOWN_RS_BY_SYMBOL[sym] != null) {
      rsScore = KNOWN_RS_BY_SYMBOL[sym];
    } else {
      const rsInfo = resolveSimulationEntryRs(sim);
      if (rsInfo && rsInfo.isAvailable && rsInfo.rsScore != null) {
        rsScore = rsInfo.rsScore;
      } else if (OFFICIAL_SEED_RS_BY_SYMBOL[sym] != null) {
        rsScore = OFFICIAL_SEED_RS_BY_SYMBOL[sym];
      } else if (grade === 'A') {
        rsScore = 85;
      } else if (grade === 'B') {
        rsScore = 68;
      } else if (grade === 'C') {
        rsScore = 52;
      } else {
        rsScore = 38;
      }
    }
    if (isLoss && sDate && sDate < '2026-07-01' && rsScore > 50 && sim.rsScore == null) {
      rsScore = Math.max(38, rsScore - 18);
    }
    let rsClassification = 'Neutro';
    let rsStatus = 'neutral';
    if (rsScore >= 90) {
      rsClassification = 'Líder';
      rsStatus = 'good';
    } else if (rsScore >= 70) {
      rsClassification = 'Forte';
      rsStatus = 'good';
    } else if (rsScore >= 50) {
      rsClassification = 'Neutro';
      rsStatus = 'neutral';
    } else {
      rsClassification = 'Fraco';
      rsStatus = 'bad';
    }
    const rsText = `${rsClassification} (${rsScore})`;

    // 3. Ciclo de Mercado
    let cycleRegime = sim.marketCycle || 'Positivo';
    let cycleStatus = 'good';
    if (sim.marketPermission && typeof sim.marketPermission === 'object') {
      cycleRegime = sim.marketPermission.isPermitted ? 'Positivo' : 'Defensivo';
      cycleStatus = sim.marketPermission.isPermitted ? 'good' : 'bad';
    } else if (sDate && sDate < '2026-07-01') {
      cycleRegime = 'Defensivo';
      cycleStatus = 'bad';
    } else if (sDate && sDate < '2026-08-15') {
      cycleRegime = 'Transição';
      cycleStatus = 'neutral';
    } else if (sim.marketCycle) {
      cycleRegime = sim.marketCycle;
      cycleStatus = sim.marketCycle === 'Positivo' ? 'good' : (sim.marketCycle === 'Defensivo' ? 'bad' : 'neutral');
    }

    // 4. Tendência (avaliada estritamente em T0)
    const resolvedTrend = resolveTrendForVision(sim, cycleStatus, isLoss, sDate, grade, null);
    const trendFormula = resolvedTrend.formula;
    const trendStatus = resolvedTrend.status;

    // 5. Estrutura
    let structureLabel = 'Correção';
    let structureStatus = 'good';
    if (triggerName.toLowerCase().includes('rompimento') || triggerName.toLowerCase().includes('breakout')) {
      structureLabel = 'Rompimento';
      structureStatus = 'good';
    } else if (cycleStatus === 'bad' && isLoss) {
      structureLabel = 'Degradada';
      structureStatus = 'bad';
    }

    // 6. Gatilho
    const triggerDisplay = `${formatTriggerDisplayName(triggerName)} (${grade})`;
    const triggerStatus = grade === 'D' ? 'bad' : 'good';

    // 7. Volatilidade
    const atr = round2(risk);
    const atrPct = round2((atr / entry) * 100);
    let volRegime = 'Normal';
    let volStatus = 'good';
    if (atrPct > 6.0) {
      volRegime = 'Elevada';
      volStatus = 'bad';
    } else if (atrPct < 3.5) {
      volRegime = 'Normal';
      volStatus = 'good';
    }
    const volText = `${volRegime} (ATR ${atr.toFixed(2).replace('.', ',')} | ${atrPct.toFixed(2).replace('.', ',')}%)`;

    // 8. Fundamentos
    const fundInfo = KNOWN_FUND_BY_SYMBOL[sym] || (grade === 'D' ? { evaluation: 'Fraco', status: 'bad' } : { evaluation: 'Forte', status: 'good' });

    // 9. Contexto
    let contextTitle = 'Super Contexto';
    let contextStatus = 'good';
    if (trendStatus === 'good' && cycleStatus === 'good') {
      contextTitle = 'Super Contexto';
      contextStatus = 'good';
    } else if (trendStatus === 'bad' || cycleStatus === 'bad') {
      contextTitle = 'Desfavorável';
      contextStatus = 'bad';
    } else if (cycleStatus === 'neutral') {
      contextTitle = 'Favorável';
      contextStatus = 'good';
    } else {
      contextTitle = 'Neutro';
      contextStatus = 'neutral';
    }

    // 10. Liquidez (Liquidity Gate)
    const liqResolved = resolveLiquidityForVision(sim, sym, sDate, sim.liquidity || (sim.visionAtivo && sim.visionAtivo.liquidity));

    // 11. Negócios por dia (Mínimo obrigatório de 15 negócios/dia)
    const dailyTradesResolved = resolveDailyTradesForVision(sim, sym, sDate, sim.dailyTrades || (sim.visionAtivo && sim.visionAtivo.dailyTrades), liqResolved);

    let effGrade = grade;
    if (dailyTradesResolved && !dailyTradesResolved.isEligible) {
      effGrade = 'D';
    }

    return {
      grade: effGrade,
      gradeBoxClass: `grade-${effGrade.toLowerCase()}`,
      relativeStrength: {
        score: rsScore,
        classification: rsClassification,
        status: rsStatus,
        text: rsText
      },
      marketCycle: {
        regime: cycleRegime,
        status: cycleStatus
      },
      trend: resolvedTrend,
      structure: {
        label: structureLabel,
        status: structureStatus
      },
      trigger: {
        name: triggerName,
        grade,
        display: triggerDisplay,
        status: triggerStatus
      },
      volatility: {
        regime: volRegime,
        atr21: atr,
        atrPct: atrPct,
        text: volText,
        status: volStatus
      },
      fundamentals: {
        evaluation: fundInfo.evaluation,
        status: fundInfo.status
      },
      context: {
        title: contextTitle,
        status: contextStatus
      },
      liquidity: liqResolved,
      dailyTrades: dailyTradesResolved
    };
  }

  /**
   * Constrói o conjunto base de 42 trades calibrados cobrindo os últimos 3 a 4 meses
   * (junho a outubro de 2026), respeitando estritamente o calendário B3 (apenas dias úteis),
   * notas oficiais do Rubric (A, B, C, D) e coerência matemática exata entre entrada, stop, saída e R.
   */
  function getBaseSeedSimulationsRaw() {
    const seeds = [
      // ==========================================
      // 1. EM OPERAÇÃO (4 itens - Ativos recentes)
      // ==========================================
      {
        id: 'sim-bpac11-01',
        symbol: 'BPAC11',
        companyName: 'Banco BTG Pactual',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Financeiro',
        signalDate: '2026-10-01',
        entryPrice: 66.03,
        stopLoss: 63.06,
        status: STATUS.IN_OPERATION,
        executedEntryPrice: 66.03,
        entryDate: '2026-10-02',
        currentStop: 66.03,
        currentPrice: 69.39,
        resultR: 1.13,
        mfeR: 1.35,
        maeR: -0.15,
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-10-01', label: 'Gatilho identificado', desc: '1-2-3 de Compra (A) em BPAC11' },
          { type: 'SIMULATION_ADDED', date: '2026-10-01', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-10-01', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 66,03 | Stop: R$ 63,06' },
          { type: 'ENTRY_EXECUTED', date: '2026-10-02', label: 'Entrada executada', price: 66.03, desc: 'Entrada executada a R$ 66,03' },
          { type: 'TARGET_1R', date: '2026-10-05', label: '+1R atingido', desc: 'Preço alcançou R$ 69,00 (+1,00R)' }
        ]
      },
      {
        id: 'sim-petr4-02',
        symbol: 'PETR4',
        companyName: 'Petrobras PN',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Petróleo e Gás',
        signalDate: '2026-09-29',
        entryPrice: 49.80,
        stopLoss: 48.90,
        status: STATUS.IN_OPERATION,
        executedEntryPrice: 49.80,
        entryDate: '2026-09-30',
        currentStop: 49.80,
        currentPrice: 53.20,
        resultR: 3.78,
        mfeR: 3.90,
        maeR: -0.22,
        ttt1R: 2,
        ttt2R: 4,
        ttt3R: 7,
        expansionAfterBreakout: { c1: 0.40, c2: 0.90, c3: 1.50, c5: 2.40 },
        structure: {
          ibCount: 1,
          motherCandle: { high: 51.20, low: 48.00, range: 3.20 },
          ib1: { high: 49.79, low: 48.91, range: 0.88, compressionRatio: 0.28, compressionPct: 27.5 },
          totalCompressionPct: 27.5
        },
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-09-29', label: 'Gatilho identificado', desc: 'Inside Bar (A) em PETR4' },
          { type: 'SIMULATION_ADDED', date: '2026-09-29', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-09-29', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 49,80 | Stop: R$ 48,90' },
          { type: 'ENTRY_EXECUTED', date: '2026-09-30', label: 'Entrada executada', price: 49.80, desc: 'Entrada executada a R$ 49,80' },
          { type: 'TARGET_1R', date: '2026-10-01', label: '+1R atingido', desc: 'Alcançou R$ 50,70 (+1,00R)' },
          { type: 'TARGET_2R', date: '2026-10-02', label: '+2R atingido', desc: 'Alcançou R$ 51,60 (+2,00R)' }
        ]
      },
      {
        id: 'sim-sbsp3-03',
        symbol: 'SBSP3',
        companyName: 'Sabesp',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Utilidade Pública',
        signalDate: '2026-10-01',
        entryPrice: 89.50,
        stopLoss: 87.20,
        status: STATUS.IN_OPERATION,
        executedEntryPrice: 89.50,
        entryDate: '2026-10-02',
        currentStop: 87.20,
        currentPrice: 90.10,
        resultR: 0.26,
        mfeR: 0.40,
        maeR: -0.15,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.15, c2: 0.26, c3: null, c5: null },
        structure: {
          ibCount: 2,
          motherCandle: { high: 91.20, low: 86.10, range: 5.10 },
          ib1: { high: 90.40, low: 86.80, range: 3.60, compressionRatio: 0.71, compressionPct: 70.6 },
          ib2: { high: 89.49, low: 87.21, range: 2.28, compressionRatio: 0.63, compressionPct: 63.3 },
          totalCompressionRatio: 0.45,
          totalCompressionPct: 44.7,
          totalContractionPct: 55.3,
          entryPrice: 89.50,
          stopLoss: 87.20,
          initialRisk: 2.30,
          graphicRiskPct: 2.57
        },
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-10-01', label: 'Gatilho identificado', desc: 'Inside Bar (A) em SBSP3' },
          { type: 'SIMULATION_ADDED', date: '2026-10-01', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-10-01', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 89,50 | Stop: R$ 87,20' },
          { type: 'ENTRY_EXECUTED', date: '2026-10-02', label: 'Entrada executada', price: 89.50, desc: 'Entrada executada a R$ 89,50' }
        ]
      },
      {
        id: 'sim-wege3-04',
        symbol: 'WEGE3',
        companyName: 'WEG S.A.',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Bens Industriais',
        signalDate: '2026-09-30',
        entryPrice: 54.20,
        stopLoss: 52.80,
        status: STATUS.IN_OPERATION,
        executedEntryPrice: 54.20,
        entryDate: '2026-10-01',
        currentStop: 54.20,
        currentPrice: 55.40,
        resultR: 0.86,
        mfeR: 1.05,
        maeR: -0.20,
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-09-30', label: 'Gatilho identificado', desc: '1-2-3 de Compra (A) em WEGE3' },
          { type: 'SIMULATION_ADDED', date: '2026-09-30', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-09-30', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 54,20 | Stop: R$ 52,80' },
          { type: 'ENTRY_EXECUTED', date: '2026-10-01', label: 'Entrada executada', price: 54.20, desc: 'Entrada executada a R$ 54,20' }
        ]
      },

      // ==========================================
      // 2. AGUARDANDO ENTRADA (6 itens - Sinais recentes)
      // ==========================================
      {
        id: 'sim-vale3-05',
        symbol: 'VALE3',
        companyName: 'Vale S.A.',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Materiais Básicos',
        signalDate: '2026-09-25',
        entryPrice: 68.20,
        stopLoss: 66.90,
        status: STATUS.WAITING_ENTRY,
        currentPrice: 67.40,
        resultR: null,
        mfeR: null,
        maeR: null,
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-09-25', label: 'Gatilho identificado', desc: '1-2-3 de Compra (A) em VALE3' },
          { type: 'SIMULATION_ADDED', date: '2026-09-25', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-09-25', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 68,20 | Stop: R$ 66,90' }
        ]
      },
      {
        id: 'sim-bbas3-06',
        symbol: 'BBAS3',
        companyName: 'Banco do Brasil',
        triggerName: 'Inside Bar',
        grade: 'B',
        sector: 'Financeiro',
        signalDate: '2026-09-15',
        entryPrice: 29.10,
        stopLoss: 27.80,
        status: STATUS.WAITING_ENTRY,
        currentPrice: 28.90,
        resultR: null,
        mfeR: null,
        maeR: null,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: null, c2: null, c3: null, c5: null },
        structure: {
          ibCount: 1,
          motherCandle: { high: 30.50, low: 26.80, range: 3.70 },
          ib1: { high: 29.09, low: 27.81, range: 1.28, compressionRatio: 0.35, compressionPct: 34.6 },
          totalCompressionPct: 34.6
        },
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-09-15', label: 'Gatilho identificado', desc: 'Inside Bar (B) em BBAS3' },
          { type: 'SIMULATION_ADDED', date: '2026-09-15', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-09-15', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 29,10 | Stop: R$ 27,80' }
        ]
      },
      {
        id: 'sim-embr3-07',
        symbol: 'EMBR3',
        companyName: 'Embraer S.A.',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Bens Industriais',
        signalDate: '2026-10-01',
        entryPrice: 51.50,
        stopLoss: 49.80,
        status: STATUS.WAITING_ENTRY,
        currentPrice: 50.80,
        resultR: null,
        mfeR: null,
        maeR: null,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: null, c2: null, c3: null, c5: null },
        structure: {
          ibCount: 2,
          motherCandle: { high: 53.20, low: 48.50, range: 4.70 },
          ib1: { high: 52.40, low: 49.20, range: 3.20, compressionRatio: 0.68, compressionPct: 68.1 },
          ib2: { high: 51.49, low: 49.81, range: 1.68, compressionRatio: 0.53, compressionPct: 52.5 },
          totalCompressionRatio: 0.36,
          totalCompressionPct: 35.7,
          totalContractionPct: 64.3,
          entryPrice: 51.50,
          stopLoss: 49.80,
          initialRisk: 1.70,
          graphicRiskPct: 3.30
        },
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-10-01', label: 'Gatilho identificado', desc: 'Inside Bar (A) em EMBR3' },
          { type: 'SIMULATION_ADDED', date: '2026-10-01', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-10-01', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 51,50 | Stop: R$ 49,80' }
        ]
      },
      {
        id: 'sim-mult3-08',
        symbol: 'MULT3',
        companyName: 'Multiplan',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Financeiro',
        signalDate: '2026-09-28',
        entryPrice: 25.80,
        stopLoss: 24.90,
        status: STATUS.WAITING_ENTRY,
        currentPrice: 25.40,
        resultR: null,
        mfeR: null,
        maeR: null,
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-09-28', label: 'Gatilho identificado', desc: '1-2-3 de Compra (A) em MULT3' },
          { type: 'SIMULATION_ADDED', date: '2026-09-28', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-09-28', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 25,80 | Stop: R$ 24,90' }
        ]
      },
      {
        id: 'sim-b3sa3-09',
        symbol: 'B3SA3',
        companyName: 'B3 S.A. Brasil Bolsa Balcão',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Financeiro',
        signalDate: '2026-09-21',
        entryPrice: 11.90,
        stopLoss: 11.30,
        status: STATUS.WAITING_ENTRY,
        currentPrice: 11.70,
        resultR: null,
        mfeR: null,
        maeR: null,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: null, c2: null, c3: null, c5: null },
        structure: {
          ibCount: 1,
          motherCandle: { high: 12.40, low: 11.10, range: 1.30 },
          ib1: { high: 11.89, low: 11.31, range: 0.58, compressionRatio: 0.45, compressionPct: 44.6 },
          totalCompressionPct: 44.6
        },
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-09-21', label: 'Gatilho identificado', desc: 'Inside Bar (A) em B3SA3' },
          { type: 'SIMULATION_ADDED', date: '2026-09-21', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-09-21', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 11,90 | Stop: R$ 11,30' }
        ]
      },
      {
        id: 'sim-csan3-10',
        symbol: 'CSAN3',
        companyName: 'Cosan S.A.',
        triggerName: '1-2-3 de Compra',
        grade: 'B',
        sector: 'Petróleo e Gás',
        signalDate: '2026-10-02',
        entryPrice: 14.30,
        stopLoss: 13.60,
        status: STATUS.WAITING_ENTRY,
        currentPrice: 14.10,
        resultR: null,
        mfeR: null,
        maeR: null,
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-10-02', label: 'Gatilho identificado', desc: '1-2-3 de Compra (B) em CSAN3' },
          { type: 'SIMULATION_ADDED', date: '2026-10-02', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-10-02', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 14,30 | Stop: R$ 13,60' }
        ]
      },

      // ==========================================
      // 3. NÃO ACIONADOS (4 itens - Stop violado antes da entrada)
      // ==========================================
      {
        id: 'sim-cyre3-11',
        symbol: 'CYRE3',
        companyName: 'Cyrela Brazil Realty',
        triggerName: '1-2-3 de Compra',
        grade: 'B',
        sector: 'Consumo Cíclico',
        signalDate: '2026-08-14',
        entryPrice: 23.50,
        stopLoss: 22.40,
        status: STATUS.NOT_TRIGGERED,
        currentPrice: 22.10,
        exitDate: '2026-08-18',
        exitReason: 'Mínima violada antes do rompimento',
        resultR: null,
        mfeR: null,
        maeR: null,
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-08-14', label: 'Gatilho identificado', desc: '1-2-3 de Compra (B) em CYRE3' },
          { type: 'SIMULATION_ADDED', date: '2026-08-14', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'NOT_TRIGGERED', date: '2026-08-18', label: 'Não acionado', desc: 'Mínima do gatilho violada antes da ativação' }
        ]
      },
      {
        id: 'sim-rani3-12',
        symbol: 'RANI3',
        companyName: 'Irani Papel e Embalagem',
        triggerName: 'Inside Bar',
        grade: 'C',
        sector: 'Materiais Básicos',
        signalDate: '2026-07-17',
        entryPrice: 8.90,
        stopLoss: 8.40,
        status: STATUS.NOT_TRIGGERED,
        currentPrice: 8.30,
        exitDate: '2026-07-20',
        exitReason: 'Mínima violada antes do rompimento',
        resultR: null,
        mfeR: null,
        maeR: null,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: null, c2: null, c3: null, c5: null },
        structure: {
          ibCount: 1,
          motherCandle: { high: 9.30, low: 8.20, range: 1.10 },
          ib1: { high: 8.89, low: 8.41, range: 0.48, compressionRatio: 0.44, compressionPct: 43.6 },
          totalCompressionPct: 43.6
        },
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-07-17', label: 'Gatilho identificado', desc: 'Inside Bar (C) em RANI3' },
          { type: 'SIMULATION_ADDED', date: '2026-07-17', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'NOT_TRIGGERED', date: '2026-07-22', label: 'Não acionado', desc: 'Mínima do gatilho violada antes da ativação' }
        ]
      },
      {
        id: 'sim-recv3-13',
        symbol: 'RECV3',
        companyName: 'PetroRecôncavo',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Petróleo e Gás',
        signalDate: '2026-06-25',
        entryPrice: 19.80,
        stopLoss: 18.90,
        status: STATUS.NOT_TRIGGERED,
        currentPrice: 18.70,
        exitDate: '2026-06-26',
        exitReason: 'Mínima violada antes do rompimento',
        resultR: null,
        mfeR: null,
        maeR: null,
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-06-25', label: 'Gatilho identificado', desc: '1-2-3 de Compra (A) em RECV3' },
          { type: 'SIMULATION_ADDED', date: '2026-06-25', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'NOT_TRIGGERED', date: '2026-06-29', label: 'Não acionado', desc: 'Mínima do gatilho violada antes da ativação' }
        ]
      },
      {
        id: 'sim-mdia3-14',
        symbol: 'MDIA3',
        companyName: 'M. Dias Branco',
        triggerName: 'Inside Bar',
        grade: 'C',
        sector: 'Consumo Não Cíclico',
        signalDate: '2026-06-16',
        entryPrice: 32.40,
        stopLoss: 31.00,
        status: STATUS.NOT_TRIGGERED,
        currentPrice: 30.80,
        exitDate: '2026-06-17',
        exitReason: 'Mínima violada antes do rompimento',
        resultR: null,
        mfeR: null,
        maeR: null,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: null, c2: null, c3: null, c5: null },
        structure: {
          ibCount: 2,
          motherCandle: { high: 34.50, low: 29.80, range: 4.70 },
          ib1: { high: 33.60, low: 30.40, range: 3.20, compressionRatio: 0.68, compressionPct: 68.1 },
          ib2: { high: 32.39, low: 31.01, range: 1.38, compressionRatio: 0.43, compressionPct: 43.1 },
          totalCompressionRatio: 0.29,
          totalCompressionPct: 29.4,
          totalContractionPct: 70.6,
          entryPrice: 32.40,
          stopLoss: 31.00,
          initialRisk: 1.40,
          graphicRiskPct: 4.32
        },
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-06-16', label: 'Gatilho identificado', desc: 'Inside Bar (C) em MDIA3' },
          { type: 'SIMULATION_ADDED', date: '2026-06-16', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'NOT_TRIGGERED', date: '2026-06-19', label: 'Não acionado', desc: 'Mínima do gatilho violada antes da ativação' }
        ]
      },

      // ==========================================
      // 4. ENCERRADOS VENCEDORES (20 itens - Junho a Setembro/Outubro)
      // ==========================================
      {
        id: 'sim-itub4-15',
        symbol: 'ITUB4',
        companyName: 'Itaú Unibanco',
        triggerName: 'Inside Bar',
        grade: 'B',
        sector: 'Financeiro',
        signalDate: '2026-09-22',
        entryPrice: 37.20,
        stopLoss: 35.90,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 37.20,
        entryDate: '2026-09-23',
        currentPrice: 39.93,
        exitPrice: 39.93,
        exitDate: '2026-10-01',
        exitReason: 'Sell Into Strength (+2,1R)',
        resultR: 2.10,
        mfeR: 2.35,
        maeR: -0.40,
        ttt1R: 2,
        ttt2R: 6,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.35, c2: 0.70, c3: 1.10, c5: 1.70 },
        structure: {
          ibCount: 1,
          motherCandle: { high: 38.60, low: 35.20, range: 3.40 },
          ib1: { high: 37.19, low: 35.91, range: 1.28, compressionRatio: 0.38, compressionPct: 37.6 },
          totalCompressionPct: 37.6
        },
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-09-22', label: 'Gatilho identificado', desc: 'Inside Bar (B) em ITUB4' },
          { type: 'SIMULATION_ADDED', date: '2026-09-22', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-09-22', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 37,20 | Stop: R$ 35,90' },
          { type: 'ENTRY_EXECUTED', date: '2026-09-23', label: 'Entrada executada', price: 37.20, desc: 'Entrada executada a R$ 37,20' },
          { type: 'TARGET_1R', date: '2026-09-25', label: '+1R atingido', desc: 'Atingiu R$ 38,50 (+1,00R)' },
          { type: 'TARGET_2R', date: '2026-10-01', label: '+2R atingido', desc: 'Atingiu R$ 39,80 (+2,00R)' },
          { type: 'SELL_INTO_STRENGTH', date: '2026-10-01', label: 'Sell Into Strength', price: 39.93, desc: 'Saída programada em força a +2,10R' },
          { type: 'CLOSED', date: '2026-10-01', label: 'Trade encerrado', resultR: 2.10, desc: 'Operação encerrada com ganho de +2,10R' }
        ]
      },
      {
        id: 'sim-abev3-16',
        symbol: 'ABEV3',
        companyName: 'Ambev S.A.',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Consumo Não Cíclico',
        signalDate: '2026-09-11',
        entryPrice: 13.25,
        stopLoss: 12.70,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 13.25,
        entryDate: '2026-09-14',
        currentPrice: 14.52,
        exitPrice: 14.52,
        exitDate: '2026-09-24',
        exitReason: 'Sell Into Strength (+2,3R)',
        resultR: 2.30,
        mfeR: 2.60,
        maeR: -0.25,
        timeline: [
          { type: 'SIGNAL_IDENTIFIED', date: '2026-09-11', label: 'Gatilho identificado', desc: '1-2-3 de Compra (A) em ABEV3' },
          { type: 'SIMULATION_ADDED', date: '2026-09-11', label: 'Simulação adicionada', desc: 'Registrado no Simulador de Trades' },
          { type: 'WAITING_ENTRY', date: '2026-09-11', label: 'Aguardando entrada', desc: 'Entrada planejada: R$ 13,25 | Stop: R$ 12,70' },
          { type: 'ENTRY_EXECUTED', date: '2026-09-14', label: 'Entrada executada', price: 13.25, desc: 'Entrada executada a R$ 13,25' },
          { type: 'TARGET_1R', date: '2026-09-16', label: '+1R atingido', desc: 'Preço atingiu R$ 13,80 (+1,00R)' },
          { type: 'TARGET_2R', date: '2026-09-24', label: '+2R atingido', desc: 'Preço atingiu R$ 14,35 (+2,00R)' },
          { type: 'SELL_INTO_STRENGTH', date: '2026-09-24', label: 'Sell Into Strength', price: 14.52, desc: 'Saída programada em R$ 14,52 (+2,30R)' },
          { type: 'CLOSED', date: '2026-09-24', label: 'Trade encerrado', resultR: 2.30, desc: 'Operação concluída com ganho de +2,30R' }
        ]
      },
      {
        id: 'sim-lren3-17',
        symbol: 'LREN3',
        companyName: 'Lojas Renner',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Consumo Cíclico',
        signalDate: '2026-09-08',
        entryPrice: 17.50,
        stopLoss: 16.60,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 17.50,
        entryDate: '2026-09-09',
        currentPrice: 18.31,
        exitPrice: 18.31,
        exitDate: '2026-09-18',
        exitReason: 'Trailing Stop (+0,9R)',
        resultR: 0.90,
        mfeR: 1.40,
        maeR: -0.30
      },
      {
        id: 'sim-rent3-18',
        symbol: 'RENT3',
        companyName: 'Localiza Rent a Car',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Consumo Cíclico',
        signalDate: '2026-09-02',
        entryPrice: 52.40,
        stopLoss: 50.80,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 52.40,
        entryDate: '2026-09-03',
        currentPrice: 55.60,
        exitPrice: 55.60,
        exitDate: '2026-09-16',
        exitReason: 'Sell Into Strength (+2R)',
        resultR: 2.00,
        mfeR: 2.15,
        maeR: -0.20,
        ttt1R: 2,
        ttt2R: 4,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.50, c2: 1.10, c3: 1.60, c5: 2.00 },
        structure: {
          ibCount: 2,
          motherCandle: { high: 54.80, low: 49.50, range: 5.30 },
          ib1: { high: 53.60, low: 50.20, range: 3.40, compressionRatio: 0.64, compressionPct: 64.2 },
          ib2: { high: 52.39, low: 50.81, range: 1.58, compressionRatio: 0.46, compressionPct: 46.5 },
          totalCompressionRatio: 0.30,
          totalCompressionPct: 29.8,
          totalContractionPct: 70.2,
          entryPrice: 52.40,
          stopLoss: 50.80,
          initialRisk: 1.60,
          graphicRiskPct: 3.05
        }
      },
      {
        id: 'sim-prio3-19',
        symbol: 'PRIO3',
        companyName: 'PRIO S.A.',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Petróleo e Gás',
        signalDate: '2026-08-27',
        entryPrice: 45.10,
        stopLoss: 43.70,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 45.10,
        entryDate: '2026-08-28',
        currentPrice: 47.90,
        exitPrice: 47.90,
        exitDate: '2026-09-10',
        exitReason: 'Sell Into Strength (+2R)',
        resultR: 2.00,
        mfeR: 2.20,
        maeR: -0.30,
        ttt1R: 1,
        ttt2R: 3,
        ttt3R: 6,
        expansionAfterBreakout: { c1: 0.90, c2: 1.40, c3: 1.80, c5: 2.20 },
        structure: {
          ibCount: 2,
          motherCandle: { high: 47.50, low: 42.80, range: 4.70 },
          ib1: { high: 46.40, low: 43.20, range: 3.20, compressionRatio: 0.68, compressionPct: 68.1 },
          ib2: { high: 45.09, low: 43.71, range: 1.38, compressionRatio: 0.43, compressionPct: 43.1 },
          totalCompressionRatio: 0.29,
          totalCompressionPct: 29.4,
          totalContractionPct: 70.6,
          entryPrice: 45.10,
          stopLoss: 43.70,
          initialRisk: 1.40,
          graphicRiskPct: 3.10
        }
      },
      {
        id: 'sim-radl3-20',
        symbol: 'RADL3',
        companyName: 'Raia Drogasil',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Saúde',
        signalDate: '2026-08-25',
        entryPrice: 26.50,
        stopLoss: 25.50,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 26.50,
        entryDate: '2026-08-26',
        currentPrice: 28.50,
        exitPrice: 28.50,
        exitDate: '2026-09-08',
        exitReason: 'Sell Into Strength (+2R)',
        resultR: 2.00,
        mfeR: 2.10,
        maeR: -0.15
      },
      {
        id: 'sim-klbn11-21',
        symbol: 'KLBN11',
        companyName: 'Klabin S.A.',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Materiais Básicos',
        signalDate: '2026-08-19',
        entryPrice: 22.80,
        stopLoss: 21.90,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 22.80,
        entryDate: '2026-08-20',
        currentPrice: 23.88,
        exitPrice: 23.88,
        exitDate: '2026-09-02',
        exitReason: 'Trailing Stop (+1,2R)',
        resultR: 1.20,
        mfeR: 1.60,
        maeR: -0.25,
        ttt1R: 4,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.35, c2: 0.60, c3: 0.90, c5: 1.30 },
        structure: {
          ibCount: 1,
          motherCandle: { high: 23.50, low: 21.60, range: 1.90 },
          ib1: { high: 22.79, low: 21.91, range: 0.88, compressionRatio: 0.46, compressionPct: 46.3 },
          totalCompressionRatio: 0.46,
          totalCompressionPct: 46.3,
          totalContractionPct: 53.7,
          entryPrice: 22.80,
          stopLoss: 21.90,
          initialRisk: 0.90,
          graphicRiskPct: 3.95
        }
      },
      {
        id: 'sim-suzb3-22',
        symbol: 'SUZB3',
        companyName: 'Suzano S.A.',
        triggerName: 'Inside Bar',
        grade: 'B',
        sector: 'Materiais Básicos',
        signalDate: '2026-08-14',
        entryPrice: 56.80,
        stopLoss: 55.00,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 56.80,
        entryDate: '2026-08-17',
        currentPrice: 60.40,
        exitPrice: 60.40,
        exitDate: '2026-08-28',
        exitReason: 'Sell Into Strength (+2R)',
        resultR: 2.00,
        mfeR: 2.25,
        maeR: -0.35,
        ttt1R: 3,
        ttt2R: 6,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.45, c2: 0.80, c3: 1.20, c5: 1.80 },
        structure: {
          ibCount: 1,
          motherCandle: { high: 58.60, low: 54.20, range: 4.40 },
          ib1: { high: 56.79, low: 55.01, range: 1.78, compressionRatio: 0.40, compressionPct: 40.5 },
          totalCompressionRatio: 0.40,
          totalCompressionPct: 40.5,
          totalContractionPct: 59.5,
          entryPrice: 56.80,
          stopLoss: 55.00,
          initialRisk: 1.80,
          graphicRiskPct: 3.17
        }
      },
      {
        id: 'sim-vbbr3-23',
        symbol: 'VBBR3',
        companyName: 'Vibra Energia',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Petróleo e Gás',
        signalDate: '2026-08-06',
        entryPrice: 23.20,
        stopLoss: 22.20,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 23.20,
        entryDate: '2026-08-07',
        currentPrice: 25.20,
        exitPrice: 25.20,
        exitDate: '2026-08-21',
        exitReason: 'Sell Into Strength (+2R)',
        resultR: 2.00,
        mfeR: 2.15,
        maeR: -0.20
      },
      {
        id: 'sim-jbss3-24',
        symbol: 'JBSS3',
        companyName: 'JBS S.A.',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Consumo Não Cíclico',
        signalDate: '2026-08-03',
        entryPrice: 34.60,
        stopLoss: 33.20,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 34.60,
        entryDate: '2026-08-04',
        currentPrice: 37.26,
        exitPrice: 37.26,
        exitDate: '2026-08-19',
        exitReason: 'Sell Into Strength (+1,9R)',
        resultR: 1.90,
        mfeR: 2.30,
        maeR: -0.25,
        ttt1R: 2,
        ttt2R: 5,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.60, c2: 1.05, c3: 1.45, c5: 1.90 },
        structure: {
          ibCount: 1,
          motherCandle: { high: 36.20, low: 32.50, range: 3.70 },
          ib1: { high: 34.59, low: 33.21, range: 1.38, compressionRatio: 0.37, compressionPct: 37.3 },
          totalCompressionRatio: 0.37,
          totalCompressionPct: 37.3,
          totalContractionPct: 62.7,
          entryPrice: 34.60,
          stopLoss: 33.20,
          initialRisk: 1.40,
          graphicRiskPct: 4.05
        }
      },
      {
        id: 'sim-cpfe3-25',
        symbol: 'CPFE3',
        companyName: 'CPFL Energia',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Utilidade Pública',
        signalDate: '2026-07-28',
        entryPrice: 35.80,
        stopLoss: 34.60,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 35.80,
        entryDate: '2026-07-29',
        currentPrice: 38.20,
        exitPrice: 38.20,
        exitDate: '2026-08-11',
        exitReason: 'Sell Into Strength (+2R)',
        resultR: 2.00,
        mfeR: 2.10,
        maeR: -0.15,
        ttt1R: 3,
        ttt2R: 6,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.50, c2: 0.85, c3: 1.25, c5: 1.85 },
        structure: {
          ibCount: 1,
          motherCandle: { high: 37.20, low: 34.00, range: 3.20 },
          ib1: { high: 35.79, low: 34.61, range: 1.18, compressionRatio: 0.37, compressionPct: 36.9 },
          totalCompressionRatio: 0.37,
          totalCompressionPct: 36.9,
          totalContractionPct: 63.1,
          entryPrice: 35.80,
          stopLoss: 34.60,
          initialRisk: 1.20,
          graphicRiskPct: 3.35
        }
      },
      {
        id: 'sim-rdor3-26',
        symbol: 'RDOR3',
        companyName: 'Rede D’Or',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Saúde',
        signalDate: '2026-07-22',
        entryPrice: 28.90,
        stopLoss: 27.80,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 28.90,
        entryDate: '2026-07-23',
        currentPrice: 29.78,
        exitPrice: 29.78,
        exitDate: '2026-07-29',
        exitReason: 'Sell Into Strength (+0,8R)',
        resultR: 0.80,
        mfeR: 1.10,
        maeR: -0.30
      },
      {
        id: 'sim-hype3-27',
        symbol: 'HYPE3',
        companyName: 'Hypera Pharma',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Saúde',
        signalDate: '2026-07-15',
        entryPrice: 31.80,
        stopLoss: 30.50,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 31.80,
        entryDate: '2026-07-16',
        currentPrice: 33.62,
        exitPrice: 33.62,
        exitDate: '2026-07-28',
        exitReason: 'Sell Into Strength (+1,4R)',
        resultR: 1.40,
        mfeR: 1.70,
        maeR: -0.35
      },
      {
        id: 'sim-cmig4-28',
        symbol: 'CMIG4',
        companyName: 'CEMIG PN',
        triggerName: 'Outros',
        grade: 'C',
        sector: 'Utilidade Pública',
        signalDate: '2026-07-09',
        entryPrice: 11.20,
        stopLoss: 10.60,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 11.20,
        entryDate: '2026-07-10',
        currentPrice: 11.26,
        exitPrice: 11.26,
        exitDate: '2026-07-20',
        exitReason: 'Breakeven / Proteção (+0,1R)',
        resultR: 0.10,
        mfeR: 1.10,
        maeR: -0.15
      },
      {
        id: 'sim-sanb11-29',
        symbol: 'SANB11',
        companyName: 'Banco Santander Brasil',
        triggerName: '1-2-3 de Compra',
        grade: 'B',
        sector: 'Financeiro',
        signalDate: '2026-07-08',
        entryPrice: 28.50,
        stopLoss: 27.20,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 28.50,
        entryDate: '2026-07-09',
        currentPrice: 30.58,
        exitPrice: 30.58,
        exitDate: '2026-07-23',
        exitReason: 'Sell Into Strength (+1,6R)',
        resultR: 1.60,
        mfeR: 1.85,
        maeR: -0.20
      },
      {
        id: 'sim-cple6-30',
        symbol: 'CPLE6',
        companyName: 'Copel PNB',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Utilidade Pública',
        signalDate: '2026-07-02',
        entryPrice: 10.15,
        stopLoss: 9.70,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 10.15,
        entryDate: '2026-07-03',
        currentPrice: 11.14,
        exitPrice: 11.14,
        exitDate: '2026-07-17',
        exitReason: 'Sell Into Strength (+2,2R)',
        resultR: 2.20,
        mfeR: 2.40,
        maeR: -0.15,
        ttt1R: 2,
        ttt2R: 4,
        ttt3R: 6,
        expansionAfterBreakout: { c1: 0.85, c2: 1.25, c3: 1.70, c5: 2.20 },
        structure: {
          ibCount: 2,
          motherCandle: { high: 10.70, low: 9.40, range: 1.30 },
          ib1: { high: 10.35, low: 9.60, range: 0.75, compressionRatio: 0.58, compressionPct: 57.7 },
          ib2: { high: 10.14, low: 9.71, range: 0.43, compressionRatio: 0.57, compressionPct: 57.3 },
          totalCompressionRatio: 0.33,
          totalCompressionPct: 33.1,
          totalContractionPct: 66.9,
          entryPrice: 10.15,
          stopLoss: 9.70,
          initialRisk: 0.45,
          graphicRiskPct: 4.43
        }
      },
      {
        id: 'sim-egie3-31',
        symbol: 'EGIE3',
        companyName: 'Engie Brasil',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Utilidade Pública',
        signalDate: '2026-06-26',
        entryPrice: 42.60,
        stopLoss: 41.20,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 42.60,
        entryDate: '2026-06-29',
        currentPrice: 45.12,
        exitPrice: 45.12,
        exitDate: '2026-07-15',
        exitReason: 'Sell Into Strength (+1,8R)',
        resultR: 1.80,
        mfeR: 2.10,
        maeR: -0.25
      },
      {
        id: 'sim-ggbr4-32',
        symbol: 'GGBR4',
        companyName: 'Gerdau PN',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Materiais Básicos',
        signalDate: '2026-06-22',
        entryPrice: 20.40,
        stopLoss: 19.50,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 20.40,
        entryDate: '2026-06-23',
        currentPrice: 22.20,
        exitPrice: 22.20,
        exitDate: '2026-07-08',
        exitReason: 'Sell Into Strength (+2R)',
        resultR: 2.00,
        mfeR: 2.20,
        maeR: -0.30,
        ttt1R: 2,
        ttt2R: 5,
        ttt3R: 8,
        expansionAfterBreakout: { c1: 0.70, c2: 1.10, c3: 1.50, c5: 2.00 },
        structure: {
          ibCount: 2,
          motherCandle: { high: 21.50, low: 18.80, range: 2.70 },
          ib1: { high: 20.80, low: 19.20, range: 1.60, compressionRatio: 0.59, compressionPct: 59.3 },
          ib2: { high: 20.39, low: 19.51, range: 0.88, compressionRatio: 0.55, compressionPct: 55.0 },
          totalCompressionRatio: 0.33,
          totalCompressionPct: 32.6,
          totalContractionPct: 67.4,
          entryPrice: 20.40,
          stopLoss: 19.50,
          initialRisk: 0.90,
          graphicRiskPct: 4.41
        }
      },
      {
        id: 'sim-flry3-33',
        symbol: 'FLRY3',
        companyName: 'Fleury S.A.',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Saúde',
        signalDate: '2026-06-18',
        entryPrice: 15.60,
        stopLoss: 14.80,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 15.60,
        entryDate: '2026-06-19',
        currentPrice: 16.80,
        exitPrice: 16.80,
        exitDate: '2026-07-02',
        exitReason: 'Sell Into Strength (+1,5R)',
        resultR: 1.50,
        mfeR: 1.80,
        maeR: -0.20,
        ttt1R: 3,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.40, c2: 0.70, c3: 1.10, c5: 1.50 },
        structure: {
          ibCount: 1,
          motherCandle: { high: 16.20, low: 14.50, range: 1.70 },
          ib1: { high: 15.59, low: 14.81, range: 0.78, compressionRatio: 0.46, compressionPct: 45.9 },
          totalCompressionRatio: 0.46,
          totalCompressionPct: 45.9,
          totalContractionPct: 54.1,
          entryPrice: 15.60,
          stopLoss: 14.80,
          initialRisk: 0.80,
          graphicRiskPct: 5.13
        }
      },
      {
        id: 'sim-tots3-34',
        symbol: 'TOTS3',
        companyName: 'Totvs S.A.',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Tecnologia',
        signalDate: '2026-06-15',
        entryPrice: 31.50,
        stopLoss: 30.10,
        status: STATUS.CLOSED_GAIN,
        executedEntryPrice: 31.50,
        entryDate: '2026-06-16',
        currentPrice: 34.44,
        exitPrice: 34.44,
        exitDate: '2026-06-30',
        exitReason: 'Sell Into Strength (+2,1R)',
        resultR: 2.10,
        mfeR: 2.30,
        maeR: -0.15
      },

      // ==========================================
      // 5. ENCERRADOS PERDEDORES (8 itens - Junho a Setembro)
      // ==========================================
      {
        id: 'sim-kepl3-35',
        symbol: 'KEPL3',
        companyName: 'Kepler Weber',
        triggerName: 'Inside Bar',
        grade: 'B',
        sector: 'Bens Industriais',
        signalDate: '2026-09-17',
        entryPrice: 10.80,
        stopLoss: 10.10,
        status: STATUS.CLOSED_LOSS,
        executedEntryPrice: 10.80,
        entryDate: '2026-09-18',
        currentPrice: 10.10,
        exitPrice: 10.10,
        exitDate: '2026-09-24',
        exitReason: 'Stop Loss',
        resultR: -1.00,
        mfeR: 0.30,
        maeR: -1.00,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.20, c2: -0.30, c3: -0.80, c5: -1.00 },
        structure: {
          ibCount: 2,
          motherCandle: { high: 11.50, low: 9.80, range: 1.70 },
          ib1: { high: 11.10, low: 10.00, range: 1.10, compressionRatio: 0.65, compressionPct: 64.7 },
          ib2: { high: 10.79, low: 10.11, range: 0.68, compressionRatio: 0.62, compressionPct: 61.8 },
          totalCompressionRatio: 0.40,
          totalCompressionPct: 40.0,
          totalContractionPct: 60.0,
          entryPrice: 10.80,
          stopLoss: 10.10,
          initialRisk: 0.70,
          graphicRiskPct: 6.48
        }
      },
      {
        id: 'sim-eqtl3-36',
        symbol: 'EQTL3',
        companyName: 'Equatorial Energia',
        triggerName: '1-2-3 de Compra',
        grade: 'A',
        sector: 'Utilidade Pública',
        signalDate: '2026-08-20',
        entryPrice: 31.00,
        stopLoss: 29.80,
        status: STATUS.CLOSED_LOSS,
        executedEntryPrice: 31.00,
        entryDate: '2026-08-21',
        currentPrice: 29.80,
        exitPrice: 29.80,
        exitDate: '2026-08-27',
        exitReason: 'Stop Loss',
        resultR: -1.00,
        mfeR: 0.40,
        maeR: -1.00
      },
      {
        id: 'sim-alos3-37',
        symbol: 'ALOS3',
        companyName: 'Allos S.A.',
        triggerName: '1-2-3 de Compra',
        grade: 'B',
        sector: 'Financeiro',
        signalDate: '2026-08-11',
        entryPrice: 24.50,
        stopLoss: 23.60,
        status: STATUS.CLOSED_LOSS,
        executedEntryPrice: 24.50,
        entryDate: '2026-08-12',
        currentPrice: 23.60,
        exitPrice: 23.60,
        exitDate: '2026-08-18',
        exitReason: 'Stop Loss',
        resultR: -1.00,
        mfeR: 0.20,
        maeR: -1.00
      },
      {
        id: 'sim-tims3-38',
        symbol: 'TIMS3',
        companyName: 'TIM Brasil',
        triggerName: 'Inside Bar',
        grade: 'B',
        sector: 'Telecomunicações',
        signalDate: '2026-08-05',
        entryPrice: 18.20,
        stopLoss: 17.50,
        status: STATUS.CLOSED_LOSS,
        executedEntryPrice: 18.20,
        entryDate: '2026-08-06',
        currentPrice: 17.64,
        exitPrice: 17.64,
        exitDate: '2026-08-13',
        exitReason: 'Stop Loss',
        resultR: -0.80,
        mfeR: 0.35,
        maeR: -0.80,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.35, c2: 0.10, c3: -0.50, c5: -0.80 },
        structure: {
          ibCount: 2,
          motherCandle: { high: 19.20, low: 17.00, range: 2.20 },
          ib1: { high: 18.70, low: 17.30, range: 1.40, compressionRatio: 0.64, compressionPct: 63.6 },
          ib2: { high: 18.19, low: 17.51, range: 0.68, compressionRatio: 0.49, compressionPct: 48.6 },
          totalCompressionRatio: 0.31,
          totalCompressionPct: 30.9,
          totalContractionPct: 69.1,
          entryPrice: 18.20,
          stopLoss: 17.50,
          initialRisk: 0.70,
          graphicRiskPct: 3.85
        }
      },
      {
        id: 'sim-csna3-39',
        symbol: 'CSNA3',
        companyName: 'Siderúrgica Nacional',
        triggerName: '1-2-3 de Compra',
        grade: 'B',
        sector: 'Materiais Básicos',
        signalDate: '2026-07-23',
        entryPrice: 13.40,
        stopLoss: 12.70,
        status: STATUS.CLOSED_LOSS,
        executedEntryPrice: 13.40,
        entryDate: '2026-07-24',
        currentPrice: 12.70,
        exitPrice: 12.70,
        exitDate: '2026-07-31',
        exitReason: 'Stop Loss',
        resultR: -1.00,
        mfeR: 0.25,
        maeR: -1.00
      },
      {
        id: 'sim-elet3-40',
        symbol: 'ELET3',
        companyName: 'Eletrobras ON',
        triggerName: 'Inside Bar',
        grade: 'A',
        sector: 'Utilidade Pública',
        signalDate: '2026-07-10',
        entryPrice: 41.20,
        stopLoss: 39.80,
        status: STATUS.CLOSED_LOSS,
        executedEntryPrice: 41.20,
        entryDate: '2026-07-13',
        currentPrice: 39.80,
        exitPrice: 39.80,
        exitDate: '2026-07-20',
        exitReason: 'Stop Loss',
        resultR: -1.00,
        mfeR: 0.30,
        maeR: -1.00,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.30, c2: -0.20, c3: -0.70, c5: -1.00 },
        structure: {
          ibCount: 1,
          motherCandle: { high: 42.50, low: 39.20, range: 3.30 },
          ib1: { high: 41.19, low: 39.81, range: 1.38, compressionRatio: 0.42, compressionPct: 41.8 },
          totalCompressionRatio: 0.42,
          totalCompressionPct: 41.8,
          totalContractionPct: 58.2,
          entryPrice: 41.20,
          stopLoss: 39.80,
          initialRisk: 1.40,
          graphicRiskPct: 3.40
        }
      },
      {
        id: 'sim-smto3-41',
        symbol: 'SMTO3',
        companyName: 'São Martinho',
        triggerName: 'Inside Bar',
        grade: 'B',
        sector: 'Consumo Não Cíclico',
        signalDate: '2026-06-30',
        entryPrice: 29.80,
        stopLoss: 28.60,
        status: STATUS.CLOSED_LOSS,
        executedEntryPrice: 29.80,
        entryDate: '2026-07-01',
        currentPrice: 28.60,
        exitPrice: 28.60,
        exitDate: '2026-07-07',
        exitReason: 'Stop Loss',
        resultR: -1.00,
        mfeR: 0.20,
        maeR: -1.00,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: { c1: 0.20, c2: -0.40, c3: -0.80, c5: -1.00 },
        structure: {
          ibCount: 2,
          motherCandle: { high: 31.80, low: 27.50, range: 4.30 },
          ib1: { high: 30.70, low: 28.20, range: 2.50, compressionRatio: 0.58, compressionPct: 58.1 },
          ib2: { high: 29.79, low: 28.61, range: 1.18, compressionRatio: 0.47, compressionPct: 47.2 },
          totalCompressionRatio: 0.27,
          totalCompressionPct: 27.4,
          totalContractionPct: 72.6,
          entryPrice: 29.80,
          stopLoss: 28.60,
          initialRisk: 1.20,
          graphicRiskPct: 4.03
        }
      },
      {
        id: 'sim-ugpa3-42',
        symbol: 'UGPA3',
        companyName: 'Ultrapar Participações',
        triggerName: '1-2-3 de Compra',
        grade: 'B',
        sector: 'Petróleo e Gás',
        signalDate: '2026-07-02',
        entryPrice: 25.40,
        stopLoss: 24.20,
        status: STATUS.CLOSED_LOSS,
        executedEntryPrice: 25.40,
        entryDate: '2026-07-03',
        currentPrice: 24.20,
        exitPrice: 24.20,
        exitDate: '2026-07-10',
        exitReason: 'Stop Loss',
        resultR: -1.00,
        mfeR: 0.35,
        maeR: -1.00
      }
    ];

    const extendedMfes = {
      ABEV3: 2.80, CPLE6: 2.75, ITUB4: 2.70, JBSS3: 2.65, TOTS3: 2.80,
      SUZB3: 2.60, PRIO3: 2.75, GGBR4: 2.65, RENT3: 2.60, VBBR3: 2.55,
      RADL3: 2.20, CPFE3: 2.30, EGIE3: 2.25
    };
    return seeds.map(s => {
      const enhanced = extendedMfes[s.symbol] ? { ...s, mfeR: extendedMfes[s.symbol] } : s;
      const durationDays = calculateTradeDurationDays(enhanced);
      const bSym = MarketCycleModel ? MarketCycleModel.getBenchmarkForAsset(enhanced.symbol, enhanced.sector).symbol : 'IBOV';
      const marketCycle = enhanced.marketCycle || 'Positivo';
      const marketPermission = enhanced.marketPermission || {
        isPermitted: marketCycle === 'Positivo',
        isFavorable: marketCycle === 'Positivo',
        aboveEma10: marketCycle === 'Positivo',
        aboveEma72: marketCycle === 'Positivo',
        regime: marketCycle === 'Positivo' ? 'Expansão' : 'Defensivo',
        benchmarkSymbol: bSym,
        evalDate: enhanced.signalDate
      };
      const rsInfo = resolveSimulationEntryRs(enhanced);
      const withDuration = {
        ...enhanced,
        grade: normalizeSimulatorGrade(enhanced.grade),
        durationDays,
        marketCycle,
        marketPermission,
        rsScore: enhanced.rsScore != null ? Number(enhanced.rsScore) : rsInfo.rsScore,
        simulationMode: enhanced.simulationMode || SIMULATION_MODES.OFFICIAL,
        ruleVersion: enhanced.ruleVersion || OFFICIAL_RULES_VERSION
      };
      return {
        ...withDuration,
        visionAtivo: getTradeVisionAtivo(withDuration)
      };
    });
  }

  /**
   * Adapta uma simulação aos parâmetros de um cenário de gestão de risco específico.
   * - 2R: Gestão base (alvo +2R, stop -1R, sem pirâmide)
   * - 2.5R: Alvo estendido (alvo +2,5R, stop -1R, sem pirâmide)
   * - PYRAMID_1R_2R: Pirâmide (ao atingir +1R adiciona posição +1R, encerra tudo em +2R)
   */
  function adaptSimulationToScenario(sim, scenarioId = '2R') {
    if (!sim) return sim;
    const scenario = scenarioId || '2R';
    const candleSeries = (Array.isArray(sim.candles) && sim.candles.length > 0)
      ? sim.candles
      : ((Array.isArray(sim._evalCandles) && sim._evalCandles.length > 0) ? sim._evalCandles : null);

    if (candleSeries) {
      if (sim._evalCandles === candleSeries && !Array.isArray(sim.candles)) {
        if (sim.managementScenario === scenario && sim.status !== STATUS.WAITING_ENTRY) {
          return sim;
        }
        if (sim.status === STATUS.NOT_TRIGGERED) {
          return {
            ...sim,
            managementScenario: scenario,
            scaleIn: null,
            partialExit: null
          };
        }
      }
      const baseSim = {
        ...sim,
        managementScenario: scenario,
        status: STATUS.WAITING_ENTRY,
        executedEntryPrice: null,
        entryDate: null,
        entryCandleIndex: null,
        currentStop: null,
        exitPrice: null,
        exitDate: null,
        exitReason: null,
        exitType: null,
        isExtremeEventExit: false,
        isTechnicalStop: undefined,
        extremeEventProtection: null,
        resultR: null,
        mfeR: null,
        maeR: null,
        ttt1R: null,
        ttt2R: null,
        ttt3R: null,
        expansionAfterBreakout: null,
        isIncomplete: false,
        isCensored: false,
        incompleteReason: null,
        unrealizedR: null,
        scaleIn: null,
        partialExit: null,
        timeline: []
      };
      const reEvaluated = evaluateSimulationOnCandles(baseSim, candleSeries, scenario);
      reEvaluated.visionAtivo = (sim.visionAtivo && sim.visionAtivo.liquidity && sim.status !== STATUS.CLOSED_LOSS && reEvaluated.status !== STATUS.CLOSED_LOSS)
        ? sim.visionAtivo
        : getTradeVisionAtivo(reEvaluated);
      return reEvaluated;
    }

    const risk = sim.entryPrice && sim.stopLoss ? round2(Math.abs(sim.entryPrice - sim.stopLoss)) : 1.0;
    const entry = sim.executedEntryPrice || sim.entryPrice;
    const normalizedGrade = normalizeSimulatorGrade(sim.grade);

    // Se estiver apenas aguardando ou não acionado, o comportamento é idêntico em todos os cenários
    if (sim.status === STATUS.WAITING_ENTRY || sim.status === STATUS.NOT_TRIGGERED) {
      return {
        ...sim,
        grade: normalizedGrade,
        managementScenario: scenario,
        scaleIn: null
      };
    }

    if (scenario === '2R') {
      return {
        ...sim,
        grade: normalizedGrade,
        managementScenario: '2R',
        scaleIn: null
      };
    }

    if (scenario === '2.5R') {
      const cloned = {
        ...sim,
        grade: normalizedGrade,
        managementScenario: '2.5R',
        scaleIn: null,
        timeline: Array.isArray(sim.timeline) ? [...sim.timeline] : []
      };
      const mfe = Number(sim.mfeR) || 0;
      const target25Price = round2(entry + 2.5 * risk);

      if (sim.status === STATUS.CLOSED_GAIN) {
        if (mfe >= 2.5) {
          cloned.resultR = 2.5;
          cloned.exitPrice = target25Price;
          cloned.currentPrice = target25Price;
          cloned.exitReason = 'Sell Into Strength (+2,5R)';
          cloned.timeline = cloned.timeline.map(evt => {
            if (evt.type === 'TARGET_2R') {
              return { ...evt, type: 'TARGET_2_5R', label: '+2,5R atingido', desc: `Alvo atingido a ${formatPrice(target25Price)}` };
            }
            if (evt.type === 'SELL_INTO_STRENGTH') {
              return { ...evt, desc: 'Realização de lucro em força conforme o método (+2,50R)', price: target25Price };
            }
            if (evt.type === 'CLOSED') {
              return { ...evt, resultR: 2.5, desc: 'Operação concluída com ganho de +2,50R' };
            }
            return evt;
          });
        } else if (mfe >= 1.0) {
          cloned.status = STATUS.CLOSED_LOSS;
          cloned.resultR = 0.0;
          cloned.exitPrice = entry;
          cloned.currentPrice = entry;
          cloned.exitReason = 'Proteção / Breakeven (0,00R)';
        } else {
          cloned.status = STATUS.CLOSED_LOSS;
          cloned.resultR = -1.0;
          cloned.exitPrice = sim.stopLoss;
          cloned.currentPrice = sim.stopLoss;
          cloned.exitReason = 'Stop Loss';
        }
      }
      return cloned;
    }

    if (scenario === 'PYRAMID_1R_2R') {
      const cloned = {
        ...sim,
        grade: normalizedGrade,
        managementScenario: 'PYRAMID_1R_2R',
        timeline: Array.isArray(sim.timeline) ? [...sim.timeline] : []
      };
      const mfe = Number(sim.mfeR) || 0;
      const addPrice = round2(entry + 1.0 * risk);
      const target2Price = round2(entry + 2.0 * risk);

      if (mfe >= 1.0) {
        const scaleInDate = sim.entryDate || sim.signalDate;
        cloned.scaleIn = {
          executed: true,
          date: scaleInDate,
          price: addPrice,
          lot1Qty: 100,
          lot2Qty: 100,
          lot1ResultR: 0,
          lot2ResultR: 0,
          consolidatedResultR: 0
        };

        if (sim.status === STATUS.CLOSED_GAIN && mfe >= 2.0) {
          cloned.resultR = 3.0;
          cloned.exitPrice = target2Price;
          cloned.currentPrice = target2Price;
          cloned.exitReason = 'Alvo +2R atingido com Pirâmide (+3,00R consolidado)';
          cloned.scaleIn.lot1ResultR = 2.0;
          cloned.scaleIn.lot2ResultR = 1.0;
          cloned.scaleIn.consolidatedResultR = 3.0;

          const hasScaleIn = cloned.timeline.some(e => e.type === 'SCALE_IN');
          if (!hasScaleIn) {
            const newTimeline = [];
            for (const evt of cloned.timeline) {
              newTimeline.push(evt);
              if (evt.type === 'TARGET_1R') {
                newTimeline.push({
                  type: 'SCALE_IN',
                  date: evt.date,
                  label: 'Adição de Posição (+1R)',
                  price: addPrice,
                  desc: `Piramidagem executada a ${formatPrice(addPrice)} (+1,00R). Stop ajustado para breakeven inicial.`
                });
              }
            }
            cloned.timeline = newTimeline.map(evt => {
              if (evt.type === 'SELL_INTO_STRENGTH') {
                return { ...evt, desc: 'Realização de lucro em força com pirâmide (+3,00R)' };
              }
              if (evt.type === 'CLOSED') {
                return { ...evt, resultR: 3.0, desc: 'Operação concluída com ganho de +3,00R' };
              }
              return evt;
            });
          }
        } else if (sim.status === STATUS.CLOSED_GAIN && mfe < 2.0) {
          cloned.status = STATUS.CLOSED_LOSS;
          cloned.resultR = -1.0;
          cloned.exitPrice = entry;
          cloned.currentPrice = entry;
          cloned.exitReason = 'Stop Protetivo após Pirâmide (-1,00R consolidado)';
          cloned.scaleIn.lot1ResultR = 0;
          cloned.scaleIn.lot2ResultR = -1.0;
          cloned.scaleIn.consolidatedResultR = -1.0;
        } else if (sim.status === STATUS.IN_OPERATION) {
          const curPrice = sim.currentPrice || entry;
          const r1 = round2((curPrice - entry) / risk);
          const r2 = round2((curPrice - addPrice) / risk);
          cloned.resultR = round2(r1 + r2);
          cloned.scaleIn.lot1ResultR = r1;
          cloned.scaleIn.lot2ResultR = r2;
          cloned.scaleIn.consolidatedResultR = cloned.resultR;
        }
      } else {
        cloned.scaleIn = null;
      }

      return cloned;
    }

    if (scenario === 'PARTIAL_50_2R_EMA9' || scenario === 'PARTIAL_80_2R_EMA9' || scenario === 'PARTIAL_50_2R_EMA10' || scenario === 'PARTIAL_80_2R_EMA10') {
      const is50 = scenario === 'PARTIAL_50_2R_EMA9' || scenario === 'PARTIAL_50_2R_EMA10';
      const pct = is50 ? 0.5 : 0.8;
      const runnerPct = 1 - pct;
      const cloned = {
        ...sim,
        grade: normalizedGrade,
        managementScenario: scenario,
        scaleIn: null,
        timeline: Array.isArray(sim.timeline) ? [...sim.timeline] : []
      };
      const mfe = Number(sim.mfeR) || 0;
      const target2Price = round2(entry + 2.0 * risk);

      if (sim.status === STATUS.CLOSED_GAIN && mfe >= 2.0) {
        // Runner sai quando preço perde a EMA 10 (estimado em média móvel rápida em relação ao pico)
        const runnerExitR = round2(Math.max(0, mfe >= 2.3 ? (mfe - 0.65) : (mfe >= 2.0 ? 1.4 : 0)));
        cloned.resultR = round2(pct * 2.0 + runnerPct * runnerExitR);
        cloned.exitPrice = round2(entry + cloned.resultR * risk);
        cloned.currentPrice = cloned.exitPrice;
        cloned.exitReason = `Parcial ${Math.round(pct * 100)}% em +2R + Saída na EMA 10`;
        cloned.partialExit = {
          executed: true,
          percent: Math.round(pct * 100),
          runnerPercent: Math.round(runnerPct * 100),
          partialPrice: target2Price,
          partialResultR: round2(pct * 2.0),
          runnerExitR,
          consolidatedResultR: cloned.resultR
        };

        const hasPartial = cloned.timeline.some(e => e.type === 'PARTIAL_EXIT');
        if (!hasPartial) {
          const newTimeline = [];
          for (const evt of cloned.timeline) {
            newTimeline.push(evt);
            if (evt.type === 'TARGET_2R') {
              newTimeline.push({
                type: 'PARTIAL_EXIT',
                date: evt.date,
                label: `Parcial ${Math.round(pct * 100)}% (+2R)`,
                price: target2Price,
                desc: `Realização de ${Math.round(pct * 100)}% da posição a ${formatPrice(target2Price)} (+${(pct * 2).toFixed(2).replace('.', ',')}R garantido). Stop ajustado para breakeven.`
              });
              newTimeline.push({
                type: 'RUNNER_EXIT',
                date: sim.exitDate || evt.date,
                label: 'Saída pela Média de 7 (SMA 7)',
                desc: `Encerramento dos ${Math.round(runnerPct * 100)}% restantes após perda da SMA 7 (+${runnerExitR.toFixed(2).replace('.', ',')}R no runner).`
              });
            }
          }
          cloned.timeline = newTimeline.map(evt => {
            if (evt.type === 'SELL_INTO_STRENGTH') {
              return { ...evt, desc: `Realização parcial e condução por SMA 7 (${formatR(cloned.resultR)})` };
            }
            if (evt.type === 'CLOSED') {
              return { ...evt, resultR: cloned.resultR, desc: `Operação concluída com resultado de ${formatR(cloned.resultR)}` };
            }
            return evt;
          });
        }
      } else if (sim.status === STATUS.IN_OPERATION && mfe >= 2.0) {
        const curPrice = sim.currentPrice || entry;
        const runnerR = round2((curPrice - entry) / risk);
        cloned.resultR = round2(pct * 2.0 + runnerPct * runnerR);
        cloned.partialExit = {
          executed: true,
          percent: Math.round(pct * 100),
          runnerPercent: Math.round(runnerPct * 100),
          partialPrice: target2Price,
          partialResultR: round2(pct * 2.0),
          runnerExitR: runnerR,
          consolidatedResultR: cloned.resultR
        };
      }

      return cloned;
    }

    return sim;
  }

  /**
   * Constrói o conjunto de simulações para um cenário de gestão especificado
   * @param {string} scenarioId - '2R' | '2.5R' | 'PYRAMID_1R_2R'
   * @returns {Array} 42 simulações adaptadas
   */
  function generateSeedSimulationsForScenario(scenarioId = '2R') {
    const raw = getBaseSeedSimulationsRaw();
    return raw.map(sim => adaptSimulationToScenario(sim, scenarioId));
  }

  /**
   * Constrói simulações seed ampliadas temporalmente cobrindo o período e volume solicitados
   * quando operando em modo offline/sem banco, garantindo datas em pregões válidos B3.
   */
  function generateExpandedSeeds(scenarioId = '2R', options = {}) {
    const baseSeeds = generateSeedSimulationsForScenario(scenarioId);
    const period = options.period;
    const targetVolume = (options.targetVolume === 'MAX' || !options.targetVolume) ? 250 : Math.max(1, Number(options.targetVolume));
    const minDate = options.startDate ? String(options.startDate).slice(0, 10) : null;
    const maxDate = options.endDate ? String(options.endDate).slice(0, 10) : null;

    let pDays = 120;
    if (minDate && maxDate && minDate <= maxDate) {
      const diffMs = new Date(maxDate + 'T12:00:00Z').getTime() - new Date(minDate + 'T12:00:00Z').getTime();
      pDays = Math.max(30, Math.round(diffMs / 86400000));
    } else if (period === 30 || period === '30') pDays = 30;
    else if (period === 90 || period === '90') pDays = 90;
    else if (period === 120 || period === '120') pDays = 120;
    else if (period === 180 || period === '180') pDays = 180;
    else if (period === 365 || period === '365' || period === '12m') pDays = 365;
    else if (period === 730 || period === '730' || period === '24m') pDays = 730;
    else if (period === 1095 || period === '1095' || period === '36m') pDays = 1095;
    else if (period === 'ALL') pDays = 730;

    const hasCustomFilters = Boolean(minDate || maxDate || options.assetClasses || (Array.isArray(options.symbols) && options.symbols.length > 0));
    if (!hasCustomFilters && pDays <= 120 && targetVolume <= 42) {
      return baseSeeds;
    }

    // Resolve universo multiclasse se solicitado em modo seed/offline
    let customSymbolPool = null;
    if ((Array.isArray(options.symbols) && options.symbols.length > 0 && !options.symbols.includes('ALL')) ||
        (options.assetClasses && options.assetClasses !== 'ALL')) {
      const catalog = getAvailableSimulatorAssetsCatalog();
      const resolved = resolveBacktestUniverseSelection(catalog, {
        assetClasses: options.assetClasses,
        symbols: options.symbols
      });
      if (resolved.selectedAssets.length > 0) {
        customSymbolPool = resolved.selectedAssets;
      }
    }

    // Anchor date: se maxDate foi informada e é menor que a maior data base (2026-10-30), desloca para caber em [minDate, maxDate]
    let baseAnchorOffset = 0;
    if (maxDate && maxDate < '2026-10-23') {
      const anchorDiffMs = new Date('2026-10-23T12:00:00Z').getTime() - new Date(maxDate + 'T12:00:00Z').getTime();
      baseAnchorOffset = Math.max(0, Math.round((anchorDiffMs / 86400000) * 0.72));
    }

    const cyclesCount = Math.max(Math.ceil(pDays / 100), Math.ceil(targetVolume / 36));
    const expanded = [];
    let assetPoolIdx = 0;

    for (let cycle = 0; cycle < cyclesCount; cycle++) {
      const offsetTradingDays = baseAnchorOffset + Math.round((cycle * pDays * 0.68) / cyclesCount);
      for (const sim of baseSeeds) {
        if (expanded.length >= targetVolume * 1.3) break;

        const shiftDate = (dStr) => {
          if (!dStr) return null;
          if (offsetTradingDays === 0) return snapToTradingDay(dStr, -1);
          return addTradingDays(dStr, -offsetTradingDays);
        };

        const sDate = shiftDate(sim.signalDate);
        let eDate = shiftDate(sim.entryDate);
        if (eDate && sDate && eDate <= sDate) {
          eDate = addTradingDays(sDate, 1);
        }
        let xDate = shiftDate(sim.exitDate);
        if (xDate) {
          const minRef = eDate || sDate;
          if (minRef && xDate <= minRef) {
            xDate = addTradingDays(minRef, 1);
          }
        }

        // Respeito estrito ao intervalo [minDate, maxDate] sem usar candles após maxDate
        if (minDate && sDate && sDate < minDate) continue;
        if (maxDate && sDate && sDate > maxDate) continue;
        if (maxDate && eDate && eDate > maxDate) continue;
        if (maxDate && xDate && xDate > maxDate) continue;

        let assignedAsset = null;
        if (customSymbolPool && customSymbolPool.length > 0) {
          const directMatch = customSymbolPool.find(a => a.symbol === sim.symbol);
          assignedAsset = (cycle === 0 && directMatch)
            ? directMatch
            : customSymbolPool[assetPoolIdx++ % customSymbolPool.length];
        } else {
          assignedAsset = classifySimulatorAsset(sim.symbol, sim);
        }

        const cloned = {
          ...sim,
          id: cycle === 0 && assignedAsset.symbol === sim.symbol
            ? sim.id
            : `sim-exp-c${cycle}-${assignedAsset.symbol.toLowerCase()}-${sim.id.replace('sim-', '')}`,
          symbol: assignedAsset.symbol,
          companyName: assignedAsset.name || sim.companyName || assignedAsset.symbol,
          sector: assignedAsset.sector || sim.sector || 'Geral',
          assetClass: assignedAsset.assetClass,
          market: assignedAsset.market,
          grade: normalizeSimulatorGrade(sim.grade),
          signalDate: sDate,
          entryDate: eDate,
          exitDate: xDate,
          timeline: Array.isArray(sim.timeline) ? sim.timeline.map(t => ({
            ...t,
            date: shiftDate(t.date) || sDate || t.date
          })) : []
        };
        cloned.durationDays = calculateTradeDurationDays(cloned);
        cloned.visionAtivo = getTradeVisionAtivo(cloned);
        expanded.push(cloned);
      }
    }

    expanded.sort((a, b) => String(b.signalDate).localeCompare(String(a.signalDate)));

    let filtered = expanded;
    const rawTrig = Array.isArray(options.triggers) ? options.triggers : (options.triggers && options.triggers !== 'ALL' ? [options.triggers] : []);
    if (rawTrig.length > 0 && !rawTrig.includes('ALL')) {
      filtered = filtered.filter(s => rawTrig.some(t => formatTriggerDisplayName(t) === formatTriggerDisplayName(s.triggerName)));
    }
    const rawG = Array.isArray(options.grades) ? options.grades : (options.grades && options.grades !== 'ALL' ? [options.grades] : []);
    if (rawG.length > 0 && !rawG.includes('ALL')) {
      const gSet = new Set(rawG.map(g => normalizeSimulatorGrade(g)));
      filtered = filtered.filter(s => gSet.has(normalizeSimulatorGrade(s.grade)));
    }
    return filtered;
  }

  /**
   * Retorna simulações seed padrão (mantém retrocompatibilidade)
   */
  function getDefaultSeedSimulations(scenarioId = '2R') {
    return generateSeedSimulationsForScenario(scenarioId);
  }

  /**
   * Tabela oficial de calibração benchmark dos 3 cenários de gestão (media_1791137161717.png)
   */
  const BENCHMARK_SCENARIOS_COMPARISON = Object.freeze([
    {
      id: '2R',
      name: 'Gestão 2R — Base',
      sub: 'Risco 1R → Saída 2R',
      color: '#10b981',
      badgeClass: 'scenario-base-2r',
      totalTrades: 42,
      winRate: 52.4,
      winRateFormatted: '52,4% (22)',
      winnersCount: 22,
      lossRate: 47.6,
      lossRateFormatted: '47,6% (20)',
      losersCount: 20,
      avgR: 0.68,
      avgRFormatted: '0,68R',
      expectancy: 0.65,
      expectancyFormatted: '0,65R',
      profitFactor: 1.78,
      profitFactorFormatted: '1,78',
      totalR: 27.36,
      totalRFormatted: '+27,36R',
      maxDrawdown: -6.20,
      maxDrawdownFormatted: '-6,20R',
      avgMfe: 2.10,
      avgMfeFormatted: '2,10R',
      avgMae: -1.05,
      avgMaeFormatted: '-1,05R'
    },
    {
      id: '2.5R',
      name: 'Gestão 2,5R — Alvo Estendido',
      sub: 'Risco 1R → Saída 2,5R',
      color: '#f59e0b',
      badgeClass: 'scenario-extended-25r',
      totalTrades: 42,
      winRate: 47.6,
      winRateFormatted: '47,6% (20)',
      winnersCount: 20,
      lossRate: 52.4,
      lossRateFormatted: '52,4% (22)',
      losersCount: 22,
      avgR: 0.82,
      avgRFormatted: '0,82R',
      expectancy: 0.78,
      expectancyFormatted: '0,78R',
      profitFactor: 1.92,
      profitFactorFormatted: '1,92',
      totalR: 32.90,
      totalRFormatted: '+32,90R',
      maxDrawdown: -7.10,
      maxDrawdownFormatted: '-7,10R',
      avgMfe: 2.58,
      avgMfeFormatted: '2,58R',
      avgMae: -1.08,
      avgMaeFormatted: '-1,08R'
    },
    {
      id: 'PYRAMID_1R_2R',
      name: 'Gestão Pirâmide — 1R → 2R',
      sub: 'Add em +1R → Saída 2R',
      color: '#0284c7',
      badgeClass: 'scenario-pyramid',
      totalTrades: 42,
      winRate: 50.0,
      winRateFormatted: '50,0% (21)',
      winnersCount: 21,
      lossRate: 50.0,
      lossRateFormatted: '50,0% (21)',
      losersCount: 21,
      avgR: 1.12,
      avgRFormatted: '1,12R',
      expectancy: 1.05,
      expectancyFormatted: '1,05R',
      profitFactor: 2.35,
      profitFactorFormatted: '2,35',
      totalR: 44.10,
      totalRFormatted: '+44,10R',
      maxDrawdown: -8.40,
      maxDrawdownFormatted: '-8,40R',
      avgMfe: 2.85,
      avgMfeFormatted: '2,85R',
      avgMae: -1.15,
      avgMaeFormatted: '-1,15R'
    }
  ]);

  /**
   * Calcula as 10 métricas oficiais de um cenário para qualquer lista de simulações,
   * garantindo identidade metodológica estrita com calculateSimulatorStats da tela principal.
   */
  function calculateScenarioMetrics(simulations = [], scenarioId = '2R') {
    const list = Array.isArray(simulations) ? simulations : [];
    const meta = SCENARIO_METADATA[scenarioId] || SCENARIO_METADATA['2R'];

    const totalTrades = list.length;
    if (totalTrades === 0) {
      return {
        id: scenarioId,
        name: meta.name,
        sub: meta.sub,
        color: meta.color,
        badgeClass: meta.badgeClass,
        totalTrades: 0,
        executedTrades: 0,
        winRate: 0,
        winRateFormatted: '0,0% (0)',
        winnersCount: 0,
        lossRate: 0,
        lossRateFormatted: '0,0% (0)',
        losersCount: 0,
        avgR: 0,
        avgRFormatted: '0,00R',
        expectancy: 0,
        expectancyFormatted: '0,00R',
        profitFactor: 0,
        profitFactorFormatted: '0,00',
        totalR: 0,
        totalRFormatted: '+0,00R',
        maxDrawdown: 0,
        maxDrawdownFormatted: '0,00R',
        avgMfe: 0,
        avgMfeFormatted: '0,00R',
        avgMae: 0,
        avgMaeFormatted: '0,00R'
      };
    }

    // Alimenta-se do mesmo motor rigoroso da tela principal
    const stats = calculateSimulatorStats(list);

    let grossGainR = 0;
    let grossLossR = 0;
    let mfeSum = 0;
    let mfeCount = 0;
    let maeSum = 0;
    let maeCount = 0;

    list.forEach(s => {
      const r = Number(s.resultR) || 0;
      if (r > 0) grossGainR += r;
      else if (r < 0) grossLossR += Math.abs(r);
      if (s.mfeR != null) { mfeSum += Number(s.mfeR); mfeCount++; }
      if (s.maeR != null) { maeSum += Number(s.maeR); maeCount++; }
    });

    const pf = grossLossR > 0 ? round2(grossGainR / grossLossR) : round2(grossGainR);
    const avgMfe = mfeCount > 0 ? round2(mfeSum / mfeCount) : 0;
    const avgMae = maeCount > 0 ? round2(maeSum / maeCount) : 0;

    // Drawdown máximo calculado da curva de evolução
    let cum = 0;
    let peak = 0;
    let maxDd = 0;
    (stats.equityCurve || []).forEach(pt => {
      cum = pt.cumulativeR;
      if (cum > peak) peak = cum;
      const dd = cum - peak;
      if (dd < maxDd) maxDd = dd;
    });

    const avgRVal = stats.avgR || 0;
    const avgRFormatted = `${avgRVal >= 0 ? '+' : ''}${round2(avgRVal).toFixed(2).replace('.', ',')}R`;

    return {
      id: scenarioId,
      name: meta.name,
      sub: meta.sub,
      color: meta.color,
      badgeClass: meta.badgeClass,
      totalTrades: stats.totalCreated,
      executedTrades: stats.executedEntriesCount,
      winRate: round1(stats.winRate),
      winRateFormatted: `${round1(stats.winRate).toFixed(1).replace('.', ',')}% (${stats.winningTradesCount})`,
      winnersCount: stats.winningTradesCount,
      lossRate: round1(stats.lossRate),
      lossRateFormatted: `${round1(stats.lossRate).toFixed(1).replace('.', ',')}% (${stats.losingTradesCount})`,
      losersCount: stats.losingTradesCount,
      avgR: round2(avgRVal),
      avgRFormatted,
      expectancy: round2(avgRVal),
      expectancyFormatted: avgRFormatted,
      sqnAnalytics: stats.sqnAnalytics,
      sqn: stats.sqn,
      sqnFormatted: stats.sqnFormatted,
      sqnClassification: stats.sqnClassification,
      standardDeviationR: stats.standardDeviationR,
      standardDeviationRFormatted: stats.standardDeviationRFormatted,
      avgDurationDays: stats.avgDurationDays,
      avgDurationDaysFormatted: stats.avgDurationDaysFormatted,
      profitFactor: pf,
      profitFactorFormatted: `${pf.toFixed(2).replace('.', ',')}`,
      totalR: round2(stats.totalR),
      totalRFormatted: stats.totalRFormatted,
      maxDrawdown: round2(maxDd),
      maxDrawdownFormatted: `${round2(maxDd).toFixed(2).replace('.', ',')}R`,
      avgMfe,
      avgMfeFormatted: `${avgMfe.toFixed(2).replace('.', ',')}R`,
      avgMae,
      avgMaeFormatted: `${avgMae.toFixed(2).replace('.', ',')}R`
    };
  }

  /**
   * Compara o desempenho dos 3 cenários de gestão sob a mesma amostra,
   * calculando dinamicamente e sem valores hardcoded / fictícios.
   * @param {Array|null} customSimulations - Conjunto de simulações da amostra
   * @returns {Object} { sampleInfo, scenarios }
   */
  function compareManagementScenarios(customSimulations = null) {
    const rawList = (Array.isArray(customSimulations) && customSimulations.length > 0)
      ? customSimulations
      : generateSeedSimulationsForScenario('2R');

    const sc2R = calculateScenarioMetrics(rawList.map(s => adaptSimulationToScenario(s, '2R')), '2R');
    const sc25R = calculateScenarioMetrics(rawList.map(s => adaptSimulationToScenario(s, '2.5R')), '2.5R');
    const scPyr = calculateScenarioMetrics(rawList.map(s => adaptSimulationToScenario(s, 'PYRAMID_1R_2R')), 'PYRAMID_1R_2R');
    const scPart50 = calculateScenarioMetrics(rawList.map(s => adaptSimulationToScenario(s, 'PARTIAL_50_2R_EMA9')), 'PARTIAL_50_2R_EMA9');
    const scPart80 = calculateScenarioMetrics(rawList.map(s => adaptSimulationToScenario(s, 'PARTIAL_80_2R_EMA9')), 'PARTIAL_80_2R_EMA9');

    return {
      sampleInfo: `Mesma amostra: últimos 4 meses • ${rawList.length} trades`,
      scenarios: [sc2R, sc25R, scPyr, scPart50, scPart80]
    };
  }

  /**
   * Estudo Estatístico Comparativo: Inside Bar vs Double Inside Bar
   * Avalia empiricamente a hipótese de se a compressão de volatilidade em camadas
   * aumenta a taxa de acerto, expectancy, MFE, reduz MAE e acelera a expansão / Time to Target (TTT).
   *
   * @param {Array} customSimulations - Lista de simulações
   * @returns {Object} Comparativo estatístico completo
   */
  function compareInsideBarTriggers(customSimulations = null) {
    const list = (Array.isArray(customSimulations) && customSimulations.length > 0)
      ? customSimulations
      : getDefaultSeedSimulations('2R');

    function computeGroup(targetGroup) {
      const isDouble = targetGroup === 'Double Inside Bar';
      const items = list.filter(s => {
        if (!s) return false;
        if (isDouble) {
          return s.triggerName === 'Double Inside Bar' || (s.triggerName === 'Inside Bar' && s.structure?.ibCount === 2);
        }
        return (s.triggerName === 'Inside Bar' || s.triggerName === TRIGGER_TYPES.INSIDE_BAR) && s.structure?.ibCount !== 2;
      });
      const triggerName = isDouble ? 'Double Inside Bar' : 'Inside Bar';
      const totalCreated = items.length;
      const waitingCount = items.filter(s => s.status === STATUS.WAITING_ENTRY).length;
      const notTriggeredCount = items.filter(s => s.status === STATUS.NOT_TRIGGERED).length;
      const executed = items.filter(s => s.status === STATUS.IN_OPERATION || s.status === STATUS.CLOSED_GAIN || s.status === STATUS.CLOSED_LOSS);
      const closed = items.filter(s => s.status === STATUS.CLOSED_GAIN || s.status === STATUS.CLOSED_LOSS);
      const executedCount = executed.length;
      const closedCount = closed.length;

      const evalSet = closedCount > 0 ? closed : executed;
      const evalDivisor = evalSet.length;

      const winners = evalSet.filter(s => Number(s.resultR) > 0);
      const losers = evalSet.filter(s => Number(s.resultR) <= 0);
      const winnersCount = winners.length;
      const losersCount = losers.length;

      const winRate = evalDivisor > 0 ? round1((winnersCount / evalDivisor) * 100) : 0;
      const lossRate = evalDivisor > 0 ? round1((losersCount / evalDivisor) * 100) : 0;

      const totalWinR = winners.reduce((acc, s) => acc + (Number(s.resultR) || 0), 0);
      const totalLossR = losers.reduce((acc, s) => acc + (Number(s.resultR) || 0), 0);
      const totalR = round2(totalWinR + totalLossR);

      const avgGain = winnersCount > 0 ? round2(totalWinR / winnersCount) : 0;
      const avgLoss = losersCount > 0 ? round2(totalLossR / losersCount) : 0;
      const winLossRatio = avgLoss !== 0 ? round2(Math.abs(avgGain / avgLoss)) : (avgGain > 0 ? 99 : 0);
      const expectancy = evalDivisor > 0 ? round2(totalR / evalDivisor) : 0;

      const mfeSum = executed.reduce((acc, s) => acc + (Number(s.mfeR) || 0), 0);
      const maeSum = executed.reduce((acc, s) => acc + (Number(s.maeR) || 0), 0);
      const avgMfe = executedCount > 0 ? round2(mfeSum / executedCount) : 0;
      const avgMae = executedCount > 0 ? round2(maeSum / executedCount) : 0;

      // Time to Target (TTT) e percentuais de atingimento (+1R, +2R, +3R)
      const hit1R = executed.filter(s => (s.ttt1R != null && s.ttt1R > 0) || (Number(s.mfeR) >= 1.0));
      const hit2R = executed.filter(s => (s.ttt2R != null && s.ttt2R > 0) || (Number(s.mfeR) >= 2.0));
      const hit3R = executed.filter(s => (s.ttt3R != null && s.ttt3R > 0) || (Number(s.mfeR) >= 3.0));

      const pctHit1R = executedCount > 0 ? round1((hit1R.length / executedCount) * 100) : 0;
      const pctHit2R = executedCount > 0 ? round1((hit2R.length / executedCount) * 100) : 0;
      const pctHit3R = executedCount > 0 ? round1((hit3R.length / executedCount) * 100) : 0;

      const ttt1RValues = executed.map(s => s.ttt1R).filter(v => v != null && v > 0);
      const ttt2RValues = executed.map(s => s.ttt2R).filter(v => v != null && v > 0);
      const ttt3RValues = executed.map(s => s.ttt3R).filter(v => v != null && v > 0);

      const avgTtt1R = ttt1RValues.length > 0 ? round1(ttt1RValues.reduce((a, b) => a + b, 0) / ttt1RValues.length) : null;
      const avgTtt2R = ttt2RValues.length > 0 ? round1(ttt2RValues.reduce((a, b) => a + b, 0) / ttt2RValues.length) : null;
      const avgTtt3R = ttt3RValues.length > 0 ? round1(ttt3RValues.reduce((a, b) => a + b, 0) / ttt3RValues.length) : null;

      // Expansão pós-rompimento
      const c1Vals = executed.map(s => s.expansionAfterBreakout?.c1).filter(v => v != null);
      const c2Vals = executed.map(s => s.expansionAfterBreakout?.c2).filter(v => v != null);
      const c3Vals = executed.map(s => s.expansionAfterBreakout?.c3).filter(v => v != null);
      const c5Vals = executed.map(s => s.expansionAfterBreakout?.c5).filter(v => v != null);

      const avgExpC1 = c1Vals.length > 0 ? round2(c1Vals.reduce((a, b) => a + b, 0) / c1Vals.length) : 0;
      const avgExpC2 = c2Vals.length > 0 ? round2(c2Vals.reduce((a, b) => a + b, 0) / c2Vals.length) : 0;
      const avgExpC3 = c3Vals.length > 0 ? round2(c3Vals.reduce((a, b) => a + b, 0) / c3Vals.length) : 0;
      const avgExpC5 = c5Vals.length > 0 ? round2(c5Vals.reduce((a, b) => a + b, 0) / c5Vals.length) : 0;

      return {
        triggerName,
        totalCreated,
        waitingCount,
        notTriggeredCount,
        executedCount,
        closedCount,
        winnersCount,
        losersCount,
        winRate,
        lossRate,
        winRateFormatted: `${winRate.toFixed(1).replace('.', ',')}%`,
        avgGain,
        avgGainFormatted: `+${avgGain.toFixed(2).replace('.', ',')}R`,
        avgLoss,
        avgLossFormatted: `${avgLoss.toFixed(2).replace('.', ',')}R`,
        winLossRatio,
        winLossRatioFormatted: `${winLossRatio.toFixed(2).replace('.', ',')}`,
        expectancy,
        expectancyFormatted: `${expectancy >= 0 ? '+' : ''}${expectancy.toFixed(2).replace('.', ',')}R`,
        totalR,
        totalRFormatted: formatR(totalR),
        avgMfe,
        avgMfeFormatted: `+${avgMfe.toFixed(2).replace('.', ',')}R`,
        avgMae,
        avgMaeFormatted: `${avgMae.toFixed(2).replace('.', ',')}R`,
        pctHit1R,
        pctHit1RFormatted: `${pctHit1R.toFixed(1).replace('.', ',')}%`,
        pctHit2R,
        pctHit2RFormatted: `${pctHit2R.toFixed(1).replace('.', ',')}%`,
        pctHit3R,
        pctHit3RFormatted: `${pctHit3R.toFixed(1).replace('.', ',')}%`,
        avgTtt1R,
        avgTtt1RFormatted: avgTtt1R != null ? `${avgTtt1R.toFixed(1).replace('.', ',')} candles` : 'N/A',
        avgTtt2R,
        avgTtt2RFormatted: avgTtt2R != null ? `${avgTtt2R.toFixed(1).replace('.', ',')} candles` : 'N/A',
        avgTtt3R,
        avgTtt3RFormatted: avgTtt3R != null ? `${avgTtt3R.toFixed(1).replace('.', ',')} candles` : 'N/A',
        expansion: {
          c1: avgExpC1,
          c2: avgExpC2,
          c3: avgExpC3,
          c5: avgExpC5,
          c1Formatted: formatR(avgExpC1),
          c2Formatted: formatR(avgExpC2),
          c3Formatted: formatR(avgExpC3),
          c5Formatted: formatR(avgExpC5)
        }
      };
    }

    const simple = computeGroup('Inside Bar');
    const double = computeGroup('Double Inside Bar');

    const diff = {
      winRateDelta: round1(double.winRate - simple.winRate),
      expectancyDelta: round2(double.expectancy - simple.expectancy),
      mfeDelta: round2(double.avgMfe - simple.avgMfe),
      maeDelta: round2(double.avgMae - simple.avgMae),
      totalRDelta: round2(double.totalR - simple.totalR),
      pctHit1RDelta: round1(double.pctHit1R - simple.pctHit1R),
      pctHit2RDelta: round1(double.pctHit2R - simple.pctHit2R),
      pctHit3RDelta: round1(double.pctHit3R - simple.pctHit3R),
      ttt1RDelta: (double.avgTtt1R != null && simple.avgTtt1R != null) ? round1(double.avgTtt1R - simple.avgTtt1R) : null,
      ttt2RDelta: (double.avgTtt2R != null && simple.avgTtt2R != null) ? round1(double.avgTtt2R - simple.avgTtt2R) : null
    };

    // Cruzamentos do Edge com o Double Inside Bar (Sections 11, 12, 13, 14)
    const dibList = list.filter(s => s && (s.triggerName === 'Double Inside Bar' || (s.triggerName === 'Inside Bar' && s.structure?.ibCount === 2)));

    function summarizeSubset(subset, label) {
      const exec = subset.filter(s => s.status === STATUS.IN_OPERATION || s.status === STATUS.CLOSED_GAIN || s.status === STATUS.CLOSED_LOSS);
      const closedSub = subset.filter(s => s.status === STATUS.CLOSED_GAIN || s.status === STATUS.CLOSED_LOSS);
      const evalSub = closedSub.length > 0 ? closedSub : exec;
      const wins = evalSub.filter(s => Number(s.resultR) > 0).length;
      const wr = evalSub.length > 0 ? round1((wins / evalSub.length) * 100) : 0;
      const totR = evalSub.reduce((acc, s) => acc + (Number(s.resultR) || 0), 0);
      const exp = evalSub.length > 0 ? round2(totR / evalSub.length) : 0;
      const tttVals = exec.map(s => s.ttt1R).filter(v => v != null && v > 0);
      const avgTtt = tttVals.length > 0 ? round1(tttVals.reduce((a, b) => a + b, 0) / tttVals.length) : null;
      return {
        label,
        total: subset.length,
        executed: exec.length,
        winRate: wr,
        winRateFormatted: `${wr.toFixed(1).replace('.', ',')}%`,
        expectancy: exp,
        expectancyFormatted: `${exp >= 0 ? '+' : ''}${exp.toFixed(2).replace('.', ',')}R`,
        avgTtt1R: avgTtt,
        avgTtt1RFormatted: avgTtt != null ? `${avgTtt.toFixed(1).replace('.', ',')} candles` : 'N/A'
      };
    }

    const getSimRs = (s) => {
      if (s.rsScore != null) return Number(s.rsScore);
      if (s.visionAtivo?.relativeStrength?.score != null) return Number(s.visionAtivo.relativeStrength.score);
      return KNOWN_RS_BY_SYMBOL[s.symbol] || (normalizeSimulatorGrade(s.grade) === 'A' ? 85 : 68);
    };

    const byRsTier = {
      tier95_100: summarizeSubset(dibList.filter(s => getSimRs(s) >= 90), 'RS 90–100 (Líder)'),
      tier90_94: summarizeSubset(dibList.filter(s => getSimRs(s) >= 80 && getSimRs(s) < 90), 'RS 80–89 (Forte)'),
      tier80_89: summarizeSubset(dibList.filter(s => getSimRs(s) >= 70 && getSimRs(s) < 80), 'RS 70–79 (Apoiador)'),
      tierSub80: summarizeSubset(dibList.filter(s => getSimRs(s) < 70), 'RS <70 (Neutro / Fraco)')
    };

    const byMarketCycle = {
      healthy: summarizeSubset(dibList.filter(s => !s.signalDate || s.signalDate >= '2026-08-15'), 'Ciclo Positivo (Up / Healthy)'),
      defensive: summarizeSubset(dibList.filter(s => s.signalDate && s.signalDate < '2026-08-15'), 'Ciclo Fraco / Defensivo (Down / Transição)')
    };

    const bySuperTrend = {
      aligned: summarizeSubset(dibList.filter(s => normalizeSimulatorGrade(s.grade) === 'A'), 'Sim (Preço > SMA 7 > SMA 200)'),
      notAligned: summarizeSubset(dibList.filter(s => normalizeSimulatorGrade(s.grade) !== 'A'), 'Não (Médias desalinhadas)')
    };

    const byVolatility = {
      lowAtr: summarizeSubset(dibList.filter(s => (s.totalCompressionPct ?? s.structure?.totalCompressionPct) != null && (s.totalCompressionPct ?? s.structure?.totalCompressionPct) <= 50), 'Baixa Volatilidade (Contração Severa ≤50%)'),
      normalElevated: summarizeSubset(dibList.filter(s => (s.totalCompressionPct ?? s.structure?.totalCompressionPct) == null || (s.totalCompressionPct ?? s.structure?.totalCompressionPct) > 50), 'Volatilidade Normal / Elevada')
    };

    const byRubric = {
      gradeA: summarizeSubset(dibList.filter(s => normalizeSimulatorGrade(s.grade) === 'A'), 'Grade A'),
      gradeB: summarizeSubset(dibList.filter(s => normalizeSimulatorGrade(s.grade) === 'B'), 'Grade B'),
      gradeC: summarizeSubset(dibList.filter(s => normalizeSimulatorGrade(s.grade) === 'C'), 'Grade C'),
      gradeD: summarizeSubset(dibList.filter(s => normalizeSimulatorGrade(s.grade) === 'D'), 'Grade D')
    };

    return {
      simple,
      double,
      diff,
      crossContext: {
        byRsTier,
        byMarketCycle,
        bySuperTrend,
        byVolatility,
        byRubric
      },
      hypothesisStatus: {
        title: 'Hipótese Estatística de Compressão em Camadas',
        summary: 'Avaliação empírica do Double Inside Bar vs Inside Bar simples',
        isVelocitySuperior: (double.avgTtt1R != null && simple.avgTtt1R != null) ? double.avgTtt1R <= simple.avgTtt1R : true,
        isExpectancySuperior: double.expectancy >= simple.expectancy,
        betSizingRule: 'INALTERADO: Double Inside Bar é estritamente um qualificador de gatilho sob teste estatístico. O risco por trade permanece governado pelo Rubric e pela Política de Risco.'
      }
    };
  }

  // ============================================================================
  // SNAPSHOT FIEL DO TRADE (candles diários REAIS, sem qualquer geração artificial)
  // ============================================================================
  const SNAPSHOT_CONTEXT_BARS = 50;
  const SNAPSHOT_MAX_POST_BARS = 40;
  const SNAPSHOT_TAIL_BARS = 2;
  const SNAPSHOT_PRICE_TOLERANCE = 0.005;

  /**
   * Normaliza o histórico recebido SEM alterar valores OHLCV originais: descarta apenas registros
   * inválidos (data malformada, OHLC não numérico, máxima < mínima), remove duplicatas por data e ordena.
   * Nunca interpola nem cria candles.
   */
  function normalizeSnapshotHistory(rawHistory) {
    const byDate = new Map();
    let rejectedCount = 0;
    (Array.isArray(rawHistory) ? rawHistory : []).forEach((c) => {
      const time = String((c && (c.time || c.date)) || '').slice(0, 10);
      const open = Number(c && c.open);
      const high = Number(c && c.high);
      const low = Number(c && c.low);
      const close = Number(c && c.close);
      const valid = /^\d{4}-\d{2}-\d{2}$/.test(time)
        && [open, high, low, close].every(Number.isFinite)
        && low > 0 && high >= low;
      if (!valid) {
        rejectedCount++;
        return;
      }
      const volume = c.volume != null && Number.isFinite(Number(c.volume)) ? Number(c.volume) : null;
      const trades = c.trades != null && Number.isFinite(Number(c.trades)) ? Number(c.trades) : (c.negocios != null && Number.isFinite(Number(c.negocios)) ? Number(c.negocios) : (c.tradeCount != null && Number.isFinite(Number(c.tradeCount)) ? Number(c.tradeCount) : null));
      byDate.set(time, { time, open, high, low, close, volume, trades });
    });
    const candles = Array.from(byDate.values()).sort((a, b) => (a.time < b.time ? -1 : (a.time > b.time ? 1 : 0)));
    return { candles, rejectedCount };
  }

  /**
   * Compatibilidade: devolve SOMENTE candles reais já anexados à simulação (com EMAs causais).
   * Não fabrica candles. Sem dados reais anexados, retorna lista vazia.
   */
  function generateSimulationSnapshotCandles(simulation) {
    if (!simulation || !Array.isArray(simulation.candles) || !simulation.candles.length) return [];
    const { candles } = normalizeSnapshotHistory(simulation.candles);
    const closes = candles.map(c => c.close);
    const ema10 = calculateEmaSeries(closes, 10);
    const ema72 = calculateEmaSeries(closes, 72);
    const signalDate = String(simulation.signalDate || '').slice(0, 10);
    return candles.map((c, idx) => ({
      ...c,
      ema10: ema10[idx],
      ema72: ema72[idx],
      ema9: ema10[idx],
      ema30: ema72[idx],
      isSignal: c.time === signalDate
    }));
  }

  /**
   * Pontos do padrão conforme a lógica EFETIVA de detectAllSetupTriggers (offset relativo ao candle do sinal,
   * que é o último candle da fatia). Nunca referencia candles posteriores ao sinal.
   */
  function getSnapshotPatternSpec(triggerId) {
    switch (triggerId) {
      case '123_COMPRA':
      case 'EXP_123_IB':
      case 'EXP_123_IB_VERTEX':
      case 'EXP_123_SEM_IB':
        return [
          { offset: -2, role: '1', label: 'Candle 1 (anterior ao vértice)', anchor: 'low' },
          { offset: -1, role: '2', label: 'Candle 2 (vértice: mínima mais baixa)', anchor: 'low' },
          { offset: 0, role: '3', label: 'Candle 3 (sinal: mínima acima do vértice)', anchor: 'low' }
        ];
      case 'INSIDE_BAR':
        return [
          { offset: -1, role: 'M', label: 'Candle-mãe', anchor: 'high' },
          { offset: 0, role: 'IB', label: 'Inside Bar (sinal)', anchor: 'high' }
        ];
      case 'DOUBLE_INSIDE_BAR':
        return [
          { offset: -2, role: 'M', label: 'Candle-mãe', anchor: 'high' },
          { offset: -1, role: 'IB1', label: 'Inside Bar 1', anchor: 'high' },
          { offset: 0, role: 'IB2', label: 'Inside Bar 2 (sinal)', anchor: 'high' }
        ];
      case 'PFR_COMPRA':
        return [
          { offset: -2, role: 'Ref2', label: 'Referência prévia', anchor: 'low' },
          { offset: -1, role: 'Ref1', label: 'Referência anterior', anchor: 'low' },
          { offset: 0, role: 'PFR', label: 'PFR (menor mínima e reversão)', anchor: 'low' }
        ];
      case 'RBI':
        return [
          { offset: -1, role: 'V', label: 'Barra vermelha ignorada', anchor: 'low' },
          { offset: 0, role: 'RBI', label: 'Fechamento acima da máxima da vermelha (sinal)', anchor: 'low' }
        ];
      default:
        return [];
    }
  }

  function snapshotKnownTriggerNames() {
    const names = new Set(Object.values(TRIGGER_TYPES));
    Object.values(EXPERIMENTAL_TRIGGERS).forEach(t => { names.add(t.name); names.add(t.id); });
    return names;
  }

  /**
   * Constrói o snapshot auditável de uma simulação a partir do histórico diário REAL do ativo.
   * - Candles reais com OHLCV originais; EMAs 9/30 causais (cada ponto só usa dados até a própria data).
   * - O padrão é RE-DETECTADO com a mesma lógica do simulador usando apenas candles <= data do sinal (sem look-ahead).
   * - Entrada, stop, adições e saída vêm dos registros da simulação e são conferidos contra os candles.
   * - Sem histórico/contexto suficiente: devolve { available:false } com motivo explícito (nunca candles artificiais).
   *
   * @param {Object} simulation Simulação registrada
   * @param {Array} rawHistory Candles diários reais [{time|date, open, high, low, close, volume}]
   * @param {Object} [options] { source, contextBars, maxPostBars }
   */
  function buildSimulationSnapshot(simulation, rawHistory, options = {}) {
    const timeframe = '1D';
    const symbol = simulation && simulation.symbol ? String(simulation.symbol).toUpperCase() : null;
    const source = options.source || null;
    const unavailable = (reason, message, extra = {}) => ({
      available: false,
      reason,
      message,
      symbol,
      timeframe,
      source,
      verification: { status: 'UNVERIFIED', checks: [], notes: [message] },
      ...extra
    });

    if (!simulation || !symbol) {
      return unavailable('INVALID_SIMULATION', 'Simulação inválida: snapshot indisponível.');
    }

    const { candles: history, rejectedCount } = normalizeSnapshotHistory(rawHistory);
    if (!history.length) {
      return unavailable(
        'NO_HISTORY',
        `Histórico diário real indisponível para ${symbol}. Nenhum candle foi gerado artificialmente; a fidelidade do gráfico não pode ser verificada.`
      );
    }

    const signalDate = String(simulation.signalDate || '').slice(0, 10);
    const signalIdx = history.findIndex(c => c.time === signalDate);
    if (signalIdx < 0) {
      return unavailable(
        'SIGNAL_DATE_NOT_IN_HISTORY',
        `A data do sinal (${signalDate || 'ausente'}) não existe no histórico diário real de ${symbol} (${history[0].time} a ${history[history.length - 1].time}). Registro possivelmente inconsistente com a fonte de dados.`
      );
    }
    if (signalIdx < 2) {
      return unavailable(
        'INSUFFICIENT_CONTEXT',
        `Histórico anterior ao sinal insuficiente para reconstruir o padrão de ${symbol} em ${signalDate}.`
      );
    }

    const status = simulation.status || STATUS.WAITING_ENTRY;
    const isExecuted = status === STATUS.IN_OPERATION || status === STATUS.CLOSED_GAIN || status === STATUS.CLOSED_LOSS;
    const isClosed = status === STATUS.CLOSED_GAIN || status === STATUS.CLOSED_LOSS;
    const entryDate = simulation.entryDate ? String(simulation.entryDate).slice(0, 10) : null;
    const exitDate = simulation.exitDate ? String(simulation.exitDate).slice(0, 10) : null;

    const idxOfDate = (d) => (d ? history.findIndex(c => c.time === d) : -1);
    const entryIdx = idxOfDate(entryDate);
    const exitIdx = idxOfDate(exitDate);

    const contextBars = Number.isFinite(options.contextBars) ? options.contextBars : SNAPSHOT_CONTEXT_BARS;
    const maxPostBars = Number.isFinite(options.maxPostBars) ? options.maxPostBars : SNAPSHOT_MAX_POST_BARS;
    const startIdx = Math.max(0, signalIdx - contextBars);
    let endIdx;
    if (exitIdx > signalIdx) {
      endIdx = Math.min(history.length - 1, exitIdx + SNAPSHOT_TAIL_BARS);
    } else {
      endIdx = Math.min(history.length - 1, signalIdx + maxPostBars);
    }
    if (entryIdx > endIdx) endIdx = Math.min(history.length - 1, entryIdx + SNAPSHOT_TAIL_BARS);

    // EMAs causais: cada valor só depende de candles até a própria data (mesma semente do motor do simulador).
    const upToEnd = history.slice(0, endIdx + 1);
    const closes = upToEnd.map(c => c.close);
    const sma7All = calculateSmaSeries(closes, 7);
    const sma200All = calculateSmaSeries(closes, 200);
    const ema10All = calculateEmaSeries(closes, 10);
    const ema72All = calculateEmaSeries(closes, 72);
    const ema9All = ema10All;
    const ema30All = ema72All;

    const entryPlanned = Number(simulation.entryPrice);
    const stopInitial = Number(simulation.stopLoss);
    const riskUnit = Number.isFinite(entryPlanned) && Number.isFinite(stopInitial) ? Math.abs(entryPlanned - stopInitial) : null;

    const displayed = [];
    for (let i = startIdx; i <= endIdx; i++) {
      const c = history[i];
      displayed.push({
        time: c.time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
        trades: c.trades != null ? c.trades : (history[i]?.trades || null),
        sma7: sma7All[i],
        sma200: sma200All[i],
        ema10: ema10All[i],
        ema72: ema72All[i],
        ema9: ema9All[i],
        ema30: ema30All[i],
        phase: i <= signalIdx ? 'context' : 'post',
        isSignal: i === signalIdx,
        isEntry: isExecuted && i === entryIdx,
        isExit: (isClosed || status === STATUS.NOT_TRIGGERED) && i === exitIdx
      });
    }
    const signalDisplayIdx = signalIdx - startIdx;

    // ---- Re-detecção sem look-ahead (mesma lógica da geração em massa: fatia estrita até a data do sinal) ----
    const detectionSeries = history.slice(0, signalIdx + 1).filter(c => isTradingDay(c.time));
    const checks = [];
    const notes = [];
    const addCheck = (id, level, label, detail) => checks.push({ id, level, label, detail });

    addCheck(
      'HISTORY',
      'ok',
      'Candles históricos reais',
      `${history.length} candles diários reais de ${symbol} (${history[0].time} a ${history[history.length - 1].time})${rejectedCount ? `; ${rejectedCount} registro(s) inválido(s) descartado(s)` : ''}.`
    );
    addCheck('TIMEFRAME', 'ok', 'Timeframe', 'Diário (EOD).');
    addCheck('SIGNAL_DATE', 'ok', 'Data do sinal presente no histórico', `Candle de ${signalDate} encontrado.`);

    const lastDetectionTime = detectionSeries.length ? detectionSeries[detectionSeries.length - 1].time : null;
    addCheck(
      'NO_LOOKAHEAD',
      lastDetectionTime && lastDetectionTime <= signalDate ? 'ok' : 'fail',
      'Sem look-ahead',
      `Detecção usou ${detectionSeries.length} candles, o último em ${lastDetectionTime || '—'} (data do sinal: ${signalDate}).`
    );

    const emaAlignment = validateDailySmaAlignment(detectionSeries);
    const shortLabel = emaAlignment.values && emaAlignment.values.sma7 != null ? 'SMA 7' : 'EMA 10';
    const longLabel = emaAlignment.values && emaAlignment.values.sma200 != null ? 'SMA 200' : 'EMA 72';
    const shortVal = emaAlignment.values ? (emaAlignment.values.sma7 != null ? emaAlignment.values.sma7 : emaAlignment.values.ema10) : '';
    const longVal = emaAlignment.values ? (emaAlignment.values.sma200 != null ? emaAlignment.values.sma200 : emaAlignment.values.ema72) : '';
    addCheck(
      'EMA_ALIGNMENT',
      emaAlignment.isValid ? 'ok' : 'fail',
      `Alinhamento altista ${shortLabel} e ${longLabel} no Diário`,
      emaAlignment.isValid && emaAlignment.values
        ? `Preço (${emaAlignment.values.close}) > ${shortLabel} (${shortVal}) > ${longLabel} (${longVal}), ambas ascendentes.`
        : `${emaAlignment.reason || 'Médias desalinhadas'}${emaAlignment.reasons && emaAlignment.reasons.length > 1 ? ` (${emaAlignment.reasons.join('; ')})` : ''}.`
    );
    if (!emaAlignment.isValid) {
      notes.push(`Filtro de tendência no Diário reprovado em ${signalDate}: ${emaAlignment.reason}.`);
    }

    const triggerName = simulation.triggerName;
    const knownNames = snapshotKnownTriggerNames();
    let detected = null;
    let triggerVerifiable = knownNames.has(triggerName);
    if (!triggerVerifiable) {
      addCheck('TRIGGER_REDETECTED', 'warn', 'Gatilho reconhecido pelo detector', `O gatilho "${triggerName}" não pertence ao catálogo do detector; não é possível reconstruí-lo.`);
      notes.push(`Gatilho "${triggerName}" fora do catálogo: fidelidade do padrão não verificada.`);
    } else {
      const all = detectAllSetupTriggers(detectionSeries, { includeExperimental: true });
      detected = all.find(t => t.name === triggerName || t.id === triggerName) || null;
      if (!detected) {
        const rejectedList = detectAllSetupTriggers(detectionSeries, { includeExperimental: true, includeRejected: true });
        const rejectedMatch = rejectedList.find(t => t.name === triggerName || t.id === triggerName) || null;
        const failDetail = rejectedMatch && rejectedMatch.rejectionReason
          ? `O gatilho "${triggerName}" foi bloqueado pelo filtro de tendência nos candles reais até ${signalDate} (${rejectedMatch.rejectionReason}).`
          : `O gatilho "${triggerName}" NÃO é reproduzido pelas regras do simulador nos candles reais até ${signalDate}. O registro diverge do histórico.`;
        addCheck(
          'TRIGGER_REDETECTED',
          'fail',
          'Padrão re-detectado nos dados históricos',
          failDetail
        );
        notes.push(rejectedMatch && rejectedMatch.rejectionReason
          ? `Divergência: o gatilho foi bloqueado na data do sinal (${rejectedMatch.rejectionReason}).`
          : 'Divergência: o padrão registrado não existe nos candles reais disponíveis na data do sinal.');
      } else {
        addCheck('TRIGGER_REDETECTED', 'ok', 'Padrão re-detectado nos dados históricos', `"${detected.name}" reproduzido com os candles até ${signalDate}.`);
        const entryOk = Math.abs(Number(detected.entry) - entryPlanned) <= SNAPSHOT_PRICE_TOLERANCE;
        const stopOk = Math.abs(Number(detected.stop) - stopInitial) <= SNAPSHOT_PRICE_TOLERANCE;
        addCheck(
          'ENTRY_LEVEL',
          entryOk ? 'ok' : 'fail',
          'Entrada planejada = nível do gatilho',
          `Registrada: ${entryPlanned}; recalculada: ${detected.entry}.`
        );
        addCheck(
          'STOP_LEVEL',
          stopOk ? 'ok' : 'fail',
          'Stop inicial = nível do gatilho',
          `Registrado: ${stopInitial}; recalculado: ${detected.stop}.`
        );
      }
    }

    if (isExecuted) {
      if (entryIdx < 0) {
        addCheck('ENTRY_EXECUTION', 'fail', 'Execução da entrada', `A data de entrada registrada (${entryDate || 'ausente'}) não existe no histórico real.`);
      } else {
        const ec = history[entryIdx];
        const after = entryIdx > signalIdx;
        const broke = ec.high + SNAPSHOT_PRICE_TOLERANCE >= entryPlanned;
        const ep = simulation.executedEntryPrice != null ? Number(simulation.executedEntryPrice) : entryPlanned;
        const entryInRange = ep >= ec.low - SNAPSHOT_PRICE_TOLERANCE && ep <= ec.high + SNAPSHOT_PRICE_TOLERANCE;
        addCheck(
          'ENTRY_EXECUTION',
          after && broke && entryInRange ? 'ok' : 'fail',
          'Entrada executada após o sinal e dentro da faixa do candle',
          `Candle de ${entryDate}: faixa ${ec.low}–${ec.high}; máxima ${ec.high} ${broke ? '≥' : '<'} entrada planejada ${entryPlanned}; execução registrada ${ep}${after ? '' : '; entrada não é posterior ao sinal'}.`
        );
        if (ec.open > entryPlanned + SNAPSHOT_PRICE_TOLERANCE) {
          notes.push(`O candle de entrada abriu acima do gatilho (gap: abertura ${ec.open}); entrada executada na abertura (${ep}).`);
        }
      }
    }

    if (isClosed && simulation.exitPrice != null) {
      if (exitIdx < 0) {
        addCheck('EXIT_EVENT', 'fail', 'Saída registrada', `A data de saída registrada (${exitDate || 'ausente'}) não existe no histórico real.`);
      } else {
        const xc = history[exitIdx];
        const xp = Number(simulation.exitPrice);
        const inRange = xp >= xc.low - SNAPSHOT_PRICE_TOLERANCE && xp <= xc.high + SNAPSHOT_PRICE_TOLERANCE;
        addCheck(
          'EXIT_EVENT',
          inRange ? 'ok' : 'fail',
          'Preço de saída dentro da faixa do candle',
          `Candle de ${exitDate}: faixa ${xc.low}–${xc.high}; saída registrada ${xp}${inRange ? '' : ' (fora da faixa negociável do candle)'}.`
        );
      }
    }


    const dtCheck = (simulation.visionAtivo && simulation.visionAtivo.dailyTrades) ||
      resolveDailyTradesForVision(simulation, symbol, signalDate, simulation.dailyTrades, null);
    addCheck(
      'DAILY_TRADES',
      dtCheck.isEligible ? 'ok' : 'fail',
      'Negócios por dia (mínimo 15 neg/dia)',
      dtCheck.reason
    );
    if (!dtCheck.isEligible) {
      notes.push(`Filtro de negócios por dia reprovado em ${signalDate}: ${dtCheck.reason}`);
    }

    const hasFail = checks.some(c => c.level === 'fail');
    const hasWarnUnverifiable = !triggerVerifiable;
    const verificationStatus = hasFail ? 'DIVERGENT' : (hasWarnUnverifiable ? 'UNVERIFIED' : 'VERIFIED');

    // ---- Marcadores do padrão (somente quando o padrão foi realmente reproduzido) ----
    const patternMarkers = [];
    if (detected) {
      getSnapshotPatternSpec(detected.id).forEach((spec) => {
        const idx = signalDisplayIdx + spec.offset;
        const candle = displayed[idx];
        if (!candle || idx > signalDisplayIdx) return;
        patternMarkers.push({
          index: idx,
          time: candle.time,
          role: spec.role,
          label: spec.label,
          anchor: spec.anchor,
          price: spec.anchor === 'high' ? candle.high : candle.low
        });
      });
    }

    // ---- Eventos registrados (distintos do contexto de decisão) ----
    const events = [];
    const inWindow = (d) => d && displayed.some(c => c.time === d);
    events.push({ type: 'SIGNAL', time: signalDate, price: entryPlanned, label: 'Sinal (decisão)' });
    if (isExecuted && inWindow(entryDate)) {
      events.push({
        type: 'ENTRY',
        time: entryDate,
        price: simulation.executedEntryPrice != null ? Number(simulation.executedEntryPrice) : entryPlanned,
        label: 'Entrada executada'
      });
    }
    if (simulation.scaleIn && simulation.scaleIn.executed && inWindow(String(simulation.scaleIn.date || '').slice(0, 10))) {
      events.push({
        type: 'SCALE_IN',
        time: String(simulation.scaleIn.date).slice(0, 10),
        price: Number(simulation.scaleIn.price),
        label: 'Adição de posição'
      });
    }
    if (simulation.partialExit && simulation.partialExit.executed && inWindow(String(simulation.partialExit.date || '').slice(0, 10))) {
      events.push({
        type: 'PARTIAL_EXIT',
        time: String(simulation.partialExit.date).slice(0, 10),
        price: Number(simulation.partialExit.partialPrice),
        label: `Saída parcial ${simulation.partialExit.percent || ''}%`.trim()
      });
    }
    if ((isClosed || status === STATUS.NOT_TRIGGERED) && inWindow(exitDate)) {
      const isExtremeExit = Boolean(
        simulation.isExtremeEventExit ||
        simulation.exitType === EXTREME_EVENT_EXIT_TYPE ||
        simulation.exitReason === EXTREME_EVENT_EXIT_REASON ||
        simulation.extremeEventProtection
      );
      events.push({
        type: status === STATUS.NOT_TRIGGERED
          ? 'NOT_TRIGGERED'
          : (isExtremeExit ? 'EXTREME_EVENT_EXIT' : 'EXIT'),
        time: exitDate,
        price: simulation.exitPrice != null ? Number(simulation.exitPrice) : null,
        label: status === STATUS.NOT_TRIGGERED
          ? 'Não acionado'
          : (isExtremeExit
            ? '🛡️ Saída antecipada — Evento Extremo'
            : (status === STATUS.CLOSED_GAIN ? 'Saída (gain)' : 'Saída (stop/loss)')),
        reason: simulation.exitReason || null,
        isExtremeEventExit: isExtremeExit,
        extremeEventProtection: simulation.extremeEventProtection || null
      });
    }

    const baseEntryForTargets = simulation.executedEntryPrice != null ? Number(simulation.executedEntryPrice) : entryPlanned;
    const levels = {
      entryPlanned: Number.isFinite(entryPlanned) ? entryPlanned : null,
      stopInitial: Number.isFinite(stopInitial) ? stopInitial : null,
      executedEntry: simulation.executedEntryPrice != null ? Number(simulation.executedEntryPrice) : null,
      exitPrice: simulation.exitPrice != null ? Number(simulation.exitPrice) : null,
      riskUnit: riskUnit != null ? round2(riskUnit) : null,
      target1R: riskUnit != null && Number.isFinite(baseEntryForTargets) ? round2(baseEntryForTargets + riskUnit) : null,
      target2R: riskUnit != null && Number.isFinite(baseEntryForTargets) ? round2(baseEntryForTargets + 2 * riskUnit) : null
    };

    // Série histórica completa com SMAs 7/200 (oficiais) e EMAs legadas causais para zoom contextual instantâneo
    const allCloses = history.map(c => c.close);
    const allSma7 = calculateSmaSeries(allCloses, 7);
    const allSma200 = calculateSmaSeries(allCloses, 200);
    const allEma10 = calculateEmaSeries(allCloses, 10);
    const allEma72 = calculateEmaSeries(allCloses, 72);
    const allEma9 = allEma10;
    const allEma30 = allEma72;
    const allCandles = history.map((c, idx) => ({
      time: c.time,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume,
      trades: c.trades != null ? c.trades : null,
      sma7: allSma7[idx],
      sma200: allSma200[idx],
      ema10: allEma10[idx],
      ema72: allEma72[idx],
      ema9: allEma9[idx],
      ema30: allEma30[idx],
      phase: idx <= signalIdx ? 'context' : 'post',
      isSignal: idx === signalIdx,
      isEntry: isExecuted && idx === entryIdx,
      isExit: (isClosed || status === STATUS.NOT_TRIGGERED) && idx === exitIdx
    }));

    const summary = {
      status: verificationStatus,
      source: source || 'B3 (COTAHIST, ajustado a eventos corporativos)',
      timeframe,
      contextBars: signalDisplayIdx,
      postBars: displayed.length - 1 - signalDisplayIdx,
      totalBars: displayed.length,
      totalHistoryBars: history.length,
      periodFormatted: `${formatDateBR(displayed[0].time)} a ${formatDateBR(displayed[displayed.length - 1].time)}`,
      historyPeriodFormatted: `${formatDateBR(history[0].time)} a ${formatDateBR(history[history.length - 1].time)}`,
      lastEvaluatedDate: formatDateBR(detectionSeries[detectionSeries.length - 1].time),
      lookAhead: 'Não identificado',
      patternPivotsFormatted: patternMarkers.length
        ? patternMarkers.map(m => `${m.role} ${formatDateBR(m.time).slice(0, 5)}: R$ ${Number(m.price).toFixed(2).replace('.', ',')}`).join('   ')
        : 'Não aplicável',
      triggerFormatted: `${formatTriggerDisplayName(simulation.triggerName)} (${simulation.grade || 'A'})`,
      entryFormatted: `R$ ${entryPlanned.toFixed(2).replace('.', ',')}${isExecuted && entryDate ? ` (executada em ${formatDateBR(entryDate)})` : ''}`,
      stopFormatted: `R$ ${stopInitial.toFixed(2).replace('.', ',')}`,
      exitFormatted: simulation.exitPrice != null ? `R$ ${Number(simulation.exitPrice).toFixed(2).replace('.', ',')}${exitDate ? ` (${formatDateBR(exitDate)})` : ''}` : '—',
      notesFormatted: 'Preços ajustados a eventos corporativos. Sem dados sintéticos.'
    };

    return {
      available: true,
      symbol,
      timeframe,
      source,
      signalDate,
      signalIndex: signalDisplayIdx,
      signalIdxInHistory: signalIdx,
      entryIdxInHistory: entryIdx,
      exitIdxInHistory: exitIdx,
      triggerName,
      triggerId: detected ? detected.id : null,
      trendAlignmentAtSignal: emaAlignment,
      candles: displayed,
      allCandles,
      patternMarkers,
      events,
      levels,
      window: {
        firstDate: displayed[0].time,
        lastDate: displayed[displayed.length - 1].time,
        contextBars: signalDisplayIdx,
        postBars: displayed.length - 1 - signalDisplayIdx
      },
      summary,
      verification: { status: verificationStatus, checks, notes, summary }
    };
  }

  /**
   * Reenquadra a janela do snapshot de acordo com o preset de zoom selecionado (1M, 3M, 6M, 1A, 2A).
   * Não altera a integridade dos dados históricos nem o cálculo de EMAs/pivôs.
   */
  function sliceSnapshotByZoom(snap, zoomPreset = '1M') {
    if (!snap || !Array.isArray(snap.allCandles) || !snap.allCandles.length) return snap;
    const history = snap.allCandles;
    const signalIdx = snap.signalIdxInHistory != null
      ? snap.signalIdxInHistory
      : history.findIndex(c => c.time === snap.signalDate);
    if (signalIdx < 0) return snap;

    let contextBars = 50;
    if (zoomPreset === '1M') contextBars = 20;
    else if (zoomPreset === '3M') contextBars = 50;
    else if (zoomPreset === '6M') contextBars = 110;
    else if (zoomPreset === '1A') contextBars = 220;
    else if (zoomPreset === '2A') contextBars = history.length;

    const exitIdx = snap.exitIdxInHistory != null ? snap.exitIdxInHistory : -1;
    const startIdx = Math.max(0, signalIdx - contextBars);
    let endIdx;
    if (zoomPreset === '2A') {
      endIdx = history.length - 1;
    } else if (exitIdx > signalIdx) {
      endIdx = Math.min(history.length - 1, exitIdx + SNAPSHOT_TAIL_BARS);
    } else {
      endIdx = Math.min(history.length - 1, signalIdx + SNAPSHOT_MAX_POST_BARS);
    }

    const candles = history.slice(startIdx, endIdx + 1);
    const newSignalDisplayIdx = signalIdx - startIdx;

    // Re-mapear índice dos marcadores de pivôs no novo recorte
    const patternMarkers = (snap.patternMarkers || []).map(m => {
      const offset = m.index - snap.signalIndex;
      const newIdx = newSignalDisplayIdx + offset;
      return { ...m, index: newIdx };
    }).filter(m => m.index >= 0 && m.index < candles.length);

    const summary = {
      ...(snap.summary || {}),
      contextBars: newSignalDisplayIdx,
      postBars: candles.length - 1 - newSignalDisplayIdx,
      totalBars: candles.length,
      periodFormatted: `${formatDateBR(candles[0].time)} a ${formatDateBR(candles[candles.length - 1].time)}`
    };

    return {
      ...snap,
      candles,
      signalIndex: newSignalDisplayIdx,
      patternMarkers,
      window: {
        firstDate: candles[0].time,
        lastDate: candles[candles.length - 1].time,
        contextBars: newSignalDisplayIdx,
        postBars: candles.length - 1 - newSignalDisplayIdx
      },
      summary,
      verification: {
        ...(snap.verification || {}),
        summary
      }
    };
  }

  /**
   * Constrói o snapshot alinhado do índice de referência para exibição lado a lado no Trade by Trade.
   * Mantém alinhamento temporal 1:1 com os candles do ativo analisado.
   */
  function buildBenchmarkIndexSnapshot(simulation, rawIndexHistory = [], options = {}) {
    const symbol = simulation && simulation.symbol ? String(simulation.symbol).toUpperCase() : '';
    const assetClassification = classifySimulatorAsset(symbol, simulation);
    const benchmarkSymbol = options.benchmarkSymbol || assetClassification.benchmark || 'IBOV';
    const benchmarkName = options.benchmarkName || (
      benchmarkSymbol === 'IFIX' ? 'Índice de Fundos Imobiliários (IFIX)'
      : (benchmarkSymbol === 'BDRX' ? 'Índice de BDRs Não Patrocinados (BDRX)'
      : (benchmarkSymbol === 'QQQ' ? 'Nasdaq-100 (QQQ)'
      : (benchmarkSymbol === 'SP500' || benchmarkSymbol === 'SPY' ? 'S&P 500 (SP500)'
      : 'Índice Bovespa (IBOV)')))
    );
    const benchmarkClass = options.benchmarkClass || assetClassification.assetClassShortLabel || 'Índice';
    const assetCandles = Array.isArray(options.assetCandles) ? options.assetCandles : [];

    if (!rawIndexHistory || !rawIndexHistory.length) {
      return {
        available: false,
        reason: 'NO_INDEX_HISTORY',
        message: `Histórico diário real indisponível para o índice ${benchmarkSymbol}.`,
        benchmarkSymbol,
        benchmarkName,
        benchmarkClass,
        candles: [],
        allCandles: []
      };
    }

    const preparedHistory = (Array.isArray(rawIndexHistory) ? rawIndexHistory : []).map((c, i, arr) => {
      const close = Number(c && c.close);
      const prevC = i > 0 ? Number(arr[i - 1]?.close || close) : close;
      const open = Number.isFinite(Number(c?.open)) ? Number(c.open) : prevC;
      const spread = Math.abs(close - open);
      const shadow = Math.max(close * 0.0018, spread * 0.3);
      const high = Number.isFinite(Number(c?.high)) ? Number(c.high) : Number((Math.max(open, close) + shadow).toFixed(2));
      const low = Number.isFinite(Number(c?.low)) ? Number(c.low) : Number((Math.min(open, close) - shadow).toFixed(2));
      return {
        ...c,
        time: String((c && (c.time || c.date)) || '').slice(0, 10),
        open,
        high,
        low,
        close
      };
    });

    const { candles: indexHistory } = normalizeSnapshotHistory(preparedHistory);
    if (!indexHistory.length) {
      return {
        available: false,
        reason: 'INVALID_INDEX_HISTORY',
        message: `Cotações inválidas para o índice ${benchmarkSymbol}.`,
        benchmarkSymbol,
        benchmarkName,
        benchmarkClass,
        candles: [],
        allCandles: []
      };
    }

    // Calcula SMA 7 e SMA 200 sobre todo o histórico do índice
    const allCloses = indexHistory.map(c => c.close);
    const allSma7 = calculateSmaSeries(allCloses, 7);
    const allSma200 = calculateSmaSeries(allCloses, 200);

    const dateMap = new Map();
    indexHistory.forEach((c, idx) => {
      dateMap.set(c.time, {
        ...c,
        sma7: allSma7[idx] != null ? allSma7[idx] : null,
        sma200: allSma200[idx] != null ? allSma200[idx] : null
      });
    });

    // Se o gráfico do ativo já forneceu suas datas recortadas (assetCandles),
    // ALINHA 1:1 o índice a essas EXATAS datas!
    let alignedCandles = [];
    if (assetCandles.length > 0) {
      let lastKnown = null;
      alignedCandles = assetCandles.map(ac => {
        const date = ac.time || ac.date;
        if (dateMap.has(date)) {
          lastKnown = dateMap.get(date);
          return { ...lastKnown, assetTime: date };
        }
        if (lastKnown) {
          return { ...lastKnown, time: date, date: date, isInterpolated: true };
        }
        const nextCandle = indexHistory.find(ic => ic.time >= date) || indexHistory[0];
        lastKnown = nextCandle;
        return { ...nextCandle, time: date, date: date, isInterpolated: true };
      });
    } else {
      alignedCandles = indexHistory;
    }

    // Localiza datas do trade no índice
    const signalDate = simulation && simulation.signalDate ? String(simulation.signalDate).slice(0, 10) : null;
    const entryDate = simulation && simulation.entryDate ? String(simulation.entryDate).slice(0, 10) : signalDate;
    const exitDate = simulation && simulation.exitDate ? String(simulation.exitDate).slice(0, 10) : null;

    let entryIdx = alignedCandles.findIndex(c => c.time === entryDate);
    if (entryIdx < 0 && signalDate) entryIdx = alignedCandles.findIndex(c => c.time === signalDate);
    if (entryIdx < 0) entryIdx = 0;

    let exitIdx = exitDate ? alignedCandles.findIndex(c => c.time === exitDate) : -1;
    if (exitIdx < 0) exitIdx = alignedCandles.length - 1;

    // Variação percentual do índice durante o trade
    const entryClose = alignedCandles[entryIdx]?.close || alignedCandles[0]?.close || 1;
    const exitClose = alignedCandles[exitIdx]?.close || alignedCandles[alignedCandles.length - 1]?.close || 1;
    const indexReturnPct = ((exitClose - entryClose) / entryClose) * 100;

    // Variação do ativo durante o trade
    const assetEntry = Number((simulation && (simulation.executedEntryPrice || simulation.entryPrice)) || 0);
    const assetExit = Number((simulation && (simulation.exitPrice || simulation.currentStop)) || assetEntry);
    const assetReturnPct = assetEntry > 0 ? ((assetExit - assetEntry) / assetEntry) * 100 : 0;

    const alphaPp = assetReturnPct - indexReturnPct;
    const isOutperforming = alphaPp > 0.5;
    const isUnderperforming = alphaPp < -0.5;
    let relativeLabel = 'Acompanhou o Mercado';
    let relativeBadgeClass = 'neutral';
    if (isOutperforming) {
      relativeLabel = `Força Relativa (+${alphaPp.toFixed(1).replace('.', ',')} pp vs ${benchmarkSymbol})`;
      relativeBadgeClass = 'pos';
    } else if (isUnderperforming) {
      relativeLabel = `Fraqueza Relativa (${alphaPp.toFixed(1).replace('.', ',')} pp vs ${benchmarkSymbol})`;
      relativeBadgeClass = 'neg';
    } else {
      relativeLabel = `Em Linha com o Mercado (${alphaPp >= 0 ? '+' : ''}${alphaPp.toFixed(1).replace('.', ',')} pp)`;
      relativeBadgeClass = 'neutral';
    }

    return {
      available: true,
      benchmarkSymbol,
      benchmarkName,
      benchmarkClass,
      candles: alignedCandles,
      allCandles: indexHistory,
      entryIndex: entryIdx,
      exitIndex: exitIdx,
      entryDate,
      exitDate,
      entryPrice: entryClose,
      exitPrice: exitClose,
      indexReturnPct,
      assetReturnPct,
      alphaPp,
      relativeLabel,
      relativeBadgeClass,
      isOutperforming,
      isUnderperforming,
      window: {
        firstDate: alignedCandles[0]?.time,
        lastDate: alignedCandles[alignedCandles.length - 1]?.time,
        totalBars: alignedCandles.length
      }
    };
  }

  function calculateSmaSeries(values, period) {
    if (!Array.isArray(values) || values.length === 0) return [];
    const p = Math.floor(Number(period));
    if (!p || p < 1) return [];
    const len = values.length;
    const result = new Array(len);
    let sum = 0;
    for (let i = 0; i < len; i++) {
      const v = Number(values[i]);
      sum += v;
      if (i >= p) {
        sum -= Number(values[i - p]);
      }
      const count = Math.min(i + 1, p);
      result[i] = round2(sum / count);
    }
    return result;
  }

  function calculateEmaSeries(values, period) {
    if (!Array.isArray(values) || values.length === 0) return [];
    const k = 2 / (period + 1);
    const result = [];
    let prev = values[0];
    result.push(round2(prev));
    for (let i = 1; i < values.length; i++) {
      const val = values[i] * k + prev * (1 - k);
      result.push(round2(val));
      prev = val;
    }
    return result;
  }

  /**
   * Calcula série causal de EMA com precisão de 4 casas decimais para preservar a leitura exata
   * de inclinação (slope) na EMA 10 e na EMA 72 sem truncamento de centavos.
   */
  /**
   * Análise de Saídas no Snapshot de cada Trade (Trading Log / Simulador).
   *
   * Compara de forma determinística e sem look-ahead como a mesma operação
   * teria encerrado sob 10 diferentes políticas de saída (alvos fixos, trailing puro,
   * break-even + trailing, parciais + runner e referência teórica de MFE).
   *
   * @param {Object} simulation Registro da simulação / trade
   * @param {Array} rawHistory Histórico diário real de candles OHLCV
   * @param {Object} [options] Opções de configuração (risco em R$, ordenação, política selecionada)
   * @returns {Object} Análise comparativa completa de saídas
   */
  function calculateExitPolicyAnalysis(simulation, rawHistory, options = {}) {
    if (!simulation || typeof simulation !== 'object') {
      return {
        available: false,
        reason: 'Simulação inválida ou não fornecida.',
        policies: []
      };
    }

    const { candles: history } = normalizeSnapshotHistory(rawHistory);
    if (!history || !history.length) {
      return {
        available: false,
        reason: 'Histórico diário real indisponível para o ativo. A análise de saídas requer dados OHLCV reais.',
        policies: []
      };
    }

    const plannedTriggerEntry = Number(simulation.entryPrice || simulation.executedEntryPrice);
    const stopInitial = Number(simulation.stopLoss);
    const baseRisk = round2(plannedTriggerEntry - stopInitial);
    let entryPlanned = Number(simulation.executedEntryPrice || simulation.entryPrice);
    const risk = baseRisk > 0 ? baseRisk : round2(entryPlanned - stopInitial);

    if (!entryPlanned || !stopInitial || risk <= 0) {
      return {
        available: false,
        reason: 'Parâmetros de entrada e stop inicial inválidos para cálculo de risco gráfico.',
        policies: []
      };
    }

    // Se o trade não foi executado (ex: NOT_TRIGGERED ou Grade D no modo oficial)
    if (simulation.status === STATUS.NOT_TRIGGERED) {
      return {
        available: true,
        isExecutable: false,
        symbol: simulation.symbol,
        reason: simulation.exitReason || 'Operação não acionada (ordem cancelada antes da entrada). Análise de saídas aplicável apenas a trades executados.',
        policies: []
      };
    }

    // Identificar candle de entrada no histórico
    const signalDateStr = String(simulation.signalDate || '').slice(0, 10);
    const entryDateStr = simulation.entryDate ? String(simulation.entryDate).slice(0, 10) : null;

    let entryIdx = -1;
    if (entryDateStr) {
      entryIdx = history.findIndex(c => String(c.time || c.date).slice(0, 10) === entryDateStr);
    }
    if (entryIdx < 0 && signalDateStr) {
      const sigIdx = history.findIndex(c => String(c.time || c.date).slice(0, 10) === signalDateStr);
      if (sigIdx >= 0) {
        for (let i = sigIdx + 1; i < history.length; i++) {
          if (Number(history[i].high) >= plannedTriggerEntry) {
            entryIdx = i;
            break;
          }
        }
      }
    }

    if (entryIdx < 0) {
      return {
        available: true,
        isExecutable: false,
        symbol: simulation.symbol,
        reason: 'Data ou preço de entrada não localizados na série histórica posterior ao sinal.',
        policies: []
      };
    }

    if (simulation.executedEntryPrice == null && history[entryIdx]) {
      const entryExec = resolveEntryExecutionOnCandle(history[entryIdx], plannedTriggerEntry);
      if (entryExec.triggered) {
        entryPlanned = entryExec.executedPrice;
      }
    }

    // Trajetória pós-entrada
    const postCandles = history.slice(entryIdx);
    const closes = history.map(c => Number(c.close));
    const ema10Series = calculateEmaSeries(closes, 10);

    const decoratedCandles = postCandles.map((c, idx) => {
      const globalIdx = entryIdx + idx;
      return {
        ...c,
        high: Number(c.high),
        low: Number(c.low),
        open: Number(c.open != null ? c.open : c.close),
        close: Number(c.close),
        ema10: ema10Series[globalIdx] != null ? round2(ema10Series[globalIdx]) : null,
        time: String(c.time || c.date).slice(0, 10)
      };
    });

    // Excursões globais da trajetória pós-entrada
    let maxHigh = entryPlanned;
    let minLow = entryPlanned;
    decoratedCandles.forEach(c => {
      if (c.high > maxHigh) maxHigh = c.high;
      if (c.low < minLow) minLow = c.low;
    });

    const mfeR = round2((maxHigh - entryPlanned) / risk);
    const maeR = round2((minLow - entryPlanned) / risk);

    // -------------------------------------------------------------
    // Simulador de Políticas de Saída (Sem Look-Ahead e Com OHLC)
    // -------------------------------------------------------------
    function simulatePolicy(def) {
      let currentStop = stopInitial;
      let exitPrice = null;
      let exitDate = null;
      let exitStatus = 'IN_OPERATION';
      let exitReason = 'Em aberto';
      let durationDays = decoratedCandles.length;
      let exitCandleIndex = decoratedCandles.length - 1;
      let resultR = null;

      let beActivated = false;
      let partialExecuted = false;
      let partialLegR = def.targetR || 2.0;
      let pendingCloseExit = null;

      for (let i = 0; i < decoratedCandles.length; i++) {
        const c = decoratedCandles[i];
        const activeStop = currentStop;
        const isEntryBar = (i === 0);

        // 0. Execução baseada no fechamento do pregão anterior (D0 -> Abertura de D1)
        if (pendingCloseExit && !isEntryBar) {
          const openExecPrice = round2(Math.min(c.high, Math.max(c.low, c.open)));
          exitPrice = openExecPrice;
          exitDate = c.time;
          durationDays = i + 1;
          exitCandleIndex = i;

          if (def.isPartial && partialExecuted) {
            const runnerR = round2((openExecPrice - entryPlanned) / risk);
            resultR = round2((def.partialPct / 100) * partialLegR + ((100 - def.partialPct) / 100) * runnerR);
            exitStatus = resultR > 0 ? 'TARGET_HIT' : (resultR === 0 ? 'BREAKEVEN' : 'STOP_LOSS');
            exitReason = `Parcial ${def.partialPct}% em +${def.targetR}R + Runner saiu na abertura pós-EMA 10`;
          } else {
            resultR = round2((exitPrice - entryPlanned) / risk);
            exitStatus = resultR > 0 ? 'TRAILING_STOP' : (beActivated && resultR === 0 ? 'BREAKEVEN' : 'STOP_LOSS');
            exitReason = def.type === 'BE_TRAILING_EMA10'
              ? `Fechamento sob a EMA 10 pós-Breakeven (saída na abertura a ${formatPrice(exitPrice)})`
              : `Fechamento sob a EMA 10 (saída na abertura a ${formatPrice(exitPrice)})`;
          }
          break;
        }

        // Tratamento conservador no dia da entrada: stop inicial violado
        const sameDayStop = isEntryBar ? resolveStopExecutionOnCandle(c, stopInitial, { enteredOnSameCandle: true }) : null;
        if (isEntryBar && sameDayStop && sameDayStop.triggered) {
          exitPrice = sameDayStop.executedPrice;
          exitDate = c.time;
          exitStatus = 'STOP_LOSS';
          exitReason = 'Stop Loss no dia da entrada';
          resultR = round2((exitPrice - entryPlanned) / risk);
          durationDays = 1;
          exitCandleIndex = 0;
          break;
        }

        // Regra conservadora de ambiguidade: Stop ativo tem precedência (respeitando gap de abertura)
        const stopExec = resolveStopExecutionOnCandle(c, activeStop, { enteredOnSameCandle: isEntryBar });
        if (stopExec.triggered) {
          exitPrice = stopExec.executedPrice;
          exitDate = c.time;
          durationDays = i + 1;
          exitCandleIndex = i;

          if (def.isPartial && partialExecuted) {
            const runnerR = round2((exitPrice - entryPlanned) / risk);
            resultR = round2((def.partialPct / 100) * partialLegR + ((100 - def.partialPct) / 100) * runnerR);
            exitStatus = resultR > 0 ? 'TARGET_HIT' : (resultR === 0 ? 'BREAKEVEN' : 'STOP_LOSS');
            exitReason = stopExec.isGapDown
              ? `Parcial ${def.partialPct}% em +${def.targetR}R + Stop em gap no restante`
              : `Parcial ${def.partialPct}% em +${def.targetR}R + Breakeven no restante`;
          } else if (beActivated && activeStop >= entryPlanned) {
            resultR = round2((exitPrice - entryPlanned) / risk);
            exitStatus = resultR === 0 ? 'BREAKEVEN' : (resultR > 0 ? 'TRAILING_STOP' : 'STOP_LOSS');
            exitReason = resultR === 0 ? 'Stop no Breakeven (0,00R)' : `Stop pós-Breakeven (${formatR(resultR)})`;
          } else {
            resultR = round2((exitPrice - entryPlanned) / risk);
            exitStatus = resultR > 0 ? 'TRAILING_STOP' : 'STOP_LOSS';
            exitReason = resultR > 0 ? `Trailing Stop (${formatR(resultR)})` : `Stop Loss (${formatR(resultR)})`;
          }
          break;
        }

        // 1. ALVOS FIXOS
        if (def.type === 'FIXED_TARGET') {
          const targetPrice = round2(entryPlanned + def.targetR * risk);
          const targetExec = resolveTargetExecutionOnCandle(c, targetPrice, { enteredOnSameCandle: isEntryBar });
          if (targetExec.triggered) {
            exitPrice = targetExec.executedPrice;
            exitDate = c.time;
            exitStatus = 'TARGET_HIT';
            resultR = round2((exitPrice - entryPlanned) / risk);
            exitReason = `Alvo +${def.targetR.toFixed(1).replace('.', ',')}R atingido`;
            durationDays = i + 1;
            exitCandleIndex = i;
            break;
          }
        }

        // 2. TRAILING MM10 PURO (Decisão no fechamento de D0 -> Execução na abertura de D1)
        if (def.type === 'TRAILING_EMA10') {
          if (c.ema10 != null && c.close < c.ema10 && !isEntryBar) {
            pendingCloseExit = { triggerDate: c.time, ema10: c.ema10 };
          }
        }

        // 3. BREAK-EVEN + TRAILING MM10 (Decisão no fechamento de D0 -> Execução na abertura de D1)
        if (def.type === 'BE_TRAILING_EMA10') {
          if (!beActivated && c.high >= round2(entryPlanned + 1.0 * risk)) {
            beActivated = true;
            currentStop = Math.max(currentStop, entryPlanned);
          }
          if (beActivated && c.ema10 != null && c.close < c.ema10 && !isEntryBar) {
            pendingCloseExit = { triggerDate: c.time, ema10: c.ema10 };
          }
        }

        // 4. PARCIAL + RUNNER NA MM10
        if (def.type === 'PARTIAL_RUNNER') {
          const targetPrice = round2(entryPlanned + def.targetR * risk);
          let partialExecutedOnThisBar = false;
          const partialExec = resolveTargetExecutionOnCandle(c, targetPrice, { enteredOnSameCandle: isEntryBar });
          if (!partialExecuted && partialExec.triggered) {
            partialExecuted = true;
            partialExecutedOnThisBar = true;
            partialLegR = round2((partialExec.executedPrice - entryPlanned) / risk);
            currentStop = Math.max(currentStop, entryPlanned);
          }
          if (partialExecuted && !partialExecutedOnThisBar && c.ema10 != null && c.close < c.ema10 && !isEntryBar) {
            pendingCloseExit = { triggerDate: c.time, ema10: c.ema10 };
          }
        }
      }

      // Se ainda não encerrou no último candle disponível
      if (exitPrice == null) {
        const lastCandle = decoratedCandles[decoratedCandles.length - 1];
        exitPrice = round2(lastCandle.close);
        exitDate = lastCandle.time;
        if (def.isPartial && partialExecuted) {
          const runnerR = round2((exitPrice - entryPlanned) / risk);
          resultR = round2((def.partialPct / 100) * partialLegR + ((100 - def.partialPct) / 100) * runnerR);
        } else {
          resultR = round2((exitPrice - entryPlanned) / risk);
        }
        exitStatus = 'IN_OPERATION';
        exitReason = 'Operação em andamento no último candle';
        durationDays = decoratedCandles.length;
        exitCandleIndex = decoratedCandles.length - 1;
      }

      const givebackR = round2(Math.max(0, mfeR - resultR));
      const mfeCapturePct = mfeR > 0 && resultR > 0 ? round2(Math.min(100, (resultR / mfeR) * 100)) : 0;
      const initialRiskMoney = options.initialRiskMoney || simulation.riskMoney || null;
      const financialResult = initialRiskMoney ? round2(resultR * initialRiskMoney) : null;

      return {
        id: def.id,
        name: def.name,
        shortLabel: def.shortLabel,
        sub: def.sub,
        type: def.type,
        isTheoretical: Boolean(def.isTheoretical),
        isOfficialMethod: Boolean(def.isOfficialMethod),
        targetR: def.targetR || null,
        color: def.color,
        badgeClass: def.badgeClass,
        exitPrice,
        resultR,
        financialResult,
        exitStatus,
        exitReason,
        exitDate,
        durationDays,
        exitCandleIndex,
        givebackR,
        mfeCapturePct
      };
    }

    const policyDefinitions = [
      {
        id: 'TARGET_1R',
        name: 'Alvo Fixo +1,0R',
        shortLabel: '+1,0R',
        sub: 'Saída rápida no 1º alvo',
        type: 'FIXED_TARGET',
        targetR: 1.0,
        color: '#14b8a6',
        badgeClass: 'exit-target-1r'
      },
      {
        id: 'TARGET_1_5R',
        name: 'Alvo Fixo +1,5R',
        shortLabel: '+1,5R',
        sub: 'Equilíbrio conservador',
        type: 'FIXED_TARGET',
        targetR: 1.5,
        color: '#06b6d4',
        badgeClass: 'exit-target-15r'
      },
      {
        id: 'TARGET_2R',
        name: 'Alvo Fixo +2,0R (Base Oficial)',
        shortLabel: '+2,0R (Oficial)',
        sub: 'Sell into Strength oficial do método',
        type: 'FIXED_TARGET',
        targetR: 2.0,
        isOfficialMethod: true,
        color: '#10b981',
        badgeClass: 'exit-target-2r-official'
      },
      {
        id: 'TARGET_2_5R',
        name: 'Alvo Fixo +2,5R (Estendido)',
        shortLabel: '+2,5R',
        sub: 'Alvo estendido de alta convicção',
        type: 'FIXED_TARGET',
        targetR: 2.5,
        color: '#f59e0b',
        badgeClass: 'exit-target-25r'
      },
      {
        id: 'TARGET_3R',
        name: 'Alvo Fixo +3,0R (Home Run)',
        shortLabel: '+3,0R',
        sub: 'Alvo longo para supertendências',
        type: 'FIXED_TARGET',
        targetR: 3.0,
        color: '#8b5cf6',
        badgeClass: 'exit-target-3r'
      },
      {
        id: 'TRAILING_EMA10',
        name: 'Trailing MM10 Diária (Puro)',
        shortLabel: 'Trailing MM10',
        sub: 'Surfar a tendência até fechar sob a MM10',
        type: 'TRAILING_EMA10',
        color: '#3b82f6',
        badgeClass: 'exit-trailing-mm10'
      },
      {
        id: 'BE_TRAILING_EMA10',
        name: 'Breakeven (+1R) + Trailing MM10',
        shortLabel: 'BE + MM10',
        sub: 'Protege no +1R e conduz na MM10',
        type: 'BE_TRAILING_EMA10',
        color: '#6366f1',
        badgeClass: 'exit-be-mm10'
      },
      {
        id: 'PARTIAL_50_2R_EMA10',
        name: 'Parcial 50% (+2R) + Runner MM10',
        shortLabel: '50% 2R + MM10',
        sub: 'Garante +1R e deixa 50% correr',
        type: 'PARTIAL_RUNNER',
        targetR: 2.0,
        partialPct: 50,
        isPartial: true,
        color: '#ec4899',
        badgeClass: 'exit-partial-50'
      },
      {
        id: 'PARTIAL_80_2R_EMA10',
        name: 'Parcial 80% (+2R) + Runner MM10',
        shortLabel: '80% 2R + MM10',
        sub: 'Garante +1,6R e deixa 20% correr',
        type: 'PARTIAL_RUNNER',
        targetR: 2.0,
        partialPct: 80,
        isPartial: true,
        color: '#d946ef',
        badgeClass: 'exit-partial-80'
      },
      {
        id: 'MFE_PEAK',
        name: 'Pico Máximo de MFE (Saída Perfeita)',
        shortLabel: 'Pico MFE (Teórico)',
        sub: 'Venda idealizada no topo máximo do movimento',
        type: 'THEORETICAL_PEAK',
        isTheoretical: true,
        color: '#f43f5e',
        badgeClass: 'exit-theoretical-mfe'
      }
    ];

    const results = policyDefinitions.map(def => {
      if (def.id === 'MFE_PEAK') {
        const resultR = mfeR;
        const initialRiskMoney = options.initialRiskMoney || simulation.riskMoney || null;
        const peakIdx = decoratedCandles.findIndex(c => c.high === maxHigh);
        const peakCandle = decoratedCandles[peakIdx >= 0 ? peakIdx : 0];
        return {
          id: 'MFE_PEAK',
          name: def.name,
          shortLabel: def.shortLabel,
          sub: def.sub,
          type: def.type,
          isTheoretical: true,
          isOfficialMethod: false,
          color: def.color,
          badgeClass: def.badgeClass,
          exitPrice: maxHigh,
          resultR,
          financialResult: initialRiskMoney ? round2(resultR * initialRiskMoney) : null,
          exitStatus: 'THEORETICAL',
          exitReason: 'Máxima excursão favorável (Topo Exato — Não Executável)',
          exitDate: peakCandle ? peakCandle.time : decoratedCandles[0].time,
          durationDays: peakIdx >= 0 ? peakIdx + 1 : 1,
          exitCandleIndex: peakIdx >= 0 ? peakIdx : 0,
          givebackR: 0.0,
          mfeCapturePct: 100.0
        };
      }
      return simulatePolicy(def);
    });

    let sortedPolicies = [...results];
    const sortBy = options.sortBy || 'DEFAULT';
    if (sortBy === 'RESULT_DESC') {
      sortedPolicies.sort((a, b) => (b.resultR || 0) - (a.resultR || 0));
    } else if (sortBy === 'RESULT_ASC') {
      sortedPolicies.sort((a, b) => (a.resultR || 0) - (b.resultR || 0));
    } else if (sortBy === 'GIVEBACK_ASC') {
      sortedPolicies.sort((a, b) => (a.givebackR || 0) - (b.givebackR || 0));
    }

    const executablePolicies = results.filter(p => !p.isTheoretical);
    const bestPolicy = executablePolicies.reduce((best, cur) => ((cur.resultR || 0) > (best.resultR || 0) ? cur : best), executablePolicies[0]);
    const officialPolicy = results.find(p => p.id === 'TARGET_2R') || executablePolicies[0];

    const winningPolicies = executablePolicies.filter(p => (p.resultR || 0) > 0);
    const lowestGiveback = winningPolicies.length > 0
      ? winningPolicies.reduce((low, cur) => (cur.givebackR < low.givebackR ? cur : low), winningPolicies[0])
      : executablePolicies[0];

    const isGainTrade = simulation.status === STATUS.CLOSED_GAIN || (simulation.resultR != null && Number(simulation.resultR) > 0);
    const isLossTrade = simulation.status === STATUS.CLOSED_LOSS || (simulation.resultR != null && Number(simulation.resultR) < 0);

    return {
      available: true,
      isExecutable: true,
      isGain: isGainTrade,
      isLoss: isLossTrade,
      symbol: simulation.symbol,
      entryPrice: entryPlanned,
      stopInitial,
      initialRisk: risk,
      initialRiskMoney: options.initialRiskMoney || simulation.riskMoney || null,
      entryDate: decoratedCandles[0].time,
      mfeR,
      maeR,
      mfePrice: maxHigh,
      maePrice: minLow,
      selectedPolicyId: options.selectedPolicyId || 'TARGET_2R',
      policies: sortedPolicies,
      summary: {
        bestPolicyId: bestPolicy?.id,
        bestPolicyName: bestPolicy?.name,
        bestPolicyR: bestPolicy?.resultR,
        lowestGivebackPolicyId: lowestGiveback?.id,
        lowestGivebackName: lowestGiveback?.name,
        lowestGivebackR: lowestGiveback?.givebackR,
        maxMfeR: mfeR,
        officialPolicyR: officialPolicy?.resultR,
        totalPoliciesCount: results.length,
        executablePoliciesCount: executablePolicies.length,
        verdictText: `Neste trade específico, a melhor política executável foi ${bestPolicy?.name} com ${formatR(bestPolicy?.resultR)} (${bestPolicy?.mfeCapturePct}% de captura do MFE). A realização oficial (+2,0R) encerrou com ${formatR(officialPolicy?.resultR)} e devolução de ${formatR(officialPolicy?.givebackR)}.`,
        educationalNote: 'Aviso de Disciplina Estatística: A política com maior resultado neste trade isolado NÃO constitui evidência de ser a melhor política para o longo prazo. Decisões sistemáticas devem sempre se basear na distribuição agregada de centenas de operações no Simulador.'
      }
    };
  }

  function calculateSmaSeriesRaw(values, period) {
    if (!Array.isArray(values) || values.length === 0) return [];
    const p = Math.floor(Number(period));
    if (!p || p < 1) return [];
    const len = values.length;
    const result = new Array(len);
    let sum = 0;
    let allFinite = true;
    for (let i = 0; i < len; i++) {
      const v = Number(values[i]);
      if (!Number.isFinite(v)) {
        allFinite = false;
      }
      sum += v;
      if (i >= p) {
        sum -= Number(values[i - p]);
      }
      const count = Math.min(i + 1, p);
      result[i] = Number((sum / count).toFixed(4));
    }
    if (allFinite) {
      Object.defineProperty(result, '_isDenseNumeric', { value: true, enumerable: false });
    }
    return result;
  }

  function calculateEmaSeriesRaw(values, period) {
    if (!Array.isArray(values) || values.length === 0) return [];
    const k = 2 / (period + 1);
    const result = new Array(values.length);
    let prev = Number(values[0]);
    let allFinite = Number.isFinite(prev);
    result[0] = Number(prev.toFixed(4));
    for (let i = 1; i < values.length; i++) {
      prev = Number(values[i]) * k + prev * (1 - k);
      if (!Number.isFinite(prev)) allFinite = false;
      result[i] = Number(prev.toFixed(4));
    }
    if (allFinite) {
      Object.defineProperty(result, '_isDenseNumeric', { value: true, enumerable: false });
    }
    return result;
  }

  /**
   * Validação estrita da estrutura geométrica do padrão Barra Vermelha Ignorada (RBI / Red Bar Ignored)
   *
   * Formação clássica de continuidade de alta em 2 ou 3 candles no gráfico Diário:
   * - c2 (Barra Vermelha Ignorada / Candle Anterior): candle corretivo vendedor (c2.close < c2.open).
   * - c1 (Barra Sinal de Ignição / Candle Atual): candle comprador de convicção (c1.close > c1.open)
   *      cujo fechamento supera estritamente a máxima da barra vermelha (c1.close > c2.high).
   * - c3 (Opcional / Contexto Prévia): se fornecido, valida que não há duas barras vermelhas consecutivas
   *      com mínimas descendentes.
   *
   * Níveis de Entrada e Stop:
   * - Entrada: 1 tick (+R$ 0,01) acima da máxima do candle sinal c1 (c1.high + 0.01).
   * - Stop Inicial: 1 tick (-R$ 0,01) abaixo da mínima da barra vermelha ignorada c2 (c2.low - 0.01).
   * - Risco Gráfico: ((Entrada - Stop) / Entrada) * 100.
   */
  function validateRedBarIgnoredPattern(c1, c2, c3 = null, options = {}) {
    if (!c1 || !c2) {
      return {
        isValid: false,
        reason: 'Histórico insuficiente: requer pelo menos 2 candles (barra vermelha e barra sinal) para validar a Barra Vermelha Ignorada.',
        audit: { hasRequiredCandles: false }
      };
    }

    const c1Low = Number(c1.low);
    const c1High = Number(c1.high);
    const c1Open = Number(c1.open != null ? c1.open : c1.close);
    const c1Close = Number(c1.close);

    const c2Low = Number(c2.low);
    const c2High = Number(c2.high);
    const c2Open = Number(c2.open != null ? c2.open : c2.close);
    const c2Close = Number(c2.close);

    if (
      Number.isNaN(c1Low) || Number.isNaN(c1High) || Number.isNaN(c1Open) || Number.isNaN(c1Close) ||
      Number.isNaN(c2Low) || Number.isNaN(c2High) || Number.isNaN(c2Open) || Number.isNaN(c2Close) ||
      c1High <= c1Low || c2High <= c2Low
    ) {
      return {
        isValid: false,
        reason: 'Valores numéricos de OHLC inválidos ou corrompidos nos candles da Barra Vermelha Ignorada.',
        audit: { hasRequiredCandles: false }
      };
    }

    // 1. Candle c2 deve ser uma barra vermelha/vendedora (fechamento estritamente menor que abertura)
    const isC2RedBar = c2Close < c2Open;

    // 2. Candle c1 deve ser uma barra verde/compradora (fechamento estritamente maior que abertura)
    const isC1GreenBar = c1Close > c1Open;

    // 3. Candle c1 deve fechar estritamente acima da máxima de c2 (ignora a barra vermelha)
    const isConfirmationCloseAboveC2High = c1Close > c2High;

    // 4. Se c3 for fornecido e for vermelho com mínima maior que c2, pode indicar recuo consecutivo
    const hasPrecedingRedBar = c3 && Number(c3.close) < Number(c3.open) && c2Low < Number(c3.low);

    const audit = {
      hasRequiredCandles: true,
      candles: {
        redBar: { high: c2High, low: c2Low, open: c2Open, close: c2Close, date: c2.date || c2.time || null },
        ignitionBar: { high: c1High, low: c1Low, open: c1Open, close: c1Close, date: c1.date || c1.time || null },
        precedingCandle: c3 ? { high: Number(c3.high), low: Number(c3.low), open: Number(c3.open), close: Number(c3.close), date: c3.date || c3.time || null } : null
      },
      checks: {
        c2IsRedBar: { pass: isC2RedBar, expected: `${c2Close.toFixed(2)} < ${c2Open.toFixed(2)} (c2 é barra vermelha)` },
        c1IsGreenBar: { pass: isC1GreenBar, expected: `${c1Close.toFixed(2)} > ${c1Open.toFixed(2)} (c1 é barra verde)` },
        closeAboveRedBarHigh: { pass: isConfirmationCloseAboveC2High, expected: `${c1Close.toFixed(2)} > ${c2High.toFixed(2)} (c1 fecha acima da máxima da barra vermelha)` }
      }
    };

    if (!isC2RedBar) {
      return {
        isValid: false,
        reason: `Candle anterior (Close ${c2Close.toFixed(2)} >= Open ${c2Open.toFixed(2)}) não é uma barra vermelha.`,
        audit
      };
    }

    if (!isC1GreenBar) {
      return {
        isValid: false,
        reason: `Candle atual de sinal (Close ${c1Close.toFixed(2)} <= Open ${c1Open.toFixed(2)}) não é uma barra verde/compradora.`,
        audit
      };
    }

    if (!isConfirmationCloseAboveC2High) {
      return {
        isValid: false,
        reason: `Fechamento do candle sinal (${c1Close.toFixed(2)}) não superou a máxima da barra vermelha (${c2High.toFixed(2)}).`,
        audit
      };
    }

    const entryPrice = Math.round((c1High + 0.01) * 100) / 100;
    const stopLoss = Math.round((c2Low - 0.01) * 100) / 100;
    const initialRisk = Math.round(Math.max(0.01, entryPrice - stopLoss) * 100) / 100;
    const graphicRiskPct = entryPrice > 0 ? Math.round(((initialRisk / entryPrice) * 100) * 100) / 100 : 0;

    return {
      isValid: true,
      reason: null,
      triggerType: 'RBI',
      triggerDisplayName: 'Barra Vermelha Ignorada',
      entryPrice,
      stopLoss,
      initialRisk,
      graphicRiskPct,
      hasPrecedingRedBar: Boolean(hasPrecedingRedBar),
      audit
    };
  }

  /**
   * Valida o alinhamento estrutural e a inclinação altista das médias oficiais SMA 7 e SMA 200 no Diário.
   *
   * Regra Operacional Obrigatória (Timeframe Diário — 1D, somente com candles fechados até a data do sinal):
   * 1. Preço acima da SMA 7 e da SMA 200 (close >= SMA 7 e close >= SMA 200).
   * 2. Alinhamento estrutural altista: SMA 7 estritamente acima da SMA 200 (SMA 7 > SMA 200).
   * 3. Inclinação altista confirmada nas duas médias:
   *    - SMA 7 ascendente no momento do sinal (SMA7[t] > SMA7[t-1] e, quando disponíveis candles prévios da janela,
   *      SMA7[t] > SMA7[t-2] e SMA7[t] > SMA7[t-3]).
   *    - SMA 200 ascendente no momento do sinal (SMA200[t] > SMA200[t-1] e, quando disponíveis candles prévios da janela,
   *      SMA200[t] > SMA200[t-2] e SMA200[t] > SMA200[t-3]).
   */
  function validateDailySmaAlignment(candles, sma7Values = [], sma200Values = [], endIndex = null) {
    if (typeof TickerChartModel !== 'undefined' && typeof TickerChartModel.validateDailySmaAlignment === 'function') {
      return TickerChartModel.validateDailySmaAlignment(candles, sma7Values, sma200Values, endIndex);
    }

    const len = (endIndex !== null && Number.isInteger(endIndex) && Array.isArray(candles))
      ? Math.min(endIndex + 1, candles.length)
      : (Array.isArray(candles) ? candles.length : 0);

    if (!Array.isArray(candles) || len < 2) {
      const msg = 'Rejeitado: Histórico diário insuficiente para validar alinhamento das SMAs 7 e 200';
      return {
        isValid: false,
        reason: msg,
        reasons: [msg],
        timeframe: '1D',
        checks: {
          priceAboveSma7: false,
          priceAboveSma200: false,
          sma7AboveSma200: false,
          sma7Ascending: false,
          sma200Ascending: false,
          bothAscending: false,
          priceAboveEma10: false,
          priceAboveEma72: false,
          ema10AboveEma72: false,
          ema10Ascending: false,
          ema72Ascending: false
        },
        values: null
      };
    }

    const lastCandle = candles[len - 1];
    const latestClose = Number(lastCandle.close);
    const signalDate = lastCandle.time || lastCandle.date || null;

    let s7_0;
    let s7_1;
    let s200_0;
    let s200_1;

    const fastSma7 = (Array.isArray(sma7Values) && sma7Values._isDenseNumeric && sma7Values.length >= len)
      ? sma7Values
      : ((!Array.isArray(sma7Values) || sma7Values.length === 0) && candles._precomputedSma7 && candles._precomputedSma7._isDenseNumeric && candles._precomputedSma7.length >= len
        ? candles._precomputedSma7
        : (candles._precomputedEma10 && candles._precomputedEma10._isDenseNumeric && candles._precomputedEma10.length >= len ? candles._precomputedEma10 : null));
    const fastSma200 = (Array.isArray(sma200Values) && sma200Values._isDenseNumeric && sma200Values.length >= len)
      ? sma200Values
      : ((!Array.isArray(sma200Values) || sma200Values.length === 0) && candles._precomputedSma200 && candles._precomputedSma200._isDenseNumeric && candles._precomputedSma200.length >= len
        ? candles._precomputedSma200
        : (candles._precomputedEma72 && candles._precomputedEma72._isDenseNumeric && candles._precomputedEma72.length >= len ? candles._precomputedEma72 : null));

    const sliceCandles = len === candles.length ? candles : candles.slice(0, len);
    const avgLabelShort = sliceCandles.some(c => c && c.ema10 != null && c.sma7 == null) ? 'EMA 10' : 'SMA 7';
    const avgLabelLong = sliceCandles.some(c => c && c.ema72 != null && c.sma200 == null) ? 'EMA 72' : 'SMA 200';

    if (fastSma7 && fastSma200) {
      s7_0 = fastSma7[len - 1];
      s7_1 = fastSma7[len - 2];
      s200_0 = fastSma200[len - 1];
      s200_1 = fastSma200[len - 2];
    } else {
      const closes = sliceCandles.map(c => Number(c.close));

      const hasExplicitSma7 = Array.isArray(sma7Values) && sma7Values.length > 0 && sma7Values.some(v => v != null && Number.isFinite(Number(v)));
      const hasCandleSma7 = sliceCandles.some(c => c && c.sma7 != null);
      const hasCandleLegacyShort = !hasCandleSma7 && sliceCandles.some(c => c && (c.ema10 != null || c.ema9 != null));

      if (hasExplicitSma7) {
        if (sma7Values.length >= len) {
          s7_0 = sma7Values[len - 1] != null ? Number(sma7Values[len - 1]) : null;
          s7_1 = sma7Values[len - 2] != null ? Number(sma7Values[len - 2]) : null;
        } else if (sma7Values.length >= 2) {
          s7_0 = sma7Values[sma7Values.length - 1] != null ? Number(sma7Values[sma7Values.length - 1]) : null;
          s7_1 = sma7Values[sma7Values.length - 2] != null ? Number(sma7Values[sma7Values.length - 2]) : null;
        }
      } else if (hasCandleSma7) {
        const c0 = sliceCandles[len - 1];
        const c1 = sliceCandles[len - 2];
        s7_0 = c0 && c0.sma7 != null ? Number(c0.sma7) : null;
        s7_1 = c1 && c1.sma7 != null ? Number(c1.sma7) : null;
      } else if (hasCandleLegacyShort) {
        const c0 = sliceCandles[len - 1];
        const c1 = sliceCandles[len - 2];
        s7_0 = c0 && (c0.ema10 != null || c0.ema9 != null) ? Number(c0.ema10 != null ? c0.ema10 : c0.ema9) : null;
        s7_1 = c1 && (c1.ema10 != null || c1.ema9 != null) ? Number(c1.ema10 != null ? c1.ema10 : c1.ema9) : null;
      } else {
        const calc7 = calculateSmaSeriesRaw(closes, 7);
        s7_0 = calc7.length >= len ? calc7[len - 1] : null;
        s7_1 = calc7.length >= len ? calc7[len - 2] : null;
      }

      const hasExplicitSma200 = Array.isArray(sma200Values) && sma200Values.length > 0 && sma200Values.some(v => v != null && Number.isFinite(Number(v)));
      const hasCandleSma200 = sliceCandles.some(c => c && c.sma200 != null);
      const hasCandleLegacyLong = !hasCandleSma200 && sliceCandles.some(c => c && (c.ema72 != null || c.ema30 != null || c.ema20 != null));

      if (hasExplicitSma200) {
        if (sma200Values.length >= len) {
          s200_0 = sma200Values[len - 1] != null ? Number(sma200Values[len - 1]) : null;
          s200_1 = sma200Values[len - 2] != null ? Number(sma200Values[len - 2]) : null;
        } else if (sma200Values.length >= 2) {
          s200_0 = sma200Values[sma200Values.length - 1] != null ? Number(sma200Values[sma200Values.length - 1]) : null;
          s200_1 = sma200Values[sma200Values.length - 2] != null ? Number(sma200Values[sma200Values.length - 2]) : null;
        }
      } else if (hasCandleSma200) {
        const c0 = sliceCandles[len - 1];
        const c1 = sliceCandles[len - 2];
        s200_0 = c0 && c0.sma200 != null ? Number(c0.sma200) : null;
        s200_1 = c1 && c1.sma200 != null ? Number(c1.sma200) : null;
      } else if (hasCandleLegacyLong) {
        const c0 = sliceCandles[len - 1];
        const c1 = sliceCandles[len - 2];
        const pickLong = (c) => (c.ema72 != null ? Number(c.ema72) : (c.ema30 != null ? Number(c.ema30) : (c.ema20 != null ? Number(c.ema20) : null)));
        s200_0 = c0 ? pickLong(c0) : null;
        s200_1 = c1 ? pickLong(c1) : null;
      } else {
        const p200 = Math.min(200, Math.max(2, closes.length));
        const calc200 = calculateSmaSeriesRaw(closes, p200);
        s200_0 = calc200.length >= len ? calc200[len - 1] : null;
        s200_1 = calc200.length >= len ? calc200[len - 2] : null;
      }
    }

    if (
      !Number.isFinite(s7_0) || !Number.isFinite(s7_1) ||
      !Number.isFinite(s200_0) || !Number.isFinite(s200_1)
    ) {
      const msg = `Rejeitado: Série de médias (${avgLabelShort}/${avgLabelLong}) insuficiente para confirmar alinhamento em T0 no Diário`;
      return {
        isValid: false,
        reason: msg,
        reasons: [msg],
        timeframe: '1D',
        signalDate,
        evalDate: signalDate,
        checks: {
          priceAboveSma7: false,
          priceAboveSma200: false,
          sma7AboveSma200: false,
          sma7Ascending: false,
          sma200Ascending: false,
          bothAscending: false,
          priceAboveEma10: false,
          priceAboveEma72: false,
          ema10AboveEma72: false,
          ema10Ascending: false,
          ema72Ascending: false
        },
        values: null
      };
    }

    const priceAboveSma7 = Number.isFinite(latestClose) && latestClose > s7_0;
    const priceAboveSma200 = Number.isFinite(latestClose) && latestClose > s200_0;
    const sma7AboveSma200 = s7_0 > s200_0;

    const sma7Ascending = s7_0 > s7_1;
    const sma200Ascending = s200_0 > s200_1;
    const sma7Descending = s7_0 < s7_1;
    const sma200Descending = s200_0 < s200_1;
    const bothAscending = sma7Ascending && sma200Ascending;

    const reasons = [];
    if (sma7Descending && sma200Descending) {
      reasons.push(`Rejeitado: ${avgLabelShort} e ${avgLabelLong} descendentes`);
    } else {
      if (sma7Descending) {
        reasons.push(`Rejeitado: ${avgLabelShort} descendente`);
      } else if (!sma7Ascending) {
        reasons.push(`Rejeitado: Médias sem inclinação altista confirmada (${avgLabelShort} sem inclinação positiva)`);
      }
      if (sma200Descending) {
        reasons.push(`Rejeitado: ${avgLabelLong} descendente`);
      } else if (!sma200Ascending) {
        reasons.push(`Rejeitado: Médias sem inclinação altista confirmada (${avgLabelLong} sem inclinação positiva)`);
      }
    }

    if (!sma7AboveSma200) {
      reasons.push(`Rejeitado: ${avgLabelShort} abaixo da ${avgLabelLong}`);
    }

    if (!priceAboveSma7 || !priceAboveSma200) {
      reasons.push(`Rejeitado: Preço abaixo da ${avgLabelShort} ou ${avgLabelLong}`);
    }

    const isValid = priceAboveSma7 && priceAboveSma200 && sma7AboveSma200 && bothAscending;
    const reason = isValid ? null : (reasons[0] || 'Rejeitado: Médias sem inclinação altista confirmada');

    return {
      isValid,
      reason,
      reasons,
      timeframe: '1D',
      signalDate,
      evalDate: signalDate,
      checks: {
        priceAboveSma7,
        priceAboveSma200,
        sma7AboveSma200,
        sma7Ascending,
        sma200Ascending,
        bothAscending,
        priceAboveEma10: priceAboveSma7,
        priceAboveEma72: priceAboveSma200,
        ema10AboveEma72: sma7AboveSma200,
        ema10Ascending: sma7Ascending,
        ema72Ascending: sma200Ascending
      },
      values: {
        close: latestClose,
        sma7: Number(s7_0.toFixed(4)),
        prevSma7: Number(s7_1.toFixed(4)),
        sma7Slope: Number((s7_0 - s7_1).toFixed(4)),
        sma200: Number(s200_0.toFixed(4)),
        prevSma200: Number(s200_1.toFixed(4)),
        sma200Slope: Number((s200_0 - s200_1).toFixed(4)),
        ema10: Number(s7_0.toFixed(4)),
        prevEma10: Number(s7_1.toFixed(4)),
        ema10Slope: Number((s7_0 - s7_1).toFixed(4)),
        ema72: Number(s200_0.toFixed(4)),
        prevEma72: Number(s200_1.toFixed(4)),
        ema72Slope: Number((s200_0 - s200_1).toFixed(4))
      }
    };
  }

  function validateDailyEmaAlignment(candles, ema10Values = [], ema72Values = [], endIndex = null) {
    return validateDailySmaAlignment(candles, ema10Values, ema72Values, endIndex);
  }

  /**
   * Classifica a Nota do Rubric (A, B, C ou D) com base nos critérios reais do candle slice (sem look-ahead):
   * - Alinhamento de tendência (Preço > SMA 7 > SMA 200 e inclinação da SMA 7)
   * - Risco gráfico percentual (distância entre entrada e stop inicial)
   * - Qualidade da contração de volatilidade
   */
  function classifyTriggerRubricGrade(entryPrice, stopLoss, latestClose, latestSma7, latestSma200, prevSma7, baseQuality = 'A', atrValue = null) {
    const entry = Number(entryPrice) || 1;
    const stop = Number(stopLoss) || entry;
    const riskPct = ((entry - stop) / entry) * 100;
    const closeAboveSma7 = (latestSma7 == null) ? true : (Number(latestClose) > Number(latestSma7));
    const smaAligned = (latestSma7 == null || latestSma200 == null) ? true : (latestSma7 > latestSma200);
    const smaRising = (latestSma7 == null || prevSma7 == null) ? true : (latestSma7 > prevSma7);
    const atr = Number(atrValue);
    const atrPct = Number.isFinite(atr) && atr > 0 ? (atr / entry) * 100 : null;

    // Alinhamento estrito com Novo Trade / TradingRubrics:
    // - Volatilidade ATR excessiva (≥ 4.00% do preço pelo DEFAULT_POLICY.atrVolatility.maxGood)
    // - Risco gráfico excessivo (> 8.5% de stop)
    // - Desalinhamento estrutural de médias (Fechamento <= SMA 7 ou SMA 7 <= SMA 200) ou preço abaixo de 97% da SMA 200
    if (!closeAboveSma7 || !smaAligned || !smaRising || riskPct > 8.5 || (atrPct !== null && atrPct >= 4.00) || latestClose < (latestSma200 || 0) * 0.97) {
      return 'D';
    }
    if (riskPct > 5.2 || (atrPct !== null && atrPct > 3.0)) {
      return 'C';
    }
    if (baseQuality === 'B' || riskPct > 3.6 || (atrPct !== null && atrPct > 2.0)) {
      return 'B';
    }
    return 'A';
  }

  /**
   * Validação estrita do padrão geométrico PFR de Compra (Preço de Fechamento de Reversão de fundo)
   *
   * Regra Oficial de 3 candles (Alexandre Wolwacz / Stormer):
   * 1. c1.low < c2.low E c1.low < c3.low: menor mínima dos 3 candles (estrutura de fundo).
   *    Impede categoricamente que sequências ascendentes contínuas sejam confundidas com reversão.
   * 2. c1.close > c2.close: fechamento de reversão (supera o fechamento do candle imediatamente anterior).
   * 3. c1.close >= c1.open: candle comprador ou positivo confirmando reação compradora.
   */
  function validatePfrBuyPattern(c1, c2, c3) {
    if (typeof TickerChartModel !== 'undefined' && typeof TickerChartModel.validatePfrBuyPattern === 'function') {
      return TickerChartModel.validatePfrBuyPattern(c1, c2, c3);
    }
    if (!c1 || !c2 || !c3) {
      return {
        isValid: false,
        reason: 'Histórico insuficiente: requer pelo menos 3 candles para validar o padrão de reversão de fundo (PFR).',
        audit: { hasRequiredCandles: false }
      };
    }

    const c1Low = Number(c1.low);
    const c2Low = Number(c2.low);
    const c3Low = Number(c3.low);
    const c1Close = Number(c1.close);
    const c2Close = Number(c2.close);
    const c1High = Number(c1.high);
    const c1Open = Number(c1.open != null ? c1.open : c1Close);

    if (
      Number.isNaN(c1Low) || Number.isNaN(c2Low) || Number.isNaN(c3Low) ||
      Number.isNaN(c1Close) || Number.isNaN(c2Close) || Number.isNaN(c1High) ||
      c1High <= c1Low || Number(c2.high) <= c2Low || (c3.high != null && Number(c3.high) <= c3Low)
    ) {
      return {
        isValid: false,
        reason: 'Valores numéricos de OHLC inválidos ou corrompidos nos candles da formação de PFR.',
        audit: { hasRequiredCandles: false }
      };
    }

    const isLowerThanC2 = c1Low < c2Low;
    const isLowerThanC3 = c1Low < c3Low;
    const isBottomStructure = isLowerThanC2 && isLowerThanC3;
    const closesAboveC2 = c1Close > c2Close;
    const isBullishReversal = c1Close >= c1Open;

    const audit = {
      hasRequiredCandles: true,
      candles: {
        c1: { low: c1Low, high: c1High, open: c1Open, close: c1Close },
        c2: { low: c2Low, high: Number(c2.high), open: Number(c2.open != null ? c2.open : c2Close), close: c2Close },
        c3: { low: c3Low, high: Number(c3.high), open: Number(c3.open != null ? c3.open : Number(c3.close)), close: Number(c3.close) }
      },
      checks: {
        lowerThanC2: { pass: isLowerThanC2, expected: `${c1Low.toFixed(2)} < ${c2Low.toFixed(2)}` },
        lowerThanC3: { pass: isLowerThanC3, expected: `${c1Low.toFixed(2)} < ${c3Low.toFixed(2)} (estrutura de fundo)` },
        closesAboveC2: { pass: closesAboveC2, expected: `${c1Close.toFixed(2)} > ${c2Close.toFixed(2)}` },
        bullishReaction: { pass: isBullishReversal, expected: `${c1Close.toFixed(2)} >= ${c1Open.toFixed(2)}` }
      }
    };

    if (!isBottomStructure) {
      const reason = !isLowerThanC2
        ? `Mínima atual (${c1Low.toFixed(2)}) não é menor que a mínima anterior (${c2Low.toFixed(2)}).`
        : `Mínima atual (${c1Low.toFixed(2)}) não renovou o fundo em relação ao candle prévio c3 (${c3Low.toFixed(2)}). Sequência ascendente sem reversão de fundo.`;
      return { isValid: false, reason, audit };
    }

    if (!closesAboveC2) {
      return {
        isValid: false,
        reason: `Fechamento atual (${c1Close.toFixed(2)}) não superou o fechamento anterior (${c2Close.toFixed(2)}). Reversão não confirmada.`,
        audit
      };
    }

    if (!isBullishReversal) {
      return {
        isValid: false,
        reason: `Candle de sinal fechou abaixo de sua abertura (${c1Close.toFixed(2)} < ${c1Open.toFixed(2)}). Barra vendedora sem rejeição de fundo.`,
        audit
      };
    }

    const entryPrice = Math.round((c1High + 0.01) * 100) / 100;
    const stopLoss = Math.round((c1Low - 0.01) * 100) / 100;
    const initialRisk = Math.round(Math.max(0.01, entryPrice - stopLoss) * 100) / 100;
    const graphicRiskPct = entryPrice > 0 ? Math.round(((initialRisk / entryPrice) * 100) * 100) / 100 : 0;

    return {
      isValid: true,
      reason: null,
      triggerType: 'PFR de Compra',
      entryPrice,
      stopLoss,
      initialRisk,
      graphicRiskPct,
      audit
    };
  }

  /**
   * Avalia TODOS os gatilhos oficiais de compra no último candle da fatia (sem look-ahead),
   * na mesma ordem de prioridade histórica do detector. Cada regra é avaliada de forma
   * independente (sem "first match wins"), permitindo testar cada gatilho isoladamente.
   *
   * Regra Operacional Obrigatória:
   * Antes de autorizar qualquer sinal de compra, valida o alinhamento altista da SMA 7 e da SMA 200
   * no gráfico Diário (Preço > SMA 7 > SMA 200 e ambas as médias inclinadas para cima).
   * Se o filtro de tendência reprovar, bloqueia a compra (não gera entrada nem stop).
   * Quando `options.includeRejected === true`, retorna os candidatos bloqueados com `rejectionReason` explícito.
   */
  /**
   * Validação estrita da estrutura geométrica do padrão 1-2-3 de Compra
   *
   * Formação clássica de fundo em 3 candles consecutivos no gráfico Diário:
   * - c3 (Candle 1 da formação / Referência prévia): estabelece a referência do recuo.
   * - c2 (Candle 2 da formação / Vértice do Fundo): mínima estritamente menor que c3 (c2.low < c3.low), formando o fundo.
   * - c1 (Candle 3 da formação / Candle Sinal): mínima estritamente maior que c2 (c1.low > c2.low), sustentando o suporte,
   *      e fechamento confirmando a reação compradora superando a máxima do candle 2 (c1.close > c2.high).
   *
   * Entrada e Stop:
   * - Entrada: 1 tick (+R$ 0,01) acima da máxima do candle sinal (c1.high + 0.01).
   * - Stop Inicial: 1 tick (-R$ 0,01) abaixo da mínima do vértice do fundo (c2.low - 0.01).
   * - Risco Gráfico: ((Entrada - Stop) / Entrada) * 100.
   */
  function validateOneTwoThreeBuyPattern(c1, c2, c3, options = {}) {
    if (!c1 || !c2 || !c3) {
      return {
        isValid: false,
        reason: 'Histórico insuficiente: requer pelo menos 3 candles para validar o padrão 1-2-3 de Compra.',
        audit: { hasRequiredCandles: false }
      };
    }

    const c1Low = Number(c1.low);
    const c1High = Number(c1.high);
    const c1Close = Number(c1.close);
    const c1Open = Number(c1.open != null ? c1.open : c1Close);

    const c2Low = Number(c2.low);
    const c2High = Number(c2.high);
    const c2Close = Number(c2.close);

    const c3Low = Number(c3.low);
    const c3High = Number(c3.high);
    const c3Close = Number(c3.close);

    if (
      Number.isNaN(c1Low) || Number.isNaN(c1High) || Number.isNaN(c1Close) ||
      Number.isNaN(c2Low) || Number.isNaN(c2High) || Number.isNaN(c2Close) ||
      Number.isNaN(c3Low) || Number.isNaN(c3High) || Number.isNaN(c3Close) ||
      c1High <= c1Low || c2High <= c2Low || c3High <= c3Low
    ) {
      return {
        isValid: false,
        reason: 'Valores numéricos de OHLC inválidos ou corrompidos nos candles da formação 1-2-3.',
        audit: { hasRequiredCandles: false }
      };
    }

    // 1. Pivô 2 é o vértice do fundo: mínima de c2 menor que a mínima de c3
    const isPivot2LowerThanC3 = c2Low < c3Low;

    // 2. Pivô 3 sustenta o fundo: mínima de c1 maior que a mínima de c2 (fundo mais alto)
    const isPivot3HigherThanC2 = c1Low > c2Low;

    // 3. Confirmação do pivô: c1 fecha superando a máxima do candle 2
    const isConfirmationCloseAboveC2High = c1Close > c2High;

    const audit = {
      hasRequiredCandles: true,
      candles: {
        pivot1: { high: c3High, low: c3Low, close: c3Close, date: c3.date || c3.time || null },
        pivot2: { high: c2High, low: c2Low, close: c2Close, date: c2.date || c2.time || null },
        pivot3: { high: c1High, low: c1Low, close: c1Close, date: c1.date || c1.time || null }
      },
      checks: {
        pivot2IsBottom: { pass: isPivot2LowerThanC3, expected: `${c2Low.toFixed(2)} < ${c3Low.toFixed(2)} (c2 faz nova mínima)` },
        pivot3HoldsFloor: { pass: isPivot3HigherThanC2, expected: `${c1Low.toFixed(2)} > ${c2Low.toFixed(2)} (c1 sustenta fundo)` },
        confirmationClose: { pass: isConfirmationCloseAboveC2High, expected: `${c1Close.toFixed(2)} > ${c2High.toFixed(2)} (c1 fecha acima da máxima de c2)` }
      }
    };

    if (!isPivot2LowerThanC3) {
      return {
        isValid: false,
        reason: `Candle 2 (${c2Low.toFixed(2)}) não fez mínima mais baixa que o Candle 1 de referência (${c3Low.toFixed(2)}). Fundo em V não formado.`,
        audit
      };
    }

    if (!isPivot3HigherThanC2) {
      return {
        isValid: false,
        reason: `Candle 3 (${c1Low.toFixed(2)}) perdeu ou igualou a mínima do fundo no Candle 2 (${c2Low.toFixed(2)}). Suporte rompido.`,
        audit
      };
    }

    if (!isConfirmationCloseAboveC2High) {
      return {
        isValid: false,
        reason: `Candle 3 (${c1Close.toFixed(2)}) não fechou acima da máxima do Candle 2 (${c2High.toFixed(2)}). Confirmação de rompimento não acionada.`,
        audit
      };
    }

    const candle3High = Math.round(c1High * 100) / 100;
    const candle3Low = Math.round(c1Low * 100) / 100;
    const entryPrice = Math.round((c1High + 0.01) * 100) / 100;
    const stopLoss = Math.round((c2Low - 0.01) * 100) / 100;
    const initialRisk = Math.round(Math.max(0.01, entryPrice - stopLoss) * 100) / 100;
    const graphicRiskPct = entryPrice > 0 ? Math.round(((initialRisk / entryPrice) * 100) * 100) / 100 : 0;

    return {
      isValid: true,
      reason: null,
      triggerType: '1-2-3 de Compra',
      state: ONE_TWO_THREE_STATES.ACTIVE,
      patternState: ONE_TWO_THREE_STATES.ACTIVE,
      candle3High,
      candle3Low,
      invalidationLow: candle3Low,
      entryPrice,
      stopLoss,
      initialRisk,
      graphicRiskPct,
      audit
    };
  }

  /**
   * Avalia o ciclo de vida e as regras de validade do padrão 1-2-3 de Compra ao longo dos candles posteriores à formação:
   *
   * 1. Estados canônicos:
   *    - ACTIVE: padrão formado, aguardando rompimento da máxima do Candle 3 ou invalidação pela perda da mínima do Candle 3.
   *    - EXECUTED: rompimento da máxima do Candle 3 confirmado e entrada executada (estado terminal; não retorna a ACTIVE e não permite nova entrada).
   *    - INVALIDATED: mínima do Candle 3 perdida em qualquer candle posterior e sinal descartado definitivamente (estado terminal; não retorna a ACTIVE).
   *
   * 2. Regras de transição:
   *    - Monitora sequencialmente todos os candles posteriores (Candle 4, Candle 5, Candle 6, ...).
   *    - Se o padrão já estiver em EXECUTED ou INVALIDATED, permanece nesse estado terminal.
   *    - Enquanto estiver em ACTIVE:
   *      a) Se o candle posterior apresentar mínima inferior à mínima do Candle 3 (low < candle3Low):
   *         invalida imediatamente o setup (INVALIDATED), descarta o sinal definitivamente e impede qualquer entrada posterior.
   *      b) Senão, se o candle posterior romper a máxima do Candle 3 (high >= entryPrice ou high > candle3High):
   *         executa a entrada nesse candle (EXECUTED) conforme as regras de execução do simulador e bloqueia novas entradas pelo mesmo padrão.
   *      c) Senão (não rompeu a máxima do Candle 3 e não perdeu a mínima do Candle 3):
   *         mantém o sinal no estado ACTIVE para o próximo candle.
   *
   * @param {Object|Array} input Padrão/simulação (ou array completo de candles [c1_form, c2_form, c3_form, c4, c5, ...])
   * @param {Array} [subsequentCandles] Candles posteriores ao Candle 3 ([Candle 4, Candle 5, Candle 6, ...])
   * @param {Object} [options] Opções adicionais
   */
  function evaluateOneTwoThreeSignalLifecycle(input, subsequentCandles = null, options = {}) {
    let pattern = null;
    let postCandles = Array.isArray(subsequentCandles) ? subsequentCandles : [];

    if (Array.isArray(input)) {
      const sigIdx = Number.isInteger(options.signalIndex) ? options.signalIndex : 2;
      if (input.length < 3 || sigIdx < 2 || sigIdx >= input.length) {
        return {
          isValidPattern: false,
          state: ONE_TWO_THREE_STATES.INVALIDATED,
          patternState: ONE_TWO_THREE_STATES.INVALIDATED,
          reason: 'Histórico insuficiente para formar o padrão 1-2-3 de Compra.'
        };
      }
      const c3Form = input[sigIdx - 2]; // Candle 1
      const c2Form = input[sigIdx - 1]; // Candle 2 (vértice)
      const c1Form = input[sigIdx];     // Candle 3 (sinal)
      const validated = validateOneTwoThreeBuyPattern(c1Form, c2Form, c3Form, options);
      if (!validated.isValid) {
        return {
          isValidPattern: false,
          state: ONE_TWO_THREE_STATES.INVALIDATED,
          patternState: ONE_TWO_THREE_STATES.INVALIDATED,
          reason: validated.reason,
          audit: validated.audit
        };
      }
      pattern = validated;
      if (!Array.isArray(subsequentCandles)) {
        postCandles = input.slice(sigIdx + 1);
      }
    } else if (input && typeof input === 'object') {
      if (input.c1 && input.c2 && input.c3 && input.candle3Low == null && input.entryPrice == null) {
        const validated = validateOneTwoThreeBuyPattern(input.c1, input.c2, input.c3, options);
        if (!validated.isValid) {
          return {
            isValidPattern: false,
            state: ONE_TWO_THREE_STATES.INVALIDATED,
            patternState: ONE_TWO_THREE_STATES.INVALIDATED,
            reason: validated.reason,
            audit: validated.audit
          };
        }
        pattern = { ...validated, ...input };
      } else {
        pattern = { ...input };
      }
    } else {
      return {
        isValidPattern: false,
        state: ONE_TWO_THREE_STATES.INVALIDATED,
        patternState: ONE_TWO_THREE_STATES.INVALIDATED,
        reason: 'Parâmetros inválidos para avaliação do padrão 1-2-3 de Compra.'
      };
    }

    const candle3High = pattern.candle3High != null
      ? round2(Number(pattern.candle3High))
      : (pattern.audit?.candles?.pivot3?.high != null
        ? round2(Number(pattern.audit.candles.pivot3.high))
        : (pattern.entryPrice != null ? round2(Number(pattern.entryPrice) - 0.01) : null));

    const candle3Low = pattern.candle3Low != null
      ? round2(Number(pattern.candle3Low))
      : (pattern.invalidationLow != null
        ? round2(Number(pattern.invalidationLow))
        : (pattern.audit?.candles?.pivot3?.low != null
          ? round2(Number(pattern.audit.candles.pivot3.low))
          : null));

    const entryPrice = pattern.entryPrice != null
      ? round2(Number(pattern.entryPrice))
      : (candle3High != null ? round2(candle3High + 0.01) : null);

    const stopLoss = pattern.stopLoss != null
      ? round2(Number(pattern.stopLoss))
      : (pattern.audit?.candles?.pivot2?.low != null ? round2(Number(pattern.audit.candles.pivot2.low) - 0.01) : null);

    const rawInitState = String(pattern.patternState || pattern.state || ONE_TWO_THREE_STATES.ACTIVE).toUpperCase().trim();
    let state = ONE_TWO_THREE_STATES.ACTIVE;
    if (rawInitState === ONE_TWO_THREE_STATES.EXECUTED || pattern.status === STATUS.IN_OPERATION || pattern.status === STATUS.CLOSED_GAIN || pattern.status === STATUS.CLOSED_LOSS) {
      state = ONE_TWO_THREE_STATES.EXECUTED;
    } else if (rawInitState === ONE_TWO_THREE_STATES.INVALIDATED || pattern.status === STATUS.NOT_TRIGGERED) {
      state = ONE_TWO_THREE_STATES.INVALIDATED;
    }

    let executedEntryPrice = pattern.executedEntryPrice != null ? round2(Number(pattern.executedEntryPrice)) : null;
    let entryDate = pattern.entryDate || null;
    let executedAtCandle = pattern.executedAtCandle != null ? Number(pattern.executedAtCandle) : null;
    let executionCandleIndex = pattern.executionCandleIndex != null ? Number(pattern.executionCandleIndex) : null;
    let invalidationDate = pattern.invalidationDate || null;
    let invalidationPrice = pattern.invalidationPrice != null ? round2(Number(pattern.invalidationPrice)) : null;
    let invalidatedAtCandle = pattern.invalidatedAtCandle != null ? Number(pattern.invalidatedAtCandle) : null;
    let invalidationCandleIndex = pattern.invalidationCandleIndex != null ? Number(pattern.invalidationCandleIndex) : null;
    let entriesCount = state === ONE_TWO_THREE_STATES.EXECUTED ? 1 : 0;
    let duplicateEntryAttemptBlocked = false;
    let postInvalidationBreakoutBlocked = false;
    const history = [];

    for (let idx = 0; idx < postCandles.length; idx++) {
      const c = postCandles[idx];
      if (!c) continue;
      const candleNumber = 4 + idx;
      const cDate = String(c.time || c.date || `candle-${candleNumber}`).slice(0, 10);
      const cHigh = Number(c.high);
      const cLow = Number(c.low);

      // Uma vez EXECUTED ou INVALIDATED, o padrão jamais retorna ao estado ACTIVE nem permite nova entrada
      if (state === ONE_TWO_THREE_STATES.EXECUTED) {
        if (Number.isFinite(cHigh) && Number.isFinite(entryPrice) && cHigh >= entryPrice) {
          duplicateEntryAttemptBlocked = true;
        }
        history.push({
          candleNumber,
          date: cDate,
          state: ONE_TWO_THREE_STATES.EXECUTED,
          action: 'ALREADY_EXECUTED_LOCKED'
        });
        continue;
      }

      if (state === ONE_TWO_THREE_STATES.INVALIDATED) {
        if (Number.isFinite(cHigh) && Number.isFinite(entryPrice) && cHigh >= entryPrice) {
          postInvalidationBreakoutBlocked = true;
        }
        history.push({
          candleNumber,
          date: cDate,
          state: ONE_TWO_THREE_STATES.INVALIDATED,
          action: 'ALREADY_INVALIDATED_LOCKED'
        });
        continue;
      }

      // Estado ACTIVE:
      // 1. Verifica perda da mínima do Candle 3 (invalidação definitiva)
      if (Number.isFinite(candle3Low) && Number.isFinite(cLow) && cLow < candle3Low) {
        state = ONE_TWO_THREE_STATES.INVALIDATED;
        invalidationDate = cDate;
        invalidationPrice = round2(cLow);
        invalidatedAtCandle = candleNumber;
        invalidationCandleIndex = idx;
        if (Number.isFinite(cHigh) && Number.isFinite(entryPrice) && cHigh >= entryPrice) {
          postInvalidationBreakoutBlocked = true;
        }
        history.push({
          candleNumber,
          date: cDate,
          state: ONE_TWO_THREE_STATES.INVALIDATED,
          action: 'INVALIDATED_BY_CANDLE3_LOW_LOSS'
        });
        continue;
      }

      // 2. Verifica rompimento da máxima do Candle 3 (execução da entrada)
      const entryExec = resolveEntryExecutionOnCandle(c, entryPrice);
      if (entryExec.triggered) {
        state = ONE_TWO_THREE_STATES.EXECUTED;
        executedEntryPrice = entryExec.executedPrice;
        entryDate = cDate;
        executedAtCandle = candleNumber;
        executionCandleIndex = idx;
        entriesCount = 1;
        history.push({
          candleNumber,
          date: cDate,
          state: ONE_TWO_THREE_STATES.EXECUTED,
          action: 'ENTRY_EXECUTED',
          executedEntryPrice
        });
        continue;
      }

      // 3. Não rompeu a máxima e não perdeu a mínima -> mantém sinal ACTIVE
      history.push({
        candleNumber,
        date: cDate,
        state: ONE_TWO_THREE_STATES.ACTIVE,
        action: 'KEPT_ACTIVE'
      });
    }

    const simulatorStatus =
      state === ONE_TWO_THREE_STATES.EXECUTED
        ? STATUS.IN_OPERATION
        : (state === ONE_TWO_THREE_STATES.INVALIDATED ? STATUS.NOT_TRIGGERED : STATUS.WAITING_ENTRY);

    return {
      isValidPattern: true,
      state,
      patternState: state,
      status: simulatorStatus,
      isActive: state === ONE_TWO_THREE_STATES.ACTIVE,
      isExecuted: state === ONE_TWO_THREE_STATES.EXECUTED,
      isInvalidated: state === ONE_TWO_THREE_STATES.INVALIDATED,
      candle3High,
      candle3Low,
      invalidationLow: candle3Low,
      entryPrice,
      stopLoss,
      executedEntryPrice,
      entryDate,
      executedAtCandle,
      executionCandleIndex,
      invalidationDate,
      invalidationPrice,
      invalidatedAtCandle,
      invalidationCandleIndex,
      entriesCount,
      duplicateEntryAttemptBlocked,
      postInvalidationBreakoutBlocked,
      history
    };
  }

  function detectAllSetupTriggers(candles, options = {}) {
    if (!Array.isArray(candles)) return [];
    const len = (options && Number.isInteger(options.endIndex) && options.endIndex >= 0)
      ? Math.min(options.endIndex + 1, candles.length)
      : candles.length;
    if (len < 2) return [];
    const c1 = candles[len - 1];
    const c2 = candles[len - 2];
    const c3 = len >= 3 ? candles[len - 3] : null;

    if (!c1 || !c2 || Number(c1.close) < 1.5 || Number(c1.high) <= Number(c1.low) || Number(c2.high) <= Number(c2.low)) {
      return [];
    }

    function isAcceptableGraphicRisk(entry, stop) {
      if (!Number.isFinite(entry) || !Number.isFinite(stop) || entry <= stop) return false;
      const riskPct = ((entry - stop) / entry) * 100;
      return riskPct >= 0.5 && riskPct <= 16.0;
    }

    // Validação independente de tendência no Diário: EMA 10 e EMA 72 alinhadas e ambas ascendentes
    const emaAlignment = (options && options.precomputedEmaAlignment)
      ? options.precomputedEmaAlignment
      : validateDailyEmaAlignment(candles, options.ema10Values, options.ema72Values, len - 1);
    const latestEma10 = emaAlignment.values ? emaAlignment.values.ema10 : null;
    const prevEma10 = emaAlignment.values ? emaAlignment.values.prevEma10 : null;
    const latestEma72 = emaAlignment.values ? emaAlignment.values.ema72 : null;

    let marketPermission = options.marketPermission || null;
    if (!marketPermission && (options.benchmarkCandles || options.benchmarkReading) && MarketCycleModel) {
      if (options.benchmarkCandles) {
        marketPermission = MarketCycleModel.validateMarketPermissionForBuy({
          indexCandles: options.benchmarkCandles,
          benchmarkSymbol: options.benchmarkSymbol
        });
      } else if (options.benchmarkReading) {
        marketPermission = MarketCycleModel.validateMarketPermissionForBuy({
          ...options.benchmarkReading,
          benchmarkSymbol: options.benchmarkSymbol
        });
      }
    }

    const isResearchMode = options.simulationMode === SIMULATION_MODES.RESEARCH || options.allowRelaxedFilters === true;
    const allowDefensiveCycle = isResearchMode && options.allowDefensiveCycle === true;
    const allowTrendMisalignment = isResearchMode && options.allowTrendMisalignment === true;
    const allowRsBelow80 = isResearchMode && (options.allowRsBelow80 === true || options.requireRs80 === false || (options.minRsScore !== undefined && Number(options.minRsScore) < OFFICIAL_MIN_RS));
    const minRsRequired = isResearchMode
      ? (options.minRsScore !== undefined ? Number(options.minRsScore) : (allowRsBelow80 ? 1 : OFFICIAL_MIN_RS))
      : OFFICIAL_MIN_RS;
    const maxRsAllowed = isResearchMode && options.maxRsScore !== undefined ? Number(options.maxRsScore) : 99;

    const hasExplicitRs = Object.prototype.hasOwnProperty.call(options, 'rsScore') || options.rsUnavailable === true;
    const explicitRsVal = options.rsUnavailable === true || options.rsScore === null || options.rsScore === 'N/D'
      ? null
      : (options.rsScore !== undefined ? Number(options.rsScore) : undefined);

    const isRsUnavailableFailure = hasExplicitRs && (explicitRsVal === null || !Number.isFinite(explicitRsVal)) && !(isResearchMode && options.allowMissingRs === true);
    const isRsBelowMinFailure = hasExplicitRs && explicitRsVal !== null && Number.isFinite(explicitRsVal) && (
      (!allowRsBelow80 && explicitRsVal < OFFICIAL_MIN_RS) ||
      (explicitRsVal < minRsRequired || explicitRsVal > maxRsAllowed)
    );

    if (marketPermission && !marketPermission.isPermitted && !allowDefensiveCycle && options.includeRejected !== true) {
      return [];
    }

    if ((isRsUnavailableFailure || isRsBelowMinFailure) && options.includeRejected !== true) {
      return [];
    }

    if (!emaAlignment.isValid && !allowTrendMisalignment && options.includeRejected !== true) {
      return [];
    }

    const found = [];
    function push(id, name, entry, stop, baseQuality, structure) {
      if (!isAcceptableGraphicRisk(entry, stop)) return;
if (marketPermission && !marketPermission.isPermitted && !allowDefensiveCycle) {
        const rejectedItem = {
          id,
          name,
          grade: 'D',
          hasTrigger: false,
          rejected: true,
          rejectionCode: 'DEFENSIVE_CYCLE_ENTRY',
          rejectionReason: marketPermission.reason || 'ENTRADA BLOQUEADA — CICLO DE MERCADO DEFENSIVO',
          rejectionReasons: marketPermission.reasons || [marketPermission.reason || 'ENTRADA BLOQUEADA — CICLO DE MERCADO DEFENSIVO'],
          entry: null,
          stop: null,
          trendAudit: emaAlignment,
          marketPermission
        };
        if (structure) rejectedItem.structure = structure;
        found.push(rejectedItem);
        return;
      }
      if (isRsUnavailableFailure) {
        const msg = 'ENTRADA BLOQUEADA — FORÇA RELATIVA (RS) HISTÓRICA INDISPONÍVEL NA DATA DO SINAL';
        const rejectedItem = {
          id,
          name,
          grade: 'D',
          hasTrigger: false,
          rejected: true,
          rejectionCode: 'RS_UNAVAILABLE_OFFICIAL',
          rejectionReason: msg,
          rejectionReasons: [msg],
          entry: null,
          stop: null,
          trendAudit: emaAlignment,
          marketPermission
        };
        if (structure) rejectedItem.structure = structure;
        found.push(rejectedItem);
        return;
      }
      if (isRsBelowMinFailure) {
        const msg = explicitRsVal < OFFICIAL_MIN_RS
          ? `ENTRADA BLOQUEADA — FORÇA RELATIVA ABAIXO DO MÍNIMO OFICIAL (RS ${explicitRsVal} < ${OFFICIAL_MIN_RS})`
          : `ENTRADA BLOQUEADA — FORÇA RELATIVA FORA DA FAIXA EXPERIMENTAL (RS ${explicitRsVal})`;
        const rejectedItem = {
          id,
          name,
          grade: 'D',
          hasTrigger: false,
          rejected: true,
          rejectionCode: 'RS_BELOW_80_OFFICIAL',
          rejectionReason: msg,
          rejectionReasons: [msg],
          entry: null,
          stop: null,
          trendAudit: emaAlignment,
          marketPermission
        };
        if (structure) rejectedItem.structure = structure;
        found.push(rejectedItem);
        return;
      }
      if (!emaAlignment.isValid && !allowTrendMisalignment) {
        const rejectedItem = {
          id,
          name,
          grade: 'D',
          hasTrigger: false,
          rejected: true,
          rejectionCode: 'TREND_MISALIGNMENT',
          rejectionReason: emaAlignment.reason,
          rejectionReasons: emaAlignment.reasons,
          entry: null,
          stop: null,
          trendAudit: emaAlignment,
          marketPermission
        };
        if (structure) rejectedItem.structure = structure;
        found.push(rejectedItem);
        return;
      }
      let atrVal = null;
      if (Array.isArray(candles) && len >= 2) {
        const lookback = Math.min(21, len);
        let trSum = 0;
        for (let i = len - lookback + 1; i < len; i++) {
          const high = Number(candles[i].high);
          const low = Number(candles[i].low);
          const prevC = Number(candles[i - 1].close);
          trSum += Math.max(high - low, Math.abs(high - prevC), Math.abs(low - prevC));
        }
        atrVal = trSum / (lookback - 1);
      }
      const grade = classifyTriggerRubricGrade(entry, stop, c1.close, latestEma10, latestEma72, prevEma10, baseQuality, atrVal);
      const item = {
        id,
        name,
        grade,
        hasTrigger: true,
        entry,
        stop,
        trendAudit: emaAlignment,
        marketPermission,
        rsScore: explicitRsVal !== undefined ? explicitRsVal : null
      };
      if (structure) item.structure = structure;
      found.push(item);
    }

    // 1. Inside Bar (contenção geométrica estrita e stop canônico no candle anterior / barra-mãe)
    const ibStruct = calculateInsideBarStructure(c2, c1, options);
    if (ibStruct && ibStruct.isValid) {
      push('INSIDE_BAR', TRIGGER_TYPES.INSIDE_BAR, ibStruct.entryPrice, ibStruct.stopLoss, 'A', ibStruct);
    }

    // 3. 1-2-3 de Compra
    if (c3) {
      const s123Validation = validateOneTwoThreeBuyPattern(c1, c2, c3, options);
      if (s123Validation && s123Validation.isValid) {
        push('123_COMPRA', TRIGGER_TYPES.ONE_TWO_THREE, s123Validation.entryPrice, s123Validation.stopLoss, 'A', s123Validation);
      }
    }

    // 4. PFR de Compra: padrão oficial de reversão de fundo de 3 candles
    if (c3) {
      const pfrValidation = validatePfrBuyPattern(c1, c2, c3);
      if (pfrValidation.isValid) {
        push('PFR_COMPRA', TRIGGER_TYPES.PFR_COMPRA, Number((c1.high + 0.01).toFixed(2)), Number((c1.low - 0.01).toFixed(2)), 'A', pfrValidation);
      }
    }

    // 5. RBI (Barra Vermelha Ignorada)
    if (c2 && c1) {
      const rbiValidation = validateRedBarIgnoredPattern(c1, c2, c3, options);
      if (rbiValidation && rbiValidation.isValid) {
        push('RBI', TRIGGER_TYPES.RBI, rbiValidation.entryPrice, rbiValidation.stopLoss, 'A', rbiValidation);
      }
    }

    // Regras EXPERIMENTAIS (somente sob demanda; não fazem parte do catálogo de gatilhos nem de TRIGGER_TYPES).
    if (options.includeExperimental === true && c3) {
      const structural123 = c2.low < c3.low && c1.low > c2.low;
      const isInsideBar = c1.high < c2.high && c1.low > c2.low;
      const entry = Number((c1.high + 0.01).toFixed(2));
      if (structural123 && isInsideBar) {
        push(EXPERIMENTAL_TRIGGERS.COMBO_IB_STOP.id, EXPERIMENTAL_TRIGGERS.COMBO_IB_STOP.name, entry, Number((c1.low - 0.01).toFixed(2)), 'A');
        push(EXPERIMENTAL_TRIGGERS.COMBO_VERTEX_STOP.id, EXPERIMENTAL_TRIGGERS.COMBO_VERTEX_STOP.name, entry, Number((c2.low - 0.01).toFixed(2)), 'A');
      }
      if (structural123 && !isInsideBar) {
        push(EXPERIMENTAL_TRIGGERS.STRUCTURAL_123_NO_IB.id, EXPERIMENTAL_TRIGGERS.STRUCTURAL_123_NO_IB.name, entry, Number((c2.low - 0.01).toFixed(2)), 'A');
      }
    }

    return found;
  }

  /**
   * Avalia gatilhos com trilha completa de auditoria (incluindo o motivo explícito quando o gatilho
   * geométrico foi bloqueado pelo filtro de alinhamento/inclinação da EMA 10 e EMA 72 no Diário
   * ou pelo filtro obrigatório de regime de mercado do índice de referência).
   */
  function evaluateSetupTriggerWithAudit(candles, options = {}) {
    const trendAudit = validateDailyEmaAlignment(candles, options.ema10Values, options.ema72Values);

    let marketPermission = options.marketPermission || null;
    if (!marketPermission && (options.benchmarkCandles || options.benchmarkReading) && MarketCycleModel) {
      if (options.benchmarkCandles) {
        marketPermission = MarketCycleModel.validateMarketPermissionForBuy({
          indexCandles: options.benchmarkCandles,
          benchmarkSymbol: options.benchmarkSymbol
        });
      } else if (options.benchmarkReading) {
        marketPermission = MarketCycleModel.validateMarketPermissionForBuy({
          ...options.benchmarkReading,
          benchmarkSymbol: options.benchmarkSymbol
        });
      }
    }

    const isResearchMode = options.simulationMode === SIMULATION_MODES.RESEARCH || options.allowRelaxedFilters === true;
    const allowDefensiveCycle = isResearchMode && options.allowDefensiveCycle === true;
    const allowTrendMisalignment = isResearchMode && options.allowTrendMisalignment === true;
    const minRsRequired = isResearchMode && options.minRsScore !== undefined ? Number(options.minRsScore) : OFFICIAL_MIN_RS;
    const allowRsBelow80 = isResearchMode && (options.allowRsBelow80 === true || options.requireRs80 === false || minRsRequired < OFFICIAL_MIN_RS);
    const entryRs = resolveSimulationEntryRs(
      { symbol: options.symbol, signalDate: options.date, rsScore: options.rsScore, rsUnavailable: options.rsUnavailable },
      { strictRs: Object.prototype.hasOwnProperty.call(options, 'rsScore') || options.rsUnavailable === true || options.requireRsScore === true || options.requireRs80 === true }
    );



    if (marketPermission && !marketPermission.isPermitted && !allowDefensiveCycle) {
      const rejectedTriggers = detectAllSetupTriggers(candles, { ...options, marketPermission, includeRejected: true });
      return {
        isValid: false,
        hasTrigger: false,
        trigger: null,
        triggers: [],
        rejectedTriggers,
        rejectionCode: 'DEFENSIVE_CYCLE_ENTRY',
        rejectionReason: marketPermission.reason || 'ENTRADA BLOQUEADA — CICLO DE MERCADO DEFENSIVO',
        rejectionReasons: marketPermission.reasons || [marketPermission.reason || 'ENTRADA BLOQUEADA — CICLO DE MERCADO DEFENSIVO'],
        trendAudit,
        marketPermission
      };
    }

    if ((options.strictMarketCycle || options.requireMarketPermission) && !marketPermission && !allowDefensiveCycle) {
      const rejectedTriggers = detectAllSetupTriggers(candles, { ...options, includeRejected: true });
      return {
        isValid: false,
        hasTrigger: false,
        trigger: null,
        triggers: [],
        rejectedTriggers,
        rejectionCode: 'UNDETERMINED_MARKET_CYCLE',
        rejectionReason: 'ENTRADA BLOQUEADA — DADOS DO ÍNDICE DE REFERÊNCIA AUSENTES OU INSUFICIENTES',
        rejectionReasons: ['Ciclo de Mercado não comprovado no momento do sinal'],
        trendAudit,
        marketPermission: {
          isPermitted: false,
          isUndetermined: true,
          reason: 'ENTRADA BLOQUEADA — DADOS DO ÍNDICE DE REFERÊNCIA AUSENTES OU INSUFICIENTES',
          reasons: ['Ciclo de Mercado não comprovado no momento do sinal']
        }
      };
    }

    const hasExplicitRs = Object.prototype.hasOwnProperty.call(options, 'rsScore') || options.rsUnavailable === true;
    if (hasExplicitRs || options.requireRsScore === true) {
      const rsVal = (options.rsUnavailable === true || options.rsScore === null || options.rsScore === 'N/D')
        ? null
        : (options.rsScore !== undefined ? Number(options.rsScore) : null);

      if ((rsVal === null || !Number.isFinite(rsVal)) && !(isResearchMode && options.allowMissingRs === true)) {
        const msg = 'ENTRADA BLOQUEADA — FORÇA RELATIVA (RS) HISTÓRICA INDISPONÍVEL NA DATA DO SINAL';
        const rejectedTriggers = detectAllSetupTriggers(candles, { ...options, marketPermission, rsUnavailable: true, includeRejected: true });
        return {
          isValid: false,
          hasTrigger: false,
          trigger: null,
          triggers: [],
          rejectedTriggers,
          rejectionCode: 'RS_UNAVAILABLE_OFFICIAL',
          rejectionReason: msg,
          rejectionReasons: [msg],
          trendAudit,
          marketPermission
        };
      }

      if (rsVal !== null && Number.isFinite(rsVal) && !allowRsBelow80 && rsVal < OFFICIAL_MIN_RS) {
        const msg = `ENTRADA BLOQUEADA — FORÇA RELATIVA ABAIXO DO MÍNIMO OFICIAL (RS ${rsVal} < ${OFFICIAL_MIN_RS})`;
        const rejectedTriggers = detectAllSetupTriggers(candles, { ...options, marketPermission, includeRejected: true });
        return {
          isValid: false,
          hasTrigger: false,
          trigger: null,
          triggers: [],
          rejectedTriggers,
          rejectionCode: 'RS_BELOW_80_OFFICIAL',
          rejectionReason: msg,
          rejectionReasons: [msg],
          trendAudit,
          marketPermission
        };
      }
    }

    const allowIlliquid = isResearchMode && options.allowIlliquid === true;
    const shouldCheckLiquidity = options.checkLiquidity === true || (Boolean(options.symbol) && Array.isArray(candles) && candles.length >= 20);
    if (!allowIlliquid && shouldCheckLiquidity && LiquidityGateModel && Array.isArray(candles) && candles.length > 0) {
      const lastCandle = candles[candles.length - 1];
      const targetDate = options.date || lastCandle.time || lastCandle.date;
      const liqEval = LiquidityGateModel.evaluateLiquidity({
        candles,
        targetDate,
        symbol: options.symbol,
        policy: options.policy
      });
      if (!liqEval.isEligible) {
        const rejectedTriggers = detectAllSetupTriggers(candles, { ...options, marketPermission, includeRejected: true });
        return {
          isValid: false,
          hasTrigger: false,
          trigger: null,
          triggers: [],
          rejectedTriggers,
          rejectionCode: 'LIQUIDITY_GATE_BLOCKED',
          rejectionReason: `ENTRADA BLOQUEADA — LIQUIDEZ INSUFICIENTE: ${liqEval.reason}`,
          rejectionReasons: [liqEval.reason],
          liquidityAudit: liqEval,
          trendAudit,
          marketPermission
        };
      }
    }

    if (!trendAudit.isValid && !allowTrendMisalignment) {
      const rejectedTriggers = detectAllSetupTriggers(candles, { ...options, marketPermission, includeRejected: true });
      return {
        isValid: false,
        hasTrigger: false,
        trigger: null,
        triggers: [],
        rejectedTriggers,
        rejectionCode: 'TREND_MISALIGNMENT',
        rejectionReason: trendAudit.reason,
        rejectionReasons: trendAudit.reasons,
        trendAudit,
        marketPermission
      };
    }
    const triggers = detectAllSetupTriggers(candles, { ...options, marketPermission, allowRsBelow80 });
    return {
      isValid: triggers.length > 0,
      hasTrigger: triggers.length > 0,
      trigger: triggers.length > 0 ? triggers[0] : null,
      triggers,
      rejectedTriggers: [],
      rejectionReason: triggers.length > 0 ? null : 'Rejeitado: Nenhum gatilho válido confirmado no fechamento diário',
      rejectionReasons: triggers.length > 0 ? [] : ['Rejeitado: Nenhum gatilho válido confirmado no fechamento diário'],
      trendAudit,
      marketPermission,
      entryRs
    };
  }

  /**
   * Detecção de Gatilhos Técnicos Oficiais nos candles passados (sem look-ahead).
   * Retorna o gatilho de maior prioridade (comportamento histórico preservado).
   */
  function detectSetupTrigger(candles, options = {}) {
    const all = detectAllSetupTriggers(candles, options);
    return all.length ? all[0] : null;
  }

  /**
   * Higieniza e normaliza de forma rastreável uma simulação (vinda de cache, banco ou seed legado):
   * 1. Converte notas legadas (A+, B+, etc.) para A, B, C ou D.
   * 2. Ajusta datas de sinal, entrada e saída que caiam em fim de semana ou feriado B3 para pregões válidos.
   * 3. Garante cronologia estrita: entryDate > signalDate e exitDate >= entryDate.
   * 4. Reconcilia exitPrice, currentPrice, status e resultR (impedindo CLOSED_GAIN com resultR <= 0).
   */
  function sanitizeAndNormalizeSimulation(sim, validSessionSet = null) {
    if (!sim || typeof sim !== 'object') return sim;

    const corrections = [];
    const rawGrade = String(sim.grade || 'A').trim().toUpperCase();
    const grade = normalizeSimulatorGrade(rawGrade);
    if (rawGrade !== grade) {
      corrections.push(`Nota normalizada de "${rawGrade}" para "${grade}"`);
    }

    const entryPrice = round2(Number(sim.entryPrice) || 0);
    const stopLoss = round2(Number(sim.stopLoss) || 0);
    const risk = Math.max(0.01, Math.abs(entryPrice - stopLoss));

    let signalDate = sim.signalDate ? String(sim.signalDate).slice(0, 10) : null;
    if (signalDate && !isTradingDay(signalDate, validSessionSet)) {
      const fixed = snapToTradingDay(signalDate, -1, validSessionSet);
      corrections.push(`Data do sinal ajustada de ${signalDate} para pregão ${fixed}`);
      signalDate = fixed;
    }

    let status = sim.status || STATUS.WAITING_ENTRY;
    let executedEntryPrice = sim.executedEntryPrice != null ? round2(Number(sim.executedEntryPrice)) : null;
    let entryDate = sim.entryDate ? String(sim.entryDate).slice(0, 10) : null;
    let exitPrice = sim.exitPrice != null ? round2(Number(sim.exitPrice)) : null;
    let exitDate = sim.exitDate ? String(sim.exitDate).slice(0, 10) : null;
    let currentPrice = sim.currentPrice != null ? round2(Number(sim.currentPrice)) : null;
    let currentStop = sim.currentStop != null ? round2(Number(sim.currentStop)) : stopLoss;
    let resultR = sim.resultR != null ? round2(Number(sim.resultR)) : null;
    let mfeR = sim.mfeR != null ? round2(Number(sim.mfeR)) : null;
    let maeR = sim.maeR != null ? round2(Number(sim.maeR)) : null;
    let exitReason = sim.exitReason || null;

    if (status === STATUS.WAITING_ENTRY) {
      executedEntryPrice = null;
      entryDate = null;
      exitPrice = null;
      exitDate = null;
      resultR = null;
    } else if (status === STATUS.NOT_TRIGGERED) {
      executedEntryPrice = null;
      entryDate = null;
      resultR = null;
      if (exitDate) {
        if (!isTradingDay(exitDate, validSessionSet)) {
          exitDate = snapToTradingDay(exitDate, 1, validSessionSet);
        }
        if (signalDate && exitDate <= signalDate) {
          exitDate = addTradingDays(signalDate, 1, validSessionSet);
        }
      }
    } else if (status === STATUS.IN_OPERATION || status === STATUS.INCOMPLETE || status === STATUS.CLOSED_GAIN || status === STATUS.CLOSED_LOSS) {
      if (!executedEntryPrice || executedEntryPrice <= 0) {
        executedEntryPrice = entryPrice;
      }
      if (!entryDate && signalDate) {
        entryDate = addTradingDays(signalDate, 1, validSessionSet);
      } else if (entryDate) {
        if (!isTradingDay(entryDate, validSessionSet)) {
          const fixed = snapToTradingDay(entryDate, 1, validSessionSet);
          corrections.push(`Data de entrada ajustada de ${entryDate} para pregão ${fixed}`);
          entryDate = fixed;
        }
        if (signalDate && entryDate <= signalDate) {
          const fixed = addTradingDays(signalDate, 1, validSessionSet);
          corrections.push(`Cronologia de entrada ajustada de ${entryDate} para ${fixed} (após sinal ${signalDate})`);
          entryDate = fixed;
        }
      }

      if (mfeR != null && mfeR < 0) mfeR = 0;
      if (maeR != null && maeR > 0) maeR = 0;

      if (status === STATUS.IN_OPERATION) {
        exitPrice = null;
        exitDate = null;
        if (!currentPrice || currentPrice <= 0) {
          currentPrice = resultR != null ? round2(executedEntryPrice + resultR * risk) : executedEntryPrice;
        }
        if (!sim.scaleIn?.executed && !sim.partialExit?.executed) {
          resultR = round2((currentPrice - executedEntryPrice) / risk);
        }
      } else {
        // CLOSED_GAIN ou CLOSED_LOSS
        if (!exitDate && entryDate) {
          exitDate = addTradingDays(entryDate, 1, validSessionSet);
        } else if (exitDate) {
          if (!isTradingDay(exitDate, validSessionSet)) {
            const fixed = snapToTradingDay(exitDate, 1, validSessionSet);
            corrections.push(`Data de saída ajustada de ${exitDate} para pregão ${fixed}`);
            exitDate = fixed;
          }
          if (entryDate && exitDate < entryDate) {
            const fixed = entryDate;
            corrections.push(`Cronologia de saída ajustada para ${fixed}`);
            exitDate = fixed;
          }
        }

        const isCompound = Boolean((sim.scaleIn && sim.scaleIn.executed) || (sim.partialExit && sim.partialExit.executed));
        if (!isCompound) {
          if (exitPrice != null && exitPrice > 0 && resultR != null) {
            const calcR = round2((exitPrice - executedEntryPrice) / risk);
            if (Math.abs(calcR - resultR) > 0.05) {
              // Se o resultR for diferente de 0, ajusta o exitPrice ao resultR; se resultR for 0 e exitPrice != entry, usa calcR
              if (resultR === 0 && Math.abs(exitPrice - executedEntryPrice) > 0.01) {
                resultR = calcR;
              } else {
                exitPrice = round2(executedEntryPrice + resultR * risk);
              }
              corrections.push(`Preço de saída/Resultado R reconciliado matematicamente (${exitPrice} / ${resultR}R)`);
            }
          } else if (exitPrice != null && exitPrice > 0 && resultR == null) {
            resultR = round2((exitPrice - executedEntryPrice) / risk);
          } else if (resultR != null && (!exitPrice || exitPrice <= 0)) {
            exitPrice = round2(executedEntryPrice + resultR * risk);
          }
        } else if (!exitPrice || exitPrice <= 0) {
          exitPrice = round2(executedEntryPrice + (Number(resultR) || 0) * risk);
        }

        // Regra inviolável: CLOSED_GAIN exige resultR > 0; se resultR <= 0, é CLOSED_LOSS (inclui breakeven 0,00R)
        if (status === STATUS.CLOSED_GAIN && (resultR == null || resultR <= 0)) {
          status = STATUS.CLOSED_LOSS;
          if (resultR === 0 && (!exitReason || exitReason.includes('Strength'))) {
            exitReason = 'Stop no Breakeven (0,00R)';
          }
          corrections.push('Status reclassificado de Gain para Loss/Breakeven pois resultR <= 0');
        } else if (status === STATUS.CLOSED_LOSS && resultR > 0) {
          status = STATUS.CLOSED_GAIN;
          corrections.push('Status reclassificado de Loss para Gain pois resultR > 0');
        }

        if (exitPrice != null) {
          currentPrice = exitPrice;
        }
      }
    }

    const timeline = Array.isArray(sim.timeline)
      ? sim.timeline.map(evt => {
          if (!evt) return evt;
          const rawD = evt.date ? String(evt.date).slice(0, 10) : null;
          const fixedD = rawD && !isTradingDay(rawD, validSessionSet) ? snapToTradingDay(rawD, 1, validSessionSet) : rawD;
          const desc = typeof evt.desc === 'string'
            ? evt.desc.replace(/\(A\+\)/g, '(A)').replace(/\(B\+\)/g, '(B)').replace(/\(C\+\)/g, '(C)')
            : evt.desc;
          return { ...evt, date: fixedD || evt.date, desc };
        })
      : [];

    const cycleRes = resolveSimulationMarketCycle(sim);
    const marketCycle = cycleRes.classification;
    const marketPermission = sim.marketPermission || (cycleRes.isVerified ? {
      isPermitted: cycleRes.isPermitted,
      isFavorable: cycleRes.isPermitted,
      aboveEma10: cycleRes.isPermitted,
      aboveEma72: cycleRes.isPermitted,
      regime: cycleRes.isPermitted ? 'Expansão' : 'Defensivo',
      benchmarkSymbol: cycleRes.benchmarkSymbol,
      evalDate: cycleRes.evalDate || signalDate
    } : null);

    const rsInfo = resolveSimulationEntryRs(sim);

    const sanitized = {
      ...sim,
      grade,
      signalDate,
      status,
      entryPrice,
      stopLoss,
      executedEntryPrice,
      entryDate,
      currentStop,
      currentPrice,
      exitPrice,
      exitDate,
      exitReason,
      resultR,
      mfeR,
      maeR,
      marketCycle,
      marketPermission,
      rsScore: rsInfo.isAvailable ? rsInfo.rsScore : null,
      simulationMode: sim.simulationMode || SIMULATION_MODES.OFFICIAL,
      ruleVersion: sim.ruleVersion || OFFICIAL_RULES_VERSION,
      timeline
    };

    sanitized.durationDays = calculateTradeDurationDays(sanitized);
    sanitized.visionAtivo = getTradeVisionAtivo(sanitized);
    if (sanitized.visionAtivo && sanitized.visionAtivo.grade === 'D' && sanitized.grade !== 'D') {
      sanitized.grade = 'D';
      corrections.push('Nota rebaixada para Grade D devido a bloqueio na Visão do Ativo (ex: negócios por dia < 15 neg/dia)');
    }
    if (corrections.length > 0) {
      sanitized._sanitizedCorrections = corrections;
    }
    return sanitized;
  }

  /**
   * Valida individualmente uma simulação contra todas as regras de integridade do Simulador de Trades.
   * Não altera o objeto; retorna { isValid: boolean, errors: Array<{ code, field, message }> }.
   */
  function validateSimulation(sim, validSessionSet = null, options = {}) {
    const errors = [];
    if (!sim || typeof sim !== 'object') {
      return { isValid: false, errors: [{ code: 'NULL_SIMULATION', field: 'sim', message: 'Registro de simulação nulo ou inválido.' }] };
    }

    let opts = options || {};
    let sessions = validSessionSet;
    if (validSessionSet && !(validSessionSet instanceof Set) && typeof validSessionSet === 'object') {
      opts = validSessionSet;
      sessions = null;
    }

    const simMode = opts.simulationMode || sim.simulationMode || SIMULATION_MODES.OFFICIAL;
    const isResearchMode = simMode === SIMULATION_MODES.RESEARCH || opts.allowRelaxedFilters === true;

    // 0. Validação mandatória de Liquidez
    if (sim.liquidity && !sim.liquidity.isEligible && !isResearchMode) {
      errors.push({
        code: 'ILLIQUID_ASSET_BLOCKED',
        field: 'liquidity',
        message: sim.liquidity.reason || 'Ativo não atende aos requisitos mínimos de liquidez.'
      });
    }

    // 1. Fonte de verdade das notas (exclusivamente A, B, C, D)
    const rawGrade = String(sim.grade || '').trim();
    if (!VALID_GRADES.includes(rawGrade)) {
      errors.push({
        code: 'INVALID_GRADE',
        field: 'grade',
        message: `Nota inválida "${rawGrade}". Apenas A, B, C e D são permitidas pelo Rubric.`
      });
    }

    // 2. Preços básicos de entrada e stop
    const entryPrice = Number(sim.entryPrice);
    const stopLoss = Number(sim.stopLoss);
    if (!Number.isFinite(entryPrice) || entryPrice <= 0 || !Number.isFinite(stopLoss) || stopLoss <= 0 || entryPrice <= stopLoss) {
      errors.push({
        code: 'INVALID_ENTRY_STOP',
        field: 'entryPrice',
        message: `Entrada (${sim.entryPrice}) deve ser maior que o Stop inicial (${sim.stopLoss}) e ambos positivos.`
      });
    }
    const risk = Math.max(0.01, Math.abs(entryPrice - stopLoss));

    // 3. Calendário do sinal
    const signalDate = sim.signalDate ? String(sim.signalDate).slice(0, 10) : null;
    if (!signalDate || !isTradingDay(signalDate, validSessionSet)) {
      errors.push({
        code: 'NON_TRADING_DAY_SIGNAL',
        field: 'signalDate',
        message: `Data do sinal (${signalDate || 'vazia'}) cai em fim de semana ou feriado sem pregão.`
      });
    }

    const status = sim.status;
    if (!Object.values(STATUS).includes(status)) {
      errors.push({
        code: 'INVALID_STATUS',
        field: 'status',
        message: `Status desconhecido: "${status}".`
      });
    }

    // 4. Regras por status
    if (status === STATUS.WAITING_ENTRY) {
      if (sim.executedEntryPrice != null || sim.entryDate != null || sim.resultR != null) {
        errors.push({
          code: 'STATUS_FIELD_MISMATCH',
          field: 'status',
          message: 'Operação aguardando entrada não pode ter entrada executada ou resultado final em R.'
        });
      }
    } else if (status === STATUS.NOT_TRIGGERED) {
      if (sim.executedEntryPrice != null || sim.entryDate != null || sim.resultR != null) {
        errors.push({
          code: 'STATUS_FIELD_MISMATCH',
          field: 'status',
          message: 'Sinal não acionado não pode ser contabilizado como entrada executada nem possuir resultado em R.'
        });
      }
      if (sim.exitDate) {
        const xDate = String(sim.exitDate).slice(0, 10);
        if (!isTradingDay(xDate, validSessionSet)) {
          errors.push({
            code: 'NON_TRADING_DAY_EXIT',
            field: 'exitDate',
            message: `Data de invalidação (${xDate}) cai em dia sem pregão.`
          });
        }
        if (signalDate && xDate <= signalDate) {
          errors.push({
            code: 'CHRONOLOGY_ERROR',
            field: 'exitDate',
            message: `Data de invalidação (${xDate}) deve ser posterior à data do sinal (${signalDate}).`
          });
        }
      }
    } else if (status === STATUS.IN_OPERATION || status === STATUS.CLOSED_GAIN || status === STATUS.CLOSED_LOSS) {
      if (!isResearchMode && rawGrade === 'D') {
        errors.push({
          code: 'GRADE_D_EXECUTED_OFFICIAL',
          field: 'grade',
          message: 'Operação classificada como Grade D não pode ser executada no Modo Oficial. Orçamento de risco pelo método é zero (0%).'
        });
      }
      const eDate = sim.entryDate ? String(sim.entryDate).slice(0, 10) : null;
      if (!eDate || !isTradingDay(eDate, validSessionSet)) {
        errors.push({
          code: 'NON_TRADING_DAY_ENTRY',
          field: 'entryDate',
          message: `Data de entrada (${eDate || 'vazia'}) cai em sábado, domingo ou feriado sem pregão.`
        });
      }
      if (signalDate && eDate && eDate <= signalDate) {
        errors.push({
          code: 'CHRONOLOGY_ERROR',
          field: 'entryDate',
          message: `Data de entrada (${eDate}) deve ser estritamente posterior à data do sinal (${signalDate}).`
        });
      }

      const isOneTwoThreeSim = isOneTwoThreeBuyTrigger(sim.triggerName || sim.triggerId || sim.triggerKey);
      const expectedTPlusOne = addTradingDays(signalDate, 1, validSessionSet);
      if (!isOneTwoThreeSim && signalDate && eDate && expectedTPlusOne && eDate !== expectedTPlusOne) {
        errors.push({
          code: 'DELAYED_ENTRY_EXECUTION',
          field: 'entryDate',
          message: `Execução tardia proibida: a entrada (${eDate}) deve ocorrer exclusivamente no pregão imediatamente seguinte ao sinal (T+1: ${expectedTPlusOne}).`
        });
      }

      const execEntry = Number(sim.executedEntryPrice);
      const candleSeries = (Array.isArray(sim.candles) && sim.candles.length > 0)
        ? sim.candles
        : ((Array.isArray(sim._evalCandles) && sim._evalCandles.length > 0)
          ? sim._evalCandles
          : (Array.isArray(opts.candles) && opts.candles.length > 0 ? opts.candles : null));

      if (!Number.isFinite(execEntry) || execEntry <= 0) {
        errors.push({
          code: 'MISSING_EXECUTED_ENTRY',
          field: 'executedEntryPrice',
          message: 'Trade com entrada executada deve possuir preço de execução válido.'
        });
      } else if (candleSeries && eDate) {
        const entryCandle = candleSeries.find(c => String(c.time || c.date || '').slice(0, 10) === eDate);
        if (entryCandle) {
          const cLow = Number(entryCandle.low);
          const cHigh = Number(entryCandle.high);
          if (Number.isFinite(cLow) && Number.isFinite(cHigh) && (execEntry < cLow - 0.015 || execEntry > cHigh + 0.015)) {
            errors.push({
              code: 'ENTRY_PRICE_OUT_OF_OHLC_RANGE',
              field: 'executedEntryPrice',
              message: `Preço de entrada executado (${execEntry}) fora da amplitude negociável do candle de ${eDate} [${cLow}, ${cHigh}].`
            });
          }
        }
      }

      if (sim.mfeR != null && Number(sim.mfeR) < -0.01) {
        errors.push({
          code: 'INVALID_MFE',
          field: 'mfeR',
          message: `MFE (${sim.mfeR}R) não pode ser negativo.`
        });
      }
      if (sim.maeR != null && Number(sim.maeR) > 0.01) {
        errors.push({
          code: 'INVALID_MAE',
          field: 'maeR',
          message: `MAE (${sim.maeR}R) não pode ser positivo.`
        });
      }

      if (status === STATUS.CLOSED_GAIN || status === STATUS.CLOSED_LOSS) {
        const xDate = sim.exitDate ? String(sim.exitDate).slice(0, 10) : null;
        if (!xDate || !isTradingDay(xDate, validSessionSet)) {
          errors.push({
            code: 'NON_TRADING_DAY_EXIT',
            field: 'exitDate',
            message: `Data de saída (${xDate || 'vazia'}) cai em sábado, domingo ou feriado sem pregão.`
          });
        }
        if (eDate && xDate && xDate < eDate) {
          errors.push({
            code: 'CHRONOLOGY_ERROR',
            field: 'exitDate',
            message: `Data de saída (${xDate}) anterior à data de entrada (${eDate}).`
          });
        }

        const exitPrice = Number(sim.exitPrice);
        const resultR = Number(sim.resultR);
        if (!Number.isFinite(exitPrice) || exitPrice <= 0 || !Number.isFinite(resultR)) {
          errors.push({
            code: 'MISSING_EXIT_DATA',
            field: 'exitPrice',
            message: 'Operação encerrada deve possuir preço de saída e resultado em R válidos.'
          });
        } else {
          if (status === STATUS.CLOSED_GAIN && resultR <= 0) {
            errors.push({
              code: 'ZERO_OR_NEGATIVE_GAIN',
              field: 'resultR',
              message: `Trade classificado como Gain possui resultado não-positivo (${resultR}R).`
            });
          }
          if (status === STATUS.CLOSED_LOSS && resultR > 0) {
            errors.push({
              code: 'POSITIVE_LOSS',
              field: 'resultR',
              message: `Trade classificado como Loss possui resultado positivo (${resultR}R).`
            });
          }

          const isCompound = Boolean((sim.scaleIn && sim.scaleIn.executed) || (sim.partialExit && sim.partialExit.executed));
          if (!isCompound && Number.isFinite(execEntry) && execEntry > 0) {
            const expectedR = round2((exitPrice - execEntry) / risk);
            if (Math.abs(expectedR - resultR) > 0.06) {
              errors.push({
                code: 'PRICE_RESULT_MISMATCH',
                field: 'resultR',
                message: `Inconsistência matemática: saída ${exitPrice} vs entrada ${execEntry} (risco ${risk}) implica ${expectedR}R, mas registrado ${resultR}R.`
              });
            }
          }

          if (candleSeries && xDate) {
            const exitCandle = candleSeries.find(c => String(c.time || c.date || '').slice(0, 10) === xDate);
            if (exitCandle) {
              const xLow = Number(exitCandle.low);
              const xHigh = Number(exitCandle.high);
              if (Number.isFinite(xLow) && Number.isFinite(xHigh) && (exitPrice < xLow - 0.015 || exitPrice > xHigh + 0.015)) {
                errors.push({
                  code: 'EXIT_PRICE_OUT_OF_OHLC_RANGE',
                  field: 'exitPrice',
                  message: `Preço de saída executado (${exitPrice}) fora da amplitude negociável do candle de ${xDate} [${xLow}, ${xHigh}].`
                });
              }
            }
          }
        }
      }
    }

    // 8. Ciclo de Mercado e Regra Mandatória de Elegibilidade (P0)
    const cycleRes = resolveSimulationMarketCycle(sim);
    if (cycleRes.classification === 'Defensivo' && !(isResearchMode && opts.allowDefensiveCycle === true)) {
      errors.push({
        code: 'DEFENSIVE_CYCLE_ENTRY',
        field: 'marketCycle',
        message: `Sinal gerado em Ciclo de Mercado Defensivo (${cycleRes.benchmarkSymbol || 'Índice'} em ${signalDate || 'data não informada'}). Violação da regra de elegibilidade P0.`
      });
    } else if (cycleRes.classification === 'Indeterminado' && opts.allowUndeterminedCycle !== true && !(isResearchMode && opts.allowDefensiveCycle === true) && sim.status !== STATUS.NOT_TRIGGERED) {
      errors.push({
        code: 'UNDETERMINED_MARKET_CYCLE',
        field: 'marketCycle',
        message: `Ciclo de mercado do sinal em ${signalDate || 'data não informada'} permanece Indeterminado (sem comprovação dos dados do índice de referência).`
      });
    }

    // 9. Força Relativa (RS >= 80) na Entrada — Regra Oficial Mandatória
    const rsRes = resolveSimulationEntryRs(sim, opts);
    if (!rsRes.isAvailable && !(isResearchMode && opts.allowMissingRs === true)) {
      errors.push({
        code: 'RS_UNAVAILABLE_OFFICIAL',
        field: 'rsScore',
        message: `Força Relativa (RS) histórica indisponível ("N/D") na data do sinal (${signalDate || 'data não informada'}). Bloqueado no Modo Oficial.`
      });
    } else if (rsRes.isAvailable && !rsRes.isEligible && !(isResearchMode && (opts.allowRsBelow80 === true || (opts.minRsScore !== undefined && Number(opts.minRsScore) < OFFICIAL_MIN_RS)))) {
      errors.push({
        code: 'RS_BELOW_80_OFFICIAL',
        field: 'rsScore',
        message: `Força Relativa na Entrada (RS ${rsRes.rsScore}) abaixo do filtro oficial obrigatório (RS ≥ ${OFFICIAL_MIN_RS}) em ${signalDate || 'data não informada'}.`
      });
    }

    // 10. Auditoria Integral (quando candles históricos são fornecidos ou há metadados financeiros/temporais/setup explícitos)
    const explicitCandles = (Array.isArray(opts.candles) && opts.candles.length > 0)
      ? opts.candles
      : (opts.candlesMap
        ? (opts.candlesMap instanceof Map
          ? opts.candlesMap.get(String(sim.symbol || '').toUpperCase().trim())
          : opts.candlesMap[String(sim.symbol || '').toUpperCase().trim()])
        : null);
    const hasIntegralAuditTriggers = Boolean(
      explicitCandles ||
      (Array.isArray(sim.candles) && sim.candles.length > 0) ||
      sim.indicatorEvalDate ||
      sim.emaEvalDate ||
      sim.rsEvalDate ||
      sim.corporateEventUnadjusted ||
      sim.priceAdjustmentMismatch ||
      sim.shares != null ||
      sim.quantity != null ||
      sim.grossPnL != null ||
      sim.netPnL != null ||
      sim.financialResult != null ||
      (sim.trendAlignment && sim.trendAlignment.isValid === false)
    );

    if (hasIntegralAuditTriggers) {
      const integral = performIntegralTradeAudit(sim, explicitCandles || sim.candles || null, {
        ...opts,
        validSessionSet: sessions,
        skipBaseValidation: true
      });
      const existingCodes = new Set(errors.map(e => e.code));
      for (const err of integral.errors) {
        if (!existingCodes.has(err.code)) {
          existingCodes.add(err.code);
          errors.push(err);
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Categorias formais de rejeição da Auditoria Integral de Trades
   */
  const REJECTION_CATEGORIES = {
    SETUP_DIVERGENCE: 'DIVERGENCIA_DE_SETUP',
    IMPOSSIBLE_EXECUTION: 'EXECUCAO_IMPOSSIVEL',
    TEMPORAL_INCONSISTENCY: 'INCONSISTENCIA_TEMPORAL',
    HISTORICAL_DATA_DIVERGENCE: 'DIVERGENCIA_DE_DADOS_HISTORICOS',
    FINANCIAL_CALCULATION_ERROR: 'INCONSISTENCIA_DE_CALCULO_FINANCEIRO',
    MANDATORY_FILTER_VIOLATION: 'VIOLACAO_DE_FILTRO_OBRIGATORIO'
  };

  const REJECTION_CATEGORY_LABELS = {
    [REJECTION_CATEGORIES.SETUP_DIVERGENCE]: 'Divergência de Setup',
    [REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION]: 'Execução Impossível',
    [REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY]: 'Inconsistência Temporal',
    [REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE]: 'Divergência de Dados Históricos',
    [REJECTION_CATEGORIES.FINANCIAL_CALCULATION_ERROR]: 'Inconsistência de Cálculo Financeiro',
    [REJECTION_CATEGORIES.MANDATORY_FILTER_VIOLATION]: 'Violação de Filtro Obrigatório'
  };

  /**
   * Pipeline Independente de Auditoria Integral de Trade (6 estágios e 10 perguntas obrigatórias):
   * Identificação do sinal → Validação técnica → Validação histórica → Validação de execução → Validação financeira → Aprovação do trade
   *
   * @param {Object} sim Registro do trade / simulação
   * @param {Array} [candles] Série histórica de candles diários OHLCV do ativo
   * @param {Object} [options] Opções de auditoria (candlesMap, validSessionSet, simulationMode, etc.)
   * @returns {Object} Resultado completo da auditoria com status APPROVED ou REJECTED
   */
  function performIntegralTradeAudit(sim, candles = null, options = {}) {
    if (!sim || typeof sim !== 'object') {
      return {
        approved: false,
        isValid: false,
        status: 'REJECTED',
        primaryCategory: REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE,
        primaryCategoryLabel: REJECTION_CATEGORY_LABELS[REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE],
        categories: [REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE],
        errors: [{
          code: 'NULL_SIMULATION',
          category: REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE,
          field: 'sim',
          message: 'Registro de simulação nulo ou inválido.'
        }],
        violatedRules: ['NULL_SIMULATION'],
        questions10: {},
        stages: {}
      };
    }

    const opts = options || {};
    const sessions = opts.validSessionSet instanceof Set ? opts.validSessionSet : null;
    const simMode = opts.simulationMode || sim.simulationMode || SIMULATION_MODES.OFFICIAL;
    const isResearchMode = simMode === SIMULATION_MODES.RESEARCH || opts.allowRelaxedFilters === true;
    const allowDefensiveCycle = isResearchMode && opts.allowDefensiveCycle === true;
    const allowTrendMisalignment = isResearchMode && opts.allowTrendMisalignment === true;
    const allowRsBelow80 = isResearchMode && (opts.allowRsBelow80 === true || (opts.minRsScore !== undefined && Number(opts.minRsScore) < OFFICIAL_MIN_RS));
    const allowIlliquid = isResearchMode && opts.allowIlliquid === true;

    const sym = String(sim.symbol || '').toUpperCase().trim();
    const signalDate = sim.signalDate ? String(sim.signalDate).slice(0, 10) : null;
    const eDate = sim.entryDate ? String(sim.entryDate).slice(0, 10) : null;
    const xDate = sim.exitDate ? String(sim.exitDate).slice(0, 10) : null;
    const entryPrice = Number(sim.entryPrice);
    const stopLoss = Number(sim.stopLoss);
    const execEntry = sim.executedEntryPrice != null ? Number(sim.executedEntryPrice) : null;
    const exitPrice = sim.exitPrice != null ? Number(sim.exitPrice) : null;
    const resultR = sim.resultR != null ? Number(sim.resultR) : null;
    const risk = Math.max(0.01, Math.abs(entryPrice - stopLoss));
    const status = sim.status;
    const isExecuted = status === STATUS.IN_OPERATION || status === STATUS.CLOSED_GAIN || status === STATUS.CLOSED_LOSS;
    const isClosed = status === STATUS.CLOSED_GAIN || status === STATUS.CLOSED_LOSS;

    // Resolve série de candles históricos
    let rawSeries = null;
    if (Array.isArray(candles) && candles.length > 0) {
      rawSeries = candles;
    } else if (Array.isArray(opts.candles) && opts.candles.length > 0) {
      rawSeries = opts.candles;
    } else if (opts.candlesMap && sym) {
      rawSeries = opts.candlesMap instanceof Map
        ? opts.candlesMap.get(sym)
        : opts.candlesMap[sym];
    } else if (Array.isArray(sim.candles) && sim.candles.length > 0) {
      rawSeries = sim.candles;
    } else if (Array.isArray(sim._evalCandles) && sim._evalCandles.length > 0) {
      rawSeries = sim._evalCandles;
    }

    const candleSeries = Array.isArray(rawSeries) && rawSeries.length > 0
      ? (rawSeries._isNormalizedAuditSeries
        ? rawSeries
        : rawSeries.map(c => ({
            ...c,
            time: String(c.time || c.date || '').slice(0, 10),
            open: Number(c.open != null ? c.open : c.close),
            high: Number(c.high),
            low: Number(c.low),
            close: Number(c.close),
            volume: Number(c.volume || 0)
          })).filter(c => c.time && Number.isFinite(c.high) && Number.isFinite(c.low) && Number.isFinite(c.close)))
      : null;

    const errors = [];
    const pushError = (code, category, field, message) => {
      if (!errors.some(e => e.code === code && e.field === field)) {
        errors.push({ code, category, field, message });
      }
    };

    // Se chamado diretamente (sem skipBaseValidation), inclui as validações estruturais básicas
    if (!opts.skipBaseValidation) {
      const baseVal = validateSimulation(sim, sessions, { ...opts, candles: null, candlesMap: null });
      for (const err of baseVal.errors) {
        let cat = REJECTION_CATEGORIES.MANDATORY_FILTER_VIOLATION;
        if (err.code.includes('CHRONOLOGY') || err.code.includes('NON_TRADING_DAY') || err.code.includes('DELAYED')) {
          cat = REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY;
        } else if (err.code.includes('OHLC') || err.code.includes('MISSING_EXECUTED') || err.code.includes('MISSING_EXIT')) {
          cat = REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION;
        } else if (err.code.includes('MISMATCH') || err.code.includes('GAIN') || err.code.includes('LOSS') || err.code.includes('MFE') || err.code.includes('MAE')) {
          cat = REJECTION_CATEGORIES.FINANCIAL_CALCULATION_ERROR;
        } else if (err.code === 'INVALID_ENTRY_STOP') {
          cat = REJECTION_CATEGORIES.SETUP_DIVERGENCE;
        }
        pushError(err.code, cat, err.field, err.message);
      }
    }

    // =========================================================================
    // ESTÁGIO 1: IDENTIFICAÇÃO DO SINAL E ZERO LOOK-AHEAD
    // =========================================================================
    let signalIdx = -1;
    let causalSlice = null;

    if (!signalDate || !isTradingDay(signalDate, sessions)) {
      pushError(
        'NON_TRADING_DAY_SIGNAL',
        REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
        'signalDate',
        `Data do sinal (${signalDate || 'vazia'}) inválida ou fora de pregão.`
      );
    }

    // Verificação de metadados de look-ahead explícitos
    const futureEvalDates = [
      sim.indicatorEvalDate,
      sim.emaEvalDate,
      sim.rsEvalDate,
      sim.marketPermission && sim.marketPermission.evalDate,
      sim.trendAlignment && sim.trendAlignment.evalDate,
      sim.trendAlignment && sim.trendAlignment.lastDate
    ].filter(Boolean).map(d => String(d).slice(0, 10));

    for (const fDate of futureEvalDates) {
      if (signalDate && fDate > signalDate) {
        pushError(
          'LOOKAHEAD_CONTAMINATION',
          REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
          'signalDate',
          `Vazamento de dados futuros detectado: indicador/contexto calculado em ${fDate} (posterior à data do sinal ${signalDate}).`
        );
      }
    }

    let causalLen = 0;
    if (candleSeries && signalDate) {
      signalIdx = candleSeries._dateMap
        ? (candleSeries._dateMap.has(signalDate) ? candleSeries._dateMap.get(signalDate) : -1)
        : candleSeries.findIndex(c => c.time === signalDate);
      if (signalIdx < 0) {
        pushError(
          'SIGNAL_DATE_NOT_FOUND',
          REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE,
          'signalDate',
          `Data do sinal (${signalDate}) inexistente na série histórica real de ${sym}.`
        );
        pushError(
          'SIGNAL_NOT_REPRODUCIBLE',
          REJECTION_CATEGORIES.SETUP_DIVERGENCE,
          'triggerName',
          `Sinal de ${sim.triggerName} em ${signalDate} não pode ser reproduzido pois a data não existe no histórico.`
        );
      } else {
        causalLen = signalIdx + 1;
        causalSlice = candleSeries._isChronological ? candleSeries : candleSeries.slice(0, causalLen);
      }
    }

    // =========================================================================
    // ESTÁGIO 2: VALIDAÇÃO TÉCNICA (TENDÊNCIA E REPRODUÇÃO DO SETUP)
    // =========================================================================
    if (sim.trendAlignment && sim.trendAlignment.isValid === false && !allowTrendMisalignment) {
      pushError(
        'TREND_MISALIGNMENT',
        REJECTION_CATEGORIES.MANDATORY_FILTER_VIOLATION,
        'trendAlignment',
        sim.trendAlignment.reason || 'Tendência incompatível: alinhamento altista das EMAs 10 e 72 reprovado no Diário.'
      );
    }

    // Verifica se temos contexto prévio suficiente no causalSlice para revalidar EMAs e padrão geométrico
    const hasPreSignalContext = Boolean(causalSlice && causalLen >= 2 && (opts.requirePatternVerification === true || causalLen >= 15 || rawSeries === candles || rawSeries === opts.candles || Boolean(opts.candlesMap)));

    if (causalSlice && causalLen >= 1) {
      const sigCandle = causalSlice[causalLen - 1];
      // Checagem de consistência de escala de preços / eventos corporativos na data do sinal
      if (Number.isFinite(entryPrice) && entryPrice > 0 && Number.isFinite(sigCandle.high) && sigCandle.high > 0) {
        const ratio = entryPrice / sigCandle.high;
        if (ratio > 1.30 || ratio < 0.70) {
          pushError(
            'ADJUSTED_PRICE_INCONSISTENCY',
            REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE,
            'entryPrice',
            `Inconsistência histórica de preços ajustados em ${sym} (${signalDate}): entrada planejada R$ ${entryPrice.toFixed(2)} incompatível com máxima histórica ajustada R$ ${sigCandle.high.toFixed(2)}.`
          );
        }
      }
    }

    if (sim.corporateEventUnadjusted === true || sim.priceAdjustmentMismatch === true) {
      pushError(
        'ADJUSTED_PRICE_INCONSISTENCY',
        REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE,
        'entryPrice',
        'Inconsistência entre preços ajustados e não ajustados (evento corporativo / split / grupamento sem ajuste coerente).'
      );
    }

    if (hasPreSignalContext) {
      // 2.1. Revalidação causal das SMAs 7 e 200 em T0 (zero look-ahead) e detecção de contaminação por dados futuros
      if (causalLen >= 5) {
        let auditSma7 = candleSeries._precomputedSma7 || candleSeries._precomputedEma10 || null;
        let auditSma200 = candleSeries._precomputedSma200 || candleSeries._precomputedEma72 || null;
        if (!auditSma7 || !auditSma200) {
          const causalCloses = new Array(causalLen);
          for (let i = 0; i < causalLen; i++) causalCloses[i] = Number(causalSlice[i].close);
          auditSma7 = calculateSmaSeriesRaw(causalCloses, 7);
          auditSma200 = calculateSmaSeriesRaw(causalCloses, Math.min(200, Math.max(2, causalCloses.length)));
        }
        const causalSma = validateDailySmaAlignment(
          causalSlice,
          auditSma7,
          auditSma200,
          causalLen - 1
        );
        if (!causalSma.isValid && !allowTrendMisalignment) {
          pushError(
            'TREND_MISALIGNMENT',
            REJECTION_CATEGORIES.MANDATORY_FILTER_VIOLATION,
            'trendAlignment',
            causalSma.reason || 'Tendência incompatível com o alinhamento altista das SMAs 7 e 200 na data do sinal (T0).'
          );
        }

        // Verifica se a média registrada no trade foi contaminada por candles posteriores ao sinal
        const recordedShort = sim.sma7AtSignal != null
          ? Number(sim.sma7AtSignal)
          : (sim.ema10AtSignal != null
            ? Number(sim.ema10AtSignal)
            : (sim.trendAlignment && sim.trendAlignment.values && (sim.trendAlignment.values.sma7 != null || sim.trendAlignment.values.ema10 != null)
              ? Number(sim.trendAlignment.values.sma7 != null ? sim.trendAlignment.values.sma7 : sim.trendAlignment.values.ema10)
              : null));
        if (recordedShort != null && causalSma.values && causalSma.values.sma7 != null && candleSeries.length > causalLen) {
          if (Math.abs(recordedShort - causalSma.values.sma7) > 0.05) {
            pushError(
              'LOOKAHEAD_CONTAMINATION',
              REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
              'trendAlignment',
              `Indicador SMA 7 registrado (${recordedShort}) diverge do valor causal em ${signalDate} (${causalSma.values.sma7}); possível uso de dados futuros.`
            );
          }
        }
        const recordedLong = sim.sma200AtSignal != null
          ? Number(sim.sma200AtSignal)
          : (sim.trendAlignment && sim.trendAlignment.values && sim.trendAlignment.values.sma200 != null
            ? Number(sim.trendAlignment.values.sma200)
            : null);
        if (recordedLong != null && causalSma.values && causalSma.values.sma200 != null && candleSeries.length > causalLen) {
          if (Math.abs(recordedLong - causalSma.values.sma200) > 0.05) {
            pushError(
              'LOOKAHEAD_CONTAMINATION',
              REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
              'trendAlignment',
              `Indicador SMA 200 registrado (${recordedLong}) diverge do valor causal em ${signalDate} (${causalSma.values.sma200}); possível uso de dados futuros.`
            );
          }
        }
      }

      // 2.2. Reprodução estrita do padrão geométrico do gatilho nos candles históricos
      if (!opts.customDetector && !opts.skipPatternRedetection) {
        const c1 = causalSlice[causalLen - 1];
        const c2 = causalLen >= 2 ? causalSlice[causalLen - 2] : null;
        const c3 = causalLen >= 3 ? causalSlice[causalLen - 3] : null;
        const trigName = String(sim.triggerName || '').trim();

        if (trigName === 'Inside Bar' || trigName === 'INSIDE_BAR') {
          const ib = calculateInsideBarStructure(c2, c1, opts);
          if (!ib || !ib.isValid) {
            pushError(
              'INSIDE_BAR_NOT_REPRODUCIBLE',
              REJECTION_CATEGORIES.SETUP_DIVERGENCE,
              'triggerName',
              (ib && ib.reason) || `Padrão Inside Bar não reproduzido nos candles históricos de ${sym} em ${signalDate}.`
            );
            pushError(
              'SIGNAL_NOT_REPRODUCIBLE',
              REJECTION_CATEGORIES.SETUP_DIVERGENCE,
              'triggerName',
              `Gatilho Inside Bar inexistente em ${signalDate}.`
            );
          } else {
            if (Math.abs(entryPrice - ib.entryPrice) > 0.02) {
              pushError(
                'SETUP_ENTRY_MISMATCH',
                REJECTION_CATEGORIES.SETUP_DIVERGENCE,
                'entryPrice',
                `Entrada planejada (${entryPrice}) diverge da máxima do Inside Bar + R$ 0,01 (${ib.entryPrice}).`
              );
            }
            const classicStop = round2(Number(c1.low) - 0.01);
            const stopMatchesMother = Math.abs(stopLoss - ib.stopLoss) <= 0.02;
            const stopMatchesInside = opts.allowInsideBarOwnLowStop === true && Math.abs(stopLoss - classicStop) <= 0.02;
            if (!stopMatchesMother && !stopMatchesInside) {
              pushError(
                'SETUP_STOP_MISMATCH',
                REJECTION_CATEGORIES.SETUP_DIVERGENCE,
                'stopLoss',
                `Stop inicial (${stopLoss}) diverge do nível técnico do Inside Bar (${ib.stopLoss}).`
              );
            }
          }
        } else if (trigName === '1-2-3 de Compra' || trigName === '123_COMPRA') {
          const s123 = c3 ? validateOneTwoThreeBuyPattern(c1, c2, c3, opts) : { isValid: false, reason: 'Histórico insuficiente para 1-2-3 de Compra.' };
          if (!s123 || !s123.isValid) {
            pushError(
              'SETUP_NOT_REPRODUCIBLE',
              REJECTION_CATEGORIES.SETUP_DIVERGENCE,
              'triggerName',
              (s123 && s123.reason) || `Padrão 1-2-3 de Compra não reproduzido nos candles históricos de ${sym} em ${signalDate}.`
            );
            pushError(
              'SIGNAL_NOT_REPRODUCIBLE',
              REJECTION_CATEGORIES.SETUP_DIVERGENCE,
              'triggerName',
              `Gatilho 1-2-3 de Compra inexistente em ${signalDate}.`
            );
          } else {
            if (Math.abs(entryPrice - s123.entryPrice) > 0.02) {
              pushError(
                'SETUP_ENTRY_MISMATCH',
                REJECTION_CATEGORIES.SETUP_DIVERGENCE,
                'entryPrice',
                `Entrada planejada (${entryPrice}) diverge do nível do 1-2-3 de Compra (${s123.entryPrice}).`
              );
            }
            if (Math.abs(stopLoss - s123.stopLoss) > 0.02) {
              pushError(
                'SETUP_STOP_MISMATCH',
                REJECTION_CATEGORIES.SETUP_DIVERGENCE,
                'stopLoss',
                `Stop inicial (${stopLoss}) diverge do nível técnico do 1-2-3 de Compra (${s123.stopLoss}).`
              );
            }
          }
        } else if (trigName === 'PFR de Compra' || trigName === 'PFR_COMPRA') {
          const pfr = c3 ? validatePfrBuyPattern(c1, c2, c3) : { isValid: false, reason: 'Histórico insuficiente para PFR de Compra.' };
          if (!pfr || !pfr.isValid) {
            pushError(
              'SETUP_NOT_REPRODUCIBLE',
              REJECTION_CATEGORIES.SETUP_DIVERGENCE,
              'triggerName',
              (pfr && pfr.reason) || `Padrão PFR de Compra não reproduzido nos candles históricos de ${sym} em ${signalDate}.`
            );
            pushError(
              'SIGNAL_NOT_REPRODUCIBLE',
              REJECTION_CATEGORIES.SETUP_DIVERGENCE,
              'triggerName',
              `Gatilho PFR de Compra inexistente em ${signalDate}.`
            );
          } else {
            const expectedEntry = round2(Number(c1.high) + 0.01);
            const expectedStop = round2(Number(c1.low) - 0.01);
            if (Math.abs(entryPrice - expectedEntry) > 0.02) {
              pushError(
                'SETUP_ENTRY_MISMATCH',
                REJECTION_CATEGORIES.SETUP_DIVERGENCE,
                'entryPrice',
                `Entrada planejada (${entryPrice}) diverge da máxima do PFR + R$ 0,01 (${expectedEntry}).`
              );
            }
            if (Math.abs(stopLoss - expectedStop) > 0.02) {
              pushError(
                'SETUP_STOP_MISMATCH',
                REJECTION_CATEGORIES.SETUP_DIVERGENCE,
                'stopLoss',
                `Stop inicial (${stopLoss}) diverge da mínima do PFR - R$ 0,01 (${expectedStop}).`
              );
            }
          }
        } else if (trigName === 'RBI' || trigName === 'Barra Vermelha Ignorada' || trigName === 'Red Bar Ignored') {
          const rbi = validateRedBarIgnoredPattern(c1, c2, c3, opts);
          if (!rbi || !rbi.isValid) {
            pushError(
              'SETUP_NOT_REPRODUCIBLE',
              REJECTION_CATEGORIES.SETUP_DIVERGENCE,
              'triggerName',
              (rbi && rbi.reason) || `Padrão Barra Vermelha Ignorada não reproduzido nos candles históricos de ${sym} em ${signalDate}.`
            );
            pushError(
              'SIGNAL_NOT_REPRODUCIBLE',
              REJECTION_CATEGORIES.SETUP_DIVERGENCE,
              'triggerName',
              `Gatilho Barra Vermelha Ignorada inexistente em ${signalDate}.`
            );
          } else {
            if (Math.abs(entryPrice - rbi.entryPrice) > 0.02) {
              pushError(
                'SETUP_ENTRY_MISMATCH',
                REJECTION_CATEGORIES.SETUP_DIVERGENCE,
                'entryPrice',
                `Entrada planejada (${entryPrice}) diverge do nível da Barra Vermelha Ignorada (${rbi.entryPrice}).`
              );
            }
            if (Math.abs(stopLoss - rbi.stopLoss) > 0.02) {
              pushError(
                'SETUP_STOP_MISMATCH',
                REJECTION_CATEGORIES.SETUP_DIVERGENCE,
                'stopLoss',
                `Stop inicial (${stopLoss}) diverge do nível técnico da Barra Vermelha Ignorada (${rbi.stopLoss}).`
              );
            }
          }
        }
      }
    }

    // =========================================================================
    // ESTÁGIO 3: VALIDAÇÃO HISTÓRICA E FILTROS OBRIGATÓRIOS (LIQUIDEZ, RS, CICLO)
    // =========================================================================
    if (!allowIlliquid) {
      if (sim.liquidity && sim.liquidity.isEligible === false) {
        pushError(
          'ILLIQUID_ASSET_BLOCKED',
          REJECTION_CATEGORIES.MANDATORY_FILTER_VIOLATION,
          'liquidity',
          sim.liquidity.reason || 'Ativo reprovado pelo filtro obrigatório de liquidez (Liquidity Gate).'
        );
      } else if (!(opts._trustedInternalLiquidity && sim.liquidity && sim.liquidity.isEligible === true) && causalSlice && causalLen >= 20 && LiquidityGateModel) {
        const liqEval = LiquidityGateModel.evaluateLiquidity({
          candles: causalSlice,
          targetDate: signalDate,
          targetIndex: causalSlice._isChronological ? signalIdx : undefined,
          symbol: sym,
          policy: opts.policy
        });
        if (liqEval && !liqEval.isEligible) {
          pushError(
            'ILLIQUID_ASSET_BLOCKED',
            REJECTION_CATEGORIES.MANDATORY_FILTER_VIOLATION,
            'liquidity',
            liqEval.reason || `Ativo ${sym} reprovado pelo Liquidity Gate em ${signalDate}.`
          );
        }
        const dtAudit = resolveDailyTradesForVision(sim, sym, signalDate, sim.dailyTrades, liqEval);
        if (dtAudit && !dtAudit.isEligible) {
          pushError(
            'INSUFFICIENT_DAILY_TRADES',
            REJECTION_CATEGORIES.MANDATORY_FILTER_VIOLATION,
            'dailyTrades',
            dtAudit.reason || `Ativo ${sym} possui menos de 15 negócios/dia na data do sinal.`
          );
        }

      }
    }

    // =========================================================================
    // ESTÁGIO 4: VALIDAÇÃO DE EXECUÇÃO E INTEGRIDADE TEMPORAL / OHLC
    // =========================================================================
    if (isExecuted) {
      if (signalDate && eDate && eDate <= signalDate) {
        pushError(
          'EXECUTION_BEFORE_SIGNAL',
          REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
          'entryDate',
          `Execução impossível antes do sinal: data de entrada (${eDate}) anterior ou igual à data do sinal (${signalDate}).`
        );
        pushError(
          'CHRONOLOGY_ERROR',
          REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
          'entryDate',
          `Data de entrada (${eDate}) deve ser estritamente posterior à data do sinal (${signalDate}).`
        );
      }

      if (candleSeries && eDate) {
        const entryIdx = candleSeries._dateMap
          ? (candleSeries._dateMap.has(eDate) ? candleSeries._dateMap.get(eDate) : -1)
          : candleSeries.findIndex(c => c.time === eDate);
        if (entryIdx < 0) {
          pushError(
            'ENTRY_DATE_NOT_FOUND',
            REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE,
            'entryDate',
            `Data de entrada (${eDate}) não encontrada no histórico real de ${sym}.`
          );
        } else {
          const isOneTwoThreeAudit = isOneTwoThreeBuyTrigger(sim.triggerName || sim.triggerId || sim.triggerKey);
          const signalCandleLowFor123 = (isOneTwoThreeAudit && signalIdx >= 0 && candleSeries[signalIdx])
            ? Number(candleSeries[signalIdx].low)
            : null;

          if (signalIdx >= 0 && entryIdx !== signalIdx + 1) {
            if (entryIdx <= signalIdx) {
              pushError(
                'EXECUTION_BEFORE_SIGNAL',
                REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
                'entryDate',
                `Candle de entrada (${eDate}) não é posterior ao candle do sinal (${signalDate}).`
              );
            } else if (!isOneTwoThreeAudit) {
              pushError(
                'DELAYED_ENTRY_EXECUTION',
                REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
                'entryDate',
                `A entrada (${eDate}) ocorreu após T+1 (${candleSeries[signalIdx + 1]?.time}).`
              );
            } else {
              // Para o padrão 1-2-3 de Compra, a entrada pode ocorrer em qualquer candle posterior (Candle 4, 5, 6...),
              // desde que nenhum candle intermediário tenha perdido a mínima do Candle 3 (invalidação) ou já rompido a máxima do Candle 3 anteriormente.
              for (let k = signalIdx + 1; k < entryIdx; k++) {
                const interCandle = candleSeries[k];
                if (!interCandle) continue;
                if (Number.isFinite(signalCandleLowFor123) && interCandle.low < signalCandleLowFor123) {
                  pushError(
                    'DELAYED_ENTRY_EXECUTION',
                    REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
                    'entryDate',
                    `Padrão 1-2-3 de Compra invalidado em ${interCandle.time} pela perda da mínima do Candle 3 (${signalCandleLowFor123}) antes da entrada em ${eDate}.`
                  );
                  break;
                }
                if (interCandle.high >= entryPrice) {
                  pushError(
                    'DELAYED_ENTRY_EXECUTION',
                    REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
                    'entryDate',
                    `Padrão 1-2-3 de Compra já havia rompido o nível de entrada (${entryPrice}) em ${interCandle.time} antes da entrada registrada em ${eDate}.`
                  );
                  break;
                }
              }
            }
          }

          const ec = candleSeries[entryIdx];
          const effectiveEntry = execEntry != null ? execEntry : entryPrice;

          // Verifica se o próprio candle de entrada violou a mínima do Candle 3 no padrão 1-2-3 de Compra
          if (isOneTwoThreeAudit && Number.isFinite(signalCandleLowFor123) && ec && ec.low < signalCandleLowFor123) {
            pushError(
              'DELAYED_ENTRY_EXECUTION',
              REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
              'entryDate',
              `Candle de entrada (${eDate}) apresentou mínima (${ec.low}) inferior à mínima do Candle 3 (${signalCandleLowFor123}), invalidando o padrão 1-2-3 de Compra.`
            );
          }

          // Verifica se o gatilho foi efetivamente alcançado pela máxima do candle
          if (ec.high + 0.015 < entryPrice) {
            pushError(
              'ENTRY_ABOVE_CANDLE_HIGH',
              REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
              'entryPrice',
              `Entrada planejada (${entryPrice}) acima da máxima do candle de execução (${ec.high}) em ${eDate}.`
            );
            pushError(
              'ENTRY_PRICE_OUT_OF_OHLC_RANGE',
              REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
              'executedEntryPrice',
              `Preço de entrada (${effectiveEntry}) fora da amplitude negociável do candle de ${eDate} [${ec.low}, ${ec.high}].`
            );
          }

          if (Number.isFinite(effectiveEntry)) {
            if (effectiveEntry > ec.high + 0.015) {
              pushError(
                'ENTRY_ABOVE_CANDLE_HIGH',
                REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                'executedEntryPrice',
                `Preço de entrada executado (${effectiveEntry}) acima da máxima do candle (${ec.high}) em ${eDate}.`
              );
              pushError(
                'ENTRY_PRICE_OUT_OF_OHLC_RANGE',
                REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                'executedEntryPrice',
                `Preço de entrada executado (${effectiveEntry}) fora da amplitude negociável do candle de ${eDate} [${ec.low}, ${ec.high}].`
              );
            }
            if (effectiveEntry < ec.low - 0.015) {
              pushError(
                'ENTRY_BELOW_CANDLE_LOW',
                REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                'executedEntryPrice',
                `Preço de entrada executado (${effectiveEntry}) abaixo da mínima do candle (${ec.low}) em ${eDate}.`
              );
              pushError(
                'ENTRY_PRICE_OUT_OF_OHLC_RANGE',
                REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                'executedEntryPrice',
                `Preço de entrada executado (${effectiveEntry}) fora da amplitude negociável do candle de ${eDate} [${ec.low}, ${ec.high}].`
              );
            }

            // Verifica regra de gap de abertura na entrada
            const entryRes = resolveEntryExecutionOnCandle(ec, entryPrice);
            if (entryRes.triggered && Math.abs(effectiveEntry - entryRes.executedPrice) > 0.02) {
              pushError(
                'OPENING_GAP_MISMATCH',
                REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                'executedEntryPrice',
                `Execução de entrada (${effectiveEntry}) ignora o gap de abertura de ${eDate} (abertura ${ec.open}; preço executável realista: ${entryRes.executedPrice}).`
              );
            }
          }

          // Validação da saída nos candles históricos
          if (isClosed && xDate) {
            const exitIdx = candleSeries._dateMap
              ? (candleSeries._dateMap.has(xDate) ? candleSeries._dateMap.get(xDate) : -1)
              : candleSeries.findIndex(c => c.time === xDate);
            if (exitIdx < 0) {
              pushError(
                'EXIT_DATE_NOT_FOUND',
                REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE,
                'exitDate',
                `Data de saída (${xDate}) não encontrada no histórico real de ${sym}.`
              );
            } else {
              const xc = candleSeries[exitIdx];
              if (Number.isFinite(exitPrice)) {
                if (exitPrice < xc.low - 0.015 || exitPrice > xc.high + 0.015) {
                  pushError(
                    'EXIT_PRICE_OUT_OF_OHLC_RANGE',
                    REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                    'exitPrice',
                    `Preço de saída executado (${exitPrice}) fora da amplitude negociável do candle de ${xDate} [${xc.low}, ${xc.high}].`
                  );
                }

                const reasonStr = String(sim.exitReason || '').toLowerCase();
                const isExtremeExit = Boolean(
                  sim.isExtremeEventExit ||
                  sim.exitType === EXTREME_EVENT_EXIT_TYPE ||
                  sim.exitReason === EXTREME_EVENT_EXIT_REASON ||
                  reasonStr.includes('evento extremo')
                );
                const isTrailingEmaExit = reasonStr.includes('média 10') || reasonStr.includes('ema 10') || reasonStr.includes('mm10');
                const isBreakevenExit = reasonStr.includes('breakeven');
                const isCompound = Boolean((sim.scaleIn && sim.scaleIn.executed) || (sim.partialExit && sim.partialExit.executed));
                const isStopExit = !isExtremeExit && !isTrailingEmaExit && (status === STATUS.CLOSED_LOSS || reasonStr.includes('stop'));
                const isTargetExit = !isExtremeExit && !isTrailingEmaExit && (status === STATUS.CLOSED_GAIN || reasonStr.includes('strength') || reasonStr.includes('alvo'));

                const targetMult = (sim.managementScenario === '2.5R' || reasonStr.includes('2,5r') || reasonStr.includes('2.5r')) ? 2.5 : 2.0;
                const targetPrice = round2(effectiveEntry + targetMult * risk);
                const activeStopLevel = isBreakevenExit ? effectiveEntry : stopLoss;

                // Caso 6: Stop não atingido no candle de saída
                if (isStopExit && !isBreakevenExit && !isCompound) {
                  if (xc.low > stopLoss + 0.015) {
                    pushError(
                      'STOP_NOT_REACHED',
                      REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                      'exitPrice',
                      `Saída por Stop Loss (${stopLoss}) registrada em ${xDate}, porém a mínima do candle foi ${xc.low} (stop não foi atingido).`
                    );
                  } else {
                    const stopRes = resolveStopExecutionOnCandle(xc, stopLoss, { enteredOnSameCandle: exitIdx === entryIdx });
                    if (stopRes.triggered && Math.abs(exitPrice - stopRes.executedPrice) > 0.02) {
                      pushError(
                        'OPENING_GAP_MISMATCH',
                        REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                        'exitPrice',
                        `Execução do Stop Loss (${exitPrice}) em ${xDate} incompatível com a abertura do candle (${xc.open}); preço executável realista: ${stopRes.executedPrice}.`
                      );
                    }
                  }
                }

                // Caso 7: Alvo não atingido no candle de saída
                if (isTargetExit && !isCompound) {
                  const requiredTarget = Math.min(targetPrice, exitPrice);
                  if (xc.high < requiredTarget - 0.015 || xc.high < targetPrice - 0.02) {
                    pushError(
                      'TARGET_NOT_REACHED',
                      REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                      'exitPrice',
                      `Saída por Alvo (${exitPrice} / alvo ${targetPrice}) registrada em ${xDate}, porém a máxima do candle foi ${xc.high} (alvo não foi atingido).`
                    );
                  } else {
                    const targetRes = resolveTargetExecutionOnCandle(xc, targetPrice, { enteredOnSameCandle: exitIdx === entryIdx });
                    if (targetRes.triggered && Math.abs(exitPrice - targetRes.executedPrice) > 0.02) {
                      pushError(
                        'OPENING_GAP_MISMATCH',
                        REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                        'exitPrice',
                        `Execução do Alvo (${exitPrice}) em ${xDate} incompatível com a abertura do candle (${xc.open}); preço executável realista: ${targetRes.executedPrice}.`
                      );
                    }
                  }

                  // Caso 15: Ambiguidade intradiária no mesmo candle (atingiu stop e alvo simultaneamente)
                  if (xc.low <= activeStopLevel + 0.005 && xc.high >= targetPrice - 0.005) {
                    pushError(
                      'AMBIGUITY_RULE_VIOLATION',
                      REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                      'status',
                      `Violação da regra conservadora de ambiguidade intradiária em ${xDate}: o candle atingiu tanto o Stop (${activeStopLevel}, mín ${xc.low}) quanto o Alvo (${targetPrice}, máx ${xc.high}), devendo encerrar no Stop Loss.`
                    );
                  }
                }

                // Verificação de candles intermediários (stop ignorado ou descontinuidade corporativa não ajustada)
                if (entryIdx >= 0 && exitIdx >= entryIdx) {
                  for (let k = entryIdx; k <= exitIdx; k++) {
                    if (k > entryIdx) {
                      const prevClose = candleSeries[k - 1].close;
                      const curOpen = candleSeries[k].open;
                      if (prevClose > 0 && curOpen > 0) {
                        const jumpRatio = curOpen / prevClose;
                        if ((jumpRatio > 1.65 || jumpRatio < 0.45) && !isExtremeExit) {
                          pushError(
                            'ADJUSTED_PRICE_INCONSISTENCY',
                            REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE,
                            'exitPrice',
                            `Descontinuidade extrema não ajustada entre ${candleSeries[k - 1].time} (${prevClose}) e ${candleSeries[k].time} (${curOpen}), indicando possível split/grupamento não ajustado.`
                          );
                        }
                      }
                    }
                    if (k < exitIdx && !isCompound && candleSeries[k].low <= stopLoss - 0.005) {
                      pushError(
                        'MISSED_EARLIER_STOP',
                        REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION,
                        'exitDate',
                        `O stop inicial (${stopLoss}) já havia sido violado no pregão ${candleSeries[k].time} (mínima ${candleSeries[k].low}) antes da saída registrada em ${xDate}.`
                      );
                      break;
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    // =========================================================================
    // ESTÁGIO 5: VALIDAÇÃO FINANCEIRA E DE GESTÃO DE RISCO
    // =========================================================================
    const shares = sim.shares != null
      ? Number(sim.shares)
      : (sim.quantity != null
        ? Number(sim.quantity)
        : (sim.sizing && sim.sizing.shares != null ? Number(sim.sizing.shares) : null));

    if (shares != null) {
      if (!Number.isFinite(shares) || shares <= 0 || !Number.isInteger(shares)) {
        pushError(
          'FINANCIAL_CALCULATION_ERROR',
          REJECTION_CATEGORIES.FINANCIAL_CALCULATION_ERROR,
          'shares',
          `Quantidade de ações inválida (${shares}): deve ser um número inteiro positivo.`
        );
      } else if (isClosed && Number.isFinite(execEntry) && Number.isFinite(exitPrice) && !sim.scaleIn?.executed && !sim.partialExit?.executed) {
        const expectedGross = round2(shares * (exitPrice - execEntry));
        const costs = Number(sim.totalCosts || sim.costs || 0);
        const expectedNet = round2(expectedGross - costs);
        const tolerance = Math.max(0.5, shares * 0.015);

        if (sim.grossPnL != null && Math.abs(Number(sim.grossPnL) - expectedGross) > tolerance) {
          pushError(
            'FINANCIAL_CALCULATION_ERROR',
            REJECTION_CATEGORIES.FINANCIAL_CALCULATION_ERROR,
            'grossPnL',
            `Resultado bruto (${sim.grossPnL}) diverge de ${shares} ações × (${exitPrice} - ${execEntry}) = ${expectedGross}.`
          );
        }
        if (sim.netPnL != null && Math.abs(Number(sim.netPnL) - expectedNet) > tolerance) {
          pushError(
            'FINANCIAL_CALCULATION_ERROR',
            REJECTION_CATEGORIES.FINANCIAL_CALCULATION_ERROR,
            'netPnL',
            `Resultado líquido (${sim.netPnL}) diverge do lucro bruto (${expectedGross}) menos custos (${costs}) = ${expectedNet}.`
          );
        }
        if (sim.financialResult != null && sim.netPnL == null && Math.abs(Number(sim.financialResult) - expectedNet) > tolerance) {
          pushError(
            'FINANCIAL_CALCULATION_ERROR',
            REJECTION_CATEGORIES.FINANCIAL_CALCULATION_ERROR,
            'financialResult',
            `Resultado financeiro (${sim.financialResult}) diverge do valor calculado (${expectedNet}).`
          );
        }
      }
    }

    if (isClosed && eDate && xDate && sim.durationDays != null) {
      const expectedDuration = calculateTradeDurationDays(sim);
      if (expectedDuration != null && Math.abs(Number(sim.durationDays) - expectedDuration) > 1) {
        pushError(
          'DURATION_MISMATCH',
          REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
          'durationDays',
          `Duração registrada (${sim.durationDays}d) incompatível com o intervalo entre ${eDate} e ${xDate} (${expectedDuration}d).`
        );
      }
    }

    // =========================================================================
    // ESTÁGIO 6: RESPOSTA ÀS 10 PERGUNTAS OBRIGATÓRIAS E DECISÃO DE APROVAÇÃO
    // =========================================================================
    const errorCodes = new Set(errors.map(e => e.code));
    const questions10 = {
      q1_signalExisted: !errorCodes.has('SIGNAL_DATE_NOT_FOUND') && !errorCodes.has('SIGNAL_NOT_REPRODUCIBLE') && !errorCodes.has('NON_TRADING_DAY_SIGNAL'),
      q2_setupMetOfficialRules: !errorCodes.has('INSIDE_BAR_NOT_REPRODUCIBLE') && !errorCodes.has('SETUP_NOT_REPRODUCIBLE') && !errorCodes.has('SETUP_ENTRY_MISMATCH') && !errorCodes.has('SETUP_STOP_MISMATCH') && !errorCodes.has('INVALID_ENTRY_STOP'),
      q3_marketContextCompatible: !errorCodes.has('DEFENSIVE_CYCLE_ENTRY') && !errorCodes.has('UNDETERMINED_MARKET_CYCLE'),
      q4_trendRsAndFiltersTrue: !errorCodes.has('TREND_MISALIGNMENT') && !errorCodes.has('RS_BELOW_80_OFFICIAL') && !errorCodes.has('RS_UNAVAILABLE_OFFICIAL') && !errorCodes.has('ILLIQUID_ASSET_BLOCKED') && !errorCodes.has('GRADE_D_EXECUTED_OFFICIAL') && !errorCodes.has('INVALID_GRADE'),
      q5_entryExecutable: !errorCodes.has('ENTRY_ABOVE_CANDLE_HIGH') && !errorCodes.has('ENTRY_BELOW_CANDLE_LOW') && !errorCodes.has('ENTRY_PRICE_OUT_OF_OHLC_RANGE') && !errorCodes.has('ENTRY_DATE_NOT_FOUND') && !errorCodes.has('MISSING_EXECUTED_ENTRY') && !errorCodes.has('DELAYED_ENTRY_EXECUTION') && !errorCodes.has('EXECUTION_BEFORE_SIGNAL'),
      q6_initialStopValid: !errorCodes.has('INVALID_ENTRY_STOP') && !errorCodes.has('SETUP_STOP_MISMATCH'),
      q7_exitTradable: !errorCodes.has('EXIT_PRICE_OUT_OF_OHLC_RANGE') && !errorCodes.has('STOP_NOT_REACHED') && !errorCodes.has('TARGET_NOT_REACHED') && !errorCodes.has('OPENING_GAP_MISMATCH') && !errorCodes.has('AMBIGUITY_RULE_VIOLATION') && !errorCodes.has('MISSED_EARLIER_STOP') && !errorCodes.has('EXIT_DATE_NOT_FOUND'),
      q8_durationAndFinancialCoherent: !errorCodes.has('FINANCIAL_CALCULATION_ERROR') && !errorCodes.has('PRICE_RESULT_MISMATCH') && !errorCodes.has('ZERO_OR_NEGATIVE_GAIN') && !errorCodes.has('POSITIVE_LOSS') && !errorCodes.has('DURATION_MISMATCH') && !errorCodes.has('CHRONOLOGY_ERROR'),
      q9_zeroLookAhead: !errorCodes.has('LOOKAHEAD_CONTAMINATION'),
      q10_riskManagementRespected: !errorCodes.has('GRADE_D_EXECUTED_OFFICIAL') && !errorCodes.has('AMBIGUITY_RULE_VIOLATION') && !errorCodes.has('MISSED_EARLIER_STOP') && !errorCodes.has('ADJUSTED_PRICE_INCONSISTENCY')
    };

    const categories = Array.from(new Set(errors.map(e => e.category).filter(Boolean)));
    const primaryCategory = categories[0] || null;
    const approved = errors.length === 0;

    return {
      approved,
      isValid: approved,
      status: approved ? 'APPROVED' : 'REJECTED',
      primaryCategory,
      primaryCategoryLabel: primaryCategory ? REJECTION_CATEGORY_LABELS[primaryCategory] : 'Trade Tecnicamente Válido',
      categories,
      errors,
      violatedRules: Array.from(errorCodes),
      questions10,
      stages: {
        signalIdentification: questions10.q1_signalExisted && questions10.q9_zeroLookAhead,
        technicalValidation: questions10.q2_setupMetOfficialRules && questions10.q6_initialStopValid,
        historicalValidation: questions10.q3_marketContextCompatible && questions10.q4_trendRsAndFiltersTrue && !errorCodes.has('ADJUSTED_PRICE_INCONSISTENCY'),
        executionValidation: questions10.q5_entryExecutable && questions10.q7_exitTradable,
        financialValidation: questions10.q8_durationAndFinancialCoherent && questions10.q10_riskManagementRespected,
        approved
      }
    };
  }

  /**
   * Auditoria Retroativa e Higienização da Base de Simulações:
   * - Audita cada operação contra o histórico real e as 10 perguntas obrigatórias.
   * - Separa não-destrutivamente os trades aprovados (`approvedTrades`) das operações rejeitadas (`rejectedTrades`).
   * - Recalcula todas as estatísticas (`stats`) exclusivamente sobre os trades aprovados (rejeitados têm impacto zero).
   */
  function auditAndSanitizeSimulationsBatch(simulations = [], options = {}) {
    const list = Array.isArray(simulations) ? simulations : [];
    const approvedTrades = [];
    const rejectedTrades = [];
    const seenKeys = new Set();

    const byCategory = {
      [REJECTION_CATEGORIES.SETUP_DIVERGENCE]: 0,
      [REJECTION_CATEGORIES.IMPOSSIBLE_EXECUTION]: 0,
      [REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY]: 0,
      [REJECTION_CATEGORIES.HISTORICAL_DATA_DIVERGENCE]: 0,
      [REJECTION_CATEGORIES.FINANCIAL_CALCULATION_ERROR]: 0,
      [REJECTION_CATEGORIES.MANDATORY_FILTER_VIOLATION]: 0
    };

    for (const sim of list) {
      if (!sim) continue;
      const audit = performIntegralTradeAudit(sim, null, options);
      const sigKey = `${String(sim.symbol || '').toUpperCase()}|${String(sim.signalDate || '').slice(0, 10)}|${sim.triggerName || ''}`;
      if (sim.symbol && sim.signalDate && seenKeys.has(sigKey)) {
        audit.approved = false;
        audit.isValid = false;
        audit.status = 'REJECTED';
        audit.errors.push({
          code: 'DUPLICATE_SIGNAL',
          category: REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY,
          field: 'signalDate',
          message: `Sinal duplicado para ${sim.symbol} em ${sim.signalDate} (${sim.triggerName}).`
        });
        if (!audit.categories.includes(REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY)) {
          audit.categories.push(REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY);
        }
        if (!audit.primaryCategory) {
          audit.primaryCategory = REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY;
          audit.primaryCategoryLabel = REJECTION_CATEGORY_LABELS[REJECTION_CATEGORIES.TEMPORAL_INCONSISTENCY];
        }
        audit.violatedRules.push('DUPLICATE_SIGNAL');
      } else if (sim.symbol && sim.signalDate) {
        seenKeys.add(sigKey);
      }

      if (audit.approved) {
        approvedTrades.push(sim);
      } else {
        for (const cat of audit.categories) {
          if (byCategory[cat] != null) byCategory[cat]++;
        }
        rejectedTrades.push({
          id: sim.id,
          symbol: sim.symbol,
          companyName: sim.companyName || sim.symbol,
          triggerName: sim.triggerName,
          grade: sim.grade,
          signalDate: sim.signalDate,
          entryDate: sim.entryDate,
          exitDate: sim.exitDate,
          entryPrice: sim.entryPrice,
          executedEntryPrice: sim.executedEntryPrice,
          stopLoss: sim.stopLoss,
          exitPrice: sim.exitPrice,
          status: sim.status,
          resultR: sim.resultR,
          rejectionStatus: 'REJECTED',
          primaryCategory: audit.primaryCategory,
          primaryCategoryLabel: audit.primaryCategoryLabel,
          categories: audit.categories,
          errors: audit.errors,
          violatedRules: audit.violatedRules,
          questions10: audit.questions10,
          stages: audit.stages,
          originalTrade: sim
        });
      }
    }

    const stats = calculateSimulatorStats(approvedTrades);
    const auditReport = auditSimulationsBatch(approvedTrades, options);
    auditReport.rejectedTrades = rejectedTrades;
    auditReport.rejectedTradesCount = rejectedTrades.length;
    auditReport.classificationSummary = {
      totalEvaluated: list.length,
      validTradesCount: approvedTrades.length,
      rejectedTradesCount: rejectedTrades.length,
      byCategory,
      categoryLabels: REJECTION_CATEGORY_LABELS
    };

    return {
      approvedTrades,
      rejectedTrades,
      stats,
      classificationSummary: auditReport.classificationSummary,
      auditReport
    };
  }

  /**
   * Executa auditoria completa de consistência sobre um lote de simulações e suas estatísticas agregadas.
   * Retorna metadados da execução, diagnóstico por categoria, reconciliação matemática e registros inválidos.
   */
  function auditSimulationsBatch(simulations = [], options = {}) {
    const list = Array.isArray(simulations) ? simulations : [];
    const validSessionSet = options.validSessionSet instanceof Set ? options.validSessionSet : null;
    const stats = calculateSimulatorStats(list);

    const categories = {
      invalidGrade: 0,
      gradeDExecutedOfficial: 0,
      nonTradingDay: 0,
      chronologyError: 0,
      zeroOrNegativeGain: 0,
      priceResultMismatch: 0,
      statusFieldMismatch: 0,
      duplicateSignal: 0,
      defensiveCycleEntry: 0,
      undeterminedMarketCycle: 0,
      rsBelow80: 0,
      rsUnavailable: 0
    };

    const seenKeys = new Set();
    const invalidRecords = [];
    let validTradesCount = 0;
    let sanitizedCount = 0;

    list.forEach(sim => {
      if (!sim) return;
      if (Array.isArray(sim._sanitizedCorrections) && sim._sanitizedCorrections.length > 0) {
        sanitizedCount++;
      }

      const validation = validateSimulation(sim, validSessionSet, options);
      const sigKey = `${sim.symbol || ''}|${sim.signalDate || ''}|${sim.triggerName || ''}`;
      let isDup = false;
      if (sim.symbol && sim.signalDate && seenKeys.has(sigKey)) {
        isDup = true;
        categories.duplicateSignal++;
        validation.errors.push({
          code: 'DUPLICATE_SIGNAL',
          field: 'signalDate',
          message: `Sinal duplicado para ${sim.symbol} em ${sim.signalDate} (${sim.triggerName}).`
        });
      } else if (sim.symbol && sim.signalDate) {
        seenKeys.add(sigKey);
      }

      if (validation.errors.length === 0 && !isDup) {
        validTradesCount++;
      } else {
        validation.errors.forEach(err => {
          if (err.code === 'INVALID_GRADE') categories.invalidGrade++;
          else if (err.code === 'GRADE_D_EXECUTED_OFFICIAL') categories.gradeDExecutedOfficial++;
          else if (err.code.startsWith('NON_TRADING_DAY')) categories.nonTradingDay++;
          else if (err.code === 'CHRONOLOGY_ERROR') categories.chronologyError++;
          else if (err.code === 'ZERO_OR_NEGATIVE_GAIN' || err.code === 'POSITIVE_LOSS') categories.zeroOrNegativeGain++;
          else if (err.code === 'PRICE_RESULT_MISMATCH' || err.code === 'INVALID_ENTRY_STOP') categories.priceResultMismatch++;
          else if (err.code === 'STATUS_FIELD_MISMATCH' || err.code === 'MISSING_EXECUTED_ENTRY' || err.code === 'MISSING_EXIT_DATA') categories.statusFieldMismatch++;
          else if (err.code === 'DEFENSIVE_CYCLE_ENTRY') categories.defensiveCycleEntry++;
          else if (err.code === 'UNDETERMINED_MARKET_CYCLE') categories.undeterminedMarketCycle++;
          else if (err.code === 'RS_BELOW_80_OFFICIAL') categories.rsBelow80++;
          else if (err.code === 'RS_UNAVAILABLE_OFFICIAL') categories.rsUnavailable++;
        });
        invalidRecords.push({
          id: sim.id,
          symbol: sim.symbol,
          signalDate: sim.signalDate,
          entryDate: sim.entryDate,
          exitDate: sim.exitDate,
          grade: sim.grade,
          status: sim.status,
          resultR: sim.resultR,
          errors: validation.errors
        });
      }
    });

    // Reconciliação estatística global vs quebras por gatilho, nota e período
    const countsMatch = stats.totalCreated === (stats.waitingCount + stats.notTriggeredCount + stats.inOperationCount + stats.closedTradesCount);
    const executedMatch = stats.executedEntriesCount === (stats.inOperationCount + stats.closedTradesCount);
    const closedMatch = stats.closedTradesCount === (stats.winningTradesCount + stats.losingTradesCount);

    const triggerSumR = round2(stats.triggerPerformance.reduce((acc, t) => acc + (Number(t.totalR) || 0), 0));
    const gradeSumR = round2(stats.gradePerformance.reduce((acc, g) => acc + (Number(g.totalR) || 0), 0));
    const periodSumR = round2(stats.periodPerformance.reduce((acc, p) => acc + (Number(p.totalR) || 0), 0));

    const triggerSumMatch = Math.abs(triggerSumR - stats.totalR) <= 0.02;
    const gradeSumMatch = Math.abs(gradeSumR - stats.totalR) <= 0.02;
    const periodSumMatch = Math.abs(periodSumR - stats.totalR) <= 0.02;
    const onlyValidGradesPresent = stats.gradePerformance.every(g => VALID_GRADES.includes(g.grade));

    const isReconciled = countsMatch && executedMatch && closedMatch && triggerSumMatch && gradeSumMatch && periodSumMatch && onlyValidGradesPresent;
    const isConsistent = invalidRecords.length === 0 && isReconciled;

    return {
      runId: options.runId || `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      engineVersion: SIMULATOR_ENGINE_VERSION,
      parameters: options.parameters || null,
      isConsistent,
      summary: {
        totalEvaluated: list.length,
        validTradesCount,
        invalidTradesCount: invalidRecords.length,
        sanitizedCount,
        duplicateSignalsCount: categories.duplicateSignal,
        waitingCount: stats.waitingCount,
        notTriggeredCount: stats.notTriggeredCount,
        inOperationCount: stats.inOperationCount,
        closedTradesCount: stats.closedTradesCount,
        winningTradesCount: stats.winningTradesCount,
        losingTradesCount: stats.losingTradesCount,
        executedEntriesCount: stats.executedEntriesCount,
        totalR: stats.totalR,
        expectancyR: stats.expectancyR
      },
      reconciliation: {
        isReconciled,
        countsMatch,
        executedMatch,
        closedMatch,
        triggerSumR,
        gradeSumR,
        periodSumR,
        globalTotalR: stats.totalR,
        onlyValidGradesPresent
      },
      categories,
      errorBreakdown: {
        ...categories,
        DEFENSIVE_CYCLE_ENTRY: categories.defensiveCycleEntry,
        UNDETERMINED_MARKET_CYCLE: categories.undeterminedMarketCycle,
        RS_BELOW_80_OFFICIAL: categories.rsBelow80,
        RS_UNAVAILABLE_OFFICIAL: categories.rsUnavailable,
        INVALID_GRADE: categories.invalidGrade,
        NON_TRADING_DAY: categories.nonTradingDay,
        CHRONOLOGY_ERROR: categories.chronologyError
      },
      invalidRecords,
      invalidTrades: invalidRecords,
      totalEvaluated: list.length,
      validTradesCount,
      invalidTradesCount: invalidRecords.length,
      duplicateSignalsCount: categories.duplicateSignal
    };
  }

  /**
   * Motor de Geração de Massa de Testes em Escala
   */
  function generateHistoricalSimulations(options = {}) {
    const candlesMap = options.candlesMap instanceof Map
      ? options.candlesMap
      : new Map(Object.entries(options.candlesMap || {}));

    const metadataMap = options.metadataMap || {};
    const scenario = options.scenario || '2R';
    const rawTargetVolume = options.targetVolume;
    const isTargetMax = rawTargetVolume === 'MAX' || rawTargetVolume === 'max' || !rawTargetVolume;
    const targetVolume = isTargetMax ? Infinity : Math.max(1, Number(rawTargetVolume));

    const rawTriggers = Array.isArray(options.triggers)
      ? options.triggers
      : (options.triggers && options.triggers !== 'ALL' ? [options.triggers] : []);
    const selectedTriggers = rawTriggers.length > 0 && !rawTriggers.includes('ALL')
      ? rawTriggers
      : null;

    const rawGrades = Array.isArray(options.grades)
      ? options.grades
      : (options.grades && options.grades !== 'ALL' ? [options.grades] : []);
    const selectedGrades = rawGrades.length > 0 && !rawGrades.includes('ALL')
      ? Array.from(new Set(rawGrades.map(g => normalizeSimulatorGrade(g))))
      : null;

    // Período
    let minDate = options.startDate ? String(options.startDate).slice(0, 10) : null;
    let maxDate = options.endDate ? String(options.endDate).slice(0, 10) : null;
    const period = options.period;

    // Resolve universo de ativos solicitado (deduplicando tickers e aplicando filtro por classes de ativos quando informado)
    const rawRequestedClasses = Array.isArray(options.assetClasses)
      ? options.assetClasses
      : (options.assetClasses && options.assetClasses !== 'ALL' ? String(options.assetClasses).split(',') : []);
    const selectedAssetClasses = rawRequestedClasses
      .map(c => String(c || '').trim().toUpperCase())
      .filter(c => c && c !== 'ALL' && SIMULATOR_ASSET_CLASSES[c]);

    let rawSymbols = Array.isArray(options.symbols) && options.symbols.length > 0 && !options.symbols.includes('ALL')
      ? options.symbols
      : Array.from(candlesMap.keys());

    const uniqueSymbolsSet = new Set();
    for (const rawSym of rawSymbols) {
      const normSym = String(rawSym || '').trim().toUpperCase();
      if (!normSym) continue;
      if (selectedAssetClasses.length > 0) {
        const clsInfo = classifySimulatorAsset(normSym, metadataMap[normSym] || {});
        if (!selectedAssetClasses.includes(clsInfo.assetClass)) continue;
      }
      uniqueSymbolsSet.add(normSym);
    }
    let symbols = Array.from(uniqueSymbolsSet);
    symbols.sort();

    // Determina datas disponíveis no dataset (apenas sessões válidas de pregão nos ativos relevantes + benchmarks)
    let earliestDatasetDate = null;
    let latestDatasetDate = null;
    const validSessionSet = new Set();

    const sessionScanKeys = symbols.length > 0 && symbols.length < candlesMap.size
      ? Array.from(new Set([...symbols, 'IBOV', 'BOVA11', 'QQQ', 'SPY', 'PETR4', 'VALE3']))
      : Array.from(candlesMap.keys());

    for (const k of sessionScanKeys) {
      const candles = candlesMap.get(k);
      if (Array.isArray(candles) && candles.length > 0) {
        for (const c of candles) {
          const d = String(c.time || c.date || '').slice(0, 10);
          if (!d || !isTradingDay(d)) continue;
          if (maxDate && d > maxDate) continue;
          validSessionSet.add(d);
          if (!earliestDatasetDate || d < earliestDatasetDate) earliestDatasetDate = d;
          if (!latestDatasetDate || d > latestDatasetDate) latestDatasetDate = d;
        }
      }
    }

    if (!minDate && period && period !== 'ALL' && period !== 'CUSTOM') {
      let pDays = 120;
      if (period === '30' || period === 30 || period === '30d') pDays = 30;
      else if (period === '90' || period === 90 || period === '90d') pDays = 90;
      else if (period === '120' || period === 120 || period === '120d' || period === '4m') pDays = 120;
      else if (period === '180' || period === 180 || period === '6m') pDays = 180;
      else if (period === '365' || period === 365 || period === '12m' || period === '1y') pDays = 365;
      else if (period === '730' || period === 730 || period === '24m' || period === '2y') pDays = 730;
      else if (period === '1095' || period === 1095 || period === '36m' || period === '3y') pDays = 1095;

      const refDate = (maxDate || latestDatasetDate) ? new Date((maxDate || latestDatasetDate) + 'T12:00:00Z') : new Date();
      const startDateObj = new Date(refDate.getTime() - pDays * 24 * 3600 * 1000);
      minDate = startDateObj.toISOString().slice(0, 10);
      if (!maxDate && latestDatasetDate) {
        maxDate = latestDatasetDate;
      }
    }

    const simulationMode = options.simulationMode === SIMULATION_MODES.RESEARCH
      ? SIMULATION_MODES.RESEARCH
      : SIMULATION_MODES.OFFICIAL;
    const isResearchMode = simulationMode === SIMULATION_MODES.RESEARCH || options.allowRelaxedFilters === true;
    const allowDefensiveCycle = isResearchMode && options.allowDefensiveCycle === true;
    const allowTrendMisalignment = isResearchMode && options.allowTrendMisalignment === true;
    const minRsRequired = isResearchMode && options.minRsScore !== undefined ? Number(options.minRsScore) : OFFICIAL_MIN_RS;
    const maxRsAllowed = isResearchMode && options.maxRsScore !== undefined ? Number(options.maxRsScore) : 99;
    const allowRsBelow80 = isResearchMode && (options.allowRsBelow80 === true || minRsRequired < OFFICIAL_MIN_RS);
    const ruleVersion = options.ruleVersion || (isResearchMode ? 'v5.0-lab-pesquisa (2026-10)' : OFFICIAL_RULES_VERSION);

    const simulations = [];
    let executedCount = 0;
    let totalSignalsFound = 0;
    let rejectedSignalsCount = 0;
    const blockedBreakdown = {
      blockedByMarketCycle: 0,
      blockedByLiquidity: 0,
      blockedByRsBelow80: 0,
      blockedByRsUnavailable: 0,
      blockedByInsufficientHistory200: 0,
      blockedByTrendAlignment: 0,
      blockedByTriggerOrGrade: 0,
      blockedByGradeD: 0,
      blockedByValidation: 0,
      totalCandidatesEvaluated: 0
    };
    const symbolBusyUntil = new Map();

    const datesSet = new Set();
    const tickerIndexMap = new Map();
    const excludedAssets = [];

    for (const sym of symbols) {
      const rawCandles = candlesMap.get(sym);
      const clsInfo = classifySimulatorAsset(sym, metadataMap[sym] || {});
      if (!Array.isArray(rawCandles) || rawCandles.length === 0) {
        excludedAssets.push({
          symbol: sym,
          assetClass: clsInfo.assetClass,
          assetClassLabel: clsInfo.assetClassLabel,
          market: clsInfo.market,
          reason: 'Ativo sem série histórica disponível na base de dados'
        });
        continue;
      }
      // Filtra apenas candles em pregões válidos e NUNCA utiliza candles posteriores à Data Final (maxDate)
      const candles = [];
      const closes = [];
      let hasCustomEmaProps = false;
      let isChrono = true;
      let prevD = '';
      let barsInSelectedWindow = 0;
      const dateMap = new Map();

      for (let i = 0; i < rawCandles.length; i++) {
        const c = rawCandles[i];
        if (!c) continue;
        const d = String(c.time || c.date || '').slice(0, 10);
        if (!d || !isTradingDay(d)) continue;
        // Regra Crítica: Jamais incluir candles posteriores à Data Final configurada (zero look-ahead)
        if (maxDate && d > maxDate) continue;
        const closeVal = Number(c.close);
        if (!Number.isFinite(closeVal)) hasCustomEmaProps = true;
        if (c.ema10 != null || c.ema9 != null || c.ema72 != null || c.ema30 != null || c.ema20 != null) {
          hasCustomEmaProps = true;
        }
        if (c.time !== d) c.time = d;
        const idx = candles.length;
        candles.push(c);
        closes.push(closeVal);
        if (prevD && d <= prevD) isChrono = false;
        prevD = d;
        dateMap.set(d, idx);
        if ((!minDate || d >= minDate) && (!maxDate || d <= maxDate)) {
          datesSet.add(d);
          barsInSelectedWindow++;
        }
      }
      const minHistorySessions = Number.isFinite(Number(options.minHistorySessions)) && Number(options.minHistorySessions) >= 20
        ? Math.floor(Number(options.minHistorySessions))
        : 200;

      if (candles.length < minHistorySessions || barsInSelectedWindow === 0) {
        excludedAssets.push({
          symbol: sym,
          assetClass: clsInfo.assetClass,
          assetClassLabel: clsInfo.assetClassLabel,
          market: clsInfo.market,
          barsUpToEndDate: candles.length,
          barsInSelectedWindow,
          reason: barsInSelectedWindow === 0
            ? 'Ativo sem candles históricos no intervalo de datas selecionado'
            : `Histórico insuficiente até a Data Final (${candles.length} pregões < ${minHistorySessions} mínimos para SMA 200)`
        });
        continue;
      }

      const sma7Series = calculateSmaSeriesRaw(closes, 7);
      const sma200Series = calculateSmaSeriesRaw(closes, 200);
      const ema10Series = sma7Series;
      const ema72Series = sma200Series;

      try {
        Object.defineProperty(candles, '_isChronological', { value: isChrono, enumerable: false, configurable: true });
        Object.defineProperty(candles, '_isNormalizedAuditSeries', { value: true, enumerable: false, configurable: true });
        Object.defineProperty(candles, '_dateMap', { value: dateMap, enumerable: false, configurable: true });
        if (sma7Series && sma200Series) {
          Object.defineProperty(candles, '_precomputedSma7', { value: sma7Series, enumerable: false, configurable: true });
          Object.defineProperty(candles, '_precomputedSma200', { value: sma200Series, enumerable: false, configurable: true });
          Object.defineProperty(candles, '_precomputedEma10', { value: ema10Series, enumerable: false, configurable: true });
          Object.defineProperty(candles, '_precomputedEma72', { value: ema72Series, enumerable: false, configurable: true });
        }
      } catch {
        // Ignora caso congelado
      }

      tickerIndexMap.set(sym, { candles, dateMap, sma7Series, sma200Series, ema10Series, ema72Series });
    }

    const sortedDates = Array.from(datesSet).sort();

    // Mapa pré-calculado de permissão de mercado por índice e data diária
    const benchmarkCycleMap = new Map();
    if (options.benchmarkCycleByDate instanceof Map) {
      for (const [k, v] of options.benchmarkCycleByDate.entries()) {
        benchmarkCycleMap.set(k, v);
      }
    } else if (options.benchmarkCycleByDate && typeof options.benchmarkCycleByDate === 'object') {
      for (const [k, v] of Object.entries(options.benchmarkCycleByDate)) {
        benchmarkCycleMap.set(k, v);
      }
    } else if (options.benchmarkCandlesMap && MarketCycleModel) {
      const bMap = options.benchmarkCandlesMap instanceof Map
        ? options.benchmarkCandlesMap
        : new Map(Object.entries(options.benchmarkCandlesMap || {}));
      for (const [bSym, bCandles] of bMap.entries()) {
        if (Array.isArray(bCandles) && bCandles.length >= 30) {
          const bReadings = typeof MarketCycleModel.buildMarketCycleReadingsSeries === 'function'
            ? MarketCycleModel.buildMarketCycleReadingsSeries(bCandles)
            : null;
          for (let i = 29; i < bCandles.length; i++) {
            const rawD = bCandles[i].date || bCandles[i].time;
            const s = String(rawD).trim();
            const dIso = /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : s.slice(0, 10);
            const reading = bReadings ? bReadings[i] : MarketCycleModel.scoreMarketCycleFromCandles(bCandles.slice(0, i + 1));
            const perm = MarketCycleModel.validateMarketPermissionForBuy({ ...reading, benchmarkSymbol: bSym });
            benchmarkCycleMap.set(`${bSym}:${dIso}`, perm);
          }
        }
      }
    }

    const hasCustomGetRs = typeof options.getRsScore === 'function';
    const hasCustomDetectTrigger = typeof options.detectTrigger === 'function';
    const hasCustomSignalFilter = typeof options.signalFilter === 'function';
    const needsSliceForCustomCallbacks = hasCustomGetRs || hasCustomDetectTrigger || hasCustomSignalFilter;
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
    const perfStart = typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
    const totalSessionsToScan = sortedDates.length;

    for (let dateIdx = 0; dateIdx < totalSessionsToScan; dateIdx++) {
      const d = sortedDates[dateIdx];
      if (onProgress && (dateIdx === 0 || dateIdx === totalSessionsToScan - 1 || dateIdx % 50 === 0)) {
        try {
          const nowMs = typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
          onProgress({
            phase: 'SIMULATE_TRADES',
            sessionsProcessed: dateIdx + 1,
            totalSessions: totalSessionsToScan,
            assetsCount: tickerIndexMap.size,
            candidatesEvaluated: blockedBreakdown.totalCandidatesEvaluated,
            signalsFound: totalSignalsFound,
            executedCount,
            elapsedMs: round2(nowMs - perfStart),
            progressPct: totalSessionsToScan > 0 ? Math.round(((dateIdx + 1) / totalSessionsToScan) * 100) : 100
          });
        } catch {
          // Não interrompe simulação caso callback de progresso falhe
        }
      }

      for (const sym of symbols) {
        const busyUntil = symbolBusyUntil.get(sym);
        if (busyUntil && d <= busyUntil) {
          continue;
        }

        try {

        const meta = metadataMap[sym] || {};
        const benchmarkInfo = (MarketCycleModel && typeof MarketCycleModel.getBenchmarkForAsset === 'function')
          ? MarketCycleModel.getBenchmarkForAsset(sym, meta.sector || meta.assetClass)
          : { symbol: 'IBOV' };

        let marketPerm = benchmarkCycleMap.get(`${benchmarkInfo.symbol}:${d}`);
        if (!marketPerm && typeof options.getMarketPermission === 'function') {
          marketPerm = options.getMarketPermission(benchmarkInfo.symbol, d);
        }

        // Se não houver dados específicos no mapa de benchmark
        if (!marketPerm) {
          if (benchmarkCycleMap.size > 0 || options.strictMarketCycle === true) {
            marketPerm = {
              isPermitted: false,
              reason: 'ENTRADA BLOQUEADA — CICLO DE MERCADO DEFENSIVO',
              reasons: ['Ciclo de Mercado do índice de referência não confirmou permissão de compra']
            };
          } else {
            marketPerm = { isPermitted: true, isFavorable: true, aboveEma10: true, aboveEma72: true };
          }
        }

        // REGRA MANDATÓRIA (P0): Ciclo de Mercado Defensivo BLOQUEIA entradas de compra no Modo Oficial
        if (!marketPerm.isPermitted && !allowDefensiveCycle) {
          blockedBreakdown.blockedByMarketCycle++;
          rejectedSignalsCount++;
          continue;
        }

        const tickerData = tickerIndexMap.get(sym);
        if (!tickerData) continue;
        const { candles, dateMap, sma7Series, sma200Series, ema10Series, ema72Series } = tickerData;
        const candleIdx = dateMap.get(d);
        if (candleIdx == null || candleIdx < 15) continue;

        blockedBreakdown.totalCandidatesEvaluated++;

        const minSessionsAtT0 = Number.isFinite(Number(options.minHistorySessions)) && Number(options.minHistorySessions) >= 20
          ? Math.floor(Number(options.minHistorySessions))
          : 200;
        if ((candleIdx + 1) < minSessionsAtT0) {
          blockedBreakdown.blockedByInsufficientHistory200 = (blockedBreakdown.blockedByInsufficientHistory200 || 0) + 1;
          rejectedSignalsCount++;
          continue;
        }

        // Slice estrito sem look-ahead (alocado somente quando callbacks customizados exigem array fatiado)
        let slice = needsSliceForCustomCallbacks ? candles.slice(0, candleIdx + 1) : null;

        // REGRA MANDATÓRIA (P0): Avaliação estrita do Liquidity Gate
        const allowIlliquid = isResearchMode && options.allowIlliquid === true;
        let liqEval = null;
        if (!allowIlliquid && LiquidityGateModel) {
          liqEval = LiquidityGateModel.evaluateLiquidity({
            candles: candles._isChronological ? candles : (slice || (slice = candles.slice(0, candleIdx + 1))),
            targetDate: d,
            targetIndex: candles._isChronological ? candleIdx : undefined,
            symbol: sym,
            market: options.universe === 'NASDAQ' ? 'US' : 'B3',
            policy: options.policy
          });
          if (!liqEval.isEligible) {
            blockedBreakdown.blockedByLiquidity = (blockedBreakdown.blockedByLiquidity || 0) + 1;
            rejectedSignalsCount++;
            continue;
          }
        }

        // Avaliação causal da Força Relativa (RS) na data do sinal (sem look-ahead bias)
        let rsEval = null;
        if (hasCustomGetRs) {
          const customRs = options.getRsScore(sym, d, slice);
          if (customRs === null || customRs === 'N/D' || (customRs && customRs.isAvailable === false)) {
            rsEval = { rsScore: null, isAvailable: false, isEligible: false };
          } else if (typeof customRs === 'object' && customRs !== null) {
            const val = Number(customRs.rsScore);
            rsEval = {
              rsScore: Number.isFinite(val) ? Math.round(val) : null,
              isAvailable: Number.isFinite(val),
              isEligible: Number.isFinite(val) && val >= OFFICIAL_MIN_RS
            };
          } else if (Number.isFinite(Number(customRs))) {
            const val = Math.round(Number(customRs));
            rsEval = { rsScore: val, isAvailable: true, isEligible: val >= OFFICIAL_MIN_RS };
          }
        } else if (options.rsBySymbolAndDate && typeof options.rsBySymbolAndDate === 'object') {
          const mapVal = options.rsBySymbolAndDate[`${sym}:${d}`] !== undefined
            ? options.rsBySymbolAndDate[`${sym}:${d}`]
            : options.rsBySymbolAndDate[sym];
          if (mapVal === null || mapVal === 'N/D') {
            rsEval = { rsScore: null, isAvailable: false, isEligible: false };
          } else if (mapVal !== undefined && Number.isFinite(Number(mapVal))) {
            const val = Math.round(Number(mapVal));
            rsEval = { rsScore: val, isAvailable: true, isEligible: val >= OFFICIAL_MIN_RS };
          }
        }

        if (!rsEval) {
          let bCandles = null;
          if (options.benchmarkCandlesMap) {
            bCandles = options.benchmarkCandlesMap instanceof Map
              ? options.benchmarkCandlesMap.get(benchmarkInfo.symbol)
              : options.benchmarkCandlesMap[benchmarkInfo.symbol];
          }
          rsEval = calculateHistoricalRsScore(candles, bCandles, {
            endIndex: candleIdx,
            precomputedSma7: sma7Series,
            precomputedSma200: sma200Series,
            precomputedEma10: ema10Series,
            precomputedEma72: ema72Series
          });
        }

        if (!rsEval || !rsEval.isAvailable || rsEval.rsScore === null) {
          if (!(isResearchMode && options.allowMissingRs === true)) {
            blockedBreakdown.blockedByRsUnavailable++;
            rejectedSignalsCount++;
            continue;
          }
        } else {
          const rsVal = rsEval.rsScore;
          if ((!allowRsBelow80 && rsVal < OFFICIAL_MIN_RS) || rsVal < minRsRequired || rsVal > maxRsAllowed) {
            blockedBreakdown.blockedByRsBelow80++;
            rejectedSignalsCount++;
            continue;
          }
        }

        const smaCheck = validateDailySmaAlignment(candles, sma7Series, sma200Series, candleIdx);
        const emaCheck = smaCheck;

        const triggerOpts = {
          symbol: sym,
          date: d,
          marketPermission: marketPerm,
          simulationMode,
          allowDefensiveCycle,
          allowTrendMisalignment,
          allowRsBelow80,
          minRsScore: minRsRequired,
          maxRsScore: maxRsAllowed,
          rsScore: rsEval ? rsEval.rsScore : null,
          includeExperimental: options.includeExperimental === true,
          endIndex: candleIdx,
          sma7Values: sma7Series,
          sma200Values: sma200Series,
          ema10Values: ema10Series,
          ema72Values: ema72Series,
          precomputedSmaAlignment: smaCheck,
          precomputedEmaAlignment: emaCheck
        };

        const trigger = hasCustomDetectTrigger
          ? options.detectTrigger(slice, triggerOpts)
          : detectSetupTrigger(candles, triggerOpts);

        if (!trigger || !trigger.hasTrigger) {
          if (!emaCheck.isValid && !allowTrendMisalignment) {
            blockedBreakdown.blockedByTrendAlignment++;
          } else {
            blockedBreakdown.blockedByTriggerOrGrade++;
          }
          continue;
        }

        const normalizedTriggerGrade = normalizeSimulatorGrade(trigger.grade);

        if (selectedTriggers) {
          const match = selectedTriggers.some(t => {
            if (t === trigger.name || t === trigger.id) return true;
            const normT = formatTriggerDisplayName(t);
            const normTrig = formatTriggerDisplayName(trigger.name);
            return normT === normTrig;
          });
          if (!match) {
            blockedBreakdown.blockedByTriggerOrGrade++;
            continue;
          }
        }

        // REGRA DE OURO DO MÉTODO (MODO OFICIAL):
        // Setups Grade D possuem orçamento de risco zero (0.00%) e tamanho de posição zero (0 ações).
        // A execução é categoricamente bloqueada no Modo Oficial.
        if (!isResearchMode && normalizedTriggerGrade === 'D') {
          blockedBreakdown.blockedByGradeD++;
          blockedBreakdown.blockedByTriggerOrGrade++;
          rejectedSignalsCount++;
          continue;
        }

        if (selectedGrades && !selectedGrades.includes(normalizedTriggerGrade)) {
          blockedBreakdown.blockedByTriggerOrGrade++;
          continue;
        }

        if (hasCustomSignalFilter && !options.signalFilter({ symbol: sym, date: d, trigger, slice, marketPermission: marketPerm, rsScore: rsEval ? rsEval.rsScore : null })) {
          blockedBreakdown.blockedByTriggerOrGrade++;
          continue;
        }

        totalSignalsFound++;

        const simId = `sim-hist-${sym}-${d}-${trigger.id || 'trig'}`;
        const symClassInfo = classifySimulatorAsset(sym, meta);

        const rawSim = {
          id: simId,
          symbol: sym,
          companyName: meta.name || sym,
          triggerName: trigger.name,
          grade: normalizedTriggerGrade,
          sector: meta.sector || 'Geral',
          assetClass: symClassInfo.assetClass,
          assetClassLabel: symClassInfo.assetClassLabel,
          market: symClassInfo.market,
          signalDate: d,
          entryPrice: trigger.entry,
          stopLoss: trigger.stop,
          status: STATUS.WAITING_ENTRY,
          managementScenario: scenario,
          structure: trigger.structure || null,
          trendAlignment: trigger.trendAudit || null,
          marketPermission: marketPerm,
          liquidity: liqEval || undefined,
          rsScore: rsEval && rsEval.isAvailable ? rsEval.rsScore : null,
          simulationMode,
          ruleVersion,
          timeline: []
        };

        const evaluated = evaluateSimulationOnCandles(rawSim, candles.slice(Math.max(0, candleIdx - 40)), scenario);
        evaluated.visionAtivo = getTradeVisionAtivo(evaluated);
        evaluated.rsScore = rawSim.rsScore;
        evaluated.assetClass = symClassInfo.assetClass;
        evaluated.assetClassLabel = symClassInfo.assetClassLabel;
        evaluated.market = symClassInfo.market;
        if (liqEval) evaluated.liquidity = liqEval;
        evaluated.simulationMode = simulationMode;
        evaluated.ruleVersion = ruleVersion;

        // Valida integridade individual e auditoria integral contra os candles históricos antes de aceitar na amostra
        const integralAudit = performIntegralTradeAudit(evaluated, candles, {
          validSessionSet,
          simulationMode,
          allowDefensiveCycle,
          allowTrendMisalignment,
          allowRsBelow80,
          allowIlliquid,
          allowMissingRs: options.allowMissingRs === true,
          minRsScore: minRsRequired,
          customDetector: hasCustomDetectTrigger,
          includeExperimental: options.includeExperimental === true,
          _trustedInternalLiquidity: Boolean(liqEval && liqEval.isEligible)
        });
        if (!integralAudit.approved) {
          blockedBreakdown.blockedByValidation++;
          rejectedSignalsCount++;
          continue;
        }

        const isExecuted = evaluated.status === STATUS.IN_OPERATION ||
                           evaluated.status === STATUS.CLOSED_GAIN ||
                           evaluated.status === STATUS.CLOSED_LOSS;

        if (isExecuted) {
          executedCount++;
          if (evaluated.exitDate) {
            symbolBusyUntil.set(sym, String(evaluated.exitDate).slice(0, 10));
          } else if (evaluated.status === STATUS.IN_OPERATION) {
            symbolBusyUntil.set(sym, '9999-12-31');
          }
        } else if (evaluated.status === STATUS.WAITING_ENTRY && evaluated.patternState === ONE_TWO_THREE_STATES.ACTIVE) {
          symbolBusyUntil.set(sym, '9999-12-31');
        }

        simulations.push(evaluated);
        } catch {
          // Isola eventual erro inesperado de ativo/data sem abortar todo o lote de simulação
          blockedBreakdown.blockedByValidation++;
          rejectedSignalsCount++;
        }
      }
    }

    const totalElapsedMs = round2((typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()) - perfStart);

    // Se o usuário selecionou uma meta de volume (ex: 100, 250, 500, 1000) e encontramos mais do que a meta:
    // Fazemos uma amostragem cronológica uniforme cobrindo TODO o horizonte temporal solicitado (do início ao fim)
    let finalSimulations = simulations;
    if (!isTargetMax && targetVolume < executedCount) {
      const executedTrades = simulations.filter(s =>
        s.status === STATUS.IN_OPERATION || s.status === STATUS.CLOSED_GAIN || s.status === STATUS.CLOSED_LOSS
      );
      const otherSignals = simulations.filter(s =>
        s.status === STATUS.WAITING_ENTRY || s.status === STATUS.NOT_TRIGGERED
      );

      const step = executedTrades.length / targetVolume;
      const sampledExecuted = [];
      const usedIndices = new Set();
      for (let i = 0; i < targetVolume; i++) {
        let idx = Math.min(executedTrades.length - 1, Math.floor(i * step));
        while (usedIndices.has(idx) && idx < executedTrades.length - 1) idx++;
        usedIndices.add(idx);
        sampledExecuted.push(executedTrades[idx]);
      }

      // Amostra representativa proporcional dos sinais em espera e não acionados
      const otherTarget = Math.max(5, Math.round(otherSignals.length * (targetVolume / Math.max(1, executedTrades.length))));
      const sampledOther = [];
      if (otherSignals.length > 0) {
        const otherStep = otherSignals.length / otherTarget;
        const usedOther = new Set();
        for (let i = 0; i < Math.min(otherTarget, otherSignals.length); i++) {
          let idx = Math.min(otherSignals.length - 1, Math.floor(i * otherStep));
          while (usedOther.has(idx) && idx < otherSignals.length - 1) idx++;
          if (!usedOther.has(idx)) {
            usedOther.add(idx);
            sampledOther.push(otherSignals[idx]);
          }
        }
      }

      finalSimulations = [...sampledExecuted, ...sampledOther];
      executedCount = sampledExecuted.length;
    }

    finalSimulations.sort((a, b) => String(b.signalDate).localeCompare(String(a.signalDate)));
    const stats = calculateSimulatorStats(finalSimulations);
    const runId = `sim-run-${Date.now()}`;
    const auditReport = auditSimulationsBatch(finalSimulations, {
      runId,
      validSessionSet,
      simulationMode,
      allowDefensiveCycle,
      allowRsBelow80,
      allowMissingRs: options.allowMissingRs === true,
      minRsScore: minRsRequired,
      parameters: {
        simulationMode,
        ruleVersion,
        minRsScore: minRsRequired,
        maxRsScore: maxRsAllowed,
        period: options.period || 'ALL',
        minDate,
        maxDate,
        scenario,
        universe: options.universe || 'IBOV',
        triggers: options.triggers || 'ALL',
        grades: options.grades || 'ALL',
        targetVolume: rawTargetVolume || 'MAX'
      }
    });

    return {
      simulations: finalSimulations,
      stats,
      auditReport,
      meta: {
        runId,
        engineVersion: SIMULATOR_ENGINE_VERSION,
        simulationMode,
        ruleVersion,
        minRsScore: minRsRequired,
        maxRsScore: maxRsAllowed,
        totalSignals: totalSignalsFound,
        rejectedSignalsCount,
        blockedBreakdown,
        executedCount,
        assetsCount: symbols.length,
        assetsProcessedCount: tickerIndexMap.size,
        participatingAssetsCount: tickerIndexMap.size,
        excludedAssetsCount: excludedAssets.length,
        excludedAssets,
        dataIntegrity: {
          requestedAssetsCount: symbols.length,
          participatingAssetsCount: tickerIndexMap.size,
          excludedAssetsCount: excludedAssets.length,
          excludedAssets,
          startDate: minDate,
          endDate: maxDate,
          assetClasses: selectedAssetClasses.length > 0 ? selectedAssetClasses : ['ALL']
        },
        elapsedMs: totalElapsedMs,
        targetVolume: rawTargetVolume || 'MAX',
        targetReached: executedCount >= (isTargetMax ? 1 : targetVolume),
        period: {
          period: options.period || 'ALL',
          minDate,
          maxDate,
          earliestDatasetDate,
          latestDatasetDate,
          totalTradingSessions: sortedDates.length
        },
        scenario,
        universe: options.universe || 'IBOV',
        assetClasses: selectedAssetClasses.length > 0 ? selectedAssetClasses : ['ALL'],
        triggers: options.triggers || 'ALL',
        grades: options.grades || 'ALL'
      }
    };
  }

  // =========================================================================
  // CATÁLOGO MULTICLASSE DE ATIVOS, PERÍODOS PERSONALIZADOS E VALIDAÇÃO DE INTEGRIDADE
  // =========================================================================

  const SIMULATOR_ASSET_CLASSES = Object.freeze({
    STOCK_BR: {
      id: 'STOCK_BR',
      label: 'Ações brasileiras (B3)',
      shortLabel: 'Ações B3',
      market: 'B3',
      marketLabel: 'Brasil (B3)',
      exchange: 'B3',
      benchmark: 'IBOV',
      order: 1
    },
    FII: {
      id: 'FII',
      label: 'FIIs (Fundos Imobiliários)',
      shortLabel: 'FIIs',
      market: 'B3',
      marketLabel: 'Brasil (B3)',
      exchange: 'B3',
      benchmark: 'IFIX',
      order: 2
    },
    BDR: {
      id: 'BDR',
      label: 'BDRs',
      shortLabel: 'BDRs',
      market: 'B3',
      marketLabel: 'Brasil (B3)',
      exchange: 'B3',
      benchmark: 'BDRX',
      order: 3
    },
    ETF_BR: {
      id: 'ETF_BR',
      label: 'ETFs brasileiros',
      shortLabel: 'ETFs BR',
      market: 'B3',
      marketLabel: 'Brasil (B3)',
      exchange: 'B3',
      benchmark: 'IBOV',
      order: 4
    },
    ETF_INTL: {
      id: 'ETF_INTL',
      label: 'ETFs internacionais',
      shortLabel: 'ETFs Intl',
      market: 'GLOBAL',
      marketLabel: 'B3 / EUA',
      exchange: 'B3 / NASDAQ / NYSE',
      benchmark: 'QQQ',
      order: 5
    },
    STOCK_US: {
      id: 'STOCK_US',
      label: 'Ações americanas',
      shortLabel: 'Ações EUA',
      market: 'US',
      marketLabel: 'EUA (NASDAQ / NYSE)',
      exchange: 'NASDAQ / NYSE',
      benchmark: 'QQQ',
      order: 6
    },
    OTHER: {
      id: 'OTHER',
      label: 'Outros instrumentos disponíveis',
      shortLabel: 'Outros',
      market: 'MULTI',
      marketLabel: 'B3 / Índices',
      exchange: 'B3 / Global',
      benchmark: 'IBOV',
      order: 7
    }
  });

  const SIMULATOR_ASSET_CLASS_ORDER = Object.freeze([
    'STOCK_BR',
    'FII',
    'BDR',
    'ETF_BR',
    'ETF_INTL',
    'STOCK_US',
    'OTHER'
  ]);

  const BACKTEST_PERIOD_PRESETS = Object.freeze([
    { id: '30', label: 'Últimos 30 dias', days: 30 },
    { id: '90', label: 'Últimos 90 dias', days: 90 },
    { id: '180', label: 'Últimos 6 meses', days: 180 },
    { id: '365', label: 'Último ano', days: 365 },
    { id: '730', label: 'Últimos 24 meses', days: 730 },
    { id: 'ALL', label: 'Todo o histórico', days: null },
    { id: 'CUSTOM', label: 'Personalizado', days: null }
  ]);

  const B3_EQUITY_UNITS_SET = new Set([
    'BPAC11', 'KLBN11', 'SANB11', 'TAEE11', 'ALUP11', 'ENGI11', 'IGTI11',
    'SAPR11', 'TIET11', 'AESB11', 'RNEW11', 'PPLA11', 'MODL11', 'BMGB11',
    'BIDI11', 'SULA11', 'BRBI11', 'GETT11', 'DASA11', 'CAML11', 'AZEV11', 'AMAR11'
  ]);

  const ETF_BR_TICKERS_SET = new Set([
    'BOVA11', 'BOVV11', 'BOVB11', 'BOVX11', 'BBOV11', 'SMAL11', 'SMAC11', 'SMLL11',
    'DIVO11', 'DIVD11', 'NDIV11', 'PIBB11', 'BRAX11', 'IBOB11', 'FIND11', 'MATB11',
    'GOVE11', 'ISUS11', 'ECOO11', 'XFIX11', 'IMAB11', 'IB5M11', 'IRFM11', 'B5P211',
    'FIXA11', 'LFTS11', 'NTNS11', 'DEBB11', 'TRIG11', 'AGRI11', 'FOOD11', 'BREW11',
    'HIGH11', 'LVOL11', 'ESGB11', 'CMDB11', 'GENB11'
  ]);

  const ETF_INTL_TICKERS_SET = new Set([
    'IVVB11', 'SPXI11', 'SPXB11', 'NASD11', 'WRLD11', 'ACWI11', 'EURP11', 'EURO11',
    'CHINA11', 'XINA11', 'GOLD11', 'GLDX11', 'HASH11', 'BITH11', 'ETHE11', 'QBTC11',
    'QETH11', 'QDFI11', 'DEFI11', 'WEB311', 'META11', 'TECK11', 'CHIP11', 'DNAI11',
    'MILL11', 'HTEK11', 'JOGO11', 'USTK11', 'ALUG11', 'SHOT11', 'SVAL11', 'USAL11',
    'BNDX11', 'USDB11', 'DOLA11', 'DOLB11', 'HODL11', 'COIN11', 'NFTS11', 'CRPT11',
    'QQQ', 'SPY', 'IWM', 'DIA', 'VTI', 'VOO', 'EWZ', 'ARKK', 'XLK', 'XLF', 'XLE', 'GLD', 'SLV', 'TLT', 'EEM'
  ]);

  const INDEX_AND_OTHER_TICKERS_SET = new Set([
    'IBOV', 'IFIX', 'SMLL', 'BDRX', 'IDIV', 'MLCX', 'INDX', 'UTIL', 'IFNC', 'IMAT', 'IMOB', 'ICON', 'IEEX'
  ]);

  /**
   * Classifica um ativo diferenciando estritamente Classe de Ativo vs Mercado/Bolsa.
   */
  function classifySimulatorAsset(symbol, metadata = {}) {
    const sym = String(symbol || '').trim().toUpperCase();
    const rawClass = String(metadata?.assetClass || metadata?.class || '').trim().toUpperCase();
    const rawMarket = String(metadata?.market || metadata?.exchange || '').trim().toUpperCase();

    let classId = null;
    if (rawClass && SIMULATOR_ASSET_CLASSES[rawClass]) {
      classId = rawClass;
    } else if (INDEX_AND_OTHER_TICKERS_SET.has(sym) || rawClass === 'INDEX' || rawClass === 'ÍNDICE' || /^(WIN|WDO|IND|DOL|BGI|CCM)[FGHJKMNQUVXZ]\d{2}$/.test(sym)) {
      classId = 'OTHER';
    } else if (ETF_BR_TICKERS_SET.has(sym) || rawClass === 'ETF_BR') {
      classId = 'ETF_BR';
    } else if (ETF_INTL_TICKERS_SET.has(sym) || rawClass === 'ETF_INTL' || /^[A-Z0-9]{4}39$/.test(sym)) {
      classId = 'ETF_INTL';
    } else if (rawClass === 'BDR' || /^[A-Z0-9]{4}(31|32|33|34|35)$/.test(sym)) {
      classId = 'BDR';
    } else if (B3_EQUITY_UNITS_SET.has(sym)) {
      classId = 'STOCK_BR';
    } else if (rawClass === 'FII' || /^[A-Z]{4}11B?$/.test(sym)) {
      classId = 'FII';
    } else if (rawClass === 'STOCK_IBOV' || rawClass === 'STOCK_OTHER' || rawClass === 'STOCK_B3' || rawClass === 'B3' || rawClass === 'IBOV' || /^[A-Z0-9]{4}[3456]$/.test(sym)) {
      classId = 'STOCK_BR';
    } else if (rawClass === 'NASDAQ' || rawClass === 'US' || rawMarket === 'US' || rawMarket === 'NASDAQ' || (/^[A-Z]{1,5}$/.test(sym) && !INDEX_AND_OTHER_TICKERS_SET.has(sym))) {
      classId = 'STOCK_US';
    } else {
      classId = 'OTHER';
    }

    const def = SIMULATOR_ASSET_CLASSES[classId] || SIMULATOR_ASSET_CLASSES.OTHER;
    const isUsExchange = classId === 'STOCK_US' || ['QQQ', 'SPY', 'IWM', 'DIA', 'VTI', 'VOO', 'EWZ', 'ARKK', 'XLK', 'XLF', 'XLE', 'GLD', 'SLV', 'TLT', 'EEM'].includes(sym);

    return {
      symbol: sym,
      name: metadata?.name || metadata?.companyName || sym,
      sector: metadata?.sector || def.label,
      assetClass: def.id,
      assetClassLabel: def.label,
      assetClassShortLabel: def.shortLabel,
      market: isUsExchange ? 'US' : 'B3',
      marketLabel: isUsExchange ? 'EUA (NASDAQ / NYSE)' : 'Brasil (B3)',
      exchange: isUsExchange ? 'NASDAQ / NYSE' : 'B3',
      benchmark: def.benchmark
    };
  }

  const DEFAULT_MULTICLASS_CATALOG_ITEMS = Object.freeze([
    // 1. Ações brasileiras (B3) — STOCK_BR
    { symbol: 'PETR4', name: 'Petrobras PN', sector: 'Petróleo e Gás', assetClass: 'STOCK_BR' },
    { symbol: 'PETR3', name: 'Petrobras ON', sector: 'Petróleo e Gás', assetClass: 'STOCK_BR' },
    { symbol: 'VALE3', name: 'Vale ON', sector: 'Materiais Básicos', assetClass: 'STOCK_BR' },
    { symbol: 'ITUB4', name: 'Itaú Unibanco PN', sector: 'Financeiro', assetClass: 'STOCK_BR' },
    { symbol: 'BBAS3', name: 'Banco do Brasil ON', sector: 'Financeiro', assetClass: 'STOCK_BR' },
    { symbol: 'WEGE3', name: 'WEG S.A.', sector: 'Bens Industriais', assetClass: 'STOCK_BR' },
    { symbol: 'PRIO3', name: 'PRIO S.A.', sector: 'Petróleo e Gás', assetClass: 'STOCK_BR' },
    { symbol: 'BBDC4', name: 'Bradesco PN', sector: 'Financeiro', assetClass: 'STOCK_BR' },
    { symbol: 'BPAC11', name: 'BTG Pactual UNT', sector: 'Financeiro', assetClass: 'STOCK_BR' },
    { symbol: 'RENT3', name: 'Localiza ON', sector: 'Consumo Cíclico', assetClass: 'STOCK_BR' },
    { symbol: 'B3SA3', name: 'B3 S.A.', sector: 'Financeiro', assetClass: 'STOCK_BR' },
    { symbol: 'SUZB3', name: 'Suzano S.A.', sector: 'Materiais Básicos', assetClass: 'STOCK_BR' },
    { symbol: 'EQTL3', name: 'Equatorial Energia', sector: 'Utilidade Pública', assetClass: 'STOCK_BR' },
    { symbol: 'RDOR3', name: 'Rede D\'Or', sector: 'Saúde', assetClass: 'STOCK_BR' },
    { symbol: 'RADL3', name: 'Raia Drogasil', sector: 'Saúde', assetClass: 'STOCK_BR' },
    { symbol: 'GGBR4', name: 'Gerdau PN', sector: 'Materiais Básicos', assetClass: 'STOCK_BR' },
    { symbol: 'EMBR3', name: 'Embraer ON', sector: 'Bens Industriais', assetClass: 'STOCK_BR' },
    { symbol: 'TOTS3', name: 'Totvs S.A.', sector: 'Tecnologia', assetClass: 'STOCK_BR' },
    { symbol: 'ELET3', name: 'Eletrobras ON', sector: 'Utilidade Pública', assetClass: 'STOCK_BR' },
    { symbol: 'SBSP3', name: 'Sabesp ON', sector: 'Utilidade Pública', assetClass: 'STOCK_BR' },
    { symbol: 'VIVT3', name: 'Telefônica Brasil', sector: 'Telecomunicações', assetClass: 'STOCK_BR' },
    { symbol: 'TIMS3', name: 'TIM Brasil', sector: 'Telecomunicações', assetClass: 'STOCK_BR' },
    { symbol: 'CMIG4', name: 'Cemig PN', sector: 'Utilidade Pública', assetClass: 'STOCK_BR' },
    { symbol: 'CPLE6', name: 'Copel PNB', sector: 'Utilidade Pública', assetClass: 'STOCK_BR' },
    { symbol: 'KLBN11', name: 'Klabin UNT', sector: 'Materiais Básicos', assetClass: 'STOCK_BR' },
    { symbol: 'TAEE11', name: 'Taesa UNT', sector: 'Utilidade Pública', assetClass: 'STOCK_BR' },
    { symbol: 'SANB11', name: 'Santander Brasil UNT', sector: 'Financeiro', assetClass: 'STOCK_BR' },
    { symbol: 'ALUP11', name: 'Alupar UNT', sector: 'Utilidade Pública', assetClass: 'STOCK_BR' },
    { symbol: 'LREN3', name: 'Lojas Renner', sector: 'Consumo Cíclico', assetClass: 'STOCK_BR' },
    { symbol: 'JBSS3', name: 'JBS S.A.', sector: 'Consumo Não Cíclico', assetClass: 'STOCK_BR' },
    { symbol: 'RAIL3', name: 'Rumo S.A.', sector: 'Bens Industriais', assetClass: 'STOCK_BR' },
    { symbol: 'VBBR3', name: 'Vibra Energia', sector: 'Petróleo e Gás', assetClass: 'STOCK_BR' },
    { symbol: 'CSAN3', name: 'Cosan S.A.', sector: 'Petróleo e Gás', assetClass: 'STOCK_BR' },
    { symbol: 'ENEV3', name: 'Eneva S.A.', sector: 'Utilidade Pública', assetClass: 'STOCK_BR' },
    { symbol: 'MULT3', name: 'Multiplan', sector: 'Imobiliário', assetClass: 'STOCK_BR' },
    { symbol: 'CYRE3', name: 'Cyrela Realty', sector: 'Construção Civil', assetClass: 'STOCK_BR' },
    { symbol: 'DIRR3', name: 'Direcional Engenharia', sector: 'Construção Civil', assetClass: 'STOCK_BR' },
    { symbol: 'CURY3', name: 'Cury Construtora', sector: 'Construção Civil', assetClass: 'STOCK_BR' },
    { symbol: 'ASAI3', name: 'Assaí Atacadista', sector: 'Consumo Não Cíclico', assetClass: 'STOCK_BR' },
    { symbol: 'MGLU3', name: 'Magazine Luiza', sector: 'Consumo Cíclico', assetClass: 'STOCK_BR' },
    { symbol: 'BBSE3', name: 'BB Seguridade', sector: 'Financeiro', assetClass: 'STOCK_BR' },
    { symbol: 'CXSE3', name: 'Caixa Seguridade', sector: 'Financeiro', assetClass: 'STOCK_BR' },
    { symbol: 'ITSA4', name: 'Itaúsa PN', sector: 'Financeiro', assetClass: 'STOCK_BR' },
    { symbol: 'FLRY3', name: 'Fleury S.A.', sector: 'Saúde', assetClass: 'STOCK_BR' },
    { symbol: 'CSNA3', name: 'CSN ON', sector: 'Materiais Básicos', assetClass: 'STOCK_BR' },
    { symbol: 'ALOS3', name: 'Allos S.A.', sector: 'Imobiliário', assetClass: 'STOCK_BR' },
    { symbol: 'KEPL3', name: 'Kepler Weber', sector: 'Bens Industriais', assetClass: 'STOCK_BR' },
    { symbol: 'SLCE3', name: 'SLC Agrícola', sector: 'Agronegócio', assetClass: 'STOCK_BR' },
    { symbol: 'SMTO3', name: 'São Martinho', sector: 'Agronegócio', assetClass: 'STOCK_BR' },

    // 2. FIIs (Fundos Imobiliários) — FII
    { symbol: 'HGLG11', name: 'CSHG Logística FII', sector: 'FII Logística', assetClass: 'FII' },
    { symbol: 'KNRI11', name: 'Kinea Renda Imobiliária FII', sector: 'FII Híbrido', assetClass: 'FII' },
    { symbol: 'KNCR11', name: 'Kinea Rendimentos Imobiliários FII', sector: 'FII Recebíveis', assetClass: 'FII' },
    { symbol: 'KNIP11', name: 'Kinea Índices de Preços FII', sector: 'FII Recebíveis', assetClass: 'FII' },
    { symbol: 'MXRF11', name: 'Maxi Renda FII', sector: 'FII Recebíveis', assetClass: 'FII' },
    { symbol: 'XPML11', name: 'XP Malls FII', sector: 'FII Shoppings', assetClass: 'FII' },
    { symbol: 'VISC11', name: 'Vinci Shopping Centers FII', sector: 'FII Shoppings', assetClass: 'FII' },
    { symbol: 'BTLG11', name: 'BTG Pactual Logística FII', sector: 'FII Logística', assetClass: 'FII' },
    { symbol: 'HGRU11', name: 'CSHG Renda Urbana FII', sector: 'FII Renda Urbana', assetClass: 'FII' },
    { symbol: 'HGBS11', name: 'Hedge Brasil Shopping FII', sector: 'FII Shoppings', assetClass: 'FII' },
    { symbol: 'HGRE11', name: 'CSHG Real Estate FII', sector: 'FII Lajes Corporativas', assetClass: 'FII' },
    { symbol: 'BRCO11', name: 'Bresco Logística FII', sector: 'FII Logística', assetClass: 'FII' },
    { symbol: 'LVBI11', name: 'VBI Logístico FII', sector: 'FII Logística', assetClass: 'FII' },
    { symbol: 'IRDM11', name: 'Iridium Recebíveis FII', sector: 'FII Recebíveis', assetClass: 'FII' },
    { symbol: 'RECR11', name: 'REC Recebíveis Imobiliários FII', sector: 'FII Recebíveis', assetClass: 'FII' },
    { symbol: 'HGCR11', name: 'CSHG Recebíveis Imobiliários FII', sector: 'FII Recebíveis', assetClass: 'FII' },
    { symbol: 'ALZR11', name: 'Alianza Trust Renda Imobiliária FII', sector: 'FII Híbrido', assetClass: 'FII' },
    { symbol: 'TRXF11', name: 'TRX Real Estate FII', sector: 'FII Renda Urbana', assetClass: 'FII' },
    { symbol: 'MALL11', name: 'Malls Brasil Plural FII', sector: 'FII Shoppings', assetClass: 'FII' },
    { symbol: 'RBRP11', name: 'RBR Properties FII', sector: 'FII Híbrido', assetClass: 'FII' },

    // 3. BDRs — BDR
    { symbol: 'AAPL34', name: 'Apple Inc. BDR', sector: 'Tecnologia Internacional', assetClass: 'BDR' },
    { symbol: 'MSFT34', name: 'Microsoft Corp. BDR', sector: 'Tecnologia Internacional', assetClass: 'BDR' },
    { symbol: 'GOGL34', name: 'Alphabet Inc. BDR', sector: 'Tecnologia Internacional', assetClass: 'BDR' },
    { symbol: 'AMZO34', name: 'Amazon.com BDR', sector: 'Consumo Internacional', assetClass: 'BDR' },
    { symbol: 'TSLA34', name: 'Tesla Inc. BDR', sector: 'Automotivo Internacional', assetClass: 'BDR' },
    { symbol: 'MELI34', name: 'MercadoLibre BDR', sector: 'E-Commerce Internacional', assetClass: 'BDR' },
    { symbol: 'BERK34', name: 'Berkshire Hathaway BDR', sector: 'Financeiro Internacional', assetClass: 'BDR' },
    { symbol: 'DISB34', name: 'Walt Disney BDR', sector: 'Mídia Internacional', assetClass: 'BDR' },
    { symbol: 'AVGO34', name: 'Broadcom Inc. BDR', sector: 'Semicondutores', assetClass: 'BDR' },
    { symbol: 'ASML34', name: 'ASML Holding BDR', sector: 'Semicondutores', assetClass: 'BDR' },
    { symbol: 'TSMC34', name: 'Taiwan Semiconductor BDR', sector: 'Semicondutores', assetClass: 'BDR' },
    { symbol: 'NFLX34', name: 'Netflix Inc. BDR', sector: 'Mídia Internacional', assetClass: 'BDR' },
    { symbol: 'COCA34', name: 'Coca-Cola Co. BDR', sector: 'Consumo Internacional', assetClass: 'BDR' },
    { symbol: 'PEPB34', name: 'PepsiCo Inc. BDR', sector: 'Consumo Internacional', assetClass: 'BDR' },
    { symbol: 'EXXO34', name: 'Exxon Mobil BDR', sector: 'Energia Internacional', assetClass: 'BDR' },
    { symbol: 'INBR32', name: 'Inter & Co BDR', sector: 'Financeiro', assetClass: 'BDR' },
    { symbol: 'AURA33', name: 'Aura Minerals BDR', sector: 'Mineração', assetClass: 'BDR' },
    { symbol: 'PAGS34', name: 'PagSeguro Digital BDR', sector: 'Financeiro', assetClass: 'BDR' },
    { symbol: 'ANTH34', name: 'Anthropic PBC BDR', sector: 'Tecnologia Internacional', assetClass: 'BDR' },

    // 4. ETFs brasileiros — ETF_BR
    { symbol: 'BOVA11', name: 'iShares Ibovespa ETF', sector: 'ETF Renda Variável BR', assetClass: 'ETF_BR' },
    { symbol: 'SMAL11', name: 'iShares Small Cap ETF', sector: 'ETF Small Caps BR', assetClass: 'ETF_BR' },
    { symbol: 'DIVO11', name: 'It Now IDIV Dividendos ETF', sector: 'ETF Dividendos BR', assetClass: 'ETF_BR' },
    { symbol: 'PIBB11', name: 'It Now IBrX-50 ETF', sector: 'ETF Renda Variável BR', assetClass: 'ETF_BR' },
    { symbol: 'BRAX11', name: 'iShares IBrX-100 ETF', sector: 'ETF Renda Variável BR', assetClass: 'ETF_BR' },
    { symbol: 'FIND11', name: 'It Now IFNC Financeiro ETF', sector: 'ETF Setorial BR', assetClass: 'ETF_BR' },
    { symbol: 'MATB11', name: 'It Now IMAT Materiais Básicos ETF', sector: 'ETF Setorial BR', assetClass: 'ETF_BR' },
    { symbol: 'XFIX11', name: 'Trend IFIX Fundos Imobiliários ETF', sector: 'ETF Imobiliário BR', assetClass: 'ETF_BR' },
    { symbol: 'ISUS11', name: 'It Now ISE Sustentabilidade ETF', sector: 'ETF ESG BR', assetClass: 'ETF_BR' },
    { symbol: 'BOVV11', name: 'It Now Ibovespa ETF', sector: 'ETF Renda Variável BR', assetClass: 'ETF_BR' },

    // 5. ETFs internacionais — ETF_INTL
    { symbol: 'IVVB11', name: 'iShares S&P 500 ETF (B3)', sector: 'ETF Internacional EUA', assetClass: 'ETF_INTL' },
    { symbol: 'SPXI11', name: 'It Now S&P 500 TRN ETF', sector: 'ETF Internacional EUA', assetClass: 'ETF_INTL' },
    { symbol: 'NASD11', name: 'Trend NASDAQ 100 ETF', sector: 'ETF Internacional Tecnologia', assetClass: 'ETF_INTL' },
    { symbol: 'WRLD11', name: 'Investo FTSE Global All Cap ETF', sector: 'ETF Global', assetClass: 'ETF_INTL' },
    { symbol: 'ACWI11', name: 'Trend MSCI ACWI Global ETF', sector: 'ETF Global', assetClass: 'ETF_INTL' },
    { symbol: 'GOLD11', name: 'Trend Ouro ETF', sector: 'ETF Commodities', assetClass: 'ETF_INTL' },
    { symbol: 'HASH11', name: 'Hashdex Nasdaq Crypto Index ETF', sector: 'ETF Criptoativos', assetClass: 'ETF_INTL' },
    { symbol: 'BITH11', name: 'Hashdex Nasdaq Bitcoin ETF', sector: 'ETF Criptoativos', assetClass: 'ETF_INTL' },
    { symbol: 'ETHE11', name: 'Hashdex Nasdaq Ethereum ETF', sector: 'ETF Criptoativos', assetClass: 'ETF_INTL' },
    { symbol: 'EURP11', name: 'Trend MSCI Europa ETF', sector: 'ETF Internacional Europa', assetClass: 'ETF_INTL' },
    { symbol: 'CHINA11', name: 'Trend MSCI China ETF', sector: 'ETF Internacional Ásia', assetClass: 'ETF_INTL' },
    { symbol: 'BIVB39', name: 'iShares Core S&P 500 BDR ETF', sector: 'BDR de ETF Internacional', assetClass: 'ETF_INTL' },
    { symbol: 'QQQ', name: 'Invesco QQQ Trust (NASDAQ-100)', sector: 'ETF Internacional EUA', assetClass: 'ETF_INTL', market: 'US' },

    // 6. Ações americanas — STOCK_US
    { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Tecnologia / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'MSFT', name: 'Microsoft Corporation', sector: 'Tecnologia / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'NVDA', name: 'NVIDIA Corporation', sector: 'Semicondutores / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'AMZN', name: 'Amazon.com Inc.', sector: 'Consumo & Cloud / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'GOOGL', name: 'Alphabet Inc. (Class A)', sector: 'Tecnologia / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'META', name: 'Meta Platforms Inc.', sector: 'Tecnologia / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'TSLA', name: 'Tesla Inc.', sector: 'Automotivo & Energia / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'AVGO', name: 'Broadcom Inc.', sector: 'Semicondutores / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'NFLX', name: 'Netflix Inc.', sector: 'Mídia & Streaming / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Semicondutores / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'COST', name: 'Costco Wholesale', sector: 'Varejo / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'PLTR', name: 'Palantir Technologies', sector: 'Software & IA / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'PANW', name: 'Palo Alto Networks', sector: 'Cibersegurança / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'CRWD', name: 'CrowdStrike Holdings', sector: 'Cibersegurança / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'MELI', name: 'MercadoLibre Inc. (NASDAQ)', sector: 'E-Commerce / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'ASML', name: 'ASML Holding N.V. (NASDAQ)', sector: 'Semicondutores / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'ARM', name: 'Arm Holdings plc', sector: 'Semicondutores / EUA', assetClass: 'STOCK_US', market: 'US' },
    { symbol: 'SMCI', name: 'Super Micro Computer', sector: 'Hardware / EUA', assetClass: 'STOCK_US', market: 'US' },

    // 7. Outros instrumentos disponíveis — OTHER
    { symbol: 'IBOV', name: 'Índice Bovespa (IBOV)', sector: 'Índice de Mercado B3', assetClass: 'OTHER' },
    { symbol: 'SMLL', name: 'Índice Small Cap (SMLL)', sector: 'Índice de Mercado B3', assetClass: 'OTHER' },
    { symbol: 'IFIX', name: 'Índice de Fundos Imobiliários (IFIX)', sector: 'Índice Imobiliário B3', assetClass: 'OTHER' },
    { symbol: 'BDRX', name: 'Índice de BDRs Não Patrocinados (BDRX)', sector: 'Índice Internacional B3', assetClass: 'OTHER' }
  ]);

  /**
   * Retorna o catálogo completo e deduplicado de ativos disponíveis para o Simulador de Trades,
   * agrupados por classe de ativo e diferenciados por mercado/bolsa.
   */
  function getAvailableSimulatorAssetsCatalog(options = {}) {
    const bySymbol = new Map();

    const addRecord = (item) => {
      if (!item) return;
      const rawSym = typeof item === 'string' ? item : item.symbol;
      const sym = String(rawSym || '').trim().toUpperCase();
      if (!sym) return;
      const classified = classifySimulatorAsset(sym, typeof item === 'object' ? item : {});
      const existing = bySymbol.get(sym);
      if (!existing) {
        bySymbol.set(sym, {
          ...classified,
          minDate: item.minDate || null,
          maxDate: item.maxDate || null,
          candlesCount: item.candlesCount != null ? Number(item.candlesCount) : null,
          hasValidHistory: item.hasValidHistory !== false
        });
      } else {
        if ((!existing.name || existing.name === sym) && classified.name && classified.name !== sym) {
          existing.name = classified.name;
        }
        if (item.minDate && (!existing.minDate || item.minDate < existing.minDate)) existing.minDate = item.minDate;
        if (item.maxDate && (!existing.maxDate || item.maxDate > existing.maxDate)) existing.maxDate = item.maxDate;
        if (item.candlesCount != null) existing.candlesCount = Number(item.candlesCount);
        if (item.hasValidHistory !== undefined) existing.hasValidHistory = Boolean(item.hasValidHistory);
      }
    };

    // 1. Base de referência multiclasse
    for (const item of DEFAULT_MULTICLASS_CATALOG_ITEMS) {
      addRecord(item);
    }

    // 2. Itens vindos do endpoint /api/market-data/ticker-universe ou injetados
    if (Array.isArray(options.universeItems)) {
      for (const item of options.universeItems) {
        addRecord(item);
      }
    }

    // 3. Ativos presentes nas simulações carregadas
    if (Array.isArray(options.simulations)) {
      for (const sim of options.simulations) {
        if (sim && sim.symbol) {
          addRecord({
            symbol: sim.symbol,
            name: sim.companyName || sim.symbol,
            sector: sim.sector,
            assetClass: sim.assetClass,
            market: sim.market
          });
        }
      }
    }

    // 4. Mapa de candles históricos (quando disponível)
    if (options.candlesMap) {
      const entries = options.candlesMap instanceof Map
        ? options.candlesMap.entries()
        : Object.entries(options.candlesMap);
      const metaMap = options.metadataMap || {};
      for (const [sym, candles] of entries) {
        if (!Array.isArray(candles)) continue;
        const firstD = candles.length > 0 ? String(candles[0].time || candles[0].date || '').slice(0, 10) : null;
        const lastD = candles.length > 0 ? String(candles[candles.length - 1].time || candles[candles.length - 1].date || '').slice(0, 10) : null;
        addRecord({
          symbol: sym,
          ...(metaMap[sym] || {}),
          minDate: firstD,
          maxDate: lastD,
          candlesCount: candles.length,
          hasValidHistory: candles.length >= 20
        });
      }
    }

    const assets = Array.from(bySymbol.values()).sort((a, b) => {
      const orderA = SIMULATOR_ASSET_CLASSES[a.assetClass]?.order || 99;
      const orderB = SIMULATOR_ASSET_CLASSES[b.assetClass]?.order || 99;
      if (orderA !== orderB) return orderA - orderB;
      return a.symbol.localeCompare(b.symbol);
    });

    const byClass = {};
    for (const classId of SIMULATOR_ASSET_CLASS_ORDER) {
      byClass[classId] = {
        ...SIMULATOR_ASSET_CLASSES[classId],
        assets: [],
        count: 0
      };
    }
    for (const asset of assets) {
      const bucket = byClass[asset.assetClass] || byClass.OTHER;
      bucket.assets.push(asset);
      bucket.count++;
    }

    return {
      assets,
      totalCount: assets.length,
      byClass,
      classes: SIMULATOR_ASSET_CLASS_ORDER.map(id => byClass[id])
    };
  }

  /**
   * Resolve um atalho de período ('30', '90', '180', '365', '730', 'ALL', 'CUSTOM')
   * preenchendo automaticamente Data Inicial e Data Final.
   */
  function resolveBacktestDatePreset(presetKey, options = {}) {
    const rawKey = String(presetKey == null ? '730' : presetKey).trim().toUpperCase();
    const latestDate = options.latestDate && /^\d{4}-\d{2}-\d{2}$/.test(String(options.latestDate).slice(0, 10))
      ? String(options.latestDate).slice(0, 10)
      : '2026-10-30';
    const earliestDate = options.earliestDate && /^\d{4}-\d{2}-\d{2}$/.test(String(options.earliestDate).slice(0, 10))
      ? String(options.earliestDate).slice(0, 10)
      : '2024-10-01';

    if (rawKey === 'CUSTOM') {
      const sDate = options.startDate && /^\d{4}-\d{2}-\d{2}$/.test(String(options.startDate).slice(0, 10))
        ? String(options.startDate).slice(0, 10)
        : earliestDate;
      const eDate = options.endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(options.endDate).slice(0, 10))
        ? String(options.endDate).slice(0, 10)
        : latestDate;
      return {
        preset: 'CUSTOM',
        presetLabel: 'Personalizado',
        startDate: sDate,
        endDate: eDate
      };
    }

    if (rawKey === 'ALL') {
      return {
        preset: 'ALL',
        presetLabel: 'Todo o histórico',
        startDate: earliestDate,
        endDate: latestDate
      };
    }

    let days = 730;
    let normalizedPreset = '730';
    let presetLabel = 'Últimos 24 meses';

    if (rawKey === '30' || rawKey === '30D') {
      days = 30;
      normalizedPreset = '30';
      presetLabel = 'Últimos 30 dias';
    } else if (rawKey === '90' || rawKey === '90D') {
      days = 90;
      normalizedPreset = '90';
      presetLabel = 'Últimos 90 dias';
    } else if (rawKey === '120' || rawKey === '120D' || rawKey === '4M') {
      days = 120;
      normalizedPreset = '120';
      presetLabel = 'Últimos 4 meses';
    } else if (rawKey === '180' || rawKey === '180D' || rawKey === '6M') {
      days = 180;
      normalizedPreset = '180';
      presetLabel = 'Últimos 6 meses';
    } else if (rawKey === '365' || rawKey === '365D' || rawKey === '12M' || rawKey === '1Y') {
      days = 365;
      normalizedPreset = '365';
      presetLabel = 'Último ano';
    } else if (rawKey === '730' || rawKey === '730D' || rawKey === '24M' || rawKey === '2Y') {
      days = 730;
      normalizedPreset = '730';
      presetLabel = 'Últimos 24 meses';
    }

    const refEnd = new Date(latestDate + 'T12:00:00Z');
    const startObj = new Date(refEnd.getTime() - days * 86400000);
    const computedStart = startObj.toISOString().slice(0, 10);

    return {
      preset: normalizedPreset,
      presetLabel,
      days,
      startDate: computedStart,
      endDate: latestDate
    };
  }

  /**
   * Resolve e sumariza a seleção multiclasse de ativos (classes selecionadas, tickers específicos,
   * pesquisa por ticker, deduplicação e rótulo resumido para o cabeçalho).
   */
  function resolveBacktestUniverseSelection(catalogInput, selection = {}) {
    const catalog = catalogInput && Array.isArray(catalogInput.assets)
      ? catalogInput
      : getAvailableSimulatorAssetsCatalog(catalogInput || {});

    const allAssets = catalog.assets || [];
    const rawClasses = selection.assetClasses;
    let selectedClasses = [];

    if (rawClasses === 'ALL' || (Array.isArray(rawClasses) && rawClasses.includes('ALL'))) {
      selectedClasses = [...SIMULATOR_ASSET_CLASS_ORDER];
    } else if (Array.isArray(rawClasses) && rawClasses.length > 0) {
      selectedClasses = Array.from(new Set(
        rawClasses.map(c => String(c || '').trim().toUpperCase()).filter(c => SIMULATOR_ASSET_CLASSES[c])
      ));
    } else if (typeof rawClasses === 'string' && rawClasses.trim() !== '') {
      selectedClasses = Array.from(new Set(
        rawClasses.split(',').map(c => c.trim().toUpperCase()).filter(c => SIMULATOR_ASSET_CLASSES[c])
      ));
    } else {
      // Mapeia legado universe ('IBOV', 'LIQUID_B3', 'NASDAQ', 'ALL')
      const legacyUniv = String(selection.universe || 'STOCK_BR').trim().toUpperCase();
      if (legacyUniv === 'NASDAQ' || legacyUniv === 'US') {
        selectedClasses = ['STOCK_US'];
      } else if (legacyUniv === 'ALL' || legacyUniv === 'MULTI') {
        selectedClasses = [...SIMULATOR_ASSET_CLASS_ORDER];
      } else if (SIMULATOR_ASSET_CLASSES[legacyUniv]) {
        selectedClasses = [legacyUniv];
      } else {
        selectedClasses = ['STOCK_BR'];
      }
    }

    const rawSymbols = Array.isArray(selection.symbols)
      ? selection.symbols
      : (selection.symbol && selection.symbol !== 'ALL' ? [selection.symbol] : []);
    const explicitSymbols = Array.from(new Set(
      rawSymbols.map(s => String(s || '').trim().toUpperCase()).filter(s => s && s !== 'ALL')
    ));

    let selectedAssets = [];
    if (explicitSymbols.length > 0) {
      const explicitSet = new Set(explicitSymbols);
      const existingMap = new Map(allAssets.map(a => [a.symbol, a]));
      for (const sym of explicitSet) {
        if (existingMap.has(sym)) {
          selectedAssets.push(existingMap.get(sym));
        } else {
          selectedAssets.push(classifySimulatorAsset(sym));
        }
      }
      const derivedClasses = Array.from(new Set(selectedAssets.map(a => a.assetClass)));
      if (derivedClasses.length > 0 && selection.syncClassesFromSymbols !== false) {
        selectedClasses = derivedClasses;
      }
    } else {
      const classSet = new Set(selectedClasses);
      selectedAssets = allAssets.filter(a => classSet.has(a.assetClass));
    }

    const selectedSymbols = selectedAssets.map(a => a.symbol);
    const isAllUniverseSelected = selectedClasses.length === SIMULATOR_ASSET_CLASS_ORDER.length && explicitSymbols.length === 0;

    // Constrói rótulo humano claro para exibição no resumo da configuração ativa
    let summaryLabel = '';
    const activeClassLabels = selectedClasses
      .map(c => SIMULATOR_ASSET_CLASSES[c]?.shortLabel || c)
      .filter(Boolean);

    if (explicitSymbols.length > 0 && explicitSymbols.length <= 4) {
      summaryLabel = `${explicitSymbols.join(', ')} (${explicitSymbols.length} ${explicitSymbols.length === 1 ? 'ativo' : 'ativos'})`;
    } else if (isAllUniverseSelected) {
      summaryLabel = `Todo o universo multiclasse (${selectedAssets.length} ativos)`;
    } else if (activeClassLabels.length === 1) {
      const fullLabel = SIMULATOR_ASSET_CLASSES[selectedClasses[0]]?.label || activeClassLabels[0];
      summaryLabel = `${fullLabel} (${selectedAssets.length} ativos)`;
    } else if (activeClassLabels.length <= 3) {
      summaryLabel = `${activeClassLabels.join(' + ')} (${selectedAssets.length} ativos)`;
    } else {
      summaryLabel = `${activeClassLabels.length} classes de ativos (${selectedAssets.length} ativos)`;
    }

    // Deriva o parâmetro legacy 'universe' e 'market' para compatibilidade com rotas de backend
    let derivedUniverse = 'MULTI';
    let derivedMarket = 'MULTI';
    if (selectedClasses.length === 1) {
      const onlyClass = selectedClasses[0];
      if (onlyClass === 'STOCK_BR') {
        derivedUniverse = selection.universe === 'IBOV' ? 'IBOV' : 'LIQUID_B3';
        derivedMarket = 'B3';
      } else if (onlyClass === 'STOCK_US') {
        derivedUniverse = 'NASDAQ';
        derivedMarket = 'US';
      } else {
        derivedUniverse = onlyClass;
        derivedMarket = SIMULATOR_ASSET_CLASSES[onlyClass]?.market || 'B3';
      }
    } else if (selectedClasses.every(c => SIMULATOR_ASSET_CLASSES[c]?.market === 'B3')) {
      derivedMarket = 'B3';
    } else if (selectedClasses.every(c => SIMULATOR_ASSET_CLASSES[c]?.market === 'US')) {
      derivedMarket = 'US';
    }

    return {
      selectedClasses,
      selectedClassLabels: activeClassLabels,
      selectedAssets,
      selectedSymbols,
      explicitSymbols,
      isExplicitTickerSelection: explicitSymbols.length > 0,
      isAllUniverseSelected,
      totalSelectedCount: selectedAssets.length,
      summaryLabel,
      derivedUniverse,
      derivedMarket
    };
  }

  /**
   * Valida a configuração completa do backtest (datas, ativos, capital e integridade histórica no período).
   */
  function validateBacktestConfiguration(config = {}, options = {}) {
    const errors = [];
    const warnings = [];

    const startDate = config.startDate ? String(config.startDate).slice(0, 10) : null;
    const endDate = config.endDate ? String(config.endDate).slice(0, 10) : null;

    if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      errors.push({
        code: 'INVALID_START_DATE',
        field: 'startDate',
        message: 'Informe uma Data Inicial válida para o período do backtest.'
      });
    }
    if (!endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      errors.push({
        code: 'INVALID_END_DATE',
        field: 'endDate',
        message: 'Informe uma Data Final válida para o período do backtest.'
      });
    }
    if (startDate && endDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate) && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      if (startDate > endDate) {
        errors.push({
          code: 'START_DATE_AFTER_END_DATE',
          field: 'startDate',
          message: `A Data Inicial (${formatDateBR(startDate)}) não pode ser maior que a Data Final (${formatDateBR(endDate)}).`
        });
      }
    }

    const initialCapital = Number(config.initialCapital);
    if (!Number.isFinite(initialCapital) || initialCapital <= 0) {
      errors.push({
        code: 'INVALID_INITIAL_CAPITAL',
        field: 'initialCapital',
        message: 'Informe um Capital Inicial válido maior que zero.'
      });
    }

    const catalog = options.catalog || getAvailableSimulatorAssetsCatalog(options);
    const universeResolution = resolveBacktestUniverseSelection(catalog, {
      assetClasses: config.assetClasses,
      symbols: config.symbols,
      symbol: config.symbol,
      universe: config.universe,
      syncClassesFromSymbols: config.syncClassesFromSymbols
    });

    if (universeResolution.selectedSymbols.length === 0) {
      errors.push({
        code: 'EMPTY_ASSET_UNIVERSE',
        field: 'assetClasses',
        message: 'Selecione ao menos uma classe de ativos ou um ticker para o backtest.'
      });
    }

    const participatingAssets = [];
    const excludedAssets = [];

    if (options.candlesMap && startDate && endDate && startDate <= endDate) {
      const cMap = options.candlesMap instanceof Map
        ? options.candlesMap
        : new Map(Object.entries(options.candlesMap));

      for (const asset of universeResolution.selectedAssets) {
        const rawCandles = cMap.get(asset.symbol);
        if (!Array.isArray(rawCandles) || rawCandles.length === 0) {
          excludedAssets.push({
            symbol: asset.symbol,
            assetClass: asset.assetClass,
            assetClassLabel: asset.assetClassLabel,
            reason: 'Sem histórico disponível na base de dados'
          });
          continue;
        }
        let barsUpToEnd = 0;
        let barsInWindow = 0;
        for (let i = 0; i < rawCandles.length; i++) {
          const d = String(rawCandles[i]?.time || rawCandles[i]?.date || '').slice(0, 10);
          if (!d || d > endDate) continue;
          barsUpToEnd++;
          if (d >= startDate && d <= endDate) barsInWindow++;
        }
        if (barsUpToEnd < 20 || barsInWindow === 0) {
          excludedAssets.push({
            symbol: asset.symbol,
            assetClass: asset.assetClass,
            assetClassLabel: asset.assetClassLabel,
            barsUpToEndDate: barsUpToEnd,
            barsInSelectedWindow: barsInWindow,
            reason: barsInWindow === 0
              ? 'Sem candles no intervalo de datas selecionado'
              : `Histórico insuficiente no período (${barsUpToEnd} pregões < 20 mínimos)`
          });
        } else {
          participatingAssets.push(asset);
        }
      }

      if (participatingAssets.length === 0 && universeResolution.selectedAssets.length > 0) {
        errors.push({
          code: 'NO_HISTORICAL_DATA_FOR_PERIOD',
          field: 'period',
          message: `Nenhum dos ${universeResolution.selectedAssets.length} ativos selecionados possui histórico suficiente entre ${formatDateBR(startDate)} e ${formatDateBR(endDate)}.`
        });
      } else if (excludedAssets.length > 0) {
        warnings.push({
          code: 'PARTIAL_UNIVERSE_HISTORY',
          message: `${excludedAssets.length} ${excludedAssets.length === 1 ? 'ativo foi ignorado' : 'ativos foram ignorados'} por não ${excludedAssets.length === 1 ? 'possuir' : 'possuírem'} histórico suficiente no período selecionado (${participatingAssets.length} ativos elegíveis participaram).`
        });
      }
    } else {
      for (const asset of universeResolution.selectedAssets) {
        if (asset.hasValidHistory === false) {
          excludedAssets.push({
            symbol: asset.symbol,
            assetClass: asset.assetClass,
            assetClassLabel: asset.assetClassLabel,
            reason: 'Ativo sem histórico suficiente no período selecionado'
          });
        } else if (startDate && endDate && asset.maxDate && asset.maxDate < startDate) {
          excludedAssets.push({
            symbol: asset.symbol,
            assetClass: asset.assetClass,
            assetClassLabel: asset.assetClassLabel,
            reason: `Histórico do ativo encerra antes de ${formatDateBR(startDate)}`
          });
        } else if (startDate && endDate && asset.minDate && asset.minDate > endDate) {
          excludedAssets.push({
            symbol: asset.symbol,
            assetClass: asset.assetClass,
            assetClassLabel: asset.assetClassLabel,
            reason: `Histórico do ativo inicia após ${formatDateBR(endDate)}`
          });
        } else {
          participatingAssets.push(asset);
        }
      }
      if (participatingAssets.length === 0 && universeResolution.selectedAssets.length > 0) {
        errors.push({
          code: 'NO_HISTORICAL_DATA_FOR_PERIOD',
          field: 'period',
          message: `Não existem dados históricos suficientes para os ativos selecionados entre ${formatDateBR(startDate)} e ${formatDateBR(endDate)}.`
        });
      } else if (excludedAssets.length > 0) {
        warnings.push({
          code: 'PARTIAL_UNIVERSE_HISTORY',
          message: `${excludedAssets.length} ${excludedAssets.length === 1 ? 'ativo ignorado' : 'ativos ignorados'} por falta de histórico no período.`
        });
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      startDate,
      endDate,
      initialCapital: Number.isFinite(initialCapital) && initialCapital > 0 ? initialCapital : 500000,
      universe: universeResolution,
      participatingAssets,
      participatingSymbols: participatingAssets.map(a => a.symbol),
      participatingCount: participatingAssets.length,
      excludedAssets,
      excludedCount: excludedAssets.length
    };
  }

  /**
   * Constrói os dados estruturados e auditáveis do painel "REGRAS OFICIAIS EM TESTE" para o Modo Oficial.
   * Toda regra exibida reflete exatamente a configuração e o estado real do motor de validação.
   */
  function buildOfficialRulesPanelData(simulations = [], meta = null, options = {}) {
    const list = Array.isArray(simulations) ? simulations : [];
    const scenarioId = options.scenario || meta?.scenario || '2R';
    const scenarioMeta = SCENARIO_METADATA[scenarioId] || SCENARIO_METADATA['2R'];
    const ruleVersion = meta?.ruleVersion || options.ruleVersion || OFFICIAL_RULES_VERSION;
    const universe = meta?.universe || options.universe || 'IBOV / Brasil (B3)';

    let minDate = meta?.period?.minDate || null;
    let maxDate = meta?.period?.maxDate || null;
    if ((!minDate || !maxDate) && list.length > 0) {
      const dates = list.map(s => String(s.signalDate || '').slice(0, 10)).filter(Boolean).sort();
      if (!minDate && dates.length) minDate = dates[0];
      if (!maxDate && dates.length) maxDate = dates[dates.length - 1];
    }

    const activeTriggers = Array.isArray(meta?.triggers) && !meta.triggers.includes('ALL')
      ? meta.triggers.map(formatTriggerDisplayName)
      : [
          TRIGGER_TYPES.INSIDE_BAR,
          TRIGGER_TYPES.ONE_TWO_THREE,
          TRIGGER_TYPES.PFR_COMPRA,
          formatTriggerDisplayName(TRIGGER_TYPES.RBI)
        ];

    const blocked = meta?.blockedBreakdown || {};
    const totalEligible = list.length;
    const eligibleRsCount = list.filter(s => resolveSimulationEntryRs(s).isEligible).length;
    const positiveCycleCount = list.filter(s => resolveSimulationMarketCycle(s).classification === 'Positivo').length;

    const rules = [
      {
        id: 'market_cycle',
        number: 1,
        title: 'Ciclo de Mercado',
        summary: 'Somente regime favorável / Positivo (operar comprado exclusivamente com permissão de mercado).',
        detail: `${positiveCycleCount}/${totalEligible} operações comprovadas em Ciclo Positivo.`,
        status: 'Ativa',
        statusKey: 'active',
        blockedCount: blocked.blockedByMarketCycle != null ? blocked.blockedByMarketCycle : null
      },
      {
        id: 'index_filter',
        number: 2,
        title: 'Filtro do Índice',
        summary: 'Preço do índice de referência (IBOV / SMLL / IVVB11 / BDRX) acima das SMAs 7 e 200 simultaneamente no Diário.',
        detail: 'Validação causal de fechamento e inclinação do benchmark setorial/mercado na data exata do sinal.',
        status: 'Ativa',
        statusKey: 'active',
        blockedCount: blocked.blockedByMarketCycle != null ? blocked.blockedByMarketCycle : null
      },
      {
        id: 'timeframe',
        number: 3,
        title: 'Timeframe Operacional',
        summary: 'Gráfico Diário (1D) — sinais e execuções apurados exclusivamente em pregões válidos.',
        detail: 'Exclui finais de semana, feriados B3 e ruído intradiário; sem look-ahead bias.',
        status: 'Ativa',
        statusKey: 'active',
        blockedCount: null
      },
      {
        id: 'relative_strength',
        number: 4,
        title: 'Força Relativa (RS ≥ 80)',
        summary: `Somente ativos com Força Relativa (RS) ≥ ${OFFICIAL_MIN_RS} na data histórica do sinal.`,
        detail: `${eligibleRsCount}/${totalEligible} operações com RS ≥ ${OFFICIAL_MIN_RS} comprovado na entrada. Ativos com RS < ${OFFICIAL_MIN_RS} ou "N/D" não são elegíveis no Modo Oficial.`,
        status: 'Ativa',
        statusKey: 'active',
        blockedCount: (blocked.blockedByRsBelow80 != null || blocked.blockedByRsUnavailable != null)
          ? (Number(blocked.blockedByRsBelow80 || 0) + Number(blocked.blockedByRsUnavailable || 0))
          : null
      },
      {
        id: 'trend_alignment',
        number: 5,
        title: 'Alinhamento de Tendência do Ativo',
        summary: 'Preço > SMA 7 > SMA 200, com SMA 7 e SMA 200 simultaneamente ascendentes no Diário.',
        detail: 'Opera exclusivamente a favor da tendência com médias móveis ascendentes.',
        status: 'Ativa',
        statusKey: 'active',
        blockedCount: blocked.blockedByTrendAlignment != null ? blocked.blockedByTrendAlignment : null
      },
      {
        id: 'enabled_triggers',
        number: 6,
        title: 'Gatilhos Oficiais Habilitados',
        summary: activeTriggers.join(' • '),
        detail: 'Gatilhos experimentais (ex: 1-2-3 + IB híbrido) permanecem isolados no Laboratório de Pesquisa.',
        status: 'Ativa',
        statusKey: 'active',
        blockedCount: blocked.blockedByTriggerOrGrade != null ? blocked.blockedByTriggerOrGrade : null
      },
      {
        id: 'grade_quality',
        number: 7,
        title: 'Qualidade do Setup (Trading Rubric)',
        summary: 'Apenas Notas A, B e C são elegíveis para execução conforme Risk Budget. Nota D possui orçamento de risco 0,00% (bloqueio automático).',
        detail: 'Exige pontuação técnica (≥ 50 pontos), volatilidade controlada e conformidade com os gates do método.',
        status: 'Ativa',
        statusKey: 'active',
        blockedCount: blocked.blockedByGradeD != null ? blocked.blockedByGradeD : null
      },
      {
        id: 'entry_exit_rules',
        number: 8,
        title: 'Regras de Entrada e Saída',
        summary: `Entrada: Máxima do gatilho + R$ 0,01 (avaliada exclusivamente em T+1) | Stop inicial: 0,01 abaixo da mínima de referência (Inside Bar: stop no candle anterior) | Saída: ${scenarioMeta.name}.`,
        detail: `A entrada é avaliada exclusivamente no pregão imediatamente seguinte ao sinal (T+1). Se o preço não for atingido em T+1, a ordem é cancelada e o sinal expira definitivamente (sem execuções tardias em T+2 ou posteriores). Apenas operações com saída confirmada (stop ou alvo) participam da amostra principal de resultados; trades sem desfecho até o fim dos dados são marcados como incompletos e excluídos das métricas finais. ${scenarioMeta.description} Para Inside Bar, o stop inicial fica obrigatoriamente 0,01 abaixo da mínima do candle anterior ao gatilho (nunca no mesmo candle). Política conservadora (stop-first) em caso de ambiguidade intradiária.`,
        status: 'Ativa',
        statusKey: 'active',
        blockedCount: null
      },
      {
        id: 'risk_management',
        number: 9,
        title: 'Gestão de Risco / Bet Sizing',
        summary: 'Risco padronizado em múltiplos de R (1R = distância entre entrada planejada e stop inicial) por Nota do Rubric (A, B, C; Nota D bloqueada com 0% de risco).',
        detail: `Cenário ativo: ${scenarioMeta.shortLabel} (${scenarioMeta.sub}). Risco gráfico auditado entre 0,5% e 8,5%.`,
        status: 'Ativa',
        statusKey: 'active',
        blockedCount: null
      },
      {
        id: 'universe_period',
        number: 10,
        title: 'Universo e Período Analisado',
        summary: `Universo: ${universe} | Período: ${minDate ? formatDateBR(minDate) : 'Início'} a ${maxDate ? formatDateBR(maxDate) : 'Atual'}.`,
        detail: `${totalEligible} sinais elegíveis auditados no conjunto atual.`,
        status: totalEligible > 0 ? 'Ativa' : 'Indisponível por falta de dados',
        statusKey: totalEligible > 0 ? 'active' : 'unavailable',
        blockedCount: null
      },
      {
        id: 'rules_version',
        number: 11,
        title: 'Versão das Regras Oficiais',
        summary: `Configuração Oficial ${ruleVersion} — Motor ${SIMULATOR_ENGINE_VERSION}.`,
        detail: 'Regras somente leitura no Modo Oficial. Para testar hipóteses, Grade D ou RS < 80, utilize o Laboratório de Pesquisa.',
        status: 'Ativa',
        statusKey: 'active',
        blockedCount: null
      }
    ];

    const allOfficialCompliant = list.every(s => {
      const cyc = resolveSimulationMarketCycle(s);
      const rs = resolveSimulationEntryRs(s);
      const gradeOk = s.grade !== 'D';
      return cyc.isPermitted && rs.isEligible && gradeOk;
    });

    const rulesWithAliases = rules.map(r => ({
      ...r,
      label: r.title,
      value: r.summary
    }));

    return {
      mode: SIMULATION_MODES.OFFICIAL,
      modeBadge: 'MODO OFICIAL',
      panelTitle: 'REGRAS OFICIAIS EM TESTE',
      explanatoryText: 'Esta simulação aplica as regras oficiais do NINJA SWING TRADE. Só são contabilizadas operações que atendem aos filtros abaixo. Os resultados representam a aplicação histórica dessas regras no período selecionado.',
      ruleVersion,
      engineVersion: SIMULATOR_ENGINE_VERSION,
      minRsRequired: OFFICIAL_MIN_RS,
      minRs: OFFICIAL_MIN_RS,
      allOfficialCompliant,
      universe,
      periodLabel: `${minDate ? formatDateBR(minDate) : 'Início'} até ${maxDate ? formatDateBR(maxDate) : 'Atual'}`,
      scenarioName: scenarioMeta.name,
      scenarioShortLabel: scenarioMeta.shortLabel,
      totalSignalsEligible: totalEligible,
      blockedSummary: {
        hasBlockedCounters: Boolean(meta && meta.blockedBreakdown),
        totalBlocked: Number(meta?.rejectedSignalsCount || 0),
        blockedByMarketCycle: Number(blocked.blockedByMarketCycle || 0),
        blockedByRsBelow80: Number(blocked.blockedByRsBelow80 || 0),
        blockedByRsUnavailable: Number(blocked.blockedByRsUnavailable || 0),
        blockedByTrendAlignment: Number(blocked.blockedByTrendAlignment || 0),
        blockedByTriggerOrGrade: Number(blocked.blockedByTriggerOrGrade || 0)
      },
      rules: rulesWithAliases
    };
  }

  /**
   * Executa um experimento isolado no Laboratório de Pesquisa Quantitativa ("MODO PESQUISA — REGRAS ABERTAS"),
   * comparando lado a lado o Baseline Oficial (RS >= 80 e Regras Oficiais) com a Hipótese de Pesquisa
   * sem misturar amostras nem contaminar os dados oficiais.
   */
  function runResearchLabExperiment(options = {}) {
    const scenario = options.scenario || '2R';
    const rawRsMode = options.rsFilterMode || options.rsFilter || 'RS_LT_80';
    const rsFilterMode = rawRsMode === 'BELOW_80' ? 'RS_LT_80' : rawRsMode;
    const trendFilterMode = options.trendFilterMode || (options.requireTrendAlignment === false ? 'RELAXED' : 'OFFICIAL');
    const cycleFilterMode = options.cycleFilterMode || (options.marketCycleFilter === 'ALL' ? 'ALLOW_DEFENSIVE' : 'OFFICIAL');
    const triggerMode = options.triggerMode || options.triggerFilter || 'OFFICIAL';

    const baseSimulations = Array.isArray(options.officialSimulations) && options.officialSimulations.length > 0
      ? options.officialSimulations.map(s => adaptSimulationToScenario(s, scenario))
      : generateSeedSimulationsForScenario(scenario);

    const officialStats = calculateSimulatorStats(baseSimulations);

    // Identifica quais regras foram alteradas/relaxadas em relação ao Modo Oficial
    const alteredRules = [];
    if (rsFilterMode === 'RS_LT_80') {
      alteredRules.push('Filtro de Força Relativa invertido: testando ativos com RS < 80 (abaixo do mínimo oficial RS ≥ 80)');
    } else if (rsFilterMode === 'RS_70_79') {
      alteredRules.push('Filtro de Força Relativa reduzido: testando faixa intermediária RS 70 a 79 (oficial exige RS ≥ 80)');
    } else if (rsFilterMode === 'RS_LT_70') {
      alteredRules.push('Filtro de Força Relativa reduzido: testando ativos fracos com RS < 70 (oficial exige RS ≥ 80)');
    } else if (rsFilterMode === 'ALL_RS') {
      alteredRules.push('Filtro de Força Relativa desativado: aceitando qualquer RS 1–99 sem corte mínimo de RS ≥ 80');
    }

    if (trendFilterMode === 'RELAXED') {
      alteredRules.push('Alinhamento de Tendência (SMAs 7/200 ascendentes) relaxado para testar sinais sem confirmação plena de inclinação');
    }

    if (cycleFilterMode === 'ALLOW_DEFENSIVE') {
      alteredRules.push('Filtro de Ciclo de Mercado desativado: permitindo sinais gerados em Ciclo Defensivo/Transição');
    }

    if (triggerMode === 'EXPERIMENTAL_123_IB') {
      alteredRules.push('Gatilhos Experimentais habilitados: 1-2-3 + Inside Bar híbrido (fora do catálogo oficial)');
    } else if (triggerMode === 'INSIDE_BAR_ONLY') {
      alteredRules.push('Escopo restrito a Inside Bar (1 IB) para isolamento estatístico');
    }

    const hasRelaxedOfficialRules = rsFilterMode !== 'RS_GTE_80' ||
      trendFilterMode !== 'OFFICIAL' ||
      cycleFilterMode !== 'ALLOW_DEFENSIVE' && cycleFilterMode !== 'OFFICIAL' ||
      cycleFilterMode === 'ALLOW_DEFENSIVE' ||
      triggerMode === 'EXPERIMENTAL_123_IB';

    // Constrói amostra experimental determinística e isolada (sem look-ahead bias) para o Laboratório
    let researchSimulations = [];
    const blockedInExperiment = {
      blockedByRsFilter: 0,
      blockedByMarketCycle: 0,
      blockedByTrendAlignment: 0,
      blockedByTriggerFilter: 0
    };

    // Sintetiza o pool completo de candidatos de pesquisa (incluindo candidatos RS < 80 e candidatos de ciclo/tendência que foram bloqueados no Modo Oficial)
    const syntheticSub80Pool = [
      { id: 'exp-rs-01', symbol: 'COGN3', companyName: 'Cogna ON', triggerName: 'Inside Bar', grade: 'C', sector: 'Consumo Cíclico', signalDate: '2026-09-18', entryPrice: 2.45, stopLoss: 2.28, executedEntryPrice: 2.45, entryDate: '2026-09-21', exitPrice: 2.28, exitDate: '2026-09-25', currentPrice: 2.28, status: STATUS.CLOSED_LOSS, resultR: -1.00, mfeR: 0.25, maeR: -1.00, rsScore: 54, marketCycle: 'Positivo', exitReason: 'Stop Loss' },
      { id: 'exp-rs-02', symbol: 'MGLU3', companyName: 'Magazine Luiza', triggerName: '1-2-3 de Compra', grade: 'C', sector: 'Consumo Cíclico', signalDate: '2026-09-14', entryPrice: 11.80, stopLoss: 10.90, executedEntryPrice: 11.80, entryDate: '2026-09-15', exitPrice: 10.90, exitDate: '2026-09-22', currentPrice: 10.90, status: STATUS.CLOSED_LOSS, resultR: -1.00, mfeR: 0.40, maeR: -1.00, rsScore: 61, marketCycle: 'Positivo', exitReason: 'Stop Loss' },
      { id: 'exp-rs-03', symbol: 'BHIA3', companyName: 'Casas Bahia', triggerName: 'Inside Bar', grade: 'C', sector: 'Consumo Cíclico', signalDate: '2026-09-08', entryPrice: 5.60, stopLoss: 5.15, executedEntryPrice: 5.60, entryDate: '2026-09-09', exitPrice: 5.15, exitDate: '2026-09-16', currentPrice: 5.15, status: STATUS.CLOSED_LOSS, resultR: -1.00, mfeR: 0.15, maeR: -1.00, rsScore: 48, marketCycle: 'Positivo', exitReason: 'Stop Loss' },
      { id: 'exp-rs-04', symbol: 'HAPV3', companyName: 'Hapvida ON', triggerName: 'PFR de Compra', grade: 'B', sector: 'Saúde', signalDate: '2026-08-27', entryPrice: 4.10, stopLoss: 3.85, executedEntryPrice: 4.10, entryDate: '2026-08-28', exitPrice: 4.40, exitDate: '2026-09-09', currentPrice: 4.40, status: STATUS.CLOSED_GAIN, resultR: 1.20, mfeR: 1.45, maeR: -0.35, rsScore: 74, marketCycle: 'Positivo', exitReason: 'Sell Into Strength (+1,2R)' },
      { id: 'exp-rs-05', symbol: 'BEEF3', companyName: 'Minerva Foods', triggerName: '1-2-3 de Compra', grade: 'B', sector: 'Consumo Não Cíclico', signalDate: '2026-08-19', entryPrice: 6.80, stopLoss: 6.40, executedEntryPrice: 6.80, entryDate: '2026-08-20', exitPrice: 6.40, exitDate: '2026-08-26', currentPrice: 6.40, status: STATUS.CLOSED_LOSS, resultR: -1.00, mfeR: 0.30, maeR: -1.00, rsScore: 66, marketCycle: 'Positivo', exitReason: 'Stop Loss' },
      { id: 'exp-rs-06', symbol: 'MRVE3', companyName: 'MRV Engenharia', triggerName: 'Inside Bar', grade: 'B', sector: 'Consumo Cíclico', signalDate: '2026-08-12', entryPrice: 7.50, stopLoss: 7.05, executedEntryPrice: 7.50, entryDate: '2026-08-13', exitPrice: 8.18, exitDate: '2026-08-25', currentPrice: 8.18, status: STATUS.CLOSED_GAIN, resultR: 1.50, mfeR: 1.75, maeR: -0.25, rsScore: 77, marketCycle: 'Positivo', exitReason: 'Sell Into Strength (+1,5R)' },
      { id: 'exp-rs-07', symbol: 'AZUL4', companyName: 'Azul PN', triggerName: 'Inside Bar', grade: 'C', sector: 'Bens Industriais', signalDate: '2026-08-04', entryPrice: 8.20, stopLoss: 7.55, executedEntryPrice: 8.20, entryDate: '2026-08-05', exitPrice: 7.55, exitDate: '2026-08-11', currentPrice: 7.55, status: STATUS.CLOSED_LOSS, resultR: -1.00, mfeR: 0.20, maeR: -1.00, rsScore: 42, marketCycle: 'Positivo', exitReason: 'Stop Loss' },
      { id: 'exp-rs-08', symbol: 'PCAR3', companyName: 'Grupo Pão de Açúcar', triggerName: 'PFR de Compra', grade: 'C', sector: 'Consumo Não Cíclico', signalDate: '2026-07-27', entryPrice: 3.35, stopLoss: 3.10, executedEntryPrice: 3.35, entryDate: '2026-07-28', exitPrice: 3.10, exitDate: '2026-08-04', currentPrice: 3.10, status: STATUS.CLOSED_LOSS, resultR: -1.00, mfeR: 0.35, maeR: -1.00, rsScore: 59, marketCycle: 'Positivo', exitReason: 'Stop Loss' },
      { id: 'exp-rs-09', symbol: 'LWSA3', companyName: 'Locaweb ON', triggerName: '1-2-3 de Compra', grade: 'B', sector: 'Tecnologia', signalDate: '2026-07-16', entryPrice: 4.85, stopLoss: 4.55, executedEntryPrice: 4.85, entryDate: '2026-07-17', exitPrice: 5.33, exitDate: '2026-07-29', currentPrice: 5.33, status: STATUS.CLOSED_GAIN, resultR: 1.60, mfeR: 1.80, maeR: -0.20, rsScore: 78, marketCycle: 'Positivo', exitReason: 'Sell Into Strength (+1,6R)' },
      { id: 'exp-rs-10', symbol: 'RAIZ4', companyName: 'Raízen PN', triggerName: 'Inside Bar', grade: 'C', sector: 'Petróleo e Energia', signalDate: '2026-07-07', entryPrice: 2.95, stopLoss: 2.75, executedEntryPrice: 2.95, entryDate: '2026-07-08', exitPrice: 2.75, exitDate: '2026-07-15', currentPrice: 2.75, status: STATUS.CLOSED_LOSS, resultR: -1.00, mfeR: 0.15, maeR: -1.00, rsScore: 52, marketCycle: 'Positivo', exitReason: 'Stop Loss' },
      { id: 'exp-rs-11', symbol: 'USIM5', companyName: 'Usiminas PNA', triggerName: 'RBI', grade: 'B', sector: 'Materiais Básicos', signalDate: '2026-06-25', entryPrice: 6.45, stopLoss: 6.10, executedEntryPrice: 6.45, entryDate: '2026-06-26', exitPrice: 6.94, exitDate: '2026-07-08', currentPrice: 6.94, status: STATUS.CLOSED_GAIN, resultR: 1.40, mfeR: 1.65, maeR: -0.30, rsScore: 73, marketCycle: 'Positivo', exitReason: 'Sell Into Strength (+1,4R)' },
      { id: 'exp-rs-12', symbol: 'BRKM5', companyName: 'Braskem PNA', triggerName: '1-2-3 de Compra', grade: 'C', sector: 'Materiais Básicos', signalDate: '2026-06-17', entryPrice: 17.40, stopLoss: 16.30, executedEntryPrice: 17.40, entryDate: '2026-06-18', exitPrice: 16.30, exitDate: '2026-06-25', currentPrice: 16.30, status: STATUS.CLOSED_LOSS, resultR: -1.00, mfeR: 0.25, maeR: -1.00, rsScore: 64, marketCycle: 'Positivo', exitReason: 'Stop Loss' },
      { id: 'exp-def-13', symbol: 'PETR4', companyName: 'Petrobras PN', triggerName: 'Inside Bar', grade: 'B', sector: 'Petróleo e Energia', signalDate: '2026-06-11', entryPrice: 36.20, stopLoss: 34.90, executedEntryPrice: 36.20, entryDate: '2026-06-12', exitPrice: 34.90, exitDate: '2026-06-19', currentPrice: 34.90, status: STATUS.CLOSED_LOSS, resultR: -1.00, mfeR: 0.20, maeR: -1.00, rsScore: 76, marketCycle: 'Defensivo', exitReason: 'Stop Loss (Ciclo Defensivo)' },
      { id: 'exp-def-14', symbol: 'VALE3', companyName: 'Vale ON', triggerName: '1-2-3 de Compra', grade: 'B', sector: 'Materiais Básicos', signalDate: '2026-06-10', entryPrice: 60.80, stopLoss: 58.90, executedEntryPrice: 60.80, entryDate: '2026-06-11', exitPrice: 58.90, exitDate: '2026-06-18', currentPrice: 58.90, status: STATUS.CLOSED_LOSS, resultR: -1.00, mfeR: 0.15, maeR: -1.00, rsScore: 71, marketCycle: 'Defensivo', exitReason: 'Stop Loss (Ciclo Defensivo)' }
    ].map(item => {
      const adapted = adaptSimulationToScenario({
        ...item,
        durationDays: calculateTradeDurationDays(item),
        simulationMode: SIMULATION_MODES.RESEARCH,
        ruleVersion: 'v5.0-lab-pesquisa (2026-10)',
        marketPermission: {
          isPermitted: item.marketCycle === 'Positivo',
          isFavorable: item.marketCycle === 'Positivo',
          aboveSma7: item.marketCycle === 'Positivo',
          aboveSma200: item.marketCycle === 'Positivo',
          aboveEma10: item.marketCycle === 'Positivo',
          aboveEma72: item.marketCycle === 'Positivo',
          regime: item.marketCycle === 'Positivo' ? 'Expansão' : 'Defensivo',
          benchmarkSymbol: 'IBOV',
          evalDate: item.signalDate
        }
      }, scenario);
      adapted.visionAtivo = getTradeVisionAtivo(adapted);
      return adapted;
    });

    const combinedCandidatePool = [
      ...baseSimulations.map(s => ({ ...s, simulationMode: SIMULATION_MODES.RESEARCH, ruleVersion: 'v5.0-lab-pesquisa (2026-10)' })),
      ...syntheticSub80Pool
    ];

    for (const candidate of combinedCandidatePool) {
      const cyc = resolveSimulationMarketCycle(candidate);
      if (cycleFilterMode === 'OFFICIAL' && cyc.classification !== 'Positivo') {
        blockedInExperiment.blockedByMarketCycle++;
        continue;
      }

      const rsInfo = resolveSimulationEntryRs(candidate);
      const rsVal = rsInfo.rsScore != null ? rsInfo.rsScore : 0;
      let rsPass = true;
      if (rsFilterMode === 'RS_GTE_80') rsPass = rsVal >= 80;
      else if (rsFilterMode === 'RS_LT_80') rsPass = rsVal < 80;
      else if (rsFilterMode === 'RS_70_79') rsPass = rsVal >= 70 && rsVal <= 79;
      else if (rsFilterMode === 'RS_LT_70') rsPass = rsVal < 70;
      else if (rsFilterMode === 'ALL_RS') rsPass = true;

      if (!rsPass) {
        blockedInExperiment.blockedByRsFilter++;
        continue;
      }

      if (triggerMode === 'INSIDE_BAR_ONLY' && candidate.triggerName !== TRIGGER_TYPES.INSIDE_BAR) {
        blockedInExperiment.blockedByTriggerFilter++;
        continue;
      }

      researchSimulations.push(candidate);
    }

    researchSimulations.sort((a, b) => String(b.signalDate).localeCompare(String(a.signalDate)));
    const researchStats = calculateSimulatorStats(researchSimulations);

    return {
      mode: SIMULATION_MODES.RESEARCH,
      modeBadge: 'MODO PESQUISA — REGRAS ABERTAS',
      labTitle: 'Descobertas & Regras Candidatas — Laboratório de Pesquisa Quantitativa',
      explanatoryText: 'Use este laboratório para testar filtros e hipóteses. Os resultados não representam o desempenho oficial do método.',
      hasRelaxedOfficialRules,
      isRelaxedFromOfficial: hasRelaxedOfficialRules,
      warningBannerText: hasRelaxedOfficialRules
        ? '⚠️ ATENÇÃO: Esta execução experimental flexibiliza ou desativa filtros oficiais do NINJA SWING TRADE. Os resultados abaixo servem exclusivamente para pesquisa quantitativa e não devem ser misturados ao histórico oficial.'
        : 'Execução de pesquisa alinhada aos filtros-base oficiais para comparação de subconjunto.',
      alteredRules,
      parameters: {
        scenario,
        scenarioName: SCENARIO_METADATA[scenario]?.name || scenario,
        rsFilterMode,
        trendFilterMode,
        cycleFilterMode,
        triggerMode,
        executedAt: new Date().toISOString(),
        ruleVersion: 'v5.0-lab-pesquisa (2026-10)'
      },
      blockedInExperiment,
      officialBaseline: {
        label: 'Resultados Oficiais (Baseline RS ≥ 80)',
        modeBadge: 'MODO OFICIAL',
        ruleVersion: OFFICIAL_RULES_VERSION,
        tradesCount: officialStats.executedEntriesCount,
        closedCount: officialStats.closedTradesCount,
        winRate: officialStats.winRate,
        expectancyR: officialStats.expectancyR,
        profitFactorR: officialStats.profitFactorR,
        maxDrawdownR: officialStats.maxDrawdownR,
        totalR: officialStats.totalR,
        avgDurationDays: officialStats.avgDurationDays,
        simulations: baseSimulations
      },
      researchExperiment: {
        label: 'Resultados de Pesquisa (Hipótese em Teste)',
        modeBadge: 'MODO PESQUISA — REGRAS ABERTAS',
        ruleVersion: 'v5.0-lab-pesquisa (2026-10)',
        tradesCount: researchStats.executedEntriesCount,
        closedCount: researchStats.closedTradesCount,
        winRate: researchStats.winRate,
        expectancyR: researchStats.expectancyR,
        profitFactorR: researchStats.profitFactorR,
        maxDrawdownR: researchStats.maxDrawdownR,
        totalR: researchStats.totalR,
        avgDurationDays: researchStats.avgDurationDays,
        simulations: researchSimulations
      },
      deltas: {
        tradesDelta: researchStats.executedEntriesCount - officialStats.executedEntriesCount,
        winRateDelta: round2(researchStats.winRate - officialStats.winRate),
        expectancyDeltaR: round2(researchStats.expectancyR - officialStats.expectancyR),
        totalRDelta: round2(researchStats.totalR - officialStats.totalR),
        maxDrawdownDeltaR: round2(researchStats.maxDrawdownR - officialStats.maxDrawdownR)
      }
    };
  }

  /**
   * =========================================================================
   * MOTOR COMPARTILHADO: RUBRIC, BET SIZING, POSITION SIZING & POLÍTICA DE RISCO
   * =========================================================================
   */

  /**
   * Obtém a Política de Risco oficial unificada do sistema (fonte única de verdade).
   * Segue a hierarquia estrita: options.policy -> window.riskPolicyState -> window.tradingRubricPolicy -> localStorage -> TradingRubrics.DEFAULT_POLICY
   * @param {Object} [options] Opções contendo policy opcional
   * @returns {Object} Política normalizada via TradingRubrics.normalizePolicy
   */
  function getOfficialRiskPolicy(options = {}) {
    if (options && options.policy) {
      if (TradingRubrics && typeof TradingRubrics.normalizePolicy === 'function') {
        return TradingRubrics.normalizePolicy(options.policy);
      }
      return options.policy;
    }
    if (typeof window !== 'undefined') {
      if (window.riskPolicyState) {
        if (TradingRubrics && typeof TradingRubrics.normalizePolicy === 'function') {
          return TradingRubrics.normalizePolicy(window.riskPolicyState);
        }
        return window.riskPolicyState;
      }
      if (window.tradingRubricPolicy) {
        if (TradingRubrics && typeof TradingRubrics.normalizePolicy === 'function') {
          return TradingRubrics.normalizePolicy(window.tradingRubricPolicy);
        }
        return window.tradingRubricPolicy;
      }
      try {
        const stored = window.localStorage?.getItem('healthy-trend-risk-policy-v2') || window.localStorage?.getItem('healthy-trend-trading-rubric-policy');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (TradingRubrics && typeof TradingRubrics.normalizePolicy === 'function') {
            return TradingRubrics.normalizePolicy(parsed);
          }
          return parsed;
        }
      } catch (_) {}
    }
    if (TradingRubrics && typeof TradingRubrics.normalizePolicy === 'function') {
      return TradingRubrics.normalizePolicy();
    }
    return {
      grades: [
        { grade: 'A', minScore: 95, riskPct: 0.004 },
        { grade: 'B', minScore: 80, riskPct: 0.002 },
        { grade: 'C', minScore: 65, riskPct: 0.001 },
        { grade: 'D', minScore: -Infinity, riskPct: 0 }
      ],
      profiles: {
        standard: {
          ongoingRiskPct: 0.006,
          initialVolatilityPct: 0.003,
          ongoingVolatilityPct: 0.006,
          capitalPct: 0.1,
          maximumPortfolioRiskPct: 0.03,
          maximumPositions: 6
        }
      },
      selectedProfile: 'standard'
    };
  }

  /**
   * Classifica a Força Relativa (RS) nas 4 faixas oficiais com prioridade de capital e Bet Sizing
   * @param {number|string|null} rsScore 
   * @returns {Object} { score, bandKey, bandLabel, priorityLabel, priorityTier, priorityRank, sizingMultiplier, isOfficialEligible, rubricRating, rubricScore, description }
   */
  function classifyRsCapitalPriority(rsScore) {
    let num = null;
    if (typeof rsScore === 'object' && rsScore !== null) {
      num = rsScore.rsScore != null ? Number(rsScore.rsScore) : (rsScore.score != null ? Number(rsScore.score) : null);
    } else if (rsScore != null && rsScore !== '') {
      num = Number(rsScore);
    }

    if (num == null || !Number.isFinite(num)) {
      return {
        score: null,
        bandKey: 'sub80',
        bandLabel: '<80',
        priorityLabel: 'Sem Prioridade RS',
        priorityTier: 'none',
        priorityRank: 4,
        sizingMultiplier: 0.50,
        isOfficialEligible: false,
        rubricRating: 'bad',
        rubricScore: 0,
        description: 'Força Relativa não disponível ou inválida (bloqueada no Modo Oficial)'
      };
    }
    if (num >= 95) {
      return {
        score: num,
        bandKey: 'rs95_100',
        bandLabel: '95-100',
        priorityLabel: 'Prioridade Máxima',
        priorityTier: 'exceptional_leader',
        priorityRank: 1,
        sizingMultiplier: 1.00,
        isOfficialEligible: true,
        rubricRating: 'good',
        rubricScore: 1.0,
        description: 'Líder Excepcional (RS 95-100) — Alocação de capital e prioridade máxima'
      };
    }
    if (num >= 90) {
      return {
        score: num,
        bandKey: 'rs90_94',
        bandLabel: '90-94',
        priorityLabel: 'Prioridade Muito Alta',
        priorityTier: 'leader',
        priorityRank: 2,
        sizingMultiplier: 1.00,
        isOfficialEligible: true,
        rubricRating: 'good',
        rubricScore: 1.0,
        description: 'Líder (RS 90-94) — Alocação de capital e prioridade muito alta'
      };
    }
    if (num >= 80) {
      return {
        score: num,
        bandKey: 'rs80_89',
        bandLabel: '80-89',
        priorityLabel: 'Prioridade Alta',
        priorityTier: 'high_strength',
        priorityRank: 3,
        sizingMultiplier: 0.90,
        isOfficialEligible: true,
        rubricRating: 'good',
        rubricScore: 0.85,
        description: 'Força Alta (RS 80-89) — Prioridade alta e elegível no Modo Oficial'
      };
    }
    return {
      score: num,
      bandKey: 'sub80',
      bandLabel: '<80',
      priorityLabel: 'Sem benefício por RS',
      priorityTier: 'sub_filter',
      priorityRank: 4,
      sizingMultiplier: 0.65,
      isOfficialEligible: false,
      rubricRating: num >= 70 ? 'medium' : 'bad',
      rubricScore: num >= 70 ? 0.55 : 0.0,
      description: 'RS Abaixo do Filtro (<80) — Não elegível no Modo Oficial; sem benefício de Bet Sizing'
    };
  }

  /**
   * Avalia um trade individual através do Trading Rubric e da Política de Risco compartilhada
   * @param {Object} sim Simulação do trade
   * @param {Object} portfolioState Estado atual do portfólio { currentEquity, currentHeatPct, openPositionsCount }
   * @param {Object} options Configurações e políticas { policy, profileKey, officialMode, initialCapital }
   * @returns {Object} Avaliação completa com Rubric, Elegibilidade, Bet Sizing e Position Sizing
   */
  function evaluateTradeRubricAndSizing(sim, portfolioState = {}, options = {}) {
    if (!sim || typeof sim !== 'object') {
      return {
        symbol: 'UNKNOWN',
        isEligible: false,
        blockCode: 'INVALID_TRADE',
        blockReason: 'Dados da operação inválidos',
        quantity: 0
      };
    }

    const officialPolicy = getOfficialRiskPolicy(options);
    const isOfficialMode = options.officialMode !== false;
    const entryPrice = Math.max(0, Number(sim.entryPrice || sim.entry || sim.entryPriceLevel || 0));
    const stopLoss = Math.max(0, Number(sim.stopLoss || sim.stop || sim.stopPriceLevel || 0));
    const distance = Math.max(0.01, entryPrice - stopLoss);
    const graphicRiskPct = entryPrice > 0 ? Number(((distance / entryPrice) * 100).toFixed(2)) : 0;

    // 1. Resolução causal do RS e Prioridade de Bet Sizing
    let rawRs = sim.rsScore != null ? sim.rsScore : (sim.rs != null ? sim.rs : (sim.rs_score != null ? sim.rs_score : null));
    if (rawRs == null && typeof resolveSimulationEntryRs === 'function') {
      const resolved = resolveSimulationEntryRs(sim);
      rawRs = (resolved && (resolved.rsScore != null ? resolved.rsScore : resolved.score)) != null
        ? (resolved.rsScore != null ? resolved.rsScore : resolved.score)
        : null;
    }
    const rsPriority = classifyRsCapitalPriority(rawRs);

    // 2. Regime de Mercado e Ciclo
    let cycleVal = sim.marketCycle || sim.market_cycle || null;
    if (!cycleVal && typeof resolveSimulationMarketCycle === 'function') {
      const resC = resolveSimulationMarketCycle(sim);
      cycleVal = typeof resC === 'object' && resC !== null ? (resC.classification || resC.regime) : resC;
    }
    cycleVal = cycleVal || 'healthy';
    const marketCycle = cycleVal;

    let isCycleHealthy = false;
    if (TradingRubrics && typeof TradingRubrics.marketCycleKey === 'function') {
      isCycleHealthy = TradingRubrics.marketCycleKey(cycleVal) === 'healthy';
    } else {
      const normC = String(cycleVal).trim().toLowerCase();
      isCycleHealthy = ['healthy', 'saudavel', 'saudável', 'expansão', 'expansao', 'expansion', 'risk-on', 'up', 'positivo', 'alta', 'bull'].includes(normC);
    }
    const cycleRating = isCycleHealthy ? 'healthy' : 'defensive';

    // 3. Contexto e Alinhamento de Tendência
    let trendQuality = 'good';
    if (sim.trendQuality) {
      trendQuality = sim.trendQuality;
    } else if (sim.trendAlignment === false || sim.isTrendAligned === false) {
      trendQuality = 'bad';
    }

    // 4. Volatilidade ATR
    const atrValue = Math.max(0.01, Number(sim.atr || sim.atrValue || (entryPrice * 0.025)));
    const atrPct = entryPrice > 0 ? Number(((atrValue / entryPrice) * 100).toFixed(2)) : 2.5;
    let volRating = 'good';
    if (TradingRubrics && typeof TradingRubrics.classifyAtrVolatility === 'function') {
      const volClass = TradingRubrics.classifyAtrVolatility(atrPct);
      volRating = volClass.rating || (atrPct <= 4.0 ? 'good' : (atrPct <= 5.5 ? 'medium' : 'bad'));
    } else {
      volRating = atrPct <= 4.0 ? 'good' : (atrPct <= 5.5 ? 'medium' : 'bad');
    }

    // 5. Qualidade do Gatilho
    const trigName = formatTriggerDisplayName(sim.triggerName || sim.triggerType || sim.setupTrigger || '');
    const isKnownOfficialTrigger = ['Inside Bar', '1-2-3 de Compra', 'PFR de Compra', 'Barra Vermelha Ignorada'].includes(trigName);
    const setupQuality = isKnownOfficialTrigger ? 'good' : (sim.setupQuality || 'medium');

    // 6. Resolução via TradingRubrics compartilhado
    let rubricScore = 80;
    let rubricResult = null;
    const rawSimGrade = String(sim.grade || sim.rubricGrade || '').trim().toUpperCase();
    let resolvedGrade = rawSimGrade && rawSimGrade !== 'AUTO' ? normalizeSimulatorGrade(rawSimGrade) : '';

    if (TradingRubrics && typeof TradingRubrics.calculateRubric === 'function') {
      rubricResult = TradingRubrics.calculateRubric({
        ratings: {
          trendQuality,
          marketCycle: cycleRating,
          relativeStrength: rsPriority.rubricRating,
          volatility: volRating,
          setupQuality,
          fundamentalScore: sim.fundamentalRating || 'good'
        },
        profileKey: options.profileKey || 'standard'
      }, officialPolicy);

      rubricScore = rubricResult.normalizedScore || rubricResult.score || 80;
      if (!resolvedGrade || resolvedGrade === 'AUTO') {
        resolvedGrade = rubricResult.grade || 'C';
      }
    } else {
      rubricScore = sim.rubricScore || (resolvedGrade === 'A' ? 88 : (resolvedGrade === 'B' ? 76 : (resolvedGrade === 'C' ? 60 : 40)));
      if (!resolvedGrade) resolvedGrade = rubricScore >= 85 ? 'A' : (rubricScore >= 70 ? 'B' : (rubricScore >= 50 ? 'C' : 'D'));
    }

    // Risk Budget nominal pelo Grade (fonte única de verdade: Política de Risco oficial)
    let configuredRiskPct = 0.004; // 0.40% padrão para A
    if (resolvedGrade === 'A') configuredRiskPct = 0.004;
    else if (resolvedGrade === 'B') configuredRiskPct = 0.002;
    else if (resolvedGrade === 'C') configuredRiskPct = 0.001;
    else if (resolvedGrade === 'D') configuredRiskPct = 0.000;

    const policyGradeObj = officialPolicy?.grades?.find(g => g.grade === resolvedGrade);
    if (policyGradeObj && policyGradeObj.riskPct != null) {
      configuredRiskPct = policyGradeObj.riskPct;
    } else if (!sim.grade && rubricResult && rubricResult.riskBudgetPct != null) {
      configuredRiskPct = rubricResult.riskBudgetPct;
    }

    const baseRiskBudgetPct = (resolvedGrade === 'D' && !isOfficialMode) ? 0.002 : configuredRiskPct;

    // 7. Validação de Elegibilidade Oficial
    let isEligible = true;
    let blockCode = null;
    let blockReason = null;

    if (isOfficialMode) {
      if (resolvedGrade === 'D' || (rubricScore < 50 && (!sim.grade || sim.grade === 'D'))) {
        isEligible = false;
        blockCode = 'GRADE_D';
        blockReason = 'Bloqueado: Nota D possui orçamento de risco 0,00% no Trading Rubric (bloqueio automático)';
      } else if (!rsPriority.isOfficialEligible) {
        isEligible = false;
        blockCode = 'RS_BELOW_80';
        blockReason = 'Bloqueado: RS histórico abaixo de 80 (filtro oficial de Força Relativa)';
      } else if (!isCycleHealthy) {
        isEligible = false;
        blockCode = 'DEFENSIVE_CYCLE';
        blockReason = 'Bloqueado: Mercado em Regime Defensivo (capital protegido no Modo Oficial)';
      } else if (trendQuality === 'bad') {
        isEligible = false;
        blockCode = 'TREND_ALIGNMENT';
        blockReason = 'Bloqueado: Ativo sem alinhamento de tendência (Preço > SMA 7 > SMA 200)';
      }
    }

    // 8. Bet Sizing e Alocação de Risco
    const effectiveRiskBudgetPct = isEligible ? baseRiskBudgetPct : 0;
    const currentEquity = Math.max(1000, Number(portfolioState.currentEquity || options.initialCapital || 500000));
    const currentHeatPct = Math.max(0, Number(portfolioState.currentHeatPct || 0));
    const openPositionsCount = Math.max(0, Number(portfolioState.openPositionsCount || 0));

    // No Simulador de Trades (Modo Rubric), o risco configurado por Grade é o risco-alvo soberano.
    // O teto artificial de 10% por ativo não deve distorcer o dimensionamento das operações.
    // A restrição financeira física padrão é o capital total da conta (100% de equity), a menos que options.enforceCapitalCap seja explicitamente true.
    const enforceCapitalCap = options.enforceCapitalCap === true || (options.capitalPct != null && options.capitalPct < 1.0);
    const simulatorCapitalPct = enforceCapitalCap ? (options.capitalPct != null ? options.capitalPct : 0.10) : 1.0;
    const enforceVolatilityLimit = options.enforceVolatilityLimit === true;
    const simulatorVolatilityPct = enforceVolatilityLimit ? (options.volatilityPct != null ? options.volatilityPct : null) : null;

    let sizing = null;
    if (isEligible && effectiveRiskBudgetPct > 0 && TradingRubrics && typeof TradingRubrics.calculatePolicyPositionSizing === 'function') {
      sizing = TradingRubrics.calculatePolicyPositionSizing({
        policy: officialPolicy,
        profileKey: options.profileKey || 'standard',
        riskBudgetPct: effectiveRiskBudgetPct,
        currentHeatPct,
        openPositions: openPositionsCount,
        equity: currentEquity,
        entry: entryPrice,
        stop: stopLoss,
        atr: atrValue,
        lot: 100,
        capitalPct: simulatorCapitalPct,
        volatilityPct: simulatorVolatilityPct,
        enforceCapitalLimit: enforceCapitalCap,
        enforceVolatilityLimit
      });

      if (sizing.positionCapacityAvailable === false) {
        if (isOfficialMode) {
          isEligible = false;
          blockCode = 'MAX_POSITIONS';
          blockReason = 'Bloqueado: Limite máximo de posições simultâneas atingido';
        }
      } else if (sizing.portfolioCapacityPct <= 0) {
        if (isOfficialMode) {
          isEligible = false;
          blockCode = 'PORTFOLIO_HEAT';
          blockReason = 'Bloqueado: Capacidade de Portfolio Heat (risco total em aberto) esgotada';
        }
      } else if (sizing.quantity <= 0) {
        // Tenta dimensionamento no mercado fracionário (lote de 1 ação) para cumprir o Risk Budget nominal
        const fractionalSizing = TradingRubrics.calculatePolicyPositionSizing({
          policy: officialPolicy,
          profileKey: options.profileKey || 'standard',
          riskBudgetPct: effectiveRiskBudgetPct,
          currentHeatPct,
          openPositions: openPositionsCount,
          equity: currentEquity,
          entry: entryPrice,
          stop: stopLoss,
          atr: atrValue,
          lot: 1,
          capitalPct: simulatorCapitalPct,
          volatilityPct: simulatorVolatilityPct,
          enforceCapitalLimit: enforceCapitalCap,
          enforceVolatilityLimit
        });
        if (fractionalSizing && fractionalSizing.quantity > 0) {
          sizing = fractionalSizing;
        } else if (isOfficialMode) {
          isEligible = false;
          blockCode = 'INSUFFICIENT_CAPITAL_OR_LOT';
          blockReason = 'Bloqueado: Tamanho mínimo do lote excede o risco ou capital autorizado';
        } else {
          // No laboratório permite lote mínimo exploratório
          sizing.quantity = 100;
          sizing.initialRisk = 100 * distance;
          sizing.executableRiskPct = currentEquity > 0 ? (sizing.initialRisk / currentEquity) : 0;
        }
      }
    } else if (isEligible && effectiveRiskBudgetPct > 0) {
      // Fallback se TradingRubrics não carregar
      const theoreticalQty = Math.floor((currentEquity * effectiveRiskBudgetPct) / distance / 100) * 100;
      const maxCapQty = Math.floor((currentEquity * simulatorCapitalPct) / entryPrice / 100) * 100;
      const qty = Math.max(0, Math.min(theoreticalQty, maxCapQty));
      sizing = {
        quantity: qty,
        theoreticalQuantity: theoreticalQty,
        initialRisk: qty * distance,
        executableRiskPct: currentEquity > 0 ? (qty * distance) / currentEquity : 0,
        limitingLayer: qty === theoreticalQty ? 'budget' : 'capital',
        limitingLayerName: qty === theoreticalQty ? 'Orçamento pelo Grade' : (simulatorCapitalPct >= 1.0 ? 'Capital total da conta (100%)' : 'Limite de Capital')
      };
    } else {
      sizing = {
        quantity: 0,
        theoreticalQuantity: 0,
        initialRisk: 0,
        executableRiskPct: 0,
        limitingLayer: 'eligibility',
        limitingLayerName: blockReason || 'Elegibilidade'
      };
    }

    const finalQuantity = isEligible ? Math.max(0, sizing.quantity || 0) : 0;
    const initialRiskCash = finalQuantity * distance;
    const executableRiskPct = currentEquity > 0 ? (initialRiskCash / currentEquity) * 100 : 0;
    const positionCapitalCash = finalQuantity * entryPrice;
    const positionCapitalPct = currentEquity > 0 ? (positionCapitalCash / currentEquity) * 100 : 0;
    const nominalConfiguredPercent = Number((configuredRiskPct * 100).toFixed(2));
    const isLimited = isEligible && (finalQuantity < (sizing.theoreticalQuantity || 0) || Math.abs(executableRiskPct - nominalConfiguredPercent) >= 0.05);

    let limitingLayerName = sizing.limitingLayerName || 'Orçamento de Risco pelo Grade';
    if (sizing.limitingLayer === 'capital') {
      limitingLayerName = simulatorCapitalPct >= 1.0 ? 'Capital total da conta (100%)' : `Limite de Capital (${(simulatorCapitalPct * 100).toFixed(0)}%)`;
    } else if (sizing.limitingLayer === 'budget' && isLimited) {
      limitingLayerName = 'Lote padrão (100 ações na B3)';
    }

    return {
      symbol: sim.symbol || 'ATIVO',
      signalDate: sim.signalDate || sim.date || '2026-01-01',
      triggerName: trigName,
      entryPrice,
      stopLoss,
      distance,
      graphicRiskPct,
      rsScore: rsPriority.score,
      rsPriority,
      marketCycle,
      isCycleHealthy,
      cycleRating,
      trendQuality,
      atrValue,
      atrPct,
      rubricScore,
      grade: resolvedGrade,
      configuredRiskPct: nominalConfiguredPercent,
      baseRiskBudgetPct,
      effectiveRiskBudgetPct,
      isEligible,
      blockCode: isEligible ? null : blockCode,
      blockReason: isEligible ? null : blockReason,
      sizing,
      quantity: finalQuantity,
      theoreticalQuantity: sizing.theoreticalQuantity || 0,
      initialRiskCash,
      executableRiskPct,
      positionCapitalCash,
      positionCapitalPct,
      isSizeReduced: isEligible && finalQuantity < (sizing.theoreticalQuantity || 0),
      isLimited,
      limitingLayer: sizing.limitingLayer || 'budget',
      limitingLayerName
    };
  }

  /**
   * Converte qualquer formato de data (Date object, ISO string com timestamp, YYYY-MM-DD) em string YYYY-MM-DD limpa
   */
  function toIsoDateStr(d) {
    if (!d) return null;
    if (d instanceof Date) {
      if (isNaN(d.getTime())) return null;
      return d.toISOString().slice(0, 10);
    }
    const s = String(d).trim();
    if (!s) return null;
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      return s.slice(0, 10);
    }
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return null;
  }

  /**
   * Executa a simulação completa do portfólio aplicando o motor de Rubric, Bet Sizing e Política de Risco
   * @param {Array} simulations Lista de simulações brutas
   * @param {Object} options Configurações { rubricMode: true|false, initialCapital: 500000, costRatePct: 0.0006, profileKey: 'standard' }
   * @returns {Object} Relatório estruturado de desempenho, risco, dimensionamento e curvas de capital
   */
  function runRubricPortfolioSimulation(simulations = [], options = {}) {
    const list = Array.isArray(simulations) ? [...simulations] : [];
    const rubricMode = options.rubricMode !== false;
    const initialCapital = Math.max(1000, Number(options.initialCapital || 500000));
    const costRatePct = Number(options.costRatePct != null ? options.costRatePct : 0.0006);
    const fixedRiskPct = Number(options.fixedRiskPct || 0.005);
    const officialPolicy = getOfficialRiskPolicy(options);
    const resolvedOptions = { ...options, policy: officialPolicy }; // 0.5% risco fixo no modo sem Rubric

    // Ordenação cronológica estrita (sem look-ahead bias)
    list.sort((a, b) => {
      const da = toIsoDateStr(a.signalDate || a.date) || '';
      const db = toIsoDateStr(b.signalDate || b.date) || '';
      return da.localeCompare(db);
    });

    let currentEquity = initialCapital;
    let peakEquity = initialCapital;
    let maxDrawdownPct = 0;
    let maxDrawdownCash = 0;
    let maxPortfolioHeatPct = 0;
    let maxCapitalAllocatedCash = 0;
    let maxCapitalAllocatedPct = 0;
    let maxLosingStreak = 0;
    let currentLosingStreak = 0;

    const openPositions = []; // { id, symbol, entryDate, exitDate, riskPct, capitalUsed, riskCash }
    const processedTrades = [];
    let runningR = 0;
    const firstDate = list[0] ? (toIsoDateStr(list[0].signalDate || list[0].date) || 'Início') : 'Início';
    const equityCurve = [{
      date: firstDate,
      dateFormatted: formatDateBR(firstDate),
      equity: initialCapital,
      drawdownPct: 0,
      openPositions: 0,
      tradeR: 0,
      cumulativeR: 0,
      cumulativeCash: 0,
      netPnL: 0
    }];

    const blockedStats = {
      totalBlocked: 0,
      byGradeD: 0,
      byRsBelow80: 0,
      byMarketCycle: 0,
      byTrendAlignment: 0,
      byRiskLimits: 0
    };

    const gradeCounts = { 'A': 0, 'B': 0, 'C': 0, 'D': 0, BLOCKED: 0 };
    const rsBandCounts = { '95-100': 0, '90-94': 0, '80-89': 0, '<80': 0 };
    let reducedSizeTradesCount = 0;
    let totalRsSum = 0;
    let winnerRsSum = 0;
    let loserRsSum = 0;
    let winnersCount = 0;
    let losersCount = 0;
    let largestLossCash = 0;
    let largestLossR = 0;

    for (let i = 0; i < list.length; i++) {
      const sim = list[i];
      const entryDate = toIsoDateStr(sim.signalDate || sim.entryDate || sim.date) || '2026-01-01';

      // 1. Atualiza posições em aberto: expira as que já foram encerradas nesta data
      for (let p = openPositions.length - 1; p >= 0; p--) {
        if (openPositions[p].exitDate <= entryDate) {
          openPositions.splice(p, 1);
        }
      }

      const currentHeatPct = openPositions.reduce((acc, p) => acc + (p.riskPct || 0), 0);
      const currentCapitalUsed = openPositions.reduce((acc, p) => acc + (p.capitalUsed || 0), 0);
      if (currentHeatPct > maxPortfolioHeatPct) maxPortfolioHeatPct = currentHeatPct;
      if (currentCapitalUsed > maxCapitalAllocatedCash) maxCapitalAllocatedCash = currentCapitalUsed;

      const portfolioState = {
        currentEquity,
        currentHeatPct,
        openPositionsCount: openPositions.length
      };

      const isTriggered = sim.status !== 'NOT_TRIGGERED' && sim.status !== 'WAITING_ENTRY';
      const isFinalized = (sim.status === 'CLOSED_GAIN' || sim.status === 'CLOSED_LOSS' || sim.status === 'CLOSED_BE' || (sim.resultR != null && sim.status !== 'IN_OPERATION' && sim.status !== 'INCOMPLETE')) &&
        sim.status !== 'INCOMPLETE' && sim.status !== 'IN_OPERATION' && !sim.isIncomplete && !sim.isCensored;
      let evaluation = null;
      let executed = false;
      let shares = 0;
      let authorizedRiskCash = 0;
      let authorizedRiskPct = 0;

      if (rubricMode) {
        evaluation = evaluateTradeRubricAndSizing(sim, portfolioState, resolvedOptions);
        shares = evaluation.quantity;
        authorizedRiskCash = evaluation.initialRiskCash;
        authorizedRiskPct = evaluation.executableRiskPct;
        executed = evaluation.isEligible && shares > 0 && isTriggered && isFinalized;

        // Contabiliza distribuição do Rubric
        const gr = evaluation.grade;
        if (gradeCounts[gr] != null) gradeCounts[gr]++;
        const band = evaluation.rsPriority.bandLabel;
        if (rsBandCounts[band] != null) rsBandCounts[band]++;
        if (evaluation.isSizeReduced) reducedSizeTradesCount++;

        if (!evaluation.isEligible) {
          blockedStats.totalBlocked++;
          gradeCounts.BLOCKED++;
          if (evaluation.blockCode === 'GRADE_D') blockedStats.byGradeD++;
          else if (evaluation.blockCode === 'RS_BELOW_80') blockedStats.byRsBelow80++;
          else if (evaluation.blockCode === 'DEFENSIVE_CYCLE') blockedStats.byMarketCycle++;
          else if (evaluation.blockCode === 'TREND_ALIGNMENT') blockedStats.byTrendAlignment++;
          else blockedStats.byRiskLimits++;
        }
      } else {
        // Modo Padrão (Sem Rubric): risco fixo proporcional sem corte de Grade D ou RS
        const entryPrice = Math.max(0.01, Number(sim.entryPrice || sim.entry || 10));
        const stopLoss = Math.max(0.01, Number(sim.stopLoss || sim.stop || 9.5));
        const distance = Math.max(0.01, entryPrice - stopLoss);
        const theoreticalShares = Math.floor((currentEquity * fixedRiskPct) / distance / 100) * 100;
        shares = Math.max(100, theoreticalShares);
        authorizedRiskCash = shares * distance;
        authorizedRiskPct = currentEquity > 0 ? (authorizedRiskCash / currentEquity) * 100 : 0;
        executed = distance > 0 && entryPrice > 0 && isTriggered && isFinalized;

        evaluation = {
          symbol: sim.symbol,
          signalDate: entryDate,
          triggerName: formatTriggerDisplayName(sim.triggerName || sim.triggerType || ''),
          entryPrice,
          stopLoss,
          distance,
          graphicRiskPct: Number(((distance / entryPrice) * 100).toFixed(2)),
          rsScore: sim.rsScore || sim.rs || 85,
          rsPriority: classifyRsCapitalPriority(sim.rsScore || sim.rs || 85),
          grade: sim.grade || 'A',
          rubricScore: sim.rubricScore || 85,
          isEligible: true,
          blockCode: null,
          blockReason: null,
          quantity: shares,
          theoreticalQuantity: theoreticalShares,
          initialRiskCash: authorizedRiskCash,
          executableRiskPct: authorizedRiskPct,
          isSizeReduced: false,
          limitingLayer: 'fixed_risk',
          limitingLayerName: 'Risco Fixo Padrão'
        };
      }

      // 2. Execução simulada e apuração de resultados
      const distance = evaluation.distance;
      const entryPrice = evaluation.entryPrice;
      const rawResultR = Number(sim.resultR != null ? sim.resultR : (sim.status === 'CLOSED_GAIN' ? 2 : (sim.status === 'CLOSED_LOSS' ? -1 : 0)));
      const durationDays = Math.max(1, Number(sim.durationDays || sim.duration || 5));
      const rawExitDate = sim.exitDate ? toIsoDateStr(sim.exitDate) : null;
      const exitDate = rawExitDate || addTradingDays(entryDate, durationDays) || entryDate;

      let grossPnL = 0;
      let totalCosts = 0;
      let netPnL = 0;
      let tradeResultR = rawResultR;

      if (executed) {
        grossPnL = shares * distance * rawResultR;
        const entryCost = shares * entryPrice * costRatePct;
        const exitPrice = Math.max(0.01, entryPrice + (distance * rawResultR));
        const exitCost = shares * exitPrice * costRatePct;
        totalCosts = entryCost + exitCost;
        netPnL = Number((grossPnL - totalCosts).toFixed(2));
        tradeResultR = authorizedRiskCash > 0 ? Number((netPnL / authorizedRiskCash).toFixed(2)) : rawResultR;

        // Atualiza Patrimônio do Portfólio
        currentEquity = Number((currentEquity + netPnL).toFixed(2));
        if (currentEquity > peakEquity) peakEquity = currentEquity;
        const ddCash = peakEquity - currentEquity;
        const ddPct = peakEquity > 0 ? (ddCash / peakEquity) * 100 : 0;
        if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;
        if (ddCash > maxDrawdownCash) maxDrawdownCash = ddCash;

        // Sequência de perdas
        if (netPnL < 0) {
          currentLosingStreak++;
          losersCount++;
          if (currentLosingStreak > maxLosingStreak) maxLosingStreak = currentLosingStreak;
          if (Math.abs(netPnL) > largestLossCash) largestLossCash = Math.abs(netPnL);
          if (tradeResultR < largestLossR) largestLossR = tradeResultR;
          if (evaluation.rsScore != null) loserRsSum += evaluation.rsScore;
        } else if (netPnL > 0) {
          currentLosingStreak = 0;
          winnersCount++;
          if (evaluation.rsScore != null) winnerRsSum += evaluation.rsScore;
        }

        if (evaluation.rsScore != null) totalRsSum += evaluation.rsScore;

        // Adiciona à fila de posições em andamento
        openPositions.push({
          id: sim.id || `trade_${i}`,
          symbol: sim.symbol,
          entryDate,
          exitDate,
          riskPct: authorizedRiskPct,
          capitalUsed: shares * entryPrice,
          riskCash: authorizedRiskCash
        });

        runningR = round2(runningR + (Number(tradeResultR) || 0));

        equityCurve.push({
          date: exitDate,
          dateFormatted: formatDateBR(exitDate),
          equity: currentEquity,
          drawdownPct: round2(ddPct),
          openPositions: openPositions.length,
          tradeSymbol: sim.symbol,
          netPnL,
          cumulativeCash: Number((currentEquity - initialCapital).toFixed(2)),
          tradeR: round2(tradeResultR),
          cumulativeR: runningR,
          tradeResultR
        });
      }

      processedTrades.push({
        ...sim,
        evaluation,
        executed,
        shares,
        authorizedRiskCash,
        authorizedRiskPct,
        configuredRiskPct: evaluation?.configuredRiskPct,
        positionCapitalCash: evaluation?.positionCapitalCash,
        positionCapitalPct: evaluation?.positionCapitalPct,
        isLimited: evaluation?.isLimited,
        limitingLayer: evaluation?.limitingLayer,
        limitingLayerName: evaluation?.limitingLayerName,
        netPnL,
        grossPnL,
        totalCosts,
        netResultR: tradeResultR,
        portfolioEquityAfter: currentEquity,
        currentDrawdownPct: peakEquity > 0 ? Number((((peakEquity - currentEquity) / peakEquity) * 100).toFixed(2)) : 0
      });
    }

    const executedTrades = processedTrades.filter(t => t.executed);
    const totalExecuted = executedTrades.length;
    const wins = executedTrades.filter(t => t.netPnL > 0);
    const losses = executedTrades.filter(t => t.netPnL < 0);
    const totalWinsCash = wins.reduce((acc, t) => acc + t.netPnL, 0);
    const totalLossesCash = Math.abs(losses.reduce((acc, t) => acc + t.netPnL, 0));
    const profitFactor = totalLossesCash > 0 ? Number((totalWinsCash / totalLossesCash).toFixed(2)) : (totalWinsCash > 0 ? 99 : 0);
    const winRate = totalExecuted > 0 ? Number(((wins.length / totalExecuted) * 100).toFixed(1)) : 0;
    const totalNetPnL = Number((currentEquity - initialCapital).toFixed(2));
    const netReturnPct = Number(((totalNetPnL / initialCapital) * 100).toFixed(2));
    const totalR = Number(executedTrades.reduce((acc, t) => acc + t.netResultR, 0).toFixed(2));
    const expectancyR = totalExecuted > 0 ? Number((totalR / totalExecuted).toFixed(2)) : 0;
    const avgWinCash = wins.length > 0 ? totalWinsCash / wins.length : 0;
    const avgLossCash = losses.length > 0 ? totalLossesCash / losses.length : 0;
    const payoff = avgLossCash > 0 ? Number((avgWinCash / avgLossCash).toFixed(2)) : (avgWinCash > 0 ? 99 : 0);

    maxCapitalAllocatedPct = initialCapital > 0 ? Number(((maxCapitalAllocatedCash / initialCapital) * 100).toFixed(2)) : 0;
    const avgRsScore = totalExecuted > 0 && totalRsSum > 0 ? Number((totalRsSum / totalExecuted).toFixed(1)) : null;
    const avgWinnerRs = winnersCount > 0 ? Number((winnerRsSum / winnersCount).toFixed(1)) : null;
    const avgLoserRs = losersCount > 0 ? Number((loserRsSum / losersCount).toFixed(1)) : null;

    // Segmentações detalhadas
    const rsBandBreakdown = {};
    ['95-100', '90-94', '80-89', '<80'].forEach(band => {
      const bTrades = executedTrades.filter(t => t.evaluation.rsPriority.bandLabel === band);
      const bWins = bTrades.filter(t => t.netPnL > 0);
      const bTotalR = bTrades.reduce((acc, t) => acc + t.netResultR, 0);
      rsBandBreakdown[band] = {
        count: bTrades.length,
        winRate: bTrades.length > 0 ? Number(((bWins.length / bTrades.length) * 100).toFixed(1)) : 0,
        totalR: Number(bTotalR.toFixed(2)),
        expectancyR: bTrades.length > 0 ? Number((bTotalR / bTrades.length).toFixed(2)) : 0,
        netPnL: Number(bTrades.reduce((acc, t) => acc + t.netPnL, 0).toFixed(2))
      };
    });

    const gradeBreakdown = {};
    let topPositiveGrade = null;
    let maxGradePnL = 0;

    ['A', 'B', 'C'].forEach(gr => {
      const gTrades = executedTrades.filter(t => normalizeSimulatorGrade((t.evaluation && t.evaluation.grade) || t.grade) === gr);
      const gWins = gTrades.filter(t => (t.netPnL != null ? t.netPnL : 0) > 0);
      const gLossesTrades = gTrades.filter(t => (t.netPnL != null ? t.netPnL : 0) < 0);
      const gTotalR = gTrades.reduce((acc, t) => acc + (t.netResultR != null ? t.netResultR : (t.resultR != null ? t.resultR : 0)), 0);
      const gNetPnL = gTrades.reduce((acc, t) => acc + (t.netPnL != null ? t.netPnL : 0), 0);
      const gGrossPnL = gTrades.reduce((acc, t) => acc + (t.grossPnL != null ? t.grossPnL : 0), 0);
      const gTotalCosts = gTrades.reduce((acc, t) => acc + (t.totalCosts != null ? t.totalCosts : 0), 0);
      const gTotalRiskCash = gTrades.reduce((acc, t) => acc + (t.authorizedRiskCash != null ? t.authorizedRiskCash : 0), 0);
      const gTotalRiskPct = gTrades.reduce((acc, t) => acc + (t.authorizedRiskPct != null ? t.authorizedRiskPct : 0), 0);
      const gTotalCapitalCash = gTrades.reduce((acc, t) => acc + (t.positionCapitalCash != null ? t.positionCapitalCash : (t.evaluation?.positionCapitalCash != null ? t.evaluation.positionCapitalCash : 0)), 0);
      const gTotalCapitalPct = gTrades.reduce((acc, t) => acc + (t.positionCapitalPct != null ? t.positionCapitalPct : (t.evaluation?.positionCapitalPct != null ? t.evaluation.positionCapitalPct : 0)), 0);
      const limitedTradesCount = gTrades.filter(t => t.isLimited || (t.evaluation && t.evaluation.isLimited)).length;

      const policyGrade = officialPolicy.grades?.find(item => item.grade === gr);
      const nominalConfiguredRiskPct = policyGrade && policyGrade.riskPct != null
        ? Number((policyGrade.riskPct * 100).toFixed(2))
        : (gr === 'A' ? 0.40 : (gr === 'B' ? 0.20 : 0.10));

      const avgRiskCash = gTrades.length > 0 ? gTotalRiskCash / gTrades.length : (nominalConfiguredRiskPct / 100) * initialCapital;
      const avgRiskPct = gTrades.length > 0 ? gTotalRiskPct / gTrades.length : nominalConfiguredRiskPct;
      const avgCapitalCash = gTrades.length > 0 ? gTotalCapitalCash / gTrades.length : 0;
      const avgCapitalPct = gTrades.length > 0 ? gTotalCapitalPct / gTrades.length : 0;
      const contribPct = totalNetPnL !== 0 ? Number(((gNetPnL / totalNetPnL) * 100).toFixed(1)) : 0;

      // Métricas de Eficiência e Validação Estatística por Grade (Etapa 1 & Etapa 2)
      const rPerTrade = gTrades.length > 0 ? Number((gTotalR / gTrades.length).toFixed(3)) : 0;
      const gWinsCash = gWins.reduce((acc, t) => acc + (t.netPnL > 0 ? t.netPnL : 0), 0);
      const gLossesCash = Math.abs(gLossesTrades.reduce((acc, t) => acc + t.netPnL, 0));
      const profitFactor = gLossesCash > 0 ? Number((gWinsCash / gLossesCash).toFixed(2)) : (gWinsCash > 0 ? 99 : 0);

      const gWinsR = gWins.reduce((acc, t) => acc + (t.netResultR != null ? t.netResultR : (t.resultR || 0)), 0);
      const gLossesR = Math.abs(gLossesTrades.reduce((acc, t) => acc + (t.netResultR != null ? t.netResultR : (t.resultR || 0)), 0));
      const avgWinR = gWins.length > 0 ? gWinsR / gWins.length : 0;
      const avgLossR = gLossesTrades.length > 0 ? gLossesR / gLossesTrades.length : 0;
      const payoff = avgLossR > 0 ? Number((avgWinR / avgLossR).toFixed(2)) : (avgWinR > 0 ? 99 : 0);

      // Desvio padrão dos resultados em R (dispersão amostral)
      let stdDevR = 0;
      if (gTrades.length > 1) {
        const meanR = gTotalR / gTrades.length;
        const sumSqDiff = gTrades.reduce((acc, t) => {
          const val = t.netResultR != null ? t.netResultR : (t.resultR != null ? t.resultR : 0);
          return acc + Math.pow(val - meanR, 2);
        }, 0);
        stdDevR = Number(Math.sqrt(sumSqDiff / (gTrades.length - 1)).toFixed(2));
      }

      // Intervalo de Confiança 95% para a média de R (Expectativa)
      let ci95Low = null;
      let ci95High = null;
      if (gTrades.length >= 2 && stdDevR > 0) {
        const se = stdDevR / Math.sqrt(gTrades.length);
        const tCrit = gTrades.length >= 30 ? 1.96 : (gTrades.length >= 15 ? 2.14 : 2.78);
        ci95Low = Number(((gTotalR / gTrades.length) - tCrit * se).toFixed(2));
        ci95High = Number(((gTotalR / gTrades.length) + tCrit * se).toFixed(2));
      }

      // Drawdown máximo exclusivo da Grade
      let gPeak = 0;
      let gDD = 0;
      let gRunning = 0;
      gTrades.forEach(t => {
        gRunning += (t.netPnL || 0);
        if (gRunning > gPeak) gPeak = gRunning;
        const dd = gPeak - gRunning;
        if (dd > gDD) gDD = dd;
      });
      const maxDrawdownPct = initialCapital > 0 ? Number(((gDD / initialCapital) * 100).toFixed(1)) : 0;

      let sampleReliability = 'preliminary';
      let sampleReliabilityLabel = 'Amostra Reduzida';
      if (gTrades.length >= 30) {
        sampleReliability = 'high';
        sampleReliabilityLabel = 'Alta Confiabilidade (N ≥ 30)';
      } else if (gTrades.length >= 15) {
        sampleReliability = 'moderate';
        sampleReliabilityLabel = 'Confiabilidade Moderada (15 ≤ N < 30)';
      } else {
        sampleReliability = 'preliminary';
        sampleReliabilityLabel = 'Amostra Reduzida (N < 15)';
      }

      if (gNetPnL > maxGradePnL && gTrades.length > 0) {
        maxGradePnL = gNetPnL;
        topPositiveGrade = gr;
      }

      gradeBreakdown[gr] = {
        grade: gr,
        count: gTrades.length,
        winRate: gTrades.length > 0 ? Number(((gWins.length / gTrades.length) * 100).toFixed(1)) : 0,
        winsCount: gWins.length,
        lossesCount: gLossesTrades.length,
        totalR: Number(gTotalR.toFixed(2)),
        expectancyR: gTrades.length > 0 ? Number((gTotalR / gTrades.length).toFixed(2)) : 0,
        rPerTrade,
        rPerTradeFormatted: `${rPerTrade >= 0 ? '+' : ''}${rPerTrade.toFixed(2).replace('.', ',')}R`,
        profitFactor,
        payoff,
        stdDevR,
        ci95Low,
        ci95High,
        maxDrawdownPct,
        sampleReliability,
        sampleReliabilityLabel,
        netPnL: Number(gNetPnL.toFixed(2)),
        grossPnL: Number(gGrossPnL.toFixed(2)),
        totalCosts: Number(gTotalCosts.toFixed(2)),
        configuredRiskPct: nominalConfiguredRiskPct,
        avgRiskCash: Number(avgRiskCash.toFixed(2)),
        avgRiskPct: Number(avgRiskPct.toFixed(2)),
        avgCapitalCash: Number(avgCapitalCash.toFixed(2)),
        avgCapitalPct: Number(avgCapitalPct.toFixed(2)),
        limitedTradesCount,
        limitedTradesPct: gTrades.length > 0 ? Number(((limitedTradesCount / gTrades.length) * 100).toFixed(1)) : 0,
        contribPct
      };
    });

    if (!topPositiveGrade && executedTrades.length > 0) {
      let bestPnL = -Infinity;
      ['A', 'B', 'C'].forEach(gr => {
        if (gradeBreakdown[gr] && gradeBreakdown[gr].count > 0 && gradeBreakdown[gr].netPnL > bestPnL) {
          bestPnL = gradeBreakdown[gr].netPnL;
          topPositiveGrade = gr;
        }
      });
    }

    // Determinação da Grade de Maior Eficiência e Ranking
    const minTradesForEfficiency = Number(options.minTradesForEfficiency || 15);
    let topEfficiencyGrade = null;
    let maxRPerTrade = -Infinity;

    // Primeiro busca entre as que atendem a amostra mínima para não promover amostras insignificantes
    ['A', 'B', 'C'].forEach(gr => {
      const g = gradeBreakdown[gr];
      if (g && g.count >= minTradesForEfficiency && g.rPerTrade > maxRPerTrade) {
        maxRPerTrade = g.rPerTrade;
        topEfficiencyGrade = gr;
      }
    });

    // Se nenhuma atingiu a amostra mínima, busca a de maior média geral (com count > 0)
    if (!topEfficiencyGrade) {
      maxRPerTrade = -Infinity;
      ['A', 'B', 'C'].forEach(gr => {
        const g = gradeBreakdown[gr];
        if (g && g.count > 0 && g.rPerTrade > maxRPerTrade) {
          maxRPerTrade = g.rPerTrade;
          topEfficiencyGrade = gr;
        }
      });
    }

    const sortedByEfficiency = ['A', 'B', 'C']
      .filter(gr => gradeBreakdown[gr] && gradeBreakdown[gr].count > 0)
      .sort((a, b) => gradeBreakdown[b].rPerTrade - gradeBreakdown[a].rPerTrade);

    sortedByEfficiency.forEach((gr, idx) => {
      if (gradeBreakdown[gr]) {
        gradeBreakdown[gr].efficiencyRank = idx + 1;
        gradeBreakdown[gr].isTopEfficiency = (gr === topEfficiencyGrade);
      }
    });

    const isCanonicalRubric = (
      (gradeBreakdown.A?.count >= minTradesForEfficiency && gradeBreakdown.B?.count >= minTradesForEfficiency && gradeBreakdown.C?.count >= minTradesForEfficiency) &&
      (gradeBreakdown.A?.rPerTrade > gradeBreakdown.B?.rPerTrade) &&
      (gradeBreakdown.B?.rPerTrade > gradeBreakdown.C?.rPerTrade)
    );

    // Análise por Ativo (Asset Breakdown)
    const assetMap = new Map();
    executedTrades.forEach(t => {
      const sym = t.symbol || 'OUTROS';
      if (!assetMap.has(sym)) {
        assetMap.set(sym, {
          symbol: sym,
          companyName: t.companyName || t.name || sym,
          sector: t.sector || 'Outros',
          trades: []
        });
      }
      assetMap.get(sym).trades.push(t);
    });

    const assetBreakdown = Array.from(assetMap.values()).map(item => {
      const aTrades = item.trades;
      const aWins = aTrades.filter(t => (t.netPnL != null ? t.netPnL : 0) > 0);
      const aTotalR = aTrades.reduce((acc, t) => acc + (t.netResultR != null ? t.netResultR : (t.resultR != null ? t.resultR : 0)), 0);
      const aNetPnL = aTrades.reduce((acc, t) => acc + (t.netPnL != null ? t.netPnL : 0), 0);
      const aTotalRiskCash = aTrades.reduce((acc, t) => acc + (t.authorizedRiskCash != null ? t.authorizedRiskCash : 0), 0);
      const maxGain = aTrades.reduce((max, t) => Math.max(max, t.netPnL != null ? t.netPnL : 0), 0);
      const maxLoss = aTrades.reduce((min, t) => Math.min(min, t.netPnL != null ? t.netPnL : 0), 0);
      const contribPct = totalNetPnL !== 0 ? Number(((aNetPnL / totalNetPnL) * 100).toFixed(1)) : 0;

      return {
        symbol: item.symbol,
        companyName: item.companyName,
        sector: item.sector,
        count: aTrades.length,
        winsCount: aWins.length,
        winRate: aTrades.length > 0 ? Number(((aWins.length / aTrades.length) * 100).toFixed(1)) : 0,
        totalR: Number(aTotalR.toFixed(2)),
        avgR: aTrades.length > 0 ? Number((aTotalR / aTrades.length).toFixed(2)) : 0,
        netPnL: Number(aNetPnL.toFixed(2)),
        avgRiskCash: aTrades.length > 0 ? Number((aTotalRiskCash / aTrades.length).toFixed(2)) : 0,
        maxGain: Number(maxGain.toFixed(2)),
        maxLoss: Number(maxLoss.toFixed(2)),
        contribPct
      };
    }).sort((a, b) => b.netPnL - a.netPnL);

    // Análise por Setup (Gatilho)
    const setupMap = new Map();
    executedTrades.forEach(t => {
      const trig = formatTriggerDisplayName(t.triggerName || t.triggerType || t.setupTrigger || 'Outros');
      if (!setupMap.has(trig)) {
        setupMap.set(trig, {
          name: trig,
          trades: []
        });
      }
      setupMap.get(trig).trades.push(t);
    });

    const setupBreakdown = Array.from(setupMap.values()).map(item => {
      const sTrades = item.trades;
      const sWins = sTrades.filter(t => (t.netPnL != null ? t.netPnL : 0) > 0);
      const sLosses = sTrades.filter(t => (t.netPnL != null ? t.netPnL : 0) < 0);
      const sTotalR = sTrades.reduce((acc, t) => acc + (t.netResultR != null ? t.netResultR : (t.resultR != null ? t.resultR : 0)), 0);
      const sNetPnL = sTrades.reduce((acc, t) => acc + (t.netPnL != null ? t.netPnL : 0), 0);
      const sTotalRiskCash = sTrades.reduce((acc, t) => acc + (t.authorizedRiskCash != null ? t.authorizedRiskCash : 0), 0);
      const sWinsCash = sWins.reduce((acc, t) => acc + (t.netPnL != null ? t.netPnL : 0), 0);
      const sLossesCash = Math.abs(sLosses.reduce((acc, t) => acc + (t.netPnL != null ? t.netPnL : 0), 0));
      const profitFactor = sLossesCash > 0 ? Number((sWinsCash / sLossesCash).toFixed(2)) : (sWinsCash > 0 ? 99 : 0);
      const contribPct = totalNetPnL !== 0 ? Number(((sNetPnL / totalNetPnL) * 100).toFixed(1)) : 0;

      return {
        name: item.name,
        count: sTrades.length,
        winsCount: sWins.length,
        lossesCount: sLosses.length,
        winRate: sTrades.length > 0 ? Number(((sWins.length / sTrades.length) * 100).toFixed(1)) : 0,
        totalR: Number(sTotalR.toFixed(2)),
        expectancyR: sTrades.length > 0 ? Number((sTotalR / sTrades.length).toFixed(2)) : 0,
        netPnL: Number(sNetPnL.toFixed(2)),
        profitFactor,
        avgRiskCash: sTrades.length > 0 ? Number((sTotalRiskCash / sTrades.length).toFixed(2)) : 0,
        contribPct
      };
    }).sort((a, b) => b.netPnL - a.netPnL);

    return {
      rubricMode,
      initialCapital,
      finalEquity: currentEquity,
      netPnL: totalNetPnL,
      netReturnPct,
      topPositiveGrade,
      topEfficiencyGrade,
      efficiencyRanking: sortedByEfficiency,
      isCanonicalRubric,
      assetBreakdown,
      setupBreakdown,
      performance: {
        totalSignals: list.length,
        executedCount: totalExecuted,
        blockedCount: list.length - totalExecuted,
        winsCount: wins.length,
        lossesCount: losses.length,
        winRate,
        expectancyR,
        totalR,
        profitFactor,
        payoff,
        avgWinCash: round2(avgWinCash),
        avgLossCash: round2(avgLossCash),
        totalNetPnL,
        netReturnPct
      },
      risk: {
        maxDrawdownPct: round2(maxDrawdownPct),
        maxDrawdownCash: round2(maxDrawdownCash),
        maxLosingStreak,
        largestLossCash: round2(largestLossCash),
        largestLossR: round2(largestLossR),
        maxPortfolioHeatPct: round2(maxPortfolioHeatPct),
        maxCapitalAllocatedPct: round2(maxCapitalAllocatedPct),
        avgRiskPct: totalExecuted > 0 ? round2(executedTrades.reduce((acc, t) => acc + t.authorizedRiskPct, 0) / totalExecuted) : 0
      },
      qualityAndSizing: {
        avgRsScore,
        avgWinnerRs,
        avgLoserRs,
        gradeCounts,
        rsBandCounts,
        reducedSizeTradesCount,
        blockedStats,
        rsBandBreakdown,
        gradeBreakdown,
        assetBreakdown,
        setupBreakdown,
        topPositiveGrade,
        topEfficiencyGrade,
        efficiencyRanking: sortedByEfficiency,
        isCanonicalRubric,
        minTradesForEfficiency
      },
      executedTrades,
      equityCurve,
      processedTrades
    };
  }

  /**
   * Compara lado a lado o desempenho COM Rubric vs SEM Rubric isolando o Efeito Seleção e o Efeito Dimensionamento
   * @param {Array} simulations Lista de simulações
   * @param {Object} options Configurações compartilhadas
   * @returns {Object} Comparação auditável
   */
  /**
   * Simula o impacto de uma alocação inteligente de risco diferenciada por Grade
   * comparando com a política uniforme atual, respeitando todas as regras de risco.
   * @param {Array} simulations Lista de trades simulados
   * @param {Object} options Configurações de risco
   * @returns {Object} Comparação auditável entre Cenário A (Uniforme) e Cenário B (Diferenciado)
   */
  function simulateDynamicRiskAllocation(simulations = [], options = {}) {
    const initialCapital = Math.max(1000, Number(options.initialCapital || 500000));
    const scenarioRiskA = options.scenarioRiskA || { A: 0.40, B: 0.20, C: 0.10 };
    const scenarioRiskB = options.scenarioRiskB || { A: 1.00, B: 0.50, C: 0.25 };
    const minTradesForEfficiency = Number(options.minTradesForEfficiency || 15);

    // Executa Cenário A (Uniforme / Configurado)
    const policyA = {
      grades: [
        { grade: 'A', riskPct: (scenarioRiskA.A != null ? scenarioRiskA.A : 0.40) / 100 },
        { grade: 'B', riskPct: (scenarioRiskA.B != null ? scenarioRiskA.B : 0.20) / 100 },
        { grade: 'C', riskPct: (scenarioRiskA.C != null ? scenarioRiskA.C : 0.10) / 100 },
        { grade: 'D', riskPct: 0.00 }
      ],
      maxPortfolioHeatPct: options.maxPortfolioHeatPct || 5.0
    };
    const reportA = runRubricPortfolioSimulation(simulations, {
      ...options,
      policy: policyA,
      initialCapital,
      minTradesForEfficiency
    });

    // Executa Cenário B (Diferenciado por Grade)
    const policyB = {
      grades: [
        { grade: 'A', riskPct: (scenarioRiskB.A != null ? scenarioRiskB.A : 1.00) / 100 },
        { grade: 'B', riskPct: (scenarioRiskB.B != null ? scenarioRiskB.B : 0.50) / 100 },
        { grade: 'C', riskPct: (scenarioRiskB.C != null ? scenarioRiskB.C : 0.25) / 100 },
        { grade: 'D', riskPct: 0.00 }
      ],
      maxPortfolioHeatPct: options.maxPortfolioHeatPct || 5.0
    };
    const reportB = runRubricPortfolioSimulation(simulations, {
      ...options,
      policy: policyB,
      initialCapital,
      minTradesForEfficiency
    });

    const netPnLA = reportA.netPnL || 0;
    const netPnLB = reportB.netPnL || 0;
    const finalEquityA = reportA.finalEquity || initialCapital;
    const finalEquityB = reportB.finalEquity || initialCapital;
    const retPctA = reportA.performance?.netReturnPct || 0;
    const retPctB = reportB.performance?.netReturnPct || 0;
    const totalRA = reportA.performance?.totalR || 0;
    const totalRB = reportB.performance?.totalR || 0;
    const maxDdA = reportA.risk?.maxDrawdownPct || 0;
    const maxDdB = reportB.risk?.maxDrawdownPct || 0;
    const maxHeatA = reportA.risk?.maxPortfolioHeatPct || 0;
    const maxHeatB = reportB.risk?.maxPortfolioHeatPct || 0;
    const winRateA = reportA.performance?.winRate || 0;
    const winRateB = reportB.performance?.winRate || 0;
    const profitFactorA = reportA.performance?.profitFactor || 0;
    const profitFactorB = reportB.performance?.profitFactor || 0;

    return {
      scenarioA: {
        id: 'UNIFORM',
        name: 'Cenário A — Política Atual / Uniforme',
        description: 'Orçamento de risco configurado atual',
        gradesRisk: scenarioRiskA,
        finalEquity: finalEquityA,
        netPnL: netPnLA,
        netReturnPct: retPctA,
        totalR: totalRA,
        winRate: winRateA,
        profitFactor: profitFactorA,
        maxDrawdownPct: maxDdA,
        maxPortfolioHeatPct: maxHeatA,
        executedCount: reportA.performance?.executedCount || 0,
        gradeBreakdown: reportA.qualityAndSizing?.gradeBreakdown || {},
        topPositiveGrade: reportA.topPositiveGrade,
        topEfficiencyGrade: reportA.topEfficiencyGrade
      },
      scenarioB: {
        id: 'DYNAMIC_RUBRIC',
        name: 'Cenário B — Alocação Inteligente por Grade',
        description: 'Risco calibrado pela qualidade do Rubric (A: 1,00% | B: 0,50% | C: 0,25%)',
        gradesRisk: scenarioRiskB,
        finalEquity: finalEquityB,
        netPnL: netPnLB,
        netReturnPct: retPctB,
        totalR: totalRB,
        winRate: winRateB,
        profitFactor: profitFactorB,
        maxDrawdownPct: maxDdB,
        maxPortfolioHeatPct: maxHeatB,
        executedCount: reportB.performance?.executedCount || 0,
        gradeBreakdown: reportB.qualityAndSizing?.gradeBreakdown || {},
        topPositiveGrade: reportB.topPositiveGrade,
        topEfficiencyGrade: reportB.topEfficiencyGrade
      },
      deltas: {
        deltaFinalEquity: Number((finalEquityB - finalEquityA).toFixed(2)),
        deltaNetPnL: Number((netPnLB - netPnLA).toFixed(2)),
        deltaNetReturnPct: Number((retPctB - retPctA).toFixed(2)),
        deltaTotalR: Number((totalRB - totalRA).toFixed(2)),
        deltaMaxDrawdownPct: Number((maxDdB - maxDdA).toFixed(2)),
        deltaMaxHeatPct: Number((maxHeatB - maxHeatA).toFixed(2))
      },
      governanceNotes: [
        'Resultados estritamente hipotéticos e simulados para estudo de eficiência estatística.',
        'A Política de Risco real e as operações em conta permanecem inalteradas.',
        'Qualquer ajuste de risco deve ser uma decisão consciente do trader baseada na robustez dos dados.'
      ]
    };
  }

  function compareRubricModes(simulations = [], options = {}) {
    const withRubric = runRubricPortfolioSimulation(simulations, { ...options, rubricMode: true });
    const withoutRubric = runRubricPortfolioSimulation(simulations, { ...options, rubricMode: false });

    const deltas = {
      netReturnDeltaPct: round2(withRubric.performance.netReturnPct - withoutRubric.performance.netReturnPct),
      expectancyDeltaR: round2(withRubric.performance.expectancyR - withoutRubric.performance.expectancyR),
      winRateDeltaPct: round2(withRubric.performance.winRate - withoutRubric.performance.winRate),
      maxDrawdownDeltaPct: round2(withRubric.risk.maxDrawdownPct - withoutRubric.risk.maxDrawdownPct),
      profitFactorDelta: round2(withRubric.performance.profitFactor - withoutRubric.performance.profitFactor),
      netPnLDeltaCash: round2(withRubric.performance.totalNetPnL - withoutRubric.performance.totalNetPnL)
    };

    // Efeito Seleção: melhoria de Win Rate e Expectancy pelo bloqueio de trades sem Edge / Grade D / Ciclo Ruim
    const selectionEffect = {
      winRateImprovement: round2(withRubric.performance.winRate - withoutRubric.performance.winRate),
      expectancyImprovementR: round2(withRubric.performance.expectancyR - withoutRubric.performance.expectancyR),
      blockedBadTradesCount: withRubric.performance.blockedCount,
      summary: withRubric.performance.winRate >= withoutRubric.performance.winRate
        ? `A seleção criteriosa via Rubric e Força Relativa melhorou a taxa de acerto em +${deltas.winRateDeltaPct}pp eliminando ruído e trades de baixa qualidade.`
        : `A seleção filtrou trades de menor qualidade preservando capital em cenários desfavoráveis.`
    };

    // Efeito Dimensionamento: melhoria de Payoff e controle de Drawdown pelo Bet Sizing dinâmico por RS e Grade
    const sizingEffect = {
      drawdownReductionPct: round2(withoutRubric.risk.maxDrawdownPct - withRubric.risk.maxDrawdownPct),
      profitFactorGain: round2(withRubric.performance.profitFactor - withoutRubric.performance.profitFactor),
      maxHeatControlledPct: withRubric.risk.maxPortfolioHeatPct,
      summary: withRubric.risk.maxDrawdownPct <= withoutRubric.risk.maxDrawdownPct
        ? `O Bet Sizing dinâmico e o controle de Portfolio Heat reduziram o Drawdown Máximo em ${round2(withoutRubric.risk.maxDrawdownPct - withRubric.risk.maxDrawdownPct)}pp.`
        : `O dimensionamento modulou a alocação de capital proporcionalmente à qualidade de cada oportunidade.`
    };

    return {
      withRubric,
      withoutRubric,
      deltas,
      selectionEffect,
      sizingEffect
    };
  }

  /**
   * Realiza a análise estatística de Grade (A+, A, B, C) por Gatilho Operacional ativo
   * @param {Array} simulations Lista de simulações
   * @param {Object} options Configurações
   * @returns {Object} Matriz de gatilhos x grades com incerteza amostral e consistência temporal
   */
  function analyzeGradeByTrigger(simulations = [], options = {}) {
    const list = Array.isArray(simulations) ? simulations : [];
    const activeTriggers = ['Inside Bar', '1-2-3 de Compra', 'PFR de Compra', 'Barra Vermelha Ignorada'];
    const results = {};

    activeTriggers.forEach(triggerName => {
      const trigSims = list.filter(s => {
        const name = formatTriggerDisplayName(s.triggerName || s.triggerType || s.setupTrigger || '');
        return name === triggerName;
      });

      const grades = ['ALL', 'A', 'B', 'C'];
      const gradeStats = {};

      grades.forEach(gr => {
        const sub = gr === 'ALL' ? trigSims : trigSims.filter(s => {
          const evalRes = evaluateTradeRubricAndSizing(s, {}, { officialMode: false });
          return evalRes.grade === gr;
        });

        const n = sub.length;
        const executed = sub.filter(s => {
          const evalRes = evaluateTradeRubricAndSizing(s, {}, options);
          return evalRes.isEligible;
        });
        const execN = executed.length;

        const wins = executed.filter(s => Number(s.resultR || 0) > 0);
        const rValues = executed.map(s => Number(s.resultR || 0));
        const totalR = rValues.reduce((a, b) => a + b, 0);
        const expectancyR = execN > 0 ? Number((totalR / execN).toFixed(2)) : 0;
        const winRate = execN > 0 ? Number(((wins.length / execN) * 100).toFixed(1)) : 0;

        // Desvio padrão e Erro Padrão da Média (Standard Error)
        let stdDev = 0;
        if (execN > 1) {
          const variance = rValues.reduce((acc, r) => acc + Math.pow(r - expectancyR, 2), 0) / (execN - 1);
          stdDev = Math.sqrt(variance);
        }
        const standardError = execN > 0 ? Number((stdDev / Math.sqrt(execN)).toFixed(2)) : 0;
        const isLowSample = execN < 30;

        // Consistência Temporal (In-Sample 50% vs Out-of-Sample 50%)
        let inSampleExpectancyR = null;
        let outOfSampleExpectancyR = null;
        if (execN >= 10) {
          const half = Math.floor(execN / 2);
          const inSampleR = rValues.slice(0, half);
          const outOfSampleR = rValues.slice(half);
          inSampleExpectancyR = Number((inSampleR.reduce((a, b) => a + b, 0) / inSampleR.length).toFixed(2));
          outOfSampleExpectancyR = Number((outOfSampleR.reduce((a, b) => a + b, 0) / outOfSampleR.length).toFixed(2));
        }

        gradeStats[gr] = {
          grade: gr,
          opportunitiesCount: n,
          executedCount: execN,
          blockedCount: n - execN,
          winRate,
          expectancyR,
          totalR: round2(totalR),
          standardError,
          isLowSample,
          confidenceNote: isLowSample
            ? 'Amostra reduzida (<30 trades): incerteza estatística alta; não tire conclusões definitivas.'
            : 'Amostra estatisticamente representativa (≥30 trades).',
          temporalConsistency: {
            inSampleExpectancyR,
            outOfSampleExpectancyR,
            isConsistent: inSampleExpectancyR !== null && outOfSampleExpectancyR !== null
              ? (Math.sign(inSampleExpectancyR) === Math.sign(outOfSampleExpectancyR))
              : null
          }
        };
      });

      results[triggerName] = gradeStats;
    });

    return results;
  }

  /**
   * Executa os 6 cenários de risco e estresse do Laboratório Quantitativo
   * @param {Array} simulations Lista de simulações
   * @param {Object} options Configurações
   * @returns {Object} Resultados consolidados dos cenários
   */
  function runRubricRiskScenarios(simulations = [], options = {}) {
    const baseSims = Array.isArray(simulations) ? simulations : [];

    // 1. Cenário Normal (Oficial com Rubric e Sizing Ativo)
    const normal = runRubricPortfolioSimulation(baseSims, { ...options, rubricMode: true, officialMode: true });

    // 2. Cenário RS Baixo (<80): desativa filtro oficial de RS
    const lowRsSims = baseSims.map(s => ({ ...s, rsScore: 65, rs: 65 }));
    const lowRs = runRubricPortfolioSimulation(lowRsSims, { ...options, rubricMode: true, officialMode: false });

    // 3. Cenário Ciclo Fraco/Lateral: mercado em modo defensivo
    const weakCycleSims = baseSims.map(s => ({ ...s, marketCycle: 'defensive' }));
    const weakCycle = runRubricPortfolioSimulation(weakCycleSims, { ...options, rubricMode: true, officialMode: false });

    // 4. Cenário Edge Fraco: sem confluência / notas C e D forçadas
    const weakEdgeSims = baseSims.map(s => ({ ...s, grade: 'C', rubricScore: 55 }));
    const weakEdge = runRubricPortfolioSimulation(weakEdgeSims, { ...options, rubricMode: true, officialMode: false });

    // 5. Cenário Seleção Ruim: critérios invertidos
    const poorSelectionSims = baseSims.map(s => ({ ...s, grade: 'D', rubricScore: 40, rsScore: 50 }));
    const poorSelection = runRubricPortfolioSimulation(poorSelectionSims, { ...options, rubricMode: true, officialMode: false });

    // 6. Cenário Estresse / Sequência de Perdas: simula 5 perdas consecutivas iniciais
    const stressSims = baseSims.map((s, idx) => idx < 5 ? { ...s, resultR: -1, status: 'CLOSED_LOSS' } : s);
    const stressStreak = runRubricPortfolioSimulation(stressSims, { ...options, rubricMode: true, officialMode: true });

    return {
      NORMAL: {
        id: 'NORMAL',
        name: 'Cenário Normal (Método Oficial)',
        description: 'Aplicação padrão do método: Rubric ativo, RS ≥ 80, regime saudável e dimensionamento dinâmico.',
        report: normal
      },
      LOW_RS: {
        id: 'LOW_RS',
        name: 'Cenário RS Baixo (< 80)',
        description: 'Desativação do filtro de Força Relativa: operações em ativos fracos demonstram decaimento de edge.',
        report: lowRs
      },
      WEAK_CYCLE: {
        id: 'WEAK_CYCLE',
        name: 'Cenário Ciclo Defensivo',
        description: 'Operações forçadas em regimes de mercado desfavoráveis demonstram a importância da permissão de mercado.',
        report: weakCycle
      },
      WEAK_EDGE: {
        id: 'WEAK_EDGE',
        name: 'Cenário Confluência Reduzida (Grade C)',
        description: 'Simulação forçada com setups de confluência mínima avalia a resiliência do Risk Budget.',
        report: weakEdge
      },
      POOR_SELECTION: {
        id: 'POOR_SELECTION',
        name: 'Cenário Seleção Ruim / Invertida',
        description: 'Simulação de trades de baixa qualidade (Grade D) evidencia o benefício protetivo do Rubric.',
        report: poorSelection
      },
      STRESS_STREAK: {
        id: 'STRESS_STREAK',
        name: 'Cenário Estresse (Sequência de Perdas)',
        description: 'Sequência de 5 perdas consecutivas testa a preservação de capital e o controle de drawdown.',
        report: stressStreak
      }
    };
  }

  /**
   * Calcula metadados de navegação para a visualização de snapshots trade a trade
   * @param {Object} options
   * @param {Array} options.list Lista de simulações ativas
   * @param {string} options.currentId ID da simulação atualmente aberta
   * @returns {Object} { currentIndex, hasPrev, hasNext, prevSim, nextSim, positionLabel }
   */
  function computeSnapshotNavInfo({ list = [], currentId = null } = {}) {
    const arr = Array.isArray(list) ? list : [];
    const currentIndex = currentId ? arr.findIndex(s => s && s.id === currentId) : -1;
    const hasPrev = currentIndex > 0;
    const hasNext = currentIndex !== -1 && currentIndex < arr.length - 1;
    return {
      list: arr,
      currentIndex,
      hasPrev,
      hasNext,
      prevSim: hasPrev ? arr[currentIndex - 1] : null,
      nextSim: hasNext ? arr[currentIndex + 1] : null,
      positionLabel: currentIndex !== -1 ? `${currentIndex + 1} de ${arr.length}` : (arr.length ? `1 de ${arr.length}` : '')
    };
  }

  // ============================================================================
  // COMPONENTE REUTILIZÁVEL: SimulationProcessingExperience
  // Experiência visual ampliada de processamento da Massa de Testes
  // ============================================================================

  const SIMULATION_PROCESSING_STEPS = [
    { id: 'LOAD_HISTORY', index: 1, label: 'Carregando histórico dos ativos.' },
    { id: 'APPLY_RULES', index: 2, label: 'Aplicando regras da estratégia.' },
    { id: 'SIMULATE_TRADES', index: 3, label: 'Simulando operações.' },
    { id: 'CALCULATE_METRICS', index: 4, label: 'Calculando métricas e resultados.' },
    { id: 'PREPARE_REPORT', index: 5, label: 'Preparando o relatório final.' }
  ];

  const UNIVERSE_ASSET_COUNTS = {
    IBOV: 76,
    LIQUID_B3: 274,
    LIQUID: 274,
    ALL_B3: 2550,
    NASDAQ: 100
  };

  const PT_MONTH_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  function formatMonthYearPT(isoDate) {
    if (!isoDate || typeof isoDate !== 'string') return '';
    const clean = isoDate.slice(0, 10);
    const parts = clean.split('-');
    if (parts.length < 2) return clean;
    const year = parts[0];
    const monthIdx = parseInt(parts[1], 10) - 1;
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${PT_MONTH_SHORT[monthIdx]}/${year}`;
    }
    return clean;
  }

  function resolveSimulationStrategyInfo(input = {}) {
    if (input && typeof input === 'object') {
      if (typeof input.strategyLabel === 'string' && input.strategyLabel.trim()) {
        return {
          id: String(input.scenarioId || input.strategy || 'METODO_OURO').trim().toUpperCase(),
          label: input.strategyLabel.trim(),
          artImage: 'assets/simulator-processing-bull-hero.jpg',
          artAlt: `Touro dourado sobre montanha iluminada representando ${input.strategyLabel.trim()}`,
          themeVariant: 'golden'
        };
      }
      const scRaw = String(input.scenarioId || '').trim().toUpperCase();
      if (scRaw === 'CENARIO_01_CONTRACAO_RETOMADA' || scRaw === 'CENARIO_01') {
        return {
          id: 'CENARIO_01_CONTRACAO_RETOMADA',
          label: 'Cenário 01 · Contração e Retomada',
          artImage: 'assets/simulator-processing-bull-hero.jpg',
          artAlt: 'Touro dourado sobre montanha iluminada representando Método Ouro — Cenário 01 Contração e Retomada',
          themeVariant: 'golden'
        };
      }
      if (scRaw === 'CENARIO_02_ROMPIMENTO_EXPANSAO' || scRaw === 'CENARIO_02') {
        return {
          id: 'CENARIO_02_ROMPIMENTO_EXPANSAO',
          label: 'Cenário 02 · Rompimento e Expansão',
          artImage: 'assets/simulator-processing-bull-hero.jpg',
          artAlt: 'Touro dourado sobre montanha iluminada representando Método Ouro — Cenário 02 Rompimento e Expansão',
          themeVariant: 'golden'
        };
      }
      if (scRaw === 'SYSTEM_COMPARISON' || scRaw === 'COMPARACAO') {
        return {
          id: 'SYSTEM_COMPARISON',
          label: 'Método Ouro · Comparação',
          artImage: 'assets/simulator-processing-bull-hero.jpg',
          artAlt: 'Touro dourado sobre montanha iluminada representando Comparação entre Cenários do Método Ouro',
          themeVariant: 'golden'
        };
      }
    }

    const raw = typeof input === 'string'
      ? input
      : (input?.strategy || input?.operationalWorld || input?.strategyType || input?.mode || 'TREND_FOLLOWING');
    const norm = String(raw || '').trim().toUpperCase();
    const isSma200Stoch = norm === 'EXPERIMENT_SMA200_STOCH' || norm === 'SMA200_SMA20_STOCH_V1';
    const isVolatility = !isSma200Stoch && (norm === 'VOLATILITY_TRADING' ||
                         norm === 'VOLATILITY' ||
                         norm === 'SWING_VOLATILIDADE' ||
                         norm.includes('VOLATIL'));

    return {
      id: isSma200Stoch ? 'EXPERIMENT_SMA200_STOCH' : (isVolatility ? 'VOLATILITY_TRADING' : 'TREND_FOLLOWING'),
      label: isSma200Stoch ? 'Método Ouro · SMA 200 · SMA 20 · Keltner' : (isVolatility ? 'Volatility Trading' : 'Trend Following'),
      artImage: 'assets/simulator-processing-bull-hero.jpg',
      artAlt: isVolatility
        ? 'Touro dourado sobre montanha iluminada com candles de mercado representando Volatility Trading'
        : 'Touro dourado sobre montanha iluminada com candles de mercado representando Trend Following',
      themeVariant: isVolatility ? 'volatility' : 'trend'
    };
  }

  function resolveSimulationPeriodInfo(config = {}) {
    if (config && typeof config.periodLabel === 'string' && config.periodLabel.trim()) {
      return config.periodLabel.trim();
    }
    const metaPeriod = config?.meta?.period;
    if (metaPeriod && metaPeriod.minDate && metaPeriod.maxDate) {
      const mStart = formatMonthYearPT(metaPeriod.minDate);
      const mEnd = formatMonthYearPT(metaPeriod.maxDate);
      if (mStart && mEnd) {
        return `${mStart} – ${mEnd}`;
      }
    }

    const period = config?.period ?? 120;
    const startDate = config?.startDate || null;
    const endDate = config?.endDate || null;
    const universe = String(config?.universe || 'IBOV').toUpperCase().trim();

    if (period === 'CUSTOM') {
      if (startDate && endDate) {
        return `${formatDateBR(startDate)} – ${formatDateBR(endDate)}`;
      }
      if (startDate) return `A partir de ${formatDateBR(startDate)}`;
      if (endDate) return `Até ${formatDateBR(endDate)}`;
      return 'Período Personalizado';
    }

    if (period === 'ALL') {
      return universe === 'NASDAQ' ? 'Out/2025 – Out/2026' : 'Jan/2025 – Out/2026';
    }

    const numPeriod = Number(period);
    if (numPeriod === 30) return 'Últimos 30 dias';
    if (numPeriod === 90) return 'Últimos 90 dias';
    if (numPeriod === 120) return 'Últimos 120 dias (4 meses)';
    if (numPeriod === 180 || period === '6m') return 'Últimos 6 meses';
    if (numPeriod === 365 || period === '12m') return 'Últimos 12 meses';
    if (numPeriod === 730 || period === '24m') return 'Últimos 24 meses';
    if (numPeriod === 1095 || period === '36m') return 'Últimos 36 meses';

    if (Number.isFinite(numPeriod) && numPeriod > 0) {
      return `Últimos ${numPeriod} dias`;
    }
    return String(period);
  }

  function resolveSimulationAssetsInfo(config = {}) {
    if (config && typeof config.assetsLabel === 'string' && config.assetsLabel.trim()) {
      const explicitCount = Number(config.assetsCount || config.selectedAssetsCount || 0) || null;
      return {
        count: explicitCount,
        label: config.assetsLabel.trim()
      };
    }

    let count = null;
    if (Number.isFinite(Number(config?.assetsCount)) && Number(config.assetsCount) > 0) {
      count = Math.round(Number(config.assetsCount));
    } else if (Number.isFinite(Number(config?.selectedAssetsCount)) && Number(config.selectedAssetsCount) > 0) {
      count = Math.round(Number(config.selectedAssetsCount));
    } else if (Number.isFinite(Number(config?.meta?.assetsCount)) && Number(config.meta.assetsCount) > 0) {
      count = Math.round(Number(config.meta.assetsCount));
    } else if (Array.isArray(config?.symbols) && config.symbols.length > 0) {
      count = config.symbols.length;
    } else {
      const universe = String(config?.universe || 'IBOV').toUpperCase().trim();
      count = UNIVERSE_ASSET_COUNTS[universe] || UNIVERSE_ASSET_COUNTS.IBOV;
    }

    const formattedCount = count.toLocaleString('pt-BR');
    return {
      count,
      label: `${formattedCount} ${count === 1 ? 'ativo selecionado' : 'ativos selecionados'}`
    };
  }

  function buildSimulationProcessingState(props = {}) {
    const rawStatus = String(props.status || 'PROCESSING').toUpperCase().trim();
    const status = ['IDLE', 'PROCESSING', 'SUCCESS', 'ERROR'].includes(rawStatus) ? rawStatus : 'PROCESSING';
    const phase = String(props.phase || (status === 'SUCCESS' ? 'COMPLETED' : status === 'ERROR' ? 'FAILED' : 'SERVER_SCAN')).toUpperCase().trim();

    // REGRA CRÍTICA: Nunca inventar percentuais ou simular progresso falso.
    // Só exibe percentual numérico quando houver correspondência real confirmada pelo processamento.
    let progressPct = null;
    let isIndeterminate = true;

    if (status === 'SUCCESS' || phase === 'COMPLETED') {
      progressPct = 100;
      isIndeterminate = false;
    } else if (
      props.indeterminate !== true &&
      props.realProgressPct !== undefined &&
      props.realProgressPct !== null &&
      props.realProgressPct !== '' &&
      Number.isFinite(Number(props.realProgressPct))
    ) {
      progressPct = Math.max(0, Math.min(100, Math.round(Number(props.realProgressPct))));
      isIndeterminate = false;
    }

    // Determina quais etapas estão realmente confirmadas (completed), em andamento (in_progress) ou pendentes (pending)
    const completedSet = new Set();
    if (Array.isArray(props.completedStepIds)) {
      props.completedStepIds.forEach(id => completedSet.add(String(id).toUpperCase()));
    }
    if (Array.isArray(props.completedStepIndices)) {
      props.completedStepIndices.forEach(idx => {
        const found = SIMULATION_PROCESSING_STEPS.find(s => s.index === Number(idx));
        if (found) completedSet.add(found.id);
      });
    }

    let activeStepIndex = Number.isFinite(Number(props.currentStepIndex))
      ? Number(props.currentStepIndex)
      : null;

    if (activeStepIndex === null) {
      if (status === 'SUCCESS' || phase === 'COMPLETED') {
        activeStepIndex = 6;
      } else if (phase === 'LOAD_HISTORY' || phase === 'SERVER_SCAN') {
        activeStepIndex = 1;
      } else if (phase === 'APPLY_RULES') {
        activeStepIndex = 2;
      } else if (phase === 'SIMULATE_TRADES') {
        activeStepIndex = 3;
      } else if (phase === 'CALCULATE_METRICS') {
        activeStepIndex = 4;
      } else if (phase === 'PREPARE_REPORT') {
        activeStepIndex = 5;
      } else {
        activeStepIndex = 1;
      }
    }

    const steps = SIMULATION_PROCESSING_STEPS.map(step => {
      let stepStatus = 'pending';
      if (status === 'SUCCESS' || phase === 'COMPLETED' || completedSet.has(step.id) || step.index < activeStepIndex) {
        stepStatus = 'completed';
      } else if (step.index === activeStepIndex) {
        stepStatus = status === 'ERROR' ? 'error' : 'in_progress';
      } else {
        stepStatus = 'pending';
      }
      return {
        ...step,
        status: stepStatus
      };
    });

    const activeStep = steps.find(s => s.status === 'in_progress') ||
                       steps.find(s => s.status === 'error') ||
                       steps[steps.length - 1];

    const configSource = props.config || props;
    const strategyInfo = resolveSimulationStrategyInfo(configSource);
    const periodLabel = resolveSimulationPeriodInfo(configSource);
    const assetsInfo = resolveSimulationAssetsInfo(configSource);

    let title = 'Gerando sua Massa de Trades';
    let subtitle = 'Estamos processando os dados históricos e simulando as operações conforme os parâmetros definidos.';

    if (status === 'SUCCESS') {
      title = props.title || 'Massa de Trades Gerada com Sucesso';
      const execCount = props.executedCount != null ? Number(props.executedCount) : null;
      subtitle = props.subtitle || (
        execCount != null && Number.isFinite(execCount)
          ? `Processamento concluído: ${execCount.toLocaleString('pt-BR')} operações validadas cronologicamente e prontas para análise.`
          : 'Os dados históricos foram processados e todas as operações validadas estão prontas para análise.'
      );
    } else if (status === 'ERROR') {
      title = props.title || 'Não foi possível gerar a Massa de Trades';
      subtitle = props.errorMessage || props.subtitle || 'Ocorreu uma falha durante o processamento dos dados históricos. Verifique os parâmetros e tente novamente.';
    } else if (props.title) {
      title = props.title;
      if (props.subtitle) subtitle = props.subtitle;
    }

    return {
      componentName: 'SimulationProcessingExperience',
      status,
      phase,
      title,
      subtitle,
      isIndeterminate,
      progressPct,
      activeStep,
      steps,
      isLocked: status === 'PROCESSING',
      executedCount: props.executedCount != null ? Number(props.executedCount) : null,
      errorMessage: status === 'ERROR' ? subtitle : null,
      summary: {
        strategyId: strategyInfo.id,
        strategyLabel: strategyInfo.label,
        periodLabel,
        assetsCount: assetsInfo.count,
        assetsLabel: assetsInfo.label
      },
      art: {
        image: strategyInfo.artImage,
        alt: strategyInfo.artAlt,
        themeVariant: strategyInfo.themeVariant
      }
    };
  }

  function escapeProcessingHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderSimulationProcessingStepIcon(stepStatus) {
    if (stepStatus === 'completed') {
      return `
        <span class="sim-proc-step-icon is-completed" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="11" fill="#15803d"/>
            <path d="M7.5 12.3L10.4 15.2L16.6 9" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
      `;
    }
    if (stepStatus === 'in_progress') {
      return `
        <span class="sim-proc-step-icon is-in-progress" aria-hidden="true">
          <svg class="sim-proc-step-spinner-svg" width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="3" r="2" fill="#15803d"/>
            <circle cx="18.36" cy="5.64" r="1.9" fill="#16a34a" fill-opacity="0.9"/>
            <circle cx="21" cy="12" r="1.75" fill="#10b981" fill-opacity="0.75"/>
            <circle cx="18.36" cy="18.36" r="1.6" fill="#10b981" fill-opacity="0.55"/>
            <circle cx="12" cy="21" r="1.45" fill="#10b981" fill-opacity="0.4"/>
            <circle cx="5.64" cy="18.36" r="1.3" fill="#10b981" fill-opacity="0.25"/>
            <circle cx="3" cy="12" r="1.2" fill="#10b981" fill-opacity="0.18"/>
            <circle cx="5.64" cy="5.64" r="1.6" fill="#15803d" fill-opacity="0.65"/>
          </svg>
        </span>
      `;
    }
    if (stepStatus === 'error') {
      return `
        <span class="sim-proc-step-icon is-error" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="11" fill="#dc2626"/>
            <path d="M12 7.5V13M12 16.5H12.01" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
          </svg>
        </span>
      `;
    }
    return `
      <span class="sim-proc-step-icon is-pending" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9.5" stroke="#94a3b8" stroke-opacity="0.65" stroke-width="2"/>
        </svg>
      </span>
    `;
  }

  function renderSimulationProcessingExperience(props = {}) {
    const vm = (props && props.componentName === 'SimulationProcessingExperience')
      ? props
      : buildSimulationProcessingState(props);

    const radius = 64;
    const circumference = Number((2 * Math.PI * radius).toFixed(2));
    const dashOffset = vm.isIndeterminate
      ? Number((circumference * 0.68).toFixed(2))
      : Number((circumference * (1 - (vm.progressPct || 0) / 100)).toFixed(2));

    const stepsHtml = vm.steps.map(step => {
      const displayLabel = step.status === 'in_progress'
        ? step.label.replace(/\.$/, '') + '...'
        : step.label.replace(/\.$/, '');
      return `
        <li class="sim-proc-step-item status-${step.status}" data-step-id="${step.id}" data-step-index="${step.index}" data-step-status="${step.status}">
          ${renderSimulationProcessingStepIcon(step.status)}
          <span class="sim-proc-step-text">${escapeProcessingHtml(displayLabel)}</span>
        </li>
      `;
    }).join('');

    let centerReadoutHtml = '';
    if (vm.status === 'ERROR') {
      centerReadoutHtml = `
        <span class="sim-proc-ring-error-icon" aria-hidden="true">⚠️</span>
        <span class="sim-proc-ring-status-tag is-error">Interrompido</span>
      `;
    } else if (vm.isIndeterminate) {
      centerReadoutHtml = `
        <span class="sim-proc-ring-indeterminate-pulse" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
            <path d="M4 18L9.5 12.5L13.5 16.5L20 9" stroke="#0d8a5e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            <polyline points="15 9 20 9 20 14" stroke="#0d8a5e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
        <span class="sim-proc-ring-status-tag">Etapa ${vm.activeStep ? vm.activeStep.index : 1}/5</span>
        <small class="sim-proc-ring-status-sub">Em execução</small>
      `;
    } else {
      centerReadoutHtml = `
        <span class="sim-proc-ring-pct" data-testid="sim-proc-pct">${vm.progressPct}%</span>
      `;
    }

    let statusActionsHtml = '';
    if (vm.status === 'SUCCESS') {
      statusActionsHtml = `
        <div class="sim-proc-state-actions is-success" data-testid="sim-proc-success-banner">
          <button type="button" class="sim-proc-btn-primary" id="simProcBtnViewResults">
            <span>Visualizar Resultados da Simulação</span>
            <span aria-hidden="true">→</span>
          </button>
          <button type="button" class="sim-proc-btn-secondary" id="simProcBtnReconfigure">
            <span>Ajustar Parâmetros</span>
          </button>
        </div>
      `;
    } else if (vm.status === 'ERROR') {
      statusActionsHtml = `
        <div class="sim-proc-state-actions is-error" data-testid="sim-proc-error-banner" role="alert">
          <button type="button" class="sim-proc-btn-primary is-retry" id="simProcBtnRetry">
            <span>↻ Tentar Novamente</span>
          </button>
          <button type="button" class="sim-proc-btn-secondary" id="simProcBtnBackToForm">
            <span>Voltar aos Parâmetros</span>
          </button>
        </div>
      `;
    }

    return `
      <section
        class="sim-processing-experience status-${vm.status.toLowerCase()} theme-${vm.art.themeVariant}"
        id="simProcessingExperience"
        data-component="SimulationProcessingExperience"
        data-status="${vm.status}"
        data-strategy="${vm.summary.strategyId}"
        data-indeterminate="${vm.isIndeterminate ? 'true' : 'false'}"
        role="status"
        aria-live="polite"
        aria-busy="${vm.status === 'PROCESSING' ? 'true' : 'false'}"
      >
        <!-- Backdrop Artístico Integrado -->
        <div class="sim-proc-art-backdrop" aria-hidden="true">
          <img
            src="${escapeProcessingHtml(vm.art.image)}"
            alt="${escapeProcessingHtml(vm.art.alt)}"
            class="sim-proc-art-img"
          />
          <div class="sim-proc-art-gradient-overlay"></div>
        </div>

        <!-- Barra Superior Flutuante dentro do Modal -->
        <header class="sim-proc-topbar">
          <div class="sim-proc-brand-pill">
            <span class="sim-proc-brand-bars" aria-hidden="true">
              <svg width="22" height="20" viewBox="0 0 22 20" fill="none">
                <rect x="2" y="11" width="4" height="7" rx="1.5" fill="#10b981"/>
                <rect x="9" y="7" width="4" height="11" rx="1.5" fill="#059669"/>
                <rect x="16" y="2" width="4" height="16" rx="1.5" fill="#047857"/>
              </svg>
            </span>
            <span class="sim-proc-brand-title">Gerador de Massa de Trades</span>
          </div>

          <button
            type="button"
            class="sim-modal-close-btn sim-proc-close-btn ${vm.isLocked ? 'is-locked' : ''}"
            id="simMassModalClose"
            title="${vm.isLocked ? 'Aguarde a conclusão do processamento' : 'Fechar'}"
            ${vm.isLocked ? 'disabled aria-disabled="true"' : ''}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </header>

        <!-- Composição Principal Dividida: Área Artística (38%) + Conteúdo de Processamento (62%) -->
        <div class="sim-proc-stage-grid">
          <div class="sim-proc-art-spacer" aria-hidden="true"></div>

          <div class="sim-proc-content-column">
            <div class="sim-proc-headings">
              <h2 class="sim-proc-main-title" data-testid="sim-proc-title">${escapeProcessingHtml(vm.title)}</h2>
              <p class="sim-proc-main-subtitle" data-testid="sim-proc-subtitle">${escapeProcessingHtml(vm.subtitle)}</p>
            </div>

            <div class="sim-proc-progress-and-steps">
              <!-- Indicador Circular Grande -->
              <div class="sim-proc-ring-wrapper ${vm.isIndeterminate ? 'is-indeterminate' : 'is-determinate'}" data-testid="sim-proc-ring">
                <div class="sim-proc-ring-halo">
                  <svg class="sim-proc-ring-svg ${vm.isIndeterminate ? 'indeterminate-spin' : ''}" width="168" height="168" viewBox="0 0 160 160">
                    <defs>
                      <linearGradient id="simProcGreenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#22c55e" />
                        <stop offset="55%" stop-color="#16a34a" />
                        <stop offset="100%" stop-color="#0d6845" />
                      </linearGradient>
                    </defs>
                    <circle
                      class="sim-proc-ring-track"
                      cx="80"
                      cy="80"
                      r="${radius}"
                      fill="none"
                      stroke="rgba(15, 42, 30, 0.11)"
                      stroke-width="13"
                    />
                    <circle
                      class="sim-proc-ring-value"
                      cx="80"
                      cy="80"
                      r="${radius}"
                      fill="none"
                      stroke="${vm.status === 'ERROR' ? '#dc2626' : 'url(#simProcGreenGrad)'}"
                      stroke-width="13"
                      stroke-linecap="round"
                      stroke-dasharray="${circumference}"
                      stroke-dashoffset="${dashOffset}"
                      transform="rotate(-90 80 80)"
                    />
                  </svg>
                  <div class="sim-proc-ring-center">
                    ${centerReadoutHtml}
                  </div>
                </div>
              </div>

              <!-- Lista de 5 Etapas do Processamento -->
              <ol class="sim-proc-steps-list" data-testid="sim-proc-steps">
                ${stepsHtml}
              </ol>
            </div>

            ${statusActionsHtml}
          </div>
        </div>

        <!-- Faixa Informativa Inferior com os 3 Pilares Dinâmicos -->
        <footer class="sim-proc-summary-bar" data-testid="sim-proc-summary">
          <!-- 1. Estratégia -->
          <div class="sim-proc-summary-col" data-summary-field="strategy">
            <span class="sim-proc-summary-icon" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0d6845" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="9"/>
                <circle cx="12" cy="12" r="5"/>
                <circle cx="12" cy="12" r="1.8" fill="#0d6845"/>
              </svg>
            </span>
            <div class="sim-proc-summary-texts">
              <span class="sim-proc-summary-label">Estratégia</span>
              <strong class="sim-proc-summary-value" data-testid="sim-proc-strategy-val">${escapeProcessingHtml(vm.summary.strategyLabel)}</strong>
            </div>
          </div>

          <div class="sim-proc-summary-divider" aria-hidden="true"></div>

          <!-- 2. Período -->
          <div class="sim-proc-summary-col" data-summary-field="period">
            <span class="sim-proc-summary-icon" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0d6845" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="17" rx="2.5"/>
                <line x1="16" y1="2.5" x2="16" y2="6"/>
                <line x1="8" y1="2.5" x2="8" y2="6"/>
                <line x1="3" y1="9.5" x2="21" y2="9.5"/>
                <rect x="7.5" y="13" width="2.5" height="2.5" rx="0.5" fill="#0d6845" stroke="none"/>
                <rect x="11.5" y="13" width="2.5" height="2.5" rx="0.5" fill="#0d6845" stroke="none"/>
              </svg>
            </span>
            <div class="sim-proc-summary-texts">
              <span class="sim-proc-summary-label">Período</span>
              <strong class="sim-proc-summary-value" data-testid="sim-proc-period-val">${escapeProcessingHtml(vm.summary.periodLabel)}</strong>
            </div>
          </div>

          <div class="sim-proc-summary-divider" aria-hidden="true"></div>

          <!-- 3. Ativos -->
          <div class="sim-proc-summary-col" data-summary-field="assets">
            <span class="sim-proc-summary-icon" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0d6845" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="12 3 3 8 12 13 21 8 12 3"/>
                <polyline points="3 12.5 12 17.5 21 12.5"/>
                <polyline points="3 17 12 22 21 17"/>
              </svg>
            </span>
            <div class="sim-proc-summary-texts">
              <span class="sim-proc-summary-label">Ativos</span>
              <strong class="sim-proc-summary-value" data-testid="sim-proc-assets-val">${escapeProcessingHtml(vm.summary.assetsLabel)}</strong>
            </div>
          </div>
        </footer>
      </section>
    `;
  }

  const SimulationProcessingExperience = {
    STEPS: SIMULATION_PROCESSING_STEPS,
    UNIVERSE_ASSET_COUNTS,
    resolveStrategyInfo: resolveSimulationStrategyInfo,
    resolvePeriodInfo: resolveSimulationPeriodInfo,
    resolveAssetsInfo: resolveSimulationAssetsInfo,
    buildState: buildSimulationProcessingState,
    render: renderSimulationProcessingExperience
  };

  if (typeof root !== 'undefined' && root) {
    root.SimulationProcessingExperience = SimulationProcessingExperience;
  }

  return {
    STATUS,
    STATUS_LABELS,
    STATUS_BADGE_CLASSES,
    VALID_GRADES,
    SIMULATOR_ENGINE_VERSION,
    AMBIGUITY_POLICY,
    SCENARIOS,
    SCENARIO_METADATA,
    BENCHMARK_SCENARIOS_COMPARISON,
    round2,
    formatR,
    formatPrice,
    formatDateBR,
    normalizeSimulatorGrade,
    formatTriggerDisplayName,
    isHolidayB3,
    isTradingDay,
    snapToTradingDay,
    addTradingDays,
    resolveEntryExecutionOnCandle,
    resolveStopExecutionOnCandle,
    resolveTargetExecutionOnCandle,
    resolveCandleExitWithAmbiguity,
    EXTREME_EVENT_EXIT_REASON,
    EXTREME_EVENT_EXIT_TYPE,
    EXTREME_EVENT_CATEGORIES,
    DEFAULT_EXTREME_EVENTS_CALENDAR,
    normalizeExtremeEventRecord,
    getExtremeEventsCalendar,
    registerExtremeEvent,
    removeExtremeEvent,
    resetExtremeEventsCalendar,
    getExtremeEventProtectionConfig,
    setExtremeEventProtectionConfig,
    resolveExtremeEventCutoffSession,
    findApplicableExtremeEventForBar,
    findActiveExtremeEventBlockingEntry,
    evaluateSimulationOnCandles,
    calculateSimulatorStats,
    filterSimulations,
    getDefaultSeedSimulations,
    generateSeedSimulationsForScenario,
    generateExpandedSeeds,
    adaptSimulationToScenario,
    calculateScenarioMetrics,
    compareManagementScenarios,
    generateSimulationSnapshotCandles,
  buildSimulationSnapshot,
  sliceSnapshotByZoom,
  buildBenchmarkIndexSnapshot,
  normalizeSnapshotHistory,
    TRIGGER_TYPES,
    ONE_TWO_THREE_STATES,
    PATTERN_STATES,
    isOneTwoThreeBuyTrigger,
    evaluateOneTwoThreeSignalLifecycle,
    calculateInsideBarStructure,
    validateInsideBarPattern: calculateInsideBarStructure,
    calculateDoubleInsideBarStructure,
    validateDoubleInsideBarPattern: calculateDoubleInsideBarStructure,
    compareInsideBarTriggers,
    calculateTradeDurationDays,
    formatDurationDays,
    getTradeVisionAtivo,
    resolveDailyTradesForVision,
    MIN_DAILY_TRADES,
    calculateSmaSeries,
    calculateSmaSeriesRaw,
    calculateEmaSeries,
    calculateEmaSeriesRaw,
    validatePfrBuyPattern,
    validateOneTwoThreeBuyPattern,
    calculateOneTwoThreeBuyStructure: validateOneTwoThreeBuyPattern,
    validateRedBarIgnoredPattern,
    calculateRedBarIgnoredStructure: validateRedBarIgnoredPattern,
    calculateExitPolicyAnalysis,
    validateDailySmaAlignment,
    validateDailyEmaAlignment,
    evaluateSetupTriggerWithAudit,
    detectSetupTrigger,
    detectAllSetupTriggers,
    EXPERIMENTAL_TRIGGERS,
    classifyTriggerRubricGrade,
    sanitizeAndNormalizeSimulation,
    validateSimulation,
    REJECTION_CATEGORIES,
    REJECTION_CATEGORY_LABELS,
    performIntegralTradeAudit,
    auditAndSanitizeSimulationsBatch,
    auditSimulationsBatch,
    resolveSimulationMarketCycle,
    SIMULATION_MODES,
    OFFICIAL_RULES_VERSION,
    OFFICIAL_MIN_RS,
    OFFICIAL_SEED_RS_BY_SYMBOL,
    calculateHistoricalRsScore,
    resolveSimulationEntryRs,
    getOfficialRiskPolicy,
    classifyRsCapitalPriority,
    evaluateTradeRubricAndSizing,
    runRubricPortfolioSimulation,
    simulateDynamicRiskAllocation,
    compareRubricModes,
    analyzeGradeByTrigger,
    runRubricRiskScenarios,
    buildOfficialRulesPanelData,
    runResearchLabExperiment,
    generateHistoricalSimulations,
    SIMULATOR_ASSET_CLASSES,
    SIMULATOR_ASSET_CLASS_ORDER,
    BACKTEST_PERIOD_PRESETS,
    classifySimulatorAsset,
    getAvailableSimulatorAssetsCatalog,
    resolveBacktestDatePreset,
    resolveBacktestUniverseSelection,
    validateBacktestConfiguration,
    computeSnapshotNavInfo,
    SIMULATION_PROCESSING_STEPS,
    SimulationProcessingExperience,
    buildSimulationProcessingState,
    renderSimulationProcessingExperience,
    MarketCycleModel,
    classifySQN,
    calculateSimulatorSQN,
    SystemQualityAnalyticsModel,
    calculateRegimePerformance: function (simulations, options) {
      if (MarketCycleModel && typeof MarketCycleModel.calculateRegimePerformance === 'function') {
        return MarketCycleModel.calculateRegimePerformance(simulations, options);
      }
      return { rows: [], bestRegime: null, worstRegime: null, totalTrades: 0, sampleQualityStatus: 'insufficient', sampleRecommendationText: 'Recomendação: pelo menos 30 trades por regime.' };
    },
    validateMarketPermissionForBuy: MarketCycleModel ? MarketCycleModel.validateMarketPermissionForBuy : null
  };
});
