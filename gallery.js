/* ===== Gallery page: masonry, filters, sorting, load more, viewer (loads after script.js) ===== */
(function () {
    var masonry = document.getElementById('masonry');
    if (!masonry) return;

    var BATCH = 12;                       // how many items show at first, and per "Load more" click

    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>';

    var statusEl = document.getElementById('g-count');
    var clearBtn = document.getElementById('g-clear');
    var moreWrap = document.getElementById('g-more');
    var moreBtn = document.getElementById('g-more-btn');
    var emptyEl = document.getElementById('g-empty');
    var sortBtn = document.getElementById('g-sort');

    var state = { category: 'all', type: 'all', order: 'desc', shown: BATCH };

    /* ---------- read the items ---------- */
    function parseDate(s) {
        if (!s) return null;
        var m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(s.trim());
        if (!m) return null;
        return Date.UTC(+m[1], m[2] ? +m[2] - 1 : 0, m[3] ? +m[3] : 1);
    }
    function formatDate(s) {
        var m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec((s || '').trim());
        if (!m) return '';
        if (m[3]) return MONTHS[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1];
        if (m[2]) return MONTHS[+m[2] - 1] + ' ' + m[1];
        return m[1];
    }

    var all = Array.prototype.slice.call(masonry.querySelectorAll('.g-item'));
    var relayoutTimer;
    function relayoutSoon() {
        clearTimeout(relayoutTimer);
        relayoutTimer = setTimeout(function () { render(true); }, 150);
    }

    all.forEach(function (el, i) {
        var img = el.querySelector('img');
        var cap = el.querySelector('figcaption');
        if (!cap) { cap = document.createElement('figcaption'); el.appendChild(cap); }
        var strong = cap.querySelector('strong');
        if (!strong) {
            strong = document.createElement('strong');
            strong.textContent = img ? img.alt : '';
            cap.insertBefore(strong, cap.firstChild);
        }

        el._i = i;
        el._img = img;
        el._title = strong.textContent.trim();
        el._type = el.getAttribute('data-type') === 'video' ? 'video' : 'photo';
        el._cats = (el.getAttribute('data-category') || '').toLowerCase().split(/\s+/).filter(Boolean);

        var dateAttr = el.getAttribute('data-date');
        el._date = parseDate(dateAttr);
        el._dateText = formatDate(dateAttr);
        if (el._dateText) {
            var d = document.createElement('span');
            d.textContent = el._dateText;
            cap.appendChild(d);
        }

        /* height/width ratio: from the width and height written in the HTML, so nothing jumps while loading */
        var w = img ? parseInt(img.getAttribute('width'), 10) : 0;
        var h = img ? parseInt(img.getAttribute('height'), 10) : 0;
        el._ratio = (w && h) ? h / w : 0.75;
        if (img && !(w && h)) {
            var measure = function () {
                if (img.naturalWidth) { el._ratio = img.naturalHeight / img.naturalWidth; relayoutSoon(); }
            };
            if (img.complete) measure(); else img.addEventListener('load', measure);
        }

        if (el._type === 'video') {
            var play = document.createElement('span');
            play.className = 'g-play';
            play.innerHTML = PLAY_SVG;
            el.appendChild(play);
            var dur = el.getAttribute('data-duration');
            if (dur) {
                var db = document.createElement('span');
                db.className = 'g-dur';
                db.textContent = dur;
                el.appendChild(db);
            }
        }

        el.tabIndex = 0;
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', (el._type === 'video' ? 'Play video: ' : 'View photo: ') + el._title);
        el.addEventListener('click', function () { openAt(el); });
        el.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAt(el); }
        });
    });

    /* ---------- filter + sort ---------- */
    function filtered() {
        var list = all.filter(function (el) {
            return (state.category === 'all' || el._cats.indexOf(state.category) > -1) &&
                   (state.type === 'all' || el._type === state.type);
        });
        var dir = state.order === 'asc' ? 1 : -1;
        list.sort(function (a, b) {
            if (a._date === null && b._date === null) return a._i - b._i;
            if (a._date === null) return 1;                  // no date = last
            if (b._date === null) return -1;
            if (a._date !== b._date) return (a._date - b._date) * dir;
            return a._i - b._i;                               // same date = order written in the HTML
        });
        return list;
    }

    /* ---------- masonry ---------- */
    var cols = [], colH = [], placedEls = [], list = [];
    function colCountNow() { return matchMedia('(min-width: 901px)').matches ? 3 : 2; }

    function buildColumns(n) {
        masonry.innerHTML = '';
        cols = []; colH = [];
        for (var i = 0; i < n; i++) {
            var c = document.createElement('div');
            c.className = 'm-col';
            masonry.appendChild(c);
            cols.push(c); colH.push(0);
        }
        placedEls = [];
    }

    function render(reset) {
        list = filtered();
        var visible = list.slice(0, state.shown);
        var n = colCountNow();

        var canAppend = !reset && n === cols.length && placedEls.length <= visible.length &&
            placedEls.every(function (el, i) { return el === visible[i]; });
        if (!canAppend) buildColumns(n);

        var gap = parseFloat(getComputedStyle(masonry).columnGap) || 16;
        var colW = Math.max(1, (masonry.clientWidth - gap * (n - 1)) / n);
        var extra = gap / colW;

        for (var i = placedEls.length; i < visible.length; i++) {
            var el = visible[i], k = 0;
            for (var j = 1; j < colH.length; j++) if (colH[j] < colH[k] - 0.0001) k = j;   // shortest column
            cols[k].appendChild(el);
            colH[k] += el._ratio + extra;
            placedEls.push(el);
        }
        updateUI();
    }

    function updateUI() {
        var total = list.length;
        var shownN = Math.min(state.shown, total);
        var left = total - shownN;

        statusEl.textContent = total ? 'Showing ' + shownN + ' of ' + total : 'No matches';
        emptyEl.hidden = total > 0;
        moreWrap.hidden = left <= 0;
        moreBtn.firstElementChild.textContent = 'Load more (' + left + ' left)';
        clearBtn.hidden = state.category === 'all' && state.type === 'all';
    }

    /* ---------- buttons ---------- */
    function syncButtons() {
        document.querySelectorAll('.filters[data-group]').forEach(function (group) {
            var key = group.getAttribute('data-group');
            group.querySelectorAll('.filter').forEach(function (b) {
                var on = b.getAttribute('data-filter') === state[key];
                b.classList.toggle('active', on);
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
        });
    }
    function setFilter(key, value) {
        state[key] = value;
        state.shown = BATCH;
        syncButtons();
        render(true);
    }

    document.querySelectorAll('.filters[data-group]').forEach(function (group) {
        var key = group.getAttribute('data-group');
        group.addEventListener('click', function (e) {
            var b = e.target.closest('.filter');
            if (b) setFilter(key, b.getAttribute('data-filter'));
        });
    });

    clearBtn.addEventListener('click', function () {
        state.category = 'all'; state.type = 'all'; state.shown = BATCH;
        syncButtons(); render(true);
    });

    moreBtn.addEventListener('click', function () {
        state.shown += BATCH;
        render(false);
    });

    var sortLabel = sortBtn.querySelector('.sort-label');
    sortBtn.addEventListener('click', function () {
        state.order = state.order === 'desc' ? 'asc' : 'desc';
        var newest = state.order === 'desc';
        sortBtn.setAttribute('data-order', state.order);
        sortLabel.textContent = newest ? 'Newest first' : 'Oldest first';
        sortBtn.setAttribute('aria-label', 'Sorted ' + (newest ? 'newest' : 'oldest') + ' first. Activate to show ' + (newest ? 'oldest' : 'newest') + ' first');
        state.shown = BATCH;
        render(true);
    });

    /* category row: fade the edges only where there is more to scroll (phones) */
    var fw = document.querySelector('.filters-wrap');
    function fadeUpdate() {
        if (!fw) return;
        var max = fw.scrollWidth - fw.clientWidth;
        fw.classList.toggle('fade-left', fw.scrollLeft > 4);
        fw.classList.toggle('fade-right', fw.scrollLeft < max - 4);
    }
    if (fw) fw.addEventListener('scroll', fadeUpdate, { passive: true });

    var resizeTimer;
    addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () { render(false); fadeUpdate(); }, 150);
    });
    addEventListener('load', fadeUpdate);

    /* ---------- viewer (lightbox) ---------- */
    var lb = document.getElementById('lightbox');
    var stage = lb.querySelector('.lb-stage');
    var lbTitle = lb.querySelector('.lb-title');
    var lbDesc = lb.querySelector('.lb-desc');
    var lbDate = lb.querySelector('.lb-date');
    var lbCount = lb.querySelector('.lb-count');
    var closeBtn = lb.querySelector('.lb-close');
    var prevBtn = lb.querySelector('.lb-prev');
    var nextBtn = lb.querySelector('.lb-next');
    var lbList = [], current = -1, lastFocus = null, closeTimer;

    function show(i) {
        current = (i + lbList.length) % lbList.length;
        var el = lbList[current];
        stage.innerHTML = '';                                  // also stops any video that was playing

        var media = document.createElement('div');
        media.className = 'lb-media';
        media.style.setProperty('--ar', (1 / el._ratio).toFixed(4));

        var thumb = el._img ? el._img.getAttribute('src') : '';
        var yt = el.getAttribute('data-youtube');
        var mp4 = el.getAttribute('data-video');

        if (el._type === 'video' && yt) {
            var f = document.createElement('iframe');
            f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(yt) + '?autoplay=1&rel=0&playsinline=1';
            f.title = el._title;
            f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
            f.setAttribute('allowfullscreen', '');
            media.appendChild(f);
        } else if (el._type === 'video' && mp4) {
            var v = document.createElement('video');
            v.src = mp4;
            v.poster = thumb;
            v.controls = true;
            v.autoplay = true;
            v.playsInline = true;
            media.appendChild(v);
        } else {
            var im = new Image();
            im.alt = el._title;
            im.src = el.getAttribute('data-full') || thumb;
            media.appendChild(im);
        }
        stage.appendChild(media);

        lbTitle.textContent = el._title;
        lbDesc.textContent = el.getAttribute('data-desc') || '';
        lbDate.textContent = el._dateText;
        lbCount.textContent = (current + 1) + ' / ' + lbList.length;
        prevBtn.hidden = nextBtn.hidden = lbList.length < 2;

        /* load the neighbours' big photos ahead of time */
        [current - 1, current + 1].forEach(function (n) {
            var nb = lbList[(n + lbList.length) % lbList.length];
            if (nb && nb._type === 'photo' && nb !== el) {
                new Image().src = nb.getAttribute('data-full') || (nb._img ? nb._img.getAttribute('src') : '');
            }
        });
    }

    function openAt(el) {
        clearTimeout(closeTimer);
        lbList = filtered();
        var idx = lbList.indexOf(el);
        if (idx < 0) return;
        lastFocus = el;
        lb.hidden = false;
        void lb.offsetWidth;                                   // lets the fade-in start
        lb.classList.add('open');
        document.body.classList.add('lb-open');
        show(idx);
        closeBtn.focus();
    }

    function closeLb() {
        if (lb.hidden) return;
        lb.classList.remove('open');
        stage.innerHTML = '';
        document.body.classList.remove('lb-open');
        closeTimer = setTimeout(function () { lb.hidden = true; }, 260);
        if (lastFocus) lastFocus.focus();
    }

    closeBtn.addEventListener('click', closeLb);
    prevBtn.addEventListener('click', function () { show(current - 1); });
    nextBtn.addEventListener('click', function () { show(current + 1); });

    lb.addEventListener('click', function (e) {
        if (!e.target.closest('.lb-media, .lb-caption, button')) closeLb();   // click outside = close
    });

    document.addEventListener('keydown', function (e) {
        if (lb.hidden) return;
        if (e.key === 'Escape') closeLb();
        else if (e.key === 'ArrowLeft') show(current - 1);
        else if (e.key === 'ArrowRight') show(current + 1);
        else if (e.key === 'Tab') {                            // keep the focus inside the viewer
            var f = Array.prototype.filter.call(lb.querySelectorAll('button, video[controls], iframe'), function (n) { return !n.hidden; });
            if (!f.length) return;
            var first = f[0], last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    });

    /* swipe on phones */
    var sx = 0, sy = 0;
    lb.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    }, { passive: true });
    lb.addEventListener('touchend', function (e) {
        if (!e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) show(current + (dx < 0 ? 1 : -1));
    }, { passive: true });

    /* ---------- go ---------- */
    masonry.classList.add('is-js');
    syncButtons();
    render(true);
    fadeUpdate();
})();
