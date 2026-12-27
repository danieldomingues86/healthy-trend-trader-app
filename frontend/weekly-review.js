(() => {
  'use strict';

  const root = document.getElementById('weeklyReviewRoot');
  if (!root) return;

  const M = window.MonthlyReviewModel;
  const storage = window.healthyTrendWorkspace?.storage;

  let anchor = new Date();
  let initialPeriodSelected = false;
  let userSelectedPeriod = false;
  let isLoadingFinancial = false;
  let financialLoadError = '';
  let hasReceivedTrades = false;
  let expandedTradeIds = new Set();
  let activeChartPointIndex = null;
  let pinnedChartPointIndex = null;
  let lastSummary = null;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));

  const money = value => new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(value) || 0);

  const signedMoney = value => {
    const n = Number(value) || 0;
    if (n > 0) return `+${money(n)}`;
    return money(n);
  };

  const compactMoney = value => {
    const n = Number(value) || 0;
    const abs = Math.abs(n);
    const sign = n < 0 ? '-' : '';
    if (abs >= 1000000) {
      return `${sign}R$ ${(abs / 1000000).toFixed(1).replace('.', ',')} mi`;
    }
    if (abs >= 1000) {
      return `${sign}R$ ${(abs / 1000).toFixed(1).replace('.', ',')} mil`;
    }
    return `${sign}R$ ${Math.round(abs).toLocaleString('pt-BR')}`;
  };

  const percent = (value, decimals = 0) => `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(Number(value) || 0)}%`;

  const num = (value, decimals = 1) => new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(Number(value) || 0);

  function dateShortLabel(dayKeyValue) {
    if (!dayKeyValue) return '—';
    const d = M.dateFromKey(dayKeyValue);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  }

  function dateFullLabel(dayKeyValue) {
    if (!dayKeyValue) return '—';
    const d = M.dateFromKey(dayKeyValue);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function monthLabel(date) {
    const raw = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  function durationLabel(days) {
    if (days == null || !Number.isFinite(days)) return null;
    if (days < 1) {
      const hours = Math.max(1, Math.round(days * 24));
      return `${hours}h`;
    }
    const rounded = Math.round(days);
    return `${rounded} dia${rounded === 1 ? '' : 's'}`;
  }

  function readJournalSafe() {
    try {
      const raw = storage?.getItem('healthy-trend-journal-v2');
      if (!raw) return { records: [], error: '' };
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.records)) {
        return { records: [], error: 'Formato inesperado nos registros do Diário.' };
      }
      return { records: parsed.records, error: '' };
    } catch {
      return { records: [], error: 'Não foi possível ler os registros do Diário.' };
    }
  }

  function getTradesSource() {
    if (Array.isArray(window.synchronizedTrades)) return window.synchronizedTrades;
    if (typeof synchronizedTrades !== 'undefined' && Array.isArray(synchronizedTrades)) {
      return synchronizedTrades;
    }
    return [];
  }

  function selectLatestAvailablePeriod(allTrades, allJournalRecords) {
    if (initialPeriodSelected || userSelectedPeriod) return;
    const latest = M.findLatestAvailableDateKey(allTrades, allJournalRecords);
    if (!latest) return;
    anchor = M.dateFromKey(latest);
    initialPeriodSelected = true;
  }

  function renderLoadingSkeleton() {
    root.innerHTML = `<main class="weekly-review-page mr-page is-loading" aria-busy="true" aria-label="Carregando Revisão Mensal">
      <header class="mr-hero mr-skeleton-card">
        <div class="mr-hero-copy">
          <span class="mr-skeleton-line mr-sk-eyebrow"></span>
          <span class="mr-skeleton-line mr-sk-title"></span>
          <span class="mr-skeleton-line mr-sk-sub"></span>
        </div>
        <div class="mr-period mr-skeleton-pill"></div>
      </header>
      <section class="mr-kpi-grid" aria-hidden="true">
        <article class="mr-kpi-card mr-skeleton-card"><span class="mr-skeleton-line mr-sk-sm"></span><span class="mr-skeleton-line mr-sk-lg"></span><span class="mr-skeleton-line mr-sk-md"></span></article>
        <article class="mr-kpi-card mr-skeleton-card"><span class="mr-skeleton-line mr-sk-sm"></span><span class="mr-skeleton-line mr-sk-lg"></span><span class="mr-skeleton-line mr-sk-md"></span></article>
        <article class="mr-kpi-card mr-skeleton-card"><span class="mr-skeleton-line mr-sk-sm"></span><span class="mr-skeleton-line mr-sk-lg"></span><span class="mr-skeleton-line mr-sk-md"></span></article>
        <article class="mr-kpi-card mr-skeleton-card"><span class="mr-skeleton-line mr-sk-sm"></span><span class="mr-skeleton-line mr-sk-lg"></span><span class="mr-skeleton-line mr-sk-md"></span></article>
      </section>
      <section class="mr-card mr-skeleton-card mr-sk-chart" aria-hidden="true"></section>
      <section class="mr-insight-grid" aria-hidden="true">
        <article class="mr-card mr-skeleton-card mr-sk-block"></article>
        <article class="mr-card mr-skeleton-card mr-sk-block"></article>
      </section>
    </main>`;
  }

  function renderAvailabilityStrip(availability) {
    const pills = [
      `${availability.closedTrades} ${availability.closedTrades === 1 ? 'operação encerrada' : 'operações encerradas'}`,
      `${availability.journalRecords} ${availability.journalRecords === 1 ? 'registro no Diário' : 'registros no Diário'}`,
      `${availability.behavioralRecords} com contexto comportamental`,
      `${availability.linkedLearnings} ${availability.linkedLearnings === 1 ? 'aprendizado vinculado' : 'aprendizados vinculados'}`
    ];
    return `<div class="mr-availability-strip" aria-label="Disponibilidade de dados no período">
      ${pills.map(text => `<span class="mr-avail-pill">${esc(text)}</span>`).join('')}
    </div>`;
  }

  function renderKpis(summary, journalError) {
    const { financial, rareTrades, behavior, comparison, sample } = summary;
    const tradeCount = financial.tradeCount;

    // KPI 1 — Resultado realizado
    const kpi1Tone = tradeCount === 0 ? 'neutral' : financial.tone;
    const kpi1Prefix = financial.totalRealized > 0 ? '▲ ' : (financial.totalRealized < 0 ? '▼ ' : '');
    let kpi1DeltaHtml = '';
    if (comparison.hasValidComparison) {
      const deltaClass = comparison.delta > 0 ? 'positive' : (comparison.delta < 0 ? 'negative' : 'neutral');
      kpi1DeltaHtml = `<div class="mr-kpi-meta ${deltaClass}">${esc(signedMoney(comparison.delta))} vs mês anterior</div>`;
    } else if (tradeCount > 0) {
      kpi1DeltaHtml = `<div class="mr-kpi-meta neutral">Sem base de comparação no mês anterior</div>`;
    } else {
      kpi1DeltaHtml = `<div class="mr-kpi-meta neutral">Nenhuma operação encerrada</div>`;
    }

    // KPI 2 — Taxa de acerto
    let kpi2Value = 'Sem amostra';
    let kpi2Tone = 'muted';
    let kpi2Sub = 'Nenhuma operação encerrada no período';
    let kpi2Meta = '';
    if (tradeCount > 0) {
      kpi2Value = percent(financial.winRate);
      kpi2Tone = 'default';
      const parts = [
        `${financial.wins} ganho${financial.wins === 1 ? '' : 's'}`,
        `${financial.losses} perda${financial.losses === 1 ? '' : 's'}`
      ];
      if (financial.breakevens > 0) {
        parts.push(`${financial.breakevens} em zero`);
      }
      kpi2Sub = parts.join(' · ');
      kpi2Meta = sample.status === 'limited'
        ? `${tradeCount} operação considerada · amostra limitada`
        : `${tradeCount} operações consideradas`;
    }

    // KPI 3 — Execução no Diário
    let kpi3Value = 'Sem registros';
    let kpi3Tone = 'muted';
    let kpi3Sub = 'Nenhum registro do Diário no período';
    let kpi3Meta = '';
    if (journalError) {
      kpi3Value = 'Indisponível';
      kpi3Tone = 'warn';
      kpi3Sub = 'Falha ao ler dados do Diário';
    } else if (behavior.execution.average !== null) {
      kpi3Value = `${num(behavior.execution.average, 1)} / 10`;
      kpi3Tone = 'default';
      kpi3Sub = `${behavior.execution.scoredCount} de ${behavior.execution.totalRecords} registro(s) avaliado(s)`;
      kpi3Meta = 'Média da nota técnica de execução';
    } else if (behavior.recordsCount > 0) {
      kpi3Value = 'Sem nota';
      kpi3Tone = 'muted';
      kpi3Sub = `${behavior.recordsCount} registro(s) sem nota de execução`;
      kpi3Meta = 'Ausência de nota não equivale a zero';
    }

    // KPI 4 — Rare Trades · A
    let kpi4Value = 'Sem amostra elegível';
    let kpi4Tone = 'muted';
    let kpi4Sub = tradeCount === 0
      ? 'Nenhuma operação encerrada no período'
      : 'Operações sem classificação de Rubric';
    let kpi4Meta = '';
    if (rareTrades.hasEligibleSample) {
      kpi4Value = `${rareTrades.count}/${rareTrades.eligibleCount}`;
      kpi4Tone = rareTrades.count > 0 ? 'gold' : 'default';
      kpi4Sub = `${percent(rareTrades.percentage)} da amostra elegível`;
      if (rareTrades.eligibleCount < rareTrades.totalTrades) {
        kpi4Meta = `${rareTrades.eligibleCount} de ${rareTrades.totalTrades} operação(ões) classificada(s)`;
      } else {
        kpi4Meta = `Critério oficial · Grade A`;
      }
    }

    return `<section class="mr-kpi-grid" aria-label="Indicadores principais do mês">
      <article class="mr-kpi-card">
        <div class="mr-kpi-top">
          <small>RESULTADO REALIZADO</small>
          ${tradeCount > 0 ? `<span class="mr-sample-chip is-${esc(sample.status)}">${esc(sample.label)}</span>` : ''}
        </div>
        <strong class="mr-kpi-value is-${kpi1Tone}" aria-label="Resultado realizado ${esc(money(financial.totalRealized))}">${kpi1Prefix}${esc(money(financial.totalRealized))}</strong>
        <span class="mr-kpi-sub">${tradeCount} ${tradeCount === 1 ? 'operação encerrada' : 'operações encerradas'}</span>
        ${kpi1DeltaHtml}
      </article>

      <article class="mr-kpi-card">
        <div class="mr-kpi-top">
          <small>TAXA DE ACERTO</small>
        </div>
        <strong class="mr-kpi-value is-${kpi2Tone} ${tradeCount === 0 ? 'is-text-val' : ''}">${esc(kpi2Value)}</strong>
        <span class="mr-kpi-sub">${esc(kpi2Sub)}</span>
        ${kpi2Meta ? `<div class="mr-kpi-meta neutral">${esc(kpi2Meta)}</div>` : ''}
      </article>

      <article class="mr-kpi-card">
        <div class="mr-kpi-top">
          <small>EXECUÇÃO NO DIÁRIO</small>
        </div>
        <strong class="mr-kpi-value is-${kpi3Tone} ${behavior.execution.average === null ? 'is-text-val' : ''}">${esc(kpi3Value)}</strong>
        <span class="mr-kpi-sub">${esc(kpi3Sub)}</span>
        ${kpi3Meta ? `<div class="mr-kpi-meta neutral">${esc(kpi3Meta)}</div>` : ''}
      </article>

      <article class="mr-kpi-card">
        <div class="mr-kpi-top">
          <small>RARE TRADES · A</small>
        </div>
        <strong class="mr-kpi-value is-${kpi4Tone} ${!rareTrades.hasEligibleSample ? 'is-text-val' : ''}">${esc(kpi4Value)}</strong>
        <span class="mr-kpi-sub">${esc(kpi4Sub)}</span>
        ${kpi4Meta ? `<div class="mr-kpi-meta neutral">${esc(kpi4Meta)}</div>` : ''}
      </article>
    </section>`;
  }

  function renderEvolutionSection(summary) {
    const { evolution, financial, sample } = summary;
    const points = evolution.points;

    if (!points.length) {
      return `<section class="mr-card mr-evolution-card" aria-labelledby="mr-evolution-title">
        <header class="mr-section-head">
          <div>
            <small>RESULTADO REALIZADO ACUMULADO</small>
            <h2 id="mr-evolution-title">Evolução do resultado acumulado</h2>
          </div>
          <span class="mr-section-note">Apenas operações encerradas no mês</span>
        </header>
        <div class="mr-empty-state">
          <strong>Sem operações encerradas para construir a evolução deste mês.</strong>
          <p>Quando houver operações finalizadas neste período, o resultado financeiro realizado acumulado será exibido aqui em ordem cronológica.</p>
        </div>
      </section>`;
    }

    const W = 960;
    const H = 248;
    const padL = 82;
    const padR = 36;
    const padT = 26;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allYValues = [0, ...points.map(p => p.cumulativeResult)];
    let minY = Math.min(...allYValues);
    let maxY = Math.max(...allYValues);
    if (minY === maxY) {
      minY -= 100;
      maxY += 100;
    } else {
      const span = maxY - minY;
      const pad = span * 0.16;
      minY -= pad;
      maxY += pad;
    }

    const yOf = val => padT + ((maxY - val) / (maxY - minY)) * plotH;
    const zeroY = yOf(0);

    // 4 clean horizontal reference ticks including 0
    const rawTicks = [maxY, (maxY + minY) / 2, minY];
    if (!rawTicks.some(t => Math.abs(t) < (maxY - minY) * 0.08)) {
      rawTicks.push(0);
    }
    const ticks = rawTicks
      .sort((a, b) => b - a)
      .filter((t, i, arr) => i === 0 || Math.abs(yOf(t) - yOf(arr[i - 1])) > 26);

    const endTone = financial.totalRealized > 0 ? 'positive' : (financial.totalRealized < 0 ? 'negative' : 'neutral');
    const strokeVar = endTone === 'positive'
      ? 'var(--mr-good)'
      : (endTone === 'negative' ? 'var(--mr-bad)' : 'var(--mr-gold)');

    let coords = [];
    let pathHtml = '';

    if (points.length === 1) {
      // Amostra de 1 operação: segmento limpo da origem (0) ao único ponto — sem inventar curva nem volatilidade.
      const xStart = padL + plotW * 0.24;
      const xEnd = padL + plotW * 0.72;
      const yEnd = yOf(points[0].cumulativeResult);
      coords = [{ ...points[0], x: xEnd, y: yEnd }];
      pathHtml = `
        <line x1="${xStart.toFixed(1)}" y1="${zeroY.toFixed(1)}" x2="${xEnd.toFixed(1)}" y2="${yEnd.toFixed(1)}" class="mr-chart-line is-single" stroke="${strokeVar}" />
        <line x1="${xEnd.toFixed(1)}" y1="${zeroY.toFixed(1)}" x2="${xEnd.toFixed(1)}" y2="${yEnd.toFixed(1)}" class="mr-chart-stem" stroke="${strokeVar}" />
        <circle cx="${xStart.toFixed(1)}" cy="${zeroY.toFixed(1)}" r="3.5" class="mr-chart-origin-dot" />
        <text x="${xStart.toFixed(1)}" y="${H - 14}" text-anchor="middle" class="mr-chart-xlabel">Base (R$ 0)</text>
      `;
    } else {
      const totalSteps = points.length;
      const xStart = padL;
      const stepX = plotW / totalSteps;
      coords = points.map((p, idx) => ({
        ...p,
        x: xStart + stepX * (idx + 1),
        y: yOf(p.cumulativeResult)
      }));

      const polylineCoords = [
        `${xStart.toFixed(1)},${zeroY.toFixed(1)}`,
        ...coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      ].join(' ');

      const areaPath = [
        `M ${xStart.toFixed(1)} ${zeroY.toFixed(1)}`,
        ...coords.map(c => `L ${c.x.toFixed(1)} ${c.y.toFixed(1)}`),
        `L ${coords[coords.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)}`,
        'Z'
      ].join(' ');

      pathHtml = `
        <defs>
          <linearGradient id="mrEvolutionGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${strokeVar}" stop-opacity="0.22"></stop>
            <stop offset="100%" stop-color="${strokeVar}" stop-opacity="0.01"></stop>
          </linearGradient>
        </defs>
        <path d="${areaPath}" fill="url(#mrEvolutionGrad)" class="mr-chart-area" />
        <polyline points="${polylineCoords}" fill="none" stroke="${strokeVar}" class="mr-chart-line" />
        <circle cx="${xStart.toFixed(1)}" cy="${zeroY.toFixed(1)}" r="3.5" class="mr-chart-origin-dot" />
        <text x="${xStart.toFixed(1)}" y="${H - 14}" text-anchor="start" class="mr-chart-xlabel">Início</text>
      `;
    }

    const labelStep = points.length > 10 ? Math.ceil(points.length / 8) : 1;
    const markersHtml = coords.map((c, idx) => {
      const isLast = idx === coords.length - 1;
      const showXLabel = isLast || idx === 0 || idx % labelStep === 0;
      const nodeTone = c.individualResult > 0 ? 'is-win' : (c.individualResult < 0 ? 'is-loss' : 'is-flat');
      const isSelected = activeChartPointIndex === idx;
      const ariaText = `Operação ${c.index}: ${c.ticker}, encerrada em ${dateFullLabel(c.closedDayKey)}, resultado individual ${signedMoney(c.individualResult)}, acumulado ${money(c.cumulativeResult)}`;

      return `<g class="mr-chart-point ${nodeTone} ${isLast ? 'is-final' : ''} ${isSelected ? 'is-active' : ''}"
                 data-chart-idx="${idx}"
                 tabindex="0"
                 role="button"
                 aria-label="${esc(ariaText)}">
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="16" class="mr-chart-hit" />
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isLast ? 6 : 4.8}" class="mr-chart-dot" />
        ${isLast ? `<g class="mr-chart-final-badge">
          <text x="${Math.min(W - padR, c.x).toFixed(1)}" y="${Math.max(16, c.y - 13).toFixed(1)}" text-anchor="${c.x > W - 130 ? 'end' : 'middle'}" class="mr-chart-final-text is-${endTone}">${esc(signedMoney(c.cumulativeResult))}</text>
        </g>` : ''}
        ${showXLabel ? `<text x="${c.x.toFixed(1)}" y="${H - 14}" text-anchor="middle" class="mr-chart-xlabel">${esc(c.ticker)} · ${esc(dateShortLabel(c.closedDayKey))}</text>` : ''}
      </g>`;
    }).join('');

    const summaryStatsHtml = points.length >= 2
      ? `<div class="mr-evolution-stats">
          <div><small>FINAL ACUMULADO</small><b class="is-${endTone}">${esc(signedMoney(evolution.finalCumulative))}</b></div>
          <div><small>MAIOR ACUMULADO</small><b>${esc(signedMoney(evolution.peak))}</b></div>
          <div><small>MENOR ACUMULADO</small><b>${esc(signedMoney(evolution.trough))}</b></div>
          <div><small>OPERAÇÕES</small><b>${points.length}</b></div>
        </div>`
      : `<div class="mr-evolution-stats">
          <div><small>FINAL ACUMULADO</small><b class="is-${endTone}">${esc(signedMoney(evolution.finalCumulative))}</b></div>
          <div><small>AMOSTRA</small><b>1 operação · sem curva inferida</b></div>
        </div>`;

    const activePoint = activeChartPointIndex != null && points[activeChartPointIndex]
      ? points[activeChartPointIndex]
      : null;

    return `<section class="mr-card mr-evolution-card" aria-labelledby="mr-evolution-title">
      <header class="mr-section-head">
        <div>
          <small>RESULTADO REALIZADO ACUMULADO</small>
          <h2 id="mr-evolution-title">Evolução do resultado acumulado</h2>
        </div>
        ${summaryStatsHtml}
      </header>

      <div class="mr-chart-stage" data-chart-stage>
        <svg class="mr-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Gráfico de resultado financeiro realizado acumulado no mês, finalizando em ${esc(money(evolution.finalCumulative))} após ${points.length} operação(ões)">
          ${ticks.map(t => {
            const y = yOf(t);
            const isZero = Math.abs(t) < 0.005;
            return `<g class="mr-chart-grid-row ${isZero ? 'is-zero' : ''}">
              <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" class="${isZero ? 'mr-chart-zero-line' : 'mr-chart-grid-line'}" />
              <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="mr-chart-ylabel">${esc(isZero ? 'R$ 0' : compactMoney(t))}</text>
            </g>`;
          }).join('')}
          ${!ticks.some(t => Math.abs(t) < 0.005) ? `<line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" class="mr-chart-zero-line" />` : ''}
          ${pathHtml}
          ${markersHtml}
        </svg>

        <div class="mr-chart-tooltip ${activePoint ? 'is-visible' : ''}" id="mrChartTooltip" role="status" aria-live="polite">
          ${activePoint ? renderTooltipInner(activePoint) : ''}
        </div>
      </div>

      <footer class="mr-evolution-foot">
        <span>Sequência cronológica por data de encerramento · considera exclusivamente o resultado financeiro realizado das operações encerradas no mês (sem posições abertas ou saldo patrimonial).</span>
        ${sample.status === 'limited' ? '<span class="mr-foot-warn">Amostra de 1 operação: exibindo apenas o ponto correspondente.</span>' : ''}
      </footer>
    </section>`;
  }

  function renderTooltipInner(point) {
    const indTone = point.individualResult > 0 ? 'positive' : (point.individualResult < 0 ? 'negative' : 'neutral');
    const cumTone = point.cumulativeResult > 0 ? 'positive' : (point.cumulativeResult < 0 ? 'negative' : 'neutral');
    return `<div class="mr-tt-head">
      <strong>#${point.index} · ${esc(point.ticker)}</strong>
      <span>${esc(dateFullLabel(point.closedDayKey))}</span>
    </div>
    <div class="mr-tt-meta">${esc(point.setupLabel)}${point.strategyLabel ? ` · ${esc(point.strategyLabel)}` : ''}</div>
    <div class="mr-tt-grid">
      <div><small>Resultado individual</small><b class="is-${indTone}">${esc(signedMoney(point.individualResult))}</b></div>
      <div><small>Acumulado até aqui</small><b class="is-${cumTone}">${esc(signedMoney(point.cumulativeResult))}</b></div>
    </div>`;
  }

  function renderInterpretationCard(summary) {
    const { interpretation, period } = summary;
    const factsHtml = interpretation.facts.length
      ? `<ul class="mr-interpretation-facts">${interpretation.facts.map(fact => `<li>${esc(fact)}</li>`).join('')}</ul>`
      : '';

    return `<article class="mr-card mr-interpretation-card is-tone-${esc(interpretation.tone)}" aria-labelledby="mr-reading-title">
      <div class="mr-interpretation-top">
        <small>LEITURA DO MÊS</small>
        <span class="mr-reading-badge is-${esc(interpretation.tone)}">${esc(interpretation.badge)}</span>
      </div>
      <h2 id="mr-reading-title">${esc(interpretation.title)}</h2>
      <p class="mr-interpretation-desc">${esc(interpretation.description)}</p>
      ${factsHtml}
      <footer class="mr-interpretation-foot">
        <span>${esc(monthLabel(period.start))} · interpretação baseada exclusivamente nos dados reais disponíveis</span>
      </footer>
    </article>`;
  }

  function renderBehaviorCard(summary, journalError) {
    const { behavior } = summary;

    if (journalError) {
      return `<article class="mr-card mr-behavior-card" aria-labelledby="mr-behavior-title">
        <header class="mr-behavior-head">
          <div>
            <small>COMPORTAMENTO E EXECUÇÃO</small>
            <h2 id="mr-behavior-title">O que o Diário registrou</h2>
          </div>
        </header>
        <div class="mr-error-inline" role="alert">
          <strong>Não foi possível carregar os dados do Diário.</strong>
          <p>${esc(journalError)} Os indicadores financeiros acima permanecem disponíveis.</p>
          <button type="button" class="mr-btn-secondary" data-action="retry-journal">Tentar novamente</button>
        </div>
      </article>`;
    }

    if (behavior.recordsCount === 0) {
      return `<article class="mr-card mr-behavior-card" aria-labelledby="mr-behavior-title">
        <header class="mr-behavior-head">
          <div>
            <small>COMPORTAMENTO E EXECUÇÃO</small>
            <h2 id="mr-behavior-title">O que o Diário registrou</h2>
          </div>
          <button type="button" class="mr-btn-ghost" data-period="journal">Abrir Diário →</button>
        </header>
        <div class="mr-empty-state is-compact">
          <strong>Ainda não existem registros comportamentais neste mês.</strong>
          <p>Registre suas emoções, decisões e disciplina operacional no Diário para construir uma análise mais completa da sua evolução.</p>
          <button type="button" class="mr-btn-secondary" data-period="journal">Registrar no Diário →</button>
        </div>
      </article>`;
    }

    // 1. Registros com ponto de atenção
    let attentionValue = 'Sem registro';
    let attentionTone = 'neutral';
    let attentionDetail = 'Nenhum registro com avaliação comportamental preenchida';
    if (behavior.attention.evaluatedCount > 0) {
      if (behavior.attention.count > 0) {
        attentionValue = `${behavior.attention.count} para revisar`;
        attentionTone = 'warning';
        const parts = [];
        if (behavior.attention.planDeviationCount > 0) {
          parts.push(`${behavior.attention.planDeviationCount} desvio(s) de plano`);
        }
        if (behavior.attention.emotionalImpactCount > 0) {
          parts.push(`${behavior.attention.emotionalImpactCount} interferência(s) emocional(is)`);
        }
        attentionDetail = parts.join(' · ');
      } else {
        attentionValue = 'Nenhum registrado';
        attentionTone = 'positive';
        attentionDetail = `Em ${behavior.attention.evaluatedCount} registro(s) avaliado(s)`;
      }
    }

    // 2. Emoção mais recorrente
    let emotionValue = 'Sem registro';
    let emotionDetail = 'Nenhuma emoção selecionada no período';
    if (behavior.emotions.top.length === 1) {
      emotionValue = behavior.emotions.top[0];
      emotionDetail = `${behavior.emotions.topCount}× em ${behavior.emotions.recordsWithEmotions} registro(s)`;
    } else if (behavior.emotions.top.length > 1) {
      emotionValue = behavior.emotions.top.join(' · ');
      emotionDetail = `Empate (${behavior.emotions.topCount}× cada)`;
    }

    // 3. Plano respeitado
    let planValue = 'Sem registro';
    let planTone = 'neutral';
    let planDetail = 'Campo de respeito ao plano não preenchido';
    if (behavior.plan.answeredCount > 0) {
      planValue = `${behavior.plan.yes}/${behavior.plan.answeredCount}`;
      const pctText = percent(behavior.plan.respectedPct);
      planTone = behavior.plan.yes === behavior.plan.answeredCount
        ? 'positive'
        : (behavior.plan.no > 0 ? 'warning' : 'neutral');
      planDetail = `${pctText} dos registros avaliados`;
      if (behavior.plan.answeredCount < behavior.plan.totalRecords) {
        planDetail += ` (${behavior.plan.answeredCount} de ${behavior.plan.totalRecords} com resposta)`;
      }
    }

    return `<article class="mr-card mr-behavior-card" aria-labelledby="mr-behavior-title">
      <header class="mr-behavior-head">
        <div>
          <small>COMPORTAMENTO E EXECUÇÃO</small>
          <h2 id="mr-behavior-title">O que o Diário registrou</h2>
        </div>
        <button type="button" class="mr-btn-ghost" data-period="journal">Abrir Diário →</button>
      </header>
      <dl class="mr-behavior-list">
        <div class="mr-behavior-row">
          <div>
            <dt>Registros com ponto de atenção</dt>
            <span class="mr-behavior-sub">${esc(attentionDetail)}</span>
          </div>
          <dd class="is-${attentionTone}">${esc(attentionValue)}</dd>
        </div>
        <div class="mr-behavior-row">
          <div>
            <dt>Emoção mais recorrente</dt>
            <span class="mr-behavior-sub">${esc(emotionDetail)}</span>
          </div>
          <dd class="is-neutral">${esc(emotionValue)}</dd>
        </div>
        <div class="mr-behavior-row">
          <div>
            <dt>Plano respeitado</dt>
            <span class="mr-behavior-sub">${esc(planDetail)}</span>
          </div>
          <dd class="is-${planTone}">${esc(planValue)}</dd>
        </div>
      </dl>
    </article>`;
  }

  function renderTradesSection(summary) {
    const trades = summary.trades;

    if (!trades.length) {
      return `<section class="mr-card mr-trades-card" aria-labelledby="mr-trades-title">
        <header class="mr-section-head">
          <div>
            <small>OPERAÇÕES DO PERÍODO</small>
            <h2 id="mr-trades-title">Operações que geraram este resultado</h2>
          </div>
          <button type="button" class="mr-btn-secondary" data-period="journal">Abrir Diário →</button>
        </header>
        <div class="mr-empty-state">
          <strong>Nenhuma operação encerrada neste período.</strong>
          <p>As operações encerradas serão apresentadas aqui e comporão os indicadores da Revisão Mensal.</p>
        </div>
      </section>`;
    }

    const rowsHtml = trades.map(trade => {
      const idStr = String(trade.id);
      const isExpanded = expandedTradeIds.has(idStr);
      const resultTone = trade.result > 0 ? 'positive' : (trade.result < 0 ? 'negative' : 'neutral');
      const resultSignSymbol = trade.result > 0 ? '▲' : (trade.result < 0 ? '▼' : '•');
      const gradeLabel = trade.grade || '—';
      const gradeClass = trade.grade ? `grade-${trade.grade.toLowerCase()}` : 'grade-none';

      const detailItems = [];
      if (trade.entryPrice !== null) detailItems.push(['Entrada', money(trade.entryPrice)]);
      if (trade.quantity !== null) detailItems.push(['Quantidade', `${Math.round(trade.quantity).toLocaleString('pt-BR')} un.`]);
      if (trade.initialRisk !== null) detailItems.push(['Risco assumido', money(trade.initialRisk)]);
      if (trade.rMultiple !== null) detailItems.push(['Relação risco/retorno', `${trade.rMultiple >= 0 ? '+' : ''}${num(trade.rMultiple, 2)}R`]);
      if (trade.returnPct !== null) detailItems.push(['Retorno s/ alocado', `${trade.returnPct >= 0 ? '+' : ''}${num(trade.returnPct, 2)}%`]);
      const dur = durationLabel(trade.durationDays);
      if (dur) detailItems.push(['Duração', dur]);
      if (trade.partialsCount > 0) detailItems.push(['Parciais', String(trade.partialsCount)]);

      const hasDetails = detailItems.length > 0;

      return `<article class="mr-trade-item ${isExpanded ? 'is-expanded' : ''}" data-trade-row="${esc(idStr)}">
        <div class="mr-trade-row">
          <div class="mr-trade-main">
            <span class="mr-play-symbol" aria-hidden="true">${esc(trade.ticker.slice(0, 6))}</span>
            <div class="mr-trade-identity">
              <div class="mr-trade-title-line">
                <strong>${esc(trade.ticker)}</strong>
                <span class="mr-trade-setup">${esc(trade.setupLabel)}</span>
                ${trade.strategyLabel ? `<span class="mr-trade-strategy">${esc(trade.strategyLabel)}</span>` : ''}
              </div>
              <div class="mr-trade-meta-line">
                <span>${trade.direction === 'short' ? 'Short' : 'Long'}</span>
                <span aria-hidden="true">·</span>
                <span>Encerrado em ${esc(dateFullLabel(trade.closedDayKey))}</span>
                ${trade.rMultiple !== null ? `<span aria-hidden="true">·</span><span class="mr-trade-r is-${resultTone}">${trade.rMultiple >= 0 ? '+' : ''}${num(trade.rMultiple, 2)}R</span>` : ''}
              </div>
            </div>
          </div>

          <div class="mr-trade-right">
            <span class="mr-grade-chip ${gradeClass} ${trade.isRareTrade ? 'is-rare' : ''}" title="Classificação Rubric">${esc(gradeLabel)}</span>
            <strong class="mr-trade-pnl is-${resultTone}">
              <span class="mr-pnl-dir" aria-hidden="true">${resultSignSymbol}</span>${esc(signedMoney(trade.result))}
            </strong>
            <div class="mr-trade-actions">
              ${hasDetails ? `<button type="button" class="mr-btn-detail" data-toggle-detail="${esc(idStr)}" aria-expanded="${isExpanded ? 'true' : 'false'}">${isExpanded ? 'Ocultar' : 'Detalhes'}</button>` : ''}
              <button type="button" class="mr-btn-position" data-position-id="${esc(idStr)}">Ver posição →</button>
            </div>
          </div>
        </div>
        ${hasDetails && isExpanded ? `<div class="mr-trade-details">
          ${detailItems.map(([label, val]) => `<div><small>${esc(label)}</small><b>${esc(val)}</b></div>`).join('')}
        </div>` : ''}
      </article>`;
    }).join('');

    return `<section class="mr-card mr-trades-card" aria-labelledby="mr-trades-title">
      <header class="mr-section-head">
        <div>
          <small>OPERAÇÕES DO PERÍODO · ${trades.length} ENCERRADA${trades.length === 1 ? '' : 'S'}</small>
          <h2 id="mr-trades-title">Operações que geraram este resultado</h2>
        </div>
        <button type="button" class="mr-btn-secondary" data-period="journal">Abrir Diário →</button>
      </header>
      <div class="mr-trades-list">${rowsHtml}</div>
    </section>`;
  }

  function renderLearningsSection(summary, journalError) {
    const learnings = summary.linkedLearnings;

    if (journalError) {
      return `<section class="mr-card mr-learnings-card" aria-labelledby="mr-learnings-title">
        <header class="mr-section-head">
          <div>
            <small>REFLEXÃO E EVOLUÇÃO</small>
            <h2 id="mr-learnings-title">Aprendizados vinculados</h2>
          </div>
        </header>
        <div class="mr-empty-state is-compact">
          <strong>Anotações do Diário temporariamente indisponíveis.</strong>
          <p>Tente recarregar os dados do Diário para consultar os aprendizados vinculados às operações deste mês.</p>
          <button type="button" class="mr-btn-secondary" data-action="retry-journal">Tentar novamente</button>
        </div>
      </section>`;
    }

    if (!learnings.length) {
      return `<section class="mr-card mr-learnings-card" aria-labelledby="mr-learnings-title">
        <header class="mr-section-head">
          <div>
            <small>REFLEXÃO E EVOLUÇÃO</small>
            <h2 id="mr-learnings-title">Aprendizados vinculados</h2>
          </div>
          <button type="button" class="mr-btn-secondary" data-period="journal">Abrir Diário →</button>
        </header>
        <div class="mr-empty-state">
          <strong>Nenhum aprendizado vinculado a estas operações.</strong>
          <p>Conecte suas anotações do Diário às operações para construir um histórico de decisões e aprendizados.</p>
          <button type="button" class="mr-btn-secondary" data-period="journal">Conectar no Diário →</button>
        </div>
      </section>`;
    }

    const cardsHtml = learnings.map(item => {
      const resultTone = item.tradeResult > 0 ? 'positive' : (item.tradeResult < 0 ? 'negative' : 'neutral');
      return `<article class="mr-learning-item">
        <header class="mr-learning-meta">
          <span class="mr-learning-type">${esc(item.sourceType)}</span>
          <time>${esc(dateFullLabel(item.recordDate))}</time>
        </header>
        <h3>${esc(item.title)}</h3>
        <p>${esc(item.body)}</p>
        <footer class="mr-learning-foot">
          <span class="mr-learning-trade-chip">
            <b>${esc(item.tradeTicker)}</b>
            <em class="is-${resultTone}">${esc(signedMoney(item.tradeResult))}</em>
          </span>
          <button type="button" class="mr-btn-link" data-journal-record-id="${esc(item.recordId || '')}">Abrir anotação →</button>
        </footer>
      </article>`;
    }).join('');

    return `<section class="mr-card mr-learnings-card" aria-labelledby="mr-learnings-title">
      <header class="mr-section-head">
        <div>
          <small>REFLEXÃO E EVOLUÇÃO · ${learnings.length} VÍNCULO${learnings.length === 1 ? '' : 'S'}</small>
          <h2 id="mr-learnings-title">Aprendizados vinculados</h2>
        </div>
        <button type="button" class="mr-btn-secondary" data-period="journal">Abrir Diário →</button>
      </header>
      <div class="mr-learnings-grid">${cardsHtml}</div>
    </section>`;
  }

  function renderFinancialErrorState(period) {
    root.innerHTML = `<main class="weekly-review-page mr-page">
      <header class="mr-hero">
        <div class="mr-hero-copy">
          <span class="mr-eyebrow">REVISÃO MENSAL · DADOS REAIS</span>
          <h1>O processo aparece quando você olha a amostra.</h1>
          <p>Trades encerrados e registros do Diário reunidos para transformar execução em aprendizado.</p>
        </div>
        <div class="mr-period" role="group" aria-label="Navegação de período mensal">
          <button type="button" data-period="previous" aria-label="Mês anterior">‹</button>
          <div class="mr-period-label"><small>PERÍODO ANALISADO</small><b>${esc(monthLabel(period.start))}</b></div>
          <button type="button" data-period="next" aria-label="Próximo mês" disabled aria-disabled="true">›</button>
        </div>
      </header>
      <section class="mr-card mr-error-panel" role="alert">
        <small>FALHA NO CARREGAMENTO FINANCEIRO</small>
        <h2>Não foi possível carregar as operações deste período.</h2>
        <p>${esc(financialLoadError || 'Verifique sua conexão e tente atualizar os dados financeiros.')}</p>
        <button type="button" class="mr-btn-primary" data-action="retry-financial">Tentar novamente</button>
      </section>
    </main>`;
  }

  function openOriginalPosition(positionId) {
    if (!positionId) return;
    const workspace = window.TradeAnalysisWorkspace || window.TradeAnatomyWorkspace;
    const anatomyModel = window.TradeAnatomyModel;

    if (workspace && typeof workspace.openFromList === 'function' && lastSummary?.trades?.length) {
      const items = lastSummary.trades.map(item => {
        if (anatomyModel && typeof anatomyModel.analyzeTrade === 'function' && item.raw) {
          return anatomyModel.analyzeTrade(item.raw);
        }
        return {
          id: item.id,
          trade: item.raw || { id: item.id, ticker: item.ticker },
          symbol: item.ticker,
          direction: item.direction,
          setup: item.setupLabel,
          triggerLabel: item.setupLabel,
          grade: item.grade,
          result: item.result,
          r: item.rMultiple,
          initialRisk: item.initialRisk,
          closedAt: item.closedTimestamp ? new Date(item.closedTimestamp) : new Date(NaN)
        };
      });
      workspace.openFromList({
        items,
        selectedId: positionId,
        listLabel: `Revisão Mensal · ${monthLabel(lastSummary.period.start)}`,
        itemTerm: 'Operação',
        mode: 'list'
      });
      return;
    }

    if (typeof window.openPositionFromJournal === 'function') {
      window.openPositionFromJournal(positionId);
    }
  }

  function openOriginalJournalRecord(recordId, monthKey) {
    if (recordId && typeof window.openJournalRecord === 'function') {
      const opened = window.openJournalRecord(recordId);
      if (opened) return;
    }
    if (monthKey && typeof window.openJournalForMonth === 'function') {
      if (window.openJournalForMonth(monthKey)) return;
    }
    if (typeof window.go === 'function') window.go('journal');
  }

  function updateChartTooltip(index) {
    const tooltip = root.querySelector('#mrChartTooltip');
    const stage = root.querySelector('[data-chart-stage]');
    if (!tooltip || !stage || !lastSummary?.evolution?.points?.length) return;

    root.querySelectorAll('.mr-chart-point').forEach(node => {
      node.classList.toggle('is-active', Number(node.dataset.chartIdx) === index);
    });

    if (index == null || !lastSummary.evolution.points[index]) {
      activeChartPointIndex = null;
      tooltip.classList.remove('is-visible');
      tooltip.innerHTML = '';
      return;
    }

    activeChartPointIndex = index;
    const point = lastSummary.evolution.points[index];
    tooltip.innerHTML = renderTooltipInner(point);
    tooltip.classList.add('is-visible');

    const pointEl = root.querySelector(`.mr-chart-point[data-chart-idx="${index}"] .mr-chart-dot`);
    if (pointEl) {
      const stageRect = stage.getBoundingClientRect();
      const dotRect = pointEl.getBoundingClientRect();
      const relX = dotRect.left + dotRect.width / 2 - stageRect.left;
      const clampedX = Math.max(115, Math.min(stageRect.width - 115, relX));
      tooltip.style.left = `${clampedX}px`;
    }
  }

  async function retryFinancialLoad() {
    if (!window.healthyTrendApi?.isAuthenticated()) {
      financialLoadError = '';
      render();
      return;
    }
    isLoadingFinancial = true;
    financialLoadError = '';
    renderLoadingSkeleton();
    try {
      const response = await window.healthyTrendApi.request('/api/trades');
      const trades = Array.isArray(response?.trades) ? response.trades : [];
      window.synchronizedTrades = trades;
      hasReceivedTrades = true;
      isLoadingFinancial = false;
      render();
    } catch (err) {
      isLoadingFinancial = false;
      financialLoadError = err?.message || 'Erro de comunicação ao recuperar as operações.';
      render();
    }
  }

  async function retryJournalLoad() {
    if (window.healthyTrendWorkspace && typeof window.healthyTrendWorkspace.hydrate === 'function') {
      try {
        await window.healthyTrendWorkspace.hydrate();
      } catch (_) {}
    }
    render();
  }

  function render() {
    if (!M) return;

    const allTrades = getTradesSource();
    if (allTrades.length > 0) hasReceivedTrades = true;

    const isAuth = Boolean(window.healthyTrendApi?.isAuthenticated?.());
    const workspaceReady = Boolean(window.healthyTrendWorkspace?.ready?.());

    if (isLoadingFinancial) {
      renderLoadingSkeleton();
      return;
    }

    if (financialLoadError) {
      renderFinancialErrorState(M.buildPeriodRange(anchor));
      return;
    }

    if (isAuth && !hasReceivedTrades && !workspaceReady && allTrades.length === 0) {
      renderLoadingSkeleton();
      return;
    }

    const { records: allJournalRecords, error: journalError } = readJournalSafe();
    selectLatestAvailablePeriod(allTrades, allJournalRecords);

    const summary = M.buildMonthlyReview({
      anchorDate: anchor,
      trades: allTrades,
      journalRecords: allJournalRecords,
      now: new Date()
    });
    lastSummary = summary;
    activeChartPointIndex = null;
    pinnedChartPointIndex = null;

    const { period, navigation, availability } = summary;
    const nextDisabled = !navigation.canGoNext;

    root.innerHTML = `<main class="weekly-review-page mr-page">
      <header class="mr-hero">
        <div class="mr-hero-copy">
          <span class="mr-eyebrow">REVISÃO MENSAL · DADOS REAIS</span>
          <h1>O processo aparece quando você olha a amostra.</h1>
          <p>Trades encerrados e registros do Diário reunidos para transformar execução em aprendizado.</p>
          ${renderAvailabilityStrip(availability)}
        </div>
        <div class="mr-period" role="group" aria-label="Navegação de período mensal">
          <button type="button" data-period="previous" aria-label="Mês anterior" title="Mês anterior">‹</button>
          <div class="mr-period-label">
            <small>PERÍODO ANALISADO</small>
            <b>${esc(monthLabel(period.start))}</b>
          </div>
          <button type="button" data-period="next" aria-label="Próximo mês" title="${nextDisabled ? 'Período futuro indisponível' : 'Próximo mês'}" ${nextDisabled ? 'disabled aria-disabled="true"' : ''}>›</button>
        </div>
      </header>

      ${renderKpis(summary, journalError)}

      ${renderEvolutionSection(summary)}

      <section class="mr-insight-grid" aria-label="Leitura mensal e comportamento operacional">
        ${renderInterpretationCard(summary)}
        ${renderBehaviorCard(summary, journalError)}
      </section>

      ${renderTradesSection(summary)}

      ${renderLearningsSection(summary, journalError)}
    </main>`;
  }

  function switchMonth(delta) {
    if (!M || !lastSummary) return;
    const candidate = M.shiftMonth(anchor, delta);
    if (delta > 0 && !M.canNavigateToMonth(candidate, lastSummary.navigation.maxNavigableMonthKey)) {
      return;
    }
    userSelectedPeriod = true;
    initialPeriodSelected = true;
    expandedTradeIds.clear();
    activeChartPointIndex = null;
    pinnedChartPointIndex = null;

    const pageEl = root.querySelector('.mr-page');
    if (pageEl) pageEl.classList.add('is-switching');

    anchor = candidate;
    window.requestAnimationFrame(() => {
      render();
    });
  }

  root.addEventListener('click', event => {
    const pointEl = event.target.closest('.mr-chart-point');
    if (pointEl) {
      const idx = Number(pointEl.dataset.chartIdx);
      pinnedChartPointIndex = pinnedChartPointIndex === idx ? null : idx;
      updateChartTooltip(pinnedChartPointIndex);
      return;
    }

    if (pinnedChartPointIndex !== null && !event.target.closest('#mrChartTooltip')) {
      pinnedChartPointIndex = null;
      updateChartTooltip(null);
    }

    const button = event.target.closest('button');
    if (!button) return;

    if (button.dataset.action === 'retry-financial') {
      retryFinancialLoad();
      return;
    }
    if (button.dataset.action === 'retry-journal') {
      retryJournalLoad();
      return;
    }
    if (button.dataset.period === 'journal') {
      const monthKey = lastSummary?.period?.monthKey || M.buildPeriodRange(anchor).monthKey;
      if (!window.openJournalForMonth?.(monthKey)) {
        if (typeof window.go === 'function') window.go('journal');
      }
      return;
    }
    if (button.dataset.journalRecordId !== undefined) {
      const monthKey = lastSummary?.period?.monthKey || M.buildPeriodRange(anchor).monthKey;
      openOriginalJournalRecord(button.dataset.journalRecordId, monthKey);
      return;
    }
    if (button.dataset.toggleDetail) {
      const id = button.dataset.toggleDetail;
      if (expandedTradeIds.has(id)) expandedTradeIds.delete(id);
      else expandedTradeIds.add(id);
      render();
      return;
    }
    if (button.dataset.positionId) {
      openOriginalPosition(button.dataset.positionId);
      return;
    }
    if (button.dataset.period === 'previous') {
      switchMonth(-1);
      return;
    }
    if (button.dataset.period === 'next') {
      if (!button.disabled) switchMonth(1);
    }
  });

  root.addEventListener('pointerover', event => {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    const pointEl = event.target.closest('.mr-chart-point');
    if (pointEl) {
      updateChartTooltip(Number(pointEl.dataset.chartIdx));
    }
  });

  root.addEventListener('pointerleave', event => {
    if (event.target.closest && event.target.closest('[data-chart-stage]')) {
      updateChartTooltip(pinnedChartPointIndex);
    }
  }, true);

  root.addEventListener('focusin', event => {
    const pointEl = event.target.closest('.mr-chart-point');
    if (pointEl) {
      updateChartTooltip(Number(pointEl.dataset.chartIdx));
    }
  });

  root.addEventListener('keydown', event => {
    const pointEl = event.target.closest('.mr-chart-point');
    if (pointEl && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      const idx = Number(pointEl.dataset.chartIdx);
      pinnedChartPointIndex = pinnedChartPointIndex === idx ? null : idx;
      updateChartTooltip(pinnedChartPointIndex);
    }
  });

  window.renderWeeklyReview = render;

  const previousGo = window.go;
  if (typeof previousGo === 'function') {
    window.go = function (id, ...args) {
      previousGo(id, ...args);
      if (id === 'review') render();
    };
  }

  window.addEventListener('healthyTrend:workspaceLoaded', () => {
    render();
  });
  window.addEventListener('healthyTrend:tradesUpdated', () => {
    hasReceivedTrades = true;
    isLoadingFinancial = false;
    financialLoadError = '';
    render();
  });
  window.addEventListener('healthyTrend:authenticated', () => {
    window.setTimeout(() => {
      hasReceivedTrades = true;
      render();
    }, 600);
  });

  // Fallback de segurança para evitar skeleton infinito caso o usuário não tenha trades
  window.setTimeout(() => {
    if (!hasReceivedTrades) {
      hasReceivedTrades = true;
      render();
    }
  }, 1500);

  render();
})();
