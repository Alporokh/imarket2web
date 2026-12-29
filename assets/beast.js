/* =========================================================================
   imarket2web - the city's animal steps out of the portal
   =========================================================================
   Waits until the page has loaded and the hero's stage is on screen, then
   adds .is-in, which runs the entrance in beast.css once. Pauses while the
   hero is off screen or the tab is hidden. Reduced motion: does nothing.
   ========================================================================= */

(function () {
  'use strict';

  var hero = document.querySelector('[data-beast]');
  if (!hero || !('IntersectionObserver' in window) || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  var stage = hero.querySelector('.beast-stage'), visible = false, ready = false;
  hero.classList.add('is-waiting');

  function update() {
    if (ready && visible && !document.hidden) {
      hero.classList.remove('is-waiting');
      hero.classList.add('is-in');
    }
    hero.classList.toggle('is-resting', !visible || document.hidden);
  }
  function start() {
    // The pictures are decoded first, so the first frames do not stutter
    var pictures = [].slice.call(stage.querySelectorAll('img')).map(function (i) { return i.decode ? i.decode().catch(function () {}) : null; });
    Promise.all(pictures).then(function () { ready = true; update(); });
    new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; update(); }, { threshold: 0.25 }).observe(stage);
    document.addEventListener('visibilitychange', update);
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
