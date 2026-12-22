/**
 * HEALTHY TREND TRADER — INTELIGÊNCIA DE CORRELAÇÃO (MODAL PREMIUM & CLIENTE REUTILIZÁVEL)
 *
 * Serviço reutilizável no navegador (window.CorrelationIntelligence) integrado ao
 * Passo 1 — Seleção do Ativo do Novo Trade via modal artístico de alto impacto.
 *
 * - Preventivo e educativo: avisa imediatamente ao selecionar ativo correlacionado,
 *   mas nunca bloqueia a operação nem altera a Trading Rubric.
 * - Fecha com 1 clique ("Entendi o risco — Continuar planejamento"), botão X, ESC ou backdrop.
 * - Mantém registro de auditoria da última avaliação exibida (getLastAuditRecord).
 */
(function (root) {
  'use strict';

  const DEFAULT_WINDOW_DAYS = 60;
  let lastEvaluation = null;
  let requestSeq = 0;
  let debounceTimer = null;
  let selectedWindowDays = DEFAULT_WINDOW_DAYS;
  let lastDismissedSignature = null;
  let escListenerBound = false;

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateBR(iso) {
    if (!iso || String(iso).length < 10) return '—';
    const s = String(iso).slice(0, 10);
    return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
  }

  function formatCoeff(val) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return 'N/D';
    return Number(val).toFixed(2).replace('.', ',');
  }

  function dimensionLabel(dim) {
    if (dim === 'statistical') return 'Correlação Estatística';
    if (dim === 'economic') return 'Exposição Econômica';
    if (dim === 'market') return 'Exposição de Mercado';
    return dim;
  }

  function getLocalOpenPositions() {
    const opp = root?.operationalState?.positions;
    if (!Array.isArray(opp)) return [];
    return opp
      .filter(p => p && !p.closed && p.status !== 'closed' && p.status !== 'encerrada' && Number(p.remaining ?? p.quantity ?? p.initialQty ?? 1) > 0)
      .map(p => ({
        id: p.id || p.databaseId || null,
        symbol: String(p.asset || p.ticker || p.symbol || '').trim().toUpperCase(),
        market: p.market || p.assetClass || '',
        direction: p.direction || 'long'
      }))
      .filter(p => p.symbol);
  }

  function buildLocalFallbackEvaluation(symbol, market, windowDays) {
    const Model = root.CorrelationIntelligenceModel;
    if (!Model || typeof Model.evaluateCandidateAgainstPortfolio !== 'function') return null;

    const sym = String(symbol || '').trim().toUpperCase();
    const openPositions = getLocalOpenPositions();
    if (!sym || openPositions.length === 0) {
      return Model.evaluateCandidateAgainstPortfolio({ symbol: sym, market }, [], { windowDays });
    }

    const BdrModel = root.BdrIntelligenceModel;
    const FutModel = root.FuturesContractsModel;

    const inferLocalProfile = (ticker, mktHint) => {
      const t = String(ticker || '').trim().toUpperCase();
      const isFut = String(mktHint || '').toLowerCase().includes('futur') || (FutModel && FutModel.isFuturesTicker?.(t));
      const isBdr = String(mktHint || '').toLowerCase().includes('bdr') || (BdrModel && BdrModel.isBdrTicker?.(t));
      if (isFut) {
        const prefix = FutModel?.extractContractPrefix?.(t) || t;
        const spec = FutModel?.resolveContractSpec?.(t);
        const cls = spec?.commodityClass || 'FINANCIAL';
        const factors = cls === 'LIVESTOCK' ? ['Pecuária', 'Commodities Agrícolas']
          : (cls === 'AGRICULTURAL' || cls === 'GRAINS' || cls === 'SOFTS') ? ['Commodities Agrícolas']
            : [spec?.name || prefix];
        return {
          symbol: t,
          underlyingSymbol: prefix,
          name: spec?.name || t,
          assetClass: 'FUTURES',
          market: 'Futuros',
          sector: spec?.commodityClassLabel || 'Futuros',
          industry: spec?.name || prefix,
          economicFactors: factors,
          originCountry: 'Brasil',
          benchmarkIndex: 'B3 Futuros',
          macroFactors: ['Derivativos B3', ...factors],
          candles: [],
          dataSource: 'Catálogo Local (offline)'
        };
      }
      if (isBdr || /^[A-Z]{1,5}$/.test(t)) {
        const rawCatalog = BdrModel?.BDR_CATALOG;
        const catalogList = Array.isArray(rawCatalog)
          ? rawCatalog
          : (rawCatalog && typeof rawCatalog === 'object' ? Object.values(rawCatalog) : []);
        const meta = BdrModel?.getBdrMetadata?.(t) ||
          catalogList.find(b => String(b?.underlyingSymbol || b?.usTicker || '').toUpperCase() === t) ||
          null;
        const rawCountry = meta?.originCountry || meta?.country || 'Estados Unidos';
        const originCountry = rawCountry === 'EUA' ? 'Estados Unidos' : rawCountry;
        return {
          symbol: t,
          underlyingSymbol: meta?.underlyingSymbol || meta?.usTicker || t,
          name: meta?.name || t,
          assetClass: isBdr ? 'BDR' : 'STOCK_US',
          market: isBdr ? 'BDR' : 'EUA',
          sector: meta?.sector || 'Mercado Internacional',
          industry: meta?.subsector || null,
          economicFactors: [],
          originCountry,
          benchmarkIndex: meta?.benchmarkName || meta?.benchmarkIndex || null,
          originCurrency: 'USD',
          macroFactors: isBdr ? ['Mercado Americano', 'Câmbio USD/BRL'] : ['Mercado Americano'],
          candles: [],
          dataSource: 'Catálogo Local BDR (offline)'
        };
      }
      return {
        symbol: t,
        underlyingSymbol: t.slice(0, 4),
        name: t,
        assetClass: /^[A-Z]{4}11$/.test(t) ? 'FII' : 'STOCK_BR',
        market: mktHint || 'Ações',
        originCountry: 'Brasil',
        benchmarkIndex: /^[A-Z]{4}11$/.test(t) ? 'IFIX' : 'IBOV',
        macroFactors: ['Mercado Brasileiro'],
        candles: [],
        dataSource: 'Sessão Local (sem histórico estatístico)'
      };
    };

    const candProfile = inferLocalProfile(sym, market);
    const openProfiles = openPositions.map(p => ({
      ...inferLocalProfile(p.symbol, p.market),
      positionId: p.id,
      direction: p.direction
    }));
    return Model.evaluateCandidateAgainstPortfolio(candProfile, openProfiles, { windowDays });
  }

  /**
   * Consulta o serviço centralizado de correlação (reutilizável por Novo Trade e Carteira & Risco).
   */
  async function evaluateCandidate({ symbol, market = '', windowDays = selectedWindowDays, thresholds = null, openPositions = null } = {}) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym || sym.length < 2) {
      lastEvaluation = null;
      return null;
    }

    const canCallApi = Boolean(root.healthyTrendApi?.request && root.healthyTrendApi?.isAuthenticated?.());
    if (canCallApi) {
      try {
        const res = await root.healthyTrendApi.request('/api/correlation/evaluate', {
          method: 'POST',
          body: {
            symbol: sym,
            market: market || '',
            windowDays,
            ...(thresholds ? { thresholds } : {}),
            ...(Array.isArray(openPositions) ? { openPositions } : {})
          }
        });
        if (res && typeof res === 'object') {
          lastEvaluation = res;
          return res;
        }
      } catch (err) {
        console.warn('[CorrelationIntelligence] Falha na consulta ao serviço de correlação:', err?.message || err);
      }
    }

    const fallback = buildLocalFallbackEvaluation(sym, market, windowDays);
    lastEvaluation = fallback;
    return fallback;
  }

  /**
   * Gera a arte SVG dinâmica de rede de correlação conectando o ativo selecionado às posições abertas.
   */
  function buildArtisticNetworkSvg(evaluation) {
    const isHigh = evaluation.overallLevel === 'HIGH';
    const accent = isHigh ? '#f87171' : '#f5b942';
    const accentDeep = isHigh ? '#dc2626' : '#d97706';
    const candSym = escapeHtml(evaluation.candidate?.symbol || 'ATIVO');
    const rels = (evaluation.relatedPositions || []).slice(0, 3);

    const nodes = rels.map((rel, idx) => {
      const total = rels.length;
      const y = total === 1 ? 66 : total === 2 ? (idx === 0 ? 34 : 98) : (idx === 0 ? 24 : idx === 1 ? 66 : 108);
      const coeff = rel.dimensions?.statistical?.status === 'AVAILABLE'
        ? `r ${formatCoeff(rel.dimensions.statistical.coefficient)}`
        : (rel.dimensions?.economic?.level !== 'LOW' ? 'Setor' : 'Mercado');
      return {
        symbol: escapeHtml(rel.symbol),
        coeff: escapeHtml(coeff),
        y
      };
    });

    const linesSvg = nodes.map(n => `
      <path d="M 104 66 C 165 66, 195 ${n.y}, 256 ${n.y}" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="5 4" opacity="0.82" />
      <rect x="155" y="${Math.round((66 + n.y) / 2) - 10}" width="54" height="20" rx="10" fill="#0b1f18" stroke="${accent}" stroke-width="1" />
      <text x="182" y="${Math.round((66 + n.y) / 2) + 4}" text-anchor="middle" fill="${accent}" font-size="10" font-weight="800" font-family="system-ui, sans-serif">${n.coeff}</text>
    `).join('');

    const rightNodesSvg = nodes.map(n => `
      <g>
        <rect x="256" y="${n.y - 16}" width="92" height="32" rx="16" fill="rgba(13, 35, 27, 0.96)" stroke="${accent}" stroke-width="1.5" />
        <circle cx="272" cy="${n.y}" r="4.5" fill="${accent}" />
        <text x="307" y="${n.y + 4}" text-anchor="middle" fill="#f2f7f4" font-size="11.5" font-weight="800" font-family="system-ui, sans-serif">${n.symbol}</text>
      </g>
    `).join('');

    return `
      <svg class="corr-modal-art-svg" viewBox="0 0 364 132" role="img" aria-label="Mapa visual de exposição correlacionada">
        <defs>
          <radialGradient id="corrPulseGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="${accent}" stop-opacity="0.34" />
            <stop offset="100%" stop-color="${accentDeep}" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="58" cy="66" r="50" fill="url(#corrPulseGrad)" />
        <circle cx="58" cy="66" r="36" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="3 4" opacity="0.45" />
        ${linesSvg}
        <g>
          <rect x="12" y="46" width="92" height="40" rx="20" fill="${accentDeep}" stroke="#fde68a" stroke-width="1.4" />
          <text x="58" y="64" text-anchor="middle" fill="#ffffff" font-size="12.5" font-weight="900" font-family="system-ui, sans-serif">${candSym}</text>
          <text x="58" y="77" text-anchor="middle" fill="rgba(255,255,255,0.85)" font-size="8.5" font-weight="700" font-family="system-ui, sans-serif">NOVO TRADE</text>
        </g>
        ${rightNodesSvg}
      </svg>
    `;
  }

  function ensureModalElement() {
    if (typeof document === 'undefined' || !document.body) return null;
    let overlay = document.getElementById('correlationAlertModalOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'correlationAlertModalOverlay';
      overlay.className = 'corr-modal-overlay';
      overlay.hidden = true;
      document.body.appendChild(overlay);
    }
    return overlay;
  }

  function closeModal({ markDismissed = true } = {}) {
    const overlay = document.getElementById('correlationAlertModalOverlay');
    if (overlay) {
      overlay.classList.remove('is-open');
      overlay.hidden = true;
      overlay.innerHTML = '';
    }
    if (markDismissed && lastEvaluation?.candidate?.symbol) {
      lastDismissedSignature = `${lastEvaluation.candidate.symbol}:${lastEvaluation.overallLevel}:${(lastEvaluation.relatedPositions || []).map(r => r.symbol).join(',')}`;
    }
  }

  /**
   * Abre o modal artístico de alerta de correlação sobre a tela.
   */
  function openModal(evaluation) {
    const overlay = ensureModalElement();
    if (!overlay) return;

    if (!evaluation || !evaluation.shouldAlert || !Array.isArray(evaluation.relatedPositions) || evaluation.relatedPositions.length === 0) {
      closeModal({ markDismissed: false });
      return;
    }

    const isHigh = evaluation.overallLevel === 'HIGH';
    const toneClass = isHigh ? 'corr-modal--high' : 'corr-modal--moderate';
    const levelLabel = isHigh ? 'ALTA CORRELAÇÃO' : 'CORRELAÇÃO MODERADA';
    const winDays = evaluation.config?.windowDays || selectedWindowDays;
    const dataAsOfText = formatDateBR(evaluation.dataQuality?.dataAsOf);
    const candSym = escapeHtml(evaluation.candidate?.symbol || '');
    const relTickers = evaluation.relatedPositions.slice(0, 3).map(r => r.symbol);
    const tickersText = relTickers.length > 1
      ? `${relTickers.slice(0, -1).join(', ')} e ${relTickers[relTickers.length - 1]}`
      : (relTickers[0] || '');
    const shortHeadline = isHigh
      ? 'Exposição correlacionada com sua carteira'
      : 'Exposição moderada com sua carteira';
    const shortSummary = `${candSym} compartilha exposição com ${escapeHtml(tickersText)}. Abrir esta posição pode aumentar a concentração de risco da carteira.`;

    const rowsHtml = evaluation.relatedPositions.map((rel) => {
      const stat = rel.dimensions?.statistical || {};
      const econ = rel.dimensions?.economic || {};
      const mkt = rel.dimensions?.market || {};

      const statText = stat.status === 'AVAILABLE'
        ? `<span class="corr-metric-pill">r = <strong>${escapeHtml(formatCoeff(stat.coefficient))}</strong> <small>(${escapeHtml(stat.alignedObservations)}d)</small></span>`
        : `<span class="corr-metric-pill is-muted">Estatística: <strong>N/D</strong></span>`;

      const staleHtml = stat.isStale
        ? `<span class="corr-stale-tag">Defasado (${escapeHtml(stat.staleDays)}d)</span>`
        : '';

      const tags = [];
      if (econ.sharedIndustry || econ.sharedSector) tags.push(econ.sharedIndustry || econ.sharedSector);
      else if (econ.sharedFactors?.length) tags.push(econ.sharedFactors[0]);
      if (mkt.sharedBenchmark) tags.push(mkt.sharedBenchmark);
      if (mkt.sharedCountry && mkt.sharedCountry !== 'Brasil') tags.push(mkt.sharedCountry);
      if (mkt.sharedMacroFactors?.includes('Câmbio USD/BRL')) tags.push('USD/BRL');
      if (tags.length === 0) {
        (rel.triggeredDimensions || []).forEach(d => tags.push(dimensionLabel(d)));
      }
      const uniqueTags = Array.from(new Set(tags)).slice(0, 4);

      return `
        <article class="corr-rel-item">
          <div class="corr-rel-head">
            <div class="corr-rel-asset">
              <strong class="corr-rel-ticker">${escapeHtml(rel.symbol)}</strong>
              <span class="corr-rel-name">${escapeHtml(rel.name !== rel.symbol ? rel.name : '')}</span>
            </div>
            <div class="corr-rel-badges">
              <span class="corr-rel-level corr-rel-level--${rel.level === 'HIGH' ? 'high' : 'moderate'}">${rel.level === 'HIGH' ? 'Alta' : 'Moderada'}</span>
              ${staleHtml}
            </div>
          </div>
          <div class="corr-rel-stat-row">
            ${statText}
            <div class="corr-rel-factors">
              ${uniqueTags.map(t => `<span class="corr-factor-pill">${escapeHtml(t)}</span>`).join('')}
            </div>
          </div>
        </article>
      `;
    }).join('');

    overlay.hidden = false;
    overlay.innerHTML = `
      <div class="corr-modal ${toneClass}" role="dialog" aria-modal="true" aria-labelledby="corrModalTitle">
        <div class="corr-modal-glow" aria-hidden="true"></div>
        <button type="button" class="corr-modal-close" data-corr-close="true" aria-label="Fechar aviso de correlação">✕</button>

        <header class="corr-modal-hero">
          <div class="corr-modal-hero-copy">
            <div class="corr-modal-eyebrow-row">
              <span class="corr-modal-eyebrow">ALERTA DE CORRELAÇÃO</span>
              <span class="corr-modal-badge">${escapeHtml(levelLabel)}</span>
            </div>
            <h2 id="corrModalTitle" class="corr-modal-title">${shortHeadline}</h2>
            <p class="corr-modal-msg">${shortSummary}</p>
          </div>
          <div class="corr-modal-art-wrap">
            ${buildArtisticNetworkSvg(evaluation)}
          </div>
        </header>

        <div class="corr-modal-body">
          <div class="corr-details-bar">
            <span class="corr-details-caption">
              Posições relacionadas (${evaluation.relatedPositions.length})
            </span>
            <label class="corr-window-picker">
              <span>Janela:</span>
              <select data-corr-window="true" aria-label="Janela histórica da correlação">
                <option value="60" ${Number(winDays) === 60 ? 'selected' : ''}>60 pregões</option>
                <option value="90" ${Number(winDays) === 90 ? 'selected' : ''}>90 pregões</option>
              </select>
            </label>
          </div>

          ${evaluation.dataQuality?.hasStaleData ? `
            <div class="corr-quality-warn">
              Histórico defasado (base ${escapeHtml(dataAsOfText)}).
            </div>
          ` : ''}

          <div class="corr-rel-list">${rowsHtml}</div>
        </div>

        <footer class="corr-modal-footer">
          <span class="corr-modal-gov-note">
            Aviso preventivo · Não bloqueia a operação nem altera a Rubric${dataAsOfText !== '—' ? ` · Base ${escapeHtml(dataAsOfText)}` : ''}.
          </span>
          <button type="button" class="corr-modal-cta" data-corr-close="true">
            Entendi — Continuar planejamento →
          </button>
        </footer>
      </div>
    `;

    requestAnimationFrame(() => overlay.classList.add('is-open'));

    overlay.querySelectorAll('[data-corr-close]').forEach(btn => {
      btn.addEventListener('click', () => closeModal({ markDismissed: true }));
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal({ markDismissed: true });
    });

    overlay.querySelector('[data-corr-window]')?.addEventListener('change', (e) => {
      const nextWin = Number(e.target.value) || DEFAULT_WINDOW_DAYS;
      selectedWindowDays = nextWin;
      lastDismissedSignature = null;
      refreshNovoTradeAlert({ immediate: true, forceOpen: true });
    });

    if (!escListenerBound && typeof document !== 'undefined') {
      escListenerBound = true;
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          const ov = document.getElementById('correlationAlertModalOverlay');
          if (ov && !ov.hidden) closeModal({ markDismissed: true });
        }
      });
    }
  }

  function isNovoTradePageActive() {
    if (typeof document === 'undefined') return false;
    const sec = document.getElementById('newtrade') || document.getElementById('trade');
    return Boolean(sec && sec.classList && sec.classList.contains('active'));
  }

  function refreshNovoTradeAlert({ immediate = false, forceOpen = false } = {}) {
    const run = async () => {
      const assetInput = document.getElementById('tradeAsset');
      const marketInput = document.getElementById('tradeMarket');
      if (!assetInput) return;

      // Remove qualquer resquício de slot inline legado caso exista
      document.getElementById('tradeCorrelationAlertSlot')?.remove();

      const symbol = String(assetInput.value || '').trim().toUpperCase();
      const market = String(marketInput?.value || '').trim();
      const isIncompleteBdr = market.toLowerCase().includes('bdr') &&
        root.BdrIntelligenceModel?.isBdrTicker &&
        !root.BdrIntelligenceModel.isBdrTicker(symbol);
      if (!symbol || symbol.length < 3 || isIncompleteBdr) {
        lastEvaluation = null;
        closeModal({ markDismissed: false });
        return;
      }

      const seq = ++requestSeq;
      const result = await evaluateCandidate({ symbol, market, windowDays: selectedWindowDays });
      if (seq !== requestSeq) return;

      try {
        root.dispatchEvent(new CustomEvent('healthyTrend:correlationEvaluated', { detail: result }));
      } catch (_) {}

      if (!result || !result.shouldAlert) {
        closeModal({ markDismissed: false });
        return;
      }

      const signature = `${result.candidate?.symbol}:${result.overallLevel}:${(result.relatedPositions || []).map(r => r.symbol).join(',')}`;
      if (!forceOpen && !isNovoTradePageActive()) return;
      if (!forceOpen && lastDismissedSignature === signature) return;

      openModal(result);
    };

    if (debounceTimer) clearTimeout(debounceTimer);
    if (immediate) {
      run();
    } else {
      debounceTimer = setTimeout(run, 260);
    }
  }

  function bindNovoTradeIntegration() {
    const assetInput = document.getElementById('tradeAsset');
    const marketInput = document.getElementById('tradeMarket');
    if (!assetInput || assetInput.dataset.correlationBound === 'true') return;
    assetInput.dataset.correlationBound = 'true';

    // Garante que nenhum slot inline exista no formulário
    document.getElementById('tradeCorrelationAlertSlot')?.remove();

    assetInput.addEventListener('change', () => {
      lastDismissedSignature = null;
      refreshNovoTradeAlert({ immediate: true });
    });
    assetInput.addEventListener('input', () => {
      lastDismissedSignature = null;
      refreshNovoTradeAlert({ immediate: false });
    });
    marketInput?.addEventListener('change', () => {
      lastDismissedSignature = null;
      refreshNovoTradeAlert({ immediate: false });
    });

    ['healthyTrend:tradesUpdated', 'healthyTrend:authenticated', 'healthyTrend:positionDeleted'].forEach(evt => {
      root.addEventListener(evt, () => {
        if (document.getElementById('tradeAsset')?.value && isNovoTradePageActive()) {
          refreshNovoTradeAlert({ immediate: false });
        }
      });
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => setTimeout(bindNovoTradeIntegration, 150));
    } else {
      setTimeout(bindNovoTradeIntegration, 150);
    }
  }

  root.CorrelationIntelligence = {
    evaluateCandidate,
    openModal,
    closeModal,
    refreshNovoTradeAlert,
    bindNovoTradeIntegration,
    getLastEvaluation: () => lastEvaluation,
    getLastAuditRecord: () => lastEvaluation?.auditRecord || null
  };
})(typeof window !== 'undefined' ? window : globalThis);
