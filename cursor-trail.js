(function () {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var tc = document.getElementById('trail');
    if (!tc) return;                          // pages without the trail canvas just skip this file
    var tx = tc.getContext('2d');

    /* cursor trail: change these options to tune the effect */
    var trailOptions = {
        pointsCount: 70,            // trail points that follow the cursor
        headSize: 70,               // radius of the main dot at the cursor (px)
        lineWidth: 5,               // width factor (higher = thicker)
        springStrength: 0.2,        // higher = follows faster
        dampening: 0.5,             // lower = more fluid motion
        color: 'rgba(var(--middle), .05)',   // follows your theme colors in style.css. Use var(--main), var(--middle) or var(--light),
                                             // with or without opacity: 'rgba(var(--main), .3)'. A plain hex like '#8000ff' also works
        blur: 90,                   // px, glowy effect
        mixBlendMode: 'overla',     // 'multiply', 'screen', 'overlay', 'difference'...
        velocityScale: false,       // thicker when moving faster
        trailOpacity: 1,            // 0 to 1
        smoothFactor: 1             // higher = smoother curves, lower = more angular
    };

    var o = trailOptions;
    var n = Math.max(3, Math.round(o.pointsCount)), tp = [], target = { x: 0, y: 0 };
    var tw, th, active = false, running = false, tcol;

    tc.style.filter = o.blur ? 'blur(' + o.blur + 'px)' : '';
    tc.style.mixBlendMode = o.mixBlendMode;
    tc.style.opacity = o.trailOpacity;

    function tsize() {
        var r = Math.min(devicePixelRatio || 1, 2);
        tw = innerWidth; th = innerHeight;
        tc.width = tw * r; tc.height = th * r;
        tx.setTransform(r, 0, 0, r, 0, 0);
    }

    /* turns 'rgba(var(--middle), .05)' or 'var(--main)' into a color the canvas understands */
    function tcolor() {
        var root = getComputedStyle(document.documentElement);
        var c = String(o.color).replace(/var\(\s*(--[\w-]+)\s*\)/g, function (m, name) {
            return root.getPropertyValue(name).trim();
        }).trim();
        if (/^\d+\s*,\s*\d+\s*,\s*\d+$/.test(c)) c = 'rgb(' + c + ')';   // bare "79, 32, 232"
        return c || '#4DB6E6';
    }

    function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

    function tstep() {
        var energy = 0, i, p, t;
        for (i = 0; i < n; i++) {
            p = tp[i]; t = i ? tp[i - 1] : target;
            p.vx = (p.vx + (t.x - p.x) * o.springStrength) * o.dampening;
            p.vy = (p.vy + (t.y - p.y) * o.springStrength) * o.dampening;
            p.x += p.vx; p.y += p.vy;
            energy += Math.abs(p.vx) + Math.abs(p.vy);
        }
        tx.clearRect(0, 0, tw, th);
        var idle = energy < 0.05 && Math.abs(target.x - tp[0].x) + Math.abs(target.y - tp[0].y) < 0.5;

        var pts = tp, passes = Math.max(0, Math.round(o.smoothFactor) - 1), k;
        for (k = 0; k < passes; k++) {
            pts = pts.map(function (q, j) {
                return (j === 0 || j === n - 1) ? q :
                    { x: (pts[j - 1].x + q.x * 2 + pts[j + 1].x) / 4, y: (pts[j - 1].y + q.y * 2 + pts[j + 1].y) / 4 };
            });
        }
        var tn = Math.min(Math.max(o.smoothFactor, 0), 1);
        var vf = o.velocityScale ? 1 + Math.min(Math.hypot(tp[0].vx, tp[0].vy) / 12, 3) : 1;

        tx.fillStyle = tcol; tx.beginPath();
        tx.arc(tp[0].x, tp[0].y, o.headSize * vf, 0, 6.283); tx.fill();
        tx.strokeStyle = tcol; tx.lineCap = 'round';

        for (i = 1; i < n - 1; i++) {
            var A = mid(pts[i - 1], pts[i]), B = mid(pts[i], pts[i + 1]), M = mid(A, B);
            tx.lineWidth = Math.max(0.5, o.lineWidth * 30 * (1 - i / (n - 1)) * vf);
            tx.beginPath(); tx.moveTo(A.x, A.y);
            tx.quadraticCurveTo(M.x + (pts[i].x - M.x) * tn, M.y + (pts[i].y - M.y) * tn, B.x, B.y);
            tx.stroke();
        }
        if (idle) running = false; else requestAnimationFrame(tstep);
    }

    addEventListener('pointermove', function (e) {
        target.x = e.clientX; target.y = e.clientY;
        if (!active) {
            tp = [];
            for (var i = 0; i < n; i++) tp.push({ x: target.x, y: target.y, vx: 0, vy: 0 });
            active = true;
        }
        if (!running) { running = true; tcol = tcolor(); requestAnimationFrame(tstep); }
    });
    addEventListener('resize', tsize);
    tsize();
})();