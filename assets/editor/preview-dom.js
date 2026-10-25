/* Reconcile server snapshots while retaining unchanged live module DOM/state. */
(function (global) {
  'use strict';
  const states = new WeakMap();
  function update(host, html) {
    if (!host) return { changed: false, deferred: true };
    const active = host.ownerDocument.activeElement;
    if (active && host.contains(active) && active.isContentEditable)
      return { changed: false, deferred: true };
    const previous = states.get(host);
    if (previous?.html === html) return { changed: false, reused: true };
    const template = host.ownerDocument.createElement('template');
    template.innerHTML = html;
    const model = template.content,
      map = new WeakMap();
    const key = (node) =>
      node.nodeType === 1
        ? node.id || (node.hasAttribute('data-dbs-card-type') ? 'card-type:'+node.getAttribute('data-dbs-card-type') : node.hasAttribute('data-dbs-field-type') ? 'field-type:'+node.getAttribute('data-dbs-field-type') : '')
        : '';
    const bind = (source, live) => {
      map.set(source, live);
      [...source.childNodes].forEach((child, i) =>
        bind(child, live.childNodes[i]),
      );
    };
    const create = (source) => {
      const live = source.cloneNode(true);
      bind(source, live);
      return live;
    };
    const inherit = (before, next) => {
      map.set(next, previous.map.get(before));
      [...before.childNodes].forEach((child, i) =>
        inherit(child, next.childNodes[i]),
      );
    };
    let changedNodes = 0,
      retainedNodes = 0;
    const patch = (before, next) => {
      const live = before && previous.map.get(before);
      if (
        !live ||
        live.nodeType !== next.nodeType ||
        live.nodeName !== next.nodeName ||
        key(before) !== key(next)
      ) {
        changedNodes++;
        return create(next);
      }
      if (before.isEqualNode(next)) {
        inherit(before, next);
        retainedNodes++;
        return live;
      }
      // Inline editors and widgets may replace their internal DOM. Rebuild only
      // that changed subtree when its snapshot mapping is no longer valid.
      if (before.nodeType === 1 && [...before.childNodes].some(child => previous.map.get(child)?.parentNode !== live)) {
        changedNodes++;
        return create(next);
      }
      map.set(next, live);
      changedNodes++;
      if (next.nodeType === 3 || next.nodeType === 8) {
        live.nodeValue = next.nodeValue;
        return live;
      }
      if (next.nodeType === 1) {
        for (const attr of [...before.attributes]) {
          if (attr.name === 'class') continue;
          if (!next.hasAttribute(attr.name)) live.removeAttribute(attr.name);
        }
        for (const attr of [...next.attributes]) {
          if (
            attr.name === 'class' ||
            before.getAttribute(attr.name) === attr.value
          )
            continue;
          live.setAttribute(attr.name, attr.value);
        }
        // Preserve runtime classes such as selected tabs and editing outlines.
        for (const cls of before.classList)
          if (!next.classList.contains(cls)) live.classList.remove(cls);
        for (const cls of next.classList)
          if (!before.classList.contains(cls)) live.classList.add(cls);
      }
      children(before, next, live);
      return live;
    };
    const children = (before, next, live) => {
      const old = [...(before?.childNodes || [])],
        used = new Set();
      const keyed = new Map(old.filter((n) => key(n)).map((n) => [key(n), n]));
      let cursor = live.firstChild;
      const outputs = new Set();
      [...next.childNodes].forEach((node, i) => {
        let match = key(node) ? keyed.get(key(node)) : old[i];
        if (match && (used.has(match) || key(match) !== key(node)))
          match = null;
        if (match) used.add(match);
        const output = patch(match, node);
        outputs.add(output);
        if (output !== cursor) live.insertBefore(output, cursor);
        cursor = output.nextSibling;
      });
      for (const node of old)
        if (!used.has(node)) {
          const target = previous.map.get(node);
          if (target?.parentNode === live) target.remove();
        }
      // A changed tag with the same key is replaced rather than left beside it.
      for (const node of used) {
        const target = previous.map.get(node);
        if (!outputs.has(target) && target?.parentNode === live)
          target.remove();
      }
    };
    const x = host.ownerDocument.defaultView.scrollX,
      y = host.ownerDocument.defaultView.scrollY;
    if (!previous) {
      host.replaceChildren(...[...model.childNodes].map(create));
      changedNodes++;
    } else children(previous.model, model, host);
    states.set(host, { html, model, map });
    host.ownerDocument.defaultView.scrollTo(x, y);
    return { changed: true, changedNodes, retainedNodes };
  }
  global.DIGIBLPreviewDOM = Object.freeze({ update });
})(window);
