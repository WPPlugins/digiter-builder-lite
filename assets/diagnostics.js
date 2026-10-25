/* Builder editor only. Do not forward error messages, stack traces, DOM or URLs. */
(() => {
  'use strict';
  const config = window.DIGIBL_DIAGNOSTICS;
  if (!config || !window.fetch) return;
  let sent = 0;
  const seen = new Set();
  function component(file) {
    try {
      const url = new URL(file, location.origin);
      if (url.origin !== location.origin || !url.pathname.startsWith(config.contentPath)) return 'unknown';
      const relative = url.pathname.slice(config.contentPath.length);
      return /^(plugins|themes)\/[a-zA-Z0-9_./-]+\.(js|mjs|php)$/.test(relative) && !relative.includes('..') ? relative.slice(0, 180) : 'unknown';
    } catch (_) { return 'unknown'; }
  }
  function record(code, file, line) {
    const data = {code, component: component(file || ''), line: Number.isInteger(line) ? Math.max(0, Math.min(line, 1000000)) : 0};
    const key = JSON.stringify(data);
    if (sent >= 5 || seen.has(key)) return;
    sent++; seen.add(key);
    fetch(config.url, {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json','X-WP-Nonce':config.nonce}, body:key}).catch(() => {});
  }
  window.addEventListener('error', event => {
    if (event.target && event.target !== window) {
      if (event.target.tagName === 'SCRIPT' || event.target.tagName === 'LINK') record('resource_error', event.target.src || event.target.href, 0);
      return;
    }
    record('javascript_error', event.filename, event.lineno);
  }, true);
  window.addEventListener('unhandledrejection', () => record('promise_error', '', 0));
})();
