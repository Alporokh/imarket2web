/* =========================================================================
   imarket2web - hero of the cases pages
   =========================================================================

   A gold line runs from Poznań to one city after another and lights it, and
   the photograph leans a little towards the mouse. Cities are the <li> items
   in .cmap-cities: --x and --y are percentages of images/cases/eu.svg.

   Rests off-screen and in a hidden tab. Reduced motion: nothing moves.
   ========================================================================= */

(function () {
  'use strict';

  var hero = document.querySelector('.cmap');
  if (!hero || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  var photo = hero.querySelector('.cmap-photo'), road = hero.querySelector('.cmap-road path');
  var home = hero.querySelector('.cmap-cities .home');
  var cities = [].slice.call(hero.querySelectorAll('.cmap-cities li:not(.home)'));
  if (!road.animate || !home) return;
  var next = 0, timer = 0, seen = false;

  function at(li) {
    return [parseFloat(li.style.getPropertyValue('--x')) * 8.5, parseFloat(li.style.getPropertyValue('--y')) * 7.91];
  }
  function trip() {
    timer = 0;
    if (!seen || document.hidden) return;
    var li = cities[next], a = at(home), b = at(li), far = Math.hypot(a[0] - b[0], a[1] - b[1]);
    next = (next + 1) % cities.length;
    road.setAttribute('d', 'M' + a + ' Q' + (a[0] + b[0]) / 2 + ',' + ((a[1] + b[1]) / 2 - far * 0.24) + ' ' + b);
    road.animate([
      { strokeDashoffset: 1, opacity: 1 },
      { strokeDashoffset: 0, opacity: 1, offset: 0.45 },
      { strokeDashoffset: 0, opacity: 1, offset: 0.75 },
      { strokeDashoffset: 0, opacity: 0 }
    ], { duration: 2400, easing: 'ease-in-out' });
    setTimeout(function () { li.classList.add('is-lit'); }, 1000);
    setTimeout(function () { li.classList.remove('is-lit'); }, 2300);
    timer = setTimeout(trip, 2900);
  }
  function wake() { if (!timer && seen && !document.hidden) timer = setTimeout(trip, 900); }

  function init() {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; wake(); }).observe(road.ownerSVGElement);
    } else { seen = true; wake(); }
    document.addEventListener('visibilitychange', wake);

    if (!photo || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var raf = 0, tx = 0, ty = 0, cx = 0, cy = 0;
    function lean() {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      photo.style.setProperty('--px', cx.toFixed(2) + 'px');
      photo.style.setProperty('--py', cy.toFixed(2) + 'px');
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.05 ? requestAnimationFrame(lean) : 0;
    }
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      tx = (0.5 - (e.clientX - r.left) / r.width) * 28; ty = (0.5 - (e.clientY - r.top) / r.height) * 20;
      if (!raf) raf = requestAnimationFrame(lean);
    }, { passive: true });
  }
  if (document.readyState === 'complete') init(); else window.addEventListener('load', init);
}());
