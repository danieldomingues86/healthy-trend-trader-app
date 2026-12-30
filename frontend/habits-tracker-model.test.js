const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('./habits-tracker-model.js');
const master = require('./habits-master-path-model.js');

// December 2026:
// Dec 1 = Tuesday (2), Dec 2 = Wed (3), Dec 3 = Thu (4), Dec 4 = Fri (5),
// Dec 5 = Sat (6), Dec 6 = Sun (0), Dec 7 = Mon (1), Dec 8 = Tue (2), Dec 9 = Wed (3), Dec 10 = Thu (4)

test('Teste A — Registro concluído atualiza consistência e total de conclusões', () => {
  const state = {
    habits: [{ id: 'water', name: 'Água', category: 'health', startDate: '2026-12-01', frequencyType: 'daily' }],
    records: { '2026-12-01:water': 'done', '2026-12-02:water': 'done' },
    ignoredDays: {}
  };
  const m = model.computeMonthMetrics(state, 2026, 11, '2026-12-04');
  assert.equal(m.completed, 2);
  assert.equal(m.unrecorded, 2);
  assert.equal(m.eligibleTotal, 4);
  assert.equal(m.consistencyDisplayPct, 50);
  assert.equal(m.completedCheckinsTotal, 2);
  assert.equal(m.activeHabitsCount, 1);
});

test('Teste B — Alteração de concluído para não realizado remove conclusão da contagem', () => {
  const state = {
    habits: [{ id: 'water', name: 'Água', category: 'health', startDate: '2026-12-01', frequencyType: 'daily' }],
    records: { '2026-12-01:water': 'skipped', '2026-12-02:water': 'done' },
    ignoredDays: {}
  };
  const m = model.computeMonthMetrics(state, 2026, 11, '2026-12-04');
  assert.equal(m.completed, 1);
  assert.equal(m.missed, 1);
  assert.equal(m.unrecorded, 2);
  assert.equal(m.eligibleTotal, 4);
  assert.equal(m.consistencyDisplayPct, 25);
  assert.equal(m.completedCheckinsTotal, 1);
});

test('Teste C — Exemplo oficial: 20 elegíveis, 10 C, 4 N, 6 S, 0 I = 50%', () => {
  const records = {};
  for (let d = 1; d <= 10; d += 1) records[`2026-12-${String(d).padStart(2, '0')}:h1`] = 'done';
  for (let d = 11; d <= 14; d += 1) records[`2026-12-${String(d).padStart(2, '0')}:h1`] = 'skipped';
  const state = {
    habits: [{ id: 'h1', name: 'Meditar', category: 'mind', startDate: '2026-12-01', frequencyType: 'daily' }],
    records,
    ignoredDays: {}
  };
  const m = model.computeMonthMetrics(state, 2026, 11, '2026-12-20');
  assert.equal(m.completed, 10);
  assert.equal(m.missed, 4);
  assert.equal(m.unrecorded, 6);
  assert.equal(m.ignored, 0);
  assert.equal(m.eligibleTotal, 20);
  assert.equal(m.consistencyDisplayPct, 50);
});

test('Teste D — Dia ignorado (por célula ou global) sai do denominador', () => {
  const records = {};
  for (let d = 1; d <= 10; d += 1) records[`2026-12-${String(d).padStart(2, '0')}:h1`] = 'done';
  for (let d = 11; d <= 14; d += 1) records[`2026-12-${String(d).padStart(2, '0')}:h1`] = 'skipped';
  records['2026-12-19:h1'] = 'ignored';
  const state = {
    habits: [{ id: 'h1', name: 'Meditar', category: 'mind', startDate: '2026-12-01', frequencyType: 'daily' }],
    records,
    ignoredDays: { '2026-12-20': true }
  };
  const m = model.computeMonthMetrics(state, 2026, 11, '2026-12-20');
  assert.equal(m.completed, 10);
  assert.equal(m.missed, 4);
  assert.equal(m.unrecorded, 4);
  assert.equal(m.ignored, 2);
  assert.equal(m.eligibleTotal, 18);
  assert.equal(m.consistencyDisplayPct, Math.round((10 / 18) * 100));
});

test('Teste E — Dia futuro nunca altera a consistência nem conclusões', () => {
  const state = {
    habits: [{ id: 'h1', name: 'Água', category: 'health', startDate: '2026-12-01', frequencyType: 'daily' }],
    records: { '2026-12-01:h1': 'done', '2026-12-25:h1': 'done' },
    ignoredDays: {}
  };
  const m = model.computeMonthMetrics(state, 2026, 11, '2026-12-02');
  assert.equal(m.completed, 1);
  assert.equal(m.unrecorded, 1);
  assert.equal(m.eligibleTotal, 2);
  assert.equal(m.completedCheckinsTotal, 1);
  assert.equal(m.consistencyDisplayPct, 50);

  // Caminho do Mestre ignora datas futuras quando todayKey é informado
  const p = master.computeMasterPathProgress(state.records, { todayKey: '2026-12-02' });
  assert.equal(p.totalDone, 1);
});

test('Teste F — Frequência semanal exclui dias não programados', () => {
  // Dec 1..10, 2026: Mon=7, Wed=2,9, Fri=4 -> 4 scheduled days (Dec 2,4,7,9)
  const state = {
    habits: [{
      id: 'gym',
      name: 'Academia',
      category: 'health',
      startDate: '2026-12-01',
      frequencyType: 'custom_days',
      frequencyDays: [1, 3, 5] // Seg, Qua, Sex
    }],
    records: { '2026-12-02:gym': 'done', '2026-12-04:gym': 'done' },
    ignoredDays: {}
  };
  const m = model.computeMonthMetrics(state, 2026, 11, '2026-12-10');
  assert.equal(m.eligibleTotal, 4);
  assert.equal(m.completed, 2);
  assert.equal(m.unrecorded, 2);
  assert.equal(m.consistencyDisplayPct, 50);
});

test('Mudança de frequência não reescreve histórico passado', () => {
  const habit = {
    id: 'run',
    name: 'Corrida',
    category: 'health',
    startDate: '2026-12-01',
    frequencyType: 'custom_days',
    frequencyDays: [1], // changed to Mondays only on Dec 6
    frequencyHistory: [
      { effectiveFrom: '2026-12-01', frequencyType: 'daily', frequencyDays: null },
      { effectiveFrom: '2026-12-06', frequencyType: 'custom_days', frequencyDays: [1] }
    ]
  };
  // Dec 1..5 = daily (5 days); Dec 6..10 = Monday only (Dec 7 -> 1 day) => 6 eligible
  const m = model.computeMonthMetrics({ habits: [habit], records: {}, ignoredDays: {} }, 2026, 11, '2026-12-10');
  assert.equal(m.eligibleTotal, 6);
});

test('Teste G — Arquivamento preserva histórico e interrompe novas oportunidades', () => {
  const state = {
    habits: [{
      id: 'old',
      name: 'Hábito antigo',
      category: 'other',
      startDate: '2026-11-01',
      archivedAt: '2026-12-05',
      frequencyType: 'daily'
    }],
    records: { '2026-12-01:old': 'done', '2026-12-02:old': 'done', '2026-11-15:old': 'done' },
    ignoredDays: {}
  };
  const dec = model.computeMonthMetrics(state, 2026, 11, '2026-12-20');
  assert.equal(dec.eligibleTotal, 4); // Dec 1, 2, 3, 4
  assert.equal(dec.completed, 2);
  assert.equal(dec.activeHabitsCount, 1);

  const jan = model.computeMonthMetrics(state, 2027, 0, '2027-01-15');
  assert.equal(jan.eligibleTotal, 0);
  assert.equal(jan.activeHabitsCount, 0);
  assert.equal(jan.consistencyRate, null);
  assert.equal(jan.consistencyDisplayPct, null);
  assert.equal(jan.visibleHabits.length, 0);

  const nov = model.computeMonthMetrics(state, 2026, 10, '2026-12-20');
  assert.equal(nov.eligibleTotal, 30);
  assert.equal(nov.completed, 1);
  assert.equal(nov.activeHabitsCount, 1);
});

test('Teste H — Troca de mês sem oportunidades exibe Sem dados (null, não 0%)', () => {
  const state = {
    habits: [{ id: 'h1', name: 'Ler', category: 'personal_dev', startDate: '2026-12-10', frequencyType: 'daily' }],
    records: {},
    ignoredDays: {}
  };
  const nov = model.computeMonthMetrics(state, 2026, 10, '2026-12-28');
  assert.equal(nov.eligibleTotal, 0);
  assert.equal(nov.consistencyRate, null);
  assert.equal(nov.consistencyDisplayPct, null);
  assert.equal(nov.activeHabitsCount, 0);
});

test('Teste J — Progressão ignora status ignored e não duplica evolução', () => {
  const records = {};
  for (let i = 1; i <= 50; i += 1) {
    records[`2026-10-${String((i % 28) + 1).padStart(2, '0')}:h${i}`] = 'done';
  }
  for (let i = 1; i <= 20; i += 1) {
    records[`2026-11-${String((i % 28) + 1).padStart(2, '0')}:ig${i}`] = 'ignored';
  }
  const p = master.computeMasterPathProgress(records, { todayKey: '2026-12-28' });
  assert.equal(p.totalDone, 50);
  assert.equal(p.totalSkipped, 0);
  assert.equal(p.currentStage.id, 'discipulo');
  assert.equal(p.remainingToNext, 100);
});
