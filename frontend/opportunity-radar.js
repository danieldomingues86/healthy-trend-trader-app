(function (root) {
  'use strict';

  const SESSION_KEY_SELECTION = 'healthy-trend-radar-selection-session';

  const state = {
    loaded: false,
    loading: false,
    updatedAt: null,
    dataAsOf: null,
    marketCycleState: 'healthy',
    marketCycles: null,
    bdrInternationalConfirmation: null,
    items: [],
    trendItems: [],
    volatilityItems: [],
    volatilitySummary: null,
    strategy: 'TREND_FOLLOWING',
    filters: {
      market: 'IBOV',
      grade: 'ALL',
      trigger: 'ALL',
      priceAction: 'ALL',
      sortBy: 'DEFAULT',
      search: ''
    },
    volatilityFilters: {
      market: 'IBOV',
      condition: 'OVERSOLD',
      search: ''
    },
    selectedTickers: [],
    selectionExpanded: false,
    fallbackCatalog: {}
  };

  const BRAND_LOGOS = (root.OpportunityRadarModel && root.OpportunityRadarModel.BRAND_LOGOS) || {
    PETR4: { bg: '#008542', fg: '#ffd100', text: 'BR' },
    PETR3: { bg: '#008542', fg: '#ffd100', text: 'BR' },
    WEGE3: { bg: '#00579d', fg: '#ffffff', text: 'WEG' },
    ITUB4: { bg: '#003399', fg: '#ff7800', text: 'itaú' },
    ITSA4: { bg: '#003399', fg: '#ffd100', text: 'ITSA' },
    VALE3: { bg: '#007e7a', fg: '#e5a93c', text: 'VALE' },
    ABEV3: { bg: '#1446a0', fg: '#ffffff', text: 'ambev' },
    SANB11: { bg: '#ec0000', fg: '#ffffff', text: 'SAN' },
    GGBR4: { bg: '#002b49', fg: '#ffffff', text: 'GO' },
    GOAU4: { bg: '#002b49', fg: '#ffffff', text: 'GO' },
    SUZB3: { bg: '#00965e', fg: '#ffffff', text: 'SUZ' },
    MGLU3: { bg: '#0086ff', fg: '#ffffff', text: 'MGLU' },
    BPAC11: { bg: '#001e62', fg: '#ffffff', text: 'BTG' },
    RENT3: { bg: '#008744', fg: '#ffffff', text: 'LOC' },
    RAIL3: { bg: '#1b365d', fg: '#ffffff', text: 'RUMO' },
    ENGI11: { bg: '#0073cf', fg: '#ff6b00', text: 'ENGI' },
    TOTS3: { bg: '#112233', fg: '#00d1b2', text: 'TOTV' },
    YDUQ3: { bg: '#004b87', fg: '#00c389', text: 'YDUQ' },
    COGN3: { bg: '#5c2d91', fg: '#ffffff', text: 'COGN' },
    SMFT3: { bg: '#1c1c1c', fg: '#ffb800', text: 'SMFT' },
    CEAB3: { bg: '#1f2937', fg: '#ffffff', text: 'C&A' },
    LJQQ3: { bg: '#007a33', fg: '#ffd100', text: 'QQ' },
    MOVI3: { bg: '#f26522', fg: '#ffffff', text: 'MOVI' },
    ARML3: { bg: '#1d428a', fg: '#fdb927', text: 'ARML' },
    BBAS3: { bg: '#fcf000', fg: '#0038a8', text: 'BB' },
    BBDC4: { bg: '#cc092f', fg: '#ffffff', text: 'BRAD' },
    PRIO3: { bg: '#0f2c59', fg: '#00b4d8', text: 'PRIO' }
  };

  const FALLBACK_PALETTE = (root.OpportunityRadarModel && root.OpportunityRadarModel.FALLBACK_PALETTE) || [
    { bg: '#134e4a', fg: '#ffffff' },
    { bg: '#1e3a8a', fg: '#ffffff' },
    { bg: '#3b0764', fg: '#ffffff' },
    { bg: '#14532d', fg: '#ffffff' },
    { bg: '#7c2d12', fg: '#ffffff' },
    { bg: '#0f172a', fg: '#e2e8f0' }
  ];

  const MARKET_CYCLE_DEFINITION = (root.OpportunityRadarModel && root.OpportunityRadarModel.MARKET_CYCLE_DEFINITION) ||
    'Ciclo de Mercado Positivo: regime de alta e expansão validado pela hierarquia oficial (SMA 200 Estrutura, SMA 20 Tracking e Banda de Keltner no gráfico Diário). Ativos em modo defesa têm novas compras bloqueadas.';

  const LOGO_CACHE_KEY = 'htt_asset_logos_status_v1';

  // Cache persistente na sessão do navegador para evitar requisições redundantes ou 404 repetidos
  const logoStatusCache = (function initLogoStatusCache() {
    const memory = new Map();
    try {
      const raw = sessionStorage.getItem(LOGO_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          for (const [k, v] of Object.entries(parsed)) {
            memory.set(k, v);
          }
        }
      }
    } catch {
      // sessionStorage indisponível ou inacessível
    }

    function save() {
      try {
        const obj = Object.fromEntries(memory.entries());
        sessionStorage.setItem(LOGO_CACHE_KEY, JSON.stringify(obj));
      } catch {
        // quota ou restrições de storage
      }
    }

    return {
      isLoaded(sym) {
        return memory.get(sym) === 'loaded';
      },
      isFailed(sym) {
        return memory.get(sym) === 'failed';
      },
      markLoaded(sym) {
        if (!sym) return;
        memory.set(sym, 'loaded');
        save();
      },
      markFailed(sym) {
        if (!sym) return;
        memory.set(sym, 'failed');
        save();
      }
    };
  })();

  // Handlers globais reutilizáveis para eventos de carregamento assíncrono das imagens de ativos
  root.handleAssetLogoLoad = function (imgEl, symbol) {
    if (!imgEl) return;
    const sym = String(symbol || '').trim().toUpperCase();
    logoStatusCache.markLoaded(sym);
    imgEl.classList.add('is-loaded');
    const container = imgEl.closest('.radar-asset-logo');
    if (container) {
      container.classList.add('has-loaded-logo');
      const fallback = container.querySelector('.radar-asset-logo-fallback');
      if (fallback) fallback.style.display = 'none';
    }
  };

  root.handleAssetLogoError = function (imgEl, symbol) {
    if (!imgEl) return;
    const sym = String(symbol || '').trim().toUpperCase();
    logoStatusCache.markFailed(sym);
    imgEl.style.display = 'none';
    const container = imgEl.closest('.radar-asset-logo');
    if (container) {
      container.classList.add('has-failed-logo');
      const fallback = container.querySelector('.radar-asset-logo-fallback');
      if (fallback) fallback.style.display = 'flex';
    }
  };

  root.handleRadarLogoLoad = root.handleAssetLogoLoad;
  root.handleRadarLogoError = root.handleAssetLogoError;

  function initRenderedLogos(rootEl) {
    if (!rootEl) return;
    const imgs = rootEl.querySelectorAll('.radar-asset-logo-img:not(.is-loaded)');
    imgs.forEach((img) => {
      const sym = img.getAttribute('data-ticker') || img.getAttribute('alt');
      if (img.complete) {
        if (img.naturalWidth > 0) {
          root.handleAssetLogoLoad(img, sym);
        } else {
          root.handleAssetLogoError(img, sym);
        }
      }
    });
  }

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return '—';
    return 'R$ ' + num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatNumberPt(val, decimals = 1) {
    const num = Number(val);
    if (!Number.isFinite(num)) return '—';
    return num.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }

  function formatSignedPercent(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return '—';
    const sign = num > 0 ? '+' : '';
    return sign + num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
  }

  function formatUpdatedAt(isoString, fallbackDate) {
    const raw = isoString || fallbackDate;
    if (!raw) return 'Dados em cache';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  }

  function renderAssetLogo(symbol) {
    const sym = root.OpportunityRadarModel?.normalizeTicker(symbol) || String(symbol || '').trim().toUpperCase();
    const brand = root.OpportunityRadarModel?.getAssetBrandDetails(sym) || (function () {
      const b = BRAND_LOGOS[sym];
      if (b) return { brandText: b.text, bg: b.bg, fg: b.fg };
      const prefix = sym.replace(/[0-9]+$/, '').slice(0, 3) || sym.slice(0, 2);
      let hash = 0;
      for (let i = 0; i < sym.length; i++) hash = (hash * 31 + sym.charCodeAt(i)) % FALLBACK_PALETTE.length;
      const pal = FALLBACK_PALETTE[Math.abs(hash) % FALLBACK_PALETTE.length];
      return { brandText: prefix || sym.slice(0, 2), bg: pal.bg, fg: pal.fg };
    })();
    const logoUrl = root.OpportunityRadarModel?.resolveAssetLogoUrl(sym) || (sym ? `https://icons.brapi.dev/icons/${sym}.svg` : null);

    // 1. Caso sem URL ou já confirmado como falho/indisponível nesta sessão: exibe fallback direto sem requisitar imagem
    if (!logoUrl || logoStatusCache.isFailed(sym)) {
      return `
        <div class="radar-asset-logo has-failed-logo is-fallback" data-ticker="${esc(sym)}" title="${esc(sym)}">
          <div class="radar-asset-logo-fallback" style="background:${brand.bg};color:${brand.fg};">
            <span class="radar-asset-logo-fallback-text">${esc(brand.brandText)}</span>
          </div>
        </div>
      `;
    }

    // 2. Caso já validado e confirmado em cache: renderiza imagem pronta diretamente
    if (logoStatusCache.isLoaded(sym)) {
      return `
        <div class="radar-asset-logo has-loaded-logo" data-ticker="${esc(sym)}" title="${esc(sym)}">
          <div class="radar-asset-logo-fallback" style="display:none;background:${brand.bg};color:${brand.fg};">
            <span class="radar-asset-logo-fallback-text">${esc(brand.brandText)}</span>
          </div>
          <img
            src="${esc(logoUrl)}"
            alt="${esc(sym)}"
            data-ticker="${esc(sym)}"
            class="radar-asset-logo-img is-loaded"
            loading="lazy"
            decoding="async"
            onload="window.handleAssetLogoLoad && window.handleAssetLogoLoad(this, '${esc(sym)}')"
            onerror="window.handleAssetLogoError && window.handleAssetLogoError(this, '${esc(sym)}')"
          />
        </div>
      `;
    }

    // 3. Primeiro carregamento: fallback pronto no DOM + imagem carregando de forma assíncrona com transição suave
    return `
      <div class="radar-asset-logo" data-ticker="${esc(sym)}" title="${esc(sym)}">
        <div class="radar-asset-logo-fallback" style="background:${brand.bg};color:${brand.fg};">
          <span class="radar-asset-logo-fallback-text">${esc(brand.brandText)}</span>
        </div>
        <img
          src="${esc(logoUrl)}"
          alt="${esc(sym)}"
          data-ticker="${esc(sym)}"
          class="radar-asset-logo-img"
          loading="lazy"
          decoding="async"
          onload="window.handleAssetLogoLoad && window.handleAssetLogoLoad(this, '${esc(sym)}')"
          onerror="window.handleAssetLogoError && window.handleAssetLogoError(this, '${esc(sym)}')"
        />
      </div>
    `;
  }

  function renderRadarEarningsBadge(item, options = {}) {
    const earnings = item?.earnings || item?.bdrInfo?.earnings;
    if (!earnings || !earnings.isWithinWindow) return '';

    const days = Number(earnings.daysRemaining);
    const daysText = days === 0 ? 'HOJE' : `${days}d`;
    const dateFormatted = earnings.dateFormatted || earnings.date || '';
    const underlying = item?.bdrInfo?.underlyingSymbol ? ` (${esc(item.bdrInfo.underlyingSymbol)})` : '';
    const statusNote = earnings.isEstimated ? ' · Data Estimada*' : ' · Data Confirmada';
    const tooltip = `⚠️ Divulgação de resultados (Earnings)${underlying} prevista para ${dateFormatted} (${days === 0 ? 'HOJE' : `em ${daysText}`}${statusNote}). Risco elevado de volatilidade e abertura em gap. Cuidado ao operar este ativo.`;

    return `
      <span class="radar-earnings-pill" title="${esc(tooltip)}" aria-label="${esc(tooltip)}">
        <span class="radar-earnings-pill-icon" aria-hidden="true">⚠️</span>
        <span class="radar-earnings-pill-text">Earnings (${esc(daysText)})</span>
      </span>
    `;
  }

  function renderCandleIcon(triggerId) {
    const isInside = triggerId === 'INSIDE_BAR';
    const secondColor = isInside ? '#e03e3e' : '#159967';
    return `
      <span class="radar-candle-svg" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <line x1="5" y1="2" x2="5" y2="14" stroke="#159967" stroke-width="1.4" stroke-linecap="round"/>
          <rect x="3.2" y="4.5" width="3.6" height="7" rx="0.8" fill="#159967"/>
          <line x1="11" y1="3.5" x2="11" y2="12.5" stroke="${secondColor}" stroke-width="1.4" stroke-linecap="round"/>
          <rect x="9.2" y="6" width="3.6" height="4.5" rx="0.8" fill="${secondColor}"/>
        </svg>
      </span>
    `;
  }

  // =========================================================================
  // PERSISTENCE (SESSION-BASED: STARTS EMPTY ON FRESH SESSIONS, PRESERVES DURING NAVIGATION)
  // =========================================================================

  function loadSelectionFromStorage() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY_SELECTION);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((t) => String(t || '').trim().toUpperCase()).filter(Boolean);
        }
      }
    } catch {
      // Ignora erro de JSON corrompido
    }
    return [];
  }

  function saveSelectionToStorage(tickers) {
    try {
      const clean = Array.isArray(tickers)
        ? tickers.map((t) => String(t || '').trim().toUpperCase()).filter(Boolean)
        : [];
      sessionStorage.setItem(SESSION_KEY_SELECTION, JSON.stringify(clean));
    } catch (e) {
      console.warn('[Radar de Oportunidades] Erro ao salvar seleção na sessão:', e);
    }
  }

  function initSelection() {
    // A seleção inicia sempre vazia em uma nova sessão do usuário.
    // Preserva apenas as seleções explícitas feitas pelo usuário nesta sessão de trabalho.
    state.selectedTickers = loadSelectionFromStorage();
  }

  // =========================================================================
  // DATA FETCHING
  // =========================================================================

  async function fetchRadarData(force = false) {
    if (state.loading) return;
    state.loading = true;
    updateRefreshSpinner(true);

    try {
      let payload = null;
      if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
        payload = await root.healthyTrendApi.request('/api/opportunity-radar');
      } else {
        const res = await fetch('/api/opportunity-radar');
        if (res.ok) payload = await res.json();
      }

      if (payload && (Array.isArray(payload.items) || Array.isArray(payload.volatilityItems))) {
        state.items = payload.items || [];
        state.trendItems = payload.trendItems || payload.items || [];
        state.volatilityItems = (payload.volatilityItems || []).map((item) => {
          const resolvedMarket = root.OpportunityRadarModel?.resolveMarketCategory
            ? root.OpportunityRadarModel.resolveMarketCategory(item)
            : item.market;
          return {
            ...item,
            market: resolvedMarket || item.market,
            marketCategory: resolvedMarket || item.marketCategory
          };
        });
        state.volatilitySummary = payload.volatilitySummary || null;
        state.updatedAt = payload.updatedAt || null;
        state.dataAsOf = payload.dataAsOf || null;
        state.marketCycleState = payload.marketCycleState || 'healthy';
        state.marketCycles = payload.marketCycles || null;
        state.bdrInternationalConfirmation = payload.bdrInternationalConfirmation || payload.marketCycles?.BDRs?.bdrInternationalConfirmation || null;
        state.loaded = true;
      }
    } catch (err) {
      console.warn('[Radar de Oportunidades] Falha ao carregar dados:', err);
    } finally {
      state.loading = false;
      updateRefreshSpinner(false);
      renderOpportunityRadarDom();
    }
  }

  function updateRefreshSpinner(spinning) {
    const btn = document.getElementById('radarRefreshBtn');
    if (btn) {
      btn.classList.toggle('spinning', Boolean(spinning));
    }
  }

  function getFilteredItems() {
    if (root.OpportunityRadarModel && typeof root.OpportunityRadarModel.filterOpportunities === 'function') {
      return root.OpportunityRadarModel.filterOpportunities(state.items, state.filters);
    }
    return state.items;
  }

  function getFilterOptions() {
    if (root.OpportunityRadarModel && typeof root.OpportunityRadarModel.extractFilterOptions === 'function') {
      return root.OpportunityRadarModel.extractFilterOptions(state.items);
    }
    return { markets: ['IBOV', 'IFIX', 'BDRs'], sectors: [], triggers: [], grades: ['A', 'B', 'C', 'D'] };
  }

  function getActiveMarketName(marketKey) {
    const key = String(marketKey || state.filters.market || 'ALL').toUpperCase();
    if (key === 'ALL') return 'Ações B3, BDRs e FIIs';
    if (key === 'IBOV') return 'Ações B3';
    if (key === 'IFIX') return 'FIIs';
    if (key === 'BDRS') return 'BDRs';
    return key;
  }

  function resolveMarketCycleId(marketKey) {
    const key = String(marketKey || '').trim().toLowerCase();
    if (key.includes('bdr')) return 'bdr';
    if (key.includes('fii') || key.includes('ifix')) return 'fii';
    if (key.includes('ibov') || key.includes('stock') || key.includes('ac') || key.includes('aç')) return 'stock_b3';
    return 'stock_b3';
  }

  function openMarketCycleFromRadar(marketKey) {
    const target = resolveMarketCycleId(marketKey);
    if (typeof root.loadMarketCycleV2 === 'function') {
      root.loadMarketCycleV2(target);
    } else if (typeof window !== 'undefined') {
      window.__pendingMarketCycle = target;
    }
    if (typeof root.go === 'function') {
      root.go('marketcycle', target);
    }
  }

  function getActiveMarketCycle() {
    const marketFilter = state.filters.market || 'ALL';

    if (root.OpportunityRadarModel && typeof root.OpportunityRadarModel.resolveActiveMarketCycle === 'function') {
      return root.OpportunityRadarModel.resolveActiveMarketCycle({
        marketFilter,
        marketCycles: state.marketCycles,
        generalCycleState: state.marketCycleState,
        snapshotResolver: typeof window !== 'undefined' && typeof window.getMarketCycleSnapshot === 'function'
          ? window.getMarketCycleSnapshot
          : null
      });
    }

    const cycles = state.marketCycles || {};
    let cycle = null;
    let resolvedMarketId = resolveMarketCycleId(marketFilter);

    if (marketFilter === 'ALL') {
      cycle = cycles.ALL || null;
      resolvedMarketId = cycle?.marketId || 'stock_b3';
    } else if (marketFilter === 'IBOV') {
      cycle = cycles.IBOV || cycles.stock_b3 || null;
      resolvedMarketId = 'stock_b3';
    } else if (marketFilter === 'IFIX') {
      cycle = cycles.IFIX || cycles.fii || null;
      resolvedMarketId = 'fii';
    } else if (marketFilter === 'BDRs') {
      cycle = cycles.BDRs || cycles.bdr || null;
      resolvedMarketId = 'bdr';
    }

    let rawState = null;
    let score = null;
    let marketName = getActiveMarketName(marketFilter);

    if (cycle && typeof cycle === 'object') {
      rawState = cycle.state;
      score = cycle.score;
      if (cycle.name && marketFilter === 'ALL') marketName = cycle.name;
      if (cycle.marketId) resolvedMarketId = cycle.marketId;
    } else if (typeof cycle === 'string') {
      rawState = cycle;
    }

    const isPositive = (s) => {
      const val = String(s || '').trim().toLowerCase();
      return val === 'healthy' || val === 'positive' || val.includes('positivo') || val.includes('expans');
    };

    if (rawState) {
      const isDef = !isPositive(rawState);
      return {
        state: isDef ? 'defensive' : 'healthy',
        isDefensive: isDef,
        marketName,
        marketId: resolvedMarketId,
        score: score != null && Number.isFinite(Number(score)) ? Number(score) : (isDef ? 30 : 80)
      };
    }

    if (marketFilter === 'IFIX') {
      return {
        state: 'healthy',
        isDefensive: false,
        marketName: 'FIIs',
        marketId: 'fii',
        score: 87
      };
    }

    if (marketFilter === 'BDRs') {
      return {
        state: 'defensive',
        isDefensive: true,
        marketName: 'BDRs',
        marketId: 'bdr',
        score: 24
      };
    }

    const isDef = !isPositive(state.marketCycleState || 'healthy');
    return {
      state: isDef ? 'defensive' : 'healthy',
      isDefensive: isDef,
      marketName: getActiveMarketName(marketFilter),
      marketId: resolvedMarketId,
      score: 50
    };
  }

  function formatIsoDateBR(iso) {
    if (!iso || String(iso).length < 10) return '—';
    const s = String(iso).slice(0, 10);
    return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
  }

  function buildIntlSparklineSvg(tone, gradId) {
    const isGood = tone === 'good';
    const isWarn = tone === 'warn';
    const stroke = isGood ? '#22c55e' : isWarn ? '#f59e0b' : '#ef4444';
    const pathD = isGood
      ? 'M 2 34 L 22 30 L 42 26 L 64 28 L 86 20 L 108 16 L 130 12 L 154 6'
      : isWarn
        ? 'M 2 22 L 26 20 L 52 24 L 78 21 L 104 23 L 130 20 L 154 22'
        : 'M 2 8 L 22 12 L 42 10 L 64 18 L 86 22 L 108 26 L 130 28 L 154 34';
    const areaD = `${pathD} L 154 40 L 2 40 Z`;
    return `
      <svg class="radar-intl-sparkline" viewBox="0 0 156 40" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${stroke}" stop-opacity="0.32" />
            <stop offset="100%" stop-color="${stroke}" stop-opacity="0" />
          </linearGradient>
        </defs>
        <path d="${areaD}" fill="url(#${gradId})" />
        <path d="${pathD}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    `;
  }

  /**
   * Painel de Contexto Internacional integrado ao card de Modo Defesa.
   * REGRA FUNDAMENTAL: exibido EXCLUSIVAMENTE quando o mercado selecionado for BDRs.
   */
  function renderIntegratedBdrInternationalPanel() {
    const activeMarket = state.strategy === 'VOLATILITY_TRADING'
      ? (state.volatilityFilters?.market || 'IBOV')
      : (state.filters?.market || 'IBOV');
    if (activeMarket !== 'BDRs') return '';

    const conf = state.bdrInternationalConfirmation || state.marketCycles?.BDRs?.bdrInternationalConfirmation || null;
    if (!conf) return '';

    const indices = Array.isArray(conf.internationalIndices) ? conf.internationalIndices : [];
    const cardsHtml = indices.map((idx, i) => {
      const tone = !idx.available || idx.isStale ? 'warn' : (idx.isPositive ? 'good' : 'bad');
      const arrow = tone === 'good' ? '↑' : tone === 'warn' ? '→' : '↓';
      const iconHtml = idx.id === 'nasdaq'
        ? '<span class="radar-intl-badge-nasdaq" aria-hidden="true">N</span>'
        : `<span class="radar-intl-badge-us" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 28 28" role="img" aria-label="EUA">
              <defs><clipPath id="usFlagClip_${i}"><circle cx="14" cy="14" r="13"/></clipPath></defs>
              <g clip-path="url(#usFlagClip_${i})">
                <rect width="28" height="28" fill="#ffffff"/>
                <rect y="0" width="28" height="2.2" fill="#b91c1c"/>
                <rect y="4.3" width="28" height="2.2" fill="#b91c1c"/>
                <rect y="8.6" width="28" height="2.2" fill="#b91c1c"/>
                <rect y="12.9" width="28" height="2.2" fill="#b91c1c"/>
                <rect y="17.2" width="28" height="2.2" fill="#b91c1c"/>
                <rect y="21.5" width="28" height="2.2" fill="#b91c1c"/>
                <rect y="25.8" width="28" height="2.2" fill="#b91c1c"/>
                <rect width="13" height="15" fill="#1e3a8a"/>
                <circle cx="3.2" cy="3.2" r="0.8" fill="#fff"/><circle cx="6.5" cy="3.2" r="0.8" fill="#fff"/><circle cx="9.8" cy="3.2" r="0.8" fill="#fff"/>
                <circle cx="4.8" cy="6.2" r="0.8" fill="#fff"/><circle cx="8.2" cy="6.2" r="0.8" fill="#fff"/>
                <circle cx="3.2" cy="9.2" r="0.8" fill="#fff"/><circle cx="6.5" cy="9.2" r="0.8" fill="#fff"/><circle cx="9.8" cy="9.2" r="0.8" fill="#fff"/>
                <circle cx="4.8" cy="12.2" r="0.8" fill="#fff"/><circle cx="8.2" cy="12.2" r="0.8" fill="#fff"/>
              </g>
              <circle cx="14" cy="14" r="13" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
            </svg>
          </span>`;
      return `
        <div class="radar-intl-index-card is-${tone}">
          <div class="radar-intl-index-head">
            ${iconHtml}
            <div class="radar-intl-index-titles">
              <strong>${esc(idx.name)} (${esc(idx.symbol)})</strong>
              <span class="radar-intl-index-state is-${tone}">${arrow} ${esc(idx.regimeLabel)}</span>
            </div>
          </div>
          ${buildIntlSparklineSvg(tone, `radarIntlGrad_${i}`)}
          <div class="radar-intl-index-base">Base: ${esc(formatIsoDateBR(idx.dataAsOf))}</div>
        </div>
      `;
    }).join('');

    const footerMsg = conf.status === 'UNAVAILABLE'
      ? 'CONFIRMAÇÃO INTERNACIONAL INDISPONÍVEL: aguarde a atualização dos dados dos índices de origem antes de buscar novas compras.'
      : conf.status === 'BLOCKED_INTERNATIONAL_DOWN'
        ? 'BDRX em alta isolada não autoriza compras enquanto os índices de origem estiverem em baixa. Priorize a preservação do capital.'
        : 'Enquanto os índices de origem estiverem em baixa, priorize a preservação do capital e aguarde a retomada.';

    return `
      <aside class="radar-defense-intl-wrap" aria-label="Atenção ao Mercado Internacional">
        <div class="radar-defense-intl-card">
          <div class="radar-defense-intl-head">
            <span class="radar-defense-intl-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#eab95c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="9"/>
                <circle cx="12" cy="12" r="4"/>
                <line x1="12" y1="2" x2="12" y2="5"/>
                <line x1="12" y1="19" x2="12" y2="22"/>
                <line x1="2" y1="12" x2="5" y2="12"/>
                <line x1="19" y1="12" x2="22" y2="12"/>
              </svg>
            </span>
            <h3>ATENÇÃO AO MERCADO INTERNACIONAL</h3>
          </div>
          <p class="radar-defense-intl-desc">
            BDRs dependem do comportamento dos mercados de origem. Antes de considerar novas compras, verifique se os principais índices internacionais estão em <strong>ciclo de alta</strong>.
          </p>
          <div class="radar-intl-index-grid">
            ${cardsHtml}
          </div>
          <div class="radar-defense-intl-note">
            <span class="radar-defense-intl-note-icon" aria-hidden="true">i</span>
            <span>${esc(footerMsg)}</span>
          </div>
        </div>
      </aside>
    `;
  }

  function renderHeaderCyclePill() {
    const cycle = getActiveMarketCycle();
    const isDefensive = cycle.isDefensive;
    const marketId = cycle.marketId || 'stock_b3';

    return `
      <div class="radar-cycle-status-pill ${isDefensive ? 'defensive' : 'healthy'}" id="radarHeaderCyclePill"
           onclick="window.openMarketCycleFromRadar('${esc(marketId)}')"
           style="cursor: pointer;"
           title="${esc(cycle.marketName || 'Mercado')} — ${esc(MARKET_CYCLE_DEFINITION)}">
        <span class="radar-cycle-status-dot" aria-hidden="true"></span>
        <div class="radar-cycle-status-info">
          <div class="radar-cycle-status-label">
            Ciclo de Mercado: <strong>${isDefensive ? 'DEFESA' : 'EXPANSÃO'}</strong>
          </div>
          <span class="radar-cycle-status-sub">
            ${isDefensive ? 'Tendência atual desfavorável para novas operações.' : 'Mercado favorável para novas operações.'}
          </span>
        </div>
      </div>
    `;
  }

  function resolveRegimeVisualMode(cycle) {
    if (!cycle) return 'DEFENSE';
    const raw = String(cycle.state || '').trim().toLowerCase();
    if (
      raw.includes('sideways') ||
      raw.includes('lateral') ||
      raw.includes('transition') ||
      raw.includes('transicao') ||
      raw.includes('wait') ||
      raw.includes('espera')
    ) {
      return 'WAIT';
    }
    return cycle.isDefensive ? 'DEFENSE' : 'OPPORTUNITY';
  }

  function renderWaitCard(cycle) {
    const marketName = cycle?.marketName || 'Mercado';
    const marketId = cycle?.marketId || resolveMarketCycleId(marketName);
    return `
      <div class="radar-wait-panel" role="status" aria-label="Mercado em Modo Espera">
        <div class="radar-wait-content">
          <span class="radar-wait-badge">⏳ MODO ESPERA</span>
          <h2 class="radar-wait-title">Ciclo de Mercado em Modo Espera</h2>
          <p class="radar-wait-desc">
            O mercado de ${esc(marketName)} está lateral ou em transição no momento. Primeiro o mercado autoriza; depois procuramos o setup. Aguarde definição clara de tendência antes de buscar novas entradas.
          </p>
          <div class="radar-defense-footer">
            <button type="button" class="radar-defense-btn-cycle" onclick="window.openMarketCycleFromRadar('${esc(marketId)}')">
              Ver Ciclo de Mercado completo <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderOpportunityRegimeStrip(cycle) {
    if (!cycle || resolveRegimeVisualMode(cycle) !== 'OPPORTUNITY') return '';
    const marketName = cycle.marketName || 'Mercado';
    return `
      <div class="radar-opportunity-regime-strip" role="status" aria-label="Mercado em Modo Oportunidade">
        <div class="radar-opportunity-regime-copy">
          <span class="radar-opportunity-regime-badge">MODO OPORTUNIDADE</span>
          <strong>Mercado de ${esc(marketName)} favorável para novas buscas</strong>
          <span>Primeiro o mercado autoriza — agora o radar filtra ativos com força relativa, liquidez e gatilho confirmado.</span>
        </div>
        <img
          src="assets/radar-entry-requirements-bull.png"
          alt="Modo Oportunidade - Mercado Favorável"
          class="radar-opportunity-bull-art"
          loading="lazy"
        />
      </div>
    `;
  }

  function renderDefenseCard(cycle) {
    const marketName = cycle?.marketName || 'BDRs';
    const marketId = cycle?.marketId || resolveMarketCycleId(marketName);
    const intlPanelHtml = renderIntegratedBdrInternationalPanel();
    const hasIntl = Boolean(intlPanelHtml);
    return `
      <div class="radar-defense-panel ${hasIntl ? 'has-intl-panel' : ''}" role="alert" aria-label="Mercado em Modo Defesa">
        <div class="radar-defense-art">
          <img
            src="assets/opportunity-radar/defense-bear.png"
            alt="Modo Defesa - Preservação de Capital"
            class="radar-defense-bear-img"
            loading="eager"
          />
        </div>

        <div class="radar-defense-content">
          <div class="radar-defense-shield-badge">
            <span class="radar-defense-shield-icon" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="#dc2626" stroke="#dc2626" stroke-width="1.2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
            </span>
            <span>MODO DEFESA</span>
          </div>

          <h2 class="radar-defense-title">Ciclo de Mercado em <span class="radar-defense-title-highlight">MODO DEFESA</span></h2>

          <p class="radar-defense-desc">
            O mercado de ${esc(marketName)} está em tendência negativa no momento.<br>Por isso, não há oportunidades que atendam aos critérios do seu método.
          </p>

          <div class="radar-defense-callout">
            <div class="radar-defense-callout-icon" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
            <div class="radar-defense-callout-text">
              <strong>Evite operar novos trades</strong>
              <span>Aguarde o mercado voltar para um ciclo positivo.</span>
            </div>
          </div>

          <div class="radar-defense-footer">
            <button type="button" class="radar-defense-btn-cycle" onclick="window.openMarketCycleFromRadar('${esc(marketId)}')">
              Ver Ciclo de Mercado completo <span aria-hidden="true">→</span>
            </button>
            <span class="radar-defense-rule-hint">Regra de ouro: Primeiro a permissão do mercado, depois o setup.</span>
          </div>
        </div>
        ${intlPanelHtml}
      </div>
    `;
  }

  // =========================================================================
  // TABLE RENDERING
  // =========================================================================


  
  function getFilteredVolatilityItems() {
    const list = Array.isArray(state.volatilityItems) ? state.volatilityItems : [];
    const market = (state.volatilityFilters && state.volatilityFilters.market) || 'ALL';
    const condition = (state.volatilityFilters && state.volatilityFilters.condition) || 'ALL';
    const search = (state.volatilityFilters && state.volatilityFilters.search || '').trim().toUpperCase();

    return list.filter((item) => {
      if (market !== 'ALL') {
        const itemMarket = String(item.market || item.marketCategory || '').trim().toUpperCase();
        const selectedMarket = String(market).trim().toUpperCase();
        if (itemMarket !== selectedMarket) return false;
      }
      if (condition !== 'ALL') {
        if (condition === 'OVERSOLD' && (item.statusCode !== 'OVERSOLD' || item.averagesAligned === false)) return false;
        if (condition === 'NEAR_OVERSOLD' && (item.statusCode !== 'NEAR_OVERSOLD' || item.averagesAligned === false)) return false;
      }
      if (search) {
        const symMatch = String(item.symbol || '').toUpperCase().includes(search);
        const nameMatch = String(item.name || '').toUpperCase().includes(search);
        if (!symMatch && !nameMatch) return false;
      }
      return true;
    });
  }

  function renderVolatilityContextCard(summary, updatedLabel) {
    const sm = summary || {
      oversoldCount: 0,
      oversoldLevel: 20,
      stochasticPeriod: 8,
      keltnerPeriod: 20,
      totalEvaluated: 0
    };
    const stochP = sm.stochasticPeriod || 8;
    const osLvl = sm.oversoldLevel || 20;
    const kP = sm.keltnerPeriod || 20;

    return `
      <section class="radar-volatility-context-card" aria-label="Painel de contexto de Volatility Trading">
        <div class="radar-vol-context-head">
          <div class="radar-vol-context-title">
            <div class="radar-vol-icon" aria-hidden="true">⚡</div>
            <div>
              <h3>CENÁRIO 01 — CONTRAÇÃO E RETOMADA (VOLATILIDADE)</h3>
              <p>Configuração oficial: Estocástico Lento (${stochP}) ≤ ${osLvl} · SMA 20 / SMA 200 alinhadas · Banda de Keltner (${kP})</p>
            </div>
          </div>
          <div class="radar-vol-context-meta">
            <span>Critério de sobrevenda: <strong>Estocástico (${stochP}) ≤ ${osLvl}</strong></span>
            <span>Última atualização: <strong>${esc(updatedLabel)}</strong></span>
          </div>
        </div>
        <div class="radar-vol-context-stats">
          <div class="radar-vol-stat is-oversold">
            <span class="radar-vol-stat-num">${sm.oversoldCount || 0}</span>
            <span class="radar-vol-stat-label">Oportunidades em Sobrevenda (Estocástico ${stochP} ≤ ${osLvl})</span>
          </div>
          <div class="radar-vol-stat is-total">
            <span class="radar-vol-stat-num">${sm.totalEvaluated || 0}</span>
            <span class="radar-vol-stat-label">Ativos Monitorados (Liquidity Gate OK)</span>
          </div>
        </div>
      </section>
    `;
  }

  function resolveDailyTradesCount(item) {
    const direct = Number(item?.tradesCount ?? item?.dailyTrades ?? item?.trades ?? item?.negocios);
    if (Number.isFinite(direct) && direct > 0) return Math.round(direct);
    const fromLiqLast = Number(item?.liquidity?.metrics?.lastDayTrades);
    if (Number.isFinite(fromLiqLast) && fromLiqLast > 0) return Math.round(fromLiqLast);
    const fromLiqAvg = Number(item?.liquidity?.metrics?.averageDailyTrades);
    if (Number.isFinite(fromLiqAvg) && fromLiqAvg > 0) return Math.round(fromLiqAvg);
    return null;
  }

  function renderRadarHistoricalStatsCell(item, sym) {
    const hs = item?.historicalStats || null;
    const setupKey = hs?.setupKey || item?.triggerId || '';
    const setupLabel = hs?.setupLabel || item?.triggerName || 'Setup';
    const primary = hs?.primary || null;
    const stateCode = hs?.displayState || 'NO_DATA';
    const onClickAttr = `window.openAssetSetupStatsDetail && window.openAssetSetupStatsDetail('${esc(sym)}', '${esc(setupKey)}')`;

    if (!hs || stateCode === 'NO_DATA' || !primary) {
      return `
        <div class="radar-hist-cell">
          <button type="button" class="radar-hist-badge is-empty" onclick="${onClickAttr}" title="Sem estatística histórica pré-calculada para ${esc(sym)} (${esc(setupLabel)}) no ciclo positivo. Clique para consultar Estatísticas dos Ativos.">
            Sem histórico
          </button>
          <span class="radar-hist-sub">Ciclo positivo</span>
        </div>
      `;
    }

    if (stateCode === 'INSUFFICIENT_SAMPLE') {
      const ops = Number(primary.totalTrades || 0);
      const opsLabel = ops > 0 ? `${ops} ${ops === 1 ? 'op' : 'ops'}` : '0 ops';
      return `
        <div class="radar-hist-cell">
          <button type="button" class="radar-hist-badge is-warn" onclick="${onClickAttr}" title="Amostra insuficiente (${opsLabel}) para ${esc(sym)} · ${esc(setupLabel)} no ciclo positivo. Clique para ver detalhes e comparação geral.">
            Amostra insuf. · ${esc(opsLabel)}
          </button>
          <span class="radar-hist-sub">Mín. confiável: 15 ops</span>
        </div>
      `;
    }

    const winPct = primary.winRatePct != null ? `${Number(primary.winRatePct).toFixed(0)}%` : '—';
    const expNum = primary.expectancyR != null ? Number(primary.expectancyR) : null;
    const expStr = expNum != null ? `${expNum >= 0 ? '+' : ''}${expNum.toFixed(2).replace('.', ',')}R` : '—';
    const pfStr = primary.profitFactor != null ? Number(primary.profitFactor).toFixed(2).replace('.', ',') : '—';
    const ops = Number(primary.totalTrades || 0);
    const toneClass = stateCode === 'STALE' ? 'is-warn' : (expNum != null && expNum >= 0 ? 'is-good' : 'is-bad');
    const tooltip = `${sym} · ${setupLabel} (Ciclo Positivo): Acerto ${winPct} em ${ops} operações · Expectativa ${expStr} · Profit Factor ${pfStr}. Clique para ver o detalhamento completo.`;

    return `
      <div class="radar-hist-cell">
        <button type="button" class="radar-hist-badge ${toneClass}" onclick="${onClickAttr}" title="${esc(tooltip)}">
          <strong>${esc(winPct)}</strong>
          <span>${ops} ops</span>
          <span class="radar-hist-exp">${esc(expStr)}</span>
        </button>
        <span class="radar-hist-sub">${stateCode === 'STALE' ? 'Desatualizado · ' : ''}PF ${esc(pfStr)} · Ciclo +</span>
      </div>
    `;
  }

  function renderRadarPriceActionCell(item, sym) {
    const pa = item?.priceAction || null;
    const isOk = Boolean(pa && pa.status === 'OK' && Number.isFinite(Number(pa.score)));
    const tone = isOk ? (pa.tone || 'neutral') : 'insufficient';
    const label = isOk ? (pa.classification || 'Regular') : 'Dados insuficientes';
    const scoreStr = isOk ? `${Math.round(Number(pa.score))}/100` : '—';
    const icon = tone === 'good' ? '✓' : tone === 'neutral' ? '—' : tone === 'warn' ? '⚠' : tone === 'bad' ? '✕' : 'ℹ';
    const shortReason = isOk
      ? (pa.shortReason || pa.naturalSummary || `Fase: ${pa.phaseLabel || '—'}`)
      : 'Histórico diário insuficiente para avaliação de Price Action.';
    const tooltip = isOk
      ? `${pa.classification} (${scoreStr}) · Fase: ${pa.phaseLabel || '—'}. ${pa.naturalSummary || shortReason} Clique para abrir a Análise de Price Action no gráfico Diário.`
      : `${shortReason} Clique para abrir o gráfico Diário.`;
    return `
      <div class="radar-pa-cell">
        <button
          type="button"
          class="radar-pa-pill tone-${esc(tone)}"
          onclick="window.openRadarTickerChart('${esc(sym)}', null, 'price-action')"
          title="${esc(tooltip)}"
        >
          <span class="radar-pa-icon" aria-hidden="true">${icon}</span>
          <span class="radar-pa-label">${esc(label)}</span>
          ${isOk ? `<span class="radar-pa-score font-numeric">${esc(scoreStr)}</span>` : ''}
        </button>
        <span class="radar-pa-reason" title="${esc(shortReason)}">${esc(shortReason)}</span>
      </div>
    `;
  }

  function toggleRadarPriceActionSort() {
    if (state.filters.sortBy === 'PRICE_ACTION_DESC') {
      state.filters.sortBy = 'PRICE_ACTION_ASC';
    } else if (state.filters.sortBy === 'PRICE_ACTION_ASC') {
      state.filters.sortBy = 'DEFAULT';
    } else {
      state.filters.sortBy = 'PRICE_ACTION_DESC';
    }
    const sortEl = document.getElementById('radarSortBy');
    if (sortEl) sortEl.value = state.filters.sortBy;
    updateTableAndCounterOnly();
  }

  function renderVolatilityTable(items) {
    if (!items || !items.length) {
      return `
        <div class="radar-empty-state">
          <div class="radar-empty-icon" aria-hidden="true">⚡</div>
          <h3>Nenhum ativo em Sobrevenda no momento</h3>
          <p>No momento nenhum ativo monitorado com liquidez aprovada apresenta Estocástico Lento (8) ≤ 20 e médias alinhadas (SMA 20 &gt; SMA 200) no gráfico Diário.</p>
        </div>
      `;
    }

    const rowsHtml = items.map((item) => {
      const sym = item.symbol;
      const marketLower = String(item.market || 'IBOV').toLowerCase();
      const isSelected = root.OpportunityRadarModel.isSelected(state.selectedTickers, sym);

      const rsVal = Number.isFinite(Number(item.rsScore)) ? Math.round(Number(item.rsScore)) : null;
      const rsInfoLocal = (rsVal !== null && root.TradingRubrics && typeof root.TradingRubrics.classifyRelativeStrength === 'function' && !item.rsLabel)
        ? root.TradingRubrics.classifyRelativeStrength(rsVal, null)
        : null;
      const rsLabel = item.rsLabel || rsInfoLocal?.label || (rsVal === null ? '—' : (rsVal >= 90 ? 'Líder' : rsVal >= 70 ? 'Forte' : rsVal < 40 ? 'Fraco' : 'Neutro'));
      const rsStatus = item.rsStatus || rsInfoLocal?.status || (rsVal === null ? 'neutral' : (rsVal >= 70 ? 'good' : rsVal < 40 ? 'bad' : 'neutral'));
      const rsIsGood = rsStatus === 'good';
      const rsIsBad = rsStatus === 'bad' || String(rsLabel).toLowerCase().includes('frac');
      const rsChipText = rsVal !== null ? `${rsLabel} (${rsVal})` : '—';
      const rsChipColor = rsVal === null ? 'var(--muted, #64748b)' : (rsIsGood ? '#15803d' : (rsIsBad ? '#b91c1c' : '#64748b'));
      const rsChipBg = rsVal === null ? 'rgba(148, 163, 184, 0.14)' : (rsIsGood ? 'rgba(21, 128, 61, 0.14)' : (rsIsBad ? 'rgba(220, 38, 38, 0.13)' : 'rgba(100, 116, 139, 0.14)'));
      const rsChipDot = rsVal === null ? '' : `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${rsChipColor};margin-right:5px;vertical-align:middle;"></span>`;
      const rsTooltip = rsVal === null
        ? 'Força Relativa (3M) indisponível para este ativo'
        : (rsVal > 80
          ? `Força Relativa (3M): ${rsChipText} — Acima do critério obrigatório (> 80)`
          : `Força Relativa (3M): ${rsChipText} — Abaixo do critério obrigatório (> 80)`);

      const stochVal = Number(item.stochasticK ?? 0);
      const hasStoch = Number.isFinite(Number(item.stochasticK));
      const osLvl = item.oversoldLevel || 20;

      const sma20 = Number.isFinite(Number(item.sma20)) ? Number(item.sma20) : null;
      const sma200 = Number.isFinite(Number(item.sma200)) ? Number(item.sma200) : null;
      const averagesAligned = Boolean(item.averagesAligned);
      const maBadgeText = averagesAligned
        ? 'Alinhadas'
        : (sma20 !== null && sma200 !== null ? 'Desalinhadas' : 'Sem histórico');
      const maBadgeColor = averagesAligned ? '#15803d' : '#b45309';
      const maTooltip = (sma20 !== null && sma200 !== null)
        ? `SMA 20: ${formatCurrency(sma20)} · SMA 200: ${formatCurrency(sma200)}`
        : 'Histórico insuficiente para SMA 200';

      const atrVal = Number.isFinite(Number(item.atr21)) ? Number(item.atr21) : null;
      const atrPctVal = Number.isFinite(Number(item.atrPct)) ? Number(item.atrPct) : null;
      const atrRegime = item.atrRegime || (atrPctVal !== null ? (atrPctVal < 3.0 ? 'Baixa' : (atrPctVal > 6.0 ? 'Elevada' : 'Normal')) : null);
      const atrColor = atrRegime === 'Baixa' ? '#15803d' : (atrRegime === 'Normal' ? '#b45309' : (atrRegime === 'Elevada' ? '#b91c1c' : 'var(--muted, #64748b)'));
      const atrBg = atrRegime === 'Baixa' ? 'rgba(21, 128, 61, 0.14)' : (atrRegime === 'Normal' ? 'rgba(217, 119, 6, 0.14)' : (atrRegime === 'Elevada' ? 'rgba(220, 38, 38, 0.13)' : 'rgba(148, 163, 184, 0.14)'));
      const atrDot = atrRegime ? `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${atrColor};margin-right:5px;vertical-align:middle;"></span>` : '';
      const atrSub = (atrVal !== null && atrPctVal !== null)
        ? `ATR ${formatNumberPt(atrVal, 2)} | ${formatNumberPt(atrPctVal, 2)}%`
        : '';
      const atrTooltip = atrRegime
        ? `Volatilidade (ATR 21): ${atrRegime} · ${atrSub} (Baixa < 3% · Normal 3%–6% · Elevada > 6%)`
        : 'Volatilidade ATR (21) indisponível';

      const keltnerLower = Number.isFinite(Number(item.keltnerLower)) ? Number(item.keltnerLower) : null;
      const belowKeltner = Boolean(item.belowKeltnerLower);
      const kDist = Number.isFinite(Number(item.distanceToKeltnerLowerPct)) ? Number(item.distanceToKeltnerLowerPct) : null;
      const keltnerLabel = keltnerLower !== null
        ? (belowKeltner
          ? `Abaixo da banda (${formatSignedPercent(kDist)})`
          : `${formatSignedPercent(kDist)} da banda inf.`)
        : '—';
      const keltnerColor = belowKeltner ? '#15803d' : 'var(--muted, #64748b)';
      const keltnerTooltip = keltnerLower !== null
        ? `Banda de Keltner (20): Inferior ${formatCurrency(keltnerLower)}`
        : 'Banda de Keltner indisponível';

      const liqBadgeText = '✓ Aprovada';
      const liqTooltip = 'Liquidez operacional comprovada nos últimos pregões pelo Liquidity Gate global.';
      const tradesCount = resolveDailyTradesCount(item);
      const tradesDisplay = tradesCount !== null ? tradesCount.toLocaleString('pt-BR') : '—';
      const tradesTooltip = tradesCount !== null
        ? `${tradesDisplay} negócios realizados pelo ativo no dia`
        : 'Número de negócios do dia não informado';

      return `
        <tr data-ticker="${esc(sym)}" class="row-oversold">
          <td>
            <div class="radar-asset-cell" onclick="window.openRadarTickerChart('${esc(sym)}', 'VOLATILITY_TRADING')" style="cursor: pointer;" title="Abrir gráfico diário de ${esc(sym)} com Estocástico Lento (8), SMA 20/200 e Keltner (20)">
              ${renderAssetLogo(sym)}
              <div class="radar-asset-info">
                <div class="radar-asset-title-row">
                  <span class="radar-asset-symbol">${esc(sym)}</span>
                  ${renderRadarEarningsBadge(item)}
                </div>
                <span class="radar-asset-name">${esc(item.name || sym)}</span>
              </div>
            </div>
          </td>
          <td class="col-center">
            <span class="radar-market-badge market-${esc(marketLower)}">${esc(item.market || 'IBOV')}</span>
          </td>
          <td>
            <span class="radar-price-val">${formatCurrency(item.price || item.close)}</span>
          </td>
          <td class="col-center" title="${esc(rsTooltip)}">
            <span class="radar-oversold-level-tag font-numeric" style="display:inline-flex;align-items:center;white-space:nowrap;padding:3px 9px;border-radius:999px;color:${rsChipColor};background:${rsChipBg};border:1px solid ${rsChipColor}33;font-weight:700;font-size:11.5px;">
              ${rsChipDot}${esc(rsChipText)}
            </span>
          </td>
          <td class="col-center">
            <span class="radar-ifr-val is-oversold" title="Estocástico Lento (8, 3, 3) · Sobrevenda ≤ ${osLvl}">
              ${hasStoch ? formatNumberPt(stochVal, 1) : '—'}
            </span>
          </td>
          <td class="col-center" title="${esc(maTooltip)}">
            <span class="radar-oversold-level-tag" style="color:${maBadgeColor};font-weight:700;">${esc(maBadgeText)}</span>
            ${sma20 !== null && sma200 !== null ? `<div style="font-size:10px;opacity:0.78;margin-top:2px;">${formatNumberPt(sma20, 2)} / ${formatNumberPt(sma200, 2)}</div>` : ''}
          </td>
          <td class="col-center" title="${esc(atrTooltip)}">
            <span class="radar-oversold-level-tag font-numeric" style="display:inline-flex;align-items:center;white-space:nowrap;padding:3px 9px;border-radius:999px;color:${atrColor};background:${atrBg};border:1px solid ${atrColor}33;font-weight:700;font-size:11.5px;">
              ${atrDot}${esc(atrRegime || '—')}
            </span>
            ${atrSub ? `<div style="font-size:10px;opacity:0.8;margin-top:2px;white-space:nowrap;">${esc(atrSub)}</div>` : ''}
          </td>
          <td class="col-center" style="font-size: 12px; font-weight: 600; color: ${keltnerColor};" title="${esc(keltnerTooltip)}">
            ${esc(keltnerLabel)}
          </td>
          <td class="col-center">
            <span class="radar-liquidity-pill" title="${esc(liqTooltip)}">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>
              ${esc(liqBadgeText)}
            </span>
          </td>
          <td class="col-center">
            <span class="radar-trades-count-pill font-numeric" title="${esc(tradesTooltip)}">
              ${esc(tradesDisplay)}
            </span>
          </td>
          <td class="col-center">
            <span class="radar-status-pill is-oversold" title="⚡ SOBREVENDA (Estocástico ≤ ${osLvl})">
              ⚡ SOBREVENDA
            </span>
          </td>
          <td class="col-actions">
            <div class="radar-row-actions">
              <button type="button" class="radar-btn-paper-trading" onclick="window.openRadarTradePlan('${esc(sym)}', 'VOLATILITY_TRADING')" title="Planejar trade na tela Novo Trade">
                + Planejar Trade
              </button>
              <button type="button" class="radar-btn-view-chart" onclick="window.openRadarTickerChart('${esc(sym)}', 'VOLATILITY_TRADING')" title="Ver gráfico com Estocástico (8), SMA 20/200 e Keltner (20)">
                Ver gráfico <span aria-hidden="true">→</span>
              </button>
              <button type="button" class="radar-btn-select ${isSelected ? 'selected' : ''}" onclick="window.toggleRadarRowSelection('${esc(sym)}')">
                ${isSelected ? '✓ Selecionado' : '+ Selecionar'}
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    return `
      <div class="radar-table-wrap">
        <table class="radar-table radar-volatility-table" aria-label="Oportunidades de Volatilidade (Estocástico 8, SMA 20/200 e Keltner 20)">
          <thead>
            <tr>
              <th>ATIVO</th>
              <th class="col-center">MERCADO</th>
              <th>PREÇO ATUAL</th>
              <th class="col-center" title="Força Relativa (3M) — critério obrigatório: > 80">FORÇA RELATIVA</th>
              <th class="col-center">ESTOCÁSTICO (8)</th>
              <th class="col-center">MÉDIAS (20 / 200)</th>
              <th class="col-center" title="Volatilidade ATR (21): Baixa (< 3%), Normal (3%–6%) ou Elevada (> 6%)">VOLATILIDADE (ATR 21)</th>
              <th class="col-center">KELTNER (20)</th>
              <th class="col-center">LIQUIDEZ</th>
              <th class="col-center" title="Número de negócios realizados pelo ativo no dia">NEGÓCIOS (DIA)</th>
              <th class="col-center">STATUS DA OPORTUNIDADE</th>
              <th class="col-actions">AÇÕES</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderTableRows(filteredItems) {
    if (state.loading && !state.loaded) {
      return `
        <div class="radar-empty-state">
          <div class="radar-empty-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>
            </svg>
          </div>
          <h3>Consolidando oportunidades pelos motores do sistema...</h3>
          <p>Avaliando Força Relativa (3M), Ciclo de Mercado, Estrutura da SMA 200 e gatilhos confirmados no Diário.</p>
        </div>
      `;
    }

    const activeCycle = getActiveMarketCycle();
    const regimeMode = resolveRegimeVisualMode(activeCycle);
    // Comunicação visual unificada: apenas o visual do regime vigente aparece como protagonista
    if (regimeMode === 'WAIT') {
      return renderWaitCard(activeCycle);
    }
    if (regimeMode === 'DEFENSE') {
      return renderDefenseCard(activeCycle);
    }

    const oppStripHtml = renderOpportunityRegimeStrip(activeCycle);
    if (!filteredItems.length) {
      return `
        ${oppStripHtml}
        <div class="radar-empty-state">
          <div class="radar-empty-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="5"/>
            </svg>
          </div>
          <h3>Nenhuma oportunidade pronta para entrada no momento</h3>
          <p>Nenhum ativo atende simultaneamente a todos os critérios obrigatórios e aos filtros selecionados. O método exige paciência até que o contexto e o gatilho estejam confirmados.</p>
        </div>
      `;
    }

    const rowsHtml = filteredItems.map((item) => {
      const sym = item.symbol;
      const marketLower = String(item.market || 'IBOV').toLowerCase();
      const tierClass = item.rsTier === 'leader' ? 'tier-leader' : '';
      const isSelected = root.OpportunityRadarModel.isSelected(state.selectedTickers, sym);

      const liqMetrics = item.liquidity?.metrics;
      const liqVolCompact = liqMetrics?.averageDailyVolumeCompact;
      const liqBadgeText = liqVolCompact ? `${liqVolCompact}/dia` : (item.liquidity?.badge?.shortText || '✓ Adequada');
      const liqTooltip = item.liquidity?.reason || 'Liquidez comprovada nos últimos 21 pregões (Hard Gate).';
      const tradesCount = resolveDailyTradesCount(item);
      const tradesDisplay = tradesCount !== null ? tradesCount.toLocaleString('pt-BR') : '—';
      const tradesTooltip = tradesCount !== null
        ? `${tradesDisplay} negócios realizados pelo ativo no dia`
        : 'Número de negócios do dia não informado';

      return `
        <tr data-ticker="${esc(sym)}">
          <td>
            <div class="radar-asset-cell" onclick="window.openRadarTickerChart('${esc(sym)}')" style="cursor: pointer;" title="Abrir gráfico diário de ${esc(sym)}">
              ${renderAssetLogo(sym)}
              <div class="radar-asset-info">
                <div class="radar-asset-title-row">
                  <span class="radar-asset-symbol">${esc(sym)}</span>
                  ${renderRadarEarningsBadge(item)}
                </div>
                <span class="radar-asset-name">${esc(item.name)}</span>
              </div>
            </div>
          </td>
          <td class="col-center">
            <span class="radar-grade-badge grade-${esc(String(item.grade || 'B').toLowerCase())}" title="${esc(item.rubricSummary || ('Grade ' + (item.grade || 'B')))}">
              ${esc(item.grade || 'B')}
            </span>
          </td>
          <td class="col-center">
            <span class="radar-price-val font-numeric">${formatCurrency(item.price || item.lastPrice || item.entry)}</span>
          </td>
          <td class="col-center">
            <span class="radar-indicator-val font-numeric" style="color: #10b981; font-weight: 600;">${item.sma7 != null ? formatCurrency(item.sma7) : '—'}</span>
          </td>
          <td class="col-center">
            <span class="radar-indicator-val font-numeric" style="color: #ef4444; font-weight: 600;">${item.sma200 != null ? formatCurrency(item.sma200) : '—'}</span>
          </td>
          <td class="col-center">
            <span class="radar-green-pill font-numeric" title="${esc(item.stochStatus || 'Oscilador Oficial')}">
              ${item.stochK != null ? '%K: ' + Number(item.stochK).toFixed(1) : (item.ifr2 != null ? Number(item.ifr2).toFixed(1) : '—')}
            </span>
          </td>
          <td class="col-center">
            <span class="radar-green-pill" title="Inclinação da SMA 200: ${esc(item.sma200SlopeLabel || 'Ascendente')} (Δ5p: ${item.sma200Slope != null ? (item.sma200Slope > 0 ? '+' : '') + Number(item.sma200Slope).toFixed(2) : '+0.00'}) • Preço ${esc(item.priceVsSma200 || 'Acima')} da SMA 200 e ${esc(item.priceVsSma7 || 'Acima')} da SMA 20">
              ↗ ${esc(item.sma200SlopeLabel || 'Ascendente')}
            </span>
          </td>
          <td class="col-center">
            <span class="radar-market-badge market-${esc(marketLower)}">${esc(item.market)}</span>
          </td>
          <td class="col-center">
            <div class="radar-rs-cell ${tierClass}">
              <span class="radar-rs-score">${esc(item.rsScore)}</span>
              <span class="radar-rs-label">${esc(item.rsLabel)}</span>
            </div>
          </td>
          <td class="col-center">
            <span class="radar-green-pill" title="${esc(MARKET_CYCLE_DEFINITION)}">${esc(item.marketCycle)}</span>
          </td>
          <td class="col-center">
            <span class="radar-liquidity-pill" title="${esc(liqTooltip)}">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>
              ${esc(liqBadgeText)}
            </span>
          </td>
          <td class="col-center">
            <span class="radar-trades-count-pill font-numeric" title="${esc(tradesTooltip)}">
              ${esc(tradesDisplay)}
            </span>
          </td>
          <td>
            <div class="radar-trigger-cell">
              ${renderCandleIcon(item.triggerId)}
              <span>${esc(item.triggerName)}</span>
            </div>
          </td>
          <td>
            ${renderRadarHistoricalStatsCell(item, sym)}
          </td>
          <td>
            <span class="radar-price-val">${formatCurrency(item.entry)}</span>
          </td>
          <td>
            <div class="radar-stop-cell">
              <span class="radar-price-val">${formatCurrency(item.stop)}</span>
              <span class="radar-stop-pct">(-${formatNumberPt(item.stopPct, 1)}%)</span>
            </div>
          </td>
          <td class="col-center">
            <span class="radar-rr-val">${formatNumberPt(item.rr, 1)}</span>
          </td>
          <td class="col-center">
            <span class="radar-status-pill" title="${esc(item.approvalReason || item.reason || 'Ativo pronto para entrada')}">↗ Pronto</span>
          </td>
          <td class="col-actions">
            <div class="radar-row-actions">
              <button type="button" class="radar-btn-paper-trading" onclick="window.openAddToPaperTradingModal('${esc(sym)}')">
                + Paper Trading
              </button>
              <button type="button" class="radar-btn-view-chart" onclick="window.openRadarTickerChart('${esc(sym)}')">
                Ver gráfico <span aria-hidden="true">→</span>
              </button>
              <button type="button" class="radar-btn-select ${isSelected ? 'selected' : ''}" onclick="window.toggleRadarRowSelection('${esc(sym)}')">
                ${isSelected ? '✓ Selecionado' : '+ Selecionar'}
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    return `
      ${oppStripHtml}
      <div class="radar-table-wrap">
        <table class="radar-table" aria-label="Ativos prontos para entrada">
          <thead>
            <tr>
              <th>ATIVO</th>
              <th class="col-center">GRADE</th>
              <th class="col-center">PREÇO</th>
              <th class="col-center" title="Média Móvel Simples de 20 períodos">SMA 20</th>
              <th class="col-center" title="Média Móvel Simples de 200 períodos">SMA 200</th>
              <th class="col-center" title="Estocástico Lento (8 períodos)">ESTOCÁSTICO (8)</th>
              <th class="col-center" title="Inclinação estrutural da SMA 200 comparada a 5 pregões anteriores">ESTRUTURA (SMA 200)</th>
              <th class="col-center">MERCADO</th>
              <th class="col-center">RS (3M)</th>
              <th class="col-center" title="${esc(MARKET_CYCLE_DEFINITION)}">CICLO DE MERCADO</th>
              <th class="col-center">LIQUIDEZ</th>
              <th class="col-center" title="Número de negócios realizados pelo ativo no dia">NEGÓCIOS (DIA)</th>
              <th>GATILHO</th>
              <th title="Estatística histórica pré-calculada para este ativo + gatilho no ciclo de mercado positivo">HISTÓRICO (SETUP)</th>
              <th>ENTRADA PLANEJADA</th>
              <th>STOP INICIAL</th>
              <th class="col-center">R:R</th>
              <th class="col-center">SITUAÇÃO</th>
              <th class="col-actions">AÇÕES</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    `;
  }

  // =========================================================================
  // "MINHA SELEÇÃO" SECTION (TOP VISIBLE BAR, CHIPS & PROFIT CSV EXPORT)
  // =========================================================================

  function renderMinhaSelecaoSection() {
    const tickers = state.selectedTickers || [];
    const count = tickers.length;
    const enriched = root.OpportunityRadarModel.enrichSelectedItems(tickers, state.items, state.fallbackCatalog);

    if (count === 0) {
      return `
        <section class="radar-selection-bar is-empty" id="radarSelectionBar" aria-label="Minha seleção para o próximo pregão">
          <div class="radar-sel-bar-main">
            <div class="radar-sel-bar-title-wrap">
              <div class="radar-sel-target-badge" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <circle cx="12" cy="12" r="9"/>
                  <circle cx="12" cy="12" r="4"/>
                  <path d="M15.5 8.5L19 5"/>
                </svg>
              </div>
              <div class="radar-sel-bar-label">
                <div class="radar-sel-bar-title-row">
                  <strong>Ativos selecionados <span class="radar-sel-count-pill empty">(0)</span></strong>
                </div>
                <span class="radar-sel-empty-text">Nenhum ativo selecionado. Clique em <strong>+ Selecionar</strong> em qualquer oportunidade na tabela abaixo.</span>
              </div>
            </div>
            <div class="radar-sel-bar-actions">
              <button type="button" class="radar-btn-sel-export disabled" disabled title="Selecione ao menos um ativo na tabela para exportar">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Exportar CSV (Profit)
              </button>
            </div>
          </div>
        </section>
      `;
    }

    const chipsHtml = enriched.map((item) => {
      const sym = item.symbol;
      const changeVal = item.change1dPct;
      const changeClass = Number(changeVal) >= 0 ? 'positive' : 'negative';
      const changeFormatted = Number.isFinite(Number(changeVal)) ? formatSignedPercent(changeVal) : '';

      return `
        <div class="radar-sel-chip" data-ticker="${esc(sym)}">
          <span class="radar-sel-chip-sym" onclick="window.openRadarTickerChart('${esc(sym)}')" title="Abrir gráfico diário de ${esc(sym)}">${esc(sym)}</span>
          ${renderRadarEarningsBadge(item, { compact: true })}
          <span class="radar-sel-chip-price">${formatCurrency(item.price)}</span>
          ${changeFormatted ? `<span class="radar-sel-chip-change ${changeClass}">${esc(changeFormatted)}</span>` : ''}
          <button type="button" class="radar-sel-chip-remove" onclick="window.removeRadarSelectionTicker('${esc(sym)}')" title="Remover ${esc(sym)} da seleção" aria-label="Remover ${esc(sym)}">✕</button>
        </div>
      `;
    }).join('');

    const cardsHtml = enriched.map((item) => {
      const sym = item.symbol;
      const changeVal = item.change1dPct;
      const changeClass = Number(changeVal) >= 0 ? 'positive' : 'negative';
      const changeFormatted = Number.isFinite(Number(changeVal)) ? formatSignedPercent(changeVal) : '';

      return `
        <div class="radar-sel-card" data-ticker="${esc(sym)}">
          <div class="radar-sel-card-logo" onclick="window.openRadarTickerChart('${esc(sym)}')" style="cursor: pointer;" title="Abrir gráfico diário de ${esc(sym)}">
            ${renderAssetLogo(sym)}
          </div>
          <div class="radar-sel-card-content">
            <div class="radar-sel-card-top">
              <div class="radar-sel-card-sym-group">
                <strong class="radar-sel-card-symbol" onclick="window.openRadarTickerChart('${esc(sym)}')" title="Ver gráfico de ${esc(sym)}">${esc(sym)}</strong>
                ${renderRadarEarningsBadge(item, { compact: true })}
              </div>
              <button type="button" class="radar-sel-card-remove" onclick="window.removeRadarSelectionTicker('${esc(sym)}')" title="Remover ${esc(sym)} da seleção" aria-label="Remover ${esc(sym)}">✕</button>
            </div>
            <div class="radar-sel-card-name">${esc(item.name || sym)}</div>
            <div class="radar-sel-card-price-row">
              <span class="radar-sel-card-price">${formatCurrency(item.price)}</span>
              ${changeFormatted ? `<span class="radar-sel-card-change ${changeClass}">${esc(changeFormatted)}</span>` : ''}
            </div>
            <div class="radar-sel-card-sector">${esc(item.sector || 'Ações B3')}</div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <section class="radar-selection-bar has-items" id="radarSelectionBar" aria-label="Minha seleção para o próximo pregão">
        <div class="radar-sel-bar-main">
          <div class="radar-sel-bar-title-wrap">
            <div class="radar-sel-target-badge active" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                <polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
            </div>
            <div class="radar-sel-bar-label">
              <div class="radar-sel-bar-title-row">
                <strong>Ativos selecionados <span class="radar-sel-count-pill active" id="radarSelCountPill">(${count})</span></strong>
                <span class="radar-sel-hint">Prontos para exportar ao Profit Chart</span>
              </div>
            </div>
          </div>

          <div class="radar-sel-bar-actions">
            <button type="button" class="radar-btn-sel-toggle-expand" onclick="window.toggleRadarSelectionDetails()" title="Expandir ou recolher detalhes dos ativos">
              <span>${state.selectionExpanded ? 'Recolher detalhes ▲' : 'Ver detalhes ▼'}</span>
            </button>
            <button type="button" class="radar-btn-sel-clear" onclick="window.clearRadarSelectionWithConfirm()" title="Limpar todos os ativos selecionados">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              Limpar seleção
            </button>
            <button type="button" class="radar-btn-sel-export active" onclick="window.exportRadarSelectionProfitCsv()" title="Exportar arquivo CSV com os ativos selecionados para o Profit Chart">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Exportar CSV (Profit)
            </button>
          </div>
        </div>

        <div class="radar-sel-chips-row" id="radarSelChipsRow">
          ${chipsHtml}
        </div>

        ${state.selectionExpanded ? `
          <div class="radar-sel-details-panel">
            <div class="radar-selection-cards-wrap">
              ${cardsHtml}
            </div>
            <div class="radar-selection-disclaimer">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
              </svg>
              <span>O arquivo CSV será gerado apenas com os tickers selecionados, no formato compatível com a importação de listas do Profit Chart.</span>
            </div>
          </div>
        ` : ''}
      </section>
    `;
  }

  // =========================================================================
  // ACTIONS & INTERACTIONS
  // =========================================================================

  function toggleRadarRowSelection(symbol) {
    const sym = root.OpportunityRadarModel.normalizeTicker(symbol);
    if (!sym) return;

    state.selectedTickers = root.OpportunityRadarModel.toggleSelection(state.selectedTickers, sym);
    saveSelectionToStorage(state.selectedTickers);

    // Salva fallback se disponível
    const found = state.items.find((i) => i.symbol === sym);
    if (found) {
      state.fallbackCatalog[sym] = {
        name: found.name,
        price: found.lastPrice || found.entry,
        change1dPct: found.change1dPct,
        sector: found.sector,
        market: found.market
      };
    }

    updateRowSelectionButtonsOnly();
    updateSelectionUiOnly();
  }

  function removeRadarSelectionTicker(symbol) {
    const sym = root.OpportunityRadarModel.normalizeTicker(symbol);
    if (!sym) return;

    state.selectedTickers = root.OpportunityRadarModel.removeSelection(state.selectedTickers, sym);
    saveSelectionToStorage(state.selectedTickers);

    updateRowSelectionButtonsOnly();
    updateSelectionUiOnly();
  }

  function clearRadarSelectionWithConfirm() {
    const count = state.selectedTickers.length;
    if (count === 0) return;

    const confirmed = window.confirm(`Deseja realmente limpar todos os ${count} ativo(s) da sua seleção?`);
    if (!confirmed) return;

    state.selectedTickers = [];
    saveSelectionToStorage(state.selectedTickers);

    updateRowSelectionButtonsOnly();
    updateSelectionUiOnly();

    if (typeof root.showToast === 'function') {
      root.showToast('Seleção de ativos esvaziada.', 'info');
    }
  }

  function exportRadarSelectionProfitCsv() {
    const count = state.selectedTickers.length;
    if (count === 0) {
      if (typeof root.showToast === 'function') {
        root.showToast('Nenhum ativo selecionado para exportação.', 'warn');
      } else {
        alert('Nenhum ativo selecionado para exportação.');
      }
      return;
    }

    const result = root.OpportunityRadarModel.generateProfitChartCsv(state.selectedTickers, new Date());
    if (!result.success) {
      if (typeof root.showToast === 'function') {
        root.showToast(result.error, 'error');
      } else {
        alert(result.error);
      }
      return;
    }

    try {
      const blob = new Blob([result.csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', result.filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      if (typeof root.showToast === 'function') {
        root.showToast(`Exportação concluída! ${result.count} ativo(s) prontos para o Profit Chart.`, 'success');
      }
    } catch (err) {
      console.error('[Radar de Oportunidades] Falha no download do CSV:', err);
      if (typeof root.showToast === 'function') {
        root.showToast('Erro ao baixar o arquivo CSV.', 'error');
      }
    }
  }

  /**
   * Navega diretamente para a tela Gráficos existente carregando o ticker selecionado no gráfico Diário.
   */

  root.selectRadarStrategy = function (strategyType) {
    const strat = String(strategyType || 'TREND_FOLLOWING').toUpperCase();
    state.strategy = strat;
    const isVol = strat === 'VOLATILITY_TRADING';
    if (root.StrategyWorkspaceModel && typeof root.StrategyWorkspaceModel.setActiveStrategy === 'function') {
      root.StrategyWorkspaceModel.setActiveStrategy(isVol ? 'volatility_trading' : 'trend_following');
    }
    renderOpportunityRadarDom();
  };

  root.openRadarTradePlan = function (symbol, strategy) {
    const sym = String(symbol || '').trim().toUpperCase();
    const strat = strategy || state.strategy || 'TREND_FOLLOWING';

    if (typeof root.go === 'function') {
      root.go('newtrade');
    }

    setTimeout(() => {
      if (typeof root.selectTradeStrategy === 'function') {
        root.selectTradeStrategy(strat);
      }
      const assetEl = document.getElementById('tradeAsset');
      if (assetEl) {
        assetEl.value = sym;
        assetEl.dispatchEvent(new Event('input', { bubbles: true }));
        assetEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (typeof root.applyTradeContext === 'function') {
        root.applyTradeContext({
          symbol: sym,
          strategyType: strat,
          source: 'opportunityradar'
        });
      }
    }, 120);
  };

  function openRadarTickerChart(symbol, strategy, initialView) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym) return;

    const strat = strategy || state.strategy || 'TREND_FOLLOWING';
    root.__chartReturnSource = 'opportunityradar';
    root.__radarLastViewedTicker = sym;
    root.__pendingChartsTicker = sym;
    root.__pendingChartStrategy = strat;
    root.__pendingChartView = initialView === 'price-action' ? 'price-action' : 'context';
    root.__pendingChartIndicatorIfr2 = false;
    root.__pendingChartIndicatorSma7 = false;
    root.__pendingChartVolatilityProfile = false;
    if (typeof root.go === 'function') {
      root.go('charts', sym);
    } else if (typeof root.loadTickerChart === 'function') {
      root.loadTickerChart(sym);
    }
  }

  // =========================================================================
  // DOM UPDATES (TARGETED TO PRESERVE FOCUS & FILTERS)
  // =========================================================================

  function updateRowSelectionButtonsOnly() {
    const rows = document.querySelectorAll('#radarTableRegion tr[data-ticker]');
    rows.forEach((row) => {
      const sym = row.getAttribute('data-ticker');
      const btn = row.querySelector('.radar-btn-select');
      if (btn) {
        const isSel = root.OpportunityRadarModel.isSelected(state.selectedTickers, sym);
        btn.classList.toggle('selected', isSel);
        btn.textContent = isSel ? '✓ Selecionado' : '+ Selecionar';
      }
    });
  }

  function updateSelectionUiOnly() {
    const container = document.getElementById('radarSelectionContainer');
    if (container) {
      container.innerHTML = renderMinhaSelecaoSection();
      initRenderedLogos(container);
    }
  }

  function updateTableAndCounterOnly() {
    const isVol = state.strategy === 'VOLATILITY_TRADING';
    const activeCycle = getActiveMarketCycle();

    const pillContainer = document.getElementById('radarHeaderCycleContainer');
    if (pillContainer) {
      pillContainer.innerHTML = renderHeaderCyclePill();
    }



    const cycleReqItem = document.getElementById('radarCycleRequirementItem');
    if (cycleReqItem) {
      const mode = resolveRegimeVisualMode(activeCycle);
      const isDef = mode === 'DEFENSE';
      const isWait = mode === 'WAIT';
      cycleReqItem.classList.toggle('is-gate-blocked', isDef || isWait);
      const iconEl = cycleReqItem.querySelector('.radar-check-icon');
      const stateEl = cycleReqItem.querySelector('.radar-criteria-state');
      if (iconEl) {
        iconEl.innerHTML = isDef
          ? '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#dc2626"/><path d="M6.8 6.8l6.4 6.4M13.2 6.8l-6.4 6.4" stroke="white" stroke-width="2.1" stroke-linecap="round"/></svg>'
          : isWait
            ? '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#d99a18"/><path d="M10 6v4.5M10 13.8h.01" stroke="white" stroke-width="2.2" stroke-linecap="round"/></svg>'
            : '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#159967"/><path d="M6 10.2L8.7 13 14 7.5" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      }
      if (stateEl) {
        stateEl.className = 'radar-criteria-state ' + (isDef ? 'is-defense' : isWait ? 'is-blocked' : 'is-ok');
        stateEl.textContent = isDef ? 'Bloqueado (Defesa)' : isWait ? 'Modo Espera' : 'Autorizado';
      }
    }

    if (isVol) {
      const filteredVol = getFilteredVolatilityItems();
      const countEl = document.getElementById('radarReadyCountBadge');
      if (countEl) {
        countEl.textContent = String(filteredVol.filter(i => i.statusCode === 'OVERSOLD').length);
      }
      const tableRegion = document.getElementById('radarTableRegion');
      if (tableRegion) {
        tableRegion.innerHTML = renderVolatilityTable(filteredVol);
        initRenderedLogos(tableRegion);
      }
      return;
    }

    const filteredItems = getFilteredItems();

    const countEl = document.getElementById('radarReadyCountBadge');
    if (countEl) {
      countEl.textContent = activeCycle.isDefensive ? '0' : String(filteredItems.length);
    }

    const descEl = document.getElementById('radarReadyDesc');
    if (descEl) {
      descEl.textContent = activeCycle.isDefensive
        ? 'Mercado em modo defesa. Preservar capital e aguardar o alinhamento do ciclo.'
        : 'Ativos que atendem a todos os critérios do seu método e possuem gatilho de entrada confirmado.';
    }

    const mainCard = document.querySelector('.radar-main-card');
    if (mainCard) {
      mainCard.classList.toggle('is-defensive', Boolean(activeCycle.isDefensive));
    }

    const tableRegion = document.getElementById('radarTableRegion');
    if (tableRegion) {
      tableRegion.innerHTML = renderTableRows(filteredItems);
      initRenderedLogos(tableRegion);
    }
  }

  // =========================================================================
  // MAIN SCREEN DOM SHELL
  // =========================================================================

  function renderOpportunityRadarDom() {
    const container = document.getElementById('opportunityRadarRoot');
    if (!container) return;

    const activeCycle = getActiveMarketCycle();
    const updatedLabel = formatUpdatedAt(state.updatedAt, state.dataAsOf);

    // MODO UNIFICADO DE ANÁLISE TÉCNICA (SMA 7 + SMA 200 + Estocástico Lento 8)
    const filteredItems = getFilteredItems();
    const options = getFilterOptions();

    const gradeLabels = {
      'A': 'Grade A (Alta Qualidade)',
      'B': 'Grade B (Bom Edge)',
      'C': 'Grade C (Edge Pequeno)',
      'D': 'Grade D (Sem Edge)'
    };
    const availableGrades = options.grades && options.grades.length > 0 ? options.grades : ['A', 'B', 'C', 'D'];

    const gradeOptionsHtml = availableGrades.map((g) => {
      const selected = state.filters.grade === g ? 'selected' : '';
      const label = gradeLabels[g] || `Grade ${g}`;
      return `<option value="${esc(g)}" ${selected}>${esc(label)}</option>`;
    }).join('');

    const triggerOptionsHtml = options.triggers.map((trig) => {
      const selected = state.filters.trigger === trig.id ? 'selected' : '';
      return `<option value="${esc(trig.id)}" ${selected}>${esc(trig.name)}</option>`;
    }).join('');

    container.innerHTML = `
      <div class="radar-shell">
        <div class="radar-breadcrumb">
          Análise de Mercado <span>›</span> <strong>Radar de Oportunidades</strong>
        </div>

        <header class="radar-header">
          <div class="radar-header-left">
            <div class="radar-target-circle" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="9"/>
                <circle cx="12" cy="12" r="5"/>
                <circle cx="12" cy="12" r="1.5" fill="currentColor"/>
                <path d="M16 8l4.5-4.5M17 3.5h3.5V7"/>
              </svg>
            </div>
            <div class="radar-header-titles">
              <h1>Radar de Oportunidades</h1>
              <p>Leitura hierárquica no Diário: Estrutura (SMA 200) → Tracking (SMA 20) → Oscilação (Banda de Keltner). Estágios: Em observação · Condição identificada · Gatilho confirmado (não é recomendação automática).</p>
            </div>
          </div>

          <div class="radar-header-right">
            <div id="radarHeaderCycleContainer">
              ${renderHeaderCyclePill()}
            </div>

            <div class="radar-engine-badge">
              <div class="radar-engine-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="3"/>
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                </svg>
              </div>
              <div class="radar-engine-text">
                <strong>Método Ouro · Dois Cenários</strong>
                <span>SMA 200 (Estrutura) · SMA 20 (Tracking) · Keltner (Oscilação)</span>
              </div>
            </div>

            <div class="radar-updated-card">
              <div class="radar-updated-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
              </div>
              <div class="radar-updated-info">
                <small>Última atualização</small>
                <strong id="radarUpdatedValue">${esc(updatedLabel)}</strong>
              </div>
              <button type="button" id="radarRefreshBtn" class="radar-refresh-btn ${state.loading ? 'spinning' : ''}" title="Atualizar oportunidades" onclick="window.refreshOpportunityRadar()">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                  <path d="M3 3v5h5"/>
                  <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
                  <path d="M16 16h5v5"/>
                </svg>
              </button>
            </div>
          </div>
        </header>

        <section class="radar-filters-row" aria-label="Filtros do Radar de Oportunidades">
          <div class="radar-filter-card">
            <label for="radarFilterMarket">Mercado</label>
            <select id="radarFilterMarket">
              <option value="ALL" ${state.filters.market === 'ALL' ? 'selected' : ''}>Todos (IBOV, IFIX, BDRs)</option>
              <option value="IBOV" ${state.filters.market === 'IBOV' ? 'selected' : ''}>IBOV</option>
              <option value="IFIX" ${state.filters.market === 'IFIX' ? 'selected' : ''}>IFIX</option>
              <option value="BDRs" ${state.filters.market === 'BDRs' ? 'selected' : ''}>BDRs</option>
            </select>
          </div>

          <div class="radar-filter-card">
            <label for="radarFilterGrade">Grade</label>
            <select id="radarFilterGrade">
              <option value="ALL" ${state.filters.grade === 'ALL' ? 'selected' : ''}>Todos</option>
              ${gradeOptionsHtml}
            </select>
          </div>

          <div class="radar-filter-card">
            <label for="radarFilterTrigger">Gatilho</label>
            <select id="radarFilterTrigger">
              <option value="ALL" ${state.filters.trigger === 'ALL' ? 'selected' : ''}>Todos</option>
              ${triggerOptionsHtml}
            </select>
          </div>

          <div class="radar-filter-card">
            <label for="radarFilterPriceAction">Price Action</label>
            <select id="radarFilterPriceAction">
              <option value="ALL" ${state.filters.priceAction === 'ALL' ? 'selected' : ''}>Todos</option>
              <option value="EXCELENTE" ${state.filters.priceAction === 'EXCELENTE' ? 'selected' : ''}>Excelente (90–100)</option>
              <option value="FORTE" ${state.filters.priceAction === 'FORTE' ? 'selected' : ''}>Forte (75–89)</option>
              <option value="REGULAR" ${state.filters.priceAction === 'REGULAR' ? 'selected' : ''}>Regular (60–74)</option>
              <option value="FRACO" ${state.filters.priceAction === 'FRACO' ? 'selected' : ''}>Fraco (40–59)</option>
              <option value="DETERIORANDO" ${state.filters.priceAction === 'DETERIORANDO' ? 'selected' : ''}>Deteriorando (0–39)</option>
              <option value="DADOS_INSUFICIENTES" ${state.filters.priceAction === 'DADOS_INSUFICIENTES' ? 'selected' : ''}>Dados insuficientes</option>
            </select>
          </div>

          <div class="radar-filter-card">
            <label for="radarSortBy">Ordenação</label>
            <select id="radarSortBy">
              <option value="DEFAULT" ${state.filters.sortBy === 'DEFAULT' ? 'selected' : ''}>Padrão (Força Relativa)</option>
              <option value="PRICE_ACTION_DESC" ${state.filters.sortBy === 'PRICE_ACTION_DESC' ? 'selected' : ''}>Price Action (Maior nota)</option>
              <option value="PRICE_ACTION_ASC" ${state.filters.sortBy === 'PRICE_ACTION_ASC' ? 'selected' : ''}>Price Action (Menor nota)</option>
            </select>
          </div>

          <div class="radar-search-card">
            <div class="radar-search-input-wrap">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8"/>
                <line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input type="text" id="radarSearchInput" placeholder="Buscar por ticker ou nome..." value="${esc(state.filters.search)}" autocomplete="off" style="text-transform: uppercase;" />
            </div>
          </div>
        </section>

        <!-- Seção Persistente no Topo: Minha Seleção para Monitoramento e Exportação Profit Chart -->
        <div id="radarSelectionContainer">
          ${renderMinhaSelecaoSection()}
        </div>

        <!-- Tabela Principal de Ativos Prontos para Entrada -->
        <section class="radar-main-card ${activeCycle.isDefensive ? 'is-defensive' : ''}">
          <div class="radar-ready-banner">
            <div class="radar-ready-left">
              <span class="radar-ready-icon" aria-hidden="true">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="9"/>
                  <circle cx="12" cy="12" r="4"/>
                  <path d="M15.5 8.5L19 5"/>
                </svg>
              </span>
              <span class="radar-ready-title">Prontos para entrada</span>
              <span class="radar-ready-count" id="radarReadyCountBadge">${activeCycle.isDefensive ? '0' : filteredItems.length}</span>
            </div>
            <span class="radar-ready-desc" id="radarReadyDesc">${activeCycle.isDefensive ? 'Mercado em modo defesa. Preservar capital e aguardar o alinhamento do ciclo.' : 'Ativos que atendem a todos os critérios do seu método e possuem gatilho de entrada confirmado.'}</span>
          </div>

          <div id="radarTableRegion">
            ${renderTableRows(filteredItems)}
          </div>
        </section>

        <!-- Cards informativos inferiores -->
        <section class="radar-bottom-grid" aria-label="Informações e avisos operacionais">
          <div class="radar-info-card radar-requirements-card">
            <div class="radar-info-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="3"/>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
              </svg>
            </div>
            <div class="radar-info-body">
              <div class="radar-info-header">
                <div class="radar-req-head-row">
                  <h3>Requisitos Obrigatórios de Entrada</h3>
                  <span class="radar-req-order-pill">1º Mercado autoriza · 2º Setup</span>
                </div>
                <p class="radar-info-desc">O ativo deve atender a todos os critérios abaixo para ser considerado uma oportunidade.</p>
              </div>
              <ul class="radar-criteria-list">
                <li id="radarCycleRequirementItem" class="${activeCycle.isDefensive ? 'is-gate-blocked' : ''}" title="${esc(MARKET_CYCLE_DEFINITION)}">
                  <span class="radar-check-icon">${resolveRegimeVisualMode(activeCycle) === 'DEFENSE'
                    ? '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#dc2626"/><path d="M6.8 6.8l6.4 6.4M13.2 6.8l-6.4 6.4" stroke="white" stroke-width="2.1" stroke-linecap="round"/></svg>'
                    : resolveRegimeVisualMode(activeCycle) === 'WAIT'
                      ? '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#d99a18"/><path d="M10 6v4.5M10 13.8h.01" stroke="white" stroke-width="2.2" stroke-linecap="round"/></svg>'
                      : '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#159967"/><path d="M6 10.2L8.7 13 14 7.5" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
                  }</span>
                  <span>
                    Ciclo de Mercado Positivo: regime de alta e expansão no gráfico Diário (Market Regime Engine oficial)
                    ${(() => {
                      const activeMkt = String(state.filters?.market || '').toUpperCase();
                      const bdrConf = state.bdrInternationalConfirmation || state.marketCycles?.BDRs?.bdrInternationalConfirmation || null;
                      if (activeMkt !== 'BDRS' || !bdrConf) return '';
                      const bdrxInfo = bdrConf.bdrx ? `BDRX: ${bdrConf.bdrx.isPositive ? 'alta' : 'baixa'} (${bdrConf.bdrx.score ?? '—'})` : '';
                      const intlParts = Array.isArray(bdrConf.internationalIndices)
                        ? bdrConf.internationalIndices.map(idx => `${idx.name} (${idx.symbol}): ${idx.isPositive ? 'alta' : 'baixa'} (${idx.score ?? '—'})`)
                        : [];
                      const reasonParts = [bdrxInfo, ...intlParts].filter(Boolean).join(' · ');
                      const outcome = bdrConf.allowNewBuys
                        ? 'Confirmação internacional positiva.'
                        : 'Novas compras de BDRs bloqueadas enquanto S&P 500 / Nasdaq-100 não confirmarem alta.';
                      return `<small style="display:block;margin-top:3px;font-size:11.5px;opacity:0.86;line-height:1.35;">Motivo (BDRs): ${esc(reasonParts)} — ${esc(outcome)}</small>`;
                    })()}
                  </span>
                  <span class="radar-criteria-state ${resolveRegimeVisualMode(activeCycle) === 'DEFENSE' ? 'is-defense' : resolveRegimeVisualMode(activeCycle) === 'WAIT' ? 'is-blocked' : 'is-ok'}">${resolveRegimeVisualMode(activeCycle) === 'DEFENSE' ? 'Bloqueado (Defesa)' : resolveRegimeVisualMode(activeCycle) === 'WAIT' ? 'Modo Espera' : 'Autorizado'}</span>
                </li>
                <li>
                  <span class="radar-check-icon"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#51665d"/><path d="M6 10.2L8.7 13 14 7.5" stroke="white" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
                  <span>Força Relativa (3M) &gt; 80 (Ativos líderes em relação ao benchmark)</span>
                  <span class="radar-criteria-state is-neutral">Obrigatório</span>
                </li>
                <li>
                  <span class="radar-check-icon"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#51665d"/><path d="M6 10.2L8.7 13 14 7.5" stroke="white" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
                  <span>Estrutura SMA 200: Inclinação ascendente da SMA 200 (comparação vs. 5 pregões anteriores)</span>
                  <span class="radar-criteria-state is-neutral">Obrigatório</span>
                </li>
                <li>
                  <span class="radar-check-icon"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#51665d"/><path d="M6 10.2L8.7 13 14 7.5" stroke="white" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
                  <span>Negócios por dia &ge; 500 (Liquidez comprovada no Diário)</span>
                  <span class="radar-criteria-state is-neutral">Obrigatório</span>
                </li>
                <li>
                  <span class="radar-check-icon"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#51665d"/><path d="M6 10.2L8.7 13 14 7.5" stroke="white" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
                  <span>Gatilhos no Diário: Inside Bar, 123 Buy ou PFR de Compra</span>
                  <span class="radar-criteria-state is-neutral">Obrigatório</span>
                </li>
              </ul>
            </div>
          </div>

          <div class="radar-info-card">
            <div class="radar-info-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21.21 15.89A10 10 0 1 1 8 2.83"/>
                <path d="M22 12A10 10 0 0 0 12 2v10z"/>
              </svg>
            </div>
            <div class="radar-info-body">
              <h3>Mercados disponíveis</h3>
              <ul class="radar-markets-list">
                <li><span class="radar-market-badge market-ibov">IBOV</span> Ações do mercado brasileiro (B3)</li>
                <li><span class="radar-market-badge market-ifix">IFIX</span> Fundos de Investimento Imobiliário (FIIs)</li>
                <li><span class="radar-market-badge market-bdrs">BDRs</span> Ativos internacionais negociados na B3</li>
              </ul>
            </div>
          </div>

          <div class="radar-info-card radar-warn-card">
            <div class="radar-info-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 18h6"/>
                <path d="M10 22h4"/>
                <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>
              </svg>
            </div>
            <div class="radar-info-body">
              <h3>Importante</h3>
              <p class="radar-warn-text">
                Gatilho identificado no fechamento não significa entrada automática no próximo pregão.
                Sempre valide o preço de entrada, stop, risco e gestão da posição antes de operar.
              </p>
            </div>
          </div>
        </section>
      </div>
    `;

    bindFilterEvents();
    initRenderedLogos(container);
  }

  function bindFilterEvents() {
    const isVol = state.strategy === 'VOLATILITY_TRADING';

    if (isVol) {
      const marketEl = document.getElementById('radarFilterMarket');
      const conditionEl = document.getElementById('radarFilterCondition');
      const searchEl = document.getElementById('radarSearchInput');
    const priceActionEl = document.getElementById('radarFilterPriceAction');
    const sortByEl = document.getElementById('radarSortBy');
    if (priceActionEl) {
      priceActionEl.addEventListener('change', (e) => {
        state.filters.priceAction = e.target.value || 'ALL';
        updateTableAndCounterOnly();
      });
    }
    if (sortByEl) {
      sortByEl.addEventListener('change', (e) => {
        state.filters.sortBy = e.target.value || 'DEFAULT';
        updateTableAndCounterOnly();
      });
    }

      if (marketEl) {
        marketEl.addEventListener('change', (e) => {
          state.volatilityFilters.market = e.target.value || 'ALL';
          updateTableAndCounterOnly();
        });
      }
      if (conditionEl) {
        conditionEl.addEventListener('change', (e) => {
          state.volatilityFilters.condition = e.target.value || 'ALL';
          updateTableAndCounterOnly();
        });
      }
      if (searchEl) {
        searchEl.addEventListener('input', (e) => {
          e.target.value = (e.target.value || '').toUpperCase();
          state.volatilityFilters.search = e.target.value;
          updateTableAndCounterOnly();
        });
      }
      return;
    }

    const marketEl = document.getElementById('radarFilterMarket');
    const gradeEl = document.getElementById('radarFilterGrade');
    const triggerEl = document.getElementById('radarFilterTrigger');
    const searchEl = document.getElementById('radarSearchInput');

    if (marketEl) {
      marketEl.addEventListener('change', (e) => {
        state.filters.market = e.target.value || 'ALL';
        updateTableAndCounterOnly();
      });
    }
    if (gradeEl) {
      gradeEl.addEventListener('change', (e) => {
        state.filters.grade = e.target.value || 'ALL';
        updateTableAndCounterOnly();
      });
    }
    if (triggerEl) {
      triggerEl.addEventListener('change', (e) => {
        state.filters.trigger = e.target.value || 'ALL';
        updateTableAndCounterOnly();
      });
    }
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        e.target.value = (e.target.value || '').toUpperCase();
        state.filters.search = e.target.value;
        updateTableAndCounterOnly();
      });
    }
  };

  // =========================================================================
  // PUBLIC API & EXTERNAL BRIDGE
  // =========================================================================

  function renderOpportunityRadar() {
    initSelection();
    if (root.StrategyWorkspaceModel && typeof root.StrategyWorkspaceModel.getActiveStrategy === 'function') {
      const activeStrat = root.StrategyWorkspaceModel.getActiveStrategy();
      if (activeStrat) {
        state.strategy = String(activeStrat).toLowerCase().includes('volatility') ? 'VOLATILITY_TRADING' : 'TREND_FOLLOWING';
      }
    }
    renderOpportunityRadarDom();
    if (!state.loaded && !state.loading) {
      fetchRadarData(false);
    }
  }

  function refreshOpportunityRadar() {
    fetchRadarData(true);
  }

  // Bridge global para que todas as outras telas (Emerging Leaders, Fundamentos,
  // Relative Strength, Market Scans, Gráficos) adicionem ativos diretamente à Minha Seleção
  root.addToWatchlist = async function (symbol, context = {}) {
    const sym = root.OpportunityRadarModel
      ? root.OpportunityRadarModel.normalizeTicker(symbol)
      : String(symbol || '').trim().toUpperCase();
    if (!sym) return;

    const prev = loadSelectionFromStorage();
    const next = root.OpportunityRadarModel
      ? root.OpportunityRadarModel.addSelection(prev, sym)
      : (prev.includes(sym) ? prev : [...prev, sym]);

    saveSelectionToStorage(next);
    state.selectedTickers = next;

    if (context && (context.name || context.price || context.sector)) {
      state.fallbackCatalog[sym] = {
        name: context.name,
        price: context.price,
        change1dPct: context.change1dPct ?? context.changePct,
        sector: context.sector,
        market: context.market
      };
    }

    updateRowSelectionButtonsOnly();
    updateSelectionUiOnly();

    if (typeof root.showToast === 'function') {
      root.showToast(`${sym} adicionado à Minha Seleção no Radar de Oportunidades.`, 'success');
    }
  };

  root.toggleRadarSelectionDetails = function () {
    state.selectionExpanded = !state.selectionExpanded;
    updateSelectionUiOnly();
  };

  root.highlightRadarTickerRow = function (symbol) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym) return;
    const row = document.querySelector(`#radarTableRegion tr[data-ticker="${sym}"]`);
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row.classList.remove('radar-row-highlight');
      void row.offsetWidth; // trigger reflow
      row.classList.add('radar-row-highlight');
      setTimeout(() => {
        row.classList.remove('radar-row-highlight');
      }, 2500);
    }
  };

  root.getRadarSelectedTickers = function () {
    return state.selectedTickers || loadSelectionFromStorage();
  };

  root.openAddToPaperTradingModal = function (symbol) {
    const sym = String(symbol || '').trim().toUpperCase();
    const item = state.items.find(x => x.symbol === sym);
    if (!item) {
      if (typeof root.showToast === 'function') root.showToast('Oportunidade não encontrada no Radar.');
      return;
    }

    const existing = document.getElementById('paperPendingModal');
    if (existing) existing.remove();

    const equity = typeof root.getOperationalEquity === 'function' ? root.getOperationalEquity() : (root.OPERATIONAL_EQUITY || 100000);
    let riskPct = 0.002;
    if (root.TradingRubrics && typeof root.TradingRubrics.normalizePolicy === 'function' && root.riskPolicyState) {
      const pol = root.TradingRubrics.normalizePolicy(root.riskPolicyState);
      const gradeObj = (pol.grades || []).find(g => g.grade === (item.grade || 'A'));
      if (gradeObj && Number(gradeObj.riskPct) > 0) riskPct = Number(gradeObj.riskPct);
    }

    const suggestedQty = root.PaperTradingPendingModel
      ? root.PaperTradingPendingModel.calculatePendingQuantity({
          equity,
          riskPct,
          entry: item.entry,
          stop: item.stop,
          lot: 100
        })
      : Math.max(100, Math.floor((equity * riskPct) / (Math.abs(item.entry - item.stop) || 1) / 100) * 100);

    const initialQty = suggestedQty > 0 ? suggestedQty : 100;
    const initialRisk = Math.abs(item.entry - item.stop) * initialQty;
    const initialRiskPct = equity > 0 ? (initialRisk / equity) * 100 : 0;

    const overlay = document.createElement('div');
    overlay.id = 'paperPendingModal';
    overlay.className = 'paper-pending-modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'paperPendingModalTitle');

    overlay.innerHTML = `
      <div class="paper-pending-modal-card" onclick="event.stopPropagation()">
        <header class="paper-pending-modal-header">
          <div class="paper-pending-asset-brand">
            <div class="paper-pending-logo-wrap">
              ${renderAssetLogo(sym)}
            </div>
            <div class="paper-pending-asset-titles">
              <h2 id="paperPendingModalTitle">${esc(sym)}</h2>
              <p>${esc(item.name || sym)} · ${esc(item.market || 'B3')}</p>
            </div>
          </div>
          <button type="button" class="paper-pending-modal-close" onclick="window.closeAddToPaperTradingModal()" aria-label="Fechar">×</button>
        </header>

        <div style="margin-top: 14px; display: flex; align-items: center; gap: 8px;">
          <span class="paper-pending-trigger-badge">
            Gatilho: ${esc(item.triggerName || item.triggerId || 'Gatilho Técnico')}
          </span>
          <span class="radar-grade-badge grade-${esc(String(item.grade || 'B').toLowerCase())}">
            Grade ${esc(item.grade || 'B')}
          </span>
        </div>

        <div class="paper-pending-callout">
          <span class="paper-pending-callout-icon">⏱</span>
          <div>
            <strong>Aguardando execução no pregão</strong>
            <p>A posição será adicionada ao Paper Trading em modo pendente. No fechamento diário, o sistema avaliará se a máxima atingiu o preço planejado sem violar o stop.</p>
          </div>
        </div>

        <form id="paperPendingForm" onsubmit="window.submitAddToPaperTradingModal(event, '${esc(sym)}')">
          <div class="paper-pending-form-grid">
            <div class="paper-pending-field">
              <label for="paperPendingEntry">Preço de Entrada (R$)</label>
              <input type="number" id="paperPendingEntry" step="0.01" min="0.01" value="${Number(item.entry).toFixed(2)}" required oninput="window.recalculatePendingModalRisk()" />
            </div>

            <div class="paper-pending-field">
              <label for="paperPendingStop">Stop Inicial (R$)</label>
              <input type="number" id="paperPendingStop" step="0.01" min="0.01" value="${Number(item.stop).toFixed(2)}" required oninput="window.recalculatePendingModalRisk()" />
            </div>

            <div class="paper-pending-field">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <label for="paperPendingQty">Quantidade (ações)</label>
                <div style="display: flex; gap: 4px;">
                  <button type="button" class="paper-pending-stepper-btn" onclick="window.adjustPendingModalQty(-100)" title="Diminuir 100 ações">-100</button>
                  <button type="button" class="paper-pending-stepper-btn" onclick="window.adjustPendingModalQty(100)" title="Aumentar 100 ações">+100</button>
                </div>
              </div>
              <input type="number" id="paperPendingQty" step="1" min="1" value="${initialQty}" required oninput="window.recalculatePendingModalRisk()" />
            </div>

            <div class="paper-pending-field">
              <label for="paperPendingValidity">Validade da ordem</label>
              <select id="paperPendingValidity">
                <option value="1" selected>1 pregão (fechamento de hoje)</option>
                <option value="2">2 pregões</option>
                <option value="3">3 pregões</option>
              </select>
            </div>

            <div class="paper-pending-risk-summary" id="paperPendingRiskSummary">
              <span>Distância Stop: <strong id="paperPendingDistVal">R$ ${(Math.abs(item.entry - item.stop)).toFixed(2)}</strong></span>
              <span>Risco Estimado: <strong id="paperPendingRiskVal">R$ ${initialRisk.toFixed(2)} (${initialRiskPct.toFixed(2)}%)</strong></span>
            </div>

            <div class="paper-pending-field full-width">
              <label for="paperPendingNotes">Observações / Tese (opcional)</label>
              <textarea id="paperPendingNotes" rows="2" placeholder="Ex: Gatilho confirmado com volume no gráfico diário...">${esc(item.notes || '')}</textarea>
            </div>
          </div>

          <div class="paper-pending-modal-actions">
            <button type="button" class="paper-pending-btn-cancel" onclick="window.closeAddToPaperTradingModal()">Cancelar</button>
            <button type="submit" class="paper-pending-btn-submit" id="paperPendingSubmitBtn">
              + Adicionar ao Paper Trading
            </button>
          </div>
        </form>
      </div>
    `;

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) window.closeAddToPaperTradingModal();
    });

    document.body.appendChild(overlay);
    setTimeout(() => {
      document.getElementById('paperPendingQty')?.focus();
    }, 50);
  };

  root.recalculatePendingModalRisk = function () {
    const entryEl = document.getElementById('paperPendingEntry');
    const stopEl = document.getElementById('paperPendingStop');
    const qtyEl = document.getElementById('paperPendingQty');
    const distVal = document.getElementById('paperPendingDistVal');
    const riskVal = document.getElementById('paperPendingRiskVal');
    if (!entryEl || !stopEl || !qtyEl || !distVal || !riskVal) return;

    const entry = Number(entryEl.value) || 0;
    const stop = Number(stopEl.value) || 0;
    const qty = Number(qtyEl.value) || 0;
    const equity = typeof root.getOperationalEquity === 'function' ? root.getOperationalEquity() : (root.OPERATIONAL_EQUITY || 100000);

    const dist = Math.abs(entry - stop);
    const risk = dist * qty;
    const riskPct = equity > 0 ? (risk / equity) * 100 : 0;

    distVal.textContent = 'R$ ' + dist.toFixed(2);
    riskVal.textContent = `R$ ${risk.toFixed(2)} (${riskPct.toFixed(2)}%)`;
  };

  root.closeAddToPaperTradingModal = function () {
    const el = document.getElementById('paperPendingModal');
    if (el) el.remove();
  };

  root.submitAddToPaperTradingModal = async function (event, symbol) {
    if (event && event.preventDefault) event.preventDefault();
    const sym = String(symbol || '').trim().toUpperCase();
    const item = state.items.find(x => x.symbol === sym);
    if (!item) return;

    const entryEl = document.getElementById('paperPendingEntry');
    const stopEl = document.getElementById('paperPendingStop');
    const qtyEl = document.getElementById('paperPendingQty');
    const valEl = document.getElementById('paperPendingValidity');
    const notesEl = document.getElementById('paperPendingNotes');
    const submitBtn = document.getElementById('paperPendingSubmitBtn');

    const entry = Number(entryEl?.value) || 0;
    const stop = Number(stopEl?.value) || 0;
    const qty = Number(qtyEl?.value) || 0;
    const validitySessions = Number(valEl?.value) || 1;
    const notes = String(notesEl?.value || '').trim();

    if (entry <= 0 || stop <= 0 || qty <= 0) {
      if (typeof root.showToast === 'function') root.showToast('Preencha entrada, stop e quantidade válidos.');
      return;
    }

    if (stop >= entry) {
      if (typeof root.showToast === 'function') root.showToast('Para compra, o stop deve estar abaixo da entrada.');
      return;
    }

    if (!root.healthyTrendApi?.isAuthenticated()) {
      if (typeof root.showToast === 'function') root.showToast('Entre no workspace para salvar ordens no Paper Trading.');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Salvando…';
    }

    try {
      const payload = {
        ticker: sym,
        name: item.name || sym,
        market: item.market || 'Ações',
        direction: 'long',
        setup: item.triggerName || item.triggerId || 'Setup Técnico',
        setupTrigger: item.triggerId || '123_COMPRA',
        entryPrice: entry,
        stopPrice: stop,
        plannedQuantity: qty,
        grade: item.grade || 'A',
        rubricScore: item.rubricScore || 85,
        rsScore: item.rsScore || 80,
        notes,
        validitySessions,
        mode: 'paper'
      };

      await root.healthyTrendApi.request('/api/trades/pending', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      root.closeAddToPaperTradingModal();
      if (typeof root.showToast === 'function') {
        root.showToast(`Ordem de ${sym} adicionada ao Paper Trading (Aguardando execução).`);
      }

      if (typeof root.syncOperationalFromDatabase === 'function') {
        await root.syncOperationalFromDatabase();
      }

      if (typeof root.go === 'function') {
        root.go('positions');
      }
    } catch (err) {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = '+ Adicionar ao Paper Trading';
      }
      if (typeof root.showToast === 'function') {
        root.showToast(err.message || 'Erro ao adicionar ordem ao Paper Trading.');
      }
    }
  };

  root.adjustPendingModalQty = function (delta) {
    const qtyEl = document.getElementById('paperPendingQty');
    if (!qtyEl) return;
    const current = Number(qtyEl.value) || 0;
    const next = Math.max(1, current + delta);
    qtyEl.value = next;
    root.recalculatePendingModalRisk();
  };

  root.renderOpportunityRadar = renderOpportunityRadar;
  root.refreshOpportunityRadar = refreshOpportunityRadar;
  root.openRadarTickerChart = openRadarTickerChart;
  root.toggleRadarPriceActionSort = toggleRadarPriceActionSort;
  root.toggleRadarRowSelection = toggleRadarRowSelection;
  root.removeRadarSelectionTicker = removeRadarSelectionTicker;
  root.clearRadarSelectionWithConfirm = clearRadarSelectionWithConfirm;
  root.exportRadarSelectionProfitCsv = exportRadarSelectionProfitCsv;
  root.openAddToPaperTradingModal = root.openAddToPaperTradingModal;
  root.closeAddToPaperTradingModal = root.closeAddToPaperTradingModal;
  root.submitAddToPaperTradingModal = root.submitAddToPaperTradingModal;
  root.recalculatePendingModalRisk = root.recalculatePendingModalRisk;
  root.adjustPendingModalQty = root.adjustPendingModalQty;
  root.openMarketCycleFromRadar = openMarketCycleFromRadar;


  if (typeof window !== 'undefined') {
    window.addEventListener('healthyTrend:strategyChanged', (e) => {
      const newStrat = e.detail?.strategy;
      if (newStrat) {
        const stratCode = String(newStrat).toUpperCase().includes('VOL') ? 'VOLATILITY_TRADING' : 'TREND_FOLLOWING';
        if (state.strategy !== stratCode) {
          state.strategy = stratCode;
          renderOpportunityRadarDom();
        }
      }
    });
  }

})(typeof globalThis !== 'undefined' ? globalThis : this);
