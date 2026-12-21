'use strict';

/**
 * Comparador estatístico e backtest justo:
 * Universo A (Small Caps) × Universo B (Ações mais líquidas do Ibovespa) × Benchmarks (IBOV / SMLL)
 *
 * Metodologia oficial do software:
 * - Configuração Técnica Global Unificada: SMA 7 + SMA 200 + Estocástico Lento (8, 3, 3)
 * - Grades válidos: exclusivamente A, B e C (Grade D é bloqueado; A+ não existe)
 * - Execução sem look-ahead: sinal no fechamento de T, execução na abertura de T+1
 * - Universo point-in-time: reclassificação mensal usando exclusivamente liquidez (ADTV60) < T
 * - Sem viés de sobrevivência: ativos que deixam de negociar permanecem até o último pregão válido
 */

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_DATA_DIR = path.join(__dirname, '..', 'data');

const DEFAULT_PARAMS = Object.freeze({
  initialCapital: 100000,
  startDate: '2025-10-20',
  endDate: '2026-12-18',
  // Rebalanceamento point-in-time do universo
  rebalanceLookbackDays: 60,
  minPresenceRatio: 0.8,
  minPrice: 1.0,
  // Definição dos universos por liquidez histórica (ADTV60 em R$/dia)
  ibovLiquidTopN: 30,
  smallCapMinAdtv: 1_000_000,
  smallCapMaxAdtv: 25_000_000,
  smallCapMaxNames: 120,
  // Regras operacionais idênticas para ambos os universos (SMA 7 + SMA 200 + Estocástico Lento 8,3,3)
  smaFastPeriod: 7,
  smaSlowPeriod: 200,
  stochPeriod: 8,
  stochSlowK: 3,
  stochSlowD: 3,
  stochOversoldMax: 45,
  atrPeriod: 14,
  stopAtrMult: 2.0,
  maxStopPct: 0.12,
  minStopPct: 0.025,
  maxHoldingDays: 60,
  // Gestão de risco e sizing (3 camadas: stop, volatilidade ATR, limite de capital)
  baseRiskPerTradePct: 0.01, // Grade A = 1.0x, Grade B = 0.75x, Grade C = 0.5x
  maxPositionCapitalPct: 0.20,
  maxPositions: 6,
  // Custos e fricção
  feeBpsPerLeg: 5, // corretagem + emolumentos + liquidação B3 (bps por ponta)
  ibovSlippageBpsPerLeg: 5,
  smallCapSlippageBpsPerLeg: 15,
  liquidityImpactCoeff: 0.25, // impacto adicional proporcional a sqrt(valorOrdem / ADTV60) em %
  equalizeCosts: false, // permite teste de sensibilidade com fricção idêntica
  // Estatística e divisão fora da amostra
  inSampleRatio: 0.6,
  riskFreeAnnualPct: 10.5,
  // Guarda contra desdobramentos/grupamentos não ajustados no COTAHIST bruto
  maxSingleDayGapRatio: 0.45
});

function parseBrNumber(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const cleaned = String(raw).trim().replace(/\./g, '').replace(',', '.');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Converte arquivos mensais B3 (`b3-index-<SYM>-<YYYY>.json`) em série diária cronológica.
 */
function loadB3IndexSeries(symbol, indexDir = path.join(DEFAULT_DATA_DIR, 'b3-index-history-cache')) {
  const sym = String(symbol || 'IBOV').toUpperCase().trim();
  if (!fs.existsSync(indexDir)) return [];
  const files = fs.readdirSync(indexDir)
    .filter((f) => f.startsWith(`b3-index-${sym}-`) && f.endsWith('.json'))
    .sort();
  const points = [];
  for (const file of files) {
    const match = file.match(/(\d{4})\.json$/);
    if (!match) continue;
    const year = Number(match[1]);
    const payload = JSON.parse(fs.readFileSync(path.join(indexDir, file), 'utf8'));
    const rows = Array.isArray(payload.results) ? payload.results : [];
    for (const row of rows) {
      const day = Number(row.day);
      if (!Number.isInteger(day) || day < 1 || day > 31) continue;
      for (let month = 1; month <= 12; month++) {
        const val = parseBrNumber(row[`rateValue${month}`]);
        if (val === null || val <= 0) continue;
        const mm = String(month).padStart(2, '0');
        const dd = String(day).padStart(2, '0');
        points.push({ time: `${year}-${mm}-${dd}`, close: val });
      }
    }
  }
  points.sort((a, b) => a.time.localeCompare(b.time));
  const dedup = [];
  for (const p of points) {
    if (!dedup.length || dedup[dedup.length - 1].time !== p.time) dedup.push(p);
    else dedup[dedup.length - 1] = p;
  }
  return dedup;
}

/**
 * Carrega ações à vista (finais 3 e 4) do cache COTAHIST local.
 * Exclui BDRs (34/35), FIIs/ETFs/Units (11) para isolar ações de empresas brasileiras.
 */
function loadB3SpotStocks(dataDir = DEFAULT_DATA_DIR) {
  const spotPath = path.join(dataDir, 'b3-spot-candles-cache.json');
  const raw = JSON.parse(fs.readFileSync(spotPath, 'utf8'));
  const stocks = {};
  const excluded = { nonStockSuffix: 0, insufficientHistory: 0 };
  for (const [ticker, candles] of Object.entries(raw)) {
    if (!/^[A-Z]{4}[34]$/.test(ticker)) {
      excluded.nonStockSuffix++;
      continue;
    }
    if (!Array.isArray(candles) || candles.length < 30) {
      excluded.insufficientHistory++;
      continue;
    }
    const clean = candles
      .filter((c) => c && c.time && Number.isFinite(c.open) && Number.isFinite(c.high) && Number.isFinite(c.low) && Number.isFinite(c.close) && c.close > 0 && c.open > 0)
      .sort((a, b) => a.time.localeCompare(b.time));
    if (clean.length < 30) {
      excluded.insufficientHistory++;
      continue;
    }
    stocks[ticker] = clean;
  }
  return { stocks, excluded };
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function mean(values) {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values, sample = true) {
  if (values.length < (sample ? 2 : 1)) return 0;
  const m = mean(values);
  const sq = values.reduce((acc, v) => acc + (v - m) ** 2, 0);
  return Math.sqrt(sq / (sample ? values.length - 1 : values.length));
}

/**
 * Pré-calcula indicadores oficiais para uma série OHLC:
 * SMA 7, SMA 200, Estocástico Lento (8, 3, 3), ATR(14), ADTV(60) e flag de gap anômalo.
 */
function computeIndicators(candles, params = DEFAULT_PARAMS) {
  const n = candles.length;
  const smaFast = new Array(n).fill(null);
  const smaSlow = new Array(n).fill(null);
  const rawK = new Array(n).fill(null);
  const slowK = new Array(n).fill(null);
  const slowD = new Array(n).fill(null);
  const atr = new Array(n).fill(null);
  const adtv60 = new Array(n).fill(null);
  const volSma20 = new Array(n).fill(null);
  const anomaly = new Array(n).fill(false);

  const fP = params.smaFastPeriod;
  const sP = params.smaSlowPeriod;
  const stP = params.stochPeriod;
  const kSmooth = params.stochSlowK;
  const dSmooth = params.stochSlowD;
  const aP = params.atrPeriod;
  const lb = params.rebalanceLookbackDays;

  let fastSum = 0;
  let slowSum = 0;
  let volSum20 = 0;
  const tr = new Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const close = c.close;
    const vol = Number.isFinite(c.volume) && c.volume > 0 ? c.volume : 0;

    // Detecção de possível split/grupamento/evento não ajustado no COTAHIST
    if (i > 0) {
      const prevClose = candles[i - 1].close;
      const gap = Math.abs(c.open / prevClose - 1);
      const dayMove = Math.abs(c.close / prevClose - 1);
      if (gap >= params.maxSingleDayGapRatio || dayMove >= params.maxSingleDayGapRatio * 1.35) {
        anomaly[i] = true;
      }
      tr[i] = Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose));
    } else {
      tr[i] = c.high - c.low;
    }

    // SMA 7
    fastSum += close;
    if (i >= fP) fastSum -= candles[i - fP].close;
    if (i >= fP - 1) smaFast[i] = fastSum / fP;

    // SMA 200
    slowSum += close;
    if (i >= sP) slowSum -= candles[i - sP].close;
    if (i >= sP - 1) smaSlow[i] = slowSum / sP;

    // Volume médio 20 pregões
    volSum20 += vol;
    if (i >= 20) volSum20 -= (candles[i - 20].volume || 0);
    if (i >= 19) volSma20[i] = volSum20 / 20;

    // Estocástico rápido %K(8)
    if (i >= stP - 1) {
      let hh = -Infinity;
      let ll = Infinity;
      for (let j = i - stP + 1; j <= i; j++) {
        if (candles[j].high > hh) hh = candles[j].high;
        if (candles[j].low < ll) ll = candles[j].low;
      }
      rawK[i] = hh > ll ? ((close - ll) / (hh - ll)) * 100 : 50;
    }

    // Estocástico Lento %K (média móvel simples de 3 períodos do %K rápido)
    if (i >= stP - 1 + kSmooth - 1) {
      let s = 0;
      let ok = true;
      for (let j = i - kSmooth + 1; j <= i; j++) {
        if (rawK[j] === null) { ok = false; break; }
        s += rawK[j];
      }
      if (ok) slowK[i] = s / kSmooth;
    }

    // Estocástico Lento %D (média móvel simples de 3 períodos do %K lento)
    if (i >= stP - 1 + kSmooth - 1 + dSmooth - 1) {
      let s = 0;
      let ok = true;
      for (let j = i - dSmooth + 1; j <= i; j++) {
        if (slowK[j] === null) { ok = false; break; }
        s += slowK[j];
      }
      if (ok) slowD[i] = s / dSmooth;
    }

    // ATR(14) Wilder simplificado (média simples nos primeiros 14 e suavização Wilder)
    if (i === aP - 1) {
      let sumTr = 0;
      for (let j = 0; j < aP; j++) sumTr += tr[j];
      atr[i] = sumTr / aP;
    } else if (i >= aP) {
      atr[i] = (atr[i - 1] * (aP - 1) + tr[i]) / aP;
    }

    // ADTV60 (mediana de volume financeiro dos últimos 60 pregões até i)
    if (i >= Math.min(lb, 20) - 1) {
      const start = Math.max(0, i - lb + 1);
      const vols = [];
      for (let j = start; j <= i; j++) {
        vols.push(Number.isFinite(candles[j].volume) ? candles[j].volume : 0);
      }
      adtv60[i] = median(vols);
    }
  }

  return { smaFast, smaSlow, slowK, slowD, atr, adtv60, volSma20, anomaly };
}

/**
 * Classifica qualidade da oportunidade em Grades A, B, C ou D (Grade D é bloqueado).
 * Metodologia de setup único (Trend Following): varia apenas a confluência de edges.
 */
function scoreSignalRubric(candles, ind, i) {
  const c = candles[i];
  const sma7 = ind.smaFast[i];
  const sma200 = ind.smaSlow[i];
  const prevSma200 = i >= 10 ? ind.smaSlow[i - 10] : null;
  const k = ind.slowK[i];
  const d = ind.slowD[i];
  const prevK = i > 0 ? ind.slowK[i - 1] : null;
  const volSma = ind.volSma20[i];

  if (sma7 === null || sma200 === null || k === null || d === null || ind.atr[i] === null) {
    return { score: 0, grade: 'D', riskMult: 0 };
  }

  let score = 0;
  // Gate crítico: tendência primária acima da SMA 200
  if (c.close <= sma200) return { score: 25, grade: 'D', riskMult: 0 };
  score += 30;
  if (prevSma200 !== null && sma200 > prevSma200) score += 10;

  // Alinhamento e proximidade da SMA 7 (evita entradas esticadas)
  const dist7 = Math.abs(c.close / sma7 - 1);
  if (c.close > sma7) score += 15;
  if (dist7 <= 0.025) score += 10;
  else if (dist7 <= 0.045) score += 5;

  // Estocástico lento (8, 3, 3): momento favorável sem sobrecompra extrema
  if (prevK !== null && k > prevK) score += 10;
  if (k > d) score += 5;
  if (k >= 15 && k <= 55) score += 10;
  else if (k > 55 && k <= 75) score += 5;

  // Confirmação de volume relativo
  if (volSma && volSma > 0 && (c.volume || 0) >= volSma * 0.9) score += 10;

  if (score >= 85) return { score, grade: 'A', riskMult: 1.0 };
  if (score >= 70) return { score, grade: 'B', riskMult: 0.75 };
  if (score >= 50) return { score, grade: 'C', riskMult: 0.5 };
  return { score, grade: 'D', riskMult: 0 };
}

/**
 * Avalia sinal de compra no fechamento de T (sem look-ahead).
 */
function evaluateEntrySignal(candles, ind, i, params) {
  if (i < params.smaSlowPeriod + 1 || ind.anomaly[i] || ind.anomaly[i - 1]) return null;
  const c = candles[i];
  const prev = candles[i - 1];
  const sma7 = ind.smaFast[i];
  const prevSma7 = ind.smaFast[i - 1];
  const sma200 = ind.smaSlow[i];
  const k = ind.slowK[i];
  const prevK = ind.slowK[i - 1];
  const d = ind.slowD[i];
  const atr = ind.atr[i];

  if (sma7 === null || prevSma7 === null || sma200 === null || k === null || prevK === null || d === null || atr === null || atr <= 0) {
    return null;
  }

  // Filtro de tendência primária: preço acima da SMA 200
  if (c.close <= sma200) return null;

  // Gatilho de retomada de tendência:
  // (a) Retomada acima da SMA 7 com estocástico não esticado, OU
  // (b) Cruzamento ascendente do Estocástico Lento (8,3,3) saindo de região descontada
  const reclaimedSma7 = prev.close <= prevSma7 && c.close > sma7 && k <= 75;
  const stochHookUp = c.close > sma7 && prevK <= params.stochOversoldMax && k > prevK && k > d;

  if (!reclaimedSma7 && !stochHookUp) return null;

  const rubric = scoreSignalRubric(candles, ind, i);
  if (rubric.grade === 'D') return null; // Grade D nunca é operado

  const rawStopDist = Math.max(atr * params.stopAtrMult, c.close * params.minStopPct);
  const stopDist = Math.min(rawStopDist, c.close * params.maxStopPct);
  const stopPct = stopDist / c.close;

  return {
    signalDate: c.time,
    grade: rubric.grade,
    score: rubric.score,
    riskMult: rubric.riskMult,
    stopPct,
    atrPct: atr / c.close,
    adtv60: ind.adtv60[i] || 0,
    trigger: reclaimedSma7 ? 'RETOMADA_SMA7' : 'ESTOC_LENTO_8'
  };
}

/**
 * Calcula slippage total por ponta em bps, com opção de impacto proporcional à liquidez.
 */
function computeSlippageBps(universeKey, orderValue, adtv60, params) {
  if (params.equalizeCosts) {
    return params.ibovSlippageBpsPerLeg;
  }
  const baseBps = universeKey === 'SMALL_CAPS' ? params.smallCapSlippageBpsPerLeg : params.ibovSlippageBpsPerLeg;
  if (!adtv60 || adtv60 <= 0) return baseBps * 2;
  const participation = orderValue / adtv60;
  // Impacto de mercado simplificado (raiz quadrada da participação no ADTV)
  const impactBps = params.liquidityImpactCoeff * Math.sqrt(Math.max(0, participation)) * 100;
  return baseBps + impactBps;
}

/**
 * Rebalanceamento mensal point-in-time usando exclusivamente dados <= dateIndex (estritamente antes da entrada).
 */
function classifyUniverseAtDate(prepared, date, params) {
  const rows = [];
  for (const [ticker, asset] of Object.entries(prepared)) {
    const idx = asset.dateToIndex.get(date);
    if (idx === undefined || idx < 20) continue;
    // Garante estritamente dados disponíveis até `date` (T)
    const adtv = asset.ind.adtv60[idx];
    const close = asset.candles[idx].close;
    if (!adtv || !Number.isFinite(adtv) || close < params.minPrice) continue;
    // Verifica presença mínima nos últimos N pregões
    const lookbackStart = Math.max(0, idx - params.rebalanceLookbackDays + 1);
    let activeDays = 0;
    for (let j = lookbackStart; j <= idx; j++) {
      if ((asset.candles[j].volume || 0) > 0) activeDays++;
    }
    const presence = activeDays / (idx - lookbackStart + 1);
    if (presence < params.minPresenceRatio) continue;
    rows.push({ ticker, adtv, close });
  }

  rows.sort((a, b) => b.adtv - a.adtv);

  const ibovLiquid = new Set(rows.slice(0, params.ibovLiquidTopN).map((r) => r.ticker));
  const smallCandidates = rows
    .slice(params.ibovLiquidTopN)
    .filter((r) => r.adtv >= params.smallCapMinAdtv && r.adtv <= params.smallCapMaxAdtv)
    .slice(0, params.smallCapMaxNames);
  const smallCaps = new Set(smallCandidates.map((r) => r.ticker));

  return { ibovLiquid, smallCaps, totalEligible: rows.length };
}

/**
 * Simula um único universo com carteira realista, T+1, custos, slippage e controle de exposição.
 */
function simulateUniverse(universeKey, prepared, allDates, membershipByMonth, rawParams) {
  const params = { ...DEFAULT_PARAMS, ...rawParams };
  const startIdx = allDates.findIndex((d) => d >= params.startDate);
  const endIdx = allDates.reduce((acc, d, idx) => (d <= params.endDate ? idx : acc), -1);
  if (startIdx < 0 || endIdx <= startIdx) {
    return { equityCurve: [], trades: [], stats: emptyStats(), anomaliesSkipped: 0 };
  }

  const dates = allDates.slice(startIdx, endIdx + 1);
  let cash = params.initialCapital;
  const openPositions = new Map(); // ticker -> position
  const pendingEntries = []; // sinais de T-1 para abrir em T
  const pendingExits = new Map(); // ticker -> reason
  const trades = [];
  const equityCurve = [];
  let totalFees = 0;
  let totalSlippage = 0;
  let anomaliesSkipped = 0;
  let daysInvested = 0;
  let totalNotionalTraded = 0;
  let sumParticipation = 0;
  let maxParticipation = 0;
  let participationCount = 0;

  const currentEquityAt = (date) => {
    let posVal = 0;
    for (const [ticker, pos] of openPositions.entries()) {
      const asset = prepared[ticker];
      const idx = asset.dateToIndex.get(date);
      const px = idx !== undefined ? asset.candles[idx].close : pos.lastClose;
      pos.lastClose = px;
      posVal += pos.qty * px;
    }
    return cash + posVal;
  };

  for (let di = 0; di < dates.length; di++) {
    const date = dates[di];
    const monthKey = date.slice(0, 7);
    const membership = membershipByMonth.get(monthKey);
    const allowedSet = membership ? (universeKey === 'SMALL_CAPS' ? membership.smallCaps : membership.ibovLiquid) : new Set();

    // 1. Executa saídas pendentes na abertura de T (sinais de fechamento de T-1)
    for (const [ticker, reason] of Array.from(pendingExits.entries())) {
      const pos = openPositions.get(ticker);
      if (!pos) {
        pendingExits.delete(ticker);
        continue;
      }
      const asset = prepared[ticker];
      const idx = asset.dateToIndex.get(date);
      if (idx === undefined) continue; // sem pregão neste dia
      const c = asset.candles[idx];
      if (asset.ind.anomaly[idx]) {
        anomaliesSkipped++;
        pendingExits.delete(ticker);
        continue;
      }
      const rawExit = c.open;
      const orderVal = pos.qty * rawExit;
      const slipBps = computeSlippageBps(universeKey, orderVal, pos.entryAdtv, params);
      const slipPrice = rawExit * (1 - slipBps / 10000);
      const grossProceeds = pos.qty * slipPrice;
      const exitFee = grossProceeds * (params.feeBpsPerLeg / 10000);
      const exitSlipCost = pos.qty * (rawExit - slipPrice);

      cash += grossProceeds - exitFee;
      totalFees += exitFee;
      totalSlippage += exitSlipCost;
      totalNotionalTraded += grossProceeds;

      const netPnl = grossProceeds - exitFee - pos.totalEntryCost;
      const rMultiple = pos.initialRiskCash > 0 ? netPnl / pos.initialRiskCash : 0;

      trades.push({
        ticker,
        grade: pos.grade,
        trigger: pos.trigger,
        entryDate: pos.entryDate,
        exitDate: date,
        entryPrice: pos.entryPrice,
        exitPrice: slipPrice,
        qty: pos.qty,
        holdingDays: pos.holdingDays,
        grossPnl: (rawExit - pos.rawEntryPrice) * pos.qty,
        netPnl,
        rMultiple,
        fees: pos.entryFee + exitFee,
        slippage: pos.entrySlipCost + exitSlipCost,
        adtv60: pos.entryAdtv,
        exitReason: reason
      });

      openPositions.delete(ticker);
      pendingExits.delete(ticker);
    }

    // 2. Executa entradas pendentes na abertura de T (sinais de fechamento de T-1)
    pendingEntries.sort((a, b) => b.score - a.score);
    const equityBeforeEntries = currentEquityAt(date);
    for (const sig of pendingEntries) {
      if (openPositions.size >= params.maxPositions) break;
      if (openPositions.has(sig.ticker)) continue;
      const asset = prepared[sig.ticker];
      const idx = asset.dateToIndex.get(date);
      if (idx === undefined) continue;
      const c = asset.candles[idx];
      if (asset.ind.anomaly[idx]) {
        anomaliesSkipped++;
        continue;
      }

      const rawEntry = c.open;
      const riskBudgetCash = equityBeforeEntries * params.baseRiskPerTradePct * sig.riskMult;
      const stopDist = rawEntry * sig.stopPct;
      if (stopDist <= 0) continue;

      // 3 restrições de sizing: risco de stop, volatilidade ATR e limite de capital (a menor vence)
      const qtyByRisk = Math.floor(riskBudgetCash / stopDist);
      const qtyByAtr = Math.floor((equityBeforeEntries * 0.015) / Math.max(rawEntry * sig.atrPct, stopDist));
      const maxCapitalCash = Math.min(cash * 0.99, equityBeforeEntries * params.maxPositionCapitalPct);
      const qtyByCapital = Math.floor(maxCapitalCash / rawEntry);
      const qty = Math.min(qtyByRisk, qtyByAtr, qtyByCapital);
      if (qty <= 0) continue;

      const orderVal = qty * rawEntry;
      const slipBps = computeSlippageBps(universeKey, orderVal, sig.adtv60, params);
      const slipPrice = rawEntry * (1 + slipBps / 10000);
      const grossCost = qty * slipPrice;
      const entryFee = grossCost * (params.feeBpsPerLeg / 10000);
      const entrySlipCost = qty * (slipPrice - rawEntry);
      const totalEntryCost = grossCost + entryFee;

      if (totalEntryCost > cash) continue;
      cash -= totalEntryCost;
      totalFees += entryFee;
      totalSlippage += entrySlipCost;
      totalNotionalTraded += grossCost;

      const part = sig.adtv60 > 0 ? orderVal / sig.adtv60 : 0;
      sumParticipation += part;
      if (part > maxParticipation) maxParticipation = part;
      participationCount++;

      openPositions.set(sig.ticker, {
        ticker: sig.ticker,
        grade: sig.grade,
        trigger: sig.trigger,
        entryDate: date,
        entryPrice: slipPrice,
        rawEntryPrice: rawEntry,
        qty,
        stopPrice: slipPrice - stopDist,
        initialRiskCash: qty * stopDist,
        entryFee,
        entrySlipCost,
        totalEntryCost,
        entryAdtv: sig.adtv60,
        holdingDays: 0,
        lastClose: c.close
      });
    }
    pendingEntries.length = 0;

    // 3. Atualiza posições abertas, checa stop intradiário e sinais de saída no fechamento de T
    for (const [ticker, pos] of Array.from(openPositions.entries())) {
      const asset = prepared[ticker];
      const idx = asset.dateToIndex.get(date);
      if (idx === undefined) continue;
      const c = asset.candles[idx];
      pos.holdingDays++;
      pos.lastClose = c.close;

      if (asset.ind.anomaly[idx]) {
        anomaliesSkipped++;
        continue;
      }

      // Stop loss intradiário
      if (c.low <= pos.stopPrice) {
        const rawExit = Math.min(c.open, pos.stopPrice);
        const orderVal = pos.qty * rawExit;
        const slipBps = computeSlippageBps(universeKey, orderVal, pos.entryAdtv, params);
        const slipPrice = rawExit * (1 - slipBps / 10000);
        const grossProceeds = pos.qty * slipPrice;
        const exitFee = grossProceeds * (params.feeBpsPerLeg / 10000);
        const exitSlipCost = pos.qty * (rawExit - slipPrice);

        cash += grossProceeds - exitFee;
        totalFees += exitFee;
        totalSlippage += exitSlipCost;
        totalNotionalTraded += grossProceeds;

        const netPnl = grossProceeds - exitFee - pos.totalEntryCost;
        const rMultiple = pos.initialRiskCash > 0 ? netPnl / pos.initialRiskCash : 0;

        trades.push({
          ticker,
          grade: pos.grade,
          trigger: pos.trigger,
          entryDate: pos.entryDate,
          exitDate: date,
          entryPrice: pos.entryPrice,
          exitPrice: slipPrice,
          qty: pos.qty,
          holdingDays: pos.holdingDays,
          grossPnl: (rawExit - pos.rawEntryPrice) * pos.qty,
          netPnl,
          rMultiple,
          fees: pos.entryFee + exitFee,
          slippage: pos.entrySlipCost + exitSlipCost,
          adtv60: pos.entryAdtv,
          exitReason: 'STOP_LOSS'
        });

        openPositions.delete(ticker);
        pendingExits.delete(ticker);
        continue;
      }

      // Condução runner pela SMA 7 e proteção pela SMA 200
      const sma7 = asset.ind.smaFast[idx];
      const sma200 = asset.ind.smaSlow[idx];
      const currentR = pos.initialRiskCash > 0 ? ((c.close - pos.entryPrice) * pos.qty) / pos.initialRiskCash : 0;

      // Trailing stop para break-even quando atingir +1R
      if (currentR >= 1.0 && pos.stopPrice < pos.entryPrice) {
        pos.stopPrice = pos.entryPrice;
      }

      if (sma200 !== null && c.close < sma200) {
        pendingExits.set(ticker, 'PERDA_SMA200');
      } else if (sma7 !== null && currentR >= 0.8 && c.close < sma7) {
        pendingExits.set(ticker, 'SAIDA_SMA7');
      } else if (pos.holdingDays >= params.maxHoldingDays) {
        pendingExits.set(ticker, 'TEMPO_MAX');
      }
    }

    // 4. Encerra posições no último dia da janela (mark-to-market líquido para comparação justa)
    if (di === dates.length - 1) {
      for (const [ticker, pos] of Array.from(openPositions.entries())) {
        const asset = prepared[ticker];
        const idx = asset.dateToIndex.get(date);
        const rawExit = idx !== undefined ? asset.candles[idx].close : pos.lastClose;
        const orderVal = pos.qty * rawExit;
        const slipBps = computeSlippageBps(universeKey, orderVal, pos.entryAdtv, params);
        const slipPrice = rawExit * (1 - slipBps / 10000);
        const grossProceeds = pos.qty * slipPrice;
        const exitFee = grossProceeds * (params.feeBpsPerLeg / 10000);
        const exitSlipCost = pos.qty * (rawExit - slipPrice);
        cash += grossProceeds - exitFee;
        totalFees += exitFee;
        totalSlippage += exitSlipCost;
        totalNotionalTraded += grossProceeds;
        const netPnl = grossProceeds - exitFee - pos.totalEntryCost;
        trades.push({
          ticker,
          grade: pos.grade,
          trigger: pos.trigger,
          entryDate: pos.entryDate,
          exitDate: date,
          entryPrice: pos.entryPrice,
          exitPrice: slipPrice,
          qty: pos.qty,
          holdingDays: pos.holdingDays,
          grossPnl: (rawExit - pos.rawEntryPrice) * pos.qty,
          netPnl,
          rMultiple: pos.initialRiskCash > 0 ? netPnl / pos.initialRiskCash : 0,
          fees: pos.entryFee + exitFee,
          slippage: pos.entrySlipCost + exitSlipCost,
          adtv60: pos.entryAdtv,
          exitReason: 'FIM_JANELA'
        });
        openPositions.delete(ticker);
      }
    } else if (openPositions.size < params.maxPositions) {
      // 5. Escaneia novos sinais no fechamento de T para executar em T+1
      for (const ticker of allowedSet) {
        if (openPositions.has(ticker)) continue;
        const asset = prepared[ticker];
        if (!asset) continue;
        const idx = asset.dateToIndex.get(date);
        if (idx === undefined) continue;
        const sig = evaluateEntrySignal(asset.candles, asset.ind, idx, params);
        if (sig) pendingEntries.push({ ticker, ...sig });
      }
    }

    if (openPositions.size > 0) daysInvested++;
    const eq = currentEquityAt(date);
    equityCurve.push({ date, equity: eq, cash, positions: openPositions.size });
  }

  const stats = computeMetrics(equityCurve, trades, {
    initialCapital: params.initialCapital,
    riskFreeAnnualPct: params.riskFreeAnnualPct,
    daysInvested,
    totalFees,
    totalSlippage,
    totalNotionalTraded,
    avgParticipationPct: participationCount ? (sumParticipation / participationCount) * 100 : 0,
    maxParticipationPct: maxParticipation * 100,
    anomaliesSkipped
  });

  return { equityCurve, trades, stats, anomaliesSkipped };
}

function emptyStats() {
  return {
    totalReturnPct: 0,
    cagrPct: 0,
    volatilityPct: 0,
    maxDrawdownPct: 0,
    maxRecoveryDays: 0,
    sharpe0: 0,
    sharpeRf: 0,
    sortino0: 0,
    calmar: 0,
    tradesCount: 0,
    winRatePct: 0,
    payoff: 0,
    expectancyR: 0,
    expectancyCash: 0,
    profitFactor: 0,
    avgHoldingDays: 0,
    exposurePct: 0,
    annualTurnover: 0,
    totalFees: 0,
    totalSlippage: 0,
    costDragPctOfCapital: 0,
    avgParticipationPct: 0,
    maxParticipationPct: 0,
    monthlyReturns: [],
    monthlySummary: { count: 0, meanPct: 0, medianPct: 0, stdPct: 0, bestPct: 0, worstPct: 0, positivePct: 0 },
    byGrade: { A: { count: 0, winRatePct: 0, netPnl: 0, avgR: 0 }, B: { count: 0, winRatePct: 0, netPnl: 0, avgR: 0 }, C: { count: 0, winRatePct: 0, netPnl: 0, avgR: 0 } },
    byAsset: []
  };
}

function computeMonthlyReturns(equityCurve) {
  if (!equityCurve.length) return [];
  const byMonth = new Map();
  for (const pt of equityCurve) {
    byMonth.set(pt.date.slice(0, 7), pt.equity);
  }
  const months = Array.from(byMonth.keys()).sort();
  const out = [];
  let prev = equityCurve[0].equity;
  for (const m of months) {
    const endEq = byMonth.get(m);
    const retPct = prev > 0 ? ((endEq / prev) - 1) * 100 : 0;
    out.push({ month: m, returnPct: retPct, endEquity: endEq });
    prev = endEq;
  }
  return out;
}

function computeMetrics(equityCurve, trades, meta) {
  if (equityCurve.length < 2) return emptyStats();
  const initial = meta.initialCapital || equityCurve[0].equity;
  const final = equityCurve[equityCurve.length - 1].equity;
  const totalReturnPct = initial > 0 ? ((final / initial) - 1) * 100 : 0;

  const d0 = new Date(equityCurve[0].date);
  const d1 = new Date(equityCurve[equityCurve.length - 1].date);
  const years = Math.max((d1 - d0) / (365.25 * 86400000), 1 / 252);
  const cagrPct = initial > 0 && final > 0 ? (Math.pow(final / initial, 1 / years) - 1) * 100 : -100;

  const dailyReturns = [];
  let peak = equityCurve[0].equity;
  let maxDd = 0;
  let currentRecovery = 0;
  let maxRecovery = 0;
  const drawdownSeries = [];

  for (let i = 0; i < equityCurve.length; i++) {
    const eq = equityCurve[i].equity;
    if (i > 0 && equityCurve[i - 1].equity > 0) {
      dailyReturns.push((eq / equityCurve[i - 1].equity) - 1);
    }
    if (eq >= peak) {
      peak = eq;
      currentRecovery = 0;
    } else {
      currentRecovery++;
      if (currentRecovery > maxRecovery) maxRecovery = currentRecovery;
    }
    const dd = peak > 0 ? ((eq / peak) - 1) * 100 : 0;
    if (dd < maxDd) maxDd = dd;
    drawdownSeries.push({ date: equityCurve[i].date, drawdownPct: dd });
  }

  const dailyMean = mean(dailyReturns);
  const dailyStd = stdDev(dailyReturns, true);
  const volAnnual = dailyStd * Math.sqrt(252);
  const rfDaily = Math.pow(1 + (meta.riskFreeAnnualPct || 0) / 100, 1 / 252) - 1;
  const sharpe0 = dailyStd > 0 ? (dailyMean / dailyStd) * Math.sqrt(252) : 0;
  const sharpeRf = dailyStd > 0 ? ((dailyMean - rfDaily) / dailyStd) * Math.sqrt(252) : 0;

  const downside = dailyReturns.filter((r) => r < 0);
  const downsideDev = downside.length > 0 ? Math.sqrt(downside.reduce((acc, r) => acc + r * r, 0) / dailyReturns.length) : 0;
  const sortino0 = downsideDev > 0 ? (dailyMean / downsideDev) * Math.sqrt(252) : 0;
  const calmar = Math.abs(maxDd) > 0.01 ? cagrPct / Math.abs(maxDd) : 0;

  const wins = trades.filter((t) => t.netPnl > 0);
  const losses = trades.filter((t) => t.netPnl <= 0);
  const winRatePct = trades.length ? (wins.length / trades.length) * 100 : 0;
  const avgWin = wins.length ? mean(wins.map((t) => t.netPnl)) : 0;
  const avgLoss = losses.length ? Math.abs(mean(losses.map((t) => t.netPnl))) : 0;
  const payoff = avgLoss > 0 ? avgWin / avgLoss : 0;
  const grossWins = wins.reduce((acc, t) => acc + t.netPnl, 0);
  const grossLosses = Math.abs(losses.reduce((acc, t) => acc + t.netPnl, 0));
  const profitFactor = grossLosses > 0 ? grossWins / grossLosses : 0;
  const expectancyR = trades.length ? mean(trades.map((t) => t.rMultiple)) : 0;
  const expectancyCash = trades.length ? mean(trades.map((t) => t.netPnl)) : 0;
  const avgHoldingDays = trades.length ? mean(trades.map((t) => t.holdingDays)) : 0;

  const monthlyReturns = computeMonthlyReturns(equityCurve);
  const mVals = monthlyReturns.map((m) => m.returnPct);
  const monthlySummary = mVals.length ? {
    count: mVals.length,
    meanPct: mean(mVals),
    medianPct: median(mVals),
    stdPct: stdDev(mVals, true),
    bestPct: Math.max(...mVals),
    worstPct: Math.min(...mVals),
    positivePct: (mVals.filter((v) => v > 0).length / mVals.length) * 100
  } : emptyStats().monthlySummary;

  // Breakdown estritamente por Grades A, B e C (nunca D nem A+)
  const byGrade = {};
  for (const g of ['A', 'B', 'C']) {
    const gt = trades.filter((t) => t.grade === g);
    byGrade[g] = {
      count: gt.length,
      winRatePct: gt.length ? (gt.filter((t) => t.netPnl > 0).length / gt.length) * 100 : 0,
      netPnl: gt.reduce((a, t) => a + t.netPnl, 0),
      avgR: gt.length ? mean(gt.map((t) => t.rMultiple)) : 0
    };
  }

  // Resultados agregados por ativo
  const assetMap = new Map();
  for (const t of trades) {
    const cur = assetMap.get(t.ticker) || { ticker: t.ticker, trades: 0, wins: 0, netPnl: 0, totalR: 0, fees: 0, slippage: 0, adtvSum: 0 };
    cur.trades++;
    if (t.netPnl > 0) cur.wins++;
    cur.netPnl += t.netPnl;
    cur.totalR += t.rMultiple;
    cur.fees += t.fees;
    cur.slippage += t.slippage;
    cur.adtvSum += t.adtv60 || 0;
    assetMap.set(t.ticker, cur);
  }
  const byAsset = Array.from(assetMap.values())
    .map((a) => ({
      ticker: a.ticker,
      trades: a.trades,
      winRatePct: a.trades ? (a.wins / a.trades) * 100 : 0,
      netPnl: a.netPnl,
      totalR: a.totalR,
      avgAdtv60: a.trades ? a.adtvSum / a.trades : 0,
      totalCosts: a.fees + a.slippage
    }))
    .sort((a, b) => b.netPnl - a.netPnl);

  return {
    totalReturnPct,
    cagrPct,
    volatilityPct: volAnnual * 100,
    maxDrawdownPct: maxDd,
    maxRecoveryDays: maxRecovery,
    sharpe0,
    sharpeRf,
    sortino0,
    calmar,
    tradesCount: trades.length,
    winRatePct,
    payoff,
    expectancyR,
    expectancyCash,
    profitFactor,
    avgHoldingDays,
    exposurePct: equityCurve.length ? (meta.daysInvested / equityCurve.length) * 100 : 0,
    annualTurnover: years > 0 && initial > 0 ? (meta.totalNotionalTraded / initial) / years : 0,
    totalFees: meta.totalFees || 0,
    totalSlippage: meta.totalSlippage || 0,
    costDragPctOfCapital: initial > 0 ? (((meta.totalFees || 0) + (meta.totalSlippage || 0)) / initial) * 100 : 0,
    avgParticipationPct: meta.avgParticipationPct || 0,
    maxParticipationPct: meta.maxParticipationPct || 0,
    anomaliesSkipped: meta.anomaliesSkipped || 0,
    monthlyReturns,
    monthlySummary,
    drawdownSeries,
    byGrade,
    byAsset
  };
}

function alignBenchmarkCurve(indexSeries, dates, initialCapital) {
  if (!indexSeries.length || !dates.length) return { equityCurve: [], stats: emptyStats() };
  let lastVal = null;
  let idxPtr = 0;
  const raw = [];
  for (const date of dates) {
    while (idxPtr < indexSeries.length && indexSeries[idxPtr].time <= date) {
      lastVal = indexSeries[idxPtr].close;
      idxPtr++;
    }
    if (lastVal !== null) raw.push({ date, close: lastVal });
  }
  if (!raw.length) return { equityCurve: [], stats: emptyStats() };
  const base = raw[0].close;
  const equityCurve = raw.map((r) => ({ date: r.date, equity: base > 0 ? (r.close / base) * initialCapital : initialCapital }));
  const stats = computeMetrics(equityCurve, [], { initialCapital, riskFreeAnnualPct: DEFAULT_PARAMS.riskFreeAnnualPct, daysInvested: equityCurve.length });
  return { equityCurve, stats };
}

/**
 * Teste t pareado dos retornos mensais (Small Caps − Ibovespa Líquido).
 */
function pairedTTest(monthlyA, monthlyB) {
  const mapB = new Map(monthlyB.map((m) => [m.month, m.returnPct]));
  const diffs = [];
  for (const m of monthlyA) {
    if (mapB.has(m.month)) diffs.push(m.returnPct - mapB.get(m.month));
  }
  if (diffs.length < 3) {
    return { n: diffs.length, meanDiffPct: diffs.length ? mean(diffs) : 0, stdDiffPct: 0, tStat: 0, significant95: false, note: 'Amostra insuficiente de meses para inferência estatística robusta (n < 3).' };
  }
  const m = mean(diffs);
  const s = stdDev(diffs, true);
  const se = s / Math.sqrt(diffs.length);
  const tStat = se > 0 ? m / se : 0;
  // Limiar crítico conservador aproximado (~2.15 para amostras pequenas)
  const critical = diffs.length >= 30 ? 1.96 : 2.15;
  return {
    n: diffs.length,
    meanDiffPct: m,
    stdDiffPct: s,
    tStat,
    significant95: Math.abs(tStat) >= critical,
    note: Math.abs(tStat) >= critical
      ? 'Diferença estatisticamente relevante ao nível aproximado de 95%.'
      : 'Diferença NÃO é estatisticamente significativa ao nível de 95% — pode refletir volatilidade amostral.'
  };
}

function prepareDataset(stocks, params = DEFAULT_PARAMS) {
  const prepared = {};
  const dateSet = new Set();
  for (const [ticker, candles] of Object.entries(stocks)) {
    const ind = computeIndicators(candles, params);
    const dateToIndex = new Map();
    for (let i = 0; i < candles.length; i++) {
      dateToIndex.set(candles[i].time, i);
      dateSet.add(candles[i].time);
    }
    prepared[ticker] = { candles, ind, dateToIndex };
  }
  const allDates = Array.from(dateSet).sort();
  return { prepared, allDates };
}

/**
 * Executa a comparação completa com amostra inteira + divisão In-Sample / Out-of-Sample.
 */
function runComparison(userParams = {}, preloaded = null) {
  const params = { ...DEFAULT_PARAMS, ...userParams };
  const dataset = preloaded || loadB3SpotStocks();
  const { stocks, excluded } = dataset;
  const ibovSeries = preloaded?.ibovSeries || loadB3IndexSeries('IBOV');
  const smllSeries = preloaded?.smllSeries || loadB3IndexSeries('SMLL');

  const { prepared, allDates } = prepareDataset(stocks, params);

  // Classificação mensal point-in-time usando exclusivamente o último pregão do mês ANTERIOR
  const membershipByMonth = new Map();
  const monthKeys = Array.from(new Set(allDates.map((d) => d.slice(0, 7)))).sort();
  let lastDateOfPrevMonth = null;
  for (const mKey of monthKeys) {
    if (lastDateOfPrevMonth) {
      membershipByMonth.set(mKey, classifyUniverseAtDate(prepared, lastDateOfPrevMonth, params));
    }
    const datesInMonth = allDates.filter((d) => d.slice(0, 7) === mKey);
    if (datesInMonth.length) lastDateOfPrevMonth = datesInMonth[datesInMonth.length - 1];
  }

  const smallCaps = simulateUniverse('SMALL_CAPS', prepared, allDates, membershipByMonth, params);
  const ibovLiquid = simulateUniverse('IBOV_LIQUID', prepared, allDates, membershipByMonth, params);
  const simDates = smallCaps.equityCurve.map((p) => p.date);
  const ibovBenchmark = alignBenchmarkCurve(ibovSeries, simDates, params.initialCapital);
  const smllBenchmark = alignBenchmarkCurve(smllSeries, simDates, params.initialCapital);

  // Divisão Desenvolvimento (In-Sample) vs Fora da Amostra (Out-of-Sample)
  const splitIdx = Math.floor(simDates.length * params.inSampleRatio);
  const splitDate = simDates[splitIdx] || params.endDate;
  const inSampleDates = { startDate: simDates[0] || params.startDate, endDate: simDates[Math.max(0, splitIdx - 1)] || splitDate };
  const outSampleDates = { startDate: splitDate, endDate: simDates[simDates.length - 1] || params.endDate };

  const smallCapsIS = simulateUniverse('SMALL_CAPS', prepared, allDates, membershipByMonth, { ...params, ...inSampleDates });
  const ibovLiquidIS = simulateUniverse('IBOV_LIQUID', prepared, allDates, membershipByMonth, { ...params, ...inSampleDates });
  const smallCapsOOS = simulateUniverse('SMALL_CAPS', prepared, allDates, membershipByMonth, { ...params, ...outSampleDates });
  const ibovLiquidOOS = simulateUniverse('IBOV_LIQUID', prepared, allDates, membershipByMonth, { ...params, ...outSampleDates });

  // Teste de sensibilidade com custos/slippage equalizados
  const smallCapsEqualCost = simulateUniverse('SMALL_CAPS', prepared, allDates, membershipByMonth, { ...params, equalizeCosts: true });

  const monthlySpreadTest = pairedTTest(smallCaps.stats.monthlyReturns, ibovLiquid.stats.monthlyReturns);

  // Média de ativos elegíveis por mês
  const avgUniverseSizes = (() => {
    let sc = 0, ib = 0, count = 0;
    for (const d of simDates) {
      const m = membershipByMonth.get(d.slice(0, 7));
      if (m) { sc += m.smallCaps.size; ib += m.ibovLiquid.size; count++; }
    }
    return {
      smallCapsAvgNames: count ? sc / count : 0,
      ibovLiquidAvgNames: count ? ib / count : 0
    };
  })();

  return {
    params,
    dataSummary: {
      totalStocksLoaded: Object.keys(stocks).length,
      excluded,
      allDatesMin: allDates[0] || null,
      allDatesMax: allDates[allDates.length - 1] || null,
      simStartDate: simDates[0] || null,
      simEndDate: simDates[simDates.length - 1] || null,
      tradingDays: simDates.length,
      ...avgUniverseSizes
    },
    universes: {
      smallCaps: { label: 'Small Caps (ADTV60 filtrado)', ...smallCaps },
      ibovLiquid: { label: `Ibovespa Líquido (Top ${params.ibovLiquidTopN} ADTV60)`, ...ibovLiquid },
      ibovBenchmark: { label: 'Benchmark IBOV (passivo)', ...ibovBenchmark },
      smllBenchmark: { label: 'Benchmark SMLL (passivo)', ...smllBenchmark }
    },
    sensitivity: {
      smallCapsEqualCostStats: smallCapsEqualCost.stats
    },
    validation: {
      splitDate,
      inSample: {
        range: inSampleDates,
        smallCapsStats: smallCapsIS.stats,
        ibovLiquidStats: ibovLiquidIS.stats
      },
      outOfSample: {
        range: outSampleDates,
        smallCapsStats: smallCapsOOS.stats,
        ibovLiquidStats: ibovLiquidOOS.stats
      },
      monthlySpreadTest
    },
    assumptions: [
      'Fonte principal: cache histórico B3 COTAHIST local (b3-spot-candles-cache.json) e séries oficiais B3 IBOV/SMLL (b3-index-history-cache).',
      'Classificação point-in-time: no início de cada mês, as ações são classificadas usando exclusivamente a mediana de volume financeiro (ADTV60) do último pregão do mês anterior — sem look-ahead bias.',
      'Limitação de market cap: o COTAHIST não armazena valor de mercado histórico; portanto, faixas de liquidez (ADTV60) são usadas como proxy objetivo e reproduzível entre Small Caps e ações mais líquidas do Ibovespa.',
      'Viés de sobrevivência: ativos presentes no COTAHIST que deixam de negociar permanecem elegíveis até seu último pregão válido.',
      'Preços e proventos: preços brutos do COTAHIST não incorporam proventos (dividendos/JCP) nem ajustes retroativos de desdobramentos; lacunas anômalas >= 45% em 1 pregão são bloqueadas e contabilizadas em anomaliesSkipped.',
      'Estratégia oficial idêntica nos dois universos: Trend Following com SMA 7 + SMA 200 + Estocástico Lento (8, 3, 3), sinal no fechamento de T e execução na abertura de T+1. Apenas Grades A, B e C são operados (Grade D bloqueado).',
      'Custos operacionais incluídos: corretagem/emolumentos por ponta + slippage base diferenciado por liquidez + impacto de mercado proporcional à raiz quadrada de (valorOrdem / ADTV60).'
    ]
  };
}

/**
 * Gera CSV com a lista comparativa de métricas e resumo por ativo.
 */
function toComparisonCsv(result) {
  const lines = [
    'Universo,Retorno_Total_%,CAGR_%,Volatilidade_%,Max_Drawdown_%,Recuperacao_Dias,Sharpe_0,Sharpe_Rf,Sortino,Calmar,Trades,Acerto_%,Payoff,Expectativa_R,Profit_Factor,Exposicao_%,Giro_Anual,Custos_Totais_R$,Arrasto_Custos_%'
  ];
  const entries = [
    ['Small Caps', result.universes.smallCaps.stats],
    ['Ibovespa Liquido', result.universes.ibovLiquid.stats],
    ['Small Caps (Custo Igual)', result.sensitivity.smallCapsEqualCostStats],
    ['Benchmark IBOV', result.universes.ibovBenchmark.stats],
    ['Benchmark SMLL', result.universes.smllBenchmark.stats]
  ];
  for (const [label, s] of entries) {
    lines.push([
      label,
      s.totalReturnPct.toFixed(2),
      s.cagrPct.toFixed(2),
      s.volatilityPct.toFixed(2),
      s.maxDrawdownPct.toFixed(2),
      s.maxRecoveryDays,
      s.sharpe0.toFixed(2),
      s.sharpeRf.toFixed(2),
      s.sortino0.toFixed(2),
      s.calmar.toFixed(2),
      s.tradesCount,
      s.winRatePct.toFixed(2),
      s.payoff.toFixed(2),
      s.expectancyR.toFixed(2),
      s.profitFactor.toFixed(2),
      s.exposurePct.toFixed(2),
      s.annualTurnover.toFixed(2),
      (s.totalFees + s.totalSlippage).toFixed(2),
      s.costDragPctOfCapital.toFixed(2)
    ].join(','));
  }
  return lines.join('\n');
}

module.exports = {
  DEFAULT_PARAMS,
  loadB3IndexSeries,
  loadB3SpotStocks,
  computeIndicators,
  evaluateEntrySignal,
  classifyUniverseAtDate,
  simulateUniverse,
  pairedTTest,
  runComparison,
  toComparisonCsv
};
