const test = require('node:test');
const assert = require('node:assert/strict');
const habits = require('../src/habits');

test('hábitos validam identificador, categorias novas e legadas, frequência e data', () => {
  assert.equal(habits.habitId('habit-123'), 'habit-123');
  assert.equal(habits.date('2026-09-08'), '2026-09-08');
  assert.deepEqual(
    habits.details({ id: 'walk', name: 'Caminhar', category: 'exercise' }),
    { id: 'walk', name: 'Caminhar', category: 'exercise', frequencyType: 'daily', frequencyDays: null }
  );
  assert.equal(habits.details({ id: 'journal', name: '', category: 'Processo' }).category, 'process');
  assert.equal(habits.details({ id: 'family', name: 'Família', category: 'Relacionamentos' }).category, 'relationships');
  assert.equal(habits.details({ id: 'reading', name: 'Leitura', category: 'Desenvolvimento pessoal' }).category, 'personal_dev');
  assert.equal(habits.details({ id: 'misc', name: 'Outro', category: 'Outros' }).category, 'other');
  assert.deepEqual(
    habits.details({ id: 'gym', name: 'Academia', category: 'health', frequencyType: 'custom_days', frequencyDays: [5, 1, 3, 1] }),
    { id: 'gym', name: 'Academia', category: 'health', frequencyType: 'custom_days', frequencyDays: [1, 3, 5] }
  );
  assert.deepEqual(
    habits.details({ id: 'work', name: 'Revisão', category: 'process', frequencyType: 'weekdays' }),
    { id: 'work', name: 'Revisão', category: 'process', frequencyType: 'weekdays', frequencyDays: [1, 2, 3, 4, 5] }
  );
  assert.throws(() => habits.habitId('../walk'), /Hábito inválido/);
  assert.throws(() => habits.date('2026-02-30'), /Data inválida/);
});
