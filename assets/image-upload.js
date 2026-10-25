/* Editor-only file transport. Uses WordPress's Media Library upload action.
 * WordPress remains responsible for authentication, MIME validation and storage.
 * No global upload filter, new endpoint or external image service is installed.
 */
(function (global) {
 'use strict';
 const extensions = {'image/jpeg':'jpg','image/png':'png','image/gif':'gif','image/webp':'webp','image/avif':'avif','image/bmp':'bmp','image/tiff':'tif','image/heic':'heic','image/heif':'heif','image/x-icon':'ico'};
 const filePattern = /\.(?:jpe?g|jfif|png|gif|webp|avif|bmp|tiff?|heic|heif|ico)$/i;
 const text = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));
 function isImageFile(file) {
  return !!file && (String(file.type || '').toLowerCase().startsWith('image/') || filePattern.test(String(file.name || '')));
 }
 function hasFiles(transfer) {
  return !!transfer && (Array.from(transfer.types || []).includes('Files') || Array.from(transfer.items || []).some(item => item.kind === 'file') || !!transfer.files?.length);
 }
 function imageFiles(transfer) {
  const files = Array.from(transfer?.files || []);
  if (!files.length) for (const item of Array.from(transfer?.items || [])) {
   if (item.kind === 'file') { const file = item.getAsFile?.(); if (file) files.push(file); }
  }
  return files.filter(isImageFile);
 }
 function sniff(bytes) {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (text(bytes,0,8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (['GIF87a','GIF89a'].includes(text(bytes,0,6))) return 'image/gif';
  if (text(bytes,0,4) === 'RIFF' && text(bytes,8,4) === 'WEBP') return 'image/webp';
  if (text(bytes,0,2) === 'BM') return 'image/bmp';
  if (['II\x2a\x00','MM\x00\x2a'].includes(text(bytes,0,4))) return 'image/tiff';
  if (bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0) return 'image/x-icon';
  if (text(bytes,4,4) === 'ftyp') {
   const size = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(0);
   const brands = [text(bytes,8,4)];
   for (let offset=16; offset+4<=Math.min(bytes.length,size); offset+=4) brands.push(text(bytes,offset,4));
   if (brands.some(b => ['avif','avis'].includes(b))) return 'image/avif';
   if (brands.some(b => ['heic','heix','hevc','hevx'].includes(b))) return 'image/heic';
   if (brands.some(b => ['mif1','msf1'].includes(b))) return 'image/heif';
  }
  return '';
 }
 async function normalize(file, t, maxBytes) {
  if (!isImageFile(file) || typeof file.slice !== 'function') throw Error(t('Drop an image file here.'));
  if (!file.size) throw Error(t('This image file is empty.'));
  if (maxBytes > 0 && file.size > maxBytes) throw Error(t('This image exceeds the site upload limit.') + ' (' + (maxBytes / 1048576).toFixed(1) + ' MB)');
  // Header inspection corrects image/jpg, image/pjpeg and an empty Windows MIME.
  // It is not a security validator; WordPress validates the actual uploaded file.
  const bytes = new Uint8Array(await file.slice(0,4096).arrayBuffer()), mime = sniff(bytes);
  if (!mime) throw Error(t('This file is not a supported raster image. Use JPEG, PNG, GIF, WebP or AVIF.'));
  const stem = String(file.name || 'image').replace(/^.*[\\/]/,'').replace(/\.[^.]*$/,'').replace(/[\u0000-\u001f\u007f]/g,'').slice(0,120) || 'image';
  const ext = extensions[mime], originalName = String(file.name || '');
  const matching = mime === 'image/jpeg' ? /\.jpe?g$/i.test(originalName) : originalName.toLowerCase().endsWith('.'+ext);
  const name = matching ? originalName.replace(/^.*[\\/]/,'').replace(/[\u0000-\u001f\u007f]/g,'') : stem+'.'+ext;
  return new global.File([file],name,{type:mime,lastModified:file.lastModified || Date.now()});
 }
 function endpoint(value) {
  const url = new URL(value,global.location.href);
  if (url.origin !== global.location.origin || !['http:','https:'].includes(url.protocol) || url.username || url.password) throw Error('The media endpoint must be on the same site.');
  return url;
 }
 function attachmentURL(base,id) {
  const url=endpoint(base);
  if (url.searchParams.has('rest_route')) url.searchParams.set('rest_route',url.searchParams.get('rest_route').replace(/\/$/,'')+'/'+id);
  else url.pathname=url.pathname.replace(/\/$/,'')+'/'+id;
  url.searchParams.set('context','edit');
  return url.href;
 }
 function asImage(data,t) {
  if (!data || typeof data !== 'object') throw Error(t('The uploaded image could not be added to the page.'));
  const id=Number(data.id), source=data.source_url || data.url || '', mime=data.mime_type || data.mime || '';
  let url; try { url=new URL(source,global.location.href); } catch (e) { /* handled below */ }
  if (!Number.isSafeInteger(id) || id<1 || !source || !url || !['http:','https:'].includes(url.protocol) || url.username || url.password || (mime && !mime.startsWith('image/'))) throw Error(t('The uploaded image could not be added to the page.'));
  const plain=value=>new global.DOMParser().parseFromString(String(value || ''),'text/html').body.textContent || '';
  return {id,url:url.href,alt:String(data.alt_text || data.alt || ''),caption:plain(typeof data.caption === 'object' ? data.caption?.rendered : data.caption)};
 }
 async function request(url,options,t) {
  const controller=new global.AbortController(), timer=global.setTimeout(()=>controller.abort(),120000);
  try {
   const response=await global.fetch(url,{...options,credentials:'same-origin',signal:controller.signal});
   const raw=await response.text(); let data=null;
   try { data=JSON.parse(raw); } catch (e) { /* Keep the attachment header for recovery. */ }
   return {response,data};
  } catch (error) {
   throw Error(t(error.name==='AbortError' ? 'Image upload timed out. Check the Media Library before trying again.' : 'The image upload connection failed. Check the Media Library before trying again.'));
  } finally { global.clearTimeout(timer); }
 }
 async function upload(file,options={}) {
  const t=options.t || (s=>s);
  if (!options.canUpload) throw Error(t('Your account cannot upload images. Ask an administrator for media access.'));
  const image=await normalize(file,t,Number(options.maxBytes)||0), native=!!(options.ajaxUrl && options.uploadNonce);
  if (!native && !options.mediaApi) throw Error(t('Media upload endpoint is unavailable.'));
  const form=new global.FormData(),headers={}; let url;
  if (native) {
   url=endpoint(options.ajaxUrl).href;
   form.append('action','upload-attachment'); form.append('_wpnonce',options.uploadNonce);
   form.append('async-upload',image,image.name);
   // A local, not-yet-saved draft has no parent post. Never create a page here.
   if (Number.isSafeInteger(options.postId) && options.postId>0) form.append('post_id',String(options.postId));
  } else {
   url=endpoint(options.mediaApi).href; form.append('file',image,image.name); headers['X-WP-Nonce']=options.nonce;
  }
  options.onStatus?.(t('Uploading image…'));
  const {response,data}=await request(url,{method:'POST',headers,body:form},t);
  const succeeded=response.ok && (native ? data?.success===true : data && !data.code);
  let payload=succeeded ? (native ? data.data : data) : null, recovered=false;
  // Core writes this header *after* creating the attachment, before metadata.
  // Reuse that attachment after a processing failure; never POST the file twice.
  const savedId=Number(response.headers.get('X-WP-Upload-Attachment-ID'));
  if (!succeeded && options.mediaApi && Number.isSafeInteger(savedId) && savedId>0 && (response.ok || response.status>=500)) {
   const saved=await request(attachmentURL(options.mediaApi,savedId),{method:'GET',headers:{'X-WP-Nonce':options.nonce}},t);
   if (saved.response.ok && saved.data && Number(saved.data.id)===savedId) { payload=saved.data; recovered=true; }
  }
  if (!payload) {
   if (response.status===401 || response.status===403 || data===-1) throw Error(t('Your upload session expired or access was denied. Save your work and sign in again.'));
   if (response.status===413) throw Error(t('This image exceeds the site upload limit.'));
   let message=native ? data?.data?.message : data?.message;
   if (typeof message!=='string' || !message.trim()) message=t('The server returned an invalid response while uploading the image.')+' HTTP '+response.status;
   if (Number.isSafeInteger(savedId) && savedId>0) message+=' '+t('Check the Media Library before uploading this image again.');
   throw Error(message);
  }
  const result=asImage(payload,t);
  return {image:result,notice:recovered ? t('Image added. Server processing was incomplete; the original image is available in the Media Library.') : options.editorSupport?.[image.type]===false ? t('Image added. This server cannot generate smaller sizes for this format; the original is used.') : ''};
 }
 global.DIGIBLImageUpload={isImageFile,hasFiles,imageFiles,upload};
})(window);
