/**
 * HEALTHY TREND TRADER — CENTRAL DE ROTINA LIVRE (UI & NAVEGAÇÃO FLEXÍVEL)
 *
 * Reutiliza integralmente os 6 módulos existentes sem duplicar telas, regras
 * ou dados de negócio. Oferece:
 * - Visão geral #routinehub em Modo Livre
 * - Acompanhamento diário informativo separando consulta de atualização real
 * - Barra sequencial opcional (Anterior / Pular / Próxima / Voltar à Central)
 */
(function (root) {
  'use strict';

  const Model = root.RoutineHubModel;
  if (!Model) return;

  const ICONS = {
    hub: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/></svg>',
    dailyupdate: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 12h.01M2 10h20"/></svg>',
    dailyroutine: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 2v4M16 2v4M8 10h8M8 14h5"/></svg>',
    marketreading: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/></svg>',
    watchlist: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    journal: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    habits: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
    chevronRight: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    skip: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>'
  };

  let hubState = null;
  let currentActivePage = null;
  let flowOrigin = false;

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function loadState() {
    try {
      const raw = root.localStorage?.getItem(Model.STORAGE_KEY);
      hubState = Model.normalizeState(raw ? JSON.parse(raw) : null);
    } catch {
      hubState = Model.normalizeState(null);
    }
    return hubState;
  }

  function saveState() {
    try {
      root.localStorage?.setItem(Model.STORAGE_KEY, JSON.stringify(hubState));
    } catch {
      // ignora erro de quota
    }
  }

  function getState() {
    if (!hubState) return loadState();
    const today = Model.getDayKey();
    if (hubState.activeDayKey !== today) {
      hubState = Model.normalizeState(hubState, today);
      saveState();
    }
    return hubState;
  }

  function statusClass(status) {
    if (status === Model.ROUTINE_STATUS.UPDATED) return 'is-updated';
    if (status === Model.ROUTINE_STATUS.CONSULTED) return 'is-consulted';
    if (status === Model.ROUTINE_STATUS.PENDING) return 'is-pending';
    return 'is-not-visited';
  }

  function renderRoutineHubPage() {
    const container = document.getElementById('routinehub');
    if (!container) return;

    const state = getState();
    const day = Model.getDayRecord(state);
    const progress = Model.computeProgress(day);
    const historyDays = Object.keys(state.historyByDay || {}).filter(k => k < state.activeDayKey).length;

    const rowsHtml = Model.ROUTINE_ACTIVITIES.map((act) => {
      const entry = day.entries[act.id] || { status: Model.ROUTINE_STATUS.NOT_VISITED };
      const stLabel = Model.getStatusLabel(entry.status);
      const stCls = statusClass(entry.status);
      return `
        <button type="button" class="rh-activity-row" data-rh-open="${esc(act.id)}" aria-label="Abrir ${esc(act.label)} (${esc(stLabel)})">
          <span class="rh-activity-icon">${ICONS[act.id] || ICONS.hub}</span>
          <span class="rh-activity-copy">
            <span class="rh-activity-title">${esc(act.label)}</span>
            <span class="rh-activity-desc">${esc(act.desc)}</span>
          </span>
          <span class="rh-status-pill ${stCls}">
            <span class="rh-status-dot" aria-hidden="true"></span>
            ${esc(stLabel)}
          </span>
          <span class="rh-chevron">${ICONS.chevronRight}</span>
        </button>
      `;
    }).join('');

    const consultedNote = progress.consultedCount > 0
      ? `${progress.consultedCount} ${progress.consultedCount === 1 ? 'atividade apenas consultada' : 'atividades apenas consultadas'} (não contam como atualizadas).`
      : 'Abrir uma tela registra apenas consulta — somente ações salvas atualizam o progresso.';

    container.innerHTML = `
      <div class="rh-shell">
        <header class="rh-header">
          <div class="rh-header-main">
            <div class="rh-header-icon">${ICONS.hub}</div>
            <div>
              <div class="rh-title-row">
                <h1 class="rh-title">Central de Rotina</h1>
                <span class="rh-mode-pill" title="Sem obrigatoriedade. Você pode acessar, preencher, pular ou seguir a ordem que preferir.">
                  Modo Livre
                  <span class="rh-mode-info" aria-hidden="true">i</span>
                </span>
              </div>
              <p class="rh-subtitle">Acesse, consulte, atualize ou simplesmente avance. Você decide o que fazer.</p>
            </div>
          </div>
        </header>

        <div class="rh-grid">
          <section class="rh-list-card" aria-label="Atividades da rotina">
            ${rowsHtml}
          </section>

          <aside class="rh-side-stack" aria-label="Resumo informativo da rotina">
            <div class="rh-side-card">
              <h2 class="rh-side-card-title">Progresso da rotina</h2>
              <span class="rh-side-card-sub">(informativo)</span>
              <div class="rh-progress-row">
                <span class="rh-progress-count">${progress.updatedCount} de ${progress.totalCount} atividades</span>
                <span class="rh-progress-pct">${progress.percent}%</span>
              </div>
              <div class="rh-progress-track" role="progressbar" aria-valuenow="${progress.percent}" aria-valuemin="0" aria-valuemax="100">
                <div class="rh-progress-fill" style="width:${progress.percent}%;"></div>
              </div>
              <p class="rh-progress-meta">${esc(consultedNote)}</p>
            </div>

            <div class="rh-side-card">
              <div class="rh-free-head">
                <span class="rh-mode-info" aria-hidden="true">i</span>
                <h2 class="rh-side-card-title">Rotina Livre</h2>
              </div>
              <p class="rh-free-text">
                Sem obrigatoriedade. Você pode acessar, preencher, pular ou seguir a ordem que preferir.
              </p>
              ${historyDays > 0 ? `<div class="rh-history-note">Histórico preservado: ${historyDays} ${historyDays === 1 ? 'dia anterior registrado' : 'dias anteriores registrados'}.</div>` : ''}
            </div>
          </aside>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-rh-open]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-rh-open');
        openActivity(id, { fromHub: true });
      });
    });
  }

  function removeAllFlowBars() {
    document.querySelectorAll('.rh-flow-bar').forEach(el => el.remove());
  }

  function renderFlowBarForPage(pageId) {
    removeAllFlowBars();
    if (!flowOrigin || !Model.isRoutineActivity(pageId)) return;

    const section = document.getElementById(pageId);
    if (!section) return;

    const state = getState();
    const day = Model.getDayRecord(state);
    const progress = Model.computeProgress(day);
    const nav = Model.getNeighbors(pageId);
    if (!nav) return;

    const stepsHtml = Model.ROUTINE_ACTIVITIES.map((act) => {
      const entry = day.entries[act.id] || { status: Model.ROUTINE_STATUS.NOT_VISITED };
      const isCurrent = act.id === pageId;
      const isUpdated = entry.status === Model.ROUTINE_STATUS.UPDATED;
      const isConsulted = entry.status === Model.ROUTINE_STATUS.CONSULTED;
      const cls = [
        'rh-step-btn',
        isCurrent ? 'is-current' : '',
        isUpdated ? 'is-updated' : '',
        (!isUpdated && isConsulted) ? 'is-consulted' : ''
      ].filter(Boolean).join(' ');

      return `
        <button type="button" class="${cls}" data-rh-jump="${esc(act.id)}" title="${esc(act.label)} — ${esc(Model.getStatusLabel(entry.status))}">
          <span class="rh-step-circle">${isUpdated && !isCurrent ? ICONS.check : act.step}</span>
          <span>${esc(act.shortLabel)}</span>
        </button>
      `;
    }).join('');

    const bar = document.createElement('nav');
    bar.id = 'routineHubFlowBar';
    bar.className = 'rh-flow-bar';
    bar.setAttribute('aria-label', 'Navegação opcional da Central de Rotina');
    bar.innerHTML = `
      <div class="rh-flow-top">
        <div class="rh-flow-meta">
          <strong>Minha Rotina</strong>
          <span>${progress.updatedCount} de ${progress.totalCount} atividades atualizadas</span>
          <span class="rh-mode-pill" title="Nenhuma etapa é obrigatória">Modo Livre · Sem obrigatoriedade</span>
        </div>
        <button type="button" class="rh-flow-btn" data-rh-hub="true">Voltar à Central</button>
      </div>
      <div class="rh-flow-stepper">${stepsHtml}</div>
      <div class="rh-flow-actions">
        <button type="button" class="rh-flow-btn" data-rh-prev="true" ${nav.prev ? '' : 'disabled'}>← Anterior</button>
        <div class="rh-flow-actions-right">
          <button type="button" class="rh-flow-btn" data-rh-skip="true" ${nav.next ? '' : 'disabled'}>${ICONS.skip} Pular</button>
          <button type="button" class="rh-flow-btn is-primary" data-rh-next="true">${nav.next ? 'Próxima →' : 'Concluir visita'}</button>
        </div>
      </div>
    `;

    section.insertBefore(bar, section.firstChild);

    bar.querySelector('[data-rh-hub]')?.addEventListener('click', () => returnToHub());
    bar.querySelector('[data-rh-prev]')?.addEventListener('click', () => {
      if (nav.prev) openActivity(nav.prev.id, { fromHub: true });
    });
    bar.querySelector('[data-rh-skip]')?.addEventListener('click', () => {
      hubState = Model.markSkipped(getState(), pageId);
      saveState();
      if (nav.next) openActivity(nav.next.id, { fromHub: true });
      else returnToHub();
    });
    bar.querySelector('[data-rh-next]')?.addEventListener('click', () => {
      if (nav.next) openActivity(nav.next.id, { fromHub: true });
      else returnToHub();
    });
    bar.querySelectorAll('[data-rh-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-rh-jump');
        if (target) openActivity(target, { fromHub: true });
      });
    });
  }

  function openActivity(activityId, { fromHub = false } = {}) {
    if (!Model.isRoutineActivity(activityId)) return;
    if (fromHub) flowOrigin = true;
    hubState = Model.markConsulted(getState(), activityId);
    saveState();
    currentActivePage = activityId;
    if (typeof root.go === 'function') {
      root.go(activityId);
    }
    setTimeout(() => renderFlowBarForPage(activityId), 40);
  }

  function returnToHub() {
    flowOrigin = false;
    removeAllFlowBars();
    currentActivePage = 'routinehub';
    if (typeof root.go === 'function') {
      root.go('routinehub');
    }
    renderRoutineHubPage();
  }

  function markUpdated(activityId) {
    if (!Model.isRoutineActivity(activityId)) return;
    hubState = Model.markUpdated(getState(), activityId);
    saveState();
    if (currentActivePage === 'routinehub') {
      renderRoutineHubPage();
    } else if (flowOrigin && Model.isRoutineActivity(currentActivePage)) {
      renderFlowBarForPage(currentActivePage);
    }
  }

  function hookGoNavigation() {
    if (typeof root.go !== 'function' || root.go.__routineHubWrapped) return;
    const originalGo = root.go;
    const wrapped = function (pageId, ...rest) {
      const result = originalGo.call(this, pageId, ...rest);
      const target = String(pageId || '').trim();
      currentActivePage = target;

      if (target === 'routinehub') {
        flowOrigin = false;
        removeAllFlowBars();
        renderRoutineHubPage();
      } else if (Model.isRoutineActivity(target)) {
        hubState = Model.markConsulted(getState(), target);
        saveState();
        setTimeout(() => renderFlowBarForPage(target), 30);
      } else {
        removeAllFlowBars();
      }
      return result;
    };
    wrapped.__routineHubWrapped = true;
    root.go = wrapped;
  }

  function bindSaveEvents() {
    const eventMap = [
      ['healthyTrend:dailyUpdateSaved', 'dailyupdate'],
      ['healthyTrend:dailyRoutineUpdated', 'dailyroutine'],
      ['healthyTrend:marketReadingUpdated', 'marketreading'],
      ['healthyTrend:watchlistUpdated', 'watchlist'],
      ['healthyTrend:journalUpdated', 'journal'],
      ['healthyTrend:habitsUpdated', 'habits']
    ];
    for (const [evtName, actId] of eventMap) {
      root.addEventListener(evtName, () => markUpdated(actId));
    }
    root.addEventListener('healthyTrend:routineActivityUpdated', (e) => {
      const actId = e?.detail?.activityId || e?.detail?.id;
      if (actId) markUpdated(actId);
    });
  }

  function init() {
    loadState();
    hookGoNavigation();
    bindSaveEvents();
    renderRoutineHubPage();
    // Re-tenta hook caso window.go seja definido depois no carregamento
    setTimeout(hookGoNavigation, 350);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  root.RoutineHub = {
    openActivity,
    returnToHub,
    markUpdated,
    render: renderRoutineHubPage,
    renderFlowBarForPage,
    getState,
    getTodayProgress: () => Model.computeProgress(Model.getDayRecord(getState()))
  };
})(typeof window !== 'undefined' ? window : globalThis);
