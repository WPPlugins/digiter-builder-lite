/* Shared whole-field typography for every visible native text field. */
(function(g){'use strict';
const copy=v=>JSON.parse(JSON.stringify(v)),controllers=new Set();
const get=(node,path)=>path.split('.').reduce((at,key)=>at?.[key],node.props);
function set(node,path,value){const keys=path.split('.');let at=node.props;for(const key of keys.slice(0,-1))at=at[key];at[keys.at(-1)]=value;}
function definition(type,path){
 const key=path.replace(/\.\d+(?=\.|$)/g,'.*'),entry=g.DIGIBL_CONFIG?.textFields?.[type]?.[key];if(!entry)return null;
 const index=Number(path.match(/\.(\d+)(?=\.|$)/)?.[1]||0);
 return {...entry,selectors:entry.selectors.map(s=>s.replaceAll('{i}',String(index)).replaceAll('{n}',String(index+1)))};
}
function locate(doc,node,path){const entry=definition(node.type,path),root=doc?.getElementById('dbs-'+node.id);if(!root||!entry)return null;for(const s of entry.selectors){const el=root.querySelector(':scope'+s.replace(/::placeholder$/,''));if(el)return el;}return null;}
function mount(bar,o){
 const node=o.node,path=o.path,entry=definition(node.type,path);if(!entry)return null;
 bar.classList.add('dbs-field-typebar');bar.dataset.fieldTypography=path;
 const read=()=>node.style.fieldTypography?.[path]||{},write=value=>{node.style.fieldTypography=node.style.fieldTypography&&!Array.isArray(node.style.fieldTypography)?node.style.fieldTypography:{};if(Object.keys(value).length)node.style.fieldTypography[path]=value;else delete node.style.fieldTypography[path];};
 const change=fn=>o.commit(fn);
 const ctrl=g.DIGIBLCompactType.mount(bar,{input:o.input,role:entry.role,device:o.device||'Desktop',t:o.t||String,
  getType:read,snapshot:()=>({value:get(node,path),type:copy(read()),level:node.props.level}),
  setType:(key,value)=>change(()=>write({...read(),[key]:value})),
  setTypes:values=>change(()=>write({...read(),...values})),
  reset:()=>change(()=>write({})),restore:v=>change(()=>{set(node,path,v.value);write(v.type);if(v.level!==undefined)node.props.level=v.level;}),
  getLevel:()=>node.props.level,setLevel:v=>change(()=>{node.props.level=v;}),background:()=>node.style.background||''
 });
 let disposed=false;const destroy=ctrl.destroy;
 const instance={...ctrl,path,role:entry.role,refresh(css,force){
  if(disposed)return;
  if(!css){const doc=o.document?.()||document.querySelector('#dbs-frame')?.contentDocument,el=locate(doc,node,path);if(el){const computed=doc.defaultView.getComputedStyle(el,path.endsWith('.placeholder')?'::placeholder':null);css=Object.fromEntries(['fontSize','fontFamily','fontWeight','fontStyle','textDecorationLine','textAlign','color','lineHeight','letterSpacing','backgroundColor'].map(key=>[key,computed[key]]));}}
  ctrl.refresh(css,force);
 },destroy(){if(disposed)return;disposed=true;controllers.delete(instance);destroy();},bar};
 controllers.add(instance);instance.refresh();return instance;
}
function attach(input,o){
 const entry=definition(o.node.type,o.path);if(!entry||input.closest('[data-field-typography]'))return null;
 // Split enclosing labels so toolbar labels/buttons never become nested labels.
 const label=input.closest('label');if(label&&label.contains(input)){const wrapper=document.createElement('div');wrapper.className=label.className;const caption=document.createElement('label');if(!input.id)input.id='dbs-plain-'+Math.random().toString(36).slice(2);caption.htmlFor=input.id;caption.textContent=label.childNodes[0]?.textContent||o.t?.('Text')||'Text';label.before(wrapper);wrapper.append(caption);for(const child of [...label.children])wrapper.append(child);label.remove();}
 const box=document.createElement('div');box.innerHTML=g.DIGIBLCompactType.markup({key:o.path,role:entry.role,device:o.device||'Desktop',t:o.t,levels:o.levels});const bar=box.firstElementChild;input.before(bar);return mount(bar,{...o,input});
}
function remap(node,path,indices){
 const values=node.style.fieldTypography;if(!values||Array.isArray(values))return;const prefix=path+'.',next={};
 for(const [key,value] of Object.entries(values)){
  if(!key.startsWith(prefix)){next[key]=value;continue;}
  const match=key.slice(prefix.length).match(/^(\d+)(\..+)$/);if(!match){next[key]=value;continue;}
  const index=indices.indexOf(Number(match[1]));if(index>=0)next[prefix+index+match[2]]=value;
 }
 node.style.fieldTypography=next;
}
function refresh(){for(const ctrl of controllers){if(!ctrl.bar.isConnected)ctrl.destroy();else ctrl.refresh();}}
g.addEventListener('digiter:preview',refresh);
const observer=new MutationObserver(()=>{for(const ctrl of controllers)if(!ctrl.bar.isConnected)ctrl.destroy();});
observer.observe(document.documentElement,{childList:true,subtree:true});
g.DIGIBLFieldType={definition,locate,mount,attach,remap,refresh};
})(window);
