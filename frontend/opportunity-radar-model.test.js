const test = require('node:test');
const assert = require('node:assert/strict');
const OpportunityRadarModel = require('./opportunity-radar-model');

function generateUptrendWithInsideBar() {
  const candles = [];
  let price = 30.0;
  for (let i = 0; i < 35; i++) {
    price += 0.35;
    candles.push({
      time: `2026-09-${String((i % 28) + 1).padStart(2, '0')}`,
      open: Number((price - 0.2).toFixed(2)),
      high: Number((price + 0.4).toFixed(2)),
      low: Number((price - 0.3).toFixed(2)),
      close: Number((price + 0.1).toFixed(2)),
      volume: 1000000,
      trades: 2500
    });
  }
  // Mother bar
  candles.push({
    time: '2026-10-15',
    open: 41.0,
    high: 43.0,
    low: 40.5,
    close: 42.5,
    volume: 1500000,
    trades: 3500
  });
  // Inside Bar above EMA 9 and EMA 30
  candles.push({
    time: '2026-10-16',
    open: 41.8,
    high: 42.6,
    low: 41.2,
    close: 42.2,
    volume: 1200000,
    trades: 3200
  });
  return candles;
}

test('OpportunityRadarModel.resolveMarketCategory classifica corretamente em IBOV, IFIX ou BDRs', () => {
  assert.equal(
    OpportunityRadarModel.resolveMarketCategory({ symbol: 'PETR4', sector: 'Energy Minerals', assetClass: 'stock_ibov' }),
    'IBOV'
  );
  assert.equal(
    OpportunityRadarModel.resolveMarketCategory({ symbol: 'HGLG11', sector: 'Logística', assetClass: 'fii' }),
    'IFIX'
  );
  assert.equal(
    OpportunityRadarModel.resolveMarketCategory({ symbol: 'AAPL34', sector: 'Tecnologia', assetClass: 'bdr' }),
    'BDRs'
  );
  assert.equal(
    OpportunityRadarModel.resolveMarketCategory({ symbol: 'NVDC34', sector: 'Tecnologia' }),
    'BDRs'
  );

  // FIIs e Fiagros terminados em 11 (mesmo sem assetClass explícito ou com market legado incorreto) devem ser IFIX
  const fiis = ['HCTR11', 'RBRF11', 'XBCI11', 'VCRA11', 'RURA11', 'XPCA11', 'TRXF11', 'TEPP11', 'QBTC11'];
  for (const sym of fiis) {
    assert.equal(OpportunityRadarModel.resolveMarketCategory({ symbol: sym }), 'IFIX', `${sym} deve ser IFIX`);
    assert.equal(OpportunityRadarModel.resolveMarketCategory({ symbol: sym, market: 'IBOV' }), 'IFIX', `${sym} mesmo com market=IBOV corrompido deve ser IFIX`);
    assert.equal(OpportunityRadarModel.resolveMarketCategory(sym), 'IFIX', `String ${sym} deve ser IFIX`);
  }

  // Units de Ações da B3 terminadas em 11 devem ser IBOV (Ações)
  const stockUnits = ['BPAC11', 'KLBN11', 'TAEE11', 'SANB11', 'ALUP11', 'CPLE11', 'ENGI11', 'SAPR11', 'BRBI11'];
  for (const sym of stockUnits) {
    assert.equal(OpportunityRadarModel.resolveMarketCategory({ symbol: sym }), 'IBOV', `Unit ${sym} deve ser IBOV`);
    assert.equal(OpportunityRadarModel.resolveMarketCategory(sym), 'IBOV', `String unit ${sym} deve ser IBOV`);
  }
});

test('OpportunityRadarModel.evaluateAssetReadiness aprova apenas ativo que cumpre todos os critérios e tem gatilho confirmado', () => {
  const candles = generateUptrendWithInsideBar();
  const asset = {
    symbol: 'PETR4',
    name: 'PETROLEO BRASILEIRO S.A. PETROBRAS',
    sector: 'Energy Minerals',
    score: 92,
    m3: 24.5,
    assetClass: 'stock_ibov'
  };

  const result = OpportunityRadarModel.evaluateAssetReadiness(asset, candles, 'healthy');
  assert.ok(result, 'Ativo que cumpre todos os critérios deve ser retornado como pronto');
  assert.equal(result.symbol, 'PETR4');
  assert.equal(result.name, 'Petrobras');
  assert.equal(result.market, 'IBOV');
  assert.equal(result.rsScore, 92);
  assert.equal(result.rsLabel, 'Líder');
  assert.ok(['A', 'B', 'C', 'D'].includes(result.grade), 'Deve calcular Grade oficial via motor da Rubric');
  assert.equal(result.marketCycle, 'Ciclo Positivo');
  assert.equal(result.trend, 'Alinhada');
  assert.equal(result.triggerName, 'Inside Bar');
  assert.equal(result.entry, 42.61);
  assert.equal(result.stop, 40.49); // Regra mandatória: 0,01 abaixo da mínima da barra-mãe (40.5 - 0.01 = 40.49); NUNCA no candle da Inside Bar (41.19)
  assert.ok(result.rr >= 2.0);
  assert.equal(result.status, 'Pronto para entrada');
});

test('OpportunityRadarModel.evaluateAssetReadiness rejeita ativo sem gatilho, com RS <= 80 ou em ciclo defensivo', () => {
  const candles = generateUptrendWithInsideBar();
  const asset = {
    symbol: 'VALE3',
    name: 'VALE S.A.',
    sector: 'Non-Energy Minerals',
    score: 85,
    assetClass: 'stock_ibov'
  };

  // Rejeita ciclo defensivo
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness(asset, candles, 'defensive'), null);
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness(asset, candles, 'riskoff'), null);

  // Rejeita ciclo em transição (somente Ciclo Positivo é aceito no Radar de Oportunidades)
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness(asset, candles, 'transition'), null);
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness(asset, candles, 'Em Transição'), null);
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness({ ...asset, marketCycleState: 'transition' }, candles, 'healthy'), null);
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness({ ...asset, cycle: 'Em Transição' }, candles, 'healthy'), null);
  // Rejeita RS menor ou igual a 80 (exigência estrita de RS > 80)
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness({ ...asset, score: 80 }, candles, 'healthy'), null);
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness({ ...asset, score: 79 }, candles, 'healthy'), null);
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness({ ...asset, score: 70 }, candles, 'healthy'), null);
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness({ ...asset, score: 62 }, candles, 'healthy'), null);

  // Rejeita quando não há candles suficientes
  assert.equal(OpportunityRadarModel.evaluateAssetReadiness(asset, candles.slice(0, 10), 'healthy'), null);
});

test('OpportunityRadarModel.filterOpportunities filtra por Mercado (IBOV, IFIX, BDRs), Setor, Gatilho e Busca', () => {
  const items = [
    {
      symbol: 'PETR4',
      name: 'Petrobras',
      fullName: 'PETROBRAS',
      market: 'IBOV',
      sector: 'Petróleo, Gás e Energia',
      triggerId: 'INSIDE_BAR',
      triggerName: 'Inside Bar',
      grade: 'A',
      status: 'Pronto para entrada'
    },
    {
      symbol: 'HGLG11',
      name: 'Cshg Logística',
      fullName: 'CSHG LOGISTICA FII',
      market: 'IFIX',
      sector: 'Logística',
      triggerId: 'PFR_COMPRA',
      triggerName: 'PFR de Compra',
      grade: 'B',
      status: 'Pronto para entrada'
    },
    {
      symbol: 'AAPL34',
      name: 'Apple',
      fullName: 'APPLE INC BDR',
      market: 'BDRs',
      sector: 'Tecnologia',
      triggerId: '123_COMPRA',
      triggerName: '123 Buy',
      grade: 'B',
      status: 'Pronto para entrada'
    }
  ];

  assert.equal(OpportunityRadarModel.filterOpportunities(items, { market: 'ALL' }).length, 3);
  assert.equal(OpportunityRadarModel.filterOpportunities(items, { market: 'IBOV' }).length, 1);
  assert.equal(OpportunityRadarModel.filterOpportunities(items, { market: 'IFIX' })[0].symbol, 'HGLG11');
  assert.equal(OpportunityRadarModel.filterOpportunities(items, { market: 'BDRs' })[0].symbol, 'AAPL34');
  assert.equal(OpportunityRadarModel.filterOpportunities(items, { grade: 'A' }).length, 1);
  assert.equal(OpportunityRadarModel.filterOpportunities(items, { grade: 'A' })[0].symbol, 'PETR4');
  assert.equal(OpportunityRadarModel.filterOpportunities(items, { grade: 'B' }).length, 2);
  assert.equal(OpportunityRadarModel.filterOpportunities(items, { sector: 'Tecnologia' })[0].symbol, 'AAPL34');
  assert.equal(OpportunityRadarModel.filterOpportunities(items, { trigger: '123 Buy' })[0].symbol, 'AAPL34');
  assert.equal(OpportunityRadarModel.filterOpportunities(items, { search: 'petr' })[0].symbol, 'PETR4');

  // Garante que qualquer item em transição ou defensivo seja sumariamente excluído
  const itemsWithTransition = [
    ...items,
    {
      symbol: 'PAGS34',
      name: 'PagSeguro',
      fullName: 'PAGSEGURO DIGITAL',
      market: 'BDRs',
      sector: 'Tecnologia',
      triggerId: '123_COMPRA',
      triggerName: '123 Buy',
      grade: 'B',
      status: 'Pronto para entrada',
      marketCycle: 'Em Transição',
      marketCycleState: 'transition'
    }
  ];
  const filteredWithoutTransition = OpportunityRadarModel.filterOpportunities(itemsWithTransition, { market: 'ALL' });
  assert.equal(filteredWithoutTransition.length, 3, 'Ativo em ciclo Em Transição não pode aparecer no Radar');
  assert.ok(!filteredWithoutTransition.some(i => i.symbol === 'PAGS34'), 'PAGS34 em transição deve ser excluído');

  const options = OpportunityRadarModel.extractFilterOptions(items);
  assert.ok(Array.isArray(options.grades));
  assert.ok(options.grades.includes('A'));
  assert.ok(options.grades.includes('B'));
  assert.ok(!options.grades.includes('A+'));
});

test('OpportunityRadarModel: gerenciamento de seleção (add, remove, toggle, isSelected, clear) sem duplicatas', () => {
  let selection = [];
  assert.equal(OpportunityRadarModel.isSelected(selection, 'wege3'), false);

  selection = OpportunityRadarModel.addSelection(selection, 'wege3');
  assert.deepEqual(selection, ['WEGE3']);
  assert.equal(OpportunityRadarModel.isSelected(selection, 'WEGE3'), true);
  assert.equal(OpportunityRadarModel.isSelected(selection, 'wege3'), true);

  // Tentativa de duplicata deve ser ignorada
  selection = OpportunityRadarModel.addSelection(selection, 'WEGE3');
  assert.deepEqual(selection, ['WEGE3']);

  // Adiciona mais ativos
  selection = OpportunityRadarModel.addSelection(selection, 'ITUB4');
  selection = OpportunityRadarModel.addSelection(selection, 'SUZB3');
  assert.deepEqual(selection, ['WEGE3', 'ITUB4', 'SUZB3']);

  // Toggle remove se presente
  selection = OpportunityRadarModel.toggleSelection(selection, 'ITUB4');
  assert.deepEqual(selection, ['WEGE3', 'SUZB3']);

  // Toggle adiciona se ausente
  selection = OpportunityRadarModel.toggleSelection(selection, 'PETR4');
  assert.deepEqual(selection, ['WEGE3', 'SUZB3', 'PETR4']);

  // Remove individual
  selection = OpportunityRadarModel.removeSelection(selection, 'WEGE3');
  assert.deepEqual(selection, ['SUZB3', 'PETR4']);

  // Clear zera seleção
  selection = OpportunityRadarModel.clearSelection();
  assert.deepEqual(selection, []);
});

test('OpportunityRadarModel.generateProfitChartCsv exporta tickers no formato Profit Chart (uma linha por ticker, CRLF, sem cabeçalho)', () => {
  const fixedDate = new Date('2026-10-18T15:00:00Z');

  // Caso vazio: bloqueia e retorna erro amigável
  const emptyRes = OpportunityRadarModel.generateProfitChartCsv([], fixedDate);
  assert.equal(emptyRes.success, false);
  assert.equal(emptyRes.count, 0);
  assert.equal(emptyRes.csvContent, '');

  // Caso com ativos válidos e duplicatas acidentais
  const tickers = ['wege3', 'ITUB4', 'SUZB3', 'PETR4', 'itub4', '   '];
  const res = OpportunityRadarModel.generateProfitChartCsv(tickers, fixedDate);

  assert.equal(res.success, true);
  assert.equal(res.count, 4);
  assert.equal(res.filename, 'watchlist_profit_2026-10-18.csv');
  assert.equal(res.mimeType, 'text/csv;charset=utf-8');

  // Formato exato do Profit: um ticker por linha, sem cabeçalho, com quebra CRLF
  assert.equal(res.csvContent, 'WEGE3\r\nITUB4\r\nSUZB3\r\nPETR4\r\n');
});

test('OpportunityRadarModel.enrichSelectedItems preserva informações dos ativos mesmo se saírem da lista de prontas', () => {
  const opportunities = [
    {
      symbol: 'WEGE3',
      name: 'Weg S.A.',
      fullName: 'WEG S.A.',
      entry: 37.42,
      lastPrice: 37.42,
      change1dPct: 2.14,
      sector: 'Bens Industriais',
      market: 'IBOV',
      triggerName: 'Inside Bar'
    }
  ];

  const fallbackCatalog = {
    ITUB4: {
      name: 'Itaú Unibanco',
      price: 32.65,
      change1dPct: 1.20,
      sector: 'Financeiro'
    }
  };

  const selected = ['WEGE3', 'ITUB4'];
  const enriched = OpportunityRadarModel.enrichSelectedItems(selected, opportunities, fallbackCatalog);

  assert.equal(enriched.length, 2);

  // WEGE3 presente no radar
  assert.equal(enriched[0].symbol, 'WEGE3');
  assert.equal(enriched[0].name, 'Weg S.A.');
  assert.equal(enriched[0].price, 37.42);
  assert.equal(enriched[0].change1dPct, 2.14);
  assert.equal(enriched[0].isReady, true);
  assert.equal(enriched[0].triggerName, 'Inside Bar');

  // ITUB4 não presente no radar (mas enriquecido pelo fallback sem sumir)
  assert.equal(enriched[1].symbol, 'ITUB4');
  assert.equal(enriched[1].name, 'Itaú Unibanco');
  assert.equal(enriched[1].price, 32.65);
  assert.equal(enriched[1].sector, 'Financeiro');
  assert.equal(enriched[1].isReady, false);
});

test('OpportunityRadarModel.migrateLegacyWatchlist preserva itens históricos da Watchlist sem duplicar', () => {
  const currentSelection = ['WEGE3'];
  const legacyItems = [
    { ticker: 'TOTS3', name: 'Totvs' },
    { symbol: 'WEGE3' }, // duplicado
    { ticker: 'PRIO3' },
    'ITUB4' // formato string
  ];

  const result = OpportunityRadarModel.migrateLegacyWatchlist(legacyItems, currentSelection);
  assert.equal(result.migratedCount, 3); // TOTS3, PRIO3, ITUB4
  assert.deepEqual(result.combinedSelection, ['WEGE3', 'TOTS3', 'PRIO3', 'ITUB4']);
});

test('OpportunityRadarModel.resolveAssetLogoUrl resolve URLs oficiais de logos de empresas B3 e trata frações', () => {
  assert.equal(
    OpportunityRadarModel.resolveAssetLogoUrl('PETR4'),
    'https://icons.brapi.dev/icons/PETR4.svg'
  );
  assert.equal(
    OpportunityRadarModel.resolveAssetLogoUrl('wege3'),
    'https://icons.brapi.dev/icons/WEGE3.svg'
  );
  assert.equal(
    OpportunityRadarModel.resolveAssetLogoUrl('VALE3'),
    'https://icons.brapi.dev/icons/VALE3.svg'
  );
  assert.equal(
    OpportunityRadarModel.resolveAssetLogoUrl('HGLG11'),
    'https://icons.brapi.dev/icons/HGLG11.svg'
  );
  assert.equal(
    OpportunityRadarModel.resolveAssetLogoUrl('AAPL34'),
    'https://icons.brapi.dev/icons/AAPL34.svg'
  );

  // Normalização de ações fracionárias da B3 (PETR4F -> PETR4)
  assert.equal(
    OpportunityRadarModel.resolveAssetLogoUrl('PETR4F'),
    'https://icons.brapi.dev/icons/PETR4.svg'
  );
  assert.equal(
    OpportunityRadarModel.resolveAssetLogoUrl('VALE3F'),
    'https://icons.brapi.dev/icons/VALE3.svg'
  );

  // Rejeita ticker inválido ou vazio
  assert.equal(OpportunityRadarModel.resolveAssetLogoUrl(''), null);
  assert.equal(OpportunityRadarModel.resolveAssetLogoUrl(null), null);
  assert.equal(OpportunityRadarModel.resolveAssetLogoUrl('XYZ!@#'), null);
});

test('OpportunityRadarModel.getAssetBrandDetails fornece dados de branding e fallback determinístico elegante', () => {
  // Marca pré-cadastrada
  const petr = OpportunityRadarModel.getAssetBrandDetails('PETR4');
  assert.equal(petr.brandText, 'BR');
  assert.equal(petr.bg, '#008542');
  assert.equal(petr.hasCustomBrand, true);

  const itub = OpportunityRadarModel.getAssetBrandDetails('ITUB4');
  assert.equal(itub.brandText, 'itaú');
  assert.equal(itub.bg, '#003399');
  assert.equal(itub.hasCustomBrand, true);

  // Ativo não mapeado diretamente recebe iniciais e paleta determinística
  const fatn = OpportunityRadarModel.getAssetBrandDetails('FATN11');
  assert.equal(fatn.brandText, 'FAT');
  assert.ok(fatn.bg);
  assert.ok(fatn.fg);
  assert.equal(fatn.hasCustomBrand, false);
});

test('OpportunityRadarModel.resolveActiveMarketCycle reflete com fidelidade o ciclo canônico de FIIs (IFIX)', () => {
  const backendCycles = {
    ALL: { state: 'healthy', score: 87, marketId: 'fii', name: 'Todos os Mercados' },
    IBOV: { state: 'defensive', score: 33, marketId: 'stock_b3', name: 'Ações B3 (IBOV)' },
    IFIX: { state: 'healthy', score: 87, marketId: 'fii', name: 'FIIs (IFIX)' },
    BDRs: { state: 'defensive', score: 22, marketId: 'bdr', name: 'BDRs (BDRX)' }
  };

  // 1. IFIX selecionado com backendCycles: NÃO pode ser defensivo, deve ser EXPANSÃO (healthy)
  const fiiActive = OpportunityRadarModel.resolveActiveMarketCycle({
    marketFilter: 'IFIX',
    marketCycles: backendCycles,
    generalCycleState: 'defensive'
  });
  assert.equal(fiiActive.state, 'healthy');
  assert.equal(fiiActive.isDefensive, false);
  assert.equal(fiiActive.marketName, 'FIIs');
  assert.equal(fiiActive.marketId, 'fii');
  assert.equal(fiiActive.score, 87);

  // 2. IBOV selecionado com backendCycles: Deve ser DEFESA (defensive)
  const ibovActive = OpportunityRadarModel.resolveActiveMarketCycle({
    marketFilter: 'IBOV',
    marketCycles: backendCycles,
    generalCycleState: 'defensive'
  });
  assert.equal(ibovActive.state, 'defensive');
  assert.equal(ibovActive.isDefensive, true);
  assert.equal(ibovActive.marketName, 'Ações B3');
  assert.equal(ibovActive.marketId, 'stock_b3');
  assert.equal(ibovActive.score, 33);

  // 3. ALL selecionado quando FIIs está saudável: NÃO pode ser defensivo
  const allActive = OpportunityRadarModel.resolveActiveMarketCycle({
    marketFilter: 'ALL',
    marketCycles: backendCycles,
    generalCycleState: 'defensive'
  });
  assert.equal(allActive.state, 'healthy');
  assert.equal(allActive.isDefensive, false);

  // 4. Compatibilidade com cycles como strings simples ('healthy' / 'defensive')
  const stringCycles = { IFIX: 'healthy', IBOV: 'defensive', ALL: 'healthy' };
  const fiiStringActive = OpportunityRadarModel.resolveActiveMarketCycle({
    marketFilter: 'IFIX',
    marketCycles: stringCycles,
    generalCycleState: 'defensive'
  });
  assert.equal(fiiStringActive.state, 'healthy');
  assert.equal(fiiStringActive.isDefensive, false);
  assert.equal(fiiStringActive.marketName, 'FIIs');

  // 5. Fallback com snapshotResolver (market-cycle-v2 em localStorage)
  const fiiSnapshotActive = OpportunityRadarModel.resolveActiveMarketCycle({
    marketFilter: 'IFIX',
    marketCycles: null,
    generalCycleState: 'defensive',
    snapshotResolver: (id) => id === 'fii' ? { classification: 'healthy', score: 87 } : null
  });
  assert.equal(fiiSnapshotActive.state, 'healthy');
  assert.equal(fiiSnapshotActive.isDefensive, false);
  assert.equal(fiiSnapshotActive.score, 87);

  // 6. Quando IFIX realmente entrar em modo defesa no futuro:
  const fiiDefensive = OpportunityRadarModel.resolveActiveMarketCycle({
    marketFilter: 'IFIX',
    marketCycles: { IFIX: { state: 'defensive', score: 25, marketId: 'fii' } }
  });
  assert.equal(fiiDefensive.state, 'defensive');
  assert.equal(fiiDefensive.isDefensive, true);
  assert.equal(fiiDefensive.score, 25);
});



test('OpportunityRadarModel.calculateVolatilityStatus classifica IFR2 corretamente', () => {
  const oversold = OpportunityRadarModel.calculateVolatilityStatus(8.5, 10);
  assert.equal(oversold.code, 'OVERSOLD');
  assert.equal(oversold.status, 'SOBREVENDA');
  assert.equal(oversold.distance, -1.5);
  assert.equal(oversold.sortPriority, 1);

  const exactOversold = OpportunityRadarModel.calculateVolatilityStatus(10.0, 10);
  assert.equal(exactOversold.code, 'OVERSOLD');
  assert.equal(exactOversold.distance, 0);

  const near = OpportunityRadarModel.calculateVolatilityStatus(14.2, 10);
  assert.equal(near.code, 'NEAR_OVERSOLD');
  assert.equal(near.status, 'PRÓXIMO DA SOBREVENDA');
  assert.equal(near.distance, 4.2);
  assert.equal(near.sortPriority, 2);

  const noOpp = OpportunityRadarModel.calculateVolatilityStatus(45.0, 10);
  assert.equal(noOpp.code, 'NO_OPPORTUNITY');
  assert.equal(noOpp.status, 'SEM OPORTUNIDADE');
  assert.equal(noOpp.distance, 35.0);
  assert.equal(noOpp.sortPriority, 3);
});

test('OpportunityRadarModel.filterVolatilityOpportunities filtra corretamente por Mercado, Condição e Busca', () => {
  const items = [
    { symbol: 'PETR4', name: 'Petrobras', market: 'IBOV', strategyType: 'VOLATILITY_TRADING', statusCode: 'OVERSOLD', status: 'SOBREVENDA', ifr2: 7.5, liquidity: { isEligible: true } },
    { symbol: 'VALE3', name: 'Vale', market: 'IBOV', strategyType: 'VOLATILITY_TRADING', statusCode: 'NEAR_OVERSOLD', status: 'PRÓXIMO DA SOBREVENDA', ifr2: 14.0, liquidity: { isEligible: true } },
    { symbol: 'HGLG11', name: 'CSHG Logística', market: 'IFIX', strategyType: 'VOLATILITY_TRADING', statusCode: 'OVERSOLD', status: 'SOBREVENDA', ifr2: 9.2, liquidity: { isEligible: true } },
    { symbol: 'AAPL34', name: 'Apple BDR', market: 'BDRs', strategyType: 'VOLATILITY_TRADING', statusCode: 'NO_OPPORTUNITY', status: 'SEM OPORTUNIDADE', ifr2: 55.0, liquidity: { isEligible: true } },
    { symbol: 'TOXIC3', name: 'Sem Liquidez', market: 'IBOV', strategyType: 'VOLATILITY_TRADING', statusCode: 'OVERSOLD', status: 'SOBREVENDA', ifr2: 5.0, liquidity: { isEligible: false } }
  ];

  // 1. Sem filtros (ALL) - exclui apenas ilíquido
  const allRes = OpportunityRadarModel.filterVolatilityOpportunities(items, { market: 'ALL', volatilityStatus: 'ALL', search: '' });
  assert.equal(allRes.length, 4);
  assert.ok(!allRes.find(x => x.symbol === 'TOXIC3'), 'Ativo reprovado pelo Liquidity Gate deve ser excluído');

  // 2. Filtro de Mercado (IFIX)
  const ifixRes = OpportunityRadarModel.filterVolatilityOpportunities(items, { market: 'IFIX', volatilityStatus: 'ALL' });
  assert.equal(ifixRes.length, 1);
  assert.equal(ifixRes[0].symbol, 'HGLG11');

  // 3. Filtro de Condição (SOBREVENDA)
  const oversoldRes = OpportunityRadarModel.filterVolatilityOpportunities(items, { market: 'ALL', volatilityStatus: 'SOBREVENDA' });
  assert.equal(oversoldRes.length, 2);
  assert.deepEqual(oversoldRes.map(x => x.symbol), ['PETR4', 'HGLG11']);

  // 4. Busca por Ticker ou Nome
  const searchRes = OpportunityRadarModel.filterVolatilityOpportunities(items, { search: 'petr' });
  assert.equal(searchRes.length, 1);
  assert.equal(searchRes[0].symbol, 'PETR4');
});

// =============================================================================
// TESTES OBRIGATÓRIOS — REVISÃO DAS REGRAS OPERACIONAIS DO RADAR DE OPORTUNIDADES
// =============================================================================

function generateCandlesWithSma200Slope(n, slopeStep, triggerType = 'INSIDE_BAR', tradesCount = 1500) {
  const candles = [];
  let price = 50.0;
  for (let i = 0; i < n; i++) {
    price += slopeStep;
    candles.push({
      time: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
      open: Number((price - 0.2).toFixed(2)),
      high: Number((price + 0.5).toFixed(2)),
      low: Number((price - 0.5).toFixed(2)),
      close: Number(price.toFixed(2)),
      volume: 1000000,
      trades: tradesCount
    });
  }

  if (triggerType === 'INSIDE_BAR') {
    const isFlat = slopeStep === 0;
    // Barra-mãe
    candles.push({
      time: '2026-10-15',
      open: Number((price + (isFlat ? 0 : 0.1)).toFixed(2)),
      high: Number((price + (isFlat ? 2.0 : 2.5)).toFixed(2)),
      low: Number((price - (isFlat ? 2.0 : 0.5)).toFixed(2)),
      close: Number((price + (isFlat ? 0 : 2.0)).toFixed(2)),
      volume: 1500000,
      trades: tradesCount
    });
    // Inside Bar estritamente contido
    candles.push({
      time: '2026-10-16',
      open: Number(price.toFixed(2)),
      high: Number((price + (isFlat ? 1.0 : 2.0)).toFixed(2)),
      low: Number((price - (isFlat ? 1.0 : -0.2)).toFixed(2)),
      close: Number(price.toFixed(2)),
      volume: 1200000,
      trades: tradesCount
    });
  } else if (triggerType === 'PFR') {
    // 3 candles para PFR: menor mínima e fechamento de reversão
    candles.push({ time: '2026-10-14', open: Number((price + 1.0).toFixed(2)), high: Number((price + 1.5).toFixed(2)), low: Number((price - 0.2).toFixed(2)), close: Number((price + 0.8).toFixed(2)), volume: 1000000, trades: tradesCount });
    candles.push({ time: '2026-10-15', open: Number((price + 0.8).toFixed(2)), high: Number((price + 1.0).toFixed(2)), low: Number((price - 0.4).toFixed(2)), close: Number((price + 0.5).toFixed(2)), volume: 1000000, trades: tradesCount });
    candles.push({ time: '2026-10-16', open: Number((price + 0.3).toFixed(2)), high: Number((price + 1.8).toFixed(2)), low: Number((price - 0.9).toFixed(2)), close: Number((price + 1.4).toFixed(2)), volume: 1000000, trades: tradesCount });
  } else if (triggerType === 'NONE') {
    // Continuidade sem Inside Bar nem PFR
    candles.push({ time: '2026-10-15', open: Number((price + 0.5).toFixed(2)), high: Number((price + 1.2).toFixed(2)), low: Number((price - 0.1).toFixed(2)), close: Number((price + 1.0).toFixed(2)), volume: 1000000, trades: tradesCount });
    candles.push({ time: '2026-10-16', open: Number((price + 1.0).toFixed(2)), high: Number((price + 2.0).toFixed(2)), low: Number((price + 0.5).toFixed(2)), close: Number((price + 1.8).toFixed(2)), volume: 1000000, trades: tradesCount });
  }

  return candles;
}

test('1. SMA 200 ascendente + ciclo positivo + gatilho válido = oportunidade elegível', () => {
  const candles = generateCandlesWithSma200Slope(210, 0.1, 'INSIDE_BAR', 1500);
  const asset = { symbol: 'WEGE3', name: 'Weg S.A.', score: 88, assetClass: 'stock_ibov' };

  const audit = OpportunityRadarModel.auditAssetOpportunity(asset, candles, 'healthy');
  assert.equal(audit.isEligible, true);
  assert.equal(audit.isApproved, true);
  assert.equal(audit.failedFilter, null);
  assert.equal(audit.sma200SlopeState, 'ASCENDING');
  assert.equal(audit.sma200SlopeLabel, 'Ascendente');
  assert.ok(audit.sma200Slope > 0);
  assert.equal(audit.triggerName, 'Inside Bar');
  assert.equal(audit.marketCycleStatus, 'Positivo');
  assert.ok(audit.readyItem !== null);
  assert.equal(audit.readyItem.status, 'Pronto para entrada');

  const ready = OpportunityRadarModel.evaluateAssetReadiness(asset, candles, 'healthy');
  assert.ok(ready !== null, 'Deve retornar o ativo pronto para entrada');
  assert.equal(ready.symbol, 'WEGE3');
  assert.equal(ready.sma200SlopeState, 'ASCENDING');
  assert.equal(ready.marketCycle, 'Ciclo Positivo');
});

test('2. SMA 200 descendente + gatilho válido = reprovado', () => {
  const candles = generateCandlesWithSma200Slope(210, -0.1, 'INSIDE_BAR', 1500);
  const asset = { symbol: 'MGLU3', name: 'Magazine Luiza', score: 88, assetClass: 'stock_ibov' };

  const audit = OpportunityRadarModel.auditAssetOpportunity(asset, candles, 'healthy');
  assert.equal(audit.isEligible, false);
  assert.equal(audit.isApproved, false);
  assert.equal(audit.failedFilter, 'STRUCTURE_SMA200');
  assert.equal(audit.sma200SlopeState, 'DESCENDING');
  assert.equal(audit.sma200SlopeLabel, 'Descendente');
  assert.ok(audit.sma200Slope < 0);
  assert.ok(audit.reason.includes('descendente'));

  const ready = OpportunityRadarModel.evaluateAssetReadiness(asset, candles, 'healthy');
  assert.equal(ready, null, 'Ativo com SMA 200 descendente deve ser reprovado');
});

test('3. SMA 200 lateralizada = não elegível como compra confirmada', () => {
  const candles = generateCandlesWithSma200Slope(210, 0.0, 'INSIDE_BAR', 1500);
  const asset = { symbol: 'ABEV3', name: 'Ambev', score: 88, assetClass: 'stock_ibov' };

  const audit = OpportunityRadarModel.auditAssetOpportunity(asset, candles, 'healthy');
  assert.equal(audit.isEligible, false);
  assert.equal(audit.isApproved, false);
  assert.equal(audit.failedFilter, 'STRUCTURE_SMA200');
  assert.equal(audit.sma200SlopeState, 'SIDEWAYS');
  assert.equal(audit.sma200SlopeLabel, 'Lateralizada');
  assert.ok(audit.reason.includes('lateralizada'));

  const ready = OpportunityRadarModel.evaluateAssetReadiness(asset, candles, 'healthy');
  assert.equal(ready, null, 'Ativo com SMA 200 lateralizada não deve ser elegível como compra confirmada');
});

test('4. Mercado em modo defesa = bloqueio de novas entradas', () => {
  const candles = generateCandlesWithSma200Slope(210, 0.1, 'INSIDE_BAR', 1500);
  const asset = { symbol: 'PETR4', name: 'Petrobras', score: 92, assetClass: 'stock_ibov' };

  const audit = OpportunityRadarModel.auditAssetOpportunity(asset, candles, 'defensive');
  assert.equal(audit.isEligible, false);
  assert.equal(audit.isApproved, false);
  assert.equal(audit.failedFilter, 'MARKET_CYCLE');
  assert.ok(audit.reason.includes('modo defesa'));

  const ready = OpportunityRadarModel.evaluateAssetReadiness(asset, candles, 'defensive');
  assert.equal(ready, null, 'Mercado em modo defesa deve bloquear novas compras');
});

test('5. Força Relativa abaixo do critério configurado = reprovado', () => {
  const candles = generateCandlesWithSma200Slope(210, 0.1, 'INSIDE_BAR', 1500);
  const assetLowRs = { symbol: 'VALE3', name: 'Vale', score: 75, assetClass: 'stock_ibov' };

  const audit = OpportunityRadarModel.auditAssetOpportunity(assetLowRs, candles, 'healthy');
  assert.equal(audit.isEligible, false);
  assert.equal(audit.isApproved, false);
  assert.equal(audit.failedFilter, 'RELATIVE_STRENGTH');
  assert.ok(audit.reason.includes('Força Relativa'));

  const ready = OpportunityRadarModel.evaluateAssetReadiness(assetLowRs, candles, 'healthy');
  assert.equal(ready, null, 'RS <= 80 deve ser reprovado');
});

test('6. Quantidade de negócios abaixo do mínimo (500 neg/dia) = reprovado', () => {
  const candlesLowTrades = generateCandlesWithSma200Slope(210, 0.1, 'INSIDE_BAR', 220);
  const asset = { symbol: 'SMTO3', name: 'São Martinho', score: 90, assetClass: 'stock_ibov' };

  const audit = OpportunityRadarModel.auditAssetOpportunity(asset, candlesLowTrades, 'healthy');
  assert.equal(audit.isEligible, false);
  assert.equal(audit.isApproved, false);
  assert.equal(audit.failedFilter, 'LIQUIDITY');
  assert.ok(audit.reason.includes('negócios'));

  const ready = OpportunityRadarModel.evaluateAssetReadiness(asset, candlesLowTrades, 'healthy');
  assert.equal(ready, null, 'Menos de 500 negócios/dia deve ser reprovado');
});

test('7. Ausência de gatilho = não apresentar como oportunidade de entrada', () => {
  const candlesNoTrigger = generateCandlesWithSma200Slope(210, 0.1, 'NONE', 1500);
  const asset = { symbol: 'EQTL3', name: 'Equatorial', score: 91, assetClass: 'stock_ibov' };

  const audit = OpportunityRadarModel.auditAssetOpportunity(asset, candlesNoTrigger, 'healthy');
  assert.equal(audit.isEligible, false);
  assert.equal(audit.isApproved, false);
  assert.equal(audit.failedFilter, 'TRIGGER');
  assert.ok(audit.reason.includes('Ausência de gatilho'));

  const ready = OpportunityRadarModel.evaluateAssetReadiness(asset, candlesNoTrigger, 'healthy');
  assert.equal(ready, null, 'Ausência de gatilho não pode gerar oportunidade');
});

test('8. Gatilho válido sem permissão estrutural (SMA 200 não ascendente) = não apresentar como oportunidade válida', () => {
  const candlesDes = generateCandlesWithSma200Slope(210, -0.2, 'INSIDE_BAR', 1500);
  const asset = { symbol: 'CSNA3', name: 'CSN', score: 89, assetClass: 'stock_ibov' };

  const audit = OpportunityRadarModel.auditAssetOpportunity(asset, candlesDes, 'healthy');
  assert.equal(audit.isEligible, false);
  assert.equal(audit.isStructureApproved, false);
  assert.equal(audit.failedFilter, 'STRUCTURE_SMA200');

  const ready = OpportunityRadarModel.evaluateAssetReadiness(asset, candlesDes, 'healthy');
  assert.equal(ready, null, 'Gatilho sem permissão estrutural não deve ser apresentado como oportunidade');
});

test('9. Preço não precisa obrigatoriamente estar acima da SMA 200 para inclinação ser ascendente e registra separadamente posições', () => {
  // Constrói 220 candles onde SMA 200 é ascendente (+0.125), mas o preço recente (45.0) está abaixo da SMA 200 (50.50)
  const candles = [];
  // 100 candles a 40.0
  for (let i = 0; i < 100; i++) {
    candles.push({ time: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`, open: 40.0, high: 40.5, low: 39.5, close: 40.0, volume: 1000000, trades: 1000 });
  }
  // 100 candles a 60.0
  for (let i = 0; i < 100; i++) {
    candles.push({ time: `2026-05-${String((i % 28) + 1).padStart(2, '0')}`, open: 60.0, high: 61.0, low: 59.0, close: 60.0, volume: 1000000, trades: 1000 });
  }
  // 18 candles de correção a 45.0 (abaixo da SMA 200 que está em ~50.50, mas subindo porque substitui candles de 40.0)
  for (let i = 0; i < 18; i++) {
    candles.push({ time: `2026-09-${String((i % 28) + 1).padStart(2, '0')}`, open: 45.0, high: 45.5, low: 44.5, close: 45.0, volume: 1000000, trades: 1000 });
  }
  // Barra-mãe abaixo da SMA 200
  candles.push({ time: '2026-10-15', open: 45.0, high: 48.0, low: 43.0, close: 45.0, volume: 1500000, trades: 1500 });
  // Inside Bar abaixo da SMA 200
  candles.push({ time: '2026-10-16', open: 45.0, high: 47.0, low: 44.0, close: 45.0, volume: 1200000, trades: 1200 });

  const asset = { symbol: 'RENT3', name: 'Localiza', score: 86, assetClass: 'stock_ibov' };
  const audit = OpportunityRadarModel.auditAssetOpportunity(asset, candles, 'healthy');

  // SMA 200 deve ser ascendente mesmo com o preço abaixo
  assert.equal(audit.sma200SlopeState, 'ASCENDING');
  assert.equal(audit.priceVsSma200, 'Abaixo');
  assert.equal(audit.priceAboveSma200, false);
  assert.equal(audit.isStructureApproved, true);
  assert.equal(audit.isEligible, true);
  assert.ok(audit.readyItem !== null);
  assert.equal(audit.readyItem.priceVsSma200, 'Abaixo');
});

test('10. Transparência completa: campos de auditoria e motivo de aprovação/reprovação', () => {
  const candles = generateCandlesWithSma200Slope(210, 0.1, 'INSIDE_BAR', 1800);
  const asset = { symbol: 'WEGE3', name: 'Weg S.A.', score: 92, assetClass: 'stock_ibov' };

  const audit = OpportunityRadarModel.auditAssetOpportunity(asset, candles, 'healthy');
  assert.ok(audit.marketCycleStatus, 'Deve apresentar situação do ciclo de mercado');
  assert.ok(audit.sma200SlopeLabel, 'Deve apresentar inclinação da SMA 200');
  assert.ok(audit.priceVsSma200, 'Deve apresentar posição do preço vs SMA 200');
  assert.ok(audit.priceVsSma7, 'Deve apresentar posição do preço vs SMA 7');
  assert.equal(audit.rsScore, 92, 'Deve apresentar Força Relativa');
  assert.ok(audit.dailyTrades >= 500, 'Deve apresentar quantidade de negócios');
  assert.equal(audit.triggerName, 'Inside Bar', 'Deve apresentar gatilho identificado');
  assert.ok(['A', 'B', 'C'].includes(audit.grade), 'Deve apresentar Grade oficial (sem A+)');
  assert.ok(audit.reason.includes('Aprovado'), 'Deve conter motivo explícito');
});
