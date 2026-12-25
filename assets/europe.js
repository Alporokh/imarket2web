/* =========================================================================
   imarket2web - Santa crossing Europe, behind the insights hero
   =========================================================================

   images/europe/map.svg is the map: EU members in blue, the countries on
   their way in gold. images/europe/santa.svg is the sleigh. This file flies
   the sleigh from capital to capital, lights each one as it passes, and
   lets a little snow fall.

   When a country joins the EU, move its <path> from the gold group to the
   blue one in map.svg and correct the counts in the four pages' .europe-key.

   Rests off-screen, in a hidden tab, and 60 seconds after the visitor last
   did anything. Reduced motion: the map with Santa standing over it.
   ========================================================================= */

(function () {
  'use strict';

  var hero = document.querySelector('.europe');
  if (!hero || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  var map = hero.querySelector('.europe-map'), santa = hero.querySelector('.europe-santa'), canvas = hero.querySelector('.europe-sky');
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var REST = 60000, FLIGHT = 17, GAP = 1.6;
  // Capitals and routes, in the map's own units (1000 wide)
  var CAPITALS = [464,535,286,465,586,653,459,591,794,790,433,492,408,363,553,266,553,249,250,507,419,436,606,761,506,549,151,378,401,681,554,324,577,374,309,497,437,820,299,431,526,438,13,691,627,607,475,536,435,585,117,679,475,277,529,691,501,634,945,577,660,540,517,666,555,673,533,610,760,685,668,456,549,658];
  var ROUTES = [
    // Lisbon, Madrid, Paris, Berlin, Warsaw, Kyiv, Chisinau, Tbilisi
    [[-330, 760], [13, 680], [130, 640], [250, 500], [410, 425], [526, 425], [668, 440], [760, 520], [945, 560], [1330, 420]],
    // Tbilisi, Ankara, Athens, Sofia, Rome, Vienna, Brussels, Dublin
    [[1330, 640], [945, 590], [760, 670], [610, 730], [560, 650], [410, 670], [455, 540], [300, 460], [151, 370], [-330, 250]],
    // Dublin, Copenhagen, Stockholm, Helsinki, Riga, Kyiv
    [[-330, 420], [151, 385], [320, 390], [408, 350], [480, 270], [560, 240], [580, 330], [668, 440], [860, 380], [1330, 260]]
  ];

  var W = 0, H = 0, box = { x: 0, y: 0, k: 1 }, sw = 0, sh = 0, flakes = [], dust = [];
  var lit = [];
  for (var c = 0; c < CAPITALS.length / 2; c++) lit.push(0);
  var now = 0, last = 0, raf = 0, seen = true, active = performance.now(), flight = 0, began = 0.6;

  function resize() {
    var r = hero.getBoundingClientRect(), m = map.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    box = { x: m.left - r.left, y: m.top - r.top, k: m.width / 1000 };
    sw = santa.offsetWidth; sh = santa.offsetHeight || sw * 150 / 520;
    flakes = [];
    for (var i = 0; i < (W < 760 ? 50 : 110); i++) flakes.push([Math.random(), Math.random(), 0.4 + Math.random()]);
  }
  // A smooth line through the route's points
  function along(p, u) {
    var n = p.length - 1, f = Math.min(u * n, n - 1e-6), i = f | 0, t = f - i;
    var a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)];
    return [0, 1].map(function (q) {
      return 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
    });
  }

  function draw(dt) {
    ctx.clearRect(0, 0, W, H);
    var i, k = box.k, u = (now - began) / FLIGHT;
    if (u > 1) { flight = (flight + 1) % ROUTES.length; began = now + GAP; u = -1; }
    var pos = null;
    if (u >= 0) {
      var r = ROUTES[flight], a = along(r, u), b = along(r, Math.min(1, u + 0.02)), back = b[0] < a[0];
      var x = box.x + a[0] * k, y = box.y + a[1] * k - sh * 0.5 + Math.sin(now * 2.1) * 4;
      var lean = Math.max(-0.32, Math.min(0.32, Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0])) * 0.6));
      // On a wide screen he fades out before he reaches the text
      var edge = W > 900 ? Math.max(0, Math.min(1, (x - sw / 2 - W * 0.44) / (W * 0.08))) : 1;
      santa.style.opacity = edge;
      santa.style.transform = 'translate3d(' + (x - sw / 2).toFixed(1) + 'px,' + (y - sh / 2).toFixed(1) + 'px,0) scaleX(' + (back ? -1 : 1) + ') rotate(' + lean.toFixed(3) + 'rad)';
      pos = [x, y];
      if (edge > 0.2) {
        var dir = back ? 1 : -1;
        for (i = 0; i < 2; i++) dust.push({ x: x + dir * sw * (0.44 - Math.random() * 0.2), y: y + sh * 0.25 - dir * lean * sw * 0.4 * (back ? -1 : 1) + (Math.random() - 0.5) * sh * 0.3, v: 8 + Math.random() * 22, t: 0, l: 1 + Math.random() * 1.6, s: 0.8 + Math.random() * 1.6 });
      }
    } else santa.style.opacity = 0;

    // Capitals: a small steady light that flares as he passes over
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < lit.length; i++) {
      var cx = box.x + CAPITALS[i * 2] * k, cy = box.y + CAPITALS[i * 2 + 1] * k;
      if (pos && Math.hypot(pos[0] - cx, (pos[1] + sh * 0.5 - cy) * 0.7) < sw * 0.3) lit[i] = Math.min(1, lit[i] + dt * 3);
      else lit[i] = Math.max(0, lit[i] - dt * 0.12);
      var g = lit[i], R = 5 + g * 17, light = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      light.addColorStop(0, 'rgba(255,236,190,' + (0.55 + g * 0.45) + ')'); light.addColorStop(0.3, 'rgba(255,205,120,' + (0.16 + g * 0.4) + ')'); light.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = light; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(cx, cy, 1.2 + g, 0, 7); ctx.fill();
    }
    // Star dust behind the sleigh
    dust = dust.filter(function (d) {
      d.t += dt; d.y += d.v * dt;
      if (d.t > d.l) return false;
      ctx.fillStyle = 'rgba(255,220,140,' + ((1 - d.t / d.l) * (0.6 + 0.4 * Math.sin(d.t * 20 + d.v))).toFixed(3) + ')';
      ctx.fillRect(d.x - d.s / 2, d.y - d.s / 2, d.s, d.s);
      return true;
    });
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath();
    flakes.forEach(function (f) {
      var fx = ((f[0] + Math.sin(now * 0.3 + f[1] * 9) * 0.012) % 1) * W, fy = ((f[1] + now * 0.035 * f[2]) % 1) * H;
      ctx.moveTo(fx + f[2], fy); ctx.arc(fx, fy, f[2], 0, 7);
    });
    ctx.fill();
  }

  function frame(ts) {
    raf = 0;
    var dt = Math.min(0.05, (ts - last) / 1000); last = ts; now += dt;
    draw(dt);
    if (seen && !document.hidden && ts - active < REST) raf = requestAnimationFrame(frame);
  }
  function wake() {
    active = performance.now();
    if (raf || !seen || document.hidden) return;
    last = active; raf = requestAnimationFrame(frame);
  }

  function init() {
    hero.classList.add('is-live');
    resize();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen) wake(); }).observe(hero);
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero); else window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', wake);
    ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(function (e) { window.addEventListener(e, wake, { passive: true }); });
    wake();
  }
  if (document.readyState === 'complete') init(); else window.addEventListener('load', init);
}());
