/**
 * NINJA SWING TRADE — System Quality Analytics (SQN) View & Controller
 * Renderizador de Inteligência Estatística de Sistemas de Trading (Metodologia Van K. Tharp).
 *
 * Módulos integrados:
 * - Nova tela oficial: Qualidade Estatística do Sistema (#systemquality)
 * - Painel da Verdade: Card de Acesso Executivo (#analytics)
 * - Simulador de Trades: SQN Simulado (#tradesimulator)
 * - Política de Risco: Governança Consultiva (#riskpolicy)
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SystemQualityAnalytics = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function getModel() {
    return (typeof window !== 'undefined' && window.SystemQualityAnalyticsModel)
      ? window.SystemQualityAnalyticsModel
      : (typeof require === 'function' ? require('./system-quality-analytics-model') : null);
  }

  const esc = str => String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]);

  function fmtPt(val, decimals = 2) {
    if (val == null || !Number.isFinite(Number(val))) return '—';
    return Number(val).toFixed(decimals).replace('.', ',');
  }

  /**
   * Resolve a apresentação visual da tendência do SQN sem alterar nenhuma regra do modelo.
   * Evita exibir "Estável" quando o modelo ainda não tem dados elegíveis (N < 2) ou janela
   * mínima de comparação acumulada (evolution.length < 10, equivalente a N < 11).
   */
  function resolveTrendPresentation(report) {
    const sampleSize = Number(report?.sampleSize || 0);
    const evolutionLen = Array.isArray(report?.evolution) ? report.evolution.length : 0;

    if (!report || !report.isEligible || report.sqn == null || sampleSize < 2) {
      return {
        toneClass: 'trend-insufficient',
        label: 'Dados insuficientes',
        detail: 'Encerre ao menos 2 operações para iniciar o cálculo e 11 para avaliar tendência.',
        stateKey: 'insufficient'
      };
    }

    if (evolutionLen < 10) {
      return {
        toneClass: 'trend-forming',
        label: 'Histórico em formação',
        detail: `Janela de tendência requer 11 trades encerrados (${sampleSize}/11).`,
        stateKey: 'forming'
      };
    }

    const rawTrend = report.trend || 'stable';
    if (rawTrend === 'improving') {
      return {
        toneClass: 'trend-improving',
        label: report.trendLabel || 'Melhorando',
        detail: 'SQN recente acima do histórico dos últimos 10 trades.',
        stateKey: 'improving'
      };
    }
    if (rawTrend === 'degrading') {
      return {
        toneClass: 'trend-degrading',
        label: report.trendLabel || 'Em declínio',
        detail: 'SQN recente abaixo do histórico dos últimos 10 trades.',
        stateKey: 'degrading'
      };
    }
    return {
      toneClass: 'trend-stable',
      label: report.trendLabel || 'Estável',
      detail: 'Variação recente dentro da faixa de estabilidade estatística.',
      stateKey: 'stable'
    };
  }

  /**
   * Estado vazio institucional compartilhado pelos módulos estatísticos
   */
  function renderStatisticalEmptyState({ iconSvg, statusLabel, title, message, chips = [] }) {
    const chipsHtml = chips.length
      ? `<div class="sqn-empty-chips">${chips.map(c => `
          <span class="sqn-empty-chip ${c.highlight ? 'is-highlight' : ''}">
            <small>${esc(c.label)}</small>
            <strong>${esc(c.value)}</strong>
          </span>`).join('')}
        </div>`
      : '';

    return `
      <div class="sqn-empty-state sqn-empty-chart-placeholder" role="status" aria-live="polite">
        <div class="sqn-empty-state-icon" aria-hidden="true">${iconSvg}</div>
        <div class="sqn-empty-state-body">
          ${statusLabel ? `<span class="sqn-empty-status-tag">${esc(statusLabel)}</span>` : ''}
          <h3 class="sqn-empty-state-title">${esc(title)}</h3>
          <p class="sqn-empty-state-desc">${esc(message)}</p>
          ${chipsHtml}
        </div>
      </div>
    `;
  }

  /**
   * 2.3. Gera o SVG da Curva de Evolução do SQN (Rolling SQN)
   * Com largura ampla e margem direita protegida para evitar cortes de legendas.
   */
  function renderEvolutionSvg(evolution = [], options = {}) {
    const sampleSize = Number.isFinite(Number(options.sampleSize))
      ? Number(options.sampleSize)
      : (Array.isArray(evolution) && evolution.length ? evolution[evolution.length - 1].tradeIndex : 0);

    if (!evolution || evolution.length < 2) {
      const statusLabel = sampleSize === 0 ? 'Aguardando dados' : 'Amostra insuficiente';
      return renderStatisticalEmptyState({
        iconSvg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 17 9 11 13 15 21 7"></polyline><polyline points="16 7 21 7 21 12"></polyline></svg>`,
        statusLabel,
        title: 'Histórico de evolução (Rolling SQN) aguardando operações',
        message: 'A trajetória acumulada é construída trade a trade a partir da 2ª operação encerrada, revelando melhora, estabilidade ou deterioração da consistência.',
        chips: [
          { label: 'Analisados', value: `${sampleSize} ${sampleSize === 1 ? 'trade' : 'trades'}`, highlight: true },
          { label: 'Mín. curva', value: '2 trades' },
          { label: 'Tendência', value: '11 trades' },
          { label: 'Confiabilidade', value: '30 trades' }
        ]
      });
    }

    const width = options.width || 920;
    const height = options.height || 240;
    const padLeft = 48;
    const padRight = 164; // Espaço protegido na lateral direita para evitar colisão entre ponto final e legendas
    const padTop = 22;
    const padBottom = 30;
    const plotHeight = height - padTop - padBottom;

    const sqnVals = evolution.map(p => p.sqnRaw != null ? p.sqnRaw : 0);
    let minVal = Math.min(-0.5, ...sqnVals);
    let maxVal = Math.max(5.5, ...sqnVals);
    if (maxVal > 5.5) maxVal = Math.ceil(maxVal + 0.5);
    const range = (maxVal - minVal) || 1;

    const plotWidth = width - padLeft - padRight;
    const getX = (idx, total) => padLeft + (idx / (total - 1 || 1)) * plotWidth;
    const getY = val => padTop + plotHeight - ((val - minVal) / range) * plotHeight;

    // Linhas de referência Van Tharp (1.6, 2.0, 3.0, 5.0)
    const guides = [
      { val: 1.6, label: '1,6 (Mínimo)', class: 'guide-1-6', color: '#E45858' },
      { val: 2.0, label: '2,0 (Mediano)', class: 'guide-2', color: '#4A91E8' },
      { val: 3.0, label: '3,0 (Excelente)', class: 'guide-3', color: '#24B47E' },
      { val: 5.0, label: '5,0 (Excepcional)', class: 'guide-5', color: '#D6AD54' }
    ];

    const guideLinesMarkup = guides.map(g => {
      if (g.val < minVal || g.val > maxVal) return '';
      const y = getY(g.val);
      return `
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" class="sqn-chart-guide-line ${g.class}" />
        <text x="${padLeft - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="sqn-chart-axis-y">${fmtPt(g.val, 1)}</text>
        <text x="${width - padRight + 18}" y="${(y + 3.5).toFixed(1)}" class="sqn-chart-guide-text ${g.class}">${g.label}</text>
      `;
    }).join('');

    // Pontos do caminho
    const points = evolution.map((step, idx) => {
      const x = getX(idx, evolution.length);
      const y = getY(step.sqnRaw != null ? step.sqnRaw : 0);
      return { x, y, step };
    });

    const pathD = points.map((p, idx) => (idx === 0 ? `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}` : `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)).join(' ');
    const baseY = padTop + plotHeight;
    const areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;

    // Amostragem visual de marcadores + hit targets interativos para tooltip
    const stepInterval = Math.max(1, Math.floor(points.length / 26));
    const lastPt = points[points.length - 1];
    const dotsMarkup = points.map((p, idx) => {
      const isVisible = idx === 0 || idx === points.length - 1 || idx % stepInterval === 0;
      const isLast = idx === points.length - 1;
      const rSign = p.step.r >= 0 ? '+' : '';
      const expSign = p.step.cumulativeExpectancy >= 0 ? '+' : '';
      const tipTitle = `Trade #${p.step.tradeIndex}`;
      const tipDetail = `SQN: ${fmtPt(p.step.sqn, 2)} (${p.step.classification}) · Trade: ${rSign}${fmtPt(p.step.r, 2)}R · Exp: ${expSign}${fmtPt(p.step.cumulativeExpectancy, 2)}R · s: ${fmtPt(p.step.cumulativeStdDev, 2)}R`;
      return `
        <g class="sqn-evo-point-group"
           data-sqn-tip-title="${esc(tipTitle)}"
           data-sqn-tip-main="SQN ${esc(fmtPt(p.step.sqn, 2))} · ${esc(p.step.classification)}"
           data-sqn-tip-sub="Trade: ${esc(rSign + fmtPt(p.step.r, 2) + 'R')} · Exp: ${esc(expSign + fmtPt(p.step.cumulativeExpectancy, 2) + 'R')} · s: ${esc(fmtPt(p.step.cumulativeStdDev, 2) + 'R')}"
           data-sqn-tip-tone="${esc(p.step.tone || 'neutral')}">
          ${isLast ? `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="7.5" class="sqn-chart-dot-halo"></circle>` : ''}
          ${isVisible ? `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isLast ? '4.2' : '3.2'}" class="sqn-chart-dot ${isLast ? 'is-last' : ''}"><title>${esc(tipTitle)}: ${esc(tipDetail)}</title></circle>` : ''}
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="10" fill="transparent" class="sqn-chart-hit"><title>${esc(tipTitle)}: ${esc(tipDetail)}</title></circle>
        </g>
      `;
    }).join('');

    const midTradeIndex = evolution[Math.floor(evolution.length / 2)].tradeIndex;
    const lastTradeIndex = lastPt.step.tradeIndex;
    const zeroY = getY(0);

    return `
      <svg class="sqn-evolution-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" aria-label="Gráfico de Evolução do SQN">
        <defs>
          <linearGradient id="sqnAreaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" class="sqn-grad-stop-0" stop-color="var(--sqn-area-stop-0, #24B47E)" stop-opacity="0.24" />
            <stop offset="65%" class="sqn-grad-stop-1" stop-color="var(--sqn-area-stop-0, #24B47E)" stop-opacity="0.04" />
            <stop offset="100%" class="sqn-grad-stop-2" stop-color="var(--sqn-area-stop-1, rgba(36, 180, 126, 0))" stop-opacity="0.0" />
          </linearGradient>
        </defs>

        <!-- Linha Zero / Base -->
        ${(0 >= minVal && 0 <= maxVal) ? `
          <line x1="${padLeft}" y1="${zeroY.toFixed(1)}" x2="${width - padRight}" y2="${zeroY.toFixed(1)}" class="sqn-chart-grid-line is-zero" />
          <text x="${padLeft - 8}" y="${(zeroY + 3.5).toFixed(1)}" text-anchor="end" class="sqn-chart-axis-y">0,0</text>
        ` : ''}
        <line x1="${padLeft}" y1="${baseY.toFixed(1)}" x2="${width - padRight}" y2="${baseY.toFixed(1)}" class="sqn-chart-axis-base" />
        ${guideLinesMarkup}

        <!-- Área Sombreada e Linha da Série -->
        <path d="${areaD}" class="sqn-chart-area-fill" />
        <path d="${pathD}" class="sqn-chart-path-line" />

        <!-- Pontos Interativos -->
        ${dotsMarkup}

        <!-- Eixo X: Identificação de Trades -->
        <text x="${padLeft}" y="${height - 8}" class="sqn-chart-axis-x">Trade #2</text>
        <text x="${(padLeft + plotWidth / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" class="sqn-chart-axis-x">Trade #${midTradeIndex}</text>
        <text x="${width - padRight}" y="${height - 8}" text-anchor="end" class="sqn-chart-axis-x">${lastTradeIndex} trades</text>
      </svg>
    `;
  }

  /**
   * 2.2. Gera o SVG do Histograma de Distribuição dos R-Múltiplos por Faixas
   */
  function renderRDistributionChartSvg(distribution, options = {}) {
    const sampleSize = Number.isFinite(Number(options.sampleSize))
      ? Number(options.sampleSize)
      : Number(distribution?.count || 0);

    if (!distribution || !distribution.buckets || !distribution.buckets.length) {
      return renderStatisticalEmptyState({
        iconSvg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line><line x1="2" y1="20" x2="22" y2="20"></line></svg>`,
        statusLabel: 'Aguardando dados',
        title: 'Distribuição dos R-Múltiplos aguardando amostra',
        message: 'Encerre operações reais com unidade de risco definida (1R) para visualizar a frequência por faixa de R e avaliar a assimetria dos retornos.',
        chips: [
          { label: 'Analisados', value: `${sampleSize} ${sampleSize === 1 ? 'trade' : 'trades'}`, highlight: true },
          { label: 'Mín. distribuição', value: '1 trade' },
          { label: 'Mín. SQN', value: '2 trades' },
          { label: 'Confiabilidade', value: '30 trades' }
        ]
      });
    }

    const width = options.width || 920;
    const height = options.height || 240;
    const padLeft = 44;
    const padRight = 24;
    const padTop = 30;
    const padBottom = 50;

    const buckets = distribution.buckets;
    const maxCount = Math.max(1, ...buckets.map(b => b.count));
    const chartWidth = width - padLeft - padRight;
    const chartHeight = height - padTop - padBottom;
    const slotWidth = chartWidth / buckets.length;
    const barWidth = Math.max(30, Math.min(76, Math.floor(slotWidth) - 24));

    // Grades horizontais de frequência (3 níveis + eixo base)
    const gridSteps = [0.25, 0.5, 0.75, 1];
    const gridLinesMarkup = gridSteps.map(ratio => {
      const y = padTop + chartHeight * (1 - ratio);
      const tickVal = Math.round(maxCount * ratio);
      return `
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" class="sqn-chart-grid-line" />
        <text x="${padLeft - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="sqn-chart-axis-y">${tickVal}</text>
      `;
    }).join('');

    // Linha divisória vertical separando perdas (< 0R: índices 0..2) de ganhos (>= 0R: índices 3..6)
    const zeroSplitX = padLeft + 3 * slotWidth;
    const zeroDividerMarkup = `
      <line x1="${zeroSplitX.toFixed(1)}" y1="${padTop - 8}" x2="${zeroSplitX.toFixed(1)}" y2="${padTop + chartHeight}" class="sqn-dist-zero-divider" />
      <text x="${zeroSplitX.toFixed(1)}" y="${padTop - 13}" text-anchor="middle" class="sqn-dist-zero-tag">0R</text>
    `;

    const barsMarkup = buckets.map((b, idx) => {
      const centerX = padLeft + idx * slotWidth + slotWidth / 2;
      const x = centerX - barWidth / 2;
      const barH = b.count > 0 ? Math.max(8, (b.count / maxCount) * chartHeight) : 3;
      const y = padTop + chartHeight - barH;
      const isNegative = idx < 3;
      const polarityClass = isNegative ? 'is-neg' : 'is-pos';
      const bucketToneClass = `bucket-${b.key}`;
      const pctFormatted = `${b.pct.toFixed(1).replace('.', ',')}%`;

      return `
        <g class="sqn-dist-bar-group"
           data-bucket="${esc(b.key)}"
           data-polarity="${isNegative ? 'neg' : 'pos'}"
           data-has-trades="${b.count > 0 ? 'true' : 'false'}"
           data-sqn-tip-title="Faixa ${esc(b.label)}"
           data-sqn-tip-main="${b.count} ${b.count === 1 ? 'operação' : 'operações'} (${esc(pctFormatted)})"
           data-sqn-tip-sub="${esc(b.desc)}"
           data-sqn-tip-tone="${isNegative ? 'bad' : 'good'}">
          <!-- Barra do Histograma -->
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth}" height="${barH.toFixed(1)}" rx="5" fill="${b.color}" opacity="${b.count > 0 ? '0.88' : '0.18'}" class="sqn-dist-rect ${polarityClass} ${bucketToneClass}">
            <title>${esc(b.label)} (${esc(b.desc)}): ${b.count} trade(s) — ${esc(pctFormatted)}</title>
          </rect>
          <!-- Quantidade em cima da barra -->
          <text x="${centerX.toFixed(1)}" y="${(y - 7).toFixed(1)}" text-anchor="middle" class="sqn-dist-count-text ${b.count > 0 ? 'has-trades' : ''}">${b.count}</text>
          <!-- Rótulo da Faixa no Eixo X -->
          <text x="${centerX.toFixed(1)}" y="${(padTop + chartHeight + 19).toFixed(1)}" text-anchor="middle" class="sqn-dist-label-text">${b.label}</text>
          <!-- Percentual abaixo do rótulo -->
          <text x="${centerX.toFixed(1)}" y="${(padTop + chartHeight + 35).toFixed(1)}" text-anchor="middle" class="sqn-dist-pct-text">${esc(pctFormatted)}</text>
        </g>
      `;
    }).join('');

    return `
      <svg class="sqn-distribution-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" aria-label="Distribuição dos R-Múltiplos">
        <!-- Grades horizontais de frequência -->
        ${gridLinesMarkup}
        <text x="${padLeft - 8}" y="${(padTop + chartHeight + 3.5).toFixed(1)}" text-anchor="end" class="sqn-chart-axis-y">0</text>
        <!-- Linha de Base do Eixo X -->
        <line x1="${padLeft}" y1="${padTop + chartHeight}" x2="${width - padRight}" y2="${padTop + chartHeight}" class="sqn-chart-axis-base" />
        <!-- Separador de polaridade 0R -->
        ${zeroDividerMarkup}
        ${barsMarkup}
      </svg>
    `;
  }

  /**
   * Renderiza a régua de escala Van Tharp com a faixa ativa e marcador posicional
   */
  function renderScaleBarMarkup(sqn) {
    const isVal = sqn != null && Number.isFinite(sqn);
    const activeSeg = !isVal ? '' :
      (sqn < 1.6 ? 'poor' :
      (sqn < 2.0 ? 'below-avg' :
      (sqn < 2.5 ? 'avg' :
      (sqn < 3.0 ? 'good' :
      (sqn <= 5.0 ? 'exc' : 'excep')))));

    // Posição proporcional na barra (alinhada aos segmentos 20% | 15% | 15% | 15% | 20% | 15%)
    let pointerPct = null;
    if (isVal) {
      if (sqn < 1.6) {
        pointerPct = Math.max(2, Math.min(19, ((sqn + 1) / 2.6) * 20));
      } else if (sqn < 2.0) {
        pointerPct = 20 + ((sqn - 1.6) / 0.4) * 15;
      } else if (sqn < 2.5) {
        pointerPct = 35 + ((sqn - 2.0) / 0.5) * 15;
      } else if (sqn < 3.0) {
        pointerPct = 50 + ((sqn - 2.5) / 0.5) * 15;
      } else if (sqn <= 5.0) {
        pointerPct = 65 + ((sqn - 3.0) / 2.0) * 20;
      } else {
        pointerPct = Math.min(98, 85 + Math.min(1, (sqn - 5.0) / 2.5) * 14);
      }
    }

    return `
      <div class="sqn-scale-wrapper ${isVal ? 'has-value' : 'is-unclassified'}">
        <div class="sqn-scale-track-shell">
          <div class="sqn-scale-bar" title="Escala Van Tharp: Fraco (<1,6) | Abaixo da média (1,6-2,0) | Mediano (2,0-2,5) | Bom (2,5-3,0) | Excelente (3,0-5,0) | Excepcional (>5,0)">
            <div class="sqn-scale-segment seg-poor ${activeSeg === 'poor' ? 'active' : ''}"></div>
            <div class="sqn-scale-segment seg-below-avg ${activeSeg === 'below-avg' ? 'active' : ''}"></div>
            <div class="sqn-scale-segment seg-avg ${activeSeg === 'avg' ? 'active' : ''}"></div>
            <div class="sqn-scale-segment seg-good ${activeSeg === 'good' ? 'active' : ''}"></div>
            <div class="sqn-scale-segment seg-exc ${activeSeg === 'exc' ? 'active' : ''}"></div>
            <div class="sqn-scale-segment seg-excep ${activeSeg === 'excep' ? 'active' : ''}"></div>
          </div>
          ${pointerPct != null ? `<span class="sqn-scale-marker" style="left:${pointerPct.toFixed(1)}%;" aria-hidden="true"></span>` : ''}
        </div>
        <div class="sqn-scale-labels">
          <span class="sqn-lbl-poor ${activeSeg === 'poor' ? 'active' : ''}"><span class="sqn-lbl-val">&lt;1,6</span> <span class="sqn-lbl-name">Fraco</span></span>
          <span class="sqn-lbl-below-avg ${activeSeg === 'below-avg' ? 'active' : ''}"><span class="sqn-lbl-val">1,6</span> <span class="sqn-lbl-name">Média</span></span>
          <span class="sqn-lbl-avg ${activeSeg === 'avg' ? 'active' : ''}"><span class="sqn-lbl-val">2,0</span> <span class="sqn-lbl-name">Mediano</span></span>
          <span class="sqn-lbl-good ${activeSeg === 'good' ? 'active' : ''}"><span class="sqn-lbl-val">2,5</span> <span class="sqn-lbl-name">Bom</span></span>
          <span class="sqn-lbl-exc ${activeSeg === 'exc' ? 'active' : ''}"><span class="sqn-lbl-val">3,0</span> <span class="sqn-lbl-name">Excelente</span></span>
          <span class="sqn-lbl-excep ${activeSeg === 'excep' ? 'active' : ''}"><span class="sqn-lbl-val">&gt;5,0</span> <span class="sqn-lbl-name">Excepcional</span></span>
        </div>
      </div>
    `;
  }

  /**
   * 2. Gera o HTML completo da nova tela: Qualidade Estatística do Sistema
   */
  function generateSystemQualityPageHtml(tradesOrReport, activeFilter = 'all') {
    const model = getModel();
    if (!model) return '<p>Modelo SystemQualityAnalyticsModel não carregado.</p>';

    let report = tradesOrReport;
    if (Array.isArray(tradesOrReport) || !tradesOrReport?.classification) {
      report = model.calculateSystemQualityAnalytics(tradesOrReport);
    }

    const sampleSize = Number(report.sampleSize || 0);
    const hasTrades = sampleSize > 0;
    const sqnVal = report.sqn != null ? report.sqnFormatted : '—';
    const classification = report.classification || model.classifySQN(null);
    const badgeClass = classification.badgeClass || 'sqn-badge-unclassified';
    const toneClass = `tone-${classification.key || 'unclassified'}`;
    const significance = report.significance || model.evaluateSampleSignificance(sampleSize);

    const trendMeta = resolveTrendPresentation(report);

    const rDist = report.rDistribution || model.calculateRDistribution(report.rValues || []);
    const hasDistBuckets = Boolean(rDist && Array.isArray(rDist.buckets) && rDist.buckets.length > 0);
    const hasEvolutionCurve = Boolean(report.evolution && report.evolution.length >= 2);
    const evoSqnNums = hasEvolutionCurve
      ? report.evolution.map(p => p.sqn).filter(v => v != null && Number.isFinite(v))
      : [];
    const evoPeakSqn = evoSqnNums.length ? Math.max(...evoSqnNums) : null;
    const evoMinSqn = evoSqnNums.length ? Math.min(...evoSqnNums) : null;
    const evoLatest = hasEvolutionCurve ? report.evolution[report.evolution.length - 1] : null;
    const svgChart = renderEvolutionSvg(report.evolution || [], { sampleSize });
    const distChart = renderRDistributionChartSvg(rDist, { sampleSize });
    const scaleBar = renderScaleBarMarkup(report.sqn);

    const expectancyTone = !hasTrades ? 'is-neutral' : (report.expectancy >= 0 ? 'good' : 'bad');
    const stdTone = report.standardDeviation == null ? 'is-neutral' : '';
    const sampleProgressTarget = sampleSize >= 30 ? 100 : 30;
    const sampleProgressPct = Math.min(100, Math.round((sampleSize / sampleProgressTarget) * 100));
    const sampleGoalLabel = sampleSize >= 30 ? 'Meta padrão ouro: 100 trades' : 'Confiabilidade estatística: 30 trades';

    return `
      <main class="sqn-page-shell" id="systemQualityPageRoot">
        <!-- Hero Header -->
        <header class="sqn-page-hero">
          <svg class="sqn-hero-motif" viewBox="0 0 420 180" fill="none" aria-hidden="true">
            <path d="M16 154 H404" stroke="currentColor" stroke-opacity="0.16" stroke-width="1" />
            <path d="M16 114 H404" stroke="currentColor" stroke-opacity="0.08" stroke-width="1" stroke-dasharray="3 5" />
            <path d="M16 74 H404" stroke="currentColor" stroke-opacity="0.08" stroke-width="1" stroke-dasharray="3 5" />
            <path d="M210 20 V162" stroke="#D6AD54" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="3 4" />
            <path d="M142 36 V154" stroke="currentColor" stroke-opacity="0.10" stroke-width="1" />
            <path d="M278 36 V154" stroke="currentColor" stroke-opacity="0.10" stroke-width="1" />
            <path d="M24 152 C78 150, 114 140, 146 96 C172 60, 190 28, 210 28 C230 28, 248 60, 274 96 C306 140, 342 150, 396 152 L396 154 L24 154 Z" fill="url(#sqnHeroCurveGrad)" />
            <path d="M24 152 C78 150, 114 140, 146 96 C172 60, 190 28, 210 28 C230 28, 248 60, 274 96 C306 140, 342 150, 396 152" stroke="#D6AD54" stroke-opacity="0.55" stroke-width="1.6" />
            <circle cx="210" cy="28" r="3.5" fill="#D6AD54" fill-opacity="0.85" />
            <defs>
              <linearGradient id="sqnHeroCurveGrad" x1="210" y1="28" x2="210" y2="154" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#D6AD54" stop-opacity="0.18" />
                <stop offset="100%" stop-color="#24B47E" stop-opacity="0" />
              </linearGradient>
            </defs>
          </svg>

          <div class="sqn-hero-copy">
            <div class="sqn-eyebrow">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 3v18h18"></path>
                <path d="M7 15l4-5 4 3 5-7"></path>
              </svg>
              DADOS &amp; PERFORMANCE · INTELIGÊNCIA ESTATÍSTICA
            </div>
            <h1 class="sqn-page-title">Qualidade Estatística do Sistema</h1>
            <p class="sqn-page-subtitle">
              Avaliação matemática profunda da consistência, expectativa matemática e dispersão dos resultados reais do método NINJA SWING TRADE segundo a metodologia SQN de Van K. Tharp.
            </p>
          </div>
          <div class="sqn-hero-actions">
            <div class="sqn-chart-trend-pill ${trendMeta.toneClass}" title="${esc(trendMeta.detail)}">
              <span class="sqn-trend-dot" aria-hidden="true"></span>
              <span class="sqn-trend-copy">Tendência do SQN: <strong>${esc(trendMeta.label)}</strong></span>
            </div>
            <div class="sqn-hero-method-chip">
              <span>SQN = (E ÷ s) × √N</span>
              <span class="sqn-method-sep" aria-hidden="true">·</span>
              <span>Van K. Tharp</span>
            </div>
          </div>
        </header>

        <!-- Barra de Filtro de Período -->
        <section class="sqn-filter-toolbar card" aria-label="Recorte temporal da análise">
          <div class="sqn-filter-left">
            <span class="sqn-filter-label">Recorte Temporal</span>
            <div class="sqn-filter-buttons" role="group" aria-label="Selecionar período">
              <button type="button" class="sqn-filter-btn ${activeFilter === 'all' ? 'active' : ''}" data-sqn-period="all" aria-pressed="${activeFilter === 'all'}">Todo o Histórico</button>
              <button type="button" class="sqn-filter-btn ${activeFilter === '30' ? 'active' : ''}" data-sqn-period="30" aria-pressed="${activeFilter === '30'}">Últimos 30 dias</button>
              <button type="button" class="sqn-filter-btn ${activeFilter === '90' ? 'active' : ''}" data-sqn-period="90" aria-pressed="${activeFilter === '90'}">Últimos 90 dias</button>
              <button type="button" class="sqn-filter-btn ${activeFilter === '365' ? 'active' : ''}" data-sqn-period="365" aria-pressed="${activeFilter === '365'}">Últimos 12 meses</button>
            </div>
          </div>
          <div class="sqn-filter-info">
            <span class="sqn-filter-sample-pill">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>
              <span>Amostra válida: <strong>${sampleSize} ${sampleSize === 1 ? 'trade encerrado' : 'trades encerrados'}</strong></span>
            </span>
            <span class="sqn-significance-tag is-${esc(significance.status)}">${esc(significance.label)}</span>
          </div>
        </section>

        <!-- 2.1. Quatro Indicadores Principais (Cards Superiores) -->
        <section class="sqn-top-kpi-grid" aria-label="Indicadores principais de qualidade estatística">
          <!-- Card 1: System Quality Number (SQN) -->
          <article class="card sqn-kpi-card sqn-kpi-hero ${report.sqn == null ? 'is-unclassified' : ''}">
            <div class="sqn-kpi-head">
              <div class="sqn-kpi-title-group">
                <span class="sqn-kpi-icon is-gold" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                </span>
                <span class="sqn-kpi-eyebrow">Qualidade Estatística</span>
              </div>
              <span class="sqn-badge ${badgeClass}">${esc(classification.label)}</span>
            </div>
            <div class="sqn-kpi-hero-readout">
              <div class="sqn-kpi-big-value ${toneClass}">${sqnVal}</div>
              <div class="sqn-kpi-hero-meta">
                <span class="sqn-kpi-meta-label">${report.sqn != null ? 'Índice SQN (Van Tharp)' : 'Aguardando cálculo'}</span>
                <p class="sqn-kpi-desc">${esc(classification.description)}</p>
              </div>
            </div>
            ${scaleBar}
            <div class="sqn-sample-status-box is-${esc(significance.status)}">
              <span class="sqn-status-ico" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
              </span>
              <div><strong>${esc(significance.label)}:</strong> ${esc(significance.note)}</div>
            </div>
          </article>

          <!-- Card 2: Expectancy Matemática (R) -->
          <article class="card sqn-kpi-card sqn-kpi-expectancy">
            <div class="sqn-kpi-head">
              <div class="sqn-kpi-title-group">
                <span class="sqn-kpi-icon is-emerald" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>
                </span>
                <span class="sqn-kpi-eyebrow">Expectancy (R)</span>
              </div>
              <span class="sqn-tooltip-trigger" title="Média aritmética dos resultados de todas as operações em R-Múltiplos. Média esperada que o sistema produz por unidade de risco assumida.">i</span>
            </div>
            <div class="sqn-kpi-big-value ${expectancyTone}">
              ${report.expectancyFormatted || '—'}
            </div>
            <div class="sqn-kpi-sub">
              Média esperada por trade executado
            </div>
            <p class="sqn-kpi-desc">
              ${hasTrades
                ? `Cada trade arriscando 1R produz em média <strong>${report.expectancyFormatted}</strong> de retorno líquido.`
                : 'Aguardando operações encerradas para mensurar o retorno médio esperado por 1R arriscado.'}
            </p>
          </article>

          <!-- Card 3: Desvio-Padrão Amostral (R) -->
          <article class="card sqn-kpi-card sqn-kpi-stddev">
            <div class="sqn-kpi-head">
              <div class="sqn-kpi-title-group">
                <span class="sqn-kpi-icon is-blue" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h3l2.5-7 5 14 3.5-9 2.5 2H22"></path></svg>
                </span>
                <span class="sqn-kpi-eyebrow">Desvio-Padrão Amostral (s)</span>
              </div>
              <span class="sqn-tooltip-trigger" title="Desvio-padrão amostral (N-1) dos R-Múltiplos. Mede a dispersão em torno da Expectancy. Quanto menor, mais suave e previsível é a curva de resultados.">i</span>
            </div>
            <div class="sqn-kpi-big-value ${stdTone}">
              ${report.standardDeviationFormatted || '—'}
            </div>
            <div class="sqn-kpi-sub">
              Grau de dispersão e variabilidade dos R
            </div>
            <p class="sqn-kpi-desc">
              Valores baixos de dispersão facilitam o dimensionamento de posição e protegem o estado psicológico.
            </p>
          </article>

          <!-- Card 4: Trades Analisados (N) -->
          <article class="card sqn-kpi-card sqn-kpi-sample">
            <div class="sqn-kpi-head">
              <div class="sqn-kpi-title-group">
                <span class="sqn-kpi-icon is-slate" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
                </span>
                <span class="sqn-kpi-eyebrow">Trades Analisados (N)</span>
              </div>
              <span class="sqn-tooltip-trigger" title="Quantidade de operações efetivamente encerradas e válidas para o cálculo. Nunca inclui trades em aberto ou ordens canceladas.">i</span>
            </div>
            <div class="sqn-kpi-big-value">
              ${sampleSize}
            </div>
            <div class="sqn-kpi-sub">
              Operações encerradas com R realizado
            </div>
            <div class="sqn-sample-meter-wrap">
              <div class="sqn-sample-meter-head">
                <span>${sampleGoalLabel}</span>
                <strong>${sampleSize}/${sampleProgressTarget}</strong>
              </div>
              <div class="sqn-sample-meter-track">
                <div class="sqn-sample-meter-fill is-${esc(significance.status)}" style="width:${sampleProgressPct}%"></div>
              </div>
              <div class="sqn-sample-meter-foot">
                <span>Mín. cálculo: <strong>2</strong></span>
                <span>Confiabilidade: <strong>30+</strong></span>
              </div>
            </div>
          </article>
        </section>

        <!-- Grade Analítica Principal: Distribuição dos R-Múltiplos + Evolução Rolling SQN -->
        <div class="sqn-charts-grid">
          <!-- 2.2. Seção: Distribuição e Anatomia Estatística dos R-Múltiplos -->
          <section class="card sqn-dist-section">
            <div class="sqn-section-header">
              <div>
                <span class="sqn-eyebrow">ANATOMIA MATEMÁTICA</span>
                <h2 class="sqn-section-title">Distribuição dos R-Múltiplos</h2>
                <p class="sqn-section-desc">
                  Dispersão e frequência dos resultados em R para avaliar se a consistência é homogênea ou dependente de outliers isolados.
                </p>
              </div>
              ${hasDistBuckets ? `
                <div class="sqn-chart-legend" aria-label="Legenda de polaridade">
                  <span class="sqn-legend-item is-neg"><i></i>Negativo (&lt;0R)</span>
                  <span class="sqn-legend-item is-pos"><i></i>Positivo (≥0R)</span>
                </div>
              ` : ''}
            </div>

            <!-- Métricas de Dispersão e Assimetria de R -->
            <div class="sqn-dist-metrics-grid ${hasTrades ? '' : 'is-empty-sample'}">
              <div class="sqn-dist-mini-metric">
                <small>R Médio Geral</small>
                <strong class="${hasTrades ? (report.expectancy >= 0 ? 'good' : 'bad') : 'is-muted'}">${report.expectancyFormatted}</strong>
              </div>
              <div class="sqn-dist-mini-metric">
                <small>R Médio Vencedores</small>
                <strong class="${hasTrades && rDist.avgWinR > 0 ? 'good' : 'is-muted'}">+${rDist.avgWinR.toFixed(2).replace('.', ',')}R</strong>
              </div>
              <div class="sqn-dist-mini-metric">
                <small>R Médio Perdedores</small>
                <strong class="${hasTrades && rDist.avgLossR > 0 ? 'bad' : 'is-muted'}">-${rDist.avgLossR.toFixed(2).replace('.', ',')}R</strong>
              </div>
              <div class="sqn-dist-mini-metric">
                <small>Melhor Trade (Max R)</small>
                <strong class="${hasTrades && rDist.bestR > 0 ? 'good' : 'is-muted'}">${rDist.bestR >= 0 ? '+' : ''}${rDist.bestR.toFixed(2).replace('.', ',')}R</strong>
              </div>
              <div class="sqn-dist-mini-metric">
                <small>Pior Trade (Min R)</small>
                <strong class="${hasTrades && rDist.worstR < 0 ? 'bad' : 'is-muted'}">${rDist.worstR.toFixed(2).replace('.', ',')}R</strong>
              </div>
              <div class="sqn-dist-mini-metric">
                <small>Win / Loss Ratio (R)</small>
                <strong class="${rDist.winLossRatio ? '' : 'is-muted'}">${rDist.winLossRatio ? rDist.winLossRatio.toFixed(2).replace('.', ',') : '—'}</strong>
              </div>
            </div>

            <!-- Histograma de Barras por Faixas de R -->
            <div class="sqn-dist-chart-wrap">
              <div class="sqn-chart-subbar">
                <div class="sqn-dist-chart-title">Frequência por Faixa de R-Múltiplos</div>
                ${hasDistBuckets ? `<div class="sqn-chart-inline-meta"><span>N = <strong>${rDist.count}</strong></span><span>s = <strong>${rDist.stdDev.toFixed(2).replace('.', ',')}R</strong></span></div>` : ''}
              </div>
              <div class="sqn-svg-chart-container sqn-dist-svg-container ${hasDistBuckets ? 'has-chart' : 'is-empty'}">
                ${distChart}
                <div class="sqn-chart-tooltip" hidden></div>
              </div>
            </div>
          </section>

          <!-- 2.3. Seção: Evolução Histórica — Rolling SQN -->
          <section class="card sqn-chart-card">
            <div class="sqn-chart-head">
              <div>
                <span class="sqn-eyebrow">ACOMPANHAMENTO TEMPORAL</span>
                <h2 class="sqn-section-title">Evolução Acumulada da Qualidade Estatística (Rolling SQN)</h2>
                <p class="sqn-section-desc">
                  Acompanhe trade a trade se o método está construindo consistência estatística, estabilizando ou degradando ao longo do tempo.
                </p>
              </div>
              <div class="sqn-chart-trend-pill ${trendMeta.toneClass}" title="${esc(trendMeta.detail)}">
                <span class="sqn-trend-dot" aria-hidden="true"></span>
                <span>Tendência: <strong>${esc(trendMeta.label)}</strong></span>
              </div>
            </div>

            ${hasEvolutionCurve ? `
              <div class="sqn-evo-summary-strip">
                <div class="sqn-dist-mini-metric">
                  <small>SQN Atual (Trade #${evoLatest.tradeIndex})</small>
                  <strong class="${toneClass}">${sqnVal}</strong>
                </div>
                <div class="sqn-dist-mini-metric">
                  <small>Pico Histórico</small>
                  <strong class="good">${fmtPt(evoPeakSqn, 2)}</strong>
                </div>
                <div class="sqn-dist-mini-metric">
                  <small>Mínimo Histórico</small>
                  <strong class="${evoMinSqn != null && evoMinSqn < 1.6 ? 'bad' : ''}">${fmtPt(evoMinSqn, 2)}</strong>
                </div>
              </div>
            ` : ''}

            <div class="sqn-svg-chart-container sqn-evo-svg-container ${hasEvolutionCurve ? 'has-chart' : 'is-empty'}">
              ${svgChart}
              <div class="sqn-chart-tooltip" hidden></div>
            </div>
          </section>
        </div>

        <!-- 2.4. Interpretação Estatística Pedagógica -->
        <section class="sqn-pedagogical-grid" aria-label="Fundamentos estatísticos do SQN">
          <article class="card sqn-pedagogical-box">
            <div class="sqn-pedagogical-icon is-gold" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 4H6l6 8-6 8h12"></path></svg>
            </div>
            <div class="sqn-pedagogical-body">
              <h3>Como o SQN avalia o sistema</h3>
              <p>
                O <strong>System Quality Number (SQN)</strong> de Van K. Tharp quantifica quão fácil é extrair lucro do sistema de forma consistente: <code>SQN = (Expectancy ÷ Desvio-Padrão) × √N</code>. Ele equilibra o ganho médio esperado com a estabilidade dos desfechos.
              </p>
            </div>
          </article>

          <article class="card sqn-pedagogical-box">
            <div class="sqn-pedagogical-icon is-blue" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"></path><path d="M5 7h14"></path><path d="M5 7l-2 6h4l-2-6z"></path><path d="M19 7l-2 6h4l-2-6z"></path></svg>
            </div>
            <div class="sqn-pedagogical-body">
              <h3>Por que o Desvio-Padrão importa</h3>
              <p>
                Um sistema com lucro alto mas desvio-padrão descontrolado gera drawdowns agressivos e desconforto emocional. Desvio-padrão reduzido significa que as perdas são contidas no stop padrão e os ganhos são regulares, permitindo dimensionamento seguro.
              </p>
            </div>
          </article>

          <article class="card sqn-pedagogical-box">
            <div class="sqn-pedagogical-icon is-emerald" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><polyline points="9 12 11 14 15 10"></polyline></svg>
            </div>
            <div class="sqn-pedagogical-body">
              <h3>Confiabilidade da Amostra (N)</h3>
              <p>
                O SQN requer no mínimo 30 operações encerradas para que a inferência estatística tenha relevância, e mais de 100 operações para atingir o padrão ouro. Um SQN alto com menos de 30 trades é preliminar e não garante consistência futura.
              </p>
            </div>
          </article>
        </section>
      </main>
    `;
  }

  /**
   * 3. Card de Acesso Executivo para o Painel da Verdade (#analytics)
   */
  function generateTruthPanelAccessCardHtml(tradesOrReport) {
    const model = getModel();
    if (!model) return '';

    let report = tradesOrReport;
    if (Array.isArray(tradesOrReport) || !tradesOrReport?.classification) {
      report = model.calculateSystemQualityAnalytics(tradesOrReport);
    }

    const sqnVal = report.sqn != null ? report.sqnFormatted : '—';
    const classification = report.classification || model.classifySQN(null);
    const badgeClass = classification.badgeClass || 'sqn-badge-unclassified';

    return `
      <article class="card truth-system-quality-access-card" id="truthSystemQualityAccessCard" onclick="typeof go==='function'&&go('systemquality')" role="button" tabindex="0" aria-label="Acessar Qualidade Estatística do Sistema">
        <div class="truth-sqn-access-left">
          <div class="sqn-eyebrow">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <path d="M8 12h8M12 8v8"></path>
            </svg>
            INTELIGÊNCIA ESTATÍSTICA
          </div>
          <h3 class="truth-sqn-access-title">Qualidade Estatística do Sistema (SQN)</h3>
          <p class="truth-sqn-access-desc">Explore o SQN, Expectancy, desvio-padrão e distribuição dos R-múltiplos do seu método.</p>
        </div>
        <div class="truth-sqn-access-right">
          <div class="truth-sqn-access-kpi">
            <small>SQN Atual</small>
            <strong class="sqn-kpi-val">${sqnVal}</strong>
            <span class="sqn-badge ${badgeClass}">${esc(classification.label)}</span>
          </div>
          <button type="button" class="primary truth-sqn-access-btn" onclick="typeof go==='function'&&go('systemquality');event.stopPropagation();">
            Explorar Qualidade Estatística →
          </button>
        </div>
      </article>
    `;
  }

  /**
   * Renderiza card compacto de governança para inclusão na Política de Risco (#riskpolicy)
   */
  function generateRiskPolicyCardHtml(tradesOrReport) {
    const model = getModel();
    if (!model) return '';

    let report = tradesOrReport;
    if (Array.isArray(tradesOrReport) || !tradesOrReport?.classification) {
      report = model.calculateSystemQualityAnalytics(tradesOrReport);
    }

    const sqnVal = report.sqn != null ? report.sqnFormatted : '—';
    const classification = report.classification || model.classifySQN(null);
    const badgeClass = classification.badgeClass || 'sqn-badge-unclassified';

    return `
      <section class="card sqn-embedded-risk-card" id="riskPolicySqnCard">
        <div class="sqn-embedded-risk-head">
          <div>
            <span class="sqn-eyebrow">GOVERNANÇA ESTATÍSTICA DO SISTEMA</span>
            <h3 class="sqn-embedded-risk-title">
              Qualidade do Sistema (SQN) — Indicador Complementar de Risco
            </h3>
            <p class="sqn-embedded-risk-desc">
              Avalia a consistência matemática das operações reais para calibrar o perfil de exposição com disciplina.
            </p>
          </div>
          <span class="sqn-badge ${badgeClass}">${esc(classification.label)}</span>
        </div>

        <div class="sqn-embedded-risk-grid">
          <div class="sqn-dist-mini-metric">
            <small>SQN Atual</small>
            <strong>${sqnVal}</strong>
            <span>${classification.label}</span>
          </div>

          <div class="sqn-dist-mini-metric">
            <small>Expectancy (R)</small>
            <strong class="${report.expectancy >= 0 ? 'good' : 'bad'}">${report.expectancyFormatted || '—'}</strong>
            <span>Média por trade</span>
          </div>

          <div class="sqn-dist-mini-metric">
            <small>Desvio-Padrão (s)</small>
            <strong>${report.standardDeviationFormatted || '—'}</strong>
            <span>Dispersão de R</span>
          </div>

          <div class="sqn-dist-mini-metric">
            <small>Amostra Analisada</small>
            <strong>${report.sampleSize}</strong>
            <span>${report.significance?.label || 'Trades'}</span>
          </div>
        </div>

        <div class="sqn-risk-banner">
          <div class="sqn-risk-banner-text">
            <strong>Diretriz de Risco:</strong> Este indicador é estritamente consultivo e informativo; ele <strong>não altera automaticamente</strong> o Risk Budget por Grade, o position sizing ou os limites de alocação de capital vigentes.
          </div>
          <button type="button" class="secondary" style="font-size:12px;padding:6px 14px;" onclick="typeof go==='function'&&go('systemquality')">
            Ver Qualidade Estatística Completa →
          </button>
        </div>
      </section>
    `;
  }

  /**
   * 5. Renderiza o card do SQN dentro do Simulador de Trades (estritamente isolado aos dados simulados)
   */
  function generateSimulatorSqnCardHtml(stats) {
    const model = getModel();
    if (!model || !stats) return '';

    const sqnReport = stats.sqnAnalytics;
    if (!sqnReport) return '';

    const classification = sqnReport.classification || model.classifySQN(stats.sqn);
    const badgeClass = classification.badgeClass || 'sqn-badge-unclassified';
    const scaleBar = renderScaleBarMarkup(sqnReport.sqn);

    return `
      <div class="sim-rebuild-card" style="margin-top: 20px;">
        <div class="sim-rebuild-card-head">
          <div class="sim-rebuild-card-head-left">
            <span class="sim-rebuild-head-icon icon-chart">📐</span>
            <div>
              <h2 class="sim-rebuild-card-title">SQN da Simulação — Qualidade Estatística do Cenário</h2>
              <p class="sim-rebuild-card-desc">Cálculo hipotético segundo Van Tharp: SQN = (Expectancy ÷ Desvio-Padrão) × √N (não interfere nos dados reais).</p>
            </div>
          </div>
          <span class="sqn-badge ${badgeClass}">${esc(classification.label)}</span>
        </div>

        <div class="sim-summary-subcards-row" style="margin-top: 14px;">
          <!-- Subcard 1: SQN e Régua Van Tharp com layout horizontal espaçoso -->
          <div class="sim-subcard-box subcard-total sim-sqn-subcard-split">
            <div class="sim-sqn-kpi-col">
              <div class="sim-subcard-icon icon-coins">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <path d="M8 12h8M12 8v8"></path>
                </svg>
              </div>
              <div class="sim-subcard-body">
                <div class="sim-subcard-label">SQN Simulado</div>
                <div class="sim-subcard-main-val ${(Number(sqnReport.sqn) < 0) ? 'neg' : 'pos'}">
                  ${sqnReport.sqnFormatted || '—'}
                </div>
                <div class="sim-subcard-sub-line">
                  <span class="equiv-tag">Classificação: <strong>${esc(classification.label)}</strong></span>
                  <span class="count-tag">${sqnReport.sampleSize} trades</span>
                </div>
              </div>
            </div>

            <!-- Régua Van Tharp utilizando toda a amplitude livre do componente -->
            <div class="sim-sqn-scale-col">
              <div class="sim-sqn-scale-topline">
                <span class="sim-sqn-scale-eyebrow">Régua Van Tharp</span>
                <span class="sim-sqn-scale-pill ${badgeClass}">Faixa ativa: <strong>${esc(classification.label)}</strong></span>
              </div>
              ${scaleBar}
            </div>
          </div>

          <!-- Subcard 2: Expectancy e Desvio-Padrão -->
          <div class="sim-subcard-box subcard-trophy">
            <div class="sim-subcard-icon icon-trophy">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 20V10M10 20V4M16 20v-7M22 20V7"></path>
              </svg>
            </div>
            <div class="sim-subcard-body">
              <div class="sim-subcard-trophy-title">Dispersão e Vantagem Estatística Simulada</div>
              <p class="sim-subcard-trophy-text" style="margin-bottom: 8px;">
                Expectancy: <strong style="color: var(--sqn-kpi-val-good, #059669);">${sqnReport.expectancyFormatted}</strong> | Desvio-Padrão: <strong style="color: var(--sqn-text-primary, #0f172a);">${sqnReport.standardDeviationFormatted}</strong>
              </p>
              <div style="font-size: 11.5px; color: var(--sqn-text-muted, #64748b); line-height: 1.4;">
                ${esc(sqnReport.significance?.note || '')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return Object.freeze({
    resolveTrendPresentation,
    renderEvolutionSvg,
    renderRDistributionChartSvg,
    renderScaleBarMarkup,
    generateSystemQualityPageHtml,
    generateTruthPanelAccessCardHtml,
    generateRiskPolicyCardHtml,
    generateSimulatorSqnCardHtml
  });
});
