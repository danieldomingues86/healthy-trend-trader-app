'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Model = require('./event-playbook-model.js');

test('19.1 Integridade dos cadastros: criação, edição, filtros, pesquisa e exclusão sem perda ou duplicação', () => {
  const initialEvents = Model.getAllEvents();
  const initialCount = initialEvents.length;

  const created = Model.addEvent({
    name: 'Decisão Extraordinária BC — Teste Integridade',
    date: '2026-12-10',
    time: '18:30',
    country: 'Brasil',
    category: 'Banco Central',
    impact: 5,
    affectedAssets: 'IBOV, DI1F29, PETR4',
    whatHappened: 'Comunicado surpreendeu o mercado com ajuste na taxa básica.',
    tradingImplications: 'Reduzir exposição direcional até estabilização da volatilidade.',
    initialDirection: 'Baixa',
    gap: '-1.8%',
    volume: '2.4x média',
    atr: '1.9x (Diário)',
    impactDuration: '3 pregões',
    lessonsLearned: 'Evitar entradas durante o primeiro candle após decisão inesperada.'
  });

  assert.ok(created.id);
  assert.equal(Model.getAllEvents().length, initialCount + 1);

  // Edição preserva ID, não duplica e mantém campos não alterados
  const updated = Model.updateEvent(created.id, {
    gap: '-2.1%',
    lessonsLearned: 'Esperar o fechamento diário após choques de taxa de juros.'
  });
  assert.equal(updated.id, created.id);
  assert.equal(updated.name, 'Decisão Extraordinária BC — Teste Integridade');
  assert.equal(updated.gap, '-2.1%');
  assert.equal(updated.volume, '2.4x média');
  assert.equal(updated.atr, '1.9x (Diário)');
  assert.equal(updated.impactDuration, '3 pregões');
  assert.equal(Model.getAllEvents().length, initialCount + 1);

  // Pesquisa em título, narrativa, ativos e lição
  const byLesson = Model.filterEvents(Model.getAllEvents(), { search: 'fechamento diário' });
  assert.ok(byLesson.some(e => e.id === created.id));

  const byAsset = Model.filterEvents(Model.getAllEvents(), { search: 'DI1F29', category: 'Banco Central', impact: '5' });
  assert.ok(byAsset.some(e => e.id === created.id));

  // Exclusão remove somente o evento alvo
  const deleted = Model.deleteEvent(created.id);
  assert.equal(deleted, true);
  assert.equal(Model.getEventById(created.id), null);
  assert.equal(Model.getAllEvents().length, initialCount);
});

test('19.2 Integridade das evidências: múltiplas fases preservam arquivos, metadados e ordem', () => {
  const ev = Model.addEvent({
    name: 'Evento com Evidências Multi-Fase',
    date: '2026-12-11',
    category: 'Macro',
    impact: 4
  });

  const beforeImg = { id: 'ss-before-1', type: 'before', url: 'data:image/png;base64,AAA', caption: 'Estrutura pré-evento' };
  const duringImg = { id: 'ss-during-1', type: 'during', url: 'data:image/png;base64,BBB', caption: 'Gap de abertura' };
  const afterImg = { id: 'ss-after-1', type: 'after', url: 'data:image/png;base64,CCC', caption: 'Consolidação D+2' };
  const newsImg = { id: 'ss-news-1', type: 'news', url: '/api/event-playbook/attachments/att-test/content', caption: 'Comunicado oficial' };

  Model.addScreenshotToEvent(ev.id, beforeImg);
  Model.addScreenshotToEvent(ev.id, duringImg);
  Model.addScreenshotToEvent(ev.id, afterImg);
  const full = Model.addScreenshotToEvent(ev.id, newsImg);

  assert.equal(full.screenshots.length, 4);
  assert.deepEqual(full.screenshots.map(s => s.type), ['before', 'during', 'after', 'news']);
  assert.equal(full.screenshots[3].url, '/api/event-playbook/attachments/att-test/content');
  assert.ok(full.screenshots[0].createdAt);

  // Editar outro campo do evento NÃO apaga nem altera evidências existentes
  const edited = Model.updateEvent(ev.id, { whatHappened: 'Atualização de narrativa' });
  assert.equal(edited.screenshots.length, 4);
  assert.equal(edited.screenshots[1].caption, 'Gap de abertura');

  // Remoção pontual preserva as demais evidências
  const afterRemove = Model.removeScreenshotFromEvent(ev.id, 'ss-during-1');
  assert.equal(afterRemove.screenshots.length, 3);
  assert.deepEqual(afterRemove.screenshots.map(s => s.id), ['ss-before-1', 'ss-after-1', 'ss-news-1']);

  Model.deleteEvent(ev.id);
});

test('19.3 & 19.4 Evolução estrutural UI/CSS: Black Mode, ausência de bloco branco, estados vazios e responsividade', () => {
  const rootDir = path.resolve(__dirname, '..');
  const js = fs.readFileSync(path.join(rootDir, 'frontend', 'event-playbook.js'), 'utf8');
  const css = fs.readFileSync(path.join(rootDir, 'frontend', 'event-playbook.css'), 'utf8');
  const dsCss = fs.readFileSync(path.join(rootDir, 'frontend', 'ninja-design-system.css'), 'utf8');

  // Ausência do antigo bloco branco inline na galeria vazia
  assert.ok(!js.includes('background: #f8fafc'), 'Galeria vazia não deve usar bloco branco inline');
  assert.ok(js.includes('ep-evidence-empty-state'), 'Deve usar estado vazio estilizado integrado ao tema');

  // Estado vazio honesto para Lição para o Futuro (sem frase inventada)
  assert.ok(js.includes('Nenhuma lição registrada para este evento.'), 'Lição vazia deve exibir estado vazio honesto');

  // Seções funcionais obrigatórias
  assert.ok(js.includes('O que aconteceu'));
  assert.ok(js.includes('Como isso afeta meu trading?'));
  assert.ok(js.includes('Reação do mercado'));
  assert.ok(js.includes('Evidências fotográficas'));
  assert.ok(js.includes('Selecione um evento para consultar seus detalhes.'));

  // Tratamento de erro de imagem, lightbox enriquecido e confirmação explícita de exclusão
  assert.ok(js.includes('handleImageError'));
  assert.ok(js.includes('retryImage'));
  assert.ok(js.includes('openLightboxById'));
  assert.ok(js.includes('epDeleteConfirmModal'));

  // Navegação 2 etapas para tablet/smartphone e breakpoints wide/ultrawide
  assert.ok(js.includes('showMobileList'));
  assert.ok(css.includes('@media (min-width: 1920px)'));
  assert.ok(css.includes('@media (max-width: 1023px)'));
  assert.ok(css.includes('@media (max-width: 720px)'));
  assert.ok(css.includes('is-mobile-list') && css.includes('is-mobile-detail'));

  // Cobertura institucional Black & White em ninja-design-system.css
  assert.ok(dsCss.includes('#eventplaybook .ep-btn-new-event'));
  assert.ok(dsCss.includes('#eventplaybook .ep-timeline-card.active'));
  assert.ok(dsCss.includes('#eventplaybook .ep-lesson-box'));
});
