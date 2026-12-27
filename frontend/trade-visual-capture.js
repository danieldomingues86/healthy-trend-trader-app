/**
 * Ninja Swing Trade — Captura Automática de Fotografias dos Trades (Novo Trade)
 *
 * Responsável por:
 * - Resolver automaticamente o benchmark do ativo selecionado via TradeBenchmarkConfig
 * - Buscar dados reais de mercado via /api/market-data/ticker-chart
 * - Renderizar gráficos fiéis com LightweightCharts (candles, SMA 7, SMA 20, SMA 200,
 *   Bandas de Keltner, Volume e Estocástico Lento 8,3,3) e exportar PNG via takeScreenshot()
 * - Exibir prévia lado a lado no Novo Trade preservando o upload manual como alternativa/complemento
 * - Enviar e confirmar armazenamento permanente via /api/journal-attachments +
 *   /api/trades/:id/visual-snapshots sem bloquear o registro do trade em caso de falha
 */
(function (root) {
  'use strict';

  const CHART_WIDTH = 1280;
  const HEADER_HEIGHT = 72;
  const MAIN_CHART_HEIGHT = 536;
  const SUB_LABEL_HEIGHT = 24;
  const SUB_CHART_HEIGHT = 152;
  const FOOTER_HEIGHT = 26;
  const TOTAL_HEIGHT = HEADER_HEIGHT + MAIN_CHART_HEIGHT + SUB_LABEL_HEIGHT + SUB_CHART_HEIGHT + FOOTER_HEIGHT;
  const VISIBLE_BARS = 80;
  const RIGHT_OFFSET_BARS = 6;
  const CAPTURE_DEBOUNCE_MS = 420;
  const MAX_MANUAL_BYTES = 6 * 1024 * 1024;

  const ICONS = {
    camera: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
    refresh: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
    upload: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    check: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    alert: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    expand: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    benchmark: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    zoomIn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>',
    zoomOut: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>',
    fit: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    plus: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>'
  };

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function getFallbackOrigin() {
    if (typeof root.HEALTHY_TREND_API_URL === 'string' && root.HEALTHY_TREND_API_URL) {
      return root.HEALTHY_TREND_API_URL.replace(/\/+$/, '');
    }
    if (typeof root.location !== 'undefined' && /^https?:$/i.test(root.location?.protocol || '')) {
      return root.location.origin;
    }
    return 'http://localhost:8787';
  }

  function getModel() {
    return root.TradeVisualCaptureModel || null;
  }

  function getBenchmarkConfig() {
    return root.TradeBenchmarkConfig || null;
  }

  function createEmptySlot(role) {
    return {
      role,
      status: 'idle', // idle | preparing | capturing | ready | error | unconfigured
      symbol: '',
      chartTicker: '',
      companyName: '',
      benchmarkName: '',
      displayTitle: '',
      timeframe: 'Diário (1D)',
      timeframeCode: '1D',
      dataSource: '',
      capturedAt: null,
      captureDate: null,
      captureTime: null,
      timezone: 'America/Sao_Paulo',
      displayDateTimeBr: '',
      filename: '',
      indicatorConfigVersion: null,
      indicators: [],
      blob: null,
      previewUrl: null,
      error: null,
      reason: null
    };
  }

  const state = {
    hostEl: null,
    boundForm: false,
    debounceTimer: null,
    requestToken: 0,
    inFlightPromise: null,
    activeKey: '',
    assetSymbol: '',
    market: '',
    timeframeRaw: 'Diário',
    benchmarkInfo: null,
    asset: createEmptySlot('asset'),
    benchmark: createEmptySlot('benchmark'),
    manual: {
      file: null,
      dataUrl: '',
      name: '',
      size: 0,
      contentType: '',
      capturedAt: null,
      replaceMode: 'complement' // complement | replace_asset
    },
    lightboxUrl: null,
    lightboxTitle: '',
    lightboxSubtitle: '',
    lightboxZoom: 1,
    lightboxFit: 'contain', // contain | original
    lightboxPanX: 0,
    lightboxPanY: 0,
    lightboxEscBound: false
  };

  function revokeSlotPreview(slot) {
    if (slot && slot.previewUrl && String(slot.previewUrl).startsWith('blob:')) {
      try { URL.revokeObjectURL(slot.previewUrl); } catch (_) {}
    }
    if (slot) slot.previewUrl = null;
  }

  function formatPriceBr(value, isUs = false) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    const prefix = isUs ? 'US$ ' : 'R$ ';
    return `${prefix}${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function formatPointsBr(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function buildSlopeColoredSeries(points, upColor = '#10b981', downColor = '#ef4444') {
    return points.map((pt, idx) => {
      const prev = idx > 0 ? points[idx - 1].value : pt.value;
      return {
        time: pt.time,
        value: pt.value,
        color: pt.value >= prev ? upColor : downColor
      };
    });
  }

  function drawRoundedPill(ctx, x, y, width, height, radius, fillStyle, strokeStyle) {
    const r = Math.min(radius, height / 2, width / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  /**
   * Renderiza um gráfico real usando LightweightCharts v4.2.0 offscreen e exporta PNG via takeScreenshot().
   * Preserva candles reais, SMA 7, SMA 20, SMA 200, Bandas de Keltner, Volume e Estocástico Lento (8, 3, 3).
   */
  async function renderChartToPngBlob(chartPayload, {
    role = 'asset',
    symbol,
    companyName = '',
    benchmarkName = '',
    timeframeRaw = 'Diário',
    captureStamp
  }) {
    const LWC = root.LightweightCharts;
    const M = getModel();
    if (!LWC || typeof LWC.createChart !== 'function') {
      throw new Error('Biblioteca gráfica LightweightCharts indisponível para captura.');
    }
    if (!M) {
      throw new Error('Modelo de captura visual não carregado.');
    }

    const rawOhlc = Array.isArray(chartPayload?.ohlc) ? chartPayload.ohlc : [];
    const tf = M.normalizeTimeframe(timeframeRaw);
    const candles = M.resampleCandlesForTimeframe(rawOhlc, tf.code);
    if (!candles.length) {
      throw new Error(`Sem dados históricos suficientes para gerar o gráfico de ${symbol}.`);
    }

    const sma20Points = M.calculateSmaPoints(candles, 20);
    const sma200Points = M.calculateSmaPoints(candles, 200);
    const keltner = M.calculateKeltnerPoints(candles, 20, 2.0);
    const stoch = M.calculateSlowStochasticPoints(candles, 8, 3, 3);

    // Container offscreen invisível para renderização nativa do LightweightCharts
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:1280px;pointer-events:none;opacity:0;z-index:-1;';
    const mainEl = document.createElement('div');
    mainEl.style.cssText = `width:${CHART_WIDTH}px;height:${MAIN_CHART_HEIGHT}px;`;
    const subEl = document.createElement('div');
    subEl.style.cssText = `width:${CHART_WIDTH}px;height:${SUB_CHART_HEIGHT}px;`;
    host.append(mainEl, subEl);
    document.body.appendChild(host);

    let mainChart = null;
    let subChart = null;
    try {
      const bg = '#0D1015';
      const gridColor = 'rgba(255, 255, 255, 0.055)';
      const borderColor = 'rgba(255, 255, 255, 0.10)';
      const textColor = '#9CA3AF';

      mainChart = LWC.createChart(mainEl, {
        width: CHART_WIDTH,
        height: MAIN_CHART_HEIGHT,
        layout: {
          background: { type: 'solid', color: bg },
          textColor,
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          fontSize: 12
        },
        grid: {
          vertLines: { color: gridColor },
          horzLines: { color: gridColor }
        },
        crosshair: { mode: 0 },
        rightPriceScale: {
          borderColor,
          scaleMargins: { top: 0.08, bottom: 0.22 },
          minimumWidth: 78
        },
        timeScale: {
          borderColor,
          timeVisible: false,
          rightOffset: RIGHT_OFFSET_BARS
        }
      });

      const candleSeries = mainChart.addCandlestickSeries({
        upColor: '#10b981',
        downColor: '#ef4444',
        borderVisible: false,
        wickUpColor: '#10b981',
        wickDownColor: '#ef4444',
        priceLineVisible: true,
        priceLineColor: 'rgba(148, 163, 184, 0.45)',
        priceLineStyle: 2
      });
      candleSeries.setData(candles);

      if (keltner.upper.length) {
        const kUp = mainChart.addLineSeries({
          color: 'rgba(148, 163, 184, 0.45)',
          lineWidth: 1,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false
        });
        kUp.setData(keltner.upper);
      }
      if (keltner.lower.length) {
        const kLo = mainChart.addLineSeries({
          color: 'rgba(148, 163, 184, 0.45)',
          lineWidth: 1,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false
        });
        kLo.setData(keltner.lower);
      }
      if (sma200Points.length) {
        const sma200Series = mainChart.addLineSeries({
          color: '#ef4444',
          lineWidth: 2.5,
          title: 'SMA 200',
          priceLineVisible: false
        });
        sma200Series.setData(buildSlopeColoredSeries(sma200Points, '#22c55e', '#ef4444'));
      }
      if (sma20Points.length) {
        const sma20Series = mainChart.addLineSeries({
          color: '#16a34a',
          lineWidth: 1.8,
          title: 'SMA 20',
          priceLineVisible: false
        });
        sma20Series.setData(sma20Points);
      }

      const hasVolume = candles.some(c => Number(c.volume) > 0);
      if (hasVolume) {
        const volSeries = mainChart.addHistogramSeries({
          priceFormat: { type: 'volume' },
          priceScaleId: '',
          lastValueVisible: false,
          priceLineVisible: false
        });
        volSeries.priceScale().applyOptions({
          scaleMargins: { top: 0.83, bottom: 0 }
        });
        volSeries.setData(candles.map(c => ({
          time: c.time,
          value: c.volume || 0,
          color: c.close >= c.open ? 'rgba(16, 185, 129, 0.34)' : 'rgba(239, 68, 68, 0.34)'
        })));
      }

      const totalBars = candles.length;
      const fromIdx = Math.max(0, totalBars - VISIBLE_BARS);
      const toIdx = totalBars - 1 + RIGHT_OFFSET_BARS;
      mainChart.timeScale().setVisibleLogicalRange({ from: fromIdx, to: toIdx });

      // Sub-painel do Estocástico Lento (8, 3, 3)
      subChart = LWC.createChart(subEl, {
        width: CHART_WIDTH,
        height: SUB_CHART_HEIGHT,
        layout: {
          background: { type: 'solid', color: '#0A0D12' },
          textColor,
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          fontSize: 11
        },
        grid: {
          vertLines: { color: gridColor },
          horzLines: { color: gridColor }
        },
        crosshair: { mode: 0 },
        rightPriceScale: {
          borderColor,
          scaleMargins: { top: 0.12, bottom: 0.12 },
          minimumWidth: 78
        },
        timeScale: {
          borderColor,
          timeVisible: false,
          rightOffset: RIGHT_OFFSET_BARS
        }
      });

      if (stoch.k.length) {
        const kSeries = subChart.addLineSeries({
          color: '#38bdf8',
          lineWidth: 1.8,
          title: '%K',
          priceLineVisible: false
        });
        kSeries.setData(stoch.k);
        kSeries.createPriceLine({ price: 80, color: 'rgba(239, 68, 68, 0.55)', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '' });
        kSeries.createPriceLine({ price: 20, color: 'rgba(16, 185, 129, 0.55)', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '' });
      }
      if (stoch.d.length) {
        const dSeries = subChart.addLineSeries({
          color: '#fbbf24',
          lineWidth: 1.5,
          title: '%D',
          priceLineVisible: false
        });
        dSeries.setData(stoch.d);
      }
      if (stoch.k.length) {
        const sTotal = stoch.k.length;
        const sFrom = Math.max(0, sTotal - Math.min(VISIBLE_BARS, sTotal));
        subChart.timeScale().setVisibleLogicalRange({ from: sFrom, to: sTotal - 1 + RIGHT_OFFSET_BARS });
      }

      // Aguarda um frame para o LightweightCharts concluir o paint no canvas interno
      await new Promise(resolve => root.requestAnimationFrame(() => root.requestAnimationFrame(resolve)));

      const mainShot = mainChart.takeScreenshot();
      const subShot = subChart.takeScreenshot();

      // Composição final em canvas PNG de alta legibilidade
      const outCanvas = document.createElement('canvas');
      outCanvas.width = CHART_WIDTH;
      outCanvas.height = TOTAL_HEIGHT;
      const ctx = outCanvas.getContext('2d');

      // Fundo base
      ctx.fillStyle = '#0B0E13';
      ctx.fillRect(0, 0, CHART_WIDTH, TOTAL_HEIGHT);

      // Cabeçalho analítico superior
      ctx.fillStyle = '#11151C';
      ctx.fillRect(0, 0, CHART_WIDTH, HEADER_HEIGHT);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(0, HEADER_HEIGHT - 1, CHART_WIDTH, 1);

      const isBench = role === 'benchmark';
      const badgeText = isBench ? 'BENCHMARK DE REFERÊNCIA' : 'ATIVO OPERADO';
      const badgeFill = isBench ? 'rgba(214, 173, 84, 0.16)' : 'rgba(36, 180, 126, 0.16)';
      const badgeStroke = isBench ? 'rgba(214, 173, 84, 0.42)' : 'rgba(36, 180, 126, 0.42)';
      const badgeColor = isBench ? '#F0CF82' : '#4EE0A9';

      ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      const badgeW = Math.ceil(ctx.measureText(badgeText).width) + 22;
      drawRoundedPill(ctx, 20, 14, badgeW, 22, 6, badgeFill, badgeStroke);
      ctx.fillStyle = badgeColor;
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, 31, 25);

      // Timeframe pill
      const tfLabel = tf.display.toUpperCase();
      const tfW = Math.ceil(ctx.measureText(tfLabel).width) + 20;
      drawRoundedPill(ctx, 20 + badgeW + 8, 14, tfW, 22, 6, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.12)');
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(tfLabel, 20 + badgeW + 18, 25);

      // Ticker e nome
      const resolvedName = isBench
        ? (benchmarkName || chartPayload?.tickerInfo?.name || '')
        : (companyName || chartPayload?.tickerInfo?.name || '');
      const titleText = resolvedName && resolvedName.toUpperCase() !== String(symbol).toUpperCase()
        ? `${symbol}  ·  ${resolvedName}`
        : String(symbol);
      ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(titleText.slice(0, 56), 20, 52);

      // Preço de fechamento + variação diária + legenda de indicadores à direita
      const lastCandle = candles[candles.length - 1];
      const prevCandle = candles.length > 1 ? candles[candles.length - 2] : null;
      const pct = prevCandle && prevCandle.close > 0
        ? ((lastCandle.close - prevCandle.close) / prevCandle.close) * 100
        : Number(chartPayload?.tickerInfo?.dayChangePct ?? 0);
      const isIndex = Boolean(isBench || chartPayload?.tickerInfo?.isIndex);
      const isUsStock = String(chartPayload?.tickerInfo?.assetClass || '').toLowerCase() === 'nasdaq';
      const priceText = isIndex
        ? `${formatPointsBr(lastCandle.close)} pts`
        : formatPriceBr(lastCandle.close, isUsStock);
      const pctText = Number.isFinite(pct)
        ? `${pct >= 0 ? '+' : ''}${pct.toFixed(2).replace('.', ',')}%`
        : '';

      ctx.textAlign = 'right';
      ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(`${priceText}${pctText ? `  (${pctText})` : ''}`, CHART_WIDTH - 20, 26);

      ctx.font = '500 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(`SMA 20 · SMA 200 · Keltner · Estocástico (8,3,3)   |   Captura: ${captureStamp.displayDateTimeBr} BRT`, CHART_WIDTH - 20, 52);
      ctx.textAlign = 'left';

      // Gráfico principal
      ctx.drawImage(mainShot, 0, HEADER_HEIGHT, CHART_WIDTH, MAIN_CHART_HEIGHT);

      // Faixa separadora do oscilador
      const subLabelY = HEADER_HEIGHT + MAIN_CHART_HEIGHT;
      ctx.fillStyle = '#0F131A';
      ctx.fillRect(0, subLabelY, CHART_WIDTH, SUB_LABEL_HEIGHT);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(0, subLabelY, CHART_WIDTH, 1);
      ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#94A3B8';
      const lastK = stoch.k.length ? stoch.k[stoch.k.length - 1].value : null;
      const lastD = stoch.d.length ? stoch.d[stoch.d.length - 1].value : null;
      const stochReadout = (lastK != null && lastD != null)
        ? `   ·   %K ${lastK.toFixed(1).replace('.', ',')}   %D ${lastD.toFixed(1).replace('.', ',')}`
        : '';
      ctx.fillText(`ESTOCÁSTICO LENTO (8, 3, 3)${stochReadout}`, 18, subLabelY + 13);

      // Sub-gráfico
      ctx.drawImage(subShot, 0, subLabelY + SUB_LABEL_HEIGHT, CHART_WIDTH, SUB_CHART_HEIGHT);

      // Rodapé de proveniência imutável
      const footerY = subLabelY + SUB_LABEL_HEIGHT + SUB_CHART_HEIGHT;
      ctx.fillStyle = '#0B0E13';
      ctx.fillRect(0, footerY, CHART_WIDTH, FOOTER_HEIGHT);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.fillRect(0, footerY, CHART_WIDTH, 1);
      ctx.font = '500 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#64748B';
      const sourceText = chartPayload?.dataSource || chartPayload?.tickerInfo?.dataSource || (isIndex ? 'Índices Oficiais / Cache Histórico' : 'Dados Históricos Oficiais');
      ctx.fillText(`Fonte: ${sourceText}   ·   Último candle: ${lastCandle.time}`, 18, footerY + 13);
      ctx.textAlign = 'right';
      ctx.fillText('Registro Histórico Imutável · Ninja Swing Trade', CHART_WIDTH - 18, footerY + 13);
      ctx.textAlign = 'left';

      const blob = await new Promise((resolve, reject) => {
        outCanvas.toBlob(value => {
          if (value && value.size > 0) resolve(value);
          else reject(new Error('Falha ao codificar imagem PNG do gráfico.'));
        }, 'image/png');
      });

      return {
        blob,
        dataSource: sourceText,
        companyName: resolvedName,
        lastCandleDate: lastCandle.time
      };
    } finally {
      if (mainChart) { try { mainChart.remove(); } catch (_) {} }
      if (subChart) { try { subChart.remove(); } catch (_) {} }
      host.remove();
    }
  }

  async function fetchTickerChartPayload(ticker) {
    const apiPath = `/api/market-data/ticker-chart?ticker=${encodeURIComponent(ticker)}&_t=${Date.now()}`;
    let payload = null;

    if (root.healthyTrendApi && typeof root.healthyTrendApi.request === 'function') {
      payload = await root.healthyTrendApi.request(apiPath, { method: 'GET' });
    } else {
      const origin = getFallbackOrigin();
      const response = await fetch(`${origin}${apiPath}`, { cache: 'no-store' });
      if (!response.ok) {
        let msg = `Dados gráficos indisponíveis para ${ticker} (HTTP ${response.status}).`;
        try {
          const body = await response.json();
          if (body && body.error) msg = body.error;
        } catch (_) {}
        throw new Error(msg);
      }
      payload = await response.json();
    }

    if (payload && payload.error) {
      throw new Error(payload.error);
    }
    if (!payload || !Array.isArray(payload.ohlc) || payload.ohlc.length < 2) {
      throw new Error(`Histórico de candles indisponível para ${ticker}.`);
    }
    return payload;
  }

  async function captureSlot(slotKey, { symbol, chartTicker, companyName, benchmarkName, timeframeRaw, token }) {
    const M = getModel();
    const slot = state[slotKey];
    const tf = M ? M.normalizeTimeframe(timeframeRaw) : { code: '1D', label: 'Diário', display: 'Diário (1D)' };

    revokeSlotPreview(slot);
    Object.assign(slot, {
      status: 'preparing',
      symbol,
      chartTicker: chartTicker || symbol,
      companyName: companyName || '',
      benchmarkName: benchmarkName || '',
      timeframe: tf.display,
      timeframeCode: tf.code,
      blob: null,
      error: null,
      reason: null
    });
    render();

    try {
      const payload = await fetchTickerChartPayload(chartTicker || symbol);
      if (token !== state.requestToken) return false;

      slot.status = 'capturing';
      render();

      const stamp = M.formatCaptureTimestamp(new Date());
      const rendered = await renderChartToPngBlob(payload, {
        role: slotKey,
        symbol,
        companyName: companyName || payload?.tickerInfo?.name || '',
        benchmarkName: benchmarkName || payload?.tickerInfo?.name || '',
        timeframeRaw,
        captureStamp: stamp
      });

      if (token !== state.requestToken) return false;

      const previewUrl = URL.createObjectURL(rendered.blob);
      const displayTitle = M.buildDisplayTitle({
        role: slotKey,
        symbol,
        companyName: rendered.companyName,
        benchmarkName: slotKey === 'benchmark' ? (benchmarkName || rendered.companyName) : ''
      });

      Object.assign(slot, {
        status: 'ready',
        symbol,
        chartTicker: chartTicker || symbol,
        companyName: slotKey === 'asset' ? (rendered.companyName || companyName || '') : '',
        benchmarkName: slotKey === 'benchmark' ? (benchmarkName || rendered.companyName || '') : '',
        displayTitle,
        timeframe: tf.display,
        timeframeCode: tf.code,
        dataSource: rendered.dataSource,
        capturedAt: stamp.capturedAt,
        captureDate: stamp.captureDate,
        captureTime: stamp.captureTime,
        timezone: stamp.timezone,
        displayDateTimeBr: stamp.displayDateTimeBr,
        filename: M.buildSnapshotFilename({
          symbol,
          role: slotKey,
          timeframeCode: tf.code,
          compactStamp: stamp.compactStamp,
          ext: 'png'
        }),
        indicatorConfigVersion: M.INDICATOR_CONFIG_VERSION,
        indicators: [...M.DEFAULT_INDICATORS],
        blob: rendered.blob,
        previewUrl,
        error: null,
        reason: null
      });
      render();
      return true;
    } catch (err) {
      if (token !== state.requestToken) return false;
      Object.assign(slot, {
        status: 'error',
        blob: null,
        error: err?.message || `Falha ao capturar gráfico de ${symbol}.`
      });
      render();
      return false;
    }
  }

  function readFormSelection() {
    const assetEl = document.getElementById('tradeAsset');
    const marketEl = document.getElementById('tradeMarket');
    const tfEl = document.getElementById('tradeTimeframe');
    const symbol = String(assetEl?.value || '').trim().toUpperCase();
    const market = String(marketEl?.value || '').trim();
    const timeframeRaw = String(tfEl?.value || 'Diário').trim() || 'Diário';
    const catalog = root.HealthyTrendInstruments;
    const instrument = symbol && catalog && typeof catalog.find === 'function'
      ? catalog.find(symbol, market)
      : null;
    return {
      symbol,
      market,
      timeframeRaw,
      companyName: instrument?.name || ''
    };
  }

  async function refreshForCurrentForm({ force = false, onlyRole = null } = {}) {
    const cfg = getBenchmarkConfig();
    const M = getModel();
    const sel = readFormSelection();
    const tf = M ? M.normalizeTimeframe(sel.timeframeRaw) : { code: '1D', display: 'Diário (1D)' };

    if (!sel.symbol || sel.symbol.length < 2) {
      state.requestToken += 1;
      state.activeKey = '';
      state.assetSymbol = '';
      state.market = sel.market;
      state.timeframeRaw = sel.timeframeRaw;
      state.benchmarkInfo = null;
      revokeSlotPreview(state.asset);
      revokeSlotPreview(state.benchmark);
      state.asset = createEmptySlot('asset');
      state.benchmark = createEmptySlot('benchmark');
      render();
      return;
    }

    const benchInfo = cfg
      ? cfg.resolveBenchmark({ symbol: sel.symbol, market: sel.market })
      : { configured: false, benchmarkId: null, reason: 'Configuração de benchmarks indisponível.' };

    const nextKey = `${sel.symbol}|${sel.market}|${tf.code}|${benchInfo.benchmarkId || 'NONE'}`;
    if (!force && !onlyRole && nextKey === state.activeKey && (state.asset.status === 'ready' || state.asset.status === 'capturing' || state.asset.status === 'preparing')) {
      return state.inFlightPromise;
    }

    state.activeKey = nextKey;
    state.assetSymbol = sel.symbol;
    state.market = sel.market;
    state.timeframeRaw = sel.timeframeRaw;
    state.benchmarkInfo = benchInfo;

    const token = ++state.requestToken;

    const run = (async () => {
      const tasks = [];

      if (!onlyRole || onlyRole === 'asset') {
        tasks.push(captureSlot('asset', {
          symbol: sel.symbol,
          chartTicker: sel.symbol,
          companyName: sel.companyName,
          timeframeRaw: sel.timeframeRaw,
          token
        }));
      }

      if (!onlyRole || onlyRole === 'benchmark') {
        if (benchInfo.configured && benchInfo.benchmarkId) {
          tasks.push(captureSlot('benchmark', {
            symbol: benchInfo.benchmarkId,
            chartTicker: benchInfo.chartTicker || benchInfo.benchmarkId,
            benchmarkName: benchInfo.benchmarkName || benchInfo.benchmarkFullName || benchInfo.benchmarkId,
            timeframeRaw: sel.timeframeRaw,
            token
          }));
        } else {
          revokeSlotPreview(state.benchmark);
          state.benchmark = Object.assign(createEmptySlot('benchmark'), {
            status: 'unconfigured',
            timeframe: tf.display,
            timeframeCode: tf.code,
            reason: benchInfo.reason || `Benchmark não configurado para ${sel.symbol}.`
          });
          render();
        }
      }

      await Promise.allSettled(tasks);
    })();

    state.inFlightPromise = run;
    return run;
  }

  function scheduleRefresh(delayMs = CAPTURE_DEBOUNCE_MS) {
    if (state.debounceTimer) clearTimeout(state.debounceTimer);
    state.debounceTimer = setTimeout(() => {
      state.debounceTimer = null;
      refreshForCurrentForm({ force: false });
    }, delayMs);
  }

  /**
   * Garante captura atualizada no momento do registro da entrada (com limite de tempo
   * para nunca bloquear a abertura de uma operação válida).
   */
  async function ensureEntryCapturesReady({ timeoutMs = 8000 } = {}) {
    if (state.debounceTimer) {
      clearTimeout(state.debounceTimer);
      state.debounceTimer = null;
    }
    const sel = readFormSelection();
    if (!sel.symbol) return;

    const needsCapture = state.assetSymbol !== sel.symbol
      || state.asset.status === 'idle'
      || (state.benchmarkInfo?.configured && state.benchmark.status === 'idle');

    const pending = needsCapture
      ? refreshForCurrentForm({ force: true })
      : (state.inFlightPromise || Promise.resolve());

    await Promise.race([
      pending.catch(() => null),
      new Promise(resolve => setTimeout(resolve, timeoutMs))
    ]);
  }

  function setManualFile(file) {
    if (!file) return;
    if (!String(file.type || '').startsWith('image/')) {
      root.showToast?.('Selecione uma imagem (PNG, JPG ou WEBP).');
      return;
    }
    if (file.size > MAX_MANUAL_BYTES) {
      root.showToast?.('Use uma imagem de até 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      state.manual = {
        file,
        dataUrl,
        name: file.name || 'anexo_manual.png',
        size: file.size,
        contentType: file.type || 'image/png',
        capturedAt: new Date().toISOString(),
        replaceMode: state.manual.replaceMode || 'complement'
      };
      // Compatibilidade legada com tradePlanningScreenshot em index.html
      try { root.tradePlanningScreenshot = dataUrl; } catch (_) {}
      render();
    };
    reader.readAsDataURL(file);
  }

  function clearManualFile() {
    state.manual = {
      file: null,
      dataUrl: '',
      name: '',
      size: 0,
      contentType: '',
      capturedAt: null,
      replaceMode: 'complement'
    };
    try { root.tradePlanningScreenshot = ''; } catch (_) {}
    render();
  }

  function getManualDataUrl() {
    return state.manual.dataUrl || '';
  }

  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl || '').split(',');
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  /**
   * Envia os arquivos PNG capturados e o anexo manual (se existir) para o armazenamento privado
   * (/api/journal-attachments) e vincula os metadados imutáveis ao trade (/api/trades/:id/visual-snapshots).
   * Falhas parciais preservam as imagens confirmadas e nunca impedem o trade de existir.
   */
  async function persistForTrade(tradeId, { asset, market, timeframe } = {}) {
    const M = getModel();
    const api = root.healthyTrendApi;
    if (!tradeId || !api || typeof api.uploadFile !== 'function' || typeof api.request !== 'function' || !api.isAuthenticated()) {
      return { saved: [], failed: [], visualSnapshots: [] };
    }

    const recordHeader = `trade_${String(tradeId).replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const symbolUpper = String(asset || state.assetSymbol || 'ATIVO').trim().toUpperCase();
    const tf = M ? M.normalizeTimeframe(timeframe || state.timeframeRaw || 'Diário') : { code: '1D', display: 'Diário (1D)' };

    const uploadQueue = [];
    const replaceAssetWithManual = Boolean(state.manual.dataUrl && state.manual.replaceMode === 'replace_asset');

    // 1. Fotografia automática do ativo (a menos que o usuário tenha escolhido explicitamente substituir pela manual)
    if (!replaceAssetWithManual && state.asset.status === 'ready' && state.asset.blob) {
      uploadQueue.push({
        label: `Gráfico do ativo (${state.asset.symbol})`,
        role: 'asset',
        origin: 'auto_chart_capture',
        file: new File([state.asset.blob], state.asset.filename || `${symbolUpper}_entrada_asset.png`, { type: 'image/png' }),
        meta: {
          role: 'asset',
          origin: 'auto_chart_capture',
          phase: 'entry',
          symbol: state.asset.symbol,
          assetSymbol: state.asset.symbol,
          benchmarkSymbol: state.benchmarkInfo?.benchmarkId || null,
          companyName: state.asset.companyName || null,
          displayTitle: state.asset.displayTitle,
          capturedAt: state.asset.capturedAt,
          captureDate: state.asset.captureDate,
          captureTime: state.asset.captureTime,
          timezone: state.asset.timezone,
          timeframe: state.asset.timeframe,
          timeframeCode: state.asset.timeframeCode,
          dataSource: state.asset.dataSource,
          indicatorConfigVersion: state.asset.indicatorConfigVersion,
          indicators: state.asset.indicators
        }
      });
    } else if (!replaceAssetWithManual && state.asset.status === 'error') {
      // Falha registrada para reportar honestamente sem inventar foto
    }

    // 2. Fotografia automática do benchmark (quando configurado e pronto)
    if (state.benchmark.status === 'ready' && state.benchmark.blob) {
      uploadQueue.push({
        label: `Benchmark (${state.benchmark.symbol})`,
        role: 'benchmark',
        origin: 'auto_chart_capture',
        file: new File([state.benchmark.blob], state.benchmark.filename || `${state.benchmark.symbol}_entrada_benchmark.png`, { type: 'image/png' }),
        meta: {
          role: 'benchmark',
          origin: 'auto_chart_capture',
          phase: 'entry',
          symbol: state.benchmark.symbol,
          assetSymbol: symbolUpper,
          benchmarkSymbol: state.benchmark.symbol,
          benchmarkName: state.benchmark.benchmarkName || null,
          displayTitle: state.benchmark.displayTitle,
          capturedAt: state.benchmark.capturedAt,
          captureDate: state.benchmark.captureDate,
          captureTime: state.benchmark.captureTime,
          timezone: state.benchmark.timezone,
          timeframe: state.benchmark.timeframe,
          timeframeCode: state.benchmark.timeframeCode,
          dataSource: state.benchmark.dataSource,
          indicatorConfigVersion: state.benchmark.indicatorConfigVersion,
          indicators: state.benchmark.indicators
        }
      });
    }

    // 3. Fotografia manual (preservada como complemento ou substituição explícita)
    if (state.manual.dataUrl) {
      const manualBlob = state.manual.file || dataUrlToBlob(state.manual.dataUrl);
      if (manualBlob) {
        const stamp = M ? M.formatCaptureTimestamp(state.manual.capturedAt || new Date()) : { capturedAt: new Date().toISOString() };
        const ext = (state.manual.name.split('.').pop() || 'png').toLowerCase();
        const manualFile = manualBlob instanceof File
          ? manualBlob
          : new File([manualBlob], M ? M.buildSnapshotFilename({ symbol: symbolUpper, role: 'manual', timeframeCode: tf.code, compactStamp: stamp.compactStamp, ext }) : `${symbolUpper}_manual.png`, { type: state.manual.contentType || 'image/png' });
        uploadQueue.push({
          label: `Anexo manual (${state.manual.name || symbolUpper})`,
          role: replaceAssetWithManual ? 'asset' : 'manual',
          origin: 'manual_upload',
          file: manualFile,
          meta: {
            role: replaceAssetWithManual ? 'asset' : 'manual',
            origin: 'manual_upload',
            phase: 'entry',
            symbol: symbolUpper,
            assetSymbol: symbolUpper,
            benchmarkSymbol: state.benchmarkInfo?.benchmarkId || null,
            displayTitle: replaceAssetWithManual ? `ANEXO MANUAL (ATIVO) — ${symbolUpper}` : `ANEXO MANUAL — ${symbolUpper}`,
            capturedAt: stamp.capturedAt,
            captureDate: stamp.captureDate,
            captureTime: stamp.captureTime,
            timezone: stamp.timezone,
            timeframe: tf.display,
            timeframeCode: tf.code,
            dataSource: 'Upload manual do trader',
            replacesAutoRole: replaceAssetWithManual ? 'asset' : null
          }
        });
      }
    }

    const failed = [];
    if (!replaceAssetWithManual && state.asset.status === 'error') {
      failed.push({ role: 'asset', label: `Gráfico do ativo (${symbolUpper})`, error: state.asset.error || 'Falha na captura automática.' });
    }
    if (state.benchmarkInfo?.configured && state.benchmark.status === 'error') {
      failed.push({ role: 'benchmark', label: `Benchmark (${state.benchmarkInfo.benchmarkId})`, error: state.benchmark.error || 'Falha na captura automática.' });
    }

    const uploadedSnapshots = [];
    for (const item of uploadQueue) {
      try {
        const res = await api.uploadFile('/api/journal-attachments', item.file, { 'X-Journal-Record': recordHeader });
        const att = res && res.attachment;
        if (!att || !att.id) throw new Error('Resposta inválida do servidor ao salvar imagem.');
        uploadedSnapshots.push({
          ...item.meta,
          id: att.id,
          attachmentId: att.id,
          tradeId: String(tradeId),
          name: att.name || item.file.name,
          contentType: att.type || item.file.type || 'image/png',
          byteSize: Number(att.size || item.file.size || 0) || null
        });
      } catch (err) {
        failed.push({
          role: item.role,
          label: item.label,
          error: err?.message || 'Falha ao enviar arquivo para o armazenamento.'
        });
      }
    }

    let confirmedSnapshots = [];
    if (uploadedSnapshots.length > 0) {
      try {
        const linkRes = await api.request(`/api/trades/${encodeURIComponent(tradeId)}/visual-snapshots`, {
          method: 'POST',
          body: JSON.stringify({
            snapshots: uploadedSnapshots,
            allowExplicitManualReplace: replaceAssetWithManual
          })
        });
        confirmedSnapshots = Array.isArray(linkRes?.visualSnapshots) ? linkRes.visualSnapshots : uploadedSnapshots;
      } catch (err) {
        failed.push({
          role: 'link',
          label: 'Vínculo das fotografias à operação',
          error: err?.message || 'Não foi possível confirmar o vínculo das imagens no banco.'
        });
      }
    }

    return {
      saved: confirmedSnapshots,
      failed,
      visualSnapshots: confirmedSnapshots
    };
  }

  function statusBadgeInfo(slot) {
    switch (slot.status) {
      case 'preparing':
        return { cls: 'is-loading', text: 'Preparando…', fullText: 'Preparando gráfico' };
      case 'capturing':
        return { cls: 'is-loading', text: 'Capturando…', fullText: 'Capturando fotografia' };
      case 'ready':
        return { cls: 'is-ready', text: 'Registrada', fullText: 'Fotografia registrada' };
      case 'error':
        return { cls: 'is-error', text: 'Falha', fullText: 'Falha na captura' };
      case 'unconfigured':
        return { cls: 'is-muted', text: 'Sem benchmark', fullText: 'Benchmark não configurado' };
      default:
        return { cls: 'is-idle', text: 'Aguardando', fullText: 'Aguardando seleção do ativo' };
    }
  }

  function globalSummaryBadge() {
    if (!state.assetSymbol) {
      return { cls: 'is-idle', text: 'Aguardando ativo' };
    }
    if (state.asset.status === 'preparing' || state.benchmark.status === 'preparing') {
      return { cls: 'is-loading', text: 'Preparando…' };
    }
    if (state.asset.status === 'capturing' || state.benchmark.status === 'capturing') {
      return { cls: 'is-loading', text: 'Capturando…' };
    }
    const assetOk = state.asset.status === 'ready';
    const benchOk = state.benchmark.status === 'ready';
    const benchUnconf = state.benchmark.status === 'unconfigured';
    if (assetOk && benchOk) {
      return { cls: 'is-ready', text: '2 fotos prontas' };
    }
    if (assetOk && benchUnconf) {
      return { cls: 'is-ready', text: '1 foto pronta' };
    }
    if (state.asset.status === 'error' || state.benchmark.status === 'error') {
      return { cls: 'is-error', text: 'Captura com falha' };
    }
    return { cls: 'is-idle', text: 'Pronto' };
  }

  function renderSlotCard(slot, roleTag) {
    const badge = statusBadgeInfo(slot);
    const isBench = slot.role === 'benchmark';
    const tickerLabel = slot.symbol
      ? slot.symbol
      : (isBench && state.benchmarkInfo?.benchmarkId ? state.benchmarkInfo.benchmarkId : (isBench ? 'Sem benchmark' : 'Selecione'));
    const subName = isBench
      ? (slot.benchmarkName || state.benchmarkInfo?.benchmarkName || '')
      : (slot.companyName || '');
    const tfShort = slot.timeframeCode || '1D';

    let stageHtml = '';
    if (slot.status === 'ready' && slot.previewUrl) {
      stageHtml = `<div class="tvc-preview-wrap" data-tvc-open-lightbox="${esc(slot.role)}" role="button" tabindex="0" title="Clique para ampliar a imagem original de ${esc(tickerLabel)}">
        <img src="${esc(slot.previewUrl)}" alt="Miniatura do gráfico de ${esc(tickerLabel)}" class="tvc-preview-img" />
        <button type="button" class="tvc-expand-btn" data-tvc-open-lightbox="${esc(slot.role)}" aria-label="Ampliar ${esc(tickerLabel)}" title="Visualização ampliada">
          ${ICONS.expand}<span>Ampliar</span>
        </button>
      </div>`;
    } else if (slot.status === 'preparing' || slot.status === 'capturing') {
      stageHtml = `<div class="tvc-state-box is-loading" role="status" aria-live="polite">
        <div class="tvc-spinner" aria-hidden="true"></div>
        <strong>${slot.status === 'preparing' ? 'Preparando…' : 'Capturando…'}</strong>
      </div>`;
    } else if (slot.status === 'unconfigured') {
      stageHtml = `<div class="tvc-state-box is-muted" role="status" title="${esc(slot.reason || 'Benchmark não configurado')}">
        <span class="tvc-state-ico">${ICONS.benchmark}</span>
        <strong>Benchmark não configurado</strong>
      </div>`;
    } else if (slot.status === 'error') {
      stageHtml = `<div class="tvc-state-box is-error" role="alert" title="${esc(slot.error || 'Falha na captura')}">
        <strong>Falha em ${esc(tickerLabel)}</strong>
        <button type="button" class="tvc-retry-btn" data-tvc-retry="${esc(slot.role)}">${ICONS.refresh}<span>Tentar novamente</span></button>
      </div>`;
    } else {
      stageHtml = `<div class="tvc-state-box is-idle">
        <span class="tvc-state-ico">${isBench ? ICONS.benchmark : ICONS.camera}</span>
        <strong>Aguardando ativo</strong>
      </div>`;
    }

    const timeShort = slot.captureTime ? `${String(slot.captureTime).slice(0, 5)} BRT` : '';
    const metaFooter = slot.status === 'ready'
      ? `<footer class="tvc-card-foot" title="${esc(slot.displayDateTimeBr)} BRT · ${esc(slot.dataSource)}">
          <span>${esc(timeShort || slot.displayDateTimeBr)}</span>
          <span class="tvc-foot-src">${esc(slot.dataSource)}</span>
        </footer>`
      : '';

    return `<article class="tvc-card tvc-card--${esc(slot.role)} is-${esc(slot.status)}" data-tvc-slot="${esc(slot.role)}">
      <header class="tvc-card-head">
        <div class="tvc-card-top">
          <span class="tvc-slot-kicker">${esc(roleTag)}</span>
          <span class="tvc-status-pill ${badge.cls}" title="${esc(badge.fullText)}">${esc(badge.text)}</span>
        </div>
        <div class="tvc-card-title-row">
          <strong title="${esc(subName ? `${tickerLabel} · ${subName}` : tickerLabel)}">${esc(tickerLabel)}</strong>
          <span class="tvc-tf-pill">${esc(tfShort)}</span>
        </div>
      </header>
      <div class="tvc-stage">${stageHtml}</div>
      ${metaFooter}
    </article>`;
  }

  function closeLightbox() {
    state.lightboxUrl = null;
    state.lightboxZoom = 1;
    state.lightboxFit = 'contain';
    state.lightboxPanX = 0;
    state.lightboxPanY = 0;
    renderLightbox();
  }

  function openLightbox({ url, title, subtitle }) {
    if (!url) return;
    state.lightboxUrl = url;
    state.lightboxTitle = title || 'Fotografia da operação';
    state.lightboxSubtitle = subtitle || '';
    state.lightboxZoom = 1;
    state.lightboxFit = 'contain';
    state.lightboxPanX = 0;
    state.lightboxPanY = 0;
    renderLightbox();
  }

  function ensureLightboxKeyHandler() {
    if (state.lightboxEscBound || typeof document === 'undefined') return;
    state.lightboxEscBound = true;
    document.addEventListener('keydown', event => {
      if (!state.lightboxUrl) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === '+' || event.key === '=') {
        state.lightboxZoom = Math.min(3.5, Math.round((state.lightboxZoom + 0.35) * 100) / 100);
        renderLightbox();
      } else if (event.key === '-') {
        state.lightboxZoom = Math.max(0.5, Math.round((state.lightboxZoom - 0.35) * 100) / 100);
        if (state.lightboxZoom <= 1) { state.lightboxPanX = 0; state.lightboxPanY = 0; }
        renderLightbox();
      }
    });
  }

  function renderLightbox() {
    ensureLightboxKeyHandler();
    let modal = document.getElementById('tvcLightboxModal');
    if (!state.lightboxUrl) {
      if (modal) modal.remove();
      return;
    }
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tvcLightboxModal';
      modal.className = 'tvc-lightbox-backdrop';
      document.body.appendChild(modal);
    }

    const zoomPct = Math.round(state.lightboxZoom * 100);
    const isOriginal = state.lightboxFit === 'original';
    const isPannable = state.lightboxZoom > 1 || isOriginal;
    const transformStyle = `transform: translate(${state.lightboxPanX}px, ${state.lightboxPanY}px) scale(${state.lightboxZoom});`;

    modal.innerHTML = `<div class="tvc-lightbox-dialog" role="dialog" aria-modal="true" aria-label="${esc(state.lightboxTitle)}">
      <header class="tvc-lightbox-head">
        <div class="tvc-lightbox-id">
          <strong>${esc(state.lightboxTitle)}</strong>
          <small>${esc(state.lightboxSubtitle)}</small>
        </div>
        <div class="tvc-lightbox-tools">
          <button type="button" class="tvc-lb-tool" data-tvc-lb-zoom="out" ${state.lightboxZoom <= 0.5 ? 'disabled' : ''} aria-label="Diminuir zoom" title="Diminuir zoom (-)">${ICONS.zoomOut}</button>
          <span class="tvc-lb-zoom-readout">${zoomPct}%</span>
          <button type="button" class="tvc-lb-tool" data-tvc-lb-zoom="in" ${state.lightboxZoom >= 3.5 ? 'disabled' : ''} aria-label="Aumentar zoom" title="Aumentar zoom (+)">${ICONS.zoomIn}</button>
          <button type="button" class="tvc-lb-tool ${!isOriginal && state.lightboxZoom === 1 ? 'is-active' : ''}" data-tvc-lb-zoom="fit" title="Ajustar à tela">${ICONS.fit}<span>Ajustar</span></button>
          <button type="button" class="tvc-lb-tool ${isOriginal ? 'is-active' : ''}" data-tvc-lb-zoom="original" title="Tamanho original (1:1)">1:1</button>
          <button type="button" class="tvc-lightbox-close" data-tvc-close-lightbox aria-label="Fechar prévia (Esc)" title="Fechar (Esc)">${ICONS.close}</button>
        </div>
      </header>
      <div class="tvc-lightbox-body ${isPannable ? 'is-pannable' : ''} ${isOriginal ? 'is-original' : 'is-contain'}" data-tvc-lb-stage>
        <img src="${esc(state.lightboxUrl)}" alt="${esc(state.lightboxTitle)}" style="${transformStyle}" draggable="false" data-tvc-lb-img />
      </div>
      <footer class="tvc-lightbox-foot">
        <span>Imagem original em alta resolução preservada sem redimensionamento</span>
        <small>Duplo clique para ampliar · Arraste para mover com zoom · Esc para fechar</small>
      </footer>
    </div>`;

    modal.onclick = e => {
      if (e.target === modal || e.target.closest('[data-tvc-close-lightbox]')) {
        closeLightbox();
      }
    };

    modal.querySelectorAll('[data-tvc-lb-zoom]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const act = btn.dataset.tvcLbZoom;
        if (act === 'in') {
          state.lightboxZoom = Math.min(3.5, Math.round((state.lightboxZoom + 0.35) * 100) / 100);
        } else if (act === 'out') {
          state.lightboxZoom = Math.max(0.5, Math.round((state.lightboxZoom - 0.35) * 100) / 100);
          if (state.lightboxZoom <= 1) { state.lightboxPanX = 0; state.lightboxPanY = 0; }
        } else if (act === 'fit') {
          state.lightboxFit = 'contain';
          state.lightboxZoom = 1;
          state.lightboxPanX = 0;
          state.lightboxPanY = 0;
        } else if (act === 'original') {
          state.lightboxFit = 'original';
          state.lightboxZoom = 1;
          state.lightboxPanX = 0;
          state.lightboxPanY = 0;
        }
        renderLightbox();
      });
    });

    const stage = modal.querySelector('[data-tvc-lb-stage]');
    const img = modal.querySelector('[data-tvc-lb-img]');
    if (stage && img) {
      img.addEventListener('dblclick', e => {
        e.stopPropagation();
        if (state.lightboxZoom > 1 || state.lightboxFit === 'original') {
          state.lightboxFit = 'contain';
          state.lightboxZoom = 1;
          state.lightboxPanX = 0;
          state.lightboxPanY = 0;
        } else {
          state.lightboxZoom = 2;
        }
        renderLightbox();
      });

      let dragging = false;
      let startX = 0;
      let startY = 0;
      let originX = 0;
      let originY = 0;

      stage.addEventListener('mousedown', e => {
        if (state.lightboxZoom <= 1 && state.lightboxFit !== 'original') return;
        dragging = true;
        startX = e.clientX;
        startY = e.clientY;
        originX = state.lightboxPanX;
        originY = state.lightboxPanY;
        stage.classList.add('is-dragging');
        e.preventDefault();
      });

      const onMove = e => {
        if (!dragging) return;
        state.lightboxPanX = originX + (e.clientX - startX);
        state.lightboxPanY = originY + (e.clientY - startY);
        img.style.transform = `translate(${state.lightboxPanX}px, ${state.lightboxPanY}px) scale(${state.lightboxZoom})`;
      };
      const onUp = () => {
        if (!dragging) return;
        dragging = false;
        stage.classList.remove('is-dragging');
      };
      stage.addEventListener('mousemove', onMove);
      stage.addEventListener('mouseup', onUp);
      stage.addEventListener('mouseleave', onUp);
    }
  }

  function render() {
    const host = state.hostEl;
    if (!host) return;
    const summary = globalSummaryBadge();
    const hasManual = Boolean(state.manual.dataUrl);

    host.innerHTML = `
      <header class="tvc-header">
        <div class="tvc-eyebrow-row">
          <span class="tvc-eyebrow">${ICONS.camera} REGISTRO VISUAL</span>
          <span class="tvc-status-pill ${summary.cls}">${esc(summary.text)}</span>
        </div>
        <button type="button" class="tvc-action-btn" id="tvcRecaptureBtn" ${state.assetSymbol ? '' : 'disabled'} title="Recapturar gráfico do ativo e do benchmark agora">
          ${ICONS.refresh}<span>Recapturar</span>
        </button>
      </header>

      <div class="tvc-grid">
        ${renderSlotCard(state.asset, 'ATIVO')}
        ${renderSlotCard(state.benchmark, 'BENCHMARK')}
      </div>

      <div class="tvc-manual-panel ${hasManual ? 'has-manual' : ''}">
        <div class="tvc-manual-compact-row">
          <label class="trade-screenshot-drop tvc-manual-trigger" id="tradeScreenshotDrop" title="Clique ou arraste PNG, JPG ou WEBP (até 6 MB)">
            <input id="tradeScreenshotInput" type="file" accept="image/png,image/jpeg,image/webp" />
            ${ICONS.plus}
            <span>${hasManual ? 'Trocar foto manual' : 'Adicionar fotografia manual'}</span>
          </label>
          ${!hasManual ? '<small class="tvc-manual-hint">Opcional · PNG, JPG ou WEBP</small>' : `
            <select id="tvcManualReplaceMode" class="tvc-manual-select" aria-label="Modo do anexo manual" title="Como vincular a fotografia manual">
              <option value="complement" ${state.manual.replaceMode !== 'replace_asset' ? 'selected' : ''}>Complementar</option>
              <option value="replace_asset" ${state.manual.replaceMode === 'replace_asset' ? 'selected' : ''}>Substituir ativo</option>
            </select>
          `}
        </div>

        <div class="trade-screenshot-preview tvc-manual-preview ${hasManual ? 'has-image' : ''}" id="tradeScreenshotPreview">
          <div class="tvc-manual-preview-bar">
            <button type="button" class="tvc-manual-thumb-btn" data-tvc-open-manual-lightbox title="Ampliar fotografia manual">
              <img id="tradeScreenshotImage" ${hasManual ? `src="${esc(state.manual.dataUrl)}"` : ''} alt="Miniatura da fotografia manual" />
            </button>
            <div class="tvc-manual-file-info">
              <span class="tvc-manual-tag">Manual</span>
              <strong title="${esc(state.manual.name || 'Fotografia manual')}">${esc(state.manual.name || 'Fotografia manual')}</strong>
            </div>
            <button class="secondary tvc-manual-remove-btn" type="button" id="removeTradeScreenshot" title="Remover fotografia manual">Remover</button>
          </div>
        </div>
      </div>
    `;

    bindHostEvents(host);
  }

  function bindHostEvents(host) {
    const recaptureBtn = host.querySelector('#tvcRecaptureBtn');
    recaptureBtn?.addEventListener('click', () => {
      refreshForCurrentForm({ force: true });
    });

    host.querySelectorAll('[data-tvc-retry]').forEach(btn => {
      btn.addEventListener('click', () => {
        const role = btn.dataset.tvcRetry;
        refreshForCurrentForm({ force: true, onlyRole: role });
      });
    });

    host.querySelectorAll('[data-tvc-open-lightbox]').forEach(el => {
      const triggerOpen = event => {
        if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        const role = el.dataset.tvcOpenLightbox;
        const slot = state[role];
        if (!slot || !slot.previewUrl) return;
        openLightbox({
          url: slot.previewUrl,
          title: slot.displayTitle || slot.symbol,
          subtitle: `${slot.timeframe} · Capturado em ${slot.displayDateTimeBr} BRT · ${slot.dataSource}`
        });
      };
      el.addEventListener('click', triggerOpen);
      if (el.getAttribute('role') === 'button') {
        el.addEventListener('keydown', triggerOpen);
      }
    });

    host.querySelector('[data-tvc-open-manual-lightbox]')?.addEventListener('click', () => {
      if (!state.manual.dataUrl) return;
      openLightbox({
        url: state.manual.dataUrl,
        title: `ANEXO MANUAL — ${state.assetSymbol || 'OPERAÇÃO'}`,
        subtitle: `${state.manual.name || 'Fotografia manual'} · Upload manual do trader`
      });
    });

    const input = host.querySelector('#tradeScreenshotInput');
    const drop = host.querySelector('#tradeScreenshotDrop');
    input?.addEventListener('change', () => setManualFile(input.files?.[0]));
    if (drop) {
      ['dragenter', 'dragover'].forEach(type => drop.addEventListener(type, event => {
        event.preventDefault();
        drop.classList.add('dragover');
      }));
      ['dragleave', 'drop'].forEach(type => drop.addEventListener(type, event => {
        event.preventDefault();
        drop.classList.remove('dragover');
      }));
      drop.addEventListener('drop', event => setManualFile(event.dataTransfer?.files?.[0]));
    }

    const removeBtn = host.querySelector('#removeTradeScreenshot');
    removeBtn?.addEventListener('click', clearManualFile);

    const replaceSel = host.querySelector('#tvcManualReplaceMode');
    replaceSel?.addEventListener('change', () => {
      state.manual.replaceMode = replaceSel.value === 'replace_asset' ? 'replace_asset' : 'complement';
    });
  }

  function bindFormListeners() {
    if (state.boundForm) return;
    const assetEl = document.getElementById('tradeAsset');
    const marketEl = document.getElementById('tradeMarket');
    const tfEl = document.getElementById('tradeTimeframe');
    if (!assetEl) return;

    state.boundForm = true;
    const onInput = () => scheduleRefresh(CAPTURE_DEBOUNCE_MS);
    const onImmediate = () => scheduleRefresh(120);

    assetEl.addEventListener('input', onInput);
    assetEl.addEventListener('change', onImmediate);
    assetEl.addEventListener('blur', onImmediate);
    marketEl?.addEventListener('change', onImmediate);
    tfEl?.addEventListener('change', onImmediate);

    // Se a captura inicial ocorreu antes da autenticação/inicialização completa, tenta novamente ao autenticar
    root.addEventListener?.('healthyTrend:authenticated', () => {
      if (state.asset.status === 'error' || state.benchmark.status === 'error' || state.asset.status === 'idle') {
        scheduleRefresh(200);
      }
    });
  }

  function mount(sectionEl) {
    if (!sectionEl) return;
    state.hostEl = sectionEl;
    sectionEl.classList.add('tvc-section');
    bindFormListeners();
    render();
    // Se já houver um ativo preenchido ao montar, dispara captura automática
    const sel = readFormSelection();
    if (sel.symbol) {
      scheduleRefresh(150);
    }
  }

  function reset() {
    clearManualFile();
    refreshForCurrentForm({ force: false });
  }

  function getStateSnapshot() {
    return {
      assetSymbol: state.assetSymbol,
      market: state.market,
      timeframeRaw: state.timeframeRaw,
      benchmarkInfo: state.benchmarkInfo,
      asset: { ...state.asset, blob: Boolean(state.asset.blob) },
      benchmark: { ...state.benchmark, blob: Boolean(state.benchmark.blob) },
      hasManual: Boolean(state.manual.dataUrl),
      manualReplaceMode: state.manual.replaceMode
    };
  }

  root.TradeVisualCapture = {
    mount,
    render,
    refreshForCurrentForm,
    ensureEntryCapturesReady,
    persistForTrade,
    setManualFile,
    clearManualFile,
    getManualDataUrl,
    reset,
    getStateSnapshot,
    renderChartToPngBlob
  };

  // Auto-montagem segura caso setupPlannerScreenshot() já tenha criado a seção antes deste script carregar
  function autoMountExistingSection() {
    if (state.hostEl || typeof document === 'undefined') return;
    const existing = document.getElementById('tradeVisualCaptureSection') || document.querySelector('#newtrade .trade-screenshot-section');
    if (existing) mount(existing);
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoMountExistingSection);
    } else {
      autoMountExistingSection();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
