(function (global) {
  'use strict';
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.preview = function ({
    S,
    $,
    t,
    mutate,
    highlight,
    resizeFrame,
    getDesigner,
    selectNode,
    panelKey,
    dropData,
    find,
    C,
    showInspector,
    api,
    escape,
    getLanguage,
  }) {
    let previewController,
      previewTimer,
      frameObserver,
      previewSerial = 0;
    function mountThemePreview(frame, html) {
      S.frameHTML = html;
      const context = S.session + ':' + S.id + ':' + !!S.doc.settings.canvas;
      const apply = () => {
        const doc = frame.contentDocument,
          area = doc?.getElementById('dbs-editable-content');
        if (!area) {
          const indicator = $('[data-preview-loading]');
          if (indicator)
            indicator.textContent = t(
              'Theme preview unavailable. Reopen the editor or try the full-width canvas.',
            );
          return;
        }
        const result = window.DIGIBLPreviewDOM.update(area, S.frameHTML);
        if (result.deferred) return;
        doc
          .querySelectorAll('h1.entry-title,h1.wp-block-post-title')
          .forEach((title) => {
            if (area.contains(title)) return;
            title.textContent = S.doc.title;
            title.dataset.dbsDocumentTitle = '1';
            title.contentEditable = S.preview ? 'false' : 'true';
            title.spellcheck = true;
            title.onkeydown = (e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                title.blur();
              }
            };
            title.onblur = () => {
              if (S.preview) return;
              const value = title.textContent.trim();
              if (value && value !== S.doc.title) {
                mutate(() => (S.doc.title = value), false, {
                  label: 'Edit title',
                });
                const input = $('[data-document-title]');
                if (input) input.value = value;
              } else title.textContent = S.doc.title;
            };
          });
        doc.body.classList.toggle('dbs-edit-preview', !S.preview);
        window.DIGIBLFront.init(doc);
        window.dispatchEvent(
          new CustomEvent('digiter:preview', { detail: { document: doc } }),
        );
        highlight();
        resizeFrame();
        getDesigner()?.refresh();
      };
      if (frame.dataset.context === context) {
        if (frame.dataset.ready === '1') apply();
        return;
      }
      frame.dataset.context = context;
      frame.dataset.ready = '0';
      frameObserver?.disconnect();
      frame.onload = () => {
        const doc = frame.contentDocument;
        if (!doc?.body) return;
        const style = doc.createElement('style');
        style.textContent =
          'html{margin-top:0!important}#wpadminbar{display:none!important}.dbs-edit-preview [data-dbs-node]{position:relative;cursor:pointer;outline-offset:3px}.dbs-edit-preview [data-dbs-node]:hover{outline:1px dashed #8eb5e8}.dbs-edit-preview [data-dbs-document-title]{cursor:text;outline-offset:3px}.dbs-edit-preview [data-dbs-document-title]:hover{outline:1px dashed #8eb5e8}.dbs-edit-preview .dbs-selected{outline:2px solid #4785db!important}.dbs-edit-preview .dbs-hide-mobile,.dbs-edit-preview .dbs-hide-desktop{display:block!important;opacity:.45}.dbs-edit-preview .dbs-drop-target{outline:3px dashed #7868c2!important}#dbs-editable-content{min-height:180px}';
        doc.head.append(style);
        doc.addEventListener('click', (e) => {
          if (e.target.closest('[contenteditable=true],[data-dbs-ui]')) return;
          if (e.target.closest('a,button[type=submit]')) e.preventDefault();
          if (S.preview) return;
          const node = e.target.closest(
            '#dbs-editable-content [data-dbs-node]',
          );
          if (node) {
            e.preventDefault();
            e.stopPropagation();
            selectNode(node.dataset.dbsNode);
          }
        });
        doc.addEventListener('keydown', panelKey);
        doc.addEventListener('submit', (e) => e.preventDefault());
        doc.addEventListener('dragover', (e) => {
          const area = e.target.closest('#dbs-editable-content');
          if (!area) return;
          e.preventDefault();
          doc
            .querySelector('.dbs-drop-target')
            ?.classList.remove('dbs-drop-target');
          e.target.closest('[data-dbs-node]')?.classList.add('dbs-drop-target');
        });
        doc.addEventListener('drop', (e) => {
          if (!e.target.closest('#dbs-editable-content')) return;
          e.preventDefault();
          doc
            .querySelector('.dbs-drop-target')
            ?.classList.remove('dbs-drop-target');
          const target = e.target.closest('[data-dbs-node]');
          if (!target) return dropData(e, null, 'append');
          const at = find(target.dataset.dbsNode);
          if (!at) return;
          const rect = target.getBoundingClientRect();
          dropData(
            e,
            target.dataset.dbsNode,
            C.modules[at.node.type].container
              ? 'inside'
              : e.clientY > rect.top + rect.height / 2
                ? 'after'
                : 'before',
          );
          showInspector();
        });
        frame.dataset.ready = '1';
        apply();
      };
      const url = new URL(S.frameUrl, window.location.href);
      url.searchParams.set('digibl_canvas', S.doc.settings.canvas ? '1' : '0');
      frame.src = url.href;
    }
    function schedulePreview() {
      cancelPreview();
      if (S.interaction) return;
      previewTimer = setTimeout(updatePreview, 380);
    }
    async function updatePreview() {
      if (!S.doc || S.interaction) return;
      const seq = ++previewSerial,
        session = S.session;
      previewController?.abort();
      previewController = new AbortController();
      const indicator = $('[data-preview-loading]');
      if (indicator) indicator.textContent = '…';
      try {
        const data = await api(
          'preview',
          'POST',
          { doc: S.doc, contextId: S.id || 0 },
          previewController.signal,
        );
        if (
          seq !== previewSerial ||
          !S.doc ||
          session !== S.session ||
          S.interaction
        )
          return;
        const frame = $('#dbs-frame');
        if (!frame) return;
        if (C.frontend && S.frameUrl) {
          mountThemePreview(frame, data.html);
          if (indicator) indicator.textContent = '';
          return;
        }
        const existing = frame.contentDocument?.getElementById(
          'dbs-preview-content',
        );
        if (
          existing &&
          frame.dataset.previewSession === session &&
          frame.dataset.previewReady === '1'
        ) {
          const result = window.DIGIBLPreviewDOM.update(existing, data.html);
          if (result.changed) {
            window.DIGIBLFront.init(frame.contentDocument);
            window.dispatchEvent(
              new CustomEvent('digiter:preview', {
                detail: { document: frame.contentDocument },
              }),
            );
            highlight();
            resizeFrame();
            getDesigner()?.refresh();
          }
          if (indicator) indicator.textContent = '';
          return;
        }
        frameObserver?.disconnect();
        frame.dataset.previewSession = session;
        frame.dataset.previewReady = '0';
        frame.onload = () => {
          if (seq !== previewSerial || session !== S.session) return;
          const doc = frame.contentDocument;
          if (!doc) return;
          const host = doc.getElementById('dbs-preview-content');
          window.DIGIBLPreviewDOM.update(host, data.html);
          doc.body.classList.toggle('dbs-edit-preview', !S.preview);
          doc.addEventListener('keydown', panelKey);
          doc.addEventListener('click', (e) => {
            if (e.target.closest('[contenteditable=true],[data-dbs-ui]'))
              return;
            if (e.target.closest('a,button[type=submit]')) e.preventDefault();
            if (S.preview) return;
            const node = e.target.closest('[data-dbs-node]');
            if (node) {
              e.preventDefault();
              e.stopPropagation();
              selectNode(node.dataset.dbsNode);
            }
          });
          doc.addEventListener('dragover', (e) => {
            e.preventDefault();
            doc
              .querySelector('.dbs-drop-target')
              ?.classList.remove('dbs-drop-target');
            e.target
              .closest('[data-dbs-node]')
              ?.classList.add('dbs-drop-target');
          });
          doc.addEventListener('drop', (e) => {
            e.preventDefault();
            doc
              .querySelector('.dbs-drop-target')
              ?.classList.remove('dbs-drop-target');
            const target = e.target.closest('[data-dbs-node]');
            if (!target) return dropData(e, null, 'append');
            const at = find(target.dataset.dbsNode);
            const rect = target.getBoundingClientRect();
            dropData(
              e,
              target.dataset.dbsNode,
              C.modules[at.node.type].container
                ? 'inside'
                : e.clientY > rect.top + rect.height / 2
                  ? 'after'
                  : 'before',
            );
          });
          window.DIGIBLFront.init(doc);
          window.dispatchEvent(
            new CustomEvent('digiter:preview', { detail: { document: doc } }),
          );
          frameObserver = new ResizeObserver(resizeFrame);
          frameObserver.observe(doc.body);
          frame.dataset.previewReady = '1';
          highlight();
          resizeFrame();
          getDesigner()?.refresh();
        };
        frame.srcdoc =
          '<!doctype html><html lang="' +
          escape(getLanguage()) +
          '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="' +
          escape(C.css) +
          '"><style>html,body{margin:0;min-height:450px;background:#fff}body{padding-bottom:60px}.dbs-edit-preview [data-dbs-node]{position:relative;cursor:pointer;outline-offset:4px}.dbs-edit-preview [data-dbs-node]:hover{outline:1px dashed #aac4e6}.dbs-edit-preview .dbs-selected{outline:2px solid #4785db!important}.dbs-edit-preview .dbs-hide-mobile,.dbs-edit-preview .dbs-hide-desktop{display:block!important;opacity:.45}.dbs-edit-preview .dbs-drop-target{outline:3px dashed #7868c2!important;background:#eef2ff55}.dbs-document{min-height:400px}</style></head><body>' +
          '<div id="dbs-preview-content"></div></body></html>';
        if (indicator) indicator.textContent = '';
      } catch (e) {
        if (seq === previewSerial && session === S.session && e.name !== 'AbortError' && indicator) {
          indicator.textContent = 'Preview error';
          indicator.title = e.message;
        }
      }
    }
    function cancelPreview() {
      clearTimeout(previewTimer);
      previewSerial++;
      previewController?.abort();
    }
    function disposePreview() {
      cancelPreview();
      frameObserver?.disconnect();
    }
    return {
      mountThemePreview,
      schedulePreview,
      updatePreview,
      cancelPreview,
      disposePreview,
    };
  };
})(window);
