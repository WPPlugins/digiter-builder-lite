/* Digiter's local content preparation. Output is ordinary editable document nodes. */
(function(global){
'use strict';
const copy=value=>JSON.parse(JSON.stringify(value));
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const presets=[['intro','Introduction'],['split','Text and image'],['cards','Three content cards'],['faq','Questions and answers'],['steps','Step-by-step guide'],['action','Call to action']];
function bounded(value,max=5000){if(typeof value!=='string'||value.length>max)throw Error('Content is too long. Split it into smaller parts.');return value;}
function node(make,type,props={}){const n=make(type);Object.assign(n.props,props);return n;}
function paragraph(value){return '<p>'+escape(bounded(value)).replace(/\n/g,'<br>')+'</p>';}
function fromText(raw,make){
 bounded(raw,50000);const lines=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n'),out=[];let i=0;
 const special=s=>/^(#{1,4})\s+|^\s*(?:[-*+] |\d+[.)] )|^>\s?|^\s*(?:---+|\*\*\*+)\s*$/.test(s);
 while(i<lines.length){
  const line=lines[i];if(!line.trim()){i++;continue;}
  const heading=line.match(/^(#{1,4})\s+(.+)$/);
  if(heading){out.push(node(make,'heading',{text:bounded(heading[2].trim()),level:'h'+heading[1].length}));i++;}
  else if(/^\s*(?:---+|\*\*\*+)\s*$/.test(line)){out.push(node(make,'divider'));i++;}
  else if(/^>\s?/.test(line)){const text=[];while(i<lines.length&&/^>\s?/.test(lines[i]))text.push(lines[i++].replace(/^>\s?/,''));out.push(node(make,'quote',{quote:bounded(text.join('\n'))}));}
  else if(/^\s*(?:[-*+] |\d+[.)] )/.test(line)){
   const ordered=/^\s*\d+[.)] /.test(line),pattern=ordered?/^\s*\d+[.)] (.*)$/:/^\s*[-*+] (.*)$/;const items=[];
   while(i<lines.length&&pattern.test(lines[i])){items.push({text:bounded(lines[i++].match(pattern)[1])});if(items.length>50)throw Error('A list supports at most 50 items.');}
   out.push(node(make,'list',{items,style:ordered?'number':'bullet'}));
  }else{const text=[line];i++;while(i<lines.length&&lines[i].trim()&&!special(lines[i]))text.push(lines[i++]);out.push(node(make,'text',{content:paragraph(text.join('\n'))}));}
  if(out.length>100)throw Error('Prepare at most 100 text elements at once.');
 }
 if(!out.length)throw Error('Enter content before preparing a preview.');return out;
}
function separatorOf(raw){
 let quoted=false,counts={',':0,';':0,'\t':0};
 for(let i=0;i<raw.length;i++){const c=raw[i];if(c==='"'){if(quoted&&raw[i+1]==='"'){i++;continue;}quoted=!quoted;}else if(!quoted){if(c==='\n'||c==='\r')break;if(c in counts)counts[c]++;}}
 return Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
}
function parseTable(raw,separator='auto'){
 bounded(raw,100000);raw=raw.replace(/^\uFEFF/,'');const delim=separator==='auto'?separatorOf(raw):separator;
 if(![',',';','\t'].includes(delim))throw Error('Choose a supported separator.');
 const rows=[];let row=[],cell='',state='plain';
 function pushCell(){row.push(cell);cell='';state='plain';if(row.length>12)throw Error('Use at most 12 columns.');}
 function pushRow(){if(row.some(v=>v.trim()!==''))rows.push(row);row=[];if(rows.length>51)throw Error('Import at most 50 data rows at once.');}
 for(let i=0;i<raw.length;i++){
  const c=raw[i];
  if(state==='quoted'){if(c==='"'){if(raw[i+1]==='"'){cell+='"';i++;}else state='closed';}else cell+=c;continue;}
  if(c===delim){pushCell();continue;}
  if(c==='\n'||c==='\r'){pushCell();pushRow();if(c==='\r'&&raw[i+1]==='\n')i++;continue;}
  if(state==='closed'){if(c===' '||c==='\t')continue;throw Error('Invalid CSV: unexpected text after a quoted cell.');}
  if(c==='"'){if(cell!=='')throw Error('Invalid CSV: quote an entire cell, not part of it.');state='quoted';}else cell+=c;
 }
 if(state==='quoted')throw Error('Invalid CSV: a quoted cell is not closed.');pushCell();pushRow();
 if(rows.length<2)throw Error('Include a header row and at least one data row.');
 const headers=rows.shift().map(s=>s.trim());
 if(headers.some(s=>!s||s.length>100)||new Set(headers).size!==headers.length)throw Error('Column names must be non-empty and unique.');
 if(rows.some(r=>r.length!==headers.length))throw Error('Every row must have the same number of columns as the header.');
 return {headers,rows};
}
function webURL(value){
 const text=bounded(value.trim(),2000);if(!text)return '';
 if(/[\u0000-\u0020\\]/.test(text))throw Error('Links and image addresses must be valid web URLs.');
 if(/^\/(?!\/)/.test(text))return text;
 try{const url=new URL(text);if(['http:','https:'].includes(url.protocol)&&url.hostname&&!url.username&&!url.password)return url.href;}catch(e){}
 throw Error('Links and image addresses must be valid web URLs.');
}
function fromTable(table,mapping,make,columns=3){
 if(!table.headers.includes(mapping.title))throw Error('Choose a title column.');
 const index=Object.fromEntries(Object.entries(mapping).map(([key,name])=>{if(name&&!table.headers.includes(name))throw Error('Read columns again after changing the data.');return [key,name?table.headers.indexOf(name):-1];}));
 const get=(r,k)=>index[k]>=0?r[index[k]].trim():'';
 const count=Math.max(1,Math.min(4,Math.floor(Number(columns)||3))),grid=node(make,'section',{columns:String(count),columnsTablet:Math.min(2,count),columnsMobile:1,padding:0});
 grid.style.label='Imported content cards';
 grid.children=table.rows.map((r,i)=>{
  const title=bounded(get(r,'title'),200);if(!title)throw Error('Every imported card needs a title.');
  const card=node(make,'story',{title,summary:bounded(get(r,'summary'),5000),kicker:bounded(get(r,'category'),200),url:webURL(get(r,'link'))});
  card.props.image={...card.props.image,url:webURL(get(r,'image')),alt:bounded(get(r,'alt'),500)};card.style.label=title;return card;
 });return [grid];
}
function fromSections(queue,make,t=s=>s){
 if(!queue.length)throw Error('Choose at least one section.');if(queue.length>12)throw Error('Choose at most 12 sections at once.');
 const title=(text,level='h2')=>node(make,'heading',{text,level});const text=value=>node(make,'text',{content:paragraph(value)});
 return queue.map(item=>{
  if(!presets.some(p=>p[0]===item.type))throw Error('Choose a supported section.');
  const name=bounded(item.title.trim(),200)||t(presets.find(p=>p[0]===item.type)[1]);
  const section=node(make,'section',{columns:'1',padding:24});section.style.label=name;
  const help=t('Replace this text with your own content.');
  if(item.type==='intro')section.children=[title(name),text(help)];
  if(item.type==='split'){
   section.props.structure='columns';section.props.columns='2';section.props.widths='50,50';
   const left=node(make,'column'),right=node(make,'column');left.children=[title(name),text(help)];right.children=[node(make,'image')];section.children=[left,right];
  }
  if(item.type==='cards'){
   const grid=node(make,'section',{columns:'3',columnsTablet:2,columnsMobile:1,padding:0});
   grid.children=[1,2,3].map(i=>node(make,'story',{title:t('Card')+' '+i,summary:help}));section.children=[title(name),grid];
  }
  if(item.type==='faq')section.children=[title(name),node(make,'accordion',{items:[1,2,3].map(i=>({title:t('Question')+' '+i,content:paragraph(help)}))})];
  if(item.type==='steps')section.children=[title(name),node(make,'steps',{items:[1,2,3].map(i=>({title:t('Step')+' '+i,content:paragraph(help)}))})];
  if(item.type==='action')section.children=[node(make,'callout',{title:name,content:paragraph(help),action:'no',layout:'vertical'})];
  return section;
 });
}
function appendTo(doc,nodes,selected='',where='end',model=global.DIGIBLLayout){
 const next=copy(doc);let index=next.nodes.length;
 if(where==='after'){
  const contains=n=>n.id===selected||(n.children||[]).some(contains);const at=next.nodes.findIndex(contains);
  if(at<0)throw Error('The selected section changed. Prepare the preview again.');index=at+1;
 }
 next.nodes.splice(index,0,...copy(nodes));model.check(next);return {doc:next,selected:nodes[0]?.id||selected};
}
function mount(root,{make,t=s=>s,preview,insert,css,hasSelection=false,onDirty=()=>{}}){
 let serial=0,candidate=null,dirty=false,queue=[],table=null,parsedRaw='',disposed=false;
 const $=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s));
 const button=(key,label)=>'<button type="button" class="dbs-ui-btn" data-author-'+key+'>'+escape(t(label))+'</button>';
 root.innerHTML='<p>'+escape(t('Prepare content, preview it, then add editable elements to this page.'))+'</p><label>'+escape(t('Creation method'))+'<select data-author-mode><option value="text">'+escape(t('Text to elements'))+'</option><option value="sections">'+escape(t('Compose sections'))+'</option><option value="table">'+escape(t('Table to cards'))+'</option></select></label>'+
 '<section data-author-pane="text"><p>'+escape(t('Use # to #### for headings, blank lines for paragraphs, - or 1. for lists, > for quotes and --- for a divider. Other text stays literal.'))+'</p><label>'+escape(t('Your text'))+'<textarea data-author-text rows="9" maxlength="50000"></textarea></label></section>'+
 '<section data-author-pane="sections" hidden><div class="dbs-author-presets">'+presets.map(([key,label])=>'<button type="button" class="dbs-ui-btn" data-author-add="'+key+'">'+escape(t(label))+'</button>').join('')+'</div><ol data-author-queue></ol></section>'+
 '<section data-author-pane="table" hidden><p>'+escape(t('Paste a table or load a UTF-8 CSV/TSV file. The first row contains column names. Up to 50 cards.'))+'</p><label>'+escape(t('CSV or TSV file'))+'<input type="file" data-author-file accept=".csv,.tsv,text/csv,text/tab-separated-values"></label><label>'+escape(t('Table data'))+'<textarea data-author-table rows="6" maxlength="100000"></textarea></label><label>'+escape(t('Separator'))+'<select data-author-separator><option value="auto">'+escape(t('Automatic'))+'</option><option value=",">'+escape(t('Comma'))+'</option><option value=";">'+escape(t('Semicolon'))+'</option><option value="tab">'+escape(t('Tab'))+'</option></select></label>'+button('columns','Read columns')+'<div data-author-mapping></div></section>'+
 '<div class="dbs-author-actions"><label>'+escape(t('Insert position'))+'<select data-author-position><option value="end">'+escape(t('End of page'))+'</option>'+(hasSelection?'<option value="after">'+escape(t('After selected section'))+'</option>':'')+'</select></label>'+button('preview','Preview content')+'<button type="button" class="dbs-ui-btn dbs-primary" data-author-insert disabled>'+escape(t('Add to page'))+'</button></div><p data-author-status role="status" aria-live="polite"></p><iframe data-author-frame title="'+escape(t('Content preview'))+'" sandbox="" hidden></iframe>';
 function message(value,error=false){const status=$('[data-author-status]');status.textContent=t(value);status.classList.toggle('dbs-author-error',error);}
 function invalidate(){serial++;candidate=null;dirty=true;onDirty();$('[data-author-insert]').disabled=true;$('[data-author-frame]').hidden=true;$('[data-author-preview]').disabled=false;message('Preview content before adding it.');}
 function renderQueue(){
  $('[data-author-queue]').innerHTML=queue.map((item,i)=>'<li data-author-item="'+i+'"><label>'+escape(t('Section title'))+'<input data-author-title maxlength="200" value="'+escape(item.title)+'"></label><div>'+button('up','Move up')+button('down','Move down')+button('remove','Remove')+'</div></li>').join('');
  all('[data-author-item]').forEach((item,i)=>{item.querySelector('[data-author-up]').disabled=i===0;item.querySelector('[data-author-down]').disabled=i===queue.length-1;});
 }
 function loadColumns(){
  const sep=$('[data-author-separator]').value;parsedRaw=$('[data-author-table]').value;table=null;$('[data-author-mapping]').innerHTML='';table=parseTable(parsedRaw,sep==='tab'?'\t':sep);
  const aliases={title:['title','name','naslov','ime','titel'],summary:['summary','description','opis','text','sažetak','sazetak'],category:['category','kategorija'],image:['image','slika','photo','bild'],alt:['alt','alt text'],link:['link','url','poveznica']};
  const labels={title:'Title column',summary:'Description column',category:'Category column',image:'Image URL column',alt:'Image description column',link:'Link column'};
  $('[data-author-mapping]').innerHTML=Object.entries(labels).map(([key,label])=>{const selected=table.headers.find(h=>aliases[key].includes(h.toLowerCase()))||(key==='title'?table.headers[0]:'');return '<label>'+escape(t(label))+'<select data-author-map="'+key+'"><option value="">'+escape(t('Not used'))+'</option>'+table.headers.map(h=>'<option value="'+escape(h)+'"'+(h===selected?' selected':'')+'>'+escape(h)+'</option>').join('')+'</select></label>';}).join('')+'<label>'+escape(t('Card columns'))+'<select data-author-card-columns><option>1</option><option>2</option><option selected>3</option><option>4</option></select></label>';
  message(String(table.rows.length)+' '+t('cards ready for mapping'));
 }
 function build(){
  if($('[data-author-mode]').value==='text')return fromText($('[data-author-text]').value,make);
  if($('[data-author-mode]').value==='sections')return fromSections(queue,make,t);
  if(!table||parsedRaw!==$('[data-author-table]').value)throw Error('Read columns again after changing the data.');
  const mapping=Object.fromEntries(all('[data-author-map]').map(el=>[el.dataset.authorMap,el.value]));return fromTable(table,mapping,make,Number($('[data-author-card-columns]').value));
 }
 root.addEventListener('input',e=>{if(e.target.matches('[data-author-title]'))queue[Number(e.target.closest('[data-author-item]').dataset.authorItem)].title=e.target.value;invalidate();});
 root.addEventListener('change',async e=>{
  invalidate();if(e.target.matches('[data-author-mode]'))all('[data-author-pane]').forEach(el=>el.hidden=el.dataset.authorPane!==e.target.value);
  if(e.target.matches('[data-author-separator]')){table=null;$('[data-author-mapping]').innerHTML='';}
  if(e.target.matches('[data-author-file]')){
   const file=e.target.files[0],token=serial;if(!file)return;
   try{if(file.size>100000)throw Error('The data file must be at most 100 KB.');const content=await file.text();if(disposed||!root.isConnected||token!==serial)return;if(content.includes('\uFFFD'))throw Error('Save the data file as UTF-8 and try again.');$('[data-author-table]').value=content;loadColumns();}catch(error){if(!disposed&&token===serial)message(error.message,true);}
  }
 });
 root.addEventListener('click',async e=>{
  const btn=e.target.closest('button');if(!btn||btn.disabled)return;
  try{
   if(btn.hasAttribute('data-author-add')){if(queue.length>=12)throw Error('Choose at most 12 sections at once.');queue.push({type:btn.dataset.authorAdd,title:t(presets.find(x=>x[0]===btn.dataset.authorAdd)[1])});renderQueue();invalidate();return;}
   const item=btn.closest('[data-author-item]');if(item){const i=Number(item.dataset.authorItem);if(btn.hasAttribute('data-author-remove'))queue.splice(i,1);else if(btn.hasAttribute('data-author-up')&&i>0)[queue[i-1],queue[i]]=[queue[i],queue[i-1]];else if(btn.hasAttribute('data-author-down')&&i<queue.length-1)[queue[i+1],queue[i]]=[queue[i],queue[i+1]];renderQueue();invalidate();return;}
   if(btn.hasAttribute('data-author-columns')){invalidate();loadColumns();return;}
   if(btn.hasAttribute('data-author-preview')){
    invalidate();const token=serial,nodes=build(),where=$('[data-author-position]').value;btn.disabled=true;message('Preparing preview…');
    try{const result=await preview(nodes,where);if(disposed||!root.isConnected||token!==serial)return;
     candidate={nodes,where,stamp:result.stamp};const frame=$('[data-author-frame]');
     frame.srcdoc='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; img-src https: http: data:; style-src &#39;unsafe-inline&#39; https: http:; font-src https: http: data:"><link rel="stylesheet" href="'+escape(css)+'"><style>body{margin:0;padding:12px;background:white}.dbs-placeholder{padding:20px;background:#eef4ff;border:1px dashed #7594bb}</style></head><body>'+result.html+'</body></html>';
     frame.hidden=false;$('[data-author-insert]').disabled=false;message('Preview ready. Adding creates one undoable change; publishing stays separate.');
    }catch(error){if(!disposed&&root.isConnected&&token===serial)message(error.message,true);}finally{if(!disposed&&token===serial)btn.disabled=false;}return;
   }
   if(btn.hasAttribute('data-author-insert')&&candidate){btn.disabled=true;try{insert(candidate.nodes,candidate.where,candidate.stamp);dirty=false;}catch(error){candidate=null;message(error.message,true);}}
  }catch(error){message(error.message,true);}
 });
 const shortcut=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();e.stopPropagation();message('Preview content, then use Add to page.');}};
 const modal=root.closest('dialog')||root;modal.addEventListener('keydown',shortcut);
 const unload=e=>{if(dirty&&root.isConnected){e.preventDefault();e.returnValue='';}};global.addEventListener('beforeunload',unload);
 return {canClose:()=>!dirty||global.confirm(t('Discard the prepared content?')),destroy(){disposed=true;serial++;global.removeEventListener('beforeunload',unload);modal.removeEventListener('keydown',shortcut);}};
}
global.DIGIBLAuthoring={fromText,parseTable,fromTable,fromSections,appendTo,presets,mount};
})(typeof window!=='undefined'?window:globalThis);
