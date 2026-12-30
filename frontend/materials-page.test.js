const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Loja do Trader — Redesign Editorial Black & White', async (t) => {
  await t.test('Artes oficiais do Hero (Black e White) existem em assets/store/', () => {
    const storeDir = path.resolve(__dirname, '../assets/store');
    for (const file of ['store-hero-black.jpg', 'store-hero-white.jpg']) {
      const fullPath = path.join(storeDir, file);
      assert.equal(fs.existsSync(fullPath), true, `assets/store/${file} deve existir`);
      assert.ok(fs.statSync(fullPath).size > 50000, `${file} deve ter tamanho válido (> 50KB)`);
    }
  });

  await t.test('Todas as capas de materiais referenciadas existem em assets/', () => {
    const assetsDir = path.resolve(__dirname, '../assets');
    const covers = [
      'forca-verde-banner.jpg',
      'forca-verde-book-3d.png',
      'materials-rubric-cover-v1.png',
      'materials-market-cover-v1.png',
      'materials-risk-cover-v1.png',
      'materials-earnings-cover-v1.png',
      'materials-checklist-cover-v1.png',
      'materials-zen-cover-v1.png',
      'materials-audio-cover-v1.png',
      'materials-fundamentals-cover-v1.png'
    ];
    for (const cover of covers) {
      assert.equal(fs.existsSync(path.join(assetsDir, cover)), true, `Capa ${cover} deve existir em assets/`);
    }
  });

  await t.test('Metadados do livro Força Verde e dos 5 pilares são preservados', () => {
    const jsContent = fs.readFileSync(path.resolve(__dirname, 'materials-page-v2.js'), 'utf8');
    assert.ok(jsContent.includes("'forca-verde'"), 'Deve conter identificador forca-verde');
    assert.ok(jsContent.includes('Daniel Gonçalves'), 'Deve referenciar o autor Daniel Gonçalves');
    assert.ok(jsContent.includes('Encontre os Líderes'));
    assert.ok(jsContent.includes('Ciclo de Mercado'));
    assert.ok(jsContent.includes('Gatilhos Oficiais'));
    assert.ok(jsContent.includes('Gestão de Risco'));
    assert.ok(jsContent.includes('Venda na Força'));
    assert.ok(jsContent.includes('SMA 7 e SMA 200'), 'Deve preservar metodologia unificada SMA 7 e SMA 200');
  });

  await t.test('Hero principal usa HTML independente com textos e CTAs oficiais', () => {
    const jsContent = fs.readFileSync(path.resolve(__dirname, 'materials-page-v2.js'), 'utf8');
    assert.ok(jsContent.includes('nt-store-hero'));
    assert.ok(jsContent.includes('LOJA DO TRADER'));
    assert.ok(jsContent.includes('Seu arsenal para dominar o mercado.'));
    assert.ok(jsContent.includes('Explorar materiais'));
    assert.ok(jsContent.includes('Conhecer o método'));
  });

  await t.test('Materiais secundários estão indisponíveis com badge discreto e botão disabled', () => {
    const jsContent = fs.readFileSync(path.resolve(__dirname, 'materials-page-v2.js'), 'utf8');
    assert.ok(jsContent.includes('is-coming-soon'));
    assert.ok(jsContent.includes('Em breve'));
    assert.ok(jsContent.includes('btn-card-disabled'));
    assert.ok(jsContent.includes('disabled aria-disabled="true"'));
    assert.ok(jsContent.includes('produção editorial'));
  });

  await t.test('Sem botão flutuante duplicado de WhatsApp nem número fictício 5511999999999', () => {
    const jsContent = fs.readFileSync(path.resolve(__dirname, 'materials-page-v2.js'), 'utf8');
    assert.equal(jsContent.includes('store-whatsapp-float'), false, 'Não deve duplicar botão flutuante de WhatsApp');
    assert.equal(jsContent.includes('5511999999999'), false, 'Não deve conter número fictício');
    assert.ok(jsContent.includes('SUPPORT_WHATSAPP_NUMBER'), 'Deve usar número oficial de suporte configurado');
  });

  await t.test('Estrutura editorial, Acervo real sem itens fictícios, Suporte VIP e Rodapé', () => {
    const jsContent = fs.readFileSync(path.resolve(__dirname, 'materials-page-v2.js'), 'utf8');
    assert.ok(jsContent.includes('store-featured-section'));
    assert.ok(jsContent.includes('store-catalog-section'));
    assert.ok(jsContent.includes('store-my-library-section'));
    assert.ok(jsContent.includes('store-support-banner'));
    assert.ok(jsContent.includes('btn-support-whatsapp'));
    assert.ok(jsContent.includes('store-editorial-footer'));
    assert.ok(jsContent.includes('Nenhum material adquirido ainda.'), 'Estado vazio real no acervo');
    assert.ok(jsContent.includes('Nenhum material encontrado.'), 'Estado vazio na busca');
    assert.ok(jsContent.includes('nt-store-skeleton') || jsContent.includes('renderSkeletonGrid'), 'Loading skeleton presente');
  });

  await t.test('CSS implementa temas Black e White, lazy loading e breakpoints responsivos', () => {
    const cssContent = fs.readFileSync(path.resolve(__dirname, 'materials-page-v2.css'), 'utf8');
    const jsContent = fs.readFileSync(path.resolve(__dirname, 'materials-page-v2.js'), 'utf8');
    assert.ok(cssContent.includes('store-hero-black.jpg'));
    assert.ok(cssContent.includes('store-hero-white.jpg'));
    assert.ok(cssContent.includes('aspect-ratio: 16 / 9'));
    assert.ok(cssContent.includes('prefers-reduced-motion'));
    assert.ok(cssContent.includes('max-width: 1519px'));
    assert.ok(cssContent.includes('max-width: 1099px'));
    assert.ok(cssContent.includes('max-width: 767px'));
    assert.ok(jsContent.includes('loading="lazy"'));
  });
});
