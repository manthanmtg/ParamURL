const STORAGE_KEY = 'paramurl_templates';
const PLACEHOLDER_RE = /\{([a-zA-Z_][a-zA-Z0-9_]*)(?:=([^}]*))?\}/g;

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
  return urlTemplate.replace(PLACEHOLDER_RE, (_, key) => encodeURIComponent(values[key] || ''));
}

function escapeXml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function trackUsage(templateId) {
  chrome.storage.sync.get(STORAGE_KEY, (result) => {
    const templates = result[STORAGE_KEY] || [];
    const tpl = templates.find((t) => t.id === templateId);
    if (tpl) {
      tpl.useCount = (tpl.useCount || 0) + 1;
      tpl.lastUsed = Date.now();
      chrome.storage.sync.set({ [STORAGE_KEY]: templates });
    }
  });
}

// ── Context Menus ─────────────────────────────────────────

async function rebuildContextMenus() {
  await chrome.contextMenus.removeAll();
  const result = await chrome.storage.sync.get(STORAGE_KEY);
  const templates = result[STORAGE_KEY] || [];
  if (templates.length === 0) return;

  chrome.contextMenus.create({
    id: 'paramurl-parent',
    title: 'ParamURL',
    contexts: ['selection'],
  });

  templates.forEach((tpl) => {
    chrome.contextMenus.create({
      id: `paramurl-${tpl.id}`,
      parentId: 'paramurl-parent',
      title: tpl.displayName,
      contexts: ['selection'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => rebuildContextMenus());

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes[STORAGE_KEY]) rebuildContextMenus();
});

chrome.contextMenus.onClicked.addListener((info) => {
  const menuId = info.menuItemId;
  if (typeof menuId !== 'string' || !menuId.startsWith('paramurl-')) return;
  const templateId = menuId.replace('paramurl-', '');
  if (templateId === 'parent') return;

  chrome.storage.sync.get(STORAGE_KEY, (result) => {
    const templates = result[STORAGE_KEY] || [];
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;

    const selectedText = info.selectionText || '';
    const params = parsePlaceholders(tpl.urlTemplate);
    const values = {};

    params.forEach((p, i) => {
      if (i === 0 && selectedText) {
        values[p.name] = selectedText;
      } else {
        values[p.name] = p.defaultValue;
      }
    });

    const url = buildUrl(tpl.urlTemplate, values);
    chrome.tabs.create({ url, active: true });
    trackUsage(tpl.id);
  });
});

// ── Omnibox ───────────────────────────────────────────────

chrome.omnibox.onInputStarted.addListener(() => {
  chrome.omnibox.setDefaultSuggestion({ description: 'Search ParamURL templates…' });
});

chrome.omnibox.onInputChanged.addListener((text, suggest) => {
  chrome.storage.sync.get(STORAGE_KEY, (result) => {
    const templates = result[STORAGE_KEY] || [];
    const query = text.toLowerCase().trim();

    const suggestions = templates
      .filter((tpl) => !query || tpl.displayName.toLowerCase().includes(query))
      .slice(0, 6)
      .map((tpl) => {
        const params = parsePlaceholders(tpl.urlTemplate);
        const hint = params.map((p) => `&lt;${escapeXml(p.name)}&gt;`).join(' ');
        return {
          content: tpl.displayName + ' ',
          description: `<match>${escapeXml(tpl.displayName)}</match> ${hint ? hint + ' ' : ''}<dim>— ${escapeXml(tpl.urlTemplate)}</dim>`,
        };
      });

    suggest(suggestions);
  });
});

chrome.omnibox.onInputEntered.addListener((text, disposition) => {
  chrome.storage.sync.get(STORAGE_KEY, (result) => {
    const templates = result[STORAGE_KEY] || [];
    const sorted = [...templates].sort((a, b) => b.displayName.length - a.displayName.length);

    let bestMatch = null;
    let remaining = text;

    for (const tpl of sorted) {
      if (text.toLowerCase().startsWith(tpl.displayName.toLowerCase())) {
        bestMatch = tpl;
        remaining = text.slice(tpl.displayName.length).trim();
        break;
      }
    }

    if (!bestMatch) {
      const firstWord = text.split(/\s+/)[0].toLowerCase();
      for (const tpl of sorted) {
        if (tpl.displayName.toLowerCase().includes(firstWord)) {
          bestMatch = tpl;
          remaining = text.split(/\s+/).slice(1).join(' ');
          break;
        }
      }
    }

    if (!bestMatch && templates.length > 0) {
      bestMatch = templates[0];
      remaining = text;
    }

    if (!bestMatch) return;

    const params = parsePlaceholders(bestMatch.urlTemplate);
    const inputValues = remaining.split(/\s+/).filter(Boolean);
    const values = {};
    params.forEach((p, i) => {
      values[p.name] = inputValues[i] || p.defaultValue;
    });

    const url = buildUrl(bestMatch.urlTemplate, values);
    trackUsage(bestMatch.id);

    if (disposition === 'currentTab') {
      chrome.tabs.update({ url });
    } else {
      chrome.tabs.create({ url, active: disposition === 'newForegroundTab' });
    }
  });
});
