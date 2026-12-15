/* ===== Projects page: filters + full-screen project view (loads after script.js) ===== */
(function () {
    var buttons = document.querySelectorAll('.filter');
    var cards = Array.prototype.slice.call(document.querySelectorAll('.project-card'));
    var empty = document.querySelector('.no-results');
    if (!buttons.length || !cards.length) return;

    var valid = Array.prototype.map.call(buttons, function (b) { return b.getAttribute('data-filter'); });
    var currentFilter = 'all';

    /* ---------- filters ---------- */
    function apply(filter) {
        if (valid.indexOf(filter) < 0) filter = 'all';
        currentFilter = filter;
        var shownN = 0;

        cards.forEach(function (card) {
            var cats = (card.getAttribute('data-category') || '').split(/\s+/);
            var show = filter === 'all' || cats.indexOf(filter) > -1;
            card.hidden = !show;                 // hidden cards fade in again when they come back
            if (show) shownN++;
        });

        buttons.forEach(function (b) {
            var on = b.getAttribute('data-filter') === filter;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });

        if (empty) empty.hidden = shownN > 0;
    }
    function shown() { return cards.filter(function (c) { return !c.hidden; }); }
    function filterUrl() { return currentFilter === 'all' ? location.pathname + location.search : '#' + currentFilter; }

    buttons.forEach(function (b) {
        b.addEventListener('click', function () {
            apply(b.getAttribute('data-filter'));
            if (history.replaceState) history.replaceState(null, '', filterUrl());
        });
    });

    /* ---------- every project gets a link name from its title: projects.html#dead-signal ---------- */
    function slugify(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project'; }
    var slugs = {};
    cards.forEach(function (card, i) {
        var h = card.querySelector('h3');
        card._title = h ? h.textContent.trim() : 'Project';
        var s = card.getAttribute('data-slug') || slugify(card._title);
        if (slugs[s] || valid.indexOf(s) > -1) s = s + '-' + (i + 1);
        slugs[s] = card;
        card._slug = s;
    });

    var pv = document.getElementById('pv');
    var pvv = document.getElementById('pvv');

    /* the page still works as before if the project view markup is missing */
    if (!pv || !pvv) {
        apply(location.hash.slice(1) || 'all');
        return;
    }

    /* ---------- project view ---------- */
    var ICON_PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>';
    var ICON_PLAY_SM = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>';
    var ICON_EXPAND = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" x2="14" y1="3" y2="10"></line><line x1="3" x2="10" y1="21" y2="14"></line></svg>';

    function q(sel, root) { return (root || pv).querySelector(sel); }
    var el = {
        crumbN: q('.pv-crumb-n'), crumbT: q('.pv-crumb-t'),
        prev: q('.pv-prev'), next: q('.pv-next'), close: q('.pv-close'),
        body: q('.pv-body'), title: q('.pv-title'), num: q('.pv-num'), desc: q('.pv-desc'),
        table: q('.pv-table'), actions: q('.pv-actions'),
        stage: q('.pv-stage'), fig: q('.pv-fig'), ctitle: q('.pv-ctitle'), ccap: q('.pv-ccap'),
        controls: q('.pv-controls'), bars: q('.pv-bars'), count: q('.pv-count'),
        sprev: q('.pv-sprev'), snext: q('.pv-snext'), expand: q('.pv-expand'), frame: q('.pv-frame')
    };
    var vv = {
        count: q('.pvv-count', pvv), close: q('.pvv-close', pvv), prev: q('.pvv-prev', pvv), next: q('.pvv-next', pvv),
        media: q('.pvv-media', pvv), title: q('.pvv-title', pvv), cap: q('.pvv-cap', pvv)
    };

    var pvCard = null, pvIndex = 0, pvTotal = 0, slides = [], segs = [], cur = 0, vi = 0;
    var pvPushed = false, lastFocus = null, closeTimer = null, vClose = null;

    function pad(n) { return n < 10 ? '0' + n : '' + n; }
    function isVideo(s) { return !!(s.yt || s.mp4); }

    function getSlides(card) {
        var out = [];
        card.querySelectorAll('.project-detail .pd-slides li').forEach(function (li) {
            out.push({
                src: li.getAttribute('data-src') || '', poster: li.getAttribute('data-poster') || '',
                title: li.getAttribute('data-title') || '', caption: li.getAttribute('data-caption') || '',
                yt: li.getAttribute('data-youtube') || '', mp4: li.getAttribute('data-video') || '',
                dur: li.getAttribute('data-duration') || ''
            });
        });
        if (!out.length) {                                   // no slides written: use the card image
            var im = card.querySelector('.project-media img');
            out.push({ src: im ? im.getAttribute('src') : '', poster: '', title: card._title, caption: '', yt: '', mp4: '', dur: '' });
        }
        return out;
    }

    function embed(s, host) {
        host.innerHTML = '';
        if (s.yt) {
            var f = document.createElement('iframe');
            f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(s.yt) + '?autoplay=1&rel=0&playsinline=1';
            f.title = s.title || 'Video';
            f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
            f.setAttribute('allowfullscreen', '');
            host.appendChild(f);
        } else {
            var v = document.createElement('video');
            v.src = s.mp4;
            v.poster = s.poster || s.src;
            v.controls = true;
            v.autoplay = true;
            v.playsInline = true;
            host.appendChild(v);
        }
    }

    /* ----- left side: details table ----- */
    function addRow(label, node) {
        var r = document.createElement('div'); r.className = 'pv-row';
        var dt = document.createElement('span'); dt.className = 'pv-dt'; dt.textContent = label;
        var dd = document.createElement('div'); dd.className = 'pv-dd'; dd.appendChild(node);
        r.appendChild(dt); r.appendChild(dd);
        el.table.appendChild(r);
    }
    function txt(t) { return document.createTextNode(t); }

    function renderTable(card) {
        el.table.innerHTML = '';
        var d = card.querySelector('.project-detail');
        var typeParts = (card.querySelector('.project-type') ? card.querySelector('.project-type').textContent : '').split('·');
        var field = (d && d.getAttribute('data-field')) || typeParts[0].trim();
        var year = (d && d.getAttribute('data-year')) || (typeParts[1] || '').trim();
        var platforms = d && d.getAttribute('data-platforms');
        var recog = d && d.getAttribute('data-recognition');

        if (field) addRow('Type', txt(field));
        if (year) addRow('Year', txt(year));
        var badge = card.querySelector('.project-meta .availability');
        if (badge) addRow('Status', badge.cloneNode(true));
        if (platforms) addRow('Platforms', txt(platforms));
        var tech = card.querySelector('.tech');
        if (tech) addRow('Built with', tech.cloneNode(true));
        if (recog) {
            var pill = document.createElement('span'); pill.className = 'pv-pill'; pill.textContent = recog;
            addRow('Recognition', pill);
        }
    }

    /* ----- left side: buttons (the card's own buttons, plus the video button) ----- */
    function renderActions(card) {
        el.actions.innerHTML = '';
        var vidIdx = -1;
        slides.forEach(function (s, k) { if (vidIdx < 0 && isVideo(s)) vidIdx = k; });
        if (vidIdx > -1) {
            var w = document.createElement('button');
            w.type = 'button'; w.className = 'btn btn-primary pv-watch';
            w.innerHTML = ICON_PLAY_SM + ' <span>Watch the product video</span>';
            if (slides[vidIdx].dur) {
                var d = document.createElement('span'); d.className = 'pv-dur'; d.textContent = slides[vidIdx].dur;
                w.appendChild(d);
            }
            w.addEventListener('click', function () {
                showSlide(vidIdx);
                el.stage.classList.add('playing');
                embed(slides[vidIdx], el.stage);
                if (el.stage.scrollIntoView) el.stage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            });
            el.actions.appendChild(w);
        }
        card.querySelectorAll('.project-actions a').forEach(function (a) {
            el.actions.appendChild(a.cloneNode(true));
        });
    }

    /* ----- right side: slideshow ----- */
    function showSlide(i) {
        cur = (i + slides.length) % slides.length;
        var s = slides[cur], vid = isVideo(s);
        el.stage.innerHTML = '';                              // also stops a video that was playing
        el.stage.className = 'pv-stage' + (vid ? ' is-video' : '');
        el.stage.setAttribute('aria-label', (vid ? 'Play video: ' : 'View full screen: ') + s.title);

        var img = new Image();
        img.alt = s.title;
        img.src = vid ? (s.poster || s.src) : s.src;
        el.stage.appendChild(img);

        var tag = document.createElement('span');
        if (vid) { tag.className = 'pv-play'; tag.innerHTML = ICON_PLAY; }
        else { tag.className = 'pv-view'; tag.innerHTML = ICON_EXPAND + ' <span>View</span>'; }
        el.stage.appendChild(tag);

        el.fig.textContent = 'Fig. ' + (pvIndex + 1) + '.' + (cur + 1) + ' of ' + slides.length;
        el.ctitle.textContent = s.title;
        el.ccap.textContent = s.caption;
        el.count.textContent = (cur + 1) + ' / ' + slides.length;
        segs.forEach(function (seg, k) {
            seg.classList.toggle('active', k === cur);
            seg.classList.toggle('done', k < cur);
            seg.setAttribute('aria-current', k === cur ? 'true' : 'false');
        });
    }

    function onStage() {
        var s = slides[cur];
        if (isVideo(s)) {
            if (!el.stage.classList.contains('playing')) {
                el.stage.classList.add('playing');
                embed(s, el.stage);
            }
        } else {
            openViewer(cur);
        }
    }
    el.stage.addEventListener('click', onStage);
    el.stage.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onStage(); }
    });

    function renderProject(card) {
        var list = shown();
        pvCard = card;
        pvIndex = Math.max(0, list.indexOf(card));
        pvTotal = list.length;

        el.crumbN.textContent = pad(pvIndex + 1);
        el.crumbT.textContent = pad(pvTotal);
        el.title.textContent = card._title;
        el.num.textContent = pad(pvIndex + 1) + '/' + pad(pvTotal);
        var p = card.querySelector('.project-body p');
        el.desc.textContent = p ? p.textContent.trim() : '';

        slides = getSlides(card);
        renderTable(card);
        renderActions(card);

        el.bars.innerHTML = '';
        segs = [];
        slides.forEach(function (s, k) {
            var b = document.createElement('button');
            b.type = 'button'; b.className = 'pv-seg';
            b.setAttribute('aria-label', 'Go to screenshot ' + (k + 1));
            b.addEventListener('click', function () { showSlide(k); });
            el.bars.appendChild(b);
            segs.push(b);
        });
        el.controls.classList.toggle('single', slides.length < 2);
        el.frame.classList.toggle('single', slides.length < 2);

        showSlide(0);
        el.prev.disabled = pvIndex <= 0;
        el.next.disabled = pvIndex >= list.length - 1;
        el.body.scrollTop = 0;
    }

    /* ----- opening and closing (with its own link) ----- */
    function openProject(card, how) {                          // how: 'push', 'replace' or 'none'
        if (shown().indexOf(card) < 0) apply('all');
        clearTimeout(closeTimer);
        var fresh = pv.hidden || !pv.classList.contains('open');
        renderProject(card);
        if (fresh) {
            lastFocus = document.activeElement;
            pv.hidden = false;
            void pv.offsetWidth;                               // lets the fade-in start
            pv.classList.add('open');
            document.body.classList.add('pv-open');
            el.close.focus();
        }
        if (how === 'push') { history.pushState({ pv: card._slug }, '', '#' + card._slug); pvPushed = true; }
        else if (how === 'replace') { history.replaceState(history.state, '', '#' + card._slug); }
    }

    function closeUI() {
        if (pv.hidden) return;
        closeViewerUI(true);
        pv.classList.remove('open');
        el.stage.innerHTML = '';
        document.body.classList.remove('pv-open');
        clearTimeout(closeTimer);
        closeTimer = setTimeout(function () { pv.hidden = true; }, 320);
        if (lastFocus && lastFocus.focus) lastFocus.focus();
        pvCard = null;
    }

    function requestClose() {
        if (pvPushed) { pvPushed = false; history.back(); }    // the popstate handler below closes the view
        else { closeUI(); history.replaceState(null, '', filterUrl()); }
    }

    el.close.addEventListener('click', requestClose);
    el.prev.addEventListener('click', function () { var l = shown(); if (pvIndex > 0) openProject(l[pvIndex - 1], 'replace'); });
    el.next.addEventListener('click', function () { var l = shown(); if (pvIndex < l.length - 1) openProject(l[pvIndex + 1], 'replace'); });
    el.sprev.addEventListener('click', function () { showSlide(cur - 1); });
    el.snext.addEventListener('click', function () { showSlide(cur + 1); });
    el.expand.addEventListener('click', function () { openViewer(cur); });

    /* the whole card opens the view; its own links and buttons keep doing their own thing */
    cards.forEach(function (card) {
        card.addEventListener('click', function (e) {
            var hit = e.target.closest('a, button');
            if (hit && !hit.classList.contains('view-btn')) return;
            openProject(card, 'push');
        });
    });

    /* ---------- image viewer (second full screen) ---------- */
    function renderViewer() {
        var s = slides[vi];
        vv.media.innerHTML = '';
        vv.media.className = 'pvv-media';
        if (isVideo(s)) {
            vv.media.classList.add('is-embed');
            embed(s, vv.media);
        } else {
            var im = new Image();
            im.alt = s.title;
            im.src = s.src;
            vv.media.appendChild(im);
        }
        vv.count.textContent = (vi + 1) + ' / ' + slides.length;
        vv.title.textContent = s.title;
        vv.cap.textContent = s.caption;
        vv.prev.hidden = vv.next.hidden = slides.length < 2;
    }
    function openViewer(i) {
        clearTimeout(vClose);
        vi = (i + slides.length) % slides.length;
        pvv.hidden = false;
        void pvv.offsetWidth;
        pvv.classList.add('open');
        renderViewer();
        vv.close.focus();
    }
    function closeViewerUI(quiet) {
        if (pvv.hidden) return;
        pvv.classList.remove('open');
        vv.media.innerHTML = '';
        clearTimeout(vClose);
        vClose = setTimeout(function () { pvv.hidden = true; }, 260);
        if (!quiet && el.stage.focus) el.stage.focus();
    }
    vv.close.addEventListener('click', function () { closeViewerUI(); });
    vv.prev.addEventListener('click', function () { vi = (vi - 1 + slides.length) % slides.length; renderViewer(); });
    vv.next.addEventListener('click', function () { vi = (vi + 1) % slides.length; renderViewer(); });
    pvv.addEventListener('click', function (e) { if (e.target === pvv) closeViewerUI(); });   // click outside the card

    /* ---------- keyboard ---------- */
    function trap(e, root) {
        if (e.key !== 'Tab') return;
        var f = Array.prototype.filter.call(root.querySelectorAll('button, a[href], video[controls], iframe'), function (n) {
            return !n.disabled && !n.hidden && n.offsetParent !== null;
        });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', function (e) {
        if (!pvv.hidden && pvv.classList.contains('open')) {
            if (e.key === 'Escape') closeViewerUI();
            else if (e.key === 'ArrowLeft') vv.prev.click();
            else if (e.key === 'ArrowRight') vv.next.click();
            else trap(e, pvv);
            return;
        }
        if (!pv.hidden && pv.classList.contains('open')) {
            if (e.key === 'Escape') requestClose();
            else if (e.key === 'ArrowLeft' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) showSlide(cur - 1);
            else if (e.key === 'ArrowRight' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) showSlide(cur + 1);
            else trap(e, pv);
        }
    });

    /* ---------- swipe on phones ---------- */
    function swipe(node, onLeft, onRight) {
        var sx = 0, sy = 0;
        node.addEventListener('touchstart', function (e) {
            if (e.touches.length !== 1) return;
            sx = e.touches[0].clientX; sy = e.touches[0].clientY;
        }, { passive: true });
        node.addEventListener('touchend', function (e) {
            if (!e.changedTouches.length) return;
            var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) { if (dx < 0) onLeft(); else onRight(); }
        }, { passive: true });
    }
    swipe(el.frame, function () { showSlide(cur + 1); }, function () { showSlide(cur - 1); });
    swipe(pvv, function () { vv.next.click(); }, function () { vv.prev.click(); });

    /* ---------- links: projects.html#dead-signal opens that project; #web opens the filter ---------- */
    function fromHash() {
        var h = location.hash.slice(1);
        var card = slugs[h];
        if (card) { openProject(card, 'none'); return; }
        if (!pv.hidden) closeUI();
        apply(valid.indexOf(h) > -1 ? h : 'all');
    }
    window.addEventListener('popstate', function () { pvPushed = false; fromHash(); });
    fromHash();
})();


