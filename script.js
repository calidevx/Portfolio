// script.js
(function () {
    var c = document.getElementById('bg');
    if (!c) return;                       // pages without the particle background just skip this block
    var ctx = c.getContext('2d');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W, H, dpr, parts = [], mouse = { x: null, y: null };
    var LINK = 130, MOUSE_R = 170;

    function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() }

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = c.clientWidth; H = c.clientHeight;
        c.width = W * dpr; c.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        var n = Math.min(130, Math.floor(W * H / 11000));
        parts = [];
        for (var i = 0; i < n; i++) {
            parts.push({
                x: Math.random() * W, y: Math.random() * H,
                vx: (Math.random() - .5) * .5, vy: (Math.random() - .5) * .5, r: Math.random() * 2 + 2.5
            });
        }
    }

    function frame() {
        var dot = css('--dot'), acc = css('--accent');
        ctx.clearRect(0, 0, W, H);
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i];
            if (!reduce) {
                p.x += p.vx; p.y += p.vy;
                if (p.x < 0 || p.x > W) p.vx *= -1;
                if (p.y < 0 || p.y > H) p.vy *= -1;
                if (mouse.x !== null) {
                    var dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.sqrt(dx * dx + dy * dy);
                    if (d < MOUSE_R && d > 0) { var f = (MOUSE_R - d) / MOUSE_R * .6; p.x += dx / d * f; p.y += dy / d * f; }
                }
            }
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832);
            ctx.fillStyle = 'rgba(' + dot + ',.75)'; ctx.fill();
            for (var j = i + 1; j < parts.length; j++) {
                var q = parts[j], ax = p.x - q.x, ay = p.y - q.y, ad = ax * ax + ay * ay;
                if (ad < LINK * LINK) {
                    ctx.strokeStyle = 'rgba(' + dot + ',' + (1 - Math.sqrt(ad) / LINK) * .35 + ')';
                    ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
                }
            }
            if (mouse.x !== null) {
                var mx = p.x - mouse.x, my = p.y - mouse.y, md = Math.sqrt(mx * mx + my * my);
                if (md < MOUSE_R) {
                    ctx.strokeStyle = 'rgba(' + acc + ',' + (1 - md / MOUSE_R) * .6 + ')';
                    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
                }
            }
        }
        if (!reduce) requestAnimationFrame(frame);
    }

    window.addEventListener('mousemove', function (e) {
        var r = c.getBoundingClientRect();
        mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    });
    window.addEventListener('mouseleave', function () { mouse.x = mouse.y = null });
    window.addEventListener('touchmove', function (e) {
        var t = e.touches[0], r = c.getBoundingClientRect();
        mouse.x = t.clientX - r.left; mouse.y = t.clientY - r.top;
    }, { passive: true });
    window.addEventListener('touchend', function () { mouse.x = mouse.y = null });
    window.addEventListener('resize', function () { resize(); if (reduce) frame() });

    document.addEventListener('themechange', function () { if (reduce) frame(); });

    resize(); frame();
})();
document.getElementById('theme').addEventListener('click', function () {
    var r = document.documentElement;
    var dark = r.getAttribute('data-theme') === 'dark' ||
        (!r.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    r.setAttribute('data-theme', dark ? 'light' : 'dark');
    document.dispatchEvent(new Event('themechange'));
});

var nav = document.querySelector('nav');
function navScroll() {
    nav.classList.toggle('scrolled', window.scrollY > 0);
}
window.addEventListener('scroll', navScroll, { passive: true });
navScroll();

var menuBtn = document.getElementById('menu-toggle');
var menu = document.getElementById('mobile-menu');

function setMenu(open) {
    menu.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', !open);
}

menuBtn.addEventListener('click', function () {
    setMenu(!menu.classList.contains('open'));
});

menu.querySelectorAll('a').forEach(function (a) {
    a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
        e.preventDefault();
        setMenu(false);                                    // slide out first...
        setTimeout(function () { window.location.href = a.href; }, 450);   // ...then go
    });
});

addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setMenu(false);
});

matchMedia('(min-width: 901px)').addEventListener('change', function (e) {
    if (e.matches) setMenu(false);
});

(function () {
    var wrap = document.querySelector('.photo');
    if (!wrap) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    var card = wrap.querySelector('.photo-card'), max = 6;   // max tilt in degrees

    wrap.addEventListener('pointermove', function (e) {
        var r = wrap.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - .5;
        var y = (e.clientY - r.top) / r.height - .5;
        card.style.setProperty('--ry', (x * max * 2) + 'deg');
        card.style.setProperty('--rx', (-y * max * 2) + 'deg');
    });
    wrap.addEventListener('pointerleave', function () {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
    });
})();

(function () {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;
    if (!('IntersectionObserver' in window)) {
        items.forEach(function (el) { el.classList.add('in'); });
        return;
    }
    var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
            en.target.classList.toggle('in', en.isIntersecting);
        });
    }, { threshold: .15, rootMargin: '0px 0px -6% 0px' });

    items.forEach(function (el) {
        var i = Array.prototype.indexOf.call(el.parentNode.children, el);
        el.style.setProperty('--d', (i % 3) * 90 + 'ms');   // stagger by column
        io.observe(el);
    });
})();

/* skills carousel: repeats your icons so the loop never has a gap */
(function () {
    var marquee = document.querySelector('.marquee');
    if (!marquee) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var track = marquee.querySelector('.marquee-track');
    var SPEED = 50;   // pixels per second; lower = slower

    function build() {
        track.querySelectorAll('[data-clone]').forEach(function (n) { n.remove(); });
        var items = Array.prototype.slice.call(track.children);
        var w0 = track.scrollWidth;
        if (!w0) return;

        var copies = Math.max(1, Math.ceil(marquee.clientWidth / w0));
        var frag = document.createDocumentFragment();
        for (var k = 0; k < copies * 2 - 1; k++) {
            items.forEach(function (li) {
                var c = li.cloneNode(true);
                c.setAttribute('aria-hidden', 'true');
                c.setAttribute('data-clone', '');
                frag.appendChild(c);
            });
        }
        track.appendChild(frag);

        var shift = w0 * copies;
        track.style.setProperty('--shift', shift + 'px');
        track.style.setProperty('--dur', (shift / SPEED) + 's');
        marquee.classList.add('is-ready');
    }

    build();
    var t;
    addEventListener('resize', function () { clearTimeout(t); t = setTimeout(build, 200); });
})();

/* number counters: counts up each time they scroll into view */
(function () {
    var els = document.querySelectorAll('[data-count], [data-since]');
    if (!els.length) return;
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    function run(el) {
        var since = parseInt(el.getAttribute('data-since'), 10);
        var end = since
            ? Math.max(0, new Date().getFullYear() - since)    // auto: this year minus start year
            : (parseFloat(el.getAttribute('data-count')) || 0); // fixed number
        var suffix = el.getAttribute('data-suffix') || '';
        cancelAnimationFrame(el._raf);
        if (reduce) { el.textContent = end + suffix; return; }
        var t0 = null, dur = 1400;
        function step(t) {
            if (t0 === null) t0 = t;
            var p = Math.min((t - t0) / dur, 1);
            el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
            if (p < 1) el._raf = requestAnimationFrame(step);
        }
        el._raf = requestAnimationFrame(step);
    }

    var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
            if (en.isIntersecting) { run(en.target); }
            else {
                cancelAnimationFrame(en.target._raf);
                en.target.textContent = '0' + (en.target.getAttribute('data-suffix') || '');
            }
        });
    }, { threshold: .4 });
    els.forEach(function (el) { io.observe(el); });
})();

/* footer: current year + back to top */
(function () {
    var yr = document.getElementById('year');
    if (yr) yr.textContent = new Date().getFullYear();

    var top = document.getElementById('to-top');
    if (top) top.addEventListener('click', function () {
        var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    });
})();