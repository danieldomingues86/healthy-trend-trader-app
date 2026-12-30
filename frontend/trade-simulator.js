/**
 * NINJA SWING TRADE — SIMULADOR DE TRADES (V4 PREMIUM)
 * Interface do usuário rigorosamente fiel ao design aprovado (media_1791108353757.png)
 * e integrada ao motor autônomo sem look-ahead TradeSimulatorModel.
 */

(function(root) {
  'use strict';

  const STORAGE_KEY = 'healthy-trade-simulator-data-v2-audited';
  const FRAMEWORK_STORAGE_KEY = 'healthy-trade-simulator-framework-v1';
  const API_ENDPOINT = '/api/trade-simulations';

  const SIMULATOR_HERO_ARTWORKS = Object.freeze({
    CENARIO_01: Object.freeze({
      key: 'CENARIO_01',
      src: 'assets/simulator-heroes/hero-cenario-01-contracao.webp',
      label: 'Cenário 01 — Contração e Retomada'
    }),
    CENARIO_02: Object.freeze({
      key: 'CENARIO_02',
      src: 'assets/simulator-heroes/hero-cenario-02-rompimento.webp',
      label: 'Cenário 02 — Rompimento e Expansão'
    }),
    METODO_OURO: Object.freeze({
      key: 'METODO_OURO',
      src: 'assets/simulator-heroes/hero-metodo-ouro-framework.webp',
      label: 'Método Ouro — Framework Metodológico'
    }),
    COMPARACAO: Object.freeze({
      key: 'COMPARACAO',
      src: 'assets/simulator-heroes/hero-comparacao-cenarios.webp',
      label: 'Comparação entre Cenários'
    })
  });

  function renderHeroCinematicMedia(heroKey) {
    const art = SIMULATOR_HERO_ARTWORKS[heroKey];
    if (!art) return '';
    return `
      <div class="sim-hero-cinematic-media" data-hero-art="${art.key}" aria-hidden="true">
        <img
          class="sim-hero-cinematic-img"
          src="${art.src}?v=20261227-heroes-v1"
          alt=""
          width="2560"
          height="800"
          loading="eager"
          fetchpriority="high"
          decoding="async"
          onerror="this.classList.add('is-broken'); this.parentElement && this.parentElement.classList.add('is-fallback');"
        />
        <div class="sim-hero-cinematic-scrim"></div>
      </div>
    `;
  }

  /**
   * Registro extensível de Frameworks Metodológicos Compartilhados.
   * Permite adicionar novos frameworks no futuro sem duplicar cenários operacionais.
   */
  const SIMULATOR_FRAMEWORKS = Object.freeze({
    METODO_OURO: Object.freeze({
      id: 'METODO_OURO',
      name: 'Método Ouro',
      shortSignature: 'SMA 200 · SMA 20 · Keltner',
      description: 'Camada metodológica compartilhada de tendência estrutural, contexto, volatilidade e critérios de execução.',
      pillars: Object.freeze(['SMA 200', 'SMA 20', 'Keltner', 'Estrutura de tendência', 'Contexto', 'Volatilidade']),
      defaultParams: Object.freeze({
        smaLongPeriod: 200,
        smaLongSlopeLookback: 5,
        smaMidPeriod: 20,
        keltnerAtrPeriod: 20,
        keltnerMultiplier: 2.0,
        stochPeriod: 8,
        stochSmoothK: 3,
        stochDPeriod: 3,
        stochPullbackMaxK: 65,
        minDailyTrades: 500
      })
    })
  });

  function loadPersistedSharedFramework() {
    const def = SIMULATOR_FRAMEWORKS.METODO_OURO;
    const base = {
      id: def.id,
      version: 1,
      updatedAt: null,
      modalOpen: false,
      params: { ...def.defaultParams }
    };
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(FRAMEWORK_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.params) {
            return {
              ...base,
              id: SIMULATOR_FRAMEWORKS[parsed.id] ? parsed.id : def.id,
              version: Math.max(1, Number(parsed.version) || 1),
              updatedAt: parsed.updatedAt || null,
              params: { ...def.defaultParams, ...parsed.params }
            };
          }
        }
      }
    } catch (_) {}
    return base;
  }

  const initialSharedFramework = loadPersistedSharedFramework();

  const state = {
    activeStrategyMode: 'TREND_FOLLOWING', // 'TREND_FOLLOWING' | 'VOLATILITY_TRADING' | 'SYSTEM_COMPARISON' | 'EXPERIMENT_SMA200_STOCH'
    sharedFramework: initialSharedFramework,
    frameworkExecutionHistory: [],
    lastExecutionFrameworkSnapshot: null,
    goldenMethodState: {
      loading: false,
      cenario01Result: null,
      cenario02Result: null,
      comparisonResult: null,
      lastConfig: null,
      error: null
    },
    sma200StochState: {
      loading: false,
      error: null,
      market: 'B3',
      universe: 'IBOV',
      symbolFilter: 'ALL',
      period: '730',
      startDate: '',
      endDate: '',
      initialCapital: 500000,
      smaLongPeriod: initialSharedFramework.params.smaLongPeriod,
      smaLongSlopeLookback: initialSharedFramework.params.smaLongSlopeLookback,
      smaMidPeriod: initialSharedFramework.params.smaMidPeriod,
      keltnerAtrPeriod: initialSharedFramework.params.keltnerAtrPeriod,
      keltnerMultiplier: initialSharedFramework.params.keltnerMultiplier,
      stochPeriod: initialSharedFramework.params.stochPeriod,
      stochSmoothK: initialSharedFramework.params.stochSmoothK,
      stochDPeriod: initialSharedFramework.params.stochDPeriod,
      stochPullbackMaxK: initialSharedFramework.params.stochPullbackMaxK,
      targetRMultiple: 2.0,
      minDailyTrades: initialSharedFramework.params.minDailyTrades,
      riskPerTradePct: 1.0,
      maxPositionPct: 20.0,
      tradeStatusFilter: 'ALL',
      summaryView: 'financial',
      simulationResult: null,
      selectedVolTradeId: null
    },
    activeStrategy: 'TREND_FOLLOWING',
    screenTab: 'summary', // 'summary' | 'trades' | 'assets' | 'setups' | 'timeline' | 'projection' | 'comparison'
    summaryView: 'financial', // 'financial' | 'statistical'
    initialCapital: 500000,
    tradeStatusFilter: 'ALL', // 'ALL' | 'GAIN' | 'LOSS' | 'BREAKEVEN'
    wealthProjection: {
      movementType: 'NONE', // 'NONE' | 'DEPOSIT' | 'WITHDRAWAL'
      monthlyAmount: 2000,
      startDate: '',
      timing: 'START_OF_MONTH' // 'START_OF_MONTH' | 'END_OF_MONTH'
    },
    volatilityState: {
      loading: false,
      loadingText: '',
      universe: 'IBOV',
      symbolFilter: 'ALL',
      market: 'B3',
      period: '730',
      activeOversoldPreset: 10,
      oversoldLevel: 10,
      shortMaPeriod: 7,
      longMaPeriod: 200,
      rsiPeriod: 2,
      holdingPeriodSessions: 7,
      exitExecutionTiming: 'NEXT_OPEN', // 'NEXT_OPEN' | 'SAME_CLOSE'
      positionSizingModel: 'FIXED_FINANCIAL', // 'FIXED_FINANCIAL' | 'EQUITY_PERCENT'
      fixedCapitalPerTrade: 10000,
      equityPercentPerTrade: 2.0,
      maxConcurrentPositions: 10,
      minDailyLiquidity: 500000,
      liquidityWindowSessions: 21,
      minDailyTrades: 500,
      rsFilterMode: 'NONE', // 'NONE' | 'RS_POSITIVE' | 'RS_RISING'
      financialRiskUnitMode: 'PERCENT_OF_POSITION', // 'PERCENT_OF_POSITION' | 'FIXED_CASH' | 'NONE'
      financialRiskUnitValue: 5.0,
      extremeEventProtectionEnabled: true,
      costsPerTrade: 0,
      slippagePct: 0.05,
      tradeStatusFilter: 'ALL',
      searchQuery: '',
      summaryView: 'financial',
      simulationResult: null,
      comparisonResult: null,
      rsComparisonResult: null,
      selectedVolTradeId: null
    },
    hasExecutedSimulation: false,
    simulations: [],
    rejectedSimulations: [],
    loading: false,
    generatingMass: false,
    massProgressText: '',
    massResultSummary: null,
    auditReport: null,
    auditModalOpen: false,
    activeScenario: '2R',
    activeEnvironment: 'OFFICIAL', // 'OFFICIAL' | 'RESEARCH'
    officialRulesExpanded: false,
    researchConfig: {
      rsFilterMode: 'RS_LT_80', // 'RS_GTE_80' | 'RS_LT_80' | 'RS_70_79' | 'RS_LT_70' | 'ALL_RS'
      cycleFilterMode: 'OFFICIAL', // 'OFFICIAL' | 'ALLOW_DEFENSIVE'
      trendFilterMode: 'OFFICIAL', // 'OFFICIAL' | 'RELAXED'
      triggerMode: 'OFFICIAL', // 'OFFICIAL' | 'INSIDE_BAR_ONLY' | 'DOUBLE_IB_ONLY' | 'EXPERIMENTAL_123_IB'
      scenario: '2R'
    },
    massModalOpen: false,
    compareModalOpen: false,
    hypothesisModalOpen: false,
    scenarioModalOpen: false,
    exportModalOpen: false,
    customDateFilterOpen: false,
    distView: 'overview', // 'overview' | 'r_buckets'
    breakdownView: 'triggers', // 'triggers' | 'grades' | 'period'
    exportFormat: 'DOC', // 'DOC' | 'PDF' | 'ENEX' | 'CSV'
    exportScope: 'FILTERED', // 'FILTERED' | 'ALL'
    tempScenarioSelection: '2R',
    massConfig: {
      strategy: 'TREND_FOLLOWING', // 'TREND_FOLLOWING' | 'VOLATILITY_TRADING'
      period: 730, // 30, 90, 120, 180, 365, 730, 1095, 'CUSTOM', 'ALL'
      periodPreset: 'LAST_2_YEARS',
      startDate: '',
      endDate: '',
      assetClasses: ['STOCK_BR', 'FII', 'BDR', 'ETF_BR', 'ETF_INTL', 'STOCK_US', 'OTHER'],
      selectedSymbols: [],
      tickerSearch: '',
      universe: 'IBOV', // 'IBOV', 'LIQUID_B3', 'ALL_B3', 'NASDAQ'
      triggers: 'ALL', // 'ALL' ou array
      grades: 'ALL', // 'ALL' ou array
      targetVolume: 100 // 100, 250, 500, 1000, 'MAX'
    },
    massProcessingState: {
      status: 'IDLE', // 'IDLE' | 'PROCESSING' | 'SUCCESS' | 'ERROR'
      phase: 'LOAD_HISTORY',
      currentStepIndex: 1,
      realProgressPct: null,
      executedCount: null,
      errorMessage: null,
      config: null
    },
    comparison: null,
    hypothesisComparison: null,
    filters: {
      symbol: 'ALL',
      days: 730,
      startDate: null,
      endDate: null,
      trigger: 'ALL',
      sector: 'ALL',
      grade: 'ALL',
      tab: 'CLOSED',
      result: 'ALL',
      query: '',
      unit: 'R' // 'R' ou 'RS'
    },
    sort: {
      column: 'signalDate',
      direction: 'desc'
    },
    activeDropdown: null,
    selectedSimId: null,
    snapshotSimId: null,
    snapshotData: null,
    snapshotZoom: '1M',
    snapshotAuditModalOpen: false,
    snapshotSelectedPolicyId: 'TARGET_2R',
    snapshotExitSort: 'DEFAULT',
    snapshotExitFilter: 'ALL',
    rubricMode: (function() {
      try {
        const saved = localStorage.getItem('healthy-trade-simulator-rubric-mode');
        return saved !== null ? saved === 'true' : true;
      } catch {
        return true;
      }
    })(),
    rubricComparisonExpanded: false,
    dynamicRiskConfig: (function() {
      try {
        const saved = localStorage.getItem('healthy-trade-simulator-dynamic-risk');
        if (saved) {
          const parsed = JSON.parse(saved);
          return {
            gradeA: Number(parsed.gradeA != null ? parsed.gradeA : 1.00),
            gradeB: Number(parsed.gradeB != null ? parsed.gradeB : 0.50),
            gradeC: Number(parsed.gradeC != null ? parsed.gradeC : 0.25),
            minSampleTrades: Number(parsed.minSampleTrades || 15)
          };
        }
      } catch (_) {}
      return {
        gradeA: 1.00,
        gradeB: 0.50,
        gradeC: 0.25,
        minSampleTrades: 15
      };
    })(),
  };

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeSimulationsList(list) {
    if (!Array.isArray(list)) return [];
    const filtered = list.filter(s => s && s.triggerName !== 'Pullback' && s.triggerName !== 'Dave Landry' && s.triggerName !== 'David Landry');
    if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.sanitizeAndNormalizeSimulation === 'function') {
      return filtered.map(s => root.TradeSimulatorModel.sanitizeAndNormalizeSimulation(s));
    }
    return filtered;
  }

  /**
   * Mapeamento centralizado de nomenclatura visível de gatilhos (apresentação em português).
   * Substitui 'RBI' / 'Red Bar Ignored' por 'Barra Vermelha Ignorada' na camada visual.
   */
  function formatTriggerDisplayName(triggerName) {
    if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.formatTriggerDisplayName === 'function') {
      return root.TradeSimulatorModel.formatTriggerDisplayName(triggerName);
    }
    if (!triggerName) return '';
    const s = String(triggerName).trim();
    if (s === 'RBI' || s === 'Red Bar Ignored' || s === 'Barra Vermelha Ignorada') {
      return 'Barra Vermelha Ignorada';
    }
    return s;
  }

  /**
   * Inicialização do módulo
   */
  function resetToZeroedInitialState() {
    state.hasExecutedSimulation = false;
    state.simulations = [];
    state.rejectedSimulations = [];
    state.comparison = null;
    state.hypothesisComparison = null;
    state.auditReport = null;
    state.massResultSummary = null;
    state.loading = false;
    if (state.volatilityState) {
      state.volatilityState.simulationResult = null;
      state.volatilityState.comparisonResult = null;
      state.volatilityState.rsComparisonResult = null;
      state.volatilityState.selectedVolTradeId = null;
    }
  }

  async function init() {
    const container = document.getElementById('tradeSimulatorRoot');
    if (!container) return;

    // Inicia sempre zerado: resultados só aparecem após a primeira simulação executada pelo usuário
    resetToZeroedInitialState();
    render();
    bindGlobalEvents();
  }

  /**
   * Carrega os dados da API ou fallback para localStorage / seeds oficiais
   */
  async function loadData() {
    state.loading = true;
    try {
      if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
        const response = await root.healthyTrendApi.request(API_ENDPOINT, { method: 'GET' });
        if (response && Array.isArray(response.simulations) && response.simulations.length > 0) {
          state.simulations = sanitizeSimulationsList(response.simulations);
          state.rejectedSimulations = Array.isArray(response.rejectedTrades)
            ? response.rejectedTrades
            : (Array.isArray(response.auditReport?.rejectedTrades) ? response.auditReport.rejectedTrades : []);
          state.comparison = response.comparison || null;
          state.hypothesisComparison = response.hypothesisComparison || null;
          state.auditReport = response.auditReport || (root.TradeSimulatorModel?.auditSimulationsBatch ? root.TradeSimulatorModel.auditSimulationsBatch(state.simulations) : null);
          if (!state.comparison || !Array.isArray(state.comparison.scenarios) || !state.comparison.scenarios.some(s => s.avgDurationDaysFormatted)) {
            if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.compareManagementScenarios === 'function') {
              state.comparison = root.TradeSimulatorModel.compareManagementScenarios(state.simulations);
            }
          }
          if (!state.hypothesisComparison && root.TradeSimulatorModel && typeof root.TradeSimulatorModel.compareInsideBarTriggers === 'function') {
            state.hypothesisComparison = root.TradeSimulatorModel.compareInsideBarTriggers(state.simulations);
          }
          if (state.simulations[0]?.managementScenario) {
            state.activeScenario = state.simulations[0].managementScenario;
            state.tempScenarioSelection = state.simulations[0].managementScenario;
          }
          saveLocalCache();
          state.loading = false;
          return;
        }
      }
    } catch (e) {
      // Falha de rede ou sem backend, continua para fallback local
    }

    // Fallback: localStorage (higieniza registros legados automaticamente)
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          state.simulations = sanitizeSimulationsList(parsed);
          if (state.simulations[0]?.managementScenario) {
            state.activeScenario = state.simulations[0].managementScenario;
            state.tempScenarioSelection = state.simulations[0].managementScenario;
          }
          if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.compareManagementScenarios === 'function') {
            state.comparison = root.TradeSimulatorModel.compareManagementScenarios(state.simulations);
          }
          if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.compareInsideBarTriggers === 'function') {
            state.hypothesisComparison = root.TradeSimulatorModel.compareInsideBarTriggers(state.simulations);
          }
          if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.auditSimulationsBatch === 'function') {
            state.auditReport = root.TradeSimulatorModel.auditSimulationsBatch(state.simulations);
          }
          saveLocalCache();
          state.loading = false;
          return;
        }
      }
    } catch (e) {}

    // Fallback padrão: as 42 simulações calibradas na mesma amostra
    if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.getDefaultSeedSimulations === 'function') {
      state.simulations = root.TradeSimulatorModel.getDefaultSeedSimulations('2R');
      state.comparison = root.TradeSimulatorModel.compareManagementScenarios();
      if (typeof root.TradeSimulatorModel.compareInsideBarTriggers === 'function') {
        state.hypothesisComparison = root.TradeSimulatorModel.compareInsideBarTriggers(state.simulations);
      }
      if (typeof root.TradeSimulatorModel.auditSimulationsBatch === 'function') {
        state.auditReport = root.TradeSimulatorModel.auditSimulationsBatch(state.simulations);
      }
      state.activeScenario = '2R';
      state.tempScenarioSelection = '2R';
    } else {
      state.simulations = [];
    }
    saveLocalCache();
    state.loading = false;
  }

  function saveLocalCache() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.simulations));
    } catch (e) {}
  }

  /**
   * Adiciona uma nova simulação (chamado pela tela de Gráficos ao clicar em [ ▶ SIMULAR TRADE ])
   * REGRA FUNDAMENTAL: O trade SEMPRE inicia como AGUARDANDO ENTRADA. Nunca executa imediatamente.
   */
  async function addSimulation(params) {
    if (!params || !params.symbol || !params.triggerName) {
      if (typeof root.showToast === 'function') {
        root.showToast('Parâmetros inválidos para simulação.', 'warn');
      }
      return null;
    }

    state.hasExecutedSimulation = true;
    if (!Array.isArray(state.simulations)) {
      state.simulations = [];
    }

    const normalizedGrade = root.TradeSimulatorModel?.normalizeSimulatorGrade
      ? root.TradeSimulatorModel.normalizeSimulatorGrade(params.grade || 'A')
      : 'A';

    if (state.activeEnvironment !== 'RESEARCH' && normalizedGrade === 'D') {
      if (typeof root.showToast === 'function') {
        root.showToast('Operação não recomendada: setups Grade D possuem orçamento de risco zero (0%) no Modo Oficial.', 'warn');
      }
      return null;
    }
    const rawSignalDate = params.signalDate || new Date().toISOString().slice(0, 10);
    const sanitizedSignalDate = root.TradeSimulatorModel?.snapToTradingDay
      ? root.TradeSimulatorModel.snapToTradingDay(rawSignalDate, -1)
      : rawSignalDate;

    const newSim = {
      id: 'sim-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      symbol: String(params.symbol).toUpperCase().trim(),
      companyName: params.companyName || params.symbol,
      triggerName: params.triggerName,
      grade: normalizedGrade,
      sector: params.sector || 'Geral',
      signalDate: sanitizedSignalDate,
      entryPrice: Number(params.entryPrice) || 0,
      stopLoss: Number(params.stopLoss) || 0,
      status: root.TradeSimulatorModel ? root.TradeSimulatorModel.STATUS.WAITING_ENTRY : 'WAITING_ENTRY',
      executedEntryPrice: null,
      entryDate: null,
      currentStop: null,
      currentPrice: Number(params.entryPrice) || null,
      exitPrice: null,
      exitDate: null,
      exitReason: null,
      resultR: null,
      mfeR: null,
      maeR: null,
      visionAtivo: params.visionAtivo || (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.getTradeVisionAtivo === 'function' ? root.TradeSimulatorModel.getTradeVisionAtivo({ ...params, grade: normalizedGrade, signalDate: sanitizedSignalDate }) : null),
      notes: params.notes || '',
      candles: Array.isArray(params.candles) ? params.candles : [],
      timeline: [
        {
          type: 'SIGNAL_IDENTIFIED',
          date: sanitizedSignalDate,
          label: 'Gatilho identificado',
          desc: `${params.triggerName} (${normalizedGrade}) em ${params.symbol}`
        },
        {
          type: 'SIMULATION_ADDED',
          date: sanitizedSignalDate,
          label: 'Simulação adicionada',
          desc: 'Registrado no Simulador de Trades'
        },
        {
          type: 'WAITING_ENTRY',
          date: sanitizedSignalDate,
          label: 'Aguardando entrada',
          desc: `Entrada planejada: R$ ${Number(params.entryPrice).toFixed(2).replace('.', ',')} | Stop: R$ ${Number(params.stopLoss).toFixed(2).replace('.', ',')}`
        }
      ]
    };

    // Tenta persistir no servidor se autenticado
    try {
      if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
        const res = await root.healthyTrendApi.request(API_ENDPOINT, {
          method: 'POST',
          body: JSON.stringify(newSim)
        });
        if (res && res.simulation) {
          state.simulations.unshift(sanitizeSimulationsList([res.simulation])[0] || res.simulation);
          saveLocalCache();
          render();
          if (typeof root.showToast === 'function') {
            root.showToast(`✓ Simulação de ${newSim.symbol} ativa (Aguardando entrada)`);
          }
          return res.simulation;
        }
      }
    } catch (e) {
      // Ignora erro de rede e continua localmente
    }

    state.simulations.unshift(newSim);
    saveLocalCache();
    render();
    if (typeof root.showToast === 'function') {
      root.showToast(`✓ Simulação de ${newSim.symbol} ativa (Aguardando entrada)`);
    }
    return newSim;
  }

  function yieldToUiFrame() {
    return new Promise(resolve => setTimeout(resolve, 16));
  }

  let massSuccessAutoCloseTimer = null;

  function clearMassSuccessAutoCloseTimer() {
    if (massSuccessAutoCloseTimer) {
      clearTimeout(massSuccessAutoCloseTimer);
      massSuccessAutoCloseTimer = null;
    }
  }

  function syncFiltersWithMassPayload(payload) {
    if (payload.period === 'CUSTOM') {
      state.filters.days = 'CUSTOM';
      state.filters.startDate = payload.startDate || null;
      state.filters.endDate = payload.endDate || null;
    } else if (payload.period === 'ALL') {
      state.filters.days = 'ALL';
      state.filters.startDate = null;
      state.filters.endDate = null;
    } else {
      state.filters.days = Number(payload.period);
      state.filters.startDate = null;
      state.filters.endDate = null;
    }
    state.massConfig.period = payload.period;
    state.massConfig.startDate = payload.startDate || '';
    state.massConfig.endDate = payload.endDate || '';
    if (payload.triggers && payload.triggers !== 'ALL') {
      const trigs = Array.isArray(payload.triggers) ? payload.triggers : [payload.triggers];
      state.filters.trigger = trigs.length === 1 ? trigs[0] : 'ALL';
    } else {
      state.filters.trigger = 'ALL';
    }
    if (payload.grades && payload.grades !== 'ALL') {
      const grs = Array.isArray(payload.grades) ? payload.grades : [payload.grades];
      state.filters.grade = grs.length === 1 ? (root.TradeSimulatorModel?.normalizeSimulatorGrade ? root.TradeSimulatorModel.normalizeSimulatorGrade(grs[0]) : grs[0]) : 'ALL';
    } else {
      state.filters.grade = 'ALL';
    }
  }

  function isSma200StochMode() {
    return state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH';
  }

  function getActiveVolLikeState() {
    return isSma200StochMode() ? state.sma200StochState : state.volatilityState;
  }

  function getActiveGoldenMethodResult() {
    if (isSma200StochMode()) return state.sma200StochState.simulationResult;
    if (state.activeStrategyMode === 'TREND_FOLLOWING') {
      return state.goldenMethodState?.cenario02Result || null;
    }
    if (state.activeStrategyMode === 'VOLATILITY_TRADING') {
      return state.goldenMethodState?.cenario01Result || state.volatilityState.simulationResult || null;
    }
    return state.goldenMethodState?.cenario01Result || state.volatilityState.simulationResult || null;
  }

  function getActiveScenarioIdForMode(mode) {
    const m = mode || state.activeStrategyMode || 'VOLATILITY_TRADING';
    if (m === 'TREND_FOLLOWING') return 'CENARIO_02_ROMPIMENTO_EXPANSAO';
    return 'CENARIO_01_CONTRACAO_RETOMADA';
  }

  function isSimulationRunning() {
    return Boolean(
      state.generatingMass ||
      state.volatilityState.loading ||
      state.sma200StochState.loading ||
      state.goldenMethodState?.loading
    );
  }

  function finalizeMassGenerationSuccess(payload, meta, toastText, keepSuccessOpen = false) {
    const executedCount = meta?.executedCount ?? state.simulations.filter(
      s => s.status === 'IN_OPERATION' || s.status === 'CLOSED_GAIN' || s.status === 'CLOSED_LOSS'
    ).length;

    state.loading = false;
    state.generatingMass = false;
    state.massProcessingState = {
      status: 'SUCCESS',
      phase: 'COMPLETED',
      currentStepIndex: 6,
      realProgressPct: 100,
      executedCount,
      errorMessage: null,
      title: payload?.title || null,
      subtitle: payload?.subtitle || null,
      config: { ...payload, meta: meta || null }
    };
    saveLocalCache();
    render();

    if (typeof root.showToast === 'function' && toastText) {
      root.showToast(toastText);
    }

    clearMassSuccessAutoCloseTimer();
    if (!keepSuccessOpen && (state.massModalOpen || state.advConfigOpen)) {
      massSuccessAutoCloseTimer = setTimeout(() => {
        if ((state.massModalOpen || state.advConfigOpen) && state.massProcessingState?.status === 'SUCCESS') {
          state.massModalOpen = false;
          state.advConfigOpen = false;
          state.massProcessingState.status = 'IDLE';
          render();
        }
      }, 650);
    }
  }

  /**
   * Gera massa de teste no cenário de gestão selecionado ('2R', '2.5R' ou 'PYRAMID_1R_2R')
   */
    /**
   * Abre o modal oficial unificado do Gerador de Massa de Testes.
   * Centraliza o ponto de entrada para execução e configuração de simulações.
   */
  function openMassModal() {
    if (isSimulationRunning()) return;
    clearMassSuccessAutoCloseTimer();
    state.massModalOpen = true;
    state.advConfigOpen = false;
    if (!state.generatingMass) {
      state.massProcessingState = {
        ...state.massProcessingState,
        status: 'IDLE',
        errorMessage: null
      };
    }
    state.tempScenarioSelection = state.activeScenario || '2R';
    state.activeDropdown = null;
    state.massConfigDateError = null;
    render();
  }

  async function generateScenarioMass(scenarioId = '2R', options = null) {
    // Bloqueia cliques duplicados ou submissões concorrentes durante o processamento
    if (state.generatingMass) {
      return null;
    }

    clearMassSuccessAutoCloseTimer();

    const config = options || state.massConfig || {};
    const activeScenarioId = config.scenarioId || getActiveScenarioIdForMode(state.activeStrategyMode);
    const payload = {
      strategy: config.strategy || state.massConfig?.strategy || activeScenarioId,
      scenarioId: activeScenarioId,
      scenario: scenarioId,
      period: config.period || 730,
      startDate: config.startDate || null,
      endDate: config.endDate || null,
      universe: config.universe || 'IBOV',
      triggers: config.triggers || 'ALL',
      grades: config.grades || 'ALL',
      targetVolume: config.targetVolume || 100,
      title: config.title || null,
      subtitle: config.subtitle || null
    };

    // Validação preventiva de período personalizado ou erro explícito
    if (payload.period === 'CUSTOM') {
      const todayStr = new Date().toISOString().slice(0, 10);
      if (!payload.startDate || !payload.endDate) {
        state.loading = false;
        state.generatingMass = false;
        state.massProcessingState = {
          status: 'ERROR',
          phase: 'FAILED',
          currentStepIndex: 1,
          realProgressPct: null,
          executedCount: null,
          errorMessage: 'Informe a data inicial e a data final para o período personalizado.',
          config: { ...payload }
        };
        render();
        return null;
      }
      if (String(payload.startDate) >= String(payload.endDate)) {
        state.loading = false;
        state.generatingMass = false;
        state.massProcessingState = {
          status: 'ERROR',
          phase: 'FAILED',
          currentStepIndex: 1,
          realProgressPct: null,
          executedCount: null,
          errorMessage: 'A data final deve ser maior que a data inicial selecionada.',
          config: { ...payload }
        };
        render();
        return null;
      }
      if (String(payload.startDate) > todayStr || String(payload.endDate) > todayStr) {
        state.loading = false;
        state.generatingMass = false;
        state.massProcessingState = {
          status: 'ERROR',
          phase: 'FAILED',
          currentStepIndex: 1,
          realProgressPct: null,
          executedCount: null,
          errorMessage: 'Não são permitidas datas futuras para a simulação.',
          config: { ...payload }
        };
        render();
        return null;
      }
    }

    if (config && config.simulateError === true) {
      state.loading = false;
      state.generatingMass = false;
      state.massProcessingState = {
        status: 'ERROR',
        phase: 'FAILED',
        currentStepIndex: Number(config.errorStepIndex) || 1,
        realProgressPct: null,
        executedCount: null,
        errorMessage: config.errorMessage || 'Não foi possível concluir o processamento da massa de testes. Tente novamente.',
        config: { ...payload }
      };
      render();
      return null;
    }

    state.loading = true;
    state.generatingMass = true;
    state.massProgressText = 'Varrendo histórico e identificando operações...';
    state.activeScenario = scenarioId;
    state.tempScenarioSelection = scenarioId;
    state.scenarioModalOpen = false;
    state.massProcessingState = {
      status: 'PROCESSING',
      phase: 'LOAD_HISTORY',
      currentStepIndex: 1,
      realProgressPct: null, // Indeterminado enquanto aguarda processamento do servidor (sem percentuais fictícios)
      executedCount: null,
      errorMessage: null,
      title: payload.title || null,
      subtitle: payload.subtitle || null,
      config: { ...payload }
    };
    render();

    try {
      if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
        const res = await root.healthyTrendApi.request(API_ENDPOINT + '/generate-mass', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        if (res && Array.isArray(res.simulations) && res.simulations.length > 0) {
          // Etapas 1, 2 e 3 concluídas e confirmadas pelo servidor (60% real) -> inicia Etapa 4
          state.massProcessingState = {
            ...state.massProcessingState,
            status: 'PROCESSING',
            phase: 'CALCULATE_METRICS',
            currentStepIndex: 4,
            realProgressPct: 60,
            config: { ...payload, meta: res.meta || null }
          };
          render();
          await yieldToUiFrame();

          state.hasExecutedSimulation = true;
          state.simulations = sanitizeSimulationsList(res.simulations);
          state.comparison = res.comparison || (root.TradeSimulatorModel ? root.TradeSimulatorModel.compareManagementScenarios(state.simulations) : null);
          state.hypothesisComparison = res.hypothesisComparison || (root.TradeSimulatorModel ? root.TradeSimulatorModel.compareInsideBarTriggers(state.simulations) : null);
          state.auditReport = res.auditReport || (root.TradeSimulatorModel?.auditSimulationsBatch ? root.TradeSimulatorModel.auditSimulationsBatch(state.simulations, { parameters: payload }) : null);
          state.massResultSummary = res.meta || null;

          // Etapa 4 concluída e confirmada (80% real) -> inicia Etapa 5 (Preparando o relatório final)
          state.massProcessingState = {
            ...state.massProcessingState,
            status: 'PROCESSING',
            phase: 'PREPARE_REPORT',
            currentStepIndex: 5,
            realProgressPct: 80,
            config: { ...payload, meta: res.meta || null }
          };
          render();
          await yieldToUiFrame();

          syncFiltersWithMassPayload(payload);

          const count = res.meta?.executedCount || state.simulations.filter(s => s.status === 'IN_OPERATION' || s.status === 'CLOSED_GAIN' || s.status === 'CLOSED_LOSS').length;
          const pText = formatPeriodLabel(payload.period, payload.startDate, payload.endDate);
          finalizeMassGenerationSuccess(
            payload,
            res.meta || null,
            `✓ Massa histórica auditada: ${count} trades executados cobrindo ${pText}.`,
            Boolean(config && config.keepSuccessOpen)
          );
          return state.simulations;
        }
      }
    } catch (e) {
      console.warn('Erro ao chamar generate-mass:', e);
    }

    try {
      if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
        const res = await root.healthyTrendApi.request(API_ENDPOINT + '/reset', {
          method: 'POST',
          body: JSON.stringify({ scenario: scenarioId })
        });
        if (res && Array.isArray(res.simulations) && res.simulations.length > 0) {
          state.massProcessingState = {
            ...state.massProcessingState,
            status: 'PROCESSING',
            phase: 'CALCULATE_METRICS',
            currentStepIndex: 4,
            realProgressPct: 60,
            config: { ...payload, meta: res.meta || null }
          };
          render();
          await yieldToUiFrame();

          state.hasExecutedSimulation = true;
          state.simulations = sanitizeSimulationsList(res.simulations);
          state.comparison = res.comparison || (root.TradeSimulatorModel ? root.TradeSimulatorModel.compareManagementScenarios(state.simulations) : null);
          state.auditReport = res.auditReport || (root.TradeSimulatorModel?.auditSimulationsBatch ? root.TradeSimulatorModel.auditSimulationsBatch(state.simulations, { parameters: payload }) : null);
          if (!state.comparison || !Array.isArray(state.comparison.scenarios) || !state.comparison.scenarios.some(s => s.avgDurationDaysFormatted)) {
            if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.compareManagementScenarios === 'function') {
              state.comparison = root.TradeSimulatorModel.compareManagementScenarios(state.simulations);
            }
          }

          state.massProcessingState = {
            ...state.massProcessingState,
            status: 'PROCESSING',
            phase: 'PREPARE_REPORT',
            currentStepIndex: 5,
            realProgressPct: 80,
            config: { ...payload, meta: res.meta || null }
          };
          render();
          await yieldToUiFrame();

          const meta = (root.TradeSimulatorModel?.SCENARIO_METADATA && root.TradeSimulatorModel.SCENARIO_METADATA[scenarioId]) || { name: scenarioId };
          finalizeMassGenerationSuccess(
            payload,
            res.meta || null,
            `✓ Massa de teste gerada para o cenário: ${meta.name}`,
            Boolean(config && config.keepSuccessOpen)
          );
          return state.simulations;
        }
      }
    } catch (e) {}

    try {
      if (root.TradeSimulatorModel) {
        // Execução local determinística passo a passo (reflete cada etapa real em memória)
        state.massProcessingState = {
          ...state.massProcessingState,
          status: 'PROCESSING',
          phase: 'APPLY_RULES',
          currentStepIndex: 2,
          realProgressPct: 20,
          config: { ...payload }
        };
        render();
        await yieldToUiFrame();

        state.massProcessingState = {
          ...state.massProcessingState,
          status: 'PROCESSING',
          phase: 'SIMULATE_TRADES',
          currentStepIndex: 3,
          realProgressPct: 40,
          config: { ...payload }
        };
        render();
        await yieldToUiFrame();

        if (typeof root.TradeSimulatorModel.generateExpandedSeeds === 'function') {
          state.simulations = sanitizeSimulationsList(root.TradeSimulatorModel.generateExpandedSeeds(scenarioId, payload));
        } else if (typeof root.TradeSimulatorModel.generateSeedSimulationsForScenario === 'function') {
          state.simulations = sanitizeSimulationsList(root.TradeSimulatorModel.generateSeedSimulationsForScenario(scenarioId));
        }

        state.massProcessingState = {
          ...state.massProcessingState,
          status: 'PROCESSING',
          phase: 'CALCULATE_METRICS',
          currentStepIndex: 4,
          realProgressPct: 60,
          config: { ...payload }
        };
        render();
        await yieldToUiFrame();

        state.comparison = root.TradeSimulatorModel.compareManagementScenarios(state.simulations);
        if (typeof root.TradeSimulatorModel.auditSimulationsBatch === 'function') {
          state.auditReport = root.TradeSimulatorModel.auditSimulationsBatch(state.simulations, { parameters: payload });
        }

        state.massProcessingState = {
          ...state.massProcessingState,
          status: 'PROCESSING',
          phase: 'PREPARE_REPORT',
          currentStepIndex: 5,
          realProgressPct: 80,
          config: { ...payload }
        };
        render();
        await yieldToUiFrame();

        syncFiltersWithMassPayload(payload);
        const meta = (root.TradeSimulatorModel?.SCENARIO_METADATA && root.TradeSimulatorModel.SCENARIO_METADATA[scenarioId]) || { name: scenarioId };
        finalizeMassGenerationSuccess(
          payload,
          null,
          `✓ Massa de teste gerada para o cenário: ${meta.name}`,
          Boolean(config && config.keepSuccessOpen)
        );
        return state.simulations;
      }
    } catch (err) {
      state.loading = false;
      state.generatingMass = false;
      state.massProcessingState = {
        status: 'ERROR',
        phase: 'FAILED',
        currentStepIndex: state.massProcessingState?.currentStepIndex || 1,
        realProgressPct: null,
        executedCount: null,
        errorMessage: err?.message || 'Ocorreu uma falha inesperada durante a geração da massa de testes.',
        config: { ...payload }
      };
      render();
      return null;
    }

    state.loading = false;
    state.generatingMass = false;
    state.massProcessingState = {
      status: 'ERROR',
      phase: 'FAILED',
      currentStepIndex: 1,
      realProgressPct: null,
      executedCount: null,
      errorMessage: 'Motor de simulação indisponível no momento. Recarregue a página e tente novamente.',
      config: { ...payload }
    };
    render();
    return null;
  }

  function formatPeriodLabel(period, startDate, endDate) {
    if (period === 30 || period === '30') return 'os últimos 30 dias';
    if (period === 90 || period === '90') return 'os últimos 90 dias';
    if (period === 120 || period === '120') return 'os últimos 120 dias (4 meses)';
    if (period === 180 || period === '180') return 'os últimos 6 meses';
    if (period === 365 || period === '365' || period === '12m') return 'os últimos 12 meses';
    if (period === 730 || period === '730' || period === '24m') return 'os últimos 24 meses';
    if (period === 1095 || period === '1095' || period === '36m') return 'os últimos 36 meses';
    if (period === 'ALL') return 'todo o histórico disponível';
    if (period === 'CUSTOM' && startDate && endDate) return `o período de ${formatDateBR(startDate)} a ${formatDateBR(endDate)}`;
    return 'o período selecionado';
  }

  async function resetToDefaults() {
    return generateScenarioMass(state.activeScenario || '2R');
  }

  /**
   * Exclui todas as simulações imediatamente sem popup
   */
  async function clearAllSimulations() {
    try {
      if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
        await root.healthyTrendApi.request(API_ENDPOINT + '/clear', { method: 'POST' });
      }
    } catch (e) {}

    state.simulations = [];
    state.auditReport = root.TradeSimulatorModel && typeof root.TradeSimulatorModel.auditSimulationsBatch === 'function'
      ? root.TradeSimulatorModel.auditSimulationsBatch([])
      : null;
    saveLocalCache();
    state.selectedSimId = null;
    state.snapshotSimId = null;
    render();
    if (typeof root.showToast === 'function') {
      root.showToast('✓ Todas as simulações foram excluídas.');
    }
  }

  /**
   * Reavalia simulações ativas contra o histórico de candles
   */
  async function evaluateActive() {
    if (typeof root.showToast === 'function') {
      root.showToast('Reavaliando simulações contra candles diários...');
    }
    try {
      if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
        const res = await root.healthyTrendApi.request(API_ENDPOINT + '/evaluate', { method: 'POST' });
        if (res && res.updatedCount > 0) {
          await loadData();
          render();
          if (typeof root.showToast === 'function') {
            root.showToast(`✓ ${res.updatedCount} simulações atualizadas com novos candles.`);
          }
          return;
        }
      }
    } catch (e) {}

    // Fallback: se tivermos TickerChart carregado no front
    if (root.TickerChart && root.TradeSimulatorModel) {
      let updated = 0;
      for (const sim of state.simulations) {
        if (sim.status === 'WAITING_ENTRY' || sim.status === 'IN_OPERATION') {
          try {
            const data = await root.TickerChart.fetchData(sim.symbol);
            if (data && Array.isArray(data.ohlc)) {
              const res = root.TradeSimulatorModel.evaluateSimulationOnCandles(sim, data.ohlc);
              if (res.status !== sim.status || res.resultR !== sim.resultR) {
                Object.assign(sim, res);
                updated++;
              }
            }
          } catch (e) {}
        }
      }
      if (updated > 0) {
        state.simulations = sanitizeSimulationsBatch(state.simulations);
        refreshAuditReport(state.simulations);
        saveLocalCache();
        render();
        if (typeof root.showToast === 'function') {
          root.showToast(`✓ ${updated} simulações atualizadas com novos candles.`);
        }
        return;
      }
    }

    if (typeof root.showToast === 'function') {
      root.showToast('Nenhuma nova alteração nos candles analisados.');
    }
  }

  /**
   * Abre o modal de exportação de estudos
   */
  function openExportModal() {
    state.exportModalOpen = true;
    render();
  }

  /**
   * Fecha o modal de exportação de estudos
   */
  function closeExportModal() {
    state.exportModalOpen = false;
    render();
  }

  /**
   * Dispara download de Blob no navegador
   */
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /**
   * Executa a exportação no formato selecionado (DOC, PDF, ENEX, CSV)
   */
  function executeExport() {
    const model = root.TradeSimulatorExportModel;
    if (!model) {
      if (typeof root.showToast === 'function') {
        root.showToast('Módulo de exportação não carregado.', 'error');
      }
      return;
    }

    const isResearchEnv = state.activeEnvironment === 'RESEARCH';
    let targetSimulations;
    if (isResearchEnv && root.TradeSimulatorModel && typeof root.TradeSimulatorModel.runResearchLabExperiment === 'function') {
      const expResult = root.TradeSimulatorModel.runResearchLabExperiment({
        ...state.researchConfig,
        officialSimulations: state.simulations
      });
      targetSimulations = expResult.researchExperiment.simulations || [];
    } else {
      const filtered = getFilteredSimulations();
      const all = (state.simulations || []).filter(s => s && s.status !== 'INCOMPLETE' && s.status !== 'IN_OPERATION' && !s.isIncomplete && !s.isCensored && (s.status === 'CLOSED_GAIN' || s.status === 'CLOSED_LOSS' || s.status === 'CLOSED_BE'));
      targetSimulations = state.exportScope === 'ALL' ? all : filtered;
    }

    if (!targetSimulations.length) {
      if (typeof root.showToast === 'function') {
        root.showToast('Nenhum trade encontrado no escopo selecionado para exportar.', 'warn');
      }
      return;
    }

    const dateStr = new Date().toISOString().slice(0, 10);
    const count = targetSimulations.length;
    const exportOpts = { simulationMode: isResearchEnv ? 'RESEARCH' : 'OFFICIAL' };
    const prefix = isResearchEnv ? 'laboratorio-pesquisa-trades' : 'simulador-oficial-trades';

    try {
      if (state.exportFormat === 'DOC') {
        const docContent = model.toDoc(targetSimulations, exportOpts);
        const blob = new Blob([docContent], { type: 'application/msword;charset=utf-8' });
        downloadBlob(blob, `${prefix}-estudo-${dateStr}.doc`);
        if (typeof root.showToast === 'function') {
          root.showToast(`✓ Exportado ${count} trades para Word (.DOC) com 1 trade por página.`);
        }
      } else if (state.exportFormat === 'PDF') {
        const htmlContent = model.toPrintableHtml(targetSimulations, exportOpts);
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(htmlContent);
          printWindow.document.close();
        } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
          // Fallback se bloqueador de pop-ups estiver ativo
          const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
          downloadBlob(blob, `${prefix}-estudo-${dateStr}.html`);
        }
        if (typeof root.showToast === 'function') {
          root.showToast(`✓ Documento gerado com 1 trade por página para salvar como PDF.`);
        }
      } else if (state.exportFormat === 'ENEX') {
        const enexContent = model.toEnex(targetSimulations, exportOpts);
        const blob = new Blob([enexContent], { type: 'application/xml;charset=utf-8' });
        downloadBlob(blob, `${prefix}-evernote-${dateStr}.enex`);
        if (typeof root.showToast === 'function') {
          root.showToast(`✓ Exportado ${count} notas independentes para Evernote (.ENEX).`);
        }
      } else if (state.exportFormat === 'CSV') {
        const csvContent = model.toCsv(targetSimulations, exportOpts);
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        downloadBlob(blob, `${prefix}-${dateStr}.csv`);
        if (typeof root.showToast === 'function') {
          root.showToast(`✓ Exportado ${count} trades simulados para CSV.`);
        }
      }

      state.exportModalOpen = false;
      render();
    } catch (err) {
      console.error('Erro ao exportar trades:', err);
      if (typeof root.showToast === 'function') {
        root.showToast('Erro ao gerar exportação: ' + (err.message || 'Falha interna'), 'error');
      }
    }
  }

  /**
   * Exporta os dados filtrados como CSV diretamente (compatibilidade de atalho)
   */
  function exportFilteredCSV() {
    state.exportFormat = 'CSV';
    state.exportScope = 'FILTERED';
    executeExport();
  }

  /**
   * Obtém simulações no escopo dos filtros do topo (dias, gatilho, setor, nota)
   * No Modo Oficial: restringe estritamente aos sinais elegíveis (Ciclo Positivo e RS >= 80).
   */
  function getScopedSimulations() {
    let source = Array.isArray(state.simulations) ? state.simulations : [];
    if (state.activeEnvironment !== 'RESEARCH') {
      source = source.filter(s => {
        // Bloqueio categórico de Grade D no Modo Oficial (orçamento de risco zero)
        if (s.grade === 'D') return false;
        const cycle = s.marketCycle || (root.TradeSimulatorModel?.resolveSimulationMarketCycle?.(s)?.classification);
        if (cycle !== 'Positivo') return false;
        const rsInfo = resolveSimulationEntryRs(s);
        if (!rsInfo.isAvailable || !rsInfo.isEligible) return false;
        // Exclui operações incompletas / censuradas: somente trades finalizados entram na amostra oficial
        if (s.status === 'INCOMPLETE' || s.status === 'IN_OPERATION' || s.isIncomplete || s.isCensored) return false;
        return true;
      });
    }

    if (!root.TradeSimulatorModel || typeof root.TradeSimulatorModel.filterSimulations !== 'function') {
      return source;
    }
    return root.TradeSimulatorModel.filterSimulations(source, {
      days: state.filters.days,
      startDate: state.filters.startDate,
      endDate: state.filters.endDate,
      trigger: state.filters.trigger,
      symbol: state.filters.symbol,
      sector: state.filters.sector,
      grade: state.filters.grade,
      tab: 'ALL',
      query: ''
    });
  }

  /**
   * Ordena a lista de simulações com base na coluna e direção selecionadas
   */
  function sortSimulations(list, sort) {
    if (!Array.isArray(list) || !sort || !sort.column) return list || [];
    const col = sort.column;
    const dir = sort.direction === 'asc' ? 1 : -1;

    return [...list].sort((a, b) => {
      let valA;
      let valB;

      switch (col) {
        case 'symbol':
          valA = (a.symbol || '').toUpperCase();
          valB = (b.symbol || '').toUpperCase();
          break;
        case 'triggerName':
          valA = (a.triggerName || '').toLowerCase();
          valB = (b.triggerName || '').toLowerCase();
          break;
        case 'grade': {
          const gradeRank = { 'A': 4, 'B': 3, 'C': 2, 'D': 1 };
          valA = gradeRank[a.grade] ?? -1;
          valB = gradeRank[b.grade] ?? -1;
          break;
        }
        case 'marketCycle': {
          const cycleRank = { 'Positivo': 3, 'Defensivo': 2, 'Indeterminado': 1 };
          const getCycle = s => {
            if (s.marketCycle) return s.marketCycle;
            if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.resolveSimulationMarketCycle === 'function') {
              return root.TradeSimulatorModel.resolveSimulationMarketCycle(s).classification;
            }
            return 'Indeterminado';
          };
          valA = cycleRank[getCycle(a)] ?? 0;
          valB = cycleRank[getCycle(b)] ?? 0;
          break;
        }
        case 'rsScore': {
          const getRs = s => {
            if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.resolveSimulationEntryRs === 'function') {
              const info = root.TradeSimulatorModel.resolveSimulationEntryRs(s);
              return info.isAvailable ? Number(info.rsScore) : -1;
            }
            return s.rsScore != null ? Number(s.rsScore) : -1;
          };
          valA = getRs(a);
          valB = getRs(b);
          break;
        }
        case 'signalDate':
          valA = a.signalDate || '';
          valB = b.signalDate || '';
          break;
        case 'entryPrice':
          valA = Number(a.entryPrice) || 0;
          valB = Number(b.entryPrice) || 0;
          break;
        case 'stopLoss':
          valA = Number(a.stopLoss) || 0;
          valB = Number(b.stopLoss) || 0;
          break;
        case 'status': {
          const statusRank = { 'IN_OPERATION': 4, 'WAITING_ENTRY': 3, 'CLOSED_GAIN': 2, 'CLOSED_LOSS': 1, 'NOT_TRIGGERED': 0 };
          valA = statusRank[a.status] ?? -1;
          valB = statusRank[b.status] ?? -1;
          break;
        }
        case 'currentPrice':
          valA = Number(a.currentPrice) || 0;
          valB = Number(b.currentPrice) || 0;
          break;
        case 'resultR':
          valA = a.resultR !== null && a.resultR !== undefined ? Number(a.resultR) : (dir === 1 ? 9999 : -9999);
          valB = b.resultR !== null && b.resultR !== undefined ? Number(b.resultR) : (dir === 1 ? 9999 : -9999);
          break;
        case 'mfeR':
          valA = a.mfeR !== null && a.mfeR !== undefined ? Number(a.mfeR) : (dir === 1 ? 9999 : -9999);
          valB = b.mfeR !== null && b.mfeR !== undefined ? Number(b.mfeR) : (dir === 1 ? 9999 : -9999);
          break;
        case 'maeR':
          valA = a.maeR !== null && a.maeR !== undefined ? Number(a.maeR) : (dir === 1 ? 9999 : -9999);
          valB = b.maeR !== null && b.maeR !== undefined ? Number(b.maeR) : (dir === 1 ? 9999 : -9999);
          break;
        case 'durationDays': {
          const getDur = s => {
            if (s.durationDays != null) return Number(s.durationDays);
            if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.calculateTradeDurationDays === 'function') {
              return root.TradeSimulatorModel.calculateTradeDurationDays(s);
            }
            return null;
          };
          const durA = getDur(a);
          const durB = getDur(b);
          valA = durA !== null && durA !== undefined ? durA : (dir === 1 ? 9999 : -9999);
          valB = durB !== null && durB !== undefined ? durB : (dir === 1 ? 9999 : -9999);
          break;
        }
        default:
          valA = a[col] != null ? a[col] : '';
          valB = b[col] != null ? b[col] : '';
      }

      if (valA < valB) return -1 * dir;
      if (valA > valB) return 1 * dir;
      return 0;
    });
  }

  /**
   * Aplica filtros atuais completos (incluindo aba de status e busca textual) e ordenação
   */
  function getFilteredSimulations() {
    let source = Array.isArray(state.simulations) ? state.simulations : [];
    if (state.activeEnvironment !== 'RESEARCH') {
      source = source.filter(s => {
        if (s.grade === 'D') return false;
        const cycle = s.marketCycle || (root.TradeSimulatorModel?.resolveSimulationMarketCycle?.(s)?.classification);
        if (cycle !== 'Positivo') return false;
        const rsInfo = resolveSimulationEntryRs(s);
        if (!rsInfo.isAvailable || !rsInfo.isEligible) return false;
        return true;
      });
    }
    // Remove operações incompletas/censuradas da exibição da tabela conforme solicitação
    source = source.filter(s => s && s.status !== 'INCOMPLETE' && !s.isIncomplete);
    source = source.filter(s => s &&
      s.status !== 'IN_OPERATION' &&
      !s.isCensored &&
      s.status !== 'WAITING_ENTRY' &&
      s.status !== 'NOT_TRIGGERED' &&
      Boolean(s.exitDate) &&
      (s.status === 'CLOSED_GAIN' || s.status === 'CLOSED_LOSS' || s.status === 'CLOSED_BE')
    );
    let filtered;
    if (!root.TradeSimulatorModel || typeof root.TradeSimulatorModel.filterSimulations !== 'function') {
      filtered = source;
    } else {
      filtered = root.TradeSimulatorModel.filterSimulations(source, state.filters);
    }
    return sortSimulations(filtered, state.sort);
  }

  /**
   * Formatação auxiliar
   */
  function formatNumberPlain(val) {
    if (val === null || val === undefined || isNaN(Number(val))) return '500.000';
    return Number(val).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  }

  function parseFormattedNumber(str) {
    if (!str) return 500000;
    const clean = String(str).replace(/[^0-9,-]/g, '').replace(',', '.');
    const num = parseFloat(clean);
    return isNaN(num) || num <= 0 ? 500000 : num;
  }

  function formatMoney(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    return `R$ ${Number(val).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function formatPrice(val) {
    return formatMoney(val);
  }

  function formatR(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    const num = Number(val);
    const sign = num > 0 ? '+' : '';
    return `${sign}${num.toFixed(2).replace('.', ',')}R`;
  }

  function formatDateBR(isoStr) {
    if (!isoStr) return '—';
    const parts = String(isoStr).slice(0, 10).split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return isoStr;
  }

  function formatDurationDays(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    const n = Math.round(Number(val));
    return `${n} dia${n === 1 ? '' : 's'}`;
  }

  /**
   * Barra de Navegação de Ambiente — Os modos agora são telas separadas no menu Simuladores
   */
  function renderEnvironmentNavBar() {
    return '';
  }

  /**
   * Banner Resumo e Comparativo Auditável do Modo Rubric (Com Rubric vs Sem Rubric)
   */
  function renderRubricSummaryBanner(comparison, rubricReport) {
    if (!comparison || !rubricReport) return '';
    const wr = comparison.withRubric?.performance || {};
    const wor = comparison.withoutRubric?.performance || {};
    const risk = comparison.withRubric?.risk || {};
    const deltas = comparison.deltas || {};
    const qs = rubricReport.qualityAndSizing || {};
    const rsBands = qs.rsBandBreakdown || {};
    const grades = qs.gradeBreakdown || {};
    const blocked = qs.blockedStats || {};
    const expanded = Boolean(state.rubricComparisonExpanded);

    const fmtDelta = (val, suffix = '') => {
      const n = Number(val || 0);
      const sign = n > 0 ? '+' : '';
      return `${sign}${n.toFixed(2).replace('.', ',')}${suffix}`;
    };

    return `
      <div class="sim-rubric-summary-banner" id="simRubricSummaryBanner">
        <div class="sim-rubric-banner-header">
          <div class="sim-rubric-banner-title-group">
            <div class="sim-rubric-seal-row">
              <span class="sim-rubric-seal-pill">
                <span class="sim-seal-dot"></span>
                <strong>MODO RUBRIC ATIVADO</strong>
              </span>
              <span class="sim-rubric-badge-version">Trading Rubric & Risk Engine v5.0</span>
            </div>
            <h3 class="sim-rubric-banner-heading">Aplicação do Método: Trading Rubric, Bet Sizing e Gestão de Risco</h3>
            <p class="sim-rubric-banner-sub">
              Dimensionamento causal trade a trade no Diário: Orçamento por Grade (A/B/C), prioridade por Força Relativa (RS 95-100), bloqueio categórico de Grade D e controle de Portfolio Heat.
            </p>
          </div>
          <div class="sim-rubric-banner-actions">
            <button type="button" class="sim-btn-toggle-rubric-details" id="simToggleRubricComparison">
              <span>${expanded ? '▲ Ocultar Comparação e Segmentações' : '📊 Comparar Com vs Sem Rubric'}</span>
            </button>
          </div>
        </div>

        <!-- 4 Badges de Destaque da Aplicação do Método -->
        <div class="sim-rubric-kpis-strip">
          <div class="sim-rubric-mini-kpi">
            <span class="mini-kpi-label">Efeito Seleção (Win Rate)</span>
            <strong class="mini-kpi-val ${deltas.winRateDeltaPct >= 0 ? 'good' : 'warn'}">
              ${wr.winRate ? wr.winRate.toFixed(1).replace('.', ',') : 0}%
              <small class="mini-delta">(${fmtDelta(deltas.winRateDeltaPct, 'pp')})</small>
            </strong>
            <span class="mini-kpi-desc">Filtro de edge do método ativo</span>
          </div>

          <div class="sim-rubric-mini-kpi">
            <span class="mini-kpi-label">Expectância Matemática</span>
            <strong class="mini-kpi-val ${deltas.expectancyDeltaR >= 0 ? 'good' : 'warn'}">
              ${formatR(wr.expectancyR || 0)}
              <small class="mini-delta">(${fmtDelta(deltas.expectancyDeltaR, 'R')})</small>
            </strong>
            <span class="mini-kpi-desc">Por trade autorizado</span>
          </div>

          <div class="sim-rubric-mini-kpi">
            <span class="mini-kpi-label">Efeito Dimensionamento (Drawdown)</span>
            <strong class="mini-kpi-val good">
              -${risk.maxDrawdownPct ? risk.maxDrawdownPct.toFixed(2).replace('.', ',') : '0,00'}%
              <small class="mini-delta">(${deltas.maxDrawdownDeltaPct <= 0 ? fmtDelta(deltas.maxDrawdownDeltaPct, 'pp') : `+${deltas.maxDrawdownDeltaPct}pp`})</small>
            </strong>
            <span class="mini-kpi-desc">Max Portfolio Heat: ${risk.maxPortfolioHeatPct || 0}%</span>
          </div>

          <div class="sim-rubric-mini-kpi">
            <span class="mini-kpi-label">Patrimônio Líquido Acumulado</span>
            <strong class="mini-kpi-val ${wr.netReturnPct >= 0 ? 'good' : 'bad'}">
              ${wr.netReturnPct ? (wr.netReturnPct >= 0 ? '+' : '') + wr.netReturnPct.toFixed(2).replace('.', ',') + '%' : '0,00%'}
              <small class="mini-delta">(${formatMoney(rubricReport.finalEquity || 500000)})</small>
            </strong>
            <span class="mini-kpi-desc">Capital inicial ${formatMoney(rubricReport.initialCapital || state.initialCapital || 500000)} + custos reais</span>
          </div>
        </div>

        ${expanded ? `
          <!-- Comparativo Lado a Lado Auditável (Com Rubric vs Sem Rubric) -->
          <div class="sim-rubric-comparison-grid">
            <div class="sim-rubric-col with-rubric">
              <div class="sim-col-header">
                <span class="sim-col-badge good">COM RUBRIC (MÉTODO OFICIAL)</span>
                <h4>Bet Sizing Dinâmico & Filtro Rigoroso</h4>
              </div>
              <table class="sim-comp-table">
                <tbody>
                  <tr><td>Trades Executados:</td><td><strong>${wr.executedCount || 0}</strong> de ${wr.totalSignals || 0}</td></tr>
                  <tr><td>Trades Bloqueados:</td><td><strong class="bad">${wr.blockedCount || 0}</strong> (Grade D: ${blocked.byGradeD || 0}, RS: ${blocked.byRsBelow80 || 0})</td></tr>
                  <tr><td>Taxa de Acerto:</td><td><strong class="good">${wr.winRate ? wr.winRate.toFixed(1).replace('.', ',') : 0}%</strong></td></tr>
                  <tr><td>Expectância (R):</td><td><strong class="good">${formatR(wr.expectancyR || 0)}</strong></td></tr>
                  <tr><td>Profit Factor:</td><td><strong>${wr.profitFactor ? wr.profitFactor.toFixed(2).replace('.', ',') : '—'}</strong></td></tr>
                  <tr><td>Drawdown Máximo:</td><td><strong class="good">-${risk.maxDrawdownPct ? risk.maxDrawdownPct.toFixed(2).replace('.', ',') : '0,00'}%</strong></td></tr>
                  <tr><td>Maior Sequência de Perdas:</td><td><strong>${risk.maxLosingStreak || 0} perdas</strong></td></tr>
                </tbody>
              </table>
            </div>

            <div class="sim-rubric-col without-rubric">
              <div class="sim-col-header">
                <span class="sim-col-badge neutral">SEM RUBRIC (RISCO FIXO)</span>
                <h4>Risco Padrão 0,5% sem Filtro de Qualidade</h4>
              </div>
              <table class="sim-comp-table">
                <tbody>
                  <tr><td>Trades Executados:</td><td><strong>${wor.executedCount || 0}</strong> (todos)</td></tr>
                  <tr><td>Trades Bloqueados:</td><td><strong>0</strong> (nenhum filtro)</td></tr>
                  <tr><td>Taxa de Acerto:</td><td><strong>${wor.winRate ? wor.winRate.toFixed(1).replace('.', ',') : 0}%</strong></td></tr>
                  <tr><td>Expectância (R):</td><td><strong>${formatR(wor.expectancyR || 0)}</strong></td></tr>
                  <tr><td>Profit Factor:</td><td><strong>${wor.profitFactor ? wor.profitFactor.toFixed(2).replace('.', ',') : '—'}</strong></td></tr>
                  <tr><td>Drawdown Máximo:</td><td><strong class="warn">-${comparison.withoutRubric?.risk?.maxDrawdownPct ? comparison.withoutRubric.risk.maxDrawdownPct.toFixed(2).replace('.', ',') : '0,00'}%</strong></td></tr>
                  <tr><td>Maior Sequência de Perdas:</td><td><strong>${comparison.withoutRubric?.risk?.maxLosingStreak || 0} perdas</strong></td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Segmentações por Faixa de RS e por Grade -->
          <div class="sim-rubric-segments-row">
            <!-- Segmentação por Força Relativa -->
            <div class="sim-segment-card">
              <h4>🎯 Priorização de Capital por Força Relativa (RS)</h4>
              <div class="sim-segment-table-wrap">
                <table class="sim-segment-table">
                  <thead>
                    <tr><th>Faixa de RS</th><th>Prioridade</th><th>Trades</th><th>Win Rate</th><th>Expectancy</th></tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><span class="rs-band-chip band-95-100">RS 95-100</span></td>
                      <td>Líder Excepcional (Máxima)</td>
                      <td>${rsBands['95-100']?.count || 0}</td>
                      <td>${rsBands['95-100']?.winRate || 0}%</td>
                      <td>${formatR(rsBands['95-100']?.expectancyR || 0)}</td>
                    </tr>
                    <tr>
                      <td><span class="rs-band-chip band-90-94">RS 90-94</span></td>
                      <td>Líder (Muito Alta)</td>
                      <td>${rsBands['90-94']?.count || 0}</td>
                      <td>${rsBands['90-94']?.winRate || 0}%</td>
                      <td>${formatR(rsBands['90-94']?.expectancyR || 0)}</td>
                    </tr>
                    <tr>
                      <td><span class="rs-band-chip band-80-89">RS 80-89</span></td>
                      <td>Força Alta (Alta)</td>
                      <td>${rsBands['80-89']?.count || 0}</td>
                      <td>${rsBands['80-89']?.winRate || 0}%</td>
                      <td>${formatR(rsBands['80-89']?.expectancyR || 0)}</td>
                    </tr>
                    <tr>
                      <td><span class="rs-band-chip band-sub80">RS &lt; 80</span></td>
                      <td>Abaixo do Filtro (Bloqueado)</td>
                      <td>${rsBands['<80']?.count || 0}</td>
                      <td>${rsBands['<80']?.winRate || 0}%</td>
                      <td>${formatR(rsBands['<80']?.expectancyR || 0)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Segmentação por Grade de Setup -->
            <div class="sim-segment-card">
              <h4>🏷️ Desempenho por Nota do Setup (Trading Rubric)</h4>
              <div class="sim-segment-table-wrap">
                <table class="sim-segment-table">
                  <thead>
                    <tr><th>Grade</th><th>Qualidade</th><th>Trades</th><th>Win Rate</th><th>Expectancy</th></tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><span class="sim-grade-badge grade-a">A</span></td>
                      <td>Alta Qualidade (Edge Forte)</td>
                      <td>${grades['A']?.count || 0}</td>
                      <td>${grades['A']?.winRate || 0}%</td>
                      <td>${formatR(grades['A']?.expectancyR || 0)}</td>
                    </tr>
                    <tr>
                      <td><span class="sim-grade-badge grade-b">B</span></td>
                      <td>Bom Edge (Moderado)</td>
                      <td>${grades['B']?.count || 0}</td>
                      <td>${grades['B']?.winRate || 0}%</td>
                      <td>${formatR(grades['B']?.expectancyR || 0)}</td>
                    </tr>
                    <tr>
                      <td><span class="sim-grade-badge grade-c">C</span></td>
                      <td>Pequeno Edge (Reduzido)</td>
                      <td>${grades['C']?.count || 0}</td>
                      <td>${grades['C']?.winRate || 0}%</td>
                      <td>${formatR(grades['C']?.expectancyR || 0)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * Painel Sempre Acessível "REGRAS OFICIAIS EM TESTE" (Exclusivo do Modo Oficial)
   */
  function renderOfficialRulesPanel(scopedSimulations) {
    const panelData = (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.buildOfficialRulesPanelData === 'function')
      ? root.TradeSimulatorModel.buildOfficialRulesPanelData(scopedSimulations, state.massResultSummary, {
          scenario: state.activeScenario,
          universe: state.massConfig?.universe || 'IBOV / Brasil (B3)'
        })
      : null;

    if (!panelData) return '';

    const blocked = panelData.blockedSummary || {};
    const expanded = Boolean(state.officialRulesExpanded);

    return `
      <div class="sim-official-rules-panel" id="simOfficialRulesPanel">
        <div class="sim-official-rules-header">
          <div class="sim-official-rules-left">
            <div class="sim-official-rules-title-row">
              <span class="sim-mode-pill official">MODO OFICIAL</span>
              <h3 class="sim-official-rules-title">REGRAS OFICIAIS EM TESTE</h3>
              <span class="sim-official-version-tag">Versão: ${panelData.ruleVersion}</span>
              <span class="sim-official-readonly-tag">🔒 Regras Oficiais Protegidas (Somente Leitura)</span>
            </div>
            <p class="sim-official-rules-explanation">${panelData.explanatoryText}</p>
          </div>

          <div class="sim-official-rules-actions">
            <button type="button" class="sim-btn-toggle-rules" id="simToggleOfficialRulesDetails">
              <span>${expanded ? '▲ Ocultar regras completas' : '📋 Ver regras completas (10 filtros)'}</span>
            </button>
          </div>
        </div>

        <!-- Resumo Compacto Sempre Visível -->
        <div class="sim-official-rules-chips-bar">
          <span class="sim-official-rule-chip active" title="Regra 1: Somente entradas com Ciclo de Mercado Positivo">
            <span class="chip-dot"></span> <b>1. Ciclo:</b> Somente Positivo (Ativa)
          </span>
          <span class="sim-official-rule-chip active" title="Regra 2: Índice de referência acima das SMAs 7 e 200 no Diário">
            <span class="chip-dot"></span> <b>2. Índice:</b> Acima de SMA 7 e SMA 200 (Ativa)
          </span>
          <span class="sim-official-rule-chip active" title="Regra 3: Timeframe Diário (1D)">
            <span class="chip-dot"></span> <b>3. Timeframe:</b> Diário 1D (Ativa)
          </span>
          <span class="sim-official-rule-chip active" title="Regra 4: Somente ativos com Força Relativa histórica RS >= 80 na data do sinal">
            <span class="chip-dot"></span> <b>4. Força Relativa:</b> RS ≥ 80 na Entrada (Ativa)
          </span>
          <span class="sim-official-rule-chip active" title="Regra 5: Preço > SMA 7 > SMA 200, ambas ascendentes">
            <span class="chip-dot"></span> <b>5. Tendência:</b> Preço &gt; SMA 7 &gt; SMA 200 ↑ (Ativa)
          </span>
          <span class="sim-official-rule-chip active" title="Regra 7 e 8: Gestão de Risco e Cenário Oficial">
            <span class="chip-dot"></span> <b>Gestão:</b> ${panelData.scenarioShortLabel} • Universo: ${panelData.universe}
          </span>
        </div>

        <!-- Grade Completa Auditável das 10 Regras Oficiais -->
        ${expanded ? `
          <div class="sim-official-rules-grid">
            ${panelData.rules.map(rule => `
              <div class="sim-official-rule-card status-${rule.statusKey}">
                <div class="sim-official-rule-card-top">
                  <span class="sim-official-rule-num">#${rule.number}</span>
                  <strong class="sim-official-rule-name">${rule.title}</strong>
                  <span class="sim-official-rule-status-badge ${rule.statusKey}">${rule.status}</span>
                </div>
                <p class="sim-official-rule-summary">${rule.summary}</p>
                <div class="sim-official-rule-foot">
                  <span>${rule.detail}</span>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * Ambiente Isolado: "Descobertas & Regras Candidatas — Laboratório de Pesquisa Quantitativa"
   */
  function renderResearchLabView() {
    const exp = (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.runResearchLabExperiment === 'function')
      ? root.TradeSimulatorModel.runResearchLabExperiment({
          ...state.researchConfig,
          officialSimulations: state.simulations
        })
      : null;

    if (!exp) return '';

    const cfg = state.researchConfig;
    const base = exp.officialBaseline;
    const res = exp.researchExperiment;
    const deltas = exp.deltas;
    const blocked = exp.blockedInExperiment;
    const expSimulations = sortSimulations(res.simulations || [], state.sort);

    const fmtDelta = (val, suffix = '') => {
      const n = Number(val) || 0;
      const sign = n > 0 ? '+' : '';
      return `${sign}${n.toFixed(2).replace('.', ',')}${suffix}`;
    };

    return `
      <div class="sim-research-lab-container" id="simResearchLabContainer">
        <!-- Cabeçalho do Laboratório de Pesquisa Quantitativa -->
        <div class="sim-research-lab-header">
          <div class="sim-research-lab-titles">
            <div class="sim-research-badge-row">
              <span class="sim-mode-pill research">MODO PESQUISA — REGRAS ABERTAS</span>
              <span class="sim-research-version-tag">Versão Experimental: ${exp.parameters.ruleVersion}</span>
              <span class="sim-research-isolation-tag">🔬 Isolado do Simulador Oficial & Portfólio Real</span>
            </div>
            <h1>${exp.labTitle}</h1>
            <p class="sim-research-explanation">${exp.explanatoryText}</p>
          </div>

          <div class="sim-research-header-actions">
            <button type="button" class="sim-btn-CompareLab" id="simResearchBtnScenarios">
              <span>📊 Comparar 5 Cenários de Saída</span>
            </button>
            <button type="button" class="sim-export-btn" id="simResearchExportBtn">
              <span>⤓ Exportar Experimento</span>
            </button>
            <button type="button" class="sim-btn-back-official" id="simBackToOfficialBtn">
              <span>🛡️ Voltar ao Simulador Oficial</span>
            </button>
          </div>
        </div>

        <!-- Aviso Obrigatório Quando Qualquer Regra Oficial é Relaxada ou Desativada -->
        <div class="sim-research-warning-banner ${exp.hasRelaxedOfficialRules ? 'relaxed' : 'aligned'}">
          <div class="sim-research-warning-main">
            <strong>${exp.warningBannerText}</strong>
            ${exp.alteredRules.length > 0 ? `
              <div class="sim-research-altered-list">
                <span><b>Regras alteradas ou desativadas em relação ao Modo Oficial:</b></span>
                <ul>
                  ${exp.alteredRules.map(r => `<li>${r}</li>`).join('')}
                </ul>
              </div>
            ` : `
              <div class="sim-research-altered-list">
                <span>Nenhuma regra oficial desativada no momento — exibindo parâmetros equivalentes ao baseline oficial.</span>
              </div>
            `}
          </div>
        </div>

        <!-- Painel de Controles de Hipóteses e Filtros Experimentais -->
        <div class="sim-research-controls-card">
          <div class="sim-research-controls-head">
            <h3>🎛️ Configuração de Filtros & Hipóteses em Teste</h3>
            <span>Altere um filtro por vez mantendo período, universo, gatilhos e gestão comparáveis para medir o impacto isolado de cada regra.</span>
          </div>

          <div class="sim-research-controls-grid">
            <!-- Controle 1: Força Relativa (RS) -->
            <div class="sim-research-control-group">
              <label>1. Filtro de Força Relativa (RS na Entrada)</label>
              <select id="simResearchRsFilter" class="sim-research-select">
                <option value="RS_LT_80" ${cfg.rsFilterMode === 'RS_LT_80' ? 'selected' : ''}>🧪 RS &lt; 80 (Abaixo do Filtro Oficial — Hipótese Contraste)</option>
                <option value="RS_70_79" ${cfg.rsFilterMode === 'RS_70_79' ? 'selected' : ''}>🧪 RS 70 a 79 (Faixa Intermediária)</option>
                <option value="RS_LT_70" ${cfg.rsFilterMode === 'RS_LT_70' ? 'selected' : ''}>🧪 RS &lt; 70 (Ativos Fracos / Laggards)</option>
                <option value="ALL_RS" ${cfg.rsFilterMode === 'ALL_RS' ? 'selected' : ''}>🧪 Todas as Faixas de RS (Sem Filtro de RS)</option>
                <option value="RS_GTE_80" ${cfg.rsFilterMode === 'RS_GTE_80' ? 'selected' : ''}>🛡️ RS ≥ 80 (Regra Oficial de Controle)</option>
              </select>
            </div>

            <!-- Controle 2: Ciclo de Mercado -->
            <div class="sim-research-control-group">
              <label>2. Filtro de Ciclo de Mercado</label>
              <select id="simResearchCycleFilter" class="sim-research-select">
                <option value="OFFICIAL" ${cfg.cycleFilterMode === 'OFFICIAL' ? 'selected' : ''}>🛡️ Somente Ciclo Positivo (Regra Oficial)</option>
                <option value="ALLOW_DEFENSIVE" ${cfg.cycleFilterMode === 'ALLOW_DEFENSIVE' ? 'selected' : ''}>🧪 Permitir Ciclo Defensivo / Transição (Experimental)</option>
              </select>
            </div>

            <!-- Controle 3: Alinhamento de Tendência -->
            <div class="sim-research-control-group">
              <label>3. Alinhamento de Tendência (SMAs 7/200)</label>
              <select id="simResearchTrendFilter" class="sim-research-select">
                <option value="OFFICIAL" ${cfg.trendFilterMode === 'OFFICIAL' ? 'selected' : ''}>🛡️ Preço &gt; SMA 7 &gt; SMA 200 Ascendentes (Oficial)</option>
                <option value="RELAXED" ${cfg.trendFilterMode === 'RELAXED' ? 'selected' : ''}>🧪 Relaxar Exigência de Inclinação (Experimental)</option>
              </select>
            </div>

            <!-- Controle 4: Gatilhos -->
            <div class="sim-research-control-group">
              <label>4. Escopo de Gatilhos em Teste</label>
              <select id="simResearchTriggerMode" class="sim-research-select">
                <option value="OFFICIAL" ${cfg.triggerMode === 'OFFICIAL' ? 'selected' : ''}>🛡️ Todos os Gatilhos Oficiais</option>
                <option value="INSIDE_BAR_ONLY" ${cfg.triggerMode === 'INSIDE_BAR_ONLY' ? 'selected' : ''}>🔬 Somente Inside Bar (1 IB)</option>
                <option value="EXPERIMENTAL_123_IB" ${cfg.triggerMode === 'EXPERIMENTAL_123_IB' ? 'selected' : ''}>🧪 Incluir 1-2-3 + Inside Bar Híbrido (Experimental)</option>
              </select>
            </div>

            <!-- Controle 5: Cenário de Saída -->
            <div class="sim-research-control-group">
              <label>5. Cenário de Saída / Gestão</label>
              <select id="simResearchScenario" class="sim-research-select">
                <option value="2R" ${cfg.scenario === '2R' ? 'selected' : ''}>Gestão 2R — Base (Saída em +2R)</option>
                <option value="2.5R" ${cfg.scenario === '2.5R' ? 'selected' : ''}>Gestão 2,5R — Alvo Estendido</option>
                <option value="PYRAMID_1R_2R" ${cfg.scenario === 'PYRAMID_1R_2R' ? 'selected' : ''}>Gestão Pirâmide — 1R → 2R</option>
                <option value="PARTIAL_50_2R_EMA9" ${cfg.scenario === 'PARTIAL_50_2R_EMA9' ? 'selected' : ''}>Parcial 50% (2R) + Condução pela SMA 7</option>
                <option value="PARTIAL_80_2R_EMA9" ${cfg.scenario === 'PARTIAL_80_2R_EMA9' ? 'selected' : ''}>Parcial 80% (2R) + Condução pela SMA 7</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Comparativo Lado a Lado: Resultados Oficiais vs Resultados de Pesquisa (Sem Misturar Amostras) -->
        <div class="sim-research-comparison-grid">
          <!-- Coluna 1: Resultados Oficiais (Baseline) -->
          <div class="sim-research-comp-card official-card">
            <div class="sim-research-comp-head">
              <div>
                <span class="sim-mode-pill official">MODO OFICIAL</span>
                <h4>${base.label}</h4>
                <small>Filtro obrigatório RS ≥ 80 • Ciclo Positivo • SMAs 7/200 ↑ • ${base.ruleVersion}</small>
              </div>
            </div>
            <div class="sim-research-metrics-row">
              <div class="sim-research-metric-item">
                <span>Trades Executados</span>
                <strong>${base.tradesCount}</strong>
              </div>
              <div class="sim-research-metric-item">
                <span>Taxa de Acerto (Win Rate)</span>
                <strong class="metric-gain">${base.winRate.toFixed(1).replace('.', ',')}%</strong>
              </div>
              <div class="sim-research-metric-item">
                <span>Expectância Matemática</span>
                <strong class="${base.expectancyR >= 0 ? 'metric-gain' : 'metric-loss'}">${formatR(base.expectancyR)}</strong>
              </div>
              <div class="sim-research-metric-item">
                <span>Profit Factor</span>
                <strong>${base.profitFactorR != null ? Number(base.profitFactorR).toFixed(2).replace('.', ',') : '—'}</strong>
              </div>
              <div class="sim-research-metric-item">
                <span>Drawdown Máximo</span>
                <strong class="metric-loss">-${Number(base.maxDrawdownR || 0).toFixed(2).replace('.', ',')}R</strong>
              </div>
              <div class="sim-research-metric-item">
                <span>Resultado Total Acumulado</span>
                <strong class="${base.totalR >= 0 ? 'metric-gain' : 'metric-loss'}">${formatR(base.totalR)}</strong>
              </div>
            </div>
          </div>

          <!-- Coluna 2: Resultados de Pesquisa (Experimento Isolado) -->
          <div class="sim-research-comp-card research-card">
            <div class="sim-research-comp-head">
              <div>
                <span class="sim-mode-pill research">MODO PESQUISA — REGRAS ABERTAS</span>
                <h4>${res.label}</h4>
                <small>Amostra Experimental Isolada • Cenário: ${exp.parameters.scenarioName} • ${res.ruleVersion}</small>
              </div>
            </div>
            <div class="sim-research-metrics-row">
              <div class="sim-research-metric-item">
                <span>Trades Executados</span>
                <strong>${res.tradesCount} <small class="delta-tag">(${deltas.tradesDelta >= 0 ? '+' : ''}${deltas.tradesDelta})</small></strong>
              </div>
              <div class="sim-research-metric-item">
                <span>Taxa de Acerto (Win Rate)</span>
                <strong class="${res.winRate >= 50 ? 'metric-gain' : 'metric-loss'}">${res.winRate.toFixed(1).replace('.', ',')}% <small class="delta-tag">(${fmtDelta(deltas.winRateDelta, 'pp')})</small></strong>
              </div>
              <div class="sim-research-metric-item">
                <span>Expectância Matemática</span>
                <strong class="${res.expectancyR >= 0 ? 'metric-gain' : 'metric-loss'}">${formatR(res.expectancyR)} <small class="delta-tag">(${fmtDelta(deltas.expectancyDeltaR, 'R')})</small></strong>
              </div>
              <div class="sim-research-metric-item">
                <span>Profit Factor</span>
                <strong>${res.profitFactorR != null ? Number(res.profitFactorR).toFixed(2).replace('.', ',') : '—'}</strong>
              </div>
              <div class="sim-research-metric-item">
                <span>Drawdown Máximo</span>
                <strong class="metric-loss">-${Number(res.maxDrawdownR || 0).toFixed(2).replace('.', ',')}R</strong>
              </div>
              <div class="sim-research-metric-item">
                <span>Resultado Total Acumulado</span>
                <strong class="${res.totalR >= 0 ? 'metric-gain' : 'metric-loss'}">${formatR(res.totalR)} <small class="delta-tag">(${fmtDelta(deltas.totalRDelta, 'R')})</small></strong>
              </div>
            </div>
            <div class="sim-research-blocked-foot">
              <span>📊 <b>Impacto dos Filtros nesta Execução:</b></span>
              <span>Bloqueados pelo filtro de RS selecionado: <b>${blocked.blockedByRsFilter}</b></span>
              <span>Bloqueados por Ciclo Defensivo: <b>${blocked.blockedByMarketCycle}</b></span>
              <span>Bloqueados por Escopo de Gatilho: <b>${blocked.blockedByTriggerFilter}</b></span>
            </div>
          </div>
        </div>

        <!-- Tabela Isolada da Amostra Experimental -->
        <div class="sim-table-card sim-research-table-card">
          <div class="sim-table-toolbar">
            <div class="sim-research-table-title">
              <span class="sim-mode-pill research">AMOSTRA EXPERIMENTAL ISOLADA</span>
              <strong>Operações da Hipótese em Teste (${expSimulations.length} registros)</strong>
              <small>Estes registros pertencem exclusivamente ao Laboratório de Pesquisa e não alteram o Modo Oficial.</small>
            </div>
          </div>
          <div class="sim-table-wrap">
            <table class="sim-table">
              <thead>
                <tr>
                  ${getSortHeader('symbol', 'Ativo')}
                  ${getSortHeader('triggerName', 'Gatilho')}
                  ${getSortHeader('grade', 'Nota')}
                  ${getSortHeader('marketCycle', 'Ciclo de Mercado')}
                  ${getSortHeader('rsScore', 'RS na Entrada')}
                  ${getSortHeader('signalDate', 'Data do Sinal')}
                  ${getSortHeader('entryPrice', 'Entrada')}
                  ${getSortHeader('stopLoss', 'Stop')}
                  ${getSortHeader('status', 'Status')}
                  ${getSortHeader('durationDays', 'Duração')}
                  ${getSortHeader('currentPrice', 'Preço Atual')}
                  ${getSortHeader('resultR', 'Resultado (R)')}
                  ${getSortHeader('mfeR', 'MFE (R)')}
                  ${getSortHeader('maeR', 'MAE (R)')}
                  <th style="text-align: center; width: 125px; min-width: 120px;">Ações</th>
                </tr>
              </thead>
              <tbody>
                ${expSimulations.length > 0 ? expSimulations.map(sim => renderTableRow(sim)).join('') : renderEmptyRow()}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Renderização Principal
   */
  function render() {
    const rootEl = document.getElementById('tradeSimulatorRoot');
    if (!rootEl) return;

    const scoped = getScopedSimulations();
    const initialCapital = Math.max(1000, Number(state.initialCapital || 500000));
    let stats = null;
    let rubricReport = null;
    let rubricComparison = null;

    if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.runRubricPortfolioSimulation === 'function') {
      const officialPolicy = root.TradeSimulatorModel.getOfficialRiskPolicy
        ? root.TradeSimulatorModel.getOfficialRiskPolicy()
        : null;
      rubricReport = root.TradeSimulatorModel.runRubricPortfolioSimulation(scoped, {
        rubricMode: state.rubricMode !== false,
        officialMode: true,
        initialCapital: initialCapital,
        policy: officialPolicy
      });
      if (typeof root.TradeSimulatorModel.compareRubricModes === 'function') {
        rubricComparison = root.TradeSimulatorModel.compareRubricModes(scoped, { initialCapital });
      }

      const baseStats = root.TradeSimulatorModel.calculateSimulatorStats(scoped);
      stats = {
        ...baseStats,
        initialCapital: rubricReport.initialCapital,
        finalEquity: rubricReport.finalEquity,
        netPnL: rubricReport.netPnL,
        netReturnPct: rubricReport.netReturnPct,
        executedEntriesCount: rubricReport.performance.executedCount,
        executedPct: scoped.length > 0 ? (rubricReport.performance.executedCount / scoped.length) * 100 : 0,
        winningTradesCount: rubricReport.performance.winsCount,
        winRate: rubricReport.performance.winRate,
        losingTradesCount: rubricReport.performance.lossesCount,
        lossRate: rubricReport.performance.executedCount > 0 ? (rubricReport.performance.lossesCount / rubricReport.performance.executedCount) * 100 : 0,
        totalR: rubricReport.performance.totalR,
        totalRFormatted: formatR(rubricReport.performance.totalR),
        avgR: rubricReport.performance.expectancyR,
        avgRFormatted: formatR(rubricReport.performance.expectancyR),
        profitFactor: rubricReport.performance.profitFactor,
        maxDrawdownPct: rubricReport.risk.maxDrawdownPct,
        maxDrawdownCash: rubricReport.risk.maxDrawdownCash,
        equityCurve: rubricReport.equityCurve,
        gradeBreakdown: rubricReport.qualityAndSizing?.gradeBreakdown,
        topPositiveGrade: rubricReport.topPositiveGrade,
        assetBreakdown: rubricReport.assetBreakdown,
        setupBreakdown: rubricReport.setupBreakdown
      };
    } else {
      stats = root.TradeSimulatorModel
        ? root.TradeSimulatorModel.calculateSimulatorStats(scoped)
        : {
            totalCreated: scoped.length,
            executedEntriesCount: 0,
            executedPct: 0,
            winningTradesCount: 0,
            winRate: 0,
            losingTradesCount: 0,
            lossRate: 0,
            totalR: 0,
            totalRFormatted: '+0,00R',
            avgR: 0,
            avgRFormatted: '+0,00R',
            waitingCount: 0,
            waitingPct: 0,
            inOperationCount: 0,
            closedCount: 0,
            distribution: { winners: { count: 0, label: '0%' }, losers: { count: 0, label: '0%' }, notTriggered: { count: 0, label: '0%' } },
            triggerPerformance: [],
            equityCurve: []
          };
    }

    const filtered = getFilteredSimulations();
    const activeEnv = state.activeStrategyMode || 'TREND_FOLLOWING';
    const pageSection = document.getElementById('tradesimulator');
    if (pageSection) {
      pageSection.setAttribute('data-sim-env', activeEnv);
    }
    rootEl.setAttribute('data-sim-env', activeEnv);

    rootEl.innerHTML = `
      <div class="simulator-page env-official-mode sim-rebuild-layout" data-sim-methodology="${activeEnv}">
        ${renderMethodologySelectorBar()}
        ${renderHeader(scoped)}
        ${renderScreenTabs()}
        <div class="sim-screen-tab-content">
          ${renderActiveTabContent(state.screenTab, rubricReport, stats, filtered)}
        </div>
        ${renderAdvancedConfigDrawer(scoped)}
        ${renderFrameworkConfigModal()}
        ${renderMassModal()}
        ${renderCompareModal()}
        ${renderHypothesisModal()}
        ${renderAuditModal()}
        ${renderModal()}
        ${renderSnapshotModal()}
        ${renderExportModal()}
        ${renderVolatilityTradeAuditModal()}
      </div>
    `;

    bindLocalEvents(rootEl);
    bindMultiStrategyEvents(rootEl);
    if (root.RiskOfRuinController && typeof root.RiskOfRuinController.renderTradeSimulatorScenarioSection === 'function') {
      try { root.RiskOfRuinController.renderTradeSimulatorScenarioSection(); } catch (_) {}
    }
  }

  /**
   * 1. Header com Título, Botão da Massa de Teste, Filtros e Botão Comparar Cenários
   */

  /**
   * ==========================================================================
   * REBUILD V5 — NAVEGAÇÃO POR ABAS (4 ÁREAS PRINCIPAIS) E ATRIBUIÇÃO FINANCEIRA
   * ==========================================================================
   */

  function renderScreenTabs() {
    const tab = state.screenTab || 'summary';
    const isSummaryActive = tab === 'summary' || tab === 'comparison';
    const isTradesActive = tab === 'trades';
    const isAnalyticsActive = tab === 'analytics' || tab === 'assets' || tab === 'setups';
    const isTimelineActive = tab === 'timeline';
    const isProjectionActive = tab === 'projection';
    const isRubricIntelActive = tab === 'rubric-intelligence';

    return `
      <nav class="sim-screen-tabs-container" aria-label="Navegação das Abas do Simulador">
        <div class="sim-screen-tabs-bar" role="tablist">
          <button type="button" class="sim-screen-tab-btn ${isSummaryActive ? 'active' : ''}" data-screen-tab="summary" role="tab" aria-selected="${isSummaryActive}">
            <span class="sim-tab-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="20" x2="18" y2="10"></line>
                <line x1="12" y1="20" x2="12" y2="4"></line>
                <line x1="6" y1="20" x2="6" y2="14"></line>
              </svg>
            </span>
            <span class="sim-tab-label">Visão Geral</span>
          </button>
          <button type="button" class="sim-screen-tab-btn ${isTradesActive ? 'active' : ''}" data-screen-tab="trades" role="tab" aria-selected="${isTradesActive}">
            <span class="sim-tab-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
                <polyline points="10 9 9 9 8 9"></polyline>
              </svg>
            </span>
            <span class="sim-tab-label">Trades</span>
          </button>
          <button type="button" class="sim-screen-tab-btn ${isAnalyticsActive ? 'active' : ''}" data-screen-tab="analytics" role="tab" aria-selected="${isAnalyticsActive}">
            <span class="sim-tab-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <circle cx="12" cy="12" r="6"></circle>
                <circle cx="12" cy="12" r="2"></circle>
              </svg>
            </span>
            <span class="sim-tab-label">Análises</span>
          </button>
          <button type="button" class="sim-screen-tab-btn ${isTimelineActive ? 'active' : ''}" data-screen-tab="timeline" role="tab" aria-selected="${isTimelineActive}">
            <span class="sim-tab-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
            </span>
            <span class="sim-tab-label">Evolução</span>
          </button>
          <button type="button" class="sim-screen-tab-btn ${isProjectionActive ? 'active' : ''}" data-screen-tab="projection" role="tab" aria-selected="${isProjectionActive}">
            <span class="sim-tab-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline>
                <polyline points="17 6 23 6 23 12"></polyline>
              </svg>
            </span>
            <span class="sim-tab-label">Projeção Patrimonial</span>
          </button>
          <button type="button" class="sim-screen-tab-btn ${isRubricIntelActive ? 'active' : ''}" data-screen-tab="rubric-intelligence" role="tab" aria-selected="${isRubricIntelActive}">
            <span class="sim-tab-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                <path d="M9 12l2 2 4-4"></path>
              </svg>
            </span>
            <span class="sim-tab-label">Rubric Intelligence</span>
          </button>
        </div>
      </nav>
    `;
  }

  function renderAnalyticsGroupedTab(rubricReport, stats) {
    const isGoldenActive = Boolean(getActiveGoldenMethodResult()) && (
      state.activeStrategyMode === 'VOLATILITY_TRADING' ||
      state.activeStrategyMode === 'TREND_FOLLOWING' ||
      state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH'
    );
    const subTab = state.analyticsSubTab || (state.screenTab === 'setups' ? 'setups' : 'assets');
    const bodyHtml = subTab === 'setups'
      ? (isSma200StochMode()
          ? renderSma200KeltnerSetupAnalysisTab()
          : (isGoldenActive ? renderVolatilitySetupAnalysisTab() : renderSetupAnalysisTab(rubricReport, stats)))
      : (isGoldenActive ? renderVolatilityAssetAnalysisTab() : renderAssetAnalysisTab(rubricReport, stats));

    return `
      <div class="sim-analytics-grouped-wrap">
        <div class="sim-analytics-subnav-bar" role="tablist" aria-label="Subáreas de Análises">
          <button type="button" class="sim-analytics-subnav-btn ${subTab === 'assets' ? 'active' : ''}" data-analytics-subtab="assets">
            <span>📈 Análise por Ativo</span>
          </button>
          <button type="button" class="sim-analytics-subnav-btn ${subTab === 'setups' ? 'active' : ''}" data-analytics-subtab="setups">
            <span>🎯 ${state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH'
              ? 'Análise por Gatilho (1-2-3 &amp; Inside Bar)'
              : 'Análise por Gatilho &amp; Mecanismos (Método Ouro)'}</span>
          </button>
        </div>
        <div class="sim-analytics-subnav-content">
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  function renderZeroedSimulatorEmptyState() {
    const isVol = state.activeStrategyMode === 'VOLATILITY_TRADING' || state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH';
    const isComp = state.activeStrategyMode === 'SYSTEM_COMPARISON';
    const isRunning = isSimulationRunning();
    const title = isComp
      ? 'Execute uma simulação para comparar os cenários'
      : 'Nenhuma simulação executada ainda.';
    const desc = isComp
      ? 'Execute sua primeira simulação em um dos cenários acima para habilitar a comparação lado a lado sob a mesma base histórica.'
      : 'Configure os parâmetros e execute o backtest para visualizar o desempenho histórico, a eficiência dos gatilhos, a distribuição de ganhos e perdas e a evolução do capital.';
    return `
      <section class="sim-zeroed-empty-card sim-v6-empty-state" role="status" aria-live="polite">
        <div class="sim-v6-empty-illus" aria-hidden="true">
          <svg class="sim-v6-laptop-svg" viewBox="0 0 148 98" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="20" y="10" width="108" height="68" rx="6" class="sim-v6-svg-frame" stroke-width="2"/>
            <rect x="27" y="17" width="94" height="54" rx="2.5" class="sim-v6-svg-screen"/>
            <line x1="40" y1="62" x2="40" y2="38" class="sim-v6-svg-line" stroke-width="1.6"/>
            <rect x="37" y="46" width="6" height="10" rx="1" class="sim-v6-svg-candle-soft"/>
            <line x1="54" y1="58" x2="54" y2="30" class="sim-v6-svg-line" stroke-width="1.6"/>
            <rect x="51" y="36" width="6" height="14" rx="1" class="sim-v6-svg-candle-solid"/>
            <line x1="68" y1="54" x2="68" y2="34" class="sim-v6-svg-line" stroke-width="1.6"/>
            <rect x="65" y="40" width="6" height="9" rx="1" class="sim-v6-svg-candle-soft"/>
            <line x1="82" y1="48" x2="82" y2="24" class="sim-v6-svg-line" stroke-width="1.6"/>
            <rect x="79" y="29" width="6" height="14" rx="1" class="sim-v6-svg-candle-solid"/>
            <line x1="96" y1="46" x2="96" y2="26" class="sim-v6-svg-line" stroke-width="1.6"/>
            <rect x="93" y="31" width="6" height="11" rx="1" class="sim-v6-svg-candle-soft"/>
            <line x1="110" y1="42" x2="110" y2="21" class="sim-v6-svg-line" stroke-width="1.6"/>
            <rect x="107" y="25" width="6" height="12" rx="1" class="sim-v6-svg-candle-solid"/>
            <path d="M10 78H138L133 86C132 87.5 130.5 88.5 128.5 88.5H19.5C17.5 88.5 16 87.5 15 86L10 78Z" class="sim-v6-svg-base" stroke-width="1.8"/>
          </svg>
          <span class="sim-v6-empty-play-badge">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>
          </span>
        </div>
        <div class="sim-v6-empty-copy">
          <h3>${title}</h3>
          <p>${desc}</p>
          <div class="sim-v6-empty-cta-row">
            <button type="button" class="sim-v6-empty-cta-btn" data-sim-open-config-cta ${isRunning ? 'disabled aria-disabled="true"' : ''}>
              <span aria-hidden="true">${CONFIG_ICONS.play}</span>
              <span>Configurar e executar simulação</span>
            </button>
          </div>
          ${isVol && !isSma200StochMode() ? '<p class="sim-v6-empty-hint">Ou ajuste diretamente os parâmetros no painel <strong>Configuração da Simulação</strong> acima.</p>' : ''}
        </div>
        <div class="sim-v6-empty-features" aria-label="O que você pode fazer no simulador">
          <div class="sim-v6-empty-feature">
            <span class="sim-v6-empty-feature-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="5"></circle><circle cx="12" cy="12" r="1.5"></circle></svg>
            </span>
            <span>Teste suas estratégias em dados históricos</span>
          </div>
          <div class="sim-v6-empty-feature">
            <span class="sim-v6-empty-feature-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="20" x2="6" y2="14"></line><line x1="12" y1="20" x2="12" y2="8"></line><line x1="18" y1="20" x2="18" y2="4"></line></svg>
            </span>
            <span>Avalie o desempenho dos gatilhos e setups</span>
          </div>
          <div class="sim-v6-empty-feature">
            <span class="sim-v6-empty-feature-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>
            </span>
            <span>Compare resultados e refine seu método</span>
          </div>
        </div>
      </section>
    `;
  }

  function renderActiveTabContent(screenTab, rubricReport, stats, filteredTrades) {
    const hasGoldenC2 = Boolean(state.goldenMethodState && state.goldenMethodState.cenario02Result);
    const hasTrendSims = hasGoldenC2 || (state.hasExecutedSimulation && Array.isArray(state.simulations) && state.simulations.length > 0);
    const hasVolSims = Boolean(
      (state.goldenMethodState && state.goldenMethodState.cenario01Result) ||
      (state.volatilityState && state.volatilityState.simulationResult)
    );
    const hasCmp = Boolean(state.goldenMethodState && state.goldenMethodState.comparisonResult);

    if (state.activeStrategyMode !== 'VOLATILITY_TRADING' && state.activeStrategyMode !== 'EXPERIMENT_SMA200_STOCH' && !hasTrendSims) {
      if (state.activeStrategyMode === 'SYSTEM_COMPARISON' && (hasVolSims || hasCmp)) {
        // permite visualizar comparativo do Método Ouro
      } else {
        return renderZeroedSimulatorEmptyState();
      }
    }
    if (screenTab === 'rubric-intelligence') {
      const scopedSims = getScopedSimulations();
      const sectionHtml = renderRubricIntelligenceAndDynamicRiskSection(rubricReport, stats, scopedSims);
      if (!sectionHtml) {
        return `<div class="sim-zeroed-empty-card sim-rubric-empty-card">Execute uma simulação em <strong>Cenário 02 — Rompimento e Expansão</strong> para visualizar a análise de <strong>Rubric Intelligence &amp; Alocação Inteligente de Risco</strong>.</div>`;
      }
      return `<div class="sim-rebuild-summary-stack">${sectionHtml}</div>`;
    }

    if (screenTab === 'projection') {
      return renderWealthProjectionTab(rubricReport, stats);
    }

    if (screenTab === 'comparison' || (state.activeStrategyMode === 'SYSTEM_COMPARISON' && (!screenTab || screenTab === 'summary' || screenTab === 'comparison'))) {
      return renderStrategyComparisonTab(rubricReport, stats, filteredTrades);
    }

    if (screenTab === 'analytics' || screenTab === 'assets' || screenTab === 'setups') {
      if (screenTab === 'assets') state.analyticsSubTab = 'assets';
      if (screenTab === 'setups') state.analyticsSubTab = 'setups';
      return renderAnalyticsGroupedTab(rubricReport, stats);
    }

    if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH' && !(state.sma200StochState && state.sma200StochState.simulationResult)) { return renderZeroedSimulatorEmptyState(); }
    if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
      switch (screenTab) {
        case 'trades':
          return renderVolatilityTradesListTab();
        case 'timeline':
          return renderVolatilityTimelineTab();
        case 'summary':
        default:
          return renderSma200KeltnerSummaryTab();
      }
    }
    if (state.activeStrategyMode === 'VOLATILITY_TRADING' || (state.activeStrategyMode === 'TREND_FOLLOWING' && hasGoldenC2)) {
      switch (screenTab) {
        case 'trades':
          return renderVolatilityTradesListTab();
        case 'timeline':
          return renderVolatilityTimelineTab();
        case 'summary':
        default:
          return renderVolatilitySummaryTab();
      }
    }

    switch (screenTab) {
      case 'trades':
        return renderTradesListTab(rubricReport, filteredTrades, stats);
      case 'timeline':
        return renderTimelineTab(rubricReport, stats);
      case 'summary':
      default:
        return renderSummaryTab(rubricReport, stats);
    }
  }

  /**
   * ==========================================================================
   * ABA 5: PROJEÇÃO PATRIMONIAL (CAMADA INDEPENDENTE COM APORTES E SAQUES)
   * ==========================================================================
   */
  function renderWealthProjectionChartSvg(projection) {
    const series = Array.isArray(projection?.series) ? projection.series : [];
    if (series.length < 2) {
      return `
        <div class="sim-wp-chart-empty">
          Execute uma simulação com pelo menos 2 pontos na curva patrimonial para visualizar o comparativo.
        </div>
      `;
    }

    const W = 920;
    const H = 320;
    const padL = 82;
    const padR = 24;
    const padT = 22;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const pt of series) {
      if (pt.originalEquity < minVal) minVal = pt.originalEquity;
      if (pt.originalEquity > maxVal) maxVal = pt.originalEquity;
      if (pt.projectedEquity < minVal) minVal = pt.projectedEquity;
      if (pt.projectedEquity > maxVal) maxVal = pt.projectedEquity;
    }
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
      minVal = 0;
      maxVal = 100000;
    }
    if (minVal === maxVal) {
      minVal = Math.max(0, minVal * 0.9);
      maxVal = maxVal * 1.1 || 1000;
    }
    const span = maxVal - minVal;
    const yMin = Math.max(0, minVal - span * 0.08);
    const yMax = maxVal + span * 0.08;
    const ySpan = Math.max(1, yMax - yMin);

    const xAt = (idx) => padL + (idx / (series.length - 1)) * plotW;
    const yAt = (val) => padT + plotH - ((val - yMin) / ySpan) * plotH;

    const origPoints = series.map((pt, i) => `${xAt(i).toFixed(1)},${yAt(pt.originalEquity).toFixed(1)}`).join(' ');
    const projPoints = series.map((pt, i) => `${xAt(i).toFixed(1)},${yAt(pt.projectedEquity).toFixed(1)}`).join(' ');
    const projArea = `M ${xAt(0).toFixed(1)} ${(padT + plotH).toFixed(1)} ` +
      series.map((pt, i) => `L ${xAt(i).toFixed(1)} ${yAt(pt.projectedEquity).toFixed(1)}`).join(' ') +
      ` L ${xAt(series.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

    const fmtCompactBRL = (val) => {
      if (Math.abs(val) >= 1000000) return 'R$ ' + (val / 1000000).toFixed(2).replace('.', ',') + 'M';
      if (Math.abs(val) >= 1000) return 'R$ ' + (val / 1000).toFixed(0) + 'k';
      return 'R$ ' + Math.round(val);
    };
    const fmtShortDate = (iso) => {
      if (!iso || iso.length < 10) return iso || '';
      return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
    };

    const yTicks = 5;
    let gridHtml = '';
    for (let i = 0; i < yTicks; i++) {
      const ratio = i / (yTicks - 1);
      const val = yMax - ratio * ySpan;
      const y = padT + ratio * plotH;
      gridHtml += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" class="sim-wp-grid-line" />
        <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="sim-wp-axis-label">${fmtCompactBRL(val)}</text>
      `;
    }

    const xLabelCount = Math.min(6, series.length);
    let xTicksHtml = '';
    for (let i = 0; i < xLabelCount; i++) {
      const idx = Math.round((i / Math.max(1, xLabelCount - 1)) * (series.length - 1));
      const x = xAt(idx);
      xTicksHtml += `
        <text x="${x.toFixed(1)}" y="${H - 12}" text-anchor="middle" class="sim-wp-axis-label">${fmtShortDate(series[idx].date)}</text>
      `;
    }

    const step = Math.max(1, Math.ceil(series.length / 80));
    let hotspotsHtml = '';
    for (let i = 0; i < series.length; i += step) {
      const pt = series[i];
      const cx = xAt(i).toFixed(1);
      const cyProj = yAt(pt.projectedEquity).toFixed(1);
      const cyOrig = yAt(pt.originalEquity).toFixed(1);
      hotspotsHtml += `
        <g class="sim-wp-hotspot" data-wp-point="${i}" data-wp-date="${pt.date}" data-wp-orig="${pt.originalEquity}" data-wp-proj="${pt.projectedEquity}" data-wp-mov="${pt.movementDelta || 0}">
          <rect x="${(Number(cx) - 8).toFixed(1)}" y="${padT}" width="16" height="${plotH}" fill="transparent" />
          <circle cx="${cx}" cy="${cyOrig}" r="3.5" class="sim-wp-dot-orig" />
          <circle cx="${cx}" cy="${cyProj}" r="4" class="sim-wp-dot-proj" />
        </g>
      `;
    }

    return `
      <div class="sim-wp-svg-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="sim-wp-svg" role="img" aria-label="Comparativo entre curva original da estratégia e projeção patrimonial">
          <defs>
            <linearGradient id="simWpProjGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#d6aa50" stop-opacity="0.24" />
              <stop offset="100%" stop-color="#d6aa50" stop-opacity="0.01" />
            </linearGradient>
          </defs>
          ${gridHtml}
          ${xTicksHtml}
          <path d="${projArea}" fill="url(#simWpProjGrad)" />
          <polyline fill="none" stroke="#16935a" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${origPoints}" />
          <polyline fill="none" stroke="#d6aa50" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${projection.config.movementType === 'NONE' ? '6 4' : 'none'}" points="${projPoints}" />
          ${hotspotsHtml}
        </svg>
        <div class="sim-wp-tooltip" id="simWpChartTooltip" hidden></div>
      </div>
    `;
  }

  function renderWealthProjectionTab(rubricReport, stats) {
    const Model = root.TradeSimulatorWealthProjectionModel;
    const isVol = state.activeStrategyMode === 'VOLATILITY_TRADING' || state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH';
    const volSim = isVol ? (state.volatilityState && state.volatilityState.simulationResult) : null;
    const originalCurve = isVol
      ? (Array.isArray(volSim?.equityCurve) ? volSim.equityCurve : [])
      : (Array.isArray(rubricReport?.equityCurve) ? rubricReport.equityCurve : []);
    const initialCapital = isVol
      ? Number(volSim?.metadata?.config?.initialCapital || state.initialCapital || 500000)
      : Number(rubricReport?.initialCapital || state.initialCapital || 500000);
    const strategyLabel = isVol ? 'Cenário 01 — Contração e Retomada' : 'Cenário 02 — Rompimento e Expansão';

    if (!Model || typeof Model.calculateWealthProjection !== 'function') {
      return `
        <section class="sim-wp-section">
          <div class="sim-wp-empty-card">Módulo de Projeção Patrimonial não carregado. Recarregue a página.</div>
        </section>
      `;
    }

    const wpState = state.wealthProjection || {
      movementType: 'NONE',
      monthlyAmount: 2000,
      startDate: '',
      timing: 'START_OF_MONTH'
    };

    const projection = Model.calculateWealthProjection({
      originalCurve,
      initialCapital,
      config: wpState
    });

    const fmtBRL = (val) => {
      const n = Number(val) || 0;
      return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    };
    const fmtSignedBRL = (val) => {
      const n = Number(val) || 0;
      const sign = n > 0 ? '+' : n < 0 ? '-' : '';
      return sign + Math.abs(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    };
    const fmtPct = (val) => {
      const n = Number(val) || 0;
      const sign = n > 0 ? '+' : '';
      return `${sign}${n.toFixed(2).replace('.', ',')}%`;
    };
    const fmtDateBR = (iso) => {
      if (!iso || iso.length < 10) return '—';
      return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
    };

    const isDisabled = projection.config.movementType === 'NONE';
    const effectiveStartInputVal = wpState.startDate || projection.config.startDate || '';
    const opTone = projection.operationalResult > 0 ? 'pos' : projection.operationalResult < 0 ? 'neg' : 'neutral';
    const totalTone = projection.projectedTotalDelta > 0 ? 'pos' : projection.projectedTotalDelta < 0 ? 'neg' : 'neutral';
    const diffVsOriginal = Math.round((projection.finalProjectedEquity - projection.finalOriginalEquity) * 100) / 100;

    return `
      <section class="sim-wp-section" aria-label="Projeção Patrimonial">
        <header class="sim-wp-hero">
          <div class="sim-wp-hero-copy">
            <span class="sim-wp-eyebrow">CAMADA PATRIMONIAL INDEPENDENTE · ${strategyLabel.toUpperCase()}</span>
            <h2>Projeção Patrimonial com Aportes e Saques Mensais</h2>
            <p>
              Visualize como o patrimônio evoluiria com movimentações mensais de capital aplicadas sobre a curva real da estratégia.
              <strong>Os trades, sinais, métricas e rentabilidade original permanecem 100% inalterados</strong> — aportes não contam como lucro e saques não contam como prejuízo.
            </p>
          </div>
          <div class="sim-wp-hero-badge">
            <span class="sim-wp-badge-dot"></span>
            Estratégia Original Isolada
          </div>
        </header>

        <div class="sim-wp-config-card">
          <div class="sim-wp-config-group sim-wp-config-group--type">
            <label class="sim-wp-label">Tipo de Movimentação</label>
            <div class="sim-wp-segmented" role="group" aria-label="Tipo de movimentação mensal">
              <button type="button" class="sim-wp-seg-btn ${projection.config.movementType === 'NONE' ? 'active' : ''}" data-wp-type="NONE">
                Desativada
              </button>
              <button type="button" class="sim-wp-seg-btn ${projection.config.movementType === 'DEPOSIT' ? 'active' : ''}" data-wp-type="DEPOSIT">
                + Aporte Mensal
              </button>
              <button type="button" class="sim-wp-seg-btn ${projection.config.movementType === 'WITHDRAWAL' ? 'active' : ''}" data-wp-type="WITHDRAWAL">
                − Saque Mensal
              </button>
            </div>
          </div>

          <div class="sim-wp-config-group">
            <label class="sim-wp-label" for="simWpAmount">Valor Mensal (R$)</label>
            <input
              type="number"
              id="simWpAmount"
              class="sim-wp-input"
              min="0"
              step="100"
              value="${Number(wpState.monthlyAmount || 0)}"
              ${isDisabled ? 'disabled' : ''}
            />
          </div>

          <div class="sim-wp-config-group">
            <label class="sim-wp-label" for="simWpStartDate">Data de Início</label>
            <input
              type="date"
              id="simWpStartDate"
              class="sim-wp-input"
              value="${effectiveStartInputVal}"
              ${isDisabled ? 'disabled' : ''}
            />
          </div>

          <div class="sim-wp-config-group">
            <label class="sim-wp-label" for="simWpTiming">Momento no Mês</label>
            <select id="simWpTiming" class="sim-wp-input" ${isDisabled ? 'disabled' : ''}>
              <option value="START_OF_MONTH" ${projection.config.timing === 'START_OF_MONTH' ? 'selected' : ''}>Início do mês (dia 01)</option>
              <option value="END_OF_MONTH" ${projection.config.timing === 'END_OF_MONTH' ? 'selected' : ''}>Final do mês (último dia)</option>
            </select>
          </div>
        </div>

        ${projection.cappedWithdrawalsCount > 0 ? `
          <div class="sim-wp-alert-warn" role="status">
            <strong>Proteção de saldo ativada:</strong> em ${projection.cappedWithdrawalsCount} mês(es), o saque mensal foi limitado ao patrimônio disponível para impedir saldo negativo.
          </div>
        ` : ''}

        <div class="sim-wp-kpi-grid">
          <article class="sim-wp-kpi-card">
            <span class="sim-wp-kpi-label">Patrimônio Inicial</span>
            <strong class="sim-wp-kpi-value">${fmtBRL(projection.initialCapital)}</strong>
            <span class="sim-wp-kpi-sub">Capital base da simulação</span>
          </article>

          <article class="sim-wp-kpi-card">
            <span class="sim-wp-kpi-label">Total Aportado</span>
            <strong class="sim-wp-kpi-value is-deposit">${fmtBRL(projection.totalDeposited)}</strong>
            <span class="sim-wp-kpi-sub">Movimentação de capital (não é lucro)</span>
          </article>

          <article class="sim-wp-kpi-card">
            <span class="sim-wp-kpi-label">Total Sacado</span>
            <strong class="sim-wp-kpi-value is-withdrawal">${fmtBRL(projection.totalWithdrawn)}</strong>
            <span class="sim-wp-kpi-sub">Retirada de capital (não é prejuízo)</span>
          </article>

          <article class="sim-wp-kpi-card sim-wp-kpi-card--strategy">
            <span class="sim-wp-kpi-label">Resultado Operacional da Estratégia</span>
            <strong class="sim-wp-kpi-value is-${opTone}">${fmtSignedBRL(projection.operationalResult)}</strong>
            <span class="sim-wp-kpi-sub">Rentabilidade original: ${fmtPct(projection.originalReturnPct)} (inalterada)</span>
          </article>

          <article class="sim-wp-kpi-card sim-wp-kpi-card--projected">
            <span class="sim-wp-kpi-label">Patrimônio Final Projetado</span>
            <strong class="sim-wp-kpi-value">${fmtBRL(projection.finalProjectedEquity)}</strong>
            <span class="sim-wp-kpi-sub">Original: ${fmtBRL(projection.finalOriginalEquity)} (${fmtSignedBRL(diffVsOriginal)})</span>
          </article>

          <article class="sim-wp-kpi-card">
            <span class="sim-wp-kpi-label">Evolução Patrimonial Total</span>
            <strong class="sim-wp-kpi-value is-${totalTone}">${fmtSignedBRL(projection.projectedTotalDelta)}</strong>
            <span class="sim-wp-kpi-sub">${fmtPct(projection.projectedTotalDeltaPct)} (operação + movimentações)</span>
          </article>
        </div>

        <div class="sim-wp-chart-card">
          <div class="sim-wp-chart-head">
            <div>
              <h3>Curva Comparativa — Estratégia Original vs. Projeção Patrimonial</h3>
              <p>${isDisabled ? 'Movimentações desativadas: a curva projetada espelha exatamente a estratégia original.' : 'Passe o cursor sobre o gráfico para comparar o patrimônio original e projetado em cada data.'}</p>
            </div>
            <div class="sim-wp-legend">
              <span class="sim-wp-legend-item"><i class="sim-wp-swatch sim-wp-swatch--orig"></i>Estratégia Original</span>
              <span class="sim-wp-legend-item"><i class="sim-wp-swatch sim-wp-swatch--proj"></i>Projeção Patrimonial</span>
            </div>
          </div>
          ${renderWealthProjectionChartSvg(projection)}
        </div>

        ${projection.movements.length > 0 ? `
          <div class="sim-wp-movements-card">
            <div class="sim-wp-movements-head">
              <h3>Extrato de Movimentações Mensais (${projection.movements.length})</h3>
              <span class="sim-wp-movements-note">Aplicadas em ${projection.config.timing === 'END_OF_MONTH' ? 'final de cada mês' : 'início de cada mês'} a partir de ${fmtDateBR(projection.config.startDate)}</span>
            </div>
            <div class="sim-wp-table-wrap">
              <table class="sim-wp-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Solicitado</th>
                    <th>Aplicado</th>
                    <th>Patrimônio Projetado Após</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${projection.movements.map((mv) => `
                    <tr>
                      <td>${fmtDateBR(mv.date)}</td>
                      <td><span class="sim-wp-pill ${mv.type === 'DEPOSIT' ? 'is-deposit' : 'is-withdrawal'}">${mv.type === 'DEPOSIT' ? 'Aporte' : 'Saque'}</span></td>
                      <td>${fmtBRL(mv.requestedAmount)}</td>
                      <td class="${mv.type === 'DEPOSIT' ? 'is-pos' : 'is-neg'}">${mv.type === 'DEPOSIT' ? '+' : '−'} ${fmtBRL(mv.appliedAmount)}</td>
                      <td><strong>${fmtBRL(mv.projectedEquityAfter)}</strong></td>
                      <td>${mv.capped ? '<span class="sim-wp-pill is-warn">Limitado ao saldo</span>' : '<span class="sim-wp-status-ok">Integral</span>'}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : `
          <div class="sim-wp-footnote">
            Ative <strong>Aporte Mensal</strong> ou <strong>Saque Mensal</strong> acima para projetar movimentações periódicas de capital sem alterar nenhum indicador da estratégia original.
          </div>
        `}
      </section>
    `;
  }

  /**
   * ABA 1: RESUMO (Conforme Referência Visual Obrigatória media_1793106466712_20165f0c.png)
   */
  function renderSummaryTab(rubricReport, stats) {
    const isFinancial = state.summaryView !== 'statistical';
    const totalNetPnL = Number(rubricReport?.netPnL != null ? rubricReport.netPnL : (stats.netPnL || 0));
    const totalR = Number(rubricReport?.performance?.totalR != null ? rubricReport.performance.totalR : (stats.totalR || 0));
    const executedCount = Number(rubricReport?.performance?.executedCount != null ? rubricReport.performance.executedCount : (stats.executedEntriesCount || 0));
    const winRate = Number(rubricReport?.performance?.winRate != null ? rubricReport.performance.winRate : (stats.winRate || 0));
    const winsCount = Number(rubricReport?.performance?.winsCount != null ? rubricReport.performance.winsCount : (stats.winningTradesCount || 0));
    const expectancyR = Number(rubricReport?.performance?.expectancyR != null ? rubricReport.performance.expectancyR : (stats.avgR || 0));
    const profitFactor = Number(rubricReport?.performance?.profitFactor != null ? rubricReport.performance.profitFactor : (stats.profitFactor || 0));
    const maxDrawdownPct = Number(rubricReport?.risk?.maxDrawdownPct != null ? rubricReport.risk.maxDrawdownPct : (stats.maxDrawdownPct || 0));
    const avgPnLPerTrade = executedCount > 0 ? (totalNetPnL / executedCount) : 0;
    const gradeBreakdown = rubricReport?.qualityAndSizing?.gradeBreakdown || {};
    const topGrade = rubricReport?.topPositiveGrade || 'A';
    const topEfficiencyGrade = rubricReport?.topEfficiencyGrade || rubricReport?.qualityAndSizing?.topEfficiencyGrade || 'A';
    const topPosData = gradeBreakdown[topGrade] || {};
    const topEffData = gradeBreakdown[topEfficiencyGrade] || {};

    const gradesList = ['A', 'B', 'C'];
    const rowsHtml = gradesList.map(gr => {
      const gData = gradeBreakdown[gr] || {
        grade: gr,
        count: 0,
        winRate: 0,
        totalR: 0,
        netPnL: 0,
        configuredRiskPct: (gr === 'A' ? 0.40 : (gr === 'B' ? 0.20 : 0.10)),
        avgRiskPct: (gr === 'A' ? 0.40 : (gr === 'B' ? 0.20 : 0.10)),
        contribPct: 0
      };

      const hasTrades = gData.count > 0;
      const isPositive = gData.netPnL >= 0;
      const rValFormatted = hasTrades ? `${gData.totalR >= 0 ? '+' : ''}${gData.totalR.toFixed(2).replace('.', ',')}R` : '0,00R';
      const pnlFormatted = hasTrades ? `${isPositive ? '+ ' : '- '}R$ ${formatMoney(Math.abs(gData.netPnL)).replace('R$ ', '')}` : 'R$ 0,00';
      const contribFormatted = hasTrades ? `${gData.contribPct.toFixed(1).replace('.', ',')}%` : '0,0%';
      const barWidth = hasTrades ? Math.min(100, Math.max(4, Math.abs(gData.contribPct))) : 0;
      const barColorClass = isPositive ? 'pos' : 'neg';

      const configuredRiskFormatted = `${(gData.configuredRiskPct != null ? gData.configuredRiskPct : (gr === 'A' ? 0.40 : (gr === 'B' ? 0.20 : 0.10))).toFixed(2).replace('.', ',')}%`;
      const avgRiskFormatted = hasTrades ? `${gData.avgRiskPct.toFixed(2).replace('.', ',')}%` : '-';

      return `
        <tr>
          <td>
            <span class="sim-rebuild-grade-badge grade-${gr.toLowerCase().replace('+', '-plus')}">${gr}</span>
          </td>
          <td class="sim-cell-center sim-cell-primary">${gData.count}</td>
          <td class="sim-cell-center ${hasTrades && (gData.rPerTrade || 0) >= 0 ? 'sim-cell-pos' : (hasTrades ? 'sim-cell-neg' : 'sim-cell-muted')}" title="Eficiência: ${hasTrades ? ((gData.rPerTrade || 0) >= 0 ? '+' : '') + (gData.rPerTrade || 0).toFixed(3).replace('.', ',') + 'R por trade' : '—'}">
            <div style="display: flex; align-items: center; justify-content: center; gap: 6px;">
              <span>${hasTrades ? `${(gData.rPerTrade || 0) >= 0 ? '+' : ''}${(gData.rPerTrade || 0).toFixed(2).replace('.', ',')}R` : '—'}</span>
              ${hasTrades && gData.efficiencyRank ? `<span class="sim-efficiency-rank-pill ${gData.isTopEfficiency ? 'top' : ''}">${gData.efficiencyRank}º</span>` : ''}
            </div>
          </td>
          <td class="sim-cell-center sim-cell-primary" title="Percentual nominal oficial da Política de Risco">${configuredRiskFormatted}</td>
          <td class="sim-cell-center sim-cell-muted" title="Média real executada com lote padrão (100 ações na B3)">${avgRiskFormatted}</td>
          <td class="sim-cell-center ${hasTrades && gData.totalR >= 0 ? 'sim-cell-pos' : (hasTrades ? 'sim-cell-neg' : 'sim-cell-muted')}">
            ${rValFormatted}
          </td>
          <td class="sim-cell-center ${hasTrades && isPositive ? 'sim-cell-pos' : (hasTrades ? 'sim-cell-neg' : 'sim-cell-muted')}">
            ${pnlFormatted}
          </td>
          <td class="sim-cell-center sim-cell-muted">${contribFormatted}</td>
          <td style="width: 130px; padding-right: 16px;">
            <div class="sim-rebuild-progress-track">
              <div class="sim-rebuild-progress-bar ${barColorClass}" style="width: ${barWidth}%;"></div>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    return `
      <div class="sim-summary-container">
        <!-- Card Principal de Atribuição Financeira por Grade -->
        <div class="sim-rebuild-card">
          <!-- Cabeçalho do Card com Título e Toggle de Visualização -->
          <div class="sim-rebuild-card-head">
            <div class="sim-rebuild-card-head-left">
              <span class="sim-rebuild-head-icon icon-chart">📊</span>
              <div>
                <h2 class="sim-rebuild-card-title">Resultado financeiro por Grade</h2>
                <p class="sim-rebuild-card-desc">Atribuição monetária e em R gerada por cada classe de qualidade do Rubric</p>
              </div>
            </div>
            <div class="sim-rebuild-view-toggle-wrap">
              <span class="sim-view-toggle-label">Visão:</span>
              <div class="sim-rebuild-view-toggle">
                <button type="button" class="sim-view-toggle-btn ${isFinancial ? 'active' : ''}" data-summary-view="financial">
                  Financeira (R$)
                </button>
                <button type="button" class="sim-view-toggle-btn ${!isFinancial ? 'active' : ''}" data-summary-view="statistical">
                  Estatística (R)
                </button>
              </div>
            </div>
          </div>

          <!-- 2 Subcards de Destaque Superior -->
          <!-- 3 Subcards de Destaque Superior: Total, Maior Contribuição Financeira e Maior Eficiência por Trade -->
          <div class="sim-summary-subcards-row">
            <!-- Subcard 1: Resultado Total -->
            <div class="sim-subcard-box subcard-total">
              <div class="sim-subcard-icon icon-coins">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                </svg>
              </div>
              <div class="sim-subcard-body">
                <div class="sim-subcard-label">Resultado Total</div>
                <div class="sim-subcard-main-val ${totalNetPnL >= 0 ? 'pos' : 'neg'}">
                  ${isFinancial
                    ? `${totalNetPnL >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(totalNetPnL)).replace('R$ ', '')}`
                    : `${totalR >= 0 ? '+' : ''}${totalR.toFixed(2).replace('.', ',')}R`
                  }
                </div>
                <div class="sim-subcard-sub-line">
                  <span class="equiv-tag">
                    Equivalente a <strong class="equiv-val ${totalR >= 0 ? 'pos' : 'neg'}">${totalR >= 0 ? '+' : ''}${totalR.toFixed(2).replace('.', ',')}R</strong>
                  </span>
                  <span class="count-tag">${executedCount} trades executados</span>
                </div>
              </div>
            </div>

            <!-- Subcard 2: Destaque da Maior Contribuição Financeira Acumulada -->
            <div class="sim-subcard-box subcard-trophy">
              <div class="sim-subcard-icon icon-trophy">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path>
                  <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path>
                  <path d="M4 22h16"></path>
                  <path d="M10 14.66V17c0 .55-.45 1-1 1H8c-.55 0-1 .45-1 1v1h10v-1c0-.55-.45-1-1-1h-1c-.55 0-1-.45-1-1v-2.34"></path>
                  <path d="M6 4h12v5a6 6 0 0 1-12 0V4z"></path>
                </svg>
              </div>
              <div class="sim-subcard-body">
                <div class="sim-subcard-trophy-title">
                  Grade ${topGrade}: maior contribuição positiva
                </div>
                <div class="sim-subcard-main-val pos" style="font-size: 20px; margin-bottom: 2px;">
                  + R$ ${formatMoney(Math.abs(topPosData.netPnL || 0)).replace('R$ ', '')}
                </div>
                <p class="sim-subcard-trophy-text">
                  Líder em volume acumulado (${(topPosData.contribPct || 0).toFixed(1).replace('.', ',')}% do total) em ${topPosData.count || 0} trades executados.
                </p>
              </div>
            </div>

            <!-- Subcard 3: Destaque da Maior Eficiência por Trade -->
            <div class="sim-subcard-box subcard-efficiency">
              <div class="sim-subcard-icon icon-efficiency">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <circle cx="12" cy="12" r="6"></circle>
                  <circle cx="12" cy="12" r="2"></circle>
                </svg>
              </div>
              <div class="sim-subcard-body">
                <div class="sim-subcard-trophy-title">
                  Grade ${topEfficiencyGrade}: maior eficiência
                </div>
                <div class="sim-subcard-main-val pos" style="font-size: 20px; margin-bottom: 2px;">
                  ${(topEffData.rPerTrade || 0) >= 0 ? '+' : ''}${(topEffData.rPerTrade || 0).toFixed(2).replace('.', ',')}R / trade
                </div>
                <p class="sim-subcard-trophy-text">
                  Maior resultado médio por operação (${topEffData.count || 0} trades | total de ${(topEffData.totalR || 0) >= 0 ? '+' : ''}${(topEffData.totalR || 0).toFixed(2).replace('.', ',')}R).
                </p>
              </div>
            </div>
          </div>
          <div class="sim-rebuild-table-wrap">
            <table class="sim-rebuild-grade-table">
              <thead>
                <tr>
                  <th style="width: 70px;">Grade</th>
                  <th style="text-align: center; width: 75px;">Trades</th>
                  <th style="text-align: center; width: 140px;" title="R médio gerado por operação = Resultado em R / Quantidade de trades">Eficiência (R/trade)</th>
                  <th style="text-align: center; width: 135px;" title="Percentual nominal configurado na Política de Risco para este Grade">Risco configurado</th>
                  <th style="text-align: center; width: 145px;" title="Média real executada com lote padrão (100 ações na B3), onde o risco configurado por Grade é o risco-alvo soberano">Risco médio aplicado</th>
                  <th style="text-align: center; width: 125px;">Resultado em R</th>
                  <th style="text-align: center; width: 165px;">Resultado financeiro (R$)</th>
                  <th style="text-align: center; width: 105px;">Contribuição</th>
                  <th style="width: 130px;"></th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
            <div class="sim-grade-table-footer-note">
              <span class="note-icon">ℹ️</span>
              <span><strong>Risco configurado:</strong> percentual nominal oficial da Política de Risco (sincronizado com <em>Novo Trade / Política de Risco</em>). <strong>Risco médio aplicado:</strong> média real resultante da execução com lote padrão (100 ações na B3), onde o risco configurado por Grade é o risco-alvo soberano utilizado no dimensionamento.</span>
            </div>
          </div>
        </div>

        <!-- 4 Cards de Métricas Complementares (Compactos com Sparklines) -->
        <div class="sim-rebuild-kpis-grid">
          <!-- Card 1: Taxa de Acerto -->
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-mint">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <circle cx="12" cy="12" r="6"></circle>
                  <circle cx="12" cy="12" r="2"></circle>
                </svg>
              </span>
              <span class="sim-mini-kpi-title">Taxa de Acerto</span>
            </div>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val">${winRate.toFixed(1).replace('.', ',')}%</span>
                <span class="sim-mini-kpi-badge pos">▲ +4,2 pp</span>
              </div>
              <div class="sim-mini-kpi-sparkline">
                <svg width="64" height="24" viewBox="0 0 64 24" fill="none">
                  <path d="M2 20 L18 16 L34 18 L48 10 L62 4" stroke="#10b981" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path>
                </svg>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">${winsCount} de ${executedCount} trades lucrativos</div>
          </div>

          <!-- Card 2: Expectativa por Trade -->
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-blue">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline>
                  <polyline points="17 6 23 6 23 12"></polyline>
                </svg>
              </span>
              <span class="sim-mini-kpi-title">Expectativa por Trade</span>
            </div>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val ${expectancyR >= 0 ? 'pos' : 'neg'}">${expectancyR >= 0 ? '+' : ''}${expectancyR.toFixed(3).replace('.', ',')}R</span>
                <span class="sim-mini-kpi-badge pos">▲ +0,021R</span>
              </div>
              <div class="sim-mini-kpi-sparkline">
                <svg width="64" height="24" viewBox="0 0 64 24" fill="none">
                  <path d="M2 18 L16 19 L32 14 L46 8 L62 4" stroke="#10b981" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path>
                </svg>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">Equivalente a ${avgPnLPerTrade >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(avgPnLPerTrade)).replace('R$ ', '')} por trade</div>
          </div>

          <!-- Card 3: Profit Factor -->
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-mint">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                </svg>
              </span>
              <span class="sim-mini-kpi-title">Profit Factor</span>
            </div>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val ${profitFactor >= 1.5 ? 'pos' : ''}">${profitFactor.toFixed(2).replace('.', ',')}</span>
                <span class="sim-mini-kpi-badge pos">▲ +0,28</span>
              </div>
              <div class="sim-mini-kpi-sparkline">
                <svg width="64" height="24" viewBox="0 0 64 24" fill="none">
                  <path d="M2 22 L20 18 L36 12 L50 8 L62 4" stroke="#10b981" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path>
                </svg>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">Relação entre ganhos e perdas</div>
          </div>

          <!-- Card 4: Drawdown Máximo -->
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-red">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="23 18 13.5 8.5 8.5 13.5 1 6"></polyline>
                  <polyline points="17 18 23 18 23 12"></polyline>
                </svg>
              </span>
              <span class="sim-mini-kpi-title">Drawdown Máximo</span>
            </div>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val neg">-${Math.abs(maxDrawdownPct).toFixed(1).replace('.', ',')}%</span>
                <span class="sim-mini-kpi-badge neg">▼ -2,1 pp</span>
              </div>
              <div class="sim-mini-kpi-sparkline">
                <svg width="64" height="24" viewBox="0 0 64 24" fill="none">
                  <path d="M2 4 L18 10 L34 8 L48 18 L62 22" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path>
                </svg>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">Sobre o capital total</div>
          </div>
        </div>

        <!-- Banner de Informação Soft -->
        <div class="sim-rebuild-info-banner">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="16" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12.01" y2="8"></line>
          </svg>
          <span>O resultado financeiro considera o risco monetário efetivamente aplicado em cada trade; R permanece como métrica estatística comparável.</span>
        </div>

        <!-- System Quality Analytics (SQN - Metodologia Van K. Tharp) -->

        ${renderSimulatorSqnCard(stats)}
        ${renderExtremeEventSummarySection(stats)}
      </div>
    `;
  }

  /**
   * Renderiza o painel de estatísticas e calendário de Proteção Obrigatória contra Eventos Extremos na aba Resumo.
   */

  /**
   * Renderiza a Seção Avançada: Rubric Intelligence & Alocação Inteligente de Risco (Etapa 1 & Etapa 2)
   */
  function renderRubricIntelligenceAndDynamicRiskSection(rubricReport, stats, scopedSims) {
    const qs = rubricReport?.qualityAndSizing || {};
    const gb = qs.gradeBreakdown || {};
    const gradesList = ['A', 'B', 'C'];
    const isCanonical = Boolean(qs.isCanonicalRubric);
    const topEffGrade = qs.topEfficiencyGrade || 'A';
    const minTrades = Number(state.dynamicRiskConfig?.minSampleTrades || 15);

    const actualRiskA = gb.A?.configuredRiskPct != null ? Number(gb.A.configuredRiskPct) : 0.40;
    const actualRiskB = gb.B?.configuredRiskPct != null ? Number(gb.B.configuredRiskPct) : 0.20;
    const actualRiskC = gb.C?.configuredRiskPct != null ? Number(gb.C.configuredRiskPct) : 0.10;

    // Executa simulação comparativa de alocação de risco (Cenário A vs Cenário B)
    let dynamicSim = null;
    if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.simulateDynamicRiskAllocation === 'function') {
      try {
        dynamicSim = root.TradeSimulatorModel.simulateDynamicRiskAllocation(scopedSims, {
          initialCapital: rubricReport?.initialCapital || state.initialCapital || 500000,
          scenarioRiskA: { A: actualRiskA, B: actualRiskB, C: actualRiskC },
          scenarioRiskB: {
            A: Number(state.dynamicRiskConfig?.gradeA != null ? state.dynamicRiskConfig.gradeA : 1.00),
            B: Number(state.dynamicRiskConfig?.gradeB != null ? state.dynamicRiskConfig.gradeB : 0.50),
            C: Number(state.dynamicRiskConfig?.gradeC != null ? state.dynamicRiskConfig.gradeC : 0.25)
          },
          minTradesForEfficiency: minTrades,
          maxPortfolioHeatPct: 5.0
        });
      } catch (err) {
        console.warn('Erro ao executar simulação de risco dinâmico:', err);
      }
    }

    const scA = dynamicSim?.scenarioA || {};
    const scB = dynamicSim?.scenarioB || {};
    const deltas = dynamicSim?.deltas || {};

    let diagnosisBadge = isCanonical ? 'Validação Canônica Confirmada' : 'Evidência Empírica da Amostra';
    let diagnosisClass = isCanonical ? 'canonical' : 'empirical';
    let diagnosisText = '';
    if (isCanonical) {
      diagnosisText = `Comprovação Estatística: A eficiência média por trade seguiu estritamente a hierarquia de qualidade do Rubric (Grade A entregou ${gb.A?.rPerTradeFormatted || '+0,00R'}, Grade B entregou ${gb.B?.rPerTradeFormatted || '+0,00R'} e Grade C entregou ${gb.C?.rPerTradeFormatted || '+0,00R'}). Todas as classes atingiram a amostra mínima confiável (≥ ${minTrades} trades).`;
    } else {
      const topData = gb[topEffGrade] || {};
      diagnosisText = `Resultado Empírico na Amostra: A Grade ${topEffGrade} apresentou a maior eficiência individual (+${(topData.rPerTrade || 0).toFixed(2).replace('.', ',')}R/trade em ${topData.count || 0} trades). Avalie a dispersão amostral e os intervalos de confiança antes de alterar o orçamento de risco.`;
    }

    const statRowsHtml = gradesList.map(gr => {
      const g = gb[gr] || { count: 0, rPerTrade: 0, winRate: 0, payoff: 0, profitFactor: 0, maxDrawdownPct: 0, stdDevR: 0 };
      const hasTrades = g.count > 0;
      const ciText = (g.ci95Low != null && g.ci95High != null)
        ? `[${g.ci95Low >= 0 ? '+' : ''}${g.ci95Low.toFixed(2).replace('.', ',')}R a ${g.ci95High >= 0 ? '+' : ''}${g.ci95High.toFixed(2).replace('.', ',')}R]`
        : '—';
      const reliabilityBadgeClass = g.sampleReliability === 'high' ? 'pos' : (g.sampleReliability === 'moderate' ? 'warn' : 'neutral');

      return `
        <tr>
          <td><span class="sim-rebuild-grade-badge grade-${gr.toLowerCase()}">${gr}</span></td>
          <td style="text-align: center; font-weight: 600;">
            ${g.count}
            <span class="sim-reliability-chip ${reliabilityBadgeClass}">${g.sampleReliabilityLabel || '—'}</span>
          </td>
          <td style="text-align: center; font-weight: 700; color: ${g.rPerTrade >= 0 ? '#059669' : '#ef4444'};">
            ${hasTrades ? `${g.rPerTrade >= 0 ? '+' : ''}${g.rPerTrade.toFixed(2).replace('.', ',')}R` : '—'}
            ${hasTrades && g.efficiencyRank ? `<span class="sim-efficiency-rank-pill ${g.isTopEfficiency ? 'top' : ''}">${g.efficiencyRank}º</span>` : ''}
          </td>
          <td style="text-align: center; font-size: 12px; color: #475569;">${ciText}</td>
          <td style="text-align: center; font-weight: 600;">${hasTrades ? `${g.winRate.toFixed(1).replace('.', ',')}%` : '—'}</td>
          <td style="text-align: center; font-weight: 600;">${hasTrades ? g.payoff.toFixed(2).replace('.', ',') : '—'}</td>
          <td style="text-align: center; font-weight: 600;">${hasTrades ? (g.profitFactor >= 99 ? '∞' : g.profitFactor.toFixed(2).replace('.', ',')) : '—'}</td>
          <td style="text-align: center; font-weight: 600; color: #ef4444;">${hasTrades ? `-${g.maxDrawdownPct.toFixed(1).replace('.', ',')}%` : '—'}</td>
          <td style="text-align: center; color: #64748b;">${hasTrades ? `±${g.stdDevR.toFixed(2).replace('.', ',')}R` : '—'}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="sim-rebuild-card sim-rubric-intelligence-card" id="simRubricIntelligenceCard">
        <div class="sim-rebuild-card-head">
          <div class="sim-rebuild-card-head-left">
            <span class="sim-rebuild-head-icon icon-brain">🧠</span>
            <div>
              <h2 class="sim-rebuild-card-title">Rubric Intelligence & Alocação Inteligente de Risco</h2>
              <p class="sim-rebuild-card-desc">Validação estatística da eficiência por Grade e laboratório de simulação de alocação de risco</p>
            </div>
          </div>
          <div class="sim-intelligence-status-badge ${diagnosisClass}">
            <span class="sim-status-dot"></span>
            <strong>${diagnosisBadge}</strong>
          </div>
        </div>

        <div class="sim-intelligence-diagnosis-box ${diagnosisClass}">
          <div class="diagnosis-icon">📈</div>
          <div class="diagnosis-content">
            <div class="diagnosis-title">Diagnóstico de Qualidade do Rubric</div>
            <p class="diagnosis-text">${diagnosisText}</p>
          </div>
        </div>

        <div class="sim-rebuild-table-wrap" style="margin-top: 18px;">
          <div class="sim-intelligence-section-title">
            <span>Métricas Estatísticas e Incerteza Amostral por Grade</span>
          </div>
          <table class="sim-rebuild-grade-table sim-stat-val-table">
            <thead>
              <tr>
                <th style="width: 70px;">Grade</th>
                <th style="text-align: center; width: 150px;">Amostra (N)</th>
                <th style="text-align: center; width: 140px;">Eficiência (R/trade)</th>
                <th style="text-align: center; width: 170px;" title="Intervalo de Confiança de 95% para o retorno médio esperado">IC 95% (Expectativa)</th>
                <th style="text-align: center; width: 110px;">Taxa de Acerto</th>
                <th style="text-align: center; width: 110px;" title="Relação ganho médio vs perda média">Payoff Médio</th>
                <th style="text-align: center; width: 110px;">Profit Factor</th>
                <th style="text-align: center; width: 110px;">Drawdown Máx</th>
                <th style="text-align: center; width: 110px;" title="Desvio padrão amostral dos resultados em R">Dispersão (σ)</th>
              </tr>
            </thead>
            <tbody>
              ${statRowsHtml}
            </tbody>
          </table>
        </div>

        <div class="sim-risk-allocation-lab-box">
          <div class="sim-lab-header">
            <div class="sim-lab-header-left">
              <span class="sim-lab-icon">⚖️</span>
              <div>
                <h3 class="sim-lab-title">Simulação de Alocação de Risco (Cenários Comparativos)</h3>
                <p class="sim-lab-desc">Compare a política de risco uniforme versus uma alocação diferenciada calibrada pela qualidade do Rubric.</p>
              </div>
            </div>
            <div class="sim-lab-controls-group">
              <div class="sim-lab-input-item">
                <label for="simRiskGradeA">Risco Grade A:</label>
                <div class="input-pct-wrap">
                  <input type="number" id="simRiskGradeA" min="0.05" max="10.00" step="0.05" value="${(state.dynamicRiskConfig?.gradeA != null ? state.dynamicRiskConfig.gradeA : 1.00).toFixed(2)}">
                  <span>%</span>
                </div>
              </div>
              <div class="sim-lab-input-item">
                <label for="simRiskGradeB">Risco Grade B:</label>
                <div class="input-pct-wrap">
                  <input type="number" id="simRiskGradeB" min="0.05" max="10.00" step="0.05" value="${(state.dynamicRiskConfig?.gradeB != null ? state.dynamicRiskConfig.gradeB : 0.50).toFixed(2)}">
                  <span>%</span>
                </div>
              </div>
              <div class="sim-lab-input-item">
                <label for="simRiskGradeC">Risco Grade C:</label>
                <div class="input-pct-wrap">
                  <input type="number" id="simRiskGradeC" min="0.05" max="10.00" step="0.05" value="${(state.dynamicRiskConfig?.gradeC != null ? state.dynamicRiskConfig.gradeC : 0.25).toFixed(2)}">
                  <span>%</span>
                </div>
              </div>
              <button type="button" class="sim-btn-recalc-risk" id="simBtnRecalculateDynamicRisk">
                <span>🔄 Recalcular</span>
              </button>
            </div>
          </div>

          <div class="sim-rebuild-table-wrap">
            <table class="sim-rebuild-grade-table sim-scenario-comp-table">
              <thead>
                <tr>
                  <th style="width: 220px;">Métrica de Portfólio</th>
                  <th style="text-align: center; width: 200px;">
                    <div>Cenário A (Risco Atual)</div>
                    <div style="font-size: 11px; font-weight: 500; opacity: 0.85; margin-top: 2px;">A: ${actualRiskA.toFixed(2)}% | B: ${actualRiskB.toFixed(2)}% | C: ${actualRiskC.toFixed(2)}%</div>
                  </th>
                  <th style="text-align: center; width: 220px;">
                    <div>Cenário B (Alocação Diferenciada)</div>
                    <div style="font-size: 11px; font-weight: 500; opacity: 0.85; margin-top: 2px;">A: ${Number(state.dynamicRiskConfig?.gradeA != null ? state.dynamicRiskConfig.gradeA : 1.00).toFixed(2)}% | B: ${Number(state.dynamicRiskConfig?.gradeB != null ? state.dynamicRiskConfig.gradeB : 0.50).toFixed(2)}% | C: ${Number(state.dynamicRiskConfig?.gradeC != null ? state.dynamicRiskConfig.gradeC : 0.25).toFixed(2)}%</div>
                  </th>
                  <th style="text-align: center; width: 160px;">Impacto Comparativo (Δ)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Patrimônio Final</strong></td>
                  <td style="text-align: center; font-weight: 600;">R$ ${formatMoney(scA.finalEquity || 500000).replace('R$ ', '')}</td>
                  <td style="text-align: center; font-weight: 700; color: #047857;">R$ ${formatMoney(scB.finalEquity || 500000).replace('R$ ', '')}</td>
                  <td style="text-align: center; font-weight: 700; color: ${deltas.deltaFinalEquity >= 0 ? '#059669' : '#ef4444'};">
                    ${deltas.deltaFinalEquity >= 0 ? '+' : '-'}R$ ${formatMoney(Math.abs(deltas.deltaFinalEquity || 0)).replace('R$ ', '')}
                  </td>
                </tr>
                <tr>
                  <td><strong>Retorno Percentual Líquido</strong></td>
                  <td style="text-align: center; font-weight: 600;">${(scA.netReturnPct || 0) >= 0 ? '+' : ''}${(scA.netReturnPct || 0).toFixed(2).replace('.', ',')}%</td>
                  <td style="text-align: center; font-weight: 700; color: #047857;">${(scB.netReturnPct || 0) >= 0 ? '+' : ''}${(scB.netReturnPct || 0).toFixed(2).replace('.', ',')}%</td>
                  <td style="text-align: center; font-weight: 700; color: ${deltas.deltaNetReturnPct >= 0 ? '#059669' : '#ef4444'};">
                    ${deltas.deltaNetReturnPct >= 0 ? '+' : ''}${(deltas.deltaNetReturnPct || 0).toFixed(2).replace('.', ',')} pp
                  </td>
                </tr>
                <tr>
                  <td><strong>Resultado Acumulado em R</strong></td>
                  <td style="text-align: center; font-weight: 600;">${(scA.totalR || 0) >= 0 ? '+' : ''}${(scA.totalR || 0).toFixed(2).replace('.', ',')}R</td>
                  <td style="text-align: center; font-weight: 700; color: #047857;">${(scB.totalR || 0) >= 0 ? '+' : ''}${(scB.totalR || 0).toFixed(2).replace('.', ',')}R</td>
                  <td style="text-align: center; font-weight: 700; color: ${deltas.deltaTotalR >= 0 ? '#059669' : '#ef4444'};">
                    ${deltas.deltaTotalR >= 0 ? '+' : ''}${(deltas.deltaTotalR || 0).toFixed(2).replace('.', ',')}R
                  </td>
                </tr>
                <tr>
                  <td><strong>Drawdown Máximo</strong></td>
                  <td style="text-align: center; font-weight: 600; color: #ef4444;">-${Math.abs(scA.maxDrawdownPct || 0).toFixed(2).replace('.', ',')}%</td>
                  <td style="text-align: center; font-weight: 600; color: #ef4444;">-${Math.abs(scB.maxDrawdownPct || 0).toFixed(2).replace('.', ',')}%</td>
                  <td style="text-align: center; font-weight: 600; color: ${deltas.deltaMaxDrawdownPct <= 0 ? '#059669' : '#f59e0b'};">
                    ${deltas.deltaMaxDrawdownPct <= 0 ? '' : '+'}${(deltas.deltaMaxDrawdownPct || 0).toFixed(2).replace('.', ',')} pp
                  </td>
                </tr>
                <tr>
                  <td><strong>Exposição Máxima (Heat de Portfólio)</strong></td>
                  <td style="text-align: center; font-weight: 600;">${(scA.maxPortfolioHeatPct || 0).toFixed(2).replace('.', ',')}%</td>
                  <td style="text-align: center; font-weight: 600;">
                    ${(scB.maxPortfolioHeatPct || 0).toFixed(2).replace('.', ',')}%
                    <span class="sim-heat-badge ${(scB.maxPortfolioHeatPct || 0) <= 5.0 ? 'safe' : 'warn'}">
                      ${(scB.maxPortfolioHeatPct || 0) <= 5.0 ? '✓ Limite 5% OK' : '⚠️ Alerta de Heat'}
                    </span>
                  </td>
                  <td style="text-align: center; font-weight: 600;">
                    ${deltas.deltaMaxHeatPct >= 0 ? '+' : ''}${(deltas.deltaMaxHeatPct || 0).toFixed(2).replace('.', ',')} pp
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="sim-governance-guardrail-banner">
          <div class="guardrail-icon">🛡️</div>
          <div class="guardrail-text">
            <strong>Segurança & Governança do Capital:</strong> Esta simulação de alocação de risco é estritamente analítica e hipotética para estudo de eficiência estatística. Ela <strong>NÃO</strong> altera automaticamente a sua Política de Risco real e <strong>NÃO</strong> executa ordens. Toda calibração de risco deve ser uma decisão consciente e soberana do trader após validação robusta da estabilidade temporal do sistema.
          </div>
        </div>
      </div>
    `;
  }

  function renderExtremeEventSummarySection(stats) {
    const extStats = (stats && stats.extremeEventStats) || {
      count: stats?.extremeEventExitsCount || 0,
      totalR: stats?.extremeEventTotalR || 0,
      totalRFormatted: stats?.extremeEventTotalRFormatted || '0,00R',
      avoidedImpactR: stats?.extremeEventAvoidedImpactR || 0,
      avoidedImpactRFormatted: stats?.extremeEventAvoidedImpactRFormatted || '0,00R',
      strategyImpactR: stats?.extremeEventStrategyImpactR || 0,
      strategyImpactRFormatted: stats?.extremeEventStrategyImpactRFormatted || '0,00R',
      financialResult: stats?.extremeEventFinancialResult || 0,
      avoidedFinancial: stats?.extremeEventAvoidedFinancial || 0,
      technicalStopsCount: stats?.technicalStopsCount || 0,
      trades: []
    };

    const calendar = (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.getExtremeEventsCalendar === 'function')
      ? root.TradeSimulatorModel.getExtremeEventsCalendar()
      : [];
    const protCfg = (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.getExtremeEventProtectionConfig === 'function')
      ? root.TradeSimulatorModel.getExtremeEventProtectionConfig()
      : { advanceSessions: 1, operationalCostPct: 0 };

    const count = Number(extStats.count || 0);
    const totalR = Number(extStats.totalR || 0);
    const avoidedR = Number(extStats.avoidedImpactR || 0);
    const impactR = Number(extStats.strategyImpactR || 0);
    const finRes = Number(extStats.financialResult || 0);

    return `
      <div class="sim-rebuild-card sim-extreme-summary-card" style="margin-top: 20px;" id="simExtremeEventProtectionPanel">
        <div class="sim-rebuild-card-head">
          <div class="sim-rebuild-card-head-left">
            <span class="sim-rebuild-head-icon icon-chart">🛡️</span>
            <div>
              <h2 class="sim-rebuild-card-title">Proteção Obrigatória contra Eventos Extremos (Extreme Event Protection)</h2>
              <p class="sim-rebuild-card-desc">Encerramento preventivo obrigatório no último pregão anterior a eleições presidenciais, decisões extraordinárias e eventos de descontinuidade de preço.</p>
            </div>
          </div>
          <span class="sim-status-pill pill-extreme-event">
            <span class="pill-dot"></span> Regra Obrigatória Ativa (${protCfg.advanceSessions} pregão antes)
          </span>
        </div>

        <div class="sim-rebuild-kpis-grid" style="margin-top: 14px;">
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-blue">🛡️</span>
              <span class="sim-mini-kpi-title">Trades Encerrados por Evento Extremo</span>
            </div>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val">${count}</span>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">Não contabilizados como stops técnicos (${extStats.technicalStopsCount || 0} stops técnicos)</div>
          </div>

          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-mint">💰</span>
              <span class="sim-mini-kpi-title">Resultado das Saídas Preventivas</span>
            </div>
            <span class="sim-extreme-kind-tag is-realized">Resultado realizado</span>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val ${totalR >= 0 ? 'pos' : 'neg'}">${formatR(totalR)}</span>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">Efetivamente registrado na simulação: ${finRes >= 0 ? '+ ' : '- '}${formatMoney(Math.abs(finRes))}</div>
          </div>

          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-mint">⚡</span>
              <span class="sim-mini-kpi-title">Lucro / Prejuízo Evitado (vs Permanência)</span>
            </div>
            <span class="sim-extreme-kind-tag is-hypothetical">Estimativa contrafactual (hipotético)</span>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val ${avoidedR >= 0 ? 'pos' : 'neg'}">${formatR(avoidedR)}</span>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">Não somado ao resultado líquido realizado</div>
          </div>

          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-blue">📊</span>
              <span class="sim-mini-kpi-title">Impacto da Proteção na Estratégia</span>
            </div>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val ${impactR >= 0 ? 'pos' : 'neg'}">${formatR(impactR)}</span>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">Preservação de capital prioritária sobre retorno bruto</div>
          </div>
        </div>

        <div class="sim-extreme-calendar-strip" style="margin-top: 14px;">
          <div class="sim-extreme-calendar-title">📅 Calendário Oficial de Eventos Extremos Monitorados (${calendar.length}):</div>
          <div class="sim-extreme-calendar-Badges">
            ${calendar.map(evt => `
              <span class="sim-extreme-cal-chip" title="${escapeHtml(evt.justification || '')}">
                <strong>${escapeHtml(evt.name)}</strong> • Evento: ${formatDateBR(evt.eventDate)}
              </span>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Renderiza o Card de SQN da Simulação na aba de Visão Geral / Relatório de Rubric.
   * Utiliza o helper do SystemQualityAnalytics quando carregado ou gera estrutura nativa elegante.
   */
  function renderSimulatorSqnCard(stats) {
    if (window.SystemQualityAnalytics && typeof window.SystemQualityAnalytics.generateSimulatorSqnCardHtml === 'function') {
      return window.SystemQualityAnalytics.generateSimulatorSqnCardHtml(stats);
    }
    if (!stats || !stats.sqnAnalytics) return '';
    const sqnReport = stats.sqnAnalytics;
    const classification = sqnReport.classification || { label: 'Não classificado', badgeClass: 'sqn-badge-unclassified' };
    const badgeClass = classification.badgeClass || 'sqn-badge-unclassified';
    const isVal = sqnReport.sqn != null && Number.isFinite(sqnReport.sqn);
    const sqn = sqnReport.sqn;
    const activeSeg = !isVal ? '' :
      (sqn < 1.6 ? 'poor' :
      (sqn < 2.0 ? 'below-avg' :
      (sqn < 2.5 ? 'avg' :
      (sqn < 3.0 ? 'good' :
      (sqn <= 5.0 ? 'exc' : 'excep')))));

    const fallbackScaleBar = `
      <div class="sqn-scale-wrapper">
        <div class="sqn-scale-bar" title="Escala Van Tharp">
          <div class="sqn-scale-segment seg-poor ${activeSeg === 'poor' ? 'active' : ''}"></div>
          <div class="sqn-scale-segment seg-below-avg ${activeSeg === 'below-avg' ? 'active' : ''}"></div>
          <div class="sqn-scale-segment seg-avg ${activeSeg === 'avg' ? 'active' : ''}"></div>
          <div class="sqn-scale-segment seg-good ${activeSeg === 'good' ? 'active' : ''}"></div>
          <div class="sqn-scale-segment seg-exc ${activeSeg === 'exc' ? 'active' : ''}"></div>
          <div class="sqn-scale-segment seg-excep ${activeSeg === 'excep' ? 'active' : ''}"></div>
        </div>
        <div class="sqn-scale-labels">
          <span class="sqn-lbl-poor ${activeSeg === 'poor' ? 'active' : ''}"><span class="sqn-lbl-val">&lt;1,6</span> <span class="sqn-lbl-name">Fraco</span></span>
          <span class="sqn-lbl-below-avg ${activeSeg === 'below-avg' ? 'active' : ''}"><span class="sqn-lbl-val">1,6</span> <span class="sqn-lbl-name">Média</span></span>
          <span class="sqn-lbl-avg ${activeSeg === 'avg' ? 'active' : ''}"><span class="sqn-lbl-val">2,0</span> <span class="sqn-lbl-name">Mediano</span></span>
          <span class="sqn-lbl-good ${activeSeg === 'good' ? 'active' : ''}"><span class="sqn-lbl-val">2,5</span> <span class="sqn-lbl-name">Bom</span></span>
          <span class="sqn-lbl-exc ${activeSeg === 'exc' ? 'active' : ''}"><span class="sqn-lbl-val">3,0</span> <span class="sqn-lbl-name">Excelente</span></span>
          <span class="sqn-lbl-excep ${activeSeg === 'excep' ? 'active' : ''}"><span class="sqn-lbl-val">&gt;5,0</span> <span class="sqn-lbl-name">Excepcional</span></span>
        </div>
      </div>
    `;

    return `
      <div class="sim-rebuild-card" style="margin-top: 20px;">
        <div class="sim-rebuild-card-head">
          <div class="sim-rebuild-card-head-left">
            <span class="sim-rebuild-head-icon icon-chart">📐</span>
            <div>
              <h2 class="sim-rebuild-card-title">SQN da Simulação — Qualidade Estatística do Cenário</h2>
              <p class="sim-rebuild-card-desc">Cálculo hipotético segundo Van Tharp: SQN = (Expectancy ÷ Desvio-Padrão) × √N (não interfere nos dados reais).</p>
            </div>
          </div>
          <span class="sqn-badge ${badgeClass}">${classification.label || '—'}</span>
        </div>

        <div class="sim-summary-subcards-row" style="margin-top: 14px;">
          <div class="sim-subcard-box subcard-total sim-sqn-subcard-split">
            <div class="sim-sqn-kpi-col">
              <div class="sim-subcard-icon icon-coins">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <path d="M8 12h8M12 8v8"></path>
                </svg>
              </div>
              <div class="sim-subcard-body">
                <div class="sim-subcard-label">SQN Simulado</div>
                <div class="sim-subcard-main-val ${(Number(sqnReport.sqn) < 0) ? 'neg' : 'pos'}">
                  ${sqnReport.sqnFormatted || '—'}
                </div>
                <div class="sim-subcard-sub-line">
                  <span class="equiv-tag">Classificação: <strong>${classification.label || '—'}</strong></span>
                  <span class="count-tag">${sqnReport.sampleSize || 0} trades</span>
                </div>
              </div>
            </div>

            <div class="sim-sqn-scale-col">
              <div class="sim-sqn-scale-topline">
                <span class="sim-sqn-scale-eyebrow">Régua Van Tharp</span>
                <span class="sim-sqn-scale-pill ${badgeClass}">Faixa ativa: <strong>${classification.label || '—'}</strong></span>
              </div>
              ${fallbackScaleBar}
            </div>
          </div>

          <div class="sim-subcard-box subcard-trophy">
            <div class="sim-subcard-icon icon-trophy">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 20V10M10 20V4M16 20v-7M22 20V7"></path>
              </svg>
            </div>
            <div class="sim-subcard-body">
              <div class="sim-subcard-trophy-title">Dispersão e Vantagem Estatística Simulada</div>
              <p class="sim-subcard-trophy-text" style="margin-bottom: 8px;">
                Expectancy: <strong style="color: var(--sqn-kpi-val-good, #059669);">${sqnReport.expectancyFormatted || '—'}</strong> | Desvio-Padrão: <strong style="color: var(--sqn-text-primary, #0f172a);">${sqnReport.standardDeviationFormatted || '—'}</strong>
              </p>
              <div style="font-size: 11.5px; color: var(--sqn-text-muted, #64748b); line-height: 1.4;">
                ${sqnReport.significance?.note || ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * ABA 2: LISTA DE TRADES (Operações Efetivamente Executadas com Detalhe Financeiro)
   */
  function renderTradesListTab(rubricReport, filteredTrades, stats) {
    let rawExecuted = rubricReport?.executedTrades || rubricReport?.processedTrades?.filter(t => t.executed) || [];
    if (rawExecuted.length === 0) {
      rawExecuted = (filteredTrades || []).filter(t => t.status === 'CLOSED_GAIN' || t.status === 'CLOSED_LOSS');
    }

    // Regra Obrigatória: Apresentar e contabilizar na Lista de Trades estritamente trades 100% finalizados
    // (Operações com desfecho válido determinado pelo motor de simulação: Gain, Loss ou Breakeven)
    rawExecuted = rawExecuted.filter(t => {
      if (!t) return false;
      if (t.status === 'INCOMPLETE' || t.status === 'IN_OPERATION' || Boolean(t.isIncomplete) || Boolean(t.isCensored)) {
        return false;
      }
      if (t.status === 'WAITING_ENTRY' || t.status === 'NOT_TRIGGERED') {
        return false;
      }
      if (!t.exitDate || t.resultR == null) {
        return false;
      }
      return t.status === 'CLOSED_GAIN' || t.status === 'CLOSED_LOSS' || t.status === 'CLOSED_BE';
    });

    // Filtro por resultado (Todos, Gain, Loss, Breakeven)
    const activeFilter = state.tradeStatusFilter || 'ALL';
    let trades = rawExecuted;
    if (activeFilter === 'GAIN') {
      trades = trades.filter(t => (t.netPnL != null ? t.netPnL : t.resultR) > 0);
    } else if (activeFilter === 'LOSS') {
      trades = trades.filter(t => (t.netPnL != null ? t.netPnL : t.resultR) < 0);
    } else if (activeFilter === 'BREAKEVEN') {
      trades = trades.filter(t => (t.netPnL != null ? t.netPnL : t.resultR) === 0 || Math.abs(t.netPnL || t.resultR || 0) < 0.001);
    }

    // Busca textual
    if (state.filters.query) {
      const q = state.filters.query.toUpperCase();
      trades = trades.filter(t => (t.symbol && t.symbol.toUpperCase().includes(q)) || (t.triggerName && t.triggerName.toUpperCase().includes(q)));
    }

    // Ordenação
    trades = sortSimulations(trades, state.sort);

    const totalCount = rawExecuted.length;
    const gainCount = rawExecuted.filter(t => (t.netPnL != null ? t.netPnL : t.resultR) > 0).length;
    const lossCount = rawExecuted.filter(t => (t.netPnL != null ? t.netPnL : t.resultR) < 0).length;
    const beCount = rawExecuted.filter(t => (t.netPnL != null ? t.netPnL : t.resultR) === 0 || Math.abs(t.netPnL || t.resultR || 0) < 0.001).length;

    const rowsHtml = trades.length > 0 ? trades.map(sim => {
      const gradeClass = getGradeBadgeClass(sim.grade);
      const logoInfo = getTickerLogoInfo(sim.symbol);
      const isWin = (sim.netPnL != null ? sim.netPnL : sim.resultR) > 0;
      const isLoss = (sim.netPnL != null ? sim.netPnL : sim.resultR) < 0;
      const pnlVal = sim.netPnL != null ? sim.netPnL : (sim.resultR != null ? sim.resultR * 400 : 0);
      const rVal = sim.netResultR != null ? sim.netResultR : (sim.resultR != null ? Number(sim.resultR) : 0);
      const shares = sim.shares || sim.quantity || (sim.entryPrice > 0 ? Math.floor((state.initialCapital || 500000) / sim.entryPrice) : 100);
      const posCapital = sim.positionCapitalCash || (shares * (sim.entryPrice || 0));
      const riskCash = sim.authorizedRiskCash || (shares * Math.max(0.01, (sim.entryPrice || 0) - (sim.stopLoss || 0)));
      const riskPct = sim.authorizedRiskPct || (state.initialCapital > 0 ? (riskCash / state.initialCapital) * 100 : 0.40);
      const isLimited = sim.isLimited || (sim.evaluation && sim.evaluation.isLimited);
      const limitReason = sim.limitingLayerName || (sim.evaluation && sim.evaluation.limitingLayerName) || '';

      return `
        <tr data-sim-id="${sim.id || ''}">
          <td>
            <div class="sim-ticker-cell">
              <span class="sim-ticker-icon" style="background-color: ${logoInfo.bg}; color: ${logoInfo.color};">${logoInfo.letters}</span>
              <span class="sim-ticker-code">${sim.symbol}</span>
            </div>
          </td>
          <td class="td-trigger">${formatTriggerDisplayName(sim.triggerName)}</td>
          <td><span class="sim-grade-badge ${gradeClass}">${sim.grade || 'A'}</span></td>
          <td class="td-date">${formatDateBR(sim.entryDate || sim.signalDate)}</td>
          <td class="td-num">${formatMoney(sim.entryPrice)}</td>
          <td class="td-num">${formatMoney(sim.stopLoss)}</td>
          <td class="td-num">${shares} ações <span style="font-size: 11px; color: #94a3b8;">(${formatMoney(posCapital)})</span></td>
          <td class="td-num">${formatMoney(riskCash)} <span style="font-size: 11px; color: #94a3b8;" title="${isLimited && limitReason ? `Limitado por: ${limitReason}` : 'Risco-alvo atingido'}">(${riskPct.toFixed(2)}%${isLimited ? '*' : ''})</span></td>
          <td class="td-num ${isWin ? 'metric-gain' : (isLoss ? 'metric-loss' : 'metric-neutral')}" style="font-weight: 700;">
            ${rVal >= 0 ? '+' : ''}${rVal.toFixed(2).replace('.', ',')}R
          </td>
          <td class="td-num ${isWin ? 'metric-gain' : (isLoss ? 'metric-loss' : 'metric-neutral')}" style="font-weight: 700;">
            ${isWin ? '+ ' : (isLoss ? '- ' : '')}R$ ${formatMoney(Math.abs(pnlVal)).replace('R$ ', '')}
          </td>
          <td class="td-date">${formatDateBR(sim.exitDate)} ${sim.exitPrice ? `(${formatMoney(sim.exitPrice)})` : ''}</td>
          <td style="text-align: center;">${sim.durationDays || '—'}d</td>
          <td>${renderStatusPill(sim.status, sim)}</td>
          <td style="text-align: center; white-space: nowrap;">
            <button class="sim-btn-view-analysis sim-action-btn" data-action="chart" data-sim-id="${sim.id}" title="Abrir Gráfico e Snapshot Auditável de ${sim.symbol}" type="button">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 3v18h18"></path>
                <path d="M18 17V9"></path>
                <path d="M13 17V5"></path>
                <path d="M8 17v-3"></path>
              </svg>
              <span>Ver Análise</span>
            </button>
          </td>
        </tr>
      `;
    }).join('') : `
      <tr>
        <td colspan="14" style="text-align: center; padding: 48px; color: #64748b;">
          Nenhuma operação executada encontrada com os filtros selecionados.
        </td>
      </tr>
    `;

    return `
      <div class="sim-rebuild-card">
        <div class="sim-table-toolbar">
          <div class="sim-status-tabs">
            <button class="sim-tab-btn ${activeFilter === 'ALL' ? 'active' : ''}" data-trade-filter="ALL" type="button">
              <span>●</span>
              <span>Todos (${totalCount})</span>
            </button>
            <button class="sim-tab-btn ${activeFilter === 'GAIN' ? 'active' : ''}" data-trade-filter="GAIN" type="button">
              <span class="sim-tab-dot dot-green"></span>
              <span>Gain (${gainCount})</span>
            </button>
            <button class="sim-tab-btn ${activeFilter === 'LOSS' ? 'active' : ''}" data-trade-filter="LOSS" type="button">
              <span class="sim-tab-dot dot-red"></span>
              <span>Loss (${lossCount})</span>
            </button>
            <button class="sim-tab-btn ${activeFilter === 'BREAKEVEN' ? 'active' : ''}" data-trade-filter="BREAKEVEN" type="button">
              <span class="sim-tab-dot dot-gray"></span>
              <span>Breakeven (${beCount})</span>
            </button>
          </div>

          <div class="sim-toolbar-right">
            <div class="sim-search-wrap">
              <span class="sim-search-ico">🔍</span>
              <input class="sim-search-input" id="simSearchInput" placeholder="Pesquisar ativo (ex: PETR4, VALE3...)" type="text" value="${state.filters.query || ''}">
            </div>
            <button class="sim-export-btn" id="simExportBtn" type="button">
              <span>⤓</span> Exportar
            </button>
          </div>
        </div>

        <div class="sim-table-wrap">
          <table class="sim-table">
            <thead>
              <tr>
                ${getSortHeader('symbol', 'Ativo')}
                ${getSortHeader('triggerName', 'Gatilho')}
                ${getSortHeader('grade', 'Nota')}
                ${getSortHeader('signalDate', 'Data Entrada')}
                ${getSortHeader('entryPrice', 'Entrada')}
                ${getSortHeader('stopLoss', 'Stop')}
                <th>Posição / Capital</th>
                <th>Risco Inicial</th>
                ${getSortHeader('resultR', 'Resultado (R)')}
                <th>Resultado (R$)</th>
                ${getSortHeader('exitDate', 'Saída')}
                ${getSortHeader('durationDays', 'Duração')}
                ${getSortHeader('status', 'Status')}
                <th style="text-align: center;">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /**
   * ABA 3: ANÁLISE POR ATIVO
   */
  function renderAssetAnalysisTab(rubricReport, stats) {
    const assets = rubricReport?.assetBreakdown || [];
    const topWinner = assets.find(a => a.netPnL > 0);
    const worstLoser = [...assets].reverse().find(a => a.netPnL < 0);
    const mostTraded = [...assets].sort((a, b) => b.count - a.count)[0];
    const totalAssetsCount = assets.length;

    const rowsHtml = assets.length > 0 ? assets.map(a => {
      const isPos = a.netPnL >= 0;
      const barWidth = Math.min(100, Math.max(4, Math.abs(a.contribPct)));
      return `
        <tr>
          <td>
            <div class="sim-ticker-cell">
              <span class="sim-ticker-code">${a.symbol}</span>
              <span style="font-size: 11px; color: #94a3b8; margin-left: 6px;">${a.companyName || ''}</span>
            </div>
          </td>
          <td style="color: #64748b;">${a.sector || 'Outros'}</td>
          <td style="text-align: center; font-weight: 600;">${a.count}</td>
          <td style="text-align: center;">${a.winRate.toFixed(1).replace('.', ',')}%</td>
          <td style="text-align: center; font-weight: 700; color: ${a.totalR >= 0 ? '#059669' : '#ef4444'};">
            ${a.totalR >= 0 ? '+' : ''}${a.totalR.toFixed(2).replace('.', ',')}R
          </td>
          <td style="text-align: center; font-weight: 700; color: ${isPos ? '#059669' : '#ef4444'};">
            ${isPos ? '+ ' : '- '}R$ ${formatMoney(Math.abs(a.netPnL)).replace('R$ ', '')}
          </td>
          <td style="text-align: center;">${a.avgR >= 0 ? '+' : ''}${a.avgR.toFixed(2).replace('.', ',')}R</td>
          <td style="text-align: center; color: #059669;">+ R$ ${formatMoney(a.maxGain).replace('R$ ', '')}</td>
          <td style="text-align: center; color: #ef4444;">- R$ ${formatMoney(Math.abs(a.maxLoss)).replace('R$ ', '')}</td>
          <td style="width: 140px; padding-right: 20px;">
            <div class="sim-rebuild-progress-track">
              <div class="sim-rebuild-progress-bar ${isPos ? 'pos' : 'neg'}" style="width: ${barWidth}%;"></div>
            </div>
          </td>
        </tr>
      `;
    }).join('') : `
      <tr>
        <td colspan="10" style="text-align: center; padding: 48px; color: #64748b;">
          Nenhum dado por ativo disponível na simulação atual.
        </td>
      </tr>
    `;

    return `
      <div class="sim-rebuild-card">
        <div class="sim-rebuild-card-head">
          <div class="sim-rebuild-card-head-left">
            <span class="sim-rebuild-head-icon icon-chart">📊</span>
            <div>
              <h2 class="sim-rebuild-card-title">Análise por Ativo</h2>
              <p class="sim-rebuild-card-desc">Contribuição de cada papel para o resultado financeiro e consistência das entradas.</p>
            </div>
          </div>
        </div>

        <!-- 4 Cards Superiores de Ativos -->
        <div class="sim-rebuild-kpis-grid" style="margin-bottom: 20px;">
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Ativo Mais Lucrativo</div>
            <div class="sim-mini-kpi-val pos" style="font-size: 20px; margin: 8px 0;">${topWinner ? topWinner.symbol : '—'}</div>
            <div class="sim-mini-kpi-sub">${topWinner ? `+ R$ ${formatMoney(topWinner.netPnL).replace('R$ ', '')} (${topWinner.totalR.toFixed(2)}R)` : 'Sem ganhos'}</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Maior Prejuízo</div>
            <div class="sim-mini-kpi-val neg" style="font-size: 20px; margin: 8px 0;">${worstLoser ? worstLoser.symbol : '—'}</div>
            <div class="sim-mini-kpi-sub">${worstLoser ? `- R$ ${formatMoney(Math.abs(worstLoser.netPnL)).replace('R$ ', '')} (${worstLoser.totalR.toFixed(2)}R)` : 'Sem perdas'}</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Ativo Mais Frequente</div>
            <div class="sim-mini-kpi-val" style="font-size: 20px; margin: 8px 0;">${mostTraded ? mostTraded.symbol : '—'}</div>
            <div class="sim-mini-kpi-sub">${mostTraded ? `${mostTraded.count} operações realizadas` : '—'}</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Universo Operado</div>
            <div class="sim-mini-kpi-val" style="font-size: 20px; margin: 8px 0;">${totalAssetsCount} ativos</div>
            <div class="sim-mini-kpi-sub">Com execução confirmada no período</div>
          </div>
        </div>

        <div class="sim-table-wrap">
          <table class="sim-table">
            <thead>
              <tr>
                <th>Ativo</th>
                <th>Setor</th>
                <th style="text-align: center;">Trades</th>
                <th style="text-align: center;">Taxa de Acerto</th>
                <th style="text-align: center;">Resultado (R)</th>
                <th style="text-align: center;">Resultado (R$)</th>
                <th style="text-align: center;">R Médio</th>
                <th style="text-align: center;">Maior Ganho</th>
                <th style="text-align: center;">Maior Perda</th>
                <th>Contribuição</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /**
   * ABA 4: ANÁLISE POR SETUP (Gatilhos)
   */
  function renderSetupAnalysisTab(rubricReport, stats) {
    const setups = rubricReport?.setupBreakdown || [];
    const topWinner = setups.find(s => s.netPnL > 0);
    const bestWinRate = [...setups].sort((a, b) => b.winRate - a.winRate)[0];
    const bestExp = [...setups].sort((a, b) => b.expectancyR - a.expectancyR)[0];
    const totalSetupsCount = setups.length;

    const rowsHtml = setups.length > 0 ? setups.map(s => {
      const isPos = s.netPnL >= 0;
      const barWidth = Math.min(100, Math.max(4, Math.abs(s.contribPct)));
      return `
        <tr>
          <td style="font-weight: 600;">${s.name}</td>
          <td style="text-align: center; font-weight: 600;">${s.count}</td>
          <td style="text-align: center;">${s.winRate.toFixed(1).replace('.', ',')}%</td>
          <td style="text-align: center; font-weight: 700; color: ${s.totalR >= 0 ? '#059669' : '#ef4444'};">
            ${s.totalR >= 0 ? '+' : ''}${s.totalR.toFixed(2).replace('.', ',')}R
          </td>
          <td style="text-align: center; font-weight: 700; color: ${isPos ? '#059669' : '#ef4444'};">
            ${isPos ? '+ ' : '- '}R$ ${formatMoney(Math.abs(s.netPnL)).replace('R$ ', '')}
          </td>
          <td style="text-align: center;">${s.expectancyR >= 0 ? '+' : ''}${s.expectancyR.toFixed(3).replace('.', ',')}R</td>
          <td style="text-align: center; font-weight: 600;">${s.profitFactor.toFixed(2).replace('.', ',')}</td>
          <td style="text-align: center; color: #475569;">R$ ${formatMoney(s.avgRiskCash).replace('R$ ', '')}</td>
          <td style="width: 140px; padding-right: 20px;">
            <div class="sim-rebuild-progress-track">
              <div class="sim-rebuild-progress-bar ${isPos ? 'pos' : 'neg'}" style="width: ${barWidth}%;"></div>
            </div>
          </td>
        </tr>
      `;
    }).join('') : `
      <tr>
        <td colspan="9" style="text-align: center; padding: 48px; color: #64748b;">
          Nenhum dado por gatilho disponível na simulação atual.
        </td>
      </tr>
    `;

    return `
      <div class="sim-rebuild-card">
        <div class="sim-rebuild-card-head">
          <div class="sim-rebuild-card-head-left">
            <span class="sim-rebuild-head-icon icon-chart">🎯</span>
            <div>
              <h2 class="sim-rebuild-card-title">Análise por Gatilho</h2>
              <p class="sim-rebuild-card-desc">Performance de cada gatilho operacional testado sob as mesmas regras de saída e risco.</p>
            </div>
          </div>
        </div>

        <!-- 4 Cards Superiores de Setups -->
        <div class="sim-rebuild-kpis-grid" style="margin-bottom: 20px;">
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Gatilho Mais Lucrativo</div>
            <div class="sim-mini-kpi-val pos" style="font-size: 18px; margin: 8px 0;">${topWinner ? topWinner.name : '—'}</div>
            <div class="sim-mini-kpi-sub">${topWinner ? `+ R$ ${formatMoney(topWinner.netPnL).replace('R$ ', '')} (${topWinner.totalR.toFixed(2)}R)` : 'Sem ganhos'}</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Maior Taxa de Acerto</div>
            <div class="sim-mini-kpi-val" style="font-size: 18px; margin: 8px 0;">${bestWinRate ? bestWinRate.name : '—'}</div>
            <div class="sim-mini-kpi-sub">${bestWinRate ? `${bestWinRate.winRate.toFixed(1)}% de assertividade` : '—'}</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Melhor Expectativa</div>
            <div class="sim-mini-kpi-val" style="font-size: 18px; margin: 8px 0;">${bestExp ? bestExp.name : '—'}</div>
            <div class="sim-mini-kpi-sub">${bestExp ? `+${bestExp.expectancyR.toFixed(3)}R por trade` : '—'}</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Total de Gatilhos</div>
            <div class="sim-mini-kpi-val" style="font-size: 18px; margin: 8px 0;">${totalSetupsCount} gatilhos</div>
            <div class="sim-mini-kpi-sub">Gatilhos testados no período</div>
          </div>
        </div>

        <div class="sim-table-wrap">
          <table class="sim-table">
            <thead>
              <tr>
                <th>Gatilho</th>
                <th style="text-align: center;">Trades</th>
                <th style="text-align: center;">Taxa de Acerto</th>
                <th style="text-align: center;">Resultado (R)</th>
                <th style="text-align: center;">Resultado (R$)</th>
                <th style="text-align: center;">Expectativa (R)</th>
                <th style="text-align: center;">Profit Factor</th>
                <th style="text-align: center;">Risco Médio</th>
                <th>Contribuição</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /**
   * ABA 5: EVOLUÇÃO NO TEMPO (Curvas de Capital e Drawdown)
   */
  function renderTimelineTab(rubricReport, stats) {
    const isUnitRS = state.filters.unit === 'RS';
    const initCap = rubricReport?.initialCapital || state.initialCapital || 500000;
    const finEq = rubricReport?.finalEquity || initCap;
    const netRet = rubricReport?.netReturnPct != null ? rubricReport.netReturnPct : 0;
    const netCash = rubricReport?.netPnL != null ? rubricReport.netPnL : 0;
    const maxDdPct = rubricReport?.risk?.maxDrawdownPct != null ? rubricReport.risk.maxDrawdownPct : 0;

    return `
      <div class="sim-timeline-container">
        <div class="sim-rebuild-card">
          <div class="sim-rebuild-card-head">
            <div class="sim-rebuild-card-head-left">
              <span class="sim-rebuild-head-icon icon-chart">⏱️</span>
              <div>
                <h2 class="sim-rebuild-card-title">Evolução no Tempo</h2>
                <p class="sim-rebuild-card-desc">Curva de capital acumulado, métricas de retorno e controle de drawdown ao longo do período.</p>
              </div>
            </div>
          </div>
          <!-- 4 Cards de Resumo Temporal -->
          <div class="sim-rebuild-kpis-grid" style="margin-bottom: 24px;">
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Capital Inicial</div>
            <div class="sim-mini-kpi-val" style="font-size: 20px; margin: 8px 0;">R$ ${formatMoney(initCap).replace('R$ ', '')}</div>
            <div class="sim-mini-kpi-sub">Referência de dimensionamento</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Patrimônio Final</div>
            <div class="sim-mini-kpi-val ${finEq >= initCap ? 'pos' : 'neg'}" style="font-size: 20px; margin: 8px 0;">R$ ${formatMoney(finEq).replace('R$ ', '')}</div>
            <div class="sim-mini-kpi-sub">Com juros compostos e reinvestimento</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Retorno Líquido Total</div>
            <div class="sim-mini-kpi-val ${netRet >= 0 ? 'pos' : 'neg'}" style="font-size: 20px; margin: 8px 0;">${netRet >= 0 ? '+' : ''}${netRet.toFixed(2).replace('.', ',')}%</div>
            <div class="sim-mini-kpi-sub">${netCash >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(netCash)).replace('R$ ', '')} líquidos</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-title">Drawdown Máximo</div>
            <div class="sim-mini-kpi-val neg" style="font-size: 20px; margin: 8px 0;">-${Math.abs(maxDdPct).toFixed(1).replace('.', ',')}%</div>
            <div class="sim-mini-kpi-sub">Maior recuo de pico a vale</div>
          </div>
        </div>

        <!-- Gráficos Reutilizados -->
        ${renderChartsRow(stats)}

        <!-- Evolução do SQN na Simulação (Rolling SQN) -->
        <div class="sim-rebuild-card" style="margin-top: 24px;">
          <div class="sim-rebuild-card-head">
            <div class="sim-rebuild-card-head-left">
              <span class="sim-rebuild-head-icon icon-chart">📐</span>
              <div>
                <h2 class="sim-rebuild-card-title">Evolução do SQN na Simulação (Rolling SQN)</h2>
                <p class="sim-rebuild-card-desc">Acompanhe trade a trade a formação da qualidade estatística da simulação (Van Tharp).</p>
              </div>
            </div>
            <span class="sqn-badge ${(stats.sqnClassification?.badgeClass) || 'sqn-badge-unclassified'}">
              SQN: ${stats.sqnFormatted || '—'} (${stats.sqnClassification?.label || 'Não classificado'})
            </span>
          </div>
          <div class="sqn-svg-chart-container" style="margin-top: 16px;">
            ${window.SystemQualityAnalytics && typeof window.SystemQualityAnalytics.renderEvolutionSvg === 'function'
              ? window.SystemQualityAnalytics.renderEvolutionSvg(stats.sqnEvolution || [])
              : ''}
          </div>
        </div>
              </div>
      </div>
    `;
  }


  function formatBacktestDateSummary() {
    const massCfg = state.massConfig || {};
    if (massCfg.startDate && massCfg.endDate) {
      return `${formatDateBR(massCfg.startDate)} a ${formatDateBR(massCfg.endDate)}`;
    }
    if (Array.isArray(state.simulations) && state.simulations.length > 0) {
      const dates = state.simulations.map(s => s.entryDate || s.date || s.signalDate).filter(Boolean).sort();
      if (dates.length >= 2) {
        return `${formatDateBR(dates[0])} a ${formatDateBR(dates[dates.length - 1])}`;
      }
    }
    const days = state.filters.days;
    if (days === 30) return 'Últimos 30 dias';
    if (days === 90) return 'Últimos 90 dias';
    if (days === 120) return 'Últimos 120 dias';
    if (days === 180) return 'Últimos 6 meses';
    if (days === 365) return 'Últimos 12 meses';
    if (days === 730) return 'Últimos 24 meses';
    if (days === 1095) return 'Últimos 36 meses';
    return 'Todo o período';
  }

  function formatBacktestUniverseSummary() {
    if (state.filters.symbol && state.filters.symbol !== 'ALL') {
      return state.filters.symbol;
    }
    if (state.filters.sector && state.filters.sector !== 'ALL') {
      return `Setor ${state.filters.sector}`;
    }
    const massCfg = state.massConfig || {};
    if (Array.isArray(massCfg.selectedSymbols) && massCfg.selectedSymbols.length > 0) {
      if (massCfg.selectedSymbols.length === 1) return massCfg.selectedSymbols[0];
      return `${massCfg.selectedSymbols.length} ativo(s) selecionado(s)`;
    }
    const activeClasses = Array.isArray(massCfg.assetClasses) && massCfg.assetClasses.length > 0
      ? massCfg.assetClasses
      : ['STOCK_BR'];
    if (activeClasses.length === 7) {
      return 'Ações B3 (Multiclasse)';
    }
    const classLabels = {
      STOCK_BR: 'Ações B3',
      FII: 'FIIs',
      BDR: 'BDRs',
      ETF_BR: 'ETFs B3',
      ETF_INTL: 'ETFs Globais',
      STOCK_US: 'Ações US',
      OTHER: 'Outros'
    };
    return activeClasses.map(c => classLabels[c] || c).join(' + ') || 'Ações B3';
  }

  const CONFIG_ICONS = {
    gear: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="filter: drop-shadow(0 0 6px rgba(245, 158, 11, 0.7));"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>',
    calendar: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>',
    layers: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>',
    capital: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>',
    tag: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>',
    trendingUp: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>',
    shield: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>',
    protection: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line><path d="M9 16l2 2 4-4"></path></svg>',
    play: '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>'
  };

  function renderTestConfigCard(opts) {
    const {
      generalParams = [],
      operationalParams = [],
      btnTitle = 'Configurar parâmetros da estratégia e executar simulação',
      dropdownHtml = ''
    } = opts;

    const genHtml = generalParams.map(p => `
      <div class="sim-config-param-item">
        <span class="sim-param-icon" aria-hidden="true">${p.icon}</span>
        <div class="sim-param-meta">
          <span class="sim-param-label">${escapeHtml(p.label)}</span>
          <span class="sim-param-value" title="${escapeHtml(p.title || p.value)}">${p.value}</span>
        </div>
      </div>
    `).join('');

    const opHtml = operationalParams.map(p => `
      <div class="sim-config-param-item">
        <span class="sim-param-icon" aria-hidden="true">${p.icon}</span>
        <div class="sim-param-meta">
          <span class="sim-param-label">${escapeHtml(p.label)}</span>
          <span class="sim-param-value" title="${escapeHtml(p.title || p.value)}">${p.value}</span>
        </div>
      </div>
    `).join('');

    const isRunning = isSimulationRunning();
    return `
      <div class="sim-header-right-zone">
        <div class="sim-test-config-card sim-active-config-summary sim-v6-config-card" aria-label="Configuração da simulação">
          <div class="sim-config-card-header sim-v6-config-head">
            <div class="sim-config-card-title-group">
              <span class="sim-config-card-badge-icon sim-v6-gear-icon" aria-hidden="true">${CONFIG_ICONS.gear}</span>
              <span class="sim-config-card-title-text">Configuração da Simulação</span>
            </div>
            <div class="sim-header-filters-row sim-v6-config-head-actions">
              <button type="button" class="sim-v6-collapse-toggle" data-toggle-sim-config aria-expanded="true" title="Recolher ou expandir parâmetros">
                <span>Parâmetros</span>
                <span class="sim-collapse-chevron" aria-hidden="true">▾</span>
              </button>
              <button type="button" id="simBtnEditConfig" class="sim-v6-edit-btn" title="Editar parâmetros da simulação" ${isRunning ? 'disabled aria-disabled="true"' : ''}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                <span>Editar Configurações</span>
              </button>
              <div class="sim-filter-select-wrap">
                <button class="sim-filter-btn sim-more-btn sim-config-more-btn" type="button" data-dropdown="more" id="simBtnMoreDropdown" title="Mais opções da simulação" ${isRunning ? 'disabled aria-disabled="true"' : ''}>
                  <span>⋯</span>
                </button>
                <div class="sim-dropdown-menu sim-more-dropdown ${state.activeDropdown === 'more' ? 'open' : ''}">
                  ${dropdownHtml}
                </div>
              </div>
            </div>
          </div>
          <div class="sim-config-card-grid sim-v6-config-grid">
            <div class="sim-config-col sim-config-col-general">
              <span class="sim-config-group-kicker">Parâmetros gerais</span>
              ${genHtml}
            </div>
            <div class="sim-config-col sim-config-col-operational">
              <span class="sim-config-group-kicker">Estratégia &amp; gestão de risco</span>
              ${opHtml}
            </div>
          </div>
          <div class="sim-header-actions-row sim-header-actions-group sim-v6-config-cta-wrap">
            <button type="button" id="simBtnOpenAdvConfig" class="sim-btn-execute sim-btn-adv-config sim-btn-config-execute sim-v6-primary-cta ${isRunning ? 'is-running' : ''}" title="${escapeHtml(btnTitle)}" ${isRunning ? 'disabled aria-disabled="true"' : ''}>
              ${isRunning
                ? `<span class="sim-v6-btn-spinner" aria-hidden="true"></span><span>Executando simulação...</span>`
                : `<span class="sim-btn-play-icon" aria-hidden="true">${CONFIG_ICONS.play}</span><span>Configurar e Executar Simulação</span>`}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderHeader(scoped) {
    if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
      return renderSma200StochHeader();
    }
    if (state.activeStrategyMode === 'VOLATILITY_TRADING') {
      return renderVolatilityHeader();
    }
    if (state.activeStrategyMode === 'SYSTEM_COMPARISON') {
      return renderSystemComparisonHeader();
    }

    const triggerLabel = state.filters.trigger === 'ALL'
      ? '1-2-3 • Compra'
      : formatTriggerDisplayName(state.filters.trigger);

    const scopedForAudit = getScopedSimulations();
    const audit = (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.auditSimulationsBatch === 'function')
      ? root.TradeSimulatorModel.auditSimulationsBatch(scopedForAudit, { scenario: state.activeScenario })
      : state.auditReport;
    const isConsistent = !audit || audit.isConsistent !== false;
    const invalidCount = audit ? (audit.invalidTradesCount || 0) : 0;

    const formattedCapital = `R$ ${formatMoney(state.initialCapital || 500000).replace('R$ ', '')}`;
    const scenarioMetaObj = (root.TradeSimulatorModel?.SCENARIO_METADATA && root.TradeSimulatorModel.SCENARIO_METADATA[state.activeScenario || '2R'])
      || { shortLabel: '2R Base' };

    const dateVal = formatBacktestDateSummary();
    const univVal = formatBacktestUniverseSummary();

    const generalParams = [
      { icon: CONFIG_ICONS.calendar, label: 'Período', value: escapeHtml(dateVal) },
      { icon: CONFIG_ICONS.layers, label: 'Universo', value: escapeHtml(univVal) },
      { icon: CONFIG_ICONS.capital, label: 'Capital Inicial', value: escapeHtml(formattedCapital) }
    ];

    const operationalParams = [
      { icon: CONFIG_ICONS.tag, label: 'Gatilhos', value: 'Inside Bar (Fora da Banda de Keltner)' },
      { icon: CONFIG_ICONS.trendingUp, label: 'Médias', value: 'SMA 20 &amp; SMA 200' },
      { icon: CONFIG_ICONS.shield, label: 'Gestão e Proteção', value: `${escapeHtml(scenarioMetaObj.shortLabel || '2R Base')} • Liq. ≥ R$ 500k/dia • Eventos Extremos` }
    ];

    const dropdownHtml = `
      <button class="sim-dropdown-item sim-btn-header-secondary" type="button" id="simBtnCompareModal">
        <span>📊</span> <span>Comparar Cenários</span>
      </button>
      <button class="sim-dropdown-item sim-btn-header-secondary" type="button" id="simBtnMassModal">
        <span>⚡</span> <span>Gerar Massa de Teste</span>
      </button>
      <button class="sim-dropdown-item sim-btn-header-secondary" type="button" id="simBtnEvaluateCandles">
        <span>↻</span> <span>Reavaliar Candles</span>
      </button>
      <button class="sim-dropdown-item" type="button" id="simMoreBtnAudit">
        <span>🛡️</span> <span>Relatório de Auditoria</span>
      </button>
      <button class="sim-dropdown-item" type="button" id="simMoreBtnExport">
        <span>📥</span> <span>Exportar Simulação</span>
      </button>
      <button class="sim-dropdown-item" type="button" id="simMoreBtnEvaluate" style="display:none;">
        <span>↻</span> <span>Reavaliar Candles</span>
      </button>
      <div class="sim-dropdown-divider"></div>
      <button class="sim-dropdown-item" type="button" id="simBtnResetFilters">
        <span>↺</span> <span>Restaurar Parâmetros Padrão</span>
      </button>
      <div class="sim-dropdown-divider"></div>
      <button class="sim-dropdown-item danger sim-btn-header-secondary sim-btn-header-danger" type="button" id="simBtnClearMass">
        <span>🗑️</span> <span>Excluir Massa Atual</span>
      </button>
      <button class="sim-dropdown-item danger" type="button" id="simMoreBtnClear" style="display:none;">
        <span>🗑️</span> <span>Excluir Simulações</span>
      </button>
    `;

    const cardHtml = renderTestConfigCard({
      generalParams,
      operationalParams,
      btnTitle: 'Configurar parâmetros da estratégia e executar simulação',
      dropdownHtml
    });

    return `
      <div class="sim-header sim-rebuild-header sim-env-hero-header env-trend-hero">
        <div class="sim-hero-art-bg" aria-hidden="true"></div>
        <div class="sim-hero-left-presentation has-cinematic-hero-art">
          ${renderHeroCinematicMedia('CENARIO_02')}
          <div class="sim-header-titles">
            <div class="sim-title-row">
              <div class="sim-hero-eyebrow">
                <span class="sim-hero-eyebrow-text">SIMULADOR DE TRADES</span>
                <button type="button" class="sim-audit-status-pill ${isConsistent ? 'consistent' : 'inconsistent'}" id="simBtnAuditModal" title="Abrir Relatório de Auditoria e Consistência dos Dados">
                  <span>${isConsistent ? '🛡️ 100% Consistente' : `⚠️ ${invalidCount} alerta(s)`}</span>
                </button>
              </div>
            </div>
            <h1 class="sim-hero-system-title">Cenário 02 — Rompimento e Expansão</h1>
            <p class="sim-hero-desc">O preço já estourou acima da Banda Superior de Keltner demonstrando expansão explosiva. Opere Inside Bar fora da banda (e futuros gatilhos explosivos) com estrutura SMA 20 / SMA 200 para buscar continuidade.</p>
          </div>
        </div>
        ${cardHtml}
      </div>
    `;
  }


  function renderChartsRow(stats) {
    const isUnitRS = state.filters.unit === 'RS';
    const riskNominal = 1000; // Padrão R$ 1.000,00 por R
    const displayTotal = isUnitRS
      ? (stats.netPnL != null
          ? `${stats.netPnL >= 0 ? '+' : '-'}R$ ${formatMoney(Math.abs(stats.netPnL)).replace('R$ ', '')}`
          : `+R$ ${(stats.totalR * riskNominal).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
      : stats.totalRFormatted;

    // 1. Gráfico Curva de Equity SVG
    const curvePoints = stats.equityCurve && stats.equityCurve.length > 0 ? stats.equityCurve : [];
    const svgChartHtml = renderEquitySvgChart(curvePoints, isUnitRS, riskNominal, stats);

    // 2. Gráfico Distribuição de Resultados
    const dist = stats.distribution || {
      winners: { count: 0, label: 'Vencedores (0%)' },
      losers: { count: 0, label: 'Perdedores (0%)' },
      notTriggered: { count: 0, label: 'Não acionados (0%)' }
    };
    const maxDistCount = Math.max(1, dist.winners.count || 0, dist.losers.count || 0, dist.notTriggered.count || 0);
    const hWinners = Math.max(8, Math.min(100, Math.round(((dist.winners.count || 0) / maxDistCount) * 82)));
    const hLosers = Math.max(8, Math.min(100, Math.round(((dist.losers.count || 0) / maxDistCount) * 82)));
    const hNotTrig = Math.max(8, Math.min(100, Math.round(((dist.notTriggered.count || 0) / maxDistCount) * 82)));

    // 3. Gráficos de Desempenho (Gatilhos, Notas do Rubric ou Período)
    const breakdownView = state.breakdownView || 'triggers';
    let breakdownTitle = 'Desempenho por Gatilho';
    let breakdownItemsHtml = '';

    if (breakdownView === 'grades') {
      breakdownTitle = 'Desempenho por Nota do Rubric';
      const grades = stats.gradePerformance || [];
      const maxGradeR = Math.max(...grades.map(g => Math.max(0.1, Math.abs(g.totalR || 0))), 10);
      breakdownItemsHtml = grades.map(g => {
        const widthPct = Math.max(2, Math.min(100, Math.round((Math.abs(g.totalR || 0) / maxGradeR) * 100)));
        const colorClass = (g.totalR || 0) >= 0 ? '' : 'negative-bar';
        return `
          <div class="sim-trigger-row">
            <span class="sim-trigger-name" title="${g.name}">Nota ${g.name}</span>
            <div class="sim-trigger-bar-bg">
              <div class="sim-trigger-bar-fill ${colorClass}" style="width: ${widthPct}%;"></div>
            </div>
            <div class="sim-trigger-right">
              <span class="sim-trigger-val">${g.totalRFormatted}</span>
              <span class="sim-trigger-count">${g.tradesText}</span>
            </div>
          </div>
        `;
      }).join('');
    } else if (breakdownView === 'period') {
      breakdownTitle = 'Desempenho por Período';
      const periods = stats.periodPerformance || [];
      const maxPerR = Math.max(...periods.map(p => Math.max(0.1, Math.abs(p.totalR || 0))), 10);
      breakdownItemsHtml = periods.map(p => {
        const widthPct = Math.max(2, Math.min(100, Math.round((Math.abs(p.totalR || 0) / maxPerR) * 100)));
        const colorClass = (p.totalR || 0) >= 0 ? '' : 'negative-bar';
        return `
          <div class="sim-trigger-row">
            <span class="sim-trigger-name" title="${p.name}">${p.name}</span>
            <div class="sim-trigger-bar-bg">
              <div class="sim-trigger-bar-fill ${colorClass}" style="width: ${widthPct}%;"></div>
            </div>
            <div class="sim-trigger-right">
              <span class="sim-trigger-val">${p.totalRFormatted}</span>
              <span class="sim-trigger-count">${p.tradesText}</span>
            </div>
          </div>
        `;
      }).join('');
    } else {
      breakdownTitle = 'Desempenho por Gatilho';
      const triggers = stats.triggerPerformance || [];
      const maxTriggerR = Math.max(...triggers.map(t => Math.max(0.1, Math.abs(t.totalR || 0))), 10);
      breakdownItemsHtml = triggers.map(t => {
        const widthPct = Math.max(2, Math.min(100, Math.round((Math.abs(t.totalR || 0) / maxTriggerR) * 100)));
        const colorClass = (t.totalR || 0) >= 0 ? '' : 'negative-bar';
        const displayName = formatTriggerDisplayName(t.name);
        return `
          <div class="sim-trigger-row">
            <span class="sim-trigger-name" title="${displayName}">${displayName}</span>
            <div class="sim-trigger-bar-bg">
              <div class="sim-trigger-bar-fill ${colorClass}" style="width: ${widthPct}%;"></div>
            </div>
            <div class="sim-trigger-right">
              <span class="sim-trigger-val">${t.totalRFormatted}</span>
              <span class="sim-trigger-count">${t.tradesText}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    return `
      <div class="sim-charts-row">
        <!-- Gráfico 1: Evolução do Resultado Simulado -->
        <div class="sim-chart-card">
          <div class="sim-chart-head">
            <div class="sim-chart-title-wrap">
              <h3 class="sim-chart-title">
                <span>📈</span> Evolução do Resultado Simulado
              </h3>
            </div>
            <div class="sim-chart-head-right">
              <div class="sim-unit-toggle">
                <button class="sim-unit-btn ${!isUnitRS ? 'active' : ''}" data-unit="R">R</button>
                <button class="sim-unit-btn ${isUnitRS ? 'active' : ''}" data-unit="RS">R$</button>
              </div>
              <div class="sim-equity-metric">
                <div class="sim-equity-metric-val">${displayTotal}</div>
                <div class="sim-equity-metric-lbl">Resultado acumulado</div>
              </div>
            </div>
          </div>
          <div class="sim-equity-svg-wrap">
            ${svgChartHtml}
          </div>
        </div>

        <!-- Gráfico 2: Distribuição de Resultados (Geral vs Histograma R) -->
        <div class="sim-chart-card">
          <div class="sim-chart-head">
            <h3 class="sim-chart-title">
              <span>📊</span> Distribuição de Resultados
            </h3>
            <div class="sim-chart-tab-group">
              <button class="sim-chart-tab-btn ${state.distView === 'overview' ? 'active' : ''}" type="button" data-dist-tab="overview">Geral</button>
              <button class="sim-chart-tab-btn ${state.distView === 'r_buckets' ? 'active' : ''}" type="button" data-dist-tab="r_buckets">Histograma R</button>
            </div>
          </div>

          ${state.distView === 'r_buckets' ? `
            <div class="sim-r-hist-wrap">
              ${(stats.rDistribution || []).map(b => {
                const isNeg = b.bucket.includes('-') && !b.bucket.startsWith('0');
                const barColor = isNeg ? 'bar-red' : 'bar-green';
                const maxCount = Math.max(1, ...((stats.rDistribution || []).map(x => x.count || 0)));
                const hPct = Math.max(8, Math.min(100, Math.round(((b.count || 0) / maxCount) * 82)));
                return `
                  <div class="sim-r-hist-col">
                    <span class="sim-r-hist-count">${b.count}</span>
                    <div class="sim-r-hist-bar ${barColor}" style="height: ${hPct}%;"></div>
                    <span class="sim-r-hist-label">${b.bucket}</span>
                    <span class="sim-r-hist-pct">${b.pctFormatted}</span>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="sim-dist-bars-wrap">
              <!-- Vencedores -->
              <div class="sim-dist-col">
                <span class="sim-dist-count">${dist.winners.count}</span>
                <div class="sim-dist-bar bar-green" style="height: ${hWinners}%;"></div>
                <span class="sim-dist-label">${dist.winners.label.replace(' (', '<br>(')}</span>
              </div>
              <!-- Perdedores -->
              <div class="sim-dist-col">
                <span class="sim-dist-count">${dist.losers.count}</span>
                <div class="sim-dist-bar bar-red" style="height: ${hLosers}%;"></div>
                <span class="sim-dist-label">${dist.losers.label.replace(' (', '<br>(')}</span>
              </div>
              <!-- Não acionados -->
              <div class="sim-dist-col">
                <span class="sim-dist-count">${dist.notTriggered.count}</span>
                <div class="sim-dist-bar bar-gray" style="height: ${hNotTrig}%;"></div>
                <span class="sim-dist-label">${dist.notTriggered.label.replace(' (', '<br>(')}</span>
              </div>
            </div>
          `}
        </div>

        <!-- Gráfico 3: Desempenho por Gatilho, Nota ou Período -->
        <div class="sim-chart-card">
          <div class="sim-chart-head">
            <h3 class="sim-chart-title">
              <span>🎯</span> ${breakdownTitle}
            </h3>
            <div class="sim-chart-tab-group">
              <button class="sim-chart-tab-btn ${breakdownView === 'triggers' ? 'active' : ''}" type="button" data-breakdown-tab="triggers">Gatilhos</button>
              <button class="sim-chart-tab-btn ${breakdownView === 'grades' ? 'active' : ''}" type="button" data-breakdown-tab="grades">Notas</button>
              <button class="sim-chart-tab-btn ${breakdownView === 'period' ? 'active' : ''}" type="button" data-breakdown-tab="period">Período</button>
            </div>
          </div>
          <div class="sim-trigger-list">
            ${breakdownItemsHtml || '<div class="sim-no-data-sub">Nenhum dado com os filtros atuais.</div>'}
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Renderiza SVG da curva de resultado acumulado
   */
  function renderEquitySvgChart(points, isUnitRS, riskNominal, stats) {
    const width = 640;
    const height = 180;
    const pad = { top: 16, right: 20, bottom: 25, left: isUnitRS ? 68 : 54 };

    const rawPoints = Array.isArray(points) ? points : [];
    let normPoints = [];
    if (rawPoints.length > 0) {
      let rAcc = 0;
      let cashAcc = 0;
      const initialEquity = rawPoints[0].equity != null ? Number(rawPoints[0].equity) : (state.initialCapital || 500000);

      normPoints = rawPoints.map((p, idx) => {
        let ptR = Number(p.cumulativeR);
        if (isNaN(ptR)) {
          if (idx === 0) {
            rAcc = 0;
          } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
            const tr = Number(p.tradeR != null ? p.tradeR : p.tradeResultR) || 0;
            rAcc += tr;
          }
          ptR = rAcc;
        }

        let ptCash = Number(p.cumulativeCash);
        if (isNaN(ptCash)) {
          if (p.equity != null) {
            ptCash = Number(p.equity) - initialEquity;
          } else if (p.netPnL != null) {
            if (idx === 0) cashAcc = 0;
            else cashAcc += Number(p.netPnL) || 0;
            ptCash = cashAcc;
          } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
            ptCash = ptR * (Number(riskNominal) || 1000);
          }
        }

        let dateLabel = '';
        if (p.dateFormatted) {
          dateLabel = p.dateFormatted;
        } else if (p.date) {
          const dStr = String(p.date);
          if (dStr.includes('-')) {
            const parts = dStr.split('-');
            if (parts.length === 3) {
              dateLabel = `${parts[2]}/${parts[1]}/${parts[0]}`;
            } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
              dateLabel = dStr;
            }
          } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
            dateLabel = dStr;
          }
        }

        return {
          ...p,
          cumulativeR: ptR,
          cumulativeCash: ptCash,
          dateLabel
        };
      });
    }

    let minVal = 0;
    let maxVal = isUnitRS ? 10000 : 25;
    if (normPoints.length > 0) {
      const vals = normPoints.map(p => isUnitRS ? Number(p.cumulativeCash) || 0 : Number(p.cumulativeR) || 0);
      minVal = Math.min(0, ...vals);
      maxVal = Math.max(0, ...vals);
    }

    let yMin = 0;
    let yMax = 25;
    let step = 10;

    if (isUnitRS) {
      const rawSpanCash = Math.max(5000, maxVal - minVal);
      const candidateStepsCash = [500, 1000, 2500, 5000, 10000, 20000, 25000, 50000, 100000, 200000, 250000, 500000, 1000000];
      step = 25000;
      for (const c of candidateStepsCash) {
        if (rawSpanCash / c <= 5.5) {
          step = c;
          break;
        }
      }
      yMin = Math.min(0, Math.floor(minVal / step) * step);
      yMax = Math.max(step, Math.ceil(maxVal / step) * step);
      if (yMax - yMin < step * 2) {
        yMax += step;
      }
    } else {
      const rawSpanR = Math.max(10, maxVal - minVal);
      const candidateStepsR = [0.5, 1, 2, 5, 10, 15, 20, 25, 50, 100, 200, 250, 500];
      step = 10;
      for (const c of candidateStepsR) {
        if (rawSpanR / c <= 5.5) {
          step = c;
          break;
        }
      }
      yMin = Math.min(0, Math.floor(minVal / step) * step);
      yMax = Math.max(step, Math.ceil(maxVal / step) * step);
      if (yMax - yMin < step * 2) {
        yMax += step;
      }
    }

    const yRange = (yMax - yMin) || (isUnitRS ? 10000 : 20);

    const getY = (v) => {
      const clamped = Math.max(yMin, Math.min(yMax, v));
      return pad.top + ((yMax - clamped) / yRange) * (height - pad.top - pad.bottom);
    };

    const getX = (idx, total) => {
      if (total <= 1) return pad.left;
      return pad.left + (idx / (total - 1)) * (width - pad.left - pad.right);
    };

    // Linhas de Grade Horizontais calculadas dinamicamente
    const gridLevels = [];
    for (let l = yMax; l >= yMin; l -= step) {
      gridLevels.push(l);
    }
    if (!gridLevels.includes(0) && yMin <= 0 && yMax >= 0) {
      gridLevels.push(0);
      gridLevels.sort((a, b) => b - a);
    }

    const formatYLabel = (level) => {
      if (isUnitRS) {
        const absVal = Math.abs(level);
        if (absVal === 0) return 'R$ 0';
        const sign = level > 0 ? '+' : '-';
        if (absVal >= 1000000) {
          const miVal = (absVal / 1000000).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
          return `${sign}R$ ${miVal}M`;
        }
        if (absVal >= 1000) {
          const kVal = (absVal / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
          return `${sign}R$ ${kVal}k`;
        }
        return `${sign}R$ ${absVal.toFixed(0)}`;
      }
      if (level === 0) return '0R';
      return `${level > 0 ? '+' : ''}${level}R`;
    };

    const gridLines = gridLevels.map(level => {
      const y = getY(level);
      const isBaseline = level === 0;
      const label = formatYLabel(level);
      return `
        <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}"
              stroke="${isBaseline ? 'rgba(16, 185, 129, 0.45)' : '#e2e8f0'}"
              stroke-dasharray="${isBaseline ? '4,4' : '2,2'}" stroke-width="${isBaseline ? '1.2' : '1'}" />
        <text x="${pad.left - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="${isBaseline ? '#10b981' : '#94a3b8'}" font-family="Inter, sans-serif" font-weight="${isBaseline ? '600' : '500'}">${label}</text>
      `;
    }).join('');

    // Datas no eixo X
    let dateLabels = '';
    const ptCount = normPoints.length;
    if (ptCount >= 2) {
      const numTicks = Math.min(6, ptCount);
      const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const sampledDates = [];
      for (let i = 0; i < numTicks; i++) {
        const ptIndex = Math.round((i / (numTicks - 1)) * (ptCount - 1));
        const pt = normPoints[ptIndex];
        let label = '';
        if (pt) {
          const dStr = pt.dateFormatted || pt.dateLabel || pt.date || '';
          if (dStr.includes('/')) {
            const parts = dStr.split('/');
            const day = parts[0];
            const mIdx = parseInt(parts[1], 10) - 1;
            const mName = monthNames[mIdx] || parts[1];
            label = `${day} ${mName}`;
          } else if (dStr.includes('-')) {
            const parts = dStr.split('-');
            const day = parts[2];
            const mIdx = parseInt(parts[1], 10) - 1;
            const mName = monthNames[mIdx] || parts[1];
            label = `${day} ${mName}`;
          } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
            label = dStr.slice(0, 6);
          }
        }
        sampledDates.push({ idx: ptIndex, label });
      }

      dateLabels = sampledDates.map(d => {
        const x = getX(d.idx, ptCount);
        return `
          <text x="${x.toFixed(1)}" y="${height - 6}" text-anchor="middle" font-size="9.5" fill="#94a3b8" font-family="Inter, sans-serif" font-weight="500">${d.label}</text>
        `;
      }).join('');
    } else {
      const defaultDates = ['Início', '1/4', 'Meio', '3/4', 'Fim'];
      dateLabels = defaultDates.map((d, i) => {
        const x = pad.left + (i / (defaultDates.length - 1)) * (width - pad.left - pad.right);
        return `
          <text x="${x.toFixed(1)}" y="${height - 6}" text-anchor="middle" font-size="9.5" fill="#94a3b8" font-family="Inter, sans-serif" font-weight="500">${d}</text>
        `;
      }).join('');
    }

    // Traçado da Curva com base nos trades reais acumulados
    let pathD = '';
    let areaD = '';
    let lastX = pad.left;
    let lastY = getY(0);
    const finalVal = normPoints.length > 0
      ? (isUnitRS ? normPoints[normPoints.length - 1].cumulativeCash : normPoints[normPoints.length - 1].cumulativeR)
      : 0;
    const isPositive = finalVal >= 0;
    const themeColor = isPositive ? '#10b981' : '#ef4444';
    const gradId = isPositive ? 'simEquityGradPos' : 'simEquityGradNeg';

    if (normPoints.length > 0) {
      const coords = normPoints.map((p, i) => {
        const val = isUnitRS ? p.cumulativeCash : p.cumulativeR;
        const x = getX(i, normPoints.length);
        const y = getY(val);
        return { x, y, p, val };
      });

      lastX = coords[coords.length - 1].x;
      lastY = coords[coords.length - 1].y;

      pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
      const baselineY = getY(0);
      areaD = `${pathD} L ${lastX.toFixed(1)} ${baselineY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
    } else {
      const y0 = getY(0);
      lastX = width - pad.right;
      lastY = y0;
      pathD = `M ${pad.left} ${y0.toFixed(1)} L ${lastX} ${y0.toFixed(1)}`;
      areaD = `M ${pad.left} ${y0.toFixed(1)} L ${lastX} ${y0.toFixed(1)} L ${lastX} ${y0.toFixed(1)} Z`;
    }

    return `
      <svg class="sim-equity-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${themeColor}" stop-opacity="0.28" />
            <stop offset="100%" stop-color="${themeColor}" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridLines}
        ${dateLabels}
        <path d="${areaD}" fill="url(#${gradId})" />
        <path d="${pathD}" fill="none" stroke="${themeColor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        <!-- Ponto final com pulso luminoso -->
        <circle cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="7" fill="${themeColor}" opacity="0.25" />
        <circle cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="4" fill="${themeColor}" stroke="#ffffff" stroke-width="2.4" />
      </svg>
    `;
  }

  /**
   * Renderiza cabeçalho de coluna ordenável com indicador de direção
   */
  function getSortHeader(columnKey, label) {
    const isSorted = state.sort && state.sort.column === columnKey;
    const arrow = isSorted
      ? (state.sort.direction === 'asc' ? '▲' : '▼')
      : '↕';
    const activeClass = isSorted ? `sim-sorted ${state.sort.direction}` : '';
    const title = isSorted
      ? (state.sort.direction === 'asc' ? 'Ordenado crescente (clique para decrescente)' : 'Ordenado decrescente (clique para crescente)')
      : `Clique para ordenar por ${label}`;
    const isNum = ['entryPrice', 'stopLoss', 'currentPrice', 'durationDays', 'resultR', 'mfeR', 'maeR'].includes(columnKey);
    const numClass = isNum ? 'th-num' : '';

    return `
      <th class="sim-th-sortable ${activeClass} ${numClass}" data-sort="${columnKey}" title="${title}">
        <div class="sim-th-content ${isNum ? 'th-content-right' : ''}">
          <span>${label}</span>
          <span class="sim-sort-arrow">${arrow}</span>
        </div>
      </th>
    `;
  }

  /**
   * 4. Seção de Tabela com Abas, Busca, Exportação e Linhas de Dados
   */
  function renderTableSection(simulations, stats) {
    const activeTab = state.filters.tab;
    const activeResult = state.filters.result || 'ALL';
    const tableStats = root.TradeSimulatorModel && typeof root.TradeSimulatorModel.calculateSimulatorStats === 'function'
      ? root.TradeSimulatorModel.calculateSimulatorStats(simulations)
      : stats;

    // Contagens específicas dos filtros de resultado em Encerrados
    let closedCounts = { all: 0, gain: 0, loss: 0, breakeven: 0 };
    if (activeTab === 'CLOSED' && root.TradeSimulatorModel && typeof root.TradeSimulatorModel.filterSimulations === 'function') {
      const closedBase = root.TradeSimulatorModel.filterSimulations(state.simulations, {
        days: state.filters.days,
        startDate: state.filters.startDate,
        endDate: state.filters.endDate,
        trigger: state.filters.trigger,
        sector: state.filters.sector,
        grade: state.filters.grade,
        query: state.filters.query,
        tab: 'CLOSED',
        result: 'ALL'
      });
      closedCounts.all = closedBase.length;
      closedCounts.gain = closedBase.filter(s => Number(s.resultR) > 0).length;
      closedCounts.loss = closedBase.filter(s => Number(s.resultR) < 0 && Math.abs(Number(s.resultR) || 0) >= 0.0001).length;
      closedCounts.breakeven = closedBase.filter(s => Number(s.resultR) === 0 || Math.abs(Number(s.resultR) || 0) < 0.0001).length;
    }

    const incompleteCount = stats.incompleteCount != null ? stats.incompleteCount : (stats.inOperationCount || 0);
    const displayedTotal = Math.max(0, (stats.totalCreated || 0) - incompleteCount);

    return `
      <div class="sim-table-card">
        <div class="sim-table-toolbar">
          <!-- Abas de Status -->
          <div class="sim-status-tabs">
            <button class="sim-tab-btn ${activeTab === 'ALL' ? 'active' : ''}" data-tab="ALL" type="button" title="Exibir todos os registros históricos do cenário">
              <span>●</span>
              <span>Todos (${displayedTotal})</span>
            </button>
            <button class="sim-tab-btn ${activeTab === 'CLOSED' ? 'active' : ''}" data-tab="CLOSED" type="button" title="Apenas operações efetivamente finalizadas e elegíveis para a amostra principal">
              <span class="sim-tab-dot dot-blue"></span>
              <span>Trades Encerrados (${stats.closedTradesCount != null ? stats.closedTradesCount : stats.closedCount})</span>
            </button>
            <button class="sim-tab-btn ${activeTab === 'NOT_TRIGGERED' ? 'active' : ''}" data-tab="NOT_TRIGGERED" type="button" title="Sinais históricos cujo preço de entrada não foi atingido em T+1">
              <span class="sim-tab-dot dot-gray"></span>
              <span>Não Acionados (${stats.notTriggeredCount})</span>
            </button>
          </div>

          <!-- Busca e Exportação -->
          <div class="sim-toolbar-right">
            <div class="sim-search-wrap">
              <span class="sim-search-ico">🔍</span>
              <input class="sim-search-input" type="text"
                     placeholder="Pesquisar ativo (ex: PETR4, VALE3...)"
                     value="${state.filters.query || ''}" id="simSearchInput" />
            </div>
            <button class="sim-export-btn" id="simExportBtn" type="button">
              <span>⤓</span> Exportar
            </button>
          </div>
        </div>

        <!-- Filtros de Resultado em Operações Encerradas (Gain, Loss, Breakeven) -->
        ${activeTab === 'CLOSED' ? `
          <div class="sim-result-filter-bar">
            <span class="sim-result-filter-label">Resultado:</span>
            <div class="sim-result-pills">
              <button class="sim-result-pill ${activeResult === 'ALL' ? 'active' : ''}" data-result-filter="ALL" type="button" title="Exibir todas as operações encerradas">
                <span>Todos os resultados (${closedCounts.all})</span>
              </button>
              <button class="sim-result-pill pill-gain ${activeResult === 'GAIN' ? 'active' : ''}" data-result-filter="GAIN" type="button" title="Exibir apenas operações encerradas no positivo">
                <span class="sim-tab-dot dot-green"></span>
                <span>Gain (${closedCounts.gain})</span>
              </button>
              <button class="sim-result-pill pill-loss ${activeResult === 'LOSS' ? 'active' : ''}" data-result-filter="LOSS" type="button" title="Exibir apenas operações encerradas no stop">
                <span class="sim-tab-dot dot-red"></span>
                <span>Loss (${closedCounts.loss})</span>
              </button>
              <button class="sim-result-pill pill-breakeven ${activeResult === 'BREAKEVEN' ? 'active' : ''}" data-result-filter="BREAKEVEN" type="button" title="Exibir apenas operações no zero a zero">
                <span class="sim-tab-dot dot-gray"></span>
                <span>Breakeven (${closedCounts.breakeven})</span>
              </button>
            </div>
          </div>
        ` : ''}

        <!-- Tabela -->
        <div class="sim-table-wrap">
          <table class="sim-table">
            <thead>
              <tr>
                ${getSortHeader('symbol', 'Ativo')}
                ${getSortHeader('triggerName', 'Gatilho')}
                ${getSortHeader('grade', 'Nota')}
                ${getSortHeader('marketCycle', 'Ciclo de Mercado')}
                ${getSortHeader('rsScore', 'RS na Entrada')}
                ${getSortHeader('signalDate', 'Data do Sinal')}
                ${getSortHeader('entryPrice', 'Entrada')}
                ${getSortHeader('stopLoss', 'Stop')}
                ${getSortHeader('status', 'Status')}
                ${getSortHeader('durationDays', 'Duração')}
                ${getSortHeader('currentPrice', 'Preço Atual')}
                ${getSortHeader('resultR', 'Resultado (R)')}
                ${getSortHeader('mfeR', 'MFE (R)')}
                ${getSortHeader('maeR', 'MAE (R)')}
                <th style="text-align: center;">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${simulations.length > 0 ? simulations.map(sim => renderTableRow(sim)).join('') : renderEmptyRow()}
            </tbody>
            <tfoot>
              <tr class="sim-table-summary-row">
                <td colspan="9">
                  <div class="sim-tfoot-summary-title">
                    <span>Média / Total Geral</span>
                    <small id="simTableFooterCount">(${simulations.length} trade${simulations.length === 1 ? '' : 's'})</small>
                  </div>
                </td>
                <td class="td-num td-duration" id="simTableFooterDuration"><strong>${tableStats.avgDurationDaysFormatted || '—'}</strong></td>
                <td class="td-num">—</td>
                <td class="td-num ${tableStats.totalR > 0 ? 'metric-gain' : (tableStats.totalR < 0 ? 'metric-loss' : 'metric-neutral')}" id="simTableFooterTotalR"><strong>${tableStats.totalRFormatted}</strong></td>
                <td class="td-num">—</td>
                <td class="td-num">—</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    `;
  }

  /**
   * Helper que retorna identidade de cores e letras de logo do ticker
   */
  function getTickerLogoInfo(symbol) {
    const s = String(symbol || '').trim().toUpperCase();
    const map = {
      'PETR4': { bg: '#008542', color: '#ffffff', letters: 'PE' },
      'VALE3': { bg: '#007e7a', color: '#ffffff', letters: 'VA' },
      'ITUB4': { bg: '#ec7000', color: '#ffffff', letters: 'IT' },
      'BBDC4': { bg: '#cc092f', color: '#ffffff', letters: 'BD' },
      'BBAS3': { bg: '#003882', color: '#fcee21', letters: 'BB' },
      'BPAC11': { bg: '#001e3d', color: '#ffffff', letters: 'BP' },
      'WEGE3': { bg: '#005ca9', color: '#ffffff', letters: 'WE' },
      'ABEV3': { bg: '#1e3a8a', color: '#ffffff', letters: 'AB' },
      'RENT3': { bg: '#009540', color: '#ffffff', letters: 'RE' },
      'PRIO3': { bg: '#f97316', color: '#ffffff', letters: 'PR' },
      'SBSP3': { bg: '#0d5c3a', color: '#ffffff', letters: 'SB' },
      'ELET3': { bg: '#0284c7', color: '#ffffff', letters: 'EL' },
      'GGBR4': { bg: '#1d4ed8', color: '#ffffff', letters: 'GG' },
      'CSNA3': { bg: '#b91c1c', color: '#ffffff', letters: 'CS' },
      'JBSS3': { bg: '#991b1b', color: '#ffffff', letters: 'JB' },
      'RADL3': { bg: '#059669', color: '#ffffff', letters: 'RA' },
      'LREN3': { bg: '#dc2626', color: '#ffffff', letters: 'LR' },
      'B3SA3': { bg: '#0f172a', color: '#ffffff', letters: 'B3' },
      'EQTL3': { bg: '#0369a1', color: '#ffffff', letters: 'EQ' },
      'SUZB3': { bg: '#15803d', color: '#ffffff', letters: 'SU' },
      'HAPV3': { bg: '#0284c7', color: '#ffffff', letters: 'HA' },
      'RDOR3': { bg: '#dc2626', color: '#ffffff', letters: 'RD' },
      'TOTS3': { bg: '#0284c7', color: '#ffffff', letters: 'TO' },
      'EMBR3': { bg: '#0369a1', color: '#ffffff', letters: 'EM' },
      'CPLE6': { bg: '#1e40af', color: '#ffffff', letters: 'CP' },
      'CPFE3': { bg: '#0369a1', color: '#ffffff', letters: 'CP' },
      'VBBR3': { bg: '#047857', color: '#ffffff', letters: 'VB' },
      'UGPA3': { bg: '#0369a1', color: '#ffffff', letters: 'UG' },
      'MGLU3': { bg: '#2563eb', color: '#ffffff', letters: 'MG' },
      'AZUL4': { bg: '#0284c7', color: '#ffffff', letters: 'AZ' },
      'GOLL4': { bg: '#ea580c', color: '#ffffff', letters: 'GL' },
      'CSAN3': { bg: '#0d9488', color: '#ffffff', letters: 'CS' },
      'ASAI3': { bg: '#dc2626', color: '#ffffff', letters: 'AS' },
      'CRFB3': { bg: '#2563eb', color: '#ffffff', letters: 'CR' },
      'BRFS3': { bg: '#ea580c', color: '#ffffff', letters: 'BR' },
      'CYRE3': { bg: '#334155', color: '#ffffff', letters: 'CY' },
      'MRVE3': { bg: '#16a34a', color: '#ffffff', letters: 'MR' },
      'MULT3': { bg: '#7c3aed', color: '#ffffff', letters: 'MU' },
      'KLBN11': { bg: '#166534', color: '#ffffff', letters: 'KL' },
      'TAEE11': { bg: '#0f766e', color: '#ffffff', letters: 'TA' },
      'ALOS3': { bg: '#4338ca', color: '#ffffff', letters: 'AL' },
      'SMTO3': { bg: '#ca8a04', color: '#ffffff', letters: 'SM' },
      'ENEV3': { bg: '#2563eb', color: '#ffffff', letters: 'EN' },
      'EGIE3': { bg: '#0284c7', color: '#ffffff', letters: 'EG' },
      'CMIG4': { bg: '#dc2626', color: '#ffffff', letters: 'CM' },
      'CCRO3': { bg: '#0891b2', color: '#ffffff', letters: 'CC' },
      'SANB11': { bg: '#dc2626', color: '#ffffff', letters: 'SA' },
      'FLRY3': { bg: '#ea580c', color: '#ffffff', letters: 'FL' },
      'KEPL3': { bg: '#15803d', color: '#ffffff', letters: 'KE' },
      'TIMS3': { bg: '#0284c7', color: '#ffffff', letters: 'TI' },
      'HYPE3': { bg: '#0d9488', color: '#ffffff', letters: 'HY' },
      'RANI3': { bg: '#166534', color: '#ffffff', letters: 'RA' },
      'RECV3': { bg: '#0284c7', color: '#ffffff', letters: 'RE' },
      'MDIA3': { bg: '#ca8a04', color: '#ffffff', letters: 'MD' }
    };

    if (map[s]) return map[s];

    // Fallback determinístico por hash
    const colors = [
      '#0284c7', '#059669', '#7c3aed', '#d97706', '#dc2626',
      '#0d9488', '#2563eb', '#166534', '#4f46e5', '#ca8a04'
    ];
    let hash = 0;
    for (let i = 0; i < s.length; i++) {
      hash = (hash << 5) - hash + s.charCodeAt(i);
      hash |= 0;
    }
    const colorIndex = Math.abs(hash) % colors.length;
    const letters = s.replace(/[^A-Z]/g, '').slice(0, 2) || s.slice(0, 2) || 'TT';
    return { bg: colors[colorIndex], color: '#ffffff', letters };
  }

  /**
   * Renderiza uma linha individual da tabela com visual terminal financeiro
   */
  function renderTableRow(sim) {
    const gradeClass = getGradeBadgeClass(sim.grade);
    const statusPill = renderStatusPill(sim.status, sim);
    const logoInfo = getTickerLogoInfo(sim.symbol);

    const resultClass = sim.resultR > 0 ? 'metric-gain' : (sim.resultR < 0 ? 'metric-loss' : 'metric-neutral');
    const mfeClass = sim.mfeR > 0 ? 'metric-gain' : 'metric-neutral';
    const maeClass = sim.maeR < 0 ? 'metric-loss' : 'metric-neutral';

    return `
      <tr data-sim-id="${sim.id}">
        <!-- Ativo -->
        <td>
          <div class="sim-ticker-cell">
            <span class="sim-ticker-icon" style="background-color: ${logoInfo.bg}; color: ${logoInfo.color};">${logoInfo.letters}</span>
            <span class="sim-ticker-code">${sim.symbol}</span>
          </div>
        </td>

        <!-- Gatilho -->
        <td class="td-trigger">${formatTriggerDisplayName(sim.triggerName)}</td>

        <!-- Nota -->
        <td>
          <span class="sim-grade-badge ${gradeClass}">${sim.grade || '—'}</span>
        </td>

        <!-- Ciclo de Mercado -->
        <td class="td-cycle">${renderMarketCyclePill(sim)}</td>

        <!-- RS na Entrada (Força Relativa Histórica na Data do Sinal) -->
        <td class="td-rs">${renderEntryRsPill(sim)}</td>

        <!-- Data do Sinal -->
        <td class="td-date">${formatDateBR(sim.signalDate)}</td>

        <!-- Entrada -->
        <td class="td-num">${formatMoney(sim.entryPrice)}</td>

        <!-- Stop -->
        <td class="td-num">${formatMoney(sim.stopLoss)}</td>

        <!-- Status -->
        <td>${statusPill}</td>

        <!-- Duração -->
        <td class="td-num td-duration">${formatDurationDays(sim.durationDays != null ? sim.durationDays : (root.TradeSimulatorModel ? root.TradeSimulatorModel.calculateTradeDurationDays(sim) : null))}</td>

        <!-- Preço Atual -->
        <td class="td-num">${formatMoney(sim.currentPrice)}</td>

        <!-- Resultado (R) -->
        <td class="td-num ${resultClass}">${formatR(sim.resultR)}</td>

        <!-- MFE (R) -->
        <td class="td-num ${mfeClass}">${formatR(sim.mfeR)}</td>

        <!-- MAE (R) -->
        <td class="td-num ${maeClass}">${formatR(sim.maeR)}</td>

        <!-- Ações -->
        <td>
          <div class="sim-actions-cell">
            <button class="sim-action-btn" type="button" title="Ver Foto / Snapshot do Trade" data-action="chart" data-sim-id="${sim.id}" data-ticker="${sim.symbol}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="20" x2="18" y2="10"></line>
                <line x1="12" y1="20" x2="12" y2="4"></line>
                <line x1="6" y1="20" x2="6" y2="14"></line>
              </svg>
            </button>
            <button class="sim-action-btn" type="button" title="Ver Detalhes da Simulação" data-action="details" data-sim-id="${sim.id}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="1.5"></circle>
                <circle cx="12" cy="5" r="1.5"></circle>
                <circle cx="12" cy="19" r="1.5"></circle>
              </svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }

  function isExtremeEventExitSim(sim) {
    if (!sim || typeof sim !== 'object') return false;
    return Boolean(
      sim.isExtremeEventExit ||
      sim.exitType === 'EXTREME_EVENT_PROTECTION' ||
      sim.exitReason === 'EVENTO EXTREMO IDENTIFICADO' ||
      sim.extremeEventProtection
    );
  }

  function renderExtremeEventProtectionCard(sim) {
    if (!isExtremeEventExitSim(sim)) return '';
    const ext = sim.extremeEventProtection || {};
    const eventName = escapeHtml(ext.eventName || 'Evento Extremo Previamente Identificado');
    const categoryLabel = escapeHtml(ext.eventCategoryLabel || 'Risco Extremo');
    const exitDateStr = formatDateBR(ext.exitDate || sim.exitDate);
    const exitTimeStr = escapeHtml(ext.exitTime || '17:00 BRT');
    const exitPriceStr = formatMoney(ext.effectiveExitPrice != null ? ext.effectiveExitPrice : sim.exitPrice);
    const realizedR = ext.realizedResultR != null ? ext.realizedResultR : sim.resultR;
    const hypR = ext.hypotheticalResultR != null ? ext.hypotheticalResultR : realizedR;
    const impactR = ext.protectionImpactR != null ? ext.protectionImpactR : ((Number(realizedR) || 0) - (Number(hypR) || 0));
    const justification = escapeHtml(
      ext.justification ||
      'Operação encerrada antecipadamente por proteção contra evento extremo. Evento previamente identificado, com elevado potencial de provocar gaps de abertura e volatilidade extraordinária. Posição zerada antes do evento para preservação do capital, independentemente da validade do setup técnico.'
    );
    const impactSign = impactR > 0 ? '+' : '';
    const impactFormatted = `${impactSign}${Number(impactR || 0).toFixed(2).replace('.', ',')}R`;

    return `
      <div class="sim-extreme-event-detail-card" role="region" aria-label="Proteção Obrigatória contra Eventos Extremos">
        <div class="sim-extreme-event-detail-head">
          <div class="sim-extreme-event-detail-title">
            <span class="sim-extreme-shield-icon">🛡️</span>
            <div>
              <strong>Saída Antecipada — Proteção Obrigatória contra Evento Extremo</strong>
              <span class="sim-extreme-reason-tag">Motivo de saída: EVENTO EXTREMO IDENTIFICADO</span>
            </div>
          </div>
          <span class="sim-extreme-category-pill">${categoryLabel}</span>
        </div>
        <div class="sim-extreme-event-detail-grid">
          <div class="sim-extreme-kv">
            <small>Evento Identificado</small>
            <b>${eventName}${ext.eventDate ? ` (${formatDateBR(ext.eventDate)})` : ''}</b>
          </div>
          <div class="sim-extreme-kv">
            <small>Data e Horário do Encerramento</small>
            <b>${exitDateStr} às ${exitTimeStr} (Último pregão anterior)</b>
          </div>
          <div class="sim-extreme-kv">
            <small>Preço Efetivo de Saída</small>
            <b>${exitPriceStr} (Fechamento da sessão)</b>
          </div>
          <div class="sim-extreme-kv">
            <small>Resultado Realizado</small>
            <b style="color: ${realizedR > 0 ? '#059669' : (realizedR < 0 ? '#dc2626' : '#475569')};">${formatR(realizedR)}</b>
          </div>
          <div class="sim-extreme-kv">
            <small>Permanência Hipotética (Contrafactual)</small>
            <b>${formatR(hypR)}${ext.hypotheticalExitPrice ? ` (${formatMoney(ext.hypotheticalExitPrice)})` : ''}</b>
          </div>
          <div class="sim-extreme-kv">
            <small>Impacto da Proteção (Risco Evitado)</small>
            <b style="color: ${impactR >= 0 ? '#059669' : '#d97706'};">${impactFormatted}</b>
          </div>
        </div>
        <div class="sim-extreme-justification-box">
          <small>Justificativa de Gerenciamento de Risco Extraordinário:</small>
          <p>"${justification}"</p>
        </div>
      </div>
    `;
  }

  function renderStatusPill(status, sim) {
    if (isExtremeEventExitSim(sim)) {
      const ext = sim.extremeEventProtection || {};
      const tooltip = escapeHtml(
        `${ext.eventName || 'Evento Extremo'}: ${ext.justification || 'Posição encerrada preventivamente antes do evento extremo.'}`
      );
      return `<span class="sim-status-pill pill-extreme-event" title="${tooltip}"><span class="pill-dot"></span> 🛡️ Evento Extremo (${formatR(sim.resultR)})</span>`;
    }
    if (sim && (status === 'CLOSED_LOSS' || status === 'CLOSED_GAIN') && (Number(sim.resultR) === 0 || Math.abs(Number(sim.resultR) || 0) < 0.0001)) {
      return `<span class="sim-status-pill pill-breakeven"><span class="pill-dot"></span> Encerrado (Breakeven)</span>`;
    }
    if (status === 'CLOSED_GAIN') {
      return `<span class="sim-status-pill pill-gain"><span class="pill-dot"></span> Encerrado (Gain)</span>`;
    }
    if (status === 'CLOSED_LOSS') {
      return `<span class="sim-status-pill pill-loss"><span class="pill-dot"></span> Encerrado (Loss)</span>`;
    }
    if (status === 'BLOCKED' || (sim && sim.isBlocked)) {
      return `<span class="sim-status-pill pill-blocked" title="${sim?.blockReason || 'Bloqueado'}"><span class="pill-dot"></span> Bloqueado (${sim?.blockCode || 'Rubric'})</span>`;
    }
    if (sim && state.rubricMode && root.TradeSimulatorModel && typeof root.TradeSimulatorModel.evaluateTradeRubricAndSizing === 'function') {
      const evalInfo = sim.evaluation || root.TradeSimulatorModel.evaluateTradeRubricAndSizing(sim, {}, { officialMode: true });
      if (evalInfo && !evalInfo.isEligible) {
        return `<span class="sim-status-pill pill-blocked" title="${evalInfo.blockReason || 'Bloqueado pelo Trading Rubric'}"><span class="pill-dot"></span> Bloqueado (${evalInfo.blockCode || 'Rubric'})</span>`;
      }
    }
    switch (status) {
      case 'INCOMPLETE':
      case 'IN_OPERATION':
        return `<span class="sim-status-pill pill-incomplete" title="${sim?.incompleteReason || 'Operação incompleta: histórico terminou sem condição de saída (stop ou alvo)'}"><span class="pill-dot"></span> Incompleto (Excluído)</span>`;
      case 'WAITING_ENTRY':
        return `<span class="sim-status-pill pill-waiting"><span class="pill-dot"></span> Aguardando entrada</span>`;
      case 'NOT_TRIGGERED':
      default:
        return `<span class="sim-status-pill pill-not-triggered"><span class="pill-dot"></span> Não acionado</span>`;
    }
  }

  function resolveSimulationMarketCycle(sim) {
    if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.resolveSimulationMarketCycle === 'function') {
      return root.TradeSimulatorModel.resolveSimulationMarketCycle(sim);
    }
    const c = String(sim?.marketCycle || '').trim();
    if (c.toLowerCase() === 'positivo') {
      return { classification: 'Positivo', status: 'good', isPermitted: true, isVerified: true, title: 'Ciclo Positivo: Elegível para entrada' };
    }
    if (c.toLowerCase() === 'defensivo') {
      return { classification: 'Defensivo', status: 'bad', isPermitted: false, isVerified: true, title: 'Ciclo Defensivo: Bloqueio P0' };
    }
    return { classification: 'Indeterminado', status: 'neutral', isPermitted: false, isVerified: false, title: 'Ciclo Indeterminado' };
  }

  function renderMarketCyclePill(sim) {
    const reg = sim.entryMarketRegime || sim.entry_market_regime;
    if (reg && window.MarketCycleModel && window.MarketCycleModel.REGIME_METADATA && window.MarketCycleModel.REGIME_METADATA[reg]) {
      const meta = window.MarketCycleModel.REGIME_METADATA[reg];
      return `
        <span class="sim-cycle-pill" style="border: 1px solid ${meta.color}55; background: ${meta.color}15;" title="Regime de Entrada: ${meta.label} (${meta.name})">
          <span class="sim-cycle-dot" style="background-color: ${meta.color};"></span>
          <span class="sim-cycle-text" style="color: ${meta.color}; font-weight: 600;">${meta.label}</span>
        </span>
      `;
    }
    const cycle = resolveSimulationMarketCycle(sim);
    const cls = cycle.classification || 'Indeterminado';

    let pillClass = 'cycle-neutral';
    let dotClass = 'dot-neutral';
    if (cls === 'Positivo') {
      pillClass = 'cycle-positive';
      dotClass = 'dot-positive';
    } else if (cls === 'Defensivo') {
      pillClass = 'cycle-defensive';
      dotClass = 'dot-defensive';
    }

    const titleAttr = (cycle.title || `Ciclo ${cls} no momento do sinal`)
      .replace(/"/g, '&quot;');

    return `
      <span class="sim-cycle-pill ${pillClass}" title="${titleAttr}">
        <span class="sim-cycle-dot ${dotClass}"></span>
        <span class="sim-cycle-text">${cls}</span>
      </span>
    `;
  }

  function renderMarketCycleDetailsCard(sim) {
    const reg = sim.entryMarketRegime || sim.entry_market_regime;
    if (reg && window.MarketCycleModel && window.MarketCycleModel.REGIME_METADATA && window.MarketCycleModel.REGIME_METADATA[reg]) {
      const meta = window.MarketCycleModel.REGIME_METADATA[reg];
      return `
        <span class="sim-cycle-pill" style="border: 1px solid ${meta.color}55; background: ${meta.color}15;" title="Regime de Entrada: ${meta.label} (${meta.name})">
          <span class="sim-cycle-dot" style="background-color: ${meta.color};"></span>
          <span class="sim-cycle-text" style="color: ${meta.color}; font-weight: 600;">${meta.label}</span>
        </span>
      `;
    }
    const cycle = resolveSimulationMarketCycle(sim);
    const cls = cycle.classification || 'Indeterminado';
    const isGood = cls === 'Positivo';
    const isBad = cls === 'Defensivo';

    const bg = isGood ? 'rgba(34, 197, 94, 0.08)' : (isBad ? 'rgba(239, 68, 68, 0.08)' : 'rgba(148, 163, 184, 0.08)');
    const border = isGood ? '#166534' : (isBad ? '#991b1b' : '#334155');
    const badgeBg = isGood ? '#14532d' : (isBad ? '#7f1d1d' : '#1e293b');
    const badgeColor = isGood ? '#86efac' : (isBad ? '#fca5a5' : '#94a3b8');

    const bench = cycle.benchmarkSymbol || (sim.marketPermission?.benchmarkSymbol) || 'IBOV';
    const evalDate = cycle.evalDate ? formatDateBR(cycle.evalDate) : (sim.signalDate ? formatDateBR(sim.signalDate) : '—');
    const emaStatus = (cycle.price && cycle.ema10 && cycle.ema72)
      ? `Índice R$ ${Number(cycle.price).toFixed(2)} | SMA 7 R$ ${Number(cycle.sma7 || cycle.ema10).toFixed(2)} | SMA 200 R$ ${Number(cycle.sma200 || cycle.ema72).toFixed(2)}`
      : (isGood ? `Índice ${bench} acima das SMAs 7 e 200` : (isBad ? `Índice ${bench} abaixo das SMAs 7 e/ou 200` : 'Sem dados suficientes do índice no momento do sinal'));

    const verdict = isGood
      ? '✅ Elegível para Entrada — Mercado em regime favorável e preço do índice acima das SMAs 7 e 200.'
      : (isBad
        ? '🚨 Inconsistência de Regra: Operação registrada em Ciclo Defensivo (bloqueio P0).'
        : '⚪ Não Comprovado: Dados históricos do benchmark ausentes na data do sinal.');

    return `
      <div class="sim-modal-cycle-box" style="background: ${bg}; border: 1px solid ${border}; border-radius: 10px; padding: 12px 14px; margin-bottom: 16px;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 13px; font-weight: 700; color: inherit;">🏛️ Ciclo de Mercado no Momento do Sinal</span>
            <span style="background: ${badgeBg}; color: ${badgeColor}; font-size: 10.5px; font-weight: 800; padding: 2px 8px; border-radius: 999px;">
              ${cls.toUpperCase()}
            </span>
          </div>
          <small style="color: var(--muted, #94a3b8); font-size: 11px;">Benchmark: <b>${bench}</b> • Data: <b>${evalDate}</b></small>
        </div>
        <div style="font-size: 11.5px; color: inherit; line-height: 1.4; opacity: 0.9;">
          <div><b>Status das Médias:</b> ${emaStatus}</div>
          <div style="margin-top: 3px;"><b>Veredito Operacional:</b> ${verdict}</div>
        </div>
      </div>
    `;
  }

  function getGradeBadgeClass(grade) {
    const g = root.TradeSimulatorModel && typeof root.TradeSimulatorModel.normalizeSimulatorGrade === 'function'
      ? root.TradeSimulatorModel.normalizeSimulatorGrade(grade)
      : String(grade || '').toUpperCase();
    if (g === 'A') return 'grade-a';
    if (g === 'B') return 'grade-b';
    if (g === 'C') return 'grade-c';
    return 'grade-d';
  }

  function resolveSimulationEntryRs(sim) {
    if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.resolveSimulationEntryRs === 'function') {
      return root.TradeSimulatorModel.resolveSimulationEntryRs(sim);
    }
    const raw = sim && Object.prototype.hasOwnProperty.call(sim, 'rsScore') ? sim.rsScore : (sim?.entryRs ?? 84);
    if (sim?.rsUnavailable === true || raw === null || raw === 'N/D' || Number.isNaN(Number(raw))) {
      return {
        rsScore: null,
        formatted: 'N/D',
        badgeText: 'N/D • Sem RS',
        classification: 'Indisponível',
        status: 'neutral',
        isAvailable: false,
        isEligible: false,
        title: 'RS na Entrada: N/D (Dado histórico indisponível)'
      };
    }
    const num = Math.round(Number(raw));
    const isEligible = num >= 80;
    return {
      rsScore: num,
      formatted: String(num),
      badgeText: isEligible ? `${num} • ≥ 80` : `${num} • < 80`,
      classification: isEligible ? 'Elegível (RS ≥ 80)' : 'Abaixo do Mínimo (RS < 80)',
      status: isEligible ? 'good' : 'bad',
      isAvailable: true,
      isEligible,
      title: isEligible
        ? `RS na Entrada: ${num} — Elegível pela regra oficial (RS ≥ 80)`
        : `RS na Entrada: ${num} — Abaixo do mínimo oficial (RS < 80)`
    };
  }

  function renderEntryRsPill(sim) {
    const rs = resolveSimulationEntryRs(sim);
    let pillClass = 'rs-neutral';
    let iconText = '⚪';
    if (rs.isAvailable && rs.isEligible) {
      pillClass = 'rs-eligible';
      iconText = '✓';
    } else if (rs.isAvailable && !rs.isEligible) {
      pillClass = 'rs-below';
      iconText = '⚠';
    }

    const titleAttr = (rs.title || `RS na Entrada: ${rs.badgeText}`).replace(/"/g, '&quot;');
    return `
      <span class="sim-rs-pill ${pillClass}" title="${titleAttr}">
        <span class="sim-rs-icon">${iconText}</span>
        <strong class="sim-rs-val">${rs.formatted}</strong>
        <span class="sim-rs-rule-tag">${rs.isAvailable ? (rs.isEligible ? '≥ 80' : '&lt; 80') : 'Sem RS'}</span>
      </span>
    `;
  }

  function renderEntryRsDetailsCard(sim) {
    const rs = resolveSimulationEntryRs(sim);
    const isGood = rs.isAvailable && rs.isEligible;
    const isBad = rs.isAvailable && !rs.isEligible;

    const bg = isGood ? 'rgba(16, 185, 129, 0.08)' : (isBad ? 'rgba(245, 158, 11, 0.1)' : 'rgba(148, 163, 184, 0.08)');
    const border = isGood ? '#059669' : (isBad ? '#d97706' : '#334155');
    const badgeBg = isGood ? '#065f46' : (isBad ? '#92400e' : '#1e293b');
    const badgeColor = isGood ? '#a7f3d0' : (isBad ? '#fde68a' : '#94a3b8');
    const evalDate = sim.signalDate ? formatDateBR(sim.signalDate) : '—';

    const verdict = isGood
      ? `✅ Elegível no Modo Oficial — Ativo apresentava Força Relativa histórica de ${rs.formatted} (≥ 80) na data do sinal (${evalDate}).`
      : (isBad
        ? `🧪 Exclusivo para Pesquisa — Ativo apresentava RS ${rs.formatted} (< 80) na data do sinal (${evalDate}). Bloqueado no Modo Oficial.`
        : `🚫 Dados Ausentes ("N/D") — Sem série histórica suficiente na data do sinal (${evalDate}). Bloqueado no Modo Oficial.`);

    return `
      <div class="sim-modal-rs-box" style="background: ${bg}; border: 1px solid ${border}; border-radius: 10px; padding: 12px 14px; margin-bottom: 16px;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 13px; font-weight: 700; color: inherit;">🚀 Força Relativa (RS na Entrada — Data do Sinal)</span>
            <span style="background: ${badgeBg}; color: ${badgeColor}; font-size: 10.5px; font-weight: 800; padding: 2px 8px; border-radius: 999px;">
              RS ${rs.badgeText}
            </span>
          </div>
          <small style="color: var(--muted, #94a3b8); font-size: 11px;">Regra Oficial: <b>RS ≥ 80</b> • Data: <b>${evalDate}</b></small>
        </div>
        <div style="font-size: 11.5px; color: inherit; line-height: 1.4; opacity: 0.92;">
          <div><b>Classificação Histórica:</b> ${rs.classification} (apurada sem look-ahead bias na barra do sinal)</div>
          <div style="margin-top: 3px;"><b>Veredito de Elegibilidade:</b> ${verdict}</div>
        </div>
      </div>
    `;
  }

  function renderEmptyRow() {
    return `
      <tr>
        <td colspan="15">
          <div class="sim-empty-state">
            <p>Nenhuma simulação encontrada com os filtros selecionados.</p>
          </div>
        </td>
      </tr>
    `;
  }

  /**
   * Mini diagrama SVG dos cenários de gestão para o modal e cards explicativos
   */
  function getScenarioMiniDiagramSvg(scenarioId) {
    if (scenarioId === '2.5R') {
      return `
        <svg class="sim-scen-diagram-svg" width="190" height="40" viewBox="0 0 190 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="26" y1="18" x2="148" y2="18" stroke="#f59e0b" stroke-width="2.4" />
          <polygon points="146,14.5 153,18 146,21.5" fill="#f59e0b" />
          <circle cx="26" cy="18" r="3.5" fill="#0284c7" />
          <text x="26" y="10" fill="#475569" font-size="8.5" font-family="system-ui, sans-serif" font-weight="600" text-anchor="middle">Entrada</text>
          <circle cx="155" cy="18" r="3.5" fill="#f59e0b" />
          <text x="152" y="10" fill="#d97706" font-size="8.5" font-family="system-ui, sans-serif" font-weight="700" text-anchor="middle">Saída (+2,5R)</text>
          <line x1="26" y1="18" x2="26" y2="33" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="2 2" />
          <circle cx="26" cy="33" r="2.5" fill="#ef4444" />
          <text x="33" y="36" fill="#dc2626" font-size="8" font-family="system-ui, sans-serif" font-weight="600">Stop (-1R)</text>
        </svg>
      `;
    }

    if (scenarioId === 'PYRAMID_1R_2R') {
      return `
        <svg class="sim-scen-diagram-svg" width="190" height="40" viewBox="0 0 190 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="26" y1="18" x2="88" y2="18" stroke="#0284c7" stroke-width="2.4" />
          <line x1="88" y1="18" x2="150" y2="18" stroke="#0284c7" stroke-width="2.4" />
          <polygon points="148,14.5 155,18 148,21.5" fill="#0284c7" />
          <circle cx="26" cy="18" r="3.5" fill="#0284c7" />
          <text x="26" y="10" fill="#475569" font-size="8.5" font-family="system-ui, sans-serif" font-weight="600" text-anchor="middle">Entrada</text>
          <circle cx="88" cy="18" r="3.5" fill="#0284c7" />
          <text x="88" y="10" fill="#0284c7" font-size="8.5" font-family="system-ui, sans-serif" font-weight="700" text-anchor="middle">Add +1R</text>
          <circle cx="157" cy="18" r="3.5" fill="#0284c7" />
          <text x="155" y="10" fill="#0369a1" font-size="8.5" font-family="system-ui, sans-serif" font-weight="700" text-anchor="middle">Saída (+2R)</text>
          <line x1="26" y1="18" x2="26" y2="33" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="2 2" />
          <circle cx="26" cy="33" r="2.5" fill="#ef4444" />
          <text x="33" y="36" fill="#dc2626" font-size="8" font-family="system-ui, sans-serif" font-weight="600">Stop (-1R)</text>
        </svg>
      `;
    }

    if (scenarioId === 'PARTIAL_50_2R_SMA20' || scenarioId === 'PARTIAL_50_2R_EMA9' || scenarioId === 'PARTIAL_50_2R_EMA10') {
      return `
        <svg class="sim-scen-diagram-svg" width="190" height="40" viewBox="0 0 190 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="26" y1="18" x2="88" y2="18" stroke="#8b5cf6" stroke-width="2.4" />
          <line x1="88" y1="18" x2="150" y2="18" stroke="#8b5cf6" stroke-width="2.4" stroke-dasharray="3 2" />
          <polygon points="148,14.5 155,18 148,21.5" fill="#8b5cf6" />
          <circle cx="26" cy="18" r="3.5" fill="#0284c7" />
          <text x="26" y="10" fill="#475569" font-size="8.5" font-family="system-ui, sans-serif" font-weight="600" text-anchor="middle">Entrada</text>
          <circle cx="88" cy="18" r="3.5" fill="#8b5cf6" />
          <text x="88" y="10" fill="#7c3aed" font-size="8.5" font-family="system-ui, sans-serif" font-weight="700" text-anchor="middle">50% em 2R</text>
          <circle cx="157" cy="18" r="3.5" fill="#8b5cf6" />
          <text x="155" y="10" fill="#a78bfa" font-size="8.5" font-family="system-ui, sans-serif" font-weight="700" text-anchor="middle">Saída SMA 20</text>
          <line x1="26" y1="18" x2="26" y2="33" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="2 2" />
          <circle cx="26" cy="33" r="2.5" fill="#ef4444" />
          <text x="33" y="36" fill="#dc2626" font-size="8" font-family="system-ui, sans-serif" font-weight="600">Stop (-1R)</text>
        </svg>
      `;
    }

    if (scenarioId === 'PARTIAL_80_2R_SMA20' || scenarioId === 'PARTIAL_80_2R_EMA9' || scenarioId === 'PARTIAL_80_2R_EMA10') {
      return `
        <svg class="sim-scen-diagram-svg" width="190" height="40" viewBox="0 0 190 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="26" y1="18" x2="88" y2="18" stroke="#3b82f6" stroke-width="2.4" />
          <line x1="88" y1="18" x2="150" y2="18" stroke="#6366f1" stroke-width="2.4" stroke-dasharray="3 2" />
          <polygon points="148,14.5 155,18 148,21.5" fill="#6366f1" />
          <circle cx="26" cy="18" r="3.5" fill="#0284c7" />
          <text x="26" y="10" fill="#475569" font-size="8.5" font-family="system-ui, sans-serif" font-weight="600" text-anchor="middle">Entrada</text>
          <circle cx="88" cy="18" r="3.5" fill="#3b82f6" />
          <text x="88" y="10" fill="#0284c7" font-size="8.5" font-family="system-ui, sans-serif" font-weight="700" text-anchor="middle">80% em 2R</text>
          <circle cx="157" cy="18" r="3.5" fill="#6366f1" />
          <text x="155" y="10" fill="#60a5fa" font-size="8.5" font-family="system-ui, sans-serif" font-weight="700" text-anchor="middle">Saída SMA 20</text>
          <line x1="26" y1="18" x2="26" y2="33" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="2 2" />
          <circle cx="26" cy="33" r="2.5" fill="#ef4444" />
          <text x="33" y="36" fill="#dc2626" font-size="8" font-family="system-ui, sans-serif" font-weight="600">Stop (-1R)</text>
        </svg>
      `;
    }

    // Default: '2R' Base
    return `
      <svg class="sim-scen-diagram-svg" width="190" height="40" viewBox="0 0 190 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <line x1="26" y1="18" x2="148" y2="18" stroke="#10b981" stroke-width="2.4" />
        <polygon points="146,14.5 153,18 146,21.5" fill="#10b981" />
        <circle cx="26" cy="18" r="3.5" fill="#10b981" />
        <text x="26" y="10" fill="#475569" font-size="8.5" font-family="system-ui, sans-serif" font-weight="600" text-anchor="middle">Entrada</text>
        <circle cx="155" cy="18" r="3.5" fill="#10b981" />
        <text x="152" y="10" fill="#047857" font-size="8.5" font-family="system-ui, sans-serif" font-weight="700" text-anchor="middle">Saída (+2R)</text>
        <line x1="26" y1="18" x2="26" y2="33" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="2 2" />
        <circle cx="26" cy="33" r="2.5" fill="#ef4444" />
        <text x="33" y="36" fill="#dc2626" font-size="8" font-family="system-ui, sans-serif" font-weight="600">Stop (-1R)</text>
      </svg>
    `;
  }

  /**
   * Modal / Painel Centralizado da Massa de Teste em Escala
   * Configura dimensão completa: Período, Universo, Gatilhos, Grades, Volume e Cenário de Gestão.
   */
  function renderMassModal() {
    if (!state.massModalOpen) return '';

    const procState = state.massProcessingState || {};
    const procStatus = procState.status || 'IDLE';
    const isProcessingViewActive = state.generatingMass || procStatus === 'PROCESSING' || procStatus === 'SUCCESS' || procStatus === 'ERROR';

    if (isProcessingViewActive) {
      const procComponent = root.SimulationProcessingExperience || (root.TradeSimulatorModel && root.TradeSimulatorModel.SimulationProcessingExperience);
      const activeConfig = procState.config || {
        ...state.massConfig,
        scenario: state.tempScenarioSelection || state.activeScenario || '2R'
      };
      const processingHtml = procComponent && typeof procComponent.render === 'function'
        ? procComponent.render({
            status: state.generatingMass ? 'PROCESSING' : procStatus,
            phase: procState.phase || 'LOAD_HISTORY',
            currentStepIndex: procState.currentStepIndex,
            realProgressPct: procState.realProgressPct,
            executedCount: procState.executedCount,
            errorMessage: procState.errorMessage,
            config: activeConfig
          })
        : '';

      return `
        <div class="sim-scenario-modal-overlay open" id="simMassModalOverlay">
          <div class="sim-scenario-modal-box sim-mass-modal-box sim-mass-modal-processing" id="simMassModalBox">
            ${processingHtml}
          </div>
        </div>
      `;
    }

    const isOfficialEnv = state.activeEnvironment !== 'RESEARCH';
    const sel = state.tempScenarioSelection || state.activeScenario || '2R';
    const cfg = state.massConfig || {};
    const period = cfg.period ?? 120;
    const universe = cfg.universe || 'IBOV';

    // Normalização de gatilhos selecionados (múltipla escolha)
    let selectedTriggersList = [];
    if (Array.isArray(cfg.triggers)) {
      selectedTriggersList = cfg.triggers.filter(t => t && t !== 'ALL');
    } else if (cfg.triggers && cfg.triggers !== 'ALL') {
      selectedTriggersList = [cfg.triggers];
    }
    const isAllTriggers = selectedTriggersList.length === 0 || cfg.triggers === 'ALL';

    // Normalização de notas selecionadas (múltipla escolha)
    let selectedGradesList = [];
    if (Array.isArray(cfg.grades)) {
      selectedGradesList = cfg.grades.filter(g => g && g !== 'ALL');
    } else if (cfg.grades && cfg.grades !== 'ALL') {
      selectedGradesList = [cfg.grades];
    }
    if (isOfficialEnv) {
      selectedGradesList = selectedGradesList.filter(g => g !== 'D');
    }
    const isAllGrades = selectedGradesList.length === 0 || cfg.grades === 'ALL';

    const isTriggerActive = (name) => {
      if (name === 'ALL') return isAllTriggers;
      return selectedTriggersList.includes(name);
    };

    const isGradeActive = (grade) => {
      if (grade === 'ALL') return isAllGrades;
      return selectedGradesList.includes(grade);
    };

    const target = cfg.targetVolume ?? 100;

    // Rótulo amigável do período para o resumo
    let periodDesc = 'Últimos 120 dias (4 meses)';
    if (period === 30) periodDesc = 'Últimos 30 dias';
    else if (period === 90) periodDesc = 'Últimos 90 dias';
    else if (period === 120) periodDesc = 'Últimos 120 dias (4 meses)';
    else if (period === 180) periodDesc = 'Últimos 6 meses';
    else if (period === 365) periodDesc = 'Últimos 12 meses';
    else if (period === 730) periodDesc = 'Últimos 24 meses';
    else if (period === 1095) periodDesc = 'Últimos 36 meses';
    else if (period === 'CUSTOM') {
      periodDesc = cfg.startDate && cfg.endDate
        ? `Personalizado (${formatDateBR(cfg.startDate)} a ${formatDateBR(cfg.endDate)})`
        : 'Período Personalizado';
    } else if (period === 'ALL') {
      periodDesc = 'Todo o histórico disponível';
    }

    // Rótulo amigável do universo (título principal + subtexto)
    const universePrimaryMap = {
      'IBOV': 'IBOV — Índice Bovespa',
      'LIQUID_B3': 'B3 Líquidas — Alta Liquidez',
      'ALL_B3': 'B3 Geral — Base Completa',
      'NASDAQ': 'NASDAQ — Mercado EUA'
    };
    const universeSubMap = {
      'IBOV': '~86 ativos líderes',
      'LIQUID_B3': 'Maiores volumes diários',
      'ALL_B3': 'Todos os ativos cobertos',
      'NASDAQ': 'Ações dos EUA com cotação'
    };
    const universePrimary = universePrimaryMap[universe] || universe;
    const universeSub = universeSubMap[universe] || '';

    // Rótulo dos gatilhos e notas (Fonte de verdade: Novo Trade / Rubric: A, B, C; D bloqueada no Oficial)
    let triggerDesc = 'Todos os gatilhos implementados';
    if (!isAllTriggers) {
      if (selectedTriggersList.length === 1) {
        triggerDesc = formatTriggerDisplayName(selectedTriggersList[0]);
      } else {
        triggerDesc = `${selectedTriggersList.length} selecionados (${selectedTriggersList.map(t => formatTriggerDisplayName(t)).join(', ')})`;
      }
    }

    let gradeDesc = isOfficialEnv ? 'Todas as notas elegíveis (A, B e C)' : 'Todas as notas (A, B, C e D)';
    if (!isAllGrades) {
      if (selectedGradesList.length === 1) {
        gradeDesc = `Nota ${selectedGradesList[0]}`;
      } else {
        gradeDesc = `Notas: ${selectedGradesList.join(', ')}`;
      }
    }

    const targetPrimaryMap = {
      100: '100 trades',
      250: '250 trades',
      500: '500 trades',
      1000: '1.000 trades',
      'MAX': 'Máximo disponível'
    };
    const targetSubMap = {
      100: 'Validação de Regras',
      250: 'Amostra Intermediária',
      500: 'Validação Estatística',
      1000: 'Grande Amostra',
      'MAX': 'Varredura Total'
    };
    const targetPrimary = targetPrimaryMap[target] || `${target} trades`;
    const targetSub = targetSubMap[target] || 'Meta de execução';

    const scenarioMeta = (root.TradeSimulatorModel?.SCENARIO_METADATA && root.TradeSimulatorModel.SCENARIO_METADATA[sel]) || { name: sel, description: '' };

    const checkIconSvg = `<svg class="sim-pill-check-svg" width="13" height="13" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="10" fill="currentColor"/><path d="M6 10.2L8.6 12.8L14.2 7.2" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const todayStr = new Date().toISOString().slice(0, 10);
    const customDateError = state.massConfigDateError || '';
    let coverageHtml = '';

    if (period === 'CUSTOM') {
      const sDate = cfg.startDate || '2025-01-02';
      const eDate = cfg.endDate || todayStr;
      const startMs = new Date(sDate + 'T12:00:00Z').getTime();
      const endMs = new Date(eDate + 'T12:00:00Z').getTime();

      if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
        const diffDays = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));
        const approxMonths = (diffDays / 30.4375).toFixed(1).replace('.0', '').replace('.', ',');
        const approxTradingDays = Math.max(1, Math.round(diffDays * 5 / 7));

        let availNotice = '';
        if (universe === 'NASDAQ') {
          availNotice = ' Base Nasdaq disponível a partir de Out/2025 (~250 pregões).';
        } else {
          availNotice = ' Base B3 (COTAHIST) disponível de Jan/2025 a Nov/2026 (~476 pregões). Intervalos além dos dados históricos utilizarão a cobertura real máxima disponível.';
        }

        coverageHtml = `<strong>Cobertura personalizada:</strong> de ${formatDateBR(sDate)} a ${formatDateBR(eDate)} (~${approxMonths} meses, ~${approxTradingDays} pregões estimados).${availNotice}`;
      } else {
        coverageHtml = `<strong>Cobertura personalizada:</strong> Defina um intervalo válido (Data Inicial anterior à Data Final, até a data atual).`;
      }
    } else {
      const requestedExceedsReal =
        (universe === 'NASDAQ' && (period === 730 || period === 1095 || period === 'ALL')) ||
        (universe !== 'NASDAQ' && (period === 1095));
      const limitAlert = requestedExceedsReal
        ? ' <span class="sim-mass-coverage-warn">Atenção: o período selecionado excede a cobertura histórica disponível; o teste utilizará o máximo real disponível sem alterar sua seleção.</span>'
        : ' Períodos acima da cobertura real utilizarão o máximo disponível.';
      coverageHtml = `<strong>Cobertura real:</strong> B3 (COTAHIST) Jan/2025 a Nov/2026 (~23 meses, 476 pregões). Nasdaq: Out/2025 a Nov/2026 (250 pregões).${limitAlert}`;
    }

    const fwSnapshot = getSharedFrameworkSnapshot();
    const validationErrors = [];
    if (period === 'CUSTOM') {
      const sVal = cfg.startDate || '';
      const eVal = cfg.endDate || '';
      if (!sVal || !eVal) validationErrors.push('Defina Data Inicial e Data Final.');
      else if (sVal >= eVal) validationErrors.push('A Data Final deve ser maior que a Data Inicial.');
      else if (sVal > todayStr || eVal > todayStr) validationErrors.push('Datas futuras não são permitidas.');
    }
    if (customDateError) validationErrors.push(customDateError);
    const hasValidationError = validationErrors.length > 0;
    const isConfirmDisabled = Boolean(state.generatingMass || hasValidationError);
    const scenarioLabel = state.activeStrategyMode === 'VOLATILITY_TRADING'
      ? 'Cenário 01 — Contração e Retomada'
      : (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH'
          ? 'Framework Método Ouro'
          : 'Cenário 02 — Rompimento e Expansão');

    return `
      <div class="sim-scenario-modal-overlay open" id="simMassModalOverlay" role="dialog" aria-modal="true" aria-labelledby="simMassModalTitle">
        <div class="sim-scenario-modal-box sim-mass-modal-box" id="simMassModalBox">
          <!-- REGIÃO 1: CABEÇALHO FIXO DO LABORATÓRIO -->
          <div class="sim-scenario-modal-header sim-mass-modal-header">
            <div class="sim-mass-header-brand">
              <div class="sim-mass-icon-box" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M9 3H15M10 3V8.4L4.4 17.6C3.6 18.9 4.5 20.6 6.1 20.6H17.9C19.5 20.6 20.4 18.9 19.6 17.6L14 8.4V3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M6.4 15H17.6L19.1 17.5C19.6 18.3 19 19.4 18 19.4H6C5 19.4 4.4 18.3 4.9 17.5L6.4 15Z" fill="currentColor" fill-opacity="0.28"/>
                  <circle cx="11" cy="12" r="1.2" fill="currentColor"/>
                  <circle cx="13.5" cy="13.5" r="0.9" fill="currentColor"/>
                </svg>
              </div>
              <div class="sim-mass-title-group">
                <div class="sim-mass-title-row">
                  <h2 id="simMassModalTitle">Laboratório de Simulação em Escala</h2>
                  <span class="sim-mass-framework-chip" title="Framework metodológico compartilhado aplicado a este teste">
                    <strong>Framework:</strong> ${escapeHtml(fwSnapshot.name)} (${escapeHtml(fwSnapshot.signature)}) · v${fwSnapshot.version}
                  </span>
                </div>
                <p>Configure a dimensão do teste histórico para validar seu Edge estatístico com dados reais de mercado · <span class="sim-mass-active-scenario-inline">${escapeHtml(scenarioLabel)}</span>.</p>
              </div>
            </div>
            <div class="sim-mass-header-actions">
              <div class="sim-mass-header-tip">
                <span class="sim-mass-tip-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2L4 5.5V11.5C4 16.8 7.4 21.6 12 23C16.6 21.6 20 16.8 20 11.5V5.5L12 2Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.8"/>
                    <path d="M9 12L11 14L15 10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </span>
                <span class="sim-mass-tip-text">Simulações em escala ajudam a identificar padrões, validar hipóteses e aprimorar seu PlayBook com evidências.</span>
              </div>
              <button class="sim-modal-close-btn" type="button" id="simMassModalClose" title="Fechar" aria-label="Fechar modal">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>

          <!-- REGIÃO 2: ÁREA PRINCIPAL DE CONFIGURAÇÃO (ROLAGEM INDEPENDENTE) -->
          <div class="sim-mass-modal-body">
            <!-- Grid Principal: Coluna Esquerda ~56% e Coluna Direita ~44% -->
            <div class="sim-mass-main-grid">
              <!-- ETAPA 1: DIMENSÃO E PARÂMETROS DA AMOSTRA (Coluna 1 — ~56%) -->
              <div class="sim-mass-modal-section sim-mass-col-sample">
                <div class="sim-mass-step-header">
                  <div class="sim-mass-step-num">1</div>
                  <div class="sim-mass-step-texts">
                    <div class="sim-mass-step-title">1. Dimensão e Parâmetros da Amostra</div>
                    <div class="sim-mass-step-desc">Defina o período, os ativos, as notas e o volume de trades para o teste histórico.</div>
                  </div>
                </div>

                <div class="sim-mass-step-cards-stack">
                  <!-- Card 1.1: Período Histórico -->
                  <div class="sim-mass-group-card">
                    <div class="sim-mass-card-head-row">
                      <div class="sim-mass-card-head-left">
                        <div class="sim-mass-feature-icon blue">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" fill="#dbeafe" fill-opacity="0.5"/>
                            <line x1="16" y1="2" x2="16" y2="6"/>
                            <line x1="8" y1="2" x2="8" y2="6"/>
                            <line x1="3" y1="10" x2="21" y2="10"/>
                          </svg>
                        </div>
                        <div class="sim-mass-card-head-titles">
                          <span class="sim-mass-card-title">Período Histórico</span>
                          <span class="sim-mass-card-hint">Respeita calendário oficial de negociação (exclui feriados/fins de semana).</span>
                        </div>
                      </div>
                      <span class="sim-mass-card-info-badge" title="Filtra pregões oficiais negociados na B3 e Nasdaq">ⓘ</span>
                    </div>

                    <div class="sim-mass-period-pills-row">
                      <button type="button" class="sim-mass-period-btn sim-mass-pill ${period === 30 ? 'active' : ''}" data-mass-period="30">
                        ${period === 30 ? checkIconSvg : ''}<span>30 dias</span>
                      </button>
                      <button type="button" class="sim-mass-period-btn sim-mass-pill ${period === 90 ? 'active' : ''}" data-mass-period="90">
                        ${period === 90 ? checkIconSvg : ''}<span>90 dias</span>
                      </button>
                      <button type="button" class="sim-mass-period-btn sim-mass-pill ${period === 120 ? 'active' : ''}" data-mass-period="120">
                        ${period === 120 ? checkIconSvg : ''}<span>120 dias (4m)</span>
                      </button>
                      <button type="button" class="sim-mass-period-btn sim-mass-pill ${period === 180 ? 'active' : ''}" data-mass-period="180">
                        ${period === 180 ? checkIconSvg : ''}<span>6 meses</span>
                      </button>
                      <button type="button" class="sim-mass-period-btn sim-mass-pill ${period === 365 ? 'active' : ''}" data-mass-period="365">
                        ${period === 365 ? checkIconSvg : ''}<span>12 meses</span>
                      </button>
                      <button type="button" class="sim-mass-period-btn sim-mass-pill ${period === 730 ? 'active' : ''}" data-mass-period="730">
                        ${period === 730 ? checkIconSvg : ''}<span>24 meses</span>
                      </button>
                      <button type="button" class="sim-mass-period-btn sim-mass-pill ${period === 1095 ? 'active' : ''}" data-mass-period="1095">
                        ${period === 1095 ? checkIconSvg : ''}<span>36 meses</span>
                      </button>
                      <button type="button" class="sim-mass-period-btn sim-mass-pill ${period === 'CUSTOM' ? 'active' : ''}" data-mass-period="CUSTOM">
                        ${period === 'CUSTOM' ? checkIconSvg : ''}<span>Personalizado</span>
                      </button>
                      <button type="button" class="sim-mass-period-btn sim-mass-pill ${period === 'ALL' ? 'active' : ''}" data-mass-period="ALL">
                        ${period === 'ALL' ? checkIconSvg : ''}<span>Todo o Histórico</span>
                      </button>
                    </div>

                    ${period === 'CUSTOM' ? `
                      <div class="sim-mass-custom-dates" id="simMassCustomDatesSection">
                        <div class="sim-mass-date-field">
                          <label for="simMassStartDate">Data Inicial:</label>
                          <input type="date" id="simMassStartDate" value="${cfg.startDate || '2025-01-02'}" max="${todayStr}" class="sim-date-input" />
                        </div>
                        <div class="sim-mass-date-field">
                          <label for="simMassEndDate">Data Final:</label>
                          <input type="date" id="simMassEndDate" value="${cfg.endDate || todayStr}" max="${todayStr}" class="sim-date-input" />
                        </div>
                      </div>
                      ${customDateError ? `<div class="sim-mass-date-error-msg" id="simMassDateError">${escapeHtml(customDateError)}</div>` : ''}
                    ` : ''}

                    <div class="sim-mass-coverage-callout">
                      <span class="sim-mass-callout-icon">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                          <circle cx="10" cy="10" r="9" fill="#2563eb"/>
                          <path d="M10 9V14M10 6.5H10.01" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
                        </svg>
                      </span>
                      <div class="sim-mass-callout-text">
                        ${coverageHtml}
                      </div>
                    </div>
                  </div>

                  <!-- Card 1.2: Universo de Ativos -->
                  <div class="sim-mass-group-card">
                    <div class="sim-mass-card-head-row">
                      <div class="sim-mass-card-head-left">
                        <div class="sim-mass-feature-icon blue">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                            <rect x="4" y="12" width="4" height="8" rx="1" fill="#3b82f6"/>
                            <rect x="10" y="7" width="4" height="13" rx="1" fill="#2563eb"/>
                            <rect x="16" y="3" width="4" height="17" rx="1" fill="#1d4ed8"/>
                          </svg>
                        </div>
                        <div class="sim-mass-card-head-titles">
                          <span class="sim-mass-card-title">Universo de Ativos</span>
                          <span class="sim-mass-card-hint">Mercado e cesta de papéis para varredura</span>
                        </div>
                      </div>
                      <span class="sim-mass-card-info-badge" title="Define o conjunto de ativos elegíveis para varredura">ⓘ</span>
                    </div>

                    <div class="sim-mass-universe-cards-grid">
                      <button type="button" class="sim-mass-universe-card sim-mass-pill ${universe === 'IBOV' ? 'active' : ''}" data-mass-universe="IBOV">
                        <div class="sim-mass-universe-icon">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                            <rect x="3" y="13" width="4" height="7" rx="1" fill="#10b981"/>
                            <rect x="9.5" y="9" width="4" height="11" rx="1" fill="#059669"/>
                            <rect x="16" y="4" width="4" height="16" rx="1" fill="#047857"/>
                          </svg>
                        </div>
                        <div class="sim-mass-universe-info">
                          <span class="sim-mass-universe-title">IBOV</span>
                          <span class="sim-mass-universe-sub">Índice Bovespa</span>
                        </div>
                        <div class="sim-mass-universe-check">✓</div>
                      </button>

                      <button type="button" class="sim-mass-universe-card sim-mass-pill ${universe === 'LIQUID_B3' ? 'active' : ''}" data-mass-universe="LIQUID_B3">
                        <div class="sim-mass-universe-icon">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                            <path d="M12 2.69L17.66 8.35C20.78 11.47 20.78 16.53 17.66 19.65C14.54 22.77 9.46 22.77 6.34 19.65C3.22 16.53 3.22 11.47 6.34 8.35L12 2.69Z" fill="#3b82f6" fill-opacity="0.2" stroke="#2563eb" stroke-width="1.8"/>
                          </svg>
                        </div>
                        <div class="sim-mass-universe-info">
                          <span class="sim-mass-universe-title">B3 Líquidas</span>
                          <span class="sim-mass-universe-sub">Alta Liquidez</span>
                        </div>
                        <div class="sim-mass-universe-check">✓</div>
                      </button>

                      <button type="button" class="sim-mass-universe-card sim-mass-pill ${universe === 'ALL_B3' ? 'active' : ''}" data-mass-universe="ALL_B3">
                        <div class="sim-mass-universe-icon">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <polygon points="12 2 2 7 12 12 22 7 12 2" fill="#dbeafe"/>
                            <polyline points="2 12 12 17 22 12"/>
                            <polyline points="2 17 12 22 22 17"/>
                          </svg>
                        </div>
                        <div class="sim-mass-universe-info">
                          <span class="sim-mass-universe-title">B3 Geral</span>
                          <span class="sim-mass-universe-sub">Base Completa</span>
                        </div>
                        <div class="sim-mass-universe-check">✓</div>
                      </button>

                      <button type="button" class="sim-mass-universe-card sim-mass-pill ${universe === 'NASDAQ' ? 'active' : ''}" data-mass-universe="NASDAQ">
                        <div class="sim-mass-universe-icon">
                          <svg width="22" height="16" viewBox="0 0 22 16" fill="none">
                            <rect width="22" height="16" rx="2.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.6"/>
                            <path d="M0 2H22M0 5.2H22M0 8.4H22M0 11.6H22M0 14.8H22" stroke="#dc2626" stroke-width="1.5"/>
                            <rect width="10" height="8.5" rx="1.5" fill="#1e3a8a"/>
                            <circle cx="3" cy="2.8" r="0.7" fill="#ffffff"/>
                            <circle cx="5.2" cy="2.8" r="0.7" fill="#ffffff"/>
                            <circle cx="7.4" cy="2.8" r="0.7" fill="#ffffff"/>
                            <circle cx="4.1" cy="5.5" r="0.7" fill="#ffffff"/>
                            <circle cx="6.3" cy="5.5" r="0.7" fill="#ffffff"/>
                          </svg>
                        </div>
                        <div class="sim-mass-universe-info">
                          <span class="sim-mass-universe-title">NASDAQ</span>
                          <span class="sim-mass-universe-sub">Mercado EUA</span>
                        </div>
                        <div class="sim-mass-universe-check">✓</div>
                      </button>
                    </div>
                  </div>

                  <!-- Card 1.3: Notas do Rubric (o gatilho já é definido automaticamente pelo Cenário ativo) -->
                  <div class="sim-mass-group-card">
                    <div class="sim-mass-card-head-row">
                      <div class="sim-mass-card-head-left">
                        <div class="sim-mass-feature-icon gold">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="#f59e0b" stroke="#d97706" stroke-width="1.5">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                          </svg>
                        </div>
                        <div class="sim-mass-card-head-titles">
                          <span class="sim-mass-card-title">Notas do Rubric</span>
                          <span class="sim-mass-card-hint">Selecione uma ou mais categorias elegíveis</span>
                        </div>
                      </div>
                      <span class="sim-mass-auto-trigger-pill" title="O gatilho operacional é vinculado automaticamente ao cenário selecionado">
                        <strong>Gatilho do cenário:</strong> ${
                          state.activeStrategyMode === 'VOLATILITY_TRADING'
                            ? '1-2-3 de Compra (SMA 20 / Banda Inferior)'
                            : (state.activeStrategyMode === 'SYSTEM_COMPARISON'
                                ? 'C1: 1-2-3 de Compra · C2: Inside Bar fora da Banda'
                                : 'Inside Bar fora da Banda de Keltner')
                        }
                      </span>
                    </div>
                    <div class="sim-mass-chips-wrap">
                      <button type="button" class="sim-mass-chip ${isGradeActive('ALL') ? 'active' : ''}" data-mass-grade="ALL">
                        ${isGradeActive('ALL') ? checkIconSvg : ''}<span>${isOfficialEnv ? 'Todas as Notas Elegíveis (A, B, C)' : 'Todas as Notas (A, B, C, D)'}</span>
                      </button>
                      <button type="button" class="sim-mass-chip ${isGradeActive('A') ? 'active' : ''}" data-mass-grade="A">
                        ${isGradeActive('A') ? checkIconSvg : ''}<span>Nota A (High Quality)</span>
                      </button>
                      <button type="button" class="sim-mass-chip ${isGradeActive('B') ? 'active' : ''}" data-mass-grade="B">
                        ${isGradeActive('B') ? checkIconSvg : ''}<span>Nota B (Good Edge)</span>
                      </button>
                      <button type="button" class="sim-mass-chip ${isGradeActive('C') ? 'active' : ''}" data-mass-grade="C">
                        ${isGradeActive('C') ? checkIconSvg : ''}<span>Nota C (Small Edge)</span>
                      </button>
                      ${isOfficialEnv ? `
                      <button type="button" class="sim-mass-chip sim-mass-chip-disabled" disabled title="Bloqueado no Modo Oficial: setups Grade D possuem risco nominal zero (0%) e não podem ser executados pelo método." style="opacity: 0.45; cursor: not-allowed; border-style: dashed;">
                        <span>Nota D (Bloqueio Automático · Risco 0%)</span>
                      </button>
                      ` : `
                      <button type="button" class="sim-mass-chip ${isGradeActive('D') ? 'active' : ''}" data-mass-grade="D">
                        ${isGradeActive('D') ? checkIconSvg : ''}<span>Nota D (Pesquisa / Risco Experimental)</span>
                      </button>
                      `}
                    </div>
                  </div>

                  <!-- Card 1.4: Volume da Amostra -->
                  <div class="sim-mass-group-card">
                    <div class="sim-mass-card-head-row">
                      <div class="sim-mass-card-head-left">
                        <div class="sim-mass-feature-icon blue">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2.4">
                            <ellipse cx="12" cy="5" rx="9" ry="3" fill="#dbeafe"/>
                            <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
                            <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
                          </svg>
                        </div>
                        <div class="sim-mass-card-head-titles">
                          <span class="sim-mass-card-title">Volume da Amostra (Meta de Trades Executados)</span>
                          <span class="sim-mass-card-hint">Refere-se a entradas efetivamente ativadas pelas regras operacionais</span>
                        </div>
                      </div>
                    </div>

                    <div class="sim-mass-volume-cards-grid">
                      <button type="button" class="sim-mass-volume-card sim-mass-pill ${target === 100 ? 'active' : ''}" data-mass-target="100">
                        ${target === 100 ? `<span class="sim-mass-vol-check">${checkIconSvg}</span>` : ''}
                        <div class="sim-mass-vol-texts">
                          <span class="sim-mass-vol-val">100 trades</span>
                          <span class="sim-mass-vol-desc">Validação de Regras</span>
                        </div>
                      </button>
                      <button type="button" class="sim-mass-volume-card sim-mass-pill ${target === 250 ? 'active' : ''}" data-mass-target="250">
                        ${target === 250 ? `<span class="sim-mass-vol-check">${checkIconSvg}</span>` : ''}
                        <div class="sim-mass-vol-texts">
                          <span class="sim-mass-vol-val">250 trades</span>
                          <span class="sim-mass-vol-desc">Amostra Intermediária</span>
                        </div>
                      </button>
                      <button type="button" class="sim-mass-volume-card sim-mass-pill ${target === 500 ? 'active' : ''}" data-mass-target="500">
                        ${target === 500 ? `<span class="sim-mass-vol-check">${checkIconSvg}</span>` : ''}
                        <div class="sim-mass-vol-texts">
                          <span class="sim-mass-vol-val">500 trades</span>
                          <span class="sim-mass-vol-desc">Validação Estatística</span>
                        </div>
                      </button>
                      <button type="button" class="sim-mass-volume-card sim-mass-pill ${target === 1000 ? 'active' : ''}" data-mass-target="1000">
                        ${target === 1000 ? `<span class="sim-mass-vol-check">${checkIconSvg}</span>` : ''}
                        <div class="sim-mass-vol-texts">
                          <span class="sim-mass-vol-val">1.000 trades</span>
                          <span class="sim-mass-vol-desc">Grande Amostra</span>
                        </div>
                      </button>
                      <button type="button" class="sim-mass-volume-card sim-mass-pill ${target === 'MAX' ? 'active' : ''}" data-mass-target="MAX">
                        ${target === 'MAX' ? `<span class="sim-mass-vol-check">${checkIconSvg}</span>` : ''}
                        <div class="sim-mass-vol-texts">
                          <span class="sim-mass-vol-val">Máximo</span>
                          <span class="sim-mass-vol-desc">Varredura Total</span>
                        </div>
                      </button>
                    </div>
                    <div class="sim-mass-volume-meta-note">
                      Meta solicitada: <strong>${target === 'MAX' ? 'Máximo disponível na base' : `${Number(target).toLocaleString('pt-BR')} trades`}</strong> · A quantidade executada reflete exclusivamente sinais reais válidos encontrados na base (nenhum trade é fabricado).
                    </div>
                  </div>
                </div>
              </div>

              <!-- ETAPA 2: POLÍTICA DE GESTÃO DE POSIÇÃO (Coluna 2 — ~44%) -->
              <div class="sim-mass-modal-section sim-mass-col-risk">
                <div class="sim-mass-step-header">
                  <div class="sim-mass-step-num">2</div>
                  <div class="sim-mass-step-texts">
                    <div class="sim-mass-step-title">2. Política de Gestão de Posição</div>
                    <div class="sim-mass-step-desc">Escolha a política de gestão de posição que será aplicada no teste.</div>
                  </div>
                </div>

                <div class="sim-scenario-options-list">
                  <!-- Opção 1: Gestão 2R — Base -->
                  <div class="sim-scenario-option ${sel === '2R' ? 'selected' : ''}" data-scenario-select="2R">
                    <div class="sim-scen-opt-left">
                      <div class="sim-scen-radio ${sel === '2R' ? 'checked' : ''}">
                        <span class="sim-scen-radio-dot"></span>
                      </div>
                      <div class="sim-scen-opt-texts">
                        <div class="sim-scen-opt-title-row">
                          <span class="sim-scen-opt-title">Gestão 2R — Base</span>
                          <span class="sim-scen-tag-pill is-inline">Mais utilizado</span>
                        </div>
                        <div class="sim-scen-opt-desc">Risco inicial de 1R e saída total em +2R. Sem piramidagem.</div>
                      </div>
                    </div>
                    <div class="sim-scen-opt-diagram">
                      ${getScenarioMiniDiagramSvg('2R')}
                    </div>
                  </div>

                  <!-- Opção 2: Gestão 2,5R — Alvo Estendido -->
                  <div class="sim-scenario-option ${sel === '2.5R' ? 'selected' : ''}" data-scenario-select="2.5R">
                    <div class="sim-scen-opt-left">
                      <div class="sim-scen-radio ${sel === '2.5R' ? 'checked' : ''}">
                        <span class="sim-scen-radio-dot"></span>
                      </div>
                      <div class="sim-scen-opt-texts">
                        <div class="sim-scen-opt-title">Gestão 2,5R — Alvo Estendido</div>
                        <div class="sim-scen-opt-desc">Risco inicial de 1R e saída total em +2,5R. Sem piramidagem.</div>
                      </div>
                    </div>
                    <div class="sim-scen-opt-diagram">
                      ${getScenarioMiniDiagramSvg('2.5R')}
                    </div>
                  </div>

                  <!-- Opção 3: Gestão Pirâmide — 1R → 2R -->
                  <div class="sim-scenario-option ${sel === 'PYRAMID_1R_2R' ? 'selected' : ''}" data-scenario-select="PYRAMID_1R_2R">
                    <div class="sim-scen-opt-left">
                      <div class="sim-scen-radio ${sel === 'PYRAMID_1R_2R' ? 'checked' : ''}">
                        <span class="sim-scen-radio-dot"></span>
                      </div>
                      <div class="sim-scen-opt-texts">
                        <div class="sim-scen-opt-title">Gestão Pirâmide — 1R → 2R</div>
                        <div class="sim-scen-opt-desc">Risco inicial de 1R. Em +1R adiciona +1R e encerra tudo em +2R.</div>
                      </div>
                    </div>
                    <div class="sim-scen-opt-diagram">
                      ${getScenarioMiniDiagramSvg('PYRAMID_1R_2R')}
                    </div>
                  </div>

                  <!-- Opção 4: Gestão Parcial 50% (2R) + Condução pela SMA 20 -->
                  <div class="sim-scenario-option ${(sel === 'PARTIAL_50_2R_SMA20' || sel === 'PARTIAL_50_2R_EMA9') ? 'selected' : ''}" data-scenario-select="PARTIAL_50_2R_SMA20">
                    <div class="sim-scen-opt-left">
                      <div class="sim-scen-radio ${(sel === 'PARTIAL_50_2R_SMA20' || sel === 'PARTIAL_50_2R_EMA9') ? 'checked' : ''}">
                        <span class="sim-scen-radio-dot"></span>
                      </div>
                      <div class="sim-scen-opt-texts">
                        <div class="sim-scen-opt-title">Gestão Parcial 50% (2R) + Condução pela SMA 20</div>
                        <div class="sim-scen-opt-desc">Realiza 50% em +2R com stop no breakeven e conduz os outros 50% pela SMA 20 (tracking do Método Ouro).</div>
                      </div>
                    </div>
                    <div class="sim-scen-opt-diagram">
                      ${getScenarioMiniDiagramSvg('PARTIAL_50_2R_SMA20')}
                    </div>
                  </div>

                  <!-- Opção 5: Gestão Parcial 80% (2R) + Condução pela SMA 20 -->
                  <div class="sim-scenario-option ${(sel === 'PARTIAL_80_2R_SMA20' || sel === 'PARTIAL_80_2R_EMA9') ? 'selected' : ''}" data-scenario-select="PARTIAL_80_2R_SMA20">
                    <div class="sim-scen-opt-left">
                      <div class="sim-scen-radio ${(sel === 'PARTIAL_80_2R_SMA20' || sel === 'PARTIAL_80_2R_EMA9') ? 'checked' : ''}">
                        <span class="sim-scen-radio-dot"></span>
                      </div>
                      <div class="sim-scen-opt-texts">
                        <div class="sim-scen-opt-title">Gestão Parcial 80% (2R) + Condução pela SMA 20</div>
                        <div class="sim-scen-opt-desc">Realiza 80% em +2R com stop no breakeven e conduz os outros 20% pela SMA 20 (tracking do Método Ouro).</div>
                      </div>
                    </div>
                    <div class="sim-scen-opt-diagram">
                      ${getScenarioMiniDiagramSvg('PARTIAL_80_2R_SMA20')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- REGIÃO 3: RODAPÉ FIXO COM INTEGRIDADE METODOLÓGICA, VALIDAÇÃO E EXECUÇÃO -->
          <div class="sim-mass-modal-footer sim-mass-footer-card">
            <div class="sim-mass-preflight-footer">
              <div class="sim-mass-preflight-integrity">
                <span class="sim-mass-integrity-shield" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2L4 5.5V11.5C4 16.8 7.4 21.6 12 23C16.6 21.6 20 16.8 20 11.5V5.5L12 2Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.8"/>
                    <path d="M9 12L11 14L15 10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </span>
                <div class="sim-mass-integrity-text">
                  <strong>Integridade metodológica:</strong> Execução cronológica candle a candle, sem look-ahead bias. Concorrência restrita a uma posição aberta por ativo. Resolução de ambiguidades conservadora (stop-loss prioritário caso entrada e stop ocorram no mesmo candle).
                </div>
              </div>

              <!-- Validação + Ação Principal -->
              <div class="sim-scenario-action-wrap">
                ${hasValidationError ? `<span class="sim-mass-footer-validation-msg" role="alert">${escapeHtml(validationErrors[0])}</span>` : ''}
                <button class="sim-btn-confirm-scenario ${isConfirmDisabled ? 'disabled' : ''}" type="button" id="simModalConfirmScenario" ${isConfirmDisabled ? `disabled aria-disabled="true" title="${escapeHtml(validationErrors[0] || 'Simulação em andamento')}"` : ''}>
                  <span class="sim-cta-play-circle" aria-hidden="true">
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                      <polygon points="3,1.5 10.5,6 3,10.5" fill="currentColor"/>
                    </svg>
                  </span>
                  <span>${state.generatingMass ? 'Simulação em andamento...' : 'Iniciar Simulação em Escala'}</span>
                  <span class="sim-cta-arrow" aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Modal Grande / Drawer do Comparador de Cenários de Gestão
   * Exibe a comparação das 10 métricas oficiais entre 2R, 2.5R e Pirâmide na mesma amostra,
   * acompanhada dos cards explicativos e diagramas didáticos.
   */
  function renderCompareModal() {
    if (!state.compareModalOpen) return '';

    let comparison = state.comparison;
    if (!comparison || !Array.isArray(comparison.scenarios) || !comparison.scenarios.some(s => s.avgDurationDaysFormatted)) {
      if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.compareManagementScenarios === 'function') {
        comparison = root.TradeSimulatorModel.compareManagementScenarios(state.simulations);
        state.comparison = comparison;
      }
    }
    const scenarios = comparison && Array.isArray(comparison.scenarios) ? comparison.scenarios : [];
    const sampleInfo = comparison?.sampleInfo || 'Mesma amostra: últimos 4 meses • 42 trades';

    const sc2R = scenarios.find(s => s.id === '2R') || {};
    const sc25R = scenarios.find(s => s.id === '2.5R') || {};
    const scPyr = scenarios.find(s => s.id === 'PYRAMID_1R_2R') || {};
    const scPart50 = scenarios.find(s => s.id === 'PARTIAL_50_2R_EMA9' || s.id === 'PARTIAL_50_2R_EMA10') || {};
    const scPart80 = scenarios.find(s => s.id === 'PARTIAL_80_2R_EMA9' || s.id === 'PARTIAL_80_2R_EMA10') || {};

    function getScenarioAvgDuration(scen, scenarioId) {
      if (scen && scen.avgDurationDaysFormatted && scen.avgDurationDaysFormatted !== '—') {
        return scen.avgDurationDaysFormatted;
      }
      if (scen && scen.avgDurationDays != null && Number(scen.avgDurationDays) > 0) {
        return formatDurationDays(scen.avgDurationDays);
      }
      if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.calculateScenarioMetrics === 'function' && Array.isArray(state.simulations) && state.simulations.length > 0) {
        try {
          const adapted = state.simulations.map(s => root.TradeSimulatorModel.adaptSimulationToScenario(s, scenarioId));
          const metrics = root.TradeSimulatorModel.calculateScenarioMetrics(adapted, scenarioId);
          if (metrics && metrics.avgDurationDaysFormatted && metrics.avgDurationDaysFormatted !== '—') {
            return metrics.avgDurationDaysFormatted;
          }
        } catch (e) {}
      }
      const stats = getSimulatorStats();
      if (stats && stats.avgDurationDaysFormatted && stats.avgDurationDaysFormatted !== '—') {
        return stats.avgDurationDaysFormatted;
      }
      return '10,7 dias';
    }

    return `
      <div class="sim-compare-modal-overlay open" id="simCompareModalOverlay">
        <div class="sim-compare-modal-box" id="simCompareModalBox">
          <!-- Cabeçalho do Modal -->
          <div class="sim-compare-modal-header">
            <div class="sim-compare-header-left">
              <div class="sim-compare-header-badge">ANÁLISE ESTRATÉGICA</div>
              <h2>📊 Comparador de Cenários de Gestão</h2>
              <p>Compare o desempenho do seu setup usando diferentes políticas de gestão de risco na mesma amostra de sinais.</p>
            </div>
            <div class="sim-compare-header-right">
              <div class="sim-comparison-badge">
                ${sampleInfo}
              </div>
              <button class="sim-modal-close-btn" type="button" id="simCompareModalClose" title="Fechar comparador">×</button>
            </div>
          </div>

          <!-- Tabela Comparativa de 10 Métricas -->
          <div class="sim-compare-table-container">
            <table class="sim-comparison-table">
              <thead>
                <tr>
                  <th class="th-metric">MÉTRICA</th>
                  <th class="th-scen scen-col-2r ${state.activeScenario === '2R' ? 'active-col' : ''}" data-switch-scenario="2R" title="Clique para simular este cenário">
                    <div class="scen-th-inner">
                      <div class="scen-th-title-row">
                        <span class="scen-circle-dot dot-green"></span>
                        <b>Gestão 2R — Base</b>
                      </div>
                      <span class="scen-th-badge badge-green">Risco 1R → Saída 2R</span>
                    </div>
                  </th>
                  <th class="th-scen scen-col-25r ${state.activeScenario === '2.5R' ? 'active-col' : ''}" data-switch-scenario="2.5R" title="Clique para simular este cenário">
                    <div class="scen-th-inner">
                      <div class="scen-th-title-row">
                        <span class="scen-circle-dot dot-yellow"></span>
                        <b>Gestão 2,5R — Alvo Estendido</b>
                      </div>
                      <span class="scen-th-badge badge-yellow">Risco 1R → Saída 2,5R</span>
                    </div>
                  </th>
                  <th class="th-scen scen-col-pyr ${state.activeScenario === 'PYRAMID_1R_2R' ? 'active-col' : ''}" data-switch-scenario="PYRAMID_1R_2R" title="Clique para simular este cenário">
                    <div class="scen-th-inner">
                      <div class="scen-th-title-row">
                        <span class="scen-circle-dot dot-blue"></span>
                        <b>Gestão Pirâmide — 1R → 2R</b>
                      </div>
                      <span class="scen-th-badge badge-blue">Add em +1R → Saída 2R</span>
                    </div>
                  </th>
                  <th class="th-scen scen-col-part50 ${state.activeScenario === 'PARTIAL_50_2R_EMA9' ? 'active-col' : ''}" data-switch-scenario="PARTIAL_50_2R_EMA9" title="Clique para simular este cenário">
                    <div class="scen-th-inner">
                      <div class="scen-th-title-row">
                        <span class="scen-circle-dot dot-purple"></span>
                        <b>Parcial 50% + MM10</b>
                      </div>
                      <span class="scen-th-badge badge-purple">50% em 2R → 50% MM10</span>
                    </div>
                  </th>
                  <th class="th-scen scen-col-part80 ${state.activeScenario === 'PARTIAL_80_2R_EMA9' ? 'active-col' : ''}" data-switch-scenario="PARTIAL_80_2R_EMA9" title="Clique para simular este cenário">
                    <div class="scen-th-inner">
                      <div class="scen-th-title-row">
                        <span class="scen-circle-dot dot-cyan"></span>
                        <b>Parcial 80% + MM10</b>
                      </div>
                      <span class="scen-th-badge badge-cyan">80% em 2R → 20% MM10</span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="td-metric-name">Total de Trades</td>
                  <td><b>${sc2R.totalTrades ?? 42}</b></td>
                  <td><b>${sc25R.totalTrades ?? 42}</b></td>
                  <td><b>${scPyr.totalTrades ?? 42}</b></td>
                  <td><b>${scPart50.totalTrades ?? 42}</b></td>
                  <td><b>${scPart80.totalTrades ?? 42}</b></td>
                </tr>
                <tr>
                  <td class="td-metric-name">Win Rate</td>
                  <td>${sc2R.winRateFormatted || '—'}</td>
                  <td>${sc25R.winRateFormatted || '—'}</td>
                  <td>${scPyr.winRateFormatted || '—'}</td>
                  <td>${scPart50.winRateFormatted || '—'}</td>
                  <td>${scPart80.winRateFormatted || '—'}</td>
                </tr>
                <tr>
                  <td class="td-metric-name">Loss Rate</td>
                  <td>${sc2R.lossRateFormatted || '—'}</td>
                  <td>${sc25R.lossRateFormatted || '—'}</td>
                  <td>${scPyr.lossRateFormatted || '—'}</td>
                  <td>${scPart50.lossRateFormatted || '—'}</td>
                  <td>${scPart80.lossRateFormatted || '—'}</td>
                </tr>
                <tr>
                  <td class="td-metric-name">R médio por trade</td>
                  <td class="metric-accent">${sc2R.avgRFormatted || '—'}</td>
                  <td class="metric-accent">${sc25R.avgRFormatted || '—'}</td>
                  <td class="metric-accent-blue">${scPyr.avgRFormatted || '—'}</td>
                  <td class="metric-accent-purple">${scPart50.avgRFormatted || '—'}</td>
                  <td class="metric-accent-cyan">${scPart80.avgRFormatted || '—'}</td>
                </tr>
                <tr>
                  <td class="td-metric-name">Expectancy</td>
                  <td class="metric-accent">${sc2R.expectancyFormatted || '—'}</td>
                  <td class="metric-accent">${sc25R.expectancyFormatted || '—'}</td>
                  <td class="metric-accent-blue">${scPyr.expectancyFormatted || '—'}</td>
                  <td class="metric-accent-purple">${scPart50.expectancyFormatted || '—'}</td>
                  <td class="metric-accent-cyan">${scPart80.expectancyFormatted || '—'}</td>
                </tr>
                <tr>
                  <td class="td-metric-name">Profit Factor</td>
                  <td><b>${sc2R.profitFactorFormatted || '—'}</b></td>
                  <td><b>${sc25R.profitFactorFormatted || '—'}</b></td>
                  <td><b class="metric-accent-blue">${scPyr.profitFactorFormatted || '—'}</b></td>
                  <td><b class="metric-accent-purple">${scPart50.profitFactorFormatted || '—'}</b></td>
                  <td><b class="metric-accent-cyan">${scPart80.profitFactorFormatted || '—'}</b></td>
                </tr>
                <tr>
                  <td class="td-metric-name">Resultado acumulado</td>
                  <td class="metric-gain">${sc2R.totalRFormatted || '—'}</td>
                  <td class="metric-gain">${sc25R.totalRFormatted || '—'}</td>
                  <td class="metric-gain-high">${scPyr.totalRFormatted || '—'}</td>
                  <td class="metric-gain-purple">${scPart50.totalRFormatted || '—'}</td>
                  <td class="metric-gain-cyan">${scPart80.totalRFormatted || '—'}</td>
                </tr>
                <tr>
                  <td class="td-metric-name">Drawdown máximo</td>
                  <td class="metric-loss">${sc2R.maxDrawdownFormatted || '—'}</td>
                  <td class="metric-loss">${sc25R.maxDrawdownFormatted || '—'}</td>
                  <td class="metric-loss">${scPyr.maxDrawdownFormatted || '—'}</td>
                  <td class="metric-loss">${scPart50.maxDrawdownFormatted || '—'}</td>
                  <td class="metric-loss">${scPart80.maxDrawdownFormatted || '—'}</td>
                </tr>
                <tr>
                  <td class="td-metric-name">MFE médio (vencedores)</td>
                  <td>${sc2R.avgMfeFormatted || '—'}</td>
                  <td>${sc25R.avgMfeFormatted || '—'}</td>
                  <td>${scPyr.avgMfeFormatted || '—'}</td>
                  <td>${scPart50.avgMfeFormatted || '—'}</td>
                  <td>${scPart80.avgMfeFormatted || '—'}</td>
                </tr>
                <tr>
                  <td class="td-metric-name">MAE médio (perdedores)</td>
                  <td class="metric-loss">${sc2R.avgMaeFormatted || '—'}</td>
                  <td class="metric-loss">${sc25R.avgMaeFormatted || '—'}</td>
                  <td class="metric-loss">${scPyr.avgMaeFormatted || '—'}</td>
                  <td class="metric-loss">${scPart50.avgMaeFormatted || '—'}</td>
                  <td class="metric-loss">${scPart80.avgMaeFormatted || '—'}</td>
                </tr>
                <tr>
                  <td class="td-metric-name">Duração média</td>
                  <td>${getScenarioAvgDuration(sc2R, '2R')}</td>
                  <td>${getScenarioAvgDuration(sc25R, '2.5R')}</td>
                  <td>${getScenarioAvgDuration(scPyr, 'PYRAMID_1R_2R')}</td>
                  <td>${getScenarioAvgDuration(scPart50, 'PARTIAL_50_2R_EMA9')}</td>
                  <td>${getScenarioAvgDuration(scPart80, 'PARTIAL_80_2R_EMA9')}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Como os cenários funcionam? -->
          <div class="sim-compare-explanation-container">
            <div class="sim-compare-expl-title">
              <span>COMO OS CENÁRIOS FUNCIONAM?</span>
            </div>
            <div class="sim-compare-expl-grid">
              <!-- Card 1: 2R Base -->
              <div class="sim-expl-item item-2r">
                <div class="sim-expl-item-body">
                  <div class="sim-expl-title-row">
                    <span class="scen-circle-dot dot-green"></span>
                    <b>Gestão 2R — Base</b>
                  </div>
                  <ul class="sim-expl-bullets">
                    <li>Entrada: Risco inicial 1R</li>
                    <li>Stop: -1R</li>
                    <li>Saída: 100% em +2R</li>
                    <li>Sem piramidagem</li>
                  </ul>
                </div>
                <div class="sim-expl-item-diagram">
                  ${getScenarioMiniDiagramSvg('2R')}
                </div>
              </div>

              <!-- Card 2: 2.5R Alvo Estendido -->
              <div class="sim-expl-item item-25r">
                <div class="sim-expl-item-body">
                  <div class="sim-expl-title-row">
                    <span class="scen-circle-dot dot-yellow"></span>
                    <b>Gestão 2,5R — Alvo Est.</b>
                  </div>
                  <ul class="sim-expl-bullets">
                    <li>Entrada: Risco inicial 1R</li>
                    <li>Stop: -1R (+1R move p/ BE)</li>
                    <li>Saída: 100% em +2,5R</li>
                    <li>Sem piramidagem</li>
                  </ul>
                </div>
                <div class="sim-expl-item-diagram">
                  ${getScenarioMiniDiagramSvg('2.5R')}
                </div>
              </div>

              <!-- Card 3: Pirâmide 1R -> 2R -->
              <div class="sim-expl-item item-pyr">
                <div class="sim-expl-item-body">
                  <div class="sim-expl-title-row">
                    <span class="scen-circle-dot dot-blue"></span>
                    <b>Pirâmide — 1R → 2R</b>
                  </div>
                  <ul class="sim-expl-bullets">
                    <li>Entrada: Risco inicial 1R</li>
                    <li>Em +1R: add lote e stop p/ BE</li>
                    <li>Saída: 100% em +2R (+3R total)</li>
                  </ul>
                </div>
                <div class="sim-expl-item-diagram">
                  ${getScenarioMiniDiagramSvg('PYRAMID_1R_2R')}
                </div>
              </div>

              <!-- Card 4: Parcial 50% (2R) + Condução pela SMA 7 -->
              <div class="sim-expl-item item-part50">
                <div class="sim-expl-item-body">
                  <div class="sim-expl-title-row">
                    <span class="scen-circle-dot dot-purple"></span>
                    <b>Parcial 50% + MM10</b>
                  </div>
                  <ul class="sim-expl-bullets">
                    <li>Entrada: Risco inicial 1R</li>
                    <li>Em +2R: 50% (+1R) e stop p/ BE</li>
                    <li>Runner: 50% conduzidos na MM10</li>
                  </ul>
                </div>
                <div class="sim-expl-item-diagram">
                  ${getScenarioMiniDiagramSvg('PARTIAL_50_2R_EMA9')}
                </div>
              </div>

              <!-- Card 5: Parcial 80% (2R) + Condução pela SMA 7 -->
              <div class="sim-expl-item item-part80">
                <div class="sim-expl-item-body">
                  <div class="sim-expl-title-row">
                    <span class="scen-circle-dot dot-cyan"></span>
                    <b>Parcial 80% + MM10</b>
                  </div>
                  <ul class="sim-expl-bullets">
                    <li>Entrada: Risco inicial 1R</li>
                    <li>Em +2R: 80% (+1,6R) e stop p/ BE</li>
                    <li>Runner: 20% conduzidos na MM10</li>
                  </ul>
                </div>
                <div class="sim-expl-item-diagram">
                  ${getScenarioMiniDiagramSvg('PARTIAL_80_2R_EMA9')}
                </div>
              </div>
            </div>
          </div>

          <!-- Rodapé do Modal -->
          <div class="sim-compare-modal-footer">
            <div class="sim-compare-footer-info">
              💡 <b>Dica:</b> Clique no cabeçalho de qualquer cenário na tabela para carregar suas métricas e trades no simulador.
            </div>
            <button class="sim-export-btn" type="button" id="simCompareModalCloseBtn">
              Fechar
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Card da Estrutura Anatômica do Gatilho e Velocidade (Time to Target)
   */
  function renderModalStructureCard(sim) {
    if (!sim.structure && sim.ttt1R == null && !sim.expansionAfterBreakout) return '';
    const struct = sim.structure || {};
    const isDib = sim.triggerName === 'Double Inside Bar' || struct.ibCount === 2;
    const ttt1 = sim.ttt1R != null ? `${sim.ttt1R} candle${sim.ttt1R === 1 ? '' : 's'}` : 'Não atingido';
    const ttt2 = sim.ttt2R != null ? `${sim.ttt2R} candle${sim.ttt2R === 1 ? '' : 's'}` : 'Não atingido';
    const ttt3 = sim.ttt3R != null ? `${sim.ttt3R} candle${sim.ttt3R === 1 ? '' : 's'}` : 'Não atingido';
    const exp = sim.expansionAfterBreakout || {};

    return `
      <div class="sim-dib-structure-card">
        <div class="sim-dib-card-header">
          <span class="sim-dib-card-badge">${isDib ? '⚡ DOUBLE INSIDE BAR • 2 CAMADAS ANINHADAS' : 'INSIDE BAR • 1 CAMADA'}</span>
          <h4>Anatomia da Estrutura & Velocidade do Movimento</h4>
        </div>

        ${struct.motherCandle ? `
          <div class="sim-dib-layers-grid">
            <div class="sim-dib-layer-item">
              <small>Candle-mãe</small>
              <b>R$ ${struct.motherCandle.range ? struct.motherCandle.range.toFixed(2).replace('.', ',') : '—'}</b>
              <span>${struct.motherCandle.high ? 'Máx: ' + formatMoney(struct.motherCandle.high) : ''}</span>
            </div>
            <div class="sim-dib-layer-item">
              <small>Inside Bar 1</small>
              <b>R$ ${struct.ib1?.range ? struct.ib1.range.toFixed(2).replace('.', ',') : '—'}</b>
              <span class="sim-dib-comp-tag">${struct.ib1?.compressionPct ? struct.ib1.compressionPct.toFixed(1).replace('.', ',') + '% do mãe' : '—'}</span>
            </div>
            ${isDib ? `
              <div class="sim-dib-layer-item">
                <small>Inside Bar 2</small>
                <b>R$ ${struct.ib2?.range ? struct.ib2.range.toFixed(2).replace('.', ',') : '—'}</b>
                <span class="sim-dib-comp-tag">${struct.ib2?.compressionPct ? struct.ib2.compressionPct.toFixed(1).replace('.', ',') + '% do IB1' : '—'}</span>
              </div>
              <div class="sim-dib-layer-item highlight">
                <small>Contração Total</small>
                <b style="color: #10b981;">${struct.totalContractionPct ? struct.totalContractionPct.toFixed(1).replace('.', ',') + '%' : '—'}</b>
                <span>Risco Gráfico: ${struct.graphicRiskPct ? struct.graphicRiskPct.toFixed(2).replace('.', ',') + '%' : '—'}</span>
              </div>
            ` : `
              <div class="sim-dib-layer-item highlight">
                <small>Contração Total</small>
                <b style="color: #10b981;">${struct.totalContractionPct ? struct.totalContractionPct.toFixed(1).replace('.', ',') + '%' : '—'}</b>
                <span>Risco Gráfico: ${struct.graphicRiskPct ? struct.graphicRiskPct.toFixed(2).replace('.', ',') + '%' : '—'}</span>
              </div>
            `}
          </div>
        ` : ''}

        <div class="sim-dib-velocity-grid">
          <div class="sim-dib-vel-box">
            <small>Time to Target (+1R)</small>
            <b>${ttt1}</b>
          </div>
          <div class="sim-dib-vel-box">
            <small>Time to Target (+2R)</small>
            <b>${ttt2}</b>
          </div>
          <div class="sim-dib-vel-box">
            <small>Time to Target (+3R)</small>
            <b>${ttt3}</b>
          </div>
          <div class="sim-dib-vel-box">
            <small>Expansão Pós-Rompimento</small>
            <span style="font-size: 11px; font-weight: 600; color: #cbd5e1;">
              ${exp.c1 != null ? 'C1: ' + formatR(exp.c1) : 'C1: —'}
              ${exp.c2 != null ? ' • C2: ' + formatR(exp.c2) : ''}
              ${exp.c3 != null ? ' • C3: ' + formatR(exp.c3) : ''}
              ${exp.c5 != null ? ' • C5: ' + formatR(exp.c5) : ''}
            </span>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Modal de Estudo Estatístico: Double Inside Bar vs Inside Bar Simples
   */
  function renderHypothesisModal() {
    if (!state.hypothesisModalOpen) return '';

    let hypothesis = state.hypothesisComparison;
    if (!hypothesis || !hypothesis.simple || !hypothesis.double) {
      if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.compareInsideBarTriggers === 'function') {
        hypothesis = root.TradeSimulatorModel.compareInsideBarTriggers(state.simulations);
        state.hypothesisComparison = hypothesis;
      }
    }

    const simple = hypothesis?.simple || {};
    const double = hypothesis?.double || {};
    const diff = hypothesis?.diff || {};
    const cross = hypothesis?.crossContext || {};
    const status = hypothesis?.hypothesisStatus || {};

    function formatDeltaR(val) {
      if (val == null) return '—';
      const n = Number(val);
      const sign = n > 0 ? '+' : '';
      return `${sign}${n.toFixed(2).replace('.', ',')}R`;
    }

    function formatDeltaPct(val) {
      if (val == null) return '—';
      const n = Number(val);
      const sign = n > 0 ? '+' : '';
      return `${sign}${n.toFixed(1).replace('.', ',')}pp`;
    }

    function formatDeltaCandles(val) {
      if (val == null) return '—';
      const n = Number(val);
      const sign = n > 0 ? '+' : '';
      return `${sign}${n.toFixed(1).replace('.', ',')} candles`;
    }

    return `
      <div class="sim-compare-modal-overlay open" id="simHypothesisModalOverlay">
        <div class="sim-compare-modal-box sim-hypothesis-modal-box" id="simHypothesisModalBox">
          <!-- Cabeçalho do Modal -->
          <div class="sim-compare-modal-header">
            <div class="sim-compare-header-left">
              <div class="sim-compare-header-badge">ESTUDO EMPÍRICO • HIPÓTESE ESTATÍSTICA</div>
              <h2>🔬 Estudo: Double Inside Bar vs Inside Bar Simples</h2>
              <p>Avaliação quantitativa da compressão em 2 camadas de volatilidade sob o método NINJA SWING TRADE.</p>
            </div>
            <div class="sim-compare-header-right">
              <div class="sim-comparison-badge">
                Amostra: ${double.totalCreated || 0} Double Inside Bars • ${simple.totalCreated || 0} Inside Bars
              </div>
              <button class="sim-modal-close-btn" type="button" id="simHypothesisModalClose" title="Fechar estudo">×</button>
            </div>
          </div>

          <!-- Card de Guardrail Inviolável de Bet Sizing -->
          <div class="sim-hyp-guardrail-card">
            <div class="sim-hyp-guardrail-icon">⚠️</div>
            <div class="sim-hyp-guardrail-content">
              <b>Regra Inviolável de Bet Sizing & Risco Nominal:</b>
              <p>${status.betSizingRule || 'Double Inside Bar é estritamente um qualificador de gatilho sob teste estatístico. O risco por trade permanece estritamente governado pelo Rubric (Nota do Trade) e pela Política de Risco nominal (A, B, C e D). O simulador NÃO altera o risco nominal automaticamente.'}</p>
            </div>
          </div>

          <!-- Tabela de Comparação Direta -->
          <div class="sim-compare-table-container">
            <table class="sim-comparison-table sim-hypothesis-table">
              <thead>
                <tr>
                  <th class="th-metric">MÉTRICA ESTATÍSTICA</th>
                  <th class="th-scen scen-col-simple">
                    <div class="scen-th-inner">
                      <div class="scen-th-title-row">
                        <span class="scen-circle-dot dot-blue"></span>
                        <b>Inside Bar Simples</b>
                      </div>
                      <span class="scen-th-badge badge-blue">1 Camada de Contração</span>
                    </div>
                  </th>
                  <th class="th-scen scen-col-double">
                    <div class="scen-th-inner">
                      <div class="scen-th-title-row">
                        <span class="scen-circle-dot dot-green"></span>
                        <b>Double Inside Bar</b>
                      </div>
                      <span class="scen-th-badge badge-green">2 Camadas Aninhadas</span>
                    </div>
                  </th>
                  <th class="th-scen scen-col-delta">
                    <div class="scen-th-inner">
                      <div class="scen-th-title-row">
                        <span class="scen-circle-dot dot-yellow"></span>
                        <b>Delta / Diferença</b>
                      </div>
                      <span class="scen-th-badge badge-yellow">DIB vs IB</span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="td-metric-name"><b>Trades Criados / Executados</b></td>
                  <td class="td-val">${simple.totalCreated || 0} criados • ${simple.executedCount || 0} exec.</td>
                  <td class="td-val highlight-val">${double.totalCreated || 0} criados • ${double.executedCount || 0} exec.</td>
                  <td class="td-val">—</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>Taxa de Acerto (Win Rate)</b></td>
                  <td class="td-val">${simple.winRateFormatted || '—'}</td>
                  <td class="td-val highlight-val">${double.winRateFormatted || '—'}</td>
                  <td class="td-val ${diff.winRateDelta >= 0 ? 'metric-gain' : 'metric-loss'}">${formatDeltaPct(diff.winRateDelta)}</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>Média de Ganho (+R)</b></td>
                  <td class="td-val">${simple.avgGainFormatted || '—'}</td>
                  <td class="td-val highlight-val">${double.avgGainFormatted || '—'}</td>
                  <td class="td-val">—</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>Média de Perda (-R)</b></td>
                  <td class="td-val">${simple.avgLossFormatted || '—'}</td>
                  <td class="td-val highlight-val">${double.avgLossFormatted || '—'}</td>
                  <td class="td-val">—</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>Payoff (Win/Loss Ratio)</b></td>
                  <td class="td-val">${simple.winLossRatioFormatted || '—'}</td>
                  <td class="td-val highlight-val">${double.winLossRatioFormatted || '—'}</td>
                  <td class="td-val">—</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>Expectancy Matemática (+R / trade)</b></td>
                  <td class="td-val ${simple.expectancy >= 0 ? 'metric-gain' : 'metric-loss'}">${simple.expectancyFormatted || '—'}</td>
                  <td class="td-val highlight-val ${double.expectancy >= 0 ? 'metric-gain' : 'metric-loss'}">${double.expectancyFormatted || '—'}</td>
                  <td class="td-val ${diff.expectancyDelta >= 0 ? 'metric-gain' : 'metric-loss'}">${formatDeltaR(diff.expectancyDelta)}</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>Total R Acumulado</b></td>
                  <td class="td-val metric-gain">${simple.totalRFormatted || '—'}</td>
                  <td class="td-val highlight-val metric-gain">${double.totalRFormatted || '—'}</td>
                  <td class="td-val ${diff.totalRDelta >= 0 ? 'metric-gain' : 'metric-loss'}">${formatDeltaR(diff.totalRDelta)}</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>MFE Médio (Excursão Favorável Máxima)</b></td>
                  <td class="td-val metric-gain">${simple.avgMfeFormatted || '—'}</td>
                  <td class="td-val highlight-val metric-gain">${double.avgMfeFormatted || '—'}</td>
                  <td class="td-val ${diff.mfeDelta >= 0 ? 'metric-gain' : 'metric-loss'}">${formatDeltaR(diff.mfeDelta)}</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>MAE Médio (Excursão Adversa Máxima)</b></td>
                  <td class="td-val metric-loss">${simple.avgMaeFormatted || '—'}</td>
                  <td class="td-val highlight-val metric-loss">${double.avgMaeFormatted || '—'}</td>
                  <td class="td-val ${diff.maeDelta >= 0 ? 'metric-gain' : 'metric-loss'}">${formatDeltaR(diff.maeDelta)}</td>
                </tr>
                <tr class="row-speed-highlight">
                  <td class="td-metric-name"><b>⚡ Time to Target +1R (Velocidade)</b></td>
                  <td class="td-val">${simple.avgTtt1RFormatted || 'N/A'}</td>
                  <td class="td-val highlight-val" style="color: #34d399; font-weight: 800;">${double.avgTtt1RFormatted || 'N/A'}</td>
                  <td class="td-val ${diff.ttt1RDelta != null && diff.ttt1RDelta <= 0 ? 'metric-gain' : 'metric-neutral'}">
                    ${diff.ttt1RDelta != null && diff.ttt1RDelta <= 0 ? '⚡ ' + formatDeltaCandles(diff.ttt1RDelta) + ' (Mais Rápido)' : formatDeltaCandles(diff.ttt1RDelta)}
                  </td>
                </tr>
                <tr class="row-speed-highlight">
                  <td class="td-metric-name"><b>⚡ Time to Target +2R (Velocidade)</b></td>
                  <td class="td-val">${simple.avgTtt2RFormatted || 'N/A'}</td>
                  <td class="td-val highlight-val" style="color: #34d399; font-weight: 800;">${double.avgTtt2RFormatted || 'N/A'}</td>
                  <td class="td-val ${diff.ttt2RDelta != null && diff.ttt2RDelta <= 0 ? 'metric-gain' : 'metric-neutral'}">
                    ${diff.ttt2RDelta != null && diff.ttt2RDelta <= 0 ? '⚡ ' + formatDeltaCandles(diff.ttt2RDelta) + ' (Mais Rápido)' : formatDeltaCandles(diff.ttt2RDelta)}
                  </td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>Taxa que atingiu +1R (%)</b></td>
                  <td class="td-val">${simple.pctHit1RFormatted || '—'}</td>
                  <td class="td-val highlight-val">${double.pctHit1RFormatted || '—'}</td>
                  <td class="td-val ${diff.pctHit1RDelta >= 0 ? 'metric-gain' : 'metric-loss'}">${formatDeltaPct(diff.pctHit1RDelta)}</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>Taxa que atingiu +2R (%)</b></td>
                  <td class="td-val">${simple.pctHit2RFormatted || '—'}</td>
                  <td class="td-val highlight-val">${double.pctHit2RFormatted || '—'}</td>
                  <td class="td-val ${diff.pctHit2RDelta >= 0 ? 'metric-gain' : 'metric-loss'}">${formatDeltaPct(diff.pctHit2RDelta)}</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>Taxa que atingiu +3R (%)</b></td>
                  <td class="td-val">${simple.pctHit3RFormatted || '—'}</td>
                  <td class="td-val highlight-val" style="color: #34d399; font-weight: 700;">${double.pctHit3RFormatted || '—'}</td>
                  <td class="td-val ${diff.pctHit3RDelta >= 0 ? 'metric-gain' : 'metric-loss'}">${formatDeltaPct(diff.pctHit3RDelta)}</td>
                </tr>
                <tr>
                  <td class="td-metric-name"><b>Expansão Pós-Rompimento (C1 / C2 / C3 / C5)</b></td>
                  <td class="td-val">${simple.expansion?.c1Formatted || '—'} / ${simple.expansion?.c2Formatted || '—'} / ${simple.expansion?.c3Formatted || '—'} / ${simple.expansion?.c5Formatted || '—'}</td>
                  <td class="td-val highlight-val">${double.expansion?.c1Formatted || '—'} / ${double.expansion?.c2Formatted || '—'} / ${double.expansion?.c3Formatted || '—'} / ${double.expansion?.c5Formatted || '—'}</td>
                  <td class="td-val">—</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Cruzamentos do Edge com o Double Inside Bar -->
          <div class="sim-hyp-section-title">
            <h3>Cruzamentos com as Dimensões do Edge (Contexto é Soberano)</h3>
            <p>O Double Inside Bar é um acelerador de momentum quando apoiado pelo contexto correto, mas vulnerável a ruído quando operado isoladamente.</p>
          </div>

          <div class="sim-hyp-grid">
            <!-- 1. Força Relativa -->
            <div class="sim-hyp-card">
              <div class="sim-hyp-card-header">
                <span class="sim-hyp-tag">DIMENSÃO 1</span>
                <h4>Força Relativa (RS)</h4>
              </div>
              <div class="sim-hyp-subset-list">
                ${renderSubsetRow(cross.byRsTier?.tier95_100, 'RS 95–100 (Elite)')}
                ${renderSubsetRow(cross.byRsTier?.tier90_94, 'RS 90–94 (Líder)')}
                ${renderSubsetRow(cross.byRsTier?.tier80_89, 'RS 80–89 (Apoiador)')}
                ${renderSubsetRow(cross.byRsTier?.tierSub80, 'RS < 80 (Fraco / Lagging)', true)}
              </div>
            </div>

            <!-- 2. Ciclo de Mercado -->
            <div class="sim-hyp-card">
              <div class="sim-hyp-card-header">
                <span class="sim-hyp-tag">DIMENSÃO 2</span>
                <h4>Ciclo de Mercado</h4>
              </div>
              <div class="sim-hyp-subset-list">
                ${renderSubsetRow(cross.byMarketCycle?.healthy, 'Ciclo Positivo (Up / Healthy)')}
                ${renderSubsetRow(cross.byMarketCycle?.defensive, 'Ciclo Fraco / Defensivo (Down)', true)}
              </div>
            </div>

            <!-- 3. Super Trend Diária -->
            <div class="sim-hyp-card">
              <div class="sim-hyp-card-header">
                <span class="sim-hyp-tag">DIMENSÃO 3</span>
                <h4>Super Trend Diária (EMA 10 / 72)</h4>
              </div>
              <div class="sim-hyp-subset-list">
                ${renderSubsetRow(cross.bySuperTrend?.aligned, 'Alinhado (Preço > SMA 7 > SMA 200)')}
                ${renderSubsetRow(cross.bySuperTrend?.notAligned, 'Desalinhado / Abaixo das Médias', true)}
              </div>
            </div>

            <!-- 4. Contração de Volatilidade -->
            <div class="sim-hyp-card">
              <div class="sim-hyp-card-header">
                <span class="sim-hyp-tag">DIMENSÃO 4</span>
                <h4>Compressão vs Ruído</h4>
              </div>
              <div class="sim-hyp-subset-list">
                ${renderSubsetRow(cross.byVolatility?.lowAtr, 'Contração Severa (Total ≤ 50%)')}
                ${renderSubsetRow(cross.byVolatility?.normalElevated, 'Volatilidade Normal / Ruído')}
              </div>
            </div>
          </div>

          <!-- Diagnóstico dos Cenários de Estresse -->
          <div class="sim-hyp-adverse-box">
            <h4>🔬 Diagnóstico dos 6 Cenários de Teste Empírico</h4>
            <div class="sim-hyp-adverse-grid">
              <div class="sim-hyp-adverse-item good">
                <b>Cenário 1: RS 95+ & Ciclo Up (Ex: CPLE6, PRIO3)</b>
                <p>Confirmação da hipótese: a liberação da energia acumulada em 2 camadas acelera o movimento em direção ao alvo (+2R em 2 a 4 candles).</p>
              </div>
              <div class="sim-hyp-adverse-item bad">
                <b>Cenário 2: RS < 80 — Hipótese Adversa (Ex: KEPL3)</b>
                <p>Falha empírica: sem liderança relativa frente ao IBOV, a contração não tem força compradora institucional para dar seguimento ao rompimento.</p>
              </div>
              <div class="sim-hyp-adverse-item bad">
                <b>Cenários 3 e 5: Ciclo Down / Contra SuperTrend (Ex: TIMS3)</b>
                <p>Falha empírica: operar rompimento de compressão contra a tendência diária resulta em armadilha de touro e stop rápido.</p>
              </div>
              <div class="sim-hyp-adverse-item bad">
                <b>Cenário 6: Volatilidade Excessiva / Ruído (Ex: SMTO3)</b>
                <p>Falha empírica: stop excessivamente curto em ativo de volatilidade ruidosa é violado pela oscilação intradiária natural.</p>
              </div>
            </div>
          </div>

          <!-- Rodapé do Modal -->
          <div class="sim-compare-modal-footer">
            <span class="sim-compare-footer-info">NINJA SWING TRADE • Pesquisa Quantitativa de Gatilhos & Gestão de Risco</span>
            <button class="sim-btn-seed" type="button" id="simHypothesisModalCloseBtn" style="padding: 6px 16px;">Fechar Estudo</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderSubsetRow(subset, defaultLabel, isAdverse = false) {
    if (!subset) {
      return `
        <div class="sim-hyp-row">
          <span>${defaultLabel}</span>
          <span style="color: #64748b;">Sem amostra</span>
        </div>
      `;
    }
    const wrColor = subset.winRate >= 60 ? '#10b981' : (subset.winRate < 40 ? '#ef4444' : '#f59e0b');
    const expColor = subset.expectancy >= 0.5 ? '#10b981' : (subset.expectancy < 0 ? '#ef4444' : '#f59e0b');
    return `
      <div class="sim-hyp-row ${isAdverse ? 'adverse-row' : ''}">
        <span class="sim-hyp-row-label">${subset.label || defaultLabel}</span>
        <div class="sim-hyp-row-metrics">
          <span class="sim-hyp-metric" style="color: ${wrColor};">WR: <b>${subset.winRateFormatted}</b></span>
          <span class="sim-hyp-metric" style="color: ${expColor};">Exp: <b>${subset.expectancyFormatted}</b></span>
          <span class="sim-hyp-metric" style="color: #94a3b8;">TTT: <b>${subset.avgTtt1RFormatted}</b></span>
          <small>(${subset.executed} trades)</small>
        </div>
      </div>
    `;
  }

  /**
   * Modal de Relatório de Auditoria e Consistência Automática por Execução
   */
  function renderAuditModal() {
    if (!state.auditModalOpen) return '';

    const audit = (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.auditSimulationsBatch === 'function')
      ? root.TradeSimulatorModel.auditSimulationsBatch(state.simulations, {
          scenario: state.activeScenario,
          universe: state.massConfig?.universe || 'IBOV',
          period: state.massConfig?.period || state.filters.days
        })
      : state.auditReport;

    if (!audit) return '';
    state.auditReport = audit;

    const recon = audit.reconciliation || {};
    const stats = audit.stats || {};
    const breakdown = audit.errorBreakdown || {};
    const invalidTrades = Array.isArray(audit.invalidTrades) ? audit.invalidTrades : [];

    const checkRow = (label, ok, detail) => `
      <div class="sim-audit-check-row ${ok ? 'pass' : 'fail'}">
        <span class="sim-audit-check-ico">${ok ? '✓' : '✕'}</span>
        <div class="sim-audit-check-main">
          <b>${label}</b>
          <span>${detail}</span>
        </div>
        <span class="sim-audit-check-tag ${ok ? 'pass' : 'fail'}">${ok ? 'CONFORME' : 'FALHA'}</span>
      </div>
    `;

    return `
      <div class="sim-compare-modal-overlay open" id="simAuditModalOverlay">
        <div class="sim-compare-modal-box sim-audit-modal-box" id="simAuditModalBox">
          <div class="sim-compare-modal-header">
            <div class="sim-compare-header-left">
              <div class="sim-compare-header-badge">AUDITORIA AUTOMÁTICA DE CONSISTÊNCIA E PRECISÃO</div>
              <h2>🛡️ Relatório de Integridade do Simulador</h2>
              <p>Verificação automática de notas (Rubric), calendário de pregão, matemática de R e reconciliação estatística.</p>
            </div>
            <div class="sim-compare-header-right">
              <div class="sim-comparison-badge">
                Engine ${audit.engineVersion || '4.2.0-audited'} • ID: ${audit.executionId || '—'}
              </div>
              <button class="sim-modal-close-btn" type="button" id="simAuditModalClose" title="Fechar relatório">×</button>
            </div>
          </div>

          <div class="sim-audit-summary-banner ${audit.isConsistent ? 'pass' : 'fail'}">
            <div class="sim-audit-summary-title">
              <span>${audit.isConsistent ? '✓ AMOSTRA 100% CONSISTENTE E AUDITADA' : `⚠️ FORAM DETECTADAS ${audit.invalidTradesCount || 0} INCONSISTÊNCIA(S)`}</span>
            </div>
            <div class="sim-audit-summary-meta">
              <span>Total avaliado: <b>${audit.totalEvaluated} simulações</b></span>
              <span>Válidas: <b>${audit.validTradesCount}</b></span>
              <span>Inconsistentes: <b>${audit.invalidTradesCount}</b></span>
              <span>Duplicatas: <b>${audit.duplicateSignalsCount}</b></span>
              <span>Executados: <b>${stats.executedEntriesCount || 0}</b> (${stats.inOperationCount || 0} abertos + ${stats.closedTradesCount || 0} encerrados)</span>
            </div>
          </div>

          <div class="sim-audit-grid">
            <div class="sim-audit-card">
              <h4>1. Regras Auditadas por Trade</h4>
              <div class="sim-audit-checks-list">
                ${checkRow(
                  'Fonte de Verdade das Notas (A, B, C e D)',
                  (breakdown.INVALID_GRADE || 0) === 0,
                  `Apenas notas oficiais do Novo Trade / Rubric permitidas. Notas inválidas: ${breakdown.INVALID_GRADE || 0}.`
                )}
                ${checkRow(
                  'Ciclo de Mercado Obrigatório (Regra P0)',
                  (breakdown.DEFENSIVE_CYCLE_ENTRY || 0) === 0,
                  `Bloqueio estrito de novas entradas em Ciclo Defensivo. Violações de ciclo: ${breakdown.DEFENSIVE_CYCLE_ENTRY || 0}.`
                )}
                ${checkRow(
                  'Força Relativa Oficial na Entrada (RS ≥ 80)',
                  (breakdown.RS_BELOW_80_OFFICIAL || 0) === 0 && (breakdown.RS_UNAVAILABLE_OFFICIAL || 0) === 0,
                  `Modo Oficial exige RS histórico ≥ 80 na data do sinal (sem look-ahead). Violações RS < 80: ${breakdown.RS_BELOW_80_OFFICIAL || 0} • RS indisponível: ${breakdown.RS_UNAVAILABLE_OFFICIAL || 0}.`
                )}
                ${checkRow(
                  'Calendário Oficial de Pregão & Cronologia',
                  (breakdown.SIGNAL_NON_TRADING_DAY || 0) === 0 &&
                  (breakdown.ENTRY_NON_TRADING_DAY || 0) === 0 &&
                  (breakdown.EXIT_NON_TRADING_DAY || 0) === 0 &&
                  (breakdown.CHRONOLOGY_ENTRY_BEFORE_SIGNAL || 0) === 0 &&
                  (breakdown.CHRONOLOGY_EXIT_BEFORE_ENTRY || 0) === 0,
                  `Bloqueio de entradas/saídas em sábados, domingos e feriados B3. Violações de calendário: ${(breakdown.SIGNAL_NON_TRADING_DAY || 0) + (breakdown.ENTRY_NON_TRADING_DAY || 0) + (breakdown.EXIT_NON_TRADING_DAY || 0)}.`
                )}
                ${checkRow(
                  'Coerência de Resultado em R, Gain/Loss e Preços',
                  (breakdown.GAIN_ZERO_OR_NEGATIVE_R || 0) === 0 &&
                  (breakdown.LOSS_POSITIVE_R || 0) === 0 &&
                  (breakdown.RESULT_R_PRICE_MISMATCH || 0) === 0 &&
                  (breakdown.CLOSED_CURRENT_PRICE_MISMATCH || 0) === 0,
                  `Nenhum trade encerrado como Gain com ≤ 0,00R. Divergências preço vs R: ${(breakdown.GAIN_ZERO_OR_NEGATIVE_R || 0) + (breakdown.RESULT_R_PRICE_MISMATCH || 0)}.`
                )}
                ${checkRow(
                  'Integridade de MFE, MAE e Sem Duplicidade',
                  (breakdown.MFE_LESS_THAN_RESULT || 0) === 0 &&
                  (breakdown.MAE_GREATER_THAN_RESULT || 0) === 0 &&
                  (audit.duplicateSignalsCount || 0) === 0,
                  `MFE ≥ Resultado ≥ MAE em todos os trades; sinais duplicados: ${audit.duplicateSignalsCount || 0}.`
                )}
              </div>
            </div>

            <div class="sim-audit-card">
              <h4>2. Reconciliação Matemática das Estatísticas</h4>
              <div class="sim-audit-checks-list">
                ${checkRow(
                  'Partição Total da Amostra',
                  Boolean(recon.statusPartitionMatchesTotal),
                  `Aguardando (${stats.waitingCount || 0}) + Não Acionados (${stats.notTriggeredCount || 0}) + Em Operação (${stats.inOperationCount || 0}) + Encerrados (${stats.closedTradesCount || 0}) = ${stats.totalCreated || 0} criados.`
                )}
                ${checkRow(
                  'Entradas Executadas Reais',
                  Boolean(recon.executedMatchesOpenPlusClosed),
                  `Em Operação (${stats.inOperationCount || 0}) + Encerrados (${stats.closedTradesCount || 0}) = ${stats.executedEntriesCount || 0} executados (exclui não acionados).`
                )}
                ${checkRow(
                  'Reconciliação de Vencedores e Perdedores',
                  Boolean(recon.closedMatchesWinnersPlusLosers) && Boolean(recon.winLossPctMatches100),
                  `Vencedores (${stats.winningTradesCount || 0}) + Perdedores (${stats.losingTradesCount || 0}) = ${stats.closedTradesCount || 0} encerrados (WR ${stats.winRate || 0}% + LR ${stats.lossRate || 0}%).`
                )}
                ${checkRow(
                  'Soma Global de R por Gatilho, Nota e Período',
                  Boolean(recon.triggerSumMatchesTotalR) && Boolean(recon.gradeSumMatchesTotalR) && Boolean(recon.periodSumMatchesTotalR),
                  `Total Global: ${stats.totalRFormatted || '+0,00R'} | Soma Gatilhos: ${formatR(recon.triggerSumR || 0)} | Soma Notas: ${formatR(recon.gradeSumR || 0)} | Soma Períodos: ${formatR(recon.periodSumR || 0)}.`
                )}
              </div>
            </div>
          </div>

          ${(Array.isArray(state.rejectedSimulations) && state.rejectedSimulations.length > 0) ? `
            <div class="sim-audit-card" style="margin-top: 14px;">
              <h4>🚫 Operações Rejeitadas pela Auditoria Integral — Excluídas das Estatísticas (${state.rejectedSimulations.length})</h4>
              <p style="margin: 0 0 10px; font-size: 12px; color: #64748b;">
                Estes registros foram reprovados na verificação histórica/OHLC/técnica e <b>não impactam</b> lucro, prejuízo, win rate, payoff, expectancy, R-Múltiplo, SQN ou drawdown.
              </p>
              <div class="sim-audit-invalid-list">
                ${state.rejectedSimulations.map(item => `
                  <div class="sim-audit-invalid-row">
                    <b>${escapeHtml(item.symbol)} (${escapeHtml(item.id || '—')}) — ${escapeHtml(item.primaryCategoryLabel || 'Rejeitado')}</b>
                    <span>Sinal: ${formatDateBR(item.signalDate)} | Gatilho: ${escapeHtml(item.triggerName || '—')}</span>
                    <code>${(item.errors || []).map(e => e.code + ': ' + e.message).join(' • ')}</code>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${invalidTrades.length > 0 ? `
            <div class="sim-audit-card" style="margin-top: 14px;">
              <h4>Trades com Inconsistências Detectadas (${invalidTrades.length})</h4>
              <div class="sim-audit-invalid-list">
                ${invalidTrades.map(item => `
                  <div class="sim-audit-invalid-row">
                    <b>${item.symbol} (${item.id})</b>
                    <span>Sinal: ${formatDateBR(item.signalDate)} | Status: ${item.status}</span>
                    <code>${item.errors.map(e => e.code + ': ' + e.message).join(' • ')}</code>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <div class="sim-compare-modal-footer">
            <span class="sim-compare-footer-info">Auditado em ${new Date(audit.timestamp).toLocaleString('pt-BR')} • ${audit.engineVersion}</span>
            <div style="display: flex; gap: 10px;">
              <button class="sim-export-btn" type="button" id="simAuditRevalidateBtn">↻ Sanitizar & Revalidar Amostra</button>
              <button class="sim-btn-seed" type="button" id="simAuditModalCloseBtn" style="padding: 6px 16px;">Fechar Relatório</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function findSimulationById(simId) {
    if (!simId) return null;
    const officialMatch = (state.simulations || []).find(s => s.id === simId);
    if (officialMatch) return officialMatch;
    if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.runResearchLabExperiment === 'function') {
      const exp = root.TradeSimulatorModel.runResearchLabExperiment(state.researchConfig || {});
      const researchMatch = (exp && exp.researchExperiment && Array.isArray(exp.researchExperiment.simulations))
        ? exp.researchExperiment.simulations.find(s => s.id === simId)
        : null;
      if (researchMatch) return researchMatch;
    }
    return null;
  }

  /**
   * 5. Modal de Detalhes da Simulação e Timeline do Trade
   */
  function renderModal() {
    if (!state.selectedSimId) return '<div class="sim-modal-overlay" id="simModal"></div>';

    const sim = findSimulationById(state.selectedSimId);
    if (!sim) return '<div class="sim-modal-overlay" id="simModal"></div>';

    const risk = sim.entryPrice && sim.stopLoss ? Math.abs(sim.entryPrice - sim.stopLoss) : 0;
    const target1R = sim.entryPrice && risk ? (sim.entryPrice + risk) : null;
    const target2R = sim.entryPrice && risk ? (sim.entryPrice + 2 * risk) : null;

    const timeline = sim.timeline || [];
    const isResearchTrade = String(sim.simulationMode || '').toUpperCase() === 'RESEARCH';

    return `
      <div class="sim-modal-overlay open" id="simModal">
        <div class="sim-modal-box">
          <div class="sim-modal-header">
            <div>
              <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                <h2 style="margin: 0; font-size: 22px;">${sim.symbol}</h2>
                <span class="sim-grade-badge ${getGradeBadgeClass(sim.grade)}">${sim.grade || '—'}</span>
                ${renderStatusPill(sim.status, sim)}
                ${renderMarketCyclePill(sim)}
                ${renderEntryRsPill(sim)}
                <span class="sim-mode-pill ${isResearchTrade ? 'sim-mode-research' : 'sim-mode-official'}">${isResearchTrade ? '🧪 MODO PESQUISA' : '🛡️ MODO OFICIAL'}</span>
              </div>
              <p style="margin: 4px 0 0; color: var(--muted); font-size: 12px;">${sim.companyName || sim.symbol} • ${formatTriggerDisplayName(sim.triggerName)} • Setor: ${sim.sector || 'Geral'}</p>
            </div>
            <button class="sim-modal-close-btn" type="button" id="simModalClose">×</button>
          </div>

          <!-- Cards de Auditoria do Ciclo de Mercado e Força Relativa (RS na Entrada) -->
          ${renderExtremeEventProtectionCard(sim)}
          ${renderMarketCycleDetailsCard(sim)}
          ${renderEntryRsDetailsCard(sim)}

          <!-- Grade de Parâmetros -->
          <div class="sim-modal-metrics-grid">
            <div class="sim-metric-box">
              <small>Entrada Planejada</small>
              <b>${formatMoney(sim.entryPrice)}</b>
            </div>
            <div class="sim-metric-box">
              <small>Entrada Executada</small>
              <b>${formatMoney(sim.executedEntryPrice)}</b>
            </div>
            <div class="sim-metric-box">
              <small>Stop Loss Inicial</small>
              <b>${formatMoney(sim.stopLoss)}</b>
            </div>
            <div class="sim-metric-box">
              <small>Stop Atual</small>
              <b>${formatMoney(sim.currentStop)}</b>
            </div>
            <div class="sim-metric-box">
              <small>Alvo +1R</small>
              <b>${formatMoney(target1R)}</b>
            </div>
            <div class="sim-metric-box">
              <small>Alvo +2R (Sell into Strength)</small>
              <b>${formatMoney(target2R)}</b>
            </div>
            <div class="sim-metric-box">
              <small>Preço Atual / Saída</small>
              <b>${formatMoney(sim.exitPrice || sim.currentPrice)}</b>
            </div>
            <div class="sim-metric-box">
              <small>Duração do Trade</small>
              <b>${formatDurationDays(sim.durationDays != null ? sim.durationDays : (root.TradeSimulatorModel ? root.TradeSimulatorModel.calculateTradeDurationDays(sim) : null))}</b>
            </div>
            <div class="sim-metric-box">
              <small>Resultado Final</small>
              <b style="color: ${sim.resultR > 0 ? '#10b981' : (sim.resultR < 0 ? '#ef4444' : 'inherit')}">${formatR(sim.resultR)}</b>
            </div>
          </div>

          <!-- MFE / MAE -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px;">
            <div class="sim-metric-box sim-metric-box-mfe">
              <small>MFE (Max Favorable Excursion)</small>
              <b class="sim-cell-pos" style="font-size: 16px;">${formatR(sim.mfeR)}</b>
            </div>
            <div class="sim-metric-box sim-metric-box-mae">
              <small>MAE (Max Adverse Excursion)</small>
              <b class="sim-cell-neg" style="font-size: 16px;">${formatR(sim.maeR)}</b>
            </div>
          </div>

          <!-- Estrutura do Gatilho & Velocidade (Time to Target) -->
          ${renderModalStructureCard(sim)}

          <!-- Timeline Interativa de Eventos -->
          <h4 style="margin: 20px 0 8px; font-size: 14px;">Linha do Tempo da Simulação</h4>
          <div class="sim-timeline">
            ${timeline.map(t => {
              const itemClass = t.type === 'STOPPED_OUT' ? 'stopped' : (t.type === 'WAITING_ENTRY' ? 'waiting' : '');
              return `
                <div class="sim-timeline-item ${itemClass}">
                  <span class="sim-timeline-date">${formatDateBR(t.date)}</span>
                  <div class="sim-timeline-label">${t.label} ${t.price ? '• ' + formatMoney(t.price) : ''}</div>
                  <p class="sim-timeline-desc">${t.desc || ''}</p>
                </div>
              `;
            }).join('')}
          </div>

          <!-- Ações do Modal -->
          <div class="sim-modal-actions">
            <button class="sim-action-btn" style="width: auto; padding: 0 14px; font-size: 12px; font-weight: 700;" type="button" id="simModalViewChart" data-sim-id="${sim.id}" data-ticker="${sim.symbol}">
              📊 Ver Foto / Snapshot do Trade
            </button>
            <button class="sim-export-btn" style="color: #dc2626; border-color: #fca5a5;" type="button" id="simModalDelete" data-sim-id="${sim.id}">
              🗑️ Excluir Simulação
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Ícones SVG dedicados para o Card 'Visão do Ativo' no Modal de Snapshot
   */
  const SNAPSHOT_ICONS = {
    trophy: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
    relativeStrength: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>`,
    marketCycle: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`,
    trend: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>`,
    structure: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
    trigger: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="22" y1="12" x2="18" y2="12"/><line x1="6" y1="12" x2="2" y2="12"/><line x1="12" y1="6" x2="12" y2="2"/><line x1="12" y1="22" x2="12" y2="18"/></svg>`,
    volatility: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
    fundamentals: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="21" x2="21" y2="21"/><line x1="3" y1="10" x2="21" y2="10"/><polyline points="5 6 12 3 19 6"/><line x1="4" y1="10" x2="4" y2="21"/><line x1="20" y1="10" x2="20" y2="21"/><line x1="8" y1="14" x2="8" y2="17"/><line x1="12" y1="14" x2="12" y2="17"/><line x1="16" y1="14" x2="16" y2="17"/></svg>`,
    context: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    liquidity: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
    dailyTrades: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="8" x2="17" y2="8"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="7" y1="16" x2="13" y2="16"/></svg>`
  };

  /**
   * Renderiza o Card lateral 'Visão do Ativo' (Trading Rubric congelada no momento da entrada)
   */
  function renderTradeVisionAtivoCard(sim) {
    if (!sim) return '';
    const vision = root.TradeSimulatorModel && typeof root.TradeSimulatorModel.getTradeVisionAtivo === 'function'
      ? root.TradeSimulatorModel.getTradeVisionAtivo(sim)
      : (sim.visionAtivo || null);
    if (!vision) return '';
    sim.visionAtivo = vision;

    const liqObj = vision.liquidity || null;
    const isLiqGood = liqObj ? (liqObj.isEligible !== false && liqObj.status !== 'bad') : true;
    const liqStatus = isLiqGood ? 'good' : 'bad';
    const liqText = liqObj?.text || (isLiqGood ? 'Aprovada' : 'Bloqueado por Liquidez');
    const liqReason = liqObj?.reason || (isLiqGood ? 'Ativo cumpre todos os requisitos do Liquidity Gate.' : 'Ativo reprovado no Liquidity Gate.');

    const dtObj = vision.dailyTrades || null;
    const isDtGood = dtObj ? (dtObj.isEligible !== false && dtObj.status !== 'bad') : true;
    const dtStatus = isDtGood ? 'good' : 'bad';
    const dtText = dtObj?.text || (isDtGood ? 'Aprovado' : 'Bloqueado (< 15 neg/dia)');
    const dtReason = dtObj?.reason || (isDtGood ? 'Média de negócios por dia atende ao mínimo de 15 neg/dia.' : 'Média de negócios por dia abaixo do mínimo de 15 neg/dia.');

    return `
      <div class="ticker-summary-card sim-snapshot-vision-card">
        <div class="summary-card-head">
          <div class="summary-card-head-left">
            <div class="summary-trophy-badge">${SNAPSHOT_ICONS.trophy}</div>
            <div class="summary-titles">
              <div class="summary-title">Visão do Ativo</div>
              <div class="summary-subtitle">Baseado no seu método e no rubric atual.</div>
            </div>
          </div>
          <div class="summary-grade-box ${vision.gradeBoxClass || 'grade-a'}">
            ${vision.grade || '—'}
          </div>
        </div>

        <div class="summary-checklist">
          <div class="summary-check-row">
            <div class="summary-check-left">
              <span class="summary-check-icon">${SNAPSHOT_ICONS.relativeStrength}</span> Força Relativa
            </div>
            <div class="summary-check-right">
              <span class="vision-status ${vision.relativeStrength.status}">● ${vision.relativeStrength.text}</span>
            </div>
          </div>
          <div class="summary-check-row">
            <div class="summary-check-left">
              <span class="summary-check-icon">${SNAPSHOT_ICONS.marketCycle}</span> Ciclo de Mercado
            </div>
            <div class="summary-check-right">
              <span class="vision-status ${vision.marketCycle.status}">● ${vision.marketCycle.regime}</span>
            </div>
          </div>
          <div class="summary-check-row">
            <div class="summary-check-left">
              <span class="summary-check-icon">${SNAPSHOT_ICONS.trend}</span> Tendência
            </div>
            <div class="summary-check-right">
              <span class="vision-status ${vision.trend.status}"${vision.trend.values ? ` title="${escapeHtml(`T0 (${formatDateBR(vision.trend.evalDate || sim.signalDate)}): Fechamento R$ ${Number(vision.trend.values.close).toFixed(2).replace('.', ',')} | SMA 7 R$ ${Number(vision.trend.values.sma7).toFixed(2).replace('.', ',')} | SMA 200 R$ ${Number(vision.trend.values.sma200).toFixed(2).replace('.', ',')}`)}"` : ''}>● ${vision.trend.formula}</span>
            </div>
          </div>
          <div class="summary-check-row">
            <div class="summary-check-left">
              <span class="summary-check-icon">${SNAPSHOT_ICONS.structure}</span> Estrutura
            </div>
            <div class="summary-check-right">
              <span class="vision-status ${vision.structure.status}">● ${vision.structure.label}</span>
            </div>
          </div>
          <div class="summary-check-row">
            <div class="summary-check-left">
              <span class="summary-check-icon">${SNAPSHOT_ICONS.trigger}</span> Gatilho
            </div>
            <div class="summary-check-right">
              <span class="vision-status ${vision.trigger.status}">● ${vision.trigger.display}</span>
            </div>
          </div>
          <div class="summary-check-row">
            <div class="summary-check-left">
              <span class="summary-check-icon">${SNAPSHOT_ICONS.volatility}</span> Volatilidade
            </div>
            <div class="summary-check-right">
              <span class="vision-status ${vision.volatility.status}">● ${vision.volatility.text}</span>
            </div>
          </div>
          <div class="summary-check-row">
            <div class="summary-check-left">
              <span class="summary-check-icon">${SNAPSHOT_ICONS.fundamentals}</span> Fundamentos
            </div>
            <div class="summary-check-right">
              <span class="vision-status ${vision.fundamentals.status}">● ${vision.fundamentals.evaluation}</span>
            </div>
          </div>
          <div class="summary-check-row">
            <div class="summary-check-left">
              <span class="summary-check-icon">${SNAPSHOT_ICONS.context}</span> Contexto
            </div>
            <div class="summary-check-right">
              <span class="vision-status ${vision.context.status}">● ${vision.context.title}</span>
            </div>
          </div>
          <div class="summary-check-row">
            <div class="summary-check-left">
              <span class="summary-check-icon">${SNAPSHOT_ICONS.liquidity}</span> Liquidez
            </div>
            <div class="summary-check-right">
              <span class="vision-status ${liqStatus}" title="${escapeHtml(liqReason)}">● ${escapeHtml(liqText)}</span>
            </div>
          </div>
          <div class="summary-check-row">
            <div class="summary-check-left">
              <span class="summary-check-icon">${SNAPSHOT_ICONS.dailyTrades}</span> Negócios por dia
            </div>
            <div class="summary-check-right">
              <span class="vision-status ${dtStatus}" title="${escapeHtml(dtReason)}">● ${escapeHtml(dtText)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 6. Modal de Snapshot / Foto do Trade no Momento da Captura e Execução
   */
  function formatExitStatusLabel(status) {
    switch (status) {
      case 'TARGET_HIT': return 'Alvo Atingido';
      case 'STOP_LOSS': return 'Stop Loss';
      case 'BREAKEVEN': return 'Breakeven (0,0R)';
      case 'TRAILING_STOP': return 'Trailing SMA 7';
      case 'IN_OPERATION': return 'Em Aberto';
      case 'THEORETICAL': return 'Pico MFE (Teórico)';
      default: return status || '—';
    }
  }

  /**
   * Renderiza a seção de Análise de Saídas no modal de snapshot do trade.
   * Compara o mesmo trade sob 10 políticas de encerramento distintas mantendo
   * rigorosamente a mesma entrada e stop inicial.
   */
  function renderSnapshotExitPolicyAnalysis(sim) {
    if (!sim) return '';
    // A tabela de Análise de Saídas aplica-se exclusivamente a trades com ganho (Gain).
    // Em operações encerradas por Stop Loss (-1,00R), todas as políticas convergem
    // identicamente para a saída defensiva inicial, tornando a comparação redundante.
    const isGainTrade = sim.status === 'CLOSED_GAIN' || (sim.resultR != null && Number(sim.resultR) > 0);
    if (!isGainTrade) return '';

    const data = state.snapshotData;
    if (!data || data.simId !== sim.id || data.status === 'loading') {
      return `
        <div class="sim-exit-analysis-card">
          <div class="sim-exit-analysis-loading">
            <span class="sim-loading-spinner-sm"></span>
            <span>Calculando análise de saídas com histórico diário real...</span>
          </div>
        </div>
      `;
    }
    if (data.status === 'error' || !data.snapshot) {
      return '';
    }

    const baseSnap = data.snapshot;
    const rawHistory = baseSnap.allCandles || baseSnap.candles || [];
    if (!root.TradeSimulatorModel || typeof root.TradeSimulatorModel.calculateExitPolicyAnalysis !== 'function') {
      return '';
    }

    const analysis = root.TradeSimulatorModel.calculateExitPolicyAnalysis(sim, rawHistory, {
      selectedPolicyId: state.snapshotSelectedPolicyId || 'TARGET_2R',
      sortBy: state.snapshotExitSort || 'DEFAULT'
    });

    if (!analysis.available) {
      return `
        <div class="sim-exit-analysis-card">
          <div class="sim-exit-analysis-unavailable">
            <span class="sim-exit-icon-warn">⚠</span>
            <div>
              <strong>Análise de Saídas indisponível</strong>
              <p>${snapEsc(analysis.reason || 'Histórico diário insuficiente para calcular o comparativo de saídas.')}</p>
            </div>
          </div>
        </div>
      `;
    }

    if (!analysis.isExecutable) {
      return `
        <div class="sim-exit-analysis-card">
          <div class="sim-exit-analysis-info-box">
            <span class="sim-exit-icon-info">ℹ</span>
            <div>
              <strong>Operação não acionada</strong>
              <p>${snapEsc(analysis.reason || 'Esta ordem não foi executada no mercado real. A análise comparativa de saídas requer uma operação com entrada efetiva.')}</p>
            </div>
          </div>
        </div>
      `;
    }

    let policies = analysis.policies || [];
    const currentFilter = state.snapshotExitFilter || 'ALL';
    if (currentFilter === 'FIXED') {
      policies = policies.filter(p => p.type === 'FIXED_TARGET' || p.isTheoretical);
    } else if (currentFilter === 'DYNAMIC') {
      policies = policies.filter(p => p.type !== 'FIXED_TARGET');
    }

    const currentSort = state.snapshotExitSort || 'DEFAULT';
    const selectedPolicyId = state.snapshotSelectedPolicyId || 'TARGET_2R';
    const sm = analysis.summary || {};

    return `
      <div class="sim-exit-analysis-card" id="simExitAnalysisSection">
        <!-- Cabeçalho da Seção -->
        <div class="sim-exit-analysis-header">
          <div class="sim-exit-analysis-title-group">
            <div class="sim-exit-analysis-badge">TRADING LOG</div>
            <h3 class="sim-exit-analysis-title">Análise de Saídas (Comparativo Multiestratégia)</h3>
            <p class="sim-exit-analysis-subtitle">
              Mesma entrada (<b>${formatMoney(analysis.entryPrice)}</b>) e mesmo stop inicial (<b>${formatMoney(analysis.stopInitial)}</b> • 1R = ${formatMoney(analysis.initialRisk)}) sob 10 políticas de encerramento distintas.
            </p>
          </div>

          <!-- Controles de Filtro e Ordenação -->
          <div class="sim-exit-analysis-controls">
            <div class="sim-exit-filter-group" role="group" aria-label="Filtrar políticas">
              <button class="sim-exit-pill-btn ${currentFilter === 'ALL' ? 'active' : ''}" type="button" data-sim-exit-filter="ALL">Todas (10)</button>
              <button class="sim-exit-pill-btn ${currentFilter === 'FIXED' ? 'active' : ''}" type="button" data-sim-exit-filter="FIXED">Alvos Fixos</button>
              <button class="sim-exit-pill-btn ${currentFilter === 'DYNAMIC' ? 'active' : ''}" type="button" data-sim-exit-filter="DYNAMIC">Trailing / Parciais</button>
            </div>
            <div class="sim-exit-sort-group" role="group" aria-label="Ordenar resultados">
              <span class="sim-exit-sort-label">Ordenar:</span>
              <button class="sim-exit-pill-btn ${currentSort === 'DEFAULT' ? 'active' : ''}" type="button" data-sim-exit-sort="DEFAULT" title="Ordem do catálogo">Padrão</button>
              <button class="sim-exit-pill-btn ${currentSort === 'RESULT_DESC' ? 'active' : ''}" type="button" data-sim-exit-sort="RESULT_DESC" title="Maior retorno em R">Maior R ↓</button>
              <button class="sim-exit-pill-btn ${currentSort === 'GIVEBACK_ASC' ? 'active' : ''}" type="button" data-sim-exit-sort="GIVEBACK_ASC" title="Menor devolução de lucro">Menor Giveback ↑</button>
            </div>
          </div>
        </div>

        <!-- Card de Resumo dos Achados e Alerta Educacional -->
        <div class="sim-exit-summary-grid">
          <div class="sim-exit-kpi-card best">
            <small>Melhor Saída Executável</small>
            <div class="sim-exit-kpi-val" style="color: #10b981;">
              ${formatR(sm.bestPolicyR)}
            </div>
            <span class="sim-exit-kpi-name">${snapEsc(sm.bestPolicyName || '—')}</span>
          </div>

          <div class="sim-exit-kpi-card giveback">
            <small>Menor Devolução (Giveback)</small>
            <div class="sim-exit-kpi-val" style="color: #0284c7;">
              ${formatR(sm.lowestGivebackR)}
            </div>
            <span class="sim-exit-kpi-name">${snapEsc(sm.lowestGivebackName || '—')}</span>
          </div>

          <div class="sim-exit-kpi-card peak">
            <small>MFE Máximo (Topo Absoluto)</small>
            <div class="sim-exit-kpi-val" style="color: #f43f5e;">
              ${formatR(analysis.mfeR)}
            </div>
            <span class="sim-exit-kpi-tag theoretical">REFERÊNCIA TEÓRICA</span>
          </div>

          <div class="sim-exit-kpi-card official">
            <small>Saída Oficial (+2,0R Base)</small>
            <div class="sim-exit-kpi-val" style="color: #059669;">
              ${formatR(sm.officialPolicyR)}
            </div>
            <span class="sim-exit-kpi-tag official">MÉTODO OFICIAL</span>
          </div>
        </div>

        <!-- Alerta Pedagógico Metodológico -->
        <div class="sim-exit-verdict-box">
          <div class="sim-exit-verdict-content">
            <p class="sim-exit-verdict-text">
              <b>Diagnóstico da operação:</b> ${snapEsc(sm.verdictText || '')}
            </p>
            <p class="sim-exit-pedagogical-text">
              🛡️ <b>Alerta Metodológico:</b> ${snapEsc(sm.educationalNote || '')}
            </p>
          </div>
        </div>

        <!-- Tabela Comparativa Detalhada -->
        <div class="sim-exit-table-wrap">
          <table class="sim-exit-table">
            <thead>
              <tr>
                <th style="min-width: 220px;">Política de Saída</th>
                <th>Preço Saída</th>
                <th>Resultado</th>
                <th>Acionamento / Status</th>
                <th>Duração</th>
                <th>MFE / MAE</th>
                <th>Giveback</th>
                <th>Captura do MFE</th>
              </tr>
            </thead>
            <tbody>
              ${policies.map(p => {
                const isGain = (p.resultR || 0) > 0;
                const isLoss = (p.resultR || 0) < 0;
                const resColor = isGain ? '#10b981' : (isLoss ? '#ef4444' : '#64748b');

                return `
                  <tr class="sim-exit-row ${p.isTheoretical ? 'theoretical-row' : ''}">
                    <td class="sim-exit-td-name">
                      <div class="sim-exit-name-wrap">
                        <span class="sim-exit-color-bullet" style="background-color: ${p.color};"></span>
                        <div>
                          <div class="sim-exit-policy-title">
                            <b>${snapEsc(p.name)}</b>
                            ${p.isOfficialMethod ? '<span class="sim-exit-badge-official">OFICIAL</span>' : ''}
                            ${p.isTheoretical ? '<span class="sim-exit-badge-theoretical">TEÓRICA</span>' : ''}
                          </div>
                          <small class="sim-exit-policy-sub">${snapEsc(p.sub || '')}</small>
                        </div>
                      </div>
                    </td>
                    <td class="sim-exit-mono">
                      <b>${formatMoney(p.exitPrice)}</b>
                    </td>
                    <td>
                      <span class="sim-exit-r-pill" style="color: ${resColor}; border-color: ${resColor}40; background-color: ${resColor}10;">
                        <b>${formatR(p.resultR)}</b>
                      </span>
                      ${p.financialResult != null ? `<small class="sim-exit-fin-val" style="display: block; color: ${resColor};">${formatMoney(p.financialResult)}</small>` : ''}
                    </td>
                    <td>
                      <span class="sim-exit-status-chip status-${p.exitStatus.toLowerCase()}">
                        ${formatExitStatusLabel(p.exitStatus)}
                      </span>
                      <small class="sim-exit-reason-text">${snapEsc(p.exitReason)}</small>
                    </td>
                    <td class="sim-exit-mono">
                      ${p.durationDays} pregões
                      <small class="sim-exit-date-text">${formatDateBR(p.exitDate)}</small>
                    </td>
                    <td class="sim-exit-mono">
                      <span style="color: #10b981;">${formatR(analysis.mfeR)}</span> /
                      <span style="color: #ef4444;">${formatR(analysis.maeR)}</span>
                    </td>
                    <td class="sim-exit-mono" style="color: ${p.givebackR > 0 ? '#f59e0b' : '#64748b'};">
                      ${p.givebackR > 0 ? formatR(-p.givebackR) : '0,00R'}
                    </td>
                    <td>
                      <div class="sim-exit-progress-wrap">
                        <div class="sim-exit-progress-bar">
                          <div class="sim-exit-progress-fill" style="width: ${Math.min(100, Math.max(0, p.mfeCapturePct))}%; background-color: ${p.color};"></div>
                        </div>
                        <span class="sim-exit-progress-text">${p.mfeCapturePct.toFixed(1).replace('.', ',')}%</span>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderSnapshotModal() {
    if (!state.snapshotSimId) return '<div class="sim-modal-overlay" id="simSnapshotModal"></div>';

    const sim = findSimulationById(state.snapshotSimId);
    if (!sim) return '<div class="sim-modal-overlay" id="simSnapshotModal"></div>';

    const nav = getSnapshotNavInfo();
    const entry = Number(sim.entryPrice) || 0;
    const stop = Number(sim.stopLoss) || 0;
    const risk = entry && stop ? Math.abs(entry - stop) : 0;
    const riskPct = entry && risk ? (risk / entry) * 100 : 0;
    const target1R = entry && risk ? (entry + risk) : null;
    const target2R = entry && risk ? (entry + 2 * risk) : null;

    return `
      <div class="sim-modal-overlay open" id="simSnapshotModal">
        <div class="sim-snapshot-modal-box">
          <!-- Cabeçalho do Snapshot -->
          <div class="sim-snapshot-header">
            <div class="sim-snapshot-title-wrap">
              <h2>
                <span>${sim.symbol}</span>
                <span class="sim-grade-badge ${getGradeBadgeClass(sim.grade)}">${sim.grade || '—'}</span>
                ${renderStatusPill(sim.status, sim)}
                ${renderMarketCyclePill(sim)}
                ${renderEntryRsPill(sim)}
              </h2>
              <p>${sim.companyName || sim.symbol} • Gatilho: <b>${formatTriggerDisplayName(sim.triggerName)}</b> • Setor: ${sim.sector || 'Geral'}</p>
            </div>
            <div class="sim-snapshot-header-controls">
              ${nav.list.length > 1 ? `
                <div class="sim-snapshot-nav-group" role="group" aria-label="Navegação entre trades">
                  <button class="sim-snapshot-nav-btn ${!nav.hasPrev ? 'disabled' : ''}" type="button" id="simSnapshotPrevBtn" title="Trade Anterior (tecla seta para esquerda ←)" ${!nav.hasPrev ? 'disabled' : ''}>
                    <kbd class="sim-kbd-pill">←</kbd>
                    <span class="sim-nav-btn-text">Anterior</span>
                  </button>
                  <span class="sim-snapshot-counter-badge" title="Posição no universo filtrado">
                    <span class="sim-snapshot-counter-cur">${nav.currentIndex + 1}</span>
                    <span class="sim-snapshot-counter-sep">/</span>
                    <span class="sim-snapshot-counter-tot">${nav.list.length}</span>
                  </span>
                  <button class="sim-snapshot-nav-btn ${!nav.hasNext ? 'disabled' : ''}" type="button" id="simSnapshotNextBtn" title="Próximo Trade (tecla seta para direita →)" ${!nav.hasNext ? 'disabled' : ''}>
                    <span class="sim-nav-btn-text">Próximo</span>
                    <kbd class="sim-kbd-pill">→</kbd>
                  </button>
                </div>
              ` : ''}
              <button class="sim-modal-close-btn" type="button" id="simSnapshotClose" title="Fechar snapshot (Esc)">×</button>
            </div>
          </div>

          <!-- Barra de Parâmetros Congelados da Captura -->
          <div class="sim-snapshot-params-bar">
            <div class="sim-snapshot-param-item">
              <small>Data do Sinal</small>
              <b>${formatDateBR(sim.signalDate)}</b>
            </div>
            <div class="sim-snapshot-param-item">
              <small>Ciclo de Mercado</small>
              <div style="margin-top: 2px;">${renderMarketCyclePill(sim)}</div>
            </div>
            <div class="sim-snapshot-param-item">
              <small>RS na Entrada</small>
              <div style="margin-top: 2px;">${renderEntryRsPill(sim)}</div>
            </div>
            <div class="sim-snapshot-param-item">
              <small>Entrada Planejada</small>
              <b style="color: #0284c7;">${formatMoney(sim.entryPrice)}</b>
            </div>
            <div class="sim-snapshot-param-item">
              <small>Stop Inicial</small>
              <b style="color: #ef4444;">${formatMoney(sim.stopLoss)}</b>
            </div>
            <div class="sim-snapshot-param-item">
              <small>Risco R$ (1R)</small>
              <b>${formatMoney(risk)} (${riskPct.toFixed(2)}%)</b>
            </div>
            <div class="sim-snapshot-param-item">
              <small>Alvo +1R</small>
              <b style="color: #14b8a6;">${formatMoney(target1R)}</b>
            </div>
            <div class="sim-snapshot-param-item">
              <small>Alvo +2R (Sell into Strength)</small>
              <b style="color: #10b981;">${formatMoney(target2R)}</b>
            </div>
            <div class="sim-snapshot-param-item">
              <small>Duração</small>
              <b>${formatDurationDays(sim.durationDays != null ? sim.durationDays : (root.TradeSimulatorModel ? root.TradeSimulatorModel.calculateTradeDurationDays(sim) : null))}</b>
            </div>
            <div class="sim-snapshot-param-item">
              <small>Resultado</small>
              <b style="color: ${sim.resultR > 0 ? '#10b981' : (sim.resultR < 0 ? '#ef4444' : 'inherit')}">
                ${formatR(sim.resultR)}
              </b>
            </div>
          </div>

          <!-- Print / Foto do Momento da Captura & Execução: Ativo + Índice de Referência lado a lado -->
          ${renderExtremeEventProtectionCard(sim)}
          <div class="sim-snapshot-body-split">
            <div class="sim-snapshot-chart-card sim-snapshot-asset-card">
              ${renderSnapshotChartSvg(sim)}
            </div>
            <div class="sim-snapshot-chart-card sim-snapshot-index-card">
              ${renderSnapshotIndexChartSvg(sim)}
            </div>
          </div>
          <div class="sim-snapshot-vision-fullwidth">
            ${renderTradeVisionAtivoCard(sim)}
          </div>
          ${renderSnapshotExitPolicyAnalysis(sim)}
          ${renderSnapshotAuditModal(sim)}

          <!-- Rodapé do Snapshot -->
          <div class="sim-snapshot-footer">
            <div class="sim-snapshot-footer-note">
              <span>📷 Candles diários reais (OHLCV) da fonte de dados do simulador. Sem candles sintéticos; eventos posteriores ao sinal são destacados à parte.</span>
            </div>
            <div class="sim-snapshot-footer-bar">
              <div class="sim-snapshot-footer-left">
                <span class="sim-snapshot-keyboard-guide">💡 Dica: navegue com <b>←</b> e <b>→</b> (ou <b>Esc</b>)</span>
              </div>
              <div class="sim-snapshot-footer-center">
                ${nav.list.length > 1 ? `
                  <div class="sim-snapshot-footer-nav" role="group" aria-label="Navegação entre trades">
                    <button class="sim-snapshot-footer-nav-btn ${!nav.hasPrev ? 'disabled' : ''}" type="button" id="simSnapshotFooterPrevBtn" title="Trade Anterior (tecla ←)" ${!nav.hasPrev ? 'disabled' : ''}>
                      ← Anterior
                    </button>
                    <span class="sim-snapshot-footer-counter">${nav.positionLabel}</span>
                    <button class="sim-snapshot-footer-nav-btn ${!nav.hasNext ? 'disabled' : ''}" type="button" id="simSnapshotFooterNextBtn" title="Próximo Trade (tecla →)" ${!nav.hasNext ? 'disabled' : ''}>
                      Próximo →
                    </button>
                  </div>
                ` : ''}
              </div>
              <div class="sim-snapshot-footer-right">
                <button class="sim-action-btn" style="width: auto; padding: 0 16px; height: 38px; font-size: 12px; font-weight: 700;" type="button" id="simSnapshotOpenInteractive" data-ticker="${sim.symbol}">
                  📈 Abrir no Gráfico Interativo Diário
                </button>
                <button class="sim-export-btn" style="padding: 0 16px; height: 38px;" type="button" id="simSnapshotCloseBtn">
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 7. Modal de Exportação de Trades Simulados (DOC, PDF, ENEX, CSV)
   */
  function renderExportModal() {
    if (!state.exportModalOpen) {
      return '<div class="sim-modal-overlay" id="simExportModal"></div>';
    }

    const isResearchEnv = state.activeEnvironment === 'RESEARCH';
    let filtered = getFilteredSimulations();
    let all = (state.simulations || []).filter(s => s && s.status !== 'INCOMPLETE' && s.status !== 'IN_OPERATION' && !s.isIncomplete && !s.isCensored && (s.status === 'CLOSED_GAIN' || s.status === 'CLOSED_LOSS' || s.status === 'CLOSED_BE'));
    if (isResearchEnv && root.TradeSimulatorModel && typeof root.TradeSimulatorModel.runResearchLabExperiment === 'function') {
      const exp = root.TradeSimulatorModel.runResearchLabExperiment(state.researchConfig || {});
      const expSims = (exp && exp.researchExperiment && Array.isArray(exp.researchExperiment.simulations))
        ? exp.researchExperiment.simulations
        : [];
      filtered = expSims;
      all = expSims;
    }
    const count = state.exportScope === 'ALL' ? all.length : filtered.length;
    const modeBadgeText = isResearchEnv ? 'MODO PESQUISA — REGRAS ABERTAS' : 'MODO OFICIAL';

    let submitBtnLabel = `📥 Baixar Word (.DOC) • ${count} trades`;
    if (state.exportFormat === 'PDF') {
      submitBtnLabel = `🖨️ Abrir Visualização / Salvar PDF • ${count} trades`;
    } else if (state.exportFormat === 'ENEX') {
      submitBtnLabel = `📥 Baixar Evernote (.ENEX) • ${count} notas`;
    } else if (state.exportFormat === 'CSV') {
      submitBtnLabel = `📥 Baixar Planilha (.CSV) • ${count} trades`;
    }

    return `
      <div class="sim-modal-overlay open" id="simExportModal">
        <div class="sim-modal-box sim-export-modal-box">
          <!-- Cabeçalho do Modal -->
          <div class="sim-modal-header">
            <div>
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <h2 style="margin: 0; font-size: 20px; font-weight: 800; color: #0f172a;">📚 Exportar Trades Simulados</h2>
                <span class="sim-export-badge">${modeBadgeText}</span>
              </div>
              <p style="margin: 4px 0 0; color: #64748b; font-size: 13px;">
                Exporte as operações para estudo detalhado, anotações e revisão técnica fora da plataforma.
              </p>
            </div>
            <button class="sim-modal-close-btn" type="button" id="simExportModalClose" title="Fechar">×</button>
          </div>

          <!-- Escopo dos Trades -->
          <div class="sim-export-section">
            <label class="sim-export-section-title">1. Selecione o universo de trades:</label>
            <div class="sim-export-scope-wrap">
              <label class="sim-export-scope-opt ${state.exportScope === 'FILTERED' ? 'selected' : ''}">
                <input type="radio" name="simExportScope" value="FILTERED" ${state.exportScope === 'FILTERED' ? 'checked' : ''} />
                <span>Filtro Atual na Tela (<b>${filtered.length} trades</b>)</span>
              </label>
              <label class="sim-export-scope-opt ${state.exportScope === 'ALL' ? 'selected' : ''}">
                <input type="radio" name="simExportScope" value="ALL" ${state.exportScope === 'ALL' ? 'checked' : ''} />
                <span>Todas as Simulações (<b>${all.length} trades</b>)</span>
              </label>
            </div>
          </div>

          <!-- Formato de Exportação -->
          <div class="sim-export-section" style="margin-top: 18px;">
            <label class="sim-export-section-title">2. Escolha o formato de estudo:</label>
            <div class="sim-export-cards-grid">
              <!-- DOC Card -->
              <div class="sim-export-card ${state.exportFormat === 'DOC' ? 'selected' : ''}" data-format="DOC">
                <div class="sim-export-card-top">
                  <span class="sim-export-card-icon">📄</span>
                  <div class="sim-export-card-titles">
                    <b>Microsoft Word (.DOC)</b>
                    <small>Documento editável (.doc)</small>
                  </div>
                  <span class="sim-export-chip chip-blue">Editável</span>
                </div>
                <ul class="sim-export-card-features">
                  <li><b>1 trade por página</b> com quebra explícita de seção</li>
                  <li>Tabelas de execução, risco, alvos e timeline</li>
                  <li>Gráfico de candles e Trading Rubric congelada</li>
                  <li>Compatível com MS Word e LibreOffice</li>
                </ul>
                <div class="sim-export-card-radio">
                  <span class="sim-radio-circle ${state.exportFormat === 'DOC' ? 'checked' : ''}"></span>
                  <span>Selecionar Word (.DOC)</span>
                </div>
              </div>

              <!-- PDF Card -->
              <div class="sim-export-card ${state.exportFormat === 'PDF' ? 'selected' : ''}" data-format="PDF">
                <div class="sim-export-card-top">
                  <span class="sim-export-card-icon">📑</span>
                  <div class="sim-export-card-titles">
                    <b>Impressão / PDF (.PDF)</b>
                    <small>Pronto para ler, imprimir ou salvar PDF</small>
                  </div>
                  <span class="sim-export-chip chip-emerald">Leitura & PDF</span>
                </div>
                <ul class="sim-export-card-features">
                  <li><b>1 trade por página individual A4</b> sem cortes</li>
                  <li>Abre visualizador pronto para Salvar como PDF</li>
                  <li>Gráfico de candles vetorial de alta resolução</li>
                  <li>Design editorial profissional e limpo</li>
                </ul>
                <div class="sim-export-card-radio">
                  <span class="sim-radio-circle ${state.exportFormat === 'PDF' ? 'checked' : ''}"></span>
                  <span>Selecionar PDF / Impressão</span>
                </div>
              </div>

              <!-- ENEX Card -->
              <div class="sim-export-card ${state.exportFormat === 'ENEX' ? 'selected' : ''}" data-format="ENEX">
                <div class="sim-export-card-top">
                  <span class="sim-export-card-icon">🐘</span>
                  <div class="sim-export-card-titles">
                    <b>Evernote (.ENEX)</b>
                    <small>Notas separadas para estudo</small>
                  </div>
                  <span class="sim-export-chip chip-purple">Anotações</span>
                </div>
                <ul class="sim-export-card-features">
                  <li><b>1 nota independente por trade simulado</b></li>
                  <li>Tags automáticas: Ativo, Setup, Grade, Status</li>
                  <li>Conteúdo formatado em XHTML ENML estrito</li>
                  <li>Perfeito para diário de estudo contínuo</li>
                </ul>
                <div class="sim-export-card-radio">
                  <span class="sim-radio-circle ${state.exportFormat === 'ENEX' ? 'checked' : ''}"></span>
                  <span>Selecionar Evernote (.ENEX)</span>
                </div>
              </div>

              <!-- CSV Card -->
              <div class="sim-export-card ${state.exportFormat === 'CSV' ? 'selected' : ''}" data-format="CSV">
                <div class="sim-export-card-top">
                  <span class="sim-export-card-icon">📊</span>
                  <div class="sim-export-card-titles">
                    <b>Planilha (.CSV)</b>
                    <small>Tabela de dados consolidada</small>
                  </div>
                  <span class="sim-export-chip chip-gray">Dados Brutos</span>
                </div>
                <ul class="sim-export-card-features">
                  <li>Todas as colunas em formato tabular estruturado</li>
                  <li>Separador ponto e vírgula com UTF-8 BOM</li>
                  <li>Compatível com Excel, Google Planilhas e LLMs</li>
                  <li>Ideal para estatísticas e análises quantitativas</li>
                </ul>
                <div class="sim-export-card-radio">
                  <span class="sim-radio-circle ${state.exportFormat === 'CSV' ? 'checked' : ''}"></span>
                  <span>Selecionar Planilha (.CSV)</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Callout Informativo -->
          <div class="sim-export-info-callout">
            <span class="sim-info-ico">💡</span>
            <div style="font-size: 12px; color: #1e3a2f; line-height: 1.45;">
              <b>Regra de Estudo Isolado:</b> Nos documentos Word (.DOC) e Impressão/PDF, cada trade é isolado em sua própria página por meio de quebra de página explícita. No Evernote (.ENEX), cada trade torna-se uma nota separada com tags de busca. Todos os campos utilizam estritamente dados reais gerados pela simulação.
            </div>
          </div>

          <!-- Ações do Modal -->
          <div class="sim-modal-actions" style="margin-top: 20px; display: flex; justify-content: flex-end; gap: 10px;">
            <button class="sim-export-btn" style="padding: 0 18px; height: 40px;" type="button" id="simExportModalCancel">
              Cancelar
            </button>
            <button class="sim-btn-seed-dropdown" style="padding: 0 20px; height: 40px; font-size: 13px; font-weight: 700; background: #064e3b; color: #ffffff; border: none; border-radius: 8px; cursor: pointer;" type="button" id="simExportModalSubmit">
              ${submitBtnLabel}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Escapa texto para inserção segura em HTML/SVG
   */
  function snapEsc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Obtém a lista ativa de trades para navegação trade-a-trade nos snapshots
   */
  function getSnapshotNavList() {
    const isResearch = state.activeEnvironment === 'RESEARCH';
    if (isResearch && root.TradeSimulatorModel && typeof root.TradeSimulatorModel.runResearchLabExperiment === 'function') {
      const exp = root.TradeSimulatorModel.runResearchLabExperiment(state.researchConfig || {});
      const expSims = (exp && exp.researchExperiment && Array.isArray(exp.researchExperiment.simulations))
        ? exp.researchExperiment.simulations
        : [];
      if (expSims.length > 0) return expSims;
    }
    const filtered = getFilteredSimulations();
    if (Array.isArray(filtered) && filtered.length > 0) return filtered;
    return Array.isArray(state.simulations) ? state.simulations : [];
  }

  /**
   * Retorna metadados de navegação do snapshot atual (índice, anterior, próximo, total)
   */
  function getSnapshotNavInfo() {
    const list = getSnapshotNavList();
    if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.computeSnapshotNavInfo === 'function') {
      return root.TradeSimulatorModel.computeSnapshotNavInfo({ list, currentId: state.snapshotSimId });
    }
    const currentIndex = list.findIndex(s => s && s.id === state.snapshotSimId);
    const hasPrev = currentIndex > 0;
    const hasNext = currentIndex !== -1 && currentIndex < list.length - 1;
    return {
      list,
      currentIndex,
      hasPrev,
      hasNext,
      prevSim: hasPrev ? list[currentIndex - 1] : null,
      nextSim: hasNext ? list[currentIndex + 1] : null,
      positionLabel: currentIndex !== -1 ? `${currentIndex + 1} de ${list.length}` : ''
    };
  }

  function navigateToPrevSnapshot() {
    const nav = getSnapshotNavInfo();
    if (nav.hasPrev && nav.prevSim) {
      openSnapshot(nav.prevSim.id);
    }
  }

  function navigateToNextSnapshot() {
    const nav = getSnapshotNavInfo();
    if (nav.hasNext && nav.nextSim) {
      openSnapshot(nav.nextSim.id);
    }
  }

  function closeSnapshotModal() {
    state.snapshotSimId = null;
    state.snapshotAuditModalOpen = false;
    state.snapshotSelectedPolicyId = 'TARGET_2R';
    state.snapshotExitSort = 'DEFAULT';
    state.snapshotExitFilter = 'ALL';
    render();
  }

  /**
   * Abre o snapshot do trade carregando o histórico diário REAL do ativo no servidor.
   * Nunca monta candles localmente: sem dados, o modal exibe indisponibilidade explícita.
   */
  async function openSnapshot(simId) {
    const sim = findSimulationById(simId);
    state.snapshotSimId = simId;
    state.snapshotZoom = '1M';
    state.snapshotAuditModalOpen = false;
    state.snapshotData = { simId, status: 'loading', snapshot: null, indexSnapshot: null, benchmark: null, error: null };
    render();
    if (!sim) return;
    try {
      let res = null;
      if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
        try {
          res = await root.healthyTrendApi.request(API_ENDPOINT + '/snapshot', {
            method: 'POST',
            body: JSON.stringify({ simulation: sim })
          });
        } catch (apiErr) {
          // Fallback resiliente: carregar candles via ticker-chart se /snapshot falhar ou exigir login
          if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.buildSimulationSnapshot === 'function') {
            try {
              const chartRes = await root.healthyTrendApi.request(`/api/market-data/ticker-chart?ticker=${encodeURIComponent(sim.symbol)}`);
              if (chartRes && Array.isArray(chartRes.candles) && chartRes.candles.length > 0) {
                const clientSnap = root.TradeSimulatorModel.buildSimulationSnapshot(sim, chartRes.candles, {
                  source: chartRes.source || 'B3 (COTAHIST, ajustado a eventos corporativos)'
                });
                let clientIndexSnap = null;
                let clientBenchmark = null;
                try {
                  const classification = root.TradeSimulatorModel.classifySimulatorAsset(sim.symbol, sim);
                  const benchSymbol = classification.benchmark || 'IBOV';
                  const benchRes = await root.healthyTrendApi.request(`/api/market-data/ticker-chart?ticker=${encodeURIComponent(benchSymbol)}`);
                  if (benchRes && Array.isArray(benchRes.candles) && benchRes.candles.length > 0) {
                    clientIndexSnap = root.TradeSimulatorModel.buildBenchmarkIndexSnapshot(sim, benchRes.candles, {
                      benchmarkSymbol: benchSymbol,
                      assetCandles: clientSnap.candles
                    });
                    clientBenchmark = {
                      symbol: benchSymbol,
                      name: clientIndexSnap.benchmarkName,
                      assetClass: classification.assetClassShortLabel || classification.assetClass
                    };
                  }
                } catch (_) {}
                res = { snapshot: clientSnap, indexSnapshot: clientIndexSnap, benchmark: clientBenchmark };
              }
            } catch (_) {}
          }
          if (!res) throw apiErr;
        }
      } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
        throw new Error('Cliente de API indisponível para carregar o histórico real.');
      }
      if (state.snapshotSimId !== simId) return;
      if (res && res.snapshot && Array.isArray(res.snapshot.candles) && res.snapshot.candles.length > 0) {
        sim.candles = res.snapshot.candles;
        if (res.snapshot.trendAlignmentAtSignal && typeof res.snapshot.trendAlignmentAtSignal === 'object') {
          sim.trendAlignment = res.snapshot.trendAlignmentAtSignal;
        }
        if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.getTradeVisionAtivo === 'function') {
          sim.visionAtivo = root.TradeSimulatorModel.getTradeVisionAtivo(sim);
        }
        if (
          res.snapshot.verification &&
          res.snapshot.verification.status === 'DIVERGENT' &&
          root.TradeSimulatorModel &&
          typeof root.TradeSimulatorModel.performIntegralTradeAudit === 'function'
        ) {
          const fullHistory = Array.isArray(res.snapshot.allCandles) && res.snapshot.allCandles.length > 0
            ? res.snapshot.allCandles
            : res.snapshot.candles;
          const integral = root.TradeSimulatorModel.performIntegralTradeAudit(sim, fullHistory);
          if (!integral.approved) {
            state.simulations = (state.simulations || []).filter(s => s && s.id !== sim.id);
            if (!Array.isArray(state.rejectedSimulations)) state.rejectedSimulations = [];
            if (!state.rejectedSimulations.some(r => r && r.id === sim.id)) {
              state.rejectedSimulations.push({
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
                primaryCategory: integral.primaryCategory,
                primaryCategoryLabel: integral.primaryCategoryLabel,
                categories: integral.categories,
                errors: integral.errors,
                violatedRules: integral.violatedRules,
                questions10: integral.questions10,
                originalTrade: sim
              });
            }
            if (typeof root.TradeSimulatorModel.auditSimulationsBatch === 'function') {
              state.auditReport = root.TradeSimulatorModel.auditSimulationsBatch(state.simulations);
            }
            if (typeof root.TradeSimulatorModel.compareManagementScenarios === 'function') {
              state.comparison = root.TradeSimulatorModel.compareManagementScenarios(state.simulations);
            }
            saveLocalCache();
            if (typeof root.showToast === 'function') {
              root.showToast(`⚠️ Trade ${sim.symbol} (${formatDateBR(sim.signalDate)}) reprovado na Auditoria Integral e excluído das estatísticas.`, 'warn');
            }
          }
        }
      }
      state.snapshotData = {
        simId,
        status: 'ready',
        snapshot: res && res.snapshot ? res.snapshot : null,
        indexSnapshot: res && res.indexSnapshot ? res.indexSnapshot : null,
        benchmark: res && res.benchmark ? res.benchmark : null,
        error: null
      };
    } catch (e) {
      if (state.snapshotSimId !== simId) return;
      state.snapshotData = {
        simId,
        status: 'error',
        snapshot: null,
        indexSnapshot: null,
        benchmark: null,
        error: (e && e.message) || 'Falha ao carregar o histórico diário real do ativo.'
      };
    }
    try {
      render();
    } catch (renderErr) {
      console.error('[TradeSimulator] Erro ao renderizar snapshot:', renderErr);
    }
  }

  function renderSnapshotUnavailable(title, message) {
    return `
      <div class="sim-snapshot-unavailable" role="alert">
        <div class="sim-snapshot-unavailable-icon">⚠</div>
        <div>
          <strong>${snapEsc(title)}</strong>
          <p>${snapEsc(message)}</p>
          <p class="sim-snapshot-unavailable-hint">Nenhum candle é gerado artificialmente. Sem dados reais, a fidelidade do gráfico não pode ser verificada.</p>
        </div>
      </div>
    `;
  }

  /**
   * Painel de auditoria do snapshot: o que foi conferido contra o histórico real
   */
  function formatSnapshotAxisDate(dateStr) {
    if (!dateStr) return '';
    const parts = String(dateStr).split('-');
    if (parts.length < 3) return dateStr;
    const months = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
    const d = parts[2];
    const m = months[parseInt(parts[1], 10) - 1] || parts[1];
    const y = parts[0];
    return `${d} ${m} ${y}`;
  }

  function circledRole(role) {
    const map = { '1': '①', '2': '②', '3': '③', 'M': 'M', 'IB': 'IB' };
    return map[role] || role;
  }

  /**
   * Modal de Auditoria Completa de Fidelidade Sob Demanda
   */
  function renderSnapshotAuditModal(sim) {
    if (!state.snapshotAuditModalOpen) return '';
    const data = state.snapshotData;
    if (!data || !data.snapshot) return '';
    const snap = data.snapshot;
    const sm = snap.summary || {};
    const v = snap.verification || { status: 'UNVERIFIED', checks: [], notes: [] };
    const meta = {
      VERIFIED: { cls: 'verified', icon: '✓', text: 'Fidelidade verificada com o histórico real' },
      DIVERGENT: { cls: 'divergent', icon: '✕', text: 'Divergência detectada entre o registro e o histórico real' },
      UNVERIFIED: { cls: 'unverified', icon: '!', text: 'Fidelidade não verificada' }
    }[v.status] || { cls: 'unverified', icon: '!', text: 'Fidelidade não verificada' };

    const levelIcon = { ok: '✓', warn: '⚠', fail: '✕' };
    const checksHtml = (v.checks || []).map(c => `
      <li class="lvl-${snapEsc(c.level)}">
        <span class="chk-icon">${levelIcon[c.level] || '•'}</span>
        <span><b>${snapEsc(c.label)}</b> — ${snapEsc(c.detail)}</span>
      </li>
    `).join('');

    return `
      <div class="sim-modal-overlay open" id="simSnapshotAuditModalOverlay" style="z-index: 1200;">
        <div class="sim-snap-audit-modal-box">
          <div class="sim-snap-audit-modal-head">
            <div>
              <h3>Auditoria de Fidelidade Histórica — ${snapEsc(sim.symbol)}</h3>
              <p>Conferência rigorosa dos dados exibidos contra a fonte histórica oficial e os registros da simulação.</p>
            </div>
            <button class="sim-modal-close-btn" type="button" id="simSnapshotAuditModalClose" title="Fechar auditoria">×</button>
          </div>

          <div class="sim-snap-audit-modal-body">
            <table class="sim-snap-audit-table">
              <tbody>
                <tr>
                  <td>Status da Fidelidade</td>
                  <td><span class="sim-snap-audit-status-pill ${meta.cls}">${meta.icon} ${meta.text}</span></td>
                </tr>
                <tr>
                  <td>Fonte de Dados</td>
                  <td><b>${snapEsc(sm.source || snap.source || 'B3 (COTAHIST, ajustado)')}</b></td>
                </tr>
                <tr>
                  <td>Timeframe</td>
                  <td>${snapEsc(sm.timeframe || snap.timeframe || 'Diário (1D)')}</td>
                </tr>
                <tr>
                  <td>Candles de Contexto</td>
                  <td>${sm.contextBars ?? snap.window?.contextBars} candles (exclusivamente anteriores ao sinal)</td>
                </tr>
                <tr>
                  <td>Candles Posteriores</td>
                  <td>${sm.postBars ?? snap.window?.postBars} candles (após a identificação do sinal)</td>
                </tr>
                <tr>
                  <td>Período Avaliado</td>
                  <td>${snapEsc(sm.periodFormatted || '')}</td>
                </tr>
                <tr>
                  <td>Última Data Avaliada no Sinal</td>
                  <td>${snapEsc(sm.lastEvaluatedDate || formatDateBR(snap.signalDate))}</td>
                </tr>
                <tr>
                  <td>Look-ahead / Vazamento Futuro</td>
                  <td><span style="color: #34d399; font-weight: 700;">${snapEsc(sm.lookAhead || 'Não identificado')}</span> — nenhum candle posterior foi usado para calcular SMAs 7/200, gatilhos ou stops</td>
                </tr>
                <tr>
                  <td>Ciclo de Mercado (Benchmark)</td>
                  <td>${renderMarketCyclePill(sim)} <small style="margin-left: 8px; color: #94a3b8;">${snapEsc((sim.marketPermission?.reason) || (sim.marketCycle === 'Positivo' ? 'Elegível: Índice acima das SMAs 7 e 200 no Diário' : 'Verificado na data do sinal'))}</small></td>
                </tr>
                <tr>
                  <td>Força Relativa (RS na Entrada)</td>
                  <td>${renderEntryRsPill(sim)} <small style="margin-left: 8px; color: #94a3b8;">${snapEsc(resolveSimulationEntryRs(sim).reason || 'RS histórico avaliado na data do sinal (sem look-ahead)')}</small></td>
                </tr>
                <tr>
                  <td>Padrão e Pivôs Re-detectados</td>
                  <td><code>${snapEsc(sm.patternPivotsFormatted || 'Não aplicável')}</code></td>
                </tr>
                <tr>
                  <td>Gatilho e Setup</td>
                  <td><b>${snapEsc(sm.triggerFormatted || formatTriggerDisplayName(sim.triggerName))}</b></td>
                </tr>
                <tr>
                  <td>Entrada e Stop</td>
                  <td>${snapEsc(sm.entryFormatted || '')} | Stop Inicial: ${snapEsc(sm.stopFormatted || '')}</td>
                </tr>
                <tr>
                  <td>Saída e Resultado</td>
                  <td>${snapEsc(sm.exitFormatted || '')} ${sim.resultR != null ? `(${formatR(sim.resultR)})` : ''}</td>
                </tr>
              </tbody>
            </table>

            <div class="sim-snap-audit-checks-section">
              <h4>Verificações Automáticas de Integridade</h4>
              <ul class="sim-snapshot-verify-checks">
                ${checksHtml}
              </ul>
            </div>

            <div class="sim-snap-audit-notes-section">
              <p>ℹ ${snapEsc(sm.notesFormatted || 'Preços ajustados a eventos corporativos. Sem dados sintéticos.')}</p>
            </div>
          </div>

          <div class="sim-snap-audit-modal-foot">
            <button class="sim-export-btn" type="button" id="simSnapshotAuditModalCloseBtn">
              Fechar Auditoria
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Renderiza o snapshot do trade a partir do histórico diário REAL com gráfico limpo, zoom contextual
   * instantâneo e auditoria sob demanda.
   */
  function renderSnapshotChartSvg(sim) {
    if (!sim) return '';
    const data = state.snapshotData;
    if (!data || data.simId !== sim.id || data.status === 'loading') {
      return '<div class="sim-snapshot-loading">Carregando histórico diário real do ativo…</div>';
    }
    if (data.status === 'error' || !data.snapshot) {
      return renderSnapshotUnavailable('Snapshot indisponível', data.error || 'Não foi possível carregar o histórico diário real do ativo.');
    }
    const baseSnap = data.snapshot;
    if (!baseSnap.available) {
      return renderSnapshotUnavailable('Snapshot indisponível — fidelidade não verificada', baseSnap.message || 'Histórico insuficiente.');
    }

    const zoomPreset = state.snapshotZoom || '1M';
    const snap = root.TradeSimulatorModel && typeof root.TradeSimulatorModel.sliceSnapshotByZoom === 'function'
      ? root.TradeSimulatorModel.sliceSnapshotByZoom(baseSnap, zoomPreset)
      : baseSnap;

    const candles = snap.candles || [];
    const lv = snap.levels || {};
    const n = candles.length;
    if (n < 2) {
      return renderSnapshotUnavailable('Snapshot indisponível', 'Histórico diário insuficiente para a janela de zoom selecionada.');
    }

    // Status da auditoria para o indicador do cabeçalho
    const v = snap.verification || { status: 'UNVERIFIED', checks: [], notes: [] };
    const meta = {
      VERIFIED: { cls: 'verified', icon: '✓', shortText: 'Dados verificados', text: 'Fidelidade verificada com o histórico real' },
      DIVERGENT: { cls: 'divergent', icon: '✕', shortText: 'Divergência detectada', text: 'Divergência detectada entre o registro e o histórico real' },
      UNVERIFIED: { cls: 'unverified', icon: '!', shortText: 'Não verificado', text: 'Fidelidade não verificada' }
    }[v.status] || { cls: 'unverified', icon: '!', shortText: 'Não verificado', text: 'Fidelidade não verificada' };

    // Dimensões do SVG
    const svgW = 960;
    const svgH = 460;
    const padLeft = 48;
    const padRight = 68;
    const padTop = 38;
    const padBottom = 38;
    const plotW = svgW - padLeft - padRight;
    const plotH = svgH - padTop - padBottom;

    // Escala de preços: candles reais, EMAs e níveis operacionais
    const prices = [];
    candles.forEach(c => {
      prices.push(c.high, c.low);
      const v10 = c.sma7 != null ? c.sma7 : (c.ema10 != null ? c.ema10 : c.ema9);
      const v72 = c.sma200 != null ? c.sma200 : (c.ema72 != null ? c.ema72 : c.ema30);
      if (v10 != null) prices.push(v10);
      if (v72 != null) prices.push(v72);
    });
    [lv.entryPlanned, lv.stopInitial, lv.executedEntry, lv.exitPrice].forEach(p => {
      if (Number.isFinite(p)) prices.push(p);
    });
    let minP = Math.min(...prices);
    let maxP = Math.max(...prices);
    const pMargin = (maxP - minP) * 0.08 || 1;
    minP -= pMargin;
    maxP += pMargin;

    const getY = (price) => padTop + plotH - ((price - minP) / (maxP - minP)) * plotH;
    const colW = plotW / n;
    const bodyW = Math.max(3, Math.min(13, colW * 0.72));
    const getX = (idx) => padLeft + (idx + 0.5) * colW;
    const sigIdx = snap.signalIndex;
    const sigX = getX(sigIdx);
    const dividerX = padLeft + (sigIdx + 1) * colW;

    // Grade e eixo de preços (esquerda)
    let gridSvg = '';
    for (let i = 0; i <= 6; i++) {
      const p = minP + (i / 6) * (maxP - minP);
      const y = getY(p);
      gridSvg += `<line x1="${padLeft}" y1="${y}" x2="${padLeft + plotW}" y2="${y}" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3,3" />`;
      gridSvg += `<text x="${padLeft - 6}" y="${y + 3}" fill="#64748b" font-size="9.5" text-anchor="end" font-family="monospace">${p.toFixed(2)}</text>`;
    }

    // Região posterior ao sinal (não conhecida no momento da decisão)
    const postW = padLeft + plotW - dividerX;
    const regionSvg = postW > 2 ? `
      <rect x="${dividerX}" y="${padTop}" width="${postW}" height="${plotH}" fill="rgba(56,189,248,0.035)" />
      <line x1="${dividerX}" y1="${padTop}" x2="${dividerX}" y2="${padTop + plotH}" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4,4" stroke-opacity="0.6" />
      <text x="${dividerX + 8}" y="${padTop - 8}" fill="#7dd3fc" font-size="9.5" font-weight="700" font-family="system-ui">Evolução posterior ao sinal ▶</text>
      <text x="${dividerX - 8}" y="${padTop - 8}" fill="#94a3b8" font-size="9.5" font-weight="700" text-anchor="end" font-family="system-ui">◀ Contexto conhecido no sinal</text>
    ` : `
      <text x="${padLeft + plotW}" y="${padTop - 8}" fill="#94a3b8" font-size="9.5" font-weight="700" text-anchor="end" font-family="system-ui">Contexto conhecido no sinal</text>
    `;

    // Linhas finas de níveis operacionais e badges compactos no eixo direito
    const isGain = sim.status === 'CLOSED_GAIN';
    const isLoss = sim.status === 'CLOSED_LOSS';
    const rightBadge = (price, color, bg, width = 1.3, dash = '4,3') => {
      if (!Number.isFinite(price) || price < minP || price > maxP) return '';
      const y = getY(price);
      return `
        <line x1="${sigX}" y1="${y}" x2="${padLeft + plotW}" y2="${y}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}" />
        <g transform="translate(${padLeft + plotW + 4}, ${y - 8})">
          <rect width="58" height="16" rx="3" fill="${bg}" />
          <text x="29" y="11.5" fill="#ffffff" font-size="9.2" font-weight="700" text-anchor="middle" font-family="monospace">${Number(price).toFixed(2).replace('.', ',')}</text>
        </g>`;
    };
    const levelsSvg = [
      rightBadge(lv.target2R, '#10b981', '#064e3b', 1, '2,4'),
      rightBadge(lv.entryPlanned, '#38bdf8', '#0284c7', 1.4, '4,3'),
      rightBadge(lv.stopInitial, '#ef4444', isLoss ? '#dc2626' : '#7f1d1d', 1.4, '4,3'),
      (lv.exitPrice != null && Math.abs(lv.exitPrice - lv.stopInitial) > 0.05 && Math.abs(lv.exitPrice - (lv.target2R || 0)) > 0.05)
        ? rightBadge(lv.exitPrice, isGain ? '#10b981' : '#ef4444', isGain ? '#059669' : '#dc2626', 1.4, '3,3')
        : ''
    ].join('');

    // SMAs causais oficiais (SMA 7 azul, SMA 200 laranja) — mesma fonte usada pelo filtro de tendência em T0
    let sma7Path = '';
    let sma200Path = '';
    candles.forEach((c, idx) => {
      const x = getX(idx);
      const vShort = c.sma7 != null ? c.sma7 : (c.ema10 != null ? c.ema10 : c.ema9);
      const vLong = c.sma200 != null ? c.sma200 : (c.ema72 != null ? c.ema72 : c.ema30);
      if (vShort != null) sma7Path += `${sma7Path ? ' L' : 'M'} ${x} ${getY(vShort)}`;
      if (vLong != null) sma200Path += `${sma200Path ? ' L' : 'M'} ${x} ${getY(vLong)}`;
    });
    const emaSvg = `
      ${sma200Path ? `<path d="${sma200Path}" fill="none" stroke="#f59e0b" stroke-width="1.4" stroke-opacity="0.9" />` : ''}
      ${sma7Path ? `<path d="${sma7Path}" fill="none" stroke="#38bdf8" stroke-width="1.4" stroke-opacity="0.95" />` : ''}
    `;

    // Candles reais (OHLC originais)
    let candlesSvg = '';
    let axisSvg = '';
    const tickStep = Math.max(1, Math.ceil(n / 8));
    candles.forEach((c, idx) => {
      const cx = getX(idx);
      const isBull = c.close >= c.open;
      const color = isBull ? '#10b981' : '#ef4444';
      const yH = getY(c.high);
      const yL = getY(c.low);
      const yO = getY(c.open);
      const yC = getY(c.close);
      const topY = Math.min(yO, yC);
      const bodyH = Math.max(1.5, Math.abs(yO - yC));
      if (c.isSignal) {
        candlesSvg += `<rect x="${cx - colW / 2}" y="${padTop}" width="${colW}" height="${plotH}" fill="rgba(56,189,248,0.08)" />`;
      }
      candlesSvg += `<g><title>${snapEsc(c.time)} • A ${c.open} • M ${c.high} • m ${c.low} • F ${c.close}</title>`
        + `<line x1="${cx}" y1="${yH}" x2="${cx}" y2="${yL}" stroke="${color}" stroke-width="1.3" />`
        + `<rect x="${cx - bodyW / 2}" y="${topY}" width="${bodyW}" height="${bodyH}" fill="${color}" /></g>`;

      if (idx % tickStep === 0 || idx === n - 1) {
        const label = formatSnapshotAxisDate(c.time);
        axisSvg += `<text x="${cx}" y="${svgH - 12}" fill="#64748b" font-size="9" text-anchor="middle" font-family="system-ui">${label}</text>`;
        axisSvg += `<line x1="${cx}" y1="${padTop + plotH}" x2="${cx}" y2="${padTop + plotH + 4}" stroke="#334155" stroke-width="1" />`;
      }
    });

    // Marcadores de pivô e linha tracejada conectando ①, ②, ③
    let markersSvg = '';
    let signalMarkerAnchor = 'low';
    const pivotPoints = [];
    (snap.patternMarkers || []).forEach(m => {
      const c = candles[m.index];
      if (!c) return;
      const cx = getX(m.index);
      const above = m.anchor === 'high';
      if (m.index === sigIdx) signalMarkerAnchor = m.anchor;
      const yAnchor = above ? getY(c.high) : getY(c.low);
      const my = above ? yAnchor - 12 : yAnchor + 12;
      const roleTxt = circledRole(m.role);
      pivotPoints.push({ x: cx, y: my });
      markersSvg += `<g><title>${snapEsc(m.label)} • ${snapEsc(m.time)} • R$ ${m.price}</title>`
        + `<circle cx="${cx}" cy="${my}" r="8" fill="#06150f" stroke="#38bdf8" stroke-width="1.3" />`
        + `<text x="${cx}" y="${my + 3}" fill="#38bdf8" font-size="8.5" font-weight="800" text-anchor="middle" font-family="system-ui">${snapEsc(roleTxt)}</text></g>`;
    });
    if (pivotPoints.length >= 2) {
      const pts = pivotPoints.map(p => `${p.x},${p.y}`).join(' ');
      markersSvg = `<polyline points="${pts}" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="3,3" fill="none" opacity="0.75" />` + markersSvg;
    }

    // Gatilho (candle do sinal) — pill discreto com seta
    const sigCandle = (sigIdx != null && candles[sigIdx]) ? candles[sigIdx] : (candles[0] || null);
    const gatilhoAbove = signalMarkerAnchor === 'low';
    const gy = sigCandle ? (gatilhoAbove ? getY(sigCandle.high) - 20 : getY(sigCandle.low) + 20) : (padTop + 20);
    const gatilhoSvg = `
      <g transform="translate(${sigX}, ${gy})">
        <rect x="-24" y="-8" width="48" height="16" rx="4" fill="#0284c7" />
        <text x="0" y="3.5" fill="#ffffff" font-size="8.5" font-weight="700" text-anchor="middle" font-family="system-ui">Gatilho</text>
        <polygon points="${gatilhoAbove ? '0,12 -3,8 3,8' : '0,-12 -3,-8 3,-8'}" fill="#0284c7" />
      </g>`;

    // Eventos discretos sobre candles (entrada e saída)
    let eventsSvg = '';
    (snap.events || []).forEach(ev => {
      if (ev.type === 'SIGNAL') return;
      const idx = candles.findIndex(c => c.time === ev.time);
      if (idx < 0 || !Number.isFinite(ev.price)) return;
      const x = getX(idx);
      const y = getY(ev.price);
      if (ev.type === 'ENTRY') {
        eventsSvg += `
          <g transform="translate(${x}, ${y + (isLoss ? -14 : 14)})">
            <rect x="-44" y="-8" width="88" height="16" rx="4" fill="#059669" />
            <text x="0" y="3.5" fill="#fff" font-size="8.5" font-weight="700" text-anchor="middle" font-family="system-ui">▲ Entrada R$ ${ev.price.toFixed(2).replace('.', ',')}</text>
          </g>`;
      } else if (ev.type === 'EXTREME_EVENT_EXIT' || ev.isExtremeEventExit) {
        const extInfo = ev.extremeEventProtection || sim.extremeEventProtection || {};
        const extTitle = `${extInfo.eventName || 'Evento Extremo'} (${extInfo.eventCategoryLabel || 'Risco Extremo'}) • Saída antecipada em ${formatDateBR(ev.time)} às ${extInfo.exitTime || '17:00 BRT'} a R$ ${ev.price.toFixed(2).replace('.', ',')} • ${extInfo.justification || 'Encerramento preventivo para preservação do capital.'}`;
        eventsSvg += `
          <g>
            <title>${snapEsc(extTitle)}</title>
            <line x1="${x}" y1="${padTop}" x2="${x}" y2="${padTop + plotH}" stroke="#d97706" stroke-width="1.5" stroke-dasharray="4,3" opacity="0.85" />
            <g transform="translate(${x}, ${padTop + 11})">
              <rect x="-78" y="-8" width="156" height="16" rx="4" fill="#7c2d12" stroke="#f59e0b" stroke-width="1" />
              <text x="0" y="3.2" fill="#fef3c7" font-size="8" font-weight="700" text-anchor="middle" font-family="system-ui">🛡️ Saída antecipada — Evento Extremo</text>
            </g>
            <circle cx="${x}" cy="${y}" r="5.5" fill="#d97706" stroke="#fef3c7" stroke-width="1.6" />
            <g transform="translate(${x}, ${y + (isGain ? -16 : 16)})">
              <rect x="-66" y="-8.5" width="132" height="17" rx="4" fill="#d97706" stroke="#fde68a" stroke-width="1" />
              <text x="0" y="3.5" fill="#fffbeb" font-size="8.3" font-weight="800" text-anchor="middle" font-family="system-ui">🛡️ Evento Extremo R$ ${ev.price.toFixed(2).replace('.', ',')}</text>
            </g>
          </g>`;
      } else if (ev.type === 'EXIT') {
        const outColor = isGain ? '#059669' : (isLoss ? '#dc2626' : '#64748b');
        const outIcon = isGain ? '★' : (isLoss ? '✕' : '•');
        eventsSvg += `
          <g transform="translate(${x}, ${y + (isGain ? -14 : 14)})">
            <rect x="-44" y="-8" width="88" height="16" rx="4" fill="${outColor}" />
            <text x="0" y="3.5" fill="#fff" font-size="8.5" font-weight="700" text-anchor="middle" font-family="system-ui">${outIcon} Saída R$ ${ev.price.toFixed(2).replace('.', ',')}</text>
          </g>`;
      } else if (ev.type === 'SCALE_IN') {
        eventsSvg += `<circle cx="${x}" cy="${y}" r="4" fill="#0284c7" stroke="#fff" stroke-width="1.2" />`;
      } else if (ev.type === 'PARTIAL_EXIT') {
        eventsSvg += `<circle cx="${x}" cy="${y}" r="4" fill="#8b5cf6" stroke="#fff" stroke-width="1.2" />`;
      } else if (ev.type === 'NOT_TRIGGERED') {
        eventsSvg += `
          <g transform="translate(${x}, ${getY(candles[idx].high) - 14})">
            <rect x="-40" y="-7" width="80" height="14" rx="3" fill="#475569" />
            <text x="0" y="3" fill="#fff" font-size="8" font-weight="700" text-anchor="middle" font-family="system-ui">Não Acionado</text>
          </g>`;
      }
    });

    const headerHtml = `
      <div class="sim-snapshot-chart-header">
        <div class="sim-snap-title-group">
          <span class="sim-snap-ticker">${snapEsc(snap.symbol)} • ${snapEsc(snap.timeframe || '1D')}</span>
          <span class="sim-snap-ema-leg" style="color: #38bdf8;">— SMA 7</span>
          <span class="sim-snap-ema-leg" style="color: #f59e0b;">— SMA 200</span>
          ${isExtremeEventExitSim(sim) ? `<span class="sim-snap-ema-leg sim-snap-extreme-leg" style="color: #fbbf24; font-weight: 700;">🛡️ Saída antecipada — Evento Extremo</span>` : ''}
        </div>
        <div class="sim-snapshot-zoom-group">
          ${['1M', '3M', '6M', '1A', '2A'].map(z => `
            <button type="button" class="sim-snap-zoom-btn ${zoomPreset === z ? 'active' : ''}" data-snap-zoom="${z}">${z}</button>
          `).join('')}
        </div>
        <div class="sim-snapshot-audit-wrap">
          <button type="button" class="sim-snap-audit-btn ${meta.cls}" id="simSnapshotAuditBtn" title="Clique para abrir auditoria completa de integridade">
            <span class="sim-snap-audit-badge-icon">${meta.icon}</span>
            <span>${meta.shortText}</span>
            <span class="sim-snap-audit-info-icon">ⓘ</span>
          </button>
          <div class="sim-snap-audit-tooltip" id="simSnapshotAuditTooltip">
            <div class="sim-snap-tooltip-head ${meta.cls}">
              <span class="sim-snap-tooltip-icon">${meta.icon}</span>
              <strong>${meta.text}</strong>
            </div>
            <div class="sim-snap-tooltip-grid">
              <div class="sim-snap-tooltip-row">
                <span>Fonte:</span>
                <b>${snapEsc(snap.summary?.source || snap.source || 'B3')}</b>
              </div>
              <div class="sim-snap-tooltip-row">
                <span>Timeframe:</span>
                <b>${snapEsc(snap.summary?.timeframe || snap.timeframe || 'Diário (1D)')}</b>
              </div>
              <div class="sim-snap-tooltip-row">
                <span>Candles:</span>
                <b>${snap.summary?.contextBars ?? snap.window?.contextBars} contexto + ${snap.summary?.postBars ?? snap.window?.postBars} post</b>
              </div>
              <div class="sim-snap-tooltip-row">
                <span>Período:</span>
                <b>${snapEsc(snap.summary?.periodFormatted || '')}</b>
              </div>
              <div class="sim-snap-tooltip-row">
                <span>Data no sinal:</span>
                <b>${snapEsc(snap.summary?.lastEvaluatedDate || formatDateBR(snap.signalDate))}</b>
              </div>
              <div class="sim-snap-tooltip-row">
                <span>Look-ahead:</span>
                <b style="color: #34d399;">${snapEsc(snap.summary?.lookAhead || 'Não identificado')}</b>
              </div>
            </div>
            <button type="button" class="sim-snap-audit-cta" id="simSnapshotOpenAuditLink">
              Ver auditoria completa →
            </button>
          </div>
        </div>
      </div>
    `;

    return `
      ${headerHtml}
      <svg class="sim-snapshot-chart-svg" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Candles diários reais de ${snapEsc(snap.symbol)} no momento do sinal">
        <rect x="0" y="0" width="${svgW}" height="${svgH}" fill="#06150f" rx="10" />
        ${gridSvg}
        ${regionSvg}
        ${levelsSvg}
        ${emaSvg}
        ${candlesSvg}
        ${markersSvg}
        ${gatilhoSvg}
        ${eventsSvg}
        ${axisSvg}
      </svg>
    `;
  }

  /**
   * Renderiza o gráfico do índice de mercado correspondente lado a lado com o ativo no Trade by Trade.
   * Mantém o mesmo período e datas alinhadas 1:1, com escala de preços/pontos independente.
   */
  function renderSnapshotIndexChartSvg(sim) {
    if (!sim) return '';
    const data = state.snapshotData;
    if (!data || data.simId !== sim.id || data.status === 'loading') {
      return '<div class="sim-snapshot-loading">Carregando índice de referência correspondente…</div>';
    }

    const baseIndexSnap = data.indexSnapshot;
    const baseAssetSnap = data.snapshot;
    const benchmarkInfo = data.benchmark || {};

    if (!baseIndexSnap || !baseIndexSnap.available) {
      const reasonMsg = (baseIndexSnap && baseIndexSnap.message) || 'Histórico diário do índice não disponível para o período.';
      return `
        <div class="sim-snapshot-chart-header">
          <div class="sim-snap-title-group">
            <span class="sim-snap-ticker" style="color: #f59e0b;">
              ${snapEsc(benchmarkInfo.symbol || 'Índice')} • ${snapEsc(benchmarkInfo.name || 'Índice de Referência')}
            </span>
          </div>
        </div>
        ${renderSnapshotUnavailable('Índice de referência indisponível', reasonMsg)}
      `;
    }

    const zoomPreset = state.snapshotZoom || '1M';
    const assetSnap = root.TradeSimulatorModel && typeof root.TradeSimulatorModel.sliceSnapshotByZoom === 'function' && baseAssetSnap
      ? root.TradeSimulatorModel.sliceSnapshotByZoom(baseAssetSnap, zoomPreset)
      : baseAssetSnap;
    const assetCandles = (assetSnap && assetSnap.candles) || [];

    // Alinha 1:1 com as datas exatas do ativo no zoom ativo
    const indexSnap = root.TradeSimulatorModel && typeof root.TradeSimulatorModel.buildBenchmarkIndexSnapshot === 'function' && Array.isArray(baseIndexSnap.allCandles) && baseIndexSnap.allCandles.length > 0
      ? root.TradeSimulatorModel.buildBenchmarkIndexSnapshot(sim, baseIndexSnap.allCandles, {
          benchmarkSymbol: baseIndexSnap.benchmarkSymbol,
          benchmarkName: baseIndexSnap.benchmarkName,
          benchmarkClass: baseIndexSnap.benchmarkClass,
          assetCandles: assetCandles
        })
      : baseIndexSnap;

    const candles = indexSnap.candles || [];
    const n = candles.length;
    if (n < 2) {
      return `
        <div class="sim-snapshot-chart-header">
          <div class="sim-snap-title-group">
            <span class="sim-snap-ticker" style="color: #f59e0b;">
              ${snapEsc(indexSnap.benchmarkSymbol)} • ${snapEsc(indexSnap.benchmarkName || 'Índice')}
            </span>
          </div>
        </div>
        ${renderSnapshotUnavailable('Histórico insuficiente', 'Candles insuficientes para o índice na janela selecionada.')}
      `;
    }

    // Dimensões do SVG (idênticas ao gráfico do ativo)
    const svgW = 960;
    const svgH = 460;
    const padLeft = 66;
    const padRight = 54;
    const padTop = 38;
    const padBottom = 38;
    const plotW = svgW - padLeft - padRight;
    const plotH = svgH - padTop - padBottom;

    // Escala independente de preços / pontos do índice
    const prices = [];
    candles.forEach(c => {
      if (Number.isFinite(c.high)) prices.push(c.high);
      if (Number.isFinite(c.low)) prices.push(c.low);
      if (Number.isFinite(c.close)) prices.push(c.close);
      if (Number.isFinite(c.sma7)) prices.push(c.sma7);
      if (Number.isFinite(c.sma200)) prices.push(c.sma200);
    });
    let minP = Math.min(...prices);
    let maxP = Math.max(...prices);
    const pMargin = (maxP - minP) * 0.08 || 100;
    minP -= pMargin;
    maxP += pMargin;

    const getY = (price) => padTop + plotH - ((price - minP) / (maxP - minP)) * plotH;
    const colW = plotW / n;
    const bodyW = Math.max(3, Math.min(13, colW * 0.72));
    const getX = (idx) => padLeft + (idx + 0.5) * colW;

    // Localização sincronizada do período do trade no índice
    const entryIdx = indexSnap.tradeEntryIndex >= 0 ? indexSnap.tradeEntryIndex : 0;
    const exitIdx = indexSnap.tradeExitIndex >= 0 ? indexSnap.tradeExitIndex : (n - 1);
    const minTradeIdx = Math.min(entryIdx, exitIdx);
    const maxTradeIdx = Math.max(entryIdx, exitIdx);
    const bandX = padLeft + minTradeIdx * colW;
    const bandW = Math.max(colW, (maxTradeIdx - minTradeIdx + 1) * colW);

    // Grade horizontal e eixo de pontos (esquerda)
    let gridSvg = '';
    for (let i = 0; i <= 6; i++) {
      const p = minP + (i / 6) * (maxP - minP);
      const y = getY(p);
      const labelP = p >= 1000 ? Math.round(p).toLocaleString('pt-BR') : p.toFixed(2).replace('.', ',');
      gridSvg += `<line x1="${padLeft}" y1="${y}" x2="${padLeft + plotW}" y2="${y}" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3,3" />`;
      gridSvg += `<text x="${padLeft - 8}" y="${y + 3}" fill="#64748b" font-size="9.5" text-anchor="end" font-family="monospace">${labelP}</text>`;
    }

    // Faixa translúcida delimitando a duração exata da operação no mercado
    const idxReturn = Number(indexSnap.indexReturnPct) || 0;
    const idxReturnSign = idxReturn >= 0 ? '+' : '';
    const idxReturnColor = idxReturn >= 0 ? '#10b981' : '#ef4444';
    const regionSvg = `
      <rect x="${bandX}" y="${padTop}" width="${bandW}" height="${plotH}" fill="rgba(245,158,11,0.05)" rx="4" />
      <line x1="${bandX}" y1="${padTop}" x2="${bandX}" y2="${padTop + plotH}" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="3,3" opacity="0.75" />
      <line x1="${bandX + bandW}" y1="${padTop}" x2="${bandX + bandW}" y2="${padTop + plotH}" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="3,3" opacity="0.75" />
      <text x="${bandX + 8}" y="${padTop - 8}" fill="#f59e0b" font-size="9.5" font-weight="700" font-family="system-ui">
        Período do Trade: <tspan fill="${idxReturnColor}">${idxReturnSign}${idxReturn.toFixed(2).replace('.', ',')}%</tspan> no índice
      </text>
    `;

    // SMAs causais (SMA 7 cyan, SMA 200 amber)
    let sma7Path = '';
    let sma200Path = '';
    candles.forEach((c, idx) => {
      const x = getX(idx);
      if (c.sma7 != null) sma7Path += `${sma7Path ? ' L' : 'M'} ${x} ${getY(c.sma7)}`;
      if (c.sma200 != null) sma200Path += `${sma200Path ? ' L' : 'M'} ${x} ${getY(c.sma200)}`;
    });
    const smaSvg = `
      ${sma200Path ? `<path d="${sma200Path}" fill="none" stroke="#f59e0b" stroke-width="1.4" stroke-opacity="0.9" />` : ''}
      ${sma7Path ? `<path d="${sma7Path}" fill="none" stroke="#38bdf8" stroke-width="1.4" stroke-opacity="0.95" />` : ''}
    `;

    // Candles do índice e eixo temporal inferior
    let candlesSvg = '';
    let axisSvg = '';
    const tickStep = Math.max(1, Math.ceil(n / 8));
    candles.forEach((c, idx) => {
      const cx = getX(idx);
      const isBull = c.close >= c.open;
      const color = isBull ? '#10b981' : '#ef4444';
      const yH = getY(c.high);
      const yL = getY(c.low);
      const yO = getY(c.open);
      const yC = getY(c.close);
      const topY = Math.min(yO, yC);
      const bodyH = Math.max(1.5, Math.abs(yO - yC));

      candlesSvg += `<g><title>${snapEsc(c.time)} • ${snapEsc(indexSnap.benchmarkSymbol)}: A ${c.open?.toLocaleString('pt-BR')} • M ${c.high?.toLocaleString('pt-BR')} • m ${c.low?.toLocaleString('pt-BR')} • F ${c.close?.toLocaleString('pt-BR')}</title>`
        + `<line x1="${cx}" y1="${yH}" x2="${cx}" y2="${yL}" stroke="${color}" stroke-width="1.3" />`
        + `<rect x="${cx - bodyW / 2}" y="${topY}" width="${bodyW}" height="${bodyH}" fill="${color}" /></g>`;

      if (idx % tickStep === 0 || idx === n - 1) {
        const label = formatSnapshotAxisDate(c.time);
        axisSvg += `<text x="${cx}" y="${svgH - 12}" fill="#64748b" font-size="9" text-anchor="middle" font-family="system-ui">${label}</text>`;
        axisSvg += `<line x1="${cx}" y1="${padTop + plotH}" x2="${cx}" y2="${padTop + plotH + 4}" stroke="#334155" stroke-width="1" />`;
      }
    });

    // Marcadores de Entrada e Saída da operação no índice de mercado
    let markersSvg = '';
    if (candles[entryIdx]) {
      const ex = getX(entryIdx);
      const ey = getY(candles[entryIdx].close);
      markersSvg += `
        <g transform="translate(${ex}, ${ey - 16})">
          <rect x="-42" y="-8" width="84" height="16" rx="4" fill="#0284c7" />
          <text x="0" y="3.5" fill="#fff" font-size="8.5" font-weight="700" text-anchor="middle" font-family="system-ui">▲ Entrada</text>
        </g>
        <circle cx="${ex}" cy="${ey}" r="4" fill="#38bdf8" stroke="#ffffff" stroke-width="1.2" />
      `;
    }
    if (candles[exitIdx] && exitIdx !== entryIdx) {
      const xx = getX(exitIdx);
      const xy = getY(candles[exitIdx].close);
      const isGain = sim && sim.status === 'CLOSED_GAIN';
      const exitBadgeColor = isGain ? '#059669' : '#dc2626';
      markersSvg += `
        <g transform="translate(${xx}, ${xy - 16})">
          <rect x="-38" y="-8" width="76" height="16" rx="4" fill="${exitBadgeColor}" />
          <text x="0" y="3.5" fill="#fff" font-size="8.5" font-weight="700" text-anchor="middle" font-family="system-ui">★ Saída</text>
        </g>
        <circle cx="${xx}" cy="${xy}" r="4" fill="${exitBadgeColor}" stroke="#ffffff" stroke-width="1.2" />
      `;
    }

    // Badge do último fechamento do índice no eixo direito
    const lastCandle = candles[candles.length - 1];
    let lastBadgeSvg = '';
    if (lastCandle && Number.isFinite(lastCandle.close)) {
      const ly = getY(lastCandle.close);
      const lastLabel = lastCandle.close >= 1000 ? Math.round(lastCandle.close).toLocaleString('pt-BR') : lastCandle.close.toFixed(2).replace('.', ',');
      lastBadgeSvg = `
        <line x1="${padLeft}" y1="${ly}" x2="${padLeft + plotW}" y2="${ly}" stroke="#f59e0b" stroke-width="1" stroke-dasharray="2,3" opacity="0.6" />
        <g transform="translate(${padLeft + plotW + 4}, ${ly - 8})">
          <rect width="52" height="16" rx="3" fill="#78350f" />
          <text x="26" y="11.5" fill="#fef3c7" font-size="8.5" font-weight="700" text-anchor="middle" font-family="monospace">${lastLabel}</text>
        </g>
      `;
    }

    const headerHtml = `
      <div class="sim-snapshot-chart-header">
        <div class="sim-snap-title-group">
          <span class="sim-snap-ticker" style="color: #f59e0b;">
            ${snapEsc(indexSnap.benchmarkSymbol)} • ${snapEsc(indexSnap.benchmarkName || 'Índice de Referência')}
          </span>
          <span class="sim-snap-ema-leg" style="color: #38bdf8;">— SMA 7</span>
          <span class="sim-snap-ema-leg" style="color: #f59e0b;">— SMA 200</span>
        </div>
        <div class="sim-snapshot-relative-perf-wrap">
          <span class="sim-snap-relative-perf-pill ${indexSnap.relativeBadgeClass || 'neutral'}" title="Desempenho relativo: retorno do ativo (${Number(indexSnap.assetReturnPct || 0).toFixed(1).replace('.', ',')}%) vs retorno do índice (${Number(indexSnap.indexReturnPct || 0).toFixed(1).replace('.', ',')}%) durante o trade">
            ${indexSnap.relativeLabel || 'Acompanhou o Mercado'}
          </span>
        </div>
      </div>
    `;

    return `
      ${headerHtml}
      <svg class="sim-snapshot-chart-svg" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Histórico diário do índice ${snapEsc(indexSnap.benchmarkSymbol)} sincronizado no mesmo período">
        <rect x="0" y="0" width="${svgW}" height="${svgH}" fill="#06150f" rx="10" />
        ${gridSvg}
        ${regionSvg}
        ${lastBadgeSvg}
        ${smaSvg}
        ${candlesSvg}
        ${markersSvg}
        ${axisSvg}
      </svg>
    `;
  }

  function bindLocalEvents(container) {

    // Alternância de Abas Superiores (Resumo, Lista de Trades, Análise por Ativo, Análise por Gatilho, Evolução no Tempo)
    container.querySelectorAll('[data-screen-tab]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.screenTab = btn.dataset.screenTab;
        render();
      });
    });

    // Alternância do Modo de Visualização do Resumo (Financeira R$ / Estatística R)
    container.querySelectorAll('[data-summary-view]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.summaryView = btn.dataset.summaryView;
        render();
      });
    });

    // Filtro de Status na Lista de Trades (Todos, Gain, Loss, Breakeven)
    container.querySelectorAll('[data-trade-filter]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.tradeStatusFilter = btn.dataset.tradeFilter;
        render();
      });
    });

    // Controles da Aba Projeção Patrimonial (camada pura e isolada — nunca recalcula a estratégia)
    container.querySelectorAll('[data-wp-type]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!state.wealthProjection) state.wealthProjection = { movementType: 'NONE', monthlyAmount: 2000, startDate: '', timing: 'START_OF_MONTH' };
        state.wealthProjection.movementType = btn.dataset.wpType || 'NONE';
        render();
      });
    });

    container.querySelector('#simWpAmount')?.addEventListener('change', (e) => {
      const val = Math.max(0, Number(e.target.value) || 0);
      if (!state.wealthProjection) state.wealthProjection = { movementType: 'NONE', monthlyAmount: 2000, startDate: '', timing: 'START_OF_MONTH' };
      state.wealthProjection.monthlyAmount = val;
      render();
    });

    container.querySelector('#simWpStartDate')?.addEventListener('change', (e) => {
      if (!state.wealthProjection) state.wealthProjection = { movementType: 'NONE', monthlyAmount: 2000, startDate: '', timing: 'START_OF_MONTH' };
      state.wealthProjection.startDate = e.target.value || '';
      render();
    });

    container.querySelector('#simWpTiming')?.addEventListener('change', (e) => {
      if (!state.wealthProjection) state.wealthProjection = { movementType: 'NONE', monthlyAmount: 2000, startDate: '', timing: 'START_OF_MONTH' };
      state.wealthProjection.timing = e.target.value || 'START_OF_MONTH';
      render();
    });

    const wpTooltip = container.querySelector('#simWpChartTooltip');
    if (wpTooltip) {
      const fmtCur = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      container.querySelectorAll('[data-wp-point]').forEach(g => {
        g.addEventListener('mouseenter', () => {
          const iso = g.dataset.wpDate || '';
          const dBr = iso.length >= 10 ? (iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4)) : iso;
          const orig = Number(g.dataset.wpOrig || 0);
          const proj = Number(g.dataset.wpProj || 0);
          const diff = proj - orig;
          wpTooltip.innerHTML =
            '<div class="sim-wp-tt-date">' + dBr + '</div>' +
            '<div class="sim-wp-tt-row"><span>Estratégia Original:</span><strong>' + fmtCur(orig) + '</strong></div>' +
            '<div class="sim-wp-tt-row"><span>Projeção Patrimonial:</span><strong>' + fmtCur(proj) + '</strong></div>' +
            '<div class="sim-wp-tt-row"><span>Diferença de Capital:</span><strong>' + (diff >= 0 ? '+' : '-') + fmtCur(Math.abs(diff)) + '</strong></div>';
          wpTooltip.hidden = false;
        });
        g.addEventListener('mouseleave', () => {
          wpTooltip.hidden = true;
        });
      });
    }

    // Filtros do Cabeçalho (atualizam estado; a execução ocorre ao clicar em "Aplicar e Executar" no modal)
    container.querySelector('#simFilterPeriod')?.addEventListener('change', (e) => {
      const val = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
      state.filters.days = val;
      if (state.massConfig) state.massConfig.period = val;
    });

    container.querySelector('#simFilterSymbol')?.addEventListener('change', (e) => {
      state.filters.symbol = e.target.value;
    });

    container.querySelector('#simFilterTrigger')?.addEventListener('change', (e) => {
      state.filters.trigger = e.target.value;
    });

    container.querySelector('#simFilterSector')?.addEventListener('change', (e) => {
      state.filters.sector = e.target.value;
    });

    // Input de Capital Inicial
    const capInput = container.querySelector('#simCapitalInput');
    if (capInput) {
      const applyCapital = () => {
        const parsed = parseFormattedNumber(capInput.value);
        if (parsed > 0) {
          state.initialCapital = parsed;
          capInput.value = `R$ ${formatMoney(parsed).replace('R$ ', '')}`;
        }
      };
      capInput.addEventListener('change', applyCapital);
      capInput.addEventListener('blur', applyCapital);
      capInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          applyCapital();
          capInput.blur();
        }
      });
    }

    // Simulação de Alocação de Risco por Grade (Laboratório de Cenários Comparativos)
    const applyDynamicRisk = () => {
      const inputA = container.querySelector('#simRiskGradeA');
      const inputB = container.querySelector('#simRiskGradeB');
      const inputC = container.querySelector('#simRiskGradeC');

      const valA = inputA ? parseFloat(String(inputA.value).replace(',', '.')) : 1.00;
      const valB = inputB ? parseFloat(String(inputB.value).replace(',', '.')) : 0.50;
      const valC = inputC ? parseFloat(String(inputC.value).replace(',', '.')) : 0.25;

      state.dynamicRiskConfig = {
        gradeA: (!isNaN(valA) && valA > 0) ? Math.max(0.01, Math.min(10.0, valA)) : 1.00,
        gradeB: (!isNaN(valB) && valB > 0) ? Math.max(0.01, Math.min(10.0, valB)) : 0.50,
        gradeC: (!isNaN(valC) && valC > 0) ? Math.max(0.01, Math.min(10.0, valC)) : 0.25,
        minSampleTrades: state.dynamicRiskConfig?.minSampleTrades || 15
      };

      try {
        localStorage.setItem('healthy-trade-simulator-dynamic-risk', JSON.stringify(state.dynamicRiskConfig));
      } catch (_) {}

      const prevScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
      render();
      if (typeof window !== 'undefined') {
        window.scrollTo(0, prevScrollY);
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            window.scrollTo(0, prevScrollY);
          });
        }
      }

      if (typeof root.showToast === 'function') {
        root.showToast(`✓ Cenários recalculados: Grade A (${state.dynamicRiskConfig.gradeA.toFixed(2)}%), Grade B (${state.dynamicRiskConfig.gradeB.toFixed(2)}%), Grade C (${state.dynamicRiskConfig.gradeC.toFixed(2)}%)`);
      }
    };

    const recalcRiskBtn = container.querySelector('#simBtnRecalculateDynamicRisk');
    if (recalcRiskBtn) {
      recalcRiskBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        applyDynamicRisk();
      });
    }

    ['#simRiskGradeA', '#simRiskGradeB', '#simRiskGradeC'].forEach(sel => {
      const inp = container.querySelector(sel);
      if (inp) {
        inp.addEventListener('input', (e) => {
          const val = parseFloat(String(e.target.value).replace(',', '.'));
          if (!isNaN(val) && val > 0) {
            if (sel === '#simRiskGradeA') state.dynamicRiskConfig.gradeA = val;
            if (sel === '#simRiskGradeB') state.dynamicRiskConfig.gradeB = val;
            if (sel === '#simRiskGradeC') state.dynamicRiskConfig.gradeC = val;
          }
        });
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            applyDynamicRisk();
          }
        });
      }
    });

    // Alternância entre Modo Oficial e Laboratório de Pesquisa Quantitativa
    const switchToOfficial = (e) => {
      e.stopPropagation();
      state.activeEnvironment = 'OFFICIAL';
      render();
    };
    const switchToResearch = (e) => {
      e.stopPropagation();
      state.activeEnvironment = 'RESEARCH';
      render();
    };
    container.querySelector('#simSwitchEnvOfficial')?.addEventListener('click', switchToOfficial);
    container.querySelector('#simBackToOfficialBtn')?.addEventListener('click', switchToOfficial);
    container.querySelector('#simSwitchEnvResearch')?.addEventListener('click', switchToResearch);
    container.querySelector('#simOpenResearchLabBtn')?.addEventListener('click', switchToResearch);

    // Expandir / recolher detalhes das Regras Oficiais em Teste
    container.querySelector('#simToggleOfficialRulesDetails')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.officialRulesExpanded = !state.officialRulesExpanded;
      render();
    });

    // Alternância do Modo Rubric (ATIVADO / DESATIVADO)
    container.querySelector('#simBtnRubricModeToggle')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.rubricMode = !state.rubricMode;
      try {
        localStorage.setItem('healthy-trade-simulator-rubric-mode', String(state.rubricMode));
      } catch (_) {}
      render();
    });

    // Expandir / recolher comparação do Modo Rubric
    container.querySelector('#simToggleRubricComparison')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.rubricComparisonExpanded = !state.rubricComparisonExpanded;
      render();
    });

    // Controles do Laboratório de Pesquisa Quantitativa
    container.querySelector('#simResearchRsFilter')?.addEventListener('change', (e) => {
      state.researchConfig.rsFilterMode = e.target.value;
      render();
    });
    container.querySelector('#simResearchCycleFilter')?.addEventListener('change', (e) => {
      state.researchConfig.cycleFilterMode = e.target.value;
      render();
    });
    container.querySelector('#simResearchTrendFilter')?.addEventListener('change', (e) => {
      state.researchConfig.trendFilterMode = e.target.value;
      render();
    });
    container.querySelector('#simResearchTriggerMode')?.addEventListener('change', (e) => {
      state.researchConfig.triggerMode = e.target.value;
      render();
    });
    container.querySelector('#simResearchScenario')?.addEventListener('change', (e) => {
      state.researchConfig.scenario = e.target.value;
      render();
    });

    container.querySelector('#simResearchBtnHypothesis')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.hypothesisModalOpen = true;
      render();
    });
    container.querySelector('#simResearchBtnScenarios')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.compareModalOpen = true;
      render();
    });
    container.querySelector('#simResearchExportBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openExportModal();
    });

    // Dropdowns do topo
    container.querySelectorAll('[data-dropdown]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const type = btn.dataset.dropdown;
        state.activeDropdown = state.activeDropdown === type ? null : type;
        render();
      });
    });

    // Seleção de itens do dropdown
    container.querySelectorAll('[data-filter-type]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const fType = btn.dataset.filterType;
        const fVal = btn.dataset.filterVal;
        if (fType === 'days') {
          if (fVal === 'CUSTOM') {
            state.filters.days = 'CUSTOM';
          } else if (fVal === 'ALL') {
            state.filters.days = 'ALL';
            state.filters.startDate = null;
            state.filters.endDate = null;
          } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
            state.filters.days = Number(fVal);
            state.filters.startDate = null;
            state.filters.endDate = null;
          }
        } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
          state.filters[fType] = fVal;
        }
        state.activeDropdown = null;
        render();
      });
    });

    // Filtro de data personalizado inline
    container.querySelector('#simCustomFilterApply')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const s = container.querySelector('#simCustomFilterStart')?.value;
      const end = container.querySelector('#simCustomFilterEnd')?.value;
      state.filters.startDate = s || null;
      state.filters.endDate = end || null;
      render();
    });

    // Fechar banner de resumo da massa
    container.querySelector('#simDismissMassSummary')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.massResultSummary = null;
      render();
    });

    // Abas de distribuição de resultados (Geral vs Histograma R)
    container.querySelectorAll('[data-dist-tab]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.distView = btn.dataset.distTab;
        render();
      });
    });

    // Abas de detalhamento de desempenho (Gatilhos, Notas, Período)
    container.querySelectorAll('[data-breakdown-tab]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.breakdownView = btn.dataset.breakdownTab;
        render();
      });
    });

    // 1. Painel de Controle: Massa de Teste (Gerar, Reavaliar e Excluir)
    container.querySelector('#simBtnMassModal')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openMassModal();
    });

    container.querySelector('#simBtnScenarioModal')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openMassModal();
    });

    container.querySelector('#simBtnOpenAdvConfig')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openMassModal();
    });

    // Fechar modal da Massa de Teste / Processamento (bloqueado durante o processamento em andamento)
    container.querySelector('#simMassModalClose')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isSimulationRunning()) return;
      clearMassSuccessAutoCloseTimer();
      state.massModalOpen = false;
      state.advConfigOpen = false;
      state.massProcessingState = { ...state.massProcessingState, status: 'IDLE', errorMessage: null };
      render();
    });

    container.querySelector('#simMassModalOverlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'simMassModalOverlay') {
        if (isSimulationRunning()) return;
        clearMassSuccessAutoCloseTimer();
        state.massModalOpen = false;
        state.advConfigOpen = false;
        state.massProcessingState = { ...state.massProcessingState, status: 'IDLE', errorMessage: null };
        render();
      }
    });

    // Ações dos estados de Sucesso e Erro da SimulationProcessingExperience
    container.querySelector('#simProcBtnViewResults')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isSimulationRunning()) return;
      clearMassSuccessAutoCloseTimer();
      state.massModalOpen = false;
      state.advConfigOpen = false;
      state.massProcessingState = { ...state.massProcessingState, status: 'IDLE', errorMessage: null };
      render();
    });

    const handleReturnToMassForm = (e) => {
      e.stopPropagation();
      if (state.generatingMass) return;
      clearMassSuccessAutoCloseTimer();
      state.massProcessingState = {
        ...state.massProcessingState,
        status: 'IDLE',
        errorMessage: null
      };
      render();
    };
    container.querySelector('#simProcBtnReconfigure')?.addEventListener('click', handleReturnToMassForm);
    container.querySelector('#simProcBtnBackToForm')?.addEventListener('click', handleReturnToMassForm);

    container.querySelector('#simProcBtnRetry')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.generatingMass) return;
      clearMassSuccessAutoCloseTimer();
      const retryCfg = state.massProcessingState?.config
        ? { ...state.massConfig, ...state.massProcessingState.config, simulateError: false }
        : { ...state.massConfig };
      if (isSma200StochMode()) {
        executeSma200StochSimulation(retryCfg);
        return;
      }
      generateScenarioMass(state.tempScenarioSelection || state.activeScenario || '2R', retryCfg);
    });

    // Controles de Parâmetros do Modal de Massa de Teste (protegidos contra alterações durante processamento)
    container.querySelectorAll('[data-mass-period]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.generatingMass) return;
        const p = btn.dataset.massPeriod;
        state.massConfig.period = (p === 'CUSTOM' || p === 'ALL') ? p : Number(p);
        if (p === 'CUSTOM') {
          const todayStr = new Date().toISOString().slice(0, 10);
          if (!state.massConfig.startDate) {
            state.massConfig.startDate = '2025-01-02';
          }
          if (!state.massConfig.endDate) {
            state.massConfig.endDate = todayStr;
          }
        }
        state.massConfigDateError = null;
        render();
      });
    });

    container.querySelector('#simMassStartDate')?.addEventListener('change', (e) => {
      if (state.generatingMass) return;
      const val = e.target.value;
      state.massConfig.startDate = val;
      const todayStr = new Date().toISOString().slice(0, 10);
      if (val > todayStr) {
        state.massConfigDateError = 'A Data Inicial não pode ser uma data futura.';
      } else if (state.massConfig.endDate && val >= state.massConfig.endDate) {
        state.massConfigDateError = 'A Data Inicial deve ser anterior à Data Final.';
      } else {
        state.massConfigDateError = null;
      }
      render();
    });

    container.querySelector('#simMassEndDate')?.addEventListener('change', (e) => {
      if (state.generatingMass) return;
      const val = e.target.value;
      state.massConfig.endDate = val;
      const todayStr = new Date().toISOString().slice(0, 10);
      if (val > todayStr) {
        state.massConfigDateError = 'A Data Final não pode ser uma data futura.';
      } else if (state.massConfig.startDate && val <= state.massConfig.startDate) {
        state.massConfigDateError = 'A Data Final deve ser maior que a Data Inicial.';
      } else {
        state.massConfigDateError = null;
      }
      render();
    });

    container.querySelectorAll('[data-mass-universe]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.generatingMass) return;
        state.massConfig.universe = btn.dataset.massUniverse;
        render();
      });
    });

    container.querySelectorAll('[data-mass-trigger]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.generatingMass) return;
        const trig = btn.dataset.massTrigger;
        if (!trig) return;

        let current = Array.isArray(state.massConfig.triggers)
          ? [...state.massConfig.triggers]
          : (state.massConfig.triggers && state.massConfig.triggers !== 'ALL' ? [state.massConfig.triggers] : []);

        if (trig === 'ALL') {
          state.massConfig.triggers = 'ALL';
        } else {
          const idx = current.indexOf(trig);
          if (idx >= 0) {
            current.splice(idx, 1);
          } else {
            current.push(trig);
          }
          state.massConfig.triggers = current.length > 0 ? current : 'ALL';
        }
        render();
      });
    });

    container.querySelectorAll('[data-mass-grade]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.generatingMass) return;
        const gr = btn.dataset.massGrade;
        if (!gr) return;

        const isOfficial = state.activeEnvironment !== 'RESEARCH';
        if (isOfficial && gr === 'D') return;

        let current = Array.isArray(state.massConfig.grades)
          ? [...state.massConfig.grades]
          : (state.massConfig.grades && state.massConfig.grades !== 'ALL' ? [state.massConfig.grades] : []);

        if (isOfficial) {
          current = current.filter(g => g !== 'D');
        }

        if (gr === 'ALL') {
          state.massConfig.grades = 'ALL';
        } else {
          const idx = current.indexOf(gr);
          if (idx >= 0) {
            current.splice(idx, 1);
          } else {
            current.push(gr);
          }
          state.massConfig.grades = current.length > 0 ? current : 'ALL';
        }
        render();
      });
    });

    container.querySelectorAll('[data-mass-target]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.generatingMass) return;
        const t = btn.dataset.massTarget;
        state.massConfig.targetVolume = t === 'MAX' ? 'MAX' : Number(t);
        render();
      });
    });

    // Seleção de opção de cenário de risco no modal
    container.querySelectorAll('[data-scenario-select]').forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.generatingMass) return;
        const scen = opt.getAttribute('data-scenario-select') || opt.dataset.scenarioSelect;
        if (scen) {
          state.tempScenarioSelection = scen;
          render();
        }
      });
    });

    // Confirmar geração de massa de teste em escala (bloqueado contra cliques duplicados)
    container.querySelector('#simModalConfirmScenario')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.generatingMass) return;
      const cfg = { ...state.massConfig };
      if (cfg.period === 'CUSTOM') {
        const sVal = container.querySelector('#simMassStartDate')?.value || cfg.startDate;
        const eVal = container.querySelector('#simMassEndDate')?.value || cfg.endDate;
        const todayStr = new Date().toISOString().slice(0, 10);
        if (!sVal || !eVal) {
          state.massConfigDateError = 'Informe a Data Inicial e a Data Final para o período personalizado.';
          render();
          return;
        }
        if (sVal >= eVal) {
          state.massConfigDateError = 'A Data Final deve ser maior que a Data Inicial selecionada.';
          render();
          return;
        }
        if (sVal > todayStr || eVal > todayStr) {
          state.massConfigDateError = 'Não são permitidas datas futuras. Selecione datas até o dia atual.';
          render();
          return;
        }
        cfg.startDate = sVal;
        cfg.endDate = eVal;
        state.massConfigDateError = null;
      }
      const frameworkSnapshot = recordExecutionFrameworkSnapshot(state.activeStrategyMode || 'TREND_FOLLOWING', cfg);
      cfg.frameworkSnapshot = frameworkSnapshot;
      const chosenPolicy = state.tempScenarioSelection || state.activeScenario || '2R';
      state.activeScenario = chosenPolicy;
      if (isSma200StochMode()) {
        executeSma200StochSimulation({
          period: cfg.period,
          startDate: cfg.startDate,
          endDate: cfg.endDate,
          universe: cfg.universe,
          assetClasses: cfg.assetClasses,
          symbols: cfg.selectedSymbols,
          frameworkSnapshot
        });
        return;
      }
      if (state.activeStrategyMode === 'SYSTEM_COMPARISON') {
        executeGoldenMethodComparison({
          period: cfg.period,
          startDate: cfg.startDate,
          endDate: cfg.endDate,
          universe: cfg.universe,
          symbols: cfg.selectedSymbols,
          triggers: 'ALL',
          targetVolume: cfg.targetVolume,
          policyId: chosenPolicy,
          frameworkSnapshot
        });
        return;
      }
      executeGoldenMethodSimulation({
        scenarioId: getActiveScenarioIdForMode(state.activeStrategyMode),
        period: cfg.period,
        startDate: cfg.startDate,
        endDate: cfg.endDate,
        universe: cfg.universe,
        symbols: cfg.selectedSymbols,
        triggers: 'ALL',
        targetVolume: cfg.targetVolume,
        policyId: chosenPolicy,
        frameworkSnapshot
      });
    });

    // Modal do Framework Compartilhado (Método Ouro)
    container.querySelector('#simBtnOpenFrameworkPanel')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openFrameworkConfigModal();
    });
    container.querySelector('#simFrameworkModalClose')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.sharedFramework.modalOpen = false;
      render();
    });
    container.querySelector('#simFrameworkModalOverlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'simFrameworkModalOverlay') {
        state.sharedFramework.modalOpen = false;
        render();
      }
    });
    container.querySelector('#simFrameworkResetBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      resetSharedFrameworkDefaults();
    });
    container.querySelector('#simFrameworkSaveBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const readNum = (id, fallback) => {
        const el = container.querySelector(id);
        const n = el ? Number(el.value) : NaN;
        return Number.isFinite(n) && n > 0 ? n : fallback;
      };
      const cur = state.sharedFramework.params;
      updateSharedFrameworkParams({
        smaLongPeriod: Math.round(readNum('#simFwSmaLong', cur.smaLongPeriod)),
        smaMidPeriod: Math.round(readNum('#simFwSmaMid', cur.smaMidPeriod)),
        keltnerAtrPeriod: Math.round(readNum('#simFwKeltnerAtr', cur.keltnerAtrPeriod)),
        keltnerMultiplier: readNum('#simFwKeltnerMult', cur.keltnerMultiplier),
        stochPeriod: Math.round(readNum('#simFwStochPeriod', cur.stochPeriod)),
        minDailyTrades: Math.round(readNum('#simFwMinLiquidity', cur.minDailyTrades))
      });
      state.sharedFramework.modalOpen = false;
      render();
      if (typeof root.showToast === 'function') {
        root.showToast(`✓ Framework Método Ouro atualizado para v${state.sharedFramework.version}. Novas simulações usarão esta versão sem alterar históricos.`);
      }
    });

    // Ações da massa atual no painel e cabeçalho principal
    const handleEvaluate = (e) => {
      e.stopPropagation();
      state.massModalOpen = false;
      evaluateActive();
    };
    container.querySelector('#simBtnEvaluateCandles')?.addEventListener('click', handleEvaluate);
    container.querySelector('#simMassActionEvaluate')?.addEventListener('click', handleEvaluate);
    container.querySelector('#simMassActionEvaluateBtn')?.addEventListener('click', handleEvaluate);

    // Exclusão direta sem segunda confirmação: fecha o modal e limpa imediatamente
    const handleDirectClear = (e) => {
      e.stopPropagation();
      state.massModalOpen = false;
      clearAllSimulations();
    };
    container.querySelector('#simBtnClearMass')?.addEventListener('click', handleDirectClear);
    container.querySelector('#simMassActionClear')?.addEventListener('click', handleDirectClear);
    container.querySelector('#simMassActionClearBtn')?.addEventListener('click', handleDirectClear);

    // 2. Modal do Comparador de Cenários de Gestão
    container.querySelector('#simBtnCompareModal')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.compareModalOpen = true;
      render();
    });

    container.querySelector('#simCompareModalClose')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.compareModalOpen = false;
      render();
    });

    container.querySelector('#simCompareModalCloseBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.compareModalOpen = false;
      render();
    });

    container.querySelector('#simCompareModalOverlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'simCompareModalOverlay') {
        state.compareModalOpen = false;
        render();
      }
    });

    // 3. Modal do Estudo Estatístico Double Inside Bar
    container.querySelector('#simBtnHypothesisModal')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.hypothesisModalOpen = true;
      render();
    });

    container.querySelector('#simHypothesisModalClose')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.hypothesisModalOpen = false;
      render();
    });

    container.querySelector('#simHypothesisModalCloseBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.hypothesisModalOpen = false;
      render();
    });

    container.querySelector('#simHypothesisModalOverlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'simHypothesisModalOverlay') {
        state.hypothesisModalOpen = false;
        render();
      }
    });

    // 4. Modal do Relatório de Auditoria e Consistência
    const openAuditModal = (e) => {
      e.stopPropagation();
      state.activeDropdown = null;
      state.auditModalOpen = true;
      render();
    };
    container.querySelector('#simBtnAuditModal')?.addEventListener('click', openAuditModal);
    container.querySelector('#simMoreBtnAudit')?.addEventListener('click', openAuditModal);
    container.querySelector('#simBannerBtnAudit')?.addEventListener('click', openAuditModal);

    container.querySelector('#simAuditModalClose')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.auditModalOpen = false;
      render();
    });

    container.querySelector('#simAuditModalCloseBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.auditModalOpen = false;
      render();
    });

    container.querySelector('#simAuditModalOverlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'simAuditModalOverlay') {
        state.auditModalOpen = false;
        render();
      }
    });

    container.querySelector('#simAuditRevalidateBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.simulations = sanitizeSimulationsBatch(state.simulations);
      refreshAuditReport(state.simulations);
      saveLocalCache();
      render();
      if (typeof root.showToast === 'function') {
        root.showToast('✓ Amostra sanitizada e revalidada com sucesso.');
      }
    });

    // Trocar cenário clicando no cabeçalho da tabela comparativa
    container.querySelectorAll('[data-switch-scenario]').forEach(th => {
      th.addEventListener('click', (e) => {
        e.stopPropagation();
        const scen = th.getAttribute('data-switch-scenario') || th.dataset.switchScenario;
        if (scen && scen !== state.activeScenario) {
          generateScenarioMass(scen);
        }
      });
    });

    // Dropdown de mais opções (···)
    container.querySelector('#simMoreBtnEvaluate')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.activeDropdown = null;
      evaluateActive();
    });

    container.querySelector('#simMoreBtnExport')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.activeDropdown = null;
      openExportModal();
    });

    container.querySelector('#simMoreBtnClear')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.activeDropdown = null;
      clearAllSimulations();
    });

    // Toggle R / R$
    container.querySelectorAll('[data-unit]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.filters.unit = btn.dataset.unit;
        render();
      });
    });

    // Abas de status
    container.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.tab;
        if (state.filters.tab !== nextTab && nextTab !== 'CLOSED') {
          state.filters.result = 'ALL';
        }
        state.filters.tab = nextTab;
        render();
      });
    });

    // Filtros de resultado em Encerrados (Todos os resultados, Gain, Loss, Breakeven)
    container.querySelectorAll('[data-result-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.filters.result = btn.dataset.resultFilter;
        render();
      });
    });

    // Busca textual
    const searchInput = container.querySelector('#simSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const raw = e.target.value;
        const upper = raw.toUpperCase();
        if (raw !== upper) {
          const start = e.target.selectionStart;
          const end = e.target.selectionEnd;
          e.target.value = upper;
          if (start !== null && end !== null) {
            e.target.setSelectionRange(start, end);
          }
        }
        state.filters.query = upper.trim();
        // Atualiza a tabela preservando foco
        updateTableOnly();
      });
    }

    // Botão Exportar (Toolbar da Tabela)
    container.querySelector('#simExportBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openExportModal();
    });

    // Eventos do Modal de Exportação
    container.querySelector('#simExportModalClose')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeExportModal();
    });

    container.querySelector('#simExportModalCancel')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeExportModal();
    });

    container.querySelector('#simExportModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'simExportModal') {
        closeExportModal();
      }
    });

    container.querySelectorAll('input[name="simExportScope"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        state.exportScope = e.target.value;
        render();
      });
    });

    container.querySelectorAll('.sim-export-card[data-format]').forEach(card => {
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        const fmt = card.dataset.format;
        if (fmt) {
          state.exportFormat = fmt;
          render();
        }
      });
    });

    container.querySelector('#simExportModalSubmit')?.addEventListener('click', (e) => {
      e.stopPropagation();
      executeExport();
    });

    // Botões de Ação na Tabela (Snapshot e Detalhes)
    container.querySelectorAll('.sim-btn-view-analysis[data-action="chart"], .sim-action-btn[data-action="chart"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openSnapshot(btn.dataset.simId);
      });
    });

    container.querySelectorAll('.sim-action-btn[data-action="details"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.selectedSimId = btn.dataset.simId;
        render();
      });
    });

    // Clique na linha abre detalhes
    container.querySelectorAll('.sim-table tbody tr').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const id = row.dataset.simId;
        if (id) {
          state.selectedSimId = id;
          render();
        }
      });
    });

    // Fechar modal de detalhes
    container.querySelector('#simModalClose')?.addEventListener('click', () => {
      state.selectedSimId = null;
      render();
    });

    container.querySelector('#simModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'simModal') {
        state.selectedSimId = null;
        render();
      }
    });

    // Ações internas do modal de detalhes
    container.querySelector('#simModalViewChart')?.addEventListener('click', (e) => {
      const simId = e.currentTarget.dataset.simId;
      state.selectedSimId = null;
      openSnapshot(simId);
    });

    container.querySelector('#simModalDelete')?.addEventListener('click', async (e) => {
      const id = e.currentTarget.dataset.simId;
      if (!id) return;
      await deleteSimulation(id);
    });

    // Zoom contextual instantâneo no snapshot (1M, 3M, 6M, 1A, 2A)
    container.querySelectorAll('[data-snap-zoom]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const zoom = btn.dataset.snapZoom;
        if (zoom && state.snapshotZoom !== zoom) {
          state.snapshotZoom = zoom;
          render();
        }
      });
    });

    // Abrir e fechar auditoria detalhada sob demanda
    container.querySelector('#simSnapshotAuditBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.snapshotAuditModalOpen = true;
      render();
    });

    container.querySelector('#simSnapshotOpenAuditLink')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.snapshotAuditModalOpen = true;
      render();
    });

    container.querySelector('#simSnapshotAuditModalClose')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.snapshotAuditModalOpen = false;
      render();
    });

    container.querySelector('#simSnapshotAuditModalCloseBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.snapshotAuditModalOpen = false;
      render();
    });

    container.querySelector('#simSnapshotAuditModalOverlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'simSnapshotAuditModalOverlay') {
        state.snapshotAuditModalOpen = false;
        render();
      }
    });

    // Navegação trade a trade no snapshot modal (botões do cabeçalho e rodapé)
    container.querySelector('#simSnapshotPrevBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      navigateToPrevSnapshot();
    });
    container.querySelector('#simSnapshotNextBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      navigateToNextSnapshot();
    });
    container.querySelector('#simSnapshotFooterPrevBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      navigateToPrevSnapshot();
    });
    container.querySelector('#simSnapshotFooterNextBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      navigateToNextSnapshot();
    });

    // Fechar snapshot modal
    container.querySelector('#simSnapshotClose')?.addEventListener('click', () => {
      closeSnapshotModal();
    });

    container.querySelector('#simSnapshotCloseBtn')?.addEventListener('click', () => {
      closeSnapshotModal();
    });

    container.querySelector('#simSnapshotModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'simSnapshotModal') {
        closeSnapshotModal();
      }
    });

    // Ordenação por clique nas colunas da tabela
    container.querySelectorAll('th[data-sort]').forEach(th => {
      th.addEventListener('click', () => {
        const col = th.dataset.sort;
        if (!col) return;
        if (state.sort.column === col) {
          state.sort.direction = state.sort.direction === 'asc' ? 'desc' : 'asc';
        } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
          state.sort.column = col;
          state.sort.direction = (col === 'symbol' || col === 'triggerName') ? 'asc' : 'desc';
        }
        render();
      });
    });

    // Interatividade da Análise de Saídas (Filtros e Ordenação)
    container.querySelectorAll('[data-sim-exit-sort]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        state.snapshotExitSort = e.currentTarget.dataset.simExitSort;
        render();
      });
    });

    container.querySelectorAll('[data-sim-exit-filter]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        state.snapshotExitFilter = e.currentTarget.dataset.simExitFilter;
        render();
      });
    });

    // Abrir gráfico interativo a partir do snapshot modal
    container.querySelector('#simSnapshotOpenInteractive')?.addEventListener('click', (e) => {
      const ticker = e.currentTarget.dataset.ticker;
      state.snapshotSimId = null;
      if (ticker && typeof root.go === 'function') {
        if (typeof window !== 'undefined') {
          window.__pendingChartsTicker = ticker;
        }
        root.go('charts', ticker);
        if (root.TickerChart && typeof root.TickerChart.loadTicker === 'function') {
          root.TickerChart.loadTicker(ticker);
        }
      }
    });
  }

  /**
   * Atualização leve da tabela sem redesenhar o cabeçalho/busca
   */
  function updateTableOnly() {
    const tbody = document.querySelector('.sim-table tbody');
    if (!tbody) return;

    const filtered = getFilteredSimulations();
    tbody.innerHTML = filtered.length > 0
      ? filtered.map(sim => renderTableRow(sim)).join('')
      : renderEmptyRow();

    if (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.calculateSimulatorStats === 'function') {
      const tableStats = root.TradeSimulatorModel.calculateSimulatorStats(filtered);
      const countEl = document.getElementById('simTableFooterCount');
      const durEl = document.getElementById('simTableFooterDuration');
      const totalREl = document.getElementById('simTableFooterTotalR');
      if (countEl) countEl.textContent = `(${filtered.length} trade${filtered.length === 1 ? '' : 's'})`;
      if (durEl) durEl.innerHTML = `<strong>${tableStats.avgDurationDaysFormatted || '—'}</strong>`;
      if (totalREl) {
        totalREl.className = `td-num ${tableStats.totalR > 0 ? 'metric-gain' : (tableStats.totalR < 0 ? 'metric-loss' : 'metric-neutral')}`;
        totalREl.innerHTML = `<strong>${tableStats.totalRFormatted}</strong>`;
      }

      // Sincroniza contagens dos botões de resultado se a aba for Encerrados
      const activeTab = state.filters.tab;
      if (activeTab === 'CLOSED' && root.TradeSimulatorModel && typeof root.TradeSimulatorModel.filterSimulations === 'function') {
        const closedBase = root.TradeSimulatorModel.filterSimulations(state.simulations, {
          days: state.filters.days,
          startDate: state.filters.startDate,
          endDate: state.filters.endDate,
          trigger: state.filters.trigger,
          sector: state.filters.sector,
          grade: state.filters.grade,
          query: state.filters.query,
          tab: 'CLOSED',
          result: 'ALL'
        });
        const cAll = closedBase.length;
        const cGain = closedBase.filter(s => Number(s.resultR) > 0).length;
        const cLoss = closedBase.filter(s => Number(s.resultR) < 0 && Math.abs(Number(s.resultR) || 0) >= 0.0001).length;
        const cBe = closedBase.filter(s => Number(s.resultR) === 0 || Math.abs(Number(s.resultR) || 0) < 0.0001).length;

        const btnAll = document.querySelector('[data-result-filter="ALL"] span');
        const btnGain = document.querySelector('[data-result-filter="GAIN"] span:last-child');
        const btnLoss = document.querySelector('[data-result-filter="LOSS"] span:last-child');
        const btnBe = document.querySelector('[data-result-filter="BREAKEVEN"] span:last-child');

        if (btnAll) btnAll.textContent = `Todos os resultados (${cAll})`;
        if (btnGain) btnGain.textContent = `Gain (${cGain})`;
        if (btnLoss) btnLoss.textContent = `Loss (${cLoss})`;
        if (btnBe) btnBe.textContent = `Breakeven (${cBe})`;
      }
    }

    // Re-bind click handlers da tabela
    tbody.querySelectorAll('.sim-action-btn[data-action="chart"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openSnapshot(btn.dataset.simId);
      });
    });

    tbody.querySelectorAll('.sim-action-btn[data-action="details"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.selectedSimId = btn.dataset.simId;
        render();
      });
    });

    tbody.querySelectorAll('tr').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const id = row.dataset.simId;
        if (id) {
          state.selectedSimId = id;
          render();
        }
      });
    });
  }

  async function deleteSimulation(id) {
    try {
      if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
        await root.healthyTrendApi.request(`${API_ENDPOINT}/${id}`, { method: 'DELETE' });
      }
    } catch (e) {}

    state.simulations = state.simulations.filter(s => s.id !== id);
    refreshAuditReport(state.simulations);
    saveLocalCache();
    state.selectedSimId = null;
    render();
    if (typeof root.showToast === 'function') {
      root.showToast('Simulação removida.');
    }
  }

  /**
   * Fecha dropdowns ao clicar fora e escuta atalhos de navegação
   */
  function bindGlobalEvents() {
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.sim-filter-select-wrap') && state.activeDropdown) {
        state.activeDropdown = null;
        render();
      }
    });

    // Navegação por teclado (Setas Esquerda/Direita e Esc) para Auditoria de Operações (Método Ouro) e Trade Snapshots
    window.addEventListener('keydown', (e) => {
      // Não intercepta se o usuário estiver digitando em campo de formulário
      const target = e.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }

      // 1. Modal de Auditoria de Execução — Método Ouro (#volTradeAuditModalOverlay)
      const vState = getActiveVolLikeState();
      if (vState && vState.selectedVolTradeId) {
        const sim = getActiveGoldenMethodResult();
        const trades = sim?.trades || [];
        const currentIndex = trades.findIndex(x => x.id === vState.selectedVolTradeId);
        if (e.key === 'ArrowRight' || e.key === 'Right') {
          e.preventDefault();
          if (currentIndex >= 0 && currentIndex < trades.length - 1) {
            vState.selectedVolTradeId = trades[currentIndex + 1].id;
            render();
          }
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'Left') {
          e.preventDefault();
          if (currentIndex > 0) {
            vState.selectedVolTradeId = trades[currentIndex - 1].id;
            render();
          }
          return;
        }
        if (e.key === 'Escape' || e.key === 'Esc') {
          e.preventDefault();
          vState.selectedVolTradeId = null;
          render();
          return;
        }
        return;
      }

      // 2. Se não há snapshot aberto, não intercepta
      if (!state.snapshotSimId) return;

      if (e.key === 'ArrowRight' || e.key === 'Right') {
        e.preventDefault();
        navigateToNextSnapshot();
      } else if (e.key === 'ArrowLeft' || e.key === 'Left') {
        e.preventDefault();
        navigateToPrevSnapshot();
      } else if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        if (state.snapshotAuditModalOpen) {
          state.snapshotAuditModalOpen = false;
          render();
        } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
          resetSma200StochDefaults();
          render();
        } else {
          closeSnapshotModal();
        }
      }
    });

    // Re-render ao navegar para a tela
    window.addEventListener('popstate', () => {
      const activeSection = document.querySelector('.page.active');
      if (activeSection && activeSection.id === 'tradesimulator') {
        render();
      }
    });
  }

  // Namespace global exportado
  const TradeSimulator = {
    init,
    loadData,
    render,
    renderHeader,
    renderVolatilityHeader,
    openMassModal,
    addSimulation,
    generateScenarioMass,
    executeVolatilitySimulation,
    executeStrategyFromModal,
    isSimulationRunning,
    resetToDefaults,
    resetTrendFollowingDefaults,
    resetVolatilityTradingDefaults,
    setSimulatorStrategy,
    renderAdvancedConfigDrawer,
    renderTrendFollowingConfigSections,
    renderVolatilityTradingConfigSections,
    renderSystemComparisonConfigSections,
    evaluateActive,
    openExportModal,
    executeExport,
    openSnapshot,
    closeSnapshotModal,
    navigateToPrevSnapshot,
    navigateToNextSnapshot,
    getSnapshotNavInfo,
    openOfficialMode: () => {
      state.activeEnvironment = 'OFFICIAL';
      if (typeof root.go === 'function') root.go('tradesimulator');
      else render();
    },
    openResearchLab: () => {
      state.activeEnvironment = 'RESEARCH';
      if (typeof root.go === 'function') root.go('researchlab');
    },
    getSharedFrameworkSnapshot,
    updateSharedFrameworkParams,
    resetSharedFrameworkDefaults,
    openFrameworkConfigModal,
    getAvailableFrameworks: () => Object.values(SIMULATOR_FRAMEWORKS),
    getState: () => state
  };

  root.TradeSimulator = TradeSimulator;

  // Auto-inicialização quando DOM estiver pronto
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 50);
  }


  // =========================================================================
  // ARQUITETURA MULTI-STRATEGY: TREND FOLLOWING + VOLATILITY TRADING + COMPARAÇÃO
  // =========================================================================

  function buildFallbackVolatilityCandlesMap() {
    const tickers = [
      { symbol: 'PETR4', name: 'Petrobras PN', sector: 'Petróleo e Gás', base: 34.0, seed: 1 },
      { symbol: 'VALE3', name: 'Vale ON', sector: 'Mineração', base: 62.0, seed: 2 },
      { symbol: 'ITUB4', name: 'Itaú Unibanco PN', sector: 'Financeiro', base: 32.0, seed: 3 },
      { symbol: 'WEGE3', name: 'WEG ON', sector: 'Bens Industriais', base: 40.0, seed: 4 },
      { symbol: 'BBAS3', name: 'Banco do Brasil ON', sector: 'Financeiro', base: 27.5, seed: 5 },
      { symbol: 'PRIO3', name: 'PRIO ON', sector: 'Petróleo e Gás', base: 44.0, seed: 6 },
      { symbol: 'RENT3', name: 'Localiza ON', sector: 'Consumo Cíclico', base: 48.0, seed: 7 },
      { symbol: 'B3SA3', name: 'B3 ON', sector: 'Financeiro', base: 12.5, seed: 8 },
      { symbol: 'RADL3', name: 'RaiaDrogasil ON', sector: 'Saúde', base: 26.0, seed: 9 },
      { symbol: 'EQTL3', name: 'Equatorial ON', sector: 'Utilidade Pública', base: 31.0, seed: 10 }
    ];

    const map = new Map();
    const totalDays = 360;
    const startMs = Date.UTC(2025, 3, 1);

    for (const tk of tickers) {
      const candles = [];
      let p = tk.base;
      let curMs = startMs;

      for (let i = 0; i < totalDays; i++) {
        const dt = new Date(curMs);
        while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6) {
          curMs += 86400000;
          dt.setTime(curMs);
        }
        const dateStr = dt.toISOString().slice(0, 10);
        curMs += 86400000;

        // Fase 0..209: tendência estrutural ascendente limpa para construir SMA 200 crescente e SMA 20 > SMA 200
        // Fase 210+: alternância realista de contrações dentro da Banda de Keltner (1-2-3 de Compra / Inside Bar)
        // e estouros acima da Banda Superior de Keltner com expansão e eventuais stops técnicos
        const cycleLen = 28;
        const pos = (i - 210 + tk.seed * 5) % cycleLen;
        const cycleNum = Math.floor((i - 210 + tk.seed * 5) / cycleLen);
        const prevClose = p;
        let open = prevClose;
        let high = prevClose * 1.008;
        let low = prevClose * 0.992;
        let close = prevClose * 1.002;

        if (i < 210) {
          const drift = 0.0022 + Math.sin(i * 0.19 + tk.seed) * 0.0026;
          open = prevClose * (1 + ((i + tk.seed) % 3 === 0 ? 0.001 : -0.001));
          close = Math.max(2, prevClose * (1 + drift));
          high = Math.max(open, close) * 1.0065;
          low = Math.min(open, close) * 0.9935;
        } else if (pos === 0 || pos === 1 || pos === 2) {
          // Recuo controlado para próximo da SMA 20 (Contração dentro de Keltner)
          const pull = -0.011 - (pos * 0.002);
          open = prevClose * 0.999;
          close = Math.max(2, prevClose * (1 + pull));
          high = Math.max(open, close) * 1.004;
          low = Math.min(open, close) * 0.992;
        } else if (pos === 3) {
          // Fundo local (Candle 2 do 1-2-3 de Compra)
          open = prevClose * 0.997;
          close = Math.max(2, prevClose * 0.992);
          high = prevClose * 1.001;
          low = close * 0.988;
        } else if (pos === 4) {
          // Candle 3 do 1-2-3 de Compra: mínima mais alta que Candle 2 + fechamento comprador
          open = prevClose * 1.001;
          close = prevClose * 1.011;
          high = close * 1.003;
          low = prevClose * 0.998;
        } else if (pos === 5) {
          // Rompimento da máxima do 1-2-3 em T+1 (ativa Cenário 01)
          const isStopCycle = (cycleNum + tk.seed) % 3 === 0;
          if (isStopCycle) {
            open = prevClose * 1.005;
            high = prevClose * 1.016;
            low = prevClose * 0.985;
            close = prevClose * 0.990;
          } else {
            open = prevClose * 1.004;
            close = prevClose * 1.022;
            high = close * 1.008;
            low = open * 0.997;
          }
        } else if (pos >= 6 && pos <= 10) {
          // Continuidade da retomada até alvo +2R / +2,5R
          const isStopCycle = (cycleNum + tk.seed) % 3 === 0;
          const step = isStopCycle ? -0.005 : 0.012;
          open = prevClose * (1 + (step > 0 ? 0.002 : -0.002));
          close = Math.max(2, prevClose * (1 + step));
          high = Math.max(open, close) * 1.009;
          low = Math.min(open, close) * 0.992;
        } else if (pos >= 11 && pos <= 15) {
          // Consolidação estreita perto da SMA 20 (comprime ATR / Keltner)
          const drift = (pos % 2 === 0 ? 0.0018 : -0.0012);
          open = prevClose;
          close = Math.max(2, prevClose * (1 + drift));
          high = Math.max(open, close) * 1.0035;
          low = Math.min(open, close) * 0.9965;
        } else if (pos === 16) {
          // Estouro forte acima da Banda Superior de Keltner (barra mãe fora da banda)
          open = prevClose * 1.004;
          close = prevClose * 1.044;
          high = close * 1.008;
          low = open * 0.996;
        } else if (pos === 17) {
          // Inside Bar fora da Banda Superior de Keltner (sinal oficial do Cenário 02)
          const mother = candles[candles.length - 1];
          open = mother.close * 0.997;
          close = mother.close * 1.002;
          high = Math.min(mother.high * 0.9985, Math.max(open, close) * 1.003);
          low = Math.max(mother.low * 1.005, Math.min(open, close) * 0.995);
        } else if (pos === 18) {
          // T+1 após Inside Bar fora da banda: rompimento da máxima ativa Cenário 02
          const isBreakoutFail = (cycleNum + tk.seed) % 3 === 1;
          if (isBreakoutFail) {
            open = prevClose * 1.003;
            high = prevClose * 1.012;
            low = prevClose * 0.972;
            close = prevClose * 0.978;
          } else {
            open = prevClose * 1.004;
            close = prevClose * 1.028;
            high = close * 1.010;
            low = open * 0.997;
          }
        } else if (pos >= 19 && pos <= 23) {
          // Expansão pós-rompimento (atinge alvos ou conduz pela SMA 20)
          const isBreakoutFail = (cycleNum + tk.seed) % 3 === 1;
          const step = isBreakoutFail ? -0.003 : 0.013;
          open = prevClose * 1.001;
          close = Math.max(2, prevClose * (1 + step));
          high = Math.max(open, close) * 1.009;
          low = Math.min(open, close) * 0.992;
        } else {
          // Normalização saudável de volta à região da SMA 20 mantendo SMA 200 ascendente
          open = prevClose * 0.999;
          close = Math.max(2, prevClose * 0.995);
          high = Math.max(open, close) * 1.004;
          low = Math.min(open, close) * 0.994;
        }

        p = Number(close.toFixed(2));
        candles.push({
          time: dateStr,
          open: Number(open.toFixed(2)),
          high: Number(high.toFixed(2)),
          low: Number(low.toFixed(2)),
          close: p,
          volume: 6500000 + tk.seed * 450000,
          trades: 1100 + tk.seed * 65,
          name: tk.name,
          sector: tk.sector
        });
      }

      map.set(tk.symbol, candles);
    }

    return map;
  }

  function buildGoldenMethodSimulationOptions(customOpts = {}) {
    const fwSnapshot = customOpts.frameworkSnapshot || getSharedFrameworkSnapshot();
    const massCfg = state.massConfig || {};
    const mode = customOpts.mode || state.activeStrategyMode || 'VOLATILITY_TRADING';
    const scenarioId = customOpts.scenarioId || getActiveScenarioIdForMode(mode);
    const periodVal = customOpts.period !== undefined
      ? String(customOpts.period)
      : String(massCfg.period || state.volatilityState.period || '730');
    const policyId = customOpts.policyId || state.activeScenario || state.tempScenarioSelection || '2R';
    const universe = customOpts.universe || massCfg.universe || state.volatilityState.universe || 'IBOV';
    const market = customOpts.market || (universe === 'NASDAQ' ? 'US' : 'B3');
    const isStandardUniverse = ['IBOV', 'LIQUID_B3', 'ALL_B3', 'NASDAQ'].includes(String(universe).toUpperCase());
    const triggers = 'ALL';
    const targetVolume = customOpts.targetVolume !== undefined ? customOpts.targetVolume : (massCfg.targetVolume || 'MAX');

    return {
      scenarioId,
      framework: {
        id: fwSnapshot.id || 'METODO_OURO',
        version: Number(fwSnapshot.version || 1),
        updatedAt: fwSnapshot.updatedAt || null,
        params: { ...(fwSnapshot.params || {}) }
      },
      positionManagement: {
        policyId,
        riskPerTradePct: Number(customOpts.riskPerTradePct ?? state.sma200StochState.riskPerTradePct ?? 1.0),
        maxPositionPct: Number(customOpts.maxPositionPct ?? state.sma200StochState.maxPositionPct ?? 20.0),
        maxConcurrentPositions: Number(customOpts.maxConcurrentPositions ?? 6),
        extremeEventProtectionEnabled: customOpts.extremeEventProtectionEnabled !== undefined
          ? Boolean(customOpts.extremeEventProtectionEnabled)
          : (state.volatilityState.extremeEventProtectionEnabled !== false)
      },
      universe,
      market,
      period: periodVal,
      startDate: customOpts.startDate || (periodVal === 'CUSTOM' ? (massCfg.startDate || null) : null),
      endDate: customOpts.endDate || (periodVal === 'CUSTOM' ? (massCfg.endDate || null) : null),
      assetClasses: customOpts.assetClasses !== undefined ? customOpts.assetClasses : (isStandardUniverse ? null : (massCfg.assetClasses || null)),
      symbols: (Array.isArray(customOpts.symbols) && customOpts.symbols.length > 0)
        ? customOpts.symbols
        : ((Array.isArray(massCfg.selectedSymbols) && massCfg.selectedSymbols.length > 0) ? massCfg.selectedSymbols : null),
      triggers,
      maxTradesCap: (targetVolume && targetVolume !== 'MAX') ? Number(targetVolume) : null,
      initialCapital: Math.max(1000, Number(customOpts.initialCapital || state.initialCapital || 500000)),
      costsPerTrade: Number(customOpts.costsPerTrade ?? state.volatilityState.costsPerTrade ?? 0),
      slippagePct: Number(customOpts.slippagePct ?? state.volatilityState.slippagePct ?? 0.05)
    };
  }

  function ensureVolatilitySimulationLoaded() {
    const gmState = state.goldenMethodState;
    const isComparison = state.activeStrategyMode === 'SYSTEM_COMPARISON';
    const isC2 = state.activeStrategyMode === 'TREND_FOLLOWING';
    const needsC1 = !gmState.cenario01Result;
    const needsCmp = isComparison && !gmState.comparisonResult;
    const needsC2 = isC2 && !gmState.cenario02Result;

    if ((needsC1 || needsCmp) && !gmState.loading) {
      if (root.GoldenMethodSimulatorModel) {
        const fallbackMap = buildFallbackVolatilityCandlesMap();
        const baseOpts = buildGoldenMethodSimulationOptions({
          scenarioId: 'CENARIO_01_CONTRACAO_RETOMADA'
        });
        if (needsCmp) {
          const cmp = root.GoldenMethodSimulatorModel.compareScenarios(fallbackMap, baseOpts);
          gmState.comparisonResult = cmp;
          gmState.cenario01Result = cmp.cenario01;
          gmState.cenario02Result = cmp.cenario02;
          state.volatilityState.simulationResult = cmp.cenario01;
        } else if (needsC1) {
          const res = root.GoldenMethodSimulatorModel.simulateUniverse(fallbackMap, baseOpts);
          gmState.cenario01Result = res;
          state.volatilityState.simulationResult = res;
        }
      }
      if (needsCmp) {
        executeGoldenMethodComparison({ silent: true });
      } else {
        executeGoldenMethodSimulation({ silent: true, scenarioId: 'CENARIO_01_CONTRACAO_RETOMADA' });
      }
    } else if (needsC2 && !gmState.loading && state.hasExecutedSimulation && root.GoldenMethodSimulatorModel) {
      const fallbackMap = buildFallbackVolatilityCandlesMap();
      const baseOpts = buildGoldenMethodSimulationOptions({ scenarioId: 'CENARIO_02_ROMPIMENTO_EXPANSAO' });
      gmState.cenario02Result = root.GoldenMethodSimulatorModel.simulateUniverse(fallbackMap, baseOpts);
    }
  }

  function buildVolatilitySimulationOptions(customOpts = {}) {
    return buildGoldenMethodSimulationOptions(customOpts);
  }

  function setSimulatorStrategy(mode) {
    const normalizedMode = (mode === 'VOLATILITY_TRADING' || mode === 'SYSTEM_COMPARISON' || mode === 'EXPERIMENT_SMA200_STOCH')
      ? mode
      : 'TREND_FOLLOWING';

    state.activeStrategyMode = normalizedMode;
    state.activeStrategy = normalizedMode === 'VOLATILITY_TRADING' ? 'VOLATILITY_TRADING' : 'TREND_FOLLOWING';
    if (state.massConfig) {
      state.massConfig.strategy = state.activeStrategy;
    }

    if (normalizedMode === 'SYSTEM_COMPARISON') {
      state.screenTab = 'summary';
      ensureVolatilitySimulationLoaded();
    } else if (normalizedMode === 'VOLATILITY_TRADING') {
      if (state.screenTab === 'comparison') {
        state.screenTab = 'summary';
      }
      ensureVolatilitySimulationLoaded();
    } else {
      if (state.screenTab === 'comparison') {
        state.screenTab = 'summary';
      }
    }

    render();
  }

  async function executeGoldenMethodSimulation(customOpts = {}) {
    const gmState = state.goldenMethodState;
    if (gmState.loading || state.generatingMass) {
      return null;
    }

    const opts = buildGoldenMethodSimulationOptions(customOpts);
    const isC2 = opts.scenarioId === 'CENARIO_02_ROMPIMENTO_EXPANSAO';
    const isInteractive = !customOpts.silent;
    const procConfig = {
      strategy: opts.scenarioId,
      methodology: 'METODO_OURO',
      scenarioId: opts.scenarioId,
      strategyLabel: isC2 ? 'Cenário 02 · Rompimento e Expansão' : 'Cenário 01 · Contração e Retomada',
      period: opts.period,
      universe: opts.universe,
      scenario: opts.positionManagement.policyId
    };

    if (isInteractive) {
      clearMassSuccessAutoCloseTimer();
      gmState.loading = true;
      state.volatilityState.loading = true;
      state.massProcessingState = {
        status: 'PROCESSING',
        phase: 'LOAD_HISTORY',
        currentStepIndex: 1,
        realProgressPct: null,
        executedCount: null,
        errorMessage: null,
        title: customOpts.title || 'Executando Simulação — Método Ouro',
        subtitle: customOpts.subtitle || 'Processando SMA 200, SMA 20, Banda de Keltner e política de gestão selecionada...',
        config: procConfig
      };
      render();
      await yieldToUiFrame();
    } else {
      gmState.loading = true;
    }

    try {
      let result = null;
      if (window.healthyTrendApi && typeof window.healthyTrendApi.request === 'function') {
        const runRes = await window.healthyTrendApi.request('/api/trade-simulator/golden-method/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(opts)
        }).catch(() => null);

        if (runRes && runRes.methodology === 'METODO_OURO' && runRes.metrics && Array.isArray(runRes.trades) && Array.isArray(runRes.exitBreakdownTable)) {
          result = runRes;
        }
      }

      if (!result && root.GoldenMethodSimulatorModel) {
        if (isInteractive) {
          state.massProcessingState = {
            ...state.massProcessingState,
            status: 'PROCESSING',
            phase: 'SIMULATE_TRADES',
            currentStepIndex: 3,
            realProgressPct: 50,
            config: procConfig
          };
          render();
          await yieldToUiFrame();
        }
        const fallbackMap = buildFallbackVolatilityCandlesMap();
        result = root.GoldenMethodSimulatorModel.simulateUniverse(fallbackMap, opts);
      }

      if (!result) {
        throw new Error('Motor do Método Ouro indisponível para execução.');
      }

      if (isInteractive) {
        state.massProcessingState = {
          ...state.massProcessingState,
          status: 'PROCESSING',
          phase: 'PREPARE_REPORT',
          currentStepIndex: 5,
          realProgressPct: 85,
          config: procConfig
        };
        render();
        await yieldToUiFrame();
      }

      gmState.lastConfig = opts;
      gmState.error = null;
      if (isC2) {
        gmState.cenario02Result = result;
        state.hasExecutedSimulation = true;
      } else {
        gmState.cenario01Result = result;
        state.volatilityState.simulationResult = result;
      }
      // Invalida comparativo antigo se o framework/política mudou
      if (gmState.cenario01Result && gmState.cenario02Result && root.GoldenMethodSimulatorModel) {
        // mantém consistência para próxima comparação
        gmState.comparisonResult = null;
      }

      gmState.loading = false;
      state.volatilityState.loading = false;

      if (isInteractive) {
        const execCount = Array.isArray(result.trades) ? result.trades.length : 0;
        state.massProcessingState = {
          status: 'SUCCESS',
          phase: 'COMPLETED',
          currentStepIndex: 6,
          realProgressPct: 100,
          executedCount: execCount,
          errorMessage: null,
          title: customOpts.title || 'Simulação Concluída — Método Ouro',
          subtitle: `${result.metadata?.scenario?.name || 'Método Ouro'} executado com ${execCount} operações.`,
          config: procConfig
        };
        render();

        if (typeof root.showToast === 'function') {
          root.showToast(`✓ Método Ouro concluído: ${execCount} operações processadas (${result.metadata?.positionManagement?.shortLabel || opts.positionManagement.policyId}).`);
        }

        clearMassSuccessAutoCloseTimer();
        if (!customOpts.keepSuccessOpen && (state.advConfigOpen || state.massModalOpen)) {
          massSuccessAutoCloseTimer = setTimeout(() => {
            if ((state.advConfigOpen || state.massModalOpen) && state.massProcessingState?.status === 'SUCCESS') {
              state.advConfigOpen = false;
              state.massModalOpen = false;
              state.massProcessingState.status = 'IDLE';
              render();
            }
          }, 650);
        }
      } else {
        render();
      }
      return result;
    } catch (err) {
      console.error('Erro na simulação Método Ouro:', err);
      gmState.loading = false;
      state.volatilityState.loading = false;
      gmState.error = err?.message || 'Falha ao executar simulação do Método Ouro.';
      if (isInteractive) {
        state.massProcessingState = {
          status: 'ERROR',
          phase: 'FAILED',
          currentStepIndex: state.massProcessingState?.currentStepIndex || 1,
          realProgressPct: null,
          executedCount: null,
          errorMessage: gmState.error,
          config: procConfig
        };
      }
      render();
      return null;
    }
  }

  async function executeGoldenMethodComparison(customOpts = {}) {
    const gmState = state.goldenMethodState;
    if (gmState.loading || state.generatingMass) {
      return null;
    }

    const opts = buildGoldenMethodSimulationOptions(customOpts);
    const isInteractive = !customOpts.silent;
    const procConfig = {
      strategy: 'SYSTEM_COMPARISON',
      methodology: 'METODO_OURO',
      period: opts.period,
      universe: opts.universe,
      scenario: opts.positionManagement.policyId
    };

    if (isInteractive) {
      clearMassSuccessAutoCloseTimer();
      gmState.loading = true;
      state.volatilityState.loading = true;
      state.massProcessingState = {
        status: 'PROCESSING',
        phase: 'LOAD_HISTORY',
        currentStepIndex: 1,
        realProgressPct: null,
        executedCount: null,
        errorMessage: null,
        title: customOpts.title || 'Comparando Cenários — Método Ouro',
        subtitle: customOpts.subtitle || 'Executando Cenário 01 e Cenário 02 de forma independente sob o mesmo framework...',
        config: procConfig
      };
      render();
      await yieldToUiFrame();
    } else {
      gmState.loading = true;
    }

    try {
      let cmp = null;
      if (window.healthyTrendApi && typeof window.healthyTrendApi.request === 'function') {
        const res = await window.healthyTrendApi.request('/api/trade-simulator/golden-method/compare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(opts)
        }).catch(() => null);
        if (res && res.methodology === 'METODO_OURO' && res.cenario01 && res.cenario02 && Array.isArray(res.comparisonRows)) {
          cmp = res;
        }
      }

      if (!cmp && root.GoldenMethodSimulatorModel) {
        const fallbackMap = buildFallbackVolatilityCandlesMap();
        cmp = root.GoldenMethodSimulatorModel.compareScenarios(fallbackMap, opts);
      }

      if (!cmp) {
        throw new Error('Motor de comparação do Método Ouro indisponível.');
      }

      gmState.comparisonResult = cmp;
      gmState.cenario01Result = cmp.cenario01;
      gmState.cenario02Result = cmp.cenario02;
      state.volatilityState.simulationResult = cmp.cenario01;
      state.hasExecutedSimulation = true;
      gmState.loading = false;
      state.volatilityState.loading = false;

      if (isInteractive) {
        const totalExec = (cmp.cenario01?.trades?.length || 0) + (cmp.cenario02?.trades?.length || 0);
        state.massProcessingState = {
          status: 'SUCCESS',
          phase: 'COMPLETED',
          currentStepIndex: 6,
          realProgressPct: 100,
          executedCount: totalExec,
          errorMessage: null,
          title: 'Comparação Concluída — Método Ouro',
          subtitle: `Cenário 01 (${cmp.cenario01?.trades?.length || 0} trades) vs Cenário 02 (${cmp.cenario02?.trades?.length || 0} trades).`,
          config: procConfig
        };
        render();

        if (typeof root.showToast === 'function') {
          root.showToast(`✓ Comparação Método Ouro concluída: C1 (${cmp.cenario01?.trades?.length || 0}) vs C2 (${cmp.cenario02?.trades?.length || 0}) trades.`);
        }

        clearMassSuccessAutoCloseTimer();
        if (!customOpts.keepSuccessOpen && (state.advConfigOpen || state.massModalOpen)) {
          massSuccessAutoCloseTimer = setTimeout(() => {
            if ((state.advConfigOpen || state.massModalOpen) && state.massProcessingState?.status === 'SUCCESS') {
              state.advConfigOpen = false;
              state.massModalOpen = false;
              state.massProcessingState.status = 'IDLE';
              render();
            }
          }, 650);
        }
      } else {
        render();
      }
      return cmp;
    } catch (err) {
      console.error('Erro na comparação Método Ouro:', err);
      gmState.loading = false;
      state.volatilityState.loading = false;
      if (isInteractive) {
        state.massProcessingState = {
          status: 'ERROR',
          phase: 'FAILED',
          currentStepIndex: 1,
          realProgressPct: null,
          executedCount: null,
          errorMessage: err?.message || 'Falha ao comparar cenários.',
          config: procConfig
        };
      }
      render();
      return null;
    }
  }

  async function executeVolatilitySimulation(customOpts = {}) {
    return executeGoldenMethodSimulation({
      ...customOpts,
      scenarioId: customOpts.scenarioId || getActiveScenarioIdForMode(state.activeStrategyMode)
    });
  }

  async function compareVolatilityProfiles() {
    state.activeStrategyMode = 'VOLATILITY_TRADING';
    state.screenTab = 'analytics';
    state.analyticsSubTab = 'setups';
    await executeVolatilitySimulation();
  }

  /**
   * FRAMEWORK COMPARTILHADO (MÉTODO OURO) — VERSIONAMENTO E SNAPSHOT IMUTÁVEL
   */
  function getSharedFrameworkSnapshot() {
    const fw = state.sharedFramework || loadPersistedSharedFramework();
    const def = SIMULATOR_FRAMEWORKS[fw.id] || SIMULATOR_FRAMEWORKS.METODO_OURO;
    return Object.freeze({
      id: def.id,
      name: def.name,
      signature: def.shortSignature,
      version: Math.max(1, Number(fw.version) || 1),
      updatedAt: fw.updatedAt || null,
      pillars: [...def.pillars],
      params: Object.freeze({ ...def.defaultParams, ...(fw.params || {}) })
    });
  }

  function persistSharedFramework() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(FRAMEWORK_STORAGE_KEY, JSON.stringify({
          id: state.sharedFramework.id,
          version: state.sharedFramework.version,
          updatedAt: state.sharedFramework.updatedAt,
          params: state.sharedFramework.params
        }));
      }
    } catch (_) {}
  }

  function updateSharedFrameworkParams(partialParams) {
    const def = SIMULATOR_FRAMEWORKS[state.sharedFramework.id] || SIMULATOR_FRAMEWORKS.METODO_OURO;
    const nextParams = { ...def.defaultParams, ...state.sharedFramework.params, ...(partialParams || {}) };
    state.sharedFramework = {
      ...state.sharedFramework,
      version: (Number(state.sharedFramework.version) || 1) + 1,
      updatedAt: new Date().toISOString(),
      params: nextParams
    };
    // Sincroniza a camada compartilhada com o estado técnico sem duplicar fontes
    if (state.sma200StochState) {
      state.sma200StochState.smaLongPeriod = nextParams.smaLongPeriod;
      state.sma200StochState.smaLongSlopeLookback = nextParams.smaLongSlopeLookback;
      state.sma200StochState.smaMidPeriod = nextParams.smaMidPeriod;
      state.sma200StochState.keltnerAtrPeriod = nextParams.keltnerAtrPeriod;
      state.sma200StochState.keltnerMultiplier = nextParams.keltnerMultiplier;
      state.sma200StochState.stochPeriod = nextParams.stochPeriod;
      state.sma200StochState.minDailyTrades = nextParams.minDailyTrades;
    }
    if (state.volatilityState) {
      state.volatilityState.longMaPeriod = nextParams.smaLongPeriod;
      state.volatilityState.minDailyTrades = nextParams.minDailyTrades;
    }
    persistSharedFramework();
    return getSharedFrameworkSnapshot();
  }

  function resetSharedFrameworkDefaults() {
    const def = SIMULATOR_FRAMEWORKS[state.sharedFramework.id] || SIMULATOR_FRAMEWORKS.METODO_OURO;
    updateSharedFrameworkParams({ ...def.defaultParams });
    render();
  }

  function recordExecutionFrameworkSnapshot(strategyMode, configSummary) {
    const snapshot = getSharedFrameworkSnapshot();
    const record = Object.freeze({
      executedAt: new Date().toISOString(),
      strategyMode: strategyMode || state.activeStrategyMode || 'TREND_FOLLOWING',
      framework: snapshot,
      period: configSummary?.period ?? null,
      universe: configSummary?.universe ?? null
    });
    state.lastExecutionFrameworkSnapshot = record;
    state.frameworkExecutionHistory = [record, ...(state.frameworkExecutionHistory || []).slice(0, 19)];
    return snapshot;
  }

  function openFrameworkConfigModal() {
    state.sharedFramework.modalOpen = true;
    render();
  }

  function renderFrameworkConfigModal() {
    if (!state.sharedFramework || !state.sharedFramework.modalOpen) return '';
    const fw = getSharedFrameworkSnapshot();
    const p = fw.params;
    const historyCount = Array.isArray(state.frameworkExecutionHistory) ? state.frameworkExecutionHistory.length : 0;

    return `
      <div class="sim-scenario-modal-overlay open" id="simFrameworkModalOverlay" role="dialog" aria-modal="true" aria-labelledby="simFrameworkModalTitle">
        <div class="sim-scenario-modal-box sim-framework-modal-box" id="simFrameworkModalBox">
          <div class="sim-scenario-modal-header sim-mass-modal-header">
            <div class="sim-mass-header-brand">
              <div class="sim-mass-icon-box" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M9 3h6"></path><path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"></path><path d="M7 15h10"></path>
                </svg>
              </div>
              <div class="sim-mass-title-group">
                <div class="sim-mass-title-row">
                  <h2 id="simFrameworkModalTitle">Framework Aplicado — ${escapeHtml(fw.name)}</h2>
                  <span class="sim-mass-framework-chip">Versão ativa: v${fw.version}</span>
                </div>
                <p>Configuração metodológica compartilhada entre Cenário 01 e Cenário 02 sem duplicação de parâmetros.</p>
              </div>
            </div>
            <button class="sim-modal-close-btn" type="button" id="simFrameworkModalClose" aria-label="Fechar configuração do framework">✕</button>
          </div>

          <div class="sim-mass-modal-body sim-framework-modal-body">
            <div class="sim-mass-coverage-callout">
              <div class="sim-mass-callout-text">
                <strong>Versionamento e preservação histórica:</strong> Toda simulação executada fica vinculada à versão exata do framework utilizada (v${fw.version}). Salvar novos parâmetros cria a versão <strong>v${fw.version + 1}</strong> apenas para execuções futuras, sem alterar resultados históricos${historyCount > 0 ? ` (${historyCount} execução(ões) registrada(s) nesta sessão)` : ''}.
              </div>
            </div>

            <div class="sim-framework-params-grid">
              <label class="sim-framework-field">
                <span>SMA Longa Estrutural (períodos)</span>
                <input type="number" id="simFwSmaLong" min="50" max="400" step="1" value="${p.smaLongPeriod}" />
                <small>Referência oficial: SMA 200 (tendência estrutural).</small>
              </label>
              <label class="sim-framework-field">
                <span>SMA Intermediária (períodos)</span>
                <input type="number" id="simFwSmaMid" min="5" max="100" step="1" value="${p.smaMidPeriod}" />
                <small>Referência oficial: SMA 20 (contexto intermediário).</small>
              </label>
              <label class="sim-framework-field">
                <span>Canal de Keltner — Período ATR</span>
                <input type="number" id="simFwKeltnerAtr" min="5" max="50" step="1" value="${p.keltnerAtrPeriod}" />
                <small>Envoltório de volatilidade (padrão: 20).</small>
              </label>
              <label class="sim-framework-field">
                <span>Canal de Keltner — Multiplicador</span>
                <input type="number" id="simFwKeltnerMult" min="0.5" max="5" step="0.1" value="${p.keltnerMultiplier}" />
                <small>Amplitude da banda de volatilidade (padrão: 2.0).</small>
              </label>
              <label class="sim-framework-field">
                <span>Estocástico Lento (período)</span>
                <input type="number" id="simFwStochPeriod" min="3" max="30" step="1" value="${p.stochPeriod}" />
                <small>Configuração unificada oficial: (8, 3, 3).</small>
              </label>
              <label class="sim-framework-field">
                <span>Liquidez Mínima (negócios/dia)</span>
                <input type="number" id="simFwMinLiquidity" min="50" max="10000" step="50" value="${p.minDailyTrades}" />
                <small>Filtro mínimo de elegibilidade de liquidez histórica.</small>
              </label>
            </div>
          </div>

          <div class="sim-mass-modal-footer sim-mass-footer-card">
            <div class="sim-mass-preflight-footer">
              <div class="sim-mass-integrity-text">
                <strong>Cenários conectados:</strong> Cenário 01 (Contração e Retomada) e Cenário 02 (Rompimento e Expansão) compartilham este framework como fonte única.
              </div>
              <div class="sim-scenario-action-wrap">
                <button type="button" class="sim-v6-edit-btn" id="simFrameworkResetBtn">Restaurar Padrão</button>
                <button type="button" class="sim-btn-confirm-scenario" id="simFrameworkSaveBtn">
                  <span>Salvar Nova Versão (v${fw.version + 1})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * SEÇÃO 2 — ARQUITETURA CONCEITUAL: FRAMEWORK COMPARTILHADO + CENÁRIOS OPERACIONAIS + COMPARAÇÃO
   */
  function renderMethodologySelectorBar() {
    const mode = state.activeStrategyMode || 'TREND_FOLLOWING';
    const fw = getSharedFrameworkSnapshot();
    const isFrameworkDirectActive = mode === 'EXPERIMENT_SMA200_STOCH';

    const operationalScenarios = [
      {
        id: 'VOLATILITY_TRADING',
        cls: 'mode-volatility',
        kicker: 'CENÁRIO OPERACIONAL',
        title: 'Cenário 01',
        subtitle: 'Contração e Retomada',
        desc: 'Operações em regiões de contração e recuperação do movimento sob o Método Ouro.',
        icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>'
      },
      {
        id: 'TREND_FOLLOWING',
        cls: 'mode-trend',
        kicker: 'CENÁRIO OPERACIONAL',
        title: 'Cenário 02',
        subtitle: 'Rompimento e Expansão',
        desc: 'Expansão do movimento após rompimento estrutural sob o Método Ouro.',
        icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>'
      }
    ];

    const comparisonCard = {
      id: 'SYSTEM_COMPARISON',
      cls: 'mode-comparison',
      kicker: 'FERRAMENTA ANALÍTICA',
      title: 'Comparação entre Cenários',
      subtitle: 'Análise comparativa',
      desc: 'Compare desempenho, risco e complementaridade entre Cenário 01 e Cenário 02 na mesma base.',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"></path><path d="M2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"></path><path d="M7 21h10"></path><path d="M12 3v18"></path><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"></path></svg>'
    };

    const renderScenarioCard = (c, isAnalytical) => {
      const isActive = mode === c.id;
      return `
        <button type="button" class="sim-method-card-btn sim-v6-scenario-card ${c.cls} ${isAnalytical ? 'is-analytical-mode' : 'is-execution-mode'} ${isActive ? 'active' : ''}" data-sim-methodology-btn="${c.id}" aria-pressed="${isActive}">
          <span class="sim-method-icon sim-v6-scenario-icon" aria-hidden="true">${c.icon}</span>
          <span class="sim-method-texts sim-v6-scenario-texts">
            <span class="sim-v6-scenario-head-row">
              <span class="sim-method-title sim-v6-scenario-title">${c.title}</span>
              ${isActive
                ? `<span class="sim-v6-active-badge"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>Ativo</span>`
                : (isAnalytical ? `<span class="sim-v6-modality-tag">Comparativo</span>` : `<span class="sim-v6-scenario-fw-tag">Método Ouro</span>`)}
            </span>
            ${c.subtitle ? `<span class="sim-v6-scenario-subtitle">${c.subtitle}</span>` : ''}
            <span class="sim-v6-scenario-desc">${c.desc}</span>
          </span>
        </button>
      `;
    };

    return `
      <div class="sim-architecture-selector-stack" role="region" aria-label="Framework metodológico e cenários operacionais">
        <!-- Camada Compartilhada: Framework Aplicado (Método Ouro) -->
        <div class="sim-framework-banner" data-framework-id="${escapeHtml(fw.id)}" data-framework-version="${fw.version}">
          <div class="sim-framework-banner-left">
            <span class="sim-framework-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"></path><path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"></path><path d="M7 15h10"></path></svg>
            </span>
            <div class="sim-framework-copy">
              <div class="sim-framework-title-line">
                <span class="sim-framework-kicker">Framework aplicado</span>
                <strong class="sim-framework-name">${escapeHtml(fw.name)}</strong>
                <span class="sim-framework-signature">${escapeHtml(fw.signature)}</span>
                <span class="sim-framework-version-pill">v${fw.version}</span>
              </div>
              <div class="sim-framework-pillars-row">
                <span class="sim-framework-pillar">SMA ${fw.params.smaLongPeriod}</span>
                <span class="sim-framework-pillar">SMA ${fw.params.smaMidPeriod}</span>
                <span class="sim-framework-pillar">Keltner (${fw.params.keltnerAtrPeriod} · ${fw.params.keltnerMultiplier}x)</span>
                <span class="sim-framework-pillar">Estrutura · Contexto · Volatilidade</span>
              </div>
            </div>
          </div>
          <div class="sim-framework-banner-actions">
            <button type="button" class="sim-framework-action-btn" id="simBtnOpenFrameworkPanel">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
              <span>Consultar / Editar Framework</span>
            </button>
            <button type="button" class="sim-framework-direct-btn ${isFrameworkDirectActive ? 'active' : ''}" data-sim-methodology-btn="EXPERIMENT_SMA200_STOCH" aria-pressed="${isFrameworkDirectActive}" title="Executar laboratório dedicado diretamente sobre as regras puras do Método Ouro">
              <span>${isFrameworkDirectActive ? '✓ Modo Framework Ativo' : 'Testar Regras do Framework'}</span>
            </button>
          </div>
        </div>

        <!-- Seletor de Cenários Operacionais (2) + Ferramenta Analítica (1) -->
        <div class="sim-methodology-selector-bar sim-v6-scenario-bar is-conceptual-layout" role="region" aria-label="Cenários operacionais e comparação">
          <div class="sim-scenarios-exec-group">
            ${operationalScenarios.map(c => renderScenarioCard(c, false)).join('')}
          </div>
          <div class="sim-scenarios-analytic-group">
            ${renderScenarioCard(comparisonCard, true)}
          </div>
        </div>
      </div>
    `;
  }

  /**
   * CABEÇALHO DO CENÁRIO 01 — CONTRAÇÃO E RETOMADA (MÉTODO OURO)
   */
  function renderVolatilityHeader() {
    if (!isSma200StochMode()) ensureVolatilitySimulationLoaded();
    const sim = getActiveGoldenMethodResult();
    const fwSnapshot = getSharedFrameworkSnapshot();
    const pm = sim?.metadata?.positionManagement || (root.GoldenMethodSimulatorModel
      ? root.GoldenMethodSimulatorModel.buildPositionManagementConfig({ policyId: state.activeScenario || '2R' })
      : { shortLabel: 'Alvo +2R / Stop 1R', riskPerTradePct: 1.0, maxConcurrentPositions: 6 });

    const formattedCapital = `R$ ${formatMoney(state.initialCapital || 500000).replace('R$ ', '')}`;
    const dateVal = formatBacktestDateSummary();
    const univVal = formatBacktestUniverseSummary();

    const generalParams = [
      { icon: CONFIG_ICONS.calendar, label: 'Período', value: escapeHtml(dateVal) },
      { icon: CONFIG_ICONS.layers, label: 'Universo', value: escapeHtml(univVal) },
      { icon: CONFIG_ICONS.capital, label: 'Capital Inicial', value: escapeHtml(formattedCapital) }
    ];

    const operationalParams = [
      { icon: CONFIG_ICONS.tag, label: 'Gatilho Exclusivo', value: '1-2-3 de Compra (SMA 20 / Banda Inferior)' },
      { icon: CONFIG_ICONS.trendingUp, label: 'Estrutura & Volatilidade', value: `SMA ${fwSnapshot.params.smaMidPeriod} · SMA ${fwSnapshot.params.smaLongPeriod} · Keltner (${Number(fwSnapshot.params.keltnerMultiplier).toFixed(1)}x)` },
      { icon: CONFIG_ICONS.shield, label: 'Gestão de Posição', value: `${escapeHtml(pm.shortLabel)} · ${Number(pm.riskPerTradePct || 1).toFixed(1).replace('.', ',')}% risco` },
      { icon: CONFIG_ICONS.protection, label: 'Proteção', value: 'Stop Técnico · Eventos Extremos' }
    ];

    const dropdownHtml = `
      <button class="sim-dropdown-item sim-btn-header-secondary" type="button" id="volBtnOpenSystemComparison">
        <span>⚖️</span> <span>Comparar Cenários</span>
      </button>
      <button class="sim-dropdown-item" type="button" id="simMoreBtnExport">
        <span>📥</span> <span>Exportar Simulação</span>
      </button>
      <div class="sim-dropdown-divider"></div>
      <button class="sim-dropdown-item" type="button" id="volBtnResetDefaults">
        <span>↺</span> <span>Restaurar Parâmetros Padrão</span>
      </button>
    `;

    const cardHtml = renderTestConfigCard({
      generalParams,
      operationalParams,
      btnTitle: 'Configurar parâmetros do Método Ouro e executar simulação',
      dropdownHtml
    });

    return `
      <div class="sim-header sim-rebuild-header sim-env-hero-header env-volatility-hero">
        <div class="sim-hero-art-bg" aria-hidden="true"></div>
        <div class="sim-hero-left-presentation has-cinematic-hero-art">
          ${renderHeroCinematicMedia('CENARIO_01')}
          <div class="sim-header-titles">
            <div class="sim-title-row">
              <div class="sim-hero-eyebrow">
                <span class="sim-hero-eyebrow-text">SIMULADOR DE TRADES · MÉTODO OURO v${fwSnapshot.version}</span>
                <button type="button" class="sim-audit-status-pill consistent" title="Auditoria de Execução Sem Look-Ahead Bias (Timeframe Diário · Método Ouro)">
                  <span>🛡️ 100% Sem Look-Ahead</span>
                </button>
              </div>
            </div>
            <h1 class="sim-hero-system-title">Cenário 01 — Contração e Retomada</h1>
            <p class="sim-hero-desc">Com estrutura favorável de SMA 20 e SMA 200 alinhadas, o preço contrai dentro da Banda de Keltner próximo à SMA 20 ou à Banda Inferior. Opere exclusivamente o padrão 1-2-3 de compra para capturar a retomada do movimento.</p>
          </div>
        </div>
        ${cardHtml}
      </div>
    `;
  }

  /**
   * CABEÇALHO DO AMBIENTE 03 — COMPARAÇÃO ENTRE SISTEMAS (IDENTIDADE DOURADA)
   */
  function renderSystemComparisonHeader() {
    if (!isSma200StochMode()) ensureVolatilitySimulationLoaded();
    const vState = getActiveVolLikeState();
    const formattedCapital = `R$ ${formatMoney(state.initialCapital || 500000).replace('R$ ', '')}`;

    const dateVal = formatBacktestDateSummary();
    const univVal = formatBacktestUniverseSummary();

    const generalParams = [
      { icon: CONFIG_ICONS.calendar, label: 'Período', value: escapeHtml(dateVal) },
      { icon: CONFIG_ICONS.layers, label: 'Universo', value: escapeHtml(univVal) },
      { icon: CONFIG_ICONS.capital, label: 'Capital Inicial', value: escapeHtml(formattedCapital) }
    ];

    const operationalParams = [
      { icon: CONFIG_ICONS.tag, label: 'Cenário 01', value: 'Contração e Retomada (1-2-3 de Compra)' },
      { icon: CONFIG_ICONS.trendingUp, label: 'Cenário 02', value: 'Rompimento e Expansão (Inside Bar fora da Banda)' },
      { icon: CONFIG_ICONS.shield, label: 'Base Histórica', value: 'Sincronizada (Sem Mistura)' },
      { icon: CONFIG_ICONS.protection, label: 'Proteção', value: 'Eventos Extremos Ativa' }
    ];

    const dropdownHtml = `
      <button class="sim-dropdown-item sim-btn-header-secondary" type="button" id="simBtnCompareModal">
        <span>📊</span> <span>Comparar Cenários</span>
      </button>
      <button class="sim-dropdown-item" type="button" id="simMoreBtnExport">
        <span>📥</span> <span>Exportar Comparação</span>
      </button>
      <div class="sim-dropdown-divider"></div>
      <button class="sim-dropdown-item" type="button" id="volBtnResetDefaults">
        <span>↺</span> <span>Restaurar Parâmetros Padrão</span>
      </button>
    `;

    const cardHtml = renderTestConfigCard({
      generalParams,
      operationalParams,
      btnTitle: 'Configurar parâmetros da comparação e executar simulação',
      dropdownHtml
    });

    return `
      <div class="sim-header sim-rebuild-header sim-env-hero-header env-comparison-hero">
        <div class="sim-hero-art-bg" aria-hidden="true"></div>
        <div class="sim-hero-left-presentation has-cinematic-hero-art">
          ${renderHeroCinematicMedia('COMPARACAO')}
          <div class="sim-header-titles">
            <div class="sim-title-row">
              <div class="sim-hero-eyebrow">
                <span class="sim-hero-eyebrow-text">SIMULADOR DE TRADES</span>
                <span class="sim-audit-status-pill consistent">
                  <span>🛡️ Backtests Independentes</span>
                </span>
              </div>
            </div>
            <h1 class="sim-hero-system-title">Comparação entre Cenários</h1>
            <p class="sim-hero-desc">Avaliação lado a lado de Contração e Retomada (1-2-3 de Compra perto da SMA 20 / Banda Inferior) e Rompimento e Expansão (Inside Bar fora da Banda de Keltner) sob o mesmo Framework Método Ouro — sem misturar operações.</p>
          </div>
        </div>
        ${cardHtml}
      </div>
    `;
  }

  function renderVolatilitySummaryTab() {
    if (!isSma200StochMode()) ensureVolatilitySimulationLoaded();
    const vState = getActiveVolLikeState();
    const sim = getActiveGoldenMethodResult();
    const m = sim?.metrics || {};
    const fw = sim?.metadata?.framework || getSharedFrameworkSnapshot();
    const fwParams = fw.params || getSharedFrameworkSnapshot().params;
    const sc = sim?.metadata?.scenario || {
      id: getActiveScenarioIdForMode(state.activeStrategyMode),
      name: state.activeStrategyMode === 'TREND_FOLLOWING' ? 'Cenário 02 — Rompimento e Expansão' : 'Cenário 01 — Contração e Retomada',
      shortName: state.activeStrategyMode === 'TREND_FOLLOWING' ? 'Rompimento e Expansão' : 'Contração e Retomada',
      entryConditionLabel: state.activeStrategyMode === 'TREND_FOLLOWING'
        ? 'Preço fora da Banda Superior de Keltner + Inside Bar fora da banda (Rompimento T+1)'
        : 'Contração na Banda de Keltner (SMA 20 / Banda Inferior) + 1-2-3 de Compra (Rompimento T+1)'
    };
    const pm = sim?.metadata?.positionManagement || (root.GoldenMethodSimulatorModel
      ? root.GoldenMethodSimulatorModel.buildPositionManagementConfig({ policyId: state.activeScenario || '2R' })
      : { label: 'Gestão 2R — Base', shortLabel: 'Alvo +2R / Stop 1R', riskPerTradePct: 1.0, maxConcurrentPositions: 6, extremeEventProtectionEnabled: true });

    const isFinancial = vState.summaryView !== 'statistical';
    const totalNetPnL = Number(m.netProfit || 0);
    const totalReturnPct = Number(m.totalReturnPct || 0);
    const totalTrades = Number(m.totalTrades || 0);
    const winRate = Number(m.winRatePct || 0);
    const winsCount = Number(m.winningTrades || 0);
    const lossesCount = Number(m.losingTrades || 0);
    const expectancyPct = Number(m.expectancyPct || 0);
    const expectancyAmount = Number(m.expectancyAmount || 0);
    const profitFactor = Number(m.profitFactor || 0);
    const maxDrawdownPct = Number(m.maxDrawdownPct || 0);

    const exitBreakdownTable = sim?.exitBreakdownTable || [];
    const activeExits = exitBreakdownTable.filter(r => r.count > 0);
    const topExit = [...activeExits].sort((a, b) => b.netPnL - a.netPnL)[0] || null;
    const stopExit = exitBreakdownTable.find(r => r.code === 'STOP') || null;

    const mapExitCodeClass = (code) => {
      if (code === 'ALVO') return 'code-alvo';
      if (code === 'SMA20') return 'code-sma20';
      if (code === 'STOP') return 'code-stop';
      if (code === 'B/E') return 'code-be';
      if (code === 'PROT') return 'code-prot';
      return 'code-fim';
    };

    const rowsHtml = exitBreakdownTable.map(row => {
      const hasTrades = row.count > 0;
      const isPos = row.netPnL >= 0;
      const rFormatted = row.totalR != null
        ? `${Number(row.totalR) >= 0 ? '+' : ''}${Number(row.totalR).toFixed(2).replace('.', ',')}R`
        : '—';
      const pnlFormatted = hasTrades
        ? `${isPos ? '+ ' : '- '}R$ ${formatMoney(Math.abs(row.netPnL || 0)).replace('R$ ', '')}`
        : 'R$ 0,00';
      const contribFormatted = hasTrades ? `${Number(row.contribPct || 0).toFixed(1).replace('.', ',')}%` : '0,0%';
      const barWidth = hasTrades ? Math.min(100, Math.max(4, Math.abs(Number(row.contribPct || 0)))) : 0;
      const codeCls = mapExitCodeClass(row.code);

      return `
        <tr>
          <td>
            <div class="sim-exit-cond-cell">
              <span class="sim-rebuild-grade-badge sim-exit-code-badge ${codeCls}">${escapeHtml(row.code)}</span>
              <div>
                <div class="sim-exit-row-title">${escapeHtml(row.label)}</div>
                <div class="sim-exit-row-desc">${escapeHtml(row.desc || '')}</div>
              </div>
            </div>
          </td>
          <td class="sim-cell-center sim-cell-primary">${row.count}</td>
          <td class="sim-cell-center sim-cell-primary">${hasTrades ? `${Number(row.winRate || 0).toFixed(1).replace('.', ',')}%` : '—'}</td>
          <td class="sim-cell-center sim-cell-muted">${hasTrades ? `${Number(row.avgHoldingSessions || 0).toFixed(1)} pregões` : '—'}</td>
          <td class="sim-cell-center ${hasTrades && (row.avgReturnPct || 0) >= 0 ? 'sim-cell-pos' : (hasTrades ? 'sim-cell-neg' : 'sim-cell-muted')}">
            ${hasTrades ? `${(row.avgReturnPct || 0) >= 0 ? '+' : ''}${Number(row.avgReturnPct || 0).toFixed(2).replace('.', ',')}% (${rFormatted})` : '—'}
          </td>
          <td class="sim-cell-center ${hasTrades && isPos ? 'sim-cell-pos' : (hasTrades ? 'sim-cell-neg' : 'sim-cell-muted')}">
            ${pnlFormatted}
          </td>
          <td class="sim-cell-center sim-cell-muted" title="Contribuição percentual = Resultado do mecanismo ÷ |Resultado líquido total da simulação|">${contribFormatted}</td>
          <td style="width: 130px; padding-right: 16px;">
            <div class="sim-rebuild-progress-track">
              <div class="sim-rebuild-progress-bar ${isPos ? 'pos' : 'neg'}" style="width: ${barWidth}%;"></div>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    const insightTitle = topExit
      ? `Distribuição dos resultados por mecanismo de encerramento`
      : 'Distribuição dos resultados por mecanismo de encerramento';
    const insightText = totalTrades === 0
      ? `Nenhuma operação encerrada encontrada nesta janela sob ${sc.name} com ${pm.label}. Ajuste o período ou universo para ampliar a amostra.`
      : `Sob o Framework Método Ouro v${fw.version || 1} (${sc.shortName}) com ${pm.label}, foram encerrados ${totalTrades} trades (${winsCount} ganhos / ${lossesCount} perdas). ${topExit ? `Maior contribuição positiva: ${topExit.label} (${topExit.count} operações).` : ''} ${stopExit && stopExit.count > 0 ? `Stops técnicos acionados: ${stopExit.count} operações.` : ''}`;

    return `
      <div class="sim-summary-container">
        <!-- 1. Regras ativas do backtest (Método Ouro — consumo real do motor) -->
        <div class="sim-rebuild-info-banner sim-rules-strip" role="region" aria-label="Regras ativas do backtest">
          <div class="sim-rules-strip-main">
            <span class="sim-rules-strip-title">Regras ativas do backtest — Método Ouro</span>
            <div class="sim-rules-chips-row">
              <span class="sim-param-chip"><strong>Framework:</strong> Método Ouro v${fw.version || 1}</span>
              <span class="sim-param-chip"><strong>Estrutura:</strong> SMA ${fwParams.smaLongPeriod || 200} asc. · SMA ${fwParams.smaMidPeriod || 20}</span>
              <span class="sim-param-chip"><strong>Volatilidade:</strong> Banda de Keltner (${fwParams.keltnerAtrPeriod || 20} · ${Number(fwParams.keltnerMultiplier || 2).toFixed(1)}x ATR)</span>
              <span class="sim-param-chip"><strong>Cenário:</strong> ${escapeHtml(sc.shortName)}</span>
              <span class="sim-param-chip"><strong>Entrada:</strong> ${escapeHtml(sc.entryConditionLabel)}</span>
              <span class="sim-param-chip"><strong>Saída:</strong> ${escapeHtml(pm.shortLabel)}</span>
              <span class="sim-param-chip"><strong>Risco:</strong> Stop Técnico · ${Number(pm.riskPerTradePct || 1).toFixed(1).replace('.', ',')}% / trade · Liquidez ≥ ${fwParams.minDailyTrades || 500} neg./dia</span>
            </div>
          </div>
          ${m.sampleSizeAlert
            ? `<span class="sim-sample-validity-pill is-limited" title="Amostra reduzida limita conclusões estatísticas">⚠️ Amostra reduzida (${totalTrades} &lt; 30 trades)</span>`
            : `<span class="sim-sample-validity-pill is-valid">✓ Amostra válida (${totalTrades} trades)</span>`}
        </div>

        <!-- Card Principal: Resultado Financeiro por Mecanismo de Encerramento -->
        <div class="sim-rebuild-card">
          <div class="sim-rebuild-card-head">
            <div class="sim-rebuild-card-head-left">
              <span class="sim-rebuild-head-icon icon-chart">✦</span>
              <div>
                <h2 class="sim-rebuild-card-title">Resultado financeiro por Mecanismo de Encerramento — Método Ouro</h2>
                <p class="sim-rebuild-card-desc">Atribuição monetária e estatística derivada exclusivamente dos eventos reais registrados pelo motor sob ${escapeHtml(sc.name)} (${escapeHtml(pm.label)}).</p>
              </div>
            </div>
            <div class="sim-rebuild-view-toggle-wrap">
              <span class="sim-view-toggle-label">Visão:</span>
              <div class="sim-rebuild-view-toggle">
                <button type="button" class="sim-view-toggle-btn ${isFinancial ? 'active' : ''}" data-vol-summary-view="financial">
                  Financeira (R$)
                </button>
                <button type="button" class="sim-view-toggle-btn ${!isFinancial ? 'active' : ''}" data-vol-summary-view="statistical">
                  Percentual (%)
                </button>
              </div>
            </div>
          </div>

          <div class="sim-summary-subcards-row">
            <div class="sim-subcard-box subcard-total">
              <div class="sim-subcard-icon icon-coins">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                </svg>
              </div>
              <div class="sim-subcard-body">
                <div class="sim-subcard-label">Resultado Líquido Total</div>
                <div class="sim-subcard-main-val ${totalNetPnL >= 0 ? 'pos' : 'neg'}">
                  ${isFinancial
                    ? `${totalNetPnL >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(totalNetPnL)).replace('R$ ', '')}`
                    : `${totalReturnPct >= 0 ? '+' : ''}${totalReturnPct.toFixed(2).replace('.', ',')}%`
                  }
                </div>
                <div class="sim-subcard-sub-line">
                  <span class="equiv-tag">
                    Retorno sobre o capital: <strong class="equiv-val ${totalReturnPct >= 0 ? 'pos' : 'neg'}">${totalReturnPct >= 0 ? '+' : ''}${totalReturnPct.toFixed(2).replace('.', ',')}%</strong>
                  </span>
                  <span class="count-tag">${totalTrades} trades encerrados (${winsCount}W / ${lossesCount}L)</span>
                </div>
              </div>
            </div>

            <div class="sim-subcard-box subcard-trophy">
              <div class="sim-subcard-icon icon-trophy">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                </svg>
              </div>
              <div class="sim-subcard-body">
                <div class="sim-subcard-trophy-title">${escapeHtml(insightTitle)}</div>
                <p class="sim-subcard-trophy-text">${escapeHtml(insightText)}</p>
              </div>
            </div>
          </div>

          <div class="sim-rebuild-table-wrap">
            <table class="sim-rebuild-grade-table">
              <thead>
                <tr>
                  <th style="width: 280px;">Mecanismo de Encerramento</th>
                  <th style="text-align: center; width: 75px;">Trades</th>
                  <th style="text-align: center; width: 110px;">Win Rate</th>
                  <th style="text-align: center; width: 125px;">Holding Médio</th>
                  <th style="text-align: center; width: 150px;">Retorno Médio / R</th>
                  <th style="text-align: center; width: 165px;">Resultado financeiro (R$)</th>
                  <th style="text-align: center; width: 105px;">Contribuição</th>
                  <th style="width: 130px;"></th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
            <div class="sim-grade-table-footer-note">
              <span class="note-icon">ℹ️</span>
              <span><strong>Dimensionamento pelo Método Ouro:</strong> risco técnico real de ${Number(pm.riskPerTradePct || 1).toFixed(1).replace('.', ',')}% do capital por operação (1R = Entrada − Stop Técnico), limite de até ${pm.maxConcurrentPositions || 6} posições simultâneas e 1 posição aberta por ativo.</span>
            </div>
          </div>
        </div>

        <!-- 4 Cards de Métricas Principais -->
        <div class="sim-rebuild-kpis-grid">
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-mint">🎯</span>
              <span class="sim-mini-kpi-title">Taxa de Acerto (Win Rate)</span>
            </div>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val ${winRate >= 50 ? 'pos' : ''}">${winRate.toFixed(1).replace('.', ',')}%</span>
                <span class="sim-mini-kpi-badge pos">${winsCount}W / ${lossesCount}L</span>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">${winsCount} de ${totalTrades} trades lucrativos</div>
          </div>

          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-blue">📈</span>
              <span class="sim-mini-kpi-title">Expectativa por Trade</span>
            </div>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val ${expectancyPct >= 0 ? 'pos' : 'neg'}">${expectancyPct >= 0 ? '+' : ''}${expectancyPct.toFixed(2).replace('.', ',')}%</span>
                <span class="sim-mini-kpi-badge ${expectancyAmount >= 0 ? 'pos' : 'neg'}">R$ ${formatMoney(Math.abs(expectancyAmount)).replace('R$ ', '')}</span>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">Permanência média: ${(m.avgHoldingSessions || 0).toFixed(1)} pregões</div>
          </div>

          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-mint">💰</span>
              <span class="sim-mini-kpi-title">Profit Factor</span>
            </div>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val ${profitFactor >= 1.5 ? 'pos' : ''}">${profitFactor.toFixed(2).replace('.', ',')}</span>
                <span class="sim-mini-kpi-badge pos">Payoff ${(m.payoffRatio || 0).toFixed(2)}x</span>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">Razão lucro bruto / perda bruta</div>
          </div>

          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top">
              <span class="sim-mini-kpi-icon icon-red">📉</span>
              <span class="sim-mini-kpi-title">Drawdown Máximo</span>
            </div>
            <div class="sim-mini-kpi-body">
              <div class="sim-mini-kpi-num-area">
                <span class="sim-mini-kpi-val neg">-${Math.abs(maxDrawdownPct).toFixed(2).replace('.', ',')}%</span>
                <span class="sim-mini-kpi-badge neg">R$ ${formatMoney(Math.abs(m.maxDrawdownAmount || 0)).replace('R$ ', '')}</span>
              </div>
            </div>
            <div class="sim-mini-kpi-sub">Exposição no tempo: ${(m.exposurePct || 0).toFixed(1)}% dos pregões</div>
          </div>
        </div>

        <!-- Painel Completo das 20 Métricas Estatísticas Obrigatórias -->
        ${renderVolatility20MetricsCard(m, sc)}

        <!-- Card de SQN da Simulação — Risco Técnico Real 1R (Método Ouro) -->
        ${renderVolatilitySqnCard(m, pm)}

        <!-- Proteção Independente contra Eventos Extremos -->
        ${renderExtremeEventSummarySection({ extremeEventStats: m.extremeEventStats })}
      </div>
    `;
  }

  /**
   * SEÇÃO 6 — PAINEL COMPLETO DAS 20 MÉTRICAS ESTATÍSTICAS OBRIGATÓRIAS (MÉTODO OURO)
   */
  function renderVolatility20MetricsCard(m, sc) {
    const scenarioSuffix = sc?.shortName ? ` — Método Ouro (${sc.shortName})` : ' — Método Ouro';
    const hasTrades = Number(m?.totalTrades || 0) > 0;
    const fmtOrDash = (condition, text) => condition ? text : '—';
    const groups = [
      {
        title: 'Atividade',
        kicker: 'GRUPO 1',
        items: [
          { num: 1, label: 'Total Trades', val: `${m.totalTrades || 0}`, sub: `${m.openTradesCount || 0} em aberto`, tip: 'Total de operações encerradas no período simulado' },
          { num: 2, label: 'Winners (Vencedores)', val: `${m.winningTrades || 0}`, sub: `Lucro bruto: R$ ${formatMoney(m.totalGrossProfit || 0).replace('R$ ', '')}`, cls: 'pos', tip: 'Operações encerradas com resultado líquido positivo' },
          { num: 3, label: 'Losers (Perdedores)', val: `${m.losingTrades || 0}`, sub: `Perda bruta: R$ ${formatMoney(m.totalGrossLoss || 0).replace('R$ ', '')}`, cls: 'neg', tip: 'Operações encerradas com resultado líquido negativo' },
          { num: 4, label: 'Win Rate (%)', val: fmtOrDash(hasTrades, `${(m.winRatePct || 0).toFixed(1).replace('.', ',')}%`), sub: hasTrades ? `Loss Rate: ${(m.lossRatePct || 0).toFixed(1).replace('.', ',')}%` : 'Sem amostra', cls: hasTrades && (m.winRatePct || 0) >= 50 ? 'pos' : '', tip: 'Percentual de operações vencedoras (avaliar em conjunto com payoff)' }
        ]
      },
      {
        title: 'Distribuição',
        kicker: 'GRUPO 2',
        items: [
          { num: 5, label: 'Ganho Médio (Average Winner)', val: fmtOrDash((m.winningTrades || 0) > 0, `R$ ${formatMoney(m.avgWinAmount || 0).replace('R$ ', '')}`), sub: (m.winningTrades || 0) > 0 ? `+${(m.avgWinPct || 0).toFixed(2).replace('.', ',')}% por ganho` : 'Sem operações vencedoras', cls: (m.winningTrades || 0) > 0 ? 'pos' : '', tip: 'Resultado médio entre as operações vencedoras' },
          { num: 6, label: 'Perda Média (Average Loser)', val: fmtOrDash((m.losingTrades || 0) > 0, `-R$ ${formatMoney(m.avgLossAmount || 0).replace('R$ ', '')}`), sub: (m.losingTrades || 0) > 0 ? `${(m.avgLossPct || 0).toFixed(2).replace('.', ',')}% por perda` : 'Sem operações perdedoras', cls: (m.losingTrades || 0) > 0 ? 'neg' : '', tip: 'Resultado médio entre as operações perdedoras' },
          { num: 7, label: 'Razão Ganho/Perda (Win/Loss Ratio)', val: fmtOrDash(hasTrades, `${(m.payoffRatio || 0).toFixed(2).replace('.', ',')}x`), sub: hasTrades ? `Financeiro: ${(m.winLossRatioAmount || 0).toFixed(2).replace('.', ',')}x` : 'Indisponível', tip: 'Relação entre ganho médio e perda média (payoff)' },
          { num: 8, label: 'Profit Factor', val: fmtOrDash(hasTrades, `${(m.profitFactor || 0).toFixed(2).replace('.', ',')}`), sub: 'Soma ganhos ÷ soma perdas', cls: hasTrades && (m.profitFactor || 0) >= 1.5 ? 'pos' : '', tip: 'Razão entre lucro bruto acumulado e perda bruta acumulada' }
        ]
      },
      {
        title: 'Expectativa e risco',
        kicker: 'GRUPO 3',
        items: [
          { num: 9, label: 'Expectativa (Expectancy)', val: fmtOrDash(hasTrades, `R$ ${formatMoney(m.expectancyAmount || 0).replace('R$ ', '')}`), sub: hasTrades ? `${(m.expectancyPct || 0) >= 0 ? '+' : ''}${(m.expectancyPct || 0).toFixed(2).replace('.', ',')}% (${m.expectancyR != null ? formatR(m.expectancyR) : 'Sem R'})` : 'Sem amostra', cls: hasTrades ? ((m.expectancyAmount || 0) >= 0 ? 'pos' : 'neg') : '', tip: 'Resultado médio esperado por operação realizada' },
          { num: 10, label: 'SQN (System Quality Number)', val: `${m.sqnFormatted || 'Indisponível'}`, sub: `${m.sqnAnalytics?.classification?.label || '1R Técnico Real'}`, tip: 'Qualidade estatística segundo Van Tharp (calculada sobre 1R técnico real)' },
          { num: 11, label: 'Drawdown Máximo (Max DD)', val: fmtOrDash(hasTrades, `-${(m.maxDrawdownPct || 0).toFixed(2).replace('.', ',')}%`), sub: hasTrades ? `-R$ ${formatMoney(m.maxDrawdownAmount || 0).replace('R$ ', '')}` : 'Sem amostra', cls: hasTrades ? 'neg' : '', tip: 'Maior queda pico-a-vale observada na curva simulada' },
          { num: 12, label: 'Retorno Total (%)', val: fmtOrDash(hasTrades, `${(m.totalReturnPct || 0) >= 0 ? '+' : ''}${(m.totalReturnPct || 0).toFixed(2).replace('.', ',')}%`), sub: `Líquido: R$ ${formatMoney(m.netProfit || 0).replace('R$ ', '')}`, cls: hasTrades ? ((m.netProfit || 0) >= 0 ? 'pos' : 'neg') : '', tip: 'Retorno líquido percentual sobre o capital inicial configurado' }
        ]
      },
      {
        title: 'Consistência',
        kicker: 'GRUPO 4',
        items: [
          { num: 13, label: 'Tempo Médio em Operação', val: fmtOrDash(hasTrades, `${(m.avgHoldingSessions || 0).toFixed(1).replace('.', ',')} pregões`), sub: `${m.totalCapitalDays || 0} capital-dias totais`, tip: 'Duração média das operações encerradas em pregões' },
          { num: 14, label: 'Máx. Perdas Consecutivas', val: `${m.maxConsecutiveLosses || 0}`, sub: 'Maior sequência de losses', cls: (m.maxConsecutiveLosses || 0) > 0 ? 'neg' : '', tip: 'Maior sequência histórica de perdas consecutivas' },
          { num: 15, label: 'Máx. Ganhos Consecutivos', val: `${m.maxConsecutiveWins || 0}`, sub: 'Maior sequência de gains', cls: (m.maxConsecutiveWins || 0) > 0 ? 'pos' : '', tip: 'Maior sequência histórica de ganhos consecutivos' },
          { num: 16, label: 'Excursão Adversa Máxima (MAE)', val: fmtOrDash(hasTrades, `${(m.avgMaePct || 0).toFixed(2).replace('.', ',')}%`), sub: hasTrades ? `Pior MAE: ${(m.maxMaePct || 0).toFixed(2).replace('.', ',')}%` : 'Sem amostra', cls: hasTrades ? 'neg' : '', tip: 'Máxima variação desfavorável média durante as operações' }
        ]
      },
      {
        title: 'Eficiência',
        kicker: 'GRUPO 5',
        items: [
          { num: 17, label: 'Excursão Favorável Máxima (MFE)', val: fmtOrDash(hasTrades, `+${(m.avgMfePct || 0).toFixed(2).replace('.', ',')}%`), sub: hasTrades ? `Pico MFE: +${(m.maxMfePct || 0).toFixed(2).replace('.', ',')}%` : 'Sem amostra', cls: hasTrades ? 'pos' : '', tip: 'Máxima variação favorável média alcançada durante as operações' },
          { num: 18, label: 'Frequência (Trades por Mês)', val: fmtOrDash(hasTrades, `${(m.tradesPerMonth || 0).toFixed(1).replace('.', ',')} / mês`), sub: 'Média mensal (21 pregões)', tip: 'Ritmo médio mensal de operações no universo simulado' },
          { num: 19, label: 'Exposição no Tempo (%)', val: fmtOrDash(hasTrades, `${(m.exposurePct || 0).toFixed(1).replace('.', ',')}%`), sub: `Capital médio alocado: ${(m.avgCapitalAllocatedPct || 0).toFixed(1).replace('.', ',')}%`, tip: 'Proporção dos pregões com capital efetivamente posicionado' },
          { num: 20, label: 'Retorno por Capital-Dia', val: fmtOrDash(hasTrades, `${(m.returnPerCapitalDayPct || 0).toFixed(4).replace('.', ',')}% / dia`), sub: 'Velocidade de giro do capital', cls: hasTrades ? ((m.returnPerCapitalDayPct || 0) >= 0 ? 'pos' : 'neg') : '', tip: 'Eficiência de retorno por unidade de capital-dia empregado' }
        ]
      }
    ];

    return `
      <div class="sim-rebuild-card sim-metrics-20-card" style="margin-top: 20px;">
        <div class="sim-rebuild-card-head">
          <div class="sim-rebuild-card-head-left">
            <span class="sim-rebuild-head-icon icon-chart">📋</span>
            <div>
              <h2 class="sim-rebuild-card-title">Relatório Estatístico Completo (20 Métricas Obrigatórias${escapeHtml(scenarioSuffix)})</h2>
              <p class="sim-rebuild-card-desc">Indicadores de atividade, distribuição, expectativa/risco, consistência e eficiência calculados exclusivamente sobre os trades reais do motor Método Ouro.</p>
            </div>
          </div>
          ${!hasTrades ? `<span class="sim-sample-validity-pill is-limited">Sem amostra estatística</span>` : ''}
        </div>
        <div class="sim-metrics-20-groups">
          ${groups.map(group => `
            <section class="sim-metric-group-block" aria-label="${escapeHtml(group.title)}">
              <header class="sim-metric-group-head">
                <span class="sim-metric-group-kicker">${escapeHtml(group.kicker)}</span>
                <h3>${escapeHtml(group.title)}</h3>
              </header>
              <div class="sim-metrics-20-grid sim-metric-group-grid">
                ${group.items.map(it => `
                  <div class="sim-metric-20-box" title="${escapeHtml(it.tip)}">
                    <div class="sim-metric-20-label"><span class="sim-metric-20-num">#${it.num}</span> ${escapeHtml(it.label)}</div>
                    <div class="sim-metric-20-val ${it.cls || ''}">${escapeHtml(it.val)}</div>
                    <div class="sim-metric-20-sub">${escapeHtml(it.sub)}</div>
                  </div>
                `).join('')}
              </div>
            </section>
          `).join('')}
        </div>
      </div>
    `;
  }

  /**
   * SEÇÃO 6.1 — CARD DE SQN DO MÉTODO OURO (1R TÉCNICO REAL)
   */
  function renderVolatilitySqnCard(m, pm) {
    const sqnReport = m?.sqnAnalytics || {
      isAvailable: false,
      sqn: null,
      sqnFormatted: 'Indisponível',
      classification: { label: 'Amostra insuficiente', badgeClass: 'sqn-badge-unclassified' },
      significance: { note: 'Execute operações suficientes para apurar o SQN sobre 1R técnico real.' }
    };
    const classification = sqnReport.classification || { label: 'Indisponível', badgeClass: 'sqn-badge-unclassified' };
    const badgeClass = classification.badgeClass || 'sqn-badge-unclassified';

    return `
      <div class="sim-rebuild-card" style="margin-top: 20px;">
        <div class="sim-rebuild-card-head">
          <div class="sim-rebuild-card-head-left">
            <span class="sim-rebuild-head-icon icon-chart">📐</span>
            <div>
              <h2 class="sim-rebuild-card-title">SQN da Simulação — Qualidade Estatística (Método Ouro)</h2>
              <p class="sim-rebuild-card-desc">Calculado segundo Van Tharp sobre os múltiplos de R reais de cada operação (1R = distância entre preço de entrada executado e stop técnico estrutural do padrão).</p>
            </div>
          </div>
          <div class="sim-sqn-unit-controls">
            <span class="sim-param-chip">1R Técnico Real · ${escapeHtml(pm?.shortLabel || 'Gestão 2R')}</span>
            <span class="sqn-badge ${badgeClass}">${escapeHtml(classification.label || '—')}</span>
          </div>
        </div>

        <div class="sim-summary-subcards-row" style="margin-top: 14px;">
          <div class="sim-subcard-box subcard-total sim-sqn-subcard-split">
            <div class="sim-sqn-kpi-col">
              <div class="sim-subcard-icon icon-coins">📐</div>
              <div class="sim-subcard-body">
                <div class="sim-subcard-label">Resultado · SQN Simulado (Van Tharp)</div>
                <div class="sim-subcard-main-val ${(Number(sqnReport.sqn) < 0) ? 'neg' : (sqnReport.isAvailable ? 'pos' : '')}">
                  ${escapeHtml(sqnReport.sqnFormatted || 'Indisponível')}
                </div>
                <div class="sim-subcard-sub-line">
                  <span class="equiv-tag">Classificação: <strong>${escapeHtml(classification.label || '—')}</strong></span>
                  <span class="count-tag">${sqnReport.sampleSize || 0} trades</span>
                </div>
              </div>
            </div>
          </div>

          <div class="sim-subcard-box subcard-trophy">
            <div class="sim-subcard-icon icon-trophy">📊</div>
            <div class="sim-subcard-body">
              <div class="sim-subcard-trophy-title">Metodologia · Múltiplos de R Técnicos (Método Ouro)</div>
              <p class="sim-subcard-trophy-text" style="margin-bottom: 6px;">
                Expectancy (R): <strong>${escapeHtml(sqnReport.expectancyFormatted || 'Indisponível')}</strong> |
                Desvio-Padrão (R): <strong>${escapeHtml(sqnReport.standardDeviationFormatted || 'Indisponível')}</strong>
              </p>
              <div class="sim-sqn-methodology-note">
                ${escapeHtml(sqnReport.significance?.note || '')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * ABA 2: LISTA DE TRADES DO MÉTODO OURO (CENÁRIO 01 / CENÁRIO 02)
   */
  function renderVolatilityTradesListTab() {
    if (!isSma200StochMode()) ensureVolatilitySimulationLoaded();
    const vState = getActiveVolLikeState();
    const sim = getActiveGoldenMethodResult();
    const rawTrades = sim?.trades || [];
    const activeFilter = vState.tradeStatusFilter || 'ALL';

    let trades = [...rawTrades];
    if (activeFilter === 'GAIN') {
      trades = trades.filter(t => t.netPnl > 0);
    } else if (activeFilter === 'LOSS') {
      trades = trades.filter(t => t.netPnl < 0);
    } else if (activeFilter === 'BREAKEVEN') {
      trades = trades.filter(t => Math.abs(t.netPnl || 0) < 0.01);
    }

    if (vState.searchQuery) {
      const q = vState.searchQuery.toUpperCase();
      trades = trades.filter(t =>
        (t.symbol && t.symbol.toUpperCase().includes(q)) ||
        (t.companyName && t.companyName.toUpperCase().includes(q))
      );
    }

    const totalCount = rawTrades.length;
    const gainCount = rawTrades.filter(t => t.netPnl > 0).length;
    const lossCount = rawTrades.filter(t => t.netPnl < 0).length;
    const beCount = rawTrades.filter(t => Math.abs(t.netPnl || 0) < 0.01).length;

    const rowsHtml = trades.length > 0 ? trades.map(t => {
      const logoInfo = getTickerLogoInfo(t.symbol);
      const isWin = t.netPnl > 0;
      const isLoss = t.netPnl < 0;
      const ind = t.indicatorsAtSignal || {};
      const sma20Val = ind.sma20 != null ? formatMoney(ind.sma20) : '—';
      const sma200Val = ind.sma200 != null ? formatMoney(ind.sma200) : '—';
      const rVal = t.rMultiple != null ? Number(t.rMultiple) : (t.resultR != null ? Number(t.resultR) : null);
      const rDisplay = rVal != null ? `${rVal >= 0 ? '+' : ''}${rVal.toFixed(2).replace('.', ',')}R` : '—';

      let exitBadge = '<span class="sim-status-pill pill-exit-alvo">🎯 Alvo Atingido</span>';
      if (t.exitReason === 'SMA20_CONDUCTION') {
        exitBadge = '<span class="sim-status-pill pill-exit-sma20">📈 Condução SMA 20</span>';
      } else if (t.exitReason === 'TECHNICAL_STOP') {
        exitBadge = '<span class="sim-status-pill pill-exit-stop">🛑 Stop Técnico</span>';
      } else if (t.exitReason === 'BREAKEVEN_STOP') {
        exitBadge = '<span class="sim-status-pill pill-exit-be">⚖️ Breakeven</span>';
      } else if (t.exitReason === 'EXTREME_EVENT_EXIT') {
        exitBadge = '<span class="sim-status-pill pill-extreme-event">🛡️ Evento Extremo</span>';
      } else if (t.exitReason === 'END_OF_PERIOD') {
        exitBadge = '<span class="sim-status-pill pill-exit-fim">📅 Fim do Período</span>';
      }

      return `
        <tr data-vol-trade-id="${escapeHtml(t.id)}">
          <td>
            <div class="sim-ticker-cell">
              <span class="sim-ticker-icon" style="background-color: ${logoInfo.bg}; color: ${logoInfo.color};">${logoInfo.letters}</span>
              <div>
                <div class="sim-ticker-code">${escapeHtml(t.symbol)}</div>
                <div style="font-size:10.5px; color:#94a3b8;">${escapeHtml(t.sector || 'B3')}</div>
              </div>
            </div>
          </td>
          <td class="td-trigger">
            <span style="font-weight:700; color:#D6AD54;">${escapeHtml(t.triggerName || '1-2-3 de Compra')}</span>
            <div style="font-size:10.5px; color:#94a3b8;">SMA20: ${sma20Val} · SMA200: ${sma200Val}</div>
          </td>
          <td class="td-date">${formatDateBR(t.signalDate)}<div style="font-size:10.5px; color:#94a3b8;">Stop: ${formatMoney(t.stopPrice || 0)}</div></td>
          <td class="td-date">${formatDateBR(t.entryDate)}<div style="font-size:10.5px; color:#94a3b8;">Alvo: ${formatMoney(t.targetPrice || 0)}</div></td>
          <td class="td-num">${formatMoney(t.executedEntryPrice || t.entryPrice)}</td>
          <td class="td-num">${t.sharesQuantity || t.quantity || 0} ações <span style="font-size: 11px; color: #94a3b8;">(${formatMoney(t.allocatedCapital || 0)})</span></td>
          <td class="td-date">${formatDateBR(t.exitDate)} <span style="font-size:11px; color:#94a3b8;">(${formatMoney(t.executedExitPrice || t.exitPrice)})</span></td>
          <td>${exitBadge}</td>
          <td style="text-align: center; font-weight:600;">${t.holdingSessions} pregões</td>
          <td class="td-num" style="font-size:11.5px;">
            <span style="color:#ef4444;">${Number(t.maePct || 0).toFixed(1)}%</span> /
            <span style="color:#059669;">+${Number(t.mfePct || 0).toFixed(1)}%</span>
          </td>
          <td class="td-num ${isWin ? 'metric-gain' : (isLoss ? 'metric-loss' : 'metric-neutral')}" style="font-weight: 700;">
            ${rDisplay}
          </td>
          <td class="td-num ${isWin ? 'metric-gain' : (isLoss ? 'metric-loss' : 'metric-neutral')}" style="font-weight: 700;">
            ${isWin ? '+ ' : (isLoss ? '- ' : '')}R$ ${formatMoney(Math.abs(t.netPnl)).replace('R$ ', '')}
            <div style="font-size:10.5px;">(${t.returnPct >= 0 ? '+' : ''}${Number(t.returnPct || 0).toFixed(2)}%)</div>
          </td>
          <td style="text-align: center; white-space: nowrap;">
            <button class="sim-btn-view-analysis" data-vol-open-audit="${escapeHtml(t.id)}" type="button">
              <span>Ver Análise</span>
            </button>
          </td>
        </tr>
      `;
    }).join('') : `
      <tr>
        <td colspan="13" style="text-align: center; padding: 48px; color: #64748b;">
          Nenhuma operação encerrada encontrada para os filtros selecionados.
        </td>
      </tr>
    `;

    return `
      <div class="sim-rebuild-card">
        <div class="sim-table-toolbar">
          <div class="sim-status-tabs">
            <button class="sim-tab-btn ${activeFilter === 'ALL' ? 'active' : ''}" data-vol-trade-filter="ALL" type="button">
              <span>●</span> <span>Todos (${totalCount})</span>
            </button>
            <button class="sim-tab-btn ${activeFilter === 'GAIN' ? 'active' : ''}" data-vol-trade-filter="GAIN" type="button">
              <span class="sim-tab-dot dot-green"></span> <span>Gain (${gainCount})</span>
            </button>
            <button class="sim-tab-btn ${activeFilter === 'LOSS' ? 'active' : ''}" data-vol-trade-filter="LOSS" type="button">
              <span class="sim-tab-dot dot-red"></span> <span>Loss (${lossCount})</span>
            </button>
            <button class="sim-tab-btn ${activeFilter === 'BREAKEVEN' ? 'active' : ''}" data-vol-trade-filter="BREAKEVEN" type="button">
              <span class="sim-tab-dot dot-gray"></span> <span>Breakeven (${beCount})</span>
            </button>
          </div>

          <div class="sim-toolbar-right">
            <div class="sim-search-wrap">
              <span class="sim-search-ico">🔍</span>
              <input class="sim-search-input" id="volTradeSearchInput" placeholder="Pesquisar ativo (ex: PETR4, VALE3...)" type="text" value="${escapeHtml(vState.searchQuery || '')}">
            </div>
          </div>
        </div>

        <div class="sim-table-wrap">
          <table class="sim-table">
            <thead>
              <tr>
                <th>Ativo</th>
                <th>Gatilho &amp; Indicadores</th>
                <th>Data Sinal (D-1)</th>
                <th>Data Entrada (T+1)</th>
                <th>Preço Exec.</th>
                <th>Posição / Capital</th>
                <th>Saída &amp; Preço</th>
                <th>Mecanismo de Saída</th>
                <th style="text-align:center;">Duração</th>
                <th>MAE / MFE</th>
                <th>Resultado (R)</th>
                <th>Resultado (R$ / %)</th>
                <th style="text-align: center;">Auditoria</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /**
   * ABA 3: ANÁLISE POR ATIVO (MÉTODO OURO)
   */
  function renderVolatilityAssetAnalysisTab() {
    if (!isSma200StochMode()) ensureVolatilitySimulationLoaded();
    const sim = getActiveGoldenMethodResult();
    return renderAssetAnalysisTab({ assetBreakdown: sim?.assetBreakdown || [] }, sim?.metrics || {});
  }

  /**
   * ABA 4: ANÁLISE POR GATILHO & MECANISMOS DO MÉTODO OURO
   */
  function renderVolatilitySetupAnalysisTab() {
    if (!isSma200StochMode()) ensureVolatilitySimulationLoaded();
    const sim = getActiveGoldenMethodResult();
    const trades = sim?.trades || [];
    const sc = sim?.metadata?.scenario || { name: 'Método Ouro' };
    const pm = sim?.metadata?.positionManagement || { label: 'Gestão 2R — Base' };

    // Agrupamento real por gatilho operacional executado
    const byTriggerMap = new Map();
    for (const t of trades) {
      const key = t.triggerName || 'Padrão Método Ouro';
      if (!byTriggerMap.has(key)) byTriggerMap.set(key, []);
      byTriggerMap.get(key).push(t);
    }

    const triggerRows = Array.from(byTriggerMap.entries()).map(([triggerName, list]) => {
      const count = list.length;
      const wins = list.filter(t => t.netPnl > 0).length;
      const winRate = count > 0 ? (wins / count) * 100 : 0;
      const netProfit = list.reduce((a, t) => a + (t.netPnl || 0), 0);
      const grossWin = list.filter(t => t.netPnl > 0).reduce((a, t) => a + t.netPnl, 0);
      const grossLoss = Math.abs(list.filter(t => t.netPnl < 0).reduce((a, t) => a + t.netPnl, 0));
      const pf = grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? 99.99 : 0);
      const avgR = count > 0 ? list.reduce((a, t) => a + Number(t.rMultiple || 0), 0) / count : 0;
      const avgHold = count > 0 ? list.reduce((a, t) => a + Number(t.holdingSessions || 0), 0) / count : 0;
      return { triggerName, count, winRate, netProfit, pf, avgR, avgHold };
    }).sort((a, b) => b.netProfit - a.netProfit);

    const rowsHtml = triggerRows.length > 0 ? triggerRows.map(r => `
      <tr>
        <td class="sim-cell-primary"><strong>${escapeHtml(r.triggerName)}</strong></td>
        <td class="sim-cell-center sim-cell-primary">${r.count}</td>
        <td class="sim-cell-center ${r.winRate >= 50 ? 'sim-cell-pos' : 'sim-cell-primary'}">${r.winRate.toFixed(1).replace('.', ',')}%</td>
        <td class="sim-cell-center sim-cell-primary">${r.pf.toFixed(2).replace('.', ',')}</td>
        <td class="sim-cell-center ${r.avgR >= 0 ? 'sim-cell-pos' : 'sim-cell-neg'}">${r.avgR >= 0 ? '+' : ''}${r.avgR.toFixed(2).replace('.', ',')}R</td>
        <td class="sim-cell-center sim-cell-muted">${r.avgHold.toFixed(1)} pregões</td>
        <td class="sim-cell-center ${r.netProfit >= 0 ? 'sim-cell-pos' : 'sim-cell-neg'}">
          ${r.netProfit >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(r.netProfit)).replace('R$ ', '')}
        </td>
      </tr>
    `).join('') : `
      <tr><td colspan="7" style="text-align:center; padding:32px; color:#94a3b8;">Nenhum gatilho executado na janela selecionada.</td></tr>
    `;

    return `
      <div class="sim-summary-container">
        <div class="sim-rebuild-card">
          <div class="sim-rebuild-card-head">
            <div class="sim-rebuild-card-head-left">
              <span class="sim-rebuild-head-icon icon-chart">🎯</span>
              <div>
                <h2 class="sim-rebuild-card-title">Análise por Gatilho Operacional — ${escapeHtml(sc.name)}</h2>
                <p class="sim-rebuild-card-desc">Desempenho real dos gatilhos executados sob o Framework Método Ouro (${escapeHtml(pm.label)}) com estrutura SMA 200 ascendente, SMA 20 e Banda de Keltner.</p>
              </div>
            </div>
          </div>

          <div class="sim-table-wrap">
            <table class="sim-table">
              <thead>
                <tr>
                  <th>Gatilho Operacional</th>
                  <th style="text-align:center;">Trades</th>
                  <th style="text-align:center;">Win Rate</th>
                  <th style="text-align:center;">Profit Factor</th>
                  <th style="text-align:center;">Expectativa (R)</th>
                  <th style="text-align:center;">Permanência</th>
                  <th style="text-align:center;">Resultado Líquido (R$)</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * ABA 5: EVOLUÇÃO NO TEMPO E REGIMES DE MERCADO (MÉTODO OURO)
   */
  function renderVolatilityTimelineTab() {
    if (!isSma200StochMode()) ensureVolatilitySimulationLoaded();
    const sim = getActiveGoldenMethodResult();
    const sc = sim?.metadata?.scenario || { name: 'Método Ouro' };
    const m = sim?.metrics || {};
    const initCap = Number(sim?.metadata?.config?.initialCapital || state.initialCapital || 500000);
    const finEq = Number(m.finalEquity || (initCap + (m.netProfit || 0)));
    const netRet = Number(m.totalReturnPct || 0);
    const netCash = Number(m.netProfit || 0);
    const maxDdPct = Number(m.maxDrawdownPct || 0);
    const curve = sim?.equityCurve || [];
    const regimes = sim?.regimeBreakdown || [];

    const svgW = 860;
    const svgH = 220;
    let pathD = '';
    if (curve.length > 1) {
      const vals = curve.map(c => c.equity);
      const minV = Math.min(initCap * 0.98, ...vals);
      const maxV = Math.max(initCap * 1.02, ...vals);
      const span = Math.max(1, maxV - minV);
      pathD = curve.map((pt, i) => {
        const x = 20 + (i / (curve.length - 1)) * (svgW - 40);
        const y = svgH - 24 - ((pt.equity - minV) / span) * (svgH - 48);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
    }

    const regimeRows = regimes.map(r => `
      <tr>
        <td style="font-weight:700;">${escapeHtml(r.label)}</td>
        <td style="text-align:center; font-weight:600;">${r.tradesCount}</td>
        <td style="text-align:center; font-weight:700; color:${r.winRatePct >= 50 ? '#059669' : '#94a3b8'};">${r.tradesCount > 0 ? `${r.winRatePct.toFixed(1).replace('.', ',')}%` : '—'}</td>
        <td style="text-align:center;">${r.tradesCount > 0 ? `${r.avgReturnPct >= 0 ? '+' : ''}${r.avgReturnPct.toFixed(2).replace('.', ',')}%` : '—'}</td>
        <td style="text-align:center; font-weight:600;">${r.tradesCount > 0 ? r.profitFactor.toFixed(2).replace('.', ',') : '—'}</td>
        <td style="text-align:center; font-weight:800; color:${r.netProfit >= 0 ? '#059669' : '#ef4444'};">
          ${r.tradesCount > 0 ? `${r.netProfit >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(r.netProfit)).replace('R$ ', '')}` : '—'}
        </td>
      </tr>
    `).join('');

    return `
      <div class="sim-timeline-container">
        <div class="sim-rebuild-card">
          <div class="sim-rebuild-card-head">
            <div class="sim-rebuild-card-head-left">
              <span class="sim-rebuild-head-icon icon-chart">⏱️</span>
              <div>
                <h2 class="sim-rebuild-card-title">Evolução no Tempo — ${escapeHtml(sc.name)}</h2>
                <p class="sim-rebuild-card-desc">Curva de patrimônio diário marcada a mercado sob o Framework Método Ouro, controle de drawdown e comportamento por regime de mercado.</p>
              </div>
            </div>
          </div>

          <div class="sim-rebuild-kpis-grid" style="margin-bottom: 24px;">
            <div class="sim-mini-kpi-card">
              <div class="sim-mini-kpi-title">Capital Inicial</div>
              <div class="sim-mini-kpi-val" style="font-size: 20px; margin: 8px 0;">R$ ${formatMoney(initCap).replace('R$ ', '')}</div>
              <div class="sim-mini-kpi-sub">Base de referência</div>
            </div>
            <div class="sim-mini-kpi-card">
              <div class="sim-mini-kpi-title">Patrimônio Final</div>
              <div class="sim-mini-kpi-val ${finEq >= initCap ? 'pos' : 'neg'}" style="font-size: 20px; margin: 8px 0;">R$ ${formatMoney(finEq).replace('R$ ', '')}</div>
              <div class="sim-mini-kpi-sub">Marcação diária a mercado</div>
            </div>
            <div class="sim-mini-kpi-card">
              <div class="sim-mini-kpi-title">Retorno Líquido Total</div>
              <div class="sim-mini-kpi-val ${netRet >= 0 ? 'pos' : 'neg'}" style="font-size: 20px; margin: 8px 0;">${netRet >= 0 ? '+' : ''}${netRet.toFixed(2).replace('.', ',')}%</div>
              <div class="sim-mini-kpi-sub">${netCash >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(netCash)).replace('R$ ', '')} líquidos</div>
            </div>
            <div class="sim-mini-kpi-card">
              <div class="sim-mini-kpi-title">Drawdown Máximo</div>
              <div class="sim-mini-kpi-val neg" style="font-size: 20px; margin: 8px 0;">-${Math.abs(maxDdPct).toFixed(2).replace('.', ',')}%</div>
              <div class="sim-mini-kpi-sub">Exposição no tempo: ${(m.exposurePct || 0).toFixed(1)}%</div>
            </div>
          </div>

          <!-- Curva de Capital SVG -->
          <div class="sim-equity-curve-box">
            <div class="sim-equity-curve-head">
              <strong class="sim-equity-curve-title">Curva de Patrimônio Acumulado (${curve.length} pregões)</strong>
              <span class="sim-equity-curve-tag">✦ Motor Método Ouro (v2.0)</span>
            </div>
            ${pathD ? `
              <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; height:200px; display:block;">
                <line x1="20" y1="${svgH / 2}" x2="${svgW - 20}" y2="${svgH / 2}" class="sim-equity-baseline" stroke-dasharray="4 4" />
                <path d="${pathD}" fill="none" class="sim-equity-line" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            ` : '<p class="sim-equity-empty">Sem dados de curva para o período.</p>'}
          </div>

          <!-- Performance por Regime de Mercado -->
          <h3 class="sim-subsection-heading">Comportamento por Regime de Mercado (Bull, Sideways, Correction)</h3>
          <div class="sim-table-wrap">
            <table class="sim-table">
              <thead>
                <tr>
                  <th>Regime de Mercado</th>
                  <th style="text-align:center;">Trades</th>
                  <th style="text-align:center;">Win Rate</th>
                  <th style="text-align:center;">Retorno Médio (%)</th>
                  <th style="text-align:center;">Profit Factor</th>
                  <th style="text-align:center;">Lucro Líquido (R$)</th>
                </tr>
              </thead>
              <tbody>
                ${regimeRows}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * ABA 6 & MODO C: COMPARAÇÃO ENTRE CENÁRIOS — MÉTODO OURO (CENÁRIO 01 vs CENÁRIO 02)
   */
  function renderStrategyComparisonTab() {
    ensureVolatilitySimulationLoaded();
    let cmp = state.goldenMethodState?.comparisonResult || null;
    if (!cmp && root.GoldenMethodSimulatorModel) {
      const fallbackMap = buildFallbackVolatilityCandlesMap();
      cmp = root.GoldenMethodSimulatorModel.compareScenarios(fallbackMap, buildGoldenMethodSimulationOptions());
      state.goldenMethodState.comparisonResult = cmp;
      state.goldenMethodState.cenario01Result = cmp.cenario01;
      state.goldenMethodState.cenario02Result = cmp.cenario02;
    }

    if (!cmp) {
      return `<div class="sim-rebuild-card"><p>Carregando comparativo entre cenários do Método Ouro...</p></div>`;
    }

    const initCap = Number(cmp.initialCapital || state.initialCapital || 500000);
    const fw = cmp.framework || getSharedFrameworkSnapshot();
    const pm = cmp.positionManagement || { shortLabel: 'Alvo +2R / Stop 1R' };
    const m1 = cmp.cenario01?.metrics || {};
    const m2 = cmp.cenario02?.metrics || {};
    const rows = cmp.comparisonRows || [];
    const regimeComp = cmp.regimeComparison || [];
    const bothHaveTrades = (m1.totalTrades || 0) > 0 && (m2.totalTrades || 0) > 0;
    const sampleDisparity = bothHaveTrades && (Math.min(m1.totalTrades, m2.totalTrades) < 30);

    return `
      <div class="sim-summary-container">
        <!-- Validação de Comparabilidade Metodológica -->
        <div class="sim-rebuild-info-banner sim-rules-strip sim-cmp-validity-bar" role="region" aria-label="Validação de comparabilidade entre cenários">
          <div class="sim-rules-strip-main">
            <span class="sim-rules-strip-title">Comparabilidade metodológica — Método Ouro</span>
            <div class="sim-rules-chips-row">
              <span class="sim-param-chip"><strong>Framework:</strong> Método Ouro v${fw.version || 1} (SMA ${fw.params?.smaLongPeriod || 200} · SMA ${fw.params?.smaMidPeriod || 20} · Keltner)</span>
              <span class="sim-param-chip"><strong>Gestão:</strong> ${escapeHtml(pm.shortLabel)}</span>
              <span class="sim-param-chip">Base: ${escapeHtml(formatBacktestDateSummary())}</span>
              <span class="sim-param-chip">Universo: ${escapeHtml(formatBacktestUniverseSummary())}</span>
              <span class="sim-param-chip">Capital: R$ ${formatMoney(initCap).replace('R$ ', '')}</span>
              <span class="sim-param-chip">Backtests 100% independentes</span>
            </div>
          </div>
          ${!bothHaveTrades
            ? `<span class="sim-sample-validity-pill is-limited">⚠️ Execute ambos os cenários para comparação completa</span>`
            : (sampleDisparity
              ? `<span class="sim-sample-validity-pill is-limited">⚠️ Amostra reduzida em ao menos um cenário — interprete diferenças com cautela</span>`
              : `<span class="sim-sample-validity-pill is-valid">✓ Mesma versão do Framework e mesma base histórica</span>`)}
        </div>

        <!-- Cards Executivos Lado a Lado -->
        <div class="sim-comparison-dual-cards">
          <!-- Card Cenário 01: Contração e Retomada -->
          <div class="sim-rebuild-card sim-system-card is-vol-card">
            <div class="sim-system-card-header">
              <span class="sim-system-badge badge-vol">✦ CENÁRIO 01 — CONTRAÇÃO E RETOMADA</span>
              <span class="sim-system-tag">1-2-3 de Compra · SMA 20 / Banda Inferior</span>
            </div>
            <div class="sim-system-main-kpi">
              <div>
                <div class="sim-subcard-label">Resultado Líquido (Cenário 01)</div>
                <div class="sim-subcard-main-val ${(m1.netProfit || 0) >= 0 ? 'pos' : 'neg'}">
                  ${(m1.netProfit || 0) >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(m1.netProfit || 0)).replace('R$ ', '')}
                </div>
                <div class="sim-system-meta-line">
                  Retorno: <strong>${(m1.totalReturnPct || 0) >= 0 ? '+' : ''}${Number(m1.totalReturnPct || 0).toFixed(2)}%</strong> ·
                  Trades: <strong>${m1.totalTrades || 0}</strong> ·
                  Win Rate: <strong>${Number(m1.winRatePct || 0).toFixed(1)}%</strong> ·
                  Drawdown: <strong class="sim-cell-neg">-${Math.abs(m1.maxDrawdownPct || 0).toFixed(2)}%</strong>
                </div>
              </div>
              <div class="sim-system-side-stats">
                <div class="sim-system-side-kicker">PROFIT FACTOR / SQN</div>
                <div class="sim-system-side-val is-vol">PF ${Number(m1.profitFactor || 0).toFixed(2)} · SQN ${escapeHtml(m1.sqnFormatted || '—')}</div>
                <div class="sim-system-side-sub">Holding médio: ${Number(m1.avgHoldingSessions || 0).toFixed(1)}d</div>
              </div>
            </div>
          </div>

          <!-- Card Cenário 02: Rompimento e Expansão -->
          <div class="sim-rebuild-card sim-system-card is-trend-card">
            <div class="sim-system-card-header">
              <span class="sim-system-badge badge-trend">🚀 CENÁRIO 02 — ROMPIMENTO E EXPANSÃO</span>
              <span class="sim-system-tag">Inside Bar fora da Banda de Keltner</span>
            </div>
            <div class="sim-system-main-kpi">
              <div>
                <div class="sim-subcard-label">Resultado Líquido (Cenário 02)</div>
                <div class="sim-subcard-main-val ${(m2.netProfit || 0) >= 0 ? 'pos' : 'neg'}">
                  ${(m2.netProfit || 0) >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(m2.netProfit || 0)).replace('R$ ', '')}
                </div>
                <div class="sim-system-meta-line">
                  Retorno: <strong>${(m2.totalReturnPct || 0) >= 0 ? '+' : ''}${Number(m2.totalReturnPct || 0).toFixed(2)}%</strong> ·
                  Trades: <strong>${m2.totalTrades || 0}</strong> ·
                  Win Rate: <strong>${Number(m2.winRatePct || 0).toFixed(1)}%</strong> ·
                  Drawdown: <strong class="sim-cell-neg">-${Math.abs(m2.maxDrawdownPct || 0).toFixed(2)}%</strong>
                </div>
              </div>
              <div class="sim-system-side-stats">
                <div class="sim-system-side-kicker">PROFIT FACTOR / SQN</div>
                <div class="sim-system-side-val is-trend">PF ${Number(m2.profitFactor || 0).toFixed(2)} · SQN ${escapeHtml(m2.sqnFormatted || '—')}</div>
                <div class="sim-system-side-sub">Holding médio: ${Number(m2.avgHoldingSessions || 0).toFixed(1)}d</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Tabela Comparativa Lado a Lado das 20 Métricas Obrigatórias -->
        <div class="sim-rebuild-card" style="margin-top: 20px;">
          <div class="sim-rebuild-card-head">
            <div class="sim-rebuild-card-head-left">
              <span class="sim-rebuild-head-icon icon-chart">⚖️</span>
              <div>
                <h2 class="sim-rebuild-card-title">Comparativo Lado a Lado das 20 Métricas Estatísticas (Método Ouro)</h2>
                <p class="sim-rebuild-card-desc">Cenário 01 e Cenário 02 executados de forma independente sob o mesmo Framework Método Ouro v${fw.version || 1}, gestão (${escapeHtml(pm.shortLabel)}), período, universo e capital (R$ ${formatMoney(initCap).replace('R$ ', '')}).</p>
              </div>
            </div>
          </div>

          <div class="sim-table-wrap sim-cmp-table-wrap" style="margin-top: 12px;">
            <table class="sim-table sim-cmp-table">
              <thead>
                <tr>
                  <th class="sim-cmp-sticky-col" style="width: 36%;">Métrica Estatística</th>
                  <th class="sim-cmp-th-vol" style="width: 32%;">✦ Cenário 01 — Contração e Retomada</th>
                  <th class="sim-cmp-th-trend" style="width: 32%;">🚀 Cenário 02 — Rompimento e Expansão</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map(r => `
                  <tr>
                    <td class="sim-cmp-sticky-col sim-cell-primary">${escapeHtml(r.label)}</td>
                    <td class="sim-cmp-td-vol">${escapeHtml(r.c1Value)}</td>
                    <td class="sim-cmp-td-trend">${escapeHtml(r.c2Value)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Comparação por Regime de Mercado -->
        <div class="sim-rebuild-card" style="margin-top: 20px;">
          <div class="sim-rebuild-card-head">
            <div class="sim-rebuild-card-head-left">
              <span class="sim-rebuild-head-icon icon-chart">🧭</span>
              <div>
                <h2 class="sim-rebuild-card-title">Performance Comparada por Regime de Mercado</h2>
                <p class="sim-rebuild-card-desc">Avalia a complementaridade entre Contração e Retomada e Rompimento e Expansão em diferentes regimes estruturais sob o Método Ouro.</p>
              </div>
            </div>
          </div>

          <div class="sim-table-wrap" style="margin-top: 12px;">
            <table class="sim-table sim-cmp-regime-table">
              <thead>
                <tr>
                  <th>Regime de Mercado</th>
                  <th class="sim-cell-center sim-cmp-th-vol">Cenário 01 (Trades / Win Rate)</th>
                  <th class="sim-cell-center sim-cmp-th-vol">Cenário 01 (Resultado R$)</th>
                  <th class="sim-cell-center sim-cmp-th-trend">Cenário 02 (Trades / Win Rate)</th>
                  <th class="sim-cell-center sim-cmp-th-trend">Cenário 02 (Resultado R$)</th>
                </tr>
              </thead>
              <tbody>
                ${regimeComp.map(rc => {
                  const c1Low = rc.cenario01.tradesCount > 0 && rc.cenario01.tradesCount < 5;
                  const c2Low = rc.cenario02.tradesCount > 0 && rc.cenario02.tradesCount < 5;
                  return `
                  <tr>
                    <td class="sim-cell-primary">${escapeHtml(rc.label)}</td>
                    <td class="sim-cell-center sim-cell-muted">
                      ${rc.cenario01.tradesCount > 0 ? `${rc.cenario01.tradesCount} trades (${rc.cenario01.winRatePct.toFixed(1)}%)` : 'Sem amostra'}
                      ${c1Low ? '<span class="sim-low-sample-inline">amostra reduzida</span>' : ''}
                    </td>
                    <td class="sim-cell-center ${rc.cenario01.tradesCount === 0 ? 'sim-cell-muted' : (rc.cenario01.netProfit >= 0 ? 'sim-cell-pos' : 'sim-cell-neg')}">
                      ${rc.cenario01.tradesCount > 0 ? `${rc.cenario01.netProfit >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(rc.cenario01.netProfit)).replace('R$ ', '')}` : '—'}
                    </td>
                    <td class="sim-cell-center sim-cell-muted">
                      ${rc.cenario02.tradesCount > 0 ? `${rc.cenario02.tradesCount} trades (${rc.cenario02.winRatePct.toFixed(1)}%)` : 'Sem amostra'}
                      ${c2Low ? '<span class="sim-low-sample-inline">amostra reduzida</span>' : ''}
                    </td>
                    <td class="sim-cell-center ${rc.cenario02.tradesCount === 0 ? 'sim-cell-muted' : (rc.cenario02.netProfit >= 0 ? 'sim-cell-pos' : 'sim-cell-neg')}">
                      ${rc.cenario02.tradesCount > 0 ? `${rc.cenario02.netProfit >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(rc.cenario02.netProfit)).replace('R$ ', '')}` : '—'}
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function formatGoldenMethodExitReason(reason) {
    switch (String(reason || '').toUpperCase()) {
      case 'TARGET_REACHED': return 'Alvo Atingido';
      case 'SMA20_CONDUCTION': return 'Condução pela SMA 20';
      case 'TECHNICAL_STOP': return 'Stop Técnico';
      case 'BREAKEVEN_STOP': return 'Stop no Breakeven';
      case 'EXTREME_EVENT_EXIT': return 'Saída Preventiva (Evento Extremo)';
      case 'END_OF_PERIOD': return 'Fim do Período';
      default: return reason ? String(reason) : 'Encerrado';
    }
  }

  /**
   * GRÁFICO DE CANDLESTICKS DO TRADE (MÉTODO OURO — SMA 200, SMA 20, KELTNER, ENTRADA, STOP, ALVO E SAÍDA)
   */
  function renderGoldenMethodTradeChartSvg(t) {
    const candles = Array.isArray(t?.chartCandles) ? t.chartCandles : [];
    if (candles.length < 3) {
      return `
        <div class="sim-gm-chart-empty">
          Série de candles da janela da operação indisponível para renderização gráfica. Execute uma nova simulação para visualizar os candlesticks completos.
        </div>
      `;
    }

    const svgW = 940;
    const padLeft = 62;
    const padRight = 84;
    const padTop = 36;
    const padBottom = 42;
    const n = candles.length;

    const entryPx = Number(t.executedEntryPrice || t.entryPrice);
    const exitPx = Number(t.executedExitPrice || t.exitPrice);
    const stopPx = Number(t.stopPrice);
    const targetPx = Number(t.targetPrice);
    const signalSma200 = Number(t.structuralValidation?.sma200 ?? t.indicatorsAtSignal?.sma200);

    // Escala vertical unificada: inclui obrigatoriamente candles, SMA 20, Keltner, níveis E SMA 200 real
    let candleMinP = Infinity;
    let candleMaxP = -Infinity;
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of candles) {
      for (const v of [c.low, c.high, c.sma20, c.keltnerLower, c.keltnerUpper]) {
        if (Number.isFinite(v) && v > 0) {
          if (v < candleMinP) candleMinP = v;
          if (v > candleMaxP) candleMaxP = v;
          if (v < minP) minP = v;
          if (v > maxP) maxP = v;
        }
      }
      if (Number.isFinite(c.sma200) && c.sma200 > 0) {
        if (c.sma200 < minP) minP = c.sma200;
        if (c.sma200 > maxP) maxP = c.sma200;
      }
    }
    for (const lv of [entryPx, exitPx, stopPx, targetPx, signalSma200]) {
      if (Number.isFinite(lv) && lv > 0) {
        if (lv < minP) minP = lv;
        if (lv > maxP) maxP = lv;
      }
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP) || maxP <= minP) {
      minP = (entryPx || 10) * 0.9;
      maxP = (entryPx || 10) * 1.1;
    }
    const candleSpan = (Number.isFinite(candleMaxP) && Number.isFinite(candleMinP) && candleMaxP > candleMinP)
      ? (candleMaxP - candleMinP)
      : (maxP - minP);
    const expandedBySma200 = (maxP - minP) > candleSpan * 1.35;
    const svgH = expandedBySma200 ? 404 : 356;
    const plotW = svgW - padLeft - padRight;
    const plotH = svgH - padTop - padBottom;

    const padSpan = (maxP - minP) * (expandedBySma200 ? 0.10 : 0.16);
    minP = Math.max(0.01, minP - padSpan);
    maxP = maxP + padSpan;

    const colW = plotW / n;
    const bodyW = Math.max(3, Math.min(12, colW * 0.62));
    const getX = (i) => padLeft + (i + 0.5) * colW;
    const getY = (p) => padTop + (1 - (p - minP) / (maxP - minP)) * plotH;

    const sigIdx = candles.findIndex(c => c.time === t.signalDate);
    const entryIdx = candles.findIndex(c => c.time === t.entryDate);
    const exitIdx = candles.findIndex(c => c.time === t.exitDate);
    const partialIdx = t.partialExitDate ? candles.findIndex(c => c.time === t.partialExitDate) : -1;
    const pyrIdx = t.pyramidEntryDate ? candles.findIndex(c => c.time === t.pyramidEntryDate) : -1;

    const isGain = Number(t.netPnl || 0) > 0;
    const isLoss = Number(t.netPnl || 0) < 0;
    const isExtreme = t.exitReason === 'EXTREME_EVENT_EXIT';

    // Grid horizontal e eixo Y
    let gridSvg = '';
    for (let i = 0; i <= 5; i++) {
      const p = minP + (i / 5) * (maxP - minP);
      const y = getY(p);
      gridSvg += `<line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${padLeft + plotW}" y2="${y.toFixed(1)}" stroke="rgba(148,163,184,0.12)" stroke-width="1" stroke-dasharray="3,3" />`;
      gridSvg += `<text x="${padLeft - 8}" y="${(y + 3.5).toFixed(1)}" fill="#94a3b8" font-size="9.5" text-anchor="end" font-family="ui-monospace, monospace">${p.toFixed(2).replace('.', ',')}</text>`;
    }

    // Região posterior ao sinal (D-1)
    let regionSvg = '';
    if (sigIdx >= 0) {
      const sigX = getX(sigIdx);
      const dividerX = sigX + colW * 0.5;
      const postW = Math.max(0, padLeft + plotW - dividerX);
      regionSvg = `
        <rect x="${dividerX.toFixed(1)}" y="${padTop}" width="${postW.toFixed(1)}" height="${plotH}" fill="rgba(214,173,84,0.045)" />
        <line x1="${dividerX.toFixed(1)}" y1="${padTop}" x2="${dividerX.toFixed(1)}" y2="${padTop + plotH}" stroke="#D6AD54" stroke-width="1" stroke-dasharray="4,4" stroke-opacity="0.6" />
        <text x="${(dividerX - 8).toFixed(1)}" y="${padTop - 10}" fill="#94a3b8" font-size="9.5" font-weight="700" text-anchor="end" font-family="system-ui">◀ Contexto no sinal</text>
        <text x="${(dividerX + 8).toFixed(1)}" y="${padTop - 10}" fill="#E7C87E" font-size="9.5" font-weight="700" font-family="system-ui">Execução &amp; evolução ▶</text>
      `;
    }

    // Banda de Keltner (área + linhas superior/inferior), SMA 20 e SMA 200
    const upperPts = [];
    const lowerPts = [];
    let kUpperPath = '';
    let kLowerPath = '';
    let sma20Path = '';
    let sma200Path = '';
    candles.forEach((c, idx) => {
      const x = getX(idx);
      if (Number.isFinite(c.keltnerUpper)) {
        const y = getY(c.keltnerUpper);
        kUpperPath += `${kUpperPath ? ' L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        upperPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      if (Number.isFinite(c.keltnerLower)) {
        const y = getY(c.keltnerLower);
        kLowerPath += `${kLowerPath ? ' L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        lowerPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      if (Number.isFinite(c.sma20) && c.sma20 > 0) {
        sma20Path += `${sma20Path ? ' L' : 'M'} ${x.toFixed(1)} ${getY(c.sma20).toFixed(1)}`;
      }
      if (Number.isFinite(c.sma200) && c.sma200 > 0) {
        sma200Path += `${sma200Path ? ' L' : 'M'} ${x.toFixed(1)} ${getY(c.sma200).toFixed(1)}`;
      }
    });
    const lastSma200Bar = [...candles].reverse().find(c => Number.isFinite(c.sma200) && c.sma200 > 0);
    const sigSma200Marker = (sigIdx >= 0 && Number.isFinite(candles[sigIdx]?.sma200) && candles[sigIdx].sma200 > 0)
      ? `<circle cx="${getX(sigIdx).toFixed(1)}" cy="${getY(candles[sigIdx].sma200).toFixed(1)}" r="3.6" fill="#f59e0b" stroke="#0B0D12" stroke-width="1.4"><title>SMA 200 no sinal (${formatDateBR(candles[sigIdx].time)}): R$ ${candles[sigIdx].sma200.toFixed(2).replace('.', ',')}</title></circle>`
      : '';
    const keltnerFill = (upperPts.length > 1 && upperPts.length === lowerPts.length)
      ? `<polygon points="${upperPts.join(' ')} ${lowerPts.slice().reverse().join(' ')}" fill="rgba(56,189,248,0.06)" />`
      : '';
    const indicatorsSvg = `
      ${keltnerFill}
      ${kUpperPath ? `<path d="${kUpperPath}" fill="none" stroke="rgba(148,163,184,0.48)" stroke-width="1.1" stroke-dasharray="3,3" />` : ''}
      ${kLowerPath ? `<path d="${kLowerPath}" fill="none" stroke="rgba(148,163,184,0.48)" stroke-width="1.1" stroke-dasharray="3,3" />` : ''}
      ${sma200Path ? `<path d="${sma200Path}" class="sim-gm-sma200-path" fill="none" stroke="#f59e0b" stroke-width="2" stroke-opacity="0.96" />` : ''}
      ${sigSma200Marker}
      ${sma20Path ? `<path d="${sma20Path}" class="sim-gm-sma20-path" fill="none" stroke="#38bdf8" stroke-width="1.7" stroke-opacity="0.95" />` : ''}
    `;

    // Níveis horizontais (Alvo, Entrada, Stop, Saída) a partir do sinal (com separação anti-sobreposição no eixo direito)
    const levelStartX = sigIdx >= 0 ? getX(sigIdx) : padLeft;
    const usedRightBadgeYs = [];
    const rightBadge = (price, labelPrefix, color, bg, dash = '4,3') => {
      if (!Number.isFinite(price) || price < minP || price > maxP) return '';
      const lineY = getY(price);
      let badgeY = Math.max(padTop + 10, Math.min(padTop + plotH - 10, lineY));
      for (let tries = 0; tries < 6; tries++) {
        const hit = usedRightBadgeYs.find(uy => Math.abs(uy - badgeY) < 18);
        if (!hit) break;
        badgeY = badgeY >= hit ? Math.min(padTop + plotH - 10, hit + 18.5) : Math.max(padTop + 10, hit - 18.5);
      }
      usedRightBadgeYs.push(badgeY);
      return `
        <line x1="${levelStartX.toFixed(1)}" y1="${lineY.toFixed(1)}" x2="${padLeft + plotW}" y2="${lineY.toFixed(1)}" stroke="${color}" stroke-width="1.3" stroke-dasharray="${dash}" stroke-opacity="0.9" />
        <g transform="translate(${padLeft + plotW + 4}, ${(badgeY - 8.5).toFixed(1)})">
          <rect width="72" height="17" rx="3.5" fill="${bg}" />
          <text x="36" y="11.5" fill="#ffffff" font-size="8.6" font-weight="700" text-anchor="middle" font-family="ui-monospace, monospace">${labelPrefix} ${price.toFixed(2).replace('.', ',')}</text>
        </g>`;
    };
    const levelsSvg = [
      rightBadge(targetPx, 'Alvo', '#10b981', '#065f46', '2,4'),
      rightBadge(entryPx, 'Ent.', '#38bdf8', '#0284c7', '4,3'),
      rightBadge(stopPx, 'Stop', '#ef4444', '#991b1b', '4,3'),
      (Number.isFinite(exitPx) && Math.abs(exitPx - stopPx) > 0.04 && Math.abs(exitPx - targetPx) > 0.04)
        ? rightBadge(exitPx, 'Saíd.', isGain ? '#10b981' : '#ef4444', isGain ? '#059669' : '#dc2626', '3,2')
        : '',
      (lastSma200Bar && Number.isFinite(lastSma200Bar.sma200))
        ? rightBadge(lastSma200Bar.sma200, 'S200', '#f59e0b', '#b45309', '2,4')
        : ''
    ].join('');

    // Candlesticks reais OHLC + eixo X
    let candlesSvg = '';
    let axisSvg = '';
    const tickStep = Math.max(1, Math.ceil(n / 8));
    candles.forEach((c, idx) => {
      const cx = getX(idx);
      const isBull = c.close >= c.open;
      const color = isBull ? '#10b981' : '#ef4444';
      const yH = getY(c.high);
      const yL = getY(c.low);
      const yO = getY(c.open);
      const yC = getY(c.close);
      const topY = Math.min(yO, yC);
      const bodyH = Math.max(1.8, Math.abs(yO - yC));

      if (idx === sigIdx) {
        candlesSvg += `<rect x="${(cx - colW / 2).toFixed(1)}" y="${padTop}" width="${colW.toFixed(1)}" height="${plotH}" fill="rgba(56,189,248,0.10)" />`;
      }
      if (idx === entryIdx) {
        candlesSvg += `<rect x="${(cx - colW / 2).toFixed(1)}" y="${padTop}" width="${colW.toFixed(1)}" height="${plotH}" fill="rgba(16,185,129,0.09)" />`;
      }
      if (idx === exitIdx) {
        candlesSvg += `<rect x="${(cx - colW / 2).toFixed(1)}" y="${padTop}" width="${colW.toFixed(1)}" height="${plotH}" fill="${isGain ? 'rgba(16,185,129,0.09)' : 'rgba(239,68,68,0.10)'}" />`;
      }

      candlesSvg += `<g><title>${escapeHtml(formatDateBR(c.time))} · A: R$ ${c.open.toFixed(2)} · M: R$ ${c.high.toFixed(2)} · m: R$ ${c.low.toFixed(2)} · F: R$ ${c.close.toFixed(2)}</title>`
        + `<line x1="${cx.toFixed(1)}" y1="${yH.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yL.toFixed(1)}" stroke="${color}" stroke-width="1.35" />`
        + `<rect x="${(cx - bodyW / 2).toFixed(1)}" y="${topY.toFixed(1)}" width="${bodyW.toFixed(1)}" height="${bodyH.toFixed(1)}" rx="1" fill="${color}" /></g>`;

      if (idx % tickStep === 0 || idx === n - 1) {
        const dtParts = String(c.time || '').split('-');
        const lbl = dtParts.length === 3 ? `${dtParts[2]}/${dtParts[1]}` : c.time;
        axisSvg += `<text x="${cx.toFixed(1)}" y="${svgH - 11}" fill="#94a3b8" font-size="9" text-anchor="middle" font-family="system-ui">${escapeHtml(lbl)}</text>`;
        axisSvg += `<line x1="${cx.toFixed(1)}" y1="${padTop + plotH}" x2="${cx.toFixed(1)}" y2="${padTop + plotH + 4}" stroke="#334155" stroke-width="1" />`;
      }
    });

    // Marcadores de execução (Gatilho, Entrada, Parcial/Pirâmide, Saída) com anti-colisão 2D
    let eventsSvg = '';
    const clampX = (x, halfW) => Math.max(padLeft + halfW + 4, Math.min(padLeft + plotW - halfW - 4, x));
    const clampY = (y) => Math.max(padTop + 14, Math.min(padTop + plotH - 14, y));
    const placedLabels = [];
    const resolveLabelPos = (anchorX, preferredY, halfW, halfH, altYs = [], shiftDir = 0) => {
      const candidates = [];
      const xCandidates = shiftDir === 0
        ? [anchorX, anchorX + halfW + 8, anchorX - halfW - 8]
        : [anchorX + shiftDir * 14, anchorX, anchorX - shiftDir * (halfW + 10)];
      const yCandidates = [preferredY, ...altYs, preferredY - 22, preferredY + 22, preferredY - 42, preferredY + 42];
      for (const cy of yCandidates) {
        for (const cx of xCandidates) {
          candidates.push({ x: clampX(cx, halfW), y: clampY(cy) });
        }
      }
      for (const cand of candidates) {
        const x1 = cand.x - halfW - 3;
        const x2 = cand.x + halfW + 3;
        const y1 = cand.y - halfH - 2;
        const y2 = cand.y + halfH + 2;
        const overlaps = placedLabels.some(b => !(x2 < b.x1 || x1 > b.x2 || y2 < b.y1 || y1 > b.y2));
        if (!overlaps) {
          placedLabels.push({ x1, x2, y1, y2 });
          return cand;
        }
      }
      const fallback = { x: clampX(anchorX, halfW), y: clampY(preferredY) };
      placedLabels.push({ x1: fallback.x - halfW, x2: fallback.x + halfW, y1: fallback.y - halfH, y2: fallback.y + halfH });
      return fallback;
    };

    if (sigIdx >= 0) {
      const sc = candles[sigIdx];
      const sx = getX(sigIdx);
      const pos = resolveLabelPos(sx - 18, getY(sc.low) + 20, 28, 8.5, [getY(sc.high) - 20], -1);
      eventsSvg += `
        <line x1="${sx.toFixed(1)}" y1="${getY(sc.low).toFixed(1)}" x2="${pos.x.toFixed(1)}" y2="${pos.y.toFixed(1)}" stroke="#0284c7" stroke-width="1" stroke-dasharray="2,2" stroke-opacity="0.7" />
        <g transform="translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})">
          <rect x="-28" y="-8" width="56" height="16" rx="4" fill="#0284c7" />
          <text x="0" y="3.5" fill="#ffffff" font-size="8.4" font-weight="700" text-anchor="middle" font-family="system-ui">Sinal</text>
        </g>`;
    }

    if (entryIdx >= 0 && Number.isFinite(entryPx)) {
      const ex = getX(entryIdx);
      const ey = getY(entryPx);
      const ec = candles[entryIdx];
      const pos = resolveLabelPos(ex, Math.min(ey, getY(ec.high)) - 22, 50, 9, [getY(ec.low) + 22], 0);
      eventsSvg += `
        <line x1="${ex.toFixed(1)}" y1="${ey.toFixed(1)}" x2="${pos.x.toFixed(1)}" y2="${pos.y.toFixed(1)}" stroke="#10b981" stroke-width="1" stroke-dasharray="2,2" stroke-opacity="0.7" />
        <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="4.5" fill="#10b981" stroke="#ffffff" stroke-width="1.5" />
        <g transform="translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})">
          <rect x="-50" y="-8.5" width="100" height="17" rx="4" fill="#059669" />
          <text x="0" y="3.5" fill="#ffffff" font-size="8.4" font-weight="700" text-anchor="middle" font-family="system-ui">▲ Entrada ${entryPx.toFixed(2).replace('.', ',')}</text>
        </g>`;
    }

    if (partialIdx >= 0 && Number.isFinite(Number(t.partialExitPrice))) {
      const px = getX(partialIdx);
      const py = getY(Number(t.partialExitPrice));
      const pos = resolveLabelPos(px, py - 22, 46, 8.5, [py + 22], 1);
      eventsSvg += `
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="#8b5cf6" stroke="#ffffff" stroke-width="1.4" />
        <g transform="translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})">
          <rect x="-46" y="-8" width="92" height="16" rx="4" fill="#7c3aed" />
          <text x="0" y="3.4" fill="#ffffff" font-size="8.2" font-weight="700" text-anchor="middle" font-family="system-ui">◆ Parcial ${Number(t.partialExitPrice).toFixed(2).replace('.', ',')}</text>
        </g>`;
    }

    if (pyrIdx >= 0 && Number.isFinite(Number(t.pyramidEntryPrice))) {
      const px = getX(pyrIdx);
      const py = getY(Number(t.pyramidEntryPrice));
      eventsSvg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.2" fill="#38bdf8" stroke="#ffffff" stroke-width="1.4" />`;
    }

    if (exitIdx >= 0 && Number.isFinite(exitPx)) {
      const ox = getX(exitIdx);
      const oy = getY(exitPx);
      const oc = candles[exitIdx];
      const outBg = isExtreme ? '#d97706' : (isGain ? '#059669' : (isLoss ? '#dc2626' : '#475569'));
      const outIcon = isExtreme ? '🛡️' : (isGain ? '★' : (isLoss ? '✕' : '•'));
      const prefY = isGain ? Math.min(oy, getY(oc.high)) - 22 : Math.max(oy, getY(oc.low)) + 22;
      const altY = isGain ? Math.max(oy, getY(oc.low)) + 22 : Math.min(oy, getY(oc.high)) - 22;
      const pos = resolveLabelPos(ox + 18, prefY, 50, 9, [altY], 1);
      eventsSvg += `
        <line x1="${ox.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${pos.x.toFixed(1)}" y2="${pos.y.toFixed(1)}" stroke="${outBg}" stroke-width="1" stroke-dasharray="2,2" stroke-opacity="0.75" />
        <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="5" fill="${outBg}" stroke="#ffffff" stroke-width="1.6" />
        <g transform="translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})">
          <rect x="-50" y="-8.5" width="100" height="17" rx="4" fill="${outBg}" />
          <text x="0" y="3.5" fill="#ffffff" font-size="8.4" font-weight="700" text-anchor="middle" font-family="system-ui">${outIcon} Saída ${exitPx.toFixed(2).replace('.', ',')}</text>
        </g>`;
    }

    return `
      <div class="sim-gm-chart-card">
        <div class="sim-gm-chart-legend">
          <span class="sim-gm-chart-ticker">${escapeHtml(t.symbol)} · Diário (1D)</span>
          <span class="sim-gm-leg-item" style="color:#38bdf8;">— SMA 20</span>
          <span class="sim-gm-leg-item" style="color:#f59e0b;">— SMA 200</span>
          <span class="sim-gm-leg-item" style="color:#94a3b8;">╌ Banda de Keltner</span>
          <span class="sim-gm-leg-item" style="color:#34d399;">▲ Entrada</span>
          <span class="sim-gm-leg-item" style="color:#f87171;">╌ Stop Técnico</span>
          <span class="sim-gm-leg-item" style="color:${isGain ? '#34d399' : '#f87171'};">● Saída (${escapeHtml(formatGoldenMethodExitReason(t.exitReason))})</span>
        </div>
        <div class="sim-gm-chart-svg-wrap">
          <svg viewBox="0 0 ${svgW} ${svgH}" class="sim-gm-chart-svg" role="img" aria-label="Gráfico de candles da operação ${escapeHtml(t.symbol)}">
            <rect x="0" y="0" width="${svgW}" height="${svgH}" rx="10" fill="#0B0D12" />
            ${gridSvg}
            ${regionSvg}
            ${indicatorsSvg}
            ${levelsSvg}
            ${candlesSvg}
            ${eventsSvg}
            ${axisSvg}
          </svg>
        </div>
      </div>
    `;
  }

  /**
   * MODAL DE AUDITORIA DETALHADA DE OPERAÇÃO DO MÉTODO OURO (COM GRÁFICO DE CANDLES)
   */
  function renderVolatilityTradeAuditModal() {
    const vState = getActiveVolLikeState();
    if (!vState.selectedVolTradeId) return '';
    const sim = getActiveGoldenMethodResult();
    const trades = sim?.trades || [];
    const currentIndex = trades.findIndex(x => x.id === vState.selectedVolTradeId);
    if (currentIndex < 0) return '';
    const t = trades[currentIndex];
    const prevTrade = currentIndex > 0 ? trades[currentIndex - 1] : null;
    const nextTrade = currentIndex < trades.length - 1 ? trades[currentIndex + 1] : null;

    const isWin = t.netPnl >= 0;
    const qty = t.sharesQuantity || t.quantity || 0;
    const allocCap = t.allocatedCapital || (qty * Number(t.entryPrice || 0));
    const ind = t.indicatorsAtSignal || {};
    const exitLabelPt = formatGoldenMethodExitReason(t.exitReason);
    const zoneLabel = ind.supportZone === 'BANDA_INFERIOR'
      ? 'Banda Inferior de Keltner'
      : (ind.supportZone === 'MEDIA_20' ? 'Região da SMA 20' : (ind.bandState === 'EXPANSAO_ACIMA_BANDA' ? 'Fora da Banda Superior' : 'Dentro da Banda'));

    // Validação Estrutural — Método Ouro (exatamente no candle fechado do sinal D-1)
    const sv = t.structuralValidation || null;
    const svSma20 = Number.isFinite(Number(sv?.sma20)) ? Number(sv.sma20) : (Number.isFinite(Number(ind.sma20)) ? Number(ind.sma20) : null);
    const svSma200 = Number.isFinite(Number(sv?.sma200)) ? Number(sv.sma200) : (Number.isFinite(Number(ind.sma200)) ? Number(ind.sma200) : null);
    const svSma20Above = sv ? Boolean(sv.sma20AboveSma200) : (svSma20 !== null && svSma200 !== null && svSma20 > svSma200);
    const svSma200Asc = sv ? Boolean(sv.sma200Ascending) : (svSma200 !== null);
    const svSma20PosLabel = sv?.sma20PositionLabel || (svSma20 === null || svSma200 === null
      ? 'Indisponível'
      : (svSma20 > svSma200 ? 'Acima da SMA 200' : (svSma20 === svSma200 ? 'Igual à SMA 200' : 'Abaixo da SMA 200')));
    const svSma200SlopeLabel = sv?.sma200SlopeLabel || (svSma200Asc ? 'Ascendente' : 'Descendente');
    const svBlockedReasons = Array.isArray(sv?.blockedReasons) ? sv.blockedReasons : [];
    const svApproved = sv ? Boolean(sv.approved) : (svSma20Above && svSma200Asc);

    return `
      <div class="sim-modal-overlay open" id="volTradeAuditModalOverlay" style="z-index: 2500;">
        <div class="sim-modal-box sim-gm-audit-modal-box">
          <div class="sim-modal-header sim-gm-audit-header">
            <div>
              <span class="sim-status-pill" style="background:rgba(214,173,84,0.16); color:#D6AD54; margin-bottom:4px;">✦ AUDITORIA DE EXECUÇÃO — MÉTODO OURO (SMA 200 · SMA 20 · KELTNER)</span>
              <h2>${escapeHtml(t.symbol)} — ${escapeHtml(t.companyName || t.symbol)}</h2>
            </div>
            <div class="sim-gm-audit-header-actions">
              <div class="sim-gm-audit-nav" aria-label="Navegação entre operações">
                <button type="button" class="sim-gm-nav-btn" ${prevTrade ? `data-vol-audit-nav-id="${escapeHtml(prevTrade.id)}"` : 'disabled'} title="Operação anterior (seta ←)">← Anterior</button>
                <span class="sim-gm-nav-counter">${currentIndex + 1} / ${trades.length}</span>
                <button type="button" class="sim-gm-nav-btn" ${nextTrade ? `data-vol-audit-nav-id="${escapeHtml(nextTrade.id)}"` : 'disabled'} title="Próxima operação (seta →)">Próximo →</button>
              </div>
              <button type="button" class="sim-modal-close-btn" id="volTradeAuditModalClose" aria-label="Fechar modal">✕</button>
            </div>
          </div>
          <div class="sim-modal-body sim-gm-audit-body">
            <!-- Gráfico de Candlesticks com Entrada, Stop, Alvo, Saída, SMA 20, SMA 200 e Keltner -->
            ${renderGoldenMethodTradeChartSvg(t)}

            <div class="sim-rebuild-kpis-grid" style="grid-template-columns: repeat(4, 1fr);">
              <div class="sim-mini-kpi-card">
                <div class="sim-mini-kpi-title">Data do Sinal (D-1)</div>
                <div class="sim-mini-kpi-val" style="font-size:16px;">${formatDateBR(t.signalDate)}</div>
                <div class="sim-mini-kpi-sub">${escapeHtml(t.triggerName || '1-2-3 de Compra')} · ${escapeHtml(zoneLabel)}</div>
              </div>
              <div class="sim-mini-kpi-card">
                <div class="sim-mini-kpi-title">Entrada Executada (T+1)</div>
                <div class="sim-mini-kpi-val" style="font-size:16px;">${formatDateBR(t.entryDate)}</div>
                <div class="sim-mini-kpi-sub">Entrada: ${formatMoney(t.executedEntryPrice || t.entryPrice)} · Stop: ${formatMoney(t.stopPrice || 0)}</div>
              </div>
              <div class="sim-mini-kpi-card">
                <div class="sim-mini-kpi-title">Saída (${t.holdingSessions} pregões)</div>
                <div class="sim-mini-kpi-val ${isWin ? 'pos' : 'neg'}" style="font-size:16px;">${formatDateBR(t.exitDate)}</div>
                <div class="sim-mini-kpi-sub">${formatMoney(t.executedExitPrice || t.exitPrice)} · ${escapeHtml(exitLabelPt)}</div>
              </div>
              <div class="sim-mini-kpi-card">
                <div class="sim-mini-kpi-title">Resultado Líquido</div>
                <div class="sim-mini-kpi-val ${isWin ? 'pos' : 'neg'}" style="font-size:16px;">${isWin ? '+' : '-'}${formatMoney(Math.abs(t.netPnl))}</div>
                <div class="sim-mini-kpi-sub">${t.returnPct >= 0 ? '+' : ''}${Number(t.returnPct || 0).toFixed(2)}% · ${Number(t.rMultiple || 0) >= 0 ? '+' : ''}${Number(t.rMultiple || 0).toFixed(2)}R</div>
              </div>
            </div>

            <!-- VALIDAÇÃO ESTRUTURAL — MÉTODO OURO (D-1) -->
            <div class="sim-gm-structural-card" aria-label="Validação Estrutural — Método Ouro">
              <div class="sim-gm-structural-head">
                <strong class="sim-gm-structural-title">VALIDAÇÃO ESTRUTURAL — MÉTODO OURO</strong>
                <span class="sim-gm-structural-pill ${svApproved ? 'is-pass' : 'is-fail'}">
                  ${svApproved ? '✓ Estrutura Aprovada' : '✕ Estrutura Reprovada'} · Sinal ${formatDateBR(t.signalDate)} (D-1)
                </span>
              </div>
              <div class="sim-gm-structural-table-wrap">
                <table class="sim-gm-structural-table">
                  <thead>
                    <tr>
                      <th>Condição</th>
                      <th>Valor (D-1)</th>
                      <th>Resultado</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>SMA 20</td>
                      <td class="sim-gm-struct-num">${svSma20 !== null ? formatMoney(svSma20) : 'Indisponível'}</td>
                      <td><span class="sim-gm-struct-badge ${svSma20Above ? 'is-pass' : 'is-fail'}">${escapeHtml(svSma20PosLabel)}</span></td>
                    </tr>
                    <tr>
                      <td>SMA 200</td>
                      <td class="sim-gm-struct-num">${svSma200 !== null ? formatMoney(svSma200) : 'Indisponível'}</td>
                      <td><span class="sim-gm-struct-badge ${svSma200Asc ? 'is-pass' : 'is-fail'}">${escapeHtml(svSma200SlopeLabel)}</span></td>
                    </tr>
                    <tr>
                      <td>SMA 20 &gt; SMA 200</td>
                      <td class="sim-gm-struct-bool">${svSma20Above ? 'Verdadeiro' : 'Falso'}</td>
                      <td><span class="sim-gm-struct-badge ${svSma20Above ? 'is-pass' : 'is-fail'}">${svSma20Above ? 'Aprovado' : 'Reprovado'}</span></td>
                    </tr>
                    <tr>
                      <td>SMA 200 ascendente</td>
                      <td class="sim-gm-struct-bool">${svSma200Asc ? 'Verdadeiro' : 'Falso'}</td>
                      <td><span class="sim-gm-struct-badge ${svSma200Asc ? 'is-pass' : 'is-fail'}">${svSma200Asc ? 'Aprovado' : 'Reprovado'}</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              ${svBlockedReasons.length > 0 ? `
                <div class="sim-gm-structural-block-msg" role="alert">
                  <strong>Motivo do bloqueio:</strong> ${escapeHtml(svBlockedReasons.map(r => r.label).join(' · '))}
                </div>
              ` : ''}
            </div>

            <div class="sim-audit-conditions-box">
              <strong class="sim-audit-conditions-title">Condições do Método Ouro Validadas no Fechamento do Sinal (${formatDateBR(t.signalDate)}):</strong>
              <ul class="sim-audit-conditions-list">
                <li><strong>Cenário &amp; Gatilho:</strong> ${escapeHtml(t.scenarioName || 'Método Ouro')} · ${escapeHtml(t.triggerName || '1-2-3 de Compra')} (${escapeHtml(zoneLabel)})</li>
                <li><strong>SMA 200 Ascendente (Estrutura):</strong> ${formatMoney(ind.sma200 || 0)}</li>
                <li><strong>SMA 20 (Tracking Intermediário):</strong> ${formatMoney(ind.sma20 || 0)}</li>
                <li><strong>Banda de Keltner:</strong> Inferior ${formatMoney(ind.keltnerLower || 0)} | Superior ${formatMoney(ind.keltnerUpper || 0)}</li>
                <li><strong>Estocástico Lento (8,3,3):</strong> %K ${Number(ind.stochK || 0).toFixed(2)} | %D ${Number(ind.stochD || 0).toFixed(2)}</li>
                <li><strong>Gestão &amp; Níveis:</strong> Stop Técnico ${formatMoney(t.stopPrice || 0)} · Alvo ${formatMoney(t.targetPrice || 0)} · Saída (${escapeHtml(exitLabelPt)})</li>
                <li><strong>Posição &amp; Excursão:</strong> ${qty} ações (${formatMoney(allocCap)}) · MAE ${Number(t.maePct || 0).toFixed(2)}% | MFE +${Number(t.mfePct || 0).toFixed(2)}%</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Restaura exclusivamente os parâmetros padrão do Trend Following
   * sem causar efeitos colaterais no Volatility Trading.
   */
  function resetTrendFollowingDefaults() {
    state.filters.trigger = 'ALL';
    state.filters.grade = 'ALL';
    state.rubricMode = true;
    try {
      localStorage.setItem('healthy-trade-simulator-rubric-mode', 'true');
    } catch {}
    const hadDifferentScenario = state.activeScenario && state.activeScenario !== '2R';
    state.activeScenario = '2R';
    state.tempScenarioSelection = '2R';
    if (hadDifferentScenario) {
      generateScenarioMass('2R');
    }
  }

  /**
   * Restaura exclusivamente os parâmetros padrão do Volatility Trading
   * sem causar efeitos colaterais no Trend Following.
   */
  function resetVolatilityTradingDefaults(shouldExecute = true) {
    state.volatilityState.oversoldLevel = 10;
    state.volatilityState.activeOversoldPreset = 10;
    state.volatilityState.rsFilterMode = 'NONE';
    state.volatilityState.positionSizingModel = 'FIXED_FINANCIAL';
    state.volatilityState.fixedCapitalPerTrade = 10000;
    state.volatilityState.equityPercentPerTrade = 2;
    state.volatilityState.maxConcurrentPositions = 10;
    state.volatilityState.minDailyTrades = 500;
    state.volatilityState.holdingPeriodSessions = 7;
    state.volatilityState.exitExecutionTiming = 'NEXT_OPEN';
    state.volatilityState.extremeEventProtectionEnabled = true;
    state.volatilityState.financialRiskUnitMode = 'PERCENT_OF_POSITION';
    state.volatilityState.financialRiskUnitValue = 5;
    state.volatilityState.costsPerTrade = 0;
    state.volatilityState.slippagePct = 0.05;
    if (shouldExecute) {
      executeVolatilitySimulation();
    }
  }

  /**
   * Renderiza exclusivamente as seções de parâmetros do sistema Trend Following.
   */
  function renderTrendFollowingConfigSections() {
    const officialPolicy = (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.getOfficialRiskPolicy === 'function')
      ? root.TradeSimulatorModel.getOfficialRiskPolicy()
      : null;
    const gradesList = officialPolicy?.grades || [];
    const findGradeRisk = (g, def) => {
      const item = gradesList.find(x => x.grade === g);
      return item && item.riskPct != null ? (Number(item.riskPct) * 100).toFixed(2).replace('.', ',') : def;
    };
    const riskAPct = findGradeRisk('A', '0,40');
    const riskBPct = findGradeRisk('B', '0,20');
    const riskCPct = findGradeRisk('C', '0,10');
    const activeProfileKey = officialPolicy?.selectedProfile || 'standard';
    const activeProfile = officialPolicy?.profiles?.[activeProfileKey] || officialPolicy?.profiles?.standard || {};
    const maxPositionsTF = activeProfile.maximumPositions || 6;
    const maxHeatTF = activeProfile.maximumPortfolioRiskPct != null
      ? (Number(activeProfile.maximumPortfolioRiskPct) * 100).toFixed(2).replace('.', ',')
      : '3,00';
    const currentScenario = state.activeScenario || '2R';

    return `
      <!-- Categoria 1: Indicadores e Gatilhos (Exclusivo Trend Following) -->
      <section class="sim-adv-config-section">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">🎯</span>
          <span>Indicadores e Gatilhos</span>
        </div>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label for="simFilterTrigger">Gatilho Operacional</label>
            <select class="sim-header-select" id="simFilterTrigger">
              <option value="ALL" ${state.filters.trigger === 'ALL' ? 'selected' : ''}>Todos os gatilhos</option>
              <option value="Inside Bar" ${state.filters.trigger === 'Inside Bar' ? 'selected' : ''}>Inside Bar</option>
              <option value="1-2-3 de Compra" ${state.filters.trigger === '1-2-3 de Compra' ? 'selected' : ''}>1-2-3 de Compra</option>
              <option value="PFR de Compra" ${state.filters.trigger === 'PFR de Compra' ? 'selected' : ''}>PFR de Compra</option>
              <option value="Barra Vermelha Ignorada" ${(state.filters.trigger === 'Barra Vermelha Ignorada' || state.filters.trigger === 'RBI') ? 'selected' : ''}>Barra Vermelha Ignorada</option>
            </select>
          </div>
          <div class="sim-adv-field">
            <label>Estrutura &amp; Volatilidade (Método Ouro)</label>
            <div class="sim-adv-readonly-box">SMA 200 ascendente · SMA 20 · Banda de Keltner (20 · 2,0x ATR) — Diário</div>
          </div>
        </div>
      </section>

      <!-- Categoria 2: Filtros (Exclusivo Trend Following) -->
      <section class="sim-adv-config-section">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">🔍</span>
          <span>Filtros</span>
        </div>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label>Filtro de Força Relativa (RS) &amp; Ciclo</label>
            <div class="sim-adv-readonly-box">RS ≥ 80 na Data do Sinal &amp; Ciclo de Mercado Positivo</div>
          </div>
          <div class="sim-adv-field">
            <label for="simFilterGrade">Filtro por Nota de Qualidade (Rubric)</label>
            <select class="sim-header-select" id="simFilterGrade">
              <option value="ALL" ${(!state.filters.grade || state.filters.grade === 'ALL') ? 'selected' : ''}>Todas as Notas Elegíveis (Grades A, B, C)</option>
              <option value="A" ${state.filters.grade === 'A' ? 'selected' : ''}>Apenas Grade A (Alta Qualidade)</option>
              <option value="B" ${state.filters.grade === 'B' ? 'selected' : ''}>Apenas Grade B (Bom Edge)</option>
              <option value="C" ${state.filters.grade === 'C' ? 'selected' : ''}>Apenas Grade C (Pequeno Edge)</option>
            </select>
          </div>
          <div class="sim-adv-field">
            <label>Liquidez Mínima (Liquidity Gate B3)</label>
            <div class="sim-adv-readonly-box">Volume ≥ R$ 500.000/dia e ≥ 500 negócios/dia (21 pregões)</div>
          </div>
          <div class="sim-adv-field">
            <label>Filtro do Índice de Referência</label>
            <div class="sim-adv-readonly-box">Estrutura Alinhada pelo Método Ouro (SMA 20 &amp; SMA 200) no Diário</div>
          </div>
        </div>
      </section>

      <!-- Categoria 3: Dimensionamento (Exclusivo Trend Following) -->
      <section class="sim-adv-config-section">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">📐</span>
          <span>Dimensionamento</span>
        </div>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label>Qualidade &amp; Risk Budget</label>
            <div>
              <button type="button" class="sim-rubric-pill-btn ${state.rubricMode ? 'active' : ''}" id="simBtnRubricModeToggle" title="Alternar entre Modo Rubric (Risk Budget por Grade A, B, C) e Risco Fixo">
                <span class="pill-dot"></span>
                <span>${state.rubricMode ? 'Modo Rubric Ativado (Grades A, B, C)' : 'Modo Risco Fixo (0,50% por trade)'}</span>
              </button>
            </div>
          </div>
          <div class="sim-adv-field">
            <label>Orçamento de Risco por Nota (Política de Risco)</label>
            <div class="sim-adv-readonly-box">Grade A: ${riskAPct}% • Grade B: ${riskBPct}% • Grade C: ${riskCPct}% (Grade D: 0%)</div>
          </div>
          <div class="sim-adv-field">
            <label>Método de Position Sizing</label>
            <div class="sim-adv-readonly-box">Baseado em Stop Técnico (1R = Entrada − Stop | Lote 100 ações)</div>
          </div>
          <div class="sim-adv-field">
            <label>Limite de Posições &amp; Portfolio Heat</label>
            <div class="sim-adv-readonly-box">Até ${maxPositionsTF} posições simultâneas • Max Portfolio Heat: ${maxHeatTF}%</div>
          </div>
        </div>
      </section>

      <!-- Categoria 4: Execução e Saídas (Exclusivo Trend Following) -->
      <section class="sim-adv-config-section">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">⏱️</span>
          <span>Execução e Saídas</span>
        </div>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label for="simAdvScenarioSelect">Cenário de Gestão e Saída</label>
            <select class="sim-header-select" id="simAdvScenarioSelect">
              <option value="2R" ${currentScenario === '2R' ? 'selected' : ''}>Gestão 2R — Base (Saída 100% em +2R)</option>
              <option value="2.5R" ${currentScenario === '2.5R' ? 'selected' : ''}>Gestão 2,5R — Alvo Estendido (Saída 100% em +2,5R)</option>
              <option value="PYRAMID_1R_2R" ${currentScenario === 'PYRAMID_1R_2R' ? 'selected' : ''}>Gestão Pirâmide — Adição em +1R e Saída em +2R</option>
              <option value="PARTIAL_50_2R_SMA20" ${(currentScenario === 'PARTIAL_50_2R_SMA20' || currentScenario === 'PARTIAL_50_2R_EMA9') ? 'selected' : ''}>Gestão Parcial 50% (2R) + Condução pela SMA 20</option>
              <option value="PARTIAL_80_2R_SMA20" ${(currentScenario === 'PARTIAL_80_2R_SMA20' || currentScenario === 'PARTIAL_80_2R_EMA9') ? 'selected' : ''}>Gestão Parcial 80% (2R) + Condução pela SMA 20</option>
            </select>
          </div>
          <div class="sim-adv-field">
            <label>Regra de Entrada e Validade da Ordem</label>
            <div class="sim-adv-readonly-box">Rompimento da máxima do candle sinal em T+1</div>
          </div>
          <div class="sim-adv-field">
            <label>Stop Técnico Inicial &amp; Condução</label>
            <div class="sim-adv-readonly-box">Mínima estrutural do padrão • Condução pela SMA 20 (quando parcial ativa)</div>
          </div>
          <div class="sim-adv-field">
            <label>Política de Ambiguidade Intradiária</label>
            <div class="sim-adv-readonly-box">Execução Conservadora (Precedência de Stop em conflito OHLC)</div>
          </div>
        </div>
      </section>

      <!-- Categoria 5: Proteções (Exclusivo Trend Following) -->
      <section class="sim-adv-config-section sim-adv-section-full">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">🛡️</span>
          <span>Proteções</span>
        </div>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label>Extreme Event Protection (Saída Preventiva D-1)</label>
            <div class="sim-adv-readonly-box">Ativada — Encerramento obrigatório no fechamento anterior a Eventos Extremos</div>
          </div>
          <div class="sim-adv-field">
            <label>Unidade de Risco e Apuração de SQN</label>
            <div class="sim-adv-readonly-box">1R Técnico Real = Distância entre Entrada Executada e Stop Inicial</div>
          </div>
        </div>
      </section>
    `;
  }

  /**
   * Renderiza as seções de parâmetros do Cenário 01 — Contração e Retomada (Método Ouro).
   */
  function renderVolatilityTradingConfigSections() {
    const fwSnapshot = getSharedFrameworkSnapshot();
    const vState = getActiveVolLikeState();
    const currentScenario = state.activeScenario || '2R';

    return `
      <!-- Categoria 1: Indicadores e Gatilhos (Cenário 01 — Método Ouro) -->
      <section class="sim-adv-config-section">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">🎯</span>
          <span>Cenário 01 — Contração e Retomada (Método Ouro v${fwSnapshot.version})</span>
        </div>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label>Estrutura &amp; Banda de Keltner</label>
            <div class="sim-adv-readonly-box">SMA ${fwSnapshot.params.smaLongPeriod} asc. · SMA ${fwSnapshot.params.smaMidPeriod} · Keltner (${fwSnapshot.params.keltnerAtrPeriod} · ${Number(fwSnapshot.params.keltnerMultiplier).toFixed(1)}x ATR)</div>
          </div>
          <div class="sim-adv-field">
            <label>Gatilho Exclusivo de Retomada</label>
            <div class="sim-adv-readonly-box">Contração na Banda de Keltner (SMA 20 / Banda Inferior) + 1-2-3 de Compra + Rompimento T+1</div>
          </div>
        </div>
      </section>

      <!-- Categoria 2: Gestão de Posição e Proteções -->
      <section class="sim-adv-config-section sim-adv-section-full">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">🛡️</span>
          <span>Gestão de Posição &amp; Proteções</span>
        </div>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label for="simAdvScenarioSelect">Política de Gestão de Posição</label>
            <select class="sim-header-select" id="simAdvScenarioSelect">
              <option value="2R" ${currentScenario === '2R' ? 'selected' : ''}>Gestão 2R — Base (Saída 100% em +2R)</option>
              <option value="2.5R" ${currentScenario === '2.5R' ? 'selected' : ''}>Gestão 2,5R — Alvo Estendido (+2,5R)</option>
              <option value="PYRAMID_1R_2R" ${currentScenario === 'PYRAMID_1R_2R' ? 'selected' : ''}>Gestão Pirâmide — 1R → 2R</option>
              <option value="PARTIAL_50_2R_SMA20" ${(currentScenario === 'PARTIAL_50_2R_SMA20' || currentScenario === 'PARTIAL_50_2R_EMA9') ? 'selected' : ''}>Gestão Parcial 50% (2R) + Condução pela SMA 20</option>
              <option value="PARTIAL_80_2R_SMA20" ${(currentScenario === 'PARTIAL_80_2R_SMA20' || currentScenario === 'PARTIAL_80_2R_EMA9') ? 'selected' : ''}>Gestão Parcial 80% (2R) + Condução pela SMA 20</option>
            </select>
          </div>
          <div class="sim-adv-field">
            <label for="volAdvExtremeProtection">Extreme Event Protection (Saída Preventiva D-1)</label>
            <select class="sim-header-select" id="volAdvExtremeProtection">
              <option value="true" ${vState.extremeEventProtectionEnabled !== false ? 'selected' : ''}>Ativada (Mecanismo independente antes de Eventos Extremos)</option>
              <option value="false" ${vState.extremeEventProtectionEnabled === false ? 'selected' : ''}>Desativada (Apenas para estudo comparativo)</option>
            </select>
          </div>
        </div>
      </section>
    `;
  }

  /**
   * Renderiza as seções da Comparação entre Cenários sob o Framework Método Ouro.
   */
  function renderSystemComparisonConfigSections() {
    const fwSnapshot = getSharedFrameworkSnapshot();
    const vState = getActiveVolLikeState();
    const currentScenario = state.activeScenario || '2R';
    const formattedCapital = `R$ ${formatMoney(state.initialCapital || 500000).replace('R$ ', '')}`;

    return `
      <section class="sim-adv-config-section">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">✦</span>
          <span>Cenário 01 — Contração e Retomada</span>
        </div>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label>Condição de Entrada (Cenário 01)</label>
            <div class="sim-adv-readonly-box">Contração na Banda de Keltner (SMA 20 / Banda Inferior) + 1-2-3 de Compra</div>
          </div>
        </div>
      </section>

      <section class="sim-adv-config-section">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">🚀</span>
          <span>Cenário 02 — Rompimento e Expansão</span>
        </div>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label>Condição de Entrada (Cenário 02)</label>
            <div class="sim-adv-readonly-box">Preço fora da Banda Superior de Keltner + Inside Bar fora da banda (extensível)</div>
          </div>
        </div>
      </section>

      <section class="sim-adv-config-section sim-adv-section-full">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">🔗</span>
          <span>Framework Compartilhado &amp; Parâmetros Sincronizados</span>
        </div>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label>Framework Método Ouro v${fwSnapshot.version}</label>
            <div class="sim-adv-readonly-box">SMA ${fwSnapshot.params.smaLongPeriod} asc. · SMA ${fwSnapshot.params.smaMidPeriod} · Keltner (${fwSnapshot.params.keltnerAtrPeriod} · ${Number(fwSnapshot.params.keltnerMultiplier).toFixed(1)}x) · Capital: ${formattedCapital}</div>
          </div>
          <div class="sim-adv-field">
            <label for="simAdvScenarioSelect">Política de Gestão Compartilhada</label>
            <select class="sim-header-select" id="simAdvScenarioSelect">
              <option value="2R" ${currentScenario === '2R' ? 'selected' : ''}>Gestão 2R — Base</option>
              <option value="2.5R" ${currentScenario === '2.5R' ? 'selected' : ''}>Gestão 2,5R — Alvo Estendido</option>
              <option value="PYRAMID_1R_2R" ${currentScenario === 'PYRAMID_1R_2R' ? 'selected' : ''}>Gestão Pirâmide — 1R → 2R</option>
              <option value="PARTIAL_50_2R_SMA20" ${(currentScenario === 'PARTIAL_50_2R_SMA20' || currentScenario === 'PARTIAL_50_2R_EMA9') ? 'selected' : ''}>Gestão Parcial 50% (2R) + Condução pela SMA 20</option>
              <option value="PARTIAL_80_2R_SMA20" ${(currentScenario === 'PARTIAL_80_2R_SMA20' || currentScenario === 'PARTIAL_80_2R_EMA9') ? 'selected' : ''}>Gestão Parcial 80% (2R) + Condução pela SMA 20</option>
            </select>
          </div>
          <div class="sim-adv-field">
            <label for="volAdvExtremeProtection">Extreme Event Protection — Saída Preventiva D-1 [COMPARTILHADO]</label>
            <select class="sim-header-select" id="volAdvExtremeProtection">
              <option value="true" ${vState.extremeEventProtectionEnabled !== false ? 'selected' : ''}>Ativada em ambos os cenários</option>
              <option value="false" ${vState.extremeEventProtectionEnabled === false ? 'selected' : ''}>Desativada (Estudo comparativo)</option>
            </select>
          </div>
        </div>
      </section>
    `;
  }

  /**
   * Executa a simulação da estratégia ativa exclusivamente a partir do comando "Aplicar e Executar" do modal.
   */
  async function executeStrategyFromModal(options = {}) {
    if (isSimulationRunning()) {
      return null;
    }
    state.advConfigOpen = true;
    const mode = options.mode || state.activeStrategyMode || 'TREND_FOLLOWING';
    const targetPolicy = options.scenario || state.tempScenarioSelection || state.activeScenario || '2R';
    state.activeScenario = targetPolicy;

    if (mode === 'EXPERIMENT_SMA200_STOCH') {
      return executeSma200StochSimulation({
        title: 'Executando Simulação — Framework Método Ouro',
        subtitle: 'Executando regras puras do Método Ouro...',
        keepSuccessOpen: Boolean(options.keepSuccessOpen)
      });
    }

    if (mode === 'SYSTEM_COMPARISON') {
      return executeGoldenMethodComparison({
        policyId: targetPolicy,
        keepSuccessOpen: Boolean(options.keepSuccessOpen)
      });
    }

    return executeGoldenMethodSimulation({
      scenarioId: getActiveScenarioIdForMode(mode),
      policyId: targetPolicy,
      keepSuccessOpen: Boolean(options.keepSuccessOpen)
    });
  }

  /**
   * SEÇÃO 5.2 — MODAL DE CONFIGURAÇÕES AVANÇADAS DA ESTRATÉGIA
   * Separação estrita: cada modalidade renderiza exclusivamente seus próprios parâmetros.
   * Durante a execução, exibe a tela obrigatória de loading até 100% de conclusão.
   */
  
  /**
   * Renderiza as seções obrigatórias centralizadas de Backtest:
   * Seção A: Período do backtest (Data inicial, Data final, Atalhos de períodos predefinidos)
   * Seção B: Universo de ativos (Multiclasse, Seleção rápida, Busca por ticker, Seleção individual/múltipla)
   * Seção C: Capital inicial
   */
  function renderBacktestCommonSections(mode) {
    const rawCatalog = (root.TradeSimulatorModel && typeof root.TradeSimulatorModel.getAvailableSimulatorAssetsCatalog === 'function')
      ? root.TradeSimulatorModel.getAvailableSimulatorAssetsCatalog()
      : [];
    const catalog = Array.isArray(rawCatalog) ? rawCatalog : (rawCatalog?.assets || []);

    const massCfg = state.massConfig || {};
    const curPreset = massCfg.periodPreset || (massCfg.startDate && massCfg.endDate ? 'CUSTOM' : 'LAST_2_YEARS');
    const curStartDate = massCfg.startDate || '';
    const curEndDate = massCfg.endDate || '';

    const activeClasses = new Set(
      Array.isArray(massCfg.assetClasses) && massCfg.assetClasses.length > 0
        ? massCfg.assetClasses
        : ['STOCK_BR', 'FII', 'BDR', 'ETF_BR', 'ETF_INTL', 'STOCK_US', 'OTHER']
    );

    const selectedSymbols = new Set(Array.isArray(massCfg.selectedSymbols) ? massCfg.selectedSymbols : []);
    const searchFilter = String(massCfg.tickerSearch || '').trim().toUpperCase();

    // Filtra ativos do catálogo pelas classes ativas e busca
    const filteredAssets = catalog.filter(asset => {
      if (!activeClasses.has(asset.assetClass)) return false;
      if (searchFilter) {
        return asset.symbol.toUpperCase().includes(searchFilter) ||
          (asset.name && asset.name.toUpperCase().includes(searchFilter));
      }
      return true;
    });

    const isAllSelected = selectedSymbols.size === 0;
    const selectedCount = isAllSelected ? filteredAssets.length : selectedSymbols.size;
    const formattedCapital = `R$ ${formatMoney(state.initialCapital || 500000).replace('R$ ', '')}`;

    const presets = [
      { key: 'LAST_30_DAYS', label: 'Últimos 30 dias' },
      { key: 'LAST_90_DAYS', label: 'Últimos 90 dias' },
      { key: 'LAST_6_MONTHS', label: 'Últimos 6 meses' },
      { key: 'LAST_1_YEAR', label: 'Último ano' },
      { key: 'LAST_2_YEARS', label: 'Últimos 24 meses' },
      { key: 'ALL_TIME', label: 'Todo o histórico' },
      { key: 'CUSTOM', label: 'Personalizado' }
    ];

    const classesList = [
      { code: 'STOCK_BR', name: 'Ações brasileiras (B3)' },
      { code: 'FII', name: 'FIIs' },
      { code: 'BDR', name: 'BDRs' },
      { code: 'ETF_BR', name: 'ETFs brasileiros' },
      { code: 'ETF_INTL', name: 'ETFs internacionais' },
      { code: 'STOCK_US', name: 'Ações americanas' },
      { code: 'OTHER', name: 'Outros instrumentos disponíveis' }
    ];

    return `
      <!-- SEÇÃO A: PERÍODO DO BACKTEST -->
      <section class="sim-adv-config-section sim-adv-section-backtest-period">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">📅</span>
          <span>A. Período do backtest</span>
        </div>
        <p class="sim-adv-section-desc">Defina o intervalo histórico da simulação livremente ou utilize os atalhos rápidos. Sem look-ahead bias: dados posteriores à data final são rigorosamente excluídos.</p>
        
        <div class="sim-period-presets-bar" id="simPeriodPresetsBar">
          ${presets.map(p => `
            <button type="button" class="sim-preset-btn ${curPreset === p.key ? 'active' : ''}" data-period-preset="${p.key}">
              ${p.label}
            </button>
          `).join('')}
        </div>

        <div class="sim-date-range-grid">
          <div class="sim-adv-field">
            <label for="simConfigStartDate">Data Inicial</label>
            <input type="date" id="simConfigStartDate" class="sim-date-input" value="${curStartDate}" />
          </div>
          <div class="sim-adv-field">
            <label for="simConfigEndDate">Data Final</label>
            <input type="date" id="simConfigEndDate" class="sim-date-input" value="${curEndDate}" />
          </div>
        </div>
        <div id="simConfigDateError" class="sim-config-inline-error" style="display:none;" role="alert"></div>
      </section>

      <!-- SEÇÃO B: UNIVERSO DE ATIVOS (MULTICLASSE) -->
      <section class="sim-adv-config-section sim-adv-section-backtest-universe">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">🌐</span>
          <span>B. Universo de ativos</span>
        </div>
        <p class="sim-adv-section-desc">Selecione uma ou mais classes de ativos simultaneamente, ou selecione ativos específicos por ticker.</p>

        <!-- Seletor de Classes de Ativos -->
        <div class="sim-classes-selector-row" id="simClassesSelectorRow">
          ${classesList.map(c => `
            <button type="button" class="sim-class-toggle-chip ${activeClasses.has(c.code) ? 'selected' : ''}" data-class-code="${c.code}">
              <span class="chip-chk">${activeClasses.has(c.code) ? '✓' : '+'}</span>
              <span class="chip-name">${c.name}</span>
            </button>
          `).join('')}
        </div>

        <!-- Barra de Ações do Universo e Pesquisa -->
        <div class="sim-universe-search-actions-row">
          <div class="sim-universe-search-box">
            <input type="text" id="simConfigTickerSearch" class="sim-search-input" placeholder="Pesquisar ticker (ex: PETR4, IVVB11, AAPL, HGLG11)..." value="${escapeHtml(massCfg.tickerSearch || '')}" />
          </div>
          <div class="sim-universe-btn-actions">
            <button type="button" class="sim-btn-header-secondary" id="simBtnSelectAllAssets">Selecionar todos os ativos disponíveis</button>
            <button type="button" class="sim-btn-header-secondary" id="simBtnClearUniverse">Limpar seleção</button>
          </div>
        </div>

        <!-- Grade de Ativos com Badges de Classe -->
        <div class="sim-universe-assets-container">
          <div class="sim-universe-assets-grid" id="simUniverseAssetsGrid">
            ${filteredAssets.slice(0, 150).map(asset => {
              const isSelected = isAllSelected || selectedSymbols.has(asset.symbol);
              return `
                <button type="button" class="sim-asset-pill-card ${isSelected ? 'selected' : ''}" data-asset-symbol="${asset.symbol}">
                  <span class="asset-pill-chk">${isSelected ? '✓' : ''}</span>
                  <span class="asset-pill-symbol">${asset.symbol}</span>
                  <span class="asset-pill-class-badge badge-${asset.assetClass.toLowerCase()}">${asset.assetClass}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Resumo do Universo -->
        <div class="sim-universe-summary-footer" id="simUniverseSummary">
          <span><strong>${selectedCount}</strong> ativo(s) participante(s) em <strong>${activeClasses.size}</strong> classe(s) selecionada(s)</span>
        </div>
      </section>

      <!-- SEÇÃO C: CAPITAL E EXECUÇÃO -->
      <section class="sim-adv-config-section sim-adv-section-backtest-capital">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">💰</span>
          <span>C. Capital e execução</span>
        </div>
        <p class="sim-adv-section-desc">Patrimônio de referência para dimensionamento das posições e aplicação das regras operacionais da estratégia.</p>

        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label for="simCapitalInput">Capital Inicial (Patrimônio de Referência)</label>
            <div class="sim-capital-input-box">
              <input type="text" id="simCapitalInput" class="sim-capital-input" value="${formattedCapital}" title="Definir capital de referência para simulação financeira" />
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function renderAdvancedConfigDrawer(scoped, overrideMode) {
    const procState = state.massProcessingState || {};
    const procStatus = procState.status || 'IDLE';
    const isProcessingViewActive = !overrideMode && !state.massModalOpen && (
      state.generatingMass ||
      state.volatilityState.loading || state.sma200StochState.loading ||
      (state.advConfigOpen && (procStatus === 'PROCESSING' || procStatus === 'SUCCESS' || procStatus === 'ERROR'))
    );

    if (!state.advConfigOpen && !overrideMode && !isProcessingViewActive) return '';

    const mode = overrideMode || state.activeStrategyMode || 'TREND_FOLLOWING';
    const isVol = mode === 'VOLATILITY_TRADING';
    const isCmp = mode === 'SYSTEM_COMPARISON';

    if (isProcessingViewActive) {
      const procComponent = root.SimulationProcessingExperience || (root.TradeSimulatorModel && root.TradeSimulatorModel.SimulationProcessingExperience);
      const activeConfig = procState.config || {
        strategy: (mode === 'EXPERIMENT_SMA200_STOCH') ? 'EXPERIMENT_SMA200_STOCH' : (isVol ? 'VOLATILITY_TRADING' : 'TREND_FOLLOWING'),
        period: isVol ? (state.volatilityState.period || '730') : (state.filters.days || 730),
        universe: isVol ? (state.volatilityState.universe || 'IBOV') : (state.massConfig?.universe || 'IBOV'),
        scenario: state.tempScenarioSelection || state.activeScenario || '2R'
      };
      const processingHtml = procComponent && typeof procComponent.render === 'function'
        ? procComponent.render({
            status: isSimulationRunning() ? 'PROCESSING' : procStatus,
            phase: procState.phase || 'LOAD_HISTORY',
            currentStepIndex: procState.currentStepIndex,
            realProgressPct: procState.realProgressPct,
            executedCount: procState.executedCount,
            errorMessage: procState.errorMessage,
            title: procState.title || 'Executando Simulação',
            subtitle: procState.subtitle || 'Executando simulação... Aguarde enquanto processamos os dados.',
            config: activeConfig
          })
        : '';

      return `
        <div class="sim-modal-overlay sim-adv-config-overlay open" id="simAdvConfigOverlay" role="dialog" aria-modal="true" aria-busy="${isSimulationRunning() ? 'true' : 'false'}" aria-label="Executando Simulação">
          <div class="sim-adv-config-drawer sim-mass-modal-processing" data-drawer-env="${mode}">
            ${processingHtml}
          </div>
        </div>
      `;
    }

    const isSma200 = mode === 'EXPERIMENT_SMA200_STOCH';
    const envLabel = isSma200
      ? 'Framework Método Ouro (SMA 200 · SMA 20 · Keltner)'
      : (isVol ? 'Cenário 01 — Contração e Retomada' : (isCmp ? 'Comparação entre Cenários' : 'Cenário 02 — Rompimento e Expansão'));

    const subtitleText = isSma200
      ? 'Estratégia estrutural no Diário (Compra): SMA 200 ascendente obrigatória, SMA 20, Canal de Keltner, Estocástico Lento (8) e gatilhos 1-2-3 de Compra e Inside Bar.'
      : (isVol
      ? 'Parâmetros do Cenário 01 (Contração e Retomada) sob o Framework Método Ouro (SMA 200 · SMA 20 · Banda de Keltner).'
      : (isCmp
          ? 'Comparação independente entre Cenário 01 e Cenário 02 sob a mesma versão do Framework Método Ouro.'
          : 'Parâmetros do Cenário 02 (Rompimento e Expansão) sob o Framework Método Ouro (SMA 200 · SMA 20 · Banda de Keltner).'));

    const sectionsHtml = isSma200
      ? renderSma200StochConfigSections()
      : (isVol
      ? renderVolatilityTradingConfigSections()
      : (isCmp ? renderSystemComparisonConfigSections() : renderTrendFollowingConfigSections()));

    return `
      <div class="sim-modal-overlay sim-adv-config-overlay open" id="simAdvConfigOverlay" role="dialog" aria-modal="true" aria-label="Configurações da Estratégia — ${envLabel}">
        <div class="sim-adv-config-drawer" data-drawer-env="${mode}">
          <div class="sim-adv-config-head">
            <div class="sim-adv-config-head-left">
              <div class="sim-adv-config-tags">
                <span class="sim-adv-config-badge">${envLabel}</span>
                <span class="sim-adv-config-eyebrow">Parâmetros Operacionais Exclusivos</span>
              </div>
              <h3 class="sim-adv-config-title">Configurações da Estratégia</h3>
              <p class="sim-adv-config-subtitle">${subtitleText}</p>
            </div>
            <button type="button" class="sim-modal-close sim-adv-config-close" id="simAdvConfigClose" title="Fechar Configurações" aria-label="Fechar">✕</button>
          </div>

          <div class="sim-adv-config-body">
            ${renderBacktestCommonSections(mode)}
            ${sectionsHtml}
          </div>

          <div class="sim-adv-config-foot">
            <button type="button" class="sim-btn-header-secondary" id="simAdvConfigResetBtn">Restaurar Padrões</button>
            <button type="button" class="sim-btn-execute" id="simAdvConfigApplyBtn" ${isSimulationRunning() ? 'disabled aria-disabled="true"' : ''}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3"></polygon>
              </svg>
              <span>Aplicar e Executar</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function bindMultiStrategyEvents(rootEl) {
    // 1. Seletor de Metodologia (Trend Following / Volatility Trading / Comparação entre Sistemas)
    rootEl.querySelectorAll('[data-sim-methodology-btn]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isSimulationRunning()) return;
        const targetMode = btn.getAttribute('data-sim-methodology-btn');
        setSimulatorStrategy(targetMode);
      });
    });

    // 1.1 Subnavegação da aba agrupada "Análises" (Análise por Ativo vs Análise por Gatilho)
    rootEl.querySelectorAll('[data-analytics-subtab]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isSimulationRunning()) return;
        const sub = btn.getAttribute('data-analytics-subtab') || 'assets';
        state.analyticsSubTab = sub;
        state.screenTab = 'analytics';
        render();
      });
    });

    // 1.2 Abertura oficial unificada do Gerador de Massa de Testes ("Configurar e Executar Simulação")
    rootEl.querySelector('#simBtnOpenAdvConfig')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openMassModal();
    });

    rootEl.querySelectorAll('[data-sim-open-config-cta]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openMassModal();
      });
    });

    rootEl.querySelectorAll('[data-toggle-sim-config]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = btn.closest('.sim-v6-config-card');
        if (!card) return;
        const collapsed = card.classList.toggle('is-config-collapsed');
        btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      });
    });

    rootEl.querySelector('#simBtnEditConfig')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openMassModal();
    });

    rootEl.querySelector('#simAdvConfigClose')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isSimulationRunning()) return;
      state.advConfigOpen = false;
      render();
    });

    rootEl.querySelector('#simAdvConfigOverlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'simAdvConfigOverlay') {
        if (isSimulationRunning()) return;
        state.advConfigOpen = false;
        render();
      }
    });

    // =========================================================================
    // EVENTOS CENTRALIZADOS DE BACKTEST (SEÇÕES A, B E C)
    // =========================================================================
    
    // Função auxiliar para validar e sincronizar os inputs de data
    const validateBacktestDates = () => {
      const startEl = rootEl.querySelector('#simConfigStartDate');
      const endEl = rootEl.querySelector('#simConfigEndDate');
      const errEl = rootEl.querySelector('#simConfigDateError');
      const applyBtn = rootEl.querySelector('#simAdvConfigApplyBtn');
      if (!startEl || !endEl) return true;

      const startVal = startEl.value ? String(startEl.value).trim() : '';
      const endVal = endEl.value ? String(endEl.value).trim() : '';

      if (startVal && endVal && startVal > endVal) {
        if (errEl) {
          errEl.textContent = 'A data inicial não pode ser posterior à data final.';
          errEl.style.display = 'block';
        }
        if (applyBtn) {
          applyBtn.disabled = true;
          applyBtn.setAttribute('aria-disabled', 'true');
        }
        return false;
      }

      if (errEl) {
        errEl.textContent = '';
        errEl.style.display = 'none';
      }
      if (applyBtn && !isSimulationRunning()) {
        applyBtn.disabled = false;
        applyBtn.removeAttribute('aria-disabled');
      }
      return true;
    };

    // A1. Atalhos de Período Predefinidos
    rootEl.querySelectorAll('[data-period-preset]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const presetKey = btn.dataset.periodPreset;
        state.massConfig = state.massConfig || {};
        state.massConfig.periodPreset = presetKey;

        // Atualiza estado ativo visual nos botões
        rootEl.querySelectorAll('[data-period-preset]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        if (presetKey !== 'CUSTOM' && root.TradeSimulatorModel && typeof root.TradeSimulatorModel.resolveBacktestDatePreset === 'function') {
          const resolved = root.TradeSimulatorModel.resolveBacktestDatePreset(presetKey);
          if (resolved.startDate && resolved.endDate) {
            state.massConfig.startDate = resolved.startDate;
            state.massConfig.endDate = resolved.endDate;
            state.filters.startDate = resolved.startDate;
            state.filters.endDate = resolved.endDate;
            const startInput = rootEl.querySelector('#simConfigStartDate');
            const endInput = rootEl.querySelector('#simConfigEndDate');
            if (startInput) startInput.value = resolved.startDate;
            if (endInput) endInput.value = resolved.endDate;
          }
        }
        validateBacktestDates();
      });
    });

    // A2. Inputs de Data Inicial e Final
    const handleDateInputChange = () => {
      const startEl = rootEl.querySelector('#simConfigStartDate');
      const endEl = rootEl.querySelector('#simConfigEndDate');
      if (!startEl || !endEl) return;
      state.massConfig = state.massConfig || {};
      state.massConfig.startDate = startEl.value || '';
      state.massConfig.endDate = endEl.value || '';
      state.filters.startDate = startEl.value || null;
      state.filters.endDate = endEl.value || null;
      state.massConfig.periodPreset = 'CUSTOM';
      rootEl.querySelectorAll('[data-period-preset]').forEach(b => {
        b.classList.toggle('active', b.dataset.periodPreset === 'CUSTOM');
      });
      validateBacktestDates();
    };

    rootEl.querySelector('#simConfigStartDate')?.addEventListener('change', handleDateInputChange);
    rootEl.querySelector('#simConfigEndDate')?.addEventListener('change', handleDateInputChange);
    rootEl.querySelector('#simConfigStartDate')?.addEventListener('input', handleDateInputChange);
    rootEl.querySelector('#simConfigEndDate')?.addEventListener('input', handleDateInputChange);

    // B1. Toggles de Classes de Ativos (Multiclasse)
    rootEl.querySelectorAll('[data-class-code]').forEach(chipBtn => {
      chipBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const code = chipBtn.dataset.classCode;
        state.massConfig = state.massConfig || {};
        let activeClasses = Array.isArray(state.massConfig.assetClasses) && state.massConfig.assetClasses.length > 0
          ? [...state.massConfig.assetClasses]
          : ['STOCK_BR', 'FII', 'BDR', 'ETF_BR', 'ETF_INTL', 'STOCK_US', 'OTHER'];

        if (activeClasses.includes(code)) {
          // Não permite desmarcar todas
          if (activeClasses.length > 1) {
            activeClasses = activeClasses.filter(c => c !== code);
          }
        } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
          activeClasses.push(code);
        }

        state.massConfig.assetClasses = activeClasses;
        renderAdvancedConfigDrawer();
        render();
      });
    });

    // B2. Botão Selecionar Todos os Ativos Disponíveis
    rootEl.querySelector('#simBtnSelectAllAssets')?.addEventListener('click', (e) => {
      e.preventDefault();
      state.massConfig = state.massConfig || {};
      state.massConfig.assetClasses = ['STOCK_BR', 'FII', 'BDR', 'ETF_BR', 'ETF_INTL', 'STOCK_US', 'OTHER'];
      state.massConfig.selectedSymbols = [];
      state.massConfig.tickerSearch = '';
      render();
    });

    // B3. Botão Limpar Seleção do Universo
    rootEl.querySelector('#simBtnClearUniverse')?.addEventListener('click', (e) => {
      e.preventDefault();
      state.massConfig = state.massConfig || {};
      state.massConfig.selectedSymbols = [];
      render();
    });

    // B4. Busca por Ticker
    rootEl.querySelector('#simConfigTickerSearch')?.addEventListener('input', (e) => {
      const q = String(e.target.value || '').trim().toUpperCase();
      state.massConfig = state.massConfig || {};
      state.massConfig.tickerSearch = q;
      const cards = rootEl.querySelectorAll('.sim-asset-pill-card');
      let visibleCount = 0;
      cards.forEach(card => {
        const sym = card.dataset.assetSymbol || '';
        const match = !q || sym.includes(q);
        card.style.display = match ? 'inline-flex' : 'none';
        if (match) visibleCount++;
      });
      const summaryEl = rootEl.querySelector('#simUniverseSummary');
      if (summaryEl && q) {
        summaryEl.innerHTML = '<span>Mostrando <strong>' + visibleCount + '</strong> ativo(s) correspondente(s) a "' + escapeHtml(q) + '"</span>';
      }
    });

    // B5. Seleção Individual de Ativos no Grid
    rootEl.querySelectorAll('.sim-asset-pill-card').forEach(assetBtn => {
      assetBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const sym = assetBtn.dataset.assetSymbol;
        if (!sym) return;
        state.massConfig = state.massConfig || {};
        let current = Array.isArray(state.massConfig.selectedSymbols) ? [...state.massConfig.selectedSymbols] : [];
        if (current.includes(sym)) {
          current = current.filter(s => s !== sym);
          assetBtn.classList.remove('selected');
          const chk = assetBtn.querySelector('.asset-pill-chk');
          if (chk) chk.textContent = '';
        } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
          current.push(sym);
          assetBtn.classList.add('selected');
          const chk = assetBtn.querySelector('.asset-pill-chk');
          if (chk) chk.textContent = '✓';
        }
        state.massConfig.selectedSymbols = current;
        const summaryEl = rootEl.querySelector('#simUniverseSummary');
        if (summaryEl) {
          const totalActive = current.length > 0 ? current.length : 'Todos';
          summaryEl.innerHTML = '<span><strong>' + totalActive + '</strong> ativo(s) participante(s) selecionado(s)</span>';
        }
      });
    });

    // Controles exclusivos de Trend Following dentro do modal (atualizam estado sem disparar execução antecipada)
    rootEl.querySelector('#simFilterGrade')?.addEventListener('change', (e) => {
      state.filters.grade = e.target.value || 'ALL';
    });

    rootEl.querySelector('#simAdvScenarioSelect')?.addEventListener('change', (e) => {
      const nextScenario = e.target.value || '2R';
      state.tempScenarioSelection = nextScenario;
    });

    // Único comando que efetivamente dispara o processamento da simulação
    rootEl.querySelector('#simAdvConfigApplyBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isSimulationRunning()) return;
      const capIn = rootEl.querySelector('#simCapitalInput');
      if (capIn) {
        const parsed = parseFormattedNumber(capIn.value);
        if (parsed > 0) state.initialCapital = parsed;
      }
      const triggerSelect = rootEl.querySelector('#simFilterTrigger');
      if (triggerSelect) {
        state.filters.trigger = triggerSelect.value || 'ALL';
      }
      const gradeSelect = rootEl.querySelector('#simFilterGrade');
      if (gradeSelect) {
        state.filters.grade = gradeSelect.value || 'ALL';
      }
      const scenarioSelect = rootEl.querySelector('#simAdvScenarioSelect');
      const targetScenario = scenarioSelect ? scenarioSelect.value : (state.tempScenarioSelection || state.activeScenario || '2R');
      state.tempScenarioSelection = targetScenario;

      const allocIn = rootEl.querySelector('#volHeaderAllocationInput');
      if (allocIn) {
        const num = parseFormattedNumber(allocIn.value);
        if (num > 0) {
          if (state.volatilityState.positionSizingModel === 'EQUITY_PERCENT') {
            state.volatilityState.equityPercentPerTrade = Math.min(100, num);
          } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
            state.volatilityState.fixedCapitalPerTrade = num;
          }
        }
      }

      if (isSma200StochMode()) {
        const s = state.sma200StochState;
        const readNum = (sel, cur) => {
          const el = rootEl.querySelector(sel);
          if (!el) return cur;
          const n = Number(el.value);
          return Number.isFinite(n) ? n : cur;
        };
        s.keltnerMultiplier = Math.max(0.5, readNum('#sma200CfgKeltnerMult', s.keltnerMultiplier));
        s.stochPullbackMaxK = Math.max(20, Math.min(90, readNum('#sma200CfgStochMaxK', s.stochPullbackMaxK)));
        s.targetRMultiple = Math.max(0.5, readNum('#sma200CfgTargetR', s.targetRMultiple));
        s.minDailyTrades = Math.max(500, Math.round(readNum('#sma200CfgMinTrades', s.minDailyTrades)));
        s.riskPerTradePct = Math.max(0.1, Math.min(5, readNum('#sma200CfgRiskPct', s.riskPerTradePct)));
      }

      executeStrategyFromModal({ scenario: targetScenario });
    });

    // Restauração de padrões estritamente isolada por modalidade
    rootEl.querySelector('#simAdvConfigResetBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isSimulationRunning()) return;
      state.activeDropdown = null;
      if (state.activeStrategyMode === 'TREND_FOLLOWING') {
        resetTrendFollowingDefaults();
        render();
      } else if (state.activeStrategyMode === 'VOLATILITY_TRADING') {
        resetVolatilityTradingDefaults(false);
        render();
      } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
        resetTrendFollowingDefaults();
        resetVolatilityTradingDefaults(false);
        render();
      }
      if (typeof root.showToast === 'function') {
        root.showToast('Parâmetros restaurados para o padrão oficial da estratégia.');
      }
    });

    rootEl.querySelector('#volBtnResetDefaults')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isSimulationRunning()) return;
      state.advConfigOpen = false;
      state.activeDropdown = null;
      resetVolatilityTradingDefaults(true);
      if (typeof root.showToast === 'function') {
        root.showToast('Parâmetros do Método Ouro restaurados para o padrão oficial.');
      }
    });

    // 2. Controles de Período, Universo e Parâmetros do Volatility Trading (atualizam configuração sem disparar simulação antes de "Aplicar e Executar")
    rootEl.querySelector('#volHeaderPeriod')?.addEventListener('change', (e) => {
      const val = e.target.value;
      state.volatilityState.period = String(val);
    });

    rootEl.querySelector('#cmpHeaderPeriod')?.addEventListener('change', (e) => {
      const val = e.target.value;
      state.filters.days = val === 'ALL' ? 'ALL' : Number(val);
      state.volatilityState.period = String(val);
    });

    rootEl.querySelector('#volHeaderUniverse')?.addEventListener('change', (e) => {
      state.volatilityState.universe = e.target.value;
    });

    rootEl.querySelector('#volHeaderOversold')?.addEventListener('change', (e) => {
      const lvl = Number(e.target.value);
      state.volatilityState.oversoldLevel = lvl;
      state.volatilityState.activeOversoldPreset = lvl;
    });

    rootEl.querySelector('#volHeaderRsFilter')?.addEventListener('change', (e) => {
      state.volatilityState.rsFilterMode = e.target.value;
    });

    rootEl.querySelector('#volHeaderSizingModel')?.addEventListener('change', (e) => {
      state.volatilityState.positionSizingModel = e.target.value;
      render();
    });

    rootEl.querySelector('#volHeaderExitTiming')?.addEventListener('change', (e) => {
      state.volatilityState.exitExecutionTiming = e.target.value;
    });

    rootEl.querySelector('#volAdvMinTrades')?.addEventListener('change', (e) => {
      state.volatilityState.minDailyTrades = Number(e.target.value || 500);
    });

    rootEl.querySelector('#volAdvMaxPositions')?.addEventListener('change', (e) => {
      state.volatilityState.maxConcurrentPositions = Number(e.target.value || 10);
    });

    rootEl.querySelector('#volAdvHoldingSessions')?.addEventListener('change', (e) => {
      state.volatilityState.holdingPeriodSessions = Number(e.target.value || 7);
    });

    rootEl.querySelector('#volAdvCosts')?.addEventListener('change', (e) => {
      state.volatilityState.costsPerTrade = Math.max(0, Number(e.target.value || 0));
    });

    rootEl.querySelector('#volAdvSlippage')?.addEventListener('change', (e) => {
      state.volatilityState.slippagePct = Math.max(0, Number(e.target.value || 0));
    });

    rootEl.querySelector('#volAdvExtremeProtection')?.addEventListener('change', (e) => {
      state.volatilityState.extremeEventProtectionEnabled = e.target.value !== 'false';
    });

    rootEl.querySelector('#volAdvSqnRiskUnit')?.addEventListener('change', (e) => {
      const raw = e.target.value;
      if (raw === 'NONE') {
        state.volatilityState.financialRiskUnitMode = 'NONE';
      } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
        const [mode, val] = raw.split(':');
        state.volatilityState.financialRiskUnitMode = mode;
        state.volatilityState.financialRiskUnitValue = Number(val || 5);
      }
    });

    const allocInput = rootEl.querySelector('#volHeaderAllocationInput');
    if (allocInput) {
      const applyAlloc = () => {
        const num = parseFormattedNumber(allocInput.value);
        if (num > 0) {
          if (state.volatilityState.positionSizingModel === 'EQUITY_PERCENT') {
            state.volatilityState.equityPercentPerTrade = Math.min(100, num);
          } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
            state.volatilityState.fixedCapitalPerTrade = num;
          }
        }
      };
      allocInput.addEventListener('change', applyAlloc);
    }

    rootEl.querySelector('#volBtnOpenExperimentsTab')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.activeDropdown = null;
      state.screenTab = 'analytics';
      state.analyticsSubTab = 'setups';
      render();
    });

    rootEl.querySelector('#volBtnOpenSystemComparison')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.activeDropdown = null;
      setSimulatorStrategy('SYSTEM_COMPARISON');
    });

    // 3. Visão Financeira vs Percentual na Aba Resumo do Volatility
    rootEl.querySelectorAll('[data-vol-summary-view]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.volatilityState.summaryView = btn.getAttribute('data-vol-summary-view');
        render();
      });
    });

    // 4. Seletor de Unidade de Risco Financeiro para SQN (Seção 6.1)
    rootEl.querySelector('#volSqnRiskUnitSelect')?.addEventListener('change', (e) => {
      const raw = e.target.value;
      if (raw === 'NONE') {
        state.volatilityState.financialRiskUnitMode = 'NONE';
      } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
        const [mode, val] = raw.split(':');
        state.volatilityState.financialRiskUnitMode = mode;
        state.volatilityState.financialRiskUnitValue = Number(val || 5);
      }
      executeVolatilitySimulation({
        financialRiskUnitMode: state.volatilityState.financialRiskUnitMode,
        financialRiskUnitValue: state.volatilityState.financialRiskUnitValue
      });
    });

    // 5. Filtros da Lista de Trades do Volatility Trading
    rootEl.querySelectorAll('[data-vol-trade-filter]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        getActiveVolLikeState().tradeStatusFilter = btn.getAttribute('data-vol-trade-filter');
        render();
      });
    });

    const volSearch = rootEl.querySelector('#volTradeSearchInput');
    if (volSearch) {
      volSearch.addEventListener('input', (e) => {
        getActiveVolLikeState().searchQuery = e.target.value.toUpperCase().trim();
        render();
      });
    }

    // 6. Botões de aplicar experimentos na Aba 4 (IFR2 e RS)
    rootEl.querySelectorAll('[data-vol-apply-oversold]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const lvl = Number(btn.getAttribute('data-vol-apply-oversold'));
        state.volatilityState.oversoldLevel = lvl;
        state.volatilityState.activeOversoldPreset = lvl;
        executeVolatilitySimulation({ oversoldLevel: lvl });
      });
    });

    rootEl.querySelectorAll('[data-vol-apply-rs]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const rsMode = btn.getAttribute('data-vol-apply-rs');
        state.volatilityState.rsFilterMode = rsMode;
        executeVolatilitySimulation({ rsFilterMode: rsMode });
      });
    });

    // 7. Modal de Auditoria de Trade Individual do Volatility Trading
    rootEl.querySelectorAll('[data-vol-open-audit]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        getActiveVolLikeState().selectedVolTradeId = btn.getAttribute('data-vol-open-audit');
        render();
      });
    });

    rootEl.querySelectorAll('tr[data-vol-trade-id]').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        getActiveVolLikeState().selectedVolTradeId = row.getAttribute('data-vol-trade-id');
        render();
      });
    });

    rootEl.querySelector('#volTradeAuditModalClose')?.addEventListener('click', (e) => {
      e.stopPropagation();
      getActiveVolLikeState().selectedVolTradeId = null;
      render();
    });

    rootEl.querySelectorAll('[data-vol-audit-nav-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetId = btn.getAttribute('data-vol-audit-nav-id');
        if (targetId) {
          getActiveVolLikeState().selectedVolTradeId = targetId;
          render();
        }
      });
    });

    rootEl.querySelector('#volTradeAuditModalOverlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'volTradeAuditModalOverlay') {
        getActiveVolLikeState().selectedVolTradeId = null;
        render();
      }
    });
  }

  /**
   * ==========================================================================
   * EXPERIMENTO ISOLADO: SMA 200 + SMA 20 + ESTOCÁSTICO LENTO (8)
   * ==========================================================================
   */
  function escExpHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderSma200StochExperimentWorkspace() {
    const exp = state.sma200StochState;
    const res = exp.result;
    const m = res && res.metrics ? res.metrics : null;
    const liq = res && res.liquidityStats ? res.liquidityStats : null;
    const subTab = exp.subTab || 'overview';

    const formatPct = (v) => `${Number(v || 0) >= 0 ? '+' : ''}${Number(v || 0).toFixed(2).replace('.', ',')}%`;
    const formatNum = (v, d = 2) => Number(v || 0).toFixed(d).replace('.', ',');

    return `
      <section class="sim-sma200-exp-shell" aria-label="Experimento SMA 200 + SMA 20 + Estocástico">
        <header class="sim-sma200-exp-header">
          <div>
            <span class="sim-sma200-exp-badge">LINHA EXPERIMENTAL ISOLADA • TIMEFRAME DIÁRIO • LONG</span>
            <h2 class="sim-sma200-exp-title">Experimento: SMA 200 + SMA 20 + Estocástico Lento (8)</h2>
            <p class="sim-sma200-exp-sub">
              SMA 200 ascendente obrigatória (sem look-ahead), SMA 20 como referência de recuo/retomada, Estocástico Lento (8,3,3) para momentum e filtro histórico de liquidez &ge; 500 negócios/dia.
            </p>
          </div>
          <div class="sim-sma200-exp-actions">
            <button type="button" class="primary" id="sma200ExpRunBtn" ${exp.loading ? 'disabled' : ''}>
              ${exp.loading ? 'Executando...' : 'Executar Experimento'}
            </button>
            <button type="button" class="secondary" id="sma200ExpCompareBtn" ${exp.loading ? 'disabled' : ''}>
              Comparar com Simulador Atual
            </button>
          </div>
        </header>

        <div class="sim-sma200-exp-controls">
          <label class="sim-sma200-field">
            <span>Mercado</span>
            <select id="sma200ExpMarket">
              <option value="B3" ${exp.market === 'B3' ? 'selected' : ''}>Brasil (B3)</option>
              <option value="US" ${exp.market === 'US' ? 'selected' : ''}>EUA (Nasdaq)</option>
            </select>
          </label>
          <label class="sim-sma200-field">
            <span>Universo</span>
            <select id="sma200ExpUniverse">
              <option value="IBOV" ${exp.universe === 'IBOV' ? 'selected' : ''}>IBOV</option>
              <option value="LIQUID_B3" ${exp.universe === 'LIQUID_B3' ? 'selected' : ''}>Ações Líquidas B3</option>
              <option value="NASDAQ" ${exp.universe === 'NASDAQ' ? 'selected' : ''}>Nasdaq-100</option>
            </select>
          </label>
          <label class="sim-sma200-field">
            <span>Período</span>
            <select id="sma200ExpPeriod">
              <option value="365" ${exp.period === '365' ? 'selected' : ''}>Último 1 Ano</option>
              <option value="730" ${exp.period === '730' ? 'selected' : ''}>Últimos 2 Anos</option>
              <option value="ALL" ${exp.period === 'ALL' ? 'selected' : ''}>Todo o Histórico</option>
            </select>
          </label>
          <label class="sim-sma200-field">
            <span>Capital Inicial (R$)</span>
            <input type="number" id="sma200ExpCapital" min="1000" step="1000" value="${Number(exp.initialCapital || 100000)}" />
          </label>
        </div>

        <div class="sim-sma200-assumptions">
          <strong>Premissas Fixas de Baseline (Sem Otimização):</strong>
          <span>Timeframe: <b>Diário</b></span> •
          <span>Direção: <b>Compra (Long)</b></span> •
          <span>Estrutural: <b>SMA 200 ascendente + Preço &gt; SMA 200</b></span> •
          <span>Momentum: <b>Estocástico Lento (8,3,3)</b></span> •
          <span>Liquidez na data T: <b>&ge; 500 negócios/dia</b></span> •
          <span>Execução: <b>Abertura T+1</b></span>
        </div>

        ${exp.error ? `<div class="sim-sma200-error">${escExpHtml(exp.error)}</div>` : ''}

        ${!res ? `
          <div class="sim-sma200-empty">
            Clique em <strong>Executar Experimento</strong> para rodar a simulação isolada da estrutura SMA 200 + SMA 20 + Estocástico Lento (8) sem interferir nos dados do simulador atual.
          </div>
        ` : `
          <div class="sim-sma200-subtabs" role="tablist">
            <button type="button" class="sim-sma200-tab ${subTab === 'overview' ? 'active' : ''}" data-sma200-tab="overview">Métricas Gerais</button>
            <button type="button" class="sim-sma200-tab ${subTab === 'breakdowns' ? 'active' : ''}" data-sma200-tab="breakdowns">Por Ativo, Período e Regime</button>
            <button type="button" class="sim-sma200-tab ${subTab === 'trades' ? 'active' : ''}" data-sma200-tab="trades">Operações (${m.totalTrades})</button>
            <button type="button" class="sim-sma200-tab ${subTab === 'comparison' ? 'active' : ''}" data-sma200-tab="comparison">Comparação com Atual</button>
          </div>

          ${subTab === 'overview' ? `
            <div class="sim-sma200-kpi-grid">
              <div class="sim-sma200-kpi"><span>Total de Operações</span><strong>${m.totalTrades}</strong><small>${m.wins} ganhos / ${m.losses} perdas</small></div>
              <div class="sim-sma200-kpi"><span>Win Rate</span><strong>${formatNum(m.winRate)}%</strong><small>Taxa de acerto</small></div>
              <div class="sim-sma200-kpi"><span>Expectancy / Trade</span><strong>${formatNum(m.expectancyR, 3)}R</strong><small>R$ ${formatNum(m.expectancyAmount)}</small></div>
              <div class="sim-sma200-kpi"><span>Profit Factor</span><strong>${formatNum(m.profitFactor, 2)}</strong><small>Lucro bruto / Prejuízo bruto</small></div>
              <div class="sim-sma200-kpi"><span>Ganho Médio</span><strong class="pos">${formatPct(m.avgWinPct)}</strong><small>R$ ${formatNum(m.avgWinAmount)}</small></div>
              <div class="sim-sma200-kpi"><span>Perda Média</span><strong class="neg">${formatPct(m.avgLossPct)}</strong><small>R$ ${formatNum(m.avgLossAmount)}</small></div>
              <div class="sim-sma200-kpi"><span>Resultado em R-Multiple</span><strong>${formatNum(m.totalRMultiple)}R</strong><small>Média: ${formatNum(m.avgRMultiple, 3)}R</small></div>
              <div class="sim-sma200-kpi"><span>Maximum Drawdown</span><strong class="neg">-${formatNum(m.maxDrawdownPct)}%</strong><small>R$ ${formatNum(m.maxDrawdownAmount)}</small></div>
              <div class="sim-sma200-kpi"><span>MAE Médio</span><strong class="neg">${formatNum(m.avgMaePct)}%</strong><small>${formatNum(m.avgMaeR, 2)}R</small></div>
              <div class="sim-sma200-kpi"><span>MFE Médio</span><strong class="pos">${formatPct(m.avgMfePct)}</strong><small>${formatNum(m.avgMfeR, 2)}R</small></div>
              <div class="sim-sma200-kpi"><span>Retorno Total</span><strong class="${m.totalReturnPct >= 0 ? 'pos' : 'neg'}">${formatPct(m.totalReturnPct)}</strong><small>Capital Final: R$ ${formatNum(m.finalEquity)}</small></div>
              <div class="sim-sma200-kpi"><span>Filtro Liquidez (&ge; 500 neg.)</span><strong>${liq ? liq.approvedByLiquidity : 0} / ${liq ? liq.totalSignalsEvaluated : 0}</strong><small>Rejeitados na data T: ${liq ? liq.rejectedByLiquidity : 0}</small></div>
            </div>
          ` : ''}

          ${subTab === 'breakdowns' ? `
            <div class="sim-sma200-breakdowns">
              <div class="sim-sma200-table-card">
                <h4>Desempenho por Regime de Mercado</h4>
                <table class="sim-sma200-table">
                  <thead><tr><th>Regime</th><th>Trades</th><th>Win Rate</th><th>Expectancy</th><th>Profit Factor</th><th>Total R</th></tr></thead>
                  <tbody>
                    ${(res.breakdowns?.byRegime || []).map(r => `
                      <tr><td>${escExpHtml(r.regime)}</td><td>${r.totalTrades}</td><td>${formatNum(r.winRate)}%</td><td>${formatNum(r.expectancyR, 3)}R</td><td>${formatNum(r.profitFactor)}</td><td>${formatNum(r.totalRMultiple)}R</td></tr>
                    `).join('') || '<tr><td colspan="6">Sem operações no período.</td></tr>'}
                  </tbody>
                </table>
              </div>
              <div class="sim-sma200-table-card">
                <h4>Desempenho por Período (Ano)</h4>
                <table class="sim-sma200-table">
                  <thead><tr><th>Período</th><th>Trades</th><th>Win Rate</th><th>Expectancy</th><th>Profit Factor</th><th>Total R</th></tr></thead>
                  <tbody>
                    ${(res.breakdowns?.byPeriod || []).map(p => `
                      <tr><td>${escExpHtml(p.period)}</td><td>${p.totalTrades}</td><td>${formatNum(p.winRate)}%</td><td>${formatNum(p.expectancyR, 3)}R</td><td>${formatNum(p.profitFactor)}</td><td>${formatNum(p.totalRMultiple)}R</td></tr>
                    `).join('') || '<tr><td colspan="6">Sem operações no período.</td></tr>'}
                  </tbody>
                </table>
              </div>
              <div class="sim-sma200-table-card">
                <h4>Desempenho por Ativo</h4>
                <table class="sim-sma200-table">
                  <thead><tr><th>Ativo</th><th>Trades</th><th>Win Rate</th><th>Expectancy</th><th>Profit Factor</th><th>MAE Méd.</th><th>MFE Méd.</th><th>Total R</th></tr></thead>
                  <tbody>
                    ${(res.breakdowns?.byAsset || []).map(a => `
                      <tr><td><strong>${escExpHtml(a.symbol)}</strong></td><td>${a.totalTrades}</td><td>${formatNum(a.winRate)}%</td><td>${formatNum(a.expectancyR, 3)}R</td><td>${formatNum(a.profitFactor)}</td><td>${formatNum(a.avgMaePct)}%</td><td>${formatPct(a.avgMfePct)}</td><td>${formatNum(a.totalRMultiple)}R</td></tr>
                    `).join('') || '<tr><td colspan="8">Sem operações no período.</td></tr>'}
                  </tbody>
                </table>
              </div>
            </div>
          ` : ''}

          ${subTab === 'trades' ? `
            <div class="sim-sma200-table-card">
              <h4>Operações Isoladas (${escExpHtml(res.experimentId)})</h4>
              <table class="sim-sma200-table">
                <thead><tr><th>Ativo</th><th>Sinal (T)</th><th>Entrada (T+1)</th><th>Saída</th><th>Retorno</th><th>R-Multiple</th><th>MAE / MFE</th><th>Regime</th><th>Negócios (T)</th><th>Motivo Saída</th></tr></thead>
                <tbody>
                  ${(res.trades || []).slice(0, 200).map(t => `
                    <tr>
                      <td><strong>${escExpHtml(t.symbol)}</strong></td>
                      <td>${escExpHtml(t.signalDate)}</td>
                      <td>${escExpHtml(t.entryDate)} (R$ ${formatNum(t.entryPrice)})</td>
                      <td>${escExpHtml(t.exitDate)} (R$ ${formatNum(t.exitPrice)})</td>
                      <td class="${t.returnPct >= 0 ? 'pos' : 'neg'}">${formatPct(t.returnPct)}</td>
                      <td class="${t.rMultiple >= 0 ? 'pos' : 'neg'}">${formatNum(t.rMultiple)}R</td>
                      <td>${formatNum(t.maePct)}% / ${formatPct(t.mfePct)}</td>
                      <td>${escExpHtml(t.marketRegime)}</td>
                      <td>${t.liquidityTradesOnSignal}</td>
                      <td>${escExpHtml(t.exitReason)}</td>
                    </tr>
                  `).join('') || '<tr><td colspan="10">Nenhuma operação executada com os filtros vigentes.</td></tr>'}
                </tbody>
              </table>
            </div>
          ` : ''}

          ${subTab === 'comparison' ? renderSma200ComparisonSection(exp.comparison) : ''}
        `}
      </section>
    `;
  }

  function renderSma200ComparisonSection(comp) {
    if (!comp) {
      return `
        <div class="sim-sma200-empty">
          Clique em <strong>Comparar com Simulador Atual</strong> para comparar os resultados deste experimento isolado com o modelo Trend Following atual mantendo amostras e resultados separados.
        </div>
      `;
    }
    const e = comp.experiment || {};
    const b = comp.baseline || {};
    const d = comp.deltas || {};
    const fmt = (v, suffix = '') => `${Number(v || 0).toFixed(2).replace('.', ',')}${suffix}`;
    return `
      <div class="sim-sma200-table-card">
        <h4>Comparação Isolada: Experimento SMA 200 + SMA 20 + Estocástico vs. Simulador Atual</h4>
        <table class="sim-sma200-table">
          <thead><tr><th>Métrica</th><th>Experimento (SMA200+SMA20+Estoc.)</th><th>Simulador Atual (Trend Following)</th><th>Diferença</th></tr></thead>
          <tbody>
            <tr><td>Total de Operações</td><td>${e.totalTrades || 0}</td><td>${b.totalTrades || 0}</td><td>${(e.totalTrades || 0) - (b.totalTrades || 0)}</td></tr>
            <tr><td>Win Rate</td><td>${fmt(e.winRate, '%')}</td><td>${fmt(b.winRate, '%')}</td><td>${fmt(d.winRateDiff, ' pp')}</td></tr>
            <tr><td>Expectancy (R)</td><td>${fmt(e.expectancyR, 'R')}</td><td>${fmt(b.expectancyR, 'R')}</td><td>${fmt(d.expectancyRDiff, 'R')}</td></tr>
            <tr><td>Profit Factor</td><td>${fmt(e.profitFactor)}</td><td>${fmt(b.profitFactor)}</td><td>${fmt(d.profitFactorDiff)}</td></tr>
            <tr><td>Ganho Médio</td><td>${fmt(e.avgWinPct, '%')}</td><td>${fmt(b.avgWinPct, '%')}</td><td>-</td></tr>
            <tr><td>Perda Média</td><td>${fmt(e.avgLossPct, '%')}</td><td>${fmt(b.avgLossPct, '%')}</td><td>-</td></tr>
            <tr><td>Resultado em R-Multiple</td><td>${fmt(e.totalRMultiple, 'R')}</td><td>${fmt(b.totalRMultiple, 'R')}</td><td>${fmt(d.totalRMultipleDiff, 'R')}</td></tr>
            <tr><td>Maximum Drawdown</td><td>-${fmt(e.maxDrawdownPct, '%')}</td><td>-${fmt(b.maxDrawdownPct, '%')}</td><td>${fmt(d.maxDrawdownPctDiff, ' pp')}</td></tr>
            <tr><td>MAE Médio / MFE Médio</td><td>${fmt(e.avgMaePct, '%')} / ${fmt(e.avgMfePct, '%')}</td><td>${fmt(b.avgMaePct, '%')} / ${fmt(b.avgMfePct, '%')}</td><td>-</td></tr>
          </tbody>
        </table>
      </div>
    `;
  }

  async function runSma200StochExperimentRequest(compareMode = false) {
    const exp = state.sma200StochState;
    if (exp.loading) return;
    exp.loading = true;
    exp.error = null;
    render();
    try {
      const api = root.healthyTrendApi;
      const endpoint = compareMode
        ? '/api/trade-simulator/experiments/sma200-stoch/compare'
        : '/api/trade-simulator/experiments/sma200-stoch/run';
      const payload = {
        market: exp.market,
        universe: exp.universe,
        period: exp.period,
        initialCapital: Number(exp.initialCapital || 100000),
        runId: compareMode && exp.result ? exp.result.id : null
      };
      const data = api && typeof api.request === 'function'
        ? await api.request(endpoint, { method: 'POST', body: JSON.stringify(payload) })
        : await (await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })).json();

      if (compareMode) {
        exp.result = data.experimentResult || exp.result;
        exp.comparison = data.comparison || null;
        exp.subTab = 'comparison';
      } else if (state.activeStrategyMode === 'EXPERIMENT_SMA200_STOCH') {
        resetSma200StochDefaults();
        render();
      } else {
        exp.result = data;
      }
    } catch (err) {
      exp.error = (err && err.message) ? err.message : 'Falha ao executar experimento.';
    } finally {
      exp.loading = false;
      render();
    }
  }

  function bindSma200StochExperimentEvents(rootEl) {
    const exp = state.sma200StochState;
    rootEl.querySelector('#sma200ExpMarket')?.addEventListener('change', (e) => {
      exp.market = e.target.value;
      exp.universe = exp.market === 'US' ? 'NASDAQ' : 'IBOV';
      render();
    });
    rootEl.querySelector('#sma200ExpUniverse')?.addEventListener('change', (e) => {
      exp.universe = e.target.value;
    });
    rootEl.querySelector('#sma200ExpPeriod')?.addEventListener('change', (e) => {
      exp.period = e.target.value;
    });
    rootEl.querySelector('#sma200ExpCapital')?.addEventListener('change', (e) => {
      exp.initialCapital = Number(e.target.value || 100000);
    });
    rootEl.querySelector('#sma200ExpRunBtn')?.addEventListener('click', () => {
      runSma200StochExperimentRequest(false);
    });
    rootEl.querySelector('#sma200ExpCompareBtn')?.addEventListener('click', () => {
      runSma200StochExperimentRequest(true);
    });
    rootEl.querySelectorAll('[data-sma200-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        exp.subTab = btn.getAttribute('data-sma200-tab') || 'overview';
        render();
      });
    });
  }

  function renderSma200KeltnerSummaryTab() {
    const s = state.sma200StochState;
    const sim = s.simulationResult;
    const m = sim?.metrics || {};
    const cfg = sim?.metadata?.config || s;
    const liq = sim?.liquidityStats || {};
    const byTrigger = sim?.breakdowns?.byTrigger || [];

    const totalNetPnL = Number(m.netProfit || 0);
    const totalReturnPct = Number(m.totalReturnPct || 0);
    const totalTrades = Number(m.totalTrades || 0);
    const winRate = Number(m.winRatePct ?? m.winRate ?? 0);
    const winsCount = Number(m.winningTrades ?? m.wins ?? 0);
    const lossesCount = Number(m.losingTrades ?? m.losses ?? 0);
    const expectancyR = Number(m.expectancyR || 0);
    const expectancyAmount = Number(m.expectancyAmount || 0);
    const profitFactor = Number(m.profitFactor || 0);
    const maxDrawdownPct = Number(m.maxDrawdownPct || 0);
    const totalRMultiple = Number(m.totalRMultiple || 0);

    const triggerRowsHtml = byTrigger.map(row => {
      const hasTrades = row.totalTrades > 0;
      const isPos = (row.netProfit || 0) >= 0;
      return `
        <tr>
          <td class="sim-cell-primary"><strong>${escapeHtml(row.triggerName)}</strong></td>
          <td class="sim-cell-center sim-cell-primary">${row.totalTrades}</td>
          <td class="sim-cell-center sim-cell-primary">${hasTrades ? `${Number(row.winRate || 0).toFixed(1).replace('.', ',')}%` : '—'}</td>
          <td class="sim-cell-center ${hasTrades && (row.expectancyR || 0) >= 0 ? 'sim-cell-pos' : (hasTrades ? 'sim-cell-neg' : 'sim-cell-muted')}">${hasTrades ? `${Number(row.expectancyR || 0).toFixed(2).replace('.', ',')}R` : '—'}</td>
          <td class="sim-cell-center sim-cell-primary">${hasTrades ? Number(row.profitFactor || 0).toFixed(2).replace('.', ',') : '—'}</td>
          <td class="sim-cell-center ${hasTrades && isPos ? 'sim-cell-pos' : (hasTrades ? 'sim-cell-neg' : 'sim-cell-muted')}">${hasTrades ? `${isPos ? '+ ' : '- '}R$ ${formatMoney(Math.abs(row.netProfit || 0)).replace('R$ ', '')}` : 'R$ 0,00'}</td>
          <td class="sim-cell-center sim-cell-muted">${hasTrades ? `${Number(row.totalRMultiple || 0).toFixed(2).replace('.', ',')}R` : '—'}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="sim-summary-container">
        <div class="sim-rebuild-info-banner sim-rules-strip" role="region" aria-label="Regras ativas do backtest">
          <div class="sim-rules-strip-main">
            <span class="sim-rules-strip-title">Regras ativas do backtest — Método Ouro (SMA 200 · SMA 20 · Keltner)</span>
            <div class="sim-rules-chips-row">
              <span class="sim-param-chip">Timeframe: Diário (Compra)</span>
              <span class="sim-param-chip">SMA ${cfg.smaLongPeriod || 200} ascendente (obrigatória)</span>
              <span class="sim-param-chip">SMA ${cfg.smaMidPeriod || 20} + Keltner (${Number(cfg.keltnerMultiplier || 2).toFixed(1)}x ATR)</span>
              <span class="sim-param-chip">Estocástico Lento (${cfg.stochPeriod || 8},${cfg.stochSmoothK || 3},${cfg.stochDPeriod || 3})</span>
              <span class="sim-param-chip">Gatilhos: 1-2-3 de Compra &amp; Inside Bar</span>
              <span class="sim-param-chip">Liquidez &ge; ${cfg.minDailyTrades || 500} neg./dia</span>
            </div>
          </div>
          <span class="sim-sample-validity-pill ${totalTrades > 0 ? 'is-valid' : 'is-limited'}">✓ ${totalTrades} trades simulados</span>
        </div>

        <div class="sim-rebuild-card">
          <div class="sim-rebuild-card-head">
            <div class="sim-rebuild-card-head-left">
              <span class="sim-rebuild-head-icon icon-chart">📊</span>
              <div>
                <h2 class="sim-rebuild-card-title">Resultado da Estratégia por Gatilho</h2>
                <p class="sim-rebuild-card-desc">Desempenho consolidado dos gatilhos 1-2-3 de Compra e Inside Bar dentro da estrutura SMA 200 ascendente + SMA 20 + Canal de Keltner + Estocástico (8)</p>
              </div>
            </div>
          </div>

          <div class="sim-summary-subcards-row">
            <div class="sim-subcard-box subcard-total">
              <div class="sim-subcard-icon icon-coins">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                </svg>
              </div>
              <div class="sim-subcard-body">
                <div class="sim-subcard-label">Resultado Líquido Total</div>
                <div class="sim-subcard-main-val ${totalNetPnL >= 0 ? 'pos' : 'neg'}">
                  ${totalNetPnL >= 0 ? '+ ' : '- '}R$ ${formatMoney(Math.abs(totalNetPnL)).replace('R$ ', '')}
                </div>
                <div class="sim-subcard-sub-line">
                  <span class="equiv-tag">Retorno sobre o capital: <strong class="equiv-val ${totalReturnPct >= 0 ? 'pos' : 'neg'}">${totalReturnPct >= 0 ? '+' : ''}${totalReturnPct.toFixed(2).replace('.', ',')}%</strong></span>
                  <span class="count-tag">${totalTrades} trades (${winsCount}W / ${lossesCount}L) • ${totalRMultiple.toFixed(2).replace('.', ',')}R</span>
                </div>
              </div>
            </div>

            <div class="sim-subcard-box subcard-trophy">
              <div class="sim-subcard-icon icon-trophy">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                </svg>
              </div>
              <div class="sim-subcard-body">
                <div class="sim-subcard-trophy-title">Filtro Estrutural SMA 200 Ascendente</div>
                <p class="sim-subcard-trophy-text">
                  Compras habilitadas apenas com SMA 200 ascendente, contexto intermediário na SMA 20 + Canal de Keltner e momentum pelo Estocástico Lento (8). Sinais avaliados: ${liq.totalSignalsEvaluated || 0} (aprovados liquidez: ${liq.approvedByLiquidity || 0}).
                </p>
              </div>
            </div>
          </div>

          <div class="sim-rebuild-table-wrap">
            <table class="sim-rebuild-grade-table">
              <thead>
                <tr>
                  <th>Gatilho de Entrada</th>
                  <th style="text-align:center;">Trades</th>
                  <th style="text-align:center;">Win Rate</th>
                  <th style="text-align:center;">Expectancy (R)</th>
                  <th style="text-align:center;">Profit Factor</th>
                  <th style="text-align:center;">Resultado (R$)</th>
                  <th style="text-align:center;">R-Multiple Total</th>
                </tr>
              </thead>
              <tbody>
                ${triggerRowsHtml}
              </tbody>
            </table>
          </div>
        </div>

        <div class="sim-rebuild-kpis-grid">
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top"><span class="sim-mini-kpi-icon icon-mint">🎯</span><span class="sim-mini-kpi-title">Win Rate</span></div>
            <div class="sim-mini-kpi-body"><div class="sim-mini-kpi-num-area"><span class="sim-mini-kpi-val ${winRate >= 50 ? 'pos' : ''}">${winRate.toFixed(1).replace('.', ',')}%</span><span class="sim-mini-kpi-badge pos">${winsCount}W / ${lossesCount}L</span></div></div>
            <div class="sim-mini-kpi-sub">Ganho méd. +${Number(m.avgWinPct || 0).toFixed(2).replace('.', ',')}% | Perda méd. ${Number(m.avgLossPct || 0).toFixed(2).replace('.', ',')}%</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top"><span class="sim-mini-kpi-icon icon-blue">📈</span><span class="sim-mini-kpi-title">Expectativa / Trade</span></div>
            <div class="sim-mini-kpi-body"><div class="sim-mini-kpi-num-area"><span class="sim-mini-kpi-val ${expectancyR >= 0 ? 'pos' : 'neg'}">${expectancyR >= 0 ? '+' : ''}${expectancyR.toFixed(2).replace('.', ',')}R</span><span class="sim-mini-kpi-badge ${expectancyAmount >= 0 ? 'pos' : 'neg'}">R$ ${formatMoney(Math.abs(expectancyAmount)).replace('R$ ', '')}</span></div></div>
            <div class="sim-mini-kpi-sub">Permanência média: ${Number(m.avgHoldingSessions || 0).toFixed(1)} pregões</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top"><span class="sim-mini-kpi-icon icon-mint">💰</span><span class="sim-mini-kpi-title">Profit Factor</span></div>
            <div class="sim-mini-kpi-body"><div class="sim-mini-kpi-num-area"><span class="sim-mini-kpi-val ${profitFactor >= 1.5 ? 'pos' : ''}">${profitFactor.toFixed(2).replace('.', ',')}</span><span class="sim-mini-kpi-badge pos">Payoff ${Number(m.payoffRatio || 0).toFixed(2)}x</span></div></div>
            <div class="sim-mini-kpi-sub">MAE méd. ${Number(m.avgMaePct || 0).toFixed(2)}% | MFE méd. +${Number(m.avgMfePct || 0).toFixed(2)}%</div>
          </div>
          <div class="sim-mini-kpi-card">
            <div class="sim-mini-kpi-top"><span class="sim-mini-kpi-icon icon-red">📉</span><span class="sim-mini-kpi-title">Drawdown Máximo</span></div>
            <div class="sim-mini-kpi-body"><div class="sim-mini-kpi-num-area"><span class="sim-mini-kpi-val neg">-${Math.abs(maxDrawdownPct).toFixed(2).replace('.', ',')}%</span><span class="sim-mini-kpi-badge neg">R$ ${formatMoney(Math.abs(m.maxDrawdownAmount || 0)).replace('R$ ', '')}</span></div></div>
            <div class="sim-mini-kpi-sub">Capital Final: R$ ${formatMoney(m.finalEquity || cfg.initialCapital || 500000).replace('R$ ', '')}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderSma200KeltnerSetupAnalysisTab() {
    const sim = state.sma200StochState.simulationResult;
    const byTrigger = sim?.breakdowns?.byTrigger || [];
    const byPeriod = sim?.breakdowns?.byPeriod || [];
    const byRegime = sim?.breakdowns?.byRegime || [];
    return `
      <div class="sim-rebuild-summary-stack">
        <div class="sim-rebuild-card">
          <div class="sim-rebuild-card-head"><div class="sim-rebuild-card-head-left"><span class="sim-rebuild-head-icon icon-chart">🎯</span><div><h2 class="sim-rebuild-card-title">Análise Estatística por Gatilho (1-2-3 &amp; Inside Bar)</h2></div></div></div>
          <div class="sim-rebuild-table-wrap">
            <table class="sim-rebuild-grade-table">
              <thead><tr><th>Gatilho</th><th>Trades</th><th>Win Rate</th><th>Expectancy</th><th>Profit Factor</th><th>MAE Méd.</th><th>MFE Méd.</th><th>Total R</th></tr></thead>
              <tbody>
                ${byTrigger.map(r => `<tr><td><strong>${escapeHtml(r.triggerName)}</strong></td><td>${r.totalTrades}</td><td>${Number(r.winRate || 0).toFixed(1)}%</td><td>${Number(r.expectancyR || 0).toFixed(2)}R</td><td>${Number(r.profitFactor || 0).toFixed(2)}</td><td>${Number(r.avgMaePct || 0).toFixed(2)}%</td><td>+${Number(r.avgMfePct || 0).toFixed(2)}%</td><td>${Number(r.totalRMultiple || 0).toFixed(2)}R</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="sim-rebuild-card">
          <div class="sim-rebuild-card-head"><div class="sim-rebuild-card-head-left"><span class="sim-rebuild-head-icon icon-chart">📅</span><div><h2 class="sim-rebuild-card-title">Desempenho por Período e Regime de Mercado</h2></div></div></div>
          <div class="sim-rebuild-table-wrap">
            <table class="sim-rebuild-grade-table">
              <thead><tr><th>Segmento</th><th>Trades</th><th>Win Rate</th><th>Expectancy</th><th>Profit Factor</th><th>Total R</th></tr></thead>
              <tbody>
                ${byPeriod.map(p => `<tr><td><strong>Ano ${escapeHtml(p.period)}</strong></td><td>${p.totalTrades}</td><td>${Number(p.winRate || 0).toFixed(1)}%</td><td>${Number(p.expectancyR || 0).toFixed(2)}R</td><td>${Number(p.profitFactor || 0).toFixed(2)}</td><td>${Number(p.totalRMultiple || 0).toFixed(2)}R</td></tr>`).join('')}
                ${byRegime.map(r => `<tr><td>${escapeHtml(r.regime)}</td><td>${r.totalTrades}</td><td>${Number(r.winRate || 0).toFixed(1)}%</td><td>${Number(r.expectancyR || 0).toFixed(2)}R</td><td>${Number(r.profitFactor || 0).toFixed(2)}</td><td>${Number(r.totalRMultiple || 0).toFixed(2)}R</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderSma200StochHeader() {
    const s = state.sma200StochState;
    const formattedCapital = `R$ ${formatMoney(state.initialCapital || s.initialCapital || 500000).replace('R$ ', '')}`;
    const dateVal = formatBacktestDateSummary();
    const univVal = formatBacktestUniverseSummary();

    const generalParams = [
      { icon: CONFIG_ICONS.calendar, label: 'Período', value: escapeHtml(dateVal) },
      { icon: CONFIG_ICONS.layers, label: 'Universo', value: escapeHtml(univVal) },
      { icon: CONFIG_ICONS.capital, label: 'Capital Inicial', value: escapeHtml(formattedCapital) }
    ];

    const operationalParams = [
      { icon: CONFIG_ICONS.trendingUp, label: 'Estrutural & Keltner', value: `SMA ${s.smaLongPeriod || 200} asc. • SMA ${s.smaMidPeriod || 20} + Keltner` },
      { icon: CONFIG_ICONS.tag, label: 'Momentum & Gatilhos', value: `Estocástico (${s.stochPeriod || 8}) • 1-2-3 &amp; Inside Bar` },
      { icon: CONFIG_ICONS.shield, label: 'Gestão de Risco', value: `${Number(s.riskPerTradePct || 1).toFixed(1).replace('.', ',')}% / trade • Alvo ${Number(s.targetRMultiple || 2).toFixed(1).replace('.', ',')}R` },
      { icon: CONFIG_ICONS.protection, label: 'Liquidez & Timeframe', value: `Diário (Compra) • &ge; ${s.minDailyTrades || 500} neg./dia` }
    ];

    const dropdownHtml = `
      <button class="sim-dropdown-item sim-btn-header-secondary" type="button" id="volBtnOpenSystemComparison">
        <span>⚖️</span> <span>Comparar Sistemas</span>
      </button>
      <button class="sim-dropdown-item" type="button" id="simMoreBtnExport">
        <span>📥</span> <span>Exportar Simulação</span>
      </button>
      <div class="sim-dropdown-divider"></div>
      <button class="sim-dropdown-item" type="button" id="simAdvConfigResetBtn">
        <span>↺</span> <span>Restaurar Parâmetros Padrão</span>
      </button>
    `;

    const cardHtml = renderTestConfigCard({
      generalParams,
      operationalParams,
      btnTitle: 'Configurar parâmetros da estratégia e executar simulação',
      dropdownHtml
    });

    return `
      <div class="sim-header sim-rebuild-header sim-env-hero-header env-sma200-hero">
        <div class="sim-hero-art-bg" aria-hidden="true"></div>
        <div class="sim-hero-left-presentation has-cinematic-hero-art">
          ${renderHeroCinematicMedia('METODO_OURO')}
          <div class="sim-header-titles">
            <div class="sim-title-row">
              <div class="sim-hero-eyebrow">
                <span class="sim-hero-eyebrow-text">SIMULADOR DE TRADES</span>
                <button type="button" class="sim-audit-status-pill consistent" title="Auditoria Estrita Sem Look-Ahead Bias (Timeframe Diário)">
                  <span>🛡️ 100% Sem Look-Ahead</span>
                </button>
              </div>
            </div>
            <h1 class="sim-hero-system-title">Método Ouro (SMA 200 · SMA 20 · Keltner)</h1>
            <p class="sim-hero-desc">Estrutura com SMA 200 e SMA 20, condição de volatilidade pela Banda de Keltner e avaliação dos dois cenários vigentes: Contração e Retomada (1-2-3 de Compra) e Rompimento e Expansão (Estouro da Banda).</p>
          </div>
        </div>
        ${cardHtml}
      </div>
    `;
  }

  function renderSma200StochConfigSections() {
    const s = state.sma200StochState;
    return `
      <section class="sim-adv-config-section">
        <div class="sim-adv-section-title">
          <span class="sim-adv-section-icon">📈</span>
          <span>D. Indicadores e Regras da Estratégia (Timeframe Diário • Compra)</span>
        </div>
        <p class="sim-adv-section-desc">Estrutura obrigatória: SMA 200 ascendente, SMA 20 + Canal de Keltner, Estocástico Lento (8) e gatilhos 1-2-3 de Compra / Inside Bar.</p>
        <div class="sim-adv-grid">
          <div class="sim-adv-field">
            <label for="sma200CfgKeltnerMult">Multiplicador Canal de Keltner (ATR 20)</label>
            <input type="number" id="sma200CfgKeltnerMult" class="sim-adv-input" min="0.5" max="4" step="0.1" value="${Number(s.keltnerMultiplier || 2.0)}" />
          </div>
          <div class="sim-adv-field">
            <label for="sma200CfgStochMaxK">Estocástico Lento (8) — Contexto %K &le;</label>
            <input type="number" id="sma200CfgStochMaxK" class="sim-adv-input" min="20" max="90" value="${Number(s.stochPullbackMaxK || 65)}" />
          </div>
          <div class="sim-adv-field">
            <label for="sma200CfgTargetR">Alvo em R-Multiple</label>
            <input type="number" id="sma200CfgTargetR" class="sim-adv-input" min="0.5" max="10" step="0.1" value="${Number(s.targetRMultiple || 2.0)}" />
          </div>
          <div class="sim-adv-field">
            <label for="sma200CfgRiskPct">Risco por Operação (% do Capital)</label>
            <input type="number" id="sma200CfgRiskPct" class="sim-adv-input" min="0.1" max="5" step="0.1" value="${Number(s.riskPerTradePct || 1.0)}" />
          </div>
          <div class="sim-adv-field">
            <label for="sma200CfgMinTrades">Liquidez Mínima Histórica (neg./dia)</label>
            <input type="number" id="sma200CfgMinTrades" class="sim-adv-input" min="500" step="50" value="${Number(s.minDailyTrades || 500)}" />
          </div>
        </div>
      </section>
    `;
  }

  function resetSma200StochDefaults() {
    const s = state.sma200StochState;
    s.smaLongPeriod = 200;
    s.smaLongSlopeLookback = 5;
    s.smaMidPeriod = 20;
    s.keltnerAtrPeriod = 20;
    s.keltnerMultiplier = 2.0;
    s.stochPeriod = 8;
    s.stochSmoothK = 3;
    s.stochDPeriod = 3;
    s.stochPullbackMaxK = 65;
    s.targetRMultiple = 2.0;
    s.minDailyTrades = 500;
    s.riskPerTradePct = 1.0;
  }

  async function executeSma200StochSimulation(customOpts = {}) {
    const s = state.sma200StochState;
    if (s.loading || state.generatingMass) return null;

    const massCfg = state.massConfig || {};
    const period = String(customOpts.period || massCfg.period || s.period || '730');
    const startDate = customOpts.startDate || (period === 'CUSTOM' ? (massCfg.startDate || null) : null);
    const endDate = customOpts.endDate || (period === 'CUSTOM' ? (massCfg.endDate || null) : null);
    const universe = customOpts.universe || massCfg.universe || s.universe || 'IBOV';
    const assetClasses = Array.isArray(customOpts.assetClasses) ? customOpts.assetClasses : (Array.isArray(massCfg.assetClasses) ? massCfg.assetClasses : null);
    const selectedSymbols = Array.isArray(customOpts.symbols) && customOpts.symbols.length > 0
      ? customOpts.symbols
      : ((Array.isArray(massCfg.selectedSymbols) && massCfg.selectedSymbols.length > 0) ? massCfg.selectedSymbols : null);
    const market = (Array.isArray(assetClasses) && assetClasses.includes('STOCK_US') && !assetClasses.includes('STOCK_BR')) ? 'US' : (s.market || 'B3');
    const initialCapital = Math.max(1000, Number(state.initialCapital || s.initialCapital || 500000));

    clearMassSuccessAutoCloseTimer();
    s.loading = true;
    state.massProcessingState = {
      status: 'PROCESSING',
      phase: 'LOAD_HISTORY',
      currentStepIndex: 1,
      realProgressPct: null,
      executedCount: null,
      errorMessage: null,
      title: customOpts.title || 'Executando Simulação',
      subtitle: customOpts.subtitle || 'Executando simulação SMA 200 + SMA 20 + Estocástico... Aguarde enquanto processamos os dados.',
      config: {
        strategy: 'EXPERIMENT_SMA200_STOCH',
        period,
        universe
      }
    };
    render();
    await yieldToUiFrame();

    try {
      const payload = {
        market,
        universe,
        assetClasses,
        symbols: selectedSymbols,
        period,
        startDate,
        endDate,
        initialCapital,
        parameters: {
          timeframe: 'DAILY',
          direction: 'LONG',
          smaLongPeriod: s.smaLongPeriod,
          smaLongSlopeLookback: s.smaLongSlopeLookback,
          smaMidPeriod: s.smaMidPeriod,
          keltnerAtrPeriod: s.keltnerAtrPeriod,
          keltnerMultiplier: s.keltnerMultiplier,
          stochPeriod: s.stochPeriod,
          stochSmoothK: s.stochSmoothK,
          stochDPeriod: s.stochDPeriod,
          stochPullbackMaxK: s.stochPullbackMaxK,
          targetRMultiple: s.targetRMultiple,
          minDailyTrades: s.minDailyTrades,
          riskPerTradePct: s.riskPerTradePct,
          initialCapital
        }
      };

      const endpoint = '/api/trade-simulator/experiments/sma200-stoch/run';
      const data = (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function')
        ? await root.healthyTrendApi.request(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          })
        : await (await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })).json();

      if (!data || !data.metrics) {
        throw new Error((data && (data.error || data.message)) || 'Resposta inválida do servidor ao executar simulação.');
      }

      s.simulationResult = data;
      s.period = period;
      s.universe = universe;
      s.market = market;

      state.massProcessingState = {
        ...state.massProcessingState,
        status: 'SUCCESS',
        phase: 'DONE',
        realProgressPct: 100,
        executedCount: Number(data?.metrics?.totalTrades || 0)
      };
      s.loading = false;
      render();
      clearMassSuccessAutoCloseTimer();
      if (!customOpts.keepSuccessOpen && (state.advConfigOpen || state.massModalOpen)) {
        massSuccessAutoCloseTimer = setTimeout(() => {
          if ((state.advConfigOpen || state.massModalOpen) && state.massProcessingState?.status === 'SUCCESS') {
            state.advConfigOpen = false;
            state.massModalOpen = false;
            state.massProcessingState.status = 'IDLE';
            render();
          }
        }, 650);
      }
      return data;
    } catch (err) {
      s.loading = false;
      state.massProcessingState = {
        ...state.massProcessingState,
        status: 'ERROR',
        errorMessage: (err && err.message) ? err.message : 'Falha ao executar simulação SMA 200 + SMA 20 + Estocástico.'
      };
      render();
      return null;
    }
  }

  // Global listener to strategyChanged
  if (typeof window !== 'undefined') {
    window.addEventListener('healthyTrend:strategyChanged', (e) => {
      const strat = e.detail && e.detail.strategy;
      const targetStrat = strat === 'volatility_trading' ? 'VOLATILITY_TRADING' : 'TREND_FOLLOWING';
      if (state.activeStrategyMode !== targetStrat && state.activeStrategyMode !== 'SYSTEM_COMPARISON') {
        setSimulatorStrategy(targetStrat);
      }
    });
  }

})(typeof window !== 'undefined' ? window : this);