/* Regras do Trader — Experiência Premium WHITE (Luz/Samurai) & BLACK (Sombra/Ninja) */
(function () {
  'use strict';

  const STORAGE_KEY_CHECKLIST = 'healthyTrendRulesChecklist';

  const ICONS = {
    lotus: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16 25c-4-2-7-6.5-7-11.5 2.6.8 5 2.7 7 5.5 2-2.8 4.4-4.7 7-5.5 0 5-3 9.5-7 11.5Z"/><path d="M16 19c-1.8-3.8-2-8.2 0-12 2 3.8 1.8 8.2 0 12Z"/><path d="M9.4 17.5C6.5 16.8 4.2 18 3 20c2.2 2.8 6.4 4.5 11.5 4.8"/><path d="M22.6 17.5c2.9-.7 5.2.5 6.4 2.5-2.2 2.8-6.4 4.5-11.5 4.8"/></svg>`,
    target: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="14" r="9.5"/><circle cx="14" cy="14" r="5"/><circle cx="14" cy="14" r="1.4" fill="currentColor"/><path d="M14 14l7.5-7.5M18.5 6.5h3v3"/></svg>`,
    execute: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 22h18"/><path d="M8 22v-6M13.5 22V12M19 22V8"/><path d="M6.5 13.5L13 8l4 3 5-5.5"/><path d="M18.5 5.5H22V9"/></svg>`,
    shield: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3.5L22 6.8v6.5c0 5.3-3.4 9.5-8 11.2-4.6-1.7-8-5.9-8-11.2V6.8L14 3.5Z"/><path d="M10.5 14.2l2.5 2.5 4.8-5"/></svg>`,
    evolve: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 21.5h19"/><path d="M7.5 17.5v4M12 14v7.5M16.5 10.5v11M21 7v14.5"/><path d="M6 12.5l6.5-5.5 4.2 3L22 4.5"/></svg>`,
    checklistHead: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.3l2.4 2.4 4.8-5"/></svg>`,
    stage01: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"/><path d="M9 10h6M9 14h6M9 18h3.5"/></svg>`,
    stage02: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4v16M6 8h0M12 3v18M18 6v12"/><rect x="4.5" y="8" width="3" height="6" rx=".7" fill="currentColor" fill-opacity=".22"/><rect x="10.5" y="6" width="3" height="9" rx=".7" fill="currentColor" fill-opacity=".22"/><rect x="16.5" y="10" width="3" height="5" rx=".7" fill="currentColor" fill-opacity=".22"/></svg>`,
    stage03: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><path d="M7 16v4M12 12v8M17 8v12"/><path d="M5.5 11.5L11 7l4 2.5L19 5"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11"/><path d="M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11"/></svg>`,
    warning: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.2L2.8 19.5a1.2 1.2 0 0 0 1 1.8h16.4a1.2 1.2 0 0 0 1-1.8L12 3.2Z"/><path d="M12 9.5v4.5M12 17.2h.01"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>`,
    dontFomo: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19.5 6.5c4.5 1 7.5 4.2 8.2 8.5-3.2 1.4-6.4 3.5-9 6.5l-4.2-4.2c3-2.6 5.1-5.8 5-10.8Z" fill="currentColor" fill-opacity=".18"/><path d="M14.5 17.3l-4.5 1.2 3.8 3.8 1.2-4.5"/><circle cx="22.3" cy="12.7" r="1.8" fill="currentColor"/><path d="M10.5 23.5c-2.2 1-3.5 3.2-3.5 6 2.8 0 5-1.3 6-3.5"/></svg>`,
    dontRevenge: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 25L25 11M22 10l4 4M9.5 22.5l4 4M11 11l14 14M10 14l4-4M22.5 26.5l4-4"/><circle cx="18" cy="18" r="11.5" stroke-opacity=".35"/></svg>`,
    dontLeverage: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="14" cy="24" rx="6.5" ry="2.6" fill="currentColor" fill-opacity=".16"/><path d="M7.5 20v4c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6v-4"/><ellipse cx="14" cy="19.5" rx="6.5" ry="2.6"/><ellipse cx="14" cy="15" rx="6.5" ry="2.6"/><path d="M25.5 11.5l5 9h-10l5-9Z" fill="currentColor" fill-opacity=".16"/><path d="M25.5 15v2.3M25.5 18.8h.01"/></svg>`,
    dontMoveStop: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 10h20" stroke-dasharray="3 2.5" stroke-opacity=".7"/><path d="M18 11v15.5"/><path d="M12.5 21L18 26.5l5.5-5.5"/><rect x="11" y="6.5" width="14" height="3.2" rx="1.6" fill="currentColor" fill-opacity=".22"/></svg>`,
    dontOvertrade: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 8v20M18 6v24M27 9v18"/><rect x="7" y="13" width="4" height="9" rx=".8" fill="currentColor" fill-opacity=".22"/><rect x="16" y="10" width="4" height="12" rx=".8" fill="currentColor" fill-opacity=".22"/><rect x="25" y="14" width="4" height="8" rx=".8" fill="currentColor" fill-opacity=".22"/><path d="M6 27l24-18" stroke-opacity=".4"/></svg>`,
    dontFear: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 24c1.2-6 5.2-10 12.5-10h5"/><path d="M23 9.5L27.5 14 23 18.5"/><path d="M8.5 12v14.5h9" stroke-opacity=".45"/></svg>`
  };

  const pillars = [
    { icon: ICONS.target, title: 'Planeje', desc: 'antes de operar.' },
    { icon: ICONS.execute, title: 'Execute', desc: 'com disciplina.' },
    { icon: ICONS.shield, title: 'Proteja', desc: 'seu capital.' },
    { icon: ICONS.evolve, title: 'Evolua', desc: 'com consistência.' }
  ];

  const checklistItems = [
    {
      id: 'setup',
      num: '01',
      title: 'Existe setup?',
      desc: 'Médias SMA 7 / SMA 200 alinhadas, contração de volatilidade ou padrão técnico objetivo.'
    },
    {
      id: 'context',
      num: '02',
      title: 'O contexto está adequado?',
      desc: 'Ciclo de mercado saudável (Modo Up/Transition autorizado) e setor em sincronia.'
    },
    {
      id: 'entry',
      num: '03',
      title: 'Minha entrada está definida?',
      desc: 'Preço exato de disparo e gatilho técnico confirmado, sem perseguir preços esticados.'
    },
    {
      id: 'stop',
      num: '04',
      title: 'Meu stop está definido?',
      desc: 'Stop técnico posicionado abaixo do suporte/mínima da estrutura antes da ordem.'
    },
    {
      id: 'risk',
      num: '05',
      title: 'O risco está dentro da política?',
      desc: 'Risk Budget nominal pelo Grade e Position Sizing pela camada mais conservadora.'
    },
    {
      id: 'emotional',
      num: '06',
      title: 'Estou emocionalmente preparado?',
      desc: 'Mente calma, respiração compassada, sem ansiedade, frustração ou euforia.'
    },
    {
      id: 'reason',
      num: '07',
      title: 'Estou entrando porque existe oportunidade ou porque quero operar?',
      desc: 'A oportunidade surgiu no gráfico ou estou forçando operações por tédio ou pressa?'
    }
  ];

  const executionStages = [
    {
      num: '01',
      icon: ICONS.stage01,
      title: 'Antes do trade · Preparação',
      desc: 'Verifique a permissão do mercado, calcule o position sizing pela camada mais restritiva e confirme o gatilho sem antecipação.'
    },
    {
      num: '02',
      icon: ICONS.stage02,
      title: 'Durante o trade · Condução',
      desc: 'Mantenha o plano, jamais mova o stop para trás e conduza a posição com disciplina pela SMA 7 e estrutura técnica.'
    },
    {
      num: '03',
      icon: ICONS.stage03,
      title: 'Depois do trade · Processamento',
      desc: 'Registre no Diário do Trader, avalie a execução com honestidade e faça uma pausa de 10 minutos antes do próximo trade.'
    }
  ];

  const goldRules = [
    {
      num: '01',
      tag: 'Paciência',
      image: 'assets/trader-rules/rule-01-patience.jpg',
      text: 'Não persiga o mercado quando o preço já estiver longe das médias.'
    },
    {
      num: '02',
      tag: 'Gestão de Risco',
      image: 'assets/trader-rules/rule-02-risk.jpg',
      text: 'Não aumente risco para tentar recuperar perda recente.'
    },
    {
      num: '03',
      tag: 'Autocontrole',
      image: 'assets/trader-rules/rule-03-selfcontrol.jpg',
      text: 'Não opere por vingança após um stop técnico.'
    },
    {
      num: '04',
      tag: 'Seletividade',
      image: 'assets/trader-rules/rule-04-selectivity.jpg',
      text: 'Não opere por tédio quando o mercado estiver lateral ou sem tendência.'
    },
    {
      num: '05',
      tag: 'Governança',
      image: 'assets/trader-rules/rule-05-governance.jpg',
      text: 'Não opere fora da política de risco ou com Grade reprovada.'
    },
    {
      num: '06',
      tag: 'Disciplina Ativa',
      image: 'assets/trader-rules/rule-06-discipline.jpg',
      text: 'Aceite ficar fora do mercado: a paciência é uma posição de valor.'
    },
    {
      num: '07',
      tag: 'Foco no Processo',
      image: 'assets/trader-rules/rule-07-process.jpg',
      text: 'Respeite seu plano do início ao fim: processo acima do resultado.'
    }
  ];

  const dontRules = [
    {
      icon: ICONS.dontFomo,
      name: 'FOMO',
      badge: 'Armadilha Psicológica',
      desc: 'Nunca compre na euforia após 3 candles de alta sem confirmação.'
    },
    {
      icon: ICONS.dontRevenge,
      name: 'Revenge Trading',
      badge: 'Perda de Autocontrole',
      desc: 'Nunca abra ordem imediata logo após ser estopado.'
    },
    {
      icon: ICONS.dontLeverage,
      name: 'Alavancagem Oculta',
      badge: 'Violação de Política',
      desc: 'Nunca arrisque mais do que o Risk Budget autorizado.'
    },
    {
      icon: ICONS.dontMoveStop,
      name: 'Mover Stop',
      badge: 'Erro Gravíssimo',
      desc: 'Nunca arraste o stop para baixo na esperança do preço reverter.'
    },
    {
      icon: ICONS.dontOvertrade,
      name: 'Overtrading',
      badge: 'Excesso de Exposição',
      desc: 'Nunca faça mais de 3 operações simultâneas se o perfil for conservador.'
    },
    {
      icon: ICONS.dontFear,
      name: 'Saída Precoce por Medo',
      badge: 'Ruído Emocional',
      desc: 'Nunca zere uma posição vencedora na primeira oscilação contrária.'
    }
  ];

  function getStoredChecklist() {
    try {
      const data = localStorage.getItem(STORAGE_KEY_CHECKLIST);
      return data ? JSON.parse(data) : {};
    } catch (_) {
      return {};
    }
  }

  function saveStoredChecklist(state) {
    try {
      localStorage.setItem(STORAGE_KEY_CHECKLIST, JSON.stringify(state));
    } catch (_) {}
  }

  window.toggleTraderRuleCheck = function (id) {
    const state = getStoredChecklist();
    state[id] = !state[id];
    saveStoredChecklist(state);
    renderTraderRules();
  };

  window.clearTraderRuleChecklist = function () {
    saveStoredChecklist({});
    renderTraderRules();
    if (typeof showToast === 'function') showToast('Checklist reiniciado.');
  };

  window.checkAllTraderRuleChecklist = function () {
    const all = {};
    checklistItems.forEach(item => { all[item.id] = true; });
    saveStoredChecklist(all);
    renderTraderRules();
    if (typeof showToast === 'function') showToast('Todos os critérios validados.');
  };

  function renderTraderRules() {
    const root = document.getElementById('traderRulesRoot');
    if (!root) return;

    const checks = getStoredChecklist();
    const completedCount = checklistItems.filter(item => !!checks[item.id]).length;
    const isAllComplete = completedCount === checklistItems.length;
    const progressPercent = Math.round((completedCount / checklistItems.length) * 100);

    root.innerHTML = `
      <div class="trader-rules-shell">
        <div class="tr-top-bar">
          <button class="trader-rules-back-btn" type="button" onclick="go('mindset')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            Voltar para Mentalidade
          </button>

          <div class="tr-status-pill ${isAllComplete ? 'complete' : 'pending'}" aria-live="polite">
            <span class="tr-status-dot"></span>
            <span class="tr-status-label">${isAllComplete ? '7/7 Validados — Autorizado' : `${completedCount}/7 Validados`}</span>
            <span class="tr-status-track" title="${progressPercent}% critérios validados">
              <i style="width: ${progressPercent}%"></i>
            </span>
          </div>
        </div>

        <!-- 1. HERO ARTÍSTICO WHITE (SAMURAI) / BLACK (NINJA) -->
        <header class="tr-hero">
          <div class="tr-hero-media" aria-hidden="true"></div>
          <div class="tr-hero-copy">
            <span class="tr-hero-kicker">
              <span class="tr-hero-lotus" aria-hidden="true">${ICONS.lotus}</span>
              REGRAS DO TRADER
            </span>
            <h1>A disciplina é sua<br><em>maior vantagem.</em></h1>
            <p>Um plano claro, regras objetivas e autocontrole para operar com consistência e proteger seu capital.</p>
          </div>
        </header>

        <!-- 2. FAIXA DE QUATRO PILARES -->
        <section class="tr-pillars-strip" aria-label="Os quatro pilares da disciplina">
          ${pillars.map(p => `
            <div class="tr-pillar">
              <span class="tr-pillar-icon" aria-hidden="true">${p.icon}</span>
              <div class="tr-pillar-text">
                <strong>${p.title}</strong>
                <span>${p.desc}</span>
              </div>
            </div>
          `).join('')}
        </section>

        <!-- 3. CHECKLIST & REGRAS DE EXECUÇÃO (LADO A LADO) -->
        <div class="tr-main-grid trader-rules-grid">
          <!-- ESQUERDA: CHECKLIST ANTES DO TRADE -->
          <article class="tr-panel trader-rules-card" data-rules-section="checklist">
            <header class="tr-panel-head">
              <span class="tr-panel-head-icon" aria-hidden="true">${ICONS.checklistHead}</span>
              <div class="tr-panel-head-copy">
                <h2>Checklist antes do trade</h2>
                <p>Valide os 7 critérios antes de clicar em comprar ou vender.</p>
              </div>
              <div class="trader-rules-checklist-actions">
                <button type="button" onclick="clearTraderRuleChecklist()">Limpar</button>
                <button type="button" class="btn-mark-all" onclick="checkAllTraderRuleChecklist()">Marcar todos</button>
              </div>
            </header>

            <div class="tr-checklist trader-rules-checklist">
              ${checklistItems.map(item => {
                const isChecked = !!checks[item.id];
                return `
                  <div class="tr-check-row trader-rules-check-item ${isChecked ? 'checked' : 'pending'}" onclick="toggleTraderRuleCheck('${item.id}')" role="checkbox" aria-checked="${isChecked}" tabindex="0" title="${item.desc}" onkeydown="if(event.key===' '||event.key==='Enter'){event.preventDefault();toggleTraderRuleCheck('${item.id}');}">
                    <span class="tr-check-circle" aria-hidden="true">${ICONS.check}</span>
                    <span class="tr-check-title">${item.title}</span>
                    <span class="tr-check-status">${isChecked ? 'Validado' : 'Pendente'}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </article>

          <!-- DIREITA: REGRAS DE EXECUÇÃO (3 ETAPAS CONECTADAS) -->
          <article class="tr-panel trader-rules-card" data-rules-section="execution">
            <header class="tr-panel-head">
              <span class="tr-panel-head-icon tr-panel-head-icon-exec" aria-hidden="true">${ICONS.lotus}</span>
              <div class="tr-panel-head-copy">
                <h2>Regras de execução</h2>
                <p>O que fazer em cada estágio da operação.</p>
              </div>
            </header>

            <div class="tr-stages trader-rules-sections">
              ${executionStages.map(stage => `
                <div class="tr-stage trader-rules-section">
                  <span class="tr-stage-badge" aria-hidden="true">${stage.icon}</span>
                  <div class="tr-stage-copy">
                    <span class="tr-stage-eyebrow">ETAPA ${stage.num}</span>
                    <strong>${stage.title}</strong>
                    <p>${stage.desc}</p>
                  </div>
                </div>
              `).join('')}
            </div>
          </article>
        </div>

        <!-- 4. AS 7 REGRAS DE OURO -->
        <section class="tr-gold-section trader-rules-gold" data-rules-section="gold">
          <header class="tr-section-head">
            <span class="tr-section-icon tr-gold-icon" aria-hidden="true">${ICONS.trophy}</span>
            <div>
              <h2>As 7 Regras de Ouro</h2>
              <p>Diretrizes comportamentais inegociáveis para preservar seu capital e longevidade.</p>
            </div>
          </header>

          <div class="tr-gold-grid trader-rule-list">
            ${goldRules.map(rule => `
              <article class="tr-gold-card">
                <div class="tr-gold-art">
                  <img src="${rule.image}" alt="${rule.tag}" loading="lazy" decoding="async" />
                </div>
                <div class="tr-gold-body">
                  <span class="tr-gold-num">${rule.num}</span>
                  <h3>${rule.tag}</h3>
                  <p>${rule.text}</p>
                </div>
              </article>
            `).join('')}
          </div>
        </section>

        <!-- 5. LINHA VERMELHA — O QUE NÃO FAZER -->
        <section class="tr-dont-section trader-rules-dont" data-rules-section="dont">
          <header class="tr-dont-head">
            <div class="tr-section-head">
              <span class="tr-section-icon tr-danger-icon" aria-hidden="true">${ICONS.warning}</span>
              <div>
                <h2 aria-label="O que NÃO fazer no NINJA SWING TRADE">O que <em>NÃO</em> fazer no <strong>NINJA SWING TRADE</strong></h2>
                <p>Comportamentos destrutivos que anulam qualquer vantagem matemática do método.</p>
              </div>
            </div>
            <button class="tr-biases-btn" type="button" onclick="go('mentalbiases')">Ver Vieses &amp; Armadilhas →</button>
          </header>

          <div class="tr-dont-grid">
            ${dontRules.map(item => `
              <article class="tr-dont-card">
                <span class="tr-dont-symbol" aria-hidden="true">${item.icon}</span>
                <div class="tr-dont-copy">
                  <div class="tr-dont-title-row">
                    <h3>${item.name}</h3>
                    <span class="tr-dont-badge">${item.badge}</span>
                  </div>
                  <p>${item.desc}</p>
                </div>
              </article>
            `).join('')}
          </div>
        </section>
      </div>
    `;
  }

  window.renderTraderRules = renderTraderRules;

  const prevGo = window.go;
  window.go = function (id) {
    if (typeof prevGo === 'function') prevGo(id);
    if (id === 'traderrules') {
      renderTraderRules();
    }
  };

  if (document.getElementById('traderrules')?.classList.contains('active')) {
    renderTraderRules();
  }
})();
