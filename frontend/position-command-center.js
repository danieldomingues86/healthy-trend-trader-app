/**
 * HEALTHY TREND TRADER — GESTÃO DA POSIÇÃO (TRADING COMMAND CENTER V2)
 *
 * Alta fidelidade visual e funcional:
 * - Gráfico Diário real integrado a data.ohlc + SMA 20 e SMA 200 + Abrir gráfico completo (#charts).
 * - Preservação integral de todos os cálculos financeiros, PositionManagementModel,
 *   ScaleInModel, Trading Rubric, histórico de eventos e fluxos operacionais.
 */
(function (root) {
  'use strict';

  const ICONS = {
    chartHeader: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="12" width="4" height="8" rx="1" fill="#16935a" opacity="0.35"/><rect x="10" y="8" width="4" height="12" rx="1" fill="#16935a" opacity="0.65"/><rect x="17" y="4" width="4" height="16" rx="1" fill="#16935a"/><path d="M4 11l6-4 4 2 6-6" stroke="#0d5c38" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    shieldHeader: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 21s7-3.6 7-9.5V5.2L12 2.5 5 5.2v6.3C5 17.4 12 21 12 21Z" fill="#16935a" fill-opacity="0.16" stroke="#136f44" stroke-width="2" stroke-linejoin="round"/><path d="m9 12 2 2 4-4" stroke="#136f44" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    layersHeader: '<svg viewBox="0 0 24 24" fill="none"><path d="m12 3 9 4.8-9 4.8-9-4.8L12 3Z" fill="#16935a" fill-opacity="0.2" stroke="#136f44" stroke-width="2" stroke-linejoin="round"/><path d="m3 12.5 9 4.8 9-4.8" stroke="#136f44" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="m3 16.8 9 4.7 9-4.7" stroke="#136f44" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    targetHeader: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="#16935a" fill-opacity="0.14" stroke="#136f44" stroke-width="2"/><circle cx="12" cy="12" r="5" stroke="#136f44" stroke-width="1.8"/><circle cx="12" cy="12" r="2" fill="#136f44"/><path d="m16 8 4-4M17 4h3v3" stroke="#136f44" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    calendarHeader: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5" fill="#16935a" fill-opacity="0.14" stroke="#136f44" stroke-width="2"/><path d="M3 9.5h18M8 3v3M16 3v3" stroke="#136f44" stroke-width="2" stroke-linecap="round"/><circle cx="8.5" cy="14" r="1.2" fill="#136f44"/><circle cx="12" cy="14" r="1.2" fill="#136f44"/><circle cx="15.5" cy="14" r="1.2" fill="#136f44"/></svg>',
    boltHeader: '<svg viewBox="0 0 24 24" fill="none"><polygon points="13 2 4 14 12 14 11 22 20 10 12 10 13 2" fill="#16935a" fill-opacity="0.22" stroke="#136f44" stroke-width="2" stroke-linejoin="round"/></svg>',
    qtyTile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2.5 9 4.8-9 4.7-9-4.7 9-4.8Z"/><path d="m3 12 9 4.8 9-4.8"/><path d="m3 16.8 9 4.7 9-4.7"/></svg>',
    stopTile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21.5s7.5-3.8 7.5-10V5L12 2.2 4.5 5v6.5c0 6.2 7.5 10 7.5 10Z"/><path d="M12 7v5"/></svg>',
    rTile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="m16 8 4.5-4.5"/></svg>',
    riskTile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="10" cy="7" rx="6" ry="2.8"/><path d="M4 7v4.5c0 1.5 2.7 2.8 6 2.8s6-1.3 6-2.8V7"/><path d="M4 11.5V16c0 1.5 2.7 2.8 6 2.8"/><circle cx="17.5" cy="16.5" r="4.2"/><path d="M17.5 14.8v3.4"/></svg>',
    sellBars: '<svg viewBox="0 0 28 28" fill="none"><rect x="3" y="17" width="5" height="8" rx="1.5" fill="#1eb86a" opacity="0.5"/><rect x="11.5" y="12" width="5" height="13" rx="1.5" fill="#1eb86a" opacity="0.78"/><rect x="20" y="5" width="5" height="20" rx="1.5" fill="#16935a"/></svg>',
    shieldCheckBlue: '<svg viewBox="0 0 28 28" fill="none"><path d="M14 25s8.5-4.3 8.5-11.4V6.2L14 3 5.5 6.2v7.4C5.5 20.7 14 25 14 25Z" fill="#2563eb" fill-opacity="0.12" stroke="#2563eb" stroke-width="2.2" stroke-linejoin="round"/><path d="m10.3 14.2 2.5 2.5 5-5.2" stroke="#2563eb" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    shieldCheckGreen: '<svg viewBox="0 0 28 28" fill="none"><path d="M14 25s8.5-4.3 8.5-11.4V6.2L14 3 5.5 6.2v7.4C5.5 20.7 14 25 14 25Z" fill="#16935a" fill-opacity="0.15" stroke="#16935a" stroke-width="2.2" stroke-linejoin="round"/><path d="m10.3 14.2 2.5 2.5 5-5.2" stroke="#16935a" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    rocketGreen: '<svg viewBox="0 0 28 28" fill="none"><path d="M16 17.5 10.5 12c2.2-4.6 6.2-8.2 13.5-9-.8 7.3-4.4 11.3-9 13.5Z" fill="#16935a" fill-opacity="0.16" stroke="#13794b" stroke-width="2.2" stroke-linejoin="round"/><circle cx="17.5" cy="10.5" r="1.8" fill="#13794b"/><path d="M10.5 12 6 13.2l2.8 2.8M16 17.5 14.8 22 12 19.2" stroke="#13794b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 22.5c1.5-.3 3.2-1.2 4-2.5-.8-1.2-2.8-.8-4 2.5Z" stroke="#16935a" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    clock: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="8" r="6.2"/><path d="M8 4.6V8l2.3 1.5" stroke-linecap="round"/></svg>',
    warn: '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6.8" fill="#d99016"/><path d="M8 4.6v4" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="11.3" r="1" fill="#fff"/></svg>',
    checkCircle: '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" fill="#16935a"/><path d="m5 8.2 2 2 4-4.2" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    editBtn: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13.8 3.2a2.1 2.1 0 0 1 3 3L6.5 16.5l-4 1 1-4L13.8 3.2Z"/></svg>',
    coinsBtn: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="8.5" cy="6" rx="5.5" ry="2.5"/><path d="M3 6v4c0 1.4 2.5 2.5 5.5 2.5S14 11.4 14 10V6"/><path d="M3 10v4c0 1.4 2.5 2.5 5.5 2.5"/><circle cx="14.5" cy="14" r="3.5"/></svg>',
    closeBtn: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7.8"/><path d="m12.6 7.4-5.2 5.2M7.4 7.4l5.2 5.2"/></svg>'
  };

  const chartCache = new Map();

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = v => typeof root.moneyBR === 'function' ? root.moneyBR(v) : `R$ ${Number(v || 0).toFixed(2)}`;
  const num = (v, d = 0) => typeof root.numBR === 'function' ? root.numBR(v, d) : Number(v || 0).toFixed(d);
  const multiple = v => v == null ? '—' : `${v >= 0 ? '+' : ''}${num(v, 2)}R`;
  const coverage = v => v == null ? '—' : (Number.isFinite(v) ? `${num(v, 2)}R` : '∞');

  function calcSma(values, period) {
    const out = new Array(values.length).fill(null);
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      const val = Number(values[i]);
      sum += Number.isFinite(val) ? val : 0;
      if (i >= period) {
        const prev = Number(values[i - period]);
        sum -= Number.isFinite(prev) ? prev : 0;
      }
      if (i >= period - 1) out[i] = sum / period;
    }
    return out;
  }

  function formatDateTimeFull(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return String(iso);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  }

  function resolveInstrumentMeta(position, tickerInfo) {
    const symbol = String(position.asset || '').trim().toUpperCase();
    const market = position.market || 'Ações';
    const catalog = root.HealthyTrendInstruments;
    const found = catalog?.find?.(symbol, market) || catalog?.INSTRUMENTS?.find?.(i => i.symbol === symbol);
    const fcm = root.FuturesContractsModel;
    const isFut = fcm?.isFuturesMarket?.(market);
    const futSpec = isFut ? fcm.resolveContractSpec(symbol) : null;

    let rawName = tickerInfo?.name || futSpec?.fullName || found?.name || symbol;
    if (market.toUpperCase() === 'BDR' && rawName && !/\(BDR\)/i.test(rawName)) {
      rawName = `${rawName} (BDR)`;
    }
    const rawSector = tickerInfo?.sector || found?.sector || (isFut ? futSpec?.commodityClassLabel : '') || '';
    const cleanSector = rawSector && rawSector !== 'Outros' && rawSector !== 'N/D' ? rawSector : '';

    return {
      symbol,
      name: rawName,
      sector: cleanSector,
      market
    };
  }

  function buildCompanyAvatarHtml(symbol) {
    const sym = String(symbol || '').toUpperCase();
    const isAmzo = sym.startsWith('AMZO');
    const monogram = isAmzo ? 'a' : sym.replace(/[0-9]+$/, '').slice(0, 4);
    return `
      <div class="pcc-asset-avatar ${isAmzo ? 'is-brand-dark' : ''}" aria-hidden="true">
        <span class="pcc-avatar-letter ${monogram.length === 1 ? 'is-single' : ''}">${esc(monogram)}</span>
        <svg class="pcc-avatar-arc" viewBox="0 0 44 10" fill="none">
          <path d="M4 2.5C13 8.5 31 8.5 40 2.5" stroke="#e5a93b" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M36.5 1.8 40.5 2.3 38.6 6" stroke="#e5a93b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>`;
  }

  function openFullTickerChart(symbol) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym) return;
    root.__pendingChartsTicker = sym;
    if (typeof root.go === 'function') {
      root.go('charts', sym);
    }
    if (root.TickerChart && typeof root.TickerChart.loadTicker === 'function') {
      root.TickerChart.loadTicker(sym);
    } else if (typeof root.loadTickerChart === 'function') {
      root.loadTickerChart(sym);
    }
  }

  function extractRubricItems(p) {
    if (Array.isArray(p.rubricContributions) && p.rubricContributions.length > 0) {
      return p.rubricContributions;
    }
    const TR = root.TradingRubrics;
    const policy = root.riskPolicyState || root.tradingRubricPolicy || undefined;
    const isFutures = Boolean(root.FuturesContractsModel?.isFuturesMarket?.(p.market));
    const responses = p.rubricResponses && typeof p.rubricResponses === 'object' ? p.rubricResponses : null;

    if (TR && typeof TR.calculateRubric === 'function' && responses && Object.keys(responses).length > 0) {
      try {
        const calc = TR.calculateRubric({
          ...responses,
          ratings: responses.ratings || responses,
          marketCycleRegime: responses.marketCycleRegime || responses.marketCycle || p.marketCycle,
          strategyType: p.strategyType || 'TREND_FOLLOWING',
          market: p.market,
          isFutures,
          entry: p.entry,
          atr: p.atr
        }, policy);
        if (Array.isArray(calc?.contributions) && calc.contributions.length > 0) {
          return calc.contributions;
        }
      } catch (_) {}
    }

    return [];
  }

  function extractCandlesAndSmas(data) {
    const rawList = Array.isArray(data?.ohlc)
      ? data.ohlc
      : (Array.isArray(data?.candles)
        ? data.candles
        : (Array.isArray(data?.history)
          ? data.history
          : (Array.isArray(data?.benchmark?.history) ? data.benchmark.history : [])));

    if (!rawList.length) return [];

    const closes = rawList.map(c => Number(c.close));
    const computedSma7 = calcSma(closes, 7);
    const computedSma200 = calcSma(closes, 200);

    const indSma7Map = new Map();
    const indSma200Map = new Map();
    if (Array.isArray(data?.indicators?.sma7)) {
      data.indicators.sma7.forEach(pt => { if (pt?.time && Number.isFinite(Number(pt.value))) indSma7Map.set(pt.time, Number(pt.value)); });
    }
    if (Array.isArray(data?.indicators?.sma200)) {
      data.indicators.sma200.forEach(pt => { if (pt?.time && Number.isFinite(Number(pt.value))) indSma200Map.set(pt.time, Number(pt.value)); });
    }

    return rawList.map((c, idx) => {
      const dateKey = c.time || c.date || '';
      const s7 = indSma7Map.has(dateKey)
        ? indSma7Map.get(dateKey)
        : (Number.isFinite(Number(c.sma7)) ? Number(c.sma7) : computedSma7[idx]);
      const s200 = indSma200Map.has(dateKey)
        ? indSma200Map.get(dateKey)
        : (Number.isFinite(Number(c.sma200)) ? Number(c.sma200) : computedSma200[idx]);
      return {
        date: dateKey,
        open: Number(c.open),
        high: Number(c.high),
        low: Number(c.low),
        close: Number(c.close),
        sma7: Number.isFinite(s7) ? s7 : null,
        sma200: Number.isFinite(s200) ? s200 : null
      };
    }).filter(c => Number.isFinite(c.open) && Number.isFinite(c.high) && Number.isFinite(c.low) && Number.isFinite(c.close));
  }

  function isFuturesPosition(position) {
    return Boolean(
      root.FuturesContractsModel?.isFuturesMarket?.(position?.market)
      || root.FuturesContractsModel?.isFuturesTicker?.(position?.asset)
    );
  }

  function renderDailyChartInto(container, position, data) {
    if (!container) return;

    const proxy = data?.referenceProxy?.isProxy ? data.referenceProxy : null;
    const isFutures = isFuturesPosition(position);

    if (data?.tickerInfo && !proxy) {
      const subEl = document.getElementById('pccIdentitySub');
      if (subEl) {
        const enriched = resolveInstrumentMeta(position, data.tickerInfo);
        subEl.innerHTML = `
          <strong>${esc(enriched.name)}</strong>
          ${enriched.sector ? `<span class="pcc-sub-sep">|</span><span>Setor: ${esc(enriched.sector)}</span>` : ''}
          <span class="pcc-sub-sep">|</span>
          <span>Mercado: ${esc(enriched.market)}</span>
        `;
      }
      // Enrich Trading Rubric criteria from live ticker rubric when position didn't store per-criterion rows
      const rubricListEl = document.getElementById('pccRubricCriteriaList');
      if (rubricListEl && rubricListEl.dataset.isFallback === 'true' && Array.isArray(data?.rubric?.criteria) && data.rubric.criteria.length > 0) {
        rubricListEl.innerHTML = data.rubric.criteria.slice(0, 4).map(c => {
          const pts = Number(c.points ?? c.score ?? 0);
          const maxPts = Number(c.weight ?? c.maxPoints ?? 20);
          const ratio = maxPts > 0 ? pts / maxPts : 1;
          const dotClass = ratio >= 0.7 ? 'good' : (ratio >= 0.35 ? 'medium' : 'bad');
          const icon = dotClass === 'good' ? '✓' : (dotClass === 'medium' ? '!' : '×');
          return `<li class="pcc-rubric-row">
            <span class="pcc-rubric-row-left"><span class="pcc-rubric-dot ${dotClass}">${icon}</span><span>${esc(c.label || c.name || c.key)}</span></span>
            <span class="pcc-rubric-pts">${pts >= 0 ? '+' : ''}${num(pts, pts % 1 === 0 ? 0 : 1)}</span>
          </li>`;
        }).join('');
        delete rubricListEl.dataset.isFallback;
      }
    }

    const allCandles = extractCandlesAndSmas(data);
    if (allCandles.length < 3) {
      container.classList.remove('has-proxy');
      const emptyMsg = isFutures
        ? `Contratos futuros (<strong>${esc(position.asset)}</strong>) não possuem histórico diário automático no COTAHIST.`
        : `Histórico diário ainda não sincronizado para <strong>${esc(position.asset)}</strong>.`;
      container.innerHTML = `
        <div class="pcc-chart-empty">
          <p>${emptyMsg}</p>
          <button type="button" class="pcc-card-link" onclick="window.PositionCommandCenter.openFullTickerChart('${esc(position.asset)}')">Abrir gráfico completo ↗</button>
        </div>`;
      return;
    }

    const hostWidth = Math.round(container.clientWidth || 680);
    const W = Math.max(520, hostWidth);
    const H = proxy ? 236 : 264;
    const targetCandles = W >= 900 ? 110 : (W >= 720 ? 92 : 76);
    const visibleCount = Math.min(targetCandles, allCandles.length);
    const slice = allCandles.slice(allCandles.length - visibleCount);
    const last = slice[slice.length - 1];

    const values = [];
    slice.forEach(c => {
      values.push(c.high, c.low);
      if (Number.isFinite(c.sma7)) values.push(c.sma7);
      if (Number.isFinite(c.sma200)) values.push(c.sma200);
    });
    // Nunca misturar position.currentPrice (B3 R$/unidade) no eixo de um proxy internacional (ex.: ZC=F US¢/bushel)
    const currentPrice = proxy
      ? Number(last?.close || 0)
      : Number(position.currentPrice || last?.close || 0);
    if (currentPrice > 0) values.push(currentPrice);

    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = Math.max(maxVal * 0.005, maxVal - minVal, 0.01);
    const yMin = minVal - span * 0.08;
    const yMax = maxVal + span * 0.10;

    const badgeW = currentPrice >= 10000 ? 64 : 52;
    const padL = 14, padR = badgeW + 10, padT = 14, padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const toX = i => padL + ((i + 0.5) / slice.length) * plotW;
    const toY = v => padT + (1 - (v - yMin) / (yMax - yMin)) * plotH;
    const candleW = Math.max(2.6, Math.min(7.5, (plotW / slice.length) * 0.62));

    const steps = 6;
    let gridSvg = '';
    for (let s = 0; s <= steps; s++) {
      const val = yMin + ((yMax - yMin) * s) / steps;
      const y = toY(val);
      gridSvg += `<line class="pcc-chart-grid-line" x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#edf2ee" stroke-width="1" />`;
      gridSvg += `<text class="pcc-chart-axis-text" x="${W - padR + 8}" y="${(y + 3.8).toFixed(1)}" font-size="10.5" fill="#4f6658" font-weight="600">${num(val, currentPrice >= 10000 ? 0 : 2)}</text>`;
    }

    const candlesSvg = slice.map((c, i) => {
      const x = toX(i);
      const isUp = c.close >= c.open;
      const color = isUp ? '#158f56' : '#dc443c';
      const top = toY(Math.max(c.open, c.close));
      const bot = toY(Math.min(c.open, c.close));
      const h = Math.max(1.6, bot - top);
      return `<g data-idx="${i}">
        <line x1="${x.toFixed(1)}" y1="${toY(c.high).toFixed(1)}" x2="${x.toFixed(1)}" y2="${toY(c.low).toFixed(1)}" stroke="${color}" stroke-width="1.25" />
        <rect x="${(x - candleW / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${candleW.toFixed(1)}" height="${h.toFixed(1)}" fill="${color}" rx="0.8" />
      </g>`;
    }).join('');

    const buildPath = key => {
      let d = '';
      slice.forEach((c, i) => {
        if (!Number.isFinite(c[key])) return;
        d += `${d ? ' L ' : 'M '}${toX(i).toFixed(1)} ${toY(c[key]).toFixed(1)}`;
      });
      return d;
    };
    const sma7Path = buildPath('sma7');
    const sma200Path = buildPath('sma200');
    const curY = Math.max(padT + 9, Math.min(padT + plotH - 9, toY(currentPrice)));

    const monthLabels = [];
    const seenMonths = new Set();
    slice.forEach((c, idx) => {
      if (idx < 4 || idx > slice.length - 3) return;
      const raw = String(c.date || '').slice(0, 10);
      const dt = raw ? new Date(`${raw}T12:00:00`) : null;
      if (!dt || !Number.isFinite(dt.getTime())) return;
      const ym = `${dt.getFullYear()}-${dt.getMonth()}`;
      if (!seenMonths.has(ym)) {
        seenMonths.add(ym);
        const shortM = dt.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
        const yy = String(dt.getFullYear()).slice(-2);
        monthLabels.push({ x: toX(idx), text: `${shortM}/${yy}` });
      }
    });
    const xAxisSvg = monthLabels.slice(-6).map(m =>
      `<text class="pcc-chart-axis-text" x="${m.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="#526a5c">${esc(m.text)}</text>`
    ).join('');

    const sma7ValTxt = Number.isFinite(last?.sma7) ? num(last.sma7, currentPrice >= 10000 ? 0 : 2) : '—';
    const sma200ValTxt = Number.isFinite(last?.sma200) ? num(last.sma200, currentPrice >= 10000 ? 0 : 2) : '—';
    const priceBadgeTxt = num(currentPrice, currentPrice >= 10000 ? 0 : 2);
    const unitSuffix = proxy?.unitLabel ? ` ${esc(proxy.unitLabel)}` : '';

    container.classList.toggle('has-proxy', Boolean(proxy));
    const proxyBannerHtml = proxy
      ? `<div class="pcc-chart-proxy-banner" role="note" title="${esc(proxy.warning || '')}">
          <span class="pcc-proxy-badge">Ref. visual</span>
          <span class="pcc-proxy-text">Referência internacional: <strong>${esc(proxy.label)}</strong> (${esc(proxy.unitLabel)}) — não representa a cotação B3 de ${esc(position.asset)}.</span>
        </div>`
      : '';

    container.innerHTML = `
      ${proxyBannerHtml}
      <div class="pcc-chart-plot-wrap">
        <div class="pcc-chart-floating-legend" data-pcc-chart-legend>
          <span class="pcc-leg-row"><i class="pcc-leg-dot sma7"></i>SMA 20 <b>${sma7ValTxt}</b></span>
          <span class="pcc-leg-row"><i class="pcc-leg-dot sma200"></i>SMA 200 <b>${sma200ValTxt}</b></span>
        </div>
        <div class="pcc-chart-tooltip" data-pcc-tooltip></div>
        <svg class="pcc-chart-svg${proxy ? ' is-proxy' : ''}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-label="Gráfico Diário de ${esc(proxy ? proxy.label : position.asset)}">
          <line class="pcc-chart-grid-line" x1="${W - padR}" y1="${padT}" x2="${W - padR}" y2="${padT + plotH}" stroke="#e1ebe4" stroke-width="1" />
          <line class="pcc-chart-grid-line" x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#e1ebe4" stroke-width="1" />
          ${gridSvg}
          ${sma200Path ? `<path d="${sma200Path}" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />` : ''}
          ${candlesSvg}
          ${sma7Path ? `<path d="${sma7Path}" fill="none" stroke="#158f56" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />` : ''}
          <line x1="${padL}" y1="${curY.toFixed(1)}" x2="${W - padR}" y2="${curY.toFixed(1)}" stroke="#158f56" stroke-width="1.1" stroke-dasharray="3 3" opacity="0.75" />
          <g transform="translate(${W - padR + 3}, ${(curY - 10).toFixed(1)})">
            <rect width="${badgeW}" height="20" rx="5" fill="#158049" />
            <text x="${(badgeW / 2).toFixed(1)}" y="13.8" text-anchor="middle" font-size="10.5" font-weight="800" fill="#ffffff">${priceBadgeTxt}</text>
          </g>
          ${xAxisSvg}
        </svg>
      </div>`;

    const svg = container.querySelector('svg');
    const tip = container.querySelector('[data-pcc-tooltip]');
    if (svg && tip) {
      const decimals = currentPrice >= 10000 ? 0 : 2;
      svg.addEventListener('mousemove', evt => {
        const rect = svg.getBoundingClientRect();
        const relX = ((evt.clientX - rect.left) / rect.width) * W;
        if (relX > W - padR) {
          tip.classList.remove('visible');
          return;
        }
        const idx = Math.max(0, Math.min(slice.length - 1, Math.floor(((relX - padL) / plotW) * slice.length)));
        const c = slice[idx];
        if (!c) return;
        tip.innerHTML = `<strong>${esc(String(c.date).slice(0, 10))}</strong> · Fch <b>${num(c.close, decimals)}${unitSuffix}</b> (Mín ${num(c.low, decimals)} / Máx ${num(c.high, decimals)})${Number.isFinite(c.sma7) ? ` · SMA 20: ${num(c.sma7, decimals)}` : ''}${Number.isFinite(c.sma200) ? ` · SMA 200: ${num(c.sma200, decimals)}` : ''}`;
        tip.classList.add('visible');
      });
      svg.addEventListener('mouseleave', () => tip.classList.remove('visible'));
    }
  }

  async function loadDailyChart(container, position) {
    const rawSym = String(position.asset || '').trim().toUpperCase();
    if (!rawSym || !container) return;

    const isFutures = isFuturesPosition(position);
    const candidates = [rawSym];
    if (isFutures && root.FuturesContractsModel) {
      const spec = root.FuturesContractsModel.resolveContractSpec(rawSym);
      if (spec?.prefix && !candidates.includes(`${spec.prefix}FUT`)) candidates.push(`${spec.prefix}FUT`);
      if (spec?.prefix && !candidates.includes(spec.prefix)) candidates.push(spec.prefix);
    }

    for (const sym of candidates) {
      const cached = chartCache.get(sym);
      if (cached && Date.now() - cached.at < 5 * 60 * 1000) {
        renderDailyChartInto(container, position, cached.data);
        return;
      }
      try {
        const path = `/api/market-data/ticker-chart?ticker=${encodeURIComponent(sym)}`;
        let res = null;
        if (root.healthyTrendApi?.request) {
          res = await root.healthyTrendApi.request(path);
        } else {
          const base = root.HEALTHY_TREND_API_URL || 'http://localhost:8787';
          res = await fetch(`${base}${path}`).then(r => r.ok ? r.json() : null);
        }
        if (res && !res.error && Array.isArray(res.ohlc) && res.ohlc.length > 0) {
          chartCache.set(sym, { data: res, at: Date.now() });
          renderDailyChartInto(container, position, res);
          return;
        }
      } catch (_) {}
    }

    // Fallback para índices/benchmarks se for contrato futuro de índice
    renderDailyChartInto(container, position, null);
  }

  function renderCommandCenter(p, host) {
    const model = root.PositionManagementModel;
    const metric = root.operationMetrics(p);
    const sellConfig = model ? model.settings(root.riskPolicyState?.sellIntoStrength) : { enabled: true, startR: 2, endR: 2.5, suggestedPercent: 80 };
    const state = model ? model.state(p, metric, sellConfig) : {
      initialRisk: Math.abs((p.entry || 0) - (p.initialStop || p.currentStop || 0)) * (p.initialQty || 0),
      currentR: null,
      ongoingRisk: metric.risk || 0,
      remaining: metric.remaining || 0,
      originalQuantity: p.initialQty || 0,
      realizedQuantity: Math.max(0, (p.initialQty || 0) - (metric.remaining || 0)),
      realizedProfit: metric.realized || 0,
      openProfit: metric.open || 0,
      coverage: null,
      sell: sellConfig,
      sellAvailable: false,
      sellCount: 0,
      freeRoll: false,
      runner: false
    };

    const cachedChart = chartCache.get(String(p.asset || '').trim().toUpperCase())?.data;
    const meta = resolveInstrumentMeta(p, cachedChart?.tickerInfo);
    const isShort = p.direction === 'short';
    const strategyLabel = p.strategyType === 'VOLATILITY_TRADING' ? 'VOLATILITY TRADING' : 'TREND FOLLOWING';
    const entryPrice = Number(p.entry || 0);
    const currentPrice = Number(p.currentPrice ?? p.entry ?? 0);
    const varPct = entryPrice > 0
      ? ((isShort ? (entryPrice - currentPrice) : (currentPrice - entryPrice)) / entryPrice) * 100
      : 0;
    const pnlTone = metric.total > 0.005 ? 'good' : (metric.total < -0.005 ? 'bad' : 'good');
    const varTone = varPct < -0.005 ? 'bad' : 'good';

    const navigable = (root.operationalState?.positions || []).filter(x => !root.operationMetrics(x).closed && !x.isPending && x.status !== 'pending');
    const navIndex = navigable.findIndex(x => String(x.id) === String(p.id));
    const previous = navIndex > 0 ? navigable[navIndex - 1] : null;
    const next = navIndex >= 0 && navIndex < navigable.length - 1 ? navigable[navIndex + 1] : null;
    const navLabel = navIndex >= 0 ? `Posição ${navIndex + 1} de ${navigable.length}` : 'Posição encerrada';

    const grade = String(p.grade || '—').toUpperCase();
    const gradeClass = ['A', 'B', 'C', 'D'].includes(grade) ? `grade-${grade.toLowerCase()}` : 'grade-c';
    const riskBudgetPct = Number(p.riskBudgetPct ?? p.riskPct ?? 0) * 100;
    const execRiskPct = Number(p.executableRiskPct ?? p.riskPct ?? 0) * 100;
    const livePortfolioHeat = typeof root.currentPortfolioHeatPct === 'function' ? root.currentPortfolioHeatPct() : 0;
    const heatPct = Number(p.portfolioHeatAtEntry) > 0 ? Number(p.portfolioHeatAtEntry) : (livePortfolioHeat || Number(metric.riskPct || 0));

    const rubricItems = extractRubricItems(p);
    const nonZeroRubric = rubricItems.filter(i => Number(i.points ?? i.score ?? 0) > 0 || i.selectedRating);
    const displayRubric = (nonZeroRubric.length > 0 ? nonZeroRubric : rubricItems).slice(0, 5);
    const isRubricFallback = displayRubric.length === 0;
    const triggerDisplay = (root.SetupTriggersCatalog ? root.SetupTriggersCatalog.getTriggerLabel(p.setupTrigger || p.setup) : null) || p.setup || 'Trend Following';

    const rubricCriteriaHtml = !isRubricFallback
      ? displayRubric.map(item => {
          const rating = item.selectedRating || item.rating || (Number(item.value) >= 0.8 ? 'good' : (Number(item.value) >= 0.4 ? 'medium' : 'bad'));
          const pts = Number(item.points ?? item.score ?? 0);
          const dotClass = (rating === 'good' || rating === 'healthy') ? 'good' : (rating === 'medium' ? 'medium' : (pts > 0 ? 'good' : 'bad'));
          const symbol = dotClass === 'good' ? '✓' : (dotClass === 'medium' ? '!' : '×');
          const label = item.label || item.key || 'Critério';
          return `<li class="pcc-rubric-row">
            <span class="pcc-rubric-row-left"><span class="pcc-rubric-dot ${dotClass}">${symbol}</span><span>${esc(label)}</span></span>
            <span class="pcc-rubric-pts">${pts > 0 ? '+' : ''}${num(pts, pts % 1 === 0 ? 0 : 1)}</span>
          </li>`;
        }).join('')
      : `<li class="pcc-rubric-row">
          <span class="pcc-rubric-row-left"><span class="pcc-rubric-dot good">✓</span><span>Gatilho: ${esc(triggerDisplay)}</span></span>
          <span class="pcc-rubric-pts">${p.rubricScore != null ? `+${num(p.rubricScore, 0)}` : '—'}</span>
        </li>`;

    const rDisplay = state.currentR == null || Math.abs(state.currentR) < 0.005 ? '–' : multiple(state.currentR);

    const sellStatusLabel = !state.sell.enabled
      ? 'Desativado'
      : (state.sellCount ? 'Realizado' : (state.sellAvailable ? 'Disponível' : 'Em Espera'));
    const sellPillIcon = state.sellAvailable || state.sellCount ? ICONS.checkCircle : ICONS.clock;
    const sellActionBtn = state.sellAvailable && state.currentR != null
      ? `<button type="button" class="pcc-sell-cta" data-pm-partial="${esc(p.id)}">💰 Realizar Parcial →</button>`
      : '';

    const freeRollPillLabel = state.freeRoll ? 'Ativo' : 'Não Atingido';
    const freeRollPillClass = state.freeRoll ? 'good' : 'gold';
    const freeRollPillIcon = state.freeRoll ? ICONS.checkCircle : ICONS.warn;
    const freeRollCoverageTxt = state.coverage != null && state.coverage > 0 ? coverage(state.coverage) : '1,00R (alvo)';

    const runnerPillLabel = state.runner ? 'Em Curso' : 'Em Espera';
    const runnerPillIcon = state.runner ? ICONS.checkCircle : ICONS.clock;

    const events = [...(p.events || [])].sort((a, b) => {
      if (a.type === 'entry' && b.type !== 'entry') return -1;
      if (b.type === 'entry' && a.type !== 'entry') return 1;
      const diff = new Date(a.at) - new Date(b.at);
      if (diff !== 0) return diff;
      return new Date(a.createdAt || a.at) - new Date(b.createdAt || b.at);
    });

    const eventTypeMeta = ev => {
      if (ev.type === 'entry') return { label: 'Entrada', cls: 'entry' };
      if (ev.type === 'scale_in') return { label: `Scale-In #${ev.context?.additionNumber || 1}`, cls: 'entry' };
      if (ev.type === 'update') return { label: 'Stop / Preço', cls: 'update' };
      if (ev.type === 'peeloff') return { label: model?.isSellIntoStrength?.(ev) ? 'Sell Into Strength' : 'Parcial', cls: 'peeloff' };
      if (ev.type === 'close') return { label: 'Encerramento', cls: 'close' };
      return { label: 'Evento', cls: 'entry' };
    };

    const eventRows = [];
    events.forEach(ev => {
      const tMeta = eventTypeMeta(ev);
      const evPnl = (ev.type === 'peeloff' || ev.type === 'close') && Number(ev.qty) > 0 && Number(ev.price) > 0
        ? (isShort ? (entryPrice - Number(ev.price)) : (Number(ev.price) - entryPrice)) * Number(ev.qty) * (Number(p.contractMultiplier || p.contractMult || 1))
        : null;

      eventRows.push(`
        <tr>
          <td><span class="pcc-ev-date"><span class="pcc-ev-dot ${tMeta.cls}"></span>${esc(formatDateTimeFull(ev.at))}</span></td>
          <td><span class="pcc-ev-badge ${tMeta.cls}">${esc(tMeta.label)}</span></td>
          <td class="pcc-td-strong">${ev.qty ? num(ev.qty) : '–'}</td>
          <td class="pcc-td-strong">${ev.price ? num(ev.price, 2) : (ev.stop ? `Stop ${num(ev.stop, 2)}` : '–')}</td>
          <td class="pcc-td-strong" style="color:${evPnl == null ? '#526b5d' : (evPnl >= 0 ? '#136f44' : '#c43e36')}">${evPnl == null ? '–' : money(evPnl)}</td>
        </tr>`);

      if (ev.context?.freeRollActivated) {
        eventRows.push(`
          <tr>
            <td><span class="pcc-ev-date"><span class="pcc-ev-dot peeloff"></span>${esc(formatDateTimeFull(ev.at))}</span></td>
            <td><span class="pcc-ev-badge peeloff">Free Roll Ativado</span></td>
            <td class="pcc-td-strong">–</td><td class="pcc-td-strong">–</td><td class="pcc-td-strong">–</td>
          </tr>`);
      }
    });

    const scaleConfig = root.ScaleInModel ? root.ScaleInModel.settings(root.riskPolicyState?.scaleIn) : { enabled: false };
    const showScaleBtn = scaleConfig.enabled && p.status !== 'closed' && metric.remaining > 0;
    const scaleBtnHtml = showScaleBtn
      ? `<button type="button" class="pcc-act-btn pcc-act-scale pm-scale-in-btn" data-scale-in-btn="${esc(p.id)}">+ Fazer Scale-In</button>`
      : '';

    // Exibe alerta extraordinário de Peel-Off apenas quando o limite de Ongoing Risk for efetivamente excedido
    const rawAdvisorHtml = typeof root.ongoingRiskAdvice === 'function' ? root.ongoingRiskAdvice(p, metric) : '';
    const showAdvisorAlert = rawAdvisorHtml && rawAdvisorHtml.includes('risk-advisor alert');

    host.dataset.currentPositionId = p.id;
    host.innerHTML = `
      <div class="pcc-shell" data-testid="position-command-center" data-position-id="${esc(p.id)}">
        <div class="pcc-topbar">
          <div class="pcc-title-block">
            <h1>Gestão da Posição</h1>
            <p>Acompanhe a performance, o risco e as estratégias de gestão da sua operação.</p>
          </div>
          <div class="pcc-nav-controls">
            <button type="button" class="pcc-back-btn" onclick="go('positions')">← Todas as posições</button>
            <div class="pcc-pager" role="navigation" aria-label="Navegação entre posições abertas">
              <button type="button" class="pcc-pager-btn" ${previous ? `onclick="openPosition('${esc(previous.id)}')"` : 'disabled'} aria-label="Posição anterior">‹</button>
              <span class="pcc-pager-label">${esc(navLabel)}</span>
              <button type="button" class="pcc-pager-btn" ${next ? `onclick="openPosition('${esc(next.id)}')"` : 'disabled'} aria-label="Próxima posição">›</button>
            </div>
          </div>
        </div>

        <section class="pcc-identity-bar" aria-label="Identidade da Operação">
          <div class="pcc-identity-left">
            ${buildCompanyAvatarHtml(meta.symbol)}
            <div class="pcc-asset-meta">
              <div class="pcc-asset-title-row">
                <span class="pcc-ticker">${esc(meta.symbol)}</span>
                <span class="pcc-pill ${isShort ? 'pcc-pill-short' : 'pcc-pill-long'}">${isShort ? '↘ SHORT' : '↗ LONG'}</span>
                <span class="pcc-pill pcc-pill-strategy">${esc(strategyLabel)}</span>
                ${p.mode === 'paper' ? '<span class="pcc-pill pcc-pill-mode">PAPER TRADING</span>' : ''}
              </div>
              <p class="pcc-asset-sub" id="pccIdentitySub">
                <strong>${esc(meta.name)}</strong>
                ${meta.sector ? `<span class="pcc-sub-sep">|</span><span>Setor: ${esc(meta.sector)}</span>` : ''}
                <span class="pcc-sub-sep">|</span>
                <span>Mercado: ${esc(meta.market)}</span>
              </p>
            </div>
          </div>

          <div class="pcc-identity-metrics">
            <div class="pcc-id-metric is-pnl ${pnlTone}">
              <small>Resultado Atual</small>
              <div class="pcc-id-metric-val">
                <strong>${money(metric.total)}</strong>
                <span class="pcc-delta-chip ${varTone}">${num(varPct, 2)}%</span>
              </div>
            </div>
            <div class="pcc-id-metric">
              <small>Preço Atual</small>
              <strong>${money(currentPrice)}</strong>
            </div>
            <div class="pcc-id-metric">
              <small>Preço de Entrada</small>
              <strong>${money(entryPrice)}</strong>
            </div>
            <div class="pcc-id-metric is-var-col">
              <small>Var. desde a Entrada</small>
              <span class="pcc-var-pill ${varTone}">${varPct > 0.005 ? '+' : ''}${num(varPct, 2)}%</span>
            </div>
          </div>
        </section>

        <div class="pcc-main-grid">
          <article class="pcc-card pcc-chart-card">
            <div class="pcc-card-head">
              <div class="pcc-card-title">
                <span class="pcc-head-svg">${ICONS.chartHeader}</span>
                <h2>Gráfico do Ativo (Diário)</h2>
              </div>
              <button type="button" class="pcc-card-link" onclick="window.PositionCommandCenter.openFullTickerChart('${esc(meta.symbol)}')">Abrir gráfico completo ↗</button>
            </div>
            <div class="pcc-chart-box" id="pccDailyChartHost">
              <div class="pcc-chart-empty">Carregando candles diários de ${esc(meta.symbol)}…</div>
            </div>
          </article>

          <article class="pcc-card">
            <div class="pcc-card-head">
              <div class="pcc-card-title">
                <span class="pcc-head-svg">${ICONS.shieldHeader}</span>
                <h2>Performance e Risco</h2>
              </div>
            </div>
            <div class="pcc-perf-grid">
              <div class="pcc-perf-tile">
                <span class="pcc-perf-ico">${ICONS.qtyTile}</span>
                <div class="pcc-perf-body">
                  <small>Quantidade</small>
                  <strong>${num(metric.remaining)}</strong>
                </div>
              </div>
              <div class="pcc-perf-tile">
                <span class="pcc-perf-ico">${ICONS.stopTile}</span>
                <div class="pcc-perf-body">
                  <small>Stop Atual</small>
                  <strong>${money(p.currentStop)}</strong>
                </div>
              </div>
              <div class="pcc-perf-tile">
                <span class="pcc-perf-ico">${ICONS.rTile}</span>
                <div class="pcc-perf-body">
                  <small>R Atual</small>
                  <strong class="${state.currentR > 0.005 ? 'good' : (state.currentR < -0.005 ? 'bad' : '')}">${rDisplay}</strong>
                </div>
              </div>
              <div class="pcc-perf-tile">
                <span class="pcc-perf-ico">${ICONS.riskTile}</span>
                <div class="pcc-perf-body">
                  <small>Ongoing Risk</small>
                  <strong>${money(state.ongoingRisk)}</strong>
                </div>
              </div>
            </div>
          </article>

          <article class="pcc-card">
            <div class="pcc-card-head">
              <div class="pcc-card-title">
                <span class="pcc-head-svg">${ICONS.layersHeader}</span>
                <h2>Trading Rubric</h2>
              </div>
            </div>
            <div class="pcc-rubric-top">
              <div class="pcc-grade-box ${gradeClass}">
                <small>Grade</small>
                <strong>${esc(grade)}</strong>
              </div>
              <div class="pcc-rubric-kpi">
                <small>Risk Budget</small>
                <strong>${num(riskBudgetPct, 2)}%</strong>
              </div>
              <div class="pcc-rubric-kpi">
                <small>Risco Executável</small>
                <strong>${num(execRiskPct, 2)}%</strong>
              </div>
              <div class="pcc-rubric-kpi">
                <small>Portfolio Heat</small>
                <strong>${num(heatPct, 2)}%</strong>
              </div>
            </div>
            <ul class="pcc-rubric-list" id="pccRubricCriteriaList" ${isRubricFallback ? 'data-is-fallback="true"' : ''}>${rubricCriteriaHtml}</ul>
          </article>
        </div>

        <section class="pcc-card pcc-strategic-card" aria-label="Gestão Estratégica da Posição">
          <div class="pcc-card-head">
            <div class="pcc-card-title">
              <span class="pcc-head-svg">${ICONS.targetHeader}</span>
              <h2>Gestão Estratégica da Posição</h2>
            </div>
          </div>
          <div class="pcc-strategic-grid">
            <div class="pcc-strat-box is-green ${state.sellAvailable ? 'is-ready' : ''}">
              <div class="pcc-strat-top">
                <div class="pcc-strat-title-wrap">
                  <span class="pcc-strat-big-ico">${ICONS.sellBars}</span>
                  <div>
                    <h3>Sell Into Strength</h3>
                    <p>Realização parcial na zona de força.</p>
                  </div>
                </div>
                <span class="pcc-status-pill good">${sellPillIcon}<span>${esc(sellStatusLabel)}</span></span>
              </div>
              <div class="pcc-strat-foot">
                <span>Zona alvo: <strong>${num(state.sell.startR, 2)}R – ${num(state.sell.endR, 2)}R</strong> <span class="pcc-foot-sep">|</span> Sugestão: <strong>${num(state.sell.suggestedPercent)}%</strong></span>
                ${sellActionBtn}
              </div>
            </div>

            <div class="pcc-strat-box ${state.freeRoll ? 'is-active-shield' : 'is-gold'}" title="Lucro realizado utilizado no cálculo: ${money(state.realizedProfit)}">
              <div class="pcc-strat-top">
                <div class="pcc-strat-title-wrap">
                  <span class="pcc-strat-big-ico">${state.freeRoll ? ICONS.shieldCheckGreen : ICONS.shieldCheckBlue}</span>
                  <div>
                    <h3>Free Roll</h3>
                    <p>Proteção do capital (risco zero).</p>
                  </div>
                </div>
                <span class="pcc-status-pill ${freeRollPillClass}">${freeRollPillIcon}<span>${esc(freeRollPillLabel)}</span></span>
              </div>
              <div class="pcc-strat-foot">
                <span>Cobertura: <strong>${esc(freeRollCoverageTxt)}</strong> <span class="pcc-foot-sep">|</span> Risco remanescente: <strong>${money(state.ongoingRisk)}</strong></span>
              </div>
            </div>

            <div class="pcc-strat-box is-green">
              <div class="pcc-strat-top">
                <div class="pcc-strat-title-wrap">
                  <span class="pcc-strat-big-ico">${ICONS.rocketGreen}</span>
                  <div>
                    <h3>Runner</h3>
                    <p>Manutenção da posição na tendência.</p>
                  </div>
                </div>
                <span class="pcc-status-pill good">${runnerPillIcon}<span>${esc(runnerPillLabel)}</span></span>
              </div>
              <div class="pcc-strat-foot">
                <span>Original: <strong>${num(state.originalQuantity || p.initialQty)}</strong> <span class="pcc-foot-sep">|</span> Realizado: <strong>${num(state.realizedQuantity)}</strong> <span class="pcc-foot-sep">|</span> Runner: <strong>${num(state.remaining)}</strong></span>
              </div>
            </div>
          </div>
          <dialog class="pm-dialog" id="pm-dialog"></dialog>
        </section>

        <div class="pcc-bottom-grid">
          <section class="pcc-card" aria-label="Histórico da Operação">
            <div class="pcc-card-head">
              <div class="pcc-card-title">
                <span class="pcc-head-svg">${ICONS.calendarHeader}</span>
                <h2>Histórico da Operação</h2>
              </div>
            </div>
            <table class="pcc-history-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Evento</th>
                  <th>Quantidade</th>
                  <th>Preço (R$)</th>
                  <th>Resultado (R$)</th>
                </tr>
              </thead>
              <tbody>${eventRows.join('')}</tbody>
            </table>
            ${p.thesis && p.thesis.trim() ? `<div class="pcc-thesis-box"><strong>Tese da operação:</strong> ${esc(p.thesis)}</div>` : ''}
          </section>

          <section class="pcc-card" aria-label="Próxima Ação">
            <div class="pcc-card-head">
              <div class="pcc-card-title">
                <span class="pcc-head-svg">${ICONS.boltHeader}</span>
                <h2>Próxima Ação</h2>
              </div>
            </div>
            <p class="pcc-action-sub">Escolha a próxima ação para esta posição.</p>
            <div class="pcc-actions-row operations-actions">
              <button type="button" class="pcc-act-btn pcc-act-secondary" onclick="showOperationForm('${esc(p.id)}','update')">
                <span class="pcc-btn-ico">${ICONS.editBtn}</span> Preço ou Stop Mudou
              </button>
              <button type="button" class="pcc-act-btn pcc-act-secondary" onclick="showOperationForm('${esc(p.id)}','peeloff')">
                <span class="pcc-btn-ico">${ICONS.coinsBtn}</span> Registrar Parcial
              </button>
              ${metric.remaining ? `
                <button type="button" class="pcc-act-btn pcc-act-close" onclick="showOperationForm('${esc(p.id)}','close')">
                  <span class="pcc-btn-ico">${ICONS.closeBtn}</span> Encerrar Posição
                </button>` : ''}
            </div>
            ${scaleBtnHtml}
            <div id="operationForm" class="pcc-action-form-host"></div>
            ${showAdvisorAlert ? `<div class="pcc-advisor-wrap">${rawAdvisorHtml}</div>` : ''}
          </section>
        </div>

        ${p.planningScreenshot ? `
          <section class="pcc-card pcc-screenshot-card">
            <div class="pcc-card-head">
              <div class="pcc-card-title">
                <span class="pcc-head-svg">${ICONS.chartHeader}</span>
                <h2>Print do Planejamento</h2>
              </div>
            </div>
            <img src="${esc(p.planningScreenshot)}" alt="Print do planejamento de ${esc(meta.symbol)}" />
          </section>` : ''}
      </div>
    `;

    loadDailyChart(document.getElementById('pccDailyChartHost'), p);
  }

  const previousOpenPosition = root.openPosition;
  if (typeof previousOpenPosition === 'function') {
    root.openPosition = function (id) {
      previousOpenPosition(id);
      const p = (root.operationalState?.positions || []).find(x => String(x.id) === String(id));
      const host = document.getElementById('positionDetail');
      if (!p || !host) return;
      if (p.isPending || p.status === 'pending') return;
      renderCommandCenter(p, host);
    };
  }

  root.PositionCommandCenter = {
    renderCommandCenter,
    resolveInstrumentMeta,
    openFullTickerChart,
    extractCandlesAndSmas
  };
})(typeof window !== 'undefined' ? window : globalThis);
