((globalScope) => {
  const MASTER_PATH_STAGES = Object.freeze([
    { id: 'aprendiz', index: 0, labelPt: 'Aprendiz', labelEn: 'Apprentice', minDone: 0, nextMinDone: 50 },
    { id: 'discipulo', index: 1, labelPt: 'Discípulo', labelEn: 'Disciple', minDone: 50, nextMinDone: 150 },
    { id: 'guerreiro', index: 2, labelPt: 'Guerreiro', labelEn: 'Warrior', minDone: 150, nextMinDone: 350 },
    { id: 'especialista', index: 3, labelPt: 'Especialista', labelEn: 'Specialist', minDone: 350, nextMinDone: 700 },
    { id: 'mestre', index: 4, labelPt: 'Mestre', labelEn: 'Master', minDone: 700, nextMinDone: null }
  ]);

  /**
   * Computes the user's Caminho do Mestre progression from real habit check-in records.
   * Excludes future dates (when todayKey is supplied) and ignored records.
   * @param {Record<string, string>|null|undefined} records
   * @param {{ todayKey?: string }} [options]
   * @returns {object}
   */
  function computeMasterPathProgress(records, options) {
    const safeRecords = records && typeof records === 'object' ? records : {};
    const todayKey = options && typeof options.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(options.todayKey)
      ? options.todayKey
      : null;
    let totalDone = 0;
    let totalSkipped = 0;

    for (const [key, status] of Object.entries(safeRecords)) {
      if (todayKey && /^\d{4}-\d{2}-\d{2}:/.test(key)) {
        const recordDate = key.slice(0, 10);
        if (recordDate > todayKey) continue;
      }
      if (status === 'done') totalDone += 1;
      else if (status === 'skipped') totalSkipped += 1;
    }

    const totalRecorded = totalDone + totalSkipped;
    const accumulatedConsistencyPct = totalRecorded > 0 ? Math.round((totalDone / totalRecorded) * 100) : 0;

    let currentStage = MASTER_PATH_STAGES[0];
    for (const stage of MASTER_PATH_STAGES) {
      if (totalDone >= stage.minDone) currentStage = stage;
    }

    const nextStage = currentStage.index < MASTER_PATH_STAGES.length - 1
      ? MASTER_PATH_STAGES[currentStage.index + 1]
      : null;

    let stageProgressPct = 100;
    let remainingToNext = 0;
    if (nextStage && currentStage.nextMinDone !== null) {
      const span = Math.max(1, currentStage.nextMinDone - currentStage.minDone);
      const earned = Math.max(0, totalDone - currentStage.minDone);
      stageProgressPct = Math.max(0, Math.min(100, Math.round((earned / span) * 100)));
      remainingToNext = Math.max(0, currentStage.nextMinDone - totalDone);
    }

    const segmentCount = MASTER_PATH_STAGES.length - 1;
    const overallProgressPct = nextStage
      ? Math.max(0, Math.min(100, Math.round(((currentStage.index + stageProgressPct / 100) / segmentCount) * 100)))
      : 100;

    const stages = MASTER_PATH_STAGES.map((stage) => ({
      ...stage,
      status: stage.index < currentStage.index
        ? 'completed'
        : stage.index === currentStage.index
          ? 'current'
          : 'upcoming'
    }));

    return {
      totalDone,
      totalSkipped,
      totalRecorded,
      accumulatedConsistencyPct,
      currentStage,
      nextStage,
      stageProgressPct,
      remainingToNext,
      overallProgressPct,
      stages
    };
  }

  const api = {
    MASTER_PATH_STAGES,
    computeMasterPathProgress
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (globalScope) {
    globalScope.HabitsMasterPathModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
