<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

/** Free edition dashboard. Updates are managed exclusively by WordPress.org. */
final class Commercial {
    public static function boot(): void {
        add_action('admin_menu', [self::class, 'menu'], 20);
    }
    public static function menu(): void {
        add_submenu_page('digiter-builder', __('Help', 'digiter-builder-lite'), __('Help', 'digiter-builder-lite'), PostTypes::menu_capability(), 'digibl-help', [self::class, 'help']);
    }
    public static function dashboard(): void {
        \DIGIBL_Full_Version::panel();
        if (!PostTypes::can_edit()) { wp_die(esc_html__('Access denied.', 'digiter-builder-lite')); }
        echo '<div class="wrap"><h1>' . esc_html__('Digiter Builder Lite', 'digiter-builder-lite') . '</h1><p>' . esc_html__('Create responsive pages, save drafts and publish when ready. All included tools work without a license or subscription.', 'digiter-builder-lite') . '</p><p><a class="button button-primary" href="' . esc_url(admin_url('admin.php?page=digiter-builder&editor=1')) . '">' . esc_html__('Open editor', 'digiter-builder-lite') . '</a> <a class="button" href="' . esc_url(admin_url('admin.php?page=digibl-help')) . '">' . esc_html__('Help', 'digiter-builder-lite') . '</a></p></div>';
    }
    public static function help(): void {
        if (!PostTypes::can_edit()) { wp_die(esc_html__('Access denied.', 'digiter-builder-lite')); }
        echo '<div class="wrap"><h1>' . esc_html__('Digiter Builder Lite — Help', 'digiter-builder-lite') . '</h1><p>' . esc_html__('Start with a blank page or a bundled template. Add sections, text, images and buttons. Preview desktop and mobile layouts, save your draft, then publish explicitly.', 'digiter-builder-lite') . '</p><p><a href="' . esc_url(DIGIBL_URL . 'docs/USER-GUIDE.html') . '" target="_blank" rel="noopener">' . esc_html__('Read the included guide', 'digiter-builder-lite') . '</a></p><p><a href="https://digiter.org/" target="_blank" rel="noopener">Digiter.org</a></p></div>';
    }
}
