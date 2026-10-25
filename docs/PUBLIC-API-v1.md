# Digiter Builder public API v1

Available from plugin 1.10.1. Builder 2.0.0 requires PHP 8.2+ and WordPress 6.6+. API version and plugin
version are independent. Additive fields/hooks may be introduced within v1;
breaking changes require another API major. This contract does not make internal
classes or `DIGIBLEditorServices` a supported extension surface.

## Font-size units

From 1.10.7, authoring controls display font sizes in points (pt), as in Word.
The numeric document/API fields keep their CSS-pixel units: node
`style.fontDesktop/Tablet/Mobile`, `style.typography.*.size/sizeTablet/sizeMobile`,
page `settings.bodySize`, and global typography size fields remain in px.
The editor converts `pt * 4 / 3` on input and `px * 3 / 4` for display. A stored
12 px value therefore appears as 9 pt without resizing existing content.
Rich-text HTML can contain native `font-size: 12pt` declarations; the browser
renders these as 16 CSS px. Spacing, dimensions and breakpoints retain px units.

## Register a module

Use the `digibl_register_modules` action. It runs on WordPress `init`, priority 8,
after installed plugins have loaded. Registration closes when the action ends.
Duplicate names, built-in replacements and unsupported API versions return
`WP_Error`; check the return value. Never register from REST document data.

```php
add_action('digibl_register_modules', static function ($api_version) {
    if ($api_version !== 1) { return; }
    wp_register_style('acme-card', plugins_url('card.css', __FILE__), [], '1.0');
    $result = digibl_register_module('acme-card', [
        'api_version' => 1,
        'label' => 'Acme card',
        'group' => 'Acme',
        'icon' => '◇',
        'fields' => [
            ['key'=>'title', 'label'=>'Title', 'type'=>'text', 'default'=>''],
            ['key'=>'url', 'label'=>'Link', 'type'=>'url', 'default'=>''],
        ],
        'styles' => ['acme-card'],
        'scripts' => [],
        'render' => static function (array $props, array $context): string {
            return '<article class="acme-card"><a href="'.esc_url($props['url']).'">'
                .esc_html($props['title']).'</a></article>';
        },
    ]);
    if (is_wp_error($result)) { /* Handle installation/configuration errors. */ }
});
```

Names require a vendor prefix, e.g. `acme-card`. At most 40 fields and 10 handles
per asset kind. Supported fields: text, textarea, rich, url, image, number, color,
select. Number fields require finite `min` and `max`; select fields require an
array of string `options` containing the `default`. Defaults and saved values
use the same document sanitizers. A renderer receives cleaned properties plus
`post_id`, `source_id`, `node_id`, `preview`, `fallback` and `api_version`.

Renderers must return HTML, not echo it. Escape values according to their HTML
context. Output is additionally processed by `wp_kses_post`; executable script,
iframe and unrestricted HTML output are not supported. Register JavaScript and
CSS through WordPress handles. Styles include dependency resolution and can
be printed before a late-rendered module. JavaScript should be registered for
the footer. Assets must be registered during the registration hook or earlier.

The editor automatically supplies standard field controls. Extension styles are
included in rendered previews. Scripts are available in the editor and theme
frame; to initialize interactive canvas previews, use the `digiter:preview`
event and its `event.detail.document`. Initialization must be idempotent. It is
also the extension's responsibility to initialize its public-page JavaScript.
Preview DOM is replaced during editing; do not retain stale elements.

Exceptions are isolated. `digibl_module_render_error($type, $exception)` is provided
for a site's logging integration; exception messages are not printed publicly.
If an extension is deactivated, its documents are not silently stripped or saved
over. Public pages retain their last generated readable fallback. Re-enable the
extension to edit its structured document. Extension containers are not part of
v1; built-in rows and columns can contain extension modules.

## JavaScript editor API

`window.DigiterBuilder` is frozen and exposes `apiVersion: 1`:

- `getDocument()` returns an independent document snapshot, or null.
- `getSelection()` returns the current element ID.
- `getModules()` returns an independent catalog snapshot.
- `execute('select', id)` selects an existing element.
- `execute('insert', type)` inserts a registered public module through layout
  validation and one undo boundary. Requires design mode.
- `execute('undo')`, `execute('redo')` use ordinary editor history.
- `on('ready'|'change', listener)` returns an unsubscribe function.

The native `digiter:ready` window event signals driver availability; a document
may still be loading. `change` reports a generation counter for edited state.
Commands do not implicitly save or publish. Unsupported commands throw. The
nonce, transport, mutable state, DOM selectors and internal service methods are
not public API. Listening extensions should not throw or mutate preview content
outside their own module.

## CSS integration

`add_filter('digibl_page_css_enabled', '__return_false')` restores the full frontend
stylesheet for a site needing a conservative compatibility mode. AJAX content
queries and editor frames already retain full CSS. Rules are selected from
rendered classes, with state classes, media rules, print rules, keyframes and
unknown syntax retained conservatively. Existing node inline styles keep their
original specificity; they are not moved into cache files.

Generated files live in the site's uploads `digiter-builder/css` directory and
contain only packaged CSS. Their hash includes the site, plugin version and CSS
bytes. Writes use a temporary file and atomic rename; unavailable local storage
uses inline selected CSS. Inactive cache files are eligible for cleanup after
45 days. If an external HTML cache retains pages longer, coordinate its purge
policy with generated assets. Font assets and third-party module styles are
outside this compiler. The source manifest is rebuilt with `tools/build-css.mjs`
using css-tree; production does not require Node.

## Additions in 1.10.2

Custom public post types with editor support can opt in with
`add_post_type_support('book', 'digiter-builder')` after registering the type.
Alternatively, return additional slugs from the `digibl_supported_post_types`
filter. Attachments, revisions and non-public types are excluded. Existing
posts/pages remain supported. The type's native `edit_posts`, `create_posts`,
`edit_post` and `publish_posts` capabilities control access; enabling a type
does not grant permissions. Unknown types are rejected on creation.

A classic theme may declare `add_theme_support('digiter-builder-regions')` and
call `digibl_render_theme_region('header')` or `digibl_render_theme_region('footer')`.
The function returns HTML only for an assigned published region. Keep the
theme's original markup when it returns an empty string. Declaring support does
not automatically rewrite an unknown theme's templates. Existing block-theme
and bundled classic-theme adapters remain available.

The `digibl_cache_site_changed` action requests invalidation after shared styles,
site templates or a published component change. `digibl_cache_post_changed($id)`
identifies ordinary publications. Events are coalesced at shutdown; drafts and
preview requests do not trigger them. Adapters detect WP Super Cache, W3 Total
Cache, Cache Enabler (single-site) and Breeze functions before calling them.
Provider exceptions are isolated through `digibl_cache_integration_error`.
`digibl_cache_integrations_enabled` can disable provider calls while retaining
the actions for a hosting integration. The WordPress Cloudflare plugin can
subscribe through its purge-action filters; no Cloudflare credentials or direct
Cloudflare API client are introduced. These adapters' call contracts were tested
with local doubles, not production cache-provider installations.

Editor requests opt out of Autoptimize processing and mark Digiter scripts with
`data-cfasync="false"` and `data-no-optimize`. Public optimization remains under
the site's normal configuration. WordPress Site Health exposes the Builder
version, API version, extension count, CSS mode and theme-region support.

Global-style management uses `digiter-builder/v1/global-styles` (GET/POST),
`global-styles/{id}` (DELETE), and `global-styles/restore` (POST). Write requests
require `manage_options` and the current `revision`. Editors can read and link
styles. Save/delete/restore uses a database compare-and-swap; stale writes return
409. One previous collection is retained atomically, without recursively storing
history. Restoration is an explicit site-wide operation. Normal WordPress REST
authentication/nonces apply. Node `globalStyle` references and `globalOverrides`
are validated; only the six existing visual groups can be shared. Visibility,
schedules, content, bindings and grid/flex placement are excluded.

## Additions in 1.10.3: extension data lifecycle

API major remains **1**. Registration can additionally declare:

- `schema_version`: integer 1–10000, default 1, independent of the API major.
- `migrate(array $data, int $from, int $to): array`: required for schema versions
  above 1. Data contains `props`, `bindings`, and `slot`. Return those data groups;
  the extension cannot change the node's identity, type, style or children here.
- `validate(array $props): true|WP_Error|false`: optional additional validation
  after normal field sanitization. Only `true` accepts the values. Other returns
  and exceptions produce a generic error, without disclosing exception text.
- `supports_components: true`: explicitly opt the leaf module into linked
  components and the existing supported instance-field types.

A stored extension node carries `moduleVersion`. Missing means schema 1.
Migration runs before old fields can be discarded by the current schema.
Unknown future versions are rejected. Migrators must be deterministic and free
of storage, network, email or other side effects; reads and previews may call
one repeatedly until an explicit save persists the current schema.

Opening a saved document returns validated, migrated working data while leaving
stored data and its revision untouched. Explicit save preserves the old snapshot
in history and stores the migration under the normal revision lock. Migration
failure blocks structured editing/saving; the existing public readable fallback
continues to be available. JSON import requests `validateDocument: true` from the
preview endpoint and uses its canonical document before appending nodes.

Migration is responsible for renaming affected dynamic bindings and required
slot fields as well as properties. Keep component field keys stable when
renaming their display labels. Instance field keys are persistent identifiers;
removing a key or changing its kind makes that old override fall back to master
values. Values are preserved in the saved instance for diagnosis and recovery.

Logging hooks `digibl_module_migration_error($type, $error)` and
`digibl_module_validation_error($type, $error)` are available to installed code.
Their messages are never included in public responses. Internal service files
remain outside the supported public API.

A standalone example plugin is in `examples/digiter-example-card`. Copy that
folder directly into a disposable site's `wp-content/plugins`, activate it, then
insert **Example card** from Extensions. Nothing in `examples` activates itself
as part of the Builder. The example demonstrates a heading-to-title migration,
a numeric bound, additional validation, its own stylesheet, and component opt-in.

## Generated layout CSS and component impact

`digibl_layout_css_enabled($enabled, $source_id)` controls generated layout rule
files. Public anonymous requests for published, non-password-protected content
can combine Digiter's tagged typography/grid/flex/design `<style>` blocks into
an immutable cached stylesheet. Ordinary inline declarations retain their
specificity. Editor previews, authenticated requests, draft/private content and
layouts with foreign style/link tags preserve their inline blocks. This
conservative fallback keeps foreign stylesheet order intact. Cache lifetime and
write-failure behavior match the packaged-rule CSS compiler.

`GET components/{id}/usage?after={post_id}` inspects direct references in saved
drafts and publications, with at most 100 candidate posts per response. Continue
with the returned `next` cursor until null; an empty batch does not necessarily
mean the scan is finished. `POST` to the same endpoint with `doc` compares a
proposed master against those instances without saving anything. It reports
removed or type-changed override keys. The route requires `manage_options`,
filters items by native edit permission and sends private/no-store headers.

This is a direct-reference inspection, not a recursively flattened report of
where a reusable template is embedded. Unsaved pages in other browser sessions
are not visible. `revision` identifies the published master; restart pagination
if that revision changes.
