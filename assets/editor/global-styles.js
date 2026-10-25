(function (global) {
  'use strict';
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const escape = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[c],
    );
  let ctx,
    cached = { items: [] };
  function resolve(style) {
    const result = clone(style),
      item = cached.items.find((item) => item.id === style.globalStyle);
    if (item)
      for (const [key, value] of Object.entries(item.style))
        if (!style.globalOverrides?.includes(key)) result[key] = clone(value);
    return result;
  }
  function readState(value) {
    if (
      !value ||
      !Array.isArray(value.items) ||
      typeof value.revision !== 'string'
    )
      throw Error(ctx.t('Invalid global style response. Reload and retry.'));
    return value;
  }
  const keys = () => [
    ...new Set(Object.values(ctx.groups).flatMap((g) => g.keys)),
  ];
  function capture(doc) {
    const out = new Map();
    ctx.walk(doc?.nodes || [], (n) => {
      if (n.style.globalStyle) out.set(n.id, clone(n.style));
    });
    return out;
  }
  function track(before, doc) {
    ctx.walk(doc?.nodes || [], (n) => {
      const previous = before.get(n.id);
      if (!previous || previous.globalStyle !== n.style.globalStyle) return;
      const changed = keys().filter(
        (key) => JSON.stringify(previous[key]) !== JSON.stringify(n.style[key]),
      );
      n.style.globalOverrides = [
        ...new Set([...(n.style.globalOverrides || []), ...changed]),
      ];
    });
  }
  async function open() {
    ctx.flush();
    const node = ctx.node();
    if (!node) return;
    const session = ctx.session(),
      id = node.id;
    const modal = ctx.dialog(
      '<h2>' +
        escape(ctx.t('Linked global styles')) +
        '</h2><p>' +
        escape(
          ctx.t(
            'Shared styles update linked elements across the site. Local overrides remain yours.',
          ),
        ) +
        '</p><div data-global-list></div><p data-global-message role="status"></p>',
    );
    modal.classList.add('dbs-workflow-dialog');
    const valid = () =>
      modal.isConnected && ctx.session() === session && ctx.node(id) === node;
    const message = (text) => {
      if (valid())
        modal.querySelector('[data-global-message]').textContent = text;
    };
    let state;
    const text = (s) => escape(ctx.t(s));
    async function load() {
      try {
        state = readState(await ctx.api('global-styles'));
        cached = state;
        if (valid()) {
          render();
          ctx.refresh();
        }
      } catch (error) {
        message(error.message);
        if (valid()) {
          const retry = document.createElement('button');
          retry.textContent = ctx.t('Retry');
          retry.onclick = load;
          modal.querySelector('[data-global-list]').replaceChildren(retry);
        }
      }
    }
    function render() {
      const linked = state.items.find(
        (item) => item.id === node.style.globalStyle,
      );
      const effective = { ...clone(node.style) };
      if (linked)
        for (const [key, value] of Object.entries(linked.style))
          if (!effective.globalOverrides?.includes(key))
            effective[key] = clone(value);
      const host = modal.querySelector('[data-global-list]');
      host.innerHTML =
        '<button type="button" class="dbs-ui-btn" data-global-reload>' +
        text('Reload') +
        '</button> ' +
        (ctx.canManage && state.canRestore
          ? '<button type="button" class="dbs-ui-btn" data-global-restore>' +
            text('Restore previous global styles') +
            '</button>'
          : '') +
        '<p>' +
        text('Current link') +
        ': <strong>' +
        escape(
          linked?.name ||
            ctx.t(
              node.style.globalStyle
                ? 'Unavailable style; local snapshot retained'
                : 'None',
            ),
        ) +
        '</strong></p>' +
        (node.style.globalStyle
          ? '<p>' +
            text('Local overrides') +
            ': ' +
            Number(node.style.globalOverrides?.length || 0) +
            '</p><button type="button" class="dbs-ui-btn" data-global-reset>' +
            text('Use global values') +
            '</button> <button type="button" class="dbs-ui-btn" data-global-detach>' +
            text('Detach style') +
            '</button>'
          : '') +
        state.items
          .map(
            (item) =>
              '<div class="dbs-saved-style dbs-global-style"><strong>' +
              escape(item.name) +
              '</strong><button type="button" class="dbs-ui-btn" data-global-use="' +
              item.id +
              '">' +
              text('Link style') +
              '</button>' +
              (ctx.canManage
                ? '<button type="button" class="dbs-ui-btn" data-global-update="' +
                  item.id +
                  '">' +
                  text('Update from selection') +
                  '</button><button type="button" class="dbs-ui-btn" data-global-delete="' +
                  item.id +
                  '">' +
                  text('Delete') +
                  '</button>'
                : '') +
              '</div>',
          )
          .join('') +
        (ctx.canManage
          ? '<form data-global-create><label>' +
            text('New global style name') +
            '<input required maxlength="100" name="name"></label><fieldset><legend>' +
            text('Include visual groups') +
            '</legend>' +
            Object.entries(ctx.groups)
              .map(
                ([key, g]) =>
                  '<label class="dbs-check"><input type="checkbox" name="group" value="' +
                  escape(key) +
                  '" checked>' +
                  text(g.label) +
                  '</label>',
              )
              .join('') +
            '</fieldset><button class="dbs-ui-btn" type="submit">' +
            text('Create global style') +
            '</button></form>'
          : '');
      host.querySelector('[data-global-reload]').onclick = load;
      const commit = (style, label) => {
        ctx.commitStyle(id, style, label, { trackGlobal: false });
        ctx.close();
      };
      host.querySelectorAll('[data-global-use]').forEach(
        (button) =>
          (button.onclick = () => {
            const item = state.items.find(
              (x) => x.id === button.dataset.globalUse,
            );
            commit(
              {
                ...clone(node.style),
                ...clone(item.style),
                globalStyle: item.id,
                globalOverrides: [],
              },
              'Link global style',
            );
          }),
      );
      host
        .querySelector('[data-global-reset]')
        ?.addEventListener('click', () => {
          if (linked)
            commit(
              {
                ...clone(node.style),
                ...clone(linked.style),
                globalOverrides: [],
              },
              'Use global style values',
            );
        });
      host
        .querySelector('[data-global-detach]')
        ?.addEventListener('click', () => {
          const style = { ...clone(node.style) };
          if (linked)
            for (const [key, value] of Object.entries(linked.style))
              if (!style.globalOverrides?.includes(key))
                style[key] = clone(value);
          commit(
            { ...style, globalStyle: '', globalOverrides: [] },
            'Detach global style',
          );
        });
      const confirm = (button, action) => {
        if (button.dataset.confirm !== 'yes') {
          button.dataset.confirm = 'yes';
          button.textContent = ctx.t('Confirm site-wide change');
          return;
        }
        action();
      };
      async function write(path, method, data, button) {
        button.disabled = true;
        try {
          state = readState(
            await ctx.api(path, method, { ...data, revision: state.revision }),
          );
          cached = state;
          if (valid()) {
            render();
            ctx.refresh();
            message(ctx.t('Global styles saved.'));
          }
        } catch (error) {
          message(error.message);
        } finally {
          button.disabled = false;
        }
      }
      host.querySelectorAll('[data-global-update]').forEach(
        (button) =>
          (button.onclick = () =>
            confirm(button, () => {
              const item = state.items.find(
                (x) => x.id === button.dataset.globalUpdate,
              );
              const style = Object.fromEntries(
                Object.keys(item.style).map((key) => [
                  key,
                  clone(effective[key]),
                ]),
              );
              write(
                'global-styles',
                'POST',
                { id: item.id, name: item.name, style },
                button,
              );
            })),
      );
      host
        .querySelector('[data-global-restore]')
        ?.addEventListener('click', (event) =>
          confirm(event.target, () =>
            write('global-styles/restore', 'POST', {}, event.target),
          ),
        );
      host.querySelectorAll('[data-global-delete]').forEach(
        (button) =>
          (button.onclick = () => {
            message(
              ctx.t(
                'Deleting this style returns linked elements to their saved local appearance. Detach first to preserve current global values.',
              ),
            );
            confirm(button, () =>
              write(
                'global-styles/' + button.dataset.globalDelete,
                'DELETE',
                {},
                button,
              ),
            );
          }),
      );
      host
        .querySelector('[data-global-create]')
        ?.addEventListener('submit', (event) => {
          event.preventDefault();
          const form = event.target,
            groups = [...form.querySelectorAll('[name=group]:checked')].map(
              (x) => x.value,
            ),
            style = Object.fromEntries(
              groups
                .flatMap((group) => ctx.groups[group].keys)
                .filter((key) => Object.hasOwn(effective, key))
                .map((key) => [key, clone(effective[key])]),
            );
          write(
            'global-styles',
            'POST',
            { name: form.elements.name.value, style },
            form.querySelector('button'),
          );
        });
    }
    await load();
  }
  global.DIGIBLGlobalStyles = {
    configure: (value) => {
      ctx = value;
      ctx
        .api('global-styles')
        .then((state) => {
          cached = readState(state);
          ctx.refresh();
        })
        .catch(() => {});
    },
    resolve,
    capture: (doc) => (ctx ? capture(doc) : new Map()),
    track: (before, doc) => {
      if (ctx) track(before, doc);
    },
    open,
  };
})(window);
