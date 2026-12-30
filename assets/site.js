// imarket2web - shared behaviour (mobile menu + footer year)
(function () {
  /* The mobile menu is built from the desktop nav, so the page's HTML holds
     each menu link once (SEO tools count repeated anchors). It only matters
     with JavaScript anyway: the menu button that opens it is script-driven. */
  (function buildMobileMenu() {
    var menu = document.getElementById('mobile-menu');
    var nav = document.querySelector('.nav-links');
    if (!menu || !nav || menu.children.length) return;
    var kids = nav.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (el.classList.contains('nav-drop')) {
        var all = el.querySelector('.nav-drop-all');
        var btn = el.querySelector('.nav-drop-btn');
        var top = document.createElement('a');
        top.href = all ? all.getAttribute('href') : '#';
        top.textContent = btn ? btn.textContent.trim() : '';
        if (all && all.hasAttribute('aria-current')) top.setAttribute('aria-current', 'page');
        menu.appendChild(top);
        var sub = document.createElement('div');
        sub.className = 'mobile-sub';
        var links = el.querySelectorAll('.nav-drop-menu a:not(.nav-drop-all)');
        for (var j = 0; j < links.length; j++) sub.appendChild(links[j].cloneNode(true));
        menu.appendChild(sub);
      } else if (el.classList.contains('lang')) {
        var lang = el.cloneNode(true);
        lang.removeAttribute('aria-label');
        menu.appendChild(lang);
      } else if (el.tagName === 'A' && !el.classList.contains('nav-phone')) {
        var a = el.cloneNode(true);
        if (a.classList.contains('nav-cta')) { a.className = 'btn'; }
        menu.appendChild(a);
      }
    }
  })();

  var header = document.querySelector('.site-header');
  var btn = document.getElementById('menu-toggle');
  if (header && btn) {
    btn.addEventListener('click', function () {
      var open = header.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open);
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    document.querySelectorAll('#mobile-menu a').forEach(function (a) {
      a.addEventListener('click', function () {
        header.classList.remove('is-open');
        btn.setAttribute('aria-expanded', false);
      });
    });
  }
  // Services dropdown: click toggles, Escape and an outside click close.
  document.querySelectorAll('.nav-drop').forEach(function (drop) {
    var b = drop.querySelector('.nav-drop-btn');
    if (!b) return;
    function set(open) { drop.classList.toggle('is-open', open); b.setAttribute('aria-expanded', open); }
    b.addEventListener('click', function (e) { e.stopPropagation(); set(!drop.classList.contains('is-open')); });
    document.addEventListener('click', function (e) { if (!drop.contains(e.target)) set(false); });
    drop.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drop.classList.contains('is-open')) { set(false); b.focus(); }
    });
    // leaving by keyboard closes it too
    drop.addEventListener('focusout', function (e) { if (!drop.contains(e.relatedTarget)) set(false); });
  });

  // iOS applies :active to a plain div only when something is listening for
  // touch. The cards' press state depends on it, so this empty listener is
  // load-bearing despite doing nothing.
  document.addEventListener('touchstart', function () {}, { passive: true });

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();

/* ---- Services carousel: the loop copies are built here ------------------
   The HTML holds each card once, so crawlers and SEO tools read every
   service once. The seamless loop needs three copies of the cards (the
   keyframes move the track by exactly one third), so two more are cloned
   here - hidden from assistive tech, inert to keyboard and clicks, and with
   the heading demoted so the page outline lists each service once.
   Reduced motion: no copies, no animation, the row stays scrollable. */
(function () {
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  if (reduce) return;
  var tracks = document.querySelectorAll('.gal-track');
  for (var t = 0; t < tracks.length; t++) {
    var track = tracks[t];
    if (track.classList.contains('is-looped')) continue;
    var cards = Array.prototype.slice.call(track.children);
    for (var i = 0; i < 2; i++) {
      for (var c = 0; c < cards.length; c++) {
        var clone = cards[c].cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.setAttribute('inert', '');
        var hs = clone.querySelectorAll('h3');
        for (var h = 0; h < hs.length; h++) {
          var p = document.createElement('p');
          p.className = hs[h].className + ' svc-title';
          p.innerHTML = hs[h].innerHTML;
          hs[h].parentNode.replaceChild(p, hs[h]);
        }
        track.appendChild(clone);
      }
    }
    track.classList.add('is-looped');
  }
})();

/* ---- GA4: contact clicks -------------------------------------------------
   One delegated listener, so links built later by script (the contact pop-up,
   form "thank you" notes) are counted too. Sent as `contact_click` with the
   method, so GA4 can tell a phone tap from an email or a messenger. Consent
   Mode still applies: until the visitor allows analytics these go out as
   cookie-free pings. Form submissions send `generate_lead` from the form
   scripts themselves (contact.js, brief.js, estimator.js), only on success. */
(function () {
  if (typeof window.gtag !== 'function') return;
  function method(href) {
    if (/^tel:/i.test(href)) return 'phone';
    if (/^mailto:/i.test(href)) return 'email';
    if (/wa\.me|whatsapp\.com/i.test(href)) return 'whatsapp';
    if (/t\.me\/|telegram\./i.test(href)) return 'telegram';
    return '';
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var m = method(a.getAttribute('href') || '');
    if (!m) return;
    window.gtag('event', 'contact_click', {
      method: m,
      page_location: location.href,
      language: (document.documentElement.lang || '').slice(0, 2)
    });
  }, true);
})();

/* ---- WhatsApp button -----------------------------------------------------
   A plain link in the corner of every page. Nothing is loaded from WhatsApp
   before a click, and the listener above counts the click as `whatsapp`.
   The label follows <html lang>, like the consent banner. */
(function () {
  var LABEL = { en: 'Message me on WhatsApp', pl: 'Napisz na WhatsApp', uk: 'Написати у WhatsApp', ru: 'Написать в WhatsApp' };
  var t = LABEL[(document.documentElement.lang || '').slice(0, 2)] || LABEL.en;
  var a = document.createElement('a');
  a.className = 'wa-btn';
  a.href = 'https://wa.me/48516492854';
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.title = t;
  a.setAttribute('aria-label', t);
  a.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.53.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.91-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.69.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.83 9.83 0 0 1 9.88 9.89c0 5.45-4.43 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89a11.82 11.82 0 0 0-3.48-8.42"/></svg>';
  document.body.appendChild(a);
})();
