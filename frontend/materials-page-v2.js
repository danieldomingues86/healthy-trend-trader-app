(function () {
  const coverById = {
    'forca-verde': 'assets/forca-verde-banner.jpg',
    rubric: 'assets/store/cover-rubric.jpg',
    cycle: 'assets/store/cover-cycle.jpg',
    risk: 'assets/store/cover-risk.jpg',
    earnings: 'assets/store/cover-earnings.jpg',
    checklist: 'assets/store/cover-checklist.jpg',
    zen: 'assets/store/cover-zen.jpg',
    audio: 'assets/store/cover-audio.jpg',
    fundamentals: 'assets/store/cover-fundamentals.jpg'
  };

  // IDs exibidos na vitrine editorial "Destaques da Metodologia" (evita duplicação no catálogo padrão)
  const FEATURED_IDS = ['forca-verde', 'rubric', 'risk'];

  const materialDetails = {
    'forca-verde': {
      badge: 'Livro Oficial',
      formatIco: '📗',
      rating: '5.0',
      reviews: 'Edição Oficial',
      isFeatured: true,
      isAvailable: true,
      tagline: 'Swing Trade com Tendência',
      author: 'Daniel Gonçalves',
      shortDesc: 'Guia completo para encontrar, operar e capturar grandes movimentos com disciplina e gestão de risco.',
      benefits: [
        'Encontre os Líderes: Seleção objetiva com Força Relativa (RS ≥ 80)',
        'Opere com o Ciclo: Direcionamento do capital nos regimes de alta',
        'Gatilhos Oficiais: Entradas de alta probabilidade (Inside Bar e 1-2-3 de Compra)',
        'Gestão de Risco: Position Sizing matemático e proteção de capital',
        'Venda na Força: Condução profissional para capturar múltiplos de risco'
      ],
      pillars: [
        { num: '01', titlePrefix: 'ENCONTRE ', titleHighlight: 'OS LÍDERES', title: 'Encontre os Líderes', desc: 'com Força Relativa (RS ≥ 80)' },
        { num: '02', titlePrefix: 'LEIA O CICLO ', titleHighlight: 'DE MERCADO', title: 'Ciclo de Mercado', desc: 'no seu favor' },
        { num: '03', titlePrefix: 'GATILHOS ', titleHighlight: 'OFICIAIS', title: 'Gatilhos Oficiais', desc: 'Inside Bar e 1-2-3 de Compra' },
        { num: '04', titlePrefix: 'GESTÃO ', titleHighlight: 'DE RISCO', title: 'Gestão de Risco', desc: 'profissional e matemática' },
        { num: '05', titlePrefix: 'VENDA ', titleHighlight: 'NA FORÇA', title: 'Venda na Força', desc: 'capture múltiplos de risco (R)' }
      ],
      chapters: [
        { num: 'I', title: 'Filosofia e Mentalidade do Trend Following', desc: 'Por que seguir tendências é o jogo com maior expectativa matemática no longo prazo.' },
        { num: 'II', title: 'Encontrando os Verdadeiros Líderes com Força Relativa', desc: 'Como o cálculo de RS histórico filtra os 20% melhores ativos da B3 antes que o grande movimento aconteça.' },
        { num: 'III', title: 'O Ciclo de Mercado e a Permissão Estatística', desc: 'O Ibovespa como termômetro: médias móveis SMA 7 e SMA 200 e regimes que autorizam ou vetam novas compras.' },
        { num: 'IV', title: 'Gatilhos Oficiais de Entrada: Inside Bar e 1-2-3 de Compra', desc: 'Padrões gráficos objetivos de rompimento e retorno à média sem margem para subjetividade.' },
        { num: 'V', title: 'Position Sizing e a Matemática do Risco', desc: 'A regra das 3 restrições (stop risk, volatilidade ATR e teto de capital) para blindar seu patrimônio.' },
        { num: 'VI', title: 'Condução da Posição e a Arte de Vender na Força', desc: 'Realização parcial a 2R, trailing stop pela média móvel e a captura de grandes múltiplos assimétricos.' }
      ],
      specs: {
        pages: '248 páginas ilustradas com gráficos reais',
        format: 'Digital (PDF HD + formato Kindle / ePub)',
        author: 'Daniel Gonçalves',
        access: 'Acesso vitalício imediato na sua Biblioteca'
      }
    },
    rubric: {
      badge: 'Livro',
      formatIco: '📖',
      rating: '5.0',
      reviewCount: 120,
      reviews: 'Em breve',
      isAvailable: false,
      isMethodKey: true,
      tagline: 'O Guia Mestre de Oportunidades',
      shortDesc: 'Estratégia objetiva para avaliar qualidade e empilhar probabilidades.',
      benefits: [
        'Identificação de oportunidades com Força Relativa',
        'Fórmula matemática de posicionamento (Position Sizing)',
        'Exemplos práticos e estudos de caso'
      ]
    },
    cycle: {
      badge: 'eBook',
      formatIco: '🧭',
      rating: '4.9',
      reviewCount: 86,
      reviews: 'Em breve',
      isAvailable: false,
      isMethodKey: true,
      tagline: 'O Termômetro dos 4 Regimes de Mercado',
      shortDesc: 'Mapeamento objetivo dos regimes do Ibovespa e S&P 500.',
      benefits: [
        'Mapeamento objetivo dos 4 regimes do Ibovespa e S&P 500',
        'Blindagem do capital durante transições defensivas'
      ]
    },
    risk: {
      badge: 'Guia',
      formatIco: '🛡️',
      rating: '5.0',
      reviewCount: 74,
      reviews: 'Em breve',
      isAvailable: false,
      isMethodKey: true,
      tagline: 'A Armadura Matemática do Capital',
      shortDesc: 'Position Sizing, R-Múltiplo e regras práticas de proteção.',
      benefits: [
        'Cálculo exato de R-Multiple e risco assimétrico positivo',
        'Regras estritas de trailing stop e condução técnica'
      ]
    },
    earnings: {
      badge: 'Apresentação',
      formatIco: '📊',
      rating: '4.8',
      reviewCount: 62,
      reviews: 'Em breve',
      isAvailable: false,
      tagline: 'Operações Estratégicas em Balanços',
      shortDesc: 'Estratégias práticas para resultados trimestrais.',
      benefits: [
        'Estratégias de antecipação e reação a resultados trimestrais',
        'Como evitar ser pego em gaps de baixa devastadores'
      ]
    },
    checklist: {
      badge: 'Template',
      formatIco: '⚡',
      rating: '4.9',
      reviewCount: 45,
      reviews: 'Em breve',
      isAvailable: false,
      tagline: 'Checklist Executivo do Trader de Tendência',
      shortDesc: 'Rotina sequencial pré-abertura, pregão e pós-fechamento.',
      benefits: [
        'Rotina sequencial pré-abertura, pregão e pós-fechamento',
        'Filtro anti-impulso para eliminar 90% dos erros operacionais'
      ]
    },
    zen: {
      badge: 'Livro',
      formatIco: '🧘',
      rating: '5.0',
      reviewCount: 58,
      reviews: 'Em breve',
      isAvailable: false,
      tagline: 'Pausas Conscientes e Maestria Emocional',
      shortDesc: 'Disciplina, foco e controle emocional durante as operações.',
      benefits: [
        'Protocolo de descompressão neural pós-perda ou stop',
        'Como eliminar o FOMO e a tentação de overtrading'
      ]
    },
    audio: {
      badge: 'Áudio',
      formatIco: '🎧',
      rating: '4.9',
      reviewCount: 39,
      reviews: 'Em breve',
      isAvailable: false,
      tagline: 'Condicionamento Neural Pré-Pregão',
      shortDesc: 'Áudios de foco, disciplina e estado de fluxo pré-pregão.',
      benefits: [
        'Frequências alfa e teta para estado de fluxo mental profundo',
        'Áudios de ativação de disciplina antes do pregão'
      ]
    },
    fundamentals: {
      badge: 'Curso',
      formatIco: '🌱',
      rating: '4.8',
      reviewCount: 33,
      reviews: 'Em breve',
      isAvailable: false,
      tagline: 'Filtros Fundamentalistas para Trend Following',
      shortDesc: 'Como filtrar empresas consistentes e evitar armadilhas.',
      benefits: [
        'Filtros objetivos de lucros consistentes, margens e ROE',
        'Alertas determinísticos de endividamento que salvam trades'
      ]
    }
  };

  // Garante a existência do livro Força Verde como item principal
  if (!healthyMaterials.some((m) => m.id === 'forca-verde')) {
    healthyMaterials.unshift({
      id: 'forca-verde',
      title: 'Força Verde: Swing Trade com Tendência',
      type: 'Livro',
      price: 97,
      cover: 'assets/forca-verde-banner.jpg',
      description: 'Um guia completo e prático para encontrar, operar e capturar grandes movimentos no mercado, com mais disciplina, paciência e resultados consistentes.',
      available: true,
      isFlagship: true
    });
  }

  // Normaliza capas e disponibilidades
  healthyMaterials.forEach((material) => {
    material.cover = coverById[material.id] || material.cover;
    if (material.id === 'forca-verde') {
      material.available = true;
      material.isFlagship = true;
    } else if (material.available === undefined) {
      material.available = false;
    }
  });

  let ownedIds = (typeof purchasedMaterials === 'function') ? purchasedMaterials() : [];
  let isLoadingEntitlements = false;
  let loadError = null;
  let materialsSort = 'recent';

  function getSupportWhatsAppUrl() {
    const number = (typeof SUPPORT_WHATSAPP_NUMBER === 'string' && SUPPORT_WHATSAPP_NUMBER.trim())
      ? SUPPORT_WHATSAPP_NUMBER.trim()
      : '5511963065856';
    const message = encodeURIComponent('Olá! Preciso de suporte sobre os materiais da Loja do Trader no NINJA SWING TRADE.');
    return `https://wa.me/${number}?text=${message}`;
  }

  function escapeHtml(value) {
    if (typeof safe === 'function') return safe(value);
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatPrice(value) {
    if (typeof moneyBR === 'function') return moneyBR(value);
    return `R$ ${Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  async function loadEntitlements() {
    loadError = null;
    if (!window.healthyTrendApi?.isAuthenticated()) {
      const nextLocal = purchasedMaterials();
      const changed = nextLocal.length !== ownedIds.length || nextLocal.some((id) => !ownedIds.includes(id));
      ownedIds = nextLocal;
      isLoadingEntitlements = false;
      if (changed) renderMaterials();
      return;
    }
    // Não bloqueia o catálogo com skeleton: os materiais já estão carregados localmente.
    // Sincroniza posse (entitlements) em segundo plano e re-renderiza só se houver mudança.
    try {
      const response = await window.healthyTrendApi.request('/api/materials');
      const apiOwned = (response.entitlements || []).map((item) => item.material_id);
      const localOwned = purchasedMaterials();
      const merged = Array.from(new Set([...apiOwned, ...localOwned]));
      const changed = merged.length !== ownedIds.length || merged.some((id) => !ownedIds.includes(id));
      ownedIds = merged;
      if (changed) renderMaterials();
    } catch (error) {
      console.warn('Não foi possível carregar a biblioteca do servidor.', error);
      ownedIds = purchasedMaterials();
      loadError = 'Não foi possível sincronizar seu acervo com o servidor.';
      renderMaterials();
    } finally {
      isLoadingEntitlements = false;
    }
  }

  async function acquireMaterial(id) {
    const item = healthyMaterials.find((m) => m.id === id);
    if (!item) return;

    if (!item.available) {
      if (typeof showToast === 'function') {
        showToast('Material em produção editorial. Em breve disponível na Loja do Trader.', 'info');
      }
      return;
    }

    const owned = purchasedMaterials();
    if (!owned.includes(id)) {
      owned.push(id);
      savePurchasedMaterials(owned);
    }
    if (!ownedIds.includes(id)) {
      ownedIds.push(id);
    }

    if (window.healthyTrendApi?.isAuthenticated()) {
      try {
        await window.healthyTrendApi.request('/api/materials/entitlements', {
          method: 'POST',
          body: JSON.stringify({ materialId: id })
        });
      } catch (error) {
        console.warn('Persistência no servidor pendente:', error);
      }
    }

    if (typeof showToast === 'function') {
      showToast(`"${item.title}" foi adicionado ao seu Acervo Pessoal.`);
    }
    renderMaterials();
  }

  function buildCategories(items) {
    const base = [
      { label: 'Todos', type: null },
      { label: 'Livros', type: 'Livro' },
      { label: 'eBooks', type: 'eBook' },
      { label: 'Guias', type: 'Guia' },
      { label: 'Templates', type: 'Template' },
      { label: 'Apresentações', type: 'Apresentação' },
      { label: 'Áudios', type: 'Áudio' },
      { label: 'Cursos', type: 'Curso' }
    ];
    const knownTypes = new Set(base.map((c) => c.type).filter(Boolean));
    items.forEach((item) => {
      if (item.type && !knownTypes.has(item.type)) {
        knownTypes.add(item.type);
        base.push({ label: item.type, type: item.type });
      }
    });
    return base.filter((c) => !c.type || items.some((item) => item.type === c.type));
  }

  function renderDetailDrawer(item, owned) {
    if (!item) return '';
    const meta = materialDetails[item.id] || {};
    const acquired = owned.includes(item.id);
    const isAvailable = item.available === true;
    const isForcaVerde = item.id === 'forca-verde';

    return `
      <section class="nt-store-drawer flagship-details-drawer" id="storeMaterialDrawer" aria-label="Detalhes de ${escapeHtml(item.title)}">
        <div class="nt-store-drawer-head">
          <div>
            <span class="nt-store-kicker">${escapeHtml(isForcaVerde ? 'Sumário e estrutura da obra' : (meta.badge || item.type))}</span>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(meta.tagline || item.description)}</p>
          </div>
          <button type="button" class="nt-store-btn-ghost" data-material-detail="${escapeHtml(item.id)}" aria-label="Fechar detalhes">✕ Fechar</button>
        </div>

        <div class="nt-store-drawer-grid">
          <div class="nt-store-drawer-main">
            ${Array.isArray(meta.chapters) && meta.chapters.length ? `
              <h4>Sumário dos ${meta.chapters.length} capítulos essenciais</h4>
              <div class="nt-store-chapters">
                ${meta.chapters.map((ch) => `
                  <div class="nt-store-chapter">
                    <span class="nt-store-chapter-num">Cap. ${escapeHtml(ch.num)}</span>
                    <div>
                      <strong>${escapeHtml(ch.title)}</strong>
                      <p>${escapeHtml(ch.desc)}</p>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `
              <h4>O que você vai dominar</h4>
              <ul class="nt-store-benefits">
                ${(meta.benefits || [item.description]).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
              </ul>
            `}
          </div>

          <aside class="nt-store-drawer-side">
            <div class="nt-store-specs-card">
              <div class="nt-store-specs-media">
                <img src="${escapeHtml(isForcaVerde ? 'assets/forca-verde-book-3d.png' : item.cover)}" alt="Capa de ${escapeHtml(item.title)}" loading="lazy" />
              </div>
              <dl class="nt-store-specs-list">
                <div><dt>Categoria</dt><dd>${escapeHtml(item.type)}</dd></div>
                ${meta.author ? `<div><dt>Autor</dt><dd>${escapeHtml(meta.author)}</dd></div>` : ''}
                ${meta.specs?.pages ? `<div><dt>Extensão</dt><dd>${escapeHtml(meta.specs.pages)}</dd></div>` : ''}
                ${meta.specs?.format ? `<div><dt>Formato</dt><dd>${escapeHtml(meta.specs.format)}</dd></div>` : ''}
                <div><dt>Status</dt><dd>${acquired ? 'Adquirido' : (isAvailable ? 'Disponível' : 'Em produção editorial')}</dd></div>
                ${isAvailable ? `<div><dt>Investimento</dt><dd class="nt-store-price">${escapeHtml(formatPrice(item.price))}</dd></div>` : ''}
              </dl>
              ${isAvailable ? `
                <button type="button" class="nt-store-btn-primary nt-store-btn-full" data-material-action="${escapeHtml(item.id)}">
                  ${acquired ? 'Abrir no meu acervo →' : `Garantir exemplar — ${escapeHtml(formatPrice(item.price))}`}
                </button>
              ` : `
                <button type="button" class="nt-store-btn-disabled nt-store-btn-full" disabled aria-disabled="true">
                  Em breve
                </button>
              `}
            </div>
          </aside>
        </div>
      </section>
    `;
  }

  function renderStatusBadge(acquired, isAvailable) {
    if (acquired) {
      return '<span class="nt-store-status is-owned">✓ Adquirido</span>';
    }
    if (isAvailable) {
      return '<span class="nt-store-status is-available">Disponível</span>';
    }
    return '<span class="nt-store-status is-soon">Em breve</span>';
  }

  function renderSkeletonGrid(count) {
    return Array.from({ length: count }).map(() => `
      <div class="nt-store-card is-skeleton" aria-hidden="true">
        <div class="nt-store-card-media nt-skel"></div>
        <div class="nt-store-card-body">
          <div class="nt-skel nt-skel-line sm"></div>
          <div class="nt-skel nt-skel-line lg"></div>
          <div class="nt-skel nt-skel-line md"></div>
          <div class="nt-skel nt-skel-btn"></div>
        </div>
      </div>
    `).join('');
  }

  renderMaterials = function () {
    const root = document.getElementById('materialsRoot');
    if (!root) return;

    const owned = ownedIds;
    const rawQuery = String(materialsQuery || '');
    const query = rawQuery.trim().toLocaleLowerCase('pt-BR');
    const categories = buildCategories(healthyMaterials);
    const activeCatObj = categories.find((c) => c.label === materialsFilter) || categories[0];

    const isDefaultCatalogView = !materialsLibraryOnly && activeCatObj.label === 'Todos' && !query;

    const featuredItems = FEATURED_IDS
      .map((id) => healthyMaterials.find((item) => item.id === id))
      .filter(Boolean);
    const featuredIdSet = new Set(featuredItems.map((i) => i.id));

    const sortFn = (a, b) => {
      if (materialsSort === 'name-asc') return a.title.localeCompare(b.title, 'pt-BR');
      if (materialsSort === 'price-asc') return Number(a.price || 0) - Number(b.price || 0);
      if (materialsSort === 'price-desc') return Number(b.price || 0) - Number(a.price || 0);
      return 0;
    };

    const matchesQuery = (item) => {
      if (!query) return true;
      const meta = materialDetails[item.id] || {};
      const haystack = [
        item.title,
        item.description,
        item.type,
        meta.tagline,
        meta.shortDesc,
        meta.author
      ].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR');
      return haystack.includes(query);
    };

    // Sem duplicação na visão padrão: Destaques exibem FEATURED_IDS; Catálogo exibe os demais.
    // Ao filtrar por categoria, pesquisar ou abrir Acervo, todos os materiais reais entram na busca.
    const catalogItems = (materialsLibraryOnly
      ? healthyMaterials.filter((item) => owned.includes(item.id))
      : healthyMaterials.filter((item) => {
          if (isDefaultCatalogView && featuredIdSet.has(item.id)) return false;
          const inCategory = !activeCatObj.type || item.type === activeCatObj.type;
          return inCategory && matchesQuery(item);
        })
    ).slice().sort(sortFn);

    const activeDetailItem = materialsDetail
      ? healthyMaterials.find((item) => item.id === materialsDetail) || null
      : null;

    const acquiredList = healthyMaterials.filter((item) => owned.includes(item.id));
    const acervoPreview = acquiredList.slice(0, 3);
    const supportUrl = getSupportWhatsAppUrl();

    const renderFeaturedCard = (item) => {
      const acquired = owned.includes(item.id);
      const isAvailable = item.available === true;
      const meta = materialDetails[item.id] || {};
      const isExpanded = materialsDetail === item.id;
      const isForcaVerdeBook = item.id === 'forca-verde';
      const cardImgSrc = isForcaVerdeBook ? 'assets/forca-verde-book-3d.png' : item.cover;
      return `
        <article class="nt-store-featured-card featured-highlight-card ${item.id === 'rubric' ? 'featured-lead-card' : ''} ${acquired ? 'is-acquired' : ''} ${!isAvailable ? 'is-coming-soon' : ''}" data-material-detail="${escapeHtml(item.id)}" tabindex="0" role="button" aria-expanded="${isExpanded ? 'true' : 'false'}" aria-label="Ver detalhes de ${escapeHtml(item.title)}">
          <div class="nt-store-featured-media ${isForcaVerdeBook ? 'is-book-stage' : ''}">
            <img src="${escapeHtml(cardImgSrc)}" alt="Capa de ${escapeHtml(item.title)}" loading="lazy" />
            <div class="nt-store-media-overlay"></div>
            <div class="nt-store-media-top">
              <span class="nt-store-cat-pill">${escapeHtml(meta.badge || item.type)}</span>
              ${renderStatusBadge(acquired, isAvailable)}
            </div>
          </div>
          <div class="nt-store-featured-body">
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(meta.shortDesc || item.description)}</p>
            <div class="nt-store-featured-foot">
              ${isAvailable
                ? `<span class="nt-store-featured-price">${acquired ? 'Acesso liberado' : escapeHtml(formatPrice(item.price))}</span>`
                : '<span class="nt-store-featured-meta">Produção editorial</span>'
              }
              <span class="nt-store-featured-link">${isExpanded ? 'Ocultar detalhes' : 'Ver detalhes →'}</span>
            </div>
          </div>
        </article>
      `;
    };

    const renderCatalogCard = (item) => {
      const acquired = owned.includes(item.id);
      const isAvailable = item.available === true;
      const meta = materialDetails[item.id] || {};
      return `
        <article class="nt-store-card store-catalog-card ${acquired ? 'is-acquired' : ''} ${!isAvailable ? 'is-coming-soon' : ''}" data-material-id="${escapeHtml(item.id)}">
          <div class="nt-store-card-media" data-material-detail="${escapeHtml(item.id)}" title="Ver detalhes de ${escapeHtml(item.title)}">
            <img src="${escapeHtml(item.cover)}" alt="Capa de ${escapeHtml(item.title)}" loading="lazy" />
            <div class="nt-store-media-top">
              <span class="nt-store-cat-pill">${escapeHtml(meta.badge || item.type)}</span>
              ${renderStatusBadge(acquired, isAvailable)}
            </div>
          </div>
          <div class="nt-store-card-body">
            <div class="nt-store-card-copy">
              <h3 class="nt-store-card-title">${escapeHtml(item.title)}</h3>
              <p class="nt-store-card-desc">${escapeHtml(meta.shortDesc || item.description)}</p>
            </div>
            <div class="nt-store-card-actions">
              ${!isAvailable ? `
                <button type="button" class="nt-store-btn-secondary" data-material-detail="${escapeHtml(item.id)}">
                  Detalhes
                </button>
                <button type="button" class="nt-store-btn-disabled btn-card-disabled pill-coming-soon" disabled aria-disabled="true" title="Material em produção editorial.">
                  Em breve
                </button>
              ` : `
                <button type="button" class="nt-store-btn-secondary" data-material-detail="${escapeHtml(item.id)}">
                  Detalhes
                </button>
                <button type="button" class="nt-store-btn-primary" data-material-action="${escapeHtml(item.id)}">
                  ${acquired ? 'Abrir' : 'Garantir'}
                </button>
              `}
            </div>
          </div>
        </article>
      `;
    };

    const countLabel = materialsLibraryOnly
      ? `${catalogItems.length} ${catalogItems.length === 1 ? 'material no acervo' : 'materiais no acervo'}`
      : (isDefaultCatalogView
          ? `${catalogItems.length} no catálogo · ${featuredItems.length} em destaque`
          : `${catalogItems.length} ${catalogItems.length === 1 ? 'resultado' : 'resultados'}`);

    const libraryMarkup = acervoPreview.length
      ? acervoPreview.map((item) => `
          <div class="nt-store-acervo-item">
            <img src="${escapeHtml(item.id === 'forca-verde' ? 'assets/forca-verde-book-3d.png' : item.cover)}" alt="${escapeHtml(item.title)}" class="nt-store-acervo-thumb ${item.id === 'forca-verde' ? 'is-book-thumb' : ''}" loading="lazy" />
            <div class="nt-store-acervo-meta">
              <strong>${escapeHtml(item.title)}</strong>
              <span>${escapeHtml(item.type)} · Acesso vitalício</span>
            </div>
            <button type="button" class="nt-store-btn-secondary sm" data-material-action="${escapeHtml(item.id)}">Abrir</button>
          </div>
        `).join('')
      : `
          <div class="nt-store-acervo-empty">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/>
              <path d="M8 7h8M8 11h6"/>
            </svg>
            <div>
              <strong>Nenhum material adquirido ainda.</strong>
              <span>Explore os destaques e o catálogo para montar seu arsenal.</span>
            </div>
            <button type="button" class="nt-store-btn-secondary sm" data-store-scroll-catalog="true">Explorar catálogo</button>
          </div>
        `;

    root.innerHTML = `
      <main class="nt-store materials-page materials-v2">
        <!-- 1. HERO PRINCIPAL (BLACK / WHITE CINEMATOGRÁFICO) -->
        <section class="nt-store-hero" aria-label="Loja do Trader — Ninja Swing Trade">
          <div class="nt-store-hero-art" aria-hidden="true"></div>
          <div class="nt-store-hero-scrim" aria-hidden="true"></div>
          <div class="nt-store-hero-content">
            <span class="nt-store-hero-kicker">NINJA SWING TRADE</span>
            <h1 class="nt-store-hero-title">LOJA DO TRADER</h1>
            <p class="nt-store-hero-subtitle">Seu arsenal para dominar o mercado.</p>
            <p class="nt-store-hero-desc">Livros, estratégias, ferramentas e conhecimento para evoluir sua performance no trading.</p>
            <div class="nt-store-hero-actions">
              <button type="button" class="nt-store-btn-primary" data-store-scroll-catalog="true">
                Explorar materiais →
              </button>
              <button type="button" class="nt-store-btn-hero-ghost" data-store-method="true">
                Conhecer o método
              </button>
            </div>
          </div>
        </section>

        <!-- 2. DESTAQUES DA METODOLOGIA -->
        ${!materialsLibraryOnly && featuredItems.length ? `
          <section class="nt-store-section store-featured-section" aria-label="Destaques da Metodologia">
            <header class="nt-store-section-head">
              <div>
                <span class="nt-store-kicker">Seleção especial</span>
                <h2>Destaques da Metodologia</h2>
                <p>Materiais essenciais para transformar o trading em um sistema matemático e profissional.</p>
              </div>
              <button type="button" class="nt-store-link-btn" data-store-scroll-catalog="true">
                Ver catálogo completo →
              </button>
            </header>
            <div class="nt-store-featured-grid featured-dual-grid">
              ${featuredItems.map(renderFeaturedCard).join('')}
            </div>
          </section>
        ` : ''}

        <!-- Gaveta de detalhes expandida (somente quando acionada) -->
        ${activeDetailItem ? renderDetailDrawer(activeDetailItem, owned) : ''}

        <!-- 3. CATÁLOGO DE MATERIAIS -->
        <section class="nt-store-section store-catalog-section" id="storeCatalogSection" aria-label="Catálogo de Materiais">
          <header class="nt-store-section-head">
            <div>
              <span class="nt-store-kicker">${materialsLibraryOnly ? 'Acesso vitalício' : 'Biblioteca completa'}</span>
              <h2>${materialsLibraryOnly ? 'Meu Acervo Completo' : 'Catálogo de Materiais'}</h2>
              <p>${materialsLibraryOnly ? 'Seus materiais adquiridos e prontos para consulta imediata.' : 'Explore livros, guias, templates, apresentações, áudios e cursos.'}</p>
            </div>
            <div class="nt-store-head-meta">
              <span class="nt-store-count-pill">${escapeHtml(countLabel)}</span>
              ${materialsLibraryOnly ? `
                <button type="button" class="nt-store-link-btn" data-material-library="false">← Voltar para a loja</button>
              ` : ''}
            </div>
          </header>

          ${loadError ? `
            <div class="nt-store-error-banner" role="alert">
              <span>${escapeHtml(loadError)}</span>
              <button type="button" class="nt-store-btn-secondary sm" data-store-retry="true">Tentar novamente</button>
            </div>
          ` : ''}

          <div class="nt-store-toolbar">
            <div class="nt-store-search-wrap">
              <label for="materialsSearch" class="nt-store-sr-only">Buscar materiais</label>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
              <input id="materialsSearch" type="search" value="${escapeHtml(rawQuery)}" placeholder="Buscar por nome, descrição ou categoria..." autocomplete="off" />
              ${rawQuery ? '<button type="button" class="nt-store-search-clear" data-store-clear-search="true" aria-label="Limpar pesquisa">×</button>' : ''}
            </div>

            ${!materialsLibraryOnly ? `
              <nav class="nt-store-filters" aria-label="Filtrar por categoria">
                ${categories.map((cat) => {
                  const catCount = !cat.type
                    ? healthyMaterials.length
                    : healthyMaterials.filter((i) => i.type === cat.type).length;
                  const isActive = activeCatObj.label === cat.label;
                  return `
                    <button type="button" class="nt-store-chip ${isActive ? 'active' : ''}" data-material-filter="${escapeHtml(cat.label)}" aria-pressed="${isActive ? 'true' : 'false'}">
                      ${escapeHtml(cat.label)} <span>${catCount}</span>
                    </button>
                  `;
                }).join('')}
              </nav>
            ` : ''}

            <div class="nt-store-sort-wrap">
              <label for="materialsSort" class="nt-store-sr-only">Ordenar materiais</label>
              <select id="materialsSort" aria-label="Ordenar materiais">
                <option value="recent" ${materialsSort === 'recent' ? 'selected' : ''}>Mais recentes</option>
                <option value="name-asc" ${materialsSort === 'name-asc' ? 'selected' : ''}>Nome (A–Z)</option>
                <option value="price-asc" ${materialsSort === 'price-asc' ? 'selected' : ''}>Menor preço</option>
                <option value="price-desc" ${materialsSort === 'price-desc' ? 'selected' : ''}>Maior preço</option>
              </select>
            </div>
          </div>

          <div class="nt-store-grid">
            ${isLoadingEntitlements
              ? renderSkeletonGrid(4)
              : (catalogItems.length
                  ? catalogItems.map(renderCatalogCard).join('')
                  : `
                    <div class="nt-store-empty">
                      <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                        <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                      </svg>
                      <strong>Nenhum material encontrado.</strong>
                      <p>${materialsLibraryOnly ? 'Você ainda não adquiriu materiais nesta conta.' : 'Tente ajustar a pesquisa ou selecionar outra categoria.'}</p>
                      <button type="button" class="nt-store-btn-secondary" data-store-reset-filters="true">${materialsLibraryOnly ? 'Explorar loja' : 'Limpar filtros'}</button>
                    </div>
                  `
                )
            }
          </div>
        </section>

        <!-- 4. MEU ACERVO PESSOAL & SUPORTE VIP -->
        ${!materialsLibraryOnly ? `
          <section class="nt-store-bottom-split" aria-label="Meu Acervo Pessoal e Suporte VIP">
            <div class="nt-store-acervo-card store-my-library-section" id="myPersonalLibrarySection">
              <div class="nt-store-acervo-head">
                <div>
                  <span class="nt-store-kicker">${acquiredList.length} ${acquiredList.length === 1 ? 'material' : 'materiais'}</span>
                  <h3>Meu Acervo Pessoal</h3>
                  <p>Seus materiais adquiridos com acesso vitalício na plataforma.</p>
                </div>
                <button type="button" class="nt-store-link-btn btn-store-library-shortcut" data-material-library="true">
                  Ver todo o meu acervo →
                </button>
              </div>
              <div class="nt-store-acervo-list">
                ${libraryMarkup}
              </div>
            </div>

            <aside class="nt-store-support-card store-support-banner" aria-label="Suporte VIP de Conhecimento">
              <div class="nt-store-support-copy">
                <div class="nt-store-support-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M3 18v-6a9 9 0 0 1 18 0v6"/>
                    <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>
                  </svg>
                </div>
                <span class="nt-store-kicker">Atendimento direto</span>
                <h3>Suporte VIP de Conhecimento</h3>
                <p>Dúvidas sobre os materiais, acesso aos arquivos ou aplicação no software? Fale diretamente com nossa equipe.</p>
              </div>
              <a class="nt-store-support-btn btn-support-whatsapp" data-material-support href="${escapeHtml(supportUrl)}" target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2Z"/>
                </svg>
                <span>Falar no WhatsApp →</span>
              </a>
            </aside>
          </section>
        ` : ''}

        <!-- 5. RODAPÉ EDITORIAL -->
        <footer class="nt-store-footer store-editorial-footer">
          <div class="nt-store-footer-pillars">
            <div><strong>MÉTODO</strong><small>Regras claras e objetivas</small></div>
            <div><strong>PROCESSO</strong><small>Disciplina na execução</small></div>
            <div><strong>DISCIPLINA</strong><small>Gestão emocional</small></div>
            <div><strong>LIBERDADE</strong><small>Mais tempo para o que importa</small></div>
          </div>
          <div class="nt-store-footer-quote">
            <span>“Um trader melhor a cada dia.”</span>
            <strong>— NINJA SWING TRADE</strong>
          </div>
        </footer>
      </main>
    `;

    // Bindings
    const searchInput = root.querySelector('#materialsSearch');
    if (searchInput) {
      searchInput.oninput = (event) => {
        const pos = event.target.selectionStart;
        materialsQuery = event.target.value;
        renderMaterials();
        const nextInput = document.getElementById('materialsSearch');
        if (nextInput) {
          nextInput.focus();
          try { nextInput.setSelectionRange(pos, pos); } catch (_) {}
        }
      };
    }

    root.querySelector('#materialsSort')?.addEventListener('change', (event) => {
      materialsSort = event.target.value;
      renderMaterials();
    });

    root.querySelectorAll('[data-material-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        materialsLibraryOnly = false;
        materialsFilter = btn.dataset.materialFilter;
        renderMaterials();
      });
    });

    root.querySelectorAll('[data-store-clear-search]').forEach((btn) => {
      btn.addEventListener('click', () => {
        materialsQuery = '';
        renderMaterials();
        document.getElementById('materialsSearch')?.focus();
      });
    });

    root.querySelectorAll('[data-store-reset-filters]').forEach((btn) => {
      btn.addEventListener('click', () => {
        materialsQuery = '';
        materialsFilter = 'Todos';
        materialsLibraryOnly = false;
        renderMaterials();
      });
    });

    root.querySelectorAll('[data-store-retry]').forEach((btn) => {
      btn.addEventListener('click', () => loadEntitlements());
    });

    root.querySelectorAll('[data-store-scroll-catalog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('storeCatalogSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    root.querySelectorAll('[data-store-method]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (typeof go === 'function') {
          go('about');
        } else {
          materialsDetail = materialsDetail === 'forca-verde' ? null : 'forca-verde';
          renderMaterials();
        }
      });
    });

    root.querySelectorAll('[data-material-library]').forEach((btn) => {
      btn.addEventListener('click', () => {
        materialsLibraryOnly = btn.dataset.materialLibrary === 'true';
        materialsDetail = null;
        renderMaterials();
        if (materialsLibraryOnly) {
          document.getElementById('storeCatalogSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    root.querySelectorAll('[data-material-detail]').forEach((el) => {
      const openDetail = () => {
        const targetId = el.dataset.materialDetail;
        materialsDetail = materialsDetail === targetId ? null : targetId;
        renderMaterials();
        if (materialsDetail) {
          document.getElementById('storeMaterialDrawer')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      };
      el.addEventListener('click', (evt) => {
        if (evt.target.closest('button') && evt.target.closest('button') !== el) return;
        openDetail();
      });
      if (el.getAttribute('role') === 'button') {
        el.addEventListener('keydown', (evt) => {
          if (evt.key === 'Enter' || evt.key === ' ') {
            evt.preventDefault();
            openDetail();
          }
        });
      }
    });

    root.querySelectorAll('[data-material-action]').forEach((btn) => {
      btn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        const id = btn.dataset.materialAction;
        if (owned.includes(id)) {
          accessMaterial(id);
        } else {
          acquireMaterial(id);
        }
      });
    });

    const crumb = document.getElementById('crumb');
    if (crumb) crumb.textContent = window.appLanguage === 'en-US' ? 'Trader Store' : 'Loja do Trader';
    const navBtn = document.querySelector('.nav button[data-page="materials"]');
    if (navBtn) {
      const labelText = window.appLanguage === 'en-US' ? 'Trader Store' : 'Loja do Trader';
      const labelSpan = navBtn.querySelector('.sidebar-btn-label');
      if (labelSpan) {
        labelSpan.textContent = labelText;
        navBtn.setAttribute('data-label', labelText);
        Array.from(navBtn.childNodes).forEach((node) => {
          if (node.nodeType === Node.TEXT_NODE) node.remove();
        });
      } else {
        const textNode = Array.from(navBtn.childNodes).find((n) => n.nodeType === Node.TEXT_NODE && n.nodeValue.trim());
        if (textNode) textNode.nodeValue = labelText;
      }
    }
  };

  window.addEventListener('healthyTrend:authenticated', loadEntitlements);
  renderMaterials();
})();
