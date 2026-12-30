(function (root, factory) {
  const catalog = factory();
  if (typeof module === 'object' && module.exports) module.exports = catalog;
  if (root) root.HealthyTrendInstruments = catalog;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const MARKETS = ['Ações', 'Futuros', 'BDR', 'FII', 'Cripto'];
  const INSTRUMENTS = [
    // Base local para que o seletor continue útil enquanto o cache de Força Relativa é atualizado.
    // A lista dinâmica complementa estes instrumentos; a classificação permanece centralizada aqui.
    { symbol: 'WEGE3', name: 'WEG', market: 'Ações' },
    { symbol: 'PETR4', name: 'Petrobras PN', market: 'Ações' },
    { symbol: 'VALE3', name: 'Vale ON', market: 'Ações' },
    { symbol: 'BBAS3', name: 'Banco do Brasil ON', market: 'Ações' },
    { symbol: 'ITUB4', name: 'Itaú Unibanco PN', market: 'Ações' },
    { symbol: 'BBDC4', name: 'Bradesco PN', market: 'Ações' },
    { symbol: 'MGLU3', name: 'Magazine Luiza ON', market: 'Ações' },
    { symbol: 'UGPA3', name: 'Ultrapar ON', market: 'Ações' },
    { symbol: 'PRIO3', name: 'PRIO ON', market: 'Ações' },
    { symbol: 'FLRY3', name: 'Fleury ON', market: 'Ações' },
    { symbol: 'WDO', name: 'Mini Dólar', market: 'Futuros' },
    { symbol: 'WIN', name: 'Mini Índice', market: 'Futuros' },
    { symbol: 'CCM', name: 'Milho', market: 'Futuros' },
    { symbol: 'BGI', name: 'Boi Gordo', market: 'Futuros' },
    { symbol: 'ICF', name: 'Café Arábica', market: 'Futuros' },
    { symbol: 'OZ', name: 'Ouro', market: 'Futuros' },
    { symbol: 'DOL', name: 'Dólar Comercial', market: 'Futuros' },
    { symbol: 'IND', name: 'Ibovespa Futuro', market: 'Futuros' },
    { symbol: 'ROXO34', name: 'Nu Holdings', market: 'BDR' },
    { symbol: 'MELI34', name: 'MercadoLibre', market: 'BDR' },
    { symbol: 'M1TA34', name: 'Meta Platforms', market: 'BDR' },
    { symbol: 'NVDC34', name: 'NVIDIA', market: 'BDR' },
    { symbol: 'TSLA34', name: 'Tesla', market: 'BDR' },
    { symbol: 'ITLC34', name: 'Intel', market: 'BDR' },
    { symbol: 'AMZO34', name: 'Amazon', market: 'BDR' },
    { symbol: 'GOGL34', name: 'Alphabet', market: 'BDR' },
    { symbol: 'MSFT34', name: 'Microsoft', market: 'BDR' },
    { symbol: 'M2ST34', name: 'MicroStrategy', market: 'BDR' },
    { symbol: 'SPCX34', name: 'SpaceX / Destiny', market: 'BDR' },
    { symbol: 'TSMC34', name: 'TSMC', market: 'BDR' },
    { symbol: 'P2LT34', name: 'Palantir', market: 'BDR' },
    { symbol: 'ORCL34', name: 'Oracle', market: 'BDR' },
    { symbol: 'MUTC34', name: 'Micron Technology', market: 'BDR' },
    { symbol: 'AAPL34', name: 'Apple', market: 'BDR' },
    { symbol: 'NFLX34', name: 'Netflix', market: 'BDR' },
    { symbol: 'BABA34', name: 'Alibaba', market: 'BDR' },
    { symbol: 'LILY34', name: 'Eli Lilly', market: 'BDR' },
    { symbol: 'A1MD34', name: 'AMD', market: 'BDR' },
    { symbol: 'JPMC34', name: 'JPMorgan Chase', market: 'BDR' },
    { symbol: 'AVGO34', name: 'Broadcom', market: 'BDR' },
    { symbol: 'BOAC34', name: 'Bank of America', market: 'BDR' },
    { symbol: 'C2OI34', name: 'Coinbase', market: 'BDR' },
    { symbol: 'COCA34', name: 'Coca-Cola', market: 'BDR' },
    { symbol: 'BERK34', name: 'Berkshire Hathaway', market: 'BDR' },
    { symbol: 'BKNG34', name: 'Booking Holdings', market: 'BDR' },
    { symbol: 'S2GM34', name: 'Sigma Lithium', market: 'BDR' },
    { symbol: 'NIKE34', name: 'Nike', market: 'BDR' },
    { symbol: 'WALM34', name: 'Walmart', market: 'BDR' },
    { symbol: 'JNJB34', name: 'Johnson & Johnson', market: 'BDR' },
    { symbol: 'DISB34', name: 'Walt Disney', market: 'BDR' },
    { symbol: 'PAGS34', name: 'PagSeguro', market: 'BDR' },
    { symbol: 'CHVX34', name: 'Chevron', market: 'BDR' },
    { symbol: 'ANTH34', name: 'Anthropic', market: 'BDR' },
    { symbol: 'JBSS32', name: 'JBS N.V.', market: 'BDR' },
    { symbol: 'INBR34', name: 'Inter & Co', market: 'BDR' },
    { symbol: 'XPBR31', name: 'XP Inc.', market: 'BDR' },
    { symbol: 'AURA33', name: 'Aura Minerals', market: 'BDR' },
    { symbol: 'STOC34', name: 'StoneCo', market: 'BDR' },
    { symbol: 'BSOX39', name: 'iShares Semiconductor ETF', market: 'BDR' },
    { symbol: 'SKHY34', name: 'SK hynix', market: 'BDR' },
    { symbol: 'M1RN34', name: 'Moderna', market: 'BDR' },
    { symbol: 'IBIT39', name: 'iShares Bitcoin Trust', market: 'BDR' },
    { symbol: 'ASML34', name: 'ASML Holding', market: 'BDR' },
    { symbol: 'M2RV34', name: 'Marvell Technology', market: 'BDR' },
    { symbol: 'BTLT39', name: 'iShares 20+ Year Treasury Bond ETF', market: 'BDR' },
    { symbol: 'UNHH34', name: 'UnitedHealth Group', market: 'BDR' },
    { symbol: 'C2RW34', name: 'CrowdStrike', market: 'BDR' },
    { symbol: 'BCPX39', name: 'Global X Copper Miners ETF', market: 'BDR' },
    { symbol: 'BIEI39', name: 'iShares 3-7 Year Treasury Bond ETF', market: 'BDR' },
    { symbol: 'D1EL34', name: 'Dell Technologies', market: 'BDR' },
    { symbol: 'BSIL39', name: 'Global X Silver Miners ETF', market: 'BDR' },
    { symbol: 'N1OW34', name: 'ServiceNow', market: 'BDR' },
    { symbol: 'BURA39', name: 'Global X Uranium ETF', market: 'BDR' },
    { symbol: 'DOLL39', name: 'iShares 0-3 Month Treasury Bond ETF', market: 'BDR' },
    { symbol: 'P2AN34', name: 'Palo Alto Networks', market: 'BDR' },
    { symbol: 'HGLG11', name: 'CSHG Logística', market: 'FII' },
    { symbol: 'KNRI11', name: 'Kinea Renda Imobiliária', market: 'FII' },
    { symbol: 'VISC11', name: 'Vinci Shopping Centers', market: 'FII' },
    { symbol: 'XPLG11', name: 'XP Log', market: 'FII' },
    { symbol: 'BTLG11', name: 'BTG Pactual Logística', market: 'FII' },
    { symbol: 'XPML11', name: 'XP Malls', market: 'FII' },
    { symbol: 'MXRF11', name: 'Maxi Renda', market: 'FII' },
    { symbol: 'KNCR11', name: 'Kinea Rendimentos Imobiliários', market: 'FII' },
    { symbol: 'KNIP11', name: 'Kinea Índices de Preços', market: 'FII' },
    { symbol: 'HGBS11', name: 'Hedge Brasil Shopping', market: 'FII' },
    { symbol: 'TRXF11', name: 'TRX Real Estate', market: 'FII' },
    { symbol: 'CPTS11', name: 'Capitânia Securities II', market: 'FII' },
    { symbol: 'ALZR11', name: 'Alianza Trust Renda Imobiliária', market: 'FII' },
    { symbol: 'BRCO11', name: 'Bresco Logística', market: 'FII' },
    { symbol: 'VILG11', name: 'Vinci Logística', market: 'FII' },
    { symbol: 'LVBI11', name: 'VBI Logístico', market: 'FII' },
    { symbol: 'KNSC11', name: 'Kinea Securities', market: 'FII' },
    { symbol: 'PVBI11', name: 'VBI Prime Properties', market: 'FII' },
    { symbol: 'TGAR11', name: 'TG Ativo Real', market: 'FII' },
    { symbol: 'BTC', name: 'Bitcoin', market: 'Cripto' },
    { symbol: 'ETH', name: 'Ethereum', market: 'Cripto' },
    { symbol: 'SOL', name: 'Solana', market: 'Cripto' },
  ];

  const normalizeSymbol = value => String(value || '').trim().toUpperCase();
  const normalizeMarket = value => String(value || '').trim();
  const futureFamily = value => {
    const symbol = normalizeSymbol(value);
    const match = symbol.match(/^([A-Z0-9]{2,12}?)(?:FUT|[FGHJKMNQUVXZ]\d{1,2})$/);
    return match ? match[1] : symbol;
  };
  function assetFamily(symbol, market) {
    const normalized = normalizeSymbol(symbol);
    return normalizeMarket(market) === 'Futuros' ? futureFamily(normalized) : normalized;
  }
  function matchesBlacklistRule(tradeAsset, blacklistEntry) {
    const tradeMarket = normalizeMarket(tradeAsset && tradeAsset.market);
    const ruleMarket = normalizeMarket(blacklistEntry && blacklistEntry.market);
    const tradeSymbol = normalizeSymbol(tradeAsset && tradeAsset.symbol);
    const ruleSymbol = normalizeSymbol(blacklistEntry && blacklistEntry.symbol);
    if (!tradeSymbol || !ruleSymbol || !tradeMarket || tradeMarket !== ruleMarket) return false;
    if (tradeSymbol === ruleSymbol) return true;
    if (tradeMarket !== 'Futuros') return false;
    return assetFamily(tradeSymbol, tradeMarket) === assetFamily(ruleSymbol, ruleMarket);
  }
  const normalize = (item, defaultMarket) => {
    const symbol = normalizeSymbol(item && item.symbol);
    if (!symbol) return null;
    return { ...item, symbol, name: String(item.name || symbol).trim(), market: item.market || defaultMarket || '' };
  };
  function forMarket(market, dynamicItems = []) {
    const selected = String(market || '').trim();
    const merged = new Map();
    INSTRUMENTS.concat(dynamicItems.map(item => normalize(item, 'Ações')).filter(Boolean)).forEach(item => {
      if (item.market === selected) merged.set(item.symbol, item);
    });
    return [...merged.values()].sort((left, right) => left.symbol.localeCompare(right.symbol, 'pt-BR'));
  }
  function find(symbol, market, dynamicItems = []) {
    const items = forMarket(market, dynamicItems);
    const exact = items.find(item => item.symbol === normalizeSymbol(symbol));
    if (exact) return exact;
    if (normalizeMarket(market) !== 'Futuros') return null;
    return items.find(item => matchesBlacklistRule({ symbol, market }, item)) || null;
  }
  function belongsToMarket(symbol, market, dynamicItems = []) {
    if (find(symbol, market, dynamicItems)) return true;
    const normSym = normalizeSymbol(symbol);
    const normMkt = normalizeMarket(market);
    if (normMkt === 'FII' && /^[A-Z]{4}11$/.test(normSym)) return true;
    if (normMkt === 'BDR' && /^[A-Z0-9]{4}(31|32|33|34|35|39)$/.test(normSym)) return true;
    return false;
  }

  return { MARKETS, INSTRUMENTS, normalizeSymbol, assetFamily, matchesBlacklistRule, normalize, forMarket, find, belongsToMarket };
});
