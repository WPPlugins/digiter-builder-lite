/* Progressive enhancement: published content remains readable without JavaScript. */
(function(g){'use strict';
let playerPromise;
function player(url){if(g.lottie)return Promise.resolve(g.lottie);if(!playerPromise)playerPromise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=url;script.onload=()=>resolve(g.lottie);script.onerror=()=>{playerPromise=null;reject(Error('Animation player could not be loaded.'));};document.head.append(script);});return playerPromise;}
const reduced=()=>!!g.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function once(el,key,fn){if(el.dataset[key])return;el.dataset[key]='1';fn(el);}
function each(root,selector,key,fn){root.querySelectorAll(selector).forEach(el=>once(el,key,fn));}
function init(root){root=root||document;const doc=root.ownerDocument||root,preview=doc!==document||!!doc.querySelector('.dbs-edit-preview');
 each(root,'[data-dbs-lottie]','lottieReady',async box=>{if(preview){box.querySelector('[data-lottie-status]').textContent='Animation playback is available on the public page.';return;}try{const lib=await player(box.dataset.player);if(!box.isConnected)return;const data=JSON.parse(box.querySelector('[data-lottie-json]').textContent),animation=lib.loadAnimation({container:box.querySelector('[data-lottie-canvas]'),renderer:'svg',loop:box.dataset.loop==='yes',autoplay:false,animationData:data,rendererSettings:{progressiveLoad:true}});animation.setSpeed(Number(box.dataset.speed)||1);const button=box.querySelector('[data-lottie-play]');button.onclick=()=>animation.isPaused?animation.play():animation.pause();if(box.dataset.trigger==='hover'){box.onmouseenter=()=>{if(!reduced())animation.play();};box.onmouseleave=()=>animation.pause();}else if(box.dataset.trigger==='viewport'&&g.IntersectionObserver){const observer=new IntersectionObserver(entries=>{if(!box.isConnected){observer.disconnect();animation.destroy();return;}entries.forEach(entry=>{if(entry.isIntersecting&&!reduced())animation.play();else animation.pause();});});observer.observe(box);}animation.addEventListener('data_failed',()=>box.querySelector('[data-lottie-status]').textContent='Animation data could not be played.');}catch(error){box.querySelector('[data-lottie-status]').textContent=error.message;}});
 each(root,'[data-dbs-table]','tableReady',box=>{const input=box.querySelector('[data-table-search]'),body=box.querySelector('tbody'),status=box.querySelector('[data-table-status]');function filter(){let count=0;Array.from(body.rows).forEach(row=>{row.hidden=!row.textContent.toLocaleLowerCase().includes(input.value.toLocaleLowerCase());if(!row.hidden)count++;});status.textContent=count+' rows';}input.oninput=filter;box.querySelectorAll('[data-table-sort]').forEach(button=>button.onclick=()=>{const index=Number(button.dataset.tableSort),header=button.closest('th'),ascending=header.getAttribute('aria-sort')!=='ascending';box.querySelectorAll('th').forEach(th=>th.setAttribute('aria-sort','none'));header.setAttribute('aria-sort',ascending?'ascending':'descending');Array.from(body.rows).sort((a,b)=>(ascending?1:-1)*a.cells[index].textContent.localeCompare(b.cells[index].textContent,undefined,{numeric:true,sensitivity:'base'})).forEach(row=>body.append(row));});filter();});
 each(root,'[data-dbs-carousel]','carouselReady',box=>{
  const track=box.querySelector('.dbs-carousel-track'),slides=Array.from(track.children),controls=box.querySelector('.dbs-carousel-controls');if(!slides.length)return;
  controls.hidden=false;let index=0,paused=reduced(),hover=false,timer;
  function set(n){index=(n+slides.length)%slides.length;const left=slides[index].offsetLeft-track.firstElementChild.offsetLeft;if(track.scrollTo)track.scrollTo({left,behavior:reduced()?'instant':'smooth'});else track.scrollLeft=left;status();}
  function status(){const output=box.querySelector('[data-slide-status]');output.textContent=(index+1)+' / '+slides.length;}
  box.querySelector('[data-prev]').onclick=()=>set(index-1);box.querySelector('[data-next]').onclick=()=>set(index+1);
  track.addEventListener('keydown',e=>{if(e.target!==track)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();set(index+(e.key==='ArrowRight'?1:-1));}});
  let scrollTimer;track.addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{const start=slides[0].offsetLeft;index=slides.reduce((best,s,i)=>Math.abs(s.offsetLeft-start-track.scrollLeft)<Math.abs(slides[best].offsetLeft-start-track.scrollLeft)?i:best,0);status();},120);},{passive:true});
  const pause=box.querySelector('[data-pause]');function pauseUI(){if(pause){pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Play':'Pause';}}
  if(pause)pause.onclick=()=>{paused=!paused;pauseUI();};pauseUI();
  box.addEventListener('mouseenter',()=>hover=true);box.addEventListener('mouseleave',()=>hover=false);
  const seconds=Math.max(0,Number(box.dataset.autoplay)||0);if(seconds&&!preview){timer=setInterval(()=>{if(!box.isConnected){clearInterval(timer);return;}if(!paused&&!hover&&!doc.hidden&&!box.contains(doc.activeElement)&&!reduced())set(index+1);},Math.max(2,seconds)*1000);}status();
 });
 each(root,'[data-dbs-filter]','filterReady',box=>{const buttons=box.querySelectorAll('[data-filter]'),items=box.querySelectorAll('.dbs-filter-item');buttons.forEach(button=>button.onclick=()=>{const value=button.dataset.filter;let count=0;items.forEach(item=>{item.hidden=!!value&&item.dataset.category!==value;if(!item.hidden)count++;});buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));box.querySelector('[data-filter-status]').textContent=count+' images';});});
 each(root,'[data-dbs-compare-range]','compareReady',input=>{const box=input.closest('.dbs-module-image-compare')?.querySelector('[data-dbs-compare]');if(box)input.addEventListener('input',()=>box.style.setProperty('--dbs-compare',Math.max(0,Math.min(100,Number(input.value)))+'%'));});
 each(root,'[data-dbs-copy]','copyReady',button=>{button.addEventListener('click',async()=>{const status=button.parentElement.querySelector('.dbs-copy-status');try{if(!g.navigator.clipboard?.writeText)throw Error();await g.navigator.clipboard.writeText(button.dataset.dbsCopy);if(status)status.textContent='Copied.';}catch(e){if(status)status.textContent='Copy manually: '+button.dataset.dbsCopy;}});});
 each(root,'[data-dbs-mega]','megaReady',nav=>{
  const buttons=Array.from(nav.querySelectorAll('[data-mega-toggle]'));
  function close(except=null){buttons.forEach(button=>{if(button===except)return;button.setAttribute('aria-expanded','false');doc.getElementById(button.getAttribute('aria-controls')).hidden=true;});}
  buttons.forEach(button=>button.addEventListener('click',()=>{const open=button.getAttribute('aria-expanded')!=='true';close(button);button.setAttribute('aria-expanded',String(open));doc.getElementById(button.getAttribute('aria-controls')).hidden=!open;}));
  nav.addEventListener('keydown',e=>{if(e.key==='Escape'){const active=buttons.find(b=>b.getAttribute('aria-expanded')==='true');if(active){e.preventDefault();close();active.focus();}}});nav.addEventListener('focusout',e=>{if(!nav.contains(e.relatedTarget))close();});doc.addEventListener('click',e=>{if(!nav.isConnected)return;if(!nav.contains(e.target))close();});
 });
 each(root,'[data-dbs-mini-cart]','cartReady',box=>{if(!preview&&g.jQuery){g.jQuery(doc.body).trigger('wc_fragment_refresh');}});
 each(root,'[data-dbs-menu]','menuReady',box=>{const button=box.querySelector('.dbs-menu-toggle');button.onclick=()=>{const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));box.classList.toggle('is-open',open);};box.addEventListener('keydown',e=>{if(e.key==='Escape'){box.classList.remove('is-open');button.setAttribute('aria-expanded','false');button.focus();}});});
 each(root,'[data-dbs-modal]','modalReady',box=>{
  const dialog=box.querySelector('dialog'),button=box.querySelector('[data-modal-open]'),close=box.querySelector('[data-modal-close]');if(!dialog.showModal){button.onclick=()=>{dialog.setAttribute('open','');close.focus();};close.onclick=()=>dialog.removeAttribute('open');return;}
  let lastFocus,opened=false;const key='dbs-popup:'+location.host+':'+box.dataset.modalKey;
  function seen(){try{return box.dataset.frequency==='session'&&sessionStorage.getItem(key)==='1';}catch(e){return false;}}
  function open(auto=false){if(dialog.open||(auto&&(opened||seen()||preview)))return;lastFocus=doc.activeElement;dialog.showModal();opened=true;try{if(box.dataset.frequency==='session')sessionStorage.setItem(key,'1');}catch(e){}}
  button.onclick=()=>open();close.onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});dialog.addEventListener('close',()=>lastFocus?.focus?.());
  if(preview||seen())return;const trigger=box.dataset.trigger;
  if(trigger==='delay')setTimeout(()=>{if(box.isConnected&&!doc.hidden)open(true);},Math.max(1,Number(box.dataset.delay))*1000);
  if(trigger==='scroll'){const listener=()=>{if(!box.isConnected){g.removeEventListener('scroll',listener);return;}const max=doc.documentElement.scrollHeight-g.innerHeight;if(max>0&&g.scrollY/max*100>=Number(box.dataset.scroll)){g.removeEventListener('scroll',listener);open(true);}};g.addEventListener('scroll',listener,{passive:true});}
  if(trigger==='exit'){const listener=e=>{if(!box.isConnected){doc.removeEventListener('mouseout',listener);return;}if(!e.relatedTarget&&e.clientY<=0){doc.removeEventListener('mouseout',listener);open(true);}};doc.addEventListener('mouseout',listener);}
 });
 each(root,'[data-dbs-dismiss]','dismissReady',button=>{button.onclick=()=>{const notice=button.closest('.dbs-notice');notice.hidden=true;};});
 each(root,'[data-dbs-load-map]','mapReady',button=>{button.onclick=()=>{const frame=doc.createElement('iframe');frame.src=button.dataset.dbsLoadMap;frame.title=button.dataset.mapTitle||'Map';frame.height=String(Number(button.dataset.mapHeight)||360);frame.loading='lazy';frame.referrerPolicy='no-referrer';button.replaceWith(frame);};});
 each(root,'[data-dbs-words]','wordsReady',el=>{let words;try{words=JSON.parse(el.dataset.dbsWords);}catch(e){return;}if(!Array.isArray(words)||words.length<2||reduced()||preview)return;let index=0;const timer=setInterval(()=>{if(!el.isConnected){clearInterval(timer);return;}if(!doc.hidden&&!reduced()){index=(index+1)%words.length;el.querySelector('[data-word]').textContent=words[index];}},Math.max(2,Number(el.dataset.interval)||3)*1000);});
 each(root,'[data-dbs-counter]','counterReady',el=>{
  if(preview||reduced()||!g.IntersectionObserver)return;const value=Number(el.dataset.dbsCounter),duration=Math.max(200,Number(el.dataset.duration)||1200);if(!Number.isFinite(value))return;
  const observer=new IntersectionObserver(entries=>{if(!entries.some(x=>x.isIntersecting))return;observer.disconnect();const start=performance.now();const decimals=Number.isInteger(value)?0:Math.min(4,String(value).split('.')[1]?.length||0);function frame(now){if(!el.isConnected)return;const part=Math.min(1,(now-start)/duration);el.textContent=(value*(1-Math.pow(1-part,3))).toFixed(decimals);if(part<1&&!reduced())requestAnimationFrame(frame);else el.textContent=String(value);}requestAnimationFrame(frame);});observer.observe(el);
 });
 each(root,'[data-dbs-reveal]','revealReady',el=>{if(preview||reduced()||!g.IntersectionObserver)return;el.classList.add('dbs-will-reveal');const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){el.classList.add('dbs-revealed');observer.disconnect();}},{threshold:0.06});observer.observe(el);});
 each(root,'[data-dbs-reading]','readingReady',el=>{if(preview)return;const article=el.closest('.dbs-document');let scheduled=false;function update(){scheduled=false;if(!el.isConnected){g.removeEventListener('scroll',onScroll);g.removeEventListener('resize',onScroll);return;}const r=article.getBoundingClientRect(),travel=Math.max(1,r.height-g.innerHeight);el.value=Math.max(0,Math.min(100,-r.top/travel*100));}function onScroll(){if(!scheduled){scheduled=true;requestAnimationFrame(update);}}g.addEventListener('scroll',onScroll,{passive:true});g.addEventListener('resize',onScroll);update();});
 each(root,'[data-dbs-query]','queryReady',container=>{
  const items=container.querySelector('[data-dbs-query-items]'),next=container.querySelector('[data-query-next]'),status=container.querySelector('[data-query-status]');if(!items||!status)return;
  let page=1,term=0,controller=null,serial=0,busy=false,automatic=0;
  async function load(reset=false,newTerm=term){
   if(preview||container.dataset.preview==='1'){status.textContent='Publish the page to use content filters.';return;}
   if(busy&&!reset)return;controller?.abort();controller=new AbortController();const request=++serial,target=reset?1:page+1;busy=true;container.setAttribute('aria-busy','true');status.textContent='Loading…';if(next)next.disabled=true;
   try{const res=await fetch(container.dataset.endpoint,{method:'POST',credentials:'same-origin',headers:Object.assign({'Content-Type':'application/json'},container.dataset.nonce?{'X-WP-Nonce':container.dataset.nonce}:{}),body:JSON.stringify({post:Number(container.dataset.post),node:container.dataset.node,sourceChain:JSON.parse(container.dataset.sourceChain||'[]'),page:target,term:newTerm}),signal:controller.signal});const data=await res.json();if(!res.ok)throw Error(data.message||'Unable to load content.');if(request!==serial)return;
    const template=container.ownerDocument.createElement('template');template.innerHTML=data.html;const incoming=template.content.querySelector('[data-dbs-query-items]'),wrapper=template.content.querySelector('[data-dbs-query]');if(!incoming||!wrapper)throw Error('The server returned invalid content.');
    if(reset){items.replaceChildren(...incoming.childNodes);automatic=0;}else{items.querySelector('.dbs-query-empty')?.remove();items.append(...incoming.childNodes);}page=target;term=newTerm;container.dataset.queryMore=wrapper.dataset.queryMore;
    container.querySelectorAll('[data-query-term]').forEach(btn=>btn.setAttribute('aria-pressed',String(Number(btn.dataset.queryTerm)===term)));
    if(next)next.hidden=container.dataset.queryMore!=='1';status.textContent=items.querySelector('.dbs-query-empty')?'No matching content.':'Content updated.';g.DIGIBLFront?.init(items);init(items);
   }catch(error){if(error.name!=='AbortError'&&request===serial){status.textContent=error.message||'Unable to load content. Please try again.';automatic=3;}}
   finally{if(request===serial){busy=false;container.removeAttribute('aria-busy');if(next)next.disabled=false;}}
  }
  container.querySelectorAll('[data-query-term]').forEach(btn=>btn.addEventListener('click',()=>load(true,Number(btn.dataset.queryTerm))));next?.addEventListener('click',()=>load());
  // Preserve access to the footer: after three automatic pages, continue explicitly.
  if(next&&container.dataset.queryMode==='infinite'&&g.IntersectionObserver&&!reduced()){const observer=new IntersectionObserver(entries=>{if(!container.isConnected){observer.disconnect();return;}if(entries.some(e=>e.isIntersecting)&&!busy&&!next.hidden&&automatic<3){automatic++;load();}},{rootMargin:'100px'});observer.observe(next);}
 });
 each(root,'[data-dbs-form]','formReady',form=>{
  let token='',issued=0,pending=null,deliveryUnknown=false;const status=form.querySelector('[data-form-status]'),submit=form.querySelector('[type=submit]');
  const endpoint=new URL(form.dataset.endpoint,location.href);function route(name){const url=new URL(endpoint);if(url.searchParams.has('rest_route'))url.searchParams.set('rest_route',url.searchParams.get('rest_route').replace(/\/$/,'')+'/'+name);else url.pathname=url.pathname.replace(/\/$/,'')+'/'+name;return url.href;}
  const base={post:Number(form.dataset.post),node:form.dataset.node,sourceChain:JSON.parse(form.dataset.sourceChain||'[]')};
  async function request(name,data){
   const multipart=data instanceof FormData;let res,out;
   try{
    res=await fetch(route(name),{method:'POST',credentials:'same-origin',headers:Object.assign(multipart?{}:{'Content-Type':'application/json'},form.dataset.nonce?{'X-WP-Nonce':form.dataset.nonce}:{}),body:multipart?data:JSON.stringify(data)});
    out=await res.json();
   }catch(cause){
    const error=Error(name==='submit'?'Delivery could not be confirmed. Please contact the site owner before submitting again.':'The server did not return a valid response. Your text has been kept.');
    error.stopRetry=name==='submit';throw error;
   }
   if(!res.ok){
    const error=Error(out.message||'Unable to send this message.');
    error.stopRetry=name==='submit'&&(res.status===409||(res.status>=500&&!['digibl_form','digibl_form_storage'].includes(out.code)));
    error.expired=res.status===403;
    if(error.stopRetry&&res.status!==409)error.message='Delivery could not be confirmed. Please contact the site owner before submitting again.';
    throw error;
   }
   return out;
  }
  const fields=Array.from(form.querySelectorAll('[data-form-field]')),steps=Array.from(form.querySelectorAll('[data-form-step]')),back=form.querySelector('[data-form-back]'),forward=form.querySelector('[data-form-next]'),progress=form.querySelector('[data-form-progress]'),final=form.querySelector('[data-form-final]');let current=0,visibleSteps=steps;
  form.noValidate=true;
  function conditions(){
   fields.forEach((field,i)=>{let rule;try{rule=JSON.parse(field.dataset.condition);}catch(e){rule={field:0};}const ref=Number(rule.field)-1,control=form.elements.namedItem('f'+ref),value=control?.type==='checkbox'?(control.checked?'yes':''):String(control?.value||'').trim();
    const visible=ref<0||(ref<i&&!fields[ref].hidden&&(rule.operator==='not-empty'?value!=='':rule.operator==='not-equals'?value!==rule.value:value===rule.value));field.hidden=!visible;field.querySelectorAll('input,select,textarea').forEach(input=>input.disabled=!visible);
   });
   visibleSteps=steps.filter(step=>step.querySelector('[data-form-field]:not([hidden])'));current=Math.min(current,Math.max(0,visibleSteps.length-1));showStep();
  }
  function showStep(focus=false){const last=current>=visibleSteps.length-1;steps.forEach(step=>step.hidden=step!==visibleSteps[current]);if(back)back.hidden=current===0;if(forward)forward.hidden=last;submit.hidden=!last;if(final){final.hidden=!last;final.querySelectorAll('input').forEach(input=>input.disabled=!last);}if(progress)progress.textContent=visibleSteps.length>1?(current+1)+' / '+visibleSteps.length:'';if(focus)visibleSteps[current]?.querySelector('input:not([disabled]),select:not([disabled]),textarea:not([disabled])')?.focus({preventScroll:true});}
  function validate(all=false){const scope=all?form:visibleSteps[current]||form;for(const input of scope.querySelectorAll('input,textarea,select')){if(input.disabled||input.name==='website')continue;if(input.type==='file')input.setCustomValidity(input.files?.[0]?.size>2*1024*1024?'Choose a file no larger than 2 MB.':'');if(!input.checkValidity()){const step=input.closest('[data-form-step]');if(step){current=Math.max(0,visibleSteps.indexOf(step));showStep();}input.reportValidity();return false;}}return true;}
  back?.addEventListener('click',()=>{current=Math.max(0,current-1);showStep(true);});forward?.addEventListener('click',()=>{if(validate()){current++;showStep(true);}});form.addEventListener('input',conditions);form.addEventListener('change',conditions);conditions();
  async function prepare(){if(token&&Date.now()-issued<25*60000)return;if(pending)return pending;pending=request('token',base).then(out=>{token=out.token;issued=Date.now();}).finally(()=>pending=null);return pending;}
  form.addEventListener('focusin',()=>{if(form.dataset.preview==='1')return;prepare().catch(e=>status.textContent=e.message);},{once:true});
  form.addEventListener('submit',async e=>{e.preventDefault();if(form.dataset.preview==='1'||preview){status.textContent='Publish the page to test this form.';return;}if(current<visibleSteps.length-1){if(validate()){current++;showStep(true);}return;}if(!validate(true)||submit.disabled)return;submit.disabled=true;status.textContent='Sending…';
   try{await prepare();const remaining=2100-(Date.now()-issued);if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining));const data=new FormData();data.set('post',base.post);data.set('node',base.node);data.set('sourceChain',JSON.stringify(base.sourceChain));data.set('token',token);data.set('values[_present]','1');new FormData(form).forEach((value,key)=>{if(/^f\d+$/.test(key)){if(value instanceof File){if(value.size)data.set(key,value);}else data.set('values['+key+']',value);}});data.set('consent',form.querySelector('[name=consent]')?.checked?'yes':'');data.set('website',form.querySelector('[name=website]').value);const result=await request('submit',data);status.textContent=result.message;form.reset();current=0;conditions();token='';}
   catch(error){status.textContent=error.message;deliveryUnknown=!!error.stopRetry;if(error.expired)token='';}finally{submit.disabled=deliveryUnknown;}
  });
 });
}
g.DIGIBLAdvanced={init};
})(window);
