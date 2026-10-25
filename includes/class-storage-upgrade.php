<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

/** One-time, per-site upgrade from the pre-directory Lite storage names.
 * Legacy names below are migration sources only, never registered public APIs.
 * Document values and CSS are deliberately not rewritten.
 */
final class StorageUpgrade {
    public static function run(): bool {
        if (get_option('digibl_storage_version') === '1') { return true; }
        global $wpdb;
        $options = ['interface_language','font_catalog','form_settings','form_issue',
            'global_styles','native_field_schema','site_templates','site_templates_previous',
            'query_index_version','diagnostics_settings','diagnostics_events'];
        foreach ($options as $suffix) {
            $old = get_option('dbs_' . $suffix, null);
            $new = 'digibl_' . $suffix;
            if ($old !== null && get_option($new, null) === null
                && !add_option($new, $old, '', false) && get_option($new, null) === null) { return false; }
        }
        // Each rename is atomic and retryable. Existing new-version options win.
        $post_keys = ['adoption_session','adoption_source_revision','creation_session','draft',
            'entry_data','entry_delivery','entry_email','history','native_values','notes',
            'pending_view_area','published','published_at','published_by','published_revision',
            'saved_at','saved_by','template_kind'];
        foreach ($post_keys as $suffix) {
            if (!self::meta($wpdb->postmeta, '_dbs_' . $suffix, '_digibl_' . $suffix)) { return false; }
        }
        $query_keys = $wpdb->get_col($wpdb->prepare('SELECT DISTINCT meta_key FROM %i WHERE SUBSTRING(meta_key, 1, 11) = %s', $wpdb->postmeta, '_dbs_query_'));
        if ($wpdb->last_error) { return false; }
        foreach ($query_keys as $key) {
            if (!self::meta($wpdb->postmeta, $key, '_digibl_' . substr($key, 5))) { return false; }
        }
        foreach (['_dbs_templates', '_dbs_interface_language', '_dbs_style_preset_' . get_current_blog_id()] as $key) {
            if (!self::meta($wpdb->usermeta, $key, '_digibl_' . substr($key, 5))) { return false; }
        }
        foreach (['template','entry'] as $type) {
            $ids = $wpdb->get_col($wpdb->prepare('SELECT ID FROM %i WHERE post_type = %s', $wpdb->posts, 'dbs_' . $type));
            if (false === $wpdb->update($wpdb->posts, ['post_type'=>'digibl_' . $type], ['post_type'=>'dbs_' . $type])) { return false; }
            foreach ($ids as $id) { clean_post_cache((int) $id); }
        }
        // Keep poll totals and replay/rate protection together; never reset them on upgrade.
        $tables = $wpdb->get_col('SHOW TABLES');
        if ($wpdb->last_error) { return false; }
        if (array_intersect($tables, [$wpdb->prefix . 'dbs_interaction_counts', $wpdb->prefix . 'dbs_interaction_claims', $wpdb->prefix . 'dbs_interaction_limits'])) {
            require_once __DIR__ . '/class-interactions.php';
            Interactions::install();
        }
        foreach (['counts','claims','limits'] as $suffix) {
            $old = $wpdb->prefix . 'dbs_interaction_' . $suffix;
            $new = $wpdb->prefix . 'digibl_interaction_' . $suffix;
            if (in_array($old, $tables, true)) {
                // Preserve the legacy table; primary keys make retries safe without replacing new records.
                if (false === $wpdb->query($wpdb->prepare('INSERT IGNORE INTO %i SELECT * FROM %i', $new, $old))) { return false; }
            }
        }
        foreach (['diagnostics_tick','css_cleanup','query_index','form_cleanup','interactions_cleanup'] as $hook) {
            if (is_wp_error(wp_clear_scheduled_hook('dbs_' . $hook, [], true))) { return false; }
        }
        // New hooks are scheduled by their normal components after this succeeds.
        return update_option('digibl_storage_version', '1', false) || get_option('digibl_storage_version') === '1';
    }
    private static function meta(string $table, string $old, string $new): bool {
        global $wpdb;
        $user = $table === $wpdb->usermeta;
        $column = $user ? 'user_id' : 'post_id';
        $ids = $wpdb->get_col($wpdb->prepare('SELECT DISTINCT %i FROM %i WHERE meta_key = %s', $column, $table, $old));
        if ($wpdb->last_error) { return false; }
        foreach ($ids as $id) {
            // Do not overwrite or duplicate data if the destination was independently populated.
            if (metadata_exists($user ? 'user' : 'post', (int) $id, $new)) { return false; }
        }
        // Only a known Builder key is renamed; serialized and JSON values stay byte-for-byte intact.
        if (false === $wpdb->update($table, ['meta_key'=>$new], ['meta_key'=>$old])) { return false; }
        foreach ($ids as $id) { wp_cache_delete((int) $id, $user ? 'user_meta' : 'post_meta'); }
        return true;
    }
}
