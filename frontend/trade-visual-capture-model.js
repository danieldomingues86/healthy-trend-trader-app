/**
 * Ninja Swing Trade — Modelo de Captura Visual e Metadados Imutáveis dos Trades
 *
 * Responsável por:
 * - Normalização e consistência de timeframe (Diário / Semanal) e reamostragem OHLC
 * - Geração determinística de timestamps no fuso America/Sao_Paulo e nomes de arquivo
 * - Construção, validação e merge imutável de metadados de fotografias (Ativo, Benchmark, Manual)
 * - Formatação de títulos de exibição para Novo Trade e Trade Analysis Workspace
 */
(function (root, factory) {
  'use strict';
  const techConfig = typeof module === 'object' && module.exports
    ? require('./technical-analysis-config')
    : (root && root.TechnicalAnalysisConfig);
  const api = factory(techConfig);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TradeVisualCaptureModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (TechnicalAnalysisConfig) {
  'use strict';

  const DEFAULT_TIMEZONE = 'America/Sao_Paulo';
  const INDICATOR_CONFIG_VERSION = 'metodo-ouro-sma20-sma200-keltner-stoch833-v1';
  const DEFAULT_INDICATORS = Object.freeze([
    'SMA 20',
    'SMA 200',
    'Bandas de Keltner (20, 2×ATR)',
    'Estocástico Lento (8, 3, 3)'
  ]);

  const VALID_ROLES = new Set(['asset', 'benchmark', 'manual']);
  const VALID_ORIGINS = new Set(['auto_chart_capture', 'manual_upload']);
  const VALID_PHASES = new Set(['entry', 'exit', 'registro']);

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  function normalizeTimeframe(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (s === '1w' || s === 'w' || s.includes('seman') || s === 'weekly') {
      return { code: '1W', label: 'Semanal', display: 'Semanal (1W)' };
    }
    if (s === '4h' || s.includes('4 hora')) {
      return { code: '4H', label: '4 Horas', display: '4H (ref. Diário)' };
    }
    return { code: '1D', label: 'Diário', display: 'Diário (1D)' };
  }

  function formatCaptureTimestamp(dateInput = new Date(), timeZone = DEFAULT_TIMEZONE) {
    const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
    const validDate = Number.isFinite(dt.getTime()) ? dt : new Date();
    const isoUtc = validDate.toISOString();

    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).formatToParts(validDate).reduce((acc, part) => {
        if (part.type !== 'literal') acc[part.type] = part.value;
        return acc;
      }, {});

      const hour = parts.hour === '24' ? '00' : (parts.hour || '00');
      const captureDate = `${parts.year}-${parts.month}-${parts.day}`;
      const captureTime = `${hour}:${parts.minute}:${parts.second}`;
      const displayDateBr = `${parts.day}/${parts.month}/${parts.year}`;
      const displayDateTimeBr = `${displayDateBr} ${captureTime}`;
      const compactStamp = `${captureDate}_${hour}${parts.minute}${parts.second}`;

      return {
        capturedAt: isoUtc,
        captureDate,
        captureTime,
        timezone: timeZone,
        displayDateBr,
        displayDateTimeBr,
        compactStamp
      };
    } catch (_) {
      const captureDate = isoUtc.slice(0, 10);
      const captureTime = isoUtc.slice(11, 19);
      const [y, m, d] = captureDate.split('-');
      return {
        capturedAt: isoUtc,
        captureDate,
        captureTime,
        timezone: 'UTC',
        displayDateBr: `${d}/${m}/${y}`,
        displayDateTimeBr: `${d}/${m}/${y} ${captureTime}`,
        compactStamp: `${captureDate}_${captureTime.replace(/:/g, '')}`
      };
    }
  }

  function buildSnapshotFilename({ symbol, role = 'asset', timeframeCode = '1D', compactStamp, ext = 'png' } = {}) {
    const cleanSym = String(symbol || 'ATIVO').trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '') || 'ATIVO';
    const cleanRole = VALID_ROLES.has(role) ? role : 'asset';
    const cleanTf = String(timeframeCode || '1D').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || '1D';
    const stamp = String(compactStamp || formatCaptureTimestamp().compactStamp).replace(/[^0-9_-]/g, '');
    const cleanExt = String(ext || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
    return `${cleanSym}_entrada_${cleanRole}_${cleanTf}_${stamp}.${cleanExt}`;
  }

  /**
   * Reamostra velas diárias (YYYY-MM-DD) para velas semanais (segunda-feira da semana).
   */
  function resampleCandlesForTimeframe(dailyCandles, timeframeCode = '1D') {
    const list = Array.isArray(dailyCandles)
      ? dailyCandles.filter(c => c && c.time && Number.isFinite(Number(c.open)) && Number.isFinite(Number(c.high)) && Number.isFinite(Number(c.low)) && Number.isFinite(Number(c.close)))
      : [];
    if (!list.length) return [];
    if (String(timeframeCode || '1D').toUpperCase() !== '1W') {
      return list.map(c => ({
        time: String(c.time).slice(0, 10),
        open: Number(c.open),
        high: Number(c.high),
        low: Number(c.low),
        close: Number(c.close),
        volume: Number(c.volume || 0)
      }));
    }

    const weeks = [];
    let currentKey = null;
    let bucket = null;
    for (const c of list) {
      const iso = String(c.time).slice(0, 10);
      const d = new Date(`${iso}T12:00:00Z`);
      if (!Number.isFinite(d.getTime())) continue;
      const day = d.getUTCDay();
      const diffToMonday = day === 0 ? -6 : (1 - day);
      const monday = new Date(d.getTime() + diffToMonday * 86400000);
      const weekKey = monday.toISOString().slice(0, 10);
      if (weekKey !== currentKey) {
        if (bucket) weeks.push(bucket);
        currentKey = weekKey;
        bucket = {
          time: iso,
          open: Number(c.open),
          high: Number(c.high),
          low: Number(c.low),
          close: Number(c.close),
          volume: Number(c.volume || 0)
        };
      } else {
        bucket.high = Math.max(bucket.high, Number(c.high));
        bucket.low = Math.min(bucket.low, Number(c.low));
        bucket.close = Number(c.close);
        bucket.volume += Number(c.volume || 0);
      }
    }
    if (bucket) weeks.push(bucket);
    return weeks;
  }

  function calculateSmaPoints(candles, period) {
    if (!Array.isArray(candles) || candles.length < period) return [];
    const values = TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.calculateSMA === 'function'
      ? TechnicalAnalysisConfig.calculateSMA(candles, period)
      : (() => {
          const out = new Array(candles.length).fill(null);
          let sum = 0;
          for (let i = 0; i < candles.length; i++) {
            sum += Number(candles[i].close);
            if (i >= period) sum -= Number(candles[i - period].close);
            if (i >= period - 1) out[i] = Number((sum / period).toFixed(4));
          }
          return out;
        })();

    const points = [];
    for (let i = 0; i < candles.length; i++) {
      if (Number.isFinite(values[i])) {
        points.push({ time: candles[i].time, value: values[i] });
      }
    }
    return points;
  }

  function calculateKeltnerPoints(candles, period = 20, multiplier = 2.0) {
    if (!Array.isArray(candles) || candles.length < period + 1) {
      return { upper: [], middle: [], lower: [] };
    }
    if (TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.calculateKeltnerBands === 'function') {
      const k = TechnicalAnalysisConfig.calculateKeltnerBands(candles, { period, atrPeriod: period, multiplier });
      const upper = [];
      const middle = [];
      const lower = [];
      for (let i = 0; i < candles.length; i++) {
        if (Number.isFinite(k.upper?.[i])) upper.push({ time: candles[i].time, value: k.upper[i] });
        if (Number.isFinite(k.middle?.[i])) middle.push({ time: candles[i].time, value: k.middle[i] });
        if (Number.isFinite(k.lower?.[i])) lower.push({ time: candles[i].time, value: k.lower[i] });
      }
      return { upper, middle, lower };
    }

    const middle = [];
    const upper = [];
    const lower = [];
    const tr = new Array(candles.length).fill(0);
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const prevClose = i > 0 ? candles[i - 1].close : c.close;
      tr[i] = Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose));
    }
    for (let i = period - 1; i < candles.length; i++) {
      let sumClose = 0;
      let sumTr = 0;
      for (let j = i - period + 1; j <= i; j++) {
        sumClose += candles[j].close;
        sumTr += tr[j];
      }
      const mid = sumClose / period;
      const atr = sumTr / period;
      middle.push({ time: candles[i].time, value: Number(mid.toFixed(4)) });
      upper.push({ time: candles[i].time, value: Number((mid + multiplier * atr).toFixed(4)) });
      lower.push({ time: candles[i].time, value: Number((mid - multiplier * atr).toFixed(4)) });
    }
    return { upper, middle, lower };
  }

  function calculateSlowStochasticPoints(candles, period = 8, smoothK = 3, smoothD = 3) {
    if (!Array.isArray(candles) || candles.length < period + smoothK) {
      return { k: [], d: [] };
    }
    if (TechnicalAnalysisConfig && typeof TechnicalAnalysisConfig.calculateSlowStochastic === 'function') {
      const st = TechnicalAnalysisConfig.calculateSlowStochastic(candles, period, smoothK, smoothD);
      const kArr = st.kArray || st.k || [];
      const dArr = st.dArray || st.d || [];
      const k = [];
      const d = [];
      for (let i = 0; i < candles.length; i++) {
        if (Number.isFinite(kArr[i])) k.push({ time: candles[i].time, value: kArr[i] });
        if (Number.isFinite(dArr[i])) d.push({ time: candles[i].time, value: dArr[i] });
      }
      return { k, d };
    }
    return { k: [], d: [] };
  }

  function buildDisplayTitle({ role, symbol, companyName, benchmarkName }) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (role === 'benchmark') {
      const bName = String(benchmarkName || '').trim();
      if (bName && bName.toUpperCase() !== sym) {
        return `BENCHMARK — ${sym} (${bName})`;
      }
      return `BENCHMARK — ${sym || 'ÍNDICE'}`;
    }
    if (role === 'manual') {
      return `ANEXO MANUAL — ${sym || 'OPERAÇÃO'}`;
    }
    const cName = String(companyName || '').trim();
    if (cName && cName.toUpperCase() !== sym) {
      return `${cName.toUpperCase()} — ${sym}`;
    }
    return `ATIVO — ${sym || 'OPERAÇÃO'}`;
  }

  function normalizeSnapshotRecord(raw, { tradeId = null } = {}) {
    if (!raw || typeof raw !== 'object') return null;
    const attachmentId = String(raw.attachmentId || raw.attachment_id || raw.id || '').trim();
    if (!attachmentId || !UUID_RE.test(attachmentId)) return null;

    const rawRole = String(raw.role || 'asset').trim().toLowerCase();
    const role = VALID_ROLES.has(rawRole) ? rawRole : 'asset';
    const rawOrigin = String(raw.origin || (role === 'manual' ? 'manual_upload' : 'auto_chart_capture')).trim().toLowerCase();
    const origin = VALID_ORIGINS.has(rawOrigin) ? rawOrigin : (role === 'manual' ? 'manual_upload' : 'auto_chart_capture');
    const rawPhase = String(raw.phase || 'entry').trim().toLowerCase();
    const phase = VALID_PHASES.has(rawPhase) ? rawPhase : 'entry';

    const symbol = String(raw.symbol || raw.assetSymbol || raw.benchmarkSymbol || '').trim().toUpperCase().slice(0, 24) || 'ATIVO';
    const assetSymbol = String(raw.assetSymbol || (role === 'asset' ? symbol : '') || '').trim().toUpperCase().slice(0, 24) || null;
    const benchmarkSymbol = String(raw.benchmarkSymbol || (role === 'benchmark' ? symbol : '') || '').trim().toUpperCase().slice(0, 24) || null;
    const companyName = raw.companyName ? String(raw.companyName).trim().slice(0, 120) : null;
    const benchmarkName = raw.benchmarkName ? String(raw.benchmarkName).trim().slice(0, 120) : null;

    const ts = formatCaptureTimestamp(raw.capturedAt || raw.createdAt || new Date(), raw.timezone || DEFAULT_TIMEZONE);
    const tf = normalizeTimeframe(raw.timeframe || raw.timeframeCode || 'Diário');

    const indicators = Array.isArray(raw.indicators)
      ? raw.indicators.map(x => String(x || '').trim().slice(0, 60)).filter(Boolean).slice(0, 12)
      : (origin === 'auto_chart_capture' ? [...DEFAULT_INDICATORS] : []);

    const displayTitle = raw.displayTitle
      ? String(raw.displayTitle).trim().slice(0, 160)
      : buildDisplayTitle({ role, symbol, companyName, benchmarkName });

    return {
      id: attachmentId,
      attachmentId,
      tradeId: tradeId ? String(tradeId) : (raw.tradeId ? String(raw.tradeId) : null),
      role,
      origin,
      phase,
      symbol,
      assetSymbol,
      benchmarkSymbol,
      companyName,
      benchmarkName,
      displayTitle,
      name: String(raw.name || `${symbol}_${role}.png`).trim().slice(0, 180),
      contentType: String(raw.contentType || raw.type || 'image/png').trim().slice(0, 64),
      byteSize: Number.isFinite(Number(raw.byteSize ?? raw.size)) ? Number(raw.byteSize ?? raw.size) : null,
      capturedAt: raw.capturedAt ? String(raw.capturedAt).slice(0, 40) : ts.capturedAt,
      captureDate: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.captureDate || '')) ? String(raw.captureDate) : ts.captureDate,
      captureTime: /^\d{2}:\d{2}(:\d{2})?$/.test(String(raw.captureTime || '')) ? String(raw.captureTime) : ts.captureTime,
      timezone: String(raw.timezone || ts.timezone || DEFAULT_TIMEZONE).slice(0, 60),
      timeframe: tf.display,
      timeframeCode: tf.code,
      dataSource: raw.dataSource ? String(raw.dataSource).trim().slice(0, 120) : (origin === 'manual_upload' ? 'Upload manual do trader' : 'Dados históricos do sistema'),
      indicatorConfigVersion: raw.indicatorConfigVersion
        ? String(raw.indicatorConfigVersion).trim().slice(0, 80)
        : (origin === 'auto_chart_capture' ? INDICATOR_CONFIG_VERSION : null),
      indicators,
      replacesAutoRole: (raw.replacesAutoRole === 'asset' || raw.replacesAutoRole === 'benchmark') ? raw.replacesAutoRole : null,
      immutable: true
    };
  }

  function normalizeSnapshotList(items, options = {}) {
    if (!Array.isArray(items)) return [];
    const seen = new Set();
    const out = [];
    for (const raw of items) {
      const norm = normalizeSnapshotRecord(raw, options);
      if (!norm || seen.has(norm.attachmentId)) continue;
      seen.add(norm.attachmentId);
      out.push(norm);
    }
    return out;
  }

  /**
   * Merge imutável de visualSnapshots:
   * - Nunca sobrescreve fotografias automáticas já registradas ('asset' / 'benchmark')
   *   por novas capturas automáticas posteriores.
   * - Nunca sobrescreve fotografias manuais por capturas automáticas.
   * - Permite complementar com anexo manual (ou substituir explicitamente via replaceRole).
   */
  function mergeImmutableSnapshots(existingList, incomingList, { tradeId = null, allowExplicitManualReplace = false } = {}) {
    const existing = normalizeSnapshotList(existingList, { tradeId });
    const incoming = normalizeSnapshotList(incomingList, { tradeId });

    const result = [...existing];
    const seenIds = new Set(result.map(s => s.attachmentId));

    for (const snap of incoming) {
      if (seenIds.has(snap.attachmentId)) continue;

      // Se é captura automática, nunca sobrescrever papel já existente (nem manual nem automática anterior)
      if (snap.origin === 'auto_chart_capture') {
        const alreadyHasRole = result.some(s => s.role === snap.role && s.phase === snap.phase);
        if (alreadyHasRole) continue;
        result.push(snap);
        seenIds.add(snap.attachmentId);
        continue;
      }

      // Se é upload manual com solicitação explícita de substituição de uma foto automática
      if (snap.origin === 'manual_upload' && allowExplicitManualReplace && snap.replacesAutoRole) {
        const idx = result.findIndex(s => s.role === snap.replacesAutoRole && s.origin === 'auto_chart_capture' && s.phase === snap.phase);
        if (idx >= 0) {
          result[idx] = { ...snap, role: snap.replacesAutoRole };
          seenIds.add(snap.attachmentId);
          continue;
        }
      }

      result.push(snap);
      seenIds.add(snap.attachmentId);
    }

    // Ordenação estável: Ativo -> Benchmark -> Manual -> demais
    const roleWeight = { asset: 0, benchmark: 1, manual: 2 };
    result.sort((a, b) => {
      const wa = roleWeight[a.role] ?? 9;
      const wb = roleWeight[b.role] ?? 9;
      if (wa !== wb) return wa - wb;
      return String(a.capturedAt || '').localeCompare(String(b.capturedAt || ''));
    });

    return result;
  }

  return {
    DEFAULT_TIMEZONE,
    INDICATOR_CONFIG_VERSION,
    DEFAULT_INDICATORS,
    normalizeTimeframe,
    formatCaptureTimestamp,
    buildSnapshotFilename,
    resampleCandlesForTimeframe,
    calculateSmaPoints,
    calculateKeltnerPoints,
    calculateSlowStochasticPoints,
    buildDisplayTitle,
    normalizeSnapshotRecord,
    normalizeSnapshotList,
    mergeImmutableSnapshots
  };
});
