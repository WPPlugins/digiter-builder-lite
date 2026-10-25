<?php
defined('ABSPATH') || exit;
// Render before wp_head so required scripts are queued in time. Generated
// style fragments use WordPress's asset API; never promote filtered HTML into head.
$digibl_content='';
while(have_posts()){the_post();ob_start();the_content();$digibl_content.=ob_get_clean();}
?><!doctype html>
<html <?php language_attributes(); ?>>
<head><meta charset="<?php bloginfo('charset'); ?>"><meta name="viewport" content="width=device-width, initial-scale=1"><?php wp_head(); ?></head>
<body <?php body_class('dbs-canvas'); ?>><?php wp_body_open(); ?>
<a class="dbs-skip" href="#dbs-main"><?php esc_html_e('Skip to content','digiter-builder-lite'); ?></a>
<main id="dbs-main"><?php
 // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Captured standard the_content output; preserve core and third-party blocks.
 echo $digibl_content; ?></main>
<?php wp_footer(); ?></body></html>
