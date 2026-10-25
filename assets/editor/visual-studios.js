(function (global) {
  'use strict';
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.visualStudios = function ({
    S,
    getDesigner,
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
    getLanguage,
    $,
    BUTTON_PRESETS,
    uploadImage,
    cardMedia,
    outline,
    highlight,
    selectHTML,
    status,
    schedulePreview,
  }) {
    function showAnimationStudio() {
      if (!S.doc) return;
      getDesigner()?.flush();
      const nodeId = S.selected,
        node = find(nodeId)?.node;
      if (!node || node.type !== 'animation-scene') return;
      const session = S.session;
      let draft = clone(node.props);
      const modal = dialog(
        '<div class="dbs-studio-heading"><span class="dbs-eyebrow">' +
          escape(t('ELEMENT MOTION')) +
          '</span><h2>' +
          escape(t('Animation Studio')) +
          '</h2><p>' +
          escape(
            t(
              'Create bounded motion with original local vector assets or a licensed image from your Media Library.',
            ),
          ) +
          '</p></div><div data-animation-controls></div>',
        { wide: true },
      );
      modal.classList.add('dbs-pro-dialog', 'dbs-animation-dialog');
      const guard = professionalGuard(modal);
      const render = () => {
        modal.querySelector('[data-animation-controls]').innerHTML =
          animationStudioControls(draft) +
          '<div class="dbs-animation-modal-actions">' +
          b('animation-open-audio', 'Open Audio Studio') +
          '</div><div class="dbs-studio-actions"><button type="button" class="dbs-ui-btn" data-animation-reset>' +
          escape(t('Reset animation')) +
          '</button><button type="button" class="dbs-ui-btn dbs-primary" data-animation-apply>' +
          escape(t('Apply animation')) +
          '</button></div>';
        bind();
      };
      const bind = () => {
        modal.querySelectorAll('[data-animation-asset]').forEach(
          (button) =>
            (button.onclick = () => {
              draft.asset = button.dataset.animationAsset;
              guard.changed();
              render();
            }),
        );
        modal.querySelectorAll('[data-animation-key]').forEach((input) => {
          const update = () => {
            const key = input.dataset.animationKey;
            draft[key] =
              input.type === 'number' ? Number(input.value) : input.value;
            guard.changed();
            const preview = modal.querySelector(
              '[data-animation-preview-actor]',
            );
            if (preview && key === 'asset')
              preview.textContent = (ANIMATION_META[draft.asset] ||
                ANIMATION_META.woman)[2];
          };
          input.oninput = update;
          input.onchange = update;
        });
        modal
          .querySelector('[data-action=animation-image]')
          ?.addEventListener('click', () =>
            media(false, (items) => {
              if (items[0]) {
                draft.customImage = {
                  ...items[0],
                  ratio: 'auto',
                  fit: 'contain',
                  sizeMode: 'custom',
                  width: 100,
                  maxWidth: 0,
                  frameHeight: 0,
                  align: 'center',
                  zoom: 100,
                };
                draft.asset = 'custom';
                guard.changed();
                render();
              }
            }),
          );
        modal.querySelector('[data-animation-reset]').onclick = () => {
          draft = clone(defaultNode('animation-scene').props);
          guard.changed();
          render();
        };
        modal.querySelector('[data-action=animation-open-audio]').onclick =
          () => {
            if (S.session !== session) return;
            const current = find(nodeId)?.node;
            if (!current) return;
            mutate(() => Object.assign(current.props, clone(draft)), false, {
              label: 'Configure animation motion',
            });
            guard.destroy();
            closeDialog();
            renderInspector();
            showAudioStudio('node');
          };
        modal.querySelector('[data-animation-apply]').onclick = () => {
          if (S.session !== session) {
            toast(t('The page changed. Reopen Animation Studio.'), true);
            return;
          }
          const current = find(nodeId)?.node;
          if (!current) {
            toast(t('The animated element is no longer available.'), true);
            return;
          }
          mutate(() => Object.assign(current.props, clone(draft)), false, {
            label: 'Configure animation motion',
          });
          guard.destroy();
          closeDialog();
          renderInspector();
        };
      };
      render();
    }
    function showAppearanceStudio(scope = 'node') {
      if (!S.doc) return;
      getDesigner()?.flush();
      const session = S.session,
        nodeId = scope === 'node' ? S.selected : '',
        source =
          scope === 'document' ? S.doc.settings : find(nodeId)?.node?.style;
      if (!source) return;
      let draft = surfaceValue(source.appearance);
      const modal = dialog(
        '<div class="dbs-studio-heading"><span class="dbs-eyebrow">' +
          escape(
            t(scope === 'document' ? 'DOCUMENT DESIGN' : 'ELEMENT DESIGN'),
          ) +
          '</span><h2>' +
          escape(t('Background Studio')) +
          '</h2><p>' +
          escape(
            t(
              'Choose a professional foundation, then adjust its structured controls.',
            ),
          ) +
          '</p></div><div class="dbs-appearance-layout"><div data-studio-presets></div><aside data-studio-controls></aside></div>',
        { wide: true },
      );
      modal.classList.add('dbs-pro-dialog', 'dbs-appearance-dialog');
      const guard = professionalGuard(modal);
      const render = (focusSelector = '') => {
        modal.querySelector('[data-studio-presets]').innerHTML = presetGallery(
          SURFACE_PRESETS,
          SURFACE_META,
          draft.preset,
          'surface',
        );
        modal.querySelector('[data-studio-controls]').innerHTML =
          surfaceControls(draft) +
          '<div class="dbs-studio-actions"><button type="button" class="dbs-ui-btn" data-surface-reset>' +
          escape(t('Reset appearance')) +
          '</button><button type="button" class="dbs-ui-btn dbs-primary" data-surface-apply>' +
          escape(t('Apply background')) +
          '</button></div>';
        bind();
        if (focusSelector) focusAfterRender(modal, focusSelector);
      };
      const bind = () => {
        modal.querySelectorAll('[data-surface-preset]').forEach(
          (button) =>
            (button.onclick = () => {
              draft = {
                ...surfaceDefaults(),
                preset: button.dataset.surfacePreset,
              };
              guard.changed();
              render('[data-surface-preset="' + draft.preset + '"]');
            }),
        );
        modal.querySelectorAll('[data-surface-key]').forEach((input) => {
          const update = () => {
            const key = input.dataset.surfaceKey;
            draft[key] =
              input.type === 'number' ? Number(input.value) : input.value;
            if (key === 'mode' && draft.mode !== 'none') draft.preset = 'none';
            guard.changed();
            if (key === 'mode') render('[data-surface-key="mode"]');
            else updateSurfacePreview(modal, draft);
          };
          if (input.tagName === 'SELECT') input.onchange = update;
          else input.oninput = update;
        });
        modal.querySelectorAll('[data-surface-image-key]').forEach(
          (input) =>
            (input.oninput = () => {
              const key = input.dataset.surfaceImageKey;
              draft.image = {
                ...studioImageDefault(),
                ...(draft.image || {}),
                [key]: Number(input.value),
              };
              const output = modal.querySelector(
                '[data-surface-image-value="' + key + '"]',
              );
              if (output) output.textContent = input.value;
              guard.changed();
              updateSurfacePreview(modal, draft);
            }),
        );
        modal.querySelectorAll('[data-surface-colour]').forEach(
          (input) =>
            (input.oninput = () => {
              draft[input.dataset.surfaceColour] = input.value;
              guard.changed();
              updateSurfacePreview(modal, draft);
            }),
        );
        modal.querySelectorAll('[data-surface-clear]').forEach(
          (button) =>
            (button.onclick = () => {
              const key = button.dataset.surfaceClear;
              draft[key] = '';
              guard.changed();
              render('[data-surface-clear="' + key + '"]');
            }),
        );
        const choose = modal.querySelector('[data-action=surface-image]');
        if (choose)
          choose.onclick = () =>
            media(false, (items) => {
              if (!modal.isConnected || S.session !== session || !items[0])
                return;
              draft.preset = 'none';
              draft.mode = 'image';
              draft.image = { ...studioImageDefault(), ...items[0] };
              guard.changed();
              render('[data-action="surface-image"]');
            });
        modal
          .querySelector('[data-surface-remove-image]')
          ?.addEventListener('click', () => {
            draft.image = studioImageDefault();
            guard.changed();
            render('[data-action="surface-image"]');
          });
        modal.querySelector('[data-surface-reset]').onclick = () => {
          draft = surfaceDefaults();
          guard.changed();
          render('[data-surface-reset]');
        };
        modal.querySelector('[data-surface-apply]').onclick = () => {
          if (S.session !== session) {
            toast(t('The page changed. Reopen Background Studio.'), true);
            return;
          }
          const node = nodeId ? find(nodeId)?.node : null;
          if (nodeId && !node) {
            toast(t('The selected element is no longer available.'), true);
            return;
          }
          mutate(
            () => {
              const target = scope === 'document' ? S.doc.settings : node.style;
              target.appearance = clone(draft);
            },
            false,
            {
              label:
                scope === 'document'
                  ? 'Change document background'
                  : 'Change element background',
            },
          );
          guard.destroy();
          closeDialog();
          renderInspector();
        };
      };
      render();
    }
    function showButtonStudio(scope = 'node') {
      if (!S.doc) return;
      getDesigner()?.flush();
      const session = S.session,
        nodeId = scope === 'node' ? S.selected : '',
        source =
          scope === 'document' ? S.doc.settings : find(nodeId)?.node?.style;
      if (!source) return;
      let draft = buttonValue(source.buttonStyle);
      const modal = dialog(
        '<div class="dbs-studio-heading"><span class="dbs-eyebrow">' +
          escape(
            t(scope === 'document' ? 'DOCUMENT BUTTONS' : 'ELEMENT BUTTONS'),
          ) +
          '</span><h2>' +
          escape(t('Button Studio')) +
          '</h2><p>' +
          escape(
            t(
              'Choose a button treatment, then tune colours, dimensions and interaction.',
            ),
          ) +
          '</p></div><div class="dbs-appearance-layout"><div data-button-presets></div><aside data-button-controls></aside></div>',
        { wide: true },
      );
      modal.classList.add('dbs-pro-dialog', 'dbs-appearance-dialog');
      const guard = professionalGuard(modal);
      const buttonGalleryState = {};
      const render = (focusSelector = '') => {
        window.DIGIBLButtonGallery.mount(
          modal.querySelector('[data-button-presets]'),
          {
            t,
            state: buttonGalleryState,
            value: () => draft.preset,
            onSelect: (p) => {
              draft = { ...buttonDefaults(), preset: p };
              guard.changed();
              render();
            },
          },
        );
        modal.querySelector('[data-button-controls]').innerHTML =
          buttonControls(draft) +
          '<div class="dbs-studio-actions"><button type="button" class="dbs-ui-btn" data-button-reset>' +
          escape(t('Reset to inherited')) +
          '</button><button type="button" class="dbs-ui-btn dbs-primary" data-button-apply>' +
          escape(t('Apply button design')) +
          '</button></div>';
        bind();
        if (focusSelector) focusAfterRender(modal, focusSelector);
      };
      const bind = () => {
        modal.querySelectorAll('[data-button-preset]').forEach(
          (button) =>
            (button.onclick = () => {
              draft = {
                ...buttonDefaults(),
                preset: button.dataset.buttonPreset,
              };
              guard.changed();
              render('[data-button-preset="' + draft.preset + '"]');
            }),
        );
        modal.querySelectorAll('[data-button-key]').forEach((input) => {
          const update = () => {
            draft[input.dataset.buttonKey] =
              input.type === 'number' ? Number(input.value) : input.value;
            guard.changed();
            updateButtonPreview(modal, draft);
          };
          if (input.tagName === 'SELECT') input.onchange = update;
          else input.oninput = update;
        });
        modal.querySelectorAll('[data-button-colour]').forEach(
          (input) =>
            (input.oninput = () => {
              draft[input.dataset.buttonColour] = input.value;
              guard.changed();
              updateButtonPreview(modal, draft);
            }),
        );
        modal.querySelectorAll('[data-button-clear]').forEach(
          (button) =>
            (button.onclick = () => {
              const key = button.dataset.buttonClear;
              draft[key] = '';
              guard.changed();
              render('[data-button-clear="' + key + '"]');
            }),
        );
        modal.querySelector('[data-button-reset]').onclick = () => {
          draft = buttonDefaults();
          guard.changed();
          render('[data-button-reset]');
        };
        modal.querySelector('[data-button-apply]').onclick = () => {
          if (S.session !== session) {
            toast(t('The page changed. Reopen Button Studio.'), true);
            return;
          }
          const node = nodeId ? find(nodeId)?.node : null;
          if (nodeId && !node) {
            toast(t('The selected element is no longer available.'), true);
            return;
          }
          mutate(
            () => {
              const target = scope === 'document' ? S.doc.settings : node.style;
              target.buttonStyle = clone(draft);
              if (
                scope === 'node' &&
                node.type === 'button' &&
                draft.preset !== 'inherit'
              ) {
                node.props.background = '';
                node.props.textColor = '';
              }
              if (
                scope === 'node' &&
                node.type === 'button' &&
                node.style.typography?.body
              ) {
                delete node.style.typography.body.color;
              }
            },
            false,
            {
              label:
                scope === 'document'
                  ? 'Change document buttons'
                  : 'Change element buttons',
            },
          );
          guard.destroy();
          closeDialog();
          renderInspector();
        };
      };
      render();
    }
    function showAudioStudio(scope = 'node') {
      if (!S.doc) return;
      getDesigner()?.flush();
      const session = S.session,
        nodeId = scope === 'node' ? S.selected : '',
        node = nodeId ? find(nodeId)?.node : null,
        source = scope === 'document' ? S.doc.settings : node?.style;
      if (!source) return;
      if (!window.DIGIBLAudioStudio) {
        toast(t('Audio Studio could not be loaded. Reload the editor.'), true);
        return;
      }
      let draft = audioValue(source.audio);
      if (
        draft.enabled !== 'yes' &&
        draft.override !== 'yes' &&
        node?.props.audioEnabled === 'yes'
      ) {
        draft = audioValue({
          enabled: 'yes',
          preset: node.props.audioEffect,
          volume: node.props.audioVolume,
          cooldown: node.props.audioCooldown,
          repeat: node.props.audioRepeat,
        });
      }
      const modal = dialog('<h2>' + escape(t('Audio Studio')) + '</h2>', {
        wide: true,
      });
      modal.classList.add('dbs-pro-dialog', 'dbs-audio-dialog');
      const guard = professionalGuard(modal);
      window.DIGIBLAudioStudio.mount(modal, {
        draft,
        t,
        canUpload: C.canUpload,
        defaults: audioValue,
        changed: () => guard.changed(),
        close: () => guard.requestClose(),
        api,
        upload: uploadAudioBlob,
        media: (done) => {
          if (!window.wp?.media) {
            toast(t('Media access is unavailable.'), true);
            return;
          }
          const origin = document.activeElement;
          if (modal.open) modal.close();
          const picker = wp.media({
            title: t('Choose audio'),
            button: { text: t('Use recording') },
            library: { type: 'audio' },
            multiple: false,
          });
          picker.on('select', () => {
            const item = picker.state().get('selection').first().toJSON();
            done({
              url: item.url,
              name: item.title || item.filename || 'Audio',
              attachmentId: item.id,
            });
          });
          picker.on('close', () => {
            if (modal.isConnected) {
              if (!modal.open) modal.showModal();
              if (origin?.isConnected) origin.focus({ preventScroll: true });
            }
          });
          picker.open();
        },
        apply: (value) => {
          if (S.session !== session) {
            toast(t('The page changed. Reopen Audio Studio.'), true);
            return;
          }
          const current = nodeId ? find(nodeId)?.node : null;
          if (nodeId && !current) {
            toast(t('The selected element is no longer available.'), true);
            return;
          }
          mutate(
            () => {
              (scope === 'document' ? S.doc.settings : current.style).audio =
                value;
              if (current) {
                for (const k of ['audioEnabled', 'actionAudioEnabled'])
                  if (Object.hasOwn(current.props, k)) current.props[k] = 'no';
              }
            },
            false,
            { label: 'Change audio treatment' },
          );
          guard.destroy();
          closeDialog();
          renderInspector();
        },
      });
    }
    function showCardEditor(id) {
      if (!S.doc || document.querySelector('.dbs-card-editor')) return;
      getDesigner()?.flush();
      clearEditors();
      const at = find(id);
      if (!at) return;
      const session = S.session,
        original = JSON.stringify(at.node),
        contextId = S.id || 0;
      S.selected = id;
      const cardDoc = (node) => ({ ...clone(S.doc), nodes: [node] });
      const contextDoc = (node) => {
        const doc = clone(S.doc);
        const found = find(node.id, doc.nodes);
        if (found) found.list[found.index] = clone(node);
        return doc;
      };
      window.DIGIBLCardEditor.open({
        node: at.node,
        modules: C.modules,
        t,
        language: getLanguage(),
        css: C.css,
        iconsUrl: C.iconsUrl,
        canUpload: C.canUpload,
        pageAudio: clone(S.doc.settings.audio || {}),
        previewWidth: $('#dbs-frame')?.clientWidth || S.doc.settings.width,
        surfacePresets: SURFACE_PRESETS,
        buttonPresets: BUTTON_PRESETS,
        preview: (node, signal) =>
          api('preview', 'POST', { doc: contextDoc(node), contextId }, signal),
        validate: (node) =>
          api('preview', 'POST', {
            doc: cardDoc(node),
            contextId,
            validateCard: true,
          }),
        upload: uploadImage,
        media: cardMedia,
        audioOptions: (parent) => ({
          t,
          canUpload: C.canUpload,
          defaults: audioValue,
          changed: () => {},
          api,
          upload: uploadAudioBlob,
          media: (callback) => cardMedia(parent, 'audio', callback),
        }),
        onSave: (node) => {
          const current = find(id);
          if (
            S.session !== session ||
            !current ||
            JSON.stringify(current.node) !== original
          )
            throw Error(
              t(
                'The card changed elsewhere. Close this window and reopen it before saving.',
              ),
            );
          if (JSON.stringify(node) === original) return;
          mutate(
            () => {
              current.list[current.index] = clone(node);
            },
            false,
            { label: 'Edit card', outline: true },
          );
          toast(
            t(
              'Card applied to the draft. Save draft or Publish to store the page.',
            ),
          );
        },
        onClose: () => {
          renderInspector();
          highlight();
        },
      });
    }
    function professionalGuard(modal) {
      let dirty = false;
      const unload = (e) => {
        if (dirty && modal.isConnected) {
          e.preventDefault();
          e.returnValue = '';
        }
      };
      window.addEventListener('beforeunload', unload);
      const controller = {
        clean() {
          dirty = false;
        },
        destroy() {
          dirty = false;
          window.removeEventListener('beforeunload', unload);
        },
        changed() {
          dirty = true;
        },
      };
      const close = () => {
        if (!dirty || confirm(t('Discard the prepared changes?'))) {
          controller.destroy();
          closeDialog();
        }
      };
      modal.addEventListener('input', () => (dirty = true));
      modal.addEventListener('change', (e) => {
        if (!e.target.matches('[data-type-role]')) dirty = true;
      });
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
      modal.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          e.stopPropagation();
        }
      });
      modal.addEventListener('dbs:close', () => controller.destroy(), {
        once: true,
      });
      controller.requestClose = close;
      return controller;
    }
    function professionalFrame(frame, html) {
      frame.srcdoc =
        '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; img-src http: https: data:; style-src &#39;unsafe-inline&#39; http: https:; font-src http: https: data:"><link rel="stylesheet" href="' +
        escape(C.css) +
        '"><style>body{margin:0;padding:16px;background:#fff}</style></head><body>' +
        html +
        '</body></html>';
      frame.hidden = false;
    }
    async function showTypography() {
      if (!C.canManage) return;
      const session = S.session;
      const modal = dialog(
        '<h2>' +
          escape(t('Global typography')) +
          '</h2><p>' +
          escape(
            t(
              'These styles affect linked Digiter content across the site. Local font-size overrides keep priority.',
            ),
          ) +
          '</p><div data-typography-body>' +
          escape(t('Loading…')) +
          '</div><p role="status"></p>',
        { wide: true },
      );
      modal.classList.add('dbs-pro-dialog');
      const guard = professionalGuard(modal);
      let serial = 0;
      try {
        const data = await api('typography');
        if (!modal.isConnected) return;
        let config = clone(data.typography),
          role = 'body',
          fontControl = null;
        const body = modal.querySelector('[data-typography-body]');
        body.innerHTML =
          '<label class="dbs-check"><input type="checkbox" data-type-enabled ' +
          (config.enabled ? 'checked' : '') +
          '> ' +
          escape(t('Enable global typography')) +
          '</label><label>' +
          escape(t('Text role')) +
          selectHTML(
            'data-type-role',
            ['body', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'link', 'button'],
            'body',
          ) +
          '</label><div data-type-controls class="dbs-pro-fields"></div><div class="dbs-pro-actions">' +
          b('type-preview', 'Preview typography') +
          b('type-save', 'Save global typography', '', 'dbs-primary') +
          '</div><iframe data-type-preview title="' +
          escape(t('Typography preview')) +
          '" sandbox="" hidden></iframe>';
        const status = modal.querySelector('[role=status]'),
          frame = body.querySelector('iframe');
        const invalidate = () => {
          serial++;
          frame.hidden = true;
          status.textContent = t('Preview the styles or save explicitly.');
        };
        function controls() {
          fontControl?.destroy();
          const s = config.styles[role];
          body.querySelector('[data-type-controls]').innerHTML =
            '<label>' +
            escape(t('Font family')) +
            selectHTML(
              'data-type-value="family"',
              [
                ...new Set([
                  'inherit',
                  ...Object.keys(C.fontLibrary?.system || {}),
                  s.family,
                ]),
              ],
              s.family,
            ) +
            '</label>' +
            [
              ['size', 'Desktop size (pt)', 0, 90],
              ['sizeTablet', 'Tablet size (pt)', 0, 90],
              ['sizeMobile', 'Mobile size (pt)', 0, 90],
              ['weight', 'Font weight', 0, 900],
              ['lineHeight', 'Line height', 0, 3],
              ['letterSpacing', 'Letter spacing', -3, 12],
            ]
              .map(
                ([key, label, min, max]) =>
                  '<label>' +
                  escape(t(label)) +
                  '<input type="number" data-type-value="' +
                  key +
                  '" min="' +
                  min +
                  '" max="' +
                  max +
                  '" step="any" value="' +
                  (key.startsWith('size') ? window.DIGIBLCompactType.toPoints(s[key]) : s[key]) +
                  '"></label>',
              )
              .join('') +
            [
              'color',
              ...(['link', 'button'].includes(role) ? ['hoverColor'] : []),
            ]
              .map(
                (key) =>
                  '<label>' +
                  escape(t(key === 'color' ? 'Text colour' : 'Hover colour')) +
                  '<input data-type-value="' +
                  key +
                  '" value="' +
                  escape(s[key]) +
                  '" placeholder="#19324c"></label>',
              )
              .join('') +
            '<p class="dbs-grid-hint">' +
            escape(
              t('Sizes use points (pt); 0 inherits. Empty colours retain the existing design.'),
            ) +
            '</p>';
          body.querySelectorAll('[data-type-value]').forEach((input) => {
            input.oninput = () => {
              if (input.type === 'number' && !input.checkValidity()) return;
              s[input.dataset.typeValue] =
                input.type === 'number'
                  ? input.dataset.typeValue.startsWith('size')
                    ? window.DIGIBLCompactType.toPixels(input.value)
                    : Number(input.value)
                  : input.value;
              invalidate();
            };
            if (input.tagName === 'SELECT') input.onchange = input.oninput;
          });
          fontControl = window.DIGIBLFonts?.attach(
            body.querySelector('[data-type-value=family]'),
            { t, panelParent: body.querySelector('[data-type-controls]') },
          );
        }
        controls();
        body.querySelector('[data-type-role]').onchange = (e) => {
          role = e.target.value;
          controls();
        };
        body.querySelector('[data-type-enabled]').onchange = (e) => {
          config.enabled = e.target.checked;
          invalidate();
        };
        body.querySelector('[data-action=type-preview]').onclick = async (
          e,
        ) => {
          const token = ++serial;
          e.target.disabled = true;
          status.textContent = t('Preparing preview…');
          try {
            const preview = await api('typography/preview', 'POST', {
              typography: config,
            });
            if (modal.isConnected && token === serial) {
              professionalFrame(frame, preview.html);
              status.textContent = t(
                'Preview only. Global settings have not been saved.',
              );
            }
          } catch (error) {
            if (modal.isConnected && token === serial)
              status.textContent = t(error.message);
          } finally {
            e.target.disabled = false;
          }
        };
        body.querySelector('[data-action=type-save]').onclick = async (e) => {
          if (window.DIGIBLFonts?.isBusy()) {
            status.textContent = t('Wait for the current operation to finish.');
            return;
          }
          if (
            !confirm(
              t(
                'Apply these typography settings across Digiter content on the site?',
              ),
            )
          )
            return;
          const token = ++serial,
            submitted = clone(config);
          e.target.disabled = true;
          try {
            const saved = await api('typography', 'PUT', {
              revision: data.revision,
              typography: submitted,
            });
            data.revision = saved.revision;
            if (!modal.isConnected) return;
            if (token === serial) {
              config = saved.typography;
              guard.clean();
              controls();
            }
            status.textContent = t(
              'Global typography saved. Cached pages may need a cache refresh.',
            );
            if (S.session === session) schedulePreview();
          } catch (error) {
            if (modal.isConnected) {
              status.textContent = t(error.message);
              status.classList.add('dbs-pro-error');
            }
          } finally {
            e.target.disabled = false;
          }
        };
      } catch (error) {
        if (modal.isConnected)
          modal.querySelector('[role=status]').textContent = t(error.message);
      }
    }

    return {
      showAnimationStudio,
      showAppearanceStudio,
      showButtonStudio,
      showAudioStudio,
      showCardEditor,
      professionalGuard,
      professionalFrame,
      showTypography,
    };
  };
})(window);
