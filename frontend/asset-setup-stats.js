/**
 * HEALTHY TREND TRADER — TELA "ESTATÍSTICAS DOS ATIVOS"
 *
 * Consulta exclusivamente estatísticas históricas pré-calculadas e persistidas
 * por ativo, setup oficial e regime de mercado (sem disparar backtests ao abrir).
 */
(function (root) {
  'use strict';

  const state = {
    loading: false,
    error: null,
    items: [],
    total: 0,
    page: 1,
    pageSize: 25,
    totalPages: 1,
    summary: null,
    jobStatus: null,
    filters: {
      market: 'ALL',
      setupKey: 'ALL',
      marketRegime: 'POSITIVE', // 'POSITIVE' | 'ALL' | 'BOTH'
      minTrades: 15,
      sortBy: 'WIN_RATE_DESC',
      search: ''
    },
    detailModal: {
      open: false,
      loading: false,
      symbol: null,
      highlightSetup: null,
      data: null,
      error: null
    }
  };

  let searchDebounce = null;
  let jobPollTimer = null;

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtDateBr(iso) {
    if (!iso || typeof iso !== 'string') return '—';
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : esc(iso);
  }

  function fmtDateTimeBr(iso) {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '—';
      return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return '—';
    }
  }

  function fmtR(val) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
    const n = Number(val);
    return `${n >= 0 ? '+' : ''}${n.toFixed(2).replace('.', ',')}R`;
  }

  function fmtPct(val) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
    return `${Number(val).toFixed(1).replace('.', ',')}%`;
  }

  function fmtPf(val) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
    return Number(val).toFixed(2).replace('.', ',');
  }

  function fmtPrice(val) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
    return `R$ ${Number(val).toFixed(2).replace('.', ',')}`;
  }

  function fmtExitReason(reason) {
    const map = {
      CONDUCAO_SMA7: 'Condução SMA 7',
      STOP_BREAKEVEN_RUNNER: 'Stop Breakeven (Runner)',
      STOP_INICIAL: 'Stop Inicial',
      STOP_INICIAL_MESMO_PREGAO: 'Stop Mesmo Pregão'
    };
    return map[reason] || esc(reason || '—');
  }

  async function apiGet(path) {
    if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
      return root.healthyTrendApi.request(path, { method: 'GET' });
    }
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Erro HTTP ${res.status}`);
    return res.json();
  }

  async function apiPost(path, body = {}) {
    if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
      return root.healthyTrendApi.request(path, { method: 'POST', body: JSON.stringify(body) });
    }
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`Erro HTTP ${res.status}`);
    return res.json();
  }

  async function loadPage() {
    state.loading = true;
    state.error = null;
    render();

    const params = new URLSearchParams();
    params.set('market', state.filters.market);
    params.set('setupKey', state.filters.setupKey);
    params.set('marketRegime', state.filters.marketRegime);
    params.set('minTrades', String(state.filters.minTrades || 0));
    params.set('sortBy', state.filters.sortBy);
    params.set('page', String(state.page));
    params.set('pageSize', String(state.pageSize));
    if (state.filters.search.trim()) {
      params.set('search', state.filters.search.trim().toUpperCase());
    }

    try {
      const data = await apiGet(`/api/asset-setup-stats?${params.toString()}`);
      state.items = Array.isArray(data?.items) ? data.items : [];
      state.total = Number(data?.total || 0);
      state.page = Number(data?.page || 1);
      state.totalPages = Number(data?.totalPages || 1);
      state.summary = data?.summary || null;
      state.jobStatus = data?.jobStatus || null;
      if (state.jobStatus?.running) {
        scheduleJobPoll();
      }
    } catch (err) {
      state.error = err.message || 'Falha ao consultar estatísticas persistidas.';
    } finally {
      state.loading = false;
      render();
    }
  }

  function scheduleJobPoll() {
    if (jobPollTimer) return;
    jobPollTimer = setInterval(async () => {
      try {
        const status = await apiGet('/api/asset-setup-stats/job-status');
        state.jobStatus = status;
        if (!status || !status.running) {
          clearInterval(jobPollTimer);
          jobPollTimer = null;
          loadPage();
        } else {
          render();
        }
      } catch {
        clearInterval(jobPollTimer);
        jobPollTimer = null;
      }
    }, 2500);
  }

  async function triggerBackgroundRefresh(mode = 'INCREMENTAL') {
    try {
      const res = await apiPost('/api/asset-setup-stats/refresh', { mode });
      state.jobStatus = res?.jobStatus || null;
      if (typeof root.showToast === 'function') {
        root.showToast(
          res?.started
            ? 'Processamento incremental iniciado em background. A tela atualizará automaticamente.'
            : (res?.reason || 'Atualização já está em andamento.')
        );
      }
      render();
      scheduleJobPoll();
    } catch (err) {
      if (typeof root.showToast === 'function') {
        root.showToast(err.message || 'Não foi possível iniciar atualização em background.');
      }
    }
  }

  async function openDetail(symbol, highlightSetup = null, marketRegime = null) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym) return;
    const setupKey = highlightSetup ? String(highlightSetup).toUpperCase() : null;
    const regime = marketRegime
      ? String(marketRegime).toUpperCase()
      : (state.filters.marketRegime === 'BOTH' ? 'POSITIVE' : (state.filters.marketRegime || 'POSITIVE'));
    state.detailModal = {
      open: true,
      loading: true,
      symbol: sym,
      highlightSetup: setupKey,
      marketRegime: regime,
      data: null,
      error: null
    };
    render();

    try {
      const url = setupKey
        ? `/api/asset-setup-stats/trades?symbol=${encodeURIComponent(sym)}&setupKey=${encodeURIComponent(setupKey)}&marketRegime=${encodeURIComponent(regime)}`
        : `/api/asset-setup-stats/asset?symbol=${encodeURIComponent(sym)}`;
      const data = await apiGet(url);
      state.detailModal.data = data;
    } catch (err) {
      state.detailModal.error = err.message || 'Erro ao carregar trades do ativo.';
    } finally {
      state.detailModal.loading = false;
      render();
    }
  }

  function closeDetail() {
    state.detailModal.open = false;
    render();
  }

  function renderStatusBadge(row, options = {}) {
    if (row.status === 'STALE') {
      return '<span class="ast-badge is-warn" title="Existem candles diários mais recentes; aguarda atualização incremental">Desatualizado</span>';
    }
    if (row.status === 'ERROR') {
      return `<span class="ast-badge is-bad" title="${esc(row.errorMessage || 'Erro no cálculo')}">Erro</span>`;
    }
    if (options.inDetailModal) {
      if (row.totalTrades === 0) {
        return '<span class="ast-badge is-muted">Sem histórico</span>';
      }
      if (!row.isReliableSample || row.status === 'INSUFFICIENT_SAMPLE') {
        return `<span class="ast-badge is-warn" title="Amostra abaixo de 15 operações">${esc(row.confidenceLabel || 'Amostra insuficiente')}</span>`;
      }
    }
    if (row.confidenceLevel === 'HIGH') {
      return '<span class="ast-badge is-good">Alta confiança</span>';
    }
    return '<span class="ast-badge is-neutral">Confiança moderada</span>';
  }

  function renderDetailModal() {
    const m = state.detailModal;
    if (!m.open) return '';

    const isTradesView = Boolean(m.data && Array.isArray(m.data.trades)) || Boolean(m.highlightSetup);
    let eyebrowText = 'ESTATÍSTICAS HISTÓRICAS PERSISTIDAS';
    let titleText = `${esc(m.symbol)} · Comparativo por Setup e Regime`;

    if (isTradesView) {
      const setupLabel = m.data?.setupLabel || m.highlightSetup || '';
      const regimeLabel = m.data?.marketRegimeLabel || (m.marketRegime === 'POSITIVE' ? 'Ciclo de Mercado Positivo (Radar)' : m.marketRegime === 'DEFENSIVE' ? 'Ciclo em Defesa' : 'Visão Geral');
      eyebrowText = `TRADES COMPUTADOS · ${esc(regimeLabel)}`;
      titleText = `${esc(m.symbol)} · ${esc(setupLabel)}`;
    }

    let bodyHtml = '';
    if (m.loading) {
      bodyHtml = '<div class="ast-modal-empty">Carregando trades computados de ' + esc(m.symbol) + '…</div>';
    } else if (m.error) {
      bodyHtml = `<div class="ast-modal-empty is-error">${esc(m.error)}</div>`;
    } else if (m.data && Array.isArray(m.data.trades)) {
      const stat = m.data.stat;
      const trades = m.data.trades;
      const summaryHtml = stat ? `
        <div class="ast-trades-summary">
          <div><small>Taxa de Acerto</small><strong>${stat.totalTrades > 0 ? fmtPct(stat.winRatePct) : '—'}</strong></div>
          <div><small>Operações</small><strong>${stat.totalTrades} <small>(${stat.winningTrades}G / ${stat.losingTrades}L)</small></strong></div>
          <div><small>Expectativa</small><strong class="${(stat.expectancyR ?? 0) >= 0 ? 'is-pos' : 'is-neg'}">${fmtR(stat.expectancyR)}</strong></div>
          <div><small>Profit Factor</small><strong>${fmtPf(stat.profitFactor)}</strong></div>
          <div><small>Ganho Médio</small><strong class="is-pos">${fmtR(stat.avgWinR)}</strong></div>
          <div><small>Perda Média</small><strong class="is-neg">${stat.avgLossR != null ? '-' + Math.abs(stat.avgLossR).toFixed(2).replace('.', ',') + 'R' : '—'}</strong></div>
        </div>
      ` : '';

      if (trades.length === 0) {
        bodyHtml = `
          ${summaryHtml}
          <div class="ast-modal-empty">
            <strong>Nenhum trade encerrado encontrado para este setup e regime.</strong>
            <p>Não há operações históricas computadas no cache diário para ${esc(m.symbol)} (${esc(m.data.setupLabel)}).</p>
          </div>
        `;
      } else {
        const tradeRows = trades.map((t) => {
          const isWin = Number(t.resultR) > 0;
          const isLoss = Number(t.resultR) < 0;
          const rClass = isWin ? 'is-pos' : (isLoss ? 'is-neg' : '');
          const pctStr = t.returnPct != null ? `${t.returnPct >= 0 ? '+' : ''}${Number(t.returnPct).toFixed(2).replace('.', ',')}%` : '—';
          const reasonClass = t.exitReason === 'CONDUCAO_SMA7'
            ? 'is-good'
            : (t.exitReason === 'STOP_BREAKEVEN_RUNNER' ? 'is-neutral' : 'is-bad');
          return `
            <tr>
              <td class="col-center font-numeric">#${t.tradeNumber}</td>
              <td class="col-center font-numeric">${fmtDateBr(t.signalDate)}</td>
              <td class="font-numeric">
                <strong>${fmtPrice(t.entryPrice)}</strong>
                <div class="ast-sub-cell">${fmtDateBr(t.entryDate)}</div>
              </td>
              <td class="font-numeric">${fmtPrice(t.stopLoss)}</td>
              <td class="font-numeric">
                <strong>${fmtPrice(t.exitPrice)}</strong>
                <div class="ast-sub-cell">${fmtDateBr(t.exitDate)}</div>
              </td>
              <td class="col-center"><span class="ast-badge ${reasonClass}">${fmtExitReason(t.exitReason)}</span></td>
              <td class="col-center font-numeric ${rClass}"><strong>${fmtR(t.resultR)}</strong></td>
              <td class="col-center font-numeric ${rClass}">${pctStr}</td>
            </tr>
          `;
        }).join('');

        bodyHtml = `
          ${summaryHtml}
          <div class="ast-trades-table-wrap">
            <table class="ast-table ast-trades-table">
              <thead>
                <tr>
                  <th class="col-center">#</th>
                  <th class="col-center">DATA SINAL</th>
                  <th>ENTRADA</th>
                  <th>STOP INICIAL</th>
                  <th>SAÍDA</th>
                  <th class="col-center">MOTIVO SAÍDA</th>
                  <th class="col-center">RESULTADO (R)</th>
                  <th class="col-center">RETORNO %</th>
                </tr>
              </thead>
              <tbody>${tradeRows}</tbody>
            </table>
          </div>
        `;
      }
    } else if (!m.data || !m.data.hasData) {
      bodyHtml = `
        <div class="ast-modal-empty">
          <strong>Sem estatísticas calculadas para ${esc(m.symbol)}.</strong>
          <p>Nenhuma operação histórica foi processada ainda na base para este ativo. Execute a atualização incremental em background para popular os dados.</p>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="ast-detail-grid">
          ${m.data.setups.map((group) => {
            const isHi = m.highlightSetup && m.highlightSetup === group.setupKey;
            const renderCol = (title, rec) => {
              if (!rec) {
                return `
                  <div class="ast-detail-regime">
                    <div class="ast-detail-regime-title">${esc(title)}</div>
                    <div class="ast-detail-empty">Sem registro persistido.</div>
                  </div>
                `;
              }
              return `
                <div class="ast-detail-regime">
                  <div class="ast-detail-regime-head">
                    <span class="ast-detail-regime-title">${esc(title)}</span>
                    ${renderStatusBadge(rec, { inDetailModal: true })}
                  </div>
                  <div class="ast-detail-kpis">
                    <div><small>Taxa de Acerto</small><strong>${rec.totalTrades > 0 ? fmtPct(rec.winRatePct) : '—'}</strong></div>
                    <div><small>Operações</small><strong>${rec.totalTrades} <small>(${rec.winningTrades}G / ${rec.losingTrades}L)</small></strong></div>
                    <div><small>Expectativa</small><strong class="${(rec.expectancyR ?? 0) >= 0 ? 'is-pos' : 'is-neg'}">${fmtR(rec.expectancyR)}</strong></div>
                    <div><small>Profit Factor</small><strong>${fmtPf(rec.profitFactor)}</strong></div>
                    <div><small>Ganho Médio</small><strong class="is-pos">${fmtR(rec.avgWinR)}</strong></div>
                    <div><small>Perda Média</small><strong class="is-neg">${rec.avgLossR != null ? '-' + Math.abs(rec.avgLossR).toFixed(2).replace('.', ',') + 'R' : '—'}</strong></div>
                  </div>
                  <div class="ast-detail-meta">
                    <span>Período: <strong>${fmtDateBr(rec.periodStart)} a ${fmtDateBr(rec.periodEnd)}</strong></span>
                    <span>Último candle: <strong>${fmtDateBr(rec.lastCandleDate)}</strong> (${rec.barsAnalyzed} pregões)</span>
                    <span>Calculado em: <strong>${fmtDateTimeBr(rec.calculatedAt)}</strong></span>
                  </div>
                </div>
              `;
            };
            return `
              <article class="ast-detail-setup-card ${isHi ? 'is-highlighted' : ''}">
                <h4>${esc(group.setupLabel)} <small>${esc(group.setupKey)}</small></h4>
                <div class="ast-detail-regimes">
                  ${renderCol('Ciclo de Mercado Positivo (Radar)', group.positive)}
                  ${renderCol('Visão Geral (Sem filtro de regime)', group.all)}
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }

    return `
      <div class="ast-modal-backdrop" id="astDetailBackdrop">
        <div class="ast-modal-dialog" role="dialog" aria-modal="true" aria-label="Trades computados de ${esc(m.symbol)}">
          <div class="ast-modal-head">
            <div>
              <div class="ast-eyebrow">${eyebrowText}</div>
              <h3>${titleText}</h3>
            </div>
            <div class="ast-modal-actions">
              <button type="button" class="ast-btn-secondary" id="astOpenChartBtn">Abrir Gráfico Diário →</button>
              <button type="button" class="ast-modal-close" id="astCloseModalBtn" aria-label="Fechar">✕</button>
            </div>
          </div>
          <div class="ast-modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;
  }

  const SORT_COLUMNS = [
    { key: 'SYMBOL', label: 'ATIVO', defaultDir: 'ASC', center: false },
    { key: 'SETUP', label: 'SETUP', defaultDir: 'ASC', center: false },
    { key: 'REGIME', label: 'REGIME', defaultDir: 'ASC', center: true },
    { key: 'WIN_RATE', label: 'TAXA DE ACERTO', defaultDir: 'DESC', center: true },
    { key: 'TRADES', label: 'OPERAÇÕES', defaultDir: 'DESC', center: true },
    { key: 'AVG_WIN', label: 'GANHO MÉDIO', defaultDir: 'DESC', center: true },
    { key: 'AVG_LOSS', label: 'PERDA MÉDIA', defaultDir: 'DESC', center: true },
    { key: 'EXPECTANCY', label: 'EXPECTATIVA', defaultDir: 'DESC', center: true },
    { key: 'PROFIT_FACTOR', label: 'PROFIT FACTOR', defaultDir: 'DESC', center: true },
    { key: 'CONFIDENCE', label: 'CONFIANÇA / STATUS', defaultDir: 'DESC', center: true }
  ];

  function parseSortState(sortBy) {
    const match = String(sortBy || 'WIN_RATE_DESC').trim().toUpperCase().match(/^([A-Z_]+)_(ASC|DESC)$/);
    return {
      col: match ? match[1] : 'WIN_RATE',
      dir: match ? match[2] : 'DESC'
    };
  }

  function renderSortableHeader(col) {
    const active = parseSortState(state.filters.sortBy);
    const isActive = active.col === col.key;
    const arrow = isActive ? (active.dir === 'ASC' ? '▲' : '▼') : '⇅';
    const ariaSort = isActive ? (active.dir === 'ASC' ? 'ascending' : 'descending') : 'none';
    const nextHint = isActive && active.dir === 'DESC' ? 'crescente' : 'decrescente';
    return `
      <th class="${col.center ? 'col-center' : ''}" aria-sort="${ariaSort}">
        <button type="button" class="ast-sort-btn ${isActive ? 'is-active' : ''}" data-sort-col="${col.key}" title="Ordenar por ${col.label} (${nextHint})">
          <span>${col.label}</span>
          <span class="ast-sort-arrow" aria-hidden="true">${arrow}</span>
        </button>
      </th>
    `;
  }

  function renderCustomSortOptionIfNeeded() {
    const presets = new Set(['WIN_RATE_DESC', 'EXPECTANCY_DESC', 'PROFIT_FACTOR_DESC', 'TRADES_DESC', 'SYMBOL_ASC']);
    const current = String(state.filters.sortBy || 'WIN_RATE_DESC').toUpperCase();
    if (presets.has(current)) return '';
    const { col, dir } = parseSortState(current);
    const meta = SORT_COLUMNS.find((item) => item.key === col);
    if (!meta) return '';
    return `<option value="${current}" selected>${meta.label} (${dir === 'ASC' ? '↑' : '↓'})</option>`;
  }

  function render() {
    const container = document.getElementById('assetSetupStatsRoot');
    if (!container) return;

    const sum = state.summary || {};
    const job = state.jobStatus || {};
    const isRunning = Boolean(job.running);

    const rowsHtml = state.items.map((row) => {
      const expClass = row.expectancyR === null ? '' : (row.expectancyR >= 0 ? 'is-pos' : 'is-neg');
      const regimeBadge = row.marketRegime === 'POSITIVE'
        ? '<span class="ast-regime-pill is-pos">Ciclo Positivo</span>'
        : row.marketRegime === 'DEFENSIVE'
          ? '<span class="ast-regime-pill is-bad">Defesa</span>'
          : '<span class="ast-regime-pill is-all">Geral</span>';

      return `
        <tr data-ast-symbol="${esc(row.symbol)}" data-ast-setup="${esc(row.setupKey)}">
          <td>
            <button type="button" class="ast-symbol-btn" data-open-detail="${esc(row.symbol)}" data-open-setup="${esc(row.setupKey)}" data-open-regime="${esc(row.marketRegime)}">
              <strong>${esc(row.symbol)}</strong>
              <small>${esc(row.market)}</small>
            </button>
          </td>
          <td><strong>${esc(row.setupLabel)}</strong></td>
          <td class="col-center">${regimeBadge}</td>
          <td class="col-center font-numeric"><strong>${row.totalTrades > 0 ? fmtPct(row.winRatePct) : '—'}</strong></td>
          <td class="col-center font-numeric">
            <strong>${row.totalTrades}</strong>
            <div class="ast-sub-cell">${row.winningTrades}G · ${row.losingTrades}L</div>
          </td>
          <td class="col-center font-numeric is-pos">${fmtR(row.avgWinR)}</td>
          <td class="col-center font-numeric is-neg">${row.avgLossR != null ? '-' + Math.abs(row.avgLossR).toFixed(2).replace('.', ',') + 'R' : '—'}</td>
          <td class="col-center font-numeric ${expClass}"><strong>${fmtR(row.expectancyR)}</strong></td>
          <td class="col-center font-numeric">${fmtPf(row.profitFactor)}</td>
          <td class="col-center">${renderStatusBadge(row)}</td>
          <td class="col-center">
            <div class="ast-period-cell">${fmtDateBr(row.periodStart)} – ${fmtDateBr(row.periodEnd)}</div>
            <div class="ast-sub-cell">Atualizado: ${fmtDateTimeBr(row.calculatedAt)}</div>
          </td>
          <td class="col-center">
            <button type="button" class="ast-btn-detail" data-open-detail="${esc(row.symbol)}" data-open-setup="${esc(row.setupKey)}" data-open-regime="${esc(row.marketRegime)}">
              Detalhes
            </button>
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="ast-shell">
        <header class="ast-header">
          <div>
            <div class="ast-eyebrow">ANÁLISE DE MERCADO · BASE PRÉ-CALCULADA</div>
            <h1>Estatísticas dos Ativos</h1>
            <p>Desempenho histórico persistido por ativo, setup oficial (SMA 7 · SMA 200 · Estocástico 8) e regime de mercado — consulta instantânea sem backtest ao abrir.</p>
          </div>
          <div class="ast-header-actions">
            <div class="ast-summary-pill">
              <span>Base: <strong>${sum.uniqueSymbols ?? 0}</strong> ativos · <strong>${sum.totalRecords ?? 0}</strong> combinações</span>
              <small>Último cálculo: ${fmtDateTimeBr(sum.lastCalculatedAt)}</small>
            </div>
            <button type="button" class="ast-btn-primary" id="astTriggerRefreshBtn" ${isRunning ? 'disabled' : ''}>
              ${isRunning ? `Atualizando (${job.processed || 0}/${job.totalTargets || 0})…` : '↻ Atualizar Base (Incremental)'}
            </button>
          </div>
        </header>

        <section class="ast-filters-bar" aria-label="Filtros de Estatísticas dos Ativos">
          <div class="ast-filter-group">
            <label for="astFilterRegime">Contexto / Regime</label>
            <select id="astFilterRegime">
              <option value="POSITIVE" ${state.filters.marketRegime === 'POSITIVE' ? 'selected' : ''}>Ciclo de Mercado Positivo (Radar)</option>
              <option value="ALL" ${state.filters.marketRegime === 'ALL' ? 'selected' : ''}>Visão Geral (Sem filtro de regime)</option>
              <option value="BOTH" ${state.filters.marketRegime === 'BOTH' ? 'selected' : ''}>Ambos (Comparar)</option>
            </select>
          </div>

          <div class="ast-filter-group">
            <label for="astFilterSetup">Setup Oficial</label>
            <select id="astFilterSetup">
              <option value="ALL" ${state.filters.setupKey === 'ALL' ? 'selected' : ''}>Todos os setups</option>
              <option value="123_COMPRA" ${state.filters.setupKey === '123_COMPRA' ? 'selected' : ''}>1-2-3 de Compra</option>
              <option value="INSIDE_BAR" ${state.filters.setupKey === 'INSIDE_BAR' ? 'selected' : ''}>Inside Bar</option>
              <option value="PFR_COMPRA" ${state.filters.setupKey === 'PFR_COMPRA' ? 'selected' : ''}>PFR de Compra</option>
            </select>
          </div>

          <div class="ast-filter-group">
            <label for="astFilterMarket">Mercado</label>
            <select id="astFilterMarket">
              <option value="ALL" ${state.filters.market === 'ALL' ? 'selected' : ''}>Todos (IBOV, IFIX, BDRs)</option>
              <option value="IBOV" ${state.filters.market === 'IBOV' ? 'selected' : ''}>IBOV</option>
              <option value="IFIX" ${state.filters.market === 'IFIX' ? 'selected' : ''}>IFIX</option>
              <option value="BDRs" ${state.filters.market === 'BDRs' ? 'selected' : ''}>BDRs</option>
            </select>
          </div>

          <div class="ast-filter-group">
            <label for="astFilterSort">Ordenar por</label>
            <select id="astFilterSort">
              <option value="WIN_RATE_DESC" ${state.filters.sortBy === 'WIN_RATE_DESC' ? 'selected' : ''}>Maior Taxa de Acerto</option>
              <option value="EXPECTANCY_DESC" ${state.filters.sortBy === 'EXPECTANCY_DESC' ? 'selected' : ''}>Maior Expectativa (R)</option>
              <option value="PROFIT_FACTOR_DESC" ${state.filters.sortBy === 'PROFIT_FACTOR_DESC' ? 'selected' : ''}>Maior Profit Factor</option>
              <option value="TRADES_DESC" ${state.filters.sortBy === 'TRADES_DESC' ? 'selected' : ''}>Maior Amostra (Trades)</option>
              <option value="SYMBOL_ASC" ${state.filters.sortBy === 'SYMBOL_ASC' ? 'selected' : ''}>Ativo (A–Z)</option>
              ${renderCustomSortOptionIfNeeded()}
            </select>
          </div>

          <div class="ast-filter-group">
            <label for="astFilterMinTrades">Amostra mínima</label>
            <select id="astFilterMinTrades">
              <option value="15" ${Number(state.filters.minTrades) <= 15 ? 'selected' : ''}>≥ 15 operações (Mínimo obrigatório)</option>
              <option value="30" ${Number(state.filters.minTrades) === 30 ? 'selected' : ''}>≥ 30 operações (Alta confiança)</option>
            </select>
          </div>

          <div class="ast-filter-group ast-search-group">
            <label for="astFilterSearch">Buscar ticker</label>
            <input type="text" id="astFilterSearch" placeholder="Ex: PETR4, WEGE3..." value="${esc(state.filters.search)}" autocomplete="off" />
          </div>
        </section>

        <section class="ast-table-card">
          ${state.loading ? '<div class="ast-empty-box">Consultando base persistida…</div>' : state.error ? `<div class="ast-empty-box is-error">${esc(state.error)}</div>` : state.items.length === 0 ? `
            <div class="ast-empty-box">
              <strong>Nenhuma estatística encontrada para os filtros selecionados.</strong>
              <p>${(sum.totalRecords || 0) === 0 ? 'A base persistida ainda está vazia. Clique em <b>Atualizar Base (Incremental)</b> acima para iniciar a carga histórica em background.' : 'Tente ajustar os filtros de regime, setup ou amostra mínima.'}</p>
            </div>
          ` : `
            <div class="ast-table-wrap">
              <table class="ast-table" aria-label="Estatísticas históricas por ativo e setup">
                <thead>
                  <tr>
                    ${SORT_COLUMNS.map(renderSortableHeader).join('')}
                    <th class="col-center">PERÍODO &amp; ATUALIZAÇÃO</th>
                    <th class="col-center">DETALHE</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
            <div class="ast-pagination">
              <span>Mostrando <strong>${state.items.length}</strong> de <strong>${state.total}</strong> registros (Página ${state.page} de ${state.totalPages})</span>
              <div class="ast-pagination-btns">
                <button type="button" id="astPrevPageBtn" ${state.page <= 1 ? 'disabled' : ''}>← Anterior</button>
                <button type="button" id="astNextPageBtn" ${state.page >= state.totalPages ? 'disabled' : ''}>Próxima →</button>
              </div>
            </div>
          `}
        </section>

        ${renderDetailModal()}
      </div>
    `;

    bindEvents(container);
  }

  function bindEvents(container) {
    const bindSelect = (id, key, numeric = false) => {
      const el = container.querySelector(`#${id}`);
      if (!el) return;
      el.addEventListener('change', (e) => {
        state.filters[key] = numeric ? Number(e.target.value) : e.target.value;
        state.page = 1;
        loadPage();
      });
    };

    bindSelect('astFilterRegime', 'marketRegime');
    bindSelect('astFilterSetup', 'setupKey');
    bindSelect('astFilterMarket', 'market');
    bindSelect('astFilterSort', 'sortBy');
    bindSelect('astFilterMinTrades', 'minTrades', true);

    container.querySelectorAll('.ast-sort-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const colKey = btn.getAttribute('data-sort-col');
        const colMeta = SORT_COLUMNS.find((item) => item.key === colKey);
        if (!colMeta) return;
        const active = parseSortState(state.filters.sortBy);
        const nextDir = active.col === colKey
          ? (active.dir === 'DESC' ? 'ASC' : 'DESC')
          : colMeta.defaultDir;
        state.filters.sortBy = `${colKey}_${nextDir}`;
        state.page = 1;
        loadPage();
      });
    });

    const searchEl = container.querySelector('#astFilterSearch');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        state.filters.search = e.target.value || '';
        clearTimeout(searchDebounce);
        searchDebounce = setTimeout(() => {
          state.page = 1;
          loadPage();
        }, 260);
      });
    }

    container.querySelector('#astTriggerRefreshBtn')?.addEventListener('click', () => triggerBackgroundRefresh('INCREMENTAL'));
    container.querySelector('#astPrevPageBtn')?.addEventListener('click', () => {
      if (state.page > 1) { state.page -= 1; loadPage(); }
    });
    container.querySelector('#astNextPageBtn')?.addEventListener('click', () => {
      if (state.page < state.totalPages) { state.page += 1; loadPage(); }
    });

    container.querySelectorAll('[data-open-detail]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openDetail(
          btn.getAttribute('data-open-detail'),
          btn.getAttribute('data-open-setup'),
          btn.getAttribute('data-open-regime')
        );
      });
    });

    container.querySelector('#astCloseModalBtn')?.addEventListener('click', closeDetail);
    container.querySelector('#astDetailBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'astDetailBackdrop') closeDetail();
    });
    container.querySelector('#astOpenChartBtn')?.addEventListener('click', () => {
      const sym = state.detailModal.symbol;
      closeDetail();
      if (sym && typeof root.go === 'function') {
        root.__pendingChartsTicker = sym;
        root.go('charts');
      }
    });
  }

  function init() {
    loadPage();
  }

  root.AssetSetupStatsPage = {
    init,
    loadPage,
    openDetail,
    triggerBackgroundRefresh
  };

  root.openAssetSetupStatsDetail = function (symbol, setupKey, marketRegime) {
    if (typeof root.go === 'function') {
      root.go('assetstats');
    }
    setTimeout(() => {
      openDetail(symbol, setupKey, marketRegime);
    }, 80);
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('healthyTrend:navigate', (e) => {
      if (e?.detail?.page === 'assetstats' || e?.detail === 'assetstats') {
        init();
      }
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
