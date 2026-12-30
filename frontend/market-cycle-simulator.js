/**
 * Healthy Trend Trader — Simulador de Ciclo de Mercado (Frontend)
 *
 * Interface interativa para analisar os regimes anuais de mercado (Alta / Lateral / Baixa)
 * e comparar a estratégia registrada em dois cenários idênticos:
 * - Simulação A: Sem filtro de ciclo (linha de base)
 * - Simulação B: Com filtro de ciclo configurável (aplicado estritamente em D-1)
 *
 * Consome exclusivamente /api/market-cycle-simulator/* (dados reais em cache local).
 * Nunca fabrica métricas ou períodos fictícios.
 */

(function (root) {
  'use strict';

  const ROOT_ID = 'marketCycleSimulatorRoot';
  const API_OVERVIEW = '/api/market-cycle-simulator/overview';
  const API_SIMULATE = '/api/market-cycle-simulator/simulate';

  const state = {
    initialized: false,
    loadingOverview: false,
    runningSimulation: false,
    error: null,
    simError: null,
    overview: null,
    simulation: null,
    selectedYear: null,
    selectedMarket: 'IBOV', // 'ALL' | 'IBOV' | 'IFIX' | 'BDRX'
    focusedMarketId: 'IBOV',
    selectedScenarioId: 'CENARIO_01_CONTRACAO_RETOMADA',
    selectedPositionPolicy: '2R',
    filterPolicy: {
      regimeMode: 'SMA20_AND_SMA200',
      UP: 'ALLOW',
      SIDEWAYS: 'REDUCE',
      DOWN: 'BLOCK',
      INSUFFICIENT_DATA: 'ALLOW',
      reduceFactor: 0.5,
      confirmDays: 3
    },
    showPolicyPanel: false,
    showSma20: true,
    showSma200: true,
    selectedPeriodId: null,
    phaseViewMode: 'phase', // 'phase' | 'period'
    phaseScenarioMode: 'A'  // 'A' | 'B'
  };

  function apiBase() {
    if (root.healthyTrendApi && typeof root.healthyTrendApi.getBaseUrl === 'function') {
      return root.healthyTrendApi.getBaseUrl();
    }
    if (typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol)) {
      return '';
    }
    return 'http://localhost:8787';
  }

  async function apiRequest(urlPath, options = {}) {
    if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
      return root.healthyTrendApi.request(urlPath, options);
    }
    const res = await fetch(`${apiBase()}${urlPath}`, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (_) {}
    if (!res.ok) {
      throw new Error(json?.error || json?.message || `HTTP ${res.status}`);
    }
    return json;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtPct(v, decimals = 2) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
    const n = Number(v);
    return `${n >= 0 ? '+' : ''}${n.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}%`;
  }

  function fmtPctUnsigned(v, decimals = 1) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
    return `${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}%`;
  }

  function fmtMoney(v) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v));
  }

  function fmtIndex(v) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
    return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  }

  function fmtRatio(v) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
    return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtDateBr(iso) {
    if (!iso || typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '—';
    return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  }

  function valClass(v) {
    const n = Number(v);
    if (!Number.isFinite(n) || Math.abs(n) < 0.0001) return 'mcs-neu';
    return n > 0 ? 'mcs-pos' : 'mcs-neg';
  }

  function regimeCssKey(regime) {
    if (regime === 'UP') return 'up';
    if (regime === 'SIDEWAYS') return 'sideways';
    if (regime === 'DOWN') return 'down';
    return 'na';
  }

  function marketGlyph(id) {
    if (id === 'IBOV') return 'IB';
    if (id === 'IFIX') return 'IF';
    if (id === 'BDRX') return 'BD';
    return String(id || 'IX').slice(0, 2);
  }

  function getFocusedMarketObj() {
    const list = state.overview?.markets || [];
    if (!list.length) return null;
    const found = list.find(m => m.id === state.focusedMarketId);
    return found || list[0];
  }

  function getFocusedSimResult() {
    if (!state.simulation?.resultsByMarket) return null;
    return state.simulation.resultsByMarket[state.focusedMarketId]
      || state.simulation.results?.[0]
      || null;
  }

  function renderHero() {
    return `
      <section class="mcs-hero" aria-label="Ciclo de Mercado">
        <div class="mcs-hero-left">
          <div class="mcs-hero-icon" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
              <path d="M3 3v5h5"/>
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
              <path d="M16 16h5v5"/>
            </svg>
          </div>
          <div class="mcs-hero-copy">
            <h1>Ciclo de Mercado</h1>
            <p>Analise os ciclos dos mercados, simule sua estratégia e veja como o contexto de mercado impacta seus resultados ao longo do tempo.</p>
          </div>
        </div>
        <div class="mcs-hero-art" aria-hidden="true">
          <svg viewBox="0 0 560 120" preserveAspectRatio="xMidYMid meet">
            <defs>
              <linearGradient id="mcsWaveStroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#22c55e" stop-opacity="0.35"/>
                <stop offset="28%" stop-color="#4ade80"/>
                <stop offset="52%" stop-color="#fbbf24"/>
                <stop offset="76%" stop-color="#f87171"/>
                <stop offset="100%" stop-color="#4ade80"/>
              </linearGradient>
              <linearGradient id="mcsWaveFill" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#22c55e" stop-opacity="0.06"/>
                <stop offset="28%" stop-color="#22c55e" stop-opacity="0.24"/>
                <stop offset="52%" stop-color="#f59e0b" stop-opacity="0.22"/>
                <stop offset="76%" stop-color="#ef4444" stop-opacity="0.24"/>
                <stop offset="100%" stop-color="#22c55e" stop-opacity="0.22"/>
              </linearGradient>
            </defs>
            <g opacity="0.16" stroke="#94a3b8" stroke-width="1">
              <line x1="20" y1="90" x2="540" y2="90"/>
              <line x1="20" y1="58" x2="540" y2="58" stroke-dasharray="3 4"/>
              <line x1="20" y1="26" x2="540" y2="26" stroke-dasharray="3 4"/>
            </g>
            <g opacity="0.18" fill="#cbd5e1">
              <rect x="65" y="48" width="4" height="32" rx="1"/>
              <rect x="85" y="34" width="4" height="38" rx="1"/>
              <rect x="105" y="24" width="4" height="30" rx="1"/>
              <rect x="165" y="26" width="4" height="28" rx="1"/>
              <rect x="245" y="42" width="4" height="26" rx="1"/>
              <rect x="330" y="54" width="4" height="28" rx="1"/>
              <rect x="395" y="64" width="4" height="26" rx="1"/>
              <rect x="465" y="32" width="4" height="34" rx="1"/>
            </g>
            <path d="M 10 92 C 75 92, 100 18, 165 20 C 225 22, 240 58, 300 58 C 350 58, 365 92, 420 92 C 468 92, 490 26, 550 28 L 550 112 L 10 112 Z" fill="url(#mcsWaveFill)"/>
            <path d="M 10 92 C 75 92, 100 18, 165 20 C 225 22, 240 58, 300 58 C 350 58, 365 92, 420 92 C 468 92, 490 26, 550 28" fill="none" stroke="url(#mcsWaveStroke)" stroke-width="3.2" stroke-linecap="round"/>
            <text x="160" y="56" text-anchor="middle" fill="#e8fff0" font-size="13" font-weight="800">Alta</text>
            <text x="160" y="70" text-anchor="middle" fill="#9fdcb5" font-size="10.5">(Tendência)</text>
            <text x="298" y="40" text-anchor="middle" fill="#fff7e0" font-size="13" font-weight="800">Lateral</text>
            <text x="298" y="53" text-anchor="middle" fill="#f1d084" font-size="10">(Consolidação)</text>
            <text x="415" y="76" text-anchor="middle" fill="#ffe6e6" font-size="13" font-weight="800">Baixa</text>
            <text x="415" y="89" text-anchor="middle" fill="#f5a3a3" font-size="10">(Correção)</text>
            <text x="520" y="52" text-anchor="middle" fill="#e8fff0" font-size="13" font-weight="800">Alta</text>
          </svg>
        </div>
      </section>
    `;
  }

  function renderToolbar() {
    const years = state.overview?.availableYears || [];
    const markets = state.overview?.markets || [];
    const strategies = state.overview?.strategies || [];

    return `
      <section class="mcs-toolbar" aria-label="Filtros da Simulação de Ciclo">
        <div class="mcs-field">
          <label for="mcsYearSelect">Ano de Análise</label>
          <select id="mcsYearSelect" ${state.loadingOverview ? 'disabled' : ''}>
            ${years.map(y => `<option value="${y}" ${Number(state.selectedYear) === Number(y) ? 'selected' : ''}>${y}</option>`).join('')}
          </select>
        </div>
        <div class="mcs-field">
          <label for="mcsMarketSelect">Mercado</label>
          <select id="mcsMarketSelect" ${state.loadingOverview ? 'disabled' : ''}>
            <option value="ALL" ${state.selectedMarket === 'ALL' ? 'selected' : ''}>Todos os Mercados</option>
            ${markets.map(m => `<option value="${esc(m.id)}" ${state.selectedMarket === m.id ? 'selected' : ''}>${esc(m.id)} — ${esc(m.name)}</option>`).join('')}
          </select>
        </div>
        <div class="mcs-field">
          <label for="mcsStrategySelect">Estratégia (Simulação)</label>
          <select id="mcsStrategySelect">
            ${strategies.map(s => `<option value="${esc(s.id)}" ${state.selectedScenarioId === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
          </select>
        </div>
        <button type="button" class="mcs-filter-toggle" id="mcsPolicyToggleBtn" aria-expanded="${state.showPolicyPanel ? 'true' : 'false'}">
          <span>⚙ Regras do Filtro</span>
        </button>
        <button type="button" class="mcs-cta" id="mcsRunBtn" ${state.runningSimulation || state.loadingOverview ? 'disabled' : ''}>
          <span>${state.runningSimulation ? 'Simulando...' : '▶ Simular Ciclo e Estratégia'}</span>
        </button>
      </section>
      ${state.showPolicyPanel ? renderPolicyPanel() : ''}
    `;
  }

  function renderPolicyPanel() {
    const p = state.filterPolicy;
    const regimeModes = state.overview?.regimeModes || [
      { id: 'SMA20_AND_SMA200', label: 'SMA 20 + SMA 200 (Combinado)' },
      { id: 'SMA20_ONLY', label: 'Somente SMA 20 (Curto/Médio Prazo)' },
      { id: 'SMA200_ONLY', label: 'Somente SMA 200 (Estrutural)' }
    ];
    const policies = state.overview?.positionPolicies || [
      { id: '2R', label: 'Gestão 2R — Base' },
      { id: '2.5R', label: 'Gestão 2,5R — Alvo Estendido' },
      { id: 'PARTIAL_50_2R_SMA20', label: 'Parcial 50% (2R) + SMA 20' }
    ];
    const optHtml = (selected) => `
      <option value="ALLOW" ${selected === 'ALLOW' ? 'selected' : ''}>Permitir entradas</option>
      <option value="REDUCE" ${selected === 'REDUCE' ? 'selected' : ''}>Reduzir exposição (${Math.round((p.reduceFactor || 0.5) * 100)}%)</option>
      <option value="BLOCK" ${selected === 'BLOCK' ? 'selected' : ''}>Bloquear novas entradas</option>
    `;

    return `
      <section class="mcs-policy-panel" aria-label="Configuração do Filtro de Ciclo">
        <div class="mcs-policy-head">
          <h3>Política do Filtro por Regime (Simulação B)</h3>
          <span>Aplicada exclusivamente no momento da decisão (D-1), preservando regras de saída e premissas da estratégia original.</span>
        </div>
        <div class="mcs-policy-grid">
          <div class="mcs-field">
            <label for="mcsRegimeModeSelect">Critério (Médias)</label>
            <select id="mcsRegimeModeSelect">
              ${regimeModes.map(rm => `<option value="${esc(rm.id)}" ${p.regimeMode === rm.id ? 'selected' : ''}>${esc(rm.label)}</option>`).join('')}
            </select>
          </div>
          <div class="mcs-field">
            <label for="mcsPolicyUp"><i class="mcs-policy-regime-dot up"></i> Alta (Tendência)</label>
            <select id="mcsPolicyUp">${optHtml(p.UP)}</select>
          </div>
          <div class="mcs-field">
            <label for="mcsPolicySideways"><i class="mcs-policy-regime-dot sideways"></i> Lateral (Consolidação)</label>
            <select id="mcsPolicySideways">${optHtml(p.SIDEWAYS)}</select>
          </div>
          <div class="mcs-field">
            <label for="mcsPolicyDown"><i class="mcs-policy-regime-dot down"></i> Baixa (Correção)</label>
            <select id="mcsPolicyDown">${optHtml(p.DOWN)}</select>
          </div>
          <div class="mcs-field">
            <label for="mcsConfirmDays">Confirmação (pregões)</label>
            <input id="mcsConfirmDays" type="number" min="1" max="10" step="1" value="${p.confirmDays}" />
          </div>
          <div class="mcs-field">
            <label for="mcsPositionPolicy">Gestão de Posição</label>
            <select id="mcsPositionPolicy">
              ${policies.map(pol => `<option value="${esc(pol.id)}" ${state.selectedPositionPolicy === pol.id ? 'selected' : ''}>${esc(pol.shortLabel || pol.label)}</option>`).join('')}
            </select>
          </div>
        </div>
      </section>
    `;
  }

  function renderCoverageBanner() {
    const cov = state.overview?.strategyCoverage;
    if (!cov) return '';
    const cls = cov.status === 'FULL' ? 'full' : (cov.status === 'PARTIAL' ? 'partial' : 'unavailable');
    const icon = cov.status === 'FULL' ? '✓' : (cov.status === 'PARTIAL' ? '!' : '⚠');
    return `
      <div class="mcs-coverage-banner ${cls}" role="status">
        <strong>${icon}</strong>
        <span>${esc(cov.label)}</span>
      </div>
    `;
  }

  function renderAnnualChartSvg(marketObj) {
    const series = Array.isArray(marketObj?.series) ? marketObj.series : [];
    const periods = Array.isArray(marketObj?.periods) ? marketObj.periods : [];
    if (series.length < 2) {
      return `<div class="mcs-state-box"><p>Dados insuficientes para desenhar o gráfico anual deste mercado.</p></div>`;
    }

    const W = 760;
    const H = 264;
    const padL = 56;
    const padR = 16;
    const padT = 14;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const priceVals = series.map(p => p.close);
    if (state.showSma20) {
      for (const p of series) {
        if (Number.isFinite(p.sma20)) priceVals.push(p.sma20);
      }
    }
    if (state.showSma200) {
      for (const p of series) {
        if (Number.isFinite(p.sma200)) priceVals.push(p.sma200);
      }
    }
    const rawMin = Math.min(...priceVals);
    const rawMax = Math.max(...priceVals);
    const margin = Math.max((rawMax - rawMin) * 0.08, rawMax * 0.015, 1);
    const minY = rawMin - margin;
    const maxY = rawMax + margin;
    const spanY = Math.max(1e-6, maxY - minY);

    const xOf = (idx) => padL + (idx / Math.max(1, series.length - 1)) * plotW;
    const yOf = (val) => padT + (1 - (val - minY) / spanY) * plotH;

    // Bandas coloridas por período contíguo
    const bandsSvg = periods.map(p => {
      const x1 = xOf(p.startIndex);
      const x2 = xOf(Math.min(series.length - 1, p.endIndex + 1));
      const bw = Math.max(2, x2 - x1);
      const key = regimeCssKey(p.regime);
      const isSelected = state.selectedPeriodId === p.id;
      const fillVar = key === 'up' ? 'var(--mcs-up-band)'
        : key === 'sideways' ? 'var(--mcs-side-band)'
          : key === 'down' ? 'var(--mcs-down-band)'
            : 'var(--mcs-na-band)';
      return `
        <rect
          class="mcs-band-rect"
          data-period-id="${esc(p.id)}"
          x="${x1.toFixed(1)}" y="${padT}" width="${bw.toFixed(1)}" height="${plotH}"
          fill="${fillVar}"
          ${isSelected ? 'stroke="var(--mcs-gold)" stroke-width="2"' : ''}
          style="cursor:pointer"
        />
      `;
    }).join('');

    // Grade horizontal + labels Y
    const yTicks = 5;
    let gridSvg = '';
    for (let i = 0; i <= yTicks; i++) {
      const ratio = i / yTicks;
      const val = minY + (1 - ratio) * spanY;
      const y = padT + ratio * plotH;
      gridSvg += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--mcs-grid)" stroke-width="1" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="var(--mcs-text-subtle)" font-weight="600">${esc(fmtIndex(val))}</text>
      `;
    }

    // Labels X (início de cada mês real presente na série)
    const monthsPt = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const seenMonths = new Set();
    let xLabelsSvg = '';
    const yrShort = String(marketObj.year).slice(2);
    series.forEach((pt, idx) => {
      const m = pt.date.slice(5, 7);
      if (!seenMonths.has(m)) {
        seenMonths.add(m);
        const x = xOf(idx);
        const label = `${monthsPt[Number(m) - 1] || m}/${yrShort}`;
        xLabelsSvg += `
          <text x="${x.toFixed(1)}" y="${H - 12}" text-anchor="${seenMonths.size === 1 ? 'start' : 'middle'}" font-size="10" fill="var(--mcs-text-subtle)" font-weight="600">${label}</text>
        `;
      }
    });

    // Linha de fechamento
    const linePath = series.map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${xOf(idx).toFixed(1)},${yOf(pt.close).toFixed(1)}`).join(' ');

    // Linha SMA 20 (opcional)
    let sma20Path = '';
    if (state.showSma20) {
      let drawing20 = false;
      series.forEach((pt, idx) => {
        if (Number.isFinite(pt.sma20)) {
          sma20Path += `${drawing20 ? 'L' : 'M'}${xOf(idx).toFixed(1)},${yOf(pt.sma20).toFixed(1)} `;
          drawing20 = true;
        } else {
          drawing20 = false;
        }
      });
    }

    // Linha SMA 200 (opcional)
    let sma200Path = '';
    if (state.showSma200) {
      let drawing = false;
      series.forEach((pt, idx) => {
        if (Number.isFinite(pt.sma200)) {
          sma200Path += `${drawing ? 'L' : 'M'}${xOf(idx).toFixed(1)},${yOf(pt.sma200).toFixed(1)} `;
          drawing = true;
        } else {
          drawing = false;
        }
      });
    }

    return `
      <div class="mcs-chart-wrap" id="mcsChartWrap">
        <svg class="mcs-chart-svg" id="mcsAnnualSvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução e regimes de ${esc(marketObj.id)} em ${esc(marketObj.year)}">
          ${bandsSvg}
          ${gridSvg}
          ${sma200Path ? `<path d="${sma200Path}" fill="none" stroke="var(--mcs-gold)" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.9"/>` : ''}
          ${sma20Path ? `<path d="${sma20Path}" fill="none" stroke="var(--mcs-sma20)" stroke-width="1.5" opacity="0.9"/>` : ''}
          <path d="${linePath}" fill="none" stroke="var(--mcs-line)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
          ${xLabelsSvg}
          <line id="mcsHoverLine" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--mcs-gold)" stroke-width="1.2" stroke-dasharray="3 3" style="display:none;pointer-events:none"/>
          <circle id="mcsHoverDot" cx="0" cy="0" r="4.5" fill="var(--mcs-gold)" stroke="var(--mcs-surface)" stroke-width="2" style="display:none;pointer-events:none"/>
          <rect id="mcsHoverOverlay" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair"/>
        </svg>
        <div class="mcs-chart-tooltip" id="mcsChartTooltip"></div>
      </div>
    `;
  }

  function renderMainGrid() {
    const markets = state.overview?.markets || [];
    const active = getFocusedMarketObj();
    if (!active) return '';

    const total = Math.max(1, active.totalSessions || 1);
    const dist = active.distribution || {};
    const pct = (n) => ((Number(n) || 0) / total) * 100;
    const selectedPeriod = (active.periods || []).find(p => p.id === state.selectedPeriodId) || null;

    return `
      <section class="mcs-main-grid" aria-label="Mapa Anual dos Ciclos">
        <!-- Coluna Esquerda: Mercados do Ano -->
        <aside class="mcs-card">
          <div class="mcs-card-head">
            <h2 class="mcs-card-title">📊 Mercados do Ano</h2>
            <span class="mcs-card-sub">${esc(active.year)}</span>
          </div>
          <div class="mcs-market-list">
            ${markets.map(m => `
              <button type="button" class="mcs-market-btn ${m.id === active.id ? 'active' : ''}" data-select-market="${esc(m.id)}">
                <span class="mcs-market-meta">
                  <span class="mcs-market-icon">${esc(marketGlyph(m.id))}</span>
                  <span class="mcs-market-name">
                    <strong>${esc(m.id)}</strong>
                    <small>${esc(m.name)}</small>
                  </span>
                </span>
                <span class="mcs-market-return ${valClass(m.yearReturnPct)}">${esc(fmtPct(m.yearReturnPct))}</span>
              </button>
            `).join('')}
          </div>
          <div class="mcs-distribution-mini">
            <div class="mcs-dist-label">Distribuição dos pregões (${esc(active.id)})</div>
            <div class="mcs-dist-bar">
              ${dist.UP ? `<span class="mcs-dist-seg up" style="width:${pct(dist.UP).toFixed(1)}%"></span>` : ''}
              ${dist.SIDEWAYS ? `<span class="mcs-dist-seg sideways" style="width:${pct(dist.SIDEWAYS).toFixed(1)}%"></span>` : ''}
              ${dist.DOWN ? `<span class="mcs-dist-seg down" style="width:${pct(dist.DOWN).toFixed(1)}%"></span>` : ''}
              ${dist.INSUFFICIENT_DATA ? `<span class="mcs-dist-seg na" style="width:${pct(dist.INSUFFICIENT_DATA).toFixed(1)}%"></span>` : ''}
            </div>
            <div class="mcs-dist-legend">
              <span>Alta: ${dist.UP || 0}d (${Math.round(pct(dist.UP))}%)</span>
              <span>Lateral: ${dist.SIDEWAYS || 0}d (${Math.round(pct(dist.SIDEWAYS))}%)</span>
              <span>Baixa: ${dist.DOWN || 0}d (${Math.round(pct(dist.DOWN))}%)</span>
              ${dist.INSUFFICIENT_DATA ? `<span>Indisp.: ${dist.INSUFFICIENT_DATA}d</span>` : ''}
            </div>
          </div>
        </aside>

        <!-- Coluna Central: Gráfico Anual -->
        <article class="mcs-card">
          <div class="mcs-card-head">
            <div>
              <h2 class="mcs-card-title">${esc(active.id)} — Ciclo de Mercado em ${esc(active.year)}</h2>
              <span class="mcs-card-sub">${active.totalSessions} pregões reais (${fmtDateBr(active.startDate)} a ${fmtDateBr(active.endDate)})</span>
            </div>
            <div class="mcs-chart-controls">
              <button type="button" class="mcs-chip-toggle sma20 ${state.showSma20 ? 'active' : ''}" id="mcsToggleSma20Btn">SMA 20</button>
              <button type="button" class="mcs-chip-toggle ${state.showSma200 ? 'active' : ''}" id="mcsToggleSma200Btn">SMA 200</button>
            </div>
          </div>
          <div class="mcs-chart-legend">
            <span class="mcs-legend-item"><i class="mcs-legend-swatch up"></i>Alta (Tendência)</span>
            <span class="mcs-legend-item"><i class="mcs-legend-swatch sideways"></i>Lateral (Consolidação)</span>
            <span class="mcs-legend-item"><i class="mcs-legend-swatch down"></i>Baixa (Correção)</span>
            ${active.insufficientSessions > 0 ? `<span class="mcs-legend-item"><i class="mcs-legend-swatch na"></i>Sem classificação</span>` : ''}
            <span class="mcs-legend-item"><i class="mcs-legend-swatch line"></i>${esc(active.id)} (Fechamento)</span>
            ${state.showSma20 ? `<span class="mcs-legend-item"><i class="mcs-legend-swatch sma20"></i>SMA 20</span>` : ''}
            ${state.showSma200 ? `<span class="mcs-legend-item"><i class="mcs-legend-swatch sma200"></i>SMA 200</span>` : ''}
          </div>
          ${renderAnnualChartSvg(active)}
          ${selectedPeriod ? `
            <div class="mcs-period-detail-strip">
              <span><strong>${esc(selectedPeriod.arrow)} ${esc(selectedPeriod.label)}</strong> · ${fmtDateBr(selectedPeriod.startDate)} a ${fmtDateBr(selectedPeriod.endDate)} (${esc(selectedPeriod.durationLabel)})</span>
              <span>Retorno do índice no período: <strong class="${valClass(selectedPeriod.returnPct)}">${esc(fmtPct(selectedPeriod.returnPct))}</strong></span>
            </div>
          ` : `
            <div class="mcs-period-detail-strip">
              <span>Passe o mouse no gráfico ou clique em um período ao lado para inspecionar datas, médias e retorno do ciclo.</span>
              <span>Variação no ano: <strong class="${valClass(active.yearReturnPct)}">${esc(fmtPct(active.yearReturnPct))}</strong></span>
            </div>
          `}
        </article>

        <!-- Coluna Direita: Resumo do Ciclo -->
        <aside class="mcs-card mcs-summary-card">
          <div class="mcs-card-head">
            <h2 class="mcs-card-title">📅 Resumo do Ciclo — ${esc(active.id)}</h2>
            <span class="mcs-card-sub">${(active.periods || []).length} blocos</span>
          </div>
          <div class="mcs-summary-list">
            ${(active.periods || []).length === 0 ? `<p class="mcs-card-sub">Sem períodos classificados neste ano.</p>` : (active.periods || []).map(p => {
              const key = regimeCssKey(p.regime);
              return `
                <button type="button" class="mcs-summary-item ${state.selectedPeriodId === p.id ? 'active' : ''}" data-period-id="${esc(p.id)}">
                  <span class="mcs-phase-pill ${key}">${esc(p.arrow)} ${esc(p.shortLabel)}</span>
                  <span class="mcs-summary-dates">
                    <strong>${esc(p.monthRangeLabel)}</strong>
                    <small>${fmtDateBr(p.startDate).slice(0, 5)}–${fmtDateBr(p.endDate).slice(0, 5)} · ${p.durationTradingDays}d</small>
                  </span>
                  <span class="mcs-summary-ret ${valClass(p.returnPct)}">
                    ${esc(fmtPct(p.returnPct))}
                  </span>
                </button>
              `;
            }).join('')}
          </div>
        </aside>
      </section>
    `;
  }

  function renderMethodologyStrip() {
    const meth = state.overview?.methodology;
    if (!meth) return '';
    return `
      <details class="mcs-method-details">
        <summary>
          <span>🔎 Metodologia de Classificação Auditável: <strong>${esc(meth.label)}</strong> · Confirmação: ${meth.confirmDays} pregões · Zero Look-Ahead Bias</span>
          <span class="mcs-badge-small">Ver critérios</span>
        </summary>
        <div class="mcs-method-body">
          <ul>
            ${(meth.rules || []).map(r => `<li>${esc(r)}</li>`).join('')}
            <li><strong>Premissa de comparabilidade:</strong> as Simulações A e B executam exatamente o mesmo capital inicial, período, universo, custos, slippage e regras de saída do Método Ouro. A única diferença é o filtro de regime aplicado em D-1.</li>
          </ul>
        </div>
      </details>
    `;
  }

  function renderAllMarketsComparisonStrip() {
    const list = state.simulation?.results || [];
    if (list.length <= 1) return '';
    return `
      <section class="mcs-all-markets-strip" aria-label="Resumo comparativo entre mercados">
        ${list.map(item => {
          const mA = item.comparison.scenarioA.metrics;
          const mB = item.comparison.scenarioB.metrics;
          return `
            <button type="button" class="mcs-mini-comp-card ${item.market.id === state.focusedMarketId ? 'active' : ''}" data-select-market="${esc(item.market.id)}">
              <header>
                <strong>${esc(item.market.id)} · ${esc(item.market.name)}</strong>
                <span class="mcs-badge-small">${mA.totalTrades} → ${mB.totalTrades} trades</span>
              </header>
              <div class="mcs-mini-comp-nums">
                <div><small>Sem Filtro (A)</small><strong class="${valClass(mA.totalReturnPct)}">${esc(fmtPct(mA.totalReturnPct))}</strong></div>
                <div><small>Com Filtro (B)</small><strong class="${valClass(mB.totalReturnPct)}">${esc(fmtPct(mB.totalReturnPct))}</strong></div>
              </div>
            </button>
          `;
        }).join('')}
      </section>
    `;
  }

  function renderDeltaCell(delta, options = {}) {
    const suffix = typeof options === 'string' ? options : (options.suffix || '');
    const invertGood = typeof options === 'object' ? Boolean(options.invertGood) : false;
    const format = typeof options === 'object' ? (options.format || 'decimal') : 'decimal';
    if (!delta || delta.abs === null || delta.abs === undefined) return '<span class="mcs-neu">—</span>';
    const n = Number(delta.abs);
    const sign = n > 0 ? '+' : (n < 0 ? '-' : '');
    const absN = Math.abs(n);
    const isGood = invertGood ? n < 0 : n > 0;
    const cls = Math.abs(n) < 0.001 ? 'mcs-neu' : (isGood ? 'mcs-pos' : 'mcs-neg');
    let formatted;
    if (format === 'currency') {
      formatted = `${sign}${fmtMoney(absN)}`;
    } else if (format === 'int') {
      formatted = `${sign}${Math.round(absN).toLocaleString('pt-BR')}`;
    } else {
      formatted = `${sign}${absN.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${suffix}`;
    }
    const rel = (delta.pct !== null && delta.pct !== undefined && format !== 'drawdown')
      ? ` <small class="mcs-card-sub">(${delta.pct > 0 ? '+' : ''}${delta.pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)</small>`
      : '';
    return `<span class="${cls}"><strong>${formatted}</strong></span>${rel}`;
  }

  function renderSimulationSection() {
    if (state.runningSimulation) {
      return `
        <section class="mcs-state-box">
          <div class="mcs-spinner"></div>
          <h3>Executando Simulação A (Sem Filtro) vs. Simulação B (Com Filtro)...</h3>
          <p>Processando candles históricos reais e aplicando a política de ciclo estritamente em D-1, sem look-ahead bias.</p>
        </section>
      `;
    }

    if (state.simError) {
      return `
        <section class="mcs-state-box">
          <h3>Não foi possível concluir a simulação</h3>
          <p>${esc(state.simError)}</p>
          <button type="button" class="mcs-cta" id="mcsRetrySimBtn">Tentar novamente</button>
        </section>
      `;
    }

    const activeSim = getFocusedSimResult();
    if (!activeSim) {
      return `
        <section class="mcs-state-box">
          <h3>Pronto para comparar o impacto do Ciclo de Mercado</h3>
          <p>Escolha o ano, o mercado, a estratégia e as regras do filtro acima, depois clique em <strong>Simular Ciclo e Estratégia</strong> para executar os cenários A (sem filtro) e B (com filtro) com os dados reais em cache.</p>
        </section>
      `;
    }

    const comp = activeSim.comparison;
    const mA = comp.scenarioA.metrics;
    const mB = comp.scenarioB.metrics;
    const d = comp.deltas;
    const p = comp.filterPolicy;
    const audit = comp.audit;
    const phaseRows = state.phaseViewMode === 'period'
      ? (state.phaseScenarioMode === 'B' ? comp.periodBreakdown.filtered : comp.periodBreakdown.unfiltered)
      : (state.phaseScenarioMode === 'B' ? comp.phaseBreakdown.filtered : comp.phaseBreakdown.unfiltered);

    return `
      ${renderAllMarketsComparisonStrip()}

      <section class="mcs-results-grid" aria-label="Comparativo entre cenários A e B">
        <!-- Painel Esquerdo: Comparativo A vs B -->
        <article class="mcs-card">
          <div class="mcs-card-head">
            <div>
              <h2 class="mcs-card-title">🎯 Resultado da Simulação — ${esc(comp.marketId)} (${esc(comp.year)})</h2>
              <span class="mcs-card-sub">${esc(comp.strategyLabel)} · ${activeSim.premises.symbolsEvaluated} ativos avaliados · ${activeSim.premises.tradingSessions} pregões</span>
            </div>
            <span class="mcs-badge-small">Mesmas premissas</span>
          </div>

          <div class="mcs-ab-heroes">
            <div class="mcs-ab-card">
              <div class="mcs-ab-eyebrow">Simulação A · Sem Filtro</div>
              <div class="mcs-ab-value ${valClass(mA.totalReturnPct)}">${esc(fmtPct(mA.totalReturnPct))}</div>
              <div class="mcs-ab-sub">${esc(fmtMoney(mA.netProfit))} · linha de base</div>
              <div class="mcs-ab-kpi-row">
                <div><small>Trades</small><b>${mA.totalTrades}</b></div>
                <div><small>Acerto</small><b>${esc(fmtPctUnsigned(mA.winRatePct))}</b></div>
                <div><small>Drawdown</small><b class="mcs-neg">${esc(fmtPct(mA.maxDrawdownPct))}</b></div>
              </div>
            </div>
            <div class="mcs-ab-card filtered">
              <div class="mcs-ab-eyebrow">Simulação B · Com Filtro</div>
              <div class="mcs-ab-value ${valClass(mB.totalReturnPct)}">${esc(fmtPct(mB.totalReturnPct))}</div>
              <div class="mcs-ab-sub">${esc(fmtMoney(mB.netProfit))} · ${esc(p.regimeMode === 'SMA20_ONLY' ? 'SMA 20' : p.regimeMode === 'SMA200_ONLY' ? 'SMA 200' : 'SMA 20+200')} · A:${esc(p.UP === 'ALLOW' ? '✓' : p.UP === 'REDUCE' ? '½' : '✕')} L:${esc(p.SIDEWAYS === 'ALLOW' ? '✓' : p.SIDEWAYS === 'REDUCE' ? '½' : '✕')} B:${esc(p.DOWN === 'ALLOW' ? '✓' : p.DOWN === 'REDUCE' ? '½' : '✕')}</div>
              <div class="mcs-ab-kpi-row">
                <div><small>Trades</small><b>${mB.totalTrades}</b></div>
                <div><small>Acerto</small><b>${esc(fmtPctUnsigned(mB.winRatePct))}</b></div>
                <div><small>Drawdown</small><b class="mcs-neg">${esc(fmtPct(mB.maxDrawdownPct))}</b></div>
              </div>
            </div>
          </div>

          <div class="mcs-table-wrap">
            <table class="mcs-table">
              <thead>
                <tr>
                  <th>Métrica</th>
                  <th class="num">Sem Filtro (A)</th>
                  <th class="num">Com Filtro (B)</th>
                  <th class="num">Diferença (B − A)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Retorno acumulado</td>
                  <td class="num ${valClass(mA.totalReturnPct)}"><strong>${esc(fmtPct(mA.totalReturnPct))}</strong></td>
                  <td class="num ${valClass(mB.totalReturnPct)}"><strong>${esc(fmtPct(mB.totalReturnPct))}</strong></td>
                  <td class="num">${renderDeltaCell(d.totalReturnPct, ' p.p.')}</td>
                </tr>
                <tr>
                  <td>Resultado líquido</td>
                  <td class="num ${valClass(mA.netProfit)}">${esc(fmtMoney(mA.netProfit))}</td>
                  <td class="num ${valClass(mB.netProfit)}">${esc(fmtMoney(mB.netProfit))}</td>
                  <td class="num">${renderDeltaCell(d.netProfit, { format: 'currency' })}</td>
                </tr>
                <tr>
                  <td>Operações executadas</td>
                  <td class="num">${mA.totalTrades}</td>
                  <td class="num">${mB.totalTrades}</td>
                  <td class="num">${renderDeltaCell(d.totalTrades, { format: 'int' })}</td>
                </tr>
                <tr>
                  <td>Taxa de acerto</td>
                  <td class="num">${esc(fmtPctUnsigned(mA.winRatePct))}</td>
                  <td class="num">${esc(fmtPctUnsigned(mB.winRatePct))}</td>
                  <td class="num">${renderDeltaCell(d.winRatePct, { suffix: ' p.p.' })}</td>
                </tr>
                <tr>
                  <td>Profit Factor</td>
                  <td class="num">${esc(fmtRatio(mA.profitFactor))}</td>
                  <td class="num">${esc(fmtRatio(mB.profitFactor))}</td>
                  <td class="num">${renderDeltaCell(d.profitFactor, { suffix: '' })}</td>
                </tr>
                <tr>
                  <td>Drawdown máximo</td>
                  <td class="num mcs-neg">${esc(fmtPct(mA.maxDrawdownPct))}</td>
                  <td class="num mcs-neg">${esc(fmtPct(mB.maxDrawdownPct))}</td>
                  <td class="num">${renderDeltaCell({ abs: d.maxDrawdownPct.abs !== null ? Math.abs(mB.maxDrawdownPct) - Math.abs(mA.maxDrawdownPct) : null, pct: null }, { suffix: ' p.p.', invertGood: true, format: 'drawdown' })}</td>
                </tr>
                <tr>
                  <td>Expectativa / operação</td>
                  <td class="num ${valClass(mA.expectancyAmount)}">${esc(fmtMoney(mA.expectancyAmount))}</td>
                  <td class="num ${valClass(mB.expectancyAmount)}">${esc(fmtMoney(mB.expectancyAmount))}</td>
                  <td class="num">${renderDeltaCell(d.expectancyAmount, { format: 'currency' })}</td>
                </tr>
                <tr>
                  <td>Exposição (tempo posicionado)</td>
                  <td class="num">${esc(fmtPctUnsigned(mA.exposurePct))}</td>
                  <td class="num">${esc(fmtPctUnsigned(mB.exposurePct))}</td>
                  <td class="num">${renderDeltaCell(d.exposurePct, { suffix: ' p.p.' })}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <details class="mcs-audit-details" id="mcsAuditDetails">
            <summary id="mcsAuditSummary" aria-expanded="false">
              <span>Log do Filtro: ${audit.blockedSignalsCount} bloqueados · ${audit.reducedSignalsCount} reduzidos · ${audit.acceptedSignalsCount} aceitos</span>
              <span class="mcs-badge-small" id="mcsAuditToggleLabel">Ver detalhes</span>
            </summary>
            <div class="mcs-audit-stats">
              <span class="mcs-audit-pill">Trades bloqueados (que executaram em A): <strong>${audit.blockedTradesCount}</strong></span>
              <span class="mcs-audit-pill">Resultado desses trades em A: <strong class="${valClass(audit.opportunityCostNetPnl)}">${esc(fmtMoney(audit.opportunityCostNetPnl))} (${esc(fmtPct(audit.opportunityCostReturnPct))})</strong></span>
            </div>
            ${audit.decisions.length === 0
              ? `<p class="mcs-card-sub">Nenhum sinal foi bloqueado ou reduzido com a política atual neste período.</p>`
              : `
                <div class="mcs-table-wrap" style="max-height:220px;overflow-y:auto">
                  <table class="mcs-table">
                    <thead>
                      <tr>
                        <th>Ativo</th>
                        <th>Sinal (D-1)</th>
                        <th>Regime</th>
                        <th>Ação</th>
                        <th>Motivo</th>
                        <th class="num">Resultado em A</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${audit.decisions.slice(0, 60).map(dec => `
                        <tr>
                          <td><strong>${esc(dec.symbol)}</strong></td>
                          <td>${fmtDateBr(dec.signalDate)}</td>
                          <td><span class="mcs-phase-pill ${regimeCssKey(dec.regime)}">${esc(dec.regimeLabel)}</span></td>
                          <td>${esc(dec.actionLabel)}</td>
                          <td>${esc(dec.reason)}</td>
                          <td class="num ${dec.hadBaselineTrade ? valClass(dec.baselineNetPnl) : 'mcs-neu'}">
                            ${dec.hadBaselineTrade ? esc(fmtMoney(dec.baselineNetPnl)) : 'Não ativou'}
                          </td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              `}
          </details>
        </article>

        <!-- Painel Direito: Performance por Fase do Ciclo -->
        <article class="mcs-card">
          <div class="mcs-card-head">
            <div>
              <h2 class="mcs-card-title">📊 Performance por Fase do Ciclo</h2>
              <span class="mcs-card-sub">Agrupamento pelo regime vigente na data do sinal (D-1)</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <div class="mcs-tab-group">
                <button type="button" class="mcs-tab-btn ${state.phaseViewMode === 'phase' ? 'active' : ''}" data-phase-view="phase">Por Fase</button>
                <button type="button" class="mcs-tab-btn ${state.phaseViewMode === 'period' ? 'active' : ''}" data-phase-view="period">Por Período</button>
              </div>
              <div class="mcs-tab-group">
                <button type="button" class="mcs-tab-btn ${state.phaseScenarioMode === 'A' ? 'active' : ''}" data-phase-scenario="A">Sem Filtro</button>
                <button type="button" class="mcs-tab-btn ${state.phaseScenarioMode === 'B' ? 'active' : ''}" data-phase-scenario="B">Com Filtro</button>
              </div>
            </div>
          </div>

          <div class="mcs-table-wrap">
            <table class="mcs-table">
              <thead>
                <tr>
                  <th>Fase do Ciclo</th>
                  <th class="num">Retorno</th>
                  <th class="num">Trades</th>
                  <th class="num">Taxa de Acerto</th>
                  <th class="num">Fator de Lucro</th>
                  <th class="num">Expect./Op.</th>
                  <th class="num">DD Local</th>
                </tr>
              </thead>
              <tbody>
                ${phaseRows.map(r => `
                  <tr>
                    <td>
                      <span class="mcs-phase-pill ${regimeCssKey(r.regime)}">${esc(r.arrow)} ${esc(r.label)}</span>
                    </td>
                    <td class="num ${r.trades > 0 ? valClass(r.returnPct) : 'mcs-neu'}"><strong>${r.trades > 0 ? esc(fmtPct(r.returnPct)) : '—'}</strong></td>
                    <td class="num">${r.trades}</td>
                    <td class="num">${r.trades > 0 ? esc(fmtPctUnsigned(r.winRatePct)) : '—'}</td>
                    <td class="num">${r.trades > 0 ? esc(fmtRatio(r.profitFactor)) : '—'}</td>
                    <td class="num ${r.trades > 0 ? valClass(r.expectancyAmount) : 'mcs-neu'}">${r.trades > 0 ? esc(fmtMoney(r.expectancyAmount)) : '—'}</td>
                    <td class="num ${r.trades > 0 ? 'mcs-neg' : 'mcs-neu'}">${r.trades > 0 ? esc(fmtPct(r.maxDrawdownContribPct)) : '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <p class="mcs-sample-note">
            Fases com menos de 30 operações exibem alta variância estatística e devem ser interpretadas em conjunto com outros anos antes de qualquer conclusão operacional.
          </p>
        </article>
      </section>

      <section class="mcs-bottom-grid" aria-label="Insights e Conclusão">
        <article class="mcs-card">
          <div class="mcs-card-head">
            <h2 class="mcs-card-title">💡 Principais Insights</h2>
            <span class="mcs-card-sub">Descritivos · dados reais</span>
          </div>
          <ul class="mcs-insight-list">
            ${(comp.insights || []).map(item => `
              <li class="mcs-insight-item">
                <span class="mcs-insight-dot ${esc(item.kind || 'neutral')}">${item.kind === 'good' ? '✓' : item.kind === 'warn' ? '!' : 'i'}</span>
                <span>${esc(item.text)}</span>
              </li>
            `).join('')}
          </ul>
        </article>

        <article class="mcs-card mcs-conclusion-card">
          <div class="mcs-card-head">
            <h2 class="mcs-card-title">📈 Conclusão</h2>
            <span class="mcs-card-sub">${esc(comp.marketId)} · ${esc(comp.year)}</span>
          </div>
          <p class="mcs-conclusion-text">${esc(comp.conclusion)}</p>
          <p class="mcs-sample-note">
            Capital inicial: ${esc(fmtMoney(activeSim.premises.initialCapital))} · Risco/op.: ${activeSim.premises.riskPerTradePct}% · Slippage: ${activeSim.premises.slippagePct}% · Sem alteração automática das regras originais da estratégia.
          </p>
        </article>
      </section>
    `;
  }

  function render() {
    const container = document.getElementById(ROOT_ID);
    if (!container) return;

    if (state.loadingOverview && !state.overview) {
      container.innerHTML = `
        <div class="mcs-shell">
          ${renderHero()}
          <section class="mcs-state-box">
            <div class="mcs-spinner"></div>
            <h3>Carregando ciclos históricos reais...</h3>
            <p>Lendo séries oficiais em cache (IBOV, IFIX, BDRX) e calculando médias móveis SMA 20 e SMA 200.</p>
          </section>
        </div>
      `;
      return;
    }

    if (state.error && !state.overview) {
      container.innerHTML = `
        <div class="mcs-shell">
          ${renderHero()}
          <section class="mcs-state-box">
            <h3>Erro ao carregar dados do Ciclo de Mercado</h3>
            <p>${esc(state.error)}</p>
            <button type="button" class="mcs-cta" id="mcsRetryOverviewBtn">Recarregar dados</button>
          </section>
        </div>
      `;
      document.getElementById('mcsRetryOverviewBtn')?.addEventListener('click', () => loadOverview(state.selectedYear));
      return;
    }

    container.innerHTML = `
      <div class="mcs-shell">
        ${renderHero()}
        ${renderToolbar()}
        ${renderCoverageBanner()}
        ${renderMainGrid()}
        ${renderMethodologyStrip()}
        ${renderSimulationSection()}
      </div>
    `;

    bindEvents(container);
  }

  function bindEvents(container) {
    document.getElementById('mcsYearSelect')?.addEventListener('change', (e) => {
      const nextYear = Number(e.target.value);
      state.selectedYear = nextYear;
      state.selectedPeriodId = null;
      state.simulation = null;
      loadOverview(nextYear);
    });

    document.getElementById('mcsMarketSelect')?.addEventListener('change', (e) => {
      state.selectedMarket = e.target.value;
      if (state.selectedMarket !== 'ALL') {
        state.focusedMarketId = state.selectedMarket;
        state.selectedPeriodId = null;
      }
      render();
    });

    document.getElementById('mcsStrategySelect')?.addEventListener('change', (e) => {
      state.selectedScenarioId = e.target.value;
    });

    document.getElementById('mcsPolicyToggleBtn')?.addEventListener('click', () => {
      state.showPolicyPanel = !state.showPolicyPanel;
      render();
    });

    document.getElementById('mcsRegimeModeSelect')?.addEventListener('change', (e) => {
      state.filterPolicy.regimeMode = e.target.value;
      if (e.target.value === 'SMA20_ONLY') state.showSma20 = true;
      if (e.target.value === 'SMA200_ONLY') state.showSma200 = true;
      if (e.target.value === 'SMA20_AND_SMA200') {
        state.showSma20 = true;
        state.showSma200 = true;
      }
      state.selectedPeriodId = null;
      state.simulation = null;
      loadOverview(state.selectedYear);
    });
    document.getElementById('mcsPolicyUp')?.addEventListener('change', (e) => { state.filterPolicy.UP = e.target.value; });
    document.getElementById('mcsPolicySideways')?.addEventListener('change', (e) => { state.filterPolicy.SIDEWAYS = e.target.value; });
    document.getElementById('mcsPolicyDown')?.addEventListener('change', (e) => { state.filterPolicy.DOWN = e.target.value; });
    document.getElementById('mcsPositionPolicy')?.addEventListener('change', (e) => { state.selectedPositionPolicy = e.target.value; });
    document.getElementById('mcsConfirmDays')?.addEventListener('change', (e) => {
      const v = Math.max(1, Math.min(10, Math.round(Number(e.target.value) || 3)));
      state.filterPolicy.confirmDays = v;
      loadOverview(state.selectedYear);
    });

    document.getElementById('mcsRunBtn')?.addEventListener('click', () => runSimulation());
    document.getElementById('mcsRetrySimBtn')?.addEventListener('click', () => runSimulation());

    document.getElementById('mcsToggleSma20Btn')?.addEventListener('click', () => {
      state.showSma20 = !state.showSma20;
      render();
    });

    document.getElementById('mcsToggleSma200Btn')?.addEventListener('click', () => {
      state.showSma200 = !state.showSma200;
      render();
    });

    container.querySelectorAll('[data-select-market]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-select-market');
        if (!id) return;
        state.focusedMarketId = id;
        if (state.selectedMarket !== 'ALL') state.selectedMarket = id;
        state.selectedPeriodId = null;
        render();
      });
    });

    container.querySelectorAll('[data-period-id]').forEach(el => {
      el.addEventListener('click', () => {
        const pid = el.getAttribute('data-period-id');
        state.selectedPeriodId = state.selectedPeriodId === pid ? null : pid;
        render();
      });
    });

    container.querySelectorAll('[data-phase-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.phaseViewMode = btn.getAttribute('data-phase-view');
        render();
      });
    });

    container.querySelectorAll('[data-phase-scenario]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.phaseScenarioMode = btn.getAttribute('data-phase-scenario');
        render();
      });
    });

    const auditDetails = document.getElementById('mcsAuditDetails');
    if (auditDetails) {
      auditDetails.addEventListener('toggle', () => {
        const sum = document.getElementById('mcsAuditSummary');
        const lbl = document.getElementById('mcsAuditToggleLabel');
        if (sum) sum.setAttribute('aria-expanded', auditDetails.open ? 'true' : 'false');
        if (lbl) lbl.textContent = auditDetails.open ? 'Ocultar detalhes' : 'Ver detalhes';
      });
    }

    bindChartHover();
  }

  function bindChartHover() {
    const svg = document.getElementById('mcsAnnualSvg');
    const overlay = document.getElementById('mcsHoverOverlay');
    const hoverLine = document.getElementById('mcsHoverLine');
    const hoverDot = document.getElementById('mcsHoverDot');
    const tooltip = document.getElementById('mcsChartTooltip');
    const wrap = document.getElementById('mcsChartWrap');
    const active = getFocusedMarketObj();
    if (!svg || !overlay || !tooltip || !wrap || !active || !Array.isArray(active.series) || active.series.length < 2) return;

    const series = active.series;
    const W = 760, H = 264, padL = 56, padR = 16, padT = 14, padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const priceVals = series.map(p => p.close);
    if (state.showSma20) {
      for (const p of series) if (Number.isFinite(p.sma20)) priceVals.push(p.sma20);
    }
    if (state.showSma200) {
      for (const p of series) if (Number.isFinite(p.sma200)) priceVals.push(p.sma200);
    }
    const rawMin = Math.min(...priceVals);
    const rawMax = Math.max(...priceVals);
    const margin = Math.max((rawMax - rawMin) * 0.08, rawMax * 0.015, 1);
    const minY = rawMin - margin;
    const spanY = Math.max(1e-6, (rawMax + margin) - minY);
    const regimeNames = { UP: 'Alta (Tendência)', SIDEWAYS: 'Lateral (Consolidação)', DOWN: 'Baixa (Correção)', INSUFFICIENT_DATA: 'Sem Classificação' };

    overlay.addEventListener('mousemove', (evt) => {
      const rect = svg.getBoundingClientRect();
      const relX = ((evt.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const clamped = Math.max(padL, Math.min(W - padR, relX));
      const idx = Math.round(((clamped - padL) / plotW) * (series.length - 1));
      const pt = series[Math.max(0, Math.min(series.length - 1, idx))];
      if (!pt) return;

      const x = padL + (idx / Math.max(1, series.length - 1)) * plotW;
      const y = padT + (1 - (pt.close - minY) / spanY) * plotH;

      hoverLine.setAttribute('x1', x.toFixed(1));
      hoverLine.setAttribute('x2', x.toFixed(1));
      hoverLine.style.display = '';
      hoverDot.setAttribute('cx', x.toFixed(1));
      hoverDot.setAttribute('cy', y.toFixed(1));
      hoverDot.style.display = '';

      tooltip.innerHTML = `
        <div class="mcs-tt-date">${fmtDateBr(pt.date)}</div>
        <div class="mcs-tt-row"><span>Regime</span><b>${esc(regimeNames[pt.regime] || pt.regime)}</b></div>
        <div class="mcs-tt-row"><span>Fechamento</span><b>${esc(fmtIndex(pt.close))}</b></div>
        <div class="mcs-tt-row"><span>SMA 20</span><b>${esc(fmtIndex(pt.sma20))}</b></div>
        <div class="mcs-tt-row"><span>SMA 200</span><b>${esc(fmtIndex(pt.sma200))}</b></div>
      `;
      tooltip.classList.add('visible');

      const wrapRect = wrap.getBoundingClientRect();
      const cursorPxX = evt.clientX - wrapRect.left;
      const leftPos = cursorPxX > wrapRect.width * 0.62 ? Math.max(8, cursorPxX - 210) : Math.min(wrapRect.width - 208, cursorPxX + 14);
      tooltip.style.left = `${leftPos}px`;
      tooltip.style.top = '16px';
    });

    overlay.addEventListener('mouseleave', () => {
      hoverLine.style.display = 'none';
      hoverDot.style.display = 'none';
      tooltip.classList.remove('visible');
    });
  }

  async function loadOverview(year = null) {
    state.loadingOverview = true;
    state.error = null;
    render();
    try {
      const params = new URLSearchParams();
      if (year !== null && year !== undefined && year !== '') params.set('year', String(year));
      if (state.filterPolicy.confirmDays) params.set('confirmDays', String(state.filterPolicy.confirmDays));
      if (state.filterPolicy.regimeMode) params.set('regimeMode', String(state.filterPolicy.regimeMode));
      const data = await apiRequest(`${API_OVERVIEW}?${params.toString()}`);
      state.overview = data;
      state.selectedYear = data.selectedYear;
      if (data.markets?.length && !data.markets.some(m => m.id === state.focusedMarketId)) {
        state.focusedMarketId = data.markets[0].id;
      }
      if (state.selectedMarket !== 'ALL' && !data.markets.some(m => m.id === state.selectedMarket)) {
        state.selectedMarket = data.markets[0]?.id || 'IBOV';
      }
    } catch (err) {
      state.error = err?.message || 'Não foi possível carregar os dados históricos em cache.';
    } finally {
      state.loadingOverview = false;
      render();
    }
  }

  async function runSimulation() {
    if (!state.overview) return;
    state.runningSimulation = true;
    state.simError = null;
    render();
    try {
      const data = await apiRequest(API_SIMULATE, {
        method: 'POST',
        body: {
          year: state.selectedYear,
          marketId: state.selectedMarket,
          scenarioId: state.selectedScenarioId,
          positionPolicy: state.selectedPositionPolicy,
          filterPolicy: state.filterPolicy
        }
      });
      state.simulation = data;
      if (data.primaryMarketId && state.selectedMarket === 'ALL' && !data.resultsByMarket[state.focusedMarketId]) {
        state.focusedMarketId = data.primaryMarketId;
      }
    } catch (err) {
      state.simError = err?.message || 'Erro ao executar a simulação comparativa.';
    } finally {
      state.runningSimulation = false;
      render();
    }
  }

  async function initAndRender() {
    if (!state.initialized) {
      state.initialized = true;
      await loadOverview(null);
      if (state.overview && !state.error) {
        // Executa automaticamente a primeira simulação real do ano mais recente para entrega imediata
        runSimulation();
      }
      return;
    }
    render();
  }

  root.MarketCycleSimulator = {
    render: initAndRender,
    reload: () => loadOverview(state.selectedYear),
    runSimulation,
    getState: () => ({ ...state })
  };
  root.renderMarketCycleSimulator = initAndRender;
})(typeof window !== 'undefined' ? window : globalThis);
