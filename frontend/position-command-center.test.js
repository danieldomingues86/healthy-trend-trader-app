const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const backendTickerChart = require('../backend/src/ticker-chart.js');

test('Position Command Center: assets registrados no index.html na ordem correta após scale-in.js', () => {
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const scaleInIdx = indexHtml.indexOf('frontend/scale-in.js');
  const cssIdx = indexHtml.indexOf('frontend/position-command-center.css');
  const jsIdx = indexHtml.indexOf('frontend/position-command-center.js');

  assert.ok(scaleInIdx > 0, 'scale-in.js deve estar presente');
  assert.ok(cssIdx > scaleInIdx, 'position-command-center.css deve carregar após scale-in.js');
  assert.ok(jsIdx > cssIdx, 'position-command-center.js deve carregar após position-command-center.css');
});

test('Position Command Center: carrega candles reais de AMZO34 com SMA 7 e SMA 200 e abre #charts sem tela em branco', async () => {
  require('./position-command-center.js');
  const pcc = globalThis.PositionCommandCenter;
  assert.ok(pcc, 'PositionCommandCenter deve estar exposto');

  // 1. Testa extração real de AMZO34 a partir do provedor/cache oficial
  const amzoData = await backendTickerChart.getTickerChartData('AMZO34');
  assert.ok(Array.isArray(amzoData.ohlc) && amzoData.ohlc.length > 200, 'Backend deve retornar ohlc real de AMZO34');

  const extracted = pcc.extractCandlesAndSmas(amzoData);
  assert.equal(extracted.length, amzoData.ohlc.length, 'Todos os candles válidos de data.ohlc devem ser extraídos');
  const last = extracted[extracted.length - 1];
  assert.ok(Number.isFinite(last.close) && last.close > 0, 'Último candle deve possuir fechamento real');
  assert.ok(Number.isFinite(last.sma7) && last.sma7 > 0, 'Último candle deve possuir SMA 7 calculada');
  assert.ok(Number.isFinite(last.sma200) && last.sma200 > 0, 'Último candle deve possuir SMA 200 calculada');

  // 2. Testa metadados enriquecidos (nome da empresa e setor)
  const meta = pcc.resolveInstrumentMeta({ asset: 'AMZO34', market: 'BDR' }, amzoData.tickerInfo);
  assert.equal(meta.symbol, 'AMZO34');
  assert.ok(meta.name.includes('Amazon') || meta.name.includes('AMZO34'));
  assert.ok(meta.name.includes('(BDR)'));

  // 3. Testa navegação "Abrir gráfico completo" -> deve apontar para page id "charts" (nunca "tickerchart")
  let navigatedPage = null;
  let navigatedExtra = null;
  let loadedTicker = null;
  globalThis.go = (pageId, extra) => { navigatedPage = pageId; navigatedExtra = extra; };
  globalThis.TickerChart = { loadTicker: (sym) => { loadedTicker = sym; } };

  pcc.openFullTickerChart('amzo34');
  assert.equal(navigatedPage, 'charts', 'Deve navegar para a seção existente #charts');
  assert.equal(navigatedExtra, 'AMZO34');
  assert.equal(loadedTicker, 'AMZO34');
});

test('Position Command Center: contém todas as seções obrigatórias e preserva fluxos existentes', () => {
  const js = fs.readFileSync(path.join(__dirname, 'position-command-center.js'), 'utf8');

  assert.ok(js.includes('pcc-identity-bar'), 'Deve renderizar barra de identidade da operação');
  assert.ok(js.includes('Resultado Atual') && js.includes('Preço Atual') && js.includes('Preço de Entrada') && js.includes('Var. desde a Entrada'));
  assert.ok(js.includes('← Todas as posições'), 'Deve preservar botão de retorno à lista de posições');
  assert.ok(js.includes('Gráfico do Ativo (Diário)') && js.includes('SMA 7') && js.includes('SMA 200'));
  assert.ok(!js.includes("go('tickerchart')"), 'NUNCA deve chamar id inexistente tickerchart');
  assert.ok(js.includes('Performance e Risco') && js.includes('Ongoing Risk') && js.includes('Trading Rubric'));
  assert.ok(js.includes('Gestão Estratégica da Posição') && js.includes('Sell Into Strength') && js.includes('Free Roll') && js.includes('Runner'));
  assert.ok(js.includes('id="pm-dialog"'), 'Deve preservar modal #pm-dialog do Sell Into Strength');
  assert.ok(js.includes('Histórico da Operação') && js.includes('Próxima Ação'));
  assert.ok(js.includes("showOperationForm('${esc(p.id)}','update')"));
  assert.ok(js.includes("showOperationForm('${esc(p.id)}','peeloff')"));
  assert.ok(js.includes("showOperationForm('${esc(p.id)}','close')"));
  assert.ok(js.includes('id="operationForm"'));
  assert.ok(js.includes("if (p.isPending || p.status === 'pending') return;"));
});
