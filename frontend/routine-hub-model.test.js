'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Model = require('./routine-hub-model.js');

test('RoutineHubModel — reúne exatamente as 6 atividades em ordem sugerida', () => {
  assert.equal(Model.ROUTINE_ACTIVITIES.length, 6);
  assert.deepEqual(Model.ACTIVITY_IDS, [
    'dailyupdate',
    'dailyroutine',
    'marketreading',
    'watchlist',
    'journal',
    'habits'
  ]);
});

test('RoutineHubModel — consulta (abrir) NUNCA é confundida com atualização/conclusão', () => {
  let state = Model.normalizeState(null, '2026-12-22');
  state = Model.markConsulted(state, 'marketreading', '2026-12-22', '2026-12-22T10:00:00Z');
  // Consultas repetidas não duplicam nem promovem para UPDATED
  state = Model.markConsulted(state, 'marketreading', '2026-12-22', '2026-12-22T10:05:00Z');

  const day = Model.getDayRecord(state, '2026-12-22');
  assert.equal(day.entries.marketreading.status, Model.ROUTINE_STATUS.CONSULTED);
  assert.equal(day.entries.marketreading.visits, 2);

  const progress = Model.computeProgress(day);
  assert.equal(progress.updatedCount, 0);
  assert.equal(progress.consultedCount, 1);
  assert.equal(progress.percent, 0);
  assert.equal(progress.blocksNavigation, false);
});

test('RoutineHubModel — pular atividade não marca como concluída nem gera erro', () => {
  let state = Model.normalizeState(null, '2026-12-22');
  state = Model.markSkipped(state, 'dailyupdate', '2026-12-22', '2026-12-22T10:00:00Z');

  const day = Model.getDayRecord(state, '2026-12-22');
  assert.equal(day.entries.dailyupdate.status, Model.ROUTINE_STATUS.NOT_VISITED);
  assert.ok(day.entries.dailyupdate.skippedAt);
  const progress = Model.computeProgress(day);
  assert.equal(progress.updatedCount, 0);
  assert.equal(progress.percent, 0);
});

test('RoutineHubModel — salvar marca UPDATED de forma idempotente e consulta posterior não rebaixa', () => {
  let state = Model.normalizeState(null, '2026-12-22');
  state = Model.markUpdated(state, 'journal', '2026-12-22', '2026-12-22T11:00:00Z');
  state = Model.markUpdated(state, 'journal', '2026-12-22', '2026-12-22T11:30:00Z');
  state = Model.markConsulted(state, 'journal', '2026-12-22', '2026-12-22T12:00:00Z');

  const day = Model.getDayRecord(state, '2026-12-22');
  assert.equal(day.entries.journal.status, Model.ROUTINE_STATUS.UPDATED);
  assert.equal(day.entries.journal.updatedAt, '2026-12-22T11:30:00Z');

  const progress = Model.computeProgress(day);
  assert.equal(progress.updatedCount, 1);
  assert.equal(progress.percent, 17);
});

test('RoutineHubModel — acesso fora de ordem e vizinhos Anterior / Próxima funcionam livremente', () => {
  // Acesso direto ao último item (Hábitos)
  const last = Model.getNeighbors('habits');
  assert.equal(last.step, 6);
  assert.equal(last.prev.id, 'journal');
  assert.equal(last.next, null);

  // Acesso direto ao primeiro item (Atualização Diária)
  const first = Model.getNeighbors('dailyupdate');
  assert.equal(first.step, 1);
  assert.equal(first.prev, null);
  assert.equal(first.next.id, 'dailyroutine');

  // Meio da sequência
  const mid = Model.getNeighbors('marketreading');
  assert.equal(mid.step, 3);
  assert.equal(mid.prev.id, 'dailyroutine');
  assert.equal(mid.next.id, 'watchlist');
});

test('RoutineHubModel — virada do dia inicia novo acompanhamento preservando histórico anterior', () => {
  let state = Model.normalizeState(null, '2026-12-21');
  state = Model.markUpdated(state, 'dailyupdate', '2026-12-21', '2026-12-21T09:00:00Z');
  state = Model.markUpdated(state, 'habits', '2026-12-21', '2026-12-21T20:00:00Z');

  // Virada para o dia seguinte
  const nextDayState = Model.normalizeState(state, '2026-12-22');
  const prevDay = Model.getDayRecord(nextDayState, '2026-12-21');
  const today = Model.getDayRecord(nextDayState, '2026-12-22');

  assert.equal(Model.computeProgress(prevDay).updatedCount, 2);
  assert.equal(Model.computeProgress(today).updatedCount, 0);
  assert.equal(today.entries.dailyupdate.status, Model.ROUTINE_STATUS.NOT_VISITED);
});
