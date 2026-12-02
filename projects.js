/* ===== Projects page: filter buttons (loads after script.js) ===== */
(function () {
    var buttons = document.querySelectorAll('.filter');
    var cards = document.querySelectorAll('.project-card');
    var empty = document.querySelector('.no-results');
    if (!buttons.length || !cards.length) return;

    var valid = Array.prototype.map.call(buttons, function (b) { return b.getAttribute('data-filter'); });

    function apply(filter) {
        if (valid.indexOf(filter) < 0) filter = 'all';
        var shown = 0;

        cards.forEach(function (card) {
            var cats = (card.getAttribute('data-category') || '').split(/\s+/);
            var show = filter === 'all' || cats.indexOf(filter) > -1;
            card.hidden = !show;                 // hidden cards fade in again when they come back
            if (show) shown++;
        });

        buttons.forEach(function (b) {
            var on = b.getAttribute('data-filter') === filter;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });

        if (empty) empty.hidden = shown > 0;
    }

    buttons.forEach(function (b) {
        b.addEventListener('click', function () {
            var f = b.getAttribute('data-filter');
            apply(f);
            if (history.replaceState) history.replaceState(null, '', f === 'all' ? location.pathname : '#' + f);
        });
    });

    apply(location.hash.slice(1) || 'all');       // projects.html#desktop opens already filtered
})();