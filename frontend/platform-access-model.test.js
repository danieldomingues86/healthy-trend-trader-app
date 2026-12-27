const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Model = require('./platform-access-model');

test('preserva cálculos originais dos 4 KPIs (aberturas hoje, tempo hoje, último acesso e média diária)', () => {
  const now = new Date('2026-12-26T18:00:00-03:00');
  const sessions = [
    { sessionId: 's1', openedAt: '2026-12-26T14:30:00-03:00', closedAt: '2026-12-26T16:00:00-03:00', durationSeconds: 5400 },
    { sessionId: 's2', openedAt: '2026-12-26T09:15:00-03:00', closedAt: '2026-12-26T10:00:00-03:00', durationSeconds: 2700 },
    { sessionId: 's3', openedAt: '2026-12-25T10:00:00-03:00', closedAt: '2026-12-25T11:30:00-03:00', durationSeconds: 5400 },
    { sessionId: 's4', openedAt: '2026-12-24T10:00:00-03:00', closedAt: '2026-12-24T10:30:00-03:00', durationSeconds: 1800 }
  ];

  const metrics = Model.computeSummaryMetrics(sessions, now);
  assert.equal(metrics.openingsToday, 2);
  assert.equal(metrics.durationTodaySeconds, 8100);
  assert.equal(metrics.durationTodayFormatted, '2h 15min');
  assert.equal(metrics.lastAccess.hasValue, true);
  assert.equal(metrics.lastAccess.dateLabel, '26/12/2026');
  assert.equal(metrics.lastAccess.timeLabel, '14:30');
  // Original formula: sessions.length / activeDaysSlice.length (4 sessions / 3 active days = 1.333... -> "1,3")
  assert.equal(metrics.dailyAverageFormatted, '1,3');
});

test('preserva média diária 55,6 quando há 389 sessões distribuídas em 7+ dias ativos (fórmula original)', () => {
  const now = new Date('2026-12-26T18:00:00-03:00');
  const sessions = [];
  for (let i = 0; i < 389; i += 1) {
    const dayOffset = i % 10;
    const day = String(26 - dayOffset).padStart(2, '0');
    sessions.push({
      sessionId: `s-${i}`,
      openedAt: `2026-12-${day}T10:00:00-03:00`,
      durationSeconds: 300
    });
  }
  const metrics = Model.computeSummaryMetrics(sessions, now);
  // 389 / 7 = 55.5714... -> 55,6
  assert.equal(metrics.activeDaysInFormula, 7);
  assert.equal(metrics.dailyAverageFormatted, '55,6');
});

test('gráfico semanal apresenta exatamente 7 dias em ordem cronológica e trata dias sem atividade com zero real', () => {
  const now = new Date('2026-12-26T18:00:00-03:00');
  const sessions = [
    { sessionId: 'a', openedAt: '2026-12-26T10:00:00-03:00', closedAt: '2026-12-26T11:15:00-03:00', durationSeconds: 4500 },
    { sessionId: 'b', openedAt: '2026-12-23T09:00:00-03:00', closedAt: '2026-12-23T09:00:45-03:00', durationSeconds: 45 },
    { sessionId: 'c', openedAt: '2026-12-23T14:00:00-03:00', closedAt: '2026-12-23T15:00:00-03:00', durationSeconds: 3600 },
    // Older than 7 days — must not pollute the 7-day chart
    { sessionId: 'old', openedAt: '2026-12-10T10:00:00-03:00', closedAt: '2026-12-10T12:00:00-03:00', durationSeconds: 7200 }
  ];

  const weekly = Model.buildWeeklyUsageSeries(sessions, now);
  assert.equal(weekly.days.length, 7);
  assert.equal(weekly.days[0].dayKey, '2026-12-20');
  assert.equal(weekly.days[6].dayKey, '2026-12-26');
  assert.equal(weekly.days[6].isToday, true);
  assert.equal(weekly.days[0].isToday, false);

  // Inactive days must have zero openings and zero duration (never fabricated)
  assert.equal(weekly.days[0].openings, 0);
  assert.equal(weekly.days[0].durationSeconds, 0);
  assert.deepEqual(weekly.days[0].sessions, []);

  // Active day 2026-12-23 has 2 openings and exact sum 3645s
  const dec23 = weekly.days.find((d) => d.dayKey === '2026-12-23');
  assert.equal(dec23.openings, 2);
  assert.equal(dec23.durationSeconds, 3645);
  assert.equal(dec23.sessions.length, 2);
  assert.equal(dec23.sessions[0].sessionId, 'c'); // newest first

  // Total excludes old Dec 10 session
  assert.equal(weekly.totalWeekOpenings, 3);
  assert.equal(weekly.totalWeekDurationSeconds, 8145);
  assert.equal(weekly.hasWeekActivity, true);
  assert.equal(weekly.defaultSelectedDayKey, '2026-12-26');
});

test('histórico vazio não inventa atividade e retorna hasWeekActivity = false', () => {
  const now = new Date('2026-12-26T18:00:00-03:00');
  const weekly = Model.buildWeeklyUsageSeries([], now);
  assert.equal(weekly.days.length, 7);
  assert.equal(weekly.hasWeekActivity, false);
  assert.equal(weekly.hasAnySessions, false);
  assert.equal(weekly.totalWeekOpenings, 0);
  assert.equal(weekly.totalWeekDurationSeconds, 0);
  assert.ok(weekly.days.every((d) => d.openings === 0 && d.durationSeconds === 0));
});

test('preserva precisão de tempo sub-minuto para sessões curtas reais', () => {
  assert.equal(Model.formatDurationPrecise(0), '0min');
  assert.equal(Model.formatDurationPrecise(42), '42s');
  assert.equal(Model.formatDurationPrecise(125), '2min 05s');
  assert.equal(Model.formatDurationPrecise(3660), '1h 01min');
  assert.equal(Model.formatDuration(3660), '1h 01min');
  assert.equal(Model.formatDuration(0), '0min');
});

test('diferencia rigorosamente os 5 estados operacionais do monitor local (não confunde monitor ativo com Profit aberto)', () => {
  const active = Model.resolveMonitorState({
    monitor: { active: true, profitRunning: true, executable: 'profitchart.exe', windowState: 'normal', error: null },
    lastCommunicationAt: '2026-12-26T15:00:00-03:00'
  });
  assert.equal(active.code, Model.MONITOR_STATES.ACTIVE);
  assert.equal(active.badge, 'ATIVO');
  assert.equal(active.isMonitorEnabled, true);
  assert.equal(active.isProfitRunning, true);
  assert.equal(active.actionLabel, 'Desativar monitor local');

  const waiting = Model.resolveMonitorState({
    monitor: { active: true, profitRunning: false, executable: 'profitchart.exe', windowState: null, error: null },
    lastCommunicationAt: '2026-12-26T15:00:00-03:00'
  });
  assert.equal(waiting.code, Model.MONITOR_STATES.WAITING_APP);
  assert.equal(waiting.badge, 'AGUARDANDO APLICATIVO');
  assert.equal(waiting.isMonitorEnabled, true);
  assert.equal(waiting.isProfitRunning, false);
  assert.match(waiting.headline, /Aguardando abertura do Profit Trader/);
  assert.equal(waiting.actionLabel, 'Desativar monitor local');

  const inactive = Model.resolveMonitorState({
    monitor: { active: false },
    targetExecutable: 'profitchart.exe'
  });
  assert.equal(inactive.code, Model.MONITOR_STATES.INACTIVE);
  assert.equal(inactive.badge, 'INATIVO');
  assert.equal(inactive.isMonitorEnabled, false);
  assert.match(inactive.headline, /Monitor local desativado/);
  assert.equal(inactive.actionLabel, 'Ativar monitor local');

  const commFail = Model.resolveMonitorState({
    monitor: null,
    communicationError: new Error('ECONNREFUSED'),
    lastCommunicationAt: '2026-12-26T14:50:00-03:00'
  });
  assert.equal(commFail.code, Model.MONITOR_STATES.NO_COMMUNICATION);
  assert.equal(commFail.badge, 'SEM COMUNICAÇÃO');
  assert.match(commFail.headline, /Não foi possível estabelecer comunicação/);
  assert.equal(commFail.errorMessage, 'ECONNREFUSED');
  assert.ok(commFail.lastCommunicationLabel);

  const errState = Model.resolveMonitorState({
    monitor: { active: true, profitRunning: false, executable: 'bad?.exe', error: 'Executável do Profit inválido.' }
  });
  assert.equal(errState.code, Model.MONITOR_STATES.ERROR);
  assert.equal(errState.badge, 'ERRO');
  assert.equal(errState.errorMessage, 'Executável do Profit inválido.');
});

test('valida executável do Windows sem alterar regras do backend', () => {
  assert.equal(Model.validateExecutableName('profitchart.exe').valid, true);
  assert.equal(Model.validateExecutableName('Profit.exe').valid, true);
  assert.equal(Model.validateExecutableName('C:\\Nelogica\\profitchart.exe').valid, true);
  assert.equal(Model.validateExecutableName('').valid, false);
  assert.equal(Model.validateExecutableName('profit;rm -rf.exe').valid, false);
});

test('preserva exatamente os 4 identificadores internos dos eventos monitorados e integração no index.html', () => {
  const keys = Model.MONITORED_EVENTS.map((e) => e.key);
  assert.deepEqual(keys, ['countOpenings', 'trackDuration', 'trackMinimize', 'trackMaximize']);

  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /frontend\/platform-access\.css/);
  assert.match(html, /frontend\/platform-access-model\.js/);
  assert.match(html, /frontend\/platform-access\.js/);

  const css = fs.readFileSync(path.join(__dirname, 'platform-access.css'), 'utf8');
  assert.match(css, /data-theme="black"/);
  assert.match(css, /data-theme="white"/);
  assert.match(css, /#platformaccess \.pa-help-body\[hidden\]/);
});
