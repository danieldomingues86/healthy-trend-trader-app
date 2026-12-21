(function () {
  'use strict';

  var HERO_ASSETS = {
    white: 'assets/profile/hero-white.jpg?v=20261220-framing-1',
    black: 'assets/profile/hero-black.jpg?v=20261220-framing-1'
  };

  function getActiveTheme() {
    var htmlTheme = document.documentElement && document.documentElement.getAttribute('data-theme');
    var bodyTheme = document.body && document.body.getAttribute('data-theme');
    var raw = String(bodyTheme || htmlTheme || 'white').toLowerCase();
    return raw === 'black' ? 'black' : 'white';
  }

  function escapeAttr(value) {
    if (typeof window.safe === 'function') return window.safe(value);
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function t(pt, en) {
    if (typeof window.profileText === 'function') return window.profileText(pt, en);
    return window.appLanguage === 'en-US' ? en : pt;
  }

  function getState() {
    if (typeof profileState !== 'undefined' && profileState) return profileState;
    return {
      name: '',
      email: '',
      language: window.appLanguage || 'pt-BR',
      timezone: 'America/Sao_Paulo',
      currency: 'BRL'
    };
  }

  function iconChevron() {
    return (
      '<svg class="mp-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polyline points="6 9 12 15 18 9"></polyline>' +
      '</svg>'
    );
  }

  function iconUser() {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="8" r="4"></circle>' +
      '<path d="M4.5 20a7.5 7.5 0 0 1 15 0"></path>' +
      '</svg>'
    );
  }

  function iconShieldCheck() {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>' +
      '<polyline points="9 12 11 14 15 10"></polyline>' +
      '</svg>'
    );
  }

  function iconSave() {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 3v12"></path>' +
      '<polyline points="7 10 12 15 17 10"></polyline>' +
      '<path d="M5 21h14"></path>' +
      '</svg>'
    );
  }

  function iconMail() {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="5" width="18" height="14" rx="2"></rect>' +
      '<polyline points="3 7 12 13 21 7"></polyline>' +
      '</svg>'
    );
  }

  function iconLock() {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="5" y="11" width="14" height="10" rx="2"></rect>' +
      '<path d="M8 11V7a4 4 0 0 1 8 0v4"></path>' +
      '</svg>'
    );
  }

  function syncHeroImage() {
    var img = document.getElementById('mpHeroArt');
    if (!img) return;
    var theme = getActiveTheme();
    var target = HERO_ASSETS[theme] || HERO_ASSETS.white;
    if (img.getAttribute('src') !== target) {
      img.setAttribute('src', target);
    }
    img.setAttribute('data-theme-art', theme);
  }

  function renderProfilePage() {
    var root = document.getElementById('profile');
    if (!root) return;

    var state = getState();
    var theme = getActiveTheme();
    var heroSrc = HERO_ASSETS[theme] || HERO_ASSETS.white;
    var isAuthenticated = Boolean(
      window.healthyTrendApi &&
      typeof window.healthyTrendApi.isAuthenticated === 'function' &&
      window.healthyTrendApi.isAuthenticated()
    );
    var privacyValue = isAuthenticated
      ? t('Sincronizado com sua conta', 'Synced with your account')
      : t('Dados locais nesta V1', 'Local data in this V1');

    root.innerHTML =
      '<div class="mp-shell">' +
        '<section class="mp-hero" aria-label="' + escapeAttr(t('Conta do Trader — Meus Dados', 'Trader Account — My Details')) + '">' +
          '<img id="mpHeroArt" class="mp-hero-art" src="' + heroSrc + '" data-theme-art="' + theme + '" alt="" aria-hidden="true" />' +
          '<div class="mp-hero-scrim" aria-hidden="true"></div>' +
          '<div class="mp-hero-left">' +
            '<div class="mp-hero-icon" aria-hidden="true">' + iconUser() + '</div>' +
            '<div class="mp-hero-heading">' +
              '<div class="mp-hero-eyebrow">' + t('Conta do Trader', 'Trader Account') + '</div>' +
              '<h1 class="mp-hero-title">' + t('Meus Dados.', 'My Details.') + '</h1>' +
              '<span class="mp-hero-stroke" aria-hidden="true"></span>' +
            '</div>' +
          '</div>' +
          '<div class="mp-hero-right">' +
            '<p>' + t(
              'Mantenha seus dados atualizados para uma experiência segura, completa e personalizada.',
              'Keep your details up to date for a secure, complete, and personalized experience.'
            ) + '</p>' +
          '</div>' +
        '</section>' +

        '<div class="mp-grid">' +
          '<section class="mp-card mp-main-card" aria-labelledby="mpMainTitle">' +
            '<div class="mp-card-eyebrow">' + t('Gerenciamento da conta', 'Account management') + '</div>' +
            '<h2 class="mp-card-title" id="mpMainTitle">' + t('Informações da sua conta.', 'Your account information.') + '</h2>' +
            '<p class="mp-card-desc">' + t(
              'Revise e mantenha seus dados sempre atualizados. Essas informações são usadas para sua identificação, segurança e comunicação na plataforma.',
              'Review and keep your information up to date. These details are used for your identification, security, and platform communication.'
            ) + '</p>' +

            '<form class="mp-form" onsubmit="saveProfile(event)">' +
              '<div class="mp-form-grid">' +
                '<div class="mp-field">' +
                  '<label for="profileName">' + t('Nome de exibição', 'Display name') + '<span class="mp-req">*</span></label>' +
                  '<input class="mp-control" id="profileName" name="profileName" required maxlength="70" placeholder="' + escapeAttr(t('Seu nome completo', 'Your full name')) + '" value="' + escapeAttr(state.name) + '" />' +
                '</div>' +
                '<div class="mp-field">' +
                  '<label for="profileEmail">E-mail<span class="mp-req">*</span></label>' +
                  '<input class="mp-control" id="profileEmail" name="profileEmail" type="email" required maxlength="120" placeholder="' + escapeAttr(t('seuemail@exemplo.com', 'youremail@example.com')) + '" value="' + escapeAttr(state.email) + '" />' +
                '</div>' +
                '<div class="mp-field">' +
                  '<label for="profileLanguage">' + t('Idioma', 'Language') + '<span class="mp-req">*</span></label>' +
                  '<div class="mp-select-wrap">' +
                    '<select class="mp-control" id="profileLanguage" name="profileLanguage">' +
                      '<option value="pt-BR">Português</option>' +
                      '<option value="en-US">English</option>' +
                    '</select>' +
                    iconChevron() +
                  '</div>' +
                '</div>' +
                '<div class="mp-field">' +
                  '<label for="profileTimezone">' + t('Fuso horário', 'Time zone') + '<span class="mp-req">*</span></label>' +
                  '<div class="mp-select-wrap">' +
                    '<select class="mp-control" id="profileTimezone" name="profileTimezone">' +
                      '<option value="America/Sao_Paulo">Brasília · UTC−3</option>' +
                      '<option value="America/New_York">New York · UTC−5</option>' +
                      '<option value="Europe/London">London · UTC+0</option>' +
                    '</select>' +
                    iconChevron() +
                  '</div>' +
                '</div>' +
                '<div class="mp-field">' +
                  '<label for="profileCurrency">' + t('Conta principal', 'Primary account') + '<span class="mp-req">*</span></label>' +
                  '<div class="mp-select-wrap">' +
                    '<select class="mp-control" id="profileCurrency" name="profileCurrency">' +
                      '<option value="BRL">BRL · Real brasileiro</option>' +
                      '<option value="USD">USD · US Dollar</option>' +
                    '</select>' +
                    iconChevron() +
                  '</div>' +
                '</div>' +
                '<div class="mp-field">' +
                  '<label for="profilePrivacy">' + t('Privacidade', 'Privacy') + '</label>' +
                  '<input class="mp-control" id="profilePrivacy" type="text" value="' + escapeAttr(privacyValue) + '" disabled />' +
                '</div>' +
              '</div>' +

              '<div class="mp-form-footer">' +
                '<div class="mp-privacy-note">' +
                  iconShieldCheck() +
                  '<span>' + t(
                    'Seus dados estão seguros e são tratados com total confidencialidade, de acordo com nossa Política de Privacidade.',
                    'Your data is secure and handled with full confidentiality, in accordance with our Privacy Policy.'
                  ) + '</span>' +
                '</div>' +
                '<button class="mp-save-btn" type="submit">' +
                  iconSave() +
                  '<span>' + t('Salvar alterações', 'Save changes') + '</span>' +
                '</button>' +
              '</div>' +
            '</form>' +
          '</section>' +

          '<aside class="mp-card mp-side-card" aria-labelledby="mpSideTitle">' +
            '<div class="mp-card-eyebrow">' + t('Segurança e acesso', 'Security and access') + '</div>' +
            '<h2 class="mp-card-title" id="mpSideTitle">' + t('Sua conta, no seu ritmo.', 'Your account, at your pace.') + '</h2>' +
            '<p class="mp-card-desc">' + t(
              'Gerencie os dados que garantem seu acesso à plataforma, como e-mail, senha e segurança da conta.',
              'Manage the details that protect your platform access, such as email, password, and account security.'
            ) + '</p>' +

            '<div class="mp-side-list">' +
              '<button type="button" class="mp-side-item" id="mpFocusEmail">' +
                '<div class="mp-side-item-copy">' +
                  '<span class="mp-side-item-title">' + t('E-mail', 'Email') + '<span class="mp-req">*</span></span>' +
                  '<span class="mp-side-item-desc">' + t('Atualize o e-mail principal da sua conta.', 'Update your primary account email.') + '</span>' +
                '</div>' +
                '<span class="mp-side-item-icon" aria-hidden="true">' + iconMail() + '</span>' +
              '</button>' +
              '<div class="mp-side-item">' +
                '<div class="mp-side-item-copy">' +
                  '<span class="mp-side-item-title">' + t('Nova senha', 'New password') + '<span class="mp-req">*</span></span>' +
                  '<span class="mp-side-item-desc">' + t('Defina uma nova senha, caso deseje reforçar sua segurança.', 'Set a new password whenever you want to strengthen your security.') + '</span>' +
                '</div>' +
                '<span class="mp-side-item-icon" aria-hidden="true">' + iconLock() + '</span>' +
              '</div>' +
              '<div class="mp-side-item">' +
                '<div class="mp-side-item-copy">' +
                  '<span class="mp-side-item-title">' + t('Segurança', 'Security') + '</span>' +
                  '<span class="mp-side-item-desc">' + t('Ative recursos extras de proteção para sua conta.', 'Enable extra protection features for your account.') + '</span>' +
                '</div>' +
                '<span class="mp-side-item-icon" aria-hidden="true">' + iconShieldCheck() + '</span>' +
              '</div>' +
            '</div>' +
          '</aside>' +
        '</div>' +
      '</div>';

    var languageEl = root.querySelector('#profileLanguage');
    var timezoneEl = root.querySelector('#profileTimezone');
    var currencyEl = root.querySelector('#profileCurrency');
    if (languageEl) languageEl.value = window.appLanguage || state.language || 'pt-BR';
    if (timezoneEl) timezoneEl.value = state.timezone || 'America/Sao_Paulo';
    if (currencyEl) currencyEl.value = state.currency || 'BRL';

    var focusEmailBtn = root.querySelector('#mpFocusEmail');
    if (focusEmailBtn) {
      focusEmailBtn.addEventListener('click', function () {
        var emailInput = root.querySelector('#profileEmail');
        if (emailInput) {
          emailInput.focus();
          if (typeof emailInput.select === 'function') emailInput.select();
        }
      });
    }
  }

  window.renderProfilePage = renderProfilePage;
  window.renderProfile = renderProfilePage;
  window.syncProfileHeroTheme = syncHeroImage;

  document.addEventListener('healthyTrend:themeChange', syncHeroImage);

  if (typeof MutationObserver !== 'undefined') {
    var observer = new MutationObserver(syncHeroImage);
    if (document.documentElement) {
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (document.body) {
      observer.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
    } else {
      document.addEventListener('DOMContentLoaded', function () {
        if (document.body) {
          observer.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
        }
        syncHeroImage();
      });
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      HERO_ASSETS: HERO_ASSETS,
      renderProfilePage: renderProfilePage,
      syncHeroImage: syncHeroImage
    };
  }
})();
