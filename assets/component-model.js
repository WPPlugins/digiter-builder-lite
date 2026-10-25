(function(global){'use strict';
const copy=x=>JSON.parse(JSON.stringify(x));
function fields(nodes,catalog,definition={},uid=()=>crypto.randomUUID().replaceAll('-','')){
 const previous=new Map((definition.fields||[]).map(f=>[f.node+'.'+f.property,f])),out=[];
 const scan=list=>list.forEach(n=>{for(const f of catalog[n.type].fields){if(!f.hidden&&['text','textarea','rich','url','image','number','select','color'].includes(f.type)&&(!['section','column'].includes(n.type)||!['number','select','color'].includes(f.type))&&!['code','html'].includes(f.key)){const old=previous.get(n.id+'.'+f.key);out.push({key:old?.key||'f'+uid().slice(0,40),node:n.id,property:f.key,kind:f.type,label:old?.label||(n.style.label||catalog[n.type].label)+' / '+f.label,selected:!!old,default:copy(n.props[f.key])});}}scan(n.children||[]);});scan(nodes);return out;
}
function detach(doc,id,resolved,make,normalize){
 const next=copy(doc),at=global.DIGIBLLayout.find(next,id);if(!at||at.node.type!=='component')throw Error('The selected component changed.');
 const incoming=normalize({...copy(doc),settings:{...copy(doc.settings),component:null},nodes:resolved},true).nodes;
 const wrapper=make('section');wrapper.id=id;wrapper.props.columns='1';wrapper.props.padding=0;wrapper.props.gap=0;wrapper.style=copy(at.node.style);wrapper.children=incoming;
 at.list.splice(at.index,1,wrapper);global.DIGIBLLayout.check(next);return {doc:next,selected:id};
}
global.DIGIBLComponents={fields,detach};
})(typeof window!=='undefined'?window:globalThis);
