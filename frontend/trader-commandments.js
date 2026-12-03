/**
 * HEALTHY TREND TRADER — OS 12 MANDAMENTOS DO TRADER PROFISSIONAL
 *
 * Painel institucional permanente de consulta rápida e lembrete diário
 * dos princípios inegociáveis da metodologia.
 * Conteúdo estático e independente de dados externos.
 */
(function (root) {
  'use strict';

  const ICONS = {
    check: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
    calendar: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/></svg>`,
    trendUp: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>`,
    target: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>`,
    volatility: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg>`,
    liquidity: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6"/><path d="M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6"/></svg>`,
    candles: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v3m0 10v5M5 6h4v10H5zM17 4v4m0 8v5M15 8h4v8h-4z"/></svg>`,
    crosshair: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/></svg>`,
    shield: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
    portfolio: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" y1="20" x2="6" y2="14"/><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/></svg>`,
    layers: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
    globe: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
    mindset: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6c0 2.2 1.2 4.1 3 5.2V17h6v-2.8c1.8-1.1 3-3 3-5.2a6 6 0 0 0-6-6z"/><path d="M9 21h6"/><path d="M10 17v4m4-4v4"/></svg>`,
    bannerTarget: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>`,
    watermarkCandles: `<svg class="cmd-objective-watermark" viewBox="0 0 180 92" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <line x1="18" y1="54" x2="18" y2="86"/><rect x="13" y="62" width="10" height="16" fill="currentColor" opacity="0.5"/>
      <line x1="42" y1="44" x2="42" y2="80"/><rect x="37" y="52" width="10" height="18" fill="currentColor" opacity="0.55"/>
      <line x1="66" y1="38" x2="66" y2="74"/><rect x="61" y="46" width="10" height="16" fill="currentColor" opacity="0.6"/>
      <line x1="90" y1="28" x2="90" y2="68"/><rect x="85" y="36" width="10" height="20" fill="currentColor" opacity="0.7"/>
      <line x1="114" y1="20" x2="114" y2="58"/><rect x="109" y="28" width="10" height="18" fill="currentColor" opacity="0.75"/>
      <line x1="138" y1="12" x2="138" y2="52"/><rect x="133" y="20" width="10" height="20" fill="currentColor" opacity="0.85"/>
      <line x1="162" y1="6" x2="162" y2="44"/><rect x="157" y="14" width="10" height="18" fill="currentColor" opacity="0.9"/>
    </svg>`
  };

  const COMMANDMENTS = Object.freeze([
    {
      number: '01',
      title: 'TIME FRAME DIÁRIO',
      icon: 'calendar',
      isPillar: true,
      pillarBadge: 'Pilar Central',
      items: [
        { text: 'Operar exclusivamente pelo gráfico <span class="cmd-em">Diário</span>.', highlight: true },
        { text: 'Priorizar estruturas sólidas e movimentos com menos ruído.' },
        { text: 'Não utilizar timeframes menores para decisões operacionais.' }
      ]
    },
    {
      number: '02',
      title: 'ESTRUTURA DA TENDÊNCIA',
      icon: 'trendUp',
      isPillar: true,
      pillarBadge: 'Pilar Central',
      items: [
        { text: 'Utilizar médias móveis simples: <span class="cmd-em">SMA 7</span> e <span class="cmd-em">SMA 200</span>.' },
        { text: 'A <span class="cmd-em">SMA 200</span> representa a estrutura principal do mercado.' },
        {
          text: 'Para validar compras, a SMA 200 precisa estar SUBINDO.',
          isSma200Callout: true,
          calloutLabel: 'Regra Fundamental'
        },
        { text: 'Não basta o preço estar acima da média: sua inclinação precisa confirmar a tendência.' },
        { text: 'Utilizar o <span class="cmd-em">Estocástico Lento (8)</span> como indicador complementar.' }
      ]
    },
    {
      number: '03',
      title: 'FORÇA RELATIVA',
      icon: 'target',
      items: [
        { text: 'Priorizar ativos com desempenho superior ao mercado.' },
        { text: 'Buscar líderes dentro de seus respectivos setores.' },
        { text: 'Evitar ativos com fraqueza relativa.' }
      ]
    },
    {
      number: '04',
      title: 'VOLATILIDADE CONTROLADA',
      icon: 'volatility',
      items: [
        { text: 'Priorizar volatilidade adequada para operações de tendência.' },
        { text: 'Evitar ativos excessivamente voláteis e erráticos.' },
        { text: 'Utilizar <span class="cmd-em">ATR(21)</span> como referência de volatilidade e gestão de risco.' }
      ]
    },
    {
      number: '05',
      title: 'LIQUIDEZ',
      icon: 'liquidity',
      items: [
        { text: 'Exigir pelo menos <span class="cmd-em">500 negócios</span> como referência mínima.', highlight: true },
        { text: 'Evitar ativos com pouca negociação e formação de preços irregular.' }
      ]
    },
    {
      number: '06',
      title: 'PRICE ACTION',
      icon: 'candles',
      items: [
        { text: 'Priorizar movimentos fluidos, organizados e construtivos.' },
        { text: 'Buscar tendências com avanços e contrações saudáveis.' },
        { text: 'Evitar gráficos erráticos e sem estrutura.' }
      ]
    },
    {
      number: '07',
      title: 'GATILHO DE ENTRADA',
      icon: 'crosshair',
      items: [
        { text: 'Entrar somente com gatilho técnico válido.' },
        { text: 'Priorizar setups como <span class="cmd-em">Pullbacks</span>, <span class="cmd-em">1-2-3</span> e <span class="cmd-em">Inside Bar</span>.', highlight: true },
        { text: 'Não antecipar entradas nem perseguir preços.' }
      ]
    },
    {
      number: '08',
      title: 'GESTÃO DE RISCO',
      icon: 'shield',
      items: [
        { text: 'Definir o risco antes de abrir qualquer operação.' },
        { text: 'Dimensionar a posição conforme o risco permitido.' },
        { text: 'Respeitar limites individuais e do portfólio.' }
      ]
    },
    {
      number: '09',
      title: 'POSICIONAMENTO E PORTFÓLIO',
      icon: 'portfolio',
      items: [
        { text: 'Controlar o capital alocado por operação.' },
        { text: 'Respeitar limites de exposição e Heat do portfólio.' },
        { text: 'Evitar concentração excessiva em ativos correlacionados.' }
      ]
    },
    {
      number: '10',
      title: 'GESTÃO DA POSIÇÃO',
      icon: 'layers',
      items: [
        { text: 'Utilizar <span class="cmd-em">ATR(21)</span> para Stop e Trailing Stop.' },
        { text: 'Não utilizar stops excessivamente apertados.' },
        { text: 'Fazer pyramiding somente quando o risco da posição estiver neutralizado.' }
      ]
    },
    {
      number: '11',
      title: 'CONTEXTO DE MERCADO',
      icon: 'globe',
      items: [
        { text: 'Operar preferencialmente em ambientes favoráveis às tendências.' },
        { text: 'Respeitar o ciclo do mercado e a direção dos índices de referência.' },
        { text: 'Evitar operações em lateralização desfavorável.' }
      ]
    },
    {
      number: '12',
      title: 'DISCIPLINA E CONSISTÊNCIA',
      icon: 'mindset',
      items: [
        { text: 'Seguir o método sem improvisações.' },
        { text: 'Não operar por ansiedade, euforia ou necessidade de recuperar perdas.' },
        { text: 'Priorizar qualidade acima da quantidade.' },
        { text: 'Preservar o capital em primeiro lugar.' }
      ]
    }
  ]);

  const HIGHLIGHT_OBJECTIVE = Object.freeze({
    headline: 'O OBJETIVO NÃO É OPERAR MAIS. É OPERAR MELHOR.',
    description: 'Operar ativos líderes, em tendências consistentes, com estrutura sólida, força relativa, volatilidade controlada e risco calculado.'
  });

  function renderItem(item) {
    if (item.isSma200Callout) {
      return `
        <li class="cmd-sma200-callout" data-highlight="sma200-ascending">
          <span class="cmd-check">${ICONS.check}</span>
          <div>
            <span class="cmd-sma200-callout-label">${item.calloutLabel || 'Regra Fundamental'}</span>
            <span>${item.text}</span>
          </div>
        </li>
      `;
    }

    return `
      <li class="cmd-card-item${item.highlight ? ' cmd-card-item--highlight' : ''}">
        <span class="cmd-check">${ICONS.check}</span>
        <span>${item.text}</span>
      </li>
    `;
  }

  function renderCard(cmd) {
    const pillarClass = cmd.isPillar ? ' cmd-card--pillar' : '';
    const badgeHtml = cmd.pillarBadge
      ? `<span class="cmd-pillar-badge">${cmd.pillarBadge}</span>`
      : '';

    return `
      <article class="cmd-card${pillarClass}" data-commandment="${cmd.number}">
        <header class="cmd-card-head">
          <div class="cmd-card-head-top">
            <div class="cmd-card-num-group">
              <span class="cmd-card-num">${cmd.number}</span>
              ${badgeHtml}
            </div>
            <div class="cmd-card-icon">${ICONS[cmd.icon] || ICONS.target}</div>
          </div>
          <h2 class="cmd-card-title">${cmd.title}</h2>
        </header>
        <div class="cmd-card-body">
          <ul class="cmd-card-list">
            ${cmd.items.map(renderItem).join('')}
          </ul>
        </div>
      </article>
    `;
  }

  function renderTraderCommandments(targetEl) {
    const container = targetEl || (typeof document !== 'undefined' ? document.getElementById('commandments') : null);
    if (!container) return;

    container.innerHTML = `
      <div class="cmd-shell" data-testid="trader-commandments-panel">
        <section class="cmd-hero" aria-label="Os 12 Mandamentos do Trader Profissional">
          <div class="cmd-hero-inner">
            <div class="cmd-hero-kicker">The Healthy Trend Trader · Código de Conduta</div>
            <h1 class="cmd-hero-title">
              OS 12 MANDAMENTOS DO
              <span class="cmd-hero-title-gold">TRADER PROFISSIONAL</span>
            </h1>
            <p class="cmd-hero-subtitle">
              O checklist da operação de alta qualidade — disciplina, método e consistência para operar com vantagem no mercado.
            </p>
            <div class="cmd-hero-pillars" aria-label="Indicadores da Metodologia">
              <span class="cmd-pillar-chip">
                <span class="cmd-pillar-chip-icon">${ICONS.candles}</span>
                <span>Gráfico Diário Exclusivo</span>
              </span>
              <span class="cmd-pillar-chip cmd-pillar-chip--gold">
                <span class="cmd-pillar-chip-icon">${ICONS.trendUp}</span>
                <span>SMA 200 Ascendente (Subindo)</span>
              </span>
              <span class="cmd-pillar-chip">
                <span class="cmd-pillar-chip-icon">${ICONS.volatility}</span>
                <span>SMA 7 &amp; Estocástico Lento (8)</span>
              </span>
            </div>
          </div>
        </section>

        <section class="cmd-grid" aria-label="Lista dos 12 Mandamentos">
          ${COMMANDMENTS.map(renderCard).join('')}
        </section>

        <section class="cmd-objective" aria-label="Destaque Principal">
          <div class="cmd-objective-icon">${ICONS.bannerTarget}</div>
          <div class="cmd-objective-content">
            <div class="cmd-objective-kicker">Destaque Principal · Princípio Inegociável</div>
            <h2 class="cmd-objective-quote">${HIGHLIGHT_OBJECTIVE.headline}</h2>
            <p class="cmd-objective-desc">${HIGHLIGHT_OBJECTIVE.description}</p>
          </div>
          ${ICONS.watermarkCandles}
        </section>
      </div>
    `;
  }

  const exportsObj = {
    COMMANDMENTS,
    HIGHLIGHT_OBJECTIVE,
    renderTraderCommandments
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = exportsObj;
  }
  if (root) {
    root.TraderCommandments = exportsObj;
    root.renderTraderCommandments = renderTraderCommandments;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
