'use strict';

const marketData = require('./market-data');
const tickerChart = require('./ticker-chart');
const OpportunityRadarModel = require('../../frontend/opportunity-radar-model');
const MarketCycleModel = require('../../frontend/market-cycle-model');
const LiquidityGateModel = require('../../frontend/liquidity-gate-model');
const VolatilityEngineModel = require('../../frontend/volatility-trading-engine-model');
const TechnicalAnalysisConfig = require('../../frontend/technical-analysis-config');
const bdrInternational = require('./bdr-international');
const PriceActionEngineModel = require('../../frontend/price-action-engine-model');
const assetSetupStats = require('./asset-setup-stats');
const AssetSetupStatsModel = require('../../frontend/asset-setup-stats-model');
const TradingRubrics = require('../../frontend/trading-rubrics');
const TickerChartModel = require('../../frontend/ticker-chart-model');

async function getOpportunityRadarData(cache, options = {}) {
  const strategy = options.strategy ? String(options.strategy).toUpperCase() : 'TREND_FOLLOWING';
  if (!cache || typeof cache !== 'object') {
    return {
      updatedAt: null,
      dataAsOf: null,
      marketCycleState: 'unavailable',
      totalReady: 0,
      items: []
    };
  }

  const [stockCycleRes, fiiCycleRes, bdrCycleRes, sp500CycleRes, nasdaqCycleRes] = await Promise.all([
    marketData.resolveMarketCycle(cache, 'stock_b3').catch(() => null),
    marketData.resolveMarketCycle(cache, 'fii').catch(() => null),
    marketData.resolveMarketCycle(cache, 'bdr').catch(() => null),
    marketData.resolveMarketCycle(cache, 'sp500').catch(() => null),
    marketData.resolveMarketCycle(cache, 'nasdaq').catch(() => null)
  ]);

  const stockPerm = MarketCycleModel.validateMarketPermissionForBuy({
    ...(stockCycleRes?.cycle || cache?.cycle || {}),
    indexCandles: stockCycleRes?.benchmark?.history || cache?.benchmark?.history,
    benchmarkSymbol: 'IBOV'
  });
  const fiiPerm = MarketCycleModel.validateMarketPermissionForBuy({
    ...(fiiCycleRes?.cycle || cache?.cycles?.fii?.cycle || {}),
    indexCandles: fiiCycleRes?.benchmark?.history || cache?.cycles?.fii?.benchmark?.history,
    benchmarkSymbol: 'IFIX'
  });
  const bdrPerm = MarketCycleModel.validateMarketPermissionForBuy({
    ...(bdrCycleRes?.cycle || cache?.cycles?.bdr?.cycle || {}),
    indexCandles: bdrCycleRes?.benchmark?.history || cache?.cycles?.bdr?.benchmark?.history,
    benchmarkSymbol: 'BDRX'
  });
  const sp500History = sp500CycleRes?.benchmark?.history || [];
  const nasdaqHistory = nasdaqCycleRes?.benchmark?.history || [];
  const sp500Perm = sp500History.length >= 25
    ? MarketCycleModel.validateMarketPermissionForBuy({
        ...(sp500CycleRes?.cycle || {}),
        indexCandles: sp500History,
        benchmarkSymbol: 'SPY'
      })
    : null;
  const nasdaqPerm = nasdaqHistory.length >= 25
    ? MarketCycleModel.validateMarketPermissionForBuy({
        ...(nasdaqCycleRes?.cycle || {}),
        indexCandles: nasdaqHistory,
        benchmarkSymbol: 'QQQ'
      })
    : null;

  const extractLastDate = (hist, fallback) => {
    if (Array.isArray(hist) && hist.length > 0) {
      const last = hist[hist.length - 1];
      return String(last?.date || last?.time || fallback || '').slice(0, 10) || null;
    }
    return fallback ? String(fallback).slice(0, 10) : null;
  };

  const bdrxRawState = bdrPerm.isPermitted ? 'healthy' : 'defensive';
  const bdrInternationalConfirmation = OpportunityRadarModel.evaluateBdrInternationalConfirmation({
    bdrx: {
      symbol: 'BDRX',
      name: 'BDRX',
      state: bdrxRawState,
      score: bdrCycleRes?.cycle?.score,
      dataAsOf: extractLastDate(bdrCycleRes?.benchmark?.history || cache?.cycles?.bdr?.benchmark?.history, cache?.dataAsOf),
      available: Boolean((bdrCycleRes?.benchmark?.history || cache?.cycles?.bdr?.benchmark?.history || []).length >= 25)
    },
    sp500: {
      symbol: 'SPY',
      name: 'S&P 500',
      state: sp500Perm ? (sp500Perm.isPermitted ? 'healthy' : 'defensive') : 'unavailable',
      score: sp500CycleRes?.cycle?.score,
      dataAsOf: extractLastDate(sp500History, null),
      available: Boolean(sp500Perm)
    },
    nasdaq: {
      symbol: 'QQQ',
      name: 'Nasdaq-100',
      state: nasdaqPerm ? (nasdaqPerm.isPermitted ? 'healthy' : 'defensive') : 'unavailable',
      score: nasdaqCycleRes?.cycle?.score,
      dataAsOf: extractLastDate(nasdaqHistory, null),
      available: Boolean(nasdaqPerm)
    },
    referenceDate: cache?.dataAsOf || cache?.b3CotahistDate || new Date().toISOString().slice(0, 10)
  });

  const stockCycleState = stockPerm.isPermitted ? 'healthy' : 'defensive';
  const fiiCycleState = fiiPerm.isPermitted ? 'healthy' : 'defensive';
  // BDRs exigem confirmação internacional: BDRX isolado em alta não libera novas compras
  const bdrCycleState = bdrInternationalConfirmation.allowNewBuys ? 'healthy' : 'defensive';

  const b3Histories = tickerChart.loadB3History();

  const stockItems = Array.isArray(cache.relativeStrength)
    ? cache.relativeStrength
    : [
        ...(Array.isArray(cache.relativeStrengthByClass?.stock_ibov?.items) ? cache.relativeStrengthByClass.stock_ibov.items : []),
        ...(Array.isArray(cache.relativeStrengthByClass?.stock_other?.items) ? cache.relativeStrengthByClass.stock_other.items : [])
      ];
  const fiiItems = Array.isArray(cache.relativeStrengthByClass?.fii?.items)
    ? cache.relativeStrengthByClass.fii.items
    : [];
  const rawBdrItems = Array.isArray(cache.relativeStrengthByClass?.bdr?.items)
    ? cache.relativeStrengthByClass.bdr.items
    : [];
  const knownBdrSet = new Set(rawBdrItems.map((it) => String(it?.symbol || '').trim().toUpperCase()).filter(Boolean));
  const extraCatalogBdrs = (marketData.BDR_CATALOG || [])
    .filter(([sym]) => !knownBdrSet.has(sym))
    .map(([symbol, name, sector, originalSymbol, internationalBenchmark]) => ({
      symbol,
      name,
      sector,
      assetClass: 'bdr',
      originalSymbol,
      internationalBenchmark,
      score: 80
    }));
  const bdrItems = [...rawBdrItems, ...extraCatalogBdrs];

  const rsMetaBySymbol = new Map();
  for (const list of [stockItems, fiiItems, rawBdrItems]) {
    for (const it of list) {
      const sym = String(it?.symbol || '').trim().toUpperCase();
      if (!sym) continue;
      const rawScore = Number(it?.score ?? it?.rsScore ?? it?.relativeScore);
      if (Number.isFinite(rawScore) && !rsMetaBySymbol.has(sym)) {
        const roundedScore = Math.round(rawScore);
        const rawClass = it?.classification || it?.trendTemplate || null;
        const rsInfo = TradingRubrics && typeof TradingRubrics.classifyRelativeStrength === 'function'
          ? TradingRubrics.classifyRelativeStrength(roundedScore, rawClass)
          : null;
        rsMetaBySymbol.set(sym, {
          score: roundedScore,
          classification: rawClass,
          label: rsInfo?.label || (roundedScore >= 90 ? 'Líder' : roundedScore >= 70 ? 'Forte' : roundedScore < 40 ? 'Fraco' : 'Neutro'),
          status: rsInfo?.status || (roundedScore >= 70 ? 'good' : roundedScore < 40 ? 'bad' : 'neutral'),
          color: rsInfo?.color || (roundedScore >= 70 ? '#15803d' : roundedScore < 40 ? '#b91c1c' : '#64748b'),
          display: rsInfo?.display || `${roundedScore}`
        });
      }
    }
  }

  const isPositiveCycle = (state) => {
    const s = String(state || '').trim().toLowerCase();
    return s === 'healthy' || s === 'positive' || s.includes('positivo') || s.includes('expans');
  };

  const groups = [
    { market: 'IBOV', cycleState: stockCycleState, isPermitted: stockPerm.isPermitted, list: stockItems },
    { market: 'IFIX', cycleState: fiiCycleState, isPermitted: fiiPerm.isPermitted, list: fiiItems },
    { market: 'BDRs', cycleState: bdrCycleState, isPermitted: bdrPerm.isPermitted, list: bdrItems }
  ];

  const readyItems = [];
  const seenSymbols = new Set();

  for (const group of groups) {
    // O ciclo de mercado macro orienta o contexto operacional e a exposição ao risco,
    // mas não bloqueia a detecção de oportunidades em ativos líderes com estrutura individual favorável.
    for (const item of group.list) {
      if (!item || !item.symbol) continue;
      const symbol = String(item.symbol).trim().toUpperCase();
      if (seenSymbols.has(symbol)) continue;
      seenSymbols.add(symbol);

      const candles = b3Histories.get(symbol);
      if (!Array.isArray(candles) || candles.length < 21) continue;

      // Salvaguarda mandatória: Liquidity Gate (Hard Gate global)
      let liquidityResult = null;
      if (LiquidityGateModel && typeof LiquidityGateModel.evaluateLiquidity === 'function') {
        const liqCheck = LiquidityGateModel.evaluateLiquidity({
          candles,
          symbol,
          market: group.market
        });
        if (!liqCheck || !liqCheck.isEligible) continue;
        liquidityResult = liqCheck;
      }

      const enrichedItem = {
        ...item,
        marketCategory: group.market,
        liquidity: liquidityResult
      };

      const evaluated = OpportunityRadarModel.evaluateAssetReadiness(enrichedItem, candles, item.marketCycleState || group.cycleState);
      if (evaluated) {
        evaluated.macroCycle = group.cycleState;
        if (!evaluated.liquidity && liquidityResult) {
          evaluated.liquidity = liquidityResult;
        }
        if (!evaluated.tradesCount) {
          const lastCandleTrades = Number(candles.at(-1)?.trades ?? candles.at(-1)?.negocios);
          const fallbackTrades = Number(evaluated.liquidity?.metrics?.lastDayTrades ?? evaluated.liquidity?.metrics?.averageDailyTrades ?? item.liquidity?.metrics?.averageDailyTrades);
          const resolvedTrades = Number.isFinite(lastCandleTrades) && lastCandleTrades > 0
            ? Math.round(lastCandleTrades)
            : (Number.isFinite(fallbackTrades) && fallbackTrades > 0 ? Math.round(fallbackTrades) : null);
          evaluated.tradesCount = resolvedTrades;
          evaluated.dailyTrades = resolvedTrades;
        }
        if (!evaluated.tradesCount || evaluated.tradesCount < 500 || (evaluated.dailyTrades && evaluated.dailyTrades < 500)) {
          continue;
        }
        readyItems.push(evaluated);
      }
    }
  }

  readyItems.sort((a, b) => (b.rsScore - a.rsScore) || a.symbol.localeCompare(b.symbol));

  // Sincroniza a Rubric dos ativos prontos com o motor oficial e fundamentos do tickerChart (100% de paridade com a tela Gráficos)
  await Promise.all(
    readyItems.map(async (readyItem) => {
      try {
        const chartData = await tickerChart.getTickerChartData(readyItem.symbol, cache);
        if (chartData?.marketCycle) {
          readyItem.macroCycle = chartData.marketCycle.regime;
          readyItem.macroCycleDesc = chartData.marketCycle.description || '';
        }
        if (chartData?.liquidity) {
          if (!chartData.liquidity.isEligible) {
            readyItem.__excludedByLiquidity = true;
            return;
          }
          readyItem.liquidity = chartData.liquidity;
        }
        if (chartData?.rubric?.finalGrade) {
          readyItem.grade = chartData.rubric.finalGrade;
          readyItem.rubricScore = chartData.rubric.score;
          readyItem.rubricSummary = chartData.rubric.summaryText;
        }
        if (chartData?.tickerInfo?.bdrInfo) {
          readyItem.bdrInfo = chartData.tickerInfo.bdrInfo;
          if (chartData.tickerInfo.bdrInfo.earnings?.isWithinWindow) {
            readyItem.hasUpcomingEarnings = true;
            readyItem.earnings = chartData.tickerInfo.bdrInfo.earnings;
          }
        }
      } catch {
        // Preserva avaliação padrão em caso de exceção isolada
      }
    })
  );

  const filteredReadyItems = readyItems.filter((i) => !i.__excludedByCycle && !i.__excludedByLiquidity);
  // Etapa 4/4 — Consulta em lote exclusivamente à base pré-calculada (ZERO backtests na abertura do Radar)
  // Falhas no serviço estatístico nunca impedem a exibição das oportunidades.
  try {
    const statsMap = await assetSetupStats.lookupForRadarItems(filteredReadyItems);
    for (const item of filteredReadyItems) {
      const sym = AssetSetupStatsModel.normalizeSymbol(item.symbol);
      const setupKey = AssetSetupStatsModel.normalizeSetupKey(item.triggerId || item.triggerName);
      const resolved = statsMap.get(`${sym}|${setupKey}`) || null;
      item.historicalStats = resolved || {
        symbol: sym,
        setupKey,
        setupLabel: AssetSetupStatsModel.getSetupLabel(setupKey),
        preferredRegime: 'POSITIVE',
        preferredRegimeLabel: 'Ciclo de Mercado Positivo',
        displayState: 'NO_DATA',
        primary: null,
        general: null,
        ruleVersion: AssetSetupStatsModel.RULE_VERSION
      };
    }
  } catch (err) {
    console.warn('[opportunity-radar] Falha isolada ao consultar estatísticas históricas:', err.message);
  }
  filteredReadyItems.forEach(item => { item.strategyType = 'TREND_FOLLOWING'; });

  const volatilityItems = [];
  const stochPeriod = TechnicalAnalysisConfig.STOCHASTIC_PERIOD || 8;
  const stochSmoothK = TechnicalAnalysisConfig.STOCHASTIC_SMOOTH_K || 3;
  const stochSmoothD = TechnicalAnalysisConfig.STOCHASTIC_SMOOTH_D || 3;
  const oversoldLevel = TechnicalAnalysisConfig.STOCHASTIC_OVERSOLD_THRESHOLD || 20;
  const keltnerPeriod = TechnicalAnalysisConfig.KELTNER_PERIOD || 20;
  if (true) {
    for (const [symbol, candles] of b3Histories.entries()) {
      if (!Array.isArray(candles) || candles.length < 21) continue;
      const marketCat = OpportunityRadarModel.resolveMarketCategory({ symbol });

      // Salvaguarda mandatória: Liquidity Gate (Hard Gate global)
      let liqCheck = null;
      if (LiquidityGateModel && typeof LiquidityGateModel.evaluateLiquidity === 'function') {
        liqCheck = LiquidityGateModel.evaluateLiquidity({ candles, symbol, market: marketCat });
        if (!liqCheck || !liqCheck.isEligible) continue;
      }

      const closes = candles.map((c) => c.close);
      const stochRes = TechnicalAnalysisConfig.calculateSlowStochastic(candles, stochPeriod, stochSmoothK, stochSmoothD);
      const latestStochK = stochRes?.k?.[stochRes.k.length - 1];
      const latestStochD = stochRes?.d?.[stochRes.d.length - 1];
      if (!Number.isFinite(latestStochK)) continue;

      const keltnerRes = TechnicalAnalysisConfig.calculateKeltnerBands(candles, { period: keltnerPeriod, atrPeriod: keltnerPeriod });
      const latestKeltnerMiddle = keltnerRes?.middle?.[keltnerRes.middle.length - 1];
      const latestKeltnerUpper = keltnerRes?.upper?.[keltnerRes.upper.length - 1];
      const latestKeltnerLower = keltnerRes?.lower?.[keltnerRes.lower.length - 1];

      const sma20Array = VolatilityEngineModel.calculateSMA(closes, 20);
      const sma200Array = VolatilityEngineModel.calculateSMA(closes, 200);
      const latestSma20 = Number.isFinite(latestKeltnerMiddle) ? latestKeltnerMiddle : sma20Array[sma20Array.length - 1];
      const latestSma200 = sma200Array[sma200Array.length - 1];
      const averagesAligned = Number.isFinite(latestSma20) && Number.isFinite(latestSma200) && latestSma20 > latestSma200;

      const currentCandle = candles[candles.length - 1];
      const currentPrice = currentCandle.close;
      const lastCandleDate = currentCandle.time;

      const stochKVal = Number(latestStochK.toFixed(2));
      const stochDVal = Number.isFinite(latestStochD) ? Number(latestStochD.toFixed(2)) : null;
      const distanceToOversold = Number((latestStochK - oversoldLevel).toFixed(2));
      const keltnerLowerVal = Number.isFinite(latestKeltnerLower) ? Number(latestKeltnerLower.toFixed(2)) : null;
      const keltnerUpperVal = Number.isFinite(latestKeltnerUpper) ? Number(latestKeltnerUpper.toFixed(2)) : null;
      const keltnerMiddleVal = Number.isFinite(latestKeltnerMiddle) ? Number(latestKeltnerMiddle.toFixed(2)) : null;
      const belowKeltnerLower = Number.isFinite(keltnerLowerVal) ? currentPrice <= keltnerLowerVal : false;
      const distanceToKeltnerLowerPct = Number.isFinite(keltnerLowerVal) && keltnerLowerVal > 0
        ? Number((((currentPrice - keltnerLowerVal) / keltnerLowerVal) * 100).toFixed(2))
        : null;

      let status = 'SEM OPORTUNIDADE';
      let statusLabel = 'Sem Oportunidade';
      let statusCode = 'NO_OPPORTUNITY';
      let sortPriority = 3;

      if (latestStochK <= oversoldLevel) {
        status = 'SOBREVENDA';
        statusLabel = 'Sobrevenda';
        statusCode = 'OVERSOLD';
        sortPriority = 1;
      } else if (latestStochK <= oversoldLevel + 10) {
        status = 'PRÓXIMO DA SOBREVENDA';
        statusLabel = 'Próximo da Sobrevenda';
        statusCode = 'NEAR_OVERSOLD';
        sortPriority = 2;
      }

      const compName = OpportunityRadarModel.cleanCompanyName(symbol);
      const rawTrades = Number(currentCandle?.trades ?? currentCandle?.negocios);
      const fallbackTrades = Number(liqCheck?.metrics?.lastDayTrades ?? liqCheck?.metrics?.averageDailyTrades);
      const tradesCount = Number.isFinite(rawTrades) && rawTrades > 0
        ? Math.round(rawTrades)
        : (Number.isFinite(fallbackTrades) && fallbackTrades > 0 ? Math.round(fallbackTrades) : null);

      if (!tradesCount || tradesCount < 500) {
        continue;
      }

      const rsMeta = rsMetaBySymbol.has(symbol) ? rsMetaBySymbol.get(symbol) : null;
      const rsScore = rsMeta ? rsMeta.score : null;

      let atr21 = null;
      let atrPct = null;
      let atrRegime = null;
      if (TickerChartModel && typeof TickerChartModel.calculateAtr === 'function') {
        const atrRes = TickerChartModel.calculateAtr(candles, 21);
        if (Number.isFinite(atrRes?.latestAtr)) atr21 = Number(atrRes.latestAtr.toFixed(2));
        if (Number.isFinite(atrRes?.latestAtrPct)) {
          atrPct = Number(atrRes.latestAtrPct.toFixed(2));
          atrRegime = atrPct < 3.0 ? 'Baixa' : (atrPct > 6.0 ? 'Elevada' : 'Normal');
        }
      }

      volatilityItems.push({
        symbol,
        name: compName,
        market: marketCat,
        marketCategory: marketCat,
        strategyType: 'VOLATILITY_TRADING',
        price: currentPrice,
        close: currentPrice,
        rsScore,
        rsLabel: rsMeta?.label || null,
        rsStatus: rsMeta?.status || null,
        rsColor: rsMeta?.color || null,
        rsDisplay: rsMeta?.display || null,
        atr21,
        atrPct,
        atrRegime,
        stochasticK: stochKVal,
        stochasticD: stochDVal,
        stochasticPeriod: stochPeriod,
        oversoldLevel,
        distanceToOversold,
        status,
        statusLabel,
        statusCode,
        sortPriority,
        sma20: Number.isFinite(latestSma20) ? Number(latestSma20.toFixed(2)) : null,
        sma200: Number.isFinite(latestSma200) ? Number(latestSma200.toFixed(2)) : null,
        averagesAligned,
        keltnerPeriod,
        keltnerUpper: keltnerUpperVal,
        keltnerMiddle: keltnerMiddleVal,
        keltnerLower: keltnerLowerVal,
        belowKeltnerLower,
        distanceToKeltnerLowerPct,
        liquidity: liqCheck,
        liquidityApproved: true,
        tradesCount,
        dailyTrades: tradesCount,
        lastCandleDate
      });
    }

    // Ordenação: primeiro ativos em SOBREVENDA (menor Estocástico %K primeiro), médias alinhadas antes, depois símbolo
    volatilityItems.sort((a, b) => {
      if (a.sortPriority !== b.sortPriority) return a.sortPriority - b.sortPriority;
      if (a.averagesAligned !== b.averagesAligned) return a.averagesAligned ? -1 : 1;
      if (a.stochasticK !== b.stochasticK) return a.stochasticK - b.stochasticK;
      return a.symbol.localeCompare(b.symbol);
    });
  }

  // Somente ativos que cumprem os critérios oficiais: Estocástico Lento (8) <= 20 E médias alinhadas (SMA 20 > SMA 200)
  const oversoldOpportunities = volatilityItems.filter((i) => i.statusCode === 'OVERSOLD' && i.averagesAligned === true);
  const countOversold = oversoldOpportunities.length;
  const countNear = volatilityItems.filter((i) => i.statusCode === 'NEAR_OVERSOLD' && i.averagesAligned === true).length;
  const countNoOpp = volatilityItems.filter((i) => i.statusCode === 'NO_OPPORTUNITY').length;
  const volatilitySummary = {
    oversoldCount: countOversold,
    nearOversoldCount: countNear,
    noOpportunityCount: countNoOpp,
    oversoldLevel,
    stochasticPeriod: stochPeriod,
    keltnerPeriod,
    totalEvaluated: volatilityItems.length,
    updatedAt: cache.updatedAt || cache.historyUpdatedAt || null
  };

  // Enriquece ativos BDR com dados internacionais e alerta de earnings na janela de 0 a 10 dias corridos
  const allRadarItems = [...filteredReadyItems, ...oversoldOpportunities];
  // Enriquece todas as oportunidades com diagnóstico qualitativo de Price Action (Diário)
  // Regra: camada adicional de priorização — nunca exclui nem oculta ativos por Price Action fraco.
  for (const item of allRadarItems) {
    if (!item || !item.symbol) continue;
    try {
      const histCandles = b3Histories.get(item.symbol) || [];
      const pa = PriceActionEngineModel.diagnosePriceAction(histCandles, { symbol: item.symbol });
      const shortReason = pa.status === 'OK'
        ? (pa.evidences?.positive?.[0] || pa.evidences?.negative?.[0] || pa.naturalSummary || '')
        : (pa.confidence?.reason || 'Histórico diário insuficiente para diagnóstico.');
      item.priceAction = {
        status: pa.status,
        score: pa.score,
        classification: pa.classification,
        classificationKey: pa.classificationMeta?.key || 'DADOS_INSUFICIENTES',
        tone: pa.classificationMeta?.tone || 'insufficient',
        phase: pa.phase,
        phaseLabel: pa.phaseLabel,
        shortReason,
        naturalSummary: pa.naturalSummary || '',
        date: pa.date || null,
        insufficientData: pa.status !== 'OK' || pa.score === null
      };
    } catch {
      item.priceAction = {
        status: 'INSUFFICIENT_DATA',
        score: null,
        classification: 'Dados Insuficientes',
        classificationKey: 'DADOS_INSUFICIENTES',
        tone: 'insufficient',
        phase: 'INDETERMINADA',
        phaseLabel: 'Indeterminada',
        shortReason: 'Histórico diário indisponível.',
        naturalSummary: '',
        date: null,
        insufficientData: true
      };
    }
  }
  await Promise.all(
    allRadarItems.map(async (item) => {
      if (!item || !item.symbol || item.bdrInfo) return;
      if (bdrInternational.isBdr(item.symbol)) {
        try {
          const bdrInfo = await bdrInternational.getBdrIntegrationData(item.symbol, {
            referenceDate: item.lastCandleDate || new Date().toISOString().slice(0, 10)
          });
          if (bdrInfo && bdrInfo.isBdr) {
            item.bdrInfo = bdrInfo;
            if (bdrInfo.earnings?.isWithinWindow) {
              item.hasUpcomingEarnings = true;
              item.earnings = bdrInfo.earnings;
            }
          }
        } catch {
          // Silencioso e resiliente
        }
      }
    })
  );

  let finalItems = filteredReadyItems;
  if (strategy === 'VOLATILITY_TRADING' || strategy === 'VOLATILITY') {
    finalItems = oversoldOpportunities;
  } else if (strategy === 'ALL') {
    finalItems = [...filteredReadyItems, ...oversoldOpportunities];
  }

  const latestCandleDates = filteredReadyItems.map((i) => i.lastCandleDate).filter(Boolean).sort();
  const dataAsOf = latestCandleDates.at(-1)
    || cache.dataAsOf
    || cache.b3CotahistDate
    || cache.relativeStrengthByClass?.dataAsOf
    || null;

  const allIsPositive = [stockCycleState, fiiCycleState, bdrCycleState].some(s => isPositiveCycle(s));
  const allCycleState = allIsPositive ? 'healthy' : 'defensive';
  const allScore = Math.max(
    isPositiveCycle(stockCycleState) ? (stockCycleRes?.cycle?.score || 0) : 0,
    isPositiveCycle(fiiCycleState) ? (fiiCycleRes?.cycle?.score || 0) : 0,
    isPositiveCycle(bdrCycleState) ? (bdrCycleRes?.cycle?.score || 0) : 0
  ) || (allIsPositive ? 70 : 30);

  const stockScore = Number.isFinite(Number(stockCycleRes?.cycle?.score)) ? Number(stockCycleRes.cycle.score) : (isPositiveCycle(stockCycleState) ? 75 : 33);
  const fiiScore = Number.isFinite(Number(fiiCycleRes?.cycle?.score)) ? Number(fiiCycleRes.cycle.score) : (isPositiveCycle(fiiCycleState) ? 87 : 33);
  const bdrScore = Number.isFinite(Number(bdrCycleRes?.cycle?.score)) ? Number(bdrCycleRes.cycle.score) : (isPositiveCycle(bdrCycleState) ? 75 : 22);

  return {
    updatedAt: cache.updatedAt || cache.historyUpdatedAt || null,
    dataAsOf,
    marketCycleState: stockCycleState,
    marketCycles: {
      ALL: {
        state: allCycleState,
        score: allScore,
        marketId: isPositiveCycle(stockCycleState) ? 'stock_b3' : (isPositiveCycle(fiiCycleState) ? 'fii' : 'bdr'),
        name: 'Todos os Mercados'
      },
      IBOV: {
        state: stockCycleState,
        score: stockScore,
        marketId: 'stock_b3',
        name: 'Ações B3 (IBOV)'
      },
      IFIX: {
        state: fiiCycleState,
        score: fiiScore,
        marketId: 'fii',
        name: 'FIIs (IFIX)'
      },
      BDRs: {
        state: bdrCycleState,
        bdrxState: bdrxRawState,
        score: bdrScore,
        marketId: 'bdr',
        name: 'BDRs (S&P 500 · Nasdaq-100 · BDRX)',
        bdrInternationalConfirmation
      },
      stock_b3: {
        state: stockCycleState,
        score: stockScore,
        marketId: 'stock_b3',
        name: 'Ações B3 (IBOV)'
      },
      fii: {
        state: fiiCycleState,
        score: fiiScore,
        marketId: 'fii',
        name: 'FIIs (IFIX)'
      },
      bdr: {
        state: bdrCycleState,
        bdrxState: bdrxRawState,
        score: bdrScore,
        marketId: 'bdr',
        name: 'BDRs (S&P 500 · Nasdaq-100 · BDRX)',
        bdrInternationalConfirmation
      }
    },
    bdrInternationalConfirmation,
    totalReady: finalItems.length,
    items: finalItems,
    trendItems: filteredReadyItems,
    volatilityItems: oversoldOpportunities,
    volatilitySummary
  };
}

module.exports = {
  getOpportunityRadarData
};
