(async function () {
  'use strict';
  const root = document.getElementById('dbs-studio');
  if (!root) return;
  const C = { ...(window.DIGIBL_CONFIG || {}) };
  C.post = Math.max(0, parseInt(C.post, 10) || 0);
  [
    'frontend',
    'managed',
    'canStart',
    'canPrepare',
    'canUpload',
    'canEditView',
  ].forEach(
    (key) =>
      (C[key] =
        C[key] === true || C[key] === 1 || C[key] === '1' || C[key] === 'true'),
  );
  if (!C.api || !C.modules || !Array.isArray(C.templates) || !C.blank) {
    window.DIGIBLStartup?.fail(
      'Editor configuration is missing. Reload this page.',
    );
    return;
  }
  if (
    [
      'transport',
      'appearance',
      'documentModel',
      'history',
      'attachPublicAPI',
      'studioTools',
      'layoutControls',
      'fields',
      'components',
      'visualStudios',
      'savedVersions',
      'preview',
    ].some((name) => typeof window.DIGIBLEditorServices?.[name] !== 'function') ||
    !window.DIGIBLGlobalStyles ||
    !window.DIGIBLPreviewDOM
  ) {
    window.DIGIBLStartup?.fail(
      'Editor resources could not load. Reload the page or clear outdated page optimization caches.',
    );
    return;
  }
  window.DIGIBL_I18N = window.DIGIBL_I18N || { en: {} };
  const clone = (x) => JSON.parse(JSON.stringify(x)),
    escape = (s) =>
      String(s ?? '').replace(
        /[&<>"']/g,
        (c) =>
          ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
          })[c],
      ),
    uid = () =>
      'n' +
      (crypto.randomUUID
        ? crypto.randomUUID().replaceAll('-', '')
        : Date.now().toString(36) + Math.random().toString(36).slice(2)),
    pollOptionId = () => ('o_' + uid().slice(1)).slice(0, 64),
    $ = (s, el = root) => el.querySelector(s),
    $$ = (s, el = root) => Array.from(el.querySelectorAll(s));
  await window.DIGIBLLanguage.ready;
  let language = window.DIGIBLLanguage.language;
  const t = (s) => window.DIGIBLLanguage.t(s);
  if(window.DIGIBLLanguage.migrationWarning) setTimeout(() => toast(window.DIGIBLLanguage.migrationWarning, true), 0);
  window.addEventListener('dbs-language-error', event => toast(event.detail?.message || t('Language could not be saved. Please try again.'), true));
  const ui = (name) => window.DIGIBLStudioUI.icon(name);
  const editorServices = {};
  const S = {
    session: '',
    exitUrl: C.returnUrl,
    exiting: false,
    virtual: false,
    savedThisSession: false,
    creationToken: '',
    adoptionToken: '',
    sourceRevision: '',
    baseline: null,
    frameUrl: '',
    frameHTML: '',
    finishing: false,
    interaction: false,
    id: 0,
    doc: null,
    revision: '',
    publishedRevision: '',
    status: 'draft',
    canPublish: false,
    selected: '',
    mode: 'design',
    templateFamily: 'all',
    templateQuery: '',
    templateLimit: 12,
    tab: 'tools',
    panelOpen: true,
    inspector: 'content',
    device: 'desktop',
    dirty: false,
    generation: 0,
    saving: null,
    publishing: false,
    undo: [],
    redo: [],
    query: '',
    group: 'All',
    preview: false,
    page: 1,
    pages: 1,
    docs: [],
    templates: [],
    richIds: [],
    historyTimer: 0,
    lastHistory: 0,
    lastHistoryCoalesced: false,
    lastHistoryLabel: '',
    lastHistorySelected: '',
    lastHistoryFocus: null,
  };
  try {
    const savedPanel = localStorage.getItem(
      'dbs-panel:' + C.adminUrl + ':' + C.user,
    );
    S.panelOpen =
      savedPanel === null ? window.innerWidth > 780 : savedPanel !== 'closed';
  } catch (e) {
    S.panelOpen = window.innerWidth > 780;
  }
  let designer, inlineSnapshot, toastTimer, resizeObserver;
  const { apiURL, api } = window.DIGIBLEditorServices.transport({ C, status });
  let catalogLoaded = !C.templateCatalog || C.templates.length > 0;
  let catalogRequest = null;
  let catalogFailed = false;
  function loadCatalog() {
    if (catalogLoaded) return Promise.resolve();
    if (catalogRequest) return catalogRequest;
    catalogFailed = false;
    catalogRequest = api('catalog/templates').then((items) => {
      if (!Array.isArray(items) || !items.length || items.some((item) => !item || typeof item.id !== 'string' || !Array.isArray(item.nodes))) {
        throw new Error(t('The template library could not be loaded. Please try again.'));
      }
      C.templates = items;
      catalogLoaded = true;
    }).catch((error) => {
      catalogFailed = true;
      throw error;
    }).finally(() => { catalogRequest = null; });
    return catalogRequest;
  }
  function requestCatalog() {
    loadCatalog().catch(() => {}).finally(() => {
      if ($('[data-template-grid]')) renderPatternGrid();
    });
  }

  const {
    SURFACE_PRESETS,
    BUTTON_PRESETS,
    SURFACE_META,
    BUTTON_META,
    AUDIO_META,
    ANIMATION_META,
    studioImageDefault,
    surfaceDefaults,
    buttonDefaults,
    surfaceValue,
    buttonValue,
    audioRecipeDefaults,
    audioValue,
    presetTitle,
    presetGallery,
    studioColour,
    studioNumber,
    surfacePreviewStyle,
    surfaceControls,
    updateSurfacePreview,
    animationPreview,
    animationStudioControls,
    hexRGB,
    luminance,
    contrast,
    automaticTone,
    automaticButtonTone,
    surfaceContrastReport,
    contrastReport,
    buttonPreviewStyle,
    buttonPreviewClass,
    buttonControls,
    updateButtonPreview,
  } = window.DIGIBLEditorServices.appearance({
    C,
    clone,
    t,
    escape,
    selectHTML,
    b,
  });
  const { defaultNode, normalize, docFromTemplate } =
    window.DIGIBLEditorServices.documentModel({
      C,
      t,
      clone,
      ensurePollOptionIds,
      uid,
      surfaceDefaults,
      buttonDefaults,
      audioValue,
      surfaceValue,
      walk,
    });
  const {
    historyEntry,
    remember,
    mutate,
    applyHistory,
    localKey,
    persistLocal,
  } = window.DIGIBLEditorServices.history({
    S,
    clone,
    status,
    schedulePreview,
    outline,
    renderLeft,
    find,
    renderInspector,
    $,
    C,
  });
  window.DIGIBLEditorServices.attachPublicAPI({
    getDocument: () => S.doc,
    getSelection: () => S.selected,
    getModules: () => C.modules,
    select: (id) => {
      if (typeof id !== 'string' || !find(id))
        throw new Error('Unknown element');
      selectNode(id);
      return id;
    },
    insert: (type) => {
      if (S.mode === 'content') throw new Error('Switch to design mode first');
      if (
        typeof type !== 'string' ||
        !C.modules[type] ||
        C.modules[type].hidden
      )
        throw new Error('Unknown public module');
      addNode(type);
      return S.selected;
    },
    undo: () => applyHistory('undo'),
    redo: () => applyHistory('redo'),
  });
  const imageUploads = new Map();
  function uploadsPending() {
    return Array.from(imageUploads.values()).some(
      (job) => job.session === S.session,
    );
  }
  function b(action, label, extra = '', cls = '') {
    return (
      '<button type="button" class="dbs-ui-btn ' +
      cls +
      '" data-action="' +
      action +
      '" ' +
      extra +
      '>' +
      escape(t(label)) +
      '</button>'
    );
  }
  function icon(action, symbol, title, extra = '', cls = '') {
    return (
      '<button type="button" class="dbs-icon-btn ' +
      cls +
      '" data-action="' +
      action +
      '" title="' +
      escape(t(title)) +
      '" aria-label="' +
      escape(t(title)) +
      '" ' +
      extra +
      '>' +
      symbol +
      '</button>'
    );
  }
  function xIcon(action, title, extra = '') {
    return icon(action, ui('close'), title, extra, 'dbs-x-control');
  }
  function selectHTML(name, items, value, extra = '') {
    return (
      '<select ' +
      name +
      ' ' +
      extra +
      '>' +
      items
        .map((i) => {
          const v = typeof i === 'object' ? i.value : i,
            l = typeof i === 'object' ? i.label : i;
          return (
            '<option value="' +
            escape(v) +
            '" ' +
            (String(v) === String(value) ? 'selected' : '') +
            '>' +
            escape(t(l)) +
            '</option>'
          );
        })
        .join('') +
      '</select>'
    );
  }
  function languageSelect() {
    return selectHTML('data-language', [
      {value:'auto', label:t('Automatic — WordPress')+' ('+(window.DIGIBLLanguage.languages[window.DIGIBLLanguage.automatic]||'English')+')'},
      {value:'site', label:t('Follow site language')+' ('+(window.DIGIBLLanguage.languages[window.DIGIBLLanguage.siteLanguage]||'English')+')'},
      ...Object.entries(window.DIGIBLLanguage.languages).map(([value,label])=>({value,label}))
    ], window.DIGIBLLanguage.mode, 'aria-label="'+escape(t('Interface language'))+'"');
  }

  function toast(message, error = false) {
    let el = document.getElementById('dbs-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'dbs-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.append(el);
    }
    el.className = error ? 'is-error' : '';
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), error ? 10000 : 4000);
  }
  function find(id, nodes = S.doc?.nodes, parent = null) {
    for (let i = 0; i < (nodes || []).length; i++) {
      if (nodes[i].id === id)
        return { node: nodes[i], list: nodes, index: i, parent };
      const found = find(id, nodes[i].children, nodes[i]);
      if (found) return found;
    }
    return null;
  }
  function walk(nodes, fn) {
    (nodes || []).forEach((n) => {
      fn(n);
      walk(n.children, fn);
    });
  }

  window.DIGIBLButtonGallery?.configure(C.buttonLibrary || []);
  window.DIGIBLFonts?.configure({ api, t, ...C.fontLibrary });

  function ensurePollOptionIds(options) {
    const used = new Set();
    return (Array.isArray(options) ? options : []).map((option) => {
      const row =
          option && typeof option === 'object' && !Array.isArray(option)
            ? clone(option)
            : {},
        candidate = String(row.id || '');
      let id =
        /^[a-z0-9_-]{8,64}$/.test(candidate) && !used.has(candidate)
          ? candidate
          : pollOptionId();
      while (used.has(id)) id = pollOptionId();
      row.id = id;
      used.add(id);
      return row;
    });
  }

  function visualStudioLaunches(scope, n = null) {
    const target = scope === 'document' ? S.doc.settings : n.style,
      surface = surfaceValue(target.appearance),
      buttons = buttonValue(target.buttonStyle),
      audio = audioValue(target.audio);
    let html =
      '<div class="dbs-visual-studios"><section><span class="dbs-visual-studio-icon" aria-hidden="true">◐</span><div><strong>' +
      escape(t('Background Studio')) +
      '</strong><small>' +
      escape(presetTitle(surface.preset, SURFACE_META)) +
      '</small></div>' +
      b('appearance-studio', 'Open', 'data-studio-scope="' + scope + '"') +
      '</section><section><span class="dbs-visual-studio-icon" aria-hidden="true">↗</span><div><strong>' +
      escape(t('Button Studio')) +
      '</strong><small>' +
      escape(presetTitle(buttons.preset, BUTTON_META)) +
      '</small></div>' +
      b('button-studio', 'Open', 'data-studio-scope="' + scope + '"') +
      '</section><section><span class="dbs-visual-studio-icon" aria-hidden="true">♪</span><div><strong>' +
      escape(t('Audio Studio')) +
      '</strong><small>' +
      escape(
        audio.enabled === 'yes'
          ? presetTitle(audio.preset, AUDIO_META)
          : t('Disabled'),
      ) +
      '</small></div>' +
      b(
        'button-studio',
        'Open',
        'data-studio-scope="' + scope + '" data-studio-mode="audio"',
      ) +
      '</section>';
    if (scope === 'node' && n?.type === 'animation-scene') {
      html +=
        '<section><span class="dbs-visual-studio-icon" aria-hidden="true">✦</span><div><strong>' +
        escape(t('Animation Studio')) +
        '</strong><small>' +
        escape(t('Motion area, paths and triggers')) +
        '</small></div>' +
        b('animation-studio', 'Open', 'data-studio-scope="node"') +
        '</section>';
    }
    return html + '</div>';
  }

  function showAnimationStudio(...args) {
    return editorServices.visualStudios.showAnimationStudio(...args);
  }
  root.addEventListener(
    'click',
    (e) => {
      const button = e.target.closest?.('[data-action="animation-studio"]');
      if (button && !button.disabled) {
        e.preventDefault();
        showAnimationStudio();
      }
    },
    true,
  );
  function showAppearanceStudio(...args) {
    return editorServices.visualStudios.showAppearanceStudio(...args);
  }

  function showButtonStudio(...args) {
    return editorServices.visualStudios.showButtonStudio(...args);
  }
  function showAudioStudio(...args) {
    return editorServices.visualStudios.showAudioStudio(...args);
  }

  function status() {
    if (S.doc) contentProgress();
    const el = $('[data-save-status]');
    if (el) {
      el.textContent = t(
        S.saving
          ? 'Saving…'
          : !S.doc
            ? C.viewArea
              ? 'Site view'
              : 'Original page'
            : S.dirty
              ? 'Local changes'
              : S.virtual
                ? 'Local draft'
                : 'Saved',
      );
      el.classList.toggle('is-dirty', S.dirty);
    }
    const undo = $('[data-action=undo]'),
      redo = $('[data-action=redo]');
    if (undo) undo.disabled = !S.undo.length;
    if (redo) redo.disabled = !S.redo.length;
  }
  function clearEditors() {
    S.richIds.forEach((id) => {
      try {
        window.wp?.editor?.remove(id);
      } catch (e) {}
    });
    S.richIds = [];
  }
  async function dashboard() {
    editorServices.preview.disposePreview();
    if (S.doc && S.dirty) {
      showDone();
      return false;
    }
    if (C.frontend) {
      openPageView();
      return true;
    }
    designer?.destroy();
    designer = null;
    S.doc = null;
    S.id = 0;
    clearEditors();
    root.innerHTML =
      '<div class="dbs-admin-home"><div class="dbs-admin-title"><span class="dbs-brand-mark">D</span><div><h1>Digiter Studio</h1><p>' +
      escape(t('Open your website and start editing from the page toolbar.')) +
      '</p></div><a class="dbs-ui-btn dbs-primary" href="' +
      escape(C.studioUrl) +
      '">' +
      escape(t('Open website Studio')) +
      '</a></div><section class="dbs-documents"><div class="dbs-section-head"><h2>' +
      escape(t('Your documents')) +
      '</h2><input type="search" data-search-docs placeholder="' +
      escape(t('Search documents…')) +
      '"></div><div data-document-list class="dbs-doc-list"></div><div class="dbs-pagination">' +
      b('prev', '←') +
      '<span data-page></span>' +
      b('next', '→') +
      '</div></section></div>';
    await loadDocuments();
    return true;
  }
  async function loadDocuments() {
    try {
      const data = await api(
        'documents?page=' +
          S.page +
          '&search=' +
          encodeURIComponent($('[data-search-docs]')?.value || ''),
      );
      S.docs = data.documents;
      S.pages = data.pages;
      const el = $('[data-document-list]');
      if (!el) return;
      el.innerHTML = S.docs.length
        ? S.docs
            .map(
              (d) =>
                '<button class="dbs-doc-row" data-action="open" data-id="' +
                d.id +
                '"><span class="dbs-doc-icon">▤</span><span><strong>' +
                escape(d.title) +
                '</strong><small>' +
                escape(d.type) +
                ' · ' +
                escape(d.modified) +
                '</small></span><span class="dbs-status-pill">' +
                escape(t(d.status)) +
                '</span><span>↗</span></button>',
            )
            .join('')
        : '<p class="dbs-empty">' + escape(t('No documents yet.')) + '</p>';
      $('[data-page]').textContent = S.page + ' / ' + Math.max(1, S.pages);
      $('[data-action=prev]').disabled = S.page <= 1;
      $('[data-action=next]').disabled = S.page >= S.pages;
    } catch (e) {
      toast(e.message, true);
    }
  }
  function templateCard(x) {
    return (
      '<button type="button" class="dbs-template-card'+(x.ready?' dbs-template-ready':'')+'" data-action="template" data-template="' +
      escape(x.id) +
      '">' +
      window.DIGIBLStudioUI.cover(x) +
      '<span class="dbs-template-caption"><span class="dbs-template-family">' +
      escape(t(x.family || 'Personal templates')) +
      '</span><strong>' +
      escape(t(x.name)) +
      '</strong><small>' +
      escape(
        x.inspiration && !x.ready
          ? t('Style reference') + ': ' + x.inspiration
          : t(x.description || ''),
      ) +
      '</small><span class="dbs-template-link">' +
      escape(t('Preview layout')) +
      ' ' +
      ui('eye') +
      '</span></span></button>'
    );
  }
  function patternFamilies() {
    return ['all','ready','professional','newspaper','magazine','blog','article','business','portfolio','company','hospitality','commerce','education','health','events','nonprofit','tiles'];
  }
  function patternFilters() {
    return (
      '<div class="dbs-pattern-controls"><div class="dbs-pattern-filters">' +
      patternFamilies()
        .map(
          (k) =>
            '<button type="button" data-action="filter-pattern" data-family="' +
            k +
            '" class="' +
            (S.templateFamily === k ? 'active' : '') +
            '">' +
            escape(t(k)) +
            '</button>',
        )
        .join('') +
      '</div><input type="search" data-pattern-search value="' +
      escape(S.templateQuery) +
      '" placeholder="' +
      escape(t('Search layouts or publications…')) +
      '" aria-label="' +
      escape(t('Search layouts or publications…')) +
      '"></div>'
    );
  }
  function renderPatternGrid() {
    const el = $('[data-template-grid]');
    if (!el) return;
    if (!catalogLoaded) {
      el.innerHTML = '<p role="status">' + escape(t(catalogFailed
        ? 'The template library could not be loaded. Please try again.' : 'Loading template library…')) + '</p>' +
        (catalogFailed ? '<button type="button" data-catalog-retry>' + escape(t('Retry')) + '</button>' : '');
      if (catalogFailed) el.querySelector('[data-catalog-retry]').onclick = () => {
        requestCatalog(); renderPatternGrid();
      };
      else if (!catalogRequest) requestCatalog();
      return;
    }
    const query = S.templateQuery.toLowerCase();
    const matches = C.templates.filter(
      (x) =>
        (S.templateFamily === 'all' ||
          (S.templateFamily === 'ready' && x.ready) ||
          (S.templateFamily === 'professional' && x.collection === 'professional-2026') ||
          x.family === S.templateFamily) &&
        [x.name, t(x.name), x.family, t(x.family), x.inspiration || '', x.description || '']
          .join(' ')
          .toLowerCase()
          .includes(query),
    );
    el.innerHTML =
      matches.slice(0, S.templateLimit).map(templateCard).join('') ||
      '<p class="dbs-empty">' + escape(t('No matching layouts.')) + '</p>';
    $$('[data-family]').forEach((b) =>
      b.classList.toggle('active', b.dataset.family === S.templateFamily),
    );
    $('[data-template-more]').innerHTML =
      '<span>' + Math.min(matches.length,S.templateLimit) + ' / ' + matches.length + ' ' + escape(t('Templates')) + '</span>' +
      (matches.length > S.templateLimit ? b('more-patterns', 'Show more layouts') : '');
  }
  async function choosePattern(id) {
    const x =
      C.templates.find((v) => v.id === id) ||
      S.templates.find((v) => v.id === id);
    if (!x) return;
    const draft = docFromTemplate(x),
      report = window.DIGIBLBlueprint.progress(draft, C.modules),
      viewMode = !S.doc && !!C.viewArea;
    const modal = dialog(
      '<div class="dbs-pattern-preview"><div class="dbs-pattern-preview-cover">' +
        window.DIGIBLStudioUI.cover(x) +
        '</div><div><span class="dbs-eyebrow">' +
        escape(t(x.ready ? 'Ready to edit' : x.family || 'Template')) +
        '</span><h2>' +
        escape(t(x.name)) +
        '</h2><p>' +
        escape(t(x.description || '')) +
        '</p>' +
        (x.inspiration
          ? '<p class="dbs-reference">' +
            escape(t('Style reference')) +
            ': ' +
            escape(x.inspiration) +
            '</p>'
          : '') +
        '<div class="dbs-pattern-facts"><span><strong>' +
        report.entries.length +
        '</strong>' +
        escape(t('Content sections')) +
        '</span><span><strong>' +
        (x.ready ? '✓' : report.required) +
        '</strong>' +
        escape(
          t(x.ready ? 'Text and artwork included' : 'Recommended fields'),
        ) +
        '</span></div><p class="digibl-helper">' +
        escape(
          t(
            S.doc
              ? 'Use the complete design to replace this working draft, or add its sections below existing content. The public page stays unchanged until you publish.'
              : viewMode
                ? 'You are viewing a site layout, not a WordPress Page. Edit this view first, or explicitly create a separate Page.'
                : 'Create a separate page locally. Your original page stays unchanged.',
          ),
        ) +
        '</p>' +
        (!S.doc
          ? '<label>' +
            escape(t('Page name (optional)')) +
            '<input data-pattern-title maxlength="300" value="' +
            escape(x.ready ? t(x.name) : '') +
            '"></label>'
          : '') +
        (viewMode && C.canEditView
          ? b('use-pattern-view', 'Edit this view first', '', 'dbs-wide')
          : '') +
        (S.doc
          ? b(
              'replace-pattern',
              'Use complete layout',
              '',
              'dbs-primary dbs-wide',
            )
          : '') +
        b(
          'use-pattern',
          S.doc ? 'Add sections below' : 'Create separate page',
          '',
          '' + (S.doc ? 'dbs-wide' : 'dbs-primary dbs-wide'),
        ) +
        '</div></div>',
      { wide: true },
    );
    if (viewMode && C.canEditView)
      modal.querySelector('[data-action=use-pattern-view]').onclick =
        async () => {
          closeDialog();
          await editCurrentView();
        };
    if (S.doc)
      modal.querySelector('[data-action=replace-pattern]').onclick = () => {
        if (
          S.doc.nodes.length &&
          !confirm(
            t(
              'Replace the content and design in this working draft? Undo can restore it. The published page will not change.',
            ),
          )
        )
          return;
        try {
          const next = clone(draft);
          next.title = S.doc.title || t(x.name);
          next.excerpt = S.doc.excerpt || '';
          window.DIGIBLLayout.check(next);
          mutate(() => (S.doc = next), false, {
            label: 'Apply complete template',
            outline: true,
          });
          S.selected = S.doc.nodes[0]?.id || '';
          closeDialog();
          renderEditor();
          setMode('content');
          toast(
            t(
              'Complete layout applied to the draft. Save draft or Publish when ready.',
            ),
          );
        } catch (e) {
          toast(e.message, true);
        }
      };
    modal.querySelector('[data-action=use-pattern]').onclick = async () => {
      try {
        if (S.doc) {
          await insertTemplate(x.id);
          closeDialog();
          setMode('content');
        } else {
          draft.title = modal.querySelector('[data-pattern-title]').value;
          closeDialog();
          openVirtual(draft, x.docType || 'page');
          setMode('content');
        }
      } catch (e) {
        toast(e.message, true);
      }
    };
  }

  function contentProgress() {
    if (!S.doc) return;
    const report = window.DIGIBLBlueprint.progress(S.doc, C.modules);
    $$('[data-content-progress]').forEach((el) => {
      el.textContent =
        report.completed +
        ' / ' +
        report.required +
        ' ' +
        t('recommended fields filled');
    });
    $$('[data-content-meter]').forEach(
      (el) => (el.style.width = report.percent + '%'),
    );
    return report;
  }
  function renderContentMap(el) {
    const report = window.DIGIBLBlueprint.progress(S.doc, C.modules);
    el.innerHTML =
      b('create-content', 'Create content', '', 'dbs-primary dbs-wide') +
      '<div class="dbs-content-heading"><span class="dbs-eyebrow">' +
      escape(t('CONTENT STUDIO')) +
      '</span><h3>' +
      escape(t('Fill your layout')) +
      '</h3><p>' +
      escape(
        t('Select a section and enter its content. The layout stays in place.'),
      ) +
      '</p><strong data-content-progress></strong><div class="dbs-content-meter"><i data-content-meter></i></div></div><div class="dbs-content-map">' +
      report.entries
        .map(
          (entry, i) =>
            '<button type="button" data-action="fill-slot" data-id="' +
            escape(entry.id) +
            '" class="' +
            (entry.missing.length ? 'needs-content' : '') +
            '"><span class="dbs-slot-number">' +
            String(i + 1).padStart(2, '0') +
            '</span><span><strong>' +
            escape(t(entry.label)) +
            '</strong><small>' +
            escape(
              t(
                entry.dynamic
                  ? 'Automatic WordPress feed'
                  : entry.missing.length
                    ? 'Suggested content'
                    : entry.required.length
                      ? 'Ready'
                      : 'Optional content',
              ),
            ) +
            '</small></span><span aria-hidden="true">' +
            (entry.missing.length ? '○' : entry.required.length ? '✓' : '→') +
            '</span></button>',
        )
        .join('') +
      '</div>' +
      b('design-mode', 'Add a module or change layout', '', 'dbs-wide');
    contentProgress();
  }
  function renderContentInspector(el, n) {
    const entries = window.DIGIBLBlueprint.entries(S.doc, C.modules),
      entry = entries.find((x) => x.id === n.id);
    if (!entry) {
      el.innerHTML =
        '<p>' + escape(t('Choose a content section from the list.')) + '</p>';
      return;
    }
    const index = entries.indexOf(entry);
    el.innerHTML =
      '<div class="dbs-content-inspector-head"><span class="dbs-eyebrow">' +
      escape(t('Content section')) +
      ' ' +
      (index + 1) +
      ' / ' +
      entries.length +
      '</span><h3>' +
      escape(t(entry.label)) +
      '</h3><p>' +
      escape(
        t(
          entry.dynamic
            ? 'These items update from published WordPress posts. Choose a category below.'
            : 'Fill this section. Images fit the frame automatically.',
        ),
      ) +
      '</p><span data-content-progress></span></div><div data-fields></div><div class="dbs-content-next">' +
      b(
        'fill-slot',
        'Previous',
        'data-id="' +
          escape(entries[index - 1]?.id || '') +
          '" ' +
          (index ? '' : 'disabled'),
      ) +
      b(
        'fill-slot',
        'Next section',
        'data-id="' +
          escape(entries[index + 1]?.id || '') +
          '" ' +
          (index < entries.length - 1 ? '' : 'disabled'),
        'dbs-primary',
      ) +
      '</div>';
    for (const field of entry.fields) {
      const holder = document.createElement('div');
      $('[data-fields]').append(holder);
      renderField(holder, field, n.props[field.key], field.key, n);
      if (entry.required.some((f) => f.key === field.key)) {
        holder
          .querySelector('label')
          ?.insertAdjacentHTML(
            'beforeend',
            ' <span class="dbs-recommended">' +
              escape(t('Recommended')) +
              '</span>',
          );
      }
    }
    contentProgress();
  }
  function setMode(mode) {
    designer?.flush();
    S.mode = mode;
    S.tab = mode === 'content' ? 'content' : 'modules';
    $('.dbs-app')?.classList.toggle('dbs-content-mode', mode === 'content');
    $('.dbs-app')?.classList.remove('dbs-show-inspector');
    renderLeft();
    if (S.doc) renderInspector();
    designer?.redraw();
    resizeFrame();
  }
  function recommendedReport() {
    return window.DIGIBLBlueprint.progress(S.doc, C.modules);
  }
  let dialogResolve,
    lastDialogFocus,
    dialogSerial = 0;
  function focusRecord(element) {
    if (!element?.focus) return null;
    const attributes = [
        'data-action',
        'data-studio-scope',
        'data-panel',
        'data-inspector',
        'name',
      ],
      parts = [];
    for (const name of attributes) {
      const value = element.getAttribute?.(name);
      if (value !== null)
        parts.push(
          '[' +
            name +
            '="' +
            String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"') +
            '"]',
        );
    }
    return {
      element,
      id: element.id || '',
      selector: parts.length
        ? element.tagName.toLowerCase() + parts.join('')
        : '',
    };
  }
  function restoreFocus(record, scope = document) {
    if (!record) return;
    requestAnimationFrame(() => {
      let target = record.element?.isConnected ? record.element : null;
      if (!target && record.id) target = document.getElementById(record.id);
      if (!target && record.selector)
        target =
          scope.querySelector?.(record.selector) ||
          document.querySelector(record.selector);
      if (target?.isConnected && !target.closest?.('[inert]'))
        target.focus({ preventScroll: true });
    });
  }
  function focusAfterRender(scope, selector) {
    requestAnimationFrame(() => {
      if (scope?.isConnected && scope.open !== false)
        scope.querySelector(selector)?.focus({ preventScroll: true });
    });
  }
  function labelDialog(el, fallback = '') {
    const heading = el.querySelector('h1,h2,h3');
    if (heading) {
      if (!heading.id) heading.id = 'dbs-modal-title-' + ++dialogSerial;
      el.setAttribute('aria-labelledby', heading.id);
      el.removeAttribute('aria-label');
    } else {
      el.removeAttribute('aria-labelledby');
      el.setAttribute('aria-label', String(fallback || t('Dialog')));
    }
  }
  function dialog(html, options = {}) {
    const existing = document.getElementById('dbs-modal'),
      active = document.activeElement,
      origin =
        existing && existing.contains(active)
          ? lastDialogFocus
          : focusRecord(active);
    closeDialog(false, false);
    lastDialogFocus = origin;
    const el = document.createElement('dialog');
    el.id = 'dbs-modal';
    el.className = 'dbs-modal ' + (options.wide ? 'dbs-modal-wide' : '');
    el.innerHTML =
      '<button type="button" class="dbs-modal-x dbs-x-control" data-modal-close aria-label="' +
      escape(t('Close')) +
      '">' +
      ui('close') +
      '</button>' +
      html;
    labelDialog(el, options.label);
    (options.parent || document.body).append(el);
    el.querySelector('[data-modal-close]').onclick = () => closeDialog();
    el.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeDialog();
    });
    el.showModal();
    requestAnimationFrame(() => {
      if (!el.isConnected || !el.open) return;
      const target =
        el.querySelector(
          '[autofocus],input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled]),[data-action]:not([disabled]),a[href],button:not([data-modal-close]):not([disabled])',
        ) || el.querySelector('[data-modal-close]');
      target?.focus({ preventScroll: true });
    });
    return el;
  }
  function closeDialog(value = false, restore = true) {
    const closing = document.getElementById('dbs-modal');
    closing?.dispatchEvent(new CustomEvent('dbs:close'));
    closing?.remove();
    if (dialogResolve) {
      dialogResolve(value);
      dialogResolve = null;
    }
    const origin = lastDialogFocus;
    lastDialogFocus = null;
    if (restore) restoreFocus(origin);
  }
  function confirmDialog(title, message, label) {
    const el = dialog(
      '<h2>' +
        escape(title) +
        '</h2><p>' +
        escape(message) +
        '</p><div class="dbs-modal-actions">' +
        b('cancel-confirm', 'Cancel') +
        b('confirm', label, '', 'dbs-primary') +
        '</div>',
    );
    el.querySelector('[data-action=cancel-confirm]').onclick = () =>
      closeDialog();
    el.querySelector('[data-action=confirm]').onclick = () => closeDialog(true);
    return new Promise((resolve) => (dialogResolve = resolve));
  }
  async function newBlank() {
    if (S.doc && S.dirty) {
      showDone();
      return;
    }
    const doc = clone(C.blank);
    doc.title = t('Untitled page');
    doc.settings.canvas = false;
    openVirtual(doc, C.types.includes('page') ? 'page' : 'post');
  }
  async function wizard(templateId = 'news') {
    try { await loadCatalog(); } catch (error) { toast(error.message, true); return; }

    if (S.doc && S.dirty) {
      showDone();
      return;
    }
    const template =
      C.templates.find((x) => x.id === templateId) || C.templates[0];
    let draft = docFromTemplate(template),
      hero = draft.nodes.find((n) => n.type === 'hero');
    const el = dialog(
      '<span class="dbs-eyebrow">' +
        escape(t(template.name)) +
        '</span><h2>' +
        escape(t('New document')) +
        '</h2><form id="dbs-wizard"><div class="dbs-wizard-grid"><div><label>' +
        escape(t('Article')) +
        ' / ' +
        escape(t('Page')) +
        selectHTML(
          'name="type"',
          C.types.map((v) => ({
            value: v,
            label:
              v === 'post'
                ? 'Article'
                : v === 'digibl_template'
                  ? 'Site template'
                  : 'Page',
          })),
          'post',
        ) +
        '</label><label>' +
        escape(t('Headline')) +
        '<input name="title" required maxlength="300" placeholder="' +
        escape(t('Headline')) +
        '"></label><label>' +
        escape(t('Category / kicker')) +
        '<input name="kicker" maxlength="200"></label><label>' +
        escape(t('Standfirst')) +
        '<textarea name="summary" rows="3"></textarea></label><label>' +
        escape(t('Byline')) +
        '<input name="byline" value="' +
        escape(C.author) +
        '"></label></div><div><label>' +
        escape(t('Featured image')) +
        '</label><div class="dbs-wizard-image" data-wizard-image>▧</div>' +
        b('wizard-image', 'Choose an image') +
        '<label>' +
        escape(t('Lead paragraph')) +
        '<textarea name="lead" rows="7"></textarea></label></div></div><p class="dbs-muted">' +
        escape(t('Changes stay in the draft until you publish.')) +
        '</p><div class="dbs-modal-actions"><button type="submit" class="dbs-ui-btn dbs-primary">' +
        escape(t('Create draft')) +
        '</button></div></form>',
      { wide: true },
    );
    let photo = clone(C.modules.image.fields[0].default);
    el.querySelector('[data-action=wizard-image]').onclick = () =>
      media(false, (items) => {
        photo = items[0];
        el.querySelector('[data-wizard-image]').innerHTML =
          '<img alt="" src="' + escape(photo.url) + '">';
      });
    el.querySelector('form').onsubmit = async (e) => {
      e.preventDefault();
      const form = e.target,
        submit = form.querySelector('[type=submit]');
      submit.disabled = true;
      draft.title = form.elements.title.value;
      draft.excerpt = form.elements.summary.value;
      if (hero) {
        hero.props.title = draft.title;
        hero.props.kicker = form.elements.kicker.value;
        hero.props.summary = form.elements.summary.value;
        hero.props.byline = form.elements.byline.value;
        hero.props.image = photo;
      }
      const body = draft.nodes.find((n) => n.type === 'text');
      if (body)
        body.props.content = escape(form.elements.lead.value).replace(
          /\n\n/g,
          '</p><p>',
        );
      try {
        closeDialog();
        openVirtual(draft, form.elements.type.value);
      } catch (error) {
        toast(error.message, true);
        submit.disabled = false;
      }
    };
  }
  async function openDocument(id) {
    if (S.dirty) {
      toast(t('Save draft') + ' / ' + t('Export JSON'), true);
      return;
    }
    try {
      const payload = await api('documents/' + Number(id));
      if (
        payload.builderUrl &&
        (!C.frontend || C.post !== Number(payload.id))
      ) {
        const next = new URL(payload.builderUrl, window.location.href);
        if (C.returnUrl) next.searchParams.set('digibl_return', C.returnUrl);
        window.location.assign(next.href);
        return;
      }
      openPayload(payload);
      if (!C.frontend)
        history.replaceState(null, '', C.adminUrl + '&post=' + S.id);
      checkRecovery();
    } catch (e) {
      window.DIGIBLStartup?.fail(e.message);
      toast(e.message, true);
    }
  }
  function openPayload(data) {
    S.baseline = clone(data.doc);
    S.frameUrl = data.frameUrl || '';
    S.id = Number(data.id) || 0;
    S.doc = normalize(data.doc);
    S.revision = data.revision;
    S.sourceRevision = data.sourceRevision || '';
    S.publishedRevision = data.publishedRevision;
    S.status = data.status;
    S.canPublish = data.canPublish;
    S.url = data.url;
    S.exitUrl = C.returnUrl || data.url;
    S.editUrl = data.editUrl;
    S.type = data.type;
    S.virtual = !!data.virtual;
    S.session = uid();
    S.savedThisSession = false;
    S.creationToken = '';
    S.adoptionToken = '';
    S.dirty = false;
    S.conflict = false;
    S.generation = 0;
    S.selected = S.doc.nodes[0]?.id || '';
    S.undo = [];
    S.redo = [];
    S.mode = S.doc.settings.pattern ? 'content' : 'design';
    S.tab = 'tools';
    S.query = '';
    S.preview = false;
    renderEditor();
    api('templates')
      .then((list) => {
        S.templates = list;
        if (S.tab === 'templates') renderLeft();
      })
      .catch(() => {});
  }
  function renderEditor() {
    editorServices.preview.disposePreview();
    designer?.destroy();
    designer = null;
    clearEditors();
    const readOnly = !S.doc,
      title = S.doc?.title || C.pageTitle || t('Current page');
    root.innerHTML =
      '<div class="dbs-app ' +
      (S.preview ? 'dbs-preview-mode' : '') +
      (S.mode === 'content' ? ' dbs-content-mode' : '') +
      (readOnly ? ' dbs-page-view' : '') +
      '"><header class="dbs-topbar">' +
      xIcon('done', 'Close editor') +
      '<div class="dbs-brand-compact"><span class="dbs-brand-mark small">D</span><span>Digiter <strong>Studio</strong><small>' +
      escape(C.version) + (C.licenseActive === false ? ' · ' + escape(t('Preview mode')) : '') +
      '</small></span></div><div class="dbs-document-title">' +
      (readOnly
        ? '<strong>' + escape(title) + '</strong>'
        : '<input data-document-title aria-label="' +
          escape(t('Title')) +
          '" value="' +
          escape(title) +
          '" placeholder="' +
          escape(t('Title')) +
          '">') +
      '<span>' +
      escape(
        t(
          readOnly
            ? C.viewArea
              ? 'Site view'
              : 'Original page'
            : S.virtual
              ? 'Local draft'
              : S.status,
        ),
      ) +
      '</span></div><span class="dbs-save-status" data-save-status role="status"></span><div class="dbs-header-language">' +
      ui('language') +
      languageSelect() +
      '</div><div class="dbs-top-actions">' +
      b('save', 'Save draft', readOnly ? 'disabled' : '') +
      b('done', 'Done', '', 'dbs-primary') +
      '</div></header><div class="dbs-toolbar"><div>' +
      icon('undo', ui('undo'), 'Undo') +
      icon('redo', ui('redo'), 'Redo') +
      '<span class="dbs-toolbar-divider"></span><span class="dbs-page-location">' +
      ui('page') +
      escape(
        t(
          readOnly
            ? C.viewArea
              ? 'Viewing this site layout. Existing posts remain clickable.'
              : 'Your current page stays in view.'
            : 'Editing this page only',
        ),
      ) +
      '</span></div><div class="dbs-devices">' +
      ['desktop', 'tablet', 'mobile']
        .map(
          (device, i) =>
            '<button class="' +
            (S.device === device ? 'active' : '') +
            '" data-action="device" data-device="' +
            device +
            '" title="' +
            escape(t(['Desktop', 'Tablet', 'Mobile'][i])) +
            '" aria-label="' +
            escape(t(['Desktop', 'Tablet', 'Mobile'][i])) +
            '">' +
            ui(device) +
            '</button>',
        )
        .join('') +
      '<span data-size-label></span></div><div>' +
      b('preview', 'Preview', '', 'dbs-preview-button') +
      '</div></div><div class="dbs-workspace"><main class="dbs-stage"><div class="dbs-stage-note"><span>' +
      escape(
        t(
          readOnly
            ? C.viewArea
              ? 'Click an existing post/page to edit it, or choose Edit this view for the whole layout.'
              : 'Click an existing post or page in the preview to edit it.'
            : 'Select a card for controls. Use the gear or double-click to edit; the red X removes it. Undo restores it.',
        ),
      ) +
      '</span><span data-preview-loading></span></div><div class="dbs-canvas-scroll"><div class="dbs-frame-holder"><iframe id="dbs-frame" title="' +
      escape(
        t(readOnly ? (C.viewArea ? 'Site view' : 'Original page') : 'Preview'),
      ) +
      '" sandbox="allow-same-origin' +
      (readOnly ? ' allow-scripts' : '') +
      '" referrerpolicy="same-origin"></iframe></div>' +
      (!readOnly || C.canPrepare
        ? '<button class="dbs-add-row" data-action="add-section">+ ' +
          escape(t('Columns / section')) +
          '</button>'
        : '') +
      '</div></main><aside id="dbs-library-panel" class="dbs-left" aria-label="' +
      escape(t('Studio tools')) +
      '"><div class="dbs-panel-head"><strong data-panel-title></strong>' +
      xIcon('close-panel', 'Close panel') +
      '</div><div class="dbs-library" data-library></div></aside><aside id="dbs-inspector-panel" class="dbs-right" aria-label="' +
      escape(t('Module settings')) +
      '"><div class="dbs-panel-head">' +
      b('library', 'Back to tools', '', 'dbs-sidebar-back') +
      xIcon('close-panel', 'Close panel') +
      '</div><div class="dbs-inspector-tabs">' +
      ['content', 'design', 'document']
        .map(
          (v) =>
            '<button data-action="inspector" data-inspector="' +
            v +
            '" class="' +
            (S.inspector === v ? 'active' : '') +
            '">' +
            escape(t(v[0].toUpperCase() + v.slice(1))) +
            '</button>',
        )
        .join('') +
      '</div><div data-inspector-body class="dbs-inspector"></div></aside><nav class="dbs-sidebar-nav" aria-label="' +
      escape(t('Studio tools')) +
      '">' +
      [
        ['tools', 'Tools'],
        ['content', 'Content'],
        ['modules', 'Elements'],
        ['templates', 'Templates'],
        ['images', 'Images'],
        ['check', 'Review'],
        ['history', 'History'],
        ['settings', 'Settings'],
      ]
        .map(
          ([key, label]) =>
            '<button type="button" data-action="panel" data-panel="' +
            key +
            '" data-menu-tone="' +
            menuTone(key) +
            '" title="' +
            escape(t(label)) +
            '">' +
            ui(key) +
            '<span>' +
            escape(t(label)) +
            '</span></button>',
        )
        .join('') +
      '<button type="button" data-action="toggle-panel" aria-controls="dbs-library-panel dbs-inspector-panel">' +
      ui('tools') +
      '<span data-panel-toggle-label></span></button></nav></div><footer class="dbs-statusbar"><span>' +
      ui('check') +
      escape(t('No automatic server saving. Save or publish explicitly.')) +
      '</span><span data-node-count></span></footer></div>';
    renderLeft();
    syncPanel();
    if (S.doc) {
      renderInspector();
      bindDropTargets();
      startDesigner();
      updatePreview();
    } else mountSourcePreview();
    status();
    resizeObserver?.disconnect();
    resizeObserver = new ResizeObserver(resizeFrame);
    resizeObserver.observe($('.dbs-stage'));
  }
  function renderLeft() {
    const el = $('[data-library]');
    if (!el) return;
    const labels = {
      tools: 'Tools',
      content: 'Content',
      modules: 'Elements',
      rows: 'Rows',
      templates: 'Templates',
      structure: 'Structure',
      images: 'Images',
      check: 'Content review',
      history: 'Version history',
      settings: 'Settings',
      links: 'Links & sources',
    };
    const title = $('[data-panel-title]');
    if (title) {
      title.textContent = t(labels[S.tab] || 'Tools');
      title.closest('.dbs-panel-head').dataset.menuTone = menuTone(S.tab);
    }
    syncPanel();
    if (S.tab === 'notes') {
      renderNotes(el);
      return;
    }
    if (S.tab === 'tools') {
      renderTools(el);
      return;
    }
    if (S.tab === 'templates') {
      renderTemplates(el);
      return;
    }
    if (S.tab === 'images') {
      renderImages(el);
      return;
    }
    if (S.tab === 'check') {
      renderReview(el);
      return;
    }
    if (S.tab === 'settings') {
      el.innerHTML =
        (S.doc ? palettePicker() : '') +
        '<h3>' +
        escape(t('Interface language')) +
        '</h3>' +
        languageSelect() +
        '<div class="dbs-settings-info"><h3>' +
        escape(t('Save behavior')) +
        '</h3><p>' +
        escape(
          t(
            'Changes stay in this browser until you press Save draft or Publish.',
          ),
        ) +
        '</p></div>' +
        (S.doc
          ? b('document-settings', 'Page settings', '', 'dbs-wide') +
            (S.editUrl
              ? '<a class="dbs-ui-btn dbs-wide" target="_blank" rel="noopener" href="' +
                escape(S.editUrl) +
                '">' +
                escape(t('Post settings')) +
                '</a>'
              : '') +
            b('export', 'Export JSON', '', 'dbs-wide') +
            b('import', 'Import JSON', '', 'dbs-wide') + b('package-export', 'Export design package', '', 'dbs-wide') + b('package-import', 'Import design package', '', 'dbs-wide')
          : '');
      return;
    }
    if (!S.doc) {
      el.innerHTML =
        '<p class="digibl-helper">' +
        escape(
          t(
            C.viewArea
              ? 'This is a site view, not a WordPress Page. Click an existing post/page to edit it, or edit the whole view layout.'
              : 'Click an existing post or page in the preview to edit it, or create new content.',
          ),
        ) +
        '</p>' +
        (C.canPrepare
          ? b('start-page', 'Edit this page', '', 'dbs-primary dbs-wide')
          : '') +
        (C.viewArea && C.canEditView
          ? b(
              'edit-view',
              'Edit ' + (C.viewLabel || 'site view') + ' layout',
              '',
              'dbs-primary dbs-wide',
            )
          : '') +
        (C.nativeEditUrl
          ? '<a class="dbs-ui-btn dbs-wide" target="_blank" rel="noopener" href="' +
            escape(C.nativeEditUrl) +
            '">' +
            escape(t('Open WordPress editor')) +
            '</a>'
          : '') +
        b('new', 'New article', '', 'dbs-wide') +
        b('new-blank', 'New page', '', 'dbs-wide');
      return;
    }
    if (S.tab === 'structure' && window.DIGIBLWorkflow) {
      window.DIGIBLWorkflow.renderStructure(el);
      return;
    }
    if (S.tab === 'content') {
      renderContentMap(el);
      return;
    }
    if (S.tab === 'links') {
      renderLinks(el);
      return;
    }
    if (S.tab === 'history') {
      renderSavedHistory(el);
      return;
    }
    if (S.tab === 'modules') {
      el.innerHTML =
        '<div class="dbs-library-tools"><input type="search" data-module-search placeholder="' +
        escape(t('Search modules…')) +
        '" value="' +
        escape(S.query) +
        '">' +
        selectHTML(
          'data-module-group',
          [
            'All',
            ...new Set(
              Object.values(C.modules)
                .filter((m) => !m.internal)
                .map((m) => m.group),
            ),
          ],
          S.group,
        ) +
        '</div><div class="dbs-layout-shortcuts">' +
        b('tab', 'Rows', 'data-tab="rows"') +
        b('tab', 'Structure', 'data-tab="structure"') +
        '</div><div class="dbs-module-grid" data-module-grid></div>';
      renderModuleGrid();
    } else if (S.tab === 'rows') {
      el.innerHTML =
        '<p class="digibl-helper">' +
        escape(
          t('Drag a row onto the page. Each column holds its own modules.'),
        ) +
        '</p><div class="dbs-row-presets">' +
        [
          [100],
          [50, 50],
          [33.3333, 33.3333, 33.3334],
          [25, 25, 25, 25],
          [66.6667, 33.3333],
          [33.3333, 66.6667],
          [25, 50, 25],
          [16.6667, 16.6667, 16.6667, 16.6667, 16.6666, 16.6666],
        ]
          .map(
            (values) =>
              '<button type="button" data-action="add-row" data-preset-row="' +
              values.join(',') +
              '" title="' +
              escape(t('Drag row')) +
              '"><span class="dbs-row-mini">' +
              values.map((v) => '<i style="flex:' + v + '"></i>').join('') +
              '</span><span>' +
              values.map((v) => Math.round(v) + '%').join(' / ') +
              '</span></button>',
          )
          .join('') +
        '</div>';
    } else {
      el.innerHTML =
        '<p class="digibl-helper">' +
        escape(t('Drag modules into the page or use the + button.')) +
        '</p><div class="dbs-outline">' +
        outline(S.doc.nodes) +
        '</div><div data-drop-root class="dbs-root-drop">+ ' +
        escape(t('Add module')) +
        '</div>';
    }
    bindDrags(el);
    highlight();
  }
  function renderBindings(el, n) {
    const fields = C.modules[n.type].fields.filter(
      (f) =>
        ['text', 'url', 'image'].includes(f.type) &&
        !['metaKey', 'code', 'html'].includes(f.key),
    );
    if (!fields.length || S.mode === 'content') return;
    const details = document.createElement('details');
    details.className = 'dbs-design-group';
    details.innerHTML =
      '<summary>' +
      escape(t('Dynamic sources')) +
      '</summary><p class="digibl-helper">' +
      escape(
        t(
          'Bind a field to the current post. Static values remain available when you disconnect it.',
        ),
      ) +
      '</p>';
    fields.forEach((field) => {
      const binding = n.bindings?.[field.key] || {
          source: '',
          metaKey: '',
          fallback: '',
          before: '',
          after: '',
        },
        box = document.createElement('div');
      box.className = 'dbs-binding-field';
      box.innerHTML =
        '<label>' +
        escape(t(field.label)) +
        selectHTML(
          'data-binding-source',
          [
            { value: '', label: 'Static value' },
            'post-title',
            'post-excerpt',
            'post-url',
            'post-date',
            'modified-date',
            'post-id',
            'author-name',
            'site-title',
            'site-description',
            'featured-image',
            'custom-field',
            'row-field',
          ],
          binding.source,
        ) +
        '</label>' +
        (binding.source
          ? '<label>' +
            escape(t('Public custom field key')) +
            '<input data-binding-key="metaKey" value="' +
            escape(binding.metaKey) +
            '"></label><label>' +
            escape(t('Fallback text')) +
            '<input data-binding-key="fallback" value="' +
            escape(binding.fallback) +
            '"></label>'
          : '');
      box.querySelector('[data-binding-source]').onchange = (e) => {
        mutate(() => {
          n.bindings = n.bindings || {};
          if (e.target.value)
            n.bindings[field.key] = { ...binding, source: e.target.value };
          else delete n.bindings[field.key];
        });
        details.remove();
        renderBindings(el, n);
        el.querySelectorAll('details.dbs-design-group').forEach(
          (d) => (d.open = true),
        );
      };
      const keyInput = box.querySelector('[data-binding-key=metaKey]');
      if (
        keyInput &&
        binding.source === 'custom-field' &&
        C.nativeFields?.length
      ) {
        const list = document.createElement('datalist');
        list.id = 'dbs-native-keys-' + uid();
        list.innerHTML = C.nativeFields
          .filter((d) => d.type !== 'repeater')
          .map(
            (d) =>
              '<option value="' +
              escape(d.key) +
              '">' +
              escape(d.label) +
              '</option>',
          )
          .join('');
        keyInput.setAttribute('list', list.id);
        box.append(list);
      }
      box
        .querySelectorAll('[data-binding-key]')
        .forEach(
          (input) =>
            (input.oninput = () =>
              mutate(
                () =>
                  (n.bindings[field.key][input.dataset.bindingKey] =
                    input.value),
                true,
              )),
        );
      details.append(box);
    });
    el.append(details);
  }
  function moduleTone(type) {
    return (
      'dbs-tone-' +
      String(C.modules[type]?.group || 'Basic')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
    );
  }
  function renderModuleGrid() {
    const el = $('[data-module-grid]');
    if (!el) return;
    const modules = Object.entries(C.modules).filter(
      ([k, v]) =>
        !v.internal &&
        (!S.doc.settings.component || C.componentTypes.includes(k)) &&
        (S.group === 'All' || v.group === S.group) &&
        (t(v.label) + ' ' + v.label)
          .toLowerCase()
          .includes(S.query.toLowerCase()),
    );
    el.innerHTML = modules.length
      ? modules
          .map(
            ([key, v]) =>
              '<button type="button" draggable="true" data-module="' +
              key +
              '" data-action="add" data-group="' +
              escape(String(v.group || 'Basic').toLowerCase()) +
              '" title="' +
              escape(v.description || t(v.label)) +
              '"><span class="dbs-module-icon ' +
              moduleTone(key) +
              '">' +
              window.DIGIBLStudioUI.moduleIcon(key) +
              '</span><span>' +
              escape(t(v.label)) +
              '</span><small>+</small></button>',
          )
          .join('')
      : '<p>' + escape(t('No matching modules.')) + '</p>';
    bindDrags(el);
  }
  function outline(nodes, depth = 0) {
    return nodes
      .map(
        (n) =>
          '<div class="dbs-outline-item" data-outline-id="' +
          escape(n.id) +
          '" draggable="true" style="--depth:' +
          depth +
          '"><button type="button" data-action="select" data-id="' +
          escape(n.id) +
          '"><span class="dbs-outline-icon ' +
          moduleTone(n.type) +
          '">' +
          window.DIGIBLStudioUI.moduleIcon(n.type) +
          '</span><span>' +
          escape(
            n.style.label ||
              n.props.title ||
              n.props.text ||
              t(C.modules[n.type].label),
          ).slice(0, 140) +
          '</span></button></div>' +
          outline(n.children, depth + 1),
      )
      .join('');
  }
  function selectNode(id) {
    const at = find(id);
    if (!at) return;
    if (
      S.mode === 'content' &&
      !window.DIGIBLBlueprint.fields(at.node, C.modules).length
    ) {
      const nested = window.DIGIBLBlueprint.entries(
        { nodes: at.node.children },
        C.modules,
      )[0];
      if (!nested) return;
      id = nested.id;
    }
    S.selected = id;
    S.inspector = 'content';
    showInspector();
    renderInspector();
    highlight();
  }
  function showElementSettings(id) {
    if (window.DIGIBLCardEditor?.supported.includes(find(id)?.node.type)) {
      showCardEditor(id);
      return;
    }
    if (!find(id)) return;
    designer?.flush();
    selectCanvas(id, 'content');
    const panel = document.getElementById('dbs-inspector-panel');
    if (!panel) return;
    const parent = panel.parentNode,
      next = panel.nextSibling;
    const modal = dialog(
      '<h2>' +
        escape(t('Element settings')) +
        '</h2><p class="digibl-helper">' +
        escape(t('Edits stay in this draft until Save draft or Publish.')) +
        '</p><div data-element-settings></div><button type="button" class="dbs-ui-btn dbs-primary" data-settings-done>' +
        escape(t('Done')) +
        '</button>',
      { wide: true, parent: root },
    );
    modal.classList.add('dbs-settings-dialog');
    modal.querySelector('[data-element-settings]').append(panel);
    modal.addEventListener(
      'dbs:close',
      () => {
        if (parent.isConnected) {
          parent.insertBefore(panel, next?.parentNode === parent ? next : null);
          renderInspector();
        }
      },
      { once: true },
    );
    modal.querySelector('[data-settings-done]').onclick = () => closeDialog();
    renderInspector();
  }
  function selectCanvas(id, context = 'content') {
    const at = find(id);
    if (!at) return;
    S.selected = id;
    S.inspector = context === 'text' ? 'design' : 'content';
    showInspector();
    renderInspector();
    highlight();
  }
  function highlight() {
    const frame = $('#dbs-frame');
    try {
      frame?.contentDocument
        ?.querySelectorAll('[data-dbs-node]')
        .forEach((n) =>
          n.classList.toggle(
            'dbs-selected',
            !S.preview && n.dataset.dbsNode === S.selected,
          ),
        );
    } catch (e) {}
    $$('[data-outline-id]').forEach((n) =>
      n.classList.toggle('active', n.dataset.outlineId === S.selected),
    );
    let count = 0;
    walk(S.doc?.nodes, () => count++);
    const el = $('[data-node-count]');
    if (el) el.textContent = t('Modules') + ': ' + count;
    designer?.redraw();
  }
  function showInspector() {
    $('.dbs-app')?.classList.add('dbs-show-inspector');
    setPanelOpen(true);
  }
  function showLibrary() {
    $('.dbs-app')?.classList.remove('dbs-show-inspector');
    setPanelOpen(true);
  }
  function commitLayout(result, label = 'Change layout', keepLibrary = false) {
    mutate(
      () => {
        S.doc = result.doc;
        S.selected = result.selected;
      },
      false,
      { outline: true, label },
    );
    if (!keepLibrary) showInspector();
    renderInspector();
  }
  function addNode(type) {
    const at = find(S.selected),
      where =
        at && C.modules[at.node.type].container
          ? 'inside'
          : at
            ? 'after'
            : 'append';
    commitLayout(
      window.DIGIBLLayout.insert(
        S.doc,
        { type },
        { target: at?.node.id || null, where },
        defaultNode,
      ),
      'Add ' + (C.modules[type]?.label || type),
    );
  }
  function addRow(values) {
    const at = find(S.selected);
    commitLayout(
      window.DIGIBLLayout.insert(
        S.doc,
        { row: values },
        {
          target: at?.node.id || null,
          where:
            at && at.node.type === 'column'
              ? 'inside'
              : at
                ? 'after'
                : 'append',
        },
        defaultNode,
      ),
      'Add row',
    );
  }
  function reorder(id, direction) {
    const at = find(id);
    if (!at) return;
    const next = at.index + direction;
    if (next < 0 || next >= at.list.length) return;
    commitLayout(
      window.DIGIBLLayout.insert(
        S.doc,
        { id },
        { target: at.list[next].id, where: direction < 0 ? 'before' : 'after' },
        defaultNode,
      ),
      'Move ' + (C.modules[at.node.type]?.label || 'module'),
    );
  }
  function removeNode(id) {
    const at = find(id);
    if (!at) return;
    designer?.flush();
    if (S.mode === 'content') setMode('design');
    commitLayout(
      window.DIGIBLLayout.remove(S.doc, id),
      'Remove ' + (C.modules[at?.node?.type]?.label || 'module'),
    );
  }
  function duplicate(id) {
    const at = find(id);
    commitLayout(
      window.DIGIBLLayout.duplicate(S.doc, id, defaultNode, uid),
      'Duplicate ' + (C.modules[at?.node?.type]?.label || 'module'),
    );
  }
  function bindDrags(el) {
    el.querySelectorAll('[draggable=true]').forEach((item) => {
      // Pointer gestures own dragging across the sidebar and preview iframe.
      item.draggable = false;
      item.ondragstart = (e) => {
        const data = item.dataset.module
          ? { type: item.dataset.module }
          : { id: item.dataset.outlineId };
        e.dataTransfer.setData('application/dbs', JSON.stringify(data));
        e.dataTransfer.effectAllowed = data.id ? 'move' : 'copy';
      };
    });
    el.querySelectorAll('[data-outline-id]').forEach((item) => {
      item.ondragover = (e) => {
        e.preventDefault();
        item.classList.add('is-drop');
      };
      item.ondragleave = () => item.classList.remove('is-drop');
      item.ondrop = (e) => {
        e.preventDefault();
        item.classList.remove('is-drop');
        const box = item.getBoundingClientRect();
        dropData(
          e,
          item.dataset.outlineId,
          e.clientY > box.top + box.height / 2 ? 'after' : 'before',
        );
      };
    });
    const rootDrop = el.querySelector('[data-drop-root]');
    if (rootDrop) {
      rootDrop.ondragover = (e) => e.preventDefault();
      rootDrop.ondrop = (e) => {
        e.preventDefault();
        dropData(e, null, 'append');
      };
    }
  }
  function dropPayload(data, placement) {
    const keepLibrary = S.tab === 'structure' && !$('.dbs-app')?.classList.contains('dbs-show-inspector');
    const commitDrop = (result, label) => {
      if (JSON.stringify(result.doc) === JSON.stringify(S.doc)) return;
      // An explicit drag can change layout even when content mode was selected.
      S.mode = 'design';
      $('.dbs-app')?.classList.remove('dbs-content-mode');
      commitLayout(result, label, keepLibrary);
    };
    if (data.template) {
      const template =
        C.templates.find((x) => x.id === data.template) ||
        S.templates.find((x) => x.id === data.template);
      if (!template) return;
      const incoming = docFromTemplate(template);
      let result = { doc: S.doc, selected: S.selected };
      for (const node of incoming.nodes) {
        result = window.DIGIBLLayout.insert(
          result.doc,
          { node },
          placement,
          defaultNode,
        );
        placement = { target: result.selected, where: 'after' };
      }
      commitDrop(result, 'Insert template');
      return;
    }
    commitDrop(
      window.DIGIBLLayout.insert(S.doc, data, placement, defaultNode),
      'Move or add module',
    );
  }
  function dropData(e, target, where) {
    const raw = e.dataTransfer?.getData('application/dbs') || '';
    if (!raw) return false;
    try {
      const data = JSON.parse(raw);
      dropPayload(data, { target, where });
      return true;
    } catch (error) {
      toast(t('This item cannot be dropped here.'), true);
      return false;
    }
  }
  function bindDropTargets() {
    const scroll = $('.dbs-canvas-scroll');
    scroll.ondragover = (e) => e.preventDefault();
    scroll.ondrop = (e) => {
      e.preventDefault();
      dropData(e, null, 'append');
    };
  }
  function designSettings() {
    return (
      '<details class="dbs-design-group"><summary>' +
      escape(t('Typography & breakpoints')) +
      '</summary>' +
      [
        ['bodySize', 'Body font size (pt)', 0, 24],
        ['lineHeight', 'Line height', 0, 3],
        ['bodyFont', 'Body font attachment ID', 0, 2147483647],
        ['titleFont', 'Heading font attachment ID', 0, 2147483647],
        ['mobileBreakpoint', 'Mobile maximum width', 320, 900],
        ['tabletBreakpoint', 'Tablet maximum width', 480, 1600],
      ]
        .map(
          ([key, label, min, max]) =>
            '<label>' +
            escape(t(label)) +
            '<input type="number" step="any" data-setting="' +
            key +
            (key === 'bodySize' ? '" data-font-unit="pt' : '') +
            '" min="' +
            min +
            '" max="' +
            max +
            '" value="' +
            escape(key === 'bodySize' ? window.DIGIBLCompactType.toPoints(S.doc.settings[key] ?? 0) : S.doc.settings[key] ?? 0) +
            '">' +
            (['bodyFont', 'titleFont'].includes(key)
              ? b('pick-font', 'Choose font', 'data-font-key="' + key + '"')
              : '') +
            '</label>',
        )
        .join('') +
      '<p class="digibl-helper">' +
      escape(
        t(
          'Upload local WOFF/WOFF2 fonts in WordPress Media as an administrator. Enter the attachment ID. Zero keeps the default font.',
        ),
      ) +
      '</p></details>'
    );
  }
  function globalTokenOptions() {
    const labels = {
      accent: 'Accent',
      ink: 'Text / ink',
      surface: 'Surface',
      soft: 'Soft surface',
      border: 'Border',
      highlight: 'Highlight',
    };
    return [
      { value: '', label: 'Custom colour' },
      ...Object.keys(C.globalColors || {}).map((key) => ({
        value: key,
        label: 'Global · ' + (labels[key] || key),
      })),
    ];
  }
  function colourDesignControl(n, colorKey, tokenKey, label) {
    return (
      '<label>' +
      escape(t(label)) +
      selectHTML(
        'data-style="' + tokenKey + '"',
        globalTokenOptions(),
        n.style[tokenKey] || '',
      ) +
      '<span class="dbs-colour-control"><input type="color" data-style="' +
      colorKey +
      '" value="' +
      escape(n.style[colorKey] || '#ffffff') +
      '">' +
      b('clear-style', 'Reset', 'data-style-key="' + colorKey + '"') +
      '</span></label>'
    );
  }

  function cardMedia(parent, type, done) {
    if (!C.canUpload || !window.wp?.media) {
      toast(t('Media access is unavailable.'), true);
      return;
    }
    const origin = document.activeElement,
      suspended = [...document.querySelectorAll('dialog[open]')];
    suspended
      .slice()
      .reverse()
      .forEach((d) => d.close());
    const picker = wp.media({
      title: t(type === 'audio' ? 'Choose audio' : 'Choose an image'),
      button: { text: t('Use selected file') },
      library: { type },
      multiple: false,
    });
    picker.on('select', () => {
      const item = picker.state().get('selection').first().toJSON();
      if (!parent.isConnected) return;
      done({
        id: Number(item.id) || 0,
        attachmentId: Number(item.id) || 0,
        url: item.url,
        alt: item.alt || '',
        caption: String(item.caption || '').replace(/<[^>]*>/g, ''),
        name: item.title || item.filename || '',
      });
    });
    picker.on('close', () => {
      for (const d of suspended) {
        if (d.isConnected && !d.open) d.showModal();
      }
      if (origin?.isConnected) origin.focus({ preventScroll: true });
    });
    picker.open();
  }
  function showCardEditor(...args) {
    return editorServices.visualStudios.showCardEditor(...args);
  }

  function renderInspector() {
    clearEditors();
    const el = $('[data-inspector-body]');
    if (!el) return;
    $$('.dbs-inspector-tabs button').forEach((b) =>
      b.classList.toggle('active', b.dataset.inspector === S.inspector),
    );
    if (S.inspector === 'document') {
      el.innerHTML =
        '<h3>' +
        escape(t('Document')) +
        '</h3>' +
        visualStudioLaunches('document') +
        palettePicker() +
        '<label>' +
        escape(t('Editorial style')) +
        selectHTML(
          'data-setting=skin',
          ['classic', 'studio', 'press'],
          S.doc.settings.skin,
        ) +
        '</label>' +
        [
          ['accent', 'Accent colour'],
          ['paper', 'Paper colour'],
        ]
          .map(
            ([key, label]) =>
              '<label>' +
              escape(t(label)) +
              '<span class="dbs-colour-control"><input type="color" data-setting="' +
              key +
              '" value="' +
              escape(S.doc.settings[key] || '#ffffff') +
              '">' +
              b('clear-setting', 'Reset', 'data-setting-key="' + key + '"') +
              '</span></label>',
          )
          .join('') +
        '<label>' +
        escape(t('Title')) +
        '<input data-doc-field="title" value="' +
        escape(S.doc.title) +
        '"></label><label>' +
        escape(t('Standfirst')) +
        '<textarea rows="4" data-doc-field="excerpt">' +
        escape(S.doc.excerpt) +
        '</textarea></label><label>' +
        escape(t('Colour')) +
        selectHTML(
          'data-setting="tone"',
          ['sky', 'lavender', 'mint', 'rose', 'sand', 'ink'],
          S.doc.settings.tone,
        ) +
        '</label><label>' +
        escape(t('Font style')) +
        selectHTML(
          'data-setting="font"',
          ['editorial', 'modern'],
          S.doc.settings.font,
        ) +
        '</label><label>' +
        escape(t('Maximum width')) +
        '<input type="number" min="640" max="1440" data-setting="width" value="' +
        escape(S.doc.settings.width) +
        '"></label>' +
        '<label>' + escape(t('Content language (for example bs or de-CH)')) + '<input data-setting="contentLanguage" value="' + escape(S.doc.settings.contentLanguage || '') + '" maxlength="35"></label>' +
        '<label>' + escape(t('Search description')) + '<textarea data-setting="metaDescription" maxlength="300">' + escape(S.doc.settings.metaDescription || '') + '</textarea></label>' +
        designSettings() +
        '<label class="dbs-check"><input type="checkbox" data-setting="canvas" ' +
        (S.doc.settings.canvas ? 'checked' : '') +
        '> ' +
        escape(t('Full-width canvas')) +
        '</label><p class="digibl-helper">' +
        escape(t('Keep theme header and footer')) +
        ': ' +
        escape(t('Full-width canvas')) +
        ' = OFF.</p>' +
        b('save-template', 'Save as template') +
        '<p class="digibl-helper">' +
        escape(
          t('The published page stays unchanged until you publish again.'),
        ) +
        '</p>';
      return;
    }
    const at = find(S.selected);
    if (!at) {
      el.innerHTML =
        '<div class="dbs-empty-inspector"><span>↖</span><p>' +
        escape(t('Select a module to edit its fields.')) +
        '</p></div>';
      return;
    }
    const n = at.node;
    if (n.style.globalStyle) n.style = window.DIGIBLGlobalStyles.resolve(n.style);
    if (n.type === 'component' && S.inspector === 'content') {
      el.innerHTML =
        '<h3>' +
        escape(t('Linked component')) +
        '</h3><div class="dbs-node-actions">' +
        icon('up', '↑', 'Move up') +
        icon('down', '↓', 'Move down') +
        icon('duplicate', '⧉', 'Duplicate') +
        xIcon('remove', 'Remove') +
        '</div><div data-component-inspector></div>';
      renderComponentInspector(
        el.querySelector('[data-component-inspector]'),
        n,
      );
      return;
    }
    if (S.mode === 'content' && S.inspector === 'content') {
      renderContentInspector(el, n);
      if (window.DIGIBLCardEditor?.supported.includes(n.type))
        el.insertAdjacentHTML(
          'afterbegin',
          b('edit-card', 'Edit card — all options', '', 'dbs-primary dbs-wide'),
        );
      return;
    }
    el.innerHTML =
      '<div class="dbs-inspector-heading"><span class="dbs-inspector-module-icon ' +
      moduleTone(n.type) +
      '">' +
      window.DIGIBLStudioUI.moduleIcon(n.type) +
      '</span><h3>' +
      escape(t(C.modules[n.type].label)) +
      '</h3></div><div class="dbs-node-actions">' +
      icon('up', '↑', 'Move up') +
      icon('down', '↓', 'Move down') +
      icon('duplicate', '⧉', 'Duplicate') +
      xIcon('remove', 'Remove') +
      '</div><div class="dbs-node-clipboard">' +
      b('copy-node', 'Copy module') +
      b('paste-node', 'Paste module') +
      b('save-selection', 'Save section') +
      b('notes', 'Notes') + b('display-rules', 'Display rules') + b('package-section', 'Export section with resources') + (['loop','posts'].includes(n.type) ? b('loop-builder', 'Loop Builder') : '') +
      '</div><div data-fields></div>';
    const fields = $('[data-fields]');
    if (
      S.inspector === 'content' &&
      window.DIGIBLCardEditor?.supported.includes(n.type)
    )
      fields.insertAdjacentHTML(
        'beforebegin',
        b('edit-card', 'Edit card — all options', '', 'dbs-primary dbs-wide'),
      );
    if (S.inspector === 'design') {
      fields.innerHTML =
        visualStudioLaunches('node', n) +
        responsiveDesign(n) +
        gridPlacement(n) +
        gridControls(n) +
        colourDesignControl(
          n,
          'background',
          'backgroundToken',
          'Background colour',
        ) +
        colourDesignControl(n, 'textColor', 'textColorToken', 'Text colour') +
        colourDesignControl(
          n,
          'borderColor',
          'borderColorToken',
          'Border colour',
        ) +
        '<div class="dbs-two-fields">' +
        [
          ['borderWidth', 'Border width', 12],
          ['radius', 'Corner radius', 100],
        ]
          .map(
            ([key, label, max]) =>
              '<label>' +
              escape(t(label)) +
              '<input type="number" data-style="' +
              key +
              '" min="0" max="' +
              max +
              '" value="' +
              Number(n.style[key] || 0) +
              '"></label>',
          )
          .join('') +
        '</div><label>' +
        escape(t('Shadow')) +
        selectHTML(
          'data-style="shadow"',
          ['none', 'soft', 'strong'],
          n.style.shadow || 'none',
        ) +
        '</label>' +
        advancedDesign(n);
      return;
    }
    if (C.modules[n.type].description) {
      fields.innerHTML =
        '<p class="digibl-helper">' +
        escape(t(C.modules[n.type].description)) +
        '</p>';
    }
    C.modules[n.type].fields
      .filter((field) => !field.hidden)
      .forEach((field) =>
        renderField(fields, field, n.props[field.key], field.key, n),
      );
    if (n.type === 'section')
      fields.insertAdjacentHTML('beforeend', gridControls(n));
    renderBindings(fields, n);
  }
  function valueAt(n, path) {
    return path.split('.').reduce((a, k) => a?.[k], n.props);
  }
  function setAt(n, path, value) {
    const keys = path.split('.');
    let obj = n.props;
    for (let i = 0; i < keys.length - 1; i++) obj = obj[keys[i]];
    obj[keys[keys.length - 1]] = value;
  }
  function updateField(n, path, value) {
    if (n.type === 'section' && path === 'layout') {
      if (n.props.layout === value) return;
      mutate(
        () => {
          n.props.layout = value;
          if (value === 'flex') n.props.gridMode = 'legacy';
        },
        false,
        { label: 'Change layout mode' },
      );
      renderInspector();
      return;
    }

    if (n.type === 'section' && path === 'columns') {
      commitLayout(
        window.DIGIBLLayout.resizeColumns(S.doc, n.id, Number(value), defaultNode),
        'Change column count',
      );
      return;
    }
    if (
      n.type === 'section' &&
      path === 'ratio' &&
      n.props.structure === 'columns'
    ) {
      const values =
        Number(n.props.columns) === 2 && value !== 'equal'
          ? value === 'wide-left'
            ? [66.6667, 33.3333]
            : [33.3333, 66.6667]
          : Array(Number(n.props.columns)).fill(100 / Number(n.props.columns));
      commitLayout(
        window.DIGIBLLayout.resizeWeights(S.doc, n.id, values),
        'Change column ratio',
      );
      return;
    }
    mutate(() => {
      const previous = valueAt(n, path);
      setAt(n, path, value);
      if (path === 'textAlign') {
        n.style.align = value;
        n.style.alignExplicit = true;
        for (const part of Object.values(n.style.typography || {}))
          if (part && typeof part === 'object') delete part.align;
      }
      if (
        ((n.type === 'hero' && path === 'title') ||
          (n.type === 'masthead' && path === 'name')) &&
        S.doc.title === previous
      ) {
        S.doc.title = value;
        const title = $('[data-document-title]');
        if (title) title.value = value;
      }
    }, true);
  }

  function imageLayout(img = {}) {
    return {
      ratio: img.ratio || '16/9',
      fit: img.fit || 'cover',
      x: Number(img.x ?? 50),
      y: Number(img.y ?? 50),
      sizeMode: img.sizeMode || 'inherit',
      width: Number(img.width ?? 100),
      maxWidth: Number(img.maxWidth ?? 0),
      frameHeight: Number(img.frameHeight ?? 0),
      align: img.align || 'center',
      zoom: Number(img.zoom ?? 100),
    };
  }

  function startDesigner() {
    if (!window.DIGIBLDesigner || !window.DIGIBLLayout) return;
    designer = window.DIGIBLDesigner.attach({
      root,
      frame: $('#dbs-frame'),
      model: window.DIGIBLLayout,
      css: C.designerCss || C.css.replace('frontend.css', 'designer.css'),
      t,
      getDocument: () => S.doc,
      getSelected: () => S.selected,
      isPreview: () => S.preview,
      isLocked: () => S.mode === 'content',
      label: (type) => C.modules[type]?.label || type,
      select: (id, context) => {
        selectCanvas(id, context);
        // Keep the tapped card and its gear/X reachable on narrow screens.
        if (window.innerWidth <= 780) setPanelOpen(false);
      },
      settings: showElementSettings,
      cardEditor: (node) => window.DIGIBLCardEditor?.supported.includes(node.type),
      imageBusy: (id) =>
        imageUploads.has(
          S.session +
            ':' +
            id +
            ':' +
            (find(id)?.node.type === 'masthead' ? 'logo' : 'image'),
        ),
      error: (message) => toast(message, true),
      drop: dropPayload,
      lock(value) {
        S.interaction = value;
        if (value) {
          editorServices.preview.cancelPreview();
        }
      },
      repaint: schedulePreview,
      resizeColumns(id, values) {
        commitLayout(
          window.DIGIBLLayout.resizeWeights(S.doc, id, values),
          'Resize columns',
        );
      },
      spacing(id, kind, value) {
        const n = find(id)?.node;
        if (!n) return;
        mutate(
          () => {
            if (kind === 'space') {
              n.style.space = value;
              n.style.customSpacing = true;
            } else n.props.padding = value;
          },
          false,
          { label: 'Adjust spacing' },
        );
        renderInspector();
      },
      action(action, id) {
        try {
          if (action === 'duplicate') duplicate(id);
          else if (action === 'remove') removeNode(id);
          else $('[data-action=' + action + ']')?.click();
        } catch (e) {
          toast(e.message, true);
        }
      },
      image(id) {
        const n = find(id)?.node,
          key = n?.type === 'masthead' ? 'logo' : 'image',
          session = S.session;
        if (!n || !n.props[key]) return;
        media(false, (items) => {
          if (items[0]) applyImage(id, key, items[0], session);
        });
      },
      async dropImage(id, file) {
        const n = find(id)?.node,
          key = n?.type === 'masthead' ? 'logo' : 'image';
        if (!n || !n.props[key]) return;
        return uploadIntoImage(id, key, file);
      },
      beginInline() {
        inlineSnapshot = {
          doc: clone(S.doc),
          dirty: S.dirty,
          selected: S.selected,
        };
        S.interaction = true;
        editorServices.preview.cancelPreview();
      },
      inlineChange(id, path, value) {
        const n = find(id)?.node;
        if (!n) return;
        const previous = n.props[path];
        n.props[path] = value;
        if (
          ((n.type === 'hero' && path === 'title') ||
            (n.type === 'masthead' && path === 'name')) &&
          S.doc.title === previous
        ) {
          S.doc.title = value;
          $('[data-document-title]').value = value;
        }
        S.generation++;
        S.dirty = true;
        persistLocal();
        status();
      },
      endInline(cancel) {
        S.interaction = false;
        if (inlineSnapshot) {
          if (cancel) {
            S.doc = inlineSnapshot.doc;
            S.dirty = inlineSnapshot.dirty;
            S.generation++;
            $('[data-document-title]').value = S.doc.title;
          } else if (
            JSON.stringify(inlineSnapshot.doc) !== JSON.stringify(S.doc)
          ) {
            S.undo.push(
              historyEntry(
                inlineSnapshot.doc,
                'Edit text',
                inlineSnapshot.selected,
              ),
            );
            if (S.undo.length > 70) S.undo.shift();
            S.redo = [];
            S.lastHistory = Date.now();
          }
          inlineSnapshot = null;
        }
        if (S.dirty) persistLocal();
        else
          try {
            localStorage.removeItem(localKey());
          } catch (e) {}
        renderInspector();
        if (S.mode === 'content') renderLeft();
        status();
        schedulePreview();
      },
    });
  }
  function imageIdentity(image) {
    return JSON.stringify([Number(image?.id) || 0, String(image?.url || '')]);
  }
  function applyImage(id, path, item, session, expected) {
    if (session !== S.session || !S.doc) return false;
    const current = find(id)?.node,
      previous = current && valueAt(current, path);
    if (
      !current ||
      !previous ||
      typeof previous !== 'object' ||
      (expected !== undefined && imageIdentity(previous) !== expected)
    )
      return false;
    mutate(
      () => setAt(current, path, { ...item, ...imageLayout(previous) }),
      false,
      { label: 'Replace image' },
    );
    selectCanvas(id, 'image');
    return true;
  }
  async function uploadIntoImage(id, path, file) {
    const n = find(id)?.node,
      current = n && valueAt(n, path),
      session = S.session,
      key = session + ':' + id + ':' + path;
    if (!n || !current) return false;
    if (imageUploads.has(key)) {
      toast(t('An image is already uploading to this frame.'));
      return false;
    }
    const expected = imageIdentity(current);
    imageUploads.set(key, { session });
    designer?.refresh();
    try {
      const result = await uploadImage(file);
      if (session !== S.session) return false;
      if (!applyImage(id, path, result.image, session, expected)) {
        toast(
          t(
            'The image is in the Media Library, but its original frame was removed or changed.',
          ),
        );
        return false;
      }
      toast(result.notice || t('Image added.'));
      return true;
    } catch (error) {
      if (session === S.session) toast(error.message, true);
      return false;
    } finally {
      imageUploads.delete(key);
      if (session === S.session) {
        designer?.refresh();
        status();
      }
    }
  }
  async function uploadImage(file) {
    if (!window.DIGIBLImageUpload)
      throw Error(t('Media upload tools are unavailable. Reload the editor.'));
    return window.DIGIBLImageUpload.upload(file, {
      canUpload: C.canUpload,
      mediaApi: C.mediaApi,
      nonce: C.nonce,
      ajaxUrl: C.mediaUpload?.url,
      uploadNonce: C.mediaUpload?.nonce,
      maxBytes: C.mediaUpload?.maxBytes,
      editorSupport: C.mediaUpload?.editorSupport,
      postId: S.id,
      t,
      onStatus: (message) => toast(message),
    });
  }
  async function uploadAudioBlob(blob, name) {
    if (!blob || !C.canUpload)
      throw new Error(
        t(
          'Your account cannot upload audio. Ask an administrator for media access.',
        ),
      );
    if (!C.mediaApi)
      throw new Error(t('Media upload endpoint is unavailable.'));
    const fileName = String(name || 'digiter-audio.wav')
        .replace(/[^a-zA-Z0-9_.-]/g, '-')
        .slice(0, 120),
      res = await fetch(C.mediaApi, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-WP-Nonce': C.nonce,
          'Content-Disposition': 'attachment; filename="' + fileName + '"',
          'Content-Type': 'audio/wav',
        },
        body: blob,
      }),
      raw = await res.text();
    let data = {};
    if (raw.trim()) {
      try {
        data = JSON.parse(raw);
      } catch (e) {
        throw new Error(
          t(
            'The server returned an invalid response while uploading the audio.',
          ) +
            ' HTTP ' +
            res.status,
        );
      }
    }
    if (!res.ok)
      throw new Error(
        data.message || t('Audio upload failed.') + ' HTTP ' + res.status,
      );
    const url = data.source_url || data.guid?.rendered || '';
    if (!data.id || !url)
      throw new Error(t('The uploaded WAV could not be added to the page.'));
    return { id: Number(data.id) || 0, url };
  }
  function media(multiple, callback) {
    if (!C.canUpload || !window.wp?.media) {
      toast(
        'Your account cannot upload images. Ask an administrator for media access.',
        true,
      );
      return;
    }
    const modal = document.getElementById('dbs-modal'),
      origin = focusRecord(document.activeElement);
    if (modal?.open) modal.close();
    const frame = wp.media({
      title: t(multiple ? 'Choose images' : 'Choose an image'),
      button: { text: t('Choose an image') },
      library: { type: 'image' },
      multiple,
    });
    frame.on('select', () => {
      const images = frame
        .state()
        .get('selection')
        .toJSON()
        .map((a) => ({
          id: a.id,
          url: a.url,
          alt: a.alt || '',
          caption: (a.caption || '').replace(/<[^>]*>/g, ''),
          ratio: '16/9',
          fit: 'cover',
          x: 50,
          y: 50,
          sizeMode: 'inherit',
          width: 100,
          maxWidth: 0,
          frameHeight: 0,
          align: 'center',
          zoom: 100,
        }));
      callback(images);
    });
    frame.on('close', () => {
      if (modal?.isConnected) {
        modal.showModal();
        restoreFocus(origin, modal);
      }
    });
    frame.open();
  }

  function showDone() {
    if (uploadsPending()) {
      toast(t('Wait until the image upload finishes.'), true);
      return;
    }
    designer?.flush();
    if (S.finishing || S.publishing) return;
    const exit = S.exitUrl || C.returnUrl || S.url,
      pendingPublication =
        !S.virtual && !!S.revision && S.revision !== S.publishedRevision;
    if (!S.doc || (!S.dirty && !S.interaction && !pendingPublication)) {
      S.exiting = true;
      window.location.assign(exit);
      return;
    }
    const el = dialog(
      '<h2>' +
        escape(t('Finish editing')) +
        '</h2><p>' +
        escape(
          t(
            S.doc.settings.component
              ? 'Publishing this master updates every linked instance. Own content is retained.'
              : 'Choose what to keep before returning to your original page.',
          ),
        ) +
        '</p><div class="dbs-done-actions">' +
        b(
          'finish-publish',
          S.status === 'publish' || S.status === 'private'
            ? 'Publish changes and exit'
            : 'Publish and exit',
          S.canPublish ? '' : 'disabled',
          'dbs-primary',
        ) +
        b('finish-save', 'Save draft and exit') +
        b('finish-discard', 'Discard changes and exit', '', 'dbs-danger') +
        b('finish-cancel', 'Continue editing') +
        '</div><p class="dbs-muted">' +
        escape(
          t(
            'Template recommendations never block publishing.',
          ),
        ) +
        '</p>',
    );
    el.querySelector('[data-action=finish-cancel]').onclick = () =>
      closeDialog();
    for (const action of ['publish', 'save', 'discard'])
      el.querySelector('[data-action=finish-' + action + ']').onclick = () =>
        finishEditing(action, el);
  }
  async function finishEditing(action, modal) {
    if (uploadsPending()) {
      toast(t('Wait until the image upload finishes.'), true);
      return;
    }
    if (S.finishing) return;
    S.finishing = true;
    root.inert = true;
    modal.inert = true;
    try {
      if (S.saving) await S.saving;
      if (action === 'discard') {
        if (S.savedThisSession) {
          if (S.creationToken || S.adoptionToken) {
            await api('documents/' + S.id, 'DELETE', {
              revision: S.revision,
              kind: S.adoptionToken ? 'adoption' : 'creation',
              token: S.adoptionToken || S.creationToken,
            });
          } else {
            const data = await api('documents/' + S.id, 'PUT', {
              revision: S.revision,
              doc: clone(S.baseline),
            });
            S.revision = data.revision;
            S.doc = normalize(data.doc);
          }
        }
        S.dirty = false;
      } else {
        await save(true);
        if (S.dirty) await save(true);
        if (S.dirty)
          throw new Error(t('Saving is still in progress. Please try again.'));
        if (action === 'publish') {
          if (!S.canPublish)
            throw new Error(t('You cannot publish this page.'));
          const data = await api('documents/' + S.id + '/publish', 'POST', {
            revision: S.revision,
            sourceRevision: S.sourceRevision,
          });
          S.url = data.url;
          S.status = data.status;
          S.baseline = clone(S.doc);
          S.sourceRevision = data.sourceRevision;
          S.savedThisSession = false;
          S.creationToken = '';
          S.adoptionToken = '';
        }
      }
      try {
        localStorage.removeItem(localKey());
        localStorage.removeItem(
          'dbs-recovery:' + C.adminUrl + ':' + C.user + ':new:' + C.returnUrl,
        );
      } catch (e) {}
      S.dirty = false;
      S.exiting = true;
      closeDialog();
      window.location.assign(S.exitUrl || C.returnUrl || S.url);
    } catch (e) {
      if (e.status === 409) S.conflict = true;
      persistLocal();
      toast(e.message, true);
    } finally {
      S.finishing = false;
      root.inert = false;
      if (modal.isConnected) modal.inert = false;
      status();
    }
  }
  function mountThemePreview(...args) {
    return editorServices.preview.mountThemePreview(...args);
  }
  function schedulePreview(...args) {
    return editorServices.preview.schedulePreview(...args);
  }
  function updatePreview(...args) {
    return editorServices.preview.updatePreview(...args);
  }
  function syncPanel() {
    const app = $('.dbs-app');
    if (!app) return;
    const open = S.panelOpen && !S.preview,
      inspector = app.classList.contains('dbs-show-inspector');
    app.classList.toggle('dbs-panel-closed', !S.panelOpen);
    $$('.dbs-left,.dbs-right').forEach((el) => {
      const visible = open && el.classList.contains('dbs-right') === inspector;
      el.inert = !visible;
      el.setAttribute('aria-hidden', String(!visible));
    });
    $$('[data-panel]').forEach((btn) => {
      const active =
        open &&
        !inspector &&
        (btn.dataset.panel === S.tab ||
          (btn.dataset.panel === 'modules' &&
            ['rows', 'structure'].includes(S.tab)));
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-expanded', String(active));
      btn.setAttribute('aria-controls', 'dbs-library-panel');
    });
    const button = $('[data-action=toggle-panel]');
    if (button) {
      button.setAttribute('aria-expanded', String(open));
      button.title = t(open ? 'Close panel' : 'Open panel');
      button.setAttribute('aria-label', button.title);
      $('[data-panel-toggle-label]').textContent = t(open ? 'Hide' : 'Show');
    }
  }
  function setPanelOpen(open, focus = false) {
    S.panelOpen = !!open;
    try {
      localStorage.setItem(
        'dbs-panel:' + C.adminUrl + ':' + C.user,
        open ? 'open' : 'closed',
      );
    } catch (e) {}
    syncPanel();
    resizeFrame();
    designer?.redraw();
    if (focus) {
      const target = open
        ? $(
            $('.dbs-app')?.classList.contains('dbs-show-inspector')
              ? '.dbs-right [data-action=close-panel]'
              : '.dbs-left [data-action=close-panel]',
          )
        : $('[data-panel="' + S.tab + '"]') || $('[data-action=toggle-panel]');
      target?.focus({ preventScroll: true });
    }
  }
  function setPreview(value) {
    S.preview = !!value;
    $('.dbs-app')?.classList.toggle('dbs-preview-mode', S.preview);
    const btn = $('[data-action=preview]');
    if (btn) {
      btn.textContent = t(S.preview ? 'Edit' : 'Preview');
      btn.setAttribute('aria-pressed', String(S.preview));
    }
    try {
      const doc = $('#dbs-frame')?.contentDocument;
      doc?.body.classList.toggle('dbs-edit-preview', !S.preview);
      doc
        ?.querySelectorAll('[data-dbs-document-title]')
        .forEach((el) => (el.contentEditable = S.preview ? 'false' : 'true'));
    } catch (e) {}
    syncPanel();
    highlight();
    resizeFrame();
    designer?.redraw();
  }
  function panelKey(e) {
    if (
      e.defaultPrevented ||
      S.interaction ||
      document.querySelector('dialog[open],.media-modal') ||
      e.target.closest?.('input,textarea,select,[contenteditable=true]')
    )
      return false;
    if (e.key === 'Escape' && (S.preview || S.panelOpen)) {
      e.preventDefault();
      if (S.preview) setPreview(false);
      else setPanelOpen(false, true);
      return true;
    }
    return false;
  }
  function resizeFrame() {
    const frame = $('#dbs-frame'),
      stage = $('.dbs-canvas-scroll'),
      holder = $('.dbs-frame-holder');
    if (!frame || !stage || !holder) return;
    const available = Math.max(240, stage.clientWidth - (C.frontend ? 0 : 48)),
      width =
        C.frontend && S.device === 'desktop'
          ? available
          : { desktop: 1120, tablet: 768, mobile: 390 }[S.device],
      scale = Math.min(1, available / width);
    frame.style.width = width + 'px';
    const doc = frame.contentDocument;
    const height = C.frontend
      ? Math.max(320, stage.clientHeight / scale)
      : Math.max(500, doc?.body?.scrollHeight || 500);
    frame.style.height = height + 'px';
    frame.style.transform = 'scale(' + scale + ')';
    holder.style.width = width * scale + 'px';
    holder.style.height = height * scale + 'px';
    const label = $('[data-size-label]');
    if (label) label.textContent = width + ' px';
    designer?.redraw();
  }
  async function save(silent = false) {
    if (uploadsPending()) {
      const error = Error(t('Wait until the image upload finishes.'));
      toast(error.message, true);
      throw error;
    }
    if (!S.doc) return;
    if (S.saving) return S.saving;
    if (!S.virtual && !S.dirty) return;
    const submitted = clone(S.doc),
      generation = S.generation,
      wasVirtual = S.virtual,
      oldKey = localKey(),
      previousRevision = S.revision;
    S.saving = (async () => {
      try {
        const data = wasVirtual
          ? S.id
            ? await api('documents/' + S.id + '/start', 'POST', {
                doc: submitted,
                sourceRevision: S.sourceRevision,
              })
            : await api('documents', 'POST', { type: S.type, doc: submitted })
          : await api('documents/' + S.id, 'PUT', {
              revision: S.revision,
              doc: submitted,
            });
        let canonical = null;
        if (S.generation === generation && data.doc) {
          try {
            canonical = normalize(data.doc);
          } catch (e) {
            /* A valid server response remains saved even if an older client cannot normalize a new field. */
          }
        }
        S.id = data.id;
        S.virtual = false;
        S.revision = data.revision;
        if (!S.sourceRevision) S.sourceRevision = data.sourceRevision || '';
        S.status = data.status;
        S.url = data.url;
        S.editUrl = data.editUrl;
        S.creationToken = data.creationToken || S.creationToken;
        S.adoptionToken = data.adoptionToken || S.adoptionToken;
        S.savedThisSession =
          S.savedThisSession ||
          wasVirtual ||
          previousRevision !== data.revision;
        if (!S.frameUrl && data.frameUrl) S.frameUrl = data.frameUrl;
        try {
          localStorage.removeItem(oldKey);
        } catch (e) {}
        if (S.generation === generation) {
          if (canonical) {
            S.doc = canonical;
            S.selected =
              S.selected && find(S.selected)
                ? S.selected
                : S.doc.nodes[0]?.id || '';
            const title = $('[data-document-title]');
            if (title) title.value = S.doc.title;
            renderInspector();
            schedulePreview();
          }
          S.dirty = false;
          try {
            localStorage.removeItem(localKey());
          } catch (e) {}
        } else persistLocal();
        if (S.tab === 'history') renderLeft();
        if (!silent) toast(t('Draft saved.'));
        return data;
      } catch (e) {
        if (e.status === 409) S.conflict = true;
        persistLocal();
        toast(
          e.message || t('Save failed. Your changes are still in the editor.'),
          true,
        );
        throw e;
      } finally {
        S.saving = null;
        status();
      }
    })();
    status();
    return S.saving;
  }
  async function publish() {
    if (uploadsPending()) {
      toast(t('Wait until the image upload finishes.'), true);
      return;
    }
    designer?.flush();
    if (!S.canPublish || S.publishing) return;
    const notes = quality(),
      recommended = recommendedReport();
    const suggestions = notes.length + (recommended?.missing || 0);
    const message =
      t('The published page stays unchanged until you publish again.') +
      (suggestions
        ? '\n\n' +
          suggestions +
          ' ' +
          t('editorial suggestion(s) remain. You can publish anyway.')
        : '');
    if (
      !(await confirmDialog(
        t(
          ['publish', 'private'].includes(S.status)
            ? 'Update live page'
            : 'Publish',
        ),
        message,
        t('Publish'),
      ))
    )
      return;
    S.publishing = true;
    root.inert = true;
    try {
      await save(true);
      if (S.dirty) await save(true);
      const data = await api('documents/' + S.id + '/publish', 'POST', {
        revision: S.revision,
        sourceRevision: S.sourceRevision,
      });
      S.status = data.status;
      S.publishedRevision = data.publishedRevision;
      S.url = data.url;
      S.baseline = clone(S.doc);
      S.sourceRevision = data.sourceRevision;
      S.savedThisSession = false;
      S.creationToken = '';
      S.adoptionToken = '';
      toast(t('Published successfully.'));
      renderEditor();
    } catch (e) {
      toast(e.message, true);
    } finally {
      root.inert = false;
      S.publishing = false;
    }
  }
  function quality() {
    const result = [];
    if (!S.doc.title.trim()) result.push('Add a document title.');
    let h1 = 0,
      words = 0,
      images = 0,
      missingAlt = 0,
      emptyText = 0;
    walk(S.doc.nodes, (n) => {
      if (
        (n.type === 'hero' && n.props.level === 'h1' && n.props.title) ||
        (n.type === 'heading' && n.props.level === 'h1' && n.props.text)
      )
        h1++;
      if (
        n.type === 'text' &&
        !String(n.props.content)
          .replace(/<[^>]*>/g, '')
          .trim()
      )
        emptyText++;
      for (const field of C.modules[n.type].fields) {
        if (['text', 'textarea', 'rich'].includes(field.type))
          words += String(n.props[field.key] || '')
            .replace(/<[^>]*>/g, ' ')
            .split(/\s+/)
            .filter(Boolean).length;
        const list =
          field.type === 'image'
            ? [n.props[field.key]]
            : field.type === 'images'
              ? n.props[field.key]
              : [];
        list.forEach((img) => {
          if (img?.url) {
            images++;
            if (!img.alt) missingAlt++;
          }
        });
      }
    });
    if (h1 > 1)
      result.push('More than one main H1 headline. Check the heading levels.');
    if (emptyText) result.push(emptyText + ' text block(s) are still empty.');
    if (missingAlt)
      result.push(
        missingAlt +
          ' image(s) have no alternative text. Use empty alt only for decorative images.',
      );
    if (words < 50)
      result.push('The document currently has fewer than 50 words.');
    if (!S.doc.settings.canvas && h1)
      result.push(
        'Your theme may also print the page title. Check the live page for duplicate headlines.',
      );
    return result;
  }
  function showQuality() {
    const notes = quality();
    dialog(
      '<span class="dbs-eyebrow">EDITORIAL CHECK</span><h2>' +
        escape(t('Quality check')) +
        '</h2>' +
        (notes.length
          ? '<ul class="dbs-checklist">' +
            notes.map((n) => '<li>' + escape(n) + '</li>').join('') +
            '</ul>'
          : '<p>' +
            escape(t('No issues found by the basic checks.')) +
            '</p>') +
        '<p class="dbs-muted">' +
        escape(t('Quality checks are editorial hints, not SEO rankings.')) +
        '</p>',
    );
  }
  function exportDoc() {
    const blob = new Blob(
        [
          JSON.stringify(
            { format: 'digiter-builder-lite', version: 1, document: S.doc },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      ),
      url = URL.createObjectURL(blob),
      link = document.createElement('a');
    link.href = url;
    link.download =
      (S.doc.title || 'digiter-layout')
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .slice(0, 80) + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function importDoc() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 750000) {
        toast('Maximum import size is 750 KB.', true);
        return;
      }
      try {
        const parsed = JSON.parse(await file.text()),
          candidate = normalize(parsed.document || parsed, true);
        const validated = await api('preview', 'POST', {
          doc: candidate,
          validateDocument: true,
        });
        const doc = normalize(validated.doc);
        if (
          !(await confirmDialog(
            t('Import JSON'),
            'Imported modules will be appended. Your current modules will stay in place.',
            t('Append imported layout'),
          ))
        )
          return;
        mutate(() => S.doc.nodes.push(...doc.nodes), false, { outline: true });
        toast(t('Template inserted. Existing content was kept.'));
      } catch (e) {
        toast(e.message, true);
      }
    };
    input.click();
  }
  async function importDesign() {
    if (!S.doc) return;
    designer?.flush();
    const target = S.id,
      targetSession = S.session;
    let candidate = null,
      applied = false;
    const modal = dialog(
      '<span class="dbs-eyebrow">' +
        escape(t('THIS PAGE ONLY')) +
        '</span><h2>' +
        escape(t('Import a website layout')) +
        '</h2><p>' +
        escape(
          t(
            'Analyse a public URL or a saved HTML file. Review the inferred layout before adding it to this page.',
          ),
        ) +
        '</p><form data-design-source><label>' +
        escape(t('Website URL')) +
        '<input type="url" data-design-url placeholder="https://example.com"></label><label>' +
        escape(t('Or choose a saved HTML file')) +
        '<input type="file" data-design-file accept=".html,.htm,text/html"></label><button type="submit" class="dbs-ui-btn dbs-primary">' +
        escape(t('Analyse layout')) +
        '</button></form><p data-import-status role="status"></p><div data-import-result hidden></div>',
      { wide: true },
    );
    modal.querySelector('[data-design-source]').onsubmit = async (e) => {
      e.preventDefault();
      const submit = e.target.querySelector('[type=submit]'),
        status = modal.querySelector('[data-import-status]');
      submit.disabled = true;
      status.textContent = t('Analysing…');
      candidate = null;
      applied = false;
      const result = modal.querySelector('[data-import-result]');
      result.hidden = true;
      try {
        const file = modal.querySelector('[data-design-file]').files[0];
        if (file && file.size > 750000)
          throw Error(t('The HTML file must be at most 750 KB.'));
        const body = file
          ? { html: await file.text() }
          : { url: modal.querySelector('[data-design-url]').value };
        const data = await api(
          target ? 'documents/' + target + '/analyze-design' : 'analyze-design',
          'POST',
          body,
        );
        if (
          S.session !== targetSession ||
          S.id !== target ||
          data.targetId !== target
        )
          throw Error(t('The open page changed. Run the analysis again.'));
        candidate = normalize(data.doc, true);
        await api('preview', 'POST', { doc: candidate });
        status.textContent = t(
          'Layout ready for review. Your page has not been changed.',
        );
        result.innerHTML =
          '<div class="dbs-import-notice">' +
          escape(
            t(
              'This is an approximate HTML-based layout. Scripts, source articles, photos, logos and external stylesheets are not copied.',
            ),
          ) +
          '</div>' +
          (data.report.truncated
            ? '<p>' +
              escape(
                t(
                  'The source was large; only the first content regions were included.',
                ),
              ) +
              '</p>'
            : '') +
          '<iframe data-design-preview title="' +
          escape(t('Imported layout preview')) +
          '" sandbox="" referrerpolicy="no-referrer"></iframe><label>' +
          escape(t('Template name')) +
          '<input data-import-name value="' +
          escape(t('Imported layout')) +
          '" maxlength="100"></label><div class="dbs-import-actions">' +
          b('save-import-template', 'Save in My templates') +
          b(
            'append-import',
            S.doc.nodes.length
              ? 'Add after existing content'
              : 'Use on this page',
            '',
            'dbs-primary',
          ) +
          '</div><p class="digibl-helper">' +
          escape(
            t(
              'Only the open draft changes. Other pages, theme templates and site settings are untouched. Done still lets you discard the changes.',
            ),
          ) +
          '</p>';
        result.hidden = false;
        const frame = result.querySelector('[data-design-preview]');
        frame.srcdoc =
          '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="' +
          escape(C.css) +
          '"><style>body{margin:0}.dbs-placeholder{border:1px dashed #7b9fc9;background:#eef4fd;padding:25px;color:#315b87}.dbs-slot-label{display:block;font:12px system-ui;color:#245599}.dbs-document{padding:25px}</style></head><body>' +
          data.html +
          '</body></html>';
        result.querySelector('[data-action=save-import-template]').onclick =
          async (ev) => {
            const button = ev.currentTarget;
            button.disabled = true;
            try {
              if (S.session !== targetSession || S.id !== target)
                throw Error(
                  t('The open page changed. Run the analysis again.'),
                );
              S.templates = await api('templates', 'POST', {
                name: result.querySelector('[data-import-name]').value,
                doc: candidate,
              });
              button.textContent = t('Template saved.');
              if (S.tab === 'templates') renderLeft();
            } catch (error) {
              toast(error.message, true);
              button.disabled = false;
            }
          };
        result.querySelector('[data-action=append-import]').onclick = () => {
          try {
            if (applied || !candidate) return;
            if (S.session !== targetSession || S.id !== target)
              throw Error(t('The open page changed. Run the analysis again.'));
            const next = clone(S.doc),
              incoming = normalize(candidate, true);
            if (!next.nodes.length)
              next.settings = {
                ...next.settings,
                ...incoming.settings,
                canvas: next.settings.canvas,
              };
            next.nodes.push(...incoming.nodes);
            window.DIGIBLLayout.check(next);
            applied = true;
            closeDialog();
            commitLayout(
              { doc: next, selected: incoming.nodes[0]?.id || '' },
              'Import website layout',
            );
            setMode('content');
            toast(t('Layout added to this draft. Existing content was kept.'));
          } catch (error) {
            toast(error.message, true);
          }
        };
      } catch (error) {
        status.textContent = t(error.message);
        toast(t(error.message), true);
      } finally {
        submit.disabled = false;
      }
    };
  }

  async function saveTemplate() {
    const modal = dialog(
      '<h2>' +
        escape(t('Save as template')) +
        '</h2><form><label>' +
        escape(t('Name')) +
        '<input name="name" required maxlength="100" placeholder="' +
        escape(t('Enter template name')) +
        '"></label><button class="dbs-ui-btn dbs-primary" type="submit">' +
        escape(t('Save as template')) +
        '</button></form>',
    );
    modal.querySelector('form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        S.templates = await api('templates', 'POST', {
          name: e.target.elements.name.value,
          doc: S.doc,
        });
        closeDialog();
        toast(t('Template saved.'));
        if (S.tab === 'templates') renderLeft();
      } catch (err) {
        toast(err.message, true);
      }
    };
  }

  function historyDate(...args) {
    return editorServices.savedVersions.historyDate(...args);
  }
  function restoreSavedVersion(...args) {
    return editorServices.savedVersions.restoreSavedVersion(...args);
  }
  function previewSavedVersion(...args) {
    return editorServices.savedVersions.previewSavedVersion(...args);
  }
  function renderSavedHistory(...args) {
    return editorServices.savedVersions.renderSavedHistory(...args);
  }
  function showHistory(...args) {
    return editorServices.savedVersions.showHistory(...args);
  }

  function checkRecovery() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(localKey()));
    } catch (e) {
      return;
    }
    if (!saved || JSON.stringify(saved.doc) === JSON.stringify(S.doc)) return;
    const el = dialog(
      '<h2>' +
        escape(t('Local recovery')) +
        '</h2><p>' +
        escape(t('A newer local copy was found on this browser.')) +
        '</p><p class="dbs-muted">' +
        escape(new Date(saved.time).toLocaleString()) +
        '</p><div class="dbs-modal-actions">' +
        b('discard-local', 'Discard local copy') +
        b('recover', 'Recover changes', '', 'dbs-primary') +
        '</div>',
    );
    el.querySelector('[data-action=discard-local]').onclick = () => {
      localStorage.removeItem(localKey());
      closeDialog();
    };
    el.querySelector('[data-action=recover]').onclick = () => {
      try {
        const doc = normalize(saved.doc);
        mutate(() => (S.doc = doc));
        S.selected = doc.nodes[0]?.id || '';
        closeDialog();
        renderEditor();
      } catch (e) {
        toast(e.message, true);
      }
    };
  }
  async function insertTemplate(id) {
    const template =
      C.templates.find((x) => x.id === id) ||
      S.templates.find((x) => x.id === id);
    if (!template) return;
    const doc = docFromTemplate(template),
      next = clone(S.doc);
    if (!next.nodes.length)
      next.settings = {
        ...next.settings,
        ...doc.settings,
        canvas: next.settings.canvas,
      };
    next.nodes.push(...doc.nodes);
    window.DIGIBLLayout.check(next);
    commitLayout(
      { doc: next, selected: doc.nodes[0]?.id || S.selected },
      'Insert template',
    );
    toast(t('Template inserted. Existing content was kept.'));
  }
  function openPageView() {
    designer?.destroy();
    S.doc = null;
    S.id = 0;
    S.selected = '';
    S.dirty = false;
    S.savedThisSession = false;
    S.session = uid();
    S.preview = false;
    S.tab = 'tools';
    S.mode = 'design';
    S.undo = [];
    S.redo = [];
    S.frameUrl = '';
    renderEditor();
    api('templates')
      .then((list) => {
        S.templates = list;
        if (S.tab === 'templates') renderLeft();
      })
      .catch(() => {});
  }
  function sourcePostId(target) {
    for (
      let el = target?.nodeType === 1 ? target : null;
      el && el !== el.ownerDocument?.body;
      el = el.parentElement
    ) {
      const values = [el.id, ...(el.classList || [])];
      for (const value of values) {
        const match = String(value || '').match(
          /^(?:post-|dbs-source-id-)(\d+)$/,
        );
        if (match) return Number(match[1]);
      }
    }
    return 0;
  }
  async function openSourceTarget(target) {
    const postId = sourcePostId(target),
      link = target?.closest?.('a[href]'),
      url = link?.href || '';
    if (!postId && !url) {
      toast(t('Choose a post, page title or page link to edit.'));
      return;
    }
    try {
      const found = await api('source-target', 'POST', { id: postId, url });
      if (!found.id || !found.editable) {
        toast(
          found.message ||
            t('This part of the preview is not editable in Studio.'),
          true,
        );
        return;
      }
      const payload = await api('documents/' + found.id + '/begin');
      openPayload(payload);
      checkRecovery();
      toast(
        t('Editing existing content:') +
          ' ' +
          (found.title || payload.doc?.title || '#' + found.id),
      );
    } catch (error) {
      toast(error.message || t('This content could not be opened.'), true);
    }
  }
  function mountSourcePreview() {
    const frame = $('#dbs-frame');
    if (!frame) return;
    frame.onload = () => {
      const doc = frame.contentDocument;
      if (!doc?.body) return;
      const style = doc.createElement('style');
      style.textContent =
        'html{margin-top:0!important}#wpadminbar{display:none!important}[id^=post-],[class*=\"dbs-source-id-\"],article[class*=\"post-\"]{cursor:pointer;outline-offset:4px}[id^=post-]:hover,[class*=\"dbs-source-id-\"]:hover,article[class*=\"post-\"]:hover{outline:2px solid rgba(71,133,219,.55)}a[href]{cursor:pointer}';
      doc.head.append(style);
      doc.addEventListener('keydown', panelKey);
      doc.addEventListener(
        'click',
        (e) => {
          const interactive = e.target.closest(
            'a,button,input,select,textarea',
          );
          if (interactive || sourcePostId(e.target)) {
            e.preventDefault();
            e.stopImmediatePropagation();
            openSourceTarget(e.target);
          }
        },
        true,
      );
      doc.addEventListener(
        'submit',
        (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
        },
        true,
      );
      resizeFrame();
      if (S.tab === 'check' || S.tab === 'images') renderLeft();
    };
    frame.src = C.sourceFrameUrl || C.returnUrl;
    resizeFrame();
  }
  function panel(name, toggle = false) {
    designer?.flush();
    if (
      toggle &&
      S.panelOpen &&
      !S.preview &&
      S.tab === name &&
      !$('.dbs-app')?.classList.contains('dbs-show-inspector')
    ) {
      setPanelOpen(false, true);
      return;
    }
    if (S.preview) setPreview(false);
    if (name === 'content' && S.doc) S.mode = 'content';
    if (name === 'modules' && S.doc) S.mode = 'design';
    S.tab = name;
    $('.dbs-app')?.classList.toggle('dbs-content-mode', S.mode === 'content');
    $('.dbs-app')?.classList.remove('dbs-show-inspector');
    setPanelOpen(true);
    renderLeft();
    designer?.redraw();
    resizeFrame();
  }
  function menuTone(key) {
    return {
      content: 'content', page: 'content', bubble: 'content', search: 'content',
      'create-content': 'content', 'content-mode': 'content', notes: 'content',
      'find-replace': 'content', 'start-page': 'content', new: 'content',
      'new-blank': 'content', 'export-text': 'content',
      templates: 'design', palette: 'design', components: 'design',
      'saved-styles': 'design', 'import-design': 'design',
      modules: 'elements', rows: 'elements', structure: 'elements', layout: 'elements', 'edit-view': 'elements',
      images: 'media',
      check: 'review', links: 'review', sources: 'review', 'links-panel': 'review',
      'component-usage': 'review',
      history: 'history',
      tools: 'general', settings: 'general', shortcuts: 'general',
      'component-settings': 'general',
    }[key] || 'general';
  }
  function toolButton(action, label, description, glyph, extra = '') {
    const tone = menuTone(['panel', 'tab'].includes(action) ? glyph : action);
    return (
      '<button type="button" class="dbs-tool-card" data-menu-tone="' +
      tone +
      '" data-action="' +
      action +
      '" ' +
      extra +
      '><span class="dbs-tool-icon">' +
      ui(glyph) +
      '</span><span><strong>' +
      escape(t(label)) +
      '</strong><small>' +
      escape(t(description)) +
      '</small></span><span class="dbs-tool-arrow">›</span></button>'
    );
  }

  function palettePicker() {
    const active = S.doc?.settings.palette || 'legacy';
    return (
      '<section class="dbs-palette-picker"><h3>' +
      escape(t('Page colours')) +
      '</h3><p class="digibl-helper">' +
      escape(
        t('Light surfaces and colourful accents. Applies only to this page.'),
      ) +
      '</p><div class="dbs-palette-options">' +
      [
        ['sky', 'Sky blue'],
        ['mint', 'Fresh mint'],
        ['lavender', 'Soft lavender'],
        ['peach', 'Peach'],
        ['sunshine', 'Sunshine'],
      ]
        .map(
          ([key, label]) =>
            '<button type="button" data-action="palette" data-palette="' +
            key +
            '" aria-pressed="' +
            (active === key) +
            '"><span class="dbs-palette-sample dbs-palette-sample-' +
            key +
            '"><i></i><i></i><i></i></span><span>' +
            escape(t(label)) +
            '</span></button>',
        )
        .join('') +
      '</div><button type="button" class="dbs-palette-original" data-action="palette" data-palette="legacy" aria-pressed="' +
      (active === 'legacy') +
      '">' +
      escape(t('Classic colours')) +
      '</button></section>'
    );
  }
  function choosePalette(key) {
    if (
      !S.doc ||
      !['legacy', 'sky', 'mint', 'lavender', 'peach', 'sunshine'].includes(key)
    )
      return;
    mutate(() => {
      S.doc.settings.palette = key;
      if (key !== 'legacy') {
        S.doc.settings.accent = '';
        S.doc.settings.paper = '';
        S.doc.settings.tone = { peach: 'rose', sunshine: 'sand' }[key] || key;
      }
    });
    if (S.tab === 'settings') renderLeft();
    if (S.inspector === 'document') renderInspector();
    toast(t('Palette applied locally. Save or publish when ready.'));
  }

  function showContentAuthoring() {
    if (!S.doc) return;
    designer?.flush();
    const session = S.session;
    const modal = dialog(
      '<h2>' +
        escape(t('Create content')) +
        '</h2><div data-author-root></div>',
      { wide: true },
    );
    modal.classList.add('dbs-author-dialog');
    const controller = window.DIGIBLAuthoring.mount(
      modal.querySelector('[data-author-root]'),
      {
        make: defaultNode,
        t,
        css: C.css,
        hasSelection: !!find(S.selected),
        preview: async (nodes, where) => {
          if (S.session !== session)
            throw Error(
              t('The open document changed. Reopen the content creator.'),
            );
          const stamp = {
            session,
            generation: S.generation,
            selected: S.selected,
          };
          const candidate = window.DIGIBLAuthoring.appendTo(
            S.doc,
            nodes,
            stamp.selected,
            where,
          );
          // Validate the full resulting document, including the existing page's limits.
          await api('preview', 'POST', {
            doc: candidate.doc,
            contextId: S.id || 0,
          });
          const fragment = { ...clone(S.doc), nodes: clone(nodes) };
          const result = await api('preview', 'POST', {
            doc: fragment,
            contextId: S.id || 0,
          });
          return { html: result.html, stamp };
        },
        insert: (nodes, where, stamp) => {
          if (
            S.session !== stamp.session ||
            S.generation !== stamp.generation ||
            S.selected !== stamp.selected
          )
            throw Error(t('The page changed. Prepare the preview again.'));
          const result = window.DIGIBLAuthoring.appendTo(
            S.doc,
            nodes,
            stamp.selected,
            where,
          );
          commitLayout(result, t('Create content'));
          controller.destroy();
          closeDialog();
          toast(t('Content added. You can edit it directly on the page.'));
        },
      },
    );
    const close = () => {
      if (controller.canClose()) {
        controller.destroy();
        closeDialog();
      }
    };
    modal.querySelector('[data-modal-close]').onclick = close;
    modal.addEventListener(
      'cancel',
      (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      },
      true,
    );
  }
  function showNativeValues() {
    const id = S.id || C.post;
    if (!id) {
      toast(t('Save this document before editing fields.'), true);
      return;
    }
    const modal = dialog(
      '<h2>' +
        escape(t('Page fields')) +
        '</h2><div class="dbs-native-values" data-native-editor></div>',
      { wide: true },
    );
    modal.classList.add('dbs-native-dialog');
    const controller = window.DIGIBLNativeValues.mount(
      modal.querySelector('[data-native-editor]'),
      {
        id,
        t,
        canUpload: C.canUpload,
        api: (route, data) =>
          api('native/' + route, data === undefined ? 'GET' : 'POST', data),
        onSave: () => schedulePreview(),
      },
    );
    const close = () => {
      if (controller.canClose()) {
        controller.destroy();
        closeDialog();
      }
    };
    modal.querySelector('[data-modal-close]').onclick = close;
    modal.addEventListener(
      'cancel',
      (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      },
      true,
    );
  }
  async function chooseNativeSection(n, path) {
    const session = S.session;
    const valid = () =>
      S.session === session && S.selected === n.id && find(n.id)?.node === n;
    const data = await api('native/catalog');
    if (!valid() || document.getElementById('dbs-modal')) return;
    const modal = dialog(
      '<h2>' +
        escape(t('Choose published section')) +
        '</h2><label>' +
        escape(t('Section')) +
        '<select data-native-section><option value="0">' +
        escape(t('Choose a section')) +
        '</option>' +
        data.templates
          .map(
            (x) =>
              '<option value="' +
              x.id +
              '">' +
              escape(x.title) +
              ' (#' +
              x.id +
              ')</option>',
          )
          .join('') +
        '</select></label><p>' +
        escape(t('Publish a Digiter section first to use it here.')) +
        '</p>' +
        b('use-native-section', 'Use section', '', 'dbs-primary'),
    );
    modal.querySelector('[data-action=use-native-section]').onclick = () => {
      if (!valid()) {
        closeDialog();
        return;
      }
      const id = Number(modal.querySelector('select').value);
      if (!id) return;
      updateField(n, path, id);
      closeDialog();
      renderInspector();
    };
  }
  function showShortcuts() {
    dialog(
      '<span class="dbs-eyebrow">' +
        escape(t('KEYBOARD')) +
        '</span><h2>' +
        escape(t('Keyboard shortcuts')) +
        '</h2><div class="dbs-shortcut-list">' +
        [
          ['Ctrl/Cmd + S', 'Save draft'],
          ['Ctrl/Cmd + Z', 'Undo'],
          ['Ctrl/Cmd + Shift + Z', 'Redo'],
          ['Ctrl/Cmd + K', 'Open elements'],
          ['R / Shift + R', 'Next / previous device'],
          ['Shift + O', 'Open structure'],
          ['Alt + ↑ / ↓', 'Move selected module'],
          ['Ctrl/Cmd + D', 'Duplicate module'],
          ['Delete', 'Remove module'],
          ['?', 'Show shortcuts'],
          ['Esc', 'Close preview or sidebar'],
        ]
          .map(
            ([keys, label]) =>
              '<div><kbd>' +
              escape(keys) +
              '</kbd><span>' +
              escape(t(label)) +
              '</span></div>',
          )
          .join('') +
        '</div>',
    );
  }
  function renderTools(el) {
    el.innerHTML =
      '<div class="dbs-tool-intro"><span class="dbs-eyebrow">' +
      escape(t('THIS PAGE ONLY')) +
      '</span><h3>' +
      escape(t('Your editing workspace')) +
      '</h3><p>' +
      escape(
        t(
          S.doc
            ? 'Content, images and layout tools for this page.'
            : C.viewArea
              ? 'The current published site layout remains visible. Choose a tool to edit it or open an existing post/page.'
              : 'The original page remains visible. Choose a tool to begin.',
        ),
      ) +
      '</p></div>' +
      (S.doc
        ? '<div class="dbs-quick-stats">' +
          (() => {
            const a = window.DIGIBLStudioUI.audit(S.doc, C.modules);
            return (
              '<span><b>' +
              a.words +
              '</b>' +
              escape(t('Words')) +
              '</span><span><b>' +
              a.minutes +
              '</b>' +
              escape(t('min read')) +
              '</span><span><b>' +
              a.images.filter((i) => i.image?.url).length +
              '</b>' +
              escape(t('Images')) +
              '</span>'
            );
          })() +
          '</div>'
        : '') +
      '<div class="dbs-tool-list">' +
      (S.doc
        ? toolButton(
            'create-content',
            'Create content',
            'Text, sections and tables into editable content',
            'content',
          ) +
          toolButton(
            'components',
            'Linked components',
            'Shared layouts with independent content',
            'templates',
          ) +
          toolButton(
            'saved-styles',
            'Saved styles',
            'Reuse visual settings across elements and pages.',
            'palette',
          ) +
          toolButton(
            'tab',
            'Structure',
            'Find and navigate nested elements.',
            'layout',
            'data-tab="structure"',
          ) +
          (S.doc.settings.component && C.canManage
            ? toolButton(
                'component-settings',
                'Component fields and variants',
                'Configure the content exposed to instances',
                'settings',
              )
            : '') +
          (S.doc.settings.component && C.canManage && S.status === 'publish'
            ? toolButton(
                'component-usage',
                'Where used / impact',
                'Compare linked instances with the current master',
                'layout',
              )
            : '') +
          toolButton(
            'content-mode',
            'Edit content',
            'Text, headlines and article sections',
            'content',
          ) +
          toolButton(
            'panel',
            'Images & captions',
            'Photos, image frames and alternative text',
            'images',
            'data-panel="images"',
          ) +
          toolButton(
            'notes',
            'Page notes',
            'Discuss changes with other editors',
            'bubble',
          ) +
          toolButton(
            'find-replace',
            'Find and replace',
            'Review text matches before replacing',
            'search',
          ) +
          toolButton(
            'links-panel',
            'Links & sources',
            'Check links and add source references',
            'sources',
          ) +
          toolButton(
            'panel',
            'Page colours',
            'Choose a bright, light palette',
            'palette',
            'data-panel="settings"',
          ) +
          toolButton(
            'panel',
            'Design & elements',
            'Rows, columns, bubbles and other modules',
            'modules',
            'data-panel="modules"',
          ) +
          toolButton(
            'shortcuts',
            'Keyboard shortcuts',
            'Faster navigation without leaving the canvas',
            'content',
          )
        : (C.canPrepare
            ? toolButton(
                'start-page',
                'Edit this page',
                'Convert native content locally; publish only when ready',
                'content',
              )
            : C.viewArea && C.canEditView
              ? toolButton(
                  'edit-view',
                  'Edit this ' +
                    (C.viewLabel || 'site view').toLowerCase() +
                    ' layout',
                  'Changes this site view. No new public Page is created.',
                  'layout',
                )
              : C.nativeEditUrl
                ? '<a class="dbs-tool-card" data-menu-tone="content" href="' +
                  escape(C.nativeEditUrl) +
                  '" target="_blank" rel="noopener"><span class="dbs-tool-icon">' +
                  ui('content') +
                  '</span><span><strong>' +
                  escape(t('Open WordPress editor')) +
                  '</strong><small>' +
                  escape(t('This page belongs to another editor.')) +
                  '</small></span></a>'
                : '') +
          toolButton(
            'new',
            'New article',
            'Prepare a separate article locally',
            'content',
          ) +
          toolButton(
            'new-blank',
            'New page',
            'Start a separate page locally',
            'page',
          )) +
      toolButton(
        'panel',
        'Page templates',
        'Browse layouts when you choose',
        'templates',
        'data-panel="templates"',
      ) +
      toolButton(
        'panel',
        'Content review',
        'Headings, reading time and image descriptions',
        'check',
        'data-panel="check"',
      ) +
      (S.doc
        ? toolButton(
            'import-design',
            'Import website layout',
            'Analyse a URL or HTML before adding',
            'import',
          ) +
          toolButton(
            'export-text',
            'Export article text',
            'Download the written content as text',
            'export',
          )
        : '') +
      '</div>';
    if (C.canManage) {
      el.innerHTML += b(
        'global-typography',
        'Global typography',
        '',
        'dbs-wide',
      );
    }
    if (S.id && S.type !== 'digibl_template') {
      el.innerHTML += b('native-values', 'Page fields', '', 'dbs-wide');
    }
    if (C.nativeUrl) {
      el.innerHTML +=
        '<a class="dbs-ui-btn dbs-wide" target="_blank" rel="noopener" href="' +
        escape(C.nativeUrl) +
        '">' +
        escape(t('Native fields & forms')) +
        '</a>';
    }
    if (C.themeUrl) {
      el.innerHTML +=
        '<a class="dbs-ui-btn dbs-wide" target="_blank" rel="noopener" href="' +
        escape(C.themeUrl) +
        '">' +
        escape(t('Site templates & global styles')) +
        '</a>';
    }
    if (S.doc) {
      el.innerHTML +=
        '<div class="dbs-panel-shortcuts">' +
        b('export', 'Export JSON') +
        b('import', 'Import JSON') +
        b('save-template', 'Save as template') +
        '</div>';
    }
  }
  function renderTemplates(el) {
    el.innerHTML =
      '<p class="digibl-helper">' +
      escape(t('Preview a layout. Nothing is applied until you choose.')) +
      '</p><div class="dbs-template-search">' +
      ui('search') +
      '<input data-pattern-search type="search" aria-label="' + escape(t('Search layouts or publications…')) + '" placeholder="' +
      escape(t('Search layouts or publications…')) +
      '" value="' +
      escape(S.templateQuery) +
      '"></div>' +
      selectHTML(
        'data-pattern-family aria-label="'+escape(t('Template category'))+'"',
        patternFamilies(),
        S.templateFamily,
      ) +
      '<div class="dbs-template-grid dbs-sidebar-gallery" data-template-grid></div><div data-template-more class="dbs-gallery-more"></div>' +
      (S.templates.length
        ? '<h3>' +
          escape(t('Personal templates')) +
          '</h3><div class="dbs-sidebar-gallery">' +
          S.templates.map(templateCard).join('') +
          '</div>'
        : '');
    renderPatternGrid();
  }
  function sourceAudit() {
    const doc = $('#dbs-frame')?.contentDocument,
      area = doc?.querySelector('main,[role=main],article') || doc?.body;
    const text = (area?.textContent || '').replace(/\s+/g, ' ').trim();
    return {
      words: text ? text.split(' ').length : 0,
      minutes: Math.max(1, Math.ceil(text.split(' ').length / 220)),
      images: Array.from(area?.querySelectorAll('img') || []).map((img) => ({
        image: {
          url: img.currentSrc || img.src,
          alt: img.getAttribute('alt') || '',
        },
        label: img.getAttribute('alt') || t('Image'),
      })),
      headings: Array.from(area?.querySelectorAll('h1,h2,h3') || []).map(
        (h) => ({ level: h.tagName.toLowerCase(), text: h.textContent }),
      ),
      links: [],
    };
  }
  function renderReview(el) {
    const a = S.doc
        ? window.DIGIBLStudioUI.audit(S.doc, C.modules)
        : sourceAudit(),
      missing = a.images.filter((i) => i.image?.url && !i.image.alt),
      required = S.doc
        ? window.DIGIBLBlueprint.progress(S.doc, C.modules).missing
        : 0;
    el.innerHTML =
      '<p class="digibl-helper">' +
      escape(
        t(
          S.doc
            ? 'Review this document before publishing.'
            : 'Read-only review of the visible page.',
        ),
      ) +
      '</p><div class="dbs-quick-stats"><span><b>' +
      a.words +
      '</b>' +
      escape(t('Words')) +
      '</span><span><b>' +
      a.minutes +
      '</b>' +
      escape(t('min read')) +
      '</span><span><b>' +
      a.headings.length +
      '</b>' +
      escape(t('Headings')) +
      '</span></div><div class="dbs-review-row">' +
      ui('content') +
      '<span>' +
      escape(t('Recommended fields remaining')) +
      '</span><b>' +
      required +
      '</b></div><div class="dbs-review-row">' +
      ui('images') +
      '<span>' +
      escape(t('Images without alternative text')) +
      '</span><b>' +
      missing.length +
      '</b></div><p class="digibl-helper">' +
      escape(t('Use empty alt text only for decorative images.')) +
      '</p><h3>' +
      escape(t('Heading structure')) +
      '</h3><div class="dbs-review-headings">' +
      a.headings
        .map(
          (h) =>
            '<button type="button" ' +
            (h.id
              ? 'data-action="select" data-id="' + escape(h.id) + '"'
              : 'disabled') +
            '><span>' +
            escape(h.level.toUpperCase()) +
            '</span>' +
            escape(h.text) +
            '</button>',
        )
        .join('') +
      '</div>' +
      (S.doc ? b('check', 'Full content check', '', 'dbs-wide') : '');
  }
  function renderImages(el) {
    const a = S.doc
      ? window.DIGIBLStudioUI.audit(S.doc, C.modules)
      : sourceAudit();
    el.innerHTML =
      '<p class="digibl-helper">' +
      escape(
        t(
          S.doc
            ? 'Change images and descriptions in this document. Original media files stay unchanged.'
            : 'Images visible on this page. This overview is read-only.',
        ),
      ) +
      '</p><div class="dbs-image-list">' +
      a.images
        .map(
          (x, i) =>
            '<button type="button" ' +
            (S.doc
              ? 'data-action="image-slot" data-index="' + i + '"'
              : 'disabled') +
            '><span class="dbs-image-thumb">' +
            (x.image?.url
              ? '<img src="' + escape(x.image.url) + '" alt="" loading="lazy">'
              : ui('images')) +
            '</span><span><strong>' +
            escape(t(x.label)) +
            '</strong><small>' +
            escape(x.image?.alt || t('Add image description')) +
            '</small></span></button>',
        )
        .join('') +
      '</div>' +
      (S.doc
        ? b('add', 'Add image module', 'data-module="image"', 'dbs-wide')
        : '');
  }
  function renderLinks(el) {
    const a = window.DIGIBLStudioUI.audit(S.doc, C.modules);
    el.innerHTML =
      '<p class="digibl-helper">' +
      escape(t('Links stored in this document. Select an item to edit it.')) +
      '</p><div class="dbs-link-list">' +
      a.links
        .map(
          (x) =>
            '<button type="button" data-action="select" data-id="' +
            escape(x.id) +
            '">' +
            ui('links') +
            '<span><strong>' +
            escape(t(x.label)) +
            '</strong><small>' +
            escape(x.url) +
            '</small></span></button>',
        )
        .join('') +
      '</div>' +
      b('add', 'Add sources section', 'data-module="sources"', 'dbs-wide');
  }
  function showFindReplace() {
    if (!S.doc) return;
    const m = dialog(
      '<h2>' +
        escape(t('Find and replace')) +
        '</h2><p>' +
        escape(
          t(
            'Replace text in this document. Links, code, formatting and other pages stay unchanged.',
          ),
        ) +
        '</p><label>' +
        escape(t('Find text')) +
        '<input data-find-text></label><label>' +
        escape(t('Replace with')) +
        '<input data-replace-text></label><p data-find-count role="status"></p><div data-find-matches></div>' +
        b('replace-matches', 'Replace matches', 'disabled', 'dbs-primary'),
    );
    const scan = () => {
      const r = window.DIGIBLStudioUI.replace(
        S.doc,
        C.modules,
        m.querySelector('[data-find-text]').value,
        '',
      );
      m.querySelector('[data-find-count]').textContent =
        r.hits.reduce((n, x) => n + x.count, 0) + ' ' + t('matches');
      m.querySelector('[data-find-matches]').innerHTML = r.hits
        .map((x) => '<p>' + escape(t(x.label)) + ' · ' + x.count + '</p>')
        .join('');
      m.querySelector('[data-action=replace-matches]').disabled =
        !r.hits.length;
    };
    m.querySelector('[data-find-text]').oninput = scan;
    m.querySelector('[data-action=replace-matches]').onclick = () => {
      const r = window.DIGIBLStudioUI.replace(
        S.doc,
        C.modules,
        m.querySelector('[data-find-text]').value,
        m.querySelector('[data-replace-text]').value,
        true,
      );
      if (!r.hits.length) return;
      window.DIGIBLLayout.check(r.doc);
      commitLayout({ doc: r.doc, selected: r.hits[0].id }, 'Find and replace');
      closeDialog();
      toast(t('Text replaced. Undo is available.'));
    };
  }
  function exportText() {
    if (!S.doc) return;
    const parts = [S.doc.title];
    walk(S.doc.nodes, (n) => {
      for (const f of window.DIGIBLBlueprint.fields(n, C.modules)) {
        if (
          !['text', 'rich', 'textarea'].includes(f.type) ||
          ['code', 'html'].includes(f.key)
        )
          continue;
        const value = n.props[f.key];
        if (typeof value === 'string' && value.trim()) {
          const d = new DOMParser().parseFromString(value, 'text/html');
          parts.push(d.body.textContent || '');
        }
      }
    });
    downloadFile(parts.join('\n\n'), 'text/plain;charset=utf-8', 'article.txt');
  }
  function downloadFile(content, type, name) {
    const url = URL.createObjectURL(new Blob([content], { type })),
      a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function openVirtual(doc, type = 'page') {
    const original = normalize(doc);
    openPayload({
      id: 0,
      doc: original,
      revision: '',
      sourceRevision: '',
      virtual: true,
      status: 'draft',
      type,
      canPublish: (C.publishTypes || C.types).includes(type),
      url: C.returnUrl,
      editUrl: '',
      frameUrl: '',
      publishedRevision: '',
    });
    S.dirty = true;
    persistLocal();
    status();
  }
  async function startCurrentPage() {
    const data = await api('documents/' + C.post + '/begin');
    openPayload(data);
    checkRecovery();
  }
  async function editCurrentView() {
    if (!C.viewArea || !C.canEditView) {
      toast(
        t(
          'This site view is not a WordPress Page. Choose an existing post/page or create new content explicitly.',
        ),
        true,
      );
      return false;
    }
    const data = await api(
      'site-view/' + encodeURIComponent(C.viewArea),
      'POST',
      {},
    );
    if (!data.builderUrl)
      throw Error(t('The site-view editor could not be opened.'));
    const next = new URL(data.builderUrl, window.location.href);
    if (C.returnUrl) next.searchParams.set('digibl_return', C.returnUrl);
    window.location.assign(next.href);
    return true;
  }
  async function ensureDesignDocument() {
    if (S.doc) return true;
    if (C.post > 0 && C.canPrepare) {
      await startCurrentPage();
      return !!S.doc;
    }
    if (C.post === 0 && C.viewArea && C.canEditView) {
      await editCurrentView();
      return false;
    }
    toast(
      t(
        'This is a site view, not a WordPress Page. Choose an existing post/page or create a new Page explicitly.',
      ),
      true,
    );
    return false;
  }

  async function renderNotes(el) {
    if (!S.id || S.virtual) {
      el.innerHTML =
        '<p>' + escape(t('Save this document before adding notes.')) + '</p>';
      return;
    }
    el.innerHTML = '<p>' + escape(t('Loading notes…')) + '</p>';
    const id = S.id,
      session = S.session;
    try {
      const data = await api('documents/' + id + '/notes');
      if (S.id !== id || S.session !== session || S.tab !== 'notes') return;
      el.innerHTML =
        '<h3>' +
        escape(t('Page notes')) +
        '</h3><p class="digibl-helper">' +
        escape(
          t(
            'Notes save immediately and are visible only to people who can edit this page.',
          ),
        ) +
        '</p><div class="dbs-notes-list">' +
        data.notes
          .map(
            (note) =>
              '<article class="dbs-editor-note ' +
              (note.resolved ? 'is-resolved' : '') +
              '"><strong>' +
              escape(note.author) +
              '</strong><small>' +
              escape(note.date) +
              '</small><p>' +
              escape(note.message) +
              '</p><div>' +
              (note.node
                ? b(
                    'select',
                    'Select module',
                    'data-id="' + escape(note.node) + '"',
                  )
                : '') +
              '<button type="button" class="dbs-ui-btn" data-note="' +
              escape(note.id) +
              '" data-note-action="' +
              (note.resolved ? 'reopen' : 'resolve') +
              '">' +
              escape(t(note.resolved ? 'Reopen' : 'Resolve')) +
              '</button>' +
              (note.user === Number(C.user)
                ? '<button type="button" class="dbs-ui-btn" data-note="' +
                  escape(note.id) +
                  '" data-note-action="delete">' +
                  escape(t('Delete')) +
                  '</button>'
                : '') +
              '</div></article>',
          )
          .join('') +
        '</div><label>' +
        escape(t('New note')) +
        '<textarea data-note-message maxlength="3000" rows="4"></textarea></label><label class="dbs-check"><input data-note-attach type="checkbox" ' +
        (S.selected ? 'checked' : 'disabled') +
        '>' +
        escape(t('Attach to selected module')) +
        '</label><button type="button" class="dbs-ui-btn dbs-primary" data-note-add>' +
        escape(t('Save note')) +
        '</button>';
      const write = async (body, button) => {
        button.disabled = true;
        try {
          await api('documents/' + id + '/notes', 'POST', {
            revision: data.revision,
            ...body,
          });
          if (S.id === id && S.session === session && S.tab === 'notes')
            await renderNotes(el);
        } catch (error) {
          toast(error.message, true);
          button.disabled = false;
        }
      };
      el.querySelector('[data-note-add]').onclick = (e) =>
        write(
          {
            message: el.querySelector('[data-note-message]').value,
            node: el.querySelector('[data-note-attach]').checked
              ? S.selected
              : '',
          },
          e.currentTarget,
        );
      el.querySelectorAll('[data-note-action]').forEach(
        (button) =>
          (button.onclick = () =>
            write(
              { action: button.dataset.noteAction, note: button.dataset.note },
              button,
            )),
      );
    } catch (error) {
      el.textContent = error.message;
    }
  }
  let nodeClipboard = null;
  function advancedDesign(n) {
    let html =
      '<div class="dbs-node-clipboard">' +
      b('copy-style', 'Copy style') +
      b('paste-style', 'Paste style') +
      b('saved-styles', 'Saved styles') +
      b('linked-styles', 'Linked global styles') +
      b('reset-style', 'Reset style') +
      '</div>';
    for (const group of [
      ...new Set(
        (C.styleControls || []).filter((f) => !f.hidden).map((f) => f.group),
      ),
    ].filter((group) => group !== 'Responsive')) {
      html +=
        '<details class="dbs-design-group"><summary>' +
        escape(t(group)) +
        '</summary>';
      for (const f of C.styleControls.filter(
        (f) => !f.hidden && f.group === group,
      )) {
        const value = n.style[f.key] ?? f.default,
          attr = 'data-style="' + f.key + '"';
        html += '<label>' + escape(t(f.label));
        if (f.type === 'select') html += selectHTML(attr, f.options, value);
        else
          html +=
            '<input ' +
            attr +
            ' type="' +
            (f.type === 'checkbox'
              ? 'checkbox'
              : f.type === 'number'
                ? 'number'
                : 'text') +
            '" ' +
            (f.type === 'checkbox'
              ? value
                ? 'checked'
                : ''
              : 'value="' + escape(value) + '"') +
            (f.type === 'number'
              ? ' min="' + f.min + '" max="' + f.max + '" step="any"'
              : '') +
            '>';
        html += '</label>';
      }
      html += '</details>';
    }
    return html;
  }
  function copyNode() {
    const at = find(S.selected);
    if (!at) return;
    nodeClipboard = clone(at.node);
    try {
      localStorage.setItem(
        'dbs-module-clipboard:' + C.user,
        JSON.stringify(nodeClipboard),
      );
    } catch (e) {}
    toast(t('Module copied.'));
  }
  function pasteNode() {
    let source = nodeClipboard;
    if (!source) {
      try {
        source = JSON.parse(
          localStorage.getItem('dbs-module-clipboard:' + C.user),
        );
      } catch (e) {}
    }
    if (!source) throw Error(t('Copy a module first.'));
    const clean = normalize({ ...clone(C.blank), nodes: [source] }, true),
      at = find(S.selected);
    commitLayout(
      window.DIGIBLLayout.insert(
        S.doc,
        { node: clean.nodes[0] },
        at ? { target: at.node.id, where: 'after' } : { where: 'root' },
        defaultNode,
      ),
      'Paste module',
    );
  }
  async function saveSelection() {
    const at = find(S.selected);
    if (!at) return;
    const modal = dialog(
      '<h2>' +
        escape(t('Save section')) +
        '</h2><label>' +
        escape(t('Name')) +
        '<input data-section-name maxlength="100" value="' +
        escape(at.node.style.label || C.modules[at.node.type].label) +
        '"></label>' +
        b('confirm-section', 'Save section', '', 'dbs-primary'),
    );
    const snapshot = clone(at.node);
    modal.querySelector('[data-action=confirm-section]').onclick = async () => {
      const button = modal.querySelector('[data-action=confirm-section]');
      button.disabled = true;
      try {
        const doc = clone(C.blank);
        doc.nodes = [
          snapshot.type === 'column'
            ? window.DIGIBLLayout.row(defaultNode, [100])
            : snapshot,
        ];
        if (snapshot.type === 'column') doc.nodes[0].children = [snapshot];
        S.templates = await api('templates', 'POST', {
          name: modal.querySelector('[data-section-name]').value,
          doc,
        });
        closeDialog();
        toast(t('Section saved.'));
      } catch (error) {
        toast(error.message, true);
        button.disabled = false;
      }
    };
  }
  function professionalGuard(...args) {
    return editorServices.visualStudios.professionalGuard(...args);
  }
  function professionalFrame(...args) {
    return editorServices.visualStudios.professionalFrame(...args);
  }

  function showTypography(...args) {
    return editorServices.visualStudios.showTypography(...args);
  }

  root.addEventListener('change', (e) => {
    const key = e.target.dataset.gridProp;
    if (!key) return;
    const n = find(S.selected)?.node;
    if (!n || n.type !== 'section') return;
    const value =
      e.target.type === 'number' ? Number(e.target.value) : e.target.value;
    mutate(
      () => {
        n.props[key] = value;
        if (key === 'gridMode' && value !== 'legacy') {
          n.props.layout = 'grid';
          if (value === 'custom' && !n.props.gridTracks) {
            n.props.gridTracks = Array(Number(n.props.columns))
              .fill('1fr')
              .join(' ');
            n.props.gridTracksTablet = '1fr 1fr';
            n.props.gridTracksMobile = '1fr';
          }
        }
      },
      false,
      { label: 'Change grid layout' },
    );
    if (key === 'gridMode') renderInspector();
  });
  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    const a = btn.dataset.action;
    try {
      switch (a) {
        case 'edit-card':
          showCardEditor(S.selected);
          break;
        case 'appearance-studio':
          showAppearanceStudio(
            btn.dataset.studioScope === 'document' ? 'document' : 'node',
          );
          break;
        case 'button-studio':
          if (btn.dataset.studioMode === 'audio')
            showAudioStudio(
              btn.dataset.studioScope === 'document' ? 'document' : 'node',
            );
          else
            showButtonStudio(
              btn.dataset.studioScope === 'document' ? 'document' : 'node',
            );
          break;
        case 'components':
          await showComponents();
          break;
        case 'component-settings':
          showComponentDefinition(false);
          break;
        case 'component-usage':
          showComponentUsage(S.id);
          break;
        case 'global-typography':
          await showTypography();
          break;
        case 'create-content':
          showContentAuthoring();
          break;
        case 'native-values':
          showNativeValues();
          break;
        case 'notes':
          panel('notes');
          break;
        case 'copy-node':
          copyNode();
          break;
        case 'paste-node':
          pasteNode();
          break;
        case 'copy-style':
          window.DIGIBLWorkflow.copyStyle();
          break;
        case 'paste-style':
          window.DIGIBLWorkflow.pasteStyle();
          break;
        case 'linked-styles':
          window.DIGIBLGlobalStyles.open();
          break;
        case 'saved-styles':
          window.DIGIBLWorkflow.savedStyles();
          break;
        case 'reset-style': {
          const n = find(S.selected)?.node;
          if (n) {
            mutate(() => (n.style = defaultNode(n.type).style), false, {
              label: 'Reset style',
            });
            renderInspector();
          }
          break;
        }
        case 'reset-responsive': {
          const n = find(S.selected)?.node,
            device = btn.dataset.deviceReset;
          if (n && ['tablet', 'mobile'].includes(device)) {
            const suffix = device[0].toUpperCase() + device.slice(1);
            mutate(
              () => {
                for (const key of ['Grow', 'Shrink', 'Order'])
                  n.style['flex' + key + suffix] = -1;
                n.style['flexBasis' + suffix] = '';
                n.style['flexSelf' + suffix] = 'inherit';
                if (n.type === 'section') {
                  for (const key of [
                    'direction',
                    'justify',
                    'alignItems',
                    'wrap',
                  ])
                    n.props[key + suffix] = 'inherit';
                  n.props['flexGap' + suffix] = -1;
                }
                n.style['align' + suffix] = 'inherit';
                n.style['space' + suffix] = -1;
                n.style['font' + suffix] = 0;
                n.style['hide' + suffix] = false;
                for (const part of Object.values(n.style.typography || {})) {
                  if (part && typeof part === 'object') {
                    delete part['size' + suffix];
                    delete part['align' + suffix];
                  }
                }
                for (const side of ['Top', 'Right', 'Bottom', 'Left'])
                  n.style['padding' + side + suffix] = -1;
                for (const key of [
                  'ColumnStart',
                  'ColumnSpan',
                  'RowStart',
                  'RowSpan',
                ])
                  n.style['grid' + key + suffix] = -1;
              },
              false,
              { label: 'Reset ' + device + ' overrides' },
            );
            renderInspector();
          }
          break;
        }
        case 'shortcuts':
          showShortcuts();
          break;
        case 'save-selection':
          await saveSelection();
          break;
        case 'pick-font': {
          const key = btn.dataset.fontKey;
          if (!['bodyFont', 'titleFont'].includes(key)) break;
          if (!C.canUpload || !window.wp?.media) {
            toast(t('Media access is unavailable.'), true);
            break;
          }
          const picker = wp.media({
            title: t('Choose a local font'),
            button: { text: t('Choose font') },
            library: {
              type: ['font/woff', 'font/woff2', 'application/font-woff'],
            },
            multiple: false,
          });
          picker.on('select', () => {
            const font = picker.state().get('selection').first().toJSON();
            mutate(() => (S.doc.settings[key] = font.id));
            renderInspector();
          });
          picker.open();
          break;
        }
        case 'new':
          await wizard();
          break;
        case 'new-blank':
          await newBlank();
          break;
        case 'template':
          await choosePattern(btn.dataset.template);
          break;
        case 'palette':
          choosePalette(btn.dataset.palette);
          break;
        case 'close-panel':
          designer?.flush();
          setPanelOpen(false, true);
          break;
        case 'toggle-panel': {
          designer?.flush();
          const open = S.preview || !S.panelOpen;
          if (S.preview) setPreview(false);
          setPanelOpen(open, true);
          break;
        }
        case 'panel': {
          const target = btn.dataset.panel;
          if (target === 'modules' && !S.doc) {
            const ready = await ensureDesignDocument();
            if (ready) {
              panel('modules', true);
              break;
            }
          }
          panel(target, true);
          break;
        }
        case 'start-page':
          await startCurrentPage();
          break;
        case 'edit-view':
          await editCurrentView();
          break;
        case 'find-replace':
          showFindReplace();
          break;
        case 'export-text':
          exportText();
          break;
        case 'links-panel':
          panel('links');
          break;
        case 'image-slot': {
          const image = window.DIGIBLStudioUI.audit(S.doc, C.modules).images[
            Number(btn.dataset.index)
          ];
          if (image) {
            setMode('content');
            selectNode(image.id);
          }
          break;
        }
        case 'filter-pattern':
          S.templateFamily = btn.dataset.family;
          S.templateLimit = 12;
          renderPatternGrid();
          break;
        case 'more-patterns':
          S.templateLimit += 12;
          renderPatternGrid();
          break;
        case 'content-mode':
          if (S.doc) setMode('content');
          else panel('content');
          break;
        case 'design-mode':
          setMode('design');
          break;
        case 'fill-slot':
          selectNode(btn.dataset.id);
          break;
        case 'open':
          await openDocument(btn.dataset.id);
          break;
        case 'home':
          if (await dashboard()) history.replaceState(null, '', C.adminUrl);
          break;
        case 'prev':
          S.page--;
          await loadDocuments();
          break;
        case 'next':
          S.page++;
          await loadDocuments();
          break;
        case 'tab':
          S.tab = btn.dataset.tab;
          renderLeft();
          break;
        case 'inspector':
          showInspector();
          S.inspector = btn.dataset.inspector;
          renderInspector();
          break;
        case 'add': {
          if (!S.doc && !(await ensureDesignDocument())) break;
          addNode(btn.dataset.module);
          break;
        }
        case 'add-section': {
          if (!S.doc && !(await ensureDesignDocument())) {
            panel('modules', true);
            break;
          }
          addNode('section');
          break;
        }
        case 'add-row': {
          if (!S.doc && !(await ensureDesignDocument())) break;
          addRow(btn.dataset.presetRow.split(',').map(Number));
          break;
        }
        case 'clear-setting':
          mutate(() => (S.doc.settings[btn.dataset.settingKey] = ''));
          renderInspector();
          break;
        case 'clear-style': {
          const n = find(S.selected)?.node;
          if (n) mutate(() => (n.style[btn.dataset.styleKey] = ''));
          renderInspector();
          break;
        }
        case 'library':
          panel('tools');
          break;
        case 'document-settings':
          showInspector();
          S.inspector = 'document';
          renderInspector();
          break;
        case 'done':
          showDone();
          break;
        case 'select':
          selectNode(btn.dataset.id);
          break;
        case 'up':
          reorder(S.selected, -1);
          break;
        case 'down':
          reorder(S.selected, 1);
          break;
        case 'duplicate':
          duplicate(S.selected);
          break;
        case 'remove':
          removeNode(S.selected);
          break;
        case 'save':
          await save();
          break;
        case 'publish':
          await publish();
          break;
        case 'device':
          S.device = btn.dataset.device;
          $$('[data-device]').forEach((x) =>
            x.classList.toggle('active', x === btn),
          );
          resizeFrame();
          renderInspector();
          break;
        case 'preview':
          designer?.flush();
          setPreview(!S.preview);
          break;
        case 'undo':
        case 'redo':
          applyHistory(a);
          break;
        case 'check':
          showQuality();
          break;
        case 'display-rules': await studioTools.rules(); break;
        case 'loop-builder': await studioTools.loop(); break;
        case 'package-export': await studioTools.exportPackage(); break;
        case 'package-section': await studioTools.exportPackage(true); break;
        case 'package-import': studioTools.importPackage(); break;

        case 'export':
          exportDoc();
          break;
        case 'import':
          importDoc();
          break;
        case 'import-design':
          await importDesign();
          break;
        case 'save-template':
          await saveTemplate();
          break;
        case 'history':
          await showHistory();
          break;
        case 'post-settings':
          window.open(S.editUrl, '_blank', 'noopener');
          break;
        case 'open-page':
          window.open(S.url, '_blank', 'noopener');
          break;
      }
    } catch (error) {
      toast(error.message, true);
    }
  });
  let documentSearchTimer;
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el.matches('[data-pattern-search]')) {
      S.templateQuery = el.value;
      S.templateLimit = 12;
      renderPatternGrid();
      return;
    }
    if (el.matches('[data-module-search]')) {
      S.query = el.value;
      renderModuleGrid();
      return;
    }
    if (el.matches('[data-search-docs]')) {
      clearTimeout(documentSearchTimer);
      documentSearchTimer = setTimeout(() => {
        S.page = 1;
        loadDocuments();
      }, 300);
      return;
    }
    if (!S.doc || S.publishing || S.finishing) return;
    if (el.matches('[data-document-title],[data-doc-field]')) {
      const key = el.dataset.docField || 'title';
      mutate(() => {
        const previous = S.doc[key];
        S.doc[key] = el.value;
        if (key === 'title') {
          walk(S.doc.nodes, (n) => {
            if (n.type === 'hero' && n.props.title === previous)
              n.props.title = el.value;
          });
        }
      }, true);
      if (key === 'title' && !el.matches('[data-document-title]'))
        $('[data-document-title]').value = el.value;
      return;
    }
    if (el.matches('[data-setting]')) {
      if (el.dataset.fontUnit === 'pt' && !el.checkValidity()) return;
      mutate(
        () =>
          (S.doc.settings[el.dataset.setting] =
            el.type === 'checkbox'
              ? el.checked
              : el.type === 'number'
                ? el.dataset.fontUnit === 'pt' ? window.DIGIBLCompactType.toPixels(el.value) : Number(el.value)
                : el.value),
        true,
      );
      return;
    }
    if (el.matches('[data-style]')) {
      if (el.dataset.fontUnit === 'pt' && !el.checkValidity()) return;
      const node = find(S.selected)?.node;
      if (node)
        mutate(() => {
          node.style[el.dataset.style] =
            el.type === 'checkbox'
              ? el.checked
              : el.type === 'number'
                ? el.dataset.fontUnit === 'pt' ? window.DIGIBLCompactType.toPixels(el.value) : Number(el.value)
                : el.value;
          if (el.dataset.style === 'space') node.style.customSpacing = true;
          if (el.dataset.style.startsWith('align')) {
            node.style.alignExplicit = true;
            if (
              el.dataset.style === 'align' &&
              Object.hasOwn(node.props, 'textAlign')
            )
              node.props.textAlign = el.value;
            const key = el.dataset.style;
            for (const value of Object.values(node.style.typography || {})) {
              if (value && typeof value === 'object') delete value[key];
            }
          }
          const key = el.dataset.style;
          if (
            /^font(Desktop|Tablet|Mobile)$/.test(key) &&
            window.DIGIBLCardEditor
          ) {
            const role = window.DIGIBLCardEditor.mainRole(node.type),
              part = node.style.typography?.[role];
            if (part)
              delete part['size' + (key === 'fontDesktop' ? '' : key.slice(4))];
          }
        }, true);
    }
  });
  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.matches('[data-pattern-family]')) {
      S.templateFamily = el.value;
      S.templateLimit = 12;
      renderPatternGrid();
    }
    if (el.matches('[data-module-group]')) {
      S.group = el.value;
      renderModuleGrid();
    }
    if (el.matches('[data-language]')) {
      document.querySelectorAll('[data-language]').forEach(select=>select.disabled=true);
      window.DIGIBLLanguage.set(el.value).then(() => {
        language = window.DIGIBLLanguage.language;
        if (C.frontend || S.doc) renderEditor(); else dashboard();
        window.DIGIBLLanguage.mark();
      }).catch((error) => { toast(t(error.message||'Language could not be saved. Please try again.'), true); el.value=window.DIGIBLLanguage.mode; }).finally(() => { document.querySelectorAll('[data-language]').forEach(select=>select.disabled=false); });
    }
  });
  window.addEventListener('beforeunload', (e) => {
    if (!S.exiting && (S.dirty || S.interaction || uploadsPending())) {
      persistLocal();
      e.preventDefault();
      e.returnValue = '';
    }
  });
  window.addEventListener('keydown', (e) => {
    if (panelKey(e)) return;
    if (!S.doc) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (!document.querySelector('dialog[open]')) save().catch(() => {});
    }
    const typing = e.target.closest?.(
      'input,textarea,select,[contenteditable=true]',
    );
    if (!typing && !document.querySelector('dialog[open]')) {
      const key = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      if (mod && ['z', 'y'].includes(key)) {
        e.preventDefault();
        $(
          '[data-action=' + (key === 'y' || e.shiftKey ? 'redo' : 'undo') + ']',
        )?.click();
      } else if (mod && key === 'k') {
        e.preventDefault();
        panel('modules', true);
        setTimeout(() => $('[data-module-search]')?.focus(), 0);
      } else if (!mod && key === 'r') {
        e.preventDefault();
        const devices = ['desktop', 'tablet', 'mobile'],
          step = e.shiftKey ? -1 : 1,
          next =
            devices[
              (devices.indexOf(S.device) + step + devices.length) %
                devices.length
            ];
        $('[data-device="' + next + '"]')?.click();
      } else if (!mod && e.shiftKey && key === 'o') {
        e.preventDefault();
        panel('structure', true);
      } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        reorder(S.selected, e.key === 'ArrowUp' ? -1 : 1);
      } else if (!mod && e.key === '?') {
        e.preventDefault();
        showShortcuts();
      } else if (mod && key === 'd') {
        e.preventDefault();
        duplicate(S.selected);
      } else if (mod && key === 'c') {
        e.preventDefault();
        copyNode();
      } else if (mod && key === 'v') {
        e.preventDefault();
        try {
          pasteNode();
        } catch (error) {
          toast(error.message, true);
        }
      } else if (e.key === 'Delete') {
        e.preventDefault();
        removeNode(S.selected);
      }
    }
  });
  // Server writes happen only through explicit Save/Publish/Discard actions. Local recovery is browser-only.
  async function start() {
    try {
      if (C.frontend && C.post > 0 && !C.managed) {
        if (C.canPrepare) await startCurrentPage();
        else openPageView();
      } else if (C.post > 0) await openDocument(C.post);
      else if (C.frontend) openPageView();
      else await dashboard();
    } catch (e) {
      window.DIGIBLStartup?.fail(e.message);
      toast(e.message, true);
    }
  }
  const {
    responsiveDesign,
    gridControls,
    gridPlacement,
    flexContainerControls,
    flexItemControls,
  } = window.DIGIBLEditorServices.layoutControls({
    S,
    escape,
    t,
    selectHTML,
    b,
    find,
  });
  const { renderField, renderImage } = window.DIGIBLEditorServices.fields({
    escape,
    t,
    mutate,
    C,
    updateField,
    renderInspector,
    clone,
    b,
    xIcon,
    media,
    setAt,
    icon,
    ensurePollOptionIds,
    selectHTML,
    uid,
    chooseNativeSection,
    toast,
    S,
    imageLayout,
    valueAt,
    applyImage,
    uploadIntoImage,
  });
  const {
    showComponents,
    showComponentDefinition,
    showComponentUsage,
    renderComponentInspector,
  } = window.DIGIBLEditorServices.components({
    S,
    getDesigner: () => designer,
    dialog,
    escape,
    t,
    C,
    b,
    api,
    find,
    mutate,
    closeDialog,
    renderInspector,
    defaultNode,
    commitLayout,
    clone,
    toast,
    walk,
    uid,
    professionalGuard,
    status,
    labelDialog,
    focusAfterRender,
    selectHTML,
    schedulePreview,
    media,
    updateField,
    renderField,
    normalize,
  });
  editorServices.visualStudios = window.DIGIBLEditorServices.visualStudios({
    S,
    getDesigner: () => designer,
    find,
    clone,
    dialog,
    escape,
    t,
    animationStudioControls,
    b,
    ANIMATION_META,
    media,
    defaultNode,
    mutate,
    closeDialog,
    renderInspector,
    toast,
    surfaceValue,
    presetGallery,
    SURFACE_PRESETS,
    SURFACE_META,
    surfaceControls,
    focusAfterRender,
    surfaceDefaults,
    updateSurfacePreview,
    studioImageDefault,
    buttonValue,
    buttonDefaults,
    buttonControls,
    updateButtonPreview,
    audioValue,
    C,
    api,
    uploadAudioBlob,
    clearEditors,
    getLanguage: () => language,
    $,
    BUTTON_PRESETS,
    uploadImage,
    cardMedia,
    outline,
    highlight,
    selectHTML,
    status,
    schedulePreview,
  });
  editorServices.savedVersions = window.DIGIBLEditorServices.savedVersions({
    t,
    getLanguage: () => language,
    S,
    normalize,
    clone,
    mutate,
    outline,
    renderEditor,
    toast,
    dialog,
    escape,
    b,
    closeDialog,
    api,
    C,
    renderLeft,
  });
  editorServices.preview = window.DIGIBLEditorServices.preview({
    S,
    $,
    t,
    mutate,
    highlight,
    resizeFrame,
    getDesigner: () => designer,
    selectNode,
    panelKey,
    dropData,
    find,
    C,
    showInspector,
    api,
    escape,
    getLanguage: () => language,
  });
  window.DIGIBLWorkflow?.configure({
    t,
    api,
    dialog,
    close: closeDialog,
    toast,
    canonical: normalize,
    groups: C.styleGroups || {},
    modules: C.modules,
    site: C.adminUrl,
    user: C.user,
    doc: () => S.doc,
    selected: () => S.selected,
    node: (id = S.selected) => find(id)?.node,
    session: () => S.session,
    documentKey: () => S.id || 'local:' + S.session,
    frame: () => $('#dbs-frame'),
    walk,
    bindDrags,
    highlight,
    moduleIcon: (type) => window.DIGIBLStudioUI.moduleIcon(type),
    flush: () => designer?.flush(),
    select: selectNode,
    commitStyle(id, style, label) {
      const node = find(id)?.node;
      if (!node) return;
      mutate(() => (node.style = style), false, { label });
      renderInspector();
    },
  });
  window.DIGIBLGlobalStyles.configure({
    t,
    api,
    dialog,
    close: closeDialog,
    groups: C.styleGroups || {},
    canManage: C.canManage,
    walk,
    node: (id = S.selected) => find(id)?.node,
    session: () => S.session,
    flush: () => designer?.flush(),
    refresh: () => {
      if (S.doc) {
        renderInspector();
        schedulePreview();
      }
    },
    commitStyle(id, style, label, options = {}) {
      const node = find(id)?.node;
      if (!node) return;
      mutate(() => (node.style = style), false, { label, ...options });
      renderInspector();
    },
  });
  const studioTools = window.DIGIBLEditorServices.studioTools({S,C,t,escape,clone,api,dialog,closeDialog,toast,find,mutate,renderInspector,defaultNode,normalize,commitLayout});
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
