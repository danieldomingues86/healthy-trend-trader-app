/**
 * ============================================================================
 * BIBLIOTECA MENTAL / AUDIO LIBRARY — THE HEALTHY TREND TRADER
 * Experiência cinematográfica, imersiva e de alta performance psicológica.
 * Layout otimizado para monitores Widescreen / Desktop.
 * ============================================================================
 */

(function () {
  'use strict';

  const MENTAL_AUDIO_STORAGE = 'healthy-trend-mental-audio-v1';

  const mentalAudioLibrary = [
    {
      id: 'premarket',
      kind: 'scenario',
      mood: 'pre',
      icon: '🧘',
      tag: 'PREPARAÇÃO & RITUAL',
      title: 'Pré-mercado: foco e intenção',
      duration: '4 min',
      description: 'Entre no estado mental correto antes de abrir a plataforma.',
      script: 'Respire com calma. Hoje você não precisa prever o mercado. Seu trabalho é observar, planejar e executar apenas o que estiver dentro do seu método. Sua mente está calma e focada no processo.'
    },
    {
      id: 'badmarket',
      kind: 'scenario',
      mood: 'market',
      icon: '🛡️',
      tag: 'PROTEÇÃO DE CAPITAL',
      title: 'Dia ruim ou mercado errático',
      duration: '5 min',
      description: 'Aceite perdas, evite revenge trading e preserve capital.',
      script: 'O mercado não precisa oferecer oportunidade hoje. Preservar capital também é uma decisão de alta qualidade. Pare, respire fundo e não tente recuperar nada agora. Seu capital protegido estará pronto para o próximo ciclo favorável.'
    },
    {
      id: 'goodmarket',
      kind: 'scenario',
      mood: 'market',
      icon: '🎯',
      tag: 'DISCIPLINA NO LUCRO',
      title: 'Dia bom: controlar euforia',
      duration: '4 min',
      description: 'Controle a euforia e continue seguindo o método com serenidade.',
      script: 'Um dia bom não pede mais operações. Ele pede a mesma disciplina. Escolha apenas os melhores cenários e deixe o processo decidir o tamanho da sua exposição. O lucro é consequência de seguir regras.'
    },
    {
      id: 'anxiety',
      kind: 'scenario',
      mood: 'anxiety',
      icon: '🌊',
      tag: 'DESACELERAÇÃO & CALMA',
      title: 'Ansiedade ou pressa de operar',
      duration: '3 min',
      description: 'Desacelere os batimentos antes de tomar uma decisão impulsiva.',
      script: 'Faça uma pausa consciente. Inspire devagar contando até quatro... retenha... e solte o ar suavemente. Você não precisa agir para aliviar a ansiedade. Volte aos critérios objetivos: contexto de tendência, risco dimensionado e gatilho confirmado.'
    },
    {
      id: 'frustration',
      kind: 'scenario',
      mood: 'frustration',
      icon: '⚖️',
      tag: 'RESILIÊNCIA EMOCIONAL',
      title: 'Frustração ou sequência de perdas',
      duration: '5 min',
      description: 'Recupere estabilidade antes de cogitar voltar ao mercado.',
      script: 'Perdas normais fazem parte de qualquer sistema estatístico vencedor. Não transforme uma oscilação comum em uma reação emocional. Afaste-se das telas por alguns minutos, hidrate-se e lembre-se: um único trade não define quem você é.'
    },
    {
      id: 'fear',
      kind: 'scenario',
      mood: 'fear',
      icon: '🦁',
      tag: 'CONFIANÇA NO PROCESSO',
      title: 'Medo de entrar ou hesitação',
      duration: '3 min',
      description: 'Confie no processo quando o cenário técnico estiver válido.',
      script: 'Você não precisa ter certeza do futuro. Você precisa ter uma oportunidade com edge estatístico, risco pré-calculado e execução fria. Confie no seu método e aceite o risco calculado com tranquilidade.'
    },
    {
      id: 'winner',
      kind: 'scenario',
      mood: 'winner',
      icon: '📈',
      tag: 'DEIXAR TENDÊNCIA TRABALHAR',
      title: 'Trade ganhando muito: manter calma',
      duration: '3 min',
      description: 'Fique tranquilo e dê espaço para a tendência trabalhar.',
      script: 'Um trade com lucro crescente não é um convite para intervenção precipitada. Respeite as regras de condução de tendência, ajuste seus stops conforme a regra e permita que o mercado entregue o payoff.'
    },
    {
      id: 'waiting',
      kind: 'scenario',
      mood: 'waiting',
      icon: '⏳',
      tag: 'PACIÊNCIA ESTRATÉGICA',
      title: 'Mercado sem oportunidades',
      duration: '3 min',
      description: 'Reforce a paciência e sinta conforto pleno em não operar.',
      script: 'Não operar é uma posição ativa de altíssimo valor. O trader de tendência passa a maior parte do tempo esperando as condições perfeitas. O mercado estará aberto amanhã. Seu capital protegido garante suas escolhas.'
    },
    // BOOST AFIRMAÇÕES
    {
      id: 'disciplined',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Eu sou disciplinado',
      duration: '1 min',
      description: 'Identidade e postura antes de qualquer execução.',
      script: 'Eu sou um trader disciplinado. Eu preparo meu plano, espero pacientemente e executo sem hesitar. Eu não negocio minhas regras por emoção ou impulso.'
    },
    {
      id: 'method',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Eu sigo meu método',
      duration: '1 min',
      description: 'Retorne ao processo quando o ruído aumentar.',
      script: 'Eu sigo meu método rigorosamente. O resultado isolado de um trade não define a qualidade da minha decisão. Boas decisões repetidas geram consistência.'
    },
    {
      id: 'patient',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Eu sou paciente',
      duration: '1 min',
      description: 'A melhor operação do dia pode ser não fazer nada.',
      script: 'Eu sou paciente. Eu espero o contexto adequado, a contração de volatilidade e o gatilho confirmado com risco controlado.'
    },
    {
      id: 'process',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Eu confio no meu processo',
      duration: '1 min',
      description: 'Confiança inabalável baseada em evidências estatísticas.',
      script: 'Eu confio no meu processo. Eu penso em probabilidades e repito decisões estatisticamente favoráveis com serenidade.'
    },
    {
      id: 'consistent',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Eu sou consistente',
      duration: '1 min',
      description: 'Pequenas decisões corretas empilhadas no tempo.',
      script: 'Eu sou consistente. Minha rotina diária protege meu capital e fortalece minha mente para executar com maestria.'
    },
    {
      id: 'probabilities',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Eu penso em probabilidades',
      duration: '1 min',
      description: 'Liberdade mental: sem necessidade de prever o futuro.',
      script: 'Eu penso em probabilidades. Eu aceito perdas pequenas planejadas e permito que o edge do método se desenvolva ao longo de dezenas de trades.'
    },
    {
      id: 'capital',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Eu protejo meu capital',
      duration: '1 min',
      description: 'A sobrevivência no mercado é a base de todo sucesso.',
      script: 'Eu protejo meu capital como meu ativo mais sagrado. A sobrevivência e o controle de drawdown são a base de qualquer riqueza duradoura.'
    },
    {
      id: 'winners',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Eu deixo meus vencedores correrem',
      duration: '1 min',
      description: 'Gestão de posições sem medo de devolver lucros.',
      script: 'Eu deixo meus trades vencedores correrem dentro das regras de tendência. Eu não corto um ganho expressivo por ansiedade ou medo.'
    },
    {
      id: 'wealth',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Eu construo riqueza com calma',
      duration: '1 min',
      description: 'Prosperidade construída com responsabilidade e método.',
      script: 'Eu construo riqueza sustentável com disciplina, paciência e decisões calculadas. Meu patrimônio cresce no ritmo correto.'
    },
    {
      id: 'prosperity',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Eu me permito prosperar',
      duration: '1 min',
      description: 'Crescimento saudável e merecimento sem pressa.',
      script: 'Eu me permito prosperar com clareza. Não preciso acelerar o mercado nem forçar operações para colher resultados consistentes.'
    },
    {
      id: 'peace',
      kind: 'boost',
      icon: '⚡',
      tag: 'BOOST DE IDENTIDADE',
      title: 'Dinheiro e tranquilidade coexistem',
      duration: '1 min',
      description: 'Ambição alinhada à paz de espírito.',
      script: 'Dinheiro e tranquilidade coexistem em harmonia na minha vida. Eu opero com alto padrão técnico sem sacrificar minha paz mental ou meu sono.'
    }
  ];

  let mentalAudioState = {
    tab: 'scenario',
    mood: 'all',
    selected: 'premarket',
    favorites: [],
    history: [],
    isPlaying: false
  };

  // Carrega estado salvo
  try {
    const raw = (window.healthyTrendWorkspace?.storage || localStorage).getItem(MENTAL_AUDIO_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.favorites)) mentalAudioState.favorites = parsed.favorites;
      if (Array.isArray(parsed.history)) mentalAudioState.history = parsed.history;
    }
  } catch (err) {
    // silencioso
  }

  function saveMentalAudioState() {
    try {
      const storage = window.healthyTrendWorkspace?.storage || localStorage;
      storage.setItem(
        MENTAL_AUDIO_STORAGE,
        JSON.stringify({
          favorites: mentalAudioState.favorites,
          history: mentalAudioState.history
        })
      );
    } catch (err) {
      // silencioso
    }
  }

  function mentalAudioById(id) {
    return mentalAudioLibrary.find(item => item.id === id) || mentalAudioLibrary[0];
  }

  function selectMentalMood(mood) {
    mentalAudioState.mood = mood;
    mentalAudioState.tab = 'scenario';
    renderMentalAudioLibrary();
  }

  function selectMentalAudioTab(tab) {
    mentalAudioState.tab = tab;
    if (tab === 'scenario') mentalAudioState.mood = 'all';
    renderMentalAudioLibrary();
  }

  function selectMentalAudio(id) {
    mentalAudioState.selected = id;
    renderMentalAudioLibrary();
    const player = document.getElementById('mentalStudioPlayer');
    if (player && window.innerWidth < 1180) {
      player.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function toggleMentalAudioFavorite(id) {
    const favSet = new Set(mentalAudioState.favorites);
    if (favSet.has(id)) {
      favSet.delete(id);
    } else {
      favSet.add(id);
    }
    mentalAudioState.favorites = Array.from(favSet);
    saveMentalAudioState();
    renderMentalAudioLibrary();
  }

  function playMentalAudio(id) {
    const item = mentalAudioById(id);
    mentalAudioState.selected = id;
    mentalAudioState.history = [id, ...mentalAudioState.history.filter(val => val !== id)].slice(0, 6);
    saveMentalAudioState();

    if (!('speechSynthesis' in window)) {
      if (typeof showToast === 'function') {
        showToast('A narração guiada por áudio não está disponível neste navegador.');
      }
      mentalAudioState.isPlaying = false;
      renderMentalAudioLibrary();
      return;
    }

    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(item.script);
    speech.lang = 'pt-BR';
    speech.rate = 0.88;
    speech.pitch = 0.98;

    speech.onstart = () => {
      mentalAudioState.isPlaying = true;
      updatePlayerUI(true, item);
    };

    speech.onend = () => {
      mentalAudioState.isPlaying = false;
      updatePlayerUI(false, item);
    };

    speech.onerror = () => {
      mentalAudioState.isPlaying = false;
      updatePlayerUI(false, item);
    };

    window.speechSynthesis.speak(speech);
    mentalAudioState.isPlaying = true;
    renderMentalAudioLibrary();
  }

  function stopMentalAudio() {
    window.speechSynthesis?.cancel();
    mentalAudioState.isPlaying = false;
    const selected = mentalAudioById(mentalAudioState.selected);
    updatePlayerUI(false, selected);
    renderMentalAudioLibrary();
  }

  const HERO_MASTER_ART = 'assets/trader-zen/hero-master.jpg';
  const SCENARIO_ART = {
    premarket: 'assets/trader-zen/card-premarket.jpg',
    badmarket: 'assets/trader-zen/card-badmarket.jpg',
    goodmarket: 'assets/trader-zen/card-goodmarket.jpg',
    anxiety: 'assets/trader-zen/card-anxiety.jpg',
    frustration: 'assets/trader-zen/card-frustration.jpg',
    fear: 'assets/trader-zen/card-fear.jpg',
    winner: 'assets/trader-zen/card-winner.jpg',
    waiting: 'assets/trader-zen/card-waiting.jpg'
  };

  let progressTimer = null;
  let playbackElapsedSec = 0;

  function parseDurationSeconds(durationStr) {
    const m = String(durationStr || '').match(/(\d+)/);
    return (m ? Number(m[1]) : 3) * 60;
  }

  function formatSeconds(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  function startProgressTimer(item) {
    stopProgressTimer(false);
    playbackElapsedSec = 0;
    const total = parseDurationSeconds(item.duration);
    progressTimer = setInterval(() => {
      if (!mentalAudioState.isPlaying) {
        stopProgressTimer(false);
        return;
      }
      playbackElapsedSec = Math.min(total, playbackElapsedSec + 1);
      const fill = document.getElementById('tzProgressFill');
      const label = document.getElementById('tzProgressTime');
      if (fill) fill.style.width = `${Math.min(100, (playbackElapsedSec / total) * 100)}%`;
      if (label) label.textContent = `${formatSeconds(playbackElapsedSec)} / ${formatSeconds(total)}`;
    }, 1000);
  }

  function stopProgressTimer(reset) {
    if (progressTimer) {
      clearInterval(progressTimer);
      progressTimer = null;
    }
    if (reset) playbackElapsedSec = 0;
  }

  function updatePlayerUI(isPlaying, item) {
    const player = document.getElementById('mentalStudioPlayer');
    if (player) {
      const artWrap = player.querySelector('.mental-player-art-wrap');
      if (artWrap) artWrap.classList.toggle('is-playing', isPlaying);

      const statusTag = player.querySelector('.mental-player-status-tag');
      if (statusTag) {
        const typeLabel = item.kind === 'boost' ? 'BOOST' : 'GUIA MENTAL';
        statusTag.innerHTML = `
          <span class="mental-status-dot"></span>
          <span>${isPlaying ? 'TOCANDO AGORA' : 'ÁUDIO RECOMENDADO'}</span>
          <span>•</span>
          <span>${typeLabel}</span>
          <span>•</span>
          <span>${item.duration}</span>
        `;
      }

      const playBtn = player.querySelector('[data-mental-play]');
      if (playBtn) {
        playBtn.classList.toggle('is-active', isPlaying);
        playBtn.innerHTML = `
          <span class="mental-play-icon">${isPlaying ? '■' : '▶'}</span>
          <span>${isPlaying ? 'Parar Áudio' : 'Ouvir Agora'}</span>
        `;
        playBtn.onclick = isPlaying ? stopMentalAudio : () => playMentalAudio(item.id);
      }
    }
    if (isPlaying) startProgressTimer(item);
    else stopProgressTimer(true);
  }

  function renderMentalAudioLibrary() {
    const root = document.getElementById('mentalAudioLibraryRoot');
    if (!root) return;

    const selected = mentalAudioById(mentalAudioState.selected);
    const isPlaying = Boolean(mentalAudioState.isPlaying);
    const isSelectedFav = mentalAudioState.favorites.includes(selected.id);
    const scenarioCount = mentalAudioLibrary.filter(item => item.kind === 'scenario').length;
    const boostCount = mentalAudioLibrary.filter(item => item.kind === 'boost').length;

    const moods = [
      { id: 'all', icon: '✦', label: 'Todos os estados' },
      { id: 'pre', icon: '☀', label: 'Pré-mercado' },
      { id: 'market', icon: '📊', label: 'Mercado Intenso' },
      { id: 'anxiety', icon: '🌊', label: 'Ansiedade' },
      { id: 'frustration', icon: '⚡', label: 'Frustração' },
      { id: 'fear', icon: '🛡', label: 'Medo' },
      { id: 'winner', icon: '🏆', label: 'Trade ganho' },
      { id: 'waiting', icon: '⏳', label: 'Sem oportunidades' }
    ];

    let visible = [];
    if (mentalAudioState.tab === 'boost') {
      visible = mentalAudioLibrary.filter(item => item.kind === 'boost');
    } else if (mentalAudioState.tab === 'favorites') {
      visible = mentalAudioLibrary.filter(item => mentalAudioState.favorites.includes(item.id));
    } else {
      visible = mentalAudioLibrary.filter(
        item => item.kind === 'scenario' && (mentalAudioState.mood === 'all' || item.mood === mentalAudioState.mood)
      );
    }

    const cardsHtml = visible.length > 0
      ? visible.map(item => {
          const favorite = mentalAudioState.favorites.includes(item.id);
          const isSelected = item.id === selected.id;
          const isCurrentActive = isPlaying && isSelected;
          const artSrc = SCENARIO_ART[item.id];
          const artLayer = artSrc
            ? `<img class="tz-audio-card-art" src="${artSrc}" alt="" aria-hidden="true" loading="lazy" />`
            : `<div class="tz-audio-card-boost-bg" aria-hidden="true"></div>`;

          return `
            <article class="tz-audio-card ${isSelected ? 'selected' : ''}" onclick="selectMentalAudio('${item.id}')">
              ${artLayer}
              <span class="tz-audio-card-scrim" aria-hidden="true"></span>
              <div class="tz-audio-card-top" onclick="event.stopPropagation()">
                <button class="mental-fav-btn ${favorite ? 'active' : ''}" type="button" onclick="toggleMentalAudioFavorite('${item.id}')" aria-label="${favorite ? 'Remover dos favoritos' : 'Favoritar'}" title="${favorite ? 'Favoritado' : 'Favoritar'}">
                  ${favorite ? '★' : '☆'}
                </button>
              </div>
              <div class="tz-audio-card-content">
                <span class="tz-audio-card-tag">${item.tag || (item.kind === 'boost' ? 'BOOST' : 'GUIA MENTAL')}</span>
                <h3 class="tz-audio-card-title">${item.title}</h3>
                <p class="tz-audio-card-desc">${item.description}</p>
              </div>
              <footer class="tz-audio-card-footer">
                <span class="tz-duration">🎧 ${item.duration}</span>
                <button class="tz-listen-btn ${isCurrentActive ? 'is-playing' : ''}" type="button" onclick="event.stopPropagation(); ${isCurrentActive ? 'stopMentalAudio()' : `playMentalAudio('${item.id}')`}">
                  ${isCurrentActive ? '■ Pausar' : 'Ouvir →'}
                </button>
              </footer>
            </article>
          `;
        }).join('')
      : `<div style="grid-column:1/-1;padding:36px 24px;text-align:center;border-radius:16px;border:1px dashed var(--tz-border);background:var(--tz-surface);color:var(--tz-muted);">
           <p style="margin:0;font-size:14px;font-weight:700;color:var(--tz-text);">Nenhum áudio encontrado nesta categoria.</p>
           <p style="margin:6px 0 0;font-size:12.5px;">Marque áudios como favoritos clicando na estrela ★ para vê-los aqui.</p>
         </div>`;

    const latestId = mentalAudioState.history[0] || selected.id;
    const latest = mentalAudioById(latestId);
    const latestArt = SCENARIO_ART[latest.id];
    const totalSec = parseDurationSeconds(latest.duration);
    const elapsed = isPlaying && selected.id === latest.id ? playbackElapsedSec : 0;
    const pct = totalSec > 0 ? Math.min(100, (elapsed / totalSec) * 100) : 0;

    const historyChips = mentalAudioState.history.length > 0
      ? mentalAudioState.history.map(id => {
          const it = mentalAudioById(id);
          return `
            <button class="mental-history-chip" type="button" onclick="playMentalAudio('${it.id}')" title="Tocar novamente">
              <span>${it.icon}</span>
              <span>${it.title}</span>
              <small style="opacity:.7">(${it.duration})</small>
            </button>
          `;
        }).join('')
      : '<span class="mental-history-empty">Nenhum áudio executado ainda. Escolha um guia acima para iniciar sua prática mental.</span>';

    root.innerHTML = `
      <main class="mental-audio-page">
        <section class="tz-hero" aria-label="Trader Zen">
          <img class="tz-hero-art" src="${HERO_MASTER_ART}" alt="" aria-hidden="true" />
          <div class="tz-hero-scrim" aria-hidden="true"></div>

          <header class="tz-hero-topbar">
            <div class="tz-nav-pills">
              <button class="tz-top-pill zen-library-back" type="button" onclick="go('zen')">← Voltar ao Trader Zen</button>
              <button class="tz-top-pill" type="button" onclick="go('mindset')">🧠 Central da Mentalidade</button>
            </div>
            <div class="tz-breadcrumb">Mentalidade / <strong>Trader Zen</strong> / Biblioteca Mental</div>
          </header>

          <div class="tz-hero-left">
            <div class="tz-hero-kicker">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c2 3 3 6 3 9a3 3 0 0 1-6 0c0-3 1-6 3-9z"/><path d="M12 12c-3-1-6-1-9 1 2 3 5 5 9 5s7-2 9-5c-3-2-6-2-9-1z"/></svg>
              Mentalidade do Trader
            </div>
            <h1 class="tz-hero-title">Trader Zen</h1>
            <p class="tz-hero-subtitle">O apoio certo para o seu equilíbrio mental.</p>
            <p class="tz-hero-desc">Práticas e recursos de suporte para fortalecer a disciplina, controlar as emoções e cultivar o estado mental ideal para operar com consistência.</p>
          </div>

          <section class="mental-studio-player" id="mentalStudioPlayer" aria-label="Áudio recomendado">
            <div class="mental-player-top">
              <div class="mental-player-status-tag">
                <span class="mental-status-dot"></span>
                <span>${isPlaying ? 'TOCANDO AGORA' : 'ÁUDIO RECOMENDADO'}</span>
                <span>•</span>
                <span>${selected.kind === 'boost' ? 'BOOST' : 'GUIA MENTAL'}</span>
                <span>•</span>
                <span>${selected.duration}</span>
              </div>
              <button class="mental-fav-btn ${isSelectedFav ? 'active' : ''}" type="button" onclick="toggleMentalAudioFavorite('${selected.id}')" title="${isSelectedFav ? 'Remover dos favoritos' : 'Favoritar'}">
                ${isSelectedFav ? '★' : '☆'}
              </button>
            </div>
            <div class="mental-player-body">
              <div class="mental-player-art-wrap ${isPlaying ? 'is-playing' : ''}">${selected.icon}</div>
              <div>
                <h2 class="mental-player-title">${selected.title}</h2>
                <p class="mental-player-desc">${selected.description}</p>
              </div>
            </div>
            <button class="mental-play-btn ${isPlaying ? 'is-active' : ''}" type="button" data-mental-play onclick="${isPlaying ? 'stopMentalAudio()' : `playMentalAudio('${selected.id}')`}">
              <span class="mental-play-icon">${isPlaying ? '■' : '▶'}</span>
              <span>${isPlaying ? 'Parar Áudio' : 'Ouvir Agora'}</span>
            </button>
          </section>
        </section>

        <nav class="tz-tabs-wrap" aria-label="Categorias do Trader Zen">
          <button class="tz-tab-btn ${mentalAudioState.tab === 'scenario' ? 'active' : ''}" type="button" onclick="selectMentalAudioTab('scenario')">
            Ideias por Estado Mental <span class="tz-tab-count">(${scenarioCount})</span>
          </button>
          <button class="tz-tab-btn ${mentalAudioState.tab === 'boost' ? 'active' : ''}" type="button" onclick="selectMentalAudioTab('boost')">
            Afirmações Rápidas (BOOST) <span class="tz-tab-count">(${boostCount})</span>
          </button>
          <button class="tz-tab-btn ${mentalAudioState.tab === 'favorites' ? 'active' : ''}" type="button" onclick="selectMentalAudioTab('favorites')">
            Favoritos <span class="tz-tab-count">(${mentalAudioState.favorites.length})</span>
          </button>
        </nav>

        ${mentalAudioState.tab === 'scenario' ? `
          <div class="tz-mood-row" role="tablist" aria-label="Filtrar por estado mental">
            ${moods.map(m => `
              <button class="tz-mood-pill ${mentalAudioState.mood === m.id ? 'active' : ''}" type="button" onclick="selectMentalMood('${m.id}')">
                <span>${m.icon}</span>
                <span>${m.label}</span>
              </button>
            `).join('')}
          </div>
        ` : ''}

        <section class="mental-cards-grid" aria-label="Biblioteca de áudios">
          ${cardsHtml}
        </section>

        <section class="mental-history-panel" aria-label="Últimos áudios ouvidos">
          <div class="tz-history-main">
            <div class="tz-history-badge" aria-hidden="true">🎧</div>
            <div class="tz-history-heading">
              <h2>Últimos Áudios Ouvidos</h2>
              <p>Continue sua evolução mental e retome de onde parou.</p>
            </div>
            <div class="tz-progress-track-wrap">
              <div class="tz-progress-thumb">
                ${latestArt ? `<img src="${latestArt}" alt="" aria-hidden="true" />` : `<span>${latest.icon}</span>`}
              </div>
              <div class="tz-progress-meta">
                <div class="tz-progress-title-row">
                  <span>${latest.title}</span>
                  <span class="tz-progress-time" id="tzProgressTime">${formatSeconds(elapsed)} / ${formatSeconds(totalSec)}</span>
                </div>
                <div class="tz-progress-rail">
                  <div class="tz-progress-fill" id="tzProgressFill" style="width:${pct}%"></div>
                </div>
              </div>
            </div>
            <button class="tz-history-play-btn" type="button" onclick="${isPlaying && selected.id === latest.id ? 'stopMentalAudio()' : `playMentalAudio('${latest.id}')`}" aria-label="${isPlaying && selected.id === latest.id ? 'Parar' : 'Ouvir'} ${latest.title}">
              ${isPlaying && selected.id === latest.id ? '■' : '▶'}
            </button>
          </div>
          <div class="mental-history-chips">${historyChips}</div>
        </section>
      </main>
    `;
  }

  // Exportação para o escopo global (navegador)
  window.mentalAudioLibrary = mentalAudioLibrary;
  window.mentalAudioState = mentalAudioState;
  window.mentalAudioById = mentalAudioById;
  window.selectMentalMood = selectMentalMood;
  window.selectMentalAudioTab = selectMentalAudioTab;
  window.selectMentalAudio = selectMentalAudio;
  window.toggleMentalAudioFavorite = toggleMentalAudioFavorite;
  window.playMentalAudio = playMentalAudio;
  window.stopMentalAudio = stopMentalAudio;
  window.renderMentalAudioLibrary = renderMentalAudioLibrary;

  // Suporte a CommonJS / Node.js (testes unitários)
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      mentalAudioLibrary,
      mentalAudioState,
      mentalAudioById,
      selectMentalMood,
      selectMentalAudioTab,
      selectMentalAudio,
      toggleMentalAudioFavorite,
      playMentalAudio,
      stopMentalAudio,
      renderMentalAudioLibrary
    };
  }
})();
