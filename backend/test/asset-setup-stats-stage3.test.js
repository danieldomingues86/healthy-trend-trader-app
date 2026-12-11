'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const Model = require('../../frontend/asset-setup-stats-model');
const Store = require('../src/asset-setup-stats-store');
const Service = require('../src/asset-setup-stats');

test('Stage 3: API de leitura retorna dados persistidos com baixa latência, paginação e separação de regimes (sem backtest)', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'htt-stats-s3-'));
  const storePath = path.join(tmpDir, 'stats.json');

  try {
    const seed = [];
    for (let i = 1; i <= 35; i += 1) {
      const sym = `ATK${String(i).padStart(2, '0')}3`;
      seed.push({
        symbol: sym,
        market: 'IBOV',
        setupKey: '123_COMPRA',
        setupLabel: '1-2-3 de Compra',
        marketRegime: 'POSITIVE',
        status: i <= 30 ? 'CALCULATED' : 'INSUFFICIENT_SAMPLE',
        totalTrades: i <= 30 ? 20 + i : 3,
        winningTrades: i <= 30 ? 14 + Math.floor(i / 2) : 2,
        losingTrades: i <= 30 ? 6 + Math.ceil(i / 2) : 1,
        winRate: i <= 30 ? Number((0.40 + i * 0.01).toFixed(4)) : 0.99,
        avgWinR: 1.8,
        avgLossR: 1.0,
        expectancyR: Number((0.2 + i * 0.02).toFixed(4)),
        profitFactor: 2.1,
        periodStart: '2024-01-02',
        periodEnd: '2026-12-02',
        lastCandleDate: '2026-12-02',
        barsAnalyzed: 720,
        calculatedAt: '2026-12-03T18:00:00.000Z'
      });
      seed.push({
        symbol: sym,
        market: 'IBOV',
        setupKey: '123_COMPRA',
        setupLabel: '1-2-3 de Compra',
        marketRegime: 'ALL',
        status: 'CALCULATED',
        totalTrades: 45,
        winningTrades: 26,
        losingTrades: 19,
        winRate: 0.5778,
        avgWinR: 1.6,
        avgLossR: 1.0,
        expectancyR: 0.5,
        profitFactor: 1.75,
        periodStart: '2024-01-02',
        periodEnd: '2026-12-02',
        lastCandleDate: '2026-12-02',
        barsAnalyzed: 720,
        calculatedAt: '2026-12-03T18:00:00.000Z'
      });
    }
    await Store.upsertBatch(seed, { storePath });

    // 1. Consulta paginada rápida (< 50ms) apenas para POSITIVE:
    //    - Aplica amostra mínima obrigatória (>= 15) eliminando os 5 registros com 3 trades (mesmo com winRate 99% e minTrades: 0)
    //    - Ordenação padrão por Taxa de Acerto decrescente (WIN_RATE_DESC)
    const t0 = performance.now();
    const page1 = await Service.listStatistics({ marketRegime: 'POSITIVE', minTrades: 0, page: 1, pageSize: 10 }, { storePath });
    const elapsedMs = performance.now() - t0;

    assert.equal(page1.total, 30);
    assert.equal(page1.minTradesEnforced, 15);
    assert.equal(page1.items.length, 10);
    assert.equal(page1.totalPages, 3);
    assert.ok(page1.items.every((r) => r.marketRegime === 'POSITIVE' && r.totalTrades >= 15));
    assert.equal(page1.items[0].symbol, 'ATK303'); // maior winRate entre elegíveis (0.70)
    assert.ok(page1.items[0].winRate >= page1.items[1].winRate);
    assert.ok(elapsedMs < 150, `Consulta persistida deveria ser instantânea, levou ${elapsedMs.toFixed(1)}ms`);

    // 2. Filtro adicional >= 30 operações restringe para alta confiança
    const highConfOnly = await Service.listStatistics({ marketRegime: 'POSITIVE', minTrades: 30, pageSize: 50 }, { storePath });
    assert.ok(highConfOnly.items.every((r) => r.totalTrades >= 30));

    // 3. Detalhe por ativo traz POSITIVE e ALL lado a lado
    const detail = await Service.getAssetStatisticsDetail('ATK013', { storePath });
    assert.equal(detail.hasData, true);
    const s123 = detail.setups.find((s) => s.setupKey === '123_COMPRA');
    assert.ok(s123 && s123.positive && s123.all);
    assert.equal(s123.positive.marketRegime, 'POSITIVE');
    assert.equal(s123.all.marketRegime, 'ALL');

    // 4. Ativo sem histórico retorna hasData=false sem inventar taxa de acerto
    const missing = await Service.getAssetStatisticsDetail('INEX3', { storePath });
    assert.equal(missing.hasData, false);
  } finally {
    Store.invalidateLocalCache(storePath);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Stage 3: rotas HTTP e navegação da tela Estatísticas dos Ativos estão integradas', () => {
  const serverSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'server.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  const navModelSrc = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'navigation-system-model.js'), 'utf8');

  assert.match(serverSrc, /\/api\/asset-setup-stats/);
  assert.match(serverSrc, /\/api\/asset-setup-stats\/asset/);
  assert.match(serverSrc, /\/api\/asset-setup-stats\/trades/);
  assert.match(serverSrc, /\/api\/asset-setup-stats\/refresh/);
  assert.match(htmlSrc, /id="assetstats"/);
  assert.match(htmlSrc, /frontend\/asset-setup-stats\.js/);
  assert.match(htmlSrc, /frontend\/asset-setup-stats\.css/);
  assert.match(navModelSrc, /id: 'assetstats'/);
});

test('Stage 3: getAssetSetupTrades retorna todos os trades computados para o ativo, setup e regime selecionados', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ast-trades-'));
  const storePath = path.join(tmpDir, 'stats.json');
  const candles = [];
  const start = new Date('2025-01-02T00:00:00Z');
  for (let i = 0; i < 60; i += 1) {
    const d = new Date(start.getTime() + i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const base = 20 + i * 0.15;
    if (i === 28) {
      // Candle mãe (inside bar na barra 29)
      candles.push({ time: iso, open: base, high: base + 2, low: base - 1, close: base + 1.5, trades: 1200 });
    } else if (i === 29) {
      candles.push({ time: iso, open: base + 0.3, high: base + 1.5, low: base - 0.5, close: base + 1.0, trades: 1200 });
    } else if (i === 30) {
      // Rompe a máxima da inside bar (base+1.5) e depois cai abaixo do stop (base-1) no pregão seguinte
      candles.push({ time: iso, open: base + 1.0, high: base + 2.2, low: base + 0.8, close: base + 1.8, trades: 1200 });
    } else if (i === 31) {
      candles.push({ time: iso, open: base + 1.0, high: base + 1.1, low: base - 2.0, close: base - 1.5, trades: 1200 });
    } else {
      candles.push({ time: iso, open: base, high: base + 1.2, low: base - 0.8, close: base + 0.6, trades: 1200 });
    }
  }
  const historyMap = new Map([['TEST3', candles]]);
  const benchmarkRegimeMap = { IBOV: new Map(candles.map((c) => [c.time, 'POSITIVE'])) };

  try {
    const res = await Service.getAssetSetupTrades('TEST3', 'INSIDE_BAR', 'POSITIVE', {
      storePath,
      historyMap,
      benchmarkRegimeMap
    });
    assert.equal(res.symbol, 'TEST3');
    assert.equal(res.setupKey, 'INSIDE_BAR');
    assert.equal(res.marketRegime, 'POSITIVE');
    assert.ok(Array.isArray(res.trades));
    assert.ok(res.trades.length >= 1, 'Deve retornar ao menos 1 trade computado para INSIDE_BAR');
    assert.ok(res.trades[0].signalDate && res.trades[0].entryDate && res.trades[0].exitDate);
    assert.ok(Number.isFinite(res.trades[0].entryPrice) && Number.isFinite(res.trades[0].exitPrice));
    assert.ok(Number.isFinite(res.trades[0].resultR));
  } finally {
    Store.invalidateLocalCache(storePath);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
