(function (global) {
  'use strict';
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.components = function ({
    S,
    getDesigner,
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
  }) {
    async function showComponents(replaceId = '') {
      if (!S.doc) return;
      getDesigner()?.flush();
      const session = S.session;
      const modal = dialog(
        '<h2>' +
          escape(t('Linked components')) +
          '</h2><p>' +
          escape(
            t(
              'Published masters share their layout. Each instance keeps its own content.',
            ),
          ) +
          '</p>' +
          (C.canManage
            ? b('component-create', 'Create from selected element')
            : '') +
          '<p role="status">' +
          escape(t('Loading…')) +
          '</p><div class="dbs-pro-library"></div>',
        { wide: true },
      );
      modal.classList.add('dbs-pro-dialog');
      const create = modal.querySelector('[data-action=component-create]');
      if (create) create.onclick = () => showComponentDefinition(true);
      try {
        const items = await api('components');
        if (!modal.isConnected || S.session !== session) return;
        modal.querySelector('[role=status]').textContent = items.length
          ? ''
          : t(
              'No published components yet. Create a master, then publish it in Studio.',
            );
        const list = modal.querySelector('.dbs-pro-library');
        list.innerHTML = items
          .map(
            (item) =>
              '<article data-component-source="' +
              item.id +
              '"><h3>' +
              escape(item.title) +
              '</h3><p>' +
              item.fields.length +
              ' ' +
              escape(t('editable fields')) +
              ' · ' +
              item.variants.length +
              ' ' +
              escape(t('variants')) +
              '</p><div class="dbs-pro-actions">' +
              b('component-insert', 'Add instance') +
              (C.canManage ? b('component-usage', 'Where used / impact') : '') +
              (item.editUrl
                ? '<a class="dbs-ui-btn" target="_blank" rel="noopener" href="' +
                  escape(item.editUrl) +
                  '">' +
                  escape(t('Edit master')) +
                  '</a>'
                : '') +
              '</div></article>',
          )
          .join('');
        list.querySelectorAll('[data-component-source]').forEach(
          (row) =>
            (row.querySelector('button').onclick = () => {
              if (S.session !== session) return;
              const item = items.find(
                (x) => x.id === Number(row.dataset.componentSource),
              );
              if (replaceId) {
                const current = find(replaceId)?.node;
                if (!current || current.type !== 'component') return;
                if (
                  current.props.values.length &&
                  !confirm(
                    t(
                      'Changing the source resets this instance content. Continue?',
                    ),
                  )
                )
                  return;
                mutate(
                  () => {
                    current.props = {
                      source: item.id,
                      sourceKey: item.key,
                      variant: '',
                      values: [],
                    };
                    current.style.label = item.title;
                  },
                  false,
                  { label: 'Choose component source' },
                );
                closeDialog();
                renderInspector();
                return;
              }
              const n = defaultNode('component');
              n.props.source = item.id;
              n.props.sourceKey = item.key;
              n.style.label = item.title;
              const result = window.DIGIBLLayout.insert(
                S.doc,
                { node: n },
                find(S.selected)
                  ? { target: S.selected, where: 'after' }
                  : { where: 'append' },
                defaultNode,
              );
              commitLayout(result, 'Add component instance');
              closeDialog();
            }),
        );
        list
          .querySelectorAll('[data-action=component-usage]')
          .forEach((button) => {
            button.onclick = () =>
              showComponentUsage(
                Number(
                  button.closest('[data-component-source]').dataset
                    .componentSource,
                ),
              );
          });
      } catch (error) {
        if (modal.isConnected) {
          modal.querySelector('[role=status]').textContent = t(error.message);
          modal.querySelector('[role=status]').classList.add('dbs-pro-error');
        }
      }
    }
    async function showComponentUsage(id) {
      const session = S.session;
      const candidate =
        S.id === id && S.doc?.settings?.component ? clone(S.doc) : null;
      const modal = dialog(
        '<h2>' +
          escape(t('Where used / impact')) +
          '</h2><p>' +
          escape(
            t(
              'Direct references in saved drafts and publications. No pages are changed.',
            ),
          ) +
          '</p><p role="status"></p><div data-component-usage-list></div><button class="dbs-ui-btn" data-component-usage-more>' +
          escape(t('Load more')) +
          '</button>',
        { wide: true },
      );
      modal.classList.add('dbs-pro-dialog');
      const message = modal.querySelector('[role=status]'),
        list = modal.querySelector('[data-component-usage-list]'),
        button = modal.querySelector('[data-component-usage-more]');
      let after = 0,
        revision = '',
        count = 0;
      const load = async () => {
        button.disabled = true;
        message.textContent = t('Loading…');
        try {
          const result = await api(
            'components/' + id + '/usage?after=' + after,
            candidate ? 'POST' : 'GET',
            candidate ? { doc: candidate } : undefined,
          );
          if (!modal.open || S.session !== session) return;
          if (revision && revision !== result.revision)
            throw new Error('The component changed. Reopen this view.');
          revision = result.revision;
          for (const item of result.items) {
            const row = document.createElement('article');
            row.innerHTML =
              '<h3><a target="_blank" rel="noopener" href="' +
              escape(item.editUrl) +
              '">' +
              escape(item.title || '#' + item.id) +
              '</a></h3><p>' +
              escape(t('Published')) +
              ': ' +
              (item.states.published || 0) +
              ' · ' +
              escape(t('Saved draft')) +
              ': ' +
              (item.states.draft || 0) +
              '</p>' +
              (item.incompatibleFields.length
                ? '<p class="dbs-pro-error">' +
                  escape(t('Fields that fall back to master values')) +
                  ': ' +
                  escape(item.incompatibleFields.join(', ')) +
                  '</p>'
                : '');
            list.append(row);
            count++;
          }
          after = result.next;
          button.hidden = after === null;
          message.textContent = count
            ? candidate
              ? t('Impact is compared with the current unsaved master.')
              : ''
            : t('No direct references found in this batch.');
        } catch (error) {
          if (modal.open) message.textContent = t(error.message);
        } finally {
          button.disabled = false;
        }
      };
      button.onclick = load;
      await load();
    }
    function showComponentDefinition(create = false) {
      if (!C.canManage || !S.doc) return;
      getDesigner()?.flush();
      const session = S.session,
        stamp = S.generation,
        selected = find(S.selected)?.node;
      const source = create
        ? selected
          ? [clone(selected)]
          : []
        : clone(S.doc.nodes);
      if (source.length !== 1 || source[0].type === 'column') {
        toast(
          t('Select one section or content element for the component.'),
          true,
        );
        return;
      }
      let unsupported = false,
        count = 0;
      walk(source, (n) => {
        count++;
        if (!C.componentTypes.includes(n.type)) unsupported = true;
      });
      if (unsupported || count > 100) {
        toast(
          t(
            'Components support up to 100 content elements. Forms, live queries, nested components and external integrations stay outside the master.',
          ),
          true,
        );
        return;
      }
      const current = create
        ? { version: 1, fields: [], variants: [] }
        : clone(S.doc.settings.component);
      if (!current) return;
      const fields = window.DIGIBLComponents.fields(
        source,
        C.modules,
        current,
        uid,
      );
      if (create) fields.forEach((f, i) => (f.selected = i < 40));
      let variants = clone(current.variants || []);
      const modal = dialog(
        '<h2>' +
          escape(
            t(
              create
                ? 'Create linked component'
                : 'Component fields and variants',
            ),
          ) +
          '</h2>' +
          (create
            ? '<label>' +
              escape(t('Component name')) +
              '<input data-component-name maxlength="100" value="' +
              escape(
                selected.style.label || t(C.modules[selected.type].label),
              ) +
              '"></label>'
            : '') +
          '<p>' +
          escape(
            t(
              'Choose the content that each instance can change. Layout and image sizing remain in the master.',
            ),
          ) +
          '</p><div class="dbs-pro-fields" data-component-fields>' +
          fields
            .map(
              (f, i) =>
                '<div class="dbs-pro-field" data-component-index="' +
                i +
                '"><label class="dbs-check"><input type="checkbox" data-component-enabled ' +
                (f.selected ? 'checked' : '') +
                '> ' +
                escape(
                  t(
                    C.modules[
                      window.DIGIBLLayout.find({ nodes: source }, f.node).node.type
                    ].label,
                  ),
                ) +
                ' / ' +
                escape(f.property) +
                '</label><label>' +
                escape(t('Field label')) +
                '<input data-component-label maxlength="120" value="' +
                escape(f.label) +
                '"></label></div>',
            )
            .join('') +
          '</div><h3>' +
          escape(t('Named variants')) +
          '</h3><p>' +
          escape(
            t(
              'Variants change the root appearance while retaining the same content fields.',
            ),
          ) +
          '</p><div data-component-variants></div>' +
          b('variant-add', 'Add variant') +
          '<div class="dbs-pro-actions">' +
          b(
            'component-apply',
            create ? 'Create master draft' : 'Apply to draft',
            '',
            'dbs-primary',
          ) +
          '</div><p role="status"></p>',
        { wide: true },
      );
      modal.classList.add('dbs-pro-dialog');
      const guard = professionalGuard(modal);
      function variantUI() {
        modal.querySelector('[data-component-variants]').innerHTML = variants
          .map(
            (v, i) =>
              '<div class="dbs-pro-variant" data-variant-index="' +
              i +
              '"><label>' +
              escape(t('Variant name')) +
              '<input data-variant-label maxlength="100" value="' +
              escape(v.label) +
              '"></label><div class="dbs-pro-fields">' +
              [
                ['background', 'Background colour', 'text'],
                ['textColor', 'Text colour', 'text'],
                ['radius', 'Corner radius', 'number'],
                ['paddingTop', 'Padding top', 'number'],
                ['paddingRight', 'Padding right', 'number'],
                ['paddingBottom', 'Padding bottom', 'number'],
                ['paddingLeft', 'Padding left', 'number'],
              ]
                .map(
                  ([key, label, type]) =>
                    '<label>' +
                    escape(t(label)) +
                    '<input data-variant-style="' +
                    key +
                    '" type="' +
                    type +
                    '" ' +
                    (type === 'number'
                      ? 'min="0" max="' + (key === 'radius' ? 100 : 200) + '"'
                      : 'placeholder="#ffffff; empty inherits"') +
                    ' value="' +
                    escape(v.style[key] ?? '') +
                    '"></label>',
                )
                .join('') +
              '</div>' +
              b('variant-remove', 'Remove variant') +
              '</div>',
          )
          .join('');
        modal.querySelectorAll('[data-variant-index]').forEach((row) => {
          const i = Number(row.dataset.variantIndex);
          row.querySelector('[data-variant-label]').oninput = (e) =>
            (variants[i].label = e.target.value);
          row.querySelectorAll('[data-variant-style]').forEach(
            (input) =>
              (input.oninput = () => {
                if (input.value === '')
                  delete variants[i].style[input.dataset.variantStyle];
                else
                  variants[i].style[input.dataset.variantStyle] =
                    input.type === 'number' ? Number(input.value) : input.value;
              }),
          );
          row.querySelector('button').onclick = () => {
            variants.splice(i, 1);
            guard.changed();
            variantUI();
          };
        });
      }
      variantUI();
      modal.querySelector('[data-action=variant-add]').onclick = () => {
        if (variants.length >= 8) {
          toast(t('Use up to eight variants.'), true);
          return;
        }
        variants.push({
          key: 'v' + uid().slice(0, 32),
          label: t('New variant'),
          style: {},
        });
        guard.changed();
        variantUI();
      };
      modal.querySelector('[data-action=component-apply]').onclick = async (
        e,
      ) => {
        const status = modal.querySelector('[role=status]');
        try {
          if (S.session !== session || S.generation !== stamp)
            throw Error(t('The page changed. Reopen the component settings.'));
          const chosen = [];
          modal.querySelectorAll('[data-component-index]').forEach((row) => {
            if (!row.querySelector('[data-component-enabled]').checked) return;
            const f = fields[Number(row.dataset.componentIndex)];
            chosen.push({
              key: f.key,
              node: f.node,
              property: f.property,
              kind: f.kind,
              label: row.querySelector('[data-component-label]').value,
            });
          });
          if (chosen.length > 40) throw Error(t('Choose up to 40 fields.'));
          const definition = {
            version: 1,
            key: current.key || '',
            fields: chosen,
            variants: clone(variants),
          };
          const candidate = clone(S.doc);
          candidate.nodes = source;
          candidate.settings.component = definition;
          if (create) {
            candidate.title = modal
              .querySelector('[data-component-name]')
              .value.trim();
            if (!candidate.title) throw Error(t('Enter a component name.'));
          }
          e.target.disabled = true;
          await api('preview', 'POST', {
            doc: candidate,
            contextId: S.id || 0,
          });
          if (
            !modal.isConnected ||
            S.session !== session ||
            S.generation !== stamp
          )
            return;
          if (create) {
            const result = await api('components', 'POST', { doc: candidate });
            guard.destroy();
            if (!modal.isConnected) return;
            const closer = modal.querySelector('[data-modal-close]');
            modal.replaceChildren(closer);
            closer.onclick = () => closeDialog();
            modal.insertAdjacentHTML(
              'beforeend',
              '<h2>' +
                escape(t('Master draft created')) +
                '</h2><p>' +
                escape(
                  t(
                    'Master draft created. Open it and publish when ready, then add instances from Linked components.',
                  ),
                ) +
                '</p><a class="dbs-ui-btn dbs-primary" target="_blank" rel="noopener" href="' +
                escape(result.editUrl) +
                '">' +
                escape(t('Open master')) +
                '</a>',
            );
            labelDialog(modal);
            focusAfterRender(modal, 'a[href]');
          } else {
            mutate(() => (S.doc.settings.component = definition), false, {
              label: 'Configure component',
            });
            guard.destroy();
            closeDialog();
            renderInspector();
          }
        } catch (error) {
          status.textContent = t(error.message);
          status.classList.add('dbs-pro-error');
        } finally {
          e.target.disabled = false;
        }
      };
    }
    async function renderComponentInspector(el, n) {
      el.innerHTML =
        '<p>' +
        escape(
          t(
            'This instance keeps its own content. Publish the master to update the shared layout.',
          ),
        ) +
        '</p>' +
        b('components', 'Choose a component') +
        '<div data-component-details>' +
        escape(t('Loading…')) +
        '</div>';
      el.querySelector('[data-action=components]').onclick = (e) => {
        e.stopPropagation();
        showComponents(n.id);
      };
      if (!n.props.source) {
        el.querySelector('[data-component-details]').textContent = t(
          'Choose a published component from the library.',
        );
        return;
      }
      const session = S.session,
        valid = () =>
          S.session === session &&
          find(n.id)?.node === n &&
          S.selected === n.id &&
          el.isConnected;
      try {
        const data = await api('components/' + n.props.source);
        if (!valid()) return;
        if (data.key !== n.props.sourceKey)
          throw Error(
            t('This component belongs to a different source. Choose it again.'),
          );
        const box = el.querySelector('[data-component-details]');
        box.innerHTML =
          '<h3>' +
          escape(data.title) +
          '</h3><label>' +
          escape(t('Variant')) +
          selectHTML(
            'data-component-variant',
            [
              { value: '', label: 'Master default' },
              ...data.variants.map((v) => ({ value: v.key, label: v.label })),
              ...(!data.variants.some((v) => v.key === n.props.variant) &&
              n.props.variant
                ? [
                    {
                      value: n.props.variant,
                      label: 'Unavailable variant (value retained)',
                    },
                  ]
                : []),
            ],
            n.props.variant,
          ) +
          '</label><div class="dbs-pro-actions">' +
          (data.editUrl
            ? '<a class="dbs-ui-btn" target="_blank" rel="noopener" href="' +
              escape(data.editUrl) +
              '">' +
              escape(t('Edit master')) +
              '</a>'
            : '') +
          b('component-refresh', 'Refresh master') +
          b('component-detach', 'Detach to editable elements') +
          '</div><div data-component-values></div><p data-component-feedback role="status"></p>';
        box.querySelector('[data-component-variant]').onchange = (e) =>
          mutate(() => (n.props.variant = e.target.value), false, {
            label: 'Change component variant',
          });
        box.querySelector('[data-action=component-refresh]').onclick = () => {
          schedulePreview();
          renderInspector();
        };
        const values = box.querySelector('[data-component-values]');
        data.fields.forEach((f) => {
          const index = n.props.values.findIndex(
              (v) => v.key === f.key && v.kind === f.kind,
            ),
            own = index >= 0,
            field = document.createElement('section');
          field.className = 'dbs-component-field';
          field.dataset.componentField = f.key;
          field.innerHTML =
            '<label class="dbs-check"><input type="checkbox" data-component-own ' +
            (own ? 'checked' : '') +
            '> ' +
            escape(f.label) +
            '</label><small>' +
            escape(t(own ? 'Own content' : 'Inherits from master')) +
            '</small>';
          values.append(field);
          field.querySelector('input').onchange = (e) => {
            mutate(
              () => {
                n.props.values = n.props.values.filter((v) => v.key !== f.key);
                if (e.target.checked)
                  n.props.values.push({
                    key: f.key,
                    kind: f.kind,
                    value: clone(f.default),
                  });
              },
              false,
              { label: 'Change component field inheritance' },
            );
            renderInspector();
          };
          if (!own) {
            const summary = document.createElement('small');
            summary.textContent =
              f.kind === 'image'
                ? f.default.alt || f.default.url || t('Empty image')
                : String(f.default)
                    .replace(/<[^>]*>/g, '')
                    .slice(0, 180);
            field.append(summary);
            return;
          }
          const path = 'values.' + index + '.value',
            v = n.props.values[index].value;
          if (f.kind === 'image') {
            field.insertAdjacentHTML(
              'beforeend',
              (v.url ? '<img alt="" src="' + escape(v.url) + '">' : '') +
                b('component-image', 'Choose an image') +
                '<label>' +
                escape(t('Alternative text')) +
                '<input data-component-image-alt value="' +
                escape(v.alt || '') +
                '"></label><label>' +
                escape(t('Caption')) +
                '<textarea data-component-image-caption>' +
                escape(v.caption || '') +
                '</textarea></label><small>' +
                escape(t('Image sizing follows the master.')) +
                '</small>',
            );
            field.querySelector('button').onclick = () =>
              media(false, (items) => {
                if (!valid()) return;
                updateField(n, path, items[0]);
                renderInspector();
              });
            field.querySelector('[data-component-image-alt]').oninput = (e) =>
              updateField(n, path + '.alt', e.target.value);
            field.querySelector('[data-component-image-caption]').oninput = (
              e,
            ) => updateField(n, path + '.caption', e.target.value);
          } else
            renderField(
              field,
              {
                ...f.constraints,
                key: f.key,
                label: f.label,
                type: f.kind,
                default: f.default,
              },
              v,
              path,
              n,
            );
        });
        const known = new Set(data.fields.map((f) => f.key));
        const retired = n.props.values.filter((v) => !known.has(v.key));
        if (retired.length) {
          values.insertAdjacentHTML(
            'beforeend',
            '<p>' +
              retired.length +
              ' ' +
              escape(
                t(
                  'values from removed fields are retained. They will return if the same fields are restored.',
                ),
              ) +
              '</p>',
          );
        }
        box.querySelector('[data-action=component-detach]').onclick = async (
          e,
        ) => {
          const generation = S.generation,
            snapshot = clone(n.props);
          e.target.disabled = true;
          try {
            const resolved = await api(
              'components/' + snapshot.source + '/resolve',
              'POST',
              { ...snapshot, revision: data.revision },
            );
            if (!valid() || S.generation !== generation)
              throw Error(t('The page changed. Try detaching again.'));
            const result = window.DIGIBLComponents.detach(
              S.doc,
              n.id,
              resolved.nodes,
              defaultNode,
              normalize,
            );
            await api('preview', 'POST', {
              doc: result.doc,
              contextId: S.id || 0,
            });
            if (!valid() || S.generation !== generation)
              throw Error(t('The page changed. Try detaching again.'));
            commitLayout(result, 'Detach component');
          } catch (error) {
            if (box.isConnected)
              box.querySelector('[data-component-feedback]').textContent = t(
                error.message,
              );
          } finally {
            e.target.disabled = false;
          }
        };
      } catch (error) {
        if (valid())
          el.querySelector('[data-component-details]').textContent = t(
            error.message,
          );
      }
    }
    return {
      showComponents,
      showComponentDefinition,
      showComponentUsage,
      renderComponentInspector,
    };
  };
})(window);
