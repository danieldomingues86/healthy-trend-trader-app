/**
 * Ninja Swing Trade — Trade Library Model (Biblioteca de Trades)
 *
 * Lógica pura e testável (sem DOM) para:
 * - Unificar operações registradas (com fotografias automáticas Ativo + Benchmark,
 *   anexos manuais e prints legados) e evidências avulsas do Diário do Trader
 * - Calcular indicadores reais de cobertura fotográfica e integridade visual
 * - Executar busca rápida, filtros combinados, ordenação por valor financeiro/R/data/ativo
 * - Agrupar dinamicamente por mês e ano sem grupos vazios
 */
(function (root, factory) {
  'use strict';
  const benchmarkCfg = typeof module === 'object' && module.exports
    ? require('./trade-benchmark-config')
    : (root && root.TradeBenchmarkConfig);
  const setupCatalog = typeof module === 'object' && module.exports
    ? require('./setup-triggers-catalog')
    : (root && root.SetupTriggersCatalog);
  const api = factory(benchmarkCfg, setupCatalog);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TradeLibraryModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (BenchmarkConfig, SetupCatalog) {
  'use strict';

  const MONTH_NAMES_PT = [
    'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
    'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
  ];

  const DEFAULT_FILTERS = Object.freeze({
    query: '',
    market: '',
    asset: '',
    period: 'all',
    customStart: '',
    customEnd: '',
    strategy: '',
    trigger: '',
    outcome: '',
    visualType: ''
  });

  const SORT_OPTIONS = Object.freeze([
    { id: 'recent', label: 'Mais recentes' },
    { id: 'oldest', label: 'Mais antigas' },
    { id: 'best_money', label: 'Maiores vencedores' },
    { id: 'worst_money', label: 'Maiores perdedores' },
    { id: 'best_r', label: 'Melhor resultado em R' },
    { id: 'worst_r', label: 'Pior resultado em R' },
    { id: 'asset_asc', label: 'Ativo (A–Z)' }
  ]);

  function normalizeText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  function toIsoDate(value) {
    if (!value) return null;
    if (value instanceof Date) {
      return Number.isFinite(value.getTime()) ? value.toISOString().slice(0, 10) : null;
    }
    const raw = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
    const parsed = new Date(raw);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : null;
  }

  function toTimestamp(value) {
    if (!value) return 0;
    if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : 0;
    const raw = String(value).trim();
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00Z`) : new Date(raw);
    return Number.isFinite(parsed.getTime()) ? parsed.getTime() : 0;
  }

  function formatMonthLabel(monthKey) {
    if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return 'SEM DATA';
    const [year, monthStr] = monthKey.split('-');
    const idx = Number(monthStr) - 1;
    const name = MONTH_NAMES_PT[idx] || monthStr;
    return `${name} DE ${year}`;
  }

  function extractTickerFromName(name) {
    const upper = String(name || '').toUpperCase();
    const match = upper.match(/\b[A-Z]{4}\d{1,2}\b/) || upper.match(/\b(WINFUT|WDOFUT|WIN[A-Z]\d{2}|WDO[A-Z]\d{2}|IBOV|BDRX|IFIX|SMLL)\b/);
    return match ? match[0] : null;
  }

  function classifyMarketCategory(market, symbol = '') {
    const m = normalizeText(market);
    const sym = String(symbol || '').trim().toUpperCase();
    if (m.includes('cripto') || m.includes('crypto')) return 'CRYPTO';
    if (m.includes('futur') || m === 'fut') return 'FUT';
    if (
      m.includes('bdr') || m.includes('internac') || m.includes('nasdaq') ||
      m === 'eua' || m === 'us' || m === 'usa' || m === 'nyse' ||
      /^[A-Z0-9]{4}(31|32|33|34|35|39)$/.test(sym)
    ) {
      return 'INTL';
    }
    if (
      m.includes('acao') || m.includes('acoes') || m.includes('fii') ||
      m === 'ibov' || m === 'b3' || m === 'br' || m === 'ifix' || m === 'smll' ||
      /^[A-Z]{4}(3|4|5|6|11)$/.test(sym)
    ) {
      return 'BR';
    }
    return 'OTHER';
  }

  function marketCategoryLabel(code) {
    switch (code) {
      case 'BR': return 'Brasil';
      case 'INTL': return 'Internacional';
      case 'FUT': return 'Futuros';
      case 'CRYPTO': return 'Cripto';
      default: return 'Outros';
    }
  }

  function resolveStrategyInfo(rawStrategy, meta = {}) {
    const raw = String(rawStrategy || meta.operationalScenario || meta.operational_scenario || meta.strategyType || 'TREND_FOLLOWING').trim().toUpperCase();
    if (raw === 'VOLATILITY_TRADING' || raw.includes('VOLATIL') || raw.includes('CONTRACAO')) {
      return { key: 'VOLATILITY_TRADING', label: 'Contração e Retomada' };
    }
    if (raw.includes('ROMPIMENTO') || raw === 'TREND_FOLLOWING') {
      return { key: 'TREND_FOLLOWING', label: 'Trend Following' };
    }
    return { key: raw || 'TREND_FOLLOWING', label: raw || 'Trend Following' };
  }

  function resolveTriggerInfo(trade, meta = {}) {
    const rawKey = trade.setup_trigger || trade.setupTrigger || meta.setupTrigger || trade.setup || '';
    if (!rawKey) return { key: '', label: '' };
    if (SetupCatalog && typeof SetupCatalog.normalizeKey === 'function') {
      const norm = SetupCatalog.normalizeKey(rawKey);
      if (norm) {
        const label = typeof SetupCatalog.getTriggerLabel === 'function'
          ? SetupCatalog.getTriggerLabel(norm, trade.setup || rawKey)
          : norm;
        return { key: norm, label };
      }
    }
    return { key: String(rawKey).trim().toUpperCase(), label: String(trade.setup || rawKey).trim() };
  }

  function computeFallbackTradeFinancials(trade) {
    const events = Array.isArray(trade.events) ? trade.events : [];
    const entryEv = events.find(e => e && e.type === 'entry');
    const entryPrice = Number(entryEv?.price ?? trade.execution_price ?? trade.entry_price ?? 0);
    const stopPrice = Number(entryEv?.stop ?? trade.stop_price ?? 0);
    const qty = Number(entryEv?.qty ?? trade.executed_quantity ?? trade.planned_quantity ?? 0);
    const sign = String(trade.direction || 'long').toLowerCase() === 'short' ? -1 : 1;
    const mult = Number(trade.metadata?.contractMultiplier ?? trade.metadata?.contractMult) > 0
      ? Number(trade.metadata?.contractMultiplier ?? trade.metadata?.contractMult)
      : 1;
    const exits = events.filter(e => e && (e.type === 'peeloff' || e.type === 'close'));
    const isClosed = String(trade.status || '').toLowerCase() === 'closed' || events.some(e => e && e.type === 'close');
    const initialRisk = (entryPrice > 0 && stopPrice > 0 && qty > 0)
      ? Math.abs(entryPrice - stopPrice) * qty * mult
      : 0;

    if (!isClosed && !exits.length) {
      return { result: null, r: null, initialRisk, isClosed: false };
    }
    const result = exits.reduce((sum, ev) => {
      const p = Number(ev.price || 0);
      const q = Number(ev.qty || 0);
      return sum + (p - entryPrice) * sign * q * mult;
    }, 0);
    const r = initialRisk > 0 ? result / initialRisk : null;
    return { result, r, initialRisk, isClosed };
  }

  function extractIsoDateFromFilename(name) {
    const raw = String(name || '');
    const isoMatch = raw.match(/(?:^|[^0-9])(20\d{2})[-_](\d{2})[-_](\d{2})(?=$|[^0-9])/);
    if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    const brMatch = raw.match(/(?:^|[^0-9])(\d{2})[-_](\d{2})[-_](20\d{2})(?=$|[^0-9])/);
    if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
    return null;
  }

  function extractFuturesFamilyRoot(symbol) {
    const sym = String(symbol || '').trim().toUpperCase();
    const match = sym.match(/^(WIN|WDO|IND|DOL|BGI|CCM|ICF)(?:FUT|[FGHJKMNQUVXZ]\d{1,2})?$/);
    return match ? match[1] : null;
  }

  function tickerMatchesAttachment(symbol, attNameUpper, attTicker) {
    if (!symbol || symbol === '—') return false;
    const normAttTicker = String(attTicker || '').trim().toUpperCase();
    if (normAttTicker && normAttTicker === symbol) return true;
    if (attNameUpper.includes(symbol)) return true;
    const fam = extractFuturesFamilyRoot(symbol);
    if (fam && (normAttTicker.startsWith(fam) || new RegExp(`(?:^|[^A-Z0-9])${fam}(?:FUT|[FGHJKMNQUVXZ]\\d{1,2})?(?=$|[^A-Z0-9])`).test(attNameUpper))) {
      return true;
    }
    return false;
  }

  function isDateWithinTradeWindow(candidateIso, openIso, closeIso) {
    if (!candidateIso) return false;
    const candMs = toTimestamp(candidateIso);
    if (!candMs) return false;
    const startIso = openIso || closeIso;
    const endIso = closeIso || openIso;
    if (!startIso) return false;
    const startMs = toTimestamp(startIso) - 2 * 86400000;
    const endMs = toTimestamp(endIso) + 7 * 86400000;
    return candMs >= startMs && candMs <= endMs;
  }

  function resolveTradeDates(trade, analyzed, opPos) {
    const events = Array.isArray(trade?.events) ? trade.events : [];
    const entryEv = events.find(e => e && e.type === 'entry');
    const closeEvents = events.filter(e => e && (e.type === 'close' || e.type === 'peeloff'));
    const lastCloseEv = closeEvents.length ? closeEvents[closeEvents.length - 1] : null;

    const openedAt = analyzed?.openedAt && !Number.isNaN(new Date(analyzed.openedAt).getTime())
      ? new Date(analyzed.openedAt).toISOString()
      : (entryEv?.at || trade.executed_at || trade.created_at || opPos?.openedAt || null);

    const closedAt = analyzed?.closedAt && !Number.isNaN(new Date(analyzed.closedAt).getTime())
      ? new Date(analyzed.closedAt).toISOString()
      : (trade.closed_at || lastCloseEv?.at || opPos?.closedAt || null);

    return {
      openedAt,
      closedAt,
      openIso: toIsoDate(openedAt),
      closeIso: toIsoDate(closedAt)
    };
  }

  function collectPhotosForTrade(trade, { analyzed, opPos, journalRecords = [], usedEvidenceIds }) {
    const meta = trade.metadata && typeof trade.metadata === 'object' ? trade.metadata : {};
    const photos = [];
    const seen = new Set();
    const symbol = String(trade.ticker || trade.asset || '').trim().toUpperCase();
    const tradeIdStr = String(trade.id || '');
    const { openIso, closeIso } = resolveTradeDates(trade, analyzed, opPos);

    const push = (entry) => {
      const key = entry.attachmentId ? `att:${entry.attachmentId}` : (entry.src ? `src:${entry.src}` : null);
      if (!key || seen.has(key)) return;
      seen.add(key);
      photos.push({
        id: entry.id || `ph-${photos.length + 1}`,
        attachmentId: entry.attachmentId || null,
        src: entry.src || null,
        role: entry.role || 'asset',
        origin: entry.origin || 'auto_chart_capture',
        phase: entry.phase || 'entry',
        label: entry.label || 'Fotografia',
        displayTitle: entry.displayTitle || entry.label || symbol,
        name: entry.name || entry.label || symbol,
        date: entry.date || null,
        timeframe: entry.timeframe || null,
        dataSource: entry.dataSource || null
      });
    };

    // 1. Fotografias automáticas / manuais confirmadas em metadata.visualSnapshots
    const vSnaps = Array.isArray(meta.visualSnapshots)
      ? meta.visualSnapshots
      : (Array.isArray(trade.visualSnapshots)
        ? trade.visualSnapshots
        : (Array.isArray(opPos?.visualSnapshots) ? opPos.visualSnapshots : []));

    vSnaps.forEach((snap, idx) => {
      if (!snap || (!snap.attachmentId && !snap.src && !snap.url)) return;
      const role = String(snap.role || 'asset').toLowerCase();
      push({
        id: snap.id || `vs-${idx}`,
        attachmentId: snap.attachmentId || null,
        src: snap.src || snap.url || null,
        role,
        origin: snap.origin || (role === 'manual' ? 'manual_upload' : 'auto_chart_capture'),
        phase: snap.phase || 'entry',
        label: role === 'benchmark' ? `Benchmark · ${snap.symbol || 'Índice'}` : (role === 'manual' ? 'Manual' : `Ativo · ${snap.symbol || symbol}`),
        displayTitle: snap.displayTitle || null,
        name: snap.name || snap.displayTitle || symbol,
        date: snap.captureDate || null,
        timeframe: snap.timeframe || null,
        dataSource: snap.dataSource || null
      });
    });

    // 2. Campos legados diretos (planningScreenshot, entryScreenshot, exitScreenshot, screenshots)
    const directEntry = trade.entryScreenshot || meta.entryScreenshot || meta.entryPhoto;
    const directPlan = trade.planningScreenshot || meta.planningScreenshot || opPos?.planningScreenshot || meta.screenshot;
    const directExit = trade.exitScreenshot || meta.exitScreenshot || meta.exitPhoto;

    if (directEntry) {
      push({ id: 'direct-entry', src: directEntry, role: 'asset', origin: 'manual_upload', phase: 'entry', label: 'Entrada', name: `${symbol} · Entrada`, date: openIso });
    }
    if (directPlan && directPlan !== directEntry) {
      push({ id: 'direct-plan', src: directPlan, role: 'asset', origin: 'manual_upload', phase: 'entry', label: 'Planejamento', name: `${symbol} · Planejamento`, date: openIso });
    }
    if (directExit) {
      push({ id: 'direct-exit', src: directExit, role: 'asset', origin: 'manual_upload', phase: 'exit', label: 'Saída', name: `${symbol} · Saída`, date: closeIso });
    }

    const extraList = Array.isArray(trade.screenshots) ? trade.screenshots : (Array.isArray(meta.screenshots) ? meta.screenshots : []);
    extraList.forEach((s, idx) => {
      if (!s) return;
      if (typeof s === 'string') {
        push({ id: `ex-${idx}`, src: s, role: 'asset', origin: 'manual_upload', phase: 'registro', label: `Registro ${idx + 1}`, name: `${symbol} · Registro ${idx + 1}` });
      } else if (s.url || s.src || s.attachmentId) {
        const role = String(s.role || (s.kind === 'market' ? 'benchmark' : 'asset')).toLowerCase();
        push({
          id: s.id || `ex-${idx}`,
          attachmentId: s.attachmentId || null,
          src: s.url || s.src || null,
          role,
          origin: s.origin || 'manual_upload',
          phase: s.phase || 'registro',
          label: s.label || `Registro ${idx + 1}`,
          name: s.name || s.caption || `${symbol} · Registro ${idx + 1}`,
          date: s.date || null
        });
      }
    });

    // 3. Evidências vinculadas no Diário do Trader (JournalV2Model)
    journalRecords.forEach(record => {
      const linkedTradeIds = Array.isArray(record.technical?.tradeIds) ? record.technical.tradeIds.map(String) : [];
      const recordLinked = tradeIdStr && linkedTradeIds.includes(tradeIdStr);
      const evidenceList = Array.isArray(record.evidence) ? record.evidence : [];
      evidenceList.forEach(att => {
        if (!att || !att.id || !String(att.type || '').startsWith('image/')) return;
        const attNameUpper = String(att.name || '').toUpperCase();
        const attLinkedDirectly = tradeIdStr && att.tradeId && String(att.tradeId) === tradeIdStr;
        const tickerMatched = tickerMatchesAttachment(symbol, attNameUpper, att.ticker);
        const fileDateIso = extractIsoDateFromFilename(att.name);
        const recordDateIso = toIsoDate(record.date);
        const withinWindow = isDateWithinTradeWindow(recordDateIso, openIso, closeIso)
          || isDateWithinTradeWindow(fileDateIso, openIso, closeIso);

        if (attLinkedDirectly || (recordLinked && (tickerMatched || att.kind !== 'market')) || (tickerMatched && withinWindow)) {
          usedEvidenceIds.add(String(att.id));
          const effDate = fileDateIso || recordDateIso;
          const isCloseDay = Boolean(closeIso && effDate && effDate >= closeIso && (!openIso || effDate !== openIso));
          const isExit = /sa[ií]da|exit|close|fechamento/i.test(att.name || '') || isCloseDay;
          const role = att.kind === 'market' ? 'benchmark' : 'asset';
          push({
            id: `j-${att.id}`,
            attachmentId: att.id,
            role,
            origin: att.source === 'ticker-chart-analysis' ? 'auto_chart_capture' : 'manual_upload',
            phase: isExit ? 'exit' : 'entry',
            label: isExit ? 'Saída' : (role === 'benchmark' ? 'Benchmark' : 'Entrada'),
            name: att.name || `${symbol} · Diário`,
            date: effDate || record.date || null
          });
        }
      });
    });

    return photos;
  }

  function evaluateVisualCompleteness(photos, { symbol, market, benchmarkResolver }) {
    const photoCount = photos.length;
    const hasAssetPhoto = photos.some(p => p.role === 'asset' || p.role === 'manual');
    const hasBenchmarkPhoto = photos.some(p => p.role === 'benchmark');

    let benchmarkInfo = { configured: false, benchmarkId: null };
    if (benchmarkResolver && symbol && symbol !== '—') {
      try {
        benchmarkInfo = benchmarkResolver({ symbol, market }) || { configured: false, benchmarkId: null };
      } catch (_) {}
    }

    let visualStatus = 'none';
    let visualBadge = 'Sem fotografia disponível';

    if (photoCount === 0) {
      visualStatus = 'none';
      visualBadge = 'Sem fotografia disponível';
    } else if (hasAssetPhoto && hasBenchmarkPhoto) {
      visualStatus = 'complete';
      visualBadge = 'Ativo + Benchmark';
    } else if (!benchmarkInfo.configured && photoCount >= 1) {
      // Regra de negócio: ativos sem benchmark configurado (ex.: Cripto, BGI, CCM) são completos com 1 fotografia válida
      visualStatus = 'complete';
      visualBadge = photoCount === 1 ? '1 registro visual' : `${photoCount} registros visuais`;
    } else {
      visualStatus = 'incomplete';
      visualBadge = photoCount === 1 ? '1 registro visual' : `${photoCount} registros visuais`;
    }

    const primaryPhoto = photos.find(p => p.role === 'asset')
      || photos.find(p => p.role === 'manual')
      || photos[0]
      || null;

    return {
      photoCount,
      hasAssetPhoto,
      hasBenchmarkPhoto,
      expectsBenchmark: Boolean(benchmarkInfo.configured),
      expectedBenchmarkId: benchmarkInfo.benchmarkId || null,
      visualStatus,
      visualBadge,
      primaryPhoto
    };
  }

  /**
   * Constrói o acervo unificado da Biblioteca de Trades preservando operações registradas
   * e também prints avulsos do Diário do Trader (compatibilidade retroativa total).
   */
  function buildLibraryItems({
    trades = [],
    journalRecords = [],
    operationalPositions = [],
    analyzeTrade = null,
    resolveBenchmark = null,
    instrumentCatalog = null
  } = {}) {
    const benchmarkFn = resolveBenchmark || (BenchmarkConfig && BenchmarkConfig.resolveBenchmark) || null;
    const opById = new Map();
    (Array.isArray(operationalPositions) ? operationalPositions : []).forEach(p => {
      if (p && p.id) opById.set(String(p.id), p);
    });

    const usedEvidenceIds = new Set();
    const items = [];

    // 1. Todas as operações registradas (fechadas e abertas — excluindo drafts cancelados sem execução)
    (Array.isArray(trades) ? trades : []).forEach(trade => {
      if (!trade || !trade.id) return;
      const status = String(trade.status || '').toLowerCase();
      if (status === 'cancelled' || status === 'discarded') return;

      const meta = trade.metadata && typeof trade.metadata === 'object' ? trade.metadata : {};
      const opPos = opById.get(String(trade.id)) || null;
      const symbol = String(trade.ticker || trade.asset || '').trim().toUpperCase() || '—';
      const market = String(trade.market || opPos?.market || '').trim() || 'Ações';
      const marketCategory = classifyMarketCategory(market, symbol);

      let companyName = '';
      if (instrumentCatalog && typeof instrumentCatalog.find === 'function') {
        const inst = instrumentCatalog.find(symbol, market);
        if (inst?.name) companyName = inst.name;
      }
      if (!companyName && Array.isArray(meta.visualSnapshots)) {
        const assetSnap = meta.visualSnapshots.find(s => s && s.role === 'asset' && s.companyName);
        if (assetSnap?.companyName) companyName = assetSnap.companyName;
      }

      const analyzed = typeof analyzeTrade === 'function' ? analyzeTrade(trade) : null;
      const fallbackFin = computeFallbackTradeFinancials(trade);
      const isClosed = status === 'closed' || Boolean(analyzed?.closedAt && !Number.isNaN(new Date(analyzed.closedAt).getTime())) || fallbackFin.isClosed;

      const result = isClosed
        ? (Number.isFinite(Number(analyzed?.result)) ? Number(analyzed.result) : fallbackFin.result)
        : null;
      const r = isClosed
        ? (analyzed && analyzed.r != null && Number.isFinite(Number(analyzed.r)) ? Number(analyzed.r) : fallbackFin.r)
        : null;

      let outcome = 'open';
      if (isClosed && Number.isFinite(result)) {
        if (result > 0) outcome = 'win';
        else if (result < 0) outcome = 'loss';
        else outcome = 'breakeven';
      }

      const strategy = resolveStrategyInfo(trade.strategy_type || trade.strategyType || analyzed?.strategyType, meta);
      const trigger = resolveTriggerInfo(trade, meta);
      const dates = resolveTradeDates(trade, analyzed, opPos);
      const openedAt = dates.openedAt;
      const closedAt = dates.closedAt;
      const referenceDate = closedAt || openedAt || meta.entryDate || null;
      const dateIso = toIsoDate(openedAt || referenceDate);
      const sortTimestamp = toTimestamp(closedAt || openedAt || referenceDate);
      const monthKey = (toIsoDate(referenceDate) || dateIso) ? (toIsoDate(referenceDate) || dateIso).slice(0, 7) : '0000-00';

      const photos = collectPhotosForTrade(trade, { analyzed, opPos, journalRecords, usedEvidenceIds });
      const visual = evaluateVisualCompleteness(photos, { symbol, market, benchmarkResolver: benchmarkFn });

      const searchableText = normalizeText([
        symbol,
        companyName,
        trade.id,
        market,
        marketCategoryLabel(marketCategory),
        strategy.label,
        trigger.label,
        trade.rubric_grade || analyzed?.grade || '',
        dateIso || '',
        meta.thesis || ''
      ].join(' '));

      items.push({
        id: String(trade.id),
        sourceType: 'trade',
        trade,
        analyzed,
        symbol,
        companyName,
        market,
        marketCategory,
        marketCategoryLabel: marketCategoryLabel(marketCategory),
        direction: String(trade.direction || 'long').toLowerCase(),
        status: isClosed ? 'closed' : (status || 'open'),
        isClosed,
        grade: trade.rubric_grade || analyzed?.grade || null,
        score: Number.isFinite(Number(trade.rubric_score ?? analyzed?.score)) ? Number(trade.rubric_score ?? analyzed?.score) : null,
        strategyKey: strategy.key,
        strategyLabel: strategy.label,
        triggerKey: trigger.key,
        triggerLabel: trigger.label || trade.setup || 'Não informado',
        result,
        r,
        outcome,
        openedAt,
        closedAt,
        dateIso,
        sortTimestamp,
        monthKey,
        monthLabel: formatMonthLabel(monthKey),
        timeframe: meta.timeframe || (photos[0]?.timeframe) || 'Diário',
        photos,
        ...visual,
        searchableText
      });
    });

    // 2. Evidências avulsas do Diário do Trader (não vinculadas a um trade já listado)
    (Array.isArray(journalRecords) ? journalRecords : []).forEach(record => {
      const evidenceList = Array.isArray(record?.evidence) ? record.evidence : [];
      evidenceList.forEach(att => {
        if (!att || !att.id || !String(att.type || '').startsWith('image/')) return;
        if (usedEvidenceIds.has(String(att.id))) return;

        const inferredSymbol = String(att.ticker || extractTickerFromName(att.name) || '').trim().toUpperCase() || (att.kind === 'market' ? 'MERCADO' : 'ESTUDO');
        const isMarketKind = att.kind === 'market';
        const market = isMarketKind ? 'Índice / Mercado' : 'Ações';
        const marketCategory = classifyMarketCategory(market, inferredSymbol);
        const dateIso = toIsoDate(record.date || att.createdAt);
        const sortTimestamp = toTimestamp(att.createdAt || record.date);
        const monthKey = dateIso ? dateIso.slice(0, 7) : '0000-00';

        const photo = {
          id: `journal-only-${att.id}`,
          attachmentId: att.id,
          src: null,
          role: isMarketKind ? 'benchmark' : 'asset',
          origin: att.source === 'ticker-chart-analysis' ? 'auto_chart_capture' : 'manual_upload',
          phase: 'entry',
          label: isMarketKind ? 'Mercado / Índice' : 'Registro do Diário',
          displayTitle: att.name || inferredSymbol,
          name: att.name || 'Print do Diário',
          date: dateIso,
          timeframe: 'Diário',
          dataSource: 'Diário do Trader'
        };

        items.push({
          id: `journal:${att.id}`,
          sourceType: 'journal_evidence',
          journalRecordId: record.id || null,
          trade: {
            id: `journal:${att.id}`,
            ticker: inferredSymbol,
            market,
            direction: 'long',
            setup: att.name || 'Estudo do Diário',
            executed_at: dateIso ? `${dateIso}T12:00:00Z` : null,
            metadata: {
              timeframe: 'Diário',
              visualSnapshots: [{
                id: att.id,
                attachmentId: att.id,
                role: photo.role,
                origin: photo.origin,
                phase: 'entry',
                symbol: inferredSymbol,
                displayTitle: att.name || inferredSymbol,
                name: att.name || inferredSymbol,
                captureDate: dateIso,
                timeframe: 'Diário (1D)',
                dataSource: 'Diário do Trader'
              }]
            },
            events: []
          },
          analyzed: null,
          symbol: inferredSymbol,
          companyName: att.name || '',
          market,
          marketCategory,
          marketCategoryLabel: marketCategoryLabel(marketCategory),
          direction: 'long',
          status: 'journal',
          isClosed: false,
          grade: null,
          score: null,
          strategyKey: 'JOURNAL_STUDY',
          strategyLabel: 'Estudo no Diário',
          triggerKey: '',
          triggerLabel: isMarketKind ? 'Mercado / Índice' : 'Registro no Diário',
          result: null,
          r: null,
          outcome: 'journal',
          openedAt: dateIso ? `${dateIso}T12:00:00Z` : null,
          closedAt: null,
          dateIso,
          sortTimestamp,
          monthKey,
          monthLabel: formatMonthLabel(monthKey),
          timeframe: 'Diário',
          photos: [photo],
          photoCount: 1,
          hasAssetPhoto: !isMarketKind,
          hasBenchmarkPhoto: isMarketKind,
          expectsBenchmark: false,
          expectedBenchmarkId: null,
          visualStatus: 'complete',
          visualBadge: '1 registro visual',
          primaryPhoto: photo,
          searchableText: normalizeText([inferredSymbol, att.name || '', record.date || '', 'diario'].join(' '))
        });
      });
    });

    return items;
  }

  function computeSummaryStats(items) {
    const list = Array.isArray(items) ? items : [];
    const totalOperations = list.length;
    let totalPhotos = 0;
    let withPhotosCount = 0;
    let completeCount = 0;
    let incompleteCount = 0;
    let withoutPhotosCount = 0;

    for (const item of list) {
      const count = Number(item.photoCount || 0);
      totalPhotos += count;
      if (count > 0) withPhotosCount += 1;
      if (item.visualStatus === 'complete') completeCount += 1;
      else if (item.visualStatus === 'incomplete') incompleteCount += 1;
      else withoutPhotosCount += 1;
    }

    const coveragePct = totalOperations > 0 ? (withPhotosCount / totalOperations) * 100 : 0;

    return {
      totalOperations,
      totalPhotos,
      withPhotosCount,
      coveragePct,
      completeCount,
      incompleteCount,
      withoutPhotosCount
    };
  }

  function extractFilterOptions(items) {
    const list = Array.isArray(items) ? items : [];
    const marketsMap = new Map();
    const assetsSet = new Set();
    const strategiesMap = new Map();
    const triggersMap = new Map();
    let hasBreakeven = false;

    for (const item of list) {
      if (item.marketCategory) {
        marketsMap.set(item.marketCategory, marketCategoryLabel(item.marketCategory));
      }
      if (item.symbol && item.symbol !== '—') {
        assetsSet.add(item.symbol);
      }
      if (item.strategyKey && item.strategyLabel) {
        strategiesMap.set(item.strategyKey, item.strategyLabel);
      }
      if (item.triggerKey && item.triggerLabel) {
        triggersMap.set(item.triggerKey, item.triggerLabel);
      }
      if (item.outcome === 'breakeven') hasBreakeven = true;
    }

    const marketOrder = ['BR', 'INTL', 'FUT', 'CRYPTO', 'OTHER'];
    const markets = marketOrder
      .filter(code => marketsMap.has(code))
      .map(code => ({ value: code, label: marketsMap.get(code) }));

    return {
      markets,
      assets: [...assetsSet].sort((a, b) => a.localeCompare(b, 'pt-BR')),
      strategies: [...strategiesMap.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')),
      triggers: [...triggersMap.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')),
      hasBreakeven
    };
  }

  function matchesPeriod(dateIso, period, customStart, customEnd, nowDate) {
    if (!period || period === 'all') return true;
    if (!dateIso) return false;

    const ref = nowDate instanceof Date ? nowDate : new Date(nowDate || Date.now());
    const refMs = Number.isFinite(ref.getTime()) ? ref.getTime() : Date.now();
    const itemMs = toTimestamp(dateIso);
    if (!itemMs) return false;

    if (period === '30d') {
      return itemMs >= (refMs - 30 * 86400000);
    }
    if (period === '90d') {
      return itemMs >= (refMs - 90 * 86400000);
    }
    if (period === '12m') {
      return itemMs >= (refMs - 365 * 86400000);
    }
    if (period === 'custom') {
      if (customStart && dateIso < customStart) return false;
      if (customEnd && dateIso > customEnd) return false;
      return true;
    }
    return true;
  }

  function compareNullableNumber(a, b, desc = true) {
    const aValid = a != null && Number.isFinite(Number(a));
    const bValid = b != null && Number.isFinite(Number(b));
    if (aValid && !bValid) return -1;
    if (!aValid && bValid) return 1;
    if (!aValid && !bValid) return 0;
    return desc ? (Number(b) - Number(a)) : (Number(a) - Number(b));
  }

  function filterAndSortItems(items, rawFilters = {}, sortBy = 'recent', nowDate = new Date()) {
    const f = { ...DEFAULT_FILTERS, ...(rawFilters || {}) };
    const q = normalizeText(f.query);

    const filtered = (Array.isArray(items) ? items : []).filter(item => {
      if (q && !item.searchableText.includes(q)) return false;
      if (f.market && item.marketCategory !== f.market && item.market !== f.market) return false;
      if (f.asset && item.symbol !== f.asset) return false;
      if (!matchesPeriod(item.dateIso, f.period, f.customStart, f.customEnd, nowDate)) return false;
      if (f.strategy && item.strategyKey !== f.strategy) return false;
      if (f.trigger && item.triggerKey !== f.trigger) return false;
      if (f.outcome && item.outcome !== f.outcome) return false;

      if (f.visualType === 'has_photo' && item.photoCount <= 0) return false;
      if (f.visualType === 'has_asset' && !item.hasAssetPhoto) return false;
      if (f.visualType === 'has_benchmark' && !item.hasBenchmarkPhoto) return false;
      if (f.visualType === 'complete' && item.visualStatus !== 'complete') return false;
      if (f.visualType === 'incomplete' && item.visualStatus !== 'incomplete') return false;
      if (f.visualType === 'none' && item.visualStatus !== 'none') return false;

      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === 'oldest') {
        return (a.sortTimestamp - b.sortTimestamp) || a.symbol.localeCompare(b.symbol, 'pt-BR');
      }
      if (sortBy === 'best_money') {
        const cmp = compareNullableNumber(a.result, b.result, true);
        return cmp !== 0 ? cmp : (b.sortTimestamp - a.sortTimestamp);
      }
      if (sortBy === 'worst_money') {
        const cmp = compareNullableNumber(a.result, b.result, false);
        return cmp !== 0 ? cmp : (b.sortTimestamp - a.sortTimestamp);
      }
      if (sortBy === 'best_r') {
        const cmp = compareNullableNumber(a.r, b.r, true);
        return cmp !== 0 ? cmp : (b.sortTimestamp - a.sortTimestamp);
      }
      if (sortBy === 'worst_r') {
        const cmp = compareNullableNumber(a.r, b.r, false);
        return cmp !== 0 ? cmp : (b.sortTimestamp - a.sortTimestamp);
      }
      if (sortBy === 'asset_asc') {
        const cmp = a.symbol.localeCompare(b.symbol, 'pt-BR');
        return cmp !== 0 ? cmp : (b.sortTimestamp - a.sortTimestamp);
      }
      // Default: 'recent'
      return (b.sortTimestamp - a.sortTimestamp) || a.symbol.localeCompare(b.symbol, 'pt-BR');
    });

    return sorted;
  }

  function groupItemsByMonth(items) {
    const groupsMap = new Map();
    (Array.isArray(items) ? items : []).forEach(item => {
      const key = item.monthKey || '0000-00';
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          key,
          label: item.monthLabel || formatMonthLabel(key),
          items: []
        });
      }
      groupsMap.get(key).items.push(item);
    });

    return [...groupsMap.values()]
      .filter(g => g.items.length > 0)
      .sort((a, b) => b.key.localeCompare(a.key))
      .map(g => ({ ...g, count: g.items.length }));
  }

  function hasActiveFilters(filters = {}) {
    const f = { ...DEFAULT_FILTERS, ...(filters || {}) };
    return Boolean(
      f.query.trim() ||
      f.market ||
      f.asset ||
      (f.period && f.period !== 'all') ||
      f.customStart ||
      f.customEnd ||
      f.strategy ||
      f.trigger ||
      f.outcome ||
      f.visualType
    );
  }

  return {
    DEFAULT_FILTERS,
    SORT_OPTIONS,
    normalizeText,
    formatMonthLabel,
    classifyMarketCategory,
    marketCategoryLabel,
    buildLibraryItems,
    computeSummaryStats,
    extractFilterOptions,
    filterAndSortItems,
    groupItemsByMonth,
    hasActiveFilters
  };
});
