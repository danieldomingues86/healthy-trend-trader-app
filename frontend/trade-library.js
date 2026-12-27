/**
 * Ninja Swing Trade — Biblioteca de Trades (Arquivo Visual Inteligente)
 *
 * - Fonte unificada: operações registradas (synchronizedTrades + visualSnapshots)
 *   e evidências avulsas do Diário do Trader (JournalV2Model)
 * - Busca rápida com debounce, filtros combinados, ordenação por dados reais e
 *   agrupamento recolhível por mês/ano
 * - Miniaturas otimizadas em cache client-side + IntersectionObserver lazy loading +
 *   carregamento progressivo por lote (preservando 100% dos arquivos originais)
 * - Reutilização direta e exclusiva do TradeAnalysisWorkspace compartilhado
 */
(function (root) {
  'use strict';

  const hostEl = typeof document !== 'undefined' ? document.getElementById('tradelibrary') : null;
  if (!hostEl) return;

  const VIEW_MODE_KEY = 'ninja-trade-library-view-mode-v1';
  const PAGE_SIZE = 24;
  const MAX_CONCURRENT_THUMBS = 4;
  const THUMB_MAX_WIDTH = 520;
  const THUMB_MAX_HEIGHT = 294;
  const SEARCH_DEBOUNCE_MS = 200;

  const ICONS = {
    search: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    grid: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    calendar: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    camera: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
    layers: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    eye: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    chevron: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
    refresh: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
    clear: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    alert: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
  };

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function loadViewMode() {
    try {
      const saved = sessionStorage.getItem(VIEW_MODE_KEY);
      if (saved === 'grouped' || saved === 'grid') return saved;
    } catch (_) {}
    return 'grid';
  }

  function saveViewMode(mode) {
    try { sessionStorage.setItem(VIEW_MODE_KEY, mode); } catch (_) {}
  }

  // Cache em memória de miniaturas otimizadas (attachmentId -> dataUrl/objectUrl)
  // Nunca altera nem substitui os arquivos originais no servidor.
  const thumbnailCache = new Map();
  const thumbnailErrorCache = new Set();
  const inFlightThumbnails = new Map();
  let activeFetches = 0;
  const fetchQueue = [];
  let intersectionObserver = null;

  const state = {
    filters: {
      query: '',
      market: '',
      asset: '',
      period: 'all',
      customStart: '',
      customEnd: '',
      strategy: '',
      trigger: '',
      outcome: '',
      visualType: 'has_photo'
    },
    userChangedVisualFilter: false,
    sortBy: 'recent',
    viewMode: loadViewMode(), // 'grid' | 'grouped'
    collapsedGroups: new Set(),
    visibleLimit: PAGE_SIZE,
    loading: false,
    loadError: null,
    searchDebounceTimer: null,
    allItems: [],
    filteredItems: []
  };

  function getModel() {
    return root.TradeLibraryModel || null;
  }

  function moneyBr(value) {
    if (value == null || !Number.isFinite(Number(value))) return '—';
    const n = Number(value);
    const sign = n < 0 ? '-' : (n > 0 ? '+' : '');
    return `${sign}R$ ${Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function formatR(value) {
    if (value == null || !Number.isFinite(Number(value))) return null;
    const n = Number(value);
    return `${n > 0 ? '+' : ''}${n.toFixed(1).replace('.', ',')}R`;
  }

  function formatDateBr(iso) {
    if (!iso) return '—';
    const parts = String(iso).slice(0, 10).split('-');
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function readJournalRecords() {
    try {
      const storage = root.healthyTrendWorkspace?.storage;
      return root.JournalV2Model?.load ? (root.JournalV2Model.load(storage, []).records || []) : [];
    } catch (_) {
      return [];
    }
  }

  function readTrades() {
    if (Array.isArray(root.synchronizedTrades)) return root.synchronizedTrades;
    return [];
  }

  function readOperationalPositions() {
    const open = Array.isArray(root.operationalState?.positions) ? root.operationalState.positions : [];
    const closed = Array.isArray(root.operationalState?.closedPositions) ? root.operationalState.closedPositions : [];
    return open.concat(closed);
  }

  function refreshDataset() {
    const M = getModel();
    if (!M) {
      state.allItems = [];
      state.filteredItems = [];
      return;
    }
    const trades = readTrades();
    const journalRecords = readJournalRecords();
    const operationalPositions = readOperationalPositions();
    const analyzeTrade = root.TradeAnatomyModel && typeof root.TradeAnatomyModel.analyzeTrade === 'function'
      ? root.TradeAnatomyModel.analyzeTrade
      : null;
    const resolveBenchmark = root.TradeBenchmarkConfig && typeof root.TradeBenchmarkConfig.resolveBenchmark === 'function'
      ? root.TradeBenchmarkConfig.resolveBenchmark
      : null;

    state.allItems = M.buildLibraryItems({
      trades,
      journalRecords,
      operationalPositions,
      analyzeTrade,
      resolveBenchmark,
      instrumentCatalog: root.HealthyTrendInstruments || null
    });
    // Por padrão, exibe primeiro as operações com fotografia para que a biblioteca visual
    // abra repleta de registros reais; se o acervo ainda não tiver nenhuma foto, exibe todas.
    if (!state.userChangedVisualFilter) {
      const hasAnyPhoto = state.allItems.some(i => i.photoCount > 0);
      state.filters.visualType = hasAnyPhoto ? 'has_photo' : '';
    }
    state.filteredItems = M.filterAndSortItems(state.allItems, state.filters, state.sortBy, new Date());
  }

  /**
   * Converte um Blob original de alta resolução em uma miniatura leve (client-side)
   * para manter a grade rápida mesmo com centenas de operações.
   * Nunca modifica o arquivo original no backend.
   */
  async function createOptimizedThumbnailUrl(blob) {
    if (!blob) return null;
    const rawUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Imagem inválida'));
        el.src = rawUrl;
      });
      const nw = img.naturalWidth || 0;
      const nh = img.naturalHeight || 0;
      if (nw <= 0 || nh <= 0 || (nw <= THUMB_MAX_WIDTH && nh <= THUMB_MAX_HEIGHT)) {
        return rawUrl;
      }
      const scale = Math.min(THUMB_MAX_WIDTH / nw, THUMB_MAX_HEIGHT / nh);
      const tw = Math.max(1, Math.round(nw * scale));
      const th = Math.max(1, Math.round(nh * scale));
      const canvas = document.createElement('canvas');
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0D1015';
      ctx.fillRect(0, 0, tw, th);
      ctx.drawImage(img, 0, 0, tw, th);
      const thumbDataUrl = canvas.toDataURL('image/jpeg', 0.84);
      URL.revokeObjectURL(rawUrl);
      return thumbDataUrl;
    } catch (_) {
      return rawUrl;
    }
  }

  function processThumbQueue() {
    while (activeFetches < MAX_CONCURRENT_THUMBS && fetchQueue.length > 0) {
      const job = fetchQueue.shift();
      if (!job) break;
      activeFetches += 1;
      job()
        .catch(() => {})
        .finally(() => {
          activeFetches -= 1;
          processThumbQueue();
        });
    }
  }

  function requestThumbnail(attachmentId) {
    if (!attachmentId) return Promise.resolve(null);
    if (thumbnailCache.has(attachmentId)) {
      return Promise.resolve(thumbnailCache.get(attachmentId));
    }
    if (inFlightThumbnails.has(attachmentId)) {
      return inFlightThumbnails.get(attachmentId);
    }

    const promise = new Promise((resolve, reject) => {
      fetchQueue.push(async () => {
        try {
          if (!root.healthyTrendApi || typeof root.healthyTrendApi.requestBlob !== 'function') {
            throw new Error('Cliente de anexos indisponível.');
          }
          const blob = await root.healthyTrendApi.requestBlob(`/api/journal-attachments/${encodeURIComponent(attachmentId)}/content`);
          const url = await createOptimizedThumbnailUrl(blob);
          thumbnailErrorCache.delete(attachmentId);
          thumbnailCache.set(attachmentId, url);
          resolve(url);
        } catch (err) {
          thumbnailErrorCache.add(attachmentId);
          reject(err);
        } finally {
          inFlightThumbnails.delete(attachmentId);
        }
      });
      processThumbQueue();
    });

    inFlightThumbnails.set(attachmentId, promise);
    return promise;
  }

  function hydrateSlotElement(stageEl) {
    if (!stageEl || !stageEl.isConnected) return;
    const attachmentId = stageEl.dataset.tlAttachmentId;
    if (!attachmentId) return;
    if (stageEl.dataset.tlLoaded === 'true') return;

    if (thumbnailCache.has(attachmentId)) {
      const cachedUrl = thumbnailCache.get(attachmentId);
      renderLoadedThumb(stageEl, cachedUrl, stageEl.dataset.tlAlt || 'Fotografia da operação');
      return;
    }

    stageEl.dataset.tlLoading = 'true';
    requestThumbnail(attachmentId)
      .then(url => {
        if (!stageEl.isConnected || stageEl.dataset.tlAttachmentId !== attachmentId) return;
        renderLoadedThumb(stageEl, url, stageEl.dataset.tlAlt || 'Fotografia da operação');
      })
      .catch(() => {
        if (!stageEl.isConnected || stageEl.dataset.tlAttachmentId !== attachmentId) return;
        renderFailedThumb(stageEl, attachmentId);
      });
  }

  function renderLoadedThumb(stageEl, src, alt) {
    stageEl.dataset.tlLoaded = 'true';
    stageEl.dataset.tlLoading = 'false';
    stageEl.classList.remove('is-loading', 'is-error');
    stageEl.classList.add('is-ready');
    stageEl.innerHTML = `<img class="tl-thumb-img" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" />`;
  }

  function renderFailedThumb(stageEl, attachmentId) {
    stageEl.dataset.tlLoaded = 'false';
    stageEl.dataset.tlLoading = 'false';
    stageEl.classList.remove('is-loading', 'is-ready');
    stageEl.classList.add('is-error');
    stageEl.innerHTML = `<div class="tl-thumb-error">
      ${ICONS.alert}
      <span>Fotografia indisponível</span>
      <button type="button" class="tl-thumb-retry" data-tl-retry-att="${esc(attachmentId)}">${ICONS.refresh} Tentar novamente</button>
    </div>`;
  }

  function setupLazyObserver() {
    if (intersectionObserver) {
      intersectionObserver.disconnect();
      intersectionObserver = null;
    }
    const stages = hostEl.querySelectorAll('.tl-card-media[data-tl-attachment-id]');
    if (!stages.length) return;

    if (typeof IntersectionObserver !== 'function') {
      stages.forEach(hydrateSlotElement);
      return;
    }

    intersectionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        intersectionObserver.unobserve(entry.target);
        hydrateSlotElement(entry.target);
      });
    }, { rootMargin: '220px 0px' });

    stages.forEach(el => {
      const attId = el.dataset.tlAttachmentId;
      if (attId && thumbnailCache.has(attId)) {
        hydrateSlotElement(el);
      } else {
        intersectionObserver.observe(el);
      }
    });
  }

  function toWorkspaceItem(libraryItem) {
    if (!libraryItem) return null;
    if (libraryItem.analyzed && libraryItem.analyzed.trade) {
      return libraryItem.analyzed;
    }
    if (libraryItem.sourceType === 'trade' && root.TradeAnatomyModel && typeof root.TradeAnatomyModel.analyzeTrade === 'function') {
      return root.TradeAnatomyModel.analyzeTrade(libraryItem.trade);
    }
    // Item compatível (operação em aberto ou registro do Diário) para o mesmo TradeAnalysisWorkspace
    const opened = libraryItem.openedAt ? new Date(libraryItem.openedAt) : new Date(NaN);
    const closed = libraryItem.closedAt ? new Date(libraryItem.closedAt) : new Date(NaN);
    return {
      id: libraryItem.id,
      trade: libraryItem.trade,
      strategyType: libraryItem.strategyKey || 'TREND_FOLLOWING',
      symbol: libraryItem.symbol,
      market: libraryItem.market,
      direction: libraryItem.direction || 'long',
      setup: libraryItem.triggerLabel,
      setupTrigger: libraryItem.triggerKey || null,
      triggerLabel: libraryItem.triggerLabel,
      grade: libraryItem.grade,
      score: libraryItem.score,
      result: Number.isFinite(Number(libraryItem.result)) ? Number(libraryItem.result) : 0,
      r: libraryItem.r,
      initialRisk: 0,
      openedAt: opened,
      closedAt: closed,
      durationDays: null,
      atr: null,
      atrPct: null,
      assetContext: null,
      marketContext: null,
      relativeStrength: null,
      triggerQuality: null,
      fundamentals: null,
      responses: {}
    };
  }

  function openInWorkspace(itemId) {
    const workspace = root.TradeAnalysisWorkspace || root.TradeAnatomyWorkspace;
    if (!workspace || typeof workspace.openFromList !== 'function') {
      root.showToast?.('Trade Analysis Workspace indisponível no momento.');
      return;
    }
    const list = state.filteredItems.map(toWorkspaceItem).filter(Boolean);
    if (!list.length) return;
    workspace.openFromList({
      items: list,
      selectedId: itemId,
      listLabel: 'Biblioteca de Trades',
      itemTerm: 'Operação',
      mode: 'list'
    });
  }

  function renderCardHtml(item) {
    const rText = formatR(item.r);
    const hasMoney = item.isClosed && Number.isFinite(Number(item.result));
    const outcomeTone = item.outcome === 'win'
      ? 'is-win'
      : item.outcome === 'loss'
        ? 'is-loss'
        : 'is-neutral';

    const headerResultBadge = hasMoney
      ? `<span class="tl-result-badge ${outcomeTone}">${esc(rText || moneyBr(item.result))}</span>`
      : `<span class="tl-result-badge is-neutral">${item.sourceType === 'journal_evidence' ? 'Diário' : 'Em aberto'}</span>`;

    const primary = item.primaryPhoto;
    let mediaAttrs = '';
    let mediaClass = 'tl-card-media';
    let mediaInner = '';

    if (!primary) {
      mediaClass += ' is-empty';
      mediaInner = `<div class="tl-thumb-empty">
        ${ICONS.camera}
        <span>Sem fotografia disponível</span>
      </div>`;
    } else if (primary.src) {
      mediaClass += ' is-ready';
      mediaInner = `<img class="tl-thumb-img" src="${esc(primary.src)}" alt="${esc(primary.displayTitle || item.symbol)}" loading="lazy" decoding="async" />`;
    } else if (primary.attachmentId) {
      const cached = thumbnailCache.get(primary.attachmentId);
      mediaAttrs = `data-tl-attachment-id="${esc(primary.attachmentId)}" data-tl-alt="${esc(primary.displayTitle || item.symbol)}"`;
      if (cached) {
        mediaClass += ' is-ready';
        mediaAttrs += ' data-tl-loaded="true"';
        mediaInner = `<img class="tl-thumb-img" src="${esc(cached)}" alt="${esc(primary.displayTitle || item.symbol)}" loading="lazy" decoding="async" />`;
      } else if (thumbnailErrorCache.has(primary.attachmentId)) {
        mediaClass += ' is-error';
        mediaInner = `<div class="tl-thumb-error">
          ${ICONS.alert}
          <span>Fotografia indisponível</span>
          <button type="button" class="tl-thumb-retry" data-tl-retry-att="${esc(primary.attachmentId)}">${ICONS.refresh} Tentar novamente</button>
        </div>`;
      } else {
        mediaClass += ' is-loading';
        mediaInner = '<div class="tl-thumb-skeleton" aria-hidden="true"></div>';
      }
    }

    const visualBadgeClass = item.hasAssetPhoto && item.hasBenchmarkPhoto
      ? 'is-dual'
      : item.photoCount > 0
        ? 'is-single'
        : 'is-none';

    const secondaryLine = item.companyName && item.companyName.toUpperCase() !== item.symbol
      ? item.companyName
      : item.market;

    const moneyLine = hasMoney
      ? `<span class="tl-card-money ${outcomeTone}">${esc(moneyBr(item.result))}</span>`
      : `<span class="tl-card-money is-neutral">${esc(item.timeframe || 'Diário')}</span>`;

    return `<article class="tl-card" data-tl-open="${esc(item.id)}" tabindex="0" role="button" aria-label="Abrir Raio-X de ${esc(item.symbol)}">
      <header class="tl-card-head">
        <div class="tl-card-ticker">
          <strong>${esc(item.symbol)}</strong>
          ${item.grade ? `<span class="tl-grade-pill grade-${esc(String(item.grade).toLowerCase())}">${esc(item.grade)}</span>` : ''}
          <small title="${esc(secondaryLine)}">${esc(secondaryLine)}</small>
        </div>
        ${headerResultBadge}
      </header>

      <div class="${mediaClass}" ${mediaAttrs}>
        ${mediaInner}
        <span class="tl-media-hover-cta" aria-hidden="true">${ICONS.eye} Abrir Raio-X</span>
      </div>

      <div class="tl-card-body">
        <div class="tl-card-meta-row">
          <span class="tl-card-date">${esc(formatDateBr(item.dateIso))}</span>
          ${moneyLine}
        </div>
        <div class="tl-card-setup-row" title="${esc(`${item.triggerLabel} · ${item.strategyLabel}`)}">
          <span>${esc(item.triggerLabel)}</span>
          <i aria-hidden="true">·</i>
          <span>${esc(item.strategyLabel)}</span>
        </div>
      </div>

      <footer class="tl-card-foot">
        <span class="tl-visual-badge ${visualBadgeClass}">
          ${item.hasAssetPhoto && item.hasBenchmarkPhoto ? ICONS.layers : ICONS.camera}
          <span>${esc(item.visualBadge)}</span>
        </span>
        <div class="tl-card-foot-actions">
          ${item.sourceType === 'journal_evidence' && item.journalRecordId ? `<button type="button" class="tl-journal-btn" data-tl-journal="${esc(item.journalRecordId)}" title="Abrir registro no Diário">Diário</button>` : ''}
          <button type="button" class="tl-xray-btn" data-tl-xray="${esc(item.id)}">
            ${ICONS.eye}<span>Raio-X</span>
          </button>
        </div>
      </footer>
    </article>`;
  }

  function renderLoadingSkeletons() {
    const cards = Array.from({ length: 8 }, () => `
      <div class="tl-card tl-card-skeleton" aria-hidden="true">
        <div class="tl-skel-head"><span class="tl-skel-bar w-40"></span><span class="tl-skel-bar w-20"></span></div>
        <div class="tl-card-media is-loading"><div class="tl-thumb-skeleton"></div></div>
        <div class="tl-card-body">
          <span class="tl-skel-bar w-60"></span>
          <span class="tl-skel-bar w-80"></span>
        </div>
      </div>
    `).join('');
    return `<div class="tl-grid" role="status" aria-label="Carregando Biblioteca de Trades">${cards}</div>`;
  }

  function renderGalleryContent() {
    const M = getModel();
    if (state.loading) {
      return renderLoadingSkeletons();
    }
    if (state.loadError) {
      return `<section class="tl-empty-state is-error" role="alert">
        <div class="tl-empty-ico">${ICONS.alert}</div>
        <h3>Não foi possível carregar a Biblioteca de Trades</h3>
        <p>${esc(state.loadError)}</p>
        <button type="button" class="tl-primary-btn" data-tl-action="reload">${ICONS.refresh} Tentar novamente</button>
      </section>`;
    }
    if (!state.allItems.length) {
      return `<section class="tl-empty-state">
        <div class="tl-empty-ico">${ICONS.camera}</div>
        <h3>Ainda não existem registros na biblioteca</h3>
        <p>Registre suas operações no Novo Trade com captura visual automática ou anexe evidências no Diário do Trader para construir seu arquivo histórico.</p>
        <div class="tl-empty-actions">
          <button type="button" class="tl-primary-btn" data-tl-action="newtrade">Registrar operação</button>
          <button type="button" class="tl-secondary-btn" data-tl-action="journal">Abrir Diário do Trader</button>
        </div>
      </section>`;
    }
    if (!state.filteredItems.length) {
      return `<section class="tl-empty-state">
        <div class="tl-empty-ico">${ICONS.search}</div>
        <h3>Nenhuma operação encontrada</h3>
        <p>Nenhum registro corresponde à combinação atual de busca e filtros selecionados.</p>
        <button type="button" class="tl-primary-btn" data-tl-action="clear-filters">${ICONS.clear} Limpar filtros</button>
      </section>`;
    }

    const total = state.filteredItems.length;
    const visibleItems = state.filteredItems.slice(0, state.visibleLimit);
    const remaining = Math.max(0, total - visibleItems.length);

    let bodyHtml = '';
    if (state.viewMode === 'grouped' && M) {
      const groups = M.groupItemsByMonth(visibleItems);
      bodyHtml = `<div class="tl-groups">
        ${groups.map(group => {
          const isCollapsed = state.collapsedGroups.has(group.key);
          const countLabel = `${group.count} ${group.count === 1 ? 'operação' : 'operações'}`;
          return `<section class="tl-group ${isCollapsed ? 'is-collapsed' : ''}" data-tl-group="${esc(group.key)}">
            <button type="button" class="tl-group-head" data-tl-toggle-group="${esc(group.key)}" aria-expanded="${!isCollapsed}">
              <div class="tl-group-title">
                <span class="tl-group-chevron">${ICONS.chevron}</span>
                <h2>${esc(group.label)}</h2>
                <span class="tl-group-count">${esc(countLabel)}</span>
              </div>
            </button>
            ${isCollapsed ? '' : `<div class="tl-grid">${group.items.map(renderCardHtml).join('')}</div>`}
          </section>`;
        }).join('')}
      </div>`;
    } else {
      bodyHtml = `<div class="tl-grid">${visibleItems.map(renderCardHtml).join('')}</div>`;
    }

    const loadMoreHtml = remaining > 0
      ? `<div class="tl-load-more">
          <button type="button" class="tl-secondary-btn" data-tl-action="load-more">
            Carregar mais operações (exibindo ${visibleItems.length} de ${total})
          </button>
        </div>`
      : '';

    return bodyHtml + loadMoreHtml;
  }

  function hasNonDefaultFilters(M) {
    if (!M) return false;
    const f = state.filters;
    const defaultVisual = state.allItems.some(i => i.photoCount > 0) ? 'has_photo' : '';
    return Boolean(
      f.query.trim() ||
      f.market ||
      f.asset ||
      (f.period && f.period !== 'all') ||
      f.customStart ||
      f.customEnd ||
      f.strategy ||
      f.trigger ||
      f.outcome ||
      (f.visualType !== defaultVisual)
    );
  }

  function renderGalleryOnly() {
    const container = hostEl.querySelector('#tlGalleryBody');
    const countEl = hostEl.querySelector('#tlResultsCounter');
    const clearBtn = hostEl.querySelector('[data-tl-action="clear-filters-bar"]');
    const M = getModel();
    if (!container) {
      render();
      return;
    }
    container.innerHTML = renderGalleryContent();
    if (countEl) {
      const totalAll = state.allItems.length;
      const totalFilt = state.filteredItems.length;
      countEl.textContent = totalFilt === totalAll
        ? `${totalFilt} ${totalFilt === 1 ? 'operação' : 'operações'}`
        : `${totalFilt} de ${totalAll} operações`;
    }
    if (clearBtn && M) {
      clearBtn.hidden = !hasNonDefaultFilters(M);
    }
    hostEl.querySelectorAll('[data-tl-quick-visual]').forEach(btn => {
      btn.classList.toggle('active', (btn.dataset.tlQuickVisual || '') === (state.filters.visualType || ''));
    });
    setupLazyObserver();
  }

  function render() {
    const M = getModel();
    if (!M) return;

    refreshDataset();
    const stats = M.computeSummaryStats(state.allItems);
    const options = M.extractFilterOptions(state.allItems);
    const filtersActive = hasNonDefaultFilters(M);
    const dualCount = state.allItems.filter(i => i.hasAssetPhoto && i.hasBenchmarkPhoto).length;
    const coverageStr = `${stats.coveragePct.toFixed(stats.coveragePct % 1 === 0 ? 0 : 1).replace('.', ',')}%`;
    const totalAll = state.allItems.length;
    const totalFilt = state.filteredItems.length;
    const resultsText = totalFilt === totalAll
      ? `${totalFilt} ${totalFilt === 1 ? 'operação' : 'operações'}`
      : `${totalFilt} de ${totalAll} operações`;

    const completenessSub = stats.totalOperations > 0
      ? `${stats.completeCount} completo${stats.completeCount === 1 ? '' : 's'} · ${stats.incompleteCount} incompleto${stats.incompleteCount === 1 ? '' : 's'}${stats.withoutPhotosCount ? ` · ${stats.withoutPhotosCount} sem foto` : ''}`
      : 'Sem registros avaliados';

    hostEl.innerHTML = `<div class="tl-shell">
      <header class="tl-header">
        <div class="tl-header-text">
          <span class="tl-eyebrow">ARQUIVO VISUAL INTELIGENTE</span>
          <h1>Biblioteca de Trades</h1>
          <p>Explore seu histórico visual, revisite suas operações e investigue os contextos das suas decisões.</p>
        </div>

        <div class="tl-header-controls">
          <div class="tl-view-switch" role="group" aria-label="Modo de visualização">
            <button type="button" class="tl-view-btn ${state.viewMode === 'grid' ? 'active' : ''}" data-tl-view="grid">
              ${ICONS.grid}<span>Grade contínua</span>
            </button>
            <button type="button" class="tl-view-btn ${state.viewMode === 'grouped' ? 'active' : ''}" data-tl-view="grouped">
              ${ICONS.calendar}<span>Agrupada por mês</span>
            </button>
          </div>
        </div>
      </header>

      <section class="tl-kpis" aria-label="Indicadores da Biblioteca de Trades">
        <article class="tl-kpi">
          <span class="tl-kpi-label">Total de operações</span>
          <strong class="tl-kpi-value">${stats.totalOperations}</strong>
          <small class="tl-kpi-sub">Registros indexados na biblioteca</small>
        </article>
        <article class="tl-kpi">
          <span class="tl-kpi-label">Registros visuais</span>
          <strong class="tl-kpi-value">${stats.totalPhotos}</strong>
          <small class="tl-kpi-sub">${stats.withPhotosCount} operação(ões) com fotografia</small>
        </article>
        <article class="tl-kpi">
          <span class="tl-kpi-label">Cobertura fotográfica</span>
          <strong class="tl-kpi-value is-accent">${coverageStr}</strong>
          <small class="tl-kpi-sub">${esc(completenessSub)}</small>
        </article>
      </section>

      <section class="tl-toolbar" aria-label="Busca, filtros e ordenação">
        <div class="tl-quick-pills" role="group" aria-label="Filtro rápido de registros visuais">
          <button type="button" class="tl-quick-pill ${state.filters.visualType === 'has_photo' ? 'active' : ''}" data-tl-quick-visual="has_photo">
            ${ICONS.camera}<span>Com fotografia</span><b>${stats.withPhotosCount}</b>
          </button>
          ${dualCount > 0 ? `<button type="button" class="tl-quick-pill ${state.filters.visualType === 'has_benchmark' ? 'active' : ''}" data-tl-quick-visual="has_benchmark">
            ${ICONS.layers}<span>Ativo + Benchmark</span><b>${dualCount}</b>
          </button>` : ''}
          <button type="button" class="tl-quick-pill ${state.filters.visualType === '' ? 'active' : ''}" data-tl-quick-visual="">
            <span>Todas as operações</span><b>${stats.totalOperations}</b>
          </button>
          ${stats.withoutPhotosCount > 0 ? `<button type="button" class="tl-quick-pill ${state.filters.visualType === 'none' ? 'active' : ''}" data-tl-quick-visual="none">
            <span>Sem fotografia</span><b>${stats.withoutPhotosCount}</b>
          </button>` : ''}
        </div>

        <div class="tl-toolbar-top">
          <label class="tl-search-wrap">
            <span class="tl-search-ico">${ICONS.search}</span>
            <input type="search" id="tlSearchInput" class="tl-search-input" value="${esc(state.filters.query)}" placeholder="Buscar por ativo, ticker ou operação..." autocomplete="off" />
          </label>

          <div class="tl-sort-wrap">
            <label for="tlSortSelect">Ordenar por</label>
            <select id="tlSortSelect" data-tl-sort>
              ${M.SORT_OPTIONS.map(opt => `<option value="${esc(opt.id)}" ${state.sortBy === opt.id ? 'selected' : ''}>${esc(opt.label)}</option>`).join('')}
            </select>
          </div>

          <div class="tl-results-meta">
            <span id="tlResultsCounter" class="tl-results-count">${esc(resultsText)}</span>
            <button type="button" class="tl-clear-btn" data-tl-action="clear-filters-bar" ${filtersActive ? '' : 'hidden'}>
              ${ICONS.clear}<span>Limpar filtros</span>
            </button>
          </div>
        </div>

        <div class="tl-filters-row">
          <label class="tl-filter-field">
            <span>Mercado</span>
            <select data-tl-filter="market">
              <option value="">Todos</option>
              ${options.markets.map(m => `<option value="${esc(m.value)}" ${state.filters.market === m.value ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
            </select>
          </label>

          <label class="tl-filter-field">
            <span>Ativo</span>
            <select data-tl-filter="asset">
              <option value="">Todos</option>
              ${options.assets.map(a => `<option value="${esc(a)}" ${state.filters.asset === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
            </select>
          </label>

          <label class="tl-filter-field">
            <span>Período</span>
            <select data-tl-filter="period">
              <option value="all" ${state.filters.period === 'all' ? 'selected' : ''}>Todo o histórico</option>
              <option value="30d" ${state.filters.period === '30d' ? 'selected' : ''}>Últimos 30 dias</option>
              <option value="90d" ${state.filters.period === '90d' ? 'selected' : ''}>Últimos 90 dias</option>
              <option value="12m" ${state.filters.period === '12m' ? 'selected' : ''}>Últimos 12 meses</option>
              <option value="custom" ${state.filters.period === 'custom' ? 'selected' : ''}>Intervalo personalizado</option>
            </select>
          </label>

          <label class="tl-filter-field">
            <span>Estratégia</span>
            <select data-tl-filter="strategy">
              <option value="">Todas</option>
              ${options.strategies.map(s => `<option value="${esc(s.value)}" ${state.filters.strategy === s.value ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
            </select>
          </label>

          <label class="tl-filter-field">
            <span>Gatilho</span>
            <select data-tl-filter="trigger">
              <option value="">Todos</option>
              ${options.triggers.map(t => `<option value="${esc(t.value)}" ${state.filters.trigger === t.value ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}
            </select>
          </label>

          <label class="tl-filter-field">
            <span>Resultado</span>
            <select data-tl-filter="outcome">
              <option value="">Todos</option>
              <option value="win" ${state.filters.outcome === 'win' ? 'selected' : ''}>Vencedores</option>
              <option value="loss" ${state.filters.outcome === 'loss' ? 'selected' : ''}>Perdedores</option>
              ${options.hasBreakeven ? `<option value="breakeven" ${state.filters.outcome === 'breakeven' ? 'selected' : ''}>Zerados</option>` : ''}
            </select>
          </label>

          <label class="tl-filter-field">
            <span>Registro visual</span>
            <select data-tl-filter="visualType">
              <option value="">Todos</option>
              <option value="has_photo" ${state.filters.visualType === 'has_photo' ? 'selected' : ''}>Com fotografia</option>
              <option value="has_asset" ${state.filters.visualType === 'has_asset' ? 'selected' : ''}>Com foto do ativo</option>
              <option value="has_benchmark" ${state.filters.visualType === 'has_benchmark' ? 'selected' : ''}>Com foto do benchmark</option>
              <option value="complete" ${state.filters.visualType === 'complete' ? 'selected' : ''}>Registro completo</option>
              <option value="incomplete" ${state.filters.visualType === 'incomplete' ? 'selected' : ''}>Registro incompleto</option>
              <option value="none" ${state.filters.visualType === 'none' ? 'selected' : ''}>Sem fotografia</option>
            </select>
          </label>
        </div>

        ${state.filters.period === 'custom' ? `
          <div class="tl-custom-dates">
            <label class="tl-filter-field">
              <span>Data inicial</span>
              <input type="date" data-tl-filter="customStart" value="${esc(state.filters.customStart)}" />
            </label>
            <label class="tl-filter-field">
              <span>Data final</span>
              <input type="date" data-tl-filter="customEnd" value="${esc(state.filters.customEnd)}" />
            </label>
          </div>
        ` : ''}
      </section>

      <div id="tlGalleryBody" class="tl-gallery-body">
        ${renderGalleryContent()}
      </div>
    </div>`;

    setupLazyObserver();
  }

  function clearAllFilters() {
    const M = getModel();
    state.filters = M ? { ...M.DEFAULT_FILTERS } : {
      query: '', market: '', asset: '', period: 'all', customStart: '', customEnd: '',
      strategy: '', trigger: '', outcome: '', visualType: ''
    };
    state.userChangedVisualFilter = true;
    state.visibleLimit = PAGE_SIZE;
    render();
  }

  // Event delegation (uma única ligação no host, preservando desempenho)
  hostEl.addEventListener('input', event => {
    const target = event.target;
    if (target && target.id === 'tlSearchInput') {
      state.filters.query = target.value;
      state.visibleLimit = PAGE_SIZE;
      if (state.searchDebounceTimer) clearTimeout(state.searchDebounceTimer);
      state.searchDebounceTimer = setTimeout(() => {
        state.searchDebounceTimer = null;
        const M = getModel();
        if (M) {
          state.filteredItems = M.filterAndSortItems(state.allItems, state.filters, state.sortBy, new Date());
          renderGalleryOnly();
        }
      }, SEARCH_DEBOUNCE_MS);
    }
  });

  hostEl.addEventListener('change', event => {
    const target = event.target;
    if (!target) return;

    if (target.hasAttribute('data-tl-sort')) {
      state.sortBy = target.value || 'recent';
      state.visibleLimit = PAGE_SIZE;
      const M = getModel();
      if (M) {
        state.filteredItems = M.filterAndSortItems(state.allItems, state.filters, state.sortBy, new Date());
        renderGalleryOnly();
      }
      return;
    }

    const filterKey = target.dataset.tlFilter;
    if (filterKey) {
      const prevPeriod = state.filters.period;
      state.filters[filterKey] = target.value;
      if (filterKey === 'visualType') state.userChangedVisualFilter = true;
      state.visibleLimit = PAGE_SIZE;
      if (filterKey === 'period' && target.value !== 'custom') {
        state.filters.customStart = '';
        state.filters.customEnd = '';
      }
      if (filterKey === 'period' && (target.value === 'custom' || prevPeriod === 'custom')) {
        render();
      } else {
        const M = getModel();
        if (M) {
          state.filteredItems = M.filterAndSortItems(state.allItems, state.filters, state.sortBy, new Date());
          renderGalleryOnly();
        }
      }
    }
  });

  hostEl.addEventListener('click', event => {
    const retryBtn = event.target.closest('[data-tl-retry-att]');
    if (retryBtn) {
      event.stopPropagation();
      const attId = retryBtn.dataset.tlRetryAtt;
      const stage = retryBtn.closest('.tl-card-media');
      thumbnailErrorCache.delete(attId);
      thumbnailCache.delete(attId);
      if (stage) {
        stage.classList.remove('is-error');
        stage.classList.add('is-loading');
        stage.innerHTML = '<div class="tl-thumb-skeleton" aria-hidden="true"></div>';
        hydrateSlotElement(stage);
      }
      return;
    }

    const journalBtn = event.target.closest('[data-tl-journal]');
    if (journalBtn) {
      event.stopPropagation();
      root.openJournalRecord?.(journalBtn.dataset.tlJournal);
      return;
    }

    const quickVisualBtn = event.target.closest('[data-tl-quick-visual]');
    if (quickVisualBtn) {
      const nextVal = quickVisualBtn.dataset.tlQuickVisual || '';
      state.filters.visualType = nextVal;
      state.userChangedVisualFilter = true;
      state.visibleLimit = PAGE_SIZE;
      const sel = hostEl.querySelector('select[data-tl-filter="visualType"]');
      if (sel) sel.value = nextVal;
      const M = getModel();
      if (M) {
        state.filteredItems = M.filterAndSortItems(state.allItems, state.filters, state.sortBy, new Date());
        renderGalleryOnly();
      }
      return;
    }

    const viewBtn = event.target.closest('[data-tl-view]');
    if (viewBtn) {
      const mode = viewBtn.dataset.tlView === 'grouped' ? 'grouped' : 'grid';
      if (state.viewMode !== mode) {
        state.viewMode = mode;
        saveViewMode(mode);
        render();
      }
      return;
    }

    const groupToggle = event.target.closest('[data-tl-toggle-group]');
    if (groupToggle) {
      const key = groupToggle.dataset.tlToggleGroup;
      if (state.collapsedGroups.has(key)) state.collapsedGroups.delete(key);
      else state.collapsedGroups.add(key);
      renderGalleryOnly();
      return;
    }

    const actionBtn = event.target.closest('[data-tl-action]');
    if (actionBtn) {
      const act = actionBtn.dataset.tlAction;
      if (act === 'clear-filters' || act === 'clear-filters-bar') {
        clearAllFilters();
      } else if (act === 'load-more') {
        state.visibleLimit += PAGE_SIZE;
        renderGalleryOnly();
      } else if (act === 'reload') {
        state.loadError = null;
        render();
      } else if (act === 'journal') {
        root.go?.('journal');
      } else if (act === 'newtrade') {
        root.go?.('newtrade');
      }
      return;
    }

    const xrayBtn = event.target.closest('[data-tl-xray]');
    if (xrayBtn) {
      event.stopPropagation();
      openInWorkspace(xrayBtn.dataset.tlXray);
      return;
    }

    const card = event.target.closest('.tl-card[data-tl-open]');
    if (card) {
      openInWorkspace(card.dataset.tlOpen);
    }
  });

  hostEl.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const card = event.target.closest('.tl-card[data-tl-open]');
    if (!card || event.target.closest('button')) return;
    event.preventDefault();
    openInWorkspace(card.dataset.tlOpen);
  });

  root.renderTradeLibrary = render;
  root.TradeLibrary = {
    render,
    clearAllFilters,
    openInWorkspace,
    getState: () => ({
      filters: { ...state.filters },
      sortBy: state.sortBy,
      viewMode: state.viewMode,
      totalAll: state.allItems.length,
      totalFiltered: state.filteredItems.length,
      visibleLimit: state.visibleLimit
    })
  };

  const prevGo = root.go;
  if (typeof prevGo === 'function') {
    root.go = function (id, ...rest) {
      prevGo(id, ...rest);
      if (id === 'tradelibrary') render();
    };
  }

  root.addEventListener('healthyTrend:workspaceLoaded', () => {
    if (hostEl.classList.contains('active')) render();
  });
  root.addEventListener('healthyTrend:tradesUpdated', () => {
    if (hostEl.classList.contains('active')) render();
  });
  root.addEventListener('healthyTrend:journalAnalysisRecorded', () => {
    if (hostEl.classList.contains('active')) render();
  });

  render();
})(typeof window !== 'undefined' ? window : globalThis);
