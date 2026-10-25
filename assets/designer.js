/* Direct manipulation of the same-origin editing canvas. No document data lives here. */
(function(global){'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function attach(o){
 const root=o.root,top=root.ownerDocument,t=o.t||((s)=>s);let frame=o.frame,doc=null,layer=null,toolbar=null,marker=null,ghost=null,gesture=null,inline=null,suppress=0,raf=0,dragRaf=0,disposed=false,uiPressed=false,uiReleaseTimer=0,toolbarKey='',hoverId='';
 const off=[];function listen(el,event,fn,options){el.addEventListener(event,fn,options);off.push(()=>el.removeEventListener(event,fn,options));}
 function button(label,text,fn,parent){const b=doc.createElement('button');b.type='button';b.title=t(label);b.setAttribute('aria-label',t(label));b.textContent=text;b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();try{Promise.resolve(fn(e)).catch(error=>o.error(error.message));}catch(error){o.error(error.message);}});(parent||toolbar).append(b);return b;}
 function area(){return doc?.querySelector('#dbs-editable-content .dbs-document')||doc?.querySelector('.dbs-document');}
 function scale(){return frame.getBoundingClientRect().width/(parseFloat(frame.style.width)||frame.clientWidth||1)||1;}
 function point(e){if(e.target?.ownerDocument===doc){const r=frame.getBoundingClientRect(),s=scale();return {x:r.left+e.clientX*s,y:r.top+e.clientY*s};}return {x:e.clientX,y:e.clientY};}
 function local(p){const r=frame.getBoundingClientRect(),s=scale();return {x:(p.x-r.left)/s,y:(p.y-r.top)/s};}
 function selected(){return o.model.find(o.getDocument(),o.getSelected());}
 function nodeElement(id){return doc?.querySelector('[data-dbs-node="'+id+'"]');}
 function hideUI(){if(layer)layer.hidden=true;}
 function ensureStyle(){if(!doc.getElementById('dbs-designer-style')){const link=doc.createElement('link');link.id='dbs-designer-style';link.rel='stylesheet';link.href=o.css;link.onload=queueDraw;doc.head.append(link);}}
 function redraw(){if(disposed||!doc?.body||uiPressed)return;const locked=!!o.isLocked?.();doc.body.classList.toggle('dbs-fill-mode',locked);if(o.isPreview()||inline||gesture){hideUI();return;}if(!layer){layer=doc.createElement('div');layer.className='dbs-canvas-ui';layer.dataset.dbsUi='1';doc.body.append(layer);}layer.hidden=false;const at=o.model.find(o.getDocument(),hoverId)||selected();if(!at){layer.hidden=true;return;}const el=nodeElement(at.node.id);if(!el){layer.hidden=true;return;}const r=el.getBoundingClientRect();if(r.bottom<0||r.top>doc.documentElement.clientHeight){layer.hidden=true;return;}let chain=[],parent=at;while(parent&&chain.length<3){chain.unshift(parent);parent=parent.parent?o.model.find(o.getDocument(),parent.parent.id):null;}
 const key=chain.map(item=>item.node.id+':'+item.node.type+':'+t(o.label(item.node.type))).join('|')+':'+t('Edit settings')+':'+locked;
 // Keep the same button objects across scroll/resize redraws. Replacing a pressed
 // button between pointerdown and click loses its command (and keyboard focus).
 if(!toolbar?.isConnected||toolbarKey!==key){
 toolbar?.remove();toolbar=doc.createElement('div');toolbar.className='dbs-canvas-toolbar';toolbar.setAttribute('role','toolbar');toolbar.setAttribute('aria-label',t('Element controls'));toolbarKey=key;layer.append(toolbar);
 toolbar.dataset.nodeId=at.node.id;
 const settings=button('Edit settings','⚙',()=>o.settings?o.settings(at.node.id):o.select(at.node.id),toolbar);settings.dataset.dbsSettings=at.node.id;
 const removeButton=button('Remove','',()=>{hoverId='';o.action('remove',at.node.id);queueDraw();},toolbar);removeButton.dataset.dbsRemove=at.node.id;removeButton.className='dbs-canvas-x-control';removeButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
 if(locked)removeButton.title=t('Remove element and switch to design mode. Undo restores it.');
 const grip=button('Drag this element','⠿',()=>{},toolbar);grip.dataset.dbsMove=at.node.id;grip.className='dbs-move-grip';
 chain.forEach(item=>{const crumb=button(o.label(item.node.type),t(o.label(item.node.type)),()=>{hoverId=item.node.id;o.select(item.node.id);queueDraw();},toolbar);crumb.dataset.dbsSelect=item.node.id;crumb.setAttribute('aria-pressed',String(item.node.id===at.node.id));});
 if(!locked)button('Duplicate','⧉',()=>o.action('duplicate',at.node.id),toolbar);
 if(['image','hero','author','story','masthead'].includes(at.node.type))button('Choose an image','▧',()=>o.image(at.node.id),toolbar);
 if(['text','heading','hero','bubble','quote','button','story','masthead'].includes(at.node.type))button('Edit text on page','✎',()=>{const current=nodeElement(at.node.id);if(current)startInline(current);},toolbar);
 }
 const viewWidth=doc.documentElement.clientWidth,barWidth=toolbar.getBoundingClientRect().width||330;
 toolbar.style.left=clamp(r.left,4,Math.max(4,viewWidth-barWidth-4))+'px';toolbar.style.top=clamp(r.top-toolbar.offsetHeight-6,4,Math.max(4,doc.documentElement.clientHeight-toolbar.offsetHeight-4))+'px';
 layer.querySelectorAll(':scope > button').forEach(handle=>handle.remove());
 if(locked)return;
 const spacing=doc.createElement('button');spacing.type='button';spacing.className='dbs-spacing-handle';spacing.dataset.dbsResize='space';spacing.dataset.nodeId=at.node.id;spacing.textContent=t('Spacing')+' '+Number(at.node.style.space||0)+' px';spacing.setAttribute('aria-label',t('Drag to change bottom spacing'));Object.assign(spacing.style,{left:(r.left+r.width/2-55)+'px',top:(r.bottom-4)+'px'});layer.append(spacing);
 let rowAt=at;while(rowAt&&!(rowAt.node.type==='section'&&rowAt.node.props.structure==='columns'))rowAt=rowAt.parent?o.model.find(o.getDocument(),rowAt.parent.id):null;
 if(rowAt){const rowEl=nodeElement(rowAt.node.id),grid=rowEl?.querySelector(':scope > [data-dbs-row]');if(grid){const cols=Array.from(grid.children).filter(x=>x.hasAttribute('data-dbs-node')),weights=o.model.weights(rowAt.node),gr=grid.getBoundingClientRect();
  if(doc.documentElement.clientWidth>600)cols.slice(0,-1).forEach((c,i)=>{const cr=c.getBoundingClientRect(),next=cols[i+1].getBoundingClientRect();if(next.left<cr.right-2)return;const handle=doc.createElement('button');handle.type='button';handle.className='dbs-column-resize';handle.dataset.dbsResize='columns';handle.dataset.nodeId=rowAt.node.id;handle.dataset.columnIndex=i;handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-label',t('Resize columns'));handle.setAttribute('aria-valuenow',Math.round(weights[i]));handle.textContent='↔';Object.assign(handle.style,{left:((cr.right+next.left)/2-8)+'px',top:Math.max(0,gr.top)+'px',height:Math.max(26,Math.min(gr.bottom,doc.documentElement.clientHeight)-Math.max(0,gr.top))+'px'});handle.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const values=o.model.weights(rowAt.node),sum=values[i]+values[i+1];values[i]=clamp(values[i]+(e.key==='ArrowLeft'?-1:1),5,sum-5);values[i+1]=sum-values[i];o.resizeColumns(rowAt.node.id,values);});layer.append(handle);});
  const pad=doc.createElement('button');pad.type='button';pad.className='dbs-padding-handle';pad.dataset.dbsResize='padding';pad.dataset.nodeId=rowAt.node.id;pad.textContent=t('Padding')+' '+Number(rowAt.node.props.padding||0)+' px';Object.assign(pad.style,{left:(gr.left+10)+'px',top:(gr.top+4)+'px'});layer.append(pad);const pr=pad.getBoundingClientRect(),tr=toolbar.getBoundingClientRect();if(pr.left<tr.right&&pr.right>tr.left&&pr.top<tr.bottom&&pr.bottom>tr.top)pad.style.top=(tr.bottom+4)+'px';
 }}
 }
 function queueDraw(){if(!raf)raf=global.requestAnimationFrame(()=>{raf=0;redraw();});}
 function validTarget(id){const from=gesture?.payload?.id&&o.model.find(o.getDocument(),gesture.payload.id);let invalid=false;if(from)o.model.walk([from.node],n=>{if(n.id===id)invalid=true;});return !invalid;}
 function placement(target,where,rect,surface='canvas'){return {target,where,rect,surface,label:where==='inside'?t('Drop inside'):where==='left'||where==='right'?t('Create side-by-side columns'):where==='append'?t('Add to page'):t('Insert')+' '+t(where)};}
 function structureDrop(p,hit){
  const box=hit?.closest('[data-outline-id]');
  if(box&&root.contains(box)){
   const id=box.dataset.outlineId,at=o.model.find(o.getDocument(),id);if(!at||!validTarget(id))return null;
   const r=box.getBoundingClientRect(),y=p.y-r.top,x=p.x-r.left,edge=Math.min(10,r.height*.25);let where;
   if(y<edge)where='before';else if(y>r.height-edge)where='after';else if(x<20)where='left';else if(x>r.width-24)where='right';else if(['section','column'].includes(at.node.type))where='inside';else where=y<r.height/2?'before':'after';
   return placement(id,where,r,'structure');
  }
  const append=hit?.closest('[data-drop-root]');if(append&&root.contains(append))return placement(null,'append',append.getBoundingClientRect(),'structure');
  return null;
 }
 // Gaps use neighbouring siblings, rather than silently appending to the page.
 function gapDrop(nodes,p,horizontal=false){
  const boxes=nodes.map(n=>({node:n,el:nodeElement(n.id)})).filter(v=>v.el).map(v=>({...v,r:v.el.getBoundingClientRect()}));if(!boxes.length)return null;
  const key=horizontal?'x':'y',start=horizontal?'left':'top',end=horizontal?'right':'bottom';
  let nearest=null,distance=Infinity;
  for(const v of boxes){const before=p[key]<(v.r[start]+v.r[end])/2,edge=before?v.r[start]:v.r[end],delta=Math.abs(p[key]-edge);if(delta<distance){distance=delta;nearest={...v,where:horizontal?(before?'left':'right'):(before?'before':'after')};}}
  return nearest&&validTarget(nearest.node.id)?placement(nearest.node.id,nearest.where,nearest.r):null;
 }
 function dropAt(p){const outer=top.elementFromPoint(p.x,p.y);if(outer?.closest('[data-structure-tree],[data-drop-root]'))return structureDrop(p,outer);
 if(!doc||!area()||outer!==frame)return null;const loc=local(p),fr=frame.getBoundingClientRect();if(p.x<fr.left||p.x>fr.right||p.y<fr.top||p.y>fr.bottom)return null;const hit=doc.elementFromPoint(loc.x,loc.y);if(!hit||hit.closest('[data-dbs-ui]'))return null;const editable=area();if(!editable.contains(hit)&&hit!==editable)return null;
 const box=hit.closest('[data-dbs-node]');if(box){const at=o.model.find(o.getDocument(),box.dataset.dbsNode);if(!at||!validTarget(at.node.id))return null;
  const r=box.getBoundingClientRect(),x=loc.x-r.left,y=loc.y-r.top,edge=Math.min(28,r.height*.22);let where;
  if(y<edge)where='before';else if(y>r.height-edge)where='after';else if(x<Math.min(32,r.width*.18))where='left';else if(x>r.width-Math.min(32,r.width*.18))where='right';else if(['section','column'].includes(at.node.type))where='inside';else where=y<r.height/2?'before':'after';
  // The empty-column placeholder is the inside of its column, not a new column beside it.
  if(at.node.type==='column'&&!at.node.children.length&&y>5&&y<r.height-5)where='inside';
  if(at.node.type==='column'&&at.node.children.length&&['before','after'].includes(where)&&!(gesture?.payload.id&&o.model.find(o.getDocument(),gesture.payload.id)?.node.type==='column')){const child=where==='before'?at.node.children[0]:at.node.children.at(-1),childEl=nodeElement(child.id);if(childEl)return {target:child.id,where,rect:childEl.getBoundingClientRect(),label:t('Insert')+' '+t(where)};}
  if(where==='inside'&&at.node.children.length){const horizontal=at.node.type==='section'&&at.node.props.structure==='columns'&&at.node.children.length>1&&(()=>{const a=nodeElement(at.node.children[0].id)?.getBoundingClientRect(),b=nodeElement(at.node.children[1].id)?.getBoundingClientRect();return a&&b&&b.left>=a.right-2;})();return gapDrop(at.node.children,loc,horizontal);}
  return placement(at.node.id,where,r);
 }return o.getDocument().nodes.length?gapDrop(o.getDocument().nodes,loc):placement(null,'append',editable.getBoundingClientRect());}
 function showDrop(place){if(!place){if(marker)marker.hidden=true;return;}const owner=place.surface==='structure'?top:doc;if(marker?.ownerDocument!==owner){marker?.remove();marker=null;}if(!marker){marker=owner.createElement('div');marker.className='dbs-drop-marker'+(owner===top?' dbs-structure-drop-marker':'');marker.dataset.dbsUi='1';owner.body.append(marker);}marker.hidden=false;marker.dataset.label=place.label;marker.dataset.where=place.where;const r=place.rect;let left=r.left,topY=r.top,width=r.width,height=r.height;if(place.where==='before'||place.where==='after'||place.where==='append'){topY=place.where==='before'?r.top:r.bottom; height=3;}else if(place.where==='left'||place.where==='right'){left=place.where==='left'?r.left:r.right;width=3;}Object.assign(marker.style,{left:left+'px',top:topY+'px',width:Math.max(3,width)+'px',height:Math.max(3,height)+'px'});}
 function start(e,payload,resize){if(e.button!==0||o.isPreview()||gesture)return;if(inline)finishInline(false);const p=point(e);gesture={payload,resize,start:p,last:p,source:e.target,moved:false,id:e.pointerId};
 if(resize){const n=o.model.find(o.getDocument(),resize.id)?.node;if(!n){gesture=null;return;}gesture.node=n;gesture.values=resize.kind==='columns'?o.model.weights(n):null;gesture.original=resize.kind==='space'?Number(n.style.space):Number(n.props.padding);}
 try{e.target.setPointerCapture(e.pointerId);}catch(err){}e.preventDefault();
 }
 function pointerDown(e){if(!gesture)suppress=0;if(e.target.closest('[data-collapse],input,textarea,select,[contenteditable=true]'))return;const target=e.target.closest('[data-dbs-move],[data-dbs-resize],[data-module],[data-preset-row],[data-outline-id],.dbs-template-card[data-template]');if(!target||(o.isLocked?.()&&target.dataset.dbsResize))return;
 if(e.pointerType==='touch'&&target.hasAttribute('data-outline-id')&&!e.target.closest('[data-dbs-move]'))return;
 if(target.dataset.dbsResize)return start(e,null,{kind:target.dataset.dbsResize,id:target.dataset.nodeId,index:Number(target.dataset.columnIndex||0)});
 const payload=target.dataset.module?{type:target.dataset.module}:target.dataset.presetRow?{row:target.dataset.presetRow.split(',').map(Number)}:target.dataset.template?{template:target.dataset.template}:{id:target.dataset.dbsMove||target.dataset.outlineId};start(e,payload,null);
 }
 function move(e){if(!gesture||e.pointerId!==gesture.id)return;const p=point(e);gesture.last=p;const distance=Math.hypot(p.x-gesture.start.x,p.y-gesture.start.y);if(!gesture.moved&&distance<5)return;e.preventDefault();if(!gesture.moved){gesture.moved=true;o.lock(true);hideUI();ghost=top.createElement('div');ghost.className='dbs-drag-ghost';ghost.textContent=gesture.resize?t('Resize'):t('Drop to place');top.body.append(ghost);}Object.assign(ghost.style,{left:(p.x+15)+'px',top:(p.y+15)+'px'});
 if(gesture.resize){const {kind,id,index}=gesture.resize,el=nodeElement(id),dy=(p.y-gesture.start.y)/scale();if(!el)return;
  if(kind==='columns'){const grid=el.querySelector(':scope > [data-dbs-row]'),rect=grid.getBoundingClientRect(),values=gesture.values.slice(),sum=values[index]+values[index+1],trackWidth=Array.from(grid.children).filter(c=>c.hasAttribute('data-dbs-node')).reduce((sum,c)=>sum+c.getBoundingClientRect().width,0)||rect.width,delta=(p.x-gesture.start.x)/scale()/Math.max(1,trackWidth)*100;values[index]=clamp(values[index]+delta,5,sum-5);values[index+1]=sum-values[index];gesture.current=values;grid.style.setProperty('--dbs-tracks',values.map(v=>'minmax(0,'+v+'fr)').join(' '));ghost.textContent=values.map(v=>Math.round(v)+'%').join(' / ');
  }else{const value=Math.round(clamp(gesture.original+dy,0,kind==='space'?240:100));gesture.current=value;if(kind==='space'){el.style.setProperty('margin-bottom',value+'px','important');}else el.querySelector(':scope > [data-dbs-row]').style.padding=value+'px';ghost.textContent=value+' px';}return;
 }
 gesture.place=dropAt(p);showDrop(gesture.place);if(!dragRaf)dragRaf=global.requestAnimationFrame(scrollDrag);
 }
 function scrollDrag(){dragRaf=0;if(!gesture?.moved||gesture.resize)return;const p=gesture.last,hit=top.elementFromPoint(p.x,p.y),scroll=hit?.closest('.dbs-library'),delta=(y,r)=>y<r.top+35?-12:y>r.bottom-35?12:0;
  if(scroll){scroll.scrollTop+=delta(p.y,scroll.getBoundingClientRect());}else if(hit===frame&&doc){const loc=local(p);doc.defaultView.scrollBy(0,delta(loc.y,{top:0,bottom:doc.documentElement.clientHeight}));}
  gesture.place=dropAt(p);showDrop(gesture.place);dragRaf=global.requestAnimationFrame(scrollDrag);
 }
 function end(e,cancel=false){if(!gesture||e&&e.pointerId!==gesture.id)return;const g=gesture;if(g.moved&&!g.resize&&!cancel)g.place=dropAt(e?point(e):g.last);gesture=null;if(dragRaf)global.cancelAnimationFrame(dragRaf);dragRaf=0;try{g.source.releasePointerCapture(g.id);}catch(err){}ghost?.remove();ghost=null;if(marker)marker.hidden=true;
 if(!g.moved){queueDraw();return;}suppress=Date.now()+350;o.lock(false);
 try{if(!cancel){if(g.resize&&g.current!==undefined){if(g.resize.kind==='columns')o.resizeColumns(g.resize.id,g.current);else o.spacing(g.resize.id,g.resize.kind,g.current);}else if(g.place)o.drop(g.payload,g.place);}}catch(error){o.error(error.message);}finally{o.repaint();queueDraw();}
 }
 function editableTarget(node,hit){const kind=node.type;let el,path,rich=false;const within=selector=>{const found=hit?.closest(selector);return found&&found.closest('[data-dbs-node]')?.dataset.dbsNode===node.id?found:null;};
 if(kind==='masthead'){el=nodeElement(node.id)?.querySelector('.dbs-publication-name');path='name';}
 if(kind==='story'){el=within('.dbs-story-summary,.dbs-story h3')||nodeElement(node.id)?.querySelector('.dbs-story h3');path=el?.classList.contains('dbs-story-summary')?'summary':'title';}
 if(kind==='text'){el=nodeElement(node.id)?.querySelector(':scope > .dbs-prose');path='content';rich=true;}
 if(kind==='heading'){el=nodeElement(node.id)?.querySelector(':scope > .dbs-heading,:scope > .dbs-placeholder');path='text';}
 if(kind==='hero'){el=within('.dbs-kicker,.dbs-standfirst,.dbs-byline,.dbs-headline')||nodeElement(node.id)?.querySelector('.dbs-headline,.dbs-hero-copy .dbs-placeholder');path=el?.classList.contains('dbs-kicker')?'kicker':el?.classList.contains('dbs-standfirst')?'summary':el?.classList.contains('dbs-byline')?'byline':'title';}
 if(kind==='bubble'){el=within('.dbs-bubble > h3')||nodeElement(node.id)?.querySelector('.dbs-bubble-content');path=el?.tagName==='H3'?'title':'content';rich=path==='content';}
 if(kind==='quote'){el=nodeElement(node.id)?.querySelector('.dbs-quote > p');path='quote';}
 if(kind==='button'){el=nodeElement(node.id)?.querySelector('.dbs-button');path='label';}
 return el&&path?{el,path,rich}:null;
 }
 function imageDropTarget(hit){let marker=hit?.closest?.('[data-dbs-image-drop]');if(!marker){const module=hit?.closest?.('[data-dbs-node]');if(module&&o.model.find(o.getDocument(),module.dataset.dbsNode)?.node.type==='image')marker=module.querySelector('[data-dbs-image-drop]');}if(!marker)return null;const box=marker.closest('[data-dbs-node]'),node=box&&o.model.find(o.getDocument(),box.dataset.dbsNode)?.node;if(!node||!['image','hero','author','story','masthead'].includes(node.type))return null;return {marker,node};}
 function hasImageTransfer(e){return !!global.DIGIBLImageUpload?.hasFiles(e.dataTransfer);}
 function clearImageDrop(){doc?.querySelectorAll('.dbs-image-drop-active').forEach(el=>el.classList.remove('dbs-image-drop-active'));}
 function updateImageBusy(){doc?.querySelectorAll('[data-dbs-image-drop]').forEach(el=>{const busy=!!o.imageBusy?.(el.closest('[data-dbs-node]')?.dataset.dbsNode);el.classList.toggle('dbs-image-uploading',busy);if(busy){el.setAttribute('aria-busy','true');el.dataset.dbsUploadLabel=t('Uploading image…');}else{el.removeAttribute('aria-busy');delete el.dataset.dbsUploadLabel;}});}
 function holdUI(e){if(e.target.closest?.('[data-dbs-ui]')){uiPressed=true;global.clearTimeout(uiReleaseTimer);}}
 function releaseUI(){if(!uiPressed)return;global.clearTimeout(uiReleaseTimer);uiReleaseTimer=global.setTimeout(()=>{uiPressed=false;queueDraw();},0);}
 function hoverTarget(e){
  if(o.isPreview()||gesture||inline||uiPressed||e.pointerType==='touch'||e.target.closest('[data-dbs-ui]')||toolbar?.contains(doc.activeElement))return;
  const box=e.target.closest('[data-dbs-node]');if(!box||!area()?.contains(box)||hoverId===box.dataset.dbsNode)return;
  // Preserve the target while crossing parent padding or a neighbouring module
  // to reach its toolbar. Pointermove releases this corridor as soon as we leave it.
  const current=toolbar&&!layer.hidden&&nodeElement(toolbar.dataset.nodeId);
  if(current){const r=current.getBoundingClientRect(),bar=toolbar.getBoundingClientRect();if(e.clientY>=bar.top&&e.clientY<=r.top&&e.clientX>=Math.min(r.left,bar.left)&&e.clientX<=Math.max(r.right,bar.right))return;}
  hoverId=box.dataset.dbsNode;queueDraw();
 }

 function insertText(text){const sel=doc.defaultView.getSelection();if(!sel.rangeCount)return;const r=sel.getRangeAt(0);r.deleteContents();const n=doc.createTextNode(text);r.insertNode(n);r.setStartAfter(n);r.collapse(true);sel.removeAllRanges();sel.addRange(r);inline?.el.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));}
 function startInline(hit){if(o.isPreview()||gesture)return;const box=hit.closest('[data-dbs-node]'),node=box&&o.model.find(o.getDocument(),box.dataset.dbsNode)?.node;if(!node)return;const target=editableTarget(node,hit);if(!target)return;if(inline)finishInline(false);o.select(node.id,'text');inline={...target,id:node.id,before:node.props[target.path]||''};o.beginInline(node.id);hideUI();const el=target.el;if(el.classList.contains('dbs-placeholder')||el.querySelector('.dbs-placeholder'))el.textContent='';el.setAttribute('contenteditable','true');el.setAttribute('role','textbox');el.setAttribute('aria-label',t('Edit text on page'));el.classList.add('dbs-inline-active');el.focus();
 const selection=doc.defaultView.getSelection(),range=doc.createRange();range.selectNodeContents(el);range.collapse(false);selection.removeAllRanges();selection.addRange(range);
 el.oninput=()=>o.inlineChange(inline.id,inline.path,inline.rich?el.innerHTML:el.textContent);
 el.onpaste=e=>{e.preventDefault();insertText(e.clipboardData.getData('text/plain'));};
 el.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finishInline(true);}else if(e.key==='Enter'&&(!inline.rich||e.ctrlKey||e.metaKey)){e.preventDefault();finishInline(false);}};
 el.onblur=()=>finishInline(false);
 }
 function finishInline(cancel){if(!inline)return;const current=inline;inline=null;current.el.oninput=null;current.el.onpaste=null;current.el.onkeydown=null;current.el.onblur=null;current.el.removeAttribute('contenteditable');current.el.removeAttribute('role');current.el.classList.remove('dbs-inline-active');o.endInline(cancel);queueDraw();}
 function connect(){const next=frame.contentDocument;if(!next?.body)return;if(doc!==next){doc=next;layer=null;toolbar=null;toolbarKey='';hoverId='';marker?.remove();marker=null;uiPressed=false;ensureStyle();
  listen(doc,'pointerdown',holdUI,true);listen(doc,'pointerup',releaseUI,true);listen(doc,'pointercancel',releaseUI,true);
  listen(doc,'pointerdown',pointerDown);listen(doc,'pointermove',move,{passive:false});listen(doc,'pointerup',e=>end(e));listen(doc,'pointercancel',e=>end(e,true));listen(doc,'scroll',queueDraw,true);
  listen(doc,'pointerover',hoverTarget);listen(doc,'pointermove',hoverTarget,{passive:true});
  listen(doc,'click',e=>{if(o.isPreview()||gesture||inline||Date.now()<suppress||e.target.closest('[data-dbs-ui]'))return;const box=e.target.closest('[data-dbs-node]'),node=box&&o.model.find(o.getDocument(),box.dataset.dbsNode)?.node;if(!node||!area()?.contains(box))return;e.preventDefault();e.stopImmediatePropagation();hoverId=node.id;o.select(node.id);queueDraw();},true);
  listen(doc,'dblclick',e=>{if(o.isPreview()||gesture||e.target.closest('[data-dbs-ui]')||inline)return;const box=e.target.closest('[data-dbs-node]');if(!box||!area()?.contains(box))return;e.preventDefault();e.stopImmediatePropagation();const n=o.model.find(o.getDocument(),box.dataset.dbsNode)?.node;if(o.cardEditor?.(n))o.settings(n.id);else if(n?.type==='image')o.image(n.id);else startInline(e.target);},true);
  listen(doc,'dragover',e=>{if(o.isPreview()||!hasImageTransfer(e))return;e.preventDefault();e.stopImmediatePropagation();clearImageDrop();const image=imageDropTarget(e.target);if(image&&!o.imageBusy?.(image.node.id)){image.marker.classList.add('dbs-image-drop-active');e.dataTransfer.dropEffect='copy';}else e.dataTransfer.dropEffect='none';},true);
  listen(doc,'dragleave',e=>{if(!e.relatedTarget||!doc.documentElement.contains(e.relatedTarget))clearImageDrop();},true);
  listen(doc,'drop',e=>{if(o.isPreview())return;if(!hasImageTransfer(e)){if(inline){e.preventDefault();e.stopImmediatePropagation();insertText(e.dataTransfer?.getData('text/plain')||'');}return;}e.preventDefault();e.stopImmediatePropagation();clearImageDrop();const image=imageDropTarget(e.target);if(!image){o.error(t('Drop the file onto an image frame.'));return;}const files=global.DIGIBLImageUpload.imageFiles(e.dataTransfer);if(files.length!==1){o.error(t(files.length?'Drop one image at a time into this frame.':'Drop an image file here.'));return;}if(inline)finishInline(false);o.select(image.node.id,'image');Promise.resolve(o.dropImage?.(image.node.id,files[0])).catch(error=>o.error(error.message));},true);
  listen(doc,'keydown',e=>{if(e.key==='Escape'&&gesture){e.preventDefault();end(null,true);}if(!inline&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();o.action(e.shiftKey?'redo':'undo');}},true);
 }
 const editable=area();if(editable){editable.classList.add('dbs-designer-area');if(!editable.querySelector('[data-dbs-node]')&&!editable.querySelector('[data-dbs-empty]')){const empty=doc.createElement('div');empty.dataset.dbsEmpty='1';empty.className='dbs-empty-canvas';empty.textContent=t('Drag a row or module here to start');editable.append(empty);}}
 updateImageBusy();queueDraw();}
 listen(top,'pointerup',releaseUI,true);listen(top,'pointercancel',releaseUI,true);listen(global,'blur',releaseUI);
 listen(root,'pointerdown',pointerDown);listen(top,'pointermove',move,{passive:false});listen(top,'pointerup',e=>end(e));listen(top,'pointercancel',e=>end(e,true));listen(top,'click',e=>{if(Date.now()<suppress){e.preventDefault();e.stopImmediatePropagation();}},true);listen(top,'keydown',e=>{if(e.key==='Escape'&&gesture){e.preventDefault();end(null,true);}});
 return {refresh:connect,redraw(){hoverId='';queueDraw();},isEditing:()=>!!inline||!!gesture?.moved,flush:()=>finishInline(false),destroy(){if(inline)finishInline(false);if(gesture)end(null,true);disposed=true;global.clearTimeout(uiReleaseTimer);off.forEach(fn=>fn());if(raf)global.cancelAnimationFrame(raf);layer?.remove();marker?.remove();ghost?.remove();}};
}
global.DIGIBLDesigner={attach};
})(window);
