const test = require('node:test');
const assert = require('node:assert/strict');
const TechnicalAnalysisConfig = require('./technical-analysis-config');

test('TechnicalAnalysisConfig: expõe configuração técnica oficial única (SMA 20, SMA 200, Estocástico Lento 8)', () => {
  assert.equal(TechnicalAnalysisConfig.SHORT_SMA_PERIOD, 20);
  assert.equal(TechnicalAnalysisConfig.LONG_SMA_PERIOD, 200);
  assert.equal(TechnicalAnalysisConfig.STOCHASTIC_PERIOD, 8);
  assert.equal(TechnicalAnalysisConfig.STOCHASTIC_SMOOTH_K, 3);
  assert.equal(TechnicalAnalysisConfig.STOCHASTIC_SMOOTH_D, 3);
  assert.equal(TechnicalAnalysisConfig.STOCHASTIC_OVERSOLD_THRESHOLD, 20);
  assert.equal(TechnicalAnalysisConfig.STOCHASTIC_OVERBOUGHT_THRESHOLD, 80);

  assert.equal(TechnicalAnalysisConfig.MOVING_AVERAGES.short.type, 'SMA');
  assert.equal(TechnicalAnalysisConfig.MOVING_AVERAGES.short.period, 20);
  assert.equal(TechnicalAnalysisConfig.MOVING_AVERAGES.long.type, 'SMA');
  assert.equal(TechnicalAnalysisConfig.MOVING_AVERAGES.long.period, 200);

  assert.equal(TechnicalAnalysisConfig.OSCILLATOR.period, 8);
  assert.equal(TechnicalAnalysisConfig.OSCILLATOR.smoothK, 3);
  assert.equal(TechnicalAnalysisConfig.OSCILLATOR.smoothD, 3);
});

test('TechnicalAnalysisConfig.calculateSMA calcula média simples com preenchimento de null nos primeiros índices', () => {
  const values = [10, 20, 30, 40, 50, 60, 70];
  const sma3 = TechnicalAnalysisConfig.calculateSMA(values, 3);

  assert.equal(sma3.length, 7);
  assert.equal(sma3[0], null);
  assert.equal(sma3[1], null);
  assert.equal(sma3[2], 20); // (10 + 20 + 30) / 3
  assert.equal(sma3[3], 30); // (20 + 30 + 40) / 3
  assert.equal(sma3[4], 40); // (30 + 40 + 50) / 3
  assert.equal(sma3[5], 50); // (40 + 50 + 60) / 3
  assert.equal(sma3[6], 60); // (50 + 60 + 70) / 3
});

test('TechnicalAnalysisConfig.calculateSlowStochastic calcula Estocástico Lento (8, 3, 3) canônico', () => {
  // Cria 20 candles com tendência de queda para testar sobrevenda
  const candles = [];
  for (let i = 0; i < 20; i++) {
    const c = 100 - i * 3;
    candles.push({
      time: `2026-10-${String(i + 1).padStart(2, '0')}`,
      open: c + 1,
      high: c + 2,
      low: c - 1,
      close: c
    });
  }

  const result = TechnicalAnalysisConfig.calculateSlowStochastic(candles, 8, 3, 3);

  assert.equal(result.kArray.length, 20);
  assert.equal(result.dArray.length, 20);
  assert.ok(Number.isFinite(result.currentK));
  assert.ok(Number.isFinite(result.currentD));

  // Em queda contínua, o último candle está na mínima do período => Estocástico sobrevendido (<= 20)
  assert.ok(result.currentK <= 20, `currentK (${result.currentK}) deve ser <= 20 em queda forte`);
  assert.equal(result.isOversold, true);
  assert.equal(result.state, 'OVERSOLD');
});

test('TechnicalAnalysisConfig.classifyDirection identifica UP, DOWN e SIDEWAYS', () => {
  // UP: Preço > SMA 7 > SMA 200
  const up = TechnicalAnalysisConfig.classifyDirection({ price: 110, sma7: 105, sma200: 90 });
  assert.equal(up.direction, 'UP');
  assert.equal(up.structure, true);
  assert.equal(up.formula, 'Média 20 > Média 200');

  // DOWN: Preço < SMA 7 < SMA 200
  const down = TechnicalAnalysisConfig.classifyDirection({ price: 80, sma7: 85, sma200: 100 });
  assert.equal(down.direction, 'DOWN');
  assert.equal(down.structure, false);
  assert.equal(down.formula, 'Média 20 ≤ Média 200');

  // SIDEWAYS: Preço entre médias ou estrutura divergente
  const sideways = TechnicalAnalysisConfig.classifyDirection({ price: 95, sma7: 90, sma200: 100 });
  assert.equal(sideways.direction, 'SIDEWAYS');
});

test('Método Ouro: expõe hierarquia oficial (SMA 200 Estrutura, SMA 20 Tracking, Keltner Oscilação)', () => {
  assert.equal(TechnicalAnalysisConfig.STRUCTURE_SMA_PERIOD, 200);
  assert.equal(TechnicalAnalysisConfig.TRACKING_SMA_PERIOD, 20);
  assert.equal(TechnicalAnalysisConfig.KELTNER_PERIOD, 20);
  assert.equal(TechnicalAnalysisConfig.KELTNER_ATR_PERIOD, 20);
  assert.equal(TechnicalAnalysisConfig.KELTNER_MULTIPLIER, 2.0);

  const kCfg = TechnicalAnalysisConfig.KELTNER_CONFIG;
  assert.equal(kCfg.centerLineType, 'SMA');
  assert.equal(kCfg.period, 20);
  assert.equal(kCfg.atrPeriod, 20);
  assert.equal(kCfg.multiplier, 2.0);
  assert.equal(kCfg.volatilityMethod, 'ATR_SMA');
  assert.equal(kCfg.generatesAutomaticEntry, false);
  assert.deepEqual(kCfg.configurableParams, ['period', 'atrPeriod', 'multiplier']);
  assert.deepEqual(kCfg.nonConfigurableParams, ['centerLineType', 'volatilityMethod']);

  const h = TechnicalAnalysisConfig.GOLDEN_METHOD_HIERARCHY;
  assert.equal(h.structure.id, 'SMA_200');
  assert.equal(h.structure.period, 200);
  assert.equal(h.tracking.id, 'SMA_20');
  assert.equal(h.tracking.period, 20);
  assert.equal(h.oscillation.id, 'KELTNER_BANDS');
  assert.equal(h.oscillation.centerLineType, 'SMA');
});

test('Método Ouro: True Range e ATR_SMA calculam exatamente casos conhecidos (incluindo gaps)', () => {
  const candles = [
    { high: 102, low: 98, close: 100 },   // TR[0] = 4
    { high: 108, low: 104, close: 106 },  // Gap de alta: max(4, |108-100|=8, |104-100|=4) = 8
    { high: 100, low: 96, close: 98 }     // Gap de baixa: max(4, |100-106|=6, |96-106|=10) = 10
  ];
  const tr = TechnicalAnalysisConfig.calculateTrueRange(candles);
  assert.deepEqual(tr, [4, 8, 10]);

  const atr3 = TechnicalAnalysisConfig.calculateATR(candles, 3);
  assert.equal(atr3[0], null);
  assert.equal(atr3[1], null);
  assert.equal(atr3[2], 7.3333); // (4 + 8 + 10) / 3 = 7.3333...
});

test('Método Ouro: calculateKeltnerBands usa SMA 20 como linha central (nunca EMA) e valida caso conhecido', () => {
  // Caso conhecido constante: close=100, high=101, low=99 => TR=2, ATR(20)=2, SMA(20)=100, Upper=104, Lower=96
  const flatCandles = Array.from({ length: 25 }, (_, i) => ({
    time: `2026-01-${String(i + 1).padStart(2, '0')}`,
    open: 100,
    high: 101,
    low: 99,
    close: 100
  }));

  const flatBands = TechnicalAnalysisConfig.calculateKeltnerBands(flatCandles);
  assert.equal(flatBands.middle[18], null);
  assert.equal(flatBands.upper[18], null);
  assert.equal(flatBands.lower[18], null);
  assert.equal(flatBands.middle[19], 100);
  assert.equal(flatBands.atr[19], 2);
  assert.equal(flatBands.upper[19], 104);
  assert.equal(flatBands.lower[19], 96);
  assert.equal(flatBands.bandwidth[19], 8); // (104 - 96) / 100 * 100 = 8%

  // Série não-linear para provar que linha central é SMA 20 e NÃO EMA 20
  const accelCandles = Array.from({ length: 30 }, (_, i) => {
    const close = i < 20 ? 100 : 100 + Math.pow(i - 19, 2);
    return { open: close, high: close + 2, low: close - 2, close };
  });
  const sma20 = TechnicalAnalysisConfig.calculateSMA(accelCandles, 20);
  const accelBands = TechnicalAnalysisConfig.calculateKeltnerBands(accelCandles);

  // Calcula EMA 20 manualmente para confirmar divergência
  const k = 2 / (20 + 1);
  let ema = sma20[19];
  for (let i = 20; i < accelCandles.length; i++) {
    ema = accelCandles[i].close * k + ema * (1 - k);
  }

  const lastIdx = accelCandles.length - 1;
  assert.equal(accelBands.middle[lastIdx], sma20[lastIdx]);
  assert.notEqual(Math.round(accelBands.middle[lastIdx] * 100), Math.round(ema * 100));
});

test('Método Ouro: parâmetros configuráveis do Keltner respeitam limites e impedem troca de SMA por EMA', () => {
  const flatCandles = Array.from({ length: 15 }, () => ({
    open: 50,
    high: 52,
    low: 48,
    close: 50
  }));

  const custom = TechnicalAnalysisConfig.calculateKeltnerBands(flatCandles, {
    period: 10,
    atrPeriod: 10,
    multiplier: 1.5,
    centerLineType: 'EMA', // tentativa indevida deve ser ignorada
    volatilityMethod: 'STDDEV'
  });

  assert.equal(custom.params.centerLineType, 'SMA');
  assert.equal(custom.params.volatilityMethod, 'ATR_SMA');
  assert.equal(custom.params.period, 10);
  assert.equal(custom.params.atrPeriod, 10);
  assert.equal(custom.params.multiplier, 1.5);
  assert.equal(custom.middle[9], 50);
  assert.equal(custom.atr[9], 4);
  assert.equal(custom.upper[9], 56); // 50 + 1.5 * 4
  assert.equal(custom.lower[9], 44); // 50 - 1.5 * 4
  // Garante imutabilidade da configuração global padrão
  assert.equal(TechnicalAnalysisConfig.KELTNER_CONFIG.period, 20);
  assert.equal(TechnicalAnalysisConfig.KELTNER_CONFIG.multiplier, 2.0);
});

test('Método Ouro: evaluateStructureAndBandContext contextualiza estrutura e nunca gera sinal automático', () => {
  // Tendência de alta estrutural (220 candles subindo gradualmente)
  const bullCandles = Array.from({ length: 220 }, (_, i) => {
    const close = 50 + i * 0.5;
    return { open: close - 0.2, high: close + 1.5, low: close - 1.5, close };
  });

  // Preço dentro da banda de Keltner (contração)
  const ctxContract = TechnicalAnalysisConfig.evaluateStructureAndBandContext(bullCandles);
  assert.equal(ctxContract.structureAlignment, 'BULLISH_ALIGNED');
  assert.equal(ctxContract.aboveSma200, true);
  assert.equal(ctxContract.sma20AboveSma200, true);
  assert.equal(ctxContract.bandState, 'CONTRACAO_DENTRO_BANDA');
  assert.equal(ctxContract.isContractingInsideBand, true);
  assert.equal(ctxContract.isExpandingOutsideBand, false);
  assert.equal(ctxContract.isAutomaticEntrySignal, false);
  assert.equal(ctxContract.requiresOperationalConfirmation, true);

  // Rompimento forte acima da banda superior (expansão) ainda NÃO gera sinal automático
  const bullBreakout = bullCandles.slice();
  const lastClose = bullCandles[bullCandles.length - 1].close;
  bullBreakout.push({
    open: lastClose + 2,
    high: lastClose + 25,
    low: lastClose + 1,
    close: lastClose + 24
  });
  const ctxBreakout = TechnicalAnalysisConfig.evaluateStructureAndBandContext(bullBreakout);
  assert.equal(ctxBreakout.structureAlignment, 'BULLISH_ALIGNED');
  assert.equal(ctxBreakout.bandState, 'EXPANSAO_ACIMA_BANDA');
  assert.equal(ctxBreakout.isExpandingOutsideBand, true);
  assert.equal(ctxBreakout.isAutomaticEntrySignal, false);
  assert.equal(ctxBreakout.requiresOperationalConfirmation, true);

  // Tendência de baixa estrutural com rompimento abaixo da banda inferior
  const bearCandles = Array.from({ length: 220 }, (_, i) => {
    const close = 300 - i * 0.5;
    return { open: close + 0.2, high: close + 1.5, low: close - 1.5, close };
  });
  const bearLast = bearCandles[bearCandles.length - 1].close;
  bearCandles.push({
    open: bearLast - 2,
    high: bearLast - 1,
    low: bearLast - 25,
    close: bearLast - 24
  });
  const ctxBear = TechnicalAnalysisConfig.evaluateStructureAndBandContext(bearCandles);
  assert.equal(ctxBear.structureAlignment, 'BEARISH_ALIGNED');
  assert.equal(ctxBear.bandState, 'EXPANSAO_ABAIXO_BANDA');
  assert.equal(ctxBear.isAutomaticEntrySignal, false);
});
