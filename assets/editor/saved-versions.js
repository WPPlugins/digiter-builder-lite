(function (global) {
  'use strict';
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.savedVersions = function ({
    t,
    getLanguage,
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
  }) {
    let historyRequest = 0;
    function historyDate(date) {
      if (!date) return t('Date unavailable');
      const d = new Date(date);
      return Number.isNaN(d.getTime())
        ? t('Date unavailable')
        : d.toLocaleString(getLanguage(), {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
    }
    function restoreSavedVersion(entry) {
      if (!entry?.doc) return;
      if (
        S.dirty &&
        !confirm(
          t(
            'Replace unsaved changes with this version? You can undo the restore.',
          ),
        )
      )
        return;
      const doc = normalize(clone(entry.doc));
      mutate(() => (S.doc = doc), false, {
        label: 'Restore saved version',
        outline: true,
      });
      S.selected = S.doc.nodes[0]?.id || '';
      renderEditor();
      toast(
        t(
          'Version loaded into the draft. The public page is unchanged. Save draft to keep it.',
        ),
      );
    }
    async function previewSavedVersion(entry) {
      const modal = dialog(
        '<h2>' +
          escape(t('Version preview')) +
          '</h2><p>' +
          escape(entry.doc.title || t('Untitled')) +
          ' · ' +
          escape(historyDate(entry.date)) +
          '</p><div class="dbs-version-preview" data-version-preview><p role="status">' +
          escape(t('Loading preview…')) +
          '</p></div><p class="digibl-helper">' +
          escape(
            t(
              'Restoring changes the working draft only. Nothing is published automatically.',
            ),
          ) +
          '</p>' +
          b('restore-snapshot', 'Restore to draft', '', 'dbs-primary'),
      );
      const revision = S.revision,
        session = S.session;
      modal.querySelector('[data-action=restore-snapshot]').onclick = () => {
        if (S.session !== session || S.revision !== revision) {
          toast(
            t('This document changed. Refresh history before restoring.'),
            true,
          );
          return;
        }
        closeDialog();
        restoreSavedVersion(entry);
      };
      try {
        const result = await api('preview', 'POST', {
          doc: entry.doc,
          contextId: S.id,
        });
        if (!modal.isConnected) return;
        const host = modal.querySelector('[data-version-preview]'),
          frame = document.createElement('iframe');
        frame.title = t('Version preview');
        frame.sandbox = 'allow-same-origin';
        frame.style.cssText =
          'width:100%;height:440px;border:1px solid #d5dfec;background:white;';
        frame.srcdoc =
          '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; img-src https: http: data:; style-src &#39;unsafe-inline&#39; https: http:; font-src https: http: data:"><link rel="stylesheet" href="' +
          escape(C.css) +
          '"><style>body{margin:0}.dbs-document a{pointer-events:none}</style></head><body>' +
          result.html +
          '</body></html>';
        host.replaceChildren(frame);
      } catch (e) {
        if (modal.isConnected)
          modal.querySelector('[data-version-preview]').textContent =
            t('Preview failed') + ': ' + e.message;
      }
    }
    async function renderSavedHistory(el) {
      const token = ++historyRequest,
        session = S.session,
        id = S.id,
        local = S.undo.slice(-20).reverse();
      el.innerHTML =
        '<p class="digibl-helper">' +
        escape(
          t(
            'Saved versions persist after closing the Builder. Local actions belong to this editing session.',
          ),
        ) +
        '</p><div class="dbs-history-tools">' +
        b('undo', 'Undo', S.undo.length ? '' : 'disabled') +
        b('redo', 'Redo', S.redo.length ? '' : 'disabled') +
        '</div>' +
        (S.dirty
          ? '<p class="dbs-history-unsaved">' +
            escape(t('You have unsaved local changes.')) +
            '</p>'
          : '') +
        '<h3>' +
        escape(t('Saved on this site')) +
        '</h3><div data-saved-versions role="status">' +
        escape(
          t(
            S.virtual
              ? 'Save the page once to start its saved history.'
              : 'Loading saved versions…',
          ),
        ) +
        '</div><details class="dbs-history-local" ' +
        (local.length ? 'open' : '') +
        '><summary>' +
        escape(t('Local actions')) +
        ' (' +
        local.length +
        ')</summary>' +
        (local.length
          ? local
              .map(
                (item) =>
                  '<div><strong>' +
                  escape(t(item.label || 'Edit element')) +
                  '</strong><small>' +
                  escape(historyDate(item.time)) +
                  '</small></div>',
              )
              .join('')
          : '<p>' + escape(t('No local actions yet.')) + '</p>') +
        '</details>';
      if (S.virtual) return;
      try {
        const list = await api('documents/' + id + '/history');
        if (
          token !== historyRequest ||
          session !== S.session ||
          S.tab !== 'history' ||
          !el.isConnected
        )
          return;
        if (!Array.isArray(list))
          throw Error(t('The server returned an invalid history response.'));
        const host = el.querySelector('[data-saved-versions]');
        host.removeAttribute('role');
        host.innerHTML =
          (list.length
            ? list
                .map(
                  (entry, i) =>
                    '<article class="dbs-version-item"><span class="dbs-version-kind">' +
                    escape(
                      t(
                        entry.kind === 'current'
                          ? 'Current saved draft'
                          : entry.kind === 'published'
                            ? 'Published version'
                            : 'Previous saved version',
                      ),
                    ) +
                    '</span><strong>' +
                    escape(entry.doc?.title || t('Untitled')) +
                    '</strong><small>' +
                    escape(historyDate(entry.date)) +
                    (entry.author ? ' · ' + escape(entry.author) : '') +
                    '</small><div><button type="button" class="dbs-ui-btn" data-version-preview="' +
                    i +
                    '">' +
                    escape(t('Preview')) +
                    '</button><button type="button" class="dbs-ui-btn" data-version-compare="' +
                    i +
                    '">' +
                    escape(t('Compare')) +
                    '</button><button type="button" class="dbs-ui-btn" data-version-restore="' +
                    i +
                    '" ' +
                    (entry.current && !S.dirty ? 'disabled' : '') +
                    '>' +
                    escape(t('Restore to draft')) +
                    '</button></div></article>',
                )
                .join('')
            : '<p>' +
              escape(
                t('No saved versions are available. Save a draft to begin.'),
              ) +
              '</p>') +
          '<button type="button" class="dbs-ui-btn dbs-wide" data-history-refresh>' +
          escape(t('Refresh history')) +
          '</button>';
        host
          .querySelectorAll('[data-version-compare]')
          .forEach(
            (button) =>
              (button.onclick = () =>
                window.DIGIBLWorkflow.compare(
                  list[Number(button.dataset.versionCompare)],
                )),
          );
        host.querySelector('[data-history-refresh]').onclick = () =>
          renderSavedHistory(el);
        host
          .querySelectorAll('[data-version-preview]')
          .forEach(
            (b) =>
              (b.onclick = () =>
                previewSavedVersion(list[Number(b.dataset.versionPreview)])),
          );
        host
          .querySelectorAll('[data-version-restore]')
          .forEach(
            (b) =>
              (b.onclick = () =>
                restoreSavedVersion(list[Number(b.dataset.versionRestore)])),
          );
      } catch (e) {
        if (token !== historyRequest || !el.isConnected || S.tab !== 'history')
          return;
        const host = el.querySelector('[data-saved-versions]');
        host.innerHTML =
          '<p class="dbs-history-error" role="alert">' +
          escape(t('History could not be loaded')) +
          ': ' +
          escape(e.message) +
          '</p><button class="dbs-ui-btn" type="button" data-history-retry>' +
          escape(t('Retry')) +
          '</button>';
        host.querySelector('button').onclick = () => renderSavedHistory(el);
      }
    }
    function showHistory() {
      S.tab = 'history';
      S.panelOpen = true;
      renderLeft();
    }

    return {
      historyDate,
      restoreSavedVersion,
      previewSavedVersion,
      renderSavedHistory,
      showHistory,
    };
  };
})(window);
