<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

/** Local uploads and temporary paths have already been bounded by their callers. */
final class LocalFiles {
    public static function get(): \WP_Filesystem_Direct {
        require_once ABSPATH . 'wp-admin/includes/class-wp-filesystem-base.php';
        require_once ABSPATH . 'wp-admin/includes/class-wp-filesystem-direct.php';
        return new \WP_Filesystem_Direct(null);
    }
}
