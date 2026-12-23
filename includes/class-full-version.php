<?php
/** Optional edition comparison and installation instructions. @package DIGIBL_Full_Version */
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
            $links[] = '<a href="' . esc_url( admin_url( 'admin.php?page=digiter-builder-lite-full-version' ) ) . '">' . esc_html__( 'Compare Lite and Full', 'digiter-builder-lite' ) . '</a>';
        }
        return $links;
    }
    public static function panel() {
        if ( ! current_user_can( 'manage_options' ) ) { return; }
        echo '<p><a class="button" href="https://digiter.org/shop/?product=digiter-builder-studio" target="_blank" rel="noopener noreferrer">' . esc_html__( 'Buy Full version', 'digiter-builder-lite' ) . '</a> <a href="' . esc_url( admin_url( 'admin.php?page=digiter-builder-lite-full-version' ) ) . '">' . esc_html__( 'Compare Lite and Full', 'digiter-builder-lite' ) . '</a></p>';
    }
    public static function page() {
        if ( ! current_user_can( 'manage_options' ) ) { return; }
        ?>
        <div class="wrap">
            <h1><?php esc_html_e( 'Digiter Builder — Lite and Full', 'digiter-builder-lite' ); ?></h1>
            <p><?php esc_html_e( 'Lite is free without a license or time limit. Full is a separate, optional plugin.', 'digiter-builder-lite' ); ?></p>
            <table class="widefat striped">
                <thead><tr>
                    <th scope="col"><strong><?php esc_html_e( 'Lite for responsive pages', 'digiter-builder-lite' ); ?></strong></th>
                    <th scope="col"><strong><?php esc_html_e( 'Full for dynamic content', 'digiter-builder-lite' ); ?></strong></th>
                </tr></thead>
                <tbody>
                    <tr>
                        <td><?php esc_html_e( 'Build with 36 modules and four templates. Preview desktop, tablet and mobile layouts.', 'digiter-builder-lite' ); ?></td>
                        <td><?php esc_html_e( 'Choose from 110 module definitions, including forms and commerce tools. Store modules require a configured WooCommerce installation.', 'digiter-builder-lite' ); ?></td>
                    </tr>
                    <tr>
                        <td><?php esc_html_e( 'Reuse components and shared styles, save versions and import or export compatible design packages.', 'digiter-builder-lite' ); ?></td>
                        <td><?php esc_html_e( 'Design one card in the Loop Builder to display a grid of posts. Each card can show a different title, image and other public fields.', 'digiter-builder-lite' ); ?></td>
                    </tr>
                    <tr>
                        <td><?php esc_html_e( 'Save drafts and choose when to publish. Lite has no AI generator. Updates come from WordPress.org.', 'digiter-builder-lite' ); ?></td>
                        <td><?php esc_html_e( 'Draft pages with optional AI using your own OpenAI API key. Provider charges are separate. An active license covers editing and signed updates.', 'digiter-builder-lite' ); ?></td>
                    </tr>
                </tbody>
            </table>
            <h2><?php esc_html_e( 'Before switching editions', 'digiter-builder-lite' ); ?></h2>
            <p><?php esc_html_e( 'Run only one edition at a time. Lite and Full use separate storage. Full does not convert Lite layouts automatically, and Lite cannot edit layouts with unsupported modules. Check existing pages on staging before switching.', 'digiter-builder-lite' ); ?></p>
            <h2><?php esc_html_e( 'Getting the Full version', 'digiter-builder-lite' ); ?></h2>
            <p>
                <a class="button" href="https://digiter.org/demo/" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Full demo simulation', 'digiter-builder-lite' ); ?></a>
                <a class="button" href="https://digiter.org/digiter-shop-documentation/digiter-builder-studio/" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Full documentation', 'digiter-builder-lite' ); ?></a>
                <a class="button" href="https://digiter.org/shop/?product=digiter-builder-studio" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Digiter Shop', 'digiter-builder-lite' ); ?></a>
            </p>
            <ol>
                <li><?php esc_html_e( 'Review the price and renewal terms in Digiter Shop. Recurring plans require a verified Digiter Account. After checkout, download the Full ZIP and license from your order or Customer Account.', 'digiter-builder-lite' ); ?></li>
                <li><?php esc_html_e( 'Back up your site. On staging, deactivate Lite and install the Full ZIP through Plugins → Add New → Upload Plugin. Activate Full and enter your key under Digiter Builder → License.', 'digiter-builder-lite' ); ?></li>
            </ol>
            <p class="description"><?php esc_html_e( 'Opening these links is optional. Lite does not add tracking, process purchases or install Full.', 'digiter-builder-lite' ); ?></p>
        </div>
        <?php
    }
}
DIGIBL_Full_Version::boot();
