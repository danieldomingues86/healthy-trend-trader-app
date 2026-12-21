/* Vieses & Armadilhas Mentais — Modelo de Domínio e Acervo Educacional Migrado */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MentalBiasesModel = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'healthy-trend-mental-biases-v1';

  const CATEGORIES = Object.freeze([
    Object.freeze({
      id: 'fear-anxiety',
      label: 'Medo e Ansiedade',
      shortLabel: 'Medo & Ansiedade',
      icon: '🌊',
      description: 'Medo de ficar de fora, medo de perder ou devolver lucros, hesitação, ansiedade operacional e saídas prematuras.'
    }),
    Object.freeze({
      id: 'impulsivity-reaction',
      label: 'Impulsividade e Reação Emocional',
      shortLabel: 'Impulsividade',
      icon: '⚡',
      description: 'Operação por vingança, euforia, frustração pós-stop, impaciência, interferência contínua e operar sob estresse.'
    }),
    Object.freeze({
      id: 'judgment-biases',
      label: 'Vieses de Julgamento',
      shortLabel: 'Julgamento',
      icon: '🧩',
      description: 'Excesso de confiança, viés de recência, necessidade de ter razão e decisões sem padrão qualificado.'
    }),
    Object.freeze({
      id: 'outcome-traps',
      label: 'Armadilhas de Resultado',
      shortLabel: 'Resultados',
      icon: '⚖️',
      description: 'Aversão à perda, retenção de posições perdedoras e ganância descontrolada diante de lucros flutuantes.'
    })
  ]);

  const CONTENT_KINDS = Object.freeze({
    bias: Object.freeze({
      id: 'bias',
      label: 'Viés Cognitivo',
      pluralLabel: 'Vieses Cognitivos',
      explanationLabel: 'Armadilha Psicológica',
      consequenceLabel: 'Consequências na Tomada de Decisão',
      preventionLabel: 'Como Reconhecer e Evitar · Defesa Sistemática'
    }),
    emotion: Object.freeze({
      id: 'emotion',
      label: 'Impulso Emocional',
      pluralLabel: 'Impulsos Emocionais',
      explanationLabel: 'Gatilho no Contexto de Trading',
      signalsLabel: 'Como Aparece no Comportamento do Trader',
      preventionLabel: 'Como Reconhecer e Evitar · Antídoto Prático'
    }),
    trap: Object.freeze({
      id: 'trap',
      label: 'Armadilha Comportamental',
      pluralLabel: 'Armadilhas Comportamentais',
      explanationLabel: 'Como Aparece · Comportamento Tóxico',
      preventionLabel: 'Como Evitar · Padrão Saudável'
    })
  });

  /*
   * Acervo 100% migrado dos conteúdos educacionais existentes no software
   * (anteriormente dispersos nas abas estáticas de #emotionalintelligence),
   * preservando significado original, imagens e orientações práticas.
   */
  const ITEMS = Object.freeze([
    // =========================================================================
    // CATEGORIA 1: MEDO E ANSIEDADE
    // =========================================================================
    Object.freeze({
      id: 'bias-fomo',
      legacyId: 'biases-02',
      legacySource: 'emotionalintelligence:biases',
      category: 'fear-anxiety',
      kind: 'bias',
      name: 'Medo de Ficar de Fora',
      secondaryName: 'Impulso de entrar tarde por receio de perder o movimento',
      tagline: 'Medo de ficar de fora',
      icon: '🏃',
      image: 'assets/bias-fomo.jpg',
      keywords: ['fomo', 'fear of missing out', 'medo de ficar de fora', 'esticado', 'topo', 'euforia'],
      explanation: 'Ver um ativo disparando sem você e sentir urgência imediata de entrar na euforia.',
      behaviorSignals: [],
      decisionImpact: 'Comprar no topo de candles esticados longe das médias com risco/retorno desfavorável.',
      prevention: Object.freeze([
        'Nunca comprar após 3 candles de alta longe da média móvel',
        'Se perdeu o movimento, aguardar contração',
        'O mercado abre todos os dias com novas chances'
      ]),
      practiceLink: Object.freeze({
        label: 'Treinar meta "Não entrar por FOMO" na Prática Deliberada',
        route: 'tradertraining',
        catalogId: 'psy-fomo'
      })
    }),
    Object.freeze({
      id: 'emotion-medo',
      legacyId: 'emotions-01',
      legacySource: 'emotionalintelligence:emotions',
      category: 'fear-anxiety',
      kind: 'emotion',
      name: 'Medo',
      secondaryName: 'Paralisia, hesitação e proteção prematura',
      tagline: 'Paralisia ou hesitação',
      icon: '😨',
      image: 'assets/emotion-medo.jpg',
      keywords: ['medo', 'fear', 'hesitação', 'hesitacao', 'paralisia', 'devolver lucro', 'apertar stop'],
      explanation: 'Perda recente, tamanho de lote excessivo ou medo de devolver lucros acumulados.',
      behaviorSignals: Object.freeze([
        'Hesitação para puxar o gatilho',
        'Apertar o stop cedo demais',
        'Paralisia diante de setups Grade A'
      ]),
      decisionImpact: null,
      prevention: Object.freeze([
        'Diminuir o tamanho da posição',
        'Focar em executar 100 trades de processo',
        'Aceitar a perda como custo operacional'
      ]),
      practiceLink: Object.freeze({
        label: 'Ouvir guia "Medo de entrar ou hesitação" na Biblioteca Mental',
        route: 'audiolibrary',
        audioId: 'fear'
      })
    }),
    Object.freeze({
      id: 'emotion-ansiedade',
      legacyId: 'emotions-02',
      legacySource: 'emotionalintelligence:emotions',
      category: 'fear-anxiety',
      kind: 'emotion',
      name: 'Ansiedade',
      secondaryName: 'Incerteza, vigilância excessiva e agitação',
      tagline: 'Incerteza e agitação',
      icon: '😟',
      image: 'assets/emotion-ansiedade.jpg',
      keywords: ['ansiedade', 'anxiety', 'incerteza', 'duvida', 'dúvida', 'tick a tick', 'celular', 'agitacao'],
      explanation: 'Ficar olhando cotações tick a tick ou operar com tamanho acima do suportado.',
      behaviorSignals: Object.freeze([
        'Taquicardia e inquietação física',
        'Checar celular compulsivamente',
        'Dificuldade para aguardar o candle'
      ]),
      decisionImpact: null,
      prevention: Object.freeze([
        'Afastar-se da tela após enviar a ordem',
        'Deixar os stops na corretora (não mexer)',
        '3 min de respiração consciente no Zen'
      ]),
      practiceLink: Object.freeze({
        label: 'Praticar respiração consciente no Trader Zen',
        route: 'zen',
        practiceId: 'breathing'
      })
    }),
    Object.freeze({
      id: 'trap-perseguir-preco',
      legacyId: 'behaviors-01',
      legacySource: 'emotionalintelligence:behaviors',
      category: 'fear-anxiety',
      kind: 'trap',
      name: 'Perseguir preço esticado',
      secondaryName: 'Entrada atrasada fora do ponto planejado',
      tagline: 'Assimetria comprometida por urgência',
      icon: '🏃‍♂️',
      image: null,
      keywords: ['perseguir preço', 'esticado', 'chase', 'stop longo', 'pullback', 'contração', 'fomo'],
      explanation: 'Comprar quando o ativo já esticou longe das médias móveis, assumindo stop longo e risco desproporcional.',
      behaviorSignals: [],
      decisionImpact: null,
      prevention: Object.freeze([
        'Aguardar contração de volatilidade ou pullback nas médias móveis com gatilho claro.'
      ]),
      practiceLink: Object.freeze({
        label: 'Treinar "Respeitar o ponto de entrada planejado" na Prática Deliberada',
        route: 'tradertraining',
        catalogId: 'exec-entry-point'
      })
    }),
    Object.freeze({
      id: 'trap-sair-cedo-vencedor',
      legacyId: 'behaviors-03',
      legacySource: 'emotionalintelligence:behaviors',
      category: 'fear-anxiety',
      kind: 'trap',
      name: 'Sair cedo da operação vencedora',
      secondaryName: 'Realização prematura por medo de devolução',
      tagline: 'Corte precoce da assimetria positiva',
      icon: '✂️',
      image: null,
      keywords: ['sair cedo', 'saída precoce', 'lucro prematuro', 'medo de devolver', 'recuo', 'vencedor'],
      explanation: 'Zerar a posição inteira com lucro mínimo no primeiro candle de recuo por medo de devolver.',
      behaviorSignals: [],
      decisionImpact: null,
      prevention: Object.freeze([
        'Executar a venda parcial programada no alvo técnico e conduzir o restante conforme o plano de saída.'
      ]),
      practiceLink: Object.freeze({
        label: 'Treinar "Não realizar lucro prematuramente por medo" na Prática Deliberada',
        route: 'tradertraining',
        catalogId: 'psy-premature-profit'
      })
    }),

    // =========================================================================
    // CATEGORIA 2: IMPULSIVIDADE E REAÇÃO EMOCIONAL
    // =========================================================================
    Object.freeze({
      id: 'bias-revenge-trading',
      legacyId: 'biases-06',
      legacySource: 'emotionalintelligence:biases',
      category: 'impulsivity-reaction',
      kind: 'bias',
      name: 'Operação por Vingança',
      secondaryName: 'Reação impulsiva para recuperar prejuízo',
      tagline: 'Reação emocional destrutiva',
      icon: '⚔️',
      image: 'assets/bias-revenge-trading.jpg',
      keywords: ['revenge trading', 'vingança', 'vinganca', 'recuperar prejuízo', 'recuperar perda', 'dar o troco', 'stop'],
      explanation: 'Tentar "dar o troco" no ativo ou recuperar o prejuízo no mesmo pregão após um stop doloroso.',
      behaviorSignals: [],
      decisionImpact: 'Operações impulsivas sem setup, com lote dobrado e violação total do plano.',
      prevention: Object.freeze([
        'Intervalo obrigatório de 15 min após stop',
        'Limite máximo de 2 perdas por pregão',
        'Fazer check-in no Meu Estado Mental'
      ]),
      practiceLink: Object.freeze({
        label: 'Treinar "Não operar por vingança" na Prática Deliberada',
        route: 'tradertraining',
        catalogId: 'psy-revenge'
      })
    }),
    Object.freeze({
      id: 'emotion-euforia',
      legacyId: 'emotions-03',
      legacySource: 'emotionalintelligence:emotions',
      category: 'impulsivity-reaction',
      kind: 'emotion',
      name: 'Euforia',
      secondaryName: 'Deslumbramento após sequência vencedora',
      tagline: 'Falsa invencibilidade',
      icon: '🥳',
      image: 'assets/emotion-euforia.jpg',
      keywords: ['euforia', 'euphoria', 'invencibilidade', 'sequência de ganhos', 'aumentar lote', 'dominar o mercado'],
      explanation: 'Sequência de 3 ou mais trades vencedores gerando excesso de confiança.',
      behaviorSignals: Object.freeze([
        'Aumento arbitrário de lote',
        'Desdém pelo risco e stop loss',
        'Sensação de "dominar o mercado"'
      ]),
      decisionImpact: null,
      prevention: Object.freeze([
        'Pausa obrigatória de 30 minutos',
        'Manter o Position Sizing invariável',
        'Reconhecer a variância estatística'
      ]),
      practiceLink: Object.freeze({
        label: 'Ouvir guia "Dia bom: controlar euforia" na Biblioteca Mental',
        route: 'audiolibrary',
        audioId: 'goodmarket'
      })
    }),
    Object.freeze({
      id: 'emotion-frustracao',
      legacyId: 'emotions-05',
      legacySource: 'emotionalintelligence:emotions',
      category: 'impulsivity-reaction',
      kind: 'emotion',
      name: 'Frustração',
      secondaryName: 'Irritação e sentimento de injustiça pós-stop',
      tagline: 'Revolta contra o mercado',
      icon: '😤',
      image: 'assets/emotion-frustracao.jpg',
      keywords: ['frustração', 'frustracao', 'frustration', 'raiva', 'violinado', 'injustiça', 'vingança'],
      explanation: 'Ser violinado (stop acionado e logo depois o preço atinge o alvo planejado).',
      behaviorSignals: Object.freeze([
        'Sentimento de injustiça e raiva',
        'Vontade de operar por vingança',
        'Discutir mentalmente com o gráfico'
      ]),
      decisionImpact: null,
      prevention: Object.freeze([
        'Intervalo de 15 min longe do terminal',
        'Aceitar o ruído estatístico inerente',
        'Lembrar: o stop protegeu seu capital'
      ]),
      practiceLink: Object.freeze({
        label: 'Ouvir guia "Frustração ou sequência de perdas" na Biblioteca Mental',
        route: 'audiolibrary',
        audioId: 'frustration'
      })
    }),
    Object.freeze({
      id: 'emotion-impaciencia',
      legacyId: 'emotions-06',
      legacySource: 'emotionalintelligence:emotions',
      category: 'impulsivity-reaction',
      kind: 'emotion',
      name: 'Impaciência',
      secondaryName: 'Urgência em mercados laterais ou sem contexto',
      tagline: 'Pressa e falta de foco',
      icon: '⌛',
      image: 'assets/emotion-impaciencia.jpg',
      keywords: ['impaciência', 'impaciencia', 'pressa', 'mercado lateral', 'ilíquidos', 'grade d', 'tédio'],
      explanation: 'Mercado lateral, sem tendência ou sem setups claros por dias seguidos.',
      behaviorSignals: Object.freeze([
        'Buscar operações em papéis ilíquidos',
        'Forçar entradas em setups Grade D',
        'Operar apenas pelo tédio de estar fora'
      ]),
      decisionImpact: null,
      prevention: Object.freeze([
        'Estar em caixa também é uma posição',
        'Desligar o terminal e ler Trader Wisdom',
        'Preservar capital para tendências reais'
      ]),
      practiceLink: Object.freeze({
        label: 'Explorar Sabedoria do Trader',
        route: 'wisdom'
      })
    }),
    Object.freeze({
      id: 'trap-aumentar-risco-pos-perda',
      legacyId: 'behaviors-02',
      legacySource: 'emotionalintelligence:behaviors',
      category: 'impulsivity-reaction',
      kind: 'trap',
      name: 'Aumentar risco após perda',
      secondaryName: 'Escalada de lote durante drawdown',
      tagline: 'Tentativa impulsiva de anular prejuízo recente',
      icon: '💣',
      image: null,
      keywords: ['aumentar risco', 'dobrar lote', 'recuperar perda', 'drawdown', 'ramp-up', 'alavancagem'],
      explanation: 'Dobrar o tamanho do lote após um loss para tentar zerar o prejuízo rapidamente no mesmo dia.',
      behaviorSignals: [],
      decisionImpact: null,
      prevention: Object.freeze([
        'Em fases de drawdown, reduzir para o perfil Risk Ramp-Up (risco 0,15% e máx 3 posições) ou pausar.'
      ]),
      practiceLink: Object.freeze({
        label: 'Treinar "Não tentar recuperar uma perda" na Prática Deliberada',
        route: 'tradertraining',
        catalogId: 'psy-recover'
      })
    }),
    Object.freeze({
      id: 'trap-interferencia-ordem',
      legacyId: 'behaviors-04',
      legacySource: 'emotionalintelligence:behaviors',
      category: 'impulsivity-reaction',
      kind: 'trap',
      name: 'Interferência contínua na ordem',
      secondaryName: 'Microgestão ansiosa de stops e alvos',
      tagline: 'Sabotagem da execução durante a oscilação',
      icon: '🕹️',
      image: null,
      keywords: ['interferência', 'interferencia', 'mexer em ordens', 'cancelar stop', 'mudar alvo', 'oscilação'],
      explanation: 'Ficar mexendo em ordens, cancelando stops manualmente ou mudando alvos a cada oscilação.',
      behaviorSignals: [],
      decisionImpact: null,
      prevention: Object.freeze([
        'Planejar entrada, stop e alvo antes do mercado abrir e deixar o plano agir sem interferência.'
      ]),
      practiceLink: Object.freeze({
        label: 'Treinar "Não interferir emocionalmente na operação" na Prática Deliberada',
        route: 'tradertraining',
        catalogId: 'psy-interfere'
      })
    }),
    Object.freeze({
      id: 'trap-tedio-adrenalina',
      legacyId: 'behaviors-06',
      legacySource: 'emotionalintelligence:behaviors',
      category: 'impulsivity-reaction',
      kind: 'trap',
      name: 'Operar por tédio ou adrenalina',
      secondaryName: 'Busca de estímulo em vez de vantagem estatística',
      tagline: 'Overtrading por necessidade de ação',
      icon: '🎯',
      image: null,
      keywords: ['tédio', 'tedio', 'adrenalina', 'overtrading', 'caixa é posição', 'aleatórias'],
      explanation: 'Abrir operações aleatórias apenas para sentir a emoção de estar no jogo ou passar o tempo.',
      behaviorSignals: [],
      decisionImpact: null,
      prevention: Object.freeze([
        'Aceitar ficar em caixa quando o mercado não oferece contexto saudável. Caixa é posição.'
      ]),
      practiceLink: Object.freeze({
        label: 'Ouvir guia "Mercado sem oportunidades" na Biblioteca Mental',
        route: 'audiolibrary',
        audioId: 'waiting'
      })
    }),
    Object.freeze({
      id: 'trap-estresse-emocional',
      legacyId: 'behaviors-07',
      legacySource: 'emotionalintelligence:behaviors',
      category: 'impulsivity-reaction',
      kind: 'trap',
      name: 'Operar sob estresse emocional',
      secondaryName: 'Decisões tomadas sob fadiga, raiva ou pressão externa',
      tagline: 'Capital psicológico vulnerável',
      icon: '⚡',
      image: null,
      keywords: ['estresse', 'cansaço', 'raiva', 'distração', 'estado mental', 'agitado'],
      explanation: 'Operar sob estresse pessoal, cansaço físico, raiva ou distração familiar/profissional.',
      behaviorSignals: [],
      decisionImpact: null,
      prevention: Object.freeze([
        'Fazer o check-in no Meu Estado Mental. Se estiver agitado ou ansioso, não operar no dia.'
      ]),
      practiceLink: Object.freeze({
        label: 'Fazer check-in no Meu Estado Mental',
        route: 'mindset',
        action: 'checkin'
      })
    }),

    // =========================================================================
    // CATEGORIA 3: VIESES DE JULGAMENTO
    // =========================================================================
    Object.freeze({
      id: 'bias-overconfidence',
      legacyId: 'biases-03',
      legacySource: 'emotionalintelligence:biases',
      category: 'judgment-biases',
      kind: 'bias',
      name: 'Excesso de Confiança',
      secondaryName: 'Superestimar controle e precisão nas decisões',
      tagline: 'Ilusão de maestria',
      icon: '👑',
      image: 'assets/bias-overconfidence.jpg',
      keywords: ['overconfidence', 'excesso de confiança', 'excesso de confianca', 'genialidade', 'rubric', 'sizing'],
      explanation: 'Acreditar que os ganhos recentes derivam de genialidade pessoal e não de um mercado em tendência.',
      behaviorSignals: [],
      decisionImpact: 'Aumentar o percentual de risco por trade e ignorar filtros de qualidade do Rubric.',
      prevention: Object.freeze([
        'Position Sizing invariável por Grade de setup',
        'Respeitar o teto de 6 posições simultâneas',
        'Humildade estatística perante a variância'
      ]),
      practiceLink: Object.freeze({
        label: 'Revisar Checklist Pré-Trade em Regras do Trader',
        route: 'traderrules'
      })
    }),
    Object.freeze({
      id: 'bias-recency-bias',
      legacyId: 'biases-04',
      legacySource: 'emotionalintelligence:biases',
      category: 'judgment-biases',
      kind: 'bias',
      name: 'Viés de Recência',
      secondaryName: 'Peso excessivo aos últimos resultados',
      tagline: 'Miopia do último pregão',
      icon: '🔄',
      image: 'assets/bias-recency-bias.jpg',
      keywords: ['recency bias', 'viés de recência', 'vies de recencia', 'recência', 'últimos trades', 'abandonar sistema', '20 trades'],
      explanation: 'Julgar a qualidade do seu método com base nos últimos 2 ou 3 trades recentes.',
      behaviorSignals: [],
      decisionImpact: 'Abandonar um sistema lucrativo durante um drawdown natural ou mudar de estratégia toda semana.',
      prevention: Object.freeze([
        'Avaliar consistência em blocos de 20 trades',
        'Foco na expectativa matemática de longo prazo',
        'Registrar métricas no Diário do Trader'
      ]),
      practiceLink: Object.freeze({
        label: 'Registrar e revisar métricas no Diário de Trader',
        route: 'journal'
      })
    }),
    Object.freeze({
      id: 'bias-need-to-be-right',
      legacyId: 'biases-05',
      legacySource: 'emotionalintelligence:biases',
      category: 'judgment-biases',
      kind: 'bias',
      name: 'Necessidade de Ter Razão',
      secondaryName: 'Apego ao ego acima da disciplina do processo',
      tagline: 'Ego versus Lucro',
      icon: '🎯',
      image: 'assets/bias-need-to-be-right.jpg',
      keywords: ['need to be right', 'necessidade de estar certo', 'ego', 'vaidade', 'preço médio', 'remover stop'],
      explanation: 'Priorizar o ego e a vaidade sobre o lucro real. Tentar provar que o mercado está errado.',
      behaviorSignals: [],
      decisionImpact: 'Remover stops ou fazer preço médio contra a tendência para não admitir o erro da análise.',
      prevention: Object.freeze([
        'Você quer estar certo ou ganhar dinheiro?',
        'O mercado tem sempre razão soberana',
        'Errar pequeno para vencer grande nas tendências'
      ]),
      practiceLink: Object.freeze({
        label: 'Treinar "Respeitar o stop inicial" na Prática Deliberada',
        route: 'tradertraining',
        catalogId: 'exec-initial-stop'
      })
    }),
    Object.freeze({
      id: 'trap-operar-sem-setup',
      legacyId: 'behaviors-05',
      legacySource: 'emotionalintelligence:behaviors',
      category: 'judgment-biases',
      kind: 'trap',
      name: 'Operar sem padrão catalogado',
      secondaryName: 'Decisão guiada por ruído externo, dicas ou intuição',
      tagline: 'Substituição de critério objetivo por opinião',
      icon: '🎲',
      image: null,
      keywords: ['sem setup', 'rede social', 'dicas de terceiros', 'notícia', 'intuição', 'sensação', 'rubric'],
      explanation: 'Entrar por "sensação", notícia em rede social, dicas de terceiros ou intuição de momento.',
      behaviorSignals: [],
      decisionImpact: null,
      prevention: Object.freeze([
        'Operar estritamente oportunidades catalogadas na Trading Rubric com Grade A ou Grade B.'
      ]),
      practiceLink: Object.freeze({
        label: 'Treinar "Fazer o checklist antes da entrada" na Prática Deliberada',
        route: 'tradertraining',
        catalogId: 'proc-checklist'
      })
    }),

    // =========================================================================
    // CATEGORIA 4: ARMADILHAS DE RESULTADO
    // =========================================================================
    Object.freeze({
      id: 'bias-loss-aversion',
      legacyId: 'biases-01',
      legacySource: 'emotionalintelligence:biases',
      category: 'outcome-traps',
      kind: 'bias',
      name: 'Aversão à Perda',
      secondaryName: 'A dor de perder pesa mais que o ganho equivalente',
      tagline: 'Viés evolutivo de sofrimento',
      icon: '📉',
      image: 'assets/bias-loss-aversion.jpg',
      keywords: ['loss aversion', 'aversão à perda', 'aversao a perda', 'segurar perdedora', 'stop loss', 'oco'],
      explanation: 'A dor psicológica de perder R$ 1.000 é duas vezes maior que o prazer de ganhar R$ 1.000.',
      behaviorSignals: [],
      decisionImpact: 'Segurar posições perdedoras na esperança de voltar ao zero, transformando pequenas perdas em grandes catástrofes.',
      prevention: Object.freeze([
        'Tratar o stop loss como custo fixo de empresa',
        'O primeiro prejuízo é sempre o menor prejuízo',
        'Ordem OCO enviada direto para a corretora'
      ]),
      practiceLink: Object.freeze({
        label: 'Treinar "Aceitar uma operação perdedora" na Prática Deliberada',
        route: 'tradertraining',
        catalogId: 'psy-accept-loss'
      })
    }),
    Object.freeze({
      id: 'emotion-ganancia',
      legacyId: 'emotions-04',
      legacySource: 'emotionalintelligence:emotions',
      category: 'outcome-traps',
      kind: 'emotion',
      name: 'Ganância',
      secondaryName: 'Apego exagerado ao ganho extraordinário',
      tagline: 'Ambição descontrolada',
      icon: '🤑',
      image: 'assets/emotion-ganancia.jpg',
      keywords: ['ganância', 'ganancia', 'greed', 'trade da vida', 'mudar alvos', 'parcial', 'breakeven'],
      explanation: 'Lucro expressivo na tela superando as expectativas do planejamento.',
      behaviorSignals: Object.freeze([
        'Ignorar a realização parcial técnica',
        'Mudar alvos no meio da operação',
        'Querer "o trade da vida"'
      ]),
      decisionImpact: null,
      prevention: Object.freeze([
        'Executar venda parcial no alvo técnico',
        'Conduzir restante com stop no breakeven',
        'Proteger o capital acumulado'
      ]),
      practiceLink: Object.freeze({
        label: 'Ouvir guia "Trade ganhando muito: manter calma" na Biblioteca Mental',
        route: 'audiolibrary',
        audioId: 'winner'
      })
    })
  ]);

  /*
   * Lacunas editoriais identificadas na auditoria (oportunidades futuras).
   * Mantidas estritamente separadas de ITEMS para não fabricar conteúdo como se já existisse.
   */
  const DOCUMENTED_GAPS = Object.freeze([
    Object.freeze({ id: 'gap-fud', term: 'FUD (Fear, Uncertainty and Doubt)', note: 'Sigla não documentada anteriormente no software (os estados de Medo e Ansiedade/Incerteza existem em Medo e Ansiedade).' }),
    Object.freeze({ id: 'gap-confirmation', term: 'Viés de Confirmação (Confirmation Bias)', note: 'Citado apenas no título do Cap. 4 do Livro 6 do Manual, sem corpo explicativo dedicado.' }),
    Object.freeze({ id: 'gap-anchoring', term: 'Ancoragem (Anchoring Bias)', note: 'Oportunidade futura de conteúdo educacional.' }),
    Object.freeze({ id: 'gap-herd', term: 'Efeito Manada (Herd Behavior)', note: 'Mencionado apenas indiretamente em "notícia em rede social e dicas de terceiros" (Operar sem setup catalogado).' }),
    Object.freeze({ id: 'gap-gambler', term: 'Falácia do Jogador (Gambler’s Fallacy)', note: 'Oportunidade futura de conteúdo educacional.' }),
    Object.freeze({ id: 'gap-sunk-cost', term: 'Custo Afundado (Sunk Cost Fallacy)', note: 'Oportunidade futura de conteúdo educacional.' }),
    Object.freeze({ id: 'gap-disposition', term: 'Efeito Disposição (Disposition Effect)', note: 'Seus dois efeitos práticos estão cobertos em Loss Aversion e Sair cedo do trade vencedor, sem card próprio com esse nome.' })
  ]);

  function normalizeText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function getCategoryById(categoryId) {
    return CATEGORIES.find((c) => c.id === categoryId) || null;
  }

  function getItemById(itemId) {
    return ITEMS.find((item) => item.id === itemId || item.legacyId === itemId) || null;
  }

  function resolveInitialFilter(rawParam) {
    const clean = normalizeText(rawParam);
    if (!clean || clean === 'all' || clean === 'todos') {
      return { category: 'all', kind: 'all', query: '', focusItemId: null };
    }

    const directCat = CATEGORIES.find((c) => c.id === clean || normalizeText(c.shortLabel) === clean || normalizeText(c.label) === clean);
    if (directCat) {
      return { category: directCat.id, kind: 'all', query: '', focusItemId: null };
    }

    if (clean === 'biases' || clean === 'bias' || clean === 'vieses') {
      return { category: 'all', kind: 'bias', query: '', focusItemId: null };
    }
    if (clean === 'emotions' || clean === 'emotion' || clean === 'emocoes') {
      return { category: 'all', kind: 'emotion', query: '', focusItemId: null };
    }
    if (clean === 'behaviors' || clean === 'traps' || clean === 'trap' || clean === 'comportamentos' || clean === 'armadilhas') {
      return { category: 'all', kind: 'trap', query: '', focusItemId: null };
    }

    const directItem = ITEMS.find(
      (it) =>
        it.id === clean ||
        normalizeText(it.name) === clean ||
        it.keywords.some((kw) => normalizeText(kw) === clean)
    );
    if (directItem) {
      return {
        category: directItem.category,
        kind: 'all',
        query: '',
        focusItemId: directItem.id
      };
    }

    return { category: 'all', kind: 'all', query: String(rawParam || '').trim(), focusItemId: null };
  }

  function buildSearchCorpus(item) {
    const cat = getCategoryById(item.category);
    const kindMeta = CONTENT_KINDS[item.kind];
    return normalizeText([
      item.id,
      item.name,
      item.secondaryName,
      item.tagline,
      cat ? cat.label : '',
      kindMeta ? kindMeta.label : '',
      item.explanation,
      item.decisionImpact,
      ...(item.keywords || []),
      ...(item.behaviorSignals || []),
      ...(item.prevention || [])
    ].filter(Boolean).join(' '));
  }

  function filterItems(options = {}) {
    const {
      category = 'all',
      kind = 'all',
      query = '',
      favoritesOnly = false,
      studiedOnly = false,
      favorites = [],
      studied = []
    } = options;

    const favSet = new Set(Array.isArray(favorites) ? favorites : []);
    const studiedSet = new Set(Array.isArray(studied) ? studied : []);
    const tokens = normalizeText(query).split(/\s+/).filter(Boolean);

    return ITEMS.filter((item) => {
      if (category && category !== 'all' && item.category !== category) return false;
      if (kind && kind !== 'all' && item.kind !== kind) return false;
      if (favoritesOnly && !favSet.has(item.id)) return false;
      if (studiedOnly && !studiedSet.has(item.id)) return false;
      if (tokens.length > 0) {
        const corpus = buildSearchCorpus(item);
        if (!tokens.every((token) => corpus.includes(token))) return false;
      }
      return true;
    });
  }

  function groupItemsByCategory(items = ITEMS) {
    const list = Array.isArray(items) ? items : [];
    return CATEGORIES
      .map((cat) => ({
        category: cat,
        items: list.filter((item) => item.category === cat.id)
      }))
      .filter((group) => group.items.length > 0);
  }

  function loadUserState(storage) {
    const fallback = { version: 1, favorites: [], studied: [], lastVisitedId: null };
    if (!storage || typeof storage.getItem !== 'function') return fallback;
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      const validIds = new Set(ITEMS.map((i) => i.id));
      return {
        version: 1,
        favorites: Array.isArray(parsed.favorites) ? [...new Set(parsed.favorites.filter((id) => validIds.has(id)))] : [],
        studied: Array.isArray(parsed.studied) ? [...new Set(parsed.studied.filter((id) => validIds.has(id)))] : [],
        lastVisitedId: validIds.has(parsed.lastVisitedId) ? parsed.lastVisitedId : null
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveUserState(storage, state) {
    if (!storage || typeof storage.setItem !== 'function') return;
    try {
      const validIds = new Set(ITEMS.map((i) => i.id));
      const clean = {
        version: 1,
        favorites: Array.isArray(state?.favorites) ? [...new Set(state.favorites.filter((id) => validIds.has(id)))] : [],
        studied: Array.isArray(state?.studied) ? [...new Set(state.studied.filter((id) => validIds.has(id)))] : [],
        lastVisitedId: validIds.has(state?.lastVisitedId) ? state.lastVisitedId : null
      };
      storage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (_) {}
  }

  function toggleListEntry(list, itemId) {
    const validIds = new Set(ITEMS.map((i) => i.id));
    if (!validIds.has(itemId)) return Array.isArray(list) ? [...list] : [];
    const set = new Set(Array.isArray(list) ? list : []);
    if (set.has(itemId)) set.delete(itemId);
    else set.add(itemId);
    return [...set];
  }

  function getCounts(userState = {}) {
    const byCategory = {};
    CATEGORIES.forEach((cat) => {
      byCategory[cat.id] = ITEMS.filter((i) => i.category === cat.id).length;
    });
    const byKind = {
      bias: ITEMS.filter((i) => i.kind === 'bias').length,
      emotion: ITEMS.filter((i) => i.kind === 'emotion').length,
      trap: ITEMS.filter((i) => i.kind === 'trap').length
    };
    const favoritesCount = Array.isArray(userState.favorites) ? userState.favorites.length : 0;
    const studiedCount = Array.isArray(userState.studied) ? userState.studied.length : 0;
    return {
      total: ITEMS.length,
      byCategory,
      byKind,
      favoritesCount,
      studiedCount,
      studiedPct: ITEMS.length ? Math.round((studiedCount / ITEMS.length) * 100) : 0
    };
  }

  return Object.freeze({
    STORAGE_KEY,
    CATEGORIES,
    CONTENT_KINDS,
    ITEMS,
    DOCUMENTED_GAPS,
    normalizeText,
    getCategoryById,
    getItemById,
    resolveInitialFilter,
    filterItems,
    groupItemsByCategory,
    loadUserState,
    saveUserState,
    toggleListEntry,
    getCounts
  });
});
