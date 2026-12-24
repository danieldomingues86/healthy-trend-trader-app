const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Carrega o modelo matemático de Monte Carlo
const ForecastModel = require('./forecast-simulator-model.js');

test('ForecastSimulator UI e Controller: estrutura, 2 fontes de dados e renderização', async () => {
  // Simula ambiente de navegador com JSDOM mínimo
  const html = `
    <div id="forecast" class="active">
      <div id="forecastRoot"></div>
    </div>
  `;

  // Cria um objeto global para simular o DOM do navegador
  const listeners = {};
  const rootEl = {
    innerHTML: '',
    querySelectorAll: (sel) => [],
    querySelector: (sel) => null
  };

  const documentMock = {
    readyState: 'complete',
    getElementById: (id) => {
      if (id === 'forecastRoot') return rootEl;
      if (id === 'forecast') return { classList: { contains: (c) => c === 'active' } };
      return null;
    },
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: (evt, cb) => { listeners[evt] = cb; }
  };

  // Mock global
  const originalDoc = globalThis.document;
  const originalWindow = globalThis.window;
  const originalForecastSimulator = globalThis.ForecastSimulator;
  const originalSynchronizedTrades = globalThis.synchronizedTrades;
  const originalTradeSimulator = globalThis.TradeSimulator;

  try {
    globalThis.document = documentMock;
    globalThis.window = globalThis;
    globalThis.ForecastSimulator = ForecastModel;

    // 1. Configura dados simulados com operações encerradas (CLOSED_GAIN e CLOSED_LOSS)
    globalThis.TradeSimulator = {
      getState: () => ({
        simulations: [
          { id: 'sim-1', ticker: 'PETR4', status: 'CLOSED_GAIN', resultR: 2.5, triggerName: 'Pullback MM21', durationDays: 5, mfeR: 2.8, maeR: 0.2 },
          { id: 'sim-2', ticker: 'VALE3', status: 'CLOSED_LOSS', resultR: -1.0, triggerName: 'Rompimento de Pivô', durationDays: 2, mfeR: 0.4, maeR: 1.0 },
          { id: 'sim-3', ticker: 'WEGE3', status: 'WAITING_ENTRY', resultR: null, triggerName: 'Inside Bar' }, // Deve ser ignorado
          { id: 'sim-4', ticker: 'ITUB4', status: 'NOT_TRIGGERED', resultR: null, triggerName: 'Pullback MM21' } // Deve ser ignorado
        ]
      })
    };

    // 2. Configura trades reais sincronizados
    globalThis.synchronizedTrades = [
      { id: 'real-1', ticker: 'BBAS3', status: 'closed', r: 1.8, triggerName: 'Pullback MM21', duration: 4 },
      { id: 'real-2', ticker: 'RENT3', status: 'open', r: 0.5, triggerName: 'Inside Bar' } // Deve ser ignorado
    ];

    // Carrega o script do controlador
    require('./forecast-simulator.js');

    // Executa a renderização inicial
    assert.equal(typeof globalThis.renderForecastSimulator, 'function', 'renderForecastSimulator deve ser exportado');
    globalThis.renderForecastSimulator();

    // 3. Validações de UI e Conteúdo (novo dashboard 3 regiões)
    assert.ok(rootEl.innerHTML.includes('Projeção do seu patrimônio'), 'Deve exibir o novo título Projeção do seu patrimônio');
    assert.ok(rootEl.innerHTML.includes('forecast-beta-badge'), 'Deve exibir a badge BETA');
    assert.ok(rootEl.innerHTML.includes('Fonte dos dados'), 'Deve exibir o seletor Fonte dos dados');

    // Valida estritamente as DUAS únicas opções de fonte (sem fontes híbridas)
    assert.ok(rootEl.innerHTML.includes('<option value="simulated"'), 'Deve conter opção Trades Simulados');
    assert.ok(rootEl.innerHTML.includes('<option value="real"'), 'Deve conter opção Trades Reais');
    assert.ok(!rootEl.innerHTML.includes('value="hybrid"'), 'NÃO deve conter fonte híbrida');
    assert.ok(!rootEl.innerHTML.includes('value="both"'), 'NÃO deve conter fonte mista');

    // Valida seções principais do novo dashboard
    assert.ok(rootEl.innerHTML.includes('Parâmetros da Simulação'), 'Deve exibir painel Parâmetros da Simulação');
    assert.ok(rootEl.innerHTML.includes('Evolução probabilística do patrimônio (Monte Carlo)'), 'Deve exibir card principal Monte Carlo');
    assert.ok(rootEl.innerHTML.includes('Resumo da Projeção'), 'Deve exibir card Resumo da Projeção');
    assert.ok(rootEl.innerHTML.includes('Principais Estatísticas'), 'Deve exibir card Principais Estatísticas');
    assert.ok(rootEl.innerHTML.includes('Distribuição de Resultados (R)'), 'Deve exibir Distribuição de Resultados (R)');
    assert.ok(rootEl.innerHTML.includes('Resultado por Gatilho'), 'Deve exibir Resultado por Gatilho');

    // Valida os 4 KPIs principais
    assert.ok(rootEl.innerHTML.includes('Expectativa por trade'), 'Deve exibir card Expectativa por trade');
    assert.ok(rootEl.innerHTML.includes('Probabilidade da meta'), 'Deve exibir card Probabilidade da meta');
    assert.ok(rootEl.innerHTML.includes('Tempo estimado'), 'Deve exibir card Tempo estimado');
    assert.ok(rootEl.innerHTML.includes('Drawdown provável'), 'Deve exibir card Drawdown provável');

    // Valida default = Trades Reais (1 trade real fechado: real-1)
    assert.ok(rootEl.innerHTML.includes('1 trades reais fechados na amostra.'), 'Default deve ser Trades Reais com 1 trade fechado');

    // 4. Testa a alternância para Trades Simulados (exatamente 2 trades fechados: sim-1 e sim-2)
    globalThis.ForecastSimulatorController.setSource('simulated');
    assert.ok(rootEl.innerHTML.includes('2 trades simulados fechados na amostra.'), 'Deve contar apenas 2 trades simulados fechados');

    // 5. Testa comportamento de fonte vazia (0 trades)
    globalThis.TradeSimulator = { getState: () => ({ simulations: [] }) };
    globalThis.ForecastSimulatorController.setSource('simulated');
    assert.ok(rootEl.innerHTML.includes('0 trades simulados fechados na amostra.'), 'Fonte vazia deve reportar 0 trades fechados sem quebrar');
    assert.ok(rootEl.innerHTML.includes('Nenhum trade encerrado disponível para simulação'), 'Deve exibir mensagem explicativa de estado vazio');

  } finally {
    globalThis.document = originalDoc;
    globalThis.window = originalWindow;
    globalThis.ForecastSimulator = originalForecastSimulator;
    globalThis.synchronizedTrades = originalSynchronizedTrades;
    globalThis.TradeSimulator = originalTradeSimulator;
  }
});
