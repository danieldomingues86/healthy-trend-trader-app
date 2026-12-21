/* Vieses & Armadilhas Mentais — Experiência Visual, Interativa e Modal de Detalhes */
(function () {
  'use strict';

  const Model =
    (typeof window !== 'undefined' && window.MentalBiasesModel) ||
    (typeof require === 'function' ? require('./mental-biases-model.js') : null);

  if (!Model) return;

  const HERO_SAGE_ART = 'assets/mental-biases/hero-sage.jpg';
  const BANNER_BRAIN_ART = 'assets/mental-biases/banner-brain.jpg';
  const BANNER_CHART_ART = 'assets/mental-biases/banner-chart.jpg';

  const FEATURED_ITEMS = Object.freeze([
    {
      id: 'bias-need-to-be-right',
      art: 'assets/mental-biases/featured-chess.jpg',
      title: 'Necessidade de Ter Razão',
      summary: 'Apegue-se menos a ter razão e mais à disciplina do processo para proteger o capital.',
      risk: 'high'
    },
    {
      id: 'bias-loss-aversion',
      art: 'assets/mental-biases/featured-hourglass.jpg',
      title: 'Aversão à Perda',
      summary: 'O medo de perder pode travar boas operações e sabotar sua consistência no longo prazo.',
      risk: 'high'
    },
    {
      id: 'bias-overconfidence',
      art: 'assets/mental-biases/featured-brain.jpg',
      title: 'Excesso de Confiança',
      summary: 'Acreditar que você tem mais controle do que realmente tem sobre o mercado.',
      risk: 'med'
    }
  ]);

  // Mapeamento visual exclusivo para os 19 conteúdos reais (zero cards sem imagem)
  const ITEM_ART_MAP = Object.freeze({
    'bias-fomo': 'assets/mental-biases/card-rocket.jpg',
    'emotion-medo': 'assets/emotion-medo.jpg',
    'emotion-ansiedade': 'assets/emotion-ansiedade.jpg',
    'trap-perseguir-preco': 'assets/mental-biases/card-herd.jpg',
    'trap-sair-cedo-vencedor': 'assets/mental-biases/card-crown.jpg',
    'bias-revenge-trading': 'assets/bias-revenge-trading.jpg',
    'emotion-euforia': 'assets/emotion-euforia.jpg',
    'emotion-frustracao': 'assets/emotion-frustracao.jpg',
    'emotion-impaciencia': 'assets/mental-biases/card-clock.jpg',
    'trap-aumentar-risco-pos-perda': 'assets/mental-biases/card-chain.jpg',
    'trap-interferencia-ordem': 'assets/mental-biases/card-anchor.jpg',
    'trap-tedio-adrenalina': 'assets/mental-biases/card-chair.jpg',
    'trap-estresse-emocional': 'assets/mental-biases/card-mask.jpg',
    'bias-overconfidence': 'assets/mental-biases/featured-brain.jpg',
    'bias-recency-bias': 'assets/mental-biases/card-calendar.jpg',
    'bias-need-to-be-right': 'assets/mental-biases/featured-chess.jpg',
    'trap-operar-sem-setup': 'assets/mental-biases/card-bulb.jpg',
    'bias-loss-aversion': 'assets/mental-biases/featured-hourglass.jpg',
    'emotion-ganancia': 'assets/emotion-ganancia.jpg'
  });

  const RISK_MAP = Object.freeze({
    'bias-fomo': 'high',
    'emotion-medo': 'high',
    'emotion-ansiedade': 'med',
    'trap-perseguir-preco': 'high',
    'trap-sair-cedo-vencedor': 'med',
    'bias-revenge-trading': 'high',
    'emotion-euforia': 'high',
    'emotion-frustracao': 'med',
    'emotion-impaciencia': 'med',
    'trap-aumentar-risco-pos-perda': 'high',
    'trap-interferencia-ordem': 'med',
    'trap-tedio-adrenalina': 'low',
    'trap-estresse-emocional': 'high',
    'bias-overconfidence': 'med',
    'bias-recency-bias': 'med',
    'bias-need-to-be-right': 'high',
    'trap-operar-sem-setup': 'high',
    'bias-loss-aversion': 'high',
    'emotion-ganancia': 'med'
  });

  const RISK_LABELS = Object.freeze({
    high: 'ALTO RISCO',
    med: 'MÉDIO RISCO',
    low: 'BAIXO RISCO'
  });

  const SHORT_CAT_LABELS = Object.freeze({
    'fear-anxiety': 'Medo & Ansiedade',
    'impulsivity-reaction': 'Impulsividade',
    'judgment-biases': 'Julgamento',
    'outcome-traps': 'Resultados'
  });

  const viewState = {
    category: 'all',
    kind: 'all',
    query: '',
    favoritesOnly: false,
    studiedOnly: false,
    focusItemId: null,
    modalItemId: null
  };

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  function getDualStorage() {
    return {
      getItem(key) {
        try {
          if (typeof window !== 'undefined' && window.healthyTrendWorkspace?.storage) {
            const wsVal = window.healthyTrendWorkspace.storage.getItem(key);
            if (wsVal != null) return wsVal;
          }
        } catch (_) {}
        try {
          if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
        } catch (_) {}
        return null;
      },
      setItem(key, value) {
        try {
          if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
        } catch (_) {}
        try {
          if (typeof window !== 'undefined' && window.healthyTrendWorkspace?.storage) {
            window.healthyTrendWorkspace.storage.setItem(key, value);
          }
        } catch (_) {}
      }
    };
  }

  function normalizeTheme(rawTheme) {
    const raw = String(rawTheme || '').trim().toLowerCase();
    if (raw === 'white' || raw === 'light' || raw === 'luz' || raw === 'healthy' || raw === 'pigeon') {
      return 'white';
    }
    return 'black';
  }

  function getActiveTheme() {
    if (typeof document !== 'undefined') {
      const attr =
        document.documentElement?.getAttribute('data-theme') ||
        document.body?.getAttribute('data-theme') ||
        document.documentElement?.dataset?.theme ||
        document.body?.dataset?.theme;
      if (attr) return normalizeTheme(attr);
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('healthy-trend-theme');
        if (saved) return normalizeTheme(saved);
      }
    } catch (_) {}
    return 'black';
  }

  function resolveItemArt(item) {
    return ITEM_ART_MAP[item.id] || item.image || 'assets/mental-biases/card-target.jpg';
  }

  function resolveRisk(item) {
    return RISK_MAP[item.id] || 'med';
  }

  function syncThemeAssets(explicitTheme) {
    if (typeof document === 'undefined') return 'black';
    const theme = normalizeTheme(explicitTheme || getActiveTheme());
    const shell = document.querySelector('#mentalBiasesRoot .mb-shell');
    if (shell) shell.setAttribute('data-mb-theme', theme);
    const heroImg = document.querySelector('#mentalBiasesRoot [data-mb-hero-art]');
    if (heroImg) heroImg.setAttribute('data-active-theme', theme);
    return theme;
  }

  function readUserState() {
    return Model.loadUserState(getDualStorage());
  }

  function writeUserState(nextState) {
    Model.saveUserState(getDualStorage(), nextState);
  }

  function icons() {
    return {
      lotus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c2 3 3 6 3 9a3 3 0 0 1-6 0c0-3 1-6 3-9z"/><path d="M12 12c-3-1-6-1-9 1 2 3 5 5 9 5s7-2 9-5c-3-2-6-2-9-1z"/></svg>',
      target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
      shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
      cog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>',
      trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/></svg>',
      search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
      layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>'
    };
  }

  function renderFeaturedSection() {
    const ic = icons();
    const cards = FEATURED_ITEMS.map((entry) => {
      const item = Model.ITEMS.find((i) => i.id === entry.id);
      if (!item) return '';
      return `
        <button type="button" class="mb-featured-card" data-mb-open="${esc(item.id)}" aria-label="Abrir detalhes de ${esc(entry.title)}">
          <img class="mb-featured-art" src="${esc(entry.art)}" alt="" aria-hidden="true" loading="lazy" />
          <span class="mb-featured-scrim" aria-hidden="true"></span>
          <div class="mb-featured-body">
            <h3 class="mb-featured-title">${esc(entry.title)}</h3>
            <p class="mb-featured-desc">${esc(entry.summary)}</p>
            <div class="mb-featured-foot">
              <span class="mb-risk-solid ${entry.risk}">${RISK_LABELS[entry.risk]}</span>
              <span class="mb-arrow-orb" aria-hidden="true">→</span>
            </div>
          </div>
        </button>
      `;
    }).join('');

    return `
      <section class="mb-featured-section" aria-label="Vieses em destaque">
        <div class="mb-section-head">
          <div class="mb-section-title-group">
            <span class="mb-section-icon" aria-hidden="true">${ic.lotus}</span>
            <div>
              <h2 class="mb-section-title">Em Destaque</h2>
              <p class="mb-section-sub">Os vieses mais críticos e comuns no trading.</p>
            </div>
          </div>
        </div>
        <div class="mb-featured-grid">${cards}</div>
      </section>
    `;
  }

  function renderTile(item, favSet, studiedSet) {
    const risk = resolveRisk(item);
    const art = resolveItemArt(item);
    const isFav = favSet.has(item.id);
    const isStudied = studiedSet.has(item.id);

    return `
      <button
        type="button"
        class="mb-tile ${isStudied ? 'is-studied' : ''}"
        data-mb-item="${esc(item.id)}"
        data-mb-open="${esc(item.id)}"
        data-mb-kind="${esc(item.kind)}"
        data-mb-category="${esc(item.category)}"
        aria-label="Explorar ${esc(item.name)}"
      >
        <span class="mb-tile-thumb">
          <img src="${esc(art)}" alt="${esc(item.name)}" loading="lazy" decoding="async" />
        </span>
        <span class="mb-tile-body">
          <span class="mb-tile-title">${esc(item.name)}</span>
          <span class="mb-tile-meta">
            <span class="mb-risk-pill ${risk}">${RISK_LABELS[risk]}</span>
            ${isFav ? '<span class="mb-tile-mark" title="Favorito" aria-label="Favorito">★</span>' : ''}
            ${isStudied ? '<span class="mb-tile-mark" title="Revisado" aria-label="Revisado">✓</span>' : ''}
          </span>
        </span>
        <span class="mb-tile-arrow" aria-hidden="true">→</span>
      </button>
    `;
  }

  function renderDetailModal(item, userState, filteredItems) {
    if (!item) return '';
    const kindMeta = Model.CONTENT_KINDS[item.kind] || Model.CONTENT_KINDS.bias;
    const risk = resolveRisk(item);
    const art = resolveItemArt(item);
    const isFav = userState.favorites.includes(item.id);
    const isStudied = userState.studied.includes(item.id);

    const idx = filteredItems.findIndex((x) => x.id === item.id);
    const prevItem = idx > 0 ? filteredItems[idx - 1] : null;
    const nextItem = idx >= 0 && idx < filteredItems.length - 1 ? filteredItems[idx + 1] : null;

    const signalsHtml = Array.isArray(item.behaviorSignals) && item.behaviorSignals.length > 0
      ? `
        <div class="mb-detail-block impact">
          <div class="mb-detail-label">⚠ ${esc(kindMeta.signalsLabel || 'Como Aparece no Comportamento do Trader')}</div>
          <ul class="mb-detail-list">${item.behaviorSignals.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        </div>
      `
      : '';

    const impactHtml = item.decisionImpact
      ? `
        <div class="mb-detail-block impact">
          <div class="mb-detail-label">⚠ ${esc(kindMeta.consequenceLabel || 'Consequências na Tomada de Decisão')}</div>
          <p>${esc(item.decisionImpact)}</p>
        </div>
      `
      : '';

    const preventionHtml = Array.isArray(item.prevention) && item.prevention.length > 0
      ? `
        <div class="mb-detail-block defense">
          <div class="mb-detail-label">🛡 ${esc(kindMeta.preventionLabel || 'Como Reconhecer e Evitar')}</div>
          <ul class="mb-detail-list">${item.prevention.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
        </div>
      `
      : '';

    const practiceHtml = item.practiceLink
      ? `
        <button type="button" class="mb-practice-btn" data-mb-practice="${esc(item.id)}">
          <span>${esc(item.practiceLink.label)}</span>
          <span aria-hidden="true">→</span>
        </button>
      `
      : '';

    return `
      <div class="mb-modal-backdrop" data-mb-close-backdrop="true" role="dialog" aria-modal="true" aria-labelledby="mbModalTitle">
        <div class="mb-modal">
          <div class="mb-modal-hero">
            <img src="${esc(art)}" alt="${esc(item.name)}" />
            <button type="button" class="mb-modal-close" data-mb-close="true" aria-label="Fechar detalhes">×</button>
            <div class="mb-modal-head-copy">
              <div class="mb-modal-badges">
                <span class="mb-risk-solid ${risk === 'low' ? 'med' : risk}">${RISK_LABELS[risk]}</span>
                <span class="mb-modal-kind">${esc(kindMeta.label)}</span>
              </div>
              <h2 id="mbModalTitle">${esc(item.name)}</h2>
              ${item.secondaryName ? `<div class="mb-modal-sub">${esc(item.secondaryName)}</div>` : ''}
            </div>
          </div>

          <div class="mb-modal-body">
            <div class="mb-modal-actions">
              <button type="button" class="mb-modal-action-btn ${isFav ? 'active' : ''}" data-mb-fav="${esc(item.id)}">
                ${isFav ? '★ Favoritado' : '☆ Favoritar'}
              </button>
              <button type="button" class="mb-modal-action-btn ${isStudied ? 'active' : ''}" data-mb-studied="${esc(item.id)}">
                ${isStudied ? '✓ Revisado' : '○ Marcar como revisado'}
              </button>
            </div>

            <div class="mb-detail-block">
              <div class="mb-detail-label">${esc(kindMeta.explanationLabel || 'Análise Psicológica')}</div>
              <p>${esc(item.explanation)}</p>
            </div>

            ${signalsHtml}
            ${impactHtml}
            ${preventionHtml}
            ${practiceHtml}
          </div>

          <div class="mb-modal-footer">
            <button type="button" class="mb-nav-btn" ${prevItem ? `data-mb-open="${esc(prevItem.id)}"` : 'disabled'}>← Anterior</button>
            <button type="button" class="mb-nav-btn" ${nextItem ? `data-mb-open="${esc(nextItem.id)}"` : 'disabled'}>Próximo →</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderHtml() {
    const ic = icons();
    const theme = getActiveTheme();
    const userState = readUserState();
    const counts = Model.getCounts(userState);
    const favSet = new Set(userState.favorites);
    const studiedSet = new Set(userState.studied);

    const filtered = Model.filterItems({
      category: viewState.category,
      kind: viewState.kind,
      query: viewState.query,
      favoritesOnly: viewState.favoritesOnly,
      studiedOnly: viewState.studiedOnly,
      userState
    });

    const activeModalItem = viewState.modalItemId
      ? Model.ITEMS.find((x) => x.id === viewState.modalItemId) || null
      : null;

    const showFeatured = viewState.category === 'all' && !viewState.query && !viewState.favoritesOnly && !viewState.studiedOnly;

    const catPills = [
      `<button type="button" class="mb-filter-pill ${viewState.category === 'all' ? 'active' : ''}" data-mb-cat="all">Todos (${counts.total})</button>`,
      ...Model.CATEGORIES.map((cat) => `
        <button type="button" class="mb-filter-pill ${viewState.category === cat.id ? 'active' : ''}" data-mb-cat="${esc(cat.id)}">
          ${esc(SHORT_CAT_LABELS[cat.id] || cat.shortLabel)} (${counts.byCategory[cat.id] || 0})
        </button>
      `)
    ].join('');

    const catalogHtml = filtered.length > 0
      ? filtered.map((item) => renderTile(item, favSet, studiedSet)).join('')
      : '<div class="mb-empty">Nenhum viés ou armadilha encontrado para o filtro atual. Limpe a busca ou troque de categoria.</div>';

    return `
      <div class="mb-shell" data-mb-theme="${theme}">
        <div class="mb-hero-wrap">
          <section class="mb-hero" aria-label="Vieses & Armadilhas Mentais">
            <img class="mb-hero-art" data-mb-hero-art="true" data-active-theme="${theme}" src="${HERO_SAGE_ART}" alt="" aria-hidden="true" />
            <div class="mb-hero-scrim" aria-hidden="true"></div>
            <div class="mb-hero-content">
              <div class="mb-hero-toprow">
                <button type="button" class="mb-back-btn" data-mb-back="true">← Mentalidade</button>
                <span class="mb-hero-eyebrow">${ic.lotus} Mentalidade do Trader</span>
              </div>
              <h1 class="mb-hero-title">Vieses &amp; <em>Armadilhas Mentais</em></h1>
              <p class="mb-hero-desc">Conheça os principais vieses cognitivos que influenciam suas decisões no trading e aprenda a identificá-los e neutralizá-los na prática.</p>
            </div>
          </section>

          <div class="mb-journey-strip" aria-label="Jornada de aprendizagem">
            <div class="mb-journey-step">
              <span class="mb-journey-icon" aria-hidden="true">${ic.target}</span>
              <span class="mb-journey-label">Reconheça<small>o viés</small></span>
            </div>
            <div class="mb-journey-step">
              <span class="mb-journey-icon" aria-hidden="true">${ic.shield}</span>
              <span class="mb-journey-label">Entenda<small>o impacto</small></span>
            </div>
            <div class="mb-journey-step">
              <span class="mb-journey-icon" aria-hidden="true">${ic.cog}</span>
              <span class="mb-journey-label">Aplique<small>estratégias</small></span>
            </div>
            <div class="mb-journey-step">
              <span class="mb-journey-icon" aria-hidden="true">${ic.trend}</span>
              <span class="mb-journey-label">Evolua sua<small>mentalidade</small></span>
            </div>
          </div>
        </div>

        <div class="mb-toolbar">
          <div class="mb-filter-tabs" role="tablist" aria-label="Filtrar por categoria">${catPills}</div>
          <div class="mb-toolbar-right">
            <button type="button" class="mb-chip-toggle ${viewState.favoritesOnly ? 'active' : ''}" data-mb-toggle="favoritesOnly">
              ★ Favoritos (${userState.favorites.length})
            </button>
            <button type="button" class="mb-chip-toggle ${viewState.studiedOnly ? 'active' : ''}" data-mb-toggle="studiedOnly">
              ✓ Revisados (${userState.studied.length})
            </button>
            <div class="mb-search-wrap">
              ${ic.search}
              <input
                type="search"
                class="mb-search-input"
                data-mb-search="true"
                placeholder="Buscar viés ou armadilha..."
                value="${esc(viewState.query)}"
                aria-label="Buscar viés ou armadilha"
              />
            </div>
          </div>
        </div>

        ${showFeatured ? renderFeaturedSection() : ''}

        <section class="mb-catalog-section" aria-label="Catálogo completo de vieses e armadilhas">
          <div class="mb-section-head">
            <div class="mb-section-title-group">
              <span class="mb-section-icon" aria-hidden="true">${ic.layers}</span>
              <div>
                <h2 class="mb-section-title">Todos os Vieses e Armadilhas</h2>
              </div>
            </div>
            <span class="mb-count-pill">${filtered.length} ${filtered.length === 1 ? 'item' : 'itens'}</span>
          </div>
          <div class="mb-catalog-grid">${catalogHtml}</div>
        </section>

        <section class="mb-closing-banner" aria-label="Consciência é Vantagem Competitiva">
          <img class="mb-closing-brain" src="${BANNER_BRAIN_ART}" alt="" aria-hidden="true" loading="lazy" />
          <div class="mb-closing-copy">
            <h2>Consciência é <em>Vantagem Competitiva</em></h2>
            <p>Entender seus vieses e armadilhas mentais é tão importante quanto dominar a análise técnica. Um trader consciente toma decisões mais racionais, consistentes e lucrativas.</p>
          </div>
          <img class="mb-closing-chart" src="${BANNER_CHART_ART}" alt="" aria-hidden="true" loading="lazy" />
        </section>

        ${renderDetailModal(activeModalItem, userState, filtered)}
      </div>
    `;
  }

  function bindEvents(root) {
    if (!root || root._mbBound) return;
    root._mbBound = true;

    root.addEventListener('click', (event) => {
      const target = event.target;
      if (!target || typeof target.closest !== 'function') return;

      if (target.closest('[data-mb-back]')) {
        if (typeof window.go === 'function') window.go('mindset');
        return;
      }

      if (target.closest('[data-mb-close]') || target.getAttribute('data-mb-close-backdrop') === 'true') {
        viewState.modalItemId = null;
        renderMentalBiases();
        return;
      }

      const openBtn = target.closest('[data-mb-open]');
      if (openBtn) {
        viewState.modalItemId = openBtn.getAttribute('data-mb-open');
        renderMentalBiases();
        return;
      }

      const catBtn = target.closest('[data-mb-cat]');
      if (catBtn) {
        viewState.category = catBtn.getAttribute('data-mb-cat') || 'all';
        viewState.kind = 'all';
        renderMentalBiases();
        return;
      }

      const toggleBtn = target.closest('[data-mb-toggle]');
      if (toggleBtn) {
        const key = toggleBtn.getAttribute('data-mb-toggle');
        if (key === 'favoritesOnly' || key === 'studiedOnly') {
          viewState[key] = !viewState[key];
          renderMentalBiases();
        }
        return;
      }

      const favBtn = target.closest('[data-mb-fav]');
      if (favBtn) {
        const id = favBtn.getAttribute('data-mb-fav');
        const state = readUserState();
        state.favorites = Model.toggleListEntry(state.favorites, id);
        writeUserState(state);
        renderMentalBiases();
        return;
      }

      const studiedBtn = target.closest('[data-mb-studied]');
      if (studiedBtn) {
        const id = studiedBtn.getAttribute('data-mb-studied');
        const state = readUserState();
        state.studied = Model.toggleListEntry(state.studied, id);
        writeUserState(state);
        renderMentalBiases();
        return;
      }

      const practiceBtn = target.closest('[data-mb-practice]');
      if (practiceBtn) {
        const id = practiceBtn.getAttribute('data-mb-practice');
        const item = Model.ITEMS.find((x) => x.id === id);
        if (item?.practiceLink?.route && typeof window.go === 'function') {
          viewState.modalItemId = null;
          window.go(item.practiceLink.route);
        }
      }
    });

    root.addEventListener('input', (event) => {
      const input = event.target;
      if (!input || !input.matches || !input.matches('[data-mb-search]')) return;
      viewState.query = input.value || '';
      const pos = input.selectionStart || viewState.query.length;
      renderMentalBiases();
      const nextInput = root.querySelector('[data-mb-search]');
      if (nextInput && typeof nextInput.focus === 'function') {
        nextInput.focus();
        try { nextInput.setSelectionRange(pos, pos); } catch (_) {}
      }
    });
  }

  function renderMentalBiases(initialFilter) {
    if (typeof document === 'undefined') return;
    const root = document.getElementById('mentalBiasesRoot');
    if (!root) return;

    if (typeof initialFilter === 'string' && initialFilter.trim()) {
      const resolved = Model.resolveInitialFilter(initialFilter);
      viewState.category = resolved.category || 'all';
      viewState.kind = resolved.kind || 'all';
      viewState.focusItemId = resolved.focusItemId || null;
      viewState.modalItemId = resolved.focusItemId || null;
      viewState.favoritesOnly = false;
      viewState.studiedOnly = false;
    }

    root.innerHTML = renderHtml();
    bindEvents(root);
    syncThemeAssets();
  }

  function openMentalBiases(filterOrId) {
    if (typeof window !== 'undefined' && typeof window.go === 'function') {
      window.go('mentalbiases');
    }
    renderMentalBiases(filterOrId || 'all');
  }

  if (typeof window !== 'undefined') {
    window.renderMentalBiases = renderMentalBiases;
    window.openMentalBiases = openMentalBiases;
    window.syncMentalBiasesTheme = syncThemeAssets;

    if (typeof window.addEventListener === 'function') {
      window.addEventListener('healthyTrend:themeChange', (event) => {
        syncThemeAssets(event?.detail?.theme);
      });
      window.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && viewState.modalItemId) {
          viewState.modalItemId = null;
          renderMentalBiases();
        }
      });
    }
  }
})();
