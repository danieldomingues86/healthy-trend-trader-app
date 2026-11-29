'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const marketReading = require('../src/market-reading');

test('marketReading backend: cria, lista, busca e remove leituras do usuário', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  // 1. Cria nova leitura com compromisso operacional
  const created = await marketReading.save(userId, {
    readingDate: '2026-11-27',
    readingTime: '08:32',
    title: 'Leitura de Mercado',
    marketScenario: 'IBOV testando suporte chave na SMA 200.',
    volatilityInstability: 'Volatilidade moderada, ativos erráticos.',
    behaviorPosture: 'Reduzir exposição e operar com menor risco.',
    avoidActions: 'Evitar compras agressivas em rompimentos não confirmados.',
    returnConditions: 'Aguardar IBOV fechar acima da SMA 7 com volume.',
    operationalCommitment: 'REDUCE_POSITION_SIZE'
  });

  assert.ok(created.id, 'Deve gerar ID único');
  assert.equal(created.readingDate, '2026-11-27');
  assert.equal(created.readingTime, '08:32');
  assert.equal(created.operationalCommitment, 'REDUCE_POSITION_SIZE');
  assert.equal(created.commitmentInfo.badge, 'Reduzir posições');

  // 2. Lista leituras do usuário
  const list = await marketReading.list(userId);
  assert.ok(Array.isArray(list));
  assert.ok(list.length >= 1);
  const found = list.find(r => r.id === created.id);
  assert.ok(found);
  assert.equal(found.marketScenario, 'IBOV testando suporte chave na SMA 200.');

  // 3. Busca leitura por ID
  const single = await marketReading.get(userId, created.id);
  assert.ok(single);
  assert.equal(single.id, created.id);
  assert.equal(single.avoidActions, 'Evitar compras agressivas em rompimentos não confirmados.');

  // 4. Criação de outra leitura com compromisso personalizado
  const custom = await marketReading.save(userId, {
    readingDate: '2026-11-28',
    readingTime: '10:00',
    operationalCommitment: 'CUSTOM',
    operationalCommitmentCustom: 'Operar apenas FIIs defensivos'
  });
  assert.equal(custom.operationalCommitment, 'CUSTOM');
  assert.equal(custom.commitmentInfo.badge, 'Operar apenas FIIs defensivos');

  // 5. Remove leitura
  const rem = await marketReading.remove(userId, created.id);
  assert.equal(rem.ok, true);
  const afterRemove = await marketReading.get(userId, created.id);
  assert.equal(afterRemove, null);
});
