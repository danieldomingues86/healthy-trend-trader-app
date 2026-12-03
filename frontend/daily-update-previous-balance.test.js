'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const DailyUpdateModel = require('./daily-update-model.js');

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); }
  };
}

test('Saldo Anterior — virada de dia atualiza automaticamente com último fechamento do dia anterior (BRL e USD)', () => {
  const storage = createMemoryStorage();
  const modelDay1 = new DailyUpdateModel({ closingDate: '2026-12-01' });

  // Dia 01/12: usuário atualiza XP Daniel e Nomad Daniel e salva fechamento
  modelDay1.updateAccountBalance('xp_daniel', 225000.00);
  modelDay1.updateAccountBalance('nomad_daniel', 18500.00, 'USD');
  const xpAccDay1 = modelDay1.accounts.find(a => a.id === 'xp_daniel');
  const nomadAccDay1 = modelDay1.accounts.find(a => a.id === 'nomad_daniel');
  xpAccDay1.updatedAt = '2026-12-01T18:00:00.000Z';
  nomadAccDay1.updatedAt = '2026-12-01T18:00:00.000Z';

  const snapDay1 = modelDay1.createSnapshot({
    date: '2026-12-01',
    closedAt: '2026-12-01T18:05:00.000Z'
  });
  modelDay1.saveSnapshot(snapDay1, storage);
  modelDay1.saveAccounts(storage);

  // Dia 02/12: reabre a tela (virada de dia)
  const savedAccounts = JSON.parse(storage.getItem(DailyUpdateModel.STORAGE_KEY_ACCOUNTS));
  const modelDay2 = new DailyUpdateModel({ accounts: savedAccounts, closingDate: '2026-12-02' });
  const res = modelDay2.syncPreviousBalancesFromHistory('2026-12-02', storage);

  assert.equal(res.changed, true);
  const xpDay2 = modelDay2.accounts.find(a => a.id === 'xp_daniel');
  const nomadDay2 = modelDay2.accounts.find(a => a.id === 'nomad_daniel');
  assert.equal(xpDay2.previousBalance, 225000.00);
  assert.equal(xpDay2.newBalance, 225000.00);
  assert.equal(modelDay2.getAccountVariationPct(xpDay2), 0);
  assert.equal(nomadDay2.previousBalanceUSD, 18500.00);
  assert.equal(nomadDay2.previousBalance, nomadDay2.newBalance);
});

test('Saldo Anterior — múltiplos ajustes no mesmo dia preservam Saldo Anterior do dia anterior e Novo Saldo atualizado', () => {
  const storage = createMemoryStorage();
  const model = new DailyUpdateModel({ closingDate: '2026-12-01' });

  // Fechamento de ontem (01/12): XP = 210.000
  model.updateAccountBalance('xp_daniel', 210000.00);
  model.accounts.find(a => a.id === 'xp_daniel').updatedAt = '2026-12-01T18:00:00.000Z';
  const snap1 = model.createSnapshot({ date: '2026-12-01', closedAt: '2026-12-01T18:00:00.000Z' });
  model.saveSnapshot(snap1, storage);
  model.saveAccounts(storage);

  // Hoje (02/12) às 11h: 1º ajuste no dia para 212.000
  model.syncPreviousBalancesFromHistory('2026-12-02', storage);
  model.updateAccountBalance('xp_daniel', 212000.00);
  model.accounts.find(a => a.id === 'xp_daniel').updatedAt = '2026-12-02T14:00:00.000Z';
  const snap2a = model.createSnapshot({ date: '2026-12-02', closedAt: '2026-12-02T14:00:00.000Z' });
  model.saveSnapshot(snap2a, storage);
  model.saveAccounts(storage);

  // Hoje (02/12) às 17h: usuário reabre a tela e faz 2º ajuste no mesmo dia para 215.000
  const reloadedAccounts = JSON.parse(storage.getItem(DailyUpdateModel.STORAGE_KEY_ACCOUNTS));
  const modelReopened = new DailyUpdateModel({ accounts: reloadedAccounts, closingDate: '2026-12-02' });
  modelReopened.syncPreviousBalancesFromHistory('2026-12-02', storage);

  const xpBeforeSecondEdit = modelReopened.accounts.find(a => a.id === 'xp_daniel');
  assert.equal(xpBeforeSecondEdit.previousBalance, 210000.00, 'Saldo Anterior deve continuar sendo o fechamento de 01/12');
  assert.equal(xpBeforeSecondEdit.newBalance, 212000.00, 'Novo Saldo deve manter o último valor salvo hoje');

  modelReopened.updateAccountBalance('xp_daniel', 215000.00);
  xpBeforeSecondEdit.updatedAt = '2026-12-02T17:00:00.000Z';
  modelReopened.syncPreviousBalancesFromHistory('2026-12-02', storage);

  assert.equal(xpBeforeSecondEdit.previousBalance, 210000.00, '2º ajuste no mesmo dia não altera Saldo Anterior');
  assert.equal(xpBeforeSecondEdit.newBalance, 215000.00);
});

test('Saldo Anterior — dias sem atualização (fim de semana / gap) usam o último saldo válido anterior', () => {
  const storage = createMemoryStorage();
  const modelFri = new DailyUpdateModel({ closingDate: '2026-12-04' });

  // Sexta-feira 04/12: fecha com XP = 230.000
  modelFri.updateAccountBalance('xp_daniel', 230000.00);
  modelFri.accounts.find(a => a.id === 'xp_daniel').updatedAt = '2026-12-04T18:00:00.000Z';
  const snapFri = modelFri.createSnapshot({ date: '2026-12-04', closedAt: '2026-12-04T18:00:00.000Z' });
  modelFri.saveSnapshot(snapFri, storage);
  modelFri.saveAccounts(storage);

  // Sábado 05/12 e Domingo 06/12 sem atualização -> Segunda-feira 07/12 abre a tela
  const saved = JSON.parse(storage.getItem(DailyUpdateModel.STORAGE_KEY_ACCOUNTS));
  const modelMon = new DailyUpdateModel({ accounts: saved, closingDate: '2026-12-07' });
  modelMon.syncPreviousBalancesFromHistory('2026-12-07', storage);

  const xpMon = modelMon.accounts.find(a => a.id === 'xp_daniel');
  assert.equal(xpMon.previousBalance, 230000.00, 'Deve puxar o último saldo válido de sexta-feira 04/12');
  assert.equal(xpMon.newBalance, 230000.00);
});

test('Saldo Anterior — ajuste salvo via autosave no dia anterior (sem fechamento) promove na virada de dia e não regride ao recarregar', () => {
  const storage = createMemoryStorage();
  const modelDay1 = new DailyUpdateModel({ closingDate: '2026-12-01' });

  // Usuário edita XP para 240.000 em 01/12 sem clicar em Salvar Fechamento (apenas autosave)
  modelDay1.updateAccountBalance('xp_daniel', 240000.00);
  modelDay1.accounts.find(a => a.id === 'xp_daniel').updatedAt = '2026-12-01T16:30:00.000Z';
  modelDay1.saveAccounts(storage);

  // Dia 02/12: abre a tela
  const savedDay1 = JSON.parse(storage.getItem(DailyUpdateModel.STORAGE_KEY_ACCOUNTS));
  const modelDay2 = new DailyUpdateModel({ accounts: savedDay1, closingDate: '2026-12-02' });
  modelDay2.syncPreviousBalancesFromHistory('2026-12-02', storage);

  const xpDay2 = modelDay2.accounts.find(a => a.id === 'xp_daniel');
  assert.equal(xpDay2.previousBalance, 240000.00, 'Autosave do dia anterior vira Saldo Anterior na virada do dia');

  // Usuário faz ajuste hoje (02/12) para 242.500 e recarrega a página
  modelDay2.updateAccountBalance('xp_daniel', 242500.00);
  xpDay2.updatedAt = '2026-12-02T15:00:00.000Z';
  modelDay2.saveAccounts(storage);

  const reloadedDay2 = JSON.parse(storage.getItem(DailyUpdateModel.STORAGE_KEY_ACCOUNTS));
  const modelDay2Reload = new DailyUpdateModel({ accounts: reloadedDay2, closingDate: '2026-12-02' });
  modelDay2Reload.syncPreviousBalancesFromHistory('2026-12-02', storage);

  const xpReload = modelDay2Reload.accounts.find(a => a.id === 'xp_daniel');
  assert.equal(xpReload.previousBalance, 240000.00, 'Não deve regredir para seed antigo ao recarregar no mesmo dia');
  assert.equal(xpReload.newBalance, 242500.00);
});
