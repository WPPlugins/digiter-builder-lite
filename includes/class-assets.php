<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

/** Runtime selection follows the rendered markup, including nested components. */
final class Assets {
    /** Render a self-contained stylesheet through WordPress's asset API.
     * A fresh registry preserves CSS in REST previews, saved fallback HTML and
     * repeated component renders without consuming another theme's queue.
     */
    public static function inline_style(string $css, string $key): string {
        if ($css === '') { return ''; }
        // Values are generated from Document's allowlists. Block HTML breakout
        // even when a trusted extension supplies a value containing a tag.
        $css = str_replace('<', '\\3C ', $css);
        return self::style_fragment($key, '', $css);
    }
    public static function stylesheet(string $url, string $key): string {
        $url = esc_url_raw($url, ['http', 'https']);
        return $url === '' ? '' : self::style_fragment($key, $url, '');
    }
    private static function style_fragment(string $key, string $url, string $css): string {
        // Use an independent WordPress registry without replacing the site's global queue.
        $styles = new \WP_Styles();
        $handle = 'digibl-' . sanitize_key($key) . '-' . substr(hash('sha256', $url . $css), 0, 12);
        $styles->add($handle, $url !== '' ? $url : false, [], DIGIBL_VERSION);
        $styles->enqueue($handle);
        if ($css !== '') { $styles->add_inline_style($handle, $css); }
        ob_start();
        try {
            $styles->do_items([$handle]);
            return (string) ob_get_contents();
        } finally {
            ob_end_clean();
        }
    }

    private const SCRIPTS = [
        'digibl-advanced'=>'advanced-frontend.js',
        'digibl-interactions'=>'interactions.js',
        'digibl-audio'=>'audio.js',
        'digibl-animation'=>'animation.js',
    ];

    public static function styles(bool $full=false): void {
        if(!$full && apply_filters('digibl_page_css_enabled',true)){return;}
        wp_enqueue_style('digibl-front', DIGIBL_URL.'assets/frontend.css', [], DIGIBL_VERSION);
    }

    /** Pure decision function: no rendering, database access or global cache. */
    public static function required(string $html): array {
        // AJAX query results can contain features absent from their first page.
        if (preg_match('/\sdata-dbs-query(?:\s|=|>)/', $html)) {
            return array_merge(array_keys(self::SCRIPTS), ['digibl-front']);
        }
        $handles=[];
        if (preg_match('/\sdata-dbs-(?:carousel|compare-range|copy|counter|dismiss|filter|form|load-map|lottie|mega|menu|mini-cart|modal|reading|reveal|table|words)(?:\s|=|>)/', $html)) {
            $handles[]='digibl-advanced';
        }
        if (preg_match('/\sdata-dbs-(?:quiz|poll)(?:\s|=|>)/', $html)) {$handles[]='digibl-interactions';}
        if (preg_match('/\sdata-dbs-(?:audio|audio-default|animation-audio)(?:\s|=|>)/', $html)) {$handles[]='digibl-audio';}
        if (preg_match('/\sdata-dbs-animation(?:\s|=|>)/', $html)) {
            // The animation runtime can play an explicitly configured sound.
            $handles[]='digibl-audio';$handles[]='digibl-animation';
        }
        if ($handles || preg_match('/\sdata-dbs-(?:tabs|countdown|lightbox)(?:\s|=|>)/', $html)) {$handles[]='digibl-front';}
        return array_values(array_unique($handles));
    }

    public static function enqueue_html(string $html): void {self::enqueue(self::required($html));}
    public static function full(): void {self::enqueue(array_merge(array_keys(self::SCRIPTS), ['digibl-front']));}

    private static function enqueue(array $handles): void {
        if (!$handles) {return;}
        foreach (self::SCRIPTS as $handle=>$file) {
            wp_register_script($handle, DIGIBL_URL.'assets/'.$file, $handle==='digibl-animation'?['digibl-audio']:[], DIGIBL_VERSION, true);
        }
        wp_register_script('digibl-front', DIGIBL_URL.'assets/frontend.js', [], DIGIBL_VERSION, true);
        // Several documents (header, page, footer, components) share one footer.
        // Merge requirements rather than letting the last rendered region win.
        $scripts=wp_scripts();
        $front=$scripts->registered['digibl-front'];
        $front->deps=array_values(array_unique(array_merge($front->deps, array_values(array_diff($handles,['digibl-front'])))));
        foreach ($handles as $handle) {wp_enqueue_script($handle);}
    }
}
