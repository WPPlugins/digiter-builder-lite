<?php
defined('ABSPATH') || exit;
use Digiter\BuilderStudio\ThemeBuilder;
$digibl_areas=ThemeBuilder::$active;$digibl_context=is_singular()?get_queried_object_id():0;$digibl_block=wp_is_block_theme();
$digibl_header=isset($digibl_areas['header'])?'<header class="dbs-site-header">'.ThemeBuilder::render($digibl_areas['header'],$digibl_context,'header').'</header>':'';
$digibl_footer=isset($digibl_areas['footer'])?'<footer class="dbs-site-footer">'.ThemeBuilder::render($digibl_areas['footer'],$digibl_context,'footer').'</footer>':'';
if($digibl_block){
?><!doctype html><html <?php language_attributes(); ?>><head><meta charset="<?php bloginfo('charset'); ?>"><meta name="viewport" content="width=device-width,initial-scale=1"><?php wp_head(); ?></head><body <?php body_class('dbs-site'); ?>><?php wp_body_open(); ?><a class="dbs-skip" href="#dbs-site-main">Skip to content</a><div class="wp-site-blocks"><?php
    if($digibl_header){echo $digibl_header;}else{block_template_part('header');} // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Builder renderer validates and escapes module data; WordPress owns password-form markup.
}else{
    get_header();
}
?><div id="dbs-site-main"><?php
$digibl_main=array_diff_key($digibl_areas,['header'=>true,'footer'=>true]);
if($digibl_main){if(is_singular()&&post_password_required($digibl_context)){echo get_the_password_form($digibl_context);}else{echo ThemeBuilder::render((int)reset($digibl_main),$digibl_context);}} // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Builder renderer validates and escapes module data; WordPress owns password-form markup.
elseif(have_posts()){while(have_posts()){the_post();if(is_singular()){the_content();}else{?><article class="dbs-document"><h2><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h2><?php the_excerpt(); ?></article><?php }}if(!is_singular()){the_posts_pagination();}}
else{?><div class="dbs-document"><h1>Nothing found</h1><?php get_search_form(); ?></div><?php }
?></div><?php
if($digibl_block){if($digibl_footer){echo $digibl_footer;}else{block_template_part('footer');}?></div><?php wp_footer(); ?></body></html><?php // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Builder renderer validates and escapes module data; WordPress owns password-form markup.
}else{
    get_footer();
}
