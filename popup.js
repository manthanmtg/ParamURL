(function () {
  'use strict';

  // ── Constants ───────────────────────────────────────────
  const STORAGE_KEY = 'paramurl_templates';
  const FILLS_KEY = 'paramurl_recent_fills';
  const SETTINGS_KEY = 'paramurl_settings';
  const PLACEHOLDER_RE = /\{([a-zA-Z_][a-zA-Z0-9_]*)(?:=([^}]*))?\}/g;

  // ── DOM References ──────────────────────────────────────
  const $ = (id) => document.getElementById(id);
  const listView = $('list-view');
  const inputView = $('input-view');
  const formView = $('form-view');
  const settingsView = $('settings-view');
  const templateList = $('template-list');
  const emptyState = $('empty-state');
  const backBtn = $('back-btn');
  const headerActions = $('header-actions');
  const addBtn = $('add-btn');
  const settingsBtn = $('settings-btn');
  const themeBtn = $('theme-btn');
  const searchInput = $('search-input');
  const searchClear = $('search-clear');
  const inputViewTitle = $('input-view-title');
  const inputViewUrl = $('input-view-url');
  const paramForm = $('param-form');
  const urlPreview = $('url-preview');
  const urlPreviewText = $('url-preview-text');
  const copyBtn = $('copy-btn');
  const generateBtn = $('generate-btn');
  const formViewTitle = $('form-view-title');
  const templateForm = $('template-form');
  const fieldName = $('field-name');
  const fieldUrl = $('field-url');
  const fieldCategory = $('field-category');
  const categorySuggestions = $('category-suggestions');
  const formCancelBtn = $('form-cancel-btn');
  const themeToggle = $('theme-toggle');
  const exportBtn = $('export-btn');
  const importBtn = $('import-btn');
  const importFile = $('import-file');
  const toastEl = $('toast');

  const ALL_VIEWS = [listView, inputView, formView, settingsView];

  // ── State ───────────────────────────────────────────────
  let templates = [];
  let recentFills = {};
  let settings = { theme: 'auto' };
  let activeTemplate = null;
  let editingId = null;
  let searchQuery = '';
  let collapsedCategories = new Set();
  let dragSrcIndex = null;
  let toastTimer = null;

  // ── Storage ─────────────────────────────────────────────
  function loadAll() {
    return new Promise((resolve) => {
      chrome.storage.sync.get([STORAGE_KEY, FILLS_KEY, SETTINGS_KEY], (r) => {
        templates = r[STORAGE_KEY] || [];
        recentFills = r[FILLS_KEY] || {};
        settings = r[SETTINGS_KEY] || { theme: 'auto' };
        resolve();
      });
    });
  }

  function saveTemplates() {
    return chrome.storage.sync.set({ [STORAGE_KEY]: templates });
  }

  function saveRecentFills() {
    return chrome.storage.sync.set({ [FILLS_KEY]: recentFills });
  }

  function saveSettings() {
    return chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
  }

  function generateId() {
    return crypto.randomUUID
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  }

  // ── Placeholder Parsing ─────────────────────────────────
  function parsePlaceholders(urlTemplate) {
    const seen = new Set();
    const params = [];
    let m;
    PLACEHOLDER_RE.lastIndex = 0;
    while ((m = PLACEHOLDER_RE.exec(urlTemplate)) !== null) {
      if (!seen.has(m[1])) {
        seen.add(m[1]);
        params.push({ name: m[1], defaultValue: m[2] || '' });
      }
    }
    return params;
  }

  function buildUrl(urlTemplate, values) {
    return urlTemplate.replace(PLACEHOLDER_RE, (_, key) =>
      encodeURIComponent(values[key] || '')
    );
  }

  function formatLabel(name) {
    return name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  // ── Theme ───────────────────────────────────────────────
  function applyTheme() {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = settings.theme === 'dark' || (settings.theme === 'auto' && prefersDark);
    document.documentElement.classList.toggle('dark', isDark);
    updateThemeToggleUI();
  }

  function updateThemeToggleUI() {
    themeToggle.querySelectorAll('.theme-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === settings.theme);
    });
  }

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (settings.theme === 'auto') applyTheme();
  });

  // ── View Management ─────────────────────────────────────
  function showView(view) {
    ALL_VIEWS.forEach((v) => v.classList.remove('active'));
    requestAnimationFrame(() => view.classList.add('active'));

    const isListView = view === listView;
    backBtn.classList.toggle('hidden', isListView);
    headerActions.classList.toggle('hidden', !isListView);
  }

  // ── Search ──────────────────────────────────────────────
  function handleSearch() {
    searchQuery = searchInput.value.trim().toLowerCase();
    searchClear.classList.toggle('hidden', !searchQuery);
    renderList();
  }

  function filterTemplates(list, query) {
    if (!query) return list;
    return list.filter(
      (t) =>
        t.displayName.toLowerCase().includes(query) ||
        t.urlTemplate.toLowerCase().includes(query) ||
        (t.category || '').toLowerCase().includes(query)
    );
  }

  // ── Category Helpers ────────────────────────────────────
  function getUniqueCategories() {
    const cats = new Set();
    templates.forEach((t) => { if (t.category) cats.add(t.category); });
    return [...cats];
  }

  function hasAnyCategory() {
    return templates.some((t) => t.category);
  }

  // ── List Rendering ──────────────────────────────────────
  function renderList() {
    templateList.innerHTML = '';
    const filtered = filterTemplates(templates, searchQuery);

    if (filtered.length === 0) {
      emptyState.classList.remove('hidden');
      emptyState.querySelector('.empty-title').textContent = searchQuery
        ? 'No matches'
        : 'No templates yet';
      emptyState.querySelector('.empty-subtitle').innerHTML = searchQuery
        ? 'Try a different search term.'
        : 'Click <strong>+</strong> above to add your first URL template.';
      return;
    }
    emptyState.classList.add('hidden');

    const pinned = filtered.filter((t) => t.pinned);
    const unpinned = filtered.filter((t) => !t.pinned);
    const showCategories = hasAnyCategory() && !searchQuery;

    if (pinned.length > 0) {
      if (showCategories || unpinned.length > 0) {
        templateList.appendChild(createCategoryHeader('Pinned', pinned.length, '📌'));
      }
      const container = document.createElement('div');
      container.className = 'category-items';
      pinned.forEach((tpl) => container.appendChild(createTemplateItem(tpl)));
      templateList.appendChild(container);
    }

    if (showCategories) {
      const categorized = {};
      const uncategorized = [];
      unpinned.forEach((tpl) => {
        if (tpl.category) {
          (categorized[tpl.category] = categorized[tpl.category] || []).push(tpl);
        } else {
          uncategorized.push(tpl);
        }
      });

      Object.keys(categorized).forEach((cat) => {
        const items = categorized[cat];
        const header = createCategoryHeader(cat, items.length);
        templateList.appendChild(header);
        const container = document.createElement('div');
        container.className = 'category-items';
        items.forEach((tpl) => container.appendChild(createTemplateItem(tpl)));
        templateList.appendChild(container);
      });

      if (uncategorized.length > 0) {
        templateList.appendChild(createCategoryHeader('Other', uncategorized.length));
        const container = document.createElement('div');
        container.className = 'category-items';
        uncategorized.forEach((tpl) => container.appendChild(createTemplateItem(tpl)));
        templateList.appendChild(container);
      }
    } else {
      unpinned.forEach((tpl) => templateList.appendChild(createTemplateItem(tpl)));
    }
  }

  function createCategoryHeader(name, count, icon) {
    const header = document.createElement('div');
    header.className = 'category-header';
    if (collapsedCategories.has(name)) header.classList.add('collapsed');
    header.innerHTML = `
      <svg class="category-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="6 9 12 15 18 9"/>
      </svg>
      <span class="category-name">${icon ? icon + ' ' : ''}${escapeHtml(name)}</span>
      <span class="category-count">${count}</span>
    `;
    header.addEventListener('click', () => {
      if (collapsedCategories.has(name)) {
        collapsedCategories.delete(name);
      } else {
        collapsedCategories.add(name);
      }
      header.classList.toggle('collapsed');
      const items = header.nextElementSibling;
      if (items) items.style.display = collapsedCategories.has(name) ? 'none' : '';
    });
    return header;
  }

  function createTemplateItem(tpl) {
    const idx = templates.findIndex((t) => t.id === tpl.id);
    const item = document.createElement('div');
    item.className = 'template-item';
    item.draggable = true;
    item.dataset.index = idx;

    const pinHtml = tpl.pinned
      ? `<div class="pin-indicator"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4.5L18.5 8l-1 4.5-3.5.5-2 4.5L9 14.5l-5 5"/><path d="M9 14.5l2-4.5.5-3.5L15 4.5"/></svg></div>`
      : '';

    item.innerHTML = `
      <div class="drag-handle" data-tooltip="Drag to reorder">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/>
          <circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>
          <circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>
        </svg>
      </div>
      ${pinHtml}
      <div class="template-item-content">
        <div class="template-item-name">${escapeHtml(tpl.displayName)}</div>
        <div class="template-item-url">${escapeHtml(tpl.urlTemplate)}</div>
      </div>
      <div class="template-item-actions">
        <button class="action-btn pin ${tpl.pinned ? 'pin-active' : ''}" data-tooltip="${tpl.pinned ? 'Unpin' : 'Pin to top'}" aria-label="${tpl.pinned ? 'Unpin' : 'Pin to top'}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="${tpl.pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M15 4.5L18.5 8l-1 4.5-3.5.5-2 4.5L9 14.5l-5 5"/><path d="M9 14.5l2-4.5.5-3.5L15 4.5"/>
          </svg>
        </button>
        <button class="action-btn duplicate" data-tooltip="Duplicate" aria-label="Duplicate template">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
        </button>
        <button class="action-btn edit" data-tooltip="Edit" aria-label="Edit template">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button class="action-btn delete" data-tooltip="Delete" aria-label="Delete template">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
          </svg>
        </button>
      </div>
    `;

    item.querySelector('.template-item-content').addEventListener('click', () => openInputView(tpl));
    item.querySelector('.pin').addEventListener('click', (e) => { e.stopPropagation(); togglePin(tpl); });
    item.querySelector('.duplicate').addEventListener('click', (e) => { e.stopPropagation(); duplicateTemplate(tpl); });
    item.querySelector('.edit').addEventListener('click', (e) => { e.stopPropagation(); openEditView(tpl); });
    item.querySelector('.delete').addEventListener('click', (e) => { e.stopPropagation(); confirmDelete(tpl); });

    // Drag & Drop
    item.addEventListener('dragstart', (e) => {
      dragSrcIndex = idx;
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', idx.toString());
    });
    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
      clearDragIndicators();
      dragSrcIndex = null;
    });
    item.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      clearDragIndicators();
      const rect = item.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (e.clientY < midY) {
        item.classList.add('drag-over-top');
      } else {
        item.classList.add('drag-over-bottom');
      }
    });
    item.addEventListener('dragleave', () => {
      item.classList.remove('drag-over-top', 'drag-over-bottom');
    });
    item.addEventListener('drop', (e) => {
      e.preventDefault();
      clearDragIndicators();
      const targetIdx = parseInt(item.dataset.index, 10);
      if (dragSrcIndex === null || dragSrcIndex === targetIdx) return;

      const rect = item.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      let insertIdx = e.clientY < midY ? targetIdx : targetIdx + 1;
      if (dragSrcIndex < insertIdx) insertIdx--;

      const [moved] = templates.splice(dragSrcIndex, 1);
      templates.splice(insertIdx, 0, moved);
      saveTemplates().then(() => renderList());
      showToast('Order updated');
    });

    return item;
  }

  function clearDragIndicators() {
    templateList.querySelectorAll('.drag-over-top, .drag-over-bottom').forEach((el) => {
      el.classList.remove('drag-over-top', 'drag-over-bottom');
    });
  }

  // ── Pin / Favorite ──────────────────────────────────────
  function togglePin(tpl) {
    const idx = templates.findIndex((t) => t.id === tpl.id);
    if (idx === -1) return;
    templates[idx].pinned = !templates[idx].pinned;
    saveTemplates().then(() => {
      renderList();
      showToast(templates[idx].pinned ? 'Pinned' : 'Unpinned');
    });
  }

  // ── Duplicate ───────────────────────────────────────────
  function duplicateTemplate(tpl) {
    const clone = {
      ...tpl,
      id: generateId(),
      displayName: tpl.displayName + ' (copy)',
      pinned: false,
      useCount: 0,
      lastUsed: null,
    };
    const idx = templates.findIndex((t) => t.id === tpl.id);
    templates.splice(idx + 1, 0, clone);
    saveTemplates().then(() => {
      renderList();
      showToast('Template duplicated');
    });
  }

  // ── Input View ──────────────────────────────────────────
  function openInputView(tpl) {
    activeTemplate = tpl;
    inputViewTitle.textContent = tpl.displayName;
    inputViewUrl.textContent = tpl.urlTemplate;
    paramForm.innerHTML = '';

    const params = parsePlaceholders(tpl.urlTemplate);

    if (params.length === 0) {
      trackUsage(tpl.id);
      chrome.tabs.create({ url: tpl.urlTemplate, active: true });
      return;
    }

    const fills = recentFills[tpl.id] || {};

    params.forEach((p, i) => {
      const prefill = fills[p.name] || p.defaultValue || '';
      const group = document.createElement('div');
      group.className = 'param-group';
      group.innerHTML = `
        <label class="param-label" for="param-${escapeHtml(p.name)}">
          ${escapeHtml(formatLabel(p.name))}
          <code>{${escapeHtml(p.name)}${p.defaultValue ? '=' + escapeHtml(p.defaultValue) : ''}}</code>
        </label>
        <input
          class="param-input"
          type="text"
          id="param-${escapeHtml(p.name)}"
          name="${escapeHtml(p.name)}"
          placeholder="Enter ${escapeHtml(formatLabel(p.name).toLowerCase())}"
          value="${escapeAttr(prefill)}"
          ${i === 0 ? 'autofocus' : ''}
        >
      `;
      paramForm.appendChild(group);
    });

    showView(inputView);
    updateLivePreview();

    const first = paramForm.querySelector('.param-input');
    if (first) setTimeout(() => { first.focus(); first.select(); }, 80);
  }

  // ── Live URL Preview ────────────────────────────────────
  function updateLivePreview() {
    if (!activeTemplate) return;
    const inputs = paramForm.querySelectorAll('.param-input');
    const values = {};
    let anyFilled = false;
    inputs.forEach((inp) => {
      values[inp.name] = inp.value.trim();
      if (inp.value.trim()) anyFilled = true;
    });

    if (anyFilled) {
      const url = buildUrl(activeTemplate.urlTemplate, values);
      urlPreviewText.textContent = url;
      urlPreview.classList.remove('hidden');
    } else {
      urlPreview.classList.add('hidden');
    }
  }

  paramForm.addEventListener('input', updateLivePreview);

  // ── Generate & Open ─────────────────────────────────────
  function handleGenerate() {
    if (!activeTemplate) return;
    const values = collectParamValues();
    if (!values) return;

    const url = buildUrl(activeTemplate.urlTemplate, values);
    saveCurrentFills(activeTemplate.id, values);
    trackUsage(activeTemplate.id);
    chrome.tabs.create({ url, active: true });
  }

  // ── Copy URL ────────────────────────────────────────────
  function handleCopy() {
    if (!activeTemplate) return;
    const values = collectParamValues();
    if (!values) return;

    const url = buildUrl(activeTemplate.urlTemplate, values);
    saveCurrentFills(activeTemplate.id, values);
    navigator.clipboard.writeText(url).then(() => showToast('URL copied to clipboard'));
  }

  function collectParamValues() {
    const inputs = paramForm.querySelectorAll('.param-input');
    const values = {};
    let allFilled = true;

    inputs.forEach((inp) => {
      if (!inp.value.trim()) {
        allFilled = false;
        inp.classList.add('error');
        inp.addEventListener('input', () => inp.classList.remove('error'), { once: true });
      }
      values[inp.name] = inp.value.trim();
    });

    return allFilled ? values : null;
  }

  function saveCurrentFills(templateId, values) {
    recentFills[templateId] = values;
    saveRecentFills();
  }

  function trackUsage(templateId) {
    const idx = templates.findIndex((t) => t.id === templateId);
    if (idx !== -1) {
      templates[idx].useCount = (templates[idx].useCount || 0) + 1;
      templates[idx].lastUsed = Date.now();
      saveTemplates();
    }
  }

  // ── Form View (Add / Edit) ─────────────────────────────
  function openAddView() {
    editingId = null;
    formViewTitle.textContent = 'Add Template';
    fieldName.value = '';
    fieldUrl.value = '';
    fieldCategory.value = '';
    populateCategorySuggestions();
    showView(formView);
    setTimeout(() => fieldName.focus(), 80);
  }

  function openEditView(tpl) {
    editingId = tpl.id;
    formViewTitle.textContent = 'Edit Template';
    fieldName.value = tpl.displayName;
    fieldUrl.value = tpl.urlTemplate;
    fieldCategory.value = tpl.category || '';
    populateCategorySuggestions();
    showView(formView);
    setTimeout(() => fieldName.focus(), 80);
  }

  function populateCategorySuggestions() {
    categorySuggestions.innerHTML = '';
    getUniqueCategories().forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      categorySuggestions.appendChild(opt);
    });
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    const displayName = fieldName.value.trim();
    const urlTemplate = fieldUrl.value.trim();
    const category = fieldCategory.value.trim();

    if (!displayName || !urlTemplate) return;

    if (editingId) {
      const idx = templates.findIndex((t) => t.id === editingId);
      if (idx !== -1) {
        templates[idx].displayName = displayName;
        templates[idx].urlTemplate = urlTemplate;
        templates[idx].category = category;
      }
    } else {
      templates.push({
        id: generateId(),
        displayName,
        urlTemplate,
        category,
        pinned: false,
        useCount: 0,
        lastUsed: null,
      });
    }

    saveTemplates().then(() => {
      editingId = null;
      renderList();
      showView(listView);
      showToast(editingId !== null ? 'Template updated' : 'Template saved');
    });
  }

  // ── Delete ──────────────────────────────────────────────
  function confirmDelete(tpl) {
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';
    overlay.innerHTML = `
      <div class="confirm-dialog">
        <p>Delete <strong>${escapeHtml(tpl.displayName)}</strong>? This cannot be undone.</p>
        <div class="form-actions">
          <button class="btn btn-secondary" id="confirm-cancel">Cancel</button>
          <button class="btn btn-danger" id="confirm-delete">Delete</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector('#confirm-cancel').addEventListener('click', () => overlay.remove());
    overlay.querySelector('#confirm-delete').addEventListener('click', () => {
      templates = templates.filter((t) => t.id !== tpl.id);
      delete recentFills[tpl.id];
      Promise.all([saveTemplates(), saveRecentFills()]).then(() => {
        renderList();
        overlay.remove();
        showToast('Template deleted');
      });
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });
  }

  // ── Settings ────────────────────────────────────────────
  function openSettings() {
    updateThemeToggleUI();
    showView(settingsView);
  }

  themeToggle.addEventListener('click', (e) => {
    const btn = e.target.closest('.theme-option');
    if (!btn) return;
    settings.theme = btn.dataset.theme;
    saveSettings();
    applyTheme();
  });

  // ── Import / Export ─────────────────────────────────────
  function handleExport() {
    const data = JSON.stringify(templates, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paramurl-templates-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Templates exported');
  }

  function handleImport() {
    importFile.click();
  }

  importFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (!Array.isArray(imported)) throw new Error('Invalid format');

        showImportDialog(imported);
      } catch {
        showToast('Invalid JSON file');
      }
    };
    reader.readAsText(file);
    importFile.value = '';
  });

  function showImportDialog(imported) {
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';
    overlay.innerHTML = `
      <div class="confirm-dialog import-dialog">
        <p>Import <strong>${imported.length}</strong> template${imported.length !== 1 ? 's' : ''}?</p>
        <div class="import-options">
          <button class="btn btn-primary btn-block" id="import-replace">Replace all existing</button>
          <button class="btn btn-secondary btn-block" id="import-merge">Add to existing</button>
          <button class="btn btn-secondary btn-block" id="import-cancel">Cancel</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector('#import-replace').addEventListener('click', () => {
      templates = imported.map(normalizeTemplate);
      saveTemplates().then(() => {
        renderList();
        overlay.remove();
        showToast(`${imported.length} templates imported`);
      });
    });

    overlay.querySelector('#import-merge').addEventListener('click', () => {
      imported.forEach((t) => {
        const norm = normalizeTemplate(t);
        norm.id = generateId();
        templates.push(norm);
      });
      saveTemplates().then(() => {
        renderList();
        overlay.remove();
        showToast(`${imported.length} templates added`);
      });
    });

    overlay.querySelector('#import-cancel').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });
  }

  function normalizeTemplate(t) {
    return {
      id: t.id || generateId(),
      displayName: t.displayName || 'Untitled',
      urlTemplate: t.urlTemplate || '',
      category: t.category || '',
      pinned: !!t.pinned,
      useCount: t.useCount || 0,
      lastUsed: t.lastUsed || null,
    };
  }

  // ── Toast ───────────────────────────────────────────────
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 1200);
  }

  // ── Utilities ───────────────────────────────────────────
  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  function escapeAttr(str) {
    return str.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ── Keyboard ────────────────────────────────────────────
  paramForm.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); handleGenerate(); }
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      searchInput.value = '';
      handleSearch();
      searchInput.blur();
    }
  });

  // ── Event Bindings ──────────────────────────────────────
  backBtn.addEventListener('click', () => {
    activeTemplate = null;
    editingId = null;
    showView(listView);
  });

  addBtn.addEventListener('click', openAddView);
  settingsBtn.addEventListener('click', openSettings);
  themeBtn.addEventListener('click', () => {
    const modes = ['auto', 'light', 'dark'];
    const next = modes[(modes.indexOf(settings.theme) + 1) % modes.length];
    settings.theme = next;
    saveSettings();
    applyTheme();
    showToast(`Theme: ${next.charAt(0).toUpperCase() + next.slice(1)}`);
  });

  generateBtn.addEventListener('click', handleGenerate);
  copyBtn.addEventListener('click', handleCopy);
  templateForm.addEventListener('submit', handleFormSubmit);
  formCancelBtn.addEventListener('click', () => { editingId = null; showView(listView); });
  searchInput.addEventListener('input', handleSearch);
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    handleSearch();
    searchInput.focus();
  });
  exportBtn.addEventListener('click', handleExport);
  importBtn.addEventListener('click', handleImport);

  // ── Tooltip (fixed-position, escapes overflow) ─────────
  const tooltipEl = document.createElement('div');
  tooltipEl.className = 'tooltip';
  document.body.appendChild(tooltipEl);
  let tooltipTarget = null;

  document.addEventListener('mouseover', (e) => {
    const trigger = e.target.closest('[data-tooltip]');
    if (!trigger) return;
    tooltipTarget = trigger;
    tooltipEl.textContent = trigger.dataset.tooltip;

    const rect = trigger.getBoundingClientRect();
    tooltipEl.style.left = `${rect.left + rect.width / 2}px`;
    tooltipEl.style.top = `${rect.top - 4}px`;
    tooltipEl.style.transform = 'translate(-50%, -100%) translateY(3px)';
    tooltipEl.offsetHeight; // force reflow
    tooltipEl.classList.add('visible');
    tooltipEl.style.transform = 'translate(-50%, -100%) translateY(0)';
  });

  document.addEventListener('mouseout', (e) => {
    const trigger = e.target.closest('[data-tooltip]');
    if (trigger && trigger === tooltipTarget) {
      tooltipEl.classList.remove('visible');
      tooltipTarget = null;
    }
  });

  // ── Init ────────────────────────────────────────────────
  loadAll().then(() => {
    applyTheme();
    renderList();
    showView(listView);
  });
})();
