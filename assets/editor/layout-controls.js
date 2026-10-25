(function (global) {
  'use strict';
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.layoutControls = function ({
    S,
    escape,
    t,
    selectHTML,
    b,
    find,
  }) {
    function responsiveDesign(n) {
      const device = S.device,
        suffix =
          device === 'desktop' ? '' : device[0].toUpperCase() + device.slice(1),
        inherit = device !== 'desktop',
        fontKey = 'font' + device[0].toUpperCase() + device.slice(1),
        main = window.DIGIBLCardEditor?.mainRole(n.type) || 'title',
        typed = n.style.typography?.[main]?.['size' + suffix];
      let html =
        '<section class="dbs-quick-typography"><h3>' +
        escape(t('Text typography')) +
        '</h3><p>' +
        escape(t(device[0].toUpperCase() + device.slice(1) + ' design')) +
        '</p><label>' +
        escape(t('Font size (pt)')) +
        '<input type="number" data-style="' +
        fontKey +
        '" data-font-unit="pt" min="0" max="90" step="any" value="' +
        window.DIGIBLCompactType.toPoints(typed || n.style[fontKey] || 0) +
        '"></label>';
      const alignKey = inherit ? 'align' + suffix : 'align',
        partAlign = n.style.typography?.[main]?.[alignKey];
      html +=
        '<label>' +
        escape(t('Text alignment')) +
        selectHTML(
          'data-style="' + alignKey + '"',
          inherit
            ? ['inherit', 'left', 'center', 'right', 'justify']
            : ['left', 'center', 'right', 'justify'],
          partAlign && partAlign !== 'inherit'
            ? partAlign
            : inherit
              ? n.style[alignKey]
              : n.props.textAlign || n.style.align,
        ) +
        '</label><p class="digibl-helper">' +
        escape(t('0 = inherit. Font sizes use points, as in Word: 12 pt = 16 px.')) +
        '</p>';
      if (window.DIGIBLCardEditor?.supported.includes(n.type))
        html += b(
          'edit-card',
          'Edit card — all options',
          '',
          'dbs-primary dbs-wide',
        );
      html +=
        '</section><details class="dbs-design-group"><summary>' +
        escape(t('Layout and spacing')) +
        '</summary><div class="dbs-two-fields">';
      const fields = [
        ['space' + suffix, 'Bottom spacing (px)', inherit ? -1 : 0, 240],
        ...['Top', 'Right', 'Bottom', 'Left'].map((side) => [
          'padding' + side + suffix,
          'Padding ' + side.toLowerCase() + ' (px)',
          inherit ? -1 : 0,
          200,
        ]),
      ];
      html +=
        fields
          .map(
            ([key, label, min, max]) =>
              '<label>' +
              escape(t(label)) +
              '<input type="number" data-style="' +
              key +
              '" min="' +
              min +
              '" max="' +
              max +
              '" value="' +
              Number(n.style[key] ?? (inherit ? -1 : 0)) +
              '"></label>',
          )
          .join('') + '</div></details>';
      const hideKey =
        device === 'desktop'
          ? 'hideDesktop'
          : device === 'tablet'
            ? 'hideTablet'
            : 'hideMobile';
      html +=
        '<label class="dbs-check"><input type="checkbox" data-style="' +
        hideKey +
        '" ' +
        (n.style[hideKey] ? 'checked' : '') +
        '> ' +
        escape(t('Hide on ' + device)) +
        '</label>';
      if (inherit)
        html += b(
          'reset-responsive',
          'Reset ' + device + ' overrides',
          'data-device-reset="' + device + '"',
          'dbs-wide',
        );
      return html + flexItemControls(n);
    }
    function flexContainerControls(n) {
      const device =
          S.device === 'desktop'
            ? ''
            : S.device[0].toUpperCase() + S.device.slice(1),
        p = n.props;
      if (!device)
        return (
          '<p class="dbs-grid-hint">' +
          escape(
            t(
              'Use the layout fields for desktop. Choose Tablet or Mobile for flex overrides.',
            ),
          ) +
          '</p>'
        );
      let html = '<h4>' + escape(t('Responsive flex layout')) + '</h4>';
      for (const [key, label, options] of [
        [
          'direction',
          'Direction',
          ['row', 'row-reverse', 'column', 'column-reverse'],
        ],
        [
          'justify',
          'Main-axis alignment',
          [
            'start',
            'center',
            'end',
            'space-between',
            'space-around',
            'space-evenly',
          ],
        ],
        [
          'alignItems',
          'Cross-axis alignment',
          ['start', 'center', 'end', 'stretch', 'baseline'],
        ],
        ['wrap', 'Wrap', ['yes', 'no']],
      ])
        html +=
          '<label>' +
          escape(t(label)) +
          selectHTML(
            'data-grid-prop="' + key + device + '"',
            ['inherit', ...options],
            p[key + device] || 'inherit',
          ) +
          '</label>';
      return (
        html +
        '<label>' +
        escape(t('Flex gap')) +
        '<input type="number" data-grid-prop="flexGap' +
        device +
        '" min="-1" max="160" value="' +
        Number(p['flexGap' + device] ?? -1) +
        '"></label><p class="dbs-grid-hint">' +
        escape(
          t(
            'Gap -1 inherits. Visual order does not change keyboard or reading order.',
          ),
        ) +
        '</p>'
      );
    }
    function flexItemControls(n) {
      const parent = find(n.id)?.parent;
      if (
        parent?.type !== 'section' ||
        parent.props.layout !== 'flex' ||
        parent.props.gridMode !== 'legacy'
      )
        return '';
      const device = S.device[0].toUpperCase() + S.device.slice(1);
      let html = '<h4>' + escape(t('Flex item')) + '</h4>';
      for (const [key, label, max] of [
        ['Grow', 'Grow', 24],
        ['Shrink', 'Shrink', 24],
        ['Order', 'Visual order', 100],
      ])
        html +=
          '<label>' +
          escape(t(label)) +
          '<input type="number" data-style="flex' +
          key +
          device +
          '" min="-1" max="' +
          max +
          '" value="' +
          Number(n.style['flex' + key + device] ?? -1) +
          '"></label>';
      return (
        html +
        '<label>' +
        escape(t('Basis (auto, px or %)')) +
        '<input data-style="flexBasis' +
        device +
        '" value="' +
        escape(n.style['flexBasis' + device] || '') +
        '" placeholder="auto"></label><label>' +
        escape(t('Self alignment')) +
        selectHTML(
          'data-style="flexSelf' + device + '"',
          ['inherit', 'auto', 'start', 'center', 'end', 'stretch', 'baseline'],
          n.style['flexSelf' + device] || 'inherit',
        ) +
        '</label><p class="dbs-grid-hint">' +
        escape(
          t(
            'Numeric -1 and empty basis inherit. Visual order does not change keyboard or reading order.',
          ),
        ) +
        '</p>'
      );
    }
    function gridControls(n) {
      if (n.type !== 'section') return '';
      if (n.props.layout === 'flex' && n.props.gridMode === 'legacy')
        return flexContainerControls(n);
      const suffix =
          S.device === 'desktop'
            ? ''
            : S.device[0].toUpperCase() + S.device.slice(1),
        p = n.props;
      let html =
        '<div class="dbs-grid-controls"><h4>' +
        escape(t('Advanced grid')) +
        '</h4><label>' +
        escape(t('Grid mode')) +
        selectHTML(
          'data-grid-prop="gridMode"',
          [
            { value: 'legacy', label: 'Existing layout' },
            { value: 'custom', label: 'Custom tracks' },
            { value: 'auto-fit', label: 'Automatic card grid' },
          ],
          p.gridMode || 'legacy',
        ) +
        '</label>';
      if (p.gridMode && p.gridMode !== 'legacy') {
        const key =
          p.gridMode === 'custom'
            ? 'gridTracks' + suffix
            : 'gridMinWidth' + suffix;
        html +=
          '<label>' +
          escape(
            t(p.gridMode === 'custom' ? 'Track widths' : 'Minimum card width'),
          ) +
          '<input data-grid-prop="' +
          key +
          '" type="' +
          (p.gridMode === 'custom' ? 'text' : 'number') +
          '" value="' +
          escape(p[key] ?? '') +
          '" ' +
          (p.gridMode === 'custom'
            ? 'placeholder="1fr 2fr minmax(180px,1fr)"'
            : 'min="0" max="800"') +
          '></label><p class="dbs-grid-hint">' +
          escape(
            t(
              p.gridMode === 'custom'
                ? 'Use up to 12 tracks. Empty smaller-device values inherit.'
                : 'Cards fit the available width. Smaller-device value 0 inherits.',
            ),
          ) +
          '</p><div class="dbs-two-fields">' +
          ['Row', 'Column']
            .map(
              (axis) =>
                '<label>' +
                escape(t(axis + ' gap')) +
                '<input data-grid-prop="grid' +
                axis +
                'Gap' +
                suffix +
                '" type="number" min="-1" max="160" value="' +
                Number(p['grid' + axis + 'Gap' + suffix] ?? -1) +
                '"></label>',
            )
            .join('') +
          '</div><label>' +
          escape(t('Fill gaps densely')) +
          selectHTML(
            'data-grid-prop="gridDense"',
            ['no', 'yes'],
            p.gridDense || 'no',
          ) +
          '</label><p class="dbs-grid-hint">' +
          escape(
            t('Gap -1 inherits. Dense placement can change visual order.'),
          ) +
          '</p>';
      }
      return html + '</div>';
    }
    function gridPlacement(n) {
      const parent = find(n.id)?.parent;
      if (
        parent?.type !== 'section' ||
        !parent.props.gridMode ||
        parent.props.gridMode === 'legacy'
      )
        return '';
      const device = S.device[0].toUpperCase() + S.device.slice(1),
        min = device === 'Desktop' ? 0 : -1;
      return (
        '<details class="dbs-design-group" open><summary>' +
        escape(t('Grid placement')) +
        '</summary><p class="dbs-grid-hint">' +
        escape(
          t(
            parent.props.gridMode === 'auto-fit'
              ? 'Automatic card grids choose columns automatically. Row placement remains available.'
              : 'Column positions and spans are clamped to the available tracks on each device.',
          ),
        ) +
        '</p><div class="dbs-two-fields">' +
        [
          ['ColumnStart', 'Column start', 12],
          ['ColumnSpan', 'Column span', 12],
          ['RowStart', 'Row start', 100],
          ['RowSpan', 'Row span', 12],
        ]
          .filter(
            ([key]) =>
              parent.props.gridMode !== 'auto-fit' || !key.startsWith('Column'),
          )
          .map(
            ([key, label, max]) =>
              '<label>' +
              escape(t(label)) +
              '<input type="number" data-style="grid' +
              key +
              device +
              '" min="' +
              min +
              '" max="' +
              max +
              '" value="' +
              Number(n.style['grid' + key + device] ?? min) +
              '"></label>',
          )
          .join('') +
        '</div><p class="dbs-grid-hint">' +
        escape(t('0 means automatic; -1 inherits on smaller devices.')) +
        '</p></details>'
      );
    }
    return {
      responsiveDesign,
      gridControls,
      gridPlacement,
      flexContainerControls,
      flexItemControls,
    };
  };
})(window);
