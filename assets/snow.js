/* =========================================================================
   imarket2web - falling snow over the home page hero
   =========================================================================
   Starts once the page has loaded, so it never delays the text or picture.
   Stops while the hero is off screen or the tab is hidden, and never runs
   for visitors who ask for reduced motion.
   ========================================================================= */

(function () {
  'use strict';

  var root = document.querySelector('[data-snow]');
  if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var canvas = root.querySelector('canvas'), g = canvas.getContext('2d');
  var flakes = [], w = 0, h = 0, raf = 0, last = 0, visible = false;

  function resize() {
    var d = Math.min(window.devicePixelRatio || 1, 1.5);
    w = root.clientWidth; h = root.clientHeight;
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = '#F2F6FF';
    var count = Math.round(Math.min(170, 50 + w * h / 9000));
    while (flakes.length < count) {
      var near = Math.pow(Math.random(), 2.2);          // most flakes are far away: small and slow
      flakes.push({ x: Math.random(), y: Math.random(), r: 0.8 + near * 2.6, v: 22 + near * 58, a: 0.45 + Math.random() * 0.45, p: Math.random() * 7 });
    }
    flakes.length = count;
  }

  function tick(ms) {
    raf = requestAnimationFrame(tick);
    if (ms - last < 30) return;                         // about 30 frames a second is enough for snow
    var dt = last ? Math.min(ms - last, 100) / 1000 : 0;
    last = ms;
    g.clearRect(0, 0, w, h);
    flakes.forEach(function (f) {
      f.y += f.v * dt / h;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      g.globalAlpha = f.a;
      g.beginPath();
      g.arc(f.x * w + Math.sin(ms / 1800 + f.p) * (6 + f.r * 5), f.y * h, f.r, 0, 6.3);
      g.fill();
    });
  }

  function update() {
    var run = visible && !document.hidden;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  function start() {
    resize();
    new ResizeObserver(resize).observe(root);
    new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; update(); }).observe(root);
    document.addEventListener('visibilitychange', update);
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
