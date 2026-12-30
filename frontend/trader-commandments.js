/**
 * NINJA SWING TRADE — OS 12 MANDAMENTOS DO TRADER PROFISSIONAL
 *
 * Experiência cinematográfica minimalista organizada em 4 pilares visuais,
 * com leitura completa progressiva em modal detalhado e progresso de estudo
 * individual persistido via workspace-state (com fallback em localStorage).
 *
 * IMPORTANTE: O conteúdo estratégico dos 12 mandamentos é preservado integralmente.
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'healthy-trend-trader-commandments-progress-v1';

  const ICONS = {
    check: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
    arrowRight: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
    arrowLeft: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
    close: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    watermarkCandles: `<svg class="cmd-objective-watermark" viewBox="0 0 220 96" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <line x1="18" y1="58" x2="18" y2="90"/><rect x="13" y="66" width="10" height="16" fill="currentColor" opacity="0.38"/>
      <line x1="46" y1="48" x2="46" y2="84"/><rect x="41" y="56" width="10" height="18" fill="currentColor" opacity="0.45"/>
      <line x1="74" y1="42" x2="74" y2="78"/><rect x="69" y="50" width="10" height="16" fill="currentColor" opacity="0.52"/>
      <line x1="102" y1="30" x2="102" y2="72"/><rect x="97" y="38" width="10" height="20" fill="currentColor" opacity="0.6"/>
      <line x1="130" y1="22" x2="130" y2="62"/><rect x="125" y="30" width="10" height="18" fill="currentColor" opacity="0.7"/>
      <line x1="158" y1="14" x2="158" y2="54"/><rect x="153" y="22" width="10" height="20" fill="currentColor" opacity="0.8"/>
      <line x1="186" y1="8" x2="186" y2="46"/><rect x="181" y="16" width="10" height="18" fill="currentColor" opacity="0.9"/>
      <polyline points="12,72 46,60 74,56 102,44 130,36 158,28 186,18 212,10" stroke-width="1.5" opacity="0.5"/>
    </svg>`
  };

  const PILLARS = Object.freeze([
    {
      id: 'market-reading',
      number: '01',
      title: 'LEITURA DE MERCADO',
      image: 'assets/commandments/pillar-01-reading.jpg',
      imagePosition: '42% 30%',
      commandmentNumbers: Object.freeze(['01', '02', '03', '04'])
    },
    {
      id: 'execution',
      number: '02',
      title: 'EXECUÇÃO',
      image: 'assets/commandments/pillar-02-execution.jpg',
      imagePosition: '62% 28%',
      commandmentNumbers: Object.freeze(['05', '06', '07'])
    },
    {
      id: 'protection',
      number: '03',
      title: 'PROTEÇÃO',
      image: 'assets/commandments/pillar-03-protection.jpg',
      imagePosition: '50% 22%',
      commandmentNumbers: Object.freeze(['08', '09', '10'])
    },
    {
      id: 'mindset',
      number: '04',
      title: 'MENTALIDADE',
      image: 'assets/commandments/pillar-04-mindset.jpg',
      imagePosition: '48% 32%',
      commandmentNumbers: Object.freeze(['11', '12'])
    }
  ]);

  const COMMANDMENTS = Object.freeze([
    {
      number: '01',
      title: 'TIME FRAME DIÁRIO',
      pillarId: 'market-reading',
      artPosition: '28% 36%',
      isPillar: true,
      items: [
        { text: 'Operar exclusivamente pelo gráfico <span class="cmd-em">Diário</span>.', highlight: true },
        { text: 'Priorizar estruturas sólidas e movimentos com menos ruído.' },
        { text: 'Não utilizar timeframes menores para decisões operacionais.' }
      ]
    },
    {
      number: '02',
      title: 'ESTRUTURA DA TENDÊNCIA',
      pillarId: 'market-reading',
      artPosition: '42% 28%',
      isPillar: true,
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
      pillarId: 'market-reading',
      artPosition: '66% 42%',
      items: [
        { text: 'Priorizar ativos com desempenho superior ao mercado.' },
        { text: 'Buscar líderes dentro de seus respectivos setores.' },
        { text: 'Evitar ativos com fraqueza relativa.' }
      ]
    },
    {
      number: '04',
      title: 'VOLATILIDADE CONTROLADA',
      pillarId: 'market-reading',
      artPosition: '84% 50%',
      items: [
        { text: 'Priorizar volatilidade adequada para operações de tendência.' },
        { text: 'Evitar ativos excessivamente voláteis e erráticos.' },
        { text: 'Utilizar <span class="cmd-em">ATR(21)</span> como referência de volatilidade e gestão de risco.' }
      ]
    },
    {
      number: '05',
      title: 'LIQUIDEZ',
      pillarId: 'execution',
      artPosition: '36% 42%',
      items: [
        { text: 'Exigir pelo menos <span class="cmd-em">500 negócios</span> como referência mínima.', highlight: true },
        { text: 'Evitar ativos com pouca negociação e formação de preços irregular.' }
      ]
    },
    {
      number: '06',
      title: 'PRICE ACTION',
      pillarId: 'execution',
      artPosition: '58% 36%',
      items: [
        { text: 'Priorizar movimentos fluidos, organizados e construtivos.' },
        { text: 'Buscar tendências com avanços e contrações saudáveis.' },
        { text: 'Evitar gráficos erráticos e sem estrutura.' }
      ]
    },
    {
      number: '07',
      title: 'GATILHO DE ENTRADA',
      pillarId: 'execution',
      artPosition: '76% 48%',
      items: [
        { text: 'Entrar somente com gatilho técnico válido.' },
        { text: 'Priorizar setups como <span class="cmd-em">Pullbacks</span>, <span class="cmd-em">1-2-3</span> e <span class="cmd-em">Inside Bar</span>.', highlight: true },
        { text: 'Não antecipar entradas nem perseguir preços.' }
      ]
    },
    {
      number: '08',
      title: 'GESTÃO DE RISCO',
      pillarId: 'protection',
      artPosition: '46% 24%',
      items: [
        { text: 'Definir o risco antes de abrir qualquer operação.' },
        { text: 'Dimensionar a posição conforme o risco permitido.' },
        { text: 'Respeitar limites individuais e do portfólio.' }
      ]
    },
    {
      number: '09',
      title: 'POSICIONAMENTO E PORTFÓLIO',
      pillarId: 'protection',
      artPosition: '62% 40%',
      items: [
        { text: 'Controlar o capital alocado por operação.' },
        { text: 'Respeitar limites de exposição e Heat do portfólio.' },
        { text: 'Evitar concentração excessiva em ativos correlacionados.' }
      ]
    },
    {
      number: '10',
      title: 'GESTÃO DA POSIÇÃO',
      pillarId: 'protection',
      artPosition: '36% 52%',
      items: [
        { text: 'Utilizar <span class="cmd-em">ATR(21)</span> para Stop e Trailing Stop.' },
        { text: 'Não utilizar stops excessivamente apertados.' },
        { text: 'Fazer pyramiding somente quando o risco da posição estiver neutralizado.' }
      ]
    },
    {
      number: '11',
      title: 'CONTEXTO DE MERCADO',
      pillarId: 'mindset',
      artPosition: '70% 42%',
      items: [
        { text: 'Operar preferencialmente em ambientes favoráveis às tendências.' },
        { text: 'Respeitar o ciclo do mercado e a direção dos índices de referência.' },
        { text: 'Evitar operações em lateralização desfavorável.' }
      ]
    },
    {
      number: '12',
      title: 'DISCIPLINA E CONSISTÊNCIA',
      pillarId: 'mindset',
      artPosition: '42% 30%',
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
    description: 'Qualidade, consistência, preservação do capital e execução disciplinada.'
  });

  const VALID_NUMBERS = new Set(COMMANDMENTS.map(c => c.number));

  const viewState = {
    activePillarId: 'market-reading',
    selectedNumber: null,
    listenersBound: false,
    lastContainer: null
  };

  function getStorageAdapter() {
    if (root?.healthyTrendWorkspace?.storage) return root.healthyTrendWorkspace.storage;
    if (typeof localStorage !== 'undefined') return localStorage;
    return null;
  }

  function loadStudiedSet(adapter) {
    const store = adapter || getStorageAdapter();
    if (!store || typeof store.getItem !== 'function') return new Set();
    try {
      let raw = store.getItem(STORAGE_KEY);
      if (!raw && typeof localStorage !== 'undefined' && store !== localStorage) {
        raw = localStorage.getItem(STORAGE_KEY);
      }
      if (!raw) return new Set();
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.studied) ? parsed.studied : []);
      return new Set(list.map(n => String(n).padStart(2, '0')).filter(n => VALID_NUMBERS.has(n)));
    } catch (_) {
      return new Set();
    }
  }

  function saveStudiedSet(studiedSet, adapter) {
    const store = adapter || getStorageAdapter();
    const list = COMMANDMENTS.map(c => c.number).filter(n => studiedSet.has(n));
    const payload = JSON.stringify({
      version: 1,
      studied: list,
      updatedAt: new Date().toISOString()
    });
    if (store && typeof store.setItem === 'function') {
      try { store.setItem(STORAGE_KEY, payload); } catch (_) {}
    }
    if (typeof localStorage !== 'undefined' && store !== localStorage) {
      try { localStorage.setItem(STORAGE_KEY, payload); } catch (_) {}
    }
    return new Set(list);
  }

  function toggleCommandmentStudied(number, adapter) {
    const normalized = String(number || '').padStart(2, '0');
    if (!VALID_NUMBERS.has(normalized)) return loadStudiedSet(adapter);
    const set = loadStudiedSet(adapter);
    if (set.has(normalized)) set.delete(normalized);
    else set.add(normalized);
    return saveStudiedSet(set, adapter);
  }

  function getProgressStats(studiedSet, numbersSubset) {
    const pool = Array.isArray(numbersSubset) ? numbersSubset : COMMANDMENTS.map(c => c.number);
    const total = pool.length;
    const studiedCount = pool.reduce((acc, num) => acc + (studiedSet.has(num) ? 1 : 0), 0);
    const percent = total > 0 ? (studiedCount / total) * 100 : 0;
    return {
      studiedCount,
      total,
      studiedLabel: String(studiedCount).padStart(2, '0'),
      totalLabel: String(total).padStart(2, '0'),
      percent,
      percentLabel: `${percent.toFixed(1).replace('.', ',')}%`,
      isComplete: total > 0 && studiedCount === total
    };
  }

  function getPillarById(pillarId) {
    return PILLARS.find(p => p.id === pillarId) || PILLARS[0];
  }

  function getCommandmentByNumber(number) {
    const normalized = String(number || '').padStart(2, '0');
    return COMMANDMENTS.find(c => c.number === normalized) || null;
  }

  function getFundamentalRule(cmd) {
    return (
      cmd.items.find(item => item.isSma200Callout) ||
      cmd.items.find(item => item.highlight) ||
      cmd.items[0]
    );
  }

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

  function renderEvolutionBar(studiedSet) {
    const stats = getProgressStats(studiedSet);
    const widthPct = Math.min(100, Math.max(0, stats.percent)).toFixed(1);
    return `
      <div class="cmd-evolution" aria-label="Evolução de estudo">
        <span class="cmd-evolution-label">${stats.studiedLabel} / ${stats.totalLabel}</span>
        <div class="cmd-evolution-track" role="progressbar" aria-label="Progresso de estudo" aria-valuenow="${Math.round(stats.percent)}" aria-valuemin="0" aria-valuemax="100">
          <div class="cmd-evolution-fill${stats.isComplete ? ' is-complete' : ''}" style="width: ${widthPct}%"></div>
        </div>
      </div>
    `;
  }

  function renderPillarCard(pillar, activePillarId) {
    const isActive = activePillarId === pillar.id;
    const nums = pillar.commandmentNumbers.join(' · ');

    return `
      <button type="button"
              class="cmd-pillar-card${isActive ? ' is-active' : ''}"
              data-cmd-pillar="${pillar.id}"
              aria-pressed="${isActive}">
        <img class="cmd-pillar-bg"
             src="${pillar.image}"
             alt=""
             style="object-position: ${pillar.imagePosition};"
             loading="lazy"
             aria-hidden="true" />
        <div class="cmd-pillar-scrim" aria-hidden="true"></div>
        <div class="cmd-pillar-overlay">
          <span class="cmd-pillar-num">${pillar.number}</span>
          <h2 class="cmd-pillar-title">${pillar.title}</h2>
          <span class="cmd-pillar-range">${nums}</span>
        </div>
      </button>
    `;
  }

  function renderVisualMandamentoCard(cmd, studiedSet) {
    const isStudied = studiedSet.has(cmd.number);
    const pillar = getPillarById(cmd.pillarId);
    const cropStyles = {
      '01': 'object-position: 14% 72%; transform: scale(1.38);',
      '02': 'object-position: 36% 24%; transform: scale(1.26);',
      '03': 'object-position: 78% 48%; transform: scale(1.42);',
      '04': 'object-position: 92% 76%; transform: scale(1.52);',
      '05': 'object-position: 18% 34%; transform: scale(1.36);',
      '06': 'object-position: 62% 28%; transform: scale(1.24);',
      '07': 'object-position: 86% 62%; transform: scale(1.45);',
      '08': 'object-position: 48% 22%; transform: scale(1.28);',
      '09': 'object-position: 22% 58%; transform: scale(1.42);',
      '10': 'object-position: 84% 48%; transform: scale(1.42);',
      '11': 'object-position: 82% 40%; transform: scale(1.34);',
      '12': 'object-position: 44% 30%; transform: scale(1.24);'
    };
    const imgStyle = cropStyles[cmd.number] || `object-position: ${cmd.artPosition || pillar.imagePosition};`;

    return `
      <article class="cmd-visual-card${cmd.isPillar ? ' is-central' : ''}${isStudied ? ' is-studied' : ''}"
               data-commandment="${cmd.number}"
               data-cmd-open="${cmd.number}"
               role="button"
               tabindex="0"
               aria-label="Mandamento ${cmd.number}: ${cmd.title}">
        <img class="cmd-visual-bg"
             src="${pillar.image}"
             alt=""
             style="${imgStyle}"
             loading="lazy"
             aria-hidden="true" />
        <div class="cmd-visual-scrim" aria-hidden="true"></div>
        <button type="button"
                class="cmd-visual-check${isStudied ? ' is-done' : ''}"
                data-cmd-toggle="${cmd.number}"
                aria-pressed="${isStudied}"
                title="${isStudied ? 'Estudado (clique para desmarcar)' : 'Marcar como estudado'}">
          ${isStudied ? ICONS.check : ''}
        </button>
        <div class="cmd-visual-content">
          <span class="cmd-visual-num">${cmd.number}</span>
          <h3 class="cmd-visual-title">${cmd.title}</h3>
        </div>
      </article>
    `;
  }

  function renderCommandmentModalHtml(number, studiedSet) {
    const cmd = getCommandmentByNumber(number);
    if (!cmd) return '';
    const idx = COMMANDMENTS.findIndex(c => c.number === cmd.number);
    const prev = idx > 0 ? COMMANDMENTS[idx - 1] : null;
    const next = idx < COMMANDMENTS.length - 1 ? COMMANDMENTS[idx + 1] : null;
    const pillar = getPillarById(cmd.pillarId);
    const fundamental = getFundamentalRule(cmd);
    const isStudied = studiedSet.has(cmd.number);

    return `
      <div class="cmd-modal-backdrop" data-cmd-modal-backdrop role="presentation">
        <div class="cmd-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="cmdModalTitle">
          <header class="cmd-modal-hero">
            <img class="cmd-modal-hero-img"
                 src="${pillar.image}"
                 alt=""
                 style="object-position: ${pillar.imagePosition};"
                 aria-hidden="true" />
            <div class="cmd-modal-hero-scrim" aria-hidden="true"></div>
            <button type="button" class="cmd-modal-close" data-cmd-close aria-label="Fechar">${ICONS.close}</button>
            <div class="cmd-modal-hero-content">
              <span class="cmd-modal-pillar-tag">PILAR ${pillar.number} · ${pillar.title}</span>
              <h2 id="cmdModalTitle" class="cmd-modal-title">${cmd.number} — ${cmd.title}</h2>
            </div>
          </header>

          <div class="cmd-modal-body">
            <div class="cmd-modal-fundamental">
              <span class="cmd-modal-label">${fundamental.calloutLabel || 'Regra Fundamental'}</span>
              <p>${fundamental.text}</p>
            </div>

            <ul class="cmd-card-list cmd-modal-list">
              ${cmd.items.map(renderItem).join('')}
            </ul>

            <div class="cmd-modal-study-row">
              <button type="button"
                      class="cmd-modal-study-btn${isStudied ? ' is-done' : ''}"
                      data-cmd-toggle="${cmd.number}"
                      aria-pressed="${isStudied}">
                ${isStudied ? `${ICONS.check}<span>Estudado</span>` : '<span>Marcar como estudado</span>'}
              </button>
            </div>
          </div>

          <footer class="cmd-modal-foot">
            <button type="button" class="cmd-modal-nav-btn" ${prev ? `data-cmd-open="${prev.number}"` : 'disabled'}>
              ${ICONS.arrowLeft}
              <span>${prev ? prev.number : '—'}</span>
            </button>
            <span class="cmd-modal-counter">${cmd.number} / 12</span>
            <button type="button" class="cmd-modal-nav-btn" ${next ? `data-cmd-open="${next.number}"` : 'disabled'}>
              <span>${next ? next.number : '—'}</span>
              ${ICONS.arrowRight}
            </button>
          </footer>
        </div>
      </div>
    `;
  }

  function bindEvents(container) {
    if (viewState.listenersBound || typeof document === 'undefined') return;
    if (!container || typeof container.addEventListener !== 'function') return;
    viewState.listenersBound = true;

    container.addEventListener('click', (event) => {
      const target = event.target;
      if (!target || typeof target.closest !== 'function') return;

      const toggleBtn = target.closest('[data-cmd-toggle]');
      if (toggleBtn) {
        event.stopPropagation();
        toggleCommandmentStudied(toggleBtn.getAttribute('data-cmd-toggle'));
        renderTraderCommandments(viewState.lastContainer || container);
        return;
      }

      const pillarBtn = target.closest('[data-cmd-pillar]');
      if (pillarBtn) {
        viewState.activePillarId = pillarBtn.getAttribute('data-cmd-pillar') || 'market-reading';
        renderTraderCommandments(viewState.lastContainer || container);
        return;
      }

      const showAllBtn = target.closest('[data-cmd-view-all]');
      if (showAllBtn) {
        viewState.activePillarId = viewState.activePillarId === 'all' ? 'market-reading' : 'all';
        renderTraderCommandments(viewState.lastContainer || container);
        return;
      }

      if (target.closest('[data-cmd-close]') || target.matches('[data-cmd-modal-backdrop]')) {
        viewState.selectedNumber = null;
        renderTraderCommandments(viewState.lastContainer || container);
        return;
      }

      const openEl = target.closest('[data-cmd-open]');
      if (openEl) {
        const nextCmd = getCommandmentByNumber(openEl.getAttribute('data-cmd-open'));
        if (nextCmd) {
          viewState.selectedNumber = nextCmd.number;
          if (viewState.activePillarId !== 'all') viewState.activePillarId = nextCmd.pillarId;
          renderTraderCommandments(viewState.lastContainer || container);
        }
      }
    });

    container.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const card = event.target?.closest?.('.cmd-visual-card[data-cmd-open]');
      if (!card || event.target.closest('[data-cmd-toggle]')) return;
      event.preventDefault();
      viewState.selectedNumber = card.getAttribute('data-cmd-open');
      renderTraderCommandments(viewState.lastContainer || container);
    });

    document.addEventListener('keydown', (event) => {
      if (!viewState.selectedNumber) return;
      if (event.key === 'Escape') {
        viewState.selectedNumber = null;
        renderTraderCommandments(viewState.lastContainer);
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        const idx = COMMANDMENTS.findIndex(c => c.number === viewState.selectedNumber);
        const nextIdx = event.key === 'ArrowRight' ? idx + 1 : idx - 1;
        if (nextIdx >= 0 && nextIdx < COMMANDMENTS.length) {
          const nextCmd = COMMANDMENTS[nextIdx];
          viewState.selectedNumber = nextCmd.number;
          if (viewState.activePillarId !== 'all') viewState.activePillarId = nextCmd.pillarId;
          renderTraderCommandments(viewState.lastContainer);
        }
      }
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('healthyTrend:workspaceLoaded', () => {
        if (viewState.lastContainer && viewState.lastContainer.classList?.contains('active')) {
          renderTraderCommandments(viewState.lastContainer);
        }
      });
    }
  }

  function renderTraderCommandments(targetEl, options) {
    const container = targetEl || (typeof document !== 'undefined' ? document.getElementById('commandments') : null);
    if (!container) return;
    viewState.lastContainer = container;

    if (options?.activePillarId) viewState.activePillarId = options.activePillarId;
    if (options && 'selectedNumber' in options) viewState.selectedNumber = options.selectedNumber;

    const studiedSet = options?.studiedSet instanceof Set ? options.studiedSet : loadStudiedSet();
    const isAll = viewState.activePillarId === 'all';
    const activePillar = isAll ? null : getPillarById(viewState.activePillarId);
    const visibleCommandments = isAll
      ? COMMANDMENTS
      : COMMANDMENTS.filter(c => c.pillarId === activePillar.id);

    container.innerHTML = `
      <div class="cmd-shell" data-testid="trader-commandments-panel">
        <section class="cmd-hero" aria-label="Os 12 Mandamentos do Trader Profissional">
          <div class="cmd-hero-ninja-art" aria-hidden="true"></div>
          <div class="cmd-hero-scrim" aria-hidden="true"></div>
          <div class="cmd-hero-inner">
            <div class="cmd-hero-kicker">NINJA SWING TRADE · CÓDIGO DE CONDUTA</div>
            <h1 class="cmd-hero-title">
              OS 12 MANDAMENTOS DO
              <span class="cmd-hero-title-gold">TRADER PROFISSIONAL</span>
            </h1>
            <p class="cmd-hero-subtitle">Disciplina, método, consistência e controle de risco.</p>
          </div>
        </section>

        ${renderEvolutionBar(studiedSet)}

        <section class="cmd-pillars-section" aria-label="Quatro Pilares">
          <div class="cmd-pillars-grid">
            ${PILLARS.map(p => renderPillarCard(p, isAll ? '' : activePillar.id)).join('')}
          </div>
        </section>

        <section class="cmd-active-section" aria-label="Mandamentos">
          <div class="cmd-active-head">
            <h2 class="cmd-active-title">${isAll ? 'TODOS OS MANDAMENTOS' : activePillar.title}</h2>
            <button type="button" class="cmd-view-all-btn${isAll ? ' is-active' : ''}" data-cmd-view-all aria-pressed="${isAll}">
              ${isAll ? 'Por pilar' : 'Ver todos'}
            </button>
          </div>
          <div class="cmd-visual-grid${isAll ? ' is-all' : ''}" data-pillar-view="${isAll ? 'all' : activePillar.id}">
            ${visibleCommandments.map(cmd => renderVisualMandamentoCard(cmd, studiedSet)).join('')}
          </div>
        </section>

        <section class="cmd-objective" aria-label="Princípio Inegociável">
          <div class="cmd-objective-content">
            <h2 class="cmd-objective-quote">${HIGHLIGHT_OBJECTIVE.headline}</h2>
            <p class="cmd-objective-desc">${HIGHLIGHT_OBJECTIVE.description}</p>
          </div>
          ${ICONS.watermarkCandles}
        </section>

        ${viewState.selectedNumber ? renderCommandmentModalHtml(viewState.selectedNumber, studiedSet) : ''}
      </div>
    `;

    bindEvents(container);
  }

  const exportsObj = {
    STORAGE_KEY,
    PILLARS,
    COMMANDMENTS,
    HIGHLIGHT_OBJECTIVE,
    loadStudiedSet,
    saveStudiedSet,
    toggleCommandmentStudied,
    getProgressStats,
    renderCommandmentModalHtml,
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
