/**
 * NINJA SWING TRADE — YIN YANG SCENE & HERO MODEL (ETAPA 04/07)
 *
 * Arquitetura reutilizável para Heroes temáticos, banners e cenários por tema
 * (Luz = data-theme="white" | Sombra = data-theme="black").
 *
 * Diretrizes:
 * - Zero dependência de imagens para funcionamento das telas (fallback elegante).
 * - Apenas dois temas válidos: 'white' (Luz) e 'black' (Sombra).
 * - Proporções exatas da matriz definitiva (16 assets únicos: 8 Luz + 8 Sombra).
 * - Posição, escala e overlay configuráveis por asset e por instância.
 * - Não altera telas não marcadas explicitamente com [data-yy-scene].
 */

(function(root) {
  'use strict';

  const CACHE_VERSION = '20261212-7';

  /**
   * Registro canônico dos 8 cenários / 16 assets definitivos (Etapa 01/07).
   * Proporções e resoluções matematicamente exatas:
   * - 16:9 -> 2560 x 1440 (1.7778)
   * - 21:9 -> 2520 x 1080 (2.3333)
   * - 3:1  -> 2400 x 800  (3.0000)
   */
  const SCENE_REGISTRY = Object.freeze({
    zen: Object.freeze({
      id: 'zen',
      kind: 'scene',
      priority: 'P1',
      aspectRatio: '16 / 9',
      width: 2560,
      height: 1440,
      focalPoint: 'center 35%',
      focalPointMobile: '42% 30%',
      scale: 1,
      overlay: 'center',
      loading: 'eager',
      fetchPriority: 'high',
      cleanArea: 'centro livre para tipografia e círculo de respiração',
      assets: Object.freeze({
        white: 'assets/zen/zen-luz.jpg',
        black: 'assets/zen/zen-sombra.jpg'
      })
    }),
    marketreading: Object.freeze({
      id: 'marketreading',
      kind: 'scene',
      priority: 'P1',
      aspectRatio: '16 / 9',
      width: 2560,
      height: 1440,
      focalPoint: 'left center',
      focalPointMobile: '35% center',
      scale: 1,
      overlay: 'left',
      loading: 'lazy',
      fetchPriority: 'auto',
      cleanArea: 'centro-direita amplo e calmo para cards de leitura',
      assets: Object.freeze({
        white: 'assets/market-reading/market-reading-luz.jpg',
        black: 'assets/market-reading/market-reading-sombra.jpg'
      })
    }),
    habits: Object.freeze({
      id: 'habits',
      kind: 'hero',
      priority: 'P1',
      aspectRatio: '21 / 9',
      width: 2520,
      height: 1080,
      focalPoint: 'center 48%',
      focalPointMobile: 'center 44%',
      scale: 1,
      overlay: 'none',
      loading: 'eager',
      fetchPriority: 'high',
      cleanArea: 'mês à esquerda, ninja centralizado e Caminho do Mestre à direita',
      assets: Object.freeze({
        white: 'assets/habits/habits-hero-luz.jpg',
        black: 'assets/habits/habits-hero-sombra.jpg'
      })
    }),
    mindset: Object.freeze({
      id: 'mindset',
      kind: 'hero',
      priority: 'P1',
      aspectRatio: '21 / 9',
      width: 2520,
      height: 1080,
      focalPoint: '75% 48%',
      focalPointMobile: '72% 45%',
      scale: 1,
      overlay: 'left',
      loading: 'lazy',
      fetchPriority: 'auto',
      cleanArea: 'terço esquerdo limpo para título e KPIs',
      assets: Object.freeze({
        white: 'assets/mindset/mindset-hero-luz.jpg',
        black: 'assets/mindset/mindset-hero-sombra.jpg'
      })
    }),
    materials: Object.freeze({
      id: 'materials',
      kind: 'hero',
      priority: 'P2',
      aspectRatio: '21 / 9',
      width: 2520,
      height: 1080,
      focalPoint: '74% 64%',
      focalPointMobile: '76% 60%',
      scale: 1,
      overlay: 'left',
      loading: 'lazy',
      fetchPriority: 'auto',
      cleanArea: 'esquerda limpa para título e CTAs',
      assets: Object.freeze({
        white: 'assets/materials/materials-hero-luz.jpg',
        black: 'assets/materials/materials-hero-sombra.jpg'
      })
    }),
    mission: Object.freeze({
      id: 'mission',
      kind: 'hero',
      priority: 'P2',
      aspectRatio: '21 / 9',
      width: 2520,
      height: 1080,
      focalPoint: '68% 38%',
      focalPointMobile: '70% 36%',
      scale: 1,
      overlay: 'left',
      loading: 'lazy',
      fetchPriority: 'auto',
      cleanArea: 'base limpa para etapas e leitura do propósito',
      assets: Object.freeze({
        white: 'assets/mission/mission-hero-luz-v2.jpg',
        black: 'assets/mission/mission-hero-sombra-v2.jpg'
      })
    }),
    tradertraining: Object.freeze({
      id: 'tradertraining',
      kind: 'hero',
      priority: 'P2',
      aspectRatio: '21 / 9',
      width: 2520,
      height: 1080,
      focalPoint: '62% 28%',
      focalPointMobile: '64% 26%',
      scale: 1,
      overlay: 'left',
      loading: 'lazy',
      fetchPriority: 'auto',
      cleanArea: 'área esquerda calma para título e barra de progresso',
      assets: Object.freeze({
        white: 'assets/training/training-hero-luz.jpg',
        black: 'assets/training/training-hero-sombra.jpg'
      })
    }),
    deservingdiary: Object.freeze({
      id: 'deservingdiary',
      kind: 'banner',
      priority: 'P3',
      aspectRatio: '3 / 1',
      width: 2400,
      height: 800,
      focalPoint: '28% 22%',
      focalPointMobile: '30% 24%',
      scale: 1,
      overlay: 'left',
      loading: 'lazy',
      fetchPriority: 'auto',
      cleanArea: 'faixa horizontal baixa com esquerda limpa',
      assets: Object.freeze({
        white: 'assets/deserving-diary/deserving-hero-luz.jpg',
        black: 'assets/deserving-diary/deserving-hero-sombra.jpg'
      })
    })
  });

  const VALID_OVERLAYS = Object.freeze(['none', 'soft', 'left', 'right', 'center', 'bottom']);

  /**
   * Normaliza o tema para 'white' (Luz) ou 'black' (Sombra).
   * @param {string} theme
   * @returns {'white' | 'black'}
   */
  function normalizeTheme(theme) {
    const raw = String(theme || '').trim().toLowerCase();
    if (raw === 'white' || raw === 'light' || raw === 'luz' || raw === 'healthy' || raw === 'pigeon') {
      return 'white';
    }
    return 'black';
  }

  /**
   * Normaliza um overlay opcional.
   * @param {string} overlay
   * @param {string} fallback
   * @returns {string}
   */
  function normalizeOverlay(overlay, fallback) {
    const value = String(overlay || '').trim().toLowerCase();
    if (VALID_OVERLAYS.includes(value)) return value;
    return VALID_OVERLAYS.includes(fallback) ? fallback : 'none';
  }

  /**
   * Normaliza fator de escala evitando valores extremos ou distorcidos.
   * @param {number|string} value
   * @param {number} fallback
   * @returns {number}
   */
  function normalizeScale(value, fallback) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      return Number.isFinite(fallback) && fallback > 0 ? fallback : 1;
    }
    return Math.min(1.35, Math.max(0.85, numeric));
  }

  /**
   * Retorna a especificação canônica de um cenário pelo ID.
   * @param {string} sceneId
   * @returns {object|null}
   */
  function getSceneConfig(sceneId) {
    const key = String(sceneId || '').trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(SCENE_REGISTRY, key) ? SCENE_REGISTRY[key] : null;
  }

  /**
   * Lista os IDs registrados na arquitetura.
   * @returns {string[]}
   */
  function listSceneIds() {
    return Object.keys(SCENE_REGISTRY);
  }

  /**
   * Resume a contagem de assets únicos da matriz definitiva.
   * @returns {{ lightCount: number, darkCount: number, totalUnique: number }}
   */
  function getAssetSummary() {
    const lightSet = new Set();
    const darkSet = new Set();
    Object.values(SCENE_REGISTRY).forEach((entry) => {
      if (entry.assets.white) lightSet.add(entry.assets.white);
      if (entry.assets.black) darkSet.add(entry.assets.black);
    });
    const union = new Set([...lightSet, ...darkSet]);
    return {
      lightCount: lightSet.size,
      darkCount: darkSet.size,
      totalUnique: union.size
    };
  }

  /**
   * Resolve o asset completo e metadados de enquadramento para um cenário + tema.
   * Permite sobrescritas pontuais sem alterar o registro global.
   * @param {string} sceneId
   * @param {string} theme
   * @param {object} [overrides]
   * @returns {object|null}
   */
  function resolveSceneAsset(sceneId, theme, overrides) {
    const config = getSceneConfig(sceneId);
    if (!config) return null;

    const selectedTheme = normalizeTheme(theme);
    const opts = overrides && typeof overrides === 'object' ? overrides : {};
    const customSrc = selectedTheme === 'white' ? opts.srcLight : opts.srcDark;
    const rawSrc = (typeof customSrc === 'string' && customSrc.trim()) || opts.src || config.assets[selectedTheme];
    const cacheVersion = opts.cacheVersion || CACHE_VERSION;
    const srcWithVersion = rawSrc && !rawSrc.includes('?') && cacheVersion ? `${rawSrc}?v=${cacheVersion}` : rawSrc;

    return {
      sceneId: config.id,
      kind: opts.kind || config.kind,
      theme: selectedTheme,
      atmosphere: selectedTheme === 'white' ? 'luz' : 'sombra',
      priority: config.priority,
      src: srcWithVersion,
      rawSrc,
      cssUrl: `url('${srcWithVersion}')`,
      aspectRatio: opts.aspectRatio || config.aspectRatio,
      width: config.width,
      height: config.height,
      focalPoint: opts.focalPoint || config.focalPoint,
      focalPointMobile: opts.focalPointMobile || config.focalPointMobile || config.focalPoint,
      scale: normalizeScale(opts.scale, config.scale),
      overlay: normalizeOverlay(opts.overlay, config.overlay),
      loading: opts.loading || config.loading || 'lazy',
      fetchPriority: opts.fetchPriority || config.fetchPriority || 'auto',
      decoding: 'async',
      cleanArea: config.cleanArea,
      cacheVersion
    };
  }

  /**
   * Gera o mapa de custom properties CSS para aplicar enquadramento/escala por instância.
   * @param {string} sceneId
   * @param {string} theme
   * @param {object} [overrides]
   * @returns {Record<string, string>|null}
   */
  function buildResponsiveStyleVars(sceneId, theme, overrides) {
    const resolved = resolveSceneAsset(sceneId, theme, overrides);
    if (!resolved) return null;
    return {
      '--yy-scene-image': resolved.cssUrl,
      '--yy-scene-aspect': resolved.aspectRatio,
      '--yy-scene-position': resolved.focalPoint,
      '--yy-scene-position-mobile': resolved.focalPointMobile,
      '--yy-scene-scale': String(resolved.scale)
    };
  }

  /**
   * Detecta o tema ativo no DOM de forma segura.
   * @returns {'white' | 'black'}
   */
  function getActiveTheme() {
    if (typeof document === 'undefined') return 'black';
    const docTheme = document.documentElement?.dataset?.theme || document.body?.dataset?.theme;
    return normalizeTheme(docTheme);
  }

  /**
   * Aplica a estrutura reutilizável de cenário/hero a um elemento DOM.
   * - Cria/reutiliza <img class="yy-scene-media"> com lazy/async/dimensões.
   * - Em caso de erro de carregamento, ativa data-yy-state="fallback" (sem ícone quebrado).
   * - Permite configurar focalPoint, focalPointMobile, scale e overlay via data-* ou overrides.
   * @param {Element} el
   * @param {string} [sceneId]
   * @param {string} [theme]
   * @param {object} [overrides]
   * @returns {object|null}
   */
  function applySceneToElement(el, sceneId, theme, overrides) {
    if (!el || typeof el.setAttribute !== 'function') return null;

    const ds = el.dataset || {};
    const targetId = sceneId || ds.yyScene;
    const mergedOverrides = Object.assign(
      {
        focalPoint: ds.yyFocal,
        focalPointMobile: ds.yyFocalMobile,
        scale: ds.yyScale,
        overlay: ds.yyOverlay,
        loading: ds.yyLoading,
        fetchPriority: ds.yyFetchPriority
      },
      overrides || {}
    );

    const resolved = resolveSceneAsset(targetId, theme || getActiveTheme(), mergedOverrides);
    if (!resolved) return null;

    el.setAttribute('data-yy-scene', resolved.sceneId);
    el.setAttribute('data-yy-kind', resolved.kind);
    el.setAttribute('data-yy-theme', resolved.theme);
    el.setAttribute('data-yy-overlay', resolved.overlay);

    const styleVars = buildResponsiveStyleVars(resolved.sceneId, resolved.theme, mergedOverrides);
    if (styleVars && el.style && typeof el.style.setProperty === 'function') {
      Object.entries(styleVars).forEach(([prop, value]) => {
        el.style.setProperty(prop, value);
      });
    }

    if (typeof document === 'undefined' || typeof el.querySelector !== 'function') {
      return resolved;
    }

    const targetImgSelector = ds.yyTargetImg || (overrides && overrides.targetImgSelector);
    let img = targetImgSelector ? el.querySelector(targetImgSelector) : el.querySelector(':scope > .yy-scene-media');
    if (!img) {
      img = document.createElement('img');
      img.className = 'yy-scene-media';
      img.setAttribute('alt', '');
      img.setAttribute('aria-hidden', 'true');
      img.setAttribute('decoding', 'async');
      img.setAttribute('draggable', 'false');
      el.insertBefore(img, el.firstChild || null);
    }

    img.setAttribute('loading', resolved.loading);
    img.setAttribute('fetchpriority', resolved.fetchPriority);
    img.setAttribute('width', String(resolved.width));
    img.setAttribute('height', String(resolved.height));

    const currentSrc = img.getAttribute('src');
    if (currentSrc !== resolved.src) {
      el.setAttribute('data-yy-state', 'loading');
      img.onload = function() {
        if (img.getAttribute('src') === resolved.src) {
          el.setAttribute('data-yy-state', 'loaded');
        }
      };
      img.onerror = function() {
        if (img.getAttribute('src') === resolved.src) {
          el.setAttribute('data-yy-state', 'fallback');
        }
      };
      img.setAttribute('src', resolved.src);
      if (img.complete) {
        el.setAttribute('data-yy-state', img.naturalWidth > 0 ? 'loaded' : 'fallback');
      }
    }

    return resolved;
  }

  /**
   * Sincroniza todos os elementos opt-in [data-yy-scene] da página com o tema ativo.
   * @param {string} [theme]
   * @returns {number} quantidade de elementos sincronizados
   */
  function syncAllScenes(theme) {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return 0;
    const selected = normalizeTheme(theme || getActiveTheme());
    const nodes = document.querySelectorAll('[data-yy-scene]');
    nodes.forEach((node) => applySceneToElement(node, node.dataset.yyScene, selected));
    return nodes.length;
  }

  function initAutoSync() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.__yySceneSyncBound) return;
    window.__yySceneSyncBound = true;

    window.addEventListener('healthyTrend:themeChange', (event) => {
      const nextTheme = event?.detail?.theme || getActiveTheme();
      syncAllScenes(nextTheme);
    });

    function attachObserver() {
      if (window.__yySceneObserver || typeof MutationObserver !== 'function' || !document.body) return;
      const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (!node || node.nodeType !== 1) continue;
            if (node.hasAttribute?.('data-yy-scene')) {
              applySceneToElement(node, node.dataset.yyScene, getActiveTheme());
            } else if (typeof node.querySelectorAll === 'function') {
              node.querySelectorAll('[data-yy-scene]').forEach((child) => {
                applySceneToElement(child, child.dataset.yyScene, getActiveTheme());
              });
            }
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
      window.__yySceneObserver = observer;
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        syncAllScenes(getActiveTheme());
        attachObserver();
      }, { once: true });
    } else {
      syncAllScenes(getActiveTheme());
      attachObserver();
    }
  }

  const YinYangSceneModel = {
    CACHE_VERSION,
    SCENE_REGISTRY,
    VALID_OVERLAYS,
    normalizeTheme,
    normalizeOverlay,
    normalizeScale,
    getSceneConfig,
    listSceneIds,
    getAssetSummary,
    resolveSceneAsset,
    buildResponsiveStyleVars,
    applySceneToElement,
    syncAllScenes
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = YinYangSceneModel;
  }
  if (root) {
    root.YinYangSceneModel = YinYangSceneModel;
    initAutoSync();
  }
})(typeof window !== 'undefined' ? window : globalThis);
