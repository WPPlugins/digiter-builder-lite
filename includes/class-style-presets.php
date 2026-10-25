<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

/** Private, portable visual presets; never store content or display conditions. */
final class StylePresets {
    private static function key(): string {return '_digibl_style_preset_'.get_current_blog_id();}
    public function __construct() {add_action('rest_api_init',[$this,'routes']);}
    public static function groups(): array {
        static $groups;
        return $groups ??= json_decode(file_get_contents(DIGIBL_PATH.'data/style-groups.json'),true);
    }
    public static function visual(array $style): array {
        $keys=[];foreach(self::groups() as $group){$keys=array_merge($keys,$group['keys']);}
        return array_intersect_key($style,array_fill_keys($keys,true));
    }
    public function routes(): void {
        $permission=static fn()=>PostTypes::can_edit();
        register_rest_route('digiter-builder/v1','/style-presets',[
            ['methods'=>'GET','permission_callback'=>$permission,'callback'=>[$this,'listing']],
            ['methods'=>'POST','permission_callback'=>$permission,'callback'=>[$this,'create']],
        ]);
        register_rest_route('digiter-builder/v1','/style-presets/(?P<id>[a-f0-9-]{36})',[
            'methods'=>'DELETE','permission_callback'=>$permission,'callback'=>[$this,'remove'],
        ]);
    }
    private function response($value) {
        $response=new \WP_REST_Response($value);$response->header('Cache-Control','no-store, private');return $response;
    }
    private function error(string $code,string $message,int $status=400) {return new \WP_Error('digibl_preset_'.$code,$message,['status'=>$status]);}
    public function listing() {
        $items=[];
        foreach(get_user_meta(get_current_user_id(),self::key(),false) as $raw){
            $item=json_decode((string)$raw,true);
            if(is_array($item)&&isset($item['id'],$item['name'])&&is_array($item['style']??null)){
                $item['style']=self::visual($item['style']);$items[]=$item;
            }
        }
        return $this->response(array_reverse($items));
    }
    public function create($request) {
        $name=$request->get_param('name');$style=$request->get_param('style');
        if(!is_string($name)||!($name=Document::text($name,100))||!is_array($style)||array_is_list($style)){
            return $this->error('input','Give this preset a name and visual settings.');
        }
        if(strlen((string)wp_json_encode($style))>60000){return $this->error('size','This style preset is too large.',413);}
        // Keep the same schema and sanitizers as document saving.
        $doc=Document::blank();$doc['nodes']=[['id'=>'preset','type'=>'heading','props'=>[],'style'=>self::visual($style),'children'=>[]]];
        $clean=Document::clean($doc);if(is_wp_error($clean)){return $clean;}
        $user=get_current_user_id();
        if(count(get_user_meta($user,self::key(),false))>=40){return $this->error('limit','Remove a saved style before adding another. Maximum 40 presets.',409);}
        $item=['id'=>wp_generate_uuid4(),'name'=>$name,'version'=>1,'date'=>gmdate('c'),'style'=>self::visual($clean['nodes'][0]['style'])];
        // Independent meta rows avoid whole-list lost updates across editor tabs.
        if(!add_user_meta($user,self::key(),wp_slash(wp_json_encode($item)))){return $this->error('storage','The style could not be saved. Please retry.',500);}
        if(count(get_user_meta($user,self::key(),false))>40){delete_user_meta($user,self::key(),wp_slash(wp_json_encode($item)));return $this->error('limit','The preset limit was reached by another editor. Please retry.',409);}
        return $this->response($item);
    }
    public function remove($request) {
        $id=(string)($request->get_url_params()['id']??'');$user=get_current_user_id();
        foreach(get_user_meta($user,self::key(),false) as $raw){
            $item=json_decode((string)$raw,true);
            if(is_array($item)&&($item['id']??'')===$id){
                if(!delete_user_meta($user,self::key(),wp_slash($raw))){return $this->error('storage','The preset could not be removed. Please retry.',500);}
                return $this->response(['deleted'=>true,'id'=>$id]);
            }
        }
        return $this->error('missing','This saved style is no longer available.',404);
    }
}
