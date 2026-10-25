/* Digiter Builder: local Web Audio synthesis and user-selected sample playback.
 * No automatic pack downloads or autoplay. Optional local sample packs are installed
 * separately, with explicit consent. Audio starts only from a user gesture. */
(function () {
    'use strict';

    var AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    var context = null;
    var lastPlayed = typeof WeakMap === 'function' ? new WeakMap() : new Map();
    var playedOnce = typeof WeakSet === 'function' ? new WeakSet() : new Set();
    var storageKey = 'dbs-audio-muted';
    var muted = false;

    try { muted = window.localStorage.getItem(storageKey) === '1'; } catch (ignore) {}

    function setMuted(value) {
        muted = !!value;if(muted&&typeof stopAll==='function'&&activeVoices)stopAll();
        try { window.localStorage.setItem(storageKey, muted ? '1' : '0'); } catch (ignore) {}
    }

    function audioContext() {
        if (!AudioContextCtor) return null;
        if (!context) {
            try { context = new AudioContextCtor(); } catch (ignore) { return null; }
        }
        if (context.state === 'suspended' && context.resume) {
            try { var resumed=context.resume();if(resumed?.catch)resumed.catch(function(){}); } catch (ignore) {}
        }
        return context;
    }

    // Named public effects use the same managed engine as Studio previews.
    function play(name,amount) { var r=recipeForPreset(name);r.volume=clamp(amount,0,100,55);return previewRecipe(r); }

    /*
     * Audio Studio engine. It deliberately uses only Web Audio primitives so
     * the builder remains self-contained, offline-friendly and independent of
     * Tone.js, a remote CDN or a paid generation service.
     */
    var OfflineCtor = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var PRESETS = {
        click: { preset: 'click', duration: .12, waveform: 'square', waveform2: 'none', frequency: 1150, frequencyEnd: 780, attack: .002, decay: .08, sustain: .2, release: .04, noise: 0, noiseType: 'white', noiseFrequency: 1800, filter: 'highpass', filterFrequency: 900, resonance: 1, reverb: 0, delay: 0, pan: 0, volume: 55, loop: false },
        pop: { preset: 'pop', duration: .22, waveform: 'sine', waveform2: 'none', frequency: 220, frequencyEnd: 72, attack: .002, decay: .13, sustain: .1, release: .04, noise: .2, noiseType: 'white', noiseFrequency: 1800, filter: 'highpass', filterFrequency: 1200, resonance: 1, reverb: 0, delay: 0, pan: 0, volume: 60, loop: false },
        chime: { preset: 'chime', duration: .8, waveform: 'sine', waveform2: 'triangle', frequency: 660, frequencyEnd: 660, attack: .01, decay: .18, sustain: .22, release: .42, noise: 0, noiseType: 'white', noiseFrequency: 2200, filter: 'none', filterFrequency: 4000, resonance: 1, reverb: .22, delay: .12, pan: 0, volume: 55, loop: false },
        whoosh: { preset: 'whoosh', duration: .62, waveform: 'sine', waveform2: 'none', frequency: 160, frequencyEnd: 900, attack: .02, decay: .2, sustain: .35, release: .3, noise: .8, noiseType: 'white', noiseFrequency: 520, filter: 'bandpass', filterFrequency: 900, resonance: 1, reverb: .08, delay: .08, pan: 0, volume: 55, loop: false },
        'glass-break': { preset: 'glass-break', duration: .72, waveform: 'square', waveform2: 'none', frequency: 1100, frequencyEnd: 320, attack: .001, decay: .22, sustain: .08, release: .3, noise: .9, noiseType: 'white', noiseFrequency: 2600, filter: 'highpass', filterFrequency: 1600, resonance: 2, reverb: .12, delay: .05, pan: 0, volume: 60, loop: false },
        explosion: { preset: 'explosion', duration: .9, waveform: 'sine', waveform2: 'sawtooth', frequency: 105, frequencyEnd: 28, attack: .005, decay: .32, sustain: .18, release: .48, noise: .95, noiseType: 'brown', noiseFrequency: 850, filter: 'lowpass', filterFrequency: 1000, resonance: 1, reverb: .18, delay: .05, pan: 0, volume: 60, loop: false },
        weapon: { preset: 'weapon', duration: .28, waveform: 'square', waveform2: 'none', frequency: 190, frequencyEnd: 62, attack: .001, decay: .08, sustain: .08, release: .12, noise: .9, noiseType: 'white', noiseFrequency: 1400, filter: 'highpass', filterFrequency: 1200, resonance: 1, reverb: .03, delay: 0, pan: 0, volume: 60, loop: false },
        whistle: { preset: 'whistle', duration: .76, waveform: 'sine', waveform2: 'triangle', frequency: 1150, frequencyEnd: 2850, attack: .03, decay: .12, sustain: .7, release: .3, noise: 0, noiseType: 'white', noiseFrequency: 2200, filter: 'highpass', filterFrequency: 900, resonance: 1, reverb: .06, delay: .08, pan: 0, volume: 48, loop: false },
        bird: { preset: 'bird', duration: .54, waveform: 'sine', waveform2: 'triangle', frequency: 1700, frequencyEnd: 3000, attack: .01, decay: .1, sustain: .55, release: .24, noise: .05, noiseType: 'white', noiseFrequency: 3600, filter: 'highpass', filterFrequency: 1200, resonance: 1, reverb: .12, delay: .1, pan: 0, volume: 48, loop: false },
        scream: { preset: 'scream', duration: .95, waveform: 'sawtooth', waveform2: 'sawtooth', frequency: 430, frequencyEnd: 1320, attack: .03, decay: .2, sustain: .5, release: .38, noise: .24, noiseType: 'white', noiseFrequency: 1700, filter: 'bandpass', filterFrequency: 1700, resonance: 5, reverb: .1, delay: .06, pan: 0, volume: 45, loop: false },
        cry: { preset: 'cry', duration: .82, waveform: 'triangle', waveform2: 'sine', frequency: 680, frequencyEnd: 340, attack: .03, decay: .2, sustain: .45, release: .36, noise: .02, noiseType: 'white', noiseFrequency: 1000, filter: 'lowpass', filterFrequency: 2800, resonance: 1, reverb: .16, delay: .1, pan: 0, volume: 45, loop: false },
        yes: { preset: 'yes', duration: .54, waveform: 'sine', waveform2: 'none', frequency: 480, frequencyEnd: 1120, attack: .01, decay: .12, sustain: .55, release: .2, noise: 0, noiseType: 'white', noiseFrequency: 1800, filter: 'none', filterFrequency: 4000, resonance: 1, reverb: .08, delay: .05, pan: 0, volume: 55, loop: false },
        no: { preset: 'no', duration: .55, waveform: 'square', waveform2: 'none', frequency: 260, frequencyEnd: 92, attack: .01, decay: .15, sustain: .28, release: .2, noise: 0, noiseType: 'white', noiseFrequency: 1200, filter: 'lowpass', filterFrequency: 2400, resonance: 1, reverb: .04, delay: 0, pan: 0, volume: 52, loop: false }
    };
    var AUDIO_DEFAULT = { version: 1, preset: 'custom', duration: .3, waveform: 'sine', waveform2: 'none', frequency: 440, frequencyEnd: 440, attack: .01, decay: .1, sustain: .7, release: .12, noise: 0, noiseType: 'white', noiseFrequency: 1200, filter: 'none', filterFrequency: 4000, resonance: 1, reverb: 0, delay: 0, pan: 0, volume: 55, loop: false };
    function clamp(value, min, max, fallback) { var n = Number(value); return isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback; }
    function choice(value, values, fallback) { return values.indexOf(String(value)) >= 0 ? String(value) : fallback; }
    function sanitizeRecipe(input) {
        var raw = input && typeof input === 'object' && !Array.isArray(input) ? input : {}, r = Object.assign({}, AUDIO_DEFAULT, raw);
        r.version = 1; r.preset = choice(r.preset, ['custom','click','pop','chime','whoosh','glass-break','explosion','weapon','whistle','bird','scream','cry','yes','no'], 'custom');
        r.duration = clamp(r.duration, .02, 4, .3); r.waveform = choice(r.waveform, ['sine','triangle','sawtooth','square'], 'sine'); r.waveform2 = choice(r.waveform2, ['none','sine','triangle','sawtooth','square'], 'none');
        r.frequency = clamp(r.frequency, 20, 12000, 440); r.frequencyEnd = clamp(r.frequencyEnd, 20, 12000, r.frequency); r.attack = clamp(r.attack, 0, 1, .01); r.decay = clamp(r.decay, 0, 4, .1); r.sustain = clamp(r.sustain, 0, 1, .7); r.release = clamp(r.release, 0, 2, .12);
        r.noise = clamp(r.noise, 0, 1, 0); r.noiseType = choice(r.noiseType, ['white','pink','brown'], 'white'); r.noiseFrequency = clamp(r.noiseFrequency, 20, 18000, 1200);
        r.filter = choice(r.filter, ['none','lowpass','highpass','bandpass','notch'], 'none'); r.filterFrequency = clamp(r.filterFrequency, 20, 20000, 4000); r.resonance = clamp(r.resonance, 0, 30, 1); r.reverb = clamp(r.reverb, 0, 1, 0); r.delay = clamp(r.delay, 0, 1, 0); r.pan = clamp(r.pan, -1, 1, 0); r.volume = clamp(r.volume, 0, 100, 55); r.loop = !!r.loop;
        return r;
    }
    function recipeForPreset(name) { var key = String(name || 'click'); return sanitizeRecipe(PRESETS[key] || PRESETS.click); }
    function scheduleEnvelope(c, destination, at, duration, peak, r) {
        var gain = c.createGain(), attack = Math.min(r.attack, duration * .45), decay = Math.min(r.decay, Math.max(0, duration - attack) * .5), release = Math.min(r.release, Math.max(0, duration - attack - decay) * .8), sustainAt = at + attack + decay, releaseAt = Math.max(sustainAt, at + duration - release), level = Math.max(.0001, peak), sustain = Math.max(.0001, level * r.sustain);
        gain.gain.setValueAtTime(.0001, at);
        if (attack > .001) gain.gain.exponentialRampToValueAtTime(level, at + attack); else gain.gain.setValueAtTime(level, at);
        if (decay > .001) gain.gain.exponentialRampToValueAtTime(sustain, sustainAt); else gain.gain.setValueAtTime(sustain, sustainAt);
        gain.gain.setValueAtTime(sustain, releaseAt); gain.gain.exponentialRampToValueAtTime(.0001, at + duration + Math.max(.01, release)); gain.connect(destination); return gain;
    }
    function makeNoiseBuffer(c, duration, kind) {
        var length = Math.max(1, Math.ceil(c.sampleRate * (duration + .05))), buffer = c.createBuffer(1, length, c.sampleRate), data = buffer.getChannelData(0), last = 0;
        for (var i = 0; i < length; i += 1) { var white = Math.random() * 2 - 1; if (kind === 'brown') { last = (last + .02 * white) / 1.02; data[i] = last * 3.5; } else if (kind === 'pink') { last = .98 * last + .02 * white; data[i] = last * 2.5 + white * .35; } else data[i] = white; }
        return buffer;
    }
    function scheduleTone(c, bus, at, r, type, start, finish, peak, offset) {
        var duration = Math.max(.02, r.duration - (offset || 0)), oscillator = c.createOscillator(), gain = scheduleEnvelope(c, bus, at + (offset || 0), duration, peak, r);
        oscillator.type = type; oscillator.frequency.setValueAtTime(Math.max(20, start), at + (offset || 0)); if (finish !== start) oscillator.frequency.linearRampToValueAtTime(Math.max(20, finish), at + (offset || 0) + duration); oscillator.connect(gain); oscillator.start(at + (offset || 0)); oscillator.stop(at + duration + (offset || 0) + Math.max(.02, r.release));
    }
    function scheduleRecipe(c, destination, at, recipe) {
        var r = sanitizeRecipe(recipe), dry = c.createGain(), output = dry, volume = Math.max(0, Math.min(1, r.volume / 100)); dry.gain.setValueAtTime(volume * .62, at); dry.connect(destination);
        if (c.createStereoPanner) { var panner = c.createStereoPanner(); panner.pan.setValueAtTime(r.pan, at); dry.disconnect(); dry.connect(panner); panner.connect(destination); output = panner; }
        if (r.filter !== 'none') { var filter = c.createBiquadFilter(); filter.type = r.filter; filter.frequency.setValueAtTime(r.filterFrequency, at); filter.Q.setValueAtTime(r.resonance, at); (output === dry ? dry : output).disconnect(); (output === dry ? dry : output).connect(filter); filter.connect(destination); output = filter; }
        if (r.reverb > 0 && c.createConvolver) { var convolver = c.createConvolver(), impulse = c.createBuffer(2, Math.ceil(c.sampleRate * 1.1), c.sampleRate); for (var ch = 0; ch < 2; ch += 1) { var impulseData = impulse.getChannelData(ch); for (var j = 0; j < impulseData.length; j += 1) impulseData[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / impulseData.length, 2.2); } convolver.buffer = impulse; var wet = c.createGain(); wet.gain.setValueAtTime(r.reverb, at); convolver.connect(wet); wet.connect(destination); (output === dry ? dry : output).connect(convolver); }
        if (r.delay > 0 && c.createDelay) { var delay = c.createDelay(1), delayed = c.createGain(); delay.delayTime.setValueAtTime(.08 + r.delay * .28, at); delayed.gain.setValueAtTime(r.delay * .28, at); (output === dry ? dry : output).connect(delay); delay.connect(delayed); delayed.connect(destination); }
        scheduleTone(c, dry, at, r, r.waveform, r.frequency, r.frequencyEnd, .82, 0); if (r.waveform2 !== 'none') scheduleTone(c, dry, at, r, r.waveform2, r.frequency * 2, r.frequencyEnd * 2, .24, .015);
        if (r.noise > 0) { var source = c.createBufferSource(), noiseGain = scheduleEnvelope(c, dry, at, r.duration, r.noise * .8, Object.assign({}, r, { sustain: .35 })), noiseFilter = c.createBiquadFilter(); source.buffer = makeNoiseBuffer(c, r.duration, r.noiseType); noiseFilter.type = r.filter === 'none' ? 'lowpass' : r.filter; noiseFilter.frequency.setValueAtTime(r.noiseFrequency, at); source.connect(noiseFilter); noiseFilter.connect(noiseGain); source.start(at); source.stop(at + r.duration + r.release + .03); }
        return r.duration + r.release + .05;
    }
    function previewRecipe(recipe) {
        var c=audioContext();if(!c||muted)return null;var r=sanitizeRecipe(recipe),bus=c.createGain();bus.connect(c.destination);
        var duration=scheduleRecipe(c,bus,c.currentTime+.01,r),timer;
        var voice={context:c,duration:duration,stop:function(){clearTimeout(timer);bus.disconnect();activeVoices.delete(voice);}};
        activeVoices.add(voice);timer=setTimeout(voice.stop,(duration+1.2)*1000);return voice;
    }
    function renderRecipe(recipe) { if (!OfflineCtor) return Promise.resolve(null); var r = sanitizeRecipe(recipe), rate = 44100, channels = 2, frames = Math.ceil((r.duration + r.release + 1.05) * rate), c; try { c = new OfflineCtor(channels, frames, rate); } catch (ignore) { return Promise.resolve(null); } scheduleRecipe(c, c.destination, .01, r); return c.startRendering(); }
    function writeString(view, offset, value) { for (var i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i)); }
    function wavFromBuffer(buffer) { if (!buffer) return null; var channels = Math.min(2, buffer.numberOfChannels || 1), length = buffer.length, rate = buffer.sampleRate, bytes = 44 + length * channels * 2, data = new ArrayBuffer(bytes), view = new DataView(data), offset = 0; writeString(view, offset, 'RIFF'); offset += 4; view.setUint32(offset, 36 + length * channels * 2, true); offset += 4; writeString(view, offset, 'WAVE'); offset += 4; writeString(view, offset, 'fmt '); offset += 4; view.setUint32(offset, 16, true); offset += 4; view.setUint16(offset, 1, true); offset += 2; view.setUint16(offset, channels, true); offset += 2; view.setUint32(offset, rate, true); offset += 4; view.setUint32(offset, rate * channels * 2, true); offset += 4; view.setUint16(offset, channels * 2, true); offset += 2; view.setUint16(offset, 16, true); offset += 2; writeString(view, offset, 'data'); offset += 4; view.setUint32(offset, length * channels * 2, true); offset += 4; var dataChannels = []; for (var ch = 0; ch < channels; ch += 1) dataChannels.push(buffer.getChannelData(ch)); for (var i = 0; i < length; i += 1) for (var c = 0; c < channels; c += 1) { var sample = Math.max(-1, Math.min(1, dataChannels[c][i] || 0)); view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true); offset += 2; } return new Blob([data], { type: 'audio/wav' }); }
    function playUrl(url,amount,clip) { return playSample(url,amount,clip).catch(function(error){document.dispatchEvent(new CustomEvent('dbs-audio-error',{detail:{message:error.message}}));return null;}); }

    // Resource-managed playback and bounded processing shared by Studio and publication.
    var activeVoices=new Set(), audioEpoch=0, sampleCache=new Map();
    function stopAll(){audioEpoch++;activeVoices.forEach(function(v){try{v.stop();}catch(ignore){}});activeVoices.clear();}
    function playBuffer(buffer,amount){
        var c=audioContext();if(!c||!buffer||muted)return null;
        var source=c.createBufferSource(),gain=c.createGain(),level=clamp(amount,0,100,55)/100;
        source.buffer=buffer;source.connect(gain);gain.gain.value=level;gain.connect(c.destination);
        var voice={stop:function(){try{source.stop();}catch(ignore){}source.disconnect();gain.disconnect();activeVoices.delete(voice);}};
        source.onended=function(){source.disconnect();gain.disconnect();activeVoices.delete(voice);};activeVoices.add(voice);
        source.start();return voice;
    }
    function cleanClip(value){var r=value&&typeof value==='object'?value:{};return {start:clamp(r.start,0,30,0),end:clamp(r.end,0,30,0),rate:clamp(r.rate,.5,2,1),fadeIn:clamp(r.fadeIn,0,3,0),fadeOut:clamp(r.fadeOut,0,3,.02)};}
    async function loadSample(url){
        var parsed=new URL(String(url),window.location.href);if(!/^https?:$/.test(parsed.protocol))throw Error('Unsupported audio URL.');
        var key=parsed.href;if(sampleCache.has(key))return sampleCache.get(key);
        var promise=(async function(){
            var controller=new AbortController(),timeout=setTimeout(function(){controller.abort();},25000);
            try{var response=await fetch(key,{credentials:'same-origin',signal:controller.signal});if(!response.ok)throw Error('Audio request failed (HTTP '+response.status+').');
                if(Number(response.headers.get('content-length'))>25165824)throw Error('Audio file exceeds the 24 MB limit.');
                var bytes=await response.arrayBuffer();if(bytes.byteLength>25165824)throw Error('Audio file exceeds the 24 MB limit.');
                // Decoding does not require playback permission. It never starts sound.
                if(!OfflineCtor)throw Error('This browser does not support audio decoding.');var decoder=new OfflineCtor(2,1,44100);var buffer=await decoder.decodeAudioData(bytes);if(buffer.duration>60||buffer.length*buffer.numberOfChannels*4>33554432)throw Error('Use a sound file no longer than one minute (32 MB decoded limit).');return buffer;
            }finally{clearTimeout(timeout);}
        })();sampleCache.set(key,promise);if(sampleCache.size>3)sampleCache.delete(sampleCache.keys().next().value);
        try{return await promise;}catch(e){sampleCache.delete(key);throw e;}
    }
    async function processSample(buffer,clip,amount){
        if(!OfflineCtor)throw Error('This browser does not support offline audio rendering.');
        var p=cleanClip(clip),start=Math.min(p.start,buffer.duration),end=p.end>0?Math.min(p.end,buffer.duration):Math.min(buffer.duration,start+30);
        if(end<=start+.005)throw Error('The end time must be after the start time and inside the recording.');
        var duration=(end-start)/p.rate,rate=44100,c=new OfflineCtor(Math.min(2,buffer.numberOfChannels),Math.ceil(duration*rate),rate),source=c.createBufferSource(),gain=c.createGain();
        source.buffer=buffer;source.playbackRate.value=p.rate;source.connect(gain);gain.connect(c.destination);
        var level=clamp(amount,0,100,100)/100,fadeIn=Math.min(p.fadeIn,duration/2),fadeOut=Math.min(p.fadeOut,duration/2);
        gain.gain.setValueAtTime(fadeIn?0:level,0);if(fadeIn)gain.gain.linearRampToValueAtTime(level,fadeIn);
        gain.gain.setValueAtTime(level,Math.max(fadeIn,duration-fadeOut));if(fadeOut)gain.gain.linearRampToValueAtTime(0,duration);
        source.start(0,start,end-start);return c.startRendering();
    }
    async function playSample(url,amount,clip){var epoch=audioEpoch;if(muted)return null;audioContext();var buffer=await loadSample(url);if(epoch!==audioEpoch||muted)return null;var processed=await processSample(buffer,clip,100);if(epoch!==audioEpoch||muted)return null;return playBuffer(processed,amount);}
    function drawBuffer(canvas,buffer){
        if(!canvas?.getContext)return;var ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#f1f5fb';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#225fb9';ctx.lineWidth=1;
        if(!buffer){ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();return;}
        var data=buffer.getChannelData(0),step=Math.max(1,Math.floor(data.length/w));ctx.beginPath();
        for(var x=0;x<w;x++){var min=1,max=-1;for(var j=x*step;j<Math.min(data.length,(x+1)*step);j++){min=Math.min(min,data[j]);max=Math.max(max,data[j]);}ctx.moveTo(x,h/2-max*h*.46);ctx.lineTo(x,h/2-min*h*.46);}ctx.stroke();
    }

    function parseClip(raw){try{return cleanClip(JSON.parse(raw||'{}'));}catch(e){return cleanClip({});}}
    function trigger(button) {
        if (muted || !button || !button.dataset.dbsAudio || button.dataset.dbsAudioDisabled==='1') return;
        var repeat = button.dataset.dbsAudioRepeat || 'always';
        if (repeat === 'once' && playedOnce.has(button)) return;
        var now = Date.now();
        var cooldown = Math.max(0, Math.min(2000, Number(button.dataset.dbsAudioCooldown || 180)));
        var last = lastPlayed.get(button) || 0;
        if (now - last < cooldown) return;
        lastPlayed.set(button, now);
        if (repeat === 'once') playedOnce.add(button);
        if (button.dataset.dbsAudioSrc) playUrl(button.dataset.dbsAudioSrc, Number(button.dataset.dbsAudioVolume ?? 55),parseClip(button.dataset.dbsAudioClip));
        else if (button.dataset.dbsAudioRecipe) { try { var recipe=JSON.parse(button.dataset.dbsAudioRecipe);recipe.volume=Number(button.dataset.dbsAudioVolume ?? 55);previewRecipe(recipe); } catch (ignore) { play(button.dataset.dbsAudio, Number(button.dataset.dbsAudioVolume ?? 55)); } }
        else play(button.dataset.dbsAudio, Number(button.dataset.dbsAudioVolume ?? 55));
    }

    function eventSource(target) {
        if (!target || !target.closest) return null;
        var own = target.closest('[data-dbs-audio]'); if (own && own.dataset.dbsAudioDefault !== '1') return own;
        var interactive = target.closest('.dbs-button,.dbs-action-link,a,button'); return interactive ? interactive.closest('[data-dbs-audio-default]') : null;
    }

    document.addEventListener('click', function (event) {
        var button = eventSource(event.target);
        if (button) trigger(button);
    }, true);
    document.addEventListener('dbs-audio-toggle', function (event) {
        setMuted(!!(event.detail && event.detail.muted));
    });

    document.addEventListener('visibilitychange',function(){if(document.hidden)stopAll();});
    window.DIGIBLAudio = {
        mute: function () { setMuted(true); },
        unmute: function () { setMuted(false); },
        toggle: function () { setMuted(!muted); },
        isMuted: function () { return muted; },
        play: function (name, volume) { if (!muted) play(String(name || 'click'), Number(volume ?? 55)); },
        gainBuffer:function(buffer,amount){var c=new OfflineCtor(Math.min(2,buffer.numberOfChannels),1,buffer.sampleRate),out=c.createBuffer(Math.min(2,buffer.numberOfChannels),buffer.length,buffer.sampleRate),gain=clamp(amount,0,100,100)/100;for(var ch=0;ch<out.numberOfChannels;ch++){var source=buffer.getChannelData(ch),dest=out.getChannelData(ch);for(var i=0;i<dest.length;i++)dest[i]=source[i]*gain;}return out;},
        unlock:audioContext,
        stop: stopAll,
        playBuffer: playBuffer,
        loadSample: loadSample,
        processSample: processSample,
        cleanClip: cleanClip,
        drawBuffer: drawBuffer,
        presets: PRESETS,
        sanitizeRecipe: sanitizeRecipe,
        recipeForPreset: recipeForPreset,
        previewRecipe: previewRecipe,
        playRecipe: previewRecipe,
        renderRecipe: renderRecipe,
        wavFromBuffer: wavFromBuffer,
        playUrl: playUrl,
        drawWaveform: function(canvas,recipe){if(!canvas)return Promise.resolve(null);var ticket=(canvas._dbsWaveTicket||0)+1;canvas._dbsWaveTicket=ticket;return renderRecipe(recipe).then(function(buffer){if(canvas._dbsWaveTicket===ticket)drawBuffer(canvas,buffer);return buffer;});}
    };
}());
