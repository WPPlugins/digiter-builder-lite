/* Digiter workflow tools. Document writes use the editor's existing undo/save boundary. */
(function (g) {
 'use strict';
 const copy = value => JSON.parse(JSON.stringify(value));
 const equal = (a,b) => stable(a) === stable(b);
 function stable(value) {
  if (Array.isArray(value)) return '['+value.map(stable).join(',')+']';
  if (value && typeof value === 'object') return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stable(value[k])).join(',')+'}';
  return JSON.stringify(value);
 }
 function visual(style, groups, selected=Object.keys(groups)) {
  const result={};
  for (const name of selected) for (const key of groups[name]?.keys || []) {
   if (Object.hasOwn(style||{},key)) result[key]=copy(style[key]);
  }
  return result;
 }
 function paste(target, source, groups, selected) {
  return {...copy(target||{}), ...visual(source,groups,selected)};
 }
 function label(node, modules) {
  return String(node.style?.label || node.props?.title || node.props?.text || modules[node.type]?.label || node.type).replace(/<[^>]*>/g,'').slice(0,140);
 }
 function outline(nodes, query='', collapsed=[], modules={}) {
  const terms=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean), hidden=new Set(collapsed), rows=[];
  function scan(list,depth,parent,ancestors) {
   for(const node of list||[]) {
    const title=label(node,modules), text=[title,node.id,node.type,modules[node.type]?.label].join(' ').toLocaleLowerCase();
    const match=terms.every(term=>text.includes(term));
    const row={id:node.id,title,type:node.type,depth,parent,ancestors,children:!!node.children?.length,expanded:!hidden.has(node.id),match};
    const start=rows.length;rows.push(row);
    if(terms.length||row.expanded) scan(node.children,depth+1,node.id,[...ancestors,node.id]);
    if(terms.length&&!match&&!rows.slice(start+1).some(item=>item.match)) rows.splice(start);
   }
  }
  scan(nodes,0,'',[]);return rows;
 }
 function changes(before, after, modules={}) {
  const items=[], left=new Map(), right=new Map();
  function collect(nodes,map,parent='') {for(const node of nodes||[]) {map.set(node.id,{node,parent,siblings:(nodes||[]).map(n=>n.id)});collect(node.children,map,node.id);}}
  collect(before?.nodes,left);collect(after?.nodes,right);
  for(const key of ['title','excerpt','settings']) if(!equal(before?.[key],after?.[key])) items.push({kind:'page',id:'',title:key,fields:[key]});
  for(const [id,entry] of left) if(!right.has(id)) items.push({kind:'removed',id,title:label(entry.node,modules),fields:[]});
  for(const [id,entry] of right) {
   const previous=left.get(id), title=label(entry.node,modules);
   if(!previous){items.push({kind:'added',id,title,fields:[]});continue;}
   const fields=['type','props','style','bindings','slot'].filter(key=>!equal(previous.node[key]??{},entry.node[key]??{}));
   if(fields.length) items.push({kind:'changed',id,title,fields});
   const common = siblings => siblings.filter(sibling=>left.has(sibling)&&right.has(sibling)&&left.get(sibling).parent===right.get(sibling).parent);
   if(previous.parent!==entry.parent || common(previous.siblings).indexOf(id)!==common(entry.siblings).indexOf(id)) items.push({kind:'moved',id,title,fields:[]});
  }
  return items;
 }
 g.DIGIBLWorkflowModel={visual,paste,outline,changes,label};
 let a=null, structureState={key:'',query:'',collapsed:[]};
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const tr=value=>a.t(value);
 const button=(name,text,extra='')=>'<button type="button" class="dbs-ui-btn" data-workflow="'+name+'" '+extra+'>'+esc(tr(text))+'</button>';
 function configure(adapter){a=adapter;}
 function openDialog(html){const modal=a.dialog(html);modal.classList.add('dbs-workflow-dialog');return modal;}
 function storageKey(){return 'dbs-structure:'+a.site+':'+a.user+':'+a.documentKey();}
 function state(){
  const key=storageKey();if(structureState.key===key)return structureState;
  structureState={key,query:'',collapsed:[]};
  try{const ids=JSON.parse(sessionStorage.getItem(key));if(Array.isArray(ids))structureState.collapsed=ids.filter(id=>typeof id==='string').slice(0,300);}catch(e){}
  return structureState;
 }
 function remember(){try{sessionStorage.setItem(structureState.key,JSON.stringify(structureState.collapsed));}catch(e){}}
 function reveal(id){
  a.select(id);
  try{const node=a.frame()?.contentDocument?.querySelector('[data-dbs-node="'+CSS.escape(id)+'"]');node?.scrollIntoView({block:'center',behavior:'auto'});}catch(e){}
 }
 function renderStructure(host){
  const s=state();
  host.innerHTML='<div class="dbs-structure-controls"><label>'+esc(tr('Search structure'))+'<input type="search" data-structure-search value="'+esc(s.query)+'" placeholder="'+esc(tr('Name, element type or ID'))+'"></label><div>'+button('expand','Expand all')+button('collapse','Collapse all')+'</div><p class="digibl-helper">'+esc(tr('Drag the handle to move. Drop above, below or inside a row/column; use the side edges to place beside.'))+' '+esc(tr('Arrow keys navigate. Enter selects. Search includes nested elements.'))+'</p></div><div class="dbs-outline" data-structure-tree></div><p data-structure-count role="status" class="digibl-helper"></p><div data-drop-root class="dbs-root-drop">+ '+esc(tr('Add module'))+'</div>';
  const input=host.querySelector('[data-structure-search]'),tree=host.querySelector('[data-structure-tree]');
  function draw(focusId=''){
   const rows=outline(a.doc()?.nodes,s.query,s.collapsed,a.modules);
   tree.innerHTML=rows.map(row=>'<div class="dbs-outline-item dbs-structure-row" data-outline-id="'+esc(row.id)+'" draggable="true" style="--depth:'+row.depth+'">'+(row.children?'<button type="button" class="dbs-structure-toggle" data-collapse="'+esc(row.id)+'" aria-label="'+esc(tr('Toggle section')+': '+row.title)+'" aria-expanded="'+(s.query.trim()?'true':String(row.expanded))+'" '+(s.query.trim()?'disabled':'')+'>'+(s.query.trim()||row.expanded?'▾':'▸')+'</button>':'<span class="dbs-structure-spacer"></span>')+'<button type="button" class="dbs-structure-grip" data-dbs-move="'+esc(row.id)+'" title="'+esc(tr('Drag this element'))+'" aria-label="'+esc(tr('Drag this element')+': '+row.title)+'">⠿</button><button type="button" data-structure-select="'+esc(row.id)+'" '+(a.selected()===row.id?'aria-current="true"':'')+' title="'+esc(row.title)+'"><span class="dbs-outline-icon">'+a.moduleIcon(row.type)+'</span><span>'+esc(row.title)+'</span></button></div>').join('');
   host.querySelector('[data-structure-count]').textContent=rows.length+' '+tr('visible elements');
   if(!rows.length)tree.innerHTML='<p class="digibl-helper">'+esc(tr('No matching elements.'))+'</p>';
   a.bindDrags(tree);a.highlight();
   if(focusId)tree.querySelector('[data-structure-select="'+CSS.escape(focusId)+'"]')?.focus({preventScroll:true});
  }
  input.oninput=()=>{s.query=input.value;draw();};
  host.querySelector('[data-workflow=expand]').onclick=()=>{s.collapsed=[];remember();draw();};
  host.querySelector('[data-workflow=collapse]').onclick=()=>{s.collapsed=[];a.walk(a.doc().nodes,n=>{if(n.children?.length)s.collapsed.push(n.id);});s.query='';input.value='';remember();draw();};
  tree.onclick=event=>{
   const toggle=event.target.closest('[data-collapse]'),select=event.target.closest('[data-structure-select]');
   if(toggle){event.stopPropagation();const id=toggle.dataset.collapse;s.collapsed=s.collapsed.includes(id)?s.collapsed.filter(x=>x!==id):[...s.collapsed,id];remember();draw(id);}
   else if(select){event.stopPropagation();reveal(select.dataset.structureSelect);}
  };
  tree.onkeydown=event=>{
   const current=event.target.closest('[data-structure-select]');if(!current||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
   const rows=outline(a.doc().nodes,s.query,s.collapsed,a.modules),at=rows.findIndex(row=>row.id===current.dataset.structureSelect),row=rows[at];if(!row)return;
   let next=null;
   if(event.key==='ArrowDown')next=rows[Math.min(rows.length-1,at+1)]?.id;
   else if(event.key==='ArrowUp')next=rows[Math.max(0,at-1)]?.id;
   else if(event.key==='Home')next=rows[0]?.id;
   else if(event.key==='End')next=rows.at(-1)?.id;
   else if(event.key==='ArrowRight'){if(row.children&&!row.expanded&&!s.query.trim()){s.collapsed=s.collapsed.filter(id=>id!==row.id);remember();draw(row.id);}else if(rows[at+1]?.parent===row.id)next=rows[at+1].id;}
   else if(event.key==='ArrowLeft'){if(row.children&&row.expanded&&!s.query.trim()){s.collapsed.push(row.id);remember();draw(row.id);}else next=row.parent;}
   else return;
   event.preventDefault();event.stopPropagation();if(next)tree.querySelector('[data-structure-select="'+CSS.escape(next)+'"]')?.focus({preventScroll:true});
  };
  draw();
 }
 function clipboardKey(){return 'dbs-visual-style:'+a.site+':'+a.user;}
 let clipboard=null;
 function copyStyle(){
  a.flush();const node=a.node();if(!node)return;
  clipboard={version:1,style:visual(node.style,a.groups)};
  try{localStorage.setItem(clipboardKey(),JSON.stringify(clipboard));}catch(e){}
  a.toast(tr('Style copied.'));
 }
 function pasteStyle(){
  let source=clipboard;
  try{const stored=JSON.parse(localStorage.getItem(clipboardKey()));if(stored?.version===1&&stored.style)source=stored;}catch(e){}
  if(!source?.style){a.toast(tr('Copy a style first.'),true);return;}
  chooseStyle(source.style,tr('Paste style'));
 }
 function chooseStyle(source,title){
  a.flush();const target=a.node();if(!target)return;
  const id=target.id,session=a.session(),modal=openDialog('<h2>'+esc(title)+'</h2><p>'+esc(tr('Choose which visual settings to apply. Text, links, visibility, schedules and grid position are preserved.'))+'</p><fieldset class="dbs-style-groups"><legend>'+esc(tr('Style groups'))+'</legend>'+Object.entries(a.groups).map(([key,group])=>'<label><input type="checkbox" data-style-group="'+esc(key)+'" checked> '+esc(tr(group.label))+'</label>').join('')+'</fieldset><p data-style-impact role="status"></p>'+button('apply-style','Apply selected styles'));
  const groups=()=>Array.from(modal.querySelectorAll('[data-style-group]:checked')).map(input=>input.dataset.styleGroup);
  const report=()=>{const current=a.node(id);const selected=visual(source,a.groups,groups());const count=Object.keys(selected).filter(key=>!equal(current?.style?.[key],selected[key])).length;modal.querySelector('[data-style-impact]').textContent=count+' '+tr('visual settings will change');modal.querySelector('[data-workflow=apply-style]').disabled=!count;};
  modal.querySelectorAll('[data-style-group]').forEach(input=>input.onchange=report);
  modal.querySelector('[data-workflow=apply-style]').onclick=()=>{
   if(session!==a.session()||!a.node(id)){a.toast(tr('The page changed. Reopen this tool.'),true);return;}
   a.commitStyle(id,paste(a.node(id).style,source,a.groups,groups()),title);a.close();
  };report();
 }
 function savedStyles(){
  a.flush();const target=a.node();if(!target){a.toast(tr('Select an element first.'),true);return;}
  const session=a.session(),id=target.id,modal=openDialog('<h2>'+esc(tr('Saved styles'))+'</h2><p>'+esc(tr('Private presets saved to your account on this site. Applying a preset creates an independent style copy.'))+'</p><form data-style-save><label>'+esc(tr('Preset name'))+'<input name="name" required maxlength="100"></label><button type="submit" class="dbs-ui-btn">'+esc(tr('Save selected style'))+'</button></form><p data-style-message role="status"></p><div data-style-list>'+esc(tr('Loading…'))+'</div>');
  const live=()=>modal.isConnected&&session===a.session()&&!!a.node(id),message=modal.querySelector('[data-style-message]'),host=modal.querySelector('[data-style-list]');
  let list=[],busy=true;
  function draw(){host.innerHTML=list.length?list.map((item,index)=>'<div class="dbs-saved-style"><strong>'+esc(item.name)+'</strong><div>'+button('use-style','Apply','data-index="'+index+'"')+button('delete-style','Delete preset','data-index="'+index+'"')+'</div></div>').join(''):'<p>'+esc(tr('No saved styles yet.'))+'</p>';}
  async function load(){busy=true;try{const response=await a.api('style-presets');if(!live())return;if(!Array.isArray(response))throw Error(tr('Invalid preset response.'));list=response;draw();}catch(e){if(live()){message.textContent=e.message;host.innerHTML=button('retry-styles','Retry');}}finally{busy=false;}}
  modal.querySelector('form').onsubmit=async event=>{
   event.preventDefault();if(busy||!live())return;const name=event.target.elements.name.value.trim();if(!name)return;
   busy=true;const submit=event.target.querySelector('button');submit.disabled=true;message.textContent=tr('Saving…');
   try{const item=await a.api('style-presets','POST',{name,style:visual(a.node(id).style,a.groups)});if(!live())return;list.unshift(item);draw();message.textContent=tr('Style saved.');event.target.reset();}
   catch(e){if(live())message.textContent=e.message;}finally{busy=false;if(live())submit.disabled=false;}
  };
  host.onclick=async event=>{
   const btn=event.target.closest('[data-workflow]');if(!btn||busy||!live())return;
   if(btn.dataset.workflow==='retry-styles'){load();return;}
   const item=list[Number(btn.dataset.index)];if(!item)return;
   if(btn.dataset.workflow==='use-style'){a.select(id);chooseStyle(item.style,item.name);return;}
   if(btn.dataset.workflow==='delete-style'){
    // The second click confirms deletion of a reusable personal preset.
    if(btn.dataset.confirm!=='yes'){btn.dataset.confirm='yes';btn.textContent=tr('Confirm delete');return;}
    busy=true;btn.disabled=true;
    try{await a.api('style-presets/'+encodeURIComponent(item.id),'DELETE');if(!live())return;list=list.filter(value=>value.id!==item.id);draw();message.textContent=tr('Preset removed.');}
    catch(e){if(live()){message.textContent=e.message;btn.disabled=false;}}finally{busy=false;}
   }
  };load();
 }
 function compare(entry){
  a.flush();const changesList=changes(a.canonical(entry.doc),a.canonical(a.doc()),a.modules),kinds={page:'Page settings',added:'Added',removed:'Removed',changed:'Changed',moved:'Moved'},fields={props:'Content',style:'Design',bindings:'Dynamic sources',slot:'Content slots',type:'Element type'};
  openDialog('<h2>'+esc(tr('Compare with working draft'))+'</h2><p>'+esc(tr('Differences from this saved version to your current working draft. Nothing is restored or saved.'))+'</p><p>'+esc(entry.doc.title||tr('Untitled'))+'</p>'+(changesList.length?'<div class="dbs-version-diff">'+changesList.map(item=>'<article><span class="dbs-diff-kind">'+esc(tr(kinds[item.kind]))+'</span><strong>'+esc(item.title)+'</strong>'+(item.fields.length?'<small>'+item.fields.map(field=>esc(tr(fields[field]||field))).join(', ')+'</small>':'')+'</article>').join('')+'</div>':'<p>'+esc(tr('No differences.'))+'</p>'));
 }
 g.DIGIBLWorkflow={configure,renderStructure,copyStyle,pasteStyle,savedStyles,compare};
})(typeof window!=='undefined'?window:globalThis);
