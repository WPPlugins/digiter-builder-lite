/* Internal editor service. Public integrations use DigiterBuilder API v1. */
(function (global) {
  'use strict';
  global.DIGIBLEditorServices = global.DIGIBLEditorServices || {};
  global.DIGIBLEditorServices.documentModel = function ({
    C,
    t,
    clone,
    ensurePollOptionIds,
    uid,
    surfaceDefaults,
    buttonDefaults,
    audioValue,
    surfaceValue,
    walk,
  }) {
    function defaultNode(type) {
      const def = C.modules[type];
      if (!def) throw new Error('Unknown module: ' + type);
      const props = Object.fromEntries(
        def.fields.map((f) => [
          f.key,
          typeof f.default === 'string' &&
          ['text', 'textarea', 'rich'].includes(f.type)
            ? t(f.default)
            : clone(f.default),
        ]),
      );
      if (type === 'poll') props.options = ensurePollOptionIds(props.options);
      return {
        id: uid(),
        type,
        ...(def.schemaVersion ? { moduleVersion: def.schemaVersion } : {}),
        bindings: {},
        props,
        style: {
          visibility: [],
          globalStyle: '',
          globalOverrides: [],
          layoutOverrides: [],
          align: 'left',
          space: 24,
          hideMobile: false,
          hideDesktop: false,
          customSpacing: false,
          background: '',
          textColor: '',
          borderColor: '',
          backgroundToken: '',
          textColorToken: '',
          borderColorToken: '',
          borderWidth: 0,
          radius: 0,
          shadow: 'none',
          paddingTop: 0,
          paddingRight: 0,
          paddingBottom: 0,
          paddingLeft: 0,
          fontDesktop: 0,
          fontTablet: 0,
          fontMobile: 0,
          typography: {},
          fieldTypography: {},
          alignExplicit: false,
          cardSurface: false,
          appearance: surfaceDefaults(),
          buttonStyle: buttonDefaults(),
          audio: audioValue(),
          ...Object.fromEntries(
            (C.styleControls || []).map((f) => [f.key, clone(f.default)]),
          ),
        },
        slot: { label: '', required: [] },
        children: [],
      };
    }
    function normalize(doc, renew = false) {
      if (!doc || doc.schema !== 1 || !Array.isArray(doc.nodes))
        throw new Error('This file is not a supported Digiter document.');
      let count = 0,
        ids = new Set(),
        idMap = Object.create(null);
      function nodes(list, depth) {
        if (depth > 8) throw new Error('Too many nested sections.');
        return list.map((raw) => {
          if (++count > 300) throw new Error('Maximum 300 modules.');
          const n = defaultNode(raw.type);
          if (C.modules[n.type].schemaVersion) {
            const version = raw.moduleVersion ?? 1;
            if (
              !Number.isInteger(version) ||
              version < 1 ||
              version > C.modules[n.type].schemaVersion
            )
              throw new Error(
                'This module needs a compatible extension version. The document was not changed.',
              );
            n.moduleVersion = version;
            // Preserve old field names until server-side migration succeeds.
            if (version < C.modules[n.type].schemaVersion)
              n.props = clone(raw.props || {});
          }
          if (
            !renew &&
            /^[a-zA-Z0-9_-]{1,80}$/.test(raw.id) &&
            !ids.has(raw.id)
          )
            n.id = raw.id;
          ids.add(n.id);
          idMap[raw.id] = n.id;
          for (const f of C.modules[n.type].fields) {
            if (Object.hasOwn(raw.props || {}, f.key))
              n.props[f.key] = clone(raw.props[f.key]);
          }
          if (n.type === 'poll')
            n.props.options = ensurePollOptionIds(n.props.options);
          if (
            ['callout', 'pricing'].includes(n.type) &&
            !Object.hasOwn(raw.props || {}, 'action') &&
            String(n.props.url || '').trim()
          )
            n.props.action = 'yes';
          for (const key of Object.keys(n.style)) {
            if (Object.hasOwn(raw.style || {}, key)) {
              const value = raw.style[key];
              n.style[key] =
                value && typeof value === 'object' ? clone(value) : value;
            }
          }
          n.style.appearance = surfaceValue(n.style.appearance);
          if (!n.style.typography || Array.isArray(n.style.typography))
            n.style.typography = {};
          if (!n.style.fieldTypography || Array.isArray(n.style.fieldTypography)) n.style.fieldTypography = {};
          n.bindings =
            raw.bindings &&
            typeof raw.bindings === 'object' &&
            !Array.isArray(raw.bindings)
              ? clone(raw.bindings)
              : {};
          n.slot = {
            label: String(raw.slot?.label || '').slice(0, 120),
            required: Array.isArray(raw.slot?.required)
              ? raw.slot.required.filter((key) =>
                  C.modules[n.type].fields.some((f) => f.key === key),
                )
              : [],
          };
          n.children = C.modules[n.type].container
            ? nodes(Array.isArray(raw.children) ? raw.children : [], depth + 1)
            : [];
          return n;
        });
      }
      const cleanedNodes = nodes(doc.nodes, 0);
      if (renew) {
        const remap = (value) => {
          if (!value || typeof value !== 'object') return;
          for (const key of Object.keys(value)) {
            const v = value[key];
            if (
              typeof v === 'string' &&
              /^#dbs-[A-Za-z0-9_-]+$/.test(v) &&
              idMap[v.slice(5)]
            )
              value[key] = '#dbs-' + idMap[v.slice(5)];
            else if (v && typeof v === 'object') remap(v);
          }
        };
        cleanedNodes.forEach((n) => remap(n.props));
        walk(cleanedNodes, (n) => remap(n.props));
      }
      const component = doc.settings?.component
        ? clone(doc.settings.component)
        : null;
      if (component && renew)
        component.fields = component.fields.map((f) => ({
          ...f,
          node: idMap[f.node] || f.node,
        }));
      const settings = {
        ...C.blank.settings,
        palette: doc.settings?.palette || 'legacy',
        ...Object.fromEntries(
          Object.keys(C.blank.settings)
            .filter((k) => Object.hasOwn(doc.settings || {}, k))
            .map((k) => {
              const value = doc.settings[k];
              return [
                k,
                value && typeof value === 'object' ? clone(value) : value,
              ];
            }),
        ),
        component,
      };
      settings.appearance = surfaceValue(settings.appearance);
      return {
        schema: 1,
        title: String(doc.title || ''),
        excerpt: String(doc.excerpt || ''),
        settings,
        nodes: cleanedNodes,
      };
    }
    function docFromTemplate(template) {
      if (template.doc) return normalize(clone(template.doc), true);
      let doc = clone(C.blank);
      doc.settings = {
        ...doc.settings,
        ...template.settings,
        tone: template.tone,
      };
      doc.nodes = clone(template.nodes);
      walk(doc.nodes, (n) => {
        if (n.slot?.label) n.slot.label = t(n.slot.label);
        for (const f of C.modules[n.type].fields) {
          if (f.type === 'text' && typeof n.props[f.key] === 'string')
            n.props[f.key] = t(n.props[f.key]);
          if (f.type === 'rows' && Array.isArray(n.props[f.key]))
            n.props[f.key].forEach((row) => {
              for (const col of f.columns)
                if (col.type === 'text' && typeof row[col.key] === 'string')
                  row[col.key] = t(row[col.key]);
            });
        }
      });
      return normalize(doc, true);
    }
    return { defaultNode, normalize, docFromTemplate };
  };
})(window);
