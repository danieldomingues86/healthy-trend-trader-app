/**
 * HEALTHY TREND TRADER — INTELIGÊNCIA DE FUTUROS (INDEPENDENT SCREEN)
 *
 * Consome o mesmo catálogo (FuturesContractsModel) e motor de avaliação
 * (FuturesIntelligenceModel) utilizados pelo Novo Trade.
 */
(function (root) {
  'use strict';

  const state = {
    selectedClass: 'ALL',
    selectedPrefix: 'CCM',
    showEditor: false,
    showNewsEditor: false,
    showPolicy: false,
    openSections: {
      fundamentals: false,
      reading: false,
      history: false,
      structure: false
    },
    serverDataByPrefix: {}
  };

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const numBR = (v, d = 2) => Number.isFinite(Number(v)) ? Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
  const moneyBR = v => Number.isFinite(Number(v)) ? Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';

  const ICONS = {
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
    cattle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9c0-3 2-5 4-5"/><path d="M20 9c0-3-2-5-4-5"/><rect x="5" y="8" width="14" height="11" rx="4"/><path d="M9 13h.01M15 13h.01"/><path d="M9 16.5c1 .8 5 .8 6 0"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-7"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    medal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5"/><path d="M8.5 13.5 7 22l5-2.5L17 22l-1.5-8.5"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/></svg>',
    news: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8M18 18h-8M10 6h8v4h-8V6Z"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>',
    coins: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="9" r="6"/><path d="M15.47 11.12a6 6 0 1 1-4.35 4.35"/></svg>',
    bars: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V10M18 20V4M6 20v-4"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 0 0 18M12 3a14 14 0 0 1 0 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>'
  };

  function getFactorIcon(key) {
    if (key === 'weather') return ICONS.cloud;
    if (key === 'seasonality' || key === 'cropCycle') return ICONS.calendar;
    if (key === 'exports' || key === 'fxFlow' || key === 'globalMacro') return ICONS.globe;
    if (key === 'stocks' || key === 'supply') return ICONS.layers;
    if (key === 'feedCost' || key === 'monetaryPolicy' || key === 'inflation') return ICONS.coins;
    return ICONS.bars;
  }

  function formatDateTime(iso) {
    if (!iso) return 'Não informado';
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return String(iso);
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function formatDateShort(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return String(iso).slice(0, 10);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' });
  }

  function getEvaluationForPrefix(prefix) {
    const Fcm = root.FuturesContractsModel;
    const Fim = root.FuturesIntelligenceModel;
    if (!Fcm || !Fim) return null;

    const spec = Fcm.resolveContractSpec(prefix || state.selectedPrefix || 'CCM');
    const serverEntry = state.serverDataByPrefix[spec.prefix];
    const localDataset = Fim.getContractDataset(spec.prefix);
    const localHistory = Fim.getEvaluationHistory(spec.prefix);

    const dataset = localDataset || serverEntry?.dataset || null;
    const history = localHistory.length > 0 ? localHistory : (serverEntry?.history || []);
    const policy = Fim.getFundamentalRiskPolicy();

    return Fim.evaluateContractFundamentals({
      ticker: spec.ticker,
      contractPrefix: spec.prefix,
      observations: dataset?.observations || [],
      news: dataset?.news || [],
      history,
      updatedAt: dataset?.updatedAt || null,
      policy
    });
  }

  async function syncFromBackend(prefix) {
    try {
      const apiBase = root.MARKET_DATA_API_URL || 'http://localhost:8787/api';
      const res = await fetch(`${apiBase}/futures-intelligence?contract=${encodeURIComponent(prefix)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.contractSpec?.prefix) {
        state.serverDataByPrefix[data.contractSpec.prefix] = data;
        renderFuturesIntelligencePage();
      }
    } catch (_) {}
  }

  function renderPillarSparkSvg(points, tone = 'neutral', uid = 'fp') {
    const colorMap = {
      good: '#22c55e',
      warn: '#eab308',
      bad: '#ef4444',
      neutral: '#94a3b8'
    };
    const stroke = colorMap[tone] || '#94a3b8';
    const W = 160;
    const H = 56;
    const gradId = `fiSpark_${uid}`;

    const vals = Array.isArray(points)
      ? points.map(Number).filter(Number.isFinite)
      : [];

    let lineD = '';
    if (vals.length >= 2) {
      const minV = Math.min(...vals);
      const maxV = Math.max(...vals);
      const range = Math.max(maxV - minV, 5);
      const stepX = (W - 8) / (vals.length - 1);
      lineD = vals.map((v, i) => {
        const x = 4 + i * stepX;
        const y = 8 + (1 - (v - minV) / range) * (H - 18);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
    } else if (tone === 'good') {
      lineD = 'M4,46 C32,42 46,32 72,30 C98,28 118,18 156,10';
    } else if (tone === 'bad') {
      lineD = 'M4,12 C34,18 52,26 78,28 C104,30 124,40 156,46';
    } else {
      lineD = 'M4,34 C34,26 56,36 82,28 C108,22 132,32 156,26';
    }
    const areaD = `${lineD} L${W - 4},${H} L4,${H} Z`;

    return `
      <svg class="fi-v2-spark-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${stroke}" stop-opacity="0.24" />
            <stop offset="100%" stop-color="${stroke}" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        <path d="${areaD}" fill="url(#${gradId})" />
        <path d="${lineD}" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>`;
  }

  function renderDiagnosisIconSvg(tone) {
    if (tone === 'good') {
      return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>';
    }
    if (tone === 'bad') {
      return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>';
    }
    return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="8" y1="12" x2="16" y2="12"/></svg>';
  }

  function getNewsSummaryPillar(evaluation) {
    const list = Array.isArray(evaluation.news) ? evaluation.news : [];
    if (list.length === 0) {
      return {
        tone: 'warn',
        label: 'Neutro',
        summary: 'Sem notícias relevantes registradas no momento para alterar o cenário.'
      };
    }
    const fav = list.filter(n => n.impact === 'FAVORAVEL').length;
    const neg = list.filter(n => n.impact === 'DESFAVORAVEL').length;
    if (fav > neg) {
      return {
        tone: 'good',
        label: 'Favorável',
        summary: `${list.length} registro(s): predominância de impacto favorável (${fav}×${neg}).`
      };
    }
    if (neg > fav) {
      return {
        tone: 'bad',
        label: 'Desfavorável',
        summary: `${list.length} registro(s): predominância de impacto negativo (${neg}×${fav}).`
      };
    }
    return {
      tone: 'warn',
      label: 'Neutro',
      summary: `${list.length} registro(s) auditável(is) com balanço neutro no cenário.`
    };
  }

  function renderGaugeSvg(score, tone) {
    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    const hasScore = Number.isFinite(Number(score)) && score !== null;
    const pct = hasScore ? Math.max(0, Math.min(100, Number(score))) / 100 : 0;
    const dashOffset = circumference * (1 - pct);
    const strokeColor = !hasScore
      ? '#cfdcd3'
      : (tone === 'good' ? '#1f8a5b' : (tone === 'warn' ? '#c99738' : (tone === 'bad' ? '#c95f55' : '#6c8778')));

    return `
      <div class="fi-gauge-wrap ${hasScore ? '' : 'is-empty'}">
        <svg width="124" height="124" viewBox="0 0 124 124" aria-hidden="true">
          <circle cx="62" cy="62" r="${radius}" fill="none" stroke="#e5ede7" stroke-width="11" />
          <circle cx="62" cy="62" r="37" fill="none" stroke="#edf2ee" stroke-width="1" stroke-dasharray="3 3" />
          <circle cx="62" cy="62" r="${radius}" fill="none" stroke="${strokeColor}" stroke-width="11"
            stroke-linecap="round"
            stroke-dasharray="${circumference.toFixed(1)}"
            stroke-dashoffset="${dashOffset.toFixed(1)}"
            transform="rotate(-90 62 62)" />
        </svg>
        <div class="fi-gauge-value">
          <strong>${hasScore ? numBR(score, 0) : '—'}</strong>
          <span>${hasScore ? '/100' : 'SEM NOTA'}</span>
        </div>
      </div>`;
  }

  function renderHistoryChartSvg(history) {
    const W = 400, H = 152, padL = 32, padR = 20, padT = 22, padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const hasData = Array.isArray(history) && history.length > 0;

    if (!hasData) {
      return `
        <div class="fi-history-canvas is-empty">
          <svg class="fi-history-svg" viewBox="0 0 ${W} ${H}" aria-label="Grade do histórico da nota fundamentalista">
            <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#dfe9e2" stroke-dasharray="4 4" />
            <line x1="${padL}" y1="${padT + plotH * 0.5}" x2="${W - padR}" y2="${padT + plotH * 0.5}" stroke="#dfe9e2" stroke-dasharray="4 4" />
            <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#cfdcd3" />
            <text x="6" y="${padT + 4}" font-size="10" font-weight="600" fill="#7a9184">100</text>
            <text x="12" y="${padT + plotH * 0.5 + 4}" font-size="10" font-weight="600" fill="#7a9184">50</text>
            <text x="18" y="${padT + plotH + 4}" font-size="10" font-weight="600" fill="#7a9184">0</text>
            <path d="M ${padL} ${padT + plotH * 0.62} Q ${padL + plotW * 0.35} ${padT + plotH * 0.48}, ${padL + plotW * 0.65} ${padT + plotH * 0.54} T ${W - padR} ${padT + plotH * 0.38}" fill="none" stroke="#d3e0d7" stroke-width="2" stroke-dasharray="5 5" />
          </svg>
          <div class="fi-history-empty-overlay">
            <span>Aguardando 1ª avaliação cronológica</span>
          </div>
        </div>`;
    }

    const points = history.slice(-12);
    const coords = points.map((item, idx) => {
      const x = points.length === 1
        ? padL + plotW * 0.5
        : padL + (idx / (points.length - 1)) * plotW;
      const y = padT + (1 - Math.max(0, Math.min(100, Number(item.score) || 0)) / 100) * plotH;
      return { x, y, item };
    });

    const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaPath = coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';
    const last = coords[coords.length - 1];
    const dots = coords.map((c, idx) => `
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${idx === coords.length - 1 ? 5 : 3.6}"
        fill="${idx === coords.length - 1 ? '#0e472f' : '#1f8a5b'}"
        stroke="${idx === coords.length - 1 ? '#e2bb63' : '#ffffff'}"
        stroke-width="${idx === coords.length - 1 ? 2.2 : 1.6}">
        <title>${esc(formatDateShort(c.item.evaluatedAt))}: ${c.item.score}/100</title>
      </circle>`).join('');

    const labels = coords.length <= 6
      ? coords.map(c => `<text x="${c.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9.5" fill="#6b8075">${esc(formatDateShort(c.item.evaluatedAt).slice(0, 6))}</text>`).join('')
      : `<text x="${coords[0].x.toFixed(1)}" y="${H - 6}" text-anchor="start" font-size="9.5" fill="#6b8075">${esc(formatDateShort(coords[0].item.evaluatedAt))}</text>
         <text x="${last.x.toFixed(1)}" y="${H - 6}" text-anchor="end" font-size="9.5" fill="#6b8075">${esc(formatDateShort(last.item.evaluatedAt))}</text>`;

    return `
      <div class="fi-history-canvas">
        <svg class="fi-history-svg" viewBox="0 0 ${W} ${H}" aria-label="Evolução da nota fundamentalista">
          <defs>
            <linearGradient id="fiHistoryAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1f8a5b" stop-opacity="0.28" />
              <stop offset="100%" stop-color="#1f8a5b" stop-opacity="0.02" />
            </linearGradient>
          </defs>
          <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#e2ebe5" stroke-dasharray="3 3" />
          <line x1="${padL}" y1="${padT + plotH / 2}" x2="${W - padR}" y2="${padT + plotH / 2}" stroke="#e2ebe5" stroke-dasharray="3 3" />
          <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#d3e0d7" />
          <text x="6" y="${padT + 4}" font-size="9.5" font-weight="600" fill="#6b8075">100</text>
          <text x="12" y="${padT + plotH / 2 + 3}" font-size="9.5" font-weight="600" fill="#6b8075">50</text>
          <text x="18" y="${padT + plotH + 3}" font-size="9.5" font-weight="600" fill="#6b8075">0</text>
          ${areaPath ? `<path d="${areaPath}" fill="url(#fiHistoryAreaGrad)" />` : ''}
          ${coords.length > 1 ? `<path d="${linePath}" fill="none" stroke="#1f8a5b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />` : ''}
          ${dots}
          <g transform="translate(${Math.min(W - 50, Math.max(padL, last.x - 18)).toFixed(1)}, ${Math.max(2, last.y - 24).toFixed(1)})">
            <rect width="36" height="17" rx="6" fill="#0d3121" stroke="#d6aa50" stroke-width="1" />
            <text x="18" y="12" text-anchor="middle" font-size="10" font-weight="800" fill="#f9e4a8">${numBR(last.item.score, 0)}</text>
          </g>
          ${labels}
        </svg>
      </div>`;
  }

  function renderEditorSection(evaluation) {
    if (!state.showEditor) return '';
    const Fim = root.FuturesIntelligenceModel;
    const criteria = Fim.getCriteriaForClass(evaluation.commodityClass);
    const factorMap = new Map(evaluation.factors.map(f => [f.key, f]));

    const rowsHtml = criteria.map(c => {
      const existing = factorMap.get(c.key);
      return `
        <div class="fi-form-row" data-fi-crit-row="${esc(c.key)}">
          <label>${esc(c.label)} <small>(peso ${c.weight}%)</small></label>
          <select data-fi-rating="${esc(c.key)}">
            <option value="">Sem dado (não zerar)</option>
            ${Object.values(Fim.FACTOR_RATINGS).map(r => `<option value="${r.key}" ${existing?.rating === r.key ? 'selected' : ''}>${r.label}</option>`).join('')}
          </select>
          <input type="text" data-fi-source="${esc(c.key)}" placeholder="Fonte (ex.: CONAB, USDA, CEPEA, BCB)" value="${esc(existing?.source || '')}" />
          <input type="text" data-fi-summary="${esc(c.key)}" placeholder="Resumo objetivo do fator" value="${esc(existing?.summary || '')}" />
        </div>`;
    }).join('');

    return `
      <section class="fi-card fi-drawer-card" id="fiEditorPanel">
        <div class="fi-card-head">
          <div class="fi-card-head-title">
            <span class="fi-head-ico">${ICONS.layers}</span>
            <h2>Registrar / Atualizar Leitura Fundamentalista — ${esc(evaluation.contractSpec.name)} (${esc(evaluation.contractPrefix)})</h2>
          </div>
          <span class="fi-card-head-tag">Append-Only · Auditável</span>
        </div>
        <div class="fi-card-body">
          <p class="fi-drawer-intro">
            Critérios deixados como <strong>Sem dado</strong> não são zerados: o motor repondera os critérios informados e exibe a cobertura exata. Cada salvamento preserva o histórico anterior.
          </p>
          <div class="fi-form-grid">${rowsHtml}</div>
          <div class="fi-form-row fi-form-reason">
            <label>Justificativa da atualização (auditoria do histórico)</label>
            <input type="text" id="fiChangeReasonInput" placeholder="Ex.: Relatório CONAB revisou safra e estoques finais." />
          </div>
          <div class="fi-drawer-actions">
            <button type="button" class="secondary" onclick="window.FuturesIntelligencePage.toggleEditor(false)">Cancelar</button>
            <button type="button" class="primary" onclick="window.FuturesIntelligencePage.saveManualAssessment()">Salvar avaliação no histórico</button>
          </div>
        </div>
      </section>`;
  }

  function renderNewsEditorSection(evaluation) {
    if (!state.showNewsEditor) return '';
    return `
      <section class="fi-card fi-drawer-card" id="fiNewsEditorPanel">
        <div class="fi-card-head">
          <div class="fi-card-head-title">
            <span class="fi-head-ico">${ICONS.news}</span>
            <h2>Registrar Notícia ou Dado Oficial Auditável — ${esc(evaluation.contractSpec.name)} (${esc(evaluation.contractPrefix)})</h2>
          </div>
          <span class="fi-card-head-tag">Fonte Obrigatória</span>
        </div>
        <div class="fi-card-body">
          <p class="fi-drawer-intro">
            O impacto (<strong>Favorável</strong> / <strong>Neutro</strong> / <strong>Desfavorável</strong>) só é classificado quando marcada a confirmação de evidência suficiente. Caso contrário, permanece como <strong>Sem evidência suficiente</strong>.
          </p>
          <div class="fi-form-grid">
            <div class="fi-form-row">
              <label>Manchete / Título do acontecimento</label>
              <input type="text" id="fiNewsTitleInput" placeholder="Ex.: CONAB revisa estimativa da 2ª safra de milho" />
            </div>
            <div class="fi-form-row">
              <label>Fonte oficial / Veículo</label>
              <input type="text" id="fiNewsSourceInput" placeholder="Ex.: CONAB, USDA, CEPEA/Esalq, BCB" />
            </div>
            <div class="fi-form-row">
              <label>Tipo de registro</label>
              <select id="fiNewsRecordTypeInput">
                <option value="OFFICIAL_DATA">Dado Oficial</option>
                <option value="NEWS">Notícia</option>
                <option value="INTERPRETATION">Interpretação</option>
              </select>
            </div>
            <div class="fi-form-row">
              <label>Impacto no contrato</label>
              <select id="fiNewsImpactInput">
                <option value="FAVORAVEL">Favorável</option>
                <option value="NEUTRO" selected>Neutro</option>
                <option value="DESFAVORAVEL">Desfavorável</option>
              </select>
            </div>
          </div>
          <div class="fi-form-row fi-form-reason">
            <label>Resumo objetivo e verificável</label>
            <input type="text" id="fiNewsSummaryInput" placeholder="Síntese factual dos números ou evento relevante." />
            <label class="fi-check-inline">
              <input type="checkbox" id="fiNewsEvidenceInput" checked />
              Há evidência suficiente de fonte confiável para classificar o impacto
            </label>
          </div>
          <div class="fi-drawer-actions">
            <button type="button" class="secondary" onclick="window.FuturesIntelligencePage.toggleNewsEditor(false)">Cancelar</button>
            <button type="button" class="primary" onclick="window.FuturesIntelligencePage.saveManualNews()">Salvar notícia auditável</button>
          </div>
        </div>
      </section>`;
  }

  function renderPolicySection() {
    if (!state.showPolicy) return '';
    const Fim = root.FuturesIntelligenceModel;
    const policy = Fim.getFundamentalRiskPolicy();
    return `
      <section class="fi-card fi-drawer-card" id="fiPolicyPanel">
        <div class="fi-card-head">
          <div class="fi-card-head-title">
            <span class="fi-head-ico">${ICONS.shield}</span>
            <h2>Política Configurável de Risco Fundamentalista</h2>
          </div>
          <span class="fi-card-head-tag">${policy.isConfiguredByProduct ? 'Parametrizada' : 'Modo Neutro (Aguardando Definição)'}</span>
        </div>
        <div class="fi-card-body">
          <p class="fi-drawer-intro">
            A nota fundamentalista atua exclusivamente como modificador opcional da gestão de risco e <strong>nunca invalida a nota técnica do Rubric</strong>. Deixe em branco para manter efeito neutro (1,00×).
          </p>
          <div class="fi-policy-grid">
            ${policy.tiers.map(t => `
              <div class="fi-policy-tier">
                <strong>${esc(t.label)}</strong>
                <small>Faixa: ${t.minScore} a ${Math.floor(t.maxScore)} pts</small>
                <label class="fi-policy-label">Modificador (ex.: 1.00, 0.75)</label>
                <input type="number" step="0.05" min="0" max="2" data-fi-policy-mod="${esc(t.key)}" placeholder="Neutro" value="${t.riskModifier !== null ? t.riskModifier : ''}" />
                <label class="fi-check-inline">
                  <input type="checkbox" data-fi-policy-block="${esc(t.key)}" ${t.blockNewTrades ? 'checked' : ''} />
                  Bloquear novas entradas
                </label>
              </div>`).join('')}
          </div>
          <div class="fi-drawer-actions">
            <button type="button" class="secondary" onclick="window.FuturesIntelligencePage.togglePolicy(false)">Fechar</button>
            <button type="button" class="primary" onclick="window.FuturesIntelligencePage.saveRiskPolicy()">Salvar política fundamentalista</button>
          </div>
        </div>
      </section>`;
  }

  function renderBottomStrip(evaluation) {
    const spec = evaluation.contractSpec;
    const factorMap = new Map(evaluation.factors.map(f => [f.key, f]));
    const stripDefinitions = spec.commodityClass === 'LIVESTOCK'
      ? [
          { key: 'supply', label: 'Oferta de Animais', icon: ICONS.layers },
          { key: 'feedCost', label: 'Custo de Alimentação', icon: ICONS.coins },
          { key: 'exports', label: 'Fluxo de Exportações', icon: ICONS.globe }
        ]
      : (spec.commodityClass === 'FINANCIAL'
        ? [
            { key: 'monetaryPolicy', label: 'Política Monetária', icon: ICONS.coins },
            { key: 'fxFlow', label: 'Fluxo Cambial', icon: ICONS.globe },
            { key: 'globalMacro', label: 'Cenário Macro Global', icon: ICONS.chart }
          ]
        : [
            { key: 'cropCycle', label: 'Andamento da Safra', icon: ICONS.leaf },
            { key: 'weather', label: 'Clima & Lavoura', icon: ICONS.cloud },
            { key: 'seasonality', label: 'Sazonalidade', icon: ICONS.calendar }
          ]);

    const itemsHtml = stripDefinitions.map(def => {
      const f = factorMap.get(def.key);
      return `
        <div class="fi-strip-metric">
          <div class="fi-strip-metric-ico">${def.icon}</div>
          <div class="fi-strip-metric-body">
            <small>${esc(def.label)}</small>
            ${f
              ? `<div class="fi-strip-metric-val"><span class="fi-pill ${f.tone}">${esc(f.ratingLabel)}</span>${f.source ? `<span class="fi-strip-source">${esc(f.source)}</span>` : ''}</div>`
              : `<div class="fi-strip-metric-val"><span class="fi-pill neutral">Sem dado</span></div>`}
          </div>
        </div>`;
    }).join('');

    return `
      <section class="fi-card fi-bottom-strip" aria-label="Condições estruturais e cobertura">
        <div class="fi-card-head fi-strip-head">
          <div class="fi-card-head-title">
            <span class="fi-head-ico">${spec.commodityClass === 'LIVESTOCK' ? ICONS.cattle : (spec.commodityClass === 'FINANCIAL' ? ICONS.chart : ICONS.leaf)}</span>
            <h2>Condições Estruturais & Cobertura — ${esc(spec.name)} (${esc(spec.prefix)})</h2>
          </div>
          <span class="fi-card-head-tag">${esc(spec.commodityClassLabel)} · Unidade: ${esc(spec.unit)}</span>
        </div>
        <div class="fi-strip-body">
          <div class="fi-strip-thumb" style="background-image:url('${esc(spec.imagePath)}');" aria-hidden="true">
            <span>${esc(spec.prefix)}</span>
          </div>
          <div class="fi-strip-metrics">
            ${itemsHtml}
          </div>
          <div class="fi-strip-coverage">
            <div class="fi-strip-cov-top">
              <span>Cobertura dos Dados</span>
              <strong>${evaluation.dataCoveragePct}%</strong>
            </div>
            <div class="fi-cov-bar" role="progressbar" aria-valuenow="${evaluation.dataCoveragePct}" aria-valuemin="0" aria-valuemax="100">
              <div class="fi-cov-fill" style="width:${evaluation.dataCoveragePct}%;"></div>
            </div>
            <small>${evaluation.coveredCriteriaCount} de ${evaluation.totalCriteriaCount} critérios com fonte registrada · Dado ausente nunca é zerado</small>
          </div>
        </div>
      </section>`;
  }

  function renderFuturesIntelligencePage(contractParam) {
    const container = document.getElementById('futuresintelligence');
    const Fcm = root.FuturesContractsModel;
    const Fim = root.FuturesIntelligenceModel;
    if (!container || !Fcm || !Fim) return;

    if (contractParam) {
      const resolved = Fcm.resolveContractSpec(contractParam);
      state.selectedPrefix = resolved.prefix;
      state.selectedClass = 'ALL';
    }

    const evaluation = getEvaluationForPrefix(state.selectedPrefix);
    if (!evaluation) return;

    const spec = evaluation.contractSpec;
    const contractsList = Fcm.listContractsByClass(state.selectedClass);
    const pendingReturn = Fim.peekPendingNewTradeReturnState();

    const returnBarHtml = pendingReturn ? `
      <div class="fi-return-bar" data-testid="fi-return-newtrade-bar">
        <div class="fi-return-info">
          <span class="fi-return-dot" aria-hidden="true"></span>
          <span>Operação em andamento no Novo Trade:</span>
          <strong>${esc(pendingReturn.asset || spec.prefix)} · ${pendingReturn.direction === 'short' ? 'SELL (Venda)' : 'BUY (Compra)'} · Mult. ${numBR(pendingReturn.contractMultiplier || spec.multiplier, 2)}×</strong>
        </div>
        <button type="button" class="fi-return-btn" onclick="window.FuturesIntelligencePage.returnToNewTrade()">
          ← Voltar ao Novo Trade
        </button>
      </div>` : '';

    const statusBadgeClass = !evaluation.isAvailable
      ? 'neutral'
      : (evaluation.isStale ? 'warn' : (evaluation.classification?.tone || 'neutral'));
    const statusBadgeLabel = !evaluation.isAvailable
      ? 'Análise Indisponível'
      : (evaluation.isStale ? `Desatualizada (${evaluation.classification?.label || '—'})` : `Cenário: ${evaluation.classification?.label || '—'}`);

    const factorsHtml = evaluation.factors.length > 0
      ? evaluation.factors.map(f => `
          <li class="fi-factor-row is-evaluated" onclick="window.FuturesIntelligencePage.toggleEditor(true)" title="Clique para atualizar este critério">
            <span class="fi-factor-ico">${getFactorIcon(f.key)}</span>
            <div class="fi-factor-main">
              <div class="fi-factor-title-line">
                <strong>${esc(f.label)}</strong>
                <span class="fi-weight-chip">${f.effectiveWeight}%</span>
              </div>
              ${f.summary ? `<p>${esc(f.summary)}</p>` : ''}
              <div class="fi-factor-source">${esc(f.recordTypeLabel)} · ${esc(f.source)} · ${numBR(f.contribution, 1)} pts</div>
            </div>
            <span class="fi-pill ${f.tone}">${esc(f.ratingLabel)}</span>
          </li>`).join('')
      : '';

    const missingHtml = evaluation.missingCriteria.map(m => `
      <li class="fi-factor-row is-missing" onclick="window.FuturesIntelligencePage.toggleEditor(true)" title="Clique para registrar leitura deste critério">
        <span class="fi-factor-ico">${getFactorIcon(m.key)}</span>
        <div class="fi-factor-main">
          <div class="fi-factor-title-line">
            <strong>${esc(m.label)}</strong>
            <span class="fi-weight-chip">Peso ${m.originalWeight}%</span>
          </div>
          <div class="fi-factor-source">Sem dado registrado (não zerado no cálculo)</div>
        </div>
        <span class="fi-pill neutral">Sem dado</span>
      </li>`).join('');

    const highlightsHtml = (evaluation.favorableFactors.length > 0 || evaluation.attentionFactors.length > 0)
      ? `<ul class="fi-list fi-points-list">
          ${evaluation.favorableFactors.map(f => `
            <li class="fi-point-row good">
              <span class="fi-point-mark good" aria-hidden="true">✓</span>
              <div class="fi-point-text">
                <strong>${esc(f.label)}</strong>
                <p>${esc(f.summary || f.desc)}</p>
              </div>
            </li>`).join('')}
          ${evaluation.attentionFactors.map(f => `
            <li class="fi-point-row ${f.tone}">
              <span class="fi-point-mark ${f.tone}" aria-hidden="true">!</span>
              <div class="fi-point-text">
                <strong>${esc(f.label)}</strong>
                <p>${esc(f.summary || f.desc)}</p>
              </div>
            </li>`).join('')}
        </ul>`
      : `<div class="fi-empty-panel">
          <div class="fi-empty-tracks">
            <div class="fi-empty-track">
              <span class="fi-point-mark neutral">✓</span>
              <span>Fatores favoráveis de <strong>${esc(spec.name)}</strong> aparecerão aqui após a 1ª leitura.</span>
            </div>
            <div class="fi-empty-track">
              <span class="fi-point-mark warn">!</span>
              <span>Pontos de atenção e riscos fundamentais serão destacados automaticamente.</span>
            </div>
          </div>
          <button type="button" class="fi-inline-cta" onclick="window.FuturesIntelligencePage.toggleEditor(true)">
            ${ICONS.plus} Registrar 1ª Leitura Oficial
          </button>
        </div>`;

    const newsHtml = evaluation.news.length > 0
      ? `<ul class="fi-list">${evaluation.news.map(n => `
          <li class="fi-news-item">
            <div class="fi-news-top">
              <span class="fi-pill neutral">${esc(n.recordTypeLabel)}</span>
              <span class="fi-pill ${n.impact === 'FAVORAVEL' ? 'good' : (n.impact === 'DESFAVORAVEL' ? 'bad' : 'neutral')}">Impacto: ${esc(n.impactLabel)}</span>
            </div>
            <h3 class="fi-news-title">${esc(n.title)}</h3>
            <p class="fi-news-summary">${esc(n.summary)}</p>
            <div class="fi-news-meta">Fonte: <strong>${esc(n.source)}</strong> · ${esc(formatDateTime(n.publishedAt))}</div>
          </li>`).join('')}</ul>`
      : `<div class="fi-empty-panel fi-empty-centered">
          <div class="fi-empty-ico">${ICONS.news}</div>
          <p class="fi-empty-lead">Nenhuma notícia verificada registrada para <strong>${esc(spec.name)}</strong>.</p>
          <p class="fi-empty-sub">O sistema não fabrica manchetes nem classifica impacto sem evidência suficiente.</p>
          <div class="fi-record-types-row">
            <span class="fi-pill neutral">Dado Oficial</span>
            <span class="fi-pill neutral">Notícia</span>
            <span class="fi-pill neutral">Interpretação</span>
          </div>
          <button type="button" class="fi-inline-cta" onclick="window.FuturesIntelligencePage.toggleNewsEditor(true)">
            ${ICONS.plus} Registrar Notícia / Dado Oficial
          </button>
        </div>`;

    const historyListHtml = evaluation.history.length > 0
      ? `<ul class="fi-list fi-history-list">${evaluation.history.slice().reverse().slice(0, 4).map(h => `
          <li class="fi-history-item">
            <div>
              <strong>${esc(formatDateTime(h.evaluatedAt))} · ${esc(h.classification || '—')}</strong>
              <div class="fi-history-reason">${esc(h.changeReason || 'Avaliação registrada')} · Cobertura ${h.dataCoveragePct}%</div>
            </div>
            <span class="fi-pill good">${numBR(h.score, 1)}${h.deltaFromPrevious !== null ? ` (${h.deltaFromPrevious >= 0 ? '+' : ''}${numBR(h.deltaFromPrevious, 1)})` : ''}</span>
          </li>`).join('')}</ul>`
      : `<div class="fi-history-footnote">
          <strong>Preservação cronológica (Append-Only):</strong> cada nova leitura fundamentalista de <strong>${esc(spec.name)}</strong> cria um registro permanente para acompanhar a evolução do cenário ao longo da safra ou ciclo.
        </div>`;

    const historyHtml = `${renderHistoryChartSvg(evaluation.history)}${historyListHtml}`;

    const historyPoints = Array.isArray(evaluation.history) ? evaluation.history.slice(-10).map(h => Number(h.score)).filter(Number.isFinite) : [];
    const newsPillar = getNewsSummaryPillar(evaluation);
    const diagTitle = !evaluation.isAvailable
      ? 'Aguardando leitura oficial'
      : (evaluation.isStale ? `Cenário desatualizado` : (evaluation.classification?.label ? `Cenário ${evaluation.classification.label.toLowerCase()}` : 'Cenário avaliado'));
    const diagTone = !evaluation.isAvailable ? 'warn' : (evaluation.isStale ? 'warn' : (evaluation.classification?.tone || 'neutral'));
    const guidanceLabel = !evaluation.isAvailable
      ? 'Aguardando'
      : (evaluation.classification?.label || 'Neutro');
    const fundSummary = evaluation.isAvailable
      ? `${evaluation.coveredCriteriaCount} de ${evaluation.totalCriteriaCount} critérios avaliados (nota ${numBR(evaluation.score, 0)}/100).`
      : `Aguardando 1ª leitura oficial para ${spec.name} (${spec.prefix}).`;
    const structSummary = evaluation.isAvailable
      ? `${evaluation.favorableFactors.length} favorável(is) e ${evaluation.attentionFactors.length} ponto(s) de atenção.`
      : `Cobertura atual de ${evaluation.dataCoveragePct}% para ${spec.commodityClassLabel.toLowerCase()}.`;

    const isFundOpen = Boolean(state.openSections?.fundamentals);
    const isReadOpen = Boolean(state.openSections?.reading);
    const isHistOpen = Boolean(state.openSections?.history);
    const isStructOpen = Boolean(state.openSections?.structure);

    const covShort = evaluation.isAvailable
      ? `Atualizado ${formatDateShort(evaluation.updatedAt)}`
      : 'Aguardando leitura oficial';

    const fallbackPhoto = (root.FuturesContractsModel?.COMMODITY_CLASSES?.[spec.commodityClass]?.defaultImage) || 'assets/futures/financial.jpg';
    const photoSrc = spec.imagePath || fallbackPhoto;

    container.innerHTML = `
      <div class="fi-shell fi-v2-shell" data-testid="futures-intelligence-page" data-contract="${esc(spec.prefix)}">
        ${returnBarHtml}

        <!-- A. CABEÇALHO COMPACTO -->
        <header class="fi-v2-header">
          <div class="fi-v2-header-titles">
            <h1>Inteligência de Futuros</h1>
            <p>Análise fundamentalista por classe de contrato, notícias, estrutura e histórico de cenário.</p>
          </div>
          <div class="fi-v2-header-actions">
            <button type="button" class="fi-v2-btn fi-v2-btn-gold" onclick="window.FuturesIntelligencePage.returnToNewTrade()">
              ← Voltar ao Novo Trade
            </button>
            <button type="button" class="fi-v2-btn" onclick="window.FuturesIntelligencePage.toggleEditor()">
              ${ICONS.plus} Registrar Leitura
            </button>
            <button type="button" class="fi-v2-btn" onclick="window.FuturesIntelligencePage.toggleNewsEditor()">
              ${ICONS.news} Registrar Notícia
            </button>
            <button type="button" class="fi-v2-btn" onclick="window.FuturesIntelligencePage.togglePolicy()">
              ${ICONS.sliders} Política de Risco
            </button>
          </div>
        </header>

        <!-- B. BARRA DE SELEÇÃO DE CONTRATOS -->
        <section class="fi-v2-selector-bar" aria-label="Seleção de contrato futuro">
          <label class="fi-v2-select-wrap">
            <span>CONTRATO</span>
            <select class="fi-v2-select" id="fiContractSelect" onchange="window.FuturesIntelligencePage.selectContract(this.value)">
              ${contractsList.map(c => `<option value="${esc(c.prefix)}" ${c.prefix === spec.prefix ? 'selected' : ''}>${esc(c.name.toUpperCase())} (${esc(c.prefix)}) · Mult. ${numBR(c.multiplier, 2)}×</option>`).join('')}
            </select>
          </label>
          <div class="fi-v2-class-pills" role="group" aria-label="Filtrar por classe de futuro">
            <button type="button" class="fi-v2-class-pill ${state.selectedClass === 'ALL' ? 'active' : ''}" onclick="window.FuturesIntelligencePage.selectClass('ALL')">${ICONS.grid} Todos</button>
            <button type="button" class="fi-v2-class-pill ${state.selectedClass === 'AGRICULTURAL' ? 'active' : ''}" onclick="window.FuturesIntelligencePage.selectClass('AGRICULTURAL')">${ICONS.leaf} Agrícolas</button>
            <button type="button" class="fi-v2-class-pill ${state.selectedClass === 'LIVESTOCK' ? 'active' : ''}" onclick="window.FuturesIntelligencePage.selectClass('LIVESTOCK')">${ICONS.cattle} Pecuários</button>
            <button type="button" class="fi-v2-class-pill ${state.selectedClass === 'FINANCIAL' ? 'active' : ''}" onclick="window.FuturesIntelligencePage.selectClass('FINANCIAL')">${ICONS.chart} Financeiros</button>
          </div>
        </section>

        ${renderEditorSection(evaluation)}
        ${renderNewsEditorSection(evaluation)}
        ${renderPolicySection()}

        <!-- C. DIAGNÓSTICO DO CENÁRIO (COM FOTOGRAFIA DINÂMICA DO CONTRATO) -->
        <section class="fi-v2-hero-diag tone-${esc(diagTone)}" aria-label="Diagnóstico do cenário">
          <img class="fi-v2-hero-photo-img" src="${esc(photoSrc)}" alt="${esc(spec.name)}" loading="eager" decoding="async" onerror="if(this.dataset.fallback!=='1'){this.dataset.fallback='1';this.src='${esc(fallbackPhoto)}';}" />
          <div class="fi-v2-hero-scrim" aria-hidden="true"></div>
          <div class="fi-v2-hero-content">
            <span class="fi-v2-diag-eyebrow">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              DIAGNÓSTICO DO CENÁRIO · ${esc(spec.name.toUpperCase())} (${esc(spec.prefix)})
            </span>
            <div class="fi-v2-hero-diag-row">
              <span class="fi-v2-hero-icon tone-${esc(diagTone)}" aria-hidden="true">${renderDiagnosisIconSvg(diagTone)}</span>
              <div class="fi-v2-hero-copy">
                <h2>${esc(diagTitle)}</h2>
                <p>${esc(evaluation.statusMessage)}</p>
                ${!evaluation.isAvailable ? `
                  <button type="button" class="fi-v2-hero-cta" onclick="window.FuturesIntelligencePage.toggleEditor(true)">
                    ${ICONS.plus} Registrar 1ª Leitura Oficial
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        </section>

        <!-- D. INDICADORES ESSENCIAIS (FAIXA HORIZONTAL COMPACTA) -->
        <section class="fi-v2-metrics-strip" aria-label="Indicadores essenciais do contrato">
          <div class="fi-v2-metric-item">
            <small>${esc(spec.name.toUpperCase())} (${esc(spec.prefix)})</small>
            <strong>${esc(spec.quoteUnit)}</strong>
          </div>
          <div class="fi-v2-metric-item">
            <span class="fi-v2-metric-ico" aria-hidden="true">${ICONS.layers}</span>
            <div>
              <small>Multiplicador</small>
              <strong>${numBR(spec.multiplier, 2)}</strong>
            </div>
          </div>
          <div class="fi-v2-metric-item">
            <span class="fi-v2-metric-ico" aria-hidden="true">${ICONS.bars}</span>
            <div>
              <small>Tick Mínimo</small>
              <strong>${numBR(spec.tickSize, 2)}</strong>
            </div>
          </div>
          <div class="fi-v2-metric-item">
            <span class="fi-v2-metric-ico" aria-hidden="true">${ICONS.coins}</span>
            <div>
              <small>Valor do Tick</small>
              <strong>${moneyBR(spec.tickValue)}</strong>
            </div>
          </div>
          <div class="fi-v2-metric-item">
            <span class="fi-v2-metric-ico" aria-hidden="true">${ICONS.shield}</span>
            <div>
              <small>Cobertura</small>
              <strong>${evaluation.dataCoveragePct}% <span class="fi-v2-cov-sub">· ${esc(covShort)}</span></strong>
            </div>
          </div>
        </section>

        <!-- E. PRINCIPAIS FATORES DO CENÁRIO (3 CARDS) -->
        <section class="fi-v2-pillars-section" aria-label="Principais fatores do cenário">
          <h3 class="fi-v2-section-title">Principais Fatores do Cenário</h3>
          <div class="fi-v2-pillars-grid">
            <article class="fi-v2-pillar-card tone-${esc(diagTone)}">
              <div class="fi-v2-pillar-head">
                <span class="fi-v2-pillar-ico" aria-hidden="true">${ICONS.leaf}</span>
                <strong>Fundamentalista</strong>
              </div>
              <span class="fi-v2-pillar-pill tone-${esc(diagTone)}">${esc(evaluation.isAvailable ? (evaluation.classification?.label || 'Avaliado') : 'Sem leitura')}</span>
              <p>${esc(fundSummary)}</p>
              <div class="fi-v2-pillar-spark">${renderPillarSparkSvg(historyPoints, diagTone, 'fund')}</div>
            </article>

            <article class="fi-v2-pillar-card tone-${esc(newsPillar.tone)}">
              <div class="fi-v2-pillar-head">
                <span class="fi-v2-pillar-ico" aria-hidden="true">${ICONS.news}</span>
                <strong>Notícias &amp; Eventos</strong>
              </div>
              <span class="fi-v2-pillar-pill tone-${esc(newsPillar.tone)}">${esc(newsPillar.label)}</span>
              <p>${esc(newsPillar.summary)}</p>
              <div class="fi-v2-pillar-spark">${renderPillarSparkSvg([], newsPillar.tone, 'news')}</div>
            </article>

            <article class="fi-v2-pillar-card tone-${esc(diagTone)}">
              <div class="fi-v2-pillar-head">
                <span class="fi-v2-pillar-ico" aria-hidden="true">${ICONS.bars}</span>
                <strong>Estrutura de Mercado</strong>
              </div>
              <span class="fi-v2-pillar-pill tone-${esc(diagTone)}">${esc(evaluation.isAvailable ? (evaluation.classification?.label || 'Estruturado') : 'Sem dado')}</span>
              <p>${esc(structSummary)}</p>
              <div class="fi-v2-pillar-spark">${renderPillarSparkSvg(historyPoints, diagTone, 'struct')}</div>
            </article>
          </div>
        </section>

        <!-- F. ORIENTAÇÃO OPERACIONAL -->
        <section class="fi-v2-guidance-card tone-${esc(diagTone)}" aria-label="Orientação Operacional">
          <img class="fi-v2-guidance-photo-img" src="${esc(photoSrc)}" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="if(this.dataset.fallback!=='1'){this.dataset.fallback='1';this.src='${esc(fallbackPhoto)}';}" />
          <div class="fi-v2-guidance-scrim" aria-hidden="true"></div>
          <div class="fi-v2-guidance-content">
            <div class="fi-v2-guidance-left">
              <div class="fi-v2-guidance-head">
                <span class="fi-v2-guidance-ico" aria-hidden="true">${ICONS.target}</span>
                <strong>Orientação Operacional</strong>
              </div>
              <span class="fi-v2-guidance-pill tone-${esc(diagTone)}">${esc(guidanceLabel)}</span>
            </div>
            <div class="fi-v2-guidance-right">
              <strong>${esc(evaluation.isAvailable ? statusBadgeLabel : 'Aguardando definição do cenário fundamentalista.')}</strong>
              <p>${esc(evaluation.riskModifier.explanation)}</p>
            </div>
          </div>
        </section>

        <!-- G. ANÁLISE DETALHADA (4 ACCORDIONS RECOLHIDOS POR PADRÃO) -->
        <section class="fi-v2-details-section" aria-label="Análise detalhada">
          <div class="fi-v2-details-head">
            <h3 class="fi-v2-section-title">Análise Detalhada</h3>
            <span class="fi-v2-optional-badge">Opcional</span>
          </div>

          <div class="fi-v2-accordions">
            <!-- 1. Fundamentos do Contrato -->
            <div class="fi-v2-acc-item ${isFundOpen ? 'is-open' : ''}">
              <button type="button" class="fi-v2-acc-trigger" aria-expanded="${isFundOpen}" onclick="window.FuturesIntelligencePage.toggleSection('fundamentals')">
                <span class="fi-v2-acc-ico" aria-hidden="true">${ICONS.layers}</span>
                <span class="fi-v2-acc-texts">
                  <strong>Fundamentos do Contrato</strong>
                  <small>Fatores fundamentais, pesos, fontes e critérios (${evaluation.coveredCriteriaCount}/${evaluation.totalCriteriaCount} registrados)</small>
                </span>
                <span class="fi-v2-acc-chevron" aria-hidden="true">›</span>
              </button>
              ${isFundOpen ? `
                <div class="fi-v2-acc-body">
                  <article class="fi-card">
                    <div class="fi-card-head">
                      <div class="fi-card-head-title">
                        <span class="fi-head-ico">${ICONS.layers}</span>
                        <h2>Fatores Fundamentais — ${esc(spec.name)} (${esc(spec.prefix)})</h2>
                      </div>
                      <button type="button" class="fi-head-action" onclick="window.FuturesIntelligencePage.toggleEditor(true)">Editar fatores</button>
                    </div>
                    <div class="fi-card-body fi-factors-body">
                      <ul class="fi-list fi-factors-list">${factorsHtml}${missingHtml}</ul>
                    </div>
                  </article>
                </div>
              ` : ''}
            </div>

            <!-- 2. Leitura Oficial -->
            <div class="fi-v2-acc-item ${isReadOpen ? 'is-open' : ''}">
              <button type="button" class="fi-v2-acc-trigger" aria-expanded="${isReadOpen}" onclick="window.FuturesIntelligencePage.toggleSection('reading')">
                <span class="fi-v2-acc-ico" aria-hidden="true">${ICONS.news}</span>
                <span class="fi-v2-acc-texts">
                  <strong>Leitura Oficial</strong>
                  <small>Pontos de atenção do cenário e notícias auditáveis (${evaluation.news.length} registro(s))</small>
                </span>
                <span class="fi-v2-acc-chevron" aria-hidden="true">›</span>
              </button>
              ${isReadOpen ? `
                <div class="fi-v2-acc-body fi-v2-split-body">
                  <article class="fi-card">
                    <div class="fi-card-head">
                      <div class="fi-card-head-title">
                        <span class="fi-head-ico">${ICONS.target}</span>
                        <h2>Principais Pontos do Cenário</h2>
                      </div>
                      <span class="fi-card-head-tag">${esc(spec.commodityClassLabel)}</span>
                    </div>
                    <div class="fi-card-body">${highlightsHtml}</div>
                  </article>
                  <article class="fi-card">
                    <div class="fi-card-head">
                      <div class="fi-card-head-title">
                        <span class="fi-head-ico">${ICONS.news}</span>
                        <h2>Notícias e Acontecimentos</h2>
                      </div>
                      <button type="button" class="fi-head-action" onclick="window.FuturesIntelligencePage.toggleNewsEditor(true)">+ Adicionar</button>
                    </div>
                    <div class="fi-card-body">${newsHtml}</div>
                  </article>
                </div>
              ` : ''}
            </div>

            <!-- 3. Histórico e Evolução -->
            <div class="fi-v2-acc-item ${isHistOpen ? 'is-open' : ''}">
              <button type="button" class="fi-v2-acc-trigger" aria-expanded="${isHistOpen}" onclick="window.FuturesIntelligencePage.toggleSection('history')">
                <span class="fi-v2-acc-ico" aria-hidden="true">${ICONS.history}</span>
                <span class="fi-v2-acc-texts">
                  <strong>Histórico e Evolução</strong>
                  <small>Evolução da nota fundamentalista e registro cronológico append-only (${evaluation.history.length} registro(s))</small>
                </span>
                <span class="fi-v2-acc-chevron" aria-hidden="true">›</span>
              </button>
              ${isHistOpen ? `
                <div class="fi-v2-acc-body">
                  <article class="fi-card">
                    <div class="fi-card-head">
                      <div class="fi-card-head-title">
                        <span class="fi-head-ico">${ICONS.medal}</span>
                        <h2>Nota Fundamentalista &amp; Histórico — ${esc(spec.name)}</h2>
                      </div>
                      <span class="fi-card-head-tag">Cobertura ${evaluation.dataCoveragePct}%</span>
                    </div>
                    <div class="fi-card-body fi-v2-hist-grid">
                      <div class="fi-score-layout">
                        ${renderGaugeSvg(evaluation.score, statusBadgeClass)}
                        <div class="fi-score-meta">
                          <span class="fi-scenario-badge ${statusBadgeClass}">${esc(statusBadgeLabel)}</span>
                          <p class="fi-score-desc">${esc(evaluation.statusMessage)}</p>
                        </div>
                      </div>
                      <div class="fi-history-body">${historyHtml}</div>
                    </div>
                  </article>
                </div>
              ` : ''}
            </div>

            <!-- 4. Condições Estruturais e Cobertura -->
            <div class="fi-v2-acc-item ${isStructOpen ? 'is-open' : ''}">
              <button type="button" class="fi-v2-acc-trigger" aria-expanded="${isStructOpen}" onclick="window.FuturesIntelligencePage.toggleSection('structure')">
                <span class="fi-v2-acc-ico" aria-hidden="true">${ICONS.sliders}</span>
                <span class="fi-v2-acc-texts">
                  <strong>Condições Estruturais e Cobertura</strong>
                  <small>Andamento da safra, clima, sazonalidade e cobertura dos dados (${evaluation.dataCoveragePct}%)</small>
                </span>
                <span class="fi-v2-acc-chevron" aria-hidden="true">›</span>
              </button>
              ${isStructOpen ? `
                <div class="fi-v2-acc-body">
                  ${renderBottomStrip(evaluation)}
                </div>
              ` : ''}
            </div>
          </div>
        </section>
      </div>
    `;
  }

  const controller = {
    render(contractParam) {
      renderFuturesIntelligencePage(contractParam);
      if (state.selectedPrefix) syncFromBackend(state.selectedPrefix);
    },
    selectContract(prefix) {
      state.selectedPrefix = String(prefix || 'CCM').toUpperCase();
      renderFuturesIntelligencePage();
      syncFromBackend(state.selectedPrefix);
    },
    selectClass(classKey) {
      state.selectedClass = classKey || 'ALL';
      const list = root.FuturesContractsModel?.listContractsByClass(state.selectedClass) || [];
      if (list.length > 0 && !list.some(c => c.prefix === state.selectedPrefix)) {
        state.selectedPrefix = list[0].prefix;
      }
      renderFuturesIntelligencePage();
      syncFromBackend(state.selectedPrefix);
    },
    toggleEditor(force) {
      state.showEditor = force !== undefined ? Boolean(force) : !state.showEditor;
      if (state.showEditor) {
        state.showPolicy = false;
        state.showNewsEditor = false;
      }
      renderFuturesIntelligencePage();
    },
    toggleNewsEditor(force) {
      state.showNewsEditor = force !== undefined ? Boolean(force) : !state.showNewsEditor;
      if (state.showNewsEditor) {
        state.showEditor = false;
        state.showPolicy = false;
      }
      renderFuturesIntelligencePage();
    },
    togglePolicy(force) {
      state.showPolicy = force !== undefined ? Boolean(force) : !state.showPolicy;
      if (state.showPolicy) {
        state.showEditor = false;
        state.showNewsEditor = false;
      }
      renderFuturesIntelligencePage();
    },
    toggleSection(key) {
      if (!state.openSections) {
        state.openSections = { fundamentals: false, reading: false, history: false, structure: false };
      }
      if (Object.prototype.hasOwnProperty.call(state.openSections, key)) {
        state.openSections[key] = !state.openSections[key];
        renderFuturesIntelligencePage();
      }
    },
    async saveManualAssessment() {
      const Fim = root.FuturesIntelligenceModel;
      const Fcm = root.FuturesContractsModel;
      if (!Fim || !Fcm) return;
      const spec = Fcm.resolveContractSpec(state.selectedPrefix);
      const criteria = Fim.getCriteriaForClass(spec.commodityClass);
      const nowIso = new Date().toISOString();
      const observations = [];
      for (const c of criteria) {
        const rating = document.querySelector(`[data-fi-rating="${c.key}"]`)?.value || '';
        if (!rating) continue;
        const source = document.querySelector(`[data-fi-source="${c.key}"]`)?.value?.trim() || 'Registro manual do trader';
        const summary = document.querySelector(`[data-fi-summary="${c.key}"]`)?.value?.trim() || '';
        observations.push({
          key: c.key,
          rating,
          source,
          summary,
          recordType: 'OFFICIAL_DATA',
          publishedAt: nowIso
        });
      }
      const changeReason = document.getElementById('fiChangeReasonInput')?.value?.trim() || 'Atualização fundamentalista registrada';
      const existing = Fim.getContractDataset(spec.prefix) || { news: [] };
      const dataset = Fim.saveContractDataset(spec.prefix, {
        observations,
        news: existing.news || [],
        updatedAt: nowIso
      });
      const evaluation = Fim.evaluateContractFundamentals({
        contractPrefix: spec.prefix,
        observations: dataset.observations,
        news: dataset.news,
        history: Fim.getEvaluationHistory(spec.prefix),
        updatedAt: nowIso
      });
      if (evaluation.score !== null) {
        Fim.recordEvaluationHistory(spec.prefix, evaluation, changeReason);
      }
      state.showEditor = false;
      renderFuturesIntelligencePage();
      if (typeof root.showToast === 'function') {
        root.showToast(`Leitura fundamentalista de ${spec.name} salva no histórico.`);
      }
    },
    saveManualNews() {
      const Fim = root.FuturesIntelligenceModel;
      const Fcm = root.FuturesContractsModel;
      if (!Fim || !Fcm) return;
      const title = document.getElementById('fiNewsTitleInput')?.value?.trim();
      const source = document.getElementById('fiNewsSourceInput')?.value?.trim();
      if (!title || !source) {
        if (typeof root.showToast === 'function') {
          root.showToast('Informe pelo menos o título e a fonte oficial da notícia.');
        }
        return;
      }
      const spec = Fcm.resolveContractSpec(state.selectedPrefix);
      const recordType = document.getElementById('fiNewsRecordTypeInput')?.value || 'NEWS';
      const impact = document.getElementById('fiNewsImpactInput')?.value || 'NEUTRO';
      const summary = document.getElementById('fiNewsSummaryInput')?.value?.trim() || '';
      const hasSufficientEvidence = Boolean(document.getElementById('fiNewsEvidenceInput')?.checked);
      const nowIso = new Date().toISOString();

      const existing = Fim.getContractDataset(spec.prefix) || { observations: [], news: [] };
      const nextNews = [
        {
          id: `news-${Date.now()}`,
          title,
          summary,
          source,
          publishedAt: nowIso,
          recordType,
          impact,
          hasSufficientEvidence
        },
        ...(Array.isArray(existing.news) ? existing.news : [])
      ];

      Fim.saveContractDataset(spec.prefix, {
        observations: existing.observations || [],
        news: nextNews,
        updatedAt: existing.updatedAt || nowIso
      });

      state.showNewsEditor = false;
      renderFuturesIntelligencePage();
      if (typeof root.showToast === 'function') {
        root.showToast(`Notícia auditável registrada para ${spec.name}.`);
      }
    },
    saveRiskPolicy() {
      const Fim = root.FuturesIntelligenceModel;
      if (!Fim) return;
      const current = Fim.getFundamentalRiskPolicy();
      const tiers = current.tiers.map(t => {
        const rawMod = document.querySelector(`[data-fi-policy-mod="${t.key}"]`)?.value;
        const block = Boolean(document.querySelector(`[data-fi-policy-block="${t.key}"]`)?.checked);
        return {
          ...t,
          riskModifier: rawMod !== '' && rawMod !== undefined && Number.isFinite(Number(rawMod)) ? Number(rawMod) : null,
          blockNewTrades: block
        };
      });
      Fim.saveFundamentalRiskPolicy({ ...current, tiers, isConfiguredByProduct: true });
      state.showPolicy = false;
      renderFuturesIntelligencePage();
      if (typeof root.showToast === 'function') {
        root.showToast('Política fundamentalista de risco atualizada.');
      }
    },
    openFromNewTrade(snapshot) {
      const Fim = root.FuturesIntelligenceModel;
      const Fcm = root.FuturesContractsModel;
      if (Fim && snapshot) {
        Fim.savePendingNewTradeReturnState(snapshot);
      }
      const prefix = Fcm ? Fcm.resolveContractSpec(snapshot?.asset || 'CCM').prefix : 'CCM';
      if (typeof root.go === 'function') {
        root.go('futuresintelligence', prefix);
      } else {
        renderFuturesIntelligencePage(prefix);
      }
    },
    returnToNewTrade() {
      const Fcm = root.FuturesContractsModel;
      const activePrefix = String(state.selectedPrefix || 'CCM').trim().toUpperCase();
      const activeSpec = Fcm ? Fcm.resolveContractSpec(activePrefix) : { prefix: activePrefix, multiplier: 1 };
      if (typeof root.go === 'function') {
        root.go('newtrade');
      }
      if (typeof root.restoreNewTradeFromFuturesReturn === 'function') {
        root.restoreNewTradeFromFuturesReturn(activePrefix, activeSpec);
      } else {
        const marketEl = document.getElementById('tradeMarket');
        const assetEl = document.getElementById('tradeAsset');
        if (marketEl) marketEl.value = 'Futuros';
        if (assetEl) assetEl.value = activePrefix;
        if (typeof root.syncFuturesContractField === 'function') root.syncFuturesContractField();
        if (typeof root.rebuildRiskRubric === 'function') root.rebuildRiskRubric();
        if (typeof root.updateTradingRubric === 'function') root.updateTradingRubric();
      }
    },
    getEvaluationForPrefix
  };

  root.FuturesIntelligencePage = controller;
  root.renderFuturesIntelligence = contractParam => controller.render(contractParam);
})(typeof window !== 'undefined' ? window : globalThis);
