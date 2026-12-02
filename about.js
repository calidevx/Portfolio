/* ===== About page: tabs + copy buttons (loads after script.js) ===== */
// about.js
/* tabs: click, arrow keys, and the address (about.html#education) all switch the panel */
(function () {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.tabs .tab'));
    if (!tabs.length) return;

    var indicator = document.querySelector('.tab-indicator');
    var names = tabs.map(function (t) { return t.getAttribute('data-tab'); });

    function moveIndicator() {
        var on = document.querySelector('.tabs .tab[aria-selected="true"]');
        if (!on || !indicator) return;
        indicator.style.width = on.offsetWidth + 'px';
        indicator.style.transform = 'translateX(' + on.offsetLeft + 'px)';
    }

    function select(name) {
        if (names.indexOf(name) < 0) name = names[0];
        tabs.forEach(function (t) {
            var key = t.getAttribute('data-tab');
            var on = key === name;
            t.setAttribute('aria-selected', on ? 'true' : 'false');
            t.tabIndex = on ? 0 : -1;
            var panel = document.getElementById(t.getAttribute('aria-controls'));
            if (panel) panel.classList.toggle('active', on);
            if (on && t.scrollIntoView) t.scrollIntoView({ inline: 'center', block: 'nearest' });
        });
        moveIndicator();
    }

    function go(name) {
        if (location.hash.slice(1) === name) select(name);
        else location.hash = name;                 // triggers "hashchange" below
    }

    tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { go(t.getAttribute('data-tab')); });
        t.addEventListener('keydown', function (e) {
            var n = null;
            if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
            else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
            else if (e.key === 'Home') n = 0;
            else if (e.key === 'End') n = tabs.length - 1;
            if (n === null) return;
            e.preventDefault();
            go(names[n]);
            tabs[n].focus();
        });
    });

    window.addEventListener('hashchange', function () { select(location.hash.slice(1)); });
    window.addEventListener('resize', moveIndicator);

    select(location.hash.slice(1));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);
    requestAnimationFrame(function () {            // turn the slide animation on after the first placement
        requestAnimationFrame(function () { if (indicator) indicator.classList.add('ready'); });
    });
})();

/* copy buttons (email, phone) */
(function () {
    var buttons = document.querySelectorAll('[data-copy]');
    if (!buttons.length) return;

    function fallbackCopy(text) {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) { }
        document.body.removeChild(ta);
    }

    buttons.forEach(function (btn) {
        var label = btn.getAttribute('aria-label');
        btn.addEventListener('click', function () {
            var text = btn.getAttribute('data-copy');
            function done() {
                btn.classList.add('done');
                btn.setAttribute('aria-label', 'Copied');
                setTimeout(function () {
                    btn.classList.remove('done');
                    btn.setAttribute('aria-label', label);
                }, 1600);
            }
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
            } else {
                fallbackCopy(text);
                done();
            }
        });
    });
})();

/* tabs: fade the edges only where there is more to scroll */
(function () {
    var wrap = document.querySelector('.tabs-wrap');
    if (!wrap) return;

    function update() {
        var max = wrap.scrollWidth - wrap.clientWidth;
        wrap.classList.toggle('fade-left', wrap.scrollLeft > 4);
        wrap.classList.toggle('fade-right', wrap.scrollLeft < max - 4);
    }

    wrap.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    addEventListener('load', update);
    update();
})();