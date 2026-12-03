/**
 * HEALTHY TREND TRADER — MOTOR DE DIAGNÓSTICO QUALITATIVO DE PRICE ACTION (DIÁRIO)
 *
 * Motor independente para avaliação qualitativa do comportamento do preço
 * exclusivamente no gráfico Diário (1D), separado do motor de Contexto de Mercado.
 *
 * Dimensões avaliadas (pesos somando 100 pontos):
 *  1. Estrutura de Topos e Fundos (30%)
 *  2. Organização dos Movimentos (20%)
 *  3. Regularidade dos Candles (20%)
 *  4. Qualidade das Contrações / Pullbacks (20%)
 *  5. Fase Atual do Preço (10%)
 *
 * Regras metodológicas invioláveis:
 *  - Exclusivamente gráfico Diário (1D).
 *  - Baseado em candles e estrutura de preços (médias são apenas referência complementar).
 *  - Zero look-ahead bias: utiliza apenas candles fechados até a data/índice de avaliação.
 *  - Não inventa pivôs ou classificações quando há dados insuficientes.
 *  - 100% determinístico, reproduzível e auditável (fotografia por ativo e data).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PriceActionEngineModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TIMEFRAME = '1D';
  const MIN_BARS_REQUIRED = 25;
  const DEFAULT_LOOKBACK = 90;
  const DEFAULT_PIVOT_STRENGTH = 2;

  const DIMENSION_WEIGHTS = Object.freeze({
    structure: 0.30,
    organization: 0.20,
    regularity: 0.20,
    pullbackQuality: 0.20,
    phase: 0.10
  });

  const PHASES = Object.freeze({
    EXPANSAO: 'EXPANSAO',
    CONTRACAO: 'CONTRACAO',
    CONSOLIDACAO: 'CONSOLIDACAO',
    DETERIORACAO: 'DETERIORACAO',
    INDETERMINADA: 'INDETERMINADA'
  });

  const PHASE_LABELS = Object.freeze({
    EXPANSAO: 'Expansão',
    CONTRACAO: 'Contração',
    CONSOLIDACAO: 'Consolidação',
    DETERIORACAO: 'Deterioração',
    INDETERMINADA: 'Indeterminada'
  });

  const CLASSIFICATIONS = Object.freeze({
    EXCELENTE: 'Excelente',
    FORTE: 'Forte',
    REGULAR: 'Regular',
    FRACO: 'Fraco',
    DETERIORANDO: 'Deteriorando',
    DADOS_INSUFICIENTES: 'Dados Insuficientes'
  });

  /**
   * Faixas iniciais centralizadas e configuráveis da metodologia de Price Action.
   * A interface consome exclusivamente esta definição (sem limites fixos espalhados).
   */
  const CLASSIFICATION_BANDS = Object.freeze([
    Object.freeze({
      key: 'EXCELENTE',
      label: CLASSIFICATIONS.EXCELENTE,
      min: 90,
      max: 100,
      rangeLabel: '90–100',
      tone: 'good',
      meaning: 'Comportamento de preço exemplar: tendência organizada, estrutura preservada e correções controladas.'
    }),
    Object.freeze({
      key: 'FORTE',
      label: CLASSIFICATIONS.FORTE,
      min: 75,
      max: 89,
      rangeLabel: '75–89',
      tone: 'good',
      meaning: 'Tendência organizada, estrutura preservada e movimentos limpos com boa continuidade.'
    }),
    Object.freeze({
      key: 'REGULAR',
      label: CLASSIFICATIONS.REGULAR,
      min: 60,
      max: 74,
      rangeLabel: '60–74',
      tone: 'neutral',
      meaning: 'Estrutura funcional, porém com sinais parciais de consolidação, ruído ou perda de fluidez.'
    }),
    Object.freeze({
      key: 'FRACO',
      label: CLASSIFICATIONS.FRACO,
      min: 40,
      max: 59,
      rangeLabel: '40–59',
      tone: 'warn',
      meaning: 'Comportamento desorganizado, sobreposição elevada ou enfraquecimento estrutural relevante.'
    }),
    Object.freeze({
      key: 'DETERIORANDO',
      label: CLASSIFICATIONS.DETERIORANDO,
      min: 0,
      max: 39,
      rangeLabel: '0–39',
      tone: 'bad',
      meaning: 'Estrutura comprometida, perda de pivôs importantes ou pressão vendedora dominante.'
    })
  ]);

  const INSUFFICIENT_DATA_BAND = Object.freeze({
    key: 'DADOS_INSUFICIENTES',
    label: CLASSIFICATIONS.DADOS_INSUFICIENTES,
    min: null,
    max: null,
    rangeLabel: '—',
    tone: 'insufficient',
    meaning: 'Histórico diário insuficiente para calcular pivôs confiáveis e diagnosticar o Price Action.'
  });

  function round2(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.round(n * 100) / 100;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function normalizeIsoDate(raw) {
    if (!raw) return null;
    const str = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const d = new Date(str);
    if (!Number.isFinite(d.getTime())) return null;
    return d.toISOString().slice(0, 10);
  }

  function normalizeCandles(rawCandles = [], options = {}) {
    const clean = (Array.isArray(rawCandles) ? rawCandles : [])
      .map((c, idx) => {
        const date = normalizeIsoDate(c?.date || c?.time);
        const open = Number(c?.open);
        const high = Number(c?.high);
        const low = Number(c?.low);
        const close = Number(c?.close);
        if (!date || !Number.isFinite(open) || !Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(close)) {
          return null;
        }
        if (high <= 0 || low <= 0 || close <= 0 || high < low) return null;
        return { date, open, high, low, close, _idx: idx };
      })
      .filter(Boolean)
      .sort((a, b) => a.date.localeCompare(b.date) || (a._idx - b._idx));

    // Deduplica datas mantendo último registro válido
    const dedup = [];
    for (const c of clean) {
      if (dedup.length > 0 && dedup[dedup.length - 1].date === c.date) {
        dedup[dedup.length - 1] = c;
      } else {
        dedup.push(c);
      }
    }

    // Recorte estritamente causal por targetDate ou endIndex (zero look-ahead)
    let sliced = dedup;
    if (options.targetDate) {
      const target = normalizeIsoDate(options.targetDate);
      if (target) {
        sliced = dedup.filter(c => c.date <= target);
      }
    } else if (Number.isInteger(options.endIndex) && options.endIndex >= 0) {
      sliced = dedup.slice(0, options.endIndex + 1);
    }

    return sliced;
  }

  /**
   * Detecta pivôs reais (topos e fundos locais) estritamente confirmados até o último candle causal.
   * Um pivô no índice i exige candles [i - strength .. i + strength] dentro da janela causal.
   */
  function detectCausalPivots(candles, strength = DEFAULT_PIVOT_STRENGTH) {
    const pivots = [];
    const n = candles.length;
    if (n < (strength * 2 + 1)) return pivots;

    for (let i = strength; i <= n - 1 - strength; i++) {
      const cur = candles[i];
      let isHigh = true;
      let isLow = true;

      for (let k = 1; k <= strength; k++) {
        if (candles[i - k].high >= cur.high || candles[i + k].high > cur.high) {
          isHigh = false;
        }
        if (candles[i - k].low <= cur.low || candles[i + k].low < cur.low) {
          isLow = false;
        }
      }

      if (isHigh) {
        pivots.push({
          type: 'HIGH',
          index: i,
          date: cur.date,
          price: round2(cur.high),
          confirmedAtIndex: i + strength,
          confirmedAtDate: candles[i + strength].date
        });
      }
      if (isLow) {
        pivots.push({
          type: 'LOW',
          index: i,
          date: cur.date,
          price: round2(cur.low),
          confirmedAtIndex: i + strength,
          confirmedAtDate: candles[i + strength].date
        });
      }
    }

    // Alterna pivôs consecutivos do mesmo tipo mantendo o extremo mais relevante
    const alternating = [];
    for (const p of pivots) {
      if (alternating.length === 0) {
        alternating.push(p);
        continue;
      }
      const prev = alternating[alternating.length - 1];
      if (prev.type === p.type) {
        if ((p.type === 'HIGH' && p.price >= prev.price) || (p.type === 'LOW' && p.price <= prev.price)) {
          alternating[alternating.length - 1] = p;
        }
      } else {
        alternating.push(p);
      }
    }

    return alternating;
  }

  function resolveClassificationBand(score, customBands) {
    if (score === null || score === undefined || !Number.isFinite(Number(score))) {
      return INSUFFICIENT_DATA_BAND;
    }
    const s = clamp(Math.round(Number(score)), 0, 100);
    const bands = Array.isArray(customBands) && customBands.length > 0 ? customBands : CLASSIFICATION_BANDS;
    for (const band of bands) {
      if (s >= Number(band.min) && s <= Number(band.max)) {
        return band;
      }
    }
    return bands[bands.length - 1] || INSUFFICIENT_DATA_BAND;
  }

  function classifyScore(score, customBands) {
    return resolveClassificationBand(score, customBands).label;
  }

  /**
   * Dimensão 1 — Estrutura de Topos e Fundos (0..100)
   */
  function evaluateStructureDimension(candles, pivots) {
    const highs = pivots.filter(p => p.type === 'HIGH');
    const lows = pivots.filter(p => p.type === 'LOW');
    const lastClose = candles[candles.length - 1].close;
    const positives = [];
    const negatives = [];

    if (highs.length < 2 || lows.length < 2) {
      // Sem pivôs suficientes para confirmar sequência completa — nunca inventa pivôs
      const firstClose = candles[0].close;
      const netSlopePct = firstClose > 0 ? ((lastClose - firstClose) / firstClose) * 100 : 0;
      const baseScore = netSlopePct > 5 ? 60 : netSlopePct < -5 ? 35 : 50;
      negatives.push('Quantidade limitada de pivôs confirmados na janela para validar sequência completa de topos e fundos.');
      return {
        score: baseScore,
        pattern: 'INSUFFICIENT_PIVOTS',
        patternLabel: 'Estrutura em formação',
        higherHighs: 0,
        higherLows: 0,
        lowerHighs: 0,
        lowerLows: 0,
        pivotPreserved: true,
        lastHigh: highs[highs.length - 1] || null,
        lastLow: lows[lows.length - 1] || null,
        positives,
        negatives
      };
    }

    const recentHighs = highs.slice(-4);
    const recentLows = lows.slice(-4);

    let hh = 0, lh = 0, eqH = 0;
    for (let i = 1; i < recentHighs.length; i++) {
      const diffPct = (recentHighs[i].price - recentHighs[i - 1].price) / Math.max(0.0001, recentHighs[i - 1].price);
      if (diffPct > 0.005) hh++;
      else if (diffPct < -0.005) lh++;
      else eqH++;
    }

    let hl = 0, ll = 0, eqL = 0;
    for (let i = 1; i < recentLows.length; i++) {
      const diffPct = (recentLows[i].price - recentLows[i - 1].price) / Math.max(0.0001, recentLows[i - 1].price);
      if (diffPct > 0.005) hl++;
      else if (diffPct < -0.005) ll++;
      else eqL++;
    }

    const lastHigh = recentHighs[recentHighs.length - 1];
    const lastLow = recentLows[recentLows.length - 1];
    const pivotPreserved = lastClose >= lastLow.price * 0.995;
    const brokeLastHigh = lastClose > lastHigh.price;

    const totalComparisons = Math.max(1, (recentHighs.length - 1) + (recentLows.length - 1));
    const bullishRatio = (hh + hl) / totalComparisons;
    const bearishRatio = (lh + ll) / totalComparisons;

    let pattern = 'MIXED';
    let patternLabel = 'Estrutura mista';
    let score = 52;

    if (bullishRatio >= 0.70 && pivotPreserved) {
      pattern = 'ASCENDING';
      patternLabel = 'Topos e fundos ascendentes';
      score = Math.round(78 + bullishRatio * 18 + (brokeLastHigh ? 4 : 0));
      positives.push(`Estrutura ascendente clara (${hh} topos mais altos e ${hl} fundos mais altos) com preservação do último pivô de fundo (R$ ${lastLow.price.toFixed(2).replace('.', ',')}).`);
    } else if (bearishRatio >= 0.70 || (!pivotPreserved && bearishRatio >= 0.45)) {
      pattern = 'DESCENDING';
      patternLabel = 'Topos e fundos descendentes';
      score = Math.round(30 - bearishRatio * 22 - (pivotPreserved ? 0 : 8));
      negatives.push(`Estrutura descendente (${lh} topos mais baixos e ${ll} fundos mais baixos)${!pivotPreserved ? ' com perda do último fundo estrutural.' : '.'}`);
    } else if (Math.abs(bullishRatio - bearishRatio) <= 0.25 && (eqH + eqL > 0 || (hh <= 1 && ll <= 1))) {
      pattern = 'LATERAL';
      patternLabel = 'Estrutura lateral';
      score = pivotPreserved ? 52 : 36;
      if (pivotPreserved) {
        positives.push('Suporte do último pivô de fundo preservado dentro da lateralização.');
      }
      negatives.push('Topos e fundos sem direcionalidade definida (estrutura lateral).');
    } else if (bullishRatio > bearishRatio) {
      pattern = 'ASCENDING_MIXED';
      patternLabel = 'Ascendente com ruído';
      score = pivotPreserved ? Math.round(62 + bullishRatio * 15) : 40;
      if (pivotPreserved) {
        positives.push(`Predominância de estrutura compradora (${hh} HH / ${hl} HL) preservando o fundo em R$ ${lastLow.price.toFixed(2).replace('.', ',')}.`);
      } else {
        negatives.push(`Perda do último pivô de fundo relevante (R$ ${lastLow.price.toFixed(2).replace('.', ',')}), comprometendo a estrutura de alta.`);
      }
    } else {
      pattern = 'DESCENDING_MIXED';
      patternLabel = 'Pressão estrutural vendedora';
      score = pivotPreserved ? 42 : 25;
      negatives.push('Sequência de pivôs mostra enfraquecimento estrutural e perda de simetria compradora.');
    }

    if (brokeLastHigh && pattern.startsWith('ASCENDING')) {
      positives.push(`Preço atual acima do último topo confirmado (R$ ${lastHigh.price.toFixed(2).replace('.', ',')}), confirmando continuidade.`);
    }

    return {
      score: clamp(Math.round(score), 0, 100),
      pattern,
      patternLabel,
      higherHighs: hh,
      higherLows: hl,
      lowerHighs: lh,
      lowerLows: ll,
      pivotPreserved,
      brokeLastHigh,
      lastHigh,
      lastLow,
      positives,
      negatives
    };
  }

  /**
   * Dimensão 2 — Organização dos Movimentos (sequência, continuidade e simetria avanços vs. correções)
   */
  function evaluateOrganizationDimension(candles, pivots) {
    const positives = [];
    const negatives = [];

    const upLegs = [];
    const downLegs = [];
    for (let i = 1; i < pivots.length; i++) {
      const prev = pivots[i - 1];
      const cur = pivots[i];
      const pct = ((cur.price - prev.price) / Math.max(0.0001, prev.price)) * 100;
      const bars = Math.max(1, cur.index - prev.index);
      if (pct > 0) upLegs.push({ pct, bars });
      else if (pct < 0) downLegs.push({ pct: Math.abs(pct), bars });
    }

    // Continuidade de fechamentos nos últimos 20 pregões (Eficiência de Kaufman simplificada)
    const recent = candles.slice(-20);
    let pathSum = 0;
    for (let i = 1; i < recent.length; i++) {
      pathSum += Math.abs(recent[i].close - recent[i - 1].close);
    }
    const netMove = recent.length >= 2 ? (recent[recent.length - 1].close - recent[0].close) : 0;
    const efficiency = pathSum > 0 ? Math.abs(netMove) / pathSum : 0;
    const directionalSign = netMove >= 0 ? 1 : -1;

    const avgUpPct = upLegs.length ? upLegs.reduce((s, l) => s + l.pct, 0) / upLegs.length : 0;
    const avgDownPct = downLegs.length ? downLegs.reduce((s, l) => s + l.pct, 0) / downLegs.length : 0;
    const symmetryRatio = avgDownPct > 0 ? (avgUpPct / avgDownPct) : (avgUpPct > 0 ? 2.0 : 1.0);

    let score = 50;
    if (upLegs.length > 0 && downLegs.length > 0) {
      if (symmetryRatio >= 1.5) {
        score += 28;
        positives.push(`Boa simetria entre avanços (+${round2(avgUpPct)}%) e correções (-${round2(avgDownPct)}%), com razão ${round2(symmetryRatio)}x a favor da alta.`);
      } else if (symmetryRatio >= 1.15) {
        score += 14;
        positives.push(`Avanços médios (+${round2(avgUpPct)}%) superam as correções (-${round2(avgDownPct)}%).`);
      } else if (symmetryRatio < 0.85) {
        score -= 22;
        negatives.push(`Assimetria desfavorável: correções (-${round2(avgDownPct)}%) são maiores que os avanços (+${round2(avgUpPct)}%).`);
      } else {
        negatives.push('Avanços e correções com amplitudes equivalentes, indicando baixa progressão líquida.');
      }
    }

    if (directionalSign > 0 && efficiency >= 0.35) {
      score += 18;
      positives.push(`Continuidade direcional organizada nos últimos 20 pregões (eficiência ${Math.round(efficiency * 100)}%).`);
    } else if (directionalSign < 0 && efficiency >= 0.35) {
      score -= 18;
      negatives.push(`Continuidade direcional de baixa nos últimos 20 pregões (pressão vendedora persistente).`);
    } else if (efficiency < 0.15) {
      score -= 8;
      negatives.push('Movimento recente sem continuidade clara (vai-e-vem de curto prazo).');
    }

    return {
      score: clamp(Math.round(score), 0, 100),
      avgUpLegPct: round2(avgUpPct),
      avgDownLegPct: round2(avgDownPct),
      symmetryRatio: round2(symmetryRatio),
      directionalEfficiency: round2(efficiency),
      positives,
      negatives
    };
  }

  /**
   * Dimensão 3 — Regularidade dos Candles (organizado vs. errático: sobreposição, amplitude e pavios)
   */
  function evaluateRegularityDimension(candles) {
    const recent = candles.slice(-25);
    const positives = [];
    const negatives = [];

    const ranges = [];
    const bodyRatios = [];
    const overlaps = [];

    for (let i = 0; i < recent.length; i++) {
      const c = recent[i];
      const range = Math.max(0.0001, c.high - c.low);
      const body = Math.abs(c.close - c.open);
      ranges.push(range / Math.max(0.0001, c.close));
      bodyRatios.push(body / range);

      if (i > 0) {
        const prev = recent[i - 1];
        const ovHigh = Math.min(c.high, prev.high);
        const ovLow = Math.max(c.low, prev.low);
        const ov = Math.max(0, ovHigh - ovLow);
        const union = Math.max(0.0001, Math.max(c.high, prev.high) - Math.min(c.low, prev.low));
        overlaps.push(ov / union);
      }
    }

    const avgRange = ranges.reduce((s, r) => s + r, 0) / Math.max(1, ranges.length);
    const rangeVariance = ranges.reduce((s, r) => s + Math.pow(r - avgRange, 2), 0) / Math.max(1, ranges.length);
    const rangeCV = avgRange > 0 ? Math.sqrt(rangeVariance) / avgRange : 0;
    const avgBodyRatio = bodyRatios.reduce((s, b) => s + b, 0) / Math.max(1, bodyRatios.length);
    const avgOverlap = overlaps.reduce((s, o) => s + o, 0) / Math.max(1, overlaps.length);

    let score = 70;

    // Sobreposição excessiva indica comportamento travado/errático
    if (avgOverlap <= 0.38) {
      score += 14;
      positives.push(`Candles com baixa sobreposição (${Math.round(avgOverlap * 100)}%), demonstrando deslocamento limpo.`);
    } else if (avgOverlap >= 0.58) {
      score -= 22;
      negatives.push(`Alta sobreposição entre candles consecutivos (${Math.round(avgOverlap * 100)}%), indicando comportamento travado/errático.`);
    }

    // Estabilidade de amplitude (CV baixo = candles regulares; CV alto = whipsaws/barras anômalas)
    if (rangeCV <= 0.48) {
      score += 12;
      positives.push('Amplitudes diárias regulares, sem excesso de barras anômalas ou whipsaws.');
    } else if (rangeCV >= 0.78) {
      score -= 20;
      negatives.push(`Comportamento errático de amplitudes (variação elevada: CV ${round2(rangeCV)}), dificultando controle de stop.`);
    }

    // Qualidade de corpo vs. pavios
    if (avgBodyRatio >= 0.52) {
      score += 8;
    } else if (avgBodyRatio < 0.35) {
      score -= 12;
      negatives.push(`Excesso de pavios em relação ao corpo dos candles (corpo médio de ${Math.round(avgBodyRatio * 100)}%).`);
    }

    const behaviorLabel = score >= 75 ? 'Organizado' : score >= 50 ? 'Moderadamente regular' : 'Errático';

    return {
      score: clamp(Math.round(score), 0, 100),
      behaviorLabel,
      avgOverlapPct: round2(avgOverlap * 100),
      rangeCV: round2(rangeCV),
      avgBodyRatioPct: round2(avgBodyRatio * 100),
      positives,
      negatives
    };
  }

  /**
   * Dimensão 4 — Qualidade das Contrações / Pullbacks
   */
  function evaluatePullbackDimension(candles, pivots, structureEval) {
    const positives = [];
    const negatives = [];
    const lastIdx = candles.length - 1;
    const lastClose = candles[lastIdx].close;

    const lastHigh = structureEval.lastHigh;
    const lastLow = structureEval.lastLow;

    if (!lastHigh || !lastLow) {
      return {
        score: 50,
        hasActivePullback: false,
        depthPct: null,
        durationBars: null,
        volatilityContracted: null,
        structurePreserved: true,
        positives,
        negatives: ['Sem perna de referência completa para medir profundidade de contração.']
      };
    }

    // Identifica a perna de impulso imediatamente anterior ao último topo
    const highs = pivots.filter(p => p.type === 'HIGH');
    const lows = pivots.filter(p => p.type === 'LOW');
    const priorLowBeforeHigh = lows.filter(l => l.index < lastHigh.index).pop() || lastLow;
    const impulseSpan = Math.max(0.0001, lastHigh.price - priorLowBeforeHigh.price);

    // Avalia se estamos em pullback a partir do último topo ou logo após uma contração
    const barsSinceHigh = Math.max(0, lastIdx - lastHigh.index);
    const pullbackSlice = barsSinceHigh >= 1 ? candles.slice(lastHigh.index + 1) : candles.slice(-5);
    const minPullbackLow = pullbackSlice.reduce((m, c) => Math.min(m, c.low), Infinity);
    const depthRatio = impulseSpan > 0 ? clamp((lastHigh.price - minPullbackLow) / impulseSpan, 0, 2) : 0;
    const depthPct = round2(depthRatio * 100);
    const structurePreserved = minPullbackLow >= priorLowBeforeHigh.price * 0.995 && lastClose >= lastLow.price * 0.995;

    // Compara amplitude média dos últimos 5 candles (contração) vs. 15 candles anteriores (impulso)
    const recent5 = candles.slice(-5);
    const prior15 = candles.slice(-20, -5);
    const avgRange = (arr) => arr.length
      ? arr.reduce((s, c) => s + ((c.high - c.low) / Math.max(0.0001, c.close)), 0) / arr.length
      : 0;
    const r5 = avgRange(recent5);
    const r15 = avgRange(prior15);
    const volatilityContracted = r15 > 0 ? r5 <= r15 * 0.92 : false;

    let score = 60;
    const hasActivePullback = lastClose < lastHigh.price && barsSinceHigh >= 1 && barsSinceHigh <= 20;

    if (!structurePreserved) {
      score -= 35;
      negatives.push(`Retração violou a estrutura prévia (profundidade de ${depthPct}%), perdendo o suporte do fundo anterior.`);
    } else if (depthPct >= 12 && depthPct <= 52) {
      score += 22;
      positives.push(`Pullback controlado com profundidade saudável (${depthPct}% da perna prévia) preservando a estrutura.`);
    } else if (depthPct > 52 && depthPct <= 72) {
      score -= 8;
      negatives.push(`Pullback relativamente profundo (${depthPct}%), exigindo maior cautela na retomada.`);
    } else if (depthPct > 72) {
      score -= 22;
      negatives.push(`Retração excessiva (${depthPct}%), anulando grande parte do impulso anterior.`);
    } else if (depthPct < 12 && lastClose >= lastHigh.price * 0.98) {
      score += 14;
      positives.push('Preço consolidando próximo à máxima sem devolver os ganhos do impulso.');
    }

    if (volatilityContracted) {
      score += 15;
      positives.push('Contração saudável de amplitude nos últimos 5 pregões em relação ao impulso prévio.');
    } else if (r15 > 0 && r5 > r15 * 1.35) {
      score -= 12;
      negatives.push('Expansão brusca de volatilidade recente (candles amplos), reduzindo a limpeza da contração.');
    }

    if (hasActivePullback && barsSinceHigh > 18) {
      score -= 8;
      negatives.push(`Contração prolongada (${barsSinceHigh} pregões desde o último topo), indicando perda de momentum.`);
    }

    return {
      score: clamp(Math.round(score), 0, 100),
      hasActivePullback,
      depthPct,
      durationBars: barsSinceHigh,
      volatilityContracted,
      structurePreserved,
      positives,
      negatives
    };
  }

  /**
   * Dimensão 5 — Fase Atual do Preço (Expansão, Contração, Consolidação ou Deterioração)
   */
  function evaluatePhaseDimension(candles, structureEval, pullbackEval, regularityEval) {
    const positives = [];
    const negatives = [];
    const lastClose = candles[candles.length - 1].close;
    const prev5Close = candles[Math.max(0, candles.length - 6)].close;
    const shortReturnPct = prev5Close > 0 ? ((lastClose - prev5Close) / prev5Close) * 100 : 0;

    let phase = PHASES.CONSOLIDACAO;
    let score = 55;

    if (
      structureEval.pattern === 'DESCENDING' ||
      structureEval.pattern === 'DESCENDING_MIXED' ||
      !structureEval.pivotPreserved ||
      !pullbackEval.structurePreserved
    ) {
      phase = PHASES.DETERIORACAO;
      score = 18;
      negatives.push('Fase atual de Deterioração: perda de estrutura de alta ou dominância de topos e fundos descendentes.');
    } else if (
      structureEval.pattern.startsWith('ASCENDING') &&
      (structureEval.brokeLastHigh || (shortReturnPct > 2.0 && !pullbackEval.hasActivePullback))
    ) {
      phase = PHASES.EXPANSAO;
      score = 92;
      positives.push('Fase atual de Expansão: ativo em avanço direcional a favor da estrutura de alta.');
    } else if (
      structureEval.pattern.startsWith('ASCENDING') &&
      (pullbackEval.hasActivePullback || pullbackEval.volatilityContracted)
    ) {
      phase = PHASES.CONTRACAO;
      score = pullbackEval.structurePreserved ? 86 : 45;
      positives.push('Fase atual de Contração: pausa/pullback estruturado preservando a tendência primária de alta.');
    } else {
      phase = PHASES.CONSOLIDACAO;
      score = regularityEval.score >= 60 ? 58 : 42;
      negatives.push('Fase atual de Consolidação: equilíbrio lateral entre oferta e demanda sem rompimento confirmado.');
    }

    return {
      phase,
      phaseLabel: PHASE_LABELS[phase],
      score: clamp(Math.round(score), 0, 100),
      shortReturn5dPct: round2(shortReturnPct),
      positives,
      negatives
    };
  }

  /**
   * Calcula grau de confiança do diagnóstico (baseado na amostra disponível até T0).
   */
  function evaluateConfidence(barCount, pivotCount) {
    if (barCount < MIN_BARS_REQUIRED) {
      return {
        level: 'NONE',
        label: 'Insuficiente',
        score: 0,
        reason: `Apenas ${barCount} pregões disponíveis (mínimo exigido: ${MIN_BARS_REQUIRED}).`
      };
    }
    let score = 55;
    if (barCount >= 90) score += 25;
    else if (barCount >= 55) score += 15;
    else score += 5;

    if (pivotCount >= 6) score += 20;
    else if (pivotCount >= 4) score += 12;
    else if (pivotCount >= 2) score += 5;
    else score -= 15;

    score = clamp(score, 20, 100);
    const level = score >= 85 ? 'HIGH' : score >= 65 ? 'MEDIUM' : 'LOW';
    const label = level === 'HIGH' ? 'Alta' : level === 'MEDIUM' ? 'Moderada' : 'Baixa';
    return {
      level,
      label,
      score,
      reason: `${barCount} pregões diários analisados e ${pivotCount} pivôs confirmados.`
    };
  }

  /**
   * Hash determinístico simples da entrada (para reprodutibilidade e auditoria).
   */
  function computeSeriesFingerprint(symbol, candles) {
    const len = candles.length;
    if (!len) return `${symbol || 'NA'}:0`;
    const first = candles[0];
    const last = candles[len - 1];
    return `${String(symbol || 'ASSET').toUpperCase()}:${len}:${first.date}:${last.date}:${last.close}`;
  }

  /**
   * Constrói diagnóstico objetivo em linguagem natural e principal ponto de atenção.
   */
  function buildNaturalDiagnosis({
    classification,
    structure,
    organization,
    regularity,
    pullbackQuality,
    phaseEval,
    negativeEvidences
  }) {
    const structClause = structure.pattern.startsWith('ASCENDING')
      ? (structure.pivotPreserved ? 'estrutura de alta preservada' : 'estrutura ascendente sob teste de suporte')
      : structure.pattern === 'LATERAL'
        ? 'estrutura lateralizada sem direcionalidade limpa'
        : 'estrutura fragilizada com predominância vendedora';

    const orgClause = organization.score >= 70
      ? 'movimentos organizados'
      : organization.score >= 50
        ? 'organização moderada das pernas'
        : 'baixa organização direcional';

    const phaseClause = phaseEval.phase === PHASES.EXPANSAO
      ? 'em expansão direcional'
      : phaseEval.phase === PHASES.CONTRACAO
        ? 'em contração controlada após impulso'
        : phaseEval.phase === PHASES.CONSOLIDACAO
          ? 'em consolidação lateral'
          : 'em deterioração estrutural';

    let attentionClause = '';
    let mainAttentionPoint = '';
    if (Array.isArray(negativeEvidences) && negativeEvidences.length > 0) {
      mainAttentionPoint = negativeEvidences[0];
      if (regularity.score < 55) {
        attentionClause = ' Atenção à irregularidade e sobreposição das últimas oscilações.';
      } else if (!structure.pivotPreserved) {
        attentionClause = ' Atenção à perda do último pivô de fundo relevante.';
      } else if (pullbackQuality.score < 55) {
        attentionClause = ' Atenção à qualidade e profundidade da correção recente.';
      } else {
        attentionClause = ` Ponto de atenção: ${negativeEvidences[0]}`;
      }
    } else {
      mainAttentionPoint = structure.lastLow
        ? `Nenhum sinal crítico de deterioração no fechamento atual; monitorar a preservação do último pivô de fundo (R$ ${structure.lastLow.price.toFixed(2).replace('.', ',')}).`
        : 'Nenhum ponto crítico de deterioração detectado no fechamento atual.';
    }

    const naturalSummary = `Price Action ${classification}: ${structClause}, ${orgClause} e preço ${phaseClause}.${attentionClause}`;
    return { naturalSummary, mainAttentionPoint };
  }

  /**
   * Constrói evidências visuais causais (marcadores de pivôs HH/HL/LH/LL e níveis-chave) para o gráfico Diário.
   */
  function buildChartEvidences(pivots, structure) {
    const recentPivots = Array.isArray(pivots) ? pivots.slice(-10) : [];
    let prevHigh = null;
    let prevLow = null;
    const pivotMarkers = recentPivots.map((p) => {
      let label = p.type === 'HIGH' ? 'TOPO' : 'FUNDO';
      let role = 'neutral';
      if (p.type === 'HIGH') {
        if (prevHigh !== null) {
          label = p.price > prevHigh ? 'HH' : 'LH';
          role = p.price > prevHigh ? 'good' : 'bad';
        }
        prevHigh = p.price;
      } else {
        if (prevLow !== null) {
          label = p.price > prevLow ? 'HL' : 'LL';
          role = p.price > prevLow ? 'good' : 'bad';
        }
        prevLow = p.price;
      }
      return {
        time: p.date,
        price: round2(p.price),
        type: p.type,
        label,
        role
      };
    });

    return {
      pivotMarkers,
      supportLevel: structure?.lastLow
        ? { price: round2(structure.lastLow.price), time: structure.lastLow.date, label: 'Último Pivô de Fundo' }
        : null,
      resistanceLevel: structure?.lastHigh
        ? { price: round2(structure.lastHigh.price), time: structure.lastHigh.date, label: 'Último Pivô de Topo' }
        : null
    };
  }

  /**
   * Executa o diagnóstico qualitativo completo de Price Action no gráfico Diário.
   *
   * @param {Array} rawCandles - Candles diários (OHLC)
   * @param {Object} [options] - { symbol, targetDate, endIndex, lookback, pivotStrength, evaluatedAt, classificationBands }
   */
  function diagnosePriceAction(rawCandles, options = {}) {
    const symbol = String(options.symbol || '').trim().toUpperCase() || null;
    const customBands = Array.isArray(options.classificationBands) ? options.classificationBands : null;
    const lookback = Number.isInteger(options.lookback) && options.lookback >= MIN_BARS_REQUIRED
      ? options.lookback
      : DEFAULT_LOOKBACK;
    const pivotStrength = Number.isInteger(options.pivotStrength) && options.pivotStrength >= 1 && options.pivotStrength <= 5
      ? options.pivotStrength
      : DEFAULT_PIVOT_STRENGTH;

    const causalCandles = normalizeCandles(rawCandles, {
      targetDate: options.targetDate,
      endIndex: options.endIndex
    });

    const evalDate = causalCandles.length ? causalCandles[causalCandles.length - 1].date : (normalizeIsoDate(options.targetDate) || null);
    const evaluatedAt = options.evaluatedAt || new Date().toISOString();

    if (causalCandles.length < MIN_BARS_REQUIRED) {
      const confidence = evaluateConfidence(causalCandles.length, 0);
      return {
        status: 'INSUFFICIENT_DATA',
        diagnosticType: 'INSUFFICIENT_DATA',
        symbol,
        timeframe: TIMEFRAME,
        date: evalDate,
        barsAnalyzed: causalCandles.length,
        score: null,
        classification: CLASSIFICATIONS.DADOS_INSUFICIENTES,
        classificationMeta: INSUFFICIENT_DATA_BAND,
        classificationBands: customBands || CLASSIFICATION_BANDS,
        phase: PHASES.INDETERMINADA,
        phaseLabel: PHASE_LABELS.INDETERMINADA,
        confidence,
        naturalSummary: `Dados insuficientes para diagnosticar o Price Action de ${symbol || 'ativo'} no gráfico Diário (${causalCandles.length} de ${MIN_BARS_REQUIRED} pregões mínimos exigidos).`,
        mainAttentionPoint: confidence.reason,
        dimensions: null,
        dimensionBreakdown: [],
        chartEvidences: { pivotMarkers: [], supportLevel: null, resistanceLevel: null },
        evidences: {
          positive: [],
          negative: [confidence.reason]
        },
        pivots: [],
        auditSnapshot: {
          symbol,
          date: evalDate,
          timeframe: TIMEFRAME,
          status: 'INSUFFICIENT_DATA',
          score: null,
          classification: CLASSIFICATIONS.DADOS_INSUFICIENTES,
          phase: PHASES.INDETERMINADA,
          confidenceScore: 0,
          fingerprint: computeSeriesFingerprint(symbol, causalCandles),
          evaluatedAt
        }
      };
    }

    const windowCandles = causalCandles.slice(-lookback);
    const pivots = detectCausalPivots(windowCandles, pivotStrength);

    const structure = evaluateStructureDimension(windowCandles, pivots);
    const organization = evaluateOrganizationDimension(windowCandles, pivots);
    const regularity = evaluateRegularityDimension(windowCandles);
    const pullbackQuality = evaluatePullbackDimension(windowCandles, pivots, structure);
    const phaseEval = evaluatePhaseDimension(windowCandles, structure, pullbackQuality, regularity);

    const weightedScore =
      structure.score * DIMENSION_WEIGHTS.structure +
      organization.score * DIMENSION_WEIGHTS.organization +
      regularity.score * DIMENSION_WEIGHTS.regularity +
      pullbackQuality.score * DIMENSION_WEIGHTS.pullbackQuality +
      phaseEval.score * DIMENSION_WEIGHTS.phase;

    const score = clamp(Math.round(weightedScore), 0, 100);
    const classificationMeta = resolveClassificationBand(score, customBands);
    const classification = classificationMeta.label;
    const confidence = evaluateConfidence(windowCandles.length, pivots.length);

    const positiveEvidences = Array.from(new Set([
      ...structure.positives,
      ...organization.positives,
      ...regularity.positives,
      ...pullbackQuality.positives,
      ...phaseEval.positives
    ]));
    const negativeEvidences = Array.from(new Set([
      ...structure.negatives,
      ...organization.negatives,
      ...regularity.negatives,
      ...pullbackQuality.negatives,
      ...phaseEval.negatives
    ]));

    const { naturalSummary, mainAttentionPoint } = buildNaturalDiagnosis({
      classification,
      structure,
      organization,
      regularity,
      pullbackQuality,
      phaseEval,
      negativeEvidences
    });

    const makeBreakdownItem = (key, title, subtitle, weight, dimObj, defaultSummary, metricsList) => {
      const band = resolveClassificationBand(dimObj.score, customBands);
      const primaryReason = (dimObj.positives[0] || dimObj.negatives[0] || defaultSummary);
      return {
        key,
        title,
        subtitle,
        weightPct: Math.round(weight * 100),
        score: dimObj.score,
        classification: band.label,
        tone: band.tone,
        summary: primaryReason,
        metrics: metricsList,
        positives: dimObj.positives,
        negatives: dimObj.negatives
      };
    };

    const dimensionBreakdown = [
      makeBreakdownItem(
        'structure',
        'Estrutura de Topos e Fundos',
        'Sequência de pivôs ascendentes, descendentes, lateralidade e preservação estrutural.',
        DIMENSION_WEIGHTS.structure,
        structure,
        structure.patternLabel || 'Avaliação da sequência de topos e fundos.',
        [
          { label: 'Padrão', value: structure.patternLabel || '—' },
          { label: 'HH / HL', value: `${structure.higherHighs} / ${structure.higherLows}` },
          { label: 'LH / LL', value: `${structure.lowerHighs} / ${structure.lowerLows}` },
          { label: 'Pivô de fundo', value: structure.pivotPreserved ? 'Preservado' : 'Perdido' }
        ]
      ),
      makeBreakdownItem(
        'organization',
        'Organização dos Movimentos',
        'Continuidade, sequência e simetria entre pernas de avanço e correções.',
        DIMENSION_WEIGHTS.organization,
        organization,
        'Relação entre avanços e correções na janela diária.',
        [
          { label: 'Avanço médio', value: organization.avgUpLegPct ? `+${organization.avgUpLegPct}%` : '—' },
          { label: 'Correção média', value: organization.avgDownLegPct ? `-${organization.avgDownLegPct}%` : '—' },
          { label: 'Simetria', value: organization.symmetryRatio ? `${organization.symmetryRatio}x` : '—' },
          { label: 'Eficiência 20d', value: `${Math.round((organization.directionalEfficiency || 0) * 100)}%` }
        ]
      ),
      makeBreakdownItem(
        'regularity',
        'Regularidade dos Candles',
        'Comportamento organizado ou errático, amplitudes diárias e sobreposição.',
        DIMENSION_WEIGHTS.regularity,
        regularity,
        `Comportamento ${regularity.behaviorLabel || 'avaliado'} nos últimos 25 pregões.`,
        [
          { label: 'Perfil', value: regularity.behaviorLabel || '—' },
          { label: 'Sobreposição', value: `${regularity.avgOverlapPct}%` },
          { label: 'Variação (CV)', value: `${regularity.rangeCV}` },
          { label: 'Corpo médio', value: `${regularity.avgBodyRatioPct}%` }
        ]
      ),
      makeBreakdownItem(
        'pullbackQuality',
        'Qualidade dos Pullbacks / Contrações',
        'Profundidade, duração, amplitude e preservação estrutural nas pausas.',
        DIMENSION_WEIGHTS.pullbackQuality,
        pullbackQuality,
        'Avaliação da saúde das correções frente ao impulso prévio.',
        [
          { label: 'Pullback ativo', value: pullbackQuality.hasActivePullback ? 'Sim' : 'Não' },
          { label: 'Profundidade', value: pullbackQuality.depthPct !== null && pullbackQuality.depthPct !== undefined ? `${pullbackQuality.depthPct}%` : '—' },
          { label: 'Duração', value: pullbackQuality.durationBars !== null && pullbackQuality.durationBars !== undefined ? `${pullbackQuality.durationBars} pregões` : '—' },
          { label: 'Volatilidade', value: pullbackQuality.volatilityContracted === true ? 'Contraída' : pullbackQuality.volatilityContracted === false ? 'Expandida' : '—' }
        ]
      ),
      makeBreakdownItem(
        'phase',
        'Fase Atual do Preço',
        'Enquadramento atual entre expansão, contração, consolidação ou deterioração.',
        DIMENSION_WEIGHTS.phase,
        phaseEval,
        `Ativo em fase de ${phaseEval.phaseLabel}.`,
        [
          { label: 'Fase atual', value: phaseEval.phaseLabel },
          { label: 'Retorno 5d', value: `${phaseEval.shortReturn5dPct >= 0 ? '+' : ''}${phaseEval.shortReturn5dPct}%` }
        ]
      )
    ];

    const chartEvidences = buildChartEvidences(pivots, structure);

    const auditSnapshot = {
      symbol,
      date: evalDate,
      timeframe: TIMEFRAME,
      status: 'OK',
      score,
      classification,
      phase: phaseEval.phase,
      phaseLabel: phaseEval.phaseLabel,
      confidenceLevel: confidence.level,
      confidenceScore: confidence.score,
      dimensionScores: {
        structure: structure.score,
        organization: organization.score,
        regularity: regularity.score,
        pullbackQuality: pullbackQuality.score,
        phase: phaseEval.score
      },
      evidences: {
        positive: positiveEvidences,
        negative: negativeEvidences
      },
      pivotsCount: pivots.length,
      barsAnalyzed: windowCandles.length,
      fingerprint: computeSeriesFingerprint(symbol, windowCandles),
      evaluatedAt
    };

    return {
      status: 'OK',
      diagnosticType: 'CALCULATED',
      symbol,
      timeframe: TIMEFRAME,
      date: evalDate,
      barsAnalyzed: windowCandles.length,
      score,
      classification,
      classificationMeta,
      classificationBands: customBands || CLASSIFICATION_BANDS,
      phase: phaseEval.phase,
      phaseLabel: phaseEval.phaseLabel,
      confidence,
      naturalSummary,
      mainAttentionPoint,
      weights: DIMENSION_WEIGHTS,
      dimensions: {
        structure,
        organization,
        regularity,
        pullbackQuality,
        phase: phaseEval
      },
      dimensionBreakdown,
      chartEvidences,
      evidences: {
        positive: positiveEvidences,
        negative: negativeEvidences
      },
      pivots,
      auditSnapshot
    };
  }

  return {
    ENGINE_VERSION: '1.1.0',
    TIMEFRAME,
    MIN_BARS_REQUIRED,
    DIMENSION_WEIGHTS,
    PHASES,
    PHASE_LABELS,
    CLASSIFICATIONS,
    CLASSIFICATION_BANDS,
    INSUFFICIENT_DATA_BAND,
    normalizeCandles,
    detectCausalPivots,
    resolveClassificationBand,
    classifyScore,
    diagnosePriceAction
  };
});
