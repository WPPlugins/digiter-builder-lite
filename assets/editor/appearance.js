/* Internal editor service. Public integrations use DigiterBuilder API v1. */
(function (global) {
  'use strict';
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.appearance = function ({
    C,
    clone,
    t,
    escape,
    selectHTML,
    b,
  }) {
    const SURFACE_PRESETS =
      Array.isArray(C.appearance?.presets) && C.appearance.presets.length
        ? C.appearance.presets
        : [
            'none',
            'canvas',
            'soft-mist',
            'deep-ink',
            'accent-wash',
            'duo-flow',
            'radial-glow',
            'aurora-mesh',
            'horizon',
            'prism',
            'clear-glass',
            'frosted-glass',
            'tinted-glass',
            'smoked-glass',
            'champagne-gold',
            'brushed-gold',
            'rose-gold',
            'silver',
            'titanium',
            'copper',
            'diamond-light',
            'crystal',
            'pearl',
            'liquid-metal',
            'onyx',
            'sapphire',
            'emerald',
            'ruby',
            'amethyst',
            'holographic',
            'neon-edge',
            'soft-ui',
            'clay',
            'editorial-paper',
            'linen',
            'carbon',
            'fine-grain',
            'dot-grid',
          ];
    const BUTTON_PRESETS =
      Array.isArray(C.appearance?.buttonPresets) &&
      C.appearance.buttonPresets.length
        ? C.appearance.buttonPresets
        : [
            'inherit',
            'classic',
            'gradient',
            'glass',
            'frosted',
            'gold',
            'rose-gold',
            'silver',
            'diamond',
            'pearl',
            'holographic',
            'neon',
            'raised',
            'pressed',
            'soft-ui',
            'clay',
            'brutalist',
            'pill',
            'minimal-line',
            'underline',
          ];
    const SURFACE_META = {
      none: [
        'None',
        'Foundation',
        'linear-gradient(135deg,#fff 0 48%,#e6edf5 48% 52%,#fff 52%)',
      ],
      canvas: ['Canvas', 'Foundation', '#ffffff'],
      'soft-mist': [
        'Soft Mist',
        'Foundation',
        'linear-gradient(135deg,#f8fbff,#e8f1fb)',
      ],
      'deep-ink': [
        'Deep Ink',
        'Foundation',
        'linear-gradient(135deg,#162337,#07111f)',
      ],
      'accent-wash': [
        'Accent Wash',
        'Foundation',
        'linear-gradient(135deg,#dcecff,#f5f9ff)',
      ],
      'duo-flow': [
        'Duo Flow',
        'Gradient',
        'linear-gradient(135deg,#6557ff,#20b9cf)',
      ],
      'radial-glow': [
        'Radial Glow',
        'Gradient',
        'radial-gradient(circle at 30% 25%,#fff3b0,#da72ff 38%,#24308f 80%)',
      ],
      'aurora-mesh': [
        'Aurora Mesh',
        'Gradient',
        'radial-gradient(circle at 15% 20%,#80ffd3,transparent 45%),radial-gradient(circle at 85% 25%,#8ca5ff,transparent 48%),linear-gradient(135deg,#11314d,#392867)',
      ],
      horizon: [
        'Horizon',
        'Gradient',
        'linear-gradient(180deg,#80c8ff,#f4d8ff 55%,#ffe8b2)',
      ],
      prism: [
        'Prism',
        'Gradient',
        'conic-gradient(from 210deg,#4a63ff,#44e2c3,#ffe27a,#ff78a8,#9669ff,#4a63ff)',
      ],
      'clear-glass': [
        'Clear Glass',
        'Glass',
        'linear-gradient(145deg,#ffffffd9,#dfeeff8c)',
      ],
      'frosted-glass': [
        'Frosted Glass',
        'Glass',
        'linear-gradient(145deg,#ffffff,#dceaf6)',
      ],
      'tinted-glass': [
        'Tinted Glass',
        'Glass',
        'linear-gradient(145deg,#e7ddffcc,#b6d6ff99)',
      ],
      'smoked-glass': [
        'Smoked Glass',
        'Glass',
        'linear-gradient(145deg,#596577cc,#1e2939dd)',
      ],
      'champagne-gold': [
        'Champagne Gold',
        'Metal',
        'linear-gradient(135deg,#745316,#d4ad51 28%,#fff0a6 48%,#ad761f 70%,#efd681)',
      ],
      'brushed-gold': [
        'Brushed Gold',
        'Metal',
        'repeating-linear-gradient(100deg,#8b661f 0 3px,#e1bd63 4px 7px,#fff1aa 8px 10px)',
      ],
      'rose-gold': [
        'Rose Gold',
        'Metal',
        'linear-gradient(135deg,#6f3e41,#d99b8d 35%,#ffe1ca 55%,#ac6666 78%,#edb8a6)',
      ],
      silver: [
        'Silver',
        'Metal',
        'linear-gradient(135deg,#68727e,#e8edf2 38%,#fff 50%,#a8b0ba 72%,#e5eaf0)',
      ],
      titanium: [
        'Titanium',
        'Metal',
        'linear-gradient(135deg,#27323f,#9aa5b1 42%,#e4e9ec 52%,#536171 78%)',
      ],
      copper: [
        'Copper',
        'Metal',
        'linear-gradient(135deg,#5a2c18,#c87544 38%,#ffd0a5 52%,#8a4226 80%)',
      ],
      'diamond-light': [
        'Diamond Light',
        'Crystal',
        'conic-gradient(from 45deg,#d9f4ff,#fff,#c9d7ff,#f8dcff,#fff,#d9f4ff)',
      ],
      crystal: [
        'Crystal',
        'Crystal',
        'linear-gradient(145deg,#fff 0 20%,#c9efff 21% 42%,#ece4ff 43% 68%,#fff 69%)',
      ],
      pearl: [
        'Pearl',
        'Crystal',
        'radial-gradient(circle at 30% 25%,#fff,#f9e8f3 35%,#dce9f1 68%,#fff5df)',
      ],
      'liquid-metal': [
        'Liquid Metal',
        'Metal',
        'radial-gradient(circle at 28% 18%,#fff 0 8%,#8d98a6 24%,#edf2f5 43%,#4e5966 66%,#cfd7dd 84%,#697481)',
      ],
      onyx: [
        'Onyx',
        'Crystal',
        'linear-gradient(145deg,#080b10,#303641 45%,#090c12 55%,#444b56)',
      ],
      sapphire: [
        'Sapphire',
        'Crystal',
        'linear-gradient(145deg,#071b5f,#1359c6 42%,#57c8ff 50%,#06164d 78%)',
      ],
      emerald: [
        'Emerald',
        'Crystal',
        'linear-gradient(145deg,#043c2d,#0c9b67 42%,#8bffd0 50%,#064731 78%)',
      ],
      ruby: [
        'Ruby',
        'Crystal',
        'linear-gradient(145deg,#4d071d,#c0184d 42%,#ff8eae 50%,#5c0822 78%)',
      ],
      amethyst: [
        'Amethyst',
        'Crystal',
        'linear-gradient(145deg,#35105c,#8b3fd0 42%,#efbcff 50%,#481070 78%)',
      ],
      holographic: [
        'Holographic',
        'Modern',
        'linear-gradient(120deg,#92fff0,#b8a8ff,#ffafd5,#fff5a1,#8cecff)',
      ],
      'neon-edge': [
        'Neon Edge',
        'Modern',
        'linear-gradient(145deg,#07111e,#17233d)',
      ],
      'soft-ui': [
        'Soft UI',
        'Modern',
        'linear-gradient(145deg,#f8fbff,#e6edf6)',
      ],
      clay: ['Clay', 'Modern', 'linear-gradient(145deg,#f0b6a5,#d88683)'],
      'editorial-paper': [
        'Editorial Paper',
        'Texture',
        'linear-gradient(135deg,#fffdf7,#f3eee1)',
      ],
      linen: [
        'Linen',
        'Texture',
        'repeating-linear-gradient(0deg,#eee9dc 0 2px,#f8f5ec 2px 5px)',
      ],
      carbon: [
        'Carbon',
        'Texture',
        'repeating-linear-gradient(45deg,#151b22 0 5px,#202a35 5px 10px)',
      ],
      'fine-grain': [
        'Fine Grain',
        'Texture',
        'linear-gradient(135deg,#e9edf2,#cbd4de)',
      ],
      'dot-grid': [
        'Dot Grid',
        'Texture',
        'radial-gradient(circle,#869ab5 1px,transparent 1.5px),#f5f8fc',
      ],
    };
    const BUTTON_META = {
      inherit: [
        'Inherited',
        'Foundation',
        'linear-gradient(135deg,#fff,#edf2f8)',
      ],
      classic: [
        'Classic',
        'Foundation',
        'linear-gradient(135deg,#3477c1,#245b9b)',
      ],
      gradient: [
        'Gradient Flow',
        'Colour',
        'linear-gradient(135deg,#5a56e8,#1fb8c9)',
      ],
      glass: ['Glass', 'Glass', 'linear-gradient(145deg,#ffffffd9,#bcdcff9c)'],
      frosted: ['Frosted', 'Glass', 'linear-gradient(145deg,#fff,#dbe9f5)'],
      gold: [
        'Gold',
        'Metal',
        'linear-gradient(135deg,#765116,#f5dc83 48%,#a66f17)',
      ],
      'rose-gold': [
        'Rose Gold',
        'Metal',
        'linear-gradient(135deg,#82494d,#f0c1aa 48%,#a25f62)',
      ],
      silver: [
        'Silver',
        'Metal',
        'linear-gradient(135deg,#737d88,#f5f7fa 48%,#929ca7)',
      ],
      diamond: [
        'Diamond',
        'Crystal',
        'conic-gradient(from 45deg,#fff,#c9ecff,#e6d8ff,#fff5c8,#fff)',
      ],
      pearl: [
        'Pearl',
        'Crystal',
        'radial-gradient(circle at 30% 20%,#fff,#efddea 48%,#cde0ea)',
      ],
      holographic: [
        'Holographic',
        'Modern',
        'linear-gradient(120deg,#6fffe8,#b99cff,#ff9ac8,#ffe986)',
      ],
      neon: ['Neon', 'Modern', 'linear-gradient(135deg,#0a1220,#172840)'],
      raised: [
        'Raised 3D',
        'Dimension',
        'linear-gradient(180deg,#5a96d6,#2863a4)',
      ],
      pressed: [
        'Pressed',
        'Dimension',
        'linear-gradient(180deg,#1c4f84,#397fc1)',
      ],
      'soft-ui': [
        'Soft UI',
        'Dimension',
        'linear-gradient(145deg,#f8fbff,#dce5ef)',
      ],
      clay: ['Clay', 'Dimension', 'linear-gradient(145deg,#f2a999,#d8767d)'],
      brutalist: [
        'Brutalist',
        'Editorial',
        'linear-gradient(135deg,#ffe34f,#ffe34f)',
      ],
      pill: ['Pill', 'Editorial', 'linear-gradient(135deg,#486dd8,#7457c9)'],
      'minimal-line': [
        'Minimal Line',
        'Editorial',
        'linear-gradient(180deg,#fff 0 72%,#3976bf 72% 78%,#fff 78%)',
      ],
      underline: [
        'Underline',
        'Editorial',
        'linear-gradient(180deg,#fff 0 82%,#253c58 82% 88%,#fff 88%)',
      ],
    };
    function studioImageDefault() {
      return {
        id: 0,
        url: '',
        alt: '',
        caption: '',
        ratio: '16/9',
        fit: 'cover',
        x: 50,
        y: 50,
        sizeMode: 'inherit',
        width: 100,
        maxWidth: 0,
        frameHeight: 0,
        align: 'center',
        zoom: 100,
      };
    }
    function surfaceDefaults() {
      const base = {
          version: 1,
          preset: 'none',
          mode: 'none',
          color1: '',
          color2: '',
          color3: '',
          angle: 135,
          image: studioImageDefault(),
          imageSize: 'cover',
          imageRepeat: 'no-repeat',
          attachment: 'scroll',
          overlay: '',
          overlayOpacity: 0,
          blend: 'normal',
          blur: 0,
          pattern: 'none',
          patternOpacity: 15,
          motion: 'none',
        },
        configured = clone(C.appearance?.default || {});
      return {
        ...base,
        ...configured,
        image: { ...base.image, ...(configured.image || {}) },
      };
    }
    function buttonDefaults() {
      return {
        version: 1,
        preset: 'inherit',
        color1: '',
        color2: '',
        textTone: 'auto',
        textColor: '',
        hoverColor1: '',
        hoverColor2: '',
        hoverTextColor: '',
        borderColor: '',
        hoverBorderColor: '',
        radius: -1,
        paddingX: 0,
        paddingY: 0,
        weight: 0,
        letterSpacing: 0,
        glow: 0,
        effect: 'none',
        transition: 180,
        ...clone(C.appearance?.buttonDefault || {}),
      };
    }
    function surfaceValue(value) {
      const base = surfaceDefaults(),
        raw =
          value && typeof value === 'object' && !Array.isArray(value)
            ? clone(value)
            : {},
        surface = {
          ...base,
          ...raw,
          image: { ...base.image, ...(raw.image || {}) },
        };
      if (surface.mode !== 'none') surface.preset = 'none';
      return surface;
    }
    function buttonValue(value) {
      const raw =
        value && typeof value === 'object' && !Array.isArray(value)
          ? clone(value)
          : {};
      return { ...buttonDefaults(), ...raw };
    }
    function audioRecipeDefaults(preset = 'click') {
      const base = window.DIGIBLAudio?.recipeForPreset
        ? window.DIGIBLAudio.recipeForPreset(preset)
        : {
            version: 1,
            preset: preset,
            duration: 0.3,
            waveform: 'sine',
            waveform2: 'none',
            frequency: 440,
            frequencyEnd: 440,
            attack: 0.01,
            decay: 0.1,
            sustain: 0.7,
            release: 0.12,
            noise: 0,
            noiseType: 'white',
            noiseFrequency: 1200,
            filter: 'none',
            filterFrequency: 4000,
            resonance: 1,
            reverb: 0,
            delay: 0,
            pan: 0,
            volume: 55,
            loop: false,
          };
      return clone(base);
    }
    function audioValue(value) {
      const raw =
          value && typeof value === 'object' && !Array.isArray(value)
            ? clone(value)
            : {},
        preset = String(raw.preset || 'click'),
        base = {
          version: 1,
          enabled: 'no',
          preset,
          url: '',
          id: 0,
          name: '',
          volume: Number(raw.volume ?? 55),
          cooldown: Number(raw.cooldown ?? 180),
          repeat: raw.repeat || 'always',
          recipe: audioRecipeDefaults(preset === 'custom' ? 'click' : preset),
        };
      const out = { ...base, ...raw };
      out.enabled = out.enabled === 'yes' ? 'yes' : 'no';
      out.volume = Math.max(0, Math.min(100, Number(out.volume) || 0));
      out.cooldown = Math.max(0, Math.min(2000, Number(out.cooldown) || 0));
      out.repeat = ['always', 'once'].includes(out.repeat)
        ? out.repeat
        : 'always';
      out.recipe = window.DIGIBLAudio?.sanitizeRecipe
        ? window.DIGIBLAudio.sanitizeRecipe(raw.recipe || base.recipe)
        : { ...base.recipe, ...(raw.recipe || {}) };
      if (out.preset === 'custom') out.recipe.preset = 'custom';
      return out;
    }
    const AUDIO_META = {
      custom: [
        'Custom recipe',
        'Studio',
        'linear-gradient(135deg,#4d7fe8,#9a67d6)',
      ],
      click: ['Click', 'Core', '#dbeafe'],
      pop: ['Pop', 'Core', '#ccefe6'],
      chime: ['Chime', 'Musical', '#fff0b8'],
      whoosh: ['Whoosh', 'Motion', '#d9e4ff'],
      'glass-break': ['Glass break', 'Impact', '#e4d8ff'],
      explosion: ['Explosion', 'Impact', '#ffd2c7'],
      weapon: ['Weapon', 'Impact', '#d8dce8'],
      whistle: ['Whistle', 'Voice', '#d1f5ff'],
      bird: ['Bird', 'Nature', '#d8f4d5'],
      scream: ['Scream', 'Voice', '#ffd4e0'],
      cry: ['Cry', 'Voice', '#d7d5ff'],
      yes: ['Yes', 'Voice', '#d4f6df'],
      no: ['No', 'Voice', '#ffe0d0'],
    };
    function presetTitle(key, meta) {
      return t(
        (meta[key] || [])[0] ||
          key
            .split('-')
            .map((v) => v.charAt(0).toUpperCase() + v.slice(1))
            .join(' '),
      );
    }
    function presetGallery(items, meta, active, kind) {
      const groups = [];
      for (const key of items) {
        const group = (meta[key] || [])[1] || 'Other';
        if (!groups.includes(group)) groups.push(group);
      }
      return groups
        .map(
          (group) =>
            '<section class="dbs-preset-section"><h3>' +
            escape(t(group)) +
            '</h3><div class="dbs-preset-gallery">' +
            items
              .filter((key) => ((meta[key] || [])[1] || 'Other') === group)
              .map((key) => {
                const info = meta[key] || [],
                  preview = info[2] || '#edf2f7';
                return (
                  '<button type="button" class="dbs-preset-card ' +
                  (key === active ? 'is-selected' : '') +
                  '" data-' +
                  kind +
                  '-preset="' +
                  escape(key) +
                  '" aria-pressed="' +
                  (key === active ? 'true' : 'false') +
                  '"><span class="dbs-preset-swatch" style="background:' +
                  escape(preview) +
                  '"></span><strong>' +
                  escape(presetTitle(key, meta)) +
                  '</strong><small>' +
                  escape(key) +
                  '</small></button>'
                );
              })
              .join('') +
            '</div></section>',
        )
        .join('');
    }
    function studioColour(kind, key, label, value, fallback = '#2667b8') {
      const active = /^#(?:[a-f0-9]{3}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(
          String(value || ''),
        ),
        picker = active ? String(value).slice(0, 7) : fallback;
      return (
        '<label>' +
        escape(t(label)) +
        '<span class="dbs-studio-colour"><input type="color" data-' +
        kind +
        '-colour="' +
        key +
        '" value="' +
        escape(picker) +
        '"><button type="button" class="dbs-ui-btn" data-' +
        kind +
        '-clear="' +
        key +
        '">' +
        escape(t('Clear')) +
        '</button></span></label>'
      );
    }
    function studioNumber(kind, key, label, value, min, max, step = '1') {
      return (
        '<label>' +
        escape(t(label)) +
        '<input type="number" data-' +
        kind +
        '-key="' +
        key +
        '" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '" value="' +
        escape(value) +
        '"></label>'
      );
    }
    function surfacePreviewStyle(a) {
      const color = (x) =>
        /^#(?:[a-f0-9]{3}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(String(x || ''))
          ? x
          : '';
      let background = '';
      if (a.mode === 'solid' && color(a.color1)) background = a.color1;
      else if (['linear', 'radial', 'conic'].includes(a.mode)) {
        const colors = [
          color(a.color1) || '#4169e1',
          color(a.color2) || '#43d4c4',
          color(a.color3) || '#f2b6df',
        ];
        background =
          a.mode === 'linear'
            ? 'linear-gradient(' +
              Number(a.angle || 0) +
              'deg,' +
              colors.join(',') +
              ')'
            : a.mode === 'radial'
              ? 'radial-gradient(circle,' + colors.join(',') + ')'
              : 'conic-gradient(from ' +
                Number(a.angle || 0) +
                'deg,' +
                colors.join(',') +
                ',' +
                colors[0] +
                ')';
      } else if (a.mode === 'image' && a.image?.url)
        background =
          'url("' +
          String(a.image.url).replace(/["\\()\n\r]/g, '') +
          '") ' +
          Number(a.image.x ?? 50) +
          '% ' +
          Number(a.image.y ?? 50) +
          '%/' +
          a.imageSize +
          ' ' +
          a.imageRepeat;
      else background = (SURFACE_META[a.preset] || [])[2] || '#f2f5f9';
      return 'background:' + background + ';';
    }
    function surfaceControls(a) {
      const gradient = ['linear', 'radial', 'conic'].includes(a.mode),
        showColours = a.mode === 'solid' || gradient || a.mode === 'none',
        image = a.image || studioImageDefault(),
        report = surfaceContrastReport(a);
      return (
        '<div class="dbs-studio-live"><span data-surface-live style="' +
        escape(surfacePreviewStyle(a)) +
        '"></span><div><strong>' +
        escape(t('Live appearance sample')) +
        '</strong><small>' +
        escape(t('Changes stay local until Apply.')) +
        '</small></div></div><p data-surface-contrast class="dbs-contrast-' +
        report.state +
        '" role="status">' +
        escape(report.text) +
        '</p><details class="dbs-studio-controls" open><summary>' +
        escape(t('Fill and colours')) +
        '</summary><label>' +
        escape(t('Fill mode')) +
        selectHTML(
          'data-surface-key="mode"',
          [
            { value: 'none', label: 'Preset default / none' },
            { value: 'solid', label: 'Solid colour' },
            { value: 'linear', label: 'Linear gradient' },
            { value: 'radial', label: 'Radial gradient' },
            { value: 'conic', label: 'Conic gradient' },
            { value: 'image', label: 'Image' },
          ],
          a.mode,
        ) +
        '</label>' +
        (showColours
          ? '<div class="dbs-pro-fields">' +
            studioColour('surface', 'color1', 'Primary colour', a.color1) +
            (a.mode !== 'solid'
              ? studioColour(
                  'surface',
                  'color2',
                  'Secondary colour',
                  a.color2,
                  '#43d4c4',
                )
              : '') +
            (gradient
              ? studioColour(
                  'surface',
                  'color3',
                  'Third colour',
                  a.color3,
                  '#f2b6df',
                )
              : '') +
            (a.mode === 'linear' || a.mode === 'conic'
              ? studioNumber(
                  'surface',
                  'angle',
                  'Gradient angle',
                  a.angle,
                  0,
                  360,
                )
              : '') +
            '</div>'
          : '') +
        (a.mode === 'image'
          ? '<div class="dbs-background-image">' +
            (image.url
              ? '<img src="' + escape(image.url) + '" alt="">'
              : '<span aria-hidden="true">▧</span>') +
            '<div>' +
            b('surface-image', 'Choose an image') +
            (image.url
              ? '<button type="button" class="dbs-ui-btn" data-surface-remove-image>' +
                escape(t('Remove image')) +
                '</button>'
              : '') +
            '</div></div><div class="dbs-pro-fields"><label>' +
            escape(t('Image size')) +
            selectHTML(
              'data-surface-key="imageSize"',
              ['cover', 'contain', 'auto'],
              a.imageSize,
            ) +
            '</label><label>' +
            escape(t('Image repeat')) +
            selectHTML(
              'data-surface-key="imageRepeat"',
              ['no-repeat', 'repeat', 'repeat-x', 'repeat-y', 'space', 'round'],
              a.imageRepeat,
            ) +
            '</label><label>' +
            escape(t('Attachment')) +
            selectHTML(
              'data-surface-key="attachment"',
              ['scroll', 'fixed', 'local'],
              a.attachment,
            ) +
            '</label><label>' +
            escape(t('Focus X')) +
            ' <span class="dbs-range-value" data-surface-image-value="x">' +
            Number(image.x ?? 50) +
            '</span><input type="range" min="0" max="100" step="1" data-surface-image-key="x" value="' +
            Number(image.x ?? 50) +
            '"></label><label>' +
            escape(t('Focus Y')) +
            ' <span class="dbs-range-value" data-surface-image-value="y">' +
            Number(image.y ?? 50) +
            '</span><input type="range" min="0" max="100" step="1" data-surface-image-key="y" value="' +
            Number(image.y ?? 50) +
            '"></label></div><p class="dbs-grid-hint">' +
            escape(
              t(
                'Fixed backgrounds return to scroll on small screens and reduced-motion devices.',
              ),
            ) +
            '</p>'
          : '') +
        '</details><details class="dbs-studio-controls" open><summary>' +
        escape(t('Overlay and material')) +
        '</summary><div class="dbs-pro-fields">' +
        studioColour(
          'surface',
          'overlay',
          'Overlay colour',
          a.overlay,
          '#000000',
        ) +
        studioNumber(
          'surface',
          'overlayOpacity',
          'Overlay opacity (%)',
          a.overlayOpacity,
          0,
          100,
        ) +
        '<label>' +
        escape(t('Blend mode')) +
        selectHTML(
          'data-surface-key="blend"',
          [
            'normal',
            'multiply',
            'screen',
            'overlay',
            'darken',
            'lighten',
            'color-dodge',
            'color-burn',
            'hard-light',
            'soft-light',
            'difference',
            'exclusion',
            'hue',
            'saturation',
            'color',
            'luminosity',
          ],
          a.blend,
        ) +
        '</label>' +
        studioNumber('surface', 'blur', 'Glass blur (px)', a.blur, 0, 40) +
        '</div></details><details class="dbs-studio-controls" open><summary>' +
        escape(t('Pattern and motion')) +
        '</summary><div class="dbs-pro-fields"><label>' +
        escape(t('Pattern')) +
        selectHTML(
          'data-surface-key="pattern"',
          ['none', 'grain', 'dots', 'grid', 'lines', 'diamond'],
          a.pattern,
        ) +
        '</label>' +
        studioNumber(
          'surface',
          'patternOpacity',
          'Pattern opacity (%)',
          a.patternOpacity,
          0,
          100,
        ) +
        '<label>' +
        escape(t('Motion')) +
        selectHTML(
          'data-surface-key="motion"',
          ['none', 'drift', 'pulse', 'shimmer'],
          a.motion,
        ) +
        '</label></div><p class="dbs-grid-hint">' +
        escape(
          t(
            'Motion is automatically disabled when a visitor prefers reduced motion.',
          ),
        ) +
        '</p></details>'
      );
    }
    function updateSurfacePreview(modal, a) {
      const sample = modal.querySelector('[data-surface-live]');
      if (sample) sample.style.cssText = surfacePreviewStyle(a);
      const report = surfaceContrastReport(a),
        message = modal.querySelector('[data-surface-contrast]');
      if (message) {
        message.className = 'dbs-contrast-' + report.state;
        message.textContent = report.text;
      }
    }
    const ANIMATION_META = {
      woman: ['Modern woman', 'People', '👩'],
      man: ['Modern man', 'People', '🧑'],
      dog: ['Dog', 'Animals', '🐕'],
      cat: ['Cat', 'Animals', '🐈'],
      bird: ['Bird', 'Animals', '🐦'],
      butterfly: ['Butterfly', 'Animals', '🦋'],
      robot: ['Robot', 'Characters', '🤖'],
      alien: ['Alien', 'Characters', '👽'],
      rocket: ['Rocket', 'Objects', '🚀'],
      custom: ['Custom image', 'Your media', '▧'],
    };
    function animationPreview(draft) {
      const key = String(draft.asset || 'woman'),
        emoji = (ANIMATION_META[key] || ANIMATION_META.woman)[2];
      return (
        '<div class="dbs-animation-editor-preview"><div data-animation-preview-actor class="dbs-animation-preview-actor">' +
        escape(emoji) +
        '</div><span>' +
        escape(t('Editor preview only')) +
        '</span></div>'
      );
    }
    function animationStudioControls(draft) {
      const select = (key, label, items) =>
        '<label>' +
        escape(t(label)) +
        selectHTML('data-animation-key="' + key + '"', items, draft[key]) +
        '</label>';
      const num = (key, label, min, max, step) =>
        '<label>' +
        escape(t(label)) +
        '<input type="number" data-animation-key="' +
        key +
        '" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '" value="' +
        escape(draft[key]) +
        '"></label>';
      const assets = Object.keys(ANIMATION_META)
        .map(
          (key) =>
            '<button type="button" class="dbs-animation-asset-card ' +
            (key === draft.asset ? 'is-selected' : '') +
            '" data-animation-asset="' +
            escape(key) +
            '" aria-pressed="' +
            (key === draft.asset ? 'true' : 'false') +
            '"><span aria-hidden="true">' +
            escape(ANIMATION_META[key][2]) +
            '</span><strong>' +
            escape(t(ANIMATION_META[key][0])) +
            '</strong><small>' +
            escape(t(ANIMATION_META[key][1])) +
            '</small></button>',
        )
        .join('');
      return (
        '<div class="dbs-animation-preview-wrap">' +
        animationPreview(draft) +
        '</div><h3>' +
        escape(t('Character or object')) +
        '</h3><div class="dbs-animation-asset-grid">' +
        assets +
        '</div>' +
        (draft.asset === 'custom'
          ? '<div class="dbs-animation-image-pick">' +
            (draft.customImage?.url
              ? '<img src="' + escape(draft.customImage.url) + '" alt="">'
              : '<span aria-hidden="true">▧</span>') +
            b('animation-image', 'Choose local image') +
            '</div>'
          : '') +
        '<details class="dbs-studio-controls" open><summary>' +
        escape(t('Area and appearance')) +
        '</summary><div class="dbs-pro-fields">' +
        select('visual', 'Visual style', [
          'flat',
          'outline',
          'neon',
          'glass',
          'mono',
        ]) +
        num('areaHeight', 'Motion area height (px)', 80, 1200, 1) +
        num('size', 'Character size (%)', 6, 90, 1) +
        '</div></details><details class="dbs-studio-controls" open><summary>' +
        escape(t('Movement and timing')) +
        '</summary><div class="dbs-pro-fields">' +
        select('path', 'Movement path', [
          'float',
          'left-right',
          'right-left',
          'bounce',
          'diagonal',
          'orbit',
          'custom',
        ]) +
        select('trigger', 'Start trigger', [
          'load',
          'viewport',
          'click',
          'hover',
          'scroll',
        ]) +
        select('repeat', 'Repeat', ['once', 'loop', 'pingpong']) +
        select('easing', 'Motion easing', [
          'linear',
          'ease',
          'ease-in',
          'ease-out',
          'ease-in-out',
        ]) +
        num('startX', 'Start position X (%)', 0, 100, 1) +
        num('startY', 'Start position Y (%)', 0, 100, 1) +
        num('endX', 'End position X (%)', 0, 100, 1) +
        num('endY', 'End position Y (%)', 0, 100, 1) +
        num('duration', 'Duration (ms)', 400, 60000, 100) +
        num('delay', 'Delay (ms)', 0, 30000, 100) +
        num('rotation', 'Rotation (degrees)', -360, 360, 1) +
        '</div><p class="dbs-grid-hint">' +
        escape(
          t(
            'The actor is clamped inside the motion area. Off-screen scenes pause automatically.',
          ),
        ) +
        '</p></details><details class="dbs-studio-controls" open><summary>' +
        escape(t('Sound')) +
        '</summary><div class="dbs-pro-fields">' +
        select('sound', 'Start sound', [
          'none',
          'click',
          'pop',
          'chime',
          'whoosh',
          'glass-break',
          'explosion',
          'weapon',
          'whistle',
          'bird',
          'scream',
          'cry',
          'yes',
          'no',
          'audio-studio',
        ]) +
        num('soundVolume', 'Sound volume (%)', 0, 100, 1) +
        num('soundDelay', 'Sound delay (ms)', 0, 5000, 10) +
        '</div><p class="dbs-grid-hint">' +
        escape(
          t(
            'Choose Audio Studio to use the custom recipe saved for this element. Browser autoplay rules still apply.',
          ),
        ) +
        '</p></details><label>' +
        escape(t('Accessible description')) +
        '<input type="text" data-animation-key="label" maxlength="120" value="' +
        escape(draft.label || '') +
        '"></label>'
      );
    }
    function hexRGB(value) {
      let hex = String(value || '').trim();
      if (!/^#(?:[a-f0-9]{3}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(hex)) return null;
      if (hex.length === 4)
        hex = '#' + [...hex.slice(1)].map((x) => x + x).join('');
      const rgb = [
        parseInt(hex.slice(1, 3), 16),
        parseInt(hex.slice(3, 5), 16),
        parseInt(hex.slice(5, 7), 16),
      ];
      if (hex.length === 9) {
        const alpha = parseInt(hex.slice(7, 9), 16) / 255;
        return rgb.map((channel) => channel * alpha + 255 * (1 - alpha));
      }
      return rgb;
    }
    function luminance(rgb) {
      const c = rgb.map((v) => {
        v /= 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    }
    function contrast(a, b) {
      const x = luminance(a),
        y = luminance(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    }
    function automaticTone(backgrounds) {
      const valid = backgrounds.filter(Boolean),
        white = [255, 255, 255],
        dark = [23, 40, 60];
      if (!valid.length) return { tone: 'light', color: white, ratio: 0 };
      const whiteRatio = Math.min(...valid.map((bg) => contrast(bg, white))),
        darkRatio = Math.min(...valid.map((bg) => contrast(bg, dark)));
      return whiteRatio >= darkRatio
        ? { tone: 'light', color: white, ratio: whiteRatio }
        : { tone: 'dark', color: dark, ratio: darkRatio };
    }
    function automaticButtonTone(style) {
      return automaticTone([hexRGB(style.color1), hexRGB(style.color2)]).tone;
    }
    function surfaceContrastReport(surface) {
      let backgrounds = [];
      if (surface.mode === 'solid') backgrounds = [hexRGB(surface.color1)];
      else if (['linear', 'radial', 'conic'].includes(surface.mode))
        backgrounds = [
          hexRGB(surface.color1) || hexRGB('#4169e1'),
          hexRGB(surface.color2) || hexRGB('#43d4c4'),
          hexRGB(surface.color3) || hexRGB('#f2b6df'),
        ];
      else
        return {
          state: 'neutral',
          text: t(
            'Check preset and image backgrounds in the page preview before publishing.',
          ),
        };
      const choice = automaticTone(backgrounds);
      if (!backgrounds.some(Boolean))
        return {
          state: 'neutral',
          text: t('Choose a fill colour, then check text contrast.'),
        };
      return {
        state: choice.ratio >= 4.5 ? 'ok' : 'warning',
        text:
          t(
            choice.tone === 'light'
              ? 'Light text gives the best minimum contrast.'
              : 'Dark text gives the best minimum contrast.',
          ) +
          ' ' +
          choice.ratio.toFixed(2) +
          ':1',
      };
    }
    function contrastReport(style) {
      const backgrounds = [hexRGB(style.color1), hexRGB(style.color2)].filter(
        Boolean,
      );
      if (!backgrounds.length)
        return {
          state: 'neutral',
          text: t(
            'Preset colours are used. Check the page preview before publishing.',
          ),
        };
      let text = hexRGB(style.textColor);
      if (!text && style.textTone === 'light') text = [255, 255, 255];
      if (!text && style.textTone === 'dark') text = [23, 40, 60];
      if (!text && style.textTone === 'auto')
        text = automaticTone(backgrounds).color;
      if (!text)
        return {
          state: 'warning',
          text: t('Choose a custom text colour or use automatic contrast.'),
        };
      const ratio = Math.min(...backgrounds.map((bg) => contrast(bg, text)));
      return {
        state: ratio >= 4.5 ? 'ok' : 'warning',
        text:
          (ratio >= 4.5
            ? t('Text contrast passes WCAG AA.')
            : t('Text contrast may be too low.')) +
          ' ' +
          ratio.toFixed(2) +
          ':1',
      };
    }
    function buttonPreviewStyle(s) {
      const vars = {
        color1: '--dbs-button-color-1',
        color2: '--dbs-button-color-2',
        textColor: '--dbs-button-text-local',
        hoverColor1: '--dbs-button-hover-color-1',
        hoverColor2: '--dbs-button-hover-color-2',
        hoverTextColor: '--dbs-button-hover-text',
        borderColor: '--dbs-button-border-local',
        hoverBorderColor: '--dbs-button-hover-border',
      };
      let css = '';
      for (const [key, name] of Object.entries(vars))
        if (hexRGB(s[key])) css += name + ':' + s[key] + ';';
      const custom = hexRGB(s.color1),
        second = hexRGB(s.color2);
      css +=
        '--dbs-studio-button-background:' +
        (custom
          ? 'linear-gradient(135deg,' +
            s.color1 +
            ',' +
            (second ? s.color2 : s.color1) +
            ')'
          : (BUTTON_META[s.preset] || [])[2] || '#2667b8') +
        ';';
      if (s.radius >= 0) css += '--dbs-button-radius:' + s.radius + 'px;';
      if (s.paddingX > 0) css += '--dbs-button-padding-x:' + s.paddingX + 'px;';
      if (s.paddingY > 0) css += '--dbs-button-padding-y:' + s.paddingY + 'px;';
      if (s.weight > 0) css += '--dbs-button-weight:' + s.weight + ';';
      if (s.letterSpacing)
        css += '--dbs-button-letter-spacing:' + s.letterSpacing + 'px;';
      if (s.glow > 0) css += '--dbs-button-glow:' + s.glow + 'px;';
      return css + '--dbs-button-transition:' + s.transition + 'ms;';
    }
    function buttonPreviewClass(s) {
      const automatic =
        s.textTone === 'auto' &&
        !hexRGB(s.textColor) &&
        (hexRGB(s.color1) || hexRGB(s.color2))
          ? ' dbs-button-tone-auto-' + automaticButtonTone(s)
          : '';
      return (
        'dbs-button-preview dbs-button-style-local dbs-button-preset-' +
        s.preset +
        (s.textTone !== 'auto' ? ' dbs-button-tone-' + s.textTone : automatic) +
        (s.effect !== 'none' ? ' dbs-button-effect-' + s.effect : '')
      );
    }
    function buttonControls(s) {
      const report = contrastReport(s);
      return (
        '<div class="dbs-button-preview-stage"><div data-button-live class="' +
        escape(buttonPreviewClass(s)) +
        '" style="' +
        escape(buttonPreviewStyle(s)) +
        '"><span class="dbs-button"><span class="dbs-button-label">' +
        escape(t('Preview button')) +
        ' <span class="dbs-button-preview-arrow" aria-hidden="true">→</span></span></span></div><p data-contrast-report class="dbs-contrast-' +
        report.state +
        '" role="status">' +
        escape(report.text) +
        '</p></div><details class="dbs-studio-controls" open><summary>' +
        escape(t('Base colours')) +
        '</summary><div class="dbs-pro-fields">' +
        studioColour('button', 'color1', 'Primary colour', s.color1) +
        studioColour(
          'button',
          'color2',
          'Secondary colour',
          s.color2,
          '#43d4c4',
        ) +
        '<label>' +
        escape(t('Text contrast')) +
        selectHTML(
          'data-button-key="textTone"',
          ['auto', 'light', 'dark', 'custom'],
          s.textTone,
        ) +
        '</label>' +
        studioColour(
          'button',
          'textColor',
          'Custom text colour',
          s.textColor,
          '#ffffff',
        ) +
        '</div></details><details class="dbs-studio-controls" open><summary>' +
        escape(t('Hover and border')) +
        '</summary><div class="dbs-pro-fields">' +
        studioColour(
          'button',
          'hoverColor1',
          'Hover primary colour',
          s.hoverColor1,
        ) +
        studioColour(
          'button',
          'hoverColor2',
          'Hover secondary colour',
          s.hoverColor2,
          '#43d4c4',
        ) +
        studioColour(
          'button',
          'hoverTextColor',
          'Hover text colour',
          s.hoverTextColor,
          '#ffffff',
        ) +
        studioColour(
          'button',
          'borderColor',
          'Border colour',
          s.borderColor,
          '#2667b8',
        ) +
        studioColour(
          'button',
          'hoverBorderColor',
          'Hover border colour',
          s.hoverBorderColor,
          '#19324c',
        ) +
        '</div></details><details class="dbs-studio-controls" open><summary>' +
        escape(t('Shape and interaction')) +
        '</summary><div class="dbs-pro-fields">' +
        studioNumber(
          'button',
          'radius',
          'Corner radius (-1 inherits)',
          s.radius,
          -1,
          999,
        ) +
        studioNumber(
          'button',
          'paddingX',
          'Horizontal padding',
          s.paddingX,
          0,
          80,
        ) +
        studioNumber(
          'button',
          'paddingY',
          'Vertical padding',
          s.paddingY,
          0,
          80,
        ) +
        studioNumber(
          'button',
          'weight',
          'Font weight (0 inherits)',
          s.weight,
          0,
          900,
          50,
        ) +
        studioNumber(
          'button',
          'letterSpacing',
          'Letter spacing',
          s.letterSpacing,
          -2,
          8,
          0.1,
        ) +
        studioNumber('button', 'glow', 'Glow size', s.glow, 0, 60) +
        '<label>' +
        escape(t('Interaction effect')) +
        selectHTML(
          'data-button-key="effect"',
          [
            'none',
            'lift',
            'glow',
            'shine',
            'fill-slide',
            'icon-shift',
            'press',
          ],
          s.effect,
        ) +
        '</label>' +
        studioNumber(
          'button',
          'transition',
          'Transition (ms)',
          s.transition,
          0,
          600,
        ) +
        '</div><p class="dbs-grid-hint">' +
        escape(
          t(
            'Hover motion is removed automatically for visitors who prefer reduced motion.',
          ),
        ) +
        '</p></details>'
      );
    }
    function updateButtonPreview(modal, s) {
      const live = modal.querySelector('[data-button-live]');
      if (live) {
        live.className = buttonPreviewClass(s);
        live.style.cssText = buttonPreviewStyle(s);
      }
      const report = contrastReport(s),
        message = modal.querySelector('[data-contrast-report]');
      if (message) {
        message.className = 'dbs-contrast-' + report.state;
        message.textContent = report.text;
      }
    }
    return {
      SURFACE_PRESETS,
      BUTTON_PRESETS,
      SURFACE_META,
      BUTTON_META,
      AUDIO_META,
      ANIMATION_META,
      studioImageDefault,
      surfaceDefaults,
      buttonDefaults,
      surfaceValue,
      buttonValue,
      audioRecipeDefaults,
      audioValue,
      presetTitle,
      presetGallery,
      studioColour,
      studioNumber,
      surfacePreviewStyle,
      surfaceControls,
      updateSurfacePreview,
      animationPreview,
      animationStudioControls,
      hexRGB,
      luminance,
      contrast,
      automaticTone,
      automaticButtonTone,
      surfaceContrastReport,
      contrastReport,
      buttonPreviewStyle,
      buttonPreviewClass,
      buttonControls,
      updateButtonPreview,
    };
  };
})(window);
