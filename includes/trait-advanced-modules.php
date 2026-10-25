<?php
namespace Digiter\BuilderStudio;
defined('ABSPATH') || exit;

/** Original renderers. Third-party engines are never embedded or activated. */
trait AdvancedModules {
    private static array $embedding = [];

    private function advanced(array $n): string {
        $p=$n['props']; $id='dbs-x-'.$n['id']; $h=''; $audioStyle=$n['style']['audio']??[];
        if(array_key_exists('items',$p)&&is_array($p['items'])&&!$p['items']){return $this->empty('Add items in the Content panel');}
        switch ($n['type']) {
            case 'mega-menu':
                $h='<nav class="dbs-mega-menu" data-dbs-mega aria-label="'.esc_attr($p['label']).'"><ul>';
                foreach($p['items'] as $i=>$item){$panel=$id.'-'.$i;$body=$item['template']?$this->advanced(['id'=>$n['id'].'-menu-'.$i,'type'=>'reusable','props'=>['postId'=>(int)$item['template']]]):'';
                    $h.='<li>'.($item['url']?'<a href="'.esc_url($item['url']).'">'.$this->text($item['label']).'</a>':(!$body?'<span>'.$this->text($item['label']).'</span>':''));
                    if($body){$h.='<button type="button" data-mega-toggle aria-controls="'.$panel.'" aria-expanded="false"'.($item['url']?' aria-label="'.esc_attr($item['label'].' submenu').'"':'').'>'.($item['url']?'⌄':$this->text($item['label']).' ⌄').'</button><div class="dbs-mega-panel" id="'.$panel.'" hidden>'.$body.'</div>';}$h.='</li>';
                }return $h.'</ul></nav>';
            case 'woo-mini-cart':
                if(!class_exists('WooCommerce')){return $this->empty('Activate WooCommerce to use this module');}if($this->fallback){return '';}
                if(!$this->preview){wp_enqueue_script('wc-cart-fragments');wp_enqueue_script('wc-add-to-cart');}
                return '<div data-dbs-mini-cart data-dbs-modal data-trigger="click"><button class="dbs-button" type="button" data-modal-open aria-haspopup="dialog" aria-controls="'.$id.'"><span class="dbs-button-label">'.$this->text($p['label']).' <span class="dbs-cart-count" aria-live="polite"></span></span></button><dialog id="'.$id.'" class="dbs-public-dialog dbs-offcanvas dbs-offcanvas-right" aria-labelledby="'.$id.'-title"><button type="button" class="dbs-close-control dbs-dialog-close" data-modal-close aria-label="Close"><svg class="dbs-close-icon" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg></button><h2 id="'.$id.'-title">'.$this->text($p['title']).'</h2><div class="widget_shopping_cart"><div class="widget_shopping_cart_content"></div></div><a href="'.esc_url(wc_get_cart_url()).'">'.$this->text($p['label']).'</a></dialog></div>';
            case 'data-repeater':
                $ref=(int)$p['template'];if(!$ref||$ref===$this->source_id||isset(self::$embedding[$ref])||count(self::$embedding)>=3||get_post_status($ref)!=='publish'||post_password_required($ref)){return $this->empty('Choose a published card template');}
                $rows=DynamicData::public_meta($this->post_id,$p['metaKey'],true);if(!is_array($rows)){return $this->empty('The public repeater is empty or unavailable');}$doc=Document::clean(json_decode(get_post_meta($ref,'_digibl_published',true),true));if(is_wp_error($doc)){return '';}
                self::$embedding[$ref]=true;try{foreach(array_slice($rows,0,(int)$p['count']) as $i=>$row){if(!is_array($row)){continue;}$copy=$doc;$prefix='d'.substr(hash('sha256',$n['id'].'-'.$i),0,12);$copy['nodes']=Document::scope_nodes($copy['nodes'],$prefix);$h.='<article>'.(new self($this->preview,$this->post_id,$this->fallback,$ref,$row,false))->render($copy).'</article>';}}finally{unset(self::$embedding[$ref]);}return $this->card_grid($h,$p['columns']);
            case 'builder-template':
                $ref=(int)$p['template'];$tag=$p['provider']==='beaver'?'fl_builder_insert_layout':'elementor-template';
                if($this->preview){return '<div class="dbs-integration-preview">'.$this->text($p['provider']).' · Template #'.$ref.'<p>'.(shortcode_exists($tag)?'Source builder available. Public rendering uses its original modules and assets.':'Activate the source builder and its required add-ons.').'</p></div>';}
                if($this->fallback||!$ref||$ref===$this->post_id||isset(self::$embedding[$ref])||count(self::$embedding)>=3||get_post_status($ref)!=='publish'||post_password_required($ref)||!shortcode_exists($tag)){return '';}
                if($p['provider']==='beaver'&&!get_post_meta($ref,'_fl_builder_enabled',true)){return '';}
                if($p['provider']==='elementor'&&get_post_type($ref)!=='elementor_library'){return '';}
                self::$embedding[$ref]=true;try{$h=do_shortcode('['.$tag.' id="'.$ref.'"]');}finally{unset(self::$embedding[$ref]);}return '<div class="dbs-builder-template">'.$h.'</div>';
            case 'lottie':
                if($this->fallback){return '';}

                if(!$p['animation']){return $this->empty('Paste valid vector Lottie JSON without expressions or external assets');}
                return '<div class="dbs-lottie" style="max-width:'.$p['width'].'px" data-dbs-lottie data-player="'.esc_url(DIGIBL_URL.'assets/vendor/lottie-light-5.13.0.min.js').'" data-loop="'.$p['loop'].'" data-speed="'.$p['speed'].'" data-trigger="'.$p['trigger'].'"><div data-lottie-canvas role="img" aria-label="'.esc_attr($p['label']).'"></div><script type="application/json" data-lottie-json>'.$p['animation'].'</script><button type="button" data-lottie-play class="dbs-button"><span class="dbs-button-label">Play / pause</span></button><span data-lottie-status role="status"></span></div>';
            case 'site-logo':
                $logo=(int)get_theme_mod('custom_logo');$h=$logo?wp_get_attachment_image($logo,'full',false,['class'=>'dbs-site-logo']):$this->text(get_bloginfo('name'));
                return '<a class="dbs-site-logo-link" style="max-width:'.$p['width'].'px" href="'.esc_url(home_url('/')).'">'.$h.'</a>';
            case 'post-author':
                $post=get_post($this->post_id);if(!$post){return $this->empty('Author of the current post');}$author=(int)$post->post_author;
                return '<aside class="dbs-post-author">'.('yes'===$p['avatar']?get_avatar($author,80):'').'<div><a href="'.esc_url(get_author_posts_url($author)).'">'.$this->text(get_the_author_meta('display_name',$author)).'</a>'.('yes'===$p['bio']?'<p>'.$this->text(get_the_author_meta('description',$author)).'</p>':'').'</div></aside>';
            case 'post-comments':
                if($this->preview||$this->fallback){return $this->empty('WordPress comments appear on the published page');}
                if(!$this->post_id||post_password_required($this->post_id)){return '';}
                $comments=get_comments(['post_id'=>$this->post_id,'status'=>'approve','number'=>(int)$p['count'],'order'=>'ASC','type'=>'comment']);
                foreach($comments as $comment){$h.='<li><strong>'.$this->text($comment->comment_author).'</strong><div>'.wpautop(wp_kses_post($comment->comment_content)).'</div></li>';}
                $h='<section class="dbs-comments"><ol>'.$h.'</ol>';
                if('yes'===$p['form']&&comments_open($this->post_id)){ob_start();comment_form([],$this->post_id);$h.=ob_get_clean();}return $h.'</section>';
            case 'sidebar':
                if($this->preview){return $this->empty('Widget area: '.$p['sidebar']);}if($this->fallback||!is_active_sidebar($p['sidebar'])){return '';}
                ob_start();dynamic_sidebar($p['sidebar']);return '<aside class="dbs-widget-area">'.ob_get_clean().'</aside>';
            case 'reusable-block':
                if($this->preview){return $this->empty('WordPress synced pattern #'.(int)$p['block']);}if($this->fallback){return '';}
                $block=get_post((int)$p['block']);if(!$block||$block->post_type!=='wp_block'||$block->post_status!=='publish'||post_password_required($block)){return '';}
                return do_blocks($block->post_content);
            case 'registration':
                if(!get_option('users_can_register')){return $this->empty('Enable WordPress membership registration to display this link');}
                return $this->button($p['label'],wp_registration_url());
            case 'payment':
                if('stripe-link'===$p['provider']){$parts=wp_parse_url($p['url']);$url=($parts['scheme']??'')==='https'&&($parts['host']??'')==='buy.stripe.com'&&!isset($parts['user'])?$p['url']:'';}
                else{$url=is_email($p['merchant'])&&$p['amount']>0?'https://www.paypal.com/cgi-bin/webscr?'.http_build_query(['cmd'=>'_xclick','business'=>$p['merchant'],'item_name'=>$p['item'],'amount'=>number_format($p['amount'],2,'.',''),'currency_code'=>$p['currency'],'no_shipping'=>1]):'';}
                return $url?$this->button($p['label'],$url):$this->empty('Configure a payment recipient and amount, or a Stripe payment link');
            case 'woo-product-field':return $this->product_component($p);
            case 'table-search':
                $headers=array_slice($this->lines($p['headers']),0,12);$h='<div data-dbs-table><label for="'.$id.'">'.$this->text($p['search']).'</label><input id="'.$id.'" type="search" data-table-search><div class="dbs-table-wrap"><table class="dbs-table"><caption>'.$this->text($p['caption']).'</caption><thead><tr>';
                foreach($headers as $i=>$label){$h.='<th scope="col" aria-sort="none"><button type="button" data-table-sort="'.$i.'">'.$this->text($label).' ↕</button></th>';}$h.='</tr></thead><tbody>';
                foreach(array_slice($this->lines($p['rows']),0,100) as $row){$cells=explode('|',$row);$h.='<tr>';foreach($headers as $i=>$unused){$h.='<td>'.$this->text(trim($cells[$i]??'')).'</td>';}$h.='</tr>';}
                return $h.'</tbody></table></div><span role="status" data-table-status></span></div>';
            case 'post-content':
                if($this->source_id===$this->post_id||$this->fallback){return $this->empty('Original page content appears when this single template is assigned');}
                $post=get_post($this->post_id);if(!$post){return $this->empty('Choose a single post preview');}
                if(post_password_required($post)){return get_the_password_form($post);}
                $managed=Document::clean(json_decode(get_post_meta($post->ID,'_digibl_published',true),true));
                if(!is_wp_error($managed)){return (new self($this->preview,$post->ID,$this->fallback,$post->ID,[],$this->interaction_context))->render($managed);}
                $saved=$GLOBALS['post']??null;$GLOBALS['post']=$post;
                try{$h=apply_filters('the_content',$post->post_content);}finally{$GLOBALS['post']=$saved;}
                return '<div class="dbs-original-content">'.$h.'</div>';
            case 'featured-image':
                $h=get_the_post_thumbnail($this->post_id,$p['size'],['loading'=>'lazy','class'=>'dbs-img']);
                return $h?('yes'===$p['link']?'<a href="'.esc_url(get_permalink($this->post_id)).'">'.$h.'</a>':$h):$this->empty('Featured image of the current post');
            case 'archive-info':
                $title=is_search()?'Search results: '.get_search_query():(is_home()?get_the_title(get_option('page_for_posts')):get_the_archive_title());
                return '<header class="dbs-archive-header"><h1>'.$this->text(wp_strip_all_tags($title?:'Posts')).'</h1>'.('yes'===$p['description']?wp_kses_post(get_the_archive_description()):'').'</header>';
            case 'pagination':
                if($this->preview){return '<nav class="dbs-pagination-preview" aria-label="Pagination">← 1 · 2 · 3 →</nav>';}
                return get_the_posts_pagination(['mid_size'=>2,'prev_text'=>'←','next_text'=>'→']);
            case 'loop':
                $inline=!empty($n['children']);$ref=(int)$p['template'];
                if($inline){$doc=Document::blank();$doc['settings']=array_merge($doc['settings'],$this->layout_settings);$doc['settings']['component']=null;$doc['nodes']=$n['children'];}
                else{
                    if(!$ref||$ref===$this->source_id||isset(self::$embedding[$ref])||count(self::$embedding)>=3||get_post_status($ref)!=='publish'||get_post_type($ref)!=='digibl_template'){return $this->empty('Choose a published loop template or add an inline card');}
                    $doc=Document::clean(json_decode(get_post_meta($ref,'_digibl_published',true),true));if(is_wp_error($doc)){return '';}
                }
                $query=$p['source']==='current-query'&&!$this->preview?$GLOBALS['wp_query']:ContentQuery::query($p,$this->post_id);
                if(!$inline){self::$embedding[$ref]=true;}
                try{
                    foreach($query->posts as $i=>$post){
                        if($post->post_status!=='publish'||post_password_required($post)){continue;}
                        $copy=$doc;$editable=$this->preview&&$inline&&$i===0;
                        if(!$editable){$copy['nodes']=Document::scope_nodes($copy['nodes'],'l'.substr(hash('sha256',$n['id'].'-'.$post->ID),0,8));}
                        $card=(new self($this->preview,$post->ID,$this->fallback,$inline?$this->source_id:$ref,[],false))->render($copy);
                        if($this->preview&&!$editable){$card=preg_replace('/ data-dbs-(?:node|row|column|image-drop)="[^"]*"/','',$card);}
                        $h.='<article class="dbs-loop-card"'.($editable?' data-dbs-loop-editable="1"':'').'>'.$card.'</article>';
                    }
                    if(!$h&&$this->preview&&$inline){$h='<article class="dbs-loop-card">'.(new self(true,$this->post_id,false,$this->source_id,[],false))->render($doc).'</article>';}
                }finally{if(!$inline){unset(self::$embedding[$ref]);}}
                $interactive=$p['source']==='custom'&&!$this->fallback&&$this->interaction_allowed();$more=$interactive&&ContentQuery::has_more($p,$query);
                return '<section class="dbs-post-loop"'.($interactive?ContentQuery::attributes($p,$this->source_id,$n['_sourceId']??$n['id'],$this->preview,$more,$this->source_chain):'').'>'.($interactive?ContentQuery::controls($p):'').'<div data-dbs-query-items class="dbs-grid dbs-cols-'.(int)$p['columns'].'">'.($h?:'<p class="dbs-query-empty">No matching content.</p>').'</div>'.($interactive?ContentQuery::tail($p,$more):'').'</section>';
            case 'button-group':
                foreach($p['items'] as $r){$h.=$this->button($r['label'],$r['url'],$r['variant'],['allowEmptyUrl'=>true,'icon'=>$r['icon']??'none','iconPosition'=>$r['iconPosition']??'after','iconColor'=>$r['iconColor']??'','iconSize'=>$r['iconSize']??0,'audio'=>$audioStyle,'audioEnabled'=>$r['audioEnabled']??'no','audioEffect'=>$r['audioEffect']??'none','audioVolume'=>$r['audioVolume']??55,'audioCooldown'=>$r['audioCooldown']??180,'audioRepeat'=>$r['audioRepeat']??'always']);}
                return '<div class="dbs-button-group dbs-direction-'.$p['direction'].'">'.$h.'</div>';
            case 'icon':
                $h='<span class="dbs-symbol"'.($p['label']?' role="img" aria-label="'.esc_attr($p['label']).'"':' aria-hidden="true"').' style="font-size:'.$p['size'].'px">'.Icons::symbol($p['symbol']).'</span>';
                return $p['url']?'<a href="'.esc_url($p['url']).'">'.$h.'</a>':$h;
            case 'icon-list':
                foreach($p['items'] as $r){$h.='<li><span aria-hidden="true">'.Icons::symbol($r['symbol']).'</span>'.'<span class="dbs-icon-list-text">'.($r['url']?'<a href="'.esc_url($r['url']).'">'.$this->text($r['text']).'</a>':$this->text($r['text'])).'</span>'.'</li>';}
                return '<ul class="dbs-icon-list">'.$h.'</ul>';
            case 'callout':
                return '<aside class="dbs-callout dbs-direction-'.$p['layout'].' '.$this->text_align_class($p['textAlign']??'left').'">'.($p['image']['url']?$this->image($p['image']):'').'<div><h2>'.$this->text($p['title']).'</h2><div class="dbs-callout-copy">'.$this->rich($p['content']).'</div>'.$this->action($p,$audioStyle).'</div></aside>';
            case 'dual-heading':
                return '<'.$p['level'].' class="dbs-heading"><span class="dbs-heading-before">'.$this->text($p['before']).'</span> <span class="dbs-accent">'.$this->text($p['accent']).'</span> <span class="dbs-heading-after">'.$this->text($p['after']).'</span></'.$p['level'].'>';
            case 'animated-heading':
                $words=array_slice($this->lines($p['words']),0,30);
                return '<h2 class="dbs-heading"><span class="dbs-heading-before">'.$this->text($p['before']).'</span> <span class="dbs-accent" data-dbs-words="'.esc_attr(wp_json_encode($words)).'" data-interval="'.$p['interval'].'"><span class="dbs-visually-hidden">'.$this->text(implode(', ',$words)).'</span><span aria-hidden="true" data-word>'.$this->text($words[0]??'').'</span></span> <span class="dbs-heading-after">'.$this->text($p['after']).'</span></h2>';
            case 'testimonials':
                foreach($p['items'] as $r){$h.='<figure class="dbs-card dbs-testimonial"><blockquote>'.$this->text($r['quote']).'</blockquote><figcaption>'.($r['image']['url']?$this->image($r['image']):'').'<strong>'.$this->text($r['name']).'</strong><span>'.$this->text($r['role']).'</span>'.($r['rating']?'<span aria-label="'.esc_attr($r['rating'].' / 5').'">'.str_repeat('★',(int)round($r['rating'])).'</span>':'').'</figcaption></figure>';}
                return ($p['title']?'<h2>'.$this->text($p['title']).'</h2>':'').$this->card_grid($h,$p['columns']);
            case 'team':
                foreach($p['items'] as $r){$h.='<article class="dbs-card dbs-team">'.$this->image($r['image']).'<h3>'.($r['url']?'<a href="'.esc_url($r['url']).'">'.$this->text($r['name']).'</a>':$this->text($r['name'])).'</h3><strong>'.$this->text($r['role']).'</strong><p>'.$this->text($r['bio']).'</p></article>';}
                return $this->card_grid($h,$p['columns']);
            case 'logo-grid':
                foreach($p['items'] as $r){$image=$r['image'];$image['fit']='contain';$h.='<div class="dbs-logo">'.($r['url']?'<a href="'.esc_url($r['url']).'">'.$this->image($image).'</a>':$this->image($image)).'</div>';}
                return '<div class="dbs-logo-grid'.('yes'===$p['grayscale']?' dbs-grayscale':'').'">'.$this->card_grid($h,$p['columns']).'</div>';
            case 'slider':
                foreach($p['items'] as $r){$r['image']['ratio']=$p['height'];$h.='<article class="dbs-slide">'.$this->image($r['image']).'<div class="dbs-slide-copy"><h3>'.$this->text($r['title']).'</h3><div class="dbs-slide-text">'.$this->rich($r['content']).'</div>'.$this->button($r['label'],$r['url']).'</div></article>';}
                return $this->carousel($h,$id,$p['autoplay']);
            case 'image-carousel':
                foreach($p['images'] as $img){$h.='<div class="dbs-slide"><a href="'.esc_url($img['url']).'" data-dbs-lightbox>'.$this->image($img).'</a></div>';}
                return $this->carousel($h,$id,$p['autoplay'],(int)$p['columns']);
            case 'filter-gallery':
                $cats=[];foreach($p['items'] as $index=>$r){if($r['category']!==''){$cats[$r['category']][]=$index;}$h.='<figure class="dbs-filter-item" data-category="'.esc_attr($r['category']).'"><a href="'.esc_url($r['image']['url']).'" data-dbs-lightbox>'.$this->image($r['image']).'</a></figure>';}
                $buttons='<button type="button" data-filter="" aria-pressed="true">'.$this->text($p['all']).'</button>';foreach($cats as $cat=>$indices){$buttons.='<button type="button" data-filter-index="'.implode(' ',$indices).'" data-filter="'.esc_attr($cat).'" aria-pressed="false">'.$this->text($cat).'</button>';}
                return '<div data-dbs-filter><div class="dbs-filter-controls" role="group" aria-label="Gallery filters">'.$buttons.'</div>'.$this->card_grid($h,$p['columns']).'<span class="dbs-visually-hidden" data-filter-status role="status"></span></div>';
            case 'image-compare':
                if(!$p['before']['url']||!$p['after']['url']){return $this->empty('Choose both comparison images');}
                $p['before']['ratio']='16/9';$p['after']['ratio']='16/9';
                return '<div class="dbs-compare" data-dbs-compare style="--dbs-compare:'.$p['position'].'%"><div class="dbs-compare-base">'.$this->image($p['after']).'</div><div class="dbs-compare-overlay">'.$this->image($p['before']).'</div><span class="dbs-compare-before">'.$this->text($p['beforeLabel']).'</span><span class="dbs-compare-after">'.$this->text($p['afterLabel']).'</span></div><label class="dbs-compare-label" for="'.$id.'">'.$this->text($p['beforeLabel'].' / '.$p['afterLabel']).'</label><input id="'.$id.'" class="dbs-compare-range" data-dbs-compare-range type="range" min="0" max="100" value="'.$p['position'].'">';
            case 'hotspot':
                foreach($p['items'] as $i=>$r){$h.='<details class="dbs-hotspot" style="left:'.$r['x'].'%;top:'.$r['y'].'%"><summary aria-label="'.esc_attr($r['title']?:'Point '.($i+1)).'">'.($i+1).'</summary><div><strong>'.$this->text($r['title']).'</strong><div class="dbs-hotspot-copy">'.$this->rich($r['content']).'</div></div></details>';}
                return '<div class="dbs-hotspots">'.$this->image($p['image']).$h.'</div>';
            case 'flipbox':
                return '<details class="dbs-flipbox"><summary>'.($p['image']['url']?$this->image($p['image']):'').'<strong>'.$this->text($p['title']).'</strong><span class="dbs-flip-front">'.$this->text(wp_strip_all_tags($p['front'])).'</span><span class="dbs-button"><span class="dbs-button-label">'.$this->text($p['toggle']).'</span></span></summary><div class="dbs-flip-back"><div class="dbs-flip-copy">'.$this->rich($p['back']).'</div>'.$this->button($p['label'],$p['url']).'</div></details>';
            case 'image-panels':
                foreach($p['items'] as $r){$h.='<article class="dbs-image-panel">'.$this->image($r['image']).'<div><h3>'.($r['url']?'<a href="'.esc_url($r['url']).'">'.$this->text($r['title']).'</a>':$this->text($r['title'])).'</h3><p>'.$this->text($r['text']).'</p></div></article>';}
                return $this->card_grid($h,$p['columns']);
            case 'business-hours':
                foreach($p['items'] as $r){$h.='<div><dt>'.$this->text($r['day']).'</dt><dd>'.$this->text($r['hours']).'</dd></div>';}
                return '<section class="dbs-business-hours"><h3>'.$this->text($p['title']).'</h3><dl>'.$h.'</dl><p>'.$this->text($p['note']).'</p></section>';
            case 'price-list':
                foreach($p['items'] as $r){$h.='<li>'.($r['image']['url']?$this->image($r['image']):'').'<div><h4>'.$this->text($r['title']).'</h4><p>'.$this->text($r['description']).'</p></div><strong>'.$this->text($r['price']).'</strong></li>';}
                return '<h3>'.$this->text($p['title']).'</h3><ul class="dbs-price-list">'.$h.'</ul>';
            case 'coupon':
                return '<aside class="dbs-coupon"><h3>'.$this->text($p['title']).'</h3><p>'.$this->text($p['description']).'</p><code>'.$this->text($p['code']).'</code><button type="button" class="dbs-button" data-dbs-copy="'.esc_attr($p['code']).'"><span class="dbs-button-label">'.$this->text($p['copy']).'</span></button><span role="status" class="dbs-copy-status"></span>'.$this->button($p['label'],$p['url']).'</aside>';
            case 'download':
                return $this->button($p['label'],$p['url']).($p['description']?'<p>'.$this->text($p['description']).'</p>':'');
            case 'search':
                return '<form role="search" class="dbs-search" method="get" action="'.esc_url(home_url('/')).'"><label for="'.$id.'">'.$this->text($p['label']).'</label><div><input id="'.$id.'" name="s" type="search" required>'.('any'!==$p['postType']?'<input type="hidden" name="post_type" value="'.$p['postType'].'">':'').'<button class="dbs-button" type="submit"><span class="dbs-button-label">'.$this->text($p['button']).'</span></button></div></form>';
            case 'nav-menu':
                if(!$p['menu']){return $this->empty('Choose a WordPress menu ID');}
                $menu=wp_nav_menu(['menu'=>(int)$p['menu'],'echo'=>false,'fallback_cb'=>false,'container'=>false,'menu_class'=>'dbs-menu-list','menu_id'=>$id.'-list','depth'=>4]);
                if(!$menu){return $this->empty('The selected menu is unavailable');}
                return '<nav class="dbs-navigation dbs-nav-'.$p['layout'].'" aria-label="'.esc_attr($p['label']).'" data-dbs-menu data-submenus="'.$p['submenu'].'"><button type="button" class="dbs-menu-toggle" aria-expanded="false" aria-controls="'.$id.'-list">'.$this->text($p['toggle']).'</button>'.$menu.'</nav>';
            case 'breadcrumbs':
                $parts=['<a href="'.esc_url(home_url('/')).'">'.$this->text($p['home']).'</a>'];
                foreach(array_reverse(get_post_ancestors($this->post_id)) as $parent){if(get_post_status($parent)==='publish'&&!post_password_required($parent)){$parts[]='<a href="'.esc_url(get_permalink($parent)).'">'.$this->text(get_the_title($parent)).'</a>';}}
                if($this->post_id){$parts[]='<span aria-current="page">'.$this->text(get_the_title($this->post_id)).'</span>';}
                return '<nav class="dbs-breadcrumbs" aria-label="Breadcrumb">'.implode('<span aria-hidden="true">'.$this->text($p['separator']).'</span>',$parts).'</nav>';
            case 'sitemap':
                $pages=get_posts(['post_type'=>'page','post_status'=>'publish','has_password'=>false,'posts_per_page'=>(int)$p['count'],'orderby'=>$p['order'],'order'=>'ASC','no_found_rows'=>true]);
                foreach($pages as $page){$h.='<li><a href="'.esc_url(get_permalink($page)).'">'.$this->text(get_the_title($page)).'</a></li>';}
                return '<nav aria-label="'.esc_attr($p['title']?:'Pages').'"><h3>'.$this->text($p['title']).'</h3><ul>'.$h.'</ul></nav>';
            case 'categories':
                $terms=get_terms(['taxonomy'=>'category','hide_empty'=>true,'number'=>(int)$p['count']]);
                if(!is_wp_error($terms)){foreach($terms as $term){$url=get_term_link($term);if(!is_wp_error($url)){$h.='<a class="dbs-card" href="'.esc_url($url).'">'.$this->text($term->name).('yes'===$p['showCount']?'<span class="dbs-count">'.(int)$term->count.'</span>':'').'</a>';}}}
                return ($p['title']?'<h3>'.$this->text($p['title']).'</h3>':'').$this->card_grid($h,$p['columns']);
            case 'post-info':
                $post=get_post($this->post_id);if(!$post){return $this->empty('Post information appears on the published page');}$parts=[];
                if('yes'===$p['author']){$parts[]=$this->text(get_the_author_meta('display_name',$post->post_author));}
                if('yes'===$p['date']){$parts[]='<time datetime="'.esc_attr(get_the_date('c',$post)).'">'.$this->text(get_the_date('',$post)).'</time>';}
                if('yes'===$p['terms']){$parts[]=get_the_category_list(', ','',$post->ID);}
                return '<div class="dbs-post-info">'.implode(' <span aria-hidden="true">·</span> ',array_filter($parts)).'</div>';
            case 'post-navigation':
                if(!$this->post_id){return $this->empty('Adjacent post links appear on the published page');}
                $current=get_post($this->post_id);if(!$current){return '';}
                foreach(['previous'=>['<','DESC'],'next'=>['>','ASC']] as $key=>$query){$q=new \WP_Query(['post_type'=>$current->post_type,'post_status'=>'publish','has_password'=>false,'posts_per_page'=>1,'no_found_rows'=>true,'date_query'=>[['column'=>'post_date','compare'=>$query[0],($key==='previous'?'before':'after')=>$current->post_date]],'order'=>$query[1],'orderby'=>'date']);if($q->posts){$post=$q->posts[0];$h.='<a data-direction="'.$key.'" href="'.esc_url(get_permalink($post)).'"><small>'.$this->text($p[$key]).'</small><strong>'.$this->text(get_the_title($post)).'</strong></a>';}}
                return '<nav class="dbs-post-navigation" aria-label="Post navigation">'.$h.'</nav>';
            case 'dynamic-field':
                $value=$this->dynamic_value($p);$text='<span data-dynamic-part="before">'.$this->text($p['before']).'</span><span data-dynamic-part="fallback">'.$this->text($value!==''?$value:$p['fallback']).'</span><span data-dynamic-part="after">'.$this->text($p['after']).'</span>';return '<span class="dbs-dynamic">'.('yes'===($p['link']??'no')&&$this->post_id?'<a href="'.esc_url(get_permalink($this->post_id)).'">'.$text.'</a>':$text).'</span>';
            case 'integration':
                return $this->form_integration($p);
            case 'content-toggle':
                return '<div class="dbs-tabs dbs-content-toggle" data-dbs-tabs><div class="dbs-tablist" role="tablist" aria-label="Content"><button type="button" role="tab" id="'.$id.'-tab-a" aria-controls="'.$id.'-panel-a" aria-selected="true">'.$this->text($p['firstLabel']).'</button><button type="button" role="tab" id="'.$id.'-tab-b" aria-controls="'.$id.'-panel-b" aria-selected="false">'.$this->text($p['secondLabel']).'</button></div><section role="tabpanel" id="'.$id.'-panel-a" aria-labelledby="'.$id.'-tab-a">'.$this->rich($p['first']).'</section><section role="tabpanel" id="'.$id.'-panel-b" aria-labelledby="'.$id.'-tab-b">'.$this->rich($p['second']).'</section></div>';
            case 'popup': case 'offcanvas':
                $trigger=esc_attr($p['trigger']??'click');$opener='';
                if('offcanvas'===$n['type']||$trigger==='click'){$opener='<button type="button" class="dbs-button dbs-button-'.esc_attr($p['buttonStyle']??'solid').' dbs-button-'.esc_attr($p['buttonSize']??'medium').'" data-modal-open aria-haspopup="dialog" aria-controls="'.$id.'"><span class="dbs-button-label">'.$this->text($p['label']).'</span></button>';}
                return '<div data-dbs-modal data-trigger="'.$trigger.'" data-delay="'.(int)($p['delay']??0).'" data-scroll="'.(int)($p['scroll']??0).'" data-frequency="'.esc_attr($p['frequency']??'always').'" data-modal-key="'.esc_attr($this->post_id.'-'.$n['id']).'">'.$opener.'<dialog id="'.$id.'" class="dbs-public-dialog'.('offcanvas'===$n['type']?' dbs-offcanvas dbs-offcanvas-'.$p['side']:'').'" aria-labelledby="'.$id.'-title"><button type="button" data-modal-close class="dbs-close-control dbs-dialog-close" aria-label="Close"><svg class="dbs-close-icon" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg></button><h2 id="'.$id.'-title">'.$this->text($p['title']).'</h2><div class="dbs-modal-copy">'.$this->rich($p['content']).'</div></dialog></div>';
            case 'notice':
                return '<aside class="dbs-notice"><div><strong>'.$this->text($p['title']).'</strong><div class="dbs-notice-copy">'.$this->rich($p['content']).'</div></div>'.('yes'===$p['dismiss']?'<button class="dbs-close-control" type="button" data-dbs-dismiss aria-label="'.esc_attr($p['close']).'"><svg class="dbs-close-icon" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg></button>':'').'</aside>';
            case 'counter':
                return '<div class="dbs-stat"><strong><span class="dbs-counter-prefix">'.$this->text($p['prefix']).'</span><span data-dbs-counter="'.$p['value'].'" data-duration="'.$p['duration'].'">'.$this->text($p['value']).'</span><span class="dbs-counter-suffix">'.$this->text($p['suffix']).'</span></strong><span>'.$this->text($p['label']).'</span></div>';
            case 'video-gallery':
                foreach($p['items'] as $r){$h.='<figure>'.$this->video($r['url']).'<figcaption>'.$this->text($r['title']).'</figcaption></figure>';}
                return $this->card_grid($h,$p['columns']);
            case 'reading-progress':
                return '<progress class="dbs-reading-progress dbs-reading-'.$p['position'].'" data-dbs-reading max="100" value="0" aria-label="'.esc_attr($p['label']).'"></progress>';
            case 'share':
                $link=$this->post_id?get_permalink($this->post_id):home_url('/');$title=$this->post_id?get_the_title($this->post_id):get_bloginfo('name');$encoded=rawurlencode($link);
                $links=['facebook'=>['Facebook','https://www.facebook.com/sharer/sharer.php?u='.$encoded],'linkedin'=>['LinkedIn','https://www.linkedin.com/sharing/share-offsite/?url='.$encoded],'whatsapp'=>['WhatsApp','https://wa.me/?text='.rawurlencode($title.' '.$link)],'email'=>['Email','mailto:?subject='.rawurlencode($title).'&body='.$encoded]];
                foreach($links as $key=>$pair){if('yes'===$p[$key]){$h.='<a href="'.esc_url($pair[1]).'" rel="noopener noreferrer"'.($key!=='email'?' target="_blank"':'').'>'.$this->text($pair[0]).'</a>';}}
                if('yes'===$p['copy']){$h.='<button type="button" data-dbs-copy="'.esc_attr($link).'">Copy link</button><span role="status" class="dbs-copy-status"></span>';}
                return '<div class="dbs-share" role="group" aria-label="'.esc_attr($p['label']).'">'.$h.'</div>';
            case 'social-links':
                foreach($p['items'] as $index=>$r){if($r['url']){$h.='<a data-social-index="'.$index.'" href="'.esc_url($r['url']).'" rel="noopener noreferrer" aria-label="'.esc_attr($r['label']).'"><span aria-hidden="true">'.Icons::symbol($r['symbol']).'</span><span class="dbs-social-label">'.$this->text($r['label']).'</span></a>';}}
                return '<div class="dbs-social-links">'.$h.'</div>';
            case 'anchor':
                return $p['name']?'<span class="dbs-anchor" id="'.esc_attr('dbs-anchor-'.sanitize_title($p['name'])).'" aria-hidden="true"></span>':$this->empty('Set an anchor name; link to #dbs-anchor-name');
            case 'map':
                $dx=180/pow(2,max(1,(int)$p['zoom']-1));$dy=$dx/2;$lat=(float)$p['lat'];$lng=(float)$p['lng'];
                $map='https://www.openstreetmap.org/export/embed.html?'.http_build_query(['bbox'=>implode(',',[max(-180,$lng-$dx),max(-85,$lat-$dy),min(180,$lng+$dx),min(85,$lat+$dy)]),'layer'=>'mapnik','marker'=>$lat.','.$lng]);
                $iframe='<iframe title="'.esc_attr($p['title']).'" loading="lazy" referrerpolicy="no-referrer" src="'.esc_url($map).'" height="'.$p['height'].'"></iframe>';
                if('yes'===$p['consent']){$iframe='<button type="button" class="dbs-button" data-dbs-load-map="'.esc_attr($map).'" data-map-height="'.$p['height'].'" data-map-title="'.esc_attr($p['title']).'"><span class="dbs-button-label">Load map from OpenStreetMap</span></button>';}
                return '<div class="dbs-map">'.$iframe.'<small><a href="https://www.openstreetmap.org/copyright" rel="noopener">© OpenStreetMap contributors</a></small></div>';
            case 'form':
                return $this->interaction_allowed()?$this->contact_form($p,$id,$n['_sourceId']??$n['id']):$this->empty('Forms require a direct public page or an assigned site template.');
            case 'login':
                $login=wp_login_url($p['redirect']?:get_permalink($this->post_id));
                // Native login preserves 2FA, passkeys and rate limiting supplied by authentication plugins.
                return '<div class="dbs-login">'.$this->button($p['label'],$login).'<p><a href="'.esc_url(wp_lostpassword_url()).'">Lost password?</a></p></div>';
            case 'reusable':
                $ref=(int)$p['postId'];if(!$ref||$ref===$this->post_id||isset(self::$embedding[$ref])||count(self::$embedding)>=3){return $this->empty('Choose a different published Digiter page; recursive sections are blocked');}
                if(get_post_status($ref)!=='publish'||post_password_required($ref)){return $this->empty('Reusable source is unavailable');}
                $doc=Document::clean(json_decode(get_post_meta($ref,'_digibl_published',true),true));if(is_wp_error($doc)){return $this->empty('Choose a published Digiter page');}
                self::$embedding[$ref]=true;
                $prefix='r'.substr(hash('sha256',$n['id'].'-'.$ref),0,10).'_';$doc['nodes']=Document::scope_nodes($doc['nodes'],$prefix);
                try{$h=(new self($this->preview,$ref,$this->fallback,$ref,[],$this->interaction_context,array_merge($this->source_chain,[['post'=>$this->source_id,'node'=>$n['_sourceId']??$n['id']]])))->render($doc);}finally{unset(self::$embedding[$ref]);}return $h;
            case 'woo-products': case 'woo-categories': case 'woo-add-cart': case 'woo-pages': case 'woo-cart-link':
                return $this->commerce($n['type'],$p);
            case 'device-frame':
                return '<div class="dbs-device-frame dbs-device-'.$p['device'].'">'.$this->image($p['image']).'</div>';
            case 'image-scroll':
                $p['image']['ratio']='auto';return '<div class="dbs-image-scroll" tabindex="0" role="region" aria-label="Scrollable image" style="max-height:'.$p['height'].'px">'.$this->image($p['image']).'</div>';
            case 'content-ticker':
                foreach($p['items'] as $r){$h.='<div class="dbs-slide">'.($r['url']?'<a href="'.esc_url($r['url']).'">'.$this->text($r['title']).'</a>':$this->text($r['title'])).'</div>';}
                return $this->carousel($h,$id,$p['autoplay']);
        }
        return '';
    }

    private function product_component(array $p): string {
        if(!class_exists('WooCommerce')){return $this->empty('Activate WooCommerce to use product components');}
        if($this->preview){return $this->empty('WooCommerce product component: '.$p['component']);}if($this->fallback){return '';}
        $product=wc_get_product((int)($p['product']?:$this->post_id));if(!$product||$product->get_status()!=='publish'||post_password_required($product->get_id())||!$product->is_visible()){return '';}
        $oldProduct=$GLOBALS['product']??null;$oldPost=$GLOBALS['post']??null;$GLOBALS['product']=$product;$GLOBALS['post']=get_post($product->get_id());
        ob_start();try{switch($p['component']){
            case 'title':woocommerce_template_single_title();break;
            case 'price':woocommerce_template_single_price();break;
            case 'image':echo wp_kses_post($product->get_image('large'));break;
            case 'rating':woocommerce_template_single_rating();break;
            case 'short-description':woocommerce_template_single_excerpt();break;
            case 'description':echo wp_kses_post(wpautop($product->get_description()));break;
            case 'meta':woocommerce_template_single_meta();break;
            case 'tabs':woocommerce_output_product_data_tabs();break;
            case 'add-to-cart':woocommerce_template_single_add_to_cart();break;
            case 'related':woocommerce_output_related_products();break;
            case 'upsells':woocommerce_upsell_display();break;
            case 'breadcrumb':woocommerce_breadcrumb();break;
        }$html=ob_get_clean();}catch(\Throwable $error){ob_end_clean();throw $error;}finally{$GLOBALS['product']=$oldProduct;$GLOBALS['post']=$oldPost;}
        return '<div class="dbs-commerce">'.$html.'</div>';
    }
    private function card_grid(string $html,$columns): string {
        return '<div class="dbs-grid dbs-cols-'.(int)$columns.'">'.$html.'</div>';
    }
    private function carousel(string $html,string $id,$autoplay,int $columns=1): string {
        if(!$html){return $this->empty('Add carousel items');}
        return '<section class="dbs-carousel" data-dbs-carousel data-autoplay="'.(int)$autoplay.'" aria-roledescription="carousel" aria-label="Content carousel" style="--dbs-slides:'.$columns.'"><div class="dbs-carousel-track" id="'.$id.'" tabindex="0">'.$html.'</div><div class="dbs-carousel-controls" hidden><button type="button" data-prev aria-controls="'.$id.'" aria-label="Previous slide">←</button><span data-slide-status role="status"></span><button type="button" data-next aria-controls="'.$id.'" aria-label="Next slide">→</button>'.($autoplay?'<button type="button" data-pause aria-pressed="false">Pause</button>':'').'</div></section>';
    }
    private function dynamic_value(array $p): string {
        $post=get_post($this->post_id);
        if($p['source']==='row-field'){return (string)DynamicData::value($p,$this->post_id,$this->row_values);}
        switch($p['source']){
            case 'post-url':return $post?get_permalink($post):'';
            case 'post-id':return $post?(string)$post->ID:'';
            case 'modified-date':return $post?get_the_modified_date('',$post):'';
            case 'site-title':return get_bloginfo('name');
            case 'site-description':return get_bloginfo('description');
            case 'post-title':return $post?get_the_title($post):'';
            case 'post-excerpt':return $post?$this->post_excerpt($post):'';
            case 'post-date':return $post?get_the_date('',$post):'';
            case 'author-name':return $post?(string)get_the_author_meta('display_name',$post->post_author):'';
            case 'custom-field':
                return (string)DynamicData::public_meta($this->post_id,$p['metaKey']);
        }
        return '';
    }
    private function form_integration(array $p): string {
        $tags=['contact-form-7'=>['contact-form-7','id'],'wpforms'=>['wpforms','id'],'gravityforms'=>['gravityform','id'],'fluentform'=>['fluentform','id'],'formidable'=>['formidable','id'],'ninja_forms'=>['ninja_form','id']];
        [$tag,$attribute]=$tags[$p['provider']];
        if($this->preview){return '<div class="dbs-integration-preview">'.$this->text($p['provider']).' · Form '.(int)$p['formId'].'<p>'.(shortcode_exists($tag)?'Integration available. Open the public page to test the form.':'Activate the required form plugin.').'</p></div>';}
        if($this->fallback||!$p['formId']||!shortcode_exists($tag)){return '';}
        return '<div class="dbs-form-integration">'.do_shortcode('['.$tag.' '.$attribute.'="'.(int)$p['formId'].'"]').'</div>';
    }
    private function commerce(string $type,array $p): string {
        if(!class_exists('WooCommerce')){return $this->empty('Activate WooCommerce to use this module');}
        if($this->preview){return '<div class="dbs-integration-preview">WooCommerce · '.$this->text($type).'<p>Open the public page to use the store.</p></div>';}
        if($this->fallback){return '';}
        switch($type){
            case 'woo-products':$category=preg_replace('/[^a-zA-Z0-9_,\-]/','',$p['category']);$shortcode='[products limit="'.(int)$p['count'].'" columns="'.(int)$p['columns'].'" orderby="'.$p['order'].'" category="'.$category.'"'.('yes'===$p['sale']?' on_sale="true"':'').']';break;
            case 'woo-categories':$shortcode='[product_categories number="'.(int)$p['count'].'" columns="'.(int)$p['columns'].'"]';break;
            case 'woo-add-cart':
                $product=wc_get_product((int)$p['product']);if(!$product||$product->get_status()!=='publish'||!$product->is_visible()){return '';}
                $shortcode='[add_to_cart id="'.(int)$p['product'].'" show_price="'.('yes'===$p['price']?'true':'false').'"]';break;
            case 'woo-pages':$shortcode='['.(['cart'=>'woocommerce_cart','checkout'=>'woocommerce_checkout','my-account'=>'woocommerce_my_account'][$p['page']]).']';break;
            case 'woo-cart-link':return $this->button($p['label'],wc_get_cart_url());
            default:return '';
        }
        return '<div class="dbs-commerce">'.do_shortcode($shortcode).'</div>';
    }
    private function contact_form(array $p,string $id,string $node): string {
        if(!$p['fields']){return $this->empty('Add form fields');}
        if($this->fallback){return '';}
        $h='<form class="dbs-contact-form" data-dbs-form data-source-chain="'.esc_attr(wp_json_encode($this->source_chain)).'" data-nonce="'.esc_attr(is_user_logged_in()?wp_create_nonce('wp_rest'):'').'" data-post="'.$this->source_id.'" data-node="'.esc_attr($node).'" data-endpoint="'.esc_url(rest_url('digiter-builder/v1/forms')).'" data-preview="'.($this->preview?'1':'0').'"><h3>'.$this->text($p['title']).'</h3>';
        $h.=FormFields::markup($p,$id).'<div data-form-final>';
        if($p['consent']){$h.='<label class="dbs-form-checkbox"><input type="checkbox" name="consent" value="yes" required>'.$this->text($p['consent']).'</label>';}
        if($p['privacy']){$h.='<a href="'.esc_url($p['privacy']).'">Privacy policy</a>';}
        return $h.'</div><div class="dbs-form-navigation"><button type="button" data-form-back hidden>'.esc_html($p['backLabel']).'</button><span data-form-progress role="status"></span><button type="button" data-form-next hidden>'.esc_html($p['nextLabel']).'</button></div><div class="dbs-form-trap" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div><button type="submit" class="dbs-button"><span class="dbs-button-label">'.$this->text($p['button']).'</span></button><p role="status" data-form-status></p><noscript>JavaScript is required to send this form.</noscript></form>';
    }
}
