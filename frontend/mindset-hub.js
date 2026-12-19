/* Mentalidade — Galeria de Experiências Premium (Yin Yang Experience) */
(function () {
  'use strict';

  const STORAGE_KEY_STATE = 'healthyTrendMentalState';
  const STORAGE_KEY_HISTORY = 'healthyTrendMentalStateHistory';

  /* Nota de arquitetura Yin-Yang:
   * O antigo Hero banner (data-yy-scene="mindset") foi integralmente removido
   * para liberar área útil à galeria 3x2 ampliada com 12 artes oficiais dedicadas
   * (6 WHITE / Luz + 6 BLACK / Sombra) e fundo artístico espelhado na Frase do Dia.
   */
  const MINDSET_CARD_KEYS = Object.freeze([
    'zen',
    'library',
    'psychology',
    'rules',
    'wisdom',
    'profile',
    'biases'
  ]);

  const MINDSET_YIN_YANG_ASSETS = Object.freeze({
    zen: Object.freeze({
      black: 'assets/mindset/cards/zen-black.jpg',
      white: 'assets/mindset/cards/zen-white.jpg',
      position: '76% 34%'
    }),
    library: Object.freeze({
      black: 'assets/mindset/cards/library-black.jpg',
      white: 'assets/mindset/cards/library-white.jpg',
      position: '78% 46%'
    }),
    psychology: Object.freeze({
      black: 'assets/mindset/cards/psychology-black.jpg',
      white: 'assets/mindset/cards/psychology-white.jpg',
      position: '80% 38%'
    }),
    rules: Object.freeze({
      black: 'assets/mindset/cards/rules-black.jpg',
      white: 'assets/mindset/cards/rules-white.jpg',
      position: '78% 48%'
    }),
    wisdom: Object.freeze({
      black: 'assets/mindset/cards/wisdom-black.jpg',
      white: 'assets/mindset/cards/wisdom-white.jpg',
      position: '78% 42%'
    }),
    profile: Object.freeze({
      black: 'assets/mindset/cards/profile-black.jpg',
      white: 'assets/mindset/cards/profile-white.jpg',
      position: '78% 32%'
    }),
    biases: Object.freeze({
      black: 'assets/mindset/cards/biases-black.jpg',
      white: 'assets/mindset/cards/biases-white.jpg',
      position: '78% 42%'
    }),
    quote: Object.freeze({
      black: 'assets/mindset/cards/quote-black.jpg',
      white: 'assets/mindset/cards/quote-white.jpg',
      position: '84% 58%'
    })
  });

  const quotes = [
    { text: 'Paciência também é uma posição.', author: 'Jesse Livermore' },
    { text: 'Você não precisa saber o que vai acontecer. Precisa saber o que fará quando acontecer.', author: 'Mark Douglas' },
    { text: 'O elemento mais importante de ser um trader de sucesso é o corte impiedoso de perdas.', author: 'Paul Tudor Jones' },
    { text: 'O mercado é um mecanismo de transferência de dinheiro dos impacientes para os pacientes.', author: 'Warren Buffett' },
    { text: 'O objetivo de um trader consistente é executar o processo com excelência. O lucro é consequência.', author: 'Alexander Elder' }
  ];

  let currentQuoteIndex = 0;
  let currentPeriod = '30';
  let zenSummaryCache = { completed_last_30_days: 0, completed_total: 0 };

  function normalizeMindsetTheme(rawTheme) {
    const raw = String(rawTheme || '').trim().toLowerCase();
    if (raw === 'white' || raw === 'light' || raw === 'luz' || raw === 'healthy' || raw === 'pigeon') {
      return 'white';
    }
    return 'black';
  }

  function getActiveMindsetTheme() {
    if (typeof document !== 'undefined') {
      const attr =
        document.documentElement?.getAttribute('data-theme') ||
        document.body?.getAttribute('data-theme') ||
        document.documentElement?.dataset?.theme ||
        document.body?.dataset?.theme;
      if (attr) return normalizeMindsetTheme(attr);
    }
    try {
      const saved = localStorage.getItem('healthy-trend-theme');
      if (saved) return normalizeMindsetTheme(saved);
    } catch (_) {}
    return 'black';
  }

  function resolveMindsetArt(key, explicitTheme) {
    const entry = MINDSET_YIN_YANG_ASSETS[key];
    if (!entry) return '';
    const theme = normalizeMindsetTheme(explicitTheme || getActiveMindsetTheme());
    return theme === 'white' ? entry.white : entry.black;
  }

  function syncMindsetThemeAssets(explicitTheme) {
    if (typeof document === 'undefined') return 'black';
    const theme = normalizeMindsetTheme(explicitTheme || getActiveMindsetTheme());
    const hub = document.querySelector('#mindsetHubRoot .mindset-hub');
    if (hub) {
      hub.setAttribute('data-mindset-theme', theme);
    }
    const artNodes = document.querySelectorAll('#mindsetHubRoot [data-mindset-art]');
    artNodes.forEach((img) => {
      const key = img.getAttribute('data-mindset-art');
      const nextSrc = resolveMindsetArt(key, theme);
      if (nextSrc && img.getAttribute('src') !== nextSrc) {
        img.setAttribute('src', nextSrc);
      }
      img.setAttribute('data-active-theme', theme);
    });
    return theme;
  }

  function getStoredState() {
    try {
      return localStorage.getItem(STORAGE_KEY_STATE) || 'good';
    } catch (_) {
      return 'good';
    }
  }

  function getStoredHistory() {
    try {
      const historyJson = localStorage.getItem(STORAGE_KEY_HISTORY);
      return historyJson ? JSON.parse(historyJson) : [];
    } catch (_) {
      return [];
    }
  }

  function saveStoredState(state) {
    try {
      localStorage.setItem(STORAGE_KEY_STATE, state);
      const historyJson = localStorage.getItem(STORAGE_KEY_HISTORY);
      const history = historyJson ? JSON.parse(historyJson) : [];
      history.unshift({ state, date: new Date().toISOString() });
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history.slice(0, 100)));
    } catch (_) {}
  }

  async function loadZenSummaryData() {
    if (!window.healthyTrendApi?.isAuthenticated?.()) return;
    try {
      const result = await window.healthyTrendApi.request('/api/zen-practices/summary');
      if (result && result.summary) {
        zenSummaryCache = { ...zenSummaryCache, ...result.summary };
        if (document.getElementById('mindset')?.classList.contains('active')) {
          renderEvolutionSection();
        }
      }
    } catch (_) {}
  }

  function computeMetrics(period) {
    const history = getStoredHistory();
    const now = Date.now();
    const msInDay = 86400000;
    const filterMs = period === 'all' ? Infinity : (Number(period) || 30) * msInDay;

    const filtered = history.filter((item) => {
      const t = new Date(item.date).getTime();
      return (now - t) <= filterMs;
    });

    let stablePct = 100;
    if (filtered.length > 0) {
      const stable = filtered.filter((item) => item.state === 'calm' || item.state === 'good').length;
      stablePct = Math.round((stable / filtered.length) * 100);
    }

    let practicesCount = Number(zenSummaryCache.completed_last_30_days || 14);
    if (period === '7') practicesCount = Math.min(practicesCount, 4);
    if (period === 'all') practicesCount = Number(zenSummaryCache.completed_total || practicesCount || 28);

    return {
      stablePct: Math.min(100, Math.max(0, stablePct)),
      practicesCount: practicesCount,
      executionDiscipline: '76%',
      anxietyReduction: '-32%'
    };
  }

  function renderEvolutionSection() {
    const container = document.getElementById('mindsetEvolutionMetricsContainer');
    if (!container) return;
    const metrics = computeMetrics(currentPeriod);
    const practicesWidth = Math.min(100, Math.round((metrics.practicesCount / 30) * 100));

    container.innerHTML = `
      <div class="mindset-kpi-col">
        <div class="mindset-kpi-val">${metrics.stablePct}%</div>
        <div class="mindset-kpi-lbl">Dias com estado mental estável</div>
        <div class="mindset-progress-track">
          <div class="mindset-progress-fill" style="width: ${metrics.stablePct}%;"></div>
        </div>
      </div>
      <div class="mindset-kpi-col">
        <div class="mindset-kpi-val">${metrics.practicesCount}</div>
        <div class="mindset-kpi-lbl">Práticas realizadas</div>
        <div class="mindset-progress-track">
          <div class="mindset-progress-fill" style="width: ${practicesWidth}%;"></div>
        </div>
      </div>
      <div class="mindset-kpi-col">
        <div class="mindset-kpi-val">${metrics.executionDiscipline}</div>
        <div class="mindset-kpi-lbl">Disciplina na execução</div>
        <div class="mindset-progress-track">
          <div class="mindset-progress-fill" style="width: 76%;"></div>
        </div>
      </div>
      <div class="mindset-kpi-col">
        <div class="mindset-kpi-val">${metrics.anxietyReduction}</div>
        <div class="mindset-kpi-lbl">Redução da ansiedade antes do trade</div>
        <div class="mindset-progress-track">
          <div class="mindset-progress-fill" style="width: 58%;"></div>
        </div>
      </div>
    `;
  }

  function renderQuote() {
    const q = quotes[currentQuoteIndex];
    const textEl = document.getElementById('mindsetQuoteText');
    const authorEl = document.getElementById('mindsetQuoteAuthor');
    const pageEl = document.getElementById('mindsetQuotePage');
    if (textEl) textEl.textContent = `“${q.text}”`;
    if (authorEl) authorEl.textContent = q.author;
    if (pageEl) pageEl.textContent = `${currentQuoteIndex + 1} / ${quotes.length}`;
  }

  function nextMindsetQuote(step) {
    currentQuoteIndex = (currentQuoteIndex + step + quotes.length) % quotes.length;
    renderQuote();
  }

  function focusMentalCheckin() {
    const card = document.getElementById('mindsetCheckinCard');
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.add('pulse-focus');
      setTimeout(() => card.classList.remove('pulse-focus'), 1200);
    }
  }

  function selectMentalState(stateKey) {
    saveStoredState(stateKey);
    document.querySelectorAll('.mindset-state-btn').forEach((btn) => {
      const isSelected = btn.dataset.state === stateKey;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-checked', String(isSelected));
    });

    const labels = {
      calm: 'Calmo',
      good: 'Bem',
      neutral: 'Neutro',
      anxious: 'Ansioso',
      agitated: 'Agitado'
    };
    const label = labels[stateKey] || stateKey;

    if (typeof showToast === 'function') {
      showToast(`Estado mental registrado: ${label}.`);
    }

    renderEvolutionSection();
  }

  function openMindsetSubmodule(moduleId, param) {
    if (typeof go !== 'function') return;

    if (moduleId === 'zen') {
      go('zen');
      if (param && typeof selectZenPractice === 'function') {
        window.setTimeout(() => {
          selectZenPractice(param);
        }, 150);
      }
      return;
    }

    if (moduleId === 'library') {
      go('audiolibrary');
      if (param && typeof selectMentalAudioTab === 'function') {
        window.setTimeout(() => {
          if (param === 'boost') selectMentalAudioTab('boost');
          else selectMentalAudioTab('scenario');
        }, 150);
      }
      return;
    }

    if (moduleId === 'biases') {
      if (typeof window.openMentalBiases === 'function') window.openMentalBiases(param);
      else go('mentalbiases');
      return;
    }

    if (moduleId === 'psychology' && (param === 'biases' || param === 'emotions' || param === 'behaviors')) {
      openMindsetSubmodule('biases', param);
      return;
    }

    if (moduleId === 'psychology') {
      go('emotionalintelligence');
      if (param && typeof window.selectPsychologyTab === 'function') {
        window.setTimeout(() => {
          window.selectPsychologyTab(param);
        }, 150);
      }
      return;
    }

    if (moduleId === 'rules') {
      go('traderrules');
      if (param) {
        window.setTimeout(() => {
          const target = document.querySelector(`[data-rules-section="${param}"]`);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 180);
      }
      return;
    }

    if (moduleId === 'wisdom') {
      go('wisdom');
      if (param) {
        window.setTimeout(() => {
          if (param === 'inspiration') {
            const featBtn = document.querySelector('[data-special="featured"]');
            if (featBtn) featBtn.click();
          } else if (param === 'quotes') {
            const allBtn = document.querySelector('[data-category="all"]');
            if (allBtn) allBtn.click();
          } else {
            const catBtn = document.querySelector(`.wv-category-${param}`);
            if (catBtn) catBtn.click();
          }
        }, 200);
      }
      return;
    }

    if (moduleId === 'profile') {
      go('traderprofile');
      if (param) {
        window.setTimeout(() => {
          if (param === 'tendencies' || param === 'attention') {
            const rep = document.querySelector('.profile-report-section.attention');
            if (rep) rep.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (param === 'strengths') {
            const rep = document.querySelector('.profile-report-section.strengths');
            if (rep) rep.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 200);
      }
      return;
    }

    go(moduleId);
  }

  function renderCardMedia(slug, activeTheme) {
    const asset = MINDSET_YIN_YANG_ASSETS[slug];
    const src = activeTheme === 'white' ? asset.white : asset.black;
    return `
      <div class="mindset-card-media" aria-hidden="true">
        <img
          class="mindset-card-art"
          data-mindset-art="${slug}"
          data-active-theme="${activeTheme}"
          data-src-black="${asset.black}"
          data-src-white="${asset.white}"
          src="${src}"
          style="object-position: ${asset.position};"
          alt=""
          decoding="async"
          draggable="false"
        />
        <div class="mindset-card-shade"></div>
      </div>
    `;
  }

  function renderArrowButton(label) {
    return `
      <button class="mindset-module-open" type="button" aria-label="${label}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6"/>
        </svg>
      </button>
    `;
  }

  function renderMindsetHub() {
    const root = document.getElementById('mindsetHubRoot');
    if (!root) return;

    const activeState = getStoredState();
    const activeTheme = getActiveMindsetTheme();
    const quoteArtSrc = resolveMindsetArt('quote', activeTheme);

    root.innerHTML = `
      <div class="mindset-hub" data-mindset-theme="${activeTheme}">
        <!-- 1. GALERIA PRINCIPAL — 7 EXPERIÊNCIAS (GRADE RESPONSIVA EQUILIBRADA WHITE / BLACK) -->
        <section class="mindset-submodules-section" aria-label="Galeria de experiências de Mentalidade">
          <div class="mindset-module-grid">
            <!-- 01 — Trader Zen -->
            <article class="mindset-module zen" data-mindset-card="zen" role="button" tabindex="0" onclick="openMindsetSubmodule('zen')" onkeydown="if(event.key==='Enter'||event.key===' ')openMindsetSubmodule('zen')" aria-label="Abrir Trader Zen">
              ${renderCardMedia('zen', activeTheme)}
              <div class="mindset-card-body">
                <span class="mindset-module-icon zen-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 19.5c-4.4 0-7.9-2.1-9-4.8 2.5-.4 5.3.4 7.1 2.1M12 19.5c4.4 0 7.9-2.1 9-4.8-2.5-.4-5.3.4-7.1 2.1"/>
                    <path d="M12 19.5c-2.3-1.9-3.5-4.5-3.5-7.2 0-2.6 1.2-5 3.5-7.1 2.3 2.1 3.5 4.5 3.5 7.1 0 2.7-1.2 5.3-3.5 7.2Z"/>
                    <path d="M8.6 14C6.8 12.7 5.4 10.8 4.9 8.4c2 .1 3.5.8 4.7 1.9M15.4 14c1.8-1.3 3.2-3.2 3.7-5.6-2 .1-3.5.8-4.7 1.9"/>
                  </svg>
                </span>
                <h3 class="mindset-card-heading"><span class="mindset-title-main">Trader</span> <em class="mindset-title-accent">Zen</em></h3>
                <p class="mindset-card-desc">Respire. Observe. Conecte-se. Exercícios guiados para acalmar a mente, reduzir a ansiedade e operar com mais clareza.</p>
                <div class="mindset-card-footer">
                  <div class="mindset-module-pills">
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('zen', 'breathing')">Respiração</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('zen', 'meditation')">Meditação</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('zen', 'focus')">Foco</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('zen', 'audio')">Relaxamento</button>
                  </div>
                  ${renderArrowButton('Acessar Trader Zen')}
                </div>
              </div>
            </article>

            <!-- 02 — Biblioteca Mental -->
            <article class="mindset-module library" data-mindset-card="library" role="button" tabindex="0" onclick="openMindsetSubmodule('library')" onkeydown="if(event.key==='Enter'||event.key===' ')openMindsetSubmodule('library')" aria-label="Abrir Biblioteca Mental">
              ${renderCardMedia('library', activeTheme)}
              <div class="mindset-card-body">
                <span class="mindset-module-icon library-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M2.5 5.5c2.8-1 6-1 9.5 1 3.5-2 6.7-2 9.5-1v13c-2.8-1-6-1-9.5 1-3.5-2-6.7-2-9.5-1z"/>
                    <path d="M12 6.5v13"/>
                    <path d="M5.5 9.2c1.6-.3 3.2-.1 4.5.5M5.5 12.2c1.6-.3 3.2-.1 4.5.5M14 9.7c1.3-.6 2.9-.8 4.5-.5M14 12.7c1.3-.6 2.9-.8 4.5-.5"/>
                  </svg>
                </span>
                <h3 class="mindset-card-heading"><span class="mindset-title-main">Biblioteca</span> <em class="mindset-title-accent stacked">Mental</em></h3>
                <p class="mindset-card-desc">Uma biblioteca completa para treinar sua mente com conteúdos práticos e aplicáveis ao seu dia a dia como trader.</p>
                <div class="mindset-card-footer">
                  <div class="mindset-module-pills">
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('library', 'scenario')">Áudios</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('library', 'boost')">Exercícios</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('library', 'scenario')">Reflexões</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('library', 'all')">Conteúdos</button>
                  </div>
                  ${renderArrowButton('Acessar Biblioteca Mental')}
                </div>
              </div>
            </article>

            <!-- 03 — Psicologia do Trader -->
            <article class="mindset-module psychology" data-mindset-card="psychology" role="button" tabindex="0" onclick="openMindsetSubmodule('psychology')" onkeydown="if(event.key==='Enter'||event.key===' ')openMindsetSubmodule('psychology')" aria-label="Abrir Psicologia do Trader">
              ${renderCardMedia('psychology', activeTheme)}
              <div class="mindset-card-body">
                <span class="mindset-module-icon psychology-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9.5 3.5a3 3 0 0 0-3 3 3 3 0 0 0-2.5 4.6A3.2 3.2 0 0 0 5 16.6a3 3 0 0 0 3 3.4c.8 0 1.5-.3 2-.8V4.6a3 3 0 0 0-.5-1.1Z"/>
                    <path d="M14.5 3.5a3 3 0 0 1 3 3 3 3 0 0 1 2.5 4.6 3.2 3.2 0 0 1-1 5.5 3 3 0 0 1-3 3.4c-.8 0-1.5-.3-2-.8V4.6c.1-.4.3-.8.5-1.1Z"/>
                    <path d="M7 9.5c1 0 1.8.6 2 1.5M17 9.5c-1 0-1.8.6-2 1.5M7.5 14.5c.9-.2 1.8.1 2.5.8M16.5 14.5c-.9-.2-1.8.1-2.5.8"/>
                  </svg>
                </span>
                <h3 class="mindset-card-heading"><span class="mindset-title-main">Psicologia</span> <em class="mindset-title-accent stacked">do Trader</em></h3>
                <p class="mindset-card-desc">Analise seus padrões históricos, fortaleça os pilares do mindset probabilístico e firme compromissos de autoconhecimento.</p>
                <div class="mindset-card-footer">
                  <div class="mindset-module-pills">
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('psychology', 'analyzer')">Analisador</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('psychology', 'mindset_success')">Mindset</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('psychology', 'habits')">Rotinas</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('psychology', 'selfknowledge')">Autoconhecimento</button>
                  </div>
                  ${renderArrowButton('Acessar Psicologia do Trader')}
                </div>
              </div>
            </article>

            <!-- 04 — Regras do Trader -->
            <article class="mindset-module rules" data-mindset-card="rules" role="button" tabindex="0" onclick="openMindsetSubmodule('rules')" onkeydown="if(event.key==='Enter'||event.key===' ')openMindsetSubmodule('rules')" aria-label="Abrir Regras do Trader">
              ${renderCardMedia('rules', activeTheme)}
              <div class="mindset-card-body">
                <span class="mindset-module-icon rules-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9 11.5l2.6 2.6L20.5 5.2"/>
                    <path d="M20 12.2v5.3a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4h8.8"/>
                  </svg>
                </span>
                <h3 class="mindset-card-heading"><span class="mindset-title-main">Regras</span> <em class="mindset-title-accent stacked">do Trader</em></h3>
                <p class="mindset-card-desc">Checklist, boas práticas e regras de execução para manter o foco, evitar erros e operar de forma consistente.</p>
                <div class="mindset-card-footer">
                  <div class="mindset-module-pills">
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('rules', 'checklist')">Checklist</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('rules', 'gold')">Regras de Ouro</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('rules', 'execution')">Antes e Depois</button>
                  </div>
                  ${renderArrowButton('Acessar Regras do Trader')}
                </div>
              </div>
            </article>

            <!-- 05 — Sabedoria do Trader -->
            <article class="mindset-module wisdom" data-mindset-card="wisdom" role="button" tabindex="0" onclick="openMindsetSubmodule('wisdom')" onkeydown="if(event.key==='Enter'||event.key===' ')openMindsetSubmodule('wisdom')" aria-label="Abrir Sabedoria do Trader">
              ${renderCardMedia('wisdom', activeTheme)}
              <div class="mindset-card-body">
                <span class="mindset-module-icon wisdom-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
                    <ellipse cx="12" cy="6.2" rx="3.4" ry="1.85"/>
                    <ellipse cx="12" cy="11.4" rx="5.6" ry="2.25"/>
                    <ellipse cx="12" cy="17.2" rx="7.8" ry="2.65"/>
                  </svg>
                </span>
                <h3 class="mindset-card-heading"><span class="mindset-title-main">Sabedoria</span> <em class="mindset-title-accent stacked">do Trader</em></h3>
                <p class="mindset-card-desc">Aprenda com quem já trilhou o caminho. Frases, princípios e lições de grandes traders para inspirar, fortalecer sua mentalidade e manter o foco no longo prazo.</p>
                <div class="mindset-card-footer">
                  <div class="mindset-module-pills">
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('wisdom', 'quotes')">Frases</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('wisdom', 'authors')">Grandes Traders</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('wisdom', 'lessons')">Lições</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('wisdom', 'inspiration')">Inspiração</button>
                  </div>
                  ${renderArrowButton('Acessar Sabedoria do Trader')}
                </div>
              </div>
            </article>

            <!-- 06 — Teste de Perfil -->
            <article class="mindset-module profile" data-mindset-card="profile" role="button" tabindex="0" onclick="openMindsetSubmodule('profile')" onkeydown="if(event.key==='Enter'||event.key===' ')openMindsetSubmodule('profile')" aria-label="Abrir Teste de Perfil">
              ${renderCardMedia('profile', activeTheme)}
              <div class="mindset-card-body">
                <span class="mindset-module-icon profile-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11.5" cy="12.5" r="7.6"/>
                    <circle cx="11.5" cy="12.5" r="4.3"/>
                    <circle cx="11.5" cy="12.5" r="1.35" fill="currentColor"/>
                    <path d="m12.8 11.2 6.7-6.7M15.8 4.5h3.7v3.7"/>
                  </svg>
                </span>
                <h3 class="mindset-card-heading"><span class="mindset-title-main">Teste de</span> <em class="mindset-title-accent stacked">Perfil</em></h3>
                <p class="mindset-card-desc">Conheça seu perfil como trader. Descubra suas características comportamentais, pontos fortes e áreas de melhoria para evoluir.</p>
                <div class="mindset-card-footer">
                  <div class="mindset-module-pills">
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('profile', 'profile')">Perfil</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('profile', 'tendencies')">Tendências</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('profile', 'strengths')">Pontos fortes</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('profile', 'attention')">Pontos de atenção</button>
                  </div>
                  ${renderArrowButton('Acessar Teste de Perfil')}
                </div>
              </div>
            </article>

            <!-- 07 — Vieses & Armadilhas Mentais -->
            <article class="mindset-module biases" data-mindset-card="biases" role="button" tabindex="0" onclick="openMindsetSubmodule('biases')" onkeydown="if(event.key==='Enter'||event.key===' ')openMindsetSubmodule('biases')" aria-label="Abrir Vieses &amp; Armadilhas Mentais">
              ${renderCardMedia('biases', activeTheme)}
              <div class="mindset-card-body">
                <span class="mindset-module-icon biases-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/>
                    <path d="M12 7.2v4.3l3.6 2.1M12 11.5 8.4 13.6"/>
                  </svg>
                </span>
                <h3 class="mindset-card-heading"><span class="mindset-title-main">Vieses &amp;</span> <em class="mindset-title-accent stacked">Armadilhas Mentais</em></h3>
                <p class="mindset-card-subtitle">Reconheça os padrões psicológicos que distorcem suas decisões.</p>
                <p class="mindset-card-desc">Aprenda a identificar FOMO, vieses cognitivos, impulsos emocionais e armadilhas que comprometem sua disciplina no mercado.</p>
                <div class="mindset-card-footer">
                  <div class="mindset-module-pills">
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('biases', 'fear-anxiety')">Medo &amp; FOMO</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('biases', 'impulsivity-reaction')">Impulsividade</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('biases', 'judgment-biases')">Julgamento</button>
                    <button class="mindset-pill" type="button" onclick="event.stopPropagation(); openMindsetSubmodule('biases', 'outcome-traps')">Resultados</button>
                  </div>
                  ${renderArrowButton('Acessar Vieses &amp; Armadilhas Mentais')}
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- 2. PAINÉIS INFERIORES ESPELHADOS (3 WIDGETS) -->
        <section class="mindset-bottom-row" aria-label="Widgets de estado, evolução e frase do dia">
          <!-- Painel 1: Meu Estado Mental -->
          <article class="mindset-widget mindset-widget-state" id="mindsetCheckinCard">
            <div class="mindset-widget-head">
              <div class="mindset-widget-title-group">
                <span class="mindset-widget-icon state-head-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 12h2M8.5 7.5v9M12 4.5v15M15.5 8.5v7M18 12h2"/>
                  </svg>
                </span>
                <div>
                  <h3>Meu Estado Mental</h3>
                  <p>Como você está agora?</p>
                </div>
              </div>
            </div>
            <div class="mindset-state-options" role="radiogroup" aria-label="Como você está agora?">
              <button class="mindset-state-btn ${activeState === 'calm' ? 'active' : ''}" type="button" role="radio" aria-checked="${activeState === 'calm'}" data-state="calm" onclick="selectMentalState('calm')" aria-label="Calmo">
                <span class="mindset-state-circle"><span class="mindset-state-emoji" aria-hidden="true">😌</span></span>
                <span class="mindset-state-label">Calmo</span>
              </button>
              <button class="mindset-state-btn ${activeState === 'good' ? 'active' : ''}" type="button" role="radio" aria-checked="${activeState === 'good'}" data-state="good" onclick="selectMentalState('good')" aria-label="Bem">
                <span class="mindset-state-circle"><span class="mindset-state-emoji" aria-hidden="true">😀</span></span>
                <span class="mindset-state-label">Bem</span>
              </button>
              <button class="mindset-state-btn ${activeState === 'neutral' ? 'active' : ''}" type="button" role="radio" aria-checked="${activeState === 'neutral'}" data-state="neutral" onclick="selectMentalState('neutral')" aria-label="Neutro">
                <span class="mindset-state-circle"><span class="mindset-state-emoji" aria-hidden="true">😐</span></span>
                <span class="mindset-state-label">Neutro</span>
              </button>
              <button class="mindset-state-btn ${activeState === 'anxious' ? 'active' : ''}" type="button" role="radio" aria-checked="${activeState === 'anxious'}" data-state="anxious" onclick="selectMentalState('anxious')" aria-label="Ansioso">
                <span class="mindset-state-circle"><span class="mindset-state-emoji" aria-hidden="true">😟</span></span>
                <span class="mindset-state-label">Ansioso</span>
              </button>
              <button class="mindset-state-btn ${activeState === 'agitated' ? 'active' : ''}" type="button" role="radio" aria-checked="${activeState === 'agitated'}" data-state="agitated" onclick="selectMentalState('agitated')" aria-label="Agitado">
                <span class="mindset-state-circle"><span class="mindset-state-emoji" aria-hidden="true">😡</span></span>
                <span class="mindset-state-label">Agitado</span>
              </button>
            </div>
          </article>

          <!-- Painel 2: Minha Evolução Mental -->
          <article class="mindset-widget mindset-widget-evolution">
            <div class="mindset-widget-head">
              <div class="mindset-widget-title-group">
                <span class="mindset-widget-icon evolution-head-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4.5 19.5V14M9.5 19.5V10.5M14.5 19.5V7M19.5 19.5V4"/>
                  </svg>
                </span>
                <h3>Minha Evolução Mental</h3>
              </div>
              <div class="mindset-period-picker">
                <select id="mindsetPeriodSelect" aria-label="Período da evolução mental">
                  <option value="30" ${currentPeriod === '30' ? 'selected' : ''}>Últimos 30 dias</option>
                  <option value="7" ${currentPeriod === '7' ? 'selected' : ''}>Últimos 7 dias</option>
                  <option value="all" ${currentPeriod === 'all' ? 'selected' : ''}>Todo o histórico</option>
                </select>
              </div>
            </div>
            <div id="mindsetEvolutionMetricsContainer" class="mindset-evolution-kpis-wrap"></div>
          </article>

          <!-- Painel 3: Frase do dia -->
          <article class="mindset-widget mindset-widget-quote">
            <div class="mindset-quote-media" aria-hidden="true">
              <img
                class="mindset-quote-art"
                data-mindset-art="quote"
                data-active-theme="${activeTheme}"
                data-src-black="${MINDSET_YIN_YANG_ASSETS.quote.black}"
                data-src-white="${MINDSET_YIN_YANG_ASSETS.quote.white}"
                src="${quoteArtSrc}"
                style="object-position: ${MINDSET_YIN_YANG_ASSETS.quote.position};"
                alt=""
                decoding="async"
                draggable="false"
              />
              <div class="mindset-quote-shade"></div>
            </div>
            <div class="mindset-widget-head">
              <div class="mindset-widget-title-group">
                <span class="mindset-widget-icon quote-head-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9.6 10.2a2.9 2.9 0 1 1-2.9-2.9c1.9 0 3.2 1.4 3.2 3.5 0 2.6-1.5 4.6-4 5.8"/>
                    <path d="M19.2 10.2a2.9 2.9 0 1 1-2.9-2.9c1.9 0 3.2 1.4 3.2 3.5 0 2.6-1.5 4.6-4 5.8"/>
                  </svg>
                </span>
                <h3>Frase do dia</h3>
              </div>
              <div class="mindset-quote-nav">
                <button type="button" onclick="nextMindsetQuote(-1)" aria-label="Frase anterior">‹</button>
                <span id="mindsetQuotePage">1 / ${quotes.length}</span>
                <button type="button" onclick="nextMindsetQuote(1)" aria-label="Próxima frase">›</button>
              </div>
            </div>
            <div class="mindset-quote-content">
              <blockquote id="mindsetQuoteText">“${quotes[0].text}”</blockquote>
              <cite id="mindsetQuoteAuthor">${quotes[0].author}</cite>
            </div>
          </article>
        </section>
      </div>
    `;

    renderEvolutionSection();
    renderQuote();

    const periodSelect = document.getElementById('mindsetPeriodSelect');
    if (periodSelect) {
      periodSelect.addEventListener('change', (e) => {
        currentPeriod = e.target.value;
        renderEvolutionSection();
      });
    }
  }

  function bindThemeSynchronization() {
    if (typeof window === 'undefined') return;
    window.addEventListener('healthyTrend:themeChange', (event) => {
      const nextTheme = event?.detail?.theme || getActiveMindsetTheme();
      syncMindsetThemeAssets(nextTheme);
    });

    if (typeof MutationObserver === 'function' && typeof document !== 'undefined') {
      const observer = new MutationObserver(() => {
        syncMindsetThemeAssets();
      });
      if (document.documentElement) {
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      }
      if (document.body) {
        observer.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
      } else {
        document.addEventListener('DOMContentLoaded', () => {
          if (document.body) {
            observer.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
          }
        });
      }
    }
  }

  const galleryApi = Object.freeze({
    CARD_KEYS: MINDSET_CARD_KEYS,
    ASSETS: MINDSET_YIN_YANG_ASSETS,
    normalizeTheme: normalizeMindsetTheme,
    getActiveTheme: getActiveMindsetTheme,
    resolveAsset: resolveMindsetArt,
    syncThemeAssets: syncMindsetThemeAssets
  });

  if (typeof window !== 'undefined') {
    window.MindsetHubGallery = galleryApi;
    window.renderMindsetHub = renderMindsetHub;
    window.nextMindsetQuote = nextMindsetQuote;
    window.focusMentalCheckin = focusMentalCheckin;
    window.selectMentalState = selectMentalState;
    window.openMindsetSubmodule = openMindsetSubmodule;

    const prevGo = window.go;
    window.go = function (id) {
      if (typeof prevGo === 'function') prevGo(id);
      if (id === 'mindset') {
        renderMindsetHub();
        loadZenSummaryData();
      }
    };

    bindThemeSynchronization();

    window.addEventListener('healthyTrend:authenticated', loadZenSummaryData);
    window.addEventListener('healthyTrend:workspaceLoaded', () => {
      if (document.getElementById('mindset')?.classList.contains('active')) {
        renderMindsetHub();
      }
    });

    if (typeof document !== 'undefined' && document.getElementById('mindset')?.classList.contains('active')) {
      renderMindsetHub();
    }

    function checkHashNavigation() {
      if (window.location.hash === '#mindset' || window.location.hash === '#/mindset') {
        if (typeof window.go === 'function') {
          window.go('mindset');
        }
      }
    }

    window.addEventListener('hashchange', checkHashNavigation);
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', checkHashNavigation);
      } else {
        setTimeout(checkHashNavigation, 30);
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = galleryApi;
  }
})();
