const test = require('node:test');
const assert = require('node:assert/strict');
const TechnicalAnalysisConfig = require('./technical-analysis-config');

test('TechnicalAnalysisConfig: expõe configuração técnica oficial única (SMA 7, SMA 200, Estocástico Lento 8)', () => {
  assert.equal(TechnicalAnalysisConfig.SHORT_SMA_PERIOD, 7);
  assert.equal(TechnicalAnalysisConfig.LONG_SMA_PERIOD, 200);
  assert.equal(TechnicalAnalysisConfig.STOCHASTIC_PERIOD, 8);
  assert.equal(TechnicalAnalysisConfig.STOCHASTIC_SMOOTH_K, 3);
  assert.equal(TechnicalAnalysisConfig.STOCHASTIC_SMOOTH_D, 3);
  assert.equal(TechnicalAnalysisConfig.STOCHASTIC_OVERSOLD_THRESHOLD, 20);
  assert.equal(TechnicalAnalysisConfig.STOCHASTIC_OVERBOUGHT_THRESHOLD, 80);

  assert.equal(TechnicalAnalysisConfig.MOVING_AVERAGES.short.type, 'SMA');
  assert.equal(TechnicalAnalysisConfig.MOVING_AVERAGES.short.period, 7);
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
  assert.equal(up.formula, 'Média 7 > Média 200');

  // DOWN: Preço < SMA 7 < SMA 200
  const down = TechnicalAnalysisConfig.classifyDirection({ price: 80, sma7: 85, sma200: 100 });
  assert.equal(down.direction, 'DOWN');
  assert.equal(down.structure, false);
  assert.equal(down.formula, 'Média 7 ≤ Média 200');

  // SIDEWAYS: Preço entre médias ou estrutura divergente
  const sideways = TechnicalAnalysisConfig.classifyDirection({ price: 95, sma7: 90, sma200: 100 });
  assert.equal(sideways.direction, 'SIDEWAYS');
});
