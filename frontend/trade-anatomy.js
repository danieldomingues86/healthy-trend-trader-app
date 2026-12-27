(function () {
  'use strict';
  const model = window.TradeAnatomyModel;
  if (!model) return;

  const state = {
    strategy: '',
    year: '',
    month: '',
    market: '',
    direction: '',
    setupTrigger: '',
    selectedId: null,
    selectedRank: null,
    selectedKind: null, // 'winner' | 'loser' | null
    workspaceMode: 'ranking', // 'ranking' | 'list'
    workspaceList: [],
    workspaceListLabel: '',
    workspaceItemTerm: 'Trade',
    activePhotoIndex: 0,
    compareMode: false,
    zoom: 1,
    fitMode: 'contain', // 'contain' | 'original'
    panX: 0,
    panY: 0,
    isLoadingPhoto: false,
    photoError: null,
    resolvedPhotos: [], // [{ id, label, phase, name, date, src, attachmentId, status, error }]
    objectUrls: [],
    lastRanks: { winners: [], losers: [] },
    lastFiltered: [],
    savedScrollY: null,
    photoRequestToken: 0
  };

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[char]);
  const money = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const priceFmt = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const num = (value, digits = 1) => Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const date = value => value instanceof Date && !Number.isNaN(value.getTime()) ? value.toLocaleDateString('pt-BR') : null;
  const isoDay = value => {
    if (!(value instanceof Date) || Number.isNaN(value.getTime())) return null;
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };
  const available = value => value == null || value === '' ? 'Não registrado' : esc(value);

  const ICONS = {
    anatomy: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"></path><rect x="7" y="11" width="3" height="6" rx="1"></rect><rect x="12" y="7" width="3" height="10" rx="1"></rect><rect x="17" y="4" width="3" height="13" rx="1"></rect></svg>',
    refresh: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>',
    winner: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>',
    loser: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"></polyline><polyline points="17 18 23 18 23 12"></polyline></svg>',
    trigger: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="4"></circle><line x1="12" y1="2" x2="12" y2="5"></line><line x1="12" y1="19" x2="12" y2="22"></line><line x1="2" y1="12" x2="5" y2="12"></line><line x1="19" y1="12" x2="22" y2="12"></line></svg>',
    dna: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 15c6.667-6 13.333 0 20-6"></path><path d="M9 22c1.798-1.998 2.518-3.995 2.807-5.993"></path><path d="M15 2c-1.798 1.998-2.518 3.995-2.807 5.993"></path><path d="M17 6l-2.5-2.5"></path><path d="M14 8l-1-1"></path><path d="M7 18l2.5 2.5"></path><path d="M3.5 14.5l.5.5"></path><path d="M20 9l.5.5"></path><path d="M6.5 12.5l1 1"></path><path d="M16.5 10.5l1 1"></path><path d="M10 16l1.5 1.5"></path></svg>',
    insight: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>',
    lossPattern: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>',
    empty: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"></rect><line x1="7" y1="12" x2="17" y2="12"></line><line x1="7" y1="8" x2="12" y2="8"></line><line x1="7" y1="16" x2="14" y2="16"></line></svg>',
    camera: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"></rect><circle cx="8.5" cy="10.5" r="1.5"></circle><polyline points="21 15 16 10 5 19"></polyline></svg>',
    zoomIn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>',
    zoomOut: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>',
    fit: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>',
    compare: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="8" height="16" rx="1.5"></rect><rect x="13" y="4" width="8" height="16" rx="1.5"></rect></svg>',
    prev: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>',
    next: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
    marketCtx: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>',
    techCtx: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>',
    execCtx: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>',
    resultCtx: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>'
  };

  function trades() {
    try { return Array.isArray(synchronizedTrades) ? synchronizedTrades : []; } catch (_) { return []; }
  }

  function revokeWorkspaceUrls() {
    state.objectUrls.forEach(url => {
      try { URL.revokeObjectURL(url); } catch (_) { /* ignore */ }
    });
    state.objectUrls = [];
  }

  function selectOptions(items, selected, empty) {
    return `<option value="">${empty}</option>${items.map(item => `<option value="${esc(item)}" ${String(selected) === String(item) ? 'selected' : ''}>${esc(item)}</option>`).join('')}`;
  }

  function triggerOptions(selected) {
    const list = window.SetupTriggersCatalog ? window.SetupTriggersCatalog.getAllTriggers() : [
      { id: 'INSIDE_BAR', name: 'Inside Bar' },
      { id: 'PFR_COMPRA', name: 'PFR de Compra' },
      { id: '123_COMPRA', name: '1-2-3 de Compra' },
      { id: 'RBI', name: 'Barra Vermelha Ignorada (RBI)' },
      { id: 'BREAKOUT', name: 'Breakout' }
    ];
    return `<option value="">Todos</option>` + list.map(t => `<option value="${esc(t.id)}" ${String(selected) === String(t.id) ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
  }

  function summaryMetric(label, value, tone = '', subtext = '') {
    return `<div class="ta-summary-item ${tone}"><small>${label}</small><strong>${value}</strong>${subtext ? `<span class="ta-summary-sub">${subtext}</span>` : ''}</div>`;
  }

  function emptyStateBox({ status, title, description, meta = [] }) {
    const metaHtml = meta.length
      ? `<div class="ta-empty-chips">${meta.map(m => `<span class="ta-empty-chip"><small>${esc(m.label)}</small><strong>${esc(m.value)}</strong></span>`).join('')}</div>`
      : '';
    return `<div class="ta-empty-state ta-empty-rail" role="status" aria-live="polite">
      <div class="ta-empty-icon" aria-hidden="true">${ICONS.empty}</div>
      <div class="ta-empty-body">
        ${status ? `<span class="ta-empty-tag">${esc(status)}</span>` : ''}
        <h4>${esc(title)}</h4>
        <p>${esc(description)}</p>
        ${metaHtml}
      </div>
    </div>`;
  }

  function tradeCard(item, rank, kind) {
    const r = item.r == null ? 'R não registrado' : `${item.r >= 0 ? '+' : ''}${num(item.r, 1)}R`;
    const triggerLabel = item.triggerLabel || item.setup || 'Não informado';
    const gradeVal = item.grade ? `Grade ${esc(item.grade)}` : 'Sem grade';
    const rsVal = available(item.relativeStrength);
    const marketVal = item.market ? esc(item.market) : '—';
    return `<article class="ta-trade-card ${kind} rank-${Math.min(rank, 4)}" data-ta-detail="${esc(item.id)}" data-ta-rank="${rank}" data-ta-kind="${esc(kind)}" tabindex="0" role="button" aria-label="Abrir Raio-X de ${esc(item.symbol)}">
      <div class="ta-rank">
        <span class="ta-rank-num">#${rank}${rank <= 3 ? ' <i>★</i>' : ''}</span>
        <span class="ta-grade-chip ${item.grade ? `grade-${esc(String(item.grade).toLowerCase())}` : 'is-none'}">${gradeVal}</span>
      </div>
      <div class="ta-card-header-id">
        <div class="ta-card-symbol">${esc(item.symbol)}</div>
        <span class="ta-card-market">${marketVal}</span>
      </div>
      <div class="ta-result">
        <strong>${money(item.result)}</strong>
        <span class="ta-result-r ${item.r == null ? 'is-muted' : ''}">${r}</span>
      </div>
      <div class="ta-card-meta">
        <div class="ta-card-trigger"><small>Gatilho</small><b>${esc(triggerLabel)}</b></div>
        <div class="ta-card-essential"><span>Força Rel.</span><b>${rsVal}</b></div>
      </div>
      <div class="ta-card-link"><span>Ver Raio-X</span><span class="ta-link-arrow" aria-hidden="true">→</span></div>
    </article>`;
  }

  function rankingSection(kind, items, gross, totalTradesInSlice) {
    const winner = kind === 'winner';
    const total = Math.abs(items.reduce((sum, item) => sum + item.result, 0));
    const avgRItems = items.filter(item => item.r != null);
    const avgR = avgRItems.length ? avgRItems.reduce((sum, item) => sum + item.r, 0) / avgRItems.length : null;
    const contribution = gross ? total / gross * 100 : 0;
    const title = winner ? 'TOP 10 MAIORES VENCEDORES' : 'TOP 10 MAIORES PERDEDORES';
    const question = winner ? 'QUEM MAIS CONSTRUIU?' : 'QUEM MAIS CUSTOU?';
    const description = items.length
      ? `Estes ${items.length} trade${items.length === 1 ? '' : 's'} representaram ${num(contribution, 1)}% do ${winner ? 'lucro' : 'prejuízo'} bruto no período.`
      : `Nenhum trade ${winner ? 'vencedor' : 'perdedor'} registrado neste recorte.`;

    const emptyHtml = emptyStateBox({
      status: totalTradesInSlice === 0 ? 'Sem operações' : 'Sem registros no grupo',
      title: winner ? 'Nenhum vencedor neste recorte' : 'Nenhum perdedor neste recorte',
      description: totalTradesInSlice === 0
        ? 'Encerre operações reais no período selecionado ou amplie os filtros acima para formar o ranking.'
        : `Nenhuma operação encerrada com resultado ${winner ? 'positivo' : 'negativo'} corresponde aos filtros aplicados.`,
      meta: [{ label: 'Recorte', value: `${totalTradesInSlice} ${totalTradesInSlice === 1 ? 'operação' : 'operações'}` }]
    });

    return `<section class="ta-ranking ${kind}">
      <header class="ta-section-head">
        <div class="ta-section-title-col">
          <div class="ta-section-question"><span class="ta-q-ico" aria-hidden="true">${winner ? ICONS.winner : ICONS.loser}</span>${question}</div>
          <h2>${title}</h2>
          <p>${description}</p>
        </div>
        <div class="ta-ranking-metrics">
          ${summaryMetric(`${winner ? 'Lucro' : 'Prejuízo'} Top 10`, items.length ? money(winner ? total : -total) : '—', items.length ? (winner ? 'positive' : 'negative') : 'is-muted')}
          ${summaryMetric(`% ${winner ? 'lucro' : 'prejuízo'} bruto`, items.length ? `${num(contribution, 1)}%` : '—', items.length ? '' : 'is-muted')}
          ${summaryMetric('R médio', avgR == null ? '—' : `${avgR >= 0 ? '+' : ''}${num(avgR, 1)}R`, avgR == null ? 'is-muted' : (winner ? 'positive' : 'negative'))}
        </div>
      </header>
      <div class="ta-card-rail ${items.length ? 'has-items' : 'is-empty'}">${items.map((item, index) => tradeCard(item, index + 1, kind)).join('') || emptyHtml}</div>
    </section>`;
  }

  function triggersPerformanceSection(filtered) {
    if (typeof model.metricsByTrigger !== 'function') return '';
    const items = model.metricsByTrigger(filtered);
    const activeTriggersCount = items.filter(i => i.total > 0).length;

    const cards = items.map(item => {
      const hasOps = item.total > 0;
      const winRateStr = hasOps ? `${num(item.winRate, 1)}%` : '—';
      const netStr = hasOps ? money(item.net) : '—';
      const avgRStr = item.avgR != null ? `${item.avgR >= 0 ? '+' : ''}${num(item.avgR, 1)}R` : '—';
      const pfStr = item.profitFactor == null ? '—' : item.profitFactor === Infinity ? '∞' : num(item.profitFactor, 2);
      const tone = !hasOps ? 'is-muted' : (item.net > 0 ? 'positive' : item.net < 0 ? 'negative' : '');
      const avgRTone = item.avgR == null ? 'is-muted' : (item.avgR > 0 ? 'positive' : item.avgR < 0 ? 'negative' : '');
      const sampleStatus = !hasOps
        ? { cls: 'is-empty', text: 'Sem operações' }
        : (item.total < 10
          ? { cls: 'is-low-sample', text: 'Amostra reduzida' }
          : { cls: 'is-active-sample', text: 'Amostra ativa' });
      const winPctBar = hasOps ? Math.max(0, Math.min(100, item.winRate)) : 0;

      return `<article class="ta-trigger-card ${sampleStatus.cls}">
        <div class="ta-trigger-card-head">
          <div class="ta-trigger-title-wrap">
            <h3>${esc(item.name)}</h3>
            <span class="ta-trigger-sample-flag ${sampleStatus.cls}">${sampleStatus.text}</span>
          </div>
          <span class="ta-trigger-count-pill"><strong>${item.total}</strong> ${item.total === 1 ? 'trade' : 'trades'}</span>
        </div>

        <div class="ta-trigger-primary-row">
          <div class="ta-trigger-net">
            <small>Resultado Líquido</small>
            <strong class="${tone}">${netStr}</strong>
          </div>
          <div class="ta-trigger-winrate">
            <small>Taxa de Acerto</small>
            <strong class="${hasOps ? '' : 'is-muted'}">${winRateStr}</strong>
          </div>
        </div>

        <div class="ta-trigger-ratio-bar" aria-hidden="true">
          <div class="ta-trigger-ratio-win" style="width:${winPctBar.toFixed(1)}%"></div>
        </div>

        <div class="ta-trigger-card-stats">
          <div class="ta-trigger-card-stat">
            <small>Profit Factor</small>
            <strong class="${item.profitFactor == null ? 'is-muted' : ''}">${pfStr}</strong>
          </div>
          <div class="ta-trigger-card-stat">
            <small>R Médio</small>
            <strong class="${avgRTone}">${avgRStr}</strong>
          </div>
          <div class="ta-trigger-card-stat is-win">
            <small>Vencedores</small>
            <strong class="${hasOps && item.wins > 0 ? 'positive' : 'is-muted'}">${item.wins}</strong>
          </div>
          <div class="ta-trigger-card-stat is-loss">
            <small>Perdedores</small>
            <strong class="${hasOps && item.losses > 0 ? 'negative' : 'is-muted'}">${item.losses}</strong>
          </div>
        </div>
      </article>`;
    }).join('');

    return `<section class="ta-triggers-section">
      <header class="ta-section-head">
        <div class="ta-section-title-col">
          <div class="ta-section-question"><span class="ta-q-ico" aria-hidden="true">${ICONS.trigger}</span>PERFORMANCE POR GATILHO DE ENTRADA</div>
          <h2>EFICIÊNCIA DOS GATILHOS</h2>
          <p>Desempenho consolidado de cada gatilho padronizado no recorte atual. Avalie sempre a taxa de acerto junto ao tamanho da amostra.</p>
        </div>
        <div class="ta-section-status-chip">
          <span>${activeTriggersCount} de ${items.length} gatilhos com operações</span>
        </div>
      </header>
      <div class="ta-triggers-grid">${cards}</div>
    </section>`;
  }

  function dnaRow(entry) {
    const wPct = entry.winners.percentage;
    const lPct = entry.losers.percentage;
    const hasBoth = wPct != null && lPct != null;
    const diff = hasBoth ? Math.round(wPct - lPct) : null;
    let deltaHtml = '<span class="ta-dna-delta is-none">Sem registros</span>';
    if (hasBoth) {
      if (diff >= 10) deltaHtml = `<span class="ta-dna-delta is-win">+${diff} pp em vencedores</span>`;
      else if (diff <= -10) deltaHtml = `<span class="ta-dna-delta is-loss">+${Math.abs(diff)} pp em perdedores</span>`;
      else deltaHtml = `<span class="ta-dna-delta is-even">Equilibrado (${diff >= 0 ? '+' : ''}${diff} pp)</span>`;
    } else if (wPct != null || lPct != null) {
      deltaHtml = '<span class="ta-dna-delta is-partial">Dado parcial</span>';
    }

    const bar = (data, tone) => {
      const hasData = data.percentage != null;
      const lowSample = data.denominator > 0 && data.denominator < 3;
      const pctText = hasData ? `${num(data.percentage, 0)}%` : '—';
      const obsText = data.denominator ? `${data.matches}/${data.denominator} obs.` : 'sem dado';
      return `<div class="ta-dna-bar ${tone} ${hasData ? '' : 'is-no-data'} ${lowSample ? 'is-low-n' : ''}">
        <span class="ta-dna-side">${tone === 'winner' ? 'Vencedores' : 'Perdedores'}</span>
        <i class="ta-dna-track"><em style="width:${data.percentage || 0}%"></em></i>
        <b class="ta-dna-pct">${pctText}</b>
        <small class="ta-dna-obs" title="${lowSample ? 'Amostra reduzida de observações registradas' : 'Observações com este campo registrado'}">${obsText}</small>
      </div>`;
    };

    return `<article class="ta-dna-row ${!hasBoth && wPct == null && lPct == null ? 'is-empty-feature' : ''}">
      <div class="ta-dna-row-head">
        <h3>${esc(entry.feature)}</h3>
        ${deltaHtml}
      </div>
      <div class="ta-dna-bars">${bar(entry.winners, 'winner')}${bar(entry.losers, 'loser')}</div>
    </article>`;
  }

  function patternItems(comparison, side) {
    const valid = comparison
      .filter(item => item[side].percentage != null)
      .sort((a, b) => b[side].percentage - a[side].percentage)
      .slice(0, 5);

    if (!valid.length) {
      return `<div class="ta-insight-empty">Amostra insuficiente neste recorte para destacar características recorrentes.</div>`;
    }

    return valid.map(item => {
      const data = item[side];
      const pct = Math.round(data.percentage || 0);
      return `<div class="ta-pattern-row">
        <div class="ta-pattern-label">${esc(item.feature)}</div>
        <div class="ta-pattern-bar-wrap"><em style="width:${pct}%"></em></div>
        <strong class="ta-pattern-pct">${num(data.percentage, 0)}%</strong>
        <small class="ta-pattern-obs">${data.matches}/${data.denominator}</small>
      </div>`;
    }).join('');
  }

  /**
   * Coleta exclusivamente as fotografias reais associadas a uma operação
   * (planejamento/entrada/saída no trade, posição operacional ou evidências vinculadas no Diário).
   */
  function collectTradePhotos(item) {
    if (!item) return [];
    const trade = item.trade || {};
    const meta = trade.metadata && typeof trade.metadata === 'object' ? trade.metadata : {};
    const opPos = (window.operationalState?.positions || []).concat(window.operationalState?.closedPositions || []).find(p => String(p.id) === String(item.id));
    const photos = [];
    const seenKeys = new Set();

    const formatSnapDate = (snap) => {
      if (snap.captureDate) {
        const parts = String(snap.captureDate).split('-');
        const dateBr = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : snap.captureDate;
        const timePart = snap.captureTime ? ` ${String(snap.captureTime).slice(0, 5)} BRT` : '';
        return `${dateBr}${timePart}`;
      }
      return date(snap.capturedAt || item.openedAt);
    };

    const pushPhoto = (candidate) => {
      const key = candidate.attachmentId ? `att:${candidate.attachmentId}` : (candidate.src ? `src:${candidate.src}` : null);
      if (!key || seenKeys.has(key)) return;
      seenKeys.add(key);
      photos.push({
        id: candidate.id || `photo-${photos.length + 1}`,
        role: candidate.role || null,
        origin: candidate.origin || null,
        phase: candidate.phase || 'registro',
        label: candidate.label || 'Fotografia da operação',
        displayTitle: candidate.displayTitle || null,
        name: candidate.name || candidate.label || 'Registro visual',
        date: candidate.date || null,
        timeframe: candidate.timeframe || null,
        dataSource: candidate.dataSource || null,
        indicators: Array.isArray(candidate.indicators) ? candidate.indicators : [],
        src: candidate.src || null,
        attachmentId: candidate.attachmentId || null,
        status: candidate.src ? 'ready' : 'loading',
        error: null
      });
    };

    // 1. Prioridade máxima: Fotografias históricas imutáveis registradas na abertura (Ativo + Benchmark + Manual)
    const visualSnapshots = Array.isArray(meta.visualSnapshots)
      ? meta.visualSnapshots
      : (Array.isArray(trade.visualSnapshots)
        ? trade.visualSnapshots
        : (Array.isArray(opPos?.visualSnapshots) ? opPos.visualSnapshots : []));

    visualSnapshots.forEach((snap, idx) => {
      if (!snap || (!snap.attachmentId && !snap.src && !snap.url)) return;
      const role = String(snap.role || 'asset').toLowerCase();
      const origin = String(snap.origin || (role === 'manual' ? 'manual_upload' : 'auto_chart_capture')).toLowerCase();
      const sym = String(snap.symbol || item.symbol || '').trim().toUpperCase();
      const label = role === 'benchmark'
        ? `Benchmark · ${sym || 'Índice'}`
        : (role === 'manual' || origin === 'manual_upload')
          ? `Manual · ${sym || item.symbol}`
          : `Ativo · ${sym || item.symbol}`;
      const displayTitle = snap.displayTitle
        || (role === 'benchmark'
          ? `BENCHMARK — ${sym || 'ÍNDICE'}`
          : role === 'manual'
            ? `ANEXO MANUAL — ${sym || item.symbol}`
            : `${snap.companyName ? `${String(snap.companyName).toUpperCase()} — ` : ''}${sym || item.symbol}`);
      pushPhoto({
        id: snap.id || `vsnap-${idx}`,
        role,
        origin,
        phase: snap.phase || 'entry',
        label,
        displayTitle,
        name: snap.name || displayTitle,
        date: formatSnapDate(snap),
        timeframe: snap.timeframe || null,
        dataSource: snap.dataSource || null,
        indicators: snap.indicators,
        src: snap.src || snap.url || null,
        attachmentId: snap.attachmentId || null
      });
    });

    const directEntry = trade.entryScreenshot || meta.entryScreenshot || meta.entryPhoto;
    const directPlan = trade.planningScreenshot || meta.planningScreenshot || opPos?.planningScreenshot || meta.screenshot;
    const directExit = trade.exitScreenshot || meta.exitScreenshot || meta.exitPhoto;

    if (directEntry) {
      pushPhoto({ id: 'direct-entry', phase: 'entry', label: 'Entrada', name: `${item.symbol} · Entrada`, date: date(item.openedAt), src: directEntry });
    }
    if (directPlan && directPlan !== directEntry) {
      pushPhoto({ id: 'direct-plan', phase: 'entry', label: directEntry ? 'Planejamento' : 'Entrada / Planejamento', name: `${item.symbol} · Planejamento`, date: date(item.openedAt), src: directPlan });
    }
    if (directExit) {
      pushPhoto({ id: 'direct-exit', phase: 'exit', label: 'Saída', name: `${item.symbol} · Saída`, date: date(item.closedAt), src: directExit });
    }

    const extraList = Array.isArray(trade.screenshots) ? trade.screenshots : (Array.isArray(meta.screenshots) ? meta.screenshots : []);
    extraList.forEach((s, idx) => {
      if (!s) return;
      if (typeof s === 'string') {
        pushPhoto({ id: `extra-${idx}`, phase: 'registro', label: `Registro ${idx + 1}`, name: `${item.symbol} · Registro ${idx + 1}`, src: s });
      } else if (s.url || s.src || s.attachmentId) {
        const phase = String(s.phase || s.type || 'registro').toLowerCase();
        const label = s.label || (phase === 'entry' ? 'Entrada' : phase === 'exit' ? 'Saída' : `Registro ${idx + 1}`);
        pushPhoto({ id: s.id || `extra-${idx}`, phase, label, name: s.name || s.caption || `${item.symbol} · ${label}`, date: s.date || null, src: s.url || s.src || null, attachmentId: s.attachmentId || null });
      }
    });

    // Evidências vinculadas no Diário do Trader (JournalV2Model + /api/journal-attachments/:id/content)
    try {
      const storage = window.healthyTrendWorkspace?.storage;
      const records = window.JournalV2Model?.load ? (window.JournalV2Model.load(storage, []).records || []) : [];
      const openIso = isoDay(item.openedAt);
      const closeIso = isoDay(item.closedAt);
      const symbolUpper = String(item.symbol || '').toUpperCase();
      const targetId = String(item.id || '');
      const futFamilyMatch = symbolUpper.match(/^(WIN|WDO|IND|DOL|BGI|CCM|ICF)(?:FUT|[FGHJKMNQUVXZ]\d{1,2})?$/);
      const futFamily = futFamilyMatch ? futFamilyMatch[1] : null;
      const toMs = (iso) => {
        if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 0;
        const d = new Date(`${iso}T12:00:00Z`);
        return Number.isFinite(d.getTime()) ? d.getTime() : 0;
      };
      const inTradeWindow = (candIso) => {
        const ms = toMs(candIso);
        if (!ms) return false;
        const startMs = toMs(openIso || closeIso) - 2 * 86400000;
        const endMs = toMs(closeIso || openIso) + 7 * 86400000;
        return startMs > 0 && ms >= startMs && ms <= endMs;
      };

      records.forEach(record => {
        const linkedTradeIds = Array.isArray(record.technical?.tradeIds) ? record.technical.tradeIds.map(String) : [];
        const recordLinked = targetId && linkedTradeIds.includes(targetId);
        const evidenceList = Array.isArray(record.evidence) ? record.evidence : [];

        evidenceList.forEach(att => {
          if (!att || !att.id || !String(att.type || '').startsWith('image/')) return;
          const attNameUpper = String(att.name || '').toUpperCase();
          const attTickerUpper = String(att.ticker || '').trim().toUpperCase();
          const attLinkedDirectly = targetId && att.tradeId && String(att.tradeId) === targetId;
          const tickerInName = Boolean(
            symbolUpper && symbolUpper !== '—' && (
              attTickerUpper === symbolUpper ||
              attNameUpper.includes(symbolUpper) ||
              (futFamily && (attTickerUpper.startsWith(futFamily) || new RegExp(`(?:^|[^A-Z0-9])${futFamily}(?:FUT|[FGHJKMNQUVXZ]\\d{1,2})?(?=$|[^A-Z0-9])`).test(attNameUpper)))
            )
          );
          const fileDateMatch = String(att.name || '').match(/(?:^|[^0-9])(20\d{2})[-_](\d{2})[-_](\d{2})(?=$|[^0-9])/);
          const fileDateIso = fileDateMatch ? `${fileDateMatch[1]}-${fileDateMatch[2]}-${fileDateMatch[3]}` : null;
          const matchesWindow = inTradeWindow(record.date) || inTradeWindow(fileDateIso);
          const matchesOpenDay = openIso && (record.date === openIso || fileDateIso === openIso);
          const matchesCloseDay = closeIso && (record.date === closeIso || fileDateIso === closeIso);

          if (attLinkedDirectly || (recordLinked && (tickerInName || att.kind !== 'market')) || (tickerInName && (matchesOpenDay || matchesCloseDay || matchesWindow))) {
            const effDate = fileDateIso || record.date;
            const isExit = /sa[ií]da|exit|close|fechamento/i.test(att.name || '') || Boolean(closeIso && effDate && effDate >= closeIso && (!openIso || effDate !== openIso));
            const phase = isExit ? 'exit' : 'entry';
            const label = isExit ? 'Saída' : 'Entrada';
            pushPhoto({
              id: `journal-${att.id}`,
              phase,
              label,
              name: att.name || `${item.symbol} · ${label}`,
              date: effDate ? new Date(`${effDate}T12:00:00`).toLocaleDateString('pt-BR') : null,
              attachmentId: att.id
            });
          }
        });
      });
    } catch (_) {
      /* Diário opcional quando não hidratado */
    }

    return photos;
  }

  function extractExecutionMetrics(item) {
    const trade = item?.trade || {};
    const events = Array.isArray(trade.events) ? trade.events : [];
    const entryEvent = events.find(e => e && e.type === 'entry');
    const exits = events.filter(e => e && (e.type === 'peeloff' || e.type === 'close'));
    const entryPrice = Number.isFinite(Number(entryEvent?.price ?? trade.execution_price ?? trade.entry_price))
      ? Number(entryEvent?.price ?? trade.execution_price ?? trade.entry_price)
      : null;
    const stopPrice = Number.isFinite(Number(entryEvent?.stop ?? trade.stop_price))
      ? Number(entryEvent?.stop ?? trade.stop_price)
      : null;
    const qty = Number.isFinite(Number(entryEvent?.qty ?? trade.executed_quantity ?? trade.planned_quantity))
      ? Number(entryEvent?.qty ?? trade.executed_quantity ?? trade.planned_quantity)
      : null;

    let exitPrice = null;
    if (exits.length) {
      let totalQty = 0;
      let weightedSum = 0;
      exits.forEach(e => {
        const p = Number(e.price);
        const q = Number(e.qty);
        if (Number.isFinite(p) && Number.isFinite(q) && q > 0) {
          totalQty += q;
          weightedSum += p * q;
        }
      });
      if (totalQty > 0) exitPrice = weightedSum / totalQty;
    }

    return { entryPrice, exitPrice, stopPrice, qty, exitsCount: exits.length };
  }

  function getActiveRankingList() {
    if (Array.isArray(state.workspaceList) && state.workspaceList.length) {
      return state.workspaceList;
    }
    if (state.selectedKind === 'loser') return state.lastRanks.losers || [];
    if (state.selectedKind === 'winner') return state.lastRanks.winners || [];
    return state.lastFiltered || [];
  }

  function getSelectedContext() {
    const list = getActiveRankingList();
    const index = list.findIndex(item => String(item.id) === String(state.selectedId));
    const item = index >= 0 ? list[index] : state.lastFiltered.find(i => String(i.id) === String(state.selectedId));
    return { item, list, index };
  }

  function ensureWorkspaceHost() {
    let host = document.getElementById('tradeAnalysisWorkspaceHost');
    if (!host && document.body) {
      host = document.createElement('div');
      host.id = 'tradeAnalysisWorkspaceHost';
      host.className = 'ta-ws-portal-host';
      document.body.appendChild(host);
    }
    return host;
  }

  function contextFieldHtml(label, value, extraClass = '') {
    const isEmpty = value == null || value === '' || value === 'Não registrado';
    return `<div class="ta-ws-field ${isEmpty ? 'is-empty-val' : ''} ${extraClass}">
      <span>${esc(label)}</span>
      <strong>${isEmpty ? 'Não registrado' : esc(value)}</strong>
    </div>`;
  }

  function renderPhotoStageInner(item) {
    const photos = state.resolvedPhotos || [];
    if (!photos.length) {
      return `<div class="ta-ws-photo-empty" role="status">
        <div class="ta-ws-photo-empty-icon" aria-hidden="true">${ICONS.camera}</div>
        <span class="ta-ws-photo-empty-tag">Sem fotografia registrada</span>
        <h4>Nenhuma fotografia disponível para ${esc(item.symbol)}</h4>
        <p>Esta operação não possui imagem vinculada no planejamento ou no Diário do Trader. Todos os dados operacionais e de execução permanecem disponíveis ao lado.</p>
      </div>`;
    }

    if (state.compareMode && photos.length >= 2) {
      const pair = (() => {
        const assetPhotoIdx = photos.findIndex(p => p.role === 'asset');
        const benchPhotoIdx = photos.findIndex(p => p.role === 'benchmark');
        if (assetPhotoIdx >= 0 && benchPhotoIdx >= 0) {
          return [
            { photo: photos[assetPhotoIdx], idx: assetPhotoIdx },
            { photo: photos[benchPhotoIdx], idx: benchPhotoIdx }
          ];
        }
        return [
          { photo: photos[0], idx: 0 },
          { photo: photos[1], idx: 1 }
        ];
      })();

      return `<div class="ta-ws-compare-grid">
        ${pair.map(({ photo: p, idx }) => {
          const pillTone = p.role === 'benchmark'
            ? 'is-benchmark'
            : (p.role === 'manual' || p.origin === 'manual_upload')
              ? 'is-manual'
              : p.role === 'asset'
                ? 'is-asset'
                : `is-${p.phase}`;
          const headline = p.displayTitle || p.label;
          const metaLine = [p.timeframe, p.date].filter(Boolean).join(' · ') || p.name;
          return `<figure class="ta-ws-compare-pane" data-ta-compare-role="${esc(p.role || p.phase)}">
            <figcaption>
              <div class="ta-ws-compare-pane-id">
                <span class="ta-ws-phase-pill ${esc(pillTone)}">${esc(headline)}</span>
                <small class="ta-ws-compare-pane-meta">${esc(metaLine)}</small>
              </div>
              ${p.status === 'ready' ? `<button type="button" class="ta-ws-compare-expand-btn" data-ta-expand-photo="${idx}" title="Ampliar e aplicar zoom nesta fotografia">${ICONS.zoomIn}<span>Ampliar</span></button>` : ''}
            </figcaption>
            <div class="ta-ws-compare-canvas">
              ${p.status === 'loading'
                ? `<div class="ta-ws-photo-skeleton"><div class="ta-ws-skel-shimmer"></div><span>Carregando ${esc(p.label)}…</span></div>`
                : p.status === 'error'
                  ? `<div class="ta-ws-photo-error"><p>${esc(p.error || 'Falha ao carregar fotografia.')}</p><button type="button" class="ta-ws-retry-btn" data-ta-retry-photo="${idx}">Tentar novamente</button></div>`
                  : `<img src="${esc(p.src)}" alt="${esc(headline)}" draggable="false" data-ta-expand-photo="${idx}" title="Clique para ampliar com zoom" />`}
            </div>
          </figure>`;
        }).join('')}
      </div>`;
    }

    const activeIdx = Math.max(0, Math.min(state.activePhotoIndex, photos.length - 1));
    const photo = photos[activeIdx];

    if (photo.status === 'loading') {
      return `<div class="ta-ws-photo-skeleton" role="status" aria-live="polite">
        <div class="ta-ws-skel-shimmer"></div>
        <div class="ta-ws-skel-caption">Carregando fotografia original da operação…</div>
      </div>`;
    }

    if (photo.status === 'error' || !photo.src) {
      return `<div class="ta-ws-photo-error" role="alert">
        <div class="ta-ws-photo-empty-icon is-error" aria-hidden="true">${ICONS.lossPattern}</div>
        <h4>Não foi possível carregar a fotografia</h4>
        <p>${esc(photo.error || 'O arquivo de imagem não pôde ser recuperado neste momento. Os dados da operação permanecem íntegros ao lado.')}</p>
        <button type="button" class="ta-ws-retry-btn" data-ta-retry-photo="${activeIdx}">${ICONS.refresh} Tentar novamente</button>
      </div>`;
    }

    const zoomStyle = state.fitMode === 'original'
      ? `transform: translate(${state.panX}px, ${state.panY}px) scale(${state.zoom});`
      : `transform: translate(${state.panX}px, ${state.panY}px) scale(${state.zoom});`;

    return `<div class="ta-ws-photo-viewport ${state.zoom > 1 || state.fitMode === 'original' ? 'is-pannable' : ''} ${state.fitMode === 'original' ? 'is-original' : 'is-contain'}" data-ta-pan-stage>
      <img class="ta-ws-photo-img" src="${esc(photo.src)}" alt="${esc(photo.name)}" style="${zoomStyle}" draggable="false" data-ta-photo-img />
    </div>`;
  }

  function workspaceMarkup() {
    if (!state.selectedId) return '';
    const { item, list, index } = getSelectedContext();
    if (!item) return '';

    const isRanking = state.workspaceMode !== 'list';
    const isWinner = isRanking
      ? (state.selectedKind === 'winner' || (state.selectedKind !== 'loser' && item.result >= 0))
      : item.result > 0;
    const isNeutral = !isRanking && item.result === 0;
    const kindLabel = state.workspaceListLabel || (state.selectedKind === 'loser' ? 'Top 10 Perdedores' : 'Top 10 Vencedores');
    const itemTerm = state.workspaceItemTerm || 'Trade';
    const rankNum = index >= 0 ? index + 1 : (state.selectedRank || '—');
    const totalInList = list.length || 1;
    const hasPrev = index > 0;
    const hasNext = index >= 0 && index < list.length - 1;
    const statusPillClass = isNeutral ? 'is-neutral' : (isWinner ? 'is-win' : 'is-loss');
    const statusPillText = isRanking
      ? `${isWinner ? 'Vencedor' : 'Perdedor'} #${rankNum}`
      : (isNeutral ? 'Neutra' : (isWinner ? 'Vencedora' : 'Perdedora'));
    const classificationText = isRanking
      ? `${isWinner ? 'Vencedor' : 'Perdedor'} · #${rankNum} de ${totalInList}`
      : `${isNeutral ? 'Neutra' : (isWinner ? 'Operação Vencedora' : 'Operação Perdedora')} · #${rankNum} de ${totalInList}`;

    const rText = item.r == null ? 'R não registrado' : `${item.r >= 0 ? '+' : ''}${num(item.r, 1)}R`;
    const direction = item.direction === 'short' ? 'Short' : item.direction === 'long' ? 'Long' : null;
    const strategyLabel = item.strategyType === 'VOLATILITY_TRADING' ? 'Volatility Trading' : 'Trend Following';
    const duration = item.durationDays == null ? null : `${Math.max(0, Math.round(item.durationDays))} dia${Math.round(item.durationDays) === 1 ? '' : 's'}`;
    const entryDateStr = date(item.openedAt);
    const exitDateStr = date(item.closedAt);
    const exec = extractExecutionMetrics(item);

    const subtitleParts = [
      item.market || null,
      strategyLabel,
      item.triggerLabel || item.setup || null,
      entryDateStr || null
    ].filter(Boolean);

    const photos = state.resolvedPhotos || [];
    const activeIdx = Math.max(0, Math.min(state.activePhotoIndex, Math.max(0, photos.length - 1)));
    const activePhoto = photos[activeIdx] || null;
    const hasAssetAndBench = photos.some(p => p.role === 'asset') && photos.some(p => p.role === 'benchmark');
    const canZoom = Boolean(activePhoto && activePhoto.status === 'ready' && !state.compareMode);
    const zoomPct = Math.round(state.zoom * 100);
    const activeFooterText = state.compareMode && hasAssetAndBench
      ? 'Ativo operado e benchmark de referência capturados no momento da entrada · Clique em "Ampliar" em qualquer gráfico para aplicar zoom.'
      : (activePhoto
        ? [activePhoto.displayTitle || activePhoto.name, activePhoto.timeframe, activePhoto.date, activePhoto.dataSource].filter(Boolean).join(' · ')
        : 'Dados preservados conforme estavam registrados no momento da operação.');

    return `<div class="ta-ws-backdrop" data-ta-close>
      <section class="ta-ws-modal" role="dialog" aria-modal="true" aria-label="Raio-X de ${esc(item.symbol)}" data-ta-ws-modal>
        <!-- Cabeçalho do Workspace -->
        <header class="ta-ws-header">
          <div class="ta-ws-id-block">
            <div class="ta-ws-eyebrow-row">
              <span class="ta-ws-eyebrow">RAIO-X DA OPERAÇÃO</span>
              <span class="ta-ws-rank-pill ${statusPillClass}">${esc(statusPillText)}</span>
              ${item.grade ? `<span class="ta-grade-chip grade-${esc(String(item.grade).toLowerCase())}">Grade ${esc(item.grade)}</span>` : ''}
            </div>
            <div class="ta-ws-title-row">
              <h2>${esc(item.symbol)}</h2>
              <p class="ta-ws-subtitle">${subtitleParts.map(p => `<span>${esc(p)}</span>`).join('<i aria-hidden="true">·</i>')}</p>
            </div>
          </div>

          <div class="ta-ws-header-right">
            <nav class="ta-ws-nav" aria-label="Navegação entre operações do ranking">
              <button type="button" class="ta-ws-nav-btn" data-ta-nav="prev" ${hasPrev ? '' : 'disabled'} title="Operação anterior (←)">
                ${ICONS.prev}<span>Anterior</span>
              </button>
              <div class="ta-ws-nav-pos">
                <strong>${esc(itemTerm)} ${rankNum} de ${totalInList}</strong>
                <small>${esc(kindLabel)} · ${esc(item.symbol)}</small>
              </div>
              <button type="button" class="ta-ws-nav-btn" data-ta-nav="next" ${hasNext ? '' : 'disabled'} title="Próxima operação (→)">
                <span>Próximo</span>${ICONS.next}
              </button>
            </nav>

            <div class="ta-ws-result-hero ${item.result >= 0 ? 'is-pos' : 'is-neg'}">
              <small>Resultado Financeiro</small>
              <div class="ta-ws-result-nums">
                <strong>${money(item.result)}</strong>
                <span class="ta-ws-result-r ${item.r == null ? 'is-muted' : ''}">${rText}</span>
              </div>
            </div>

            <button type="button" class="ta-ws-close-btn" data-ta-close aria-label="Fechar Raio-X (Esc)" title="Fechar (Esc)">${ICONS.close}</button>
          </div>
        </header>

        <!-- Área Principal: Fotografia (Esquerda) + Contexto Operacional em 4 Grupos (Direita) -->
        <div class="ta-ws-body">
          <section class="ta-ws-media-pane" aria-label="Fotografia da operação">
            <div class="ta-ws-media-toolbar">
              <div class="ta-ws-media-tabs">
                <span class="ta-ws-pane-label">Fotografia da Operação</span>
                ${photos.length > 1 ? `
                  <div class="ta-ws-photo-switcher" role="tablist" aria-label="Alternar fotografia">
                    ${photos.map((p, idx) => `
                      <button type="button" role="tab" class="ta-ws-photo-tab ${!state.compareMode && activeIdx === idx ? 'active' : ''}" data-ta-photo-idx="${idx}" aria-selected="${!state.compareMode && activeIdx === idx}">
                        ${esc(p.label)}
                      </button>
                    `).join('')}
                    <button type="button" class="ta-ws-photo-tab is-compare ${state.compareMode ? 'active' : ''}" data-ta-photo-compare="toggle" title="${hasAssetAndBench ? 'Visualizar ativo e benchmark lado a lado' : 'Comparar fotografias lado a lado'}">
                      ${ICONS.compare}<span>${hasAssetAndBench ? 'Lado a lado' : 'Comparar'}</span>
                    </button>
                  </div>
                ` : (activePhoto ? `<span class="ta-ws-phase-pill is-${esc(activePhoto.phase)}">${esc(activePhoto.label)}</span>` : '')}
              </div>

              <div class="ta-ws-zoom-controls">
                <button type="button" class="ta-ws-tool-btn" data-ta-zoom="out" ${canZoom && state.zoom > 0.5 ? '' : 'disabled'} aria-label="Diminuir zoom" title="Diminuir zoom">${ICONS.zoomOut}</button>
                <span class="ta-ws-zoom-readout">${canZoom ? `${zoomPct}%` : '—'}</span>
                <button type="button" class="ta-ws-tool-btn" data-ta-zoom="in" ${canZoom && state.zoom < 3.5 ? '' : 'disabled'} aria-label="Aumentar zoom" title="Aumentar zoom">${ICONS.zoomIn}</button>
                <button type="button" class="ta-ws-tool-btn ${state.fitMode === 'contain' && state.zoom === 1 ? 'is-active' : ''}" data-ta-zoom="fit" ${canZoom ? '' : 'disabled'} title="Ajustar à tela">${ICONS.fit}<span>Ajustar</span></button>
                <button type="button" class="ta-ws-tool-btn ${state.fitMode === 'original' ? 'is-active' : ''}" data-ta-zoom="original" ${canZoom ? '' : 'disabled'} title="Tamanho original (1:1)">1:1</button>
              </div>
            </div>

            <div class="ta-ws-photo-stage" data-ta-photo-stage>
              ${renderPhotoStageInner(item)}
            </div>

            <div class="ta-ws-media-footer">
              <span>${esc(activeFooterText)}</span>
              ${canZoom ? '<small>Duplo clique para ampliar · Arraste para navegar com zoom</small>' : ''}
            </div>
          </section>

          <aside class="ta-ws-context-pane" aria-label="Contexto operacional da operação">
            <!-- Grupo A: Contexto de Mercado -->
            <section class="ta-ws-group">
              <header class="ta-ws-group-head">
                <span class="ta-ws-group-ico is-gold" aria-hidden="true">${ICONS.marketCtx}</span>
                <h3>Contexto de Mercado</h3>
              </header>
              <div class="ta-ws-group-grid">
                ${contextFieldHtml('Grade', item.grade ? `${item.grade}${item.score != null ? ` (${num(item.score, 0)} pts)` : ''}` : null, item.grade ? 'is-accent' : '')}
                ${contextFieldHtml('Força Relativa', item.relativeStrength)}
                ${contextFieldHtml('Contexto Diário', item.assetContext)}
                ${contextFieldHtml('Ciclo de Mercado', item.marketContext)}
                ${contextFieldHtml('Mercado', item.market)}
              </div>
            </section>

            <!-- Grupo B: Características Técnicas -->
            <section class="ta-ws-group">
              <header class="ta-ws-group-head">
                <span class="ta-ws-group-ico is-blue" aria-hidden="true">${ICONS.techCtx}</span>
                <h3>Características Técnicas</h3>
              </header>
              <div class="ta-ws-group-grid">
                ${contextFieldHtml('Gatilho de Entrada', item.triggerLabel || item.setup)}
                ${contextFieldHtml('Estratégia', strategyLabel)}
                ${contextFieldHtml('Direção', direction)}
                ${contextFieldHtml('ATR%', item.atrPct == null ? null : `${num(item.atrPct, 2)}%`)}
                ${contextFieldHtml('Qualidade do Gatilho', item.triggerQuality)}
                ${contextFieldHtml('Fundamentos', item.fundamentals)}
              </div>
            </section>

            <!-- Grupo C: Execução -->
            <section class="ta-ws-group">
              <header class="ta-ws-group-head">
                <span class="ta-ws-group-ico is-slate" aria-hidden="true">${ICONS.execCtx}</span>
                <h3>Execução</h3>
              </header>
              <div class="ta-ws-group-grid">
                ${contextFieldHtml('Data de Entrada', entryDateStr)}
                ${contextFieldHtml('Data de Saída', exitDateStr)}
                ${contextFieldHtml('Duração', duration)}
                ${contextFieldHtml('Preço de Entrada', exec.entryPrice != null && exec.entryPrice > 0 ? priceFmt(exec.entryPrice) : null)}
                ${contextFieldHtml('Preço de Saída', exec.exitPrice != null && exec.exitPrice > 0 ? priceFmt(exec.exitPrice) : null)}
                ${contextFieldHtml('Stop Inicial', exec.stopPrice != null && exec.stopPrice > 0 ? priceFmt(exec.stopPrice) : null)}
                ${contextFieldHtml('Quantidade', exec.qty != null && exec.qty > 0 ? String(exec.qty) : null)}
              </div>
            </section>

            <!-- Grupo D: Resultado -->
            <section class="ta-ws-group">
              <header class="ta-ws-group-head">
                <span class="ta-ws-group-ico ${item.result >= 0 ? 'is-emerald' : 'is-red'}" aria-hidden="true">${ICONS.resultCtx}</span>
                <h3>Resultado</h3>
              </header>
              <div class="ta-ws-group-grid">
                ${contextFieldHtml('Resultado Financeiro', money(item.result), item.result >= 0 ? 'is-pos' : 'is-neg')}
                ${contextFieldHtml('Resultado em R', item.r == null ? null : rText, item.r == null ? '' : (item.r >= 0 ? 'is-pos' : 'is-neg'))}
                ${contextFieldHtml('Risco Inicial (1R)', item.initialRisk > 0 ? money(item.initialRisk) : null)}
                ${contextFieldHtml('Classificação', classificationText)}
              </div>
            </section>

            <footer class="ta-ws-context-footer">
              <button type="button" class="ta-ws-original-btn" data-ta-original="${esc(item.id)}">
                <span>Abrir trade original</span>
                <span aria-hidden="true">→</span>
              </button>
            </footer>
          </aside>
        </div>
      </section>
    </div>`;
  }

  async function hydrateWorkspacePhotos(item, retryIndex = null) {
    const token = ++state.photoRequestToken;
    const photos = state.resolvedPhotos || [];
    const indices = retryIndex != null ? [retryIndex] : photos.map((_, i) => i);

    for (const idx of indices) {
      const photo = photos[idx];
      if (!photo || !photo.attachmentId || (photo.status === 'ready' && photo.src)) continue;
      photo.status = 'loading';
      photo.error = null;
      updateWorkspaceOnly();

      try {
        if (!window.healthyTrendApi?.requestBlob) {
          throw new Error('Sessão não autenticada para carregar anexos privados.');
        }
        const blob = await window.healthyTrendApi.requestBlob(`/api/journal-attachments/${encodeURIComponent(photo.attachmentId)}/content`);
        if (token !== state.photoRequestToken) return;
        const objectUrl = URL.createObjectURL(blob);
        state.objectUrls.push(objectUrl);
        photo.src = objectUrl;
        photo.status = 'ready';
      } catch (err) {
        if (token !== state.photoRequestToken) return;
        photo.status = 'error';
        photo.error = err?.message || 'Não foi possível recuperar a imagem registrada.';
      }
      updateWorkspaceOnly();
    }
  }

  function openWorkspaceSession({ items = [], selectedId, rank = null, kind = null, listLabel = '', itemTerm = 'Trade', mode = 'ranking' } = {}) {
    const normalizedList = Array.isArray(items)
      ? items.map(entry => {
          if (!entry) return null;
          if (entry.symbol && Object.prototype.hasOwnProperty.call(entry, 'result') && entry.trade) return entry;
          return model.analyzeTrade(entry);
        }).filter(Boolean)
      : [];

    const wasOpen = Boolean(state.selectedId);
    if (!wasOpen) {
      state.savedScrollY = window.scrollY;
      document.body.style.overflow = 'hidden';
    }
    revokeWorkspaceUrls();
    state.workspaceMode = mode === 'list' ? 'list' : 'ranking';
    state.workspaceList = normalizedList;
    state.workspaceListLabel = listLabel || (kind === 'loser' ? 'Top 10 Perdedores' : 'Top 10 Vencedores');
    state.workspaceItemTerm = itemTerm || (mode === 'list' ? 'Operação' : 'Trade');
    state.selectedId = selectedId;
    state.selectedRank = Number(rank) || null;
    state.selectedKind = kind;
    state.activePhotoIndex = 0;
    state.compareMode = false;
    state.zoom = 1;
    state.fitMode = 'contain';
    state.panX = 0;
    state.panY = 0;

    const { item } = getSelectedContext();
    if (!item) {
      closeWorkspace();
      return;
    }
    state.resolvedPhotos = collectTradePhotos(item);
    const hasAssetAndBenchPair = state.resolvedPhotos.some(p => p.role === 'asset')
      && state.resolvedPhotos.some(p => p.role === 'benchmark');
    state.compareMode = hasAssetAndBenchPair;
    updateWorkspaceOnly();
    hydrateWorkspacePhotos(item);
    window.requestAnimationFrame(() => {
      const host = ensureWorkspaceHost();
      host?.querySelector('.ta-ws-close-btn')?.focus();
    });
  }

  function openWorkspaceFor(tradeId, rank, kind) {
    const resolvedKind = kind || state.selectedKind || 'winner';
    const list = resolvedKind === 'loser'
      ? (state.lastRanks.losers || [])
      : (state.lastRanks.winners || []);
    openWorkspaceSession({
      items: list,
      selectedId: tradeId,
      rank,
      kind: resolvedKind,
      listLabel: resolvedKind === 'loser' ? 'Top 10 Perdedores' : 'Top 10 Vencedores',
      itemTerm: 'Trade',
      mode: 'ranking'
    });
  }

  function closeWorkspace() {
    if (!state.selectedId) return;
    state.photoRequestToken += 1;
    revokeWorkspaceUrls();
    state.selectedId = null;
    state.selectedRank = null;
    state.selectedKind = null;
    state.workspaceList = [];
    state.workspaceListLabel = '';
    state.resolvedPhotos = [];
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    document.body.style.overflow = '';
    updateWorkspaceOnly();
    if (state.savedScrollY != null) {
      const y = state.savedScrollY;
      state.savedScrollY = null;
      window.scrollTo({ top: y, behavior: 'instant' });
    }
  }

  function navigateWorkspace(step) {
    const { list, index } = getSelectedContext();
    if (index < 0) return;
    const nextIdx = index + step;
    if (nextIdx < 0 || nextIdx >= list.length) return;
    const target = list[nextIdx];
    openWorkspaceSession({
      items: list,
      selectedId: target.id,
      rank: nextIdx + 1,
      kind: state.selectedKind,
      listLabel: state.workspaceListLabel,
      itemTerm: state.workspaceItemTerm,
      mode: state.workspaceMode
    });
  }

  function bindWorkspaceEvents(host) {
    if (!host) return;

    const backdrop = host.querySelector('.ta-ws-backdrop');
    backdrop?.addEventListener('click', event => {
      if (event.target === backdrop) closeWorkspace();
    });

    host.querySelector('.ta-ws-modal')?.addEventListener('click', event => {
      event.stopPropagation();
    });

    host.querySelectorAll('button[data-ta-close]').forEach(btn => {
      btn.addEventListener('click', closeWorkspace);
    });

    host.querySelectorAll('[data-ta-nav]').forEach(btn => {
      btn.addEventListener('click', () => {
        navigateWorkspace(btn.dataset.taNav === 'prev' ? -1 : 1);
      });
    });

    host.querySelectorAll('[data-ta-photo-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.compareMode = false;
        state.activePhotoIndex = Number(btn.dataset.taPhotoIdx) || 0;
        state.zoom = 1;
        state.fitMode = 'contain';
        state.panX = 0;
        state.panY = 0;
        updateWorkspaceOnly();
      });
    });

    host.querySelector('[data-ta-photo-compare]')?.addEventListener('click', () => {
      state.compareMode = !state.compareMode;
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
      updateWorkspaceOnly();
    });

    host.querySelectorAll('[data-ta-expand-photo]').forEach(el => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.taExpandPhoto);
        if (!Number.isFinite(idx)) return;
        state.compareMode = false;
        state.activePhotoIndex = idx;
        state.zoom = 1;
        state.fitMode = 'contain';
        state.panX = 0;
        state.panY = 0;
        updateWorkspaceOnly();
      });
    });

    host.querySelectorAll('[data-ta-zoom]').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.taZoom;
        if (action === 'in') {
          state.zoom = Math.min(3.5, Math.round((state.zoom + 0.35) * 100) / 100);
        } else if (action === 'out') {
          state.zoom = Math.max(0.5, Math.round((state.zoom - 0.35) * 100) / 100);
          if (state.zoom <= 1) { state.panX = 0; state.panY = 0; }
        } else if (action === 'fit') {
          state.fitMode = 'contain';
          state.zoom = 1;
          state.panX = 0;
          state.panY = 0;
        } else if (action === 'original') {
          state.fitMode = 'original';
          state.zoom = 1;
          state.panX = 0;
          state.panY = 0;
        }
        updateWorkspaceOnly();
      });
    });

    host.querySelectorAll('[data-ta-retry-photo]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.taRetryPhoto);
        const { item } = getSelectedContext();
        hydrateWorkspacePhotos(item, Number.isFinite(idx) ? idx : null);
      });
    });

    // Interação de pan (arraste) e duplo clique na imagem ampliada
    const panStage = host.querySelector('[data-ta-pan-stage]');
    if (panStage) {
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let baseX = 0;
      let baseY = 0;

      panStage.addEventListener('dblclick', () => {
        if (state.zoom > 1 || state.fitMode === 'original') {
          state.fitMode = 'contain';
          state.zoom = 1;
          state.panX = 0;
          state.panY = 0;
        } else {
          state.zoom = 2;
        }
        updateWorkspaceOnly();
      });

      panStage.addEventListener('pointerdown', (e) => {
        if (state.zoom <= 1 && state.fitMode !== 'original') return;
        dragging = true;
        startX = e.clientX;
        startY = e.clientY;
        baseX = state.panX;
        baseY = state.panY;
        panStage.classList.add('is-dragging');
        panStage.setPointerCapture?.(e.pointerId);
      });

      panStage.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        state.panX = baseX + (e.clientX - startX);
        state.panY = baseY + (e.clientY - startY);
        const img = panStage.querySelector('[data-ta-photo-img]');
        if (img) img.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
      });

      const stopDrag = () => {
        dragging = false;
        panStage.classList.remove('is-dragging');
      };
      panStage.addEventListener('pointerup', stopDrag);
      panStage.addEventListener('pointercancel', stopDrag);
    }

    // Erro de decodificação de imagem direta
    host.querySelectorAll('.ta-ws-photo-img').forEach(img => {
      img.addEventListener('error', () => {
        const activePhoto = state.resolvedPhotos[state.activePhotoIndex];
        if (activePhoto && activePhoto.status !== 'error') {
          activePhoto.status = 'error';
          activePhoto.error = 'A imagem não pôde ser exibida pelo navegador.';
          updateWorkspaceOnly();
        }
      });
    });

    host.querySelector('[data-ta-original]')?.addEventListener('click', event => {
      const id = event.currentTarget.dataset.taOriginal;
      closeWorkspace();
      if (typeof window.openPosition === 'function') window.openPosition(id);
    });
  }

  function updateWorkspaceOnly() {
    const host = ensureWorkspaceHost();
    if (!host) return;
    host.innerHTML = workspaceMarkup();
    bindWorkspaceEvents(host);
  }

  function render() {
    const root = document.getElementById('tradeanatomy');
    if (!root) return;
    const source = trades();
    const choices = model.filtersFor(source);
    if (!state.year && choices.years.length) state.year = String(choices.years[0]);
    const filtered = model.filterTrades(source, state);
    const metrics = model.metrics(filtered);
    const ranks = model.ranking(filtered);
    const comparison = model.compare(ranks.winners, ranks.losers);
    state.lastFiltered = filtered;
    state.lastRanks = ranks;

    const selected = filtered.find(item => String(item.id) === String(state.selectedId));
    if (state.selectedId && !selected) {
      state.selectedId = null;
      state.selectedRank = null;
      state.selectedKind = null;
      document.body.style.overflow = '';
    }

    const hasFiltered = metrics.total > 0;
    const hasDnaData = ranks.winners.length > 0 || ranks.losers.length > 0;
    const grossSum = (metrics.grossProfit || 0) + (metrics.grossLoss || 0);
    const grossWinShare = grossSum > 0 ? (metrics.grossProfit / grossSum) * 100 : 0;
    const netTone = !hasFiltered ? 'is-muted' : (metrics.net >= 0 ? 'positive' : 'negative');
    const pfDisplay = metrics.profitFactor == null ? '—' : metrics.profitFactor === Infinity ? '∞' : num(metrics.profitFactor, 2);
    const pfTone = metrics.profitFactor == null ? 'is-muted' : (metrics.profitFactor >= 1.5 ? 'positive' : metrics.profitFactor < 1 ? 'negative' : '');
    const sliceStatusLabel = !hasFiltered
      ? 'Sem operações no recorte'
      : (metrics.total < 10 ? 'Dados em consolidação' : 'Análise disponível');

    const dnaBodyHtml = hasDnaData
      ? `<div class="ta-dna-list">${comparison.map(dnaRow).join('')}</div>`
      : emptyStateBox({
          status: 'Aguardando operações',
          title: 'DNA comparativo aguardando trades encerrados',
          description: 'Assim que houver vencedores ou perdedores neste recorte, cada característica registrada na entrada será comparada lado a lado com frequências e denominadores reais.',
          meta: [
            { label: 'Vencedores', value: '0 trades' },
            { label: 'Perdedores', value: '0 trades' }
          ]
        });

    root.innerHTML = `<main class="ta-page">
      <header class="ta-hero">
        <div class="ta-title">
          <span class="ta-logo" aria-hidden="true">${ICONS.anatomy}</span>
          <div>
            <div class="ta-eyebrow">DADOS &amp; PERFORMANCE · INTELIGÊNCIA OPERACIONAL</div>
            <h1>Anatomia dos <em>Trades</em></h1>
            <h2>Os 10 que mais construíram — e os 10 que mais custaram.</h2>
          </div>
        </div>
        <div class="ta-hero-right">
          <span class="ta-slice-status-pill ${!hasFiltered ? 'is-empty' : (metrics.total < 10 ? 'is-forming' : 'is-ready')}">
            <i aria-hidden="true"></i>${sliceStatusLabel} · <strong>${metrics.total} ${metrics.total === 1 ? 'trade' : 'trades'}</strong>
          </span>
          <p>Investigue os fatores associados aos seus melhores resultados e maiores prejuízos para reconhecer padrões reais do seu método.</p>
        </div>
      </header>

      <section class="ta-filterbar" aria-label="Filtros do período">
        <label><span>Estratégia</span><select data-ta-filter="strategy"><option value="">Todas</option><option value="TREND_FOLLOWING" ${state.strategy==='TREND_FOLLOWING'?'selected':''}>Trend Following</option><option value="VOLATILITY_TRADING" ${state.strategy==='VOLATILITY_TRADING'?'selected':''}>Volatility Trading</option></select></label>
        <label><span>Ano</span><select data-ta-filter="year">${selectOptions(choices.years, state.year, 'Todos')}</select></label>
        <label><span>Mês</span><select data-ta-filter="month"><option value="">Todos</option>${['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'].map((label,index)=>`<option value="${index+1}" ${String(state.month)===String(index+1)?'selected':''}>${label}</option>`).join('')}</select></label>
        <label><span>Mercado</span><select data-ta-filter="market">${selectOptions(choices.markets, state.market, 'Todos')}</select></label>
        <label><span>Direção</span><select data-ta-filter="direction"><option value="">Todas</option><option value="long" ${state.direction==='long'?'selected':''}>Long</option><option value="short" ${state.direction==='short'?'selected':''}>Short</option></select></label>
        <label><span>Gatilho de Entrada</span><select data-ta-filter="setupTrigger">${triggerOptions(state.setupTrigger)}</select></label>
        <button type="button" class="ta-refresh" data-ta-refresh><span aria-hidden="true">${ICONS.refresh}</span>Atualizar</button>
      </section>

      <section class="ta-summary" aria-label="Resumo financeiro do recorte">
        <div class="ta-summary-primary">
          <small>RESULTADO LÍQUIDO</small>
          <strong class="${netTone}">${hasFiltered ? money(metrics.net) : '—'}</strong>
          <div class="ta-summary-gross-line">
            <span class="is-pos">${money(metrics.grossProfit)} ganhos</span>
            <span class="ta-dot-sep" aria-hidden="true">·</span>
            <span class="is-neg">${money(-metrics.grossLoss)} perdas</span>
          </div>
          <div class="ta-summary-split-track ${hasFiltered ? '' : 'is-empty'}" aria-hidden="true">
            <div class="ta-summary-split-win" style="width:${grossWinShare.toFixed(1)}%"></div>
          </div>
        </div>
        <div class="ta-summary-secondary">
          ${summaryMetric('Trades', metrics.total, '', `${metrics.wins.length} ganho${metrics.wins.length === 1 ? '' : 's'} · ${metrics.losses.length} perda${metrics.losses.length === 1 ? '' : 's'}`)}
          ${summaryMetric('Profit Factor', pfDisplay, pfTone, 'Lucro bruto ÷ Perda bruta')}
          ${summaryMetric('Taxa de Acerto', hasFiltered ? `${num(metrics.winRate, 1)}%` : '—', hasFiltered ? '' : 'is-muted', hasFiltered ? `${metrics.wins.length} de ${metrics.total} operações` : 'Sem operações')}
        </div>
      </section>

      ${rankingSection('winner', ranks.winners, metrics.grossProfit, metrics.total)}
      ${rankingSection('loser', ranks.losers, metrics.grossLoss, metrics.total)}
      ${triggersPerformanceSection(filtered)}

      <section class="ta-dna">
        <header class="ta-section-head">
          <div class="ta-section-title-col">
            <div class="ta-section-question"><span class="ta-q-ico" aria-hidden="true">${ICONS.dna}</span>O QUE ELES TINHAM EM COMUM?</div>
            <h2>DNA DOS VENCEDORES × PERDEDORES</h2>
            <p>Comparação descritiva dos fatores registrados na entrada. Frequência elevada em amostras pequenas não comprova causalidade.</p>
          </div>
          <div class="ta-dna-legend">
            <span class="ta-dna-legend-pill is-win"><i></i>Vencedores (${ranks.winners.length})</span>
            <span class="ta-dna-legend-pill is-loss"><i></i>Perdedores (${ranks.losers.length})</span>
          </div>
        </header>
        ${dnaBodyHtml}
      </section>

      <section class="ta-insights">
        <header class="ta-section-head">
          <div class="ta-section-title-col">
            <div class="ta-section-question"><span class="ta-q-ico" aria-hidden="true">${ICONS.insight}</span>O QUE POSSO APRENDER?</div>
            <h2>Conclusões deste recorte</h2>
            <p>Síntese descritiva das características mais frequentes nos grupos analisados (associação observada, não garantia futura).</p>
          </div>
        </header>
        <div class="ta-insight-grid">
          <article class="win">
            <div class="ta-insight-head">
              <div class="ta-insight-icon" aria-hidden="true">${ICONS.dna}</div>
              <div>
                <h3>DNA dos seus melhores trades</h3>
                <p>Características mais frequentes entre os vencedores deste recorte.</p>
              </div>
            </div>
            <div class="ta-tags">${patternItems(comparison, 'winners')}</div>
          </article>
          <article class="loss">
            <div class="ta-insight-head">
              <div class="ta-insight-icon" aria-hidden="true">${ICONS.lossPattern}</div>
              <div>
                <h3>Padrões dos seus maiores prejuízos</h3>
                <p>Características mais frequentes entre os perdedores deste recorte.</p>
              </div>
            </div>
            <div class="ta-tags">${patternItems(comparison, 'losers')}</div>
          </article>
        </div>
      </section>
      <div class="ta-drawer-host"></div>
    </main>`;
    bind(root);
    if (state.selectedId) updateWorkspaceOnly();
  }

  function bind(root) {
    root.querySelectorAll('[data-ta-filter]').forEach(control => control.addEventListener('change', () => {
      state[control.dataset.taFilter] = control.value;
      state.selectedId = null;
      state.selectedRank = null;
      state.selectedKind = null;
      document.body.style.overflow = '';
      render();
    }));
    root.querySelector('[data-ta-refresh]')?.addEventListener('click', async () => {
      if (typeof syncOperationalFromDatabase === 'function') await syncOperationalFromDatabase();
      else render();
    });
    root.querySelectorAll('[data-ta-detail]').forEach(card => {
      const open = event => {
        if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        openWorkspaceFor(card.dataset.taDetail, Number(card.dataset.taRank), card.dataset.taKind);
      };
      card.addEventListener('click', open);
      card.addEventListener('keydown', open);
    });
    bindWorkspaceEvents(root.querySelector('.ta-drawer-host'));
  }

  // Suporte global a ESC e setas ←/→ enquanto o Trade Analysis Workspace está aberto
  document.addEventListener('keydown', event => {
    if (!state.selectedId) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (state.zoom > 1 || state.fitMode === 'original') {
        state.fitMode = 'contain';
        state.zoom = 1;
        state.panX = 0;
        state.panY = 0;
        updateWorkspaceOnly();
      } else {
        closeWorkspace();
      }
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      navigateWorkspace(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      navigateWorkspace(1);
    }
  });

  const sharedWorkspaceApi = {
    open: openWorkspaceFor,
    openFromList: openWorkspaceSession,
    close: closeWorkspace,
    navigate: navigateWorkspace,
    getState: () => {
      const { list, index } = getSelectedContext();
      return {
        selectedId: state.selectedId,
        selectedRank: index >= 0 ? index + 1 : state.selectedRank,
        selectedKind: state.selectedKind,
        mode: state.workspaceMode,
        listLabel: state.workspaceListLabel,
        total: list.length,
        zoom: state.zoom,
        compareMode: state.compareMode,
        photosCount: state.resolvedPhotos.length
      };
    }
  };

  window.renderTradeAnatomy = render;
  window.TradeAnalysisWorkspace = sharedWorkspaceApi;
  window.TradeAnatomyWorkspace = sharedWorkspaceApi;
  window.addEventListener('healthyTrend:tradesUpdated', render);
  window.addEventListener('healthyTrend:strategyChanged', (e) => {
    if (e.detail?.strategy) {
      state.strategy = e.detail.strategy === 'volatility_trading' ? 'VOLATILITY_TRADING' : 'TREND_FOLLOWING';
      render();
    }
  });
  const previousGo = window.go;
  if (typeof previousGo === 'function') window.go = function (id) { previousGo(id); if (id === 'tradeanatomy') window.requestAnimationFrame(render); };
})();
