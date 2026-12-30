/**
 * HEALTHY TREND TRADER — TELA SOBRE (INSTITUCIONAL)
 *
 * Narrativa visual:
 * IDENTIDADE → FILOSOFIA → MÉTODO → HISTÓRIA → AUTORIA → RODAPÉ
 *
 * Preserva links institucionais existentes e suporta exclusivamente
 * os temas Black e White com identidade preto, branco, grafite e dourado.
 */
(function (root) {
  'use strict';

  const ICONS = {
    brandMark: `<svg viewBox="0 0 72 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="aboutGoldBarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ecd998"/>
          <stop offset="50%" stop-color="#c8a84e"/>
          <stop offset="100%" stop-color="#9a7c30"/>
        </linearGradient>
      </defs>
      <path d="M12 56 V40 Q12 37 15 37 H19 Q22 37 22 40 V56 Z" fill="url(#aboutGoldBarGrad)"/>
      <path d="M27 56 V28 Q27 25 30 25 H34 Q37 25 37 28 V56 Z" fill="url(#aboutGoldBarGrad)"/>
      <path d="M42 56 V16 Q42 13 45 13 H49 Q52 13 52 16 V56 Z" fill="url(#aboutGoldBarGrad)"/>
      <path d="M6 46 Q28 32 58 10" stroke="url(#aboutGoldBarGrad)" stroke-width="4.5" stroke-linecap="round"/>
      <polygon points="56,6 66,9 61,19" fill="#ecd998"/>
    </svg>`,

    diamond: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M6 3h12l4 7-10 11L2 10z"/>
      <path d="M2 10h20"/>
      <path d="M10 3l-3 7 5 11 5-11-3-7"/>
    </svg>`,

    target: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9"/>
      <circle cx="12" cy="12" r="5"/>
      <path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>
    </svg>`,

    shield: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      <path d="M12 7v10"/>
    </svg>`,

    bars: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="14" width="4" height="7" rx="1"/>
      <rect x="10" y="9" width="4" height="12" rx="1"/>
      <rect x="17" y="4" width="4" height="17" rx="1" fill="currentColor" fill-opacity="0.28"/>
    </svg>`,

    infinity: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z"/>
    </svg>`,

    globe: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10"/>
      <line x1="2" y1="12" x2="22" y2="12"/>
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
    </svg>`
  };

  const PRINCIPLES = [
    {
      icon: ICONS.diamond,
      title: 'Qualidade acima de quantidade',
      desc: 'Selecione oportunidades, não opere por obrigação.'
    },
    {
      icon: ICONS.target,
      title: 'Espere → Confirme → Execute',
      desc: 'Paciência na análise e precisão na execução.'
    },
    {
      icon: ICONS.shield,
      title: 'Proteja o capital',
      desc: 'Gestão de risco é prioridade.'
    },
    {
      icon: ICONS.bars,
      title: 'Deixe os vencedores trabalharem',
      desc: 'Permita que as tendências desenvolvam seu potencial.'
    },
    {
      icon: ICONS.infinity,
      title: 'Consistência é a verdadeira vantagem',
      desc: 'Resultados sustentáveis são construídos através de processos.'
    }
  ];

  const PILLARS = [
    {
      number: 'PILAR 01',
      title: 'Identificação',
      image: 'assets/about/pillar-identification.jpg?v=20261228-about-v2',
      alt: 'Gráfico de candles ascendentes e linha de força relativa dourada',
      desc: 'Identificar ativos com estrutura favorável, força consistente e contexto adequado para operar.',
      items: ['Tendência', 'Força Relativa', 'Ciclo de Mercado']
    },
    {
      number: 'PILAR 02',
      title: 'Execução',
      image: 'assets/about/pillar-execution.jpg?v=20261228-about-v2',
      alt: 'Contração de volatilidade em candles convergindo para ponto de rompimento',
      desc: 'Identificar condições operacionais favoráveis e executar entradas respeitando os critérios da metodologia.',
      items: ['Contração', 'Volatilidade', 'Timing']
    },
    {
      number: 'PILAR 03',
      title: 'Proteção',
      image: 'assets/about/pillar-protection.jpg?v=20261228-about-v2',
      alt: 'Escudo metálico em obsidiana e ouro simbolizando preservação de capital',
      desc: 'Preservar o patrimônio, controlar a exposição e manter consistência na execução.',
      items: ['Fundamentos', 'Gestão de Risco', 'Disciplina']
    }
  ];

  function renderSectionHeader(eyebrow, title) {
    return `
      <div class="about-section-head">
        <div class="about-section-kicker">
          <span class="about-section-title">${eyebrow}</span>
          <span class="about-section-line" aria-hidden="true"></span>
        </div>
        ${title ? `<h2 class="about-section-heading">${title}</h2>` : ''}
      </div>
    `;
  }

  function renderAboutPage() {
    const container = document.getElementById('about');
    if (!container) return;

    const principlesHtml = PRINCIPLES.map((item) => `
      <article class="about-principle-item">
        <div class="about-principle-icon">${item.icon}</div>
        <h3 class="about-principle-title">${item.title}</h3>
        <p class="about-principle-desc">${item.desc}</p>
      </article>
    `).join('');

    const pillarsHtml = PILLARS.map((pillar) => `
      <article class="about-pillar-card">
        <div class="about-pillar-media">
          <img src="${pillar.image}" alt="${pillar.alt}" loading="lazy" decoding="async" />
          <div class="about-pillar-media-fade" aria-hidden="true"></div>
          <span class="about-pillar-num">${pillar.number}</span>
        </div>
        <div class="about-pillar-body">
          <h3 class="about-pillar-title">${pillar.title}</h3>
          <p class="about-pillar-desc">${pillar.desc}</p>
          <ul class="about-pillar-tags" aria-label="Elementos do pilar ${pillar.title}">
            ${pillar.items.map((el) => `<li>${el}</li>`).join('')}
          </ul>
        </div>
      </article>
    `).join('');

    container.innerHTML = `
      <div class="about-wrapper">
        <!-- SEÇÃO 01 — HERO INSTITUCIONAL -->
        <section class="about-hero" aria-label="Apresentação institucional">
          <div class="about-hero-art" aria-hidden="true"></div>
          <div class="about-hero-scrim" aria-hidden="true"></div>
          <div class="about-hero-stage">
            <div class="about-hero-content">
              <div class="about-hero-kicker">
                <span>SOBRE A PLATAFORMA</span>
                <i aria-hidden="true"></i>
              </div>

              <div class="about-brand-header">
                <div class="about-brand-icon">${ICONS.brandMark}</div>
                <div class="about-brand-text">
                  <span class="about-title-healthy">HEALTHY</span>
                  <div class="about-title-bottom">
                    <span class="about-title-trend">TREND</span>
                    <span class="about-title-trader">TRADER</span>
                  </div>
                </div>
              </div>

              <div class="about-tagline">TRADE THE TREND. PROTECT THE CAPITAL. REPEAT.</div>

              <p class="about-desc">
                Uma plataforma desenvolvida para ajudar traders a identificar tendências saudáveis,
                controlar riscos e executar um processo consistente.
              </p>

              <blockquote class="about-quote">
                “Não buscamos prever o mercado. Buscamos reconhecer força, controlar o risco e permanecer com a tendência.”
              </blockquote>
            </div>
          </div>
        </section>

        <div class="about-content">
          <!-- SEÇÃO 02 — NOSSA FILOSOFIA -->
          <section class="about-section" aria-label="Nossa Filosofia">
            ${renderSectionHeader('NOSSA FILOSOFIA')}
            <div class="about-philosophy-band">
              ${principlesHtml}
            </div>
          </section>

          <!-- SEÇÃO 03 — O MÉTODO HEALTHY TREND TRADER -->
          <section class="about-section" aria-label="O Método Healthy Trend Trader">
            ${renderSectionHeader('O MÉTODO HEALTHY TREND TRADER', 'Três pilares que sustentam decisões consistentes.')}
            <div class="about-pillars-grid">
              ${pillarsHtml}
            </div>
          </section>

          <!-- SEÇÃO 04 — NOSSA HISTÓRIA & NOSSA MISSÃO -->
          <section class="about-section about-story-grid" aria-label="Nossa História e Missão">
            <div class="about-story-col">
              ${renderSectionHeader('NOSSA HISTÓRIA')}
              <p class="about-editorial-text">
                O <strong>Ninja Swing Trade</strong> nasceu da necessidade de reunir análise técnica, identificação de
                oportunidades, gestão de risco e acompanhamento operacional em um único ambiente.
              </p>
              <p class="about-editorial-text">
                Com o amadurecimento da metodologia, evoluiu para uma plataforma orientada por processos,
                disciplina e consistência.
              </p>
            </div>

            <div class="about-story-col about-mission-col">
              ${renderSectionHeader('NOSSA MISSÃO')}
              <p class="about-editorial-text">
                Ajudar traders a tomar decisões melhores, proteger seu patrimônio e construir uma trajetória
                sustentável no mercado financeiro.
              </p>
              <p class="about-mission-tagline">Menos improviso. Mais método. Mais precisão.</p>
            </div>
          </section>

          <!-- SEÇÃO 05 — CRIADO POR -->
          <section class="about-section" aria-label="Criado por">
            ${renderSectionHeader('CRIADO POR')}
            <div class="about-founder-panel">
              <div class="about-monogram-circle" aria-hidden="true">
                <span class="about-monogram-text">DG</span>
              </div>
              <div class="about-founder-info">
                <h3 class="about-founder-name">Daniel Gonçalves</h3>
                <div class="about-founder-role">Founder &amp; Creator</div>
                <p class="about-founder-bio">
                  Criador da plataforma Healthy Trend Trader e idealizador de sua metodologia operacional.
                  Profissional com experiência em desenvolvimento de software e tecnologia, combinando engenharia
                  de sistemas, análise técnica, gestão de risco e experiência prática no mercado financeiro.
                </p>
              </div>
            </div>
          </section>

          <!-- SEÇÃO 06 — RODAPÉ INSTITUCIONAL -->
          <footer class="about-footer">
            <div class="about-footer-left">
              <span>NINJA SWING TRADE v1.0.0 — PROFESSIONAL SWING TRADING PLATFORM</span>
              <span class="about-footer-sep">|</span>
              <span>© 2026 Daniel Gonçalves. Todos os direitos reservados.</span>
            </div>
            <div class="about-footer-right">
              <a href="javascript:void(0)">Termos de Uso</a>
              <span class="about-footer-sep">|</span>
              <a href="javascript:void(0)">Política de Privacidade</a>
              <span class="about-footer-sep">|</span>
              <a href="javascript:void(0)">Contato</a>
              <span class="about-footer-sep">|</span>
              <a href="javascript:void(0)">Site</a>
              <span class="about-footer-globe">${ICONS.globe}</span>
            </div>
          </footer>
        </div>
      </div>
    `;
  }

  root.renderAboutPage = renderAboutPage;
})(typeof window !== 'undefined' ? window : globalThis);
