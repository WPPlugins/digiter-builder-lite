(function () {
'use strict';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const panels = new Set();
window.addEventListener('beforeunload', e => {
    for (const p of panels) { if (!p.root.isConnected) panels.delete(p); else if (p.dirty || p.busy) { e.preventDefault(); e.returnValue = ''; } }
});
window.DIGIBLNativeValues = {
    mount(root, {api, id, t = s => s, canUpload = false, onSave = () => {}}) {
        let data = null;
        const state = {root, dirty:false, busy:false}; panels.add(state);
        const control = (d, value) => {
            const label = esc(d.label), key = esc(d.key), attr = ' data-value="'+key+'" aria-label="'+label+'"';
            if (d.type === 'checkbox') return '<label><input type="checkbox"'+attr+(value?' checked':'')+'> '+label+'</label>';
            if (d.type === 'textarea') return '<label>'+label+'<textarea rows="3"'+attr+'>'+esc(value)+'</textarea></label>';
            if (d.type === 'select') {
                const choices=d.options.split('|').map(v=>v.trim()).filter(Boolean), retired=value!==''&&!choices.includes(value);
                return '<label>'+label+'<select'+attr+'><option value=""></option>'+(retired?'<option value="'+esc(value)+'" selected>'+esc(value)+' ('+esc(t('no longer offered'))+')</option>':'')+choices.map(v=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
            }
            if (d.type === 'image') return '<div data-image><span>'+label+'</span><input type="hidden"'+attr+' value="'+Number(value||0)+'"><p data-image-label>'+esc(value ? t('Image')+' #'+value : t('No image selected'))+'</p><button type="button" class="button dbs-ui-btn" data-pick-image '+(!canUpload?'disabled':'')+'>'+esc(t('Choose an image'))+'</button> <button type="button" class="button dbs-ui-btn" data-clear-image>'+esc(t('Remove'))+'</button></div>';
            return '<label>'+label+'<input type="'+(d.type==='number'?'number':d.type==='url'?'url':'text')+'"'+(d.type==='number'?' step="any"':'')+attr+' value="'+esc(value)+'"></label>';
        };
        const empty = d => d.type==='checkbox'?false:d.type==='image'?0:d.type==='repeater'?[]:'';
        function message(text, error = false) { const p=root.querySelector('[data-values-status]'); if(p){p.textContent=t(text);p.classList.toggle('dbs-native-error',error);} }
        function readControl(el, d) { const input=el.querySelector('[data-value="'+d.key+'"]'); return d.type==='checkbox'?input.checked:d.type==='image'?Number(input.value):input.value; }
        function collect() {
            if (!data) return {};
            return Object.fromEntries(data.fields.map(d => {
                const field=root.querySelector('[data-value-field="'+d.key+'"]');
                return [d.key,d.type==='repeater'?[...field.querySelectorAll('[data-value-row]')].map(row=>Object.fromEntries(d.columns.map(c=>[c.key,readControl(row,c)]))):readControl(field,d)];
            }));
        }
        function render() {
            root.innerHTML='<p>'+esc(t('Saving fields updates dynamic content immediately, independently of the page draft.'))+'</p><fieldset data-values-controls>'+data.fields.map(d=>'<fieldset data-value-field="'+esc(d.key)+'"><legend><strong>'+esc(d.label)+'</strong> · '+esc(t(d.public?'Public':'Private'))+'</legend><small><code>'+esc(d.key)+'</code></small>'+(d.type==='repeater'?data.values[d.key].map((row,i)=>'<div class="dbs-native-row" data-value-row>'+d.columns.map(c=>control(c,row[c.key])).join('')+'<div class="dbs-native-actions"><button type="button" class="button dbs-ui-btn" data-row-up '+(i===0?'disabled':'')+'>'+esc(t('Move up'))+'</button><button type="button" class="button dbs-ui-btn" data-row-down '+(i===data.values[d.key].length-1?'disabled':'')+'>'+esc(t('Move down'))+'</button><button type="button" class="button dbs-ui-btn" data-row-remove>'+esc(t('Remove row'))+'</button></div></div>').join('')+'<button type="button" class="button dbs-ui-btn" data-row-add '+(data.values[d.key].length>=50?'disabled':'')+'>'+esc(t('Add row'))+'</button>':control(d,data.values[d.key]))+'</fieldset>').join('')+'<div class="dbs-native-actions"><button type="button" class="button button-primary dbs-ui-btn dbs-primary" data-values-save '+(!data.fields.length?'disabled':'')+'>'+esc(t('Save field values'))+'</button><button type="button" class="button dbs-ui-btn" data-values-reload>'+esc(t('Reload values'))+'</button></div></fieldset><p data-values-status role="status" aria-live="polite"></p>';
            if(!data.fields.length) message('No fields are configured for this content type.');
        }
        function busy(value) { state.busy=value; const field=root.querySelector('[data-values-controls]');if(field)field.disabled=value;root.setAttribute('aria-busy',String(value)); }
        async function load() {
            busy(true);
            try { const response=await api('values/'+id);if(!root.isConnected)return;data=response;state.dirty=false;render(); }
            catch(e) { if(!data)root.innerHTML='<p data-values-status role="status"></p><button type="button" class="button dbs-ui-btn" data-values-reload>'+esc(t('Reload values'))+'</button>'; message(e.message,true); }
            finally { busy(false); }
        }
        root.addEventListener('input',()=>{if(!state.busy){state.dirty=true;message('Unsaved field values.');}});
        root.addEventListener('change',()=>{if(!state.busy)state.dirty=true;});
        const shortcutRoot=root.closest('dialog')||root;
        const saveShortcut=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();e.stopPropagation();if(!state.busy)root.querySelector('[data-values-save]:not(:disabled)')?.click();}};
        shortcutRoot.addEventListener('keydown',saveShortcut);
        root.addEventListener('click',async e=>{
            const button=e.target.closest('button');if(!button || button.disabled || state.busy)return;
            if(button.hasAttribute('data-values-reload')){if(!state.dirty||window.confirm(t('Discard unsaved field values?')))await load();return;}
            if(!data)return;
            if(button.hasAttribute('data-values-save')){
                const values=collect(); busy(true);message('Saving…');
                try{const response=await api('values/'+id,{values,revision:data.revision,schemaRevision:data.schemaRevision});if(!root.isConnected)return;data=response;state.dirty=false;render();message('Field values saved.');onSave();}
                catch(error){message(error.message,true);}finally{busy(false);}return;
            }
            const field=button.closest('[data-value-field]');if(!field)return;
            const d=data.fields.find(x=>x.key===field.dataset.valueField);
            if(button.hasAttribute('data-pick-image')){
                if(!canUpload||!window.wp?.media)return;
                const holder=button.closest('[data-image]'), picker=wp.media({title:t('Choose an image'),library:{type:'image'},multiple:false}), dialog=root.closest('dialog');
                // WordPress media lives under body; suspend the native top-layer dialog while it is open.
                if(dialog?.open)dialog.close();
                picker.on('close',()=>{if(dialog?.isConnected){dialog.removeAttribute('aria-hidden');if(!dialog.open)dialog.showModal();button.focus();}});
                picker.on('select',()=>{if(!root.isConnected||state.busy)return;const image=picker.state().get('selection').first().toJSON();holder.querySelector('input').value=image.id;holder.querySelector('[data-image-label]').textContent=image.filename||t('Image')+' #'+image.id;state.dirty=true;message('Unsaved field values.');});picker.open();return;
            }
            if(button.hasAttribute('data-clear-image')){const holder=button.closest('[data-image]');holder.querySelector('input').value=0;holder.querySelector('[data-image-label]').textContent=t('No image selected');state.dirty=true;message('Unsaved field values.');return;}
            if(d.type!=='repeater')return;
            data.values=collect();const rows=data.values[d.key], index=[...field.querySelectorAll('[data-value-row]')].indexOf(button.closest('[data-value-row]'));
            if(button.hasAttribute('data-row-add')&&rows.length<50)rows.push(Object.fromEntries(d.columns.map(c=>[c.key,empty(c)])));
            else if(button.hasAttribute('data-row-remove')&&index>=0)rows.splice(index,1);
            else if(button.hasAttribute('data-row-up')&&index>0)[rows[index-1],rows[index]]=[rows[index],rows[index-1]];
            else if(button.hasAttribute('data-row-down')&&index>=0&&index<rows.length-1)[rows[index+1],rows[index]]=[rows[index],rows[index+1]];
            else return;
            state.dirty=true;render();message('Unsaved field values.');root.querySelector('[data-value-field="'+d.key+'"] [data-row-add]')?.focus();
        });
        root.innerHTML='<p data-values-status role="status">'+esc(t('Loading fields…'))+'</p>';load();
        return {canClose:()=>!state.busy&&(!state.dirty||window.confirm(t('Discard unsaved field values?'))),destroy:()=>{panels.delete(state);shortcutRoot.removeEventListener('keydown',saveShortcut);}};
    }
};
})();
