/* Internal editor service. Public integrations use DigiterBuilder API v1. */
(function (global) {
  'use strict';
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.history = function ({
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
  }) {
    function historyEntry(doc, label = 'Edit element', selected = S.selected) {
      return {
        doc: clone(doc),
        selected: selected || '',
        label: String(label || 'Edit element').slice(0, 80),
        time: Date.now(),
      };
    }
    function remember(coalesce = false, label = 'Edit element') {
      // Merge only a typing burst in the same field. An insertion, another field,
      // or an Undo/Redo boundary must keep its own recoverable snapshot.
      const now = Date.now(),
        focus = document.activeElement;
      const merge =
        coalesce &&
        S.lastHistoryCoalesced &&
        S.lastHistoryLabel === label &&
        S.lastHistorySelected === S.selected &&
        S.lastHistoryFocus === focus &&
        !S.redo.length &&
        now - S.lastHistory < 800;
      // Any new edit invalidates the abandoned redo branch, even when coalesced.
      S.redo = [];
      if (merge) return;
      S.undo.push(historyEntry(S.doc, label));
      if (S.undo.length > 70) S.undo.shift();
      S.lastHistory = now;
      S.lastHistoryCoalesced = !!coalesce;
      S.lastHistoryLabel = label;
      S.lastHistorySelected = S.selected;
      S.lastHistoryFocus = focus;
    }
    function mutate(fn, coalesce = false, options = {}) {
      remember(coalesce, options.label || 'Edit element');
      const linkedBefore = window.DIGIBLGlobalStyles?.capture(S.doc);
      fn();
      if (options.trackGlobal !== false && linkedBefore)
        window.DIGIBLGlobalStyles.track(linkedBefore, S.doc);
      S.generation++;
      queueMicrotask(() =>
        window.DIGIBLEditorServices.notify?.('change', {
          generation: S.generation,
        }),
      );
      S.dirty = true;
      persistLocal();
      status();
      schedulePreview();
      if (options.outline) renderLeft();
    }
    function applyHistory(direction) {
      const undo = direction === 'undo',
        from = undo ? S.undo : S.redo,
        to = undo ? S.redo : S.undo;
      if (!from.length) return;
      S.lastHistory = 0;
      S.lastHistoryCoalesced = false;
      S.lastHistoryFocus = null;
      const entry = from.pop();
      to.push(historyEntry(S.doc, entry.label, S.selected));
      if (to.length > 70) to.shift();
      S.doc = clone(entry.doc);
      S.selected =
        entry.selected && find(entry.selected)
          ? entry.selected
          : S.doc.nodes[0]?.id || '';
      S.generation++;
      queueMicrotask(() =>
        window.DIGIBLEditorServices.notify?.('change', {
          generation: S.generation,
        }),
      );
      S.dirty = true;
      persistLocal();
      renderLeft();
      renderInspector();
      status();
      schedulePreview();
      const title = $('[data-document-title]');
      if (title) title.value = S.doc.title;
    }
    function localKey() {
      return (
        'dbs-recovery:' +
        C.adminUrl +
        ':' +
        C.user +
        ':' +
        (S.id || 'new:' + C.returnUrl)
      );
    }
    function persistLocal() {
      if (!S.doc) return;
      try {
        localStorage.setItem(
          localKey(),
          JSON.stringify({
            revision: S.revision,
            doc: S.doc,
            time: Date.now(),
          }),
        );
      } catch (e) {
        /* Recovery is optional; server saving remains available. */
      }
    }
    return {
      historyEntry,
      remember,
      mutate,
      applyHistory,
      localKey,
      persistLocal,
    };
  };
})(window);
