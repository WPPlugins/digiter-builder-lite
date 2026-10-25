/* Pure layout transactions. Every operation returns a checked copy or throws. */
(function(global){'use strict';
const copy=x=>JSON.parse(JSON.stringify(x));
function find(doc,id){function scan(nodes,parent=null){for(let index=0;index<nodes.length;index++){const node=nodes[index];if(node.id===id)return {node,list:nodes,index,parent};const hit=scan(node.children||[],node);if(hit)return hit;}return null;}return scan(doc.nodes);}
function walk(nodes,fn,depth=0){for(const n of nodes){fn(n,depth);walk(n.children||[],fn,depth+1);}}
function weights(row){const count=Number(row.props.columns),values=String(row.props.widths||'').split(',').map(Number);if(values.length!==count||values.some(x=>!Number.isFinite(x)||x<=0))return Array(count).fill(100/count);const sum=values.reduce((a,b)=>a+b,0);return values.map(x=>x*100/sum);}
function setWeights(row,values){const sum=values.reduce((a,b)=>a+b,0);row.props.widths=values.map(x=>Math.round(x*1000000/sum)/10000).join(',');row.props.columns=String(values.length);}
function row(make,values=[50,50]){const n=make('section');n.props.structure='columns';n.children=values.map(()=>{const c=make('column');c.style.space=0;return c;});setWeights(n,values);return n;}
function check(doc){let count=0;const ids=new Set();walk(doc.nodes,(n,depth)=>{if(++count>300)throw Error('Maximum 300 modules including rows and columns.');if(depth>8)throw Error('Use no more than eight nested levels.');if(ids.has(n.id))throw Error('Duplicate module identifiers.');ids.add(n.id);if(n.type==='section'&&n.props.structure==='columns'){if(n.children.length<1||n.children.length>6||n.children.some(c=>c.type!=='column'))throw Error('A row needs one to six column containers.');if(Number(n.props.columns)!==n.children.length)throw Error('Column count does not match the row.');}});return doc;}
function descends(node,id){let yes=false;walk([node],n=>{if(n.id===id)yes=true;});return yes;}
function sync(rowNode){if(rowNode?.type==='section'&&rowNode.props.structure==='columns'&&rowNode.children.length){setWeights(rowNode,Array(rowNode.children.length).fill(1));}}
function columnFor(n,make){if(n.type==='column')return n;const c=make('column');c.style.space=0;c.children=[n];return c;}
function sourceNode(payload,make){if(payload.node)return copy(payload.node);if(payload.row)return row(make,payload.row);if(!payload.type)throw Error('Choose a module to insert.');return payload.type==='section'?row(make):make(payload.type);}
function insert(doc,payload,place,make){const d=copy(doc),from=payload.id?find(d,payload.id):null;if(payload.id&&!from)throw Error('The dragged module no longer exists.');let target=place.target?find(d,place.target):null;if(place.target&&!target)throw Error('The drop target no longer exists.');
if(from&&target&&(from.node.id===target.node.id||descends(from.node,target.node.id)))throw Error('A module cannot be dropped inside itself.');
const n=from?from.node:sourceNode(payload,make),oldParent=from?.parent;
// Rows are allowed inside columns. Column containers are wrapped if dropped outside a row.
if(from)from.list.splice(from.index,1);
target=place.target?find(d,place.target):null;
let selected=n.id;
function forStack(node){if(node.type!=='column')return node;const r=row(make,[100]);r.children=[node];return r;}
if(place.where==='left'||place.where==='right'){
 if(!target)throw Error('Choose a module to place beside.');
 if(target.node.type==='column'&&target.parent?.props.structure==='columns'){
  if(target.list.length>=6)throw Error('A row supports at most six columns.');target.list.splice(target.index+(place.where==='right'?1:0),0,columnFor(n,make));sync(target.parent);
 }else{
  const r=row(make,[50,50]),first=place.where==='left'?n:target.node,second=place.where==='left'?target.node:n;
  r.children=[columnFor(first,make),columnFor(second,make)];target.list.splice(target.index,1,r);
 }
}else if(place.where==='inside'&&target){
 if(!['section','column'].includes(target.node.type))throw Error('Only rows and columns can contain modules.');
 if(target.node.type==='section'&&target.node.props.structure==='columns'){
  if(n.type==='column'){if(target.node.children.length>=6)throw Error('A row supports at most six columns.');target.node.children.push(n);sync(target.node);}
  else{const last=target.node.children.at(-1);if(!last)throw Error('This row needs a column.');last.children.push(n);}
 }else target.node.children.push(forStack(n));
}else if(target){
 if(target.parent?.type==='section'&&target.parent.props.structure==='columns'){
  if(target.list.length>=6)throw Error('A row supports at most six columns.');target.list.splice(target.index+(place.where==='after'?1:0),0,columnFor(n,make));sync(target.parent);
 }else target.list.splice(target.index+(place.where==='after'?1:0),0,forStack(n));
}else d.nodes.push(forStack(n));
// If a whole column left a row, rebalance or remove its now-empty parent.
if(oldParent?.type==='section'&&oldParent.props.structure==='columns'){
 const old=find(d,oldParent.id);if(old){if(!old.node.children.length)old.list.splice(old.index,1);else if(old.node.children.length!==Number(old.node.props.columns))sync(old.node);}
}
return {doc:check(d),selected};}
function resizeColumns(doc,id,count,make){const d=copy(doc),at=find(d,id);if(!at||at.node.type!=='section')throw Error('Choose a row.');const r=at.node;count=Math.max(1,Math.min(6,Number(count)||1));
if(r.props.structure!=='columns'){
 const old=r.children;r.children=[];for(let i=0;i<count;i++){const c=make('column');c.style.space=0;r.children.push(c);}old.forEach((n,i)=>r.children[Math.min(i,count-1)].children.push(n));r.props.structure='columns';
}else{
 while(r.children.length<count){const c=make('column');c.style.space=0;r.children.push(c);}
 if(r.children.length>count){const removed=r.children.splice(count);for(const c of removed)r.children[count-1].children.push(...c.children);}
}setWeights(r,Array(count).fill(1));return {doc:check(d),selected:id};}
function resizeWeights(doc,id,values){const d=copy(doc),r=find(d,id)?.node;if(!r||r.props.structure!=='columns'||values.length!==r.children.length||values.some(v=>!Number.isFinite(v)||v<5))throw Error('Invalid column widths.');setWeights(r,values);return {doc:check(d),selected:id};}
function remove(doc,id){const d=copy(doc),at=find(d,id);if(!at)return {doc:d,selected:''};at.list.splice(at.index,1);let selected=at.list[Math.max(0,at.index-1)]?.id||at.parent?.id||'';
if(at.parent?.type==='section'&&at.parent.props.structure==='columns'){if(!at.list.length){const r=find(d,at.parent.id);if(r){r.list.splice(r.index,1);selected=r.list[0]?.id||'';}}else sync(at.parent);}return {doc:check(d),selected};}
function duplicate(doc,id,make,renew){const d=copy(doc),at=find(d,id);if(!at)throw Error('Choose a module.');const n=copy(at.node),idMap=Object.create(null);walk([n],node=>{const old=node.id;node.id=renew();idMap[old]=node.id;});
// Links to nodes inside a copied subtree follow the copy; outside anchors stay intact.
function remap(value){if(!value||typeof value!=='object')return;for(const key of Object.keys(value)){const item=value[key];if(typeof item==='string'&&/^#dbs-[A-Za-z0-9_-]+$/.test(item)&&idMap[item.slice(5)])value[key]='#dbs-'+idMap[item.slice(5)];else if(item&&typeof item==='object')remap(item);}}
walk([n],node=>remap(node.props));if(at.parent?.props.structure==='columns'&&at.list.length>=6)throw Error('A row supports at most six columns.');at.list.splice(at.index+1,0,n);sync(at.parent);return {doc:check(d),selected:n.id};}
global.DIGIBLLayout={find,walk,row,weights,insert,resizeColumns,resizeWeights,remove,duplicate,check};
})(typeof window!=='undefined'?window:globalThis);
