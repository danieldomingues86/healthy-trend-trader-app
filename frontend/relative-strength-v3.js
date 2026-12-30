/* ==========================================================================
   Healthy Trend Trader — Força Relativa V3 (Diário e Semanal)
   Implementação de Swing Trade (Diário) e Position Trade (Semanal)
   Com Barra Lateral Interna de Filtros, Seletor de Modalidade e Cards 100% alinhados
   ========================================================================== */
(function () {
  'use strict';

  // Global State
  window.currentRelativeStrengthMarket = window.currentRelativeStrengthMarket || 'b3';
  window.currentRelativeStrengthTimeframe = window.currentRelativeStrengthTimeframe || 'daily';
  window.relativeStrengthSearchQuery = '';
  window.relativeStrengthSelectedGroup = '';
  window.relativeStrengthPageSize = 20;
  window.relativeStrengthCurrentPage = 1;

  function ensureRelativeStrengthState() {
    const staticCache = window.__relativeStrengthStaticCache;
    if (!window.relativeStrengthClassesState) {
      if (typeof relativeStrengthClassesState !== 'undefined') {
        window.relativeStrengthClassesState = relativeStrengthClassesState;
      } else {
        window.relativeStrengthClassesState = {
          selected: 'stock_ibov',
          classes: staticCache?.daily || {},
          dailyClasses: staticCache?.daily || {},
          weeklyClasses: staticCache?.weekly || {},
          updatedAt: staticCache?.updatedAt || null,
          dataAsOf: staticCache?.dataAsOf || null,
          source: staticCache?.source || null,
          loading: false,
          error: false
        };
      }
    }
    const state = window.relativeStrengthClassesState;
    if (state) {
      if (typeof relativeStrengthClassesState !== 'undefined') {
        try {
          if (relativeStrengthClassesState.selected && relativeStrengthClassesState.selected !== 'stock' && !state.selected) {
            state.selected = relativeStrengthClassesState.selected;
          }
        } catch (_) {}
      }
      if (!state.selected || state.selected === 'stock') {
        state.selected = 'stock_ibov';
      }
      if (staticCache) {
        state.dailyClasses = state.dailyClasses || staticCache.daily;
        state.weeklyClasses = state.weeklyClasses || staticCache.weekly;
        if (!state.classes || Object.keys(state.classes).length <= 1) {
          state.classes = (window.currentRelativeStrengthTimeframe === 'weekly' ? staticCache.weekly : staticCache.daily) || state.classes;
        }
      }
    }
    return state;
  }
  ensureRelativeStrengthState();

  function renderRelativeStrengthClassesPage() {
    return renderRelativeStrengthWorkspace();
  }
  window.renderRelativeStrengthClassesPage = renderRelativeStrengthClassesPage;

  function openTickerAnalysis(ticker) {
    if (!ticker) return;
    const sym = String(ticker).trim().toUpperCase();
    window.__pendingChartsTicker = sym;

    try {
      window.dispatchEvent(new CustomEvent('healthyTrend:navigate', {
        detail: { page: 'charts', ticker: sym }
      }));
    } catch (err) {}

    if (typeof window.go === 'function') {
      window.go('charts', sym);
    }

    if (typeof window.loadTickerChart === 'function') {
      window.loadTickerChart(sym);
    } else if (typeof window.TickerChart?.loadTicker === 'function') {
      window.TickerChart.loadTicker(sym);
    } else if (typeof window.openFundamentalsForTicker === 'function') {
      window.openFundamentalsForTicker(sym);
    }
  }
  window.openTickerAnalysis = openTickerAnalysis;

  const text = (pt, en) => window.appLanguage === 'en-US' ? en : pt;

  // Reversible sector localization dictionary
  const sectorNames = {
    'commercial services': ['Serviços comerciais', 'Commercial services'],
    'communications': ['Comunicações', 'Communications'],
    'consumer durables': ['Bens de consumo duráveis', 'Consumer durables'],
    'consumer non-durables': ['Bens de consumo não duráveis', 'Consumer non-durables'],
    'consumer services': ['Serviços ao consumidor', 'Consumer services'],
    'distribution services': ['Serviços de distribuição', 'Distribution services'],
    'electronic technology': ['Tecnologia eletrônica', 'Electronic technology'],
    'energy minerals': ['Energia e minerais', 'Energy minerals'],
    'finance': ['Financeiro', 'Financials'],
    'financials': ['Financeiro', 'Financials'],
    'health services': ['Serviços de saúde', 'Health services'],
    'health technology': ['Tecnologia em saúde', 'Health technology'],
    'industrial services': ['Serviços industriais', 'Industrial services'],
    'non-energy minerals': ['Materiais não energéticos', 'Non-energy minerals'],
    'process industries': ['Indústrias de processo', 'Process industries'],
    'producer manufacturing': ['Indústria de transformação', 'Producer manufacturing'],
    'retail trade': ['Comércio varejista', 'Retail trade'],
    'technology services': ['Serviços de tecnologia', 'Technology services'],
    'transportation': ['Transportes', 'Transportation'],
    'utilities': ['Serviços públicos', 'Utilities'],
    'comércio varejista': ['Comércio varejista', 'Retail trade'],
    'tecnologia eletrônica': ['Tecnologia eletrônica', 'Electronic technology'],
    'materiais não energéticos': ['Materiais não energéticos', 'Non-energy minerals'],
    'serviços de saúde': ['Serviços de saúde', 'Health services'],
    'financeiro': ['Financeiro', 'Financials'],
    'indústria de transformação': ['Indústria de transformação', 'Producer manufacturing'],
    'indústrias de processo': ['Indústrias de processo', 'Process industries'],
    'bens de consumo duráveis': ['Bens de consumo duráveis', 'Consumer durables'],
    'bens de consumo não duráveis': ['Bens de consumo não duráveis', 'Consumer non-durables'],
    'serviços de distribuição': ['Serviços de distribuição', 'Distribution services'],
    'serviços comerciais': ['Serviços comerciais', 'Commercial services'],
    'serviços ao consumidor': ['Serviços ao consumidor', 'Consumer services'],
    'energia e minerais': ['Energia e minerais', 'Energy minerals'],
    'transportes': ['Transportes', 'Transportation'],
    'serviços de tecnologia': ['Serviços de tecnologia', 'Technology services'],
    'serviços públicos': ['Serviços públicos', 'Utilities'],
    'serviços industriais': ['Serviços industriais', 'Industrial services'],
    'comunicações': ['Comunicações', 'Communications'],
    'tecnologia em saúde': ['Tecnologia em saúde', 'Health technology'],
    'logística': ['Logística', 'Logistics'],
    'lajes corporativas': ['Lajes corporativas', 'Corporate offices'],
    'papel/cri': ['Papel/CRI', 'Paper/CRI'],
    'shopping': ['Shopping', 'Shopping'],
    'híbridos': ['Híbridos', 'Hybrid'],
    'outros': ['Outros', 'Other'],
    'tecnologia': ['Tecnologia', 'Technology'],
    'comunicação': ['Comunicação', 'Communication'],
    'consumo': ['Consumo', 'Consumer'],
    'consumo cíclico': ['Consumo Cíclico', 'Cyclical Consumer'],
    'consumo não cíclico': ['Consumo Não Cíclico', 'Non-cyclical Consumer'],
    'petróleo, gás e biocomb.': ['Petróleo, Gás e Biocomb.', 'Oil, Gas & Biofuels'],
    'mineração e siderurgia': ['Mineração e Siderurgia', 'Mining & Steel'],
    'bens industriais': ['Bens Industriais', 'Industrial Goods'],
    'construção civil': ['Construção Civil', 'Civil Construction'],
    'educação': ['Educação', 'Education'],
    'saúde': ['Saúde', 'Healthcare'],
    'transporte e logística': ['Transporte e Logística', 'Transport & Logistics']
  };

  function localizedSector(value) {
    const source = String(value || '').trim();
    if (!source) return text('Não classificado', 'Unclassified');
    const pair = sectorNames[source.toLowerCase()];
    if (pair) return pair[window.appLanguage === 'en-US' ? 1 : 0];
    return source;
  }
  window.relativeClassSectorLabel = localizedSector;

  function formatDisplayDate(rawDate) {
    if (!rawDate) return '07/10/2026';
    const str = String(rawDate).trim();
    if (/^\d{8}$/.test(str)) {
      return `${str.slice(6, 8)}/${str.slice(4, 6)}/${str.slice(0, 4)}`;
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
      const parts = str.slice(0, 10).split('-');
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return str;
  }

  function formatReturn(val) {
    if (!Number.isFinite(val)) return '—';
    const prefix = val >= 0 ? '+' : '';
    return `${prefix}${val.toFixed(1).replace('.', ',')}%`;
  }

  /**
   * Função centralizada única para mapear scores nas 5 faixas e cores oficiais do Healthy Trend Trader:
   * - Score elevado (>= 80): classificação visual VERDE (90+ Líder, 80-89 Qualificado)
   * - Score intermediário (70-79): classificação visual AMARELA (Acompanhar)
   * - Score neutro (50-69): classificação visual CINZA (Em observação)
   * - Score baixo (< 50): classificação visual VERMELHA (Abaixo do filtro)
   */
  function getScoreClassification(rawScore) {
    const score = Number.isFinite(Number(rawScore)) ? Number(rawScore) : 0;
    if (score >= 90) {
      return {
        tier: 'leader',
        tierClass: 'leader',
        badgeClass: 'rs-score-leader',
        label: text('Líder', 'Leader'),
        icon: '🏆',
        colorGroup: 'green'
      };
    }
    if (score >= 80) {
      return {
        tier: 'qualified',
        tierClass: 'qualified',
        badgeClass: 'rs-score-qualified',
        label: text('Qualificado', 'Qualified'),
        icon: '📊',
        colorGroup: 'green'
      };
    }
    if (score >= 70) {
      return {
        tier: 'watch',
        tierClass: 'watch',
        badgeClass: 'rs-score-watch',
        label: text('Acompanhar', 'Watch'),
        icon: '👁️',
        colorGroup: 'yellow'
      };
    }
    if (score >= 50) {
      return {
        tier: 'observation',
        tierClass: 'observation',
        badgeClass: 'rs-score-observation',
        label: text('Em observação', 'Under observation'),
        icon: '⏱️',
        colorGroup: 'gray'
      };
    }
    return {
      tier: 'laggard',
      tierClass: 'laggard',
      badgeClass: 'rs-score-laggard',
      label: text('Abaixo do filtro', 'Below filter'),
      icon: '❗',
      colorGroup: 'red'
    };
  }

  function getScoreBadgeClass(score) {
    return getScoreClassification(score).badgeClass;
  }

  function getLeituraInfo(item, timeframe) {
    const score = Number(item.score ?? item.rsScore ?? 0);
    const classification = getScoreClassification(score);

    // No Semanal, adicionamos contexto de tendência estrutural se estiver em contra-tendência
    if (timeframe === 'weekly') {
      const trendState = item.weeklyTrend?.state || item.trendState;
      if (score >= 90 && trendState === 'BEARISH') {
        return {
          ...classification,
          label: text('Líder (Tendência frágil)', 'Leader (Weak trend)'),
          tooltip: text('Score elevado, porém com tendência semanal baixista que requer reversão.', 'High score, but bearish weekly trend.')
        };
      }
      if (score >= 80 && trendState === 'BEARISH') {
        return {
          ...classification,
          label: text('Qualificado (Tendência frágil)', 'Qualified (Weak trend)'),
          tooltip: text('Score qualificado, porém com tendência semanal baixista que requer reversão.', 'Qualified score, but bearish weekly trend.')
        };
      }
    }

    return classification;
  }

  // --- Handlers & Global Switchers ---

  window.switchRelativeStrengthMarket = function (market) {
    window.currentRelativeStrengthMarket = market;
    window.relativeStrengthSearchQuery = '';
    window.relativeStrengthSelectedGroup = '';
    window.relativeStrengthCurrentPage = 1;
    if (market === 'b3') {
      const state = ensureRelativeStrengthState();
      if (state) {
        if (!['stock_ibov', 'stock_other', 'fii', 'bdr'].includes(state.selected)) {
          state.selected = 'stock_ibov';
        }
      }
      renderRelativeStrengthClassesPage();
      if (typeof window.loadRelativeStrengthClassesForTimeframe === 'function') {
        window.loadRelativeStrengthClassesForTimeframe(window.currentRelativeStrengthTimeframe || 'daily').catch(() => {});
      }
    } else if (market === 'nasdaq' && typeof window.fetchNasdaqData === 'function') {
      renderRelativeStrengthClassesPage();
      window.fetchNasdaqData(window.currentRelativeStrengthTimeframe || 'daily').then(() => {
        renderRelativeStrengthClassesPage();
      }).catch(() => {});
    }
  };

  window.switchRelativeStrengthTimeframe = async function (timeframe) {
    if (window.currentRelativeStrengthTimeframe === timeframe) return;
    window.currentRelativeStrengthTimeframe = timeframe;
    window.relativeStrengthCurrentPage = 1;

    const state = ensureRelativeStrengthState();
    if (state) {
      if (timeframe === 'weekly') {
        state.classes = state.weeklyClasses || (window.__relativeStrengthStaticCache && window.__relativeStrengthStaticCache.weekly) || state.classes;
      } else {
        state.classes = state.dailyClasses || (window.__relativeStrengthStaticCache && window.__relativeStrengthStaticCache.daily) || state.classes;
      }
    }

    renderRelativeStrengthClassesPage();

    if (window.currentRelativeStrengthMarket === 'nasdaq') {
      if (typeof window.fetchNasdaqData === 'function') {
        window.fetchNasdaqData(timeframe).then(() => renderRelativeStrengthClassesPage()).catch(() => {});
      }
    } else {
      if (typeof window.loadRelativeStrengthClassesForTimeframe === 'function') {
        window.loadRelativeStrengthClassesForTimeframe(timeframe).catch(() => {});
      }
    }
  };

  window.selectRelativeStrengthClass = function (classKey) {
    if (!classKey) return;
    window.currentRelativeStrengthMarket = 'b3';
    const state = ensureRelativeStrengthState();
    if (state) {
      state.selected = classKey;
    }
    if (typeof relativeStrengthClassesState !== 'undefined') {
      try { relativeStrengthClassesState.selected = classKey; } catch (_) {}
    }
    window.relativeStrengthSelectedGroup = '';
    window.relativeStrengthCurrentPage = 1;
    if (typeof renderRelativeStrengthWorkspace === 'function') {
      renderRelativeStrengthWorkspace();
    } else if (typeof window.renderRelativeStrengthClassesPage === 'function') {
      window.renderRelativeStrengthClassesPage();
    }
  };

  window.handleRelativeStrengthSearch = function (value) {
    window.relativeStrengthSearchQuery = String(value || '').toUpperCase();
    window.relativeStrengthCurrentPage = 1;
    updateTableAndPaginationOnly();
  };

  window.handleRelativeStrengthGroupChange = function (value) {
    window.relativeStrengthSelectedGroup = String(value || '');
    window.relativeStrengthCurrentPage = 1;
    updateTableAndPaginationOnly();
  };

  // --- Sorting State & Handlers ---
  window.relativeStrengthSortColumn = window.relativeStrengthSortColumn || 'score';
  window.relativeStrengthSortDirection = window.relativeStrengthSortDirection || 'desc';

  function getSortIndicator(col) {
    if ((window.relativeStrengthSortColumn || 'score') !== col) return '';
    return (window.relativeStrengthSortDirection || 'desc') === 'asc' ? ' ▲' : ' ▼';
  }

  window.handleRelativeStrengthSort = function (column) {
    if (!column) return;
    if (window.relativeStrengthSortColumn === column) {
      window.relativeStrengthSortDirection = window.relativeStrengthSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      window.relativeStrengthSortColumn = column;
      if (['symbol', 'company', 'group'].includes(column)) {
        window.relativeStrengthSortDirection = 'asc';
      } else {
        window.relativeStrengthSortDirection = 'desc';
      }
    }
    window.relativeStrengthCurrentPage = 1;
    if (typeof renderRelativeStrengthWorkspace === 'function') {
      renderRelativeStrengthWorkspace();
    } else if (typeof renderRelativeStrengthClassesPage === 'function') {
      renderRelativeStrengthClassesPage();
    }
  };

  // --- Resilience Centered Analytical Modal ---

  window.activeResilienceDrawerSymbol = null;
  window.activeResilienceDrawerTab = 'resilience';
  window.resilienceModalState = {
    loading: false,
    error: null
  };
  let lastResilienceTriggerEl = null;

  function escapeAttr(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function isDatasetStale(dataset) {
    if (!dataset) return false;
    if (String(dataset.sourceLabel || '').toLowerCase().includes('offline')) return true;
    const raw = String(dataset.dateLabel || '').trim();
    const m = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return false;
    const dt = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    const diffDays = (Date.now() - dt.getTime()) / 86400000;
    return Number.isFinite(diffDays) && diffDays > 7;
  }

  window.openResilienceAnalysis = function (symbol, tab = 'resilience', options = {}) {
    if (!symbol) return;
    if (typeof document !== 'undefined' && document.activeElement && document.activeElement !== document.body) {
      lastResilienceTriggerEl = document.activeElement;
    }
    const cleanSymbol = String(symbol).trim().toUpperCase();
    // Evita manter dados do ativo anterior durante troca/carregamento
    if (window.activeResilienceDrawerSymbol !== cleanSymbol) {
      window.resilienceModalState = {
        loading: Boolean(options.loading),
        error: options.error || null
      };
    } else if (options && (options.loading !== undefined || options.error !== undefined)) {
      window.resilienceModalState = {
        loading: Boolean(options.loading),
        error: options.error || null
      };
    }
    window.activeResilienceDrawerSymbol = cleanSymbol;
    window.activeResilienceDrawerTab = ['summary', 'rs', 'resilience'].includes(tab) ? tab : 'resilience';
    renderResilienceDrawer();
  };

  window.closeResilienceDrawer = function () {
    const backdrop = document.getElementById('rsAnalysisDrawerBackdrop');
    const modal = document.getElementById('rsAnalysisDrawer');
    if (modal) modal.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('rs-modal-open');
    }
    window.activeResilienceDrawerSymbol = null;
    window.resilienceModalState = { loading: false, error: null };
    const wrap = document.getElementById('rsAnalysisDrawerWrap');
    if (wrap) {
      wrap.setAttribute('aria-hidden', 'true');
      setTimeout(() => {
        if (!window.activeResilienceDrawerSymbol && wrap) {
          wrap.innerHTML = '';
        }
      }, 220);
    }
    if (lastResilienceTriggerEl && typeof lastResilienceTriggerEl.focus === 'function') {
      try {
        lastResilienceTriggerEl.focus();
      } catch (_) {}
    }
    lastResilienceTriggerEl = null;
  };
  window.closeResilienceModal = window.closeResilienceDrawer;

  window.retryResilienceModalLoad = async function () {
    const sym = window.activeResilienceDrawerSymbol;
    if (!sym) return;
    window.resilienceModalState = { loading: true, error: null };
    renderResilienceDrawer();
    try {
      const timeframe = window.currentRelativeStrengthTimeframe || 'daily';
      if (window.currentRelativeStrengthMarket === 'nasdaq' && typeof window.fetchNasdaqData === 'function') {
        await window.fetchNasdaqData(timeframe, true);
      } else if (typeof window.loadRelativeStrengthClassesForTimeframe === 'function') {
        await window.loadRelativeStrengthClassesForTimeframe(timeframe, true);
      }
      window.resilienceModalState = { loading: false, error: null };
    } catch (err) {
      window.resilienceModalState = {
        loading: false,
        error: text(
          'Não foi possível atualizar os dados de Resiliência no momento. Verifique sua conexão e tente novamente.',
          'Unable to refresh Resilience data right now. Check your connection and try again.'
        )
      };
    }
    if (window.activeResilienceDrawerSymbol === sym) {
      renderResilienceDrawer();
    }
  };

  window.switchResilienceDrawerTab = function (tab) {
    if (!['summary', 'rs', 'resilience'].includes(tab)) return;
    window.activeResilienceDrawerTab = tab;
    const bodyEl = document.getElementById('rsDrawerBodyContent');
    if (bodyEl && window.activeResilienceDrawerSymbol) {
      bodyEl.innerHTML = renderDrawerTabContent(window.activeResilienceDrawerSymbol, tab);
    }
    const tabs = document.querySelectorAll('.rs-drawer-tab');
    tabs.forEach(t => {
      if (t.dataset.tab === tab) {
        t.classList.add('active');
        t.setAttribute('aria-selected', 'true');
      } else {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      }
    });
  };

  function getTickerAvatarMarkup(symbol) {
    const sym = String(symbol || '').toUpperCase();
    if (sym.startsWith('PETR')) {
      return '<div class="rs-drawer-avatar avatar-br">BR</div>';
    }
    if (sym.startsWith('VALE')) {
      return '<div class="rs-drawer-avatar avatar-vale">VA</div>';
    }
    if (sym.startsWith('ITUB')) {
      return '<div class="rs-drawer-avatar avatar-itau">IT</div>';
    }
    const initials = sym.slice(0, 2);
    return '<div class="rs-drawer-avatar">' + initials + '</div>';
  }

  function renderResilienceSkeletonMarkup() {
    return `
      <div class="rs-modal-loading-state" role="status" aria-live="polite" aria-label="${text('Carregando análise de Resiliência', 'Loading Resilience analysis')}">
        <div class="rs-skeleton-line rs-skeleton-intro"></div>
        <div class="rs-stat-cards-grid rs-resilience-kpi-grid">
          ${[1, 2, 3, 4].map(() => `
            <div class="rs-stat-card rs-skeleton-card">
              <div class="rs-skeleton-line rs-skeleton-label"></div>
              <div class="rs-skeleton-line rs-skeleton-value"></div>
              <div class="rs-skeleton-line rs-skeleton-desc"></div>
            </div>
          `).join('')}
        </div>
        <div class="rs-chart-section rs-skeleton-chart">
          <div class="rs-skeleton-line rs-skeleton-chart-title"></div>
          <div class="rs-skeleton-bar"></div>
          <div class="rs-skeleton-bar rs-skeleton-bar-short"></div>
        </div>
      </div>
    `;
  }

  function renderDrawerTabContent(symbol, activeTab, options = {}) {
    const dataset = options.dataset || getActiveDataset();
    const item = options.item || (dataset.items || []).find(i => i.symbol === symbol) || { symbol };
    const resModel = typeof MarketResilienceModel !== 'undefined'
      ? MarketResilienceModel
      : (typeof window !== 'undefined' ? window.MarketResilienceModel : null);
    const res = options.res !== undefined
      ? options.res
      : ((resModel ? resModel.resolve(item) : item.resilience12m) || null);
    const score = Number(item.score ?? item.rsScore ?? 0);
    const leitura = getLeituraInfo(item, window.currentRelativeStrengthTimeframe);
    const company = item.name || item.companyName || symbol;
    const sector = localizedSector(item.sector || '—');
    const benchmarkCode = (res && res.benchmark) || dataset.benchmarkLabel || 'IBOV';
    const benchmarkName = resModel && typeof resModel.formatBenchmarkName === 'function'
      ? resModel.formatBenchmarkName(benchmarkCode)
      : (benchmarkCode === 'IBOV' ? 'Ibovespa' : benchmarkCode);
    const modalFlags = {
      loading: Boolean(options.loading ?? window.resilienceModalState?.loading ?? (window.relativeStrengthClassesState?.loading && !res)),
      error: options.error ?? window.resilienceModalState?.error ?? null
    };

    if (activeTab === 'summary') {
      const hasValidRes = res && Number.isFinite(Number(res.outperformance)) && Number.isFinite(Number(res.beatRate));
      const outperfSummary = hasValidRes && resModel ? resModel.formatOutperformance(res.outperformance) : '—';
      const beatSummary = hasValidRes ? `${Number(res.beatRate).toFixed(1).replace('.', ',')}%` : '—';

      return `
        <div class="rs-drawer-summary-view">
          <div class="rs-drawer-hero-metric">
            <div class="rs-d-metric-box">
              <span class="rs-d-label">${text('Força Relativa (RS)', 'Relative Strength (RS)')}</span>
              <span class="rs-d-val rs-d-rs">${score}</span>
              <span class="rs-reading-badge ${leitura.tierClass}">${leitura.icon} ${leitura.label}</span>
            </div>
            <div class="rs-d-metric-box">
              <span class="rs-d-label">${text('Comportamento em quedas (12M)', 'Down-day behavior (12M)')}</span>
              <span class="rs-d-val ${hasValidRes && Number(res.outperformance) >= 0 ? 'val-positive' : (hasValidRes ? 'val-negative' : 'val-neutral')}">${outperfSummary}</span>
              <span class="rs-d-sub-note">${hasValidRes
                ? text(`Superou o ${benchmarkName} em ${beatSummary} dos dias negativos`, `Beat ${benchmarkName} on ${beatSummary} of down days`)
                : text('Sem dados suficientes no período', 'Insufficient data in period')}</span>
            </div>
          </div>

          <div class="rs-summary-details-card">
            <h4>${text('Dados do Ativo', 'Asset Details')}</h4>
            <div class="rs-summary-grid">
              <div class="rs-summary-row"><span>${text('Empresa', 'Company')}</span><b>${company}</b></div>
              <div class="rs-summary-row"><span>${text('Setor / Segmento', 'Sector / Segment')}</span><b>${sector}</b></div>
              <div class="rs-summary-row"><span>${text('Retorno 1M', '1M Return')}</span><b class="${Number(item.m1) >= 0 ? 'val-positive' : 'val-negative'}">${formatReturn(item.m1)}</b></div>
              <div class="rs-summary-row"><span>${text('Retorno 3M', '3M Return')}</span><b class="${Number(item.m3) >= 0 ? 'val-positive' : 'val-negative'}">${formatReturn(item.m3)}</b></div>
              <div class="rs-summary-row"><span>${text('Benchmark de referência', 'Reference benchmark')}</span><b>${benchmarkName} (${benchmarkCode})</b></div>
              <div class="rs-summary-row"><span>${text('Posição no Ranking RS', 'RS Ranking Position')}</span><b>${item.globalRank || item.rank ? '#' + (item.globalRank || item.rank) : '—'}</b></div>
            </div>
          </div>

          <div class="rs-drawer-quick-actions">
            <button type="button" class="rs-btn-drawer-chart" onclick="window.closeResilienceDrawer && window.closeResilienceDrawer(); window.openTickerAnalysis && window.openTickerAnalysis('${symbol}')">
              📊 ${text('Abrir Gráfico Técnico', 'Open Technical Chart')}
            </button>
            <button type="button" class="rs-btn-drawer-wl" onclick="window.addToWatchlist && window.addToWatchlist('${symbol}', { origin: 'relative-strength', rsScore: ${score} })">
              + ${text('Adicionar à Watchlist', 'Add to Watchlist')}
            </button>
          </div>
        </div>
      `;
    }

    if (activeTab === 'rs') {
      return `
        <div class="rs-drawer-rs-view">
          <div class="rs-drawer-callout">
            <span class="rs-callout-arrow" aria-hidden="true">↗</span>
            <span>${text('A Força Relativa mede o desempenho do ativo comparado ao mercado e define exclusivamente o ranking e a classificação de liderança.', 'Relative strength measures asset performance against the market and solely determines ranking and leadership classification.')}</span>
          </div>

          <div class="rs-stat-cards-grid rs-resilience-kpi-grid">
            <div class="rs-stat-card">
              <div class="rs-stat-label-top">${text('Pontuação RS Oficial', 'Official RS Score')}</div>
              <div class="rs-stat-value rs-val-accent">${score} <span class="rs-stat-unit">/ 100</span></div>
              <div class="rs-stat-desc">${text('Percentil de força relativa no universo selecionado.', 'Relative strength percentile in the selected universe.')}</div>
            </div>
            <div class="rs-stat-card">
              <div class="rs-stat-label-top">${text('Classificação RS', 'RS Classification')}</div>
              <div class="rs-stat-value rs-stat-value-sm">${leitura.icon} ${leitura.label}</div>
              <div class="rs-stat-desc">${text('Faixa oficial baseada estritamente no score RS.', 'Official tier based strictly on RS score.')}</div>
            </div>
            <div class="rs-stat-card">
              <div class="rs-stat-label-top">${text('Retorno 1 Mês (21d)', '1 Month Return (21d)')}</div>
              <div class="rs-stat-value ${Number(item.m1) >= 0 ? 'val-positive' : 'val-negative'}">${formatReturn(item.m1)}</div>
              <div class="rs-stat-desc">${text('Desempenho acumulado no curto prazo.', 'Cumulative short-term performance.')}</div>
            </div>
            <div class="rs-stat-card">
              <div class="rs-stat-label-top">${text('Retorno 3 Meses (63d)', '3 Months Return (63d)')}</div>
              <div class="rs-stat-value ${Number(item.m3) >= 0 ? 'val-positive' : 'val-negative'}">${formatReturn(item.m3)}</div>
              <div class="rs-stat-desc">${text('Desempenho acumulado no médio prazo.', 'Cumulative medium-term performance.')}</div>
            </div>
          </div>

          <div class="rs-drawer-interpretation-card">
            <div class="rs-interp-icon-wrap" aria-hidden="true">★</div>
            <div class="rs-interp-text">
              <strong>${text('Regra de Classificação:', 'Classification Rule:')}</strong> ${resModel ? resModel.TOOLTIPS.rsReading : 'Classificação baseada exclusivamente na Força Relativa (RS). A Resiliência não altera o ranking nem a liderança.'}
            </div>
          </div>
        </div>
      `;
    }

    // Aba 'resilience' — Avaliação rigorosa dos estados do modal
    const modalStatus = resModel && typeof resModel.evaluateModalState === 'function'
      ? resModel.evaluateModalState(res, modalFlags)
      : (modalFlags.loading ? 'loading' : (modalFlags.error ? 'error' : (res ? 'ready' : 'no_data')));

    if (modalStatus === 'loading') {
      return renderResilienceSkeletonMarkup();
    }

    if (modalStatus === 'error') {
      return `
        <div class="rs-modal-state-card is-error" role="alert">
          <div class="rs-state-icon" aria-hidden="true">⚠</div>
          <div class="rs-state-body">
            <h4>${text('Erro ao carregar dados de Resiliência', 'Error loading Resilience data')}</h4>
            <p>${escapeAttr(modalFlags.error || text('Ocorreu uma falha ao recuperar os dados históricos deste ativo.', 'Failed to retrieve historical data for this asset.'))}</p>
            <button type="button" class="rs-btn-retry" onclick="window.retryResilienceModalLoad && window.retryResilienceModalLoad()">
              ↻ ${text('Tentar novamente', 'Try again')}
            </button>
          </div>
        </div>
      `;
    }

    if (modalStatus === 'no_data') {
      return `
        <div class="rs-modal-state-card is-empty" role="status">
          <div class="rs-state-icon" aria-hidden="true">ℹ</div>
          <div class="rs-state-body">
            <h4>${text('Dados indisponíveis no período', 'Data unavailable for period')}</h4>
            <p>${text('Não existem dados suficientes para este ativo no período selecionado.', 'There is not enough data for this asset in the selected period.')}</p>
          </div>
        </div>
      `;
    }

    const matchedDays = Number(res.matchedDays ?? res.marketDownDays ?? 0);
    const marketDownDays = Number(res.marketDownDays ?? matchedDays);

    if (modalStatus === 'insufficient_sample') {
      return `
        <div class="rs-modal-state-card is-insufficient" role="status">
          <div class="rs-state-icon" aria-hidden="true">◔</div>
          <div class="rs-state-body">
            <h4>${text('Amostra insuficiente para uma análise confiável de Resiliência.', 'Insufficient sample for a reliable Resilience analysis.')}</h4>
            <p>${text(
              `Foram observados apenas ${matchedDays} dias negativos do ${benchmarkName} com negociação válida para ${symbol} na janela de 12 meses (mínimo recomendado: ${resModel?.MIN_RELIABLE_SAMPLE_DAYS || 15} observações).`,
              `Only ${matchedDays} negative ${benchmarkName} sessions with valid trading were observed for ${symbol} in the 12-month window (recommended minimum: ${resModel?.MIN_RELIABLE_SAMPLE_DAYS || 15} observations).`
            )}</p>
            <div class="rs-state-sample-pill">${text('Observações disponíveis:', 'Available observations:')} <strong>${matchedDays} ${text('pregões negativos', 'negative sessions')}</strong></div>
          </div>
        </div>
      `;
    }

    // Estado 'ready' — Dados disponíveis (sem Score de Resiliência concorrente)
    const outperfNum = Number(res.outperformance);
    const beatRateNum = Number(res.beatRate);
    const assetDropNum = Number(res.avgAssetDrop);
    const benchDropNum = Number(res.avgBenchDrop);
    const beatCount = Number.isFinite(Number(res.beatCount)) ? Number(res.beatCount) : null;

    const outperfVal = resModel ? resModel.formatOutperformance(outperfNum) : `${outperfNum.toFixed(1).replace('.', ',')} p.p.`;
    const assetDropVal = resModel ? resModel.formatPercent(assetDropNum) : `${assetDropNum.toFixed(1).replace('.', ',')}%`;
    const benchDropVal = resModel ? resModel.formatPercent(benchDropNum) : `${benchDropNum.toFixed(1).replace('.', ',')}%`;
    const beatRateVal = `${beatRateNum.toFixed(1).replace('.', ',')}%`;

    const objectiveReading = resModel && typeof resModel.buildObjectiveReading === 'function'
      ? resModel.buildObjectiveReading(res, symbol, benchmarkCode)
      : (res.interpretation || '');

    const scale = resModel && typeof resModel.computeComparativeScale === 'function'
      ? resModel.computeComparativeScale(assetDropNum, benchDropNum)
      : {
          assetValue: assetDropNum,
          benchValue: benchDropNum,
          scaleMax: Math.max(Math.abs(assetDropNum), Math.abs(benchDropNum), 1) * 1.15,
          hasPositive: assetDropNum > 0 || benchDropNum > 0,
          assetWidthPct: Math.min(100, Math.max(8, (Math.abs(assetDropNum) / Math.max(Math.abs(assetDropNum), Math.abs(benchDropNum), 1)) * 100)),
          benchWidthPct: Math.min(100, Math.max(8, (Math.abs(benchDropNum) / Math.max(Math.abs(assetDropNum), Math.abs(benchDropNum), 1)) * 100)),
          assetIsPositive: assetDropNum >= 0,
          benchIsPositive: benchDropNum >= 0,
          assetFellMore: assetDropNum < benchDropNum
        };

    const outperfClass = outperfNum > 0.05 ? 'val-positive' : (outperfNum < -0.05 ? 'val-negative' : 'val-neutral');
    const assetToneClass = assetDropNum >= 0 ? 'val-positive' : (assetDropNum < benchDropNum ? 'val-negative' : 'val-neutral');
    const beatTooltip = beatCount !== null && matchedDays > 0
      ? text(
          `Percentual calculado sobre ${matchedDays} pregões negativos do ${benchmarkName}: ${symbol} superou o índice em ${beatCount} de ${matchedDays} sessões (${beatRateVal}).`,
          `Calculated over ${matchedDays} negative ${benchmarkName} sessions: ${symbol} outperformed the index in ${beatCount} of ${matchedDays} sessions (${beatRateVal}).`
        )
      : text(
          `Percentual de pregões negativos do ${benchmarkName} em que o retorno diário do ativo foi superior ao do índice.`,
          `Percentage of negative ${benchmarkName} sessions where the asset daily return exceeded the index.`
        );
    const outperfTooltip = text(
      'Indica quantos pontos percentuais o ativo superou ou ficou abaixo do índice de referência nos períodos negativos.',
      'Shows by how many percentage points the asset outperformed or underperformed the benchmark on negative days.'
    );
    const assetDropTooltip = text(
      `Retorno médio diário de ${symbol} exclusivamente nos pregões em que o ${benchmarkName} fechou negativo (< 0%).`,
      `Average daily return of ${symbol} exclusively on sessions when ${benchmarkName} closed down (< 0%).`
    );
    const benchDropTooltip = text(
      `Retorno médio diário do ${benchmarkName} nos mesmos ${matchedDays || marketDownDays} pregões negativos considerados na amostra.`,
      `Average daily return of ${benchmarkName} across the same ${matchedDays || marketDownDays} negative sessions in the sample.`
    );

    const diffLabel = outperfNum >= 0
      ? text('Diferença média favorável', 'Favorable average spread')
      : text('Diferença média relativa', 'Relative average spread');

    const assetBarTone = scale.assetIsPositive ? 'fill-positive' : (scale.assetFellMore ? 'fill-asset-worse' : 'fill-asset-better');
    const scaleMidLabel = `-${(scale.scaleMax / 2).toFixed(1).replace('.', ',')}%`;
    const scaleMaxLabel = `-${scale.scaleMax.toFixed(1).replace('.', ',')}%`;
    const scalePosLabel = `+${scale.scaleMax.toFixed(1).replace('.', ',')}%`;

    return `
      <!-- Introdução contextual curta -->
      <p class="rs-resilience-intro">
        ${text(
          'Análise do comportamento do ativo durante períodos de queda do mercado, comparando sua reação com o índice de referência.',
          'Analysis of asset behavior during market downturns, comparing its reaction against the reference index.'
        )}
      </p>

      <!-- 4 Indicadores Objetivos em Linha (Desktop) -->
      <div class="rs-stat-cards-grid rs-resilience-kpi-grid" aria-label="${text('Indicadores de Resiliência', 'Resilience indicators')}">
        <article class="rs-stat-card rs-kpi-card">
          <div class="rs-stat-card-head">
            <span class="rs-stat-label-top">${text('Outperformance média', 'Average outperformance')}</span>
            <span class="rs-info-tip" tabindex="0" title="${escapeAttr(outperfTooltip)}" aria-label="${escapeAttr(outperfTooltip)}">ⓘ</span>
          </div>
          <div class="rs-stat-value ${outperfClass}">${outperfVal}</div>
          <p class="rs-stat-desc">${text(`Diferença média de desempenho entre o ativo e o ${benchmarkName} durante os períodos analisados.`, `Average performance spread between the asset and ${benchmarkName} over the analyzed periods.`)}</p>
        </article>

        <article class="rs-stat-card rs-kpi-card">
          <div class="rs-stat-card-head">
            <span class="rs-stat-label-top">${text('Dias em que superou o índice', 'Days beating the index')}</span>
            <span class="rs-info-tip" tabindex="0" title="${escapeAttr(beatTooltip)}" aria-label="${escapeAttr(beatTooltip)}">ⓘ</span>
          </div>
          <div class="rs-stat-value val-neutral">${beatRateVal}</div>
          <p class="rs-stat-desc">${text('Percentual de dias negativos do mercado em que o ativo apresentou desempenho superior ao índice.', 'Percentage of negative market days where the asset outperformed the index.')}</p>
        </article>

        <article class="rs-stat-card rs-kpi-card">
          <div class="rs-stat-card-head">
            <span class="rs-stat-label-top">${text('Queda média do ativo', 'Asset average drop')}</span>
            <span class="rs-info-tip" tabindex="0" title="${escapeAttr(assetDropTooltip)}" aria-label="${escapeAttr(assetDropTooltip)}">ⓘ</span>
          </div>
          <div class="rs-stat-value ${assetToneClass}">${assetDropVal}</div>
          <p class="rs-stat-desc">${text('Queda média do ativo nos dias negativos do índice.', 'Average asset move on index down days.')}</p>
        </article>

        <article class="rs-stat-card rs-kpi-card">
          <div class="rs-stat-card-head">
            <span class="rs-stat-label-top">${text(`Queda média do ${benchmarkName}`, `${benchmarkName} average drop`)}</span>
            <span class="rs-info-tip" tabindex="0" title="${escapeAttr(benchDropTooltip)}" aria-label="${escapeAttr(benchDropTooltip)}">ⓘ</span>
          </div>
          <div class="rs-stat-value val-bench">${benchDropVal}</div>
          <p class="rs-stat-desc">${text('Queda média do índice de referência nos mesmos períodos.', 'Average drop of the reference index over the same periods.')}</p>
        </article>
      </div>

      <!-- Gráfico Comparativo em Escala Comum -->
      <section class="rs-chart-section rs-comparative-chart-section" aria-label="${text(`Desempenho Relativo — Dias Negativos do ${benchmarkName}`, `Relative Performance — Negative Days of ${benchmarkName}`)}">
        <div class="rs-chart-header-row">
          <div>
            <h4 class="rs-chart-title">
              <span>${text(`Desempenho Relativo — Dias Negativos do ${benchmarkName}`, `Relative Performance — Negative Days of ${benchmarkName}`)}</span>
            </h4>
            <p class="rs-chart-subtitle">${text('Comparação direta na mesma escala percentual de retorno médio diário nos pregões negativos do índice.', 'Direct comparison on a shared percentage scale of average daily return during negative index sessions.')}</p>
          </div>
          <div class="rs-chart-diff-callout ${outperfNum >= 0 ? 'is-favorable' : 'is-unfavorable'}">
            <span class="rs-adv-label">${diffLabel}</span>
            <span class="rs-adv-val ${outperfClass}">${outperfVal}</span>
          </div>
        </div>

        <div class="rs-comparative-bars ${scale.hasPositive ? 'has-diverging-axis' : 'is-negative-axis'}">
          ${scale.hasPositive ? `
            <div class="rs-comp-scale-header diverging">
              <span>${scaleMaxLabel}</span>
              <span class="rs-zero-tick">0,0%</span>
              <span>${scalePosLabel}</span>
            </div>
            <div class="rs-comp-row">
              <div class="rs-comp-label"><strong>${symbol}</strong><span>${text('Ativo', 'Asset')}</span></div>
              <div class="rs-comp-diverging-track">
                <div class="rs-comp-half is-neg">
                  ${!scale.assetIsPositive ? `<div class="rs-comp-bar ${assetBarTone}" style="width:${scale.assetWidthPct}%;"></div>` : ''}
                </div>
                <div class="rs-comp-zero-line" aria-hidden="true"></div>
                <div class="rs-comp-half is-pos">
                  ${scale.assetIsPositive ? `<div class="rs-comp-bar ${assetBarTone}" style="width:${scale.assetWidthPct}%;"></div>` : ''}
                </div>
              </div>
              <span class="rs-comp-val ${assetToneClass}">${assetDropVal}</span>
            </div>
            <div class="rs-comp-row">
              <div class="rs-comp-label"><strong>${benchmarkCode}</strong><span>${text('Referência', 'Benchmark')}</span></div>
              <div class="rs-comp-diverging-track">
                <div class="rs-comp-half is-neg">
                  ${!scale.benchIsPositive ? `<div class="rs-comp-bar fill-bench" style="width:${scale.benchWidthPct}%;"></div>` : ''}
                </div>
                <div class="rs-comp-zero-line" aria-hidden="true"></div>
                <div class="rs-comp-half is-pos">
                  ${scale.benchIsPositive ? `<div class="rs-comp-bar fill-bench" style="width:${scale.benchWidthPct}%;"></div>` : ''}
                </div>
              </div>
              <span class="rs-comp-val val-bench">${benchDropVal}</span>
            </div>
          ` : `
            <div class="rs-comp-scale-header">
              <span class="rs-zero-tick">0,0%</span>
              <span>${scaleMidLabel}</span>
              <span>${scaleMaxLabel}</span>
            </div>
            <div class="rs-comp-row">
              <div class="rs-comp-label"><strong>${symbol}</strong><span>${text('Ativo', 'Asset')}</span></div>
              <div class="rs-comp-track">
                <div class="rs-comp-bar ${assetBarTone}" style="width:${scale.assetWidthPct}%;"></div>
              </div>
              <span class="rs-comp-val ${assetToneClass}">${assetDropVal}</span>
            </div>
            <div class="rs-comp-row">
              <div class="rs-comp-label"><strong>${benchmarkCode}</strong><span>${text('Referência', 'Benchmark')}</span></div>
              <div class="rs-comp-track">
                <div class="rs-comp-bar fill-bench" style="width:${scale.benchWidthPct}%;"></div>
              </div>
              <span class="rs-comp-val val-bench">${benchDropVal}</span>
            </div>
          `}
        </div>

        <!-- Metadados Obrigatórios da Amostra -->
        <div class="rs-chart-sample-meta" aria-label="${text('Informações da amostra', 'Sample metadata')}">
          <div class="rs-sample-meta-item">
            <span class="rs-meta-k">${text('Período analisado', 'Analyzed period')}</span>
            <strong class="rs-meta-v">${text('Últimos 12 meses (EOD Diário)', 'Last 12 months (Daily EOD)')}</strong>
          </div>
          <div class="rs-sample-meta-item">
            <span class="rs-meta-k">${text('Observações', 'Observations')}</span>
            <strong class="rs-meta-v">${matchedDays || marketDownDays} ${text('dias negativos', 'negative days')}${beatCount !== null ? ` (${beatCount} ${text('superações', 'outperformances')})` : ''}</strong>
          </div>
          <div class="rs-sample-meta-item">
            <span class="rs-meta-k">${text('Critério', 'Criterion')}</span>
            <strong class="rs-meta-v">${text(`Fechamento diário do ${benchmarkCode} < 0%`, `${benchmarkCode} daily close < 0%`)}</strong>
          </div>
          <div class="rs-sample-meta-item">
            <span class="rs-meta-k">${text('Benchmark', 'Benchmark')}</span>
            <strong class="rs-meta-v">${benchmarkName} (${benchmarkCode})</strong>
          </div>
        </div>
      </section>

      <!-- Leitura Analítica Objetiva -->
      <div class="rs-drawer-interpretation-card">
        <div class="rs-interp-icon-wrap" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="16" x2="12" y2="12"/>
            <line x1="12" y1="8" x2="12.01" y2="8"/>
          </svg>
        </div>
        <div class="rs-interp-text">
          <strong>${text('Leitura analítica:', 'Analytical reading:')}</strong> ${objectiveReading}
        </div>
      </div>
    `;
  }

  function renderResilienceModalMarkup(symbol, activeTab = 'resilience', options = {}) {
    const dataset = options.dataset || getActiveDataset();
    const item = options.item || (dataset.items || []).find(i => i.symbol === symbol) || { symbol };
    const company = item.name || item.companyName || symbol;
    const sector = localizedSector(item.sector || '—');
    const stale = options.stale !== undefined ? options.stale : isDatasetStale(dataset);
    const updatedDate = dataset.dateLabel || '';
    const sourceLabel = dataset.sourceLabel || '';

    return `
      <div id="rsAnalysisDrawerBackdrop" class="rs-modal-backdrop open" onclick="if (event.target === this) window.closeResilienceDrawer()">
        <div id="rsAnalysisDrawer" class="rs-analysis-modal open" role="dialog" aria-labelledby="rsDrawerTitle" aria-modal="true" tabindex="-1">
          <!-- 1. Cabeçalho do Ativo -->
          <header class="rs-drawer-header rs-modal-header">
            <div class="rs-drawer-header-left">
              ${getTickerAvatarMarkup(symbol)}
              <div class="rs-drawer-title-group">
                <div class="rs-modal-title-line">
                  <h3 id="rsDrawerTitle" class="rs-drawer-symbol">${symbol}</h3>
                  ${stale ? `<span class="rs-stale-badge" title="${text('Dados baseados em cache ou fechamento anterior', 'Data based on cached or prior close')}">⏱ ${text('Atualizado em', 'Updated')} ${updatedDate}</span>` : ''}
                </div>
                <p class="rs-drawer-company">${company} · ${sector}</p>
              </div>
            </div>
            <button type="button" class="rs-drawer-close-btn" id="rsModalCloseBtn" onclick="window.closeResilienceDrawer()" aria-label="${text('Fechar modal analítico', 'Close analytical modal')}">✕</button>
          </header>

          <!-- 2. Navegação por Abas -->
          <nav class="rs-drawer-tabs rs-modal-tabs" role="tablist" aria-label="${text('Seções analíticas do ativo', 'Asset analytical sections')}">
            <button type="button" class="rs-drawer-tab ${activeTab === 'summary' ? 'active' : ''}" data-tab="summary" onclick="window.switchResilienceDrawerTab('summary')" role="tab" aria-selected="${activeTab === 'summary'}">${text('Resumo', 'Summary')}</button>
            <button type="button" class="rs-drawer-tab ${activeTab === 'rs' ? 'active' : ''}" data-tab="rs" onclick="window.switchResilienceDrawerTab('rs')" role="tab" aria-selected="${activeTab === 'rs'}">${text('Força Relativa', 'Relative Strength')}</button>
            <button type="button" class="rs-drawer-tab ${activeTab === 'resilience' ? 'active' : ''}" data-tab="resilience" onclick="window.switchResilienceDrawerTab('resilience')" role="tab" aria-selected="${activeTab === 'resilience'}">${text('Resiliência', 'Resilience')}</button>
          </nav>

          <!-- 3. Conteúdo Analítico -->
          <div id="rsDrawerBodyContent" class="rs-drawer-body rs-modal-body">
            ${renderDrawerTabContent(symbol, activeTab, { ...options, dataset, item })}
          </div>

          <!-- 4. Rodapé -->
          <footer class="rs-modal-footer">
            <span class="rs-modal-footer-meta">
              ${updatedDate ? `${text('Última atualização:', 'Last update:')} <strong>${updatedDate}</strong>` : ''}
              ${sourceLabel ? ` · ${sourceLabel}` : ''}
            </span>
            <button type="button" class="rs-modal-footer-close" onclick="window.closeResilienceDrawer()">
              ${text('Fechar', 'Close')}
            </button>
          </footer>
        </div>
      </div>
    `;
  }

  function renderResilienceDrawer() {
    const symbol = window.activeResilienceDrawerSymbol;
    if (!symbol || typeof document === 'undefined') return;
    const activeTab = window.activeResilienceDrawerTab || 'resilience';

    let container = document.getElementById('rsAnalysisDrawerWrap');
    if (!container) {
      container = document.createElement('div');
      container.id = 'rsAnalysisDrawerWrap';
      document.body.appendChild(container);
    }

    container.removeAttribute('aria-hidden');
    container.innerHTML = renderResilienceModalMarkup(symbol, activeTab);
    if (document.body) {
      document.body.classList.add('rs-modal-open');
    }
    const dialogEl = document.getElementById('rsAnalysisDrawer');
    if (dialogEl && typeof dialogEl.focus === 'function') {
      try {
        dialogEl.focus({ preventScroll: true });
      } catch (_) {}
    }
  }


  window.handleRelativeStrengthPageSizeChange = function (value) {
    window.relativeStrengthPageSize = Number(value) || 20;
    window.relativeStrengthCurrentPage = 1;
    updateTableAndPaginationOnly();
    const topSelect = document.getElementById('rsPerPageSelect');
    const bottomSelect = document.getElementById('rsBottomPerPageSelect');
    if (topSelect) topSelect.value = String(window.relativeStrengthPageSize);
    if (bottomSelect) bottomSelect.value = String(window.relativeStrengthPageSize);
  };

  window.handleRelativeStrengthPageChange = function (page) {
    window.relativeStrengthCurrentPage = Number(page);
    updateTableAndPaginationOnly();
  };

  let inFlightClassesPromises = {};

  window.loadRelativeStrengthClassesForTimeframe = async function (timeframe = 'daily', force = false) {
    const state = ensureRelativeStrengthState();
    if (!state) return;
    const isWeekly = timeframe === 'weekly';
    const cacheKey = isWeekly ? 'weekly' : 'daily';

    // Se já tivermos dados frescos confirmados pelo backend para este timeframe e não for force, reaproveita
    if (!force && state[`${cacheKey}Fresh`] && state[`${cacheKey}Classes`]) {
      if (window.currentRelativeStrengthTimeframe === timeframe) {
        state.classes = state[`${cacheKey}Classes`];
        renderRelativeStrengthClassesPage();
      }
      return state[`${cacheKey}Classes`];
    }

    if (inFlightClassesPromises[timeframe]) {
      return inFlightClassesPromises[timeframe];
    }

    const endpoint = `/api/relative-strength/classes${isWeekly ? '?timeframe=weekly' : ''}`;
    state.loading = true;

    inFlightClassesPromises[timeframe] = (async () => {
      try {
        let payload;
        if (window.healthyTrendApi && typeof window.healthyTrendApi.request === 'function') {
          payload = await window.healthyTrendApi.request(endpoint);
        } else {
          const url = (window.MARKET_DATA_API_URL || 'http://localhost:8787/api') + endpoint;
          const res = await fetch(url, { cache: 'no-store' });
          if (!res.ok) throw new Error('Classes indisponíveis na API');
          payload = await res.json();
        }

        const classes = payload.classes || {};
        state.updatedAt = payload.updatedAt || null;
        state.dataAsOf = payload.dataAsOf || null;
        state.source = payload.source || null;
        state.timeframe = payload.timeframe || timeframe;
        state.error = false;
        state.offlineFallback = false;

        if (isWeekly) {
          state.weeklyClasses = classes;
          state.weeklyDataAsOf = payload.dataAsOf;
          state.weeklyUpdatedAt = payload.updatedAt;
          state.weeklySource = payload.source;
          state.weeklyFresh = true;
        } else {
          state.dailyClasses = classes;
          state.dailyDataAsOf = payload.dataAsOf;
          state.dailyUpdatedAt = payload.updatedAt;
          state.dailySource = payload.source;
          state.dailyFresh = true;
        }

        state.classes = classes;
        state.loading = false;

        if (window.currentRelativeStrengthTimeframe === timeframe) {
          renderRelativeStrengthClassesPage();
        }
        return classes;
      } catch (err) {
        console.warn('[rs-v3] API de Força Relativa indisponível (' + timeframe + '), usando fallback offline:', err.message);
        state.error = true;
        state.offlineFallback = true;
        state.loading = false;

        const staticCache = window.__relativeStrengthStaticCache;
        if (staticCache && staticCache[timeframe]) {
          const fallbackClasses = staticCache[timeframe];
          if (isWeekly) {
            state.weeklyClasses = state.weeklyClasses || fallbackClasses;
            state.weeklyDataAsOf = staticCache.dataAsOf;
            state.weeklySource = `${staticCache.source} (Offline)`;
            state.weeklyFresh = false;
          } else {
            state.dailyClasses = state.dailyClasses || fallbackClasses;
            state.dailyDataAsOf = staticCache.dataAsOf;
            state.dailySource = `${staticCache.source} (Offline)`;
            state.dailyFresh = false;
          }
          if (window.currentRelativeStrengthTimeframe === timeframe) {
            state.classes = isWeekly ? state.weeklyClasses : state.dailyClasses;
            state.dataAsOf = isWeekly ? state.weeklyDataAsOf : state.dailyDataAsOf;
            state.source = isWeekly ? state.weeklySource : state.dailySource;
            renderRelativeStrengthClassesPage();
          }
        }
      } finally {
        delete inFlightClassesPromises[timeframe];
      }
    })();

    return inFlightClassesPromises[timeframe];
  };

  // --- Filter and Pagination Computations ---

  function getActiveDataset() {
    const market = window.currentRelativeStrengthMarket;
    const timeframe = window.currentRelativeStrengthTimeframe;

    if (market === 'nasdaq') {
      const nasdaqCache = window[`__nasdaqRelativeStrengthCache_${timeframe}`] ||
        (timeframe === 'weekly' ? window.__nasdaqRelativeStrengthCache_weekly : window.__nasdaqRelativeStrengthCache_daily) ||
        window.__nasdaqRelativeStrengthCache ||
        window.__relativeStrengthStaticCache?.nasdaq?.[timeframe];

      const ranking = nasdaqCache?.ranking || [];
      const sourceLabel = timeframe === 'weekly' ? 'Twelve Data (Semanal)' : (nasdaqCache?.source || 'Twelve Data');
      const dateLabel = nasdaqCache?.displayDate || formatDisplayDate(nasdaqCache?.baseDate || '2026-10-07');

      // Invariante mandatória: Ordenação estrita por score DESC com tie-breakers determinísticos
      const sortedRanking = [...ranking].sort((a, b) => {
        const scoreDiff = Number(b.score ?? b.rsScore ?? 0) - Number(a.score ?? a.rsScore ?? 0);
        if (scoreDiff !== 0) return scoreDiff;
        const m3Diff = Number(b.m3 ?? 0) - Number(a.m3 ?? 0);
        if (m3Diff !== 0) return m3Diff;
        const m1Diff = Number(b.m1 ?? 0) - Number(a.m1 ?? 0);
        if (m1Diff !== 0) return m1Diff;
        return String(a.symbol || '').localeCompare(String(b.symbol || ''));
      });

      const nasdaqItems = sortedRanking.map((item, idx) => ({
        ...item,
        name: item.companyName || item.name || item.symbol,
        rank: idx + 1,
        globalRank: idx + 1
      }));
      return {
        market: 'nasdaq',
        universeKey: 'nasdaq_100',
        universeLabel: 'Nasdaq-100',
        benchmarkLabel: 'QQQ',
        sourceLabel,
        dateLabel,
        items: nasdaqItems,
        excludedItems: [],
        totalEligible: nasdaqItems.length,
        totalExcluded: 0
      };
    }

    // B3
    const state = ensureRelativeStrengthState();
    let key = state?.selected || 'stock_ibov';
    if (key === 'stock') key = 'stock_ibov';

    const timeframeClasses = (timeframe === 'weekly' ? state.weeklyClasses : state.dailyClasses) || state.classes || {};
    let activeClass = timeframeClasses[key] || state.classes?.[key];

    if ((!activeClass || !activeClass.items?.length) && key === 'stock_ibov') {
      activeClass = timeframeClasses.stock || state.classes?.stock;
    }
    if ((!activeClass || !activeClass.items?.length) && window.__relativeStrengthStaticCache) {
      activeClass = window.__relativeStrengthStaticCache[timeframe]?.[key];
    }
    if ((!activeClass || !activeClass.items?.length) && key === 'stock_ibov' && typeof relativeStockFallback === 'function') {
      activeClass = relativeStockFallback();
    }
    if (!activeClass) {
      activeClass = { items: [] };
    }

    const universeLabels = {
      stock_ibov: text('Ações Ibovespa', 'Ibovespa stocks'),
      stock_other: text('Demais ações', 'Other stocks'),
      fii: text('FIIs', 'REITs'),
      bdr: text('BDRs', 'BDRs')
    };

    const benchmarkLabels = {
      stock_ibov: 'IBOV',
      stock_other: 'SMLL + B3',
      fii: 'IFIX',
      bdr: 'Universo BDR'
    };

    const isWeekly = timeframe === 'weekly';
    const isFresh = isWeekly ? Boolean(state.weeklyFresh) : Boolean(state.dailyFresh);
    const isOffline = Boolean(state.offlineFallback) || (!isFresh && !state.classes);
    const effectiveDataAsOf = (isWeekly ? (state.weeklyDataAsOf || state.dataAsOf) : (state.dailyDataAsOf || state.dataAsOf)) || window.__relativeStrengthStaticCache?.dataAsOf || '2026-10-07';
    const dateLabel = formatDisplayDate(effectiveDataAsOf);
    let sourceLabel = isWeekly ? 'B3 (COTAHIST · Semanal)' : 'B3 (COTAHIST)';
    if (isOffline) {
      sourceLabel += ' · ' + text('Dados em Cache Offline', 'Offline Cached Data');
    }

    // Normalização defensiva e aplicação obrigatória do Liquidity Gate:
    // Separa os ativos elegíveis dos ativos excluídos pelo Liquidity Gate
    const rawItems = activeClass.items || [];
    const rawExcluded = activeClass.excludedByLiquidity || [];

    const eligibleRaw = [];
    const excludedRaw = [...rawExcluded];
    const seenExcluded = new Set(excludedRaw.map(it => it.symbol));

    for (const it of rawItems) {
      const isEligible = it.liquidity ? it.liquidity.isEligible : true;
      if (isEligible === false) {
        if (!seenExcluded.has(it.symbol)) {
          seenExcluded.add(it.symbol);
          excludedRaw.push({
            ...it,
            rank: null,
            score: null,
            globalRank: null,
            trendTemplate: 'below_filter'
          });
        }
      } else {
        eligibleRaw.push(it);
      }
    }

    // Invariante mandatória de ordenação estrita: ORDER BY score DESC, rank contíguo 1..N
    const items = [...eligibleRaw].sort((a, b) => {
      const scoreDiff = (Number(b.score ?? b.rsScore ?? 0)) - (Number(a.score ?? a.rsScore ?? 0));
      if (scoreDiff !== 0) return scoreDiff;
      const m3Diff = (Number(b.m3 ?? 0)) - (Number(a.m3 ?? 0));
      if (m3Diff !== 0) return m3Diff;
      const m1Diff = (Number(b.m1 ?? 0)) - (Number(a.m1 ?? 0));
      if (m1Diff !== 0) return m1Diff;
      return String(a.symbol || '').localeCompare(String(b.symbol || ''));
    }).map((item, idx) => ({
      ...item,
      rank: idx + 1,
      globalRank: idx + 1
    }));

    const excludedItems = excludedRaw.map(it => ({
      ...it,
      rank: null,
      score: null,
      globalRank: null
    }));

    return {
      market: 'b3',
      universeKey: key,
      universeLabel: universeLabels[key] || key,
      benchmarkLabel: benchmarkLabels[key] || 'IBOV',
      sourceLabel,
      dateLabel,
      items,
      excludedItems,
      totalEligible: items.length,
      totalExcluded: excludedItems.length
    };
  }

  function getFilteredAndPagedItems(allItems, excludedItems = []) {
    const query = (window.relativeStrengthSearchQuery || '').trim().toLowerCase();
    const groupFilter = (window.relativeStrengthSelectedGroup || '').trim();
    const isExcludedMode = window.relativeStrengthViewMode === 'excluded';

    if (isExcludedMode) {
      let filtered = (excludedItems || []).filter(item => {
        if (groupFilter) {
          const itemSec = String(item.sector || '').trim();
          const locSec = localizedSector(itemSec);
          if (itemSec !== groupFilter && locSec !== groupFilter) return false;
        }
        if (query) {
          const sym = String(item.symbol || '').toLowerCase();
          const name = String(item.name || item.companyName || '').toLowerCase();
          const sec = String(item.sector || '').toLowerCase();
          const locSec = localizedSector(item.sector).toLowerCase();
          if (!sym.includes(query) && !name.includes(query) && !sec.includes(query) && !locSec.includes(query)) {
            return false;
          }
        }
        return true;
      });

      const pageSize = window.relativeStrengthPageSize;
      if (pageSize === 'all' || !Number.isFinite(Number(pageSize))) {
        return { filtered, paged: filtered, totalPages: 1, currentPage: 1, totalCount: filtered.length, matchedExcluded: [] };
      }
      const size = Number(pageSize);
      const totalPages = Math.max(1, Math.ceil(filtered.length / size));
      const currentPage = Math.min(Math.max(1, window.relativeStrengthCurrentPage || 1), totalPages);
      const start = (currentPage - 1) * size;
      const paged = filtered.slice(start, start + size);
      return { filtered, paged, totalPages, currentPage, totalCount: filtered.length, matchedExcluded: [] };
    }

    // Modo normal: ranking oficial
    let filtered = (allItems || []).filter(item => {
      if (groupFilter) {
        const itemSec = String(item.sector || '').trim();
        const locSec = localizedSector(itemSec);
        if (itemSec !== groupFilter && locSec !== groupFilter) return false;
      }
      if (query) {
        const sym = String(item.symbol || '').toLowerCase();
        const name = String(item.name || item.companyName || '').toLowerCase();
        const sec = String(item.sector || '').toLowerCase();
        const locSec = localizedSector(item.sector).toLowerCase();
        if (!sym.includes(query) && !name.includes(query) && !sec.includes(query) && !locSec.includes(query)) {
          return false;
        }
      }
      return true;
    });

    const resModel = (typeof MarketResilienceModel !== 'undefined' ? MarketResilienceModel : (typeof window !== 'undefined' ? window.MarketResilienceModel : null));
    if (window.relativeStrengthSelectedResilience && resModel) {
      filtered = resModel.filterByResilienceTier(filtered, window.relativeStrengthSelectedResilience);
    }

    // Identifica ativos excluídos que correspondem à pesquisa direta
    let matchedExcluded = [];
    if (query) {
      matchedExcluded = (excludedItems || []).filter(item => {
        const sym = String(item.symbol || '').toLowerCase();
        const name = String(item.name || item.companyName || '').toLowerCase();
        const sec = String(item.sector || '').toLowerCase();
        const locSec = localizedSector(item.sector).toLowerCase();
        return sym.includes(query) || name.includes(query) || sec.includes(query) || locSec.includes(query);
      });
    }

    // Ordenação estrita das linhas (padrão: Força Relativa decrescente)
    const sortCol = window.relativeStrengthSortColumn || 'score';
    const sortDir = window.relativeStrengthSortDirection || 'desc';
    const isAsc = sortDir === 'asc';

    filtered.sort((a, b) => {
      if (sortCol === 'score') {
        const diff = Number(b.score ?? b.rsScore ?? 0) - Number(a.score ?? a.rsScore ?? 0);
        if (diff !== 0) return isAsc ? -diff : diff;
        const m3Diff = Number(b.m3 ?? 0) - Number(a.m3 ?? 0);
        if (m3Diff !== 0) return isAsc ? -m3Diff : m3Diff;
        const m1Diff = Number(b.m1 ?? 0) - Number(a.m1 ?? 0);
        if (m1Diff !== 0) return isAsc ? -m1Diff : m1Diff;
        return String(a.symbol || '').localeCompare(String(b.symbol || ''));
      }
      if (sortCol === 'rank') {
        const rA = Number(a.globalRank ?? a.rank ?? 9999);
        const rB = Number(b.globalRank ?? b.rank ?? 9999);
        return isAsc ? rA - rB : rB - rA;
      }
      if (sortCol === 'symbol') {
        const cmp = String(a.symbol || '').localeCompare(String(b.symbol || ''));
        return isAsc ? cmp : -cmp;
      }
      if (sortCol === 'company') {
        const nameA = String(a.name || a.companyName || a.symbol || '');
        const nameB = String(b.name || b.companyName || b.symbol || '');
        const cmp = nameA.localeCompare(nameB);
        return isAsc ? cmp : -cmp;
      }
      if (sortCol === 'group') {
        const gA = String(a.sector || '');
        const gB = String(b.sector || '');
        const cmp = gA.localeCompare(gB);
        return isAsc ? cmp : -cmp;
      }
      if (sortCol === 'm1') {
        const m1A = Number(a.m1 ?? 0);
        const m1B = Number(b.m1 ?? 0);
        return isAsc ? m1A - m1B : m1B - m1A;
      }
      if (sortCol === 'm3') {
        const m3A = Number(a.m3 ?? 0);
        const m3B = Number(b.m3 ?? 0);
        return isAsc ? m3A - m3B : m3B - m3A;
      }
      return 0;
    });

    const pageSize = window.relativeStrengthPageSize;
    if (pageSize === 'all' || !Number.isFinite(Number(pageSize))) {
      return { filtered, paged: filtered, totalPages: 1, currentPage: 1, totalCount: filtered.length, matchedExcluded };
    }

    const size = Number(pageSize);
    const totalPages = Math.max(1, Math.ceil(filtered.length / size));
    const currentPage = Math.min(Math.max(1, window.relativeStrengthCurrentPage || 1), totalPages);
    const start = (currentPage - 1) * size;
    const paged = filtered.slice(start, start + size);

    return { filtered, paged, totalPages, currentPage, totalCount: filtered.length, matchedExcluded };
  }

  // --- Render Sub-Components ---

  const FLAG_BR_SVG = '<svg class="rs-flag-svg" viewBox="0 0 30 30" width="18" height="18" aria-hidden="true"><defs><clipPath id="rs-flag-clip-br"><circle cx="15" cy="15" r="14"/></clipPath></defs><g clip-path="url(#rs-flag-clip-br)"><path fill="#16864b" d="M0 0h30v30H0z"/><path fill="#f3d34d" d="m15 5 13 10-13 10L2 15z"/><circle cx="15" cy="15" r="6" fill="#17436e"/><path d="m9 13 12 4" stroke="white" stroke-width="2"/></g></svg>';
  const FLAG_US_SVG = '<svg class="rs-flag-svg" viewBox="0 0 30 30" width="18" height="18" aria-hidden="true"><defs><clipPath id="rs-flag-clip-us"><circle cx="15" cy="15" r="14"/></clipPath></defs><g clip-path="url(#rs-flag-clip-us)"><path fill="#fff" d="M0 0h30v30H0z"/><path stroke="#bc3349" stroke-width="2.3" d="M0 2h30M0 7h30M0 12h30M0 17h30M0 22h30M0 27h30"/><path fill="#20456f" d="M0 0h15v16H0z"/><path stroke="white" stroke-dasharray="1 3" d="M2 4h12M2 8h12M2 12h12"/></g></svg>';

  function renderSidebarMarkup(activeMarket, activeUniverseKey) {
    const isB3 = activeMarket === 'b3';
    return `
      <aside class="rs-internal-sidebar" aria-label="${text('Filtros de mercado e universo', 'Market and universe filters')}">
        <div class="rs-sidebar-section">
          <div class="rs-sidebar-heading">
            <span class="rs-sidebar-icon" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            </span>
            <span>${text('MERCADO', 'MARKET')}</span>
          </div>
          <div class="rs-sidebar-options" role="radiogroup" aria-label="Mercado">
            <button type="button" class="rs-sidebar-option ${isB3 ? 'active' : ''}" onclick="window.switchRelativeStrengthMarket('b3')" role="radio" aria-checked="${isB3}">
              <span class="rs-radio-indicator"></span>
              <span class="rs-flag">${FLAG_BR_SVG}</span>
              <span class="rs-option-text">B3</span>
            </button>
            <button type="button" class="rs-sidebar-option ${!isB3 ? 'active' : ''}" onclick="window.switchRelativeStrengthMarket('nasdaq')" role="radio" aria-checked="${!isB3}">
              <span class="rs-radio-indicator"></span>
              <span class="rs-flag">${FLAG_US_SVG}</span>
              <span class="rs-option-text">Nasdaq-100</span>
            </button>
          </div>
        </div>

        <div class="rs-sidebar-section">
          <div class="rs-sidebar-heading">
            <span class="rs-sidebar-icon" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
            </span>
            <span>${text('UNIVERSO', 'UNIVERSE')}</span>
          </div>
          <div class="rs-sidebar-options" role="radiogroup" aria-label="Universo">
            ${isB3 ? `
              <button type="button" class="rs-sidebar-option ${activeUniverseKey === 'stock_ibov' ? 'active' : ''}" onclick="window.selectRelativeStrengthClass('stock_ibov')" role="radio" aria-checked="${activeUniverseKey === 'stock_ibov'}">
                <span class="rs-radio-indicator"></span>
                <span class="rs-option-text">${text('Ações Ibovespa', 'Ibovespa stocks')}</span>
              </button>
              <button type="button" class="rs-sidebar-option ${activeUniverseKey === 'stock_other' ? 'active' : ''}" onclick="window.selectRelativeStrengthClass('stock_other')" role="radio" aria-checked="${activeUniverseKey === 'stock_other'}">
                <span class="rs-radio-indicator"></span>
                <span class="rs-option-text">${text('Demais ações', 'Other stocks')}</span>
              </button>
              <button type="button" class="rs-sidebar-option ${activeUniverseKey === 'fii' ? 'active' : ''}" onclick="window.selectRelativeStrengthClass('fii')" role="radio" aria-checked="${activeUniverseKey === 'fii'}">
                <span class="rs-radio-indicator"></span>
                <span class="rs-option-text">${text('FIIs', 'REITs')}</span>
              </button>
              <button type="button" class="rs-sidebar-option ${activeUniverseKey === 'bdr' ? 'active' : ''}" onclick="window.selectRelativeStrengthClass('bdr')" role="radio" aria-checked="${activeUniverseKey === 'bdr'}">
                <span class="rs-radio-indicator"></span>
                <span class="rs-option-text">BDRs</span>
              </button>
            ` : `
              <button type="button" class="rs-sidebar-option active" role="radio" aria-checked="true">
                <span class="rs-radio-indicator"></span>
                <span class="rs-option-text">${text('Componentes Nasdaq-100', 'Nasdaq-100 constituents')}</span>
              </button>
            `}
          </div>
        </div>
      </aside>
    `;
  }

  function renderClassificationStripMarkup(timeframe) {
    const isWeekly = timeframe === 'weekly';
    const cards = [
      {
        level: 'leader',
        icon: '🏆',
        title: text('Líder', 'Leader'),
        metric: 'RS ≥ 90',
        desc: isWeekly ? text('Tendência forte e consistente.', 'Strong, persistent trend.') : text('Tendência forte e consistente.', 'Strong, consistent trend.')
      },
      {
        level: 'qualified',
        icon: '📊',
        title: text('Qualificado', 'Qualified'),
        metric: 'RS 80 – 89',
        desc: text('Boa força relativa e estrutura positiva.', 'Good relative strength & positive structure.')
      },
      {
        level: 'watch',
        icon: '👁️',
        title: text('Acompanhar', 'Watch'),
        metric: 'RS 70 – 79',
        desc: text('Sinais mistos. Acompanhar evolução.', 'Mixed signals. Track development.')
      },
      {
        level: 'observation',
        icon: '⏱️',
        title: text('Em observação', 'Under observation'),
        metric: 'RS 50 – 69',
        desc: text('Força limitada. Aguardar confirmação.', 'Limited strength. Await confirmation.')
      },
      {
        level: 'laggard',
        icon: '❗',
        title: text('Abaixo do filtro', 'Below filter'),
        metric: 'RS < 50',
        desc: text('Fora do escopo no momento.', 'Out of scope for now.')
      }
    ];

    return `
      <section class="rs-classification-strip" aria-label="${text('Classificação da força relativa', 'Relative strength classification')}">
        ${cards.map(c => `
          <article class="rs-classification-card ${c.level}">
            <div class="rs-card-icon-box" aria-hidden="true">${c.icon}</div>
            <div class="rs-card-content">
              <div class="rs-card-title-row">
                <span class="rs-card-title">${c.title}</span>
                <span class="rs-card-metric">${c.metric}</span>
              </div>
              <p class="rs-card-desc">${c.desc}</p>
            </div>
          </article>
        `).join('')}
      </section>
    `;
  }

  function renderExcludedTableRows(pagedItems, market) {
    if (!pagedItems || pagedItems.length === 0) {
      return `
        <tr>
          <td colspan="8">
            <div class="rs-table-empty">
              <span>🔍</span>
              <p>${text('Nenhum ativo excluído encontrado para a pesquisa.', 'No excluded assets found for this search.')}</p>
            </div>
          </td>
        </tr>
      `;
    }
    const isUs = market === 'nasdaq';
    const minDefault = isUs ? 'US$ 1.000.000,00' : 'R$ 500.000,00';

    return pagedItems.map((item, index) => {
      const symbol = item.symbol;
      const company = item.name || item.companyName || symbol;
      const sector = localizedSector(item.sector || '—');
      const liq = item.liquidity || {};
      const metrics = liq.metrics || {};
      const volFormatted = metrics.averageDailyVolumeFormatted || metrics.averageDailyVolumeCompact || '—';
      const minFormatted = metrics.minDailyVolumeFormatted || metrics.minDailyVolumeCompact || minDefault;
      const reason = liq.reason || text('Volume financeiro diário insuficiente na janela de 21 pregões.', 'Insufficient daily financial volume in the 21-session window.');

      return `
        <tr class="rs-data-row rs-row-excluded" data-symbol="${symbol}">
          <td class="td-rank td-excluded-idx">${index + 1}</td>
          <td class="td-symbol">
            <div class="rs-symbol-box">
              <span class="rs-symbol-ticker">${symbol}</span>
            </div>
          </td>
          <td class="td-company">
            <span class="rs-company-name" title="${company}">${company}</span>
          </td>
          <td class="td-group">
            <span class="rs-group-pill">${sector}</span>
          </td>
          <td class="td-vol-metrics">
            <span class="rs-vol-pill bad">${volFormatted}</span>
          </td>
          <td class="td-vol-min">
            <span class="rs-vol-min-label">${minFormatted}</span>
          </td>
          <td class="td-gate-status">
            <span class="rs-status-pill-blocked">BLOQUEADO</span>
          </td>
          <td class="td-gate-reason">
            <span class="rs-reason-cell" title="${reason}">${reason}</span>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderLiquiditySearchAlert(matchedExcluded, market) {
    if (!matchedExcluded || !matchedExcluded.length) return '';
    const isUs = market === 'nasdaq';
    const minDefault = isUs ? 'US$ 1.000.000,00' : 'R$ 500.000,00';

    return `
      <div class="rs-liquidity-search-alert" role="alert" aria-live="polite">
        <div class="rs-lsa-banner-head">
          <div class="rs-lsa-badge-title">
            <span class="rs-lsa-pill-badge">REPROVADO — LIQUIDITY GATE</span>
            <span class="rs-lsa-head-desc">${text('Ativo com restrição mandatória de liquidez operacional · Inelegível para operação e ranking', 'Mandatory liquidity restriction · Ineligible for trading & ranking')}</span>
          </div>
          <span class="rs-lsa-rule-tag">${text('HARD GATE', 'HARD GATE')}</span>
        </div>
        <div class="rs-lsa-cards-list">
          ${matchedExcluded.map(item => {
            const liq = item.liquidity || {};
            const metrics = liq.metrics || {};
            const volFormatted = metrics.averageDailyVolumeFormatted || metrics.averageDailyVolumeCompact || '—';
            const minFormatted = metrics.minDailyVolumeFormatted || metrics.minDailyVolumeCompact || minDefault;
            const sessions = metrics.windowSessions || 21;
            const reason = liq.reason || text(
              `Volume financeiro médio diário nos últimos ${sessions} pregões está abaixo do mínimo exigido de ${minFormatted}.`,
              `Average daily financial volume in the last ${sessions} sessions is below the minimum required of ${minFormatted}.`
            );

            return `
              <div class="rs-lsa-card">
                <div class="rs-lsa-card-header">
                  <div class="rs-lsa-ticker-group">
                    <span class="rs-lsa-symbol">${item.symbol}</span>
                    <span class="rs-lsa-company">${item.name || item.companyName || item.symbol}</span>
                    <span class="rs-lsa-sector">${localizedSector(item.sector || '—')}</span>
                  </div>
                  <span class="rs-lsa-status-tag">BLOQUEADO POR LIQUIDEZ</span>
                </div>
                <div class="rs-lsa-metrics-row">
                  <div class="rs-lsa-metric-item">
                    <span class="rs-lsa-metric-label">${text('Volume Médio (21d)', 'Avg Volume (21d)')}</span>
                    <span class="rs-lsa-metric-val val-bad">${volFormatted}</span>
                  </div>
                  <div class="rs-lsa-metric-item">
                    <span class="rs-lsa-metric-label">${text('Mínimo Exigido', 'Minimum Required')}</span>
                    <span class="rs-lsa-metric-val">${minFormatted}</span>
                  </div>
                  <div class="rs-lsa-metric-item">
                    <span class="rs-lsa-metric-label">${text('Janela Avaliada', 'Evaluated Window')}</span>
                    <span class="rs-lsa-metric-val">${sessions} ${text('pregões', 'sessions')}</span>
                  </div>
                  <div class="rs-lsa-metric-item">
                    <span class="rs-lsa-metric-label">${text('Status Operacional', 'Operational Status')}</span>
                    <span class="rs-lsa-metric-val val-bad">${text('Elegibilidade Negada', 'Eligibility Denied')}</span>
                  </div>
                </div>
                <p class="rs-lsa-reason-text"><strong>${text('Motivo da Reprovação:', 'Rejection Reason:')}</strong> ${reason}</p>
                <div class="rs-lsa-policy-warning">
                  <span class="rs-lsa-warning-icon" aria-hidden="true">⚠</span>
                  <span>${text(
                    'Regra inviolável de proteção de capital: Variações percentuais extremas ou movimentos pontuais de preço não compensam a ausência de liquidez operacional. O ativo foi excluído preventivamente do ranking de Força Relativa para impedir distorções estatísticas, desvios de percentil e falsas lideranças.',
                    'Inviolable capital protection rule: Extreme percentage moves do not compensate for lack of liquidity. The asset is strictly excluded from ranking to prevent statistical distortions.'
                  )}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderTableRows(pagedItems, timeframe, isFii) {
    if (!pagedItems || pagedItems.length === 0) {
      const state = window.relativeStrengthClassesState;
      if (state?.loading) {
        return `
          <tr>
            <td colspan="10">
              <div class="rs-table-empty">
                <span class="rs-spinner" aria-hidden="true">⏳</span>
                <p>${text('Carregando ranking oficial atualizado da B3...', 'Loading official updated B3 ranking...')}</p>
              </div>
            </td>
          </tr>
        `;
      }
      return `
        <tr>
          <td colspan="10">
            <div class="rs-table-empty">
              <span>🔍</span>
              <p>${text('Nenhum ativo encontrado para os filtros selecionados.', 'No assets found for the selected filters.')}</p>
            </div>
          </td>
        </tr>
      `;
    }

    return pagedItems.map((item, index) => {
      const rank = item.globalRank || item.rank || (index + 1);
      const symbol = item.symbol;
      const company = item.name || item.companyName || symbol;
      const sector = localizedSector(item.sector || '—');
      const m1Val = item.m1;
      const m3Val = item.m3;
      const score = Number(item.score ?? item.rsScore ?? 0);
      const leitura = getLeituraInfo(item, timeframe);
      const scoreBadgeClass = getScoreBadgeClass(score);

      const m1Formatted = formatReturn(m1Val);
      const m3Formatted = formatReturn(m3Val);
      const m1Class = Number.isFinite(m1Val) ? (m1Val >= 0 ? 'rs-val-positive' : 'rs-val-negative') : '';
      const m3Class = Number.isFinite(m3Val) ? (m3Val >= 0 ? 'rs-val-positive' : 'rs-val-negative') : '';

      const readingTooltip = `${leitura.label} — RS ${score}. ${typeof MarketResilienceModel !== 'undefined' ? MarketResilienceModel.TOOLTIPS.rsReading : 'Classificação baseada exclusivamente na Força Relativa (RS). A Resiliência 12M não altera esta classificação.'}`;

      return `
        <tr class="rs-data-row rs-row-${leitura.tierClass}" data-symbol="${symbol}">
          <td class="td-rank">${rank}</td>
          <td class="td-symbol"><b>${symbol}</b></td>
          <td class="td-company" title="${company}">${company}</td>
          <td class="td-group" title="${sector}">${sector}</td>
          <td class="td-m1 ${m1Class}">${m1Formatted}</td>
          <td class="td-m3 ${m3Class}">${m3Formatted}</td>
          <td class="td-rs">
            <span class="rs-score-pill ${scoreBadgeClass}">${score}</span>
          </td>
          <td class="td-reading" title="${readingTooltip}">
            <span class="rs-reading-badge ${leitura.tierClass}">
              <span class="rs-reading-icon">${leitura.icon}</span>
              <span class="rs-reading-text">${leitura.label}</span>
            </span>
          </td>
          <td class="td-resilience-col">
            <button type="button" class="rs-icon-btn-resilience" onclick="event.stopPropagation(); window.openResilienceAnalysis && window.openResilienceAnalysis('${symbol}')" title="${text('Ver análise de Resiliência.', 'View Resilience analysis.')}" aria-label="${text(`Ver análise de Resiliência de ${symbol}`, `View Resilience analysis for ${symbol}`)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
            </button>
          </td>
          <td class="td-actions">
            <div class="rs-row-actions">
              <button type="button" class="rs-btn-analysis" onclick="window.openTickerAnalysis && window.openTickerAnalysis('${symbol}')" title="${text(`Ver gráfico de ${symbol}`, `View chart for ${symbol}`)}">
                <span class="rs-btn-icon">📊</span> ${text('Ver gráfico', 'View chart')}
              </button>
              <button type="button" class="rs-btn-watchlist" onclick="window.addToWatchlist && window.addToWatchlist('${symbol}', { origin: 'relative-strength', rsScore: ${score} })" title="${text(`Adicionar ${symbol} à Watchlist`, `Add ${symbol} to Watchlist`)}">
                + Watchlist
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderPaginationControls(currentPage, totalPages, totalCount) {
    if (!totalCount) return '';
    const pageSize = Number(window.relativeStrengthPageSize) || 20;

    let pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= Math.max(1, totalPages); i++) pages.push(i);
    } else {
      if (currentPage <= 4) {
        pages = [1, 2, 3, 4, 5, '...', totalPages];
      } else if (currentPage >= totalPages - 3) {
        pages = [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
      } else {
        pages = [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
      }
    }

    return `
      <div class="rs-pagination-bar" aria-label="${text('Paginação da tabela', 'Table pagination')}">
        <div class="rs-page-nav-group">
          <button type="button" class="rs-page-nav-btn prev" ${currentPage <= 1 ? 'disabled' : ''} onclick="window.handleRelativeStrengthPageChange(${currentPage - 1})">
            ‹ ${text('Anterior', 'Previous')}
          </button>
          <div class="rs-page-numbers">
            ${pages.map(p => {
              if (p === '...') return `<span class="rs-page-ellipsis">…</span>`;
              return `<button type="button" class="rs-page-btn ${p === currentPage ? 'active' : ''}" onclick="window.handleRelativeStrengthPageChange(${p})">${p}</button>`;
            }).join('')}
          </div>
          <button type="button" class="rs-page-nav-btn next" ${currentPage >= totalPages ? 'disabled' : ''} onclick="window.handleRelativeStrengthPageChange(${currentPage + 1})">
            ${text('Próximo', 'Next')} ›
          </button>
        </div>
        <div class="rs-per-page-wrap rs-pagination-per-page">
          <select id="rsBottomPerPageSelect" class="rs-select-per-page" onchange="window.handleRelativeStrengthPageSizeChange(this.value)" aria-label="${text('Itens por página', 'Items per page')}">
            <option value="10" ${pageSize === 10 ? 'selected' : ''}>10 ${text('por página', 'per page')}</option>
            <option value="20" ${pageSize === 20 ? 'selected' : ''}>20 ${text('por página', 'per page')}</option>
            <option value="50" ${pageSize === 50 ? 'selected' : ''}>50 ${text('por página', 'per page')}</option>
            <option value="100" ${pageSize === 100 ? 'selected' : ''}>100 ${text('por página', 'per page')}</option>
          </select>
        </div>
      </div>
    `;
  }

  function updateTableAndPaginationOnly() {
    const dataset = getActiveDataset();
    const isExcludedView = window.relativeStrengthViewMode === 'excluded';
    const { paged, totalPages, currentPage, totalCount, matchedExcluded } = getFilteredAndPagedItems(
      dataset.items,
      dataset.excludedItems
    );

    const alertContainer = document.getElementById('rsLiquidityAlertContainer');
    if (alertContainer) {
      alertContainer.innerHTML = (!isExcludedView && matchedExcluded?.length > 0)
        ? renderLiquiditySearchAlert(matchedExcluded, dataset.market)
        : '';
    }

    const tbody = document.getElementById('rsRankingTableBody');
    if (tbody) {
      if (isExcludedView) {
        tbody.innerHTML = renderExcludedTableRows(paged, dataset.market);
      } else {
        tbody.innerHTML = renderTableRows(paged, window.currentRelativeStrengthTimeframe, dataset.universeKey === 'fii');
      }
    }
    const paginationContainer = document.getElementById('rsPaginationContainer');
    if (paginationContainer) {
      paginationContainer.innerHTML = renderPaginationControls(currentPage, totalPages, totalCount);
    }
    const resultsCountEl = document.getElementById('rsResultsCount');
    if (resultsCountEl) {
      resultsCountEl.textContent = isExcludedView
        ? text(`Ativos Excluídos: ${totalCount} ativos`, `Excluded Assets: ${totalCount} assets`)
        : text(`Resultados: ${totalCount} ativos elegíveis`, `Results: ${totalCount} eligible assets`);
    }
    const topSelect = document.getElementById('rsPerPageSelect');
    if (topSelect) {
      topSelect.value = String(window.relativeStrengthPageSize);
    }
    const bottomSelect = document.getElementById('rsBottomPerPageSelect');
    if (bottomSelect) {
      bottomSelect.value = String(window.relativeStrengthPageSize);
    }
  }

  // --- Main Full Layout Renderer ---

  async function renderRelativeStrengthWorkspace() {
    if (typeof document === 'undefined') return;
    const root = document.getElementById('relativestrength');
    if (!root) return;

    root.classList.add('rs-workspace-active');

    // If market is nasdaq and cache is not yet fetched, fetch it
    const activeMarket = window.currentRelativeStrengthMarket;
    const activeTimeframe = window.currentRelativeStrengthTimeframe;

    if (activeMarket === 'nasdaq' && typeof window.fetchNasdaqData === 'function') {
      const cacheKey = `__nasdaqRelativeStrengthCache_${activeTimeframe}`;
      if (!window[cacheKey]) {
        await window.fetchNasdaqData(activeTimeframe);
      }
    }

    const dataset = getActiveDataset();
    const isFii = dataset.universeKey === 'fii';
    const isWeekly = activeTimeframe === 'weekly';

    // Sectors for group dropdown
    const rawSectors = [...new Set((dataset.items || []).map(i => i.sector).filter(Boolean))].sort();
    const sectorOptions = rawSectors.map(s => {
      const label = localizedSector(s);
      const isSel = (window.relativeStrengthSelectedGroup === s || window.relativeStrengthSelectedGroup === label);
      return `<option value="${s}" ${isSel ? 'selected' : ''}>${label}</option>`;
    }).join('');

    const isExcludedView = window.relativeStrengthViewMode === 'excluded';
    const { paged, totalPages, currentPage, totalCount, matchedExcluded } = getFilteredAndPagedItems(
      dataset.items,
      dataset.excludedItems
    );

    const subtitleText = isWeekly
      ? text('Selecione tendências estruturais de médio a longo prazo no gráfico Semanal.', 'Select structural medium-to-long term trends based on the Weekly chart.')
      : text('Selecione líderes para oportunidades no gráfico Diário.', 'Select leaders for opportunities based on the Daily chart.');

    const datePrefix = isWeekly ? text('Semana de referência: ', 'Reference week: ') : text('Último fechamento: ', 'Latest close: ');

    root.innerHTML = `
      <div class="rs-container">
        <!-- Main Workspace Split Grid -->
        <div class="rs-layout-grid">
          <!-- Left Internal Filter Sidebar -->
          ${renderSidebarMarkup(activeMarket, dataset.universeKey)}

          <!-- Right Content Area -->
          <div class="rs-main-content">
            <!-- Header with Title, Info Icon, and Modality Selector -->
            <header class="rs-main-header">
              <div class="rs-header-info">
                <div class="rs-header-title-wrap">
                  <h1 class="rs-header-title">${text('Força Relativa', 'Relative Strength')}</h1>
                  <span class="rs-info-badge" title="${text('A Força Relativa identifica ativos que sobem mais que o mercado em altas e caem menos em correções. A força relativa é contexto, não recomendação de compra ou venda.', 'Relative Strength identifies assets outperforming the market. Relative strength is context, not a buy or sell recommendation.')}" aria-label="Informações sobre Força Relativa">ⓘ</span>
                </div>
                <p class="rs-header-subtitle">${subtitleText}</p>
              </div>

              <!-- Modality Selector -->
              <div class="rs-modality-selector-group" role="tablist" aria-label="${text('Modalidade de análise', 'Analysis modality')}">
                <div class="rs-modality-card">
                  <button type="button" class="rs-modality-btn ${!isWeekly ? 'active' : ''}" onclick="window.switchRelativeStrengthTimeframe('daily')" role="tab" aria-selected="${!isWeekly}">
                    <span class="rs-modality-btn-icon">📊</span>
                    <span class="rs-modality-btn-text">Swing Trade · Diário</span>
                  </button>
                  <span class="rs-modality-card-desc">${text('Oportunidades de curto a médio prazo com base no gráfico Diário.', 'Short-to-medium term opportunities based on the Daily chart.')}</span>
                </div>

                <div class="rs-modality-card">
                  <button type="button" class="rs-modality-btn ${isWeekly ? 'active' : ''}" onclick="window.switchRelativeStrengthTimeframe('weekly')" role="tab" aria-selected="${isWeekly}">
                    <span class="rs-modality-btn-icon">📈</span>
                    <span class="rs-modality-btn-text">Position Trade · Semanal</span>
                  </button>
                  <span class="rs-modality-card-desc">${text('Tendências estruturais de médio a longo prazo com base no gráfico Semanal.', 'Structural medium-to-long term trends based on the Weekly chart.')}</span>
                </div>
              </div>
            </header>

            <!-- 5 Classification Strip Cards -->
            ${renderClassificationStripMarkup(activeTimeframe)}

            <!-- Ranking Table Card -->
            <section class="rs-ranking-card" aria-label="${text('Ranking de Força Relativa', 'Relative Strength Ranking')}">
              <div class="rs-ranking-card-header">
                <div class="rs-ranking-title-group">
                  <span class="rs-ranking-icon" aria-hidden="true">📊</span>
                  <h2>${text('Ranking de Força Relativa', 'Relative Strength Ranking')}</h2>
                </div>
                <div class="rs-freshness-badge">
                  <span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px;margin-right:4px;"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>${datePrefix}${dataset.dateLabel}</span>
                  <span class="rs-freshness-sep">|</span>
                  <span>Fonte: ${dataset.sourceLabel}</span>
                </div>
              </div>

              <!-- Toolbar -->
              <div class="rs-ranking-toolbar">
                <div class="rs-toolbar-filters">
                  <div class="rs-search-box">
                    <span class="rs-search-icon" aria-hidden="true">🔍</span>
                    <input type="text" id="rsSearchInput" placeholder="${text('Buscar ativo, empresa ou setor...', 'Search asset, company or sector...')}" value="${window.relativeStrengthSearchQuery}" oninput="this.value = this.value.toUpperCase(); window.handleRelativeStrengthSearch(this.value)" style="text-transform: uppercase;" aria-label="${text('Buscar ativo', 'Search asset')}">
                  </div>
                  <div class="rs-select-wrap">
                    <select id="rsGroupSelect" class="rs-select-group" onchange="window.handleRelativeStrengthGroupChange(this.value)" aria-label="${text('Filtrar por grupo ou setor', 'Filter by group or sector')}">
                      <option value="">${isFii ? text('Todos os segmentos', 'All segments') : text('Todos os grupos', 'All groups')}</option>
                      ${sectorOptions}
                    </select>
                  </div>
                </div>

                <div class="rs-toolbar-meta">
                  <div class="rs-results-group">
                    <span class="rs-results-count" id="rsResultsCount">${isExcludedView
                      ? text(`Ativos Excluídos: ${totalCount} ativos`, `Excluded Assets: ${totalCount} assets`)
                      : text(`Resultados: ${totalCount} ativos elegíveis`, `Results: ${totalCount} eligible assets`)
                    }</span>
                    ${dataset.totalExcluded > 0 ? `
                      <button type="button" class="rs-excluded-badge-btn ${isExcludedView ? 'active' : ''}" onclick="window.toggleRelativeStrengthExcludedView()" title="${text('Alternar visualização de ativos excluídos pelo Liquidity Gate', 'Toggle view of assets excluded by Liquidity Gate')}">
                        <span class="rs-excluded-dot" aria-hidden="true"></span>
                        <span>${isExcludedView
                          ? text('← Ver Ranking Oficial', '← View Official Ranking')
                          : text(`${dataset.totalExcluded} excluídos por liquidez`, `${dataset.totalExcluded} excluded by liquidity`)
                        }</span>
                      </button>
                    ` : ''}
                  </div>
                  <div class="rs-per-page-wrap">
                    <select id="rsPerPageSelect" class="rs-select-per-page" onchange="window.handleRelativeStrengthPageSizeChange(this.value)" aria-label="${text('Itens por página', 'Items per page')}">
                      <option value="10" ${window.relativeStrengthPageSize === 10 ? 'selected' : ''}>10 ${text('por página', 'per page')}</option>
                      <option value="20" ${window.relativeStrengthPageSize === 20 ? 'selected' : ''}>20 ${text('por página', 'per page')}</option>
                      <option value="50" ${window.relativeStrengthPageSize === 50 ? 'selected' : ''}>50 ${text('por página', 'per page')}</option>
                      <option value="100" ${window.relativeStrengthPageSize === 100 ? 'selected' : ''}>100 ${text('por página', 'per page')}</option>
                    </select>
                  </div>
                </div>
              </div>

              <!-- Diagnostic / Liquidity Alert Container -->
              <div id="rsLiquidityAlertContainer">
                ${(!isExcludedView && matchedExcluded?.length > 0) ? renderLiquiditySearchAlert(matchedExcluded, dataset.market) : ''}
              </div>

              ${isExcludedView ? `
                <!-- Excluded Assets Explanatory Banner -->
                <div class="rs-excluded-view-banner">
                  <div class="rs-evb-content">
                    <div class="rs-evb-title-group">
                      <span class="rs-evb-shield">🛡️</span>
                      <div>
                        <h3 class="rs-evb-title">${text(`Ativos Excluídos pelo Liquidity Gate (${dataset.totalExcluded} ativos)`, `Assets Excluded by Liquidity Gate (${dataset.totalExcluded} assets)`)}</h3>
                        <p class="rs-evb-desc">${text(
                          'Estes ativos foram reprovados pelo Liquidity Gate global por apresentarem volume médio diário inferior a R$ 500.000,00 na B3 (ou dados insuficientes/descontínuos). Eles não participam do ranking nem da classificação de líderes para proteger seu capital contra falsas lideranças e ordens em ativos ilíquidos.',
                          'These assets failed the global Liquidity Gate due to average daily volume below R$ 500,000.00 in B3. They do not participate in ranking or leader classification to protect against false leadership.'
                        )}</p>
                      </div>
                    </div>
                    <button type="button" class="rs-btn-back-ranking" onclick="window.toggleRelativeStrengthExcludedView()">
                      ← ${text('Voltar ao Ranking Oficial', 'Back to Official Ranking')}
                    </button>
                  </div>
                </div>
              ` : ''}

              <!-- Table -->
              <div class="rs-table-wrapper ${isExcludedView ? 'rs-table-excluded-mode' : ''}">
                <table class="rs-table">
                  <thead>
                    ${isExcludedView ? `
                      <tr class="rs-super-header-row">
                        <th class="th-rank">#</th>
                        <th class="th-symbol">${text('Ativo', 'Asset')}</th>
                        <th class="th-company">${text('Empresa', 'Company')}</th>
                        <th class="th-group">${isFii ? text('Segmento', 'Segment') : text('Grupo', 'Group')}</th>
                        <th class="th-vol-metrics">${text('Volume Médio (21d)', 'Avg Volume (21d)')}</th>
                        <th class="th-vol-min">${text('Mínimo Exigido', 'Min Required')}</th>
                        <th class="th-gate-status">${text('Status do Gate', 'Gate Status')}</th>
                        <th class="th-gate-reason">${text('Motivo da Reprovação', 'Rejection Reason')}</th>
                      </tr>
                    ` : `
                      <tr class="rs-super-header-row">
                        <th rowspan="2" class="th-rank rs-th-sortable" onclick="window.handleRelativeStrengthSort('rank')" style="cursor:pointer;user-select:none;" title="${text('Ordenar por posição (#)', 'Sort by global rank')}">#${getSortIndicator('rank')}</th>
                        <th rowspan="2" class="th-symbol rs-th-sortable" onclick="window.handleRelativeStrengthSort('symbol')" style="cursor:pointer;user-select:none;" title="${text('Ordenar por ativo/ticker', 'Sort by ticker')}">${text('Ativo', 'Asset')}${getSortIndicator('symbol')}</th>
                        <th rowspan="2" class="th-company rs-th-sortable" onclick="window.handleRelativeStrengthSort('company')" style="cursor:pointer;user-select:none;" title="${text('Ordenar por empresa', 'Sort by company')}">${text('Empresa', 'Company')}${getSortIndicator('company')}</th>
                        <th rowspan="2" class="th-group rs-th-sortable" onclick="window.handleRelativeStrengthSort('group')" style="cursor:pointer;user-select:none;" title="${text('Ordenar por grupo/setor', 'Sort by group/sector')}">${isFii ? text('Segmento', 'Segment') : text('Grupo', 'Group')}${getSortIndicator('group')}</th>
                        <th colspan="4" class="th-super-header th-super-rs">
                          <span class="rs-super-header-title">${text('Força Relativa (RS)', 'Relative Strength (RS)')}</span>
                        </th>
                        <th rowspan="2" class="th-resilience-col" title="${text('Ver análise de Resiliência.', 'View Resilience analysis.')}">
                          <span class="rs-header-resilience-label">
                            <span class="rs-header-shield-icon" aria-hidden="true">
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" width="13" height="13">
                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                              </svg>
                            </span>
                            <span>${text('Resiliência', 'Resilience')}</span>
                          </span>
                        </th>
                        <th rowspan="2" class="th-actions">${text('Ações', 'Actions')}</th>
                      </tr>
                      <tr class="rs-sub-header-row">
                        <th class="th-m1 rs-th-sortable" onclick="window.handleRelativeStrengthSort('m1')" style="cursor:pointer;user-select:none;" title="${text('Ordenar por 1M', 'Sort by 1M')}">1M${getSortIndicator('m1')}</th>
                        <th class="th-m3 rs-th-sortable" onclick="window.handleRelativeStrengthSort('m3')" style="cursor:pointer;user-select:none;" title="${text('Ordenar por 3M', 'Sort by 3M')}">3M${getSortIndicator('m3')}</th>
                        <th class="th-rs rs-th-sortable" onclick="window.handleRelativeStrengthSort('score')" style="cursor:pointer;user-select:none;" title="${text('Ordenar por Força Relativa (RS)', 'Sort by Relative Strength (RS)')}">RS${getSortIndicator('score')}</th>
                        <th class="th-reading" title="${typeof MarketResilienceModel !== 'undefined' ? MarketResilienceModel.TOOLTIPS.rsReading : ''}">${text('Leitura RS', 'RS Reading')}</th>
                      </tr>
                    `}
                  </thead>
                  <tbody id="rsRankingTableBody">
                    ${isExcludedView
                      ? renderExcludedTableRows(paged, dataset.market)
                      : renderTableRows(paged, activeTimeframe, isFii)
                    }
                  </tbody>
                </table>
              </div>

              <!-- Bottom Disclaimer Banner -->
              <div class="rs-bottom-disclaimer-banner" role="note">
                <span class="rs-bottom-check-icon">✓</span>
                <span class="rs-bottom-disclaimer-text">
                  <strong>${text('Importante:', 'Important:')}</strong> ${text(
                    'A Resiliência é uma análise complementar que mostra como o ativo se comportou durante períodos de fraqueza do mercado nos últimos 12 meses, sem alterar o ranking da Força Relativa.',
                    'Resilience is a complementary analysis showing how the asset performed during periods of market weakness over the last 12 months, without altering the Relative Strength ranking.'
                  )}
                </span>
              </div>

              <!-- Pagination -->
              <div id="rsPaginationContainer">
                ${renderPaginationControls(currentPage, totalPages, totalCount)}
              </div>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  // Hook into the global render pipeline
  if (typeof window !== 'undefined') {
    window.renderRelativeStrengthClassesPage = renderRelativeStrengthWorkspace;
  }

  // Initial call if document is already ready — carrega dados frescos da API automaticamente
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    // ESC key listener to close modal (modal só abre ao clicar no ícone de Resiliência)
    document.addEventListener('keydown', (e) => {
      if ((e.key === 'Escape' || e.key === 'Esc') && window.activeResilienceDrawerSymbol) {
        if (typeof window.closeResilienceDrawer === 'function') {
          window.closeResilienceDrawer();
        }
      }
    });

    const initWorkspace = () => {
      renderRelativeStrengthWorkspace();
      if (typeof window.loadRelativeStrengthClassesForTimeframe === 'function') {
        window.loadRelativeStrengthClassesForTimeframe(window.currentRelativeStrengthTimeframe || 'daily').catch(() => {});
      }
    };
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      setTimeout(initWorkspace, 20);
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(initWorkspace, 20);
      });
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      getActiveDataset,
      getFilteredAndPagedItems,
      renderLiquiditySearchAlert,
      renderExcludedTableRows,
      getLeituraInfo,
      getScoreClassification,
      getScoreBadgeClass,
      localizedSector,
      renderTableRows,
      renderPaginationControls,
      renderDrawerTabContent,
      renderResilienceModalMarkup
    };
  }
}());
