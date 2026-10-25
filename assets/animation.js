/* Digiter Animation Studio: local, dependency-free motion scenes. */
(function (g) {
    'use strict';
    var active = new Set(), MAX_ACTIVE = 8;
    function reduced() { return !!g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    function number(value, fallback, min, max) { var n = Number(value); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback; }
    function point(scene, x, y) {
        var size = number(scene.style.getPropertyValue('--dbs-animation-size').replace('%', ''), 24, 6, 90), half = Math.min(46, size / 2);
        return { x: Math.max(half, Math.min(100 - half, number(x, 50, 0, 100))), y: Math.max(half, Math.min(100 - half, number(y, 50, 0, 100))) };
    }
    function frames(scene) {
        var path = scene.dataset.dbsAnimationPath || 'left-right', start = point(scene, scene.dataset.dbsAnimationStartX, scene.dataset.dbsAnimationStartY), end = point(scene, scene.dataset.dbsAnimationEndX, scene.dataset.dbsAnimationEndY), rotation = number(scene.dataset.dbsAnimationRotation, 0, -360, 360), r = function (value) { return 'translate(-50%, -50%) rotate(' + value + 'deg)'; };
        if (path === 'right-left') { var swap = start; start = end; end = swap; }
        if (path === 'float') {
            return [{ left: start.x + '%', top: start.y + '%', transform: r(rotation - 2) }, { left: ((start.x + end.x) / 2) + '%', top: Math.max(6, start.y - 9) + '%', transform: r(rotation + 2) }, { left: end.x + '%', top: end.y + '%', transform: r(rotation - 1) }];
        }
        if (path === 'bounce') {
            return [{ left: start.x + '%', top: start.y + '%', transform: r(rotation) }, { left: end.x + '%', top: end.y + '%', transform: r(rotation + 6) }, { left: ((start.x + end.x) / 2) + '%', top: Math.max(6, Math.min(94, end.y - 13)) + '%', transform: r(rotation - 5) }, { left: start.x + '%', top: start.y + '%', transform: r(rotation) }];
        }
        if (path === 'orbit') {
            var cx = (start.x + end.x) / 2, cy = (start.y + end.y) / 2, rx = Math.max(8, Math.abs(end.x - start.x) / 2), ry = Math.max(8, Math.abs(end.y - start.y) / 2);
            return [0, 90, 180, 270, 360].map(function (deg) { var rad = deg * Math.PI / 180; return { left: Math.max(4, Math.min(96, cx + Math.cos(rad) * rx)) + '%', top: Math.max(4, Math.min(96, cy + Math.sin(rad) * ry)) + '%', transform: r(rotation + deg / 3) }; });
        }
        if (path === 'diagonal') {
            return [{ left: start.x + '%', top: start.y + '%', transform: r(rotation - 4) }, { left: ((start.x + end.x) / 2) + '%', top: ((start.y + end.y) / 2 - 6) + '%', transform: r(rotation + 4) }, { left: end.x + '%', top: end.y + '%', transform: r(rotation) }];
        }
        return [{ left: start.x + '%', top: start.y + '%', transform: r(rotation) }, { left: end.x + '%', top: end.y + '%', transform: r(rotation) }];
    }
    function playSound(scene) {
        if (!g.DIGIBLAudio || g.DIGIBLAudio.isMuted && g.DIGIBLAudio.isMuted()) return;
        var source = scene.dataset.dbsAnimationAudioSrc, recipe = scene.dataset.dbsAnimationAudioRecipe, name = scene.dataset.dbsAnimationAudio, volume = number(scene.dataset.dbsAnimationVolume, 55, 0, 100);
        g.DIGIBLAudio.unlock?.();var clip={};try{clip=JSON.parse(scene.dataset.dbsAnimationAudioClip||'{}');}catch(ignore){}
        var play = function () { if(!scene.isConnected)return;if (source) g.DIGIBLAudio.playUrl(source, volume,clip); else if (recipe && g.DIGIBLAudio.playRecipe) { try { var sound=JSON.parse(recipe);sound.volume=volume;g.DIGIBLAudio.playRecipe(sound); } catch (ignore) { g.DIGIBLAudio.play(name, volume); } } else if (name) g.DIGIBLAudio.play(name, volume); };
        var delay = number(scene.dataset.dbsAnimationSoundDelay, 0, 0, 5000); if(scene._dbsSoundTimer)g.clearTimeout(scene._dbsSoundTimer);if (delay) scene._dbsSoundTimer=g.setTimeout(play, delay); else play();
    }
    function stop(scene, keepPosition) {if(scene._dbsSoundTimer){g.clearTimeout(scene._dbsSoundTimer);scene._dbsSoundTimer=null;} var animation = scene._dbsAnimation; if (!animation) return; try { keepPosition ? animation.pause() : animation.cancel(); } catch (ignore) {} if (!keepPosition) { active.delete(scene); scene._dbsAnimation = null; } }
    function start(scene, userGesture) {
        if (!scene.isConnected || reduced() || scene._dbsAnimation) return;
        if (active.size >= MAX_ACTIVE) { var status = scene.querySelector('[data-dbs-animation-status]'); if (status) status.textContent = 'Animation paused to protect performance.'; return; }
        var actor = scene.querySelector('.dbs-animation-actor'); if (!actor || !actor.animate) return;
        var trigger = scene.dataset.dbsAnimationTrigger || 'viewport'; if (!userGesture && scene.dataset.dbsAnimationPreview === '1' && trigger === 'click') return;
        var duration = number(scene.style.getPropertyValue('--dbs-animation-duration').replace('ms', ''), 7000, 400, 60000), delay = number(scene.style.getPropertyValue('--dbs-animation-delay').replace('ms', ''), 0, 0, 30000), repeat = scene.dataset.dbsAnimationRepeat || 'loop', animation;
        try { animation = actor.animate(frames(scene), { duration: duration, delay: delay, iterations: repeat === 'once' ? 1 : Infinity, direction: repeat === 'pingpong' || repeat === 'loop' ? 'alternate' : 'normal', easing: scene.dataset.dbsAnimationEasing || 'ease-in-out', fill: 'both' }); } catch (error) { return; }
        scene._dbsAnimation = animation; active.add(scene); if (userGesture || trigger === 'click' || trigger === 'hover') playSound(scene);
        animation.addEventListener('finish', function () { active.delete(scene); scene._dbsAnimation = null; });
    }
    function init(root) {
        root = root || document;
        root.querySelectorAll('[data-dbs-animation]').forEach(function (scene) {
            if (scene.dataset.dbsAnimationReady) return;
            scene.dataset.dbsAnimationReady = '1';
            var trigger = scene.dataset.dbsAnimationTrigger || 'viewport';
            if (trigger === 'click') {
                scene.tabIndex = 0; scene.setAttribute('role', 'button'); scene.addEventListener('click', function () { start(scene, true); });
                scene.addEventListener('keydown', function (event) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); start(scene, true); } });
            } else if (trigger === 'hover') {
                scene.addEventListener('pointerenter', function () { start(scene, true); }); scene.addEventListener('pointerleave', function () { stop(scene, true); });
            }
            if (trigger === 'viewport' || trigger === 'scroll') {
                if (g.IntersectionObserver) {
                    var observer = new IntersectionObserver(function (entries) { entries.forEach(function (entry) { if (entry.isIntersecting) start(scene, false); else if (trigger === 'viewport') stop(scene, true); }); }, { rootMargin: '80px 0px', threshold: .12 });
                    observer.observe(scene); scene._dbsAnimationObserver = observer;
                } else start(scene, false);
            } else if (trigger === 'load') start(scene, false);
            if (reduced()) { var actor = scene.querySelector('.dbs-animation-actor'); if (actor) actor.style.left = point(scene, scene.dataset.dbsAnimationStartX, scene.dataset.dbsAnimationStartY).x + '%'; }
        });
    }
    g.DIGIBLAnimation = { init: init, start: start, stop: stop, reduced: reduced };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(document); }); else init(document);
    document.addEventListener('visibilitychange', function () { if (document.hidden) active.forEach(function (scene) { stop(scene, true); }); });
}(window));
