/**
 * market-reading.js
 * 
 * Controlador e interface da tela "Minha Leitura de Mercado" (Acesso Rápido).
 * Espaço pessoal, simples e acolhedor onde o trader escreve uma carta para si mesmo
 * com sua leitura de mercado e define seu compromisso operacional.
 * 
 * Ambientação imersiva e cinematográfica com estética premium (Imagem 2).
 */
(function () {
  'use strict';

  const STORAGE_KEY_OFFLINE = 'healthy_market_readings_local';
  const STORAGE_KEY_DRAFT = 'healthy_market_reading_draft';

  const icons = {
    pen: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
    calendar: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    target: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,
    history: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 14 14"/></svg>`,
    document: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
    save: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
    plus: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    chartBar: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>`,
    trendingUp: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>`,
    shield: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    hourglass: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 22h14M5 2h14M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></svg>`,
    more: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/><circle cx="5" cy="12" r="1.5"/></svg>`,
    trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
    layers: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>`,
    list: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>`
  };

  const state = {
    readings: [],
    currentReading: null,
    mode: 'guided', // 'guided' | 'free'
    isSaving: false,
    showAllModal: false
  };

  function getModel() {
    return window.MarketReadingModel || (typeof require === 'function' ? require('./market-reading-model') : null);
  }

  function getApi() {
    return window.healthyTrendApi || null;
  }

  function showToast(message, type = 'success') {
    if (typeof window.showToast === 'function') {
      window.showToast(message, type);
    } else {
      console.log(`[MarketReading] ${message}`);
    }
  }

  /**
   * Carrega leituras do servidor ou do armazenamento local.
   */
  async function loadReadings() {
    const api = getApi();
    const model = getModel();
    let loaded = [];

    if (api && typeof api.isAuthenticated === 'function' && api.isAuthenticated()) {
      try {
        const resp = await api.request('/api/market-readings');
        if (resp && Array.isArray(resp.readings)) {
          loaded = resp.readings;
        }
      } catch (err) {
        console.warn('[MarketReading] Falha ao carregar do servidor, utilizando cache local:', err);
      }
    }

    if (!loaded.length) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_OFFLINE);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) loaded = parsed;
        }
      } catch (_) {}
    }

    state.readings = loaded.map(r => model ? model.normalizeReading(r) : r);

    // Se não há leitura ativa selecionada, tenta carregar a mais recente ou inicia em branco
    if (!state.currentReading) {
      if (state.readings.length > 0) {
        state.currentReading = { ...state.readings[0] };
      } else if (model) {
        state.currentReading = model.createBlankReading();
      }
    }

    render();
  }

  /**
   * Salva a leitura atual.
   */
  async function saveCurrentReading() {
    const model = getModel();
    if (!model || !state.currentReading) return;

    state.isSaving = true;
    renderSaveButton();

    try {
      const payload = model.prepareSavePayload(state.currentReading);
      const api = getApi();
      let savedReading = null;

      if (api && typeof api.isAuthenticated === 'function' && api.isAuthenticated()) {
        try {
          const resp = await api.request('/api/market-readings', {
            method: 'POST',
            body: payload
          });
          if (resp && resp.reading) {
            savedReading = resp.reading;
          }
        } catch (apiErr) {
          console.warn('[MarketReading] Falha ao salvar no backend, salvando localmente:', apiErr);
        }
      }

      if (!savedReading) {
        savedReading = model.normalizeReading({
          ...payload,
          id: payload.id || 'mre_' + Date.now().toString(36),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      } else {
        savedReading = model.normalizeReading(savedReading);
      }

      // Atualiza o estado em memória e cache local
      const idx = state.readings.findIndex(r => r.id === savedReading.id);
      if (idx >= 0) {
        state.readings[idx] = savedReading;
      } else {
        state.readings.unshift(savedReading);
      }

      try {
        localStorage.setItem(STORAGE_KEY_OFFLINE, JSON.stringify(state.readings));
      } catch (_) {}

      state.currentReading = { ...savedReading };
      showToast('Minha Leitura de Mercado salva com sucesso!', 'success');
    } catch (err) {
      console.error('[MarketReading] Erro ao salvar leitura:', err);
      showToast('Erro ao salvar leitura. Verifique sua conexão.', 'error');
    } finally {
      state.isSaving = false;
      render();
    }
  }

  /**
   * Prepara uma nova leitura em branco.
   */
  function startNewReading() {
    const model = getModel();
    if (!model) return;
    state.currentReading = model.createBlankReading();
    showToast('Nova leitura pronta para escrever.', 'info');
    render();
  }

  /**
   * Carrega uma leitura anterior no caderno.
   */
  function loadReadingById(id) {
    const found = state.readings.find(r => r.id === id);
    if (!found) return;
    state.currentReading = { ...found };
    state.showAllModal = false;
    showToast(`Leitura de ${found.dateShortBr} carregada.`, 'info');
    render();
  }

  /**
   * Exclui uma leitura.
   */
  async function deleteReadingById(id) {
    if (!confirm('Deseja realmente excluir esta leitura do histórico?')) return;

    const api = getApi();
    if (api && typeof api.isAuthenticated === 'function' && api.isAuthenticated()) {
      try {
        await api.request(`/api/market-readings/${id}`, { method: 'DELETE' });
      } catch (err) {
        console.warn('[MarketReading] Falha ao remover no servidor:', err);
      }
    }

    state.readings = state.readings.filter(r => r.id !== id);
    try {
      localStorage.setItem(STORAGE_KEY_OFFLINE, JSON.stringify(state.readings));
    } catch (_) {}

    if (state.currentReading && state.currentReading.id === id) {
      startNewReading();
    } else {
      render();
    }
    showToast('Leitura removida.', 'info');
  }

  /**
   * Renderiza a página completa reproduzindo fielmente a Imagem 2.
   */
  function render() {
    const root = document.getElementById('marketReadingRoot');
    if (!root) return;

    const model = getModel();
    if (!model) return;

    const current = state.currentReading || model.createBlankReading();
    const commitments = model.COMMITMENTS;
    const questions = model.PROMPT_QUESTIONS;

    const qIcons = {
      'chart-bar': icons.chartBar,
      'trending-up': icons.trendingUp,
      'target': icons.target,
      'shield': icons.shield,
      'hourglass': icons.hourglass
    };

    // Render 3D metallic twin-loop gold spiral rings bridging cover edge -> paper holes
    const spiralRingsHtml = Array.from({ length: 14 }).map((_, idx) => `
      <div class="mre-spiral-wire-unit" data-coil-idx="${idx}">
        <div class="mre-spiral-hole"></div>
        <svg class="mre-spiral-coil" viewBox="0 0 68 34" width="68" height="34" aria-hidden="true">
          <!-- Cast shadow on paper -->
          <path d="M 8,17 C 18,7 42,7 54,16" stroke="rgba(24,14,4,0.38)" stroke-width="5.5" fill="none" stroke-linecap="round" transform="translate(2, 4)" />
          <path d="M 8,22 C 18,12 42,12 54,21" stroke="rgba(24,14,4,0.32)" stroke-width="5" fill="none" stroke-linecap="round" transform="translate(2, 4)" />
          <!-- Back/lower metallic gold wire -->
          <path d="M 6,21 C 16,10 42,10 53,20" stroke="url(#mreSpiralGradDeep)" stroke-width="4.2" fill="none" stroke-linecap="round" />
          <!-- Main upper metallic gold wire -->
          <path d="M 6,15 C 16,4 42,4 53,15" stroke="url(#mreSpiralGrad)" stroke-width="4.6" fill="none" stroke-linecap="round" />
          <!-- Specular metallic highlight -->
          <path d="M 10,13.2 C 19,5.5 39,5.5 49,13" stroke="rgba(255,252,235,0.88)" stroke-width="1.35" fill="none" stroke-linecap="round" />
          <path d="M 10,19.4 C 19,11.8 39,11.8 49,18.4" stroke="rgba(255,248,215,0.55)" stroke-width="1" fill="none" stroke-linecap="round" />
        </svg>
      </div>
    `).join('');

    // Render Prompts (Guided Mode)
    const promptsHtml = questions.map(q => {
      const val = current[q.key] || '';
      return `
        <div class="mre-prompt-block">
          <div class="mre-prompt-header">
            <div class="mre-prompt-badge">
              <span class="mre-prompt-badge-icon">${qIcons[q.icon] || icons.pen}</span>
              <h4 class="mre-prompt-badge-title">${q.title}</h4>
            </div>
          </div>
          <div class="mre-answer-box">
            <span class="mre-answer-label">MINHA LEITURA DO MERCADO</span>
            <textarea
              class="mre-prompt-textarea"
              data-prompt-key="${q.key}"
              placeholder="${escapeHtml(q.hint)}"
              rows="2"
            >${escapeHtml(val)}</textarea>
          </div>
        </div>
      `;
    }).join('');

    // Render Free Letter (Free Mode)
    const freeLetterVal = current.freeLetter || (current.marketScenario ? model.composeFullLetter(current) : '');
    const freeLetterHtml = `
      <div class="mre-free-letter-container">
        <div class="mre-answer-box mre-answer-box-free">
          <span class="mre-answer-label">MINHA LEITURA DO MERCADO</span>
          <textarea
            class="mre-free-letter-textarea"
            data-free-letter
            placeholder="Escreva livremente sua carta para si mesmo sobre o mercado..."
          >${escapeHtml(freeLetterVal)}</textarea>
        </div>
      </div>
    `;

    // Render Commitment Radios
    const activeCommitment = current.operationalCommitment || 'OPERATE_NORMALLY';
    const commitmentOptionsHtml = Object.values(commitments).map(c => {
      const isSelected = activeCommitment === c.id;
      const isCustom = c.id === 'CUSTOM';
      return `
        <div class="mre-radio-wrapper">
          <label class="mre-radio-pill ${isSelected ? 'selected' : ''}" data-commitment-id="${c.id}">
            <div class="mre-radio-circle">
              <div class="mre-radio-dot"></div>
            </div>
            <span class="mre-radio-text">${c.label}</span>
          </label>
          ${isCustom && isSelected ? `
            <input
              type="text"
              class="mre-custom-input"
              data-commitment-custom
              placeholder="Digite sua decisão personalizada..."
              value="${escapeHtml(current.operationalCommitmentCustom || '')}"
            />
          ` : ''}
        </div>
      `;
    }).join('');

    // Render Recent History
    const recentReadings = state.readings.slice(0, 4);
    let historyListHtml = '';
    if (recentReadings.length === 0) {
      historyListHtml = `
        <div class="mre-history-empty">
          <span class="mre-history-empty-icon">${icons.layers}</span>
          <p>Nenhuma leitura salva ainda.<br/>Sua primeira carta aparecerá aqui.</p>
        </div>
      `;
    } else {
      historyListHtml = recentReadings.map(r => {
        const isActive = current.id && current.id === r.id;
        const bInfo = r.commitmentInfo || model.getCommitmentInfo(r.operationalCommitment, r.operationalCommitmentCustom);
        return `
          <div class="mre-history-item ${isActive ? 'active' : ''}" data-reading-id="${r.id}">
            <div class="mre-history-item-left">
              <span class="mre-history-doc-icon">${icons.document}</span>
              <span class="mre-history-date">${r.dateShortBr}</span>
            </div>
            <div class="mre-history-item-right">
              <span class="mre-history-badge ${bInfo.badgeClass}">${escapeHtml(bInfo.badge)}</span>
              <button class="mre-history-dots-btn" data-delete-reading="${r.id}" title="Excluir">${icons.more}</button>
            </div>
          </div>
        `;
      }).join('');
    }

    root.innerHTML = `
      <!-- SVG Gradients Definition -->
      <svg width="0" height="0" class="mre-defs-svg" aria-hidden="true" style="position:absolute;width:0;height:0;">
        <defs>
          <linearGradient id="mreSpiralGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#78350f" />
            <stop offset="18%" stop-color="#eab308" />
            <stop offset="38%" stop-color="#fef9c3" />
            <stop offset="56%" stop-color="#d4af37" />
            <stop offset="82%" stop-color="#92400e" />
            <stop offset="100%" stop-color="#451a03" />
          </linearGradient>
          <linearGradient id="mreSpiralGradDeep" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#451a03" />
            <stop offset="35%" stop-color="#b45309" />
            <stop offset="60%" stop-color="#facc15" />
            <stop offset="100%" stop-color="#451a03" />
          </linearGradient>
        </defs>
      </svg>

      <div class="market-reading-page">
        <!-- Top Header -->
        <header class="mre-header">
          <div class="mre-header-left">
            <div class="mre-header-icon">${icons.pen}</div>
            <div class="mre-header-titles">
              <h1>Minha <span>Leitura de Mercado</span></h1>
              <p>Uma conversa comigo mesmo sobre o mercado e como devo agir agora.</p>
              <div class="mre-header-accent-line"></div>
            </div>
          </div>
          <div class="mre-header-quote">
            <span class="mre-quote-mark">“</span>
            <span class="mre-quote-text">O mercado não precisa se adaptar a mim. Eu preciso adaptar meu comportamento às condições do mercado.</span>
            <span class="mre-quote-mark">”</span>
          </div>
        </header>

        <!-- Main Workspace Grid: Left Decor | Center Notebook | Right Panel -->
        <main class="mre-main-grid">
          <!-- Coluna 1: Arte oficial aprovada (Trader de costas com tablet de candles sobre tapete preto e dourado) -->
          <aside class="mre-decor-column" aria-hidden="true">
            <div class="mre-decor-art-frame">
              <img
                class="mre-decor-art-img mre-decor-art-dark"
                src="assets/market-reading/market-reading-trader-tablet.jpg?v=20261216-1"
                alt=""
                decoding="async"
              />
              <img
                class="mre-decor-art-img mre-decor-art-light"
                src="assets/market-reading/market-reading-luz.jpg?v=20261221-1"
                alt=""
                decoding="async"
              />
            </div>
          </aside>

          <!-- Coluna 2: Caderno Central (Couro, Espiral Metálica, Folha Pautada Bege, Caneta de Luxo) -->
          <section class="mre-notebook-container" aria-label="Caderno de Leitura">
            <div class="mre-notebook-card">
              <!-- Moldura Externa Obsidian com Espiral 3D sobre a Folha -->
              <div class="mre-notebook-leather-frame">
                <!-- Coluna de Espirais Metálicas Douradas 3D -->
                <div class="mre-notebook-spiral-spine" aria-hidden="true">
                  ${spiralRingsHtml}
                </div>

                <!-- Folha Pautada do Caderno -->
                <div class="mre-notebook-page">
                  <!-- Cabeçalho do Caderno -->
                  <div class="mre-notebook-page-header">
                    <div class="mre-notebook-cal-group">
                      <span class="mre-notebook-cal-icon">${icons.calendar}</span>
                      <div class="mre-notebook-title-block">
                        <h2>Leitura de Mercado</h2>
                        <div class="mre-notebook-date">${current.dateFormattedBr || model.formatDateBr(new Date())}</div>
                      </div>
                    </div>
                    <!-- Seletor de Modo (Perguntas Guiadas / Texto Livre) -->
                    <div class="mre-mode-switcher">
                      <button class="mre-mode-btn ${state.mode === 'guided' ? 'active' : ''}" data-mode="guided">${icons.list}<span>Perguntas Guiadas</span></button>
                      <button class="mre-mode-btn ${state.mode === 'free' ? 'active' : ''}" data-mode="free">${icons.pen}<span>Texto Livre</span></button>
                    </div>
                  </div>

                  <!-- Conteúdo: Perguntas ou Texto Livre -->
                  ${state.mode === 'guided' ? `<div class="mre-prompts-container">${promptsHtml}</div>` : freeLetterHtml}
                </div>
              </div>
            </div>

            <!-- Caneta de Luxo na Lateral Direita do Caderno -->
            <div class="mre-notebook-pen" aria-hidden="true">
              <img src="assets/market-reading/market-reading-pen.png" alt="Caneta de luxo" class="mre-pen-img" />
            </div>
          </section>

          <!-- Coluna 3: Painel Lateral Direito (Leitura Hierárquica, Compromisso Operacional, Leituras Anteriores) -->
          <aside class="mre-sidebar-panel" aria-label="Compromisso e Histórico">
            <!-- Card 0: Hierarquia Técnica do Método Ouro (Estrutura -> Tracking -> Oscilação) -->
            <div class="mre-hierarchy-card" aria-label="Leitura Hierárquica Método Ouro">
              <div class="mre-card-header">
                <span class="mre-card-icon-target">${icons.layers}</span>
                <h3>Leitura Hierárquica</h3>
              </div>
              <p class="mre-card-subtitle">Estrutura (SMA 200 / SMA 20) → Tracking (SMA 20) → Oscilação (Keltner)</p>
              <ol class="mre-hierarchy-list">
                ${(model.HIERARCHY_GUIDE || []).map(item => `
                  <li class="mre-hierarchy-step">
                    <span class="mre-hierarchy-num">${item.step}</span>
                    <div>
                      <strong>${escapeHtml(item.title)}</strong>
                      <small>${escapeHtml(item.summary)}</small>
                    </div>
                  </li>
                `).join('')}
              </ol>
              <div class="mre-hierarchy-disclaimer">
                ${escapeHtml(model.BAND_INTERPRETATION_DISCLAIMER || 'Toque ou rompimento da Banda de Keltner evidencia oscilação e não confirma oportunidade automaticamente.')}
              </div>
            </div>

            <!-- Card 1: Meu Compromisso Operacional -->
            <div class="mre-commitment-card">
              <div class="mre-card-header">
                <span class="mre-card-icon-target">${icons.target}</span>
                <h3>Meu Compromisso Operacional</h3>
              </div>
              <p class="mre-card-subtitle">Com base na minha leitura de mercado, neste momento eu vou:</p>
              <div class="mre-commitment-options">
                ${commitmentOptionsHtml}
              </div>
            </div>

            <!-- Card 2: Leituras Anteriores -->
            <div class="mre-history-card">
              <div class="mre-history-card-header">
                <div class="mre-history-title-group">
                  <span class="mre-history-icon-clock">${icons.history}</span>
                  <h3>Leituras Anteriores</h3>
                </div>
                ${state.readings.length > 4 ? `
                  <button class="mre-see-all-btn" data-see-all>Ver todas (${state.readings.length}) →</button>
                ` : `
                  <button class="mre-see-all-btn" data-see-all>Ver todas →</button>
                `}
              </div>
              <div class="mre-history-list">
                ${historyListHtml}
              </div>
            </div>

            <!-- Botões de Ação Inferiores -->
            <div class="mre-action-buttons">
              <button class="mre-btn-save" id="mreBtnSave" title="Salvar esta leitura de mercado">
                ${icons.save}
                <span>Salvar Leitura de Mercado</span>
              </button>
              <button class="mre-btn-new" id="mreBtnNew" title="Começar uma nova leitura em branco">
                ${icons.plus}
                <span>Nova Leitura</span>
              </button>
            </div>
          </aside>
        </main>

        <!-- Modal de Histórico Completo -->
        ${state.showAllModal ? renderHistoryModal() : ''}
      </div>
    `;

    bindEvents(root);
  }

  /**
   * Renderiza o modal de histórico completo.
   */
  function renderHistoryModal() {
    const model = getModel();
    return `
      <div class="mre-modal-overlay" data-modal-overlay>
        <div class="mre-modal-card">
          <div class="mre-modal-header">
            <h3>Histórico de Leituras de Mercado</h3>
            <button class="mre-modal-close-btn" data-modal-close>✕</button>
          </div>
          <div class="mre-modal-body">
            ${state.readings.map(r => {
              const bInfo = r.commitmentInfo || (model ? model.getCommitmentInfo(r.operationalCommitment, r.operationalCommitmentCustom) : { badge: 'Normal', badgeClass: 'mre-badge-normal' });
              return `
                <div class="mre-history-item" data-reading-id="${r.id}">
                  <div class="mre-history-item-left">
                    <span class="mre-history-doc-icon">${icons.document}</span>
                    <span class="mre-history-date">${r.dateFormattedBr || r.dateShortBr}</span>
                  </div>
                  <div class="mre-history-item-right">
                    <span class="mre-history-badge ${bInfo.badgeClass}">${escapeHtml(bInfo.badge)}</span>
                    <button class="mre-history-dots-btn" data-delete-reading="${r.id}" title="Excluir">${icons.trash}</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderSaveButton() {
    const btn = document.getElementById('mreBtnSave');
    if (!btn) return;
    if (state.isSaving) {
      btn.innerHTML = `<span>Salvando...</span>`;
      btn.disabled = true;
    } else {
      btn.innerHTML = `${icons.save}<span>Salvar Leitura de Mercado</span>`;
      btn.disabled = false;
    }
  }

  /**
   * Vincula eventos de clique e digitação aos elementos do DOM.
   */
  function bindEvents(root) {
    // Mode Switcher
    root.querySelectorAll('[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetMode = btn.getAttribute('data-mode');
        if (targetMode === state.mode) return;
        state.mode = targetMode;
        render();
      });
    });

    // Inputs de perguntas guiadas
    root.querySelectorAll('[data-prompt-key]').forEach(ta => {
      ta.addEventListener('input', (e) => {
        const key = ta.getAttribute('data-prompt-key');
        if (state.currentReading) {
          state.currentReading[key] = e.target.value;
        }
      });
    });

    // Textarea de texto livre
    const freeLetterTa = root.querySelector('[data-free-letter]');
    if (freeLetterTa) {
      freeLetterTa.addEventListener('input', (e) => {
        if (state.currentReading) {
          state.currentReading.freeLetter = e.target.value;
        }
      });
    }

    // Seleção de compromisso operacional
    root.querySelectorAll('[data-commitment-id]').forEach(label => {
      label.addEventListener('click', () => {
        const cid = label.getAttribute('data-commitment-id');
        if (state.currentReading) {
          state.currentReading.operationalCommitment = cid;
          render();
        }
      });
    });

    // Input personalizado de compromisso
    const customInput = root.querySelector('[data-commitment-custom]');
    if (customInput) {
      customInput.addEventListener('input', (e) => {
        if (state.currentReading) {
          state.currentReading.operationalCommitmentCustom = e.target.value;
        }
      });
    }

    // Clique em item do histórico para carregar
    root.querySelectorAll('[data-reading-id]').forEach(item => {
      item.addEventListener('click', (e) => {
        if (e.target.closest('[data-delete-reading]')) return;
        const id = item.getAttribute('data-reading-id');
        loadReadingById(id);
      });
    });

    // Botão de excluir item do histórico
    root.querySelectorAll('[data-delete-reading]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-delete-reading');
        deleteReadingById(id);
      });
    });

    // Botão Salvar
    const btnSave = root.querySelector('#mreBtnSave');
    if (btnSave) {
      btnSave.addEventListener('click', () => {
        saveCurrentReading();
      });
    }

    // Botão Nova Leitura
    const btnNew = root.querySelector('#mreBtnNew');
    if (btnNew) {
      btnNew.addEventListener('click', () => {
        startNewReading();
      });
    }

    // Abrir modal Ver Todas
    const seeAllBtn = root.querySelector('[data-see-all]');
    if (seeAllBtn) {
      seeAllBtn.addEventListener('click', () => {
        state.showAllModal = true;
        render();
      });
    }

    // Fechar modal
    const closeBtn = root.querySelector('[data-modal-close]');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        state.showAllModal = false;
        render();
      });
    }

    const overlay = root.querySelector('[data-modal-overlay]');
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          state.showAllModal = false;
          render();
        }
      });
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function init() {
    const root = document.getElementById('marketReadingRoot');
    if (!root) return;
    loadReadings();
  }

  // Auto-init on page load or navigation
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Intercepta window.go para recarregar se entrar na tela
  const origGo = window.go;
  if (typeof origGo === 'function') {
    window.go = function (id, extra) {
      const res = origGo.apply(this, arguments);
      if (id === 'marketreading') {
        init();
      }
      return res;
    };
  }

  // Sync on login/auth
  window.addEventListener('healthyTrend:authenticated', () => {
    loadReadings();
  });

  window.MarketReadingController = {
    init,
    renderPage: init,
    loadReadings,
    saveCurrentReading,
    startNewReading,
    loadReadingById,
    state
  };
})();
