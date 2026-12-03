/**
 * HEALTHY TREND TRADER — VISÃO "ANÁLISE DE PRICE ACTION" NO MÓDULO GRÁFICOS
 *
 * Renderiza:
 *  - Seletor de visão complementar (Contexto de Mercado vs. Análise de Price Action)
 *  - Widget Principal: Price Action Quality Score (0–100, barra proporcional, classificação e significado)
 *  - Diagnóstico em Linguagem Natural (fatores positivos, negativos, ponto de atenção, fase e confiança)
 *  - Widget Explicativo por Dimensão (5 dimensões com nota, barra, métricas e justificativas)
 *
 * Regra arquitetural: 100% dos cálculos e faixas vêm exclusivamente de PriceActionEngineModel.
 */
(function (root) {
  'use strict';

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateBr(isoDate) {
    if (!isoDate || typeof isoDate !== 'string') return '—';
    const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return escapeHtml(isoDate);
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  function getToneIcon(tone) {
    if (tone === 'good') {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    }
    if (tone === 'neutral') {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line></svg>';
    }
    if (tone === 'warn') {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';
    }
    if (tone === 'bad') {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
    }
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
  }

  function getPhaseTone(phase) {
    if (phase === 'EXPANSAO' || phase === 'CONTRACAO') return 'good';
    if (phase === 'CONSOLIDACAO') return 'neutral';
    if (phase === 'DETERIORACAO') return 'bad';
    return 'insufficient';
  }

  function evaluateForChart(tickerData) {
    if (!tickerData || !root.PriceActionEngineModel || typeof root.PriceActionEngineModel.diagnosePriceAction !== 'function') {
      return null;
    }
    const symbol = tickerData.tickerInfo?.symbol || '';
    const candles = Array.isArray(tickerData.ohlc) ? tickerData.ohlc : [];
    return root.PriceActionEngineModel.diagnosePriceAction(candles, { symbol });
  }

  function renderViewSwitcher(activeView, diagnosis) {
    const isPA = activeView === 'price-action';
    const isOk = diagnosis && diagnosis.status === 'OK' && diagnosis.score !== null;
    const tone = diagnosis?.classificationMeta?.tone || 'insufficient';
    const pillText = isOk
      ? `${diagnosis.score}/100 · ${diagnosis.classification}`
      : 'Dados insuficientes';

    return `
      <div class="tc-view-switcher-bar" role="region" aria-label="Modo de análise do gráfico">
        <div class="tc-view-tabs" role="tablist" aria-label="Visões da tela Gráficos">
          <button
            type="button"
            role="tab"
            id="tcTabContext"
            class="tc-view-tab ${!isPA ? 'is-active' : ''}"
            aria-selected="${!isPA ? 'true' : 'false'}"
            data-tc-view="context"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>
            <span>Contexto de Mercado</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tcTabPriceAction"
            class="tc-view-tab ${isPA ? 'is-active' : ''}"
            aria-selected="${isPA ? 'true' : 'false'}"
            data-tc-view="price-action"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            <span>Análise de Price Action</span>
            ${diagnosis ? `<span class="tc-view-tab-pill tone-${escapeHtml(tone)}">${escapeHtml(pillText)}</span>` : ''}
          </button>
        </div>
        <div class="tc-view-switcher-meta">
          <span class="tc-view-meta-badge">Gráfico Diário (1D)</span>
          <span class="tc-view-meta-note">${isPA ? 'Motor independente de Price Action · Candles e estrutura de pivôs' : 'Leitura de Contexto, Força Relativa, Ciclo e Rubric'}</span>
        </div>
      </div>
    `;
  }

  function renderHeroQualityWidget(diagnosis, tickerInfo, options = {}) {
    const showOverlay = options.showOverlay !== false;
    const symbol = diagnosis?.symbol || tickerInfo?.symbol || '—';
    const refDate = formatDateBr(diagnosis?.date || tickerInfo?.sessionDate);
    const timeframe = diagnosis?.timeframe || '1D';

    if (!diagnosis || diagnosis.status !== 'OK' || diagnosis.score === null) {
      const reason = diagnosis?.confidence?.reason || 'Histórico diário insuficiente para diagnosticar o comportamento do preço.';
      return `
        <section class="pa-hero-card tone-insufficient" aria-label="Price Action Quality Score">
          <div class="pa-hero-top">
            <div>
              <div class="pa-eyebrow">PRICE ACTION QUALITY SCORE</div>
              <h3 class="pa-hero-asset">${escapeHtml(symbol)} <span class="pa-hero-tf">· ${escapeHtml(timeframe)} · Ref. ${escapeHtml(refDate)}</span></h3>
            </div>
            <span class="pa-diagnostic-badge is-insufficient">Dados Insuficientes</span>
          </div>

          <div class="pa-score-stage">
            <div class="pa-score-number-wrap">
              <span class="pa-score-number">—</span>
              <span class="pa-score-denom">/100</span>
            </div>
            <div class="pa-class-pill tone-insufficient">
              ${getToneIcon('insufficient')}
              <span>Dados Insuficientes</span>
            </div>
          </div>

          <div class="pa-progress-block">
            <div class="pa-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Nota indisponível por dados insuficientes">
              <div class="pa-progress-fill tone-insufficient" style="width: 0%;"></div>
            </div>
          </div>

          <div class="pa-insufficient-box">
            <strong>Diagnóstico bloqueado por falta de histórico mínimo</strong>
            <p>${escapeHtml(reason)}</p>
            <span>O sistema não inventa pivôs, notas nem classificações quando o histórico diário é insuficiente.</span>
          </div>
        </section>
      `;
    }

    const score = diagnosis.score;
    const meta = diagnosis.classificationMeta || {};
    const tone = meta.tone || 'neutral';
    const phaseTone = getPhaseTone(diagnosis.phase);
    const bands = Array.isArray(diagnosis.classificationBands) ? diagnosis.classificationBands : [];
    const scaleStops = bands
      .map((b) => Number(b.min))
      .filter((v) => Number.isFinite(v) && v > 0 && v < 100)
      .sort((a, b) => a - b);

    return `
      <section class="pa-hero-card tone-${escapeHtml(tone)}" aria-label="Price Action Quality Score">
        <div class="pa-hero-top">
          <div>
            <div class="pa-eyebrow">PRICE ACTION QUALITY SCORE</div>
            <h3 class="pa-hero-asset">${escapeHtml(symbol)} <span class="pa-hero-tf">· Diário (${escapeHtml(timeframe)}) · Ref. ${escapeHtml(refDate)}</span></h3>
          </div>
          <span class="pa-diagnostic-badge is-calculated" title="Diagnóstico calculado deterministicamente pelo motor de Price Action no gráfico Diário">Diagnóstico Calculado</span>
        </div>

        <div class="pa-score-stage">
          <div class="pa-score-number-wrap">
            <span class="pa-score-number">${score}</span>
            <span class="pa-score-denom">/100</span>
          </div>
          <div class="pa-class-pill tone-${escapeHtml(tone)}">
            ${getToneIcon(tone)}
            <span>${escapeHtml(diagnosis.classification)}</span>
          </div>
        </div>

        <div class="pa-progress-block">
          <div
            class="pa-progress-track"
            role="progressbar"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow="${score}"
            aria-valuetext="${score} de 100 — ${escapeHtml(diagnosis.classification)}"
          >
            <div class="pa-progress-fill tone-${escapeHtml(tone)}" style="width: ${score}%;"></div>
            ${scaleStops.map((stop) => `<span class="pa-progress-tick" style="left: ${stop}%;" aria-hidden="true"></span>`).join('')}
          </div>
          <div class="pa-progress-scale" aria-hidden="true">
            <span>0</span>
            ${scaleStops.map((stop) => `<span>${stop}</span>`).join('')}
            <span>100</span>
          </div>
        </div>

        <p class="pa-classification-meaning">${escapeHtml(meta.meaning || '')}</p>

        <div class="pa-hero-meta-grid">
          <div class="pa-meta-tile">
            <span class="pa-meta-label">Fase Atual do Preço</span>
            <span class="pa-meta-pill tone-${escapeHtml(phaseTone)}">${escapeHtml(diagnosis.phaseLabel || '—')}</span>
          </div>
          <div class="pa-meta-tile">
            <span class="pa-meta-label">Confiança dos Dados</span>
            <span class="pa-meta-value">${escapeHtml(diagnosis.confidence?.label || '—')} <small>(${diagnosis.barsAnalyzed || 0} pregões · ${(diagnosis.pivots || []).length} pivôs)</small></span>
          </div>
        </div>

        <div class="pa-hero-footer-actions">
          <button
            type="button"
            id="btnTogglePaChartOverlay"
            class="pa-overlay-toggle ${showOverlay ? 'is-active' : ''}"
            aria-pressed="${showOverlay ? 'true' : 'false'}"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
            <span>${showOverlay ? 'Ocultar pivôs no gráfico Diário' : 'Mostrar pivôs no gráfico Diário'}</span>
          </button>
          <span class="pa-overlay-hint">HH/HL/LH/LL causais e níveis de pivô</span>
        </div>
      </section>
    `;
  }

  function renderPriceActionDetailsSection(diagnosis) {
    if (!diagnosis) return '';

    if (diagnosis.status !== 'OK' || diagnosis.score === null) {
      return `
        <section class="pa-details-section">
          <div class="pa-natural-card tone-insufficient">
            <div class="pa-section-head">
              <div>
                <div class="pa-eyebrow">DIAGNÓSTICO EM LINGUAGEM NATURAL</div>
                <h3 class="pa-section-title">Dados Insuficientes para Avaliação Completa</h3>
              </div>
              <span class="pa-diagnostic-badge is-insufficient">Dados Insuficientes</span>
            </div>
            <p class="pa-natural-summary">${escapeHtml(diagnosis.naturalSummary || 'Histórico diário insuficiente.')}</p>
          </div>
        </section>
      `;
    }

    const posList = Array.isArray(diagnosis.evidences?.positive) ? diagnosis.evidences.positive : [];
    const negList = Array.isArray(diagnosis.evidences?.negative) ? diagnosis.evidences.negative : [];
    const breakdown = Array.isArray(diagnosis.dimensionBreakdown) ? diagnosis.dimensionBreakdown : [];
    const bands = Array.isArray(diagnosis.classificationBands) ? diagnosis.classificationBands : [];
    const tone = diagnosis.classificationMeta?.tone || 'neutral';
    const phaseTone = getPhaseTone(diagnosis.phase);

    return `
      <section class="pa-details-section" aria-label="Detalhamento da Análise de Price Action">
        <!-- 1. DIAGNÓSTICO EM LINGUAGEM NATURAL -->
        <div class="pa-natural-card tone-${escapeHtml(tone)}">
          <div class="pa-section-head">
            <div>
              <div class="pa-eyebrow">DIAGNÓSTICO EM LINGUAGEM NATURAL</div>
              <h3 class="pa-section-title">Leitura Consolidada do Comportamento do Preço</h3>
            </div>
            <div class="pa-head-badges">
              <span class="pa-meta-pill tone-${escapeHtml(phaseTone)}">Fase: ${escapeHtml(diagnosis.phaseLabel)}</span>
              <span class="pa-diagnostic-badge is-calculated">Base: Diário (${escapeHtml(diagnosis.timeframe)}) · ${escapeHtml(formatDateBr(diagnosis.date))}</span>
            </div>
          </div>

          <blockquote class="pa-natural-summary">
            “${escapeHtml(diagnosis.naturalSummary || '')}”
          </blockquote>

          <div class="pa-factors-grid">
            <div class="pa-factor-col is-positive">
              <div class="pa-factor-head">
                <span class="pa-factor-dot is-positive" aria-hidden="true"></span>
                <h4>Fatores que melhoraram a avaliação (${posList.length})</h4>
              </div>
              ${posList.length > 0 ? `
                <ul class="pa-evidence-list">
                  ${posList.map((item) => `<li><span class="pa-ev-mark is-pos" aria-hidden="true">✓</span><span>${escapeHtml(item)}</span></li>`).join('')}
                </ul>
              ` : '<p class="pa-empty-note">Nenhum fator positivo dominante identificado na janela atual.</p>'}
            </div>

            <div class="pa-factor-col is-negative">
              <div class="pa-factor-head">
                <span class="pa-factor-dot is-negative" aria-hidden="true"></span>
                <h4>Fatores que reduziram a avaliação (${negList.length})</h4>
              </div>
              ${negList.length > 0 ? `
                <ul class="pa-evidence-list">
                  ${negList.map((item) => `<li><span class="pa-ev-mark is-neg" aria-hidden="true">!</span><span>${escapeHtml(item)}</span></li>`).join('')}
                </ul>
              ` : '<p class="pa-empty-note">Nenhum fator negativo relevante detectado no fechamento atual.</p>'}
            </div>

            <div class="pa-factor-col is-attention">
              <div class="pa-factor-head">
                <span class="pa-factor-dot is-attention" aria-hidden="true"></span>
                <h4>Principal ponto de atenção</h4>
              </div>
              <p class="pa-attention-text">${escapeHtml(diagnosis.mainAttentionPoint || '—')}</p>
              <div class="pa-confidence-footnote">
                <div><strong>Confiança dos dados:</strong> ${escapeHtml(diagnosis.confidence?.label || '—')} (${diagnosis.confidence?.score ?? 0}/100)</div>
                <div>${escapeHtml(diagnosis.confidence?.reason || '')}</div>
                <div class="pa-obs-tag">Observação metodológica: avaliação independente do motor de Contexto de Mercado.</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. WIDGET EXPLICATIVO — DE ONDE VEM A NOTA (5 DIMENSÕES) -->
        <div class="pa-breakdown-card">
          <div class="pa-section-head">
            <div>
              <div class="pa-eyebrow">DE ONDE VEM A NOTA · METODOLOGIA EXPLÍCITA</div>
              <h3 class="pa-section-title">Decomposição por Dimensão do Price Action</h3>
            </div>
            <div class="pa-bands-legend" aria-label="Faixas de classificação configuradas">
              ${bands.map((b) => `
                <span class="pa-band-chip tone-${escapeHtml(b.tone)}">
                  <strong>${escapeHtml(b.label)}</strong> ${escapeHtml(b.rangeLabel)}
                </span>
              `).join('')}
            </div>
          </div>

          <div class="pa-dimensions-grid">
            ${breakdown.map((dim) => `
              <article class="pa-dim-card tone-${escapeHtml(dim.tone)}">
                <div class="pa-dim-head">
                  <div>
                    <div class="pa-dim-title-row">
                      <h4 class="pa-dim-title">${escapeHtml(dim.title)}</h4>
                      <span class="pa-dim-weight">Peso ${dim.weightPct}%</span>
                    </div>
                    <p class="pa-dim-subtitle">${escapeHtml(dim.subtitle)}</p>
                  </div>
                  <div class="pa-dim-score-box">
                    <span class="pa-dim-score">${dim.score}<small>/100</small></span>
                    <span class="pa-dim-badge tone-${escapeHtml(dim.tone)}">
                      ${getToneIcon(dim.tone)}
                      <span>${escapeHtml(dim.classification)}</span>
                    </span>
                  </div>
                </div>

                <div class="pa-dim-bar-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${dim.score}" aria-label="${escapeHtml(dim.title)}: ${dim.score} de 100 (${escapeHtml(dim.classification)})">
                  <div class="pa-dim-bar-fill tone-${escapeHtml(dim.tone)}" style="width: ${dim.score}%;"></div>
                </div>

                <p class="pa-dim-summary">${escapeHtml(dim.summary)}</p>

                ${Array.isArray(dim.metrics) && dim.metrics.length > 0 ? `
                  <div class="pa-dim-metrics">
                    ${dim.metrics.map((m) => `
                      <div class="pa-dim-metric">
                        <span class="pa-dim-metric-label">${escapeHtml(m.label)}</span>
                        <span class="pa-dim-metric-val">${escapeHtml(m.value)}</span>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}

                <div class="pa-dim-evidences">
                  ${(dim.positives || []).map((p) => `<div class="pa-dim-ev is-pos"><span aria-hidden="true">✓</span><span>${escapeHtml(p)}</span></div>`).join('')}
                  ${(dim.negatives || []).map((n) => `<div class="pa-dim-ev is-neg"><span aria-hidden="true">!</span><span>${escapeHtml(n)}</span></div>`).join('')}
                </div>
              </article>
            `).join('')}
          </div>
        </div>
      </section>
    `;
  }

  root.TickerChartPriceAction = {
    evaluateForChart,
    renderViewSwitcher,
    renderHeroQualityWidget,
    renderPriceActionDetailsSection
  };
})(typeof window !== 'undefined' ? window : globalThis);
