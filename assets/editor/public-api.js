/* Digiter Builder JavaScript API v1. No mutable editor internals are exposed. */
(function (global) {
  'use strict';
  let driver;
  const listeners = new Map();
  const clone = (value) =>
    value == null ? value : JSON.parse(JSON.stringify(value));
  const notify = (event, detail) => {
    for (const listener of listeners.get(event) || []) {
      try {
        listener(clone(detail));
      } catch (error) {
        global.console?.error('Digiter extension listener failed', error);
      }
    }
  };
  global.DigiterBuilder = Object.freeze({
    apiVersion: 1,
    getDocument: () => clone(driver?.getDocument() || null),
    getSelection: () => driver?.getSelection() || '',
    getModules: () => clone(driver?.getModules() || {}),
    on(event, listener) {
      if (
        !['ready', 'change'].includes(event) ||
        typeof listener !== 'function'
      )
        throw new TypeError('Unsupported event or listener');
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(listener);
      return () => listeners.get(event)?.delete(listener);
    },
    execute(command, value) {
      if (!driver?.getDocument()) throw new Error('Open a document first');
      if (!['select', 'insert', 'undo', 'redo'].includes(command))
        throw new Error('Unsupported editor command');
      return driver[command](value);
    },
  });
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.attachPublicAPI = (value) => {
    driver = value;
    notify('ready', { apiVersion: 1 });
    global.dispatchEvent(
      new CustomEvent('digiter:ready', { detail: { apiVersion: 1 } }),
    );
  };
  global.DIGIBLEditorServices.notify = notify;
})(window);
