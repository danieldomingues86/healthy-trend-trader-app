const test = require('node:test');
const assert = require('node:assert/strict');
const { MASTER_PATH_STAGES, computeMasterPathProgress } = require('./habits-master-path-model.js');

function makeRecords(doneCount, skippedCount = 0) {
  const records = {};
  for (let i = 0; i < doneCount; i += 1) {
    records[`2026-12-${String((i % 28) + 1).padStart(2, '0')}:h${i}`] = 'done';
  }
  for (let i = 0; i < skippedCount; i += 1) {
    records[`2026-11-${String((i % 28) + 1).padStart(2, '0')}:s${i}`] = 'skipped';
  }
  return records;
}

test('MASTER_PATH_STAGES defines the 5 official progression stages in order', () => {
  assert.deepEqual(
    MASTER_PATH_STAGES.map((stage) => stage.labelPt),
    ['Aprendiz', 'Discípulo', 'Guerreiro', 'Especialista', 'Mestre']
  );
});

test('empty records start at Aprendiz with zero counts and zero consistency', () => {
  const result = computeMasterPathProgress({});
  assert.equal(result.currentStage.id, 'aprendiz');
  assert.equal(result.nextStage.id, 'discipulo');
  assert.equal(result.totalDone, 0);
  assert.equal(result.accumulatedConsistencyPct, 0);
  assert.equal(result.stageProgressPct, 0);
  assert.equal(result.remainingToNext, 50);
  assert.equal(result.overallProgressPct, 0);
});

test('60 completed and 20 skipped records advance to Discípulo with real consistency', () => {
  const result = computeMasterPathProgress(makeRecords(60, 20));
  assert.equal(result.currentStage.id, 'discipulo');
  assert.equal(result.nextStage.id, 'guerreiro');
  assert.equal(result.totalDone, 60);
  assert.equal(result.totalSkipped, 20);
  assert.equal(result.totalRecorded, 80);
  assert.equal(result.accumulatedConsistencyPct, 75);
  assert.equal(result.stageProgressPct, 10);
  assert.equal(result.remainingToNext, 90);
  assert.equal(result.stages[0].status, 'completed');
  assert.equal(result.stages[1].status, 'current');
  assert.equal(result.stages[2].status, 'upcoming');
});

test('700+ completed records reach Mestre at 100% progress', () => {
  const result = computeMasterPathProgress(makeRecords(750, 50));
  assert.equal(result.currentStage.id, 'mestre');
  assert.equal(result.nextStage, null);
  assert.equal(result.stageProgressPct, 100);
  assert.equal(result.remainingToNext, 0);
  assert.equal(result.overallProgressPct, 100);
  assert.ok(result.stages.slice(0, 4).every((stage) => stage.status === 'completed'));
  assert.equal(result.stages[4].status, 'current');
});
