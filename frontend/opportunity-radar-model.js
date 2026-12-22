(function (root, factory) {
  const tickerChartModel = typeof module === 'object' && module.exports
    ? require('./ticker-chart-model')
    : root?.TickerChartModel;
  const tradingRubrics = typeof module === 'object' && module.exports
    ? require('./trading-rubrics')
    : root?.TradingRubrics;
  const liquidityGateModel = typeof module === 'object' && module.exports
    ? require('./liquidity-gate-model')
    : root?.LiquidityGateModel;
  const technicalAnalysisConfig = typeof module === 'object' && module.exports
    ? require('./technical-analysis-config')
    : root?.TechnicalAnalysisConfig;
  const api = factory(tickerChartModel, tradingRubrics, liquidityGateModel, technicalAnalysisConfig);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.OpportunityRadarModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (TickerChartModel, TradingRubrics, LiquidityGateModel, TechnicalAnalysisConfig) {
  'use strict';

  const SECTOR_TRANSLATIONS = {
    'retail trade': 'Comércio Varejista',
    'electronic technology': 'Tecnologia Eletrônica',
    'non-energy minerals': 'Materiais Básicos',
    'health services': 'Serviços de Saúde',
    'health technology': 'Tecnologia em Saúde',
    'finance': 'Financeiro',
    'producer manufacturing': 'Bens Industriais',
    'process industries': 'Indústrias de Processo',
    'consumer non-durables': 'Consumo Não Cíclico',
    'consumer durables': 'Consumo Cíclico',
    'distribution services': 'Distribuição',
    'commercial services': 'Serviços Comerciais',
    'consumer services': 'Serviços ao Consumidor',
    'energy minerals': 'Petróleo, Gás e Energia',
    'transportation': 'Transportes e Logística',
    'technology services': 'Tecnologia da Informação',
    'utilities': 'Utilidade Pública',
    'industrial services': 'Serviços Industriais',
    'communications': 'Comunicações',
    'não classificado': 'Outros'
  };

  const COMPANY_DISPLAY_NAMES = {
    PETR4: 'Petrobras',
    PETR3: 'Petrobras',
    WEGE3: 'WEG',
    ITUB4: 'Itaú Unibanco',
    VALE3: 'Vale',
    ABEV3: 'Ambev',
    SANB11: 'Santander',
    GGBR4: 'Gerdau',
    SUZB3: 'Suzano',
    MGLU3: 'Magazine Luiza',
    YDUQ3: 'Yduqs',
    BPAC11: 'BTG Pactual',
    RENT3: 'Localiza',
    RAIL3: 'Rumo',
    ENGI11: 'Energisa',
    TOTS3: 'TOTVS',
    COGN3: 'Cogna',
    SMFT3: 'Smart Fit',
    CEAB3: 'C&A Modas',
    LJQQ3: 'Quero-Quero',
    MOVI3: 'Movida',
    ARML3: 'Armac',
    BBAS3: 'Banco do Brasil',
    BBDC4: 'Bradesco',
    PRIO3: 'PRIO',
    EQTL3: 'Equatorial',
    SBSP3: 'Sabesp',
    VIVT3: 'Vivo',
    TIMS3: 'TIM',
    LREN3: 'Lojas Renner',
    RADL3: 'Raia Drogasil',
    RDOR3: 'Rede D\'Or',
    B3SA3: 'B3',
    EMBJ3: 'Embraer',
    CURY3: 'Cury',
    DIRR3: 'Direcional',
    CYRE3: 'Cyrela',
    MULT3: 'Multiplan',
    IGTI11: 'Iguatemi',
    ALOS3: 'Allos',
    VBBR3: 'Vibra Energia',
    UGPA3: 'Ultrapar',
    CSAN3: 'Cosan',
    GOAU4: 'Metalúrgica Gerdau',
    CSNA3: 'CSN',
    CMIN3: 'CSN Mineração',
    USIM5: 'Usiminas',
    KLBN11: 'Klabin',
    SLCE3: 'SLC Agrícola',
    BEEF3: 'Minerva',
    ASAI3: 'Assaí',
    HAPV3: 'Hapvida',
    FLRY3: 'Fleury',
    HYPE3: 'Hypera',
    TAEE11: 'Taesa',
    EGIE3: 'Engie Brasil',
    CPFE3: 'CPFL Energia',
    CMIG4: 'Cemig',
    CPLE3: 'Copel',
    ENEV3: 'Eneva',
    AURE3: 'Auren Energia',
    ITSA4: 'Itaúsa',
    BBSE3: 'BB Seguridade',
    CXSE3: 'Caixa Seguridade',
    PSSA3: 'Porto Seguro',
    IRBR3: 'IRB Re',
    VIVA3: 'Vivara',
    AZZA3: 'Azzas 2154',
    VAMO3: 'Vamos',
    POMO4: 'Marcopolo',
    MRVE3: 'MRV',
    ANTH34: 'Anthropic'
  };

  const BRAND_LOGOS = {
    PETR4: { bg: '#008542', fg: '#ffd100', text: 'BR' },
    PETR3: { bg: '#008542', fg: '#ffd100', text: 'BR' },
    WEGE3: { bg: '#00579d', fg: '#ffffff', text: 'WEG' },
    ITUB4: { bg: '#003399', fg: '#ff7800', text: 'itaú' },
    ITSA4: { bg: '#003399', fg: '#ffd100', text: 'ITSA' },
    VALE3: { bg: '#007e7a', fg: '#e5a93c', text: 'VALE' },
    ABEV3: { bg: '#1446a0', fg: '#ffffff', text: 'ambev' },
    SANB11: { bg: '#ec0000', fg: '#ffffff', text: 'SAN' },
    GGBR4: { bg: '#002b49', fg: '#ffffff', text: 'GO' },
    GOAU4: { bg: '#002b49', fg: '#ffffff', text: 'GO' },
    SUZB3: { bg: '#00965e', fg: '#ffffff', text: 'SUZ' },
    MGLU3: { bg: '#0086ff', fg: '#ffffff', text: 'MGLU' },
    BPAC11: { bg: '#001e62', fg: '#ffffff', text: 'BTG' },
    RENT3: { bg: '#008744', fg: '#ffffff', text: 'LOC' },
    RAIL3: { bg: '#1b365d', fg: '#ffffff', text: 'RUMO' },
    ENGI11: { bg: '#0073cf', fg: '#ff6b00', text: 'ENGI' },
    TOTS3: { bg: '#112233', fg: '#00d1b2', text: 'TOTV' },
    YDUQ3: { bg: '#004b87', fg: '#00c389', text: 'YDUQ' },
    COGN3: { bg: '#5c2d91', fg: '#ffffff', text: 'COGN' },
    SMFT3: { bg: '#1c1c1c', fg: '#ffb800', text: 'SMFT' },
    CEAB3: { bg: '#1f2937', fg: '#ffffff', text: 'C&A' },
    LJQQ3: { bg: '#007a33', fg: '#ffd100', text: 'QQ' },
    MOVI3: { bg: '#f26522', fg: '#ffffff', text: 'MOVI' },
    ARML3: { bg: '#1d428a', fg: '#fdb927', text: 'ARML' },
    BBAS3: { bg: '#fcf000', fg: '#0038a8', text: 'BB' },
    BBDC4: { bg: '#cc092f', fg: '#ffffff', text: 'BRAD' },
    PRIO3: { bg: '#0f2c59', fg: '#00b4d8', text: 'PRIO' },
    ANTH34: { bg: '#191918', fg: '#d97757', text: 'ANTH' }
  };

  const FALLBACK_PALETTE = [
    { bg: '#134e4a', fg: '#ffffff' },
    { bg: '#1e3a8a', fg: '#ffffff' },
    { bg: '#3b0764', fg: '#ffffff' },
    { bg: '#14532d', fg: '#ffffff' },
    { bg: '#7c2d12', fg: '#ffffff' },
    { bg: '#0f172a', fg: '#e2e8f0' }
  ];

  const MARKET_CYCLE_DEFINITION =
    'Ciclo de Mercado Positivo: regime de alta e expansão validado pela hierarquia oficial (SMA 200 Estrutura, SMA 20 Tracking e Banda de Keltner no gráfico Diário). Ativos em modo defesa têm novas compras bloqueadas.';

  /**
   * Resolve a URL de alta fidelidade do logo oficial para qualquer ativo negociado na B3.
   * Suporta ações ON/PN, Units, FIIs e BDRs, tratando frações (PETR4F -> PETR4).
   */
  function resolveAssetLogoUrl(symbol) {
    if (!symbol) return null;
    const raw = String(symbol).trim().toUpperCase();
    if (!raw) return null;
    // Remove sufixo fracionário 'F' (ex: PETR4F -> PETR4)
    const cleanSym = (/^[A-Z]{4}[0-9]{1,2}F$/i.test(raw)) ? raw.slice(0, -1) : raw;
    if (!/^[A-Z0-9]{4,8}$/.test(cleanSym)) return null;
    return `https://icons.brapi.dev/icons/${cleanSym}.svg`;
  }

  /**
   * Obtém detalhes de identidade visual da marca (iniciais e paleta corporativa)
   * para exibição imediata e fallback elegante caso a imagem esteja indisponível.
   */
  function getAssetBrandDetails(symbol) {
    const sym = String(symbol || '').trim().toUpperCase();
    const brand = BRAND_LOGOS[sym];
    if (brand) {
      return {
        brandText: brand.text,
        bg: brand.bg,
        fg: brand.fg,
        hasCustomBrand: true
      };
    }
    const prefix = sym.replace(/[0-9]+$/, '').slice(0, 3) || sym.slice(0, 2);
    let hash = 0;
    for (let i = 0; i < sym.length; i++) {
      hash = (hash * 31 + sym.charCodeAt(i)) % FALLBACK_PALETTE.length;
    }
    const palette = FALLBACK_PALETTE[Math.abs(hash) % FALLBACK_PALETTE.length];
    return {
      brandText: prefix || sym.slice(0, 2),
      bg: palette.bg,
      fg: palette.fg,
      hasCustomBrand: false
    };
  }

  function translateSector(rawSector) {
    const clean = String(rawSector || '').trim();
    if (!clean) return 'Outros';
    const lower = clean.toLowerCase();
    return SECTOR_TRANSLATIONS[lower] || clean;
  }

  function cleanCompanyName(symbol, rawName) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (COMPANY_DISPLAY_NAMES[sym]) return COMPANY_DISPLAY_NAMES[sym];
    const clean = String(rawName || sym)
      .replace(/\bS\.?\s*A\.?(?:\b|$)/gi, '')
      .replace(/\bS\/A\b/gi, '')
      .replace(/\bPARTICIPACOES\b/gi, '')
      .replace(/\bPARTICIPAÇÕES\b/gi, '')
      .replace(/\bBRASILEIRO\b/gi, '')
      .replace(/\bCIA\b/gi, '')
      .replace(/\bCOMPANHIA\b/gi, '')
      .replace(/[.,\-/]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return sym;
    return clean
      .toLowerCase()
      .replace(/(?:^|\s)\S/g, (ch) => ch.toUpperCase());
  }

  /**
   * Units de Ações conhecidas na B3 que terminam em 11 — NÃO são FIIs nem Fiagros.
   */
  const STOCK_UNITS_ENDING_IN_11 = new Set([
    'ALUP11', 'BIDI11', 'BPAC11', 'CPLE11', 'ENGI11', 'IGTI11', 'KLBN11', 'MODL11',
    'RANI11', 'SANB11', 'SAPR11', 'SULA11', 'TAEE11', 'TIET11', 'BRBI11', 'ALLD11'
  ]);

  function isFiiSymbol(symbol) {
    const s = String(symbol || '').trim().toUpperCase();
    if (STOCK_UNITS_ENDING_IN_11.has(s)) return false;
    return s.endsWith('11');
  }

  function isBdrSymbol(symbol) {
    const s = String(symbol || '').trim().toUpperCase();
    return /(31|32|33|34|35|39)$/.test(s);
  }

  /**
   * Resolve a categoria de mercado real do sistema:
   * - IBOV: Ações do mercado brasileiro (B3)
   * - IFIX: Fundos de Investimento Imobiliário e Fiagros (FIIs)
   * - BDRs: Brazilian Depositary Receipts (Ativos internacionais na B3)
   */
  function resolveMarketCategory(item) {
    if (!item) return 'IBOV';
    const sym = (typeof item === 'string' ? item : String(item.symbol || '')).trim().toUpperCase();

    // 1. Regra determinística por sufixo de ticker na B3 (prevalência absoluta sobre metadados legados ou corrompidos)
    if (isBdrSymbol(sym)) return 'BDRs';
    if (isFiiSymbol(sym)) return 'IFIX';
    if (STOCK_UNITS_ENDING_IN_11.has(sym)) return 'IBOV';

    if (typeof item === 'object') {
      const explicit = String(item.marketCategory || item.market || '').trim().toUpperCase();
      if (explicit === 'IFIX' || explicit === 'FII' || explicit === 'FIIS') return 'IFIX';
      if (explicit === 'BDRS' || explicit === 'BDR') return 'BDRs';
      if (explicit === 'IBOV') return 'IBOV';

      const assetClass = String(item.assetClass || item.type || '').trim().toLowerCase();
      if (assetClass === 'fii' || item.subType === 'fii') {
        return 'IFIX';
      }
      if (assetClass === 'bdr' || item.subType === 'bdr') {
        return 'BDRs';
      }
    }

    return 'IBOV';
  }

  /**
   * Formata o nome do gatilho conforme o padrão visual do Radar
   */
  function formatTriggerDisplayName(trigger) {
    if (!trigger) return '';
    const id = String(trigger.id || '').trim().toUpperCase();
    if (id === 'INSIDE_BAR') return 'Inside Bar';
    if (id === '123_COMPRA') return '123 Buy';
    if (id === 'PFR_COMPRA') return 'PFR de Compra';
    if (id === 'RBI') return 'Barra Vermelha Ignorada';
    return String(trigger.name || id);
  }

  /**
   * Classifica o score de Força Relativa (3M)
   */
  function classifyRsScore(score) {
    const num = Math.round(Number(score) || 0);
    if (num >= 90) return { score: num, label: 'Líder', tier: 'leader' };
    if (num >= 80) return { score: num, label: 'Força Alta', tier: 'high' };
    if (num >= 70) return { score: num, label: 'Média', tier: 'medium' };
    const fallback = TradingRubrics && typeof TradingRubrics.classifyRelativeStrength === 'function'
      ? TradingRubrics.classifyRelativeStrength(num)
      : { label: 'Fraca' };
    return { score: num, label: fallback.label || 'Fraca', tier: 'low' };
  }

  /**
   * Calcula a relação Risco:Retorno (R:R) com base nos dados reais do gatilho e histórico
   */
  function calculateRiskReward(entry, stop, candles) {
    const entryNum = Number(entry);
    const stopNum = Number(stop);
    if (!Number.isFinite(entryNum) || !Number.isFinite(stopNum) || entryNum <= stopNum || stopNum <= 0) {
      return null;
    }
    const risk = entryNum - stopNum;
    if (risk <= 0) return null;

    let targetPrice = entryNum + (risk * 2.4);
    if (Array.isArray(candles) && candles.length > 0) {
      const recent = candles.slice(-252);
      const highs = recent.map((c) => Number(c.high)).filter((h) => Number.isFinite(h) && h > 0);
      if (highs.length > 0) {
        const high52w = Math.max(...highs);
        const potentialRR = (high52w - entryNum) / risk;
        if (high52w > entryNum && potentialRR >= 2.0) {
          targetPrice = Math.min(high52w, entryNum + (risk * 2.8));
        } else {
          targetPrice = entryNum + (risk * 2.4);
        }
      }
    }

    const rr = Number(((targetPrice - entryNum) / risk).toFixed(1));
    return Number.isFinite(rr) && rr > 0 ? rr : null;
  }

  /**
   * Calcula a inclinação da SMA 200 comparando o valor atual com 5 pregões anteriores.
   *
   * Regras Oficiais:
   * - SMA 200 ascendente: estrutura favorável para procurar compras (diff > 0.0001).
   * - SMA 200 lateralizada: não classificar como estrutura compradora confirmada (|diff| <= 0.0001).
   * - SMA 200 descendente: bloquear novas oportunidades de compra (diff < -0.0001).
   *
   * @param {Array<number>} sma200Arr - Array de valores da SMA 200
   * @returns {Object} { slope, slopePct, state, label, isAscending, isDescending, isSideways, isFavorable, current, prev5 }
   */
  function calculateSma200Slope(sma200Arr) {
    if (!Array.isArray(sma200Arr) || sma200Arr.length < 6) {
      return {
        slope: 0,
        slopePct: 0,
        state: 'INSUFFICIENT_DATA',
        label: 'Dados Insuficientes',
        isAscending: false,
        isDescending: false,
        isSideways: false,
        isFavorable: false,
        current: null,
        prev5: null
      };
    }

    const current = sma200Arr[sma200Arr.length - 1];
    const prev5 = sma200Arr[sma200Arr.length - 6];

    if (!Number.isFinite(current) || !Number.isFinite(prev5)) {
      return {
        slope: 0,
        slopePct: 0,
        state: 'INSUFFICIENT_DATA',
        label: 'Dados Insuficientes',
        isAscending: false,
        isDescending: false,
        isSideways: false,
        isFavorable: false,
        current: Number.isFinite(current) ? current : null,
        prev5: Number.isFinite(prev5) ? prev5 : null
      };
    }

    const diff = Number((current - prev5).toFixed(4));
    const slopePct = prev5 > 0 ? Number(((diff / prev5) * 100).toFixed(4)) : 0;

    let state = 'SIDEWAYS';
    let label = 'Lateralizada';
    let isAscending = false;
    let isDescending = false;
    let isSideways = false;

    if (diff > 0.0001) {
      state = 'ASCENDING';
      label = 'Ascendente';
      isAscending = true;
    } else if (diff < -0.0001) {
      state = 'DESCENDING';
      label = 'Descendente';
      isDescending = true;
    } else {
      state = 'SIDEWAYS';
      label = 'Lateralizada';
      isSideways = true;
    }

    return {
      slope: diff,
      slopePct,
      state,
      label,
      isAscending,
      isDescending,
      isSideways,
      isFavorable: isAscending,
      current,
      prev5
    };
  }

  /**
   * Reconhece os gatilhos oficiais de entrada exclusivamente no gráfico Diário:
   * - Inside Bar
   * - 123 Buy (1-2-3 de Compra)
   * - PFR de Compra
   */
  function detectRadarTriggers(candles, sma7Arr, sma200Arr) {
    if (!Array.isArray(candles) || candles.length < 3) return null;
    const c1 = candles[candles.length - 1];
    const c2 = candles[candles.length - 2];
    const c3 = candles[candles.length - 3];

    // 1. Inside Bar: candle atual contido no candle anterior
    if (Number(c1.high) < Number(c2.high) && Number(c1.low) > Number(c2.low)) {
      return {
        id: 'INSIDE_BAR',
        name: 'Inside Bar',
        hasTrigger: true,
        entry: Number((Number(c1.high) + 0.01).toFixed(2)),
        stop: Number((Number(c2.low) - 0.01).toFixed(2)),
        description: 'Contração de volatilidade (Inside Bar) no gráfico Diário.',
        detail: 'Rompimento da máxima ativa compra com stop na mínima da barra-mãe.',
        grade: 'A'
      };
    }

    // 2. 1-2-3 de Compra: formação clássica de fundo em 3 candles
    if (TickerChartModel && typeof TickerChartModel.validateOneTwoThreeBuyPattern === 'function') {
      const s123 = TickerChartModel.validateOneTwoThreeBuyPattern(c1, c2, c3);
      if (s123 && s123.isValid) {
        return {
          id: '123_COMPRA',
          name: '1-2-3 de Compra',
          hasTrigger: true,
          entry: s123.entryPrice,
          stop: s123.stopLoss,
          description: 'Formação clássica de fundo em 3 candles (1-2-3 de Compra).',
          detail: 'Candle 2 fez o fundo e candle 3 confirmou sustentação.',
          grade: 'A'
        };
      }
    }

    // 3. PFR de Compra: Preço de Fechamento de Reversão de fundo
    if (TickerChartModel && typeof TickerChartModel.validatePfrBuyPattern === 'function') {
      const pfr = TickerChartModel.validatePfrBuyPattern(c1, c2, c3);
      if (pfr && pfr.isValid) {
        return {
          id: 'PFR_COMPRA',
          name: 'PFR de Compra',
          hasTrigger: true,
          entry: Number((Number(c1.high) + 0.01).toFixed(2)),
          stop: Number((Number(c1.low) - 0.01).toFixed(2)),
          description: 'Padrão de Fechamento de Reversão de fundo (PFR de Compra).',
          detail: 'Reversão de fundo com menor mínima e fechamento de reversão.',
          grade: 'A'
        };
      }
    }

    // Fallback: TickerChartModel.detectSetupTriggers
    if (TickerChartModel && typeof TickerChartModel.detectSetupTriggers === 'function') {
      const trig = TickerChartModel.detectSetupTriggers(candles, sma7Arr, sma200Arr);
      if (trig && trig.hasTrigger && trig.id && trig.id !== 'NONE') {
        return {
          ...trig,
          grade: trig.grade === 'A+' ? 'A' : trig.grade
        };
      }
    }

    return null;
  }

  /**
   * Avalia um ativo contra as regras operacionais oficiais do Radar na ordem estrita:
   * 1. Verificar permissão do ciclo de mercado.
   * 2. Verificar inclinação da SMA 200.
   * 3. Verificar força relativa.
   * 4. Verificar quantidade de negócios e liquidez.
   * 5. Identificar gatilhos de compra no Diário.
   * 6. Classificar e apresentar as oportunidades válidas.
   */
  function auditAssetOpportunity(item, candles, marketCycleState = 'healthy', policy = {}) {
    const sym = String(item?.symbol || '').trim().toUpperCase();
    const market = resolveMarketCategory(item);
    const sector = translateSector(item?.sector);

    if (!item || !sym || !Array.isArray(candles) || candles.length < 30) {
      return {
        symbol: sym,
        market,
        sector,
        isEligible: false,
        isApproved: false,
        failedFilter: 'INSUFFICIENT_HISTORY',
        reason: 'Reprovado: Histórico de candles ausente ou insuficiente (< 30 candles)',
        rejectionReason: 'Histórico insuficiente para análise técnica',
        approvalReason: null,
        readyItem: null
      };
    }

    // PASSO 1: Verificar permissão do ciclo de mercado
    const cycleNorm = String(marketCycleState || 'healthy').trim().toLowerCase();
    const isCyclePositive = (
      cycleNorm === 'healthy' ||
      cycleNorm === 'positive' ||
      cycleNorm === 'positivo' ||
      cycleNorm === 'expansão' ||
      cycleNorm === 'expansao' ||
      cycleNorm === 'expansion'
    );
    const itemCycleNorm = String(item?.marketCycleState || item?.cycleState || item?.cycle || '').trim().toLowerCase();
    const isItemCycleDefensive = itemCycleNorm && (
      itemCycleNorm === 'defensive' ||
      itemCycleNorm === 'defensivo' ||
      itemCycleNorm === 'defesa' ||
      itemCycleNorm === 'transition' ||
      itemCycleNorm.includes('transição') ||
      itemCycleNorm.includes('transicao') ||
      itemCycleNorm === 'riskoff' ||
      itemCycleNorm === 'down'
    );

    const isMarketCycleApproved = isCyclePositive && !isItemCycleDefensive;
    const marketCycleStatus = isMarketCycleApproved ? 'Positivo' : (itemCycleNorm.includes('trans') || cycleNorm.includes('trans') ? 'Transição' : 'Defesa');

    if (!isMarketCycleApproved) {
      return {
        symbol: sym,
        market,
        sector,
        isEligible: false,
        isApproved: false,
        failedFilter: 'MARKET_CYCLE',
        marketCycle: 'Modo Defesa',
        marketCycleState: 'defensive',
        marketCycleStatus,
        isMarketCycleApproved: false,
        reason: 'Reprovado: Mercado em modo defesa (novas entradas compradoras bloqueadas)',
        rejectionReason: 'Ciclo de mercado desfavorável — aguardar retomada para ciclo positivo',
        approvalReason: null,
        readyItem: null
      };
    }

    // Médias móveis canônicas: SMA 20 e SMA 200
    const closes = candles.map((c) => Number(c.close));
    const latestCandle = candles[candles.length - 1];
    const latestClose = Number(latestCandle?.close);

    const sma7Arr = (TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.calculateSMA === 'function')
      ? TechnicalAnalysisConfig.calculateSMA(closes, 7)
      : (TickerChartModel && typeof TickerChartModel.calculateSma === 'function' ? TickerChartModel.calculateSma(closes, 7) : []);
    const longPeriod = closes.length >= 200 ? 200 : Math.max(5, Math.min(30, closes.length - 5));
    const sma200Arr = (TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.calculateSMA === 'function')
      ? TechnicalAnalysisConfig.calculateSMA(closes, longPeriod)
      : (TickerChartModel && typeof TickerChartModel.calculateSma === 'function' ? TickerChartModel.calculateSma(closes, longPeriod) : []);

    const latestSma7 = sma7Arr[sma7Arr.length - 1];
    const latestSma200 = sma200Arr[sma200Arr.length - 1];

    // PASSO 2: Verificar inclinação da SMA 200 (Filtro de Estrutura)
    const sma200SlopeInfo = calculateSma200Slope(sma200Arr);

    const priceAboveSma200 = Number.isFinite(latestClose) && Number.isFinite(latestSma200) && latestClose > latestSma200;
    const priceVsSma200 = priceAboveSma200 ? 'Acima' : 'Abaixo';
    const priceAboveSma7 = Number.isFinite(latestClose) && Number.isFinite(latestSma7) && latestClose > latestSma7;
    const priceVsSma7 = priceAboveSma7 ? 'Acima' : 'Abaixo';
    const sma7AboveSma200 = Number.isFinite(latestSma7) && Number.isFinite(latestSma200) && latestSma7 > latestSma200;
    const sma7VsSma200 = sma7AboveSma200 ? 'Acima' : 'Abaixo';

    // Regra Soberana:
    // SMA 200 ascendente: estrutura favorável para compras.
    // SMA 200 lateralizada: não classificar como estrutura compradora confirmada.
    // SMA 200 descendente: bloquear novas oportunidades de compra.
    if (sma200SlopeInfo.state === 'DESCENDING') {
      return {
        symbol: sym,
        market,
        sector,
        isEligible: false,
        isApproved: false,
        failedFilter: 'STRUCTURE_SMA200',
        marketCycle: 'Ciclo Positivo',
        marketCycleState: 'healthy',
        marketCycleStatus: 'Positivo',
        isMarketCycleApproved: true,
        price: latestClose,
        sma7: latestSma7,
        sma200: latestSma200,
        sma200Slope: sma200SlopeInfo.slope,
        sma200SlopeState: sma200SlopeInfo.state,
        sma200SlopeLabel: sma200SlopeInfo.label,
        isStructureApproved: false,
        priceVsSma200,
        priceAboveSma200,
        priceVsSma7,
        priceAboveSma7,
        sma7VsSma200,
        sma7AboveSma200,
        reason: 'Reprovado: Estrutura desfavorável (SMA 200 descendente comparada a 5 pregões anteriores)',
        rejectionReason: 'SMA 200 descendente — proibido abrir novas compras contra a estrutura',
        approvalReason: null,
        readyItem: null
      };
    }

    if (sma200SlopeInfo.state === 'SIDEWAYS') {
      return {
        symbol: sym,
        market,
        sector,
        isEligible: false,
        isApproved: false,
        failedFilter: 'STRUCTURE_SMA200',
        marketCycle: 'Ciclo Positivo',
        marketCycleState: 'healthy',
        marketCycleStatus: 'Positivo',
        isMarketCycleApproved: true,
        price: latestClose,
        sma7: latestSma7,
        sma200: latestSma200,
        sma200Slope: sma200SlopeInfo.slope,
        sma200SlopeState: sma200SlopeInfo.state,
        sma200SlopeLabel: sma200SlopeInfo.label,
        isStructureApproved: false,
        priceVsSma200,
        priceAboveSma200,
        priceVsSma7,
        priceAboveSma7,
        sma7VsSma200,
        sma7AboveSma200,
        reason: 'Reprovado: Estrutura indefinida (SMA 200 lateralizada não confirma compra)',
        rejectionReason: 'SMA 200 lateralizada — estrutura compradora não confirmada',
        approvalReason: null,
        readyItem: null
      };
    }

    if (!sma200SlopeInfo.isAscending) {
      return {
        symbol: sym,
        market,
        sector,
        isEligible: false,
        isApproved: false,
        failedFilter: 'STRUCTURE_SMA200',
        marketCycle: 'Ciclo Positivo',
        marketCycleState: 'healthy',
        marketCycleStatus: 'Positivo',
        isMarketCycleApproved: true,
        price: latestClose,
        sma7: latestSma7,
        sma200: latestSma200,
        sma200Slope: sma200SlopeInfo.slope,
        sma200SlopeState: sma200SlopeInfo.state,
        sma200SlopeLabel: sma200SlopeInfo.label,
        isStructureApproved: false,
        priceVsSma200,
        priceAboveSma200,
        priceVsSma7,
        priceAboveSma7,
        sma7VsSma200,
        sma7AboveSma200,
        reason: 'Reprovado: Estrutura compradora não confirmada (SMA 200 não é ascendente)',
        rejectionReason: 'SMA 200 não é ascendente',
        approvalReason: null,
        readyItem: null
      };
    }

    // PASSO 3: Verificar Força Relativa
    const rsScore = Math.round(Number(item.score ?? item.rsScore ?? 0));
    const rsClass = classifyRsScore(rsScore);
    const minRs = Number(policy?.minRelativeStrength ?? policy?.minRs ?? 80);

    if (!Number.isFinite(rsScore) || rsScore <= minRs) {
      return {
        symbol: sym,
        market,
        sector,
        isEligible: false,
        isApproved: false,
        failedFilter: 'RELATIVE_STRENGTH',
        marketCycle: 'Ciclo Positivo',
        marketCycleState: 'healthy',
        marketCycleStatus: 'Positivo',
        isMarketCycleApproved: true,
        price: latestClose,
        sma7: latestSma7,
        sma200: latestSma200,
        sma200Slope: sma200SlopeInfo.slope,
        sma200SlopeState: sma200SlopeInfo.state,
        sma200SlopeLabel: sma200SlopeInfo.label,
        isStructureApproved: true,
        priceVsSma200,
        priceAboveSma200,
        priceVsSma7,
        priceAboveSma7,
        sma7VsSma200,
        sma7AboveSma200,
        rsScore,
        rsLabel: rsClass.label,
        isRsApproved: false,
        reason: `Reprovado: Força Relativa (${rsScore}) abaixo do critério mínimo de ativo líder (> ${minRs})`,
        rejectionReason: `Força Relativa insuficiente (${rsScore} <= ${minRs})`,
        approvalReason: null,
        readyItem: null
      };
    }

    // PASSO 4: Verificar Quantidade de Negócios e Liquidez
    let liquidityResult = item.liquidity || null;
    if (LiquidityGateModel && typeof LiquidityGateModel.evaluateLiquidity === 'function') {
      const liqCheck = LiquidityGateModel.evaluateLiquidity({
        candles,
        symbol: sym,
        market,
        policy: { ...policy, minDailyFinancialVolumeB3: 0 } // Volume não é obrigatório para descartar se trades >= 500
      });
      if (liqCheck) {
        liquidityResult = liqCheck;
      }
    }

    const rawLastTrades = Number(latestCandle?.trades ?? latestCandle?.negocios ?? item.tradesCount ?? item.dailyTrades ?? item.trades);
    const fallbackTrades = Number(liquidityResult?.metrics?.lastDayTrades ?? liquidityResult?.metrics?.averageDailyTrades ?? item.liquidity?.metrics?.lastDayTrades ?? item.liquidity?.metrics?.averageDailyTrades ?? item.dailyTrades ?? item.tradesCount);
    const tradesCount = Number.isFinite(rawLastTrades) && rawLastTrades > 0
      ? Math.round(rawLastTrades)
      : (Number.isFinite(fallbackTrades) && fallbackTrades > 0 ? Math.round(fallbackTrades) : null);

    const avgDailyVolume = Number(liquidityResult?.metrics?.averageDailyVolume ?? item.averageDailyVolume ?? item.volume ?? 0);
    const avgDailyVolumeCompact = liquidityResult?.metrics?.averageDailyVolumeCompact || (avgDailyVolume > 0 ? `R$ ${(avgDailyVolume / 1000000).toFixed(1)}M/dia` : '—');

    // Regra obrigatória: Mínimo de 500 negócios por dia
    const minDailyTrades = 500;
    if (!tradesCount || tradesCount < minDailyTrades) {
      return {
        symbol: sym,
        market,
        sector,
        isEligible: false,
        isApproved: false,
        failedFilter: 'LIQUIDITY',
        marketCycle: 'Ciclo Positivo',
        marketCycleState: 'healthy',
        marketCycleStatus: 'Positivo',
        isMarketCycleApproved: true,
        price: latestClose,
        sma7: latestSma7,
        sma200: latestSma200,
        sma200Slope: sma200SlopeInfo.slope,
        sma200SlopeState: sma200SlopeInfo.state,
        sma200SlopeLabel: sma200SlopeInfo.label,
        isStructureApproved: true,
        priceVsSma200,
        priceAboveSma200,
        priceVsSma7,
        priceAboveSma7,
        sma7VsSma200,
        sma7AboveSma200,
        rsScore,
        rsLabel: rsClass.label,
        isRsApproved: true,
        financialVolume: avgDailyVolume,
        financialVolumeFormatted: avgDailyVolumeCompact,
        dailyTrades: tradesCount || 0,
        tradesCount: tradesCount || 0,
        isLiquidityApproved: false,
        reason: `Reprovado: Quantidade média de negócios (${tradesCount || 0}/dia) abaixo do mínimo obrigatório (${minDailyTrades} neg/dia)`,
        rejectionReason: `Liquidez insuficiente: menos de ${minDailyTrades} negócios por dia`,
        approvalReason: null,
        readyItem: null
      };
    }

    // PASSO 5: Identificar Gatilhos de Compra no Diário
    const trigger = detectRadarTriggers(candles, sma7Arr, sma200Arr);
    if (!trigger || !trigger.hasTrigger || !trigger.id || trigger.id === 'NONE') {
      return {
        symbol: sym,
        market,
        sector,
        isEligible: false,
        isApproved: false,
        failedFilter: 'TRIGGER',
        marketCycle: 'Ciclo Positivo',
        marketCycleState: 'healthy',
        marketCycleStatus: 'Positivo',
        isMarketCycleApproved: true,
        price: latestClose,
        sma7: latestSma7,
        sma200: latestSma200,
        sma200Slope: sma200SlopeInfo.slope,
        sma200SlopeState: sma200SlopeInfo.state,
        sma200SlopeLabel: sma200SlopeInfo.label,
        isStructureApproved: true,
        priceVsSma200,
        priceAboveSma200,
        priceVsSma7,
        priceAboveSma7,
        sma7VsSma200,
        sma7AboveSma200,
        rsScore,
        rsLabel: rsClass.label,
        isRsApproved: true,
        financialVolume: avgDailyVolume,
        financialVolumeFormatted: avgDailyVolumeCompact,
        dailyTrades: tradesCount,
        tradesCount,
        isLiquidityApproved: true,
        triggerId: null,
        triggerName: 'Sem gatilho',
        hasTrigger: false,
        isTriggerApproved: false,
        reason: 'Reprovado: Ausência de gatilho operacional de compra (Inside Bar, 123 Buy ou PFR) no gráfico Diário',
        rejectionReason: 'Nenhum gatilho operacional válido identificado no fechamento diário',
        approvalReason: null,
        readyItem: null
      };
    }

    const entry = Number(trigger.entry);
    const stop = Number(trigger.stop);
    if (!Number.isFinite(entry) || !Number.isFinite(stop) || entry <= 0 || stop <= 0 || entry <= stop) {
      return {
        symbol: sym,
        market,
        sector,
        isEligible: false,
        isApproved: false,
        failedFilter: 'TRIGGER',
        reason: 'Reprovado: Parâmetros numéricos de entrada e stop inválidos no gatilho',
        rejectionReason: 'Níveis de entrada e stop inconsistentes',
        approvalReason: null,
        readyItem: null
      };
    }

    const stopPct = Number((((entry - stop) / entry) * 100).toFixed(1));
    const rr = calculateRiskReward(entry, stop, candles);
    if (!rr || rr < 1.5) {
      return {
        symbol: sym,
        market,
        sector,
        isEligible: false,
        isApproved: false,
        failedFilter: 'RISK_REWARD',
        reason: `Reprovado: Relação Risco:Retorno insuficiente (${rr != null ? rr.toFixed(1) : 'desconhecido'} < 1.5)`,
        rejectionReason: 'Relação Risco:Retorno abaixo do patamar mínimo aceito (1.5)',
        approvalReason: null,
        readyItem: null
      };
    }

    // PASSO 6: Classificar e Apresentar as Oportunidades Válidas
    const triggerLabel = formatTriggerDisplayName(trigger);

    // Oscilador Estocástico Lento (8, 3, 3)
    const stochData = (TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.calculateSlowStochastic === 'function')
      ? TechnicalAnalysisConfig.calculateSlowStochastic(candles, 8, 3, 3)
      : null;

    // Avaliação oficial da Rubric (Grade do Ativo)
    let grade = 'B';
    let rubricScore = 80;
    let rubricSummary = '';

    if (TickerChartModel && typeof TickerChartModel.evaluateChartRubric === 'function') {
      const atrInfo = typeof TickerChartModel.calculateAtr === 'function' ? TickerChartModel.calculateAtr(candles, 21) : null;
      const latestAtr = atrInfo?.latestAtr ?? null;
      const latestAtrPct = atrInfo?.latestAtrPct ?? null;

      const tickerData = {
        tickerInfo: {
          symbol: sym,
          name: item.name || sym,
          price: latestClose
        },
        trigger: {
          hasTrigger: true,
          id: trigger.id,
          name: trigger.name,
          grade: trigger.grade === 'A+' ? 'A' : (trigger.grade || 'A'),
          entry,
          stop
        },
        relativeStrength: {
          score: rsScore,
          classification: rsClass.label
        },
        marketCycle: {
          regime: 'healthy',
          description: 'Positivo'
        },
        trend: {
          status: 'Alta',
          priceAboveSma7,
          sma7AboveSma200,
          priceAboveSma200,
          sma200SlopeState: sma200SlopeInfo.state
        },
        volatility: {
          atr21: latestAtr,
          atrPct: latestAtrPct
        },
        indicators: {
          atr21: latestAtr,
          atrPct: latestAtrPct,
          sma7: latestSma7,
          sma200: latestSma200
        },
        fundamentals: item.fundamentals || (
          (market === 'IFIX' || item.assetClass === 'fii' || /11$/.test(sym))
            ? { available: false, status: 'neutral', evaluation: 'Neutro' }
            : undefined
        )
      };

      const activePolicy = policy || (typeof window !== 'undefined' ? (window.riskPolicyState || window.tradingRubricPolicy) : undefined);
      const evalRubric = TickerChartModel.evaluateChartRubric(tickerData, activePolicy);
      if (evalRubric && evalRubric.finalGrade) {
        // Regra do sistema: A+ não existe e D é bloqueado
        grade = evalRubric.finalGrade === 'A+' ? 'A' : evalRubric.finalGrade;
        rubricScore = evalRubric.score;
        rubricSummary = evalRubric.summaryText;
      }
    }

    const approvalReason = `Aprovado: Ciclo Positivo, SMA 200 ascendente (+${sma200SlopeInfo.slope}), Força Relativa líder (${rsScore}), Liquidez adequada (${tradesCount.toLocaleString('pt-BR')} neg/dia) e gatilho ${triggerLabel} confirmado.`;

    const readyItem = {
      symbol: sym,
      name: cleanCompanyName(sym, item.name),
      fullName: String(item.name || sym).trim(),
      logoUrl: resolveAssetLogoUrl(sym),
      grade,
      rubricScore,
      rubricSummary,
      market,
      sector,
      rawSector: String(item.sector || '').trim(),
      rsScore: rsClass.score,
      rsLabel: rsClass.label,
      rsTier: rsClass.tier,
      rs3m: Number.isFinite(Number(item.m3)) ? Number(Number(item.m3).toFixed(1)) : null,
      marketCycle: 'Ciclo Positivo',
      marketCycleState: 'healthy',
      marketCycleStatus: 'Positivo',
      isMarketCycleApproved: true,
      trend: 'Alinhada',
      trendFormula: 'SMA 200 Ascendente',
      price: latestClose,
      sma7: latestSma7,
      sma200: latestSma200,
      sma200Slope: sma200SlopeInfo.slope,
      sma200SlopeState: sma200SlopeInfo.state,
      sma200SlopeLabel: sma200SlopeInfo.label,
      isStructureApproved: true,
      priceVsSma200,
      priceAboveSma200,
      priceVsSma7,
      priceAboveSma7,
      sma7VsSma200,
      sma7AboveSma200,
      stochastic: stochData,
      stochK: stochData?.currentK != null ? Number(stochData.currentK) : null,
      stochD: stochData?.currentD != null ? Number(stochData.currentD) : null,
      stochStatus: stochData?.statusLabel || 'Normal',
      isOversold: Boolean(stochData?.isOversold),
      triggerId: trigger.id,
      triggerName: triggerLabel,
      triggerRawName: trigger.name,
      triggerDescription: trigger.description || '',
      entry,
      stop,
      stopPct,
      rr,
      status: 'Pronto para entrada',
      liquidity: liquidityResult,
      liquidityEligible: true,
      financialVolume: avgDailyVolume,
      financialVolumeFormatted: avgDailyVolumeCompact,
      tradesCount,
      dailyTrades: tradesCount,
      lastCandleDate: latestCandle.time || null,
      lastPrice: latestClose,
      reason: approvalReason,
      approvalReason,
      rejectionReason: null
    };

    return {
      symbol: sym,
      market,
      sector,
      isEligible: true,
      isApproved: true,
      failedFilter: null,
      marketCycle: 'Ciclo Positivo',
      marketCycleState: 'healthy',
      marketCycleStatus: 'Positivo',
      isMarketCycleApproved: true,
      price: latestClose,
      sma7: latestSma7,
      sma200: latestSma200,
      sma200Slope: sma200SlopeInfo.slope,
      sma200SlopeState: sma200SlopeInfo.state,
      sma200SlopeLabel: sma200SlopeInfo.label,
      isStructureApproved: true,
      priceVsSma200,
      priceAboveSma200,
      priceVsSma7,
      priceAboveSma7,
      sma7VsSma200,
      sma7AboveSma200,
      rsScore: rsClass.score,
      rsLabel: rsClass.label,
      isRsApproved: true,
      financialVolume: avgDailyVolume,
      financialVolumeFormatted: avgDailyVolumeCompact,
      dailyTrades: tradesCount,
      tradesCount,
      isLiquidityApproved: true,
      triggerId: trigger.id,
      triggerName: triggerLabel,
      hasTrigger: true,
      isTriggerApproved: true,
      entry,
      stop,
      stopPct,
      rr,
      grade,
      rubricScore,
      reason: approvalReason,
      approvalReason,
      rejectionReason: null,
      readyItem
    };
  }

  /**
   * Avalia estritamente se um ativo cumpre TODOS os critérios obrigatórios para entrada no gráfico Diário.
   * Retorna os dados completos do ativo quando aprovado ou null quando reprovado.
   */
  function evaluateAssetReadiness(item, candles, marketCycleState = 'healthy', policy, options = {}) {
    const audit = auditAssetOpportunity(item, candles, marketCycleState, policy);
    if (options && options.returnAudit) {
      return audit;
    }
    return audit.isEligible ? audit.readyItem : null;
  }

  /**
   * Filtra a lista de oportunidades prontas pelos controles da tela
   */
  function filterOpportunities(items, filters = {}) {
    if (!Array.isArray(items)) return [];
    const marketFilter = String(filters.market || 'ALL').trim().toUpperCase();
    const sectorFilter = String(filters.sector || 'ALL').trim();
    const triggerFilter = String(filters.trigger || 'ALL').trim();
    const gradeFilter = String(filters.grade || 'ALL').trim().toUpperCase();
    const searchQuery = String(filters.search || '').trim().toLowerCase();
    const priceActionFilter = String(filters.priceAction || 'ALL').trim().toUpperCase();
    const sortBy = String(filters.sortBy || 'DEFAULT').trim().toUpperCase();

    const filtered = items.filter((item) => {
      if (!item || item.status !== 'Pronto para entrada') return false;

      // Salvaguarda mandatória: somente ativos com liquidez comprovada são exibidos
      if (item.liquidity && item.liquidity.isEligible === false) {
        return false;
      }
      if (item.liquidityEligible === false || item.liquidityBlocked === true) {
        return false;
      }
      const trCount = Number(item.tradesCount ?? item.dailyTrades);
      if (Number.isFinite(trCount) && trCount < 500) {
        return false;
      }

      // Salvaguarda: ativos com ciclo individual ou marcação explícita em transição/defensivo são excluídos
      const cycleState = String(item.marketCycleState || item.cycleState || '').trim().toLowerCase();
      if (cycleState === 'transition' || cycleState === 'defensive' || cycleState === 'riskoff') {
        return false;
      }

      if (marketFilter !== 'ALL' && String(item.market || '').toUpperCase() !== marketFilter) {
        return false;
      }

      if (sectorFilter !== 'ALL' && item.sector !== sectorFilter && item.rawSector !== sectorFilter) {
        return false;
      }

      if (
        triggerFilter !== 'ALL' &&
        item.triggerId !== triggerFilter &&
        item.triggerName !== triggerFilter &&
        item.triggerRawName !== triggerFilter
      ) {
        return false;
      }

      if (gradeFilter !== 'ALL' && String(item.grade || '').toUpperCase() !== gradeFilter) {
        return false;
      }

      if (priceActionFilter !== 'ALL') {
        const pa = item.priceAction || null;
        const paKey = String(pa?.classificationKey || (pa?.insufficientData || pa?.score === null || pa?.score === undefined ? 'DADOS_INSUFICIENTES' : '')).toUpperCase();
        const paLabel = String(pa?.classification || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, '_');
        if (paKey !== priceActionFilter && paLabel !== priceActionFilter) {
          return false;
        }
      }

      if (searchQuery) {
        const symMatch = String(item.symbol || '').toLowerCase().includes(searchQuery);
        const nameMatch = String(item.name || '').toLowerCase().includes(searchQuery);
        const fullMatch = String(item.fullName || '').toLowerCase().includes(searchQuery);
        if (!symMatch && !nameMatch && !fullMatch) return false;
      }

      return true;
    });

    if (sortBy === 'PRICE_ACTION_DESC' || sortBy === 'PRICE_ACTION_ASC') {
      const dir = sortBy === 'PRICE_ACTION_DESC' ? -1 : 1;
      return filtered.slice().sort((a, b) => {
        const aHas = a?.priceAction && a.priceAction.status === 'OK' && Number.isFinite(Number(a.priceAction.score));
        const bHas = b?.priceAction && b.priceAction.status === 'OK' && Number.isFinite(Number(b.priceAction.score));
        if (aHas && !bHas) return -1;
        if (!aHas && bHas) return 1;
        if (aHas && bHas) {
          const diff = Number(a.priceAction.score) - Number(b.priceAction.score);
          if (diff !== 0) return diff * dir;
        }
        return (Number(b?.rsScore || 0) - Number(a?.rsScore || 0)) || String(a?.symbol || '').localeCompare(String(b?.symbol || ''));
      });
    }

    return filtered;
  }

  /**
   * Extrai opções únicas de setores e gatilhos presentes nos ativos prontos
   */

  /**
   * Avalia a condição e distância de sobrevenda pelo IFR(2).
   */
  function calculateVolatilityStatus(ifr2, oversoldLevel = 10) {
    const val = Number(ifr2);
    const lvl = Number(oversoldLevel) || 10;
    if (!Number.isFinite(val)) {
      return {
        code: 'NO_OPPORTUNITY',
        status: 'SEM OPORTUNIDADE',
        label: 'Sem Oportunidade',
        distance: 0,
        sortPriority: 3
      };
    }
    const distance = Number((val - lvl).toFixed(2));
    if (val <= lvl) {
      return {
        code: 'OVERSOLD',
        status: 'SOBREVENDA',
        label: 'Sobrevenda',
        distance,
        sortPriority: 1
      };
    }
    if (val <= 20) {
      return {
        code: 'NEAR_OVERSOLD',
        status: 'PRÓXIMO DA SOBREVENDA',
        label: 'Próximo da Sobrevenda',
        distance,
        sortPriority: 2
      };
    }
    return {
      code: 'NO_OPPORTUNITY',
      status: 'SEM OPORTUNIDADE',
      label: 'Sem Oportunidade',
      distance,
      sortPriority: 3
    };
  }

  /**
   * Filtra as oportunidades de Volatility Trading (IFR 2)
   */
  function filterVolatilityOpportunities(items, filters = {}) {
    if (!Array.isArray(items)) return [];
    const marketFilter = String(filters.market || 'ALL').trim().toUpperCase();
    const statusFilter = String(filters.volatilityStatus || filters.status || 'SOBREVENDA').trim().toUpperCase();
    const searchQuery = String(filters.search || '').trim().toLowerCase();

    return items.filter((item) => {
      if (!item) return false;
      if (item.strategyType && item.strategyType !== 'VOLATILITY_TRADING') return false;

      // Salvaguarda mandatória: somente ativos com liquidez aprovada
      if (item.liquidity && item.liquidity.isEligible === false) return false;
      if (item.liquidityEligible === false || item.liquidityApproved === false) return false;

      // 1. Filtro de Mercado
      if (marketFilter !== 'ALL') {
        const itemMarket = String(item.market || item.marketCategory || '').trim().toUpperCase();
        if (itemMarket !== marketFilter) return false;
      }

      // 2. Filtro de Status IFR2
      if (statusFilter !== 'ALL') {
        const itemStatus = String(item.status || item.statusCode || '').trim().toUpperCase();
        if (statusFilter === 'SOBREVENDA' || statusFilter === 'OVERSOLD') {
          if (itemStatus !== 'SOBREVENDA' && itemStatus !== 'OVERSOLD') return false;
        } else if (statusFilter.includes('PRÓXIMO') || statusFilter === 'NEAR_OVERSOLD') {
          if (!itemStatus.includes('PRÓXIMO') && itemStatus !== 'NEAR_OVERSOLD') return false;
        } else if (statusFilter.includes('SEM OPORTUNIDADE') || statusFilter === 'NO_OPPORTUNITY') {
          if (!itemStatus.includes('SEM OPORTUNIDADE') && itemStatus !== 'NO_OPPORTUNITY') return false;
        }
      }

      // 3. Busca por Ticker ou Nome
      if (searchQuery) {
        const sym = String(item.symbol || '').toLowerCase();
        const name = String(item.name || '').toLowerCase();
        if (!sym.includes(searchQuery) && !name.includes(searchQuery)) {
          return false;
        }
      }

      return true;
    });
  }

  function extractFilterOptions(items) {
    const list = Array.isArray(items) ? items : [];
    const sectors = [...new Set(list.map((i) => i.sector).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const triggersMap = new Map();
    for (const item of list) {
      if (item.triggerId && item.triggerName && !triggersMap.has(item.triggerId)) {
        triggersMap.set(item.triggerId, item.triggerName);
      }
    }
    const triggers = [...triggersMap.entries()].map(([id, name]) => ({ id, name }));
    const gradesSet = new Set(list.map((i) => String(i.grade || '').trim().toUpperCase()).filter(Boolean));
    const gradeOrder = ['A', 'B', 'C', 'D'];
    const presentGrades = gradeOrder.filter((g) => gradesSet.has(g));
    const grades = presentGrades.length > 0 ? presentGrades : ['A', 'B', 'C', 'D'];

    return {
      markets: ['IBOV', 'IFIX', 'BDRs'],
      sectors,
      triggers,
      grades
    };
  }

  const STORAGE_KEY_SELECTION = 'healthy-trend-radar-selection-v1';

  function normalizeTicker(val) {
    if (!val) return '';
    const clean = String(val).trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(clean)) return '';
    return clean;
  }

  function isSelected(selectedTickers, symbol) {
    const sym = normalizeTicker(symbol);
    if (!sym || !Array.isArray(selectedTickers)) return false;
    return selectedTickers.includes(sym);
  }

  function addSelection(selectedTickers, symbol) {
    const list = Array.isArray(selectedTickers) ? [...selectedTickers] : [];
    const sym = normalizeTicker(symbol);
    if (!sym) return list;
    if (!list.includes(sym)) {
      list.push(sym);
    }
    return list;
  }

  function removeSelection(selectedTickers, symbol) {
    const list = Array.isArray(selectedTickers) ? [...selectedTickers] : [];
    const sym = normalizeTicker(symbol);
    if (!sym) return list;
    return list.filter((s) => s !== sym);
  }

  function toggleSelection(selectedTickers, symbol) {
    if (isSelected(selectedTickers, symbol)) {
      return removeSelection(selectedTickers, symbol);
    }
    return addSelection(selectedTickers, symbol);
  }

  function clearSelection() {
    return [];
  }

  function formatDateIso(dateObj = new Date()) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  /**
   * Gera o conteúdo CSV para importação direta no Nelogica Profit Chart.
   * Formato padrão: lista de tickers limpos, um por linha, separados por CRLF,
   * sem cabeçalho (para evitar que o Profit tente carregar o ticker "ATIVO" ou "TICKER").
   * Nome do arquivo: watchlist_profit_YYYY-MM-DD.csv
   */
  function generateProfitChartCsv(tickers, date = new Date()) {
    const list = Array.isArray(tickers) ? tickers : [];
    const uniqueTickers = [];
    const seen = new Set();

    for (const raw of list) {
      const sym = normalizeTicker(raw);
      if (sym && !seen.has(sym)) {
        seen.add(sym);
        uniqueTickers.push(sym);
      }
    }

    if (uniqueTickers.length === 0) {
      return {
        success: false,
        error: 'Nenhum ativo selecionado para exportação.',
        csvContent: '',
        count: 0,
        filename: ''
      };
    }

    const dateStr = formatDateIso(date);
    const filename = `watchlist_profit_${dateStr}.csv`;
    // Nelogica Profit Chart importa listas de cotações com um ticker por linha (CRLF).
    const csvContent = uniqueTickers.join('\r\n') + '\r\n';

    return {
      success: true,
      filename,
      csvContent,
      count: uniqueTickers.length,
      tickers: uniqueTickers,
      mimeType: 'text/csv;charset=utf-8'
    };
  }

  /**
   * Enriquece os tickers selecionados para exibição nos cards da seção "Minha seleção",
   * buscando informações de preço, variação e setor na lista de oportunidades
   * ou em catálogo/cache prévio para não apagar o card caso o ativo deixe de ser "Pronto para entrada".
   */
  function enrichSelectedItems(selectedTickers, opportunities = [], fallbackCatalog = {}) {
    const list = Array.isArray(selectedTickers) ? selectedTickers : [];
    const oppMap = new Map();
    if (Array.isArray(opportunities)) {
      for (const item of opportunities) {
        if (item && item.symbol) {
          oppMap.set(String(item.symbol).toUpperCase(), item);
        }
      }
    }

    return list.map((raw) => {
      const sym = normalizeTicker(raw);
      const found = oppMap.get(sym);
      if (found) {
        return {
          symbol: sym,
          name: found.name || cleanCompanyName(sym, found.fullName),
          fullName: found.fullName || found.name,
          price: found.lastPrice || found.entry || null,
          change1dPct: found.change1dPct ?? (Number.isFinite(Number(found.changePct)) ? Number(found.changePct) : (Number.isFinite(Number(found.dayChangePct)) ? Number(found.dayChangePct) : null)),
          sector: found.sector || 'Ações B3',
          market: found.market || resolveMarketCategory(found),
          isReady: true,
          triggerName: found.triggerName || null,
          bdrInfo: found.bdrInfo || null,
          hasUpcomingEarnings: Boolean(found.hasUpcomingEarnings),
          earnings: found.earnings || null
        };
      }

      const catalogInfo = fallbackCatalog && fallbackCatalog[sym];
      return {
        symbol: sym,
        name: cleanCompanyName(sym, catalogInfo?.name || sym),
        fullName: catalogInfo?.name || sym,
        price: catalogInfo?.price || null,
        change1dPct: catalogInfo?.change1dPct || null,
        sector: translateSector(catalogInfo?.sector) || 'Ações B3',
        market: catalogInfo?.market || (/(31|32|33|34|35|39)$/.test(sym) ? 'BDRs' : (/11$/.test(sym) ? 'IFIX' : 'IBOV')),
        isReady: false,
        triggerName: null,
        bdrInfo: catalogInfo?.bdrInfo || null,
        hasUpcomingEarnings: Boolean(catalogInfo?.hasUpcomingEarnings),
        earnings: catalogInfo?.earnings || null
      };
    });
  }

  /**
   * Migra tickers salvos da Watchlist legada (localStorage ou backend) para a seleção do Radar,
   * garantindo que nenhum ativo prévio do trader seja perdido.
   */
  function migrateLegacyWatchlist(legacyItems, currentSelection = []) {
    const set = new Set();
    const result = [];

    const existing = Array.isArray(currentSelection) ? currentSelection : [];
    for (const raw of existing) {
      const sym = normalizeTicker(raw);
      if (sym && !set.has(sym)) {
        set.add(sym);
        result.push(sym);
      }
    }

    let migratedCount = 0;
    const legacy = Array.isArray(legacyItems) ? legacyItems : [];
    for (const item of legacy) {
      const tickerVal = typeof item === 'string' ? item : (item?.ticker || item?.symbol);
      const sym = normalizeTicker(tickerVal);
      if (sym && !set.has(sym)) {
        set.add(sym);
        result.push(sym);
        migratedCount++;
      }
    }

    return {
      migratedCount,
      combinedSelection: result
    };
  }

  function isPositiveCycleState(stateVal) {
    const s = String(stateVal || '').trim().toLowerCase();
    return s === 'healthy' || s === 'positive' || s.includes('positivo') || s.includes('expans');
  }

  function resolveMarketCycleId(marketKey) {
    const key = String(marketKey || '').trim().toLowerCase();
    if (key.includes('bdr')) return 'bdr';
    if (key.includes('fii') || key.includes('ifix')) return 'fii';
    if (key.includes('ibov') || key.includes('stock') || key.includes('ac') || key.includes('aç')) return 'stock_b3';
    return 'stock_b3';
  }

  function getActiveMarketName(marketKey) {
    const key = String(marketKey || 'ALL').toUpperCase();
    if (key === 'ALL') return 'Ações B3, BDRs e FIIs';
    if (key === 'IBOV') return 'Ações B3';
    if (key === 'IFIX') return 'FIIs';
    if (key === 'BDRS' || key === 'BDR') return 'BDRs';
    return key;
  }

  function resolveActiveMarketCycle({ marketFilter = 'ALL', marketCycles = {}, generalCycleState = null, snapshotResolver = null } = {}) {
    const cycles = marketCycles || {};
    let cycle = null;
    let resolvedMarketId = resolveMarketCycleId(marketFilter);

    if (marketFilter === 'ALL') {
      cycle = cycles.ALL || null;
      resolvedMarketId = cycle?.marketId || 'stock_b3';
    } else if (marketFilter === 'IBOV') {
      cycle = cycles.IBOV || cycles.stock_b3 || null;
      resolvedMarketId = 'stock_b3';
    } else if (marketFilter === 'IFIX') {
      cycle = cycles.IFIX || cycles.fii || null;
      resolvedMarketId = 'fii';
    } else if (marketFilter === 'BDRs') {
      cycle = cycles.BDRs || cycles.bdr || null;
      resolvedMarketId = 'bdr';
    }

    let rawState = null;
    let score = null;
    let marketName = getActiveMarketName(marketFilter);

    if (cycle && typeof cycle === 'object') {
      rawState = cycle.state;
      score = cycle.score;
      if (cycle.name && marketFilter === 'ALL') {
        marketName = cycle.name;
      }
      if (cycle.marketId) {
        resolvedMarketId = cycle.marketId;
      }
    } else if (typeof cycle === 'string') {
      rawState = cycle;
    }

    // Se ainda não tiver estado direto em marketCycles, tenta snapshot resolver
    if (!rawState && typeof snapshotResolver === 'function') {
      const snap = snapshotResolver(resolvedMarketId);
      if (snap?.classification) {
        rawState = snap.classification;
        if (typeof snap.score === 'number') {
          score = snap.score;
        }
      }
    }

    if (rawState) {
      const isDef = !isPositiveCycleState(rawState);
      return {
        state: isDef ? 'defensive' : 'healthy',
        isDefensive: isDef,
        marketName,
        marketId: resolvedMarketId,
        score: score != null && Number.isFinite(Number(score)) ? Number(score) : (isDef ? 30 : 80)
      };
    }

    // Fallbacks específicos por mercado para nunca herdar o ciclo de Ações B3 erroneamente:
    if (marketFilter === 'IFIX') {
      const snap = typeof snapshotResolver === 'function' ? snapshotResolver('fii') : null;
      const isFiiDef = snap?.classification ? !isPositiveCycleState(snap.classification) : false;
      return {
        state: isFiiDef ? 'defensive' : 'healthy',
        isDefensive: isFiiDef,
        marketName: 'FIIs',
        marketId: 'fii',
        score: snap?.score ?? 87
      };
    }

    if (marketFilter === 'BDRs') {
      const snap = typeof snapshotResolver === 'function' ? snapshotResolver('bdr') : null;
      return {
        state: 'defensive',
        isDefensive: true,
        marketName: 'BDRs',
        marketId: 'bdr',
        score: snap?.score ?? 24
      };
    }

    const isDef = !isPositiveCycleState(generalCycleState || 'healthy');
    return {
      state: isDef ? 'defensive' : 'healthy',
      isDefensive: isDef,
      marketName: getActiveMarketName(marketFilter),
      marketId: resolvedMarketId,
      score: 50
    };
  }

  const BDR_INTERNATIONAL_ALERT_TITLE = 'RADAR DE OPORTUNIDADES — ATENÇÃO AO MERCADO INTERNACIONAL';
  const BDR_INTERNATIONAL_BLOCK_MESSAGE =
    'BDRX em alta, mas o mercado internacional está em baixa. Não opere BDRs neste cenário. ' +
    'Lembre-se: BDR é um espelho do mercado de origem. A alta do BDRX, isoladamente, não representa ' +
    'confirmação para novas compras. Aguarde a melhora do ciclo dos índices internacionais.';

  /**
   * Regra documentada de seleção de índices internacionais relevantes para BDRs:
   * - Grupo BDRs (Radar): consulta S&P 500 (SPY) e Nasdaq-100 (QQQ) pelo Market Regime Engine Diário.
   * - BDR individual: prioriza Nasdaq-100 para ativos listados na NASDAQ e S&P 500 para NYSE/mercado amplo EUA,
   *   mantendo ambos visíveis e o BDRX apenas como indicador complementar.
   */
  function selectRelevantInternationalBenchmarksForBdr(bdrInfo = {}) {
    const exchange = String(bdrInfo?.originExchange || bdrInfo?.exchange || '').trim().toUpperCase();
    if (exchange === 'NASDAQ') {
      return {
        primary: 'nasdaq',
        secondary: 'sp500',
        relevantIds: ['nasdaq', 'sp500'],
        rationale: 'Ativo listado na NASDAQ — Nasdaq-100 como referência prioritária com S&P 500.'
      };
    }
    return {
      primary: 'sp500',
      secondary: 'nasdaq',
      relevantIds: ['sp500', 'nasdaq'],
      rationale: 'Mercado americano (EUA) — S&P 500 e Nasdaq-100 como referências prioritárias para BDRs; BDRX complementar.'
    };
  }

  function daysDiffIso(isoA, isoB) {
    if (!isoA || !isoB) return null;
    const tA = Date.parse(`${String(isoA).slice(0, 10)}T12:00:00Z`);
    const tB = Date.parse(`${String(isoB).slice(0, 10)}T12:00:00Z`);
    if (!Number.isFinite(tA) || !Number.isFinite(tB)) return null;
    return Math.round(Math.abs(tB - tA) / (24 * 60 * 60 * 1000));
  }

  function normalizeBenchmarkSnapshot(raw, defaults, refDate, maxStaleDays) {
    const hasData = Boolean(raw && raw.available !== false && raw.state && raw.state !== 'unavailable');
    const dataAsOf = raw?.dataAsOf ? String(raw.dataAsOf).slice(0, 10) : null;
    const staleDays = (dataAsOf && refDate) ? daysDiffIso(dataAsOf, refDate) : null;
    const isStale = Boolean(raw?.isStale) || (staleDays != null && staleDays > maxStaleDays);
    const isPositive = hasData && !isStale && isPositiveCycleState(raw.state);
    const normalizedState = !hasData || isStale
      ? 'unavailable'
      : (isPositive ? 'healthy' : 'defensive');
    const regimeLabel = !hasData
      ? 'Indisponível'
      : isStale
        ? 'Dados desatualizados'
        : (raw.regimeLabel || (isPositive ? 'Em alta (Favorável)' : 'Em baixa (Defesa)'));

    return {
      id: defaults.id,
      symbol: raw?.symbol || defaults.symbol,
      name: raw?.name || defaults.name,
      role: defaults.role,
      state: normalizedState,
      rawState: raw?.state || null,
      regimeLabel,
      score: Number.isFinite(Number(raw?.score)) ? Number(raw.score) : null,
      dataAsOf,
      available: hasData,
      isStale,
      staleDays,
      isPositive
    };
  }

  /**
   * Regra oficial de confirmação internacional obrigatória para BDRs no Radar de Oportunidades.
   * Reutiliza exclusivamente os regimes já calculados pelo Market Regime Engine (Diário).
   * Não confunde mercado fechado (isMarketClosed) com ciclo de baixa.
   */
  function evaluateBdrInternationalConfirmation({
    bdrx = null,
    sp500 = null,
    nasdaq = null,
    referenceDate = null,
    maxStaleDays = 7,
    isMarketClosed = false
  } = {}) {
    const refDate = referenceDate
      ? String(referenceDate).slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    const bdrxSnap = normalizeBenchmarkSnapshot(
      bdrx,
      { id: 'bdr', symbol: 'BDRX', name: 'BDRX', role: 'COMPLEMENTARY' },
      refDate,
      maxStaleDays
    );
    const sp500Snap = normalizeBenchmarkSnapshot(
      sp500,
      { id: 'sp500', symbol: 'SPY', name: 'S&P 500', role: 'PRIMARY_INTERNATIONAL' },
      refDate,
      maxStaleDays
    );
    const nasdaqSnap = normalizeBenchmarkSnapshot(
      nasdaq,
      { id: 'nasdaq', symbol: 'QQQ', name: 'Nasdaq-100', role: 'PRIMARY_INTERNATIONAL' },
      refDate,
      maxStaleDays
    );

    const intlList = [sp500Snap, nasdaqSnap];
    const hasUnavailableData = intlList.some(i => !i.available);
    const hasStaleData = intlList.some(i => i.isStale);
    const allIntlPositive = intlList.every(i => i.available && !i.isStale && i.isPositive);
    const allIntlNegative = intlList.every(i => i.available && !i.isStale && !i.isPositive);
    const someIntlPositive = intlList.some(i => i.available && !i.isStale && i.isPositive);
    const someIntlNegative = intlList.some(i => i.available && !i.isStale && !i.isPositive);
    const latestIntlDate = intlList.map(i => i.dataAsOf).filter(Boolean).sort().pop() || bdrxSnap.dataAsOf || null;

    const preserveOpenPositionsNote =
      'Esta regra trata exclusivamente da liberação de novas compras de BDRs e não impede a gestão de posições já abertas.';

    // 1. Dados internacionais ausentes ou desatualizados -> nunca libera como favorável
    if (hasUnavailableData || hasStaleData) {
      return {
        status: 'UNAVAILABLE',
        allowNewBuys: false,
        effectiveState: 'defensive',
        label: 'CONFIRMAÇÃO INTERNACIONAL INDISPONÍVEL',
        alertTone: 'warn',
        alertTitle: 'RADAR DE OPORTUNIDADES — CONFIRMAÇÃO INTERNACIONAL INDISPONÍVEL',
        alertMessage: hasStaleData
          ? 'Os dados dos índices internacionais de referência (S&P 500 / Nasdaq-100) estão desatualizados. O ambiente de BDRs não está liberado para novas compras até a atualização dos dados.'
          : 'Os dados dos índices internacionais de referência (S&P 500 / Nasdaq-100) estão indisponíveis no momento. O ambiente de BDRs não pode ser sinalizado como favorável sem confirmação internacional.',
        preserveOpenPositionsNote,
        isMarketClosed: Boolean(isMarketClosed),
        bdrx: bdrxSnap,
        internationalIndices: intlList,
        dataAsOf: latestIntlDate,
        hasStaleData,
        hasUnavailableData
      };
    }

    // 2. BDRX em alta, mas índices internacionais relevantes em baixa -> BLOQUEIO DE CENÁRIO + ALERTA OFICIAL
    if (bdrxSnap.isPositive && allIntlNegative) {
      return {
        status: 'BLOCKED_INTERNATIONAL_DOWN',
        allowNewBuys: false,
        effectiveState: 'defensive',
        label: 'DESFAVORÁVEL PARA NOVAS COMPRAS DE BDRs',
        alertTone: 'danger',
        alertTitle: BDR_INTERNATIONAL_ALERT_TITLE,
        alertMessage: BDR_INTERNATIONAL_BLOCK_MESSAGE,
        preserveOpenPositionsNote,
        isMarketClosed: Boolean(isMarketClosed),
        bdrx: bdrxSnap,
        internationalIndices: intlList,
        dataAsOf: latestIntlDate,
        hasStaleData: false,
        hasUnavailableData: false
      };
    }

    // 3. Ambos (BDRX e mercado internacional) em baixa
    if (!bdrxSnap.isPositive && allIntlNegative) {
      return {
        status: 'UNFAVORABLE_ALL_DOWN',
        allowNewBuys: false,
        effectiveState: 'defensive',
        label: 'DESFAVORÁVEL PARA NOVAS COMPRAS DE BDRs',
        alertTone: 'danger',
        alertTitle: BDR_INTERNATIONAL_ALERT_TITLE,
        alertMessage: 'Mercado internacional (S&P 500 e Nasdaq-100) e BDRX estão em ciclo de baixa. Preserve capital e aguarde a retomada dos índices de origem antes de buscar novas compras em BDRs.',
        preserveOpenPositionsNote,
        isMarketClosed: Boolean(isMarketClosed),
        bdrx: bdrxSnap,
        internationalIndices: intlList,
        dataAsOf: latestIntlDate,
        hasStaleData: false,
        hasUnavailableData: false
      };
    }

    // 4. Divergência: índices internacionais divergentes entre si OU internacionais positivos com BDRX fraco
    if ((someIntlPositive && someIntlNegative) || (allIntlPositive && !bdrxSnap.isPositive)) {
      const msg = (allIntlPositive && !bdrxSnap.isPositive)
        ? 'Índices internacionais (S&P 500 e Nasdaq-100) estão favoráveis, mas o BDRX permanece fraco/em baixa (possível pressão cambial USD/BRL). Avalie a divergência com cautela — não presuma confirmação automática para novas compras.'
        : 'Há divergência entre os índices internacionais de referência (S&P 500 e Nasdaq-100). Aguarde alinhamento do mercado de origem antes de liberar novas compras de BDRs.';

      return {
        status: 'DIVERGENCE_EVALUATE',
        allowNewBuys: false,
        effectiveState: 'defensive',
        label: 'DIVERGÊNCIA — AVALIAR COM CAUTELA',
        alertTone: 'warn',
        alertTitle: 'RADAR DE OPORTUNIDADES — DIVERGÊNCIA ENTRE MERCADO INTERNACIONAL E BDRX',
        alertMessage: msg,
        preserveOpenPositionsNote,
        isMarketClosed: Boolean(isMarketClosed),
        bdrx: bdrxSnap,
        internationalIndices: intlList,
        dataAsOf: latestIntlDate,
        hasStaleData: false,
        hasUnavailableData: false
      };
    }

    // 5. Concordância plena (S&P 500 + Nasdaq-100 + BDRX favoráveis e atualizados)
    return {
      status: 'CONFIRMED',
      allowNewBuys: true,
      effectiveState: 'healthy',
      label: 'CONFIRMAÇÃO INTERNACIONAL FAVORÁVEL',
      alertTone: 'good',
      alertTitle: 'Confirmação internacional alinhada para BDRs',
      alertMessage: 'S&P 500, Nasdaq-100 e BDRX estão alinhados em ciclo favorável no gráfico Diário.',
      preserveOpenPositionsNote,
      isMarketClosed: Boolean(isMarketClosed),
      bdrx: bdrxSnap,
      internationalIndices: intlList,
      dataAsOf: latestIntlDate,
      hasStaleData: false,
      hasUnavailableData: false
    };
  }

  const RADAR_STAGE_STATUS = Object.freeze({
    EM_OBSERVACAO: Object.freeze({
      code: 'EM_OBSERVACAO',
      label: 'Em observação',
      description: 'Estrutura em acompanhamento; ainda não há condição completa de cenário ou gatilho.'
    }),
    CONDICAO_IDENTIFICADA: Object.freeze({
      code: 'CONDICAO_IDENTIFICADA',
      label: 'Condição identificada',
      description: 'Estrutura SMA 20/200 alinhada e comportamento de Keltner identificado; aguardando confirmação de gatilho operacional.'
    }),
    GATILHO_CONFIRMADO: Object.freeze({
      code: 'GATILHO_CONFIRMADO',
      label: 'Gatilho confirmado',
      description: 'Estrutura, condição do cenário e gatilho operacional confirmados para avaliação no Novo Trade (não constitui recomendação automática).'
    })
  });

  const SCANNER_DISCLAIMER =
    'O Radar organiza ativos em estágios de leitura (Em observação, Condição identificada, Gatilho confirmado) e não constitui recomendação automática de entrada.';

  /**
   * Classifica um ativo nos dois cenários do Método Ouro e nos 3 estágios de leitura
   * (Em observação | Condição identificada | Gatilho confirmado), usando exclusivamente
   * a hierarquia SMA 200 (Estrutura) -> SMA 20 (Tracking) -> Banda de Keltner (Oscilação).
   *
   * Regras:
   * - Somente classifica Cenário 01 ou Cenário 02 quando os critérios são efetivamente identificáveis.
   * - Nunca trata toque ou rompimento de banda isoladamente como gatilho confirmado.
   * - Nunca usa IFR2/FR2 ou SMA 20.
   * - Nunca transforma o scanner em recomendação automática.
   */
  function classifyGoldenMethodOpportunity(params = {}) {
    const p = params && typeof params === 'object' ? params : {};
    const candles = Array.isArray(p.candles) ? p.candles : [];
    const ctx = p.structureContext || (
      TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.evaluateStructureAndBandContext === 'function' && candles.length > 0
        ? TechnicalAnalysisConfig.evaluateStructureAndBandContext(candles, p.keltnerOptions || {})
        : null
    );

    const rawTrigger = String(p.triggerCode || p.setupTrigger || '').trim().toUpperCase();
    const isLegacyIfr2 = rawTrigger.includes('IFR2') || rawTrigger.includes('FR2');
    const triggerConfirmed = Boolean(p.triggerConfirmed) && !isLegacyIfr2;

    if (!ctx || ctx.structureAlignment === 'INSUFFICIENT_DATA') {
      return {
        scenarioId: null,
        scenarioLabel: null,
        classification: null,
        stage: RADAR_STAGE_STATUS.EM_OBSERVACAO,
        stageCode: RADAR_STAGE_STATUS.EM_OBSERVACAO.code,
        stageLabel: RADAR_STAGE_STATUS.EM_OBSERVACAO.label,
        bandState: ctx ? ctx.bandState : 'INDETERMINADO',
        structureAlignment: ctx ? ctx.structureAlignment : 'INSUFFICIENT_DATA',
        isAutomaticRecommendation: false,
        disclaimer: SCANNER_DISCLAIMER
      };
    }

    const bullishStructure = ctx.structureAlignment === 'BULLISH_ALIGNED';
    let scenarioId = null;
    let scenarioLabel = null;
    let classification = null;

    if (bullishStructure && ctx.bandState === 'CONTRACAO_DENTRO_BANDA') {
      scenarioId = 'CENARIO_01_CONTRACAO_RETOMADA';
      scenarioLabel = 'Cenário 01 — Contração e Retomada';
      classification = 'Volatilidade';
    } else if (bullishStructure && ctx.bandState === 'EXPANSAO_ACIMA_BANDA') {
      scenarioId = 'CENARIO_02_ROMPIMENTO_EXPANSAO';
      scenarioLabel = 'Cenário 02 — Rompimento e Expansão';
      classification = 'Tendência';
    }

    let stage = RADAR_STAGE_STATUS.EM_OBSERVACAO;
    if (scenarioId) {
      const scenarioTriggerMatches =
        (scenarioId === 'CENARIO_01_CONTRACAO_RETOMADA' && (rawTrigger === '123_COMPRA' || rawTrigger === 'INSIDE_BAR' || !rawTrigger)) ||
        (scenarioId === 'CENARIO_02_ROMPIMENTO_EXPANSAO' && (rawTrigger === 'BREAKOUT' || rawTrigger === 'PFR_COMPRA' || !rawTrigger));
      if (triggerConfirmed && scenarioTriggerMatches) {
        stage = RADAR_STAGE_STATUS.GATILHO_CONFIRMADO;
      } else {
        stage = RADAR_STAGE_STATUS.CONDICAO_IDENTIFICADA;
      }
    }

    return {
      scenarioId,
      scenarioLabel,
      classification,
      stage,
      stageCode: stage.code,
      stageLabel: stage.label,
      bandState: ctx.bandState,
      structureAlignment: ctx.structureAlignment,
      triggerCode: isLegacyIfr2 ? null : (rawTrigger || null),
      isAutomaticRecommendation: false,
      disclaimer: SCANNER_DISCLAIMER
    };
  }

  return {
    STORAGE_KEY_SELECTION,
    RADAR_STAGE_STATUS,
    SCANNER_DISCLAIMER,
    classifyGoldenMethodOpportunity,
    BDR_INTERNATIONAL_ALERT_TITLE,
    BDR_INTERNATIONAL_BLOCK_MESSAGE,
    selectRelevantInternationalBenchmarksForBdr,
    evaluateBdrInternationalConfirmation,
    BRAND_LOGOS,
    FALLBACK_PALETTE,
    MARKET_CYCLE_DEFINITION,
    resolveAssetLogoUrl,
    getAssetBrandDetails,
    resolveMarketCategory,
    isFiiSymbol,
    isBdrSymbol,
    STOCK_UNITS_ENDING_IN_11,
    formatTriggerDisplayName,
    classifyRsScore,
    calculateRiskReward,
    calculateSma200Slope,
    detectRadarTriggers,
    auditAssetOpportunity,
    evaluateAssetReadiness,
    filterOpportunities,
    extractFilterOptions,
    translateSector,
    cleanCompanyName,
    normalizeTicker,
    isSelected,
    addSelection,
    removeSelection,
    toggleSelection,
    clearSelection,
    generateProfitChartCsv,
    enrichSelectedItems,
    migrateLegacyWatchlist,
    isPositiveCycleState,
    resolveMarketCycleId,
    getActiveMarketName,
    resolveActiveMarketCycle,
    calculateVolatilityStatus,
    filterVolatilityOpportunities
  };
});
