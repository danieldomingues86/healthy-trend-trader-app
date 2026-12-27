/**
 * Healthy Trend Trader — System Quality Page Controller (#systemquality)
 * Controlador oficial da tela: Qualidade Estatística do Sistema (Dados & Performance).
 *
 * Princípios fundamentais:
 * - Utiliza estritamente os resultados reais dos trades encerrados (synchronizedTrades).
 * - Nunca incorpora nem se mistura com dados hipotéticos do Simulador.
 * - Suporta filtros de período (30d, 90d, 12m, todo o histórico).
 * - Sincroniza dinamicamente os 4 cards superiores, distribuição em R, Rolling SQN e interpretação.
 */

(function (root) {
  'use strict';

  const state = {
    period: 'all'
  };

  function getRootElement() {
    return document.getElementById('systemquality');
  }

  function getClosedTrades() {
    try {
      const allTrades = Array.isArray(root.synchronizedTrades) ? root.synchronizedTrades : [];
      const now = Date.now();
      const periodDays = Number(state.period || 0);

      return allTrades.filter(trade => {
        if (!trade || trade.status !== 'closed') return false;

        if (periodDays > 0) {
          const events = Array.isArray(trade.events) ? trade.events : [];
          const closeEvent = [...events].reverse().find(e => e.type === 'close');
          const closedAt = new Date(closeEvent?.at || trade.updated_at || trade.created_at || 0).getTime();
          if (closedAt < now - periodDays * 86400000) return false;
        }

        return true;
      });
    } catch (_) {
      return [];
    }
  }

  function bindChartTooltips(container) {
    if (!container) return;

    container.querySelectorAll('.sqn-svg-chart-container.has-chart').forEach(wrap => {
      const tooltip = wrap.querySelector('.sqn-chart-tooltip');
      if (!tooltip) return;

      const targets = wrap.querySelectorAll('[data-sqn-tip-title]');
      targets.forEach(target => {
        const positionTooltip = (evt) => {
          const rect = wrap.getBoundingClientRect();
          const relX = evt.clientX - rect.left;
          const relY = evt.clientY - rect.top;
          const flipLeft = relX > rect.width * 0.52;
          tooltip.style.left = `${Math.max(10, Math.min(rect.width - 10, relX))}px`;
          tooltip.style.top = `${Math.max(14, Math.min(rect.height - 14, relY - 12))}px`;
          tooltip.classList.toggle('is-flipped', flipLeft);
        };

        target.addEventListener('mouseenter', (evt) => {
          const title = target.getAttribute('data-sqn-tip-title') || '';
          const main = target.getAttribute('data-sqn-tip-main') || '';
          const sub = target.getAttribute('data-sqn-tip-sub') || '';
          const tone = target.getAttribute('data-sqn-tip-tone') || 'neutral';

          tooltip.innerHTML = '';
          const titleEl = document.createElement('div');
          titleEl.className = 'sqn-tip-title';
          titleEl.textContent = title;
          const mainEl = document.createElement('div');
          mainEl.className = `sqn-tip-main is-${tone}`;
          mainEl.textContent = main;
          tooltip.appendChild(titleEl);
          tooltip.appendChild(mainEl);
          if (sub) {
            const subEl = document.createElement('div');
            subEl.className = 'sqn-tip-sub';
            subEl.textContent = sub;
            tooltip.appendChild(subEl);
          }

          tooltip.hidden = false;
          positionTooltip(evt);
        });

        target.addEventListener('mousemove', positionTooltip);

        target.addEventListener('mouseleave', () => {
          tooltip.hidden = true;
        });
      });
    });
  }

  function bindEvents(container) {
    if (!container) return;

    container.querySelectorAll('[data-sqn-period]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const p = btn.dataset.sqnPeriod;
        if (p && state.period !== p) {
          state.period = p;
          renderSystemQualityPage();
        }
      });
    });

    bindChartTooltips(container);
  }

  function renderSystemQualityPage() {
    const rootEl = getRootElement();
    if (!rootEl) return;

    const sqnView = root.SystemQualityAnalytics;
    const sqnModel = root.SystemQualityAnalyticsModel;

    if (!sqnView || !sqnModel) {
      rootEl.innerHTML = `
        <div style="padding:40px;text-align:center;color:var(--sqn-text-muted, var(--muted, #475569));">
          Carregando módulos de inteligência estatística...
        </div>
      `;
      return;
    }

    const closed = getClosedTrades();
    const report = sqnModel.calculateSystemQualityAnalytics(closed);

    rootEl.innerHTML = sqnView.generateSystemQualityPageHtml(report, state.period);
    bindEvents(rootEl);
  }

  root.renderSystemQualityPage = renderSystemQualityPage;
  root.SystemQualityPageController = {
    render: renderSystemQualityPage,
    getState: () => ({ ...state }),
    setPeriod: (period) => {
      state.period = period;
      renderSystemQualityPage();
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
