/**
 * HEALTHY TREND TRADER — PAINEL INDEPENDENTE DE PRICE ACTION NA TRADING RUBRIC (FASE 1)
 *
 * Exibe a leitura qualitativa de Price Action (Diário) dentro da Etapa 2
 * (Qualidade do Cenário), logo abaixo do Orçamento de Risco pelo Grade,
 * sem alterar nota, grade, bloqueios ou Risk Budget.
 */
(function (root) {
  'use strict';

  let lastRequestedSymbol = '';
  let lastObservedInputVal = '';
  let debounceTimer = null;

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateBr(iso) {
    if (!iso || typeof iso !== 'string') return '—';
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : esc(iso);
  }

  function toneColors(tone) {
    if (tone === 'good') return { className: 'tone-good', bar: '#16a34a' };
    if (tone === 'neutral') return { className: 'tone-neutral', bar: '#71717a' };
    if (tone === 'warn') return { className: 'tone-warn', bar: '#d97706' };
    if (tone === 'bad') return { className: 'tone-bad', bar: '#dc2626' };
    return { className: 'tone-insufficient', bar: '#71717a' };
  }

  function buildPanelHtml(diagnosis, options = {}) {
    if (options.loading) {
      return `
        <aside class="pa-rubric-box pa-rubric-loading" aria-label="Diagnóstico Independente de Price Action">
          <div class="pa-header">
            <span class="pa-eyebrow">PRICE ACTION · DIÁRIO (FASE 1)</span>
            <span class="pa-impact-pill">Sem impacto na Grade / Risk Budget</span>
          </div>
          <div class="pa-summary-text">
            Avaliando estrutura de candles e pivôs de <strong>${esc(options.symbol || 'ativo')}</strong> no gráfico Diário…
          </div>
        </aside>
      `;
    }

    if (!diagnosis) {
      return `
        <aside class="pa-rubric-box pa-rubric-empty" aria-label="Diagnóstico Independente de Price Action">
          <div class="pa-header">
            <strong class="pa-eyebrow">Price Action · Diário (Fase 1)</strong>
            <span class="pa-impact-pill">Sem impacto na Grade / Risk Budget</span>
          </div>
          <div class="pa-summary-text">
            Selecione um ativo na Etapa 1 para exibir e registrar a fotografia qualitativa de Price Action na avaliação.
          </div>
        </aside>
      `;
    }

    const isOk = diagnosis.status === 'OK' && Number.isFinite(Number(diagnosis.score));
    const tone = isOk ? (diagnosis.classificationMeta?.tone || 'neutral') : 'insufficient';
    const c = toneColors(tone);
    const scoreText = isOk ? `${Math.round(Number(diagnosis.score))}/100` : '—/100';
    const labelText = isOk ? diagnosis.classification : 'Dados Insuficientes';
    const barWidth = isOk ? Math.max(0, Math.min(100, Math.round(Number(diagnosis.score)))) : 0;
    const dims = Array.isArray(diagnosis.dimensionBreakdown) ? diagnosis.dimensionBreakdown : [];
    const pos = diagnosis.evidences?.positive?.[0] || null;
    const neg = diagnosis.evidences?.negative?.[0] || null;

    return `
      <aside class="pa-rubric-box ${c.className}" aria-label="Diagnóstico Independente de Price Action" style="--pa-accent:${c.bar};">
        <div class="pa-header">
          <div class="pa-eyebrow">
            PRICE ACTION · DIÁRIO (FASE 1 — REGISTRO INDEPENDENTE)
          </div>
          <span class="pa-impact-pill">
            Sem impacto na Grade / Risk Budget
          </span>
        </div>

        <div class="pa-summary-row">
          <div class="pa-summary-main">
            <strong class="pa-symbol">${esc(diagnosis.symbol || 'Ativo')}</strong>
            <span class="pa-score">${esc(scoreText)}</span>
            <span class="pa-badge ${c.className}">
              ${esc(labelText)}
            </span>
          </div>
          <span class="pa-phase">
            Fase: <strong>${esc(diagnosis.phaseLabel || '—')}</strong> · Ref. ${esc(formatDateBr(diagnosis.date))}
          </span>
        </div>

        <div class="pa-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${barWidth}">
          <div class="pa-progress-fill ${c.className}" style="width:${barWidth}%;"></div>
        </div>

        <p class="pa-summary-text">
          ${esc(diagnosis.naturalSummary || '')}
        </p>

        ${dims.length > 0 ? `
          <div class="pa-dims-grid">
            ${dims.map((d) => `
              <div class="pa-dim-card" title="${esc(d.title)}: ${d.score}/100 (${esc(d.classification)})">
                <div class="pa-dim-label">${esc(d.title.split(' ')[0])}</div>
                <div class="pa-dim-score">${d.score}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${(pos || neg) ? `
          <div class="pa-evidences">
            ${pos ? `<div class="pa-evidence-pos"><strong>✓</strong> <span>${esc(pos)}</span></div>` : ''}
            ${neg ? `<div class="pa-evidence-neg"><strong>!</strong> <span>${esc(neg)}</span></div>` : ''}
          </div>
        ` : ''}

        <div class="pa-footnote">
          Fotografia histórica gravada na entrada para estatísticas (Fase 3). Bloqueios obrigatórios permanecem soberanos.
        </div>
      </aside>
    `;
  }

  function ensureHostInsideRubricStage() {
    if (typeof document === 'undefined') return null;
    const stage = document.getElementById('tradeRubricStage');
    const inlineExp = stage?.querySelector('.rubric-experience-inline') || stage?.querySelector('.rubric-experience');
    const riskBase = inlineExp?.querySelector('.rubric-risk-base') || stage?.querySelector('.rubric-risk-base');

    let host = document.getElementById('priceActionRubricIndependentPanel');
    if (riskBase && riskBase.parentElement) {
      if (!host) {
        host = document.createElement('div');
        host.id = 'priceActionRubricIndependentPanel';
      }
      if (host.previousElementSibling !== riskBase) {
        riskBase.insertAdjacentElement('afterend', host);
      }
      return host;
    }

    if (inlineExp) {
      if (!host) {
        host = document.createElement('div');
        host.id = 'priceActionRubricIndependentPanel';
      }
      if (host.parentElement !== inlineExp) {
        inlineExp.appendChild(host);
      }
      return host;
    }

    const fallback = document.getElementById('tradingRubric');
    if (fallback && fallback.parentElement) {
      if (!host) {
        host = document.createElement('div');
        host.id = 'priceActionRubricIndependentPanel';
        fallback.insertAdjacentElement('afterend', host);
      }
      return host;
    }
    return null;
  }

  function renderBesideRubric(diagnosis, options = {}) {
    const host = ensureHostInsideRubricStage();
    if (!host) return;
    host.innerHTML = buildPanelHtml(diagnosis, options);
  }

  async function fetchJsonViaAppClient(apiPath) {
    if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
      return root.healthyTrendApi.request(apiPath, { method: 'GET' });
    }
    const base = (typeof root.API_BASE_URL === 'string' && root.API_BASE_URL)
      ? root.API_BASE_URL.replace(/\/$/, '')
      : '';
    const res = await fetch(`${base}${apiPath}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function refreshForSymbol(rawSymbol, force = false) {
    const symbol = String(rawSymbol || '').trim().toUpperCase();
    lastObservedInputVal = symbol;
    if (!symbol || symbol.length < 3) {
      root.currentTradePriceAction = null;
      renderBesideRubric(null);
      return;
    }
    if (!force && root.currentTradePriceAction && String(root.currentTradePriceAction.symbol || '').toUpperCase() === symbol) {
      renderBesideRubric(root.currentTradePriceAction);
      return;
    }
    lastRequestedSymbol = symbol;
    renderBesideRubric(null, { loading: true, symbol });

    let diag = null;
    // 1. Tenta o endpoint dedicado /api/price-action/diagnose usando o cliente oficial do app
    try {
      const remoteDiag = await fetchJsonViaAppClient(`/api/price-action/diagnose?symbol=${encodeURIComponent(symbol)}&persist=false`);
      if (remoteDiag && typeof remoteDiag === 'object' && remoteDiag.status) {
        diag = remoteDiag;
      }
    } catch {
      // Fallback abaixo caso o backend ainda não tenha sido reiniciado ou rota não esteja disponível
    }

    // 2. Fallback resiliente: usa /api/market-data/ticker-chart + motor local PriceActionEngineModel (mesmo cálculo determinístico)
    if (!diag && root.PriceActionEngineModel && typeof root.PriceActionEngineModel.diagnosePriceAction === 'function') {
      try {
        const chartData = await fetchJsonViaAppClient(`/api/market-data/ticker-chart?ticker=${encodeURIComponent(symbol)}`);
        if (chartData && Array.isArray(chartData.ohlc)) {
          diag = root.PriceActionEngineModel.diagnosePriceAction(chartData.ohlc, { symbol });
        }
      } catch {
        // Segue para estado explícito de dados indisponíveis
      }
    }

    if (lastRequestedSymbol !== symbol) return;

    if (diag) {
      root.currentTradePriceAction = diag;
      renderBesideRubric(diag);
      return;
    }

    // Nunca finge que "nenhum ativo foi selecionado" quando o usuário já selecionou um ticker
    const fallbackDiag = root.PriceActionEngineModel && typeof root.PriceActionEngineModel.diagnosePriceAction === 'function'
      ? root.PriceActionEngineModel.diagnosePriceAction([], { symbol })
      : {
          status: 'INSUFFICIENT_DATA',
          symbol,
          date: null,
          score: null,
          classification: 'Dados Insuficientes',
          phaseLabel: 'Indeterminada',
          confidence: { label: 'Insuficiente' },
          naturalSummary: `Histórico diário indisponível no momento para ${symbol}.`
        };
    root.currentTradePriceAction = fallbackDiag;
    renderBesideRubric(fallbackDiag);
  }

  function findNewTradeAssetInput() {
    if (typeof document === 'undefined') return null;
    const direct = document.getElementById('tradeAsset');
    if (direct) return direct;
    const section = document.getElementById('newtrade');
    if (!section) return null;
    const byId = section.querySelector('#asset, #ntAsset');
    if (byId) return byId;
    const labels = [...section.querySelectorAll('.field label')];
    const assetLabel = labels.find((l) => /^ativo$/i.test(String(l.textContent || '').trim()));
    return assetLabel?.parentElement?.querySelector('input, select') || null;
  }

  function syncFromCurrentAssetInput() {
    const input = findNewTradeAssetInput();
    if (!input) {
      renderBesideRubric(root.currentTradePriceAction || null);
      return;
    }
    if (!input.dataset.paBound) {
      input.dataset.paBound = 'true';
      const trigger = () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => refreshForSymbol(input.value), 220);
      };
      input.addEventListener('change', trigger);
      input.addEventListener('blur', trigger);
      input.addEventListener('input', trigger);
    }
    const val = String(input.value || '').trim().toUpperCase();
    if (val.length >= 3) {
      if (val !== lastObservedInputVal || !document.getElementById('priceActionRubricIndependentPanel')) {
        refreshForSymbol(val);
      }
    } else if (!document.getElementById('priceActionRubricIndependentPanel')) {
      renderBesideRubric(null);
    }
  }

  function initAutoBinding() {
    if (typeof document === 'undefined') return;
    const boot = () => {
      syncFromCurrentAssetInput();
      // Observa seleções programáticas feitas pelo combobox customizado de ativos no #newtrade
      const section = document.getElementById('newtrade');
      if (section && !section.dataset.paClickSyncBound) {
        section.dataset.paClickSyncBound = 'true';
        section.addEventListener('click', () => {
          setTimeout(syncFromCurrentAssetInput, 120);
        });
      }
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 180));
    } else {
      setTimeout(boot, 180);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('healthyTrend:navigate', (e) => {
        if (e?.detail?.page === 'newtrade' || e?.detail === 'newtrade') {
          setTimeout(boot, 120);
        }
      });
    }
  }

  initAutoBinding();

  root.PriceActionRubricPanel = {
    buildPanelHtml,
    renderBesideRubric,
    refreshForSymbol
  };
})(typeof window !== 'undefined' ? window : globalThis);
