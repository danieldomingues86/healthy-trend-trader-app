'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const BenchmarkConfig = require('./trade-benchmark-config');
const CaptureModel = require('./trade-visual-capture-model');

const ROOT = path.resolve(__dirname, '..');

test('TradeBenchmarkConfig: resolve benchmarks oficiais para ações BR, BDRs, FIIs, internacionais, futuros e cripto', () => {
  // Ações brasileiras B3
  assert.equal(BenchmarkConfig.resolveBenchmark({ symbol: 'PETR4', market: 'Ações' }).benchmarkId, 'IBOV');
  assert.equal(BenchmarkConfig.resolveBenchmark({ symbol: 'SBSP3', market: 'Ações' }).benchmarkId, 'IBOV');
  assert.equal(BenchmarkConfig.resolveBenchmark({ symbol: 'TAEE11', market: 'Ações' }).benchmarkId, 'IBOV');

  // BDRs → BDRX
  const amzo = BenchmarkConfig.resolveBenchmark({ symbol: 'AMZO34', market: 'BDR' });
  assert.equal(amzo.configured, true);
  assert.equal(amzo.benchmarkId, 'BDRX');
  assert.equal(amzo.chartTicker, 'BDRX');

  // FIIs → IFIX
  const hglg = BenchmarkConfig.resolveBenchmark({ symbol: 'HGLG11', market: 'FII' });
  assert.equal(hglg.configured, true);
  assert.equal(hglg.benchmarkId, 'IFIX');

  // Ativo internacional direto → NASDAQ (NDX) / SP500 (SPX)
  const amzn = BenchmarkConfig.resolveBenchmark({ symbol: 'AMZN', market: 'Nasdaq' });
  assert.equal(amzn.configured, true);
  assert.equal(amzn.benchmarkId, 'NASDAQ');
  assert.equal(amzn.chartTicker, 'NDX');

  const jpm = BenchmarkConfig.resolveBenchmark({ symbol: 'JPM', market: 'EUA' });
  assert.equal(jpm.configured, true);
  assert.equal(jpm.benchmarkId, 'SP500');
  assert.equal(jpm.chartTicker, 'SPX');

  // Futuros: WIN/IND têm IBOV; commodities/câmbio ficam explicitamente não configurados
  assert.equal(BenchmarkConfig.resolveBenchmark({ symbol: 'WINFUT', market: 'Futuros' }).benchmarkId, 'IBOV');
  const bgi = BenchmarkConfig.resolveBenchmark({ symbol: 'BGI', market: 'Futuros' });
  assert.equal(bgi.configured, false);
  assert.equal(bgi.benchmarkId, null);

  // Cripto: explicitamente sem benchmark configurado
  const btc = BenchmarkConfig.resolveBenchmark({ symbol: 'BTC', market: 'Cripto' });
  assert.equal(btc.configured, false);
  assert.equal(btc.benchmarkId, null);
});

test('TradeBenchmarkConfig: suporta configuração customizada e sobrescritas por ativo sem hardcode espalhado', () => {
  // Custom config na chamada (ex.: AMZN apontando para BDRX conforme configuração)
  const custom = BenchmarkConfig.resolveBenchmark({
    symbol: 'AMZN',
    market: 'BDR',
    customConfig: { assets: { AMZN: 'BDRX' } }
  });
  assert.equal(custom.configured, true);
  assert.equal(custom.benchmarkId, 'BDRX');

  // Override em runtime
  BenchmarkConfig.registerAssetOverride('SBSP3', 'SMLL');
  assert.equal(BenchmarkConfig.resolveBenchmark({ symbol: 'SBSP3', market: 'Ações' }).benchmarkId, 'SMLL');
  BenchmarkConfig.registerAssetOverride('SBSP3', null);
  assert.equal(BenchmarkConfig.resolveBenchmark({ symbol: 'SBSP3', market: 'Ações' }).configured, false);
  BenchmarkConfig.clearOverrides();
  assert.equal(BenchmarkConfig.resolveBenchmark({ symbol: 'SBSP3', market: 'Ações' }).benchmarkId, 'IBOV');
});

test('TradeVisualCaptureModel: gera timestamps em America/Sao_Paulo, reamostra semanal e preserva imutabilidade', () => {
  const stamp = CaptureModel.formatCaptureTimestamp('2026-12-26T15:30:45.000Z', 'America/Sao_Paulo');
  assert.equal(stamp.captureDate, '2026-12-26');
  assert.equal(stamp.captureTime, '12:30:45');
  assert.equal(stamp.timezone, 'America/Sao_Paulo');

  const filename = CaptureModel.buildSnapshotFilename({
    symbol: 'AMZO34',
    role: 'asset',
    timeframeCode: '1D',
    compactStamp: stamp.compactStamp
  });
  assert.equal(filename, 'AMZO34_entrada_asset_1D_2026-12-26_123045.png');

  // Reamostragem semanal
  const daily = [
    { time: '2026-12-21', open: 10, high: 12, low: 9, close: 11, volume: 100 },
    { time: '2026-12-22', open: 11, high: 14, low: 10.5, close: 13, volume: 200 },
    { time: '2026-12-28', open: 13, high: 15, low: 12, close: 14.5, volume: 150 }
  ];
  const weekly = CaptureModel.resampleCandlesForTimeframe(daily, '1W');
  assert.equal(weekly.length, 2);
  assert.equal(weekly[0].open, 10);
  assert.equal(weekly[0].high, 14);
  assert.equal(weekly[0].low, 9);
  assert.equal(weekly[0].close, 13);
  assert.equal(weekly[0].volume, 300);

  // Imutabilidade rigorosa no merge de snapshots
  const idAsset1 = '11111111-1111-4111-8111-111111111111';
  const idBench1 = '22222222-2222-4222-8222-222222222222';
  const idAssetLater = '33333333-3333-4333-8333-333333333333';
  const idManual = '44444444-4444-4444-8444-444444444444';

  const initial = CaptureModel.mergeImmutableSnapshots([], [
    { attachmentId: idAsset1, role: 'asset', origin: 'auto_chart_capture', symbol: 'AMZO34', companyName: 'Amazon', timeframe: 'Diário' },
    { attachmentId: idBench1, role: 'benchmark', origin: 'auto_chart_capture', symbol: 'BDRX', benchmarkName: 'BDRX', timeframe: 'Diário' }
  ], { tradeId: 'trade-1' });
  assert.equal(initial.length, 2);
  assert.equal(initial[0].displayTitle, 'AMAZON — AMZO34');
  assert.equal(initial[1].displayTitle, 'BENCHMARK — BDRX');

  // Nova tentativa automática NÃO pode sobrescrever a foto histórica da entrada
  const afterRetryAuto = CaptureModel.mergeImmutableSnapshots(initial, [
    { attachmentId: idAssetLater, role: 'asset', origin: 'auto_chart_capture', symbol: 'AMZO34' }
  ], { tradeId: 'trade-1' });
  assert.equal(afterRetryAuto.length, 2);
  assert.equal(afterRetryAuto[0].attachmentId, idAsset1);

  // Anexo manual complementar preserva as duas automáticas e é marcado como manual
  const withManual = CaptureModel.mergeImmutableSnapshots(initial, [
    { attachmentId: idManual, role: 'manual', origin: 'manual_upload', symbol: 'AMZO34' }
  ], { tradeId: 'trade-1' });
  assert.equal(withManual.length, 3);
  assert.equal(withManual[2].origin, 'manual_upload');

  // Substituição explícita manual substitui somente quando solicitada explicitamente
  const replaced = CaptureModel.mergeImmutableSnapshots(initial, [
    { attachmentId: idManual, role: 'asset', origin: 'manual_upload', symbol: 'AMZO34', replacesAutoRole: 'asset' }
  ], { tradeId: 'trade-1', allowExplicitManualReplace: true });
  assert.equal(replaced.length, 2);
  assert.equal(replaced[0].attachmentId, idManual);
  assert.equal(replaced[0].origin, 'manual_upload');
});

test('Integração ponta a ponta: Novo Trade, Backend (trades.js + server.js) e Trade Analysis Workspace', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const tradesJs = fs.readFileSync(path.join(ROOT, 'backend/src/trades.js'), 'utf8');
  const serverJs = fs.readFileSync(path.join(ROOT, 'backend/src/server.js'), 'utf8');
  const anatomyJs = fs.readFileSync(path.join(ROOT, 'frontend/trade-anatomy.js'), 'utf8');
  const captureJs = fs.readFileSync(path.join(ROOT, 'frontend/trade-visual-capture.js'), 'utf8');

  // Carregamento ordenado no index.html e fluxo tolerante a falhas em saveTradePlan
  assert.ok(indexHtml.includes('frontend/trade-benchmark-config.js'), 'index.html deve carregar trade-benchmark-config.js');
  assert.ok(indexHtml.includes('frontend/trade-visual-capture-model.js'), 'index.html deve carregar trade-visual-capture-model.js');
  assert.ok(indexHtml.includes('frontend/trade-visual-capture.js'), 'index.html deve carregar trade-visual-capture.js');
  assert.ok(indexHtml.includes('TradeVisualCapture?.ensureEntryCapturesReady'), 'saveTradePlan deve preparar capturas sem bloquear');
  assert.ok(indexHtml.includes('TradeVisualCapture.persistForTrade'), 'saveTradePlan deve persistir fotos confirmadas');
  assert.ok(indexHtml.includes('visualSnapshots:Array.isArray(metadata.visualSnapshots)'), 'positionFromDatabase deve preservar visualSnapshots');

  // Backend: persistência isolada por tenant e imutável
  assert.ok(tradesJs.includes('async function attachVisualSnapshots('), 'trades.js deve implementar attachVisualSnapshots');
  assert.ok(tradesJs.includes('delete metadata.visualSnapshots;'), 'duplicateTrade não deve copiar fotografias históricas da operação antiga');
  assert.ok(serverJs.includes('/visual-snapshots$/'), 'server.js deve expor POST /api/trades/:id/visual-snapshots');

  // Captura nativa via LightweightCharts.takeScreenshot sem gerar gráficos fictícios
  assert.ok(captureJs.includes('takeScreenshot()'), 'Motor de captura deve usar exportação nativa do LightweightCharts');
  assert.ok(captureJs.includes('healthyTrendApi.request(apiPath'), 'Captura deve usar o cliente oficial window.healthyTrendApi.request para /api/market-data/ticker-chart');
  assert.ok(captureJs.includes('tradeScreenshotInput'), 'Upload manual deve continuar preservado no DOM');
  assert.ok(captureJs.includes('Benchmark não configurado'), 'Estado de benchmark não configurado deve estar implementado');

  // Trade Analysis Workspace: leitura de visualSnapshots e exibição lado a lado automática
  assert.ok(anatomyJs.includes('meta.visualSnapshots'), 'Trade Analysis Workspace deve ler metadata.visualSnapshots');
  assert.ok(anatomyJs.includes('hasAssetAndBenchPair'), 'Trade Analysis Workspace deve abrir Ativo + Benchmark lado a lado automaticamente');
  assert.ok(anatomyJs.includes('data-ta-expand-photo'), 'Trade Analysis Workspace deve permitir ampliar qualquer uma das duas imagens com zoom');
});
