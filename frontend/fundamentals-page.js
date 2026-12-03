(function () {
  const copy = (pt, en) => window.appLanguage === 'en-US' ? en : pt;
  const localized = (value) => window.appLanguage === 'en-US' && typeof window.translateString === 'function' ? window.translateString(value, 'en-US') : value;
  const locale = () => window.appLanguage === 'en-US' ? 'en-US' : 'pt-BR';
  const fmt = (value) => value == null ? 'N/D' : new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(value);
  const pct = (value) => value == null ? 'N/D' : `${fmt(value * 100)}%`;
  const money = (value) => value == null ? 'N/D' : new Intl.NumberFormat(locale(), { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).format(value);
  const text = (value) => String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const normalizeTicker = (value) => String(value || '').toUpperCase().replace(/[^A-Z0-9.]/g, '').slice(0, 12);
  const marketApi = window.MARKET_DATA_API_URL || 'http://localhost:8787/api';
  let tickerSuggestions = [];
  let tickerSuggestionsLoading = null;

  const ICONS = {
    search: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="9" r="6"/><path d="m14 14 4 4"/></svg>',
    score: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="9.5" r="5.5" fill="#16935a" fill-opacity="0.16" stroke="#136f44" stroke-width="2"/><path d="M8.5 14 7 22l5-2.6L17 22l-1.5-8" stroke="#136f44" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    audit: '<svg viewBox="0 0 24 24" fill="none"><path d="m12 3 9 4.8-9 4.8-9-4.8L12 3Z" fill="#16935a" fill-opacity="0.18" stroke="#136f44" stroke-width="2" stroke-linejoin="round"/><path d="m3 12.5 9 4.8 9-4.8M3 17l9 4.5 9-4.5" stroke="#136f44" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    raiox: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="16" rx="3" fill="#16935a" fill-opacity="0.13" stroke="#136f44" stroke-width="2"/><path d="M7 14l3-3 3 2.5 4-5" stroke="#136f44" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5" fill="#16935a" fill-opacity="0.13" stroke="#136f44" stroke-width="2"/><path d="M3 9.5h18M8 3v3M16 3v3" stroke="#136f44" stroke-width="2" stroke-linecap="round"/></svg>',
    highlights: '<svg viewBox="0 0 24 24" fill="none"><polygon points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5" fill="#d99a26" fill-opacity="0.2" stroke="#a66f0c" stroke-width="1.9" stroke-linejoin="round"/></svg>',
    takeaway: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="#16935a" fill-opacity="0.14" stroke="#136f44" stroke-width="2"/><path d="m9 12 2 2 4-4" stroke="#136f44" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    profit: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16h14M5 13V9M10 13V6M15 13V4"/></svg>',
    consistency: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7.5"/><path d="m7 10.2 2 2 4.2-4.4"/></svg>',
    growth: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14.5 8 9.5l3 3 6-6.5"/><path d="M13 6h4v4"/></svg>',
    debt: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 18s6-3 6-8V4.5L10 2 4 4.5V10c0 5 6 8 6 8Z"/></svg>',
    valuation: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7.5"/><path d="M10 6v8M7.5 8.5c0-1 1.1-1.5 2.5-1.5s2.5.6 2.5 1.5-1 1.4-2.5 1.5-2.5.6-2.5 1.5 1.1 1.5 2.5 1.5 2.5-.6 2.5-1.5"/></svg>',
    dividends: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="8.5" cy="6" rx="5.5" ry="2.4"/><path d="M3 6v4c0 1.3 2.5 2.4 5.5 2.4S14 11.3 14 10V6"/><path d="M3 10v4c0 1.3 2.5 2.4 5.5 2.4"/><circle cx="14.5" cy="14" r="3.2"/></svg>'
  };

  function getDimensionIcon(name) {
    const n = String(name || '').toLowerCase();
    if (n.includes('rentab') || n.includes('profit')) return ICONS.profit;
    if (n.includes('consist')) return ICONS.consistency;
    if (n.includes('cresc') || n.includes('growth')) return ICONS.growth;
    if (n.includes('endivid') || n.includes('debt') || n.includes('solv')) return ICONS.debt;
    if (n.includes('valuat')) return ICONS.valuation;
    return ICONS.dividends;
  }

  const QUICK_PICKS_B3 = ['WEGE3', 'PETR4', 'ITUB4', 'PRIO3', 'VALE3', 'CEAB3'];
  const QUICK_PICKS_BDR = ['NVDC34', 'AMZO34', 'AAPL34', 'MSFT34', 'ROXO34', 'MELI34'];

  const BDR_SUGGESTIONS = [
    { ticker: 'ROXO34', name: 'Nu Holdings (Nubank)' },
    { ticker: 'MELI34', name: 'MercadoLibre' },
    { ticker: 'M1TA34', name: 'Meta Platforms (Facebook)' },
    { ticker: 'NVDC34', name: 'NVIDIA' },
    { ticker: 'TSLA34', name: 'Tesla' },
    { ticker: 'ITLC34', name: 'Intel' },
    { ticker: 'AMZO34', name: 'Amazon' },
    { ticker: 'GOGL34', name: 'Alphabet (Google)' },
    { ticker: 'MSFT34', name: 'Microsoft' },
    { ticker: 'M2ST34', name: 'MicroStrategy' },
    { ticker: 'SPCX34', name: 'SpaceX / Destiny Tech100' },
    { ticker: 'TSMC34', name: 'TSMC' },
    { ticker: 'P2LT34', name: 'Palantir' },
    { ticker: 'ORCL34', name: 'Oracle' },
    { ticker: 'MUTC34', name: 'Micron Technology' },
    { ticker: 'AAPL34', name: 'Apple' },
    { ticker: 'NFLX34', name: 'Netflix' },
    { ticker: 'BABA34', name: 'Alibaba' },
    { ticker: 'LILY34', name: 'Eli Lilly' },
    { ticker: 'A1MD34', name: 'AMD' },
    { ticker: 'JPMC34', name: 'JPMorgan Chase' },
    { ticker: 'AVGO34', name: 'Broadcom' },
    { ticker: 'BOAC34', name: 'Bank of America' },
    { ticker: 'C2OI34', name: 'Coinbase' },
    { ticker: 'COCA34', name: 'Coca-Cola' },
    { ticker: 'BERK34', name: 'Berkshire Hathaway' },
    { ticker: 'BKNG34', name: 'Booking Holdings' },
    { ticker: 'S2GM34', name: 'Sigma Lithium' },
    { ticker: 'NIKE34', name: 'Nike' },
    { ticker: 'WALM34', name: 'Walmart' },
    { ticker: 'JNJB34', name: 'Johnson & Johnson' },
    { ticker: 'DISB34', name: 'Walt Disney' },
    { ticker: 'PAGS34', name: 'PagSeguro' },
    { ticker: 'CHVX34', name: 'Chevron' }
  ];

  async function loadTickerSuggestions() {
    if (tickerSuggestions.length) return tickerSuggestions;
    if (!tickerSuggestionsLoading) {
      tickerSuggestionsLoading = Promise.allSettled([
        fetch(`${marketApi}/relative-strength?limit=100`).then((r) => r.ok ? r.json() : null),
        fetch(`${marketApi}/relative-strength?assetClass=bdr&limit=50`).then((r) => r.ok ? r.json() : null)
      ]).then(([stocksRes, bdrsRes]) => {
        const set = new Map();
        for (const item of BDR_SUGGESTIONS) {
          set.set(item.ticker, { ticker: item.ticker, name: item.name });
        }
        const stockItems = stocksRes.status === 'fulfilled' && stocksRes.value?.items ? stocksRes.value.items : [];
        const bdrItems = bdrsRes.status === 'fulfilled' && bdrsRes.value?.items ? bdrsRes.value.items : [];
        for (const item of [...stockItems, ...bdrItems]) {
          const t = normalizeTicker(item.symbol);
          if (t && !set.has(t)) {
            set.set(t, { ticker: t, name: item.name || item.symbol, score: item.score });
          }
        }
        tickerSuggestions = [...set.values()];
        return tickerSuggestions;
      }).catch(() => {
        tickerSuggestions = BDR_SUGGESTIONS.map((i) => ({ ...i }));
        return tickerSuggestions;
      });
    }
    return tickerSuggestionsLoading;
  }

  function setupTickerCombo(root) {
    const input = root.querySelector('#fundTicker');
    if (!input) return;
    input.autocomplete = 'off';
    input.autocapitalize = 'characters';
    const form = input.closest('#fundSearch');
    const field = input.closest('.ticker-combo-field') || form;
    const toggle = document.createElement('button');
    const menu = document.createElement('div');
    toggle.type = 'button';
    toggle.className = 'ticker-combo-toggle';
    toggle.setAttribute('aria-label', copy('Mostrar ativos acompanhados', 'Show tracked assets'));
    toggle.textContent = '⌄';
    menu.className = 'ticker-combo-menu';
    menu.hidden = true;
    field?.append(toggle, menu);
    const paint = (filter = '', all = false) => {
      const term = all ? '' : normalizeTicker(filter);
      const items = tickerSuggestions.filter((item) => !term || item.ticker.includes(term) || item.name.toUpperCase().includes(term));
      menu.replaceChildren(...items.map((item) => {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'ticker-combo-option';
        option.innerHTML = `<b>${text(item.ticker)}</b><span>${text(item.name)}</span>`;
        option.addEventListener('mousedown', (event) => event.preventDefault());
        option.addEventListener('click', () => {
          input.value = item.ticker;
          menu.hidden = true;
          input.dataset.comboSelection = 'true';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          analyzeTicker(item.ticker);
        });
        return option;
      }));
      if (!items.length) menu.textContent = copy('Nenhum ativo acompanhado encontrado.', 'No tracked assets found.');
    };
    const show = (all = false) => { paint(input.value, all); menu.hidden = false; };
    toggle.addEventListener('click', () => { if (menu.hidden) show(true); else menu.hidden = true; });
    input.addEventListener('focus', () => show(false));
    input.addEventListener('input', () => {
      if (input.dataset.comboSelection === 'true') { delete input.dataset.comboSelection; return; }
      show(false);
    });
    document.addEventListener('click', (event) => { if (!form?.contains(event.target)) menu.hidden = true; });
    loadTickerSuggestions().then(() => {
      if (!menu.hidden) paint(input.value);
    });
  }

  function renderEmptyState() {
    return `
      <section class="fund-empty-panel">
        <div class="fund-empty-hero">
          <div class="fund-empty-badge">${ICONS.score}</div>
          <h2>${copy('Consulte a saúde financeira antes de operar', 'Evaluate financial health before trading')}</h2>
          <p>${copy(
            'Pesquise qualquer ação da B3 ou BDR internacional para visualizar o Score Fundamentalista (0 a 10), cobertura real de dados, auditoria das 6 dimensões e Raio-X econômico completo.',
            'Search any B3 stock or international BDR to view the Fundamental Score (0–10), data coverage, 6-dimension audit and full economic X-Ray.'
          )}</p>
        </div>
        <div class="fund-quick-groups">
          <div class="fund-quick-group">
            <span class="fund-quick-label">${copy('Ações B3 em destaque', 'Featured B3 Stocks')}</span>
            <div class="fund-quick-chips">
              ${QUICK_PICKS_B3.map(t => `<button type="button" class="fund-quick-chip" data-fund-quick="${t}">${t}</button>`).join('')}
            </div>
          </div>
          <div class="fund-quick-group">
            <span class="fund-quick-label">${copy('BDRs Internacionais em destaque', 'Featured International BDRs')}</span>
            <div class="fund-quick-chips">
              ${QUICK_PICKS_BDR.map(t => `<button type="button" class="fund-quick-chip is-bdr" data-fund-quick="${t}">${t}</button>`).join('')}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function render(state) {
    const root = document.getElementById('fundamentalsRoot');
    if (!root) return;
    const analysis = state?.analysis;
    root.innerHTML = `
      <div class="fund-shell">
        <header class="fund-head">
          <div class="fund-head-copy">
            <div class="eyebrow">${copy('Análise de Mercado · Inteligência Fundamentalista', 'Market Analysis · Fundamental Intelligence')}</div>
            <h1>${copy('Análise Fundamentalista', 'Fundamental Analysis')}</h1>
            <p>${copy('Qualidade financeira auditável em 6 dimensões para reforçar o Edge do seu Trading Rubric — Ações B3 e BDRs Internacionais.', 'Auditable 6-dimension financial quality to strengthen your Trading Rubric edge — B3 Stocks & International BDRs.')}</p>
          </div>
          <form id="fundSearch" class="fund-search-bar">
            <div class="ticker-combo-field">
              <span class="fund-search-ico" aria-hidden="true">${ICONS.search}</span>
              <input id="fundTicker" value="${text(analysis?.ticker || state?.ticker)}" placeholder="PETR4, WEGE3, AAPL34, NVDC34..." aria-label="Ticker B3 ou BDR">
            </div>
            <button class="primary fund-search-btn" type="submit">${copy('Analisar', 'Analyze')}</button>
          </form>
        </header>

        ${state?.loading
          ? `<div class="fund-loading"><span class="fund-spinner" aria-hidden="true"></span><span>${copy('Consultando demonstrações contábeis e indicadores…', 'Loading financial statements & ratios…')}</span></div>`
          : state?.error
            ? `<div class="fund-error"><strong>${copy('Não foi possível concluir a consulta', 'Lookup unavailable')}</strong><p>${text(state.error)}</p></div>`
            : analysis
              ? overview(analysis)
              : renderEmptyState()
        }
      </div>
    `;
    root.querySelector('#fundSearch')?.addEventListener('submit', search);
    root.querySelector('#fundTicker')?.addEventListener('input', (event) => {
      event.currentTarget.value = normalizeTicker(event.currentTarget.value);
    });
    root.querySelectorAll('[data-fund-quick]').forEach((btn) => {
      btn.addEventListener('click', () => analyzeTicker(btn.dataset.fundQuick));
    });
    setupTickerCombo(root);
  }

  async function search(event) {
    event.preventDefault();
    const ticker = normalizeTicker(document.getElementById('fundTicker')?.value);
    if (!ticker) {
      render({ error: copy('Informe um ticker antes de analisar (ex: PETR4, AAPL34, NVDC34, CEAB3).', 'Enter a ticker before analyzing (e.g. PETR4, AAPL34, NVDC34, CEAB3).') });
      return;
    }
    await analyzeTicker(ticker);
  }

  async function analyzeTicker(ticker) {
    render({ loading: true, ticker });
    try {
      const response = await fetch(`${marketApi}/fundamentals?ticker=${encodeURIComponent(ticker)}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || copy('Não foi possível carregar os dados', 'Could not load the data'));
      render({ analysis: FundamentalScore.analyze(payload) });
    } catch (error) {
      render({ error: copy(`Não foi possível analisar ${ticker || 'o ticker'}. ${error.message}`, `Could not analyze ${ticker || 'the ticker'}. ${error.message}`) });
    }
  }

  window.openFundamentalsForTicker = async (value) => {
    const ticker = normalizeTicker(value);
    if (!ticker) return;
    if (!document.getElementById('fundamentalsRoot')) init();
    const goFn = typeof window.go === 'function' ? window.go : (typeof go === 'function' ? go : null);
    if (goFn) goFn('fundamentals');
    await analyzeTicker(ticker);
  };

  function getContextBadge(type, value) {
    if (value == null) return { label: copy('Indisponível', 'Unavailable'), status: 'unavailable' };
    const num = Number(value);
    switch (type) {
      case 'roe':
      case 'roic':
        return num >= 0.18
          ? { label: copy('Excelente', 'Excellent'), status: 'good' }
          : num >= 0.10
            ? { label: copy('Saudável', 'Healthy'), status: 'good' }
            : { label: copy('Baixo', 'Low'), status: 'warn' };
      case 'netMargin':
        return num >= 0.15
          ? { label: copy('Alta margem', 'High margin'), status: 'good' }
          : num >= 0.05
            ? { label: copy('Saudável', 'Healthy'), status: 'good' }
            : { label: copy('Comprimida', 'Compressed'), status: 'warn' };
      case 'ebitMargin':
        return num >= 0.15
          ? { label: copy('Forte', 'Strong'), status: 'good' }
          : num >= 0.08
            ? { label: copy('Regular', 'Fair'), status: 'neutral' }
            : { label: copy('Baixa', 'Low'), status: 'warn' };
      case 'earningsCagr':
        return num >= 0.12
          ? { label: copy('Expressivo', 'Expressive'), status: 'good' }
          : num >= 0.05
            ? { label: copy('Saudável', 'Healthy'), status: 'good' }
            : { label: copy('Modesto', 'Modest'), status: 'warn' };
      case 'debt':
        return num <= 0
          ? { label: copy('Caixa líquido', 'Net cash'), status: 'good' }
          : num <= 1.0
            ? { label: copy('Baixo', 'Low'), status: 'good' }
            : num <= 2.5
              ? { label: copy('Controlado', 'Controlled'), status: 'neutral' }
              : { label: copy('Elevado', 'High'), status: 'warn' };
      case 'pe':
        return num <= 0
          ? { label: copy('Prejuízo', 'Loss'), status: 'warn' }
          : num <= 8.0
            ? { label: copy('Atrativo', 'Attractive'), status: 'good' }
            : num <= 15.0
              ? { label: copy('Justo', 'Fair'), status: 'neutral' }
              : { label: copy('Expandido', 'Premium'), status: 'warn' };
      case 'pb':
        return num <= 1.0
          ? { label: copy('Abaixo VP', 'Below BV'), status: 'good' }
          : num <= 2.5
            ? { label: copy('Moderado', 'Moderate'), status: 'neutral' }
            : { label: copy('Prêmio alto', 'High premium'), status: 'warn' };
      case 'evEbitda':
        return num <= 6.0
          ? { label: copy('Atrativo', 'Attractive'), status: 'good' }
          : num <= 12.0
            ? { label: copy('Razoável', 'Reasonable'), status: 'neutral' }
            : { label: copy('Esticado', 'Stretched'), status: 'warn' };
      case 'dy':
        return num >= 0.06
          ? { label: copy('Excelente', 'Excellent'), status: 'good' }
          : num >= 0.03
            ? { label: copy('Sólido', 'Solid'), status: 'good' }
            : num > 0
              ? { label: copy('Moderado', 'Moderate'), status: 'neutral' }
              : { label: copy('Sem proventos', 'No dividends'), status: 'unavailable' };
      default:
        return { label: copy('Disponível', 'Available'), status: 'good' };
    }
  }

  function overview(analysis) {
    const metrics = analysis.metrics || {};
    const isBdr = Boolean(analysis.isBdr || analysis.originalSymbol || analysis.bdrTicker);
    const changePct = analysis.market?.changePct;
    const changeTone = changePct == null ? 'neutral' : (Number(changePct) > 0 ? 'good' : (Number(changePct) < 0 ? 'bad' : 'neutral'));

    const marketCapObj = typeof FundamentalScore?.formatLargeNumber === 'function'
      ? FundamentalScore.formatLargeNumber(analysis.market?.marketCap)
      : { formatted: money(analysis.market?.marketCap), full: money(analysis.market?.marketCap) };

    const scoreClamped = Math.min(10, Math.max(0, analysis.score || 0));
    const scorePct = `${(scoreClamped * 10).toFixed(1)}%`;
    const coverageClass = analysis.dataCoveragePct === 100 ? 'complete' : 'partial';

    const breakdown = analysis.dimensionsBreakdown || [];
    const formulaEquation = breakdown.map((d) => {
      const pts = d.displayContribution != null ? d.displayContribution.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '0,0';
      if (d.available) {
        return `<span class="fund-eq-term">${text(d.name)} <b>+${pts}</b></span>`;
      }
      return `<span class="fund-eq-term is-na">${text(d.name)} <b>N/D</b></span>`;
    }).join('<span class="fund-eq-plus">+</span>');

    const raioxCategories = [
      {
        title: copy('Rentabilidade', 'Profitability'),
        icon: ICONS.profit,
        items: [
          { name: 'ROE', value: pct(metrics.roe), ...getContextBadge('roe', metrics.roe) },
          { name: 'ROIC', value: pct(metrics.roic), ...getContextBadge('roic', metrics.roic) },
          { name: copy('Margem Líquida', 'Net Margin'), value: pct(metrics.netMargin), ...getContextBadge('netMargin', metrics.netMargin) },
          { name: copy('Margem EBIT', 'EBIT Margin'), value: pct(metrics.ebitMargin), ...getContextBadge('ebitMargin', metrics.ebitMargin) }
        ]
      },
      {
        title: copy('Crescimento & Consistência', 'Growth & Consistency'),
        icon: ICONS.growth,
        items: [
          { name: copy('Crescimento 5a (CAGR)', '5y Earnings Growth'), value: pct(metrics.earningsCagr), ...getContextBadge('earningsCagr', metrics.earningsCagr) },
          {
            name: copy('Consistência de Lucros', 'Earnings Consistency'),
            value: analysis.hasHistory ? `${analysis.positiveYears} ${copy('de', 'of')} ${analysis.yearsCount} ${copy('anos', 'yrs')}` : copy('Indisponível', 'Unavailable'),
            label: !analysis.hasHistory ? copy('Não pontuado', 'Not scored') : analysis.positiveYears === analysis.yearsCount ? copy('100% positivo', '100% positive') : copy('Misto', 'Mixed'),
            status: !analysis.hasHistory ? 'unavailable' : analysis.positiveYears === analysis.yearsCount ? 'good' : 'neutral'
          }
        ]
      },
      {
        title: copy('Endividamento', 'Debt & Solvency'),
        icon: ICONS.debt,
        items: [
          { name: copy('Dív. Líquida / PL', 'Net Debt / Equity'), value: metrics.netDebtToEquity == null ? 'N/D' : `${fmt(metrics.netDebtToEquity)}x`, ...getContextBadge('debt', metrics.netDebtToEquity) },
          { name: copy('Dív. Líquida / EBITDA', 'Net Debt / EBITDA'), value: metrics.netDebtToEbitda == null ? 'N/D' : `${fmt(metrics.netDebtToEbitda)}x`, ...getContextBadge('debt', metrics.netDebtToEbitda) }
        ]
      },
      {
        title: copy('Valuation', 'Valuation'),
        icon: ICONS.valuation,
        items: [
          { name: 'P/L', value: metrics.priceEarnings == null ? 'N/D' : `${fmt(metrics.priceEarnings)}x`, ...getContextBadge('pe', metrics.priceEarnings) },
          { name: 'P/VP', value: metrics.priceToBook == null ? 'N/D' : `${fmt(metrics.priceToBook)}x`, ...getContextBadge('pb', metrics.priceToBook) },
          { name: 'EV/EBITDA', value: metrics.enterpriseToEbitda == null ? 'N/D' : `${fmt(metrics.enterpriseToEbitda)}x`, ...getContextBadge('evEbitda', metrics.enterpriseToEbitda) }
        ]
      },
      {
        title: copy('Retorno ao Acionista', 'Shareholder Return'),
        icon: ICONS.dividends,
        items: [
          { name: 'Dividend Yield', value: pct(metrics.dividendYield), ...getContextBadge('dy', metrics.dividendYield) }
        ]
      }
    ];

    const consistencyStatusBadge = !analysis.hasHistory
      ? `<span class="fund-cons-badge neutral">${copy('Indisponível', 'Unavailable')}</span>`
      : (analysis.positiveYears === analysis.yearsCount
        ? `<span class="fund-cons-badge good">${analysis.positiveYears}/${analysis.yearsCount} ${copy('anos positivos', 'positive yrs')}</span>`
        : `<span class="fund-cons-badge warn">${analysis.positiveYears}/${analysis.yearsCount} ${copy('anos positivos', 'positive yrs')}</span>`);

    const headerConsistencyHtml = analysis.hasHistory && analysis.yearsCount > 0
      ? `
        <div class="fund-snapshot-consistency">
          <div class="fund-cons-head">
            <span class="fund-cons-title">${ICONS.history}<span>${copy('Consistência de Lucros Líquidos', 'Net Income Consistency')}</span></span>
            ${consistencyStatusBadge}
          </div>
          <div class="fund-history-years is-compact">
            ${(analysis.incomeHistory || []).map((item) => `
              <span class="fund-year-pill ${Number(item.netIncome) > 0 ? 'positive' : 'negative'}">
                <span>${text(item.year)}</span>
                <b>${Number(item.netIncome) > 0 ? '✓' : '×'}</b>
              </span>
            `).join('')}
          </div>
        </div>
      `
      : `
        <div class="fund-snapshot-consistency is-unavailable" title="${text(copy('Não há série contábil anual suficiente sincronizada. Conforme a regra de transparência (dado ausente não é zero), este componente foi reponderado.', 'Insufficient annual financial history. Re-weighted without penalty.'))}">
          <div class="fund-cons-head">
            <span class="fund-cons-title">${ICONS.history}<span>${copy('Consistência de Lucros Líquidos', 'Net Income Consistency')}</span></span>
            ${consistencyStatusBadge}
          </div>
          <p class="fund-cons-na-note">${copy('Série anual não sincronizada · componente reponderado sem penalizar a nota.', 'Annual series unavailable · re-weighted without penalty.')}</p>
        </div>
      `;

    const highlightsHtml = (analysis.highlights || []).length > 0
      ? `<div class="fund-highlights-list">
          ${(analysis.highlights || []).map(([kind, label]) => `
            <div class="fund-highlight-item ${kind}">
              <span class="fund-hl-dot">${kind === 'good' ? '✓' : '!'}</span>
              <span>${text(localized(label))}</span>
            </div>
          `).join('')}
        </div>`
      : `<p class="fund-muted-note">${copy('Dados insuficientes para destaques qualitativos.', 'Insufficient data for qualitative highlights.')}</p>`;

    const avatarText = String(analysis.ticker || '').replace(/[0-9]+$/, '').slice(0, 4) || analysis.ticker;

    return `
      <!-- 1. IDENTIFICAÇÃO DO ATIVO & SNAPSHOT DE MERCADO -->
      <article class="fund-card fund-snapshot">
        <div class="fund-snapshot-left">
          <div class="fund-avatar" aria-hidden="true">${text(avatarText)}</div>
          <div class="fund-snapshot-main">
            <div class="fund-snapshot-title">
              <h2>${text(analysis.ticker)}</h2>
              <small>${text(analysis.company?.name || analysis.ticker)}</small>
            </div>
            <div class="fund-snapshot-tags">
              ${isBdr ? `<span class="fund-tag fund-tag-bdr">BDR B3 · ${text(analysis.originalSymbol || analysis.ticker)} (${text(analysis.exchange || 'EUA')})</span>` : `<span class="fund-tag fund-tag-b3">Ação B3</span>`}
              ${analysis.company?.sector ? `<span class="fund-tag">${text(analysis.company.sector)}</span>` : ''}
              ${analysis.company?.industry && analysis.company.industry !== analysis.company.sector ? `<span class="fund-tag">${text(analysis.company.industry)}</span>` : ''}
            </div>
            <div class="fund-snapshot-actions">
              <button type="button" class="fund-action-pill is-primary" onclick="if(typeof window.addToWatchlist==='function'){window.addToWatchlist('${text(analysis.ticker)}', { origin: 'fundamentalista', scoreFundamentals: ${Math.round(analysis.score * 10)}, price: ${analysis.market?.price || 0}, name: '${text(analysis.company?.name || analysis.ticker)}', sector: '${text(analysis.company?.sector || '')}' })}">
                ★ ${copy('Adicionar à Watchlist', 'Add to Watchlist')}
              </button>
              <button type="button" class="fund-action-pill" onclick="window.__pendingChartsTicker='${text(analysis.ticker)}';if(typeof go==='function')go('charts','${text(analysis.ticker)}');if(window.TickerChart?.loadTicker)window.TickerChart.loadTicker('${text(analysis.ticker)}');">
                📈 ${copy('Abrir Gráfico Diário ↗', 'Open Daily Chart ↗')}
              </button>
            </div>
          </div>
        </div>

        ${headerConsistencyHtml}

        <div class="fund-snapshot-market">
          <div class="fund-snapshot-metric">
            <small>${copy('Preço Atual', 'Current Price')}</small>
            <b>${money(analysis.market?.price)}</b>
          </div>
          <div class="fund-snapshot-metric">
            <small>${copy('Variação', 'Change')}</small>
            <span class="fund-change-pill ${changeTone}">${changePct == null ? 'N/D' : `${Number(changePct) > 0 ? '+' : ''}${fmt(changePct)}%`}</span>
          </div>
          <div class="fund-snapshot-metric">
            <small>Market Cap</small>
            <b>${text(marketCapObj.formatted)}</b>
            <span class="metric-sub">${text(marketCapObj.full)}</span>
          </div>
        </div>
      </article>

      <!-- 2. SCORE FUNDAMENTALISTA, RÉGUA & DIAGNÓSTICO EXECUTIVO -->
      <section class="fund-card fund-score-card">
        <div class="fund-score-top">
          <div class="fund-card-title">
            <span class="fund-head-svg">${ICONS.score}</span>
            <h3>${copy('Score Fundamentalista & Diagnóstico', 'Fundamental Score & Diagnosis')}</h3>
          </div>
          <div class="fund-coverage-pill ${coverageClass}">
            <span class="fund-coverage-dot"></span>
            <span>${copy('Cobertura dos dados', 'Data coverage')}: <b>${analysis.dataCoveragePct}%</b></span>
          </div>
        </div>

        <div class="fund-score-overview-grid">
          <div class="fund-score-left">
            <div class="fund-score-hero-row">
              <div class="fund-score-number">
                ${analysis.score.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}<small>/10</small>
              </div>
              <div class="fund-badge-class ${text(analysis.classification)}">
                ${text(localized(analysis.classification))}
              </div>
            </div>

            <div class="fund-ruler-container">
              <div class="fund-ruler-labels">
                <span>${copy('Ruim', 'Poor')} (&lt;3)</span>
                <span>${copy('Fraco', 'Weak')} (3–5)</span>
                <span>${copy('Médio', 'Fair')} (5–7)</span>
                <span>${copy('Bom', 'Good')} (7–9)</span>
                <span>${copy('Excelente', 'Great')} (9+)</span>
              </div>
              <div class="fund-ruler-track">
                <div class="fund-ruler-pointer" style="--score-pos: ${scorePct};">
                  <div class="fund-ruler-badge">${analysis.score.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</div>
                  <div class="fund-ruler-pin"></div>
                </div>
              </div>
            </div>
          </div>

          <aside class="fund-diagnosis-box">
            <div class="fund-diagnosis-head">
              <span class="fund-diag-ico">${ICONS.takeaway}</span>
              <strong>${copy('Diagnóstico para o Trader', 'Trader Diagnosis')}</strong>
            </div>
            <p>${text(localized(analysis.takeaway))}</p>
            ${analysis.isPartial && analysis.coverageWarning ? `
              <div class="fund-warning-box">
                <span>⚠</span>
                <span>${text(analysis.coverageWarning)}</span>
              </div>
            ` : ''}
          </aside>
        </div>
      </section>

      <!-- 3. AUDITORIA MATEMÁTICA: COMO ESTA NOTA FOI CALCULADA -->
      <section class="fund-card fund-calculation-section">
        <div class="fund-section-head">
          <div class="fund-card-title">
            <span class="fund-head-svg">${ICONS.audit}</span>
            <div>
              <h3>${copy('Como esta nota foi calculada', 'How this score was calculated')}</h3>
              <p>${copy(
                'Demonstração matemática das 6 dimensões oficiais, seus pesos e a contribuição exata de cada pilar.',
                'Mathematical breakdown of all 6 official dimensions, weights, and exact contribution to the score.'
              )}</p>
            </div>
          </div>
          <div class="fund-formula-score">
            <span>${copy('Score Final', 'Final Score')}</span>
            <strong>${analysis.score.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} / 10</strong>
          </div>
        </div>

        <div class="fund-formula-bar">
          <span class="fund-formula-label">${copy('Fórmula Auditada', 'Audited Formula')}:</span>
          <div class="fund-formula-equation">${formulaEquation}</div>
        </div>

        <div class="fund-dims-grid">
          ${breakdown.map((d) => `
            <article class="fund-dim-card ${d.available ? '' : 'unavailable'}">
              <div class="fund-dim-header">
                <div class="fund-dim-title-wrap">
                  <span class="fund-dim-ico">${getDimensionIcon(d.name)}</span>
                  <div>
                    <h4 class="fund-dim-title">${text(d.name)}</h4>
                    <span class="fund-dim-weight-badge">
                      ${copy('Peso', 'Weight')}: ${d.officialWeightPct}%${d.effectiveWeightPct && d.effectiveWeightPct !== d.officialWeightPct ? ` · ${d.effectiveWeightPct}% ${copy('efetivo', 'eff.')}` : ''}
                    </span>
                  </div>
                </div>
                <span class="fund-dim-status-pill ${d.status}">${text(d.statusLabel)}</span>
              </div>

              <div class="fund-dim-body">
                <div class="fund-dim-score-row">
                  <div class="fund-dim-score-val">
                    ${d.available ? `${d.dimensionScore.toLocaleString(locale(), { minimumFractionDigits: 1 })}<small>/10</small>` : copy('Indisponível', 'N/A')}
                  </div>
                  <div class="fund-dim-contrib-val ${d.available ? '' : 'zero'}">
                    ${d.available ? `+${d.displayContribution.toLocaleString(locale(), { minimumFractionDigits: 1 })} pts` : `0,0 pts (${copy('reponderado', 'reweighted')})`}
                  </div>
                </div>
                <div class="fund-dim-bar">
                  <div class="fund-dim-bar-fill ${d.status}" style="width: ${d.available ? `${d.dimensionScore * 10}%` : '0%'};"></div>
                </div>
              </div>

              ${d.indicators && d.indicators.length > 0 ? `
                <details class="fund-dim-details">
                  <summary>${copy('Ver indicadores e regras', 'View metrics & benchmarks')} (${d.indicators.length})</summary>
                  <div class="fund-dim-indicator-list">
                    ${d.indicators.map((ind) => `
                      <div class="fund-dim-ind-item">
                        <div class="fund-dim-ind-top">
                          <span>${text(ind.label)}</span>
                          <b>${text(ind.formatted)}</b>
                        </div>
                        <div class="fund-dim-ind-desc">
                          <span>${text(ind.interpretation)}</span>
                          ${ind.benchmark ? `<small>${text(ind.benchmark)}</small>` : ''}
                        </div>
                      </div>
                    `).join('')}
                  </div>
                </details>
              ` : ''}
            </article>
          `).join('')}
        </div>
      </section>

      <!-- 4. RAIO-X FUNDAMENTALISTA -->
      <section class="fund-card fund-raiox-section">
        <div class="fund-section-head">
          <div class="fund-card-title">
            <span class="fund-head-svg">${ICONS.raiox}</span>
            <div>
              <h3>${copy('Raio-X Fundamentalista', 'Fundamental X-Ray')}</h3>
              <p>${copy('Indicadores agrupados por significado econômico com leitura contextualizada por regras reais.', 'Financial metrics organized by economic meaning with contextual rules.')}</p>
            </div>
          </div>
        </div>

        <div class="fund-raiox-grid">
          ${raioxCategories.map((cat) => `
            <div class="fund-raiox-group">
              <div class="fund-raiox-group-title">
                <span class="fund-raiox-ico">${cat.icon}</span>
                <span>${text(cat.title)}</span>
              </div>
              <div class="fund-raiox-items">
                ${cat.items.map((item) => `
                  <div class="fund-raiox-item">
                    <div class="fund-raiox-info">
                      <span class="fund-raiox-name">${text(item.name)}</span>
                      <b class="fund-raiox-val">${text(item.value)}</b>
                    </div>
                    <span class="fund-context-badge ${item.status}">${text(item.label)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- 5. DESTAQUES QUALITATIVOS & PONTOS DE ATENÇÃO -->
      <section class="fund-card fund-highlights-card">
        <div class="fund-card-title" style="margin-bottom:14px;">
          <span class="fund-head-svg">${ICONS.highlights}</span>
          <h3>${copy('Destaques Qualitativos & Pontos de Atenção', 'Qualitative Highlights & Attention Points')}</h3>
        </div>
        ${highlightsHtml}
      </section>

      <!-- 6. RODAPÉ DE PROVENIÊNCIA -->
      <footer class="fund-provenance-bar">
        <span>${copy('Fonte dos dados', 'Data source')}: <strong>${text(analysis.provider || 'CVM / Fundamentus')}</strong></span>
        <span>·</span>
        <span>${copy('Sincronizado em', 'Synchronized at')}: <strong>${new Date(analysis.fetchedAt || Date.now()).toLocaleString(locale())}</strong></span>
        <span>·</span>
        <span>${copy('Princípio inviolável: dado ausente nunca é zerado', 'Transparency rule: missing data is never zeroed')}</span>
      </footer>
    `;
  }

  function init() {
    const nav = [...document.querySelectorAll('.sidebar .nav-group')]
      .find((group) => group.querySelector('.nav-label')?.textContent.trim() === 'Inteligência de Mercado')?.querySelector('.nav');
    const main = document.querySelector('main.main');
    if (!main) return;
    if (typeof navigationTiles !== 'undefined' && !navigationTiles.some(([id]) => id === 'fundamentals')) {
      navigationTiles.splice(5, 0, ['fundamentals', '◉', 'Análise Fundamentalista', 'Avalie a qualidade financeira da empresa']);
    }
    if (!document.getElementById('fundamentals')) {
      if (nav && !document.querySelector('[data-page="fundamentals"]')) {
        nav.insertAdjacentHTML('beforeend', '<button data-page="fundamentals"><span class="ico">◉</span>Análise Fundamentalista</button>');
      }
      main.insertAdjacentHTML('beforeend', '<section class="page" id="fundamentals"><div id="fundamentalsRoot"></div></section>');
      document.querySelector('[data-page="fundamentals"]')?.addEventListener('click', () => go('fundamentals'));
    }
    if (typeof setupTopNavigation === 'function') setupTopNavigation();
    if (document.getElementById('navigationHub')?.classList.contains('open') && typeof openNavigationHub === 'function') openNavigationHub();
    render({});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}());
