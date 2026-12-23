<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

final class FormEntries {
    public function __construct(){
        add_action('admin_enqueue_scripts',static function(){if(sanitize_key(wp_unslash($_GET['page']??''))==='digibl-form-entries')wp_enqueue_style('digibl-form-entries',DIGIBL_URL.'assets/form-entries.css',[],DIGIBL_VERSION);});
        add_action('init',[$this,'register']);add_action('admin_menu',[$this,'menu']);
        add_action('admin_post_digibl_form_settings',[$this,'save']);add_action('admin_post_digibl_form_export',[$this,'export']);add_action('admin_post_digibl_form_delete',[$this,'delete']);
        add_action('digibl_form_cleanup',[$this,'cleanup']);
        add_filter('wp_privacy_personal_data_exporters',[$this,'exporters']);add_filter('wp_privacy_personal_data_erasers',[$this,'erasers']);
    }
    public function register(): void {if(!wp_next_scheduled('digibl_form_cleanup'))wp_schedule_event(time()+3600,'hourly','digibl_form_cleanup');register_post_type('digibl_entry',['public'=>false,'show_ui'=>false,'show_in_rest'=>false,'exclude_from_search'=>true,'supports'=>[],'capabilities'=>array_fill_keys(['edit_post','read_post','delete_post','edit_posts','edit_others_posts','publish_posts','read_private_posts','delete_posts'],'manage_options'),'map_meta_cap'=>false]);}
    public static function settings(): array {return wp_parse_args(get_option('digibl_form_settings',[]),['store'=>false,'retention'=>30,'recipient'=>'','delete_on_uninstall'=>false]);}
    public function menu(): void {add_submenu_page('digiter-builder',Language::text('Form entries'),Language::text('Form entries'),'manage_options','digibl-form-entries',[$this,'screen']);}
    private function authorize(string $action): void {if(!current_user_can('manage_options')){wp_die(esc_html(Language::text('Access denied.')),'',['response'=>403]);}check_admin_referer($action);}
    public static function update_settings(array $input) {
        $raw=$input['recipient']??'';
        if(!is_string($raw)||($raw!==''&&!is_email(trim($raw))))return new \WP_Error('invalid_email',Language::text('Enter a valid recipient email.'));
        $days=$input['retention']??30;
        if(!is_scalar($days)||!is_numeric($days))return new \WP_Error('invalid_retention',Language::text('Enter a retention period from 7 to 365 days.'));
        $next=['store'=>!empty($input['store']),'retention'=>(int)Document::number($days,7,365),'recipient'=>sanitize_email(trim($raw)),'delete_on_uninstall'=>!empty($input['delete_on_uninstall'])];
        if(!update_option('digibl_form_settings',$next,false)&&self::settings()!==$next)return new \WP_Error('storage',Language::text('Form settings could not be saved.'));
        return true;
    }
    public function save(): void {
        $this->authorize('digibl_form_settings');$result=self::update_settings(wp_unslash($_POST));
        if(is_wp_error($result))wp_die(esc_html($result->get_error_message()));
        wp_safe_redirect(admin_url('admin.php?page=digibl-form-entries&saved=1'));exit;
    }
    /** Persist a complete private entry before attempting delivery. No visitor data in diagnostics. */
    public static function prepare(array $definition,array $values,string $email,bool $consent) {
        if(!self::settings()['store'])return 0;
        $id=0;
        try {
            $id=wp_insert_post(['post_type'=>'digibl_entry','post_status'=>'private','post_title'=>'Form '.$definition['node'],'post_author'=>0],true);
            if(is_wp_error($id)||!$id)throw new \RuntimeException('entry_insert');
            $data=['page'=>$definition['host']??$definition['post'],'form'=>$definition['node'],'title'=>$definition['props']['title'],'fields'=>$values,'consent'=>$consent,'date'=>gmdate('c')];
            $json=wp_json_encode($data);
            if(!is_string($json))throw new \RuntimeException('entry_encode');
            foreach(['_digibl_entry_data'=>$json,'_digibl_entry_email'=>$email,'_digibl_entry_delivery'=>'unconfirmed'] as $key=>$value){
                update_post_meta($id,$key,wp_slash($value));
                if(!metadata_exists('post',$id,$key)||get_post_meta($id,$key,true)!==$value)throw new \RuntimeException('entry_meta');
            }
            if(!wp_next_scheduled('digibl_form_cleanup'))wp_schedule_event(time()+3600,'hourly','digibl_form_cleanup');
            return (int)$id;
        } catch(\Throwable $error) {
            if(is_int($id)&&$id>0)wp_delete_post($id,true);
            self::issue('storage');
            return new \WP_Error('digibl_form_storage',Language::text('Your message could not be saved. Nothing was sent. Please try again later.'),['status'=>503]);
        }
    }
    public static function delivery(int $id,string $status): void {
        if(!$id||!in_array($status,['submitted','failed','unconfirmed'],true))return;
        try {
            update_post_meta($id,'_digibl_entry_delivery',$status);
            if(get_post_meta($id,'_digibl_entry_delivery',true)!==$status)self::issue('status');
        } catch(\Throwable $error) {self::issue('status');}
    }
    public static function issue(string $code): void {
        // Existing protocol category keeps the separately installed receiver compatible.
        try {
            update_option('digibl_form_issue',['code'=>$code,'time'=>time()],false);
            Diagnostics::record(['kind'=>'rest','code'=>'rest_server_error','component'=>'plugins/digiter-builder-lite/form-entries','context'=>'rest','status'=>500]);
        } catch(\Throwable $error) { /* The database may itself be unavailable. */ }
    }
    public static function delivery_label(int $id): string {
        return Language::text(match(get_post_meta($id,'_digibl_entry_delivery',true)){
            'submitted'=>'Submitted to mail transport',
            'failed'=>'Mail transport rejected the message',
            'unconfirmed'=>'Delivery unconfirmed — check before resending',
            default=>'Legacy entry — delivery status not recorded',
        });
    }
    public function screen(): void {
        if(!current_user_can('manage_options')){return;}$settings=self::settings();if(get_option('digibl_form_issue'))echo '<div class="notice notice-warning"><p>'.esc_html(Language::text('A form storage or delivery-status error was recorded. Review entries and server logs before resending any message.')).'</p></div>';if(isset($_GET['saved'])){echo '<div class="notice notice-success"><p>'.esc_html(Language::text('Form settings saved.')).'</p></div>';}echo ('<div class="wrap dbs-form-entries"><h1>' . esc_html(Language::text('Digiter Form Entries')) . '</h1><p>' . esc_html(Language::text('Contact forms always use server-side validation. You can optionally retain submissions before sending email. No messages are stored until retention is enabled.')) . '</p><form method="post" action="').esc_url(admin_url('admin-post.php')).'"><input type="hidden" name="action" value="digibl_form_settings">';wp_nonce_field('digibl_form_settings');
        echo ('<p><label>' . esc_html(Language::text('Recipient email')) . ' <input name="recipient" type="email" value="').esc_attr($settings['recipient']).'" placeholder="'.esc_attr(get_option('admin_email')).'"></label></p><p><label><input type="checkbox" name="store" value="1" '.checked($settings['store'],true,false).('> ' . esc_html(Language::text('Retain form submissions')) . '</label> <label>' . esc_html(Language::text('for')) . ' <input type="number" name="retention" min="7" max="365" value="').(int)$settings['retention'].('"> ' . esc_html(Language::text('days')) . '</label></p>');echo '<p><label><input type="checkbox" name="delete_on_uninstall" value="1" '.checked($settings['delete_on_uninstall'],true,false).'> '.esc_html(Language::text('Delete form entries, form settings and poll/quiz results when deleting the plugin')).'</label></p><p class="description">'.esc_html(Language::text('By default these records are preserved. Retention cleanup stops while the plugin is inactive or removed. Page layouts and templates are always preserved. Diagnostics and support keys are removed on uninstall.')).'</p>';submit_button(Language::text('Save form settings'));echo '</form>';
        $entry=absint($_GET['entry']??0);if($entry&&get_post_type($entry)==='digibl_entry'){$data=json_decode(get_post_meta($entry,'_digibl_entry_data',true),true);echo ('<h2>' . esc_html(Language::text('Entry #'))).(int)$entry.'</h2><pre style="white-space:pre-wrap;background:#fff;padding:20px">'.esc_html(wp_json_encode($data,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE)).'</pre>';}
        $paged=max(1,absint($_GET['paged']??1));$q=new \WP_Query(['post_type'=>'digibl_entry','post_status'=>'private','posts_per_page'=>20,'paged'=>$paged,'orderby'=>'date','order'=>'DESC']);
        echo '<p><a class="button" href="'.esc_url(wp_nonce_url(admin_url('admin-post.php?action=digibl_form_export'),'digibl_form_export')).('">' . esc_html(Language::text('Export CSV (up to 5,000 entries)')) . '</a></p><table class="widefat striped"><thead><tr><th>' . esc_html(Language::text('Date')) . '</th><th>' . esc_html(Language::text('Form')) . '</th><th>' . esc_html(Language::text('Page')) . '</th><th>' . esc_html(Language::text('Delivery')) . '</th><th>' . esc_html(Language::text('Actions')) . '</th></tr></thead><tbody>');
        foreach($q->posts as $post){$data=json_decode(get_post_meta($post->ID,'_digibl_entry_data',true),true)?:[];echo '<tr><td>'.esc_html($post->post_date_gmt).(' ' . esc_html(Language::text('UTC')) . '</td><td>').esc_html($data['title']??'').'</td><td>#'.(int)($data['page']??0).'</td><td>'.esc_html(self::delivery_label($post->ID)).'</td><td><a href="'.esc_url(admin_url('admin.php?page=digibl-form-entries&entry='.$post->ID)).('">' . esc_html(Language::text('View')) . '</a> <form style="display:inline" method="post" action="').esc_url(admin_url('admin-post.php')).'"><input type="hidden" name="action" value="digibl_form_delete"><input type="hidden" name="entry" value="'.(int)$post->ID.'">'.wp_nonce_field('digibl_form_delete_'.$post->ID,'_wpnonce',true,false).('<button class="button-link-delete" type="submit">' . esc_html(Language::text('Delete permanently')) . '</button></form></td></tr>');} // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- WordPress wp_nonce_field returns its own escaped input markup.
        echo '</tbody></table>';echo wp_kses_post(paginate_links(['base'=>add_query_arg('paged','%#%'),'format'=>'','total'=>$q->max_num_pages,'current'=>$paged]));echo '</div>';
    }
    public function delete(): void {$id=absint($_POST['entry']??0);$this->authorize('digibl_form_delete_'.$id);if(get_post_type($id)==='digibl_entry'){wp_delete_post($id,true);}wp_safe_redirect(admin_url('admin.php?page=digibl-form-entries'));exit;}
    public static function csv_cell($value): string {$s=(string)$value;return preg_match('/^(?:[\s\x{FEFF}]*[=+@\-]|[\t\r\n])/u',$s)?"'".$s:$s;}
    public function export(): void {
        $this->authorize('digibl_form_export');nocache_headers();header('Content-Type: text/csv; charset=UTF-8');header('Content-Disposition: attachment; filename="digiter-form-entries-'.gmdate('Y-m-d').'.csv"');$out=fopen('php://output','w');fputcsv($out,['ID','Date UTC','Page ID','Form','Email','Fields','Delivery'],',','"','');
        for($page=1;$page<=50;$page++){$entries=get_posts(['post_type'=>'digibl_entry','post_status'=>'private','numberposts'=>100,'paged'=>$page,'orderby'=>'ID','order'=>'DESC']);if(!$entries){break;}foreach($entries as $post){$d=json_decode(get_post_meta($post->ID,'_digibl_entry_data',true),true)?:[];$cells=[$post->ID,$post->post_date_gmt,$d['page']??'',$d['title']??'',get_post_meta($post->ID,'_digibl_entry_email',true),wp_json_encode($d['fields']??[],JSON_UNESCAPED_UNICODE),self::delivery_label($post->ID)];fputcsv($out,array_map([self::class,'csv_cell'],$cells),',','"','');}}fclose($out);exit; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fclose -- Closes php://output CSV response stream; no disk file is opened.
    }
    public function cleanup(): void {$days=(int)self::settings()['retention'];$entries=get_posts(['post_type'=>'digibl_entry','post_status'=>'private','numberposts'=>100,'fields'=>'ids','date_query'=>[['column'=>'post_date_gmt','before'=>gmdate('Y-m-d H:i:s',time()-$days*DAY_IN_SECONDS)]]]);foreach($entries as $id){wp_delete_post($id,true);}}
    public function exporters(array $items): array {$items['digiter-builder-forms']=['exporter_friendly_name'=>'Digiter contact forms','callback'=>[$this,'privacy_export']];return $items;}
    public function erasers(array $items): array {$items['digiter-builder-forms']=['eraser_friendly_name'=>'Digiter contact forms','callback'=>[$this,'privacy_erase']];return $items;}
    private function email_entries(string $email,int $page): array {return get_posts(['post_type'=>'digibl_entry','post_status'=>'private','numberposts'=>50,'paged'=>max(1,$page),'meta_key'=>'_digibl_entry_email','meta_value'=>sanitize_email($email),'orderby'=>'ID','order'=>'ASC']);}
    public function privacy_export(string $email,int $page=1): array {$entries=$this->email_entries($email,$page);$data=[];foreach($entries as $entry){$value=get_post_meta($entry->ID,'_digibl_entry_data',true);$data[]=['group_id'=>'digiter-builder-forms','group_label'=>'Digiter form entries','item_id'=>'dbs-entry-'.$entry->ID,'data'=>[['name'=>'Submitted data','value'=>$value]]];}return ['data'=>$data,'done'=>count($entries)<50];}
    public function privacy_erase(string $email,int $page=1): array {$entries=$this->email_entries($email,1);$removed=false;foreach($entries as $entry){$removed=(bool)wp_delete_post($entry->ID,true)||$removed;}return ['items_removed'=>$removed,'items_retained'=>false,'messages'=>[],'done'=>count($entries)<50];}
}
