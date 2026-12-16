/* contacts.js — draggable ID + lanyard, copy buttons, contact form. Loads AFTER script.js */

/* =====================================================================
   1) ID CARD + LANYARD  (small rope simulation, no libraries)
   Drag the card: the lace stretches and the card swings back when you let go.
   Click (or tap) the card, press Enter on it, or use the flip button to turn it over.
   ===================================================================== */
(function () {
    var layer = document.getElementById('id-layer');
    var card = document.getElementById('id-card');
    var cvs = document.getElementById('lace');
    if (!layer || !card || !cvs) return;

    var flip = document.getElementById('id-flip');
    var flipBtn = document.getElementById('id-flip-btn');
    var ctx = cvs.getContext('2d');
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---- tuning ---- */
    var SEGMENTS = 10;                 // points in the lace
    var GRAVITY = 1.25;                // higher = heavier swing
    var DAMPING = 0.992;               // closer to 1 = swings longer
    var CARD_DAMPING = 0.985;
    var ITERATIONS = 9;
    var STRETCH_K = 0.12;              // while you pull: lower = stretchier lace
    var REST_K = 0.75;                 // when hanging: how firmly the lace holds its length
    var MAX_STRETCH = 1.5;             // lace can never stretch past 150%
    var LACE_TEXT = 'JHUN CARLO GARRO   •   CALI.DEV   •   ';
    /* ---------------- */

    var W = 0, H = 0, dpr = 1, band = { x: 0, w: 0 };
    var ropeLen = 150, seg = 15, clipH = 0, faceH = 0, d = 0, cardW = 0;
    var pts = [], C = null, N = SEGMENTS;
    var drag = null, awake = false, calm = 0, raf = 0, last = 0, acc = 0;
    var colors = {};

    function readColors() {
        var cs = getComputedStyle(document.documentElement);
        function rgb(name) { return cs.getPropertyValue(name).split(',').map(function (n) { return parseFloat(n); }); }
        var m = rgb('--main'), l = rgb('--light');
        colors.strap = 'rgb(' + m.map(function (n) { return Math.round(n * .38); }).join(',') + ')';
        colors.edge = 'rgba(' + l.join(',') + ',.55)';
        colors.text = 'rgba(236,230,209,.88)';
    }

    /* ---------- sizing ---------- */
    function layout() {
        var r = layer.getBoundingClientRect();
        W = r.width; H = r.height;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        band.w = Math.min(W, 1100);
        band.x = (W - band.w) / 2;

        cvs.style.left = band.x + 'px';
        cvs.style.width = band.w + 'px';
        cvs.width = Math.round(band.w * dpr);
        cvs.height = Math.round(H * dpr);

        cardW = card.offsetWidth;
        clipH = card.querySelector('.id-clip').offsetHeight;
        faceH = flip.offsetHeight;
        d = clipH + faceH / 2;                                   // ring -> middle of the card

        var avail = Math.min(H, window.innerHeight);
        var bottomRoom = W < 1100 ? 90 : 130;                      // keeps the hint + flip button clear
        ropeLen = Math.max(90, Math.min(avail * .3, avail - bottomRoom - clipH - faceH));
        seg = ropeLen / N;
        build();
    }

    function build() {
        var ax = W / 2, ay = -24;
        pts = [];
        for (var i = 0; i <= N; i++) pts.push({ x: ax, y: ay + i * seg, px: ax, py: ay + i * seg, w: i === 0 ? 0 : 1 });
        var A = pts[N];
        C = { x: ax, y: A.y + d, px: ax, py: A.y + d, w: .32 };
        if (!reduce) { C.px = C.x - 7; }                          // little push so it swings in on load
        card.classList.add('ready');
        wake();
        if (reduce) { for (var k = 0; k < 120; k++) step(); render(); }
    }

    /* ---------- physics ---------- */
    function sat(a, b, len, stretchy) {
        var dx = b.x - a.x, dy = b.y - a.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1e-4;
        var diff = (dist - len) / dist;
        if (stretchy && dist > len) diff *= (dist > len * MAX_STRETCH) ? 1 : (drag ? STRETCH_K : REST_K);
        var ws = a.w + b.w;
        if (!ws) return;
        a.x += dx * diff * a.w / ws; a.y += dy * diff * a.w / ws;
        b.x -= dx * diff * b.w / ws; b.y -= dy * diff * b.w / ws;
    }

    function step() {
        var i, p, vx, vy, maxMove = 0;
        var all = pts.concat([C]);
        for (i = 1; i < all.length; i++) {
            p = all[i];
            var damp = (p === C) ? CARD_DAMPING : DAMPING;
            vx = (p.x - p.px) * damp; vy = (p.y - p.py) * damp;
            vx = Math.max(-45, Math.min(45, vx)); vy = Math.max(-45, Math.min(45, vy));
            p.px = p.x; p.py = p.y;
            p.x += vx; p.y += vy + GRAVITY;
        }

        if (drag) {                                                // pull the card toward the pointer (soft)
            var tx = drag.x + drag.ox, ty = drag.y + drag.oy;
            var ax = pts[0].x, ay = pts[0].y;
            var maxReach = ropeLen * MAX_STRETCH + d;               // can't pull past the stretch limit
            var dx = tx - ax, dy = ty - ay, dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > maxReach) { tx = ax + dx / dist * maxReach; ty = ay + dy / dist * maxReach; }
            tx = Math.max(band.x + 20, Math.min(band.x + band.w - 20, tx));
            ty = Math.max(20, Math.min(H - 20, ty));
            C.x += (tx - C.x) * .4; C.y += (ty - C.y) * .4;
        }

        for (var it = 0; it < ITERATIONS; it++) {
            pts[0].x = W / 2; pts[0].y = -24;                       // anchor stays put
            for (i = 0; i < N; i++) sat(pts[i], pts[i + 1], seg, true);
            sat(pts[N], C, d, false);                              // card is a rigid stick off the ring
        }

        for (i = 1; i < all.length; i++) {
            p = all[i];
            maxMove = Math.max(maxMove, Math.abs(p.x - p.px), Math.abs(p.y - p.py - GRAVITY));
        }
        return maxMove;
    }

    /* ---------- drawing ---------- */
    function samplePath() {                                        // smooth the points (Catmull-Rom) into a fine polyline
        var out = [], P = pts, n = P.length;
        for (var i = 0; i < n - 1; i++) {
            var p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
            for (var t = 0; t < 1; t += .2) {
                var t2 = t * t, t3 = t2 * t;
                out.push({
                    x: .5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
                    y: .5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
                });
            }
        }
        out.push({ x: P[n - 1].x, y: P[n - 1].y });
        return out;
    }

    function render() {
        var A = pts[N];

        // card: pivot on the ring, rotate toward the card's centre
        var ang = -Math.atan2(C.x - A.x, C.y - A.y);
        card.style.transform = 'translate3d(' + (A.x - cardW / 2).toFixed(2) + 'px,' + A.y.toFixed(2) + 'px,0) rotate(' + ang.toFixed(4) + 'rad)';

        // lace
        ctx.setTransform(dpr, 0, 0, dpr, -band.x * dpr, 0);
        ctx.clearRect(band.x, 0, band.w, H);
        var path = samplePath(), i, total = 0, cum = [0];
        for (i = 1; i < path.length; i++) {
            total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
            cum.push(total);
        }
        var stretch = Math.max(1, total / (ropeLen + 24));
        var width = Math.max(11, 22 / Math.sqrt(stretch));          // gets thinner as it stretches

        ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.moveTo(path[0].x, path[0].y);
        for (i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
        ctx.strokeStyle = colors.edge; ctx.lineWidth = width + 2.5; ctx.stroke();
        ctx.strokeStyle = colors.strap; ctx.lineWidth = width; ctx.stroke();

        // text printed along the lace, reading top to bottom
        var fs = Math.max(8, width * .46);
        ctx.font = '700 ' + fs + 'px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = colors.text; ctx.textBaseline = 'middle';
        var s = 30, ci = 0, j = 1, spacing = fs * .22;
        while (s < total - 22) {
            var ch = LACE_TEXT.charAt(ci % LACE_TEXT.length), w = ctx.measureText(ch).width;
            var mid = s + w / 2;
            while (j < cum.length - 1 && cum[j] < mid) j++;
            var a = path[j - 1], b = path[j], f = (mid - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1);
            var px = a.x + (b.x - a.x) * f, py = a.y + (b.y - a.y) * f;
            var tang = Math.atan2(b.y - a.y, b.x - a.x);
            if (ch !== ' ') {
                ctx.save(); ctx.translate(px, py); ctx.rotate(tang);
                ctx.fillText(ch, -w / 2, 0); ctx.restore();
            }
            s += w + spacing; ci++;
        }
    }

    /* ---------- loop (goes to sleep when everything has settled) ---------- */
    function frame(t) {
        raf = 0;
        if (!awake) return;
        var dt = Math.min(48, t - (last || t)); last = t;
        acc += dt;
        var moved = 0, guard = 0;
        while (acc >= 16.67 && guard++ < 4) { moved = Math.max(moved, step()); acc -= 16.67; }
        render();
        if (!drag && moved < .02) { if (++calm > 45) { awake = false; return; } } else calm = 0;
        raf = requestAnimationFrame(frame);
    }
    function wake() {
        calm = 0; last = 0;
        if (reduce && !drag) { render(); return; }
        awake = true;
        if (!raf) raf = requestAnimationFrame(frame);
    }

    /* ---------- pointer: drag + click-to-flip ---------- */
    function toLayer(e) {
        var r = layer.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    card.addEventListener('pointerdown', function (e) {
        if (e.button > 0) return;
        card.setPointerCapture(e.pointerId);
        var p = toLayer(e);
        drag = { id: e.pointerId, x: p.x, y: p.y, sx: e.clientX, sy: e.clientY, t0: performance.now(), moved: false, ox: C.x - p.x, oy: C.y - p.y };
        if (reduce) { drag.moved = false; }
        card.classList.add('grabbing');
        wake();
    });
    card.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var p = toLayer(e);
        drag.x = p.x; drag.y = p.y;
        if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
        if (reduce) drag.moved = true;                               // no dragging with reduced motion; flip only on a clean click
    });
    function release(e, cancelled) {
        if (!drag || e.pointerId !== drag.id) return;
        var wasClick = !cancelled && !drag.moved && (performance.now() - drag.t0) < 600;
        drag = null;
        card.classList.remove('grabbing');
        if (wasClick) doFlip();
        wake();
    }
    card.addEventListener('pointerup', function (e) { release(e, false); });
    card.addEventListener('pointercancel', function (e) { release(e, true); });
    card.addEventListener('lostpointercapture', function (e) { if (drag) release(e, true); });

    function doFlip() {
        var on = !flip.classList.contains('is-flipped');
        flip.classList.toggle('is-flipped', on);
        if (flipBtn) flipBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (!reduce && C) { C.px = C.x - 4; wake(); }                // tiny nudge so the flip feels physical
    }
    card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doFlip(); }
    });
    if (flipBtn) flipBtn.addEventListener('click', doFlip);

    /* ---------- boot ---------- */
    readColors();
    document.addEventListener('themechange', function () { readColors(); wake(); render(); });

    var rt;
    addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { layout(); }, 150); });
    if (window.ResizeObserver) new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(layout, 150); }).observe(layer);

    function start() { readColors(); layout(); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();


/* =====================================================================
   2) COPY BUTTONS (email, phone)
   ===================================================================== */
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


/* =====================================================================
   3) CONTACT FORM
   Your site is static (no server), so out of the box the form opens the visitor's email app
   with the message filled in. To make it send straight from the page instead:
     1. make a free form at https://formspree.io (or web3forms.com) and copy its URL
     2. paste it into FORM_ENDPOINT below, e.g. 'https://formspree.io/f/abcdwxyz'
   ===================================================================== */
(function () {
    var FORM_ENDPOINT = '';                               // <-- paste your Formspree / Web3Forms URL here
    var TO_EMAIL = 'garrojhuncarlo@gmail.com';

    var form = document.getElementById('contact-form');
    if (!form) return;
    var status = document.getElementById('cf-status');
    var btn = document.getElementById('cf-submit');
    var label = btn.querySelector('.btn-label');

    var fields = {
        name: { el: form.elements.name, err: document.getElementById('cf-name-err') },
        email: { el: form.elements.email, err: document.getElementById('cf-email-err') },
        message: { el: form.elements.message, err: document.getElementById('cf-message-err') }
    };

    function setError(key, msg) {
        var f = fields[key];
        f.err.textContent = msg || '';
        f.el.closest('.field').classList.toggle('invalid', !!msg);
        if (msg) f.el.setAttribute('aria-invalid', 'true'); else f.el.removeAttribute('aria-invalid');
    }

    function validate() {
        var ok = true, first = null;
        var name = fields.name.el.value.trim(), email = fields.email.el.value.trim(), msg = fields.message.el.value.trim();

        if (name.length < 2) { setError('name', 'Please enter your name.'); ok = false; first = first || fields.name.el; } else setError('name');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setError('email', 'Please enter a valid email address.'); ok = false; first = first || fields.email.el; } else setError('email');
        if (msg.length < 10) { setError('message', 'Your message is a bit short (at least 10 characters).'); ok = false; first = first || fields.message.el; } else setError('message');

        if (first) first.focus();
        return ok;
    }

    Object.keys(fields).forEach(function (k) {
        fields[k].el.addEventListener('input', function () { if (fields[k].el.closest('.field').classList.contains('invalid')) validate(); });
    });

    function say(msg, kind) {
        status.textContent = msg;
        status.className = 'form-status' + (kind ? ' ' + kind : '');
    }

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        say('');
        if (form.elements.company.value) return;                      // honeypot filled: it's a bot, quietly stop
        if (!validate()) return;

        var data = {
            name: fields.name.el.value.trim(),
            email: fields.email.el.value.trim(),
            message: fields.message.el.value.trim()
        };

        if (!FORM_ENDPOINT) {                                          // no server: hand it to the visitor's email app
            var subject = 'Portfolio message from ' + data.name;
            var body = data.message + '\n\n— ' + data.name + '\n' + data.email;
            window.location.href = 'mailto:' + TO_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
            say('Opening your email app… just press send there.', 'ok');
            return;
        }

        btn.disabled = true; label.textContent = 'Sending…';
        fetch(FORM_ENDPOINT, {
            method: 'POST',
            headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }).then(function (r) {
            if (!r.ok) throw new Error('bad response');
            form.reset();
            say('Thanks! Your message was sent.', 'ok');
        }).catch(function () {
            say('Something went wrong. Please try again, or email me directly.', 'err');
        }).then(function () {
            btn.disabled = false; label.textContent = 'Send message';
        });
    });
})();