<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

/** Read-only structural analysis. Never executes source code or saves a page. */
final class DesignImporter {
    private int $serial=0;
    private int $budget=0;
    private bool $has_headline=false;
    private array $tree=[];
    public static function from_url($raw) {
        $url=is_string($raw)?trim($raw):'';$parts=wp_parse_url($url);
        if(!$parts || !in_array(strtolower($parts['scheme']??''),['http','https'],true) || isset($parts['user']) || isset($parts['pass']) || strlen($url)>2000){return new \WP_Error('digibl_import_url','Enter a public http or https URL without login credentials.',['status'=>400]);}
        // Validate each hop explicitly; never allow WordPress's same-host private-IP exception.
        for($hop=0;$hop<3;$hop++){
            if(!self::public_url($url)){return new \WP_Error('digibl_import_url','This URL is not a permitted public website.',['status'=>400]);}
            $response=wp_safe_remote_get($url,['timeout'=>12,'redirection'=>0,'limit_response_size'=>750001,'sslverify'=>true,'cookies'=>[],'user-agent'=>'Digiter-Design-Import/0.4','headers'=>['Accept'=>'text/html, application/xhtml+xml']]);
            if(is_wp_error($response)){return new \WP_Error('digibl_import_fetch','The source website could not be read. You can upload a saved HTML file instead.',['status'=>422]);}
            if(!in_array(wp_remote_retrieve_response_code($response),[301,302,303,307,308],true)){break;}
            $location=wp_remote_retrieve_header($response,'location');
            if(!$location || $hop===2){return new \WP_Error('digibl_import_redirect','The source redirected too many times.',['status'=>422]);}
            $url=\WP_Http::make_absolute_url($location,$url);
        }
        $status=wp_remote_retrieve_response_code($response);$type=strtolower((string)wp_remote_retrieve_header($response,'content-type'));
        if(200!==$status || (!str_contains($type,'text/html')&&!str_contains($type,'application/xhtml+xml'))){return new \WP_Error('digibl_import_fetch','The source did not return a readable HTML page.',['status'=>422]);}
        return (new self())->analyze(wp_remote_retrieve_body($response));
    }
    private static function public_url(string $url): bool {
        $parts=wp_parse_url($url);
        if(!$parts || !in_array(strtolower($parts['scheme']??''),['http','https'],true) || isset($parts['user']) || isset($parts['pass'])){return false;}
        $host=strtolower(rtrim($parts['host']??'','.'));
        if(!$host || preg_match('/(?:^|\.)(?:localhost|local|internal)$/',$host)){return false;}
        $ip=filter_var($host,FILTER_VALIDATE_IP)?$host:gethostbyname($host);
        if(!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_NO_PRIV_RANGE|FILTER_FLAG_NO_RES_RANGE)){return false;}
        return (bool)wp_http_validate_url($url);
    }
    private function node(string $type,string $label,array $props=[],array $required=[]): array {
        $n=['id'=>'imp'.(++$this->serial),'type'=>$type,'props'=>$props,'children'=>[],'slot'=>['label'=>$label,'required'=>$required]];return $n;
    }
    private function row(array $groups,array $weights=[]): array {
        $groups=array_values(array_filter($groups));if(!$weights){$weights=array_fill(0,count($groups),1);}
        $row=$this->node('section','', ['structure'=>'columns','columns'=>(string)count($groups),'widths'=>implode(',',$weights),'gap'=>24,'padding'=>0]);
        foreach($groups as $group){$column=$this->node('column','',['gap'=>0]);$column['style']=['space'=>0];$column['children']=$group;$row['children'][]=$column;}return $row;
    }
    public function analyze($html) {
        if(!is_string($html)||strlen($html)>750000){return new \WP_Error('digibl_import_size','The HTML file must be at most 750 KB.',['status'=>413]);}
        if(!preg_match('/<(?:html|body|main|article|section|div|h1|p)\b/i',$html)){return new \WP_Error('digibl_import_html','No usable HTML structure was found.',['status'=>422]);}
        $this->tree=[['tag'=>'ROOT','children'=>[],'style'=>'','class'=>'']];$stack=[0];$processor=new \WP_HTML_Tag_Processor($html);$tokens=0;$accent='';$font='editorial';
        $void=['AREA','BASE','BR','COL','EMBED','HR','IMG','INPUT','LINK','META','PARAM','SOURCE','TRACK','WBR'];
        $skip=['HEAD','SCRIPT','STYLE','NOSCRIPT','TEMPLATE','NAV','FOOTER','FORM','IFRAME','OBJECT','SVG','DIALOG'];
        while($processor->next_tag(['tag_closers'=>'visit'])){
            if(++$tokens>15000 || count($this->tree)>4000){break;}
            $tag=$processor->get_tag();if(!$tag){continue;}
            if($processor->is_tag_closer()){
                for($i=count($stack)-1;$i>0;$i--){if($this->tree[$stack[$i]]['tag']===$tag){$stack=array_slice($stack,0,$i);break;}}continue;
            }
            $parent=$stack[count($stack)-1];$hidden=($this->tree[$parent]['skip']??false)||in_array($tag,$skip,true)||null!==$processor->get_attribute('hidden');
            $style=substr((string)$processor->get_attribute('style'),0,1600);$class=substr((string)$processor->get_attribute('class'),0,300);
            $role=strtolower((string)$processor->get_attribute('role'));
            if(in_array($role,['navigation','dialog','contentinfo'],true)){$hidden=true;}
            if('META'===$tag && 'theme-color'===strtolower((string)$processor->get_attribute('name'))){$accent=Document::color($processor->get_attribute('content'));}
            if(!$hidden && in_array($tag,['HTML','BODY','MAIN'],true)){
                if(preg_match('/(?:^|;)\s*(?:--[\w-]*accent[\w-]*|color)\s*:\s*(#[a-f0-9]{3,8})\s*(?:;|$)/i',$style,$match) && !$accent){$accent=Document::color($match[1]);}
                if(preg_match('/font-family\s*:[^;]*(?:sans-serif|system-ui)/i',$style)){$font='modern';}
            }
            $id=count($this->tree);$this->tree[]=['tag'=>$tag,'children'=>[],'skip'=>$hidden,'style'=>$style,'class'=>$class,'role'=>$role,'width'=>(float)$processor->get_attribute('width'),'height'=>(float)$processor->get_attribute('height')];
            if(!$hidden){$this->tree[$parent]['children'][]=$id;}
            if(!in_array($tag,$void,true)){$stack[]=$id;}
        }
        $root=0;foreach($this->tree as $id=>$node){if(!($node['skip']??false)&&('MAIN'===$node['tag']||'main'===($node['role']??''))){$root=$id;break;}}
        if(!$root){foreach($this->tree as $id=>$node){if('BODY'===$node['tag']){$root=$id;break;}}}
        $doc=Document::blank();$doc['settings']=array_merge($doc['settings'],['pattern'=>'imported-structure','skin'=>'studio','canvas'=>false,'accent'=>$accent,'font'=>$font]);
        $doc['nodes']=$this->convert($root,0);
        if(!$doc['nodes']){return new \WP_Error('digibl_import_empty','No content layout could be inferred. Script-rendered pages may need a saved HTML file.',['status'=>422]);}
        $clean=Document::clean($doc);if(is_wp_error($clean)){return $clean;}
        return ['doc'=>$clean,'report'=>['regions'=>$this->budget,'truncated'=>$tokens>15000||count($this->tree)>4000||$this->budget>=60,'method'=>'html-structure','message'=>'Approximate structure inferred from HTML. External stylesheets, scripts, source text, photographs, logos, menus and forms are not imported. Review the layout before adding it.']];
    }
    private function convert(int $id,int $depth): array {
        if($this->budget>=60||$depth>16){return [];}$e=$this->tree[$id];if($e['skip']??false){return [];}$tag=$e['tag'];
        if(preg_match('/^H[1-6]$/',$tag)){$this->budget++;if('H1'===$tag&&!$this->has_headline){$this->has_headline=true;return [$this->node('hero','Main headline',['layout'=>'classic'],['title'])];}return [$this->node('heading','Section heading',['text'=>'','level'=>in_array(strtolower($tag),['h2','h3','h4'],true)?strtolower($tag):'h2'])];}
        if('P'===$tag){$this->budget++;return [$this->node('text','Text section')];}
        if('IMG'===$tag){$this->budget++;$ratio=$e['height']>0?$e['width']/$e['height']:1.78;$preset=$ratio>.1&&$ratio<.9?'3/4':($ratio<1.15?'1/1':($ratio<1.5?'4/3':'16/9'));return [$this->node('image','Image frame',['image'=>['ratio'=>$preset,'fit'=>'cover']])];}
        if(in_array($tag,['BLOCKQUOTE','TABLE','UL','OL','VIDEO','HR'],true)){$this->budget++;return [$this->node(['BLOCKQUOTE'=>'quote','TABLE'=>'table','UL'=>'list','OL'=>'list','VIDEO'=>'video','HR'=>'divider'][$tag],['BLOCKQUOTE'=>'Quote','TABLE'=>'Comparison table','UL'=>'List','OL'=>'List','VIDEO'=>'Video','HR'=>''][$tag])];}
        if('BUTTON'===$tag||('A'===$tag&&preg_match('/\b(?:button|btn)\b/i',$e['class']))){$this->budget++;return [$this->node('button','Action link',['label'=>'','url'=>''])];}
        $children=$e['children'];$articles=array_values(array_filter($children,fn($child)=>'ARTICLE'===$this->tree[$child]['tag']));
        if(count($articles)>1){$out=[];$cards=[];foreach(array_slice($articles,0,12) as $index=>$child){if($this->budget>=60){break;}$this->budget++;$cards[]=[$this->node('story','Story '.($index+1),[],['title'])];}foreach(array_chunk($cards,3) as $chunk){$out[]=$this->row($chunk);}return $out;}
        // Infer only simple inline/class-based grids; arbitrary CSS is never retained.
        $columns=0;
        if(preg_match('/grid-template-columns\s*:\s*repeat\(\s*([2-6])\s*,/i',$e['style'],$m)||preg_match('/\b(?:grid-cols-|columns-|cols-)([2-6])\b/i',$e['class'],$m)){$columns=(int)$m[1];}
        elseif(preg_match('/display\s*:\s*flex/i',$e['style'])&&count($children)>1&&count($children)<=4){$columns=count($children);}
        $aside=count(array_filter($children,fn($child)=>'ASIDE'===$this->tree[$child]['tag']))>0&&count($children)===2;
        if($depth<5&&($columns>1||$aside)){
            $groups=[];foreach($children as $child){$converted=$this->convert($child,$depth+1);if($converted){$groups[]=$converted;}}
            if(count($groups)>1){$out=[];foreach(array_chunk($groups,$aside?2:$columns) as $chunk){$out[]=$this->row($chunk,$aside&&count($chunk)===2?[70,30]:[]);}return $out;}
            return $groups[0]??[];
        }
        $out=[];foreach($children as $child){$out=array_merge($out,$this->convert($child,$depth+1));}return $out;
    }
}
