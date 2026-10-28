<?php
/** Optional Full version purchase instructions. @package DIGIBL_Full_Version */
defined( 'ABSPATH' ) || exit;
final class DIGIBL_Full_Version {
    public static function boot() {
        add_action( 'admin_menu', array( __CLASS__, 'menu' ), 30 );
        add_filter( 'plugin_action_links_digiter-builder-lite/digiter-builder-lite.php', array( __CLASS__, 'links' ) );
    }
    public static function menu() {
        add_submenu_page( 'digiter-builder', __( 'Full version', 'digiter-builder-lite' ), __( 'Full version', 'digiter-builder-lite' ), 'manage_options', 'digiter-builder-lite-full-version', array( __CLASS__, 'page' ) );
    }
    public static function links( $links ) {
        if ( current_user_can( 'manage_options' ) ) {
            $links[] = '<a href="https://digiter.org/shop/?product=digiter-builder-studio" target="_blank" rel="noopener noreferrer">' . esc_html__( 'Buy Full version', 'digiter-builder-lite' ) . '</a>';
            $links[] = '<a href="' . esc_url( admin_url( 'admin.php?page=digiter-builder-lite-full-version' ) ) . '">' . esc_html__( 'Full version instructions', 'digiter-builder-lite' ) . '</a>';
        }
        return $links;
    }
    public static function panel() {
        if ( ! current_user_can( 'manage_options' ) ) { return; }
        echo '<p><a class="button" href="https://digiter.org/shop/?product=digiter-builder-studio" target="_blank" rel="noopener noreferrer">' . esc_html__( 'Buy Full version', 'digiter-builder-lite' ) . '</a> <a href="' . esc_url( admin_url( 'admin.php?page=digiter-builder-lite-full-version' ) ) . '">' . esc_html__( 'Purchase and installation instructions', 'digiter-builder-lite' ) . '</a></p>';
    }
    public static function page() {
        if ( ! current_user_can( 'manage_options' ) ) { return; }
        ?>
        <div class="wrap"><h1><?php esc_html_e( 'Digiter Builder — Full version', 'digiter-builder-lite' ); ?></h1>
        <p><?php esc_html_e( 'All features included in Lite remain free. The Full version is a separate optional product purchased from Digiter.', 'digiter-builder-lite' ); ?></p>
        <p><a class="button button-primary" href="https://digiter.org/shop/?product=digiter-builder-studio" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Buy Full version', 'digiter-builder-lite' ); ?></a></p>
        <ol><li><?php esc_html_e( 'Open the Digiter shop and choose Digiter Builder. Select a license and review the current price, renewal terms and included features. Recurring plans require a verified Digiter Account.', 'digiter-builder-lite' ); ?></li>
        <li><?php esc_html_e( 'Complete checkout on digiter.org. Download the Full ZIP and license from your order or Digiter Customer Account.', 'digiter-builder-lite' ); ?></li>
        <li><?php esc_html_e( 'Back up your site and test the Full version on staging. Deactivate Lite, open Plugins → Add New → Upload Plugin, select the Full ZIP, then install and activate it.', 'digiter-builder-lite' ); ?></li>
        <li><?php esc_html_e( 'Open the Full plugin’s License screen, enter your license and follow its documentation. The Lite plugin does not download or install the Full version automatically.', 'digiter-builder-lite' ); ?></li></ol>
        <p><?php esc_html_e( 'Lite and Full use separate storage identifiers. There is no automatic conversion of Lite layouts into the Full edition. Keep your backup and verify existing content on staging before switching.', 'digiter-builder-lite' ); ?></p>
        <p><a href="https://digiter.org/digiter-shop-documentation/digiter-builder/" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Full version documentation', 'digiter-builder-lite' ); ?></a></p>
        <p><?php esc_html_e( 'Opening the shop is optional. No checkout, tracking, license checks or remote software installation are added to Lite.', 'digiter-builder-lite' ); ?></p></div>
        <?php
    }
}
DIGIBL_Full_Version::boot();
