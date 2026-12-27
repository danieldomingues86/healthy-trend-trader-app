/**
 * EVENT PLAYBOOK — FRONTEND INTERFACE
 * Healthy Trend Trader — Centro de Inteligência e Memória Histórica do Mercado
 *
 * Conecta: Acontecimento → Interpretação → Reação do mercado → Evidência → Aprendizado.
 * Preserva integralmente cadastros, anexos, serviços (EventPlaybookModel) e integrações
 * com Central de Mercado e Storm Alert.
 */

(function (root) {
  'use strict';

  const Model = root.EventPlaybookModel;
  const MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB (mesmo limite do backend)

  const state = {
    events: [],
    selectedEventId: null,
    selectedCategory: 'Todos',
    filters: {
      search: '',
      period: '',
      category: 'Todos',
      impact: '',
      asset: ''
    },
    activeEvidencePhase: 'all',
    loading: false,
    loadError: '',
    mobileView: 'list', // 'list' | 'detail' em tablet/smartphone (<= 1023px)
    expandedBlocks: new Set(),
    uploadingEvidence: false,
    uploadError: '',
    lightbox: {
      open: false,
      eventId: null,
      screenshotId: null
    }
  };

  let searchDebounceTimer = null;
  const hydratedBlobUrls = new Map();

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getImpactClass(impact) {
    const num = Number(impact) || 3;
    if (num >= 5) return 'impact-5';
    if (num === 4) return 'impact-4';
    if (num === 3) return 'impact-3';
    return 'impact-2';
  }

  function getImpactLabel(impact) {
    const num = Number(impact) || 3;
    if (num >= 5) return 'Impacto 5 · Extremo';
    if (num === 4) return 'Impacto 4 · Alto';
    if (num === 3) return 'Impacto 3 · Médio';
    if (num === 2) return 'Impacto 2 · Baixo';
    return 'Impacto 1 · Muito Baixo';
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr) return '—';
    try {
      const parts = String(dateStr).slice(0, 10).split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    } catch (_) {}
    return String(dateStr);
  }

  function formatShortDateTime(isoStr) {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch (_) {
      return '';
    }
  }

  function hasActiveFilters() {
    return Boolean(
      (state.filters.category && state.filters.category !== 'Todos') ||
      state.filters.search ||
      state.filters.period ||
      state.filters.impact ||
      state.filters.asset
    );
  }

  function isNarrowViewport() {
    return typeof window !== 'undefined' && window.innerWidth <= 1023;
  }

  async function loadData() {
    state.loading = true;
    state.loadError = '';
    try {
      if (Model && typeof Model.fetchEvents === 'function') {
        state.events = await Model.fetchEvents(state.filters);
      } else if (Model && typeof Model.getAllEvents === 'function') {
        state.events = Model.filterEvents(Model.getAllEvents(), state.filters);
      }
    } catch (err) {
      state.loadError = err?.message || 'Não foi possível sincronizar o histórico de eventos.';
      if (Model && typeof Model.getAllEvents === 'function') {
        state.events = Model.filterEvents(Model.getAllEvents(), state.filters);
      }
    } finally {
      state.loading = false;
    }

    if (state.events.length > 0) {
      if (!state.selectedEventId || !state.events.some(e => e.id === state.selectedEventId)) {
        state.selectedEventId = state.events[0].id;
      }
    } else {
      state.selectedEventId = null;
    }
  }

  function selectEvent(id) {
    if (state.selectedEventId !== id) {
      state.selectedEventId = id;
      state.activeEvidencePhase = 'all';
      state.expandedBlocks.clear();
    }
    if (isNarrowViewport()) {
      state.mobileView = 'detail';
    }
    render();
    const activeEl = document.querySelector(`.ep-timeline-card[data-id="${CSS.escape ? CSS.escape(id) : id}"]`);
    if (activeEl && !isNarrowViewport()) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    if (isNarrowViewport()) {
      const detailTop = document.querySelector('.ep-detail-col-wrap');
      if (detailTop) detailTop.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function showMobileList() {
    state.mobileView = 'list';
    render();
  }

  function setCategory(category) {
    state.selectedCategory = category;
    state.filters.category = category;
    state.mobileView = 'list';
    if (Model && typeof Model.getAllEvents === 'function') {
      state.events = Model.filterEvents(Model.getAllEvents(), state.filters);
      if (state.events.length > 0 && !state.events.some(e => e.id === state.selectedEventId)) {
        state.selectedEventId = state.events[0].id;
      } else if (state.events.length === 0) {
        state.selectedEventId = null;
      }
      render();
    }
    loadData().then(render);
  }

  function applyFilters() {
    const searchInput = document.getElementById('epSearchInput');
    const periodSelect = document.getElementById('epPeriodSelect');
    const impactSelect = document.getElementById('epImpactSelect');

    state.filters.search = searchInput ? searchInput.value.trim() : state.filters.search;
    state.filters.period = periodSelect ? periodSelect.value : state.filters.period;
    state.filters.impact = impactSelect ? impactSelect.value : state.filters.impact;

    if (Model && typeof Model.getAllEvents === 'function') {
      state.events = Model.filterEvents(Model.getAllEvents(), state.filters);
      if (state.events.length > 0 && !state.events.some(e => e.id === state.selectedEventId)) {
        state.selectedEventId = state.events[0].id;
      } else if (state.events.length === 0) {
        state.selectedEventId = null;
      }
      render();
    }
    loadData().then(render);
  }

  function onSearchInput() {
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      const searchInput = document.getElementById('epSearchInput');
      const nextVal = searchInput ? searchInput.value.trim() : '';
      if (nextVal !== state.filters.search) {
        state.filters.search = nextVal;
        if (Model && typeof Model.getAllEvents === 'function') {
          state.events = Model.filterEvents(Model.getAllEvents(), state.filters);
          if (state.events.length > 0 && !state.events.some(e => e.id === state.selectedEventId)) {
            state.selectedEventId = state.events[0].id;
          } else if (state.events.length === 0) {
            state.selectedEventId = null;
          }
          const selStart = searchInput ? searchInput.selectionStart : null;
          render();
          const newInput = document.getElementById('epSearchInput');
          if (newInput) {
            newInput.focus();
            if (selStart != null) newInput.setSelectionRange(selStart, selStart);
          }
        }
      }
    }, 240);
  }

  function clearFilters() {
    state.filters = {
      search: '',
      period: '',
      category: 'Todos',
      impact: '',
      asset: ''
    };
    state.selectedCategory = 'Todos';
    state.mobileView = 'list';
    if (Model && typeof Model.getAllEvents === 'function') {
      state.events = Model.filterEvents(Model.getAllEvents(), state.filters);
      if (state.events.length > 0) state.selectedEventId = state.events[0].id;
      render();
    }
    loadData().then(render);
  }

  function retryLoad() {
    state.loadError = '';
    state.loading = true;
    render();
    loadData().then(render);
  }

  function setEvidencePhase(phase) {
    state.activeEvidencePhase = phase;
    render();
  }

  function toggleLongText(key) {
    if (state.expandedBlocks.has(key)) state.expandedBlocks.delete(key);
    else state.expandedBlocks.add(key);
    render();
  }

  function handleImageError(imgEl) {
    if (!imgEl) return;
    const holder = imgEl.closest('.ep-media-frame');
    if (holder) {
      holder.classList.add('is-broken');
    }
  }

  function retryImage(btnEl) {
    const holder = btnEl?.closest('.ep-media-frame');
    if (!holder) return;
    const img = holder.querySelector('img');
    if (!img) return;
    const orig = img.dataset.origSrc || img.getAttribute('src') || '';
    holder.classList.remove('is-broken');
    if (orig.startsWith('/api/event-playbook/attachments/')) {
      hydrateServerAttachmentImg(img, orig);
    } else if (orig) {
      const sep = orig.includes('?') ? '&' : '?';
      img.src = orig.startsWith('data:') ? orig : `${orig}${sep}_r=${Date.now()}`;
    }
  }

  async function hydrateServerAttachmentImg(img, url) {
    if (!img || !url) return;
    if (hydratedBlobUrls.has(url)) {
      img.src = hydratedBlobUrls.get(url);
      return;
    }
    if (typeof window !== 'undefined' && window.healthyTrendApi && typeof window.healthyTrendApi.requestBlob === 'function') {
      try {
        const blob = await window.healthyTrendApi.requestBlob(url);
        const objUrl = URL.createObjectURL(blob);
        hydratedBlobUrls.set(url, objUrl);
        if (img.isConnected) {
          img.closest('.ep-media-frame')?.classList.remove('is-broken');
          img.src = objUrl;
        }
      } catch (_) {
        handleImageError(img);
      }
    }
  }

  function hydratePendingAttachments(container) {
    if (!container) return;
    container.querySelectorAll('img[data-api-src]').forEach(img => {
      const apiSrc = img.dataset.apiSrc;
      if (apiSrc) hydrateServerAttachmentImg(img, apiSrc);
    });
  }

  /* 1. RENDER HERO BANNER */
  function renderHeroBanner(totalCount) {
    return `
      <section class="ep-hero-header">
        <div class="ep-hero-overlay"></div>
        <div class="ep-hero-content">
          <div class="ep-hero-left">
            <div class="ep-hero-icon-badge" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
                <path d="M8 14h.01"/>
                <path d="M12 14h.01"/>
                <path d="M16 14h.01"/>
                <path d="M8 18h.01"/>
                <path d="M12 18h.01"/>
              </svg>
            </div>
            <div class="ep-hero-text">
              <span class="ep-hero-eyebrow">MEMÓRIA HISTÓRICA DE MERCADO · PLAYBOOK OPERACIONAL</span>
              <h1 class="ep-hero-title">Registro de Eventos</h1>
              <p class="ep-hero-subtitle">Fatos, decisões e acontecimentos que impactaram o mercado e o seu trading.</p>
              <div class="ep-hero-accent-bar"></div>
            </div>
          </div>

          <div class="ep-hero-right">
            <div class="ep-hero-stat-pill" aria-label="Total de eventos cadastrados">
              <small>BASE HISTÓRICA</small>
              <strong>${totalCount} ${totalCount === 1 ? 'evento' : 'eventos'}</strong>
            </div>
            <button type="button" class="ep-btn-new-event" onclick="window.EventPlaybook.openCreateModal()">
              <span aria-hidden="true">+</span> Novo Evento
            </button>
          </div>
        </div>
      </section>
    `;
  }

  /* 2. RENDER CATEGORY PILLS BAR */
  function renderCategoryPills(counts) {
    const categories = [
      'Todos', 'Política', 'Macro', 'Geopolítica', 'Earnings',
      'Tarifas', 'Banco Central', 'Commodities', 'Outros'
    ];

    return `
      <div class="ep-categories-bar">
        <div class="ep-categories-pills-wrap" role="tablist" aria-label="Filtrar eventos por categoria">
          ${categories.map(cat => {
            const isActive = state.selectedCategory === cat;
            const count = counts[cat] || 0;
            return `
              <button type="button" role="tab" aria-selected="${isActive ? 'true' : 'false'}" class="ep-category-pill ${isActive ? 'active' : ''}" onclick="window.EventPlaybook.setCategory('${esc(cat)}')">
                <span>${esc(cat)}</span>
                <span class="ep-pill-count">${count}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  /* 3. RENDER SEARCH & FILTERS BAR */
  function renderFiltersBar() {
    const filtered = hasActiveFilters();
    return `
      <div class="ep-filter-row" role="search" aria-label="Pesquisar e filtrar eventos">
        <div class="ep-search-wrap">
          <span class="ep-search-icon" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          </span>
          <input type="text" id="epSearchInput" class="ep-search-input"
            aria-label="Buscar evento por palavra-chave"
            placeholder="Buscar por título, ativo, narrativa, tag ou lição..."
            value="${esc(state.filters.search)}"
            oninput="window.EventPlaybook.onSearchInput()"
            onkeydown="if(event.key === 'Enter') window.EventPlaybook.applyFilters()" />
        </div>

        <select id="epPeriodSelect" class="ep-filter-select" aria-label="Filtrar por período" onchange="window.EventPlaybook.applyFilters()">
          <option value="" ${state.filters.period === '' ? 'selected' : ''}>Todos os períodos</option>
          <option value="today" ${state.filters.period === 'today' ? 'selected' : ''}>Hoje</option>
          <option value="30d" ${state.filters.period === '30d' ? 'selected' : ''}>Últimos 30 dias</option>
          <option value="90d" ${state.filters.period === '90d' ? 'selected' : ''}>Últimos 3 meses</option>
          <option value="1y" ${state.filters.period === '1y' ? 'selected' : ''}>Último ano</option>
        </select>

        <select id="epImpactSelect" class="ep-filter-select" aria-label="Filtrar por nível de impacto" onchange="window.EventPlaybook.applyFilters()">
          <option value="" ${state.filters.impact === '' ? 'selected' : ''}>Todos os impactos</option>
          <option value="5" ${state.filters.impact === '5' ? 'selected' : ''}>Impacto 5 · Extremo</option>
          <option value="4" ${state.filters.impact === '4' ? 'selected' : ''}>Impacto 4 · Alto</option>
          <option value="3" ${state.filters.impact === '3' ? 'selected' : ''}>Impacto 3 · Médio</option>
          <option value="2" ${state.filters.impact === '2' ? 'selected' : ''}>Impacto 2 · Baixo</option>
          <option value="1" ${state.filters.impact === '1' ? 'selected' : ''}>Impacto 1 · Muito Baixo</option>
        </select>

        <button type="button" class="ep-filter-clear-btn ${filtered ? 'is-active' : ''}" onclick="window.EventPlaybook.clearFilters()">
          <span aria-hidden="true">↺</span> Limpar filtros
        </button>
      </div>
    `;
  }

  /* 4. RENDER TIMELINE CARD (LEFT SIDEBAR — 3 VISUAL LEVELS) */
  function renderTimelineCard(ev) {
    const isSelected = ev.id === state.selectedEventId;
    const impactClass = getImpactClass(ev.impact);
    const dateBadge = Model?.formatDateBadge ? Model.formatDateBadge(ev.date || ev.eventDate) : { day: '—', month: '—', year: '', formatted: '—' };
    const snippet = ev.whatHappened || ev.description || ev.marketImpactSummary || '';
    const screenshotsCount = Array.isArray(ev.screenshots) ? ev.screenshots.length : 0;

    return `
      <button type="button"
              class="ep-timeline-card ${isSelected ? 'active' : ''}"
              data-id="${esc(ev.id)}"
              aria-current="${isSelected ? 'true' : 'false'}"
              onclick="window.EventPlaybook.selectEvent('${esc(ev.id)}')">
        <div class="ep-timeline-level-1">
          <div class="ep-date-badge" aria-label="Data ${esc(dateBadge.formatted)}">
            <span class="ep-date-day">${esc(dateBadge.day)}</span>
            <span class="ep-date-month">${esc(dateBadge.month)}</span>
            ${dateBadge.year && dateBadge.year !== '—' ? `<span class="ep-date-year">${esc(dateBadge.year)}</span>` : ''}
          </div>
          <span class="ep-timeline-cat-row">${esc(ev.category || 'Macro')}</span>
          <span class="ep-badge-impact-pill ${impactClass}">Nível ${ev.impact || 3}</span>
        </div>

        <h4 class="ep-timeline-event-name" title="${esc(ev.name)}">${esc(ev.name)}</h4>

        <p class="ep-timeline-snippet" title="${esc(snippet)}">${esc(snippet || 'Sem descrição resumida.')}</p>

        <div class="ep-timeline-card-foot">
          <span>${esc(ev.country || 'Global')}</span>
          ${screenshotsCount > 0 ? `<span class="ep-timeline-evi-tag">${screenshotsCount} evidência${screenshotsCount === 1 ? '' : 's'}</span>` : ''}
          ${isSelected ? '<span class="ep-timeline-selected-tag">Selecionado</span>' : ''}
        </div>
      </button>
    `;
  }

  function renderSidebarSkeletons() {
    return Array.from({ length: 5 }, () => `
      <div class="ep-skeleton-item" aria-hidden="true">
        <div class="ep-sk-row"><span class="ep-sk-line ep-sk-w30"></span><span class="ep-sk-line ep-sk-w20"></span></div>
        <span class="ep-sk-line ep-sk-w85 ep-sk-h14"></span>
        <span class="ep-sk-line ep-sk-w70"></span>
      </div>
    `).join('');
  }

  function renderNarrativeText(text, emptyMessage, blockKey) {
    const clean = String(text || '').trim();
    if (!clean) {
      return `<p class="ep-narrative-block-body is-empty">${esc(emptyMessage)}</p>`;
    }
    const isLong = clean.length > 360;
    const isExpanded = state.expandedBlocks.has(blockKey);
    if (!isLong || isExpanded) {
      return `
        <p class="ep-narrative-block-body">${esc(clean)}</p>
        ${isLong ? `<button type="button" class="ep-text-expand-btn" onclick="window.EventPlaybook.toggleLongText('${esc(blockKey)}')">Recolher texto</button>` : ''}
      `;
    }
    return `
      <p class="ep-narrative-block-body">${esc(clean.slice(0, 340))}…</p>
      <button type="button" class="ep-text-expand-btn" onclick="window.EventPlaybook.toggleLongText('${esc(blockKey)}')">Ler texto completo</button>
    `;
  }

  /* 5. RENDER PROTAGONIST DETAIL (RIGHT COLUMN) */
  function renderDetailPane(ev, totalStoredCount) {
    if (state.loading && !ev) {
      return `
        <div class="ep-detail-card ep-detail-skeleton" aria-busy="true" aria-label="Carregando detalhes do evento">
          <span class="ep-sk-line ep-sk-w30"></span>
          <span class="ep-sk-line ep-sk-w70 ep-sk-h24"></span>
          <div class="ep-sk-grid-2">
            <div class="ep-sk-box"></div>
            <div class="ep-sk-box"></div>
          </div>
          <div class="ep-sk-grid-5">
            <div class="ep-sk-box-sm"></div><div class="ep-sk-box-sm"></div><div class="ep-sk-box-sm"></div><div class="ep-sk-box-sm"></div><div class="ep-sk-box-sm"></div>
          </div>
        </div>
      `;
    }

    if (!ev) {
      if (totalStoredCount === 0) {
        return `
          <div class="ep-detail-card ep-detail-empty-state">
            <div class="ep-empty-icon" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </div>
            <h3>Nenhum evento cadastrado.</h3>
            <p>Registre acontecimentos importantes para construir sua memória histórica do mercado.</p>
            <button type="button" class="ep-btn-new-event" onclick="window.EventPlaybook.openCreateModal()">
              <span aria-hidden="true">+</span> Novo Evento
            </button>
          </div>
        `;
      }
      return `
        <div class="ep-detail-card ep-detail-empty-state">
          <h3>Selecione um evento para consultar seus detalhes.</h3>
          <p>Escolha um acontecimento no histórico ao lado ou limpe os filtros aplicados para visualizar toda a sua base.</p>
          ${hasActiveFilters() ? `<button type="button" class="ep-btn-subtle" onclick="window.EventPlaybook.clearFilters()">↺ Limpar filtros</button>` : ''}
        </div>
      `;
    }

    const impactLabel = getImpactLabel(ev.impact);
    const impactClass = getImpactClass(ev.impact);
    const dateFormatted = formatDisplayDate(ev.date || ev.eventDate);
    const timeFormatted = ev.time || ev.eventTime || '';
    const countryFlag = Model?.getCountryWithFlag ? Model.getCountryWithFlag(ev.country) : (ev.country || 'Global');
    const coverUrl = ev.coverImage || (Model?.getEventCoverImage ? Model.getEventCoverImage(ev) : '');
    const catIcon = Model?.getCategoryIcon ? Model.getCategoryIcon(ev.category) : '📌';

    // Ativos e setores relacionados
    let assetsList = [];
    const rawAssets = ev.affectedAssets || ev.relatedAssets || '';
    if (rawAssets) {
      assetsList = String(rawAssets).split(/[,/]/).map(s => s.trim()).filter(Boolean);
    }

    // Direção inicial e semântica
    const dir = String(ev.initialDirection || '').trim() || '—';
    let dirClass = 'dir-neutra';
    let dirIcon = '→';
    if (dir.toLowerCase().includes('alta')) {
      dirClass = 'dir-alta';
      dirIcon = '↗';
    } else if (dir.toLowerCase().includes('baixa')) {
      dirClass = 'dir-baixa';
      dirIcon = '↘';
    } else if (dir === '—') {
      dirIcon = '';
    }

    // Evidências por fase (preservando 100% dos anexos originais)
    const allScreenshots = Array.isArray(ev.screenshots) ? ev.screenshots : [];
    const filteredScreenshots = state.activeEvidencePhase === 'all'
      ? allScreenshots
      : allScreenshots.filter(s => s.type === state.activeEvidencePhase);

    const phaseLabels = {
      before: 'Antes',
      during: 'Durante',
      after: 'Depois',
      news: 'Notícias',
      other: 'Outras'
    };

    const activePhaseEmptyLabel = {
      all: 'Nenhuma evidência registrada para este evento.',
      before: 'Nenhuma evidência registrada na fase Antes.',
      during: 'Nenhuma evidência registrada na fase Durante.',
      after: 'Nenhuma evidência registrada na fase Depois.',
      news: 'Nenhuma evidência registrada na fase Notícias.'
    }[state.activeEvidencePhase] || 'Nenhuma evidência registrada nesta fase.';

    const hasLesson = Boolean(String(ev.lessonsLearned || '').trim());
    const hasCover = Boolean(coverUrl);
    const coverIsApi = hasCover && coverUrl.startsWith('/api/event-playbook/attachments/');

    return `
      <article class="ep-detail-card">
        <!-- NAVEGAÇÃO DE RETORNO EM TABLET/SMARTPHONE -->
        <div class="ep-mobile-back-bar">
          <button type="button" class="ep-mobile-back-btn" onclick="window.EventPlaybook.showMobileList()">
            ← Voltar para a lista de eventos
          </button>
        </div>

        <!-- 1. IDENTIFICAÇÃO DO EVENTO -->
        <header class="ep-protagonist-header">
          <div class="ep-protagonist-info">
            <div class="ep-protagonist-tag-actions-row">
              <div class="ep-protagonist-badges-group">
                <span class="ep-protagonist-category-badge">
                  <span aria-hidden="true">${catIcon}</span>
                  <span>${esc(ev.category || 'Macro')}</span>
                </span>
                <span class="ep-meta-impact-badge ${impactClass}">${esc(impactLabel)}</span>
              </div>

              <div class="ep-protagonist-actions">
                <button type="button" class="ep-btn-subtle" onclick="window.EventPlaybook.openEditModal('${esc(ev.id)}')">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                  <span>Editar</span>
                </button>
                <button type="button" class="ep-btn-subtle danger" onclick="window.EventPlaybook.confirmDelete('${esc(ev.id)}')">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                  <span>Excluir</span>
                </button>
              </div>
            </div>

            <h2 class="ep-protagonist-title">${esc(ev.name)}</h2>

            <div class="ep-protagonist-meta-row">
              <span class="ep-meta-item">${esc(dateFormatted)}${timeFormatted ? ` · ${esc(timeFormatted)}` : ''}</span>
              <span class="ep-meta-sep" aria-hidden="true">·</span>
              <span class="ep-meta-item">${esc(countryFlag)}</span>
              ${ev.source ? `<span class="ep-meta-sep" aria-hidden="true">·</span><span class="ep-meta-source">Origem: ${esc(ev.source)}</span>` : ''}
            </div>
          </div>
        </header>

        <!-- 2. CONTEXTO DO ACONTECIMENTO (2 COLUNAS) -->
        <section class="ep-narrative-card" aria-label="Contexto e interpretação do evento">
          <div class="ep-narrative-block">
            <h3 class="ep-narrative-block-title">
              <span class="ep-block-kicker">ACONTECIMENTO</span>
              O que aconteceu
            </h3>
            ${renderNarrativeText(
              ev.whatHappened || ev.description,
              'Nenhuma descrição detalhada registrada para este acontecimento.',
              `${ev.id}:what`
            )}
          </div>

          <div class="ep-narrative-block">
            <h3 class="ep-narrative-block-title">
              <span class="ep-block-kicker">INTERPRETAÇÃO OPERACIONAL</span>
              Como isso afeta meu trading?
            </h3>
            ${renderNarrativeText(
              ev.tradingImplications,
              'Nenhuma diretriz operacional registrada. Use Editar para documentar como conduzir trades diante deste cenário.',
              `${ev.id}:trading`
            )}
          </div>
        </section>

        <!-- 3. CONTEXTO VISUAL + IMPACTO NO MERCADO -->
        <section class="ep-visual-impact-grid" aria-label="Contexto visual e impacto no mercado">
          <div class="ep-visual-context-card">
            <div class="ep-media-frame ep-cover-frame ${hasCover ? '' : 'is-empty'}">
              ${hasCover ? `
                <img
                  ${coverIsApi ? `data-api-src="${esc(coverUrl)}"` : `src="${esc(coverUrl)}"`}
                  data-orig-src="${esc(coverUrl)}"
                  alt="Contexto visual: ${esc(ev.name)}"
                  class="ep-protagonist-cover-img"
                  loading="lazy"
                  onerror="window.EventPlaybook.handleImageError(this)" />
                <div class="ep-media-error-fallback">
                  <span>Não foi possível carregar a imagem principal.</span>
                  <button type="button" class="ep-btn-subtle" onclick="window.EventPlaybook.retryImage(this)">Tentar novamente</button>
                </div>
              ` : `
                <div class="ep-cover-placeholder">
                  <span>Sem imagem principal definida para este evento.</span>
                </div>
              `}
            </div>
            <div class="ep-visual-caption">
              <span>Contexto visual do evento</span>
              <span>${esc(dateFormatted)}</span>
            </div>
          </div>

          <div class="ep-market-impact-callout">
            <span class="ep-market-impact-eyebrow">IMPACTO NO MERCADO</span>
            <h4 class="ep-market-impact-headline">${esc(ev.marketImpactHeadline || (ev.impact >= 5 ? 'Volatilidade elevada' : 'Reação de mercado'))}</h4>
            <p class="ep-market-impact-desc">
              ${esc(ev.marketImpactSummary || ev.marketReaction || 'Nenhum resumo de reação registrado até o momento.')}
            </p>
            ${ev.volatilityBehavior ? `
              <div class="ep-volatility-tag">
                <small>COMPORTAMENTO DA VOLATILIDADE</small>
                <strong>${esc(ev.volatilityBehavior)}</strong>
              </div>
            ` : ''}
          </div>
        </section>

        <!-- 4. REAÇÃO DO MERCADO (5 INDICADORES QUANTITATIVOS + ATIVOS RELACIONADOS) -->
        <section class="ep-metrics-section" aria-labelledby="ep-reaction-title">
          <div class="ep-section-header-row">
            <div>
              <span class="ep-block-kicker">INDICADORES QUANTITATIVOS</span>
              <h3 id="ep-reaction-title" class="ep-section-heading">Reação do mercado</h3>
            </div>
            ${assetsList.length > 0 ? `
              <div class="ep-affected-assets-bar" aria-label="Ativos e setores relacionados">
                ${assetsList.map(a => `<span class="ep-asset-pill">${esc(a)}</span>`).join('')}
              </div>
            ` : ''}
          </div>

          <div class="ep-metrics-cards-row">
            <div class="ep-metric-card" title="Direção observada na reação inicial ao evento (não representa necessariamente o fechamento completo)">
              <span class="ep-metric-card-lbl">Direção inicial</span>
              <span class="ep-metric-card-val ${dirClass}">${esc(dir)}${dirIcon ? ` <span aria-hidden="true">${dirIcon}</span>` : ''}</span>
            </div>
            <div class="ep-metric-card" title="Variação de abertura/gap inicial registrada no evento (distinta do retorno total)">
              <span class="ep-metric-card-lbl">Gap inicial</span>
              <span class="ep-metric-card-val">${esc(ev.gap || '—')}</span>
            </div>
            <div class="ep-metric-card" title="Volume relativo negociado em comparação à média">
              <span class="ep-metric-card-lbl">Volume</span>
              <span class="ep-metric-card-val">${esc(ev.volume || '—')}</span>
            </div>
            <div class="ep-metric-card" title="Amplitude média verdadeira (ATR) observada durante o evento">
              <span class="ep-metric-card-lbl">ATR</span>
              <span class="ep-metric-card-val">${esc(ev.atr || '—')}</span>
            </div>
            <div class="ep-metric-card" title="Janela de tempo em que o impacto permaneceu relevante">
              <span class="ep-metric-card-lbl">Duração do impacto</span>
              <span class="ep-metric-card-val is-duration">${esc(ev.impactDuration || '—')}</span>
            </div>
          </div>
        </section>

        <!-- 5. LIÇÃO PARA O FUTURO -->
        <section class="ep-lesson-box ${hasLesson ? '' : 'is-empty'}" aria-labelledby="ep-lesson-heading">
          <div class="ep-lesson-icon-wrap" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>
          </div>
          <div class="ep-lesson-content">
            <span class="ep-block-kicker">APRENDIZADO REUTILIZÁVEL</span>
            <h4 id="ep-lesson-heading" class="ep-lesson-title">Lição para o Futuro</h4>
            ${hasLesson ? `
              <p class="ep-lesson-quote">${esc(ev.lessonsLearned)}</p>
            ` : `
              <p class="ep-lesson-empty-title">Nenhuma lição registrada para este evento.</p>
              <p class="ep-lesson-empty-desc">Registre o aprendizado que poderá ajudar a interpretar acontecimentos semelhantes no futuro.</p>
            `}
          </div>
        </section>

        <!-- 6. EVIDÊNCIAS FOTOGRÁFICAS (GALERIA INTEGRADA AO TEMA) -->
        <section class="ep-evidence-section" aria-labelledby="ep-evidence-heading">
          <div class="ep-evidence-head">
            <div>
              <span class="ep-block-kicker">REGISTROS HISTÓRICOS POR FASE</span>
              <h3 id="ep-evidence-heading" class="ep-section-heading">Evidências fotográficas</h3>
            </div>

            <button type="button" class="ep-btn-add-img" onclick="window.EventPlaybook.openEvidenceModal('${esc(ev.id)}')">
              <span aria-hidden="true">+</span> Adicionar Screenshot
            </button>
          </div>

          <div class="ep-evidence-tabs-bar" role="tablist" aria-label="Filtrar evidências por fase">
            <button type="button" role="tab" aria-selected="${state.activeEvidencePhase === 'all' ? 'true' : 'false'}" class="ep-evidence-tab-btn ${state.activeEvidencePhase === 'all' ? 'active' : ''}" onclick="window.EventPlaybook.setEvidencePhase('all')">
              Todas (${allScreenshots.length})
            </button>
            <button type="button" role="tab" aria-selected="${state.activeEvidencePhase === 'before' ? 'true' : 'false'}" class="ep-evidence-tab-btn ${state.activeEvidencePhase === 'before' ? 'active' : ''}" onclick="window.EventPlaybook.setEvidencePhase('before')">
              Antes (${allScreenshots.filter(s => s.type === 'before').length})
            </button>
            <button type="button" role="tab" aria-selected="${state.activeEvidencePhase === 'during' ? 'true' : 'false'}" class="ep-evidence-tab-btn ${state.activeEvidencePhase === 'during' ? 'active' : ''}" onclick="window.EventPlaybook.setEvidencePhase('during')">
              Durante (${allScreenshots.filter(s => s.type === 'during').length})
            </button>
            <button type="button" role="tab" aria-selected="${state.activeEvidencePhase === 'after' ? 'true' : 'false'}" class="ep-evidence-tab-btn ${state.activeEvidencePhase === 'after' ? 'active' : ''}" onclick="window.EventPlaybook.setEvidencePhase('after')">
              Depois (${allScreenshots.filter(s => s.type === 'after').length})
            </button>
            <button type="button" role="tab" aria-selected="${state.activeEvidencePhase === 'news' ? 'true' : 'false'}" class="ep-evidence-tab-btn ${state.activeEvidencePhase === 'news' ? 'active' : ''}" onclick="window.EventPlaybook.setEvidencePhase('news')">
              Notícias (${allScreenshots.filter(s => s.type === 'news').length})
            </button>
          </div>

          <div class="ep-evidence-gallery-grid">
            ${filteredScreenshots.length > 0 ? filteredScreenshots.map(img => {
              const isApiUrl = String(img.url || '').startsWith('/api/event-playbook/attachments/');
              const dateMeta = formatShortDateTime(img.createdAt);
              const phaseTxt = phaseLabels[img.type] || 'Evidência';
              return `
                <article class="ep-evidence-item">
                  <div class="ep-media-frame ep-evidence-thumb-wrap" role="button" tabindex="0"
                       aria-label="Ampliar evidência ${esc(img.caption || phaseTxt)}"
                       onclick="window.EventPlaybook.openLightboxById('${esc(ev.id)}', '${esc(img.id)}')"
                       onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.EventPlaybook.openLightboxById('${esc(ev.id)}', '${esc(img.id)}');}">
                    <img
                      ${isApiUrl ? `data-api-src="${esc(img.url)}"` : `src="${esc(img.url)}"`}
                      data-orig-src="${esc(img.url)}"
                      alt="${esc(img.caption || `Evidência — ${phaseTxt}`)}"
                      class="ep-evidence-thumb"
                      loading="lazy"
                      onerror="window.EventPlaybook.handleImageError(this)" />
                    <div class="ep-media-error-fallback" onclick="event.stopPropagation()">
                      <span>Falha ao carregar imagem</span>
                      <button type="button" class="ep-btn-subtle" onclick="event.stopPropagation();window.EventPlaybook.retryImage(this)">Tentar novamente</button>
                    </div>
                    <span class="ep-evidence-phase-badge">${esc(phaseTxt)}</span>
                  </div>
                  <div class="ep-evidence-meta">
                    <p class="ep-evidence-caption" title="${esc(img.caption || 'Sem legenda')}">${esc(img.caption || 'Sem legenda')}</p>
                    <div class="ep-evidence-subrow">
                      <span>${esc(dateMeta || phaseTxt)}</span>
                      <button type="button" class="ep-evidence-open-btn" onclick="window.EventPlaybook.openLightboxById('${esc(ev.id)}', '${esc(img.id)}')">Ampliar</button>
                    </div>
                  </div>
                </article>
              `;
            }).join('') : `
              <div class="ep-evidence-empty-state">
                <strong>${esc(activePhaseEmptyLabel)}</strong>
                <p>Adicione capturas de tela para documentar o comportamento do mercado antes, durante ou depois do evento.</p>
                <button type="button" class="ep-btn-add-img" onclick="window.EventPlaybook.openEvidenceModal('${esc(ev.id)}')">
                  <span aria-hidden="true">+</span> Adicionar Screenshot
                </button>
              </div>
            `}
          </div>
        </section>
      </article>
    `;
  }

  /* MAIN RENDER FUNCTION */
  function render() {
    const rootEl = document.getElementById('eventPlaybookRoot');
    if (!rootEl) return;

    const allStoredEvents = Model?.getAllEvents ? Model.getAllEvents() : state.events;
    const counts = Model?.countByCategory ? Model.countByCategory(allStoredEvents) : {};
    const selectedEvent = state.events.find(e => e.id === state.selectedEventId) || (state.events[0] || null);
    if (selectedEvent && state.selectedEventId !== selectedEvent.id) {
      state.selectedEventId = selectedEvent.id;
    }

    const totalStoredCount = allStoredEvents.length;
    const mobileClass = state.mobileView === 'detail' && selectedEvent ? 'is-mobile-detail' : 'is-mobile-list';

    let sidebarBodyHtml = '';
    if (state.loading && state.events.length === 0) {
      sidebarBodyHtml = renderSidebarSkeletons();
    } else if (state.events.length > 0) {
      sidebarBodyHtml = state.events.map(renderTimelineCard).join('');
    } else if (totalStoredCount === 0) {
      sidebarBodyHtml = `
        <div class="ep-sidebar-empty">
          <strong>Nenhum evento cadastrado.</strong>
          <p>Registre acontecimentos importantes para construir sua memória histórica do mercado.</p>
          <button type="button" class="ep-btn-new-event" onclick="window.EventPlaybook.openCreateModal()">+ Novo Evento</button>
        </div>
      `;
    } else {
      sidebarBodyHtml = `
        <div class="ep-sidebar-empty">
          <strong>Nenhum evento encontrado.</strong>
          <p>Tente alterar os termos da pesquisa ou remover alguns filtros.</p>
          <button type="button" class="ep-btn-subtle" onclick="window.EventPlaybook.clearFilters()">↺ Limpar filtros</button>
        </div>
      `;
    }

    rootEl.innerHTML = `
      <div class="event-playbook-page ${mobileClass}">
        ${renderHeroBanner(totalStoredCount)}
        ${renderCategoryPills(counts)}
        ${renderFiltersBar()}

        ${state.loadError ? `
          <div class="ep-inline-error-banner" role="alert">
            <span>${esc(state.loadError)} Exibindo os dados já carregados localmente.</span>
            <button type="button" class="ep-btn-subtle" onclick="window.EventPlaybook.retryLoad()">Tentar novamente</button>
          </div>
        ` : ''}

        <div class="ep-workspace-grid">
          <aside class="ep-timeline-col" aria-label="Histórico de eventos">
            <div class="ep-timeline-head">
              <h3 class="ep-timeline-title">Eventos Históricos</h3>
              <span class="ep-timeline-count">${state.events.length} ${state.events.length === 1 ? 'evento' : 'eventos'}</span>
            </div>

            <div class="ep-timeline-list" role="list">
              ${sidebarBodyHtml}
            </div>

            <div class="ep-timeline-footer">
              <button type="button" class="ep-timeline-footer-link" onclick="window.EventPlaybook.clearFilters()">
                Ver todos os eventos →
              </button>
            </div>
          </aside>

          <main class="ep-detail-col-wrap" aria-label="Detalhes do evento selecionado">
            ${renderDetailPane(selectedEvent, totalStoredCount)}
          </main>
        </div>
      </div>
    `;

    hydratePendingAttachments(rootEl);
  }

  /* ==========================================================================
     CREATION & EDIT MODAL (3-STEP WIZARD — PRESERVA TODOS OS CAMPOS ORIGINAIS)
     ========================================================================== */

  let modalWizardState = {
    currentStep: 1,
    eventToEdit: null,
    formData: {}
  };

  function openCreateModal(eventToEdit = null) {
    const isEditing = Boolean(eventToEdit && eventToEdit.id);
    modalWizardState.currentStep = 1;
    modalWizardState.eventToEdit = eventToEdit;

    const ev = eventToEdit || {};
    const dateVal = ev.date || ev.eventDate || ev.event_date || new Date().toISOString().slice(0, 10);
    const timeVal = ev.time || ev.eventTime || ev.event_time || '10:00';
    const impactVal = Model?.normalizeImpact
      ? Model.normalizeImpact(ev.impact || ev.impactLevel || ev.impact_level || (isEditing ? 3 : 4))
      : (Number(ev.impact) || 4);

    modalWizardState.formData = {
      id: ev.id || null,
      name: ev.name || ev.title || '',
      category: ev.category || 'Política',
      date: dateVal,
      eventDate: dateVal,
      time: timeVal,
      eventTime: timeVal,
      country: ev.country || (isEditing ? '' : 'Brasil'),
      impact: impactVal,
      affectedAssets: ev.affectedAssets ?? ev.relatedAssets ?? ev.affected_assets ?? '',
      whatHappened: ev.whatHappened ?? ev.description ?? ev.what_happened ?? '',
      tradingImplications: ev.tradingImplications ?? ev.trading_implications ?? '',
      marketImpactHeadline: ev.marketImpactHeadline ?? ev.market_impact_headline ?? '',
      marketImpactSummary: ev.marketImpactSummary ?? ev.marketReaction ?? ev.market_impact_summary ?? '',
      initialDirection: ev.initialDirection ?? ev.initial_direction ?? 'Neutra',
      gap: ev.gap ?? '',
      volume: ev.volume ?? '',
      atr: ev.atr ?? '',
      impactDuration: ev.impactDuration ?? ev.impact_duration ?? '',
      lessonsLearned: ev.lessonsLearned ?? ev.lessons_learned ?? '',
      coverImage: ev.coverImage ?? ev.cover_image ?? ''
    };

    renderModalWizard(isEditing);
  }

  function renderModalWizard(isEditing = false) {
    let modalEl = document.getElementById('epSteppedModalContainer');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'epSteppedModalContainer';
      modalEl.className = 'ep-modal-backdrop';
      modalEl.setAttribute('role', 'dialog');
      modalEl.setAttribute('aria-modal', 'true');
      document.body.appendChild(modalEl);
    }

    const categories = ['Política', 'Macro', 'Geopolítica', 'Banco Central', 'Earnings', 'Tarifas', 'Commodities', 'Black Swan', 'Outros'];
    const curStep = modalWizardState.currentStep;
    const d = modalWizardState.formData;

    modalEl.innerHTML = `
      <div class="ep-stepped-modal">
        <div class="ep-stepped-modal-header">
          <div class="ep-modal-title-col">
            <h3>${isEditing ? 'Editar Evento de Mercado' : 'Novo Evento no Playbook'}</h3>
            <p>Terminal de inteligência e memória operacional do trader.</p>
          </div>
          <button type="button" class="ep-modal-close-btn" aria-label="Fechar modal" onclick="document.getElementById('epSteppedModalContainer').remove()">✕</button>
        </div>

        <div class="ep-stepper-bar">
          <button type="button" class="ep-step-tab ${curStep === 1 ? 'active' : ''}" onclick="window.EventPlaybook.goToStep(1)">
            <span class="ep-step-num">1</span>
            <span>Identificação</span>
          </button>
          <button type="button" class="ep-step-tab ${curStep === 2 ? 'active' : ''}" onclick="window.EventPlaybook.goToStep(2)">
            <span class="ep-step-num">2</span>
            <span>Contexto &amp; Operação</span>
          </button>
          <button type="button" class="ep-step-tab ${curStep === 3 ? 'active' : ''}" onclick="window.EventPlaybook.goToStep(3)">
            <span class="ep-step-num">3</span>
            <span>Métricas &amp; Lição</span>
          </button>
        </div>

        <div class="ep-step-body">
          ${curStep === 1 ? `
            <div class="ep-form-group">
              <label class="ep-form-label" for="wizName">Título do Evento *</label>
              <input type="text" id="wizName" class="ep-form-input" placeholder="Ex: Decisão de Juros — Brasil (Copom)" value="${esc(d.name)}" />
            </div>

            <div class="ep-form-group">
              <span class="ep-form-label">Categoria do Evento</span>
              <div class="ep-modal-cat-pills">
                ${categories.map(c => `
                  <button type="button" class="ep-modal-cat-pill ${d.category === c ? 'selected' : ''}" onclick="window.EventPlaybook.setModalCategory('${esc(c)}')">
                    ${esc(c)}
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="ep-grid-3">
              <div class="ep-form-group">
                <label class="ep-form-label" for="wizDate">Data *</label>
                <input type="date" id="wizDate" class="ep-form-input" value="${esc(d.date)}" />
              </div>
              <div class="ep-form-group">
                <label class="ep-form-label" for="wizTime">Horário</label>
                <input type="time" id="wizTime" class="ep-form-input" value="${esc(d.time)}" />
              </div>
              <div class="ep-form-group">
                <label class="ep-form-label" for="wizCountry">País / Região</label>
                <input type="text" id="wizCountry" class="ep-form-input" placeholder="Ex: EUA ou Brasil" value="${esc(d.country)}" />
              </div>
            </div>

            <div class="ep-form-group">
              <span class="ep-form-label">Nível de Impacto no Mercado</span>
              <div class="ep-modal-impact-row">
                ${[1, 2, 3, 4, 5].map(lvl => `
                  <button type="button" class="ep-modal-impact-btn ${d.impact === lvl ? `selected-${lvl}` : ''}" onclick="window.EventPlaybook.setModalImpact(${lvl})">
                    Nível ${lvl}
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="ep-form-group">
              <label class="ep-form-label" for="wizAssets">Ativos e Setores Relacionados (separados por vírgula)</label>
              <input type="text" id="wizAssets" class="ep-form-input" placeholder="Ex: IBOV, DI1F29, Imobiliário, Consumo" value="${esc(d.affectedAssets)}" />
            </div>
          ` : ''}

          ${curStep === 2 ? `
            <div class="ep-form-group">
              <label class="ep-form-label" for="wizWhatHappened">O que aconteceu? (Narrativa do Fato)</label>
              <textarea id="wizWhatHappened" class="ep-form-textarea" placeholder="Descreva os fatos essenciais do acontecimento...">${esc(d.whatHappened)}</textarea>
            </div>

            <div class="ep-form-group">
              <label class="ep-form-label" for="wizTradingImplications">Como isso afeta meu trading? (Diretriz Operacional)</label>
              <textarea id="wizTradingImplications" class="ep-form-textarea" placeholder="Ex: Reduzir exposição em setores sensíveis antes do comunicado...">${esc(d.tradingImplications)}</textarea>
            </div>

            <div class="ep-grid-2">
              <div class="ep-form-group">
                <label class="ep-form-label" for="wizImpactHeadline">Resumo do Impacto (Manchete)</label>
                <input type="text" id="wizImpactHeadline" class="ep-form-input" placeholder="Ex: Inclinação da Curva de Juros" value="${esc(d.marketImpactHeadline)}" />
              </div>
              <div class="ep-form-group">
                <label class="ep-form-label" for="wizImpactSummary">Detalhe do Fluxo</label>
                <input type="text" id="wizImpactSummary" class="ep-form-input" placeholder="Ex: Reprecificação em contratos futuros de juros" value="${esc(d.marketImpactSummary)}" />
              </div>
            </div>
          ` : ''}

          ${curStep === 3 ? `
            <div class="ep-grid-3">
              <div class="ep-form-group">
                <label class="ep-form-label" for="wizDirection">Direção Inicial</label>
                <select id="wizDirection" class="ep-form-select">
                  <option value="Alta" ${d.initialDirection === 'Alta' ? 'selected' : ''}>Alta ↗</option>
                  <option value="Baixa" ${d.initialDirection === 'Baixa' ? 'selected' : ''}>Baixa ↘</option>
                  <option value="Neutra" ${d.initialDirection === 'Neutra' ? 'selected' : ''}>Neutra / Lateral →</option>
                </select>
              </div>
              <div class="ep-form-group">
                <label class="ep-form-label" for="wizGap">Gap Inicial (%)</label>
                <input type="text" id="wizGap" class="ep-form-input" placeholder="Ex: -1.2%" value="${esc(d.gap)}" />
              </div>
              <div class="ep-form-group">
                <label class="ep-form-label" for="wizVolume">Volume</label>
                <input type="text" id="wizVolume" class="ep-form-input" placeholder="Ex: 1.9x média" value="${esc(d.volume)}" />
              </div>
            </div>

            <div class="ep-grid-2">
              <div class="ep-form-group">
                <label class="ep-form-label" for="wizAtr">ATR</label>
                <input type="text" id="wizAtr" class="ep-form-input" placeholder="Ex: 1.6x (Diário)" value="${esc(d.atr)}" />
              </div>
              <div class="ep-form-group">
                <label class="ep-form-label" for="wizDuration">Duração do Impacto</label>
                <input type="text" id="wizDuration" class="ep-form-input" placeholder="Ex: Múltiplos pregões" value="${esc(d.impactDuration)}" />
              </div>
            </div>

            <div class="ep-form-group">
              <label class="ep-form-label" for="wizLessons">Lição para o Futuro</label>
              <textarea id="wizLessons" class="ep-form-textarea" style="min-height:92px;" placeholder="Registre o aprendizado que poderá ajudar a interpretar acontecimentos semelhantes no futuro...">${esc(d.lessonsLearned)}</textarea>
            </div>
          ` : ''}
        </div>

        <div class="ep-stepped-modal-footer">
          <div>
            ${curStep > 1 ? `
              <button type="button" class="ep-btn-footer-prev" onclick="window.EventPlaybook.prevStep()">
                ← Voltar
              </button>
            ` : `
              <button type="button" class="ep-btn-footer-prev" onclick="document.getElementById('epSteppedModalContainer').remove()">
                Cancelar
              </button>
            `}
          </div>

          <div class="ep-modal-footer-right">
            ${curStep < 3 ? `
              <button type="button" class="ep-btn-subtle" onclick="window.EventPlaybook.saveFromModal()">
                Salvar Rápido
              </button>
              <button type="button" class="ep-btn-footer-next" onclick="window.EventPlaybook.nextStep()">
                Avançar →
              </button>
            ` : `
              <button type="button" class="ep-btn-footer-save" onclick="window.EventPlaybook.saveFromModal()">
                Salvar Evento ✓
              </button>
            `}
          </div>
        </div>
      </div>
    `;

    modalEl.querySelectorAll('input, select, textarea').forEach(el => {
      el.addEventListener('input', saveStepInputs);
      el.addEventListener('change', saveStepInputs);
    });
  }

  function saveStepInputs() {
    const d = modalWizardState.formData;

    const nameInput = document.getElementById('wizName');
    const dateInput = document.getElementById('wizDate');
    const timeInput = document.getElementById('wizTime');
    const countryInput = document.getElementById('wizCountry');
    const assetsInput = document.getElementById('wizAssets');

    if (nameInput) d.name = nameInput.value.trim();
    if (dateInput) {
      d.date = dateInput.value;
      d.eventDate = dateInput.value;
    }
    if (timeInput) {
      d.time = timeInput.value;
      d.eventTime = timeInput.value;
    }
    if (countryInput) d.country = countryInput.value.trim();
    if (assetsInput) d.affectedAssets = assetsInput.value.trim();

    const what = document.getElementById('wizWhatHappened');
    const imp = document.getElementById('wizTradingImplications');
    const hl = document.getElementById('wizImpactHeadline');
    const sm = document.getElementById('wizImpactSummary');

    if (what) d.whatHappened = what.value.trim();
    if (imp) d.tradingImplications = imp.value.trim();
    if (hl) d.marketImpactHeadline = hl.value.trim();
    if (sm) d.marketImpactSummary = sm.value.trim();

    const dir = document.getElementById('wizDirection');
    const gap = document.getElementById('wizGap');
    const vol = document.getElementById('wizVolume');
    const atr = document.getElementById('wizAtr');
    const dur = document.getElementById('wizDuration');
    const les = document.getElementById('wizLessons');

    if (dir) d.initialDirection = dir.value;
    if (gap) d.gap = gap.value.trim();
    if (vol) d.volume = vol.value.trim();
    if (atr) d.atr = atr.value.trim();
    if (dur) d.impactDuration = dur.value.trim();
    if (les) d.lessonsLearned = les.value.trim();
  }

  function goToStep(stepNum) {
    saveStepInputs();
    modalWizardState.currentStep = stepNum;
    renderModalWizard(Boolean(modalWizardState.eventToEdit));
  }

  function nextStep() {
    saveStepInputs();
    if (!modalWizardState.formData.name) {
      if (typeof window.showToast === 'function') window.showToast('Informe o título do evento antes de avançar.');
      else alert('Por favor, informe o título do evento antes de avançar.');
      return;
    }
    modalWizardState.currentStep = Math.min(3, modalWizardState.currentStep + 1);
    renderModalWizard(Boolean(modalWizardState.eventToEdit));
  }

  function prevStep() {
    saveStepInputs();
    modalWizardState.currentStep = Math.max(1, modalWizardState.currentStep - 1);
    renderModalWizard(Boolean(modalWizardState.eventToEdit));
  }

  function setModalCategory(cat) {
    saveStepInputs();
    modalWizardState.formData.category = cat;
    renderModalWizard(Boolean(modalWizardState.eventToEdit));
  }

  function setModalImpact(impactNum) {
    saveStepInputs();
    modalWizardState.formData.impact = impactNum;
    renderModalWizard(Boolean(modalWizardState.eventToEdit));
  }

  function saveFromModal() {
    saveStepInputs();
    const d = modalWizardState.formData;
    if (!d.name) {
      if (typeof window.showToast === 'function') window.showToast('Preencha o título do evento.');
      else alert('Por favor, preencha o título do evento.');
      return;
    }

    try {
      const isEditing = Boolean(modalWizardState.eventToEdit && modalWizardState.eventToEdit.id);
      let saved;
      if (isEditing) {
        saved = Model.updateEvent(modalWizardState.eventToEdit.id, d);
      } else {
        saved = Model.addEvent(d);
      }

      const modalEl = document.getElementById('epSteppedModalContainer');
      if (modalEl) modalEl.remove();

      state.selectedEventId = saved.id;
      const allEvents = Model.getAllEvents();
      state.events = Model.filterEvents(allEvents, state.filters);
      if (!state.events.some(e => e.id === saved.id)) {
        state.selectedCategory = 'Todos';
        state.filters.category = 'Todos';
        state.filters.search = '';
        state.filters.impact = '';
        state.filters.period = '';
        state.events = Model.filterEvents(allEvents, state.filters);
      }
      state.selectedEventId = saved.id;
      render();

      if (typeof window !== 'undefined') {
        if (window.StormAlert && typeof window.StormAlert.refresh === 'function') {
          window.StormAlert.refresh();
        }
        if (window.TodayCockpit && typeof window.TodayCockpit.render === 'function') {
          window.TodayCockpit.render();
        }
        if (typeof window.showToast === 'function') {
          window.showToast(isEditing ? 'Evento atualizado com sucesso!' : 'Evento criado com sucesso!', 'success');
        }
      }

      loadData().then(() => {
        if (saved && saved.id) state.selectedEventId = saved.id;
        render();
      }).catch(() => {});
    } catch (err) {
      if (typeof window.showToast === 'function') window.showToast(`Erro ao salvar evento: ${err.message}`);
      else alert(`Erro ao salvar evento: ${err.message}`);
    }
  }

  function openEditModal(id) {
    const ev = Model.getEventById(id);
    if (!ev) return;
    openCreateModal(ev);
  }

  function closeDeleteDialog() {
    const el = document.getElementById('epDeleteConfirmModal');
    if (el) el.remove();
  }

  function confirmDelete(id) {
    const ev = Model.getEventById(id);
    if (!ev) return;

    const screenshotsCount = Array.isArray(ev.screenshots) ? ev.screenshots.length : 0;
    let modalEl = document.getElementById('epDeleteConfirmModal');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'epDeleteConfirmModal';
      modalEl.className = 'ep-modal-backdrop';
      modalEl.setAttribute('role', 'dialog');
      modalEl.setAttribute('aria-modal', 'true');
      modalEl.onclick = e => { if (e.target === modalEl) closeDeleteDialog(); };
      document.body.appendChild(modalEl);
    }

    modalEl.innerHTML = `
      <div class="ep-stepped-modal ep-confirm-modal">
        <div class="ep-stepped-modal-header">
          <div class="ep-modal-title-col">
            <h3>Excluir evento do histórico?</h3>
            <p>${esc(ev.name)}</p>
          </div>
          <button type="button" class="ep-modal-close-btn" aria-label="Fechar" onclick="window.EventPlaybook.closeDeleteDialog()">✕</button>
        </div>
        <div class="ep-step-body">
          <p class="ep-confirm-copy">
            Esta ação removerá o registro do Playbook de Eventos e da visualização vinculada na Central de Mercado.
            ${screenshotsCount > 0 ? `Este evento possui <strong>${screenshotsCount} evidência(s) fotográfica(s)</strong> associada(s) que deixarão de aparecer no histórico.` : ''}
          </p>
        </div>
        <div class="ep-stepped-modal-footer">
          <button type="button" class="ep-btn-footer-prev" onclick="window.EventPlaybook.closeDeleteDialog()">Cancelar</button>
          <button type="button" class="ep-btn-danger-solid" onclick="window.EventPlaybook.executeDelete('${esc(ev.id)}')">Confirmar exclusão</button>
        </div>
      </div>
    `;
  }

  function executeDelete(id) {
    closeDeleteDialog();
    Model.deleteEvent(id);
    if (state.selectedEventId === id) state.selectedEventId = null;

    const allEvents = Model.getAllEvents();
    state.events = Model.filterEvents(allEvents, state.filters);
    if (state.events.length > 0) {
      state.selectedEventId = state.events[0].id;
    } else {
      state.selectedEventId = null;
      state.mobileView = 'list';
    }
    render();

    if (typeof window !== 'undefined') {
      if (window.StormAlert && typeof window.StormAlert.refresh === 'function') {
        window.StormAlert.refresh();
      }
      if (window.TodayCockpit && typeof window.TodayCockpit.render === 'function') {
        window.TodayCockpit.render();
      }
      if (typeof window.showToast === 'function') {
        window.showToast('Evento excluído com sucesso.', 'info');
      }
    }

    loadData().then(render).catch(() => {});
  }

  /* ==========================================================================
     EVIDENCE UPLOAD MODAL & ENRICHED LIGHTBOX
     ========================================================================== */
  function openEvidenceModal(eventId) {
    const ev = Model.getEventById(eventId);
    if (!ev) return;

    state.uploadingEvidence = false;
    state.uploadError = '';
    const defaultPhase = ['before', 'during', 'after', 'news', 'other'].includes(state.activeEvidencePhase)
      ? state.activeEvidencePhase
      : 'during';

    let modalEl = document.getElementById('epEvidenceModal');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'epEvidenceModal';
      modalEl.className = 'ep-modal-backdrop';
      modalEl.setAttribute('role', 'dialog');
      modalEl.setAttribute('aria-modal', 'true');
      document.body.appendChild(modalEl);
    }

    modalEl.innerHTML = `
      <div class="ep-stepped-modal" style="max-width:540px;">
        <div class="ep-stepped-modal-header">
          <div class="ep-modal-title-col">
            <h3>Adicionar Screenshot ou Evidência</h3>
            <p>${esc(ev.name)}</p>
          </div>
          <button type="button" class="ep-modal-close-btn" aria-label="Fechar" onclick="document.getElementById('epEvidenceModal').remove()">✕</button>
        </div>

        <div class="ep-step-body">
          <div id="epEvidenceStatus" class="ep-upload-status" role="status" aria-live="polite" hidden></div>

          <div class="ep-form-group">
            <label class="ep-form-label" for="eviPhase">Momento / Fase da Evidência</label>
            <select id="eviPhase" class="ep-form-select">
              <option value="before" ${defaultPhase === 'before' ? 'selected' : ''}>Antes do evento (Estrutura anterior)</option>
              <option value="during" ${defaultPhase === 'during' ? 'selected' : ''}>Durante o evento (Reação imediata / Gap)</option>
              <option value="after" ${defaultPhase === 'after' ? 'selected' : ''}>Depois do evento (Consolidação subsequente)</option>
              <option value="news" ${defaultPhase === 'news' ? 'selected' : ''}>Notícias e Comunicados Oficiais</option>
              <option value="other" ${defaultPhase === 'other' ? 'selected' : ''}>Outra evidência</option>
            </select>
          </div>

          <div class="ep-form-group">
            <label class="ep-form-label" for="eviCaption">Legenda da Imagem</label>
            <input type="text" id="eviCaption" class="ep-form-input" placeholder="Ex: Reação de abertura no gráfico de 15 minutos" />
          </div>

          <div class="ep-form-group">
            <label class="ep-form-label" for="eviFile">Arquivo de Imagem (PNG, JPG, WebP — máx. 20 MB)</label>
            <input type="file" id="eviFile" accept="image/*" class="ep-form-input" />
          </div>

          <div class="ep-form-group">
            <label class="ep-form-label" for="eviUrl">Ou URL direta da Imagem</label>
            <input type="url" id="eviUrl" class="ep-form-input" placeholder="https://..." />
          </div>
        </div>

        <div class="ep-stepped-modal-footer">
          <button type="button" class="ep-btn-footer-prev" onclick="document.getElementById('epEvidenceModal').remove()">
            Cancelar
          </button>
          <button type="button" id="epEvidenceSubmitBtn" class="ep-btn-footer-save" onclick="window.EventPlaybook.saveEvidence('${esc(eventId)}')">
            Salvar Evidência ✓
          </button>
        </div>
      </div>
    `;
  }

  function setEvidenceModalStatus(message, isError = false) {
    const box = document.getElementById('epEvidenceStatus');
    if (!box) return;
    if (!message) {
      box.hidden = true;
      box.textContent = '';
      box.className = 'ep-upload-status';
      return;
    }
    box.hidden = false;
    box.textContent = message;
    box.className = `ep-upload-status ${isError ? 'is-error' : 'is-progress'}`;
  }

  async function saveEvidence(eventId) {
    if (state.uploadingEvidence) return;

    const phaseSelect = document.getElementById('eviPhase');
    const captionInput = document.getElementById('eviCaption');
    const fileInput = document.getElementById('eviFile');
    const urlInput = document.getElementById('eviUrl');
    const submitBtn = document.getElementById('epEvidenceSubmitBtn');

    const type = phaseSelect ? phaseSelect.value : 'during';
    const caption = captionInput ? captionInput.value.trim() : '';
    let imageUrl = urlInput ? urlInput.value.trim() : '';

    state.uploadingEvidence = true;
    setEvidenceModalStatus('');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Processando…';
    }

    try {
      if (fileInput && fileInput.files && fileInput.files[0]) {
        const file = fileInput.files[0];
        if (file.type && !file.type.startsWith('image/')) {
          throw new Error('Selecione um arquivo de imagem válido (PNG, JPG ou WebP).');
        }
        if (file.size > MAX_IMAGE_BYTES) {
          throw new Error('O arquivo ultrapassa o limite máximo de 20 MB.');
        }
        setEvidenceModalStatus('Lendo e preparando a imagem original…', false);
        imageUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
          reader.readAsDataURL(file);
        });
      }

      if (!imageUrl) {
        throw new Error('Selecione um arquivo de imagem ou informe uma URL válida.');
      }

      Model.addScreenshotToEvent(eventId, {
        type,
        caption: caption || 'Evidência gráfica',
        url: imageUrl
      });

      const modalEl = document.getElementById('epEvidenceModal');
      if (modalEl) modalEl.remove();

      // Atualiza imediatamente a galeria preservando o estado do evento
      const allEvents = Model.getAllEvents();
      state.events = Model.filterEvents(allEvents, state.filters);
      state.selectedEventId = eventId;
      render();

      if (typeof window.showToast === 'function') {
        window.showToast('Evidência adicionada com sucesso.', 'success');
      }

      loadData().then(() => {
        state.selectedEventId = eventId;
        render();
      }).catch(() => {});
    } catch (err) {
      setEvidenceModalStatus(err?.message || 'Não foi possível salvar a evidência.', true);
    } finally {
      state.uploadingEvidence = false;
      if (submitBtn && submitBtn.isConnected) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Salvar Evidência ✓';
      }
    }
  }

  function closeLightbox() {
    state.lightbox = { open: false, eventId: null, screenshotId: null };
    const lb = document.getElementById('epLightbox');
    if (lb) lb.remove();
  }

  function openLightboxById(eventId, screenshotId) {
    const ev = Model.getEventById(eventId) || state.events.find(e => e.id === eventId);
    if (!ev || !Array.isArray(ev.screenshots)) return;

    const list = state.activeEvidencePhase === 'all'
      ? ev.screenshots
      : ev.screenshots.filter(s => s.type === state.activeEvidencePhase);
    const activeList = list.length ? list : ev.screenshots;
    const index = activeList.findIndex(s => s.id === screenshotId);
    const target = index >= 0 ? activeList[index] : activeList[0];
    if (!target) return;

    state.lightbox = { open: true, eventId: ev.id, screenshotId: target.id };

    const phaseNames = {
      before: 'Antes do evento',
      during: 'Durante o evento',
      after: 'Depois do evento',
      news: 'Notícias e comunicados',
      other: 'Outra evidência'
    };

    const prevItem = index > 0 ? activeList[index - 1] : null;
    const nextItem = index >= 0 && index < activeList.length - 1 ? activeList[index + 1] : null;
    const isApiUrl = String(target.url || '').startsWith('/api/event-playbook/attachments/');
    const createdLabel = formatShortDateTime(target.createdAt);

    let lb = document.getElementById('epLightbox');
    if (!lb) {
      lb = document.createElement('div');
      lb.id = 'epLightbox';
      lb.className = 'ep-modal-backdrop ep-lightbox-backdrop';
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-modal', 'true');
      lb.onclick = e => {
        if (e.target === lb) closeLightbox();
      };
      document.body.appendChild(lb);
    }

    lb.innerHTML = `
      <div class="ep-lightbox-shell">
        <header class="ep-lightbox-header">
          <div class="ep-lightbox-meta">
            <span class="ep-evidence-phase-badge is-inline">${esc(phaseNames[target.type] || 'Evidência')}</span>
            <strong>${esc(target.caption || ev.name)}</strong>
            <span class="ep-lightbox-sub">${esc(ev.name)}${createdLabel ? ` · ${esc(createdLabel)}` : ''} · ${index + 1} de ${activeList.length}</span>
          </div>
          <div class="ep-lightbox-actions">
            <button type="button" class="ep-btn-subtle danger" onclick="window.EventPlaybook.confirmDeleteScreenshot('${esc(ev.id)}', '${esc(target.id)}')">Remover</button>
            <button type="button" class="ep-modal-close-btn ep-lightbox-close" aria-label="Fechar visualização ampliada" onclick="window.EventPlaybook.closeLightbox()">✕</button>
          </div>
        </header>

        <div class="ep-lightbox-stage">
          ${prevItem ? `<button type="button" class="ep-lightbox-nav prev" aria-label="Evidência anterior" onclick="window.EventPlaybook.openLightboxById('${esc(ev.id)}', '${esc(prevItem.id)}')">‹</button>` : ''}
          <div class="ep-media-frame ep-lightbox-media">
            <img
              ${isApiUrl ? `data-api-src="${esc(target.url)}"` : `src="${esc(target.url)}"`}
              data-orig-src="${esc(target.url)}"
              alt="${esc(target.caption || ev.name)}"
              class="ep-lightbox-img"
              onerror="window.EventPlaybook.handleImageError(this)" />
            <div class="ep-media-error-fallback">
              <span>Não foi possível carregar a imagem original.</span>
              <button type="button" class="ep-btn-subtle" onclick="window.EventPlaybook.retryImage(this)">Tentar novamente</button>
            </div>
          </div>
          ${nextItem ? `<button type="button" class="ep-lightbox-nav next" aria-label="Próxima evidência" onclick="window.EventPlaybook.openLightboxById('${esc(ev.id)}', '${esc(nextItem.id)}')">›</button>` : ''}
        </div>
      </div>
    `;

    hydratePendingAttachments(lb);
  }

  function confirmDeleteScreenshot(eventId, screenshotId) {
    if (!confirm('Remover esta evidência fotográfica do evento?')) return;
    try {
      Model.removeScreenshotFromEvent(eventId, screenshotId);
      closeLightbox();
      const allEvents = Model.getAllEvents();
      state.events = Model.filterEvents(allEvents, state.filters);
      state.selectedEventId = eventId;
      render();
      if (typeof window.showToast === 'function') {
        window.showToast('Evidência removida.', 'info');
      }
    } catch (err) {
      if (typeof window.showToast === 'function') window.showToast(err.message || 'Erro ao remover evidência.');
    }
  }

  function openLightbox(url, caption = '') {
    let lb = document.getElementById('epLightbox');
    if (!lb) {
      lb = document.createElement('div');
      lb.id = 'epLightbox';
      lb.className = 'ep-modal-backdrop ep-lightbox-backdrop';
      lb.onclick = e => { if (e.target === lb) closeLightbox(); };
      document.body.appendChild(lb);
    }

    lb.innerHTML = `
      <div class="ep-lightbox-shell">
        <header class="ep-lightbox-header">
          <div class="ep-lightbox-meta">
            <strong>${esc(caption || 'Evidência fotográfica')}</strong>
          </div>
          <button type="button" class="ep-modal-close-btn ep-lightbox-close" aria-label="Fechar" onclick="window.EventPlaybook.closeLightbox()">✕</button>
        </header>
        <div class="ep-lightbox-stage">
          <div class="ep-media-frame ep-lightbox-media">
            <img src="${esc(url)}" data-orig-src="${esc(url)}" alt="${esc(caption)}" class="ep-lightbox-img" onerror="window.EventPlaybook.handleImageError(this)" />
            <div class="ep-media-error-fallback">
              <span>Não foi possível carregar a imagem.</span>
              <button type="button" class="ep-btn-subtle" onclick="window.EventPlaybook.retryImage(this)">Tentar novamente</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        if (state.lightbox.open || document.getElementById('epLightbox')) {
          closeLightbox();
        } else if (document.getElementById('epDeleteConfirmModal')) {
          closeDeleteDialog();
        } else if (document.getElementById('epEvidenceModal')) {
          document.getElementById('epEvidenceModal').remove();
        } else if (document.getElementById('epSteppedModalContainer')) {
          document.getElementById('epSteppedModalContainer').remove();
        }
      }
    });
  }

  // Public Interface (100% retrocompatível)
  const api = {
    render: () => {
      if (Model && typeof Model.getAllEvents === 'function') {
        const localEvents = Model.getAllEvents();
        state.events = Model.filterEvents(localEvents, state.filters);
        if (state.events.length > 0 && (!state.selectedEventId || !state.events.some(e => e.id === state.selectedEventId))) {
          state.selectedEventId = state.events[0].id;
        }
        render();
      }
      return loadData().then(render).catch(() => {});
    },
    selectEvent,
    showMobileList,
    setCategory,
    applyFilters,
    onSearchInput,
    clearFilters,
    retryLoad,
    setEvidencePhase,
    toggleLongText,
    handleImageError,
    retryImage,
    openCreateModal,
    openEditModal,
    confirmDelete,
    executeDelete,
    closeDeleteDialog,
    openEvidenceModal,
    saveEvidence,
    openLightbox,
    openLightboxById,
    closeLightbox,
    confirmDeleteScreenshot,
    goToStep,
    nextStep,
    prevStep,
    setModalCategory,
    setModalImpact,
    saveFromModal
  };

  root.EventPlaybook = api;

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      const rootEl = document.getElementById('eventPlaybookRoot');
      if (rootEl && rootEl.closest('.page.active')) {
        api.render();
      }
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
