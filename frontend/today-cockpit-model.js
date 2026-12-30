(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TodayCockpitModel = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DEMO_SOURCE = /demo|mock|sample|seed|fixture|fallback/i;

  function finite(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function marketDataState({ source, updatedAt, now = Date.now(), liveMinutes = 45 } = {}) {
    if (!source && !updatedAt) return { kind: 'unavailable', label: 'INDISPONÍVEL', ageMinutes: null };
    if (DEMO_SOURCE.test(String(source || ''))) return { kind: 'demo', label: 'DEMO', ageMinutes: null };
    const timestamp = Date.parse(updatedAt);
    if (!Number.isFinite(timestamp)) return { kind: 'cached', label: 'CACHE REAL', ageMinutes: null };
    const ageMinutes = Math.max(0, Math.floor((finite(now, Date.now()) - timestamp) / 60000));
    return ageMinutes <= liveMinutes
      ? { kind: 'live', label: 'LIVE', ageMinutes }
      : { kind: 'cached', label: 'CACHE REAL', ageMinutes };
  }

  function buildNextAction({ heat = 0, heatLimit = 3, positions = [], drafts = [], healthyMarket = false, opportunityCount = 0 } = {}) {
    const realPositions = positions.filter((position) => position.mode === 'real');
    if (heat >= heatLimit) return { kind: 'risk', title: 'Revisar Portfolio Heat', detail: 'O limite de risco agregado foi atingido.', page: 'portfolioheat', action: 'Abrir controle de risco' };
    if (realPositions.length) {
      const position = [...realPositions].sort((left, right) => finite(right.riskPct) - finite(left.riskPct))[0];
      return { kind: 'position', title: `Revisar ${position.asset || 'posição aberta'}`, detail: 'Confirme preço, stop e risco em andamento antes de procurar algo novo.', page: 'position', positionId: position.id, action: 'Gerenciar posição' };
    }
    if (drafts.length) return { kind: 'draft', title: 'Retomar plano salvo', detail: `${drafts.length} plano(s) aguardando sua decisão.`, page: 'newtrade', action: 'Abrir planejamento' };
    if (healthyMarket && opportunityCount > 0) return { kind: 'opportunity', title: 'Revisar oportunidades', detail: `${opportunityCount} ativo(s) passaram pelos filtros atuais.`, page: 'opportunityradar', action: 'Abrir Radar de Oportunidades' };
    if (healthyMarket) return { kind: 'plan', title: 'Planejar somente um cenário A', detail: 'O mercado permite procurar oportunidades, mas nenhum scan substitui a validação do setup.', page: 'newtrade', action: 'Planejar trade' };
    return { kind: 'wait', title: 'Preservar capital e observar', detail: 'Revise o Ciclo de Mercado antes de considerar uma nova exposição.', page: 'marketcycle', action: 'Ver ciclo de mercado' };
  }

  function summarizeScans(payload) {
    const cards = Array.isArray(payload?.cards) ? payload.cards : [];
    const available = cards.filter((card) => card.available !== false);
    const unique = new Set(available.flatMap((card) => Array.isArray(card.results) ? card.results.map((item) => item.symbol).filter(Boolean) : []));
    return { available: available.length, unavailable: cards.length - available.length, matches: unique.size };
  }

  function buildHeaderContext({ marketOpen = null, openPositionsCount = 0 } = {}) {
    const marketLine = marketOpen === true
      ? 'Mercado em andamento. Mantenha a disciplina.'
      : marketOpen === false
        ? 'Mercado encerrado. Hora de revisar suas operações.'
        : 'Acompanhe seu cenário, risco e disciplina.';
    const count = Math.max(0, Math.floor(finite(openPositionsCount, 0)));
    const exposureLine = count > 0
      ? (count === 1
          ? 'Você possui 1 posição em acompanhamento.'
          : `Você possui ${count} posições em acompanhamento.`)
      : 'Sem exposição no momento.';
    return { marketLine, exposureLine, combined: `${marketLine} ${exposureLine}` };
  }

  function tradeTimestamp(trade) {
    const raw = trade?.exit_date || trade?.exitDate || trade?.closed_at || trade?.closedAt || trade?.entry_date || trade?.entryDate || trade?.created_at || '';
    const ts = Date.parse(raw);
    return Number.isFinite(ts) ? ts : null;
  }

  function formatShortDate(ts) {
    if (!Number.isFinite(ts)) return '—';
    try {
      return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(ts));
    } catch (_) {
      return new Date(ts).toISOString().slice(0, 10);
    }
  }

  function monthKeyFromTs(ts) {
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  function monthLabel(key) {
    const [y, m] = String(key).split('-');
    const names = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const idx = Math.max(0, Math.min(11, Number(m) - 1));
    return `${names[idx]}/${String(y || '').slice(-2)}`;
  }

  function extractTradePnl(trade) {
    const meta = trade?.metadata && typeof trade.metadata === 'object' ? trade.metadata : {};
    const pnl = trade?.pnl ?? trade?.net_profit ?? trade?.netProfit ?? trade?.result ?? meta.netProfit;
    return Number.isFinite(Number(pnl)) ? Number(pnl) : 0;
  }

  function extractTradeR(trade) {
    const meta = trade?.metadata && typeof trade.metadata === 'object' ? trade.metadata : {};
    const explicit = trade?.r_multiple ?? trade?.rMultiple ?? meta.rMultiple;
    if (explicit !== undefined && explicit !== null && explicit !== '' && Number.isFinite(Number(explicit))) {
      return Number(explicit);
    }
    const riskAmt = Number(trade?.risk_amount ?? trade?.riskAmount ?? meta.riskAmount ?? 0);
    const pnl = extractTradePnl(trade);
    return riskAmt > 0 ? pnl / riskAmt : 0;
  }

  function buildKpiSeries(closedTrades = [], initialCapital = 0, currentEquity = null) {
    const list = Array.isArray(closedTrades) ? closedTrades.filter(Boolean) : [];
    const dated = list
      .map((trade) => ({
        trade,
        ts: tradeTimestamp(trade),
        pnl: extractTradePnl(trade),
        r: extractTradeR(trade),
        ticker: String(trade.ticker || trade.symbol || trade.asset || '—'),
        company: String(trade.company || trade.metadata?.company || '')
      }))
      .sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));

    // Equity evolution strictly from real closed trades + initial capital
    const totalPnl = dated.reduce((acc, item) => acc + item.pnl, 0);
    const equityBase = Number.isFinite(Number(initialCapital)) && Number(initialCapital) > 0
      ? Number(initialCapital)
      : (Number.isFinite(Number(currentEquity)) && Number(currentEquity) > 0 ? Number(currentEquity) - totalPnl : 0);

    const equityCurve = [];
    let runningEquity = equityBase;
    const validDated = dated.filter((item) => item.ts !== null);
    if (validDated.length > 0 && equityBase > 0) {
      equityCurve.push({
        label: 'Início',
        date: formatShortDate(validDated[0].ts),
        value: runningEquity,
        ticker: ''
      });
      validDated.forEach((item) => {
        runningEquity += item.pnl;
        equityCurve.push({
          label: `${item.ticker} · ${formatShortDate(item.ts)}`,
          date: formatShortDate(item.ts),
          value: runningEquity,
          ticker: item.ticker
        });
      });
    }
    const equityChangePct = equityCurve.length >= 2 && equityCurve[0].value > 0
      ? ((equityCurve[equityCurve.length - 1].value / equityCurve[0].value) - 1) * 100
      : null;
    const equityPeriod = validDated.length >= 2
      ? `${formatShortDate(validDated[0].ts)} – ${formatShortDate(validDated[validDated.length - 1].ts)}`
      : (validDated.length === 1 ? `Desde ${formatShortDate(validDated[0].ts)}` : 'Sem histórico fechado');

    // Monthly trade count distribution
    const buckets = new Map();
    validDated.forEach((item) => {
      const key = monthKeyFromTs(item.ts);
      const entry = buckets.get(key) || { key, label: monthLabel(key), count: 0, wins: 0, losses: 0 };
      entry.count += 1;
      if (item.r > 0 || (item.r === 0 && item.pnl > 0)) entry.wins += 1;
      else entry.losses += 1;
      buckets.set(key, entry);
    });
    const monthlyTrades = Array.from(buckets.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-8);

    // Cumulative R progression
    const cumulativeR = [];
    let cumR = 0;
    dated.forEach((item, idx) => {
      cumR += item.r;
      cumulativeR.push({
        index: idx + 1,
        date: item.ts ? formatShortDate(item.ts) : `#${idx + 1}`,
        ticker: item.ticker,
        r: item.r,
        cumR
      });
    });

    // Best trade record
    let bestTrade = null;
    dated.forEach((item) => {
      if (!Number.isFinite(item.r)) return;
      if (!bestTrade || item.r > bestTrade.r) {
        const dStart = Date.parse(item.trade.entry_date || item.trade.entryDate || item.trade.created_at || '');
        const dEnd = Date.parse(item.trade.exit_date || item.trade.exitDate || item.trade.closed_at || '');
        const days = Number.isFinite(dStart) && Number.isFinite(dEnd)
          ? Math.max(1, Math.round(Math.abs(dEnd - dStart) / 86400000))
          : null;
        bestTrade = {
          r: item.r,
          pnl: item.pnl,
          ticker: item.ticker,
          company: item.company || item.ticker,
          days,
          exitDate: Number.isFinite(dEnd) ? formatShortDate(dEnd) : null
        };
      }
    });

    const periodLabel = validDated.length >= 2
      ? `${formatShortDate(validDated[0].ts)} – ${formatShortDate(validDated[validDated.length - 1].ts)}`
      : (validDated.length === 1 ? formatShortDate(validDated[0].ts) : 'Sem período');

    return {
      equityCurve,
      equityChangePct,
      equityPeriod,
      monthlyTrades,
      cumulativeR,
      bestTrade,
      periodLabel,
      closedCount: list.length
    };
  }

  function normalizeChecklistProgress(items) {
    const list = Array.isArray(items) ? items : [];
    const total = list.length;
    const done = list.filter((item) => Boolean(item?.completed)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }

  return {
    marketDataState,
    buildNextAction,
    summarizeScans,
    buildHeaderContext,
    buildKpiSeries,
    normalizeChecklistProgress
  };
}));
