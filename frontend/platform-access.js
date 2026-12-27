(() => {
  'use strict';

  const Model = window.PlatformAccessModel;
  if (!Model) return;

  const state = {
    loading: false,
    loadedOnce: false,
    sessions: [],
    sessionsError: null,
    preferences: { ...Model.DEFAULT_PREFERENCES },
    preferencesError: null,
    monitor: null,
    monitorError: null,
    lastCommunicationAt: null,
    selectedDayKey: null,
    hoveredDayKey: null,
    helpExpanded: false,
    monitorBusy: false,
    monitorActionError: null,
    monitorActionSuccess: null,
    configSaving: false,
    configFeedback: null, // { tone: 'good' | 'error' | 'saving', message: string }
    executableValidationError: null,
    dirtyFields: false,
    selfSaveGuard: 0,
    pollTimerId: null,
    requestToken: 0
  };

  function esc(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function notify(message) {
    if (typeof window.showToast === 'function') {
      window.showToast(message);
    }
  }

  function isAuthenticated() {
    return Boolean(window.healthyTrendApi && typeof window.healthyTrendApi.isAuthenticated === 'function' && window.healthyTrendApi.isAuthenticated());
  }

  function getRoot() {
    return document.getElementById('platformaccess');
  }

  function isPageVisible() {
    const root = getRoot();
    return Boolean(root && root.classList.contains('active') && !document.hidden);
  }

  function clearConfigFeedbackLater(expectedMessage) {
    window.setTimeout(() => {
      if (state.configFeedback && state.configFeedback.message === expectedMessage && state.configFeedback.tone === 'good') {
        state.configFeedback = null;
        updateConfigFeedbackDom();
      }
    }, 5500);
  }

  function clearMonitorFeedbackLater(expectedMessage) {
    window.setTimeout(() => {
      if (state.monitorActionSuccess === expectedMessage) {
        state.monitorActionSuccess = null;
        renderMonitorRegionOnly();
      }
    }, 4500);
  }

  function svgIcon(name) {
    const icons = {
      activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
      clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
      calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
      trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><polyline points="14 7 21 7 21 14"/></svg>',
      monitor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
      sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
      help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
      chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
      refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
      check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
      alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
      power: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>',
      chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
      info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };
    return icons[name] || '';
  }

  function renderHeader(monitorState) {
    const statusTone = monitorState ? monitorState.tone : 'muted';
    const statusBadge = monitorState ? monitorState.badge : 'CARREGANDO';
    return `
      <header class="pa-header" aria-label="Cabeçalho de uso do Profit Trader">
        <div class="pa-header-main">
          <span class="pa-eyebrow">DADOS &amp; PERFORMANCE / USO DA PLATAFORMA</span>
          <h1>Uso do Profit Trader</h1>
          <p class="pa-subtitle">Acompanhe sessões, duração e interações com o aplicativo de trading.</p>
        </div>
        <div class="pa-header-actions">
          <span class="pa-status-pill pa-tone-${esc(statusTone)}" data-pa-header-status>
            <span class="pa-status-dot" aria-hidden="true"></span>
            <span>${esc(statusBadge)}</span>
          </span>
          <button type="button" class="pa-icon-btn" data-pa-action="refresh-all" title="Atualizar dados e status do monitor" aria-label="Atualizar dados e status do monitor" ${state.loading ? 'disabled' : ''}>
            ${svgIcon('refresh')}
            <span>Atualizar</span>
          </button>
        </div>
      </header>
    `;
  }

  function renderLoadingSkeletons() {
    return `
      <div class="pa-shell" data-pa-state="loading" aria-busy="true" aria-live="polite">
        ${renderHeader({ tone: 'muted', badge: 'VERIFICANDO...' })}
        <section class="pa-kpi-grid" aria-label="Carregando indicadores principais">
          ${[0, 1, 2, 3].map((idx) => `
            <article class="pa-kpi-card${idx === 1 ? ' pa-kpi-featured' : ''} pa-skeleton-card">
              <div class="pa-skel pa-skel-label"></div>
              <div class="pa-skel pa-skel-value"></div>
              <div class="pa-skel pa-skel-sub"></div>
            </article>
          `).join('')}
        </section>
        <div class="pa-primary-grid">
          <section class="pa-card pa-history-card">
            <div class="pa-card-head">
              <div>
                <div class="pa-skel pa-skel-title"></div>
                <div class="pa-skel pa-skel-sub" style="margin-top:8px;width:240px"></div>
              </div>
            </div>
            <div class="pa-chart-skeleton">
              ${[42, 68, 25, 84, 54, 30, 62].map((h) => `<div class="pa-skel-bar" style="height:${h}%"></div>`).join('')}
            </div>
          </section>
          <section class="pa-card pa-monitor-card">
            <div class="pa-skel pa-skel-title"></div>
            <div class="pa-skel pa-skel-sub" style="margin-top:10px;width:85%"></div>
            <div class="pa-skel pa-skel-block" style="margin-top:18px;height:110px"></div>
            <div class="pa-skel pa-skel-block" style="margin-top:14px;height:42px"></div>
          </section>
        </div>
        <section class="pa-card pa-config-card">
          <div class="pa-skel pa-skel-title"></div>
          <div class="pa-skel-grid-2">
            <div class="pa-skel pa-skel-block" style="height:56px"></div>
            <div class="pa-skel pa-skel-block" style="height:56px"></div>
          </div>
          <div class="pa-skel-grid-2" style="margin-top:14px">
            <div class="pa-skel pa-skel-block" style="height:72px"></div>
            <div class="pa-skel pa-skel-block" style="height:72px"></div>
            <div class="pa-skel pa-skel-block" style="height:72px"></div>
            <div class="pa-skel pa-skel-block" style="height:72px"></div>
          </div>
        </section>
      </div>
    `;
  }

  function renderUnauthenticated() {
    return `
      <div class="pa-shell" data-pa-state="unauthenticated">
        ${renderHeader({ tone: 'muted', badge: 'DESCONECTADO' })}
        <section class="pa-card pa-empty-auth">
          <div class="pa-empty-icon">${svgIcon('monitor')}</div>
          <h2>Entre no workspace para monitorar o Profit Trader</h2>
          <p>Faça login na sua conta para consultar o histórico de sessões, acompanhar o status do monitor local e salvar as preferências de rastreamento.</p>
        </section>
      </div>
    `;
  }

  function renderKpiSummary(summary) {
    const hasHistoryError = Boolean(state.sessionsError);
    const openingsValue = hasHistoryError ? '—' : summary.openingsTodayFormatted;
    const openingsSub = hasHistoryError
      ? 'Indisponível no momento'
      : (summary.openingsToday === 1 ? '1 sessão iniciada hoje' : `${summary.openingsTodayFormatted} sessões iniciadas hoje`);

    const durationValue = hasHistoryError ? '—' : summary.durationTodayFormatted;
    const durationSub = hasHistoryError
      ? 'Aguardando reconexão com histórico'
      : (summary.durationTodaySeconds > 0
        ? `Acumulado real hoje (${summary.durationTodayPrecise})`
        : 'Nenhuma sessão contabilizada hoje');

    const lastAccessDate = hasHistoryError
      ? '—'
      : (summary.lastAccess.hasValue ? summary.lastAccess.dateLabel : '—');
    const lastAccessTime = hasHistoryError
      ? 'Sem leitura recente'
      : (summary.lastAccess.hasValue
        ? `às ${summary.lastAccess.timeLabel}`
        : 'Nenhum acesso registrado');

    const avgValue = hasHistoryError ? '—' : summary.dailyAverageFormatted;
    const avgSub = hasHistoryError
      ? 'Indisponível no momento'
      : (summary.totalSessionsPeriod > 0
        ? `Base: ${Model.formatIntegerBR(summary.totalSessionsPeriod)} registros no histórico`
        : 'Aguardando sessões registradas');

    return `
      <section class="pa-kpi-grid" aria-label="Indicadores principais de utilização">
        <article class="pa-kpi-card" data-pa-kpi="openings-today">
          <div class="pa-kpi-head">
            <span class="pa-kpi-label">ABERTURAS HOJE</span>
            <span class="pa-kpi-ico">${svgIcon('activity')}</span>
          </div>
          <div class="pa-kpi-value">${esc(openingsValue)}</div>
          <div class="pa-kpi-meta">${esc(openingsSub)}</div>
        </article>

        <article class="pa-kpi-card pa-kpi-featured" data-pa-kpi="duration-today">
          <div class="pa-kpi-head">
            <span class="pa-kpi-label">TEMPO HOJE</span>
            <span class="pa-kpi-ico pa-kpi-ico-gold">${svgIcon('clock')}</span>
          </div>
          <div class="pa-kpi-value pa-kpi-value-featured">${esc(durationValue)}</div>
          <div class="pa-kpi-meta">${esc(durationSub)}</div>
        </article>

        <article class="pa-kpi-card" data-pa-kpi="last-access">
          <div class="pa-kpi-head">
            <span class="pa-kpi-label">ÚLTIMO ACESSO</span>
            <span class="pa-kpi-ico">${svgIcon('calendar')}</span>
          </div>
          <div class="pa-kpi-value pa-kpi-value-compact">${esc(lastAccessDate)}</div>
          <div class="pa-kpi-meta">${esc(lastAccessTime)}</div>
        </article>

        <article class="pa-kpi-card" data-pa-kpi="daily-average">
          <div class="pa-kpi-head">
            <span class="pa-kpi-label">MÉDIA DIÁRIA</span>
            <span class="pa-kpi-ico" title="Calculada sobre o histórico consultado conforme o critério original da plataforma.">${svgIcon('trend')}</span>
          </div>
          <div class="pa-kpi-value">${esc(avgValue)}</div>
          <div class="pa-kpi-meta">${esc(avgSub)}</div>
        </article>
      </section>
    `;
  }

  function renderDayDetail(weekly) {
    const selectedDay = weekly.days.find((d) => d.dayKey === state.selectedDayKey)
      || weekly.days.find((d) => d.dayKey === weekly.defaultSelectedDayKey)
      || weekly.days[weekly.days.length - 1];

    if (!selectedDay) return '';

    const openingsLabel = selectedDay.openings === 1
      ? '1 abertura'
      : `${Model.formatIntegerBR(selectedDay.openings)} aberturas`;

    const sessionsMarkup = selectedDay.sessions.length
      ? `
        <div class="pa-day-sessions" role="list" aria-label="Sessões registradas em ${esc(selectedDay.fullDateLabel)}">
          ${selectedDay.sessions.slice(0, 8).map((sess, idx) => {
            const closeText = sess.isOngoing
              ? '<span class="pa-session-live">Em andamento</span>'
              : esc(sess.closedTimeLabel);
            return `
              <div class="pa-session-row" role="listitem">
                <div class="pa-session-col pa-session-index">#${selectedDay.sessions.length - idx}</div>
                <div class="pa-session-col pa-session-time">
                  <span class="pa-session-k">Abertura</span>
                  <strong>${esc(sess.openedTimeLabel)}</strong>
                </div>
                <div class="pa-session-col pa-session-time">
                  <span class="pa-session-k">Encerramento</span>
                  <strong>${closeText}</strong>
                </div>
                <div class="pa-session-col pa-session-dur">
                  <span class="pa-session-k">Duração</span>
                  <strong>${esc(sess.durationFormatted)}</strong>
                </div>
              </div>
            `;
          }).join('')}
          ${selectedDay.sessions.length > 8
            ? `<div class="pa-sessions-more">Exibindo as 8 sessões mais recentes de ${Model.formatIntegerBR(selectedDay.sessions.length)} registradas neste dia.</div>`
            : ''}
        </div>
      `
      : `
        <div class="pa-day-empty-note">
          Nenhuma sessão registrada neste dia.
        </div>
      `;

    return `
      <div class="pa-day-detail" data-pa-day-detail>
        <div class="pa-day-detail-head">
          <div>
            <span class="pa-day-detail-eyebrow">DETALHAMENTO DO DIA SELECIONADO${selectedDay.isToday ? ' · HOJE' : ''}</span>
            <h3>${esc(selectedDay.fullDateLabel)}</h3>
          </div>
          <div class="pa-day-detail-totals">
            <span class="pa-detail-chip"><strong>${esc(selectedDay.durationPrecise)}</strong> tempo total</span>
            <span class="pa-detail-chip"><strong>${esc(openingsLabel)}</strong></span>
          </div>
        </div>
        ${sessionsMarkup}
      </div>
    `;
  }

  function renderWeeklyHistoryCard(weekly) {
    const headerSummary = !state.sessionsError && weekly.hasWeekActivity
      ? `<div class="pa-week-summary-chips">
           <span class="pa-meta-chip"><strong>${esc(weekly.totalWeekDurationPrecise)}</strong> na semana</span>
           <span class="pa-meta-chip"><strong>${Model.formatIntegerBR(weekly.totalWeekOpenings)}</strong> ${weekly.totalWeekOpenings === 1 ? 'abertura' : 'aberturas'}</span>
         </div>`
      : '<span class="pa-period-badge">Últimos 7 dias</span>';

    let bodyMarkup = '';

    if (state.sessionsError) {
      bodyMarkup = `
        <div class="pa-state-box pa-state-error" role="alert" data-pa-history-error>
          <div class="pa-state-ico">${svgIcon('alert')}</div>
          <div class="pa-state-copy">
            <h3>Não foi possível carregar o histórico de utilização</h3>
            <p>${esc(state.sessionsError)}</p>
          </div>
          <button type="button" class="pa-btn pa-btn-secondary" data-pa-action="retry-history">
            ${svgIcon('refresh')}
            <span>Tentar novamente</span>
          </button>
        </div>
      `;
    } else if (!weekly.hasWeekActivity) {
      bodyMarkup = `
        <div class="pa-state-box pa-state-empty" data-pa-history-empty>
          <div class="pa-state-ico">${svgIcon('chart')}</div>
          <div class="pa-state-copy">
            <h3>Nenhuma atividade registrada neste período.</h3>
            <p>O histórico de utilização será apresentado assim que o monitor registrar novas sessões.</p>
          </div>
        </div>
      `;
    } else {
      const chartW = 720;
      const chartH = 248;
      const padLeft = 54;
      const padRight = 18;
      const padTop = 18;
      const padBottom = 48;
      const plotW = chartW - padLeft - padRight;
      const plotH = chartH - padTop - padBottom;
      const slotW = plotW / weekly.days.length;
      const barW = Math.min(46, Math.max(24, slotW * 0.48));
      const scaleMax = weekly.scaleMaxSeconds || 3600;
      const selectedKey = state.selectedDayKey || weekly.defaultSelectedDayKey;

      const gridLines = weekly.yTicks.map((tick) => {
        const ratio = scaleMax > 0 ? tick.seconds / scaleMax : 0;
        const y = padTop + plotH - ratio * plotH;
        return `
          <g class="pa-grid-row">
            <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${chartW - padRight}" y2="${y.toFixed(1)}" class="pa-grid-line${tick.seconds === 0 ? ' pa-grid-zero' : ''}" />
            <text x="${padLeft - 10}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="pa-axis-y-label">${esc(tick.label)}</text>
          </g>
        `;
      }).join('');

      const bars = weekly.days.map((day, idx) => {
        const cx = padLeft + slotW * idx + slotW / 2;
        const bx = cx - barW / 2;
        const ratio = scaleMax > 0 ? Math.min(1, day.durationSeconds / scaleMax) : 0;
        const rawHeight = ratio * plotH;
        const barH = day.durationSeconds > 0 ? Math.max(6, rawHeight) : 3;
        const by = padTop + plotH - barH;
        const isSelected = day.dayKey === selectedKey;
        const isZero = day.durationSeconds === 0;
        const openingsTxt = day.openings === 1 ? '1 abertura' : `${day.openings} aberturas`;
        const ariaLabel = `${day.fullDateLabel}${day.isToday ? ' (Hoje)' : ''}: ${day.durationPrecise}, ${openingsTxt}`;

        return `
          <g class="pa-bar-group${isSelected ? ' is-selected' : ''}${day.isToday ? ' is-today' : ''}${isZero ? ' is-zero' : ''}"
             tabindex="0"
             role="button"
             aria-pressed="${isSelected ? 'true' : 'false'}"
             aria-label="${esc(ariaLabel)}"
             data-pa-day-key="${esc(day.dayKey)}"
             data-pa-day-index="${idx}">
            <rect x="${(cx - slotW * 0.44).toFixed(1)}" y="${padTop}" width="${(slotW * 0.88).toFixed(1)}" height="${(plotH + padBottom - 4).toFixed(1)}" rx="10" class="pa-bar-hit" />
            <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="${isZero ? '1.5' : '6'}" class="pa-bar-rect" />
            ${day.durationSeconds > 0
              ? `<text x="${cx.toFixed(1)}" y="${Math.max(12, by - 7).toFixed(1)}" text-anchor="middle" class="pa-bar-val">${esc(day.durationFormatted)}</text>`
              : ''}
            <text x="${cx.toFixed(1)}" y="${(padTop + plotH + 20).toFixed(1)}" text-anchor="middle" class="pa-axis-x-day">${esc(day.axisWeekday)}</text>
            <text x="${cx.toFixed(1)}" y="${(padTop + plotH + 35).toFixed(1)}" text-anchor="middle" class="pa-axis-x-date">${esc(day.isToday ? 'Hoje' : day.axisDay)}</text>
          </g>
        `;
      }).join('');

      const srTableRows = weekly.days.map((day) => `
        <tr>
          <td>${esc(day.fullDateLabel)}${day.isToday ? ' (Hoje)' : ''}</td>
          <td>${esc(day.durationPrecise)}</td>
          <td>${Model.formatIntegerBR(day.openings)}</td>
        </tr>
      `).join('');

      bodyMarkup = `
        <div class="pa-chart-wrap" data-pa-chart-wrap>
          <div class="pa-chart-tooltip" data-pa-tooltip role="status" aria-live="polite" hidden></div>
          <svg class="pa-chart-svg" viewBox="0 0 ${chartW} ${chartH}" role="img" aria-label="Gráfico de barras de utilização do Profit Trader nos últimos 7 dias">
            <defs>
              <linearGradient id="paBarGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#E3BF6B" />
                <stop offset="100%" stop-color="#B98D32" />
              </linearGradient>
              <linearGradient id="paBarToday" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#F2D488" />
                <stop offset="100%" stop-color="#D6AD54" />
              </linearGradient>
            </defs>
            ${gridLines}
            ${bars}
          </svg>
          <table class="pa-sr-only" aria-label="Dados tabulares de utilização nos últimos 7 dias">
            <thead>
              <tr><th>Data</th><th>Tempo total</th><th>Aberturas</th></tr>
            </thead>
            <tbody>${srTableRows}</tbody>
          </table>
        </div>
        ${renderDayDetail(weekly)}
      `;
    }

    return `
      <section class="pa-card pa-history-card" aria-label="Utilização nos últimos 7 dias">
        <div class="pa-card-head">
          <div>
            <span class="pa-card-eyebrow">HISTÓRICO DE UTILIZAÇÃO</span>
            <h2>Utilização nos últimos 7 dias</h2>
          </div>
          ${headerSummary}
        </div>
        ${bodyMarkup}
      </section>
    `;
  }

  function renderMonitorStatusCard(monitorState) {
    const busyText = state.monitorBusy
      ? (monitorState.isMonitorEnabled ? 'Desativando monitor...' : 'Ativando monitor...')
      : monitorState.actionLabel;

    const btnClass = monitorState.isMonitorEnabled
      ? 'pa-btn pa-btn-secondary'
      : 'pa-btn pa-btn-primary';

    const metaRows = [];
    if (monitorState.executable) {
      metaRows.push(`
        <div class="pa-monitor-meta-row">
          <span>Executável configurado</span>
          <code>${esc(monitorState.executable)}</code>
        </div>
      `);
    }
    if (monitorState.windowStateLabel) {
      metaRows.push(`
        <div class="pa-monitor-meta-row">
          <span>Estado da janela</span>
          <strong>${esc(monitorState.windowStateLabel)}</strong>
        </div>
      `);
    }
    metaRows.push(`
      <div class="pa-monitor-meta-row">
        <span>Última comunicação</span>
        <strong>${esc(monitorState.lastCommunicationLabel || 'Ainda não confirmada')}</strong>
      </div>
    `);

    const activeEventsCount = Model.MONITORED_EVENTS.filter((ev) => Boolean(state.preferences[ev.key])).length;
    metaRows.push(`
      <div class="pa-monitor-meta-row">
        <span>Eventos habilitados</span>
        <strong>${activeEventsCount} de ${Model.MONITORED_EVENTS.length}</strong>
      </div>
    `);

    const feedbackBlock = state.monitorActionError
      ? `<div class="pa-inline-alert pa-alert-error" role="alert">${svgIcon('alert')}<span>${esc(state.monitorActionError)}</span></div>`
      : (state.monitorActionSuccess
        ? `<div class="pa-inline-alert pa-alert-good" role="status">${svgIcon('check')}<span>${esc(state.monitorActionSuccess)}</span></div>`
        : '');

    const errorDetailBlock = (monitorState.code === Model.MONITOR_STATES.NO_COMMUNICATION || monitorState.code === Model.MONITOR_STATES.ERROR) && monitorState.errorMessage
      ? `<div class="pa-monitor-diagnostic"><strong>Detalhe técnico:</strong> ${esc(monitorState.errorMessage)}</div>`
      : '';

    return `
      <section class="pa-card pa-monitor-card" data-pa-monitor-region aria-label="Status operacional do monitor local do Windows">
        <div class="pa-card-head">
          <div>
            <span class="pa-card-eyebrow">STATUS OPERACIONAL</span>
            <h2>Monitor local do Windows</h2>
          </div>
          <button type="button" class="pa-ghost-icon" data-pa-action="check-monitor" title="Verificar comunicação com o monitor local" aria-label="Verificar comunicação com o monitor local" ${state.monitorBusy ? 'disabled' : ''}>
            ${svgIcon('refresh')}
          </button>
        </div>
        <p class="pa-card-subtitle">Acompanhe a comunicação entre o Healthy Trend Trader e o Profit Trader instalado nesta máquina.</p>

        <div class="pa-monitor-state-panel pa-tone-${esc(monitorState.tone)}" data-pa-monitor-code="${esc(monitorState.code)}">
          <div class="pa-monitor-state-top">
            <span class="pa-status-pill pa-tone-${esc(monitorState.tone)}">
              <span class="pa-status-dot" aria-hidden="true"></span>
              <span>${esc(monitorState.badge)}</span>
            </span>
          </div>
          <div class="pa-monitor-headline">${esc(monitorState.headline)}</div>
          <p class="pa-monitor-desc">${esc(monitorState.description)}</p>
          ${errorDetailBlock}
        </div>

        <div class="pa-monitor-meta">
          ${metaRows.join('')}
        </div>

        ${feedbackBlock}

        <div class="pa-monitor-footer">
          <button type="button"
                  id="profitMonitorToggleBtn"
                  class="${btnClass}"
                  data-pa-action="toggle-monitor"
                  ${state.monitorBusy ? 'disabled aria-busy="true"' : ''}>
            ${svgIcon('power')}
            <span>${esc(busyText)}</span>
          </button>
        </div>
      </section>
    `;
  }

  function renderConfigFeedbackBadge() {
    if (!state.configFeedback) return '';
    const { tone, message } = state.configFeedback;
    const ico = tone === 'good' ? svgIcon('check') : (tone === 'error' ? svgIcon('alert') : '');
    return `
      <span class="pa-save-feedback pa-save-${esc(tone)}" role="status" aria-live="polite">
        ${ico}
        <span>${esc(message)}</span>
      </span>
    `;
  }

  function renderConfigurationCard() {
    const p = Model.normalizePreferences(state.preferences);

    const eventsMarkup = Model.MONITORED_EVENTS.map((ev) => {
      const checked = Boolean(p[ev.key]);
      return `
        <label class="pa-event-tile${checked ? ' is-enabled' : ''}" data-pa-event-key="${esc(ev.key)}">
          <span class="pa-event-check">
            <input type="checkbox"
                   data-profit-setting="${esc(ev.key)}"
                   ${checked ? 'checked' : ''}
                   ${state.configSaving ? 'disabled' : ''} />
            <span class="pa-checkbox-visual" aria-hidden="true">${checked ? svgIcon('check') : ''}</span>
          </span>
          <span class="pa-event-copy">
            <span class="pa-event-top">
              <strong>${esc(ev.title)}</strong>
              <span class="pa-event-state">${checked ? 'Ativo' : 'Desativado'}</span>
            </span>
            <small>${esc(ev.description)}</small>
          </span>
        </label>
      `;
    }).join('');

    const prefErrorBanner = state.preferencesError
      ? `<div class="pa-inline-alert pa-alert-error" role="alert">${svgIcon('alert')}<span>${esc(state.preferencesError)}</span></div>`
      : '';

    return `
      <section class="pa-card pa-config-card" data-pa-config-region aria-label="Configuração do monitor">
        <div class="pa-card-head">
          <div>
            <span class="pa-card-eyebrow">PREFERÊNCIAS DE RASTREAMENTO</span>
            <h2>Configuração do monitor</h2>
            <p class="pa-card-subtitle">Defina o aplicativo e os eventos que o monitor local deverá registrar.</p>
          </div>
          <div class="pa-config-head-right" data-pa-config-feedback>
            ${renderConfigFeedbackBadge()}
          </div>
        </div>

        ${prefErrorBanner}

        <div class="pa-target-grid">
          <div class="pa-field">
            <label for="paTargetAppName">Aplicativo monitorado</label>
            <input id="paTargetAppName"
                   type="text"
                   maxlength="80"
                   data-profit-setting="targetAppName"
                   value="${esc(p.targetAppName)}"
                   placeholder="Profit Trader · Nelógica" />
          </div>
          <div class="pa-field">
            <label for="paTargetExecutable">Executável no Windows</label>
            <div class="pa-input-action-row">
              <input id="paTargetExecutable"
                     type="text"
                     maxlength="160"
                     data-profit-setting="targetExecutable"
                     value="${esc(p.targetExecutable)}"
                     placeholder="profitchart.exe"
                     aria-invalid="${state.executableValidationError ? 'true' : 'false'}" />
              <button type="button"
                      class="pa-btn pa-btn-subtle"
                      data-pa-action="save-target-fields"
                      ${state.configSaving ? 'disabled' : ''}>
                Salvar
              </button>
            </div>
            ${state.executableValidationError
              ? `<span class="pa-field-error" role="alert">${esc(state.executableValidationError)}</span>`
              : '<span class="pa-field-hint">Informe exatamente o nome exibido na coluna Nome do Gerenciador de Tarefas.</span>'}
          </div>
        </div>

        <div class="pa-events-section">
          <div class="pa-events-header">
            <span class="pa-events-label">EVENTOS MONITORADOS</span>
            <span class="pa-events-hint">Alterações são salvas automaticamente após confirmação.</span>
          </div>
          <div class="pa-events-grid">
            ${eventsMarkup}
          </div>
        </div>
      </section>
    `;
  }

  function renderCollapsibleHelp() {
    const expanded = Boolean(state.helpExpanded);
    return `
      <section class="pa-card pa-help-card${expanded ? ' is-expanded' : ''}" aria-label="Ajuda e instruções de configuração">
        <button type="button"
                class="pa-help-trigger"
                data-pa-action="toggle-help"
                aria-expanded="${expanded ? 'true' : 'false'}"
                aria-controls="paHelpBody">
          <span class="pa-help-trigger-left">
            <span class="pa-help-ico">${svgIcon('help')}</span>
            <span class="pa-help-titles">
              <strong>Como configurar o monitor no Windows</strong>
              <span>Aprenda a localizar o executável do Profit Trader para configurar o monitor local.</span>
            </span>
          </span>
          <span class="pa-help-chevron" aria-hidden="true">${svgIcon('chevron')}</span>
        </button>
        <div id="paHelpBody" class="pa-help-body" ${expanded ? '' : 'hidden'}>
          <div class="pa-help-body-inner">
            <ol class="pa-help-steps">
              ${Model.HELP_STEPS.map((step, idx) => `
                <li>
                  <span class="pa-step-num">${idx + 1}</span>
                  <span>${esc(step)}</span>
                </li>
              `).join('')}
            </ol>
            <div class="pa-help-privacy-note">
              ${svgIcon('info')}
              <span><strong>Escopo restrito e local:</strong> ao ativar, o Healthy Trend Trader observa exclusivamente o executável configurado nesta máquina e registra apenas os eventos selecionados acima.</span>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function updateConfigFeedbackDom() {
    const root = getRoot();
    if (!root) return;
    const slot = root.querySelector('[data-pa-config-feedback]');
    if (slot) {
      slot.innerHTML = renderConfigFeedbackBadge();
    }
  }

  function renderMonitorRegionOnly() {
    const root = getRoot();
    if (!root) return;
    const monitorState = Model.resolveMonitorState({
      monitor: state.monitor,
      communicationError: state.monitorError,
      lastCommunicationAt: state.lastCommunicationAt,
      targetExecutable: state.preferences.targetExecutable
    });
    const region = root.querySelector('[data-pa-monitor-region]');
    if (region) {
      const temp = document.createElement('div');
      temp.innerHTML = renderMonitorStatusCard(monitorState).trim();
      const nextEl = temp.firstElementChild;
      if (nextEl) {
        region.replaceWith(nextEl);
        bindMonitorEvents(nextEl);
      }
    }
    const headerPill = root.querySelector('[data-pa-header-status]');
    if (headerPill) {
      headerPill.className = `pa-status-pill pa-tone-${monitorState.tone}`;
      headerPill.innerHTML = `<span class="pa-status-dot" aria-hidden="true"></span><span>${esc(monitorState.badge)}</span>`;
    }
  }

  function positionAndShowTooltip(wrap, day, targetEl) {
    const tip = wrap.querySelector('[data-pa-tooltip]');
    if (!tip || !day) return;
    const openingsTxt = day.openings === 1 ? '1 abertura' : `${Model.formatIntegerBR(day.openings)} aberturas`;
    tip.innerHTML = `
      <div class="pa-tip-date">${esc(day.fullDateLabel)}${day.isToday ? ' · Hoje' : ''}</div>
      <div class="pa-tip-row">
        <span>Tempo de utilização</span>
        <strong>${esc(day.durationPrecise)}</strong>
      </div>
      <div class="pa-tip-row">
        <span>Quantidade de aberturas</span>
        <strong>${esc(openingsTxt)}</strong>
      </div>
    `;
    tip.hidden = false;

    const wrapRect = wrap.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();

    let left = (targetRect.left - wrapRect.left) + (targetRect.width / 2) - (tipRect.width / 2);
    left = Math.max(8, Math.min(wrapRect.width - tipRect.width - 8, left));
    let top = (targetRect.top - wrapRect.top) - tipRect.height - 10;
    if (top < 6) {
      top = 8;
    }

    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function hideTooltip(wrap) {
    const tip = wrap?.querySelector('[data-pa-tooltip]');
    if (tip) tip.hidden = true;
  }

  function bindChartEvents(root, weekly) {
    const wrap = root.querySelector('[data-pa-chart-wrap]');
    if (!wrap || !weekly) return;

    const dayMap = new Map(weekly.days.map((d) => [d.dayKey, d]));

    wrap.querySelectorAll('[data-pa-day-key]').forEach((barGroup) => {
      const key = barGroup.getAttribute('data-pa-day-key');
      const day = dayMap.get(key);
      if (!day) return;

      const selectDay = () => {
        if (state.selectedDayKey === key) return;
        state.selectedDayKey = key;
        wrap.querySelectorAll('[data-pa-day-key]').forEach((el) => {
          const active = el.getAttribute('data-pa-day-key') === key;
          el.classList.toggle('is-selected', active);
          el.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        const detailHost = root.querySelector('[data-pa-day-detail]');
        if (detailHost) {
          const temp = document.createElement('div');
          temp.innerHTML = renderDayDetail(weekly).trim();
          if (temp.firstElementChild) {
            detailHost.replaceWith(temp.firstElementChild);
          }
        }
      };

      barGroup.addEventListener('mouseenter', () => positionAndShowTooltip(wrap, day, barGroup));
      barGroup.addEventListener('focus', () => positionAndShowTooltip(wrap, day, barGroup));
      barGroup.addEventListener('mouseleave', () => hideTooltip(wrap));
      barGroup.addEventListener('blur', () => hideTooltip(wrap));
      barGroup.addEventListener('click', () => {
        selectDay();
        positionAndShowTooltip(wrap, day, barGroup);
      });
      barGroup.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectDay();
        }
      });
    });

    wrap.addEventListener('mouseleave', () => hideTooltip(wrap));
  }

  function bindMonitorEvents(container) {
    if (!container) return;
    container.querySelector('[data-pa-action="toggle-monitor"]')?.addEventListener('click', () => {
      toggleMonitor();
    });
    container.querySelector('[data-pa-action="check-monitor"]')?.addEventListener('click', () => {
      refreshMonitorOnly();
    });
  }

  function collectPreferencesFromConfig(configEl) {
    const next = { ...Model.normalizePreferences(state.preferences) };
    configEl.querySelectorAll('[data-profit-setting]').forEach((control) => {
      const key = control.getAttribute('data-profit-setting');
      if (!key) return;
      next[key] = control.type === 'checkbox' ? Boolean(control.checked) : String(control.value || '').trim();
    });
    return next;
  }

  async function persistPreferences(next, revertControl) {
    const execCheck = Model.validateExecutableName(next.targetExecutable);
    if (!execCheck.valid) {
      state.executableValidationError = execCheck.error;
      state.configFeedback = { tone: 'error', message: 'Corrija o executável antes de salvar.' };
      renderCurrent();
      return false;
    }
    state.executableValidationError = null;
    state.configSaving = true;
    state.configFeedback = { tone: 'saving', message: 'Salvando configuração...' };
    updateConfigFeedbackDom();

    try {
      state.selfSaveGuard += 1;
      let saved = null;
      if (window.healthyTrendPlatformAccess && typeof window.healthyTrendPlatformAccess.savePreferences === 'function') {
        saved = await window.healthyTrendPlatformAccess.savePreferences(next);
      } else {
        const res = await window.healthyTrendApi.request('/api/platform-access/preferences', {
          method: 'PUT',
          body: JSON.stringify(next)
        });
        saved = res.preferences || next;
      }
      state.preferences = Model.normalizePreferences(saved);
      state.preferencesError = null;
      state.dirtyFields = false;
      state.configFeedback = { tone: 'good', message: 'Configuração salva' };
      notify('Configuração do monitor salva com sucesso.');
      clearConfigFeedbackLater('Configuração salva');
      return true;
    } catch (error) {
      if (revertControl && revertControl.type === 'checkbox') {
        revertControl.checked = !revertControl.checked;
      }
      const msg = error?.message || 'Não foi possível salvar a configuração.';
      state.configFeedback = { tone: 'error', message: msg };
      notify(msg);
      return false;
    } finally {
      state.configSaving = false;
      window.setTimeout(() => {
        state.selfSaveGuard = Math.max(0, state.selfSaveGuard - 1);
      }, 250);
      renderCurrent();
    }
  }

  function bindConfigEvents(root) {
    const configEl = root.querySelector('[data-pa-config-region]');
    if (!configEl) return;

    configEl.querySelectorAll('input[type="checkbox"][data-profit-setting]').forEach((checkbox) => {
      checkbox.addEventListener('change', async () => {
        if (state.configSaving) return;
        const next = collectPreferencesFromConfig(configEl);
        await persistPreferences(next, checkbox);
      });
    });

    const appInput = configEl.querySelector('#paTargetAppName');
    const exeInput = configEl.querySelector('#paTargetExecutable');
    const saveBtn = configEl.querySelector('[data-pa-action="save-target-fields"]');

    const saveTextFields = async () => {
      if (state.configSaving) return;
      const next = collectPreferencesFromConfig(configEl);
      await persistPreferences(next, null);
    };

    if (saveBtn) {
      saveBtn.addEventListener('click', saveTextFields);
    }

    [appInput, exeInput].forEach((input) => {
      if (!input) return;
      input.addEventListener('input', () => {
        state.dirtyFields = true;
        if (input === exeInput && state.executableValidationError) {
          const check = Model.validateExecutableName(input.value);
          if (check.valid) {
            state.executableValidationError = null;
            input.setAttribute('aria-invalid', 'false');
          }
        }
      });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          saveTextFields();
        }
      });
      input.addEventListener('change', () => {
        if (state.dirtyFields && !state.configSaving) {
          saveTextFields();
        }
      });
    });
  }

  function renderCurrent() {
    const root = getRoot();
    if (!root) return;
    root.classList.add('page');

    if (!isAuthenticated()) {
      root.innerHTML = renderUnauthenticated();
      return;
    }

    if (state.loading && !state.loadedOnce) {
      root.innerHTML = renderLoadingSkeletons();
      return;
    }

    const now = new Date();
    const summary = Model.computeSummaryMetrics(state.sessions, now);
    const weekly = Model.buildWeeklyUsageSeries(state.sessions, now);

    if (!state.selectedDayKey || !weekly.days.some((d) => d.dayKey === state.selectedDayKey)) {
      state.selectedDayKey = weekly.defaultSelectedDayKey;
    }

    const monitorState = Model.resolveMonitorState({
      monitor: state.monitor,
      communicationError: state.monitorError,
      lastCommunicationAt: state.lastCommunicationAt,
      targetExecutable: state.preferences.targetExecutable
    });

    root.innerHTML = `
      <div class="pa-shell" data-pa-state="ready">
        ${renderHeader(monitorState)}
        ${renderKpiSummary(summary)}
        <div class="pa-primary-grid">
          ${renderWeeklyHistoryCard(weekly)}
          ${renderMonitorStatusCard(monitorState)}
        </div>
        <div class="pa-secondary-stack">
          ${renderConfigurationCard()}
          ${renderCollapsibleHelp()}
        </div>
      </div>
    `;

    root.querySelector('[data-pa-action="refresh-all"]')?.addEventListener('click', () => {
      loadAndRender({ showSkeleton: false });
    });

    root.querySelector('[data-pa-action="retry-history"]')?.addEventListener('click', () => {
      retryHistoryOnly();
    });

    root.querySelector('[data-pa-action="toggle-help"]')?.addEventListener('click', () => {
      state.helpExpanded = !state.helpExpanded;
      const helpCard = root.querySelector('.pa-help-card');
      const trigger = root.querySelector('[data-pa-action="toggle-help"]');
      const body = root.querySelector('#paHelpBody');
      if (helpCard && trigger && body) {
        helpCard.classList.toggle('is-expanded', state.helpExpanded);
        trigger.setAttribute('aria-expanded', state.helpExpanded ? 'true' : 'false');
        body.hidden = !state.helpExpanded;
      }
    });

    bindChartEvents(root, weekly);
    bindMonitorEvents(root.querySelector('[data-pa-monitor-region]'));
    bindConfigEvents(root);
  }

  async function retryHistoryOnly() {
    if (!isAuthenticated()) return;
    state.sessionsError = null;
    try {
      const res = await window.healthyTrendApi.request('/api/platform-access/sessions?days=30');
      state.sessions = Array.isArray(res?.sessions) ? res.sessions : [];
      state.sessionsError = null;
    } catch (error) {
      state.sessionsError = error?.message || 'Não foi possível carregar o histórico de utilização.';
    }
    renderCurrent();
  }

  async function refreshMonitorOnly() {
    if (!isAuthenticated() || state.monitorBusy) return;
    try {
      const res = await window.healthyTrendApi.request('/api/platform-access/monitor');
      state.monitor = res?.monitor || { active: false };
      state.monitorError = null;
      state.lastCommunicationAt = new Date().toISOString();
    } catch (error) {
      state.monitorError = error?.message || 'Não foi possível estabelecer comunicação com o monitor local.';
    }
    renderMonitorRegionOnly();
  }

  async function toggleMonitor() {
    if (!isAuthenticated() || state.monitorBusy) return;
    state.monitorBusy = true;
    state.monitorActionError = null;
    state.monitorActionSuccess = null;
    renderMonitorRegionOnly();

    try {
      const current = await window.healthyTrendApi.request('/api/platform-access/monitor');
      const currentlyActive = Boolean(current?.monitor?.active);
      const endpoint = currentlyActive
        ? '/api/platform-access/monitor/stop'
        : '/api/platform-access/monitor/start';
      const result = await window.healthyTrendApi.request(endpoint, { method: 'POST', body: '{}' });
      const nextMonitor = result?.monitor || { active: !currentlyActive };

      state.monitor = nextMonitor;
      state.monitorError = null;
      state.lastCommunicationAt = new Date().toISOString();
      state.preferences = Model.normalizePreferences({
        ...state.preferences,
        monitorEnabled: Boolean(nextMonitor.active)
      });

      const confirmation = nextMonitor.active
        ? 'Monitor local ativado e confirmado.'
        : 'Monitor local desativado com sucesso.';
      state.monitorActionSuccess = confirmation;
      notify(confirmation);
      clearMonitorFeedbackLater(confirmation);
    } catch (error) {
      const msg = error?.message || 'Não foi possível atualizar o status do monitor local.';
      state.monitorActionError = msg;
      if (error?.isNetworkError || error?.status === 0) {
        state.monitorError = msg;
      }
      notify(msg);
    } finally {
      state.monitorBusy = false;
      renderMonitorRegionOnly();
    }
  }

  async function loadAndRender(options = {}) {
    const root = getRoot();
    if (!root) return;
    root.classList.add('page');

    if (!isAuthenticated()) {
      state.loadedOnce = false;
      state.loading = false;
      renderCurrent();
      return;
    }

    const token = ++state.requestToken;
    const showSkeleton = options.showSkeleton !== undefined ? Boolean(options.showSkeleton) : !state.loadedOnce;
    state.loading = true;
    if (showSkeleton) {
      renderCurrent();
    }

    const [sessionsRes, prefsRes, monitorRes] = await Promise.allSettled([
      window.healthyTrendApi.request('/api/platform-access/sessions?days=30'),
      window.healthyTrendApi.request('/api/platform-access/preferences'),
      window.healthyTrendApi.request('/api/platform-access/monitor')
    ]);

    if (token !== state.requestToken) return;

    if (sessionsRes.status === 'fulfilled') {
      state.sessions = Array.isArray(sessionsRes.value?.sessions) ? sessionsRes.value.sessions : [];
      state.sessionsError = null;
    } else {
      state.sessionsError = sessionsRes.reason?.message || 'Não foi possível carregar o histórico de utilização.';
    }

    if (prefsRes.status === 'fulfilled') {
      state.preferences = Model.normalizePreferences(prefsRes.value?.preferences);
      state.preferencesError = null;
    } else {
      state.preferencesError = prefsRes.reason?.message || 'Não foi possível carregar as preferências salvas.';
    }

    if (monitorRes.status === 'fulfilled') {
      state.monitor = monitorRes.value?.monitor || { active: false };
      state.monitorError = null;
      state.lastCommunicationAt = new Date().toISOString();
    } else {
      state.monitorError = monitorRes.reason?.message || 'Não foi possível estabelecer comunicação com o monitor local.';
    }

    state.loading = false;
    state.loadedOnce = true;
    renderCurrent();
    ensurePolling();
  }

  function ensurePolling() {
    if (state.pollTimerId !== null) return;
    state.pollTimerId = window.setInterval(() => {
      if (!isAuthenticated() || !isPageVisible() || state.monitorBusy || state.configSaving) return;
      refreshMonitorOnly();
    }, 20000);
  }

  function handleAccessUpdated() {
    if (state.selfSaveGuard > 0) return;
    loadAndRender({ showSkeleton: false });
  }

  // Expose public API and seamlessly supersede legacy inline hooks
  window.PlatformAccessPage = {
    render: (opts) => loadAndRender(opts),
    toggleMonitor,
    refreshMonitor: refreshMonitorOnly,
    retryHistory: retryHistoryOnly,
    getState: () => ({ ...state })
  };

  window.renderPlatformAccessMetrics = function () {
    return loadAndRender({ showSkeleton: !state.loadedOnce });
  };

  window.startProfitMonitor = function () {
    return toggleMonitor();
  };

  window.addEventListener('healthyTrend:accessUpdated', handleAccessUpdated);
  window.addEventListener('healthyTrend:authenticated', () => loadAndRender({ showSkeleton: !state.loadedOnce }));

  // If page is already active when script loads, render immediately
  if (getRoot()?.classList.contains('active')) {
    loadAndRender({ showSkeleton: true });
  }
})();
