<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

/** Optional authoring tools built into Digiter. They register no shop or external service. */
final class NativeKit {
    public function __construct() {
        add_action('admin_menu', [$this,'menu']);
        add_action('rest_api_init', [$this,'routes']);
        add_action('admin_enqueue_scripts', [$this,'assets']);
        add_action('add_meta_boxes', [$this,'boxes']);
    }
    private static function error(string $message, int $status = 400): \WP_Error { return new \WP_Error('digibl_native', $message, ['status'=>$status]); }
    private static function response($data) { if(is_wp_error($data)){return $data;} $r=new \WP_REST_Response($data); $r->header('Cache-Control','no-store, private'); return $r; }
    private static function target($r): int { return (int)($r->get_url_params()['id']??0); }
    public function menu(): void { add_submenu_page('digiter-builder',Language::text('Digiter Native Tools'),Language::text('Native Tools'),'manage_options','digibl-native-kit',[$this,'screen']); }
    public static function enqueue(): void {
        wp_enqueue_media();
        wp_enqueue_style('digibl-native',DIGIBL_URL.'assets/native-tools.css',[],DIGIBL_VERSION);
        wp_enqueue_script('digibl-native-values',DIGIBL_URL.'assets/native-values.js',['digibl-language'],DIGIBL_VERSION,true);
    }
    public function assets(): void {
        $screen=get_current_screen();
        if (!$screen) { return; }
        $type=get_post_type_object($screen->post_type);
        $allowed=$screen->id==='digiter-builder_page_dbs-native-kit' ? current_user_can('manage_options') : ($screen->base==='post' && $type && current_user_can($type->cap->edit_posts) && NativeFields::definitions($screen->post_type));
        if (!$allowed) { return; }
        Language::enqueue();
        self::enqueue();
        wp_enqueue_script('digibl-native-admin',DIGIBL_URL.'assets/native-admin.js',['digibl-native-values'],DIGIBL_VERSION,true);
        wp_add_inline_script('digibl-native-admin','window.DIGIBL_NATIVE_ADMIN='.wp_json_encode(['api'=>rest_url('digiter-builder/v1/native/'),'nonce'=>wp_create_nonce('wp_rest'),'locale'=>get_user_locale(),'canUpload'=>current_user_can('upload_files')],JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT).';','before');
    }
    public function boxes(): void {
        foreach (array_unique(array_merge([], ...array_column(NativeFields::definitions(),'postTypes'))) as $type) { add_meta_box('dbs-native-fields','Digiter fields',[$this,'box'],$type,'normal','default'); }
    }
    public function box($post): void { if($post->post_status==='auto-draft'){echo ('<p>' . esc_html(Language::text('Save this post before editing Digiter field values.')) . '</p>');return;} echo '<div class="dbs-native-values" data-native-post="'.(int)$post->ID.('"><p role="status">' . esc_html(Language::text('Loading fields…')) . '</p></div>'); }
    public function screen(): void {
        if (!current_user_can('manage_options')) { return; }
        echo ('<div class="wrap dbs-native-admin" id="dbs-native-admin"><h1>' . esc_html(Language::text('Digiter Native Tools')) . '</h1><p data-kit-status role="status" aria-live="polite"></p><nav class="nav-tab-wrapper" aria-label="' . esc_attr(Language::text('Native tools')) . '"><button type="button" class="nav-tab" data-kit-tab="fields">' . esc_html(Language::text('Fields')) . '</button><button type="button" class="nav-tab" data-kit-tab="forms">' . esc_html(Language::text('Forms & sections')) . '</button></nav><div data-kit-content>' . esc_html(Language::text('Loading…')) . '</div></div>');
    }
    public function routes(): void {
        $admin=static fn()=>current_user_can('manage_options');
        $edit=static function($r){$id=self::target($r);$post=get_post($id);$type=$post?get_post_type_object($post->post_type):null;return $type && $type->public && $post->post_type!=='attachment' && !wp_is_post_revision($id) && !in_array($post->post_status,['trash','auto-draft'],true) && current_user_can('edit_post',$id);};
        register_rest_route('digiter-builder/v1','/native/config',[
            ['methods'=>'GET','permission_callback'=>$admin,'callback'=>[$this,'config']],
            ['methods'=>'POST','permission_callback'=>$admin,'callback'=>[$this,'save_config']]
        ]);
        register_rest_route('digiter-builder/v1','/native/values/(?P<id>\d+)',[
            ['methods'=>'GET','permission_callback'=>$edit,'callback'=>fn($r)=>self::response(NativeFields::payload(self::target($r)))],
            ['methods'=>'POST','permission_callback'=>$edit,'callback'=>[$this,'save_values']]
        ]);
        register_rest_route('digiter-builder/v1','/native/catalog',['methods'=>'GET','permission_callback'=>static fn()=>current_user_can('edit_posts'),'callback'=>[$this,'catalog']]);
        register_rest_route('digiter-builder/v1','/native/create-form',['methods'=>'POST','permission_callback'=>$admin,'callback'=>[$this,'create_form']]);
    }
    /** Serialize schema and value writers so a schema edit cannot race a value save. */
    private static function locked(callable $callback) {
        $key='digibl_native_write_lock'; $value=time().':'.wp_generate_uuid4();
        if (!add_option($key,$value,'',false)) {
            $old=get_option($key);
            if (!is_string($old) || (int)$old>time()-120) { return self::error(Language::text('Fields are being saved. Retry in a moment.'),409); }
            global $wpdb;
            $removed=$wpdb->query($wpdb->prepare("DELETE FROM {$wpdb->options} WHERE option_name=%s AND option_value=%s",$key,$old)); wp_cache_delete($key,'options');
            if (!$removed || !add_option($key,$value,'',false)) { return self::error(Language::text('Fields are being saved. Retry in a moment.'),409); }
        }
        try { wp_cache_delete(NativeFields::OPTION,'options'); return $callback(); }
        finally { global $wpdb; $wpdb->query($wpdb->prepare("DELETE FROM {$wpdb->options} WHERE option_name=%s AND option_value=%s",$key,$value)); wp_cache_delete($key,'options'); }
    }
    public function config() {
        $schema=NativeFields::schema();
        return self::response(['revision'=>$schema['revision'],'fields'=>$schema['fields'],'postTypes'=>array_values(array_map(static fn($t)=>['key'=>$t->name,'label'=>$t->label],array_filter(get_post_types(['public'=>true],'objects'),static fn($t)=>$t->name!=='attachment')))]);
    }
    public function save_config($r) {
        if (strlen($r->get_body())>60000) { return self::error(Language::text('Field definitions are too large.'),413); }
        $fields=NativeFields::clean_definitions($r->get_param('fields')); if (is_wp_error($fields)) { return $fields; }
        return self::locked(function() use($r,$fields) {
            $current=NativeFields::schema();
            if ($r->get_param('revision')!==$current['revision']) { return self::error(Language::text('Field definitions changed in another window. Reload before saving.'),409); }
            $next=array_column($fields,null,'key');
            // Remember formats after removal; a reused key still refers to its retained data.
            $formats=$current['formats']??[];
            foreach ($current['fields'] as $old) { $formats[$old['key']]=['type'=>$old['type'],'columns'=>array_column($old['columns'],'type','key')]; }
            foreach ($formats as $key=>$old) {
                if (!isset($next[$key])) { continue; }
                $new=$next[$key];
                if ($old['type']!==$new['type']) { return self::error(Language::text('Create a new key to change the type of a saved field.')); }
                $columns=array_column($new['columns'],null,'key');
                foreach ($old['columns'] as $column=>$type) {
                    if (!isset($columns[$column]) || $columns[$column]['type']!==$type) { return self::error(Language::text('Keep saved column keys and types. Create a new field for a different structure.')); }
                }
            }
            foreach ($fields as $field) { $formats[$field['key']]=['type'=>$field['type'],'columns'=>array_column($field['columns'],'type','key')]; }
            $schema=['revision'=>wp_generate_uuid4(),'fields'=>$fields,'formats'=>$formats];
            if (!update_option(NativeFields::OPTION,$schema,false)) { return self::error(Language::text('Field definitions could not be saved.'),500); }
            do_action('digibl_native_schema_changed',$schema);
            return $this->config();
        });
    }
    public function save_values($r) {
        if (strlen($r->get_body())>256000) { return self::error(Language::text('Field values exceed 256 KB.'),413); }
        $id=self::target($r); $raw=$r->get_param('values');
        if (!is_array($raw)) { return self::error(Language::text('Send field values as an object.')); }
        return self::locked(function() use($r,$id,$raw) {
            wp_cache_delete($id,'post_meta'); $record=NativeFields::record($id); $fields=NativeFields::definitions((string)get_post_type($id));
            if (is_wp_error($record)) { return $record; }
            if ($r->get_param('revision')!==$record['revision'] || $r->get_param('schemaRevision')!==NativeFields::schema()['revision']) { return self::error(Language::text('Fields changed in another window. Reload before saving.'),409); }
            $keys=array_column($fields,'key');
            if (array_diff(array_keys($raw),$keys) || array_diff($keys,array_keys($raw))) { return self::error(Language::text('Send all configured fields; reload if definitions changed.')); }
            $values=$record['values'];
            foreach ($fields as $field) {
                $key=$field['key'];
                // A removed choice can be retained, but cannot be newly selected or forged.
                $unchanged=$field['type']==='select' && array_key_exists($key,$record['values']) && $raw[$key]===$record['values'][$key];
                $value=NativeFields::value($raw[$key],$field,$unchanged); if (is_wp_error($value)) { return $value; } $values[$key]=$value;
            }
            $next=['revision'=>wp_generate_uuid4(),'values'=>$values];
            if (!update_post_meta($id,NativeFields::META,wp_slash($next))) { return self::error(Language::text('Field values could not be saved.'),500); }
            clean_post_cache($id);
            do_action('digibl_native_values_changed',$id,$keys);
            do_action('digiter_builder_content_changed',$id,'digiter-builder-lite');
            return self::response(NativeFields::payload($id));
        });
    }
    public function catalog() {
        $templates=get_posts(['post_type'=>'digibl_template','post_status'=>'publish','numberposts'=>200,'orderby'=>'title','order'=>'ASC','meta_key'=>'_digibl_published']);
        return self::response(['fields'=>array_values(array_filter(NativeFields::definitions(),static fn($d)=>$d['public'])), 'templates'=>array_values(array_map(static fn($p)=>['id'=>$p->ID,'title'=>$p->post_title],array_filter($templates,static fn($p)=>$p->post_password==='')))]);
    }
    public static function create_document(array $document, string $type='digibl_template') {
        $document=Document::clean($document); if (is_wp_error($document)) { return $document; }
        $id=wp_insert_post(wp_slash(['post_type'=>$type,'post_status'=>'draft','post_title'=>$document['title'],'post_author'=>get_current_user_id()]),true); if (is_wp_error($id)) { return $id; }
        if (!add_post_meta($id,'_digibl_draft',wp_slash(wp_json_encode(['revision'=>wp_generate_uuid4(),'doc'=>$document])),true)) { wp_delete_post($id,true); return self::error(Language::text('The template could not be saved.'),500); }
        update_post_meta($id,'_digibl_saved_at',gmdate('Y-m-d H:i:s')); update_post_meta($id,'_digibl_template_kind','section'); return $id;
    }
    public function create_form($r) {
        $kind=$r->get_param('kind'); $name=$r->get_param('name');
        if (!in_array($kind,['contact','quote','application'],true) || !is_string($name) || !trim($name) || strlen($name)>300) { return self::error(Language::text('Choose a form layout and enter its name.')); }
        $fields=[['label'=>'Name','type'=>'text','required'=>'yes'],['label'=>'Email','type'=>'email','required'=>'yes']];
        if ($kind==='quote') { $fields[]=['label'=>'Customer type','type'=>'select','required'=>'yes','options'=>"Private\nCompany"]; $fields[]=['label'=>'Company','type'=>'text','required'=>'yes','conditionField'=>3,'conditionOperator'=>'equals','conditionValue'=>'Company']; $fields[]=['label'=>'Request','type'=>'textarea','required'=>'yes','step'=>2]; }
        elseif ($kind==='application') { $fields[]=['label'=>'Message','type'=>'textarea','required'=>'yes','step'=>2]; $fields[]=['label'=>'Attachment (PDF, JPEG or PNG)','type'=>'file','required'=>'yes','step'=>2]; }
        else { $fields[]=['label'=>'Message','type'=>'textarea','required'=>'yes']; }
        $d=Document::blank(); $d['title']=Document::text($name,100); $d['nodes']=[['id'=>'nativeform','type'=>'form','props'=>['title'=>$d['title'],'fields'=>$fields,'consent'=>'I agree to the processing of this request.'],'children'=>[]]];
        $id=self::create_document($d); return is_wp_error($id) ? $id : self::response(['id'=>$id,'editUrl'=>(new PluginLinks())->url($id)]);
    }
}
