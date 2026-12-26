/* =========================================================================
   imarket2web - the market squares of Poland, hero of the cases pages
   =========================================================================

   Each pin on the map is a radio button that carries its photograph in
   data-photo. Choosing one opens the photograph out of the pin and draws the
   road there. Works with a click, a tap, a swipe, the arrow keys and the two
   round buttons. Photographs load only when they are about to be needed.

   To add a square: one more .squares-pin, one line in .squares-credits, and
   two files in images/squares/ (name.webp and name-m.webp), in all four
   languages. README, "Work page hero", has the sizes.

   Reduced motion: the photographs simply change.
   ========================================================================= */

(function () {
  'use strict';

  var hero = document.querySelector('.squares');
  if (!hero) return;
  var pins = [].slice.call(hero.querySelectorAll('.squares-pin'));
  var photos = hero.querySelector('.squares-photos'), view = hero.querySelector('.squares-view');
  var city = hero.querySelector('.squares-now b'), place = hero.querySelector('.squares-now span');
  var road = hero.querySelector('.squares-route path');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var small = window.matchMedia('(max-width: 900px)');
  var at = 0, turn = 0, cache = {};

  function load(i) {
    var src = pins[i].dataset.photo;
    if (small.matches) src = src.replace('.webp', '-m.webp');
    if (!cache[src]) {
      var img = new Image();
      img.alt = '';
      img.src = src;
      cache[src] = img.decode().then(function () { return img; }, function (e) { delete cache[src]; throw e; });
    }
    return cache[src];
  }
  function near() { load((at + 1) % pins.length).catch(function () {}); }

  function go(i, focus) {
    i = (i + pins.length) % pins.length;
    if (focus) pins[i].focus({ preventScroll: true });
    if (i === at) return;
    var from = pins[at], to = pins[i], mine = ++turn;
    from.setAttribute('aria-checked', 'false'); from.tabIndex = -1;
    to.setAttribute('aria-checked', 'true'); to.tabIndex = 0;
    at = i;
    city.textContent = to.textContent.trim();
    place.textContent = to.dataset.place;
    travel(from, to);
    load(i).then(function (img) {
      if (mine === turn) show(img, to);
    }, function () {});
  }

  function travel(from, to) {
    if (calm.matches || !road.animate) return;
    var a = [from.dataset.x * 10, from.dataset.y * 9.38], b = [to.dataset.x * 10, to.dataset.y * 9.38];
    var lift = Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.22;
    road.setAttribute('d', 'M' + a + ' Q' + (a[0] + b[0]) / 2 + ',' + ((a[1] + b[1]) / 2 - lift) + ' ' + b);
    road.animate([{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: 0.55 }, { strokeDashoffset: 0, opacity: 0 }], { duration: 1500, easing: 'ease-in-out' });
  }

  function show(img, pin) {
    var old = [].slice.call(photos.children), box = document.createElement('div');
    box.className = 'squares-photo';
    box.appendChild(img);
    photos.appendChild(box);
    function done() { old.forEach(function (o) { o.remove(); }); near(); }
    if (calm.matches || !box.animate) return done();
    var p = pin.getBoundingClientRect(), r = photos.getBoundingClientRect();
    var x = p.left + p.width / 2 - r.left, y = p.top + p.height / 2 - r.top;
    var far = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
    var where = 'px at ' + x + 'px ' + y + 'px)';
    box.animate([{ clipPath: 'circle(0' + where }, { clipPath: 'circle(' + far + where }], { duration: 1100, easing: 'cubic-bezier(.6,0,.2,1)' }).finished.then(done, done);
    img.animate([{ scale: 1.14 }, { scale: 1 }], { duration: 2600, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }

  pins.forEach(function (pin, i) {
    pin.addEventListener('click', function () { go(i); });
    pin.addEventListener('pointerenter', function () { load(i).catch(function () {}); });
    pin.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d) { e.preventDefault(); go(at + d, true); }
    });
  });
  hero.querySelectorAll('.squares-step').forEach(function (b) {
    b.addEventListener('click', function () { go(at + +b.dataset.step); });
  });

  // A sideways swipe over the map or the photograph; up and down still scrolls
  var start = null;
  view.addEventListener('pointerdown', function (e) { start = e.pointerType === 'mouse' ? null : [e.clientX, e.clientY]; });
  view.addEventListener('pointerup', function (e) {
    if (!start) return;
    var dx = e.clientX - start[0], dy = e.clientY - start[1];
    start = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(at + (dx < 0 ? 1 : -1));
  });
  view.addEventListener('pointercancel', function () { start = null; });

  // The photograph leans a little towards the mouse
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var raf = 0, tx = 0, ty = 0, cx = 0, cy = 0;
    var lean = function () {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      photos.style.setProperty('--px', cx.toFixed(2) + 'px');
      photos.style.setProperty('--py', cy.toFixed(2) + 'px');
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.05 ? requestAnimationFrame(lean) : 0;
    };
    hero.addEventListener('pointermove', function (e) {
      if (calm.matches) return;
      var r = hero.getBoundingClientRect();
      tx = (0.5 - (e.clientX - r.left) / r.width) * 32; ty = (0.5 - (e.clientY - r.top) / r.height) * 20;
      if (!raf) raf = requestAnimationFrame(lean);
    }, { passive: true });
  }

  // The next photograph waits until the page itself has finished loading
  if (document.readyState === 'complete') near(); else window.addEventListener('load', near);
}());
