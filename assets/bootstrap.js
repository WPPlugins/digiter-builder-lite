/* Independent startup guard: even a missing editor dependency gets a visible message. */
(function () {
    'use strict';
    var t=function(s){return window.DIGIBLLanguage?window.DIGIBLLanguage.t(s):s;};
    function report(reason) {
        var root = document.getElementById('dbs-studio');
        if (!root || !root.querySelector('.dbs-loading')) return;
        root.textContent = '';
        var box = document.createElement('section'), title = document.createElement('h2');
        box.className = 'dbs-start-error';
        title.textContent = t('Digiter Builder could not start');
        box.appendChild(title);
        var message = document.createElement('p');
        message.textContent = t(reason || 'The editor scripts did not finish loading. Reload this page.');
        box.appendChild(message);
        var button = document.createElement('button');
        button.type = 'button'; button.className = 'dbs-ui-btn'; button.textContent = t('Reload editor');
        button.onclick = function () { window.location.reload(); };
        box.appendChild(button); root.appendChild(box);
    }
    window.DIGIBLStartup = { fail: report };
    window.addEventListener('error', function (event) {
        var file = String(event.filename || '');
        if (file.indexOf('digiter-builder-lite/assets/') !== -1) report(event.message);
    });
    function watch() { window.setTimeout(function () { report(); }, 12000); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
    else watch();
}());
