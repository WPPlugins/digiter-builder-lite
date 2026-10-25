<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

/** The same renderer powers the editor preview and public content. */
final class Renderer {
    use AdvancedModules;
    private int $post_id;
    private int $source_id;
    private bool $fallback;
    private bool $preview;
    private bool $interaction_context;
    private array $source_chain=[];
    private array $headings=[];
    private array $row_values=[];
    private array $layout_settings=[];
    public function __construct(bool $preview=false,int $post_id=0,bool $fallback=false,int $source_id=0,array $row_values=[],bool $interaction_context=true,array $source_chain=[]) { $this->source_chain=$source_chain; $this->row_values=$row_values; $this->preview=$preview;$this->post_id=$post_id?:((int)get_the_ID());$this->fallback=$fallback;$this->source_id=$source_id?:$this->post_id;$this->interaction_context=$interaction_context; }
    public function render(array $doc): string {
        $this->headings=[]; $this->collect($doc['nodes']);
        $s=$doc['settings'];$this->layout_settings=$s;
        if(class_exists(ThemeBuilder::class)){$global=ThemeBuilder::options();foreach(['accent','bodySize','headingFont'] as $key){if(empty($s[$key])||$s[$key]==='inherit'){$s[$key]=$global[$key]??($s[$key]??'');}}}
        $cssExtra='';if(!empty($s['bodySize'])){$cssExtra.='--dbs-body-size:'.$s['bodySize'].'px;';}if(!empty($s['lineHeight'])){$cssExtra.='--dbs-line-height:'.$s['lineHeight'].';';}if(!empty($s['headingFont'])&&$s['headingFont']!=='inherit'){$cssExtra.='--dbs-heading-font:'.$s['headingFont'].';';}
        $palette=Document::choice($s['palette']??'', ['legacy','sky','mint','lavender','peach','sunshine'],'legacy');
        $palette_class=($palette==='legacy'?'':' dbs-palette-light dbs-palette-'.$palette).((!empty($s['headingFont'])&&$s['headingFont']!=='inherit')?' dbs-custom-headings':'');
        $globalColors=class_exists(ThemeBuilder::class)?ThemeBuilder::colors():['accent'=>'#2667b8','ink'=>'#19324c','surface'=>'#ffffff','soft'=>'#edf5ff','border'=>'#d5e5f6','highlight'=>'#f4c95d'];
        $appearance=Appearance::clean($s['appearance']??[]);
        if($appearance['mode']!=='none'){$appearance['preset']='none';}
        $hasSurfaceFill=$appearance['preset']!=='none'||$appearance['mode']!=='none';
        $css='--dbs-width:'.(int)$s['width'].'px;'.$cssExtra;
        foreach($globalColors as $key=>$value){$css.='--dbs-global-'.sanitize_key($key).':'.Document::color($value).';';}
        if(!empty($s['accent'])){$css.='--dbs-accent:'.Document::color($s['accent']).';';}
        if(!empty($s['paper'])&&!$hasSurfaceFill){$css.='background-color:'.Document::color($s['paper']).';';}
        $design=DesignSystem::styles($s);$css.=$design['inline'];$palette_class.=$design['class'];
        $typography=Typography::styles($s);$palette_class.=$typography['class'];
        $surface=Appearance::surface_attributes($appearance);$buttons=Appearance::button_wrapper_attributes($s['buttonStyle']??[]);
        $css.=$surface['style'].$buttons['style'];
        if($surface['class']){$palette_class.=' '.$surface['class'];}if($buttons['class']){$palette_class.=' '.$buttons['class'];}
        $document_audio=Document::audio($s['audio']??[]);$audio_default=$this->audio_attributes($document_audio,true);
        $html=FontLibrary::links($doc).$design['css'].$typography['css'].'<div'.(!empty($s['contentLanguage'])?' lang="'.esc_attr($s['contentLanguage']).'"':'').' class="dbs-document dbs-tone-'.esc_attr($s['tone']).' dbs-font-'.esc_attr($s['font']).' dbs-skin-'.esc_attr($s['skin']??'classic').esc_attr($palette_class).'" style="'.esc_attr($css). '"'.$audio_default.'>'.$this->nodes($doc['nodes']).'</div>';
        if(!$this->preview&&!$this->fallback&&class_exists(Assets::class)){Assets::enqueue_html($html);if(class_exists(PageCSS::class)){$base=PageCSS::stylesheet($html,$this->source_id);$html=$base.PageCSS::layout($html,$this->source_id);}}
        return $html;
    }
    private function collect(array $nodes): void {
        foreach ($nodes as $n) {
            if(!$this->preview&&!$this->visible($n['style'])){continue;}
            if(!empty($n['bindings'])){$n=DynamicData::apply($n,$this->post_id,$this->row_values);}
            if ('heading'===$n['type'] && !empty($n['props']['text'])) { $this->headings[]=['id'=>$n['id'],'text'=>$n['props']['text']]; }
            $this->collect($n['type']==='component'?Components::instance($n):$n['children']);
        }
    }
    private function nodes(array $nodes,?array $parent=null): string {
        $html=''; foreach ($nodes as $node) { $html.=$this->node($node,$parent); } return $html;
    }
    private function text($s): string { return esc_html((string)$s); }
    private function rich(string $s): string { return wpautop(wp_kses_post($s)); }
    private function text_align_class($value): string {
        return 'dbs-copy-align-'.self::safe_choice($value,['left','center','right','justify'],'left');
    }
    private function empty(string $label): string { return $this->preview?'<div class="dbs-placeholder">'.esc_html($label).'</div>':''; }
    private function image(array $p, bool $hero=false): string {
        if (empty($p['url'])) {
            return $this->preview?'<div class="dbs-placeholder dbs-image-placeholder" data-dbs-image-drop="1"><strong>Choose an image</strong><small>Click or drop an image here</small></div>':'';
        }
        $mode=self::safe_choice($p['sizeMode']??'inherit',['inherit','card','original','custom'],'inherit');
        $ratio=self::safe_choice($p['ratio']??'16/9',['21/9','16/9','3/2','4/3','1/1','3/4','2/3','9/16','auto'],'16/9');
        $fit=self::safe_choice($p['fit']??'cover',['cover','contain'],'cover');
        $align=self::safe_choice($p['align']??'center',['left','center','right'],'center');
        $x=max(0,min(100,(float)($p['x']??50)));$y=max(0,min(100,(float)($p['y']??50)));
        $width=max(10,min(100,(float)($p['width']??100)));$maxWidth=max(0,min(2400,(float)($p['maxWidth']??0)));
        $frameHeight=$mode==='original'?0:max(0,min(1600,(float)($p['frameHeight']??0)));$zoom=max(50,min(250,(float)($p['zoom']??100)));
        $figureCss='';
        if($mode==='card'){$figureCss.='width:100%;';}
        elseif($mode==='original'){$figureCss.='width:fit-content;';}
        elseif($mode==='custom'){$figureCss.='width:'.$width.'%;';}
        if($maxWidth>0){$figureCss.='max-width:'.$maxWidth.'px;';}elseif($mode!=='inherit'){$figureCss.='max-width:100%;';}
        if($mode!=='inherit'||$maxWidth>0){$figureCss.=$align==='left'?'margin-left:0;margin-right:auto;':($align==='right'?'margin-left:auto;margin-right:0;':'margin-left:auto;margin-right:auto;');}
        $frameCss='overflow:hidden;';
        $useRatio=$mode!=='original'&&$ratio!=='auto'&&$frameHeight<=0;
        if($frameHeight>0){$frameCss.='height:'.$frameHeight.'px;';}
        elseif($useRatio){$frameCss.='aspect-ratio:'.$ratio.';';}
        $imgCss='object-fit:'.$fit.';object-position:'.$x.'% '.$y.'%;transform-origin:'.$x.'% '.$y.'%;';
        if($zoom!=100){$imgCss.='transform:scale('.round($zoom/100,3).');';}
        if($mode==='original'){$imgCss.='width:auto;max-width:100%;height:auto;';}
        elseif($frameHeight>0||$useRatio){$imgCss.='width:100%;height:100%;';}
        else{$imgCss.='width:100%;height:auto;';}
        $attrs=['class'=>'dbs-img','alt'=>$p['alt'],'style'=>$imgCss,'loading'=>$hero?'eager':'lazy','decoding'=>'async'];
        if ($hero) { $attrs['fetchpriority']='high'; }
        if ($p['id']) { $img=wp_get_attachment_image($p['id'],'large',false,$attrs); }
        else { $img='<img src="'.esc_url($p['url']).'" alt="'.esc_attr($p['alt']).'" class="dbs-img" style="'.esc_attr($imgCss).'" loading="'.($hero?'eager':'lazy').'" decoding="async">'; }
        $figureStyle=$figureCss?' style="'.esc_attr($figureCss).'"':'';
        return '<figure class="dbs-figure dbs-image-size-'.esc_attr($mode).'"'.$figureStyle.($this->preview?' data-dbs-image-drop="1"':'').'><div class="dbs-image-frame" style="'.esc_attr($frameCss).'">'.$img.'</div>'.($p['caption']?'<figcaption>'.$this->text($p['caption']).'</figcaption>':'').'</figure>';
    }
    private function lines(string $s): array { return array_values(array_filter(array_map('trim',preg_split('/\r?\n/',$s)),static fn($v)=>''!==$v)); }
    private function link_attributes(string $target='same', string $nofollow='no'): string {
        $attrs='';$rel=[];
        if('new'===$target){$attrs.=' target="_blank"';$rel[]='noopener';$rel[]='noreferrer';}
        if('yes'===$nofollow){$rel[]='nofollow';}
        if($rel){$attrs.=' rel="'.esc_attr(implode(' ',$rel)).'"';}
        return $attrs;
    }
    private function button(string $label,string $url,string $variant='solid',array $options=[]): string {
        $variant=self::safe_choice($variant,['solid','outline','soft','text'],'solid');
        $size=self::safe_choice($options['size']??'medium',['small','medium','large'],'medium');
        $full=($options['fullWidth']??'no')==='yes';
        $background=Document::color($options['background']??'');$text=Document::color($options['textColor']??'');
        $icon=Icons::clean($options['icon']??'none');
        $iconPosition=self::safe_choice($options['iconPosition']??'after',['before','after'],'after');
        $audio=Document::audio($options['audio']??[]);$legacyEnabled=self::safe_choice($options['audioEnabled']??'no',['no','yes'],'no');
        // Explicit per-button audio keeps priority; otherwise a local or
        // document Audio Studio recipe is inherited without changing old data.
        if($audio['enabled']!=='yes'&&$audio['override']!=='yes'){$audio['enabled']=$legacyEnabled;$audio['preset']=self::safe_choice($options['audioEffect']??'none',['none','glass-break','explosion','weapon','whistle','bird','scream','cry','yes','no','chime','click','pop','whoosh'],'none');$audio['volume']=(int)Document::number($options['audioVolume']??55,0,100);$audio['cooldown']=(int)Document::number($options['audioCooldown']??180,0,2000);$audio['repeat']=self::safe_choice($options['audioRepeat']??'always',['always','once'],'always');}
        $classes='dbs-button dbs-button-'.$variant.' dbs-button-'.$size.($full?' dbs-button-full':'').($icon!=='none'?' dbs-button-has-icon dbs-button-icon-'.$iconPosition:'');$style='';
        if($background&&$variant!=='text'){$style.='--dbs-button-bg:'.$background.';--dbs-button-border:'.$background.';';}
        if($text){$style.='--dbs-button-text:'.$text.';';}
        $iconColor=Document::color($options['iconColor']??'');$iconSize=Document::number($options['iconSize']??0,0,96);
        if($iconColor){$style.='--dbs-icon-color:'.$iconColor.';';}if($iconSize>0){$style.='--dbs-icon-size:'.$iconSize.'px;';}
        $style=$style?' style="'.esc_attr($style).'"':'';
        if(trim($label)===''&&trim($url)===''){return '';}
        $label=trim($label)===''?$url:$label;
        // The direct label keeps text above Button Studio pseudo-effect layers.
        if($icon==='none'){$content='<span class="dbs-button-label">'.$this->text($label).'</span>';}
        else{$glyph=$this->button_icon($icon);$content=($iconPosition==='before'?$glyph:'').'<span class="dbs-button-label">'.$this->text($label).'</span>'.($iconPosition==='after'?$glyph:'');}
        $audio=$this->audio_attributes($audio);
        if (trim($url)==='') {
            // An explicitly inserted button may be an audio-only/action button.
            // Keep it visible in preview AND publication, without a fake href
            // or an implicit form submission. Optional template CTAs retain
            // their legacy no-link suppression unless deliberately enabled.
            if (!empty($options['allowEmptyUrl'])) {
                return '<button type="button" class="'.esc_attr($classes).' dbs-button-no-link"'.$style.$audio.'>'.$content.'</button>';
            }
            return $this->preview?'<span class="'.esc_attr($classes).' dbs-button-missing"'.$style.$audio.'>'.$content.'</span>':'';
        }
        return '<a class="'.esc_attr($classes).'" href="'.esc_url($url).'"'.$this->link_attributes((string)($options['target']??'same'),(string)($options['nofollow']??'no')).$style.$audio.'>'.$content.'</a>';
    }
    private function button_icon(string $icon): string {
        if (Icons::valid($icon)) { return Icons::svg($icon,'dbs-button-icon'); }
        $paths=[
            'arrow'=>'M5 12h14m-5-5 5 5-5 5','chevron'=>'m9 18 6-6-6-6','plus'=>'M12 5v14M5 12h14',
            'download'=>'M12 3v12m-5-5 5 5 5-5M5 21h14','play'=>'m8 5 11 7-11 7Z',
            'cart'=>'M3 4h2l2 11h10l3-8H6m2 12h.01M17 19h.01','star'=>'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z',
            'heart'=>'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
        ];
        return isset($paths[$icon])?'<svg class="dbs-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'.esc_attr($paths[$icon]).'"></path></svg>':'';
    }
    private function audio_attributes(array $audio,bool $default=false): string {
        $audio=Document::audio($audio);if($audio['enabled']!=='yes'){return !$default&&$audio['override']==='yes'?' data-dbs-audio="none" data-dbs-audio-disabled="1"':'';}
        $attrs=$default?' data-dbs-audio-default="1"':' data-dbs-audio="'.esc_attr($audio['preset']==='custom'?'custom':$audio['preset']).'"';
        if(!$default&&$audio['preset']==='custom'){$attrs.=' data-dbs-audio-recipe="'.esc_attr(wp_json_encode($audio['recipe'],JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT)).'"';}
        elseif($default){$attrs.=' data-dbs-audio="'.esc_attr($audio['preset']==='custom'?'custom':$audio['preset']).'"';if($audio['preset']==='custom'){$attrs.=' data-dbs-audio-recipe="'.esc_attr(wp_json_encode($audio['recipe'],JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT)).'"';}}
        if($audio['url']){$attrs.=' data-dbs-audio-src="'.esc_url($audio['url']).'" data-dbs-audio-clip="'.esc_attr(wp_json_encode($audio['clip'])).'"';}
        $attrs.=' data-dbs-audio-volume="'.(int)$audio['volume'].'" data-dbs-audio-cooldown="'.(int)$audio['cooldown'].'" data-dbs-audio-repeat="'.esc_attr($audio['repeat']).'"';return $attrs;
    }
    private function action(array $p,array $audioStyle=[]): string {
        if(($p['action']??'no')!=='yes'){return '';}
        $label=trim((string)($p['label']??''));$url=(string)($p['url']??'');
        if($label===''){return '';}
        $target=(string)($p['target']??'same');$nofollow=(string)($p['nofollow']??'no');$type=(string)($p['actionType']??'button');
        if($type==='link'){
            $color=Document::color($p['actionTextColor']??'');$style=$color?' style="color:'.esc_attr($color).'"':'';
            if(!$url){return $this->preview?'<span class="dbs-action-link dbs-action-missing"'.$style.'>'.$this->text($label).'</span>':'';}
            return '<a class="dbs-action-link" href="'.esc_url($url).'"'.$this->link_attributes($target,$nofollow).$style.'>'.$this->text($label).'</a>';
        }
        return $this->button($label,$url,(string)($p['actionStyle']??'solid'),['allowEmptyUrl'=>true,'size'=>$p['actionSize']??'medium','background'=>$p['actionBackground']??'','textColor'=>$p['actionTextColor']??'','fullWidth'=>$p['fullWidth']??'no','target'=>$target,'nofollow'=>$nofollow,'audio'=>$audioStyle,'audioEnabled'=>$p['actionAudioEnabled']??'no','audioEffect'=>$p['actionAudioEffect']??'none','audioVolume'=>$p['actionAudioVolume']??55,'audioCooldown'=>$p['actionAudioCooldown']??180,'audioRepeat'=>$p['actionAudioRepeat']??'always']);
    }
    private static function safe_choice($value,array $allowed,string $fallback): string {return in_array((string)$value,$allowed,true)?(string)$value:$fallback;}
    private function node(array $n,?array $parent=null): string {
        if(!empty($n['bindings'])){$n=DynamicData::apply($n,$this->post_id,$this->row_values);}
        if(class_exists(GlobalStyles::class)){$n['style']=GlobalStyles::resolve($n['style']);}
        $p=$n['props']; $type=$n['type']; $id=$n['id']; $h='';$style=$n['style'];
        $appearance=Appearance::clean($style['appearance']??[]);
        if($appearance['mode']!=='none'){$appearance['preset']='none';}
        $hasSurfaceFill=$appearance['preset']!=='none'||$appearance['mode']!=='none';
        if(!$this->preview&&!$this->visible($n['style'])){return '';}
        if (!$this->preview) {
            if (in_array($type,['list','facts','accordion','tabs','timeline','steps'],true) && empty($p['items'])) { return ''; }
            if ('gallery'===$type && empty($p['images'])) { return ''; }
            if ('quote'===$type && ''===trim($p['quote'])) { return ''; }
            if ('table'===$type && ''===trim($p['rows'])) { return ''; }
            if ('review'===$type && ''===trim(wp_strip_all_tags($p['verdict'].$p['pros'].$p['cons']))) { return ''; }
            if ('sources'===$type && empty($p['items']) && ''===$p['correction']) { return ''; }
            if ('author'===$type && ''===trim($p['name'].$p['bio'])) { return ''; }
            if ('stat'===$type && ''===trim($p['value'])) { return ''; }
            if ('pricing'===$type && ''===trim($p['price'].$p['title'])) { return ''; }
            if ('countdown'===$type && !strtotime($p['date'])) { return ''; }
            if ('story'===$type && ''===trim((string)$p['title'].(string)$p['summary'].(string)$p['kicker'].(string)$p['byline'].(string)$p['url']) && empty($p['image']['url'])) { return ''; }
            if ('masthead'===$type && ''===trim($p['name'])) { return ''; }
            if ('animation-scene'===$type && ($p['asset']??'')==='custom' && empty($p['customImage']['url'])) { return ''; }
        }
        switch ($type) {
            case 'component':
                $resolved=Components::instance($n);$h=$resolved?$this->nodes($resolved):$this->empty('The published component is unavailable. Local values are retained.');
                if($this->preview){$h=preg_replace('/ data-dbs-(?:node|row|column|image-drop)="[^"]*"/','',$h);}
                break;
            case 'masthead':
                $h='<header class="dbs-masthead dbs-masthead-'.esc_attr($p['variant']).'">'.($p['logo']['url']?'<div class="dbs-publication-logo">'.$this->image($p['logo']).'</div>':'').'<div><div class="dbs-publication-name">'.($p['name']?$this->text($p['name']):$this->empty('Publication name')).'</div>'.($p['tagline']?'<p class="dbs-publication-tagline">'.$this->text($p['tagline']).'</p>':'').'</div>'.($p['issue']?'<p class="dbs-publication-issue">'.$this->text($p['issue']).'</p>':'').'</header>';break;
            case 'story':
                $headline=$p['title']?$this->text($p['title']):($this->preview?$this->empty('Story headline'):'');$headlineHtml=$headline?'<h3>'.($p['url']?'<a href="'.esc_url($p['url']).'">'.$headline.'</a>':$headline).'</h3>':'';
                $h='<article class="dbs-story dbs-story-'.esc_attr($p['variant']).' '.$this->text_align_class($p['textAlign']??'left').'">'.$this->image($p['image']).'<div class="dbs-story-copy">'.($p['kicker']?'<p class="dbs-kicker">'.$this->text($p['kicker']).'</p>':'').$headlineHtml.($p['summary']?'<p class="dbs-story-summary">'.$this->text($p['summary']).'</p>':'').($p['byline']?'<p class="dbs-byline">'.$this->text($p['byline']).'</p>':'').'</div></article>';break;
            case 'section':
                $columns='columns'===$p['structure'];$widths=$columns?explode(',',$p['widths']):[];
                $custom=$columns?';--dbs-tracks:'.implode(' ',array_map(static fn($v)=>'minmax(0,'.(float)$v.'fr)',$widths)):'';
                if(!$hasSurfaceFill&&!empty($p['backgroundImage']['url'])){$url=strtr($p['backgroundImage']['url'],[chr(34)=>'%22',"'"=>'%27','('=>'%28',')'=>'%29',chr(92)=>'%5C',chr(10)=>'%0A',chr(13)=>'%0D']);$custom.=';background-image:url("'.$url.'");background-size:cover;background-position:'.$p['backgroundImage']['x'].'% '.$p['backgroundImage']['y'].'%';}
                $layoutClass=' dbs-layout-'.$p['layout'].' dbs-flex-'.$p['direction'].' dbs-justify-'.$p['justify'].' dbs-items-'.$p['alignItems'].('no'===$p['wrap']?' dbs-no-wrap':'').('yes'===$p['parallax']?' dbs-parallax':'').('yes'===$p['reverseMobile']?' dbs-reverse-mobile':'');
                if($p['columnsTablet']){$custom.=';--dbs-cols-tablet:'.(int)$p['columnsTablet'];$layoutClass.=' dbs-cols-tablet-custom';}if($p['columnsMobile']){$custom.=';--dbs-cols-mobile:'.(int)$p['columnsMobile'];$layoutClass.=' dbs-cols-mobile-custom';}
                $h='<div class="dbs-grid'.esc_attr($layoutClass).' dbs-cols-'.(int)$p['columns'].' dbs-ratio-'.esc_attr($p['ratio']).' dbs-bg-'.esc_attr($hasSurfaceFill?'none':$p['background']).($columns?' dbs-row-columns':'').'"'.($this->preview?' data-dbs-row="'.esc_attr($id).'"':'').' style="gap:'.(int)$p['gap'].'px;padding:'.(int)$p['padding'].'px'.esc_attr($custom).'">'.($n['children']?$this->nodes($n['children'],$n):$this->empty('Add modules to this section')).'</div>'.$this->shape($p['divider']); break;
            case 'column':
                $h='<div class="dbs-column-body dbs-vertical-'.esc_attr($p['vertical']).'"'.($this->preview?' data-dbs-column="'.esc_attr($id).'"':'').' style="gap:'.(int)$p['gap'].'px">'.$this->nodes($n['children']).(!$n['children']?$this->empty('Drop modules into this column'):'').'</div>';break;
            case 'hero':
                $title=$p['title']?'<'.$p['level'].' class="dbs-headline">'.$this->text($p['title']).'</'.$p['level'].'>':$this->empty('Your headline');
                $h='<header class="dbs-hero dbs-hero-'.esc_attr($p['layout']).'"><div class="dbs-hero-copy '.$this->text_align_class($p['textAlign']??'left').'">'.($p['kicker']?'<p class="dbs-kicker">'.$this->text($p['kicker']).'</p>':'').$title.($p['summary']?'<p class="dbs-standfirst">'.$this->text($p['summary']).'</p>':'').($p['byline']?'<p class="dbs-byline">'.$this->text($p['byline']).'</p>':'').'</div>'.$this->image($p['image'],true).'</header>'; break;
            case 'heading': $h=$p['text']?'<'.$p['level'].' class="dbs-heading">'.$this->text($p['text']).'</'.$p['level'].'>':$this->empty('Heading'); break;
            case 'text': $h=($p['content']||$this->preview)?'<div class="dbs-prose '.$this->text_align_class($p['textAlign']??'left').'">'.($p['content']?$this->rich($p['content']):$this->empty('Write your text')).'</div>':''; break;
            case 'image': $h=$this->image($p['image']); break;
            case 'bubble':
                $h='<aside class="dbs-bubble dbs-bubble-'.esc_attr($p['variant']).' dbs-tail-'.esc_attr($p['tail']).' dbs-tone-'.esc_attr($p['tone']).' '.$this->text_align_class($p['textAlign']??'left').'">'.($p['icon']?'<span class="dbs-bubble-icon" aria-hidden="true">'.Icons::symbol($p['icon']).'</span>':'').($p['title']?'<h3>'.$this->text($p['title']).'</h3>':'').'<div class="dbs-bubble-content">'.($p['content']?$this->rich($p['content']):$this->empty('Write inside this bubble')).'</div></aside>'; break;
            case 'tooltip':
                if ('click'===$p['mode']) { $h='<details class="dbs-popover"><summary>'.$this->text($p['label']).' <span aria-hidden="true">ⓘ</span></summary><div>'.$this->rich($p['content']).'</div></details>'; }
                else { $h='<span class="dbs-tooltip" tabindex="0" aria-describedby="dbs-tip-'.esc_attr($id).'"><span class="dbs-tooltip-label">'.$this->text($p['label']).'</span> ⓘ<span role="tooltip" id="dbs-tip-'.esc_attr($id).'">'.$this->rich($p['content']).'</span></span>'; } break;
            case 'quote': $h='<blockquote class="dbs-quote dbs-quote-'.esc_attr($p['variant']).' '.$this->text_align_class($p['textAlign']??'left').'"><p>'.$this->text($p['quote']).'</p>'.($p['author']?'<cite>'.$this->text($p['author']).'</cite>':'').'</blockquote>'; break;
            case 'button': $h=$this->button($p['label'],$p['url'],$p['variant'],['allowEmptyUrl'=>true,'size'=>$p['size'],'background'=>$p['background'],'textColor'=>$p['textColor'],'fullWidth'=>$p['fullWidth'],'target'=>$p['target'],'nofollow'=>$p['nofollow'],'icon'=>$p['icon'],'iconPosition'=>$p['iconPosition'],'iconColor'=>$p['iconColor']??'','iconSize'=>$p['iconSize']??0,'audio'=>$style['audio']??[],'audioEnabled'=>$p['audioEnabled']??'no','audioEffect'=>$p['audioEffect']??'none','audioVolume'=>$p['audioVolume']??55,'audioCooldown'=>$p['audioCooldown']??180,'audioRepeat'=>$p['audioRepeat']??'always']);break;
            case 'divider': $h='<hr class="dbs-divider dbs-divider-'.esc_attr($p['variant']).'">'; break;
            case 'spacer': $h='<div aria-hidden="true" style="height:'.(int)$p['height'].'px"></div>'; break;
            case 'list':
                $tag='number'===$p['style']?'ol':'ul'; $h='<'.$tag.' class="dbs-list dbs-list-'.esc_attr($p['style']).'">';
                foreach ($p['items'] as $r) { $h.='<li>'.$this->text($r['text']).'</li>'; } $h.='</'.$tag.'>'; break;
            case 'facts':
                $h='<aside class="dbs-facts"><h3>'.$this->text($p['title']).'</h3><dl>'; foreach ($p['items'] as $r) { $h.='<div><dt>'.$this->text($r['label']).'</dt><dd>'.$this->text($r['value']).'</dd></div>'; } $h.='</dl></aside>'; break;
            case 'table':
                $headers=array_slice($this->lines($p['headers']),0,12); $h='<div class="dbs-table-wrap" tabindex="0" role="region" aria-label="'.esc_attr($p['caption']?:'Comparison table').'"><table class="dbs-table">'.($p['caption']?'<caption>'.$this->text($p['caption']).'</caption>':'').'<thead><tr>';
                foreach ($headers as $cell) { $h.='<th scope="col">'.$this->text($cell).'</th>'; } $h.='</tr></thead><tbody>';
                foreach (array_slice($this->lines($p['rows']),0,100) as $row) { $cells=explode('|',$row);$h.='<tr>';for($i=0;$i<count($headers);$i++) { $h.='<td>'.$this->text(trim($cells[$i]??'')).'</td>'; } $h.='</tr>'; }
                $h.='</tbody></table></div>'.($p['note']?'<p class="dbs-caption">'.$this->text($p['note']).'</p>':'');break;
            case 'toc': $h='<nav class="dbs-toc" aria-label="'.esc_attr($p['title']).'"><h3>'.$this->text($p['title']).'</h3><ol>';foreach($this->headings as $head) { $h.='<li><a href="#dbs-'.esc_attr($head['id']).'">'.$this->text($head['text']).'</a></li>'; }$h.='</ol></nav>';break;
            case 'accordion': $h='<div class="dbs-accordion">';foreach($p['items'] as $r) { $h.='<details><summary>'.$this->text($r['title']).'</summary><div class="dbs-prose">'.$this->rich($r['content']).'</div></details>'; }$h.='</div>';break;
            case 'tabs':
                $h='<div class="dbs-tabs" data-dbs-tabs><div class="dbs-tablist" role="tablist" aria-label="Content tabs">';
                foreach($p['items'] as $i=>$r) { $h.='<button type="button" role="tab" id="dbs-tab-'.$id.'-'.$i.'" aria-controls="dbs-panel-'.$id.'-'.$i.'" aria-selected="'.(0===$i?'true':'false').'">'.$this->text($r['title']).'</button>'; }$h.='</div>';
                foreach($p['items'] as $i=>$r) { $h.='<section role="tabpanel" id="dbs-panel-'.$id.'-'.$i.'" aria-labelledby="dbs-tab-'.$id.'-'.$i.'" tabindex="0">'.$this->rich($r['content']).'</section>'; }$h.='</div>';break;
            case 'gallery':
                $h='<div class="dbs-gallery '.('masonry'===$p['layout']?'dbs-masonry':'dbs-grid').' dbs-cols-'.(int)$p['columns'].'" style="--dbs-masonry-cols:'.(int)$p['columns'].'">';foreach($p['images'] as $img) { $img['ratio']=$p['ratio'];if($img['url']) {$h.='<a href="'.esc_url($img['url']).'"'.('yes'===$p['lightbox']?' data-dbs-lightbox':'').' aria-label="'.esc_attr($img['alt']?:'Open image').'">'.$this->image($img).'</a>';}}$h.=(!$p['images']?$this->empty('Choose gallery images'):'').'</div>';break;
            case 'video': $h=$this->video($p['url']).($p['caption']?'<p class="dbs-caption">'.$this->text($p['caption']).'</p>':'');break;
            case 'audio': $h=$p['url']?'<figure><audio controls preload="none" src="'.esc_url($p['url']).'">'.$this->text($p['caption']).'</audio><figcaption>'.$this->text($p['caption']).'</figcaption></figure>':$this->empty('Add an audio URL');break;
            case 'animation-scene': $h=$this->animation_scene($p,$style,$id);break;
            case 'stat': $h='<div class="dbs-stat"><strong>'.$this->text($p['value']).'</strong><span>'.$this->text($p['label']).'</span><small>'.$this->text($p['source']).'</small></div>';break;
            case 'progress': $h='<div class="dbs-progress"><div><span class="dbs-progress-label">'.$this->text($p['label']).'</span><strong>'.(float)$p['value'].'%</strong></div><progress value="'.(float)$p['value'].'" max="100" aria-label="'.esc_attr($p['label']).'">'.(float)$p['value'].'%</progress></div>';break;
            case 'rating': $h='<div class="dbs-rating"><strong>'.$this->text($p['label']).'</strong><span aria-label="'.(float)$p['value'].' out of 5">'.str_repeat('★',(int)round($p['value'])).str_repeat('☆',5-(int)round($p['value'])).' <small>'.(float)$p['value'].'/5</small></span><p>'.$this->text($p['note']).'</p></div>';break;
            // Stateful controls are rendered from published metadata while the
            // plugin is active. Do not bake inert forms into post_content as a
            // deactivation fallback.
            case 'quiz': $h=$this->fallback?'':($this->interaction_allowed()?$this->quiz($p,$id,$n['_sourceId']??$id):$this->empty('Quiz is available only on its direct page or assigned site region.'));break;
            case 'poll': $h=$this->fallback?'':($this->interaction_allowed()?$this->poll($p,$id,$n['_sourceId']??$id):$this->empty('Poll is available only on its direct page or assigned site region.'));break;
            case 'review':
                $h='<section class="dbs-review"><div class="dbs-verdict"><strong class="dbs-score">'.(float)$p['score'].'<small>/10</small></strong><div><h3>'.$this->text($p['title']).'</h3><div class="dbs-review-copy">'.$this->rich($p['verdict']).'</div></div></div><div class="dbs-grid dbs-cols-2">';foreach(['pros'=>__('Pros','digiter-builder-lite'),'cons'=>__('Cons','digiter-builder-lite')] as $key=>$label) { $h.='<div class="dbs-'.$key.'"><h4>'.esc_html($label).'</h4><ul>';foreach($this->lines($p[$key]) as $line) { $h.='<li>'.$this->text($line).'</li>'; }$h.='</ul></div>'; }$h.='</div></section>';break;
            case 'timeline': case 'steps':
                $h='<ol class="dbs-'.esc_attr($type).'">';foreach($p['items'] as $i=>$r) { $h.='<li><span class="dbs-step-index">'.('steps'===$type?($i+1):$this->text($r['date'])).'</span><div><h3>'.$this->text($r['title']).'</h3><div class="dbs-step-copy">'.$this->rich($r['content']).'</div></div></li>'; }$h.='</ol>';break;
            case 'author': $h='<aside class="dbs-author">'.($p['image']['url']?$this->image($p['image']):'').'<div><strong>'.($p['url']?'<a href="'.esc_url($p['url']).'">'.$this->text($p['name']).'</a>':$this->text($p['name'])).'</strong><small>'.$this->text($p['role']).'</small><p>'.$this->text($p['bio']).'</p></div></aside>';break;
            case 'sources':
                $h='<aside class="dbs-sources"><h3>'.$this->text($p['title']).'</h3><ul>';foreach($p['items'] as $r) { $h.='<li>'.($r['url']?'<a href="'.esc_url($r['url']).'" rel="noopener noreferrer">'.$this->text($r['label']?:$r['url']).'</a>':$this->text($r['label'])).'</li>'; }$h.='</ul>'.($p['correction']?'<p class="dbs-correction">'.$this->text($p['correction']).'</p>':'').'</aside>';break;
            case 'posts': $h=$this->posts($p,$n['_sourceId']??$id);break;
            case 'pricing': $h='<div class="dbs-pricing '.$this->text_align_class($p['textAlign']??'left').'"><h3>'.$this->text($p['title']).'</h3><strong>'.$this->text($p['price']).'</strong><small>'.$this->text($p['period']).'</small><ul>';foreach($this->lines($p['features']) as $line) { $h.='<li>'.$this->text($line).'</li>'; }$h.='</ul>'.$this->action($p,$style['audio']??[]).'</div>';break;
            case 'countdown':
                $timestamp=strtotime($p['date']);$h='<div class="dbs-countdown"><h3>'.$this->text($p['title']).'</h3>'.($timestamp?'<time datetime="'.esc_attr(gmdate('c',$timestamp)).'" data-dbs-countdown="'.esc_attr(gmdate('c',$timestamp)).'" data-complete="'.esc_attr($p['complete']).'">'.$this->text($p['date']).'</time>':$this->empty('Add a valid target date with timezone')).'</div>';break;
            case 'code': $h='<figure class="dbs-code"><figcaption>'.$this->text($p['language']).'</figcaption><pre><code>'.$this->text($p['code']).'</code></pre></figure>';break;
            case 'html': $h=wp_kses_post($p['html']);break;
            default: $h=class_exists(Modules::class)&&Modules::has($type)?Modules::render($n,['post_id'=>$this->post_id,'source_id'=>$this->source_id,'preview'=>$this->preview,'fallback'=>$this->fallback]):$this->advanced($n);break;
        }
        if (''===$h && !$this->preview) { return ''; }
        $cls='dbs-node dbs-module-'.$type.' dbs-align-'.$style['align'].($style['hideMobile']?' dbs-hide-mobile':'').($style['hideDesktop']?' dbs-hide-desktop':'');
        $css='margin-bottom:'.(int)$style['space'].'px;--dbs-space:'.(int)$style['space'].'px;';
        if(!empty($style['cardSurface'])){$cls.=' dbs-card-surface';$css.='--dbs-card-radius:'.(float)$style['radius'].'px;';}
        if($style['customSpacing']){$cls.=' dbs-space-custom';}
        $tokenMap=['background'=>['token'=>'backgroundToken','property'=>'background-color'],'textColor'=>['token'=>'textColorToken','property'=>'color'],'borderColor'=>['token'=>'borderColorToken','property'=>'border-color']];
        foreach($tokenMap as $key=>$rule){if($key==='background'&&$hasSurfaceFill){continue;}$token=$style[$rule['token']]??'';$value=$token?'var(--dbs-global-'.$token.')':($style[$key]??'');if($value){$css.=$rule['property'].':'.$value.';';if($key==='textColor'){$css.='--dbs-ink:'.$value.';--dbs-local-ink:'.$value.';';}}}
        if($style['borderWidth']){$css.='border-style:solid;border-width:'.$style['borderWidth'].'px;';}
        if($style['radius']){$css.='border-radius:'.$style['radius'].'px;';}
        foreach(['Top','Right','Bottom','Left'] as $side){if($style['padding'.$side]){$css.='padding-'.strtolower($side).':'.$style['padding'.$side].'px;';}}
        if('none'!==$style['shadow']){$cls.=' dbs-shadow-'.$style['shadow'];}
        foreach(['Desktop','Tablet','Mobile'] as $device){if($style['font'.$device]){$cls.=' dbs-font-'.strtolower($device).'-custom';$css.='--dbs-font-'.strtolower($device).':'.$style['font'.$device].'px;';}}
        $advanced=$this->style_attributes($style);$css.=$advanced['css'];$cls.=$advanced['class'];
        $surface=Appearance::surface_attributes($appearance);$buttons=Appearance::button_wrapper_attributes($style['buttonStyle']??[]);
        $css.=$surface['style'].$buttons['style'];
        if($surface['class']){$cls.=' '.$surface['class'];}if($buttons['class']){$cls.=' '.$buttons['class'];}
        $slot=$this->preview&&!empty($n['slot']['label'])?'<span class="dbs-slot-label">'.$this->text($n['slot']['label']).'</span>':'';
        return NodeTypography::css($n,$this->layout_settings).FieldTypography::css($n,$this->layout_settings).Grid::css($n,$parent,$this->layout_settings).(class_exists(Flex::class)?Flex::css($n,$parent,$this->layout_settings):'').'<div id="dbs-'.esc_attr($id).'" class="'.esc_attr($cls).'" data-dbs-node="'.esc_attr($id).'" style="'.esc_attr($css).'"'.$advanced['attributes'].'>'.$slot.$h.'</div>';
    }
    private function animation_scene(array $p,array $style,string $id): string {
        $asset=self::safe_choice($p['asset']??'woman',['woman','man','dog','cat','bird','butterfly','robot','alien','rocket','custom'],'woman');
        $visual=self::safe_choice($p['visual']??'flat',['flat','outline','neon','glass','mono'],'flat');
        $path=self::safe_choice($p['path']??'left-right',['float','left-right','right-left','bounce','diagonal','orbit','custom'],'left-right');
        $trigger=self::safe_choice($p['trigger']??'viewport',['load','viewport','click','hover','scroll'],'viewport');
        $repeat=self::safe_choice($p['repeat']??'loop',['once','loop','pingpong'],'loop');
        $easing=self::safe_choice($p['easing']??'ease-in-out',['linear','ease','ease-in','ease-out','ease-in-out'],'ease-in-out');
        $area=max(80,min(1200,(float)($p['areaHeight']??260)));$size=max(6,min(90,(float)($p['size']??24)));$duration=max(400,min(60000,(float)($p['duration']??7000)));$delay=max(0,min(30000,(float)($p['delay']??0)));$rotation=max(-360,min(360,(float)($p['rotation']??0)));
        $startX=max(0,min(100,(float)($p['startX']??12)));$startY=max(0,min(100,(float)($p['startY']??54)));$endX=max(0,min(100,(float)($p['endX']??88)));$endY=max(0,min(100,(float)($p['endY']??46)));
        $label=trim((string)($p['label']??''))?:'Animated character';
        if($asset==='custom'){$img=Document::image($p['customImage']??[]);if(!$img['url']){return $this->empty('Choose a local animation image');}$actor='<img class="dbs-animation-custom" src="'.esc_url($img['url']).'" alt="" loading="lazy" decoding="async">';}
        else{$actor=$this->animation_asset($asset,$visual);}
        $sound=self::safe_choice($p['sound']??'none',['none','click','pop','chime','whoosh','glass-break','explosion','weapon','whistle','bird','scream','cry','yes','no','audio-studio'],'none');$audioAttrs='';
        if($sound==='audio-studio'){$audio=Document::audio($style['audio']??[]);if($audio['enabled']==='yes'){$audioAttrs=$this->animation_audio_attributes($audio);}}
        elseif($sound!=='none'){$audio=Document::audio(['enabled'=>'yes','preset'=>$sound,'volume'=>$p['soundVolume']??55]);$audioAttrs=$this->animation_audio_attributes($audio);}
        $attrs=' data-dbs-animation data-dbs-animation-id="'.esc_attr($id).'" data-dbs-animation-path="'.esc_attr($path).'" data-dbs-animation-trigger="'.esc_attr($trigger).'" data-dbs-animation-repeat="'.esc_attr($repeat).'" data-dbs-animation-easing="'.esc_attr($easing).'" data-dbs-animation-start-x="'.esc_attr((string)$startX).'" data-dbs-animation-start-y="'.esc_attr((string)$startY).'" data-dbs-animation-end-x="'.esc_attr((string)$endX).'" data-dbs-animation-end-y="'.esc_attr((string)$endY).'" data-dbs-animation-rotation="'.esc_attr((string)$rotation).'" data-dbs-animation-sound-delay="'.esc_attr((string)max(0,min(5000,(float)($p['soundDelay']??0)))).'" data-dbs-animation-preview="'.($this->preview?'1':'0').'"';
        return '<div class="dbs-animation-scene dbs-animation-'.esc_attr($visual).'" style="--dbs-animation-area-height:'.$area.'px;--dbs-animation-size:'.$size.'%;--dbs-animation-duration:'.$duration.'ms;--dbs-animation-delay:'.$delay.'ms;--dbs-animation-rotation:'.$rotation.'deg;"'.$attrs.$audioAttrs.' role="img" aria-label="'.esc_attr($label).'"><div class="dbs-animation-stage"><div class="dbs-animation-actor">'.$actor.'</div></div><span class="dbs-animation-status" data-dbs-animation-status aria-live="polite"></span></div>';
    }
    private function animation_audio_attributes(array $audio): string {
        $audio=Document::audio($audio);if($audio['enabled']!=='yes'){return '';}$attrs=' data-dbs-animation-audio="'.esc_attr($audio['preset']==='custom'?'custom':$audio['preset']).'" data-dbs-animation-volume="'.(int)$audio['volume'].'"';
        if($audio['url']){$attrs.=' data-dbs-animation-audio-src="'.esc_url($audio['url']).'" data-dbs-animation-audio-clip="'.esc_attr(wp_json_encode($audio['clip'])).'"';}
        if($audio['preset']==='custom'){$attrs.=' data-dbs-animation-audio-recipe="'.esc_attr(wp_json_encode($audio['recipe'],JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT)).'"';}
        return $attrs;
    }
    private function animation_asset(string $asset,string $visual): string {
        $class='dbs-animation-asset dbs-animation-asset-'.$visual;
        $svg=[
            'woman'=>'<svg class="'.$class.'" viewBox="0 0 120 160" aria-hidden="true" focusable="false"><circle class="dbs-asset-hair" cx="60" cy="29" r="22"/><circle class="dbs-asset-skin" cx="60" cy="34" r="14"/><path class="dbs-asset-body" d="M35 82c4-21 13-31 25-31s21 10 25 31l13 57H22z"/><path class="dbs-asset-accent" d="M46 56h28l-5 22H51z"/><path class="dbs-asset-limb" d="M40 83 21 116m59-33 19 33M47 139l-5 17m31-17 5 17"/></svg>',
            'man'=>'<svg class="'.$class.'" viewBox="0 0 120 160" aria-hidden="true" focusable="false"><path class="dbs-asset-hair" d="M37 36c0-22 46-30 48 2-3-7-8-10-14-11-12 15-24 17-34 9z"/><circle class="dbs-asset-skin" cx="60" cy="39" r="14"/><path class="dbs-asset-body" d="M32 84c5-23 15-33 28-33s23 10 28 33l9 55H23z"/><path class="dbs-asset-accent" d="M43 58h34l-6 24H49z"/><path class="dbs-asset-limb" d="M39 85 18 119m63-34 21 34M48 139l-3 17m27-17 3 17"/></svg>',
            'dog'=>'<svg class="'.$class.'" viewBox="0 0 180 120" aria-hidden="true" focusable="false"><path class="dbs-asset-body" d="M32 54c5-25 27-35 60-27l28 8 25-20 15 15-11 23c7 7 10 18 4 31-13 20-53 18-77 5H50l-11 22H25l7-28c-9-6-10-17 0-29z"/><circle class="dbs-asset-eye" cx="126" cy="42" r="4"/><path class="dbs-asset-limb" d="M54 83v28m54-22v22"/><path class="dbs-asset-accent" d="M74 35h28v16H74z"/></svg>',
            'cat'=>'<svg class="'.$class.'" viewBox="0 0 140 150" aria-hidden="true" focusable="false"><path class="dbs-asset-body" d="M34 48 24 15l28 17c12-5 24-5 36 0l28-17-10 33c7 11 8 27 1 42-10 22-57 22-67 0-7-15-6-31 1-42z"/><circle class="dbs-asset-eye" cx="52" cy="56" r="4"/><circle class="dbs-asset-eye" cx="88" cy="56" r="4"/><path class="dbs-asset-limb" d="M48 93v38m44-38v38M36 106l-19 19m87-19 19 19"/><path class="dbs-asset-accent" d="M61 75h18v13H61z"/></svg>',
            'bird'=>'<svg class="'.$class.'" viewBox="0 0 160 120" aria-hidden="true" focusable="false"><path class="dbs-asset-body" d="M23 70c19-38 58-47 91-28 9-17 25-24 37-24-8 14-8 25-4 36-7 31-44 45-78 28L42 94 25 88z"/><path class="dbs-asset-wing" d="M63 57c-18-21-34-18-47-7 12 1 19 8 22 19z"/><circle class="dbs-asset-eye" cx="119" cy="45" r="4"/><path class="dbs-asset-accent" d="m143 51 17 7-17 8z"/></svg>',
            'butterfly'=>'<svg class="'.$class.'" viewBox="0 0 160 140" aria-hidden="true" focusable="false"><path class="dbs-asset-wing" d="M76 62C38 12 4 24 20 70c9 27 36 34 56 13zM84 62c38-50 72-38 56 8-9 27-36 34-56 13zM76 78c-32 26-23 53 4 41l0-36zM84 78c32 26 23 53-4 41l0-36z"/><rect class="dbs-asset-body" x="75" y="48" width="10" height="55" rx="5"/><path class="dbs-asset-limb" d="M78 50 60 32m22 18 18-18"/></svg>',
            'robot'=>'<svg class="'.$class.'" viewBox="0 0 140 170" aria-hidden="true" focusable="false"><rect class="dbs-asset-body" x="28" y="46" width="84" height="77" rx="14"/><rect class="dbs-asset-head" x="34" y="18" width="72" height="52" rx="12"/><circle class="dbs-asset-eye" cx="56" cy="43" r="7"/><circle class="dbs-asset-eye" cx="84" cy="43" r="7"/><path class="dbs-asset-accent" d="M57 58h26v5H57z"/><path class="dbs-asset-limb" d="M28 67 10 96m102-29 18 29M49 123l-7 32m49-32 7 32M70 18V5"/></svg>',
            'alien'=>'<svg class="'.$class.'" viewBox="0 0 140 170" aria-hidden="true" focusable="false"><ellipse class="dbs-asset-head" cx="70" cy="48" rx="42" ry="38"/><ellipse class="dbs-asset-eye" cx="53" cy="48" rx="9" ry="14"/><ellipse class="dbs-asset-eye" cx="87" cy="48" rx="9" ry="14"/><path class="dbs-asset-body" d="M28 105c8-22 23-33 42-33s34 11 42 33l8 42H20z"/><path class="dbs-asset-limb" d="M39 106 13 130m88-24 26 24M57 143l-3 20m32-20 3 20"/><path class="dbs-asset-accent" d="M55 101h30v15H55z"/></svg>',
            'rocket'=>'<svg class="'.$class.'" viewBox="0 0 140 180" aria-hidden="true" focusable="false"><path class="dbs-asset-body" d="M70 8c32 20 43 55 29 98H41C27 63 38 28 70 8z"/><circle class="dbs-asset-eye" cx="70" cy="65" r="15"/><path class="dbs-asset-limb" d="M42 86 18 105m80-19 24 19"/><path class="dbs-asset-accent" d="M52 106h36l-7 29H59z"/><path class="dbs-asset-flame" d="M54 135c4 21 12 32 16 37 4-5 12-16 16-37z"/></svg>',
        ];
        return $svg[$asset]??$svg['woman'];
    }
    private function visible(array $s): bool {
        if($this->fallback&&(($s['audience']??'all')!=='all'||!empty($s['start'])||!empty($s['end'])||!empty($s['visibility']))){return false;}
        return DisplayRules::visible($s,$this->post_id);
    }
    private function style_attributes(array $s): array {
        $css='';$cls='';$attrs='';
        if(!empty($s['hideTablet'])){$cls.=' dbs-hide-tablet';}
        foreach(['Tablet','Mobile'] as $device){
            $lower=strtolower($device);$align=$s['align'.$device]??'inherit';if($align!=='inherit'){$cls.=' dbs-align-'.$lower.'-'.$align;}
            foreach(['Top','Right','Bottom','Left'] as $side){$value=$s['padding'.$side.$device]??-1;if($value>=0){$css.='--dbs-pad-'.strtolower($side).'-'.$lower.':'.$value.'px;';$cls.=' dbs-pad-'.strtolower($side).'-'.$lower;}}
            if(($s['space'.$device]??-1)>=0){$css.='--dbs-space-'.$lower.':'.$s['space'.$device].'px;';$cls.=' dbs-space-'.$lower;}
        }
        foreach(['Top','Right','Bottom','Left'] as $side){$key='padding'.$side;if(in_array($key,$s['layoutOverrides']??[],true)&&empty($s[$key])){$css.='padding-'.strtolower($side).':0px;';}}
        foreach(['marginTop'=>'margin-top','maxWidth'=>'max-width','minHeight'=>'min-height'] as $key=>$property){if(!empty($s[$key])){$css.=$property.':'.$s[$key].'px;';}}
        if(($s['opacity']??100)<100){$css.='opacity:'.($s['opacity']/100).';';}
        if(!empty($s['rotate'])){$css.='rotate:'.$s['rotate'].'deg;';}
        if(!empty($s['sticky'])){$cls.=' dbs-sticky';$css.='--dbs-sticky-top:'.$s['stickyTop'].'px;';}
        if(!empty($s['zIndex'])){$css.='z-index:'.$s['zIndex'].';position:relative;';}
        if(($s['hover']??'none')!=='none'){$cls.=' dbs-hover-'.$s['hover'];}
        if(($s['animation']??'none')!=='none'&&!$this->preview){$attrs.=' data-dbs-reveal="'.esc_attr($s['animation']).'"';$css.='--dbs-duration:'.$s['duration'].'ms;--dbs-delay:'.$s['delay'].'ms;';}
        if(!empty($s['cssClass'])){$cls.=' '.$s['cssClass'];}if(!empty($s['customCSS'])){$css.=$s['customCSS'].';';}
        return ['css'=>$css,'class'=>$cls,'attributes'=>$attrs];
    }
    private function shape(string $type): string {
        $paths=['wave'=>'M0 50 Q250 100 500 50 T1000 50 V100 H0 Z','triangle'=>'M0 0 L500 100 L1000 0 V100 H0 Z','curve'=>'M0 0 Q500 150 1000 0 V100 H0 Z'];
        return isset($paths[$type])?'<svg class="dbs-shape-divider" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="'.$paths[$type].'"></path></svg>':'';
    }
    private function interaction_attributes(string $type,string $node): string {
        return ' data-source-chain="'.esc_attr(wp_json_encode($this->source_chain)).'" data-dbs-'.$type.' data-nonce="'.esc_attr(is_user_logged_in()?wp_create_nonce('wp_rest'):'').'" data-post="'.$this->source_id.'" data-node="'.esc_attr($node).'" data-endpoint="'.esc_url(rest_url('digiter-builder/v1/interactions')).'" data-preview="'.($this->preview?'1':'0').'"';
    }
    private function quiz(array $p,string $id,string $node): string {
        $questions=[];
        foreach(array_slice($p['questions'],0,20) as $sourceIndex=>$question){
            $options=array_slice($this->lines((string)$question['options']),0,12);
            if(trim((string)$question['question'])===''||count($options)<2){continue;}
            $questions[]=['question'=>$question['question'],'options'=>$options,'sourceIndex'=>$sourceIndex];
        }
        if(!$questions){return $this->empty('Add at least one quiz question with two answers.');}
        $h='<form class="dbs-quiz dbs-interaction dbs-quiz-'.esc_attr($p['style']).'"'.$this->interaction_attributes('quiz',$node).' data-layout="'.esc_attr($p['layout']).'" data-shuffle="'.esc_attr($p['shuffle']).'">';
        if($p['title']){$h.='<h3>'.$this->text($p['title']).'</h3>';}if($p['intro']){$h.='<p class="dbs-interaction-intro">'.$this->text($p['intro']).'</p>';}
        $h.='<p class="dbs-quiz-progress" data-quiz-progress aria-live="polite"></p><div data-quiz-questions>';
        foreach($questions as $i=>$question){$h.='<fieldset data-quiz-source="'.$question['sourceIndex'].'" data-quiz-question="'.$i.'"><legend><span>'.($i+1).'.</span> '.$this->text($question['question']).'</legend><div class="dbs-choice-list">';
            foreach($question['options'] as $j=>$option){$input='dbs-quiz-'.sanitize_html_class($id).'-'.$i.'-'.$j;$h.='<label for="'.esc_attr($input).'" data-quiz-option><input id="'.esc_attr($input).'" type="radio" name="q'.$i.'" value="'.$j.'"><span>'.$this->text($option).'</span></label>';}
            $h.='</div></fieldset>';}
        $review_title='dbs-quiz-review-title-'.sanitize_html_class($id);
        $h.='</div><div class="dbs-interaction-actions"><button type="button" class="dbs-button dbs-quiz-back" data-quiz-back hidden><span class="dbs-button-label">'.esc_html__('Back','digiter-builder-lite').'</span></button><button type="button" class="dbs-button dbs-quiz-next" data-quiz-next hidden><span class="dbs-button-label">'.esc_html__('Next','digiter-builder-lite').'</span></button><button type="submit" class="dbs-button" data-quiz-submit><span class="dbs-button-label">'.$this->text($p['button']).'</span></button><button type="button" class="dbs-button dbs-button-outline" data-quiz-retry hidden><span class="dbs-button-label">'.$this->text($p['retryLabel']).'</span></button></div><div class="dbs-interaction-status" data-interaction-status role="status" aria-live="polite" aria-atomic="true" tabindex="-1"></div><section class="dbs-quiz-review-region" data-quiz-review aria-labelledby="'.esc_attr($review_title).'" hidden><h4 id="'.esc_attr($review_title).'">'.esc_html__('Answer review','digiter-builder-lite').'</h4><ol class="dbs-quiz-review" data-quiz-review-list></ol></section></form>';
        return $h;
    }
    private function interaction_allowed(): bool {
        return $this->interaction_context && ($this->preview || PostTypes::public_source($this->source_id,$this->source_chain));
    }
    private function poll(array $p,string $id,string $node): string {
        $options=[];foreach($p['options'] as $sourceIndex=>$option){if(trim((string)($option['label']??''))!==''){$option['sourceIndex']=$sourceIndex;$options[]=$option;}if(count($options)>=12){break;}}
        if(count($options)<2){return $this->empty('Add at least two poll choices.');}
        $closed=$p['closes']&&time()>=strtotime($p['closes']);
        $h='<form class="dbs-poll dbs-interaction dbs-poll-'.esc_attr($p['style']).'"'.$this->interaction_attributes('poll',$node).' data-results="'.esc_attr($p['results']).'">';
        if($p['title']){$h.='<h3>'.$this->text($p['title']).'</h3>';}$h.='<fieldset'.($closed?' disabled':'').'><legend>'.$this->text($p['question']).'</legend><div class="dbs-choice-list">';
        foreach($options as $i=>$option){$input='dbs-poll-'.sanitize_html_class($id).'-'.$i;$h.='<label for="'.esc_attr($input).'" data-poll-source="'.$option['sourceIndex'].'" data-poll-option><input id="'.esc_attr($input).'" type="radio" name="choice" value="'.$i.'"><span>'.$this->text($option['label']).'</span><span class="dbs-poll-bar" aria-hidden="true"><i></i></span><small data-poll-result></small></label>';}
        $h.='</div></fieldset><p class="dbs-poll-summary" data-poll-total role="status" aria-live="polite" aria-atomic="true"></p><div class="dbs-interaction-actions"><button type="submit" class="dbs-button" data-poll-submit'.($closed?' disabled':'').'><span class="dbs-button-label">'.$this->text($p['button']).'</span></button></div><div class="dbs-interaction-status" data-interaction-status'.($closed?' data-result="closed"':'').' role="status" aria-live="polite" aria-atomic="true" tabindex="-1">'.($closed?$this->text($p['closedMessage']):'').'</div></form>';
        return $h;
    }
    private function video(string $url): string {
        if (!$url) { return $this->empty('Add a video URL'); }
        $host=strtolower((string)wp_parse_url($url,PHP_URL_HOST)); $path=(string)wp_parse_url($url,PHP_URL_PATH);$src='';
        if (in_array($host,['youtube.com','www.youtube.com','m.youtube.com','youtu.be'],true)) {
            parse_str((string)wp_parse_url($url,PHP_URL_QUERY),$q);$id=$host==='youtu.be'?trim($path,'/'):($q['v']??basename($path));
            if (is_string($id) && preg_match('/^[a-zA-Z0-9_-]{11}$/D',$id)) { $src='https://www.youtube-nocookie.com/embed/'.$id; }
        } elseif (in_array($host,['vimeo.com','www.vimeo.com','player.vimeo.com'],true) && preg_match('/\/(\d+)\/?$/D',$path,$m)) { $src='https://player.vimeo.com/video/'.$m[1]; }
        if($src) { return '<div class="dbs-video"><iframe src="'.esc_url($src).'" title="Video player" loading="lazy" allow="fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>'; }
        if(preg_match('/\.(mp4|webm|ogg)$/i',$path)) { return '<video controls preload="metadata" src="'.esc_url($url).'" class="dbs-native-video"></video>'; }
        return '<a href="'.esc_url($url).'">'.esc_html__('Open video','digiter-builder-lite').'</a>';
    }
    private function post_excerpt(\WP_Post $post): string {
        // Avoid the_content filters here: during a main-loop render they can re-enter this page's builder.
        $text=trim($post->post_excerpt);
        if(''===$text){$text=strip_shortcodes($post->post_content);}
        return wp_trim_words(wp_strip_all_tags($text),28);
    }
    public function query_fragment(array $node): string {return in_array($node['type'],['posts','loop'],true)?$this->node($node):'';}
    private function posts(array $p,string $node=''): string {
        $q=($p['source']??'custom')==='current-query'&&!$this->preview?$GLOBALS['wp_query']:ContentQuery::query($p,$this->post_id);$interactive=($p['source']??'custom')==='custom'&&!$this->fallback&&$this->interaction_allowed();$more=$interactive&&ContentQuery::has_more($p,$q);$align=$this->text_align_class($p['textAlign']??'left');$h='<section class="dbs-posts dbs-posts-'.esc_attr($p['layout']??'grid').' '.$align.'"'.($interactive?ContentQuery::attributes($p,$this->source_id,$node,$this->preview,$more,$this->source_chain):'').'>'.($p['title']?'<h2 class="dbs-heading">'.$this->text($p['title']).'</h2>':'').($interactive?ContentQuery::controls($p):'').'<div data-dbs-query-items class="dbs-grid dbs-cols-'.(int)$p['columns'].'">';
        foreach(($q->posts??[]) as $post) { if($post->post_status!=='publish'||post_password_required($post)){continue;} $h.='<article><a href="'.esc_url(get_permalink($post)).'">'.get_the_post_thumbnail($post,'medium_large',['loading'=>'lazy']).'<div><time datetime="'.esc_attr(get_the_date('c',$post)).'">'.$this->text(get_the_date('',$post)).'</time><h3>'.$this->text(get_the_title($post)).'</h3>'.('yes'===($p['excerpt']??'no')?'<p class="dbs-post-excerpt">'.$this->text($this->post_excerpt($post)).'</p>':'').'</div></a></article>'; }
        if(!$q->posts){$h.='<p class="dbs-query-empty">No matching content.</p>';}return $h.'</div>'.($interactive?ContentQuery::tail($p,$more):'').'</section>';
    }
}
