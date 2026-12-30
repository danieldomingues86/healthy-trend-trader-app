(function () {
  const api = window.MARKET_DATA_API_URL || 'http://localhost:8787/api';
  let market = { cycle: null, cycles: {}, ranking: null, scans: null, error: null };
  let loading = false;
  let loadedAt = 0;
  const dashboardStorageKey = 'healthy-home-widget-dashboard-v4';
  const dashboardLayoutVersion = 7;
  const widgetRegistry = window.HomeWidgetRegistry;
  const defaultWidgetLayout = window.DesktopLayout.normalize([], widgetRegistry.all());
  let layoutEngine = null;
  let pendingRender = false;
  let dashboardEditing = false;
  let galleryOpen = false;
  let galleryCategory = 'Todos';
  let widgetLayout = null;
  try { localStorage.removeItem('healthyTrend_stormAlertTestMode'); } catch (_) {}

  const esc = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char]);
  const pct = (value) => Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
  const freshness = () => window.TodayCockpitModel.marketDataState({ source: market.cycle?.source || market.scans?.source, updatedAt: market.cycle?.updatedAt || market.scans?.updatedAt });
  const realPositions = () => (operationalState?.positions || []).filter((position) => position.mode === 'real' && !operationMetrics(position).closed);
  const heatLimit = () => {
    const fin = typeof window !== 'undefined' && (window.healthyTrendFinancials || window.DailyUpdateHub?.model);
    if (fin && typeof fin.getHeatLimit === 'function') return fin.getHeatLimit();
    return typeof window.portfolioHeatLimitPct === 'function' ? window.portfolioHeatLimitPct() : 5;
  };
  const heat = () => {
    const fin = typeof window !== 'undefined' && (window.healthyTrendFinancials || window.DailyUpdateHub?.model);
    if (fin && typeof fin.getPortfolioHeat === 'function') return fin.getPortfolioHeat();
    const snap = typeof window.portfolioHeatSnapshot === 'function' ? window.portfolioHeatSnapshot() : null;
    if (snap && Number.isFinite(snap.heat)) return snap.heat;
    return realPositions().reduce((total, position) => total + operationMetrics(position).riskPct, 0);
  };
  const healthy = () => Boolean(market.cycle?.cycle && Number(market.cycle.cycle.price) > Number(market.cycle.cycle.ema20) && Number(market.cycle.cycle.price) > Number(market.cycle.cycle.ema200));
  const updateText = (value) => value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'sem atualização disponível';
  const firstName = () => String(profileState?.name || 'Trader').trim().split(/\s+/)[0] || 'Trader';

  const CYCLE_MARKETS = [
    { id: 'stock_b3', label: 'IBOV', benchmark: 'IBOV', name: 'Ações B3' },
    { id: 'bdr', label: 'BDR', benchmark: 'BDRX', name: 'BDRs' },
    { id: 'fii', label: 'IFIX', benchmark: 'IFIX', name: 'FIIs' }
  ];

  let selectedCycleMarket = 'stock_b3';
  try {
    const savedMarket = localStorage.getItem('healthy-trend-today-market-cycle-market');
    if (savedMarket && CYCLE_MARKETS.some((m) => m.id === savedMarket)) {
      selectedCycleMarket = savedMarket;
    }
  } catch (_) {}

  function getActiveCycleData(marketId = selectedCycleMarket) {
    let payload = market?.cycles?.[marketId] || (marketId === 'stock_b3' ? market?.cycle : null);
    if (!payload && typeof window.getMarketCycleSnapshot === 'function') {
      payload = window.getMarketCycleSnapshot(marketId);
    }
    const cycle = payload?.cycle || payload;
    if (!cycle) return null;
    const benchmarkSymbol = payload?.benchmark?.symbol || (marketId === 'bdr' ? 'BDRX' : marketId === 'fii' ? 'IFIX' : 'IBOV');
    const benchmarkName = payload?.benchmark?.name || (marketId === 'bdr' ? 'BDRs' : marketId === 'fii' ? 'FIIs' : 'Ações B3');
    const price = Number(cycle.price || 0);
    const ema20 = Number(cycle.ema20 || 1);
    const ema200 = Number(cycle.ema200 || 1);
    const isHealthyState = cycle.state ? cycle.state === 'healthy' : (price > ema20 && price > ema200);
    const isDefensiveState = cycle.state ? cycle.state === 'defensive' : (price <= ema200);
    const state = isHealthyState ? 'healthy' : (isDefensiveState ? 'defensive' : 'transition');
    const score = Math.round(Number(cycle.score) || (state === 'healthy' ? 88 : state === 'transition' ? 55 : 30));
    const vsEma20 = ema20 > 0 ? ((price / ema20) - 1) * 100 : 0;
    const vsEma200 = ema200 > 0 ? ((price / ema200) - 1) * 100 : 0;
    return {
      marketId,
      benchmarkSymbol,
      benchmarkName,
      price,
      ema20,
      ema200,
      state,
      score,
      vsEma20,
      vsEma200
    };
  }

  function greetingText() {
    const h = new Date().getHours();
    if (h < 12) return 'Bom dia';
    if (h < 18) return 'Boa tarde';
    return 'Boa noite';
  }

  function getMarketOpenState() {
    try {
      const fgState = window.FocusGuardianController?.getState?.();
      if (fgState?.evalResult && typeof fgState.evalResult.isMarketOpen === 'boolean') {
        return fgState.evalResult.isMarketOpen;
      }
      if (window.FocusGuardianModel?.isMarketOpen) {
        const cfg = window.FocusGuardianController?.resolveActiveMarketConfig?.() || {};
        return Boolean(window.FocusGuardianModel.isMarketOpen(Date.now(), cfg));
      }
    } catch (_) {}
    return null;
  }

  function buildEquitySvg(points) {
    if (!Array.isArray(points) || points.length < 2) return '';
    const values = points.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const w = 160;
    const h = 34;
    const padX = 4;
    const padY = 5;
    const coords = points.map((p, idx) => {
      const x = padX + (idx / (points.length - 1)) * (w - padX * 2);
      const y = padY + (1 - (p.value - min) / range) * (h - padY * 2);
      return { x, y, point: p };
    });
    const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaD = `${pathD} L${coords[coords.length - 1].x.toFixed(1)} ${h} L${coords[0].x.toFixed(1)} ${h} Z`;
    const last = coords[coords.length - 1];
    const dots = coords.slice(-12).map((c) => {
      const brl = c.point.value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
      return `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3" class="kpi-svg-hit"><title>${esc(c.point.date)} — ${esc(brl)}</title></circle>`;
    }).join('');
    return `<svg class="kpi-chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Evolução patrimonial baseada em trades encerrados"><path d="${areaD}" class="kpi-area-fill"/><path d="${pathD}" class="kpi-line-stroke"/><circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="2.8" class="kpi-line-dot"/>${dots}</svg>`;
  }

  function buildMonthlyBarsSvg(buckets) {
    if (!Array.isArray(buckets) || !buckets.length) return '';
    const maxCount = Math.max(1, ...buckets.map((b) => b.count));
    const w = 160;
    const h = 34;
    const gap = 5;
    const count = buckets.length;
    const barW = Math.max(10, Math.min(26, Math.floor((w - gap * (count - 1)) / count)));
    const totalW = count * barW + (count - 1) * gap;
    const startX = Math.max(0, Math.floor((w - totalW) / 2));
    const rects = buckets.map((b, i) => {
      const bh = Math.max(5, Math.round((b.count / maxCount) * (h - 6)));
      const x = startX + i * (barW + gap);
      const y = h - bh;
      const tip = `${b.label}: ${b.count} trade(s) (${b.wins} gain / ${b.losses} loss)`;
      return `<rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="2" class="kpi-bar-rect${i === count - 1 ? ' is-latest' : ''}"><title>${esc(tip)}</title></rect>`;
    }).join('');
    return `<svg class="kpi-chart-svg kpi-chart-bars" viewBox="0 0 ${w} ${h}" role="img" aria-label="Distribuição mensal de trades encerrados">${rects}</svg>`;
  }

  function buildCumulativeRSvg(series) {
    if (!Array.isArray(series) || series.length < 1) return '';
    const pts = [{ index: 0, date: 'Início', ticker: '', r: 0, cumR: 0 }, ...series];
    const values = pts.map((p) => p.cumR);
    const min = Math.min(0, ...values);
    const max = Math.max(0, ...values);
    const range = (max - min) || 1;
    const w = 160;
    const h = 34;
    const padX = 4;
    const padY = 4;
    const yZero = padY + (1 - (0 - min) / range) * (h - padY * 2);
    const coords = pts.map((p, idx) => {
      const x = padX + (idx / Math.max(1, pts.length - 1)) * (w - padX * 2);
      const y = padY + (1 - (p.cumR - min) / range) * (h - padY * 2);
      return { x, y, point: p };
    });
    const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const last = coords[coords.length - 1];
    const toneClass = last.point.cumR >= 0 ? 'is-pos' : 'is-neg';
    const hits = coords.slice(1).slice(-12).map((c) => {
      const rStr = `${c.point.cumR >= 0 ? '+' : ''}${c.point.cumR.toFixed(2).replace('.', ',')}R`;
      return `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3" class="kpi-svg-hit"><title>${esc(c.point.date)} · ${esc(c.point.ticker)}: ${esc(rStr)}</title></circle>`;
    }).join('');
    return `<svg class="kpi-chart-svg ${toneClass}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Curva acumulada em múltiplos de risco R"><line x1="0" y1="${yZero.toFixed(1)}" x2="${w}" y2="${yZero.toFixed(1)}" class="kpi-zero-line"/><path d="${pathD}" class="kpi-line-stroke"/><circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="2.8" class="kpi-line-dot"/>${hits}</svg>`;
  }

  function statStripMarkup() {
    const allPos = operationalState?.positions || [];
    const realOpenPos = allPos.filter((p) => p.mode === 'real' && !operationMetrics(p).closed);
    const realPos = allPos.filter((p) => p.mode === 'real');
    const syncTrades = Array.isArray(window.synchronizedTrades) ? window.synchronizedTrades : [];
    const closedSync = syncTrades.filter((t) => t && String(t.status || '').toLowerCase() === 'closed');
    const closedFallback = closedSync.length ? closedSync : realPos.filter((p) => operationMetrics(p).closed);
    const initialCapital = typeof window.getOperationalEquity === 'function' ? window.getOperationalEquity() : 100000;
    const overview = (window.TruthPanelModel && typeof window.TruthPanelModel.calculateOverview === 'function')
      ? window.TruthPanelModel.calculateOverview(closedSync, initialCapital)
      : null;

    const tradesCount = overview ? overview.totalTrades : closedFallback.length;
    const winRateStr = overview && overview.totalTrades > 0
      ? overview.winRatePct.toFixed(1).replace('.', ',') + '% de acerto'
      : 'Sem trades encerrados';
    const totalRVal = overview ? Number(overview.totalR || 0) : 0;
    const totalRStr = overview && overview.totalTrades > 0
      ? (totalRVal >= 0 ? '+' : '') + totalRVal.toFixed(2).replace('.', ',') + 'R'
      : '0,00R';
    const netProfitVal = overview ? Number(overview.netProfit || 0) : 0;
    const netProfitStr = overview && overview.totalTrades > 0
      ? (netProfitVal < 0 ? '-' : '') + Math.abs(netProfitVal).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
      : 'R$ 0';
    const totalRTone = overview && overview.totalTrades > 0 ? (totalRVal >= 0 ? 'is-pos' : 'is-neg') : '';
    const netProfitTone = overview && overview.totalTrades > 0 ? (netProfitVal >= 0 ? 'is-pos' : 'is-neg') : '';

    const fin = (typeof window !== 'undefined' && window.healthyTrendFinancials) || (typeof window !== 'undefined' && window.DailyUpdateHub?.model) || null;
    const patrimonio = (fin && typeof fin.getConsolidatedRealWealth === 'function')
      ? fin.getConsolidatedRealWealth()
      : (typeof window.getConsolidatedRealWealth === 'function'
          ? window.getConsolidatedRealWealth()
          : (() => {
              try {
                const cached = localStorage.getItem('healthy-trend-wealth-cache');
                if (cached) {
                  const p = JSON.parse(cached);
                  const w = Number(p.summary?.realWealth ?? p.summary?.consolidatedRealWealth);
                  if (Number.isFinite(w) && w > 0) return w;
                }
              } catch (_) {}
              return null;
            })());
    const patrimonioStr = patrimonio != null
      ? patrimonio.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
      : '—';

    const series = window.TodayCockpitModel.buildKpiSeries(closedFallback, initialCapital, patrimonio);
    const equityDeltaStr = series.equityChangePct != null
      ? `${series.equityChangePct >= 0 ? '+' : ''}${series.equityChangePct.toFixed(1).replace('.', ',')}%`
      : null;
    const equitySvg = buildEquitySvg(series.equityCurve);
    const monthlySvg = buildMonthlyBarsSvg(series.monthlyTrades);
    const rSvg = buildCumulativeRSvg(series.cumulativeR);

    const best = series.bestTrade;
    const hasBestTrade = Boolean(best && Number.isFinite(best.r));
    const bestRStr = hasBestTrade
      ? `${best.r >= 0 ? '+' : ''}${best.r.toFixed(2).replace('.', ',')}R`
      : '—';
    const bestMetaParts = hasBestTrade
      ? [best.ticker, best.days != null ? `${best.days}d` : null, best.exitDate].filter(Boolean)
      : [];
    const bestMetaStr = bestMetaParts.length ? bestMetaParts.join(' · ') : 'Sem histórico';

    const monthRangeStr = series.monthlyTrades.length
      ? `${series.monthlyTrades[0].label}–${series.monthlyTrades[series.monthlyTrades.length - 1].label}`
      : 'Sem período';

    const activePosLabel = realOpenPos.length === 1 ? '1 ativa' : `${realOpenPos.length} ativas`;

    return [
      `<article class="kpi-card kpi-patrimonio" role="button" tabindex="0" data-kpi-route="dashboard" title="Abrir painel de Patrimônio">`
        + `<div class="kpi-card-head">`
          + `<span class="kpi-card-label">Patrimônio Total</span>`
          + `<span class="kpi-chip">${activePosLabel}</span>`
        + `</div>`
        + `<div class="kpi-card-value-row">`
          + `<strong class="kpi-card-value">${patrimonioStr}</strong>`
          + (equityDeltaStr ? `<span class="kpi-delta ${series.equityChangePct >= 0 ? 'is-pos' : 'is-neg'}">${equityDeltaStr}</span>` : '')
        + `</div>`
        + `<div class="kpi-card-visual">`
          + (equitySvg || `<span class="kpi-empty-note">Curva disponível após trades encerrados.</span>`)
        + `</div>`
        + `<div class="kpi-card-foot"><span>${esc(series.equityPeriod)}</span><span>Real consolidado</span></div>`
      + `</article>`,

      `<article class="kpi-card kpi-trades" role="button" tabindex="0" data-kpi-route="closedpositions" title="Abrir Posições Encerradas">`
        + `<div class="kpi-card-head">`
          + `<span class="kpi-card-label">Trades Encerrados</span>`
          + `<span class="kpi-chip">${esc(monthRangeStr)}</span>`
        + `</div>`
        + `<div class="kpi-card-value-row">`
          + `<strong class="kpi-card-value">${tradesCount}</strong>`
          + `<span class="kpi-sub-metric">${esc(winRateStr)}</span>`
        + `</div>`
        + `<div class="kpi-card-visual">`
          + (monthlySvg || `<span class="kpi-empty-note">Distribuição mensal aparecerá aqui.</span>`)
        + `</div>`
        + `<div class="kpi-card-foot"><span>${series.monthlyTrades.length ? `${series.monthlyTrades.length} mês(es) com operações` : 'Aguardando registros'}</span><span>Por mês</span></div>`
      + `</article>`,

      `<article class="kpi-card kpi-resultado" role="button" tabindex="0" data-kpi-route="analytics" title="Abrir Analytics & Performance">`
        + `<div class="kpi-card-head">`
          + `<span class="kpi-card-label">Resultado Acumulado</span>`
          + `<span class="kpi-chip">Múltiplo R</span>`
        + `</div>`
        + `<div class="kpi-card-value-row">`
          + `<strong class="kpi-card-value ${totalRTone}">${totalRStr}</strong>`
          + `<span class="kpi-money-chip ${netProfitTone}" title="Resultado financeiro em reais (separado do múltiplo R)">${netProfitStr}</span>`
        + `</div>`
        + `<div class="kpi-card-visual">`
          + (rSvg || `<span class="kpi-empty-note">Curva em R disponível após fechamentos.</span>`)
        + `</div>`
        + `<div class="kpi-card-foot"><span>${esc(series.periodLabel)}</span><span>Em R vs R$</span></div>`
      + `</article>`,

      `<article class="kpi-card kpi-maior-trade" role="button" tabindex="0" data-kpi-route="closedpositions" title="Ver histórico de operações">`
        + `<div class="kpi-card-head">`
          + `<span class="kpi-card-label">Maior Trade</span>`
          + `<span class="kpi-chip">${hasBestTrade ? 'Recorde em R' : 'Sem recorde'}</span>`
        + `</div>`
        + `<div class="kpi-card-value-row">`
          + `<strong class="kpi-card-value ${hasBestTrade && best.r >= 0 ? 'is-pos' : ''}">${bestRStr}</strong>`
          + (hasBestTrade ? `<span class="kpi-ticker-chip">${esc(best.ticker)}</span>` : '')
        + `</div>`
        + `<div class="kpi-card-visual kpi-record-detail">`
          + (hasBestTrade
              ? `<div class="kpi-record-row"><b>${esc(best.company || best.ticker)}</b><span>${best.days != null ? `${best.days} dia(s)` : '—'}</span></div>`
                + `<div class="kpi-record-bar"><i style="width:100%"></i></div>`
              : `<span class="kpi-empty-note">Seu melhor resultado em R aparecerá aqui.</span>`)
        + `</div>`
        + `<div class="kpi-card-foot"><span>${esc(bestMetaStr)}</span><span>${hasBestTrade ? 'Histórico total' : 'Aguardando'}</span></div>`
      + `</article>`
    ].join('');
  }

  function renderCurrentDate() {
    // The header deliberately no longer exposes a current-date pill.
    document.getElementById('currentDatePill')?.remove();
  }

  function preparedPositions() {
    return realPositions().map((position) => ({ id: position.id, asset: position.asset, mode: position.mode, riskPct: operationMetrics(position).riskPct }));
  }

  function actionMarkup(action) {
    return `<section class="today-next-action"><div><small>SUA PRÓXIMA AÇÃO</small><h2>${esc(action.title)}</h2><p>${esc(action.detail)}</p></div><button type="button" data-next-action>${esc(action.action)} →</button></section>`;
  }

  function runAction(action) {
    if (action.page === 'position' && action.positionId) return openPosition(action.positionId);
    go(action.page);
  }

  function getWidgetLayout() {
    if (widgetLayout) return widgetLayout.map((item) => ({ ...item })).sort((left, right) => left.order - right.order);
    let source = [];
    try {
      const stored = JSON.parse(localStorage.getItem(dashboardStorageKey));
      // Only preserve user customizations from the 12-column v7 layout.
      if (stored?.layoutVersion === dashboardLayoutVersion && Array.isArray(stored.items)) source = stored.items;
    } catch (_) { /* Malformed storage falls back to the registry defaults. */ }
    widgetLayout = window.DesktopLayout.normalize(source, widgetRegistry.all());
    saveWidgetLayout(widgetLayout);
    return widgetLayout.map((item) => ({ ...item }));
  }

  function saveWidgetLayout(layout) {
    widgetLayout = window.DesktopLayout.normalize(layout, widgetRegistry.all());
    try { localStorage.setItem(dashboardStorageKey, JSON.stringify({ layoutVersion: dashboardLayoutVersion, items: widgetLayout })); } catch (_) { /* Storage can be unavailable in private contexts. */ }
  }

  function updateWidgetLayout(change) {
    const layout = getWidgetLayout();
    const next = change(layout)
      .sort((left, right) => left.order - right.order)
      .map((item, index) => ({ ...item, order: index }));
    saveWidgetLayout(next);
    render();
  }

  function widgetShell(item, widget, content) {
    if (item.id === 'storm-alert') {
      if (!content || !content.trim()) {
        if (!dashboardEditing) return '';
        content = '<div class="dashboard-widget-state" style="padding: 16px; text-align: center; color: var(--muted, #64748b);">⚡ Storm Alert (Inativo — sem eventos extremos nos próximos 5 dias)</div>';
      }
      const isCollapsed = Boolean(window.StormAlert?.isCollapsed?.());
      const collapsedClass = isCollapsed ? ' storm-widget-collapsed' : '';
      const editControls = dashboardEditing ? `<div class="dashboard-widget-edit-controls" aria-label="Editar ${esc(widget.name)}"><span class="dashboard-widget-drag-handle" title="Arraste para reorganizar">⠿</span><button type="button" class="danger" data-widget-remove="${item.id}" aria-label="Remover ${esc(widget.name)}">×</button></div>` : '';
      const resizeHandles = dashboardEditing ? `<span class="dashboard-widget-resize-handle dashboard-widget-resize-handle--horizontal" aria-label="Ajustar largura de ${esc(widget.name)}"></span><span class="dashboard-widget-resize-handle dashboard-widget-resize-handle--vertical" aria-label="Ajustar altura de ${esc(widget.name)}"></span><span class="dashboard-widget-resize-handle dashboard-widget-resize-handle--corner" aria-label="Ajustar largura e altura de ${esc(widget.name)}"></span>` : '';
      return `<article class="dashboard-widget dashboard-widget--storm${collapsedClass}" data-widget-id="${item.id}" data-columns="${item.columns}" data-custom-height="${item.customHeight === true}"${item.customHeight ? ` data-rows="${item.rows}"` : ''}>${editControls}<div class="desktop-widget-body desktop-widget-body--storm"><div class="dashboard-widget-content dashboard-widget-content--storm">${content}</div></div>${resizeHandles}</article>`;
    }
    const activeCycleData = item.id === 'market-cycle' ? getActiveCycleData(selectedCycleMarket) : null;
    const cycleState = (item.id === 'market-cycle' && activeCycleData)
      ? activeCycleData.state
      : '';
    const cycleAttr = cycleState ? ' data-cycle-state="' + cycleState + '"' : '';
    const routineState = item.id === 'daily-checklist' ? window.DailyRoutineModel?.getTodayRoutineState?.() : null;
    const checklistItems = Array.isArray(routineState?.items) ? routineState.items : [];
    const isChecklistDone = item.id === 'daily-checklist' && checklistItems.length > 0 && (
      Boolean(routineState?.isFullyCompleted) || checklistItems.slice(0, 6).every((it) => it.completed)
    );
    const checklistAttr = isChecklistDone ? ' data-checklist-done="true"' : '';
    const checklistClass = isChecklistDone ? ' is-checklist-done' : '';
    const donePill = isChecklistDone ? ' <span class="dashboard-done-pill">✓ Concluído</span>' : '';
    const details = widget.route ? `<button class="dashboard-widget-details" type="button" data-widget-page="${esc(widget.route)}">Ver detalhes <span>→</span></button>` : '';
    const editControls = dashboardEditing ? `<div class="dashboard-widget-edit-controls" aria-label="Editar ${esc(widget.name)}"><span class="dashboard-widget-drag-handle" title="Arraste pelo cabeçalho para reorganizar">⠿</span><button type="button" class="danger" data-widget-remove="${item.id}" aria-label="Remover ${esc(widget.name)}">×</button></div>` : '';
    const resizeHandles = dashboardEditing ? `<span class="dashboard-widget-resize-handle dashboard-widget-resize-handle--horizontal" aria-label="Ajustar largura de ${esc(widget.name)}"></span><span class="dashboard-widget-resize-handle dashboard-widget-resize-handle--vertical" aria-label="Ajustar altura de ${esc(widget.name)}"></span><span class="dashboard-widget-resize-handle dashboard-widget-resize-handle--corner" aria-label="Ajustar largura e altura de ${esc(widget.name)}"></span>` : '';
    const artwork = ['market-cycle', 'focus-guardian', 'daily-wisdom'].includes(item.id)
      ? `<div class="desktop-widget-sumie desktop-widget-sumie--${item.id}" aria-hidden="true"></div>`
      : '';
    return `<article class="dashboard-widget${checklistClass}" data-widget-id="${item.id}" data-columns="${item.columns}"${cycleAttr}${checklistAttr} data-custom-height="${item.customHeight === true}"${item.customHeight ? ` data-rows="${item.rows}"` : ''}>${artwork}<div class="desktop-widget-body"><header class="dashboard-widget-header"><div><span class="dashboard-widget-kicker">${esc(widget.category)}</span><h2>${esc(widget.name)}${donePill}</h2></div>${editControls}</header><div class="dashboard-widget-content">${content}</div>${details}</div>${resizeHandles}</article>`;

  }

  function desktopArtwork(id) {
    const scenes = {
      'storm-alert': `<svg class="desktop-scene" viewBox="0 0 440 190" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="desktop-storm-area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#dc2626" stop-opacity=".38"/><stop offset="1" stop-color="#180709" stop-opacity="0"/></linearGradient></defs><path class="scene-grid" d="M12 40H428M12 82H428M12 124H428M12 166H428M78 12V178M148 12V178M218 12V178M288 12V178M358 12V178"/><path class="scene-area" fill="url(#desktop-storm-area)" d="M16 156l43-8 31-31 36 9 37-43 35 9 42-48 39 8 51-36v160H16Z"/><path d="M220 30l-20 40h24l-14 44 36-54h-26z" fill="#fca5a5" stroke="#ef4444" stroke-width="2"/></svg>`,
      portfolio: `<svg class="desktop-scene" viewBox="0 0 440 190" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="desktop-portfolio-area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".42"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient><radialGradient id="desktop-portfolio-glow"><stop stop-color="#f0ce68" stop-opacity=".2"/><stop offset="1" stop-color="#f0ce68" stop-opacity="0"/></radialGradient></defs><path class="scene-grid" d="M14 34H426M14 74H426M14 114H426M14 154H426M70 16V176M140 16V176M210 16V176M280 16V176M350 16V176"/><path class="scene-area" fill="url(#desktop-portfolio-area)" d="M18 155L62 143 91 150 127 119 158 128 199 87 231 101 269 63 303 74 346 39 377 48 418 17V176H18Z"/><path class="scene-line" d="M18 155L62 143 91 150 127 119 158 128 199 87 231 101 269 63 303 74 346 39 377 48 418 17"/><path class="scene-line scene-highlight" d="M397 19h22v22"/><circle cx="354" cy="104" r="64" fill="url(#desktop-portfolio-glow)"/><path class="scene-warm shield" d="M354 54l34 13v27c0 28-13 45-34 57-21-12-34-29-34-57V67Z"/><path class="scene-warm shield-check" d="M338 101l11 11 22-26"/></svg>`,
      opportunities: `<svg class="desktop-scene" viewBox="0 0 440 190" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="desktop-opportunities-area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".34"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path class="scene-grid" d="M12 38H428M12 78H428M12 118H428M12 158H428M82 14V178M162 14V178M242 14V178M322 14V178"/><g class="scene-candles"><path d="M126 137V84m-10 17h20v25h-20zm42 26V62m-10 13h20v34h-20zm42 1V44m-10 17h20v31h-20zm42 11V28m-10 20h20v31h-20zm42-13V19m-10 17h20v25h-20zm42 28V11m-10 11h20v35h-20z"/></g><path class="scene-area" fill="url(#desktop-opportunities-area)" d="M18 159l54-12 39-31 47 11 48-49 41 15 58-58 58 9 49-29v161H18Z"/><path class="scene-line" d="M18 159l54-12 39-31 47 11 48-49 41 15 58-58 58 9 49-29"/><g class="scene-scan"><circle cx="86" cy="88" r="35"/><circle cx="86" cy="88" r="19"/><path d="M86 43v17m0 56v17M41 88h17m56 0h17"/></g></svg>`,
      'market-cycle': `<svg class="desktop-scene" viewBox="0 0 440 190" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="desktop-cycle-globe" cx="42%" cy="38%"><stop stop-color="currentColor" stop-opacity=".55"/><stop offset=".32" stop-color="currentColor" stop-opacity=".35"/><stop offset=".72" stop-color="currentColor" stop-opacity=".16"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient><linearGradient id="desktop-cycle-haze"><stop stop-color="currentColor" stop-opacity="0"/><stop offset=".5" stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path class="scene-grid" d="M8 45H432M8 95H432M8 145H432M75 10V180M150 10V180M225 10V180M300 10V180M375 10V180"/><ellipse cx="296" cy="103" rx="129" ry="82" fill="url(#desktop-cycle-haze)"/><circle class="globe-base" cx="304" cy="96" r="72" fill="url(#desktop-cycle-globe)"/><g class="globe-lines"><ellipse cx="304" cy="96" rx="72" ry="29"/><ellipse cx="304" cy="96" rx="33" ry="72"/><path d="M232 96h144M246 56c35 17 81 17 116 0m-116 80c35-17 81-17 116 0"/></g><path class="scene-orbit" d="M213 126c-26-68 55-126 137-94 80 31 77 123 2 151"/></svg>`,
      'relative-strength': `<svg class="desktop-scene" viewBox="0 0 440 190" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="desktop-rs-area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".44"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path class="scene-grid" d="M12 38H428M12 78H428M12 118H428M12 158H428M68 14V178M138 14V178M208 14V178M278 14V178M348 14V178"/><path class="scene-area" fill="url(#desktop-rs-area)" d="M16 158l39-9 32-22 36 8 34-45 37 21 44-53 38 13 49-48 35 14 60-25v164H16Z"/><path class="scene-line" d="M16 158l39-9 32-22 36 8 34-45 37 21 44-53 38 13 49-48 35 14 60-25"/><path class="scene-highlight scene-arrow" d="M390 12h31v31"/><g class="scene-candles"><path d="M205 134V86m-9 13h18v24h-18zm38 5V66m-9 13h18v27h-18zm38-15V48m-9 12h18v31h-18zm38-7V30m-9 13h18v32h-18z"/></g></svg>`,
      'next-action': `<svg class="desktop-scene" viewBox="0 0 440 190" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="desktop-action-paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity=".08"/></linearGradient></defs><path class="scene-grid" d="M15 45H425M15 95H425M15 145H425M95 12V178M175 12V178M255 12V178M335 12V178"/><g class="clipboard"><path fill="url(#desktop-action-paper)" d="M248 25h132a14 14 0 0 1 14 14v135H234V39a14 14 0 0 1 14-14z"/><path class="scene-line" d="M248 25h132a14 14 0 0 1 14 14v135H234V39a14 14 0 0 1 14-14z"/><path class="scene-solid" d="M286 17h55a9 9 0 0 1 9 9v13h-73V26a9 9 0 0 1 9-9z"/><path class="scene-highlight" d="M259 70l10 10 17-22m-27 57 10 10 17-22m18-31h57m-57 45h57"/></g><path class="scene-line" d="M31 143l41-19 34 8 42-43 31 11 35-36"/></svg>`,
      wealth: `<svg class="desktop-scene" viewBox="0 0 440 190" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="desktop-wealth-bars" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".55"/><stop offset="1" stop-color="currentColor" stop-opacity=".08"/></linearGradient><linearGradient id="desktop-wealth-area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path class="scene-grid" d="M12 40H428M12 82H428M12 124H428M12 166H428M78 12V178M148 12V178M218 12V178M288 12V178M358 12V178"/><g fill="url(#desktop-wealth-bars)"><rect x="204" y="132" width="25" height="39" rx="3"/><rect x="240" y="111" width="25" height="60" rx="3"/><rect x="276" y="84" width="25" height="87" rx="3"/><rect x="312" y="54" width="25" height="117" rx="3"/><rect x="348" y="27" width="25" height="144" rx="3"/></g><path class="scene-area" fill="url(#desktop-wealth-area)" d="M16 156l43-8 31-31 36 9 37-43 35 9 42-48 39 8 51-36v160H16Z"/><path class="scene-line" d="M16 156l43-8 31-31 36 9 37-43 35 9 42-48 39 8 51-36"/><g class="coins"><ellipse cx="108" cy="145" rx="52" ry="16"/><path d="M56 119v26c0 21 104 21 104 0v-26"/><ellipse cx="108" cy="119" rx="52" ry="16"/><path d="M68 92v26c0 17 80 17 80 0V92"/><ellipse cx="108" cy="92" rx="40" ry="13"/></g></svg>`,
      'courage-challenge': `<svg class="desktop-scene" viewBox="0 0 440 190" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="desktop-challenge-near" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".42"/><stop offset="1" stop-color="currentColor" stop-opacity=".12"/></linearGradient><linearGradient id="desktop-challenge-far" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient><radialGradient id="desktop-challenge-sun"><stop stop-color="#f2d76d" stop-opacity=".5"/><stop offset="1" stop-color="#f2d76d" stop-opacity="0"/></radialGradient></defs><circle cx="356" cy="46" r="75" fill="url(#desktop-challenge-sun)"/><path fill="url(#desktop-challenge-far)" d="M8 171l94-93 47 47 58-81 54 67 42-50 129 110z"/><path fill="url(#desktop-challenge-near)" d="M112 176l112-121 43 48 40-57 125 130z"/><path class="mountain-snow" d="M224 55l27 30 16-12 12 18 28-45 20 25 13-9"/><path class="scene-warm trail" d="M180 174c-3-22 31-24 41-45 9-20 4-38 26-47 22-10 46-11 60-36"/><path class="scene-warm flag" d="M307 48V13m0 2 49 12-49 13"/><g class="scene-stars"><circle cx="371" cy="25" r="2"/><circle cx="393" cy="57" r="1.5"/><circle cx="343" cy="70" r="1.8"/></g></svg>`
    };
    return scenes[id] || galleryArtwork(id).replaceAll('gallery-', 'desktop-');
  }

  function galleryMarkup(layout) {
    if (!galleryOpen) return '';
    const active = new Set(layout.filter((item) => item.active).map((item) => item.id));
    const allWidgets = widgetRegistry.all();
    const categories = ['Todos', ...new Set(allWidgets.map((widget) => widget.category))];
    const visibleWidgets = galleryCategory === 'Todos' ? allWidgets : allWidgets.filter((widget) => widget.category === galleryCategory);
    const filterIcons = { Todos: '▦', Trading: '◉', Mercado: '◫', Performance: '◈', 'Disciplina & Rotina': '✧', 'Organização Pessoal': '◇' };
    const filters = categories.map((category) => `<button type="button" class="widget-gallery-filter ${galleryCategory === category ? 'active' : ''}" data-gallery-category="${esc(category)}" aria-pressed="${galleryCategory === category}"><span aria-hidden="true">${filterIcons[category] || '◇'}</span>${esc(category)}</button>`).join('');
    const cards = visibleWidgets.map((widget) => {
      const added = active.has(widget.id);
      return `<article class="widget-gallery-card" data-widget-id="${esc(widget.id)}"><div class="widget-gallery-art" aria-hidden="true">${galleryArtwork(widget.id)}</div><div class="widget-gallery-card-copy"><span class="widget-gallery-icon" aria-hidden="true">${esc(widget.icon)}</span><div><span class="widget-gallery-category">${esc(widget.category)}</span><h3>${esc(widget.name)}</h3><p>${esc(widget.description)}</p></div></div><div class="widget-gallery-card-footer">${added ? '<span class="widget-gallery-state active">✓ Adicionado</span><span class="widget-gallery-in-panel">Já está no painel</span>' : `<button type="button" class="widget-gallery-add" data-widget-add="${esc(widget.id)}">+ Adicionar widget</button>`}</div></article>`;
    }).join('');
    const comingSoon = galleryCategory === 'Todos' ? '<article class="widget-gallery-card widget-gallery-coming-soon"><svg class="widget-gallery-puzzle" viewBox="0 0 64 64" aria-hidden="true"><path d="M8 8h18c-2 7 1 10 6 10s8-3 6-10h18v18c-7-2-10 1-10 6s3 8 10 6v18H38c2-7-1-10-6-10s-8 3-6 10H8V38c7 2 10-1 10-6s-3-8-10-6z"/></svg><div><h3>Mais widgets em breve</h3><p>Novos widgets estão a caminho para tornar seu desktop ainda mais completo.</p></div></article>' : '';
    return `<div class="widget-gallery-backdrop" data-gallery-close><section class="widget-gallery" role="dialog" aria-modal="true" aria-label="Galeria de widgets" data-gallery-panel><header><div><span class="eyebrow">MONTE SEU TRADING DESKTOP</span><h2>Widget Gallery</h2><p>Escolha as informações que você quer ter à vista antes de entrar nas telas completas.</p></div><aside class="widget-gallery-intro"><b>Seu desktop, do seu jeito.</b><span>Adicione os widgets que fazem sentido para o seu momento.</span></aside><button type="button" class="widget-gallery-close" data-gallery-close aria-label="Fechar galeria">×</button></header><nav class="widget-gallery-filters" aria-label="Categorias de widgets">${filters}</nav><div class="widget-gallery-grid">${cards}${comingSoon}</div></section></div>`;
  }

  function galleryArtwork(id) {
    const art = {
      'storm-alert': '<svg viewBox="0 0 180 110"><defs><linearGradient id="gallery-storm" x2="0" y2="1"><stop stop-color="#ef4444" stop-opacity=".75"/><stop offset="1" stop-color="#7f1d1d" stop-opacity=".15"/></linearGradient></defs><rect x="15" y="15" width="150" height="80" rx="10" fill="url(#gallery-storm)" stroke="#ef4444" stroke-opacity=".5"/><path d="M90 26l-16 28h20l-12 30 26-36h-20z" fill="#fca5a5" stroke="#ffffff" stroke-width="1.6"/><circle cx="50" cy="55" r="4" fill="#f87171"/><circle cx="130" cy="55" r="4" fill="#f87171"/></svg>',
      portfolio: '<svg viewBox="0 0 180 110"><defs><linearGradient id="gallery-portfolio" x2="0" y2="1"><stop stop-color="#37ef8a" stop-opacity=".74"/><stop offset="1" stop-color="#0b5a36" stop-opacity=".1"/></linearGradient></defs><path d="M5 98H177" stroke-opacity=".35"/><rect x="28" y="73" width="13" height="25" fill="url(#gallery-portfolio)"/><rect x="50" y="62" width="13" height="36" fill="url(#gallery-portfolio)"/><rect x="72" y="69" width="13" height="29" fill="url(#gallery-portfolio)"/><rect x="94" y="47" width="13" height="51" fill="url(#gallery-portfolio)"/><rect x="116" y="31" width="13" height="67" fill="url(#gallery-portfolio)"/><rect x="138" y="18" width="13" height="80" fill="url(#gallery-portfolio)"/><path d="M17 74c25-5 33-25 54-20 18 5 26-7 42-23 11-11 29-14 52-25" fill="none" stroke="#59f29b" stroke-width="2.7"/><path d="M151 7h15v15" fill="none" stroke="#59f29b" stroke-width="2.7"/></svg>',
      opportunities: '<svg viewBox="0 0 180 110"><defs><linearGradient id="gallery-opportunities" x2="0" y2="1"><stop stop-color="#2ed77d" stop-opacity=".48"/><stop offset="1" stop-color="#0a492c" stop-opacity=".02"/></linearGradient></defs><path d="M7 103V78h19v25m8 0V67h19v36m8 0V54h19v49m8 0V44h19v59m8 0V29h19v74" fill="url(#gallery-opportunities)" stroke-opacity=".3"/><path d="M12 86l31-17 28 2 27-29 29 7 35-39" fill="none" stroke="#42ed92" stroke-width="6" stroke-linejoin="round"/><path d="M142 9l22-5-4 22" fill="#43ee92" stroke="#43ee92"/></svg>',
      'next-action': '<svg viewBox="0 0 180 110"><defs><linearGradient id="gallery-next" x2="1" y2="1"><stop stop-color="#154c38"/><stop offset="1" stop-color="#071e19"/></linearGradient></defs><rect x="46" y="12" width="98" height="93" rx="10" fill="url(#gallery-next)" stroke="#48c77e"/><path d="M81 11h29a5 5 0 0 1 5 5v4H76v-4a5 5 0 0 1 5-5z" fill="#157d4c"/><path d="M72 42l6 6 10-13m-16 27 6 6 10-13m-16 27 6 6 10-13" fill="none" stroke="#59eda0" stroke-width="3"/><path d="M98 41h29M98 61h24M98 81h29" fill="none" stroke="#4de796" stroke-width="3" stroke-opacity=".72"/></svg>',
      'relative-strength': '<svg viewBox="0 0 180 110"><defs><linearGradient id="gallery-rs" x2="0" y2="1"><stop stop-color="#3ee991" stop-opacity=".65"/><stop offset="1" stop-color="#0c5635" stop-opacity=".04"/></linearGradient></defs><rect x="23" y="80" width="14" height="21" fill="url(#gallery-rs)"/><rect x="47" y="67" width="14" height="34" fill="url(#gallery-rs)"/><rect x="71" y="58" width="14" height="43" fill="url(#gallery-rs)"/><rect x="95" y="43" width="14" height="58" fill="url(#gallery-rs)"/><rect x="119" y="28" width="14" height="73" fill="url(#gallery-rs)"/><rect x="143" y="14" width="14" height="87" fill="url(#gallery-rs)"/><path d="M15 88l32-17 25 4 27-32 21 8 39-42" fill="none" stroke="#6af5ae" stroke-width="3.2"/><path d="M145 9h15v15" fill="none" stroke="#6af5ae" stroke-width="3.2"/></svg>',
      'market-cycle': '<svg viewBox="0 0 180 110"><defs><radialGradient id="gallery-globe"><stop stop-color="#52edaa" stop-opacity=".65"/><stop offset=".6" stop-color="#0b805d" stop-opacity=".38"/><stop offset="1" stop-color="#052b26" stop-opacity=".06"/></radialGradient></defs><circle cx="111" cy="56" r="44" fill="url(#gallery-globe)" stroke="#73dfb8" stroke-opacity=".7"/><path d="M68 56h86M111 12c15 16 19 68 0 88m0-88c-15 16-19 68 0 88M78 35c20 9 46 9 66 0m-66 42c20-9 46-9 66 0" fill="none" stroke="#8bf1c4" stroke-opacity=".48"/><path d="M81 45l16-10 11 4 5 12-10 6-4 16-14-3-7-13zM120 65l12-10 11 5-2 18-13 9-8-8z" fill="#56d996" stroke="none" fill-opacity=".68"/></svg>',
      watchlist: '<svg viewBox="0 0 180 110"><rect x="39" y="11" width="128" height="25" rx="6" fill="currentColor" fill-opacity=".18"/><rect x="39" y="41" width="128" height="25" rx="6" fill="currentColor" fill-opacity=".14"/><rect x="39" y="71" width="128" height="25" rx="6" fill="currentColor" fill-opacity=".1"/><path d="M53 23h47m-47 30h47m-47 30h47" stroke="currentColor" stroke-opacity=".65" stroke-width="3"/><path d="M133 26l8-9 8 9m-16 30 8-9 8 9" fill="none" stroke="currentColor" stroke-width="3"/><path d="M133 78l8 9 8-9" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="3"/></svg>',
      wealth: '<svg viewBox="0 0 180 110"><defs><linearGradient id="gallery-wealth" x2="0" y2="1"><stop stop-color="#a6ec79" stop-opacity=".68"/><stop offset="1" stop-color="#226b37" stop-opacity=".13"/></linearGradient></defs><path d="M113 102h61" stroke-opacity=".35"/><rect x="118" y="57" width="13" height="45" fill="url(#gallery-wealth)"/><rect x="139" y="32" width="13" height="70" fill="url(#gallery-wealth)"/><rect x="160" y="12" width="13" height="90" fill="url(#gallery-wealth)"/><ellipse cx="70" cy="86" rx="28" ry="8" fill="#32965b"/><path d="M42 69v17c0 12 56 12 56 0V69" fill="url(#gallery-wealth)"/><ellipse cx="70" cy="69" rx="28" ry="8" fill="#81d57b"/><path d="M46 51v16c0 10 48 10 48 0V51" fill="url(#gallery-wealth)"/><ellipse cx="70" cy="51" rx="24" ry="7" fill="#8add86"/><path d="M52 34v16c0 8 36 8 36 0V34" fill="url(#gallery-wealth)"/><ellipse cx="70" cy="34" rx="18" ry="6" fill="#a4e990"/></svg>',
      'courage-challenge': '<svg viewBox="0 0 180 110"><defs><linearGradient id="gallery-mountain" x2="0" y2="1"><stop stop-color="#7fd98a" stop-opacity=".68"/><stop offset="1" stop-color="#073d2a" stop-opacity=".12"/></linearGradient></defs><path d="M10 104l54-63 23 27 28-45 54 81z" fill="url(#gallery-mountain)" stroke="none"/><path d="M64 41l9 15 10-7m32-26 10 24 9-12" fill="#b0efaa" stroke="none"/><path d="M111 95c-26-4-29-16-14-24 13-6 17-20 18-48" fill="none" stroke="#b8d56a" stroke-width="3.5" stroke-dasharray="7 6"/><path d="M115 24V7l29 7-29 7" fill="#a8e574" stroke="#b8ed94" stroke-width="2"/></svg>',
      'daily-checklist': '<svg viewBox="0 0 180 110"><rect x="55" y="10" width="95" height="94" rx="9"/><path d="M69 35l5 5 9-11m-14 34 5 5 9-11m-14 34 5 5 9-11m13-42h38m-38 28h38m-38 28h29"/></svg>',
      'daily-priorities': '<svg viewBox="0 0 180 110"><circle cx="105" cy="55" r="43"/><circle cx="105" cy="55" r="27"/><circle cx="105" cy="55" r="10"/><path d="M105 55l48-39m-14-3 14 3-1 14"/></svg>',
      'quick-notes': '<svg viewBox="0 0 180 110"><path d="M53 15h86v88H53zM69 40h53m-53 16h46m-46 16h34"/><path d="M108 89l37-37 9 9-37 37-16 6z"/></svg>',
      reminders: '<svg viewBox="0 0 180 110"><circle cx="108" cy="55" r="41"/><path d="M108 27v29l19 12M75 13l-16 15m82-15 16 15"/><circle cx="108" cy="55" r="4"/></svg>',
      habits: '<svg viewBox="0 0 180 110"><path d="M24 88h138M39 88V61m27 27V44m27 44V55m27 33V28m27 60V15"/><path d="M30 57l20 14 21-33 22 16 25-34 27-4"/><circle cx="145" cy="16" r="6"/></svg>',
      'daily-focus': '<svg viewBox="0 0 180 110"><circle cx="108" cy="55" r="39"/><circle cx="108" cy="55" r="23"/><path d="M108 4v20m0 62v20M57 55h20m62 0h20"/><circle cx="108" cy="55" r="5"/></svg>'
    };
    return art[id] || '<svg viewBox="0 0 180 110"><path d="M18 86h144M30 70l18-18 18 10 20-27 19 17 20-21 26 19"/><circle cx="48" cy="52" r="5"/><circle cx="105" cy="52" r="5"/><circle cx="145" cy="50" r="5"/></svg>';
  }

  function bindDashboard(root, action) {
    root.querySelector('[data-dashboard-edit]')?.addEventListener('click', () => { dashboardEditing = !dashboardEditing; render(); });
    root.querySelector('[data-dashboard-reset]')?.addEventListener('click', () => { saveWidgetLayout(defaultWidgetLayout); render(); });
    root.querySelector('[data-gallery-open]')?.addEventListener('click', () => { galleryCategory = 'Todos'; galleryOpen = true; render(); });
    root.querySelectorAll('[data-gallery-category]').forEach((button) => button.addEventListener('click', () => { galleryCategory = button.dataset.galleryCategory || 'Todos'; render(); }));
    root.querySelectorAll('[data-gallery-close]').forEach((button) => button.addEventListener('click', (event) => { if (event.target === button || button.matches('[data-gallery-close]')) { galleryOpen = false; render(); } }));
    root.querySelector('[data-gallery-panel]')?.addEventListener('click', (event) => event.stopPropagation());
    root.querySelectorAll('[data-widget-add]').forEach((button) => button.addEventListener('click', () => updateWidgetLayout((layout) => {
      const highestOrder = Math.max(-1, ...layout.filter((item) => item.active).map((item) => item.order));
      return layout.map((item) => item.id === button.dataset.widgetAdd ? { ...item, active: true, order: highestOrder + 1 } : item);
    })));
    root.querySelectorAll('[data-routine-toggle]').forEach((input) => input.addEventListener('change', (e) => {
      e.stopPropagation();
      window.DailyRoutineController?.handleToggleItem(input.dataset.routineToggle);
      render();
    }));
    root.querySelectorAll('[data-habit-toggle]').forEach((input) => input.addEventListener('change', (e) => {
      e.stopPropagation();
      window.cycleHabitDay?.(input.dataset.habitToggle, new Date().getDate());
    }));
    root.querySelectorAll('[data-priority-toggle]').forEach((input) => input.addEventListener('change', () => { window.PersonalDesktopState.togglePriority(input.dataset.priorityToggle); render(); }));
    root.querySelectorAll('[data-priority-remove]').forEach((button) => button.addEventListener('click', () => { window.PersonalDesktopState.removePriority(button.dataset.priorityRemove); render(); }));
    root.querySelector('[data-priority-form]')?.addEventListener('submit', (event) => { event.preventDefault(); window.PersonalDesktopState.addPriority(event.currentTarget.querySelector('input').value.trim()); render(); });
    root.querySelector('[data-personal-notes]')?.addEventListener('input', (event) => window.PersonalDesktopState.update({ note: event.target.value }));
    root.querySelectorAll('[data-reminder-remove]').forEach((button) => button.addEventListener('click', () => { window.PersonalDesktopState.removeReminder(button.dataset.reminderRemove); render(); }));
    root.querySelector('[data-reminder-form]')?.addEventListener('submit', (event) => { event.preventDefault(); window.PersonalDesktopState.addReminder(event.currentTarget.querySelector('input').value.trim()); render(); });
    root.querySelector('[data-focus-title]')?.addEventListener('input', (event) => window.PersonalDesktopState.update({ focus: { ...window.PersonalDesktopState.get().focus, title: event.target.value } }));
    root.querySelector('[data-focus-text]')?.addEventListener('input', (event) => window.PersonalDesktopState.update({ focus: { ...window.PersonalDesktopState.get().focus, text: event.target.value } }));
    root.querySelectorAll('[data-cycle-market]').forEach((button) => {
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        const marketKey = button.dataset.cycleMarket;
        if (marketKey && marketKey !== selectedCycleMarket) {
          selectedCycleMarket = marketKey;
          try { localStorage.setItem('healthy-trend-today-market-cycle-market', marketKey); } catch (_) {}
          if (!market.cycles?.[marketKey]) {
            fetch(`${api}/market-cycle?market=${marketKey}`)
              .then((res) => res.json())
              .then((payload) => {
                if (!market.cycles) market.cycles = {};
                market.cycles[marketKey] = payload;
                render();
              })
              .catch(() => render());
          }
          render();
        }
      });
    });
    root.querySelectorAll('[data-kpi-route]').forEach((card) => {
      const navigate = () => { if (card.dataset.kpiRoute) go(card.dataset.kpiRoute); };
      card.addEventListener('click', navigate);
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          navigate();
        }
      });
    });
    root.querySelectorAll('[data-widget-page]').forEach((button) => button.addEventListener('click', () => {
      const page = button.dataset.widgetPage;
      if (page === 'marketcycle' && typeof window.loadMarketCycleV2 === 'function') {
        window.loadMarketCycleV2(selectedCycleMarket);
      }
      go(page);
    }));
    root.querySelector('[data-dashboard-action]')?.addEventListener('click', () => runAction(action));
    root.querySelectorAll('[data-widget-remove]').forEach((button) => button.addEventListener('click', () => updateWidgetLayout((layout) => layout.map((item) => item.id === button.dataset.widgetRemove ? { ...item, active: false } : item))));
    layoutEngine = window.DesktopLayout.mount(root.querySelector('.dashboard-grid'), {
      editing: dashboardEditing,
      onCommit: visible => {
        const byId = new Map(visible.map(item => [item.id, item]));
        const inactive = getWidgetLayout().filter(item => !byId.has(item.id));
        saveWidgetLayout([
          ...visible.map(item => ({ ...item, active: true })),
          ...inactive.map((item, index) => ({ ...item, order: visible.length + index }))
        ]);
      },
      onIdle: () => { if (pendingRender) { pendingRender = false; render(); } }
    });
  }

  function renderTopHeat() {
    const actions = document.querySelector('.topbar .top-actions');
    if (!actions) return;
    let meter = document.getElementById('topHeatMeter');
    if (!meter) {
      meter = document.createElement('button');
      meter.type = 'button';
      meter.id = 'topHeatMeter';
      meter.className = 'top-heat-meter';
      meter.title = 'Abrir Portfolio Heat';
      meter.addEventListener('click', () => go('portfolioheat'));
      actions.prepend(meter);
    }
    const value = heat(), limit = heatLimit(), rawUsage = limit ? value / limit * 100 : 0, usage = Math.min(100, rawUsage);
    meter.classList.toggle('warn', rawUsage >= 80 && rawUsage < 100);
    meter.classList.toggle('critical', rawUsage >= 100);
    meter.innerHTML = `<span>HEAT</span><i><em style="width:${usage}%"></em></i><b>${pct(value)} / ${pct(limit)}</b>`;
  }

  function render() {
    if (layoutEngine?.busy) { pendingRender = true; return; }
    layoutEngine?.destroy();
    const root = document.getElementById('today');
    if (!root) return;
    const prevScrollY = window.scrollY || document.documentElement?.scrollTop || document.body?.scrollTop || 0;
    root.classList.add('today-cockpit-page');
    const source = freshness();
    const scanSummary = window.TodayCockpitModel.summarizeScans(market.scans);
    const leaders = Array.isArray(market.ranking?.items) ? market.ranking.items.filter((item) => Number(item.score) >= 90).length : 0;
    const candidates = scanSummary.matches;
    const currentHeat = heat(), limit = heatLimit(), rawUsage = limit ? currentHeat / limit * 100 : 0, usage = Math.min(100, rawUsage);
    const heatExceeded = rawUsage >= 100;
    const heatWarning = !heatExceeded && rawUsage >= 80;
    const heatTitle = heatExceeded ? 'Portfolio Heat excedido' : heatWarning ? 'Portfolio Heat em alerta' : 'Risco sob controle';
    const heatDetail = heatExceeded ? 'O risco agregado ultrapassou o limite da política. Tome providência antes de assumir qualquer nova exposição.' : heatWarning ? 'O risco agregado está próximo do limite. Revise as posições antes de ampliar a exposição.' : 'Ongoing Risk das posições reais abertas, pelo mesmo cálculo da tela Portfolio Heat.';
    const heatStatus = heatExceeded ? '<span class="today-heat-status critical">HEAT EXCEDIDO · TOMAR PROVIDÊNCIA</span>' : heatWarning ? '<span class="today-heat-status warn">ALERTA · PRÓXIMO DO LIMITE</span>' : '';
    const positions = preparedPositions();
    const action = window.TodayCockpitModel.buildNextAction({ heat: currentHeat, heatLimit: limit, positions, drafts: operationalState?.drafts || [], healthyMarket: healthy(), opportunityCount: candidates });
    const largestPos = positions.length ? Math.max(...positions.map((p) => p.riskPct || 0)) : 0;
    const smallestPos = positions.length > 1 ? Math.min(...positions.map((p) => p.riskPct || 0)) : 0;
    const available = Math.max(0, limit - currentHeat);
    const heatStateLabel = heatExceeded ? 'HEAT EXCEDIDO' : heatWarning ? 'EM ALERTA' : 'RISCO SOB CONTROLE';
    const portfolioContent = '<div class="dashboard-risk-state ' + (heatExceeded ? 'critical' : heatWarning ? 'warn' : '') + '">'
      + '<span>' + heatStateLabel + '</span>'
      + '<strong>' + pct(currentHeat) + '</strong>'
      + '<small>Limite: ' + pct(limit) + '</small>'
      + '</div>'
      + '<div class="dashboard-progress" role="progressbar" aria-valuenow="' + currentHeat.toFixed(2) + '" aria-valuemin="0" aria-valuemax="' + limit.toFixed(2) + '" aria-label="Exposição de Portfolio Heat"><i style="width:' + usage + '%"></i><span class="heat-threshold-tick" title="Zona de alerta (80% do limite)" style="left:80%"></span></div>'
      + '<div class="dashboard-heat-grid">'
      + '<div><span>' + positions.length + '</span><small>Posições</small></div>'
      + '<div><span>' + (positions.length ? pct(largestPos) : '—') + '</span><small>Maior posição</small></div>'
      + '<div><span>' + (positions.length > 1 ? pct(smallestPos) : '—') + '</span><small>Menor posição</small></div>'
      + '<div class="' + (available < limit * 0.2 ? 'warn' : '') + '"><span>' + pct(available) + '</span><small>Espaço disponível</small></div>'
      + '</div>';
    const opportunitiesContent = loading && !market.ranking && !market.scans ? `<div class="dashboard-widget-state">Carregando leitura de mercado…</div>` : `<p>Leituras compactas dos filtros atuais; a decisão completa continua nas telas oficiais.</p><div class="dashboard-opportunity-metrics"><div><strong>${market.ranking ? leaders : '—'}</strong><span>Líderes RS</span></div><div><strong>${market.scans ? candidates : '—'}</strong><span>Ativos nos scans</span></div><div><strong>${market.scans ? scanSummary.available : '—'}</strong><span>Scans ativos</span></div></div>`;
    const actionContent = `<span class="dashboard-action-kind">${esc(action.kind)}</span><h3>${esc(action.title)}</h3><p>${esc(action.detail)}</p><button class="dashboard-primary-action" type="button" data-dashboard-action>${esc(action.action)} <span>→</span></button>`;
    const rankingItems = Array.isArray(market.ranking?.items) ? market.ranking.items.slice(0, 5) : [];
    const watchlistItems = typeof window.getWatchlistOpportunities === 'function'
      ? window.getWatchlistOpportunities().slice(0, 3)
      : (Array.isArray(operationalState?.watchlist) ? operationalState.watchlist.slice(0, 3) : []);
    const challenge = window.CourageChallengeModel?.getState?.();
    const attemptSummary = challenge ? window.CourageChallengeModel?.calculateChallengeMetrics?.(challenge) : null;
    const personal = window.PersonalDesktopState.get();
    const routine = window.DailyRoutineModel?.getTodayRoutineState?.();
    const routineItems = Array.isArray(routine?.items) ? routine.items : [];
    const habits = Array.isArray(window.habitState?.habits) ? window.habitState.habits : [];
    const empty = (message) => `<div class="dashboard-widget-state">${esc(message)}</div>`;
    const renderContext = {
      renderStormAlert: () => {
        if (typeof window !== 'undefined' && window.StormAlert && typeof window.StormAlert.buildStormAlertHtml === 'function') {
          return window.StormAlert.buildStormAlertHtml() || '';
        }
        return '';
      },
      renderPortfolio: () => portfolioContent,
      renderOpportunities: () => opportunitiesContent,
      renderNextAction: () => actionContent,
      renderRelativeStrength: () => rankingItems.length
        ? `<div class="dashboard-rs-wrap"><div class="dashboard-rs-meta"><span>Ranking atual</span><span>Escala 0–100</span></div><div class="dashboard-rs-list">${rankingItems.map((item, index) => {
            const scoreVal = Math.max(0, Math.min(100, Number(item.score) || 0));
            const sym = esc(item.symbol || item.ticker || '—');
            return `<div class="${index === 0 ? 'is-leader' : ''}" title="${sym}: pontuação RS ${scoreVal.toFixed(0)} de 100"><span class="rs-pos">${index + 1}</span><b>${sym}</b><i class="desktop-strength-track" aria-hidden="true"><i style="width:${scoreVal}%"></i></i><strong>${scoreVal.toFixed(0)}</strong></div>`;
          }).join('')}</div></div>`
        : empty('O ranking de Relative Strength ainda não está disponível.'),
            renderMarketCycle: () => {
        const current = getActiveCycleData(selectedCycleMarket);
        if (!current) return empty('A leitura do Ciclo de Mercado ainda não está disponível.');

        const isHealthy = current.state === 'healthy';
        const isDefensive = current.state === 'defensive';
        const stateClass = isHealthy ? 'healthy' : (isDefensive ? 'defensive' : 'transition');
        const stateLabel = isHealthy ? 'SAUDÁVEL' : (isDefensive ? 'DEFENSIVO' : 'TRANSIÇÃO');

        const descText = isHealthy
          ? 'Tendência de alta confirmada nas médias. Contexto favorável para novas entradas em setups A.'
          : (isDefensive
            ? 'Tendência fragilizada ou em baixa. Foco total em preservação de capital e defesa.'
            : 'Mercado em consolidação ou recuo técnico. Priorize seletividade máxima e stops curtos.');

        const priceStr = current.price > 0
          ? (current.price > 1000 ? Math.round(current.price).toLocaleString('pt-BR') : current.price.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) + ' pts'
          : '—';
        const vsEma20Str = (current.vsEma20 >= 0 ? '+' : '') + pct(current.vsEma20);
        const vsEma200Str = (current.vsEma200 >= 0 ? '+' : '') + pct(current.vsEma200);

        const marketTabs = CYCLE_MARKETS.map((m) => `
          <button type="button" class="today-cycle-market-tab ${m.id === selectedCycleMarket ? 'is-active' : ''}" data-cycle-market="${m.id}" role="tab" aria-selected="${m.id === selectedCycleMarket}">
            ${m.label}
          </button>
        `).join('');

        return '<div class="today-cycle-card ' + stateClass + '">'
          + '<div class="today-cycle-top-row">'
          + '<div class="today-cycle-market-tabs" role="tablist" aria-label="Seletor de Mercado">'
          + marketTabs
          + '</div>'
          + '<div class="today-cycle-score-tag">'
          + '<strong>' + current.score + '</strong><small>/100 pts</small>'
          + '</div>'
          + '</div>'
          + '<div class="today-cycle-hero-block">'
          + '<div class="today-cycle-regime-pill ' + stateClass + '">'
          + '<span class="regime-dot"></span>'
          + '<b>' + stateLabel + '</b>'
          + '</div>'
          + '<p class="today-cycle-narrative">' + descText + '</p>'
          + '</div>'
          + '<div class="today-cycle-kpis">'
          + '<div class="today-cycle-kpi-item" title="Cotação ou pontuação atual do benchmark de referência">'
          + '<span class="kpi-label">' + esc(current.benchmarkSymbol) + '</span>'
          + '<strong class="kpi-val">' + priceStr + '</strong>'
          + '</div>'
          + '<div class="today-cycle-kpi-item" title="Distância percentual em relação à média móvel simples de 20 períodos">'
          + '<span class="kpi-label">vs SMA 20</span>'
          + '<strong class="kpi-val ' + (current.vsEma20 >= 0 ? 'is-pos' : 'is-neg') + '">' + vsEma20Str + '</strong>'
          + '</div>'
          + '<div class="today-cycle-kpi-item" title="Distância percentual em relação à média móvel simples de 200 períodos">'
          + '<span class="kpi-label">vs SMA 200</span>'
          + '<strong class="kpi-val ' + (current.vsEma200 >= 0 ? 'is-pos' : 'is-neg') + '">' + vsEma200Str + '</strong>'
          + '</div>'
          + '</div>'
          + '<div class="today-cycle-ruler" aria-label="Régua do Ciclo de Mercado">'
          + '<div class="ruler-step step-defensive ' + (isDefensive ? 'is-active' : '') + '">'
          + '<span>Defensivo</span>'
          + '</div>'
          + '<div class="ruler-step step-transition ' + (stateClass === 'transition' ? 'is-active' : '') + '">'
          + '<span>Transição</span>'
          + '</div>'
          + '<div class="ruler-step step-healthy ' + (isHealthy ? 'is-active' : '') + '">'
          + '<span>Saudável</span>'
          + '</div>'
          + '</div>'
          + '</div>';
      },
            renderWatchlist: () => {
        if (!watchlistItems.length) return empty('Nenhum ativo na Watchlist exige atenção agora.');
        return '<div class="dashboard-watchlist-grid">'
          + watchlistItems.map((item) => {
              const ticker = esc(item.symbol || item.ticker || item.asset || '—');
              const status = esc(item.status || item.stage || 'Em acompanhamento');
              return '<div class="watchlist-compact-item">'
                + '<div class="watchlist-compact-main">'
                + '<span class="watchlist-dot"></span>'
                + '<b>' + ticker + '</b>'
                + '</div>'
                + '<span class="watchlist-badge">' + status + '</span>'
                + '</div>';
            }).join('')
          + '<div class="watchlist-footer-hint"><span>3 ativos monitorados</span></div>'
          + '</div>';
      },
      renderWealth: () => typeof window.portfolioHeatSnapshot === 'function' ? `<div class="dashboard-wealth"><span>Portfolio Heat</span><strong>${pct(window.portfolioHeatSnapshot()?.heat || 0)}</strong><small>Use a tela de Patrimônio para a evolução completa.</small></div>` : empty('Ainda não há uma leitura de patrimônio disponível.'),
      renderMission: () => {
        let mission = null;
        if (typeof window.MissionController?.getState === 'function') {
          mission = window.MissionController.getState();
        }
        if (!mission && typeof window.MissionModel?.getActiveMission === 'function') {
          mission = window.MissionModel.getActiveMission();
        }
        if (!mission) {
          try {
            const raw = localStorage.getItem('healthy-trend-trader-mission-v1');
            if (raw) mission = JSON.parse(raw);
          } catch (_) {}
        }
        const prog = window.MissionModel?.calculateMissionProgress?.(mission);
        if (prog && (prog.status === 'ACTIVE' || prog.isCompleted)) {
          return `
            <div class="dashboard-challenge dashboard-mission-widget" data-widget-page="mission" style="cursor:pointer;" title="Clique para abrir a tela Missão">
              <span class="desktop-challenge-label">Missão Operacional</span>
              <div class="desktop-challenge-progress">
                <svg viewBox="0 0 44 44" aria-hidden="true">
                  <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(16,185,129,0.15)" stroke-width="4"/>
                  <circle cx="22" cy="22" r="18" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round" pathLength="100" style="stroke-dasharray:${prog.progressPct} 100; transform: rotate(-90deg); transform-origin: 50% 50%;"/>
                </svg>
                <strong>${prog.completedTrades} / ${prog.targetTrades}</strong>
              </div>
              <span style="font-weight:700;">Marco ${prog.currentStationNumber} de 7: ${esc(prog.activeWaypoint?.stationTitle || 'Avançando')}</span>
              <small>Risco fixo: ${prog.riskPctFormatted} por trade ${prog.isCompleted ? '• Concluída!' : ''}</small>
            </div>
          `;
        }
        return `
          <div class="dashboard-challenge dashboard-mission-empty" data-widget-page="mission" style="cursor:pointer; text-align:center;" title="Clique para abrir a tela Missão">
            <span class="desktop-challenge-label">Missão do Trader</span>
            <p style="margin: 6px 0; font-size: 11px; color: var(--muted, #64748b);">Nenhuma missão ativa. Defina sua meta de trades constantes.</p>
            <button type="button" class="btn btn-sm btn-primary" data-widget-page="mission" style="margin-top: 4px; padding: 4px 10px; font-size: 11px;">Iniciar Missão →</button>
          </div>
        `;
      },
      renderChallenge: function() { return this.renderMission(); },
      renderChecklist: () => {
        if (!routineItems.length) return empty('Configure a Rotina Diária para começar seu checklist.');
        const visibleItems = routineItems.slice(0, 6);
        const progress = window.TodayCockpitModel.normalizeChecklistProgress(visibleItems);
        return `<div class="cockpit-checklist">`
          + `<div class="cockpit-checklist-meta">`
            + `<span><b>${progress.done}</b> de ${progress.total} concluídas</span>`
            + `<strong>${progress.pct}%</strong>`
          + `</div>`
          + `<div class="cockpit-checklist-bar" aria-hidden="true"><i style="width:${progress.pct}%"></i></div>`
          + `<div class="personal-checklist cockpit-checklist-list">${visibleItems.map((item) => `<label class="${item.completed ? 'is-completed' : ''}"><input type="checkbox" data-routine-toggle="${item.id}" ${item.completed ? 'checked' : ''}><span>${esc(item.name)}</span></label>`).join('')}</div>`
        + `</div>`;
      }
      ,renderPriorities: () => `<div class="personal-list">${personal.priorities.map(item => `<label><input type="checkbox" data-priority-toggle="${item.id}" ${item.done ? 'checked' : ''}><span>${esc(item.text)}</span><button type="button" data-priority-remove="${item.id}">×</button></label>`).join('') || '<p>Nenhuma prioridade definida. Escolha até três coisas importantes.</p>'}<form data-priority-form><input maxlength="90" placeholder="Adicionar prioridade" ${personal.priorities.length >= 3 ? 'disabled' : ''}><button ${personal.priorities.length >= 3 ? 'disabled' : ''}>+</button></form></div>`
      ,renderNotes: () => `<textarea class="personal-notes" data-personal-notes placeholder="Escreva uma nota rápida…">${esc(personal.note)}</textarea><small class="personal-muted">Salvo automaticamente.</small>`
      ,renderReminders: () => `<div class="personal-list">${personal.reminders.map(item => `<span>${esc(item.text)}<button type="button" data-reminder-remove="${item.id}">×</button></span>`).join('') || '<p>Nenhum lembrete para hoje.</p>'}<form data-reminder-form><input maxlength="80" placeholder="Novo lembrete"><button>+</button></form></div>`
      ,renderHabits: () => habits.length ? `<div class="personal-checklist">${habits.slice(0,5).map(item => { const done = window.habitState?.records?.[window.habitKey?.(item.id, new Date().getDate())] === 'done'; return `<label><input type="checkbox" data-habit-toggle="${item.id}" ${done ? 'checked' : ''}><span>${esc(item.name || item.title)}</span></label>`; }).join('')}</div>` : empty('Adicione hábitos para acompanhar sua consistência.')
      ,renderFocus: () => `<div class="personal-focus"><input data-focus-title value="${esc(personal.focus.title)}" aria-label="Intenção do foco"><textarea data-focus-text aria-label="Frase do foco">${esc(personal.focus.text)}</textarea></div>`
      ,renderFocusGuardian: () => window.FocusGuardianController ? window.FocusGuardianController.renderWidget() : '<div class="dashboard-widget-state">Carregando Guardião do Foco…</div>'
      ,renderDailyWisdom: () => window.DailyWisdomController ? window.DailyWisdomController.renderWidget() : '<div class="dashboard-widget-state">Carregando Sabedoria do Dia…</div>'
    };
    const headerContext = window.TodayCockpitModel.buildHeaderContext({
      marketOpen: getMarketOpenState(),
      openPositionsCount: positions.length
    });
    const layout = getWidgetLayout();
    const activeLayout = layout.filter((item) => item.active);
    const widgetsMarkup = activeLayout.map((item) => { const widget = widgetRegistry.get(item.id); return widget ? widgetShell(item, widget, widget.render(renderContext)) : ''; }).join('');
    root.innerHTML = `<main class="today-dashboard"><header class="today-dashboard-header"><div class="today-header-art" aria-hidden="true"></div><div class="today-header-identity"><span class="eyebrow">TRADING DESKTOP</span><h1>${greetingText()}, ${esc(firstName())}.</h1><p>${esc(headerContext.combined)}</p></div><div class="today-header-right"><div class="desktop-header-badge" aria-hidden="true"><span>TENDÊNCIA</span><span>DISCIPLINA</span><span>RESULTADOS</span></div><div class="today-dashboard-actions"><button type="button" class="dashboard-edit-toggle ${dashboardEditing ? 'active' : ''}" data-dashboard-edit>${dashboardEditing ? '✓ Concluir personalização' : '⚙ Personalizar painel'}</button>${dashboardEditing ? '<span class="dashboard-edit-status-pill">Arraste para mover · Bordas redimensionam</span><button type="button" class="dashboard-add-widget" data-gallery-open>+ Adicionar Widget</button><button type="button" class="dashboard-reset" data-dashboard-reset>Restaurar padrão</button>' : ''}</div></div></header><div class="desktop-stat-strip">${statStripMarkup()}</div><div class="today-dashboard-context"></div><section class="dashboard-grid" aria-label="Widgets do painel">${widgetsMarkup}</section>${!activeLayout.length ? '<section class="dashboard-empty"><h2>Seu painel está vazio</h2><p>Abra a galeria ou restaure o painel padrão para exibir os widgets.</p><button type="button" data-gallery-open>Adicionar widget</button></section>' : ''}</main>${galleryMarkup(layout)}`;
    // subtitle is baked into the header template
    root.querySelector('.today-dashboard-context').outerHTML = `<section class="desktop-telemetry-bar ${market.cycle?.cycle ? (healthy() ? 'pulse-healthy' : 'pulse-transition') : ''}" aria-label="Status do Sistema"><div class="telemetry-item"><span class="today-source ${source.kind}">${source.label}</span></div><div class="telemetry-item telemetry-pulse"><svg viewBox="0 0 24 16" width="20" height="14" aria-hidden="true"><path d="M1 8h4l3-6 4 12 3-8 3 4h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><b>${market.cycle?.cycle ? (healthy() ? 'Mercado Saudável (Tendência)' : (Number(market.cycle.cycle.price) > Number(market.cycle.cycle.ema200) ? 'Mercado em Transição (Seletividade)' : 'Mercado Defensivo (Proteção)')) : 'Aguardando telemetria...'}</b></div><div class="telemetry-metrics">${market.ranking ? `<span><b>${leaders}</b> líderes RS</span>` : ''}${market.scans ? `<span><b>${candidates}</b> ativos nos scans</span>` : ''}</div><div class="telemetry-time"><small>Atualizado: ${esc(updateText(market.cycle?.updatedAt || market.scans?.updatedAt))}</small></div></section>`;
    bindDashboard(root, action);
    if (typeof window !== 'undefined' && window.StormAlert?.attachEvents === 'function') { window.StormAlert.attachEvents(root); }
    renderTopHeat();
    if (prevScrollY > 0) {
      window.scrollTo({ top: prevScrollY, behavior: 'instant' });
      requestAnimationFrame(() => {
        window.scrollTo({ top: prevScrollY, behavior: 'instant' });
      });
    }
  }

  async function load() {
    if (loading) return;
    if (loadedAt && Date.now() - loadedAt < 5 * 60 * 1000) { render(); return; }
    loading = true;
    render();
    try {
      const requests = await Promise.allSettled([
        fetch(`${api}/market-cycle?market=stock_b3`).then(async (response) => { const value = await response.json(); if (!response.ok) throw new Error(value.error); return value; }),
        fetch(`${api}/market-cycle?market=bdr`).then(async (response) => { const value = await response.json(); if (!response.ok) throw new Error(value.error); return value; }),
        fetch(`${api}/market-cycle?market=fii`).then(async (response) => { const value = await response.json(); if (!response.ok) throw new Error(value.error); return value; }),
        fetch(`${api}/relative-strength?limit=100`).then(async (response) => { const value = await response.json(); if (!response.ok) throw new Error(value.error); return value; }),
        fetch(`${api}/market-scans`).then(async (response) => { const value = await response.json(); if (!response.ok) throw new Error(value.error); return value; })
      ]);
      const stockCycle = requests[0].status === 'fulfilled' ? requests[0].value : null;
      const bdrCycle = requests[1].status === 'fulfilled' ? requests[1].value : null;
      const fiiCycle = requests[2].status === 'fulfilled' ? requests[2].value : null;
      market = {
        cycle: stockCycle,
        cycles: {
          stock_b3: stockCycle,
          bdr: bdrCycle,
          fii: fiiCycle
        },
        ranking: requests[3].status === 'fulfilled' ? requests[3].value : null,
        scans: requests[4].status === 'fulfilled' ? requests[4].value : null,
        error: requests.some((request) => request.status === 'rejected') ? 'partial' : null
      };
      loadedAt = Date.now();
    } catch (error) {
      market = { cycle: null, cycles: {}, ranking: null, scans: null, error };
    } finally {
      loading = false;
      render();
    }
  }

  const previousGo = go;
  go = function (id) { previousGo(id); if (id === 'today') load(); else renderTopHeat(); };
  window.addEventListener('healthyTrend:authenticated', load);
  window.addEventListener('healthyTrend:workspace-synced', render);
  window.addEventListener('healthyTrend:watchlist-changed', () => {
    if (document.getElementById('today')?.classList.contains('active')) render();
  });
  window.addEventListener('healthyTrend:routineUpdated', () => {
    if (document.getElementById('today')?.classList.contains('active')) render();
  });
  window.addEventListener('healthyTrend:tradesUpdated', () => {
    renderTopHeat();
    if (document.getElementById('today')?.classList.contains('active')) render();
  });
  window.addEventListener('healthyTrend:equityUpdated', () => {
    renderTopHeat();
    if (document.getElementById('today')?.classList.contains('active')) render();
  });
  window.renderTodayCockpit = render;

  renderCurrentDate();
  render();
  if (document.getElementById('today')?.classList.contains('active')) load();
}());
