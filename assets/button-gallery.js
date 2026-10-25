/* One inline library for card actions and the shared Button Studio. */
(function(g){'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const t=s=>g.DIGIBLI18N?.t?.(s)||s;
let entries=[];
function configure(data){entries=Array.isArray(data)?data:[];}
function mount(host,o={}){
 const tr=o.t||t,list=o.entries||entries,current=()=>o.value?.()||'inherit',state=o.state||{};
 host.innerHTML='<div class="dbs-button-library"><div class="dbs-library-controls"><input type="search" data-button-search placeholder="'+esc(tr('Search button styles'))+'" aria-label="'+esc(tr('Search button styles'))+'"><select data-button-category aria-label="'+esc(tr('Category'))+'"><option value="">'+esc(tr('All styles'))+'</option>'+[...new Set(list.map(x=>x.category))].map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></div><p data-button-count role="status"></p><div class="dbs-button-library-grid dbs-document" role="group" aria-label="'+esc(tr('Button styles'))+'"></div><p class="dbs-library-hint">'+esc(tr('Selecting a style resets button colours and shape, not its text, link, icon or audio.'))+'</p></div>';
 const search=host.querySelector('[data-button-search]'),category=host.querySelector('[data-button-category]'),grid=host.querySelector('.dbs-button-library-grid');
 search.value=state.search||'';category.value=state.category||'';
 function draw(){state.search=search.value;state.category=category.value;const q=search.value.toLocaleLowerCase().trim(),cat=category.value,selected=current(),rows=list.filter(x=>(!cat||cat===x.category)&&(!q||(x.name+' '+x.category+' '+x.id).toLocaleLowerCase().includes(q)));
  grid.innerHTML=rows.map(x=>'<button type="button" class="dbs-style-choice" data-style-choice="'+esc(x.id)+'" aria-label="'+esc(x.name)+'" aria-pressed="'+(x.id===selected)+'"><span class="dbs-style-sample dbs-button-style-local dbs-button-preset-'+esc(x.id)+'"><span class="dbs-button dbs-button-solid"><span class="dbs-button-label">'+esc(tr('Button'))+' →</span></span></span><strong>'+esc(tr(x.name))+'</strong></button>').join('')||'<p>'+esc(tr('No matching styles.'))+'</p>';
  host.querySelector('[data-button-count]').textContent=rows.length+' / '+list.length+' · '+tr('Selected')+': '+(list.find(x=>x.id===selected)?.name||selected);
 }
 grid.addEventListener('scroll',()=>{state.scroll=grid.scrollTop;});search.addEventListener('input',()=>{state.scroll=0;draw();});category.addEventListener('change',()=>{state.scroll=0;draw();});
 grid.addEventListener('click',e=>{const b=e.target.closest('[data-style-choice]');if(!b)return;o.onSelect?.(b.dataset.styleChoice);draw();grid.querySelector('[data-style-choice="'+b.dataset.styleChoice+'"]')?.focus({preventScroll:true});});
 draw();grid.scrollTop=state.scroll||0;return{refresh:draw};
}
g.DIGIBLButtonGallery={configure,mount};
})(window);
