/* Compact, accessible typography for plain card fields.
 * Rich text retains WordPress' own TinyMCE editing engine and selection history.
 * Plain headings remain plain text: buttons format their complete text part.
 */
(function (g) {
'use strict';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy = value => JSON.parse(JSON.stringify(value));
// Controls use Word-style points; stored numeric sizes keep their CSS-pixel contract.
const toPoints = value => Math.round((Number(value)||0)*0.75*10000)/10000;
const toPixels = value => Math.round((Number(value)||0)*4/3*1000000)/1000000;
const defaultSize = role => role==='kicker'?toPixels(13.75):role==='title'?26:12;
const fontSizes = '8pt 9pt 10pt 11pt 12pt 14pt 16pt 18pt 20pt 22pt 24pt 26pt 28pt 36pt 48pt 72pt 90pt';
const systemFonts = () => g.DIGIBLFonts?.system() || Object.entries(g.DIGIBL_CONFIG?.fontLibrary?.system || {}).map(([id,v])=>({id,name:v[0],stack:v[1]}));
const families = () => [['inherit','Theme font'],...systemFonts().map(f=>[f.id,f.name])];
const stacks = new Proxy({}, {get:(_,id)=>systemFonts().find(f=>f.id===id)?.stack});
const lines = {
 left:'M3 4h18M3 9h12M3 14h18M3 19h12',center:'M3 4h18M6 9h12M3 14h18M6 19h12',
 right:'M3 4h18M9 9h12M3 14h18M9 19h12',justify:'M3 4h18M3 9h18M3 14h18M3 19h18',
 undo:'M9 5 3 11l6 6M3 11h10a7 7 0 0 1 7 7',redo:'m15 5 6 6-6 6M21 11h-10a7 7 0 0 0-7 7',
 reset:'m5 15 8-10 6 5-8 10H7l-4-4 8-10M12 20h9',increase:'m6 15 6-6 6 6',decrease:'m6 9 6 6 6-6',more:'M3 6h18M3 12h18M3 18h18M8 3v6M16 9v6M10 15v6'
};
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+lines[name]+'"/></svg>';
function markup(o) {
 const t=o.t||String;
 const button=(action,name,content,toggle=true)=>'<button type="button" data-type-action="'+action+'" title="'+esc(t(name))+'" aria-label="'+esc(t(name))+'"'+(toggle?' aria-pressed="false"':'')+'>'+content+'</button>';
 const opt=(k,text)=>'<option value="'+esc(k)+'">'+esc(t(text))+'</option>';
 const heading=o.levels?.length?'<select data-type-level title="'+esc(t('Heading level'))+'" aria-label="'+esc(t('Heading level'))+'">'+o.levels.map(v=>opt(v,v.toUpperCase())).join('')+'</select>':'';
 return '<div class="dbs-typebar" data-typebar="'+esc(o.key)+'" data-type-role="'+esc(o.role)+'" role="group" aria-label="'+esc(t('Text typography'))+'">'+
 '<div class="dbs-typebar-row" role="toolbar" aria-label="'+esc(t('Font and text style'))+'">'+
 '<select data-type-preset aria-label="'+esc(t('Text style'))+'" title="'+esc(t('Text style'))+'">'+[['','Text style'],['body','Normal text'],['title','Headline'],['subtitle','Subtitle'],['caption','Caption']].map(([k,n])=>opt(k,n)).join('')+'</select>'+
 '<select data-type-key="family" class="dbs-typebar-family" aria-label="'+esc(t('Font family'))+'" title="'+esc(t('Font family'))+'">'+families().map(([k,n])=>opt(k,n)).join('')+'</select>'+
 '<div class="dbs-typebar-size" title="'+esc(t('Font size (pt)'))+'"><input type="number" min="0.75" max="90" step="any" data-type-key="size" aria-label="'+esc(t('Font size (pt)'))+'" placeholder="Auto"><span class="dbs-typebar-unit" aria-hidden="true">pt</span><div class="dbs-typebar-steppers">'+button('size-up','Increase font size',icon('increase'),false)+button('size-down','Decrease font size',icon('decrease'),false)+'</div></div>'+
 button('bold','Bold','<b>B</b>')+button('italic','Italic','<i>I</i>')+button('underline','Underline','<u>U</u>')+button('strike','Strikethrough','<s>S</s>')+
 '<label class="dbs-typebar-color" title="'+esc(t('Text colour'))+'"><span aria-hidden="true">A</span><input type="color" data-type-key="color" aria-label="'+esc(t('Text colour'))+'"></label></div>'+
 '<div class="dbs-typebar-row" role="toolbar" aria-label="'+esc(t('Alignment and editing'))+'">'+heading+
 button('symbols','Special characters','Ω',false)+['left','center','right','justify'].map(v=>button(v,({left:'Align left',center:'Align centre',right:'Align right',justify:'Justify'})[v],icon(v))).join('')+
 '<span class="dbs-typebar-separator" aria-hidden="true"></span>'+button('undo','Undo text change',icon('undo'),false)+button('redo','Redo text change',icon('redo'),false)+button('reset','Clear text formatting',icon('reset'),false)+
 '<button type="button" data-type-action="more" aria-expanded="false" title="'+esc(t('More text options'))+'" aria-label="'+esc(t('More text options'))+'">'+icon('more')+'</button>'+
 '<small class="dbs-typebar-device" title="'+esc(t('Size and alignment apply to the selected device.'))+'">'+esc(t(o.device))+'</small></div>'+
 '<div class="dbs-typebar-extra" hidden><label>'+esc(t('Font weight'))+'<select data-type-key="weight">'+opt('0','Theme default')+[100,200,300,400,500,600,700,800,900].map(v=>opt(v,String(v))).join('')+'</select></label>'+
 '<label>'+esc(t('Number style'))+'<select data-type-key="numeric">'+[['normal','Default numbers'],['lining-nums','Lining figures'],['oldstyle-nums','Old-style figures'],['tabular-nums','Tabular figures'],['proportional-nums','Proportional figures'],['tabular-nums lining-nums','Tabular lining figures'],['diagonal-fractions','Fractions'],['ordinal','Ordinals'],['slashed-zero','Slashed zero']].map(([v,n])=>opt(v,n)).join('')+'</select><small>'+esc(t('Requires support in the selected font.'))+'</small></label>'+
 '<label>'+esc(t('Line height'))+'<input type="number" min="0" max="3" step="0.05" data-type-key="lineHeight" placeholder="Auto"></label>'+
 '<label>'+esc(t('Letter spacing (px)'))+'<input type="number" min="-3" max="12" step="0.1" data-type-key="letterSpacing"></label>'+
 '<label>'+esc(t('Letter case'))+'<select data-type-key="transform">'+['inherit','none','uppercase','lowercase','capitalize'].map(v=>opt(v,v==='inherit'?'Theme default':v)).join('')+'</select></label>'+
 '<label>'+esc(t('Line wrapping'))+'<select data-type-key="wrap">'+['inherit','wrap','balance','pretty'].map(v=>opt(v,v==='inherit'?'Theme default':v)).join('')+'</select></label>'+
 '<label>'+esc(t('Last line alignment'))+'<select data-type-key="lastLine">'+['auto','left','center','right','justify'].map(v=>opt(v,v)).join('')+'</select></label>'+
 (o.role==='body'?'<label>'+esc(t('Paragraph spacing (px)'))+'<input type="number" min="0" max="100" step="1" data-type-key="paragraphGap"></label>':'')+
 '<p>'+esc(t('These controls format this complete text field.'))+'</p></div></div>';
}
function mount(root,o) {
 const input=o.input,t=o.t||String,suffix=o.device==='Desktop'?'':o.device;
 let history=[copy(o.snapshot())],index=0,restoring=false,typingAt=0,disposed=false,computed={};
 const at=sel=>root.querySelector(sel),typ=()=>o.getType()||{},key=k=>(k==='size'||k==='align')?k+suffix:k;
 const events=new AbortController(),on=(el,name,fn)=>el.addEventListener(name,fn,{signal:events.signal});
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function record(typing=false) {
  if(disposed||restoring)return;
  const next=copy(o.snapshot());if(same(next,history[index])){refresh();return;}
  const canGroup=typing&&index>0&&index===history.length-1&&Date.now()-typingAt<650;
  history=history.slice(0,index+1);
  if(canGroup)history[index]=next;else{history.push(next);index++;}
  if(history.length>80){history.shift();index--;}
  typingAt=typing?Date.now():0;refresh();
 }
 function change(k,value) {o.setType(key(k),value);record();}
 function travel(delta) {
  const next=index+delta;if(next<0||next>=history.length)return;
  restoring=true;index=next;o.restore(copy(history[index]));input.value=o.snapshot().value;restoring=false;typingAt=0;refresh(undefined,true);
 }
 function refresh(css,force=false) {
  if(disposed)return;if(css)computed=css;const v=typ(),size=v[key('size')]||o.legacySize?.()||0;
  root.querySelectorAll('[data-type-key]').forEach(el=>{
   if(!force&&(document.activeElement===el||(el.type==='number'&&el.value!==''&&!el.checkValidity())))return;const k=el.dataset.typeKey;let val=v[key(k)];
   if(k==='size'){el.value=size?toPoints(size):'';el.placeholder=String(toPoints(parseFloat(computed.fontSize)||defaultSize(o.role)));return;}
   if(k==='color'){val=toHex(val)||toHex(computed.color)||'#183047';el.value=val;el.parentElement.style.setProperty('--dbs-text-color',val);return;}
   if(k==='family'){val=val||'inherit';if(![...el.options].some(x=>x.value===val))el.add(new Option(g.DIGIBLFonts?.known(val)?.name||val,val));}if(k==='numeric')val=val||'normal';if(k==='weight')val=val||0;
   if(['transform','wrap'].includes(k))val=val||'inherit';if(k==='lastLine')val=val||'auto';
   if(['lineHeight','letterSpacing','paragraphGap'].includes(k))val=val||'';
   el.value=val??'';
  });
  const weight=v.weight||parseInt(computed.fontWeight)||400,decoration=v.decoration&&v.decoration!=='inherit'?v.decoration:computed.textDecorationLine||'';
  const active={bold:weight>=600,italic:(v.italic&&v.italic!=='inherit'?v.italic:computed.fontStyle)==='italic',underline:decoration.includes('underline'),strike:decoration.includes('line-through')};
  const align=v[key('align')]&&v[key('align')]!=='inherit'?v[key('align')]:v.align&&v.align!=='inherit'?v.align:computed.textAlign||'left';
  for(const side of ['left','center','right','justify'])active[side]=align===side;
  for(const [name,pressed] of Object.entries(active))at('[data-type-action="'+name+'"]').setAttribute('aria-pressed',String(pressed));
  const trigger=root.querySelector('.dbs-font-trigger');if(trigger){const family=v.family||'inherit';trigger.textContent=t(g.DIGIBLFonts?.known(family)?.name||families().find(([id])=>id===family)?.[1]||family)+' ▾';}
  at('[data-type-action="undo"]').disabled=index<=0;at('[data-type-action="redo"]').disabled=index>=history.length-1;
  if(at('[data-type-level]'))at('[data-type-level]').value=o.getLevel();
  // WYSIWYG for plain fields; the preview remains the authoritative page layout.
  if(!input.hasAttribute('data-card-rich')) {
   const style=input.style;
   style.setProperty('font-size',(size||parseFloat(computed.fontSize)||defaultSize(o.role))+'px','important');
   style.fontFamily=(v.family&&v.family!=='inherit'?g.DIGIBLFonts?.stack(v.family)||stacks[v.family]:computed.fontFamily)||'system-ui, sans-serif';style.fontVariantNumeric=v.numeric||'normal';
   style.fontWeight=String(weight);style.fontStyle=active.italic?'italic':'normal';
   style.textDecoration=(active.underline?'underline ':'')+(active.strike?'line-through':'')||'none';
   style.textAlign=align;style.color=v.color||computed.color||'#183047';
   style.lineHeight=v.lineHeight?String(v.lineHeight):'1.4';style.letterSpacing=(v.letterSpacing||0)+'px';
   style.textTransform=v.transform&&v.transform!=='inherit'?v.transform:'none';
   style.backgroundColor=o.background?.()||computed.backgroundColor||'#ffffff';
  }
 }
 on(root,'click',e=>{
  const button=e.target.closest('[data-type-action]');if(!button||button.disabled)return;
  const action=button.dataset.typeAction;
  if(action==='size-up'||action==='size-down'){const size=at('[data-type-key="size"]');const n=Number(size.value)||toPoints(parseFloat(computed.fontSize))||12;const next=Math.min(90,Math.max(.75,Math.round((n+(action==='size-up'?1:-1))*10000)/10000));size.value=String(next);change('size',toPixels(next));return;}
  if(action==='symbols'){g.DIGIBLCharacters?.plain(input,{t});return;}
  if(action==='more'){const extra=at('.dbs-typebar-extra');extra.hidden=!extra.hidden;button.setAttribute('aria-expanded',String(!extra.hidden));return;}
  if(action==='undo'||action==='redo'){travel(action==='undo'?-1:1);return;}
  if(action==='reset'){o.reset();record();refresh(undefined,true);return;}
  if(['left','center','right','justify'].includes(action)){change('align',action);return;}
  const pressed=button.getAttribute('aria-pressed')==='true';
  if(action==='bold')change('weight',pressed?400:700);
  if(action==='italic')change('italic',pressed?'normal':'italic');
  if(action==='underline'||action==='strike'){
   const underline=action==='underline'?!pressed:at('[data-type-action="underline"]').getAttribute('aria-pressed')==='true';
   const strike=action==='strike'?!pressed:at('[data-type-action="strike"]').getAttribute('aria-pressed')==='true';
   change('decoration',underline&&strike?'underline line-through':underline?'underline':strike?'line-through':'none');
  }
 });
 function valueChange(e) {
  const el=e.target;
  if(el.matches('[data-type-preset]')){const presets={body:[12,400],title:[26,700],subtitle:[18,600],caption:[10,400]},preset=presets[el.value];if(preset){const values={[key('size')]:toPixels(preset[0]),weight:preset[1],italic:'normal',decoration:'none'};if(o.setTypes)o.setTypes(values);else for(const [k,v] of Object.entries(values))o.setType(k,v);record();refresh(undefined,true);}el.value='';return;}
  if(el.matches('[data-type-level]')){o.setLevel(el.value);record();return;}
  if(!el.dataset.typeKey)return;const k=el.dataset.typeKey;let value=el.value;
  if(el.type==='number') {
   if(value===''){change(k,0);return;}
   if(!el.checkValidity())return;
   value=Number(value);if(!Number.isFinite(value))return;
  }
  if(k==='weight')value=Number(value);
  if(k==='size')value=toPixels(value);
  change(k,value);
 }
 on(root,'input',e=>{if(e.target.tagName!=='SELECT')valueChange(e);});
 on(root,'change',e=>{if(e.target.tagName==='SELECT')valueChange(e);});
 on(at('[data-type-key="size"]'),'keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();at('[data-type-action="'+(e.key==='ArrowUp'?'size-up':'size-down')+'"]').click();}});
 on(root,'focusout',()=>refresh());
 on(input,'input',()=>queueMicrotask(()=>record(true)));
 on(input,'keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.altKey)return;const k=e.key.toLowerCase();
  if(['b','i','u'].includes(k)){e.preventDefault();e.stopPropagation();at('[data-type-action="'+({b:'bold',i:'italic',u:'underline'})[k]+'"]').click();}
  if(k==='z'||k==='y'){e.preventDefault();e.stopPropagation();travel(k==='y'||e.shiftKey?1:-1);}
 });
 const picker=g.DIGIBLFonts?.attach(at('[data-type-key="family"]'),{t,panelParent:root,inheritedStack:()=>computed.fontFamily||g.DIGIBLFonts.stack(o.role==='title'?'gf-a7d7c81ce499':'gf-30a4a5bca8f4')});
 if(!picker){const note=document.createElement('p');note.className='dbs-card-error';note.setAttribute('role','status');note.textContent=t('Font library unavailable. System fonts remain available. Reload the editor to retry.');root.append(note);}
 const baseRefresh=refresh;const fullRefresh=(...args)=>{baseRefresh(...args);picker?.refresh();};fullRefresh();
 return {refresh:fullRefresh,destroy(){disposed=true;events.abort();picker?.destroy();}};
}
function toHex(color) {
 if(/^#[\da-f]{3}$/i.test(color||''))return '#'+color.slice(1).split('').map(c=>c+c).join('');
 if(/^#[\da-f]{8}$/i.test(color||''))return color.slice(0,7);
 if(/^#[\da-f]{6}$/i.test(color||''))return color;
 const n=String(color||'').match(/^rgba?\(\s*(\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)/);
 return n?'#'+n.slice(1,4).map(v=>Math.min(255,+v).toString(16).padStart(2,'0')).join(''):'';
}
function tiny(editor,o={}) {
 g.DIGIBLCharacters?.tiny(editor,o);
 const t=o.t||String,values=fontSizes.split(' ').map(value=>({text:value,value}));
 let dialog=null;
 function appearance() {
  if(dialog)return;
  const node=editor.selection.getNode(),block=editor.dom.getParent(node,editor.dom.isBlock,editor.getBody())||node;
  const css=editor.getWin().getComputedStyle(node),blockCSS=editor.getWin().getComputedStyle(block);
  const bookmark=editor.selection.getBookmark(2,true),collapsed=editor.selection.isCollapsed();
  const round=n=>String(Math.round(n*10000)/10000);
  const initial={size:round(toPoints(parseFloat(css.fontSize))),weight:css.fontWeight,transform:css.textTransform,
   lineHeight:round(parseFloat(blockCSS.lineHeight)/parseFloat(blockCSS.fontSize)||1.5),
   letterSpacing:round(toPoints(parseFloat(css.letterSpacing)||0)),before:round(toPoints(parseFloat(blockCSS.marginTop)||0)),after:round(toPoints(parseFloat(blockCSS.marginBottom)||0))};
  const field=(key,label,min,max,step='any')=>'<label>'+esc(t(label))+'<input name="'+key+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(initial[key])+'" required></label>';
  const select=(key,label,options)=>'<label>'+esc(t(label))+'<select name="'+key+'">'+options.map(([value,text])=>'<option value="'+value+'"'+(String(value)===initial[key]?' selected':'')+'>'+esc(t(text))+'</option>').join('')+'</select></label>';
  dialog=document.createElement('dialog');dialog.className='dbs-rich-format-dialog';dialog.setAttribute('aria-label',t('Text appearance'));
  dialog.innerHTML='<form><header><h2>'+esc(t('Text appearance'))+'</h2><button class="dbs-close-control" type="button" data-rich-cancel aria-label="'+esc(t('Cancel'))+'"><svg class="dbs-close-icon" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg></button></header><p>'+esc(t('Selected text keeps its paragraph or heading type. With no selection, changes apply to the current paragraph.'))+'</p><div class="dbs-rich-format-grid">'+
   field('size','Font size (pt)',.75,300)+select('weight','Font weight',[[400,'Regular'],[500,'Medium'],[600,'Semibold'],[700,'Bold'],[800,'Extra bold'],[900,'Black'],...(![400,500,600,700,800,900].includes(+initial.weight)?[[initial.weight,initial.weight]]:[])])+
   field('lineHeight','Line height',.5,5)+field('letterSpacing','Letter spacing (pt)',-3,20)+
   field('before','Space before paragraph (pt)',0,200)+field('after','Space after paragraph (pt)',0,200)+
   select('transform','Letter case',[['none','Original case'],['uppercase','uppercase'],['lowercase','lowercase'],['capitalize','capitalize']])+ '</div><p class="dbs-rich-format-hint">'+esc(t('Line height and paragraph spacing apply to every paragraph touched by the selection.'))+'</p><footer><button type="button" data-rich-cancel>'+esc(t('Cancel'))+'</button><button type="submit">'+esc(t('Apply'))+'</button></footer></form>';
  const current=dialog;
  function close(restore=true){if(dialog!==current)return;dialog=null;current.close();current.remove();if(restore&&!editor.removed){editor.focus();editor.selection.moveToBookmark(bookmark);editor.nodeChanged();}}
  current.querySelectorAll('[data-rich-cancel]').forEach(b=>b.onclick=()=>close());
  current.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();close();});
  // Keep Escape and editor shortcuts inside the active text dialog.
  current.addEventListener('keydown',e=>e.stopPropagation());
  current.querySelector('form').onsubmit=e=>{
   e.preventDefault();if(!e.target.reportValidity())return;
   const data=Object.fromEntries(new FormData(e.target)),changed=Object.keys(initial).filter(k=>data[k]!==initial[k]);
   if(!changed.length){close();return;}
   close();
   editor.undoManager.transact(()=>{
    if(collapsed)editor.selection.select(block,true);
    for(const key of changed){
     if(key==='size')editor.execCommand('FontSize',false,data.size+'pt');
     else if(['weight','transform','letterSpacing'].includes(key)){
      const property={weight:'fontWeight',transform:'textTransform',letterSpacing:'letterSpacing'}[key];
      const name='dbs-selection-'+key;
      editor.formatter.register(name,{inline:'span',styles:{[property]:'%value'},exact:true});
      editor.formatter.apply(name,{value:data[key]+(key==='letterSpacing'?'pt':'')});
     }else{
      const property={lineHeight:'line-height',before:'margin-top',after:'margin-bottom'}[key];
      for(const selected of editor.selection.getSelectedBlocks())editor.dom.setStyle(selected,property,data[key]+(key==='lineHeight'?'':'pt'));
     }
    }
   });
   editor.nodeChanged();editor.fire('change');
  };
  document.body.append(current);current.showModal();current.querySelector('[name=size]').focus();current.querySelector('[name=size]').select();
 }
 editor.on('remove',()=>{if(dialog){dialog.close();dialog.remove();dialog=null;}});
 editor.addButton('dbstextappearance',{text:t('Text style'),tooltip:t('Text appearance'),onclick:appearance});
 editor.addButton('dbsfontsize',{
  type:'listbox',text:t('Font size (pt)'),tooltip:t('Font size (pt)'),values:[{text:t('Custom size…'),value:'custom'},...values],fixedWidth:true,
  onclick(e){const value=e.control.settings.value;if(value==='custom'){appearance();return;}if(value){editor.focus();editor.execCommand('FontSize',false,value);editor.fire('change');}},
  onPostRender(){const control=this;editor.on('init nodeChange',()=>{
   const node=editor.selection.getNode(),raw=editor.queryCommandValue('FontSize');
   const size=/^[\d.]+pt$/.test(raw||'')?Number.parseFloat(raw):toPoints(Number.parseFloat(editor.dom.getStyle(node,'font-size',true)));
   if(!size)return;const value=size+'pt';control.value(values.some(item=>item.value===value)?value:null);control.text(value);
  });}
 });
}
g.DIGIBLCompactType={markup,mount,stacks,toPoints,toPixels,fontSizes,tiny};
})(window);
