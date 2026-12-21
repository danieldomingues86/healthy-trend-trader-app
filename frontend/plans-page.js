(function () {
  'use strict';
  const t = (pt, en) => subscriptionText(pt, en);
  // Route membership follows the actual navigation guard, not marketing tiers.
  const features = [
    ['today', 'Hoje', 'Today'], ['newtrade', 'Novo Trade e registro de trades', 'New Trade and trade records'],
    ['positions', 'Posições Abertas', 'Open Positions'], ['closedpositions', 'Posições Encerradas', 'Closed Positions'], ['positiondetail', 'Gestão da posição', 'Position management'],
    ['risk', 'Position Sizing', 'Position Sizing'], ['rubric', 'Trading Rubric', 'Trading Rubric'],
    ['riskpolicy', 'Política de Risco', 'Risk Policy'], ['assetblacklist', 'Ativos Blacklist', 'Asset Blacklist'], ['dashboard', 'Patrimônio', 'Wealth'],
    ['portfolioheat', 'Portfolio Heat', 'Portfolio Heat'], ['fundamentals', 'Análise Fundamentalista', 'Fundamental Analysis'],
    ['marketmap', 'Panorama de Mercado', 'Market Overview'], ['marketcycle', 'Ciclo de Mercado', 'Market Cycle'],
    ['relativestrength', 'Força Relativa', 'Relative Strength'], ['marketscans', 'Scans de Mercado', 'Market Scans'],
    ['analytics', 'Analytics · Painel da Verdade', 'Analytics · Truth Panel'], ['systemquality', 'Qualidade Estatística do Sistema', 'System Quality Analytics'], ['tradeanatomy', 'Anatomia dos Trades', 'Trade Anatomy'], ['forecast', 'Simulador de Equity', 'Equity Simulator'], ['journal', 'Diário do Trader', 'Trader Journal'], ['tradelibrary', 'Biblioteca de Trades', 'Playbook - Trades'],
    ['emotionalintelligence', 'Analisador Emocional', 'Emotional Analyzer'], ['review', 'Revisão Semanal', 'Weekly Review'], ['platformaccess', 'Uso da plataforma e Monitor do Profit', 'Platform usage and Profit Monitor'],
    ['zen', 'Trader Zen e Biblioteca Mental', 'Trader Zen and Mental Library'], ['habits', 'Hábitos', 'Habits'],
    ['wisdom', 'Sabedoria do Trader', 'Trader Wisdom'],
    ['traderprofile', 'Testes de Perfil', 'Profile Tests'], ['manual', 'Manual do Software', 'Software Manual'],
    ['glossary', 'Glossário do método', 'Method Glossary'], ['materials', 'NINJA SWING TRADE — Materiais · compras separadas', 'NINJA SWING TRADE Materials · separate purchases'], ['settings', 'Configurações gerais', 'General settings'],
    ['profile', 'Meus Dados', 'My Details'], ['avatar', 'Avatar', 'Avatar']
  ];
  window.getPlanFeatureInventory = () => features.map(([id, pt, en]) => ({ id, label: t(pt, en), professional: professionalPages.has(id) }));
  const list = (items) => `<ul class="plans-list">${items.map(item => `<li><span aria-hidden="true">✓</span>${item}</li>`).join('')}</ul>`;
  function comparison(plan) {
    const included = features.filter(([id]) => professionalPages.has(id) === (plan === 'professional'));
    return included.map(([id, pt, en]) => `<li data-plan-feature="${id}"><span aria-hidden="true">✓</span>${t(pt, en)}</li>`).join('');
  }
  function trialNotice() {
    if (trialIsActive()) return `<div class="plans-trial"><span class="plans-trial-days">${trialDaysRemaining()}<small>${t('dias', 'days')}</small></span><div><b>${t('Seu teste Professional está ativo.', 'Your Professional trial is active.')}</b><p>${t('Explore todos os 54 módulos e recursos Pro antes de escolher seu plano.', 'Explore all 54 modules and Pro tools before choosing your plan.')}</p></div></div>`;
    if (!subscriptionState.trialUsed && !trialIsExpired()) return `<div class="plans-trial"><div><b>${t('Conheça o Professional por 7 dias grátis.', 'Try Professional free for 7 days.')}</b><p>${t('Desbloqueie todo o ecossistema sem compromisso antes de decidir.', 'Unlock the entire ecosystem risk-free before deciding.')}</p></div><button class="plans-action plans-action-outline" type="button" onclick="startFreeTrial()">${t('Ativar teste grátis', 'Start free trial')}</button></div>`;
    if (trialIsExpired()) return `<div class="plans-trial"><div><b>${t('Seu teste grátis chegou ao fim.', 'Your free trial has ended.')}</b><p>${t('Escolha seu plano para continuar. Todos os seus registros estão preservados.', 'Choose your plan to continue. All your records are preserved.')}</p></div></div>`;
    return '';
  }
  function priceCard(plan) {
    const pro = plan === 'professional';
    const current = subscriptionState.plan === plan;
    const benefits = pro ? [
      t('Tudo do Basic + novos trades ilimitados', 'Everything in Basic + unlimited new trades'),
      t('54 módulos em um ecossistema único', '54 modules in one unified ecosystem'),
      t('Inteligência B3, BDRs (SEC) e Futuros', 'B3, BDR (SEC) and Futures intelligence'),
      t('Portfolio Heat, Blacklist e Política de Risco', 'Portfolio Heat, Blacklist and Risk Policy'),
      t('Backtest, Monte Carlo, SQN e Painel da Verdade', 'Backtest, Monte Carlo, SQN and Truth Panel'),
      t('Trader Zen, Vieses & Armadilhas e Testes de Perfil', 'Trader Zen, Biases & Traps and Profile Tests')
    ] : [
      t('Registro e gestão de posições', 'Position records and management'),
      t('Position Sizing em 3 camadas e Trading Rubric', '3-layer Position Sizing and Trading Rubric'),
      t('Rotina Diária, Leitura de Mercado e Hábitos', 'Daily Routine, Market Reading and Habits'),
      t('Simuladores base e exportação do Diário para IA', 'Core simulators and AI-ready Journal export'),
      t('Até 50 novos trades por mês', 'Up to 50 new trades per month')
    ];
    return `<article class="subscription-plan plans-price-card ${pro ? 'professional' : ''}" aria-labelledby="plans-${plan}-title">
      ${pro ? `<span class="plans-popular">${t('RECOMENDADO · MELHOR CUSTO-BENEFÍCIO', 'RECOMMENDED · BEST VALUE')}</span>` : ''}
      <div class="plans-tier">${pro ? 'PROFESSIONAL' : 'BASIC'}</div>
      <h3 id="plans-${plan}-title">${pro ? t('O ecossistema completo do trader profissional.', 'The complete ecosystem for disciplined traders.') : t('A porta de entrada para operar com processo.', 'Your entry point to process-driven trading.')}</h3>
      <div class="plans-price"><strong>R$ ${pro ? '99' : '49'}</strong><span>${t('/mês', '/month')}</span></div>
      <p class="plans-annual">${pro ? t('Anual: R$ 950,40 · R$ 79,20/mês', 'Annual: R$ 950.40 · R$ 79.20/month') : t('Anual: R$ 470,40 · R$ 39,20/mês', 'Annual: R$ 470.40 · R$ 39.20/month')} · ${t('20% de desconto', '20% off')}</p>
      ${list(benefits)}
      <div class="plans-current">${current ? t('✓ Seu plano atual', '✓ Your current plan') : pro && trialIsActive() ? t('Você está experimentando este plano', 'You are trying this plan') : ''}</div>
      <button class="plans-action ${pro ? '' : 'plans-action-outline'}" type="button" ${current ? 'disabled' : ''} onclick="setSubscriptionPlan('${plan}')">${current ? t('Plano atual', 'Current plan') : pro ? t('Desbloquear Professional', 'Unlock Professional') : t('Escolher Basic', 'Choose Basic')}${pro && !current ? ' <span aria-hidden="true">→</span>' : ''}</button>
    </article>`;
  }
  window.renderAuditedPlan = function (targetRoot) {
    syncSubscriptionMonth();
    const root = targetRoot || document.getElementById('plan');
    if (!root) return;
    const pillars = [
      ['01', t('Operação & Diário com IA', 'Daily Ops & AI Journal'), t('Dashboard, Novo Trade (Trading Rubric + Sizing 3 camadas), Diário com exportação para IA, Rotina Diária, Watchlist, Hábitos e Leitura de Mercado.', 'Dashboard, New Trade (Trading Rubric + 3-layer Sizing), AI-ready Journal export, Daily Routine, Watchlist, Habits and Market Reading.')],
      ['02', t('Análise & Inteligência', 'Analysis & Intelligence'), t('Radar de Oportunidades, Estatísticas dos Ativos, Força Relativa, Ciclo de Mercado, Fundamentos (B3/CVM + BDRs/SEC), Setores, Visão Sistêmica e Futuros.', 'Opportunity Radar, Asset Stats, Relative Strength, Market Cycle, Fundamentals (B3/CVM + BDRs/SEC), Sectors, Systemic View and Futures.')],
      ['03', t('Carteira & Risco', 'Portfolio & Risk'), t('Atualização Diária, Posições Abertas e Encerradas, Portfolio Heat, Política de Risco, Ativos Blacklist e Patrimônio.', 'Daily Update, Open & Closed Positions, Portfolio Heat, Risk Policy, Asset Blacklist and Wealth.')],
      ['04', t('Simuladores & Performance', 'Simulators & Performance'), t('Simulador de Trades, Laboratório de Pesquisa, Simulador de Equity, Risco de Ruína (Monte Carlo), Painel da Verdade, SQN, Anatomia e Revisão Mensal.', 'Trade Simulator, Research Lab, Equity Simulator, Risk of Ruin (Monte Carlo), Truth Panel, SQN, Trade Anatomy and Monthly Review.')],
      ['05', t('Treinamento & Mentalidade', 'Training & Mindset'), t('Missão, Prática Deliberada, Conquistas, Erros & Lições, Trader Zen, Biblioteca Mental, Psicologia, Vieses & Armadilhas Mentais, Regras e Testes de Perfil.', 'Mission, Deliberate Practice, Conquests, Mistakes Book, Trader Zen, Mental Library, Psychology, Biases & Mental Traps, Rules and Profile Tests.')]
    ];
    root.innerHTML = `<div class="plans-landing">
      <section class="plans-hero" aria-labelledby="plans-heading">
        <div class="plans-section-inner">
          <div class="plans-hero-copy">
            <p class="plans-eyebrow">${t('Ninja Swing Trade · 54 módulos integrados', 'Ninja Swing Trade · 54 integrated modules')}</p>
            <h1 id="plans-heading">${t('Pare de operar no improviso.', 'Stop trading on improvisation.')}<em>${t('Opere com um processo profissional.', 'Trade with a professional process.')}</em></h1>
            <p class="plans-lead">${t('Muito mais que um diário de trades: análise, inteligência de mercado, gestão de risco, simulação, performance e mentalidade em um único ambiente — complementando sua corretora e plataforma gráfica.', 'Far more than a trading journal: market analysis, intelligence, risk management, simulation, performance and mindset in a single workspace — built to complement your broker and charting platform.')}</p>
            <div class="plans-hero-actions">
              <button type="button" class="plans-action" data-plans-scroll="plans-pricing">${t('Ver planos e preços', 'View plans & pricing')} <span aria-hidden="true">→</span></button>
              <button type="button" class="plans-action plans-action-outline" data-plans-scroll="plans-comparison">${t('Comparar recursos', 'Compare features')}</button>
            </div>
            <div class="plans-hero-stats">
              <div class="plans-stat-item"><strong>54</strong><span>${t('Módulos reais integrados', 'Integrated live modules')}</span></div>
              <div class="plans-stat-item"><strong>20</strong><span>${t('Exclusivos Professional', 'Professional-exclusive')}</span></div>
              <div class="plans-stat-item"><strong>${t('7 dias', '7 days')}</strong><span>${t('Teste grátis sem compromisso', 'Risk-free free trial')}</span></div>
            </div>
          </div>
        </div>
      </section>

      <section class="plans-comparison" id="plans-comparison" tabindex="-1" aria-labelledby="plans-comparison-title">
        <div class="plans-section-inner">
          <div class="plans-section-intro">
            <p class="plans-eyebrow">${t('Comparativo transparente', 'Transparent comparison')}</p>
            <h2 id="plans-comparison-title">${t('Tudo o que está incluído em cada plano.', 'Everything included in each plan.')}</h2>
            <p>${t('O Basic organiza sua execução diária. O Professional conecta 100% da sua análise, risco, performance e mentalidade sem limites.', 'Basic organises your daily execution. Professional connects 100% of your analysis, risk, performance and mindset without limits.')}</p>
          </div>
          <div class="plans-comparison-grid">
            <article class="plans-experience plans-experience-basic">
              <span class="plans-label">${t('BASIC · R$ 49/mês', 'BASIC · R$ 49/month')}</span>
              <h3>${t('Comece com o essencial.', 'Start with the essentials.')}</h3>
              <p class="plans-experience-lead">${t('Uma base sólida para organizar sua operação.', 'A solid foundation for organising your trading.')}</p>
              <ul class="plans-list plans-feature-inventory">${comparison('basic')}</ul>
              <p class="plans-experience-footer">${t('Ideal para quem está começando e quer mais organização.', 'Ideal for traders getting started who want structure.')}</p>
            </article>
            <article class="plans-experience plans-experience-pro">
              <span class="plans-label">${t('PROFESSIONAL · R$ 99/mês', 'PROFESSIONAL · R$ 99/month')}</span>
              <h3>${t('Todo o seu processo, sem limites.', 'Your entire process, without limits.')}</h3>
              <p class="plans-experience-lead">${t('Tudo do Basic + novos trades ilimitados.', 'Everything in Basic + unlimited new trades.')}</p>
              <ul class="plans-list plans-feature-inventory">${comparison('professional')}</ul>
              <p class="plans-experience-footer">${t('Para quem busca consistência, inteligência, controle de risco e evolução contínua.', 'For traders seeking consistency, intelligence, risk control and continuous growth.')}</p>
            </article>
          </div>
        </div>
      </section>

      <section class="plans-ecosystem" aria-labelledby="plans-ecosystem-title">
        <div class="plans-section-inner">
          <div class="plans-section-intro">
            <p class="plans-eyebrow">${t('Por que este valor faz sentido', 'Why this pricing delivers real value')}</p>
            <h2 id="plans-ecosystem-title">${t('Cinco pilares que substituem ferramentas separadas.', 'Five pillars replacing multiple standalone tools.')}</h2>
            <p>${t('Do cenário macro à revisão emocional. Tudo se conecta em um único lugar.', 'From macro context to emotional review. Everything connects in one place.')}</p>
          </div>
          <div class="plans-ecosystem-grid">
            ${pillars.map(([num, title, copy]) => `<article class="plans-pillar-card"><span class="plans-pillar-num">${num}</span><h4>${title}</h4><p>${copy}</p></article>`).join('')}
          </div>
          <p class="plans-ecosystem-footnote">${t('Nota de posicionamento: o Ninja Swing Trade complementa sua corretora e plataforma gráfica (não executa boletas em tempo real), concentrando em uma única assinatura o equivalente a múltiplas ferramentas separadas.', 'Positioning note: Ninja Swing Trade complements your broker and charting platform (it does not route live orders), consolidating multiple standalone tools into one subscription.')}</p>
        </div>
      </section>

      <section class="plans-pricing" id="plans-pricing" tabindex="-1" aria-labelledby="plans-pricing-title">
        <div class="plans-section-inner">
          <div class="plans-section-intro">
            <p class="plans-eyebrow">${t('Planos e assinatura', 'Plans & pricing')}</p>
            <h2 id="plans-pricing-title">${t('Escolha o plano ideal para a sua jornada.', 'Choose the right plan for your journey.')}</h2>
            <p>${t('Preços transparentes, 20% de desconto no anual e preservação integral do seu histórico em ambos os planos.', 'Transparent pricing, 20% off annual billing, and full preservation of your history on both plans.')}</p>
          </div>
          ${trialNotice()}
          <div class="plans-pricing-grid">${priceCard('basic')}${priceCard('professional')}</div>
          <div class="plans-meta-stack">
            <div class="plans-account-status" role="status">
              <b>${t('Seu plano atual: ', 'Your current plan: ')}${planName()}</b>
              <p>${trialIsExpired() ? t('Escolha um plano para retomar o acesso à plataforma.', 'Choose a plan to resume access to the platform.') : isProfessional() ? t('Acesso completo e novos registros ilimitados.', 'Full access and unlimited new records.') : t(`${subscriptionState.tradesUsed} de ${BASIC_MONTHLY_LIMIT} novos trades usados neste mês.`, `${subscriptionState.tradesUsed} of ${BASIC_MONTHLY_LIMIT} new trades used this month.`)}</p>
              <p>${t('Consulta e gestão do histórico já registrado sem limite em ambos os planos.', 'Unlimited viewing and management of existing records in both plans.')}</p>
            </div>
            <div class="plans-founder-note">
              <strong>${t('Condição de fundador · Lançamento', 'Founder pricing · Launch')}</strong>
              <p>${t('Usuários em fase inicial de teste podem garantir o valor especial de R$ 69/mês no Professional travado enquanto a assinatura permanecer ativa.', 'Early testers can lock in the special R$ 69/month founder rate on Professional while their subscription remains active.')}</p>
            </div>
          </div>
          <p class="plans-billing-note">${t('Nesta versão, a seleção do plano não gera cobrança. Sua escolha fica salva neste dispositivo.', 'In this version, selecting a plan does not charge you. Your choice is saved on this device.')}</p>
        </div>
      </section>

      <section class="plans-closing" aria-labelledby="plans-closing-title">
        <div class="plans-closing-inner">
          <div>
            <p class="plans-eyebrow">${t('Seu próximo nível', 'Your next level')}</p>
            <h2 id="plans-closing-title">${t('Mais processo hoje.', 'More process today.')}<br>${t('Mais liberdade amanhã.', 'More freedom tomorrow.')}</h2>
            <p>${t('O Ninja Swing Trade reúne contexto, risco, execução e mentalidade para ajudar você a evoluir com disciplina e consistência.', 'Ninja Swing Trade unites context, risk, execution and mindset to help you grow with discipline and consistency.')}</p>
            <button class="plans-action" type="button" data-plans-scroll="plans-pricing">${t('Começar agora', 'Start now')} <span aria-hidden="true">→</span></button>
          </div>
        </div>
      </section>
    </div>`;
    root.querySelectorAll('[data-plans-scroll]').forEach(button => button.addEventListener('click', () => {
      const target = document.getElementById(button.dataset.plansScroll);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    }));
    applySubscriptionAccess();
  };
  window.renderPlan = window.renderAuditedPlan;
}());
