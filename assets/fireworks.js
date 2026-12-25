/* =========================================================================
   imarket2web - fireworks over the service heroes
   =========================================================================

   Any element with [data-fireworks] gets a canvas behind its text. Rockets
   climb and burst into one of four shells: a round peony, a golden willow
   that droops, a ring, and a two-colour chrysanthemum.

   Each spark's path is worked out from its age, so nothing is stored between
   frames and no trail is ever left behind on the transparent canvas.

   - Starts after the page has loaded, so it never competes with the text.
   - Rests off-screen, in a hidden tab, and 40 seconds after the visitor last
     did anything. The next scroll, tap, key or pointer move starts it again.
   - At most one burst every 0.8 seconds and no full-screen flashes, which
     stays well under the three-flashes-a-second safety limit.
   - Reduced motion: one still picture, no movement.
   ========================================================================= */

(function () {
  'use strict';

  var REST = 40000;          // ms without input before the show pauses
  var DRAG = 1.9, FALL = 46; // how fast sparks slow down, and how they drop
  var COLOURS = [[255, 206, 110], [120, 178, 255], [255, 120, 110], [255, 255, 255], [140, 232, 196], [214, 160, 255]];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.random() * a.length | 0]; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; }

  function build(host) {
    var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.className = 'fireworks';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);

    var W = 0, H = 0, small = false, shells = [], now = 0, next = 0, raf = 0, last = 0;
    var seen = true, active = performance.now(), side = 0;

    function resize() {
      var r = host.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height; small = W < 760;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // On a wide screen the show stays right of the text; on a phone, above it
    function launch(x, y) {
      var kind = pick(['peony', 'peony', 'willow', 'ring', 'double']);
      var size = Math.min(W * (small ? 0.42 : 0.24), H * (small ? 0.3 : 0.52)) * rnd(0.72, 1.05);
      if (x === undefined) {
        side = (side + rnd(0.3, 0.6)) % 1;
        x = W * (small ? 0.12 + side * 0.8 : 0.62 + side * 0.34);
        y = H * (small ? rnd(0.06, 0.34) : rnd(0.16, 0.5));
      }
      var a = kind === 'willow' ? COLOURS[0] : pick(COLOURS), b = kind === 'double' ? pick(COLOURS) : a;
      var n = kind === 'ring' ? (small ? 44 : 70) : small ? 110 : 230, tilt = rnd(0.3, 0.9), sparks = [];
      for (var i = 0; i < n; i++) {
        var turn = i / n * Math.PI * 2, vx, vy;
        if (kind === 'ring') { vx = Math.cos(turn); vy = Math.sin(turn) * tilt; }
        else {
          // even over a ball, seen from the side
          var z = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - z * z), g = i * 2.39996;
          vx = Math.cos(g) * r; vy = z;
          if (kind === 'double' && i % 3 === 0) { vx *= 0.5; vy *= 0.5; }
        }
        var v = size * DRAG * rnd(0.8, 1.04);
        sparks.push({ vx: vx * v, vy: vy * v, c: kind === 'double' && i % 3 === 0 ? b : a,
          life: (kind === 'willow' ? 3.2 : 2.3) * rnd(0.65, 1.1), tw: Math.random() * 7 });
      }
      shells.push({ x: x, y: y, x0: x + rnd(-0.06, 0.06) * W, born: now, climb: rnd(0.9, 1.2), size: size,
        c: a, sparks: sparks, fall: kind === 'willow' ? 1.7 : 1, tail: kind === 'willow' ? 0.75 : 0.34, end: kind === 'willow' ? 3.6 : 2.6 });
    }

    function shell(s) {
      var t = now - s.born;
      if (t < s.climb) {
        // the rocket slows as it climbs and trails a few embers
        for (var j = 0; j < 9; j++) {
          var k = Math.max(0, t - j * 0.028) / s.climb, e = 1 - (1 - k) * (1 - k);
          ctx.fillStyle = rgba([255, 214, 150], (1 - j / 9) * 0.8);
          var d = j ? 1.6 - j * 0.12 : 2.4;
          ctx.fillRect(s.x0 + (s.x - s.x0) * e + (j ? Math.sin(j * 9 + t * 40) : 0) - d / 2, H + 8 + (s.y - H - 8) * e, d, d);
        }
        return true;
      }
      t -= s.climb;
      if (t > s.end) return false;
      if (t < 0.5) {
        var glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * 1.1), f = (1 - t / 0.5) * Math.min(1, t / 0.06);
        glow.addColorStop(0, rgba(s.c, 0.2 * f)); glow.addColorStop(1, rgba(s.c, 0));
        ctx.fillStyle = glow; ctx.fillRect(s.x - s.size * 1.1, s.y - s.size * 1.1, s.size * 2.2, s.size * 2.2);
      }
      var t2 = Math.max(0, t - s.tail * Math.min(1, t * 2));
      var a = (1 - Math.exp(-DRAG * t)) / DRAG, b = (1 - Math.exp(-DRAG * t2)) / DRAG;
      var g1 = FALL * s.fall * (t - a), g2 = FALL * s.fall * (t2 - b);
      for (var i = 0; i < s.sparks.length; i++) {
        var p = s.sparks[i], left = 1 - t / p.life;
        if (left <= 0) continue;
        var alpha = Math.min(1, left * 1.7);
        if (left < 0.45) alpha *= 0.55 + 0.45 * Math.sin(t * 26 + p.tw);   // crackle as they die
        var x = s.x + p.vx * a, y = s.y + p.vy * a + g1;
        // white-hot first, then the colour
        ctx.strokeStyle = t < 0.18 ? 'rgba(255,250,235,' + alpha.toFixed(3) + ')' : rgba(p.c, alpha * 0.85);
        // A faint long tail, a bright short one, and a white-hot tip
        var x0 = s.x + p.vx * b, y0 = s.y + p.vy * b + g2, d = 0.7 + left * 0.9;
        ctx.lineWidth = d; ctx.globalAlpha = 0.34;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
        ctx.lineWidth = d * 1.5; ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.moveTo(x + (x0 - x) * 0.3, y + (y0 - y) * 0.3); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,' + (alpha * 0.9).toFixed(3) + ')'; ctx.fillRect(x - d / 2, y - d / 2, d, d);
      }
      return true;
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      shells = shells.filter(shell);
    }

    function frame(ts) {
      raf = 0;
      now += Math.min(0.05, (ts - last) / 1000); last = ts;
      var awake = ts - active < REST;
      if (awake && now > next) { launch(); next = now + rnd(0.85, 1.5); }
      draw();
      if (seen && !document.hidden && (awake || shells.length)) raf = requestAnimationFrame(frame);
    }
    function start() {
      if (raf || !seen || document.hidden) return;
      last = performance.now(); raf = requestAnimationFrame(frame);
    }
    function wake() { active = performance.now(); start(); }

    resize();

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var still = function () {
        resize(); shells = []; now = 0;
        launch(W * (small ? 0.24 : 0.68), H * (small ? 0.16 : 0.34)); launch(W * (small ? 0.78 : 0.88), H * (small ? 0.24 : 0.24));
        shells.forEach(function (s) { s.born = -s.climb - 0.7; });
        draw(); canvas.classList.add('is-on');
      };
      still(); window.addEventListener('resize', still);
      return;
    }

    canvas.classList.add('is-on');
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen) start(); }).observe(host);
    }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    else window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', wake);
    ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(function (e) {
      window.addEventListener(e, wake, { passive: true });
    });
    // A click on the empty sky sends one up there
    host.addEventListener('click', function (e) {
      if (e.target.closest('a,button,input,h1,p') || shells.length > 7) return;
      var r = host.getBoundingClientRect(); launch(e.clientX - r.left, e.clientY - r.top); wake();
    });
    wake();
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-fireworks]'), function (h) {
      try { build(h); } catch (e) { /* the hero is unchanged */ }
    });
  }
  function later() { 'requestIdleCallback' in window ? requestIdleCallback(init, { timeout: 1200 }) : setTimeout(init, 200); }
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
}());
