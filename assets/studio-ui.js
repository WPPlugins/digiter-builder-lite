/* Local UI helpers. No requests, global settings or document mutation. */
(function(g){'use strict';
const paths={
 palette:'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h4a5 5 0 0 0 0-10zM7 8h.01M11 6h.01M6 12h.01',
 tools:'M4 5h7M4 12h16M13 5h7M4 19h7M13 19h7M8 3v4M16 10v4M8 17v4',
 content:'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
 modules:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 14v7M14 17.5h7',
 templates:'M3 4h18v16H3zM3 9h18M10 9v11',
 images:'M3 4h18v16H3zM3 16l6-6 4 4 3-3 5 5M15 8h.01',
 check:'M9 12l2 2 5-5M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
 settings:'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6',
 search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 close:'M6 6l12 12M18 6L6 18',
 arrow:'M14 5l-7 7 7 7M7 12h14',
 add:'M12 4v16M4 12h16',
 text:'M4 5h16M12 5v15M8 20h8',
 bubble:'M4 4h16v12H9l-5 4zM8 8h8M8 12h5',
 links:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
 sources:'M4 3h12v18H4zM8 7h5M8 11h5M8 15h3M19 5v13',
 export:'M12 3v12M8 11l4 4 4-4M4 15v6h16v-6',
 import:'M12 16V4M8 8l4-4 4 4M4 15v6h16v-6',
 language:'M3 5h12M9 3v2M5 5c0 6 7 10 7 10M12 5c0 6-8 11-8 11M14 21l4-12 4 12M16 17h4',
 page:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h6',
 rows:'M3 4h18v6H3zM3 14h8v6H3zM15 14h6v6h-6z',
 chart:'M4 3v18h17M8 16v-5M13 16V7M18 16v-9',
 video:'M4 4h16v16H4zM10 8l6 4-6 4z',
 audio:'M9 17V5l11-2v12M9 17c0 3-6 3-6 0s6-3 6 0M20 15c0 3-6 3-6 0s6-3 6 0',
 code:'M8 7l-5 5 5 5M16 7l5 5-5 5M14 3l-4 18',
 star:'M12 3l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',

 heading:'M4 5h16M12 5v14M7 19h10',
 paragraph:'M4 6h16M4 10h16M4 14h12M4 18h9',
 tooltip:'M5 4h14v11H9l-4 4zM9 8h6M9 11h4',
 quote:'M6 7h5v5H8v5H4v-5a5 5 0 0 1 2-5M15 7h5v5h-3v5h-4v-5a5 5 0 0 1 2-5',
 button:'M4 7h16v10H4zM9 12h6',
 divider:'M3 12h18',
 spacer:'M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4',
 list:'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
 facts:'M5 4h14v16H5zM8 8h8M8 12h5M8 16h3',
 table:'M3 5h18v14H3zM3 10h18M8 5v14M15 5v14',
 toc:'M4 5h3M10 5h10M4 10h3M10 10h10M4 15h3M10 15h10M4 20h3M10 20h7',
 accordion:'M4 6h16M4 12h16M4 18h16M17 4l3 2-3 2M17 10l3 2-3 2M17 16l3 2-3 2',
 tabs:'M3 7h6v4H3zM9 7h6v4H9zM15 7h6v4h-6zM3 11h18v8H3z',
 gallery:'M3 5h8v8H3zM13 5h8v5h-8zM13 12h8v7h-8zM3 15h8v4H3z',
 counter:'M4 18h16M6 14l3-3 3 2 5-6 2 2',
 progress:'M4 10h16v4H4zM4 10h10v4H4z',
 review:'M4 4h16v16H4zM8 9l2 2 4-4M8 15h8',
 steps:'M5 5h14M5 12h14M5 19h14M2 5h.01M2 12h.01M2 19h.01',
 user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',
 postgrid:'M3 4h8v7H3zM13 4h8v7h-8zM3 13h8v7H3zM13 13h8v7h-8z',
 tag:'M4 4h7l9 9-7 7-9-9zM8 8h.01',
 brackets:'M8 4H4v16h4M16 4h4v16h-4',
 masthead:'M3 5h18M6 9h12M8 13h8M5 19h14',
 story:'M4 4h16v16H4zM7 8h10M7 12h7M7 16h5',
 buttons:'M3 7h8v6H3zM13 7h8v6h-8zM6 16h12',
 sparkle:'M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5zM5 16l.8 2.2L8 19l-2.2.8L5 22l-.8-2.2L2 19l2.2-.8z',
 checklist:'M9 6h11M9 12h11M9 18h11M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2',
 megaphone:'M3 11v2l11 4V7zM14 9h4a3 3 0 0 1 0 6h-4M6 14l1 6h4l-2-5',
 motiontext:'M4 7h12M10 7v10M6 17h8M18 6l3 3-3 3M21 9h-5',
 users:'M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6M16 11a2.5 2.5 0 1 0 0-5M2 21a6 6 0 0 1 12 0M14 15a5 5 0 0 1 8 4',
 logos:'M3 4h7v7H3zM14 4h7v7h-7zM3 14h7v6H3zM14 14h7v6h-7z',
 slider:'M4 6h16M4 18h16M8 3v6M16 15v6',
 carousel:'M5 5h14v14H5zM2 8v8M22 8v8',
 filter:'M4 5h16l-6 7v6l-4 2v-8z',
 compare:'M3 5h8v14H3zM13 5h8v14h-8zM11 12h2',
 hotspot:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3',
 flip:'M4 6h12v12H4zM16 9h4v9h-4M18 6l3 3-3 3',
 panels:'M3 4h5v16H3zM10 4h5v16h-5zM17 4h4v16h-4z',
 receipt:'M6 3h12v18l-2-1-2 1-2-1-2 1-2-1-2 1zM9 8h6M9 12h6M9 16h4',
 ticket:'M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM12 7v12',
 download:'M12 3v12M8 11l4 4 4-4M5 20h14',
 menu:'M4 6h16M4 12h16M4 18h16',
 breadcrumbs:'M4 7h5l3 5-3 5H4M13 7h3l4 5-4 5h-3',
 sitemap:'M12 4v5M6 20v-5h12v5M6 15v-3h12v3M4 20h4M10 4h4M16 20h4',
 info:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 10v6M12 7h.01',
 arrows:'M7 7h12M15 3l4 4-4 4M17 17H5M9 13l-4 4 4 4',
 dynamic:'M6 4H3v16h3M18 4h3v16h-3M9 8l6 8M15 8l-6 8',
 plug:'M8 3v5M16 3v5M6 8h12v3a6 6 0 0 1-6 6v4M9 21h6',
 toggle:'M7 7h10a5 5 0 0 1 0 10H7A5 5 0 0 1 7 7M17 12a2 2 0 1 0 0 .01',
 popup:'M4 5h16v14H4zM8 9h8M15 5v4h5',
 panel:'M5 3h14v18H5zM5 3h5v18',
 bell:'M6 16h12l-2-3V9a4 4 0 0 0-8 0v4zM10 20h4',
 share:'M18 8a3 3 0 1 0-3-3M6 15a3 3 0 1 0-3-3M18 21a3 3 0 1 0-3-3M8 13l7-4M8 15l7 4',
 network:'M6 6h.01M18 6h.01M12 18h.01M7 7l4 9M17 7l-4 9M7 6h10',
 anchor:'M12 3v15M8 6h8M5 14a7 7 0 0 0 14 0M12 21l-3-3M12 21l3-3',
 map:'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14',
 form:'M5 3h14v18H5zM8 7h8M8 11h8M8 15h4',
 lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3',
 reusable:'M7 7h10v10H7zM4 4h10M4 4v10M20 20H10M20 20V10',
 bag:'M5 8h14l1 13H4zM9 8V6a3 3 0 0 1 6 0v2',
 tags:'M4 4h7l9 9-7 7-9-9zM8 8h.01M14 4l6 6',
 cartplus:'M3 4h2l2 11h10l2-7H7M9 20h.01M17 20h.01M15 3v6M12 6h6',
 checkout:'M4 5h16v14H4zM4 9h16M8 15h3M14 15h2',
 cart:'M3 4h2l2 11h10l2-7H7M9 20h.01M17 20h.01',
 device:'M6 2h12v20H6zM9 5h6M11 19h2',
 scroll:'M6 3h12v18H6zM9 6h6M12 9v8M9 14l3 3 3-3',
 ticker:'M3 8h18v8H3zM6 12h7M16 10l3 2-3 2',
 archive:'M4 5h16v4H4zM5 9h14v11H5zM9 13h6',
 pagination:'M5 8h4v8H5zM11 8h4v8h-4M17 8h2v8h-2M3 12h2M19 12h2',
 loop:'M7 7h10l-2-2M17 7l-2 2M17 17H7l2 2M7 17l2-2M19 10a7 7 0 0 1 0 4M5 14a7 7 0 0 1 0-4',
 logo:'M4 12l8-8 8 8-8 8zM8 12h8',
 comments:'M4 5h16v11H9l-5 4zM8 9h8M8 13h5',
 sidebar:'M4 4h16v16H4zM15 4v16M7 8h5M7 12h5',
 block:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
 userplus:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21a7 7 0 0 1 14 0M18 8v6M15 11h6',
 card:'M3 6h18v12H3zM3 10h18M7 15h4',
 product:'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10',
 tablesearch:'M3 5h13v14H3zM3 10h13M8 5v14M18 17l4 4M20 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 motion:'M5 12a7 7 0 1 0 14 0 7 7 0 0 0-14 0M12 7v5l4 2M3 5l3 1-1-3',
 builder:'M3 4h18v16H3zM3 9h18M9 9v11M14 13h4M16 11v4',
 megamenu:'M3 5h18v4H3zM3 11h5v8H3zM10 11h5v8h-5M17 11h4v8h-4',
 repeater:'M7 5h10M7 12h10M7 19h10M3 5l2 2-2 2M3 12l2 2-2 2M3 19l2 2-2 2',
 videogallery:'M3 5h8v6H3zM13 5h8v6h-8zM3 13h8v6H3zM13 13h8v6h-8zM6 7l2 1-2 1M16 7l2 1-2 1',
 undo:'M9 4l-6 6 6 6M3 10h10a7 7 0 0 1 7 7',
 redo:'M15 4l6 6-6 6M21 10H11a7 7 0 0 0-7 7',
 desktop:'M3 4h18v13H3zM12 17v4M8 21h8',
 tablet:'M5 2h14v20H5zM11 19h2',
 mobile:'M7 2h10v20H7zM11 19h2',
 eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 save:'M4 3h13l4 4v14H3V3zM7 3v6h9V3M7 21v-8h10v8',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
 linkout:'M14 3h7v7M21 3L10 14M10 3H3v18h18v-7'
};
function icon(name){return '<svg class="dbs-svg" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[name]||paths.modules)+'"/></svg>';}
function moduleIcon(type){const map={section:'rows',hero:'story',heading:'heading',text:'paragraph',image:'images',bubble:'bubble',tooltip:'tooltip',quote:'quote',button:'button',divider:'divider',spacer:'spacer',list:'list',facts:'facts',table:'table',toc:'toc',accordion:'accordion',tabs:'tabs',gallery:'gallery',video:'video',audio:'audio',stat:'counter',progress:'progress',rating:'star',review:'review',timeline:'history',steps:'steps',author:'user',sources:'sources',posts:'postgrid',pricing:'tag',countdown:'clock',code:'code',html:'brackets',masthead:'masthead',story:'story','button-group':'buttons',icon:'sparkle','icon-list':'checklist',callout:'megaphone','dual-heading':'heading','animated-heading':'motiontext',testimonials:'quote',team:'users','logo-grid':'logos',slider:'slider','image-carousel':'carousel','filter-gallery':'filter','image-compare':'compare',hotspot:'hotspot',flipbox:'flip','image-panels':'panels','business-hours':'clock','price-list':'receipt',coupon:'ticket',download:'download',search:'search','nav-menu':'menu',breadcrumbs:'breadcrumbs',sitemap:'sitemap',categories:'postgrid','post-info':'info','post-navigation':'arrows','dynamic-field':'dynamic',integration:'plug','content-toggle':'toggle',popup:'popup',offcanvas:'panel',notice:'bell',counter:'counter','video-gallery':'videogallery','reading-progress':'progress',share:'share','social-links':'network',anchor:'anchor',map:'map',form:'form',quiz:'checklist',poll:'chart',login:'lock',component:'reusable',reusable:'reusable','woo-products':'bag','woo-categories':'tags','woo-add-cart':'cartplus','woo-pages':'checkout','woo-cart-link':'cart','device-frame':'device','image-scroll':'scroll','content-ticker':'ticker','post-content':'story','featured-image':'images','archive-info':'archive',pagination:'pagination',loop:'loop','site-logo':'logo','post-author':'user','post-comments':'comments',sidebar:'sidebar','reusable-block':'block',registration:'userplus',payment:'card','woo-product-field':'product','table-search':'tablesearch',lottie:'motion','builder-template':'builder','mega-menu':'megamenu','woo-mini-cart':'cart','data-repeater':'repeater'};const group={Forms:'form',Commerce:'bag',Media:'images',Dynamic:'dynamic',Marketing:'megaphone',Integrations:'plug',Layout:'rows',Data:'counter',News:'story',Bubbles:'bubble',Basic:'sparkle'};return icon(map[type]||group[g.DIGIBL_CONFIG?.modules?.[type]?.group]||'modules');}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function cover(template){
 const t=s=>g.DIGIBLLanguage?.t(s)||s;
 if(template.ready&&typeof template.thumbnail==='string'){
  try{const url=new URL(template.thumbnail,location.href),base=new URL('assets/',new URL(window.DIGIBL_CONFIG?.assetBase||'./',location.href));if(['http:','https:'].includes(url.protocol)&&url.origin===base.origin&&url.pathname.startsWith(base.pathname.replace(/\/?$/,'/')+'templates/previews/')&&/\/templates\/previews\/[a-z0-9-]+\.webp$/.test(url.pathname))return '<span class="dbs-ready-cover"><img src="'+esc(url.href)+'" alt="'+esc(template.name?t(template.name):t('Layout preview'))+'" loading="lazy" decoding="async"><span>'+esc(t('READY TO EDIT'))+'</span></span>';}catch(e){}
 }
const family=template.family||'article',nodes=template.nodes||template.doc?.nodes||[],accent=/^#[a-f0-9]{3,8}$/i.test(template.settings?.accent||'')?template.settings.accent:'#1f66c1';
 const names={blog:t('FIELD NOTES'),newspaper:t('THE DAILY JOURNAL'),magazine:t('STUDIO / EDITION'),article:t('Stories worth reading'),portfolio:t('Selected work'),business:t('Ideas into action')};
 function render(n,depth=0){if(depth>6)return '';const p=n.props||{};if(['section','column'].includes(n.type)){return '<span class="dbs-cover-'+(n.type==='section'?'row':'column')+'">'+(n.children||[]).map(c=>render(c,depth+1)).join('')+'</span>';}
 if(n.type==='masthead')return '<strong class="dbs-cover-name">'+esc(names[family]||t('JOURNAL'))+'</strong>';
 const headline=esc(({hero:t('A fresh perspective on the world'),story:t('Ideas that make a difference'),heading:t('In focus'),text:t('Every story starts with a clear idea.')})[n.type]||n.slot?.label||t('Discover more'));
 if(n.type==='hero'||n.type==='story')return '<span class="dbs-cover-story '+(p.layout==='split'||p.variant==='horizontal'?'is-split':'')+'"><i class="dbs-cover-image">'+icon('images')+'</i><span><small>'+esc(t('STORIES & IDEAS'))+'</small><b>'+headline+'</b><i class="dbs-cover-lines"></i></span></span>';
 if(n.type==='posts'||n.type==='gallery')return '<span class="dbs-cover-grid">'+Array.from({length:3},()=>'<span><i class="dbs-cover-image">'+icon('images')+'</i><b>'+esc(t('Inside the story'))+'</b><i class="dbs-cover-lines"></i></span>').join('')+'</span>';
 if(n.type==='image')return '<i class="dbs-cover-image tall">'+icon('images')+'</i>';
 if(['divider','spacer'].includes(n.type))return '<i class="dbs-cover-rule"></i>';
 return '<span class="dbs-cover-copy '+(n.type==='bubble'?'is-note':'')+'"><b>'+headline+'</b><i class="dbs-cover-lines"></i></span>';}
 return '<span class="dbs-cover dbs-cover-'+esc(family)+'" style="--cover-accent:'+accent+'"><span class="dbs-cover-page">'+nodes.slice(0,7).map(n=>render(n)).join('')+'</span></span>';
}
function walk(nodes,fn){(nodes||[]).forEach(n=>{fn(n);walk(n.children,fn);});}
// Traverse schema fields, including repeaters; never treat URLs or code as prose.
function fieldWalk(node,catalog,fn){function visit(fields,values,prefix=''){for(const field of fields){const value=values?.[field.key],path=prefix+field.key;if(field.type==='rows'){(Array.isArray(value)?value:[]).forEach((row,i)=>visit(field.columns,row,path+'.'+i+'.'));}else fn(field,value,path,values);}}visit(catalog[node.type]?.fields||[],node.props);}
function plain(value){return String(value||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ');}
function contentText(doc,catalog){const parts=[];walk(doc.nodes,node=>fieldWalk(node,catalog,(f,v)=>{if(['text','rich','textarea'].includes(f.type)&&!['code','html','metaKey','options'].includes(f.key))parts.push(plain(v));}));return parts.join(' ').replace(/\s+/g,' ').trim();}
function audit(doc,catalog){const text=contentText(doc,catalog),words=text.split(/\s+/).filter(Boolean).length,images=[],links=[],headings=[];walk(doc.nodes,n=>{if(n.type==='hero'&&n.props.title)headings.push({id:n.id,level:n.props.level||'h1',text:n.props.title});if(n.type==='heading'&&n.props.text)headings.push({id:n.id,level:n.props.level,text:n.props.text});if(n.type==='dual-heading')headings.push({id:n.id,level:n.props.level,text:[n.props.before,n.props.accent,n.props.after].join(' ')});fieldWalk(n,catalog,(f,v,path)=>{const label=n.slot?.label||catalog[n.type].label;if(f.type==='image')images.push({id:n.id,key:path,image:v,label});if(f.type==='images'&&Array.isArray(v))v.forEach((image,i)=>images.push({id:n.id,key:path+'.'+i,image,label}));if(f.type==='url'&&v)links.push({id:n.id,key:path,url:v,label});if(f.type==='rich'&&v){const d=new DOMParser().parseFromString(v,'text/html');d.querySelectorAll('a[href]').forEach(a=>links.push({id:n.id,key:path,url:a.getAttribute('href'),label}));}});});return {words,minutes:Math.max(1,Math.ceil(words/220)),images,links,headings};}
function replace(doc,catalog,needle,value,commit=false){const next=JSON.parse(JSON.stringify(doc)),hits=[];if(!needle)return {doc:next,hits};walk(next.nodes,n=>fieldWalk(n,catalog,(f,current,path,parent)=>{if(!['text','rich','textarea'].includes(f.type)||['code','html','language','metaKey','options'].includes(f.key)||typeof current!=='string')return;let count=0;function sub(text){const parts=text.split(needle);count+=parts.length-1;return parts.join(value);}let changed;if(f.type==='rich'){const parsed=new DOMParser().parseFromString('<div>'+current+'</div>','text/html'),root=parsed.body.firstElementChild,walker=parsed.createTreeWalker(root,4);let node;while((node=walker.nextNode()))node.nodeValue=sub(node.nodeValue);changed=root.innerHTML;}else changed=sub(current);if(count){hits.push({id:n.id,key:path,count,label:n.slot?.label||catalog[n.type].label});if(commit)parent[f.key]=changed;}}));return {doc:next,hits};}
g.DIGIBLStudioUI={icon,moduleIcon,cover,audit,contentText,replace};
})(window);
