<?php
defined('ABSPATH') || exit;
/** Stable entry point; call on the digibl_register_modules action. */
function digibl_register_module(string $name,array $definition) {
    return \Digiter\BuilderStudio\Modules::register($name,$definition);
}
function digibl_builder_api_version(): int {return \Digiter\BuilderStudio\Modules::API_VERSION;}
/** Opt-in classic-theme integration: return a configured region or an empty string. */
function digibl_render_theme_region(string $area): string {
    return in_array($area,['header','footer'],true)?\Digiter\BuilderStudio\ThemeSupport::region($area):'';
}
