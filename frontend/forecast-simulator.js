/**
 * HEALTHY TREND TRADER — SIMULADOR DE RESULTADOS (CONTROLLER & UI)
 *
 * Implementa o simulador probabilístico de Monte Carlo com suporte estrito a duas fontes:
 * 1. Trades Reais (Diário de Trades / Carteira)
 * 2. Trades Simulados (Simulador de Trades)
 * Sem fontes híbridas, sem dados fictícios.
 */

(function(root) {
  'use strict';

  // Estado da aplicação para o Simulador de Resultados
  const state = {
    source: 'real',      // 'real' (default) | 'simulated' (ESTRITAMENTE DUAS FONTES)
    period: 'ALL',       // 'ALL' | '30d' | '90d' | '180d' | '365d' | 'ytd'
    trigger: 'ALL',      // 'ALL' | string
    mode: 'target',      // 'target' (Quero chegar em X%) | 'horizon' (Depois de X trades)
    targetPct: 30,
    targetEquity: 0,
    trades: 200,
    tradesPerMonth: 12,
    profile: 'current',  // 'conservative' | 'current' | 'aggressive'
    runs: 5000,
    customEquity: null,
    showHelpModal: false,
    showSampleModal: false,
    isSimulating: false,
    simStage: 0, // 0=idle, 1=dados, 2=distribuição, 3=monte carlo, 4=consolidando
    simError: null,
    simSuccessAt: null,
    lastSnapshot: null
  };

  // Formatadores de valores
  const formatMoney = (val, maxDigits = 0) => {
    if (val == null || !Number.isFinite(Number(val))) return '—';
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: maxDigits,
      minimumFractionDigits: maxDigits
    }).format(val);
  };

  const parseMoney = val => {
    if (typeof val === 'number') return val;
    return Number(String(val).replace(/[^\d,-]/g, '').replace(/\./g, '').replace(',', '.')) || 0;
  };

  const formatPct = (val, digits = 1) => {
    if (val == null || !Number.isFinite(Number(val))) return '—';
    const num = Number(val);
    return `${(num > 1 ? num : num * 100).toLocaleString('pt-BR', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })}%`;
  };

  const formatR = (val, digits = 2) => {
    if (val == null || !Number.isFinite(Number(val))) return '—';
    const num = Number(val);
    const sign = num > 0 ? '+' : '';
    return `${sign}${num.toLocaleString('pt-BR', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })}R`;
  };

  const timeLabel = months => {
    if (months == null || !Number.isFinite(months) || months <= 0) return '—';
    if (months < 1) return '< 1 mês';
    if (months < 12) return `~${Math.round(months)} meses`;
    const years = months / 12;
    return `~${years.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} anos`;
  };

  // Patrimônio operacional base
  const getEquity = () => {
    if (state.customEquity != null && state.customEquity > 0) {
      return state.customEquity;
    }
    if (typeof OPERATIONAL_EQUITY === 'number' && OPERATIONAL_EQUITY > 0) {
      return OPERATIONAL_EQUITY;
    }
    if (typeof root.OPERATIONAL_EQUITY === 'number' && root.OPERATIONAL_EQUITY > 0) {
      return root.OPERATIONAL_EQUITY;
    }
    return 100000;
  };

  // Risco percentual por trade
  const getCurrentRisk = () => {
    try {
      if (typeof riskPolicyState !== 'undefined' && Array.isArray(riskPolicyState?.grades)) {
        const gradeB = riskPolicyState.grades.find(item => item.grade === 'B');
        if (gradeB && Number.isFinite(Number(gradeB.riskPct))) {
          return Number(gradeB.riskPct);
        }
      }
    } catch (_) {}
    return 0.002; // Padrão seguro 0.20%
  };

  const getRisks = () => {
    const curr = getCurrentRisk();
    return {
      conservative: Math.max(0.0005, Number((curr * 0.5).toFixed(4))),
      current: curr,
      aggressive: Math.min(0.02, Number((curr * 1.65).toFixed(4)))
    };
  };

  const riskFor = profile => getRisks()[profile] || getRisks().current;

  // Valor alvo do patrimônio
  const getTargetValue = () => {
    const eq = getEquity();
    if (state.targetEquity > eq) return state.targetEquity;
    return eq * (1 + (state.targetPct || 30) / 100);
  };

  /**
   * Extração de trades reais encerrados (Diário / Posições Fechadas)
   * Filtra estritamente status === 'closed'
   */
  function getRealClosedTrades() {
    try {
      const dbTrades = (typeof synchronizedTrades !== 'undefined' && Array.isArray(synchronizedTrades))
        ? synchronizedTrades.filter(t => t && String(t.status).toLowerCase() === 'closed')
        : [];

      if (dbTrades.length > 0) {
        return dbTrades.map(t => {
          let r = null;
          if (typeof analyticsTrade === 'function') {
            try { r = analyticsTrade(t).r; } catch (_) {}
          }
          if (!Number.isFinite(r)) {
            r = Number(t.resultR ?? t.result_r ?? t.r ?? 0);
          }
          return {
            id: t.id,
            ticker: t.ticker || t.asset || 'Ativo',
            r: Number.isFinite(r) ? r : 0,
            triggerName: t.triggerName || t.trigger_name || t.setup_trigger || t.setupTrigger || t.trigger || 'Outros',
            entryDate: t.entryDate || t.entry_date || t.date,
            exitDate: t.exitDate || t.exit_date || t.closedAt || t.closed_at,
            mfeR: Number(t.mfeR ?? t.mfe_r ?? t.mfe),
            maeR: Number(t.maeR ?? t.mae_r ?? t.mae),
            duration: Number(t.duration ?? t.days ?? t.pregoes)
          };
        }).filter(t => Number.isFinite(t.r));
      }

      const localPositions = (typeof operationalState !== 'undefined' && Array.isArray(operationalState.closedPositions))
        ? operationalState.closedPositions
        : [];

      return localPositions.map(p => {
        let realized = 0;
        if (typeof operationMetrics === 'function') {
          try {
            const m = operationMetrics(p);
            realized = m.realized || 0;
          } catch (_) {}
        }
        const risk = Number(p.initialRisk) || Math.abs((p.entry || 0) - (p.initialStop || p.currentStop || 0)) * (p.initialQty || 1);
        const r = risk > 0 ? realized / risk : (Number(p.r) || 0);

        return {
          id: p.id,
          ticker: p.ticker || p.asset || 'Ativo',
          r: Number.isFinite(r) ? r : 0,
          triggerName: p.triggerName || p.trigger || p.setup || 'Outros',
          entryDate: p.entryDate || p.openedAt,
          exitDate: p.exitDate || p.closedAt,
          mfeR: Number(p.mfeR ?? p.mfe),
          maeR: Number(p.maeR ?? p.mae),
          duration: Number(p.duration)
        };
      }).filter(t => Number.isFinite(t.r));
    } catch (err) {
      console.warn('Erro ao carregar trades reais:', err);
      return [];
    }
  }

  /**
   * Extração de trades simulados encerrados (Simulador de Trades)
   * Filtra estritamente status === 'CLOSED_GAIN' || status === 'CLOSED_LOSS' || status === 'CLOSED'
   */
  function getSimulatedClosedTrades() {
    try {
      let sims = [];
      if (root.TradeSimulator && typeof root.TradeSimulator.getState === 'function') {
        const simState = root.TradeSimulator.getState();
        if (simState && Array.isArray(simState.simulations)) {
          sims = simState.simulations;
        }
      }

      // Filtra estritamente posições que foram executadas e ENCERRADAS
      const closed = sims.filter(s => {
        if (!s || !s.status) return false;
        const st = String(s.status).toUpperCase();
        return st === 'CLOSED_GAIN' || st === 'CLOSED_LOSS' || st === 'CLOSED';
      });

      return closed.map(s => {
        const r = Number(s.resultR ?? s.result_r ?? s.r);
        return {
          id: s.id,
          ticker: s.ticker || 'Simulação',
          r: Number.isFinite(r) ? r : 0,
          triggerName: s.triggerName || s.setupTrigger || s.trigger || 'Outros',
          entryDate: s.entryDate || s.executedEntryDate || s.signalDate,
          exitDate: s.exitDate || s.evaluatedAt,
          mfeR: Number(s.mfeR ?? s.mfe_r ?? s.maxR),
          maeR: Number(s.maeR ?? s.mae_r ?? s.minR),
          duration: Number(s.durationDays ?? s.duration)
        };
      }).filter(t => Number.isFinite(t.r));
    } catch (err) {
      console.warn('Erro ao carregar trades simulados:', err);
      return [];
    }
  }

  /**
   * Retorna os trades brutos da fonte ativa
   */
  function getSourceTrades() {
    if (state.source === 'real') {
      return getRealClosedTrades();
    }
    return getSimulatedClosedTrades();
  }

  /**
   * Extrai a lista de gatilhos disponíveis na fonte ativa
   */
  function getAvailableTriggers(rawTrades) {
    const list = Array.isArray(rawTrades) ? rawTrades : [];
    const set = new Set();
    list.forEach(t => {
      const name = String(t.triggerName || 'Outros').trim();
      if (name && name !== 'null' && name !== 'undefined') set.add(name);
    });
    return Array.from(set).sort();
  }

  /**
   * Renderiza o gráfico SVG de Curvas de Patrimônio (Monte Carlo)
   */
  function renderChart(result, targetVal, sampleCount) {
    if (!sampleCount || !result || !result.bands || !result.bands.length) {
      return `
        <div class="forecast-chart-empty-state">
          <div class="forecast-empty-icon">∿</div>
          <h3>Nenhum trade encerrado disponível para simulação.</h3>
          <p>
            ${state.source === 'real'
              ? 'Registre e encerre operações para construir sua distribuição histórica e visualizar as projeções probabilísticas.'
              : 'Execute e encerre simulações no Simulador de Trades para construir sua distribuição histórica e visualizar as projeções probabilísticas.'}
          </p>
          <button type="button" class="forecast-empty-btn" onclick="go('${state.source === 'real' ? 'positions' : 'tradesimulator'}')">
            ${state.source === 'real' ? 'Ir para Posições e Diário →' : 'Ir para o Simulador de Trades →'}
          </button>
        </div>
      `;
    }

    const bands = result.bands;
    const width = 1120;
    const height = 340;
    const pad = { l: 88, r: 22, t: 28, b: 36 };

    const allValues = bands.flatMap(p => [p.p10, p.p90, targetVal].filter(Number.isFinite));
    const rawMin = Math.min(...allValues);
    const rawMax = Math.max(...allValues);
    const rawSpan = Math.max(rawMax - rawMin, Math.max(1, rawMax * 0.02));
    const minVal = rawMin - rawSpan * 0.08;
    const maxVal = rawMax + rawSpan * 0.12;
    const range = maxVal - minVal || 1;
    const maxIdx = Math.max(1, bands.length - 1);

    const x = i => pad.l + (i / maxIdx) * (width - pad.l - pad.r);
    const y = v => pad.t + ((maxVal - v) / range) * (height - pad.t - pad.b);

    const linePath = values => values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const bandPath = `M${bands.map((p, i) => `${x(i).toFixed(1)},${y(p.p90).toFixed(1)}`).join(' L')} L${[...bands].reverse().map((p, i) => `${x(bands.length - 1 - i).toFixed(1)},${y(p.p10).toFixed(1)}`).join(' L')} Z`;

    const yTicks = [0, 0.25, 0.5, 0.75, 1];
    const gridLines = yTicks.map(t => {
      const yPos = pad.t + t * (height - pad.t - pad.b);
      const val = maxVal - t * range;
      return `
        <line class="forecast-grid-line" x1="${pad.l}" x2="${width - pad.r}" y1="${yPos}" y2="${yPos}" />
        <text class="forecast-axis-y" x="${pad.l - 10}" y="${yPos + 4}" text-anchor="end">${formatMoney(val)}</text>
      `;
    }).join('');

    const totalMonths = Math.max(1, Math.round(maxIdx / Math.max(1, state.tradesPerMonth)));
    const tickCount = Math.min(8, maxIdx);
    const xTicks = [];
    for (let k = 0; k <= tickCount; k++) {
      xTicks.push(Math.round((k / tickCount) * maxIdx));
    }
    const uniqueXTicks = Array.from(new Set(xTicks));
    const xAxisLabels = uniqueXTicks.map(idx => {
      const monthsAt = Math.round((idx / maxIdx) * totalMonths);
      const lbl = idx === 0 ? '0' : `${monthsAt} ${monthsAt === 1 ? 'mês' : 'meses'}`;
      return `<text class="forecast-axis-x" x="${x(idx).toFixed(1)}" y="${height - 12}" text-anchor="middle">${lbl}</text>`;
    }).join('');

    const startVal = bands[0]?.p50 ?? getEquity();
    const endVal = bands[bands.length - 1]?.p50 ?? startVal;
    const startX = x(0);
    const startY = y(startVal);
    const endX = x(maxIdx);
    const endY = y(endVal);
    const targetY = y(targetVal);

    return `
      <div class="fc-v2-chart-wrap" id="forecastChartWrap">
        <svg class="forecast-chart-svg" id="forecastChartSvg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Evolução probabilística do patrimônio (Monte Carlo)">
          <defs>
            <linearGradient id="pBandGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#16a34a" stop-opacity="0.28" />
              <stop offset="100%" stop-color="#16a34a" stop-opacity="0.06" />
            </linearGradient>
          </defs>
          ${gridLines}
          <path class="forecast-band-area" d="${bandPath}" fill="url(#pBandGrad)" />
          <path class="forecast-median-line fc-v2-median-strong" d="${linePath(bands.map(p => p.p50))}" />
          ${targetVal ? `<line class="forecast-target-dash" x1="${pad.l}" x2="${width - pad.r}" y1="${targetY}" y2="${targetY}" />` : ''}
          <line id="forecastHoverLine" class="fc-v2-hover-line" x1="0" x2="0" y1="${pad.t}" y2="${height - pad.b}" hidden />
          <circle id="forecastHoverDot" class="fc-v2-hover-dot" cx="0" cy="0" r="4.5" hidden />
          <circle cx="${startX.toFixed(1)}" cy="${startY.toFixed(1)}" r="4.5" class="fc-v2-dot-start" />
          <circle cx="${endX.toFixed(1)}" cy="${endY.toFixed(1)}" r="5" class="fc-v2-dot-end" />
          <g class="fc-v2-pin">
            <rect x="${(startX + 8).toFixed(1)}" y="${Math.max(8, startY - 40).toFixed(1)}" width="112" height="34" rx="8" />
            <text x="${(startX + 64).toFixed(1)}" y="${Math.max(21, startY - 26).toFixed(1)}" text-anchor="middle" class="fc-v2-pin-lbl">Início</text>
            <text x="${(startX + 64).toFixed(1)}" y="${Math.max(35, startY - 12).toFixed(1)}" text-anchor="middle" class="fc-v2-pin-val">${formatMoney(startVal)}</text>
          </g>
          <g class="fc-v2-pin is-end">
            <rect x="${Math.max(pad.l, endX - 118).toFixed(1)}" y="${Math.max(8, endY - 44).toFixed(1)}" width="114" height="34" rx="8" />
            <text x="${Math.max(pad.l + 57, endX - 61).toFixed(1)}" y="${Math.max(21, endY - 30).toFixed(1)}" text-anchor="middle" class="fc-v2-pin-lbl">Mediana (${totalMonths}m)</text>
            <text x="${Math.max(pad.l + 57, endX - 61).toFixed(1)}" y="${Math.max(35, endY - 16).toFixed(1)}" text-anchor="middle" class="fc-v2-pin-val">${formatMoney(endVal)}</text>
          </g>
          ${xAxisLabels}
        </svg>
        <div class="fc-v2-tooltip" id="forecastChartTooltip" hidden></div>
      </div>
    `;
  }

  /**
   * Renderiza o histograma de distribuição empírica de R em 7 faixas
   */
  function renderDistributionHistogram(buckets, totalTrades) {
    if (!totalTrades) {
      return `
        <div class="forecast-histogram-empty">
          <p>Sem dados para calcular a distribuição empírica.</p>
        </div>
      `;
    }

    const maxPct = Math.max(...buckets.map(b => b.pct), 1);

    const bars = buckets.map(b => {
      const barHeightPct = Math.max(6, (b.pct / maxPct) * 100);
      return `
        <div class="forecast-hist-col" title="${b.label}: ${b.count} trades (${b.pct.toFixed(1)}%)">
          <div class="forecast-hist-value">${b.pct > 0 ? `${b.pct.toFixed(0)}%` : '0'}</div>
          <div class="forecast-hist-bar-track">
            <div class="forecast-hist-bar ${b.color}" style="height: ${barHeightPct}%;"></div>
          </div>
          <div class="forecast-hist-label">${b.label}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="forecast-hist-wrapper">
        <div class="forecast-hist-bars">${bars}</div>
      </div>
    `;
  }

  /**
   * Renderiza a tabela de quebra por gatilho
   */
  function renderTriggerTable(triggerList) {
    if (!triggerList || !triggerList.length) {
      return `
        <div class="forecast-trigger-empty">
          <p>Nenhum gatilho registrado no conjunto filtrado.</p>
        </div>
      `;
    }

    const maxR = Math.max(...triggerList.map(t => Math.max(0.1, t.totalR)), 1);

    return `
      <div class="forecast-trigger-table">
        <div class="forecast-trigger-head">
          <span>Gatilho</span>
          <span style="text-align: right;">Resultado (R)</span>
          <span style="text-align: right;">Trades</span>
        </div>
        <div class="forecast-trigger-body">
          ${triggerList.slice(0, 6).map(item => {
            const barWidth = Math.max(4, Math.min(100, (Math.max(0, item.totalR) / maxR) * 100));
            const isPos = item.totalR >= 0;
            return `
              <div class="forecast-trigger-row">
                <div class="forecast-trigger-name" title="${item.name}">${item.name}</div>
                <div class="forecast-trigger-bar-col">
                  <div class="forecast-trigger-bar-bg">
                    <div class="forecast-trigger-bar-fill ${isPos ? 'pos' : 'neg'}" style="width: ${barWidth}%;"></div>
                  </div>
                  <span class="forecast-trigger-val ${isPos ? 'pos' : 'neg'}">${formatR(item.totalR, 1)}</span>
                </div>
                <div class="forecast-trigger-count">${item.count}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  /**
   * Modal "? Como funciona?"
   */
  function renderHelpModal() {
    if (!state.showHelpModal) return '';
    return `
      <div class="forecast-modal-overlay open" id="forecastHelpModal">
        <div class="forecast-modal-box">
          <div class="forecast-modal-header">
            <div>
              <div class="forecast-modal-badge">GUIA METODOLÓGICO</div>
              <h2>Como funciona o Simulador de Resultados?</h2>
            </div>
            <button class="forecast-modal-close" type="button" id="forecastHelpClose" title="Fechar">×</button>
          </div>
          <div class="forecast-modal-body">
            <article class="forecast-help-card">
              <div class="forecast-help-step">1</div>
              <div>
                <h3>Simulador de Resultados vs. Simulador de Trades</h3>
                <p>
                  O <strong>Simulador de Trades</strong> investiga o passado/recente de cada ativo ("O que teria acontecido com este sinal?").<br>
                  O <strong>Simulador de Resultados</strong> projeta o futuro do seu patrimônio usando modelagem estocástica ("Quais trajetórias de capital são possíveis a partir do comportamento histórico do meu método?").
                </p>
              </div>
            </article>

            <article class="forecast-help-card">
              <div class="forecast-help-step">2</div>
              <div>
                <h3>Fontes de Dados Exclusivas (Sem dados fictícios)</h3>
                <p>
                  Você pode simular usando seus <strong>Trades Reais</strong> (do Diário de Operações) ou seus <strong>Trades Simulados</strong> (do Simulador de Trades).
                  Não combinamos as fontes nem injetamos distribuições teóricas gaussianas. Apenas operações fechadas compõem a distribuição empírica.
                </p>
              </div>
            </article>

            <article class="forecast-help-card">
              <div class="forecast-help-step">3</div>
              <div>
                <h3>Simulação de Monte Carlo (5.000 caminhos)</h3>
                <p>
                  O algoritmo sorteia 5.000 sequências aleatórias da sua distribuição histórica de R, aplicando compounding e o Position Sizing definido pela sua política de risco. Isso revela o impacto de sequências de perdas, ganhos e oscilações normais.
                </p>
              </div>
            </article>

            <article class="forecast-help-card">
              <div class="forecast-help-step">4</div>
              <div>
                <h3>Como interpretar as métricas probabilísticas</h3>
                <p>
                  <strong>Mediana (P50):</strong> o caminho central esperado. Metade das trajetórias ficou acima e metade abaixo.<br>
                  <strong>Faixa Provável (P10 - P90):</strong> 80% das trajetórias ficaram dentro deste intervalo sombreado.<br>
                  <strong>Drawdown Provável:</strong> a oscilação negativa máxima típica esperada ao longo do processo.
                </p>
              </div>
            </article>
          </div>
          <div class="forecast-modal-footer">
            <button type="button" class="forecast-modal-btn primary" id="forecastHelpGotIt">Entendi, continuar simulação</button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Modal "Detalhes da amostra"
   */
  function renderSampleModal(trades) {
    if (!state.showSampleModal) return '';
    return `
      <div class="forecast-modal-overlay open" id="forecastSampleModal">
        <div class="forecast-modal-box forecast-sample-box">
          <div class="forecast-modal-header">
            <div>
              <div class="forecast-modal-badge">AMOSTRA DE DADOS</div>
              <h2>Operações que compõem a simulação (${trades.length})</h2>
              <p>Fonte: <strong>${state.source === 'real' ? 'Trades Reais' : 'Trades Simulados'}</strong></p>
            </div>
            <button class="forecast-modal-close" type="button" id="forecastSampleClose" title="Fechar">×</button>
          </div>
          <div class="forecast-modal-body" style="max-height: 400px; overflow-y: auto;">
            <table class="forecast-sample-table">
              <thead>
                <tr>
                  <th>Ativo</th>
                  <th>Gatilho</th>
                  <th>Entrada</th>
                  <th>Saída</th>
                  <th>Duração</th>
                  <th style="text-align: right;">Resultado (R)</th>
                </tr>
              </thead>
              <tbody>
                ${trades.length ? trades.map(t => `
                  <tr>
                    <td><strong>${t.ticker}</strong></td>
                    <td>${t.triggerName}</td>
                    <td>${t.entryDate ? new Date(t.entryDate).toLocaleDateString('pt-BR') : '—'}</td>
                    <td>${t.exitDate ? new Date(t.exitDate).toLocaleDateString('pt-BR') : '—'}</td>
                    <td>${t.duration ? `${t.duration} d` : '—'}</td>
                    <td style="text-align: right;" class="${t.r >= 0 ? 'pos-cell' : 'neg-cell'}">
                      <strong>${formatR(t.r)}</strong>
                    </td>
                  </tr>
                `).join('') : `
                  <tr>
                    <td colspan="6" style="text-align: center; padding: 24px;">Nenhum trade encontrado nesta amostra.</td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>
          <div class="forecast-modal-footer">
            <button type="button" class="forecast-modal-btn" id="forecastSampleGotIt">Fechar</button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Função principal de renderização da tela
   */
  function render() {
    const rootEl = document.getElementById('forecastRoot');
    if (!rootEl) return;

    // 1. Obter trades da fonte selecionada
    const rawTrades = getSourceTrades();
    const availableTriggers = getAvailableTriggers(rawTrades);

    // Ajusta o gatilho caso o selecionado não exista na fonte atual
    if (state.trigger !== 'ALL' && !availableTriggers.includes(state.trigger)) {
      state.trigger = 'ALL';
    }

    // 2. Filtrar trades por período e gatilho
    const filteredTrades = ForecastSimulator.filterTrades(rawTrades, {
      period: state.period,
      trigger: state.trigger
    });

    const rValues = filteredTrades.map(t => t.r);
    const sampleCount = rValues.length;

    // 3. Cálculos estatísticos
    const stats = ForecastSimulator.keyStatistics(filteredTrades);
    const buckets = ForecastSimulator.distributionBuckets(rValues);
    const triggerData = ForecastSimulator.triggerBreakdown(filteredTrades);
    const summary = ForecastSimulator.summary(rValues);

    const equity = getEquity();
    const target = getTargetValue();
    const risk = riskFor(state.profile);

    // 4. Executar Simulação Monte Carlo
    let simResult = null;
    let estimatedTrades = null;
    let tradeRange = null;
    let hitProb = null;
    let probableDd = null;
    let projectedEquity = null;

    if (sampleCount > 0) {
      try {
        if (state.mode === 'target') {
          simResult = ForecastSimulator.simulateTarget({
            equity,
            riskPct: risk,
            rValues,
            target,
            runs: state.runs,
            maxTrades: 1200,
            seed: 20260907
          });
          estimatedTrades = simResult.estimatedTrades;
          tradeRange = simResult.tradeRange;
          hitProb = simResult.hitProbability;
          probableDd = simResult.drawdownLikely;
          projectedEquity = target;

          // Executa simulação com horizonte correspondente para renderizar curvas visuais no gráfico
          const horizon = Math.min(1200, Math.max(60, Math.ceil((simResult.tradeRange?.[1] || 250) / 20) * 20));
          const chartProxy = ForecastSimulator.simulateFixed({
            equity,
            riskPct: risk,
            rValues,
            runs: state.runs,
            trades: horizon,
            target,
            seed: 20260907
          });
          simResult.bands = chartProxy.bands;
          simResult.paths = chartProxy.paths;
        } else {
          simResult = ForecastSimulator.simulateFixed({
            equity,
            riskPct: risk,
            rValues,
            trades: state.trades,
            target,
            runs: state.runs,
            seed: 20260907
          });
          estimatedTrades = state.trades;
          hitProb = simResult.targetProbability;
          probableDd = simResult.drawdownLikely;
          projectedEquity = simResult.median;
        }
      } catch (err) {
        console.error('Falha na simulação Monte Carlo:', err);
      }
    }

    // Cálculos de tempo até a meta
    const monthsUntilTarget = estimatedTrades != null ? (estimatedTrades / Math.max(1, state.tradesPerMonth)) : null;

    // 5. Resumo final derivado diretamente da banda real de Monte Carlo (sem dados fictícios)
    const lastBand = (simResult && Array.isArray(simResult.bands) && simResult.bands.length > 0)
      ? simResult.bands[simResult.bands.length - 1]
      : null;
    if (simResult && Array.isArray(simResult.bands) && simResult.bands.length > 0 && !state.isSimulating) {
      state.lastSnapshot = { bands: simResult.bands };
    }
    const medianEnd = lastBand?.p50 ?? projectedEquity;
    const p10End = lastBand?.p10 ?? null;
    const p90End = lastBand?.p90 ?? null;
    const varPct = (medianEnd != null && equity > 0) ? ((medianEnd - equity) / equity) * 100 : null;

    // 6. Construção do HTML da tela (Dashboard Quantitativo 3 Regiões)
    rootEl.innerHTML = `
      <div class="forecast-page-container fc-v2-page">
        <!-- Cabeçalho horizontal compacto -->
        <header class="forecast-header-bar fc-v2-header">
          <div class="forecast-title-group">
            <div class="fc-v2-eyebrow">
              <span>SIMULADOR DE RESULTADOS</span>
              <span class="forecast-beta-badge">BETA</span>
            </div>
            <h1>Projeção do seu patrimônio</h1>
            <p class="forecast-subtitle">Entenda os cenários possíveis para a evolução do seu patrimônio com base no seu método.</p>
          </div>

          <div class="forecast-top-controls">
            <button type="button" class="forecast-help-pill" id="forecastHelpBtn">
              <span class="forecast-help-icon">?</span> Como funciona?
            </button>
            <div class="forecast-filter-item">
              <label>Fonte dos dados</label>
              <select id="forecastSourceSelect" class="forecast-top-select">
                <option value="simulated" ${state.source === 'simulated' ? 'selected' : ''}>Trades Simulados</option>
                <option value="real" ${state.source === 'real' ? 'selected' : ''}>Trades Reais</option>
              </select>
            </div>
            <div class="forecast-filter-item">
              <label>Período</label>
              <select id="forecastPeriodSelect" class="forecast-top-select">
                <option value="ALL" ${state.period === 'ALL' ? 'selected' : ''}>Todos os períodos</option>
                <option value="30d" ${state.period === '30d' ? 'selected' : ''}>Últimos 30 dias</option>
                <option value="90d" ${state.period === '90d' ? 'selected' : ''}>Últimos 90 dias</option>
                <option value="180d" ${state.period === '180d' ? 'selected' : ''}>Últimos 6 meses</option>
                <option value="365d" ${state.period === '365d' ? 'selected' : ''}>Último 1 ano</option>
                <option value="ytd" ${state.period === 'ytd' ? 'selected' : ''}>Ano atual (YTD)</option>
              </select>
            </div>
            <div class="forecast-filter-item">
              <label>Gatilho</label>
              <select id="forecastTriggerSelect" class="forecast-top-select">
                <option value="ALL" ${state.trigger === 'ALL' ? 'selected' : ''}>Todos os gatilhos</option>
                ${availableTriggers.map(trig => `<option value="${trig}" ${state.trigger === trig ? 'selected' : ''}>${trig}</option>`).join('')}
              </select>
            </div>
          </div>
        </header>

        <!-- Dashboard principal: Esquerda (Parâmetros) | Centro (4 KPIs + Monte Carlo) | Direita (Resumo + Estatísticas) -->
        <div class="fc-v2-grid">
          <!-- COLUNA ESQUERDA: Parâmetros da Simulação -->
          <aside class="fc-v2-panel">
            <h2 class="fc-v2-panel-title">Parâmetros da Simulação</h2>

            <div class="forecast-mode-switch fc-v2-mode-switch">
              <button type="button" class="forecast-mode-btn ${state.mode === 'target' ? 'active' : ''}" data-mode="target">Meta (%)</button>
              <button type="button" class="forecast-mode-btn ${state.mode === 'horizon' ? 'active' : ''}" data-mode="horizon">Horizonte</button>
            </div>

            <div class="fc-v2-param-list">
              <label class="fc-v2-param-row">
                <span>Patrimônio atual</span>
                <input type="text" id="forecastEquityInput" class="forecast-input" value="${formatMoney(equity, 2)}" />
              </label>
              <label class="fc-v2-param-row">
                <span>${state.mode === 'target' ? 'Objetivo (meta %)' : 'Trades'}</span>
                ${state.mode === 'target'
                  ? `<input type="number" id="forecastTargetPctInput" class="forecast-input" min="1" max="500" value="${state.targetPct}" />`
                  : `<select id="forecastTradesInput" class="forecast-select">${[50, 100, 200, 300, 500].map(cnt => `<option value="${cnt}" ${state.trades === cnt ? 'selected' : ''}>${cnt}</option>`).join('')}</select>`}
              </label>
              <label class="fc-v2-param-row">
                <span>Trades por mês</span>
                <input type="number" id="forecastTradesPerMonthInput" class="forecast-input" min="1" max="100" value="${state.tradesPerMonth}" />
              </label>
              <label class="fc-v2-param-row">
                <span>Política de risco</span>
                <select id="forecastProfileSelect" class="forecast-select">
                  <option value="conservative" ${state.profile === 'conservative' ? 'selected' : ''}>Conservador (${formatPct(getRisks().conservative, 2)})</option>
                  <option value="current" ${state.profile === 'current' ? 'selected' : ''}>Atual (${formatPct(getRisks().current, 2)})</option>
                  <option value="aggressive" ${state.profile === 'aggressive' ? 'selected' : ''}>Agressivo (${formatPct(getRisks().aggressive, 2)})</option>
                </select>
              </label>
              <label class="fc-v2-param-row">
                <span>Nº de simulações</span>
                <select id="forecastRunsSelect" class="forecast-select">
                  ${[1000, 2500, 5000, 10000].map(n => `<option value="${n}" ${state.runs === n ? 'selected' : ''}>${n.toLocaleString('pt-BR')}</option>`).join('')}
                </select>
              </label>
            </div>

            <button type="button" class="fc-v2-run-btn ${state.isSimulating ? 'is-loading' : ''}" id="forecastRunBtn" ${state.isSimulating ? 'disabled' : ''}>
              ${state.isSimulating ? '<span class="fc-v2-spinner" aria-hidden="true"></span> Simulando...' : '▷ Simular Resultados'}
            </button>

            <div class="fc-v2-sample-note">
              <span>${sampleCount} trades ${state.source === 'real' ? 'reais' : 'simulados'} fechados na amostra.</span>
              <a href="javascript:void(0)" class="forecast-source-link" id="forecastViewSampleBtn">Ver amostra →</a>
            </div>
          </aside>

          <!-- REGIÃO CENTRAL: 4 KPIs + Gráfico Principal Monte Carlo -->
          <main class="fc-v2-center">
            <section class="fc-v2-kpis">
              <article class="fc-v2-kpi">
                <span class="fc-v2-kpi-ico" aria-hidden="true">◎</span>
                <div>
                  <span class="fc-v2-kpi-lbl">Expectativa por trade</span>
                  <strong class="fc-v2-kpi-val ${summary.expectancy >= 0 ? 'pos' : 'neg'}">${sampleCount ? formatR(summary.expectancy) : '—'}</strong>
                </div>
              </article>
              <article class="fc-v2-kpi">
                <span class="fc-v2-kpi-ico" aria-hidden="true">▥</span>
                <div>
                  <span class="fc-v2-kpi-lbl">Probabilidade da meta</span>
                  <strong class="fc-v2-kpi-val ${hitProb != null && hitProb >= 0.5 ? 'pos' : ''}">${hitProb != null ? formatPct(hitProb, 1) : '—'}</strong>
                </div>
              </article>
              <article class="fc-v2-kpi">
                <span class="fc-v2-kpi-ico" aria-hidden="true">⏱</span>
                <div>
                  <span class="fc-v2-kpi-lbl">Tempo estimado</span>
                  <strong class="fc-v2-kpi-val">${timeLabel(monthsUntilTarget)}</strong>
                </div>
              </article>
              <article class="fc-v2-kpi">
                <span class="fc-v2-kpi-ico" aria-hidden="true">∿</span>
                <div>
                  <span class="fc-v2-kpi-lbl">Drawdown provável</span>
                  <strong class="fc-v2-kpi-val neg">${probableDd != null ? `-${formatPct(probableDd, 1)}` : '—'}</strong>
                </div>
              </article>
            </section>

            <section class="fc-v2-card fc-v2-chart-card ${state.isSimulating ? 'is-processing' : ''}">
              <header class="fc-v2-chart-head">
                <h3>Evolução probabilística do patrimônio (Monte Carlo)</h3>
                <div class="forecast-chart-legend">
                  <div class="forecast-legend-item"><span class="forecast-legend-line median"></span><span>Mediana</span></div>
                  <div class="forecast-legend-item"><span class="forecast-legend-box range"></span><span>Faixa P10 – P90</span></div>
                  <div class="forecast-legend-item"><span class="forecast-legend-line target"></span><span>Meta (${state.targetPct}%)</span></div>
                </div>
              </header>
              ${state.isSimulating ? `
                <div class="fc-v2-loading-panel" role="status" aria-live="polite">
                  <div class="fc-v2-loading-head">
                    <span class="fc-v2-spinner is-lg" aria-hidden="true"></span>
                    <div>
                      <strong>Calculando cenários probabilísticos</strong>
                      <p>Estamos processando suas operações históricas para projetar possíveis trajetórias do seu patrimônio. Isso pode levar alguns instantes.</p>
                    </div>
                  </div>
                  <div class="fc-v2-indeterminate-bar" aria-label="Processando simulação"><span></span></div>
                  <ul class="fc-v2-stage-list">
                    ${[
                      'Preparando dados históricos',
                      'Calculando distribuição de resultados',
                      'Executando simulações de Monte Carlo',
                      'Consolidando projeções e estatísticas'
                    ].map((lbl, idx) => {
                      const stepNum = idx + 1;
                      const stCls = state.simStage > stepNum ? 'is-done' : (state.simStage === stepNum ? 'is-active' : '');
                      const icon = state.simStage > stepNum ? '✓' : (state.simStage === stepNum ? '●' : stepNum);
                      return `<li class="${stCls}"><span class="fc-v2-stage-ico">${icon}</span><span>${lbl}</span></li>`;
                    }).join('')}
                  </ul>
                </div>
              ` : ''}
              ${state.simError ? `
                <div class="fc-v2-feedback is-error" role="alert">
                  <span>Não foi possível concluir a simulação: ${state.simError}</span>
                  <button type="button" class="fc-v2-retry-btn" id="forecastRetryBtn">Tentar novamente</button>
                </div>
              ` : (state.simSuccessAt && !state.isSimulating ? `
                <div class="fc-v2-feedback is-success" role="status">
                  <span>✓ Simulação concluída com sucesso.</span>
                </div>
              ` : '')}
              <div class="forecast-chart-body">
                ${renderChart(simResult, target, sampleCount)}
              </div>
            </section>
          </main>

          <!-- COLUNA DIREITA: Resumo da Projeção + Principais Estatísticas -->
          <aside class="fc-v2-right">
            <section class="fc-v2-card">
              <h3 class="fc-v2-card-title">Resumo da Projeção</h3>
              <div class="fc-v2-summary-rows">
                <div class="fc-v2-summary-row">
                  <span>Patrimônio projetado (mediana)</span>
                  <strong class="${medianEnd != null && medianEnd >= equity ? 'pos' : 'neg'}">${medianEnd != null ? formatMoney(medianEnd) : '—'}</strong>
                </div>
                <div class="fc-v2-summary-row">
                  <span>Variação estimada</span>
                  <strong class="${varPct != null && varPct >= 0 ? 'pos' : 'neg'}">${varPct != null ? `${varPct >= 0 ? '+' : ''}${varPct.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : '—'}</strong>
                </div>
                <div class="fc-v2-summary-row">
                  <span>Faixa provável (P10 – P90)</span>
                  <strong>${p10End != null && p90End != null ? `${formatMoney(p10End)} – ${formatMoney(p90End)}` : '—'}</strong>
                </div>
              </div>
            </section>

            <section class="fc-v2-card">
              <h3 class="fc-v2-card-title">Principais Estatísticas</h3>
              <div class="forecast-stats-grid">
                <div class="forecast-stat-cell"><span>Win Rate</span><strong>${sampleCount ? `${stats.winRate.toFixed(1)}%` : '—'}</strong></div>
                <div class="forecast-stat-cell"><span>Loss Rate</span><strong class="neg">${sampleCount ? `${stats.lossRate.toFixed(1)}%` : '—'}</strong></div>
                <div class="forecast-stat-cell"><span>R Médio (wins)</span><strong class="pos">${sampleCount && stats.avgWinR ? formatR(stats.avgWinR) : '—'}</strong></div>
                <div class="forecast-stat-cell"><span>R Médio (losses)</span><strong class="neg">${sampleCount && stats.avgLossR ? formatR(stats.avgLossR) : '—'}</strong></div>
                <div class="forecast-stat-cell"><span>Profit Factor</span><strong>${sampleCount ? stats.profitFactor.toFixed(2) : '—'}</strong></div>
                <div class="forecast-stat-cell"><span>MFE Médio</span><strong class="pos">${sampleCount && stats.avgMfeR ? formatR(stats.avgMfeR) : '—'}</strong></div>
                <div class="forecast-stat-cell"><span>MAE Médio</span><strong class="neg">${sampleCount && stats.avgMaeR ? formatR(stats.avgMaeR) : '—'}</strong></div>
                <div class="forecast-stat-cell"><span>Tempo Médio (dias)</span><strong>${sampleCount ? `${stats.avgDuration}` : '—'}</strong></div>
              </div>
            </section>
          </aside>
        </div>

        <!-- Análises complementares lado a lado -->
        <section class="fc-v2-bottom-grid">
          <article class="fc-v2-card">
            <header class="forecast-subcard-head">
              <span class="forecast-subcard-icon">▥</span>
              <div>
                <h4>Distribuição de Resultados (R)</h4>
                <p>Frequência empírica por faixa de R-Multiple</p>
              </div>
            </header>
            <div class="forecast-subcard-content">
              ${renderDistributionHistogram(buckets, sampleCount)}
            </div>
          </article>

          <article class="fc-v2-card">
            <header class="forecast-subcard-head">
              <span class="forecast-subcard-icon">◎</span>
              <div>
                <h4>Resultado por Gatilho</h4>
                <p>Desempenho da estratégia por tipo de entrada</p>
              </div>
            </header>
            <div class="forecast-subcard-content">
              ${renderTriggerTable(triggerData)}
            </div>
          </article>
        </section>

        ${renderHelpModal()}
        ${renderSampleModal(filteredTrades)}
      </div>
    `;

    bindEvents();
  }

  /**
   * Associa os eventos da interface
   */
  function bindEvents() {
    const rootEl = document.getElementById('forecastRoot');
    if (!rootEl) return;

    // Dropdown de Fonte de Dados (ESTRITAMENTE DUAS OPÇÕES)
    const sourceSel = document.getElementById('forecastSourceSelect');
    if (sourceSel) {
      sourceSel.onchange = e => {
        state.source = e.target.value === 'real' ? 'real' : 'simulated';
        state.trigger = 'ALL'; // Reseta o filtro de gatilho ao trocar de fonte
        render();
      };
    }

    // Dropdown de Período
    const periodSel = document.getElementById('forecastPeriodSelect');
    if (periodSel) {
      periodSel.onchange = e => {
        state.period = e.target.value;
        render();
      };
    }

    // Dropdown de Gatilho
    const triggerSel = document.getElementById('forecastTriggerSelect');
    if (triggerSel) {
      triggerSel.onchange = e => {
        state.trigger = e.target.value;
        render();
      };
    }

    // Botões de modo (Quero chegar em X% vs Depois de X trades)
    rootEl.querySelectorAll('[data-mode]').forEach(btn => {
      btn.onclick = () => {
        state.mode = btn.dataset.mode;
        render();
      };
    });

    // Inputs de configuração
    const equityInp = document.getElementById('forecastEquityInput');
    if (equityInp) {
      equityInp.onblur = () => {
        const val = parseMoney(equityInp.value);
        if (val > 0) {
          state.customEquity = val;
          equityInp.value = formatMoney(val);
        } else {
          state.customEquity = null;
          equityInp.value = formatMoney(getEquity());
        }
        render();
      };
      equityInp.onkeydown = e => {
        if (e.key === 'Enter') equityInp.blur();
      };
    }

    const targetPctInp = document.getElementById('forecastTargetPctInput');
    if (targetPctInp) {
      targetPctInp.onchange = () => {
        state.targetPct = Math.max(1, Number(targetPctInp.value) || 30);
        state.targetEquity = 0;
        render();
      };
    }

    const tradesInp = document.getElementById('forecastTradesInput');
    if (tradesInp) {
      tradesInp.onchange = () => {
        state.trades = Math.max(10, Number(tradesInp.value) || 200);
        render();
      };
    }

    const tradesPerMonthInp = document.getElementById('forecastTradesPerMonthInput');
    if (tradesPerMonthInp) {
      tradesPerMonthInp.onchange = () => {
        state.tradesPerMonth = Math.max(1, Number(tradesPerMonthInp.value) || 12);
        render();
      };
    }

    const runsSel = document.getElementById('forecastRunsSelect');
    if (runsSel) {
      runsSel.onchange = () => {
        state.runs = Math.max(100, Number(runsSel.value) || 5000);
        render();
      };
    }

    const profileSel = document.getElementById('forecastProfileSelect');
    if (profileSel) {
      profileSel.onchange = () => {
        state.profile = profileSel.value;
        render();
      };
    }

    // Botão Simular (execução assíncrona com etapas reais de processamento)
    const runBtn = document.getElementById('forecastRunBtn');
    if (runBtn) {
      runBtn.onclick = () => {
        runSimulationAsync();
      };
    }

    const retryBtn = document.getElementById('forecastRetryBtn');
    if (retryBtn) {
      retryBtn.onclick = () => {
        runSimulationAsync();
      };
    }

    // Tooltip interativo no gráfico Monte Carlo
    const chartSvg = document.getElementById('forecastChartSvg');
    const chartWrap = document.getElementById('forecastChartWrap');
    const tooltipEl = document.getElementById('forecastChartTooltip');
    const hoverLine = document.getElementById('forecastHoverLine');
    const hoverDot = document.getElementById('forecastHoverDot');
    if (chartSvg && chartWrap && tooltipEl && state.lastSnapshot?.bands?.length) {
      const bands = state.lastSnapshot.bands;
      const maxIdx = Math.max(1, bands.length - 1);
      const width = 1120;
      const height = 340;
      const pad = { l: 88, r: 22, t: 28, b: 36 };
      const targetVal = getTargetValue();
      const allValues = bands.flatMap(p => [p.p10, p.p90, targetVal].filter(Number.isFinite));
      const rawMin = Math.min(...allValues);
      const rawMax = Math.max(...allValues);
      const rawSpan = Math.max(rawMax - rawMin, Math.max(1, rawMax * 0.02));
      const minVal = rawMin - rawSpan * 0.08;
      const maxVal = rawMax + rawSpan * 0.12;
      const range = maxVal - minVal || 1;
      const yFn = v => pad.t + ((maxVal - v) / range) * (height - pad.t - pad.b);

      chartSvg.addEventListener('pointermove', (e) => {
        const rect = chartSvg.getBoundingClientRect();
        if (!rect.width) return;
        const svgX = ((e.clientX - rect.left) / rect.width) * width;
        const ratio = Math.max(0, Math.min(1, (svgX - pad.l) / (width - pad.l - pad.r)));
        const idx = Math.round(ratio * maxIdx);
        const pt = bands[idx];
        if (!pt) return;
        const px = pad.l + (idx / maxIdx) * (width - pad.l - pad.r);
        const py = yFn(pt.p50);
        if (hoverLine) {
          hoverLine.setAttribute('x1', px.toFixed(1));
          hoverLine.setAttribute('x2', px.toFixed(1));
          hoverLine.removeAttribute('hidden');
        }
        if (hoverDot) {
          hoverDot.setAttribute('cx', px.toFixed(1));
          hoverDot.setAttribute('cy', py.toFixed(1));
          hoverDot.removeAttribute('hidden');
        }
        const months = Math.round(idx / Math.max(1, state.tradesPerMonth));
        tooltipEl.innerHTML = `
          <strong>Trade ${idx} · ~${months} ${months === 1 ? 'mês' : 'meses'}</strong>
          <div><span>P90</span><b>${formatMoney(pt.p90)}</b></div>
          <div><span>Mediana (P50)</span><b>${formatMoney(pt.p50)}</b></div>
          <div><span>P10</span><b>${formatMoney(pt.p10)}</b></div>
        `;
        tooltipEl.removeAttribute('hidden');
        const leftPct = (px / width) * 100;
        tooltipEl.style.left = leftPct > 68 ? `calc(${leftPct}% - 178px)` : `calc(${leftPct}% + 12px)`;
      });
      chartSvg.addEventListener('pointerleave', () => {
        tooltipEl.setAttribute('hidden', '');
        hoverLine?.setAttribute('hidden', '');
        hoverDot?.setAttribute('hidden', '');
      });
    }

    // Botão "? Como funciona?"
    const helpBtn = document.getElementById('forecastHelpBtn');
    if (helpBtn) {
      helpBtn.onclick = () => {
        state.showHelpModal = true;
        render();
      };
    }

    const helpClose = document.getElementById('forecastHelpClose');
    const helpGotIt = document.getElementById('forecastHelpGotIt');
    const closeHelp = () => {
      state.showHelpModal = false;
      render();
    };
    if (helpClose) helpClose.onclick = closeHelp;
    if (helpGotIt) helpGotIt.onclick = closeHelp;

    // Botão "Ver detalhes da amostra"
    const viewSampleBtn = document.getElementById('forecastViewSampleBtn');
    if (viewSampleBtn) {
      viewSampleBtn.onclick = () => {
        state.showSampleModal = true;
        render();
      };
    }

    const sampleClose = document.getElementById('forecastSampleClose');
    const sampleGotIt = document.getElementById('forecastSampleGotIt');
    const closeSample = () => {
      state.showSampleModal = false;
      render();
    };
    if (sampleClose) sampleClose.onclick = closeSample;
    if (sampleGotIt) sampleGotIt.onclick = closeSample;

    // Fechar modal ao clicar no overlay
    const helpModal = document.getElementById('forecastHelpModal');
    if (helpModal) {
      helpModal.onclick = e => {
        if (e.target === helpModal) closeHelp();
      };
    }
    const sampleModal = document.getElementById('forecastSampleModal');
    if (sampleModal) {
      sampleModal.onclick = e => {
        if (e.target === sampleModal) closeSample();
      };
    }
  }

  const yieldToPaint = () => new Promise(resolve => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });

  async function runSimulationAsync() {
    if (state.isSimulating) return;
    state.isSimulating = true;
    state.simError = null;
    state.simSuccessAt = null;
    state.simStage = 1;
    render();
    await yieldToPaint();

    try {
      // Etapa 1: Preparando dados históricos
      const rawTrades = getSourceTrades();
      const filteredTrades = ForecastSimulator.filterTrades(rawTrades, {
        period: state.period,
        trigger: state.trigger
      });
      const rValues = filteredTrades.map(t => t.r);

      // Etapa 2: Calculando distribuição de resultados
      state.simStage = 2;
      render();
      await yieldToPaint();
      ForecastSimulator.distributionBuckets(rValues);
      ForecastSimulator.triggerBreakdown(filteredTrades);
      ForecastSimulator.keyStatistics(filteredTrades);
      ForecastSimulator.summary(rValues);

      // Etapa 3: Executando simulações de Monte Carlo
      state.simStage = 3;
      render();
      await yieldToPaint();
      const equity = getEquity();
      const target = getTargetValue();
      const risk = riskFor(state.profile);
      if (rValues.length > 0) {
        if (state.mode === 'target') {
          const s = ForecastSimulator.simulateTarget({ equity, riskPct: risk, rValues, target, runs: state.runs, maxTrades: 1200, seed: 20260907 });
          const horizon = Math.min(1200, Math.max(60, Math.ceil((s.tradeRange?.[1] || 250) / 20) * 20));
          const proxy = ForecastSimulator.simulateFixed({ equity, riskPct: risk, rValues, runs: state.runs, trades: horizon, target, seed: 20260907 });
          state.lastSnapshot = { bands: proxy.bands };
        } else {
          const s = ForecastSimulator.simulateFixed({ equity, riskPct: risk, rValues, trades: state.trades, target, runs: state.runs, seed: 20260907 });
          state.lastSnapshot = { bands: s.bands };
        }
      } else {
        state.lastSnapshot = { bands: [] };
      }

      // Etapa 4: Consolidando projeções e estatísticas
      state.simStage = 4;
      render();
      await yieldToPaint();

      state.isSimulating = false;
      state.simStage = 0;
      state.simSuccessAt = Date.now();
      render();
      setTimeout(() => {
        if (state.simSuccessAt && !state.isSimulating) {
          state.simSuccessAt = null;
          render();
        }
      }, 3600);
    } catch (err) {
      state.isSimulating = false;
      state.simStage = 0;
      state.simError = err?.message || 'Erro inesperado durante a simulação.';
      render();
    }
  }

  // Exportação da API no namespace global
  root.renderForecastSimulator = render;
  root.ForecastSimulatorController = {
    render,
    runSimulationAsync,
    getState: () => state,
    setSource: s => {
      if (s === 'real' || s === 'simulated') {
        state.source = s;
        render();
      }
    }
  };

  // Intercepta navegação do roteador `go(pageId)`
  if (typeof go === 'function') {
    const previousGo = go;
    go = function(id, extra) {
      previousGo(id, extra);
      if (id === 'forecast') {
        render();
      }
    };
  }

  // Auto-renderiza quando o DOM estiver pronto ou se a página já estiver ativa
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (document.getElementById('forecast')?.classList.contains('active')) {
        render();
      }
    });
  } else {
    if (document.getElementById('forecast')?.classList.contains('active')) {
      render();
    }
  }

})(typeof window !== 'undefined' ? window : globalThis);
