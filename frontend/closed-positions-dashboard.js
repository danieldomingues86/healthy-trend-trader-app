/**
 * HEALTHY TREND TRADER — POSIÇÕES ENCERRADAS DASHBOARD ANALÍTICO
 *
 * Reutiliza integralmente os dados e cálculos existentes em `index.html`:
 * - `operationalState.closedPositions`
 * - `operationMetrics(position)`
 * - `fmtDate`, `moneyBR`, `numBR`, `safe`
 * - `SetupTriggersCatalog`
 * - `window.openJournalForTradeReview(id)` e `openPosition(id)`
 */
(function (root) {
  'use strict';

  const PAGE_SIZE = 10;

  const ui = {
    selectedYear: null,
    selectedQuarter: null, // 'ALL' ou 1..4
    openQuarters: new Set(),
    search: '',
    setupFilter: 'ALL',
    resultFilter: 'ALL', // ALL | WIN | LOSS
    strategyFilter: 'ALL',
    page: 1
  };

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(v) {
    if (typeof root.moneyBR === 'function') return root.moneyBR(v);
    const n = Number(v) || 0;
    return 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatNum(v, dec = 2) {
    if (typeof root.numBR === 'function') return root.numBR(v, dec);
    const n = Number(v) || 0;
    return n.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  function formatDateStr(raw) {
    if (typeof root.fmtDate === 'function') return root.fmtDate(raw);
    if (!raw) return '—';
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? String(raw) : d.toLocaleDateString('pt-BR');
  }

  function getTriggerLabel(pos) {
    const raw = pos?.setupTrigger || pos?.setup || '';
    if (root.SetupTriggersCatalog && typeof root.SetupTriggersCatalog.getTriggerLabel === 'function') {
      return root.SetupTriggersCatalog.getTriggerLabel(raw) || raw || 'Não informado';
    }
    return raw || 'Não informado';
  }

  function enrichPosition(position) {
    const metrics = typeof root.operationMetrics === 'function'
      ? root.operationMetrics(position)
      : { realized: Number(position?.realized || 0) };
    const realized = Number(metrics?.realized || 0);
    const initialRisk = Math.max(1, Math.abs(Number(position?.entry || 0) - Number(position?.initialStop || 0)) * Number(position?.initialQty || 1));
    const rMultiple = realized / initialRisk;
    const finishedAt = position?.closedAt || position?.openedAt;
    const dateObj = new Date(finishedAt);
    const validDate = !Number.isNaN(dateObj.getTime());
    const year = validDate ? dateObj.getFullYear() : new Date().getFullYear();
    const quarter = validDate ? Math.floor(dateObj.getMonth() / 3) + 1 : 4;
    const setupLabel = getTriggerLabel(position);
    const strategyType = position?.strategyType || 'TREND_FOLLOWING';

    return {
      raw: position,
      id: position?.id,
      asset: String(position?.asset || '').toUpperCase(),
      finishedAt,
      year,
      quarter,
      setupLabel,
      strategyType,
      realized,
      rMultiple,
      isWin: realized > 0,
      isLoss: realized < 0
    };
  }

  function computeKpis(items) {
    const total = items.length;
    if (!total) {
      return { total: 0, totalRealized: 0, wins: 0, losses: 0, winRate: 0, avgR: 0 };
    }
    let totalRealized = 0;
    let totalR = 0;
    let wins = 0;
    let losses = 0;
    for (const it of items) {
      totalRealized += it.realized;
      totalR += it.rMultiple;
      if (it.isWin) wins++;
      else if (it.isLoss) losses++;
    }
    return {
      total,
      totalRealized,
      wins,
      losses,
      winRate: (wins / total) * 100,
      avgR: totalR / total
    };
  }

  const XRAY_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';

  function toWorkspaceItem(enriched) {
    const raw = enriched?.raw || {};
    const syncList = Array.isArray(root.synchronizedTrades) ? root.synchronizedTrades : [];
    const matchedTrade = syncList.find(t => t && String(t.id) === String(enriched.id));

    if (matchedTrade && root.TradeAnatomyModel && typeof root.TradeAnatomyModel.analyzeTrade === 'function') {
      let sourceTrade = matchedTrade;
      if (!matchedTrade.planningScreenshot && raw.planningScreenshot) {
        sourceTrade = { ...sourceTrade, planningScreenshot: raw.planningScreenshot };
      }
      const matchedSnaps = sourceTrade.metadata?.visualSnapshots;
      if ((!Array.isArray(matchedSnaps) || !matchedSnaps.length) && Array.isArray(raw.visualSnapshots) && raw.visualSnapshots.length) {
        sourceTrade = {
          ...sourceTrade,
          metadata: { ...(sourceTrade.metadata || {}), visualSnapshots: raw.visualSnapshots }
        };
      }
      return root.TradeAnatomyModel.analyzeTrade(sourceTrade);
    }

    const openedAt = raw.openedAt ? new Date(raw.openedAt) : null;
    const closedAt = enriched.finishedAt ? new Date(enriched.finishedAt) : null;
    const validOpen = openedAt && !Number.isNaN(openedAt.getTime());
    const validClose = closedAt && !Number.isNaN(closedAt.getTime());
    const durationDays = (validOpen && validClose)
      ? Math.max(0, (closedAt - openedAt) / 86400000)
      : null;
    const entryPrice = Number(raw.entry || 0);
    const stopPrice = Number(raw.initialStop || 0);
    const qty = Number(raw.initialQty || 0);
    const initialRisk = (entryPrice > 0 && stopPrice > 0 && qty > 0)
      ? Math.abs(entryPrice - stopPrice) * qty
      : 0;
    const atr = Number.isFinite(Number(raw.atr)) ? Number(raw.atr) : null;
    const atrPct = (atr != null && entryPrice > 0) ? (atr / entryPrice) * 100 : null;

    return {
      id: enriched.id,
      trade: {
        ...raw,
        id: enriched.id,
        ticker: enriched.asset,
        entry_price: entryPrice || null,
        stop_price: stopPrice || null,
        executed_quantity: qty || null,
        events: Array.isArray(raw.events) ? raw.events : []
      },
      strategyType: enriched.strategyType || 'TREND_FOLLOWING',
      strategy_type: enriched.strategyType || 'TREND_FOLLOWING',
      symbol: enriched.asset || '—',
      market: raw.market || null,
      direction: raw.direction || null,
      setup: enriched.setupLabel,
      setupTrigger: raw.setupTrigger || raw.setup_trigger || null,
      triggerLabel: enriched.setupLabel,
      grade: raw.grade || raw.rubricGrade || raw.rubric_grade || null,
      score: Number.isFinite(Number(raw.rubricScore ?? raw.rubric_score)) ? Number(raw.rubricScore ?? raw.rubric_score) : null,
      result: enriched.realized,
      r: Number.isFinite(enriched.rMultiple) ? enriched.rMultiple : null,
      initialRisk,
      openedAt: validOpen ? openedAt : new Date(NaN),
      closedAt: validClose ? closedAt : new Date(NaN),
      durationDays,
      atr,
      atrPct,
      assetContext: raw.assetContext || null,
      marketContext: raw.marketContext || null,
      relativeStrength: raw.relativeStrength || null,
      triggerQuality: raw.triggerQuality || null,
      fundamentals: raw.fundamentals || null,
      responses: raw.responses || {}
    };
  }

  function openWorkspaceForPosition(id, currentFiltered, periodTitle) {
    const workspace = root.TradeAnalysisWorkspace || root.TradeAnatomyWorkspace;
    if (workspace && typeof workspace.openFromList === 'function') {
      const analyzedItems = (currentFiltered || []).map(toWorkspaceItem);
      workspace.openFromList({
        items: analyzedItems,
        selectedId: id,
        listLabel: periodTitle || 'Posições Encerradas',
        itemTerm: 'Operação',
        mode: 'list'
      });
      return;
    }
    if (typeof root.openPosition === 'function') {
      root.openPosition(id);
    }
  }

  function render() {
    const container = document.getElementById('closedPositionsContainer');
    const rawClosed = Array.isArray(root.operationalState?.closedPositions)
      ? root.operationalState.closedPositions
      : [];
    const subtitle = document.getElementById('closedPositionsSubtitle');
    if (subtitle) {
      subtitle.textContent = `${rawClosed.length} operação(ões) encerrada(s) no total`;
    }

    // Oculta controles legados redundantes quando o dashboard está ativo
    const legacyControls = document.getElementById('closedPositionPeriodControls');
    if (legacyControls) legacyControls.style.display = 'none';
    const legacyCard = document.getElementById('closedPositionsCard');
    const legacyEmpty = document.getElementById('closedPositionsEmptyState');
    const legacyStratBar = document.getElementById('posClosedStratFilterBar');
    if (legacyStratBar) legacyStratBar.style.display = 'none';

    if (!container) return;

    if (rawClosed.length === 0) {
      const oldDash = document.getElementById('closedPositionsDashboardRoot');
      if (oldDash) oldDash.remove();
      if (legacyCard) legacyCard.style.display = 'none';
      if (legacyEmpty) legacyEmpty.style.display = 'block';
      return;
    }

    if (legacyCard) legacyCard.style.display = 'none';
    if (legacyEmpty) legacyEmpty.style.display = 'none';

    const items = rawClosed
      .map(enrichPosition)
      .sort((a, b) => new Date(b.finishedAt) - new Date(a.finishedAt));

    const years = Array.from(new Set(items.map(i => i.year))).sort((a, b) => b - a);
    if (!ui.selectedYear || (ui.selectedYear !== 'ALL' && !years.includes(ui.selectedYear))) {
      ui.selectedYear = years[0];
    }
    if (ui.selectedQuarter === null) {
      if (ui.selectedYear === 'ALL') {
        ui.selectedQuarter = 'ALL';
      } else {
        const yearQs = items.filter(i => i.year === ui.selectedYear).map(i => i.quarter);
        const latestQ = yearQs.length ? Math.max(...yearQs) : 4;
        ui.selectedQuarter = latestQ;
        ui.openQuarters.add(`${ui.selectedYear}-Q${latestQ}`);
      }
    }

    // Sincroniza filtro global de estratégia se presente
    if (root.operationalStrategyFilter && root.operationalStrategyFilter !== ui.strategyFilter && ui.__syncedGlobalStrat !== root.operationalStrategyFilter) {
      ui.strategyFilter = root.operationalStrategyFilter;
      ui.__syncedGlobalStrat = root.operationalStrategyFilter;
    }

    // Base do período selecionado (para cabeçalho da tabela e KPIs)
    const periodItems = items.filter(it => {
      if (ui.selectedYear !== 'ALL' && it.year !== ui.selectedYear) return false;
      if (ui.selectedQuarter !== 'ALL' && it.quarter !== ui.selectedQuarter) return false;
      return true;
    });

    const setups = Array.from(new Set(items.map(i => i.setupLabel))).sort();

    // Aplica filtros e busca sobre o período selecionado
    const searchNorm = ui.search.trim().toUpperCase();
    const filtered = periodItems.filter(it => {
      if (searchNorm && !it.asset.includes(searchNorm) && !it.setupLabel.toUpperCase().includes(searchNorm)) return false;
      if (ui.setupFilter !== 'ALL' && it.setupLabel !== ui.setupFilter) return false;
      if (ui.strategyFilter !== 'ALL' && it.strategyType !== ui.strategyFilter) return false;
      if (ui.resultFilter === 'WIN' && !it.isWin) return false;
      if (ui.resultFilter === 'LOSS' && !it.isLoss) return false;
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (ui.page > totalPages) ui.page = totalPages;
    if (ui.page < 1) ui.page = 1;
    const startIdx = (ui.page - 1) * PAGE_SIZE;
    const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

    const globalKpis = computeKpis(ui.selectedYear === 'ALL' && ui.selectedQuarter === 'ALL' ? filtered : periodItems);
    const periodResult = periodItems.reduce((s, it) => s + it.realized, 0);

    let rootEl = document.getElementById('closedPositionsDashboardRoot');
    if (!rootEl) {
      rootEl = document.createElement('div');
      rootEl.id = 'closedPositionsDashboardRoot';
      rootEl.className = 'cpd-root';
      container.appendChild(rootEl);
    }

    const periodTitle = ui.selectedYear === 'ALL'
      ? 'Todo o histórico'
      : (ui.selectedQuarter === 'ALL'
        ? `Ano de ${ui.selectedYear}`
        : `${ui.selectedQuarter}º Trimestre de ${ui.selectedYear}`);

    const yearsHtml = [
      ...years.map(y => `<button type="button" class="cpd-year-btn ${ui.selectedYear === y ? 'is-active' : ''}" data-cpd-year="${y}">${y}</button>`),
      `<button type="button" class="cpd-year-btn ${ui.selectedYear === 'ALL' ? 'is-active' : ''}" data-cpd-year="ALL">Todos</button>`
    ].join('');

    const quartersHtml = ui.selectedYear === 'ALL'
      ? `<div class="cpd-quarter-card is-selected is-open">
          <div class="cpd-quarter-head"><span>Todo o histórico</span><span class="cpd-q-count">${items.length} operações</span></div>
          <div class="cpd-quarter-body" style="display:grid;">
            ${(() => {
              const k = computeKpis(items);
              return `
                <div class="cpd-q-metric"><small>Resultado</small><b class="${k.totalRealized >= 0 ? 'is-good' : 'is-bad'}">${esc(formatMoney(k.totalRealized))}</b></div>
                <div class="cpd-q-metric"><small>Vencedoras</small><b>${k.wins} (${formatNum(k.winRate, 1)}%)</b></div>
                <div class="cpd-q-metric"><small>Perdedoras</small><b>${k.losses} (${formatNum(k.total ? (k.losses / k.total) * 100 : 0, 1)}%)</b></div>
              `;
            })()}
          </div>
        </div>`
      : [4, 3, 2, 1].map(q => {
          const qItems = items.filter(i => i.year === ui.selectedYear && i.quarter === q);
          const k = computeKpis(qItems);
          const key = `${ui.selectedYear}-Q${q}`;
          const isSelected = ui.selectedQuarter === q;
          const isOpen = ui.openQuarters.has(key);
          const lossPct = k.total ? (k.losses / k.total) * 100 : 0;
          return `
            <div class="cpd-quarter-card ${isSelected ? 'is-selected' : ''} ${isOpen ? 'is-open' : ''}">
              <button type="button" class="cpd-quarter-head" data-cpd-q="${q}">
                <span class="cpd-quarter-head-left">
                  <span class="cpd-q-arrow" aria-hidden="true">▾</span>
                  <span>${q}º Trimestre de ${ui.selectedYear}</span>
                </span>
                <span class="cpd-q-count">${k.total} ${k.total === 1 ? 'operação' : 'operações'}</span>
              </button>
              <div class="cpd-quarter-body">
                <div class="cpd-q-metric"><small>Resultado</small><b class="${k.totalRealized >= 0 ? 'is-good' : 'is-bad'}">${esc(formatMoney(k.totalRealized))}</b></div>
                <div class="cpd-q-metric"><small>Vencedoras</small><b>${k.wins} (${formatNum(k.winRate, 1)}%)</b></div>
                <div class="cpd-q-metric"><small>Perdedoras</small><b>${k.losses} (${formatNum(lossPct, 1)}%)</b></div>
              </div>
            </div>
          `;
        }).join('');

    const rowsHtml = pageItems.length === 0
      ? `<tr><td colspan="6" class="cpd-empty-cell">Nenhuma operação encontrada para os filtros selecionados.</td></tr>`
      : pageItems.map(it => {
          const isVol = it.strategyType === 'VOLATILITY_TRADING';
          const rSign = it.rMultiple >= 0 ? '+' : '';
          return `
            <tr class="cpd-row" data-cpd-pos="${esc(it.id)}" tabindex="0" role="button" aria-label="Abrir Raio-X de ${esc(it.asset)}">
              <td>
                <div class="cpd-asset-cell">
                  <span class="cpd-asset-dot">${esc(it.asset.slice(0, 2))}</span>
                  <div>
                    <span class="cpd-asset-ticker">${esc(it.asset)}</span>
                    <span class="cpd-asset-tag ${isVol ? 'is-vol' : ''}">${isVol ? 'Volatilidade' : esc(it.setupLabel)}</span>
                  </div>
                </div>
              </td>
              <td>${esc(formatDateStr(it.finishedAt))}</td>
              <td>${esc(it.setupLabel)}</td>
              <td class="cpd-money ${it.realized >= 0 ? 'is-good' : 'is-bad'}">${esc(formatMoney(it.realized))}</td>
              <td class="cpd-r ${it.rMultiple >= 0 ? 'is-good' : 'is-bad'}">${rSign}${esc(formatNum(it.rMultiple, 1))}R</td>
              <td>
                <div class="cpd-actions-cell">
                  <button type="button" class="cpd-xray-btn" data-cpd-xray="${esc(it.id)}" title="Abrir análise completa (Raio-X)">
                    ${XRAY_ICON}<span>Raio-X</span>
                  </button>
                  <button type="button" class="cpd-journal-btn" data-cpd-journal="${esc(it.id)}">
                    Revisar no Diário
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join('');

    const rangeStart = filtered.length ? startIdx + 1 : 0;
    const rangeEnd = Math.min(startIdx + PAGE_SIZE, filtered.length);
    const pageButtons = [];
    for (let p = 1; p <= totalPages; p++) {
      pageButtons.push(`<button type="button" class="cpd-page-btn ${p === ui.page ? 'is-active' : ''}" data-cpd-page="${p}">${p}</button>`);
    }

    rootEl.innerHTML = `
      <section class="cpd-kpis" aria-label="Indicadores de performance">
        <article class="cpd-kpi-card">
          <span class="cpd-kpi-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20V10M18 20V4M6 20v-4"/></svg>
          </span>
          <div class="cpd-kpi-copy">
            <span class="cpd-kpi-label">Resultado acumulado</span>
            <strong class="cpd-kpi-value ${globalKpis.totalRealized >= 0 ? 'is-good' : 'is-bad'}">${esc(formatMoney(globalKpis.totalRealized))}</strong>
          </div>
        </article>
        <article class="cpd-kpi-card">
          <span class="cpd-kpi-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
          </span>
          <div class="cpd-kpi-copy">
            <span class="cpd-kpi-label">Total de operações</span>
            <strong class="cpd-kpi-value">${globalKpis.total}</strong>
          </div>
        </article>
        <article class="cpd-kpi-card">
          <span class="cpd-kpi-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
          </span>
          <div class="cpd-kpi-copy">
            <span class="cpd-kpi-label">Taxa de acerto</span>
            <strong class="cpd-kpi-value">${esc(formatNum(globalKpis.winRate, 1))}%</strong>
          </div>
        </article>
        <article class="cpd-kpi-card">
          <span class="cpd-kpi-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M5 8h14M3 16l4-8 4 8M13 16l4-8 4 8"/></svg>
          </span>
          <div class="cpd-kpi-copy">
            <span class="cpd-kpi-label">R médio (R)</span>
            <strong class="cpd-kpi-value ${globalKpis.avgR >= 0 ? 'is-good' : 'is-bad'}">${globalKpis.avgR >= 0 ? '+' : ''}${esc(formatNum(globalKpis.avgR, 2))}</strong>
          </div>
        </article>
      </section>

      <div class="cpd-main-grid">
        <aside class="cpd-period-panel" aria-label="Histórico por período">
          <h2 class="cpd-period-title">Histórico por período</h2>
          <div class="cpd-years-row">${yearsHtml}</div>
          <div class="cpd-quarters-list">${quartersHtml}</div>
        </aside>

        <section class="cpd-table-card" aria-label="Operações do período selecionado">
          <div class="cpd-table-head">
            <div>
              <h3>${esc(periodTitle)}</h3>
              <p>${periodItems.length} ${periodItems.length === 1 ? 'operação encerrada' : 'operações encerradas'} no período</p>
            </div>
            <span class="cpd-period-result-pill">
              Resultado do período:
              <strong class="${periodResult >= 0 ? 'is-good' : 'is-bad'}">${esc(formatMoney(periodResult))}</strong>
            </span>
          </div>

          <div class="cpd-filters-bar">
            <label class="cpd-search-wrap">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              <input type="text" id="cpdSearchInput" placeholder="Buscar por ativo..." value="${esc(ui.search)}" />
            </label>
            <select id="cpdSetupSelect" class="cpd-select" aria-label="Filtrar por setup">
              <option value="ALL" ${ui.setupFilter === 'ALL' ? 'selected' : ''}>Todos os setups</option>
              ${setups.map(s => `<option value="${esc(s)}" ${ui.setupFilter === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
            </select>
            <select id="cpdResultSelect" class="cpd-select" aria-label="Filtrar por resultado">
              <option value="ALL" ${ui.resultFilter === 'ALL' ? 'selected' : ''}>Todos os resultados</option>
              <option value="WIN" ${ui.resultFilter === 'WIN' ? 'selected' : ''}>Vencedoras</option>
              <option value="LOSS" ${ui.resultFilter === 'LOSS' ? 'selected' : ''}>Perdedoras</option>
            </select>
            <select id="cpdStrategySelect" class="cpd-select" aria-label="Filtrar por estratégia">
              <option value="ALL" ${ui.strategyFilter === 'ALL' ? 'selected' : ''}>Todas as estratégias</option>
              <option value="TREND_FOLLOWING" ${ui.strategyFilter === 'TREND_FOLLOWING' ? 'selected' : ''}>Trend Following</option>
              <option value="VOLATILITY_TRADING" ${ui.strategyFilter === 'VOLATILITY_TRADING' ? 'selected' : ''}>Volatility Trading</option>
            </select>
          </div>

          <div class="cpd-table-wrap">
            <table class="cpd-table">
              <thead>
                <tr>
                  <th>Ativo</th>
                  <th>Data</th>
                  <th>Setup</th>
                  <th>Resultado</th>
                  <th>R</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>

          <footer class="cpd-pagination">
            <span>Exibindo ${rangeStart}–${rangeEnd} de ${filtered.length} ${filtered.length === 1 ? 'operação' : 'operações'}</span>
            <div class="cpd-page-btns">
              <button type="button" class="cpd-page-btn" data-cpd-page="${ui.page - 1}" ${ui.page <= 1 ? 'disabled' : ''} aria-label="Página anterior">‹</button>
              ${pageButtons.join('')}
              <button type="button" class="cpd-page-btn" data-cpd-page="${ui.page + 1}" ${ui.page >= totalPages ? 'disabled' : ''} aria-label="Próxima página">›</button>
            </div>
          </footer>
        </section>
      </div>
    `;

    // Bind events
    rootEl.querySelectorAll('[data-cpd-year]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-cpd-year');
        ui.selectedYear = val === 'ALL' ? 'ALL' : Number(val);
        if (ui.selectedYear === 'ALL') {
          ui.selectedQuarter = 'ALL';
        } else {
          const qs = items.filter(i => i.year === ui.selectedYear).map(i => i.quarter);
          ui.selectedQuarter = qs.length ? Math.max(...qs) : 4;
          ui.openQuarters.add(`${ui.selectedYear}-Q${ui.selectedQuarter}`);
        }
        ui.page = 1;
        render();
      });
    });

    rootEl.querySelectorAll('[data-cpd-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const q = Number(btn.getAttribute('data-cpd-q'));
        const key = `${ui.selectedYear}-Q${q}`;
        if (ui.selectedQuarter === q) {
          if (ui.openQuarters.has(key)) ui.openQuarters.delete(key);
          else ui.openQuarters.add(key);
        } else {
          ui.selectedQuarter = q;
          ui.openQuarters.add(key);
        }
        ui.page = 1;
        render();
      });
    });

    const searchInput = rootEl.querySelector('#cpdSearchInput');
    searchInput?.addEventListener('input', (e) => {
      ui.search = e.target.value;
      ui.page = 1;
      render();
      const restored = document.getElementById('cpdSearchInput');
      if (restored) {
        restored.focus();
        const len = restored.value.length;
        restored.setSelectionRange(len, len);
      }
    });

    rootEl.querySelector('#cpdSetupSelect')?.addEventListener('change', (e) => {
      ui.setupFilter = e.target.value;
      ui.page = 1;
      render();
    });

    rootEl.querySelector('#cpdResultSelect')?.addEventListener('change', (e) => {
      ui.resultFilter = e.target.value;
      ui.page = 1;
      render();
    });

    rootEl.querySelector('#cpdStrategySelect')?.addEventListener('change', (e) => {
      ui.strategyFilter = e.target.value;
      ui.page = 1;
      render();
    });

    rootEl.querySelectorAll('[data-cpd-page]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = Number(btn.getAttribute('data-cpd-page'));
        if (p >= 1 && p <= totalPages) {
          ui.page = p;
          render();
        }
      });
    });

    rootEl.querySelectorAll('[data-cpd-xray]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-cpd-xray');
        openWorkspaceForPosition(id, filtered, periodTitle);
      });
    });

    rootEl.querySelectorAll('[data-cpd-journal]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-cpd-journal');
        if (typeof root.openJournalForTradeReview === 'function') {
          root.openJournalForTradeReview(id);
        }
      });
    });

    rootEl.querySelectorAll('[data-cpd-pos]').forEach(row => {
      const openRow = (e) => {
        if (e.type === 'keydown' && !['Enter', ' '].includes(e.key)) return;
        if (e.target && e.target.closest('button')) return;
        e.preventDefault();
        const id = row.getAttribute('data-cpd-pos');
        openWorkspaceForPosition(id, filtered, periodTitle);
      };
      row.addEventListener('click', openRow);
      row.addEventListener('keydown', openRow);
    });
  }

  root.ClosedPositionsDashboard = {
    render,
    getState: () => ({ ...ui })
  };
})(typeof window !== 'undefined' ? window : globalThis);
