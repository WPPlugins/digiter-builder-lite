/* Unicode characters for plain fields and rich-text selections. */
(function(g){'use strict';
const groups={
 'Common':'© ® ™ ° • · … – — « » “ ” ‘ ’ € £ ¥ ₣ $ % ‰ № § ¶ † ‡ ✓ ✕ ★ ☆ ♥ ♡',
 'Punctuation':'¡ ¿ « » ‹ › “ ” „ ‘ ’ ‚ … – — ‐ ‑ • · § ¶ † ‡ ′ ″ ‴',
 'Currency':'€ £ ¥ ₣ $ ¢ ¤ ₽ ₺ ₴ ₹ ₩ ₪ ₫ ₱ ₿',
 'Mathematics':'± × ÷ − = ≠ ≈ ≡ < > ≤ ≥ ∞ √ ∛ ∑ ∏ ∫ ∂ ∆ ∇ ∈ ∉ ∩ ∪ ∅ ∀ ∃ ¼ ½ ¾ ⅓ ⅔ ¹ ² ³ ⁰',
 'Arrows':'← ↑ → ↓ ↔ ↕ ↖ ↗ ↘ ↙ ⇐ ⇑ ⇒ ⇓ ⇔ ↩ ↪ ↳ ↲',
 'Letters':'Č č Ć ć Ž ž Š š Đ đ Ä ä Ö ö Ü ü ß ẞ À à Á á Â â Ã ã Å å Æ æ Ç ç È è É é Ê ê Ë ë Ì ì Í í Î î Ï ï Ñ ñ Ò ò Ó ó Ô ô Õ õ Ø ø Œ œ Ù ù Ú ú Û û Ý ý Ÿ ÿ Ł ł Ń ń Ř ř Ť ť Ů ů Ğ ğ İ ı Ş ş',
 'Greek':'Α α Β β Γ γ Δ δ Ε ε Ζ ζ Η η Θ θ Ι ι Κ κ Λ λ Μ μ Ν ν Ξ ξ Ο ο Π π Ρ ρ Σ σ ς Τ τ Υ υ Φ φ Χ χ Ψ ψ Ω ω',
 'Symbols':'☀ ☁ ☂ ☃ ☎ ☏ ✉ ⌂ ⌘ ⌥ ⌫ ⏎ ⌚ ✓ ✔ ✕ ✖ ✦ ✧ ★ ☆ ♠ ♣ ♥ ♦ ♤ ♧ ♡ ♢ ♂ ♀ ⚑ ⚐ ⚠ ☑ ☐ ☒'
};
const names={'©':'Copyright','®':'Registered','™':'Trademark','°':'Degree','•':'Bullet','…':'Ellipsis','–':'En dash','—':'Em dash','€':'Euro','£':'Pound','¥':'Yen','₣':'Franc','±':'Plus or minus','×':'Multiplication','÷':'Division','∞':'Infinity','≤':'Less than or equal','≥':'Greater than or equal','←':'Left arrow','→':'Right arrow','↑':'Up arrow','↓':'Down arrow','✓':'Check mark','♥':'Heart','Ω':'Omega'};
let current=null;
function open(o){current?.();const t=o.t||String,dialog=document.createElement('dialog'),origin=document.activeElement;dialog.className='dbs-font-dialog dbs-character-dialog';dialog.setAttribute('aria-label',t('Special characters'));document.body.append(dialog);
 const header=document.createElement('header');header.className='df-head';const title=document.createElement('h2');title.textContent=t('Special characters');const close=document.createElement('button');close.type='button';close.className='dbs-close-control';close.innerHTML='<svg class="dbs-close-icon" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>';close.setAttribute('aria-label',t('Close'));header.append(title,close);
 const filters=document.createElement('div');filters.className='df-search';const search=document.createElement('input');search.type='search';search.placeholder=t('Search characters');search.setAttribute('aria-label',t('Search characters'));const category=document.createElement('select');category.setAttribute('aria-label',t('Character category'));for(const k of Object.keys(groups))category.add(new Option(t(k),k));filters.append(search,category);
 const grid=document.createElement('div');grid.className='dbs-character-grid';grid.setAttribute('role','group');grid.setAttribute('aria-label',t('Characters'));grid.style.fontFamily=o.family||'sans-serif';const footer=document.createElement('footer');footer.className='dbs-character-preview';const glyph=document.createElement('strong'),caption=document.createElement('span');footer.append(glyph,caption);dialog.append(header,filters,grid,footer);
 const label=char=>(names[char]||char)+' · U+'+char.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
 function preview(char){glyph.textContent=char;glyph.style.fontFamily=o.family||'sans-serif';caption.textContent=label(char);}
 function draw(){const query=search.value.trim().toLocaleLowerCase(),chars=[...new Set((query?Object.values(groups).join(' '):groups[category.value]).split(' '))].filter(c=>!query||(label(c)+' '+c).toLocaleLowerCase().includes(query));grid.replaceChildren();for(const char of chars){const b=document.createElement('button');b.type='button';b.textContent=char;b.setAttribute('aria-label',label(char));b.title=label(char);b.onpointerenter=b.onfocus=()=>preview(char);b.onclick=()=>{o.insert(char);finish();};grid.append(b);}if(!chars.length){const p=document.createElement('p');p.textContent=t('No matching characters.');grid.append(p);}else preview(chars[0]);}
 let done=false;function finish(){if(done)return;done=true;current=null;if(dialog.open)dialog.close();dialog.remove();o.restore?.();if(!o.restore&&origin?.isConnected)origin.focus({preventScroll:true});}
 current=finish;close.onclick=finish;dialog.oncancel=e=>{e.preventDefault();finish();};dialog.onclick=e=>{if(e.target===dialog)finish();};search.oninput=category.onchange=draw;
 grid.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;const all=[...grid.querySelectorAll('button')],at=all.indexOf(document.activeElement);if(at<0)return;const columns=Math.max(1,Math.floor(grid.clientWidth/48)),step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key],next=e.key==='Home'?0:e.key==='End'?all.length-1:Math.max(0,Math.min(all.length-1,at+step));e.preventDefault();all[next]?.focus();};
 draw();dialog.showModal();search.focus();
}
function plain(input,o={}){const start=input.selectionStart??input.value.length,end=input.selectionEnd??start;let position=start;
 open({...o,family:getComputedStyle(input).fontFamily,insert:char=>{input.setRangeText(char,start,end,'end');position=start+char.length;input.dispatchEvent(new Event('input',{bubbles:true}));},restore:()=>{if(input.isConnected){input.focus({preventScroll:true});input.setSelectionRange(position,position===start?end:position);}}});
}
function tiny(ed,o={}){ed.addButton('dbscharacters',{text:'Ω',tooltip:(o.t||String)('Special characters'),onclick:()=>{const mark=ed.selection.getBookmark(2,true),family=ed.getWin().getComputedStyle(ed.selection.getNode()).fontFamily;let inserted=false;open({...o,family,insert:char=>{ed.focus();ed.selection.moveToBookmark(mark);ed.undoManager.transact(()=>ed.insertContent(ed.dom.encode(char)));ed.fire('change');inserted=true;},restore:()=>{if(!ed.removed){ed.focus();if(!inserted)ed.selection.moveToBookmark(mark);}}});}});}
g.DIGIBLCharacters={open,plain,tiny};
})(window);
