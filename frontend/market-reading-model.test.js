'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const MarketReadingModel = require('./market-reading-model');

test('MarketReadingModel: compromissos operacionais canônicos e badges', () => {
  const norm = MarketReadingModel.getCommitmentInfo('OPERATE_NORMALLY');
  assert.equal(norm.label, 'Operar normalmente');
  assert.equal(norm.badge, 'Operar normalmente');
  assert.equal(norm.color, '#10b981');

  const redPos = MarketReadingModel.getCommitmentInfo('REDUCE_POSITION_SIZE');
  assert.equal(redPos.badge, 'Reduzir posições');

  const redRisk = MarketReadingModel.getCommitmentInfo('REDUCE_RISK_PER_TRADE');
  assert.equal(redRisk.badge, 'Risco menor');

  const noNew = MarketReadingModel.getCommitmentInfo('NO_NEW_POSITIONS');
  assert.equal(noNew.badge, 'Não abrir novas posições');

  const manageOnly = MarketReadingModel.getCommitmentInfo('MANAGE_EXISTING_ONLY');
  assert.equal(manageOnly.badge, 'Apenas administrar');

  const stayOut = MarketReadingModel.getCommitmentInfo('STAY_OUT_OF_MARKET');
  assert.equal(stayOut.badge, 'Fora do mercado');

  const custom = MarketReadingModel.getCommitmentInfo('CUSTOM', 'Comprar apenas FIIs');
  assert.equal(custom.badge, 'Comprar apenas FIIs');
  assert.equal(custom.label, 'Comprar apenas FIIs');
});

test('MarketReadingModel: formatação de datas em português (completa e curta)', () => {
  // 2026-11-27 é uma sexta-feira
  const full = MarketReadingModel.formatDateBr('2026-11-27', '08:32');
  assert.equal(full, 'Sexta-feira, 27 de novembro de 2026 • 08:32');

  const shortDate = MarketReadingModel.formatShortDateBr('2026-11-26');
  assert.equal(shortDate, '26 de nov. de 2026');
});

test('MarketReadingModel: normalizeReading higieniza e gera objeto completo', () => {
  const blank = MarketReadingModel.createBlankReading();
  assert.ok(blank.readingDate);
  assert.ok(blank.readingTime);
  assert.equal(blank.operationalCommitment, 'OPERATE_NORMALLY');
  assert.equal(blank.commitmentInfo.badge, 'Operar normalmente');

  const customReading = MarketReadingModel.normalizeReading({
    readingDate: '2026-11-24',
    readingTime: '09:15',
    marketScenario: 'IBOV testando SMA 200 com volatilidade alta',
    operationalCommitment: 'NO_NEW_POSITIONS'
  });

  assert.equal(customReading.readingDate, '2026-11-24');
  assert.equal(customReading.marketScenario, 'IBOV testando SMA 200 com volatilidade alta');
  assert.equal(customReading.operationalCommitment, 'NO_NEW_POSITIONS');
  assert.equal(customReading.commitmentInfo.badge, 'Não abrir novas posições');
});

test('MarketReadingModel: composeFullLetter consolida carta quando texto livre está vazio', () => {
  const reading = {
    readingDate: '2026-11-27',
    readingTime: '08:32',
    marketScenario: 'Mercado em transição.',
    behaviorPosture: 'Proteger capital.',
    operationalCommitment: 'REDUCE_POSITION_SIZE'
  };

  const letter = MarketReadingModel.composeFullLetter(reading);
  assert.ok(letter.includes('Sexta-feira, 27 de novembro de 2026 • 08:32'));
  assert.ok(letter.includes('Compromisso assumido: Reduzir o tamanho das posições'));
  assert.ok(letter.includes('O que estou vendo no mercado:\nMercado em transição.'));
  assert.ok(letter.includes('Como devo me comportar:\nProteger capital.'));
});
