/* Internal editor service. Public integrations use DigiterBuilder API v1. */
(function (global) {
  'use strict';
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.transport = function ({ C, status }) {
    function apiURL(path) {
      const url = new URL(C.api, window.location.href),
        index = path.indexOf('?'),
        route = index < 0 ? path : path.slice(0, index),
        query = index < 0 ? '' : path.slice(index + 1);
      if (url.searchParams.has('rest_route'))
        url.searchParams.set(
          'rest_route',
          url.searchParams.get('rest_route').replace(/\/?$/, '/') + route,
        );
      else url.pathname = url.pathname.replace(/\/?$/, '/') + route;
      new URLSearchParams(query).forEach((value, key) =>
        url.searchParams.set(key, value),
      );
      return url.href;
    }
    async function api(path, method = 'GET', data, signal) {
      const options = {
        method,
        credentials: 'same-origin',
        headers: { 'X-WP-Nonce': C.nonce, 'Content-Type': 'application/json' },
        signal,
      };
      if (data instanceof FormData) {
        delete options.headers['Content-Type'];
        options.body = data;
      } else if (data) options.body = JSON.stringify(data);
      const res = await fetch(apiURL(path), options),
        raw = await res.text();
      let json = {};
      if (raw.trim()) {
        try {
          json = JSON.parse(raw);
        } catch (e) {
          const error = new Error(
            'The server returned an invalid response (HTTP ' +
              res.status +
              '). Check the connection and security plugin.',
          );
          error.status = res.status;
          throw error;
        }
      } else if (!res.ok) {
        const error = new Error(
          'The server returned an empty response (HTTP ' +
            res.status +
            '). Check the connection and security plugin.',
        );
        error.status = res.status;
        throw error;
      }
      if (!res.ok) {
        const e = new Error(json.message || 'HTTP ' + res.status);
        e.status = res.status;
        e.code = json.code || '';
        e.details = json.data || {};
        throw e;
      }
      return json;
    }
    return { apiURL, api };
  };
})(window);
