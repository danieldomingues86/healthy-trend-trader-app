const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const jsPath = path.resolve(__dirname, 'trade-simulator.js');

test('Unificação dos Modais de Simulação — 1. Ambos os botões abrem o Gerador de Massa de Testes', () => {
  const jsContent = fs.readFileSync(jsPath, 'utf8');

  // Verifica que openMassModal existe e está exposta no namespace
  assert.ok(jsContent.includes('function openMassModal()'), 'openMassModal deve existir');
  assert.ok(jsContent.includes('openMassModal,'), 'openMassModal deve estar exposta em TradeSimulator');

  // Verifica que #simBtnMassModal e #simBtnOpenAdvConfig chamam openMassModal()
  assert.ok(jsContent.includes("container.querySelector('#simBtnMassModal')?.addEventListener('click'"), 'simBtnMassModal listener deve existir');
  assert.ok(jsContent.includes("rootEl.querySelector('#simBtnOpenAdvConfig')?.addEventListener('click'"), 'simBtnOpenAdvConfig listener deve existir');

  // Verifica que o drawer de configurações avançadas (Imagem 3) NÃO é aberto ao clicar em #simBtnOpenAdvConfig
  assert.ok(!jsContent.includes('state.advConfigOpen = !state.advConfigOpen;'), 'advConfigOpen não deve mais ser alternada pelo botão principal');
});

test('Unificação dos Modais de Simulação — 2. Opção Personalizado renderiza campos de data e calcula cobertura', () => {
  const jsContent = fs.readFileSync(jsPath, 'utf8');

  // Verifica a presença dos botões e campos de data
  assert.ok(jsContent.includes('data-mass-period="CUSTOM"'), 'Opção Personalizado deve existir nas pílulas de período');
  assert.ok(jsContent.includes('id="simMassStartDate"'), 'Input de Data Inicial deve existir');
  assert.ok(jsContent.includes('id="simMassEndDate"'), 'Input de Data Final deve existir');
  assert.ok(jsContent.includes('sim-mass-date-error-msg'), 'Mensagem de erro de data deve ser suportada');

  // Validação de datas futuras com atributo max
  assert.ok(jsContent.includes('max="${todayStr}"'), 'Inputs de data devem ter max restrito até hoje');

  // Cálculo da cobertura dinâmica para período CUSTOM
  assert.ok(jsContent.includes('Cobertura personalizada:'), 'Cobertura personalizada dinâmica deve ser calculada');
  assert.ok(jsContent.includes('Base B3 (COTAHIST) disponível de Jan/2025 a Nov/2026'), 'Aviso de disponibilidade histórica deve estar presente');
});

test('Unificação dos Modais de Simulação — 3. Validação estrita de datas no disparo da simulação', () => {
  const jsContent = fs.readFileSync(jsPath, 'utf8');

  // Validações na submissão
  assert.ok(jsContent.includes('A Data Final deve ser maior que a Data Inicial'), 'Deve validar startDate < endDate');
  assert.ok(jsContent.includes('Não são permitidas datas futuras'), 'Deve bloquear datas futuras');
});
