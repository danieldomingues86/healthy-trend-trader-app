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
    if (tone === 'good') return { bg: 'rgba(16,185,129,0.18)', fg: '#6ee7b7', bar: '#10b981', border: 'rgba(16,185,129,0.38)' };
    if (tone === 'neutral') return { bg: 'rgba(148,163,184,0.18)', fg: '#cbd5e1', bar: '#94a3b8', border: 'rgba(148,163,184,0.34)' };
    if (tone === 'warn') return { bg: 'rgba(245,158,11,0.20)', fg: '#fcd34d', bar: '#f59e0b', border: 'rgba(245,158,11,0.40)' };
    if (tone === 'bad') return { bg: 'rgba(239,68,68,0.20)', fg: '#fca5a5', bar: '#ef4444', border: 'rgba(239,68,68,0.40)' };
    return { bg: 'rgba(148,163,184,0.16)', fg: '#cbd5e1', bar: '#64748b', border: 'rgba(148,163,184,0.30)' };
  }

  function buildPanelHtml(diagnosis, options = {}) {
    if (options.loading) {
      return `
        <aside class="pa-rubric-box" aria-label="Diagnóstico Independente de Price Action" style="margin:12px 16px 16px;padding:13px 15px;border-radius:14px;border:1px solid rgba(119,242,179,0.22);background:rgba(7,22,15,0.62);color:#e6f4ec;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#86efac;">
              PRICE ACTION · DIÁRIO (FASE 1)
            </span>
            <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,0.08);color:#cbe5d6;">
              Sem impacto na Grade / Risk Budget
            </span>
          </div>
          <div style="margin-top:6px;font-size:12px;color:#b7d6c5;">
            Avaliando estrutura de candles e pivôs de <strong>${esc(options.symbol || 'ativo')}</strong> no gráfico Diário…
          </div>
        </aside>
      `;
    }

    if (!diagnosis) {
      return `
        <aside class="pa-rubric-box" aria-label="Diagnóstico Independente de Price Action" style="margin:12px 16px 16px;padding:13px 15px;border-radius:14px;border:1px dashed rgba(134,239,172,0.28);background:rgba(7,22,15,0.55);color:#cbe5d6;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            <strong style="font-size:10.5px;letter-spacing:0.07em;text-transform:uppercase;color:#86efac;">Price Action · Diário (Fase 1)</strong>
            <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,0.08);color:#cbe5d6;">Sem impacto na Grade / Risk Budget</span>
          </div>
          <div style="font-size:12px;color:#9fc2ae;line-height:1.4;">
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
      <aside class="pa-rubric-box" aria-label="Diagnóstico Independente de Price Action" style="margin:12px 16px 16px;padding:14px 16px;border-radius:14px;border:1px solid ${c.border};border-left:3.5px solid ${c.bar};background:rgba(7,22,15,0.68);color:#eff8f1;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#86efac;">
            PRICE ACTION · DIÁRIO (FASE 1 — REGISTRO INDEPENDENTE)
          </div>
          <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,0.08);color:#d1fae5;border:1px solid rgba(255,255,255,0.12);">
            Sem impacto na Grade / Risk Budget
          </span>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:9px;flex-wrap:wrap;">
            <strong style="font-size:14px;color:#ffffff;">${esc(diagnosis.symbol || 'Ativo')}</strong>
            <span style="font-size:21px;font-weight:900;font-variant-numeric:tabular-nums;color:#ffffff;line-height:1;">${esc(scoreText)}</span>
            <span style="display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:800;background:${c.bg};color:${c.fg};border:1px solid ${c.border};text-transform:uppercase;letter-spacing:0.03em;">
              ${esc(labelText)}
            </span>
          </div>
          <span style="font-size:11px;color:#a7cbb7;">
            Fase: <strong style="color:#ffffff;">${esc(diagnosis.phaseLabel || '—')}</strong> · Ref. ${esc(formatDateBr(diagnosis.date))}
          </span>
        </div>

        <div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${barWidth}" style="width:100%;height:7px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;margin-bottom:9px;">
          <div style="width:${barWidth}%;height:100%;border-radius:999px;background:${c.bar};transition:width .25s ease;"></div>
        </div>

        <p style="margin:0 0 9px 0;font-size:12px;line-height:1.45;color:#dff2e7;">
          ${esc(diagnosis.naturalSummary || '')}
        </p>

        ${dims.length > 0 ? `
          <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin-bottom:9px;">
            ${dims.map((d) => `
              <div style="padding:5px 6px;border-radius:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.09);text-align:center;" title="${esc(d.title)}: ${d.score}/100 (${esc(d.classification)})">
                <div style="font-size:9px;font-weight:700;text-transform:uppercase;color:#9cc4ae;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(d.title.split(' ')[0])}</div>
                <div style="font-size:12px;font-weight:800;color:#ffffff;font-variant-numeric:tabular-nums;margin-top:1px;">${d.score}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${(pos || neg) ? `
          <div style="display:flex;flex-direction:column;gap:3px;font-size:11px;line-height:1.4;padding-top:7px;border-top:1px dashed rgba(255,255,255,0.14);">
            ${pos ? `<div style="color:#86efac;"><strong>✓</strong> ${esc(pos)}</div>` : ''}
            ${neg ? `<div style="color:#fca5a5;"><strong>!</strong> ${esc(neg)}</div>` : ''}
          </div>
        ` : ''}

        <div style="margin-top:7px;font-size:10.5px;color:#8db59f;">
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
