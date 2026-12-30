(() => {
  const api = () => window.healthyTrendApi;
  const model = () => window.HabitsTrackerModel;
  const masterModel = () => window.HabitsMasterPathModel;
  const isEn = () => window.appLanguage === 'en-US';
  const copy = (pt, en) => (isEn() ? en : pt);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

  let remoteMode = false;
  let isLoading = false;
  let loadError = null;
  let activePopover = null;
  let activePopoverAnchor = null;

  const CATEGORY_SVGS = {
    health: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    exercise: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    sleep: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    study: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    mind: '<path d="M12 2a7 7 0 0 0-7 7c0 2.38 1.19 4.47 3 5.74V17a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-2.26c1.81-1.27 3-3.36 3-5.74a7 7 0 0 0-7-7Z"/><path d="M9 22h6"/>',
    finance: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
    relationships: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    personal_dev: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/>',
    fun: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
    process: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    other: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/>'
  };

  function categorySvg(key) {
    const body = CATEGORY_SVGS[key] || CATEGORY_SVGS.other;
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function categoryLabel(key) {
    const m = model();
    const cat = m?.CATEGORIES?.[key] || m?.CATEGORIES?.other || { pt: 'Outros', en: 'Other' };
    return copy(cat.pt, cat.en);
  }

  function formatDateBR(dateKey) {
    if (!dateKey) return '—';
    const [y, m, d] = String(dateKey).slice(0, 10).split('-');
    return isEn() ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
  }

  function monthHeading() {
    const label = new Intl.DateTimeFormat(isEn() ? 'en-US' : 'pt-BR', {
      month: 'long',
      year: 'numeric'
    }).format(habitViewMonth);
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  function todayKeyNow() {
    return model() ? model().localDateKey(new Date()) : new Date().toISOString().slice(0, 10);
  }

  function normalizeHabitFromRemote(item) {
    const m = model();
    if (!m) {
      return {
        id: String(item.id),
        name: item.name,
        category: item.category || 'other',
        startDate: String(item.start_date || item.created_at || todayKeyNow()).slice(0, 10),
        archivedAt: item.archived_at ? String(item.archived_at).slice(0, 10) : null,
        frequencyType: item.frequency_type || 'daily',
        frequencyDays: item.frequency_days || null,
        frequencyHistory: item.frequency_history || []
      };
    }
    return m.normalizeHabit(item);
  }

  function normalizeCurrentHabits() {
    if (!habitState || !Array.isArray(habitState.habits)) return;
    habitState.habits = habitState.habits.map(normalizeHabitFromRemote).filter(Boolean);
    if (!habitState.records || typeof habitState.records !== 'object') habitState.records = {};
    if (!habitState.ignoredDays || typeof habitState.ignoredDays !== 'object') habitState.ignoredDays = {};
  }

  function applyRemote(remote) {
    habitState = {
      habits: (remote.habits || []).map(normalizeHabitFromRemote).filter(Boolean),
      records: Object.fromEntries(
        (remote.checkins || []).map(item => [`${String(item.checkin_date).slice(0, 10)}:${item.habit_id}`, item.status])
      ),
      ignoredDays: Object.fromEntries(
        (remote.ignoredDays || []).map(item => [String(item.ignored_date).slice(0, 10), true])
      )
    };
    loadError = null;
    isLoading = false;
    renderHabitTracker();
  }

  async function hydrate() {
    if (!api()?.isAuthenticated?.()) {
      remoteMode = false;
      isLoading = false;
      normalizeCurrentHabits();
      renderHabitTracker();
      return;
    }
    remoteMode = true;
    isLoading = true;
    loadError = null;
    saveHabitState = () => {};
    renderHabitTracker();
    try {
      let remote = await api().request('/api/habits');
      if (!(remote.habits || []).length) {
        remote = await api().request('/api/habits/migrate', {
          method: 'POST',
          body: JSON.stringify({ state: habitState })
        });
      }
      applyRemote(remote);
    } catch (error) {
      remoteMode = false;
      isLoading = false;
      loadError = error?.message || copy('Não foi possível carregar os hábitos.', 'Could not load habits.');
      renderHabitTracker();
      if (typeof showToast === 'function') showToast(loadError);
    }
  }

  function persistLocalIfOffline() {
    if (!remoteMode && typeof saveHabitState === 'function') {
      saveHabitState();
    }
  }

  function countHabitRecords(id) {
    const suffix = `:${String(id)}`;
    return Object.keys(habitState.records || {}).filter(key => key.endsWith(suffix)).length;
  }

  function statusGlyph(state) {
    if (state === 'done') {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    }
    if (state === 'skipped') {
      return '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="12" x2="18" y2="12"/></svg>';
    }
    if (state === 'ignored') {
      return '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><line x1="6.4" y1="17.6" x2="17.6" y2="6.4"/></svg>';
    }
    return '';
  }

  function statusLabel(state) {
    if (state === 'done') return copy('Concluído', 'Completed');
    if (state === 'skipped') return copy('Não realizado', 'Not completed');
    if (state === 'ignored') return copy('Dia ignorado', 'Ignored day');
    if (state === 'future') return copy('Data futura', 'Future date');
    if (state === 'unavailable') return copy('Não programado', 'Not scheduled');
    return copy('Sem registro', 'No record');
  }

  function closeCellPopover() {
    if (activePopover) {
      if (activePopover._onOutside) document.removeEventListener('pointerdown', activePopover._onOutside, true);
      if (activePopover._onKeyDown) document.removeEventListener('keydown', activePopover._onKeyDown);
      if (activePopover._onScroll) window.removeEventListener('scroll', activePopover._onScroll, true);
      activePopover.remove();
      activePopover = null;
    }
    if (activePopoverAnchor) {
      activePopoverAnchor.setAttribute('aria-expanded', 'false');
      activePopoverAnchor = null;
    }
  }

  async function setHabitDayStatus(id, dateKey, nextStatus) {
    const targetId = String(id);
    const key = `${dateKey}:${targetId}`;
    const previous = habitState.records[key] || '';
    const cleaned = ['done', 'skipped', 'ignored'].includes(nextStatus) ? nextStatus : '';
    if (cleaned === previous) return;

    if (cleaned) habitState.records[key] = cleaned;
    else delete habitState.records[key];
    renderHabitTracker();

    if (!api()?.isAuthenticated?.()) {
      persistLocalIfOffline();
      if (typeof showToast === 'function') {
        showToast(copy(`Registro atualizado: ${statusLabel(cleaned || 'unrecorded')}.`, `Record updated: ${statusLabel(cleaned || 'unrecorded')}.`));
      }
      return;
    }

    try {
      const habit = habitState.habits.find(item => String(item.id) === targetId);
      await api().request(`/api/habits/${encodeURIComponent(targetId)}/checkins`, {
        method: 'PUT',
        body: JSON.stringify({
          date: dateKey,
          status: cleaned,
          name: habit?.name,
          category: habit?.category
        })
      });
      if (typeof showToast === 'function') {
        showToast(copy(`Salvo: ${statusLabel(cleaned || 'unrecorded')}.`, `Saved: ${statusLabel(cleaned || 'unrecorded')}.`));
      }
    } catch (error) {
      if (previous) habitState.records[key] = previous;
      else delete habitState.records[key];
      renderHabitTracker();
      if (typeof showToast === 'function') {
        showToast(copy(`Não foi possível salvar o registro: ${error.message}`, `Could not save record: ${error.message}`));
      }
    }
  }

  function openCellPopover(anchorEl, habit, cellEval) {
    if (activePopover && activePopoverAnchor === anchorEl) {
      closeCellPopover();
      return;
    }
    closeCellPopover();

    const pop = document.createElement('div');
    pop.id = 'habitCellPopover';
    pop.className = 'habit-cell-popover';
    pop.setAttribute('role', 'menu');
    pop.setAttribute('aria-label', `${habit.name} · ${formatDateBR(cellEval.dateKey)}`);

    const currentStatus = cellEval.isGlobalIgnored ? 'ignored' : cellEval.rawStatus;
    const options = [
      { value: 'done', label: copy('Concluído', 'Completed'), cls: 'is-done' },
      { value: 'skipped', label: copy('Não realizado', 'Not completed'), cls: 'is-skipped' },
      { value: '', label: copy('Sem registro', 'No record'), cls: 'is-empty' },
      { value: 'ignored', label: copy('Dia ignorado', 'Ignored day'), cls: 'is-ignored' }
    ];

    pop.innerHTML = `
      <div class="habit-popover-head">
        <strong>${esc(habit.name)}</strong>
        <span>${esc(formatDateBR(cellEval.dateKey))}</span>
      </div>
      ${cellEval.isGlobalIgnored ? `<div class="habit-popover-note">${copy('Este dia está ignorado para todos os hábitos. Clique no número do dia para liberar.', 'This day is ignored for all habits. Click the day number to restore.')}</div>` : ''}
      ${cellEval.isFuture ? `<div class="habit-popover-note">${copy('Data futura — não contabilizada na consistência.', 'Future date — not counted in consistency.')}</div>` : ''}
      <div class="habit-popover-list">
        ${options.map(opt => {
          const isCurrent = !cellEval.isGlobalIgnored && currentStatus === opt.value;
          const disabledAttr = cellEval.isGlobalIgnored ? 'disabled' : '';
          return `
            <button type="button" role="menuitemradio" aria-checked="${isCurrent}" class="habit-popover-item ${opt.cls} ${isCurrent ? 'is-active' : ''}" data-status="${opt.value}" ${disabledAttr}>
              <span class="habit-popover-swatch">${opt.value ? statusGlyph(opt.value) : '<span class="habit-popover-dot"></span>'}</span>
              <span class="habit-popover-label">${esc(opt.label)}</span>
              ${isCurrent ? `<span class="habit-popover-check" aria-hidden="true">${copy('Atual', 'Current')}</span>` : ''}
            </button>
          `;
        }).join('')}
      </div>
    `;

    document.body.appendChild(pop);
    const rect = anchorEl.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    const margin = 8;
    let left = rect.left + rect.width / 2 - popRect.width / 2;
    left = Math.max(margin, Math.min(window.innerWidth - popRect.width - margin, left));
    let top = rect.bottom + 6;
    if (top + popRect.height > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - popRect.height - 6);
    }
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;

    pop.querySelectorAll('[data-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-status') || '';
        closeCellPopover();
        setHabitDayStatus(habit.id, cellEval.dateKey, next);
      });
    });

    const onOutside = event => {
      if (!pop.contains(event.target) && !anchorEl.contains(event.target)) {
        closeCellPopover();
      }
    };
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeCellPopover();
        anchorEl.focus();
      }
    };
    const onScroll = () => closeCellPopover();

    pop._onOutside = onOutside;
    pop._onKeyDown = onKeyDown;
    pop._onScroll = onScroll;
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);

    anchorEl.setAttribute('aria-expanded', 'true');
    activePopover = pop;
    activePopoverAnchor = anchorEl;
  }

  function closeHabitConfirmModal() {
    const existing = document.getElementById('habitConfirmModalBackdrop');
    if (existing) {
      if (existing._onKeyDown) document.removeEventListener('keydown', existing._onKeyDown);
      existing.remove();
    }
  }

  function openHabitConfirmModal(habit, onConfirm) {
    closeHabitConfirmModal();
    const recordCount = countHabitRecords(habit.id);
    const catLabel = categoryLabel(habit.category);
    const recordLabel = recordCount === 0
      ? copy('Nenhum registro vinculado', 'No linked records')
      : recordCount === 1
        ? copy('1 registro será removido', '1 record will be removed')
        : copy(`${recordCount} registros serão removidos`, `${recordCount} records will be removed`);

    const backdrop = document.createElement('div');
    backdrop.id = 'habitConfirmModalBackdrop';
    backdrop.className = 'habit-confirm-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'habitConfirmTitle');

    backdrop.innerHTML = `
      <div class="habit-confirm-dialog">
        <div class="habit-confirm-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            <path d="M10 11v6"></path>
            <path d="M14 11v6"></path>
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
          </svg>
        </div>
        <div class="habit-confirm-eyebrow">${copy('Gerenciar hábitos', 'Manage habits')}</div>
        <h3 id="habitConfirmTitle" class="habit-confirm-title">${copy('Excluir hábito definitivamente', 'Delete habit permanently')}</h3>
        <p class="habit-confirm-desc">
          ${copy(
            `Tem certeza que deseja excluir o hábito <strong>“${esc(habit.name)}”</strong>? Todos os registros vinculados a ele serão perdidos. Se preferir preservar o histórico, use <strong>Arquivar</strong>.`,
            `Are you sure you want to delete <strong>“${esc(habit.name)}”</strong>? All linked records will be lost. To keep history, choose <strong>Archive</strong> instead.`
          )}
        </p>
        <div class="habit-confirm-meta">
          ${catLabel ? `<span class="habit-confirm-pill">${esc(catLabel)}</span>` : ''}
          <span class="habit-confirm-pill is-warn">${esc(recordLabel)}</span>
        </div>
        <div class="habit-confirm-error" data-habit-modal-error hidden></div>
        <div class="habit-confirm-actions">
          <button type="button" class="habit-confirm-btn is-cancel" data-habit-modal-cancel>
            ${copy('Cancelar', 'Cancel')}
          </button>
          <button type="button" class="habit-confirm-btn is-danger" data-habit-modal-confirm>
            ${copy('Excluir definitivamente', 'Delete permanently')}
          </button>
        </div>
      </div>
    `;

    let busy = false;
    const cancelBtn = backdrop.querySelector('[data-habit-modal-cancel]');
    const confirmBtn = backdrop.querySelector('[data-habit-modal-confirm]');
    const errorEl = backdrop.querySelector('[data-habit-modal-error]');

    const safeClose = () => { if (!busy) closeHabitConfirmModal(); };
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        safeClose();
      }
    };
    backdrop._onKeyDown = onKeyDown;
    document.addEventListener('keydown', onKeyDown);
    backdrop.addEventListener('click', event => { if (event.target === backdrop) safeClose(); });
    cancelBtn.addEventListener('click', safeClose);
    confirmBtn.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      errorEl.hidden = true;
      errorEl.textContent = '';
      cancelBtn.disabled = true;
      confirmBtn.disabled = true;
      confirmBtn.textContent = copy('Excluindo…', 'Deleting…');
      try {
        await onConfirm();
        busy = false;
        closeHabitConfirmModal();
      } catch (error) {
        busy = false;
        cancelBtn.disabled = false;
        confirmBtn.disabled = false;
        confirmBtn.textContent = copy('Tentar novamente', 'Try again');
        const msg = error?.message || copy('Não foi possível excluir o hábito.', 'Could not delete the habit.');
        errorEl.textContent = msg;
        errorEl.hidden = false;
        if (typeof showToast === 'function') showToast(msg);
      }
    });

    document.body.appendChild(backdrop);
    window.setTimeout(() => cancelBtn.focus(), 20);
  }

  function closeHabitFormModal() {
    const existing = document.getElementById('habitFormModalBackdrop');
    if (existing) {
      if (existing._onKeyDown) document.removeEventListener('keydown', existing._onKeyDown);
      existing.remove();
    }
  }

  function buildCategoryOptions(selectedKey) {
    const m = model();
    const primary = m ? [...m.PRIMARY_CATEGORIES] : ['health', 'mind', 'finance', 'relationships', 'personal_dev', 'other'];
    const keys = [...primary];
    if (selectedKey && !keys.includes(selectedKey) && m?.CATEGORIES?.[selectedKey]) {
      keys.push(selectedKey);
    }
    return keys.map(key => {
      const selected = key === selectedKey ? 'selected' : '';
      return `<option value="${esc(key)}" ${selected}>${esc(categoryLabel(key))}</option>`;
    }).join('');
  }

  function openHabitFormModal(existingHabit = null) {
    closeCellPopover();
    closeHabitFormModal();

    const m = model();
    const isEdit = Boolean(existingHabit);
    const habit = isEdit ? normalizeHabitFromRemote(existingHabit) : null;
    const todayKey = todayKeyNow();
    const initialCategory = isEdit ? habit.category : 'health';
    const initialFreqType = isEdit ? habit.frequencyType : 'daily';
    const initialDays = isEdit && Array.isArray(habit.frequencyDays) ? [...habit.frequencyDays] : [1, 2, 3, 4, 5];
    const weekdayLabels = isEn()
      ? (m?.WEEKDAY_LABELS_EN || ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
      : (m?.WEEKDAY_LABELS_PT || ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']);

    const history = isEdit && m
      ? m.getHabitHistorySummary(habit, habitState.records, habitState.ignoredDays, todayKey)
      : null;

    const backdrop = document.createElement('div');
    backdrop.id = 'habitFormModalBackdrop';
    backdrop.className = 'habit-confirm-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'habitFormModalTitle');

    backdrop.innerHTML = `
      <div class="habit-confirm-dialog habit-form-dialog">
        <div class="habit-modal-top">
          <div>
            <div class="habit-confirm-eyebrow">${isEdit ? copy('Editar hábito', 'Edit habit') : copy('Personalize sua rotina', 'Customize your routine')}</div>
            <h3 id="habitFormModalTitle" class="habit-confirm-title">${isEdit ? esc(habit.name) : copy('Adicionar hábito', 'Add habit')}</h3>
          </div>
          <button type="button" class="habit-modal-close" data-habit-form-close aria-label="${copy('Fechar', 'Close')}">×</button>
        </div>

        <form id="habitModalForm" class="habit-modal-form" novalidate>
          <label class="habit-field">
            <span>${copy('Nome do hábito', 'Habit name')}</span>
            <input id="habitModalName" type="text" maxlength="48" required value="${isEdit ? esc(habit.name) : ''}" placeholder="${copy('Ex.: Caminhar 20 minutos', 'Example: Walk 20 minutes')}" />
          </label>

          <label class="habit-field">
            <span>${copy('Categoria', 'Category')}</span>
            <select id="habitModalCategory">${buildCategoryOptions(initialCategory)}</select>
          </label>

          <div class="habit-field">
            <span>${copy('Frequência', 'Frequency')}</span>
            <div class="habit-freq-options" role="radiogroup" aria-label="${copy('Frequência do hábito', 'Habit frequency')}">
              <button type="button" class="habit-freq-btn ${initialFreqType === 'daily' ? 'is-active' : ''}" data-freq="daily">${copy('Todos os dias', 'Every day')}</button>
              <button type="button" class="habit-freq-btn ${initialFreqType === 'weekdays' ? 'is-active' : ''}" data-freq="weekdays">${copy('Seg a Sex', 'Mon–Fri')}</button>
              <button type="button" class="habit-freq-btn ${initialFreqType === 'custom_days' ? 'is-active' : ''}" data-freq="custom_days">${copy('Dias específicos', 'Specific days')}</button>
            </div>
          </div>

          <div class="habit-field" data-custom-days-wrap ${initialFreqType === 'custom_days' ? '' : 'hidden'}>
            <span>${copy('Dias da semana aplicáveis', 'Applicable weekdays')}</span>
            <div class="habit-weekday-pills">
              ${weekdayLabels.map((lbl, idx) => `
                <button type="button" class="habit-weekday-pill ${initialDays.includes(idx) ? 'is-active' : ''}" data-weekday="${idx}" aria-pressed="${initialDays.includes(idx)}">${esc(lbl)}</button>
              `).join('')}
            </div>
          </div>

          ${isEdit ? `<p class="habit-freq-note">${copy('Alterações de frequência valem a partir de hoje e preservam todo o histórico anterior.', 'Frequency changes apply from today onward and preserve prior history.')}</p>` : ''}

          ${isEdit && history ? `
            <div class="habit-history-box">
              <div class="habit-history-head">
                <strong>${copy('Histórico do hábito', 'Habit history')}</strong>
                <span class="habit-history-badge ${habit.archivedAt ? 'is-archived' : 'is-active'}">${habit.archivedAt ? copy(`Arquivado em ${formatDateBR(habit.archivedAt)}`, `Archived on ${formatDateBR(habit.archivedAt)}`) : copy(`Ativo desde ${formatDateBR(habit.startDate)}`, `Active since ${formatDateBR(habit.startDate)}`)}</span>
              </div>
              <div class="habit-history-stats">
                <div><b>${history.totalDone}</b><span>${copy('Concluídos', 'Completed')}</span></div>
                <div><b>${history.totalSkipped}</b><span>${copy('Não realizados', 'Missed')}</span></div>
                <div><b>${history.totalIgnored}</b><span>${copy('Ignorados', 'Ignored')}</span></div>
                <div><b>${history.consistencyPct !== null ? `${history.consistencyPct}%` : '—'}</b><span>${copy('Consistência', 'Consistency')}</span></div>
              </div>
              <small>${history.lastDoneDate ? copy(`Última conclusão: ${formatDateBR(history.lastDoneDate)}`, `Last completed: ${formatDateBR(history.lastDoneDate)}`) : copy('Nenhuma conclusão registrada ainda.', 'No completed check-in yet.')}</small>
            </div>
          ` : ''}

          <div class="habit-confirm-error" data-habit-form-error hidden></div>

          <div class="habit-modal-footer ${isEdit ? 'is-edit' : ''}">
            ${isEdit ? `
              <div class="habit-modal-lifecycle">
                <button type="button" class="habit-confirm-btn is-archive" data-habit-archive>
                  ${habit.archivedAt ? copy('Reativar', 'Reactivate') : copy('Arquivar', 'Archive')}
                </button>
                <button type="button" class="habit-link-danger" data-habit-delete>
                  ${copy('Excluir definitivamente', 'Delete permanently')}
                </button>
              </div>
            ` : ''}
            <div class="habit-modal-primary-actions">
              <button type="button" class="habit-confirm-btn is-cancel" data-habit-form-cancel>${copy('Cancelar', 'Cancel')}</button>
              <button type="submit" class="habit-confirm-btn is-primary" data-habit-form-submit>${isEdit ? copy('Salvar alterações', 'Save changes') : copy('Adicionar hábito', 'Add habit')}</button>
            </div>
          </div>
        </form>
      </div>
    `;

    let selectedFreq = initialFreqType;
    const selectedDays = new Set(initialDays);
    let busy = false;

    const form = backdrop.querySelector('#habitModalForm');
    const nameInput = backdrop.querySelector('#habitModalName');
    const categorySelect = backdrop.querySelector('#habitModalCategory');
    const customWrap = backdrop.querySelector('[data-custom-days-wrap]');
    const errorEl = backdrop.querySelector('[data-habit-form-error]');
    const submitBtn = backdrop.querySelector('[data-habit-form-submit]');
    const closeBtn = backdrop.querySelector('[data-habit-form-close]');
    const cancelBtn = backdrop.querySelector('[data-habit-form-cancel]');

    const showErr = msg => {
      errorEl.textContent = msg;
      errorEl.hidden = false;
    };

    const safeClose = () => { if (!busy) closeHabitFormModal(); };
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        safeClose();
      }
    };
    backdrop._onKeyDown = onKeyDown;
    document.addEventListener('keydown', onKeyDown);
    backdrop.addEventListener('click', event => { if (event.target === backdrop) safeClose(); });
    closeBtn.addEventListener('click', safeClose);
    cancelBtn.addEventListener('click', safeClose);

    backdrop.querySelectorAll('[data-freq]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedFreq = btn.getAttribute('data-freq');
        backdrop.querySelectorAll('[data-freq]').forEach(el => el.classList.toggle('is-active', el === btn));
        customWrap.hidden = selectedFreq !== 'custom_days';
      });
    });

    backdrop.querySelectorAll('[data-weekday]').forEach(btn => {
      btn.addEventListener('click', () => {
        const day = Number(btn.getAttribute('data-weekday'));
        if (selectedDays.has(day)) {
          if (selectedDays.size > 1) selectedDays.delete(day);
        } else {
          selectedDays.add(day);
        }
        const active = selectedDays.has(day);
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    });

    if (isEdit) {
      const archiveBtn = backdrop.querySelector('[data-habit-archive]');
      archiveBtn.addEventListener('click', async () => {
        if (busy) return;
        const willArchive = !habit.archivedAt;
        busy = true;
        errorEl.hidden = true;
        archiveBtn.disabled = true;
        try {
          if (api()?.isAuthenticated?.()) {
            const result = await api().request(`/api/habits/${encodeURIComponent(habit.id)}/archive`, {
              method: 'PUT',
              body: JSON.stringify({ archived: willArchive, date: todayKey })
            });
            const updated = normalizeHabitFromRemote(result.habit);
            const idx = habitState.habits.findIndex(item => String(item.id) === String(habit.id));
            if (idx >= 0) habitState.habits[idx] = updated;
          } else {
            const target = habitState.habits.find(item => String(item.id) === String(habit.id));
            if (target) target.archivedAt = willArchive ? todayKey : null;
            persistLocalIfOffline();
          }
          busy = false;
          closeHabitFormModal();
          renderHabitTracker();
          showToast?.(willArchive
            ? copy(`Hábito “${habit.name}” arquivado. Histórico preservado.`, `Habit “${habit.name}” archived. History preserved.`)
            : copy(`Hábito “${habit.name}” reativado.`, `Habit “${habit.name}” reactivated.`));
        } catch (error) {
          busy = false;
          archiveBtn.disabled = false;
          showErr(error?.message || copy('Não foi possível atualizar o arquivamento.', 'Could not update archive status.'));
        }
      });

      const deleteBtn = backdrop.querySelector('[data-habit-delete]');
      deleteBtn.addEventListener('click', () => {
        if (busy) return;
        closeHabitFormModal();
        removeHabit(habit.id);
      });
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      errorEl.hidden = true;
      const name = nameInput.value.trim();
      if (!name) {
        showErr(copy('Informe o nome do hábito.', 'Enter a habit name.'));
        nameInput.focus();
        return;
      }
      const freqDays = selectedFreq === 'daily'
        ? null
        : selectedFreq === 'weekdays'
          ? [1, 2, 3, 4, 5]
          : [...selectedDays].sort((a, b) => a - b);

      const payload = {
        id: isEdit ? habit.id : `habit-${Date.now()}`,
        name: name.slice(0, 48),
        category: categorySelect.value,
        frequencyType: selectedFreq,
        frequencyDays: freqDays,
        startDate: isEdit ? habit.startDate : todayKey,
        effectiveFrom: todayKey
      };

      busy = true;
      submitBtn.disabled = true;
      submitBtn.textContent = copy('Salvando…', 'Saving…');

      try {
        if (!api()?.isAuthenticated?.()) {
          if (isEdit) {
            const target = habitState.habits.find(item => String(item.id) === String(habit.id));
            if (target) {
              const prevFreq = `${target.frequencyType}:${JSON.stringify(target.frequencyDays)}`;
              const nextFreq = `${payload.frequencyType}:${JSON.stringify(payload.frequencyDays)}`;
              target.name = payload.name;
              target.category = payload.category;
              target.frequencyType = payload.frequencyType;
              target.frequencyDays = payload.frequencyDays;
              if (prevFreq !== nextFreq && m) {
                target.frequencyHistory = m.appendFrequencyHistory(target.frequencyHistory, todayKey, payload.frequencyType, payload.frequencyDays);
              }
            }
          } else {
            habitState.habits.push(normalizeHabitFromRemote({
              ...payload,
              frequencyHistory: [{ effectiveFrom: todayKey, frequencyType: payload.frequencyType, frequencyDays: payload.frequencyDays }]
            }));
          }
          persistLocalIfOffline();
        } else if (isEdit) {
          const result = await api().request(`/api/habits/${encodeURIComponent(habit.id)}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
          });
          const updated = normalizeHabitFromRemote(result.habit);
          const idx = habitState.habits.findIndex(item => String(item.id) === String(habit.id));
          if (idx >= 0) habitState.habits[idx] = updated;
        } else {
          const result = await api().request('/api/habits', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
          habitState.habits.push(normalizeHabitFromRemote(result.habit));
        }

        busy = false;
        closeHabitFormModal();
        renderHabitTracker();
        showToast?.(isEdit
          ? copy('Hábito atualizado.', 'Habit updated.')
          : copy('Hábito adicionado à sua rotina.', 'Habit added to your routine.'));
      } catch (error) {
        busy = false;
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? copy('Salvar alterações', 'Save changes') : copy('Adicionar hábito', 'Add habit');
        showErr(error?.message || copy('Não foi possível salvar o hábito.', 'Could not save habit.'));
      }
    });

    document.body.appendChild(backdrop);
    window.setTimeout(() => nameInput.focus(), 20);
  }

  function removeHabitFromLocalState(id) {
    const targetId = String(id);
    habitState.habits = habitState.habits.filter(item => String(item.id) !== targetId);
    Object.keys(habitState.records)
      .filter(key => key.endsWith(`:${targetId}`))
      .forEach(key => delete habitState.records[key]);
    persistLocalIfOffline();
    renderHabitTracker();
  }

  function renderMasterBannerHtml(todayKey) {
    const mm = masterModel();
    const progress = mm
      ? mm.computeMasterPathProgress(habitState.records, { todayKey })
      : {
          totalDone: 0,
          currentStage: { id: 'aprendiz', labelPt: 'Aprendiz', labelEn: 'Apprentice' },
          nextStage: { id: 'discipulo', labelPt: 'Discípulo', labelEn: 'Disciple', minDone: 50 },
          stageProgressPct: 0,
          remainingToNext: 50,
          stages: [
            { id: 'aprendiz', labelPt: 'Aprendiz', labelEn: 'Apprentice', status: 'current' },
            { id: 'discipulo', labelPt: 'Discípulo', labelEn: 'Disciple', status: 'upcoming' },
            { id: 'guerreiro', labelPt: 'Guerreiro', labelEn: 'Warrior', status: 'upcoming' },
            { id: 'especialista', labelPt: 'Especialista', labelEn: 'Specialist', status: 'upcoming' },
            { id: 'mestre', labelPt: 'Mestre', labelEn: 'Master', status: 'upcoming' }
          ]
        };

    const currentLabel = copy(progress.currentStage.labelPt, progress.currentStage.labelEn).toUpperCase();
    const stageNodes = progress.stages.map(stage => {
      const label = copy(stage.labelPt, stage.labelEn);
      const glyph = stage.status === 'completed' || stage.status === 'current' ? '✓' : '';
      return `<div class="habit-master-stage ${stage.status}" title="${esc(label)}"><span class="habit-master-node">${glyph}</span><span class="habit-master-stage-label">${esc(label)}</span></div>`;
    }).join('');

    const nextText = progress.nextStage
      ? copy(
          `Próximo: <strong>${esc(progress.nextStage.labelPt)}</strong> · faltam <strong>${progress.remainingToNext}</strong> ${progress.remainingToNext === 1 ? 'conclusão' : 'conclusões'} (${progress.stageProgressPct}%)`,
          `Next: <strong>${esc(progress.nextStage.labelEn)}</strong> · <strong>${progress.remainingToNext}</strong> left (${progress.stageProgressPct}%)`
        )
      : copy('Nível máximo alcançado — continue sustentando a maestria.', 'Maximum level reached — keep sustaining mastery.');

    const emblemSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 10c0-3.9 3.1-7 7-7s7 3.1 7 7v2.2c0 4.2-3.1 7.8-7 7.8s-7-3.6-7-7.8V10Z"/><path d="M5.5 10.5h13"/><circle cx="9.2" cy="12.2" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12.2" r="1" fill="currentColor" stroke="none"/><path d="M9 16.2c1.8.8 4.2.8 6 0"/></svg>`;

    return `
      <section class="habit-master-banner" aria-label="${copy('Caminho do Mestre', 'Master’s Path')}">
        <img class="habit-master-art" src="assets/habits-master-banner.jpg" alt="" loading="eager" />
        <div class="habit-master-intro">
          <div class="habit-master-eyebrow">${copy('SEU TREINAMENTO', 'YOUR TRAINING')}</div>
          <h1>${copy('Caminho do Mestre', 'Master’s Path')}</h1>
          <p class="habit-master-sub">${copy('Evolução baseada em conclusões reais.', 'Progress based on real completions.')}</p>
        </div>
        <div class="habit-master-spacer" aria-hidden="true"></div>
        <div class="habit-master-right">
          <div class="habit-master-lore">
            <div class="habit-master-emblem">${emblemSvg}</div>
            <div class="habit-master-lore-copy">
              <h2>${copy('CAMINHO DO MESTRE', 'MASTER’S PATH')}</h2>
              <p>${copy(
                'Disciplina diária cria consistência.<br>Consistência gera evolução.<br>Evolução te torna um mestre no trading.',
                'Daily discipline builds consistency.<br>Consistency creates evolution.<br>Evolution makes you a trading master.'
              )}</p>
            </div>
          </div>
          <div class="habit-master-levels">
            <div class="habit-master-level-label">${copy(`NÍVEL ATUAL: ${currentLabel}`, `CURRENT LEVEL: ${currentLabel}`)}</div>
            <div class="habit-master-track-wrap">
              <div class="habit-master-track-rail"></div>
              <div class="habit-master-stages">${stageNodes}</div>
            </div>
            <div class="habit-master-progress-bar" role="progressbar" aria-valuenow="${progress.stageProgressPct}" aria-valuemin="0" aria-valuemax="100" aria-label="${copy('Progresso para o próximo nível', 'Progress to next level')}">
              <span style="width:${progress.stageProgressPct}%"></span>
            </div>
            <p class="habit-master-caption">${nextText}</p>
          </div>
        </div>
      </section>
    `;
  }

  function renderLoadingSkeleton(root) {
    root.classList.add('habit-artistic-page');
    root.innerHTML = `
      <div class="habit-shell">
        ${renderMasterBannerHtml(todayKeyNow())}
        <section class="card habit-workspace habit-skeleton-wrap" aria-busy="true">
          <div class="habit-skeleton-line is-lg"></div>
          <div class="habit-skeleton-grid">
            ${Array.from({ length: 6 }, () => '<div class="habit-skeleton-row"></div>').join('')}
          </div>
        </section>
        <div class="habit-summary">
          <article class="card habit-summary-card"><div class="habit-skeleton-line"></div></article>
          <article class="card habit-summary-card"><div class="habit-skeleton-line"></div></article>
          <article class="card habit-summary-card"><div class="habit-skeleton-line"></div></article>
        </div>
      </div>
    `;
  }

  function renderNewHabitTracker() {
    const root = document.getElementById('habits');
    if (!root) return;
    closeCellPopover();
    root.classList.add('habit-artistic-page');

    if (isLoading) {
      renderLoadingSkeleton(root);
      return;
    }

    normalizeCurrentHabits();
    const m = model();
    const year = habitViewMonth.getFullYear();
    const monthIndex = habitViewMonth.getMonth();
    const todayKey = todayKeyNow();
    const metrics = m
      ? m.computeMonthMetrics(habitState, year, monthIndex, todayKey)
      : {
          daysInMonth: new Date(year, monthIndex + 1, 0).getDate(),
          completed: 0,
          missed: 0,
          unrecorded: 0,
          ignored: 0,
          eligibleTotal: 0,
          hasScheduledOpportunities: false,
          consistencyDisplayPct: null,
          completedCheckinsTotal: 0,
          activeHabitsCount: habitState.habits.length,
          visibleHabits: habitState.habits,
          perHabit: {}
        };

    const days = metrics.daysInMonth;
    const weekdayShort = isEn() ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'] : ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    const gridStyle = `--habit-days:${days};`;

    const gridHead = Array.from({ length: days }, (_, index) => {
      const day = index + 1;
      const dateKey = m ? m.dateKeyForDay(year, monthIndex, day) : habitDayKey(day);
      const ignored = Boolean(habitState.ignoredDays && habitState.ignoredDays[dateKey]);
      const isToday = dateKey === todayKey;
      const isFuture = dateKey > todayKey;
      const dow = m ? m.dayOfWeekForDateKey(dateKey) : new Date(year, monthIndex, day, 12).getDay();
      return `
        <button type="button" class="habit-grid-head habit-day-head ${ignored ? 'ignored' : ''} ${isToday ? 'is-today' : ''} ${isFuture ? 'is-future' : ''}"
          data-ignore-day="${dateKey}"
          aria-pressed="${ignored}"
          title="${esc(copy(
            ignored ? `Liberar o dia ${formatDateBR(dateKey)} para todos os hábitos` : `Ignorar o dia ${formatDateBR(dateKey)} para todos os hábitos`,
            ignored ? `Restore ${formatDateBR(dateKey)} for all habits` : `Ignore ${formatDateBR(dateKey)} for all habits`
          ))}">
          <span class="habit-day-dow">${weekdayShort[dow]}</span>
          <span class="habit-day-num">${day}</span>
        </button>`;
    }).join('');

    const gridRows = metrics.visibleHabits.map(habit => {
      const freqLabel = m ? m.formatFrequencyLabel(habit, window.appLanguage) : copy('Todos os dias', 'Every day');
      const isArchived = Boolean(habit.archivedAt);
      const cellsHtml = Array.from({ length: days }, (_, index) => {
        const day = index + 1;
        const dateKey = m ? m.dateKeyForDay(year, monthIndex, day) : habitDayKey(day);
        const ev = m
          ? m.evaluateCell(habit, dateKey, { todayKey, records: habitState.records, ignoredDays: habitState.ignoredDays })
          : { dateKey, rawStatus: habitState.records[`${dateKey}:${habit.id}`] || '', displayState: 'unrecorded', isFuture: false, isIgnored: false, isOffSchedule: false, isBeforeStart: false, isArchived: false };

        const stateCls = ev.displayState;
        const legacyStateCls = stateCls === 'done' ? 'done is-done'
          : stateCls === 'skipped' ? 'skipped is-skipped'
            : stateCls === 'ignored' ? 'ignored is-ignored'
              : `is-${stateCls}`;
        const ariaDesc = `${habit.name} · ${formatDateBR(dateKey)} — ${statusLabel(stateCls)}`;
        const isDisabled = ev.isGlobalIgnored || ev.isBeforeStart || ev.isArchived;
        const glyph = statusGlyph(stateCls === 'done' || stateCls === 'skipped' || stateCls === 'ignored' ? stateCls : '');
        const tooltip = ev.isOffSchedule
          ? copy(`${habit.name} · ${formatDateBR(dateKey)} — Fora da frequência programada`, `${habit.name} · ${formatDateBR(dateKey)} — Off scheduled frequency`)
          : ev.isArchived
            ? copy(`${habit.name} · ${formatDateBR(dateKey)} — Hábito arquivado`, `${habit.name} · ${formatDateBR(dateKey)} — Archived habit`)
            : ev.isBeforeStart
              ? copy(`${habit.name} · ${formatDateBR(dateKey)} — Antes do início do hábito`, `${habit.name} · ${formatDateBR(dateKey)} — Before habit start date`)
              : `${ariaDesc} · ${copy('Clique esquerdo: feito | Clique direito: não feito | Shift+clique: ignorar', 'Left click: done | Right click: missed | Shift+click: ignore')}`;

        return `<button class="habit-day ${legacyStateCls} ${ev.isFuture ? 'is-future' : ''}" type="button" data-habit-cell data-habit-id="${esc(habit.id)}" data-date="${dateKey}" aria-label="${esc(ariaDesc)}" title="${esc(tooltip)}" ${isDisabled ? 'disabled' : ''}>${glyph}</button>`;
      }).join('');

      return `
        <div class="habit-grid-row">
          <div class="habit-name">
            <button type="button" class="habit-name-btn" data-edit-habit="${esc(habit.id)}" title="${esc(copy('Editar hábito, frequência e histórico', 'Edit habit, frequency and history'))}">
              <span class="habit-category" data-cat="${esc(habit.category)}">${categorySvg(habit.category)}</span>
              <span class="habit-name-copy">
                <b class="habit-name-row"><span class="habit-name-text">${esc(habit.name)}</span>${isArchived ? `<em class="habit-archived-tag">${copy('Arquivado', 'Archived')}</em>` : ''}</b>
                <small>${esc(categoryLabel(habit.category))} · ${esc(freqLabel)}</small>
              </span>
            </button>
            <button type="button" class="habit-manage-btn" data-edit-habit="${esc(habit.id)}" title="${esc(copy('Editar ou arquivar hábito', 'Edit or archive habit'))}" aria-label="${esc(copy(`Gerenciar ${habit.name}`, `Manage ${habit.name}`))}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="19" r="1.3"/></svg>
            </button>
          </div>
          ${cellsHtml}
        </div>`;
    }).join('');

    const consistencyDisplay = metrics.consistencyDisplayPct === null ? copy('Sem dados', 'No data') : `${metrics.consistencyDisplayPct}%`;
    const consistencySub = metrics.eligibleTotal > 0
      ? copy(
          `${metrics.completed} de ${metrics.eligibleTotal} oportunidades concluídas${metrics.ignored > 0 ? ` · ${metrics.ignored} ignor.` : ''}`,
          `${metrics.completed} of ${metrics.eligibleTotal} opportunities done${metrics.ignored > 0 ? ` · ${metrics.ignored} ignor.` : ''}`
        )
      : copy('Nenhuma oportunidade elegível no período.', 'No eligible opportunities in this period.');

    const consistencyIcon = `<span class="habit-summary-icon consistency" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5" opacity=".28"/><path d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5"/><path d="M8.2 10.5c0-2.1 1.7-3.6 3.8-3.6s3.8 1.5 3.8 3.6v2.1c0 2.3-1.7 4-3.8 4s-3.8-1.7-3.8-4v-2.1Z"/><path d="M8.5 10.6h7"/></svg></span>`;
    const trackedIcon = `<span class="habit-summary-icon tracked" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.1 7.9L22 12l-7.9 2.1L12 22l-2.1-7.9L2 12l7.9-2.1L12 2zm0 8.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z"/></svg></span>`;
    const completedIcon = `<span class="habit-summary-icon completed" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`;

    const hasAnyHabits = habitState.habits.length > 0;
    let matrixBodyHtml = '';
    if (loadError) {
      matrixBodyHtml = `
        <div class="habit-empty-state is-error">
          <strong>${copy('Não foi possível carregar seus hábitos.', 'Could not load your habits.')}</strong>
          <p>${esc(loadError)}</p>
          <button type="button" class="primary" data-retry-habits>${copy('Tentar novamente', 'Try again')}</button>
        </div>`;
    } else if (!hasAnyHabits) {
      matrixBodyHtml = `
        <div class="habit-empty-state">
          <strong>${copy('Você ainda não cadastrou hábitos.', 'You haven’t added any habits yet.')}</strong>
          <p>${copy('Crie seu primeiro hábito para começar a construir consistência diária.', 'Create your first habit to start building daily consistency.')}</p>
          <button type="button" class="primary" data-open-add-habit>+ ${copy('Adicionar primeiro hábito', 'Add first habit')}</button>
        </div>`;
    } else if (!metrics.visibleHabits.length) {
      matrixBodyHtml = `
        <div class="habit-empty-state">
          <strong>${copy('Não existem oportunidades programadas para este período.', 'No opportunities scheduled for this period.')}</strong>
          <p>${copy('Navegue para outro mês ou adicione um novo hábito.', 'Browse another month or add a new habit.')}</p>
        </div>`;
    } else {
      matrixBodyHtml = `
        <div class="habit-grid-wrap">
          <div class="habit-grid" style="${gridStyle}">
            <div class="habit-grid-row is-head">
              <div class="habit-grid-head habit-head-sticky">${copy('Hábito', 'Habit')}</div>
              ${gridHead}
            </div>
            ${gridRows}
          </div>
        </div>
        ${!metrics.hasScheduledOpportunities ? `<div class="habit-period-note">${copy('Não existem oportunidades programadas para este período.', 'No opportunities scheduled for this period.')}</div>` : ''}
      `;
    }

    root.innerHTML = `
      <div class="habit-shell">
        ${renderMasterBannerHtml(todayKey)}

        <section class="card habit-workspace" aria-label="${copy('Matriz mensal de hábitos', 'Monthly habit matrix')}">
          <header class="habit-workspace-head">
            <div class="habit-workspace-title">
              <div class="eyebrow">${copy('SEU MÊS', 'YOUR MONTH')}</div>
              <h2>${esc(monthHeading())}</h2>
            </div>
            <div class="habit-workspace-controls">
              <div class="habit-month-nav" role="group" aria-label="${copy('Navegar entre meses', 'Navigate months')}">
                <button class="secondary habit-nav-btn" type="button" data-month-delta="-1" aria-label="${copy('Mês anterior', 'Previous month')}" title="${copy('Mês anterior', 'Previous month')}">←</button>
                <button class="secondary habit-nav-btn" type="button" data-month-delta="1" aria-label="${copy('Mês seguinte', 'Next month')}" title="${copy('Mês seguinte', 'Next month')}">→</button>
              </div>
              <button class="primary habit-add-btn" type="button" data-open-add-habit>
                <span aria-hidden="true">+</span> ${copy('Adicionar hábito', 'Add habit')}
              </button>
            </div>
          </header>

          ${matrixBodyHtml}

          <div class="habit-grid-legend" aria-label="${copy('Legenda dos estados', 'State legend')}">
            <span><i class="done">${statusGlyph('done')}</i>${copy('Concluído', 'Completed')}</span>
            <span><i class="skipped">${statusGlyph('skipped')}</i>${copy('Não realizado', 'Not completed')}</span>
            <span><i class="unrecorded"></i>${copy('Sem registro', 'No record')}</span>
            <span><i class="ignored">${statusGlyph('ignored')}</i>${copy('Dia ignorado', 'Ignored day')}</span>
            <span class="habit-legend-hint">${copy('Clique esquerdo: Feito · Clique direito: Não feito · Shift+clique: Ignorar · Clique no nome: editar/arquivar', 'Left click: Done · Right click: Missed · Shift+click: Ignore · Click name: edit/archive')}</span>
          </div>
        </section>

        <div class="habit-summary">
          <article class="card habit-summary-card">
            ${consistencyIcon}
            <small>${copy('Consistência do mês', 'Monthly consistency')}</small>
            <b class="${metrics.consistencyDisplayPct === null ? 'is-nodata' : ''}">${esc(consistencyDisplay)}</b>
            <span>${copy('Presença, não perfeição.', 'Presence, not perfection.')}</span>
            <em class="habit-summary-detail">${esc(consistencySub)}</em>
          </article>
          <article class="card habit-summary-card">
            ${trackedIcon}
            <small>${copy('Hábitos acompanhados', 'Habits tracked')}</small>
            <b>${metrics.activeHabitsCount}</b>
            <span>${copy('Você define o que importa.', 'You define what matters.')}</span>
            <em class="habit-summary-detail">${copy(metrics.activeHabitsCount === 1 ? '1 hábito ativo no período' : `${metrics.activeHabitsCount} hábitos ativos no período`, metrics.activeHabitsCount === 1 ? '1 active habit in period' : `${metrics.activeHabitsCount} active habits in period`)}</em>
          </article>
          <article class="card habit-summary-card">
            ${completedIcon}
            <small>${copy('Registros concluídos', 'Completed check-ins')}</small>
            <b>${metrics.completedCheckinsTotal}</b>
            <span>${copy('Cada pequeno passo conta.', 'Every small step counts.')}</span>
            <em class="habit-summary-detail">${copy(`Conclusões efetivas em ${monthHeading()}`, `Recorded completions in ${monthHeading()}`)}</em>
          </article>
        </div>

        <section class="habit-daily-discipline" aria-label="${copy('Disciplina diária', 'Daily discipline')}">
          <div class="habit-discipline-copy">
            <div class="eyebrow">${copy('DISCIPLINA DIÁRIA', 'DAILY DISCIPLINE')}</div>
            <h2>${copy('Pequenos hábitos. Uma rotina que sustenta você.', 'Small habits. A routine that supports you.')}</h2>
            <p>${copy('Você não precisa ser perfeito. Precisa construir consistência e manter o compromisso com aquilo que importa.', 'You do not need to be perfect. Build consistency and stay committed to what matters.')}</p>
          </div>
          <div class="habit-discipline-meta">
            <span>${copy('Privado · sem impacto nos cálculos de risco', 'Private · no impact on risk calculations')}</span>
          </div>
        </section>
      </div>
    `;

    // Wire events once per render cleanly
    root.querySelectorAll('[data-month-delta]').forEach(btn => {
      btn.addEventListener('click', () => changeHabitMonth(Number(btn.getAttribute('data-month-delta'))));
    });
    root.querySelectorAll('[data-open-add-habit]').forEach(btn => {
      btn.addEventListener('click', () => openHabitFormModal(null));
    });
    root.querySelectorAll('[data-retry-habits]').forEach(btn => {
      btn.addEventListener('click', hydrate);
    });
    root.querySelectorAll('[data-ignore-day]').forEach(btn => {
      btn.addEventListener('click', () => {
        const dk = btn.getAttribute('data-ignore-day');
        const dayNum = Number(dk.slice(8, 10));
        toggleHabitDayIgnored(dayNum);
      });
    });
    root.querySelectorAll('[data-edit-habit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-habit');
        const h = habitState.habits.find(item => String(item.id) === String(id));
        if (h) openHabitFormModal(h);
      });
    });
    root.querySelectorAll('[data-habit-cell]').forEach(btn => {
      const getContext = () => {
        const hid = btn.getAttribute('data-habit-id');
        const dateKey = btn.getAttribute('data-date');
        const current = habitState.records[`${dateKey}:${hid}`] || '';
        return { hid, dateKey, current };
      };
      btn.addEventListener('click', event => {
        if (btn.disabled) return;
        const { hid, dateKey, current } = getContext();
        if (event.shiftKey || event.altKey) {
          event.preventDefault();
          const next = current === 'ignored' ? '' : 'ignored';
          setHabitDayStatus(hid, dateKey, next);
          return;
        }
        const next = current === 'done' ? '' : 'done';
        setHabitDayStatus(hid, dateKey, next);
      });
      btn.addEventListener('contextmenu', event => {
        event.preventDefault();
        if (btn.disabled) return;
        const { hid, dateKey, current } = getContext();
        const next = current === 'skipped' ? '' : 'skipped';
        setHabitDayStatus(hid, dateKey, next);
      });
    });
  }

  // Override legacy globals safely so navigation/language/external callers use the restructured module
  renderHabitMasterBanner = () => renderMasterBannerHtml(todayKeyNow());
  renderHabitTracker = renderNewHabitTracker;

  cycleHabitDay = async (id, day) => {
    const dk = habitDayKey(day);
    if (habitState.ignoredDays?.[dk]) return;
    const key = `${dk}:${id}`;
    const prev = habitState.records[key] || '';
    const next = prev === '' ? 'done' : prev === 'done' ? 'skipped' : '';
    await setHabitDayStatus(id, dk, next);
  };

  addHabit = event => {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    openHabitFormModal(null);
  };

  removeHabit = id => {
    const habit = habitState.habits.find(item => String(item.id) === String(id));
    if (!habit) return;
    openHabitConfirmModal(habit, async () => {
      if (api()?.isAuthenticated?.()) {
        await api().request(`/api/habits/${encodeURIComponent(habit.id)}`, { method: 'DELETE' });
      }
      removeHabitFromLocalState(habit.id);
      if (typeof showToast === 'function') {
        showToast(copy(`Hábito “${habit.name}” excluído.`, `Habit “${habit.name}” deleted.`));
      }
    });
  };

  toggleHabitDayIgnored = async day => {
    const key = habitDayKey(day);
    const ignored = !habitState.ignoredDays[key];
    if (ignored) habitState.ignoredDays[key] = true;
    else delete habitState.ignoredDays[key];
    renderHabitTracker();
    if (!api()?.isAuthenticated?.()) {
      persistLocalIfOffline();
      return;
    }
    try {
      await api().request('/api/habits/ignored-days', {
        method: 'PUT',
        body: JSON.stringify({ date: key, ignored })
      });
    } catch (error) {
      if (ignored) delete habitState.ignoredDays[key];
      else habitState.ignoredDays[key] = true;
      renderHabitTracker();
      showToast?.(error.message);
    }
  };

  editHabitName = id => {
    const habit = habitState.habits.find(item => String(item.id) === String(id));
    if (habit) openHabitFormModal(habit);
  };

  window.openHabitConfirmModal = openHabitConfirmModal;
  window.closeHabitConfirmModal = closeHabitConfirmModal;
  window.openHabitFormModal = openHabitFormModal;
  window.closeHabitFormModal = closeHabitFormModal;
  window.setHabitDayStatus = setHabitDayStatus;
  window.HabitsUI = {
    hydrate,
    render: renderNewHabitTracker,
    openAddModal: () => openHabitFormModal(null),
    openEditModal: id => {
      const h = habitState.habits.find(item => String(item.id) === String(id));
      if (h) openHabitFormModal(h);
    },
    closeCellPopover,
    setHabitDayStatus
  };

  window.addEventListener('healthyTrend:workspaceLoaded', hydrate);
  renderNewHabitTracker();
})();
