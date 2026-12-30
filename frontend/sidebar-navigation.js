/**
 * HEALTHY TREND TRADER - UNIFIED NAVIGATION SYSTEM
 * 
 * Features:
 * - Single Source of Truth architecture (consumes NavigationSystemModel)
 * - Three synchronized presentations:
 *   1. Menu Lateral (Sidebar with Quick Access & expandable/collapsible categories)
 *   2. Menu Superior (Top Navigation Bar with Quick Access pills & Category Dropdowns)
 *   3. Menu em Blocos (Categorized Tiles Hub with Preset toolbar & category card blocks)
 * - Organization Presets (FAST, TRADER_FOCUS, FULL) — NEVER hides any module
 * - Trader Personalization (Quick Access toggle ⭐, moving modules between categories)
 * - Collapsible sidebar (expanded 248px vs collapsed 72px) with flyouts & tooltips
 * - Active state sync with window.go()
 * - Full theme support (Healthy Green & Premium Gold)
 * - Responsive from mobile to widescreen/ultrawide
 */

(function(root) {
  'use strict';

  const STORAGE_KEY_COLLAPSED = 'healthy-sidebar-collapsed';
  const STORAGE_KEY_TOP_QUICK_COLLAPSED = 'healthy-topnav-quick-collapsed';

  // Master baseline structures preserved for static test suites & fallback
  const NAV_STRUCTURE = [
    {
      id: 'market-analysis',
      isGroup: true,
      label: 'Análise de Mercado',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
      header: 'ANÁLISE DE MERCADO',
      items: [
        {
          id: 'opportunityradar',
          title: 'Radar de Oportunidades',
          desc: 'Ativos prontos para entrada no gráfico Diário.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>`,
          page: 'opportunityradar'
        },
        {
          id: 'assetstats',
          title: 'Estatísticas dos Ativos',
          desc: 'Desempenho histórico pré-calculado por ativo, setup e regime.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>`,
          page: 'assetstats'
        },
        {
          id: 'relativestrength',
          title: 'Força Relativa',
          desc: 'Identificar os ativos líderes do mercado.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>`,
          page: 'relativestrength'
        },
        {
          id: 'marketcycle',
          title: 'Ciclo de Mercado',
          desc: 'Verificar o regime de mercado e o sinal de permissão para operar.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`,
          page: 'marketcycle'
        },
        {
          id: 'fundamentals',
          title: 'Análise Fundamentalista',
          desc: 'Consultar os fundamentos e a qualidade dos ativos.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M3 10h18M5 10v11M19 10v11M9 10v11M15 10v11M12 2 2 7h20L12 2Z"/></svg>`,
          page: 'fundamentals'
        },
        {
          id: 'markettreemap',
          title: 'Setores',
          desc: 'Treemap interativo de todo o mercado acionário da B3.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>`,
          page: 'markettreemap'
        }
      ]
    },
    {
      id: 'market-intelligence',
      isGroup: true,
      label: 'Inteligência de Mercado',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/><circle cx="12" cy="12" r="3"/></svg>`,
      header: 'INTELIGÊNCIA DE MERCADO',
      items: [
        {
          id: 'marketcentral',
          title: 'Central de Mercado',
          desc: 'Consultar a visão geral do ambiente de mercado.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/><circle cx="12" cy="12" r="3"/></svg>`,
          page: 'marketcentral'
        },
        {
          id: 'capitalintelligence',
          title: 'Visão Sistêmica',
          desc: 'Mapa vivo dos fluxos globais de dinheiro, forças macro e posicionamento.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><path d="M10.5 10.5 6.5 17.5M13.5 13.5l4-7M17 5h4v4M5 19H1v-4"/></svg>`,
          page: 'capitalintelligence'
        },
        {
          id: 'bdrintelligence',
          title: 'Inteligência BDR',
          desc: 'Análise integrada de mercado de origem, empresa e câmbio.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`,
          page: 'bdrintelligence'
        },
        {
          id: 'futuresintelligence',
          title: 'Inteligência de Futuros',
          desc: 'Análise fundamentalista, notícias e histórico por contrato futuro.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>`,
          page: 'futuresintelligence'
        }
      ]
    },
    {
      id: 'daily',
      groupLabel: 'Mentalidade',
      header: 'MENTALIDADE',
      label: 'Mentalidade',
      isGroup: true,
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 4.5A4.5 4.5 0 0 0 5 9v1a4 4 0 0 0 1 7.87V19a2 2 0 0 0 2 2h1.5M14.5 4.5A4.5 4.5 0 0 1 19 9v1a4 4 0 0 1-1 7.87V19a2 2 0 0 1-2 2h-1.5M9.5 4.5A3.5 3.5 0 0 1 12 6a3.5 3.5 0 0 1 2.5-1.5M12 6v15M8 10h1.5M14.5 10H16M8 14h1.5M14.5 14H16"/></svg>`,
      items: [
        {
          id: 'mindset',
          label: 'Mentalidade',
          title: 'Mentalidade',
          desc: 'Clareza para pensar, disciplina para executar.',
          icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 4.5A4.5 4.5 0 0 0 5 9v1a4 4 0 0 0 1 7.87V19a2 2 0 0 0 2 2h1.5M14.5 4.5A4.5 4.5 0 0 1 19 9v1a4 4 0 0 1-1 7.87V19a2 2 0 0 1-2 2h-1.5M9.5 4.5A3.5 3.5 0 0 1 12 6a3.5 3.5 0 0 1 2.5-1.5M12 6v15M8 10h1.5M14.5 10H16M8 14h1.5M14.5 14H16"/></svg>`,
          page: 'mindset'
        }
      ]
    },
    {
      id: 'training-recovery',
      isGroup: true,
      label: 'Treinamento',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="6" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,
      header: 'TREINAMENTO',
      items: [
        {
          id: 'mission',
          title: 'Missão',
          desc: 'Jornada de foco e recuperação.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
          page: 'mission'
        },
        {
          id: 'tradertraining',
          title: 'Prática Deliberada',
          desc: 'Metas e consistência de hábitos.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="6" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,
          page: 'tradertraining'
        },
        {
          id: 'conquests',
          title: 'Minhas Conquistas',
          desc: 'Embolsei. Cumpri. Comemorei.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
          page: 'conquests'
        },
        {
          id: 'deservingdiary',
          title: 'Diário do Merecimento',
          desc: 'Psicologia do lucro e aprendizado.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
          page: 'deservingdiary'
        },
        {
          id: 'mistakesbook',
          title: 'Erros & Lições',
          desc: 'Falhas e aprendizados.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/><path d="M10 10l4 4M14 10l-4 4"/></svg>`,
          page: 'mistakesbook'
        },
        {
          id: 'commandments',
          title: 'Os Mandamentos do Trader',
          desc: 'Os 12 mandamentos do trader profissional.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
          page: 'commandments'
        }
      ]
    },

    {
      id: 'simulators',
      isGroup: true,
      label: 'Simuladores',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><polyline points="6 10 9 7 13 11 18 6"/></svg>`,
      header: 'SIMULADORES',
      items: [
        {
          id: 'tradesimulator',
          title: 'Simulador de Trades',
          desc: 'Modo Oficial — Regras vigentes do método.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><polyline points="6 10 9 7 13 11 18 6"/></svg>`,
          page: 'tradesimulator'
        },
        {
          id: 'researchlab',
          title: 'Laboratório de Pesquisa',
          desc: 'Modo Aberto — Descobertas e regras candidatas.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2v7.31M14 9.3V1.99M8.5 2h7M14 9.3a6.5 6.5 0 1 1-4 0"/></svg>`,
          page: 'researchlab'
        },
        {
          id: 'forecast',
          title: 'Simulador de Equity',
          desc: 'Projeções e curvas de capital.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 7-8.5 8.5-5-5L2 17"/><polyline points="16 7 22 7 22 13"/></svg>`,
          page: 'forecast'
        },
        {
          id: 'riskofruin',
          title: 'Risco de Ruína',
          desc: 'Monte Carlo e proteção patrimonial.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>`,
          page: 'riskofruin'
        },
        {
          id: 'marketcyclesimulator',
          title: 'Ciclo de Mercado',
          desc: 'Impacto dos regimes na estratégia.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
          page: 'marketcyclesimulator'
        }
      ]
    },
    {
      id: 'portfolio-risk',
      isGroup: true,
      label: 'Carteira & Risco',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
      header: 'CARTEIRA & RISCO',
      items: [
        {
          id: 'dailyupdate',
          title: 'Atualização Diária',
          desc: 'Fechamento diário, saldos e posições.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-4"/></svg>`,
          page: 'dailyupdate'
        },
        {
          id: 'positions',
          title: 'Posições Abertas',
          desc: 'Gestão de stops e trailing.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18M9 21V9"/></svg>`,
          page: 'positions'
        },
        {
          id: 'closedpositions',
          title: 'Posições Encerradas',
          desc: 'Histórico e revisão de trades.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="m9 14 2 2 4-4"/></svg>`,
          page: 'closedpositions'
        },
        {
          id: 'portfolioheat',
          title: 'Portfolio Heat',
          desc: 'Termômetro do risco da carteira.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v8M4.93 10.93l1.41 1.41M2 18h2M20 18h2M17.66 12.34l1.41-1.41M12 14a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/></svg>`,
          page: 'portfolioheat'
        },
        {
          id: 'riskpolicy',
          title: 'Política de Risco',
          desc: 'Regras e limites operacionais.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
          page: 'riskpolicy'
        },
        {
          id: 'assetblacklist',
          title: 'Ativos Blacklist',
          desc: 'Ativos incompatíveis com seu perfil.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="10" r="6"/><path d="M6 16v3m6-3v3M6 19h6M6 9h.01M12 9h.01M9 12v1M16 16l5 5m0-5-5 5"/></svg>`,
          page: 'assetblacklist'
        }
      ]
    },
    {
      id: 'data-performance',
      isGroup: true,
      label: 'Dados & Performance',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
      header: 'DADOS & PERFORMANCE',
      items: [
        {
          id: 'dashboard',
          title: 'Patrimônio',
          desc: 'Visão patrimonial e alocações.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
          page: 'dashboard'
        },
        {
          id: 'analytics',
          title: 'Painel da Verdade',
          desc: 'Métricas objetivas de performance e processo.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
          page: 'analytics'
        },
        {
          id: 'systemquality',
          title: 'Qualidade Estatística',
          desc: 'SQN, Expectancy e consistência do sistema.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>`,
          page: 'systemquality'
        },
        {
          id: 'tradeanatomy',
          title: 'Anatomia dos Trades',
          desc: 'Estatísticas de payoff, gatilhos e duração.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20V7"/><path d="m3 8 6-5 6 7 6-5"/></svg>`,
          page: 'tradeanatomy'
        },
        {
          id: 'tradelibrary',
          title: 'Biblioteca de Trades',
          desc: 'Revise prints e estudos por ativo e período.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>`,
          page: 'tradelibrary'
        },
        {
          id: 'platformaccess',
          title: 'Uso da Plataforma',
          desc: 'Métricas de foco e consistência de uso.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
          page: 'platformaccess'
        },
        {
          id: 'review',
          title: 'Revisão Mensal',
          desc: 'Fechamento do mês e plano de melhoria contínua.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-4"/></svg>`,
          page: 'review'
        },
        {
          id: 'eventplaybook',
          title: 'Registro de Eventos',
          desc: 'Acompanhar eventos relevantes que podem afetar suas operações.',
          icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/></svg>`,
          page: 'eventplaybook'
        }
      ]
    }
  ];

  const FOOTER_STRUCTURE = [
    {
      id: 'materials',
      label: 'Loja do Trader',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>`,
      page: 'materials'
    },
    {
      id: 'settings',
      label: 'Configurações',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
      page: 'settings'
    },
    {
      id: 'manual',
      label: 'Manual do Software',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/></svg>`,
      page: 'manual'
    },
    {
      id: 'glossary',
      label: 'Glossário do Método',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>`,
      page: 'glossary'
    },
    {
      id: 'about',
      label: 'Sobre',
      icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
      page: 'about'
    }
  ];

  /**
   * Registro reutilizável de submenus temáticos (mega menus com ilustração à direita).
   * Para adicionar uma nova categoria no futuro, basta incluir sua entrada aqui
   * e adicionar as duas ilustrações monocromáticas em assets/menu-themes/.
   */
  const FLYOUT_THEME_REGISTRY = Object.freeze({
    'portfolio-risk': Object.freeze({
      subtitle: 'Gestão da carteira, controle de risco e proteção do seu capital.',
      subtitleEn: 'Portfolio management, risk control and capital protection.',
      bgWhite: 'assets/menu-themes/carteira-risco-bg-white.jpg?v=20261224-2',
      bgBlack: 'assets/menu-themes/carteira-risco-bg-black.jpg?v=20261224-2',
      heroWhite: 'assets/menu-themes/carteira-risco-hero-white.png?v=20261224-2',
      heroBlack: 'assets/menu-themes/carteira-risco-hero-black.png?v=20261224-2',
      idealWidth: 1360,
      headerIcon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
    }),
    'training-recovery': Object.freeze({
      subtitle: 'Conhecimento, prática e evolução contínua para o seu trading.',
      subtitleEn: 'Knowledge, deliberate practice and continuous evolution for your trading.',
      bgWhite: 'assets/menu-themes/treinamento-bg-white.jpg?v=20261225-4',
      bgBlack: 'assets/menu-themes/treinamento-bg-black.jpg?v=20261225-4',
      heroWhite: 'assets/menu-themes/treinamento-hero-white.png?v=20261225-4',
      heroBlack: 'assets/menu-themes/treinamento-hero-black.png?v=20261225-4',
      idealWidth: 1420,
      headerIcon: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5"/></svg>`
    }),
    'data-performance': Object.freeze({
      subtitle: 'Métricas, estatísticas e análises para acompanhar sua evolução e a consistência do seu trading.',
      subtitleEn: 'Metrics, statistics and analytics to track your evolution and trading consistency.',
      bgWhite: 'assets/menu-themes/dados-performance-bg-white.jpg?v=20261225-1',
      bgBlack: 'assets/menu-themes/dados-performance-bg-black.jpg?v=20261225-1',
      heroWhite: 'assets/menu-themes/dados-performance-hero-white.png?v=20261225-1',
      heroBlack: 'assets/menu-themes/dados-performance-hero-black.png?v=20261225-1',
      idealWidth: 1420,
      headerIcon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`
    }),
    'simulators': Object.freeze({
      subtitle: 'Ambiente seguro para testar estratégias, cenários e gerir riscos antes de operar no mercado real.',
      subtitleEn: 'Safe laboratory to test strategies, scenarios and manage risk before trading live markets.',
      bgWhite: 'assets/menu-themes/simuladores-bg-white.jpg?v=20261225-1',
      bgBlack: 'assets/menu-themes/simuladores-bg-black.jpg?v=20261225-1',
      heroWhite: 'assets/menu-themes/simuladores-hero-white.png?v=20261225-1',
      heroBlack: 'assets/menu-themes/simuladores-hero-black.png?v=20261225-1',
      idealWidth: 1380,
      headerIcon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><polyline points="6 10 9 7 13 11 18 6"/></svg>`
    }),
    'market-intelligence': Object.freeze({
      subtitle: 'Informação estratégica, contexto global e inteligência de ativos.',
      subtitleEn: 'Strategic intelligence, global macro context and cross-asset insights.',
      bgWhite: 'assets/menu-themes/inteligencia-mercado-bg-white.jpg?v=20261225-1',
      bgBlack: 'assets/menu-themes/inteligencia-mercado-bg-black.jpg?v=20261225-1',
      heroWhite: 'assets/menu-themes/inteligencia-mercado-hero-white.png?v=20261225-1',
      heroBlack: 'assets/menu-themes/inteligencia-mercado-hero-black.png?v=20261225-1',
      idealWidth: 1400,
      headerIcon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`
    }),
    'market-analysis': Object.freeze({
      subtitle: 'Visão, contexto e estrutura do mercado para decisões mais assertivas.',
      subtitleEn: 'Market vision, context and structure for sharper trading decisions.',
      bgWhite: 'assets/menu-themes/analise-mercado-bg-white.jpg?v=20261225-3',
      bgBlack: 'assets/menu-themes/analise-mercado-bg-black.jpg?v=20261225-3',
      heroWhite: 'assets/menu-themes/analise-mercado-hero-white.png?v=20261225-3',
      heroBlack: 'assets/menu-themes/analise-mercado-hero-black.png?v=20261225-3',
      idealWidth: 1420,
      headerIcon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4v16M6 8h0M12 2v20M18 6v12"/><rect x="4" y="8" width="4" height="6" rx="0.8" fill="currentColor"/><rect x="10" y="6" width="4" height="8" rx="0.8" fill="currentColor"/><rect x="16" y="10" width="4" height="5" rx="0.8" fill="currentColor"/></svg>`
    }),
    'daily-routine': Object.freeze({
      subtitle: 'Organize sua preparação, acompanhe o mercado e mantenha a disciplina operacional.',
      subtitleEn: 'Organize your preparation, track the market and maintain operational discipline.',
      bgWhite: 'assets/menu-themes/rotina-diaria-bg-white.jpg?v=20261230-routine-mega-1',
      bgBlack: 'assets/menu-themes/rotina-diaria-bg-black.jpg?v=20261230-routine-mega-1',
      idealWidth: 1420,
      headerIcon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
    })
  });

  class SidebarNavigation {
    constructor() {
      this.isCollapsed = false;
      this.isTopQuickOpen = false;
      this.activeFlyoutGroup = null;
      this.activeFlyoutMode = 'sidebar';
      this.activeTriggerBtn = null;
      this.isFlyoutPinned = false;
      this.flyoutEl = null;
      this.topQuickBarEl = null;
      this.topMobileDrawerEl = null;
      this.tooltipEl = null;
      this.closeTimeout = null;
      this.activePageId = 'today';
      this.navStructure = NAV_STRUCTURE;
      this.footerStructure = FOOTER_STRUCTURE;
      
      // Connect to unified NavigationSystemModel
      this.model = root.navigationSystem || (root.NavigationSystemModel ? new root.NavigationSystemModel() : null);

      // Immediately hook global navigation delegates
      this.hookUnifiedComponents();
    }

    init() {
      const sidebar = document.querySelector('.sidebar');
      if (!sidebar) return;

      // Load model state
      if (this.model && typeof this.model.load === 'function') {
        this.model.load();
      }

      // Sync persisted navigation layout style from model to body
      if (this.model && this.model.state && ['sidebar', 'top', 'tiles'].includes(this.model.state.style)) {
        if (!document.body.dataset.navigationLayout || document.body.dataset.navigationLayout !== this.model.state.style) {
          document.body.dataset.navigationLayout = this.model.state.style;
        }
      }

      try {
        this.isTopQuickOpen = root.localStorage?.getItem?.(STORAGE_KEY_TOP_QUICK_COLLAPSED) === '0';
      } catch {
        this.isTopQuickOpen = false;
      }

      // Load collapsed state
      try {
        this.isCollapsed = localStorage.getItem(STORAGE_KEY_COLLAPSED) === 'true';
      } catch (e) {
        this.isCollapsed = false;
      }
      this.applyCollapsedState();

      // Create flyout & tooltip containers if not present
      this.ensureFlyoutElement();
      this.ensureTooltipElement();

      // Render new sidebar structure
      this.renderSidebar(sidebar);

      // Bind global events (click outside, ESC, resize)
      this.bindGlobalEvents();

      // Hook navigation and top navigation
      this.hookNavigation();
      this.hookTopNavigation();
      this.observeLayoutChanges();

      // Hook navigation hub and settings integration
      this.hookUnifiedComponents();
      this.setupNavigationLayoutSettings();

      // Ensure top navigation items if layout is already 'top'
      if (document.body.dataset.navigationLayout === 'top') {
        this.ensureTopNavigationItems(true);
      }

      // Sync market focus guard placement
      if (typeof root.placeMarketFocusGuard === 'function') {
        root.placeMarketFocusGuard();
      }

      // Sync active state from current visible page
      const activeSection = document.querySelector('.page.active');
      if (activeSection && activeSection.id) {
        this.setActivePage(activeSection.id);
      }
    }

    getTree() {
      if (this.model && typeof this.model.getNavigationTree === 'function') {
        return this.model.getNavigationTree();
      }
      return null;
    }

    applyCollapsedState() {
      if (this.isCollapsed) {
        document.body.classList.add('sidebar-collapsed');
      } else {
        document.body.classList.remove('sidebar-collapsed');
      }
      const btn = document.querySelector('.sidebar-collapse-btn');
      if (btn) {
        btn.textContent = this.isCollapsed ? '»' : '«';
        btn.setAttribute('title', this.isCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral');
        btn.setAttribute('aria-expanded', String(!this.isCollapsed));
      }
    }

    toggleCollapse() {
      this.isCollapsed = !this.isCollapsed;
      try {
        localStorage.setItem(STORAGE_KEY_COLLAPSED, String(this.isCollapsed));
      } catch (e) {}
      this.applyCollapsedState();
      this.closeFlyout(true);
      this.hideTooltip();
    }

    localizedLabel(page, fallback) {
      if (typeof root.getNavigationLabel === 'function') {
        const custom = root.getNavigationLabel(page);
        if (custom) return custom;
      }
      if (typeof root.uiText === 'function') {
        return root.uiText(fallback);
      }
      return fallback;
    }

    refresh() {
      const sidebar = document.querySelector('.sidebar');
      if (sidebar) {
        this.closeFlyout(true);
        this.renderSidebar(sidebar);
        this.applyCollapsedState();
      }
      const activeSection = document.querySelector('.page.active');
      this.setActivePage(activeSection?.id || this.activePageId || 'today');
      
      if (document.body.dataset.navigationLayout === 'top') {
        this.ensureTopNavigationItems(true);
      }
      if (document.body.dataset.navigationLayout === 'tiles' && document.getElementById('navigationHub')?.classList.contains('open')) {
        this.renderNavigationHub();
      }
      this.setupNavigationLayoutSettings();

      if (!this._escapeKeyBound && typeof document !== 'undefined') {
        this._escapeKeyBound = true;
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            const hub = document.getElementById('navigationHub');
            if (hub && hub.classList.contains('open')) {
              if (typeof root.closeNavigationHub === 'function') {
                root.closeNavigationHub();
              } else {
                hub.classList.remove('open');
              }
            }
          }
        });
      }
    }

    ensureFlyoutElement() {
      if (this.flyoutEl) return;
      this.flyoutBackdropEl = document.createElement('div');
      this.flyoutBackdropEl.className = 'sidebar-flyout-backdrop';
      this.flyoutBackdropEl.setAttribute('aria-hidden', 'true');
      this.flyoutBackdropEl.addEventListener('click', () => this.closeFlyout(true));
      document.body.appendChild(this.flyoutBackdropEl);

      this.flyoutEl = document.createElement('div');
      this.flyoutEl.className = 'sidebar-flyout';
      this.flyoutEl.setAttribute('role', 'menu');
      this.flyoutEl.setAttribute('aria-label', 'Submenu');

      // Prevent closing when mouse is inside flyout
      this.flyoutEl.addEventListener('mouseenter', () => this.cancelClose());
      this.flyoutEl.addEventListener('mouseleave', () => {
        if (!this.isFlyoutPinned) {
          this.scheduleClose();
        }
      });

      document.body.appendChild(this.flyoutEl);
    }

    ensureTooltipElement() {
      if (this.tooltipEl) return;
      this.tooltipEl = document.createElement('div');
      this.tooltipEl.className = 'sidebar-tooltip';
      this.tooltipEl.setAttribute('role', 'tooltip');
      document.body.appendChild(this.tooltipEl);
    }

    renderSidebar(sidebar) {
      const existingControls = sidebar.querySelector('#topNavigationControls');
      const existingActions = sidebar.querySelector('.top-actions');

      sidebar.innerHTML = `
        <header class="sidebar-header">
          <a class="sidebar-brand-link" onclick="go('today')" title="Início">
            <div class="sidebar-brand-mark"><svg viewBox="0 0 64 64" width="24" height="24" fill="none" aria-hidden="true"><path d="M32 8L52 17V34C52 45 43.5 53.5 32 57C20.5 53.5 12 45 12 34V17L32 8Z" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"/><path d="M22 43V21L42 43V21" stroke="currentColor" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 39L31 31L36 35L45 25" stroke="currentColor" stroke-opacity="0.65" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
            <div class="sidebar-brand-titles">
              <strong>NINJA</strong>
              <small>SWING TRADE</small>
            </div>
          </a>
          <button class="sidebar-collapse-btn" type="button" aria-label="Alternar menu lateral" title="${this.isCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}">
            ${this.isCollapsed ? '»' : '«'}
          </button>
        </header>

        <div class="sidebar-nav-container nav">
          ${this.renderNavGroups()}
        </div>

        <footer class="sidebar-footer">
          <div class="nav" style="display:flex; flex-direction:column; gap:3px;">
            ${this.renderFooterItems()}
          </div>
          <div class="sidebar-quote-card">
            <p class="sidebar-quote-text">${root.appLanguage === 'en-US' ? '“Discipline turns opportunities into results.”' : '“Disciplina transforma oportunidades em resultados.”'}</p>
          </div>
        </footer>
      `;

      const isTopLayout = document.body.dataset.navigationLayout === 'top';
      if (isTopLayout) {
        if (existingControls) {
          sidebar.appendChild(existingControls);
        }
        if (existingActions) {
          sidebar.appendChild(existingActions);
        }
      } else {
        existingControls?.remove();
        if (existingActions) {
          const topbar = document.querySelector('.topbar');
          if (topbar && !topbar.contains(existingActions)) {
            topbar.appendChild(existingActions);
          }
        }
      }

      this.bindSidebarEvents(sidebar);

      // Re-apply subscription access if defined
      if (typeof root.applySubscriptionAccess === 'function') {
        root.applySubscriptionAccess();
      }
    }

    renderNavGroups() {
      const tree = this.getTree();

      // If unified tree is available, render with Quick Access + Categories
      if (tree) {
        let html = '';

        // 1. ACESSO RÁPIDO (Always prominent at top of sidebar)
        if (tree.quickAccess && tree.quickAccess.length > 0) {
          const quickLabel = root.appLanguage === 'en-US' ? 'Quick Access' : 'Acesso Rápido';
          const routineOrder = ['dailyupdate', 'dailyroutine', 'marketreading', 'journal', 'watchlist', 'habits'];
          const routineSet = new Set(routineOrder);
          const routineItems = routineOrder
            .map(id => tree.quickAccess.find(it => it.page === id || it.id === id))
            .filter(Boolean);
          const otherQuickItems = tree.quickAccess.filter(it => !routineSet.has(it.page) && !routineSet.has(it.id));

          let routineGroupHtml = '';
          if (routineItems.length > 0) {
            const routineTitle = root.appLanguage === 'en-US' ? 'Daily Routine' : 'Rotina Diária';
            const isRoutineActive = this.activePageId === 'routinehub' || routineSet.has(this.activePageId);
            const routineIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
            routineGroupHtml = `
              <button class="sidebar-btn sidebar-group-trigger ${isRoutineActive ? 'parent-active' : ''}" type="button" data-group-id="daily-routine" data-label="${routineTitle}" aria-haspopup="true" aria-expanded="false">
                <span class="sidebar-btn-ico">${routineIcon}</span>
                <span class="sidebar-btn-label">${routineTitle}</span>
                <span class="sidebar-btn-arrow">›</span>
              </button>
            `;
          }

          html += `
            <div class="sidebar-group sidebar-quick-access">
              <span class="sidebar-group-label"><span class="quick-star">★</span> ${quickLabel}</span>
              ${routineGroupHtml}
              ${otherQuickItems.map((item) => this.renderDirectButton(item)).join('')}
            </div>
          `;
        }

        // 2. CATEGORIES
        tree.categories.forEach((cat) => {
          if (cat.id === 'resources') return; // Rendered in footer

          // Submódulos de Mentalidade ficam acessíveis pelo hub Mentalidade (evita duplicação na barra lateral)
          if (cat.id === 'mindset') return;

          if (!cat.items || cat.items.length === 0) return; // All items in Quick Access or empty

          // Categoria com apenas 1 item (ex: Mentalidade): vira link direto sem submenu nem flyout
          const catLabel = cat.currentLabel || cat.label;
          if (cat.items.length === 1) {
            const single = cat.items[0];
            const isDirectActive = single.page === this.activePageId;
            html += `
            <div class="sidebar-group sidebar-category-group is-direct" data-group-id="${cat.id}">
              <button class="sidebar-category-header sidebar-category-direct ${isDirectActive ? 'active' : ''}" type="button" data-page="${single.page}" onclick="go('${single.page}')">
                <span class="sidebar-cat-label">${catLabel}</span>
              </button>
            </div>
          `;
            return;
          }

          // Category accordion (expanded: header with label + items; collapsed: header hidden via CSS, icons only)
          const isCatCollapsed = Boolean(cat.isCollapsed);
          html += `
            <div class="sidebar-group sidebar-category-group ${isCatCollapsed ? 'is-collapsed' : 'is-expanded'}" data-group-id="${cat.id}">
              <button class="sidebar-category-header" type="button" data-cat-toggle="${cat.id}" aria-expanded="${!isCatCollapsed}">
                <span class="sidebar-cat-label">${catLabel}</span>
                <span class="sidebar-cat-arrow">${isCatCollapsed ? '›' : '▾'}</span>
              </button>
              <div class="sidebar-category-items ${isCatCollapsed ? 'collapsed' : ''}">
                ${cat.items.map((item) => this.renderDirectButton(item)).join('')}
              </div>
            </div>
          `;
        });

        return html;
      }

      // Fallback baseline for static tests
      return NAV_STRUCTURE.map((block) => {
        if (block.groupLabel) {
          return `
            <div class="sidebar-group">
              <span class="sidebar-group-label">${this.localizedLabel(block.id, block.groupLabel)}</span>
              ${block.items.map((item) => this.renderDirectButton(item)).join('')}
            </div>
          `;
        }

        if (block.isGroup) {
          return this.renderGroupButton(block);
        }

        if (block.page) {
          return this.renderDirectButton(block);
        }

        return '';
      }).join('');
    }

    renderFooterItems() {
      return FOOTER_STRUCTURE.map((item) => {
        if (item.isGroup) {
          return this.renderGroupButton(item);
        }
        return this.renderDirectButton(item);
      }).join('');
    }

    renderDirectButton(item) {
      const label = this.localizedLabel(item.page, item.label || item.currentLabel);
      const isProUser = typeof root.isProfessional === 'function' ? root.isProfessional() : false;
      const proPages = root.professionalPages || new Set();
      const isLocked = proPages.has(item.page) && !isProUser;
      const proBadge = isLocked ? `<span class="sidebar-badge-pro">PRO</span>` : '';
      const arrowHtml = item.hasArrow ? `<span class="sidebar-btn-arrow">›</span>` : '';
      return `<button class="sidebar-btn nav-btn ${isLocked ? 'plan-locked' : ''}" type="button" data-page="${item.page}" data-nav-id="${item.id}" data-label="${label}"><span class="sidebar-btn-ico">${item.icon}</span><span class="sidebar-btn-label">${label}</span>${proBadge}${arrowHtml}</button>`;
    }

    renderGroupButton(group) {
      const label = this.localizedLabel(group.id, group.label || group.currentLabel);
      return `<button class="sidebar-btn sidebar-group-trigger" type="button" data-group-id="${group.id}" data-label="${label}" aria-haspopup="true" aria-expanded="false"><span class="sidebar-btn-ico">${group.icon}</span><span class="sidebar-btn-label">${label}</span><span class="sidebar-btn-arrow">›</span></button>`;
    }

    bindSidebarEvents(sidebar) {
      // Collapse button
      sidebar.querySelector('.sidebar-collapse-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleCollapse();
      });

      // Direct page buttons
      sidebar.querySelectorAll('.sidebar-btn:not(.sidebar-group-trigger)').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.closeFlyout(true);
          const page = btn.dataset.page;
          if (page && typeof root.go === 'function') {
            root.go(page);
          }
        });

        // Hover tooltip for collapsed mode
        btn.addEventListener('mouseenter', () => {
          if (this.isCollapsed) {
            this.showTooltip(btn, btn.dataset.label);
          }
        });
        btn.addEventListener('mouseleave', () => this.hideTooltip());
      });

      // Category accordion headers (expanded mode)
      sidebar.querySelectorAll('[data-cat-toggle]').forEach((headerBtn) => {
        const catId = headerBtn.dataset.catToggle;
        const groupDef = this.findGroupDef(catId);

        // Hover sobre menu recolhido: exibe os subitens em modo flutuante (flyout)
        headerBtn.addEventListener('mouseenter', () => {
          const isCollapsed = this.model ? this.model.isCategoryCollapsed(catId) : false;
          if (isCollapsed && groupDef) {
            this.cancelClose();
            this.openFlyout(groupDef, headerBtn, false);
          }
        });

        headerBtn.addEventListener('mouseleave', () => {
          const isCollapsed = this.model ? this.model.isCategoryCollapsed(catId) : false;
          if (isCollapsed && !this.isFlyoutPinned) {
            this.scheduleClose();
          }
        });

        // Clique: expande/recolhe inline no sidebar e para o modo hover flutuante
        headerBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.closeFlyout(true);
          if (this.model && typeof this.model.toggleCategoryCollapsed === 'function') {
            this.model.toggleCategoryCollapsed(catId);
            this.refresh();
          }
        });
      });

      // Group trigger buttons (Flyouts in collapsed mode)
      sidebar.querySelectorAll('.sidebar-group-trigger').forEach((btn) => {
        const groupId = btn.dataset.groupId;
        const groupDef = this.findGroupDef(groupId);
        if (!groupDef) return;

        btn.addEventListener('mouseenter', () => {
          this.cancelClose();
          if (this.isCollapsed) {
            this.hideTooltip();
          }
          this.openFlyout(groupDef, btn, false);
        });

        btn.addEventListener('mouseleave', () => {
          if (!this.isFlyoutPinned) {
            this.scheduleClose();
          }
        });

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.activeFlyoutGroup === groupDef.id && this.isFlyoutPinned) {
            this.closeFlyout(true);
          } else {
            this.openFlyout(groupDef, btn, true);
          }
        });
      });
    }

    findGroupDef(groupId) {
      const tree = this.getTree();
      if (groupId === 'daily-routine') {
        const isEn = root.appLanguage === 'en-US';
        const routineOrder = ['dailyupdate', 'dailyroutine', 'marketreading', 'journal', 'watchlist', 'habits'];
        const routineCopy = {
          dailyupdate: { title: isEn ? 'Daily Update' : 'Atualização Diária', desc: isEn ? 'Update the essential information to start your day.' : 'Atualize as informações necessárias para iniciar seu dia.' },
          dailyroutine: { title: isEn ? 'Daily Routine' : 'Rotina Diária', desc: isEn ? 'Track your operational activities and daily steps.' : 'Acompanhe suas atividades e etapas operacionais.' },
          marketreading: { title: isEn ? 'Market Reading' : 'Leitura de Mercado', desc: isEn ? 'Assess the scenario and prepare your decisions.' : 'Avalie o cenário e prepare suas decisões.' },
          journal: { title: isEn ? 'Trader Journal' : 'Diário de Trader', desc: isEn ? 'Log trades, observations and lessons learned.' : 'Registre operações, observações e aprendizados.' },
          watchlist: { title: 'Watchlist', desc: isEn ? 'Track your assets of interest.' : 'Acompanhe os ativos de interesse.' },
          habits: { title: isEn ? 'Habits' : 'Hábitos', desc: isEn ? 'Build consistency and discipline in your routine.' : 'Desenvolva consistência e disciplina na rotina.' }
        };
        const pool = tree ? [...(tree.quickAccess || []), ...(tree.categories || []).flatMap(c => c.items || [])] : [];
        const items = routineOrder.map((id) => {
          const found = pool.find(it => it.page === id || it.id === id);
          if (!found) return null;
          const copy = routineCopy[id] || {};
          return {
            id: found.id,
            page: found.page,
            title: copy.title || found.currentLabel || found.label,
            desc: copy.desc || found.currentDesc || found.desc,
            icon: found.icon
          };
        }).filter(Boolean);
        if (items.length > 0) {
          return {
            id: 'daily-routine',
            label: isEn ? 'Daily Routine' : 'Rotina Diária',
            header: isEn ? 'DAILY ROUTINE' : 'ROTINA DIÁRIA',
            icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
            items
          };
        }
      }
      if (tree) {
        const cat = tree.categories.find(c => c.id === groupId);
        if (cat) {
          return {
            id: cat.id,
            label: cat.currentLabel || cat.label,
            header: (cat.currentLabel || cat.label).toUpperCase(),
            icon: cat.icon,
            items: cat.items.map(it => ({
              id: it.id,
              page: it.page,
              title: it.currentLabel || it.label,
              desc: it.currentDesc || it.desc,
              icon: it.icon
            }))
          };
        }
      }

      const all = [...NAV_STRUCTURE, ...FOOTER_STRUCTURE];
      for (const item of all) {
        if (item.id === groupId) return item;
      }
      return null;
    }

    isTouchDevice() {
      try {
        return Boolean(root.matchMedia && root.matchMedia('(hover: none), (pointer: coarse)').matches);
      } catch {
        return false;
      }
    }

    setTopQuickBarOpen(open, persist = true) {
      const next = Boolean(open);
      this.isTopQuickOpen = next;
      if (persist) {
        try {
          root.localStorage?.setItem?.(STORAGE_KEY_TOP_QUICK_COLLAPSED, next ? '0' : '1');
        } catch {}
      }
      const quickBar = document.getElementById('topNavQuickBar') || this.topQuickBarEl;
      const toggleBtn = document.getElementById('topNavQuickToggle');
      if (quickBar) {
        quickBar.classList.toggle('is-open', next);
        quickBar.setAttribute('aria-hidden', String(!next));
        if (next) this.positionTopQuickBar();
      }
      if (toggleBtn) {
        toggleBtn.classList.toggle('is-open', next);
        toggleBtn.setAttribute('aria-expanded', String(next));
      }
      document.body.classList?.toggle?.('has-top-quick-open', next);
      document.body.classList?.toggle?.('top-nav-quick-collapsed', !next);
    }

    positionTopQuickBar() {
      const quickBar = document.getElementById('topNavQuickBar') || this.topQuickBarEl;
      if (!quickBar) return;
      const bar = document.querySelector('.sidebar');
      const bottom = bar ? Math.round(bar.getBoundingClientRect().bottom) : 64;
      quickBar.style.top = `${Math.max(48, bottom)}px`;

      const inner = quickBar.querySelector('.top-nav-quick-inner');
      const group = quickBar.querySelector('.top-nav-quick-group');
      const toggleBtn = document.getElementById('topNavQuickToggle');
      if (inner) {
        if (toggleBtn && group) {
          const toggleLeft = Math.max(14, Math.round(toggleBtn.getBoundingClientRect().left));
          const groupWidth = group.scrollWidth || 0;
          const maxLeft = Math.max(14, window.innerWidth - groupWidth - 20);
          const alignedLeft = window.innerWidth >= 1024 ? Math.min(toggleLeft, maxLeft) : 14;
          inner.style.paddingLeft = `${alignedLeft}px`;
          inner.style.paddingRight = '16px';
        } else {
          inner.style.paddingLeft = '';
          inner.style.paddingRight = '';
        }
      }
    }

    openFlyout(groupDef, triggerBtn, isPinned = false, mode = 'sidebar') {
      const currentLayout = document.body.dataset.navigationLayout;
      if (currentLayout === 'tiles') return;
      if (mode === 'sidebar' && currentLayout === 'top') return;

      // Garante exclusividade mútua: abrir mega-menu recolhe automaticamente o Acesso Rápido
      if (mode === 'top' && this.isTopQuickOpen) {
        this.setTopQuickBarOpen(false, false);
      }

      this.cancelClose();
      this.activeFlyoutGroup = groupDef.id;
      this.activeFlyoutMode = mode;
      this.activeTriggerBtn = triggerBtn;
      this.isFlyoutPinned = isPinned;

      // Update trigger visual for active presentation
      document.querySelectorAll('.sidebar-group-trigger, .sidebar-category-header, .top-nav-cat-trigger').forEach((b) => {
        const isCurrent = b === triggerBtn;
        b.classList.toggle('flyout-open', isCurrent);
        if (b.classList.contains('sidebar-group-trigger') || b.classList.contains('top-nav-cat-trigger')) {
          b.setAttribute('aria-expanded', String(isCurrent));
        }
      });

      const isProUser = typeof root.isProfessional === 'function' ? root.isProfessional() : false;
      const proPages = root.professionalPages || new Set();
      const isEn = root.appLanguage === 'en-US';
      const items = groupDef.items || [];
      const itemCount = items.length;
      const themeCfg = FLYOUT_THEME_REGISTRY[groupDef.id] || null;
      // No maximo 3 cards por linha em telas grandes
      const maxCols = Math.min(itemCount, 3);
      // 3 colunas: ~660px, 2 colunas: ~460px, 1 coluna: ~280px (ou expandido para mega menu temático)
      const idealWidth = themeCfg
        ? (themeCfg.idealWidth || 980)
        : (maxCols === 1 ? 280 : (maxCols === 2 ? 460 : 660));

      const cardsMarkup = items.map((sub) => {
        const isActive = this.activePageId === sub.page;
        const isLocked = proPages.has(sub.page) && !isProUser;
        return `
          <button class="flyout-card-btn flyout-item-link nav-btn ${isActive ? 'active' : ''} ${isLocked ? 'plan-locked' : ''}" type="button" data-page="${sub.page}" role="menuitem" tabindex="0">
            <div class="flyout-card-top">
              <span class="flyout-card-icon flyout-item-icon">${sub.icon}</span>
              <span class="flyout-card-arrow" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </span>
            </div>
            <div class="flyout-card-content flyout-item-body">
              <div class="flyout-card-title-row flyout-item-title">
                <strong class="flyout-card-title"><span>${this.localizedLabel(sub.page, sub.title || sub.label)}</span></strong>
                ${isLocked ? '<span class="flyout-badge-pro">PRO</span>' : ''}
              </div>
              <span class="flyout-card-desc flyout-item-desc">${sub.desc || ''}</span>
            </div>
          </button>
        `;
      }).join('');

      if (themeCfg) {
        this.flyoutEl.classList.add('is-themed-mega');
        this.flyoutEl.dataset.flyoutGroup = groupDef.id;
        this.flyoutEl.style.removeProperty('--mega-art-white');
        this.flyoutEl.style.removeProperty('--mega-art-black');

        const subtitleText = isEn ? (themeCfg.subtitleEn || themeCfg.subtitle) : themeCfg.subtitle;
        const hasBgLayer = Boolean(themeCfg.bgWhite || themeCfg.bgBlack);
        const hasHeroLayer = Boolean(themeCfg.heroWhite || themeCfg.heroBlack);
        this.flyoutEl.innerHTML = `
          ${hasBgLayer ? `<div class="flyout-mega-bg" aria-hidden="true">
            <img class="flyout-mega-bg-img is-white" src="${themeCfg.bgWhite}" alt="" loading="eager" decoding="sync" />
            <img class="flyout-mega-bg-img is-black" src="${themeCfg.bgBlack}" alt="" loading="eager" decoding="sync" />
          </div>
          <div class="flyout-mega-scrim" aria-hidden="true"></div>` : ''}
          <div class="flyout-mega-layout">
            <div class="flyout-mega-content">
              <div class="flyout-mega-header">
                <div class="flyout-mega-header-main">
                  <span class="flyout-mega-icon-badge" aria-hidden="true">${themeCfg.headerIcon || groupDef.icon || ''}</span>
                  <div class="flyout-mega-titles">
                    <span class="flyout-header-title">${this.localizedLabel(groupDef.id, groupDef.header || groupDef.label)}</span>
                    ${subtitleText ? `<span class="flyout-mega-subtitle">${subtitleText}</span>` : ''}
                  </div>
                </div>
                ${isPinned ? `<span class="flyout-pin-badge" title="${isEn ? 'Click to unpin (ESC)' : 'Clique para desfixar (ESC)'}">${isEn ? 'PINNED (ESC)' : 'FIXADO (ESC)'}</span>` : ''}
              </div>
              <div class="flyout-cards-grid flyout-items-list nav" data-grid-cols="${maxCols}" role="menu">
                ${cardsMarkup}
              </div>
            </div>
            <div class="flyout-mega-hero${hasHeroLayer ? '' : ' is-bg-only'}" aria-hidden="true">
              ${hasHeroLayer ? `<img class="flyout-mega-hero-img is-white" src="${themeCfg.heroWhite}" alt="" loading="eager" decoding="sync" />
              <img class="flyout-mega-hero-img is-black" src="${themeCfg.heroBlack}" alt="" loading="eager" decoding="sync" />` : ''}
            </div>
          </div>
        `;
      } else {
        this.flyoutEl.classList.remove('is-themed-mega');
        delete this.flyoutEl.dataset.flyoutGroup;
        this.flyoutEl.style.removeProperty('--mega-art-white');
        this.flyoutEl.style.removeProperty('--mega-art-black');

        // Render flyout content (Responsive Cards Grid — Max 3 colunas)
        this.flyoutEl.innerHTML = `
          <div class="flyout-header">
            <span class="flyout-header-title">${this.localizedLabel(groupDef.id, groupDef.header || groupDef.label)}</span>
            ${isPinned ? `<span class="flyout-pin-badge" style="font-size:9px; color:#638271; font-weight:600; cursor:pointer;" title="${isEn ? 'Click to unpin (ESC)' : 'Clique para desfixar (ESC)'}">${isEn ? 'PINNED (ESC)' : 'FIXADO (ESC)'}</span>` : ''}
          </div>
          <div class="flyout-cards-grid flyout-items-list nav" data-grid-cols="${maxCols}" role="menu">
            ${cardsMarkup}
          </div>
        `;
      }

      // Bind item clicks & keyboard navigation inside mega-menu
      const cardBtns = Array.from(this.flyoutEl.querySelectorAll('.flyout-item-link, .flyout-card-btn'));
      cardBtns.forEach((link, idx) => {
        link.addEventListener('click', () => {
          const page = link.dataset.page;
          this.closeFlyout(true);
          if (page && typeof root.go === 'function') {
            root.go(page);
          }
        });
        link.addEventListener('keydown', (e) => {
          if (!cardBtns.length) return;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            cardBtns[(idx + 1) % cardBtns.length].focus();
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            cardBtns[(idx - 1 + cardBtns.length) % cardBtns.length].focus();
          } else if (e.key === 'Home') {
            e.preventDefault();
            cardBtns[0].focus();
          } else if (e.key === 'End') {
            e.preventDefault();
            cardBtns[cardBtns.length - 1].focus();
          }
        });
      });

      const pinBadge = this.flyoutEl.querySelector('.flyout-pin-badge');
      if (pinBadge) {
        pinBadge.addEventListener('click', (e) => {
          e.stopPropagation();
          this.closeFlyout(true);
        });
      }

      // Toggle top-bar mega mode class
      this.flyoutEl.classList.toggle('is-top-mega', mode === 'top');

      // Calculate position & dynamic width
      if (mode === 'top') {
        this.positionTopMega(triggerBtn, idealWidth);
      } else {
        this.positionFlyout(triggerBtn, idealWidth);
      }

      this.flyoutEl.classList.add('active');
      if (this.flyoutBackdropEl) this.flyoutBackdropEl.classList.add('active');
      document.body.classList?.add?.('has-flyout-open');
      if (mode === 'top') {
        document.body.classList?.add?.('has-top-mega-open');
      } else {
        document.body.classList?.remove?.('has-top-mega-open');
      }
    }

    positionTopMega(triggerBtn, idealWidth = 1360) {
      const windowHeight = window.innerHeight;
      const windowWidth = window.innerWidth;
      const bar = document.querySelector('.sidebar');
      const barRect = bar ? bar.getBoundingClientRect() : (triggerBtn ? triggerBtn.getBoundingClientRect() : { bottom: 72 });
      const top = Math.max(52, Math.round(barRect.bottom));
      const horizontalMargin = windowWidth >= 1400 ? 28 : 16;
      const maxAvailableWidth = Math.max(300, windowWidth - (horizontalMargin * 2));
      const isThemedMega = this.flyoutEl.classList.contains('is-themed-mega');
      const targetWidth = Math.min(idealWidth, isThemedMega ? Math.min(1440, maxAvailableWidth) : Math.min(720, maxAvailableWidth));

      this.flyoutEl.style.width = `${targetWidth}px`;
      this.flyoutEl.style.maxWidth = `${maxAvailableWidth}px`;
      this.flyoutEl.style.maxHeight = `${Math.max(240, windowHeight - top - 16)}px`;

      const gridEl = this.flyoutEl.querySelector('.flyout-cards-grid');
      if (gridEl) {
        const contentWidth = isThemedMega
          ? Math.round(targetWidth * (windowWidth <= 1080 ? 0.94 : 0.64))
          : targetWidth;
        let cols = 3;
        if (contentWidth < 360) {
          cols = 1;
        } else if (contentWidth < 620) {
          cols = 2;
        }
        gridEl.dataset.gridCols = String(cols);
      }

      // Alinhado à esquerda com o botão disparador, limitado às bordas da viewport
      const triggerLeft = triggerBtn ? Math.round(triggerBtn.getBoundingClientRect().left) : horizontalMargin;
      const maxLeft = Math.max(horizontalMargin, windowWidth - targetWidth - horizontalMargin);
      const left = Math.max(horizontalMargin, Math.min(triggerLeft, maxLeft));
      this.flyoutEl.style.left = `${left}px`;
      this.flyoutEl.style.top = `${top}px`;
    }

    positionFlyout(triggerBtn, idealWidth = 660) {
      const rect = triggerBtn.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      const windowWidth = window.innerWidth;

      const sidebar = document.querySelector('.sidebar');
      const sidebarRight = sidebar ? sidebar.getBoundingClientRect().right : rect.right;
      // Colado diretamente na borda direita do menu principal (zero gap)
      const left = Math.round(sidebarRight) - 1;
      
      const isThemedMega = this.flyoutEl.classList.contains('is-themed-mega');
      const maxAvailableWidth = Math.max(280, windowWidth - left - 24);
      const targetWidth = Math.min(idealWidth, maxAvailableWidth);
      this.flyoutEl.style.width = `${targetWidth}px`;
      this.flyoutEl.style.maxWidth = `${isThemedMega ? Math.min(1480, maxAvailableWidth) : Math.min(680, maxAvailableWidth)}px`;

      // Ajusta data-grid-cols conforme largura real disponivel da região de cards
      const gridEl = this.flyoutEl.querySelector('.flyout-cards-grid');
      if (gridEl) {
        const contentWidth = isThemedMega
          ? Math.round(targetWidth * 0.64)
          : targetWidth;
        let cols = 3;
        if (contentWidth < 360) {
          cols = 1;
        } else if (contentWidth < 620) {
          cols = 2;
        }
        gridEl.dataset.gridCols = String(cols);
      }

      const flyoutHeight = this.flyoutEl.offsetHeight || 300;
      let top = Math.max(12, rect.top - 6);
      if (top + flyoutHeight > windowHeight - 16) {
        top = Math.max(12, windowHeight - flyoutHeight - 16);
      }

      this.flyoutEl.style.left = `${left}px`;
      this.flyoutEl.style.top = `${top}px`;
    }

    scheduleClose(delay = 220) {
      this.cancelClose();
      this.closeTimeout = setTimeout(() => {
        this.closeFlyout(false);
      }, delay);
    }

    cancelClose() {
      if (this.closeTimeout) {
        clearTimeout(this.closeTimeout);
        this.closeTimeout = null;
      }
    }

    closeFlyout(force = false, restoreFocus = false) {
      if (this.isFlyoutPinned && !force) return;

      const prevTrigger = this.activeTriggerBtn;
      this.cancelClose();
      this.activeFlyoutGroup = null;
      this.activeFlyoutMode = 'sidebar';
      this.activeTriggerBtn = null;
      this.isFlyoutPinned = false;

      if (this.flyoutEl) {
        this.flyoutEl.classList.remove('active');
        this.flyoutEl.classList.remove('is-top-mega');
        this.flyoutEl.style.maxHeight = '';
      }
      if (this.flyoutBackdropEl) {
        this.flyoutBackdropEl.classList.remove('active');
      }
      document.body.classList?.remove?.('has-flyout-open');
      document.body.classList?.remove?.('has-top-mega-open');

      document.querySelectorAll('.sidebar-group-trigger, .sidebar-category-header, .top-nav-cat-trigger').forEach((b) => {
        b.classList.remove('flyout-open');
        if (b.classList.contains('sidebar-group-trigger') || b.classList.contains('top-nav-cat-trigger')) {
          b.setAttribute('aria-expanded', 'false');
        }
      });

      if (restoreFocus && prevTrigger && typeof prevTrigger.focus === 'function') {
        prevTrigger.focus();
      }
    }

    showTooltip(element, text) {
      if (document.body.dataset.navigationLayout === 'top' || document.body.dataset.navigationLayout === 'tiles') return;
      if (!this.tooltipEl || !text) return;
      const rect = element.getBoundingClientRect();
      this.tooltipEl.textContent = text;
      this.tooltipEl.style.left = `${rect.right + 12}px`;
      this.tooltipEl.style.top = `${rect.top + (rect.height / 2) - 13}px`;
      this.tooltipEl.classList.add('active');
    }

    hideTooltip() {
      if (this.tooltipEl) {
        this.tooltipEl.classList.remove('active');
      }
    }

    bindGlobalEvents() {
      document.addEventListener('click', (e) => {
        const target = e.target;
        if (this.activeFlyoutGroup) {
          if (!this.flyoutEl.contains(target) && !target.closest('.sidebar-group-trigger') && !target.closest('.top-nav-cat-trigger')) {
            this.closeFlyout(true);
          }
        }
        if (this.isTopQuickOpen && !target.closest('#topNavQuickBar') && !target.closest('#topNavQuickToggle')) {
          this.setTopQuickBarOpen(false, false);
        }

        // Close top dropdowns when clicking outside
        if (!target.closest('.top-nav-cat-dropdown')) {
          document.querySelectorAll('.top-nav-cat-dropdown.open').forEach(dd => dd.classList.remove('open'));
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          this.closeFlyout(true, true);
          if (this.isTopQuickOpen) this.setTopQuickBarOpen(false, false);
          this.closeTopMobileDrawer();
          this.hideTooltip();
          document.querySelectorAll('.top-nav-cat-dropdown.open').forEach(dd => dd.classList.remove('open'));
        }
      });

      window.addEventListener('resize', () => {
        if (this.isTopQuickOpen) {
          this.positionTopQuickBar();
        }
        if (this.activeTriggerBtn && this.flyoutEl?.classList.contains('active')) {
          const group = this.findGroupDef(this.activeFlyoutGroup);
          const themeCfg = group ? FLYOUT_THEME_REGISTRY[group.id] : null;
          const itemCount = group ? (group.items || []).length : 6;
          const maxCols = Math.min(itemCount, 3);
          const idealWidth = themeCfg
            ? (themeCfg.idealWidth || 1360)
            : (maxCols === 1 ? 280 : (maxCols === 2 ? 460 : 660));
          if (this.activeFlyoutMode === 'top') {
            this.positionTopMega(this.activeTriggerBtn, idealWidth);
          } else {
            this.positionFlyout(this.activeTriggerBtn, idealWidth);
          }
        }
      });
    }

    hookNavigation() {
      const originalGo = root.go;
      if (typeof originalGo === 'function') {
        root.go = (id) => {
          originalGo(id);
          this.setActivePage(id);
          if (id === 'settings') {
            this.setupNavigationLayoutSettings();
          }
        };
      }
    }

    setActivePage(pageId) {
      this.activePageId = pageId;

      // Update sidebar buttons
      document.querySelectorAll('.sidebar-btn').forEach((btn) => {
        const isDirect = btn.dataset.page === pageId;
        btn.classList.toggle('active', isDirect);
      });

      const routinePages = new Set(['routinehub', 'dailyupdate', 'dailyroutine', 'marketreading', 'journal', 'watchlist', 'habits']);
      document.querySelectorAll('.sidebar-group-trigger[data-group-id="daily-routine"]').forEach((btn) => {
        btn.classList.toggle('parent-active', routinePages.has(pageId));
      });

      const mindsetPages = new Set(['mindset', 'zen', 'audiolibrary', 'emotionalintelligence', 'traderrules', 'wisdom', 'traderprofile', 'mentalbiases']);
      if (mindsetPages.has(pageId)) {
        document.querySelectorAll('.sidebar-btn[data-page="zen"], .sidebar-btn[data-page="mindset"], .sidebar-category-direct[data-page="mindset"]').forEach((btn) => {
          btn.classList.add('active');
        });
      }

      // Check which parent category owns this pageId
      const tree = this.getTree();
      if (tree) {
        tree.categories.forEach((cat) => {
          const isChildActive = cat.items.some(it => it.page === pageId) || (cat.id === 'daily' && mindsetPages.has(pageId));
          document.querySelectorAll(`.sidebar-category-group[data-group-id="${cat.id}"]`).forEach(el => {
            el.classList.toggle('parent-active', isChildActive);
          });
          document.querySelectorAll(`.top-nav-cat-dropdown[data-cat-id="${cat.id}"] .top-nav-cat-trigger`).forEach(el => {
            el.classList.toggle('parent-active', isChildActive);
          });
        });
      }

      // Update Top Navigation active state
      document.querySelectorAll('#topNavigationMenu button[data-page], #topNavQuickBar button[data-page]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.page === pageId);
      });

      // Breadcrumb customization
      const crumb = document.querySelector('.crumb') || document.getElementById('crumb');
      if (crumb) {
        let found = false;
        if (pageId === 'mindset') {
          crumb.innerHTML = `NINJA SWING TRADE / <b>Mentalidade</b>`;
          found = true;
        } else if (tree) {
          for (const cat of tree.categories) {
            const matchedItem = cat.items.find(it => it.page === pageId);
            if (matchedItem) {
              const catLabel = cat.currentLabel || cat.label;
              const itemTitle = matchedItem.currentLabel || matchedItem.label;
              crumb.innerHTML = `${catLabel} / <b>${itemTitle}</b>`;
              found = true;
              break;
            }
          }
        }

        if (!found) {
          const mindsetSubPages = new Set(['zen', 'audiolibrary', 'emotionalintelligence', 'traderrules', 'wisdom', 'traderprofile', 'mentalbiases']);
          if (pageId === 'tradertraining') {
            crumb.innerHTML = `NINJA SWING TRADE / <a href="javascript:void(0)" onclick="go('journal')" style="color:inherit;text-decoration:none">Diário de Trader</a> / <b>Treinamento Trader</b>`;
          } else if (pageId === 'journal') {
            crumb.innerHTML = `NINJA SWING TRADE / <b>Diário de Trader</b>`;
          } else if (mindsetSubPages.has(pageId)) {
            const pageTitle = (typeof titles !== 'undefined' && titles[pageId]) || pageId;
            crumb.innerHTML = `NINJA SWING TRADE / <a href="javascript:void(0)" onclick="go('mindset')" style="color:inherit;text-decoration:none">Mentalidade</a> / <b>${pageTitle}</b>`;
          } else {
            const titleMap = {
              mindset: 'Mentalidade',
              today: 'Dashboard',
              newtrade: 'Novo Trade',
              positions: 'Posições Abertas',
              closedpositions: 'Posições Encerradas',
              journal: 'Diário de Trader',
              tradertraining: 'Treinamento do Trader',
              mission: 'Missão',
              rebuild: 'Rebuild Mode',
              dailyroutine: 'Rotina Diária',
              watchlist: 'Watchlist',
              habits: 'Hábitos',
              marketreading: 'Leitura de Mercado',
              plans: 'Loja do Trader',
              materials: 'Loja do Trader',
              settings: 'Configurações Gerais',
              manual: 'Manual do Software',
              about: 'Sobre',
              tradesimulator: 'Simulador de Trades',
              researchlab: 'Laboratório de Pesquisa',
              forecast: 'Simulador de Equity',
              marketcyclesimulator: 'Ciclo de Mercado'
            };
            const t = titleMap[pageId] || (typeof titles !== 'undefined' && titles[pageId]) || 'Dashboard';
            crumb.innerHTML = `NINJA SWING TRADE / <b>${t}</b>`;
          }
        }
      }
    }

    hookTopNavigation() {
      const originalSetup = root.setupTopNavigation;
      const self = this;

      root.setupTopNavigation = function() {
        if (typeof originalSetup === 'function') {
          originalSetup();
        }
        self.ensureTopNavigationItems(true);
      };
    }

    /**
     * MENU SUPERIOR (TOP NAVIGATION)
     * Renders Quick Access pills + Category Dropdowns consuming unified tree
     */
    closeTopMobileDrawer() {
      if (this.topMobileDrawerEl) {
        this.topMobileDrawerEl.classList.remove('open');
      }
      document.body.classList?.remove?.('has-top-mobile-drawer');
      const toggleBtn = document.getElementById('topNavMobileToggle');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    }

    ensureTopMobileDrawer(tree, activePage, isPro, proPages) {
      let drawer = document.getElementById('topNavMobileDrawer');
      if (!drawer) {
        drawer = document.createElement('div');
        drawer.id = 'topNavMobileDrawer';
        drawer.className = 'top-nav-mobile-drawer';
        drawer.setAttribute('role', 'dialog');
        drawer.setAttribute('aria-modal', 'true');
        drawer.setAttribute('aria-label', 'Menu de navegação');
        document.body.appendChild(drawer);
      }
      this.topMobileDrawerEl = drawer;

      if (!tree) {
        drawer.innerHTML = '';
        return;
      }

      const isEn = root.appLanguage === 'en-US';
      const quickHtml = (tree.quickAccess && tree.quickAccess.length > 0)
        ? `
          <div class="top-mobile-section">
            <div class="top-mobile-section-label">${isEn ? 'QUICK ACCESS' : 'ACESSO RÁPIDO'}</div>
            <div class="top-mobile-quick-grid">
              ${tree.quickAccess.map((item) => {
                const isLocked = proPages.has(item.page) && !isPro;
                return `
                  <button type="button" class="top-mobile-link ${item.page === activePage ? 'active' : ''} ${isLocked ? 'plan-locked' : ''}" data-page="${item.page}">
                    <span class="top-mobile-ico">${item.icon}</span>
                    <span>${item.currentLabel}</span>
                    ${isLocked ? '<span class="flyout-badge-pro">PRO</span>' : ''}
                  </button>
                `;
              }).join('')}
            </div>
          </div>`
        : '';

      const catsHtml = (tree.categories || [])
        .filter((cat) => cat.id !== 'resources' && cat.id !== 'mindset' && cat.id !== 'daily' && cat.items && cat.items.length > 0)
        .map((cat) => {
          const isChildActive = cat.items.some((it) => it.page === activePage);
          const themeCfg = FLYOUT_THEME_REGISTRY[cat.id] || null;
          const subtitle = themeCfg ? (isEn ? (themeCfg.subtitleEn || themeCfg.subtitle) : themeCfg.subtitle) : (cat.desc || '');
          return `
            <div class="top-mobile-accordion ${isChildActive ? 'is-open parent-active' : ''}" data-cat-id="${cat.id}">
              <button type="button" class="top-mobile-accordion-trigger" aria-expanded="${isChildActive}">
                <span class="top-mobile-ico">${cat.icon}</span>
                <span class="top-mobile-accordion-copy">
                  <strong>${cat.currentLabel || cat.label}</strong>
                  ${subtitle ? `<small>${subtitle}</small>` : ''}
                </span>
                <span class="top-mobile-chevron" aria-hidden="true">▾</span>
              </button>
              <div class="top-mobile-accordion-body">
                ${cat.items.map((item) => {
                  const isLocked = proPages.has(item.page) && !isPro;
                  return `
                    <button type="button" class="top-mobile-card ${item.page === activePage ? 'active' : ''} ${isLocked ? 'plan-locked' : ''}" data-page="${item.page}">
                      <span class="top-mobile-ico">${item.icon}</span>
                      <span class="top-mobile-card-copy">
                        <strong>${item.currentLabel}${isLocked ? ' <span class="flyout-badge-pro">PRO</span>' : ''}</strong>
                        <small>${item.currentDesc || ''}</small>
                      </span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>`;
        }).join('');

      drawer.innerHTML = `
        <div class="top-mobile-drawer-backdrop" data-close-mobile-drawer></div>
        <div class="top-mobile-drawer-panel">
          <div class="top-mobile-drawer-head">
            <strong>${isEn ? 'Navigation' : 'Navegação'}</strong>
            <button type="button" class="top-mobile-close" data-close-mobile-drawer aria-label="${isEn ? 'Close menu' : 'Fechar menu'}">×</button>
          </div>
          <div class="top-mobile-drawer-scroll">
            ${quickHtml}
            <div class="top-mobile-section">
              <div class="top-mobile-section-label">${isEn ? 'CATEGORIES' : 'CATEGORIAS'}</div>
              ${catsHtml}
            </div>
          </div>
        </div>
      `;

      drawer.querySelectorAll('[data-close-mobile-drawer]').forEach((el) => {
        el.addEventListener('click', () => this.closeTopMobileDrawer());
      });
      drawer.querySelectorAll('.top-mobile-accordion-trigger').forEach((btn) => {
        btn.addEventListener('click', () => {
          const acc = btn.closest('.top-mobile-accordion');
          const willOpen = !acc.classList.contains('is-open');
          acc.classList.toggle('is-open', willOpen);
          btn.setAttribute('aria-expanded', String(willOpen));
        });
      });
      drawer.querySelectorAll('button[data-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const page = btn.dataset.page;
          this.closeTopMobileDrawer();
          if (page && typeof root.go === 'function') root.go(page);
        });
      });
    }

    ensureTopNavigationItems(forceRender = false) {
      const layout = document.body.dataset.navigationLayout;
      const existingControls = document.getElementById('topNavigationControls');
      const existingMenu = document.getElementById('topNavigationMenu');

      if (layout !== 'top') {
        existingControls?.remove();
        existingMenu?.remove();
        document.getElementById('topNavQuickBar')?.remove();
        document.getElementById('topNavMobileDrawer')?.remove();
        document.getElementById('topNavMobileToggle')?.remove();
        this.topQuickBarEl = null;
        document.body.classList?.remove?.('has-top-mobile-drawer', 'has-top-mega-open', 'has-top-quick-open', 'top-nav-quick-collapsed');
        return;
      }

      const sidebar = document.querySelector('.sidebar');
      if (!sidebar) return;

      document.body.classList?.toggle?.('has-top-quick-open', Boolean(this.isTopQuickOpen));
      document.body.classList?.toggle?.('top-nav-quick-collapsed', !this.isTopQuickOpen);

      let controls = document.getElementById('topNavigationControls');
      let menu = document.getElementById('topNavigationMenu');

      if (!menu) {
        menu = document.createElement('nav');
        menu.id = 'topNavigationMenu';
        menu.className = 'top-navigation-menu';
        menu.setAttribute('aria-label', root.appLanguage === 'en-US' ? 'Main navigation' : 'Navegação principal');
      }

      if (!controls) {
        controls = document.createElement('div');
        controls.id = 'topNavigationControls';
        controls.className = 'top-navigation-controls';
        controls.innerHTML = `
          <button class="top-navigation-scroll" id="topNavigationPrevious" type="button" aria-label="Ver atalhos anteriores" title="Ver atalhos anteriores" onclick="scrollTopNavigation(-1)">‹</button>
          <button class="top-navigation-scroll" id="topNavigationNext" type="button" aria-label="Ver próximos atalhos" title="Ver próximos atalhos" onclick="scrollTopNavigation(1)">›</button>
        `;
      }

      if (!controls.contains(menu)) {
        controls.insertBefore(menu, controls.querySelector('#topNavigationNext'));
      }

      // Mobile drawer trigger inside top bar
      let mobileToggle = document.getElementById('topNavMobileToggle');
      if (!mobileToggle) {
        mobileToggle = document.createElement('button');
        mobileToggle.id = 'topNavMobileToggle';
        mobileToggle.type = 'button';
        mobileToggle.className = 'top-nav-mobile-toggle';
        mobileToggle.setAttribute('aria-label', root.appLanguage === 'en-US' ? 'Open menu' : 'Abrir menu');
        mobileToggle.setAttribute('aria-expanded', 'false');
        mobileToggle.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>`;
        mobileToggle.addEventListener('click', () => {
          const drawer = document.getElementById('topNavMobileDrawer');
          if (!drawer) return;
          const willOpen = !drawer.classList.contains('open');
          this.closeFlyout(true);
          drawer.classList.toggle('open', willOpen);
          document.body.classList?.toggle?.('has-top-mobile-drawer', willOpen);
          mobileToggle.setAttribute('aria-expanded', String(willOpen));
        });
      }

      const actions = sidebar.querySelector('.top-actions') || document.querySelector('.top-actions');
      if (actions && !sidebar.contains(actions)) {
        sidebar.appendChild(actions);
      }

      if (actions) {
        sidebar.insertBefore(controls, actions);
        sidebar.insertBefore(mobileToggle, actions);
      } else {
        sidebar.appendChild(controls);
        sidebar.appendChild(mobileToggle);
      }

      const tree = (this.model && typeof this.model.getNavigationTree === 'function')
        ? this.model.getNavigationTree(null, { includeAllInCategories: true })
        : this.getTree();
      const activePage = this.activePageId || 'today';
      const isPro = typeof root.isProfessional === 'function' ? root.isProfessional() : false;
      const proPages = root.professionalPages || new Set();
      const isEn = root.appLanguage === 'en-US';

      const topGroupMap = new Map();

      if (tree) {
        let menuHtml = '';

        // Ensure dailyupdate is prominently available in quickAccess if not present
        if (tree.quickAccess && !tree.quickAccess.some(it => it.page === 'dailyupdate')) {
          const dailyMod = this.model?.modules?.find(m => m.id === 'dailyupdate');
          if (dailyMod) {
            tree.quickAccess.unshift({
              ...dailyMod,
              currentLabel: isEn ? (dailyMod.labelEn || dailyMod.label) : dailyMod.label,
              currentDesc: isEn ? (dailyMod.descEn || dailyMod.desc) : dailyMod.desc,
              isQuickAccess: true
            });
          }
        }

        // A. QUICK ACCESS TOGGLE BUTTON + B. MAIN CATEGORIES (Row 1 — sempre fixa e estável)
        const hasQuickAccess = Boolean(tree.quickAccess && tree.quickAccess.length > 0);
        if (hasQuickAccess) {
          const toggleLabel = this.isTopQuickOpen
            ? (isEn ? 'Collapse quick access' : 'Recolher acesso rápido')
            : (isEn ? 'Expand quick access' : 'Expandir acesso rápido');
          menuHtml += `
            <button type="button" id="topNavQuickToggle" class="top-nav-quick-toggle ${this.isTopQuickOpen ? 'is-open' : ''}" aria-expanded="${Boolean(this.isTopQuickOpen)}" aria-controls="topNavQuickBar" title="${toggleLabel}" aria-label="${toggleLabel}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9 12 2"/></svg>
              <span>${isEn ? 'Quick Access' : 'Acesso Rápido'}</span>
              <svg class="top-quick-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            <div class="top-nav-divider" aria-hidden="true"></div>`;
        }

        // B. MAIN CATEGORIES (SHARED THEMED MEGA-MENU TRIGGERS)
        // 'daily' (Mentalidade) e 'mindset' ficam exclusivamente em Acesso Rápido (igual ao Menu Lateral)
        menuHtml += `<div class="top-nav-categories-group">`;
        tree.categories.forEach((cat) => {
          if (cat.id === 'resources' || cat.id === 'mindset' || cat.id === 'daily') return;
          if (!cat.items || cat.items.length === 0) return;
          const isChildActive = cat.items.some(it => it.page === activePage);
          if (cat.items.length === 1) {
            const single = cat.items[0];
            const isLocked = proPages.has(single.page) && !isPro;
            menuHtml += `
            <button type="button" class="top-nav-cat-trigger top-nav-cat-direct ${isChildActive ? 'active parent-active' : ''} ${isLocked ? 'plan-locked' : ''}" data-page="${single.page}" onclick="go('${single.page}')">
              <span class="cat-ico">${cat.icon}</span>
              <span>${cat.currentLabel || cat.label}</span>
            </button>
          `;
            return;
          }

          // Normalize groupDef to the EXACT shape expected by openFlyout()
          const catLabel = cat.currentLabel || cat.label;
          topGroupMap.set(cat.id, {
            id: cat.id,
            label: catLabel,
            header: cat.header || catLabel.toUpperCase(),
            icon: cat.icon,
            items: cat.items.map((item) => ({
              id: item.id || item.page,
              page: item.page,
              title: item.currentLabel || item.title || item.label,
              desc: item.currentDesc || item.desc || '',
              icon: item.icon
            }))
          });

          const isOpenNow = this.activeFlyoutMode === 'top' && this.activeFlyoutGroup === cat.id;
          menuHtml += `
            <div class="top-nav-cat-dropdown" data-cat-id="${cat.id}">
              <button type="button" class="top-nav-cat-trigger ${isChildActive ? 'parent-active' : ''} ${isOpenNow ? 'flyout-open' : ''}" data-cat-trigger="${cat.id}" aria-haspopup="menu" aria-expanded="${isOpenNow}">
                <span class="cat-ico">${cat.icon}</span>
                <span>${catLabel}</span>
                <span class="cat-arrow" aria-hidden="true">▾</span>
              </button>
            </div>
          `;
        });
        menuHtml += `</div>`;

        menu.innerHTML = menuHtml;

        // Render Linha 2 — Quick Access Bar independente (fora do header principal para zero salto/sobreposição)
        let quickBar = document.getElementById('topNavQuickBar');
        if (hasQuickAccess) {
          if (!quickBar) {
            quickBar = document.createElement('div');
            quickBar.id = 'topNavQuickBar';
            quickBar.className = 'top-nav-quick-bar';
            quickBar.setAttribute('role', 'region');
            quickBar.setAttribute('aria-label', isEn ? 'Quick access shortcuts' : 'Atalhos de acesso rápido');
          }
          if (quickBar.parentElement !== document.body) {
            document.body.appendChild(quickBar);
          }
          this.topQuickBarEl = quickBar;
          quickBar.classList.toggle('is-open', Boolean(this.isTopQuickOpen));
          quickBar.setAttribute('aria-hidden', String(!this.isTopQuickOpen));
          quickBar.innerHTML = `<div class="top-nav-quick-inner"><div class="top-nav-quick-group">${tree.quickAccess.map((item) => {
            const isLocked = proPages.has(item.page) && !isPro;
            const activeClass = item.page === activePage ? ' active' : '';
            const lockClass = isLocked ? ' plan-locked' : '';
            return `
              <button type="button" class="top-nav-quick-pill${activeClass}${lockClass}" data-page="${item.page}" aria-label="${item.currentLabel}">
                <span class="top-pill-ico">${item.icon}</span>
                <span class="top-pill-text">${item.currentLabel}</span>
              </button>
            `;
          }).join('')}</div></div>`;
          quickBar.querySelectorAll('.top-nav-quick-pill').forEach((pill) => {
            pill.addEventListener('click', () => {
              const page = pill.dataset.page;
              this.setTopQuickBarOpen(false, false);
              if (page && typeof root.go === 'function') root.go(page);
            });
          });
          if (this.isTopQuickOpen) {
            this.positionTopQuickBar();
          }
        } else {
          quickBar?.remove();
          this.topQuickBarEl = null;
        }

        const quickToggleBtn = menu.querySelector('#topNavQuickToggle');
        if (quickToggleBtn) {
          quickToggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const willOpen = !this.isTopQuickOpen;
            if (willOpen) {
              // Nunca permitir mega-menu e Acesso Rápido abertos simultaneamente
              this.closeFlyout(true);
            }
            this.setTopQuickBarOpen(willOpen, true);
          });
        }

        // Bind shared mega-menu hover, click, touch and keyboard interactions
        const touchOnly = this.isTouchDevice();
        menu.querySelectorAll('.top-nav-cat-trigger[data-cat-trigger]').forEach((btn) => {
          const catId = btn.getAttribute('data-cat-trigger');
          const groupDef = topGroupMap.get(catId);
          if (!groupDef) return;

          if (!touchOnly) {
            btn.addEventListener('mouseenter', () => {
              this.cancelClose();
              if (this.activeFlyoutGroup === catId && this.activeFlyoutMode === 'top' && this.flyoutEl?.classList.contains('active')) {
                return;
              }
              this.openFlyout(groupDef, btn, false, 'top');
            });
            btn.addEventListener('mouseleave', () => {
              if (!this.isFlyoutPinned) {
                this.scheduleClose(240);
              }
            });
          }

          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isSameOpen = this.activeFlyoutGroup === catId && this.activeFlyoutMode === 'top' && this.flyoutEl?.classList.contains('active');
            if (isSameOpen && (this.isFlyoutPinned || touchOnly)) {
              this.closeFlyout(true);
            } else {
              this.openFlyout(groupDef, btn, true, 'top');
            }
          });

          btn.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              this.openFlyout(groupDef, btn, true, 'top');
              const firstCard = this.flyoutEl?.querySelector('.flyout-card-btn');
              if (firstCard) firstCard.focus();
            }
          });
        });

        // Build synchronized mobile accordion drawer
        this.ensureTopMobileDrawer(tree, activePage, isPro, proPages);
      } else {
        // Fallback for static render
        const pages = this.getTopNavPages();
        menu.innerHTML = pages.map((item) => {
          const isLocked = proPages.has(item.page) && !isPro;
          const activeClass = item.page === activePage ? ' active' : '';
          const lockClass = isLocked ? ' plan-locked' : '';
          return `<button type="button" class="${activeClass}${lockClass}" data-page="${item.page}" data-menu-label="${item.label}" aria-label="${item.label}" onclick="go('${item.page}')">${item.icon}<span>${item.label}</span></button>`;
        }).join('');
      }

      menu.onscroll = root.updateTopNavigationScrollState;
      if (typeof root.updateTopNavigationScrollState === 'function') {
        root.updateTopNavigationScrollState();
      }
      if (typeof root.applySubscriptionAccess === 'function') {
        root.applySubscriptionAccess();
      }
    }

    getTopNavPages() {
      const tree = this.getTree();
      if (tree) {
        const list = [];
        if (tree.quickAccess) {
          tree.quickAccess.forEach(it => {
            list.push({ page: it.page, label: it.currentLabel, icon: it.icon });
          });
        }
        tree.categories.forEach(cat => {
          cat.items.forEach(it => {
            list.push({ page: it.page, label: it.currentLabel, icon: it.icon });
          });
        });
        return list;
      }
      return [];
    }

    observeLayoutChanges() {
      const self = this;
      const observer = new MutationObserver(() => {
        const layout = document.body.dataset.navigationLayout || 'sidebar';
        self.closeFlyout(true);
        self.hideTooltip();
        if (self.model && typeof self.model.setStyle === 'function') {
          self.model.setStyle(layout);
        }
        if (typeof root.placeMarketFocusGuard === 'function') {
          root.placeMarketFocusGuard();
        }
        if (layout === 'top') {
          self.ensureTopNavigationItems(true);
        } else {
          document.getElementById('topNavigationControls')?.remove();
          document.getElementById('topNavigationMenu')?.remove();
          document.getElementById('topNavQuickBar')?.remove();
          document.getElementById('topNavMobileDrawer')?.remove();
          document.getElementById('topNavMobileToggle')?.remove();
          this.topQuickBarEl = null;
          document.body.classList?.remove?.('has-top-mobile-drawer', 'has-top-mega-open', 'has-top-quick-open', 'top-nav-quick-collapsed');
          if (layout === 'tiles') {
            self.renderNavigationHub();
          }
        }
      });
      observer.observe(document.body, { attributes: true, attributeFilter: ['data-navigation-layout'] });
    }

    /**
     * MENU EM BLOCOS (TILES HUB)
     * Single viewport 3x6 unified grid (18 cards) with zero vertical scroll
     */
    renderNavigationHub() {
      let hub = document.getElementById('navigationHub');
      if (!hub) {
        hub = document.createElement('section');
        hub.id = 'navigationHub';
        hub.className = 'navigation-hub';
        document.body.appendChild(hub);
      }

      const isEn = root.appLanguage === 'en-US';
      const isPro = typeof root.isProfessional === 'function' ? root.isProfessional() : false;
      const proPages = root.professionalPages || new Set();
      const activePage = (typeof document !== 'undefined' && document.querySelector('.page.active')?.id) || 'today';

      const tiles = [
        // Linha 1: Operação e Dia a Dia
        {
          id: 'today',
          title: isEn ? 'Dashboard' : 'Dashboard',
          desc: isEn ? 'Your starting point<br>and daily focus.' : 'Seu ponto de partida<br>e foco do dia.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`
        },
        {
          id: 'dailyupdate',
          title: isEn ? 'Daily Update' : 'Atualização Diária',
          desc: isEn ? 'Daily close routine,<br>balances & positions.' : 'Fechamento diário,<br>saldos e posições.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2.5"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-4"/></svg>`
        },
        {
          id: 'newtrade',
          title: isEn ? 'New Trade' : 'Novo Trade',
          desc: isEn ? 'Plan a new operation<br>with edge setup.' : 'Planeje uma nova<br>operação com setup.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><line x1="12" y1="7.5" x2="12" y2="16.5"/><line x1="7.5" y1="12" x2="16.5" y2="12"/></svg>`
        },
        {
          id: 'journal',
          title: isEn ? 'Trader Journal' : 'Diário de Trader',
          desc: isEn ? 'Record and evaluate<br>your decisions.' : 'Registre e avalie seu<br>processo decisório.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17.5" rx="2.5"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="16" x2="13" y2="16"/><line x1="15" y1="2" x2="15" y2="4.5"/><line x1="9" y1="2" x2="9" y2="4.5"/></svg>`
        },
        {
          id: 'watchlist',
          title: 'Watchlist',
          desc: isEn ? 'Smart opportunity<br>pool.' : 'Pool inteligente de<br>oportunidades.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21.5l-7-5.5-7 5.5V4.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`
        },
        {
          id: 'charts',
          title: isEn ? 'Charts' : 'Gráficos',
          desc: isEn ? 'Ticker analysis central<br>with guardrails.' : 'Central de análise do<br>ticker com guardrails.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="3" y1="21" x2="21" y2="21"/></svg>`
        },

        // Linha 2: Análise de Mercado & Dados Patrimoniais
        {
          id: 'marketcentral',
          title: isEn ? 'Market Analysis' : 'Análise de Mercado',
          desc: isEn ? 'Relative strength, cycle<br>& intelligence.' : 'Força relativa, ciclo de<br>mercado e inteligência.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><line x1="21" y1="21" x2="15.5" y2="15.5"/></svg>`
        },
        {
          id: 'opportunityradar',
          title: isEn ? 'Opportunity Radar' : 'Radar de Oportunidades',
          desc: isEn ? 'Assets ready for entry<br>on daily timeframe.' : 'Ativos prontos para<br>entrada no gráfico Diário.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5"/></svg>`
        },
        {
          id: 'relativestrength',
          title: isEn ? 'Relative Strength' : 'Força Relativa',
          desc: isEn ? 'Identify market<br>leading assets.' : 'Identifique os ativos<br>líderes do mercado.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>`
        },
        {
          id: 'marketcycle',
          title: isEn ? 'Market Cycle' : 'Ciclo de Mercado',
          desc: isEn ? 'Check regime and<br>permission signal.' : 'Verifique o regime e o<br>sinal de permissão.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.5 2v6h-6"/><path d="M21.34 15.57a9.5 9.5 0 1 1-.57-8.38l6.73-1.19"/></svg>`
        },
        {
          id: 'dashboard',
          title: isEn ? 'Wealth' : 'Patrimônio',
          desc: isEn ? 'Equity overview,<br>allocations & cash.' : 'Visão patrimonial,<br>alocações e aportes.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v5.5c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 10.5V16c0 1.66 3.58 3 8 3s8-1.34 8-3v-5.5"/></svg>`
        },
        {
          id: 'fundamentals',
          title: isEn ? 'Fundamentals' : 'Análise Fundamentalista',
          desc: isEn ? 'Fundamentals and<br>quality of assets.' : 'Fundamentos e a<br>qualidade dos ativos.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" y1="20" x2="6" y2="16"/><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="3" y1="21" x2="21" y2="21"/></svg>`
        },

        // Linha 3: Operação, Treinamento & Evolução
        {
          id: 'markettreemap',
          title: isEn ? 'Sectors' : 'Setores',
          desc: isEn ? 'Sector performance<br>across B3 market.' : 'Desempenho setorial de<br>todo o mercado da B3.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg>`
        },
        {
          id: 'positions',
          title: isEn ? 'Daily Operation' : 'Operação Diária',
          desc: isEn ? 'Routine, planning and<br>session execution.' : 'Rotina, planejamento e<br>execução do pregão.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
        },
        {
          id: 'dailyroutine',
          title: isEn ? 'Daily Routine' : 'Rotina Diária',
          desc: isEn ? 'Your ritual before<br>the opportunity.' : 'Seu ritual antes<br>da oportunidade.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2.5"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-4"/></svg>`
        },
        {
          id: 'habits',
          title: isEn ? 'Habits' : 'Hábitos',
          desc: isEn ? 'Build the routine of a<br>professional trader.' : 'Construa a rotina de<br>um trader profissional.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`
        },
        {
          id: 'tradertraining',
          title: isEn ? 'Training' : 'Treinamento',
          desc: isEn ? 'Studies, rules and<br>playbook content.' : 'Estudos, regras e<br>conteúdos operacionais.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5"/></svg>`
        },
        {
          id: 'conquests',
          title: isEn ? 'Conquests' : 'Conquistas',
          desc: isEn ? 'Evolution, milestones<br>& rewards.' : 'Evolução, marcos e<br>recompensas do trader.',
          icon: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2"/><path d="M18 9h2a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2h-2"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.45 1-1 1H8v4h8v-4h-1c-.55 0-1-.45-1-1v-2.34"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/></svg>`
        }
      ];

      const cardsHtml = tiles.map((item, index) => {
        const isLocked = proPages.has(item.id) && !isPro;
        const isActive = (item.id === activePage) || (activePage === 'today' && index === 0);
        return `
          <button class="nav-hub-tile-card ${isActive ? 'active' : ''} ${isLocked ? 'plan-locked' : ''}" type="button" onclick="go('${item.id}')" data-nav-id="${item.id}" aria-label="${item.title}">
            <span class="nav-hub-tile-icon">${item.icon}</span>
            <b class="nav-hub-tile-title">${item.title}</b>
            <small class="nav-hub-tile-desc">${item.desc}</small>
            ${isLocked ? '<span class="flyout-badge-pro">PRO</span>' : ''}
          </button>
        `;
      }).join('');

      hub.innerHTML = `
        <div class="navigation-hub-inner">
          <header class="nav-hub-header">
            <div class="nav-hub-brand-col">
              <div class="nav-hub-brand-row">
                <svg width="42" height="42" viewBox="0 0 64 64" fill="none" class="nav-hub-brand-logo-svg" aria-hidden="true">
                  <path d="M32 8L52 17V34C52 45 43.5 53.5 32 57C20.5 53.5 12 45 12 34V17L32 8Z" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"/>
                  <path d="M22 43V21L42 43V21" stroke="currentColor" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M22 39L31 31L36 35L45 25" stroke="currentColor" stroke-opacity="0.65" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <div class="nav-hub-brand-text">
                  <strong>NINJA SWING TRADE</strong>
                  <small>PROFESSIONAL SWING TRADING PLATFORM</small>
                </div>
              </div>
              <div class="nav-hub-dove-watermark" aria-hidden="true"></div>
            </div>

            <div class="nav-hub-title-col">
              <div class="nav-hub-eyebrow">— ${isEn ? 'NAVIGATION' : 'NAVEGAÇÃO'} —</div>
              <h1 class="nav-hub-heading">${isEn ? 'Where do you want to go <em class="nav-hub-highlight">today?</em>' : 'Para onde você quer ir <em class="nav-hub-highlight">hoje?</em>'}</h1>
              <p class="nav-hub-subheading">${isEn ? 'Discipline today. Freedom tomorrow.' : 'Disciplina hoje. Liberdade amanhã.'}</p>
            </div>

            <aside class="nav-hub-quote-card">
              <blockquote class="nav-hub-quote-text">“${isEn ? 'Consistency is the true advantage.' : 'Consistência é a verdadeira vantagem.'}”</blockquote>
              <cite class="nav-hub-quote-author">— NINJA SWING TRADE</cite>
            </aside>
          </header>

          <button type="button" class="nav-hub-viewport-close" onclick="closeNavigationHub()" aria-label="Fechar navegação" title="Fechar menu">✕</button>

          <div class="nav-hub-unified-grid">
            ${cardsHtml}
          </div>
        </div>
      `;

      // Click outside listener
      if (!hub.__hasBackdropHandler) {
        hub.__hasBackdropHandler = true;
        hub.addEventListener('click', (e) => {
          if (e.target === hub) {
            if (typeof root.closeNavigationHub === 'function') {
              root.closeNavigationHub();
            } else {
              hub.classList.remove('open');
            }
          }
        });
      }

      hub.classList.add('open');
    }

    /**
     * CONFIGURAÇÕES DE NAVEGAÇÃO EM #settings
     */
    setupNavigationLayoutSettings() {
      const grid = document.querySelector('#settings .settings-grid');
      if (!grid) return;
      document.getElementById('navigationLayoutSettings')?.remove();

      const card = document.createElement('section');
      card.id = 'navigationLayoutSettings';
      card.className = 'card nav-settings-card';

      const tree = this.getTree();
      const currentStyle = (this.model ? this.model.state.style : document.body.dataset.navigationLayout) || 'sidebar';
      const currentPreset = this.model ? this.model.state.preset : 'fast';
      const isEn = root.appLanguage === 'en-US';

      // Style options
      const styles = [
        { id: 'sidebar', icon: '▤', title: isEn ? 'Side menu' : 'Menu lateral', desc: isEn ? 'Traditional navigation always visible on the left.' : 'A navegação tradicional sempre visível à esquerda.' },
        { id: 'top', icon: '▬', title: isEn ? 'Top menu' : 'Menu superior', desc: isEn ? 'Horizontal bar with quick access and category dropdowns.' : 'Atalhos horizontais com acesso rápido e menus suspensos por categoria.' },
        { id: 'tiles', icon: '▦', title: isEn ? 'Tile menu' : 'Menu em blocos', desc: isEn ? 'Categorized single-screen panel organized by modules.' : 'Painel visual em tela única organizado por categorias e blocos.' }
      ];

      const styleButtons = styles.map((s) => `
        <button type="button" class="navigation-layout-option ${currentStyle === s.id ? 'active' : ''}" onclick="window.SidebarNavigation.setStyle('${s.id}')">
          <i>${s.icon}</i>
          <b>${s.title}</b>
          <span>${s.desc}</span>
        </button>
      `).join('');

      // Presets options
      const presets = [
        { id: 'fast', label: '⚡ Fast', desc: isEn ? 'Instant access to most frequent tools; streamlined categories.' : 'Acesso ultrarrápido às ferramentas mais frequentes (Desktop, Novo Trade, Diário, Watchlist, Gráficos).' },
        { id: 'trader_focus', label: '🎯 Trader Focus', desc: isEn ? 'Execution-first organization focusing on Trading, Risk, and Market.' : 'Organização estritamente orientada à execução do pregão, enfatizando Operação, Risco e Mercado.' },
        { id: 'full', label: '🏛️ Professional / Full', desc: isEn ? 'Comprehensive view of all software dimensions and pillars.' : 'Visão integral de todas as dimensões da plataforma: Operação, Treinamento, Mercado, Simuladores e Risco.' }
      ];

      const presetButtons = presets.map((p) => `
        <button type="button" class="nav-preset-btn ${currentPreset === p.id ? 'active' : ''}" onclick="window.SidebarNavigation.applyPreset('${p.id}')">
          <b>${p.label}</b>
          <small>${p.desc}</small>
        </button>
      `).join('');

      card.innerHTML = `
        <div class="card-head">
          <div>
            <h3>${isEn ? 'Navigation Architecture' : 'Arquitetura de Navegação'}</h3>
            <span>${isEn ? 'Choose presentation format and navigation organization preset.' : 'Escolha como navegar pela plataforma e selecione a predefinição ideal para o seu dia a dia.'}</span>
          </div>
        </div>

        <div class="nav-settings-block">
          <label class="nav-settings-label">${isEn ? '1. Menu - Presentation Style' : '1. Menu - Formato de Exibição'}</label>
          <div class="navigation-layout-options">${styleButtons}</div>
        </div>

        <div class="nav-settings-block">
          <label class="nav-settings-label">${isEn ? '2. Menu - Organization Preset' : '2. Menu - Predefinição de Organização'}</label>
          <p class="nav-settings-hint">${isEn ? 'Presets determine grouping and Quick Access without hiding any software capability. 100% of modules remain accessible.' : 'As predefinições organizam o agrupamento das categorias e do Acesso Rápido de forma automática. 100% dos módulos continuam disponíveis.'}</p>
          <div class="nav-presets-row">${presetButtons}</div>
        </div>
      `;

      grid.prepend(card);
      if (typeof root.decorateSettingsExperience === 'function') {
        root.decorateSettingsExperience();
      }
    }

    setStyle(style) {
      if (typeof root.applyNavigationLayout === 'function') {
        root.applyNavigationLayout(style);
      } else {
        document.body.dataset.navigationLayout = style;
        if (this.model) this.model.setStyle(style);
        this.refresh();
      }
    }

    applyPreset(presetKey) {
      if (this.model && typeof this.model.applyPreset === 'function') {
        this.model.applyPreset(presetKey);
        this.refresh();
        const p = this.model.presets[presetKey];
        const name = p ? p.label : presetKey;
        if (typeof root.showToast === 'function') {
          root.showToast(`Predefinição ${name} aplicada. Todos os módulos preservados.`);
        }
      }
    }

    hookUnifiedComponents() {
      const self = this;
      
      // Override openNavigationHub
      root.openNavigationHub = function() {
        self.renderNavigationHub();
      };

      // Override setupNavigationLayoutSettings
      root.setupNavigationLayoutSettings = function() {
        self.setupNavigationLayoutSettings();
      };
    }
  }

  // Export & auto-init
  root.SidebarNavigation = new SidebarNavigation();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => root.SidebarNavigation.init());
  } else {
    root.SidebarNavigation.init();
  }

})(typeof window !== 'undefined' ? window : globalThis);
