(function (root, factory) {
  const scenariosModel = (typeof module === 'object' && module.exports)
    ? require('./operational-scenarios-model')
    : (typeof window !== 'undefined' ? window.OperationalScenariosModel : null);
  const model = factory(scenariosModel);
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.JournalExportModel = model;
}(typeof window === 'undefined' ? globalThis : window, function (operationalScenarios) {
  'use strict';

  function resolveTradeScenarioForExport(tr = {}) {
    if (operationalScenarios && typeof operationalScenarios.classifyHistoricalRecord === 'function') {
      return operationalScenarios.classifyHistoricalRecord(tr);
    }
    const raw = String(tr.operationalScenario || tr.operational_scenario || tr.strategyType || tr.strategy_type || '').toUpperCase();
    if (raw.includes('IFR2') || raw.includes('FR2')) {
      return { scenarioId: null, legacyTag: 'LEGADO_IFR2', isLegacy: true, displayLabel: 'Legado · IFR2 (Histórico)', classification: 'Legado' };
    }
    if (raw === 'CENARIO_01_CONTRACAO_RETOMADA' || raw.includes('VOLATILITY')) {
      return { scenarioId: 'CENARIO_01_CONTRACAO_RETOMADA', legacyTag: null, isLegacy: false, displayLabel: 'Cenário 01 — Contração e Retomada', classification: 'Volatilidade' };
    }
    if (raw === 'CENARIO_02_ROMPIMENTO_EXPANSAO' || raw === 'TREND_FOLLOWING') {
      return { scenarioId: 'CENARIO_02_ROMPIMENTO_EXPANSAO', legacyTag: null, isLegacy: false, displayLabel: 'Cenário 02 — Rompimento e Expansão', classification: 'Tendência' };
    }
    return { scenarioId: null, legacyTag: 'NAO_CLASSIFICADO_LEGADO', isLegacy: true, displayLabel: 'Legado · Sem Classificação', classification: 'Legado' };
  }

  const AI_DEFAULT_INSTRUCTIONS = 'Analise este Diário do Trader procurando padrões recorrentes entre contexto de mercado, qualidade da execução, respeito ao plano, estado emocional e intensidade emocional. Identifique comportamentos que aparecem nos melhores e piores dias, possíveis gatilhos emocionais, violações recorrentes do processo e mudanças ao longo do período. Baseie suas conclusões somente nos dados fornecidos.';

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function formatDateBR(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return 'Data não informada';
    const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return dateStr;
    const [, y, m, d] = match;
    return `${d}/${m}/${y}`;
  }

  function getWeekdayBR(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return '';
    const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return '';
    const [, y, m, d] = match;
    const date = new Date(Number(y), Number(m) - 1, Number(d), 12);
    const weekdays = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    return weekdays[date.getDay()] || '';
  }

  function getTodayStr(refDate = new Date()) {
    return `${refDate.getFullYear()}-${pad(refDate.getMonth() + 1)}-${pad(refDate.getDate())}`;
  }

  function marketName(key) {
    if (key === 'bdr') return 'BDRs (BDRX)';
    if (key === 'ifix') return 'FIIs (IFIX)';
    return 'Ações B3 (IBOV)';
  }
  function marketStateLabel(state) {
    if (state === 'healthy' || state === 'up') return 'Saudável';
    if (state === 'transition' || state === 'improving') return 'Transição';
    if (state === 'defensive' || state === 'down' || state === 'riskOff') return 'Defensivo';
    if (state === 'unavailable') return 'Não disponível';
    return state || 'Não informado';
  }

  function planRespectedLabel(plan) {
    if (plan === 'yes') return 'Respeitado';
    if (plan === 'partial') return 'Parcialmente respeitado';
    if (plan === 'no') return 'Não respeitado';
    return plan || 'Não informado';
  }

  function impactLabel(impact) {
    if (impact === 'yes') return 'Sim';
    if (impact === 'some') return 'Um pouco';
    if (impact === 'no') return 'Não';
    return impact || 'Não informado';
  }

  function intensityLabel(intensity) {
    if (intensity == null || intensity === '') return 'Não informada';
    const n = Number(intensity);
    if (n === 1) return '1/5 (Calmo)';
    if (n === 5) return '5/5 (Muito ativado)';
    return `${n}/5`;
  }

  function isRecordEmpty(record) {
    if (!record) return true;
    const t = record.technical || {};
    const e = record.emotional || {};
    const s = record.shared || {};
    const hasTech = Boolean(t.marketState || (t.session && t.session.trim()) || t.executionScore != null || t.planRespected || (t.tradeIds && t.tradeIds.length));
    const hasEmot = Boolean((e.states && e.states.length) || e.intensity != null || (e.note && e.note.trim()) || e.impact || (e.impactNote && e.impactNote.trim()));
    const hasShared = Boolean((s.lesson && s.lesson.trim()) || (s.patterns && s.patterns.trim()) || (s.observations && s.observations.trim()));
    const hasTrades = Boolean(Array.isArray(record.trades) && record.trades.length > 0);
    return !hasTech && !hasEmot && !hasShared && !hasTrades;
  }

  /**
   * Filter records according to period and options.
   */
  function filterRecords(records, options = {}) {
    if (!Array.isArray(records)) return [];
    const now = options.referenceDate ? new Date(options.referenceDate) : new Date();
    const todayStr = getTodayStr(now);
    const activeMonth = options.activeMonth || todayStr.slice(0, 7);
    const period = options.period || 'current_month';

    let startDate = null;
    let endDate = null;

    if (period === 'today') {
      startDate = todayStr;
      endDate = todayStr;
    } else if (period === 'current_month') {
      startDate = `${activeMonth}-01`;
      endDate = `${activeMonth}-31`;
    } else if (period === 'last_30_days') {
      const past = new Date(now.getTime() - (29 * 24 * 60 * 60 * 1000));
      startDate = getTodayStr(past);
      endDate = todayStr;
    } else if (period === 'last_3_months') {
      const past = new Date(now.getTime() - (89 * 24 * 60 * 60 * 1000));
      startDate = getTodayStr(past);
      endDate = todayStr;
    } else if (period === 'current_year') {
      const year = activeMonth.slice(0, 4) || String(now.getFullYear());
      startDate = `${year}-01-01`;
      endDate = `${year}-12-31`;
    } else if (period === 'custom') {
      startDate = options.startDate || '1970-01-01';
      endDate = options.endDate || '2099-12-31';
    }

    const filtered = records.filter(r => {
      if (!r || !r.date) return false;
      if (startDate && r.date < startDate) return false;
      if (endDate && r.date > endDate) return false;
      if (options.skipEmpty && isRecordEmpty(r)) return false;
      return true;
    });

    // Default: reverse chronological order (newest first)
    filtered.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return filtered;
  }

  /**
   * Format filtered records into Markdown.
   */
  function toMarkdown(records, options = {}) {
    const periodLabel = options.periodLabel || 'Período selecionado';
    const forAi = options.forAi !== false;
    const content = options.content || 'all'; // 'all' | 'technical' | 'emotional'
    const instructions = options.instructions || AI_DEFAULT_INSTRUCTIONS;

    const lines = [];
    lines.push('NINJA SWING TRADE');
    lines.push('DIÁRIO DO TRADER');
    lines.push(`Período: ${periodLabel}`);
    lines.push(`Total de registros: ${records.length} dia(s)`);
    lines.push('');

    if (records.length === 0) {
      lines.push('Nenhum registro encontrado para o período selecionado.');
      lines.push('');
    }

    records.forEach(r => {
      const dateFormatted = formatDateBR(r.date);
      const weekday = getWeekdayBR(r.date);
      const t = r.technical || {};
      const e = r.emotional || {};
      const s = r.shared || {};

      lines.push('========================================');
      lines.push(`${dateFormatted}${weekday ? ' — ' + weekday : ''}`);
      if (r.title) {
        const tagPart = r.dayTag ? ` [${r.dayTag}]` : (r.dayColor ? ` [${r.dayColor}]` : '');
        lines.push(`Título: ${r.title}${tagPart}`);
      } else if (r.dayTag) {
        lines.push(`Label do dia: ${r.dayTag}`);
      }
      lines.push('========================================');
      lines.push('');

      const includeTech = content === 'all' || content === 'technical';
      const includeEmot = content === 'all' || content === 'emotional';

      if (includeTech) {
        lines.push('DIÁRIO TÉCNICO');
        lines.push('');
        lines.push('Contexto do mercado:');
        lines.push(t.market ? `${marketName(t.market)} · ${marketStateLabel(t.marketState)}` : marketStateLabel(t.marketState));
        lines.push('');
        lines.push('Observações:');
        lines.push((t.session && t.session.trim()) || '[Sem observações registradas]');
        lines.push('');
        lines.push('Qualidade da execução:');
        lines.push(t.executionScore != null ? `${t.executionScore}/10` : 'Não informada');
        lines.push('');
        lines.push('Plano:');
        lines.push(planRespectedLabel(t.planRespected));
        lines.push('');

        if (Array.isArray(t.tradeIds) && t.tradeIds.length > 0) {
          lines.push('Trades vinculados:');
          lines.push(t.tradeIds.join(', '));
          lines.push('');
        }
      }

      if (includeTech && includeEmot) {
        lines.push('----------------------------------------');
        lines.push('');
      }

      if (includeEmot) {
        lines.push('DIÁRIO EMOCIONAL');
        lines.push('');
        lines.push('Estados emocionais:');
        lines.push((Array.isArray(e.states) && e.states.length) ? e.states.join(' / ') : 'Nenhum estado registrado');
        lines.push('');
        lines.push('Intensidade emocional:');
        lines.push(intensityLabel(e.intensity));
        lines.push('');
        lines.push('O que estava acontecendo comigo:');
        lines.push((e.note && e.note.trim()) || '[Sem notas emocionais]');
        lines.push('');
        lines.push('Minhas emoções interferiram na execução?');
        const imp = impactLabel(e.impact);
        const impNote = e.impactNote && e.impactNote.trim() ? ` — ${e.impactNote.trim()}` : '';
        lines.push(`${imp}${impNote}`);
        lines.push('');
      }

      if (s.lesson && s.lesson.trim()) {
        lines.push('Lição do dia:');
        lines.push(s.lesson.trim());
        lines.push('');
      }

      if (s.patterns && s.patterns.trim()) {
        lines.push('Padrões e soluções:');
        lines.push(s.patterns.trim());
        lines.push('');
      }

      if (Array.isArray(r.trades) && r.trades.length > 0) {
        lines.push('TRADES DO DIA:');
        lines.push('');
        r.trades.forEach((tr, trIdx) => {
          const dir = tr.direction === 'short' ? 'SHORT (Venda)' : 'LONG (Compra)';
          const sc = resolveTradeScenarioForExport(tr);
          const stratLabel = sc.isLegacy ? sc.displayLabel : `${sc.displayLabel} (${sc.classification})`;
          lines.push(`Trade #${trIdx + 1}: ${tr.ticker || 'ATIVO'} (${dir}) [${stratLabel}]`);
          const trigger = tr.setup || tr.setupTrigger || 'Não informado';
          lines.push(`- Gatilho de Entrada: ${trigger} · Grade: ${tr.grade || '—'} · Timeframe: ${tr.timeframe || '—'} · Entrada: ${tr.entryTime || '—'}`);
          const ctxParts = [];
          if (tr.smaStructureContext) ctxParts.push(`Estrutura SMA 20/200: ${tr.smaStructureContext}`);
          if (tr.keltnerRelation) ctxParts.push(`Banda de Keltner: ${tr.keltnerRelation}`);
          if (typeof tr.triggerConfirmed === 'boolean') ctxParts.push(`Confirmação do gatilho: ${tr.triggerConfirmed ? 'Confirmado' : 'Sem confirmação'}`);
          if (ctxParts.length) lines.push(`- Contexto Método Ouro: ${ctxParts.join(' | ')}`);
          const ex = tr.execution || {};
          const exParts = [];
          if (ex.entryPrice != null) exParts.push(`Entrada: ${ex.entryPrice}`);
          if (ex.initialStop != null) exParts.push(`Stop inicial: ${ex.initialStop}`);
          if (ex.chartRisk) exParts.push(`Risco gráfico: ${ex.chartRisk}`);
          if (ex.positionSize) exParts.push(`Tamanho: ${ex.positionSize}`);
          if (ex.oneR) exParts.push(`1R: ${ex.oneR}`);
          if (exParts.length) lines.push(`- Execução: ${exParts.join(' | ')}`);
          if (tr.whatISaw) lines.push(`- O que vi: ${tr.whatISaw.trim()}`);
          if (tr.whyIEntered) lines.push(`- Por que entrei: ${tr.whyIEntered.trim()}`);
          const mg = tr.management || {};
          const mgParts = [];
          if (mg.movementNotes) mgParts.push(`Movimentação: ${mg.movementNotes}`);
          if (mg.stopAdjustments) mgParts.push(`Ajustes de stop: ${mg.stopAdjustments}`);
          if (mg.partialExits) mgParts.push(`Parciais: ${mg.partialExits}`);
          if (mg.additions) mgParts.push(`Adições: ${mg.additions}`);
          if (mg.exitPrice != null) mgParts.push(`Saída: ${mg.exitPrice}`);
          if (mg.result) mgParts.push(`Resultado: ${mg.result}`);
          if (mg.rMultiple) mgParts.push(`R múltiplo: ${mg.rMultiple}`);
          if (mgParts.length) lines.push(`- Acompanhamento: ${mgParts.join(' | ')}`);
          const pt = tr.postTrade || {};
          const ptParts = [];
          if (pt.planRespected) ptParts.push(`Plano: ${planRespectedLabel(pt.planRespected)}`);
          if (pt.whatWentRight) ptParts.push(`Certo: ${pt.whatWentRight}`);
          if (pt.whatWentWrong) ptParts.push(`Errado: ${pt.whatWentWrong}`);
          if (pt.lessonsLearned) ptParts.push(`Aprendizado: ${pt.lessonsLearned}`);
          if (ptParts.length) lines.push(`- Pós-Trade: ${ptParts.join(' | ')}`);
          lines.push('');
        });
      }
    });

    if (forAi && records.length > 0) {
      lines.push('========================================');
      lines.push('INSTRUÇÕES PARA A IA');
      lines.push('========================================');
      lines.push(instructions);
      lines.push('');
    }

    return lines.join('\n');
  }

  /**
   * Format filtered records into Plain Text.
   */
  function toPlainText(records, options = {}) {
    return toMarkdown(records, options);
  }

  /**
   * Format filtered records into JSON.
   */
  function toJson(records, options = {}) {
    const periodLabel = options.periodLabel || 'Período selecionado';
    const forAi = options.forAi !== false;
    const content = options.content || 'all';
    const instructions = options.instructions || AI_DEFAULT_INSTRUCTIONS;

    const payload = {
      app: 'NINJA SWING TRADE',
      title: 'Diário do Trader',
      exportedAt: new Date().toISOString(),
      period: periodLabel,
      recordsCount: records.length,
      content,
      records: records.map(r => {
        const item = {
          date: r.date,
          dateFormatted: formatDateBR(r.date),
          weekday: getWeekdayBR(r.date)
        };

        if (content === 'all' || content === 'technical') {
          item.technical = {
            market: r.technical?.market || null,
            marketLabel: r.technical?.market ? marketName(r.technical.market) : null,
            marketState: r.technical?.marketState || null,
            marketStateLabel: marketStateLabel(r.technical?.marketState),
            session: r.technical?.session || '',
            executionScore: r.technical?.executionScore ?? null,
            planRespected: r.technical?.planRespected || null,
            planRespectedLabel: planRespectedLabel(r.technical?.planRespected),
            linkedTrades: r.technical?.tradeIds || []
          };
        }

        if (content === 'all' || content === 'emotional') {
          item.emotional = {
            states: r.emotional?.states || [],
            intensity: r.emotional?.intensity ?? null,
            intensityLabel: intensityLabel(r.emotional?.intensity),
            note: r.emotional?.note || '',
            impact: r.emotional?.impact || null,
            impactLabel: impactLabel(r.emotional?.impact),
            impactNote: r.emotional?.impactNote || ''
          };
        }

        item.shared = {
          lesson: r.shared?.lesson || '',
          patterns: r.shared?.patterns || ''
        };

        if (Array.isArray(r.trades) && r.trades.length > 0) {
          item.trades = r.trades.map(tr => {
            const sc = resolveTradeScenarioForExport(tr);
            return {
              id: tr.id,
              operationalScenario: sc.scenarioId,
              scenarioLabel: sc.displayLabel,
              scenarioClassification: sc.classification,
              legacyStrategyTag: sc.legacyTag,
              strategyType: sc.scenarioId || sc.legacyTag,
              ticker: tr.ticker,
              direction: tr.direction,
              setup: tr.setup,
              setupTrigger: tr.setupTrigger,
              smaStructureContext: tr.smaStructureContext || '',
              keltnerRelation: tr.keltnerRelation || '',
              triggerConfirmed: typeof tr.triggerConfirmed === 'boolean' ? tr.triggerConfirmed : null,
              grade: tr.grade,
              timeframe: tr.timeframe,
              entryTime: tr.entryTime,
              execution: tr.execution,
              management: tr.management,
              postTrade: tr.postTrade
            };
          });
        }

        return item;
      })
    };

    if (forAi) {
      payload.aiInstructions = instructions;
    }

    return JSON.stringify(payload, null, 2);
  }

  function escapeCsvCell(val) {
    if (val == null) return '""';
    const s = String(val).replace(/"/g, '""');
    return `"${s}"`;
  }

  /**
   * Format filtered records into CSV with UTF-8 BOM.
   */
  function toCsv(records, options = {}) {
    const content = options.content || 'all';
    const headers = ['Data', 'Dia da Semana'];

    if (content === 'all' || content === 'technical') {
      headers.push('Contexto do Mercado', 'Qualidade da Execucao', 'Plano Respeitado', 'Observacoes Tecnicas');
    }

    if (content === 'all' || content === 'emotional') {
      headers.push('Estados Emocionais', 'Intensidade Emocional', 'Interferencia Emocional', 'Detalhes Interferencia', 'O Que Estava Acontecendo');
    }

    headers.push('Licao do Dia', 'Padroes e Solucoes');

    const rows = [headers.map(escapeCsvCell).join(';')];

    records.forEach(r => {
      const t = r.technical || {};
      const e = r.emotional || {};
      const s = r.shared || {};
      const row = [
        formatDateBR(r.date),
        getWeekdayBR(r.date)
      ];

      if (content === 'all' || content === 'technical') {
        row.push(
          marketStateLabel(t.marketState),
          t.executionScore != null ? String(t.executionScore) : '',
          planRespectedLabel(t.planRespected),
          t.session || ''
        );
      }

      if (content === 'all' || content === 'emotional') {
        row.push(
          (e.states || []).join(' / '),
          e.intensity != null ? String(e.intensity) : '',
          impactLabel(e.impact),
          e.impactNote || '',
          e.note || ''
        );
      }

      row.push(
        s.lesson || '',
        s.patterns || ''
      );

      rows.push(row.map(escapeCsvCell).join(';'));
    });

    // Return with UTF-8 BOM so Excel opens with proper accents
    return '\uFEFF' + rows.join('\r\n');
  }

  /**
   * Main export dispatcher.
   */
  function formatExport(records, options = {}) {
    const format = (options.format || 'markdown').toLowerCase();
    if (format === 'json') return toJson(records, options);
    if (format === 'csv') return toCsv(records, options);
    if (format === 'text' || format === 'txt') return toPlainText(records, options);
    return toMarkdown(records, options);
  }

  /**
   * Suggested file name based on period and format.
   */
  function getExportFilename(options = {}) {
    const format = (options.format || 'markdown').toLowerCase();
    const period = options.period || 'current_month';
    const activeMonth = options.activeMonth || getTodayStr().slice(0, 7);
    const ext = format === 'json' ? 'json' : format === 'csv' ? 'csv' : format === 'text' || format === 'txt' ? 'txt' : 'md';

    let base = `diario-trader-${activeMonth}`;
    if (period === 'today') {
      base = `diario-trader-${options.referenceDate ? getTodayStr(new Date(options.referenceDate)) : getTodayStr()}`;
    } else if (period === 'last_30_days') {
      base = `diario-trader-ultimos-30-dias`;
    } else if (period === 'last_3_months') {
      base = `diario-trader-ultimos-3-meses`;
    } else if (period === 'current_year') {
      base = `diario-trader-${activeMonth.slice(0, 4)}`;
    } else if (period === 'custom') {
      base = `diario-trader-${options.startDate || 'inicio'}_${options.endDate || 'fim'}`;
    } else if (period === 'all') {
      base = `diario-trader-historico-completo`;
    }

    return `${base}.${ext}`;
  }

  return {
    AI_DEFAULT_INSTRUCTIONS,
    formatDateBR,
    getWeekdayBR,
    getTodayStr,
    marketName,
    marketStateLabel,
    planRespectedLabel,
    impactLabel,
    intensityLabel,
    isRecordEmpty,
    filterRecords,
    toMarkdown,
    toPlainText,
    toJson,
    toCsv,
    formatExport,
    getExportFilename
  };
}));
