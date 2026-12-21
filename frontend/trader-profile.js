/* Testes de Perfil — Autoconhecimento do Trader (WHITE Luz / BLACK Sombra) */
(function (root) {
  'use strict';

  const TRADER_PROFILE_STORAGE = 'healthy-trend-trader-profile-v1';

  const TP_ASSETS = Object.freeze({
    hero: Object.freeze({
      white: 'assets/trader-profile/hero-white.jpg',
      black: 'assets/trader-profile/hero-black.jpg'
    }),
    empty: Object.freeze({
      white: 'assets/trader-profile/report-empty-white.jpg',
      black: 'assets/trader-profile/report-empty-black.jpg'
    })
  });

  const traderProfileTests = {
    risk: {
      icon: '🎯',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M12 8v4m0 4h.01"/></svg>',
      title: 'Perfil de risco',
      description: 'Como você percebe perdas, volatilidade e exposição planejada.',
      questions: [
        ['volatility', 'Consigo tolerar oscilações normais quando o risco da posição foi definido antes da entrada.', false],
        ['preservation', 'Em cenários incertos, prefiro preservar capital mesmo que isso reduza o potencial de retorno.', true],
        ['pressure', 'Consigo manter uma posição válida sob pressão, sem alterar o plano por desconforto momentâneo.', false],
        ['loss', 'Uma perda prevista dentro do risco definido não muda minha confiança no método.', false],
        ['gainRisk', 'Depois de um ganho relevante, sinto vontade de aumentar o risco da próxima operação.', true],
        ['drawdown', 'Após uma sequência de perdas, consigo reduzir o ritmo e revisar o processo sem tentar recuperar rapidamente.', false]
      ]
    },
    behavioral: {
      icon: '🧠',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 3.5a3 3 0 0 0-3 3 3 3 0 0 0-2.5 4.6A3.2 3.2 0 0 0 5 16.6a3 3 0 0 0 3 3.4c.8 0 1.5-.3 2-.8V4.6a3 3 0 0 0-.5-1.1Z"/><path d="M14.5 3.5a3 3 0 0 1 3 3 3 3 0 0 1 2.5 4.6 3.2 3.2 0 0 1-1 5.5 3 3 0 0 1-3 3.4c-.8 0-1.5-.3-2-.8V4.6c.1-.4.3-.8.5-1.1Z"/></svg>',
      title: 'Perfil comportamental',
      description: 'Como emoção, disciplina e atenção aparecem durante as decisões.',
      questions: [
        ['impulse', 'Às vezes abro ou ajusto uma posição antes de concluir a análise.', true],
        ['patience', 'Consigo esperar pelo setup planejado mesmo quando o mercado parece estar correndo sem mim.', false],
        ['discipline', 'Costumo respeitar o stop, o tamanho e as regras definidos antes da operação.', false],
        ['anxiety', 'Acompanhar constantemente o mercado aumenta minha ansiedade.', true],
        ['checking', 'Tenho dificuldade de me afastar da tela enquanto existe uma posição aberta.', true],
        ['lossReaction', 'Uma sequência de perdas costuma afetar minhas decisões seguintes.', true],
        ['gainReaction', 'Depois de grandes ganhos, fico mais disposto a assumir riscos fora do plano.', true],
        ['fomo', 'Tenho receio de perder movimentos e entrar tarde em oportunidades.', true]
      ]
    }
  };

  root.TRADER_PROFILE_STORAGE = TRADER_PROFILE_STORAGE;
  root.traderProfileTests = traderProfileTests;
  root.traderProfileState = root.traderProfileState || { active: 'risk', results: {} };

  function normalizeTheme(rawTheme) {
    const raw = String(rawTheme || '').trim().toLowerCase();
    if (raw === 'white' || raw === 'light' || raw === 'luz' || raw === 'healthy' || raw === 'pigeon') {
      return 'white';
    }
    return 'black';
  }

  function getActiveTheme() {
    if (typeof document !== 'undefined') {
      const attr =
        document.documentElement?.getAttribute('data-theme') ||
        document.body?.getAttribute('data-theme') ||
        document.documentElement?.dataset?.theme ||
        document.body?.dataset?.theme;
      if (attr) return normalizeTheme(attr);
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('healthy-trend-theme');
        if (saved) return normalizeTheme(saved);
      }
    } catch (_) {}
    return 'black';
  }

  function resolveProfileAsset(kind, explicitTheme) {
    const entry = TP_ASSETS[kind];
    if (!entry) return '';
    const theme = normalizeTheme(explicitTheme || getActiveTheme());
    return theme === 'white' ? entry.white : entry.black;
  }

  function syncThemeAssets(explicitTheme) {
    if (typeof document === 'undefined') return 'black';
    const theme = normalizeTheme(explicitTheme || getActiveTheme());
    const shell = document.querySelector('#traderprofile .tp-shell');
    if (shell) shell.setAttribute('data-tp-theme', theme);

    document.querySelectorAll('#traderprofile [data-tp-art]').forEach((img) => {
      const kind = img.getAttribute('data-tp-art');
      const nextSrc = resolveProfileAsset(kind, theme);
      if (nextSrc && img.getAttribute('src') !== nextSrc) {
        img.setAttribute('src', nextSrc);
      }
      img.setAttribute('data-active-theme', theme);
    });
    return theme;
  }

  function saveTraderProfileState() {
    root.healthyTrendWorkspace?.storage?.setItem(TRADER_PROFILE_STORAGE, JSON.stringify(root.traderProfileState));
  }

  function traderProfileAverage(testKey, ids) {
    const result = root.traderProfileState.results[testKey];
    if (!result) return null;
    const test = traderProfileTests[testKey];
    const values = test.questions
      .filter(([id]) => !ids || ids.includes(id))
      .map(([id, , reverse]) => {
        const raw = Number(result.answers[id] || 0);
        return reverse ? 6 - raw : raw;
      })
      .filter(Boolean);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  }

  function traderProfilePercent(value) {
    return value === null ? 0 : Math.round(((value - 1) / 4) * 100);
  }

  function traderProfileLevel(value) {
    const pct = traderProfilePercent(value);
    return pct >= 76 ? 'Alta' : pct >= 51 ? 'Moderada' : 'Baixa';
  }

  function traderProfileMetrics() {
    const risk = traderProfileAverage('risk');
    const discipline = traderProfileAverage('behavioral', ['patience', 'discipline']);
    const impulse = traderProfileAverage('behavioral', ['impulse', 'gainReaction', 'fomo']);
    const anxiety = traderProfileAverage('behavioral', ['anxiety', 'checking', 'lossReaction']);
    return {
      risk,
      discipline,
      impulse,
      anxiety,
      patience: traderProfileAverage('behavioral', ['patience']),
      lossAversion: risk === null ? null : 6 - risk
    };
  }

  function traderProfileComplete() {
    return Boolean(root.traderProfileState.results.risk && root.traderProfileState.results.behavioral);
  }

  function traderProfileNarrative(metrics) {
    const strengths = [];
    const attention = [];
    const insights = [];
    if (metrics.discipline >= 3.9) {
      strengths.push('A disciplina declarada sugere boa aderência a regras pré-definidas e à execução planejada.');
    } else {
      attention.push('A disciplina merece atenção: antes de operar, confirme se tamanho, stop e tese estão registrados.');
    }
    if (metrics.impulse >= 3.9) {
      strengths.push('Você relata baixa propensão a FOMO e impulsividade, uma base favorável para seletividade.');
    } else {
      attention.push('Há sinais de impulso ou FOMO: crie uma pausa curta entre perceber a oportunidade e enviar a ordem.');
    }
    if (metrics.anxiety >= 3.9) {
      strengths.push('Você parece tolerar bem o acompanhamento de posições sem deixar a emoção dominar a decisão.');
    } else {
      attention.push('A ansiedade pode ganhar espaço durante posições abertas: defina horários de revisão e critérios objetivos de ajuste.');
    }
    if (metrics.risk >= 3.9) {
      insights.push('Sua tolerância declarada ao risco é mais alta. Compare-a periodicamente com os limites já definidos na Política de risco.');
    } else {
      insights.push('Sua preferência parece mais orientada à preservação. Observe se o tamanho das posições mantém você capaz de seguir o plano com calma.');
    }
    insights.push('Este relatório descreve respostas declaradas. Com mais histórico, a plataforma poderá comparar essas percepções com padrões reais de execução.');
    return { strengths, attention, insights };
  }

  function startTraderProfileTest(key) {
    root.traderProfileState.active = key;
    renderTraderProfile();
    if (typeof document !== 'undefined') {
      document.querySelector('#traderProfileQuestionnaire')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function saveTraderProfileTest(event, key) {
    event.preventDefault();
    const test = traderProfileTests[key];
    const form = event.currentTarget;
    const answers = {};
    for (const [id] of test.questions) {
      const value = form.querySelector(`[name="${id}"]:checked`)?.value;
      if (!value) {
        if (typeof root.showToast === 'function') {
          root.showToast('Responda todas as afirmações antes de gerar o resultado.');
        }
        return;
      }
      answers[id] = Number(value);
    }
    root.traderProfileState.results[key] = {
      answers,
      completedAt: new Date().toISOString()
    };
    saveTraderProfileState();
    renderTraderProfile();
    if (typeof root.showToast === 'function') {
      root.showToast(
        `${test.title} concluído. ${traderProfileComplete() ? 'Seu relatório consolidado está disponível.' : 'Continue com o próximo teste.'}`
      );
    }
  }

  function resetTraderProfile() {
    root.traderProfileState = { active: 'risk', results: {} };
    saveTraderProfileState();
    renderTraderProfile();
    if (typeof root.showToast === 'function') {
      root.showToast('Resultados dos Testes de Perfil removidos deste dispositivo.');
    }
  }

  function renderTraderProfileReport(explicitTheme) {
    const activeTheme = normalizeTheme(explicitTheme || getActiveTheme());
    if (!traderProfileComplete()) {
      const emptyArt = resolveProfileAsset('empty', activeTheme);
      return `
        <div class="tp-report-empty-wrap">
          <div class="profile-report-empty">
            <div class="tp-empty-media" aria-hidden="true">
              <img
                class="tp-empty-art"
                data-tp-art="empty"
                data-active-theme="${activeTheme}"
                src="${emptyArt}"
                alt=""
                decoding="async"
                draggable="false"
              />
              <div class="tp-empty-shade"></div>
            </div>
            <div class="tp-empty-content">
              <span class="tp-empty-badge" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M4 20V10M10 20V4M16 20v-7M22 20V12"/>
                </svg>
              </span>
              <h3>Seu relatório aparecerá aqui.</h3>
              <p>Conclua os testes de risco e comportamento para visualizar uma leitura consolidada dos seus padrões declarados.</p>
            </div>
          </div>

          <div class="tp-preview-box">
            <p class="tp-preview-title">O que você vai descobrir</p>
            <div class="tp-preview-grid">
              <div class="tp-preview-item">
                <span class="tp-preview-item-ico" aria-hidden="true">⚖️</span>
                <div>
                  <strong>Seu perfil de risco</strong>
                  <span>Como você lida com perdas, volatilidade e exposição.</span>
                </div>
              </div>
              <div class="tp-preview-item">
                <span class="tp-preview-item-ico" aria-hidden="true">🧠</span>
                <div>
                  <strong>Padrões comportamentais</strong>
                  <span>Como emoção, disciplina e atenção influenciam decisões.</span>
                </div>
              </div>
              <div class="tp-preview-item">
                <span class="tp-preview-item-ico" aria-hidden="true">🛡️</span>
                <div>
                  <strong>Pontos fortes &amp; atenção</strong>
                  <span>Leitura descritiva para apoiar a preparação do pregão.</span>
                </div>
              </div>
              <div class="tp-preview-item">
                <span class="tp-preview-item-ico" aria-hidden="true">🎯</span>
                <div>
                  <strong>Declarado × Execução real</strong>
                  <span>Base futura para comparar percepção com seu Diário.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    const m = traderProfileMetrics();
    const n = traderProfileNarrative(m);
    const metrics = [
      ['Tolerância ao risco', m.risk],
      ['Disciplina', m.discipline],
      ['Paciência', m.patience],
      ['Aversão à perda', m.lossAversion],
      ['Impulsividade', m.impulse],
      ['Ansiedade operacional', m.anxiety]
    ];
    const list = (items) => items.map((item) => `<li>${item}</li>`).join('');

    return `
      <div class="tp-source-banner">
        <span class="tp-source-tag">Fonte: Dados Declarados (Testes)</span>
        <span>Leitura descritiva para reflexão — distinta dos registros reais do Diário e da Execução.</span>
      </div>
      <div class="profile-report-grid">
        ${metrics.map(([label, rawVal]) => {
          const pct = traderProfilePercent(rawVal);
          const lvl = traderProfileLevel(rawVal);
          return `
            <article class="profile-metric">
              <small>${label}</small>
              <div class="tp-metric-row">
                <b>${lvl}</b>
                <span class="tp-metric-pct">${pct}%</span>
              </div>
              <div class="tp-metric-bar" aria-hidden="true">
                <div class="tp-metric-fill" style="width: ${pct}%;"></div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
      <section class="profile-report-section strengths">
        <h3>Pontos fortes</h3>
        <ul>${list(n.strengths)}</ul>
      </section>
      <section class="profile-report-section attention">
        <h3>Pontos de atenção</h3>
        <ul>${list(n.attention)}</ul>
      </section>
      <section class="profile-report-section insights">
        <h3>Insights para reflexão</h3>
        <ul>${list(n.insights)}</ul>
      </section>
      <div class="profile-report-actions">
        <button type="button" onclick="window.print()">Imprimir relatório</button>
        <button type="button" onclick="resetTraderProfile()">Refazer testes</button>
      </div>
    `;
  }

  function resolveTestStatus(key) {
    const saved = root.traderProfileState.results[key];
    if (saved) {
      return { code: 'done', label: 'Concluído', btnLabel: 'Revisar', cls: 'is-done' };
    }
    if (root.traderProfileState.active === key) {
      return { code: 'progress', label: 'Em andamento', btnLabel: 'Continuar', cls: 'is-progress' };
    }
    return { code: 'pending', label: 'Pendente', btnLabel: 'Iniciar', cls: 'is-pending' };
  }

  function renderTraderProfile() {
    const sectionRoot = typeof document !== 'undefined' ? document.getElementById('traderprofile') : null;
    if (!sectionRoot) return;

    const activeTheme = getActiveTheme();
    const heroArt = resolveProfileAsset('hero', activeTheme);
    const completed = Object.keys(root.traderProfileState.results).length;
    const activeKey = root.traderProfileState.active in traderProfileTests ? root.traderProfileState.active : 'risk';
    const active = traderProfileTests[activeKey];
    const previous = root.traderProfileState.results[activeKey]?.answers || {};

    const testCards = Object.entries(traderProfileTests).map(([key, test]) => {
      const status = resolveTestStatus(key);
      const isActive = key === activeKey;
      return `
        <article class="tp-test-card profile-test-card ${isActive ? 'is-active' : ''}" data-tp-test="${key}">
          <div class="tp-test-card-top">
            <div class="tp-test-card-id">
              <span class="tp-test-card-ico">${test.svg}</span>
              <div>
                <h3 class="tp-test-card-title">${test.title}</h3>
                <span class="tp-test-card-meta">${test.questions.length} afirmações</span>
              </div>
            </div>
            <span class="tp-status-pill profile-test-status ${status.cls}">${status.label}</span>
          </div>
          <p class="tp-test-card-desc">${test.description}</p>
          <button
            class="tp-test-card-btn ${isActive ? 'is-primary primary' : 'is-secondary secondary'}"
            type="button"
            onclick="startTraderProfileTest('${key}')"
          >
            ${status.btnLabel}
          </button>
        </article>
      `;
    }).join('');

    sectionRoot.innerHTML = `
      <div class="tp-shell" data-tp-theme="${activeTheme}">
        <div class="tp-topbar">
          <button class="tp-back-btn mindset-sub-back" type="button" onclick="go('mindset')">
            <span aria-hidden="true">←</span>
            <span>Voltar para Mentalidade</span>
          </button>
        </div>

        <section class="tp-hero trader-profile-hero">
          <div class="tp-hero-media" aria-hidden="true">
            <img
              class="tp-hero-art"
              data-tp-art="hero"
              data-active-theme="${activeTheme}"
              src="${heroArt}"
              alt=""
              decoding="async"
              draggable="false"
            />
            <div class="tp-hero-shade"></div>
          </div>

          <div class="tp-hero-copy">
            <span class="tp-eyebrow">Alta Performance · Autoconhecimento</span>
            <h1>Entenda quem toma as <em>decisões.</em></h1>
            <p class="tp-hero-lead">Mapeie como você percebe risco, pressão e disciplina. O objetivo é transformar respostas em perguntas melhores — não dizer o que você deve fazer.</p>
            <div class="tp-disclaimer trader-profile-disclaimer">
              <span class="tp-disclaimer-icon" aria-hidden="true">ⓘ</span>
              <div>
                <b>Uso responsável:</b> este conteúdo é uma ferramenta educacional de autoconhecimento. Não é diagnóstico psicológico, recomendação de investimento ou substituto de apoio profissional.
              </div>
            </div>
          </div>
        </section>

        <section class="tp-kpis trader-profile-kpis" aria-label="Indicadores de progresso">
          <article class="tp-kpi trader-profile-kpi">
            <span class="tp-kpi-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
              </svg>
            </span>
            <div class="tp-kpi-body">
              <small>Testes concluídos</small>
              <b>${completed} / 2</b>
              <span>Respostas salvas neste dispositivo.</span>
            </div>
          </article>

          <article class="tp-kpi trader-profile-kpi">
            <span class="tp-kpi-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>
              </svg>
            </span>
            <div class="tp-kpi-body">
              <small>Relatório</small>
              <b>${traderProfileComplete() ? 'Disponível' : 'Em construção'}</b>
              <span>Consolidado a partir das suas respostas.</span>
            </div>
          </article>

          <article class="tp-kpi trader-profile-kpi">
            <span class="tp-kpi-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>
              </svg>
            </span>
            <div class="tp-kpi-body">
              <small>Próxima evolução</small>
              <b>Declarado × real</b>
              <span>Comparar respostas com o diário e a execução.</span>
            </div>
          </article>
        </section>

        <div class="tp-layout trader-profile-layout">
          <section class="tp-panel trader-profile-tests">
            <header class="tp-panel-head">
              <div class="tp-panel-title-wrap">
                <span class="tp-panel-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>
                    <rect x="9" y="3" width="6" height="4" rx="1"/>
                  </svg>
                </span>
                <div>
                  <div class="tp-panel-kicker">Testes iniciais</div>
                  <h2>Seu ponto de partida</h2>
                  <p>Responda com base no seu comportamento habitual, não no trader que você gostaria de ser.</p>
                </div>
              </div>
            </header>

            <div class="tp-test-cards profile-test-list">${testCards}</div>

            <form class="profile-questionnaire" id="traderProfileQuestionnaire" onsubmit="saveTraderProfileTest(event, '${activeKey}')">
              <div class="tp-q-header">
                <div>
                  <div class="tp-panel-kicker">${active.title}</div>
                  <h3>${active.icon} ${active.title}</h3>
                  <p class="tp-q-legend">Escala de 1 (discordo totalmente) a 5 (concordo totalmente).</p>
                </div>
                <span class="tp-q-count-pill">${active.questions.length} itens</span>
              </div>
              <div class="tp-q-list" id="traderProfileQuestionsList"></div>
              <button class="profile-submit" type="submit">Salvar respostas e atualizar relatório →</button>
            </form>

            <div class="profile-research-note">
              <b>Fundamentação da V1:</b> os eixos observados — aversão à perda, excesso de confiança, autocontrole, FOMO e reação à incerteza — são temas recorrentes em finanças comportamentais. Os resultados são descritivos e não classificam o trader.
            </div>
          </section>

          <aside class="tp-panel trader-profile-report">
            <header class="tp-panel-head">
              <div class="tp-panel-title-wrap">
                <span class="tp-panel-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 20V10M10 20V4M16 20v-7M22 20V12"/>
                  </svg>
                </span>
                <div>
                  <div class="tp-panel-kicker">Relatório do Trader</div>
                  <h2>Seu perfil declarado</h2>
                  <p>Uma leitura consolidada para apoiar a reflexão antes, durante e depois da operação.</p>
                </div>
              </div>
            </header>
            ${renderTraderProfileReport(activeTheme)}
          </aside>
        </div>
      </div>
    `;

    // Monta as questões via DOM para preservar seleção segura e acessibilidade sem aninhamento inválido de <label>
    const listContainer = sectionRoot.querySelector('#traderProfileQuestionsList');
    if (listContainer && typeof document !== 'undefined') {
      active.questions.forEach(([id, text]) => {
        const question = document.createElement('div');
        question.className = 'profile-question';

        const title = document.createElement('b');
        title.textContent = text;

        const scale = document.createElement('div');
        scale.className = 'profile-scale';
        scale.setAttribute('role', 'radiogroup');
        scale.setAttribute('aria-label', text);

        [1, 2, 3, 4, 5].forEach((value) => {
          const option = document.createElement('label');
          const input = document.createElement('input');
          input.type = 'radio';
          input.name = id;
          input.value = String(value);
          const isChecked = Number(previous[id]) === value;
          input.checked = isChecked;
          if (isChecked) option.classList.add('is-selected');
          input.addEventListener('change', () => {
            scale.querySelectorAll('label').forEach((lbl) => lbl.classList.remove('is-selected'));
            if (input.checked) option.classList.add('is-selected');
          });
          option.append(input, document.createTextNode(String(value)));
          scale.append(option);
        });

        const legend = document.createElement('div');
        legend.className = 'profile-scale-legend';
        legend.innerHTML = '<span>Discordo</span><span>Concordo</span>';

        question.append(title, scale, legend);
        listContainer.append(question);
      });
    }
  }

  function bindThemeSync() {
    if (typeof root === 'undefined' || typeof root.addEventListener !== 'function') return;
    root.addEventListener('healthyTrend:themeChange', (event) => {
      syncThemeAssets(event?.detail?.theme || getActiveTheme());
    });

    if (typeof MutationObserver === 'function' && typeof document !== 'undefined') {
      const observer = new MutationObserver(() => syncThemeAssets());
      if (document.documentElement) {
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      }
      if (document.body) {
        observer.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
      }
    }
  }

  root.saveTraderProfileState = saveTraderProfileState;
  root.traderProfileAverage = traderProfileAverage;
  root.traderProfilePercent = traderProfilePercent;
  root.traderProfileLevel = traderProfileLevel;
  root.traderProfileMetrics = traderProfileMetrics;
  root.traderProfileComplete = traderProfileComplete;
  root.traderProfileNarrative = traderProfileNarrative;
  root.startTraderProfileTest = startTraderProfileTest;
  root.saveTraderProfileTest = saveTraderProfileTest;
  root.resetTraderProfile = resetTraderProfile;
  root.renderTraderProfileReport = renderTraderProfileReport;
  root.renderTraderProfile = renderTraderProfile;
  root.TraderProfileUI = Object.freeze({
    ASSETS: TP_ASSETS,
    normalizeTheme,
    getActiveTheme,
    resolveAsset: resolveProfileAsset,
    syncThemeAssets
  });

  bindThemeSync();

  if (typeof document !== 'undefined') {
    renderTraderProfile();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      TRADER_PROFILE_STORAGE,
      TP_ASSETS,
      traderProfileTests,
      normalizeTheme,
      resolveProfileAsset,
      syncThemeAssets,
      renderTraderProfile,
      renderTraderProfileReport
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
