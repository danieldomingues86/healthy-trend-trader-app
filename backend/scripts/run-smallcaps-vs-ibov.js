'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { runComparison, toComparisonCsv } = require('../src/smallcaps-vs-ibov-model');

const OUT_DIR = path.join(__dirname, '..', '..', 'output');
fs.mkdirSync(OUT_DIR, { recursive: true });

const result = runComparison();
const jsonPath = path.join(OUT_DIR, 'smallcaps-vs-ibov-report.json');
const csvPath = path.join(OUT_DIR, 'smallcaps-vs-ibov-summary.csv');
const htmlPath = path.join(OUT_DIR, 'smallcaps-vs-ibov-simulator.html');

fs.writeFileSync(jsonPath, JSON.stringify(result, null, 2), 'utf8');
fs.writeFileSync(csvPath, toComparisonCsv(result), 'utf8');

function buildHtml(data) {
  const embedded = JSON.stringify({
    params: data.params,
    dataSummary: data.dataSummary,
    universes: {
      smallCaps: { label: data.universes.smallCaps.label, stats: data.universes.smallCaps.stats, equityCurve: data.universes.smallCaps.equityCurve },
      ibovLiquid: { label: data.universes.ibovLiquid.label, stats: data.universes.ibovLiquid.stats, equityCurve: data.universes.ibovLiquid.equityCurve },
      ibovBenchmark: { label: data.universes.ibovBenchmark.label, stats: data.universes.ibovBenchmark.stats, equityCurve: data.universes.ibovBenchmark.equityCurve },
      smllBenchmark: { label: data.universes.smllBenchmark.label, stats: data.universes.smllBenchmark.stats, equityCurve: data.universes.smllBenchmark.equityCurve }
    },
    sensitivity: data.sensitivity,
    validation: data.validation,
    assumptions: data.assumptions
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Simulador Comparativo — Small Caps × Ibovespa Líquido</title>
<style>
  :root{--bg:#f6f4ef;--card:#ffffff;--ink:#1b1915;--muted:#6d6557;--line:#e3dccb;--sc:#b8821c;--ib:#1565c0;--bv:#4b5563;--sm:#0f766e;--bad:#c62828;--ok:#15803d}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 Inter,system-ui,sans-serif;padding:20px}
  .wrap{max-width:1520px;margin:0 auto;display:grid;gap:16px}
  .card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 20px;box-shadow:0 6px 18px rgba(80,60,20,.05)}
  h1{margin:0;font:800 24px/1.15 Inter,sans-serif}
  h2{margin:0 0 10px;font:750 16px/1.2 Inter,sans-serif}
  .sub{margin:4px 0 0;color:var(--muted);font-size:13px}
  .controls{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:12px}
  .controls label{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--ink)}
  .btn{border:1px solid var(--line);background:#faf8f3;color:var(--ink);padding:7px 13px;border-radius:999px;font:650 12px/1 Inter,sans-serif;cursor:pointer}
  .btn.primary{background:var(--sc);border-color:var(--sc);color:#fff}
  table{width:100%;border-collapse:collapse;font-size:12.5px}
  th,td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
  th:first-child,td:first-child{text-align:left}
  th{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);background:#faf8f3}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
  .legend{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:8px;font-size:12px}
  .dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}
  svg{width:100%;height:auto;display:block}
  .pill{display:inline-block;padding:3px 9px;border-radius:999px;font:700 11px/1 Inter,sans-serif}
  .pos{color:var(--ok);font-weight:700}.neg{color:var(--bad);font-weight:700}
  ul.notes{margin:6px 0 0;padding-left:18px;color:var(--muted);font-size:12.5px;display:grid;gap:4px}
  .scroll{overflow-x:auto}
  @media(max-width:980px){.grid2{grid-template-columns:1fr}}
</style>
</head>
<body>
<div class="wrap">
  <header class="card">
    <h1>Comparador de Estratégia: Small Caps × Ibovespa Líquido</h1>
    <p class="sub" id="subtitle"></p>
    <div class="controls">
      <label><input type="checkbox" id="showSC" checked /> Small Caps</label>
      <label><input type="checkbox" id="showIB" checked /> Ibovespa Líquido</label>
      <label><input type="checkbox" id="showBV" checked /> Benchmark IBOV</label>
      <label><input type="checkbox" id="showSM" checked /> Benchmark SMLL</label>
      <label>Capital inicial (R$): <input id="capInput" type="number" step="10000" min="10000" style="width:110px;padding:5px 8px;border:1px solid var(--line);border-radius:8px" /></label>
      <button class="btn primary" id="exportCsv">Exportar CSV</button>
      <button class="btn" id="exportJson">Exportar JSON</button>
    </div>
  </header>

  <section class="card">
    <h2>Curvas de Patrimônio Lado a Lado</h2>
    <div class="legend">
      <span><i class="dot" style="background:var(--sc)"></i>Small Caps</span>
      <span><i class="dot" style="background:var(--ib)"></i>Ibovespa Líquido</span>
      <span><i class="dot" style="background:var(--bv)"></i>Benchmark IBOV</span>
      <span><i class="dot" style="background:var(--sm)"></i>Benchmark SMLL</span>
    </div>
    <svg id="equityChart" viewBox="0 0 1100 320"></svg>
  </section>

  <section class="card">
    <h2>Drawdowns (%)</h2>
    <svg id="ddChart" viewBox="0 0 1100 210"></svg>
  </section>

  <section class="card scroll">
    <h2>Comparação Completa de Métricas</h2>
    <table id="metricsTable"></table>
  </section>

  <div class="grid2">
    <section class="card scroll">
      <h2>Validação Fora da Amostra (In-Sample × Out-of-Sample)</h2>
      <p class="sub" id="splitNote"></p>
      <table id="oosTable"></table>
    </section>
    <section class="card">
      <h2>Teste Estatístico do Spread Mensal</h2>
      <p id="ttestText"></p>
      <h2 style="margin-top:16px">Performance por Grade (A, B e C)</h2>
      <table id="gradeTable"></table>
    </section>
  </div>

  <div class="grid2">
    <section class="card scroll">
      <h2>Top Ativos — Small Caps</h2>
      <table id="scAssets"></table>
    </section>
    <section class="card scroll">
      <h2>Top Ativos — Ibovespa Líquido</h2>
      <table id="ibAssets"></table>
    </section>
  </div>

  <section class="card">
    <h2>Premissas Metodológicas e Limitações</h2>
    <ul class="notes" id="assumptions"></ul>
  </section>
</div>
<script>
const DATA = ${embedded};
const fmtPct = v => (Number(v) >= 0 ? '+' : '') + Number(v).toFixed(2) + '%';
const fmtNum = (v, d = 2) => Number(v).toFixed(d);
const fmtBRL = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
document.getElementById('subtitle').textContent =
  'Janela: ' + DATA.dataSummary.simStartDate + ' até ' + DATA.dataSummary.simEndDate +
  ' (' + DATA.dataSummary.tradingDays + ' pregões) · Ações B3 analisadas: ' + DATA.dataSummary.totalStocksLoaded +
  ' · Estratégia única: SMA 7 + SMA 200 + Estocástico Lento (8, 3, 3) · Grades A, B e C.';

const capInput = document.getElementById('capInput');
capInput.value = DATA.params.initialCapital;

function renderChart(svgId, seriesList, ySuffix = '', isDd = false) {
  const svg = document.getElementById(svgId);
  const W = 1100, H = isDd ? 210 : 320, padL = 74, padR = 18, padT = 16, padB = 30;
  const active = seriesList.filter(s => s.visible && s.points.length > 1);
  if (!active.length) { svg.innerHTML = ''; return; }
  const allVals = active.flatMap(s => s.points.map(p => p.y));
  let minY = Math.min(...allVals), maxY = Math.max(...allVals);
  if (isDd) { maxY = 0; minY = Math.min(minY, -1); }
  const span = Math.max(maxY - minY, 1e-6);
  const maxLen = Math.max(...active.map(s => s.points.length));
  const sx = i => padL + (i / Math.max(1, maxLen - 1)) * (W - padL - padR);
  const sy = v => padT + ((maxY - v) / span) * (H - padT - padB);
  let html = '';
  for (let g = 0; g <= 4; g++) {
    const val = maxY - (span * g / 4);
    const y = sy(val);
    html += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="#e8e1d2" stroke-width="1"/>';
    const lbl = isDd ? val.toFixed(1) + '%' : fmtBRL(val);
    html += '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#6d6557">' + lbl + '</text>';
  }
  const refPts = active[0].points;
  for (const idx of [0, Math.floor(refPts.length / 2), refPts.length - 1]) {
    html += '<text x="' + sx(idx) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="#6d6557">' + refPts[idx].x + '</text>';
  }
  for (const s of active) {
    const d = s.points.map((p, i) => (i === 0 ? 'M' : 'L') + sx(i).toFixed(1) + ' ' + sy(p.y).toFixed(1)).join(' ');
    html += '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="2.2" />';
  }
  svg.innerHTML = html;
}

function renderAll() {
  const scale = Math.max(0.01, (Number(capInput.value) || DATA.params.initialCapital) / DATA.params.initialCapital);
  renderChart('equityChart', [
    { visible: showSC.checked, color: '#b8821c', points: DATA.universes.smallCaps.equityCurve.map(p => ({ x: p.date, y: p.equity * scale })) },
    { visible: showIB.checked, color: '#1565c0', points: DATA.universes.ibovLiquid.equityCurve.map(p => ({ x: p.date, y: p.equity * scale })) },
    { visible: showBV.checked, color: '#4b5563', points: DATA.universes.ibovBenchmark.equityCurve.map(p => ({ x: p.date, y: p.equity * scale })) },
    { visible: showSM.checked, color: '#0f766e', points: DATA.universes.smllBenchmark.equityCurve.map(p => ({ x: p.date, y: p.equity * scale })) }
  ], '', false);
  renderChart('ddChart', [
    { visible: showSC.checked, color: '#b8821c', points: DATA.universes.smallCaps.stats.drawdownSeries.map(p => ({ x: p.date, y: p.drawdownPct })) },
    { visible: showIB.checked, color: '#1565c0', points: DATA.universes.ibovLiquid.stats.drawdownSeries.map(p => ({ x: p.date, y: p.drawdownPct })) },
    { visible: showBV.checked, color: '#4b5563', points: DATA.universes.ibovBenchmark.stats.drawdownSeries.map(p => ({ x: p.date, y: p.drawdownPct })) },
    { visible: showSM.checked, color: '#0f766e', points: DATA.universes.smllBenchmark.stats.drawdownSeries.map(p => ({ x: p.date, y: p.drawdownPct })) }
  ], '%', true);
}

['showSC', 'showIB', 'showBV', 'showSM', 'capInput'].forEach(id => document.getElementById(id).addEventListener('input', renderAll));
renderAll();

const rows = [
  ['Small Caps (custo ajustado)', DATA.universes.smallCaps.stats],
  ['Small Caps (custo igualado)', DATA.sensitivity.smallCapsEqualCostStats],
  ['Ibovespa Líquido (Top ' + DATA.params.ibovLiquidTopN + ')', DATA.universes.ibovLiquid.stats],
  ['Benchmark IBOV (passivo)', DATA.universes.ibovBenchmark.stats],
  ['Benchmark SMLL (passivo)', DATA.universes.smllBenchmark.stats]
];
document.getElementById('metricsTable').innerHTML =
  '<thead><tr><th>Universo</th><th>Retorno</th><th>CAGR</th><th>Volatilidade</th><th>Max DD</th><th>Recup. (d)</th><th>Sharpe (0)</th><th>Sharpe (CDI)</th><th>Sortino</th><th>Trades</th><th>Acerto</th><th>Payoff</th><th>Exp. (R)</th><th>PF</th><th>Expos.</th><th>Arrasto Custos</th></tr></thead><tbody>' +
  rows.map(([lbl, s]) => '<tr><td><strong>' + lbl + '</strong></td><td class="' + (s.totalReturnPct >= 0 ? 'pos' : 'neg') + '">' + fmtPct(s.totalReturnPct) + '</td><td>' + fmtPct(s.cagrPct) + '</td><td>' + fmtNum(s.volatilityPct) + '%</td><td class="neg">' + fmtNum(s.maxDrawdownPct) + '%</td><td>' + s.maxRecoveryDays + '</td><td>' + fmtNum(s.sharpe0) + '</td><td>' + fmtNum(s.sharpeRf) + '</td><td>' + fmtNum(s.sortino0) + '</td><td>' + s.tradesCount + '</td><td>' + fmtNum(s.winRatePct, 1) + '%</td><td>' + fmtNum(s.payoff) + '</td><td>' + fmtNum(s.expectancyR) + 'R</td><td>' + fmtNum(s.profitFactor) + '</td><td>' + fmtNum(s.exposurePct, 1) + '%</td><td>' + fmtNum(s.costDragPctOfCapital) + '%</td></tr>').join('') +
  '</tbody>';

document.getElementById('splitNote').textContent = 'Corte em ' + DATA.validation.splitDate + ' (60% In-Sample / 40% Out-of-Sample).';
const oosRows = [
  ['IS — Small Caps', DATA.validation.inSample.smallCapsStats],
  ['IS — Ibovespa Líquido', DATA.validation.inSample.ibovLiquidStats],
  ['OOS — Small Caps', DATA.validation.outOfSample.smallCapsStats],
  ['OOS — Ibovespa Líquido', DATA.validation.outOfSample.ibovLiquidStats]
];
document.getElementById('oosTable').innerHTML =
  '<thead><tr><th>Janela</th><th>Retorno</th><th>Max DD</th><th>Sharpe (0)</th><th>Trades</th><th>Acerto</th><th>Exp. (R)</th></tr></thead><tbody>' +
  oosRows.map(([lbl, s]) => '<tr><td><strong>' + lbl + '</strong></td><td class="' + (s.totalReturnPct >= 0 ? 'pos' : 'neg') + '">' + fmtPct(s.totalReturnPct) + '</td><td class="neg">' + fmtNum(s.maxDrawdownPct) + '%</td><td>' + fmtNum(s.sharpe0) + '</td><td>' + s.tradesCount + '</td><td>' + fmtNum(s.winRatePct, 1) + '%</td><td>' + fmtNum(s.expectancyR) + 'R</td></tr>').join('') +
  '</tbody>';

const tt = DATA.validation.monthlySpreadTest;
document.getElementById('ttestText').innerHTML =
  'Média do spread mensal (Small Caps − Ibov Líquido): <strong>' + fmtPct(tt.meanDiffPct) + '</strong> · Desvio: ' + fmtNum(tt.stdDiffPct) + '% · t-stat: <strong>' + fmtNum(tt.tStat) + '</strong> (n=' + tt.n + ' meses).<br><span class="sub">' + tt.note + '</span>';

document.getElementById('gradeTable').innerHTML =
  '<thead><tr><th>Grade</th><th>SC Trades</th><th>SC Acerto</th><th>SC Exp (R)</th><th>IB Trades</th><th>IB Acerto</th><th>IB Exp (R)</th></tr></thead><tbody>' +
  ['A', 'B', 'C'].map(g => {
    const a = DATA.universes.smallCaps.stats.byGrade[g], b = DATA.universes.ibovLiquid.stats.byGrade[g];
    return '<tr><td><strong>Grade ' + g + '</strong></td><td>' + a.count + '</td><td>' + fmtNum(a.winRatePct, 1) + '%</td><td>' + fmtNum(a.avgR) + 'R</td><td>' + b.count + '</td><td>' + fmtNum(b.winRatePct, 1) + '%</td><td>' + fmtNum(b.avgR) + 'R</td></tr>';
  }).join('') + '</tbody>';

function fillAssets(id, list) {
  document.getElementById(id).innerHTML =
    '<thead><tr><th>Ativo</th><th>Trades</th><th>Acerto</th><th>PnL Líq.</th><th>Total R</th><th>Custos</th></tr></thead><tbody>' +
    list.slice(0, 12).map(a => '<tr><td><strong>' + a.ticker + '</strong></td><td>' + a.trades + '</td><td>' + fmtNum(a.winRatePct, 1) + '%</td><td class="' + (a.netPnl >= 0 ? 'pos' : 'neg') + '">' + fmtBRL(a.netPnl) + '</td><td>' + fmtNum(a.totalR) + 'R</td><td>' + fmtBRL(a.totalCosts) + '</td></tr>').join('') +
    '</tbody>';
}
fillAssets('scAssets', DATA.universes.smallCaps.stats.byAsset);
fillAssets('ibAssets', DATA.universes.ibovLiquid.stats.byAsset);
document.getElementById('assumptions').innerHTML = DATA.assumptions.map(t => '<li>' + t + '</li>').join('');

document.getElementById('exportJson').onclick = () => {
  const blob = new Blob([JSON.stringify(DATA, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'smallcaps-vs-ibov.json'; a.click();
};
document.getElementById('exportCsv').onclick = () => {
  const header = 'Universo,Retorno_%,CAGR_%,Vol_%,MaxDD_%,Sharpe_0,Sharpe_Rf,Sortino,Trades,Acerto_%,Payoff,Exp_R,PF,Custos_%';
  const lines = rows.map(([l, s]) => [l, s.totalReturnPct.toFixed(2), s.cagrPct.toFixed(2), s.volatilityPct.toFixed(2), s.maxDrawdownPct.toFixed(2), s.sharpe0.toFixed(2), s.sharpeRf.toFixed(2), s.sortino0.toFixed(2), s.tradesCount, s.winRatePct.toFixed(2), s.payoff.toFixed(2), s.expectancyR.toFixed(2), s.profitFactor.toFixed(2), s.costDragPctOfCapital.toFixed(2)].join(','));
  const blob = new Blob([[header, ...lines].join('\\n')], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'smallcaps-vs-ibov.csv'; a.click();
};
</script>
</body>
</html>`;
}

fs.writeFileSync(htmlPath, buildHtml(result), 'utf8');

console.log('=== RESUMO EXECUTIVO ===');
console.log(JSON.stringify({
  dataSummary: result.dataSummary,
  smallCaps: {
    returnPct: result.universes.smallCaps.stats.totalReturnPct,
    cagrPct: result.universes.smallCaps.stats.cagrPct,
    volPct: result.universes.smallCaps.stats.volatilityPct,
    maxDdPct: result.universes.smallCaps.stats.maxDrawdownPct,
    maxRecoveryDays: result.universes.smallCaps.stats.maxRecoveryDays,
    sharpe0: result.universes.smallCaps.stats.sharpe0,
    sharpeRf: result.universes.smallCaps.stats.sharpeRf,
    sortino0: result.universes.smallCaps.stats.sortino0,
    calmar: result.universes.smallCaps.stats.calmar,
    tradesCount: result.universes.smallCaps.stats.tradesCount,
    winRatePct: result.universes.smallCaps.stats.winRatePct,
    payoff: result.universes.smallCaps.stats.payoff,
    expectancyR: result.universes.smallCaps.stats.expectancyR,
    profitFactor: result.universes.smallCaps.stats.profitFactor,
    avgHoldingDays: result.universes.smallCaps.stats.avgHoldingDays,
    exposurePct: result.universes.smallCaps.stats.exposurePct,
    annualTurnover: result.universes.smallCaps.stats.annualTurnover,
    totalFees: result.universes.smallCaps.stats.totalFees,
    totalSlippage: result.universes.smallCaps.stats.totalSlippage,
    costDragPct: result.universes.smallCaps.stats.costDragPctOfCapital,
    avgParticipationPct: result.universes.smallCaps.stats.avgParticipationPct,
    maxParticipationPct: result.universes.smallCaps.stats.maxParticipationPct,
    anomaliesSkipped: result.universes.smallCaps.stats.anomaliesSkipped,
    byGrade: result.universes.smallCaps.stats.byGrade
  },
  smallCapsEqualCost: {
    returnPct: result.sensitivity.smallCapsEqualCostStats.totalReturnPct,
    cagrPct: result.sensitivity.smallCapsEqualCostStats.cagrPct,
    sharpe0: result.sensitivity.smallCapsEqualCostStats.sharpe0,
    costDragPct: result.sensitivity.smallCapsEqualCostStats.costDragPctOfCapital
  },
  ibovLiquid: {
    returnPct: result.universes.ibovLiquid.stats.totalReturnPct,
    cagrPct: result.universes.ibovLiquid.stats.cagrPct,
    volPct: result.universes.ibovLiquid.stats.volatilityPct,
    maxDdPct: result.universes.ibovLiquid.stats.maxDrawdownPct,
    maxRecoveryDays: result.universes.ibovLiquid.stats.maxRecoveryDays,
    sharpe0: result.universes.ibovLiquid.stats.sharpe0,
    sharpeRf: result.universes.ibovLiquid.stats.sharpeRf,
    sortino0: result.universes.ibovLiquid.stats.sortino0,
    calmar: result.universes.ibovLiquid.stats.calmar,
    tradesCount: result.universes.ibovLiquid.stats.tradesCount,
    winRatePct: result.universes.ibovLiquid.stats.winRatePct,
    payoff: result.universes.ibovLiquid.stats.payoff,
    expectancyR: result.universes.ibovLiquid.stats.expectancyR,
    profitFactor: result.universes.ibovLiquid.stats.profitFactor,
    avgHoldingDays: result.universes.ibovLiquid.stats.avgHoldingDays,
    exposurePct: result.universes.ibovLiquid.stats.exposurePct,
    annualTurnover: result.universes.ibovLiquid.stats.annualTurnover,
    totalFees: result.universes.ibovLiquid.stats.totalFees,
    totalSlippage: result.universes.ibovLiquid.stats.totalSlippage,
    costDragPct: result.universes.ibovLiquid.stats.costDragPctOfCapital,
    avgParticipationPct: result.universes.ibovLiquid.stats.avgParticipationPct,
    maxParticipationPct: result.universes.ibovLiquid.stats.maxParticipationPct,
    anomaliesSkipped: result.universes.ibovLiquid.stats.anomaliesSkipped,
    byGrade: result.universes.ibovLiquid.stats.byGrade
  },
  ibovBenchmark: {
    returnPct: result.universes.ibovBenchmark.stats.totalReturnPct,
    cagrPct: result.universes.ibovBenchmark.stats.cagrPct,
    volPct: result.universes.ibovBenchmark.stats.volatilityPct,
    maxDdPct: result.universes.ibovBenchmark.stats.maxDrawdownPct,
    sharpe0: result.universes.ibovBenchmark.stats.sharpe0,
    sharpeRf: result.universes.ibovBenchmark.stats.sharpeRf
  },
  smllBenchmark: {
    returnPct: result.universes.smllBenchmark.stats.totalReturnPct,
    cagrPct: result.universes.smllBenchmark.stats.cagrPct,
    volPct: result.universes.smllBenchmark.stats.volatilityPct,
    maxDdPct: result.universes.smllBenchmark.stats.maxDrawdownPct,
    sharpe0: result.universes.smllBenchmark.stats.sharpe0,
    sharpeRf: result.universes.smllBenchmark.stats.sharpeRf
  },
  validation: {
    splitDate: result.validation.splitDate,
    inSampleSC: result.validation.inSample.smallCapsStats.totalReturnPct,
    inSampleIB: result.validation.inSample.ibovLiquidStats.totalReturnPct,
    outSampleSC: result.validation.outOfSample.smallCapsStats.totalReturnPct,
    outSampleIB: result.validation.outOfSample.ibovLiquidStats.totalReturnPct,
    monthlySpreadTest: result.validation.monthlySpreadTest
  },
  files: { jsonPath, csvPath, htmlPath }
}, null, 2));
