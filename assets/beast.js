/* =========================================================================
   imarket2web - the film in the hero of the main pages
   =========================================================================
   The page holds one picture, the empty street (.beast-city). Its name leads
   to the rest, for example for paris.webp:
     paris.mp4        the film: a sunny portal opens and the animal walks out
     paris-idle.mp4   the animal standing there, a loop that starts on the
                      film's last frame
     paris-still.webp the film's last frame
   Phones get the same files with -m, cropped to the animal's side.

   The film loads after the page has loaded, plays once without sound, and the
   loop takes over. Both rest off screen. Visitors who ask for reduced motion
   or save data, and browsers that cannot play it within 10 seconds, get the
   last frame.
   ========================================================================= */

(function () {
  'use strict';

  var hero = document.querySelector('[data-beast]');
  if (!hero) return;
  var scene = hero.querySelector('.beast-scene');
  var net = navigator.connection || {};

  function still() { hero.classList.add('is-still'); }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || net.saveData || !('IntersectionObserver' in window)) { still(); return; }

  function video(src) {
    var v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.tabIndex = -1; v.disablePictureInPicture = true;
    v.src = src;
    scene.appendChild(v);
    return v;
  }

  function start() {
    var m = scene.querySelector('.beast-city').currentSrc.match(/^(.*?)(-m)?\.webp/);
    if (!m) { still(); return; }
    var end = (m[2] || '') + '.mp4';
    var film = video(m[1] + end), idle = null, now = film, visible = false, wait = 0;

    function update() {
      if (!visible || document.hidden) { now.pause(); return; }
      var p = now.play();
      if (p) p.catch(function (e) { if (e.name === 'NotAllowedError') fail(); });
      // A film that cannot start would leave the street empty: show the animal
      if (!wait) wait = setTimeout(function () { if (!film.classList.contains('is-on')) fail(); }, 10000);
    }
    function fail() { clearTimeout(wait); document.removeEventListener('visibilitychange', update); seen.disconnect(); film.remove(); if (idle) idle.remove(); still(); }

    var seen = new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; update(); }, { threshold: 0.15 });
    document.addEventListener('visibilitychange', update);
    film.addEventListener('error', fail);
    film.addEventListener('playing', function () { film.classList.add('is-on'); }, { once: true });
    // Fetch the loop while the film plays, and swap on the same frame
    film.addEventListener('timeupdate', function () {
      if (idle || film.currentTime < 3) return;
      idle = video(m[1] + '-idle' + end);
      idle.loop = true;
    });
    film.addEventListener('ended', function () {
      if (!idle) return;
      idle.addEventListener('playing', function () { idle.classList.add('is-on'); }, { once: true });
      now = idle; update();
    });
    seen.observe(hero);
  }

  if (document.readyState === 'complete') start();
  else addEventListener('load', start);
})();
