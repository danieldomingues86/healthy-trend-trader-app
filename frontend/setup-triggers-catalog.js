(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SetupTriggersCatalog = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TRIGGERS = [
    {
      id: 'INSIDE_BAR',
      name: 'Inside Bar',
      shortLabel: 'Inside Bar',
      whatIs: 'Candle cuja máxima é menor que a máxima do candle anterior e cuja mínima é maior que a mínima do candle anterior. Ou seja, o candle fica totalmente contido dentro dos limites do candle anterior.',
      howToIdentify: 'Identifique um candle que esteja completamente contido dentro da amplitude (máxima e mínima) do candle imediatamente anterior (candle-mãe). Visualmente, é uma barra estreita contida dentro da barra precedente.',
      concept: 'Representa uma pausa, contração de volatilidade ou indecisão momentânea após um movimento prévio. Comprime a volatilidade antes de uma retomada expansiva a favor da tendência.',
      conditions: [
        'Ocorre preferencialmente em tendência de alta alinhada (médias móveis inclinadas para cima).',
        'Surge em região de repouso ou suporte dinâmico (próximo à SMA 7 ou topo anterior rompido).',
        'O candle anterior (mãe) estabelece o intervalo máximo de referência para o rompimento.'
      ],
      entryTrigger: 'Compra 1 tick/ponto acima da máxima da Inside Bar.',
      stop: '1 tick/ponto (R$ 0,01) abaixo da mínima do candle anterior (barra-mãe). Regra mandatória do método: NUNCA posicionar o stop no mesmo candle que dispara o trade.',
      visualExample: [
        '    [Candle Mãe]       [Inside Bar]',
        '        | Máxima',
        '      ┌───┐                  | Máxima (menor) <-- Superação = COMPRA',
        '      │   │                ┌───┐',
        '      │   │                └───┘',
        '      │   │                  | Mínima (maior) [NÃO posicionar stop aqui]',
        '      └───┘',
        '        | Mínima <-- STOP 1 tick (0,01) abaixo da mínima do CANDLE ANTERIOR (barra-mãe)'
      ].join('\n'),
      observations: 'Evite Inside Bars excessivamente amplas ou em mercados laterais sem direção definida. O setup ganha alta probabilidade quando acompanhado de volume decrescente durante a contração e expansão de volume no rompimento.'
    },
    {
      id: 'PFR_COMPRA',
      name: 'PFR de Compra',
      shortLabel: 'PFR de Compra',
      whatIs: 'Padrão de Fechamento de Reversão de fundo formado por 3 candles. A mínima do candle de sinal deve ser estritamente inferior às mínimas dos dois candles anteriores (formando a menor mínima do recuo / fundo local), e o fechamento do candle de sinal deve superar o fechamento do candle imediatamente anterior com reação compradora.',
      howToIdentify: 'Observe uma perna de recuo corretivo. O candle de sinal renova a mínima dos dois candles anteriores (fazendo a menor mínima da formação de 3 candles), mas os compradores reagem com força e fecharam o candle acima do fechamento do candle prévio.',
      concept: 'Mostra que os vendedores tentaram empurrar o preço para baixo fazendo a menor mínima local, mas os compradores absorveram toda a pressão vendedora e fecharam o candle acima do patamar anterior, rejeitando as cotações mais baixas e confirmando suporte de reversão.',
      conditions: [
        'Ocorre após um recuo corretivo em direção a uma média ascendente (ex: SMA 7 ou SMA 200).',
        'Mínima do candle de sinal é estritamente menor que as mínimas dos dois candles anteriores (c1.low < c2.low e c1.low < c3.low).',
        'Fechamento do candle de sinal é estritamente maior que o fechamento do candle anterior (c1.close > c2.close).',
        'Candle de sinal apresenta fechamento comprador ou positivo (c1.close >= c1.open).'
      ],
      entryTrigger: 'Compra na superação da máxima do candle que confirmou o PFR.',
      stop: 'Abaixo da mínima desse candle de sinal.',
      visualExample: [
        '     [Candle 3]        [Candle 2]           [Candle 1 - PFR]',
        '         |                 |                     | Máxima  <-- Superação = COMPRA',
        '       ┌───┐             ┌───┐                 ┌───┐ (Fechamento > Fechamento 2)',
        '       │   │             │   │                 │   │',
        '       └───┘             └───┘                 │   │',
        '         | Mínima          | Mínima            └───┘',
        '                                                 | Menor Mínima (< Mínima 2 e < Mínima 3) <-- STOP'
      ].join('\n'),
      observations: 'O PFR é especialmente potente quando ocorre com cauda inferior evidente (rejeição de preço) em suporte de médias móveis (SMA 7 / SMA 200) ou retração de Fibonacci. Sequências ascendentes contínuas sem formação de fundo são categoricamente rejeitadas.'
    },
    {
      id: '123_COMPRA',
      name: '1-2-3 de Compra',
      shortLabel: '1-2-3 de Compra',
      whatIs: 'Formação clássica de fundo composta por 3 candles consecutivos: Candle 1 é a primeira referência; Candle 2 faz uma mínima mais baixa que o Candle 1, formando o fundo; Candle 3 faz uma mínima mais alta que a do Candle 2.',
      howToIdentify: 'Em um movimento corretivo: localize o candle que fez a mínima mais baixa do recuo (Candle 2). O candle imediatamente anterior é o 1 (com mínima mais alta). O candle posterior é o 3 (que não perde a mínima do 2 e fecha acima).',
      concept: 'Confirma a formação de um fundo duplo local ou suporte temporário dentro do recuo até a média móvel, estruturando um pivô de alta de menor escala.',
      conditions: [
        'Tendência primária de alta intacta com médias apontando para cima.',
        'Mínima do Candle 2 é estritamente menor que a mínima do Candle 1 e do Candle 3 (o Candle 2 é o vértice do fundo).',
        'O Candle 3 fecha confirmando a sustentação do suporte do Candle 2.'
      ],
      entryTrigger: 'Compra na violação da máxima do Candle 3.',
      stop: 'Abaixo da mínima do Candle 2 (o fundo da formação).',
      visualExample: [
        '   [1]           [3]  <-- Superação da máxima do 3 = COMPRA',
        '    |             |',
        '  ┌───┐         ┌───┐',
        '  │   │   [2]   └───┘',
        '  └───┘    |      | Mínima mais alta que a do 2',
        '    |    ┌───┐',
        '         └───┘',
        '           | Mínima mais baixa (Fundo 2) <-- STOP'
      ].join('\n'),
      observations: 'Se o Candle 3 for violado para baixo antes de acionar a compra na máxima, o setup fica cancelado ou recalculado se uma nova mínima for estabelecida.'
    },
    {
      id: 'RBI',
      name: 'Barra Vermelha Ignorada (RBI)',
      shortLabel: 'Barra Vermelha Ignorada (RBI)',
      whatIs: 'Em uma forte tendência de alta, com predominância de candles verdes, surge uma única barra corretiva vermelha, geralmente com volume moderado ou corpo reduzido.',
      howToIdentify: 'Procure uma perna de alta vigorosa e impulsiva (múltiplas barras verdes). No meio da impulsão, surge uma barra vermelha solitária de tamanho pequeno/médio. O candle seguinte retoma a força e rompe a máxima dessa barra vermelha.',
      concept: 'Representa uma tentativa fraca dos vendedores contra uma tendência dominante. A força compradora ignora essa pressão e retoma de imediato o fluxo de alta.',
      conditions: [
        'Forte tendência de alta prévia com momentum e médias alinhadas.',
        'Uma única barra vermelha de amplitude pequena/média (não pode ser barra de reversão com volume extremo).',
        'Ocorre em região de continuidade, sem exaustão climática.'
      ],
      entryTrigger: 'Compra 1 tick/ponto acima da máxima da barra vermelha quando o candle seguinte superar esse nível.',
      stop: '1 tick/ponto abaixo da mínima da barra vermelha.',
      visualExample: [
        '   [Verde]  [Verde]  [BARRA VERMELHA]  [Candle Seguinte]',
        '      |        |            |                |',
        '    ┌───┐    ┌───┐        ┌───┐  <-- Superação da máxima = COMPRA (IGNORA!)',
        '    │   │    │   │        │▓▓▓│            ┌───┐',
        '    │   │    │   │        └───┘            │   │',
        '    └───┘    └───┘          | Mínima       └───┘',
        '                            Stop 1 tick abaixo'
      ].join('\n'),
      observations: 'A barra vermelha deve ter volume inferior ou similar às barras verdes anteriores. Se apresentar volume anormalmente explosivo com fechamento na mínima extrema, pode indicar início de distribuição e não uma RBI confiável.'
    },
    {
      id: 'BREAKOUT',
      name: 'Breakout',
      shortLabel: 'Breakout',
      whatIs: 'Rompimento confirmado de resistência horizontal, topo prévio ou linha de consolidação/contração com expansão de volume e momentum favorável a favor da tendência.',
      howToIdentify: 'Identifique uma consolidação ou base estreita onde o preço vinha acumulando logo abaixo de uma resistência bem definida. O candle de sinal rompe essa resistência e fecha no terço superior de sua amplitude com volume acima da média.',
      concept: 'Indica a vitória definitiva dos compradores sobre a oferta acumulada naquela faixa de preço. A superação da barreira destrava ordens de compra e stop dos vendedores, gerando expansão rápida a favor da tendência.',
      conditions: [
        'Tendência primária de alta saudável e alinhada com as médias móveis.',
        'Contração prévia de volatilidade formando uma base ou resistência clara.',
        'Candle de rompimento com volume expressivo e fechamento forte próximo da máxima.'
      ],
      entryTrigger: 'Compra na superação da máxima do candle de rompimento (ou 1 tick acima da resistência confirmada).',
      stop: '1 tick abaixo da mínima do candle de rompimento ou abaixo do suporte da consolidação rompida.',
      visualExample: [
        '               Resistência  ──────┬──────  <-- ROMPIMENTO (BREAKOUT)',
        '                                  │',
        '      ┌───┐            ┌───┐    ┌───┐  <-- Superação da máxima = COMPRA',
        '      │   │   ┌───┐    │   │    │   │',
        '      └───┘   │   │    └───┘    │   │',
        '              └───┘             └───┘',
        '                                  | Mínima <-- STOP'
      ].join('\n'),
      observations: 'Evite breakouts esticados longe das médias móveis ou sem volume correspondente. O setup tem maior probabilidade quando precedido por bases estreitas ou contrações de volatilidade.'
    }
  ];

  const IFR2_TRIGGER = {
    id: 'IFR2',
    name: 'IFR2 (Volatilidade)',
    optionLabel: '⚡ IFR2 (Volatilidade)',
    shortLabel: 'IFR2 (Volatilidade)',
    strategy: 'VOLATILITY_TRADING',
    whatIs: 'Gatilho exclusivo da estratégia Volatility Trading (IFR2 – Reversão à Média). Identifica sobrevenda extrema de curtíssimo prazo com IFR(2) abaixo do limiar configurado (ex.: IFR(2) ≤ 10) em ativos líquidos que permanecem em tendência primária de alta (Fechamento > SMA 200) e abaixo da média curta (Fechamento < SMA 7).',
    howToIdentify: 'No gráfico Diário, confirme que o ativo está acima da SMA(200) e recuou abaixo da SMA(7), levando o indicador IFR de 2 períodos (Wilder) para nível extremo de sobrevenda (≤ 10, ou conforme calibrado na Política de Risco).',
    concept: 'Captura o choque de liquidez e exaustão vendedora de curtíssimo prazo dentro de uma tendência primária saudável, apostando no repique estatístico de retorno à média curta (SMA 7).',
    conditions: [
      'Tendência primária de alta ativa: Fechamento acima da SMA(200) no Diário.',
      'Estiramento de curto prazo: Fechamento abaixo da SMA(7) no Diário.',
      'Sobrevenda extrema confirmada: IFR(2) ≤ nível de sobrevenda configurado (padrão ≤ 10).'
    ],
    entryTrigger: 'Entrada no fechamento do candle de sinal (ou abertura seguinte conforme plano) quando IFR(2) ≤ limiar com preço > SMA(200) e < SMA(7).',
    stop: 'Gestão por saída no retorno à média curta (Fechamento ≥ SMA 7), saída temporal máxima (D7) ou stop de proteção opcional.',
    visualExample: [
      '   SMA 7   ──────────┐',
      '                     ╰───╮   [Pullback Abrupto]',
      '                         ╰──> ┌───┐ Fechamento < SMA 7',
      '                              │▓▓▓│ IFR(2) <= 10  <-- GATILHO IFR2 (COMPRA)',
      '                              └───┘',
      '   SMA 200 ══════════════════════════════════════ (Tendência Primária > SMA 200)'
    ].join('\n'),
    observations: 'Exclusivo da estratégia Volatility Trading (IFR2 – Reversão à Média). Não deve ser utilizado na estratégia Trend Following.'
  };

  const SHORT_TRIGGERS = [
    {
      ...TRIGGERS[1],
      id: 'PFR_VENDA',
      name: 'PFR de Venda',
      shortLabel: 'PFR de Venda',
      direction: 'short',
      entryTrigger: 'Venda na perda da mínima do candle que confirmou o PFR de Venda.',
      stop: 'Acima da máxima desse candle de sinal.'
    },
    {
      ...TRIGGERS[2],
      id: '123_VENDA',
      name: '1-2-3 de Venda',
      shortLabel: '1-2-3 de Venda',
      direction: 'short',
      entryTrigger: 'Venda na perda da mínima do Candle 3.',
      stop: 'Acima da máxima do Candle 2 (o topo da formação).'
    },
    {
      ...TRIGGERS[3],
      id: 'GBI',
      name: 'Barra Verde Ignorada (GBI)',
      shortLabel: 'Barra Verde Ignorada (GBI)',
      direction: 'short',
      entryTrigger: 'Venda 1 tick/ponto abaixo da mínima da barra verde quando o candle seguinte perder esse nível.',
      stop: '1 tick/ponto acima da máxima da barra verde.'
    }
  ];

  const LONG_TO_SHORT_MAP = {
    PFR_COMPRA: 'PFR_VENDA',
    '123_COMPRA': '123_VENDA',
    RBI: 'GBI'
  };
  const SHORT_TO_LONG_MAP = {
    PFR_VENDA: 'PFR_COMPRA',
    '123_VENDA': '123_COMPRA',
    GBI: 'RBI'
  };

  const ALL_CATALOG_TRIGGERS = [
    TRIGGERS[0],
    IFR2_TRIGGER,
    ...TRIGGERS.slice(1)
  ];

  const TRIGGER_MAP = new Map([...ALL_CATALOG_TRIGGERS, ...SHORT_TRIGGERS].map(t => [t.id, t]));
  const TREND_TRIGGER_MAP = new Map([...TRIGGERS, ...SHORT_TRIGGERS].map(t => [t.id, t]));

  function isShortDirection(direction) {
    if (!direction) return false;
    const d = String(direction).trim().toLowerCase();
    return d.startsWith('short') || d.includes('venda');
  }

  function mapTriggerForDirection(idOrValue, direction) {
    const key = normalizeKey(String(idOrValue || ''));
    if (!key) return null;
    if (isShortDirection(direction)) {
      return LONG_TO_SHORT_MAP[key] || key;
    }
    return SHORT_TO_LONG_MAP[key] || key;
  }

  function isVolatilityStrategy(strategy) {
    if (!strategy) return false;
    const s = String(strategy).trim().toUpperCase();
    return s === 'VOLATILITY_TRADING' || s === 'VOLATILITY';
  }

  function isTrendStrategy(strategy) {
    if (!strategy) return false;
    const s = String(strategy).trim().toUpperCase();
    return s === 'TREND_FOLLOWING' || s === 'TREND';
  }

  function getAllTriggers(strategy) {
    if (strategy === 'ALL' || isVolatilityStrategy(strategy) || (strategy && typeof strategy === 'object' && strategy.includeVolatility)) {
      return ALL_CATALOG_TRIGGERS.map(t => ({ ...t }));
    }
    return TRIGGERS.map(t => ({ ...t }));
  }

  function getTriggerById(id) {
    if (!id || typeof id !== 'string') return null;
    const key = normalizeKey(id) || id.trim().toUpperCase();
    return TRIGGER_MAP.get(key) ? { ...TRIGGER_MAP.get(key) } : null;
  }

  function isValidTrigger(id, strategy) {
    if (!id || typeof id !== 'string') return false;
    const key = normalizeKey(id);
    if (!key || !TRIGGER_MAP.has(key)) return false;
    if (isTrendStrategy(strategy)) {
      return TREND_TRIGGER_MAP.has(key);
    }
    return true;
  }

  function normalizeKey(value) {
    if (!value || typeof value !== 'string') return null;
    const clean = value.trim();
    const upper = clean.toUpperCase();
    if (TRIGGER_MAP.has(upper)) return upper;

    // Normalização semântica para compatibilidade com dados legados ou rótulos
    const normalized = clean
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    if (
      normalized.includes('ifr2') ||
      normalized.includes('ifr(2)') ||
      normalized.includes('ifr 2') ||
      normalized === 'ifr' ||
      normalized.includes('volatility_swing_ifr2') ||
      normalized.includes('volatility swing')
    ) {
      return 'IFR2';
    }
    if (normalized.includes('gbi') || (normalized.includes('verde') && normalized.includes('ignorada'))) {
      return 'GBI';
    }
    if (normalized.includes('rbi') || normalized.includes('vermelha') || normalized.includes('ignorada')) {
      return 'RBI';
    }
    if (normalized.includes('inside')) {
      return 'INSIDE_BAR';
    }
    if (normalized.includes('pfr') && (normalized.includes('venda') || normalized.includes('short'))) {
      return 'PFR_VENDA';
    }
    if (normalized.includes('pfr')) {
      return 'PFR_COMPRA';
    }
    if ((normalized.includes('1-2-3') || normalized.includes('123')) && (normalized.includes('venda') || normalized.includes('short'))) {
      return '123_VENDA';
    }
    if (normalized.includes('1-2-3') || normalized.includes('123') || normalized.includes('contracao 1-2-3')) {
      return '123_COMPRA';
    }
    if (normalized.includes('breakout') || normalized.includes('rompimento')) {
      return 'BREAKOUT';
    }

    return null;
  }

  function getTriggerLabel(idOrValue, fallback = 'Não informado') {
    if (!idOrValue) return fallback;
    const key = normalizeKey(String(idOrValue));
    if (key && TRIGGER_MAP.has(key)) {
      return TRIGGER_MAP.get(key).name;
    }
    return fallback;
  }

  function getTriggerOptions(strategy, direction) {
    const baseList = (strategy === 'ALL' || isVolatilityStrategy(strategy))
      ? ALL_CATALOG_TRIGGERS
      : TRIGGERS;
    const isShort = isShortDirection(direction);
    const list = isShort
      ? baseList.map(t => {
          const shortId = LONG_TO_SHORT_MAP[t.id];
          return (shortId && TRIGGER_MAP.get(shortId)) || t;
        })
      : baseList;
    return list.map(t => ({
      value: t.id,
      label: t.optionLabel || t.name,
      name: t.name,
      shortLabel: t.shortLabel,
      strategy: t.strategy || 'TREND_FOLLOWING'
    }));
  }

  function formatTriggerBadge(idOrValue, options = {}) {
    const key = normalizeKey(String(idOrValue || ''));
    const isAssigned = Boolean(key && TRIGGER_MAP.has(key));
    const label = isAssigned ? TRIGGER_MAP.get(key).name : (options.fallback || 'Não informado');
    const shortLabel = isAssigned ? TRIGGER_MAP.get(key).shortLabel : label;
    return {
      key: key || null,
      label,
      shortLabel,
      isAssigned,
      badgeText: `GATILHO: ${label}`
    };
  }

  return {
    TRIGGERS,
    IFR2_TRIGGER,
    ALL_CATALOG_TRIGGERS,
    getAllTriggers,
    getTriggerById,
    isValidTrigger,
    normalizeKey,
    getTriggerLabel,
    getTriggerOptions,
    formatTriggerBadge,
    isShortDirection,
    mapTriggerForDirection
  };
});
