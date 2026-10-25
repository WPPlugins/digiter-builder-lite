(function (global) {
  'use strict';
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.fields = function ({
    escape,
    t,
    mutate,
    C,
    updateField,
    renderInspector,
    clone,
    b,
    xIcon,
    media,
    setAt,
    icon,
    ensurePollOptionIds,
    selectHTML,
    uid,
    chooseNativeSection,
    toast,
    S,
    imageLayout,
    valueAt,
    applyImage,
    uploadIntoImage,
  }) {
    function renderField(parent, f, value, path, n) {
      const wrap = document.createElement('div');
      wrap.className = 'dbs-field dbs-field-' + f.type;
      parent.append(wrap);
      const label = '<label>' + escape(t(f.label)) + '</label>';
      wrap.innerHTML = label;
      if (
        n.type === 'button' &&
        path === 'variant' &&
        window.DIGIBLButtonGallery
      ) {
        wrap.innerHTML = '<label>' + escape(t('Button style')) + '</label>';
        window.DIGIBLButtonGallery.mount(wrap, {
          t,
          value: () => n.style.buttonStyle?.preset || 'inherit',
          onSelect: (p) => {
            mutate(() => {
              n.style.buttonStyle = { version: 1, preset: p };
              n.props.background = '';
              n.props.textColor = '';
              if (n.style.typography?.body)
                delete n.style.typography.body.color;
            }, true);
          },
        });
        return;
      }
      if (f.iconPicker && window.DIGIBLIcons) {
        window.DIGIBLIcons.field(wrap, {
          value: value || '',
          allowText: f.type === 'text',
          t,
          iconsUrl: C.iconsUrl,
          onChange: (v) => {
            updateField(n, path, v);
            renderInspector();
          },
        });
        return;
      }
      if (f.type === 'image') {
        renderImage(wrap, value || clone(f.default), path, n);
        return;
      }
      if (f.type === 'images') {
        const list = Array.isArray(value) ? value : [];
        wrap.innerHTML +=
          b('pick-images', 'Choose images') +
          '<div class="dbs-image-list">' +
          list
            .map(
              (img, i) =>
                '<div><img src="' +
                escape(img.url) +
                '" alt=""><input data-gallery-alt="' +
                i +
                '" aria-label="' +
                escape(t('Alternative text')) +
                '" placeholder="' +
                escape(t('Alternative text')) +
                '" value="' +
                escape(img.alt) +
                '"><input data-gallery-caption="' +
                i +
                '" aria-label="' +
                escape(t('Caption')) +
                '" placeholder="' +
                escape(t('Caption')) +
                '" value="' +
                escape(img.caption || '') +
                '">' +
                xIcon('remove-gallery', 'Remove', 'data-index="' + i + '"') +
                '</div>',
            )
            .join('') +
          '</div>';
        wrap.querySelector('[data-action=pick-images]').onclick = () =>
          media(true, (items) => {
            mutate(() => setAt(n, path, [...list, ...items].slice(0, 40)));
            renderInspector();
          });
        wrap.querySelectorAll('[data-action=remove-gallery]').forEach(
          (btn) =>
            (btn.onclick = () => {
              mutate(() => {
                const copy = clone(list);
                window.DIGIBLFieldType.remap(n,path,list.map((_,index)=>index).filter(index=>index!==Number(btn.dataset.index)));
                copy.splice(Number(btn.dataset.index), 1);
                setAt(n, path, copy);
              });
              renderInspector();
            }),
        );
        wrap
          .querySelectorAll('[data-gallery-alt]')
          .forEach(
            (input) =>
              (input.oninput = () =>
                updateField(
                  n,
                  path + '.' + input.dataset.galleryAlt + '.alt',
                  input.value,
                )),
          );
        wrap
          .querySelectorAll('[data-gallery-caption]')
          .forEach(
            (input) =>
              (input.oninput = () =>
                updateField(
                  n,
                  path + '.' + input.dataset.galleryCaption + '.caption',
                  input.value,
                )),
          );
        wrap.querySelectorAll('[data-gallery-caption]').forEach(input=>window.DIGIBLFieldType.attach(input,{node:n,path:path+'.'+input.dataset.galleryCaption+'.caption',t,device:S.device[0].toUpperCase()+S.device.slice(1),commit:fn=>mutate(fn)}));
        return;
      }
      if (f.type === 'color') {
        const active = /^#(?:[a-f0-9]{3}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(
            String(value || ''),
          ),
          picker = active ? String(value).slice(0, 7) : '#2667b8';
        wrap.insertAdjacentHTML(
          'beforeend',
          '<span class="dbs-colour-control"><input type="color" value="' +
            escape(picker) +
            '" aria-label="' +
            escape(t(f.label)) +
            '">' +
            b('clear-field-colour', 'Use theme colour') +
            '</span>',
        );
        const input = wrap.querySelector('input');
        input.oninput = () => updateField(n, path, input.value);
        wrap.querySelector('[data-action=clear-field-colour]').onclick = () => {
          updateField(n, path, '');
          renderInspector();
        };
        return;
      }
      if (f.type === 'rows') {
        const list = Array.isArray(value) ? value : [];
        list.forEach((item, i) => {
          const row = document.createElement('details');
          row.className = 'dbs-repeat-row';
          row.open = i === list.length - 1;
          row.innerHTML =
            '<summary>' +
            escape(
              item.title || item.label || item.text || '#' + (i + 1),
            ).slice(0, 100) +
            '</summary><div class="dbs-repeat-body"></div>';
          wrap.append(row);
          f.columns
            .filter((col) => !col.hidden)
            .forEach((col) =>
              renderField(
                row.querySelector('div'),
                col,
                item[col.key],
                path + '.' + i + '.' + col.key,
                n,
              ),
            );
          const actions = document.createElement('div');
          actions.className = 'dbs-repeat-actions';
          actions.innerHTML =
            icon('row-up', '↑', 'Move up') +
            icon('row-down', '↓', 'Move down') +
            b('row-remove', 'Remove');
          row.querySelector('div').append(actions);
          actions.querySelector('[data-action=row-remove]').onclick = () => {
            mutate(() => {
              const copy = clone(list);
              window.DIGIBLFieldType.remap(n,path,list.map((_,index)=>index).filter(index=>index!==i));
              copy.splice(i, 1);
              setAt(n, path, copy);
            });
            renderInspector();
          };
          for (const [a, delta] of [
            ['row-up', -1],
            ['row-down', 1],
          ]) {
            const btn = actions.querySelector('[data-action=' + a + ']');
            btn.disabled = i + delta < 0 || i + delta >= list.length;
            btn.onclick = () => {
              mutate(() => {
                const copy = clone(list);
                const order=list.map((_,index)=>index);[order[i],order[i+delta]]=[order[i+delta],order[i]];window.DIGIBLFieldType.remap(n,path,order);
                [copy[i], copy[i + delta]] = [copy[i + delta], copy[i]];
                setAt(n, path, copy);
              });
              renderInspector();
            };
          }
        });
        const add = document.createElement('button');
        add.type = 'button';
        add.className = 'dbs-ui-btn dbs-wide';
        add.textContent = '+ ' + t('Add item');
        add.disabled = list.length >= 60;
        add.onclick = () => {
          const next = [
            ...list,
            Object.fromEntries(
              f.columns.map((col) => [col.key, clone(col.default)]),
            ),
          ];
          mutate(() =>
            setAt(
              n,
              path,
              n.type === 'poll' && path === 'options'
                ? ensurePollOptionIds(next)
                : next,
            ),
          );
          renderInspector();
        };
        wrap.append(add);
        return;
      }
      let input;
      if (n.type === 'nav-menu' && path === 'menu') {
        wrap.insertAdjacentHTML(
          'beforeend',
          selectHTML(
            '',
            [
              { value: 0, label: 'Choose a menu' },
              ...(C.menus || []).map((m) => ({ value: m.id, label: m.name })),
            ],
            value,
          ),
        );
        input = wrap.querySelector('select');
      } else if (f.type === 'select' || f.type === 'category') {
        const opts =
          f.type === 'category'
            ? [
                { value: 0, label: 'All' },
                ...C.categories.map((c) => ({ value: c.id, label: c.name })),
              ]
            : f.options;
        wrap.insertAdjacentHTML('beforeend', selectHTML('', opts, value));
        input = wrap.querySelector('select');
      } else if (
        f.type === 'rich' ||
        f.type === 'textarea' ||
        f.type === 'animation'
      ) {
        input = document.createElement('textarea');
        input.rows = f.type === 'rich' ? 8 : 5;
        input.value = value || '';
        wrap.append(input);
      } else {
        input = document.createElement('input');
        input.type =
          f.type === 'url' ? 'url' : f.type === 'number' ? 'number' : 'text';
        input.value = value ?? '';
        if (f.type === 'number') {
          input.min = f.min;
          input.max = f.max;
          input.step = n.type === 'poll' && path === 'resultSet' ? '1' : 'any';
        }
        wrap.append(input);
      }
      input.id = 'dbs-field-' + uid();
      wrap.querySelector('label').htmlFor = input.id;
      const integerPoll = n.type === 'poll' && path === 'resultSet',
        readInput = () => {
          if (f.type !== 'number' && f.type !== 'category') return input.value;
          let number = Number(input.value);
          if (integerPoll) {
            number = Number.isFinite(number)
              ? Math.trunc(number)
              : Number(f.default) || 1;
            number = Math.max(
              Number(f.min) || 1,
              Math.min(Number(f.max) || 999999, number),
            );
          }
          return number;
        };
      input.oninput = () => updateField(n, path, readInput());
      if (input.tagName === 'SELECT') input.onchange = input.oninput;
      else if (integerPoll)
        input.onchange = () => {
          const number = readInput();
          input.value = String(number);
          updateField(n, path, number);
        };
      if (
        (n.type === 'reusable' && path === 'postId') ||
        (['loop', 'data-repeater'].includes(n.type) && path === 'template') ||
        (n.type === 'mega-menu' && path.endsWith('.template'))
      ) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'dbs-ui-btn dbs-wide';
        button.textContent = t('Choose published section');
        button.setAttribute('data-native-choose-section', '');
        button.onclick = () =>
          chooseNativeSection(n, path).catch((e) => toast(e.message, true));
        wrap.append(button);
      }
      if (f.key === 'metaKey' && C.nativeFields?.length) {
        const list = document.createElement('datalist');
        list.id = input.id + '-native';
        list.innerHTML = C.nativeFields
          .filter((d) => n.type !== 'data-repeater' || d.type === 'repeater')
          .map(
            (d) =>
              '<option value="' +
              escape(d.key) +
              '">' +
              escape(d.label) +
              '</option>',
          )
          .join('');
        input.setAttribute('list', list.id);
        wrap.append(list);
      }
      if (['text','textarea'].includes(f.type)) {
        const level=C.modules[n.type]?.fields.find(field=>field.key==='level');
        window.DIGIBLFieldType.attach(input,{node:n,path,t,device:S.device[0].toUpperCase()+S.device.slice(1),levels:['title','text'].includes(path)?level?.options:undefined,commit:fn=>mutate(fn)});
      }
      if (f.type === 'rich' && window.wp?.editor?.initialize) {
        S.richIds.push(input.id);
        window.wp.editor.initialize(input.id, {
          tinymce: {
            ...window.DIGIBLLanguage.tiny(),
            height: 210,
            menubar: false,
            branding: false,
            wordpress_adv_hidden: false,
            toolbar1:
              'formatselect bold italic underline strikethrough',
            toolbar2: 'dbsfontlibrary dbsfontsize forecolor backcolor',
            toolbar3: 'alignleft aligncenter alignright alignjustify bullist numlist',
            toolbar4: 'dbstextappearance dbscharacters link unlink removeformat undo redo',
            block_formats: t('Paragraph')+'=p;'+[1,2,3,4,5,6].map(n=>t('Heading')+' '+n+'=h'+n).join(';')+';'+t('Preformatted')+'=pre',
            fontsize_formats: window.DIGIBLCompactType.fontSizes,
            content_style: 'body{font-size:12px}h1,h2,h3,h4,h5,h6{font-size:26px}',
            setup: (editor) => {
              window.DIGIBLFonts?.tiny(editor, {t, host:wrap});
              window.DIGIBLCompactType.tiny(editor, {t});
              const syncTypography = () => {
                const frame=document.querySelector('#dbs-frame'),node=frame?.contentDocument?.getElementById('dbs-'+n.id);
                if(!node||!editor.getBody()||!input.isConnected)return;
                const el=window.DIGIBLFieldType.locate(frame.contentDocument,n,path)||node;
                const css=frame.contentWindow.getComputedStyle(el),body=editor.getBody();
                for(const key of ['fontSize','fontFamily','fontWeight','fontStyle','lineHeight','letterSpacing','color','textAlign'])body.style[key]=css[key];
                editor.nodeChanged();
              };
              editor.on('init',syncTypography);
              window.addEventListener('digiter:preview',syncTypography);
              editor.on('remove',()=>window.removeEventListener('digiter:preview',syncTypography));
              editor.on('change input undo redo', () =>
                updateField(n, path, editor.getContent()),
              );
            },
          },
          quicktags: true,
          mediaButtons: false,
        });
      }
    }
    function renderImage(wrap, img, path, n) {
      img = { ...imageLayout(img), ...img };
      const ratioOptions = [
        '21/9',
        '16/9',
        '3/2',
        '4/3',
        '1/1',
        '3/4',
        '2/3',
        '9/16',
        'auto',
      ];
      const sizingOptions = [
        { value: 'inherit', label: t('Template default') },
        { value: 'card', label: t('Fit card width') },
        { value: 'original', label: t('Original size') },
        { value: 'custom', label: t('Custom width') },
      ];
      const alignOptions = [
        { value: 'left', label: t('Left') },
        { value: 'center', label: t('Center') },
        { value: 'right', label: t('Right') },
      ];
      const thumbStyle =
        'object-position:' +
        Number(img.x || 50) +
        '% ' +
        Number(img.y || 50) +
        '%;object-fit:' +
        (img.fit || 'cover') +
        ';transform:scale(' +
        Number(img.zoom || 100) / 100 +
        ');transform-origin:' +
        Number(img.x || 50) +
        '% ' +
        Number(img.y || 50) +
        '%';
      wrap.insertAdjacentHTML(
        'beforeend',
        '<div class="dbs-image-pick">' +
          (img.url
            ? '<img src="' +
              escape(img.url) +
              '" alt="" style="' +
              thumbStyle +
              '">'
            : '<span>▧</span>') +
          '</div><div class="dbs-image-buttons">' +
          b('pick-image', 'Choose an image') +
          (img.url ? xIcon('remove-image', 'Remove') : '') +
          '</div><div class="dbs-image-presets"><button type="button" class="dbs-ui-btn" data-image-preset="fit">' +
          escape(t('Fit to card')) +
          '</button><button type="button" class="dbs-ui-btn" data-image-preset="fill">' +
          escape(t('Fill card')) +
          '</button><button type="button" class="dbs-ui-btn" data-image-preset="original">' +
          escape(t('Original size')) +
          '</button><button type="button" class="dbs-ui-btn" data-image-preset="reset">' +
          escape(t('Reset sizing')) +
          '</button></div><label>' +
          escape(t('Alternative text')) +
          '<input data-img="alt" value="' +
          escape(img.alt || '') +
          '"></label><label>' +
          escape(t('Caption')) +
          '<textarea rows="2" data-img="caption">' +
          escape(img.caption || '') +
          '</textarea></label><label>' +
          escape(t('Image sizing')) +
          selectHTML('data-img="sizeMode"', sizingOptions, img.sizeMode) +
          '</label><div class="dbs-two-fields"><label>' +
          escape(t('Width (%)')) +
          '<input type="number" min="10" max="100" step="1" data-img-number="width" value="' +
          Number(img.width ?? 100) +
          '"></label><label>' +
          escape(t('Maximum width (px)')) +
          '<input type="number" min="0" max="2400" step="1" data-img-number="maxWidth" value="' +
          Number(img.maxWidth || 0) +
          '"><small class="dbs-field-hint">' +
          escape(t('0 keeps the available width.')) +
          '</small></label></div><div class="dbs-two-fields"><label>' +
          escape(t('Image ratio')) +
          selectHTML('data-img="ratio"', ratioOptions, img.ratio) +
          '</label><label>' +
          escape(t('Image fit')) +
          selectHTML(
            'data-img="fit"',
            [
              { value: 'cover', label: t('Fill frame (crop)') },
              { value: 'contain', label: t('Show whole image') },
            ],
            img.fit,
          ) +
          '</label></div><div class="dbs-two-fields"><label>' +
          escape(t('Frame height (px)')) +
          '<input type="number" min="0" max="1600" step="1" data-img-number="frameHeight" value="' +
          Number(img.frameHeight || 0) +
          '"><small class="dbs-field-hint">' +
          escape(t('0 uses the selected ratio.')) +
          '</small></label><label>' +
          escape(t('Alignment')) +
          selectHTML('data-img="align"', alignOptions, img.align) +
          '</label></div><label>' +
          escape(t('Zoom (%)')) +
          ' <span class="dbs-range-value" data-image-zoom-value>' +
          Number(img.zoom ?? 100) +
          '</span><input type="range" min="50" max="250" step="1" data-img-number="zoom" value="' +
          Number(img.zoom ?? 100) +
          '"></label><label>' +
          escape(t('Focus X')) +
          '<input type="range" min="0" max="100" data-img-number="x" value="' +
          Number(img.x ?? 50) +
          '"></label><label>' +
          escape(t('Focus Y')) +
          '<input type="range" min="0" max="100" data-img-number="y" value="' +
          Number(img.y ?? 50) +
          '"></label>',
      );
      const refreshThumb = () => {
        const thumbnail = wrap.querySelector('.dbs-image-pick img'),
          current = valueAt(n, path);
        if (!thumbnail || !current) return;
        thumbnail.style.objectPosition =
          Number(current.x ?? 50) + '% ' + Number(current.y ?? 50) + '%';
        thumbnail.style.objectFit = current.fit || 'cover';
        thumbnail.style.transform =
          'scale(' + Number(current.zoom ?? 100) / 100 + ')';
        thumbnail.style.transformOrigin =
          Number(current.x ?? 50) + '% ' + Number(current.y ?? 50) + '%';
        const zoomLabel = wrap.querySelector('[data-image-zoom-value]');
        if (zoomLabel) zoomLabel.textContent = Number(current.zoom ?? 100);
      };
      const applyPatch = (patch, label = 'Adjust image') => {
        mutate(() => setAt(n, path, { ...valueAt(n, path), ...patch }), true, {
          label,
        });
        refreshThumb();
        renderInspector();
      };
      wrap.querySelector('[data-action=pick-image]').onclick = () => {
        const session = S.session;
        media(false, (items) => {
          if (items[0]) applyImage(n.id, path, items[0], session);
        });
      };
      const dropZone = wrap.querySelector('.dbs-image-pick');
      dropZone.setAttribute('title', t('Drop an image file here.'));
      dropZone.addEventListener('dragover', (e) => {
        if (!window.DIGIBLImageUpload?.hasFiles(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.add('dbs-image-drop-active');
        e.dataTransfer.dropEffect = 'copy';
      });
      dropZone.addEventListener('dragleave', () =>
        dropZone.classList.remove('dbs-image-drop-active'),
      );
      dropZone.addEventListener('drop', (e) => {
        if (!window.DIGIBLImageUpload?.hasFiles(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove('dbs-image-drop-active');
        const files = window.DIGIBLImageUpload.imageFiles(e.dataTransfer);
        if (files.length !== 1) {
          toast(
            t(
              files.length
                ? 'Drop one image at a time into this frame.'
                : 'Drop an image file here.',
            ),
            true,
          );
          return;
        }
        uploadIntoImage(n.id, path, files[0]);
      });
      const remove = wrap.querySelector('[data-action=remove-image]');
      if (remove)
        remove.onclick = () => {
          mutate(() =>
            setAt(n, path, clone(C.modules.image.fields[0].default)),
          );
          renderInspector();
        };
      wrap.querySelectorAll('[data-image-preset]').forEach(
        (button) =>
          (button.onclick = () => {
            const preset = button.dataset.imagePreset;
            if (preset === 'fit')
              applyPatch(
                {
                  sizeMode: 'card',
                  width: 100,
                  maxWidth: 0,
                  frameHeight: 0,
                  fit: 'contain',
                  zoom: 100,
                },
                'Fit image to card',
              );
            else if (preset === 'fill')
              applyPatch(
                {
                  sizeMode: 'card',
                  width: 100,
                  maxWidth: 0,
                  frameHeight: 0,
                  fit: 'cover',
                  zoom: 100,
                },
                'Fill card with image',
              );
            else if (preset === 'original')
              applyPatch(
                {
                  sizeMode: 'original',
                  width: 100,
                  maxWidth: 0,
                  frameHeight: 0,
                  ratio: 'auto',
                  fit: 'contain',
                  zoom: 100,
                },
                'Use original image size',
              );
            else
              applyPatch(
                {
                  sizeMode: 'inherit',
                  width: 100,
                  maxWidth: 0,
                  frameHeight: 0,
                  ratio: '16/9',
                  fit: 'cover',
                  align: 'center',
                  zoom: 100,
                  x: 50,
                  y: 50,
                },
                'Reset image sizing',
              );
          }),
      );
      wrap.querySelectorAll('[data-img]').forEach((input) => {
        const handler = () => {
          updateField(n, path + '.' + input.dataset.img, input.value);
          refreshThumb();
        };
        input.oninput = handler;
        input.onchange = handler;
      });
      const caption=wrap.querySelector('[data-img=caption]');
      if(caption)window.DIGIBLFieldType.attach(caption,{node:n,path:path+'.caption',t,device:S.device[0].toUpperCase()+S.device.slice(1),commit:fn=>mutate(fn)});
      wrap.querySelectorAll('[data-img-number]').forEach((input) => {
        const handler = () => {
          const key = input.dataset.imgNumber,
            limits = {
              width: [10, 100],
              maxWidth: [0, 2400],
              frameHeight: [0, 1600],
              zoom: [50, 250],
              x: [0, 100],
              y: [0, 100],
            },
            range = limits[key] || [-99999, 99999],
            value = Math.max(
              range[0],
              Math.min(range[1], Number(input.value) || 0),
            );
          if (key === 'width') {
            mutate(
              () =>
                setAt(n, path, {
                  ...valueAt(n, path),
                  width: value,
                  sizeMode: 'custom',
                }),
              true,
              { label: 'Resize image' },
            );
          } else updateField(n, path + '.' + key, value);
          refreshThumb();
        };
        input.oninput = handler;
        input.onchange = handler;
      });
    }
    return { renderField, renderImage };
  };
})(window);
