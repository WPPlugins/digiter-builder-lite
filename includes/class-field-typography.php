<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

/** Independent visible-field styles. Selectors are owned by the plugin, never by a document. */
final class FieldTypography {
    public static function catalog(): array {
        static $catalog=null;
        if(null===$catalog){$catalog=json_decode((string)file_get_contents(__DIR__.'/../data/text-fields.json'),true)?:[];}
        return $catalog;
    }
    public static function definition(string $type,string $path): ?array {
        if(!preg_match('/^[a-zA-Z][a-zA-Z0-9_.-]{0,140}$/D',$path)){return null;}
        foreach(self::catalog()[$type]??[] as $pattern=>$definition){
            $regex='/^'.str_replace('\\*','([0-9]{1,2})',preg_quote($pattern,'/')).'$/D';
            if(!preg_match($regex,$path,$match)){continue;}
            $index=isset($match[1])?(int)$match[1]:0;
            $definition['selectors']=array_map(static fn($selector)=>str_replace(['{i}','{n}'],[(string)$index,(string)($index+1)],$selector),$definition['selectors']);
            return $definition;
        }
        return null;
    }
    public static function clean($raw,string $type,array $props): array {
        if(!is_array($raw)){return [];}$out=[];
        foreach(array_slice($raw,0,320,true) as $path=>$value){
            if(!is_string($path)||!is_array($value)||!self::definition($type,$path)){continue;}
            $target=$props;foreach(explode('.',$path) as $key){if(!is_array($target)||!array_key_exists($key,$target)){$target=null;break;}$target=$target[$key];}
            if(!is_scalar($target)){continue;}
            $clean=NodeTypography::clean(['body'=>$value]);if(!empty($clean['body'])){$out[$path]=$clean['body'];}
        }
        return $out;
    }
    public static function css(array $node,array $settings): string {
        $fields=self::clean($node['style']['fieldTypography']??[],$node['type'],$node['props']);if(!$fields){return '';}
        // Two copies of the same id make field overrides win over card-level rules;
        // intentional inline formatting inside rich text still has precedence.
        $id=sanitize_html_class($node['id']);$scope='.dbs-document #dbs-'.$id.'#dbs-'.$id;$all='';
        foreach(['','Tablet','Mobile'] as $deviceIndex=>$device){$rules='';
            foreach($fields as $path=>$value){
                $v=array_merge(NodeTypography::defaults()['body'],$value);$definition=self::definition($node['type'],$path);$css='';
                if($v['size'.$device]){$css.='font-size:'.$v['size'.$device].'px;';}
                if($v['align'.$device]!=='inherit'){$css.='text-align:'.$v['align'.$device].';';}
                if(!$deviceIndex){
                    if($v['weight']){$css.='font-weight:'.$v['weight'].';';}
                    if($v['family']!=='inherit'){$css.='font-family:'.FontLibrary::stack($v['family']).';';}
                    if($v['lineHeight']){$css.='line-height:'.$v['lineHeight'].';';}
                    if($v['letterSpacing']){$css.='letter-spacing:'.$v['letterSpacing'].'px;';}
                    if($v['color']){$css.='color:'.$v['color'].';--dbs-local-ink:'.$v['color'].';';}
                    foreach(['italic'=>'font-style','decoration'=>'text-decoration','transform'=>'text-transform','wrap'=>'text-wrap'] as $key=>$property){if($v[$key]!=='inherit'){$css.=$property.':'.$v[$key].';';}}
                    if($v['numeric']!=='normal'){$css.='font-variant-numeric:'.$v['numeric'].';';}
                    if($v['lastLine']!=='auto'){$css.='text-align-last:'.$v['lastLine'].';';}
                }
                $selectors=array_map(static fn($tail)=>$scope.$tail,$definition['selectors']);
                if($css){$rules.=implode(',',$selectors).'{'.$css.'}';}
                if(!$deviceIndex&&$v['color']){foreach($selectors as $selector){if(!str_contains($selector,'::')){$rules.=$selector.' a{color:inherit;}';}}}
                if(!$deviceIndex&&$v['paragraphGap']){foreach($selectors as $selector){if(!str_contains($selector,'::')){$rules.=$selector.' :is(p,li,dd){margin-bottom:'.$v['paragraphGap'].'px;}';}}}
            }
            if($rules){$all.=$deviceIndex?'@media(max-width:'.(int)$settings[$deviceIndex===1?'tabletBreakpoint':'mobileBreakpoint'].'px){'.$rules.'}':$rules;}
        }
        return Assets::inline_style($all,'field-type-'.$id);
    }
}
