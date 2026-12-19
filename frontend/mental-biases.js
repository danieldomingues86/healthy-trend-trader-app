/* Vieses & Armadilhas Mentais — Experiência Dedicada de Consulta e Aprendizado */
(function () {
  'use strict';

  const Model =
    (typeof window !== 'undefined' && window.MentalBiasesModel) ||
    (typeof require === 'function' ? require('./mental-biases-model.js') : null);

  if (!Model) return;

  const HERO_ASSETS = Object.freeze({
    black: 'assets/mindset/cards/biases-black.jpg',
    white: 'assets/mindset/cards/biases-white.jpg'
  });

  const viewState = {
    category: 'all',
    kind: 'all',
    query: '',
    favoritesOnly: false,
    studiedOnly: false,
    focusItemId: null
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

  function resolveHeroArt(explicitTheme) {
    const theme = normalizeTheme(explicitTheme || getActiveTheme());
    return theme === 'white' ? HERO_ASSETS.white : HERO_ASSETS.black;
  }

  function syncThemeAssets(explicitTheme) {
    if (typeof document === 'undefined') return 'black';
    const theme = normalizeTheme(explicitTheme || getActiveTheme());
    const shell = document.querySelector('#mentalBiasesRoot .mb-shell');
    if (shell) {
      shell.setAttribute('data-mb-theme', theme);
    }
    const heroImg = document.querySelector('#mentalBiasesRoot [data-mb-hero-art]');
    if (heroImg) {
      const nextSrc = resolveHeroArt(theme);
      if (heroImg.getAttribute('src') !== nextSrc) {
        heroImg.setAttribute('src', nextSrc);
      }
      heroImg.setAttribute('data-active-theme', theme);
    }
    return theme;
  }

  function readUserState() {
    return Model.loadUserState(getDualStorage());
  }

  function writeUserState(nextState) {
    Model.saveUserState(getDualStorage(), nextState);
  }

  function renderItemCard(item, favSet, studiedSet) {
    const kindMeta = Model.CONTENT_KINDS[item.kind] || Model.CONTENT_KINDS.bias;
    const isFav = favSet.has(item.id);
    const isStudied = studiedSet.has(item.id);
    const isFocused = viewState.focusItemId === item.id;

    const thumbHtml = item.image
      ? `<img src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy" decoding="async" />`
      : `<span class="mb-card-emblem" aria-hidden="true">${esc(item.icon)}</span>`;

    const signalsBlock = Array.isArray(item.behaviorSignals) && item.behaviorSignals.length > 0
      ? `
        <div class="mb-block impact">
          <div class="mb-block-label">
            <span aria-hidden="true">⚠</span>
            <span>${esc(kindMeta.signalsLabel || 'Como Aparece no Comportamento do Trader')}</span>
          </div>
          <ul class="mb-list">
            ${item.behaviorSignals.map((sig) => `
              <li><span class="mb-list-bullet" aria-hidden="true">•</span><span>${esc(sig)}</span></li>
            `).join('')}
          </ul>
        </div>
      `
      : '';

    const decisionImpactBlock = item.decisionImpact
      ? `
        <div class="mb-block impact">
          <div class="mb-block-label">
            <span aria-hidden="true">⚠</span>
            <span>${esc(kindMeta.consequenceLabel || 'Consequências na Tomada de Decisão')}</span>
          </div>
          <p>${esc(item.decisionImpact)}</p>
        </div>
      `
      : '';

    const preventionBlock = Array.isArray(item.prevention) && item.prevention.length > 0
      ? `
        <div class="mb-block defense">
          <div class="mb-block-label">
            <span aria-hidden="true">🛡</span>
            <span>${esc(kindMeta.preventionLabel || 'Como Reconhecer e Evitar')}</span>
          </div>
          <ul class="mb-list">
            ${item.prevention.map((rule) => `
              <li><span class="mb-list-bullet" aria-hidden="true">✓</span><span>${esc(rule)}</span></li>
            `).join('')}
          </ul>
        </div>
      `
      : '';

    const practiceHtml = item.practiceLink
      ? `
        <div class="mb-card-footer">
          <button class="mb-practice-btn" type="button" data-mb-practice="${esc(item.id)}">
            <span>${esc(item.practiceLink.label)}</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      `
      : '';

    return `
      <article
        class="mb-card ${isStudied ? 'is-studied' : ''} ${isFocused ? 'is-focused' : ''}"
        data-mb-item="${esc(item.id)}"
        data-mb-kind="${esc(item.kind)}"
        data-mb-category="${esc(item.category)}"
      >
        <div class="mb-card-top">
          <div class="mb-card-identity">
            <div class="mb-card-thumb">
              ${thumbHtml}
            </div>
            <div class="mb-card-titles">
              <div class="mb-card-badges">
                <span class="mb-kind-badge">${esc(kindMeta.label)}</span>
                <span class="mb-tagline-badge">${esc(item.tagline)}</span>
              </div>
              <h3 class="mb-card-name">${esc(item.name)}</h3>
              ${item.secondaryName ? `<span class="mb-card-secondary">${esc(item.secondaryName)}</span>` : ''}
            </div>
          </div>
          <div class="mb-card-actions">
            <button
              class="mb-icon-toggle ${isFav ? 'is-fav' : ''}"
              type="button"
              data-mb-fav="${esc(item.id)}"
              aria-pressed="${isFav}"
              title="${isFav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}"
            >
              <span aria-hidden="true">${isFav ? '★' : '☆'}</span>
              <span>Favorito</span>
            </button>
            <button
              class="mb-icon-toggle ${isStudied ? 'is-done' : ''}"
              type="button"
              data-mb-studied="${esc(item.id)}"
              aria-pressed="${isStudied}"
              title="${isStudied ? 'Desmarcar revisão' : 'Marcar como revisado'}"
            >
              <span aria-hidden="true">${isStudied ? '✓' : '○'}</span>
              <span>${isStudied ? 'Revisado' : 'Revisar'}</span>
            </button>
          </div>
        </div>

        <div class="mb-card-body">
          <div class="mb-block trap">
            <div class="mb-block-label">
              <span aria-hidden="true">${esc(item.icon)}</span>
              <span>${esc(kindMeta.explanationLabel || 'Explicação')}</span>
            </div>
            <p>${esc(item.explanation)}</p>
          </div>
          ${signalsBlock}
          ${decisionImpactBlock}
          ${preventionBlock}
        </div>

        ${practiceHtml}
      </article>
    `;
  }

  function renderResultsMarkup(userState) {
    const favSet = new Set(userState.favorites);
    const studiedSet = new Set(userState.studied);

    const filtered = Model.filterItems({
      category: viewState.category,
      kind: viewState.kind,
      query: viewState.query,
      favoritesOnly: viewState.favoritesOnly,
      studiedOnly: viewState.studiedOnly,
      favorites: userState.favorites,
      studied: userState.studied
    });

    if (filtered.length === 0) {
      return `
        <div class="mb-empty" role="status">
          <strong>Nenhum padrão encontrado com os filtros atuais.</strong>
          <p>Experimente limpar a busca ou visualizar todas as categorias de Vieses &amp; Armadilhas Mentais.</p>
          <button class="mb-back-btn" type="button" data-mb-reset="true">Limpar filtros</button>
        </div>
      `;
    }

    const groups = Model.groupItemsByCategory(filtered);
    return groups.map((group) => `
      <section class="mb-category-section" data-mb-cat-section="${esc(group.category.id)}" aria-label="${esc(group.category.label)}">
        <header class="mb-category-head">
          <div class="mb-category-title-group">
            <span class="mb-category-icon" aria-hidden="true">${esc(group.category.icon)}</span>
            <h2 class="mb-category-title">${esc(group.category.label)}</h2>
          </div>
          <p class="mb-category-desc">${esc(group.category.description)}</p>
        </header>
        <div class="mb-cards-grid">
          ${group.items.map((item) => renderItemCard(item, favSet, studiedSet)).join('')}
        </div>
      </section>
    `).join('');
  }

  function renderGapsMarkup() {
    return `
      <details class="mb-gaps-details" data-mb-gaps="true">
        <summary>
          <span>Mapeamento Editorial · Temas identificados como oportunidades futuras (${Model.DOCUMENTED_GAPS.length})</span>
          <span aria-hidden="true">▾</span>
        </summary>
        <div class="mb-gaps-body">
          <p class="mb-gaps-note">
            Estes tópicos clássicos de finanças comportamentais foram mapeados na auditoria do software como oportunidades futuras de expansão, sem fabricação de regras não originais:
          </p>
          <div class="mb-gaps-grid">
            ${Model.DOCUMENTED_GAPS.map((gap) => `
              <div class="mb-gap-chip" data-mb-gap-id="${esc(gap.id)}">
                <strong>${esc(gap.term)}</strong>
                <span>${esc(gap.note)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </details>
    `;
  }

  function applyParamToState(param) {
    if (param === undefined || param === null || param === '') return;
    const resolved = Model.resolveInitialFilter(param);
    viewState.category = resolved.category;
    viewState.kind = resolved.kind;
    viewState.query = resolved.query;
    viewState.focusItemId = resolved.focusItemId;
    viewState.favoritesOnly = false;
    viewState.studiedOnly = false;
  }

  function renderMentalBiases(param) {
    const root = typeof document !== 'undefined' ? document.getElementById('mentalBiasesRoot') : null;
    if (!root) return;

    if (param !== undefined && param !== null) {
      applyParamToState(param);
    }

    const activeTheme = getActiveTheme();
    const heroArtSrc = resolveHeroArt(activeTheme);
    const userState = readUserState();
    const counts = Model.getCounts(userState);

    root.innerHTML = `
      <div class="mb-shell" data-mb-theme="${activeTheme}">
        <div class="mb-topbar">
          <div class="mb-topbar-left">
            <button class="mb-back-btn" type="button" data-mb-nav="mindset">
              <span aria-hidden="true">←</span>
              <span>Voltar para Mentalidade</span>
            </button>
            <nav class="mb-breadcrumb" aria-label="Breadcrumb">
              <button type="button" data-mb-nav="mindset">Mentalidade</button>
              <span aria-hidden="true">/</span>
              <strong>Vieses &amp; Armadilhas Mentais</strong>
            </nav>
          </div>
          <div class="mb-topbar-links">
            <button class="mb-quick-link" type="button" data-mb-nav="tradertraining">🎯 Prática Deliberada</button>
            <button class="mb-quick-link" type="button" data-mb-nav="traderrules">🛡️ Regras do Trader</button>
            <button class="mb-quick-link" type="button" data-mb-nav="emotionalintelligence">📈 Psicologia do Trader</button>
          </div>
        </div>

        <header class="mb-hero">
          <div class="mb-hero-media" aria-hidden="true">
            <img
              class="mb-hero-art"
              data-mb-hero-art="biases"
              data-active-theme="${activeTheme}"
              data-src-black="${HERO_ASSETS.black}"
              data-src-white="${HERO_ASSETS.white}"
              src="${heroArtSrc}"
              alt=""
              decoding="async"
              draggable="false"
            />
            <div class="mb-hero-shade"></div>
          </div>

          <div class="mb-hero-copy">
            <span class="mb-eyebrow">Mentalidade · Autodomínio Operacional</span>
            <h1 class="mb-hero-title">Vieses &amp; <em>Armadilhas Mentais</em></h1>
            <p class="mb-hero-subtitle">Reconheça os padrões psicológicos que distorcem suas decisões.</p>
            <p class="mb-hero-desc">Aprenda a identificar FOMO, vieses cognitivos, impulsos emocionais e armadilhas que comprometem sua disciplina no mercado.</p>
          </div>

          <aside class="mb-hero-progress" aria-label="Progresso de estudo">
            <div class="mb-progress-head">
              <span class="mb-progress-label">Domínio do Acervo</span>
              <span class="mb-progress-value">${counts.studiedCount} / ${counts.total} revisados (${counts.studiedPct}%)</span>
            </div>
            <div class="mb-progress-track">
              <div class="mb-progress-fill" style="width: ${counts.studiedPct}%;"></div>
            </div>
            <div class="mb-progress-stats">
              <span>★ ${counts.favoritesCount} favoritos salvos</span>
              <span>${Model.CATEGORIES.length} categorias ativas</span>
            </div>
          </aside>
        </header>

        <section class="mb-controls" aria-label="Filtros e busca de vieses e armadilhas">
          <div class="mb-categories-row" role="tablist" aria-label="Categorias">
            <button
              class="mb-cat-tab ${viewState.category === 'all' ? 'active' : ''}"
              type="button"
              role="tab"
              aria-selected="${viewState.category === 'all'}"
              data-mb-cat="all"
            >
              <span>Todos</span>
              <span class="mb-cat-count">${counts.total}</span>
            </button>
            ${Model.CATEGORIES.map((cat) => `
              <button
                class="mb-cat-tab ${viewState.category === cat.id ? 'active' : ''}"
                type="button"
                role="tab"
                aria-selected="${viewState.category === cat.id}"
                data-mb-cat="${esc(cat.id)}"
              >
                <span aria-hidden="true">${esc(cat.icon)}</span>
                <span>${esc(cat.label)}</span>
                <span class="mb-cat-count">${counts.byCategory[cat.id] || 0}</span>
              </button>
            `).join('')}
          </div>

          <div class="mb-subfilters-row">
            <div class="mb-kind-pills">
              <button class="mb-kind-pill ${viewState.kind === 'all' && !viewState.favoritesOnly && !viewState.studiedOnly ? 'active' : ''}" type="button" data-mb-kind="all">
                Todos os tipos
              </button>
              <button class="mb-kind-pill ${viewState.kind === 'bias' ? 'active' : ''}" type="button" data-mb-kind="bias">
                Vieses Cognitivos (${counts.byKind.bias})
              </button>
              <button class="mb-kind-pill ${viewState.kind === 'emotion' ? 'active' : ''}" type="button" data-mb-kind="emotion">
                Impulsos Emocionais (${counts.byKind.emotion})
              </button>
              <button class="mb-kind-pill ${viewState.kind === 'trap' ? 'active' : ''}" type="button" data-mb-kind="trap">
                Armadilhas Comportamentais (${counts.byKind.trap})
              </button>
              <button class="mb-kind-pill ${viewState.favoritesOnly ? 'active' : ''}" type="button" data-mb-filter-flag="favorites">
                ★ Favoritos (${counts.favoritesCount})
              </button>
              <button class="mb-kind-pill ${viewState.studiedOnly ? 'active' : ''}" type="button" data-mb-filter-flag="studied">
                ✓ Revisados (${counts.studiedCount})
              </button>
            </div>

            <div class="mb-search-wrap">
              <input
                class="mb-search-input"
                type="search"
                data-mb-search="true"
                value="${esc(viewState.query)}"
                placeholder="Buscar FOMO, vingança, recência, aversão à perda..."
                aria-label="Buscar viés, emoção ou armadilha"
              />
              ${viewState.query ? `<button class="mb-search-clear" type="button" data-mb-clear-search="true" aria-label="Limpar busca">×</button>` : ''}
            </div>
          </div>
        </section>

        <div data-mb-results-container="true" class="mb-results-stack" style="display:flex;flex-direction:column;gap:18px;">
          ${renderResultsMarkup(userState)}
        </div>

        ${renderGapsMarkup()}
      </div>
    `;

    bindRootEvents(root);

    if (viewState.focusItemId) {
      const targetEl = root.querySelector(`[data-mb-item="${viewState.focusItemId}"]`);
      if (targetEl && typeof targetEl.scrollIntoView === 'function') {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  function openMentalBiasPractice(itemId) {
    const item = Model.getItemById(itemId);
    if (!item || !item.practiceLink || typeof window === 'undefined' || typeof window.go !== 'function') return;

    const current = readUserState();
    writeUserState({ ...current, lastVisitedId: item.id });

    const link = item.practiceLink;
    window.go(link.route);

    if (link.route === 'mindset' && link.action === 'checkin' && typeof window.focusMentalCheckin === 'function') {
      window.setTimeout(() => window.focusMentalCheckin(), 150);
    } else if (link.route === 'zen' && link.practiceId && typeof window.selectZenPractice === 'function') {
      window.setTimeout(() => window.selectZenPractice(link.practiceId), 150);
    } else if (link.route === 'audiolibrary' && link.audioId && typeof window.selectMentalAudioTab === 'function') {
      window.setTimeout(() => window.selectMentalAudioTab('scenario'), 150);
    }
  }

  function toggleMentalBiasFavorite(itemId) {
    const current = readUserState();
    const nextFavorites = Model.toggleListEntry(current.favorites, itemId);
    writeUserState({ ...current, favorites: nextFavorites, lastVisitedId: itemId });
    renderMentalBiases();
  }

  function toggleMentalBiasStudied(itemId) {
    const current = readUserState();
    const nextStudied = Model.toggleListEntry(current.studied, itemId);
    writeUserState({ ...current, studied: nextStudied, lastVisitedId: itemId });
    renderMentalBiases();
  }

  function bindRootEvents(root) {
    if (root.__mbBound) return;
    root.__mbBound = true;

    root.addEventListener('click', (event) => {
      const navBtn = event.target.closest('[data-mb-nav]');
      if (navBtn) {
        const dest = navBtn.getAttribute('data-mb-nav');
        if (dest && typeof window.go === 'function') window.go(dest);
        return;
      }

      const catBtn = event.target.closest('[data-mb-cat]');
      if (catBtn) {
        viewState.category = catBtn.getAttribute('data-mb-cat') || 'all';
        viewState.focusItemId = null;
        renderMentalBiases();
        return;
      }

      const kindBtn = event.target.closest('[data-mb-kind]');
      if (kindBtn) {
        const nextKind = kindBtn.getAttribute('data-mb-kind') || 'all';
        viewState.kind = nextKind;
        if (nextKind === 'all') {
          viewState.favoritesOnly = false;
          viewState.studiedOnly = false;
        }
        viewState.focusItemId = null;
        renderMentalBiases();
        return;
      }

      const flagBtn = event.target.closest('[data-mb-filter-flag]');
      if (flagBtn) {
        const flag = flagBtn.getAttribute('data-mb-filter-flag');
        if (flag === 'favorites') viewState.favoritesOnly = !viewState.favoritesOnly;
        if (flag === 'studied') viewState.studiedOnly = !viewState.studiedOnly;
        viewState.focusItemId = null;
        renderMentalBiases();
        return;
      }

      if (event.target.closest('[data-mb-clear-search]')) {
        viewState.query = '';
        viewState.focusItemId = null;
        renderMentalBiases();
        return;
      }

      if (event.target.closest('[data-mb-reset]')) {
        viewState.category = 'all';
        viewState.kind = 'all';
        viewState.query = '';
        viewState.favoritesOnly = false;
        viewState.studiedOnly = false;
        viewState.focusItemId = null;
        renderMentalBiases();
        return;
      }

      const favBtn = event.target.closest('[data-mb-fav]');
      if (favBtn) {
        toggleMentalBiasFavorite(favBtn.getAttribute('data-mb-fav'));
        return;
      }

      const studiedBtn = event.target.closest('[data-mb-studied]');
      if (studiedBtn) {
        toggleMentalBiasStudied(studiedBtn.getAttribute('data-mb-studied'));
        return;
      }

      const practiceBtn = event.target.closest('[data-mb-practice]');
      if (practiceBtn) {
        openMentalBiasPractice(practiceBtn.getAttribute('data-mb-practice'));
      }
    });

    root.addEventListener('input', (event) => {
      const searchInput = event.target.closest('[data-mb-search]');
      if (!searchInput) return;
      viewState.query = searchInput.value;
      viewState.focusItemId = null;
      const resultsContainer = root.querySelector('[data-mb-results-container]');
      if (resultsContainer) {
        resultsContainer.innerHTML = renderResultsMarkup(readUserState());
      }
    });
  }

  function openMentalBiases(param) {
    if (param !== undefined && param !== null) {
      applyParamToState(param);
    }
    if (typeof window !== 'undefined' && typeof window.go === 'function') {
      window.go('mentalbiases');
    }
    renderMentalBiases();
  }

  function bindThemeSync() {
    if (typeof window === 'undefined') return;
    window.addEventListener('healthyTrend:themeChange', (event) => {
      const nextTheme = event?.detail?.theme || getActiveTheme();
      syncThemeAssets(nextTheme);
    });

    if (typeof MutationObserver === 'function' && typeof document !== 'undefined') {
      const observer = new MutationObserver(() => syncThemeAssets());
      if (document.documentElement) {
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      }
      if (document.body) {
        observer.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
      }
    }
  }

  const uiApi = Object.freeze({
    HERO_ASSETS,
    normalizeTheme,
    getActiveTheme,
    resolveHeroArt,
    syncThemeAssets,
    getViewState: () => ({ ...viewState }),
    resetViewState: () => {
      viewState.category = 'all';
      viewState.kind = 'all';
      viewState.query = '';
      viewState.favoritesOnly = false;
      viewState.studiedOnly = false;
      viewState.focusItemId = null;
    }
  });

  if (typeof window !== 'undefined') {
    window.MentalBiasesUI = uiApi;
    window.renderMentalBiases = renderMentalBiases;
    window.openMentalBiases = openMentalBiases;
    window.toggleMentalBiasFavorite = toggleMentalBiasFavorite;
    window.toggleMentalBiasStudied = toggleMentalBiasStudied;
    window.openMentalBiasPractice = openMentalBiasPractice;

    const prevGo = window.go;
    window.go = function (id, extra) {
      if (typeof prevGo === 'function') prevGo(id, extra);
      if (id === 'mentalbiases') {
        renderMentalBiases(extra);
      }
    };

    bindThemeSync();

    window.addEventListener('healthyTrend:workspaceLoaded', () => {
      if (document.getElementById('mentalbiases')?.classList.contains('active')) {
        renderMentalBiases();
      }
    });

    if (typeof document !== 'undefined' && document.getElementById('mentalbiases')?.classList.contains('active')) {
      renderMentalBiases();
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = uiApi;
  }
})();
