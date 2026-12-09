/**
 * market-reading-model.js
 * 
 * Modelo de domínio para "Minha Leitura de Mercado" (carta pessoal e compromisso operacional).
 * Suporta CommonJS (testes Node.js) e navegadores (window.MarketReadingModel).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MarketReadingModel = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const COMMITMENTS = Object.freeze({
    OPERATE_NORMALLY: {
      id: 'OPERATE_NORMALLY',
      label: 'Operar normalmente',
      badge: 'Operar normalmente',
      badgeClass: 'mre-badge-normal',
      color: '#10b981'
    },
    REDUCE_POSITION_SIZE: {
      id: 'REDUCE_POSITION_SIZE',
      label: 'Reduzir o tamanho das posições',
      badge: 'Reduzir posições',
      badgeClass: 'mre-badge-reduce-positions',
      color: '#d97706'
    },
    REDUCE_RISK_PER_TRADE: {
      id: 'REDUCE_RISK_PER_TRADE',
      label: 'Reduzir o risco por operação',
      badge: 'Risco menor',
      badgeClass: 'mre-badge-reduce-risk',
      color: '#d97706'
    },
    NO_NEW_POSITIONS: {
      id: 'NO_NEW_POSITIONS',
      label: 'Não abrir novas posições',
      badge: 'Não abrir novas posições',
      badgeClass: 'mre-badge-no-new',
      color: '#dc2626'
    },
    MANAGE_EXISTING_ONLY: {
      id: 'MANAGE_EXISTING_ONLY',
      label: 'Apenas administrar posições existentes',
      badge: 'Apenas administrar',
      badgeClass: 'mre-badge-manage-only',
      color: '#2563eb'
    },
    STAY_OUT_OF_MARKET: {
      id: 'STAY_OUT_OF_MARKET',
      label: 'Permanecer fora do mercado',
      badge: 'Fora do mercado',
      badgeClass: 'mre-badge-stay-out',
      color: '#7c3aed'
    },
    CUSTOM: {
      id: 'CUSTOM',
      label: 'Definir outra decisão (personalizada)...',
      badge: 'Personalizado',
      badgeClass: 'mre-badge-custom',
      color: '#10b981'
    }
  });

  const PROMPT_QUESTIONS = Object.freeze([
    {
      key: 'marketScenario',
      num: 1,
      icon: 'chart-bar',
      title: 'O que estou vendo no mercado?',
      hint: 'Descreva aqui o cenário atual, os principais movimentos e o que mais chama a sua atenção...'
    },
    {
      key: 'volatilityInstability',
      num: 2,
      icon: 'trending-up',
      title: 'Qual é o nível de volatilidade e instabilidade?',
      hint: 'Como está o comportamento dos ativos? O mercado está mais estável, volátil ou errático?...'
    },
    {
      key: 'behaviorPosture',
      num: 3,
      icon: 'target',
      title: 'Como devo me comportar?',
      hint: 'Qual postura operacional faz mais sentido neste momento? Manter, reduzir ou aumentar a exposição?...'
    },
    {
      key: 'avoidActions',
      num: 4,
      icon: 'shield',
      title: 'O que não devo fazer?',
      hint: 'Quais atitudes preciso evitar para não me expor desnecessariamente?...'
    },
    {
      key: 'returnConditions',
      num: 5,
      icon: 'hourglass',
      title: 'Quando poderei voltar ao comportamento normal?',
      hint: 'Quais sinais ou condições me indicarão que o mercado voltou a oferecer um ambiente mais favorável?...'
    }
  ]);

  const DAYS_OF_WEEK_BR = Object.freeze([
    'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'
  ]);

  const MONTHS_BR = Object.freeze([
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
  ]);

  const SHORT_MONTHS_BR = Object.freeze([
    'jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.',
    'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'
  ]);

  /**
   * Converte uma string ISO (YYYY-MM-DD) ou objeto Date em partes de data.
   */
  function parseDateParts(dateVal) {
    if (!dateVal) return null;
    if (dateVal instanceof Date && !Number.isNaN(dateVal.getTime())) {
      return {
        year: dateVal.getFullYear(),
        month: dateVal.getMonth(),
        day: dateVal.getDate(),
        dayOfWeek: dateVal.getDay(),
        hours: dateVal.getHours(),
        minutes: dateVal.getMinutes()
      };
    }
    const s = String(dateVal).trim();
    const match = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2}))?/);
    if (!match) return null;
    const y = parseInt(match[1], 10);
    const m = parseInt(match[2], 10) - 1;
    const d = parseInt(match[3], 10);
    const h = match[4] ? parseInt(match[4], 10) : 12;
    const min = match[5] ? parseInt(match[5], 10) : 0;
    const dt = new Date(y, m, d, h, min);
    return {
      year: y,
      month: m,
      day: d,
      dayOfWeek: dt.getDay(),
      hours: h,
      minutes: min
    };
  }

  /**
   * Formata data para o cabeçalho do caderno:
   * Exemplo: "Quinta-feira, 27 de novembro de 2026 • 08:32"
   */
  function formatDateBr(dateVal, timeVal = null) {
    const parts = parseDateParts(dateVal);
    if (!parts) return '';

    let hours = parts.hours;
    let minutes = parts.minutes;
    if (timeVal) {
      const tm = String(timeVal).match(/^(\d{2}):(\d{2})/);
      if (tm) {
        hours = parseInt(tm[1], 10);
        minutes = parseInt(tm[2], 10);
      }
    }

    const dayName = DAYS_OF_WEEK_BR[parts.dayOfWeek] || '';
    const monthName = MONTHS_BR[parts.month] || '';
    const timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

    return `${dayName}, ${parts.day} de ${monthName} de ${parts.year} • ${timeStr}`;
  }

  /**
   * Formata data curta para a lista de histórico:
   * Exemplo: "26 de nov. de 2026"
   */
  function formatShortDateBr(dateVal) {
    const parts = parseDateParts(dateVal);
    if (!parts) return '';
    const monthShort = SHORT_MONTHS_BR[parts.month] || '';
    return `${parts.day} de ${monthShort} de ${parts.year}`;
  }

  /**
   * Retorna informações canônicas do compromisso operacional selecionado.
   */
  function getCommitmentInfo(code, customText = '') {
    const key = String(code || 'OPERATE_NORMALLY').trim().toUpperCase();
    const base = COMMITMENTS[key] || COMMITMENTS.OPERATE_NORMALLY;
    if (key === 'CUSTOM' && customText && String(customText).trim()) {
      return {
        ...base,
        badge: String(customText).trim(),
        label: String(customText).trim(),
        customText: String(customText).trim()
      };
    }
    return {
      ...base,
      customText: String(customText || '').trim()
    };
  }

  /**
   * Valida e normaliza um registro de leitura de mercado.
   */
  function normalizeReading(raw = {}) {
    if (!raw || typeof raw !== 'object') raw = {};

    const id = raw.id ? String(raw.id).trim() : null;
    const now = new Date();
    const defaultDate = now.toISOString().slice(0, 10);
    const defaultTime = now.toTimeString().slice(0, 5);

    const readingDate = raw.readingDate || raw.reading_date || defaultDate;
    const readingTime = raw.readingTime || raw.reading_time || defaultTime;

    const marketScenario = String(raw.marketScenario ?? raw.market_scenario ?? '').trim();
    const volatilityInstability = String(raw.volatilityInstability ?? raw.volatility_instability ?? '').trim();
    const behaviorPosture = String(raw.behaviorPosture ?? raw.behavior_posture ?? '').trim();
    const avoidActions = String(raw.avoidActions ?? raw.avoid_actions ?? '').trim();
    const returnConditions = String(raw.returnConditions ?? raw.return_conditions ?? '').trim();
    const freeLetter = String(raw.freeLetter ?? raw.free_letter ?? '').trim();

    const rawCommitment = String(raw.operationalCommitment ?? raw.operational_commitment ?? 'OPERATE_NORMALLY').trim().toUpperCase();
    const operationalCommitment = COMMITMENTS[rawCommitment] ? rawCommitment : 'OPERATE_NORMALLY';
    const operationalCommitmentCustom = String(raw.operationalCommitmentCustom ?? raw.operational_commitment_custom ?? '').trim();

    const commitmentInfo = getCommitmentInfo(operationalCommitment, operationalCommitmentCustom);

    return {
      id,
      title: String(raw.title || 'Leitura de Mercado').trim(),
      readingDate,
      readingTime,
      dateFormattedBr: formatDateBr(readingDate, readingTime),
      dateShortBr: formatShortDateBr(readingDate),
      marketScenario,
      volatilityInstability,
      behaviorPosture,
      avoidActions,
      returnConditions,
      freeLetter,
      operationalCommitment,
      operationalCommitmentCustom,
      commitmentInfo,
      createdAt: raw.createdAt || raw.created_at || null,
      updatedAt: raw.updatedAt || raw.updated_at || null
    };
  }

  /**
   * Cria uma leitura em branco inicializada para o dia/hora atual.
   */
  function createBlankReading() {
    const now = new Date();
    const readingDate = now.toISOString().slice(0, 10);
    const readingTime = now.toTimeString().slice(0, 5);

    return normalizeReading({
      readingDate,
      readingTime,
      title: 'Leitura de Mercado',
      operationalCommitment: 'OPERATE_NORMALLY'
    });
  }

  /**
   * Compõe um texto completo em formato de carta a partir das respostas estruturadas.
   */
  function composeFullLetter(reading = {}) {
    const r = normalizeReading(reading);
    const parts = [];

    parts.push(`Carta de Leitura de Mercado — ${r.dateFormattedBr}`);
    parts.push(`Compromisso assumido: ${r.commitmentInfo.label}\n`);

    if (r.freeLetter) {
      parts.push(r.freeLetter);
      return parts.join('\n');
    }

    if (r.marketScenario) {
      parts.push(`• O que estou vendo no mercado:\n${r.marketScenario}\n`);
    }
    if (r.volatilityInstability) {
      parts.push(`• Nível de volatilidade e instabilidade:\n${r.volatilityInstability}\n`);
    }
    if (r.behaviorPosture) {
      parts.push(`• Como devo me comportar:\n${r.behaviorPosture}\n`);
    }
    if (r.avoidActions) {
      parts.push(`• O que não devo fazer:\n${r.avoidActions}\n`);
    }
    if (r.returnConditions) {
      parts.push(`• Quando poderei voltar ao comportamento normal:\n${r.returnConditions}\n`);
    }

    return parts.join('\n').trim();
  }

  function prepareSavePayload(reading = {}) {
    const r = normalizeReading(reading);
    return {
      id: r.id || undefined,
      title: r.title,
      readingDate: r.readingDate,
      readingTime: r.readingTime,
      marketScenario: r.marketScenario,
      volatilityInstability: r.volatilityInstability,
      behaviorPosture: r.behaviorPosture,
      avoidActions: r.avoidActions,
      returnConditions: r.returnConditions,
      freeLetter: r.freeLetter,
      operationalCommitment: r.operationalCommitment,
      operationalCommitmentCustom: r.operationalCommitmentCustom
    };
  }

  return {
    COMMITMENTS,
    PROMPT_QUESTIONS,
    DAYS_OF_WEEK_BR,
    MONTHS_BR,
    SHORT_MONTHS_BR,
    parseDateParts,
    formatDateBr,
    formatShortDateBr,
    getCommitmentInfo,
    normalizeReading,
    createBlankReading,
    composeFullLetter,
    prepareSavePayload
  };
});
