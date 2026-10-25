<?php
namespace Digiter\BuilderStudio;
if (!defined('ABSPATH')) { exit; }
/** Only bundled SVG paths are rendered. User SVG markup is never accepted. */
final class Icons {
    private static ?array $icons = null;
    public static function catalog(): array {
        if (self::$icons === null) {
            $data = json_decode((string)file_get_contents(__DIR__.'/../data/icons.json'), true);
            self::$icons = is_array($data['icons'] ?? null) ? $data['icons'] : [];
        }
        return self::$icons;
    }
    public static function valid($value): bool {
        return is_string($value) && isset(self::catalog()[$value]);
    }
    public static function clean($value, string $fallback = 'none', bool $allowText = false): string {
        if (!is_scalar($value)) { return $fallback; }
        $value = (string)$value;
        if (self::valid($value)) { return $value; }
        if (str_starts_with($value, 'fa-')) { return $fallback; }
        if (in_array($value, ['none','arrow','chevron','plus','download','play','cart','star','heart'], true)) { return $value; }
        return $allowText ? Document::text($value, 120) : $fallback;
    }
    public static function svg(string $value, string $class = 'dbs-library-icon'): string {
        $icon = self::catalog()[$value] ?? null;
        if (!$icon) { return ''; }
        $out = '<svg class="'.esc_attr($class).' dbs-fa-icon" viewBox="'.esc_attr($icon['viewBox']).'" aria-hidden="true" focusable="false" fill="currentColor" stroke="none">';
        foreach ($icon['paths'] as $path) { $out .= '<path d="'.esc_attr($path).'"></path>'; }
        return $out.'</svg>';
    }
    public static function symbol(string $value): string {
        return self::valid($value) ? self::svg($value) : esc_html($value);
    }
}
