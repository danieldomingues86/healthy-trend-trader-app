'use strict';

/**
 * CLI operacional para carga inicial em lotes ou atualização incremental
 * das estatísticas históricas por ativo, setup e regime de mercado.
 *
 * Uso:
 *   node backend/scripts/refresh-asset-setup-stats.js --mode=INCREMENTAL
 *   node backend/scripts/refresh-asset-setup-stats.js --mode=FULL --batch=25
 *   node backend/scripts/refresh-asset-setup-stats.js --mode=FULL --resume
 *   node backend/scripts/refresh-asset-setup-stats.js --symbols=PETR4,WEGE3,VALE3
 */

const path = require('node:path');
require('../src/env');
const database = require('../src/database');
const engine = require('../src/asset-setup-stats-engine');

function parseArgs(argv) {
  const opts = {
    mode: 'INCREMENTAL',
    batchSize: 25,
    resume: false,
    symbols: null
  };
  for (const arg of argv) {
    if (arg.startsWith('--mode=')) opts.mode = arg.slice(7).toUpperCase();
    else if (arg.startsWith('--batch=')) opts.batchSize = Number(arg.slice(8)) || 25;
    else if (arg === '--resume') opts.resume = true;
    else if (arg.startsWith('--symbols=')) {
      opts.symbols = arg.slice(10).split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    }
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (database.configured()) {
    await database.migrate();
  }
  console.log(`[refresh-asset-setup-stats] Iniciando processamento (${opts.mode})...`);
  const summary = await engine.runBatchUpdate(opts);
  console.log('[refresh-asset-setup-stats] Concluído:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('[refresh-asset-setup-stats] Erro fatal:', err);
  process.exit(1);
});
